const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
const STORE = path.join(__dirname, 'data.json');
const initial = { title: 'GALATAMA AZKA', mode: 'Secret', duration: 3600, remaining: 3600, running: false, players: [], events: [], processedCatchKeys: [], updatedAt: Date.now() };
let state = initial;
try { if (fs.existsSync(STORE)) state = { ...initial, ...JSON.parse(fs.readFileSync(STORE, 'utf8')) }; } catch(e) { console.error('Data file unreadable:', e.message); }
let timer;
function persist() { state.updatedAt = Date.now(); try { fs.writeFileSync(STORE, JSON.stringify(state, null, 2)); } catch(e) { console.error(e.message); } }
function publicState() { return state; }
function broadcast() { persist(); io.emit('state', publicState()); }
function clean(s, max=32) { return String(s || '').trim().slice(0,max); }
function fishPoints(fish) {
  const f = String(fish || '').toLowerCase();
  if (f.includes('forgotten')) return 10;
  if (f.includes('secret')) return 1;
  if (f.includes('mythic')) return 0;
  if (f.includes('frostborn')) return 1;
  return null;
}
function addCatch(player, fish, points) {
  player.score = Math.max(0, player.score + points);
  if (points > 0) player.catches += 1;
  player.fish.unshift(clean(fish,80));
}
app.use(express.json({limit:'1mb'}));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/overlay', (req,res) => res.sendFile(path.join(__dirname, 'public', 'overlay.html')));
app.get('/api/state', (req,res) => res.json(publicState()));
app.get('/api/roblox/:username', async (req,res) => {
  const username = clean(req.params.username, 32);
  if (!username) return res.status(400).json({error:'Username kosong'});
  try {
    const r = await fetch('https://users.roblox.com/v1/usernames/users', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({usernames:[username], excludeBannedUsers:true}) });
    const d = await r.json(); const user = d.data && d.data[0];
    if (!user) return res.status(404).json({error:'Username Roblox tidak ditemukan'});
    let avatar = '';
    try { const t = await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png&isCircular=false`); const td = await t.json(); avatar = td.data?.[0]?.imageUrl || ''; } catch(e) {}
    res.json({id:user.id, username:user.name, displayName:user.displayName, avatar, profileUrl:`https://www.roblox.com/users/${user.id}/profile`});
  } catch(e) { res.status(502).json({error:'Tidak bisa menghubungi Roblox saat ini'}); }
});
app.post('/api/state', (req,res) => {
  const b = req.body || {};
  if (b.action === 'addPlayer') {
    const username=clean(b.username,32), displayName=clean(b.displayName || b.username,32);
    if (!username) return res.status(400).json({error:'Username wajib diisi'});
    if (state.players.length >= 20) return res.status(400).json({error:'Maksimal 20 peserta'});
    if (state.players.some(p=>p.username.toLowerCase()===username.toLowerCase())) return res.status(409).json({error:'Username sudah terdaftar'});
    state.players.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), username, displayName, score:0, catches:0, avatar:b.avatar||'', profileUrl:b.profileUrl||'', fish:[]});
  } else if (b.action === 'removePlayer') state.players=state.players.filter(p=>p.id!==b.id);
  else if (b.action === 'points' || b.action === 'autoCatch') {
    if (!state.running) return res.status(409).json({error:'Poin hanya dihitung saat timer berjalan'});
    const p = b.action === 'autoCatch'
      ? state.players.find(p=>p.username.toLowerCase()===clean(b.username,32).toLowerCase())
      : state.players.find(p=>p.id===b.id);
    if(!p) return res.status(404).json({error:'Peserta tidak ditemukan'});
    const fish = clean(b.fish,80);
    const points = fishPoints(fish);
    if (points === null) return res.status(400).json({error:'Jenis ikan tidak memiliki aturan poin'});
    if (b.action === 'autoCatch') {
      const key = clean(b.eventKey,180);
      if (!key) return res.status(400).json({error:'Kunci tangkapan kosong'});
      if (!Array.isArray(state.processedCatchKeys)) state.processedCatchKeys = [];
      if (state.processedCatchKeys.includes(key)) return res.json({ok:true,duplicate:true,state});
      state.processedCatchKeys.push(key);
      if (state.processedCatchKeys.length > 2000) state.processedCatchKeys = state.processedCatchKeys.slice(-2000);
    }
    addCatch(p, fish, points);
  } else if (b.action === 'timer') {
    if (Number.isFinite(Number(b.seconds))) { state.duration=Math.max(0,Math.min(86400,Number(b.seconds))); state.remaining=state.duration; state.running=false; clearInterval(timer); }
  } else if (b.action === 'start') {
    if(!state.running && state.remaining>0) { state.running=true; clearInterval(timer); timer=setInterval(()=>{ if(state.remaining>0) state.remaining--; else {state.running=false; clearInterval(timer);} broadcast(); },1000); }
  } else if (b.action === 'pause') { state.running=false; clearInterval(timer); }
  else if (b.action === 'resetTimer') { state.running=false; clearInterval(timer); state.remaining=state.duration; }
  else if (b.action === 'mode') state.mode=clean(b.mode,24);
  else if (b.action === 'resetScores') { state.players.forEach(p=>{p.score=0;p.catches=0;p.fish=[];}); state.processedCatchKeys=[]; }
  else if (b.action === 'resetAll') { state.players=[];state.events=[];state.processedCatchKeys=[];state.running=false;clearInterval(timer);state.remaining=state.duration; }
  else if (b.action === 'log') { state.events.unshift({id:Date.now(), text:clean(b.text,180), at:Date.now()}); state.events=state.events.slice(0,80); }
  else return res.status(400).json({error:'Aksi tidak dikenal'});
  broadcast(); res.json({ok:true,state});
});
io.on('connection', socket => socket.emit('state', publicState()));
server.listen(PORT, '0.0.0.0', ()=>console.log(`GALATAMA AZKA running on ${PORT}`));
