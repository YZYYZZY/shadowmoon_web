const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');

const app = express();
const DATA_FILE = path.join(__dirname, '..', 'data', 'pages.json');

app.use(cors());
app.use(bodyParser.json());
app.use(session({
  secret: 'shadowmoon-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

function readData(){
  if(!fs.existsSync(DATA_FILE)) return { pages: [] };
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function writeData(data){
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// 简单认证
const ADMIN_USER = { username: 'admin', password: 'password' };
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if(username === ADMIN_USER.username && password === ADMIN_USER.password){
    req.session.user = { id: uuidv4(), username };
    return res.json({ ok: true });
  }
  res.status(401).json({ ok: false, message: '认证失败' });
});
app.post('/api/logout', (req, res) => {
  req.session.destroy(()=>res.json({ ok: true }));
});

function requireAuth(req, res, next){
  if(req.session && req.session.user) return next();
  res.status(401).json({ ok: false, message: '未登录' });
}

// 页面管理 API
app.get('/api/pages', requireAuth, (req, res) => {
  const data = readData();
  res.json(data.pages);
});

app.post('/api/pages', requireAuth, (req, res) => {
  const data = readData();
  const page = req.body;
  page.id = uuidv4();
  data.pages.push(page);
  writeData(data);
  res.json(page);
});

app.put('/api/pages/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  const data = readData();
  const idx = data.pages.findIndex(p=>p.id===id);
  if(idx===-1) return res.status(404).json({ ok: false });
  data.pages[idx] = { ...data.pages[idx], ...req.body };
  writeData(data);
  res.json(data.pages[idx]);
});

app.delete('/api/pages/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  const data = readData();
  data.pages = data.pages.filter(p=>p.id!==id);
  writeData(data);
  res.json({ ok: true });
});

// 写文件接口
app.post('/api/write-file', requireAuth, (req, res) => {
  const { path: filePath, content } = req.body;
  if(!filePath) return res.status(400).json({ ok: false });
  const dest = path.join(__dirname, '..', filePath);
  try{
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, 'utf8');
    res.json({ ok: true });
  }catch(e){
    res.status(500).json({ ok: false, error: e.message });
  }
});

// serve admin static
app.use('/admin', express.static(path.join(__dirname, '..', 'admin')));

app.listen(3001, ()=>console.log('Admin API running on http://localhost:3001'));
