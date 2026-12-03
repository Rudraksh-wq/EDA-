const money = (v) => new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(v);

function setText(id, value) { document.getElementById(id).textContent = value; }

function drawChart(rows, correlation) {
  const svg = document.getElementById('scatter');
  const W = 900, H = 380, pad = {l:58, r:18, t:18, b:42};
  const xMin = 0, xMax = Math.max(...rows.map(r => r.YearsExperience)) + 0.6;
  const yMin = 30000, yMax = Math.max(...rows.map(r => r.Salary)) + 10000;
  const sx = x => pad.l + (x-xMin)/(xMax-xMin)*(W-pad.l-pad.r);
  const sy = y => H-pad.b - (y-yMin)/(yMax-yMin)*(H-pad.t-pad.b);
  let html = '';
  [40000,60000,80000,100000,120000,140000].forEach(y => { html += `<line class="gridline" x1="${pad.l}" x2="${W-pad.r}" y1="${sy(y)}" y2="${sy(y)}"/><text class="axis-label" x="${pad.l-10}" y="${sy(y)+4}" text-anchor="end">${Math.round(y/1000)}k</text>`; });
  [0,3,6,9,12,15].forEach(x => { html += `<line class="gridline" x1="${sx(x)}" x2="${sx(x)}" y1="${pad.t}" y2="${H-pad.b}"/><text class="axis-label" x="${sx(x)}" y="${H-15}" text-anchor="middle">${x}</text>`; });
  html += `<line class="axis" x1="${pad.l}" x2="${W-pad.r}" y1="${H-pad.b}" y2="${H-pad.b}"/><line class="axis" x1="${pad.l}" x2="${pad.l}" y1="${pad.t}" y2="${H-pad.b}"/>`;
  const slope = rows.reduce((a,r)=>a+r.Predicted,0); // use endpoints already provided by API
  const first = rows[0], last = rows[rows.length-1];
  html += `<line class="fit" x1="${sx(first.YearsExperience)}" y1="${sy(first.Predicted)}" x2="${sx(last.YearsExperience)}" y2="${sy(last.Predicted)}"/>`;
  rows.forEach(r => { html += `<circle class="point" cx="${sx(r.YearsExperience)}" cy="${sy(r.Salary)}" r="5"/>`; });
  html += `<text class="axis-label" x="${(pad.l+W-pad.r)/2}" y="${H+1}" text-anchor="middle">Years of experience</text>`;
  svg.innerHTML = html;
  setText('chartCorr', correlation.toFixed(3));
}

function drawHistogram(rows) {
  const svg = document.getElementById('histogram'), W=520, H=250, p={l:35,r:12,t:12,b:35};
  const values=rows.map(r=>r.Salary), min=Math.min(...values), max=Math.max(...values), bins=6, counts=Array(bins).fill(0), step=(max-min)/bins;
  values.forEach(v=>counts[Math.min(bins-1,Math.floor((v-min)/step))]++); const peak=Math.max(...counts), bw=(W-p.l-p.r)/bins;
  let h=''; counts.forEach((count,i)=>{const bh=(count/peak)*(H-p.t-p.b-8), x=p.l+i*bw+5, y=H-p.b-bh; h+=`<rect class="bar ${i%2?'alt':''}" x="${x}" y="${y}" width="${bw-10}" height="${bh}" rx="5"/><text class="axis-label" x="${x+bw/2-5}" y="${H-15}" text-anchor="middle">${Math.round((min+i*step)/1000)}k</text><text class="axis-label" x="${x+bw/2-5}" y="${y-6}" text-anchor="middle">${count}</text>`});
  h+=`<line class="axis" x1="${p.l}" x2="${W-p.r}" y1="${H-p.b}" y2="${H-p.b}"/>`; svg.innerHTML=h;
}

