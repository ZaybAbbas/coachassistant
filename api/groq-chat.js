// Server-side Groq call for voice-note summaries. The key is read from the GROQ_API_KEY
// setting in Vercel and never reaches the browser. Do not rename it to VITE_*.
const fail = (res, status, message) => res.status(status).json({ error: { message } });

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(res, 503, 'Voice notes are not set up yet.');

  const body = req.body || {};
  if (!Array.isArray(body.messages)) return fail(res, 400, 'Nothing to send to the AI.');

  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      // Only the summary settings are allowed, so this can't be used for anything else.
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b', reasoning_effort: 'low', max_completion_tokens: 3000,
        temperature: 0.3, response_format: { type: 'json_object' }, messages: body.messages.slice(0, 2)
      })
    });
    const wait = r.headers.get('retry-after');
    if (wait) res.setHeader('retry-after', wait);
    return res.status(r.status).json(await r.json().catch(() => ({})));
  } catch (e) {
    return fail(res, 502, 'Could not reach the AI. Please try again.');
  }
}
