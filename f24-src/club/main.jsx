import {linkThemes} from '../src/utils/navigation'
linkThemes('theme','https://dikshamishra.com.np')
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import QR from 'qrcode';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import './style.css';
import { price } from './pricing';
import { saveFile } from '../src/utils/kml';
import { Studio, Briefing, Gallery, News, Privacy } from './tools';
import { ArrowUpRight, Check, Minus, Sparkles, ShieldCheck, SunMoon, HardDrive } from 'lucide-react';

const Hangar = lazy(() => import('./hangar'));
const path = location.pathname.split('/')[1] || 'aircraft',
  admin = path === 'admin';
const routes = {
  aircraft: '3D Hangar',
  studio: 'Track Studio',
  briefing: 'Briefing & Ops',
  gallery: 'Community',
  news: 'News',
  plans: 'Plans',
  account: 'Account',
};
const date = (t) => new Date(t).toLocaleDateString('en-GB');
const fields = (e) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
const api = async (action, data = {}) => {
  const r = await fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const out = await r.json().catch(() => ({ error: 'Service temporarily unavailable.' }));
  if (out.error) throw Error(out.error);
  return out;
};
async function derive(email, pw) {
  const bytes = (s) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey('raw', bytes(pw), 'PBKDF2', false, ['deriveBits']);
  const raw = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes('danfe:v1:' + email.trim().toLowerCase()), iterations: 600000 },
    key,
    256,
  );
  return Array.from(new Uint8Array(raw), (x) => x.toString(16).padStart(2, '0')).join('');
}

