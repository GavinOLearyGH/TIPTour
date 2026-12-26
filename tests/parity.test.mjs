import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyGolden } from '../scripts/parity.mjs';

test('all source-generated campaign traces, complete states and hole-by-hole results are identical',()=>{
  const coverage=verifyGolden();
  assert.equal(coverage.campaigns,312);
  assert.equal(coverage.transitions,34605);
  assert.equal(coverage.simulatedHoles,11232);
  assert.deepEqual(coverage.courses,['balanced','links','long','precision','short']);
  assert.deepEqual(coverage.focusIds,['distance','flight','lies','pace','scramble']);
  assert.deepEqual(coverage.externalKinds,['closure','offer','work']);
  assert.equal(coverage.eventIds.length,11);
});
