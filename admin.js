/* =========================================================
   可可叔叔的小屋 · 后台脚本
   改内容 -> 存 localStorage -> 导出 data.js 发布
   ========================================================= */
(function(){
'use strict';

var doc = document;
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
  for(var i = 0; i < ks.length; i++){
    if(cur == null) return undefined;
    cur = cur[ks[i]];
  }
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

/* ================= 后台密码 ================= */
var PASS_STORE = 'keke-admin-hash';
var SESSION_KEY = 'keke-admin-ok';
function sha256(text){
  if(!(window.crypto && crypto.subtle)) return Promise.reject(new Error('no-crypto'));
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function(buf){
    return [].map.call(new Uint8Array(buf), function(b){ return ('0' + b.toString(16)).slice(-2); }).join('');
  });
}
(function gate(){
  var box = $('gate'), form = $('gateForm'), input = $('gatePass'), err = $('gateErr');
  if(!box || !form || !input) return;
  var saved = null;
  try{ saved = localStorage.getItem(PASS_STORE); }catch(_){}
  var target = saved || window.ADMIN_HASH || '';
  function unlock(){
    doc.body.classList.remove('locked');
    box.hidden = true;
  }
  try{
    if(sessionStorage.getItem(SESSION_KEY) === '1'){ unlock(); return; }
  }catch(_){}
  setTimeout(function(){ try{ input.focus(); }catch(_){} }, 80);
  form.addEventListener('submit', function(e){
    e.preventDefault();
    err.hidden = true;
    var pw = input.value;
    if(!pw){ fail(); return; }
    sha256(pw).then(function(h){
      if(target && h === target){
        try{ sessionStorage.setItem(SESSION_KEY, '1'); }catch(_){}
        unlock();
      } else fail();
    }, function(){
      err.textContent = '这个浏览器不支持密码校验，换 Chrome / Edge 试试';
      err.hidden = false;
    });
  });
  function fail(){
    err.hidden = false;
    var card = box.querySelector('.gate-card');
    if(card){
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
    }
    input.select();
  }
})();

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

/* ================= 保存 ================= */
var saveTimer = 0, dirtyFlag = false;
function setStateLabel(text, mode){
  var el = $('saveState');
  el.textContent = text;
  el.setAttribute('data-dirty', mode === 'dirty' ? '1' : '0');
  el.setAttribute('data-err', mode === 'err' ? '1' : '0');
}
function stamp(){
  var d = new Date();
  return d.toLocaleTimeString('zh-CN', {hour12: false}).slice(0, 5);
}
function saveNow(silent){
  try{
    localStorage.setItem(KEY, JSON.stringify(state));
    dirtyFlag = false;
    var hasTok = false;
    try{ hasTok = !!($('ghToken').value || '').trim(); }catch(_){}
    setStateLabel(hasTok ? '草稿已存 · 等自动发布' : '已保存到本机 · ' + stamp(), 'ok');
    $('jsonView').value = JSON.stringify(state, null, 2);
    if(!silent) toast('已保存到本机 / 刷新首页生效');
    return true;
  }catch(err){
    setStateLabel('存不下了 · ' + (err && err.name || 'QuotaExceeded'), 'err');
    toast('本地空间不够了：图片太大。压小一点，或改用图片网址', 4000);
    return false;
  }
}
function touch(){
  dirtyFlag = true;
  var hasTok = false;
  try{ hasTok = !!($('ghToken').value || '').trim(); }catch(_){}
  setStateLabel(hasTok ? '改了，自动发布中…' : '改了，先存在本机', 'dirty');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ saveNow(true); }, 450);
  schedulePublish();
}

/* ================= 表单填充 ================= */
function hydrate(scope){
  $all('[data-path]', scope).forEach(function(el){
    var v = getPath(state, el.getAttribute('data-path'));
    if(el.type === 'checkbox') el.checked = !!v;
    else if(el.tagName === 'SELECT') el.value = String(v == null ? '' : v);
    else el.value = (v == null ? '' : v);
  });
}

