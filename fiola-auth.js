// Fiola accounts in the browser: e-mail + password, e-mail verification, forgotten password, Google.
// One file for three places: the dialog over the game (index.html), the page the Windows / Android game opens (login.html)
// and the page the links in Firebase's e-mails open (hesap.html). package_webgl.py copies it beside them.
// The password goes only to Firebase Authentication, which keeps a one-way scrypt hash; Fiola never stores or logs it.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { initializeAuth, inMemoryPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, checkActionCode, applyActionCode, verifyPasswordResetCode,
  confirmPasswordReset, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// in memory only: on a shared school computer the page keeps no session of its own, the game holds the only one
const auth = initializeAuth(initializeApp({ apiKey: "AIzaSyB6QqjuLW1gFZsKtAPVpiX9XAFQXponRE8", authDomain: "fen-lab-a58d7.firebaseapp.com", projectId: "fen-lab-a58d7", storageBucket: "fen-lab-a58d7.firebasestorage.app", messagingSenderId: "36295199033", appId: "1:36295199033:web:01f22d04702dae242cc0e8" }), { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
auth.languageCode = 'tr';
const HOME = new URL('./', location.href).href, GIRIS = new URL('./giris/', import.meta.url).href;
const MIN = 8, COMMON = ['12345678', '123456789', '1234567890', '87654321', 'password', 'password1', 'qwerty123', 'qwertyui', 'asdfghjk', 'fiola123', 'sifre123', 'sifre1234', 'galatasaray', 'fenerbahce', 'besiktas'];

const TEXT = {
  'auth/invalid-credential': 'E-posta ya da şifre yanlış. Daha önce Google ile girdiysen "Google ile devam et" düğmesini kullan.',
  'auth/email-already-in-use': 'Bu e-posta ile bir hesap var. Giriş yap ya da "Şifremi unuttum" ile yeni şifre belirle. Google ile açtıysan "Google ile devam et" düğmesini kullan.',
  'auth/invalid-email': 'E-posta adresini kontrol et. Örnek: ad@ornek.com',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar dene.',
  'auth/too-many-mails': 'Kısa sürede çok fazla e-posta istendi. Gelen kutuna bak ya da 1 saat sonra tekrar dene.',
  'auth/quota-exceeded': 'Bugün gönderilebilecek e-posta sayısı doldu. Yarın tekrar dene.',
  'auth/network-request-failed': 'İnternete bağlanılamadı. Bağlantını kontrol edip tekrar dene.',
  'auth/user-disabled': 'Bu hesap kapatılmış.',
  'auth/operation-not-allowed': 'E-posta ile giriş henüz açılmamış. Şimdilik Google ile devam et.',
  'auth/popup-closed-by-user': 'Google penceresi kapatıldı. Tekrar dene.',
  'auth/cancelled-popup-request': 'Google penceresi kapatıldı. Tekrar dene.',
  'auth/popup-blocked': 'Tarayıcı açılır pencereyi engelledi. Adres çubuğundan izin verip tekrar dene.',
  'auth/unauthorized-domain': 'Bu adres Firebase\'de yetkili değil (Authentication > Settings > Authorized domains).',
  'auth/account-exists-with-different-credential': 'Bu e-posta şifreyle kayıtlı. E-posta ve şifrenle giriş yap.',
  'auth/expired-action-code': 'Bu bağlantının süresi dolmuş. Fiola\'dan yeni bir bağlantı iste.',
  'auth/invalid-action-code': 'Bu bağlantı kullanılmış ya da geçersiz. Fiola\'dan yeni bir bağlantı iste.',
};
for (const [a, b] of [['auth/wrong-password', 'auth/invalid-credential'], ['auth/user-not-found', 'auth/invalid-credential'], ['auth/invalid-login-credentials', 'auth/invalid-credential'], ['auth/missing-email', 'auth/invalid-email']]) TEXT[a] = TEXT[b];
const say = e => { const c = (e && e.code) || ''; return /password-does-not-meet|weak-password/.test(c) ? 'Bu şifre yeterince güçlü değil. Daha uzun bir şifre yaz.' : TEXT[c] || 'Bir sorun oldu (' + (c || 'bilinmiyor') + '). Tekrar dene.'; };

/** '' = fine, otherwise what to change. */
function passwordProblem(p, email) {
  if (p.length < MIN) return 'Şifre en az ' + MIN + ' karakter olmalı.';
  const l = p.toLowerCase(), name = (email || '').toLowerCase().split('@')[0];
  if (new Set(l).size < 3 || COMMON.includes(l)) return 'Bu şifre çok kolay tahmin edilir. Başka bir şifre yaz.';
  if (l === (email || '').toLowerCase() || l === name) return 'Şifren e-posta adresinle aynı olmasın.';
  return '';
}

function el(tag, props, ...kids) {   // text always goes in as text, never as markup
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v);
  n.append(...kids.filter(k => k != null)); return n;
}
const SVG = 'http://www.w3.org/2000/svg', svg = (tag, a, ...kids) => { const n = document.createElementNS(SVG, tag); for (const k in a) n.setAttribute(k, a[k]); n.append(...kids); return n; };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
/** GSAP comes from our own address, only when a sign-in screen is shown. Without it the screens work the same and stand still. */
let gs = null; const motion = () => gs || (gs = new Promise(ok => { const t = document.createElement('script'); t.src = GIRIS + 'gsap.min.js'; t.onload = () => ok(window.gsap || null); t.onerror = () => ok(null); document.head.append(t); }));   // a plain script: GSAP's file is not a module

/** The pendulum beside the form, from Fiola's own physics lab. It is let go once when the screen opens and comes to rest, swings while Fiola waits for an answer,
 *  and can be pulled aside with the mouse or a finger. Decoration only: hidden from screen readers and from the Tab key. */
function pendulum() {
  const X = 381, Y = 62, L = 413, dots = [], RAD = 180 / Math.PI;
  const scale = svg('g', { stroke: '#d9d9d9', 'stroke-width': 3, 'stroke-linecap': 'round', fill: 'none' }), at = (d, r) => (X + Math.sin(d / RAD) * r).toFixed(1) + ' ' + (Y + Math.cos(d / RAD) * r).toFixed(1);
  scale.append(svg('path', { d: 'M' + at(-70, 168) + 'A168 168 0 0 0 ' + at(70, 168) }));
  for (let d = -60; d <= 60; d += 10) scale.append(svg('path', { 'stroke-width': 2, d: 'M' + at(d, 166) + 'L' + at(d, d % 30 ? 151 : 138) }));
  for (let i = 0; i < 9; i++) dots.push(svg('circle', { r: (9 - i * .85).toFixed(1), fill: '#e0a832', opacity: 0 }));
  const shade = svg('ellipse', { cy: 728, rx: 40, ry: 11, fill: 'url(#fen-shade)' }), soft = svg('radialGradient', { id: 'fen-shade' }, svg('stop', { offset: 0, 'stop-opacity': .55 }), svg('stop', { offset: 1, 'stop-opacity': 0 })), rod = svg('line', { x1: X, y1: Y + 12, x2: X, y2: Y + L - 26, stroke: '#dcdcdc', 'stroke-width': 4 });
  const ball = svg('image', { href: GIRIS + 'bilye.webp', width: 68, height: 68 }), grip = svg('circle', { r: 58, fill: 'transparent', class: 'fen-grip' });
  const pic = svg('svg', { viewBox: '0 0 770 800', 'aria-hidden': 'true', focusable: 'false' }, soft, svg('image', { href: GIRIS + 'sarkac.webp', width: 770, height: 800 }), shade, scale, ...dots, rod, ball, grip);
  let a = calm.matches ? 0 : -24 / RAD, v = 0, held = false, waiting = false, still = 0, g = null; const past = [];
  const draw = () => {
    const x = X + Math.sin(a) * L, y = Y + Math.cos(a) * L;
    rod.setAttribute('transform', `rotate(${-a * RAD} ${X} ${Y})`); ball.setAttribute('x', x - 34); ball.setAttribute('y', y - 34); grip.setAttribute('cx', x); grip.setAttribute('cy', y); shade.setAttribute('cx', x);
    const fast = held ? 0 : Math.min(1, Math.abs(v) / .9);
    dots.forEach((d, i) => { const q = past[(i + 1) * 3]; d.setAttribute('opacity', q === undefined ? 0 : (fast * (1 - i * .09)).toFixed(2)); if (q !== undefined) { d.setAttribute('cx', X + Math.sin(q) * L); d.setAttribute('cy', Y + Math.cos(q) * L); } });
  };
  const step = (time, ms) => {   // a real pendulum: the pull of gravity along the arc, and the air that slows it (none while waiting)
    let t = Math.min(ms, 50) / 1000; const high = Math.sqrt(a * a + v * v / 13);
    if (!held) for (; t > 0; t -= .004) { const h = Math.min(t, .004); v += (-13 * Math.sin(a) + (waiting ? (high < .3 ? .9 : -.4) : -.75) * v) * h; a += v * h; }
    past.unshift(a); past.length = Math.min(past.length, 30); draw();
    still = !held && !waiting && high < .004 ? still + 1 : 0; if (still > 30) { a = v = 0; past.length = 0; draw(); g.ticker.remove(step); g.on = false; }
  };
  const wake = () => { if (!g || calm.matches || !pic.isConnected) return; still = 0; if (!g.on) { g.on = true; g.ticker.add(step); } };
  const angle = e => { const m = pic.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return Math.max(-1.05, Math.min(1.05, Math.atan2(p.x - X, Math.max(40, p.y - Y)))); };
  grip.addEventListener('pointerdown', e => { if (!g || calm.matches || held) return; e.preventDefault(); held = true; v = 0; grip.setPointerCapture(e.pointerId); wake(); });
  grip.addEventListener('pointermove', e => { if (held) { a = angle(e); v = 0; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(n, () => { held = false; });
  draw(); motion().then(x => { if (!x) { a = 0; draw(); return; } g = { ticker: x.ticker, on: false }; wake(); });
  return { pic, wait: on => { waiting = on; if (on && Math.abs(a) + Math.abs(v) < .05) v = .7; wake(); }, end: () => { if (g && g.on) { g.ticker.remove(step); g.on = false; } g = null; } };
}

/** Puts the picture and an empty place for the form into the box; returns that place. */
function stage(box) {
  const p = pendulum(), pane = el('div', { className: 'fen-pane' });
  box.replaceChildren(el('div', { className: 'fen-stage' }, el('img', { src: GIRIS + 'fiola.svg', alt: 'Fiola', width: 82, height: 28 }), p.pic, el('p', { 'aria-hidden': 'true' }, 'Bilyeyi çek ve bırak')), pane);
  pane.pendulum = p; return pane;
}

let nid = 0;
function field(label, type, auto, hint) {
  const id = 'fa-' + (++nid), i = el('input', { id, type, autocomplete: auto, required: true, spellcheck: false, autocapitalize: 'none', maxLength: type === 'email' ? 254 : 200 });
  const box = el('div', { className: 'fen-field' }, el('label', { htmlFor: id }, label), i);
  if (hint) { const h = el('small', { id: id + 'h' }, hint); i.setAttribute('aria-describedby', h.id); box.append(h); }
  return { box, i };
}
/** One "Göster" in the first password box shows them all. */
function showBox(...fields) {
  const b = el('button', { type: 'button', className: 'fen-show', 'aria-pressed': 'false', 'aria-label': 'Şifreyi göster' }, 'Göster');
  b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Gizle' : 'Göster'; fields.forEach(f => { f.i.type = on ? 'text' : 'password'; }); };
  fields[0].i.after(b); fields[0].box.classList.add('has-show');
}
const rules = (p, q) => { rule(p, () => p.i.value.length >= MIN, 'Uzunluğu yeterli', p.i); rule(q, () => !!q.i.value && q.i.value === p.i.value, 'İki şifre aynı', p.i, q.i); };
/** The line under a box turns into a tick as soon as the rule is met. */
function rule(f, ok, done, ...inputs) {
  const h = f.box.querySelector('small') || f.box.appendChild(el('small', { role: 'status' })), was = h.textContent;
  const look = () => { const y = ok(); h.classList.toggle('ok', y); h.textContent = y ? done : was; }; inputs.forEach(i => i.addEventListener('input', look));
}
const link = (text, fn) => el('button', { type: 'button', className: 'fen-link', onclick: fn }, text);

/** The old screen leaves at once and faster than the new one arrives; forward comes from the right, back from the left. */
function swap(root, form, old, dir) {
  if (!old || !window.gsap || calm.matches) { root.replaceChildren(form); return; }
  const top = old.offsetTop;
  for (const n of [old, ...old.querySelectorAll('[id]')]) n.removeAttribute('id');
  old.inert = true; old.querySelectorAll('.fen-msg').forEach(n => { n.className = 'fen-was'; n.removeAttribute('role'); }); old.classList.add('fen-old'); old.style.top = top + 'px'; root.replaceChildren(form, old);
  const gap = [.08, .12, .15, .175, .195, .215, .23];   // starts just before the old one is gone: two full forms on top of each other cannot be read
  window.gsap.to(old, { autoAlpha: 0, x: -12 * dir, duration: .14, ease: 'power2.out', overwrite: true, onComplete: () => old.remove() });
  window.gsap.from([...form.children], { opacity: 0, x: i => (i ? 10 : 18) * dir, duration: .26, ease: 'power4.out', delay: i => gap[Math.min(i, 6)], clearProps: 'opacity,transform' });
}

/** Draws one screen: title, text, the form's parts, the main button. send() may throw; its message is shown and the button works again. */
function screen(root, o) {
  const msg = el('p', { className: 'fen-msg', role: 'alert', id: 'fa-' + (++nid) }), go = o.button ? el('button', { type: 'submit', className: 'fen-btn' }, o.button) : null;
  const h = el('h2', { id: 'fen-auth-t', tabIndex: -1 }, o.title);
  const form = el('form', { noValidate: true }, h, o.text ? el('p', {}, ...[].concat(o.text)) : null, ...(o.fields || []), msg, go, ...(o.after || []));
  let wrong = null;
  // the message stands under the box it is about, or over the button when it is about no single box
  const tell = (t, ok, input) => {
    if (wrong) { wrong.removeAttribute('aria-invalid'); wrong.setAttribute('aria-describedby', wrong.dataset.hint || ''); wrong = null; }
    const box = input && input.closest('.fen-field'); if (box) { wrong = input; input.setAttribute('aria-invalid', 'true'); input.dataset.hint = input.dataset.hint || input.getAttribute('aria-describedby') || ''; input.setAttribute('aria-describedby', msg.id); box.append(msg); } else if (go) go.before(msg); else form.append(msg);
    msg.textContent = t || ''; msg.classList.toggle('ok', !!ok);
  };
  form.addEventListener('input', e => { if (e.target === wrong) tell(''); });   // it goes as soon as the box is being put right
  let busy = false;
  const run = async (fn, btn) => {
    if (busy) return; busy = true; const b = btn || go, was = b && [...b.childNodes]; tell('');
    if (b) { b.disabled = true; b.textContent = 'Bekle...'; } if (root.pendulum) root.pendulum.wait(true);
    try { await fn(); } catch (e) { tell(e && e.say ? e.say : say(e), false, e && e.input); if (e && e.input) e.input.focus(); } finally { busy = false; if (b) { b.disabled = false; b.replaceChildren(...was); } if (root.pendulum) root.pendulum.wait(!!o.waits); }
  };
  form.onsubmit = e => { e.preventDefault(); if (o.send) run(o.send); };
  swap(root, form, root.querySelector('form:not(.fen-old)'), o.dir || 1); root.scrollTop = 0; if (root.pendulum) root.pendulum.wait(!!o.waits);
  ((!touch.matches && form.querySelector('input:not([hidden])')) || (touch.matches ? h : go || h)).focus({ preventScroll: true });   // on a phone the keyboard would cover half of the screen at once
  return { tell, run, form };
}
const stop = (t, input) => { throw { say: t, input }; };
const G = [['#4285F4', 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z'], ['#34A853', 'M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z'], ['#FBBC05', 'M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z'], ['#EA4335', 'M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z']];
/** A way to the mailbox for the addresses most people have; nothing for the others. */
const BOXES = [[/^(gmail|googlemail)\./, 'Gmail', 'https://mail.google.com/'], [/^(outlook|hotmail|live|msn)\./, 'Outlook', 'https://outlook.live.com/mail/'], [/^(yahoo|ymail)\./, 'Yahoo Mail', 'https://mail.yahoo.com/'], [/^(icloud|me|mac)\.com$/, 'iCloud Mail', 'https://www.icloud.com/mail']];
const inbox = m => { const b = BOXES.find(x => x[0].test((m.split('@')[1] || '').toLowerCase())); return b ? el('a', { className: 'fen-btn alt', href: b[2], target: '_blank', rel: 'noopener noreferrer' }, b[1] + ' kutunu aç') : null; };
const mailOk = m => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);
/** Our own server sends the mail, because only its link can open hesap.html. If it cannot (not set up, no answer), Firebase sends one that opens Firebase's page;
 * that link leads back to Fiola, or goes out without the way back when this address is not on Firebase's list yet. */
async function mail(body, token, fn) {
  let r = null; const stopper = new AbortController(), t = setTimeout(() => stopper.abort(), 10000);
  try { r = await fetch('https://fiolalab.vercel.app/api/mail', { method: 'POST', signal: stopper.signal, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); } catch (e) { r = null; } finally { clearTimeout(t); }
  if (r && r.ok) return; if (r && r.status === 429) throw { code: 'auth/too-many-mails' };
  try { await fn({ url: HOME }); } catch (e) { if (/continue-uri/.test((e && e.code) || '')) await fn(); else throw e; }
}
const mailVerify = async u => mail({ type: 'verify' }, await u.getIdToken(), x => sendEmailVerification(u, x));

/** The sign-in screens. done({idToken, refreshToken, uid, email, name}) is called once, only with a Google or a verified e-mail account. */
export function signInFlow(root, { done, cancel, legal }) {
  let email = '', alive = true, timer = 0;
  const foot = () => el('div', { className: 'fen-foot' }, back(), el('a', { className: 'fen-link', href: legal || 'legal.html', target: '_blank', rel: 'noopener' }, 'Gizlilik ve telif'));
  const back = () => (cancel ? link('Vazgeç', () => { end(); cancel(); }) : null);
  function end() { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', look); }
  let look = () => { };
  async function finish(u) {
    if (!alive) return; const idToken = await u.getIdToken(true);   // a fresh token: it carries "e-mail verified"
    const out = { idToken, refreshToken: u.refreshToken, uid: u.uid, email: u.email || '', name: u.displayName || '' };
    end(); await signOut(auth).catch(() => { }); done(out);
  }
  const go = v => { clearInterval(timer); document.removeEventListener('visibilitychange', look); v(); };
  const google = () => el('button', { type: 'button', className: 'fen-btn alt' }, svg('svg', { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true' }, ...G.map(([fill, d]) => svg('path', { fill, d }))), 'Google ile devam et');
  const ask = (q, b) => el('p', { className: 'fen-ask' }, q + ' ', b);

  function login(dir) {
    const m = field('E-posta', 'email', 'username'), p = field('Şifre', 'password', 'current-password'), g = google(); m.i.value = email; showBox(p); p.box.append(link('Şifremi unuttum', () => { email = m.i.value.trim(); go(forgot); })); p.box.classList.add('has-side');
    const s = screen(root, {
      dir, title: 'Fiola\'ya giriş', text: 'İlerlemen hesabında saklanır, başka cihazda kaldığın yerden devam edersin.', fields: [m.box, p.box], button: 'Giriş yap',
      after: [g, ask('Hesabın yok mu?', link('Hesap oluştur', () => { email = m.i.value.trim(); go(register); })), foot()],
      send: async () => {
        email = m.i.value.trim(); if (!mailOk(email)) stop(TEXT['auth/invalid-email'], m.i); if (!p.i.value) stop('Şifreni yaz.', p.i);
        const r = await signInWithEmailAndPassword(auth, email, p.i.value);
        if (r.user.emailVerified) await finish(r.user); else go(() => verify(r.user, false));
      },
    });
    g.onclick = () => s.run(async () => { const r = await signInWithPopup(auth, new GoogleAuthProvider()); await finish(r.user); }, g);
  }

  function register() {
    const m = field('E-posta', 'email', 'username', 'Gmail, Yahoo, Outlook ya da başka bir adres olabilir'), p = field('Şifre', 'password', 'new-password', 'En az ' + MIN + ' karakter'), q = field('Şifreyi onayla', 'password', 'new-password');
    m.i.value = email; showBox(p, q); rules(p, q);
    screen(root, {
      title: 'Hesap oluştur', fields: [m.box, p.box, q.box], button: 'Hesap oluştur',
      after: [ask('Hesabın var mı?', link('Giriş yap', () => { email = m.i.value.trim(); go(() => login(-1)); })), foot()],
      send: async () => {
        email = m.i.value.trim(); if (!mailOk(email)) stop(TEXT['auth/invalid-email'], m.i);
        const bad = passwordProblem(p.i.value, email); if (bad) stop(bad, p.i); if (p.i.value !== q.i.value) stop('İki şifre aynı değil.', q.i);
        const r = await createUserWithEmailAndPassword(auth, email, p.i.value); let sent = true;
        try { await mailVerify(r.user); } catch (e) { sent = false; }
        go(() => verify(r.user, sent));
      },
    });
  }

  function verify(u, sent) {
    let wait = sent ? 60 : 0; const again = link('Bağlantıyı tekrar gönder', () => s.run(async () => { await mailVerify(u); wait = 60; s.tell('Yeni bağlantı gönderildi.', true); }, again));
    const check = async loud => { if (!alive) return; await u.reload(); if (u.emailVerified) await finish(u); else if (loud) stop('E-postan henüz doğrulanmadı. Gelen kutundaki bağlantıya bas.'); };
    const s = screen(root, {
      title: 'E-postanı doğrula', text: [el('b', {}, u.email), sent ? ' adresine bir bağlantı gönderdik. Bağlantıya bas, sonra bu sayfaya dön. Gelmediyse istenmeyen posta klasörüne bak.' : ' adresi henüz doğrulanmadı. Gelen bağlantıya bas ya da yeni bağlantı iste.'],
      button: 'Doğruladım, devam et', send: () => check(true),
      after: [inbox(u.email), el('div', { className: 'fen-row' }, again, link('Başka e-posta kullan', () => { signOut(auth).catch(() => { }); go(() => login(-1)); })), foot()],
    });
    let n = 0, asking = false; const quiet = async () => { if (asking || document.hidden) return; asking = true; try { await check(false); } catch (e) { } asking = false; };
    look = () => { if (!document.hidden) quiet(); }; document.addEventListener('visibilitychange', look);
    timer = setInterval(() => { n++; if (wait > 0) wait--; if (again.textContent !== 'Bekle...') { again.disabled = wait > 0; again.textContent = 'Bağlantıyı tekrar gönder' + (wait > 0 ? ' (' + wait + ')' : ''); } if (n % 5 === 0 && n < 900) quiet(); }, 1000);
  }

  function forgot() {
    const m = field('E-posta', 'email', 'username'); m.i.value = email;
    screen(root, {
      title: 'Şifremi unuttum', text: 'Hesabının e-postasını yaz. Sana yeni şifre belirleme bağlantısı gönderelim.', fields: [m.box], button: 'Bağlantı gönder',
      after: [ask('Şifreni hatırladın mı?', link('Girişe dön', () => go(() => login(-1)))), foot()],
      send: async () => {
        email = m.i.value.trim(); if (!mailOk(email)) stop(TEXT['auth/invalid-email'], m.i);
        try { await mail({ type: 'reset', email }, '', x => sendPasswordResetEmail(auth, email, x)); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }   // the same answer either way: nobody learns who has an account
        go(() => screen(root, { title: 'E-postana bak', text: [el('b', {}, email), ' kayıtlıysa birazdan bir bağlantı gelir. Bağlantıya basıp yeni şifreni belirle, sonra buradan giriş yap. İlerlemen silinmez.'], button: 'Girişe dön', send: async () => login(-1), after: [inbox(email)] }));
      },
    });
  }
  login(); return end;
}

/** hesap.html: what the links in the e-mails do. */
async function actionPage(root) {
  const q = new URLSearchParams(location.search), mode = q.get('mode'), code = q.get('oobCode') || '';
  history.replaceState(null, '', location.pathname);   // the one-time code does not stay in the address bar or the history
  const open = 'Fiola\'yı aç', home = async () => { location.href = HOME; };
  const bad = e => screen(root, { title: 'Bağlantı çalışmadı', text: say(e), button: open, send: home });
  if (!code || !['verifyEmail', 'resetPassword'].includes(mode)) { bad({ code: 'auth/invalid-action-code' }); return; }
  try {
    if (mode === 'verifyEmail') {
      const info = await checkActionCode(auth, code);
      // a button, not automatic: mail programs that open links by themselves must not verify an address nobody asked for
      screen(root, {
        title: 'E-postanı doğrula', text: ['Bu Fiola hesabını sen açtıysan ', el('b', {}, info.data.email || ''), ' adresini doğrula. Sen açmadıysan bu sayfayı kapat.'], button: 'E-postamı doğrula',
        send: async () => { await applyActionCode(auth, code); screen(root, { title: 'E-postan doğrulandı', text: 'Kayıt olduğun Fiola sayfasına ya da penceresine dön. Orayı kapattıysan Fiola\'yı açıp giriş yap.', button: open, send: home }); },
      });
    } else {
      const email = await verifyPasswordResetCode(auth, code);
      const u = el('input', { type: 'email', autocomplete: 'username', value: email, hidden: true, readOnly: true }), p = field('Yeni şifre', 'password', 'new-password', 'En az ' + MIN + ' karakter'), r = field('Şifreyi onayla', 'password', 'new-password'); showBox(p, r); rules(p, r);
      screen(root, {
        title: 'Yeni şifre belirle', text: [el('b', {}, email), ' hesabı için. İlerlemen aynen kalır.'], fields: [p.box, r.box, u], button: 'Şifreyi kaydet',
        send: async () => {
          const no = passwordProblem(p.i.value, email); if (no) stop(no, p.i); if (p.i.value !== r.i.value) stop('İki şifre aynı değil.', r.i);
          await confirmPasswordReset(auth, code, p.i.value);
          screen(root, { title: 'Şifren değişti', text: 'Eski şifren artık çalışmaz ve açık oturumlar kapanır. Fiola\'ya dönüp yeni şifrenle giriş yap.', button: open, send: home });
        },
      });
    }
  } catch (e) { bad(e); }
}

/** login.html: opened by the Windows / Android game, sends the sign-in back to the game on this computer (127.0.0.1). */
function loginPage(root) {
  const q = new URLSearchParams(location.search), port = q.get('port') || '', state = q.get('state') || '';
  if (!/^\d{2,5}$/.test(port)) { screen(root, { title: 'Fiola\'ya giriş', text: 'Bu sayfa Fiola uygulamasından açılmalı.' }); return; }
  signInFlow(root, {
    done: o => {
      screen(root, { title: 'Giriş tamam', text: 'Fiola\'ya dönülüyor...', waits: true });
      const d = btoa(unescape(encodeURIComponent(JSON.stringify({ ...o, state }))));
      if (q.get('v') === '2') { // the sign-in goes in the body of the request, so it never lands in the browser history
        const f = el('form', { method: 'POST', action: 'http://127.0.0.1:' + port + '/cb', hidden: true }, el('input', { type: 'hidden', name: 'd', value: d })); document.body.append(f); f.submit();
      } else location.replace('http://127.0.0.1:' + port + '/cb?d=' + encodeURIComponent(d)); // Windows versions before 1.3.0
    },
  });
}

/** index.html: the dialog over the game. The game reads window.__fenAuthResult (Assets/Plugins/WebGL/FenAuth.jslib). */
function gameDialog() {
  window.__fenAuthResult = '';
  window.fenAuthStart = function () {
    if (document.getElementById('fen-auth-ov')) return;
    const last = document.activeElement, card = el('div', { className: 'fen-card fen-auth' });
    const d = el('div', { id: 'fen-auth-ov', className: 'fen-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fen-auth-t' }, card);
    const close = o => {
      window.__fenAuthResult = JSON.stringify(o); pane.pendulum.end(); d.remove(); window.fenKeyTrap = null;
      const t = document.getElementById('unity-canvas') || last; if (t && t.focus) t.focus();
    };
    // keys go to the dialog, not to the game behind it: shell.js calls this before Unity's own listeners and stops the event there
    const onKey = e => {
      if (e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); end(); close({ error: 'cancelled' }); }
      else if (e.type === 'keydown' && e.key === 'Tab') {
        const f = [...d.querySelectorAll('button, a, input')].filter(x => !x.disabled && !x.hidden); if (f.length) { const i = f.indexOf(document.activeElement); e.preventDefault(); f[e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i + 1) % f.length].focus(); }
      }
    };
    document.body.append(d); window.fenKeyTrap = onKey; const pane = stage(card);
    const end = signInFlow(pane, { done: close, cancel: () => close({ error: 'cancelled' }) });
  };
}

const page = document.body && document.body.dataset.fiola, box = document.getElementById('fiola-auth');
if (page === 'login') loginPage(stage(box)); else if (page === 'hesap') actionPage(stage(box)); else gameDialog();
