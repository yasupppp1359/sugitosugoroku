/**
 * mg_draw_solo.js
 * 個人戦用ミニゲーム：10秒お絵描き（AIハヤト3候補ツンデレ判定・1位1万円/2〜3位5千円）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.draw_solo = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー' };
  const REWARD_1ST = 10000;
  const REWARD_TOP3 = 5000;

  const TOPICS = [
    'アルちゃん（小型犬）', '窓（アルミサッシ）', '軽トラック', 'バイク', 'サッカーボール',

    '富士山', 'ラーメン', 'メガネ', 'お寿司', 'ロケット', 'ネコ', '自転車',
    '雪だるま', 'ケーキ', 'パンダ', '恐竜', 'ライオン', '新幹線', '飛行機', 'カブトムシ',
    'うさぎ', 'ソフトクリーム', 'パトカー', 'イルカ', 'ハンバーガー', '消防車',
    'ペンギン', 'ちょうちょ', 'ギター', 'りんご', 'バナナ', '鬼', '鏡餅',
    'たこ焼き', '太陽', '傘', 'カメ', 'キリン', 'ゾウ', 'ロボット',
    'お化け', '花火', 'おにぎり', 'スイカ', 'いちご', '時計', '帽子',
    '魚', 'サボテン', '城'
  ];

  window._mgDecks = window._mgDecks || {};
  const lastSolo = localStorage.getItem('last_topic_draw_solo') || '';
  if (!window._mgDecks.draw_solo || window._mgDecks.draw_solo.length === 0) {
    window._mgDecks.draw_solo = [...TOPICS].sort(() => Math.random() - 0.5);
    if (window._mgDecks.draw_solo[window._mgDecks.draw_solo.length - 1] === lastSolo) {
      window._mgDecks.draw_solo.unshift(window._mgDecks.draw_solo.pop());
    }
  }
  const chosenTopic = window._mgDecks.draw_solo.pop();
  try { localStorage.setItem('last_topic_draw_solo', chosenTopic); } catch (e) {}

  const hayatoBig = (typeof AssetManager !== 'undefined' && AssetManager.getCharHTML)
    ? AssetManager.getCharHTML('hayato', '🤖', 76) : '🤖';

  let canDraw = false;
  let isDrawing = false;
  let timerId = null;

  container.innerHTML = `
    <div style="position:relative;background:#fff;color:#0f172a;border:4px solid #f59e0b;border-radius:16px;padding:8px 12px;width:100%;max-width:940px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div id="ds-topic-label" style="font-weight:900;font-size:clamp(14px,2vw,20px);color:#dc2626;">
          🎨 10秒お絵描き（お題：<span style="background:#fef08a;padding:1px 8px;border-radius:6px;">${chosenTopic}</span>）
        </div>
        <div id="ds-status" style="font-weight:900;font-size:clamp(14px,2vw,22px);color:#2563eb;">
          ${player.name} の挑戦！
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:#ffffff;border:3px solid #334155;border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="ds-canvas" width="900" height="440" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
      </div>

      <!-- 判定中バー -->
      <div id="ds-judge-bar" class="hidden" style="background:#1e293b;color:#fff;border:3px solid #f59e0b;border-radius:12px;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;flex-shrink:0;">
        <span style="flex-shrink:0;">${hayatoBig}</span>
        <div id="draw-ai-result-box" style="text-align:left;font-size:clamp(12px,1.5vw,16px);font-weight:bold;flex:1;min-width:220px;color:#fde047;">
          🤖 AIハヤトが絵を見て判定中…
        </div>
        <div id="ds-judge-btns" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
      </div>

      <!-- 開始前オーバーレイ -->
      <div id="ds-overlay" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;overflow-y:auto;z-index:20;">
        <div style="margin-bottom:8px;">${hayatoBig}</div>
        <h2 style="font-size:clamp(19px,3vw,32px);color:#fde047;margin-bottom:6px;">🎨 ${player.name} の10秒お絵描き！</h2>
        <p style="font-size:clamp(13px,1.9vw,19px);margin-bottom:14px;line-height:1.45;">
          お題：<b>「${chosenTopic}」</b>（黒ペン1色・10秒）<br>
          AIハヤトの予想 <b>1位で +${REWARD_1ST.toLocaleString()}円</b> ／ <b>2〜3位でも +${REWARD_TOP3.toLocaleString()}円</b>！
        </p>
        <button id="ds-start-btn" class="btn-primary btn-big">✏️ スタート！（10秒）</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('ds-canvas');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!canDraw) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId); isDrawing = true;
    const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!canDraw || !isDrawing) return;
    e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke();
  });
  canvas.addEventListener('pointerup', () => { isDrawing = false; });
  canvas.addEventListener('pointercancel', () => { isDrawing = false; });

  const statusEl = document.getElementById('ds-status');

  document.getElementById('ds-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('ds-overlay').classList.add('hidden');
    canDraw = true;
    const startMs = Date.now();
    timerId = setInterval(() => {
      const rem = Math.max(0, 10000 - (Date.now() - startMs));
      statusEl.textContent = `残り ${(rem / 1000).toFixed(1)}秒！`;
      if (rem <= 0) {
        clearInterval(timerId);
        canDraw = false;
        isDrawing = false;
        AssetManager.playSE('alert');
        finishAndJudge();
      }
    }, 60);
  };

  async function finishAndJudge() {
    statusEl.textContent = '🤖 AIハヤトが鑑定中…';
    AssetManager.playSE('fanfare');

    const judgeBar = document.getElementById('ds-judge-bar');
    const resBox = document.getElementById('draw-ai-result-box');
    const btnsBox = document.getElementById('ds-judge-btns');
    judgeBar.classList.remove('hidden');

    if (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey()) {
      resBox.innerHTML = `AIハヤトが絵を見て鑑定中…`;
      btnsBox.innerHTML = '';
      try {
        const aiRes = await AIHelper.judgeSoloDrawing(canvas, chosenTopic);
        const rank = aiRes.rank;
        const reward = rank === 1 ? REWARD_1ST : (rank === 2 || rank === 3) ? REWARD_TOP3 : 0;
        const success = reward > 0;

        statusEl.textContent = rank > 0 ? `🎉 AIハヤトの${rank}位に的中！` : '💦 3位以内に入らず…';
        AssetManager.playSE(success ? 'plus' : 'minus');

        resBox.innerHTML = `
          <div>🤖 <b>AIハヤトの予想：</b>① ${aiRes.candidates[0] || '-'} ／ ② ${aiRes.candidates[1] || '-'} ／ ③ ${aiRes.candidates[2] || '-'}</div>
          <div style="color:#fff;font-size:13px;margin-top:2px;">💬「${aiRes.comment}」→ <b style="color:${success ? '#34d399' : '#f87171'};">${rank > 0 ? `${rank}位に的中！（+${reward.toLocaleString()}円）` : '圏外…（0円）'}</b></div>
        `;

        btnsBox.innerHTML = `<button id="ds-ai-ok" class="btn-primary">OK！進む</button>`;
        document.getElementById('ds-ai-ok').onclick = () => {
          onComplete({
            success, reward, score: rank === 1 ? 100 : rank > 0 ? 60 : 0,
            message: `お題「${chosenTopic}」→ AIハヤト予想 ${rank > 0 ? rank + '位' : '圏外'}！（${aiRes.comment}）`
          });
        };
        return;
      } catch (e) {
        resBox.innerHTML = `⚠️ 通信エラー（${e.message}）のため手動判定：`;
      }
    } else {
      resBox.innerHTML = `📱 AIキー未設定のため手動判定（お題「<b>${chosenTopic}</b>」の順位を選択）：`;
    }

    btnsBox.innerHTML = `
      <button id="ds-m-1" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);padding:6px 12px;">🥇 1位 (+${REWARD_1ST.toLocaleString()}円)</button>
      <button id="ds-m-2" class="btn-primary" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);padding:6px 12px;">🥈 2〜3位 (+${REWARD_TOP3.toLocaleString()}円)</button>
      <button id="ds-m-0" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;padding:6px 12px;">💦 圏外 (0円)</button>
    `;
    document.getElementById('ds-m-1').onclick = () => onComplete({ success: true, reward: REWARD_1ST, score: 100, message: `お題「${chosenTopic}」で1位獲得！` });
    document.getElementById('ds-m-2').onclick = () => onComplete({ success: true, reward: REWARD_TOP3, score: 60, message: `お題「${chosenTopic}」で3位以内獲得！` });
    document.getElementById('ds-m-0').onclick = () => onComplete({ success: false, reward: 0, score: 0, message: `お題「${chosenTopic}」…3位以内ならず！` });
  }
};