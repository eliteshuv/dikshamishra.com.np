import { createRemoteJWKSet, jwtVerify } from 'jose';
import { price } from '../club/pricing.js';
import { analyze } from './tracks.mjs';

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const day = 86400000,
  enc = new TextEncoder(),
  bytes = (s) => enc.encode(s),
  random = () => crypto.randomUUID().replaceAll('-', '');
const fail = (msg = 'Invalid request', status = 400) => {
  throw Response.json({ error: msg }, { status });
};
const check = (test, ...args) => {
  if (!test) fail(...args);
};
const same = (x, y) =>
  typeof x === 'string' && typeof y === 'string' && x.length === y.length && crypto.subtle.timingSafeEqual(bytes(x), bytes(y));
const fields = 'id,name,tier,until,admin';

export class Club {
  constructor(ctx, env) {
    this.env = env;
    this.store = ctx.storage;
    this.sql = (q, ...a) => ctx.storage.sql.exec(q, ...a).toArray();
    this.sql(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,name TEXT COLLATE NOCASE UNIQUE,pw TEXT,backup TEXT,admin INTEGER DEFAULT 0,tier TEXT DEFAULT 'Free',until INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,uid INTEGER,plan TEXT,days INTEGER,amount INTEGER,ref TEXT COLLATE NOCASE UNIQUE,created INTEGER,status TEXT DEFAULT 'Pending');
 CREATE TABLE IF NOT EXISTS photos(id INTEGER PRIMARY KEY,uid INTEGER,caption TEXT,image TEXT,approved INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY,uid INTEGER,entry TEXT);
 CREATE INDEX IF NOT EXISTS log_user ON logs(uid);
 CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,client TEXT);`);
  }
  async fetch(r) {
    try {
      return await this.handle(r);
    } catch (e) {
      if (e instanceof Response) return e;
      return Response.json({ error: 'Request failed. Please try again.' }, { status: 500 });
    }
  }
  async handle(r) {
    const { env, sql } = this,
      one = (...a) => sql(...a)[0],
      now = Date.now();
    if (!env.KEY) fail('Setup in progress', 503);
    const b = await r.json(),
      action = new URL(r.url).pathname.slice(5);
    const key = await crypto.subtle.importKey('raw', bytes(env.KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const h = async (v) =>
      Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes(v))), (x) => x.toString(16).padStart(2, '0')).join('');
    const ip = await h('network:' + r.headers.get('CF-Connecting-IP')),
      trialKey = 'trial:' + ip;
    const cookie = r.headers.get('cookie')?.match(/(?:^|; )__Host-danfe=([a-f0-9]{32})/)?.[1] || '';
    let token = await h('cookie:' + cookie),
      setCookie = '',
      recovery = '';
    const reply = (o) => Response.json(o, { headers: setCookie ? { 'Set-Cookie': setCookie } : {} });
    const limit = (k, n, ttl = 900000) => {
      const item = one('SELECT * FROM limits WHERE k=?', k);
      if (!item || item.expires <= now) sql('INSERT OR REPLACE INTO limits VALUES(?,1,?)', k, now + ttl);
      else {
        check(item.n < n, 'Try again later.', 429);
        sql('UPDATE limits SET n=n+1 WHERE k=?', k);
      }
    };
    if (Math.random() < 0.03) {
      sql('DELETE FROM limits WHERE expires<?', now);
      sql('DELETE FROM sessions WHERE expires<?', now);
    }
    const session = async (uid) => {
      const raw = random();
      token = await h('cookie:' + raw);
      const ttl = uid === 1 ? 3600 : 1209600;
      sql('INSERT INTO sessions VALUES(?,?,?)', token, uid, now + ttl * 1000);
      setCookie = '__Host-danfe=' + raw + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + ttl;
    };
    const client = one('SELECT client FROM settings')?.client || '526531770761-nn7nffj14uo247locfnp1qsqoieui0ne.apps.googleusercontent.com';
    if (!one('SELECT id FROM users WHERE id=1'))
      sql("INSERT OR IGNORE INTO users(id,login,name,pw,admin) VALUES(1,?,'Dispatch',?,1)", env.OWNER, env.BOOT);
    const signup = (login, pw, backup) => {
      check(!one('SELECT id FROM users WHERE login=?', login), 'Unable to register. Try signing in.');
      const call =
        ['Falcon', 'Danfe', 'Tango', 'Radar', 'Himal', 'Tower', 'Bravo', 'Delta', 'Echo', 'Alpha', 'Jetstream', 'Whiskey'][
          Math.floor(Math.random() * 12)
        ] +
        '-' +
        random().slice(0, 6).toUpperCase();
      return one('INSERT INTO users(login,name,pw,backup) VALUES(?,?,?,?) RETURNING id', login, call, pw, backup).id;
    };
    if (['signup', 'login', 'reset', 'google'].includes(action)) {
      limit('auth:' + ip, 28);
      if (action === 'google') {
        check(client, 'Google sign-in unavailable');
        const { payload } = await jwtVerify(b.credential, keys, {
          algorithms: ['RS256'],
          issuer: ['https://accounts.google.com', 'accounts.google.com'],
          audience: client,
          maxTokenAge: '10m',
        }).catch(() => fail('Google verification failed'));
        check(payload.email_verified === true && payload.sub);
        const g = await h('google:' + payload.sub);
        await session(one('SELECT id FROM users WHERE login=?', g)?.id || signup(g, null, null));
      } else {
        const email = String(b.email).trim().toLowerCase();
        check(email.length <= 254 && (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || action === 'login'));
        const login = await h('login:' + email);
        limit('id:' + login, 12);
        check(/^[a-f0-9]{64}$/.test(b.proof));
        const pw = await h('pw:' + b.proof);
        let id;
        if (action === 'login') {
          const u = one('SELECT * FROM users WHERE login=?', login);
          check(u && same(u.pw, pw), 'Check your login and password.', 401);
          id = u.id;
        } else {
          limit('new:' + ip, 6, day);
          recovery = random();
          const backup = await h('backup:' + recovery);
          if (action === 'signup') id = signup(login, pw, backup);
          else {
            const prev = await h('backup:' + b.code);
            const u = one('SELECT * FROM users WHERE login=? AND admin=0', login);
            check(u && same(u.backup, prev), 'Invalid recovery code.');
            sql('UPDATE users SET pw=?,backup=? WHERE id=?', pw, backup, u.id);
            sql('DELETE FROM sessions WHERE uid=?', u.id);
            id = u.id;
          }
        }
        await session(id);
      }
    }
    if (action === 'logout') {
      sql('DELETE FROM sessions WHERE token=?', token);
      setCookie = '__Host-danfe=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
    }
    const u = one('SELECT * FROM users WHERE id=(SELECT uid FROM sessions WHERE token=? AND expires>?)', token, now);
    const uid = u?.id || 0;
    const tier = u?.admin ? 'Exclusive' : u?.until > now ? u.tier : 'Free';
    if (action === 'trial') limit(trialKey, 1, day);
    const trial = Math.max(0, (one('SELECT expires FROM limits WHERE k=?', trialKey)?.expires || 0) - day + 360000 - now);
    const exclusive = tier === 'Exclusive' || trial > 0,
      plus = exclusive || tier === 'Plus';
    if (action === 'analyze') {
      check(plus, 'Choose Plus or start a free 6-minute trial.', 403);
      limit('analyze:' + ip, 50);
      return reply(analyze(b.points, exclusive, check));
    }
    if (action === 'gallery')
      return reply({
        posts: sql(
          'SELECT photos.*,name FROM photos JOIN users ON users.id=uid WHERE approved=1 OR uid=? OR ?=1 ORDER BY approved,photos.id DESC LIMIT 24 OFFSET ?',
          uid,
          u?.admin || 0,
          Math.max(0, Number(b.offset) || 0),
        ),
      });
    if (!['me', 'signup', 'reset', 'login', 'google', 'trial', 'logout'].includes(action)) {
      check(uid, 'Sign in first.', 401);
      if (action === 'change') {
        const old = await h('pw:' + b.old),
          next = await h('pw:' + b.proof);
        limit('change:' + ip, 10);
        check(/^[a-f0-9]{64}$/.test(b.proof) && same(u.pw, old) && !same(old, next), 'Check the old password and choose a new one.');
        sql('UPDATE users SET pw=? WHERE id=?', next, uid);
        sql('DELETE FROM sessions WHERE uid=?', uid);
        await session(uid);
      } else if (action === 'rename') {
        check(tier === 'Exclusive' && !u.admin, 'Exclusive membership required.', 403);
        check(
          /^[a-zA-Z][\w-]{3,19}$/.test(b.name) && !/(admin|danfe|dispatch|support|moderator|official)/i.test(b.name),
          'Use 4–20 letters, digits, _ or -. Start with a letter and avoid reserved names.',
        );
        check(!one('SELECT id FROM users WHERE name=? AND id!=?', b.name, uid), 'Callsign taken.');
        sql('UPDATE users SET name=? WHERE id=?', b.name, uid);
        u.name = b.name;
      } else if (action === 'checkout' || action === 'order') {
        check(!u.admin && env.PAY, 'Checkout unavailable.');
        check(!one("SELECT id FROM orders WHERE uid=? AND status='Pending'", uid), 'A request is already pending.');
        check(!(tier === 'Exclusive' && b.plan === 'Plus'), 'Your Exclusive plan already includes Plus.');
        const amount = price(b.plan, b.days);
        check(amount);
        if (action === 'checkout') return reply({ amount, qr: atob(env.PAY), contact: env.CONTACT });
        limit('request:' + uid, 5, day);
        check(/^[A-Za-z0-9._/-]{4,70}$/.test(b.ref), 'Enter a valid bank reference.');
        check(!one('SELECT id FROM orders WHERE ref=?', b.ref), 'Reference already submitted.');
        sql('INSERT INTO orders(uid,plan,days,amount,ref,created) VALUES(?,?,?,?,?,?)', uid, b.plan, b.days, amount, b.ref, now);
      } else if (action === 'log') {
        check(typeof b.entry === 'string' && b.entry.length <= 140 && b.entry.trim());
        check(one('SELECT count(*) n FROM logs WHERE uid=?', uid).n < (tier === 'Exclusive' ? 2000 : tier === 'Plus' ? 500 : 10), 'Logbook full.');
        sql('INSERT INTO logs(uid,entry) VALUES(?,?)', uid, b.entry);
      } else if (action === 'unlog') sql('DELETE FROM logs WHERE uid=? AND id=?', uid, b.id);
      else if (action === 'post') {
        limit('post:' + uid, 4, day);
        check(
          typeof b.image === 'string' && b.image.length < 175000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(b.image),
          'Choose a smaller JPEG.',
        );
        check(typeof b.caption === 'string' && b.caption.trim() && b.caption.length <= 110);
        check(one('SELECT COUNT(*) n FROM photos WHERE uid=?', uid).n < 20, 'Photo limit reached.');
        sql('INSERT INTO photos(uid,caption,image) VALUES(?,?,?)', uid, b.caption, b.image);
      } else if (action === 'remove') sql('DELETE FROM photos WHERE id=? AND (uid=? OR ?=1)', b.id, uid, u.admin);
      else {
        check(u.admin, 'Administrator only.', 403);
        if (action === 'client') {
          check(/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(b.client));
          sql('INSERT OR REPLACE INTO settings VALUES(1,?)', b.client);
        }
        if (action === 'publish') sql('UPDATE photos SET approved=1 WHERE id=?', b.id);
        if (action === 'review')
          this.store.transactionSync(() => {
            const order = one("SELECT * FROM orders WHERE id=? AND status='Pending'", b.id);
            check(order, 'Already reviewed.');
            if (b.approve === true) {
              const m = one('SELECT * FROM users WHERE id=?', order.uid);
              const start = m.tier === order.plan ? Math.max(m.until, now) : now;
              sql('UPDATE users SET tier=?,until=? WHERE id=?', order.plan, start + order.days * day, order.uid);
            }
            sql('UPDATE orders SET status=? WHERE id=?', b.approve === true ? 'Approved' : 'Declined', b.id);
          });
        if (action === 'grant') {
          check(price(b.plan, b.days) || b.plan === 'Free');
          sql('UPDATE users SET tier=?,until=? WHERE id=? AND admin=0', b.plan, b.plan === 'Free' ? 0 : now + b.days * day, b.id);
        }
        if (action === 'admin')
          return reply({
            members: sql('SELECT ' + fields + ' FROM users WHERE admin=0 ORDER BY id DESC'),
            orders: sql('SELECT orders.*,name FROM orders JOIN users ON uid=users.id ORDER BY orders.id DESC'),
          });
      }
    }
    return reply({
      client,
      trial,
      recovery,
      tier,
      exclusive,
      plus,
      user: u ? { id: uid, name: u.name, admin: u.admin, until: u.until, password: !!u.pw } : null,
      logs: uid ? sql('SELECT * FROM logs WHERE uid=? ORDER BY id DESC', uid) : [],
      orders: uid ? sql('SELECT * FROM orders WHERE uid=? ORDER BY id DESC LIMIT 10', uid) : [],
    });
  }
}

let latestNews,
  newsExpires = 0;
async function news() {
  if (newsExpires > Date.now() && latestNews) return Response.json(latestNews);
  const feeds = [
    { host: 'mentourpilot.com', url: 'https://mentourpilot.com/feed/', tag: 'Safety & Pilot' },
    { host: 'simpleflying.com', url: 'https://simpleflying.com/feed/', tag: 'Airlines' },
    { host: 'aerotime.aero', url: 'https://www.aerotime.aero/feed', tag: 'Fleet & Industry' },
  ];
  const stories = await Promise.all(
    feeds.map(async ({ host, url, tag }) => {
      try {
        const xml = await (
          await fetch(url, {
            headers: { 'User-Agent': 'DanfeAviation/2.0 (+https://dikshamishra.com.np)' },
            signal: AbortSignal.timeout(5200),
            cf: { cacheTtl: 1800, cacheEverything: true },
          })
        ).text();
        return xml
          .split('<item>')
          .slice(1, 8)
          .map((item) => {
            const field = (t) =>
              (item.split('<' + t + '>')[1]?.split('</' + t + '>')[0] || '')
                .replace(/<!\[CDATA\[|\]\]>/g, '')
                .replace(/<[^>]+>/g, '')
                .trim()
                .replace(/&#(\d+);/g, (_, i) => String.fromCharCode(+i))
                .replaceAll('&amp;', '&')
                .replaceAll('&quot;', '"')
                .replaceAll('&#8217;', '’')
                .replaceAll('&#8211;', '–');
            return { title: field('title'), url: field('link'), date: field('pubDate'), host, tag };
          })
          .filter((v) => v.title && v.url.startsWith('https://'));
      } catch {
        return [];
      }
    }),
  );
  latestNews = stories.flat().sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  newsExpires = Date.now() + 900000;
  return Response.json(latestNews);
}

const wxCache = new Map();
async function metarBriefing(icao) {
  const code = String(icao || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(code)) return Response.json({ error: 'Enter a 4-letter ICAO code (e.g. VNKT, EGLL, KJFK).' }, { status: 400 });
  const hit = wxCache.get(code);
  if (hit && hit.exp > Date.now()) return Response.json(hit.data);
  const ua = { 'User-Agent': 'DanfeAviation/2.0 (+https://dikshamishra.com.np)' };
  const [mRes, tRes] = await Promise.allSettled([
    fetch(`https://aviationweather.gov/api/data/metar?ids=${code}&format=json`, { headers: ua, signal: AbortSignal.timeout(6500) }).then((r) =>
      r.ok ? r.json() : [],
    ),
    fetch(`https://aviationweather.gov/api/data/taf?ids=${code}&format=json`, { headers: ua, signal: AbortSignal.timeout(6500) }).then((r) =>
      r.ok ? r.json() : [],
    ),
  ]);
  const metar = mRes.status === 'fulfilled' && Array.isArray(mRes.value) ? mRes.value[0] || null : null;
  const taf = tRes.status === 'fulfilled' && Array.isArray(tRes.value) ? tRes.value[0] || null : null;
  const data = { icao: code, metar, taf, fetchedAt: Date.now() };
  wxCache.set(code, { exp: Date.now() + 180000, data });
  if (wxCache.size > 80) wxCache.delete(wxCache.keys().next().value);
  return Response.json(data);
}

