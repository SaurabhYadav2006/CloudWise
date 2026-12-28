import { PARAMS, RATES, TEMPLATES } from './config.js';

const DAYS = 30;
const round = (n) => Math.round(n * 100) / 100;
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ceiling(rps / (capacity x target utilisation)), never below the minimum.
export function instancesNeeded(rps, capacity) {
  const raw = rps / (capacity * PARAMS.targetUtilisation);
  return Math.max(PARAMS.minInstances, Math.ceil(raw - 1e-9));
}

// An instance started in one hour serves only from the next hour.
// maxStep limits how many can be added per hour (PaaS: 1).
function simulate(traffic, capacity, maxStep = Infinity) {
  const needed = traffic.map((rps) => instancesNeeded(rps, capacity));
  let running = needed[23];
  let hours = [];
  for (let day = 0; day < 2; day++) { // day 1 is a warm-up, we keep day 2
    hours = needed.map((need, hour) => {
      const serving = Math.min(need, running);
      running = Math.min(need, running + maxStep);
      return { hour, needed: need, billed: running, serving, breach: serving < need };
    });
  }
  return hours;
}

function elasticity(hours, price) {
  const peak = Math.max(...hours.map((h) => h.needed));
  const fixed = peak * 24;
  const used = sum(hours.map((h) => h.billed));
  return {
    peakInstances: peak,
    wastePercent: round(((fixed - used) / fixed) * 100),
    monthlySaving: round((fixed - used) * price * DAYS),
    breachHours: hours.filter((h) => h.breach).map((h) => h.hour),
    hours,
  };
}

export function estimate({ users, traffic, template, storageGb, dataOutGb }) {
  const curve = traffic ?? TEMPLATES[template];
  const storage = storageGb * RATES.storagePerGbMonth;
  const transfer = dataOutGb * RATES.transferPerGb;
  const option = (compute, withData = true, extra = {}) => {
    const s = withData ? storage : 0;
    const t = withData ? transfer : 0;
    return { compute: round(compute), storage: round(s), transfer: round(t), total: round(compute + s + t), ...extra };
  };

  // Try every VM size and keep the cheapest (ties go to the smaller one).
  const vms = Object.entries(RATES.vm).map(([size, vm]) => {
    const hours = simulate(curve, vm.capacity);
    const compute = sum(hours.map((h) => h.billed)) * vm.pricePerHour * DAYS;
    return { size, vm, hours, compute, peak: Math.max(...hours.map((h) => h.needed)) };
  });
  const best = vms.reduce((a, b) => (b.compute < a.compute ? b : a));
  const reservedCost = (v) => v.peak * v.vm.pricePerHour * (1 - RATES.reserved.discount) * RATES.reserved.hoursPerMonth;
  const res = vms.reduce((a, b) => (reservedCost(b) < reservedCost(a) ? b : a));

  const paasHours = simulate(curve, RATES.paas.capacity, 1);
  const paasCompute = sum(paasHours.map((h) => h.billed)) * RATES.paas.pricePerHour * DAYS;

  const { onPrem } = RATES;
  const servers = Math.max(...curve.map((rps) => instancesNeeded(rps, onPrem.capacity)));

  return {
    traffic: curve,
    costs: {
      iaasOnDemand: option(best.compute, true, { vmSize: best.size }),
      iaasReserved: option(reservedCost(res), true, { vmSize: res.size, instances: res.peak }),
      paas: option(paasCompute),
      saas: option(users * RATES.saas.pricePerUserPerMonth, false),
      onPremise: option(servers * (onPrem.purchase / onPrem.months + onPrem.upkeepPerMonth), false, { servers }),
    },
    elasticity: {
      iaas: elasticity(best.hours, best.vm.pricePerHour),
      paas: elasticity(paasHours, RATES.paas.pricePerHour),
    },
  };
}

// Returns a list of error messages. An empty list means the input is valid.
export function validate(body = {}) {
  const errors = [];
  const isAmount = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e7;
  for (const field of ['users', 'storageGb', 'dataOutGb']) {
    if (!isAmount(body[field])) errors.push(`${field} must be a number from 0 to 10000000`);
  }
  if (isAmount(body.users) && !Number.isInteger(body.users)) errors.push('users must be a whole number');
  if (body.traffic !== undefined) {
    if (!Array.isArray(body.traffic) || body.traffic.length !== 24 || !body.traffic.every(isAmount)) {
      errors.push('traffic must be 24 numbers from 0 to 10000000');
    }
  } else if (!Object.hasOwn(TEMPLATES, body.template)) {
    errors.push(`send traffic, or template: ${Object.keys(TEMPLATES).join(' or ')}`);
  }
  return errors;
}
