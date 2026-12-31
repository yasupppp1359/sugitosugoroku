/**
 * main.js (個人戦マドリエバージョン・ハンドベル＆爆速ツンデレAI完全版)
 */
window.MiniGames = window.MiniGames || {};

const SoloSugoroku = (() => {
  const state = {
    phase: 'title',
    totalCount: 4,
    humanCount: 2,
    players: [],
    tiles: [],
    turnIdx: 0,
    isBusy: false,
        zoomOverview: false,
    passed50Announced: false,
    goalCount: 0,
    companion: { active: false, type: 'angel', playerIdx: -1, count: 4 }
  };


  const PLAYER_COLORS = ['#dc2626', '#2563eb', '#059669', '#d97706', '#7c3aed'];

  let eventDecks = {};
  function resetDecks() { eventDecks = {}; }
  function drawFromDeck(key, list) {
    if (!eventDecks[key] || eventDecks[key].length === 0) {
      eventDecks[key] = shuffleArr(list);
    }
    return eventDecks[key].pop();
  }

  let endTimerId = null;
  let orderTimerId = null;
  let cpuAutoTimerId = null;

  function clearAllTimers() {
    if (endTimerId) { clearInterval(endTimerId); endTimerId = null; }
    if (orderTimerId) { clearInterval(orderTimerId); orderTimerId = null; }
    if (cpuAutoTimerId) { clearTimeout(cpuAutoTimerId); cpuAutoTimerId = null; }
  }

    const SAVE_KEY = 'sugoroku_solo_autosave_v1';

  function saveGame() {
    if (state.phase !== 'game') return;
    try {
            const data = {
        totalCount: state.totalCount, humanCount: state.humanCount,
        players: state.players, tiles: state.tiles, turnIdx: state.turnIdx,
        passed50Announced: state.passed50Announced, goalCount: state.goalCount,
        companion: state.companion
      };

      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      updateResumeButton();
    } catch (e) {}
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    updateResumeButton();
  }

  function updateResumeButton() {
    const btn = document.getElementById('btn-resume-game');
    if (!btn) return;
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    if (raw) {
      try {
        const d = JSON.parse(raw);
        btn.textContent = `▶️ 続きから再開（${(d.players || []).length}人プレイ）`;
        btn.classList.remove('hidden');
      } catch (e) { btn.classList.add('hidden'); }
    } else {
      btn.classList.add('hidden');
    }
  }

  function resumeGame() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      clearAllTimers(); resetDecks();
      state.phase = 'game';
      state.totalCount = d.totalCount || 4; state.humanCount = d.humanCount || 2;
      state.players = d.players || []; state.tiles = d.tiles || [];
      state.turnIdx = d.turnIdx || 0;
            state.passed50Announced = !!d.passed50Announced; state.goalCount = d.goalCount || 0;
      state.companion = d.companion || { active: false, type: 'angel', playerIdx: -1, count: 4 };
      state.isBusy = false; state.zoomOverview = false;

      showScreen('screen-game');
      renderMap();
      renderStatusSidebar();
      const cur = state.players[state.turnIdx];
      AssetManager.playBGM(cur && cur.pos > 50 ? 'stage2' : 'stage1');
      prepareTurn();
    } catch (e) {
      alert('セーブデータの読み込みに失敗しました');
      clearSave();
    }
  }

  function init() {
    AssetManager.init();
    bindUI();
    updateAISettingsButton();
    updateResumeButton();
    renderSetupCountControls();
    buildSetupCards();
    buildSandboxMenu();

    window.addEventListener('beforeunload', (e) => {
      if (state.phase === 'game' || state.phase === 'order' || state.phase === 'ending') {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }


  function updateAISettingsButton() {
    const btn = document.getElementById('btn-ai-settings');
    if (!btn) return;
    const ok = (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey());
    btn.textContent = ok ? '🔑 AI設定 (設定済み✅)' : '🔑 AI設定 (未設定)';
  }

    function bindUI() {
    const resumeBtn = document.getElementById('btn-resume-game');
    if (resumeBtn) {
      resumeBtn.onclick = () => {
        AssetManager.unlockAudio();
        AssetManager.playSE('fanfare');
        resumeGame();
      };
    }
    document.getElementById('btn-start-setup').onclick = () => {
      AssetManager.unlockAudio();
      AssetManager.playSE('button');

      renderSetupCountControls();
      buildSetupCards();
      showScreen('screen-setup');
    };
    document.getElementById('btn-quick-test').onclick = () => {
      AssetManager.unlockAudio();
      AssetManager.playSE('button');
      state.totalCount = 4;
      state.humanCount = 2;
      renderSetupCountControls();
      buildSetupCards();
      collectPlayersAndGoOrder();
    };
    document.getElementById('btn-mg-sandbox').onclick = () => {
      AssetManager.unlockAudio();
      AssetManager.playSE('button');
      document.getElementById('modal-mg-sandbox').classList.remove('hidden');
    };
    document.getElementById('btn-close-sandbox').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-mg-sandbox').classList.add('hidden');
    };
    document.getElementById('btn-begin-order').onclick = () => {
      AssetManager.unlockAudio();
      AssetManager.playSE('fanfare');
      collectPlayersAndGoOrder();
    };
    document.getElementById('btn-zoom-toggle').onclick = () => {
      AssetManager.playSE('button');
      state.zoomOverview = !state.zoomOverview;
      document.getElementById('btn-zoom-toggle').textContent =
        state.zoomOverview ? '🎯 プレイヤー追従' : '🔍 全体マップ';
      updateCamera();
    };
    document.getElementById('btn-back-title').onclick = () => {
      AssetManager.playSE('button');
      resetToTitle();
    };

    document.getElementById('btn-reset-game').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-reset-confirm').classList.remove('hidden');
    };
    document.getElementById('btn-reset-yes').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-reset-confirm').classList.add('hidden');
      resetToTitle();
    };
    document.getElementById('btn-reset-no').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-reset-confirm').classList.add('hidden');
    };

    // AI設定モーダル関連
    const aiBtn = document.getElementById('btn-ai-settings');
    if (aiBtn) {
      aiBtn.onclick = () => {
        AssetManager.playSE('button');
        const inp = document.getElementById('input-gemini-key');
        const st = document.getElementById('ai-key-status');
        if (typeof AIHelper !== 'undefined') inp.value = AIHelper.getApiKey();
        st.textContent = '';
        document.getElementById('modal-ai-key').classList.remove('hidden');
      };
    }
    const aiSaveBtn = document.getElementById('btn-ai-save');
    if (aiSaveBtn) {
      aiSaveBtn.onclick = async () => {
        AssetManager.playSE('button');
        const inp = document.getElementById('input-gemini-key');
        const st = document.getElementById('ai-key-status');
        if (typeof AIHelper === 'undefined') return;
        AIHelper.setApiKey(inp.value);
        updateAISettingsButton();
        if (!AIHelper.hasApiKey()) {
          st.style.color = '#dc2626'; st.textContent = '⚠️ APIキーが短すぎます。'; return;
        }
        st.style.color = '#2563eb'; st.textContent = '🔄 Gemini AIに接続テスト中…';
        try {
          await AIHelper.testConnection();
          AssetManager.playSE('plus'); st.style.color = '#059669';
          st.textContent = '✅ 接続成功！AIハヤトがスタンバイ完了！';
        } catch (e) {
          AssetManager.playSE('minus'); st.style.color = '#dc2626';
          st.textContent = `❌ 接続失敗：${e.message}`;
        }
      };
    }
    const aiClearBtn = document.getElementById('btn-ai-clear');
    if (aiClearBtn) {
      aiClearBtn.onclick = () => {
        AssetManager.playSE('button');
        if (typeof AIHelper !== 'undefined') AIHelper.setApiKey('');
        document.getElementById('input-gemini-key').value = '';
        document.getElementById('ai-key-status').textContent = '🗑️ キーを消去しました。';
        updateAISettingsButton();
      };
    }
    const aiCloseBtn = document.getElementById('btn-ai-close');
    if (aiCloseBtn) {
      aiCloseBtn.onclick = () => {
        AssetManager.playSE('button');
        document.getElementById('modal-ai-key').classList.add('hidden');
      };
    }
  }

  function resetToTitle() {
    clearAllTimers();
    AssetManager.stopBGM();
    AssetManager.stopSpeak();
    resetDecks();

        ['modal-event', 'modal-invest', 'modal-reset-confirm', 'modal-mg-sandbox', 'modal-minigame', 'modal-ai-key', 'modal-angel-devil']
      .forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });

    state.phase = 'title';
    state.players = [];
    state.turnIdx = 0;
    state.isBusy = false;
    state.goalCount = 0;
    state.passed50Announced = false;
    state.companion = { active: false, type: 'angel', playerIdx: -1, count: 4 };

    clearSave();
    showScreen('screen-title');
  }


  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    const resetBtn = document.getElementById('btn-reset-game');
    if (resetBtn) {
      if (id === 'screen-title') resetBtn.classList.add('hidden');
      else resetBtn.classList.remove('hidden');
    }
  }

  function renderSetupCountControls() {
    document.querySelectorAll('.total-cnt-btn').forEach(btn => {
      const v = parseInt(btn.dataset.val, 10);
      btn.classList.toggle('active', v === state.totalCount);
      btn.onclick = () => {
        AssetManager.playSE('button');
        state.totalCount = v;
        if (state.humanCount > v) state.humanCount = v;
        renderSetupCountControls();
        buildSetupCards();
      };
    });

    const hWrap = document.getElementById('human-count-btns');
    hWrap.innerHTML = '';
    for (let h = 1; h <= state.totalCount; h++) {
      const b = document.createElement('button');
      b.className = 'cnt-btn' + (h === state.humanCount ? ' active' : '');
      b.textContent = `${h}人`;
      b.onclick = () => {
        AssetManager.playSE('button');
        state.humanCount = h;
        renderSetupCountControls();
        buildSetupCards();
      };
      hWrap.appendChild(b);
    }
  }

  function buildSetupCards() {
    const grid = document.getElementById('setup-grid');
    grid.innerHTML = '';
    const humanDefaults = ['りの', 'はつね', 'じいじ', 'ばあば', 'おにい'];
    const cpuDefaults = ['CPUマイキー', 'CPU乃木', 'CPUドラケン', 'CPU野崎'];

    for (let i = 0; i < state.totalCount; i++) {
      const isCpu = i >= state.humanCount;
      const defaultName = isCpu
        ? cpuDefaults[(i - state.humanCount) % cpuDefaults.length]
        : humanDefaults[i % humanDefaults.length];

      const card = document.createElement('div');
      card.className = 'setup-card' + (isCpu ? ' is-cpu' : '');
      card.innerHTML = `
        <div class="setup-card-top">
          <span>${isCpu ? '🤖 CPU' : '👤 人間'} ${i + 1}</span>
          <span>30,000円</span>
        </div>
        <input type="text" id="p-name-${i}" maxlength="9" value="${defaultName}">
        <div class="token-picker" id="p-tokens-${i}"></div>
      `;
      grid.appendChild(card);

      const picker = card.querySelector(`#p-tokens-${i}`);
      AssetManager.TOKENS.forEach((tk, tIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'token-opt' + (tIdx === i ? ' selected' : '');
        btn.dataset.tokenId = tk.id;
        btn.innerHTML = AssetManager.renderTokenHTML(tk.id, 24);
        btn.onclick = () => {
          AssetManager.playSE('button');
          picker.querySelectorAll('.token-opt').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        };
        picker.appendChild(btn);
      });
    }
  }

  function collectPlayersAndGoOrder() {
    clearAllTimers();
    resetDecks();
    state.players = [];
    for (let i = 0; i < state.totalCount; i++) {
      const isCpu = i >= state.humanCount;
      const name = document.getElementById(`p-name-${i}`)?.value.trim() || `P${i + 1}`;
      const sel = document.querySelector(`#p-tokens-${i} .token-opt.selected`);
      const tokenId = sel ? parseInt(sel.dataset.tokenId, 10) : (i + 1);
      state.players.push({
        id: i, name, isCpu, tokenId,
        color: PLAYER_COLORS[i % PLAYER_COLORS.length],
        pos: 0, money: 30000, stock: 0, coin: 0,
        restTurns: 0, goal50: false, goalRank: 0, hideMoney: false, orderRoll: null
      });
    }

    state.phase = 'order';
    showScreen('screen-turn-order');
    setupTurnOrderUI();
  }

  function setupTurnOrderUI() {
    const grid = document.getElementById('order-grid');
    const descEl = document.getElementById('order-desc');
    const btnRoll = document.getElementById('btn-order-roll');
    const btnAll = document.getElementById('btn-order-all');
    const btnStart = document.getElementById('btn-order-start');

    const pool100 = [];
    for (let k = 1; k <= 100; k++) pool100.push(k);
    const uniqueRolls = shuffleArr(pool100).slice(0, state.players.length);

    let curIdx = 0;
    let rollingNow = false;

    btnRoll.classList.remove('hidden');
    btnAll.classList.remove('hidden');
    btnStart.classList.add('hidden');
    descEl.textContent = '数字が大きい人からスタート！順番決めサイコロを振ろう！';

    function renderOrderGrid(sortedMode = false) {
      grid.innerHTML = '';
      state.players.forEach((p, idx) => {
        const tk = AssetManager.getTokenInfo(p.tokenId);
        const card = document.createElement('div');
        const isAct = !sortedMode && idx === curIdx;
        const isDone = p.orderRoll !== null;
        card.className = 'order-card' + (isAct ? ' is-active' : '') + (isDone ? ' is-done' : '');

        let badge = '';
        if (sortedMode) {
          badge = `<div class="order-rank-badge">${idx === 0 ? '🥇 1番' : idx === 1 ? '🥈 2番' : idx === 2 ? '🥉 3番' : `${idx + 1}番`}</div>`;
        }
        card.innerHTML = `
          ${badge}
          <div class="order-player-row">
            <span style="display:inline-flex;width:24px;height:24px;border-radius:50%;background:${tk.bg};align-items:center;justify-content:center;">
              ${AssetManager.renderTokenHTML(p.tokenId, 20)}
            </span>
            <span>${p.name}</span>
          </div>
          <div id="order-val-${idx}" class="order-roll-val">${isDone ? p.orderRoll : '🎲'}</div>
        `;
        grid.appendChild(card);
      });
    }

    function finalizeOrder() {
      if (orderTimerId) { clearInterval(orderTimerId); orderTimerId = null; }
      state.players.sort((a, b) => b.orderRoll - a.orderRoll);
      state.players.forEach((p, i) => {
        p.id = i;
        p.color = PLAYER_COLORS[i % PLAYER_COLORS.length];
      });
      renderOrderGrid(true);
      btnRoll.classList.add('hidden');
      btnAll.classList.add('hidden');
      btnStart.classList.remove('hidden');
      descEl.textContent = `🎉 順番決定！1番は【${state.players[0].name}】からスタート！`;
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');
    }

    function doRollForCurrent() {
      if (rollingNow || curIdx >= state.players.length) return;
      rollingNow = true;
      const target = curIdx;
      const valEl = document.getElementById(`order-val-${target}`);
      let ticks = 0;

      orderTimerId = setInterval(() => {
        AssetManager.playSE('dice');
        if (valEl) valEl.textContent = 1 + Math.floor(Math.random() * 100);
        ticks++;
        if (ticks >= 7) {
          clearInterval(orderTimerId);
          orderTimerId = null;
          state.players[target].orderRoll = uniqueRolls[target];
          AssetManager.playSE('plus');
          curIdx++;
          rollingNow = false;
          if (curIdx >= state.players.length) {
            finalizeOrder();
          } else {
            renderOrderGrid(false);
            prepareRollPrompt();
          }
        }
      }, 55);
    }

    function prepareRollPrompt() {
      const p = state.players[curIdx];
      if (!p) return;
      btnRoll.textContent = `🎲 ${p.name} のサイコロを振る！`;
      if (p.isCpu) {
        btnRoll.disabled = true;
        btnRoll.style.opacity = '0.6';
        setTimeout(() => {
          btnRoll.disabled = false;
          btnRoll.style.opacity = '1';
          if (state.phase === 'order') doRollForCurrent();
        }, 450);
      } else {
        btnRoll.disabled = false;
        btnRoll.style.opacity = '1';
      }
    }

    btnRoll.onclick = doRollForCurrent;
    btnAll.onclick = () => {
      if (rollingNow) return;
      for (let i = curIdx; i < state.players.length; i++) {
        state.players[i].orderRoll = uniqueRolls[i];
      }
      curIdx = state.players.length;
      finalizeOrder();
    };
    btnStart.onclick = () => {
      AssetManager.playSE('fanfare');
      startMainBoardGame();
    };

    renderOrderGrid(false);
    prepareRollPrompt();
  }

  function startMainBoardGame() {
    generateBoardTiles();
    state.phase = 'game';
    state.turnIdx = 0;
    state.isBusy = false;
    state.zoomOverview = false;
    state.passed50Announced = false;
    state.goalCount = 0;
    state.companion = { active: false, type: 'angel', playerIdx: -1, count: 4 };


    showScreen('screen-game');
    renderMap();
    renderStatusSidebar();
    AssetManager.playBGM('stage1');
    prepareTurn();
  }

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateBoardTiles() {
    const tiles = new Array(151);
    tiles[0] = { id: 0, type: 'start', label: 'START', icon: '🚩' };

    const z1First = shuffleArr([
      ...Array(10).fill('plus'), ...Array(5).fill('minus'),
      ...Array(3).fill('move'), ...Array(2).fill('steal'),
      ...Array(2).fill('rest'), ...Array(3).fill('asset_gift')
    ]);
    const z1Second = shuffleArr([
      ...Array(10).fill('plus'), ...Array(5).fill('minus'),
      ...Array(2).fill('move'), ...Array(3).fill('steal'),
      ...Array(1).fill('rest'), ...Array(3).fill('asset_gift')
    ]);
    [...z1First, ...z1Second].forEach((tp, idx) => { tiles[1 + idx] = makeTileObj(1 + idx, tp); });

    tiles[50] = { id: 50, type: 'goal', label: '50待機', icon: '🏁' };

        // 【変更後】計5マス（10%）※前半3マス・後半2マス
    const z2First = shuffleArr([
      ...Array(6).fill('plus'), ...Array(6).fill('minus'),
      ...Array(5).fill('steal'), ...Array(2).fill('move'),
      ...Array(3).fill('invest'), ...Array(3).fill('minigame')
    ]);
    const z2Second = shuffleArr([
      ...Array(7).fill('plus'), ...Array(6).fill('minus'),
      ...Array(5).fill('steal'), ...Array(1).fill('move'),
      ...Array(4).fill('invest'), ...Array(2).fill('minigame')
    ]);

    [...z2First, ...z2Second].forEach((tp, idx) => { tiles[51 + idx] = makeTileObj(51 + idx, tp); });

    const z3First = shuffleArr([
      ...Array(3).fill('plus'), ...Array(2).fill('minus'),
      ...Array(3).fill('stock_up'), ...Array(2).fill('stock_down'),
      ...Array(2).fill('coin_up'), ...Array(3).fill('coin_down'),
      ...Array(3).fill('steal'), ...Array(2).fill('steal_all'),
      ...Array(1).fill('steal_stock'), ...Array(2).fill('steal_coin'),
      ...Array(2).fill('rest')
    ]);
    const z3Second = shuffleArr([
      ...Array(2).fill('plus'), ...Array(2).fill('minus'),
      ...Array(2).fill('stock_up'), ...Array(3).fill('stock_down'),
      ...Array(3).fill('coin_up'), ...Array(3).fill('coin_down'),
      ...Array(2).fill('steal'), ...Array(1).fill('steal_all'),
      ...Array(2).fill('steal_stock'), ...Array(1).fill('steal_coin'),
      ...Array(3).fill('rest')
    ]);
    [...z3First, ...z3Second].forEach((tp, idx) => { tiles[101 + idx] = makeTileObj(101 + idx, tp); });

    tiles[150] = { id: 150, type: 'goal', label: 'GOAL!', icon: '👑' };

    const cols = 12, gapX = 112, gapY = 115, padX = 90, padY = 90;
    tiles.forEach((t, i) => {
      const row = Math.floor(i / cols);
      let col = i % cols;
      if (row % 2 === 1) col = cols - 1 - col;
      t.x = padX + col * gapX;
      t.y = padY + row * gapY;
    });

    state.tiles = tiles;
  }

  function makeTileObj(id, type) {
    const map = {
      plus:        { label: 'プラス', icon: '💰' },
      minus:       { label: 'マイナス', icon: '💸' },
      steal:       { label: '横取り', icon: '🦝' },
      steal_all:   { label: '全員奪', icon: '😈' },
      move:        { label: '±5移動', icon: '💨' },
      rest:        { label: '1回休み', icon: '💤' },
      asset_gift:  { label: '株/コイン', icon: '🎁' },
      invest:      { label: '証券会社', icon: '🏦' },
      minigame:    { label: 'ゲーム', icon: '🔥' },
      stock_up:    { label: '株UP', icon: '📈' },
      stock_down:  { label: '株DOWN', icon: '📉' },
      coin_up:     { label: 'コインUP', icon: '🪙' },
      coin_down:   { label: 'コインDOWN', icon: '🪨' },
      steal_stock: { label: '株奪い', icon: '📊' },
      steal_coin:  { label: 'コイン奪', icon: '🧲' }
    };
    const info = map[type] || { label: type, icon: '⬜' };
    return { id, type, label: info.label, icon: info.icon };
  }

  function renderMap() {
    const tilesDiv = document.getElementById('map-tiles');
    const linesSvg = document.getElementById('map-lines');
    const world = document.getElementById('map-world');
    tilesDiv.innerHTML = '';

    const maxX = Math.max(...state.tiles.map(t => t.x)) + 120;
    const maxY = Math.max(...state.tiles.map(t => t.y)) + 120;
    world.style.width = `${maxX}px`;
    world.style.height = `${maxY}px`;
    linesSvg.setAttribute('width', maxX);
    linesSvg.setAttribute('height', maxY);

    let pathD = '';
    state.tiles.forEach((t, i) => { pathD += (i === 0 ? `M ${t.x} ${t.y} ` : `L ${t.x} ${t.y} `); });
    linesSvg.innerHTML = `<path d="${pathD}" fill="none" stroke="#eab308" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" />
      <path d="${pathD}" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round" />`;

    state.tiles.forEach(t => {
      const el = document.createElement('div');
      el.className = `map-tile tile-${t.type}`;
      el.style.left = `${t.x}px`;
      el.style.top = `${t.y}px`;
      el.innerHTML = `
        <span class="t-num">${t.id === 0 ? '' : t.id}</span>
        <span class="t-icon">${t.icon}</span>
        <span class="t-label">${t.label}</span>
      `;
      tilesDiv.appendChild(el);
    });

    renderTokens();
    updateCamera();
  }

  function renderTokens() {
    const tokDiv = document.getElementById('map-tokens');
    tokDiv.innerHTML = '';

    const posGroups = {};
    state.players.forEach((u, idx) => {
      if (!posGroups[u.pos]) posGroups[u.pos] = [];
      posGroups[u.pos].push({ u, idx });
    });

    state.players.forEach((u, idx) => {
      const tile = state.tiles[u.pos] || state.tiles[0];
      const group = posGroups[u.pos];
      const rankInGroup = group.findIndex(g => g.idx === idx);
      const angle = (rankInGroup / Math.max(1, group.length)) * Math.PI * 2;
      const offsetR = group.length > 1 ? 18 : 0;
      const ox = Math.cos(angle) * offsetR;
      const oy = Math.sin(angle) * offsetR;

      const tk = AssetManager.getTokenInfo(u.tokenId);
      const el = document.createElement('div');
      el.className = 'map-token' + (idx === state.turnIdx ? ' active-turn' : '');
      el.style.left = `${tile.x + ox}px`;
      el.style.top = `${tile.y + oy}px`;
      el.style.background = tk.bg;
      el.innerHTML = `${AssetManager.renderTokenHTML(u.tokenId, 34)}<span class="token-name-tag">${u.name}</span>`;
      tokDiv.appendChild(el);
    });
  }

  function updateCamera() {
    const vp = document.getElementById('map-viewport');
    const world = document.getElementById('map-world');
    if (!vp || !world || state.tiles.length === 0) return;

    const vw = vp.clientWidth, vh = vp.clientHeight;
    const ww = parseFloat(world.style.width) || 1400;
    const wh = parseFloat(world.style.height) || 1600;

    if (state.zoomOverview) {
      const scale = Math.min(vw / ww, vh / wh) * 0.94;
      const tx = (vw - ww * scale) / 2, ty = (vh - wh * scale) / 2;
      world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      return;
    }

    const cur = state.players[state.turnIdx];
    const targetTile = cur ? (state.tiles[cur.pos] || state.tiles[0]) : state.tiles[0];
    const scale = 1.05;
    let tx = vw / 2 - targetTile.x * scale;
    let ty = vh / 2 - targetTile.y * scale;
    tx = Math.min(80, Math.max(vw - ww * scale - 80, tx));
    ty = Math.min(80, Math.max(vh - wh * scale - 80, ty));
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }

  function renderStatusSidebar() {
    const list = document.getElementById('status-list');
    list.innerHTML = '';

    state.players.forEach((p, idx) => {
      const tk = AssetManager.getTokenInfo(p.tokenId);
      const card = document.createElement('div');
      card.className = 'player-stat-card' +
        (idx === state.turnIdx ? ' is-turn' : '') +
        (p.goalRank > 0 ? ' is-goal' : '');

            let compHtml = '';
      if (state.companion.active && state.companion.playerIdx === idx) {
        const isAng = state.companion.type === 'angel';
        const ico = AssetManager.getCharHTML(isAng ? 'angel' : 'devil', isAng ? '👼' : '😈', 22);
        compHtml = `<div class="companion-banner ${isAng ? 'is-angel' : 'is-devil'}"><span>${ico} ${isAng ? 'エンジェル同伴' : 'デビル同伴'}</span><span>あと ${state.companion.count}回</span></div>`;
      }

      const moneyDisp = p.hideMoney ? '？？？円' : `${p.money.toLocaleString()}円`;
      const stockDisp = p.hideMoney ? '？？？' : `${p.stock.toLocaleString()}円`;
      const coinDisp  = p.hideMoney ? '？？？' : `${p.coin.toLocaleString()}円`;

      card.innerHTML = `
        ${compHtml}
        <div class="p-stat-head">

          <div class="p-stat-left">
            <div class="stat-avatar" style="background:${tk.bg};">${AssetManager.renderTokenHTML(p.tokenId, 24)}</div>
            <div style="min-width:0;">
              <div class="stat-name">
                ${p.name}
                ${p.isCpu ? '<span class="cpu-badge">CPU</span>' : ''}
                ${p.goalRank ? `👑${p.goalRank}位` : (p.goal50 && !state.passed50Announced ? '🏁' : '')}
              </div>
            </div>
          </div>
          <div class="stat-money">${moneyDisp}</div>
        </div>
        <div class="p-stat-assets">
          <span class="asset-tag">🪟 株:${stockDisp}</span>
          <span class="asset-tag">🪙 コイン:${coinDisp}</span>
          <span class="asset-tag">📍 ${p.pos}/150</span>
          ${p.restTurns > 0 ? '<span class="asset-tag" style="background:#fee2e2;color:#dc2626;">💤休み</span>' : ''}
        </div>
      `;
      list.appendChild(card);
    });
  }

    function prepareTurn() {
    if (state.phase !== 'game') return;
    saveGame();
    state.isBusy = false;

    renderTokens();
    renderStatusSidebar();
    updateCamera();

    const p = state.players[state.turnIdx];
    const zoneLabel = p.pos < 50 ? 'ゾーン1 (1〜50マス)' : p.pos <= 100 ? 'ゾーン2 (51〜100マス)' : 'ゾーン3 (101〜150マス)';
    document.getElementById('stage-badge').textContent = zoneLabel;
    document.getElementById('turn-banner').textContent = `${p.name} の番！`;

    if (!state.passed50Announced && p.goal50) {
      state.isBusy = true;
      p.money += 10000;
      renderStatusSidebar();
      showEventPopup({
        type: 'positive', badge: '50マス待機ボーナス！', icon: '🏁',
        title: `${p.name} は50マス到着済み！`,
        desc: `みんなが50マスに着くまでお祝いボーナスをゲット！（スキップ）`,
        effectText: '+10,000円',
        autoMs: p.isCpu ? 1300 : 0,
        onOk: () => finishTurn(true)
      });
      return;
    }

    if (p.goalRank > 0) {
      state.isBusy = true;
      showEventPopup({
        type: 'positive', badge: 'ゴール済み！', icon: '👑',
        title: `${p.name} は ${p.goalRank}位でゴール済み！`,
        desc: `全員がゴールするまで待機中！（株やコイン、他プレイヤーからの影響は受けます）`,
        effectText: 'スキップ',
        autoMs: p.isCpu ? 1100 : 0,
        onOk: () => finishTurn(true)
      });
      return;
    }

        if (p.restTurns > 0) {
      state.isBusy = true;
      p.restTurns--;
      renderStatusSidebar();
      const isCompRest = (state.companion.active && state.companion.playerIdx === state.turnIdx);
      showEventPopup({
        type: 'negative', badge: '1回休み！', icon: '💤',
        title: `${p.name} はお休みタイム…`,
        desc: isCompRest
          ? `このターンは休憩します！（※同伴キャラのカウントは1進みます）`
          : `このターンはしっかり休憩します！`,
        effectText: '1回休み',
        autoMs: p.isCpu ? 1300 : 0,
        onOk: () => finishTurn(false, { restedTurn: true, wasCompOwner: isCompRest })
      });
      return;
    }

    const diceDisp = document.getElementById('dice-display');
    const msg = document.getElementById('action-msg');
    const btns = document.getElementById('action-buttons');
    diceDisp.textContent = '🎲';

    if (p.isCpu) {
      msg.textContent = `🤖 ${p.name} がサイコロを振ります…`;
      btns.innerHTML = '';
      cpuAutoTimerId = setTimeout(() => {
        if (state.phase === 'game' && !state.isBusy) rollDice(p);
      }, 650);
    } else {
      msg.textContent = `${p.name} の番！サイコロ（1〜6）を振ってね！`;
      btns.innerHTML = `<button id="btn-roll" class="btn-primary btn-roll">🎲 サイコロを振る (1〜6)</button>`;
      document.getElementById('btn-roll').onclick = () => {
        if (!state.isBusy) rollDice(p);
      };
    }
  }

  function rollDice(p) {
    state.isBusy = true;
    const disp = document.getElementById('dice-display');
    disp.classList.add('rolling');
    document.getElementById('action-buttons').innerHTML = '';

    let ticks = 0;
    const timer = setInterval(() => {
      AssetManager.playSE('dice');
      disp.textContent = 1 + Math.floor(Math.random() * 6);
      ticks++;
      if (ticks >= 11) {
        clearInterval(timer);
        disp.classList.remove('rolling');
        const val = 1 + Math.floor(Math.random() * 6);
        disp.textContent = val;
        document.getElementById('action-msg').textContent = `${val} が出た！進みます！`;
        moveCurrentPlayer(val);
      }
    }, 60);
  }

    function moveCurrentPlayer(steps) {
    const p = state.players[state.turnIdx];
    const before50 = !state.passed50Announced;
    const isCompOwnerOnStart = (!before50 && state.companion.active && state.companion.playerIdx === state.turnIdx);
    const hasActiveCompElsewhere = (!before50 && state.companion.active && state.companion.playerIdx !== state.turnIdx && state.companion.playerIdx >= 0);
    let compDestIdx = null;
    let remaining = steps;
    let dir = 1;

    function stepOnce() {
      if (remaining <= 0) {
        if (compDestIdx !== null) state.companion.playerIdx = compDestIdx;
        const turnMeta = { rolledDice: true, wasCompOwner: isCompOwnerOnStart, compDestIdx };
        handleLandedTile(p.pos, turnMeta);
        return;
      }

      if (before50) {
        p.pos = Math.min(50, p.pos + dir);
        if (p.pos >= 50) remaining = 0;
        else remaining--;
      } else {
        if (dir > 0 && p.pos >= 150) {
          dir = -1;
        }
        p.pos = Math.max(51, p.pos + dir);
        remaining--;
        if (isCompOwnerOnStart) {
          const met = state.players.find((o, idx) => idx !== state.turnIdx && o.goalRank === 0 && o.pos === p.pos);
          if (met) compDestIdx = met.id;
        } else if (hasActiveCompElsewhere) {
          const owner = state.players[state.companion.playerIdx];
          if (owner && owner.goalRank === 0 && owner.pos === p.pos) compDestIdx = state.turnIdx;
        }
      }

      AssetManager.playSE('step');
      renderTokens();
      renderStatusSidebar();
      updateCamera();
      setTimeout(stepOnce, 220);
    }

    setTimeout(stepOnce, 220);
  }


  function teleportOnly(player, targetPos) {
    const minP = !state.passed50Announced ? 0 : 50;
    const maxP = !state.passed50Announced ? 50 : 150;
    player.pos = Math.max(minP, Math.min(maxP, targetPos));
    if (!state.passed50Announced && player.pos >= 50) player.goal50 = true;
    renderTokens();
    renderStatusSidebar();
    updateCamera();
  }

    function handleLandedTile(tileId, turnMeta = {}) {
    const p = state.players[state.turnIdx];
    const tile = state.tiles[tileId];
    if (!tile) { finishTurn(false, turnMeta); return; }

    if (!state.passed50Announced && tileId >= 50) {
      p.pos = 50;
      p.goal50 = true;
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');
      showEventPopup({
        type: 'positive', badge: '50マス到着！', icon: '🏁',
        title: `${p.name} が50マスに到着！`,
        desc: `全員が50マスに集まるまで待機！次の番から毎回 +10,000円 貰えます！`,
        effectText: '50マス到着！',
        autoMs: p.isCpu ? 1500 : 0,
        onOk: () => finishTurn(true, turnMeta)
      });
      return;
    }

    if (tileId === 150) {
      p.pos = 150;
      state.goalCount++;
      p.goalRank = state.goalCount;
      let bonus = 0;
      if (p.goalRank === 1) bonus = 50000;
      else if (p.goalRank === 2) bonus = 30000;
      p.money += bonus;
      p.hideMoney = true;

      if (state.goalCount === 1 && state.companion.active) {
        state.companion.active = false;
        state.companion.playerIdx = -1;
      }

      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');
      renderStatusSidebar();
      showEventPopup({
        type: 'positive', badge: `第${p.goalRank}位 ゴール！！`, icon: '👑',
        title: `${p.name} が150マス目ジャストゴール！`,
        desc: `${bonus > 0 ? `順位特典 +${bonus.toLocaleString()}円 を獲得！` : 'ゴールお疲れさま！'}\n※最終発表まで所持金は「？？？円」に伏せられます！`,
        effectText: bonus > 0 ? `順位特典 +${bonus.toLocaleString()}円` : 'GOAL!!',
        autoMs: p.isCpu ? 1600 : 0,
        onOk: () => finishTurn(true, turnMeta)
      });
      return;
    }

    const inZ1 = tileId < 50;
    const inZ2 = tileId >= 51 && tileId <= 100;
    const autoWait = p.isCpu ? 1500 : 0;

        switch (tile.type) {
      case 'plus': {
        let amt = 0;
        if (inZ1) amt = 2000 + Math.floor(Math.random() * 7) * 500;
        else if (inZ2) amt = 3000 + Math.floor(Math.random() * 9) * 500;
        else amt = 5000 + Math.floor(Math.random() * 8) * 1000;
        const msg = CommentManager.draw('plus');
        p.money += amt;
        renderStatusSidebar();
        AssetManager.playSE('plus');
        AssetManager.triggerFX('positive');
        showEventPopup({
          type: 'positive', badge: 'プラスマス！', icon: '💰',
          title: `${p.name} ラッキー！`, desc: msg, effectText: `+${amt.toLocaleString()}円`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'minus': {
        let amt = 0;
        if (inZ1) amt = 2000 + Math.floor(Math.random() * 7) * 500;
        else if (inZ2) amt = 3000 + Math.floor(Math.random() * 9) * 500;
        else amt = 4000 + Math.floor(Math.random() * 7) * 1000;
        const msg = CommentManager.draw('minus');
        p.money -= amt;
        renderStatusSidebar();
        AssetManager.playSE('minus');
        AssetManager.triggerFX('negative');
        showEventPopup({
          type: 'negative', badge: 'マイナスマス…', icon: '💸',
          title: `${p.name} ショック！`, desc: msg, effectText: `-${amt.toLocaleString()}円`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'steal': {
        let amt = 0;
        if (inZ1) amt = 2000 + Math.floor(Math.random() * 7) * 500;
        else if (inZ2) amt = 3000 + Math.floor(Math.random() * 9) * 500;
        else amt = 5000 + Math.floor(Math.random() * 6) * 1000;

        const others = state.players.filter(o => o.id !== p.id);
        const target = others[Math.floor(Math.random() * others.length)];
        target.money -= amt;
        p.money += amt;
        renderStatusSidebar();
        AssetManager.playSE('happening');
        const msg = CommentManager.draw('steal');
        showEventPopup({
          type: 'happening', badge: '横取りマス！', icon: '🦝',
          title: `${target.name} から ${amt.toLocaleString()}円 横取り！`,
          desc: msg, effectText: `${target.name} → +${amt.toLocaleString()}円`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'move': {
        const offsets = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
        const delta = offsets[Math.floor(Math.random() * offsets.length)];
        const msg = delta > 0 ? CommentManager.draw('move_fwd') : CommentManager.draw('move_back');
        AssetManager.playSE('happening');
        showEventPopup({
          type: 'happening', badge: '移動マス！', icon: delta > 0 ? '🚀' : '🔙',
          title: `${delta > 0 ? delta + 'マス進む' : Math.abs(delta) + 'マス戻る'}！`,
          desc: `${msg}（※移動先の効果は発動しません）`,
          effectText: `${delta > 0 ? '+' : ''}${delta}マス`,
          autoMs: autoWait,
          onOk: () => {
            const minP = inZ1 ? 0 : 51;
            const maxP = inZ1 ? 49 : 100;
            teleportOnly(p, Math.max(minP, Math.min(maxP, p.pos + delta)));
            finishTurn(false, turnMeta);
          }
        });
        break;
      }

      case 'rest': {
        p.restTurns += 1;
        renderStatusSidebar();
        AssetManager.playSE('minus');
        const msg = CommentManager.draw('rest');
        showEventPopup({
          type: 'negative', badge: '1回休みマス！', icon: '💤',
          title: `${p.name} お休み…`, desc: msg, effectText: '次回1回休み',
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'asset_gift': {
        const isStock = Math.random() < 0.5;
        const amt = (1 + Math.floor(Math.random() * 5)) * 1000;
        if (isStock) p.stock += amt; else p.coin += amt;
        renderStatusSidebar();
        AssetManager.playSE('plus');
        AssetManager.triggerFX('positive');
        const msg = CommentManager.draw('asset_gift');
        showEventPopup({
          type: 'positive', badge: '資産プレゼントマス！', icon: isStock ? '🪟' : '🪙',
          title: `${isStock ? 'マドリエ株' : 'ノリコイン'} をゲット！`,
          desc: msg,
          effectText: `+${amt.toLocaleString()}円分`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'invest':
        handleInvestTile(p, turnMeta);
        break;

      case 'minigame':
        handleSoloMinigameTile(p, turnMeta);
        break;

      case 'stock_up': {
        const pct = 10 + Math.floor(Math.random() * 5) * 5;
        p.stock = Math.round(p.stock * (1 + pct / 100));
        renderStatusSidebar();
        AssetManager.playSE('plus');
        const msg = CommentManager.draw('stock_up');
        showEventPopup({
          type: 'positive', badge: 'マドリエ株 上昇！', icon: '📈',
          title: `${p.name} の株が ${pct}% アップ！`,
          desc: msg, effectText: `株 +${pct}%`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'stock_down': {
        const pct = 10 + Math.floor(Math.random() * 5) * 5;
        p.stock = Math.round(p.stock * (1 - pct / 100));
        renderStatusSidebar();
        AssetManager.playSE('minus');
        const msg = CommentManager.draw('stock_down');
        showEventPopup({
          type: 'negative', badge: 'マドリエ株 下落…', icon: '📉',
          title: `${p.name} の株が ${pct}% ダウン…`,
          desc: msg, effectText: `株 -${pct}%`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'coin_up': {
        const pct = (1 + Math.floor(Math.random() * 5)) * 10;
        p.coin = Math.round(p.coin * (1 + pct / 100));
        renderStatusSidebar();
        AssetManager.playSE('plus');
        const msg = CommentManager.draw('coin_up');
        showEventPopup({
          type: 'positive', badge: 'ノリコイン 上昇！', icon: '🪙',
          title: `${p.name} のコインが ${pct}% アップ！`,
          desc: msg, effectText: `コイン +${pct}%`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'coin_down': {
        const pct = (1 + Math.floor(Math.random() * 5)) * 10;
        p.coin = Math.round(p.coin * (1 - pct / 100));
        renderStatusSidebar();
        AssetManager.playSE('minus');
        const msg = CommentManager.draw('coin_down');
        showEventPopup({
          type: 'negative', badge: 'ノリコイン 下落…', icon: '🪨',
          title: `${p.name} のコインが ${pct}% ダウン…`,
          desc: msg, effectText: `コイン -${pct}%`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'steal_all': {
        let sum = 0;
        state.players.forEach(o => { if (o.id !== p.id) { o.money -= 5000; sum += 5000; } });
        p.money += sum;
        renderStatusSidebar();
        AssetManager.playSE('happening');
        const msg = CommentManager.draw('steal_all');
        showEventPopup({
          type: 'happening', badge: '全員から横取り！', icon: '😈',
          title: `${p.name} が全員から5,000円ずつ徴収！`,
          desc: msg, effectText: `+${sum.toLocaleString()}円`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'steal_stock': {
        let sum = 0;
        state.players.forEach(o => {
          if (o.id !== p.id && o.stock > 0) {
            const take = Math.min(1000, o.stock);
            o.stock -= take;
            sum += take;
          }
        });
        p.stock += sum;
        renderStatusSidebar();
        AssetManager.playSE('happening');
        const msg = CommentManager.draw('steal_stock');
        showEventPopup({
          type: 'happening', badge: '全員から株奪い！', icon: '📊',
          title: `他の全員からマドリエ株を1,000円分ずつ回収！`,
          desc: `${msg}（※足りない人からはある分だけ回収）合計 ${sum.toLocaleString()}円分ゲット！`,
          effectText: `株 +${sum.toLocaleString()}円分`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      case 'steal_coin': {
        let sum = 0;
        state.players.forEach(o => {
          if (o.id !== p.id && o.coin > 0) {
            const take = Math.min(1000, o.coin);
            o.coin -= take;
            sum += take;
          }
        });
        p.coin += sum;
        renderStatusSidebar();
        AssetManager.playSE('happening');
        const msg = CommentManager.draw('steal_coin');
        showEventPopup({
          type: 'happening', badge: '全員からコイン奪い！', icon: '🧲',
          title: `他の全員からノリコインを1,000円分ずつ吸収！`,
          desc: `${msg} 合計 ${sum.toLocaleString()}円分ゲット！`,
          effectText: `コイン +${sum.toLocaleString()}円分`,
          autoMs: autoWait, onOk: () => finishTurn(false, turnMeta)
        });
        break;
      }

      default:
        finishTurn(false, turnMeta);
    }
  }


    function handleInvestTile(p, turnMeta = {}) {
    if (p.money < 10000) {
      AssetManager.playSE('button');
      showEventPopup({
        type: 'negative', badge: '証券会社マス', icon: '🏦',
        title: `${p.name} 資金不足…`,
        desc: `株やコイン（10,000円）を買いたいけれど、所持金が足りないため見送りました！`,
        effectText: '購入せず',
        autoMs: p.isCpu ? 1200 : 0, onOk: () => finishTurn(false, turnMeta)
      });
      return;
    }

    if (p.isCpu) {
      const choice = Math.floor(Math.random() * 3);
      let title = `${p.name}（CPU）は購入を見送った`, eff = '0円';
      if (choice === 0) {
        p.money -= 10000; p.stock += 10000;
        title = `${p.name}（CPU）は マドリエ株 を購入！`; eff = '株 +10,000円分';
      } else if (choice === 1) {
        p.money -= 10000; p.coin += 10000;
        title = `${p.name}（CPU）は ノリコイン を購入！`; eff = 'コイン +10,000円分';
      }
      renderStatusSidebar();
      AssetManager.playSE('plus');
      showEventPopup({
        type: 'positive', badge: '証券会社マス', icon: '🏦',
        title, desc: `手堅く資産を運用しています！`, effectText: eff,
        autoMs: 1300, onOk: () => finishTurn(false, turnMeta)
      });
      return;
    }

    const modal = document.getElementById('modal-invest');
    document.getElementById('invest-player-info').textContent =
      `${p.name} の所持金：${p.money.toLocaleString()}円（株:${p.stock.toLocaleString()}円 / コイン:${p.coin.toLocaleString()}円）`;
    modal.classList.remove('hidden');

    document.getElementById('btn-buy-stock').onclick = () => {
      modal.classList.add('hidden');
      p.money -= 10000; p.stock += 10000;
      AssetManager.playSE('plus'); renderStatusSidebar(); finishTurn(false, turnMeta);
    };
    document.getElementById('btn-buy-coin').onclick = () => {
      modal.classList.add('hidden');
      p.money -= 10000; p.coin += 10000;
      AssetManager.playSE('plus'); renderStatusSidebar(); finishTurn(false, turnMeta);
    };
    document.getElementById('btn-buy-none').onclick = () => {
      modal.classList.add('hidden');
      AssetManager.playSE('button'); finishTurn(false, turnMeta);
    };
  }

   // ★個人ミニゲーム（AI系40% / アクション・暗記系60%）
  function handleSoloMinigameTile(p, turnMeta = {}) {
    const isSpecial = Math.random() < 0.40;
    const gameId = isSpecial
      ? drawFromDeck('solo_special_mgs', ['draw_solo', 'monomane_solo', 'hint_ai'])
      : drawFromDeck('solo_classic_mgs', ['sash_memo', 'bowl_solo', 'sash_stack', 'batting_solo']);

    if (p.isCpu) {
      const win = Math.random() < 0.62;
            const prizePool = new Array(3000, 5000, 7000, 10000);

      const reward = win ? prizePool[Math.floor(Math.random() * prizePool.length)] : 0;
      p.money += reward;
      renderStatusSidebar();
      AssetManager.playSE(win ? 'plus' : 'minus');
      showEventPopup({
        type: win ? 'positive' : 'negative',
        badge: 'CPU ミニゲーム結果', icon: win ? '🏆' : '💦',
        title: `${p.name}（CPU）のチャレンジ！`,
        desc: win ? `見事ミニゲームを攻略して賞金をゲット！` : `今回は惜しくも失敗したようだ…`,
        effectText: win ? `+${reward.toLocaleString()}円` : '+0円',
        autoMs: 1400, onOk: () => finishTurn(false, turnMeta)
      });
      return;
    }

    launchMinigame(gameId, { player: p }, (res) => {
      const reward = (res && res.reward) ? res.reward : 0;
      if (reward > 0) {
        p.money += reward;
        renderStatusSidebar();
        AssetManager.playSE('fanfare');
        AssetManager.triggerFX('confetti');
        showEventPopup({
          type: 'positive', badge: 'ミニゲームクリア！', icon: '🏆',
          title: `${p.name} おめでとう！`,
          desc: (res && res.message) || `見事賞金を獲得しました！`,
          effectText: `+${reward.toLocaleString()}円`,
          onOk: () => finishTurn(false, turnMeta)
        });
      } else {
        AssetManager.playSE('minus');
        showEventPopup({
          type: 'negative', badge: 'チャレンジ失敗…', icon: '💦',
          title: `${p.name} 残念！`,
          desc: (res && res.message) || `今回は賞金獲得ならず！`,
          effectText: '+0円',
          onOk: () => finishTurn(false, turnMeta)
        });
      }
    });
  }


    function finishTurn(skipSudden = false, turnMeta = {}) {
    if (state.phase !== 'game') return;

    if (!state.passed50Announced && state.players.every(p => p.goal50)) {
      state.passed50Announced = true;
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');
      AssetManager.playBGM('stage2');
      showEventPopup({
        type: 'happening', badge: '全員50マス到着！！', icon: '🚀',
        title: 'ゾーン2（51〜100マス）へ突入！',
        desc: `証券会社や個人ミニゲーム、さらに「エンジェル＆デビル」が登場するぞ！`,
        effectText: '51〜100解禁！',
        onOk: () => {
          state.turnIdx = (state.turnIdx + 1) % state.players.length;
          runCompanionDrawRoulette(() => prepareTurn());
        }
      });
      return;
    }

    if (state.players.every(p => p.goalRank > 0)) {
      startEndingSequence();
      return;
    }

    if (state.companion.active && (turnMeta.rolledDice || turnMeta.restedTurn)) {
      if (turnMeta.compDestIdx !== null && turnMeta.compDestIdx !== undefined) {
        const destP = state.players[turnMeta.compDestIdx];
        const isAng = state.companion.type === 'angel';
        const actionLabel = turnMeta.wasCompOwner ? '擦り付け・移動！' : 'すれ違い奪取！';
        renderStatusSidebar();
        AssetManager.playSE('happening');
        showEventPopup({
          type: 'happening',
          badge: isAng ? `👼 エンジェル${actionLabel}` : `😈 デビル${actionLabel}`,
          icon: isAng ? '👼' : '😈',
          title: `${destP.name} に${isAng ? 'エンジェル' : 'デビル'}が移った！`,
          desc: `すれ違いにより、残りカウント「${state.companion.count}」のまま ${destP.name} へ移動しました！`,
          effectText: `残り ${state.companion.count}回`,
          autoMs: destP.isCpu ? 1500 : 0,
          onOk: () => proceedToSudden(skipSudden)
        });
        return;
      } else if (turnMeta.wasCompOwner) {
        state.companion.count = Math.max(0, state.companion.count - 1);
        renderStatusSidebar();
        if (state.companion.count === 0) {
          runCompanionRouletteEvent(() => proceedToSudden(skipSudden));
          return;
        }
      }
    }

    proceedToSudden(skipSudden);
  }

  function proceedToSudden(skipSudden) {
    if (state.players.every(p => p.goalRank > 0)) {
      startEndingSequence();
      return;
    }
    const curP = state.players[state.turnIdx];
    if (!skipSudden && curP.pos >= 101 && !curP.goalRank && Math.random() < 0.25) {
      triggerZone3SuddenEvent();
      return;
    }
    state.turnIdx = (state.turnIdx + 1) % state.players.length;
    prepareTurn();
  }

  function runCompanionDrawRoulette(onDone) {
    if (state.goalCount > 0) { if (onDone) onDone(); return; }
    const modal = document.getElementById('modal-angel-devil'), card = document.getElementById('ad-card');
    const badge = document.getElementById('ad-badge'), icon = document.getElementById('ad-icon');
    const title = document.getElementById('ad-title'), desc = document.getElementById('ad-desc'), box = document.getElementById('ad-roulette-box');
    const spinBtn = document.getElementById('ad-btn-spin'), okBtn = document.getElementById('ad-btn-ok');

    card.className = 'event-card fx-happening';
    badge.textContent = '✨ 同伴キャラ抽選会！'; badge.style.background = '#7c3aed';
    icon.innerHTML = `${AssetManager.getCharHTML('angel', '👼', 54)} ❓ ${AssetManager.getCharHTML('devil', '😈', 54)}`;
    title.textContent = 'エンジェル or デビル、誰に付く！？';
    desc.textContent = '全プレイヤーからランダムで同伴相手＆種類（3〜4回）が決定！';
    box.textContent = '🎲 ボタンを押して抽選！';
    spinBtn.textContent = '🎰 同伴ルーレットを回す！';
    spinBtn.classList.remove('hidden'); okBtn.classList.add('hidden'); modal.classList.remove('hidden');

    spinBtn.onclick = () => {
      spinBtn.classList.add('hidden');
      let ticks = 0;
      const timer = setInterval(() => {
        AssetManager.playSE('dice');
        const rndP = state.players[Math.floor(Math.random() * state.players.length)];
        box.textContent = `${Math.random() < 0.5 ? '👼エンジェル' : '😈デビル'} → ${rndP.name}`;
        if (++ticks >= 14) {
          clearInterval(timer);
          const chosenIdx = Math.floor(Math.random() * state.players.length);
          const chosenType = Math.random() < 0.5 ? 'angel' : 'devil';
          const initCount = 3 + Math.floor(Math.random() * 2);
          state.companion = { active: true, type: chosenType, playerIdx: chosenIdx, count: initCount };
          const isAng = chosenType === 'angel';
          card.className = `event-card ${isAng ? 'fx-angel' : 'fx-devil'}`;
          icon.innerHTML = AssetManager.getCharHTML(chosenType, isAng ? '👼' : '😈', 76);
          title.textContent = `${state.players[chosenIdx].name} に決定！！`;
          desc.textContent = isAng ? `カウント0で持ち現金の5〜20%が最大3倍になる大天使！` : `カウント0で強制ギャンブルの小悪魔！すれ違って擦り付けろ！`;
          box.textContent = `${isAng ? '👼 エンジェル' : '😈 デビル'} × ${state.players[chosenIdx].name}（${initCount}回）`;
          AssetManager.playSE(isAng ? 'fanfare' : 'alert'); renderStatusSidebar();
          okBtn.textContent = 'OK！ゲームへ'; okBtn.classList.remove('hidden');
          okBtn.onclick = () => { AssetManager.playSE('button'); modal.classList.add('hidden'); if (onDone) onDone(); };
        }
      }, 75);
    };
  }

  function runCompanionRouletteEvent(onDone) {
    const p = state.players[state.companion.playerIdx], isAng = state.companion.type === 'angel';
    const modal = document.getElementById('modal-angel-devil'), card = document.getElementById('ad-card');
    const badge = document.getElementById('ad-badge'), icon = document.getElementById('ad-icon');
    const title = document.getElementById('ad-title'), desc = document.getElementById('ad-desc'), box = document.getElementById('ad-roulette-box');
    const spinBtn = document.getElementById('ad-btn-spin'), okBtn = document.getElementById('ad-btn-ok');

    card.className = `event-card ${isAng ? 'fx-angel' : 'fx-devil'}`;
    badge.textContent = isAng ? '👼 エンジェル・イベント発動！' : '😈 デビル・イベント発動！';
    badge.style.background = isAng ? '#ca8a04' : '#7e22ce';
    icon.innerHTML = AssetManager.getCharHTML(isAng ? 'angel' : 'devil', isAng ? '👼' : '😈', 76);
    title.textContent = `${p.name} の運命ルーレット！`;
    desc.textContent = isAng
      ? `持ち現金の 5%・10%・20% を賭けて、3倍(20%) / 2倍(40%) / 1倍(20%) / 0倍(20%)！`
      : `持ち現金の 5%・10%・20% を賭けて、2倍(20%) / 0.5倍(40%) / 1倍(20%) / 0倍(20%)！`;
    box.textContent = '運命のルーレットを回そう！';
    spinBtn.textContent = '🎰 賭け金＆倍率ルーレット！';
    spinBtn.classList.remove('hidden'); okBtn.classList.add('hidden'); modal.classList.remove('hidden');
    AssetManager.playSE('alert');

    const startSpin = () => {
      spinBtn.classList.add('hidden');
      const finalPct = [5, 10, 20][Math.floor(Math.random() * 3)];
      const r = Math.random();
      let finalMult = 1;
      if (isAng) finalMult = r < 0.20 ? 3 : r < 0.60 ? 2 : r < 0.80 ? 1 : 0;
      else finalMult = r < 0.20 ? 2 : r < 0.60 ? 0.5 : r < 0.80 ? 1 : 0;

      let ticks = 0;
      const multSample = isAng ? [3, 2, 1, 0] : [2, 0.5, 1, 0];
      const timer = setInterval(() => {
        AssetManager.playSE('dice');
        box.textContent = `賭け:${[5, 10, 20][Math.floor(Math.random() * 3)]}% × ${multSample[Math.floor(Math.random() * 4)]}倍！`;
        if (++ticks >= 16) {
          clearInterval(timer);
          const safeCash = Math.max(0, p.money);
          const betAmt = Math.round(safeCash * (finalPct / 100));
          const returnAmt = Math.round(betAmt * finalMult);
          const diff = returnAmt - betAmt;
          p.money += diff; renderStatusSidebar();
          box.textContent = `賭け:${finalPct}% (${betAmt.toLocaleString()}円) × ${finalMult}倍 ＝ ${diff >= 0 ? '+' : ''}${diff.toLocaleString()}円！`;
          AssetManager.playSE(diff > 0 ? 'fanfare' : diff < 0 ? 'minus' : 'button');
          if (diff > 0) AssetManager.triggerFX('positive');
          okBtn.textContent = '次へ（次の同伴抽選）'; okBtn.classList.remove('hidden');
          const goNext = () => { AssetManager.playSE('button'); modal.classList.add('hidden'); runCompanionDrawRoulette(onDone); };
          okBtn.onclick = goNext;
          if (p.isCpu) setTimeout(goNext, 1600);
        }
      }, 75);
    };

    spinBtn.onclick = startSpin;
    if (p.isCpu) setTimeout(startSpin, 900);
  }

  function advanceAfterSudden() {
    if (state.players.every(p => p.goalRank > 0)) {
      startEndingSequence();
      return;
    }
    state.turnIdx = (state.turnIdx + 1) % state.players.length;
    prepareTurn();
  }

  // ★101〜150マス突発イベント（ハンドベルサバイバル＆しりとり参戦！）
  function triggerZone3SuddenEvent() {
    AssetManager.playSE('alert');
    AssetManager.triggerFX('confetti');

    const weightedPool = [1, 2, 3, 4, 5, 6, 6, 7, 8, 1];
    const kind = weightedPool[Math.floor(Math.random() * weightedPool.length)];
    let title = '', desc = '', eff = '';

    switch (kind) {
      case 1: {
        const pct = 10 + Math.floor(Math.random() * 5) * 5;
        state.players.forEach(p => { p.stock = Math.round(p.stock * (1 + pct / 100)); });
        title = `【突発】マドリエ株が ${pct}% 上昇！`;
        desc = CommentManager.draw('stock_up');
        eff = `全員 株+${pct}%`;
        break;
      }
      case 2: {
        const pct = 5 + Math.floor(Math.random() * 4) * 5;
        state.players.forEach(p => { p.stock = Math.round(p.stock * (1 - pct / 100)); });
        title = `【突発】マドリエ株が ${pct}% 下落…`;
        desc = CommentManager.draw('stock_down');
        eff = `全員 株-${pct}%`;
        break;
      }
      case 3: {
        const pct = 10 + Math.floor(Math.random() * 11) * 5;
        state.players.forEach(p => { p.coin = Math.round(p.coin * (1 + pct / 100)); });
        title = `【突発】ノリコインが ${pct}% 急騰！！`;
        desc = CommentManager.draw('coin_up');
        eff = `全員 コイン+${pct}%`;
        break;
      }
      case 4: {
        const pct = 10 + Math.floor(Math.random() * 5) * 5;
        state.players.forEach(p => { p.coin = Math.round(p.coin * (1 - pct / 100)); });
        title = `【突発】ノリコインが ${pct}% 下落…`;
        desc = CommentManager.draw('coin_down');
        eff = `全員 コイン-${pct}%`;
        break;
      }
      case 5: {
        const activePlayers = state.players.filter(p => p.goalRank === 0);
        if (activePlayers.length >= 2) {
          const positions = shuffleArr(activePlayers.map(p => p.pos));
          activePlayers.forEach((p, idx) => { p.pos = positions[idx]; });
          renderTokens();
          updateCamera();
        }
        title = `【突発】みんなの位置シャッフル！！`;
        desc = `謎の時空ワープ発生！まだゴールしていない全員の場所が入れ替わった！`;
        eff = `位置シャッフル！`;
        break;
      }
                        case 6: {
        const isAiBattle = Math.random() < 0.35;
        const battleId = isAiBattle
          ? drawFromDeck('solo_ai_battles', ['draw_battle'])
          : drawFromDeck('solo_nonai_battles', ['sash_stack', 'bowl_battle', 'timer_battle']);
        const bNames = {
          sash_stack: 'サッシ屋バランス対決',
          bowl_battle: '3F 10ピンボウリング対決',
          draw_battle: 'AIお絵描き上手い順対決',
          timer_battle: '体内時計ストップタイマー対決'
        };


        showEventPopup({
          type: 'sudden', badge: '🚨 突発 みんなで対決！', icon: '⚔️',
          title: `全員バトル【${bNames[battleId]}】！`,
          desc: `全員参加でガチンコ勝負！（1位 +20,000円 / 2位 +10,000円）`,
          effectText: '1位+2万円 / 2位+1万円',
          onOk: () => runSoloBattleMinigame(battleId, bNames[battleId])
        });
        return;
      }
      case 7: {
        const amt = (1 + Math.floor(Math.random() * 3)) * 1000;
        state.players.forEach(p => { p.stock += amt; });
        title = `【突発】マドリエ株の特別配当！`;
        desc = CommentManager.draw('asset_gift');
        eff = `全員 株+${amt.toLocaleString()}円分`;
        break;
      }
      default: {
        const amt = (1 + Math.floor(Math.random() * 3)) * 1000;
        state.players.forEach(p => { p.coin += amt; });
        title = `【突発】ノリコインのエアドロップ！`;
        desc = CommentManager.draw('asset_gift');
        eff = `全員 コイン+${amt.toLocaleString()}円分`;
      }
    }

    renderStatusSidebar();
    showEventPopup({
      type: 'sudden', badge: '🚨 突発イベント発生！', icon: '📢',
      title, desc, effectText: eff,
      onOk: () => advanceAfterSudden()
    });
  }

  function runSoloBattleMinigame(gameId, gameName) {
    const ctx = (gameId === 'sash_stack')
      ? { battlePlayers: state.players }
      : { players: state.players };

    launchMinigame(gameId, ctx, (res) => {
      let ranked = [];
      let descLine = '';

      if (res && Array.isArray(res.ranking)) {
        ranked = res.ranking;
        descLine = ranked.map((p, i) => `${i + 1}位:${p.name}`).join(' ／ ');
      } else if (res && Array.isArray(res.scores)) {
        const sorted = [...res.scores].sort((a, b) => b.score - a.score);
        ranked = sorted.map(s => s.player);
        descLine = sorted.map(s => `${s.player.name}:${s.score}点`).join(' ／ ');
      } else {
        ranked = [...state.players];
      }

      if (ranked[0]) ranked[0].money += 20000;
      if (ranked[1]) ranked[1].money += 10000;
      renderStatusSidebar();
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');

      showEventPopup({
        type: 'happening', badge: `🏆 ${gameName} 結果！`, icon: '🏆',
        title: `1位 ${ranked[0]?.name} (+20,000円)！`,
        desc: `${descLine}${ranked[1] ? `（2位 ${ranked[1].name} +10,000円）` : ''}`,
        effectText: `1位+2万 / 2位+1万`,
        onOk: () => advanceAfterSudden()
      });
    });
  }

    function startEndingSequence() {
    clearSave();
    state.phase = 'ending';
    AssetManager.playBGM('result');

    AssetManager.playSE('fanfare');
    AssetManager.triggerFX('confetti');

    state.players.forEach(p => {
      p.stockBonus = Math.round(p.stock * 1.2);
      p.coinBonus = Math.round(p.coin * 1.3);
      p.finalMoney = p.money + p.stockBonus + p.coinBonus;
    });

    const ranked = [...state.players].sort((a, b) => b.finalMoney - a.finalMoney);
    showScreen('screen-ending');

    const first = state.players.find(p => p.goalRank === 1) || ranked[0];
    const pNames = state.players.map(p => p.name);
    const pick = (i) => pNames[i % pNames.length];

    const script = [
      { sec: 0,   char: 'mikey',      emoji: '🏍️', name: 'マイキー',        text: `「おいおい、全員150マスゴールしたな！一番先に着いたのは ${first.name} か！さすがだな！」` },
      { sec: 8,   char: 'nozaki',     emoji: '🚓', name: '野崎',            text: `「だが油断するなよ！ゴール後の株やコインの変動で順位がひっくり返ってるかもしれん！」` },
      { sec: 16,  char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「今、マドリエ株（+20%）とノリコイン（+30%）を全員分まとめて精算中です！」` },
      { sec: 25,  char: 'draken',     emoji: '🐉', name: 'ドラケン',        text: `「杉戸から春日部まで駆け抜けた大冒険だったな！${pick(0)} も ${pick(1)} も気合入ってたぜ！」` },
      { sec: 34,  char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「それにしてもサッシ屋マドリエのじいじやばあば、みんな本当に仲が良いな…」` },
      { sec: 43,  char: 'chifuyu',    emoji: '🐈', name: '千冬',            text: `「場地さん見ました！？${pick(2)} の逆転劇、めちゃくちゃ熱かったですよね！」` },
      { sec: 52,  char: 'baji',       emoji: '🔥', name: '場地',            text: `「おう！お前ら全員最高に輝いてたぜ！今夜はペヤング…じゃなくてお祝いのパーティーだな！」` },
      { sec: 61,  char: 'drum',       emoji: '📱', name: 'ドラム',          text: `「ピロリロリン♪『アルちゃんも可愛かったよね！やっくんとゆりちゃんの整骨院に行きたいよ！』」` },
      { sec: 70,  char: 'takachan',   emoji: '🧵', name: 'たかちゃん',      text: `「りのちゃんやゆりちゃん達の応援もあって、イオンやララガーデンでの思い出もいっぱいだ！」` },
      { sec: 79,  char: 'hina',       emoji: '🍀', name: 'ひな',            text: `「みんなすごい接戦でしたね！いったい誰が1位になるのかドキドキします！」` },
      { sec: 88,  char: 'ema',        emoji: '🎀', name: 'エマ',            text: `「あともう少しで計算が終わるみたい！みんな結果を見る準備はいい？」` },
      { sec: 97,  char: 'shinichiro', emoji: '🔧', name: '真一郎',          text: `「バイクもサッシも人間関係も、コツコツ積み重ねが一番大事だな！いい勝負だった！」` },
      { sec: 106, char: 'kurosu',     emoji: '🕶️', name: '黒須',            text: `「乃木さん、すべての精算データが完了しました！まもなく最終発表のロックが外れます！」` },
      { sec: 114, char: 'mikey',      emoji: '🏍️', name: 'マイキー',        text: `「よっしゃ！みんな準備しろよ！カウントダウン開始だ！！」` },
      { sec: 120, char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「結果発表！！」` }
    ];

    const avEl = document.getElementById('end-avatar');
    const txtEl = document.getElementById('end-text');
    const timEl = document.getElementById('end-timer');

    let nextIdx = 0;
    const TOTAL = 120;
    const startMs = Date.now();

    function showLine(line) {
      avEl.innerHTML = AssetManager.getCharHTML(line.char, line.emoji, 54);
      txtEl.textContent = `${line.name} ${line.text}`;
      AssetManager.playSE('step');
    }

    let taps = 0, tapReset = null;
    avEl.onclick = () => {
      taps++;
      clearTimeout(tapReset);
      tapReset = setTimeout(() => { taps = 0; }, 1200);
      if (taps >= 5) {
        taps = 0;
        clearAllTimers();
        showFinalResults(ranked);
      }
    };

    showLine(script[0]);
    nextIdx = 1;

    endTimerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startMs) / 1000);
      const rem = Math.max(0, TOTAL - elapsed);
      const m = Math.floor(rem / 60);
      const s = String(rem % 60).padStart(2, '0');
      timEl.textContent = `結果発表まで… あと ${m}:${s}`;

      while (nextIdx < script.length && elapsed >= script[nextIdx].sec) {
        showLine(script[nextIdx]);
        nextIdx++;
      }

      if (rem <= 0) {
        clearAllTimers();
        showFinalResults(ranked);
      }
    }, 500);
  }

  function showFinalResults(ranked) {
    state.phase = 'result';
    AssetManager.playSE('fanfare');
    AssetManager.triggerFX('confetti');

    const podium = document.getElementById('result-podium');
    podium.innerHTML = '';

    ranked.forEach((p, idx) => {
      const rank = idx + 1;
      const medal = rank === 1 ? '🥇 1位' : rank === 2 ? '🥈 2位' : rank === 3 ? '🥉 3位' : `${rank}位`;
      const tk = AssetManager.getTokenInfo(p.tokenId);
      const card = document.createElement('div');
      card.className = `podium-card rank-${rank}`;
      card.innerHTML = `
        <div class="podium-rank">${medal}</div>
        <div style="margin:4px auto;width:36px;height:36px;border-radius:50%;background:${tk.bg};display:flex;align-items:center;justify-content:center;">
          ${AssetManager.renderTokenHTML(p.tokenId, 28)}
        </div>
        <div class="podium-name">${p.name}</div>
        <div class="podium-money">${p.finalMoney.toLocaleString()}円</div>
        <div class="podium-detail">
          現金 ${p.money.toLocaleString()}円<br>
          ＋株(+20%) ${p.stockBonus.toLocaleString()}円<br>
          ＋コイン(+30%) ${p.coinBonus.toLocaleString()}円
        </div>
      `;
      podium.appendChild(card);
    });

    showScreen('screen-result');
  }

  function showEventPopup({ type, badge, icon, title, desc, effectText, autoMs = 0, onOk }) {
    const modal = document.getElementById('modal-event');
    const card = document.getElementById('event-card');
    card.className = 'event-card';
    if (type === 'positive') card.classList.add('fx-positive');
    else if (type === 'negative') card.classList.add('fx-negative');
    else if (type === 'happening') card.classList.add('fx-happening');
    else if (type === 'sudden') card.classList.add('fx-sudden');

    const bEl = document.getElementById('event-type-badge');
    bEl.textContent = badge;
    bEl.style.background =
      type === 'positive' ? '#059669' :
      type === 'negative' ? '#dc2626' :
      type === 'sudden'   ? '#b91c1c' : '#7c3aed';

    const iconEl = document.getElementById('event-icon');
    iconEl.innerHTML = AssetManager.getEventIconHTML(`${title} ${desc}`, icon, 76);

    document.getElementById('event-title').textContent = title;
    document.getElementById('event-desc').innerHTML = desc.replace(/\n/g, '<br>');
    document.getElementById('event-effect-val').textContent = effectText;

    modal.classList.remove('hidden');

    let closed = false;
    let tId = null;
    const closeAndGo = () => {
      if (closed) return;
      closed = true;
      if (tId) clearTimeout(tId);
      modal.classList.add('hidden');
      if (onOk) onOk();
    };

    document.getElementById('btn-event-ok').onclick = () => {
      AssetManager.playSE('button');
      closeAndGo();
    };

    if (autoMs > 0) {
      tId = setTimeout(closeAndGo, autoMs);
    }
  }

  function launchMinigame(gameId, context, onComplete) {
    const overlay = document.getElementById('modal-minigame');
    const container = document.getElementById('mg-container');
    container.innerHTML = '';
    overlay.classList.remove('hidden');

    const finish = (result) => {
      overlay.classList.add('hidden');
      container.innerHTML = '';
      if (state.phase === 'game') {
        const cur = state.players[state.turnIdx];
        AssetManager.playBGM(cur && cur.pos > 50 ? 'stage2' : 'stage1');
      }
      onComplete(result);
    };

    if (window.MiniGames && typeof window.MiniGames[gameId] === 'function') {
      AssetManager.playBGM('minigame');
      window.MiniGames[gameId](container, context, finish);
    } else {
      container.innerHTML = `
        <div style="background:#1e293b;border:4px solid #f59e0b;border-radius:24px;padding:24px;text-align:center;max-width:480px;">
          <h2 style="color:#fbbf24;margin-bottom:10px;">🔥 ${gameId}</h2>
          <button id="mg-fb-win" class="btn-primary">テスト完了 (+5,000円)</button>
        </div>
      `;
      document.getElementById('mg-fb-win').onclick = () => finish({ success: true, reward: 5000, score: 80 });
    }
  }

  function buildSandboxMenu() {
    const list = document.getElementById('sandbox-list');
    const dummyPlayers = [
      { id: 0, name: 'りの',   isCpu: false, tokenId: 1 },
      { id: 1, name: 'はつね', isCpu: false, tokenId: 2 },
      { id: 2, name: 'CPUマイキー', isCpu: true, tokenId: 4 },
      { id: 3, name: 'じいじ', isCpu: false, tokenId: 3 }
    ];
    const items = [
                  { id: 'draw_solo',      label: '🎨 10秒お絵描き(個人)', ctx: { player: dummyPlayers[0] } },
      { id: 'monomane_solo',  label: '🎭 1人無茶振りモノマネ', ctx: { player: dummyPlayers[0] } },
      { id: 'hint_ai',        label: '🔮 3ヒントAI連想当て',   ctx: { player: dummyPlayers[0] } },
      { id: 'sash_memo',      label: '🪟 サッシ暗記(個人)',   ctx: { player: dummyPlayers[0] } },

      { id: 'bowl_solo',      label: '🎳 10ピンボウリング(個人)', ctx: { player: dummyPlayers[0] } },
      { id: 'sash_stack',     label: '🚚 サッシ屋タワー(個人)', ctx: { player: dummyPlayers[0] } },
      { id: 'batting_solo',   label: '⚾ 20秒リズム打撃(個人)', ctx: { player: dummyPlayers[0] } },
            { id: 'timer_battle',   label: '⏱️ ストップタイマー対決', ctx: { players: dummyPlayers } },
      { id: 'draw_battle',    label: '⚔️ AIお絵描き対決',     ctx: { players: dummyPlayers } },
      { id: 'sash_stack',     label: '⚔️ サッシ屋タワー(対決)', ctx: { battlePlayers: dummyPlayers } },


      { id: 'bowl_battle',    label: '⚔️ 3Fボウリング(対決)',   ctx: { players: dummyPlayers } }
    ];
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.className = 'btn-secondary';
      btn.textContent = it.label;
      btn.onclick = () => {
        document.getElementById('modal-mg-sandbox').classList.add('hidden');
        launchMinigame(it.id, it.ctx, (res) => {
          let desc = (res && res.message) || '';
          if (!desc && res && res.ranking) desc = res.ranking.map((p, i) => `${i + 1}位:${p.name}`).join(' / ');
          if (!desc && res && res.scores) desc = res.scores.map(s => `${s.player.name}:${s.score}点`).join(' / ');
          showEventPopup({
            type: 'positive', badge: '単体テスト結果', icon: '🕹️',
            title: `${it.label} 終了！`, desc: desc || '完了しました！',
            effectText: res && typeof res.reward === 'number' ? `+${res.reward.toLocaleString()}円` : 'OK',
            onOk: () => {}
          });
        });
      };
      list.appendChild(btn);
    });
  }

  return { init };
})();

window.addEventListener('DOMContentLoaded', SoloSugoroku.init);
