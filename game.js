import { DINOS } from './data/dinos.js';
import { Dino3DStage } from './dino3d.js';

const STORAGE_KEY = 'dino_island_kids_v1';

// Telegram Mini App init (безопасно работает и вне Telegram!)
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) {
  try {
    tg.ready();
    tg.expand();
  } catch {}
}

function haptic(type = 'light') {
  if (tg && tg.HapticFeedback) {
    try {
      if (type === 'success') tg.HapticFeedback.notificationOccurred('success');
      else if (type === 'warning') tg.HapticFeedback.notificationOccurred('warning');
      else tg.HapticFeedback.impactOccurred('light');
    } catch {}
  }
}

// ===== ЗВУКИ И РУССКАЯ ОЗВУЧКА =====
const sound = {
  on: true,
  ctx: null,
  tone(freq, dur, type = 'sine', vol = 0.09, delay = 0) {
    if (!this.on) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
    g.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(this.ctx.currentTime + delay);
    o.stop(this.ctx.currentTime + delay + dur);
  },
  yay() {
    this.tone(523, 0.1, 'triangle', 0.1, 0);
    this.tone(659, 0.1, 'triangle', 0.1, 0.09);
    this.tone(784, 0.18, 'triangle', 0.11, 0.18);
  },
  boing() {
    this.tone(330, 0.12, 'sine', 0.08, 0);
    this.tone(440, 0.12, 'sine', 0.08, 0.07);
  },
  oops() {
    this.tone(260, 0.14, 'sine', 0.07, 0);
    this.tone(220, 0.16, 'sine', 0.07, 0.1);
  },
  speak(text) {
    if (!this.on || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 0.96;
      u.pitch = 1.08;
      window.speechSynthesis.speak(u);
    } catch {}
  }
};

// ===== ПРОГРЕСС =====
function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      stars: Number(raw.stars) || 0,
      unlocked: Array.isArray(raw.unlocked) && raw.unlocked.length ? raw.unlocked : ['trex', 'triceratops']
    };
  } catch {
    return { stars: 0, unlocked: ['trex', 'triceratops'] };
  }
}

const save = loadSave();
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {}
  updateHud();
}

const state = {
  tab: 'park',
  activeDino: DINOS[0],
  factIndex: 0,
  sub: {}
};

// ===== DOM =====
const elStars = document.getElementById('hud-stars');
const elDinos = document.getElementById('hud-dinos');
const elBadge = document.getElementById('dino-badge');
const elPanel = document.getElementById('activity-panel');
const elVoiceBtn = document.getElementById('btn-voice');

function updateHud() {
  elStars.textContent = String(save.stars);
  elDinos.textContent = `${save.unlocked.length}/${DINOS.length}`;
}

function addStars(n = 1) {
  save.stars += n;
  persist();
}

function unlockDino(id) {
  if (!save.unlocked.includes(id)) {
    save.unlocked.push(id);
    persist();
    return true;
  }
  return false;
}

// ===== 3D STAGE INIT =====
const stage3D = new Dino3DStage(document.getElementById('dino-3d'), () => {
  sound.boing();
  haptic('light');
  const d = state.activeDino;
  sound.speak(`${d.name}! ${d.facts[state.factIndex % d.facts.length]}`);
  state.factIndex += 1;
});

function showDinoIn3D(dino) {
  state.activeDino = dino;
  elBadge.textContent = `${dino.emoji} ${dino.name}`;
  stage3D.setDino(dino);
}

// ===== TAB SWITCHING =====
function setTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  haptic('light');

  if (tab === 'park') renderPark();
  else if (tab === 'dig') initDig();
  else if (tab === 'feed') initFeed();
  else if (tab === 'count') initCount();
  else if (tab === 'riddle') initRiddle();
}

