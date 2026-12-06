/* =========================================================
   可可叔叔的小屋 · 小游戏（7 个）
   house.js 的 launchGame 调 HOUSE_GAMES.open(id, {beep,setStatus})
   每个游戏自建 DOM / canvas，统一用同一套 HUD、倒计时和结算面板。
   ========================================================= */
(function(){
'use strict';

var doc = document;
var INK = '#1a1a2e';
var PAL = ['#e63946', '#4ea8de', '#2ecc71', '#f1c40f'];
function rand(a, b){ return a + Math.random() * (b - a); }
function pick(a){ return a[(Math.random() * a.length) | 0]; }
function shuffle(a){
  for(var i = a.length - 1; i > 0; i--){
    var j = (Math.random() * (i + 1)) | 0;
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function node(tag, cls){
  var n = doc.createElement(tag);
  if(cls) n.className = cls;
  return n;
}
function canvasEl(w, h){
  var c = doc.createElement('canvas');
  c.className = 'pg-canvas';
  c.width = w; c.height = h;
  c.setAttribute('aria-label', '游戏画面');
  return c;
}
function bestOf(id){
  try{ return parseInt(localStorage.getItem('keke-best-' + id) || '0', 10) || 0; }catch(_){ return 0; }
}
function saveBest(id, v){
  try{ localStorage.setItem('keke-best-' + id, String(v)); }catch(_){}
}

/* ================= 浮层骨架 ================= */
var ov = doc.createElement('div');
ov.className = 'overlay';
ov.id = 'pgOverlay';
ov.hidden = true;
ov.innerHTML =
  '<div class="game" id="pgBox" role="dialog" aria-modal="true" aria-labelledby="pgTitle">' +
    '<div class="game-head">' +
      '<div class="game-title"><h3 id="pgTitle">小游戏</h3><span id="pgSub"></span></div>' +
      '<button class="x" id="pgQuit" type="button" aria-label="退出游戏">✕</button>' +
    '</div>' +
    '<div class="hud" id="pgHud"></div>' +
    '<div class="timebar" id="pgTimeWrap"><i id="pgTime"></i></div>' +
    '<div class="pg-stage" id="pgStage"></div>' +
    '<p class="game-tip"><span id="pgTip"></span><span id="pgState"></span></p>' +
    '<div class="result" id="pgResult" hidden>' +
      '<p id="pgRLabel">本局得分</p>' +
      '<div class="big" id="pgBig">0</div>' +
      '<h4 id="pgVerdict">再来一局？</h4>' +
      '<p id="pgBestLine">最高分 0</p>' +
      '<div class="row">' +
        '<button class="btn btn--primary btn--small" type="button" id="pgAgain">再来一局</button>' +
        '<button class="btn btn--small" type="button" id="pgBack">退出</button>' +
      '</div>' +
    '</div>' +
  '</div>';
doc.body.appendChild(ov);

var BOX = ov.firstChild;
var TITLE = doc.getElementById('pgTitle'), SUB = doc.getElementById('pgSub');
var HUD = doc.getElementById('pgHud'), STAGE = doc.getElementById('pgStage');
var TIMEWRAP = doc.getElementById('pgTimeWrap'), TIMEBAR = doc.getElementById('pgTime');
var TIP = doc.getElementById('pgTip'), STATE = doc.getElementById('pgState');
var RESULT = doc.getElementById('pgResult'), RLABEL = doc.getElementById('pgRLabel');
var BIG = doc.getElementById('pgBig'), VERDICT = doc.getElementById('pgVerdict');
var BESTLINE = doc.getElementById('pgBestLine');
var AGAIN = doc.getElementById('pgAgain'), BACK = doc.getElementById('pgBack');
var QUIT = doc.getElementById('pgQuit');

var S = null;

/* ================= 会话 ================= */
function paintTime(s){
  if(!s.total) return;
  var pct = s.left / s.total * 100;
  TIMEBAR.style.width = pct.toFixed(1) + '%';
  TIMEBAR.classList.toggle('low', s.left <= Math.min(8, s.total * 0.25));
}

function stopAll(s){
  s.timers.forEach(function(t){ clearTimeout(t); clearInterval(t); });
  s.timers = [];
  if(s.raf) cancelAnimationFrame(s.raf);
  s.raf = 0;
  s.unbinds.forEach(function(f){ try{ f(); }catch(_){} });
  s.unbinds = [];
}

function teardown(){
  if(!S) return;
  var s = S; S = null;
  s.dead = true;
  if(s.cleanup){ try{ s.cleanup(); }catch(_){} }
  stopAll(s);
  s.step = null;
}

function frame(s, ts){
  if(s.dead || S !== s) return;
  if(!s.last) s.last = ts;
  var dt = Math.min(.05, (ts - s.last) / 1000);
  s.last = ts;
  if(!s.over){
    if(s.total){
      s.left = Math.max(0, s.left - dt);
      paintTime(s);
      if(s.onTick) s.onTick(s.left);
      if(s.left <= 0){ s.end('时间到'); return; }
    }
    if(s.step) s.step(dt, ts);
  }
  if(s.dead || S !== s || s.over) return;
  s.raf = requestAnimationFrame(function(t){ frame(s, t); });
}

function openGame(id, opts){
  var G = GAMES[id];
  if(!G) return false;
  var o = opts || {};
  teardown();
  RESULT.hidden = true;
  RESULT.style.zIndex = '6';
  TITLE.textContent = G.title;
  SUB.textContent = G.sub;
  TIP.textContent = G.tip || '';
  STAGE.innerHTML = '';
  STATE.textContent = '准备开始';
  HUD.innerHTML = '';
  HUD.style.gridTemplateColumns = 'repeat(' + (G.hud || ['分数', '最高']).length + ',1fr)';
  TIMEWRAP.hidden = !G.time;
  TIMEBAR.style.width = '100%';
  TIMEBAR.classList.remove('low');

  var s = {
    id: id, G: G, stage: STAGE,
    score: 0, best: bestOf(id), record: true,
    total: G.time || 0, left: G.time || 0,
    beep: o.beep || function(){}, onStatus: o.setStatus || function(){},
    timers: [], unbinds: [], hudEls: [], dead: false, over: false,
    last: 0, raf: 0, step: null, onTick: null, cleanup: null
  };
  S = s;

  (G.hud || ['分数', '最高']).forEach(function(label){
    var d = node('div', 'hud-item');
    var b = doc.createElement('b');
    b.textContent = '0';
    var sp = doc.createElement('span');
    sp.textContent = label;
    d.appendChild(b); d.appendChild(sp);
    HUD.appendChild(d);
    s.hudEls.push(b);
  });

  s.setHud = function(i, val, bump){
    var b = s.hudEls[i];
    if(!b) return;
    b.textContent = val;
    if(bump){ b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  };
  s.state = function(msg){ STATE.textContent = msg; };
  s.after = function(ms, fn){
    var t = setTimeout(function(){ if(!s.dead) fn(); }, ms);
    s.timers.push(t);
    return t;
  };
  s.every = function(ms, fn){
    var t = setInterval(function(){ if(!s.dead && !s.over) fn(); }, ms);
    s.timers.push(t);
    return t;
  };
  s.key = function(fn){
    var h = function(e){
      if(s.dead || S !== s) return;
      fn(e);
    };
    doc.addEventListener('keydown', h);
    s.unbinds.push(function(){ doc.removeEventListener('keydown', h); });
  };
  s.end = function(verdict, big, label){
    if(s.over) return;
    s.over = true;
    stopAll(s);
    var sc = s.score;
    var fresh = false;
    if(s.record && sc > s.best){ s.best = sc; saveBest(s.id, sc); fresh = true; }
    RLABEL.textContent = label || '本局得分';
    BIG.textContent = big != null ? big : String(sc);
    VERDICT.textContent = verdict || (fresh ? '新纪录！' : (G.verdict ? G.verdict(sc) : '再来一局？'));
    BESTLINE.hidden = !s.record;
    BESTLINE.textContent = fresh ? '最高分 ' + s.best + ' · 新纪录' : '最高分 ' + s.best;
    RESULT.hidden = false;
    s.state('本局结束');
    s.onStatus('「' + G.title + '」本局结束');
    s.beep(520, .12, 'square', .05);
    setTimeout(function(){ if(!s.dead) s.beep(780, .16, 'square', .04); }, 140);
  };
  s.win = function(verdict, big, label){ s.end(verdict, big, label); };

  ov.hidden = false;
  doc.body.style.overflow = 'hidden';
  G.start(s);
  paintTime(s);
  s.raf = requestAnimationFrame(function(t){ frame(s, t); });
  QUIT.focus();
  s.onStatus('开局 / ' + G.title);
  return true;
}

function closeGame(silent){
  teardown();
  ov.hidden = true;
  doc.body.style.overflow = '';
  if(!silent) STATE.textContent = '';
}

QUIT.addEventListener('click', function(){ closeGame(); });
BACK.addEventListener('click', function(){ closeGame(); });
AGAIN.addEventListener('click', function(){
  if(!S) return;
  var id = S.id;
  openGame(id, {beep: S.beep, setStatus: S.onStatus});
});
ov.addEventListener('click', function(e){ if(e.target === ov) closeGame(); });
doc.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && !ov.hidden){ e.stopPropagation(); closeGame(); }
}, true);

/* =========================================================
   1 · 颜色抢答（Stroop）
   ========================================================= */
var COLORS = [
  {k: '红', v: '#e63946'},
  {k: '蓝', v: '#4ea8de'},
  {k: '绿', v: '#2ecc71'},
  {k: '黄', v: '#f1c40f'}
];

var GAMES = {};

GAMES.color = {
  title: '颜色抢答',
  sub: 'COLOR SNAP / 30 SEC',
  time: 30,
  hud: ['分数', '连击', '最高'],
  tip: '字是骗人的，只看颜色 / 点错断连击',
  verdict: function(sc){ return sc >= 300 ? '眼睛很快。' : sc >= 150 ? '还不错，再来一局？' : '再来一局？'; },
  start: function(s){
    var wrap = node('div', 'pg-color');
    wrap.innerHTML =
      '<div class="pg-cue" id="pgCue">红</div>' +
      '<p class="pg-cue-sub">点出这个字的颜色，不是字</p>' +
      '<div class="pg-swatch" id="pgSw"></div>';
    s.stage.appendChild(wrap);
    var cue = wrap.querySelector('#pgCue'), sw = wrap.querySelector('#pgSw');

    COLORS.forEach(function(c){
      var b = doc.createElement('button');
      b.type = 'button';
      b.setAttribute('data-k', c.k);
      b.style.setProperty('--sc', c.v);
      b.innerHTML = '<i></i><b>' + c.k + '</b>';
      sw.appendChild(b);
    });

    var combo = 1, right = '红';
    function next(){
      var word = pick(COLORS), ink = pick(COLORS);
      if(Math.random() < 0.78){
        while(ink === word) ink = pick(COLORS);
      }
      cue.textContent = word.k;
      cue.style.color = ink.v;
      right = ink.k;
    }
    function refresh(){
      s.setHud(0, s.score, true);
      s.setHud(1, '×' + combo);
      s.setHud(2, Math.max(s.best, s.score));
    }
    sw.addEventListener('click', function(e){
      if(s.over) return;
      var b = e.target.closest('button');
      if(!b) return;
      if(b.getAttribute('data-k') === right){
        s.score += 10 * combo;
        combo = Math.min(9, combo + 1);
        s.beep(480 + combo * 45, .06, 'square', .045);
        b.classList.add('ok');
        s.after(180, function(){ b.classList.remove('ok'); });
        s.state('对 / 连击 ×' + combo);
        next();
      }else{
        s.score = Math.max(0, s.score - 5);
        combo = 1;
        s.beep(150, .16, 'sawtooth', .05);
        b.classList.add('bad');
        s.after(220, function(){ b.classList.remove('bad'); });
        s.state('点错了，是「' + right + '」');
        cue.classList.add('glitch');
        s.after(260, function(){ cue.classList.remove('glitch'); });
      }
      refresh();
    });
    cue.style.textShadow = '5px 5px 0 ' + INK;
    next();
    refresh();
  }
};

/* =========================================================
   2 · 记忆方阵
   ========================================================= */
GAMES.memory = {
  title: '记忆方阵',
  sub: 'MEMORY GRID / 60 SEC',
  time: 60,
  hud: ['分数', '长度', '最高'],
  tip: '记住亮起的顺序 / 错三次就结束',
  verdict: function(sc){ return sc >= 300 ? '记性真好。' : sc >= 150 ? '还行，再来？' : '再试一次？'; },
  start: function(s){
    var grid = node('div', 'pg-mem');
    var cells = [];
    for(var i = 0; i < 9; i++){
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'pg-mem-cell';
      b.style.setProperty('--mc', PAL[i % 4]);
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 格');
      grid.appendChild(b);
      cells.push(b);
    }
    s.stage.appendChild(grid);

    var len = 3, seq = [], input = [], lives = 3, showing = false, waiting = false;

    function flash(i, ms){
      cells[i].classList.add('lit');
      s.beep(330 + i * 55, .12, 'triangle', .045);
      s.after(ms || 340, function(){ cells[i].classList.remove('lit'); });
    }
    function playSeq(){
      if(s.over) return;
      showing = true; waiting = false; input = [];
      s.state('看好了 · ' + seq.length + ' 个');
      seq.forEach(function(idx, k){
        s.after(280 + k * 520, function(){ flash(idx); });
      });
      s.after(280 + seq.length * 520 + 120, function(){
        if(s.over) return;
        showing = false; waiting = true;
        s.state('轮到你了 · 还剩 ' + lives + ' 次机会');
      });
    }
    function newRound(){
      if(s.over) return;
      seq = [];
      for(var i = 0; i < len; i++){
        var n = (Math.random() * 9) | 0;
        if(i && n === seq[i - 1]) n = (n + 1 + ((Math.random() * 8) | 0)) % 9;
        seq.push(n);
      }
      s.setHud(1, len);
      playSeq();
    }
    function right(){
      waiting = false;
      s.score += len * 10;
      s.setHud(0, s.score, true);
      s.setHud(2, Math.max(s.best, s.score));
      s.state('对了 · 再加一格');
      s.beep(680, .1, 'square', .05);
      len = Math.min(9, len + 1);
      s.after(760, newRound);
    }
    function wrong(){
      waiting = false;
      lives--;
      s.beep(150, .2, 'sawtooth', .06);
      if(lives <= 0){ s.end('记性到这儿了'); return; }
      s.state('错了 · 还剩 ' + lives + ' 次');
      s.after(820, newRound);
    }
    cells.forEach(function(c, i){
      c.addEventListener('click', function(){
        if(showing || !waiting || s.over) return;
        flash(i, 175);
        input.push(i);
        if(seq[input.length - 1] !== i){ wrong(); return; }
        if(input.length === seq.length) right();
      });
    });
    newRound();
  }
};

/* =========================================================
   3 · 叠塔
   ========================================================= */
GAMES.stack = {
  title: '叠塔',
  sub: 'STACK TOWER / ENDLESS',
  time: 0,
  hud: ['层', '最高', '速度'],
  tip: '点一下放一块 / 越准越宽 / 空了就塌',
  verdict: function(sc){ return sc >= 25 ? '手很稳。' : sc >= 12 ? '不错，再来？' : '再来一局？'; },
  start: function(s){
    var W = 380, H = 440, BH = 26, bw = 150;
    var cv = canvasEl(W, H);
    s.stage.appendChild(cv);
    var ctx = cv.getContext('2d');

    var blocks = [{x: (W - bw) / 2, y: H - 46 - BH, w: bw, c: PAL[0]}];
    var cur = {x: 6, y: 0, w: bw, c: PAL[3]};
    var dir = 1, speed = 92, camY = 0, camTarget = 0, count = 0, locked = false;
    cur.y = blocks[0].y - BH;
    s.setHud(1, s.best);
    s.setHud(2, '1×');

    function rect(x, y, w, h, fill){
      ctx.fillStyle = INK;
      ctx.fillRect(x + 6, y + 6, w, h);
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x, y, w, h);
    }
    function draw(){
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(0, camY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, H - 22);
      ctx.lineTo(W, H - 22);
      ctx.stroke();
      blocks.forEach(function(b){ rect(b.x, b.y, b.w, BH, b.c); });
      rect(cur.x, cur.y, cur.w, BH, cur.c);
      ctx.restore();
    }

    function place(){
      if(s.over || locked) return;
      var prev = blocks[blocks.length - 1];
      var l = Math.max(prev.x, cur.x);
      var r = Math.min(prev.x + prev.w, cur.x + cur.w);
      var w = r - l;
      if(w < 12){
        s.beep(120, .3, 'sawtooth', .07);
        s.end('塔塌了 · 叠了 ' + count + ' 层');
        return;
      }
      var perfect = Math.abs((cur.x + cur.w / 2) - (prev.x + prev.w / 2)) < 4;
      var nb = {x: perfect ? prev.x : l, y: cur.y, w: perfect ? prev.w : w, c: PAL[count % 4]};
      blocks.push(nb);
      count++;
      s.score = count;
      s.setHud(0, count, true);
      s.setHud(1, Math.max(s.best, count));
      s.setHud(2, (1 + Math.floor(count * 0.08)) + '×');
      s.state(perfect ? '正中 · 宽度保住' : '叠上第 ' + count + ' 层');
      s.beep(perfect ? 760 : 440 + count * 6, perfect ? .1 : .06, 'square', .05);

      camTarget = Math.max(0, H * 0.44 - (nb.y + BH / 2));
      cur.y = nb.y - BH;
      cur.w = nb.w;
      var gap = 56;
      if(nb.x + nb.w + gap + nb.w <= W - 6){
        cur.x = nb.x + nb.w + gap;
        dir = -1;
      }else if(nb.x - nb.w - gap >= 6){
        cur.x = nb.x - nb.w - gap;
        dir = 1;
      }else{
        cur.x = 6;
        dir = 1;
      }
      locked = true;
      setTimeout(function(){ locked = false; }, 90);
      speed = Math.min(270, 92 + count * 8);
    }

    s.step = function(dt){
      var nx = cur.x + dir * speed * dt;
      if(nx < 6){ nx = 6; dir = 1; }
      if(nx + cur.w > W - 6){ nx = W - 6 - cur.w; dir = -1; }
      cur.x = nx;
      camY += (camTarget - camY) * Math.min(1, dt * 7);
      draw();
    };
    cv.addEventListener('pointerdown', function(e){ e.preventDefault(); place(); });
    s.key(function(e){
      if(e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown'){ e.preventDefault(); place(); }
    });
    draw();
  }
};

/* =========================================================
   4 · 词块拼图
   ========================================================= */
var LINES = [
  '门开着，进来坐',
  '形状会自己飘',
  '慢一点也没关系',
  '今天也想早点睡',
  '音乐一响就开心',
  '这间屋子不锁门'
];

GAMES.word = {
  title: '词块拼图',
  sub: 'WORD TILES / 120 SEC',
  time: 120,
  hud: ['分数', '剩余', '最高'],
  tip: '点两个字块换位置 / 顺序对了就换下一句',
  verdict: function(sc){ return sc >= 160 ? '句子都还记得。' : sc >= 80 ? '还行，再来？' : '再来一局？'; },
  start: function(s){
    var goal = node('div', 'pg-word-goal');
    goal.textContent = '　';
    var slot = node('div', 'pg-tiles');
    var tools = node('div', 'pg-word-tools');
    tools.innerHTML = '<button type="button" class="mini" id="pgPeek">再看一眼 · -3 秒</button>';
    s.stage.appendChild(goal);
    s.stage.appendChild(slot);
    s.stage.appendChild(tools);

    var ans = '', tiles = [], sel = -1, solved = 0, locked = false, lineNo = 0;
    s.setHud(2, s.best);
    s.setHud(1, Math.ceil(s.left));
    s.onTick = function(left){ s.setHud(1, Math.ceil(left)); };

    function paint(){
      slot.innerHTML = '';
      tiles.forEach(function(ch, i){
        var b = doc.createElement('button');
        b.type = 'button';
        b.textContent = ch;
        if(i === sel) b.classList.add('sel');
        b.addEventListener('click', function(){ tap(i); });
        slot.appendChild(b);
      });
    }
    function pickLine(){
      if(s.over) return;
      var l = pick(LINES);
      if(l === ans) l = pick(LINES);
      ans = l;
      tiles = shuffle(l.split(''));
      if(tiles.join('') === ans) tiles.push(tiles.shift());
      sel = -1; locked = false;
      goal.textContent = ans;
      goal.classList.remove('masked');
      paint();
      var token = ++lineNo;
      s.after(2800, function(){
        if(token === lineNo && !s.over) goal.classList.add('masked');
      });
      s.state('点两块字换位置');
    }
    function tap(i){
      if(locked || s.over) return;
      if(sel < 0){ sel = i; paint(); s.beep(500, .04, 'square', .025); return; }
      if(sel === i){ sel = -1; paint(); return; }
      var t = tiles[sel]; tiles[sel] = tiles[i]; tiles[i] = t;
      sel = -1;
      paint();
      s.beep(560, .05, 'square', .03);
      if(tiles.join('') === ans){
        locked = true;
        solved++;
        s.score += 40;
        s.setHud(0, s.score, true);
        s.setHud(2, Math.max(s.best, s.score));
        goal.classList.remove('masked');
        s.beep(720, .1, 'square', .05);
        s.state('拼对了 · 换一句');
        s.after(820, pickLine);
      }
    }
    tools.querySelector('#pgPeek').addEventListener('click', function(){
      if(s.over) return;
      s.left = Math.max(0.1, s.left - 3);
      goal.classList.remove('masked');
      var token = ++lineNo;
      s.after(1400, function(){ if(token === lineNo && !s.over) goal.classList.add('masked'); });
      s.beep(400, .05, 'triangle', .025);
    });
    pickLine();
  }
};

/* =========================================================
   5 · 像素跑
   ========================================================= */
GAMES.pixel = {
  title: '像素跑',
  sub: 'PIXEL RUN / ENDLESS',
  time: 0,
  hud: ['米', '最高', '速度'],
  tip: '上下换道 / 躲红块，捡黄币',
  verdict: function(sc){ return sc >= 800 ? '跑得挺远。' : sc >= 300 ? '再来一把？' : '再试一次？'; },
  start: function(s){
    var W = 380, H = 460, PW = 30, lanes = [110, 215, 320];
    var cv = canvasEl(W, H);
    s.stage.appendChild(cv);
    var ctx = cv.getContext('2d');

    var lane = 1, py = lanes[lane], items = [], dist = 0, speed = 190, spawnAt = 320, dead = false, coins = 0;
    s.setHud(1, s.best);

    function playerRect(){
      return {x: 62, y: py - PW, w: PW, h: PW};
    }
    function addItem(){
      var l = (Math.random() * 3) | 0;
      var coin = Math.random() < 0.55;
      items.push({x: W + 30, lane: l, coin: coin, w: coin ? 26 : 34, h: coin ? 26 : 42});
      if(!coin && Math.random() < 0.35){
        var l2 = (l + 1 + ((Math.random() * 2) | 0)) % 3;
        items.push({x: W + 30, lane: l2, coin: true, w: 26, h: 26});
      }
    }
    function rect(x, y, w, h, fill){
      ctx.fillStyle = INK;
      ctx.fillRect(x + 5, y + 5, w, h);
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x, y, w, h);
    }
    function draw(){
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(26,26,46,.14)';
      ctx.lineWidth = 3;
      lanes.forEach(function(y){
        ctx.beginPath();
        ctx.moveTo(0, y + 6);
        ctx.lineTo(W, y + 6);
        ctx.stroke();
      });
      items.forEach(function(it){
        var y = lanes[it.lane];
        if(it.coin){
          ctx.beginPath();
          ctx.arc(it.x + 13 + 4, y - 13 + 4, 13, 0, 6.2832);
          ctx.fillStyle = INK; ctx.fill();
          ctx.beginPath();
          ctx.arc(it.x + 13, y - 13, 13, 0, 6.2832);
          ctx.fillStyle = '#f1c40f'; ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        }else{
          rect(it.x, y - it.h + 4, it.w, it.h, '#e63946');
        }
      });
      var p = playerRect();
      rect(p.x, p.y, p.w, p.h, '#4ea8de');
      // 眼睛
      ctx.fillStyle = INK;
      ctx.fillRect(p.x + p.w - 12, p.y + 8, 5, 5);
    }
    function setLane(n){
      lane = Math.max(0, Math.min(2, n));
      s.beep(420 + lane * 60, .04, 'square', .025);
    }
    s.step = function(dt){
      if(dead) return;
      speed = 190 + Math.min(110, dist / 40);
      var step = speed * dt;
      dist += step;
      py += (lanes[lane] - py) * Math.min(1, dt * 12);
      spawnAt -= step;
      if(spawnAt <= 0){ addItem(); spawnAt = rand(240, 400); }
      var p = playerRect();
      for(var i = items.length - 1; i >= 0; i--){
        var it = items[i];
        it.x -= step;
        var iy = lanes[it.lane] - it.h + 4;
        if(it.x + it.w < -20){ items.splice(i, 1); continue; }
        if(it.x < p.x + p.w && it.x + it.w > p.x && iy < p.y + p.h && iy + it.h > p.y){
          if(it.coin){
            items.splice(i, 1);
            coins++;
            s.beep(880, .05, 'square', .035);
          }else{
            dead = true;
            s.beep(120, .3, 'sawtooth', .07);
            s.end('撞上了 · 跑了 ' + s.score + ' 米');
            return;
          }
        }
      }
      s.score = Math.floor(dist / 10) + coins * 5;
      s.setHud(0, s.score);
      s.setHud(1, Math.max(s.best, s.score));
      s.setHud(2, (speed / 190).toFixed(1) + '×');
      draw();
    };
    cv.addEventListener('pointerdown', function(e){
      e.preventDefault();
      var r = cv.getBoundingClientRect();
      var y = (e.clientY - r.top) / r.height * H;
      setLane(y < H * 0.42 ? 0 : (y < H * 0.72 ? 1 : 2));
    });
    s.key(function(e){
      if(e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W'){ e.preventDefault(); setLane(lane - 1); }
      if(e.key === 'ArrowDown' || e.key === 's' || e.key === 'S'){ e.preventDefault(); setLane(lane + 1); }
    });
    draw();
  }
};

/* =========================================================
   6 · 听音配对
   ========================================================= */
GAMES.sound = {
  title: '听音配对',
  sub: 'SOUND PAIR / 60 SEC',
  time: 60,
  hud: ['分数', '配对', '最高'],
  tip: '点开两张，听音高配对 / 同样的声音留在一起',
  verdict: function(sc){ return sc >= 240 ? '耳朵很好。' : sc >= 120 ? '再来一局？' : '再听听？'; },
  start: function(s){
    var wrap = node('div', 'pg-sound');
    var grid = node('div', 'pg-sound-grid');
    wrap.appendChild(grid);
    s.stage.appendChild(wrap);

    var POOL = [196, 261.6, 329.6, 392, 523.3];
    var pairs = 3, cards = [], open = [], busy = false, matched = 0;

    function deal(){
      grid.innerHTML = '';
      cards = [];
      open = [];
      busy = false;
      var tones = shuffle(POOL.slice()).slice(0, pairs);
      var deck = [];
      tones.forEach(function(f){ deck.push(f); deck.push(f); });
      shuffle(deck);
      deck.forEach(function(f, i){
        var b = doc.createElement('button');
        b.type = 'button';
        b.className = 'pg-sound-card';
        b.setAttribute('data-f', f);
        b.innerHTML = '<span class="pg-sound-back">♪</span><span class="pg-sound-front">♪</span>';
        b.addEventListener('click', function(){ flip(b); });
        grid.appendChild(b);
        cards.push(b);
      });
      s.state('点两张，听一听');
    }
    function flip(b){
      if(busy || s.over || b.classList.contains('open') || b.classList.contains('done')) return;
      b.classList.add('open');
      var f = parseFloat(b.getAttribute('data-f'));
      s.beep(f, .5, 'sine', .07);
      open.push(b);
      if(open.length < 2) return;
      busy = true;
      var a = open[0], c = open[1];
      if(a.getAttribute('data-f') === c.getAttribute('data-f')){
        s.after(520, function(){
          a.classList.add('done'); c.classList.add('done');
          s.score += 20;
          matched++;
          s.setHud(0, s.score, true);
          s.setHud(1, matched, true);
          s.setHud(2, Math.max(s.best, s.score));
          s.beep(760, .12, 'square', .04);
          open = [];
          busy = false;
          s.state('配对了一对');
          if(cards.every(function(x){ return x.classList.contains('done'); })){
            s.score += 40;
            s.setHud(0, s.score, true);
            s.state('一局全清 · 换一组');
            s.after(620, deal);
          }
        });
      }else{
        s.after(720, function(){
          a.classList.remove('open'); c.classList.remove('open');
          open = [];
          busy = false;
          s.state('不一样，再来');
        });
      }
    }
    deal();
  }
};

/* =========================================================
   7 · 骰子对决
   ========================================================= */
function dieSVG(n){
  var pos = {
    1: [[50, 50]],
    2: [[30, 30], [70, 70]],
    3: [[30, 30], [50, 50], [70, 70]],
    4: [[30, 30], [70, 30], [30, 70], [70, 70]],
    5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
    6: [[30, 28], [70, 28], [30, 50], [70, 50], [30, 72], [70, 72]]
  };
  var s = '<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="' + INK + '" transform="translate(5 5)"/>' +
          '<rect x="8" y="8" width="84" height="84" fill="#ffffff" stroke="' + INK + '" stroke-width="6"/>';
  (pos[n] || []).forEach(function(p){
    s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="' + INK + '"/>';
  });
  return s + '</svg>';
}

GAMES.dice = {
  title: '骰子对决',
  sub: 'DICE DUEL / 5 ROUNDS · VS BOT',
  time: 0,
  hud: ['你', '回合', '机器人'],
  tip: '你先掷，机器人接招 / 五局定胜负',
  start: function(s){
    s.record = false;
    s.setHud(1, '1 / 5');
    var wrap = node('div', 'pg-dice');
    wrap.innerHTML =
      '<div class="pg-side pg-side--you" data-side="p">' +
        '<h4>你</h4>' +
        '<div class="pg-die" id="pgDieP">' + dieSVG(1) + '</div>' +
        '<button class="btn btn--small" type="button" data-roll="p">掷</button>' +
        '<p class="pg-dice-sum">总分 0</p>' +
      '</div>' +
      '<div class="pg-vs">VS</div>' +
      '<div class="pg-side pg-side--bot" data-side="b">' +
        '<h4>机器人</h4>' +
        '<div class="pg-die" id="pgDieB">' + dieSVG(1) + '</div>' +
        '<p class="pg-dice-wait" id="pgBotWait">等你先掷</p>' +
        '<p class="pg-dice-sum">总分 0</p>' +
      '</div>';
    s.stage.appendChild(wrap);

    var dieP = wrap.querySelector('#pgDieP'), dieB = wrap.querySelector('#pgDieB');
    var btnP = wrap.querySelector('[data-roll="p"]');
    var waitB = wrap.querySelector('#pgBotWait');
    var sideP = wrap.querySelector('[data-side="p"]'), sideB = wrap.querySelector('[data-side="b"]');
    var sumP = wrap.querySelector('[data-side="p"] .pg-dice-sum');
    var sumB = wrap.querySelector('[data-side="b"] .pg-dice-sum');
    var wins = {p: 0, b: 0}, totals = {p: 0, b: 0}, round = 1;
    var vals = {p: 0, b: 0}, rolling = false, phase = 'you';

    function sync(){
      btnP.disabled = phase !== 'you' || rolling || s.over;
      sideP.classList.toggle('act', phase === 'you' && !s.over);
      sideB.classList.toggle('act', phase !== 'you' && !s.over);
      sideB.classList.toggle('think', phase === 'bot' && !s.over);
      waitB.textContent =
        s.over ? '收工' :
        phase === 'bot' ? '思考中…' :
        phase === 'result' ? '出了 ' + vals.b :
        '等你先掷';
      s.state(phase === 'you' ? '轮到你掷' : phase === 'bot' ? '机器人正在掷…' : '看这一局');
    }
    function tumble(die, done){
      die.classList.add('rolling');
      var t = 0;
      var anim = setInterval(function(){
        t++;
        die.innerHTML = dieSVG(1 + ((Math.random() * 6) | 0));
        if(t > 6){
          clearInterval(anim);
          var v = 1 + ((Math.random() * 6) | 0);
          die.innerHTML = dieSVG(v);
          die.classList.remove('rolling');
          done(v);
        }
      }, 70);
      s.timers.push(anim);
    }
    function playerRoll(){
      if(s.over || rolling || phase !== 'you') return;
      rolling = true;
      btnP.disabled = true;
      s.beep(300 + Math.random() * 120, .05, 'square', .03);
      tumble(dieP, function(v){
        vals.p = v;
        s.beep(620, .08, 'square', .04);
        rolling = false;
        phase = 'bot';
        sync();
        s.state('你掷出 ' + v + ' · 机器人接招');
        s.after(700, botRoll);
      });
    }
    function botRoll(){
      if(s.over || phase !== 'bot') return;
      rolling = true;
      sync();
      s.beep(220, .06, 'sawtooth', .025);
      s.after(240, function(){
        if(s.over) return;
        tumble(dieB, function(v){
          vals.b = v;
          s.beep(520, .08, 'square', .04);
          rolling = false;
          phase = 'result';
          resolve();
        });
      });
    }
    function resolve(){
      var a = vals.p, b = vals.b;
      totals.p += a; totals.b += b;
      sumP.textContent = '总分 ' + totals.p;
      sumB.textContent = '总分 ' + totals.b;
      var line;
      if(a > b){ wins.p++; line = '你赢这一局 · ' + a + ' : ' + b; }
      else if(b > a){ wins.b++; line = '机器人赢这一局 · ' + a + ' : ' + b; }
      else { line = '这一局平 · ' + a + ' : ' + b; }
      s.setHud(0, wins.p); s.setHud(2, wins.b);
      s.beep(a === b ? 420 : (a > b ? 760 : 220), .1, 'triangle', .04);
      sync();
      s.state(line);
      s.after(950, function(){
        if(s.over) return;
        if(round >= 5){ finish(); return; }
        round++;
        vals = {p: 0, b: 0};
        s.setHud(1, round + ' / 5');
        phase = 'you';
        sync();
      });
    }
    function finish(){
      btnP.disabled = true;
      waitB.textContent = '收工';
      var big = wins.p + ' : ' + wins.b;
      var verdict = wins.p > wins.b ? '你赢了机器人' : (wins.b > wins.p ? '机器人赢了' : '和机器人打成平手');
      s.end(verdict + ' · 总分 ' + totals.p + ' / ' + totals.b, big, '你 : 机器人');
    }
    btnP.addEventListener('click', playerRoll);
    sideP.addEventListener('click', playerRoll);
    s.key(function(e){
      if(e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft'){ e.preventDefault(); playerRoll(); }
    });
    sync();
  }
};

/* ================= 对外 ================= */
window.HOUSE_GAMES = {
  list: function(){ return Object.keys(GAMES); },
  has: function(id){ return !!GAMES[id]; },
  isOpen: function(){ return !ov.hidden; },
  open: openGame,
  close: closeGame,
  version: 1
};
})();