/* ================= tab ================= */
var tabs = $all('.tab'), panels = $all('.panel');
tabs.forEach(function(t){
  t.addEventListener('click', function(){
    tabs.forEach(function(x){ x.setAttribute('aria-selected', String(x === t)); });
    panels.forEach(function(p){ p.hidden = p.id !== 'panel-' + t.getAttribute('data-tab'); });
    if(t.getAttribute('data-tab') === 'data') $('jsonView').value = JSON.stringify(state, null, 2);
    window.scrollTo({top: 0, behavior: 'auto'});
  });
});

/* ================= 输入 ================= */
doc.addEventListener('input', function(e){
  var el = e.target, p = el.getAttribute && el.getAttribute('data-path');
  if(!p) return;
  var v = el.value;
  if(/\.live$/.test(p)) v = (v === 'true');
  setPath(state, p, v);
  if(/\.cover$/.test(p)) paintCover(p, v);
  if(/\.url$/.test(p)) paintAudio(p, v);
  if(p === 'site.brand'){ doc.title = (v || '小屋') + ' / 后台'; }
  touch();
});
doc.addEventListener('change', function(e){
  var el = e.target;
  if(el.matches && el.matches('[data-img]')){
    var i = parseInt(el.getAttribute('data-img'), 10);
    var f = el.files && el.files[0];
    if(!f || !state.games[i]) return;
    readImage(f, function(dataUrl){
      state.games[i].cover = dataUrl;
      var field = doc.querySelector('[data-path="games.' + i + '.cover"]');
      if(field) field.value = dataUrl;
      paintCover('games.' + i + '.cover', dataUrl);
      touch();
      renderGames();
      toast('封面已换 / 压到 720px，约 ' + Math.round(dataUrl.length / 1024) + ' KB');
    });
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

/* 图片压缩 */
function readImage(file, cb){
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
      cb(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = function(){ toast('这张图读不出来，换一张'); };
    img.src = fr.result;
  };
  fr.onerror = function(){ toast('文件读取失败'); };
  fr.readAsDataURL(file);
}

/* ================= 音乐列表 ================= */
var COLORS = ['#e63946', '#4ea8de', '#2ecc71', '#f1c40f', '#1a1a2e'];
function fieldHTML(label, path, value, opts){
  opts = opts || {};
  var tag = opts.textarea ? 'textarea' : 'input';
  var type = opts.type || 'text';
  var attrs = 'data-path="' + path + '"';
  if(opts.placeholder) attrs += ' placeholder="' + esc(opts.placeholder) + '"';
  if(opts.maxlength) attrs += ' maxlength="' + opts.maxlength + '"';
  var control = opts.textarea
    ? '<textarea ' + attrs + '>' + esc(value) + '</textarea>'
    : '<input type="' + type + '" ' + attrs + ' value="' + esc(value) + '">';
  return '<label class="field' + (opts.wide ? ' field--wide' : '') + '"><span>' + label + '</span>' + control + (opts.note ? '<small>' + opts.note + '</small>' : '') + '</label>';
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
        fieldHTML('音频链接', p + 'url', m.url, {wide: true, placeholder: 'music/song.mp3 或 https://…/song.mp3'}) +
        fieldHTML('封面图（可空）', p + 'cover', m.cover, {wide: true, placeholder: 'https://…jpg'}) +
        '<div class="field field--wide"><span>试听 / 上传</span><audio controls preload="none" data-audio="' + p + 'url" src="' + esc(m.url || '') + '"></audio></div>' +
        '<div class="field field--wide"><span>上传音频到 music/</span><div class="file-row"><input type="file" accept="audio/*" data-audio-upload="' + i + '"><span class="mini-note">需要先填 GitHub token，≤25MB</span></div></div>' +
      '</div>' +
    '</div>';
  }).join('');
  hydrate(box);
}

function renderGames(){
  var box = $('gameList');
  box.innerHTML = state.games.map(function(g, i){
    var p = 'games.' + i + '.';
    var artOpts = [['whack','打地鼠'],['color','双圆'],['memory','四格'],['stack','叠塔'],['word','字块'],['pixel','箭头'],['sound','波浪'],['dice','骰子'],['house','小屋']];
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
        fieldHTML('封面图网址（可空）', p + 'cover', g.cover, {wide: true, placeholder: 'https://…jpg 或留空'}) +
        '<div class="field field--wide"><span>封面预览</span>' +
          '<div class="cover-preview"><img data-preview="' + p + 'cover" ' + (g.cover ? 'src="' + esc(g.cover) + '"' : 'hidden') + ' alt=""><span>未选封面时用左边内置图形</span></div>' +
        '</div>' +
        '<div class="field field--wide"><span>选本地封面（自动压缩）</span><div class="file-row"><input type="file" accept="image/*" data-img="' + i + '"><span class="mini-note">压到 720px / JPEG</span></div></div>' +
      '</div>' +
    '</div>';
  }).join('');
  if(!state.games.length) box.innerHTML = '<p class="hint">还没有游戏，点上面的「+ 添加一格」。</p>';
  hydrate(box);
}

/* 列表工具：上移 / 下移 / 删除 */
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
  toast('加了一首 / 填上音频链接就能播');
});
$('btnAddGame').addEventListener('click', function(){
  state.games.push({id: 'game-' + Date.now(), title: '新游戏', sub: 'NEW GAME', desc: '', kind: '其它', mode: '单机', meta: '自定 · 单人', color: '#4ea8de', art: 'house', cover: '', link: '', live: false});
  renderGames();
  touch();
  toast('加了一格 / 填标题、封面和链接');
});

