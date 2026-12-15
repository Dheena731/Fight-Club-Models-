import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeRoomRound, judgeRound, parseJudgeText } from './judge.js';

const fighters = {
  a: { id: 'red-model', apiKey: 'red-key' },
  b: { id: 'blue-model', apiKey: 'blue-key' },
};

const decision = (a, b, rationale) => ({
  text: JSON.stringify({
    a: { wit: a, creativity: a, burns: a },
    b: { wit: b, creativity: b, burns: b },
    rationale,
  }),
});

test('Lab Wars uses a single server judge and normalizes the scores', async () => {
  const calls = [];
  const score = await judgeRoomRound({
    ...fighters, mode: 'roast', turnA: 'Red', turnB: 'Blue',
    judgeCall: async (judge) => {
      calls.push(judge);
      return decision(12, 4, 'Red wins.');
    },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].apiKey, process.env.JUDGE_API_KEY || process.env.ANTHROPIC_API_KEY);
  assert.deepEqual(score.total, { a: 30, b: 12 });
});

test('Lab Wars leaves tactics in play if the referee returns no scores', async () => {
  const score = await judgeRoomRound({
    ...fighters, mode: 'roast', turnA: 'Red', turnB: 'Blue',
    judgeCall: async () => ({ text: 'No decision' }),
  });
  assert.deepEqual(score.total, { a: 15, b: 15 });
});

test('judgeRound averages two anonymized fighter decisions', async () => {
  const score = await judgeRound({
    ...fighters,
    mode: 'roast',
    turnA: 'red line',
    turnB: 'blue line',
    judgeCall: async (fighter) => fighter.id === 'red-model'
      ? decision(8, 4, 'Red lands cleanly.')
      : decision(6, 8, 'Blue counters well.'),
  });

  assert.deepEqual(score.a, { wit: 7, creativity: 7, burns: 7 });
  assert.deepEqual(score.b, { wit: 6, creativity: 6, burns: 6 });
  assert.deepEqual(score.total, { a: 21, b: 18 });
  assert.equal(score.judges, 2);
  assert.match(score.rationale, /Split decision/);
});

test('judgeRound continues when one judge provider fails', async () => {
  const score = await judgeRound({
    ...fighters,
    mode: 'roast',
    turnA: 'red line',
    turnB: 'blue line',
    judgeCall: async (fighter) => {
      if (fighter.id === 'red-model') throw new Error('provider unavailable');
      return decision(5, 9, 'Blue wins.');
    },
  });

  assert.equal(score.judges, 1);
  assert.deepEqual(score.total, { a: 15, b: 27 });
});

test('judgeRound rejects instead of silently returning a draw when both judges fail', async () => {
  await assert.rejects(
    judgeRound({
      ...fighters,
      mode: 'roast',
      turnA: 'red line',
      turnB: 'blue line',
      judgeCall: async () => { throw new Error('provider unavailable'); },
    }),
    /Judges unavailable/,
  );
});

test('parseJudgeText extracts JSON and clamps invalid scores', () => {
  const parsed = parseJudgeText('commentary before {"a":{"wit":99,"creativity":0,"burns":"7"},"b":{},"rationale":"ok"} after');
  assert.deepEqual(parsed.a, { wit: 10, creativity: 1, burns: 7 });
  assert.deepEqual(parsed.b, { wit: 5, creativity: 5, burns: 5 });
});
