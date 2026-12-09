/* =========================================================
   可可叔叔的小屋 · 首页脚本
   内容来自 data.js，本机后台（admin.html）改过的内容优先。
   ========================================================= */
(function(){
'use strict';

var doc = document;
var INK = '#1a1a2e';
var PAL = ['#e63946', '#4ea8de', '#2ecc71', '#f1c40f'];
var KINDS = ['square', 'circle', 'triangle'];
var STORE_KEY = 'keke-house-data-v2';
var $ = function(id){ return doc.getElementById(id); };
var $all = function(sel, r){ return [].slice.call((r || doc).querySelectorAll(sel)); };
function rand(a, b){ return a + Math.random() * (b - a); }
function pick(a){ return a[(Math.random() * a.length) | 0]; }
function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
function isObj(v){ return !!v && typeof v === 'object' && !Array.isArray(v); }
function merge(a, b){
  var o = {}, k;
  if(isObj(a)) for(k in a) o[k] = a[k];
  if(isObj(b)) for(k in b) o[k] = (isObj(o[k]) && isObj(b[k])) ? merge(o[k], b[k]) : b[k];
  return o;
}
function esc(s){
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ================= 数据 ================= */
var DEFAULTS = {
  site: {
    brand: '可可叔叔的小屋', brandEn: "KEKE'S HOUSE",
    eyebrow: "KEKE'S HOUSE / 可可叔叔的小屋",
    digits: '可可小屋',
    lead: '放点歌，放点游戏，也放一点日常。',
    sub: '没有登录，没有加载条。门开着，进来随便翻。',
    primary: {label: '逛逛小屋', href: '#library'},
    secondary: {label: '打开云盘', href: '#vault'},
    vault: {eyebrow: "KEKE'S CLOUD / 可可叔叔的云盘", title: '可可叔叔的云盘', sub: '游戏包、图包和素材，都在里面。', button: '打开云盘', href: 'https://keke-drive.kekecloud4ad9.workers.dev/'},
    library: {eyebrow: 'GAME LIBRARY / SELECT', title: '游戏库', sub: '一格一个，点开就能玩。'},
    notes: {eyebrow: 'NOTES / 两条就够', title: '怎么玩', items: []},
    footNote: ''
  },
  music: [],
  games: []
};
/* 老版本后台会把内容存进 localStorage，那份旧存档会盖掉 data.js / 线上内容，
   现在后台只走服务，这里清掉它，保证首页永远以 data.js 或线上数据为准 */
try{ localStorage.removeItem(STORE_KEY); }catch(_){}
var DATA = merge(DEFAULTS, window.SITE_DATA || {});
var site = DATA.site;

var statusEl = $('status'), statusEl2 = $('status2'), toastEl = $('toast'), toastTimer = 0;
function setStatus(msg){ if(statusEl) statusEl.textContent = msg; }
function toast(msg, ms){
  toastEl.textContent = msg;
  toastEl.setAttribute('data-on', '1');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.removeAttribute('data-on'); }, ms || 2400);
}

/* ================= 音效 ================= */
var AC = null, SOUND = true;
function beep(freq, dur, type, vol){
  if(!SOUND) return;
  try{
    if(!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if(AC.state === 'suspended') AC.resume();
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, AC.currentTime);
    g.gain.setValueAtTime(vol || 0.05, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + dur + 0.02);
  }catch(_){}
}
$('soundBtn').addEventListener('click', function(){
  SOUND = !SOUND;
  this.setAttribute('data-on', SOUND ? '1' : '0');
  this.setAttribute('aria-pressed', SOUND ? 'true' : 'false');
  this.textContent = SOUND ? '音效 ON' : '音效 OFF';
  if(SOUND) beep(720, .07, 'square', .05);
});

/* ================= 文案 ================= */
function setLink(el, label, href, klass){
  el.textContent = label || '';
  el.href = href || '#';
  if(/^https?:/i.test(href || '')){
    el.target = '_blank'; el.rel = 'noopener';
  } else { el.removeAttribute('target'); }
  if(klass) el.className = klass;
}
function renderText(){
  doc.title = site.brand || '可可叔叔的小屋';
  $('brandTxt').textContent = site.brand || '可可叔叔的小屋';
  $('heroEyebrow').textContent = site.eyebrow || '';
  $('heroLead').textContent = site.lead || '';
  $('heroSub').textContent = site.sub || '';
  setLink($('heroBtn1'), (site.primary || {}).label || '逛逛小屋', (site.primary || {}).href || '#library', 'btn btn--primary');
  setLink($('heroBtn2'), (site.secondary || {}).label || '打开云盘', (site.secondary || {}).href || '#vault', 'btn btn--ghost');

  var vault = site.vault || {};
  $('vaultEyebrow').textContent = vault.eyebrow || '';
  $('vaultTitle').textContent = vault.title || '';
  $('vaultSub').textContent = vault.sub || '';
  setLink($('vaultGo'), (vault.button || '打开云盘') + ' ↗', vault.href || '#', 'btn btn--primary');

  var lib = site.library || {};
  $('libEyebrow').textContent = lib.eyebrow || '';
  $('libTitle').textContent = lib.title || '游戏库';
  $('libSub').textContent = lib.sub || '';

  var notes = site.notes || {};
  $('notesEyebrow').textContent = notes.eyebrow || '';
  $('notesTitle').textContent = notes.title || '怎么玩';
  if(site.footNote) statusEl2.textContent = site.footNote;

  $('footLeft').textContent = (site.brand || '可可叔叔的小屋') + '  /  本地站点  /  无外部依赖';
  $('footMusic').textContent = (DATA.music || []).length;
  $('footGames').textContent = (DATA.games || []).length;

  /* 字块 */
  var chars = String(site.digits || '可可小屋').slice(0, 4).split('');
  var host = $('digits');
  host.innerHTML = '';
  host.classList.toggle('four', chars.length >= 4);
  host.setAttribute('aria-label', site.brand || '可可小屋');
  chars.forEach(function(ch, i){
    var el = doc.createElement('span');
    el.className = 'digit';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', '可拖动的「' + ch + '」字贴纸');
    el.textContent = ch;
    host.appendChild(el);
  });

  /* meta */
  var meta = $('heroMeta');
  meta.innerHTML = '';
  [
    {n: (DATA.music || []).length, t: '首歌', c: 'dot--red'},
    {n: (DATA.games || []).length, t: '个游戏', c: 'dot--green'},
    {n: 1, t: '个云盘', c: 'dot--blue'}
  ].forEach(function(m){
    var s = doc.createElement('span');
    s.innerHTML = '<i class="dot ' + m.c + '"></i>' + String(m.n).padStart(2, '0') + ' ' + m.t;
    meta.appendChild(s);
  });
}

/* ================= 播放器 ================= */
var tracks = [];
var audio = new Audio();
audio.preload = 'none';
audio.volume = 0.85;
var ti = 0, playing = false;
var playerEl = $('player');
function paintPlayer(){
  var t = tracks[ti];
  $('pTitle').textContent = t ? (t.title || '未命名曲目') : '还没有歌';
  $('pArtist').textContent = t ? (t.artist || ('歌单 ' + (ti + 1) + ' / ' + tracks.length)) : '去后台加一首';
  if(audio.muted && !audio.paused) $('pArtist').textContent = '静音播放中 · 点一下开声音';
  $('pPlay').textContent = playing ? 'Ⅱ' : '▶';
  $('pPlay').setAttribute('aria-label', playing ? '暂停' : '播放');
  playerEl.classList.toggle('playing', playing);
  playerEl.classList.toggle('empty', !(t && t.url));
  paintList();
}
function paintProgress(){
  var d = audio.duration, pct = (d && isFinite(d)) ? clamp(audio.currentTime / d * 100, 0, 100) : 0;
  $('pFill').style.width = pct.toFixed(1) + '%';
  $('pBar').setAttribute('aria-valuenow', Math.round(pct));
}

/* ---------- 歌单目录（五行窗口，滚轮滑） ---------- */
var listBox = $('pList'), listRows = $('pListRows'), listCount = $('pListCount');
function buildList(){
  listRows.innerHTML = '';
  tracks.forEach(function(t, i){
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'p-row';
    b.setAttribute('role', 'option');
    b.setAttribute('data-i', String(i));
    b.innerHTML =
      '<span class="p-row-num">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<span class="p-row-txt"><b></b><i></i></span>' +
      '<span class="p-row-eq" aria-hidden="true"><s></s><s></s><s></s></span>';
    b.querySelector('b').textContent = t.title || '未命名曲目';
    b.querySelector('i').textContent = (t.artist || ('歌单 ' + (i + 1) + ' / ' + tracks.length)) + (t.url ? '' : ' · 无音频');
    if(!t.url) b.classList.add('no-audio');
    listRows.appendChild(b);
  });
  if(tracks.length && tracks.length < 5){
    for(var k = tracks.length; k < 5; k++){
      var slot = doc.createElement('div');
      slot.className = 'p-row p-row--empty';
      slot.setAttribute('aria-hidden', 'true');
      slot.innerHTML =
        '<span class="p-row-num">' + String(k + 1).padStart(2, '0') + '</span>' +
        '<span class="p-row-txt"><b>空位</b><i>去后台加一首</i></span>';
      listRows.appendChild(slot);
    }
  }
  listCount.textContent = String(tracks.length).padStart(2, '0') + ' 首';
  listBox.classList.toggle('is-empty', !tracks.length);
  paintList();
  listBox.classList.toggle('has-more', listRows.scrollHeight > listRows.clientHeight + 1);
}
function paintList(){
  var rows = listRows.children;
  for(var i = 0; i < rows.length; i++){
    var on = i === ti;
    rows[i].classList.toggle('on', on);
    rows[i].classList.toggle('live', on && playing);
    rows[i].setAttribute('aria-selected', on ? 'true' : 'false');
  }
  var cur = rows[ti];
  if(!cur) return;
  var top = cur.offsetTop, h = cur.offsetHeight, vh = listRows.clientHeight;
  if(top < listRows.scrollTop) listRows.scrollTop = top;
  else if(top + h > listRows.scrollTop + vh) listRows.scrollTop = top + h - vh;
}
listRows.addEventListener('click', function(e){
  var row = e.target && e.target.closest ? e.target.closest('.p-row') : null;
  if(!row) return;
  var i = parseInt(row.getAttribute('data-i'), 10);
  if(isNaN(i)) return;
  unmuteUi();
  if(i === ti) togglePlay();
  else playTrack(i, true);
});
/* 竖向滚轮照常滑；触控板的横向滚轮也映射成上下 */
listRows.addEventListener('wheel', function(e){
  if(Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  if(listRows.scrollHeight <= listRows.clientHeight) return;
  listRows.scrollTop += e.deltaX;
  e.preventDefault();
}, {passive:false});

function playTrack(i, autoplay){
  if(!tracks.length){ toast('歌单还是空的，去后台加一首'); return; }
  ti = (i + tracks.length) % tracks.length;
  var t = tracks[ti];
  if(!t.url){
    audio.pause(); audio.removeAttribute('src'); audio.load();
    playing = false; paintPlayer(); paintProgress();
    toast('「' + (t.title || '这首歌') + '」还没填音频链接');
    return;
  }
  audio.src = t.url;
  audio.load();
  paintPlayer();
  if(autoplay !== false){
    audio.play().then(function(){ playing = true; paintPlayer(); }, function(){
      playing = false; paintPlayer(); toast('浏览器拦了一下，再点一次播放');
    });
  }
}
function togglePlay(){
  if(!tracks.length){ toast('歌单还是空的，去后台加一首'); return; }
  if(!audio.src){ playTrack(ti, true); return; }
  if(audio.paused){
    audio.play().then(function(){ playing = true; paintPlayer(); }, function(){ toast('播放失败，检查一下音频链接'); });
  } else {
    audio.pause();
  }
}
/* 进入就放；被浏览器拦了就先静音放，点一下开声音 */
var soundHintEl = $('soundHint');
function hideHint(){ if(soundHintEl) soundHintEl.hidden = true; }
function unmuteUi(){ audio.muted = false; hideHint(); paintPlayer(); }
function userSound(){
  unmuteUi();
  if(audio.paused && tracks.length && tracks[0].url){
    audio.play().then(function(){ playing = true; paintPlayer(); }, function(){});
  }
}
var unlockArmed = false, hintTimer = 0;
function armUnlock(){
  if(soundHintEl){
    soundHintEl.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(hideHint, 8000);
  }
  if(unlockArmed) return;
  unlockArmed = true;
  var fired = false;
  function go(e){
    if(fired) return;
    if(e && e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Tab')) return;
    if(e && e.target && e.target.closest && e.target.closest('#player')) return;
    if(e && e.target === soundHintEl) return;
    fired = true;
    doc.removeEventListener('pointerdown', go, true);
    doc.removeEventListener('keydown', go, true);
    userSound();
  }
  doc.addEventListener('pointerdown', go, true);
  doc.addEventListener('keydown', go, true);
  window.addEventListener('scroll', function(){
    if(window.scrollY > 160) hideHint();
  }, {passive:true});
}
function startAutoplay(){
  if(!tracks.length || !tracks[0].url) return;
  if(!audio.src){ audio.src = tracks[0].url; audio.load(); }
  audio.muted = false;
  var p = audio.play();
  setTimeout(function(){
    if(audio.paused){
      audio.muted = true;
      var q2 = audio.play();
      if(q2 && q2.then) q2.then(function(){ playing = true; paintPlayer(); }, function(){ paintPlayer(); });
      paintPlayer();
      armUnlock();
    }
  }, 900);
  if(!p || !p.then) return;
  p.then(function(){ playing = true; paintPlayer(); }, function(){
    audio.muted = true;
    var q = audio.play();
    if(q && q.then){
      q.then(function(){ playing = true; paintPlayer(); armUnlock(); }, function(){ playing = false; paintPlayer(); armUnlock(); });
    } else armUnlock();
  });
}

$('pPlay').addEventListener('click', function(){
  if(audio.muted && !audio.paused){ unmuteUi(); return; }
  unmuteUi();
  togglePlay();
});
$('pPrev').addEventListener('click', function(){ unmuteUi(); playTrack(ti - 1, true); });
$('pNext').addEventListener('click', function(){ unmuteUi(); playTrack(ti + 1, true); });
if(soundHintEl) soundHintEl.addEventListener('click', userSound);
$('pBar').addEventListener('click', function(e){
  var d = audio.duration;
  if(!d || !isFinite(d)) return;
  var r = this.getBoundingClientRect();
  audio.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * d;
  paintProgress();
});
$('pBar').addEventListener('keydown', function(e){
  var d = audio.duration;
  if(!d || !isFinite(d)) return;
  if(e.key === 'ArrowRight'){ audio.currentTime = clamp(audio.currentTime + 5, 0, d); e.preventDefault(); }
  if(e.key === 'ArrowLeft'){ audio.currentTime = clamp(audio.currentTime - 5, 0, d); e.preventDefault(); }
});
audio.addEventListener('play', function(){ playing = true; paintPlayer(); });
audio.addEventListener('pause', function(){ playing = false; paintPlayer(); });
audio.addEventListener('ended', function(){ playTrack(ti + 1, true); });
/* 切走 / 最小化就暂停，回来接着放 */
var autoPaused = false;
function pauseForBlur(){
  if(!audio.paused){ autoPaused = true; audio.pause(); }
}
function resumeFromBlur(){
  if(autoPaused && audio.src){ autoPaused = false; audio.play().catch(function(){}); }
}
doc.addEventListener('visibilitychange', function(){
  if(doc.hidden) pauseForBlur(); else resumeFromBlur();
});
window.addEventListener('blur', pauseForBlur);
window.addEventListener('focus', resumeFromBlur);
audio.addEventListener('timeupdate', paintProgress);
audio.addEventListener('loadedmetadata', paintProgress);
audio.addEventListener('error', function(){
  if(!audio.src) return;
  playing = false; paintPlayer();
  toast('这首歌加载不出来，换个链接试试');
});
function loadTracks(){
  tracks = (DATA.music || []).filter(function(t){ return t && (t.title || t.url); });
  ti = 0;
  playing = false;
  try{ audio.pause(); audio.removeAttribute('src'); audio.load(); }catch(_){}
  paintPlayer();
  paintProgress();
  buildList();
}
paintPlayer();

/* ================= 背景物理形状 ================= */
var cv = $('bg'), ctx = cv.getContext('2d');
var W = 0, H = 0, DPR = 1, shapes = [];
var keep = {x0:0, y0:0, x1:0, y1:0};
var REDUCED = false;

function tracePath(kind, h){
  if(kind === 'circle'){ ctx.arc(0, 0, h, 0, 6.2832); return; }
  if(kind === 'triangle'){
    ctx.moveTo(0, -h); ctx.lineTo(h * 0.95, h * 0.7); ctx.lineTo(-h * 0.95, h * 0.7); ctx.closePath(); return;
  }
  ctx.rect(-h, -h, h * 2, h * 2);
}
function paintShape(s, ox, oy, fill){
  var sc = s.pop > 0.01 ? 1 + 0.45 * s.pop * Math.cos(s.popPhase) : 1;
  ctx.save();
  ctx.translate(s.x + ox, s.y + oy);
  ctx.rotate(s.rot);
  ctx.beginPath();
  tracePath(s.kind, s.size * sc / 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}
function draw(){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for(var i = 0; i < shapes.length; i++){
    paintShape(shapes[i], 4, 4, INK);
    paintShape(shapes[i], 0, 0, shapes[i].color);
  }
}
function inKeep(x, y, pad){
  return x > keep.x0 - pad && x < keep.x1 + pad && y > keep.y0 - pad && y < keep.y1 + pad;
}
function randSpot(){
  for(var i = 0; i < 60; i++){
    var x = rand(0, W), y = rand(0, H);
    if(!inKeep(x, y, 30)) return {x:x, y:y};
  }
  return {x:rand(0, W), y:rand(0, Math.max(20, keep.y0 - 30))};
}
function makeShape(x, y, o){
  o = o || {};
  return {
    x:(typeof o.x === 'number') ? o.x : x,
    y:(typeof o.y === 'number') ? o.y : y,
    size:o.size || rand(30, 64),
    kind:o.kind || pick(KINDS),
    color:o.color || pick(PAL),
    rot:rand(0, 6.2832),
    vrot:rand(-0.006, 0.006),
    dx:rand(-0.3, 0.3),
    dy:rand(-0.3, 0.3),
    vx:o.vx || 0, vy:o.vy || 0,
    pop:o.pop || 0, popPhase:o.popPhase || 0
  };
}
function seed(n){
  for(var i = 0; i < n; i++){
    var p = randSpot();
    shapes.push(makeShape(p.x, p.y));
  }
}
function burstShapes(x, y, n, instant){
  for(var i = 0; i < n; i++){
    var a = Math.random() * 6.2832, sp = rand(5, 14);
    var o = {vx:Math.cos(a) * sp, vy:Math.sin(a) * sp, size:rand(22, 50), pop:1, popPhase:rand(0, 6.2832)};
    if(REDUCED || instant){
      var d = rand(60, 220);
      o.x = x + Math.cos(a) * d; o.y = y + Math.sin(a) * d;
      o.vx = Math.cos(a) * 1.5; o.vy = Math.sin(a) * 1.5; o.pop = 0.6;
    }
    shapes.push(makeShape(x, y, o));
  }
  while(shapes.length > 90) shapes.shift();
}
function step(){
  for(var i = 0; i < shapes.length; i++){
    var s = shapes[i];
    s.vx *= 0.94; s.vy *= 0.94;
    s.vx = clamp(s.vx, -16, 16); s.vy = clamp(s.vy, -16, 16);
    s.x += s.dx + s.vx; s.y += s.dy + s.vy;
    s.rot += s.vrot + (s.vx + s.vy) * 0.0012;
    if(s.pop > 0.01){ s.pop *= 0.93; s.popPhase += 0.45; } else { s.pop = 0; }
    var m = s.size * 0.62;
    if(s.x > keep.x0 - m && s.x < keep.x1 + m && s.y > keep.y0 - m && s.y < keep.y1 + m){
      var dl = s.x - (keep.x0 - m), dr = (keep.x1 + m) - s.x;
      var dt = s.y - (keep.y0 - m), db = (keep.y1 + m) - s.y;
      var mn = Math.min(dl, dr, dt, db);
      if(mn === dl) s.vx -= 0.32;
      else if(mn === dr) s.vx += 0.32;
      else if(mn === dt) s.vy -= 0.32;
      else s.vy += 0.32;
    }
    if(s.x < -90) s.x = W + 90; else if(s.x > W + 90) s.x = -90;
    if(s.y < -90) s.y = H + 90; else if(s.y > H + 90) s.y = -90;
  }
}
function eject(s){
  var m = s.size * 0.62;
  if(s.x > keep.x0 - m && s.x < keep.x1 + m && s.y > keep.y0 - m && s.y < keep.y1 + m){
    var dl = s.x - (keep.x0 - m), dr = (keep.x1 + m) - s.x;
    var dt = s.y - (keep.y0 - m), db = (keep.y1 + m) - s.y;
    var mn = Math.min(dl, dr, dt, db);
    if(mn === dl) s.x = keep.x0 - m - 2;
    else if(mn === dr) s.x = keep.x1 + m + 2;
    else if(mn === dt) s.y = keep.y0 - m - 2;
    else s.y = keep.y1 + m + 2;
  }
}
function pushShapes(px, py, mx, my){
  var R = 150;
  for(var i = 0; i < shapes.length; i++){
    var s = shapes[i];
    var ddx = s.x - px, ddy = s.y - py, d2 = ddx * ddx + ddy * ddy;
    if(d2 < R * R){
      var d = Math.sqrt(d2) || 1, f = 1 - d / R;
      s.vx += mx * 0.45 * f + (ddx / d) * 0.6 * f;
      s.vy += my * 0.45 * f + (ddy / d) * 0.6 * f;
    }
  }
}
function nudgeStatic(px, py, mx, my){
  var R = 150, moved = false;
  for(var i = 0; i < shapes.length; i++){
    var s = shapes[i];
    var ddx = s.x - px, ddy = s.y - py, d2 = ddx * ddx + ddy * ddy;
    if(d2 < R * R){
      var d = Math.sqrt(d2) || 1, f = 1 - d / R;
      s.x += mx * 0.6 * f + (ddx / d) * 4 * f;
      s.y += my * 0.6 * f + (ddy / d) * 4 * f;
      moved = true;
    }
  }
  if(moved) draw();
}
var ptr = {x:-999, y:-999, has:false};
window.addEventListener('pointermove', function(e){
  var mx = e.clientX - ptr.x, my = e.clientY - ptr.y;
  if(!ptr.has){ mx = 0; my = 0; ptr.has = true; }
  ptr.x = e.clientX; ptr.y = e.clientY;
  if(REDUCED) nudgeStatic(e.clientX, e.clientY, mx, my);
  else pushShapes(e.clientX, e.clientY, mx, my);
}, {passive:true});
cv.addEventListener('pointerdown', function(e){
  if(e.button > 0 || GAME.open) return;
  var n = 8 + ((Math.random() * 4) | 0);
  burstShapes(e.clientX, e.clientY, n);
  setStatus('炸出 ' + n + ' 个形状 / 场上共 ' + shapes.length + ' 个');
  beep(180 + Math.random() * 80, .06, 'square', .03);
});

/* ================= 贴纸 / 标题字拖拽 ================= */
function starPts(cx, cy, R, r, n){
  var p = [];
  for(var i = 0; i < n * 2; i++){
    var a = i / (n * 2) * 6.2832 - 1.5708, rad = (i % 2 === 0) ? R : r;
    p.push((cx + Math.cos(a) * rad).toFixed(1) + ',' + (cy + Math.sin(a) * rad).toFixed(1));
  }
  return p.join(' ');
}
function plusPts(cx, cy, arm, th){
  var h = th / 2, a = arm;
  var pts = [[cx - h, cy - a], [cx + h, cy - a], [cx + h, cy - h], [cx + a, cy - h], [cx + a, cy + h],
             [cx + h, cy + h], [cx + h, cy + a], [cx - h, cy + a], [cx - h, cy + h], [cx - a, cy + h],
             [cx - a, cy - h], [cx - h, cy - h]];
  return pts.map(function(q){ return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
}
function stickerSVG(kind){
  var sh = 'fill="' + INK + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"';
  var c = 'style="fill:var(--c)" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"';
  if(kind === 'square'){
    return '<rect x="16" y="16" width="30" height="30" ' + sh + '/><rect x="13" y="13" width="30" height="30" ' + c + '/>';
  }
  if(kind === 'circle'){
    return '<circle cx="31" cy="31" r="15" ' + sh + '/><circle cx="28" cy="28" r="15" ' + c + '/>';
  }
  if(kind === 'triangle'){
    return '<polygon points="31,14 48,46 14,46" ' + sh + '/><polygon points="28,11 45,43 11,43" ' + c + '/>';
  }
  if(kind === 'star'){
    return '<polygon points="' + starPts(31, 32, 17, 7, 5) + '" ' + sh + '/><polygon points="' + starPts(28, 29, 17, 7, 5) + '" ' + c + '/>';
  }
  if(kind === 'house'){
    return '<g transform="translate(3 3)" fill="' + INK + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round">' +
             '<path d="M31 7 55 28 7 28Z"/><rect x="12" y="28" width="38" height="25"/></g>' +
           '<path d="M31 7 55 28 7 28Z" style="fill:var(--c)" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
           '<rect x="12" y="28" width="38" height="25" fill="#ffffff" stroke="' + INK + '" stroke-width="3"/>' +
           '<rect x="25" y="38" width="10" height="15" fill="' + INK + '"/>';
  }
  if(kind === 'cross'){
    return '<g transform="rotate(45 31 31)"><polygon points="' + plusPts(31, 31, 15, 9) + '" ' + sh + '/></g>' +
           '<g transform="rotate(45 28 28)"><polygon points="' + plusPts(28, 28, 15, 9) + '" ' + c + '/></g>';
  }
  var d = 'M10 30 q6 -13 12 0 t12 0 t12 0';
  return '<path d="' + d + '" transform="translate(3 3)" fill="none" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/>' +
         '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="11" stroke-linecap="round"/>' +
         '<path d="' + d + '" fill="none" style="stroke:var(--c)" stroke-width="5" stroke-linecap="round"/>';
}
var STICKERS = [
  {kind:'square', c:'#e63946', cls:'s1'},
  {kind:'circle', c:'#4ea8de', cls:'s2'},
  {kind:'triangle', c:'#2ecc71', cls:'s3'},
  {kind:'star', c:'#f1c40f', cls:'s4'},
  {kind:'house', c:'#e63946', cls:'s5'}
];
var hero = $('hero');
STICKERS.forEach(function(def){
  var el = doc.createElement('button');
  el.type = 'button';
  el.className = 'sticker ' + def.cls;
  el.setAttribute('aria-label', '可拖动的形状贴纸');
  el.style.setProperty('--c', def.c);
  el.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true">' + stickerSVG(def.kind) + '</svg>';
  hero.appendChild(el);
  dragElastic(el, 1);
});

function dragElastic(el, max){
  var pid = null, sx = 0, sy = 0, moved = false;
  el.addEventListener('pointerdown', function(e){
    if(e.button > 0) return;
    pid = e.pointerId;
    try{ el.setPointerCapture(pid); }catch(_){}
    sx = e.clientX; sy = e.clientY; moved = false;
    el.classList.add('dragging');
    e.preventDefault();
  });
  el.addEventListener('pointermove', function(e){
    if(pid === null || e.pointerId !== pid) return;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if(!moved && Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if(!moved) return;
    var lim = 150 * (max || 1);
    dx = clamp(dx, -lim, lim); dy = clamp(dy, -lim, lim);
    el.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) rotate(' + (dx * 0.08).toFixed(2) + 'deg)';
  });
  function end(e){
    if(pid === null || e.pointerId !== pid) return;
    try{ el.releasePointerCapture(pid); }catch(_){}
    pid = null;
    el.classList.remove('dragging');
    el.style.transform = '';
    if(moved) setStatus('贴纸松手 / 自己弹回原位');
  }
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function bindDigits(){
  $all('.digit').forEach(function(el){
    dragElastic(el, 0.9);
    el.addEventListener('click', function(){ beep(520 + Math.random() * 160, .05, 'square', .03); });
  });
}

/* ================= 爆炸框 ================= */
function buildBurst(){
  var dEl = $('digits'), midEl = $('heroMid'), btn = $('burst'), svg = $('burstSvg');
  if(!dEl || !midEl || !btn || !svg) return;
  var r = dEl.getBoundingClientRect(), m = midEl.getBoundingClientRect();
  if(!r.width){ return; }
  var rx = Math.max(r.width * 0.7, 140), ry = Math.max(r.height * 0.82, 86);
  var w = rx * 2, h = ry * 2, n = 16, pts = [], pts2 = [];
  svg.setAttribute('viewBox', '0 0 ' + w.toFixed(0) + ' ' + h.toFixed(0));
  /* 让标题这一块至少占满爆炸框的高度，手机上的副标题就不会被盖住 */
  midEl.style.minHeight = Math.ceil(h) + 'px';
  btn.style.width = w.toFixed(0) + 'px';
  btn.style.height = h.toFixed(0) + 'px';
  btn.style.left = (r.left - m.left + r.width / 2).toFixed(1) + 'px';
  btn.style.top = (r.top - m.top + r.height / 2).toFixed(1) + 'px';
  for(var i = 0; i < n * 2; i++){
    var a = i / (n * 2) * 6.2832 - 1.5708;
    var k = (i % 2 === 0) ? ((i % 4 === 0) ? 1 : 0.9) : ((i % 4 === 1) ? 0.62 : 0.68);
    var px = w / 2 + Math.cos(a) * rx * k, py = h / 2 + Math.sin(a) * ry * k;
    pts.push(px.toFixed(1) + ',' + py.toFixed(1));
    pts2.push((px + 7).toFixed(1) + ',' + (py + 7).toFixed(1));
  }
  $('burstMain').setAttribute('points', pts.join(' '));
  $('burstShadow').setAttribute('points', pts2.join(' '));
}
var bBig = false, bRot = 0;
$('burst').addEventListener('click', function(){
  bBig = !bBig; bRot += 22.5;
  this.style.setProperty('--bs', bBig ? '1.2' : '1');
  this.style.setProperty('--br', bRot + 'deg');
  setStatus(bBig ? '爆炸框放大 / 再点一次缩小' : '爆炸框缩小 / 再点一次放大');
  beep(bBig ? 620 : 420, .08, 'triangle', .035);
});

/* ================= 封面图形 ================= */
function shadowEl(tag, attrs, dx, dy){
  var s = '<' + tag;
  for(var k in attrs) s += ' ' + k + '="' + attrs[k] + '"';
  return s + ' transform="translate(' + dx + ' ' + dy + ')"/>';
}
function artSquare(x, y, size, fill){
  return shadowEl('rect', {x:x, y:y, width:size, height:size, fill:INK, stroke:INK, 'stroke-width':4, 'stroke-linejoin':'round'}, 5, 5) +
         '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>';
}
function artCircle(cx, cy, r, fill){
  return '<circle cx="' + (cx + 4) + '" cy="' + (cy + 4) + '" r="' + r + '" fill="' + INK + '" stroke="' + INK + '" stroke-width="4"/>' +
         '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="4"/>';
}
var ART = {
  whack: artSquare(8, 12, 30, '#e63946') + artCircle(64, 30, 16, '#4ea8de') +
         '<polygon points="56,54 86,86 26,86" fill="' + INK + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" transform="translate(4 4)"/>' +
         '<polygon points="56,54 86,86 26,86" fill="#2ecc71" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>',
  color: artCircle(38, 40, 21, '#e63946') + artCircle(62, 58, 21, '#4ea8de'),
  memory: artSquare(10, 10, 30, '#e63946') + artSquare(52, 10, 30, '#4ea8de') +
          artSquare(10, 52, 30, '#2ecc71') + artSquare(52, 52, 30, '#f1c40f'),
  stack: '<rect x="18" y="20" width="58" height="17" fill="#4ea8de" stroke="' + INK + '" stroke-width="4"/>' +
         '<rect x="22" y="40" width="58" height="17" fill="#2ecc71" stroke="' + INK + '" stroke-width="4"/>' +
         '<rect x="26" y="60" width="58" height="17" fill="#f1c40f" stroke="' + INK + '" stroke-width="4"/>' +
         '<rect x="14" y="16" width="58" height="17" fill="' + INK + '" opacity=".22"/>',
  word: '<rect x="12" y="30" width="20" height="38" fill="#4ea8de" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="38" y="22" width="20" height="46" fill="#e63946" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="64" y="34" width="20" height="34" fill="#f1c40f" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M16 40h12M16 50h8M42 32h12M42 42h9M42 52h12M68 44h12M68 54h8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>',
  pixel: '<polygon points="22,20 76,48 22,76" fill="#f1c40f" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
         artSquare(8, 58, 18, '#e63946') + artSquare(36, 8, 14, '#4ea8de'),
  sound: '<path d="M10 48 q9 -22 18 0 t18 0 t18 0 t18 0" fill="none" stroke="' + INK + '" stroke-width="9" stroke-linecap="round" transform="translate(4 4)"/>' +
         '<path d="M10 48 q9 -22 18 0 t18 0 t18 0 t18 0" fill="none" stroke="#2ecc71" stroke-width="7" stroke-linecap="round"/>',
  dice: artSquare(14, 14, 60, '#f1c40f') +
        '<circle cx="34" cy="34" r="6" fill="' + INK + '"/><circle cx="56" cy="34" r="6" fill="' + INK + '"/><circle cx="45" cy="57" r="6" fill="' + INK + '"/>',
  house: '<polygon points="48,14 84,46 12,46" fill="' + INK + '" transform="translate(4 4)"/>' +
         '<rect x="20" y="46" width="56" height="36" fill="' + INK + '" transform="translate(4 4)"/>' +
         '<polygon points="48,14 84,46 12,46" fill="#e63946" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
         '<rect x="20" y="46" width="56" height="36" fill="#ffffff" stroke="' + INK + '" stroke-width="4"/>' +
         '<rect x="41" y="58" width="14" height="24" fill="' + INK + '"/>' +
         '<circle cx="70" cy="34" r="6" fill="#f1c40f" stroke="' + INK + '" stroke-width="3"/>'
};

/* ================= 游戏卡片 ================= */
var grid = $('grid');
var cards = [];
function isLive(g){ return !!(g && (g.live === true || g.live === 'true' || g.live === 1 || g.live === '1')); }
function renderGames(){
  grid.innerHTML = '';
  cards = [];
  var list = DATA.games || [];
  list.forEach(function(g, i){
    var live = isLive(g);
    var external = !!(live && g.link && !(g.builtin && window.HOUSE_GAMES && window.HOUSE_GAMES.has(g.builtin)));
    var card = doc.createElement(external ? 'a' : 'article');
    card.className = 'card';
    if(external){
      card.href = g.link;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    }else{
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
    }
    card.setAttribute('data-k', g.kind || '其它');
    card.setAttribute('data-mode', g.mode === '联机' ? '联机' : '单机');
    card.setAttribute('data-live', live ? '1' : '0');
    card.setAttribute('aria-label', (g.title || '游戏') + (live ? '，可以玩' : '，还在制作'));
    card.style.setProperty('--c', g.color || '#4ea8de');

    var coverInner = '<span class="no">' + String(i + 1).padStart(2, '0') + '</span>' +
      (live ? '<span class="tag tag--live">可玩</span>' : '<span class="tag">在画</span>');
    if(g.cover){
      coverInner += '<img class="cover-img" alt="" src="' + esc(g.cover) + '">';
    } else {
      coverInner += '<span class="plate"><svg viewBox="0 0 96 96" aria-hidden="true">' + (ART[g.art] || ART.house) + '</svg></span>';
    }
    var cover = doc.createElement('div');
    cover.className = 'cover' + (g.cover ? ' has-img' : '');
    cover.innerHTML = coverInner;

    var body = doc.createElement('div');
    body.className = 'card-body';
    body.innerHTML =
      '<div class="card-top"><h3>' + esc(g.title || '未命名') + '</h3><span class="en">' + esc(g.sub || '') + '</span></div>' +
      '<p>' + esc(g.desc || '') + '</p>' +
      '<div class="card-foot"><span class="meta">' + esc(g.meta || g.kind || '') + '</span>' +
      (live ? (external ? '<span class="mini">▶ 开始</span>' : '<button class="mini" type="button">▶ 开始</button>')
            : '<button class="mini mini--soon" type="button" disabled>敬请期待</button>') +
      '</div>';

    card.appendChild(cover);
    card.appendChild(body);
    if(!external){
      card.addEventListener('click', function(e){
        if(e.target.closest('.mini--soon')) return;
        launchGame(g, card);
      });
      card.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); launchGame(g, card); }
      });
    }
    grid.appendChild(card);
    cards.push(card);
  });

  var addCard = doc.createElement('article');
  addCard.className = 'card card--add';
  addCard.tabIndex = 0;
  addCard.setAttribute('role', 'button');
  addCard.setAttribute('aria-label', '下一格还空着');
  addCard.innerHTML =
    '<div class="card-body add-body">' +
      '<span class="add-plus" aria-hidden="true">+</span>' +
      '<h3>下一格还空着</h3>' +
      '<p>想玩什么，跟可可叔叔说一声。凑够一格就画上去。</p>' +
    '</div>';
  addCard.addEventListener('click', function(){
    toast('想玩什么？先在 01 号格打一局');
    setStatus('空白格 / 待补一个游戏');
    beep(500, .07, 'triangle', .03);
  });
  grid.appendChild(addCard);
  cards.push(addCard);

  emptyCard = doc.createElement('article');
  emptyCard.className = 'card card--add grid-empty';
  emptyCard.hidden = true;
  emptyCard.innerHTML =
    '<div class="card-body add-body">' +
      '<span class="add-plus" aria-hidden="true">…</span>' +
      '<h3>这一栏还空着</h3>' +
      '<p>等一个联机游戏搬进来。</p>' +
    '</div>';
  grid.appendChild(emptyCard);

  $('libCount').textContent = '共 ' + list.length + ' 个游戏';
  buildFilter();
  applyFilter('all', '全部');
}

var emptyCard = null;

function buildFilter(){
  var box = $('filter');
  box.innerHTML = '';
  var list = DATA.games || [];
  var netCount = list.filter(function(g){ return g.mode === '联机'; }).length;
  var soloCount = list.filter(function(g){ return g.mode !== '联机'; }).length;
  var defs = [
    {f:'all', label:'全部 ' + list.length},
    {f:'net', label:'联机 ' + netCount},
    {f:'solo', label:'单机 ' + soloCount}
  ];
  defs.forEach(function(d, i){
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('data-f', d.f);
    b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.textContent = d.label;
    b.addEventListener('click', function(){
      $all('#filter .chip').forEach(function(c){ c.setAttribute('aria-pressed', String(c === b)); });
      applyFilter(d.f, d.label);
    });
    box.appendChild(b);
  });
}
function applyFilter(f, label){
  var shown = 0;
  cards.forEach(function(card){
    var mode = card.getAttribute('data-mode');
    var on = (f === 'all') || (f === 'net' ? mode === '联机' : mode === '单机');
    card.hidden = !on;
    if(on && mode) shown++;
  });
  if(emptyCard){
    emptyCard.hidden = shown !== 0;
    var h = emptyCard.querySelector('h3');
    var p = emptyCard.querySelector('p');
    if(h) h.textContent = f === 'net' ? '联机格还空着' : '这一栏还空着';
    if(p) p.textContent = f === 'net' ? '等一个能一起玩的游戏搬进来。' : '等下一格画好。';
  }
  $('libCount').textContent = '共 ' + (DATA.games || []).length + ' 个游戏 · 显示 ' + shown + ' 格';
  setStatus('筛选：' + label + ' / 显示 ' + shown + ' 格');
}

function launchGame(g, card){
  if(!isLive(g)){
    card.classList.add('shake');
    setTimeout(function(){ card.classList.remove('shake'); }, 900);
    var lines = ['这一格还在画，线稿没上色。', '画师去吃饭了，桌子空着。', '分镜排好了，动画还没动。'];
    toast('「' + (g.title || '这个游戏') + '」' + pick(lines));
    setStatus('「' + (g.title || '') + '」尚未开放');
    beep(300, .1, 'triangle', .03);
    return;
  }
  if(g.builtin === 'whack' || g.id === 'whack'){ openWhack(); return; }
  var key = g.builtin || g.id;
  if(window.HOUSE_GAMES && window.HOUSE_GAMES.has(key)){
    window.HOUSE_GAMES.open(key, {beep: beep, setStatus: setStatus});
    return;
  }
  if(g.link){
    window.open(g.link, '_blank', 'noopener');
    setStatus('正在打开「' + (g.title || '') + '」');
    return;
  }
  toast('「' + (g.title || '这个游戏') + '」还没接上链接，去后台填一个');
}

/* ================= 说明卡 ================= */
function renderNotes(){
  var box = $('notesGrid');
  box.innerHTML = '';
  var items = ((site.notes || {}).items || []).slice(0, 2);
  items.forEach(function(it){
    var card = doc.createElement('article');
    card.className = 'card card--note';
    card.innerHTML = '<div class="card-body"><h3>' + esc(it.title || '') + '</h3><p>' + esc(it.text || '') + '</p></div>';
    box.appendChild(card);
  });
}

/* ================= 打地鼠 ================= */
var GAME = {open:false, running:false, score:0, combo:0, best:0, left:30, total:30, spawn:0, last:0, raf:0, holes:[]};
try{ GAME.best = parseInt(localStorage.getItem('keke-whack-best') || '0', 10) || 0; }catch(_){ GAME.best = 0; }
$('gBest').textContent = GAME.best;

var board = $('gBoard');
for(var i = 0; i < 9; i++){
  var hole = doc.createElement('button');
  hole.type = 'button';
  hole.className = 'hole';
  hole.setAttribute('aria-label', '第 ' + (i + 1) + ' 格');
  hole.innerHTML = '<span class="mole"></span>';
  board.appendChild(hole);
  GAME.holes.push(hole);
}

function moleSVG(kind){
  var sh = 'fill="' + INK + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"';
  var c = 'style="fill:var(--c)" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"';
  if(kind === 'square'){
    return '<svg viewBox="9 9 42 42"><rect x="17" y="17" width="29" height="29" ' + sh + '/><rect x="14" y="14" width="29" height="29" ' + c + '/></svg>';
  }
  if(kind === 'circle'){
    return '<svg viewBox="9 9 42 42"><circle cx="31" cy="31" r="14" ' + sh + '/><circle cx="28" cy="28" r="14" ' + c + '/></svg>';
  }
  if(kind === 'bomb'){
    return '<svg viewBox="9 9 42 42"><g transform="rotate(45 30 30)">' +
      '<rect x="27" y="8" width="9" height="44" rx="2" fill="' + INK + '" transform="translate(3 3)"/>' +
      '<rect x="8" y="27" width="44" height="9" rx="2" fill="' + INK + '" transform="translate(3 3)"/>' +
      '<rect x="27" y="8" width="9" height="44" rx="2" fill="#1a1a2e"/>' +
      '<rect x="8" y="27" width="44" height="9" rx="2" fill="#1a1a2e"/></g></svg>';
  }
  return '<svg viewBox="9 9 42 42"><polygon points="31,13 48,46 14,46" ' + sh + '/><polygon points="28,10 45,43 11,43" ' + c + '/></svg>';
}

function updateHud(){
  $('gScore').textContent = GAME.score;
  $('gCombo').textContent = '×' + (GAME.combo || 1);
  $('gCombo').style.color = GAME.combo >= 4 ? 'var(--red)' : '';
  $('gBest').textContent = GAME.best;
  var s = $('gScore');
  s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
}

function clearHoles(){
  GAME.holes.forEach(function(h){
    h.classList.remove('on', 'hit', 'shake');
    h.removeAttribute('data-bomb');
    h.innerHTML = '<span class="mole"></span>';
    clearTimeout(h._t);
  });
}

function showMole(){
  if(!GAME.running) return;
  var free = GAME.holes.filter(function(h){ return !h.classList.contains('on'); });
  if(!free.length) return;
  var h = pick(free);
  var bomb = Math.random() < 0.22;
  var kind = bomb ? 'bomb' : pick(['square', 'circle', 'triangle']);
  var color = bomb ? INK : pick(PAL);
  var mole = h.firstChild;
  mole.style.setProperty('--c', color);
  mole.innerHTML = moleSVG(kind);
  h.setAttribute('data-bomb', bomb ? '1' : '0');
  h.classList.add('on');
  var life = Math.max(480, 1050 - (GAME.total - GAME.left) * 14);
  clearTimeout(h._t);
  h._t = setTimeout(function(){ h.classList.remove('on'); }, life);
}

function sparks(h, color){
  for(var i = 0; i < 6; i++){
    var s = doc.createElement('span');
    s.className = 'spark';
    var a = Math.random() * 6.2832, d = rand(26, 58);
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(1) + 'px');
    if(color) s.style.background = color;
    h.appendChild(s);
    (function(node){ setTimeout(function(){ node.remove(); }, 460); })(s);
  }
}

GAME.holes.forEach(function(h){
  h.addEventListener('click', function(){
    if(!GAME.running) return;
    if(!h.classList.contains('on')){
      GAME.combo = 0;
      h.classList.add('shake');
      setTimeout(function(){ h.classList.remove('shake'); }, 280);
      updateHud();
      return;
    }
    var bomb = h.getAttribute('data-bomb') === '1';
    var color = h.firstChild.style.getPropertyValue('--c') || 'var(--yellow)';
    clearTimeout(h._t);
    h.classList.remove('on');
    h.classList.add('hit');
    var node = h;
    setTimeout(function(){ node.classList.remove('hit'); }, 200);
    if(bomb){
      GAME.left = Math.max(0, GAME.left - 2);
      GAME.combo = 0;
      sparks(h, '#1a1a2e');
      beep(110, .2, 'sawtooth', .07);
    }else{
      GAME.combo = Math.min(9, GAME.combo + 1);
      GAME.score += 10 * GAME.combo;
      sparks(h, color);
      beep(480 + GAME.combo * 45, .06, 'square', .05);
    }
    updateHud();
    $('gState').textContent = '连击 ' + GAME.combo + ' / 剩 ' + Math.ceil(GAME.left) + ' 秒';
  });
});

function startWhack(){
  clearHoles();
  GAME.score = 0; GAME.combo = 0; GAME.left = GAME.total; GAME.spawn = 0; GAME.last = 0;
  GAME.running = true;
  $('gResult').hidden = true;
  $('gTime').style.width = '100%';
  $('gTime').classList.remove('low');
  $('gState').textContent = '开始';
  updateHud();
  cancelAnimationFrame(GAME.raf);
  GAME.raf = requestAnimationFrame(loop);
}
function loop(ts){
  if(!GAME.running) return;
  if(!GAME.last) GAME.last = ts;
  var dt = Math.min(0.05, (ts - GAME.last) / 1000);
  GAME.last = ts;
  GAME.left -= dt;
  if(GAME.left <= 0){ GAME.left = 0; endWhack(); return; }
  var pct = GAME.left / GAME.total * 100;
  $('gTime').style.width = pct.toFixed(1) + '%';
  $('gTime').classList.toggle('low', GAME.left < 8);
  GAME.spawn -= dt * 1000;
  if(GAME.spawn <= 0){
    showMole();
    GAME.spawn = Math.max(330, 760 - (GAME.total - GAME.left) * 13);
  }
  GAME.raf = requestAnimationFrame(loop);
}
function endWhack(){
  GAME.running = false;
  cancelAnimationFrame(GAME.raf);
  clearHoles();
  $('gTime').style.width = '0%';
  if(GAME.score > GAME.best){
    GAME.best = GAME.score;
    try{ localStorage.setItem('keke-whack-best', String(GAME.best)); }catch(_){}
  }
  $('gFinal').textContent = GAME.score;
  $('gBestLine').textContent = '最高分 ' + GAME.best + (GAME.score >= GAME.best && GAME.score > 0 ? ' · 新纪录' : '');
  $('gVerdict').textContent = GAME.score >= 260 ? '手很快。' : GAME.score >= 140 ? '还不错，再来一局？' : '再来一局？';
  $('gResult').hidden = false;
  $('gBest').textContent = GAME.best;
  $('gState').textContent = '本局结束';
  beep(520, .12, 'square', .05);
  setTimeout(function(){ beep(780, .16, 'square', .05); }, 130);
}
function openWhack(){
  GAME.open = true;
  $('overlay').hidden = false;
  doc.body.style.overflow = 'hidden';
  startWhack();
  setTimeout(function(){ $('gQuit').focus(); }, 30);
}
function closeWhack(){
  GAME.open = false; GAME.running = false;
  cancelAnimationFrame(GAME.raf);
  clearHoles();
  $('overlay').hidden = true;
  doc.body.style.overflow = '';
  setStatus('回到小屋 / 形状还在飘');
}
window.PUNI = {open:openWhack, close:closeWhack, start:startWhack, spawn:showMole, end:endWhack};

$('gQuit').addEventListener('click', closeWhack);
$('gBack').addEventListener('click', closeWhack);
$('gAgain').addEventListener('click', startWhack);
$('overlay').addEventListener('click', function(e){ if(e.target === this) closeWhack(); });

window.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && GAME.open){ closeWhack(); return; }
  var t = e.target;
  if(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey && !GAME.open &&
     !(window.HOUSE_GAMES && window.HOUSE_GAMES.isOpen())) shuffle();
});

