const crypto = require('crypto');
const env = () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Konfigurasi Supabase server belum lengkap.');
  return { url: url.replace(/\/$/, ''), key };
};
async function db(path, options = {}) {
  const { url, key } = env();
  const r = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const pinHash = pin => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pin), salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
};
const verifyPin = (pin, encoded) => {
  const [kind, salt, hash] = String(encoded || '').split(':');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const actual = crypto.scryptSync(String(pin), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};
function cookie(req, name='omega_session') {
  const match = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(req.headers.cookie || '');
  return match ? decodeURIComponent(match[1]) : '';
}
async function current(req) {
  const token = cookie(req);
  if (!token) return null;
  const rows = await db(`staff_sessions?token_hash=eq.${encodeURIComponent(sha(token))}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id,account_id,staff_accounts(id,login_id,role,profile_id,is_active)`);
  const row = rows && rows[0];
  const account = row && row.staff_accounts;
  return account && account.is_active ? { sessionId: row.id, ...account } : null;
}
function setCookie(res, token, maxAge=28800) {
  res.setHeader('Set-Cookie', `omega_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}
function clearCookie(res) { setCookie(res, '', 0); }
function json(res, status, data) { res.statusCode=status; res.setHeader('Content-Type','application/json; charset=utf-8'); res.setHeader('Cache-Control','no-store'); res.end(JSON.stringify(data)); }
function body(req) { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch { return {}; } }
module.exports = { db, sha, pinHash, verifyPin, current, setCookie, clearCookie, json, body };
