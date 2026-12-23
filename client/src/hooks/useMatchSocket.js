import { useEffect, useRef, useState } from 'react';

/**
 * Manages the WebSocket connection to `/ws?matchId=<id>&since=<lastSeq>`
 * with automatic exponential backoff reconnect and seamless catch-up replay.
 */
export function useMatchSocket(matchId, initialSeq = 0, handlers = {}) {
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline
  const [replayedNotice, setReplayedNotice] = useState(null);
  const lastSeqRef = useRef(initialSeq);
  const activeMatchRef = useRef(matchId);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  // Reset sequence tracking cleanly when the user switches to a different live match.
  if (activeMatchRef.current !== matchId) {
    activeMatchRef.current = matchId;
    lastSeqRef.current = 0;
  }

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
    }
  }, [initialSeq]);

  useEffect(() => {
    if (!matchId) return undefined;
    let cancelled = false;
    let socket = null;
    let reconnectTimer = null;
    let attempt = 0;

    function buildWsUrl() {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;
    }

    function connect() {
      if (cancelled) return;
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        socket = new WebSocket(buildWsUrl());
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setStatus('live');
      };

      socket.onmessage = (event) => {
        if (cancelled) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ball') {
          if (typeof msg.seq === 'number' && msg.seq > lastSeqRef.current) {
            lastSeqRef.current = msg.seq;
          }
          handlersRef.current.onBall?.(msg);
        } else if (msg.type === 'replay_done') {
          if (typeof msg.lastSeq === 'number' && msg.lastSeq > lastSeqRef.current) {
            lastSeqRef.current = msg.lastSeq;
          }
          if (msg.replayedCount > 0 && msg.since > 0) {
            setReplayedNotice(`Synced +${msg.replayedCount} missed ball${msg.replayedCount === 1 ? '' : 's'}`);
            setTimeout(() => setReplayedNotice(null), 4000);
          }
          handlersRef.current.onReplayDone?.(msg);
        } else if (msg.type === 'commentary') {
          handlersRef.current.onCommentary?.(msg);
        } else if (msg.type === 'chat') {
          handlersRef.current.onChat?.(msg.message);
        } else if (msg.type === 'over_complete') {
          handlersRef.current.onOverComplete?.(msg);
        } else if (msg.type === 'innings_summary') {
          handlersRef.current.onInningsSummary?.(msg.summary);
        } else if (msg.type === 'match_reset') {
          if (typeof msg.lastSeq === 'number' && msg.lastSeq > lastSeqRef.current) {
            lastSeqRef.current = msg.lastSeq;
          }
          handlersRef.current.onMatchReset?.(msg);
        }
      };

      socket.onclose = () => {
        if (cancelled) return;
        setStatus('reconnecting');
        scheduleReconnect();
      };

      socket.onerror = () => {
        socket?.close();
      };
    }

    function scheduleReconnect() {
      if (cancelled) return;
      attempt += 1;
      const delay = Math.min(8000, 750 * Math.pow(1.6, attempt - 1));
      reconnectTimer = setTimeout(connect, delay);
    }

    function handleOnline() {
      if (socket && socket.readyState === WebSocket.OPEN) return;
      clearTimeout(reconnectTimer);
      attempt = 0;
      connect();
    }

    window.addEventListener('online', handleOnline);
    connect();

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [matchId]);

  return { status, replayedNotice, lastSeqRef };
}