/* ================= 导入导出 ================= */
function exportData(){
  var text = 'window.SITE_DATA = ' + JSON.stringify(state, null, 2) + ';\n';
  try{
    var blob = new Blob([text], {type: 'text/javascript;charset=utf-8'});
    var a = doc.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'data.js';
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
    toast('已导出 data.js / 覆盖站点根目录里的同名文件');
  }catch(err){
    toast('导出失败：' + (err && err.message || err));
  }
}
var expBtn = $('btnExport');
if(expBtn) expBtn.addEventListener('click', exportData);
$('btnExport2').addEventListener('click', exportData);
$('btnSave').addEventListener('click', function(){
  if(!($('ghToken').value || '').trim()){
    setPublish('还没填 GitHub token', true);
    toast('先在「导入导出」填一次 token，之后就会自动发布');
    return;
  }
  clearTimeout(autoPubTimer);
  publish(false);
});

$('btnImport').addEventListener('click', function(){ $('importFile').click(); });
$('importFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var fr = new FileReader();
  fr.onload = function(){
    var txt = String(fr.result || '');
    var start = txt.indexOf('{'), end = txt.lastIndexOf('}');
    if(start < 0 || end < start){ toast('这个文件里没有找到配置对象'); return; }
    try{
      var obj = JSON.parse(txt.slice(start, end + 1));
      state = merge(clone(ORIGINAL), obj);
      ensureState();
      hydrate();
      renderMusic();
      renderGames();
      saveNow(true);
      toast('已导入 / 已存到本机');
    }catch(err){
      toast('JSON 解析失败：' + (err && err.message || err), 4000);
    }
  };
  fr.readAsText(f);
  this.value = '';
});

$('btnCopy').addEventListener('click', function(){
  var txt = JSON.stringify(state, null, 2);
  function done(){ toast('JSON 已复制'); }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done, fallback);
  } else fallback();
  function fallback(){
    $('jsonView').value = txt;
    $('jsonView').select();
    try{ doc.execCommand('copy'); done(); }catch(_){ toast('复制失败，手动选中吧'); }
  }
});

