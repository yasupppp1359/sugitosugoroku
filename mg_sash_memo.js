/**
 * mg_sash_memo.js
 * 個人ミニゲーム②：サッシ屋『マドリエ』注文暗記（3〜10個、3個=3,000円〜2,000円刻み）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.sash_memo = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー' };

  const PARTS = [
    { id: 'sash',    icon: '🪟', name: 'アルミサッシ' },
    { id: 'door',    icon: '🚪', name: '玄関ドア' },
    { id: 'amido',   icon: '🔲', name: '網戸' },
    { id: 'glass',   icon: '💎', name: 'ペアガラス' },
    { id: 'key',     icon: '🔒', name: 'クレセント錠' },
    { id: 'tool',    icon: '🛠️', name: '電動工具' },
    { id: 'measure', icon: '📏', name: 'メジャー' },
    { id: 'shutter', icon: '🎞️', name: 'シャッター' }
  ];

  // 3〜10個まで（クリアした最大個数で賞金決定：3個=3,000円, +1個ごとに+2,000円）
  function calcPrize(clearedMax) {
    if (clearedMax < 3) return 0;
    return 3000 + (clearedMax - 3) * 2000;
  }

  let currentCount = 3;
  let maxCleared = 0;
  let currentOrder = [];
  let inputStep = 0;
  let phase = 'intro';
  let viewTimer = null;

  const bossIcon = (typeof AssetManager.getCharHTML === 'function')
    ? AssetManager.getCharHTML('jiji', '👷', 42)
    : '👷';

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #38bdf8;border-radius:16px;padding:8px 10px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:6px;color:#fff;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;">
          🪟 マドリエ発注暗記！（${player.name}）
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span id="sm-stage-badge" style="background:#2563eb;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:13px;">挑戦：3個</span>
          <span id="sm-prize-badge" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:13px;">確保賞金: 0円</span>
        </div>
      </div>

      <div style="flex:1;min-height:0;overflow-y:auto;background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:6px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px;">
          <span style="flex-shrink:0;">${bossIcon}</span>
          <div id="sm-msg" style="font-size:clamp(13px,1.9vw,21px);font-weight:900;color:#1e3a8a;">
            じいじ「現場のサッシ発注を順番通りに覚えてくれ！」
          </div>
        </div>
        <div id="sm-slots" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center;"></div>
        <div id="sm-sub" style="font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#475569;margin-top:6px;"></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:6px;flex-shrink:0;">
        ${PARTS.map(p => `
          <button class="sm-btn" data-id="${p.id}" style="
            background:#fff;color:#0f172a;border:2px solid #cbd5e1;border-radius:10px;
            padding:5px 4px;display:flex;align-items:center;justify-content:center;gap:4px;
            font-weight:900;font-size:clamp(11px,1.5vw,15px);
          ">
            <span style="font-size:clamp(18px,3vw,26px);line-height:1;">${p.icon}</span>
            <span>${p.name}</span>
          </button>
        `).join('')}
      </div>

      <div id="sm-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">🪟 サッシ屋『マドリエ』注文暗記！</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          <b>3個</b>から始まり、成功するたびに<b>4→5→…最大10個</b>に増えるぞ！<br>
          <b>3個クリア:3,000円 / 4個:5,000円 / 5個:7,000円 … 10個:17,000円！</b><br>
          （※途中で間違えても、直前までクリアした分の賞金が貰えます！）
        </p>
        <button id="sm-start-btn" class="btn-primary btn-big">🛠️ 発注スタート！</button>
      </div>
    </div>
  `;

  const stageBadge = document.getElementById('sm-stage-badge');
  const prizeBadge = document.getElementById('sm-prize-badge');
  const msgEl = document.getElementById('sm-msg');
  const slotsEl = document.getElementById('sm-slots');
  const subEl = document.getElementById('sm-sub');

  document.getElementById('sm-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('sm-intro').classList.add('hidden');
    startStage();
  };

  function startStage() {
    stageBadge.textContent = `挑戦：${currentCount}個`;
    prizeBadge.textContent = `確保賞金: ${calcPrize(maxCleared).toLocaleString()}円`;
    inputStep = 0;
    phase = 'memorize';

    currentOrder = [];
    for (let i = 0; i < currentCount; i++) {
      currentOrder.push(PARTS[Math.floor(Math.random() * PARTS.length)]);
    }

    msgEl.textContent = `じいじ「今回の発注は ${currentCount}個 だ！順番通りに覚えて！」`;
    renderSlots(true);
    AssetManager.playSE('happening');

    const viewMs = 2400 + currentCount * 450;
    const startMs = Date.now();
    viewTimer = setInterval(() => {
      const rem = Math.max(0, viewMs - (Date.now() - startMs));
      subEl.textContent = `⏳ 暗記タイム！あと ${(rem / 1000).toFixed(1)}秒…`;
      if (rem <= 0) {
        clearInterval(viewTimer);
        phase = 'answer';
        renderSlots(false);
        msgEl.textContent = `📝 ${inputStep + 1}番目の部品をタップして発注しよう！`;
        subEl.textContent = `（成功すれば ${calcPrize(currentCount).toLocaleString()}円 確保！）`;
      }
    }, 60);
  }

  function renderSlots(revealAll) {
    const compact = currentOrder.length >= 6;
    const wStyle = compact ? 'clamp(50px,9vw,72px)' : 'clamp(62px,11vw,84px)';
    const hStyle = compact ? 'clamp(52px,13vh,72px)' : 'clamp(64px,16vh,88px)';
    const icoSize = compact ? 'clamp(17px,4vh,25px)' : 'clamp(22px,5vh,30px)';

    slotsEl.innerHTML = currentOrder.map((item, idx) => {
      const show = revealAll || idx < inputStep;
      return `
        <div style="
          width:${wStyle};height:${hStyle};border-radius:10px;
          background:${show ? '#ffffff' : '#1e293b'};
          border:3px solid ${idx === inputStep && !revealAll ? '#dc2626' : '#38bdf8'};
          color:${show ? '#0f172a' : '#fde047'};
          display:flex;flex-direction:column;align-items:center;justify-content:center;
          font-weight:900;box-shadow:0 3px 8px rgba(0,0,0,0.12);padding:2px;
        ">
          <div style="font-size:9px;opacity:0.75;">${idx + 1}番</div>
          <div style="font-size:${icoSize};line-height:1.05;">${show ? item.icon : '❓'}</div>
          <div style="font-size:9px;white-space:nowrap;">${show ? item.name : '???'}</div>
        </div>
      `;
    }).join('');
  }

  document.querySelectorAll('.sm-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (phase !== 'answer') return;
      const pickedId = btn.dataset.id;
      const expected = currentOrder[inputStep];

      if (pickedId === expected.id) {
        AssetManager.playSE('plus');
        inputStep++;
        renderSlots(false);

        if (inputStep >= currentOrder.length) {
          phase = 'feedback';
          maxCleared = currentCount;
          prizeBadge.textContent = `確保賞金: ${calcPrize(maxCleared).toLocaleString()}円`;
          AssetManager.playSE('fanfare');

          if (currentCount >= 10) {
            msgEl.textContent = `🎉 10個パーフェクト！！完璧職人！！`;
            subEl.textContent = `17,000円 獲得！`;
            setTimeout(() => finishMemo(), 1400);
          } else {
            msgEl.textContent = `👍 ${currentCount}個 クリア！！（${calcPrize(maxCleared).toLocaleString()}円確保）`;
            subEl.textContent = `次は ${currentCount + 1}個 に挑戦！`;
            currentCount++;
            setTimeout(() => startStage(), 1300);
          }
        } else {
          msgEl.textContent = `📝 ${inputStep + 1}番目の部品をタップしよう！`;
        }
      } else {
        phase = 'feedback';
        AssetManager.playSE('minus');
        renderSlots(true);
        msgEl.textContent = `💦 ミス！正解は「${expected.name}」だった！`;
        subEl.textContent = maxCleared >= 3
          ? `${maxCleared}個クリア分（${calcPrize(maxCleared).toLocaleString()}円）を獲得！`
          : `残念！0円…`;
        setTimeout(() => finishMemo(), 1600);
      }
    });
  });

  function finishMemo() {
    phase = 'ended';
    clearInterval(viewTimer);
    const reward = calcPrize(maxCleared);
    const success = reward > 0;
    onComplete({
      success,
      reward,
      score: maxCleared,
      message: success
        ? `${maxCleared}個までのサッシ発注をクリアし ${reward.toLocaleString()}円 獲得！`
        : `最初の3個が覚えられず発注ミス…`
    });
  }
};