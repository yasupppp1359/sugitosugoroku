/**
 * mg_draw_battle.js (個人戦用・65種お題＋CPUお題別お絵描き＋AIハヤト審査版)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.draw_battle = function(container, context, onComplete) {
  const players = context.players || [
    { id: 0, name: 'P1', isCpu: false },
    { id: 1, name: 'P2', isCpu: false },
    { id: 2, name: 'CPU', isCpu: true }
  ];
  const n = players.length;

  const TOPICS = [
    { word: '軽トラック', key: 'car' }, { word: 'パトカー', key: 'car' }, { word: '消防車', key: 'car' },
    { word: 'バイク', key: 'car' }, { word: '自転車', key: 'car' }, { word: '新幹線', key: 'car' },
    { word: 'バス', key: 'car' }, { word: 'ブルドーザー', key: 'car' },
    { word: '窓サッシ', key: 'house' }, { word: '玄関ドア', key: 'house' }, { word: '一軒家', key: 'house' },
    { word: '城', key: 'house' }, { word: 'テレビ', key: 'house' }, { word: '冷蔵庫', key: 'house' },
    { word: 'ロケット', key: 'rocket' }, { word: '飛行機', key: 'rocket' }, { word: 'ヘリコプター', key: 'rocket' },
    { word: 'UFO', key: 'rocket' },
    { word: '富士山', key: 'mt' }, { word: '雪だるま', key: 'mt' }, { word: '鏡餅', key: 'mt' },
    { word: 'ソフトクリーム', key: 'mt' }, { word: 'ケーキ', key: 'mt' }, { word: 'おにぎり', key: 'mt' },
    { word: 'サンタクロース', key: 'mt' }, { word: 'サボテン', key: 'mt' },
    { word: '太陽', key: 'sun' }, { word: '花火', key: 'sun' }, { word: '時計', key: 'sun' },
    { word: 'サッカーボール', key: 'sun' }, { word: 'スイカ', key: 'sun' }, { word: 'メガネ', key: 'sun' },
    { word: 'ネコ', key: 'cat' }, { word: 'アルちゃん（犬）', key: 'cat' }, { word: 'パンダ', key: 'cat' },
    { word: 'うさぎ', key: 'cat' }, { word: 'ライオン', key: 'cat' }, { word: '恐竜', key: 'cat' },
    { word: 'キリン', key: 'cat' }, { word: 'ゾウ', key: 'cat' }, { word: 'カブトムシ', key: 'cat' },
    { word: '鬼', key: 'cat' }, { word: 'お化け', key: 'cat' }, { word: 'ロボット', key: 'cat' },
    { word: 'イルカ', key: 'fish' }, { word: 'ペンギン', key: 'fish' }, { word: 'カメ', key: 'fish' },
    { word: 'タコ', key: 'fish' }, { word: '魚', key: 'fish' },
    { word: 'ラーメン', key: 'bowl' }, { word: 'お寿司', key: 'bowl' }, { word: 'たこ焼き', key: 'bowl' },
    { word: 'ハンバーガー', key: 'bowl' }, { word: 'りんご', key: 'bowl' }, { word: 'いちご', key: 'bowl' },
    { word: 'カレーライス', key: 'bowl' }, { word: 'アイスクリーム', key: 'bowl' },
    { word: 'ギター', key: 'long' }, { word: '傘', key: 'long' }, { word: 'バナナ', key: 'long' },
    { word: '帽子', key: 'long' }, { word: '門松', key: 'long' }, { word: '鉛筆', key: 'long' },
    { word: '剣', key: 'long' }, { word: 'スプーン', key: 'long' }
  ];

  window._mgDecks = window._mgDecks || {};
  const lastBattle = localStorage.getItem('last_topic_draw_battle') || '';
  if (!window._mgDecks.draw_battle || window._mgDecks.draw_battle.length === 0) {
    window._mgDecks.draw_battle = [...TOPICS].sort(() => Math.random() - 0.5);
    if (window._mgDecks.draw_battle[window._mgDecks.draw_battle.length - 1].word === lastBattle) {
      window._mgDecks.draw_battle.unshift(window._mgDecks.draw_battle.pop());
    }
  }
  const chosen = window._mgDecks.draw_battle.pop();
  try { localStorage.setItem('last_topic_draw_battle', chosen.word); } catch (e) {}

  const hayatoBig = (typeof AssetManager !== 'undefined' && AssetManager.getCharHTML)
    ? AssetManager.getCharHTML('hayato', '🤖', 76) : '🤖';

  let turn = 0;
  let canDraw = false;
  let drawing = false;
  let timerId = null;

  const cols = n <= 3 ? n : n === 4 ? 2 : 3;

  container.innerHTML = `
    <div style="position:relative;background:#fff;color:#0f172a;border:4px solid #8b5cf6;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div id="db-topic" style="font-weight:900;font-size:clamp(14px,2vw,20px);color:#7c3aed;">
          🎨 お絵描き対決（お題：<span style="background:#fef08a;padding:1px 8px;border-radius:6px;color:#dc2626;">${chosen.word}</span>）
        </div>
        <div id="db-status" style="font-weight:900;font-size:clamp(14px,2vw,22px);color:#2563eb;">
          準備中…
        </div>
      </div>

      <div id="db-grid" style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;overflow:hidden;">
        ${players.map((p, idx) => `
          <div id="db-card-${idx}" style="border:3px solid #cbd5e1;border-radius:12px;background:#f8fafc;display:flex;flex-direction:column;overflow:hidden;min-height:0;">
            <div style="background:#e2e8f0;padding:2px 8px;font-weight:900;font-size:clamp(11px,1.5vw,14px);display:flex;justify-content:space-between;">
              <span>${['①','②','③','④','⑤'][idx]} ${p.name}</span>
              <span id="db-badge-${idx}" style="color:#64748b;">待機</span>
            </div>
            <div style="flex:1;min-height:0;background:#fff;position:relative;touch-action:none;">
              <canvas id="db-canvas-${idx}" width="360" height="240" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
            </div>
          </div>
        `).join('')}
      </div>

      <div id="db-turn-bar" style="background:#1e293b;color:#fff;border:2px solid #8b5cf6;border-radius:10px;padding:6px 12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;flex-shrink:0;">
        <span id="dbt-hayato-slot" class="hidden" style="flex-shrink:0;">${hayatoBig}</span>
        <span id="dbt-bottom-msg" style="font-weight:900;font-size:clamp(13px,1.8vw,18px);color:#fde047;flex:1;min-width:200px;">
          まずは ${players[0].name} の番！
        </span>
        <div id="db-turn-btns">
          <button id="db-turn-start-btn" class="btn-primary" style="padding:7px 20px;">✏️ 開始！（10秒）</button>
        </div>
      </div>

      <div id="db-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <div style="margin-bottom:8px;">${hayatoBig}</div>
        <h2 style="font-size:clamp(19px,3vw,32px);color:#fde047;margin-bottom:6px;">🎨 みんなで対決！お絵描き王決定戦！</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          お題：<b>「${chosen.word}」</b>（1人10秒）<br>
          全員描き終わったらAIハヤトが<b>1位(+20,000円)と2位(+10,000円)</b>をツンデレ判定します！
        </p>
        <button id="db-intro-btn" class="btn-primary btn-big">🎨 スタート！</button>
      </div>
    </div>
  `;
  const rawCanvases = [];
  const canvases = players.map((_, idx) => {
    const c = document.getElementById(`db-canvas-${idx}`);
    rawCanvases.push(c);
    const cx = c.getContext('2d');
    cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, c.width, c.height);
    cx.strokeStyle = '#111827'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.lineJoin = 'round';

    c.addEventListener('pointerdown', (e) => {
      if (!canDraw || idx !== turn || players[idx].isCpu) return;
      e.preventDefault(); c.setPointerCapture(e.pointerId); drawing = true;
      const r = c.getBoundingClientRect();
      cx.beginPath(); cx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
    });
    c.addEventListener('pointermove', (e) => {
      if (!canDraw || !drawing || idx !== turn) return;
      e.preventDefault(); const r = c.getBoundingClientRect();
      cx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height); cx.stroke();
    });
    c.addEventListener('pointerup', () => { drawing = false; });
    c.addEventListener('pointercancel', () => { drawing = false; });
    return { c, cx };
  });

  const statusEl = document.getElementById('db-status');
  const bottomMsg = document.getElementById('dbt-bottom-msg');
  const turnBtns = document.getElementById('db-turn-btns');

  document.getElementById('db-intro-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('db-intro').classList.add('hidden');
    preparePlayerTurn();
  };

  function highlightTurnCard() {
    players.forEach((_, idx) => {
      const card = document.getElementById(`db-card-${idx}`);
      const badge = document.getElementById(`db-badge-${idx}`);
      if (idx === turn) { card.style.borderColor = '#dc2626'; badge.textContent = '描き中!'; badge.style.color = '#dc2626'; }
      else if (idx < turn) { card.style.borderColor = '#10b981'; badge.textContent = '完了'; badge.style.color = '#059669'; }
      else { card.style.borderColor = '#cbd5e1'; badge.textContent = '待機'; badge.style.color = '#64748b'; }
    });
  }

  function preparePlayerTurn() {
    if (turn >= n) { finishAllTurnsAndJudge(); return; }
    highlightTurnCard();
    const p = players[turn];
    statusEl.textContent = `${p.name} の番`;

    if (p.isCpu) {
      bottomMsg.textContent = `🤖 ${p.name} が「${chosen.word}」を描いています…`;
      turnBtns.innerHTML = '';
      drawCpuArt(turn, chosen.key, () => {
        turn++; preparePlayerTurn();
      });
    } else {
      bottomMsg.textContent = `📱 【${p.name}】の番！準備ができたら開始を押してね！`;
      turnBtns.innerHTML = `<button id="db-turn-start-btn" class="btn-primary" style="padding:7px 20px;">✏️ ${p.name} 開始！（10秒）</button>`;
      document.getElementById('db-turn-start-btn').onclick = () => {
        AssetManager.playSE('button');
        turnBtns.innerHTML = '';
        bottomMsg.textContent = `🔥 ${p.name} お絵描き中！（お題：${chosen.word}）`;
        canDraw = true;
        const startMs = Date.now();
        timerId = setInterval(() => {
          const rem = Math.max(0, 10000 - (Date.now() - startMs));
          statusEl.textContent = `${players[turn].name}：残り ${(rem / 1000).toFixed(1)}秒`;
          if (rem <= 0) {
            clearInterval(timerId); canDraw = false; drawing = false;
            AssetManager.playSE('alert');
            turn++; preparePlayerTurn();
          }
        }, 60);
      };
    }
  }
  function getCpuStrokes(key) {
    const PATTERNS = {
      car: [
        { type: 'line', pts: [[70,150], [70,115], [140,115], [165,80], [245,80], [275,115], [295,115], [295,150]] },
        { type: 'line', pts: [[175,88], [238,88], [262,115], [175,115], [175,88]] },
        { type: 'circle', x: 120, y: 162, r: 22 },
        { type: 'circle', x: 245, y: 162, r: 22 }
      ],
      house: [
        { type: 'line', pts: [[105,60], [255,60], [255,190], [105,190], [105,60]] },
        { type: 'line', pts: [[180,60], [180,190]] },
        { type: 'line', pts: [[105,125], [255,125]] },
        { type: 'line', pts: [[166,110], [166,140]] }
      ],
      rocket: [
        { type: 'line', pts: [[180,35], [145,95], [145,175], [215,175], [215,95], [180,35]] },
        { type: 'line', pts: [[145,145], [115,185], [145,175]] },
        { type: 'line', pts: [[215,145], [245,185], [215,175]] },
        { type: 'circle', x: 180, y: 112, r: 18 },
        { type: 'line', pts: [[165,175], [180,210], [195,175]] }
      ],
      mt: [
        { type: 'line', pts: [[65,190], [150,70], [210,70], [295,190], [65,190]] },
        { type: 'line', pts: [[132,96], [156,112], [180,98], [204,112], [228,96]] },
        { type: 'line', pts: [[110,165], [250,165]] }
      ],
      sun: [
        { type: 'circle', x: 180, y: 120, r: 52 },
        { type: 'line', pts: [[180,35], [180,58]] },
        { type: 'line', pts: [[180,182], [180,205]] },
        { type: 'line', pts: [[95,120], [118,120]] },
        { type: 'line', pts: [[242,120], [265,120]] },
        { type: 'line', pts: [[122,62], [138,78]] },
        { type: 'line', pts: [[222,162], [238,178]] }
      ],
      cat: [
        { type: 'line', pts: [[135,88], [138,48], [166,74]] },
        { type: 'line', pts: [[225,88], [222,48], [194,74]] },
        { type: 'circle', x: 180, y: 122, r: 52 },
        { type: 'circle', x: 160, y: 110, r: 6 },
        { type: 'circle', x: 200, y: 110, r: 6 },
        { type: 'line', pts: [[164,142], [180,152], [196,142]] }
      ],
      fish: [
        { type: 'line', pts: [[95,120], [145,78], [215,85], [265,65], [250,120], [265,175], [215,155], [145,162], [95,120]] },
        { type: 'circle', x: 132, y: 110, r: 7 },
        { type: 'line', pts: [[168,95], [168,145]] }
      ],
      bowl: [
        { type: 'line', pts: [[95,115], [265,115], [235,185], [125,185], [95,115]] },
        { type: 'line', pts: [[115,82], [245,68]] },
        { type: 'line', pts: [[115,96], [245,86]] },
        { type: 'line', pts: [[145,115], [155,148], [175,115], [195,148]] }
      ],
      long: [
        { type: 'line', pts: [[195,45], [225,45], [175,145], [145,145], [195,45]] },
        { type: 'circle', x: 155, y: 155, r: 26 },
        { type: 'line', pts: [[135,175], [175,135]] }
      ]
    };
    return PATTERNS[key] || PATTERNS.cat;
  }

  function drawCpuArt(idx, key, doneCb) {
    const cx = canvases[idx].cx;
    const jit = () => (Math.random() - 0.5) * 14;
    const scale = 0.88 + Math.random() * 0.22;
    const offX = (Math.random() - 0.5) * 24;
    const offY = (Math.random() - 0.5) * 18;
    const tx = (x) => 180 + (x - 180) * scale + offX;
    const ty = (y) => 120 + (y - 120) * scale + offY;

    const strokes = getCpuStrokes(key);
    let sIdx = 0;
    const anim = setInterval(() => {
      if (sIdx >= strokes.length) {
        clearInterval(anim); AssetManager.playSE('step'); setTimeout(doneCb, 400); return;
      }
      const st = strokes[sIdx++];
      cx.beginPath();
      if (st.type === 'circle') {
        cx.arc(tx(st.x) + jit() * 0.35, ty(st.y) + jit() * 0.35, st.r * scale, 0, Math.PI * 2);
      } else {
        st.pts.forEach((pt, i) => {
          const px = tx(pt[0]) + jit();
          const py = ty(pt[1]) + jit();
          if (i === 0) cx.moveTo(px, py);
          else cx.lineTo(px, py);
        });
      }
      cx.stroke();
    }, 230);
  }

  async function finishAllTurnsAndJudge() {
    players.forEach((_, idx) => { document.getElementById(`db-card-${idx}`).style.borderColor = '#10b981'; });
    statusEl.textContent = '🤖 AIハヤト審査中…';
    document.getElementById('dbt-hayato-slot').classList.remove('hidden');
    AssetManager.playSE('fanfare');

    if (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey()) {
      bottomMsg.textContent = `AIハヤトが全員の絵を審査しています…`;
      turnBtns.innerHTML = '';
      try {
        const names = players.map(p => p.name);
        const res = await AIHelper.judgeMultiDrawings(rawCanvases, names, chosen.word);
        const ranked = res.order.map(i => players[i]);

        statusEl.textContent = `🏆 1位 ${ranked[0].name}！`;
        AssetManager.playSE('plus');
        bottomMsg.innerHTML = `<div>🥇1位:<b>${ranked[0].name}</b> ／ 🥈2位:<b>${ranked[1]?.name || '-'}</b></div> <div style="font-size:12px;color:#cbd5e1;">💬「${res.comment}」</div>`;
        turnBtns.innerHTML = `<button id="db-ai-ok" class="btn-primary">OK！報酬確定</button>`;
        document.getElementById('db-ai-ok').onclick = () => onComplete({ ranking: ranked });
        return;
      } catch (e) {
        bottomMsg.textContent = `⚠️ 通信エラーのため手動で1位と2位を選択：`;
      }
    } else {
      bottomMsg.textContent = `📱 AIキー未設定：お題「${chosen.word}」の1位→2位をタップ！`;
    }

    let p1 = null;
    function renderManual() {
      turnBtns.innerHTML = '';
      bottomMsg.textContent = p1 === null ? '🥇 1位(+20,000円)をタップ！' : `🥇1位:${players[p1].name} → 🥈2位(+10,000円)をタップ！`;
      players.forEach((p, i) => {
        if (i === p1) return;
        const b = document.createElement('button');
        b.className = 'btn-secondary'; b.textContent = p.name;
        b.onclick = () => {
          AssetManager.playSE('button');
          if (p1 === null) { p1 = i; renderManual(); }
          else {
            const rest = players.filter((_, idx) => idx !== p1 && idx !== i);
            onComplete({ ranking: [players[p1], players[i], ...rest] });
          }
        };
        turnBtns.appendChild(b);
      });
    }
    renderManual();
  }
};
