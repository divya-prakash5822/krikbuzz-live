import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatOvers,
  calcRunRate,
  getRunsBucket,
  scorePrediction,
  computeScorecard,
  TEAMS,
} from '../server/cricket.js';
import { hashPassword, verifyPassword } from '../server/auth.js';
import { createRateLimiter } from '../server/rateLimit.js';
import { buildFallbackCommentary, moderateChatMessage, askTheMatch, generateInningsSummary } from '../server/ai.js';

describe('Cricket math engine (M2)', () => {
  it('formats legal balls as overs accurately (never .6)', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(1), '0.1');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(13), '2.1');
    assert.equal(formatOvers(60), '10.0');
  });

  it('computes run rate correctly including zero-ball safety', () => {
    assert.equal(calcRunRate(0, 0), 0);
    assert.equal(calcRunRate(12, 6), 12);
    assert.equal(calcRunRate(45, 18), 15);
    assert.equal(calcRunRate(10, 4), 15);
  });

  it('counts wides and no-balls in runs but not in legal balls/overs', () => {
    const match = {
      id: 'test',
      title: 'Test Match',
      venue: 'Test Ground',
      format: 'T10',
      oversPerInnings: 10,
      currentCycle: 1,
      lastSeq: 4,
      tossSummary: 'IND won toss',
      teamA: { name: TEAMS.IND.name, code: 'IND', color: '#2563EB' },
      teamB: { name: TEAMS.AUS.name, code: 'AUS', color: '#EAB308' },
    };
    const balls = [
      { seq: 1, innings: 1, over: 1, ballInOver: 1, legalBallCount: 1, isLegal: true, batter: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc', runsBatter: 4, runsExtra: 0, totalRuns: 4, extraType: null, isWicket: false, outcomeLabel: '4' },
      { seq: 2, innings: 1, over: 1, ballInOver: 2, legalBallCount: 1, isLegal: false, batter: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc', runsBatter: 0, runsExtra: 1, totalRuns: 1, extraType: 'wide', outcomeLabel: 'WD' },
      { seq: 3, innings: 1, over: 1, ballInOver: 2, legalBallCount: 1, isLegal: false, batter: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc', runsBatter: 1, runsExtra: 1, totalRuns: 2, extraType: 'no_ball', outcomeLabel: '1NB' },
      { seq: 4, innings: 1, over: 1, ballInOver: 2, legalBallCount: 2, isLegal: true, batter: 'Yashasvi Jaiswal', nonStriker: 'Rohit Sharma', bowler: 'Mitchell Starc', runsBatter: 0, runsExtra: 0, totalRuns: 0, extraType: null, isWicket: true, wicketType: 'bowled', dismissedPlayer: 'Yashasvi Jaiswal', outcomeLabel: 'W' },
    ];
    const sc = computeScorecard(match, balls);
    assert.equal(sc.runs, 7);
    assert.equal(sc.wickets, 1);
    assert.equal(sc.legalBalls, 2);
    assert.equal(sc.overs, '0.2');
    assert.equal(sc.runRate, 21);
    assert.equal(sc.innings[0].extras.total, 2);
  });
});

describe('Prediction buckets and scoring (M4)', () => {
  it('maps runs into exact buckets', () => {
    assert.equal(getRunsBucket(0), '0-5');
    assert.equal(getRunsBucket(5), '0-5');
    assert.equal(getRunsBucket(6), '6-10');
    assert.equal(getRunsBucket(10), '6-10');
    assert.equal(getRunsBucket(11), '11+');
    assert.equal(getRunsBucket(24), '11+');
  });

  it('awards 10 for exact, 3 for adjacent, and 0 for opposite bucket', () => {
    assert.equal(scorePrediction('0-5', 4).points, 10);
    assert.equal(scorePrediction('6-10', 8).points, 10);
    assert.equal(scorePrediction('11+', 15).points, 10);

    assert.equal(scorePrediction('0-5', 7).points, 3);
    assert.equal(scorePrediction('6-10', 3).points, 3);
    assert.equal(scorePrediction('6-10', 12).points, 3);
    assert.equal(scorePrediction('11+', 8).points, 3);

    assert.equal(scorePrediction('0-5', 14).points, 0);
    assert.equal(scorePrediction('11+', 2).points, 0);
  });
});

describe('Auth password hashing & rate limiter (M1, M5)', () => {
  it('hashes and verifies passwords with per-user salt', () => {
    const h1 = hashPassword('Secret123');
    const h2 = hashPassword('Secret123');
    assert.notEqual(h1, h2);
    assert.equal(verifyPassword('Secret123', h1), true);
    assert.equal(verifyPassword('WrongPass', h1), false);
  });

  it('enforces sliding window of 5 messages per 10 seconds', () => {
    const limiter = createRateLimiter({ maxEvents: 5, windowMs: 10_000 });
    for (let i = 0; i < 5; i += 1) {
      assert.equal(limiter.check('user1', 1000 + i * 100).allowed, true);
    }
    const sixth = limiter.check('user1', 2000);
    assert.equal(sixth.allowed, false);
    assert.equal(limiter.check('user2', 2000).allowed, true);
    // After 10s window slides past the first message, allowed again.
    assert.equal(limiter.check('user1', 11_100).allowed, true);
  });
});

describe('AI commentary, moderation & Ask grounding (M5, M6)', () => {
  it('generates grounded fallback commentary from ball data only', () => {
    const text = buildFallbackCommentary({
      over: 2, ballInOver: 4, bowler: 'Pat Cummins', batter: 'Virat Kohli',
      runsBatter: 6, runsExtra: 0, totalRuns: 6, extraType: null, isWicket: false, outcomeLabel: '6',
    });
    assert.match(text, /Virat Kohli/);
    assert.match(text, /SIX/);
  });

  it('blocks abusive chat messages and allows friendly cheering', async () => {
    const ok = await moderateChatMessage('What a cover drive from Kohli!!');
    assert.equal(ok.allowed, true);
    const bad = await moderateChatMessage('You are a fucking idiot');
    assert.equal(bad.allowed, false);
  });

  it('answers stats from stored data and refuses out-of-scope questions', async () => {
    const match = {
      id: 'demo', title: 'IND vs AUS', venue: 'Wankhede', format: 'T10',
      oversPerInnings: 10, currentCycle: 1, lastSeq: 2, tossSummary: 'IND bat',
      teamA: { name: 'India', code: 'IND', color: '#2563EB' },
      teamB: { name: 'Australia', code: 'AUS', color: '#EAB308' },
    };
    const balls = [
      { seq: 1, innings: 1, over: 1, ballInOver: 1, legalBallCount: 1, isLegal: true, batter: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc', runsBatter: 6, runsExtra: 0, totalRuns: 6, extraType: null, isWicket: false, outcomeLabel: '6' },
      { seq: 2, innings: 1, over: 1, ballInOver: 2, legalBallCount: 2, isLegal: true, batter: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc', runsBatter: 4, runsExtra: 0, totalRuns: 4, extraType: null, isWicket: false, outcomeLabel: '4' },
    ];

    const topRes = await askTheMatch('Who is the top scorer?', match, balls);
    assert.equal(topRes.refused, false);
    assert.match(topRes.answer, /Rohit Sharma/);
    assert.match(topRes.answer, /10/);

    const refuseRes = await askTheMatch('What is the weather forecast tomorrow?', match, balls);
    assert.equal(refuseRes.refused, true);
  });

  it('generates grounded 3-highlight AI innings summary (G2)', async () => {
    const match = {
      id: 'demo', title: 'IND vs AUS', venue: 'Wankhede', format: 'T10',
      oversPerInnings: 10, currentCycle: 1, lastSeq: 60, tossSummary: 'IND bat',
    };
    const inningsStats = {
      innings: 1,
      battingTeam: { name: 'India', code: 'IND' },
      bowlingTeam: { name: 'Australia', code: 'AUS' },
      runs: 112,
      wickets: 4,
      overs: '10.0',
      runRate: 11.2,
      extras: { total: 5 },
      batting: [{ name: 'Virat Kohli', runs: 48, balls: 24, fours: 4, sixes: 3 }],
      bowling: [{ name: 'Pat Cummins', wickets: 2, runsConceded: 19, overs: '2.0' }],
      overSummaries: [{ over: 7, runs: 22 }],
    };
    const summary = await generateInningsSummary(match, inningsStats);
    assert.equal(summary.highlights.length, 3);
    assert.match(summary.highlights[0], /112\/4/);
    assert.match(summary.highlights[1], /Virat Kohli/);
    assert.match(summary.highlights[2], /Pat Cummins/);
  });
});
