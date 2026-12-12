// Forwards the API's Gemini calls from Google Cloud Run, so Google sees the relay's
// address instead of the API host's. It holds no Google key: the caller's key passes
// through. RELAY_SECRET keeps anyone else from using it.
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const functions = require('@google-cloud/functions-framework');

const UPSTREAM = 'https://generativelanguage.googleapis.com';
const API_PATH = /^\/v1(beta|alpha)?\//;
// Only these request headers go to Google; the caller's address headers do not.
const REQUEST_HEADERS = ['accept', 'content-type', 'user-agent', 'x-goog-api-client', 'x-goog-api-key'];
const RESPONSE_HEADERS = ['content-type', 'retry-after'];

function sameSecret(given, expected) {
  const a = Buffer.from(given || '');
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

functions.http('relay', async (req, res) => {
  const secret = process.env.RELAY_SECRET;
  if (!secret) {
    res.status(500).send('RELAY_SECRET is not set.');
    return;
  }
  if (!sameSecret(req.get('x-relay-secret'), secret)) {
    res.status(403).send('Forbidden.');
    return;
  }
  if (!API_PATH.test(req.path)) {
    res.status(404).send('Not found.');
    return;
  }

  const headers = {};
  for (const name of REQUEST_HEADERS) {
    const value = req.get(name);
    if (value) headers[name] = value;
  }
  const init = { method: req.method, headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = req.rawBody;

  let upstream;
  try {
    upstream = await fetch(UPSTREAM + req.originalUrl, init);
  } catch (error) {
    res.status(502).send('Could not reach the Gemini API.');
    return;
  }

  res.status(upstream.status);
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) res.set(name, value);
  }
  if (!upstream.body) {
    res.end();
    return;
  }
  // Streamed answers (alt=sse) pass through as they arrive.
  Readable.fromWeb(upstream.body).pipe(res);
});
