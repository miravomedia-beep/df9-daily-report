// SINGLE-FILE version of the Worker, for pasting into the Cloudflare dashboard
// (Workers & Pages > Create > Start with Hello World > Edit code > paste this > Deploy).
// Then add in Settings > Variables and Secrets:
//   NOTION_TOKEN (Secret), FORM_KEY (Secret), NOTION_DATABASE_ID = 42c5b8198b938181b98def320d0fb5ee, ALLOWED_ORIGIN (optional)
// Generated from notion.js + worker.js; edit those and regenerate rather than editing this by hand.

// Shared logic: validates a report from the form and writes it to the Notion database.
// Used by both worker/worker.js (Cloudflare) and api/submit.js (Vercel).

const NOTION_VERSION = '2022-06-28';
const NUM_FIELDS = {
  genAds: 'New leads (ads)', genOther: 'Other new leads', called: 'Leads called',
  answered: 'Calls answered', texted: 'Leads messaged', followups: 'Follow-ups',
  warm: 'Moved to warm', hot: 'Moved to hot', clients: 'New paying clients',
  lost: 'Dropped', quotes: 'Quotes sent', dealValue: 'Value closed'
};

const str = (v, max = 1900) => String(v ?? '').trim().slice(0, max);
const rt = (v) => { const s = str(v); return s ? [{ type: 'text', text: { content: s } }] : []; };
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0; };

function cleanReport(body) {
  if (!body || typeof body !== 'object') throw new Error('Empty report');
  const date = str(body.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Report date is missing or invalid');
  const rows = (list, keys, cap) => (Array.isArray(list) ? list : []).slice(0, cap)
    .map(r => Object.fromEntries(keys.map(k => [k, str(r?.[k], 500)])))
    .filter(r => Object.values(r).some(Boolean));
  const n = {};
  for (const k of Object.keys(NUM_FIELDS)) n[k] = num(body.n?.[k]);
  return {
    date,
    who: str(body.who, 80) || 'Shivani',
    n,
    leads: rows(body.leads, ['name', 'phone', 'stage', 'via', 'next'], 60),
    meetings: rows(body.meetings, ['who', 'mode', 'topic', 'outcome'], 15),
    visits: rows(body.visits, ['who', 'place', 'purpose', 'outcome'], 15),
    tasks: str(body.tasks, 4000),
    blockers: str(body.blockers),
    tomorrow: str(body.tomorrow),
    submittedAt: new Date().toISOString()
  };
}

function prettyDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function properties(r) {
  const p = {
    'Report': { title: rt(`${r.who} – ${prettyDate(r.date)}`) },
    'Date': { date: { start: r.date } },
    'Filled by': { rich_text: rt(r.who) },
    'Meetings': { number: r.meetings.length },
    'Site visits': { number: r.visits.length },
    'Meeting topics': { rich_text: rt(r.meetings.map(m => `${m.who}: ${m.topic}`).join(' · ')) },
    'Site visit locations': { rich_text: rt(r.visits.map(v => `${v.who}, ${v.place}`).join(' · ')) },
    'Stuck / help needed': { rich_text: rt(r.blockers) },
    'Plan for tomorrow': { rich_text: rt(r.tomorrow) },
    'Submitted at': { date: { start: r.submittedAt } }
  };
  for (const [k, name] of Object.entries(NUM_FIELDS)) p[name] = { number: r.n[k] };
  return p;
}

const h2 = (t) => ({ object: 'block', type: 'heading_2', heading_2: { rich_text: rt(t) } });
const para = (t) => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: rt(t) } });
const bullet = (t) => ({ object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: rt(t) } });
function table(header, rows) {
  const row = (cells) => ({ type: 'table_row', table_row: { cells: cells.map(c => rt(c || '–')) } });
  return { object: 'block', type: 'table', table: { table_width: header.length, has_column_header: true, has_row_header: false, children: [row(header), ...rows.map(row)] } };
}