$('btnReset').addEventListener('click', function(){
  if(!confirm('恢复成 data.js 里的默认内容？当前的修改会丢掉。')) return;
  state = clone(ORIGINAL);
  ensureState();
  hydrate();
  renderMusic();
  renderGames();
  saveNow(true);
  toast('已恢复默认');
});
$('btnClear').addEventListener('click', function(){
  if(!confirm('清空这台电脑上的保存？页面会回到 data.js 默认内容。')) return;
  try{ localStorage.removeItem(KEY); }catch(_){}
  state = clone(ORIGINAL);
  ensureState();
  hydrate();
  renderMusic();
  renderGames();
  setStateLabel('已清空本机保存', 'ok');
  toast('本机保存已清空');
});

/* ================= 改密码 / 锁定 ================= */
$('btnSetPass').addEventListener('click', function(){
  var a = $('newPass').value, b = $('newPass2').value;
  if(a.length < 4){ toast('密码至少 4 位'); $('newPass').focus(); return; }
  if(a !== b){ toast('两次输入不一样'); $('newPass2').focus(); return; }
  sha256(a).then(function(h){
    try{ localStorage.setItem(PASS_STORE, h); }catch(_){}
    $('passHashOut').textContent = h;
    $('newPass').value = '';
    $('newPass2').value = '';
    toast('新密码已在本机生效 / 复制哈希替换 admin-pass.js 可永久');
  }, function(){ toast('这个浏览器算不了哈希，换 Chrome / Edge'); });
});
$('btnResetPass').addEventListener('click', function(){
  try{ localStorage.removeItem(PASS_STORE); }catch(_){}
  $('passHashOut').textContent = '—';
  toast('已恢复 admin-pass.js 里的密码');
});
$('btnLock').addEventListener('click', function(){
  try{ sessionStorage.removeItem(SESSION_KEY); }catch(_){}
  location.reload();
});

/* ================= 一键发布到 GitHub ================= */
var GH = {owner:'kkyw666', repo:'keke-house', branch:'main', path:'data.js', token:''};
var TOKEN_KEY = 'keke-gh-token', CFG_KEY = 'keke-gh-cfg';

