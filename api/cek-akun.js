// Vercel Serverless Function: proxy only to the user's chosen Jerexd REST API.
// The API key stays on the server and is never sent to the browser.
const { db } = require('./_supabase');
const API_URL = 'https://api.jerexd.my.id/api/stalker/tiktok';
const API_KEY = process.env.JEREXD_API_KEY;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ version: 'gen-selection-fix-1' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const username = String(body.username || '').trim().replace(/^@+/, '');
    const generation = Number(body.generation);
    if (!username || username.length > 50 || !/^[\w.]+$/.test(username) || (body.generation !== undefined && ![1,2].includes(generation))) {
      return res.status(400).json({ success: false, message: 'Username TikTok tidak valid.' });
    }

    const normalizedUsername = username.toLowerCase();
    const existing = await db(`member_records?tiktok_username=eq.${encodeURIComponent(normalizedUsername)}&select=id&limit=1`);
    if (Array.isArray(existing) && existing.length) return res.status(409).json({ success:false, message:'Username ini sudah pernah lolos seleksi dan terdaftar. Satu username hanya boleh bergabung ke satu GEN.' });
    if ([1,2].includes(generation)) {
      const [settings] = await db('site_settings?id=eq.1&select=gen1_open,gen2_open');
      if (!settings || settings[`gen${generation}_open`] !== true) return res.status(409).json({ success:false, message:`GEN ${generation} sedang terkunci. Pilih GEN yang masih terbuka.` });
    }

    if (!API_KEY) return res.status(500).json({ success: false, message: 'JEREXD_API_KEY belum diatur di Vercel.' });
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
    const p = { username: String(profile.username || username), nickname: String(profile.nickname || ''), bio: String(profile.bio || '') };
    const n = t => t.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF\uFE0F]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
    const nickOK = ['[mega]', "oe'", 'mega'].some(x => n(p.nickname).endsWith(x));
    const bioOK = /omega ?\| ?fam[iι]ly ?🔰|oe' ?🔰/.test(n(p.bio));
    let saved = false;
    if (nickOK && bioOK && [1,2].includes(generation)) {
      // Recheck the unique username immediately before insert. The database must
      // have a UNIQUE constraint on member_records.tiktok_username for race safety.
      const rows = await db('member_records?on_conflict=tiktok_username&select=id,tiktok_username,generation', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ tiktok_username: normalizedUsername, nickname: p.nickname, bio: p.bio, generation, passed_at: new Date().toISOString() }) });
      if (!Array.isArray(rows) || rows.length !== 1) return res.status(409).json({ success:false, message:'Username ini sudah pernah lolos seleksi dan terdaftar. Kamu tidak bisa mendaftar ulang dengan username yang sama.' });
      saved = true;
    }
    return res.status(200).json({ success: true, profile: p, nickOK, bioOK, saved, generation });
  } catch (error) {
    const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return res.status(502).json({
      success: false,
      message: timedOut ? 'API Jerexd tidak merespons dalam 15 detik.' : 'Tidak bisa menghubungi API Jerexd. Coba lagi nanti.'
    });
  }
};
