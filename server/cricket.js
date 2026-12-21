export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];

export const TEAMS = {
  IND: {
    name: 'India',
    code: 'IND',
    color: '#2563EB',
    batters: [
      'Rohit Sharma',
      'Yashasvi Jaiswal',
      'Virat Kohli',
      'Suryakumar Yadav',
      'Hardik Pandya',
      'Rishabh Pant',
      'Ravindra Jadeja',
      'Axar Patel',
      'Kuldeep Yadav',
      'Jasprit Bumrah',
      'Arshdeep Singh',
    ],
    bowlers: [
      'Jasprit Bumrah',
      'Arshdeep Singh',
      'Hardik Pandya',
      'Kuldeep Yadav',
      'Axar Patel',
    ],
  },
  AUS: {
    name: 'Australia',
    code: 'AUS',
    color: '#EAB308',
    batters: [
      'Travis Head',
      'David Warner',
      'Mitchell Marsh',
      'Glenn Maxwell',
      'Marcus Stoinis',
      'Tim David',
      'Matthew Wade',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
    ],
    bowlers: [
      'Mitchell Starc',
      'Pat Cummins',
      'Josh Hazlewood',
      'Adam Zampa',
      'Glenn Maxwell',
    ],
  },
};

export function formatOvers(legalBalls) {
  const safe = Math.max(0, Number(legalBalls) || 0);
  const overs = Math.floor(safe / 6);
  const balls = safe % 6;
  return `${overs}.${balls}`;
}

export function calcRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function getRunsBucket(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = getRunsBucket(actualRuns);
  const pIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const aIdx = PREDICTION_BUCKETS.indexOf(actualBucket);
  let points = 0;
  if (pIdx === aIdx) points = 10;
  else if (Math.abs(pIdx - aIdx) === 1) points = 3;
  return { actualRuns, actualBucket, points };
}

export function computeInningsStats(balls, inningsNum, battingTeam, bowlingTeam, oversPerInnings) {
  const inningsBalls = balls.filter((b) => b.innings === inningsNum);
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { total: 0, wide: 0, no_ball: 0, bye: 0, leg_bye: 0 };

  const battersMap = new Map();
  const bowlersMap = new Map();
  const fallOfWickets = [];
  const oversMap = new Map();

  const ensureBatter = (name) => {
    if (!battersMap.has(name)) {
      battersMap.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: 'not out',
      });
    }
    return battersMap.get(name);
  };

  const ensureBowler = (name) => {
    if (!bowlersMap.has(name)) {
      bowlersMap.set(name, {
        name,
        legalBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
      });
    }
    return bowlersMap.get(name);
  };

  for (const b of inningsBalls) {
    runs += b.totalRuns;
    if (b.isLegal) legalBalls += 1;
    if (b.runsExtra > 0) {
      extras.total += b.runsExtra;
      if (b.extraType && extras[b.extraType] !== undefined) {
        extras[b.extraType] += b.runsExtra;
      }
    }

    const batter = ensureBatter(b.batter);
    ensureBatter(b.nonStriker);
    if (b.extraType !== 'wide') {
      batter.balls += 1;
    }
    batter.runs += b.runsBatter;
    if (b.runsBatter === 4) batter.fours += 1;
    if (b.runsBatter === 6) batter.sixes += 1;

    const bowler = ensureBowler(b.bowler);
    if (b.isLegal) bowler.legalBalls += 1;
    if (b.extraType !== 'bye' && b.extraType !== 'leg_bye') {
      bowler.runsConceded += b.totalRuns;
    }
    if (b.extraType === 'wide') bowler.wides += 1;
    if (b.extraType === 'no_ball') bowler.noBalls += 1;

    if (b.isWicket) {
      wickets += 1;
      const outName = b.dismissedPlayer || b.batter;
      const outBatter = ensureBatter(outName);
      outBatter.isOut = true;
      outBatter.dismissal = b.wicketType === 'run out'
        ? 'run out'
        : `${b.wicketType || 'out'} b ${b.bowler}`;
      if (b.wicketType !== 'run out') {
        bowler.wickets += 1;
      }
      fallOfWickets.push({
        wicket: wickets,
        runs,
        over: formatOvers(legalBalls),
        player: outName,
      });
    }

    if (!oversMap.has(b.over)) {
      oversMap.set(b.over, { over: b.over, runs: 0, wickets: 0, legalBalls: 0, balls: [] });
    }
    const ov = oversMap.get(b.over);
    ov.runs += b.totalRuns;
    if (b.isWicket) ov.wickets += 1;
    if (b.isLegal) ov.legalBalls += 1;
    ov.balls.push({
      seq: b.seq,
      label: b.outcomeLabel,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      isLegal: b.isLegal,
      extraType: b.extraType,
    });
  }

  const batting = [...battersMap.values()].map((bt) => ({
    ...bt,
    strikeRate: bt.balls > 0 ? Number(((bt.runs / bt.balls) * 100).toFixed(1)) : 0,
  }));

  const bowling = [...bowlersMap.values()].map((bw) => ({
    ...bw,
    overs: formatOvers(bw.legalBalls),
    economy: bw.legalBalls > 0 ? Number(((bw.runsConceded / bw.legalBalls) * 6).toFixed(2)) : 0,
  }));

  const isComplete = wickets >= 10 || legalBalls >= oversPerInnings * 6;
  const currentOverNum = isComplete ? oversPerInnings : Math.floor(legalBalls / 6) + 1;
  const overSummaries = [...oversMap.values()].sort((a, b) => a.over - b.over);

  return {
    innings: inningsNum,
    battingTeam,
    bowlingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calcRunRate(runs, legalBalls),
    extras,
    batting,
    bowling,
    fallOfWickets,
    overSummaries,
    currentOverNum,
    isComplete,
    ballCount: inningsBalls.length,
  };
}

