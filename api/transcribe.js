// Server-side Groq Whisper call. The browser sends the audio file (at most about 4 MB,
// the Vercel limit); the key stays here, read from GROQ_API_KEY.
const fail = (res, status, message) => res.status(status).json({ error: { message } });

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(res, 503, 'Voice notes are not set up yet.');
  const expected = process.env.APP_PASSWORD;
  if (!expected) return fail(res, 503, 'AI password is not set up yet.');
  if (req.headers['x-app-password'] !== expected) return fail(res, 401, 'Wrong password.');

  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  const audio = Buffer.concat(parts);
  if (!audio.length) return fail(res, 400, 'No audio received.');

  const name = decodeURIComponent(req.headers['x-file-name'] || 'audio.wav');
  const form = new FormData();
  form.append('file', new Blob([audio], { type: req.headers['content-type'] || 'audio/wav' }), name);
  form.append('model', 'whisper-large-v3');
  form.append('language', 'en');
  form.append('temperature', '0');
  form.append('response_format', 'text');

  try {
    const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form
    });
    const text = await r.text();
    if (!r.ok) {
      let message = `Transcription failed (error ${r.status})`;
      try { message = JSON.parse(text).error?.message || message; } catch {}
      return fail(res, r.status, message);
    }
    return res.status(200).json({ text });
  } catch (e) {
    return fail(res, 502, 'Could not reach the transcriber. Please try again.');
  }
}
