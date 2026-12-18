/* Guagua — a small pixel-cat pet for the Personal page.
   Sprites and the pose-aware state machine are ported from the desktop pet
   (assets/pet/pet.json: sheets, frame timings, pose-distance table). */
(function () {
  'use strict';

  const SHEET_PX = 66;
  const WALK_PLANT_INTERVAL = 8, WALK_HALF_STRIDE_PX = 16, WALK_SETTLE_MS = 120, WALK_MIN_HALF_CYCLE_MS = 440;

  // state -> [next, weight]; weights are scaled by how close the poses are
  const TABLE = {
    idle: [['walk', .23], ['yawn', .04], ['tail-swish', .12], ['head-tilt', .10], ['ear-perk', .10], ['sniff', .09],
      ['knead', .14], ['stretch', .12], ['meow', .04], ['crossed-paws', .08], ['penguin-sit', .06], ['paw-wave', .10],
      ['tap-yarn-ball', .12], ['groom', .08], ['butt-up-peek', .05], ['melting-in-a-box', .04], ['upside-down-peek', .04]],
    yawn: [['doze-sitting', .45], ['idle', .40], ['stretch', .15]],
    'doze-sitting': [['SLEEP', .85], ['idle', .15]],
    stretch: [['walk', .35], ['sniff', .10], ['idle', .55]],
    walk: [['sniff', .25], ['stretch', .15], ['tap-yarn-ball', .10], ['walk', .03], ['idle', .47]],
    sniff: [['walk', .30], ['tap-yarn-ball', .20], ['stretch', .10], ['idle', .40]],
    'tap-yarn-ball': [['pounce', .30], ['walk', .15], ['sniff', .10], ['idle', .45]],
    pounce: [['belly-roll', .30], ['stretch', .30], ['idle', .40]],
    'belly-roll': [['stretch', .50], ['walk', .20], ['idle', .30]],
    knead: [['doze-sitting', .35], ['idle', .65]],
    'tail-swish': [['idle', .65], ['walk', .35]],
    'head-tilt': [['idle', .55], ['ear-perk', .20], ['meow', .25]],
    'ear-perk': [['idle', .50], ['head-tilt', .25], ['sniff', .25]],
    groom: [['idle', .80], ['ear-perk', .20]],
    meow: [['idle', .85], ['ear-perk', .15]],
    'paw-wave': [['idle', 1]],
    'crossed-paws': [['idle', .6], ['doze-sitting', .4]],
    'penguin-sit': [['idle', 1]],
    'butt-up-peek': [['idle', 1]],
    'melting-in-a-box': [['idle', .6], ['doze-sitting', .4]],
    'upside-down-peek': [['idle', 1]],
    // the real Guagua, peeking over the counter (video): "waiting for you"
    'peek-in': [['peek-meow', .70], ['look-up', .30]],
    'peek-meow': [['look-up', 1]],
    'look-up': [['tongue-meow', .45], ['stargaze', .35], ['look-down', .20]],
    'tongue-meow': [['look-down', .50], ['stargaze', .50]],
    'look-down': [['rise-up', 1]],
    'rise-up': [['stargaze', .60], ['look-up', .40]],
    stargaze: [['_unduck', .70], ['look-up', .30]],
  };
  const DWELL = { // [kind, lo, hi]; default is one loop
    idle: ['secs', 4, 8], knead: ['loops', 1, 2], 'tail-swish': ['loops', 2, 3], sniff: ['loops', 1, 2], sleep: ['secs', 40, 120],
  };
  const SLEEP_POSES = ['sleep', 'sleep-loaf', 'sleep-on-side', 'sleep-chin-on-paws', 'sleep-sploot', 'sleep-tail-hug', 'sleep-paw-over-eyes', 'sleep-belly-up'];
  const SLEEPERS = new Set(SLEEP_POSES);
  const PEEKS = new Set(['peek-in', 'peek-meow', 'look-up', 'tongue-meow', 'look-down', 'rise-up', 'stargaze']);
  const FX = { _duck: .55, _hide: 1.0, _unduck: .9, _emerge: .8 };
  // optical size of a pose as a whole: [magnification, source x, source floor y, target floor y]
  const POSE_FIT = {
    walk: [1.055, 33, 58, 58], trot: [1.04, 33, 58, 58], sniff: [1.08, 33, 57, 57], 'sleep-loaf': [1.24, 37, 55, 58],
    'sleep-on-side': [1.08, 33, 58, 58], 'sleep-sploot': [1.14, 33.5, 58, 58], 'sleep-paw-over-eyes': [1.06, 33, 57, 58],
    'sleep-belly-up': [1.07, 33, 57, 58],
  };
  const GROUP = {};
  'idle meow tail-swish yawn ear-perk head-tilt paw-wave doze-sitting penguin-sit'.split(' ').forEach(n => GROUP[n] = 'sit');
  'knead crossed-paws sleep sleep-chin-on-paws sleep-tail-hug'.split(' ').forEach(n => GROUP[n] = 'loaf');
  'walk trot sniff stretch pounce tap-yarn-ball butt-up-peek belly-roll'.split(' ').forEach(n => GROUP[n] = 'side');
  'sleep-on-side sleep-belly-up sleep-sploot sleep-loaf sleep-paw-over-eyes upside-down-peek'.split(' ').forEach(n => GROUP[n] = 'lie');
  GROUP['melting-in-a-box'] = 'box';
  PEEKS.forEach(n => GROUP[n] = 'peek');
  GROUP.groom = 'sit';
  // Any pose change routes through hub poses (sit - loaf - lie, sit - side, loaf - box). Each hop is a
  // squash-through: the old pose is compressed toward the midpoint of the two silhouettes, then the new
  // pose grows out of it, so two poses are never drawn on top of each other.
  const HUBS = { sit: ['idle', 0], loaf: ['knead', 0], lie: ['sleep-on-side', 0], side: ['walk', 0], box: ['melting-in-a-box', 0] };
  const EDGES = { sit: ['loaf', 'side'], loaf: ['sit', 'lie', 'side', 'box'], lie: ['loaf'], side: ['sit', 'loaf'], box: ['loaf'] };
  function groupPath(a, b) {
    const prev = { [a]: null }, q = [a];
    while (q.length) {
      const g = q.shift();
      if (g === b) break;
      for (const n of EDGES[g] || []) if (!(n in prev)) { prev[n] = g; q.push(n); }
    }
    if (!(b in prev)) return null;
    const path = [];
    for (let g = b; g != null; g = prev[g]) path.unshift(g);
    return path;
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const ease = p => p * p * (3 - 2 * p);
  const choose = (items, weights) => {
    let t = weights.reduce((a, b) => a + b, 0) * Math.random();
    for (let i = 0; i < items.length; i++) { t -= weights[i]; if (t <= 0) return items[i]; }
    return items[items.length - 1];
  };

  function walkPosition(origin, target, speed, elapsed) { // cruise, then brake smoothly onto the target
    const distance = Math.abs(target - origin);
    const brake = Math.min(.35, 2 * distance / speed);
    const cruise = (distance - speed * brake / 2) / speed;
    if (elapsed >= cruise + brake) return [target, true];
    let traveled;
    if (elapsed <= cruise) traveled = speed * elapsed;
    else { const t = elapsed - cruise; traveled = speed * (cruise + t - t * t / (2 * brake)); }
    return [origin + Math.sign(target - origin) * traveled, false];
  }
  function walkPose(distance, traveled, scale, frameCount) {
    const halfSteps = Math.max(1, Math.round(distance / (WALK_HALF_STRIDE_PX * scale)));
    const frames = halfSteps * WALK_PLANT_INTERVAL;
    const phase = distance ? Math.min(1, traveled / distance) : 1;
    return Math.floor(phase * frames) % frameCount;
  }

  let dataPromise = null;
  function loadData() {
    if (!dataPromise) {
      dataPromise = fetch('assets/pet/pet.json?v=4').then(r => r.json()).then(D => {
        D.imgs = {};
        const load = k => new Promise(res => {
          const im = new Image();
          im.onload = () => { D.imgs[k] = im; res(); };
          im.onerror = () => res();
          im.src = D.sheets[k] + '?v=4';
        });
        // the base sheets gate start-up; the long sleep/quirk sheets follow in the background
        const rest = ['extra', 'quirky'];
        return Promise.all(['smooth', 'guagua', 'turn'].map(load)).then(() => { rest.forEach(load); return D; });
      });
    }
    return dataPromise;
  }

  class Pet {
    constructor(host, D) {
      this.host = host; this.D = D; this.L = D.anims; this.COST = D.costs;
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      host.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.facing = -1;
      this.state = 'idle'; this.prev = null; this.woke = false; this.sleepy = 0;
      this.idleRecent = []; this.sideRun = 0; this.queue = [];
      this.fi = 0; this.loops = 1; this.until = 0; this.nextAt = 0;
      this.x = 0; this.wOrigin = 0; this.wTarget = 0; this.speed = 80; this.wLast = null; this.wElapsed = 0; this.wFrameElapsed = 0; this.wSettleUntil = null;
      this.sink = 0; this.fx = null; this.fxSprite = 'idle'; this.afterHide = '_emerge';
      this.riseFrom = 0; this.riseT0 = 0; this.riseDur = 1;
      this.xf = null; this.cur = null; this.clicks = []; this.cool = {};
      this.lastInput = performance.now(); this.awaySince = null; this.hoverT0 = null; this.pointer = null;
      this.dirty = true; this.raf = 0; this.running = false;
      this.measure();
      this.x = Math.max(0, this.hi - 40 * this.k);
      this.bind();
      if (this.reduced) { this.enter('idle', {}, performance.now()); this.draw(); return; }
      this.enter('idle', {}, performance.now());
      this.start();
    }

    // ── geometry ──
    measure() {
      const w = this.host.clientWidth || 320;
      const s = w < 420 ? 2 : 3, dpr = window.devicePixelRatio || 1;
      this.ps = Math.max(1, Math.round(s * dpr)); this.k = this.ps / dpr; // css px per sprite pixel
      this.W = w; this.tile = SHEET_PX * this.k;
      this.lo = -10 * this.k; this.hi = Math.max(this.lo, w - this.tile + 10 * this.k);
      const hCss = 59 * this.k;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(59 * this.ps);
      this.canvas.style.width = w + 'px'; this.canvas.style.height = hCss + 'px';
      this.x = Math.min(Math.max(this.x, this.lo), this.hi);
      this.dirty = true;
    }

    bind() {
      this.ro = new ResizeObserver(() => { if (Math.abs(this.host.clientWidth - this.W) > 1) this.measure(); });
      this.ro.observe(this.host);
      this.onInput = () => { this.lastInput = performance.now(); };
      ['pointermove', 'keydown', 'scroll', 'touchstart'].forEach(e => window.addEventListener(e, this.onInput, { passive: true }));
      this.canvas.addEventListener('pointermove', e => { this.pointer = e; });
      this.canvas.addEventListener('pointerleave', () => { this.pointer = null; this.hoverT0 = null; });
      this.canvas.addEventListener('click', () => this.onClick());
      this.onVis = () => {
        if (document.hidden) this.stop();
        else { this.lastInput = performance.now(); this.start(); }
      };
      document.addEventListener('visibilitychange', this.onVis);
      this.io = new IntersectionObserver(es => { this.inView = es[0].isIntersecting; this.inView ? this.start() : this.stop(); });
      this.io.observe(this.host);
    }

    destroy() {
      this.stop(); this.ro.disconnect(); this.io.disconnect(); this.dead = true;
      ['pointermove', 'keydown', 'scroll', 'touchstart'].forEach(e => window.removeEventListener(e, this.onInput));
      document.removeEventListener('visibilitychange', this.onVis);
    }

    start() {
      if (this.running || this.dead || this.reduced || document.hidden) return;
      this.running = true; this.wLast = null;
      this.sense = setInterval(() => this.senseTick(), 300);
      const loop = now => {
        if (!this.running) return;
        if (!this.host.isConnected) return this.destroy();
        this.step(now);
        if (this.dirty) { this.draw(); this.dirty = false; }
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    stop() { this.running = false; cancelAnimationFrame(this.raf); clearInterval(this.sense); }

    // ── state machine ──
    closeness(a, b) {
      const c = (this.COST[a] || {})[b];
      let k = c == null ? 1 : Math.max(.4, Math.exp(-c / .30));
      if (GROUP[a] !== GROUP[b]) k *= .5;
      return k;
    }
    bridge(a, b) {
      const ga = GROUP[a], gb = GROUP[b];
      const c = ((this.COST[a] || {})[b]) || 0;
      if (!ga || !gb || ga === 'peek' || gb === 'peek') return c >= .2 ? 'step' : null;
      if (ga === gb) return c >= .2 ? 'path' : null;
      return groupPath(ga, gb) ? 'path' : 'step';
    }
    available(name) { const a = this.L[name]; return !!(a && this.D.imgs[a[0]]); }
    pick(cur, sleepy) {
      const items = [], ws = [];
      for (const [n, w0] of TABLE[cur]) {
        const tgt = n === 'SLEEP' ? 'sleep' : n;
        if (this.L[tgt] && !this.available(tgt)) continue;
        let w = w0;
        if (n === 'doze-sitting' || n === 'SLEEP') w *= 1 + 5 * sleepy;
        else if (n === 'walk' || n === 'tap-yarn-ball' || n === 'pounce') w *= 1 - .7 * sleepy;
        if (this.L[tgt]) w *= this.closeness(cur, tgt);
        if (cur === 'idle' && this.idleRecent.includes(n)) w *= .08;
        if (this.sideRun >= 3 && GROUP[cur] === 'side' && GROUP[tgt] !== 'side') w *= 4;
        items.push(n); ws.push(w);
      }
      return items.length ? choose(items, ws) : 'idle';
    }
    nextState(cur, sleepy) {
      if (SLEEPERS.has(cur)) return 'yawn';
      if (cur === 'yawn' && this.woke) return 'stretch';
      const n = this.pick(cur, sleepy);
      if (n === 'SLEEP') {
        const pool = (Math.random() < .85 ? SLEEP_POSES.slice(0, 6) : SLEEP_POSES).filter(p => this.available(p));
        return pool.length ? pool[rint(0, pool.length - 1)] : 'idle';
      }
      return n;
    }

    frameCount(name) { return this.L[name][2]; }
    frameMs() {
      const a = this.L[this.state]; let d = a[3][Math.min(this.fi, a[2] - 1)];
      if (SLEEPERS.has(this.state)) d *= 1.5;
      return Math.max(30, d);
    }
    schedule(now, ms) { if (this.xf || this.riseFrom) ms = Math.min(ms, 33); this.nextAt = now + ms; }

    enter(name, o = {}, now = performance.now()) {
      if (name === 'ear-scratch') name = 'ear-perk'; // ear-scratch still has the tail crossing the head
      const prev = this.state;
      this.prev = prev; this.state = name; this.woke = !!o.woke; this.fi = 0;
      this.xf = null; this.wSettleUntil = null; this.riseFrom = 0; this.dirty = true;
      if (name in FX) {
        this.fx = [name, now, FX[name] * 1000];
        this.fxSprite = name === '_unduck' ? 'stargaze' : 'idle';
        this.sink = (name === '_hide' || name === '_emerge') ? 1 : 0;
        return this.schedule(now, 30);
      }
      this.fx = null;
      if (!this.available(name)) return this.enter('idle', {}, now);
      let br = this.L[prev] && name !== 'peek-in' ? this.bridge(prev, name) : null;
      if (prev === 'walk' && name === 'sniff') br = 'step';
      if (this.cur && br === 'path') {
        const seq = this.buildPath(prev, name);
        if (seq.length) this.xf = { seq, t0: now, dur: seq.length * 55, kind: 'path' };
      } else if (this.cur && br) {
        this.xf = { old: this.cur, t0: now, dur: 75, kind: 'step' };
      }
      const d = DWELL[SLEEPERS.has(name) ? 'sleep' : name];
      if (name === 'walk') this.startWalk(o.target, now);
      else if (d && d[0] === 'secs') { this.until = now + rnd(d[1], d[2]) * 1000; this.loops = 0; }
      else { this.until = 0; this.loops = d ? rint(d[1], d[2]) : 1; }
      if (name === 'peek-in') { this.riseFrom = 1; this.riseT0 = now; this.riseDur = 1300; }
      this.schedule(now, name === 'walk' || this.xf ? 16 : this.frameMs());
    }

    startWalk(target, now) {
      const maxLeg = Math.round(180 * this.k / 3 * 1.2);
      let tx = this.x;
      if (target == null) {
        const lo = Math.max(this.lo, this.x - maxLeg), hi = Math.min(this.hi, this.x + maxLeg);
        for (let i = 0; i < 8; i++) {
          tx = rnd(lo, hi);
          if (Math.abs(tx - this.x) > Math.min(maxLeg / 2, (this.hi - this.lo) / 3)) break;
        }
      } else tx = Math.min(this.hi, Math.max(this.lo, target));
      this.wOrigin = this.x; this.wTarget = tx;
      this.wLast = this.xf ? null : now; this.wElapsed = this.wFrameElapsed = 0;
      if (Math.abs(tx - this.x) > 1) this.facing = tx > this.x ? 1 : -1;
      const cycle = Math.max(WALK_MIN_HALF_CYCLE_MS, this.L.walk[3].slice(0, WALK_PLANT_INTERVAL).reduce((a, b) => a + b, 0));
      this.speed = WALK_HALF_STRIDE_PX * this.k * 1000 / cycle;
      this.loops = 0; this.until = 0;
    }

    step(now) {
      if (this.state === 'walk' && !this.xf) return this.tickWalk(now);
      if (now < this.nextAt) {
        if (this.fx || this.xf || this.riseFrom) this.dirty = true; // animated offsets
        return;
      }
      this.tick(now);
    }

    tick(now) {
      if (this.fx) {
        const [kind, t0, dur] = this.fx;
        const p = Math.min(1, (now - t0) / dur);
        if (kind === '_duck' || kind === '_unduck') this.sink = ease(p);
        else if (kind === '_emerge') this.sink = 1 - ease(p);
        this.dirty = true;
        if (p < 1) return this.schedule(now, 30);
        if (kind === '_duck') { this.afterHide = '_emerge'; this.enter('_hide', {}, now); }
        else if (kind === '_unduck') { this.afterHide = '_emerge'; this.enter('_hide', {}, now); }
        else if (kind === '_hide') this.enter(this.afterHide, {}, now);
        else if (kind === '_emerge') { this.queue = ['head-tilt', 'ear-perk']; this.enter('ear-perk', {}, now); }
        else this.enter('idle', {}, now);
        return;
      }
      if (this.xf && now - this.xf.t0 >= this.xf.dur) { this.xf = null; if (this.state === 'walk') this.wLast = now; }
      if (this.riseFrom && now - this.riseT0 >= this.riseDur) this.riseFrom = 0;
      if (this.xf) { this.dirty = true; return this.schedule(now, 16); }
      if (this.state === 'walk') return this.tickWalk(now);
      const cnt = this.frameCount(this.state);
      this.fi++;
      if (this.fi >= cnt) {
        this.fi = 0;
        if (this.until) { if (now >= this.until) return this.advance(now); }
        else if (--this.loops <= 0) return this.advance(now);
      }
      this.dirty = true;
      this.schedule(now, this.frameMs());
    }

    tickWalk(now) {
      if (this.wSettleUntil != null) {
        if (now >= this.wSettleUntil) return this.advance(now);
        return;
      }
      const dt = this.wLast != null ? Math.min((now - this.wLast) / 1000, .10) : 0;
      this.wLast = now; this.wElapsed += dt;
      const [x, arrived] = walkPosition(this.wOrigin, this.wTarget, this.speed, this.wElapsed);
      this.x = x;
      this.fi = walkPose(Math.abs(this.wTarget - this.wOrigin), Math.abs(x - this.wOrigin), this.k, this.frameCount('walk'));
      if (arrived) this.wSettleUntil = now + WALK_SETTLE_MS;
      this.dirty = true;
    }

    advance(now) {
      const cur = this.state, idle = (now - this.lastInput) / 1000;
      if (SLEEPERS.has(cur) && this.awaySince != null && idle > 30) return this.enter(cur, {}, now); // keep sleeping while you are away
      if (SLEEPERS.has(cur)) this.sleepy = 0;
      else if (cur === 'yawn') this.sleepy = Math.min(1, this.sleepy + .09);
      else this.sleepy = Math.min(1, this.sleepy + .02);
      const h = new Date().getHours(), base = (h >= 23 || h < 6) ? .30 : 0;
      const sl = Math.max(base, idle < 60 ? Math.min(this.sleepy, .25) : this.sleepy);
      if (this.queue.length) {
        const nxt = this.queue.shift();
        return this.enter(nxt, { woke: nxt === 'stretch' && this.woke }, now);
      }
      if (SLEEPERS.has(cur)) return this.enter('yawn', { woke: true }, now);
      this.sideRun = GROUP[cur] === 'side' ? this.sideRun + 1 : 0;
      const nxt = this.nextState(cur, sl);
      if (cur === 'idle') this.idleRecent = [nxt, ...this.idleRecent.filter(p => p !== nxt)].slice(0, 3);
      this.enter(nxt, { woke: this.woke && cur === 'yawn' }, now);
    }

    // ── events ──
    busy() { return !!this.fx || PEEKS.has(this.state) || this.wSettleUntil != null || !!this.xf; }
    asleep() { return SLEEPERS.has(this.state) || this.state === 'doze-sitting'; }
    cooldown(key, secs) {
      const now = performance.now();
      if (now < (this.cool[key] || 0)) return false;
      this.cool[key] = now + secs * 1000; return true;
    }
    script(first, ...rest) { this.queue = rest; this.enter(first); }

    onClick() {
      const now = performance.now();
      this.lastInput = now;
      if (this.asleep()) { this.queue = []; return this.enter('yawn', { woke: true }, now); }
      if (PEEKS.has(this.state)) { this.queue = ['_unduck']; return this.enter('tongue-meow', {}, now); }
      if (this.busy()) return;
      this.clicks = this.clicks.filter(t => now - t < 3000); this.clicks.push(now);
      if (this.clicks.length >= 3) { this.clicks = []; return this.script('knead', 'idle'); }
      const react = ['ear-perk', 'head-tilt', 'meow', 'paw-wave'].filter(n => this.available(n));
      if (react.length) this.script(react[rint(0, react.length - 1)]);
    }

    goHome() {
      const target = this.hi - 16 * this.k;
      this.queue = ['sleep-loaf'];
      this.enter('walk', { target });
    }

    senseTick() {
      const now = performance.now(), idle = (now - this.lastInput) / 1000;
      const asleep = this.asleep();
      if (this.awaySince != null && idle < 2) {           // you are back
        const away = (now - this.awaySince) / 1000; this.awaySince = null;
        if (asleep) { this.queue = []; return this.enter('yawn', { woke: true }, now); }
        if (PEEKS.has(this.state)) { this.queue = ['_unduck']; return this.enter('tongue-meow', {}, now); }
        if (away > 180 && !this.busy()) this.script('meow');
        return;
      }
      if (idle > 45 && this.awaySince == null) this.awaySince = now - idle * 1000;
      if (idle > 240 && !asleep && !this.busy() && this.cooldown('sleep', 600)) return this.goHome();
      if (idle > 60 && idle < 230 && this.state === 'idle' && !this.busy() && this.available('head-tilt') && this.cooldown('peek', 420)) {
        return this.enter('_duck', {}, now);
      }
      if (idle >= 30 || this.busy() || asleep) return;
      if (this.pointer && ['idle', 'tail-swish', 'sniff', 'crossed-paws'].includes(this.state)) { // cursor lingers on the cat
        this.hoverT0 = this.hoverT0 || now;
        if (now - this.hoverT0 > 2500 && this.cooldown('greet', 45)) {
          const last = ['paw-wave', 'tap-yarn-ball'].filter(n => this.available(n));
          this.script('ear-perk', 'head-tilt', last[rint(0, last.length - 1)] || 'idle');
        }
      } else this.hoverT0 = null;
    }

    // ── pose bridges ──
    tileOf(d) { // 66px canvas of one frame with its pose-fit applied, plus its silhouette bounds
      const key = d.sheet + ':' + d.row + ':' + d.col + ':' + (d.fit ? d.fit.join(',') : '');
      this.tiles = this.tiles || {};
      if (this.tiles[key]) return this.tiles[key];
      const cv = document.createElement('canvas'); cv.width = cv.height = SHEET_PX;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      if (d.fit) { const [m, x, of, nf] = d.fit; c.translate(33, nf); c.scale(m, m); c.translate(-x, -of); }
      c.drawImage(this.D.imgs[d.sheet], d.col * SHEET_PX, d.row * SHEET_PX, SHEET_PX, SHEET_PX, 0, 0, SHEET_PX, SHEET_PX);
      const px = c.getImageData(0, 0, SHEET_PX, SHEET_PX).data;
      let x0 = SHEET_PX, y0 = SHEET_PX, x1 = 0, y1 = 0;
      for (let y = 0; y < SHEET_PX; y++) for (let x = 0; x < SHEET_PX; x++) if (px[(y * SHEET_PX + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (y < y0) y0 = y; if (y + 1 > y1) y1 = y + 1;
      }
      return (this.tiles[key] = { cv, box: x1 > x0 ? [x0, y0, x1, y1] : [0, 0, SHEET_PX, SHEET_PX] });
    }
    squash(a, b, n) { // a, b: tiles. Compress a toward the mid silhouette, then grow b out of it.
      const mid = a.box.map((v, i) => (v + b.box[i]) / 2), out = [];
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        if (t <= .5) { const u = t / .5 * .9; out.push({ t: a, dst: a.box.map((v, i) => v + (mid[i] - v) * u) }); }
        else { const u = (t - .5) / .5; out.push({ t: b, dst: mid.map((v, i) => v * (1 - u) + b.box[i] * u) }); }
      }
      return out;
    }
    buildPath(prev, name) {
      const ga = GROUP[prev], gb = GROUP[name], path = groupPath(ga, gb);
      if (!path || !this.cur) return [];
      const flip = this.facing > 0, kf = [this.cur];
      for (let i = 1; i < path.length; i++) {
        const e = path[i - 1] + '>' + path[i];
        if (this.L['turn-sit-side'] && (e === 'sit>side' || e === 'side>sit')) {
          (e === 'sit>side' ? [0, 3] : [3, 0]).forEach(c => kf.push(this.desc('turn-sit-side', c, flip, 0)));
        }
        if (i < path.length - 1) { const [hn, hf] = HUBS[path[i]]; if (this.available(hn)) kf.push(this.desc(hn, hf, flip, 0)); }
      }
      kf.push(this.desc(name, 0, flip, 0));
      const tiles = kf.map(d => this.tileOf(d)), seq = [];
      for (let i = 0; i + 1 < tiles.length; i++) {
        seq.push(...this.squash(tiles[i], tiles[i + 1], 3));
        if (i + 2 < tiles.length) seq.push({ t: tiles[i + 1], dst: tiles[i + 1].box });
      }
      seq.forEach(f => { f.flip = flip; });
      return seq;
    }

    // ── painting ──
    desc(name, fi, flip, offset) {
      const a = this.L[name], cut = a[4];
      return { sheet: a[0], row: a[1], col: cut ? cut[Math.min(fi, cut.length - 1)] : Math.min(fi, a[2] - 1), flip, offset, fit: POSE_FIT[name] };
    }
    blit(d, xt, yt) {
      const img = this.D.imgs[d.sheet]; if (!img) return;
      const c = this.ctx;
      c.save();
      c.translate(Math.round(xt * this.ps) / this.ps, Math.round((yt + d.offset) * this.ps) / this.ps);
      if (d.flip) { c.translate(SHEET_PX, 0); c.scale(-1, 1); }
      if (d.fit) { const [m, x, of, nf] = d.fit; c.translate(33, nf); c.scale(m, m); c.translate(-x, -of); }
      c.drawImage(img, d.col * SHEET_PX, d.row * SHEET_PX, SHEET_PX, SHEET_PX, 0, 0, SHEET_PX, SHEET_PX);
      c.restore();
    }
    blitSquash(f, xt, off) {
      const c = this.ctx, [sx0, sy0, sx1, sy1] = f.t.box, [dx0, dy0, dx1, dy1] = f.dst;
      c.save();
      c.translate(Math.round(xt * this.ps) / this.ps, Math.round(off * this.ps) / this.ps);
      if (f.flip) { c.translate(SHEET_PX, 0); c.scale(-1, 1); }
      c.drawImage(f.t.cv, sx0, sy0, sx1 - sx0, sy1 - sy0, dx0, dy0, dx1 - dx0, dy1 - dy0);
      c.restore();
    }
    draw() {
      const c = this.ctx, now = performance.now();
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
      c.setTransform(this.ps, 0, 0, this.ps, 0, 0); c.imageSmoothingEnabled = false;
      const xt = this.x / this.k, S = SHEET_PX;
      let d;
      if (this.fx) {
        const flip = this.facing > 0;
        const a = this.L[this.fxSprite];
        d = this.desc(this.fxSprite, this.fxSprite === 'idle' ? 0 : a[2] - 1, flip && !PEEKS.has(this.fxSprite), this.sink * (S + 8));
        this.blit(d, xt, 0); this.cur = d; return;
      }
      const name = this.state, flip = this.facing > 0 && !PEEKS.has(name);
      let off = name === 'sniff' ? 1 : 0;
      if (this.riseFrom) { const q = Math.min(1, (now - this.riseT0) / this.riseDur); off += (1 - ease(q)) * this.riseFrom * (S + 8); }
      d = this.desc(name, this.fi, flip, off);
      if (this.xf) {
        const el = now - this.xf.t0;
        if (this.xf.kind === 'path') {
          const f = this.xf.seq[Math.min(this.xf.seq.length - 1, Math.floor(el / 55))];
          return this.blitSquash(f, xt, off);
        }
        if (el < this.xf.dur / 2) d = this.xf.old;
      }
      this.blit(d, xt, 0); this.cur = d;
    }
  }

  window.GuaguaPet = {
    mount(host) {
      return loadData().then(D => (host.isConnected ? new Pet(host, D) : null)).catch(() => null);
    },
  };
})();
