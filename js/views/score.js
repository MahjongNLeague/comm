/**
 * N-LEAGUE 30秒スコア入力画面（Phase 0 対応版：YYYY-MM-DD検証・空白タイトル禁止・手入力時連動解除）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.score = {
  render() {
    const el = document.getElementById('tab-score');
    if (!el) return;
    const esc = NL.state.esc;

    const todayStr = NL.state.todayYYYYMMDD();
    const seats = ['東家', '南家', '西家', '北家'];

    const playerOpts = [
      '<option value="">-- 選手を選択 --</option>',
      ...NL.state.players.map(p => {
        const t = NL.state.getTeam(p.teamId);
        return `<option value="${esc(p.playerId)}">${esc(p.name)} [${esc(t ? t.shortName : '-')}]</option>`;
      })
    ].join('');

    el.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-4">
        <div>
          <h2 class="text-xl font-black text-white">⚡ 30秒スコア入力</h2>
          <p class="text-xs text-slate-400 mt-0.5">25,000点持ち / 30,000点返し / ウマ10-30（オカ+20）自動計算</p>
        </div>

        <form id="score-entry-form" novalidate onsubmit="NL.views.score.submit(event)" class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">対局区分</label>
              <select id="sc-mode" onchange="NL.views.score.populateEventSelect()"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="league">リーグ公式戦</option>
                <option value="casual">交流戦（自由）</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">対局環境</label>
              <select id="sc-venue" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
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
            <select id="sc-event-select" onchange="NL.views.score.onEventChange()"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white"></select>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">開催日 *</label>
              <input id="sc-date" type="date" value="${esc(todayStr)}" onchange="NL.views.score.onManualMetaChange()"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-slate-400 mb-1">節・タイトル *</label>
              <input id="sc-round" type="text" maxlength="100" placeholder="第1節 / フリー交流戦" oninput="NL.views.score.onManualMetaChange()"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <!-- 4名分の選手・素点入力 -->
          <div class="space-y-2.5 pt-2 border-t border-slate-800">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-300">選手と素点（東家〜北家）</span>
              <span id="sc-sum-badge" class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">合計: 100,000 OK</span>
            </div>
            ${seats.map((seat, idx) => `
              <div class="grid grid-cols-12 gap-2 items-center bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span class="col-span-2 sm:col-span-1 text-xs font-black text-cyan-400 text-center">${seat}</span>
                <select id="sc-p-${idx}" onchange="NL.views.score.updatePreview()"
                  class="col-span-6 sm:col-span-6 bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white">${playerOpts}</select>
                <input id="sc-s-${idx}" type="number" step="100" value="25000" oninput="NL.views.score.updatePreview()"
                  class="col-span-4 sm:col-span-3 bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-right font-mono text-xs sm:text-sm text-white" />
                <div id="sc-pt-${idx}" class="col-span-12 sm:col-span-2 text-right font-mono text-xs font-bold text-slate-300">0.0pt</div>
              </div>
            `).join('')}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">一言ハイライト（任意）</label>
              <input id="sc-comment" type="text" maxlength="500" placeholder="オーラスの跳満ツモで大逆転！"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">牌譜URL（任意）</label>
              <input id="sc-paifu" type="url" placeholder="https://..."
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5 pt-2">
            <button type="submit"
              class="flex-1 min-w-[160px] py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-sm shadow-lg transition">
              ✅ スコアを登録する
            </button>
            <button type="button" onclick="NL.views.score.copyChatReport()"
              class="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition">
              📋 オプチャ用速報コピー
            </button>
          </div>
        </form>
      </div>
    `;

    // デフォルト選手割当（本人優先・人数分のみセットし重複防止）
    const orderedPlayers = [...NL.state.players].sort((a, b) => {
      if (NL.state.me && a.playerId === NL.state.me.playerId) return -1;
      if (NL.state.me && b.playerId === NL.state.me.playerId) return 1;
      return 0;
    });
    for (let i = 0; i < 4; i++) {
      const sel = document.getElementById(`sc-p-${i}`);
      if (sel) {
        sel.value = orderedPlayers[i] ? orderedPlayers[i].playerId : '';
      }
    }

    this.populateEventSelect();
    this.updatePreview();
  },

  populateEventSelect() {
    const mode = document.getElementById('sc-mode')?.value || 'league';
    const sel = document.getElementById('sc-event-select');
    const badge = document.getElementById('sc-event-badge');
    if (!sel) return;

    const esc = NL.state.esc;
    const filtered = NL.state.events
      .filter(ev => ev.mode === mode)
      .sort((a, b) => a.startMs - b.startMs);

    const nearest = NL.state.findNearestEvent(mode);

    const options = filtered.map(ev => {
      const mark = (nearest && ev.eventId === nearest.eventId) ? '★ ' : '';
      return `<option value="${esc(ev.eventId)}">${mark}${esc(ev.dateMMDD)}(${esc(ev.weekday)}) ${esc(ev.cleanTitle)}</option>`;
    });
    options.push('<option value="">＋ スケジュール外（日付・タイトルを手入力）</option>');
    sel.innerHTML = options.join('');

    if (nearest) {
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
      const ymd = NL.state.toYYYYMMDD(ev.date || ev.dateMMDD, ev.startMs) || NL.state.todayYYYYMMDD();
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

  /**
   * 日付またはタイトルを手動変更したらスケジュール連動(eventId)を解除
   */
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
      const p = NL.state.getPlayer(pid);
      sum += Number.isFinite(score) ? score : 0;
      entries.push({ playerId: pid, teamId: p ? p.teamId : '', score });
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
    if (paifuUrl && !/^https?:\/\/[^\s]+$/i.test(paifuUrl)) {
      NL.api.toast('牌譜URLは http:// または https:// で始まる正しいURLを入力してください。', 'error');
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

    const results = NL.state.calculateMatchPoints(entries).map(({ playerId, teamId, score, rank, pt }) => ({
      playerId, teamId, score, rank, pt
    }));

    const payload = {
      eventId: document.getElementById('sc-event-select').value,
      date: validDate,
      mode: document.getElementById('sc-mode').value,
      round: round,
      venue: document.getElementById('sc-venue').value,
      comment: document.getElementById('sc-comment').value.trim(),
      paifuUrl: paifuUrl,
      results
    };

    try {
      const saved = await NL.api.post('addMatch', payload, 'スコアをスプレッドシートへ保存中...');
      NL.state.matches.push(saved);
      document.getElementById('sc-comment').value = '';
      document.getElementById('sc-paifu').value = '';
      NL.main.renderAll();
      NL.api.toast('対局結果を登録しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  copyChatReport() {
    const { entries } = this.collectEntries();
    const safeEntries = entries.map(e => ({ ...e, score: Number.isFinite(e.score) ? e.score : 0 }));
    const calc = NL.state.calculateMatchPoints(safeEntries);
    const modeLabel = document.getElementById('sc-mode').value === 'league' ? 'N-LEAGUE 公式戦' : 'N-LEAGUE 交流戦';
    const round = document.getElementById('sc-round').value.trim();
    const date = document.getElementById('sc-date').value.trim();
    const comment = document.getElementById('sc-comment').value.trim();

    const lines = [
      `【対局速報】${modeLabel} ${round} (${date})`,
      ...calc.map(c => {
        const p = NL.state.getPlayer(c.playerId);
        const t = NL.state.getTeam(c.teamId);
        return `${c.rank}着：${p ? p.name : ''} [${t ? t.shortName : '-'}] ${c.score.toLocaleString()}点 (${NL.state.formatPt(c.pt)})`;
      })
    ];
    if (comment) lines.push(`💬 ${comment}`);
    NL.api.copyText(lines.join('\n'), 'オープンチャット用速報テキストをコピーしました！');
  }
};
