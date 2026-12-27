const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
]);
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const [path] = request.url.split('?');
  const asset = assets.get(path);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }
  const [filename, type] = asset;
  try {
    const content = await readFile(join(__dirname, filename));
    response.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }).end(content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Quote Request Tracker is running at http://127.0.0.1:${port}`);
});
