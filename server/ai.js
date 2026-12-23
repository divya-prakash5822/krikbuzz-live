import { config } from './config.js';
import { computeScorecard } from './cricket.js';

// Fast, zero-latency abuse/slur/threat detector that works even without an LLM key.
const ABUSE_PATTERNS = [
  /\b(fuck|fucking|fucker|shit|bullshit|bitch|asshole|bastard|dick|cunt|motherfucker|mf|stfu|slut|whore)\b/i,
  /\b(mc|bc|bhenchod|madarchod|chutiya|gaandu|gandu|harami|kamina|kutta|suar|randi|bsdk|lodu|laude)\b/i,
  /\b(kill\s+yourself|kys|i\s+will\s+kill\s+you|die\s+you|bomb\s+threat|shoot\s+you|go\s+die)\b/i,
  /\b(scam\s+link|free\s+crypto|whatsapp\s+\+?\d{8,}|telegram\.me\/)\b/i,
];

// Out-of-scope keywords that ball-by-ball data cannot answer.
const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|rain\s+tomorrow|temperature|forecast|ticket|price|salary|net\s+worth|wife|girlfriend|age|birthday|height|married|instagram|twitter)\b/i,
  /\b(world\s+cup\s+winner|who\s+will\s+win|predict\s+the\s+winner|next\s+match|tomorrow|yesterday|last\s+year|202[0-5]|career\s+stats|all[- ]time|test\s+match|odi\s+record|ipl\s+202[0-5])\b/i,
  /\b(prime\s+minister|president|stock|crypto|bitcoin|recipe|capital\s+of|python|javascript|homework)\b/i,
];

async function callLlm(prompt, systemInstruction, { timeoutMs = 4500, jsonMode = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (config.geminiApiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
      const body = {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 180,
          ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        },
      };
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return { text, provider: 'gemini' };
    }

    if (config.groqApiKey || config.openrouterApiKey) {
      const isGroq = Boolean(config.groqApiKey);
      const url = isGroq
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';
      const key = isGroq ? config.groqApiKey : config.openrouterApiKey;
      const model = isGroq ? config.groqModel : config.openrouterModel;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          max_tokens: 180,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`${isGroq ? 'Groq' : 'OpenRouter'} HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) return { text, provider: isGroq ? 'groq' : 'openrouter' };
    }

    return null;
  } catch (err) {
    console.warn('[ai] LLM request skipped/failed:', err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildFallbackCommentary(ball) {
  const overBall = `${ball.over - 1}.${ball.ballInOver}`;
  if (ball.isWicket) {
    const how = ball.wicketType || 'out';
    return `${overBall} ${ball.bowler} to ${ball.batter}: WICKET! ${ball.dismissedPlayer || ball.batter} is ${how} — huge breakthrough.`;
  }
  if (ball.extraType === 'wide') {
    return `${overBall} ${ball.bowler} to ${ball.batter}: Wide called, ${ball.runsExtra} extra run${ball.runsExtra === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'no_ball') {
    return `${overBall} ${ball.bowler} to ${ball.batter}: No-ball! ${ball.totalRuns} total run${ball.totalRuns === 1 ? '' : 's'} off the overstep.`;
  }
  if (ball.runsBatter === 6) {
    return `${overBall} ${ball.bowler} to ${ball.batter}: SIX! Cleanly launched into the stands by ${ball.batter}.`;
  }
  if (ball.runsBatter === 4) {
    return `${overBall} ${ball.bowler} to ${ball.batter}: FOUR! Crisp stroke racing across the turf to the boundary.`;
  }
  if (ball.totalRuns === 0) {
    return `${overBall} ${ball.bowler} to ${ball.batter}: Dot ball, tight line keeps the pressure on.`;
  }
  if (ball.extraType === 'leg_bye' || ball.extraType === 'bye') {
    return `${overBall} ${ball.bowler} to ${ball.batter}: ${ball.runsExtra} ${ball.extraType.replace('_', ' ')} taken, keeps the scoreboard ticking.`;
  }
  return `${overBall} ${ball.bowler} to ${ball.batter}: ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}, sensible rotation of strike.`;
}

export async function generateBallCommentary(ball) {
  const ballFact = {
    over: `${ball.over - 1}.${ball.ballInOver}`,
    bowler: ball.bowler,
    batter: ball.batter,
    outcome: ball.outcomeLabel,
    runsBatter: ball.runsBatter,
    runsExtra: ball.runsExtra,
    totalRuns: ball.totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
  };

  const result = await callLlm(
    `Write ONE punchy cricket commentary sentence (max 22 words) describing ONLY this ball JSON:\n${JSON.stringify(ballFact)}`,
    'You are a crisp T20 cricket commentator. Use ONLY the facts in the provided JSON. Do not invent fielders, speeds, stadium events, career stats, or any score totals not present in the JSON.',
    { timeoutMs: 4000 }
  );

  if (result?.text) {
    const cleaned = result.text.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
    if (cleaned.length > 5 && cleaned.length <= 240) {
      return { commentary: cleaned, source: result.provider };
    }
  }

  return { commentary: buildFallbackCommentary(ball), source: 'fallback' };
}

export async function moderateChatMessage(text) {
  const normalized = String(text || '').trim();
  if (!normalized) {
    return { allowed: false, reason: 'Message cannot be empty', source: 'rule' };
  }

  // Deterministic fast filter catches clear abuse, slurs, threats, and spam immediately.
  for (const rx of ABUSE_PATTERNS) {
    if (rx.test(normalized)) {
      return { allowed: false, reason: 'Abusive, hateful, or spam language is not allowed in fan chat.', source: 'rule' };
    }
  }

  // Optional LLM moderation for nuanced harassment/toxicity when an API key is present.
  const llm = await callLlm(
    `Classify this live cricket fan chat message.\nMessage: "${normalized.replace(/"/g, '\\"')}"\nRespond ONLY with JSON: {"allowed": true|false, "reason": "short reason"}`,
    'You are a content moderator for a family-friendly Indian cricket fan chat. Allow friendly banter, cheering, cricket opinions, and mild disappointment (e.g. "oh no dropped!"). Block profanity, slurs, harassment, threats, hate speech, personal attacks, or spam.',
    { timeoutMs: 3000, jsonMode: true }
  );

  if (llm?.text) {
    try {
      const parsed = JSON.parse(llm.text.replace(/```json|```/g, '').trim());
      if (parsed && parsed.allowed === false) {
        return {
          allowed: false,
          reason: String(parsed.reason || 'Message flagged as abusive by AI moderation.'),
          source: llm.provider,
        };
      }
      return { allowed: true, reason: null, source: llm.provider };
    } catch {
      // Fail open on unparseable LLM moderation response (rule filter already ran).
    }
  }

  return { allowed: true, reason: null, source: 'rule' };
}

function collectAllowedNumbers(value, set = new Set()) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    set.add(String(value));
    set.add(String(Math.floor(value)));
    set.add(value.toFixed(1));
    set.add(value.toFixed(2));
  } else if (typeof value === 'string') {
    const matches = value.match(/\d+(?:\.\d+)?/g) || [];
    for (const m of matches) {
      set.add(m);
      set.add(String(Number(m)));
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectAllowedNumbers(item, set);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectAllowedNumbers(v, set);
  }
  return set;
}

