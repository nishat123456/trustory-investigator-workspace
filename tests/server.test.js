'use strict';
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {createApp} = require('../server.js');
let server, base, calls = 0;
before(async () => {
  server = createApp({probeAws: async () => {
    calls++;
    return {connected: true, account: '833068513438', role: 'msaih_IsbUsersPS', region: 'us-east-1', cloudProcessing: false};
  }});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {if (server) await new Promise(resolve => server.close(resolve));});
test('serves only the public website allowlist with security headers', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self'(;|$)/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await response.text(), /TruStory/);
  for (const file of ['/README.md', '/models/tiny.en.pt', '/tests/core.test.js', '/.env']) assert.equal((await fetch(base + file)).status, 404);
});
test('serves stylesheet and actual product assets', async () => {
  for (const file of ['/styles.css', '/assets/product-comparison.webp', '/assets/product-mobile.webp']) assert.equal((await fetch(base + file)).status, 200);
});
test('rejects write methods and foreign origins on the AWS check', async () => {
  assert.equal((await fetch(base + '/api/aws/status', {method: 'POST'})).status, 405);
  assert.equal((await fetch(base + '/api/aws/status', {headers: {origin: 'https://example.com'}})).status, 403);
});
test('manual AWS status is read-only, contains no credentials and is briefly cached', async () => {
  const response = await fetch(base + '/api/aws/status');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const result = await response.json();
  assert.equal(result.connected, true);
  assert.equal(result.cloudProcessing, false);
  assert.equal(result.role, 'msaih_IsbUsersPS');
  assert.equal(result.region, 'us-east-1');
  assert.equal(result.accessKeyId, undefined);
  assert.equal(result.secretAccessKey, undefined);
  await fetch(base + '/api/aws/status');
  assert.equal(calls, 1);
});
test('refuses untrusted Host headers', async () => {
  const status = await new Promise((resolve, reject) => {
    const req = http.get(base, {headers: {Host: 'example.com'}}, res => {res.resume(); resolve(res.statusCode);});
    req.on('error', reject);
  });
  assert.equal(status, 403);
});
test('HEAD responses have no body', async () => {
  const response = await fetch(base, {method: 'HEAD'});
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
async function withProbe(probeAws, action) {
  const isolated = createApp({probeAws});
  await new Promise(resolve => isolated.listen(0, '127.0.0.1', resolve));
  try {await action(`http://127.0.0.1:${isolated.address().port}`);}
  finally {await new Promise(resolve => isolated.close(resolve));}
}
test('expired SSO remains disconnected with processing off', async () => {
  await withProbe(async () => ({connected: false, cloudProcessing: false, region: 'us-east-1', message: 'Sign in again.'}), async url => {
    const result = await (await fetch(url + '/api/aws/status')).json();
    assert.equal(result.connected, false);
    assert.equal(result.cloudProcessing, false);
  });
});
test('probe failures are sanitized and can be retried', async () => {
  let attempts = 0;
  await withProbe(async () => {attempts++; throw new Error('SECRET_SENTINEL');}, async url => {
    for (let i = 0; i < 2; i++) {
      const response = await fetch(url + '/api/aws/status');
      assert.equal(response.status, 503);
      assert.doesNotMatch(await response.text(), /SECRET_SENTINEL/);
    }
    assert.equal(attempts, 2);
  });
});
test('concurrent identity checks share one pending probe', async () => {
  let attempts = 0;
  await withProbe(async () => {
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 30));
    return {connected: true, cloudProcessing: false};
  }, async url => {
    const responses = await Promise.all(Array.from({length: 5}, () => fetch(url + '/api/aws/status')));
    assert.ok(responses.every(response => response.status === 200));
    assert.equal(attempts, 1);
  });
});
test('processing routes require the current local token and exact origin', async () => {
  let starts=0;
  const processor={config:()=>({region:'us-east-1'}),get:id=>id==='11111111-1111-1111-1111-111111111111'?{id,status:'completed',result:{text:'Synthetic'}}:undefined,start:()=>{starts++;return{id:'test',status:'running'};}};
  const app=createApp({processor});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${app.address().port}`;
  try{
    const config=await(await fetch(url+'/api/aws/config')).json();
    const send=headers=>fetch(url+'/api/aws/extract',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({name:'Synthetic',text:'Test'})});
    assert.equal((await send({})).status,403);
    assert.equal((await send({Origin:'https://example.com','X-TruStory-Token':config.token})).status,403);
    assert.equal((await send({Origin:url,'X-TruStory-Token':config.token})).status,202);
    assert.equal(starts,1);
    assert.equal((await fetch(url+'/api/aws/jobs/11111111-1111-1111-1111-111111111111')).status,200);
  } finally {await new Promise(resolve=>app.close(resolve));}
});
