/* =========================================================
   可可叔叔的小屋 · 后台
   服务：Cloudflare Worker + KV（api.js 里的 HOUSE_API）
   - 密码登录，token 存本机
   - 改动自动保存到服务
   - 音乐 / 图片直接上传到服务
   ========================================================= */
(function(){
'use strict';

var doc = document;
var API = (window.HOUSE_API || '').replace(/\/$/, '');
var TOKEN_KEY = 'keke-api-token';
var KEY = 'keke-house-data-v2';
var $ = function(id){ return doc.getElementById(id); };
var $all = function(sel, root){ return [].slice.call((root || doc).querySelectorAll(sel)); };
function clone(o){ return JSON.parse(JSON.stringify(o == null ? null : o)); }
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
function getPath(o, p){
  var ks = p.split('.'), cur = o;
  for(var i = 0; i < ks.length; i++){ if(cur == null) return undefined; cur = cur[ks[i]]; }
  return cur;
}
function setPath(o, p, v){
  var ks = p.split('.'), cur = o;
  for(var i = 0; i < ks.length - 1; i++){
    var k = ks[i];
    if(cur[k] == null) cur[k] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    cur = cur[k];
  }
  cur[ks[ks.length - 1]] = v;
}
function stamp(){
  var d = new Date();
  return d.toLocaleTimeString('zh-CN', {hour12: false}).slice(0, 5);
}

/* ================= token ================= */
function getToken(){ try{ return localStorage.getItem(TOKEN_KEY) || ''; }catch(_){ return ''; } }
function setToken(t){ try{ localStorage.setItem(TOKEN_KEY, t); }catch(_){} }
function clearToken(){ try{ localStorage.removeItem(TOKEN_KEY); }catch(_){} }

/* ================= 状态 ================= */
var DEFAULTS = clone(window.SITE_DATA || {site:{}, music:[], games:[]});
var ORIGINAL = clone(DEFAULTS);
var saved = null;
try{ saved = JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(_){}
var state = merge(clone(ORIGINAL), saved || {});
ensureState();

function ensureState(){
  state.site = state.site || {};
  state.site.primary = state.site.primary || {label:'', href:''};
  state.site.secondary = state.site.secondary || {label:'', href:''};
  state.site.vault = state.site.vault || {};
  state.site.library = state.site.library || {};
  state.site.notes = state.site.notes || {items:[]};
  if(!Array.isArray(state.site.notes.items)) state.site.notes.items = [];
  while(state.site.notes.items.length < 2) state.site.notes.items.push({title:'', text:''});
  while(state.site.notes.items.length > 2) state.site.notes.items.pop();
  if(!Array.isArray(state.music)) state.music = [];
  if(!Array.isArray(state.games)) state.games = [];
  state.music = state.music.map(function(m){ return isObj(m) ? m : {title:'', artist:'', url:'', cover:''}; });
  state.games = state.games.map(function(g){
    if(!isObj(g)) g = {};
    if(g.mode !== '联机' && g.mode !== '单机') g.mode = '单机';
    return g;
  });
}

/* ================= 提示 ================= */
var toastEl = $('toast'), toastTimer = 0;
function toast(msg, ms){
  toastEl.textContent = msg;
  toastEl.setAttribute('data-on', '1');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.removeAttribute('data-on'); }, ms || 2400);
}
function setStateLabel(text, mode){
  var el = $('saveState');
  if(!el) return;
  el.textContent = text;
  el.setAttribute('data-dirty', mode === 'dirty' ? '1' : '0');
  el.setAttribute('data-err', mode === 'err' ? '1' : '0');
}
function setPublish(msg, isErr){
  var el = $('publishState');
  if(!el) return;
  el.textContent = msg;
  if(isErr) el.setAttribute('data-err', '1'); else el.removeAttribute('data-err');
}

/* ================= 服务接口 ================= */
async function apiLogin(password){
  var r = await fetch(API + '/api/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({password: password})
  });
  var j = await r.json().catch(function(){ return {}; });
  if(!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
  setToken(j.token);
  return j.token;
}
async function apiCheck(){
  var token = getToken();
  if(!token) return false;
  try{
    var r = await fetch(API + '/api/check', {headers: {Authorization: 'Bearer ' + token}});
    var j = await r.json().catch(function(){ return {}; });
    return !!(r.ok && j.ok);
  }catch(_){ return false; }
}
async function apiSave(silent){
  var token = getToken();
  if(!token){ setStateLabel('未登录', 'err'); if(!silent) toast('先登录'); return false; }
  try{
    var r = await fetch(API + '/api/save', {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
      body: JSON.stringify(state)
    });
    var j = await r.json().catch(function(){ return {}; });
    if(r.status === 401){ clearToken(); location.reload(); return false; }
    if(!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
    if(j.sync === 'queued'){
      setStateLabel('已保存到手机 · 停手 15 秒后同步仓库', 'ok');
      setPublish('线上（本机）已更新 · 稍后同步 GitHub');
      if(!silent) toast('已保存，稍后自动同步仓库');
    }else if(j.sync && j.sync !== 'ok'){
      setStateLabel('已存到小屋 · 仓库同步失败：' + j.sync.replace(/^failed: /, ''), 'err');
      setPublish('线上（本机）已更新，GitHub 没同步上 · ' + stamp(), true);
      if(!silent) toast('已存到本机，但推 GitHub 失败', 4000);
    }else{
      setStateLabel('已保存并同步到 GitHub · ' + stamp(), 'ok');
      setPublish('线上内容已更新（含仓库） · ' + stamp());
      if(!silent) toast('已保存，GitHub 也更新了');
    }
    return true;
  }catch(err){
    setStateLabel('保存失败：' + err.message, 'err');
    if(!silent) toast('保存失败：' + err.message, 4000);
    return false;
  }
}
async function apiUpload(file, name){
  var token = getToken();
  if(!token) throw new Error('先登录');
  var r = await fetch(API + '/api/upload?name=' + encodeURIComponent(name), {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': file.type || 'application/octet-stream'},
    body: file
  });
  if(r.status === 401){ clearToken(); location.reload(); throw new Error('登录过期'); }
  var j = await r.json().catch(function(){ return {}; });
  if(!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
  return API + j.url;
}
async function apiPull(){
  var r = await fetch(API + '/api/site', {cache: 'no-store'});
  var j = await r.json();
  if(!j || !j.ok) throw new Error('服务没有返回内容');
  return j.data;
}
async function syncFromServer(silent){
  try{
    var data = await apiPull();
    if(!data) return false;
    state = merge(clone(ORIGINAL), data);
    ensureState();
    hydrate();
    renderMusic();
    renderGames();
    var jv = $('jsonView');
    if(jv) jv.value = JSON.stringify(state, null, 2);
    setPublish('已读取线上内容 · ' + stamp());
    return true;
  }catch(err){
    if(!silent) toast('读取失败：' + err.message, 4000);
    setPublish('读取失败：' + err.message, true);
    return false;
  }
}
async function apiPassword(oldPw, newPw){
  var token = getToken();
  var r = await fetch(API + '/api/password', {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: JSON.stringify({old: oldPw, new: newPw})
  });
  var j = await r.json().catch(function(){ return {}; });
  if(!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
  return true;
}

/* ================= 密码门 ================= */
(function gate(){
  var box = $('gate'), form = $('gateForm'), input = $('gatePass'), err = $('gateErr');
  if(!box || !form || !input) return;
  var btn = form.querySelector('button[type="submit"]');
  function unlock(){
    doc.body.classList.remove('locked');
    box.hidden = true;
    setStateLabel('已登录', 'ok');
    syncFromServer(true);
  }
  function fail(msg){
    err.textContent = msg || '密码不对，再试一次。';
    err.hidden = false;
    var card = box.querySelector('.gate-card');
    if(card){ card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    input.select();
  }
  function showGate(msg){
    if(msg) fail(msg);
    setTimeout(function(){ try{ input.focus(); }catch(_){} }, 80);
  }
  if(getToken()){
    apiCheck().then(function(ok){
      if(ok) unlock();
      else { clearToken(); showGate(); }
    });
  } else showGate();
  form.addEventListener('submit', async function(e){
    e.preventDefault();
    err.hidden = true;
    var pw = input.value;
    if(!pw){ fail('请输入密码'); return; }
    btn.disabled = true; btn.textContent = '进入中…';
    try{
      await apiLogin(pw);
      unlock();
      toast('进来了');
    }catch(ex){
      fail(ex.message === 'Failed to fetch' ? '连不上小屋服务' : ex.message);
    }
    btn.disabled = false; btn.textContent = '进入后台';
  });
})();

/* ================= 本地草稿 ================= */
var saveTimer = 0;
function touch(){
  setStateLabel('改了，正在保存…', 'dirty');
  try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(_){}
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ apiSave(true); }, 1200);
  var jv = $('jsonView');
  if(jv) jv.value = JSON.stringify(state, null, 2);
}

/* ================= 表单 ================= */
function hydrate(scope){
  $all('[data-path]', scope).forEach(function(el){
    var v = getPath(state, el.getAttribute('data-path'));
    if(el.type === 'checkbox') el.checked = !!v;
    else if(el.tagName === 'SELECT') el.value = String(v == null ? '' : v);
    else el.value = (v == null ? '' : v);
  });
}

var tabs = $all('.tab'), panels = $all('.panel');
tabs.forEach(function(t){
  t.addEventListener('click', function(){
    tabs.forEach(function(x){ x.setAttribute('aria-selected', String(x === t)); });
    panels.forEach(function(p){ p.hidden = p.id !== 'panel-' + t.getAttribute('data-tab'); });
    if(t.getAttribute('data-tab') === 'data') $('jsonView').value = JSON.stringify(state, null, 2);
    window.scrollTo({top: 0, behavior: 'auto'});
  });
});

doc.addEventListener('input', function(e){
  var el = e.target, p = el.getAttribute && el.getAttribute('data-path');
  if(!p) return;
  var v = el.value;
  if(/\.live$/.test(p)) v = (v === 'true');
  setPath(state, p, v);
  if(/\.cover$/.test(p)) paintCover(p, v);
  if(/\.url$/.test(p)) paintAudio(p, v);
  if(p === 'site.brand') doc.title = (v || '小屋') + ' / 后台';
  touch();
});
doc.addEventListener('change', function(e){
  var el = e.target;
  if(el.matches && el.matches('[data-img]')){
    var i = parseInt(el.getAttribute('data-img'), 10);
    var f = el.files && el.files[0];
    if(f && state.games[i]) uploadCover(f, i);
    el.value = '';
  }
  if(el.matches && el.matches('[data-audio-upload]')){
    var j = parseInt(el.getAttribute('data-audio-upload'), 10);
    var a = el.files && el.files[0];
    if(a && state.music[j]) uploadAudio(a, j);
    el.value = '';
  }
});

function paintCover(path, src){
  var img = doc.querySelector('[data-preview="' + path + '"]');
  if(!img) return;
  if(src){ img.src = src; img.hidden = false; }
  else { img.removeAttribute('src'); img.hidden = true; }
}
function paintAudio(path, src){
  var au = doc.querySelector('audio[data-audio="' + path + '"]');
  if(au){ if(src) au.src = src; else au.removeAttribute('src'); }
}

function compressImage(file, cb){
  var fr = new FileReader();
  fr.onload = function(){
    var img = new Image();
    img.onload = function(){
      var max = 720, w = img.width, h = img.height;
      var sc = Math.min(1, max / Math.max(w, h));
      var c = doc.createElement('canvas');
      c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      var g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function(blob){ cb(blob); }, 'image/jpeg', 0.82);
    };
    img.onerror = function(){ toast('这张图读不出来，换一张'); };
    img.src = fr.result;
  };
  fr.onerror = function(){ toast('文件读取失败'); };
  fr.readAsDataURL(file);
}

async function uploadCover(file, i){
  try{
    setStateLabel('正在上传封面…', 'dirty');
    var blob = await new Promise(function(res){ compressImage(file, res); });
    if(!blob) throw new Error('图片处理失败');
    var url = await apiUpload(blob, 'images/' + Date.now() + '.jpg');
    state.games[i].cover = url;
    var field = doc.querySelector('[data-path="games.' + i + '.cover"]');
    if(field) field.value = url;
    paintCover('games.' + i + '.cover', url);
    touch();
    renderGames();
    toast('封面已上传 / 约 ' + Math.round(blob.size / 1024) + ' KB');
  }catch(err){
    toast('上传失败：' + err.message, 4000);
    setStateLabel('上传失败：' + err.message, 'err');
  }
}
async function uploadAudio(file, i){
  try{
    if(file.size > 25 * 1024 * 1024){ toast('音频超过 25MB'); return; }
    setStateLabel('正在上传音频…', 'dirty');
    var ext = (file.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
    var url = await apiUpload(file, 'music/' + Date.now() + '-track.' + ext);
    state.music[i].url = url;
    var field = doc.querySelector('[data-path="music.' + i + '.url"]');
    if(field) field.value = url;
    var au = doc.querySelector('audio[data-audio="music.' + i + '.url"]');
    if(au) au.src = url;
    touch();
    toast('音频已上传');
  }catch(err){
    toast('上传失败：' + err.message, 4000);
    setStateLabel('上传失败：' + err.message, 'err');
  }
}

/* ================= 字段 ================= */
var COLORS = ['#e63946', '#4ea8de', '#2ecc71', '#f1c40f', '#1a1a2e'];
function fieldHTML(label, path, value, opts){
  opts = opts || {};
  var attrs = 'data-path="' + path + '"';
  if(opts.placeholder) attrs += ' placeholder="' + esc(opts.placeholder) + '"';
  if(opts.maxlength) attrs += ' maxlength="' + opts.maxlength + '"';
  var control = opts.textarea
    ? '<textarea ' + attrs + '>' + esc(value) + '</textarea>'
    : '<input type="' + (opts.type || 'text') + '" ' + attrs + ' value="' + esc(value) + '">';
  return '<label class="field' + (opts.wide ? ' field--wide' : '') + '"><span>' + label + '</span>' + control + '</label>';
}
function selectHTML(label, path, value, options, wide){
  var s = '<label class="field' + (wide ? ' field--wide' : '') + '"><span>' + label + '</span><select data-path="' + path + '">';
  options.forEach(function(o){
    s += '<option value="' + esc(o[0]) + '"' + (String(value) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
  });
  return s + '</select></label>';
}
function swatchesHTML(path, value){
  var s = '<div class="field field--wide"><span>主题色</span><div class="swatches">';
  COLORS.forEach(function(c){
    s += '<button type="button" class="swatch" data-color="' + c + '" data-for="' + path + '" aria-pressed="' +
      (String(value).toLowerCase() === c ? 'true' : 'false') + '" style="background:' + c + '"></button>';
  });
  s += '<input type="color" data-path="' + path + '" value="' + esc(value || '#4ea8de') + '" style="width:56px;height:30px">';
  return s + '</div></div>';
}

/* ================= 音乐 ================= */
function renderMusic(){
  var box = $('musicList');
  if(!state.music.length){
    box.innerHTML = '<p class="hint">还没有歌，点上面的「+ 添加一首」。</p>';
    return;
  }
  box.innerHTML = state.music.map(function(m, i){
    var p = 'music.' + i + '.';
    return '<div class="item">' +
      '<div class="item-head"><b>曲目 ' + (i + 1) + ' / ' + esc(m.title || '未命名') + '</b>' +
        '<div class="item-tools">' +
          '<button class="tool" type="button" data-act="up" data-list="music" data-i="' + i + '">↑ 上移</button>' +
          '<button class="tool" type="button" data-act="down" data-list="music" data-i="' + i + '">↓ 下移</button>' +
          '<button class="tool tool--danger" type="button" data-act="del" data-list="music" data-i="' + i + '">删除</button>' +
        '</div></div>' +
      '<div class="fields">' +
        fieldHTML('标题', p + 'title', m.title, {placeholder: '歌名'}) +
        fieldHTML('副标题 / 歌手', p + 'artist', m.artist, {placeholder: '小屋歌单 · 01'}) +
        fieldHTML('音频链接', p + 'url', m.url, {wide: true, placeholder: '上传后自动填写，也可以贴直链'}) +
        fieldHTML('封面图（可空）', p + 'cover', m.cover, {wide: true, placeholder: 'https://…jpg'}) +
        '<div class="field field--wide"><span>试听</span><audio controls preload="none" data-audio="' + p + 'url" src="' + esc(m.url || '') + '"></audio></div>' +
        '<div class="field field--wide"><span>上传音频</span><div class="file-row"><input type="file" accept="audio/*" data-audio-upload="' + i + '"><span class="mini-note">直接存到小屋服务，≤25MB</span></div></div>' +
      '</div>' +
    '</div>';
  }).join('');
  hydrate(box);
}

/* ================= 游戏 ================= */
function renderGames(){
  var box = $('gameList');
  var artOpts = [['whack','打地鼠'],['color','双圆'],['memory','四格'],['stack','叠塔'],['word','字块'],['pixel','箭头'],['sound','波浪'],['dice','骰子'],['house','小屋']];
  box.innerHTML = state.games.map(function(g, i){
    var p = 'games.' + i + '.';
    return '<div class="item">' +
      '<div class="item-head"><b>' + String(i + 1).padStart(2, '0') + ' / ' + esc(g.title || '未命名') + '</b>' +
        '<div class="item-tools">' +
          '<button class="tool" type="button" data-act="up" data-list="games" data-i="' + i + '">↑ 上移</button>' +
          '<button class="tool" type="button" data-act="down" data-list="games" data-i="' + i + '">↓ 下移</button>' +
          '<button class="tool tool--danger" type="button" data-act="del" data-list="games" data-i="' + i + '">删除</button>' +
        '</div></div>' +
      '<div class="fields">' +
        fieldHTML('标题', p + 'title', g.title, {placeholder: '形状打地鼠'}) +
        fieldHTML('英文小标', p + 'sub', g.sub, {placeholder: 'SHAPE WHACK'}) +
        fieldHTML('描述', p + 'desc', g.desc, {wide: true, textarea: true, placeholder: '一句话介绍'}) +
        selectHTML('联机 / 单机', p + 'mode', g.mode || '单机', [['单机', '单机'], ['联机', '联机']]) +
        fieldHTML('卡片信息行', p + 'meta', g.meta, {placeholder: '反应 · 30 秒 · 单人'}) +
        selectHTML('状态', p + 'live', g.live ? 'true' : 'false', [['true', '可玩'], ['false', '在画']]) +
        fieldHTML('链接（留空用内置）', p + 'link', g.link, {placeholder: 'game/xxx.html 或 https://…'}) +
        selectHTML('内置封面图形', p + 'art', g.art || 'house', artOpts) +
        swatchesHTML(p + 'color', g.color || '#4ea8de') +
        fieldHTML('封面图链接（上传后自动填）', p + 'cover', g.cover, {wide: true, placeholder: 'https://… 或留空'}) +
        '<div class="field field--wide"><span>封面预览</span>' +
          '<div class="cover-preview"><img data-preview="' + p + 'cover" ' + (g.cover ? 'src="' + esc(g.cover) + '"' : 'hidden') + ' alt=""><span>未选封面时用左边内置图形</span></div>' +
        '</div>' +
        '<div class="field field--wide"><span>上传封面</span><div class="file-row"><input type="file" accept="image/*" data-img="' + i + '"><span class="mini-note">自动压到 720px 再传</span></div></div>' +
      '</div>' +
    '</div>';
  }).join('');
  if(!state.games.length) box.innerHTML = '<p class="hint">还没有游戏，点上面的「+ 添加一格」。</p>';
  hydrate(box);
}

/* 列表工具 */
doc.addEventListener('click', function(e){
  var b = e.target.closest ? e.target.closest('[data-act]') : null;
  if(b){
    var listName = b.getAttribute('data-list');
    var arr = state[listName];
    var i = parseInt(b.getAttribute('data-i'), 10);
    var act = b.getAttribute('data-act');
    if(!Array.isArray(arr) || isNaN(i) || !arr[i]) return;
    if(act === 'up' && i > 0){ var t = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = t; }
    if(act === 'down' && i < arr.length - 1){ var t2 = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = t2; }
    if(act === 'del'){
      if(!confirm('删掉「' + (arr[i].title || '这一项') + '」？')) return;
      arr.splice(i, 1);
    }
    listName === 'music' ? renderMusic() : renderGames();
    touch();
    return;
  }
  var sw = e.target.closest ? e.target.closest('.swatch') : null;
  if(sw){
    var path = sw.getAttribute('data-for');
    var color = sw.getAttribute('data-color');
    setPath(state, path, color);
    var wrap = sw.parentNode;
    $all('.swatch', wrap).forEach(function(s){ s.setAttribute('aria-pressed', String(s === sw)); });
    var field = wrap.querySelector('input[type="color"]');
    if(field) field.value = color;
    touch();
  }
});

$('btnAddMusic').addEventListener('click', function(){
  state.music.push({title: '新歌', artist: '', url: '', cover: ''});
  renderMusic();
  touch();
  toast('加了一首 / 填链接或上传音频');
});
$('btnAddGame').addEventListener('click', function(){
  state.games.push({id: 'game-' + Date.now(), title: '新游戏', sub: 'NEW GAME', desc: '', kind: '其它', mode: '单机', meta: '自定 · 单人', color: '#4ea8de', art: 'house', cover: '', link: '', live: false});
  renderGames();
  touch();
  toast('加了一格 / 填标题、封面和链接');
});

/* ================= 导入导出 / 重置 ================= */
function exportData(){
  var text = 'window.SITE_DATA = ' + JSON.stringify(state, null, 2) + ';\n';
  var blob = new Blob([text], {type: 'text/javascript;charset=utf-8'});
  var a = doc.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'data.js';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
  toast('已导出备份 data.js');
}
$('btnExport2').addEventListener('click', exportData);
$('btnSave').addEventListener('click', function(){
  if(!getToken()){ toast('先登录'); return; }
  clearTimeout(saveTimer);
  apiSave(false);
});

$('btnImport').addEventListener('click', function(){ $('importFile').click(); });
$('importFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var fr = new FileReader();
  fr.onload = function(){
    var txt = String(fr.result || '');
    var start = txt.indexOf('{'), end = txt.lastIndexOf('}');
    if(start < 0 || end < start){ toast('这个文件里没有配置'); return; }
    try{
      state = merge(clone(ORIGINAL), JSON.parse(txt.slice(start, end + 1)));
      ensureState();
      hydrate();
      renderMusic();
      renderGames();
      touch();
      toast('已导入');
    }catch(err){ toast('JSON 解析失败：' + err.message, 4000); }
  };
  fr.readAsText(f);
  this.value = '';
});

$('btnCopy').addEventListener('click', function(){
  var txt = JSON.stringify(state, null, 2);
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(function(){ toast('已复制'); }, function(){ toast('复制失败'); });
  } else toast('复制失败');
});

$('btnReset').addEventListener('click', function(){
  if(!confirm('恢复成默认内容并保存到线上？')) return;
  state = clone(ORIGINAL);
  ensureState();
  hydrate();
  renderMusic();
  renderGames();
  touch();
  toast('已恢复默认');
});
$('btnClear').addEventListener('click', function(){
  if(!confirm('清除这台设备的草稿？线上内容不受影响。')) return;
  try{ localStorage.removeItem(KEY); }catch(_){}
  location.reload();
});

$('btnPull').addEventListener('click', async function(){
  try{
    setPublish('正在读取线上…');
    var data = await apiPull();
    if(!data){ toast('线上还没有内容'); setPublish('线上还没有内容'); return; }
    state = merge(clone(ORIGINAL), data);
    ensureState();
    hydrate();
    renderMusic();
    renderGames();
    try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(_){}
    $('jsonView').value = JSON.stringify(state, null, 2);
    setPublish('已拉取线上最新 · ' + stamp());
    toast('已拉取线上最新');
  }catch(err){
    setPublish('拉取失败：' + err.message, true);
    toast('拉取失败：' + err.message, 4000);
  }
});

/* ================= 改密码 ================= */
$('btnLock').addEventListener('click', function(){
  clearToken();
  location.reload();
});

$('btnSetPass').addEventListener('click', async function(){
  var oldPw = $('oldPass').value;
  var a = $('newPass').value, b = $('newPass2').value;
  if(!oldPw){ toast('先填当前密码'); $('oldPass').focus(); return; }
  if(a.length < 4){ toast('新密码至少 4 位'); $('newPass').focus(); return; }
  if(a !== b){ toast('两次输入不一样'); $('newPass2').focus(); return; }
  try{
    await apiPassword(oldPw, a);
    $('oldPass').value = ''; $('newPass').value = ''; $('newPass2').value = '';
    toast('密码已改 / 所有设备生效');
  }catch(err){
    toast('改密码失败：' + err.message, 4000);
  }
});

/* ================= 启动 ================= */
hydrate();
renderMusic();
renderGames();
$('jsonView').value = JSON.stringify(state, null, 2);
doc.title = (state.site.brand || '小屋') + ' / 后台';
setPublish(getToken() ? '已登录小屋服务' : '还没登录');

if(getToken()){
  apiCheck().then(function(ok){
    if(!ok){ clearToken(); setPublish('登录已过期，重新登录', true); }
  });
}
})();
