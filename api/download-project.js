const path = require('path');
const fs = require('fs');
const archiver = require('archiver');
const { current, json } = require('./_supabase');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'GET') return json(res, 405, { message: 'Method not allowed' });
    const me = await current(req);
    if (!me || me.role !== 'owner') return json(res, 401, { message: 'Login Owner diperlukan.' });

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="OMEGA-FAMILY-Project.zip"');
    const archive = archiver('zip', { zlib: { level: 8 } });
    archive.on('error', err => {
      console.error(err);
      if (!res.headersSent) res.statusCode = 500;
      res.end('Gagal membuat arsip project.');
    });
    archive.pipe(res);
    const root = process.cwd();
    for (const item of ['index.html', 'api', 'css', 'js', 'README.md', 'package.json', 'vercel.json']) {
      const full = path.join(root, item);
      if (!fs.existsSync(full)) continue;
      const stat = fs.statSync(full);
      if (stat.isDirectory()) archive.directory(full, item);
      else archive.file(full, { name: item });
    }
    await archive.finalize();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) json(res, 500, { message: 'Gagal mengunduh project.' });
    else res.end();
  }
};