function shuffle(){
  shapes.forEach(function(s){
    s.color = pick(PAL); s.kind = pick(KINDS); s.size = rand(26, 64);
    s.rot = rand(0, 6.2832); s.vrot = rand(-0.006, 0.006);
    var p = randSpot(); s.x = p.x; s.y = p.y;
    s.vx = rand(-5, 5); s.vy = rand(-5, 5);
    s.pop = 1; s.popPhase = rand(0, 6.2832);
  });
  $all('.sticker').forEach(function(el){ el.style.setProperty('--c', pick(PAL)); });
  setStatus('已重新随机 / 形状 ' + shapes.length + ' 个 / 贴纸换色');
  beep(660, .06, 'square', .035);
}

/* ================= 尺寸 / 循环 ================= */
function measure(){
  var r = $('heroCore').getBoundingClientRect();
  keep = {x0:r.left, y0:r.top, x1:r.right, y1:r.bottom};
  buildBurst();
}
function resize(){
  W = window.innerWidth; H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  measure();
  shapes.forEach(eject);
  draw();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', function(){ setTimeout(resize, 120); });
/* 手机首屏：字体/视口尺寸晚一点才定，量早了爆炸框会算大，这里补量几次 */
if(doc.fonts && doc.fonts.ready){ doc.fonts.ready.then(function(){ measure(); }); }
window.addEventListener('load', function(){ measure(); });
setTimeout(measure, 350);
setTimeout(measure, 1200);

var raf = 0;
function tick(){
  raf = 0;
  if(!REDUCED) step();
  draw();
  if(!raf && !REDUCED) raf = requestAnimationFrame(tick);
}
function start(){ if(!raf && !REDUCED) raf = requestAnimationFrame(tick); }

var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
function setMotion(m){
  REDUCED = m;
  if(m){
    if(raf){ cancelAnimationFrame(raf); raf = 0; }
    draw();
  } else start();
}
if(mq.addEventListener) mq.addEventListener('change', function(e){ setMotion(e.matches); });
setMotion(mq.matches);

/* ================= 启动 ================= */
/* 手机本地部署（Termux 的 127.0.0.1 / localhost）不连 Worker：
   内容直接用仓库里的 data.js，首屏不等待、不会因为域名被墙而报错 */
var LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname) || /\.trycloudflare\.com$/.test(location.hostname) || /\.kekepart\.top$/.test(location.hostname);
var API = LOCAL_HOST ? '' : (window.HOUSE_API || '').replace(/\/$/, '');

