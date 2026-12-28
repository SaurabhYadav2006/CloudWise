import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, instancesNeeded, validate } from './engine.js';

const base = { users: 10, storageGb: 50, dataOutGb: 100 };

test('instance formula', () => {
  assert.equal(instancesNeeded(0, 100), 1);
  assert.equal(instancesNeeded(70, 100), 1);
  assert.equal(instancesNeeded(71, 100), 2);
});

test('flat 100 req/s, hand calculated', () => {
  const { costs } = estimate({ ...base, traffic: Array(24).fill(100) });
  assert.equal(costs.iaasOnDemand.compute, 5760);
  assert.equal(costs.iaasReserved.compute, 3456);
  assert.equal(costs.paas.total, 4920);
  assert.equal(costs.saas.total, 1500);
  assert.equal(costs.onPremise.total, 9666.67);
});

test('a spike breaches, and PaaS ramps slower than IaaS', () => {
  const traffic = Array(24).fill(10);
  traffic[12] = traffic[13] = traffic[14] = 400;
  const { elasticity } = estimate({ ...base, traffic });
  assert.deepEqual(elasticity.iaas.breachHours, [12]);
  assert.deepEqual(elasticity.paas.breachHours, [12, 13, 14]);
});

test('bad input is rejected', () => {
  assert.ok(validate({}).length);
  assert.ok(validate({ ...base, traffic: [1, 2] }).length);
  assert.ok(validate({ ...base, template: 'toString' }).length);
});