let pulseCache = null,
  pulseExp = 0;
async function globalPulse() {
  if (pulseCache && pulseExp > Date.now()) return Response.json(pulseCache);
  const ua = { 'User-Agent': 'DanfeAviation/2.0 (+https://dikshamishra.com.np)' };
  const [kpRes, sigRes] = await Promise.allSettled([
    fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', { headers: ua, signal: AbortSignal.timeout(6500) }).then((r) =>
      r.ok ? r.json() : [],
    ),
    fetch('https://aviationweather.gov/api/data/isigmet?format=geojson', { headers: ua, signal: AbortSignal.timeout(7500) }).then((r) =>
      r.ok ? r.json() : null,
    ),
  ]);
  let kp = null,
    kpTime = '';
  if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value)) {
    const rows = kpRes.value.filter((r) => typeof r === 'object' && r !== null && !(Array.isArray(r) && r[0] === 'time_tag'));
    const last = rows.at(-1);
    if (last) {
      kp = parseFloat(Array.isArray(last) ? last[1] : (last.Kp ?? last.kp));
      kpTime = Array.isArray(last) ? last[0] : last.time_tag || '';
    }
  }
  const feats = sigRes.status === 'fulfilled' && Array.isArray(sigRes.value?.features) ? sigRes.value.features : [];
  const counts = {};
  const highlights = [];
  for (const f of feats) {
    const hz = String(f.properties?.hazard || 'WX').toUpperCase();
    counts[hz] = (counts[hz] || 0) + 1;
    if (highlights.length < 6) {
      highlights.push({
        fir: f.properties?.firName || f.properties?.icaoId || 'Global FIR',
        hazard: hz,
        qualifier: f.properties?.qualifier || '',
        top: f.properties?.top || null,
        raw: String(f.properties?.rawSigmet || '').slice(0, 140),
      });
    }
  }
  pulseCache = { kp, kpTime, sigmetTotal: sigRes.status==='fulfilled'&&Array.isArray(sigRes.value?.features)?feats.length:null, hazardCounts: counts, highlights, updatedAt: Date.now() };
  pulseExp = Date.now() + 300000;
  return Response.json(pulseCache);
}

export default {
  async fetch(r, e) {
    const url = new URL(r.url);
    if (r.method === 'GET' && url.pathname === '/api/news') return news();
    if (r.method === 'GET' && url.pathname === '/api/metar') return metarBriefing(url.searchParams.get('icao'));
    if (r.method === 'GET' && url.pathname === '/api/pulse') return globalPulse();
    if (r.method !== 'POST' || r.headers.get('Origin') !== url.origin || r.headers.get('Content-Type') !== 'application/json')
      return new Response('Forbidden', { status: 403 });
    if (!(Number(r.headers.get('content-length')) > 0 && Number(r.headers.get('content-length')) < 600000))
      return Response.json({ error: 'File too large.' }, { status: 413 });
    const res = await e.CLUB.get(e.CLUB.idFromName('members')).fetch(r);
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'private, no-store');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    return out;
  },
};