function b64FromBytes(bytes){
  var bin = '', chunk = 0x8000;
  for(var i = 0; i < bytes.length; i += chunk){
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
function bytesFromB64(b64){
  var bin = atob(String(b64).replace(/[\r\n\s]/g, ''));
  var out = new Uint8Array(bin.length);
  for(var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64FromString(s){ return b64FromBytes(new TextEncoder().encode(s)); }
function stringFromB64(b64){ return new TextDecoder().decode(bytesFromB64(b64)); }
function fnv(bytes){
  var h = 0x811c9dc5;
  for(var i = 0; i < bytes.length; i++){ h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}
function setPublish(msg, isErr){
  var el = $('publishState');
  el.textContent = msg;
  if(isErr) el.setAttribute('data-err', '1'); else el.removeAttribute('data-err');
}
function readGhCfg(){
  GH.token = ($('ghToken').value || '').trim();
  var full = ($('ghRepo').value || 'kkyw666/keke-house').trim().replace(/^https?:\/\/github\.com\//, '');
  var parts = full.split('/');
  GH.owner = parts[0] || 'kkyw666';
  GH.repo = parts[1] || 'keke-house';
  GH.branch = ($('ghBranch').value || 'main').trim();
  GH.path = ($('ghPath').value || 'data.js').trim();
}
function loadGhCfg(){
  try{
    var t = localStorage.getItem(TOKEN_KEY);
    if(t) $('ghToken').value = t;
    var c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if(c){
      if(c.repo) $('ghRepo').value = c.repo;
      if(c.branch) $('ghBranch').value = c.branch;
      if(c.path) $('ghPath').value = c.path;
    }
    var last = localStorage.getItem('keke-last-publish');
    if(last) setPublish('上次发布：' + last);
  }catch(_){}
  readGhCfg();
}
function saveGhCfg(){
  try{
    if($('ghRemember').checked) localStorage.setItem(TOKEN_KEY, GH.token);
    else localStorage.removeItem(TOKEN_KEY);
    localStorage.setItem(CFG_KEY, JSON.stringify({repo:GH.owner + '/' + GH.repo, branch:GH.branch, path:GH.path}));
  }catch(_){}
}
function ghHeaders(){
  return {Authorization:'Bearer ' + GH.token, Accept:'application/vnd.github+json', 'Content-Type':'application/json'};
}
function contentUrl(p){
  var path = p.split('/').map(encodeURIComponent).join('/');
  return 'https://api.github.com/repos/' + GH.owner + '/' + GH.repo + '/contents/' + path;
}
async function ghErr(r){
  var t = '';
  try{ var j = await r.json(); t = j.message || ''; }catch(_){}
  if(r.status === 401) return 'token 无效或过期';
  if(r.status === 403) return 'token 没权限（Contents 需要 Read and write）' + (t ? ' · ' + t : '');
  if(r.status === 404) return '仓库 / 分支 / 路径不对';
  if(r.status === 409) return '文件被别处改过，先「拉取线上最新」再发';
  if(r.status === 422) return '提交被拒（文件名或内容不合法）';
  return 'GitHub 返回 ' + r.status + (t ? ' · ' + t : '');
}
async function ghGetFile(p){
  var r = await fetch(contentUrl(p) + '?ref=' + encodeURIComponent(GH.branch) + '&t=' + Date.now(), {headers:ghHeaders(), cache:'no-store'});
  if(r.status === 404) return null;
  if(!r.ok) throw new Error(await ghErr(r));
  return r.json();
}
async function ghPutFile(p, b64, message){
  var cur = await ghGetFile(p);
  var body = {message: message || ('Update ' + p), content: b64, branch: GH.branch};
  if(cur && cur.sha) body.sha = cur.sha;
  var r = await fetch(contentUrl(p), {method:'PUT', headers:ghHeaders(), body:JSON.stringify(body)});
  if(!r.ok) throw new Error(await ghErr(r));
  return r.json();
}
async function uploadDataUrl(dataUrl){
  var m = /^data:image\/([a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if(!m) return dataUrl;
  var ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
  var b64 = m[2];
  var name = 'images/up-' + fnv(bytesFromB64(b64)) + '.' + ext;
  var cur = await ghGetFile(name);
  if(cur) return name;
  await ghPutFile(name, b64, 'Upload image');
  return name;
}
async function uploadAudio(file, i){
  try{
    readGhCfg();
    if(!GH.token){ setPublish('上传需要先填 GitHub token', true); toast('先在「一键发布」里填 token'); return; }
    if(file.size > 25 * 1024 * 1024){ toast('音频超过 25MB，先压小一点', 4000); return; }
    saveGhCfg();
    setPublish('正在上传音频…');
    var ext = (file.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
    var name = 'music/' + Date.now() + '-track.' + ext;
    var buf = new Uint8Array(await file.arrayBuffer());
    await ghPutFile(name, b64FromBytes(buf), 'Upload audio');
    state.music[i].url = name;
    var field = doc.querySelector('[data-path="music.' + i + '.url"]');
    if(field) field.value = name;
    var au = doc.querySelector('audio[data-audio="music.' + i + '.url"]');
    if(au) au.src = URL.createObjectURL(file);
    touch();
    setPublish('音频已上传：' + name + ' · 点「发布到线上」生效');
    toast('音频已传到 music/，发布后手机就能放');
  }catch(err){
    setPublish('上传失败：' + err.message, true);
    toast('上传失败：' + err.message, 4000);
  }
}
var autoPubTimer = 0, publishing = false, pubAgain = false;
function schedulePublish(){
  var t = '';
  try{ t = ($('ghToken').value || '').trim(); }catch(_){}
  if(!t) return;
  clearTimeout(autoPubTimer);
  autoPubTimer = setTimeout(function(){ autoPublish(); }, 3500);
}
async function autoPublish(){
  if(publishing){ pubAgain = true; return; }
  publishing = true;
  await publish(true);
  publishing = false;
  if(pubAgain){ pubAgain = false; schedulePublish(); }
}

async function publish(silent){
  try{
    readGhCfg();
    if(!GH.token){ setPublish('先填 GitHub token', true); $('ghToken').focus(); return; }
    saveGhCfg();
    setPublish('正在整理内容…');
    var pub = clone(state);
    var uploaded = 0;
    for(var i = 0; i < (pub.music || []).length; i++){
      var m = pub.music[i];
      if(m && m.cover && /^data:image\//.test(m.cover)){ m.cover = await uploadDataUrl(m.cover); uploaded++; }
    }
    for(var g = 0; g < (pub.games || []).length; g++){
      var gm = pub.games[g];
      if(gm && gm.cover && /^data:image\//.test(gm.cover)){ gm.cover = await uploadDataUrl(gm.cover); uploaded++; }
    }
    setPublish('正在提交 data.js…');
    var text = 'window.SITE_DATA = ' + JSON.stringify(pub, null, 2) + ';\n';
    await ghPutFile(GH.path, b64FromString(text), 'Update site content from admin');
    var t = new Date().toLocaleString('zh-CN', {hour12:false});
    try{ localStorage.setItem('keke-last-publish', t); }catch(_){}
    setPublish('已发布 · ' + t + ' · 约 1 分钟生效' + (uploaded ? ' · 顺带传了 ' + uploaded + ' 张图' : ''));
    setStateLabel('已发布到 GitHub · ' + t, 'ok');
    if(!silent) toast('已发布到线上 / 1 分钟后手机刷新就是新内容');
  }catch(err){
    setPublish('发布失败：' + err.message, true);
    if(!silent) toast('发布失败：' + err.message, 4500);
  }
}
async function pullRemote(){
  try{
    readGhCfg();
    if(!GH.token){ setPublish('先填 GitHub token', true); return; }
    saveGhCfg();
    setPublish('正在读取线上内容…');
    var f = await ghGetFile(GH.path);
    if(!f){ setPublish('线上还没有 ' + GH.path, true); return; }
    var text = stringFromB64(f.content);
    var s = text.indexOf('{'), e = text.lastIndexOf('}');
    if(s < 0 || e < s) throw new Error('线上文件里没有配置对象');
    var obj = JSON.parse(text.slice(s, e + 1));
    state = merge(clone(ORIGINAL), obj);
    ensureState();
    hydrate();
    renderMusic();
    renderGames();
    saveNow(true);
    setPublish('已拉取线上最新 · ' + new Date().toLocaleTimeString('zh-CN', {hour12:false}));
    toast('已拉取线上最新内容');
  }catch(err){
    setPublish('拉取失败：' + err.message, true);
    toast('拉取失败：' + err.message, 4000);
  }
}
$('btnPublish').addEventListener('click', function(){ publish(false); });
$('btnPull').addEventListener('click', pullRemote);
['ghToken','ghRepo','ghBranch','ghPath','ghRemember'].forEach(function(id){
  var el = $(id);
  if(!el) return;
  el.addEventListener('change', function(){
    readGhCfg();
    saveGhCfg();
    if(GH.token) setPublish('已连接 GitHub · 改完会自动发布');
    else setPublish('还没填 GitHub token', true);
  });
});

/* ================= 启动 ================= */
hydrate();
renderMusic();
renderGames();
loadGhCfg();
$('jsonView').value = JSON.stringify(state, null, 2);
if(saved) setStateLabel('已读入本机保存 · ' + stamp(), 'ok');
else setStateLabel('当前是 data.js 的默认内容', 'ok');
doc.title = (state.site.brand || '小屋') + ' / 后台';
})();
