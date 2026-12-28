const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const rupees = (n) => '₹' + n.toLocaleString('en-IN');

async function api(url, body) {
  const options = body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.errors.join(', '));
  return data;
}
const run = (task) => { $('#error').textContent = ''; task().catch((e) => { $('#error').textContent = e.message; }); };

function table(costs) {
  const names = { iaasOnDemand: 'IaaS on-demand', iaasReserved: 'IaaS reserved', paas: 'PaaS', saas: 'SaaS', onPremise: 'On-premise' };
  const rows = Object.entries(names).map(([key, name]) => {
    const c = costs[key];
    return `<tr><td>${name} ${c.vmSize ? `(${c.vmSize})` : ''}</td>${[c.compute, c.storage, c.transfer, c.total].map((n) => `<td>${rupees(n)}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="wrap"><table><tr><th>Option (per month)</th><th>Compute</th><th>Storage</th><th>Transfer</th><th>Total</th></tr>${rows}</table></div>`;
}

// Blue bar = instances needed, red = SLA breach, dashed line = fixed peak provisioning.
function chart(title, e) {
  const y = (n) => 150 - (n / e.peakInstances) * 130;
  const bars = e.hours.map((h) => `<rect x="${h.hour * 25 + 2}" y="${y(h.needed)}" width="20" height="${150 - y(h.needed)}" fill="${h.breach ? '#c62828' : '#3367b1'}"><title>Hour ${h.hour}: needed ${h.needed}, serving ${h.serving}</title></rect><text x="${h.hour * 25 + 12}" y="165" font-size="10" text-anchor="middle">${h.hour}</text>`).join('');
  return `<h3>${title} elasticity</h3><svg viewBox="0 0 600 170">${bars}<line x1="0" x2="600" y1="20" y2="20" stroke="#888" stroke-dasharray="6"/><text x="0" y="14" font-size="11">Fixed for peak: ${e.peakInstances}</text></svg>
  <p>Over-provisioning waste with fixed: <b>${e.wastePercent}%</b>. Saved by scaling: <b>${rupees(e.monthlySaving)}</b> a month.<br>SLA breach hours (red): ${e.breachHours.join(', ') || 'none'}</p>`;
}

function show(r, title = '') {
  const { recommendation: rec, costs, elasticity } = r;
  return `<h2>${esc(title)}</h2><h3>Recommended: ${rec.service} on ${rec.deployment} cloud</h3><p>${esc(rec.reason)}</p>${table(costs)}${chart('IaaS', elasticity.iaas)}${chart('PaaS', elasticity.paas)}`;
}

function readForm() {
  const f = $('#form').elements;
  const body = { name: f.name.value, template: f.template.value };
  for (const k of ['users', 'storageGb', 'dataOutGb']) body[k] = Number(f[k].value);
  for (const k of ['osControl', 'dataOnCampus', 'shared']) body[k] = f[k].checked;
  if (!body.template) body.traffic = f.traffic.value.split(',').map((v) => (v.trim() ? Number(v) : null));
  return body;
}

$('#form').addEventListener('submit', (event) => {
  event.preventDefault();
  run(async () => {
    if (event.submitter.value === 'save') location.href = (await api('/api/scenarios', readForm())).url;
    else $('#out').innerHTML = show(await api('/api/estimate', readForm()));
  });
});

run(async () => {
  const [, route, id] = location.pathname.split('/');
  if (!route) $('#form').hidden = false;
  if (route === 'scenario') {
    const s = await api(`/api/scenarios/${encodeURIComponent(id)}`);
    $('#out').innerHTML = `<p>Shareable link: ${esc(location.href)}</p>` + show(s.result, s.name);
  }
  if (route === 'rules') {
    const rules = await api('/api/rules');
    $('#out').innerHTML = Object.entries(rules).map(([kind, list]) => `<h3>${kind} model (first match wins)</h3><ol>${list.map((r) => `<li>${r.rule}: <b>${r.model}</b></li>`).join('')}</ol>`).join('');
  }
  if (route === 'compare') {
    const list = await api('/api/scenarios');
    const options = list.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    $('#out').innerHTML = `<p><select id="a">${options}</select> <select id="b">${options}</select> <button id="go">Compare</button></p><div class="cols" id="cols"></div>`;
    $('#go').onclick = () => run(async () => {
      const two = await Promise.all(['#a', '#b'].map((s) => api(`/api/scenarios/${$(s).value}`)));
      $('#cols').innerHTML = two.map((s) => `<div>${show(s.result, s.name)}</div>`).join('');
    });
  }
});
