// Cloudflare Worker: receives the form and writes it to Notion.
// Secrets (set with `npx wrangler secret put NAME`): NOTION_TOKEN, FORM_KEY
// Vars (wrangler.toml): NOTION_DATABASE_ID, ALLOWED_ORIGIN
import { handle, corsHeaders } from '../notion.js';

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