export function computeScorecard(match, cycleBalls) {
  const oversPerInnings = match.oversPerInnings || 10;
  const maxLegalBalls = oversPerInnings * 6;

  const inn1 = computeInningsStats(cycleBalls, 1, match.teamA, match.teamB, oversPerInnings);
  const inn2 = computeInningsStats(cycleBalls, 2, match.teamB, match.teamA, oversPerInnings);

  const hasInn2Started = inn2.ballCount > 0;
  const activeInningsNum = (inn1.isComplete || hasInn2Started) ? 2 : 1;
  const active = activeInningsNum === 1 ? inn1 : inn2;
  const target = inn1.isComplete ? inn1.runs + 1 : null;

  let statusText = `${active.battingTeam.code} batting`;
  let matchCompleted = false;
  let winner = null;
  let runsNeeded = null;
  let ballsRemaining = Math.max(0, maxLegalBalls - active.legalBalls);
  let requiredRunRate = null;

  if (activeInningsNum === 2 && target !== null) {
    runsNeeded = Math.max(0, target - inn2.runs);
    if (inn2.runs >= target) {
      matchCompleted = true;
      winner = match.teamB.code;
      statusText = `${match.teamB.name} won by ${10 - inn2.wickets} wicket${10 - inn2.wickets === 1 ? '' : 's'}`;
    } else if (inn2.isComplete) {
      matchCompleted = true;
      if (inn2.runs === inn1.runs) {
        winner = 'TIE';
        statusText = 'Match tied!';
      } else {
        winner = match.teamA.code;
        const margin = inn1.runs - inn2.runs;
        statusText = `${match.teamA.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
      }
    } else {
      requiredRunRate = ballsRemaining > 0 ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2)) : 0;
      statusText = `${match.teamB.code} need ${runsNeeded} off ${ballsRemaining} ball${ballsRemaining === 1 ? '' : 's'}`;
    }
  } else if (cycleBalls.length === 0) {
    statusText = match.tossSummary;
  }

  const lastBall = cycleBalls[cycleBalls.length - 1] || null;
  const currentOverEntry = active.overSummaries.find((o) => o.over === active.currentOverNum)
    || { over: active.currentOverNum, runs: 0, wickets: 0, legalBalls: 0, balls: [] };

  // Next open over for prediction (accounts for wides/no-balls that start an over before a legal ball).
  let nextPredictionOver = active.currentOverNum + 1;
  let nextPredictionInnings = activeInningsNum;
  if (active.legalBalls === 0) {
    nextPredictionOver = 1;
  } else if (active.legalBalls % 6 === 0 && !active.isComplete) {
    nextPredictionOver = Math.floor(active.legalBalls / 6) + 1;
  }
  const hasStartedNextOver = active.overSummaries.some(
    (o) => o.over === nextPredictionOver && o.balls.length > 0
  );
  if (hasStartedNextOver) {
    nextPredictionOver += 1;
  }
  if (nextPredictionOver > oversPerInnings) {
    if (activeInningsNum === 1) {
      nextPredictionInnings = 2;
      nextPredictionOver = 1;
    } else {
      nextPredictionOver = null;
    }
  }

  // Derive active crease players cleanly from the last ball + batting order
  const battingSquad = (TEAMS[active.battingTeam.code] || TEAMS.IND).batters;
  const bowlingSquad = (TEAMS[active.bowlingTeam.code] || TEAMS.AUS).bowlers;
  const outSet = new Set(active.batting.filter((b) => b.isOut).map((b) => b.name));

  let striker = battingSquad[0];
  let nonStriker = battingSquad[1];
  let currentBowler = bowlingSquad[0];

  if (lastBall && lastBall.innings === activeInningsNum) {
    const activeOrder = active.batting.map((b) => b.name);
    const nextBatter = battingSquad.find((name) => !outSet.has(name) && !activeOrder.includes(name));
    striker = lastBall.batter;
    nonStriker = lastBall.nonStriker;
    if (lastBall.isWicket) {
      const dismissed = lastBall.dismissedPlayer || lastBall.batter;
      if (nextBatter) {
        if (dismissed === striker) striker = nextBatter;
        else nonStriker = nextBatter;
      }
    }
    const swappedRuns = lastBall.extraType === 'wide'
      ? Math.max(0, lastBall.runsExtra - 1)
      : lastBall.runsBatter + (lastBall.extraType === 'bye' || lastBall.extraType === 'leg_bye' ? lastBall.runsExtra : 0);
    if (swappedRuns % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }
    if (lastBall.isLegal && lastBall.ballInOver === 6) {
      [striker, nonStriker] = [nonStriker, striker];
      const overIdx = Math.floor(lastBall.legalBallCount / 6);
      currentBowler = bowlingSquad[overIdx % bowlingSquad.length];
    } else {
      currentBowler = lastBall.bowler;
    }
  }

  const strikerStats = active.batting.find((b) => b.name === striker) || { name: striker, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0 };
  const nonStrikerStats = active.batting.find((b) => b.name === nonStriker) || { name: nonStriker, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0 };
  const bowlerStats = active.bowling.find((b) => b.name === currentBowler) || { name: currentBowler, overs: '0.0', runsConceded: 0, wickets: 0, economy: 0 };

  return {
    matchId: match.id,
    cycle: match.currentCycle,
    oversPerInnings,
    currentInnings: activeInningsNum,
    runs: active.runs,
    wickets: active.wickets,
    legalBalls: active.legalBalls,
    overs: active.overs,
    runRate: active.runRate,
    requiredRunRate,
    target,
    runsNeeded,
    ballsRemaining,
    statusText,
    matchCompleted,
    winner,
    battingTeam: active.battingTeam,
    bowlingTeam: active.bowlingTeam,
    striker: strikerStats,
    nonStriker: nonStrikerStats,
    bowler: bowlerStats,
    thisOver: currentOverEntry,
    nextPrediction: nextPredictionOver
      ? { innings: nextPredictionInnings, over: nextPredictionOver }
      : null,
    innings: [inn1, inn2],
    lastSeq: match.lastSeq,
  };
}
