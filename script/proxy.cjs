// Read-only pinned-state cache. No upstream URLs in argv, output or cache.
const fs = require('node:fs'), http = require('node:http'), crypto = require('node:crypto');
const extra = process.env.RPC97 ? [process.env.RPC97] :
  (fs.existsSync('../../.secrets/rpc97.env')
    ? fs.readFileSync('../../.secrets/rpc97.env','utf8').split(/\r?\n/).filter(l=>/^RPC97_\d+=/.test(l))
        .map(l=>l.slice(l.indexOf('=')+1).replace(/^'|'$/g,''))
    : []);
const urls = [
  'https://data-seed-prebsc-1-s1.bnbchain.org:8545',
  'https://data-seed-prebsc-2-s1.bnbchain.org:8545',
  'https://bsc-testnet-rpc.publicnode.com',
  ...extra,
];
const dir = '.local/rpc/';
fs.mkdirSync(dir,{recursive:true});

const inflight = new Map();
let rr = 0;
let active = 0;
const queue = [];
function acquire() {
  if (active < 8) { active++; return Promise.resolve(); }
  return new Promise(res => queue.push(res));
}
function release() {
  active--;
  if (queue.length > 0) { active++; queue.shift()(); }
}

async function fetchUpstream(q) {
  for (let i = 0; i < 40; i++) {
    const idx = i < 4 ? (rr++ % Math.min(4, urls.length)) : (i % urls.length);
    const url = urls[idx];
    await acquire();
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(q),
        signal: AbortSignal.timeout(5000)
      });
      if (!r.ok) throw Error('http ' + r.status);
      const j = await r.json();
      if (j.error) {
        const msg = String(j.error.message || '');
        if (j.error.code === 4444 || j.error.code === 30 || j.error.code === -32000 || j.error.code === -32603 || j.error.code === 1 ||
            /timeout|upstream|internal|limit|rate|prune|missing trie|historical|temporar|unavailable|header not found|block not found/i.test(msg)) {
          throw Error('rpc ' + j.error.code);
        }
        return { ...j, error: { code: j.error.code, message: 'RPC rejected request' } };
      }
      return j;
    } catch (e) {
      if (i === 6 || i === 15) console.error(q.method, /^(http|rpc) -?\d+$/.test(e.message) ? e.message : 'retrying');
    } finally {
      release();
    }
    await new Promise(r => setTimeout(r, Math.min(400, 50 + i * 25)));
  }
  console.error('unavailable', q.method);
  throw Error('unavailable');
}

async function read(q) {
  const { method, params, id } = q;
  if (!/^eth_(get|chainId|blockNumber|gasPrice|feeHistory|call)/.test(method)) throw Error();
  if (method === 'eth_getAccountInfo') return { jsonrpc: '2.0', id, error: { code: -32601, message: 'use standard account reads' } };
  const key = crypto.createHash('sha256').update(JSON.stringify([method, params])).digest('hex');
  const file = dir + key;
  const cache = /^eth_get/.test(method) && !/latest|pending|safe|finalized/.test(JSON.stringify(params));
  if (cache && fs.existsSync(file)) return { jsonrpc: '2.0', id, result: JSON.parse(fs.readFileSync(file)) };
  fs.writeFileSync('.local/last-read.json', JSON.stringify([method, params]));

  if (cache && inflight.has(key)) {
    const res = await inflight.get(key);
    return { ...res, id };
  }
  const p = fetchUpstream(q).then(j => {
    if (cache && j.result != null) fs.writeFileSync(file, JSON.stringify(j.result));
    return j;
  }).finally(() => inflight.delete(key));
  if (cache) inflight.set(key, p);
  const res = await p;
  return { ...res, id };
}

http.createServer(async (req, res) => {
  try {
    let b = ''; for await (const c of req) b += c;
    const q = JSON.parse(b);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(Array.isArray(q) ? await Promise.all(q.map(read)) : await read(q)));
  } catch { res.writeHead(502).end(); }
}).listen(Number(process.env.PROXY_PORT || 18762), '127.0.0.1');
