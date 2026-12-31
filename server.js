const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.disable('x-powered-by');

app.use('/css', express.static(path.join(ROOT, 'css')));
app.use('/js', express.static(path.join(ROOT, 'js')));
app.use('/assets', express.static(path.join(ROOT, 'assets')));

app.get('/manifest.json', (req, res) => {
  res.sendFile(path.join(ROOT, 'manifest.json'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(ROOT, 'sw.js'));
});

app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(ROOT, 'index.html'));
});

app.get('/download/bowgravity-youtube.zip', (req, res) => {
  const zipFile = path.join(ROOT, 'exports', 'bowgravity-youtube.zip');
  res.download(zipFile, 'bowgravity-youtube.zip', (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'YouTube Playables export ZIP not found. Run npm run export:youtube.' });
    }
  });
});

app.get('/download/bowgravity-crazygames.zip', (req, res) => {
  const zipFile = path.join(ROOT, 'exports', 'bowgravity-crazygames.zip');
  res.download(zipFile, 'bowgravity-crazygames.zip', (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'CrazyGames export ZIP not found. Run npm run export:crazygames.' });
    }
  });
});

app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).end();
  }
  if (path.extname(req.path)) {
    return res.status(404).end();
  }
  return res.sendFile(path.join(ROOT, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`BowGravity server listening on http://${HOST}:${PORT}`);
});