function hasInventedNumber(answerText, allowedNumbers) {
  const nums = answerText.match(/\d+(?:\.\d+)?/g) || [];
  for (const n of nums) {
    const normalized = String(Number(n));
    // Allow tiny structural ordinals like 1, 2 for innings labels if already in data.
    if (!allowedNumbers.has(n) && !allowedNumbers.has(normalized)) {
      return n;
    }
  }
  return null;
}

function buildCompactStatsSnapshot(match, cycleBalls) {
  const sc = computeScorecard(match, cycleBalls);
  const allBatters = [];
  const allBowlers = [];
  for (const inn of sc.innings) {
    if (inn.ballCount === 0) continue;
    for (const b of inn.batting) {
      allBatters.push({ innings: inn.innings, team: inn.battingTeam.code, ...b });
    }
    for (const bw of inn.bowling) {
      allBowlers.push({ innings: inn.innings, team: inn.bowlingTeam.code, ...bw });
    }
  }
  const topScorer = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const bestBowler = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0] || null;
  const recentBalls = cycleBalls.slice(-6).map((b) => ({
    seq: b.seq,
    innings: b.innings,
    over: `${b.over - 1}.${b.ballInOver}`,
    batter: b.batter,
    bowler: b.bowler,
    outcome: b.outcomeLabel,
    runs: b.totalRuns,
  }));

  return {
    match: {
      id: match.id,
      title: match.title,
      venue: match.venue,
      format: match.format,
      oversPerInnings: match.oversPerInnings,
      toss: match.tossSummary,
      status: sc.statusText,
      target: sc.target,
      runsNeeded: sc.runsNeeded,
      ballsRemaining: sc.ballsRemaining,
    },
    currentScore: {
      innings: sc.currentInnings,
      battingTeam: sc.battingTeam.name,
      bowlingTeam: sc.bowlingTeam.name,
      runs: sc.runs,
      wickets: sc.wickets,
      overs: sc.overs,
      runRate: sc.runRate,
      requiredRunRate: sc.requiredRunRate,
    },
    inningsSummary: sc.innings
      .filter((i) => i.ballCount > 0)
      .map((i) => ({
        innings: i.innings,
        team: i.battingTeam.name,
        runs: i.runs,
        wickets: i.wickets,
        overs: i.overs,
        runRate: i.runRate,
        extras: i.extras,
        fallOfWickets: i.fallOfWickets,
      })),
    batting: allBatters,
    bowling: allBowlers,
    topScorer,
    bestBowler,
    recentBalls,
  };
}

