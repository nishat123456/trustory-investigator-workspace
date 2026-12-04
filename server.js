'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const run = promisify(execFile);
const {createProcessor, ProcessingError} = require('./aws-processing');
const crypto = require('node:crypto');
const root = __dirname;
const allowed = new Set(['index.html', 'styles.css', 'app.js', 'modules.js', 'cloud.js', 'core.js', 'workflow.js', 'test-cases.js', 'charts.js', 'ami.js', 'data/cases.js', 'vendor/lucide.min.js', 'assets/aws-demo/case.json', 'assets/aws-demo/account-a.mp4', 'assets/aws-demo/account-b.mp4', 'assets/favicon.svg', 'assets/product-comparison.webp', 'assets/product-mobile.webp', 'manifest.webmanifest', 'sw.js', 'presentation.html', 'presentation.css', 'presentation.js', 'showcase.html', 'showcase.css', 'showcase.js']);
// Presentation and demo assets are enumerated once from fixed directories, so requests can only reach
// files that existed at startup with an expected extension (no path traversal, no dotfiles).
const assetDirs = ['experience', 'design', 'vendor/gsap', 'vendor/lenis', 'assets/fonts', 'assets/demo', 'assets/ami', 'assets/test-cases'];
const assetExt = /\.(html|css|js|json|woff2|webp|png|mp4|wav|mp3|m4a|txt|docx|pdf)$/;
for (const dir of assetDirs) {
  try {
    for (const entry of fs.readdirSync(path.join(root, dir), {recursive: true, withFileTypes: true})) {
      if (!entry.isFile() || entry.name.startsWith('.') || !assetExt.test(entry.name)) continue;
      allowed.add(path.relative(root, path.join(entry.parentPath || entry.path, entry.name)).split(path.sep).join('/'));
    }
  } catch { /* optional directory */ }
}
const routes = {'experience': 'experience/index.html', 'experience/': 'experience/index.html'};
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json':'application/json; charset=utf-8', '.mp4':'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
const headers = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'self'; frame-ancestors 'self'"
};

async function probeAws() {
  try {
    const profile = process.env.TRUSTORY_AWS_PROFILE || 'trustory';
    const {stdout} = await run('aws', ['sts', 'get-caller-identity', '--profile', profile, '--region', 'us-east-1', '--output', 'json', '--no-cli-pager'], {timeout: 12000, maxBuffer: 65536, env: {...process.env, AWS_MAX_ATTEMPTS: '1', AWS_EC2_METADATA_DISABLED: 'true'}});
    const identity = JSON.parse(stdout);
    const expectedAccount = process.env.TRUSTORY_AWS_ACCOUNT || '833068513438';
    if (identity.Account !== expectedAccount) throw new Error('Unexpected account');
    const role = /^arn:aws:sts::\d{12}:assumed-role\/AWSReservedSSO_(.+)_[a-f0-9]{16}\//.exec(identity.Arn)?.[1];
    if (!role) throw new Error('SSO role required');
    return {connected: true, account: identity.Account, role, region: 'us-east-1', cloudProcessing: true};
  } catch {
    return {connected: false, region: 'us-east-1', cloudProcessing: false, message: 'AWS SSO is unavailable. Sign in with aws sso login --profile trustory, then check again.'};
  }
}

function createApp(options = {}) {
  let cached, checkedAt = 0, pending;
  const probe = options.probeAws || probeAws;
  const processor = options.processor || createProcessor();
  const token = crypto.randomBytes(32).toString('hex');
  const json = (res, status, value) => {
    res.writeHead(status, {...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(value));
  };
  return http.createServer(async (req, res) => {
    const host = req.headers.host;
    const port = req.socket.localPort;
    if (![`${'127.0.0.1'}:${port}`, `localhost:${port}`].includes(host)) {res.writeHead(403); res.end('Local host only'); return;}
    let file;
    try {file = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) || 'index.html';}
    catch {res.writeHead(400); res.end(); return;}
    file = routes[file] || file;
    if (file.startsWith('api/aws/') && req.headers.origin && req.headers.origin !== `http://${host}`) {
      json(res, 403, {error: 'Same-origin requests required.'}); return;
    }
    if (file === 'api/aws/config' && req.method === 'GET') {
      json(res, 200, {...processor.config(), token}); return;
    }
    if (/^api\/aws\/jobs\/[a-f0-9-]{36}$/.test(file) && req.method === 'GET') {
      const job = processor.get(file.split('/').pop());
      json(res, job ? 200 : 404, job || {error: 'Job unavailable. The server may have restarted.'}); return;
    }
    if (['api/aws/extract', 'api/aws/compare'].includes(file) && req.method === 'POST') {
      if (req.headers.origin !== `http://${host}` || req.headers['x-trustory-token'] !== token) {
        json(res, 403, {error: 'Open the app on this server and retry.'}); return;
      }
      if (!String(req.headers['content-type']).startsWith('application/json')) {json(res, 415, {error: 'JSON body required.'}); return;}
      try {
        const chunks = []; let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 36 * 1024 * 1024) throw new ProcessingError('Request exceeds 36 MB.', 413);
          chunks.push(chunk);
        }
        let input;
        try {input = JSON.parse(Buffer.concat(chunks).toString('utf8'));}
        catch {throw new ProcessingError('Invalid request JSON.');}
        json(res, 202, processor.start(file.endsWith('/extract') ? 'extract' : 'compare', input));
      } catch (error) {json(res, error.status || 500, {error: error instanceof ProcessingError ? error.message : 'Processing could not start.'});}
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {res.writeHead(405, {Allow: 'GET, HEAD'}); res.end(); return;}
    if (file === 'api/aws/status') {
      if (req.headers.origin && req.headers.origin !== `http://${host}`) {res.writeHead(403); res.end(); return;}
      try {
        // Identity checks remain explicit. Processing starts through separate authenticated local requests.
        if (!cached || Date.now() - checkedAt > 30000) {
          pending ||= Promise.resolve().then(probe).then(value => {cached = value; checkedAt = Date.now();}).finally(() => {pending = null;});
          await pending;
        }
        const body = JSON.stringify({...cached, checkedAt: new Date(checkedAt).toISOString()});
        res.writeHead(200, {...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
        res.end(req.method === 'HEAD' ? undefined : body);
      } catch {res.writeHead(503, {'Cache-Control': 'no-store'}); res.end('Connection check unavailable');}
      return;
    }
    if (!allowed.has(file)) {res.writeHead(404); res.end('Not found'); return;}
    fs.readFile(path.join(root, file), (error, data) => {
      if (error) {res.writeHead(500); res.end('File unavailable'); return;}
      res.writeHead(200, {...headers, 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': data.length});
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4174);
  const server = createApp();
  server.on('error', error => {console.error(`Server failed: ${error.message}`); process.exitCode = 1;});
  server.listen(port, '127.0.0.1', () => console.log(`TruStory: http://127.0.0.1:${server.address().port}`));
}
module.exports = {createApp, probeAws};
