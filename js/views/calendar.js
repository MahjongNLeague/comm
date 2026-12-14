/**
 * N-LEAGUE スケジュール管理画面（Phase 1-2・1-8 対応版）
 * - 予定カードから「⚡ スコア入力へ」ワンタップ直行（区分・日付・タイトル・場所・連動自動セット）
 * - ワンタップ出欠回答（⭕参加 / △未定 / ✕不参加）＋参加者一覧表示
 * - 終了時刻を過ぎた予定の自動アーカイブ振り分け
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.calendar = {
  filter: 'all',

  setFilter(f) {
    this.filter = f;
    this.render();
  },

  render() {
    const el = document.getElementById('tab-calendar');
    if (!el) return;
    const esc = NL.state.esc;
    const me = NL.state.me;
    const canAdd = Boolean(me && (me.isAdmin || me.teamRole === 'leader'));
    const subUrl = NL.state.settings.calendarSubscribeUrl || '';

    const nowMs = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const filtered = NL.state.events
      .filter(ev => this.filter === 'all' || ev.mode === this.filter)
      .sort((a, b) => a.startMs - b.startMs);

    // 終了時刻（endMsがある場合はendMs、終日イベントの場合は翌日0時）を基準に「今後」と「終了」を分類
    const isFinished = (ev) => {
      if (ev.timeRange === '終日') return ev.startMs < todayMs;
      const endTs = Number(ev.endMs) || Number(ev.startMs) || 0;
      return endTs < nowMs;
    };

    const upcoming = filtered.filter(ev => !isFinished(ev));
    const past = filtered.filter(ev => isFinished(ev)).reverse().slice(0, 8);

    el.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-black text-white">📅 リーグスケジュール</h2>
          <p class="text-xs text-slate-400 mt-0.5">出欠回答・個人カレンダー登録・対局後のスコア入力へそのまま進めます。</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${canAdd ? `
            <button type="button" onclick="NL.views.calendar.openAddModal()"
              class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow">
              ＋ 予定を登録
            </button>
          ` : ''}
        </div>
      </div>

      <!-- 個人カレンダー一括購読バナー -->
      ${subUrl ? `
        <div class="glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 border-cyan-500/30">
          <div class="text-xs text-slate-300">
            <strong class="text-cyan-300">📲 個人カレンダーへ一括連携</strong>
            <span class="block text-[11px] text-slate-400">Nリーグ公式カレンダーを自分のGoogleカレンダーに追加できます。</span>
          </div>
          <div class="flex gap-2">
            <a href="${esc(subUrl)}" target="_blank" rel="noopener"
              class="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30 text-xs font-bold">
              カレンダーを開く
            </a>
            <button type="button" onclick="NL.api.copyText('${esc(subUrl)}', 'カレンダー共有URLをコピーしました！')"
              class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
              URLコピー
            </button>
          </div>
        </div>
      ` : ''}

      <!-- 種別フィルタ -->
      <div class="flex gap-1.5 overflow-x-auto pb-1">
        ${[
          ['all', 'すべて'],
          ['league', '🏆 公式戦'],
          ['casual', '🀄 交流戦'],
          ['other', '📌 その他']
        ].map(([k, label]) => `
          <button type="button" onclick="NL.views.calendar.setFilter('${k}')"
            class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${this.filter === k ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}">
            ${label}
          </button>
        `).join('')}
      </div>

      <!-- 今後の予定 -->
      <div class="space-y-3">
        <h3 class="text-xs font-black text-cyan-400 tracking-wider">今後のスケジュール（${upcoming.length}件）</h3>
        ${upcoming.length ? upcoming.map(ev => this.renderEventCard(ev, false)).join('') : `
          <div class="glass rounded-2xl p-6 text-center text-xs text-slate-400">
            今後の予定はありません。${canAdd ? '右上の「＋ 予定を登録」からGoogleカレンダーへ追加できます。' : ''}
          </div>
        `}
      </div>

      <!-- 過去の直近予定 -->
      ${past.length ? `
        <div class="space-y-3 pt-2">
          <h3 class="text-xs font-black text-slate-500 tracking-wider">終了した直近スケジュール</h3>
          <div class="space-y-2.5 opacity-90">
            ${past.map(ev => this.renderEventCard(ev, true)).join('')}
          </div>
        </div>
      ` : ''}
    `;
  },

  renderEventCard(ev, isPast) {
    const esc = NL.state.esc;
    const me = NL.state.me;
    const badgeCls = ev.mode === 'league'
      ? 'bg-blue-500/20 text-blue-300 border-blue-400/30'
      : (ev.mode === 'casual'
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
        : 'bg-slate-700/60 text-slate-300 border-slate-600');
    const badgeLabel = ev.mode === 'league' ? '公式戦' : (ev.mode === 'casual' ? '交流戦' : '予定');
    const borderLeft = ev.mode === 'league' ? '#3b82f6' : (ev.mode === 'casual' ? '#10b981' : '#64748b');

    // この予定に紐づいて登録済みの対局数
    const linkedMatches = (NL.state.matches || []).filter(m => m.eventId === ev.eventId);

    // 出欠集計
    const atts = Array.isArray(ev.attendances) ? ev.attendances : [];
    const myAtt = me ? atts.find(a => a.playerId === me.playerId) : null;
    const myStatus = myAtt ? myAtt.status : '';

    const joinMembers = atts
      .filter(a => a.status === 'join')
      .map(a => NL.state.getPlayer(a.playerId))
      .filter(Boolean);
    const maybeMembers = atts
      .filter(a => a.status === 'maybe')
      .map(a => NL.state.getPlayer(a.playerId))
      .filter(Boolean);

    const isMatchEvent = (ev.mode === 'league' || ev.mode === 'casual');

    return `
      <div class="glass rounded-2xl p-4 space-y-3" style="border-left: 4px solid ${borderLeft}">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="flex items-start gap-3 min-w-0">
            <div class="w-14 shrink-0 text-center p-2 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-xs font-black text-cyan-300 leading-tight">${esc(ev.dateMMDD)}</div>
              <div class="text-[10px] font-bold text-slate-400 mt-0.5">(${esc(ev.weekday)})</div>
            </div>
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeCls}">${badgeLabel}</span>
                <span class="text-xs font-bold text-slate-300">🕒 ${esc(ev.timeRange)}</span>
                ${linkedMatches.length > 0 ? `
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                    ✅ 記録済 ${linkedMatches.length}半荘
                  </span>
                ` : ''}
              </div>
              <h4 class="text-sm sm:text-base font-black text-white">${esc(ev.cleanTitle)}</h4>
              ${ev.location ? `<div class="text-xs text-slate-400">📍 ${esc(ev.location)}</div>` : ''}
              ${ev.description ? `<p class="text-[11px] text-slate-400 whitespace-pre-line line-clamp-2">${esc(ev.description.split('---')[0].trim())}</p>` : ''}
            </div>
          </div>

          <div class="flex flex-wrap sm:flex-col gap-2 shrink-0">
            ${isMatchEvent ? `
              <button type="button" onclick="NL.views.calendar.goScoreEntry('${esc(ev.eventId)}')"
                class="px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 text-white text-xs font-black text-center shadow transition">
                ⚡ スコア入力へ
              </button>
            ` : ''}
            ${!isPast ? `
              <a href="${esc(ev.addCalendarUrl)}" target="_blank" rel="noopener"
                class="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 text-[11px] font-bold text-center transition">
                📅 マイカレンダー登録
              </a>
            ` : ''}
            <button type="button" onclick="NL.views.calendar.copyEventShare('${esc(ev.eventId)}')"
              class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition">
              📋 告知をコピー
            </button>
          </div>
        </div>

        <!-- ワンタップ出欠エリア（1-8） -->
        <div class="pt-2.5 border-t border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="font-bold text-emerald-300">⭕ 参加 ${joinMembers.length}名</span>
              ${maybeMembers.length > 0 ? `<span class="font-bold text-amber-300">/ △ 未定 ${maybeMembers.length}名</span>` : ''}
            </div>
            ${joinMembers.length > 0 ? `
              <div class="flex flex-wrap gap-1">
                ${joinMembers.map(p => `<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-200">${esc(p.name)}</span>`).join('')}
                ${maybeMembers.map(p => `<span class="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-[10px] text-amber-200">${esc(p.name)}(?)</span>`).join('')}
              </div>
            ` : `
              <div class="text-[10px] text-slate-500">まだ参加表明がありません</div>
            `}
          </div>

          ${!isPast ? `
            <div class="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800 shrink-0 self-start sm:self-center">
              ${[
                ['join', '⭕ 参加', 'bg-emerald-600 text-white'],
                ['maybe', '△ 未定', 'bg-amber-500 text-slate-950'],
                ['decline', '✕ 不参加', 'bg-rose-600 text-white']
              ].map(([st, lb, activeCls]) => `
                <button type="button" onclick="NL.views.calendar.setAttendance('${esc(ev.eventId)}', '${st}')"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-black transition ${myStatus === st ? activeCls : 'text-slate-400 hover:text-white'}">
                  ${lb}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  },

  goScoreEntry(eventId) {
    if (NL.views.score && typeof NL.views.score.openWithSchedule === 'function') {
      NL.views.score.openWithSchedule(eventId);
    } else if (NL.ui && typeof NL.ui.switchTab === 'function') {
      NL.ui.switchTab('score');
    }
  },

  async setAttendance(eventId, status) {
    const me = NL.state.me;
    if (!me) return;
    try {
      const res = await NL.api.post('setAttendance', { eventId, status }, '出欠を登録中...');
      const ev = (NL.state.events || []).find(e => e.eventId === eventId);
      if (ev) {
        if (!Array.isArray(ev.attendances)) ev.attendances = [];
        const idx = ev.attendances.findIndex(a => a.playerId === me.playerId);
        const rec = { playerId: me.playerId, status: res.status || status, updatedAt: res.updatedAt || '' };
        if (idx >= 0) ev.attendances[idx] = rec;
        else ev.attendances.push(rec);
      }
      this.render();
      const labelMap = { join: '参加', maybe: '未定', decline: '不参加' };
      NL.api.toast(`出欠を「${labelMap[status] || status}」で登録しました`);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  copyEventShare(eventId) {
    const ev = NL.state.events.find(e => e.eventId === eventId);
    if (!ev) return;
    const text = [
      `📅 【N-LEAGUE 日程案内】${ev.title}`,
      `日時：${ev.dateMMDD}(${ev.weekday}) ${ev.timeRange}`,
      ev.location ? `場所：${ev.location}` : '',
      `▼ マイカレンダーへ追加`,
      ev.addCalendarUrl
    ].filter(Boolean).join('\n');
    NL.api.copyText(text, '日程告知とカレンダー登録URLをコピーしました！');
  },

  openAddModal() {
    const todayIso = NL.state.todayYYYYMMDD();
    NL.ui.openModal('📅 新しいスケジュールを登録', `
      <form onsubmit="NL.views.calendar.submitAdd(event)" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">種別</label>
          <select id="cal-mode" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
            <option value="league">リーグ公式戦（[公式]タグ自動付与）</option>
            <option value="casual">交流戦（[交流]タグ自動付与）</option>
            <option value="other">その他イベント</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">タイトル *</label>
          <input id="cal-title" required placeholder="例：第4節 リーグ戦 / 金曜フリー交流戦"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">開催日 *</label>
            <input id="cal-date" type="date" value="${todayIso}" required
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">開始</label>
            <input id="cal-start" type="time" value="19:00" required
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">終了</label>
            <input id="cal-end" type="time" value="22:00" required
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">場所 / ツール</label>
          <input id="cal-loc" placeholder="例：新宿個室雀荘 / 雀魂友人戦"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">詳細メモ（任意）</label>
          <textarea id="cal-desc" rows="2" placeholder="集合時間や注意事項など"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"></textarea>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
          Googleカレンダーへ登録する
        </button>
      </form>
    `);
  },

  async submitAdd(e) {
    e.preventDefault();
    const payload = {
      mode: document.getElementById('cal-mode').value,
      title: document.getElementById('cal-title').value.trim(),
      startDate: document.getElementById('cal-date').value,
      startTime: document.getElementById('cal-start').value,
      endTime: document.getElementById('cal-end').value,
      location: document.getElementById('cal-loc').value.trim(),
      description: document.getElementById('cal-desc').value.trim()
    };
    try {
      const created = await NL.api.post('addCalendarEvent', payload, 'Googleカレンダーへ登録中...');
      NL.state.events.push(created);
      NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('スケジュールを登録しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  }
};