function answerDeterministically(question, snapshot) {
  const q = String(question || '').toLowerCase().trim();

  if (snapshot.inningsSummary.length === 0) {
    return {
      answer: 'No balls have been bowled yet in this match, so there are no stats to report yet.',
      refused: false,
    };
  }

  for (const rx of OUT_OF_SCOPE_PATTERNS) {
    if (rx.test(q)) {
      return {
        answer: "I can only answer questions using this match's recorded ball-by-ball data. I don't have information about external records, weather, player personal details, or future outcomes.",
        refused: true,
      };
    }
  }

  // Top scorer / most runs
  if (/(top|highest|most|leading).*(scor|run)|who scored the most|best bat/i.test(q)) {
    if (!snapshot.topScorer) {
      return { answer: 'No batting data is recorded yet.', refused: false };
    }
    const t = snapshot.topScorer;
    return {
      answer: `The top scorer so far is ${t.name} (${t.team}) with ${t.runs} run${t.runs === 1 ? '' : 's'} off ${t.balls} ball${t.balls === 1 ? '' : 's'} (${t.fours} four${t.fours === 1 ? '' : 's'}, ${t.sixes} six${t.sixes === 1 ? '' : 'es'}, SR ${t.strikeRate}).`,
      refused: false,
    };
  }

  // Best bowler / most wickets
  if (/(best|top|leading|most).*(bowl|wicket)|who took the most wicket/i.test(q)) {
    if (!snapshot.bestBowler) {
      return { answer: 'No bowling data is recorded yet.', refused: false };
    }
    const b = snapshot.bestBowler;
    return {
      answer: `The leading wicket-taker so far is ${b.name} (${b.team}) with ${b.wickets} wicket${b.wickets === 1 ? '' : 's'} for ${b.runsConceded} runs in ${b.overs} overs (econ ${b.economy}).`,
      refused: false,
    };
  }

  // Specific player lookup
  for (const bat of snapshot.batting) {
    const parts = bat.name.toLowerCase().split(' ');
    if (parts.some((p) => p.length > 3 && q.includes(p)) && !/bowl|wicket|conced|econ/i.test(q)) {
      return {
        answer: `${bat.name} (${bat.team}, innings ${bat.innings}) has ${bat.runs} run${bat.runs === 1 ? '' : 's'} off ${bat.balls} ball${bat.balls === 1 ? '' : 's'} with ${bat.fours} four${bat.fours === 1 ? '' : 's'} and ${bat.sixes} six${bat.sixes === 1 ? '' : 'es'} (SR ${bat.strikeRate}, ${bat.dismissal}).`,
        refused: false,
      };
    }
  }
  for (const bw of snapshot.bowling) {
    const parts = bw.name.toLowerCase().split(' ');
    if (parts.some((p) => p.length > 3 && q.includes(p))) {
      return {
        answer: `${bw.name} (${bw.team}, innings ${bw.innings}) has bowled ${bw.overs} overs, conceding ${bw.runsConceded} runs for ${bw.wickets} wicket${bw.wickets === 1 ? '' : 's'} (economy ${bw.economy}).`,
        refused: false,
      };
    }
  }

  // Extras
  if (/(extra|wide|no[- ]?ball|bye)/i.test(q)) {
    const parts = snapshot.inningsSummary.map(
      (i) => `Innings ${i.innings} (${i.team}): ${i.extras.total} extras (${i.extras.wide} WD, ${i.extras.no_ball} NB, ${i.extras.bye} B, ${i.extras.leg_bye} LB)`
    );
    return { answer: parts.join('. ') + '.', refused: false };
  }

  // Sixes / fours / boundaries
  if (/(six|four|boundar)/i.test(q)) {
    const totalFours = snapshot.batting.reduce((s, b) => s + b.fours, 0);
    const totalSixes = snapshot.batting.reduce((s, b) => s + b.sixes, 0);
    const topSix = [...snapshot.batting].sort((a, b) => b.sixes - a.sixes)[0];
    return {
      answer: `So far in this match there have been ${totalFours} fours and ${totalSixes} sixes. Most sixes: ${topSix ? `${topSix.name} (${topSix.sixes})` : 'none'}.`,
      refused: false,
    };
  }

  // Run rate / target / need
  if (/(run rate|crr|rrr|required|target|need)/i.test(q)) {
    const cs = snapshot.currentScore;
    let ans = `${cs.battingTeam} are ${cs.runs}/${cs.wickets} in ${cs.overs} overs at a run rate of ${cs.runRate}.`;
    if (snapshot.match.target !== null && snapshot.match.runsNeeded !== null) {
      ans += ` Target is ${snapshot.match.target}; they need ${snapshot.match.runsNeeded} off ${snapshot.match.ballsRemaining} balls (RRR ${cs.requiredRunRate}).`;
    }
    return { answer: ans, refused: false };
  }

  // Wickets / fall of wickets
  if (/(wicket|out|dismiss|fall)/i.test(q)) {
    const lines = snapshot.inningsSummary.map((i) => {
      const fow = i.fallOfWickets.map((f) => `${f.wicket}-${f.runs} (${f.player}, ${f.over})`).join(', ');
      return `Innings ${i.innings}: ${i.wickets} wicket${i.wickets === 1 ? '' : 's'}${fow ? ` — ${fow}` : ''}`;
    });
    return { answer: lines.join('. ') + '.', refused: false };
  }

  // Recent / last balls
  if (/(last|recent|previous)\s*(ball|over|6|six)?/i.test(q)) {
    const seq = snapshot.recentBalls.map((b) => `${b.over}: ${b.outcome}`).join(', ');
    return { answer: `Last ${snapshot.recentBalls.length} balls — ${seq}.`, refused: false };
  }

  // Current score / summary / venue / toss
  if (/(score|status|summary|what happened|happening|match|venue|where|toss)/i.test(q)) {
    const cs = snapshot.currentScore;
    const top = snapshot.topScorer ? ` Top scorer: ${snapshot.topScorer.name} (${snapshot.topScorer.runs} off ${snapshot.topScorer.balls}).` : '';
    const bowl = snapshot.bestBowler ? ` Best bowler: ${snapshot.bestBowler.name} (${snapshot.bestBowler.wickets}/${snapshot.bestBowler.runsConceded}).` : '';
    return {
      answer: `${snapshot.match.title} at ${snapshot.match.venue}. ${cs.battingTeam} are ${cs.runs}/${cs.wickets} in ${cs.overs} overs (RR ${cs.runRate}). ${snapshot.match.status}.${top}${bowl}`,
      refused: false,
    };
  }

  // If question doesn't match any known match data concept, refuse honestly.
  return {
    answer: "I can only answer questions backed by this match's recorded ball-by-ball data (scores, batters, bowlers, wickets, extras, run rates, or recent balls). Try asking 'Who is the top scorer?' or 'Who is the best bowler?'.",
    refused: true,
  };
}

