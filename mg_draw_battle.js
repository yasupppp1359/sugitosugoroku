/**
 * mg_draw_battle.js (個人戦用・全員対抗お絵描き対決・CPU自動落書き＋AIハヤト審査版)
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
    'ネコ', '富士山', 'アルちゃん（犬）', '自転車', 'ラーメン', 'りんご', '軽トラック', 'サッカーボール',
    'お寿司', 'パンダ', 'ロケット', '恐竜', '雪だるま', 'ケーキ', 'パトカー', 'ライオン',
    '新幹線', 'うさぎ', '飛行機', 'たこ焼き', '鏡餅', '鬼', 'イルカ', 'ペンギン',
    'カブトムシ', 'ソフトクリーム', 'ハンバーガー', '消防車', 'メガネ', 'ギター',
    'お化け', 'ロボット', 'キリン', 'カメ', '花火', 'おにぎり', 'スイカ', 'ゾウ',
    'バイク', '窓サッシ', '帽子', '傘', '時計', 'サボテン', 'バナナ', 'いちご'
  ].map(w => ({ word: w, key: 'cat' }));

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

  function drawCpuArt(idx, key, doneCb) {
    const cx = canvases[idx].cx;
    const jit = () => (Math.random() - 0.5) * 14;
    const strokes = [
      { type: 'circle', x: 180, y: 125, r: 52 }, { type: 'circle', x: 155, y: 112, r: 7 },
      { type: 'circle', x: 205, y: 112, r: 7 }, { type: 'line', pts: [[160, 145], [180, 158], [200, 145]] }
    ];
    let sIdx = 0;
    const anim = setInterval(() => {
      if (sIdx >= strokes.length) {
        clearInterval(anim); AssetManager.playSE('step'); setTimeout(doneCb, 400); return;
      }
      const st = strokes[sIdx++];
      cx.beginPath();
      if (st.type === 'circle') cx.arc(st.x + jit() * 0.4, st.y + jit() * 0.4, st.r, 0, Math.PI * 2);
      else { st.pts.forEach((pt, i) => { if (i === 0) cx.moveTo(pt[0] + jit(), pt[1] + jit()); else cx.lineTo(pt[0] + jit(), pt[1] + jit()); }); }
      cx.stroke();
    }, 250);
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
        bottomMsg.innerHTML = `
          <div>🥇1位:<b>${ranked[0].name}</b> ／ 🥈2位:<b>${ranked[1]?.name || '-'}</b></div>
          <div style="font-size:12px;color:#cbd5e1;">💬「${res.comment}」</div>
        `;
        turnBtns.innerHTML = `<button id="db-ai-ok" class="btn-primary">OK！報酬確定</button>`;
        document.getElementById('db-ai-ok').onclick = () => onComplete({ ranking: ranked });
        return;
      } catch (e) {
        bottomMsg.textContent = `⚠️ 通信エラーのため手動で1位と2位を選択：`;
      }
    } else {
      bottomMsg.textContent = `📱 AIキー未設定：お題「${chosen.word}」の1位→2位をタップ！`;
    }

    // 手動フォールバック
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