function renderAll(){
  site = DATA.site || site;
  renderText();
  renderGames();
  renderNotes();
  bindDigits();
}

function loadRemote(){
  if(!API) return Promise.resolve(false);
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = setTimeout(function(){ if(ctrl) ctrl.abort(); }, 2500);
  return fetch(API + '/api/site', {cache:'no-store', signal: ctrl ? ctrl.signal : undefined})
    .then(function(r){ return r.json(); })
    .then(function(j){
      clearTimeout(timer);
      if(j && j.ok && j.data){
        var next = merge(DEFAULTS, j.data);
        DATA = next;
        return true;
      }
      return false;
    })
    .catch(function(){ clearTimeout(timer); return false; });
}

renderAll();
resize();
seed(26);
shapes.forEach(eject);
draw();
start();
loadTracks();
$('shapeCount').textContent = shapes.length;
setStatus('形状 ' + shapes.length + ' 个 / 拨一下鼠标 / 点空白处炸开');

loadRemote().then(function(applied){
  if(!applied) return;
  renderAll();
  loadTracks();
  resize();
  if(!userMoved) settleScroll();
  setStatus('已从线上读取最新内容');
});

/* ---------- 进场定位：默认永远是标题那一屏 ---------- */
var booting = true, userMoved = false;
var bootHash = location.hash || '';
try{ if('scrollRestoration' in history) history.scrollRestoration = 'manual'; }catch(_){}
doc.documentElement.classList.add('booting');

