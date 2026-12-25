/**
 * mg_batting_solo.js
 * 個人ミニゲーム⑤：20秒リズム変化バッティング
 * （良いタイミング=同じリズム / 早い=次の球が早くなる / 遅い=次の球が遅くなる）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.batting_solo = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー' };
  const W = 860;
  const H = 340;
  const GROUND_Y = 285;
  const PITCHER_X = 95;
  const TOSSER_X = 360;
  const BATTER_X = 720;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #10b981;border-radius:16px;padding:8px 12px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;gap:8px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;">
          ⚾ リズム変化バッティング！（${player.name}）
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="bt-rhythm" style="background:#334155;color:#fff;padding:3px 10px;border-radius:10px;font-weight:900;font-size:13px;">リズム: ふつう</span>
          <span id="bt-score" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">0 点</span>
          <span id="bt-timer" style="background:#dc2626;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">残り 20.0秒</span>
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#38bdf8,#bae6fd 78%,#4ade80 78%);border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="bt-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;"></canvas>
        <div id="bt-banner" class="hidden" style="position:absolute;top:24%;left:50%;transform:translate(-50%,-50%);font-size:clamp(22px,4.2vw,44px);font-weight:900;color:#fde047;text-shadow:0 3px 10px rgba(0,0,0,0.85);pointer-events:none;white-space:nowrap;"></div>
      </div>

      <button id="bt-hit-btn" style="
        height:clamp(58px,17vh,96px);flex-shrink:0;
        background:linear-gradient(135deg,#dc2626,#991b1b);color:#fff;
        border:3px solid #fde047;border-radius:14px;
        font-size:clamp(18px,2.8vw,28px);font-weight:900;touch-action:none;
      ">🏏 タップで打つ！！（ジャストHR=3点 / ヒット=1点）</button>

      <div id="bt-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">⚾ 20秒リズム変化バッティング！</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          丸枠にボールが入ったらタップ！<b>HR=+3点 / HIT=+1点</b>！<br>
          ⚠️ <b>タイミングが早いと次の球が速くなり⚡、遅いと遅くなります🐢！</b><br>
          <b>15点:3,000円 ／ 18点:5,000円 ／ 20点以上:10,000円！</b>
        </p>
        <button id="bt-start-btn" class="btn-primary btn-big">🔥 プレイボール！（20秒）</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bt-canvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('bt-score');
  const timerEl = document.getElementById('bt-timer');
  const rhythmEl = document.getElementById('bt-rhythm');
  const bannerEl = document.getElementById('bt-banner');

  let points = 0;
  let running = false;
  let ended = false;
  let startMs = 0;
  const LIMIT_MS = 20000;

  // 1球の標準トス→打者時間（20秒で15〜20点以上がちょうど狙えるテンポ）
  let flightMs = 1150;
  let ballPhase = 'idle'; // pitch_to_toss, toss_to_bat, wait
  let segStartMs = 0;
  let segDurMs = 420;
  let swingAnim = 0;
  let hrBall = null;
  let rafId = null;

  function showBanner(txt, color = '#fde047') {
    bannerEl.textContent = txt;
    bannerEl.style.color = color;
    bannerEl.classList.remove('hidden');
    setTimeout(() => { if (!ended) bannerEl.classList.add('hidden'); }, 520);
  }

  function updateRhythmBadge() {
    if (flightMs <= 880) {
      rhythmEl.textContent = '⚡ テンポ: 超速い!';
      rhythmEl.style.background = '#dc2626';
    } else if (flightMs >= 1450) {
      rhythmEl.textContent = '🐢 テンポ: ゆっくり';
      rhythmEl.style.background = '#0284c7';
    } else {
      rhythmEl.textContent = '🔥 テンポ: ナイス!';
      rhythmEl.style.background = '#059669';
    }
  }

  function launchNextPitch() {
    if (ended) return;
    ballPhase = 'pitch_to_toss';
    segStartMs = Date.now();
    segDurMs = Math.round(flightMs * 0.38);
    hrBall = null;
  }

  function getBallPos(now) {
    if (hrBall) {
      const t = (now - hrBall.start) / 450;
      return { x: hrBall.x + t * hrBall.vx, y: hrBall.y + t * hrBall.vy + 0.5 * 260 * t * t, p: -1 };
    }
    if (ballPhase === 'wait') return { x: -100, y: -100, p: -1 };
    const p = (now - segStartMs) / segDurMs;
    if (ballPhase === 'pitch_to_toss') {
      const cp = Math.min(1, p);
      return {
        x: PITCHER_X + (TOSSER_X - PITCHER_X) * cp,
        y: (GROUND_Y - 56) - Math.sin(cp * Math.PI) * 75,
        p: -1
      };
    } else {
      const cp = Math.min(1.3, p);
      return {
        x: TOSSER_X + (BATTER_X - TOSSER_X) * cp,
        y: (GROUND_Y - 56) - Math.sin(Math.min(1, cp) * Math.PI) * 105 + (cp > 1 ? (cp - 1) * 220 : 0),
        p: cp
      };
    }
  }

  document.getElementById('bt-hit-btn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!running || ended) return;
    swingAnim = 9;
    if (ballPhase !== 'toss_to_bat') return;

    const now = Date.now();
    const { x, y, p } = getBallPos(now);
    const diff = p - 1.0; // 負=早い、正=遅い
    const absDiff = Math.abs(diff);

    if (absDiff <= 0.10) {
      // ジャスト！同じリズムキープ！
      points += 3;
      scoreEl.textContent = `${points} 点`;
      AssetManager.playSE('fanfare');
      showBanner('🔥 HOME RUN!! +3', '#fde047');
      hrBall = { x, y, vx: 360, vy: -320, start: now };
      ballPhase = 'wait';
      updateRhythmBadge();
      setTimeout(launchNextPitch, 220);
    } else if (absDiff <= 0.25) {
      points += 1;
      scoreEl.textContent = `${points} 点`;
      AssetManager.playSE('plus');
      if (diff < 0) {
        // 早いタイミング → 次の球が速くなる！
        flightMs = Math.max(660, Math.round(flightMs * 0.78));
        showBanner('⚡ HIT(+1) 次の球が速い!', '#38bdf8');
      } else {
        // 遅いタイミング → 次の球が遅くなる！
        flightMs = Math.min(1850, Math.round(flightMs * 1.28));
        showBanner('🐢 HIT(+1) 次の球が遅い!', '#fb923c');
      }
      updateRhythmBadge();
      hrBall = { x, y, vx: 260, vy: -160, start: now };
      ballPhase = 'wait';
      setTimeout(launchNextPitch, 220);
    } else {
      // 空振り → リズム初期化
      AssetManager.playSE('minus');
      showBanner('空振り！0点', '#f87171');
      flightMs = 1150;
      updateRhythmBadge();
      ballPhase = 'wait';
      setTimeout(launchNextPitch, 260);
    }
  });

  document.getElementById('bt-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('bt-intro').classList.add('hidden');
    running = true;
    startMs = Date.now();
    updateRhythmBadge();
    launchNextPitch();
    loop();
  };

  function finishBatting() {
    if (ended) return;
    ended = true;
    running = false;
    cancelAnimationFrame(rafId);

    let reward = 0;
    if (points >= 20) reward = 10000;
    else if (points >= 18) reward = 5000;
    else if (points >= 15) reward = 3000;
    const success = reward > 0;

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showBanner(success ? `🎉 ${points}点！+${reward.toLocaleString()}円` : `タイムアップ ${points}点`, success ? '#34d399' : '#f87171');
    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: points,
        message: `20秒間で合計 ${points}点 獲得しました！`
      });
    }, 1500);
  }

  function loop() {
    const now = Date.now();
    const rem = Math.max(0, LIMIT_MS - (now - startMs));
    timerEl.textContent = `残り ${(rem / 1000).toFixed(1)}秒`;
    if (rem <= 0) { finishBatting(); return; }

    if (ballPhase === 'pitch_to_toss') {
      if (now - segStartMs >= segDurMs) {
        ballPhase = 'toss_to_bat';
        segStartMs = now;
        segDurMs = Math.round(flightMs * 0.62);
        AssetManager.playSE('step');
      }
    } else if (ballPhase === 'toss_to_bat') {
      const { p } = getBallPos(now);
      if (p > 1.25) {
        AssetManager.playSE('minus');
        showBanner('見逃し！', '#f87171');
        flightMs = 1150;
        updateRhythmBadge();
        ballPhase = 'wait';
        setTimeout(launchNextPitch, 220);
      }
    }

    ctx.clearRect(0, 0, W, H);

    // ピッチャー・トス役・バッター
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('🤖', PITCHER_X, GROUND_Y - 12);
    ctx.fillText('🍳', TOSSER_X, GROUND_Y - 12);
    ctx.fillText('🧢', BATTER_X, GROUND_Y - 16);

    if (swingAnim > 0) swingAnim--;
    ctx.save();
    ctx.translate(BATTER_X + 14, GROUND_Y - 26);
    ctx.rotate(swingAnim > 0 ? -0.95 : 0.25);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('🏏', 0, 0);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ピッチャー', PITCHER_X, GROUND_Y + 24);
    ctx.fillText('トス', TOSSER_X, GROUND_Y + 24);
    ctx.fillText(player.name, BATTER_X, GROUND_Y + 24);

    // ヒットゾーン円
    ctx.save();
    ctx.strokeStyle = ballPhase === 'toss_to_bat' ? '#fde047' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = ballPhase === 'toss_to_bat' ? 5 : 2.5;
    ctx.beginPath();
    ctx.arc(BATTER_X, GROUND_Y - 56, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BATTER_X, GROUND_Y - 56, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const bp = getBallPos(now);
    if (bp.x > 0 && bp.x < W + 40) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    rafId = requestAnimationFrame(loop);
  }
};