function blocks(r) {
  const b = [];
  const n = r.n;
  b.push(h2('Summary'));
  b.push(para(`New leads ${n.genAds + n.genOther} (ads ${n.genAds}) · Called ${n.called} · Answered ${n.answered} · Messaged ${n.texted} · Follow-ups ${n.followups}`));
  b.push(para(`Warm ${n.warm} · Hot ${n.hot} · New clients ${n.clients} · Dropped ${n.lost} · Quotes ${n.quotes} · Closed ₹${n.dealValue.toLocaleString('en-IN')}`));
  if (r.leads.length) { b.push(h2('Key leads')); b.push(table(['Lead', 'Phone', 'Stage', 'Contacted by', 'Notes / next step'], r.leads.map(l => [l.name, l.phone, l.stage, l.via, l.next]))); }
  if (r.meetings.length) { b.push(h2('Meetings')); b.push(table(['Met with', 'Where', 'About', 'Outcome'], r.meetings.map(m => [m.who, m.mode, m.topic, m.outcome]))); }
  if (r.visits.length) { b.push(h2('Site visits')); b.push(table(['Client', 'Location', 'Purpose', 'Outcome'], r.visits.map(v => [v.who, v.place, v.purpose, v.outcome]))); }
  const lines = r.tasks.split('\n').map(s => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 60);
  if (lines.length) { b.push(h2('Other work today')); lines.forEach(l => b.push(bullet(l))); }
  if (r.blockers) { b.push(h2('Stuck / help needed')); b.push(para(r.blockers)); }
  if (r.tomorrow) { b.push(h2('Plan for tomorrow')); b.push(para(r.tomorrow)); }
  return b.slice(0, 100);
}

async function notion(token, path, method, body) {
  const res = await fetch('https://api.notion.com/v1/' + path, {
    method,
    headers: { 'Authorization': 'Bearer ' + token, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Notion ${res.status}: ${data.message || 'request failed'}`);
  return data;
}

// One page per date: an earlier report for the same date is moved to Notion's trash, then the new one is created.
async function saveReport(report, env) {
  const { NOTION_TOKEN, NOTION_DATABASE_ID } = env;
  if (!NOTION_TOKEN || !NOTION_DATABASE_ID) throw new Error('Server is missing NOTION_TOKEN or NOTION_DATABASE_ID');
  const found = await notion(NOTION_TOKEN, `databases/${NOTION_DATABASE_ID}/query`, 'POST', {
    filter: { property: 'Date', date: { equals: report.date } }, page_size: 10
  });
  for (const pg of found.results || []) await notion(NOTION_TOKEN, `pages/${pg.id}`, 'PATCH', { archived: true });
  const page = await notion(NOTION_TOKEN, 'pages', 'POST', {
    parent: { database_id: NOTION_DATABASE_ID },
    icon: { type: 'emoji', emoji: '📋' },
    properties: properties(report),
    children: blocks(report)
  });
  return { url: page.url, replaced: (found.results || []).length };
}

// Shared request handling for both platforms. Returns { status, body }.
async function handle(method, headers, rawBody, env) {
  if (method !== 'POST') return { status: 405, body: { error: 'Use POST' } };
  const key = headers['x-form-key'] || '';
  if (!env.FORM_KEY || key !== env.FORM_KEY) return { status: 401, body: { error: 'Wrong team code' } };
  let report;
  try { report = cleanReport(typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody); }
  catch (e) { return { status: 400, body: { error: e.message || 'Bad report' } }; }
  try { const out = await saveReport(report, env); return { status: 200, body: { ok: true, ...out } }; }
  catch (e) { return { status: 502, body: { error: e.message } }; }
}

function corsHeaders(origin, allowed) {
  const list = String(allowed || '*').split(',').map(s => s.trim()).filter(Boolean);
  const ok = list.includes('*') || list.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (list.includes('*') ? '*' : origin) : list[0] || 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Form-Key',
    'Vary': 'Origin'
  };
}


export default {
  async fetch(request, env) {
    const cors = corsHeaders(request.headers.get('Origin') || '', env.ALLOWED_ORIGIN);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const headers = { 'x-form-key': request.headers.get('X-Form-Key') || '' };
    const raw = request.method === 'POST' ? await request.text() : '';
    const { status, body } = await handle(request.method, headers, raw, env);
    return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
};
