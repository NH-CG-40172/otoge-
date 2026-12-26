/* =========================================================
   PANDRISE — main.js
   ・スクロール1回 = 魔法陣トランジション付きページ移動
   ・TOPへ戻るときはアニメーションなしで即切替
   ・ストーリーはページ内で2段階演出
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer:fine)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduce ? Math.min(ms, 80) : ms));

  /* ---------- 文字分割 ---------- */
  function split(el) {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.innerHTML = [...text].map((c, i) =>
      `<span class="ch" aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  }
  $$('.js-split').forEach(split);

  /* ---------- パーティクル ---------- */
  function sprinkle(box, n, cls, min = 2, max = 5) {
    if (!box) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      if (cls) s.className = cls;
      const size = min + Math.random() * (max - min);
      s.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${6 + Math.random() * 8}s;animation-delay:${-Math.random() * 12}s;--dx:${(Math.random() - .5) * 160}px`;
      box.appendChild(s);
    }
  }
  $$('.embers').forEach(b => sprinkle(b, 16, 'ember'));
  sprinkle($('.chara__particles'), 26, '', 3, 8);

  /* TOPのルーン文字 */
  const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  const kvRunes = $('#kvRunes');
  for (let i = 0; i < 18; i++) {
    const r = document.createElement('i');
    r.textContent = runes[Math.floor(Math.random() * runes.length)];
    const ang = Math.random() * Math.PI * 2, rad = 26 + Math.random() * 16;
    r.style.cssText = `left:${50 + Math.cos(ang) * rad}%;top:${50 + Math.sin(ang) * rad}%;animation-delay:${-Math.random() * 6}s;font-size:${12 + Math.random() * 10}px`;
    kvRunes.appendChild(r);
  }

  /* 人口比のピクトグラム */
  const person = '<svg viewBox="0 0 20 32" aria-hidden="true"><circle cx="10" cy="6" r="5"/><path d="M2 32V19a8 8 0 0 1 16 0v13z"/></svg>';
  const demon = '<svg viewBox="0 0 20 32" aria-hidden="true"><path d="M4 0l3 4h6l3-4v7a6 6 0 1 1-12 0z"/><path d="M2 32V19a8 8 0 0 1 16 0v13z"/></svg>';
  $('#ratioPeople').innerHTML = Array.from({ length: 10 }, (_, i) =>
    `<li class="${i < 7 ? 'h' : 'd'}" style="--i:${i}">${i < 7 ? person : demon}</li>`).join('');

  /* =========================================================
     カーソル & クリック魔法陣
     ========================================================= */
  const fx = $('#fxLayer');
  function burst(x, y, color = 'mc--pink') {
    if (reduce) return;
    const b = document.createElement('div');
    b.className = 'fx-burst';
    b.innerHTML = `<div class="mc ${color}"></div>`;
    b.style.left = x + 'px'; b.style.top = y + 'px';
    fx.appendChild(b);
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('span');
      s.className = 'fx-spark';
      const a = Math.PI * 2 * i / 8, d = 40 + Math.random() * 30;
      s.style.cssText = `left:${x}px;top:${y}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
      fx.appendChild(s);
      setTimeout(() => s.remove(), 750);
    }
    setTimeout(() => b.remove(), 850);
  }
  addEventListener('pointerdown', e => {
    if (e.target.closest('#rgField')) return;     // リズムゲーム内は専用演出
    burst(e.clientX, e.clientY);
  });

  /* =========================================================
     フルページ制御
     ========================================================= */
  const pages = $$('.page');
  const trans = $('#trans');
  const tNum = $('#transNum'), tEn = $('#transEn'), tTitle = $('#transTitle');
  const pagerBtns = $$('#pager button');
  const navLinks = $$('.header__nav > a');
  let current = 0, busy = false;
  pages.forEach(p => (p.dataset.step = 0));

  function setIndicators(i) {
    pagerBtns.forEach((b, k) => b.classList.toggle('is-current', k === i));
    navLinks.forEach(a => a.classList.toggle('is-current', +a.dataset.target === i));
    const id = pages[i].id;
    document.body.classList.toggle('on-light', (id === 'character' && innerWidth > 768) || id === 'top');
    document.body.classList.toggle('on-pink', id === 'start');
    history.replaceState(null, '', '#' + id);
  }

  function show(i) {
    pages.forEach((p, k) => {
      p.classList.toggle('is-active', k === i);
      if (k !== i) { p.classList.remove('is-shown'); p.dataset.step = 0; }
    });
    $('.page__inner', pages[i]).scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => pages[i].classList.add('is-shown')));
    current = i;
    setIndicators(i);
    if (pages[i].id !== 'rhythm') rhythm.stop();
    if (pages[i].id === 'game') { setSlide(0); auto(); }
  }

  async function goTo(i) {
    if (busy || i === current || i < 0 || i >= pages.length) return;

    /* TOPへはアニメーションなしで切り替え */
    if (i === 0) { show(0); return; }

    busy = true;
    const dirUp = i < current;
    const p = pages[i];
    tNum.textContent = String(i).padStart(2, '0');       // ストーリー = 01
    tEn.textContent = p.dataset.en;
    tTitle.textContent = p.dataset.title;
    split(tTitle);

    trans.className = 'trans is-run';
    void trans.offsetWidth;
    trans.classList.add('phase-in');                     // 魔法陣が描かれる
    await wait(700);
    trans.classList.add('show-title');                   // 次ページの見出し
    await wait(950);
    show(i);
    if (dirUp && p.dataset.steps) p.dataset.step = p.dataset.steps;
    trans.classList.add('hide-title');
    await wait(250);
    trans.classList.remove('phase-in');
    trans.classList.add('phase-out');                    // 魔法陣が弾けて開く
    await wait(1000);
    trans.className = 'trans';
    await wait(120);
    busy = false;
  }

  function step(dir) {
    const p = pages[current];
    const max = +(p.dataset.steps || 0), s = +p.dataset.step;
    if (dir > 0 && s < max) { p.dataset.step = s + 1; lock(1100); return true; }
    if (dir < 0 && s > 0) { p.dataset.step = s - 1; lock(1100); return true; }
    return false;
  }
  async function lock(ms) { busy = true; await wait(ms); busy = false; }
  function move(dir) {
    if (busy || !pages[current].classList.contains('is-shown')) return;
    if (step(dir)) return;
    goTo(current + dir);
  }

  let lastInnerScroll = 0;
  $$('.page__inner').forEach(el => el.addEventListener('scroll', () => (lastInnerScroll = Date.now()), { passive: true }));
  function canInnerScroll(dir) {
    const el = $('.page__inner', pages[current]);
    if (getComputedStyle(el).overflowY === 'hidden' || el.scrollHeight - el.clientHeight < 4) return false;
    return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
  }

  let wheelAcc = 0, wheelTimer;
  addEventListener('wheel', e => {
    const dir = Math.sign(e.deltaY);
    if (!dir || e.target.closest('input[type=range]')) return;
    if (canInnerScroll(dir)) return;
    if (Date.now() - lastInnerScroll < 350) return;
    e.preventDefault();
    if (busy) { wheelAcc = 0; return; }
    wheelAcc += e.deltaY;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => (wheelAcc = 0), 200);
    if (Math.abs(wheelAcc) > 40) { wheelAcc = 0; move(dir); }
  }, { passive: false });

  let tY = null, tStart = 0;
  addEventListener('touchstart', e => {
    if (e.target.closest('input[type=range],#rgField')) { tY = null; return; }
    tY = e.touches[0].clientY; tStart = $('.page__inner', pages[current]).scrollTop;
  }, { passive: true });
  addEventListener('touchend', e => {
    if (tY === null) return;
    const dy = tY - e.changedTouches[0].clientY; tY = null;
    if (Math.abs(dy) < 50) return;
    const dir = dy > 0 ? 1 : -1;
    if ($('.page__inner', pages[current]).scrollTop !== tStart || canInnerScroll(dir)) return;
    move(dir);
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea')) return;
    if (pages[current].id === 'rhythm' && (e.key === ' ' || e.key === 'Enter')) return; // ゲーム操作
    const k = e.key;
    if (['ArrowDown', 'PageDown', ' '].includes(k)) { if (!canInnerScroll(1)) { e.preventDefault(); move(1); } }
    else if (['ArrowUp', 'PageUp'].includes(k)) { if (!canInnerScroll(-1)) { e.preventDefault(); move(-1); } }
    else if (k === 'Home') goTo(0);
    else if (k === 'End') goTo(pages.length - 1);
  });

  const gnav = $('#gnav'), burger = $('#burger');
  $$('.js-nav, #pager button, .cta__nav button').forEach(el => el.addEventListener('click', e => {
    e.preventDefault();
    gnav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false');
    goTo(+el.dataset.target);
  }));
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', gnav.classList.toggle('is-open')));

  const langBtn = $('#langBtn'), langList = $('#langList');
  langBtn.addEventListener('click', e => { e.stopPropagation(); langBtn.setAttribute('aria-expanded', langList.classList.toggle('is-open')); });
  $$('button', langList).forEach(b => b.addEventListener('click', () => {
    if (b.dataset.lang === 'EN') toast('English version is coming soon.');
  }));
  document.addEventListener('click', () => { langList.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false'); });

  const toastEl = $('#toast'); let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-show'), 2200);
  }
  $$('.js-share').forEach(btn => btn.addEventListener('click', async () => {
    const data = { title: document.title, url: location.href.split('#')[0] };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url); toast('URLをコピーしました');
    } catch (_) {}
  }));
  $$('.store').forEach(a => a.addEventListener('click', e => {
    if (a.getAttribute('href') === '#') { e.preventDefault(); toast('ストアURLを設定してください'); }
  }));

  /* =========================================================
     02 世界観：魔力ゲージ
     ========================================================= */
  const corrupt = $('#corrupt'), range = $('#manaRange'), out = $('#manaOut');
  const state = $('#corruptState'), disp = $('#corruptDisp'), purifyBtn = $('#purifyBtn');
  const STATES = [
    [0, '魔人 ― 理性を保っている'],
    [35, '侵食 ― 魔力が体を蝕みはじめた…'],
    [70, '暴走寸前 ― 意識が遠のいていく…'],
    [100, '魔物化 ― 理性を失い、元には戻れない']
  ];
  function setMana(v) {
    v = Math.max(0, Math.min(100, +v || 0));
    corrupt.style.setProperty('--p', v);
    out.textContent = v;
    disp.setAttribute('scale', (v / 100) * 28);
    state.textContent = STATES.filter(s => v >= s[0]).pop()[1];
    corrupt.classList.toggle('is-monster', v >= 100);
    purifyBtn.disabled = v < 100;
  }
  range.addEventListener('input', () => setMana(range.value));
  purifyBtn.addEventListener('click', () => {
    corrupt.classList.remove('is-purifying'); void corrupt.offsetWidth;
    corrupt.classList.add('is-purifying');
    state.textContent = '浄化 ― 主人公の力が魔物を魔人に戻していく…';
    purifyBtn.disabled = true;
    let v = 100;
    const t = setInterval(() => {
      v -= 4; range.value = Math.max(v, 0); setMana(range.value);
      if (v <= 0) { clearInterval(t); state.textContent = '魔人 ― 理性を取り戻した！'; }
    }, 40);
  });
  setMana(0);

  /* =========================================================
     03 キャラクター
     ========================================================= */
  const CHARAS = [
    { name: 'タールズ', en: 'TARLES', role: '「主人公の味方」',
      desc: '男性キャラクターとしては最初の仲間。飄々としており、主人公を導く立場。先輩、身近にいる強者のようなポジション。重要な情報を握っている…<br>軽薄なように見えるが、基本的には主人公の思想に賛同しており、主人公の味方をしている。<br>５キャラクターの中で唯一第三形態になっても理性を保っているキャラクター。',
      spec: [['身長', '181cm'], ['年齢', '青年'], ['性別', '男']],
      img: 'img/chara_tarles.png', icon: 'img/icon_1.png', mc: 'tarles', theme: '#109463', theme2: '#65b796', bgL: '#f0fff9' },
    { name: 'オクトメル', en: 'OCTOMEL', role: '「等身大の少女のようなキャラ性」',
      desc: '元気いっぱいな女の子。新しいものや楽しいことがすき。よくいたずらをして大人に怒られているようなキャラクター。シリウスと仲が良い。<br>流されやすい性格で、少々危険を顧みず危なっかしいところがある。戦いを遊びととらえており、戦いや魔法に対するあまり抵抗がない。',
      spec: [['身長', '160cm'], ['年齢', '少女'], ['性別', '女']],
      img: 'img/chara_octomel.png', icon: 'img/icon_2.png', mc: 'octomel', theme: '#ac20d7', theme2: '#c25ae2', bgL: '#fcf2ff' },
    { name: 'ピィ・グランド', en: 'PII GRAND', role: '「由緒正しい絵柄の男性」',
      desc: 'その家の中では落ちこぼれであり、伝統としてその家の男性に与えられる宝石も粗削りなものしか与えられなかった。<br>争いは好まず、主人公たちにも敵対していない。<br>自身の力をふるうことは好まないが、魔法とそれに伴う音楽を愛している。',
      spec: [['身長', '174cm'], ['年齢', '青年'], ['性別', '男']],
      img: 'img/chara_pii.png', icon: 'img/icon_3.png', mc: 'pii', theme: '#864b3f', theme2: '#884d42', bgL: '#fff3f1' },
    { name: 'シリウス', en: 'SIRIUS', role: '「最初に仲間になるキャラクター」',
      desc: '魔法を使うことを楽しんでおり、天性の魔法の才能がある。まだあまり魔法についても詳しくなく、魔法を使うリスクについて理解が薄い。少し人見知りをする傾向はありつつも元気いっぱいな性格。<br>主人公の相棒として一緒に戦う、ヒロインポジションのキャラクター。',
      spec: [['身長', '153cm'], ['年齢', '幼い'], ['性別', '女']],
      img: 'img/chara_sirius.png', icon: 'img/icon_4.png', mc: 'sirius', theme: '#f20e0e', theme2: '#f20404', bgL: '#fff0f0', card: true },
    { name: 'ハヤ・ジュリー', en: 'HAYA JULIE', role: '「重要な情報を握っている立場」',
      desc: '男性キャラクターとしては最初の仲間。飄々としており、主人公を導く立場。先輩、身近にいる強者のようなポジション。<br>軽薄なように見えるが、基本的には主人公の思想に賛同しており、主人公の味方をしている。<br>５キャラクターの中で唯一第三形態になっても理性を保っているキャラクター。',
      spec: [['身長', '203cm'], ['年齢', '少姉'], ['性別', '女']],
      img: null, icon: null, mc: 'haya', theme: '#111111', theme2: '#65b796', bgL: '#f0fff9' }
  ];
  // 画像の先読み
  CHARAS.forEach(c => { [c.img, `img/mc_${c.mc}.png`].forEach(s => { if (s) { const i = new Image(); i.src = s; } }); });

  const chara = $('#chara'), list = $('#charaList');
  const cName = $('#charaName'), cRole = $('#charaRole'), cDesc = $('#charaDesc'), cSpec = $('#charaSpec');
  const cImg = $('#charaImg'), cShadow = $('#charaShadow'), cBig = $('#charaBig'), cWrap = $('#charaWrap');
  let cIdx = 0, cBusy = false;

  list.innerHTML = CHARAS.map((c, i) =>
    `<li><button type="button" data-i="${i}" aria-label="${c.name}">${c.icon ? `<img src="${c.icon}" alt="">` : ''}</button></li>`).join('');
  const cBtns = $$('button', list);

  function renderChara(c) {
    cName.textContent = c.name; cRole.textContent = c.role; cDesc.innerHTML = c.desc;
    cSpec.innerHTML = c.spec.map(([k, v]) => `<dt>${k}</dt><dd>：${v}</dd>`).join('');
    cBig.textContent = c.en;
    chara.style.setProperty('--theme', c.theme);
    chara.style.setProperty('--theme2', c.theme2);
    chara.style.setProperty('--bgL', c.bgL);
    chara.style.setProperty('--mcimg', `url(img/mc_${c.mc}.png)`);
    if (c.img) { cImg.src = c.img; cShadow.src = c.img; }
    cImg.alt = c.name;
    cWrap.classList.toggle('is-card', !!c.card);
    cWrap.classList.toggle('is-unknown', !c.img);
    cBtns.forEach((b, k) => { b.classList.toggle('is-current', k === cIdx); b.setAttribute('aria-pressed', k === cIdx); });
  }
  async function setChara(i) {
    i = (i + CHARAS.length) % CHARAS.length;
    if (cBusy || i === cIdx) return;
    cBusy = true;
    chara.classList.add('is-changing');
    await wait(420);
    cIdx = i; renderChara(CHARAS[i]);
    chara.classList.remove('is-summon'); void chara.offsetWidth;
    chara.classList.add('is-summon');                    // 足元に魔法陣を召喚
    await wait(160);
    chara.classList.remove('is-changing');
    await wait(1200);
    chara.classList.remove('is-summon');
    cBusy = false;
  }
  renderChara(CHARAS[0]);
  cBtns.forEach(b => b.addEventListener('click', () => setChara(+b.dataset.i)));
  $('#charaPrev').addEventListener('click', () => setChara(cIdx - 1));
  $('#charaNext').addEventListener('click', () => setChara(cIdx + 1));

  const visual = $('#charaVisual'), bigmc = $('.chara__bigmc'), rays = $('.chara__rays');
  if (fine && !reduce) {
    chara.addEventListener('mousemove', e => {
      const r = chara.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      visual.style.translate = `${x * -18}px ${y * -10}px`;
      cShadow.style.translate = `${x * 14}px ${y * 8}px`;
      bigmc.style.marginLeft = `${x * 30}px`;
      rays.style.translate = `${x * 12}px ${y * 8}px`;
    });
    chara.addEventListener('mouseleave', () => {
      visual.style.translate = cShadow.style.translate = rays.style.translate = ''; bigmc.style.marginLeft = '';
    });
  }

  /* =========================================================
     04 ゲーム画面スライド
     ========================================================= */
  const slides = $$('#slides li'), thumbs = $$('#thumbs button');
  let sIdx = 0, sTimer;
  function setSlide(i) {
    sIdx = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-current', k === sIdx));
    thumbs.forEach((t, k) => t.classList.toggle('is-current', k === sIdx));
  }
  function auto() { clearInterval(sTimer); sTimer = setInterval(() => setSlide(sIdx + 1), 5000); }
  thumbs.forEach(t => t.addEventListener('click', () => { setSlide(+t.dataset.i); auto(); }));
  auto();

  /* =========================================================
     05 魔法陣リズム体験
     ========================================================= */
  const rhythm = (() => {
    const root = $('#rg'), field = $('#rgField'), ringsBox = $('#rgRings');
    const judgeEl = $('#rgJudge'), comboEl = $('#rgCombo'), startBtn = $('#rgStart');
    const elScore = $('#rgScore'), elMax = $('#rgMax'), elPerfect = $('#rgPerfect'), elMiss = $('#rgMiss');
    const BPM = 120, BEAT = 60000 / BPM, APPROACH = 1400, NOTES = 32;
    let notes = [], t0 = 0, raf = 0, playing = false, score = 0, combo = 0, max = 0, perfect = 0, miss = 0;
    let ctx = null;

    function tone(freq, dur = .12, type = 'sine', vol = .15) {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dur);
        o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
      } catch (_) {}
    }
    const SCALE = [523, 587, 659, 784, 880, 1047];

    function makeChart() {
      const arr = []; let beat = 2;
      while (arr.length < NOTES) {
        arr.push({ t: beat * BEAT, hit: false, el: null });
        beat += [1, 1, .5, 1, 2][arr.length % 5];
      }
      return arr;
    }
    function judge(text) {
      judgeEl.textContent = text;
      judgeEl.classList.remove('pop'); void judgeEl.offsetWidth; judgeEl.classList.add('pop');
      comboEl.textContent = combo > 1 ? `${combo} COMBO` : '';
      elScore.textContent = score; elMax.textContent = max; elPerfect.textContent = perfect; elMiss.textContent = miss;
    }
    function frame() {
      const now = performance.now() - t0;
      notes.forEach(n => {
        if (n.hit) return;
        const d = n.t - now;
        if (d < APPROACH && d > -200) {
          if (!n.el) { n.el = document.createElement('div'); n.el.className = 'rg-ring'; ringsBox.appendChild(n.el); }
          const s = 1 + Math.max(d, 0) / APPROACH * 1.0;   // 2倍 → 1倍
          n.el.style.transform = `scale(${s})`;
          n.el.style.opacity = Math.min(1, (APPROACH - d) / 400);
        }
        if (d < -160) {                                     // 見逃し
          n.hit = true; n.el && n.el.remove(); combo = 0; miss++; judge('MISS');
        }
      });
      if (notes.every(n => n.hit)) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }
    function hit() {
      if (!playing) return;
      const now = performance.now() - t0;
      const n = notes.find(x => !x.hit && Math.abs(x.t - now) < 160);
      field.classList.remove('is-hit'); void field.offsetWidth; field.classList.add('is-hit');
      const fxr = document.createElement('div'); fxr.className = 'rg-note-hit'; field.appendChild(fxr); setTimeout(() => fxr.remove(), 420);
      if (!n) { tone(200, .06, 'triangle', .05); return; }
      n.hit = true; n.el && n.el.remove();
      const diff = Math.abs(n.t - now);
      combo++; max = Math.max(max, combo);
      if (diff < 60) { perfect++; score += 300 + combo * 10; judge('PERFECT'); tone(SCALE[combo % SCALE.length], .18, 'sine'); }
      else { score += 100 + combo * 5; judge('GOOD'); tone(SCALE[combo % SCALE.length] / 2, .12, 'triangle'); }
    }
    function start() {
      stop(); notes = makeChart();
      score = combo = max = perfect = miss = 0; judge('READY');
      playing = true; root.classList.add('is-playing');
      t0 = performance.now();
      // ガイドのメトロノーム
      tone(880, .08); setTimeout(() => tone(880, .08), BEAT);
      raf = requestAnimationFrame(frame);
      field.focus({ preventScroll: true });
    }
    function finish() {
      playing = false; root.classList.remove('is-playing');
      const rank = perfect >= NOTES * .8 ? 'S' : score > NOTES * 250 ? 'A' : score > NOTES * 120 ? 'B' : 'C';
      judge(`RANK ${rank}`); startBtn.textContent = 'RETRY';
      tone(1047, .3); setTimeout(() => tone(1319, .4), 150);
    }
    function stop() {
      cancelAnimationFrame(raf); playing = false; root.classList.remove('is-playing');
      ringsBox.innerHTML = '';
    }
    startBtn.addEventListener('click', e => { e.stopPropagation(); start(); });
    field.addEventListener('pointerdown', e => { if (!e.target.closest('#rgStart')) hit(); });
    addEventListener('keydown', e => {
      if (pages[current] && pages[current].id === 'rhythm' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        if (playing) hit(); else if (e.key === 'Enter' || document.activeElement === field) start();
      }
    });
    return { stop };
  })();

  /* =========================================================
     オープニング
     ========================================================= */
  const loader = $('#loader'), pct = $('#loaderPct');
  const imgs = ['img/logo_color.png', 'img/mc_pink.png', 'img/top_kv.jpg', 'img/chara_tarles.png'];
  let loaded = 0;
  const minTime = wait(1700);
  const loads = Promise.all(imgs.map(src => new Promise(r => {
    const im = new Image(); im.onload = im.onerror = () => { loaded++; r(); }; im.src = src;
  })));
  let shown = 0;
  const pctT = setInterval(() => {
    const target = Math.round(loaded / imgs.length * 100);
    shown = Math.min(target, shown + 3 + Math.random() * 6 | 0); pct.textContent = shown;
  }, 40);
  Promise.all([minTime, loads]).then(async () => {
    clearInterval(pctT); pct.textContent = 100;
    await wait(250);
    loader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    const start = Math.max(0, pages.findIndex(p => '#' + p.id === location.hash));
    show(start);
  });
  // 初期状態（ローダー裏で）
  pages.forEach((p, k) => p.classList.toggle('is-active', k === 0));
  setIndicators(0);
})();
