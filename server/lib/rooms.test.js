import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS } from '../../shared/fighters.js';

process.env.LOCAL_CLI = '1';                                        // models resolve without keys; nothing here calls one
const { createRoom, joinRoom, getRoom, setModel, setSettings, publicState, clashWinner, roundDamage } = await import('./rooms.js');

test('two players join by code, a third is refused', () => {
  const host = createRoom('Ada');
  const guest = joinRoom(host.code.toLowerCase(), 'Bob');
  assert.equal(guest.seat, 'b');
  assert.throws(() => joinRoom(host.code, 'Eve'), /two players/);
  assert.throws(() => joinRoom('ZZZZZ', 'Eve'), /No match/);
});

test('public state never carries tokens or keys', () => {
  const host = createRoom('Ada');
  joinRoom(host.code, 'Bob');
  setModel(host.code, host.token, { id: 'claude', apiKey: 'sk-secret-value' });
  const json = JSON.stringify(publicState(getRoom(host.code)));
  assert.ok(!json.includes('sk-secret-value') && !json.includes(host.token));
  assert.equal(publicState(getRoom(host.code)).seats.a.model, FIGHTERS.claude.name);
});

test('a rejected custom endpoint leaves the current room fighter in place', () => {
  const host = createRoom('Ada');
  setModel(host.code, host.token, { id: 'gpt' });
  const spec = { provider: 'custom', model: 'test', baseURL: 'file:///example' };
  assert.throws(() => setModel(host.code, host.token, spec), /URL|HTTPS/);
  assert.equal(publicState(getRoom(host.code)).seats.a.model, FIGHTERS.gpt.name);
});

test('only the host sets the rules, and only with a seat token', () => {
  const host = createRoom('Ada'), guest = joinRoom(host.code, 'Bob');
  assert.throws(() => setSettings(host.code, guest.token, { rounds: 5 }), /host/);
  assert.throws(() => setSettings(host.code, 'not-a-token', { rounds: 5 }), /not in this match/);
  setSettings(host.code, host.token, { rounds: 5, mode: 'injection' });
  assert.deepEqual([getRoom(host.code).rounds, getRoom(host.code).mode], [5, 'injection']);
});

test('tactics beat each other in a ring; damage scales and caps', () => {
  assert.equal(clashWinner('savage', 'clever'), 'a');
  assert.equal(clashWinner('savage', 'counter'), 'b');
  assert.equal(clashWinner('clever', 'clever'), null);
  assert.equal(roundDamage(5, false), 17);
  assert.equal(roundDamage(5, true), 21);
  assert.equal(roundDamage(30, true), 45);
});
