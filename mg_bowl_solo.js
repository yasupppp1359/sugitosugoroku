/**
 * mg_bowl_solo.js
 * 個人ミニゲーム③：通常の10ピンボウリング（3F・バンカー無し・ボーナスピンあり）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.bowl_solo = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー' };

  if (typeof Matter === 'undefined') {
    container.innerHTML = `<div style="background:#fff;color:#000;padding:24px;border-radius:16px;text-align:center;">
      <p>物理エンジン(Matter.js)が読み込まれていません</p>
      <button id="bs-err-ok" class="btn-primary" style="margin-top:12px;">クリア扱いで進む</button>
    </div>`;
    document.getElementById('bs-err-ok').onclick = () => onComplete({ success: true, reward: 10000, score: 75 });
    return;
  }

  const LW = 480;
  const LH = 540;
  const GUTTER_W = 46;
  const BALL_R = 19;
  const PIN_R = 13;

  function calcReward(sc) {
    if (sc >= 100) return 30000;
    if (sc >= 70)  return 10000;
    if (sc >= 50)  return 5000;
    return 0;
  }

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #38bdf8;border-radius:16px;padding:8px 10px;width:100%;max-width:960px;height:100%;display:flex;gap:12px;touch-action:none;overflow:hidden;">
      <div style="position:relative;height:100%;aspect-ratio:480/540;max-width:54%;background:#1e293b;border-radius:12px;overflow:hidden;border:3px solid #94a3b8;flex-shrink:0;touch-action:none;">
        <canvas id="bs-canvas" width="${LW}" height="${LH}" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
        <div id="bs-msg-banner" class="hidden" style="position:absolute;top:45%;left:50%;transform:translate(-50%,-50%);max-width:92%;padding:6px 14px;border-radius:14px;font-size:clamp(14px,2.2vw,22px);font-weight:900;color:#fff;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,0.75);white-space:nowrap;"></div>
      </div>

      <div style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:space-between;gap:6px;color:#fff;overflow-y:auto;">
        <div>
          <h2 style="font-size:clamp(15px,2.1vw,24px);color:#fde047;margin-bottom:2px;">🎳 10ピンボウリング (${player.name})</h2>
          <p style="font-size:clamp(11px,1.4vw,14px);color:#cbd5e1;line-height:1.35;">
            左右の溝（ガター）に気をつけてピンを狙おう！<br>
            ⭐ 金色ボーナスピン(2本)は 1本 <b>+5点</b>！
          </p>
        </div>

        <table style="width:100%;border-collapse:collapse;background:#1e293b;border:2px solid #64748b;text-align:center;font-weight:900;">
          <thead>
            <tr style="background:#334155;font-size:clamp(11px,1.4vw,14px);">
              <th style="padding:4px;border:1px solid #64748b;">1F</th>
              <th style="padding:4px;border:1px solid #64748b;">2F</th>
              <th style="padding:4px;border:1px solid #64748b;">3F(最大3球)</th>
              <th style="padding:4px;border:1px solid #64748b;color:#fde047;">★BNS</th>
              <th style="padding:4px;border:1px solid #64748b;color:#34d399;">合計</th>
            </tr>
          </thead>
          <tbody>
            <tr style="font-size:clamp(13px,1.9vw,20px);">
              <td id="bs-f1-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bs-f2-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bs-f3-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bs-bonus-cell" rowspan="2" style="padding:4px;border:1px solid #64748b;color:#fde047;font-size:clamp(18px,2.5vw,26px);">+0</td>
              <td id="bs-total-cell" rowspan="2" style="padding:4px;border:1px solid #64748b;color:#34d399;font-size:clamp(20px,2.8vw,30px);">0</td>
            </tr>
            <tr style="font-size:clamp(13px,1.7vw,18px);color:#93c5fd;">
              <td id="bs-f1-sum" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bs-f2-sum" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bs-f3-sum" style="padding:3px;border:1px solid #64748b;">-</td>
            </tr>
          </tbody>
        </table>

        <div style="background:linear-gradient(135deg,#1e3a8a,#1d4ed8);border:2px solid #60a5fa;border-radius:12px;padding:8px 10px;text-align:center;">
          <div id="bs-turn-info" style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">1F - 1球目</div>
          <div style="font-size:clamp(11px,1.4vw,15px);margin-top:2px;">ボールを左右に動かして、上へ素早くスワイプ！</div>
          <div id="bs-timer" style="font-size:clamp(16px,2.3vw,26px);font-weight:900;color:#fff;margin-top:2px;">残り 10.0秒</div>
        </div>

        <div style="font-size:11px;color:#94a3b8;text-align:center;">
          賞金：50点〜5,000円 ／ 70点〜10,000円 ／ 100点〜30,000円
        </div>
      </div>

      <div id="bs-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">🎳 ${player.name} の10ピンボウリング！</h2>
        <p style="font-size:clamp(12px,1.7vw,17px);line-height:1.45;margin-bottom:14px;">
          3フレームの通常10ピンボウリング！（壁当て縛りなし・ガター注意！）<br>
          ⭐ 金色ボーナスピン（各フレーム2本）を倒すと1本 <b>+5点</b>！<br>
          <b>50点以上: 5,000円 ／ 70点以上: 10,000円 ／ 100点以上: 30,000円！</b>
        </p>
        <button id="bs-start-btn" class="btn-primary btn-big">🎳 スタート！</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bs-canvas');
  const ctx = canvas.getContext('2d');
  const bannerEl = document.getElementById('bs-msg-banner');

  const { Engine, World, Bodies, Body, Events } = Matter;
  const engine = Engine.create();
  engine.gravity.y = 0;

  let pins = [];
  let ball = null;
  let inGutter = false;
  let frame = 1;
  let ballInFrame = 1;
  let frameRolls = [[], [], []];
  let allRollsFlat = [];
  let bonusPoints = 0;
  let phase = 'intro';
  let aimStartMs = 0;
  let rollStartMs = 0;
  let rafId = null;
  let dragging = false;
  let swipeHistory = [];

  function spawnPins() {
    pins.forEach(p => World.remove(engine.world, p));
    pins = [];

    // 10ピン（奥から 4・3・2・1）
    const rows = [4, 3, 2, 1];
    const startY = 82;
    const gapY = 40;
    const gapX = 50;

    const bonusSet = new Set();
    while (bonusSet.size < 2) bonusSet.add(Math.floor(Math.random() * 10));

    let idx = 0;
    rows.forEach((cnt, r) => {
      const y = startY + r * gapY;
      const rowW = (cnt - 1) * gapX;
      for (let c = 0; c < cnt; c++) {
        const x = LW / 2 - rowW / 2 + c * gapX;
        const p = Bodies.circle(x, y, PIN_R, {
          restitution: 0.85, friction: 0.04, frictionAir: 0.025, density: 0.0018
        });
        p._initX = x;
        p._initY = y;
        p._isBonus = bonusSet.has(idx);
        pins.push(p);
        World.add(engine.world, p);
        idx++;
      }
    });
  }

  function spawnBall() {
    if (ball) World.remove(engine.world, ball);
    inGutter = false;
    ball = Bodies.circle(LW / 2, LH - 64, BALL_R, {
      restitution: 0.84, friction: 0.005, frictionAir: 0.006, density: 0.008
    });
    World.add(engine.world, ball);
  }

  Events.on(engine, 'collisionStart', () => {
    if (phase === 'rolling' && !inGutter) AssetManager.playSE('hit');
  });

  function showMsg(txt, bg) {
    bannerEl.textContent = txt;
    bannerEl.style.background = bg;
    bannerEl.classList.remove('hidden');
  }

  function startTurn() {
    phase = 'aim';
    aimStartMs = Date.now();
    bannerEl.classList.add('hidden');
    spawnBall();
    document.getElementById('bs-turn-info').textContent = `F${frame} - ${ballInFrame}球目`;
  }

  function launchBall(vx, vy) {
    if (phase !== 'aim' || !ball) return;
    phase = 'rolling';
    rollStartMs = Date.now();
    dragging = false;
    AssetManager.playSE('jump');
        Body.setVelocity(ball, {
      x: Math.max(-11, Math.min(11, vx)),
      y: Math.min(-8.5, Math.max(-18.5, vy))
    });

  }

  function toLanePos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * LW,
      y: ((e.clientY - r.top) / r.height) * LH,
      t: Date.now()
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'aim' || !ball) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    const p = toLanePos(e);
    swipeHistory = [p];
    const nx = Math.max(GUTTER_W + BALL_R, Math.min(LW - GUTTER_W - BALL_R, p.x));
    Body.setPosition(ball, { x: nx, y: LH - 64 });
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || phase !== 'aim' || !ball) return;
    e.preventDefault();
    const p = toLanePos(e);
    swipeHistory.push(p);
    if (swipeHistory.length > 6) swipeHistory.shift();
    const nx = Math.max(GUTTER_W + BALL_R, Math.min(LW - GUTTER_W - BALL_R, p.x));
    Body.setPosition(ball, { x: nx, y: LH - 64 });
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragging || phase !== 'aim') return;
    dragging = false;
    if (swipeHistory.length >= 2) {
      const first = swipeHistory[0];
      const last = swipeHistory[swipeHistory.length - 1];
      const dt = Math.max(16, last.t - first.t);
      const dx = last.x - first.x;
      const dy = last.y - first.y;
            if (dy < -18) {
        let vx = (dx / dt) * 12;
        const vy = (dy / dt) * 15.5;
        if (Math.abs(dx) < 20) vx = 0;
        launchBall(vx, vy);
      }
    }
  });

  function evaluateThrow() {
    if (phase === 'settling' || phase === 'ended') return;
    phase = 'settling';

    let knocked = 0;
    const survivors = [];
    pins.forEach(p => {
      const dist = Math.hypot(p.position.x - p._initX, p.position.y - p._initY);
      const out = p.position.y < -10 || p.position.y > LH + 10;
      if (dist > 18 || out) {
        knocked++;
        if (p._isBonus) {
          bonusPoints += 5;
          showMsg('★BONUS PIN +5点!!', '#eab308');
          AssetManager.playSE('fanfare');
        }
        World.remove(engine.world, p);
      } else {
        Body.setVelocity(p, { x: 0, y: 0 });
        Body.setAngularVelocity(p, 0);
        survivors.push(p);
      }
    });
    pins = survivors;

    if (knocked === 10 && ballInFrame === 1) showMsg('🎳 STRIKE!!', '#10b981');
    frameRolls[frame - 1].push(knocked);
    allRollsFlat.push(knocked);
    updateScoreBoard();

    setTimeout(() => advanceState(knocked), 1150);
  }

  function advanceState(lastKnocked) {
    const curRolls = frameRolls[frame - 1];
    if (frame < 3) {
      if (ballInFrame === 1 && lastKnocked === 10) {
        frame++; ballInFrame = 1; spawnPins();
      } else if (ballInFrame === 1) {
        ballInFrame = 2;
      } else {
        frame++; ballInFrame = 1; spawnPins();
      }
    } else {
      if (ballInFrame === 1) {
        ballInFrame = 2;
        if (lastKnocked === 10) spawnPins();
      } else if (ballInFrame === 2) {
        if (curRolls[0] === 10 || curRolls[0] + curRolls[1] >= 10) {
          ballInFrame = 3;
          if (pins.length === 0) spawnPins();
        } else {
          finishGame(); return;
        }
      } else {
        finishGame(); return;
      }
    }
    startTurn();
  }

  function calcTotalScore() {
    let rIdx = 0;
    const fScores = [null, null, null];
    let running = 0;
    for (let f = 0; f < 2; f++) {
      const r = frameRolls[f];
      if (r.length === 0) continue;
      if (r[0] === 10) {
        running += 10 + (allRollsFlat[rIdx + 1] || 0) + (allRollsFlat[rIdx + 2] || 0);
        fScores[f] = running; rIdx += 1;
      } else if (r.length >= 2) {
        const sum = r[0] + r[1];
        running += (sum === 10) ? 10 + (allRollsFlat[rIdx + 2] || 0) : sum;
        fScores[f] = running; rIdx += 2;
      } else {
        running += r[0]; fScores[f] = running; rIdx += 1;
      }
    }
    const r3 = frameRolls[2];
    if (r3.length > 0) {
      running += r3.reduce((a, b) => a + b, 0);
      fScores[2] = running;
    }
    return { fScores, total: running + bonusPoints };
  }

  function updateScoreBoard() {
    const { fScores, total } = calcTotalScore();
    for (let f = 0; f < 3; f++) {
      const r = frameRolls[f];
      const txt = r.length === 0 ? '-' : r.map(v => v === 10 ? 'X' : v).join('|');
      document.getElementById(`bs-f${f + 1}-rolls`).textContent = txt;
      document.getElementById(`bs-f${f + 1}-sum`).textContent = fScores[f] !== null ? fScores[f] : '-';
    }
    document.getElementById('bs-bonus-cell').textContent = `+${bonusPoints}`;
    document.getElementById('bs-total-cell').textContent = total;
  }

  function finishGame() {
    phase = 'ended';
    cancelAnimationFrame(rafId);
    const { total } = calcTotalScore();
    const reward = calcReward(total);
    const success = reward > 0;
    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showMsg(success ? `🎉 ${total}点！+${reward.toLocaleString()}円` : `💦 ${total}点…`, success ? '#059669' : '#dc2626');
    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: total,
        message: `3フレーム合計 ${total}点（うちボーナス+${bonusPoints}点）でした！`
      });
    }, 1600);
  }

  document.getElementById('bs-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('bs-intro').classList.add('hidden');
    spawnPins();
    startTurn();
    rafId = requestAnimationFrame(loop);
  };

  function loop() {
    const now = Date.now();
    Engine.update(engine, 1000 / 60);

    if (phase === 'aim') {
      const rem = Math.max(0, 10 - (now - aimStartMs) / 1000);
      document.getElementById('bs-timer').textContent = `残り ${rem.toFixed(1)}秒`;
      if (rem <= 0) launchBall((Math.random() - 0.5) * 4, -20);
    } else if (phase === 'rolling' && ball) {
      document.getElementById('bs-timer').textContent = '転がり中！';
      // ガターチェック（左右の溝に入ったらまっすぐ奥へ落ちてピンに当たらない）
      if (!inGutter && (ball.position.x < GUTTER_W || ball.position.x > LW - GUTTER_W)) {
        inGutter = true;
        ball.collisionFilter.mask = 0; // ガターはピンを倒せない
        Body.setVelocity(ball, { x: 0, y: Math.min(-10, ball.velocity.y) });
        showMsg('💦 ガター！', '#64748b');
        AssetManager.playSE('minus');
      }
      const spd = Math.hypot(ball.velocity.x, ball.velocity.y);
      const out = ball.position.y < -25 || ball.position.y > LH + 25;
      const elapsed = now - rollStartMs;
      if (out || (elapsed > 800 && spd < 0.7) || elapsed > 3800) {
        evaluateThrow();
      }
    } else {
      document.getElementById('bs-timer').textContent = '集計中…';
    }

    ctx.clearRect(0, 0, LW, LH);

    // ガター（左右の暗い溝）とレーン板
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, GUTTER_W, LH);
    ctx.fillRect(LW - GUTTER_W, 0, GUTTER_W, LH);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(GUTTER_W, 0, LW - GUTTER_W * 2, LH);
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.15)';
    ctx.lineWidth = 2;
    for (let x = GUTTER_W + 28; x < LW - GUTTER_W; x += 38) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LH); ctx.stroke();
    }

    if (phase === 'aim' && ball) {
      ctx.save();
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.position.x, ball.position.y);
      ctx.lineTo(ball.position.x, 120);
      ctx.stroke();
      ctx.restore();
    }

    pins.forEach(p => {
      ctx.save();
      ctx.translate(p.position.x, p.position.y);
      ctx.fillStyle = p._isBonus ? '#facc15' : '#ffffff';
      ctx.strokeStyle = p._isBonus ? '#b45309' : '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PIN_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (p._isBonus) {
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, 5);
      }
      ctx.restore();
    });

    if (ball) {
      ctx.save();
      ctx.fillStyle = inGutter ? '#475569' : '#2563eb';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ball.position.x, ball.position.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);
  }
};
