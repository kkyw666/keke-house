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
    setStateLabel('已保存到本机 · ' + stamp(), 'ok');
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
  setStateLabel('改了，正在存…', 'dirty');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){ saveNow(true); }, 450);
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
  if(el.matches && el.matches('[data-audio-file]')){
    var j = parseInt(el.getAttribute('data-audio-file'), 10);
    var a = el.files && el.files[0];
    if(!a || !state.music[j]) return;
    var url = URL.createObjectURL(a);
    var au = doc.querySelector('audio[data-audio="music.' + j + '.url"]');
    if(au){ au.src = url; au.play().catch(function(){}); }
    toast('只是试听：本地文件不会存进配置，正式使用请填链接');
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
        '<div class="field field--wide"><span>试听</span><audio controls preload="none" data-audio="' + p + 'url" src="' + esc(m.url || '') + '"></audio></div>' +
        '<div class="field field--wide"><span>本地文件（只试听）</span><div class="file-row"><input type="file" accept="audio/*" data-audio-file="' + i + '"><span class="mini-note">不会写进配置</span></div></div>' +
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
$('btnExport').addEventListener('click', exportData);
$('btnExport2').addEventListener('click', exportData);
$('btnSave').addEventListener('click', function(){ saveNow(false); });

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

/* ================= 启动 ================= */
hydrate();
renderMusic();
renderGames();
$('jsonView').value = JSON.stringify(state, null, 2);
if(saved) setStateLabel('已读入本机保存 · ' + stamp(), 'ok');
else setStateLabel('当前是 data.js 的默认内容', 'ok');
doc.title = (state.site.brand || '小屋') + ' / 后台';
})();