// =========================================================
// 1. МОЙ ПАРК (КОЛЛЕКЦИЯ 3D-ДИНОЗАВРОВ)
// =========================================================
function renderPark() {
  const d = state.activeDino;
  elPanel.innerHTML = `
    <h2 class="panel-title">🌴 Мой Парк Динозавров</h2>
    <p class="panel-sub">Нажми на динозавра, чтобы покрутить его в 3D и послушать факты!</p>

    <div class="dino-grid">
      ${DINOS.map((item) => {
        const open = save.unlocked.includes(item.id);
        const sel = item.id === d.id;
        return `
          <button class="dino-tile ${sel ? 'selected' : ''} ${open ? '' : 'locked'}" data-pick-dino="${item.id}">
            <span class="dino-tile-emoji">${open ? item.emoji : '🥚'}</span>
            <span class="dino-tile-name">${open ? item.shortName : 'Откопай!'}</span>
          </button>
        `;
      }).join('')}
    </div>

    <div class="fact-box">
      <strong>${d.name}</strong> (${d.period})<br>
      🍽️ ${d.dietLabel}<br>
      📏 Размер: ${d.size}<br>
      💡 ${d.facts[0]}
    </div>
  `;

  elPanel.querySelectorAll('[data-pick-dino]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pickDino;
      if (!save.unlocked.includes(id)) {
        sound.boing();
        sound.speak('Этот динозавр ещё в яйце! Давай откопаем его в Раскопках!');
        setTab('dig');
        return;
      }
      const dino = DINOS.find((x) => x.id === id);
      showDinoIn3D(dino);
      stage3D.celebrate();
      sound.boing();
      sound.speak(`${dino.name}. ${dino.facts[0]}`);
      renderPark();
    });
  });
}

// =========================================================
// 2. РАСКОПКИ (СКРЕТЧ-ПЕСОК ПАЛЬЦЕМ!)
// =========================================================
function initDig() {
  const locked = DINOS.filter((d) => !save.unlocked.includes(d.id));
  const target = locked.length ? locked[0] : DINOS[Math.floor(Math.random() * DINOS.length)];
  state.sub = { target, done: false, pct: 0 };
  renderDig();
  sound.speak('Потри песок пальцем, чтобы откопать яйцо динозавра!');
}