function drawExperienceBars(rows) {
  const svg=document.getElementById('experienceBars'), W=520,H=250,p={l:35,r:12,t:12,b:35}, bands=['0–3','3–6','6–9','9–12','12+'], counts=Array(5).fill(0);
  rows.forEach(r=>{const i=Math.min(4,Math.floor(r.YearsExperience/3)); counts[i]++}); const peak=Math.max(...counts), bw=(W-p.l-p.r)/bands.length; let h='';
  counts.forEach((count,i)=>{const bh=(count/peak)*(H-p.t-p.b-8),x=p.l+i*bw+9,y=H-p.b-bh;h+=`<rect class="bar" x="${x}" y="${y}" width="${bw-18}" height="${bh}" rx="5"/><text class="axis-label" x="${x+bw/2-9}" y="${H-15}" text-anchor="middle">${bands[i]}</text><text class="axis-label" x="${x+bw/2-9}" y="${y-6}" text-anchor="middle">${count}</text>`});
  h+=`<line class="axis" x1="${p.l}" x2="${W-p.r}" y1="${H-p.b}" y2="${H-p.b}"/>`;svg.innerHTML=h;
}

function drawResiduals(rows) {
  const svg=document.getElementById('residuals'),W=1040,H=250,p={l:40,r:12,t:15,b:35},max=Math.max(...rows.map(r=>Math.abs(r.Salary-r.Predicted))), bw=(W-p.l-p.r)/rows.length; let h='';
  const sy=v=>H/2-(v/(max||1))*(H/2-p.t-10); h+=`<line class="zero-line" x1="${p.l}" x2="${W-p.r}" y1="${H/2}" y2="${H/2}"/><text class="axis-label" x="${p.l-8}" y="${H/2+4}" text-anchor="end">0</text>`;
  rows.forEach((r,i)=>{const error=r.Salary-r.Predicted,x=p.l+i*bw+bw/2,y=sy(error),base=H/2,top=Math.min(y,base),bh=Math.abs(y-base);h+=`<rect class="residual ${error>0?'positive':''}" x="${x-4}" y="${top}" width="8" height="${Math.max(2,bh)}" rx="3"/><text class="axis-label" x="${x}" y="${H-15}" text-anchor="middle">${r.YearsExperience}</text>`}); svg.innerHTML=h;
}

async function init() {
  const [overview, data] = await Promise.all([fetch('/api/overview').then(r=>r.json()), fetch('/api/data').then(r=>r.json())]);
  setText('slope', money(overview.model.slope)); setText('slopeEq', money(overview.model.slope)); setText('intercept', money(overview.model.intercept));
  setText('correlation', overview.correlation.toFixed(3)); setText('avgSalary', money(overview.salary.mean)); setText('medianSalary', money(overview.salary.median));
  setText('r2', overview.model.r2.toFixed(3)); setText('mae', money(overview.model.mae)); setText('testRows', overview.model.test_rows);
  setText('missing', overview.missing); setText('duplicates', overview.duplicates); setText('outliers', overview.outliers);
  setText('range', `${overview.experience.min} – ${overview.experience.max}`); setText('errorBadge', `MAE ${money(overview.model.mae)}`); drawChart(data, overview.correlation); drawHistogram(data); drawExperienceBars(data); drawResiduals(data);
}

document.getElementById('predictForm').addEventListener('submit', async e => {
  e.preventDefault();
  const result = document.getElementById('predictionResult');
  result.textContent = 'Calculating…';
  const response = await fetch('/api/predict', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({years:document.getElementById('years').value})});
  const data = await response.json();
  if (!response.ok) { result.textContent = data.error; return; }
  result.innerHTML = `Estimated salary<strong>${money(data.prediction)}</strong>${data.in_range ? '' : '<span class="warning">Outside the observed experience range.</span>'}`;
});

init().catch(() => { document.querySelector('.subhead').textContent = 'Unable to load the data pipeline. Check that the server is running.'; });

document.getElementById('themeToggle').addEventListener('click', () => {
  document.documentElement.classList.toggle('light-mode');
  const isLight = document.documentElement.classList.contains('light-mode');
  document.getElementById('themeToggle').textContent = isLight ? 'Dark theme' : 'Light theme';
  document.getElementById('themeToggle').setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
});
