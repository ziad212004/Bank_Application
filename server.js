// DEMO BANK APP - INTENTIONALLY VULNERABLE. For pipeline testing only. Never deploy.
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
function page(body) {
  return `<html><body style="font-family:sans-serif;max-width:600px;margin:30px auto">
  <h2>Demo Bank</h2>${body}</body></html>`;
}

app.get('/health', (req, res) => res.send('ok'));

app.get('/', (req, res) => res.send(page(`
  <form method="POST" action="/login">
    <input name="username" placeholder="username"><br><br>
    <input name="password" type="password" placeholder="password"><br><br>
    <button>Login</button>
  </form>`)));

// VULN-01: SQL injection in login
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  try {
    const u = rows(`SELECT * FROM users WHERE username='${username}' AND password='${password}'`);
    if (!u.length) return res.send(page('Wrong login. <a href="/">Back</a>'));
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
    <p>Welcome ${user.username}</p>
    <p>Balance: <b>${acc.balance}</b></p>
    <h4>Transfer money</h4>
    <form method="POST" action="/transfer">
      <input name="to" placeholder="to (user id)">
      <input name="amount" placeholder="amount"><button>Send</button>
    </form>
    <h4>Search transactions</h4>
    <form action="/search"><input name="q"><button>Search</button></form>
    <h4>History</h4>
    <ul>${tx.map(t => `<li>${t.note}: ${t.amount}</li>`).join('')}</ul>`));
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
    res.send(page(`<p>Results for: ${q}</p><p>${r.length} found</p><a href="/dashboard">Back</a>`));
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
