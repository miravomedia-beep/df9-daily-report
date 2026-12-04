// Vercel serverless function (only used if you deploy the whole repo on Vercel instead of GitHub Pages + Cloudflare).
// Environment variables in Vercel: NOTION_TOKEN, NOTION_DATABASE_ID, FORM_KEY, (optional) ALLOWED_ORIGIN
import { handle, corsHeaders } from '../notion.js';

export default async function handler(req, res) {
  const cors = corsHeaders(req.headers.origin || '', process.env.ALLOWED_ORIGIN);
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const { status, body } = await handle(req.method, { 'x-form-key': req.headers['x-form-key'] || '' }, req.body, process.env);
  res.status(status).json(body);
}
