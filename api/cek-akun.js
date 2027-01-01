// Vercel Serverless Function: proxy only to the user's chosen Jerexd REST API.
// The API key stays on the server and is never sent to the browser.
const API_URL = 'https://api.jerexd.my.id/api/stalker/tiktok';
const API_KEY = 'A-LJt7gRKlvAnQt9';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const username = String(body.username || '').trim().replace(/^@+/, '');
    if (!username || username.length > 50 || !/^[\w.]+$/.test(username)) {
      return res.status(400).json({ success: false, message: 'Username TikTok tidak valid.' });
    }

    const url = new URL(API_URL);
    url.searchParams.set('apikey', API_KEY);
    url.searchParams.set('username', username);

    const upstream = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    });
    if (!upstream.ok) {
      return res.status(502).json({ success: false, message: `API Jerexd merespons HTTP ${upstream.status}.` });
    }

    const payload = await upstream.json();
    if (!payload || payload.status !== true || !payload.result) {
      return res.status(404).json({ success: false, message: 'Profil tidak ditemukan atau API tidak mengembalikan data.' });
    }

    const profile = payload.result;
    return res.status(200).json({
      success: true,
      profile: {
        username: String(profile.username || username),
        nickname: String(profile.nickname || ''),
        bio: String(profile.bio || '')
      }
    });
  } catch (error) {
    const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return res.status(502).json({
      success: false,
      message: timedOut ? 'API Jerexd tidak merespons dalam 15 detik.' : 'Tidak bisa menghubungi API Jerexd. Coba lagi nanti.'
    });
  }
};