function App() {
  const [me, set] = useState(null),
    [msg, tell] = useState(''),
    [time, tick] = useState(0),
    [backup, remember] = useState(''),
    [theme, choose] = useState(localStorage.theme || 'system');
  const run = async (action, data = {}, raw = false) => {
    try {
      tell('');
      const out = await api(action, data);
      if (!raw) {
        set(out);
        tick(Date.now() + out.trial);
        if (out.recovery) remember(out.recovery);
      }
      return out;
    } catch (e) {
      tell(e.message);
      return null;
    }
  };
  useEffect(() => {
    run('me');
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (!me?.trial) return;
    const t = setTimeout(() => run('me'), me.trial + 600);
    return () => clearTimeout(t);
  }, [me]);
  useEffect(()=>{
    const sync=()=>{if(document.visibilityState==='visible')run('me')}
    document.addEventListener('visibilitychange',sync)
    const timer=setInterval(()=>{if(me?.orders?.some(o=>o.status==='Pending')||me?.user?.until>Date.now()-60000&&me?.user?.until<=Date.now())sync()},30000)
    return ()=>{document.removeEventListener('visibilitychange',sync);clearInterval(timer)}
  },[me])
  const ctx = { me, run, tell },
    user = me?.user;
  const signout = async () => {
    await run('logout');
    location.assign(admin ? '/admin' : '/');
  };
  return (
    <>
      <div className="ambientBg" aria-hidden="true" />
      <header>
        <a href="https://dikshamishra.com.np/" aria-label="Danfe live radar home" className="logo">
          <img src="/danfe.svg" alt="Danfe Logo" />
          Danfe <small>CLUB</small>
        </a>
        <nav>
          {Object.entries(routes).map(([key, v]) => (
            <a key={key} className={path === key ? 'active' : ''} href={'/' + key}>
              {key === 'account' ? user?.name || 'Sign in' : v}
            </a>
          ))}
        </nav>
        <label className="theme">
          <SunMoon size={16} />
          <select aria-label="Theme" value={theme} onChange={(e) => choose(e.target.value)}>
            {['system', 'dark', 'light'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <a className="radar" href="https://dikshamishra.com.np/">
          Live Radar <ArrowUpRight size={15} />
        </a>
      </header>
      <main>
        {msg && (
          <button className="toast" role="alert" onClick={() => tell('')}>
            {msg} ×
          </button>
        )}
        {backup && (
          <section className="box">
            <b>Save this recovery code now</b>
            <p>It appears once and replaces any previous code. Keep it private. There is no reset by email.</p>
            <code>{backup}</code> <button onClick={() => remember('')}>Saved</button>
          </section>
        )}
        {me?.trial > 0 && <Clock end={time} />}
        {path === 'privacy' ? (
          <Privacy />
        ) : !me ? (
          <p>Connecting to Danfe Club…</p>
        ) : admin ? (
          !user ? (
            <Auth {...ctx} />
          ) : user.admin ? (
            <Admin {...ctx} signout={signout} />
          ) : (
            <button onClick={signout}>Sign out to use another account</button>
          )
        ) : path === 'account' ? (
          !user ? (
            <Auth {...ctx} />
          ) : (
            <Account {...ctx} signout={signout} />
          )
        ) : path === 'plans' ? (
          <Plans {...ctx} />
        ) : path === 'gallery' ? (
          <Gallery {...ctx} />
        ) : path === 'studio' ? (
          <Studio {...ctx} />
        ) : path === 'briefing' ? (
          <Briefing {...ctx} />
        ) : path === 'news' ? (
          <News />
        ) : (
          <Suspense fallback={<p>Opening 3D Aircraft Hangar…</p>}>
            <Hangar {...ctx} />
          </Suspense>
        )}
      </main>
      <footer>
        <span>Danfe Aviation · Built in Nepal</span>
        <div className="row" style={{ margin: 0 }}>
          <a href="/plans">Membership Plans</a>
          <a href="/privacy">Privacy &amp; terms</a>
          <a href="https://dikshamishra.com.np/">Free Live Radar ↗</a>
        </div>
      </footer>
    </>
  );
}

function Clock({ end }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.ceil((end - now) / 1000));
  return (
    <a href="/studio" className="count">
      <Sparkles size={15} /> Exclusive Free Trial Active · {Math.floor(sec / 60)}m {String(sec % 60).padStart(2, '0')}s left
    </a>
  );
}

function Auth({ me, run }) {
  const [mode, pick] = useState('login'),
    ref = useRef(),
    [busy, wait] = useState(false);
  const act = async (action, data) => {
    wait(true);
    const out = await run(action, data);
    wait(false);
    if (out && sessionStorage.cart && !admin && !out.recovery) location.assign('/plans');
  };
  useEffect(() => {
    if (!me.client || admin) return;
    let s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => {
      if (!ref.current) return;
      window.google.accounts.id.initialize({
        client_id: me.client,
        callback: ({ credential }) => act('google', { credential }),
      });
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large' });
    };
    document.head.append(s);
    return () => s.remove();
  }, [me.client]);
  return (
    <div className="auth">
      <small>{admin ? 'DISPATCH · RESTRICTED ADMIN' : 'DANFE MEMBERSHIP'}</small>
      <h1>{mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Join Danfe' : 'Recover access'}</h1>
      <form
        className="box stack"
        onSubmit={async (e) => {
          const { email, pw, code } = fields(e);
          await act(mode, { email, proof: await derive(email, pw), code });
        }}
      >
        <label>
          {admin ? 'Admin Username' : 'Email'}
          <input required name="email" type={admin ? 'text' : 'email'} autoComplete="username" />
        </label>
        {mode === 'reset' && <input required name="code" placeholder="Saved recovery code" />}
        <label>
          {mode === 'reset' ? 'New password' : 'Password'}
          <input
            required
            name="pw"
            type="password"
            minLength={mode === 'login' ? 1 : 12}
            maxLength={256}
            placeholder={mode === 'login' ? '' : 'At least 12 characters'}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? 'Authenticating…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create free account' : 'Reset password'}
        </button>
        {!admin && (
          <>
            <div ref={ref} />
            <div className="row">
              {Object.entries({ login: 'Sign in', signup: 'Create account', reset: 'Forgot password?' })
                .filter(([k]) => k !== mode)
                .map(([k, v]) => (
                  <button type="button" key={k} onClick={() => pick(k)}>
                    {v}
                  </button>
                ))}
            </div>
            <p>
              New accounts receive a unique pre-assigned aviation callsign (customizable with Exclusive). Email and Google use separate profiles. Save your recovery code for password resets.
            </p>
          </>
        )}
      </form>
    </div>
  );
}

function Security({ run }) {
  return (
    <details className="box">
      <summary>Security · Change password</summary>
      <form
        className="stack"
        style={{ marginTop: 14 }}
        onSubmit={async (e) => {
          const form = e.currentTarget,
            { email, old, pw } = fields(e);
          if (await run('change', { old: await derive(email, old), proof: await derive(email, pw) })) {
            form.reset();
            alert('Password changed. Other sessions signed out.');
          }
        }}
      >
        <input name="email" required placeholder={admin ? 'Username' : 'Email'} />
        <input type="password" required name="old" placeholder="Current password" />
        <input type="password" name="pw" required minLength={12} placeholder="New password · 12+ characters" />
        <button className="primary">Update password</button>
      </form>
    </details>
  );
}

function Account({ me, run, signout }) {
  const [q, search] = useState('');
  return (
    <>
      <div className="line">
        <div>
          <small>
            MEMBER Nº {me.user.id} · {me.tier.toUpperCase()} TIER
          </small>
          <h1>{me.user.name}</h1>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <a className="primary" href="/plans">
            {sessionStorage.cart ? 'Resume checkout' : me.tier === 'Exclusive' ? 'Extend Exclusive' : 'Upgrade to Exclusive ↗'}
          </a>
          <button onClick={signout}>Sign out</button>
        </div>
      </div>

      <div className="box line">
        <div>
          <b>Current Status: {me.tier}</b>
          <p style={{ margin: '4px 0 0' }}>
            {me.tier !== 'Free'
              ? 'Active through ' + date(me.user.until)
              : 'Free tier active. Upgrade anytime for Pro Track Studio, 3D Google Earth KML tours, custom callsign & 1 TB Google Drive.'}
          </p>
        </div>
        {me.tier !== 'Exclusive' && <span className="pillBadge">1 TB Drive with Annual Exclusive</span>}
      </div>

      {me.tier === 'Exclusive' && !me.user.admin ? (
        <form className="box row" onSubmit={(e) => run('rename', fields(e))}>
          <b style={{ marginRight: 'auto' }}>Custom Exclusive Callsign</b>
          <input required name="name" placeholder="e.g. Everest-777" />
          <button className="primary">Update callsign</button>
        </form>
      ) : (
        !me.user.admin && (
          <div className="box line">
            <span>Pre-assigned callsign: <b>{me.user.name}</b> — unlock custom aviation callsigns with Exclusive.</span>
            <a href="/plans">Unlock ↗</a>
          </div>
        )
      )}

      {me.orders.map((o) => (
        <div key={o.id} className="box">
          <div className="line" style={{ border: 0, padding: 0 }}>
            <b>
              {o.plan} · {o.days} days · NPR {o.amount.toLocaleString()}
            </b>
            <span className="pillBadge">{o.status}</span>
          </div>
          <p style={{ marginBottom: 0 }}>
            Submitted {date(o.created)} · Ref: <code>{o.ref}</code>
            {o.status === 'Pending' && ' — Under manual verification. Activation within 24 hours.'}
            {o.status === 'Approved' &&
              o.plan === 'Exclusive' &&
              o.days === 365 &&
              ' — Contact support with your callsign & Drive email to claim your 1 TB Google Drive storage!'}
          </p>
        </div>
      ))}

      <h2>
        Personal Flight Logbook · {me.logs.length} / {me.tier === 'Exclusive' ? '2,000' : me.tier === 'Plus' ? '500' : '10'}
      </h2>
      <form
        className="row"
        onSubmit={async (e) => {
          const f = e.currentTarget;
          if (await run('log', fields(e))) f.reset();
        }}
      >
        <input name="entry" required maxLength={140} style={{ flex: 1 }} placeholder="Flight, route, tail or spotting note (e.g. QTR652 A359 KTM→DOH)" />
        <button className="primary">Log flight</button>
      </form>
      {me.logs.length > 0 && (
        <div className="box">
          <div className="row">
            <input placeholder="Search logbook" onChange={(e) => search(e.target.value)} />
            <button onClick={() => saveFile('danfe-logbook.json', JSON.stringify(me.logs, null, 2))}>Export JSON ↓</button>
          </div>
          {me.logs
            .filter((v) => v.entry.toLowerCase().includes(q.toLowerCase()))
            .map((v) => (
              <div className="line" key={v.id}>
                <span>{v.entry}</span>
                <button onClick={() => confirm('Remove entry?') && run('unlog', { id: v.id })}>Remove</button>
              </div>
            ))}
        </div>
      )}
      {me.user.password && <Security run={run} />}
    </>
  );
}

const COMPARE_ROWS = [
  ['Live Radar, FIR Airspace, Weather & 3D Cockpit', true, true, true],
  ['16 Interactive 3D Aircraft Hangar Models', true, true, true],
  ['Live METAR/TAF Decoder & Aviation News Wire', true, true, true],
  ['Community Spotter Photo Gallery', true, true, true],
  ['Personal Flight Logbook Capacity', '10 flights', '500 flights', '2,000 flights'],
  ['Track Studio Distance, Mean & Peak Speed Analytics', false, true, true],
  ['Per-Leg Telemetry CSV Export', false, true, true],
  ['Full Climb, Descent & Max Vertical-Rate Breakdown', false, false, true],
  ['Google Earth 4D Track + 3D Fly-Along Tour (.kml)', false, false, true],
  ['GPX & 3D GeoJSON Trajectory Exports', false, false, true],
  ['Great-Circle 3D Route Flyover KML Generator', false, false, true],
  ['Custom Aviation Callsign (Rename Anytime)', false, false, true],
  ['1 TB Google Drive Cloud Storage Bonus (Annual)', false, false, 'INCLUDED FREE'],
];

function Plans({ me, run }) {
  const [days, set] = useState(Number(sessionStorage.duration) || 365),
    [cart, buy] = useState(null),
    [busy, wait] = useState(false),
    [copied, setCopied] = useState('');

  const checkout = async (plan) => {
    if (!me.user) {
      sessionStorage.cart = plan;
      sessionStorage.duration = String(days);
      location.assign('/account');
      return;
    }
    wait(true);
    const out = await run('checkout', { plan, days }, true);
    wait(false);
    if (out) {
      buy({
        ...out,
        plan,
        days,
        src: await QR.toDataURL(out.qr, { width: 360, margin: 4, errorCorrectionLevel: 'M' }),
      });
      sessionStorage.removeItem('cart');
      sessionStorage.removeItem('duration');
      window.scrollTo(0, 0);
    }
  };

  const copyText = async (txt, key) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch {}
  };

  const pending = me.orders.find((v) => v.status === 'Pending');

  if (cart)
    return (
      <div className="auth" style={{ maxWidth: 520 }}>
        <small>MANUAL BANK / FONEPAY QR TRANSFER · NEPAL</small>
        <h1>Activate {cart.plan}</h1>
        <div className="box stack">
          <div className="line" style={{ border: 0, padding: 0 }}>
            <div>
              <small>EXACT AMOUNT TO SEND</small>
              <h2 style={{ margin: 0 }}>NPR {cart.amount.toLocaleString()}</h2>
            </div>
            <span className="pillBadge">{cart.days} days</span>
          </div>

          <p>
            Scan with a compatible banking app. Confirm <b>Shuvam Singh · Global IME Bank</b> and the exact amount before sending.
          </p>

          <div className="qrCard">
            <img
              className="qr"
              src={cart.src}
              alt="Global IME Bank QR · Shuvam Singh"
            />
          </div>

          <div className="row" style={{ margin: 0 }}>
            <a className="primary" href={cart.src} download="danfe-globalime-qr.png">
              Save QR Image ↓
            </a>
            <button type="button" onClick={()=>copyText(String(cart.amount),"price")}>{copied==="price"?"Copied ✓":"Copy amount"}</button>
          </div>

          <p>
            <b>One-time payment.</b> Same-plan renewals add days. Changing tiers replaces remaining days. We activate verified payments within{' '}
            <b>24 hours</b>.
          </p>

          <form
            className="stack"
            onSubmit={async (e) => {
              const { ref } = fields(e);
              wait(true);
              if (await run('order', { ref: ref.trim(), plan: cart.plan, days: cart.days })) buy(null);
              wait(false);
            }}
          >
            <input name="ref" minLength={4} maxLength={70} required placeholder="Enter Bank / Fonepay Transaction Reference ID" />
            <button className="primary" disabled={busy}>
              {busy ? 'Submitting…' : 'I’ve Paid · Submit for 24h Activation →'}
            </button>
          </form>

          <div className="line" style={{ paddingBottom: 0 }}>
            <a
              href={
                'mailto:' +
                cart.contact +
                '?subject=' +
                encodeURIComponent(`USD Payment Enquiry · ${cart.plan} · ${days} days · ${me.user.name}`)
              }
            >
              Paying in USD / International? Contact us ↗
            </a>
            <button onClick={() => buy(null)}>Back to plans</button>
          </div>
        </div>
      </div>
    );

  const plusPrice = price('Plus', days);
  const exclPrice = price('Exclusive', days);
  const linearExcl = Math.round(price('Exclusive', 1) * days);
  const savePct = days > 1 && linearExcl > exclPrice ? Math.round(((linearExcl - exclPrice) / linearExcl) * 100) : 0;

  return (
    <>
      <div className="heroBlock">
        <small>DANFE MEMBERSHIP · FLEXIBLE FLIGHT TIME</small>
        <h1>Choose your membership.</h1>
        <p style={{ maxWidth: 650, fontSize: 16 }}>
          Choose <b>1 to 365 days</b>. Longer plans cost less per day. Pay once by bank QR in Nepal or contact us about USD.
        </p>
      </div>

      {pending && (
        <div className="box">
          <b>
            Awaiting manual review · {pending.plan} · NPR {pending.amount.toLocaleString()}
          </b>
          <p>Do not pay twice. Activation completes within 24 hours after bank verification. Track status in Account.</p>
        </div>
      )}

      {/* Flexible Duration Picker + Slider */}
      <section className="box durationBar">
        <div className="line" style={{ border: 0, padding: 0 }}>
          <b>Choose your exact duration: {days} {days === 1 ? 'day' : 'days'}</b>
          {savePct > 0 && <span className="saveBadge">Save {savePct}% vs daily rate</span>}
        </div>
        <input
          type="range"
          min="1"
          max="365"
          value={days || 1}
          onChange={(e) => set(Number(e.target.value))}
          style={{ width: '100%', margin: '12px 0' }}
        />
        <div className="row" style={{ margin: 0 }}>
          {[
            [1, '1 Day'],
            [7, '7 Days'],
            [30, '30 Days'],
            [90, '90 Days'],
            [182, '6 Months (~62%)'],
            [365, '1 Year · Best Value'],
          ].map(([d, lbl]) => (
            <button key={d} className={days === d ? 'primary' : ''} onClick={() => set(d)}>
              {lbl}
            </button>
          ))}
          <label className="row" style={{ margin: 0, gap: 8 }}>
            <small>Custom</small>
            <input
              className="days"
              type="number"
              min="1"
              max="365"
              value={days || ''}
              onChange={(e) => set(Math.min(365, Math.max(0, Math.floor(+e.target.value))))}
            />
          </label>
        </div>
      </section>

      {/* 3-Tier Cards Designed to Spotlight Exclusive */}
      <div className="plans">
        {/* FREE */}
        <article className="box">
          <small>OPEN SKY · ALWAYS FREE</small>
          <h2>Free</h2>
          <strong>NPR 0</strong>
          <p>Use the radar without an account</p>
          {[
            'Live radar, FIR airspace & weather layers',
            '16 interactive 3D aircraft models',
            'Live METAR/TAF decoder & aviation news',
            'Community spotter gallery',
            '10 personal flight logbook entries',
          ].map((v) => (
            <div className="perk" key={v}>
              <Check size={16} />
              {v}
            </div>
          ))}
          <a className="primary" href={me.user ? '/' : '/account'}>
            {me.user ? 'Open 3D Hangar' : 'Create Free Account'}
          </a>
        </article>

        {/* PLUS */}
        <article className="box">
          <small>FLIGHT ANALYST</small>
          <h2>Plus</h2>
          <strong>NPR {plusPrice.toLocaleString()}</strong>
          <p>{days ? (plusPrice / days).toFixed(2) + ' NPR / day · ' + days + ' days' : 'Pick days above'}</p>
          {[
            'Everything in Free',
            '500 personal flight logbook entries',
            'Track Studio speed & distance analytics',
            'Per-leg telemetry CSV export',
            
          ].map((v) => (
            <div className="perk" key={v}>
              <Check size={16} />
              {v}
            </div>
          ))}
          <button className="primary" disabled={!days || busy || !!pending} onClick={() => checkout('Plus')}>
            {me.tier === 'Plus' ? 'Extend' : 'Choose'} Plus ↗
          </button>
        </article>

        {/* EXCLUSIVE — Anchor Hero Tier */}
        <article className="box feature">
          <div className="bestRibbon">
            <Sparkles size={13} /> COMPLETE ACCESS
          </div>
          <small>FULL COMMAND &amp; CLOUD BONUS</small>
          <h2>Exclusive</h2>
          <strong>NPR {exclPrice.toLocaleString()}</strong>
          <p>
            {days ? `Only ${(exclPrice / days).toFixed(2)} NPR / day · ${days} days` : 'Pick days above'}
          </p>
          <div className="driveCallout">
            <HardDrive size={18} />
            <div>
              <b>{days === 365 ? 'FREE 1 TB Google Drive Included!' : 'Switch to 1 Year for FREE 1 TB Google Drive!'}</b>
              <span>
                {days === 365
                  ? 'Provisioned manually for one year. Contact support with your callsign after approval.'
                  : 'Annual Exclusive (NPR 1,999/yr) unlocks 1 TB Google Drive at zero extra cost.'}
              </span>
            </div>
          </div>
          {[
            'Everything in Plus + 2,000 logbook entries',
            'Google Earth 4D Track & 3D Fly-Along Tour (.kml)',
            'GPX & 3D GeoJSON trajectory exports',
            'Climb, descent & max vertical-rate telemetry',
            'Great-Circle 3D route flyover KML builder',
            'Custom aviation callsign (rename anytime)',
          ].map((v) => (
            <div className="perk" key={v}>
              <Check size={16} />
              {v}
            </div>
          ))}
          <button className="primary" disabled={!days || busy || !!pending} onClick={() => checkout('Exclusive')}>
            {me.tier === 'Exclusive' ? 'Extend Exclusive ↗' : 'Get Exclusive Access ↗'}
          </button>
        </article>
      </div>

      {/* Free 6-Minute Trial Banner */}
      <div className="trialBanner" style={{ marginTop: 22 }}>
        <div>
          <b>Not sure yet? Test-fly Danfe Exclusive free for 6 minutes</b>
          <p>Try the 3D Track Studio, Google Earth KML tours &amp; full vertical analytics right now — no sign-up required.</p>
        </div>
        <a className="primary" href="/studio">
          Open Track Studio →
        </a>
      </div>

      {/* Full Side-by-Side Comparison Matrix */}
      <section className="box" style={{ overflowX: 'auto' }}>
        <small>SIDE-BY-SIDE BREAKDOWN</small>
        <h2>Compare Every Feature</h2>
        <table className="cmpTable">
          <thead>
            <tr>
              <th>Feature</th>
              <th>Free</th>
              <th>Plus</th>
              <th className="colExcl">Exclusive ★</th>
            </tr>
          </thead>
          <tbody>
            {COMPARE_ROWS.map(([feat, f, p, e]) => (
              <tr key={feat}>
                <td>{feat}</td>
                {[f, p, e].map((val, idx) => (
                  <td key={idx} className={idx === 2 ? 'colExcl' : ''}>
                    {val === true ? (
                      <Check size={16} className="okIcon" />
                    ) : val === false ? (
                      <Minus size={15} style={{ opacity: 0.35 }} />
                    ) : (
                      <b>{val}</b>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p>
        Manual bank verification within 24 hours. USD / international payments supported via email at checkout. Live radar &amp; public weather feeds always remain accessible.
      </p>
    </>
  );
}

function Admin({ me, run, signout, tell }) {
  const [data, set] = useState(null),
    [q, search] = useState('');
  const reload = async () => set(await run('admin', {}, true));
  useEffect(() => {
    reload();const timer=setInterval(()=>{if(!document.hidden)reload()},30000);return()=>clearInterval(timer)
  }, []);
  const update = async (a, b) => {
    if (await run(a, b, true)) reload();
  };
  const pendingCount = data?.orders?.filter((o) => o.status === 'Pending').length || 0;
  const activePaid = data?.members?.filter((u) => u.until > Date.now() && u.tier !== 'Free').length || 0;

  return (
    <>
      <div className="line">
        <div>
          <small>
            <ShieldCheck size={13} style={{ verticalAlign: -2 }} /> DANFE DISPATCH · ADMIN COMMAND
          </small>
          <h1>Control Tower</h1>
        </div>
        <button onClick={signout}>Sign out</button>
      </div>

      {data && (
        <div className="stats" style={{ margin: '18px 0' }}>
          <div className="box" style={{ margin: 0 }}>
            <small>Total Members</small>
            <h2>{data.members.length}</h2>
          </div>
          <div className="box" style={{ margin: 0 }}>
            <small>Active Paid</small>
            <h2>{activePaid}</h2>
          </div>
          <div className="box" style={{ margin: 0 }}>
            <small>Pending Orders</small>
            <h2>{pendingCount}</h2>
          </div>
          <div className="box" style={{ margin: 0 }}>
            <small>Total Orders</small>
            <h2>{data.orders.length}</h2>
          </div>
        </div>
      )}

      <Security run={run} />

      <h2>Payment Verification Queue ({pendingCount} pending)</h2>
      <p>Verify the exact NPR credit and transaction reference in Global IME Bank before approving.</p>
      {data && !data.orders.length && <p>No payment requests yet.</p>}
      {data?.orders.map((o) => (
        <div className="box" key={o.id}>
          <div className="line" style={{ border: 0, padding: 0 }}>
            <b>
              #{o.id} · {o.name} · {o.plan} · {o.days} days · NPR {o.amount.toLocaleString()}
            </b>
            <span className="pillBadge">{o.status}</span>
          </div>
          <p>
            {new Date(o.created).toLocaleString()} · Bank Ref: <code>{o.ref}</code>
          </p>
          {o.status === 'Pending' && (
            <div className="row" style={{ margin: 0 }}>
              <button
                className="primary"
                onClick={() =>
                  confirm(`Verified NPR ${o.amount} from ${o.name} (Ref ${o.ref})? Activate ${o.plan} now?`) &&
                  update('review', { id: o.id, approve: true })
                }
              >
                Approve &amp; Activate
              </button>
              <button onClick={() => confirm('Decline this payment request?') && update('review', { id: o.id, approve: false })}>
                Decline
              </button>
            </div>
          )}
        </div>
      ))}

      <h2>All Members ({data?.members?.length || 0})</h2>
      <input placeholder="Search member callsign…" onChange={(e) => search(e.target.value)} style={{ width: '100%', maxWidth: 360 }} />
      {data?.members
        .filter((u) => u.name.toLowerCase().includes(q.toLowerCase()))
        .map((u) => (
          <form
            className="line"
            key={u.id}
            onSubmit={(e) => {
              const { plan, days } = fields(e);
              if (confirm(`Set ${u.name} to ${plan} for ${days} days?`)) update('grant', { id: u.id, plan, days: +days });
            }}
          >
            <div>
              <b>
                #{u.id} {u.name}
              </b>{' '}
              <span className="pillBadge">{u.until > Date.now() ? u.tier + ' · until ' + date(u.until) : 'Free'}</span>
            </div>
            <div className="row" style={{ margin: 0 }}>
              <select name="plan" defaultValue={u.until > Date.now() ? u.tier : 'Free'}>
                <option>Free</option>
                <option>Plus</option>
                <option>Exclusive</option>
              </select>
              <input className="days" type="number" min="1" max="365" required name="days" defaultValue={365} />
              <button className="primary">Apply</button>
            </div>
          </form>
        ))}

      <div style={{ marginTop: 32 }}>
        <Gallery {...{ run, me, tell }} />
      </div>
    </>
  );
}

createRoot(document.querySelector('#root')).render(<App />);
