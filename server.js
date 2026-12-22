const express = require('express');
const initSqlJs = require('sql.js');
const _ = require('lodash');

const ADMIN_PASSWORD = 'Admin@12345';            // VULN-03: hardcoded password
const API_KEY = 'AKIAIOSFODNN7EXAMPLE';          // VULN-04: hardcoded (fake) cloud key

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const sessions = {};
const settings = {};
let db;

function rows(sql) {
  const r = db.exec(sql);
  if (!r.length) return [];
  return r[0].values.map(v => _.zipObject(r[0].columns, v));
}
function cookieUser(req) {
  const m = /sid=([^;]+)/.exec(req.headers.cookie || '');
  return m ? sessions[m[1]] : null;
}
const CSS = `
*{box-sizing:border-box}
body{margin:0;font-family:'Segoe UI',Arial,sans-serif;background:#e7e4fa;color:#1f1b3a}
.phone{max-width:390px;margin:24px auto;background:#f6f5fd;border-radius:30px;box-shadow:0 12px 40px rgba(60,40,160,.25);overflow:hidden;min-height:720px}
.top{background:linear-gradient(135deg,#3b2fa0,#6a3df0);color:#fff;padding:28px 24px 70px}
.top h1{margin:0;font-size:22px}.top p{margin:4px 0 0;opacity:.8;font-size:14px}
.logo{font-weight:700;letter-spacing:1px;margin-bottom:18px}
.card{background:linear-gradient(135deg,#251a7a,#4b2fd0);color:#fff;border-radius:20px;padding:22px;margin:-55px 20px 0;box-shadow:0 10px 24px rgba(40,20,140,.35)}
.card small{opacity:.75}.card .bal{font-size:32px;font-weight:700;margin:6px 0 18px}
.card .num{letter-spacing:3px;font-size:14px;opacity:.9;display:flex;justify-content:space-between}
.actions{display:flex;justify-content:space-around;padding:22px 16px 6px}
.actions a{text-decoration:none;color:#3b2fa0;text-align:center;font-size:12px;font-weight:600}
.actions span{display:flex;width:52px;height:52px;margin:0 auto 6px;border-radius:16px;background:#fff;align-items:center;justify-content:center;font-size:22px;box-shadow:0 4px 12px rgba(60,40,160,.12)}
.sec{padding:10px 22px}.sec h3{font-size:16px;margin:14px 0 10px}
input{width:100%;padding:13px 14px;border:1px solid #d8d4f2;border-radius:12px;font-size:14px;margin-bottom:10px;background:#fff}
button,.btn{width:100%;padding:13px;border:0;border-radius:12px;background:linear-gradient(135deg,#4b2fd0,#7a45f5);color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.row{display:flex;gap:10px}.row input{margin-bottom:10px}
.tx{display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:14px;padding:13px 14px;margin-bottom:9px;box-shadow:0 2px 8px rgba(60,40,160,.07)}
.tx b.in{color:#1a9d5c}.tx b.out{color:#d6393a}
.login{padding:26px 24px}.login h2{margin:6px 0 18px}
.msg{background:#fff;border-radius:14px;padding:14px;margin:10px 0}
.out-link{color:#fff;font-size:13px;float:right;text-decoration:none;opacity:.85}
a{color:#4b2fd0}
`;
function page(body) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Demo Bank</title><style>${CSS}</style></head><body><div class="phone">${body}</div></body></html>`;
}
function money(n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

app.get('/health', (req, res) => res.send('ok'));

app.get('/', (req, res) => res.send(page(`
  <div class="top"><div class="logo">&#9670; DEMO BANK</div><h1>Welcome back</h1><p>Log in to your account</p></div>
  <div class="login" style="margin-top:-40px;background:#f6f5fd;border-radius:28px 28px 0 0;position:relative">
    <h2>Sign in</h2>
    <form method="POST" action="/login">
      <input name="username" placeholder="Username">
      <input name="password" type="password" placeholder="Password">
      <button>Login</button>
    </form>
  </div>`)));

// VULN-01: SQL injection in login
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  try {
    const u = rows(`SELECT * FROM users WHERE username='${username}' AND password='${password}'`);
    if (!u.length) return res.send(page('<div class="login"><div class="msg">Wrong username or password. <a href="/">Try again</a></div></div>'));
    const sid = Math.random().toString(36).slice(2);   // VULN-07: weak session id
    sessions[sid] = u[0];
    res.setHeader('Set-Cookie', `sid=${sid}`);          // VULN-08: no HttpOnly / Secure
    res.redirect('/dashboard');
  } catch (e) { res.status(500).send(e.message); }      // VULN-09: error details leaked
});

app.get('/dashboard', (req, res) => {
  const user = cookieUser(req);
  if (!user) return res.redirect('/');
  const acc = rows(`SELECT balance FROM users WHERE id=${user.id}`)[0];
  const tx = rows(`SELECT * FROM transactions WHERE from_user=${user.id} OR to_user=${user.id}`);
  res.send(page(`
    <div class="top"><a class="out-link" href="/logout">Logout</a>
      <div class="logo">&#9670; DEMO BANK</div>
      <h1>Hello, ${user.username}</h1><p>Good to see you again</p></div>
    <div class="card"><small>Current balance</small>
      <div class="bal">$${money(acc.balance)}</div>
      <div class="num"><span>**** **** **** 000${user.id}</span><span>12/29</span></div></div>
    <div class="actions">
      <a href="#send"><span>&#8599;</span>Send</a>
      <a href="#find"><span>&#128269;</span>Search</a>
      <a href="#hist"><span>&#128339;</span>History</a>
    </div>
    <div class="sec" id="send"><h3>Transfer money</h3>
      <form method="POST" action="/transfer">
        <div class="row"><input name="to" placeholder="To (user id)"><input name="amount" placeholder="Amount"></div>
        <button>Send money</button>
      </form></div>
    <div class="sec" id="find"><h3>Search transactions</h3>
      <form action="/search"><input name="q" placeholder="e.g. rent"><button>Search</button></form></div>
    <div class="sec" id="hist"><h3>Recent transactions</h3>
      ${tx.map(t => `<div class="tx"><span>${t.note}</span><b class="${t.from_user === user.id ? 'out' : 'in'}">${t.from_user === user.id ? '-' : '+'}$${money(t.amount)}</b></div>`).join('')}
    </div><br>`));
});

app.get('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'sid=; Max-Age=0');
  res.redirect('/');
});

// VULN-05: no CSRF protection, no auth check on amount, SQL built by string
app.post('/transfer', (req, res) => {
  const user = cookieUser(req);
  if (!user) return res.redirect('/');
  const { to, amount } = req.body;
  try {
    db.run(`UPDATE users SET balance = balance - ${amount} WHERE id=${user.id}`);
    db.run(`UPDATE users SET balance = balance + ${amount} WHERE id=${to}`);
    db.run(`INSERT INTO transactions (from_user,to_user,amount,note) VALUES (${user.id},${to},${amount},'transfer')`);
    res.redirect('/dashboard');
  } catch (e) { res.status(500).send(e.message); }
});

// VULN-02: reflected XSS + SQL injection in search
app.get('/search', (req, res) => {
  const user = cookieUser(req);
  if (!user) return res.redirect('/');
  const q = req.query.q || '';
  try {
    const r = rows(`SELECT * FROM transactions WHERE note LIKE '%${q}%'`);
    res.send(page(`<div class="top"><div class="logo">&#9670; DEMO BANK</div><h1>Search</h1><p>Results for: ${q}</p></div><div class="sec" style="margin-top:-40px"><div class="msg">${r.length} found</div>${r.map(t => `<div class="tx"><span>${t.note}</span><b>$${money(t.amount)}</b></div>`).join('')}<br><a href="/dashboard">&larr; Back to dashboard</a></div>`));
  } catch (e) { res.status(500).send(e.message); }
});

// VULN-06: prototype pollution (old lodash merge)
app.post('/profile', (req, res) => {
  _.merge(settings, req.body);
  res.json(settings);
});

// VULN-03: hardcoded admin password, plaintext customer data exposed
app.get('/admin', (req, res) => {
  if (req.query.password !== ADMIN_PASSWORD) return res.status(403).send('no');
  res.json(rows('SELECT * FROM users'));
});

initSqlJs().then(SQL => {
  db = new SQL.Database();
  db.run(`CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password TEXT, balance REAL);
          CREATE TABLE transactions (id INTEGER PRIMARY KEY, from_user INT, to_user INT, amount REAL, note TEXT);
          INSERT INTO users VALUES (1,'alice','alice123',5000),(2,'bob','bob123',3000),(3,'admin','admin123',99999);
          INSERT INTO transactions VALUES (1,1,2,100,'rent'),(2,2,1,50,'lunch');`);
  app.listen(3000, () => console.log('Demo bank app on :3000'));
});
