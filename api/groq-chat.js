// Server-side Groq call for voice-note summaries. The key is read from the GROQ_API_KEY
// setting in Vercel and never reaches the browser. Do not rename it to VITE_*.
const fail = (res, status, message) => res.status(status).json({ error: { message } });

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(res, 503, 'Voice notes are not set up yet.');
  const expected = process.env.APP_PASSWORD;
  if (!expected) return fail(res, 503, 'AI password is not set up yet.');
  if (req.headers['x-app-password'] !== expected) return fail(res, 401, 'Wrong password.');

  const body = req.body || {};
  if (!Array.isArray(body.messages)) return fail(res, 400, 'Nothing to send to the AI.');

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const wait = r.headers.get('retry-after');
    if (wait) res.setHeader('retry-after', wait);
    return res.status(r.status).json(await r.json().catch(() => ({})));
  } catch (e) {
    return fail(res, 502, 'Could not reach the AI. Please try again.');
  }
}
