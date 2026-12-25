/**
 * mg_sash_stack.js (stack_3=電動ドリル対応・完全版)
 * 個人ミニゲーム④ ＆ 対決ミニゲーム①：サッシ屋『マドリエ』タワーバトル（Matter.js使用）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.sash_stack = function(container, context, onComplete) {
  const battlePlayers = context.battlePlayers || null;
  const isBattle = Array.isArray(battlePlayers) && battlePlayers.length > 0;
  const singlePlayer = context.player || { name: 'プレイヤー', isCpu: false };
  const MAX_GOAL = isBattle ? 999 : 20;

  if (typeof Matter === 'undefined') {
    container.innerHTML = `<div style="background:#fff;color:#000;padding:24px;border-radius:16px;text-align:center;">
      <p>物理エンジン(Matter.js)が読み込まれていません</p>
      <button id="ss-err-ok" class="btn-primary" style="margin-top:12px;">進む</button>
    </div>`;
    document.getElementById('ss-err-ok').onclick = () => {
      if (isBattle) onComplete({ ranking: battlePlayers });
      else onComplete({ success: true, reward: 4000, score: 8 });
    };
    return;
  }

  const W = 820;
  const H = 480;
  const BASE_TOP_Y = 385;

  function calcReward(cnt) {
    if (cnt < 7) return 0;
    return 3000 + (cnt - 7) * 1000;
  }
  function getNextHint(cnt) {
    if (cnt < 7) return `あと${7 - cnt}個で3,000円`;
    if (cnt >= MAX_GOAL) return `MAX達成!`;
    return `次で${calcReward(cnt + 1).toLocaleString()}円!`;
  }

  function computeConvexHull(points) {
    if (points.length < 3) return points;
    const pts = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lower = [];
    for (const p of pts) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    const upper = [];
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    lower.pop(); upper.pop();
    const hull = lower.concat(upper);
    if (hull.length > 14) {
      const step = hull.length / 14;
      const reduced = [];
      for (let i = 0; i < 14; i++) reduced.push(hull[Math.floor(i * step)]);
      return reduced;
    }
    return hull;
  }

  function loadCutoutImage(baseName, cb) {
    const tryExt = (extIdx) => {
      const exts = ['png', 'jpg', 'jpeg'];
      if (extIdx >= exts.length) { cb(null); return; }
      const img = new Image();
      img.onload = () => {
        try {
          const cw = Math.min(340, img.width);
          const ch = Math.round(img.height * (cw / img.width));
          const c = document.createElement('canvas');
          c.width = cw; c.height = ch;
          const cx = c.getContext('2d');
          cx.drawImage(img, 0, 0, cw, ch);
          const imgData = cx.getImageData(0, 0, cw, ch);
          const d = imgData.data;

          const cornerIdxs = [0, (cw - 1) * 4, ((ch - 1) * cw) * 4, (ch * cw - 1) * 4];
          let wCnt = 0, bCnt = 0;
          cornerIdxs.forEach(idx => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
            if (a > 200) {
              if (r > 195 && g > 195 && b > 195 && Math.max(r, g, b) - Math.min(r, g, b) < 30) wCnt++;
              else if (r < 42 && g < 42 && b < 42) bCnt++;
            }
          });
          const matchBg = (idx) => {
            const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
            if (a <= 15) return true;
            if (wCnt >= 2) return r > 198 && g > 198 && b > 198 && (Math.max(r, g, b) - Math.min(r, g, b) < 32);
            if (bCnt >= 2) return r < 42 && g < 42 && b < 42;
            return false;
          };
          if (wCnt >= 2 || bCnt >= 2) {
            const vis = new Uint8Array(cw * ch), q = [];
            const push = (px, py) => {
              const pIdx = py * cw + px;
              if (!vis[pIdx] && matchBg(pIdx * 4)) { vis[pIdx] = 1; q.push(pIdx); }
            };
            for (let x = 0; x < cw; x++) { push(x, 0); push(x, ch - 1); }
            for (let y = 0; y < ch; y++) { push(0, y); push(cw - 1, y); }
            let h = 0;
            while (h < q.length) {
              const cur = q[h++]; d[cur * 4 + 3] = 0;
              const x = cur % cw, y = (cur - x) / cw;
              if (x > 0) push(x - 1, y); if (x < cw - 1) push(x + 1, y);
              if (y > 0) push(x, y - 1); if (y < ch - 1) push(x, y + 1);
            }
            cx.putImageData(imgData, 0, 0);
          }

          let minX = cw, minY = ch, maxX = 0, maxY = 0;
          const pts = [];
          const step = Math.max(2, Math.floor(Math.min(cw, ch) / 40));
          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
              if (d[(y * cw + x) * 4 + 3] > 50) {
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
                if (x % step === 0 && y % step === 0) pts.push({ x, y });
              }
            }
          }
          if (maxX > minX && maxY > minY) {
            const tw = maxX - minX + 1, th = maxY - minY + 1;
            const tr = document.createElement('canvas');
            tr.width = tw; tr.height = th;
            tr.getContext('2d').drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
            tr._hullNorm = computeConvexHull(pts.map(p => ({ x: (p.x - minX) / tw - 0.5, y: (p.y - minY) / th - 0.5 })));
            cb(tr); return;
          }
          cb(c);
        } catch (e) { cb(img); }
      };
      img.onerror = () => tryExt(extIdx + 1);
      img.src = `assets/img/${baseName}.${exts[extIdx]}`;
    };
    tryExt(0);
  }

  const ITEMS = [
    { file: 'stack_1', name: 'アルミサッシ',     shape: 'rect', w: 72, h: 62, color: '#64748b', emoji: '🪟' },
    { file: 'stack_2', name: '玄関ドア',         shape: 'rect', w: 52, h: 78, color: '#92400e', emoji: '🚪' },
    { file: 'stack_3', name: '電動ドリル',       shape: 'rect', w: 62, h: 62, color: '#eab308', emoji: '🛠️' },
    { file: 'stack_4', name: 'ペアガラス',       shape: 'rect', w: 66, h: 66, color: '#38bdf8', emoji: '💎' },
    { file: 'stack_5', name: '安全ヘルメット',   shape: 'trap', w: 66, h: 54, color: '#facc15', emoji: '👷' },
    { file: 'stack_6', name: 'マドリエ工具箱',   shape: 'rect', w: 72, h: 56, color: '#dc2626', emoji: '🧰' },
    { file: 'stack_7', name: 'デアゴスティーニ', shape: 'poly', w: 78, h: 56, color: '#ea580c', emoji: '🚗' }
  ];

  let itemDeck = [];
  function drawNextItem() {
    if (itemDeck.length === 0) {
      itemDeck = [...ITEMS].sort(() => Math.random() - 0.5);
    }
    return itemDeck.pop();
  }

  let baseTruckImg = null;
  let baseDrawRect = { x: W / 2 - 200, y: BASE_TOP_Y - 35, w: 400, h: 125 };
  loadCutoutImage('stack_base', (res) => {
    baseTruckImg = res;
    if (res) {
      const bw = 400;
      const bh = Math.round(bw * (res.height / res.width));
      baseDrawRect = { x: W / 2 - bw / 2, y: H - bh - 4, w: bw, h: bh };
    }
  });
  ITEMS.forEach(it => {
    it.imgCanvas = null;
    loadCutoutImage(it.file, (res) => { it.imgCanvas = res; });
  });

  const alive = isBattle ? battlePlayers.map(() => true) : [true];
  const eliminatedOrder = [];
  let battleTurnIdx = 0;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #f59e0b;border-radius:16px;padding:6px 10px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;gap:6px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div id="ss-turn-banner" style="font-size:clamp(13px,1.9vw,20px);font-weight:900;color:#fde047;">
          🚚 マドリエ・サッシタワー！
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span id="ss-count-badge" style="background:#334155;color:#fff;padding:3px 10px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.7vw,17px);">
            積んだ数: 0個
          </span>
          <span id="ss-prize-badge" style="background:#475569;color:#e2e8f0;padding:3px 12px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.8vw,18px);border:2px solid #94a3b8;">
            ${isBattle ? '⚔️ 残り ' + battlePlayers.length + '人' : '💰 0円 (あと7個で3,000円)'}
          </span>
          <button id="ss-finish-now-btn" class="hidden" style="
            background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:2px solid #fde047;
            padding:3px 12px;border-radius:10px;font-weight:900;font-size:clamp(12px,1.7vw,17px);
          ">🏁 ここで確定！(3秒耐える)</button>
          <span id="ss-timer" style="color:#38bdf8;font-weight:900;font-size:clamp(14px,1.9vw,19px);">10.0秒</span>
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#bae6fd,#e0f2fe 78%,#fef3c7);border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="ss-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>

        <button id="ss-rotate-btn" style="
          position:absolute;bottom:10px;left:12px;
          background:rgba(255,255,255,0.94);color:#0f172a;border:3px solid #2563eb;
          border-radius:50px;padding:8px 18px;font-weight:900;font-size:clamp(13px,1.8vw,17px);
          box-shadow:0 4px 10px rgba(0,0,0,0.25);z-index:10;touch-action:none;
        ">🔄 回転 (45°)</button>

        <div id="ss-center-msg" class="hidden" style="position:absolute;top:10px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.84);color:#fde047;padding:6px 18px;border-radius:20px;font-size:clamp(15px,2.3vw,24px);font-weight:900;pointer-events:none;white-space:nowrap;"></div>

        <div id="ss-handoff-bar" class="hidden" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);border:3px solid #fde047;border-radius:18px;padding:10px 20px;text-align:center;z-index:15;max-width:92%;">
          <div id="ss-handoff-msg" style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;margin-bottom:8px;">次の人へ渡してね！</div>
          <button id="ss-handoff-btn" class="btn-primary">▶️ 準備OK！スタート！</button>
        </div>
      </div>

      <div id="ss-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">
          🚚 ${isBattle ? 'サッシ屋バランス対決（サバイバル！）' : `サッシ屋『マドリエ』タワー！（${singlePlayer.name}）`}
        </h2>
        <p style="font-size:clamp(12px,1.7vw,17px);line-height:1.45;margin-bottom:14px;">
          ${isBattle
            ? '1人ずつ交代でマドリエの軽トラにサッシを積もう！<br>落とした人から脱落し、台をリセットして生き残り戦！<br><b>最後まで残った人が1位（+20,000円）／2位（+10,000円）！</b>'
            : 'マドリエの軽トラ（作業台）の上にサッシを積もう！<br><b>7個で 3,000円！</b> 以降1つ追加ごとに <b>＋1,000円</b> アップ！<br>7個以上で「🏁 ここで確定！」で賞金確保も可能！（※落としたら0円！）'}
        </p>
        <button id="ss-start-btn" class="btn-primary btn-big">🚀 スタート！</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('ss-canvas');
  const ctx = canvas.getContext('2d');
  const turnBanner = document.getElementById('ss-turn-banner');
  const countBadge = document.getElementById('ss-count-badge');
  const prizeBadge = document.getElementById('ss-prize-badge');
  const finishNowBtn = document.getElementById('ss-finish-now-btn');
  const timerEl = document.getElementById('ss-timer');
  const centerMsg = document.getElementById('ss-center-msg');
  const handoffBar = document.getElementById('ss-handoff-bar');
  const handoffMsg = document.getElementById('ss-handoff-msg');
  const handoffBtn = document.getElementById('ss-handoff-btn');

  const { Engine, World, Bodies, Body } = Matter;
  const engine = Engine.create();
  engine.gravity.y = 0.72;

  let baseBodies = [];
  function ensureBaseBodies() {
    if (baseBodies.length > 0) return;
    const bed = Bodies.rectangle(W / 2 - 25, BASE_TOP_Y + 34, 310, 56, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    const cab = Bodies.rectangle(W / 2 + 150, BASE_TOP_Y + 6, 86, 86, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    const backGate = Bodies.rectangle(W / 2 - 175, BASE_TOP_Y - 2, 18, 28, {
      isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.0
    });
    baseBodies = [bed, cab, backGate];
    World.add(engine.world, baseBodies);
  }

  let placedBlocks = [];
  let droppedCount = 0;
  let stableCount = 0;
  let currentActor = singlePlayer;
  let currentItem = null;
  let ghostX = W / 2;
  let ghostY = 120;
  let ghostAngle = 0;
  let ghostDir = 1;
  let cameraY = 0;
  let phase = 'intro';
  let turnStartMs = 0;
  let keepEndMs = 0;
  let cpuTargetX = null;
  let rafId = null;

  function clearTowerBlocks() {
    placedBlocks.forEach(b => World.remove(engine.world, b));
    placedBlocks = [];
    droppedCount = 0;
    stableCount = 0;
    cameraY = 0;
  }

  function updateBadges() {
    countBadge.textContent = `積んだ数: ${stableCount}個`;
    if (isBattle) {
      const rem = alive.filter(Boolean).length;
      prizeBadge.textContent = `⚔️ 残り ${rem}人`;
      finishNowBtn.classList.add('hidden');
      return;
    }
    const prize = calcReward(stableCount);
    const hint = getNextHint(stableCount);
    prizeBadge.textContent = `💰 ${prize.toLocaleString()}円 (${hint})`;
    if (prize > 0) {
      prizeBadge.style.background = 'linear-gradient(135deg,#eab308,#d97706)';
      prizeBadge.style.color = '#fff';
      if (phase === 'aiming') finishNowBtn.classList.remove('hidden');
      else finishNowBtn.classList.add('hidden');
    } else {
      prizeBadge.style.background = '#475569';
      prizeBadge.style.color = '#e2e8f0';
      finishNowBtn.classList.add('hidden');
    }
  }

  document.getElementById('ss-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('ss-intro').classList.add('hidden');
    ensureBaseBodies();
    prepareTurnOrHandoff(false);
    loop();
  };

  finishNowBtn.onclick = () => {
    if (isBattle || phase !== 'aiming' || stableCount < 7) return;
    AssetManager.playSE('button');
    startKeepCountdown();
  };

  function startKeepCountdown() {
    phase = 'keeping';
    keepEndMs = Date.now() + 3000;
    updateBadges();
    const prize = calcReward(stableCount);
    turnBanner.textContent = `⏳ ${prize.toLocaleString()}円確定へ！3秒キープ！！`;
    centerMsg.classList.remove('hidden');
  }

  document.getElementById('ss-rotate-btn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (phase !== 'aiming' || currentActor.isCpu) return;
    AssetManager.playSE('button');
    ghostAngle += Math.PI / 4;
  });

  function getHighestY() {
    let minY = BASE_TOP_Y;
    placedBlocks.forEach(b => {
      if (b.bounds && b.bounds.min.y < minY) minY = b.bounds.min.y;
    });
    return minY;
  }

  function getItemDims(item) {
    let bw = item.w, bh = item.h;
    if (item.imgCanvas) {
      const r = item.imgCanvas.width / item.imgCanvas.height;
      const area = bw * bh;
      bh = Math.round(Math.sqrt(area / r));
      bw = Math.round(bh * r);
    }
    return { bw, bh };
  }

  function prepareTurnOrHandoff(needHandoffBtn) {
    if (phase === 'ended') return;
    stableCount = droppedCount;
    updateBadges();

    if (!isBattle && stableCount === 7) AssetManager.playSE('plus');

    currentActor = isBattle ? battlePlayers[battleTurnIdx] : singlePlayer;
    currentItem = drawNextItem();
    ghostX = W / 2 - 20;
    ghostDir = Math.random() < 0.5 ? 1 : -1;
    const angles = [0, 0, Math.PI / 4, -Math.PI / 4, Math.PI / 2];
    ghostAngle = angles[Math.floor(Math.random() * angles.length)];
    ghostY = Math.min(230, getHighestY() - 108);
    centerMsg.classList.add('hidden');

    if (needHandoffBtn && isBattle && !currentActor.isCpu) {
      phase = 'handoff';
      turnBanner.textContent = `🔄 次は ${currentActor.name} の番！`;
      handoffMsg.textContent = `📱 【${currentActor.name}】にスマホを渡してね！（次：${currentItem.name}）`;
      handoffBar.classList.remove('hidden');
      handoffBtn.onclick = () => {
        if (phase !== 'handoff') return;
        AssetManager.playSE('button');
        handoffBar.classList.add('hidden');
        beginAiming();
      };
    } else {
      handoffBar.classList.add('hidden');
      beginAiming();
    }
  }

  function beginAiming() {
    phase = 'aiming';
    turnStartMs = Date.now();
    updateBadges();
    turnBanner.textContent = `👤 ${currentActor.name} の番！（${currentItem.name}）`;
    if (currentActor.isCpu) {
      cpuTargetX = (W / 2 - 25) + (Math.random() - 0.5) * 165;
    } else {
      cpuTargetX = null;
    }
  }

  function dropBlock() {
    if (phase !== 'aiming') return;
    AssetManager.playSE('jump');
    finishNowBtn.classList.add('hidden');

    const { bw, bh } = getItemDims(currentItem);
    const opt = { friction: 0.98, frictionStatic: 1.0, frictionAir: 0.038, restitution: 0.0, density: 0.0022 };
    let body = null, offX = -bw / 2, offY = -bh / 2;

    if (currentItem.imgCanvas && currentItem.imgCanvas._hullNorm && currentItem.imgCanvas._hullNorm.length >= 3) {
      try {
        const pts = currentItem.imgCanvas._hullNorm.map(p => ({ x: p.x * bw, y: p.y * bh }));
        let pMinX = Infinity, pMinY = Infinity;
        pts.forEach(p => { if (p.x < pMinX) pMinX = p.x; if (p.y < pMinY) pMinY = p.y; });
        const tb = Bodies.fromVertices(0, 0, [pts], opt);
        if (tb && tb.bounds) {
          offX = tb.bounds.min.x - (pMinX + bw / 2);
          offY = tb.bounds.min.y - (pMinY + bh / 2);
          Body.setPosition(tb, { x: ghostX, y: ghostY });
          body = tb;
        }
      } catch (e) { body = null; }
    }

    if (!body) {
      if (currentItem.shape === 'poly') {
        body = Bodies.polygon(ghostX, ghostY, 6, Math.max(bw, bh) * 0.48, opt);
        Body.scale(body, 1.0, bh / bw);
      } else if (currentItem.shape === 'trap') {
        body = Bodies.trapezoid(ghostX, ghostY, bw, bh, 0.42, opt);
      } else {
        body = Bodies.rectangle(ghostX, ghostY, bw, bh, opt);
      }
    }

    Body.setAngle(body, ghostAngle);
    body._itemInfo = currentItem;
    body._bw = bw; body._bh = bh;
    body._offX = offX; body._offY = offY;
    World.add(engine.world, body);
    placedBlocks.push(body);
    droppedCount++;

    if (!isBattle && droppedCount >= MAX_GOAL) {
      phase = 'interval';
      centerMsg.textContent = `👑 MAX ${MAX_GOAL}個目！！着地確認中…`;
      centerMsg.classList.remove('hidden');
      setTimeout(() => {
        if (phase === 'interval') {
          stableCount = droppedCount;
          updateBadges();
          startKeepCountdown();
        }
      }, 1500);
    } else {
      phase = 'interval';
      centerMsg.textContent = 'セーフ！着地確認中…';
      centerMsg.classList.remove('hidden');
      setTimeout(() => {
        if (phase === 'interval') {
          if (isBattle) advanceBattleTurn();
          else prepareTurnOrHandoff(false);
        }
      }, 1450);
    }
  }

  function advanceBattleTurn() {
    let nextIdx = (battleTurnIdx + 1) % battlePlayers.length;
    while (!alive[nextIdx]) nextIdx = (nextIdx + 1) % battlePlayers.length;
    battleTurnIdx = nextIdx;
    prepareTurnOrHandoff(true);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'aiming' && !currentActor.isCpu) dropBlock();
  });

  function handleFallOut() {
    if (isBattle) {
      phase = 'interval';
      AssetManager.playSE('minus');
      alive[battleTurnIdx] = false;
      eliminatedOrder.push(currentActor);

      const survivors = battlePlayers.filter((_, i) => alive[i]);
      if (survivors.length <= 1) {
        phase = 'ended';
        cancelAnimationFrame(rafId);
        const winner = survivors[0] || battlePlayers[0];
        const ranking = [winner, ...eliminatedOrder.reverse()];
        centerMsg.textContent = `🏆 優勝は ${winner.name}！！`;
        centerMsg.style.color = '#34d399';
        centerMsg.classList.remove('hidden');
        AssetManager.playSE('fanfare');
        setTimeout(() => onComplete({ ranking }), 1600);
      } else {
        centerMsg.textContent = `💥 ${currentActor.name} が落として脱落！（残り ${survivors.length}人）`;
        centerMsg.style.color = '#f87171';
        centerMsg.classList.remove('hidden');
        setTimeout(() => {
          clearTowerBlocks();
          advanceBattleTurn();
        }, 1600);
      }
      return;
    }

    phase = 'ended';
    cancelAnimationFrame(rafId);
    AssetManager.playSE('minus');
    centerMsg.textContent = '💥 落下！0円…';
    centerMsg.style.color = '#f87171';
    centerMsg.classList.remove('hidden');
    setTimeout(() => {
      onComplete({ success: false, reward: 0, score: stableCount, message: 'サッシが軽トラから落ちてしまった！' });
    }, 1500);
  }

  function finishSoloWin(prize) {
    phase = 'ended';
    cancelAnimationFrame(rafId);
    AssetManager.playSE('fanfare');
    centerMsg.textContent = `🎉 クリア！+${prize.toLocaleString()}円！！`;
    centerMsg.style.color = '#34d399';
    centerMsg.classList.remove('hidden');
    setTimeout(() => {
      onComplete({
        success: true,
        reward: prize,
        score: stableCount,
        message: `${stableCount}個のサッシを見事キープして ${prize.toLocaleString()}円 獲得！`
      });
    }, 1500);
  }

  function loop() {
    const now = Date.now();
    Engine.update(engine, 1000 / 60);

    if (phase === 'aiming' || phase === 'interval' || phase === 'keeping') {
      for (const b of placedBlocks) {
        if (b.position.y > H + 30) {
          handleFallOut();
          if (phase === 'ended') return;
          break;
        }
      }
    }

    const highestY = getHighestY();
    const targetCamY = Math.max(0, 200 - highestY);
    cameraY += (targetCamY - cameraY) * 0.08;

    if (phase === 'aiming') {
      const speed = 2.1 + droppedCount * 0.11;
      ghostX += ghostDir * speed;
      if (ghostX > W / 2 + 165) { ghostX = W / 2 + 165; ghostDir = -1; }
      if (ghostX < W / 2 - 185) { ghostX = W / 2 - 185; ghostDir = 1; }

      const elapsed = (now - turnStartMs) / 1000;
      const rem = Math.max(0, 10 - elapsed);
      timerEl.textContent = `${rem.toFixed(1)}秒`;

      if (currentActor.isCpu && elapsed > 0.7 && cpuTargetX !== null && Math.abs(ghostX - cpuTargetX) < 12) {
        dropBlock();
      } else if (rem <= 0) {
        dropBlock();
      }
    } else if (phase === 'keeping') {
      const remKeep = Math.max(0, (keepEndMs - now) / 1000);
      timerEl.textContent = `あと ${remKeep.toFixed(1)}秒`;
      centerMsg.textContent = `⏳ 落ちるな！あと ${Math.ceil(remKeep)} 秒！`;
      if (remKeep <= 0) {
        finishSoloWin(calcReward(stableCount));
        return;
      }
    } else if (phase === 'handoff') {
      timerEl.textContent = '待機中';
    } else {
      timerEl.textContent = '交代中…';
    }

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(0, cameraY);

    if (baseTruckImg) {
      ctx.drawImage(baseTruckImg, baseDrawRect.x, baseDrawRect.y, baseDrawRect.w, baseDrawRect.h);
    } else {
      ctx.save();
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.fillRect(W / 2 - 184, BASE_TOP_Y + 6, 315, 56);
      ctx.strokeRect(W / 2 - 184, BASE_TOP_Y + 6, 315, 56);
      ctx.fillRect(W / 2 - 184, BASE_TOP_Y - 16, 18, 22);
      ctx.strokeRect(W / 2 - 184, BASE_TOP_Y - 16, 18, 22);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(W / 2 + 107, BASE_TOP_Y - 37, 86, 99);
      ctx.strokeRect(W / 2 + 107, BASE_TOP_Y - 37, 86, 99);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(W / 2 + 132, BASE_TOP_Y - 26, 48, 34);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(W / 2 - 125, BASE_TOP_Y + 68, 20, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W / 2 + 145, BASE_TOP_Y + 68, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🪟 サッシ屋 マドリエ 🚚', W / 2 - 35, BASE_TOP_Y + 40);
      ctx.restore();
    }

    if (phase === 'aiming' && currentItem) {
      const { bw, bh } = getItemDims(currentItem);
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.32)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(ghostX, ghostY);
      ctx.lineTo(ghostX, H - 30);
      ctx.stroke();
      ctx.restore();
      drawItemAt(ghostX, ghostY, ghostAngle, currentItem, bw, bh, -bw / 2, -bh / 2, 0.9);
    }

    placedBlocks.forEach(b => {
      drawItemAt(b.position.x, b.position.y, b.angle, b._itemInfo, b._bw, b._bh, b._offX, b._offY, 1.0);
    });

    ctx.restore();
    rafId = requestAnimationFrame(loop);
  }

  function drawItemAt(x, y, angle, item, bw, bh, offX, offY, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (item.imgCanvas) {
      ctx.drawImage(item.imgCanvas, offX, offY, bw, bh);
    } else {
      ctx.fillStyle = item.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.color === '#facc15' ? '#0f172a' : '#ffffff';
      ctx.font = `bold ${Math.min(bw, bh) * 0.45}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, 0, -5);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(item.name, 0, bh * 0.28);
    }
    ctx.restore();
  }
};