export async function askTheMatch(question, match, cycleBalls) {
  const cleanQ = String(question || '').trim();
  if (!cleanQ) {
    return { answer: 'Please ask a question about the current match.', grounded: true, refused: true, source: 'deterministic' };
  }

  const snapshot = buildCompactStatsSnapshot(match, cycleBalls);

  // Immediately refuse clearly out-of-scope questions before even calling the LLM.
  for (const rx of OUT_OF_SCOPE_PATTERNS) {
    if (rx.test(cleanQ)) {
      return {
        answer: "I can only answer questions using this match's recorded ball-by-ball data. I don't have information about external records, weather, player personal details, or future outcomes.",
        grounded: true,
        refused: true,
        source: 'deterministic',
      };
    }
  }

  if (cycleBalls.length === 0) {
    return {
      answer: 'No balls have been bowled yet in this match, so I cannot answer stats questions yet.',
      grounded: true,
      refused: false,
      source: 'deterministic',
    };
  }

  const allowedNumbers = collectAllowedNumbers(snapshot);
  const fallback = answerDeterministically(cleanQ, snapshot);

  const llm = await callLlm(
    `MATCH_DATA:\n${JSON.stringify(snapshot)}\n\nQUESTION: ${cleanQ}`,
    `You are "Ask the Match" for Krikbuzz Live. Answer in 1-2 concise sentences using ONLY facts and numbers present in MATCH_DATA. NEVER invent, estimate, or recall any external stat, number, player history, or future prediction. If MATCH_DATA cannot answer the question, respond starting with "REFUSE:" and explain you can only answer from recorded ball-by-ball match data.`,
    { timeoutMs: 5000 }
  );

  if (llm?.text) {
    const raw = llm.text.trim();
    if (/^REFUSE:/i.test(raw)) {
      return {
        answer: raw.replace(/^REFUSE:\s*/i, '').trim() || fallback.answer,
        grounded: true,
        refused: true,
        source: llm.provider,
      };
    }
    const badNum = hasInventedNumber(raw, allowedNumbers);
    if (!badNum) {
      return {
        answer: raw,
        grounded: true,
        refused: false,
        source: llm.provider,
      };
    }
    console.warn(`[ai] Guardrail blocked hallucinated number "${badNum}" from ${llm.provider}; falling back to deterministic answer.`);
  }

  return {
    answer: fallback.answer,
    grounded: true,
    refused: fallback.refused,
    source: 'deterministic',
  };
}

