const path = require('path');
const fs = require('fs');
const archiver = require('archiver');
const auth = require('./panel');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!auth.validOwnerCookie(req)) return res.status(401).send('Login Owner diperlukan.');
  if (req.method !== 'GET') return res.status(405).end();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="OMEGA-FAMILY-Project.zip"');
  const archive = archiver('zip', { zlib: { level: 8 } });
  archive.on('error', err => { if (!res.headersSent) res.status(500); res.end(String(err)); });
  archive.pipe(res);
  const root = path.join(process.cwd());
  for (const item of ['index.html', 'api', 'css', 'js', 'README.md', 'package.json', 'vercel.json']) {
    const full = path.join(root, item);
    if (!fs.existsSync(full)) continue;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) archive.directory(full, item);
    else archive.file(full, { name: item });
  }
  archive.finalize();
};
