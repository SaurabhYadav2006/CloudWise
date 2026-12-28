// Rules are checked top to bottom; the first match wins. The "How we decide" page shows this list.
export const SERVICE_RULES = [
  { model: 'IaaS', rule: 'You need OS-level control', when: (i) => i.osControl },
  { model: 'SaaS', rule: 'No OS control, and SaaS costs no more than PaaS', when: (i, c) => c.saas.total <= c.paas.total },
  { model: 'PaaS', rule: 'No OS control, and PaaS costs less than SaaS', when: () => true },
];
export const DEPLOYMENT_RULES = [
  { model: 'Hybrid', rule: 'Data must stay on campus, and peak traffic is over 3 times the average', when: (i, c, spiky) => i.dataOnCampus && spiky },
  { model: 'Private', rule: 'Data must stay on campus, and traffic is steady', when: (i) => i.dataOnCampus },
  { model: 'Community', rule: 'The system is shared with other colleges', when: (i) => i.shared },
  { model: 'Public', rule: 'No campus or sharing restriction', when: () => true },
];

export function recommend(input, { traffic, costs }) {
  const average = traffic.reduce((a, b) => a + b, 0) / 24;
  const peak = Math.max(...traffic);
  const spiky = peak > 3 * average;
  const s = SERVICE_RULES.find((r) => r.when(input, costs));
  const d = DEPLOYMENT_RULES.find((r) => r.when(input, costs, spiky));
  return {
    service: s.model,
    deployment: d.model,
    reason: `${s.model}: ${s.rule} (PaaS ₹${costs.paas.total}, SaaS ₹${costs.saas.total} a month). ${d.model}: ${d.rule} (peak ${peak} req/s, average ${Math.round(average)}).`,
  };
}