/**
 * G2: Generate an AI innings summary with exactly 3 grounded highlights.
 * Never invents numbers outside the stored innings stats snapshot.
 */
export async function generateInningsSummary(match, inningsStats) {
  const topBatter = [...(inningsStats.batting || [])]
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const bestBowler = [...(inningsStats.bowling || [])]
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0] || null;
  const biggestOver = [...(inningsStats.overSummaries || [])]
    .sort((a, b) => b.runs - a.runs)[0] || null;

  const summaryData = {
    match: match.title,
    innings: inningsStats.innings,
    team: inningsStats.battingTeam.name,
    bowlingTeam: inningsStats.bowlingTeam.name,
    runs: inningsStats.runs,
    wickets: inningsStats.wickets,
    overs: inningsStats.overs,
    runRate: inningsStats.runRate,
    extras: inningsStats.extras?.total ?? 0,
    topBatter: topBatter
      ? { name: topBatter.name, runs: topBatter.runs, balls: topBatter.balls, fours: topBatter.fours, sixes: topBatter.sixes }
      : null,
    bestBowler: bestBowler
      ? { name: bestBowler.name, wickets: bestBowler.wickets, runsConceded: bestBowler.runsConceded, overs: bestBowler.overs }
      : null,
    biggestOver: biggestOver ? { over: biggestOver.over, runs: biggestOver.runs } : null,
  };

  const fallbackHighlights = [
    `${inningsStats.battingTeam.name} posted ${inningsStats.runs}/${inningsStats.wickets} in ${inningsStats.overs} overs (RR ${inningsStats.runRate}).`,
    topBatter
      ? `Top knock: ${topBatter.name} smashed ${topBatter.runs} off ${topBatter.balls} balls (${topBatter.fours} fours, ${topBatter.sixes} sixes).`
      : `Solid team batting effort with ${inningsStats.extras?.total ?? 0} extras conceded.`,
    bestBowler && bestBowler.wickets > 0
      ? `Standout bowler: ${bestBowler.name} claimed ${bestBowler.wickets}/${bestBowler.runsConceded} in ${bestBowler.overs} overs.`
      : biggestOver
        ? `Momentum swing: Over ${biggestOver.over} was the biggest over with ${biggestOver.runs} runs.`
        : `${inningsStats.bowlingTeam.name} kept things tight with ${inningsStats.extras?.total ?? 0} extras.`,
  ];

  const allowedNumbers = collectAllowedNumbers(summaryData);
  const llm = await callLlm(
    `INNINGS_DATA:\n${JSON.stringify(summaryData)}\n\nReturn JSON ONLY: {"highlights": ["highlight 1", "highlight 2", "highlight 3"]}`,
    'You are a crisp T20 cricket analyst. Write EXACTLY 3 punchy one-sentence highlights (max 18 words each) using ONLY numbers and players present in INNINGS_DATA. Never invent stats or future outcomes.',
    { timeoutMs: 4500, jsonMode: true }
  );

  let highlights = fallbackHighlights;
  let source = 'deterministic';

  if (llm?.text) {
    try {
      const parsed = JSON.parse(llm.text.replace(/```json|```/g, '').trim());
      if (
        Array.isArray(parsed?.highlights) &&
        parsed.highlights.length === 3 &&
        parsed.highlights.every((h) => typeof h === 'string' && h.trim().length > 5 && !hasInventedNumber(h, allowedNumbers))
      ) {
        highlights = parsed.highlights.map((h) => h.trim());
        source = llm.provider;
      }
    } catch {
      // Fallback already populated cleanly.
    }
  }

  return {
    innings: inningsStats.innings,
    teamCode: inningsStats.battingTeam.code,
    teamName: inningsStats.battingTeam.name,
    runs: inningsStats.runs,
    wickets: inningsStats.wickets,
    overs: inningsStats.overs,
    highlights,
    source,
  };
}
