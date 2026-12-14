/**
 * N-LEAGUE 30秒スコア入力画面（Phase 2 対応版：2-1 詳細スタッツ任意入力 ＋ 2-4 牌譜URL検証）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.score = {
  DRAFT_KEY: 'nl_score_draft_v2',
  QUEUE_KEY: 'nl_score_queue_v2',
  _presetEventId: '',
  _lastSubmittedMeta: null,

  openWithSchedule(eventId) {
    this._presetEventId = String(eventId || '').trim();
    if (NL.ui && typeof NL.ui.switchTab === 'function') {
      NL.ui.switchTab('score');
    } else {
      this.render();
    }
  },

  /* ==================== 下書き・送信キュー管理 ==================== */
  loadDraft() {
    try {
      const raw = localStorage.getItem(this.DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  saveDraft() {
    if (!document.getElementById('score-entry-form')) return;
    try {
      const seats = [];
      for (let i = 0; i < 4; i++) {
        seats.push({
          playerId: document.getElementById(`sc-p-${i}`)?.value || '',
          score: document.getElementById(`sc-s-${i}`)?.value ?? '25000',
          agari: document.getElementById(`sc-agari-${i}`)?.value ?? '',
          houju: document.getElementById(`sc-houju-${i}`)?.value ?? ''
        });
      }
      const draft = {
        mode: document.getElementById('sc-mode')?.value || 'league',
        venue: document.getElementById('sc-venue')?.value || 'リアル（雀荘）',
        eventId: document.getElementById('sc-event-select')?.value || '',
        date: document.getElementById('sc-date')?.value || '',
        round: document.getElementById('sc-round')?.value || '',
        totalHands: document.getElementById('sc-total-hands')?.value ?? '',
        comment: document.getElementById('sc-comment')?.value || '',
        paifuUrl: document.getElementById('sc-paifu')?.value || '',
        seats,
        savedAt: Date.now()
      };
      localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    } catch (_) {}
  },

  clearDraft() {
    try { localStorage.removeItem(this.DRAFT_KEY); } catch (_) {}
  },

  loadQueue() {
    try {
      const raw = localStorage.getItem(this.QUEUE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  },

  saveQueue(list) {
    try {
      localStorage.setItem(this.QUEUE_KEY, JSON.stringify(list || []));
    } catch (_) {}
  },

  enqueuePayload(payload) {
    const q = this.loadQueue();
    q.push({
      id: 'q_' + Date.now(),
      queuedAt: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
      payload
    });
    this.saveQueue(q);
  },

  async flushQueue() {
    const q = this.loadQueue();
    if (q.length === 0) return;

    const remaining = [];
    let sentCount = 0;
    for (let i = 0; i < q.length; i++) {
      try {
        const saved = await NL.api.post('addMatch', q[i].payload, `未送信データを再送中 (${i + 1}/${q.length})...`);
        NL.state.matches.push(saved);
        sentCount++;
      } catch (err) {
        remaining.push(q[i]);
        NL.api.toast(`再送信に失敗しました: ${err.message}`, 'error');
        break;
      }
    }

    this.saveQueue(remaining);
    if (sentCount > 0) {
      NL.main.renderAll();
      NL.api.toast(`未送信の対局 ${sentCount}件を登録しました！`);
    } else {
      this.render();
    }
  },

  /* ==================== よく打つ順ソート ==================== */
  getSortedPlayersForSelect() {
    const meId = NL.state.me ? NL.state.me.playerId : '';
    const freqMap = {};
    (NL.state.matches || []).forEach(m => {
      const ids = (m.results || []).map(r => r.playerId);
      const hasMe = meId && ids.includes(meId);
      ids.forEach(pid => {
        if (!pid) return;
        freqMap[pid] = (freqMap[pid] || 0) + (hasMe ? 3 : 1);
      });
    });

    return [...(NL.state.players || [])].sort((a, b) => {
      if (meId && a.playerId === meId) return -1;
      if (meId && b.playerId === meId) return 1;
      const fa = freqMap[a.playerId] || 0;
      const fb = freqMap[b.playerId] || 0;
      if (fb !== fa) return fb - fa;
      return 0;
    });
  },

  /* ==================== 画面描画 ==================== */
  render() {
    const el = document.getElementById('tab-score');
    if (!el) return;
    const esc = NL.state.esc;

    const todayStr = NL.state.todayYYYYMMDD();
    const seats = ['東家', '南家', '西家', '北家'];
    const orderedPlayers = this.getSortedPlayersForSelect();
    const queue = this.loadQueue();

    const playerOpts = [
      '<option value="">-- 選手を選択 --</option>',
      ...orderedPlayers.map(p => {
        const t = NL.state.getTeam(p.teamId);
        return `<option value="${esc(p.playerId)}">${esc(p.name)} [${esc(t ? t.shortName : '-')}]</option>`;
      })
    ].join('');

    const hasLastMatch = Boolean(this._lastSubmittedMeta || (NL.state.matches && NL.state.matches.length > 0));

    el.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-xl font-black text-white">⚡ 30秒スコア入力</h2>
            <p class="text-xs text-slate-400 mt-0.5">25,000点持ち / 30,000点返し / ウマ10-30（オカ+20）自動計算</p>
          </div>
          ${hasLastMatch ? `
            <button type="button" onclick="NL.views.score.applySamePlayersNextGame()"
              class="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-black transition">
              🔁 同じ面子で次局
            </button>
          ` : ''}
        </div>

        ${queue.length > 0 ? `
          <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs text-amber-200">
              <strong>📡 未送信の対局データが ${queue.length}件 残っています</strong>
              <span class="block text-[11px] text-amber-300/80">通信回復後にボタンを押すとスプレッドシートへ送信されます。</span>
            </div>
            <button type="button" onclick="NL.views.score.flushQueue()"
              class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow">
              今すぐ再送信
            </button>
          </div>
        ` : ''}

        <form id="score-entry-form" novalidate onsubmit="NL.views.score.submit(event)" class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">対局区分</label>
              <select id="sc-mode" onchange="NL.views.score.populateEventSelect(); NL.views.score.saveDraft();"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="league">リーグ公式戦</option>
                <option value="casual">交流戦（自由）</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">対局環境</label>
              <select id="sc-venue" onchange="NL.views.score.saveDraft()"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="リアル（雀荘）">リアル（雀荘）</option>
                <option value="ネット（雀魂）">ネット（雀魂）</option>
                <option value="ネット（その他）">ネット（その他）</option>
              </select>
            </div>
          </div>

          <!-- Googleカレンダー連動スケジュール選択 -->
          <div class="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <label class="text-xs font-black text-cyan-300">📅 スケジュール連動</label>
              <span id="sc-event-badge" class="text-[10px] text-slate-400"></span>
            </div>
            <select id="sc-event-select" onchange="NL.views.score.onEventChange(); NL.views.score.saveDraft();"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"></select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">開催日 *</label>
              <input id="sc-date" type="date" value="${esc(todayStr)}" onchange="NL.views.score.onManualMetaChange(); NL.views.score.saveDraft();"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-slate-400 mb-1">節・タイトル *</label>
              <input id="sc-round" type="text" maxlength="100" placeholder="第1節 / フリー交流戦" oninput="NL.views.score.onManualMetaChange(); NL.views.score.saveDraft();"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <!-- 4名分の選手・素点入力 -->
          <div class="space-y-2.5 pt-2 border-t border-slate-800">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-300">選手と素点（東家〜北家）</span>
              <div class="flex items-center gap-2">
                <button type="button" onclick="NL.views.score.autoFillFourthScore()"
                  class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 transition">
                  🧮 4人目を自動補完
                </button>
                <span id="sc-sum-badge" class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">合計: 100,000 OK</span>
              </div>
            </div>
            ${seats.map((seat, idx) => `
              <div class="grid grid-cols-12 gap-2 items-center bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span class="col-span-2 sm:col-span-1 text-xs font-black text-cyan-400 text-center">${seat}</span>
                <select id="sc-p-${idx}" onchange="NL.views.score.onPlayerSelectChange()"
                  class="col-span-6 sm:col-span-6 bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white">${playerOpts}</select>
                <input id="sc-s-${idx}" type="number" step="100" value="25000" data-edited="0"
                  oninput="NL.views.score.onScoreInput(${idx})"
                  class="col-span-4 sm:col-span-3 bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-right font-mono text-xs sm:text-sm text-white" />
                <div id="sc-pt-${idx}" class="col-span-12 sm:col-span-2 text-right font-mono text-xs font-bold text-slate-300">0.0pt</div>
              </div>
            `).join('')}
          </div>

          <!-- 2-1: 任意の詳細スタッツ（局数＋和了・放銃） -->
          <details id="sc-detail-box" class="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <summary class="cursor-pointer text-xs font-black text-cyan-300 select-none flex items-center justify-between">
              <span>📊 詳細スタッツを記録する（任意：局数・和了・放銃）</span>
              <span class="text-[10px] font-normal text-slate-400">タップで開閉</span>
            </summary>
            <div class="mt-3 pt-3 border-t border-slate-800 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="text-xs font-bold text-slate-300">半荘の総局数（例：8〜14局）</label>
                <div class="flex items-center gap-1.5">
                  <input id="sc-total-hands" type="number" min="1" max="30" placeholder="例: 10"
                    oninput="NL.views.score.saveDraft()"
                    class="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-right font-mono text-xs text-white" />
                  <span class="text-xs text-slate-400">局</span>
                </div>
              </div>

              <div class="space-y-1.5">
                <div class="grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-400 px-1">
                  <span class="col-span-6">座席・選手</span>
                  <span class="col-span-3 text-center text-emerald-300">和了回数</span>
                  <span class="col-span-3 text-center text-rose-300">放銃回数</span>
                </div>
                ${seats.map((seat, idx) => `
                  <div class="grid grid-cols-12 gap-2 items-center bg-slate-950/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80">
                    <div class="col-span-6 flex items-center gap-1.5 min-w-0">
                      <span class="text-[10px] font-black text-cyan-400 shrink-0">${seat}</span>
                      <span id="sc-stat-name-${idx}" class="text-xs text-slate-200 truncate">-</span>
                    </div>
                    <div class="col-span-3">
                      <input id="sc-agari-${idx}" type="number" min="0" max="30" placeholder="未入力"
                        oninput="NL.views.score.saveDraft()"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-right font-mono text-xs text-white" />
                    </div>
                    <div class="col-span-3">
                      <input id="sc-houju-${idx}" type="number" min="0" max="30" placeholder="未入力"
                        oninput="NL.views.score.saveDraft()"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-right font-mono text-xs text-white" />
                    </div>
                  </div>
                `).join('')}
              </div>
              <p class="text-[10px] text-slate-400 leading-relaxed">
                ※空欄の項目は「未記録」として和了率・放銃率の母数から除外されます（0回だった場合は <strong class="text-slate-200">0</strong> を入力してください）。
              </p>
            </div>
          </details>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">一言ハイライト（任意）</label>
              <input id="sc-comment" type="text" maxlength="500" placeholder="オーラスの跳満ツモで大逆転！" oninput="NL.views.score.saveDraft()"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-xs font-bold text-slate-400">牌譜URL（任意）</label>
                <span id="sc-paifu-hint" class="text-[10px] font-bold"></span>
              </div>
              <input id="sc-paifu" type="url" placeholder="https://game.mahjongsoul.com/?paifu=..."
                oninput="NL.views.score.updatePaifuHint(); NL.views.score.saveDraft();"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5 pt-2">
            <button type="submit"
              class="flex-1 min-w-[160px] py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-sm shadow-lg transition">
              ✅ スコアを登録する
            </button>
            <button id="sc-copy-btn" type="button" onclick="NL.views.score.copyChatReport()"
              class="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition disabled:opacity-40 disabled:cursor-not-allowed">
              📋 オプチャ用速報コピー
            </button>
          </div>
        </form>
      </div>
    `;

    // 1) カレンダーからの直行プリセットがある場合
    if (this._presetEventId) {
      const ev = (NL.state.events || []).find(e => e.eventId === this._presetEventId);
      this._presetEventId = '';
      this.assignDefaultPlayers(orderedPlayers);
      if (ev) {
        const modeEl = document.getElementById('sc-mode');
        if (modeEl && (ev.mode === 'league' || ev.mode === 'casual')) {
          modeEl.value = ev.mode;
        }
        this.populateEventSelect(ev.eventId);
        if (ev.location) {
          const venueEl = document.getElementById('sc-venue');
          if (venueEl) {
            if (/雀魂/.test(ev.location)) venueEl.value = 'ネット（雀魂）';
            else if (/ネット|Discord|discord/i.test(ev.location)) venueEl.value = 'ネット（その他）';
            else venueEl.value = 'リアル（雀荘）';
          }
        }
      } else {
        this.populateEventSelect();
      }
      this.syncPlayerOptionLocks();
      this.updatePreview();
      this.updatePaifuHint();
      this.saveDraft();
      return;
    }

    // 2) 下書きが保存されている場合は復元
    const draft = this.loadDraft();
    if (draft) {
      this.restoreFromDraft(draft, orderedPlayers);
      return;
    }

    // 3) 初期状態セットアップ
    this.assignDefaultPlayers(orderedPlayers);
    this.populateEventSelect();
    this.syncPlayerOptionLocks();
    this.updatePreview();
    this.updatePaifuHint();
  },

  assignDefaultPlayers(orderedPlayers) {
    for (let i = 0; i < 4; i++) {
      const sel = document.getElementById(`sc-p-${i}`);
      if (sel) {
        sel.value = orderedPlayers[i] ? orderedPlayers[i].playerId : '';
      }
    }
  },

  restoreFromDraft(draft, orderedPlayers) {
    const modeEl = document.getElementById('sc-mode');
    const venueEl = document.getElementById('sc-venue');
    if (modeEl && draft.mode) modeEl.value = draft.mode;
    if (venueEl && draft.venue) venueEl.value = draft.venue;

    this.populateEventSelect(draft.eventId || '');

    const dateEl = document.getElementById('sc-date');
    const roundEl = document.getElementById('sc-round');
    const handsEl = document.getElementById('sc-total-hands');
    const commentEl = document.getElementById('sc-comment');
    const paifuEl = document.getElementById('sc-paifu');

    if (dateEl && draft.date) dateEl.value = draft.date;
    if (roundEl && draft.round !== undefined) roundEl.value = draft.round;
    if (handsEl && draft.totalHands !== undefined) handsEl.value = draft.totalHands;
    if (commentEl && draft.comment !== undefined) commentEl.value = draft.comment;
    if (paifuEl && draft.paifuUrl !== undefined) paifuEl.value = draft.paifuUrl;

    let hasDetailDraft = Boolean(draft.totalHands);

    if (Array.isArray(draft.seats) && draft.seats.length === 4) {
      for (let i = 0; i < 4; i++) {
        const sel = document.getElementById(`sc-p-${i}`);
        const inp = document.getElementById(`sc-s-${i}`);
        const agInp = document.getElementById(`sc-agari-${i}`);
        const hjInp = document.getElementById(`sc-houju-${i}`);
        if (sel) sel.value = draft.seats[i].playerId || '';
        if (inp) {
          inp.value = draft.seats[i].score ?? '25000';
          inp.dataset.edited = String(inp.value) !== '25000' ? '1' : '0';
        }
        if (agInp && draft.seats[i].agari !== undefined) {
          agInp.value = draft.seats[i].agari;
          if (draft.seats[i].agari !== '') hasDetailDraft = true;
        }
        if (hjInp && draft.seats[i].houju !== undefined) {
          hjInp.value = draft.seats[i].houju;
          if (draft.seats[i].houju !== '') hasDetailDraft = true;
        }
      }
    } else {
      this.assignDefaultPlayers(orderedPlayers);
    }

    const detailBox = document.getElementById('sc-detail-box');
    if (detailBox && hasDetailDraft) detailBox.open = true;

    this.syncPlayerOptionLocks();
    this.updatePreview();
    this.updatePaifuHint();
  },

  updatePaifuHint() {
    const inp = document.getElementById('sc-paifu');
    const hint = document.getElementById('sc-paifu-hint');
    if (!inp || !hint) return;
    const info = NL.state.parsePaifuInfo(inp.value);
    if (info.empty) {
      hint.textContent = '';
      hint.className = 'text-[10px] font-bold';
    } else if (info.valid) {
      hint.textContent = `✅ ${info.label} OK`;
      hint.className = 'text-[10px] font-bold text-emerald-400';
    } else {
      hint.textContent = '⚠️ URL形式確認';
      hint.className = 'text-[10px] font-bold text-rose-400';
    }
  },

  onPlayerSelectChange() {
    this.syncPlayerOptionLocks();
    this.updatePreview();
    this.saveDraft();
  },

  syncPlayerOptionLocks() {
    const selectedBySeat = [];
    for (let i = 0; i < 4; i++) {
      const pid = document.getElementById(`sc-p-${i}`)?.value || '';
      selectedBySeat[i] = pid;
      const p = NL.state.getPlayer(pid);
      const statNameEl = document.getElementById(`sc-stat-name-${i}`);
      if (statNameEl) statNameEl.textContent = p ? p.name : '-';
    }

    for (let i = 0; i < 4; i++) {
      const sel = document.getElementById(`sc-p-${i}`);
      if (!sel) continue;
      Array.from(sel.options).forEach(opt => {
        if (!opt.value) return;
        const usedElsewhere = selectedBySeat.some((val, idx) => idx !== i && val === opt.value);
        opt.disabled = usedElsewhere;
        const baseText = opt.textContent.replace(/ \(選択済\)$/, '');
        opt.textContent = usedElsewhere ? `${baseText} (選択済)` : baseText;
      });
    }
  },

  onScoreInput(idx) {
    const inp = document.getElementById(`sc-s-${idx}`);
    if (inp) inp.dataset.edited = '1';

    const unedited = [];
    let editedSum = 0;
    for (let i = 0; i < 4; i++) {
      const el = document.getElementById(`sc-s-${i}`);
      if (!el) continue;
      if (el.dataset.edited === '1') {
        const v = Number(el.value);
        editedSum += Number.isFinite(v) ? v : 0;
      } else {
        unedited.push(el);
      }
    }
    if (unedited.length === 1) {
      unedited[0].value = 100000 - editedSum;
    }

    this.updatePreview();
    this.saveDraft();
  },

  autoFillFourthScore() {
    let targetIdx = 3;
    for (let i = 0; i < 4; i++) {
      const el = document.getElementById(`sc-s-${i}`);
      if (el && el.dataset.edited !== '1') {
        targetIdx = i;
        break;
      }
    }

    let otherSum = 0;
    for (let i = 0; i < 4; i++) {
      if (i === targetIdx) continue;
      const v = Number(document.getElementById(`sc-s-${i}`)?.value || 0);
      otherSum += Number.isFinite(v) ? v : 0;
    }

    const targetEl = document.getElementById(`sc-s-${targetIdx}`);
    if (targetEl) {
      targetEl.value = 100000 - otherSum;
      targetEl.dataset.edited = '1';
    }
    this.updatePreview();
    this.saveDraft();
    NL.api.toast(`残り点数（${(100000 - otherSum).toLocaleString()}点）を自動補完しました`);
  },

  applySamePlayersNextGame() {
    const src = this._lastSubmittedMeta ||
      (NL.state.matches && NL.state.matches.length > 0 ? NL.state.matches[NL.state.matches.length - 1] : null);
    if (!src) {
      NL.api.toast('引き継げる直前対局がありません。', 'error');
      return;
    }

    const modeEl = document.getElementById('sc-mode');
    const venueEl = document.getElementById('sc-venue');
    const dateEl = document.getElementById('sc-date');
    const roundEl = document.getElementById('sc-round');
    const handsEl = document.getElementById('sc-total-hands');
    const commentEl = document.getElementById('sc-comment');
    const paifuEl = document.getElementById('sc-paifu');

    if (modeEl && src.mode) modeEl.value = src.mode;
    if (venueEl && src.venue) venueEl.value = src.venue;
    this.populateEventSelect(src.eventId || '');
    if (dateEl && src.date) dateEl.value = NL.state.toYYYYMMDD(src.date) || NL.state.todayYYYYMMDD();
    if (roundEl && src.round) roundEl.value = src.round;
    if (handsEl) handsEl.value = '';
    if (commentEl) commentEl.value = '';
    if (paifuEl) paifuEl.value = '';

    const results = Array.isArray(src.results) ? src.results : [];
    for (let i = 0; i < 4; i++) {
      const sel = document.getElementById(`sc-p-${i}`);
      const inp = document.getElementById(`sc-s-${i}`);
      const agInp = document.getElementById(`sc-agari-${i}`);
      const hjInp = document.getElementById(`sc-houju-${i}`);
      if (sel) sel.value = results[i] ? results[i].playerId : '';
      if (inp) {
        inp.value = '25000';
        inp.dataset.edited = '0';
      }
      if (agInp) agInp.value = '';
      if (hjInp) hjInp.value = '';
    }

    this.syncPlayerOptionLocks();
    this.updatePreview();
    this.updatePaifuHint();
    this.saveDraft();
    NL.api.toast('同じ面子・タイトルで次の対局をセットしました！');
  },

  populateEventSelect(forcedEventId) {
    const mode = document.getElementById('sc-mode')?.value || 'league';
    const sel = document.getElementById('sc-event-select');
    const badge = document.getElementById('sc-event-badge');
    if (!sel) return;

    const esc = NL.state.esc;
    const filtered = NL.state.getSchedulableEvents(mode);
    const nearest = NL.state.findNearestEvent(mode);

    const options = filtered.map(ev => {
      const mark = (nearest && ev.eventId === nearest.eventId) ? '★ ' : '';
      const modeTag = ev.mode === 'other' ? '[予定] ' : '';
      return `<option value="${esc(ev.eventId)}">${mark}${modeTag}${esc(ev.dateMMDD)}(${esc(ev.weekday)}) ${esc(ev.cleanTitle)}</option>`;
    });
    options.push('<option value="">＋ スケジュール外（日付・タイトルを手入力）</option>');
    sel.innerHTML = options.join('');

    if (forcedEventId !== undefined) {
      sel.value = filtered.some(e => e.eventId === forcedEventId) ? forcedEventId : '';
    } else if (nearest) {
      sel.value = nearest.eventId;
      if (badge) badge.textContent = '直近予定を自動セット中';
    } else {
      sel.value = '';
      if (badge) badge.textContent = '該当スケジュールなし';
    }
    this.onEventChange();
  },

  onEventChange() {
    const eventId = document.getElementById('sc-event-select')?.value || '';
    const dateInput = document.getElementById('sc-date');
    const roundInput = document.getElementById('sc-round');
    const badge = document.getElementById('sc-event-badge');
    if (!dateInput || !roundInput) return;

    const ev = NL.state.events.find(e => e.eventId === eventId);
    if (ev) {
      const ymd = NL.state.toYYYYMMDD(ev.fullDate || ev.date || ev.dateMMDD, ev.startMs) || NL.state.todayYYYYMMDD();
      dateInput.value = ymd;
      roundInput.value = ev.cleanTitle || '';
      if (badge) badge.textContent = 'カレンダー予定と連動中';
    } else {
      if (!dateInput.value) dateInput.value = NL.state.todayYYYYMMDD();
      if (!roundInput.value.trim()) {
        const mode = document.getElementById('sc-mode')?.value || 'league';
        roundInput.value = mode === 'casual' ? '交流戦' : '';
      }
      if (badge) badge.textContent = '手入力モード';
    }
  },

  onManualMetaChange() {
    const sel = document.getElementById('sc-event-select');
    const badge = document.getElementById('sc-event-badge');
    if (sel && sel.value !== '') {
      sel.value = '';
      if (badge) badge.textContent = '手入力（スケジュール連動解除）';
    }
  },

  collectEntries() {
    const entries = [];
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const pid = document.getElementById(`sc-p-${i}`)?.value || '';
      const rawScore = document.getElementById(`sc-s-${i}`)?.value;
      const score = rawScore === '' ? NaN : Number(rawScore);
      const rawAgari = document.getElementById(`sc-agari-${i}`)?.value ?? '';
      const rawHouju = document.getElementById(`sc-houju-${i}`)?.value ?? '';
      const p = NL.state.getPlayer(pid);
      sum += Number.isFinite(score) ? score : 0;
      entries.push({
        playerId: pid,
        teamId: p ? p.teamId : '',
        score,
        agari: rawAgari === '' ? null : Number(rawAgari),
        houju: rawHouju === '' ? null : Number(rawHouju)
      });
    }
    return { entries, sum };
  },

  updatePreview() {
    const { entries, sum } = this.collectEntries();
    const badge = document.getElementById('sc-sum-badge');
    if (badge) {
      if (sum === 100000) {
        badge.className = 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300';
        badge.textContent = '合計: 100,000 OK';
      } else {
        const diff = sum - 100000;
        badge.className = 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300';
        badge.textContent = `合計: ${sum.toLocaleString()} (${diff > 0 ? '+' : ''}${diff.toLocaleString()})`;
      }
    }

    const safeEntries = entries.map(e => ({
      ...e,
      score: Number.isFinite(e.score) ? e.score : 0
    }));
    const calc = NL.state.calculateMatchPoints(safeEntries);
    calc.forEach(c => {
      const ptEl = document.getElementById(`sc-pt-${c.origIdx}`);
      if (ptEl) {
        ptEl.textContent = `${c.rank}着 ${NL.state.formatPt(c.pt)}`;
        ptEl.className = `col-span-12 sm:col-span-2 text-right font-mono text-xs font-bold ${c.pt >= 0 ? 'text-cyan-400' : 'text-rose-400'}`;
      }
    });

    const copyBtn = document.getElementById('sc-copy-btn');
    if (copyBtn) {
      const ids = entries.map(e => e.playerId).filter(Boolean);
      const scoresValid = entries.every(e => Number.isFinite(e.score) && Number.isInteger(e.score) && e.score % 100 === 0);
      const isReady = (sum === 100000) && (ids.length === 4) && (new Set(ids).size === 4) && scoresValid;
      copyBtn.disabled = !isReady;
    }
  },

  isDuplicateMatch(dateStr, mode, results) {
    const sig = results
      .map(r => `${r.playerId}:${Number(r.score)}`)
      .sort()
      .join('|');

    return (NL.state.matches || []).some(m => {
      const mDate = NL.state.toYYYYMMDD(m.date) || String(m.date || '').trim();
      if (mDate !== dateStr) return false;
      if (String(m.mode || 'league') !== mode) return false;
      const mSig = (m.results || [])
        .map(r => `${r.playerId}:${Number(r.score)}`)
        .sort()
        .join('|');
      return mSig === sig;
    });
  },

  async submit(e) {
    e.preventDefault();

    const rawDate = document.getElementById('sc-date').value.trim();
    const validDate = NL.state.toYYYYMMDD(rawDate);
    if (!validDate) {
      NL.api.toast('開催日は正しい日付（YYYY-MM-DD）を選択・入力してください。', 'error');
      return;
    }

    const round = document.getElementById('sc-round').value.trim();
    if (!round) {
      NL.api.toast('節・タイトルを入力してください（空白のみは登録できません）。', 'error');
      return;
    }

    const paifuUrl = document.getElementById('sc-paifu').value.trim();
    const paifuInfo = NL.state.parsePaifuInfo(paifuUrl);
    if (!paifuInfo.valid) {
      NL.api.toast(paifuInfo.label, 'error');
      return;
    }

    const { entries, sum } = this.collectEntries();
    const seen = new Set();
    for (let i = 0; i < entries.length; i++) {
      const r = entries[i];
      if (!r.playerId) {
        NL.api.toast('4名全員の選手を選択してください。', 'error');
        return;
      }
      if (seen.has(r.playerId)) {
        NL.api.toast('同じ選手が重複して選択されています。', 'error');
        return;
      }
      seen.add(r.playerId);

      if (!Number.isFinite(r.score) || !Number.isInteger(r.score)) {
        NL.api.toast('素点は整数で入力してください。', 'error');
        return;
      }
      if (r.score % 100 !== 0) {
        NL.api.toast(`素点は100点単位で入力してください（${r.score}点）。`, 'error');
        return;
      }
    }

    if (sum !== 100000) {
      NL.api.toast(`4名の素点合計を100,000点にしてください（現在: ${sum.toLocaleString()}点）。`, 'error');
      return;
    }

    // 2-1: 詳細スタッツ検証
    const rawHands = document.getElementById('sc-total-hands')?.value.trim() ?? '';
    const totalHands = rawHands === '' ? null : Number(rawHands);
    if (totalHands !== null && (!Number.isInteger(totalHands) || totalHands < 1 || totalHands > 30)) {
      NL.api.toast('総局数は 1〜30 の整数で入力してください。', 'error');
      return;
    }

    let agariSum = 0;
    let houjuSum = 0;
    let hasPlayerStat = false;
    for (const r of entries) {
      if (r.agari !== null) {
        hasPlayerStat = true;
        if (!Number.isInteger(r.agari) || r.agari < 0 || r.agari > 30) {
          NL.api.toast('和了回数は 0〜30 の整数で入力してください。', 'error');
          return;
        }
        agariSum += r.agari;
      }
      if (r.houju !== null) {
        hasPlayerStat = true;
        if (!Number.isInteger(r.houju) || r.houju < 0 || r.houju > 30) {
          NL.api.toast('放銃回数は 0〜30 の整数で入力してください。', 'error');
          return;
        }
        houjuSum += r.houju;
      }
    }
    if (hasPlayerStat && totalHands === null) {
      NL.api.toast('和了・放銃回数を入力する場合は、半荘の総局数も入力してください。', 'error');
      return;
    }
    if (totalHands !== null) {
      if (agariSum > totalHands) {
        NL.api.toast(`4名の和了数合計（${agariSum}回）が総局数（${totalHands}局）を超えています。`, 'error');
        return;
      }
      if (houjuSum > totalHands) {
        NL.api.toast(`4名の放銃数合計（${houjuSum}回）が総局数（${totalHands}局）を超えています。`, 'error');
        return;
      }
    }

    const mode = document.getElementById('sc-mode').value;
    const results = NL.state.calculateMatchPoints(entries).map(({ playerId, teamId, score, rank, pt, agari, houju }) => ({
      playerId,
      teamId,
      score,
      rank,
      pt,
      totalHands,
      agari,
      houju
    }));

    if (this.isDuplicateMatch(validDate, mode, results)) {
      if (!confirm('同じ開催日・同じ4選手・同じ素点構成の対局がすでに登録されています。\n二重登録ではありませんか？（このまま登録する場合はOKを押してください）')) {
        return;
      }
    }

    const payload = {
      eventId: document.getElementById('sc-event-select').value,
      date: validDate,
      mode: mode,
      round: round,
      venue: document.getElementById('sc-venue').value,
      totalHands: totalHands,
      comment: document.getElementById('sc-comment').value.trim(),
      paifuUrl: paifuUrl,
      results
    };

    try {
      const saved = await NL.api.post('addMatch', payload, 'スコアをスプレッドシートへ保存中...');
      NL.state.matches.push(saved);
      this._lastSubmittedMeta = payload;
      this.clearDraft();

      for (let i = 0; i < 4; i++) {
        const inp = document.getElementById(`sc-s-${i}`);
        const agInp = document.getElementById(`sc-agari-${i}`);
        const hjInp = document.getElementById(`sc-houju-${i}`);
        if (inp) {
          inp.value = '25000';
          inp.dataset.edited = '0';
        }
        if (agInp) agInp.value = '';
        if (hjInp) hjInp.value = '';
      }
      const handsEl = document.getElementById('sc-total-hands');
      if (handsEl) handsEl.value = '';
      document.getElementById('sc-comment').value = '';
      document.getElementById('sc-paifu').value = '';

      NL.main.renderAll();
      NL.api.toast('対局結果を登録しました！');
    } catch (err) {
      this.enqueuePayload(payload);
      this.clearDraft();
      this.render();
      NL.api.toast('通信エラーのため未送信キューに保存しました。上の「今すぐ再送信」から再送できます。', 'error');
    }
  },

  copyChatReport() {
    const { entries, sum } = this.collectEntries();
    const ids = entries.map(e => e.playerId).filter(Boolean);
    if (ids.length < 4 || new Set(ids).size < 4) {
      NL.api.toast('4名全員の選手を重複なく選択してからコピーしてください。', 'error');
      return;
    }
    const scoresValid = entries.every(e => Number.isFinite(e.score) && Number.isInteger(e.score) && e.score % 100 === 0);
    if (!scoresValid || sum !== 100000) {
      NL.api.toast('4名の素点合計が100,000点のときのみ速報をコピーできます。', 'error');
      return;
    }

    const calc = NL.state.calculateMatchPoints(entries);
    const modeLabel = document.getElementById('sc-mode').value === 'league' ? 'N-LEAGUE 公式戦' : 'N-LEAGUE 交流戦';
    const round = document.getElementById('sc-round').value.trim();
    const date = document.getElementById('sc-date').value.trim();
    const comment = document.getElementById('sc-comment').value.trim();
    const paifuUrl = document.getElementById('sc-paifu').value.trim();

    const lines = [
      `【対局速報】${modeLabel} ${round} (${date})`,
      ...calc.map(c => {
        const p = NL.state.getPlayer(c.playerId);
        const t = NL.state.getTeam(c.teamId);
        return `${c.rank}着：${p ? p.name : ''} [${t ? t.shortName : '-'}] ${c.score.toLocaleString()}点 (${NL.state.formatPt(c.pt)})`;
      })
    ];
    if (comment) lines.push(`💬 ${comment}`);
    if (paifuUrl && NL.state.parsePaifuInfo(paifuUrl).valid) {
      lines.push(`🀄 牌譜：${paifuUrl}`);
    }
    NL.api.copyText(lines.join('\n'), 'オープンチャット用速報テキストをコピーしました！');
  }
};
