/**
 * mg_monomane_solo.js
 * 個人戦用ミニゲーム：1人無茶振りモノマネ（ジャンル4択選択・5秒演技・100点採点）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.monomane_solo = function(container, context, onComplete) {
  const player = context.player || { name: 'プレイヤー' };
  const hayatoBig = (typeof AssetManager !== 'undefined' && AssetManager.getCharHTML)
    ? AssetManager.getCharHTML('hayato', '🤖', 76) : '🤖';

    const TOPICS_POOL = {
    animal: ['ゾウの鳴き声', 'ニワトリの「コケコッコー」', 'アルちゃん風の「キャンキャン！」', 'セミの鳴き声（ミーンミン）', 'ライオンの「ガオーッ！」', 'ネコの甘える「ニャ〜ン」', 'カエルの大合唱', 'カラスの「カーカー」'],
    vehicle: ['パトカーのサイレン', '救急車の「ピーポーピーポー」', '踏切の音（カンカンカン）', '電車のガタンゴトン＆アナウンス', 'マイキーのバブ風エンジン音', 'F1カーが走り抜ける音'],
    living: ['沸騰するヤカン（ピーッ！）', '掃除機の吸い込み音', '目覚まし時計の「ジリリリ！」', '電子レンジの「チ〜ン！」', 'ドアがギギギ…と開く音', 'フライパンでジュ〜ッと焼く音'],
    character: ['ドラえもん風の「ぼくドラえもん」', 'マイキー風の「日和ってるやついる？」', '猪木風の「元気ですかー！」', '赤ちゃんが大泣きするマネ', '怪獣ゴジラの咆哮', 'お化け屋敷の「うらめしや〜」', 'サッカー実況の「ゴーーール！！」']
  };

  const lastMono = localStorage.getItem('last_topic_mono_solo') || '';
  const pickNoRepeat = (arr) => {
    const filtered = arr.filter(x => x !== lastMono);
    const list = filtered.length > 0 ? filtered : arr;
    return list[Math.floor(Math.random() * list.length)];
  };

    const fourChoices = [
    pickNoRepeat(TOPICS_POOL.animal),
    pickNoRepeat(TOPICS_POOL.vehicle),
    pickNoRepeat(TOPICS_POOL.living),
    pickNoRepeat(TOPICS_POOL.character)
  ];

  let chosenTopic = fourChoices[0];
  let activeRec = null;
  let timerId = null;
  let stopping = false;

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;color:#fff;border:4px solid #ec4899;border-radius:18px;padding:12px 16px;width:100%;max-width:900px;max-height:96%;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
        <span style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fde047;">🎭 1人無茶振りモノマネ！（${player.name}）</span>
        <span id="mn-timer" style="background:#db2777;color:#fff;padding:4px 14px;border-radius:12px;font-weight:900;font-size:16px;">お題選択中</span>
      </div>

      <div style="background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:12px;text-align:center;">
        <div style="font-size:13px;font-weight:bold;color:#64748b;margin-bottom:6px;">
          得意なものを1つ選んでね！（80点以上で+10,000円 / 60点以上で+5,000円）
        </div>

        <div id="mn-topic-btns" style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:10px;">
          ${fourChoices.map((c, i) => `
            <button class="mn-opt-btn ${i === 0 ? 'selected' : ''}" data-topic="${c}" style="padding:10px;border-radius:10px;border:2.5px solid ${i === 0 ? '#ec4899' : '#cbd5e1'};background:${i === 0 ? '#fdf2f8' : '#fff'};font-weight:900;font-size:14px;cursor:pointer;">
              ${c}
            </button>
          `).join('')}
        </div>

               <div style="display:flex;align-items:center;gap:8px;max-width:400px;margin:4px auto 6px;">
          <span style="font-size:12px;font-weight:900;color:#475569;">🎤声:</span>
          <div style="flex:1;height:12px;background:#e2e8f0;border-radius:8px;overflow:hidden;">
            <div id="mn-mic-meter" style="width:0%;height:100%;background:linear-gradient(90deg,#10b981,#f59e0b,#ec4899);transition:width 0.04s;"></div>
          </div>
        </div>

        <div style="padding:8px 14px;background:#1e293b;color:#fff;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:14px;min-height:80px;">
          <span style="flex-shrink:0;">${hayatoBig}</span>
          <div id="mn-ai-msg" style="text-align:left;font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#fde047;">
            AIハヤト「好きなのを選んだら録音開始だ！恥を捨てて5秒間全力で演じろよ！」
          </div>
        </div>
      </div>


      <div id="mn-controls" style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
        <button id="mn-rec-btn" class="btn-primary btn-big">🎙️ 録音スタート！（5秒）</button>
        <button id="mn-stop-btn" class="btn-secondary btn-big hidden" style="border-color:#dc2626;color:#dc2626;">⏹️ やりきった！（判定へ）</button>
      </div>
    </div>
  `;

    const timerEl = document.getElementById('mn-timer');
  const meterEl = document.getElementById('mn-mic-meter');
  const aiMsg = document.getElementById('mn-ai-msg');
  const recBtn = document.getElementById('mn-rec-btn');
  const stopBtn = document.getElementById('mn-stop-btn');
  const controlsEl = document.getElementById('mn-controls');

  document.querySelectorAll('.mn-opt-btn').forEach(btn => {
    btn.onclick = () => {
      AssetManager.playSE('button');
      document.querySelectorAll('.mn-opt-btn').forEach(b => {
        b.style.borderColor = '#cbd5e1'; b.style.background = '#fff';
      });
      btn.style.borderColor = '#ec4899'; btn.style.background = '#fdf2f8';
      chosenTopic = btn.dataset.topic;
    };
  });

  recBtn.onclick = async () => {
    AssetManager.playSE('button');
    try { localStorage.setItem('last_topic_mono_solo', chosenTopic); } catch (e) {}
    if (typeof AIHelper === 'undefined' || !AIHelper.hasApiKey()) {
      showManualFallback('AIキー未設定のため手動採点モードです：');
      return;
    }
    try {
      recBtn.classList.add('hidden');
      document.querySelectorAll('.mn-opt-btn').forEach(b => { b.disabled = true; });
      aiMsg.textContent = '🎤 マイク準備中…';
      await AIHelper.prepareMic();
      activeRec = await AIHelper.startMicRecording({
        onLevel: (pct) => { if (meterEl) meterEl.style.width = `${pct}%`; }
      });

      stopping = false;
      stopBtn.classList.remove('hidden');
      aiMsg.textContent = `🔴 録音中！！「${chosenTopic}」になりきれ！！`;
      AssetManager.playSE('step');

      const startMs = Date.now();
      timerId = setInterval(() => {
        const rem = Math.max(0, 5000 - (Date.now() - startMs));
        timerEl.textContent = `録音中 ${(rem / 1000).toFixed(1)}秒`;
        if (rem <= 0) finishRecording();
      }, 50);
    } catch (e) {
      showManualFallback(`マイク不可（${e.message}）：手動で採点してください！`);
    }
  };

  stopBtn.onclick = () => { AssetManager.playSE('button'); finishRecording(); };

    async function finishRecording() {
    if (stopping) return;
    stopping = true;
    clearInterval(timerId);
    stopBtn.classList.add('hidden');
    if (meterEl) meterEl.style.width = '0%';
    timerEl.textContent = 'AI採点中…';

    aiMsg.textContent = '🤖 AIハヤトがあなたのモノマネを辛口採点中…';

    try {
      const audioObj = await activeRec.stop();
      const res = await AIHelper.judgeMonomaneSolo(audioObj, chosenTopic);
      const score = res.score;
      const reward = score >= 80 ? 10000 : score >= 60 ? 5000 : 0;
      const success = reward > 0;

      AssetManager.playSE(success ? 'fanfare' : 'minus');
      timerEl.textContent = `${score}点！`;
      aiMsg.innerHTML = `
        <div>AIハヤトの採点：<b style="font-size:1.3em;color:${score>=80?'#34d399':score>=60?'#fde047':'#f87171'};">${score}点！</b></div>
        <div style="color:#fff;margin-top:2px;">💬「${res.comment}」</div>
        <div style="margin-top:4px;color:${success?'#34d399':'#f87171'};">${success ? `合格！（+${reward.toLocaleString()}円）` : '点数届かず…（0円）'}</div>
      `;

      controlsEl.innerHTML = `<button id="mn-done-btn" class="btn-primary btn-big">OK！</button>`;
      document.getElementById('mn-done-btn').onclick = () => {
        onComplete({
          success, reward, score,
          message: `「${chosenTopic}」で ${score}点獲得！（${res.comment}）`
        });
      };
    } catch (e) {
      showManualFallback(`通信エラー（${e.message}）：手動で採点してください！`);
    }
  }

  function showManualFallback(msg) {
    aiMsg.textContent = msg;
    timerEl.textContent = '手動採点';
    controlsEl.innerHTML = `
      <button id="mn-m-80" class="btn-primary" style="background:linear-gradient(135deg,#10b981,#059669);">🥇 80点以上 (+10,000円)</button>
      <button id="mn-m-60" class="btn-primary" style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);">🥈 60〜79点 (+5,000円)</button>
      <button id="mn-m-0" class="btn-secondary" style="border-color:#ef4444;color:#dc2626;">💦 59点以下 (0円)</button>
    `;
    document.getElementById('mn-m-80').onclick = () => onComplete({ success: true, reward: 10000, score: 85, message: `「${chosenTopic}」高得点クリア！` });
    document.getElementById('mn-m-60').onclick = () => onComplete({ success: true, reward: 5000, score: 65, message: `「${chosenTopic}」まずまずクリア！` });
    document.getElementById('mn-m-0').onclick = () => onComplete({ success: false, reward: 0, score: 40, message: `「${chosenTopic}」不合格…` });
  }
};