function jumpTo(y){ window.scrollTo(0, Math.max(0, Math.round(y))); }
function cleanHash(){
  if(!location.hash) return;
  try{ history.replaceState(null, '', location.pathname + location.search); }catch(_){}
}
function settleScroll(){
  var hash = bootHash;
  if(hash === '#play'){ setTimeout(openWhack, 80); jumpTo(0); return; }
  if(hash.length > 1){
    var el = doc.getElementById(hash.slice(1));
    if(el){
      if(hash === '#vault'){
        jumpTo(el.getBoundingClientRect().top + window.scrollY + el.offsetHeight / 2 - window.innerHeight / 2);
      }else{
        jumpTo(el.getBoundingClientRect().top + window.scrollY - 98);
      }
      return;
    }
  }
  jumpTo(0);
}
['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function(t){
  window.addEventListener(t, function(){ userMoved = true; }, {passive: true, once: true});
});
settleScroll();
cleanHash();
window.addEventListener('load', function(){
  if(!userMoved) settleScroll();
  cleanHash();
  setTimeout(function(){ booting = false; doc.documentElement.classList.remove('booting'); }, 140);
});
setTimeout(function(){ booting = false; doc.documentElement.classList.remove('booting'); }, 1200);

/* 站内锚点：平滑滚动，但不把 #xxx 留在地址栏，下次进来还是标题 */
function scrollToEl(el, center){
  if(!el) return;
  var top = center
    ? el.getBoundingClientRect().top + window.scrollY + el.offsetHeight / 2 - window.innerHeight / 2
    : el.getBoundingClientRect().top + window.scrollY - 98;
  window.scrollTo({top: Math.max(0, top), behavior: 'smooth'});
}
$all('a[href^="#"]').forEach(function(a){
  var href = a.getAttribute('href') || '';
  if(href.length < 2) return;
  a.addEventListener('click', function(e){
    if(href === '#top'){
      e.preventDefault();
      window.scrollTo({top: 0, behavior: 'smooth'});
      cleanHash();
      return;
    }
    var el = doc.getElementById(href.slice(1));
    if(!el) return;
    e.preventDefault();
    scrollToEl(el, href === '#vault');
    cleanHash();
  });
});

/* 后台改了内容，另一个标签页里立刻刷新 */
window.addEventListener('storage', function(e){
  if(e.key === STORE_KEY) location.reload();
});

/* 只有 https（GitHub Pages）才注册离线缓存，本地 file:// 不管 */
if('serviceWorker' in navigator && location.protocol === 'https:' && !LOCAL_HOST){
  navigator.serviceWorker.register('sw.js?v=14').catch(function(){});
}
})();