function renderDig() {
  const { target, done, pct } = state.sub;

  elPanel.innerHTML = `
    <h2 class="panel-title">🦴 Раскопки палеонтолога</h2>
    <p class="panel-sub">${done ? `Ура! Вылупился ${target.name}!` : 'Стирай песок пальцем, чтобы найти яйцо динозавра!'}</p>

    <div class="dig-progress-bar">
      <div id="dig-fill" class="dig-progress-fill" style="width:${pct}%"></div>
    </div>

    <div class="dig-wrap">
      <div class="dig-under">
        <div class="dig-egg">${done ? target.emoji : '🥚'}</div>
        <div style="font-weight:900;font-size:16px;color:#92400e;">${done ? target.name : 'Таинственное яйцо'}</div>
      </div>
      ${done ? '' : '<canvas id="dig-canvas" class="dig-canvas"></canvas>'}
    </div>

    ${
      done
        ? `
      <div class="kid-msg ok">⭐ +2 звёздочки! ${target.facts[0]}</div>
      <button id="btn-dig-again" class="next-kid-btn">🦴 Копать ещё!</button>
    `
        : ''
    }
  `;

  if (done) {
    document.getElementById('btn-dig-again').addEventListener('click', initDig);
    return;
  }

  const canvas = document.getElementById('dig-canvas');
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(280, Math.floor(rect.width));
  canvas.height = Math.max(160, Math.floor(rect.height));
  const ctx = canvas.getContext('2d');

  // Рисуем слой песка с косточками
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#b45309' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, 2 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👆 Потри песок пальцем!', canvas.width / 2, canvas.height / 2 + 6);

  let scratching = false;
  let strokes = 0;

  const scratch = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * canvas.width;
    const y = ((clientY - r.top) / r.height) * canvas.height;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    strokes += 1;
    if (strokes % 4 === 0) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16;
      let total = 0;
      for (let i = 3; i < data.length; i += 4 * step) {
        total++;
        if (data[i] < 128) cleared++;
      }
      const p = Math.min(100, Math.round((cleared / total) * 100));
      state.sub.pct = p;
      const fill = document.getElementById('dig-fill');
      if (fill) fill.style.width = `${p}%`;

      if (p >= 48 && !state.sub.done) {
        state.sub.done = true;
        const isNew = unlockDino(target.id);
        addStars(2);
        showDinoIn3D(target);
        stage3D.celebrate();
        sound.yay();
        haptic('success');
        sound.speak(
          isNew
            ? `Ура! Ты откопал нового динозавра! Это ${target.name}! ${target.facts[0]}`
            : `Здорово! Ты откопал ${target.name}!`
        );
        renderDig();
      }
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    scratching = true;
    scratch(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (scratching) scratch(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => {
    scratching = false;
  });
}

// =========================================================
// 3. ПОКОРМИ ДИНОЗАВРА (ТРАВОЯДНЫЙ ИЛИ ХИЩНИК)
// =========================================================
function initFeed() {
  const dino = DINOS[Math.floor(Math.random() * DINOS.length)];
  state.sub = { dino, solved: false, msg: '', msgType: '' };
  showDinoIn3D(dino);
  renderFeed();
  sound.speak(`${dino.name} проголодался! Чем его покормить: листьями или мясом?`);
}

function renderFeed() {
  const { dino, solved, msg, msgType } = state.sub;

  elPanel.innerHTML = `
    <h2 class="panel-title">🍽️ Покорми динозавра!</h2>
    <p class="panel-sub"><strong>${dino.name}</strong> проголодался. Что он любит есть?</p>

    <div class="feed-grid">
      <button class="big-choice-btn btn-plant" data-food="plant" ${solved ? 'disabled' : ''}>
        <span class="big-emoji">🌿</span>
        <span>Листья и фрукты</span>
      </button>
      <button class="big-choice-btn btn-meat" data-food="meat" ${solved ? 'disabled' : ''}>
        <span class="big-emoji">🥩</span>
        <span>Мясо и рыбу</span>
      </button>
    </div>

    ${msg ? `<div class="kid-msg ${msgType}">${msg}</div>` : ''}
    ${solved ? `<button id="btn-feed-next" class="next-kid-btn">🦖 Покормить следующего!</button>` : ''}
  `;

  elPanel.querySelectorAll('[data-food]').forEach((b) => {
    b.addEventListener('click', () => {
      if (solved) return;
      if (b.dataset.food === dino.diet) {
        state.sub.solved = true;
        state.sub.msg = `Ням-ням! Правильно! ${dino.name} — ${dino.dietLabel.toLowerCase()}! ⭐ +1`;
        state.sub.msgType = 'ok';
        addStars(1);
        stage3D.eat();
        sound.yay();
        haptic('success');
        sound.speak(`Ням-ням! Молодец! ${dino.name} очень доволен!`);
      } else {
        state.sub.msg = `Ой, ${dino.name} это не ест! Попробуй другую еду 😊`;
        state.sub.msgType = 'hint';
        stage3D.shake();
        sound.oops();
        haptic('warning');
        sound.speak('Ой, он это не ест! Попробуй другое угощение!');
      }
      renderFeed();
    });
  });

  const nxt = document.getElementById('btn-feed-next');
  if (nxt) nxt.addEventListener('click', initFeed);
}

// =========================================================
// 4. ПОСЧИТАЙ ЯЙЦА (МАТЕМАТИКА ДЛЯ ДЕТЕЙ)
// =========================================================
function initCount() {
  const count = 2 + Math.floor(Math.random() * 7); // от 2 до 8
  const opts = new Set([count]);
  while (opts.size < 4) {
    opts.add(Math.max(1, Math.min(9, count + Math.floor(Math.random() * 5) - 2)));
  }
  state.sub = {
    count,
    opts: [...opts].sort((a, b) => a - b),
    solved: false,
    wrong: new Set(),
    msg: ''
  };
  renderCount();
  sound.speak('Посчитай, сколько яиц динозавра лежит в гнезде!');
}

function renderCount() {
  const { count, opts, solved, wrong, msg } = state.sub;
  const eggIcons = Array.from({ length: count }, (_, i) =>
    solved ? (i % 2 === 0 ? '🦖' : '🦕') : '🥚'
  );

  elPanel.innerHTML = `
    <h2 class="panel-title">🥚 Посчитай яйца в гнезде!</h2>
    <p class="panel-sub">${solved ? `Ура! Все ${count} динозавриков вылупились!` : 'Сколько всего яиц? Нажми правильную цифру!'}</p>

    <div class="nest-box">
      ${eggIcons.map((e) => `<span class="egg-item">${e}</span>`).join('')}
    </div>

    <div class="num-grid">
      ${opts
        .map((n) => {
          let cls = 'num-btn';
          if (solved && n === count) cls += ' ok';
          else if (wrong.has(n)) cls += ' try';
          return `<button class="${cls}" data-num="${n}" ${solved || wrong.has(n) ? 'disabled' : ''}>${n}</button>`;
        })
        .join('')}
    </div>

    ${msg ? `<div class="kid-msg ${solved ? 'ok' : 'hint'}">${msg}</div>` : ''}
    ${solved ? `<button id="btn-count-next" class="next-kid-btn">🥚 Новое гнездо!</button>` : ''}
  `;

  elPanel.querySelectorAll('[data-num]').forEach((b) => {
    b.addEventListener('click', () => {
      const n = Number(b.dataset.num);
      if (n === count) {
        state.sub.solved = true;
        state.sub.msg = `Молодец! Ровно ${count}! ⭐ +1 звёздочка`;
        addStars(1);
        stage3D.celebrate();
        sound.yay();
        haptic('success');
        sound.speak(`Правильно! Ровно ${count}! Динозаврики вылупились!`);
      } else {
        state.sub.wrong.add(n);
        state.sub.msg = 'Почти! Давай посчитаем ещё раз пальчиком: раз, два, три... 😊';
        stage3D.shake();
        sound.oops();
        haptic('warning');
        sound.speak('Попробуй посчитать ещё раз!');
      }
      renderCount();
    });
  });

  const nxt = document.getElementById('btn-count-next');
  if (nxt) nxt.addEventListener('click', initCount);
}

// =========================================================
// 5. ЗАГАДКИ ПРО ДИНОЗАВРОВ
// =========================================================
function initRiddle() {
  const target = DINOS[Math.floor(Math.random() * DINOS.length)];
  const others = DINOS.filter((d) => d.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);
  const options = [target, ...others].sort(() => Math.random() - 0.5);

  state.sub = { target, options, solved: false, wrong: new Set(), msg: '' };
  renderRiddle();
  sound.speak(target.riddle);
}

function renderRiddle() {
  const { target, options, solved, wrong, msg } = state.sub;

  elPanel.innerHTML = `
    <h2 class="panel-title">❓ Угадай динозавра!</h2>
    <div class="riddle-box">«${target.riddle}»</div>

    <div class="riddle-opts">
      ${options
        .map((d) => {
          let cls = 'riddle-btn';
          if (solved && d.id === target.id) cls += ' ok';
          else if (wrong.has(d.id)) cls += ' try';
          return `
            <button class="${cls}" data-rid="${d.id}" ${solved || wrong.has(d.id) ? 'disabled' : ''}>
              <span style="font-size:32px;">${d.emoji}</span>
              <span>${d.shortName}</span>
            </button>
          `;
        })
        .join('')}
    </div>

    ${msg ? `<div class="kid-msg ${solved ? 'ok' : 'hint'}">${msg}</div>` : ''}
    ${solved ? `<button id="btn-rid-next" class="next-kid-btn">❓ Ещё загадка!</button>` : ''}
  `;

  elPanel.querySelectorAll('[data-rid]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.rid === target.id) {
        state.sub.solved = true;
        state.sub.msg = `Браво! Это ${target.name}! ⭐ +1 звёздочка`;
        addStars(1);
        showDinoIn3D(target);
        stage3D.celebrate();
        sound.yay();
        haptic('success');
        sound.speak(`Молодец! Это ${target.name}!`);
      } else {
        state.sub.wrong.add(b.dataset.rid);
        state.sub.msg = 'Подумай ещё чуть-чуть, ты точно угадаешь! 😊';
        stage3D.shake();
        sound.oops();
        haptic('warning');
        sound.speak('Попробуй другого динозавра!');
      }
      renderRiddle();
    });
  });

  const nxt = document.getElementById('btn-rid-next');
  if (nxt) nxt.addEventListener('click', initRiddle);
}

// ===== EVENTS =====
document.querySelectorAll('.nav-btn').forEach((b) => {
  b.addEventListener('click', () => setTab(b.dataset.tab));
});

document.getElementById('btn-speak').addEventListener('click', () => {
  const d = state.activeDino;
  stage3D.celebrate();
  sound.boing();
  sound.speak(`${d.name}. ${d.facts[state.factIndex % d.facts.length]}`);
  state.factIndex += 1;
});

elVoiceBtn.addEventListener('click', () => {
  sound.on = !sound.on;
  elVoiceBtn.textContent = sound.on ? '🔊' : '🔇';
  if (!sound.on && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});

// INIT
updateHud();
showDinoIn3D(DINOS[0]);
renderPark();
