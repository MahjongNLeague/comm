/**
 * N-LEAGUE リーグ戦・個人成績画面（Phase 1-9 対応版）
 * - 0名チーム非表示 / 同点同順位 / 未対局分離 / 各種賞の同率全員表示
 * - チーム順位の「対局数」表示 / グラフX軸を対局番号（#1, #2...）に短縮
 * - 個人成績表の横スクロールヒント＋選手名省略表示
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.league = {
  mode: 'league',
  sortKey: 'totalPt',

  setMode(mode) {
    this.mode = mode;
    this.render();
  },

  setSort(key) {
    this.sortKey = key;
    this.render();
  },

  /**
   * 最高値で同率の選手を全員抽出
   */
  getTopTiedPlayers(playedList, metricFn) {
    if (!playedList.length) return [];
    let bestVal = -Infinity;
    playedList.forEach(p => {
      const v = Number(metricFn(p));
      if (Number.isFinite(v) && v > bestVal) bestVal = v;
    });
    if (!Number.isFinite(bestVal)) return [];
    return playedList.filter(p => Math.abs(Number(metricFn(p)) - bestVal) < 1e-6);
  },

  render() {
    const el = document.getElementById('tab-league');
    if (!el) return;
    const esc = NL.state.esc;
    const { teamsRanked, playersStats, matches } = NL.state.computeStats(this.mode);
    const played = playersStats.filter(p => p.games > 0);
    const unplayed = playersStats.filter(p => p.games === 0);

    // チームごとの参加対局数（同じ対局に複数メンバーが出場していても1対局としてカウント）
    const teamMatchCount = {};
    matches.forEach(m => {
      const involvedTeams = new Set((m.results || []).map(r => r.teamId).filter(Boolean));
      involvedTeams.forEach(tid => {
        teamMatchCount[tid] = (teamMatchCount[tid] || 0) + 1;
      });
    });

    // 所属選手が0名のチーム（空の運営チーム等）は順位表・グラフから除外
    const visibleTeamsRaw = teamsRanked.filter(t =>
      NL.state.players.some(p => p.teamId === t.teamId) || t.games > 0
    );

    // チーム同点同順位計算
    let prevTeamPt = null;
    let prevTeamRank = 1;
    const visibleTeams = visibleTeamsRaw.map((t, idx) => {
      const rank = (prevTeamPt !== null && t.totalPt === prevTeamPt) ? prevTeamRank : (idx + 1);
      prevTeamPt = t.totalPt;
      prevTeamRank = rank;
      return {
        ...t,
        rank,
        matchCount: teamMatchCount[t.teamId] || 0
      };
    });

    // 個人タイトル4冠（同率全員表示）
    const mvpList = this.getTopTiedPlayers(played, p => p.totalPt);
    const maxSList = this.getTopTiedPlayers(played, p => p.maxScore);
    const av4List = this.getTopTiedPlayers(played, p => Number(p.avoid4Rate.toFixed(1)));
    const top2List = this.getTopTiedPlayers(played, p => Number(p.top2Rate.toFixed(1)));

    const formatAwardNames = (list) => {
      if (!list.length) return 'データなし';
      const names = list.map(p => esc(p.name)).join('・');
      return list.length >= 2 ? `${names} <span class="text-[10px] font-bold text-amber-300">(同率)</span>` : names;
    };

    const titles = [
      {
        label: '総合MVP', icon: '👑',
        namesHtml: formatAwardNames(mvpList),
        val: mvpList.length ? NL.state.formatPt(mvpList[0].totalPt) : '-',
        cls: 'from-amber-500/20 to-yellow-500/5 border-amber-500/30'
      },
      {
        label: '最高スコア賞', icon: '💥',
        namesHtml: formatAwardNames(maxSList),
        val: maxSList.length ? maxSList[0].maxScore.toLocaleString() + '点' : '-',
        cls: 'from-rose-500/20 to-pink-500/5 border-rose-500/30'
      },
      {
        label: '4着回避率賞', icon: '🛡️',
        namesHtml: formatAwardNames(av4List),
        val: av4List.length ? av4List[0].avoid4Rate.toFixed(1) + '%' : '-',
        cls: 'from-blue-500/20 to-cyan-500/5 border-blue-500/30'
      },
      {
        label: '連対率賞', icon: '🔥',
        namesHtml: formatAwardNames(top2List),
        val: top2List.length ? top2List[0].top2Rate.toFixed(1) + '%' : '-',
        cls: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30'
      }
    ];

    // 対局済み選手のソート＆同値同順位計算（未対局者は後ろに分離）
    const sortedPlayed = [...played].sort((a, b) => (b[this.sortKey] || 0) - (a[this.sortKey] || 0));
    let prevMetric = null;
    let prevPlayerRank = 1;
    const rankedPlayed = sortedPlayed.map((p, idx) => {
      const curVal = Number((p[this.sortKey] || 0).toFixed(2));
      const rank = (prevMetric !== null && curVal === prevMetric) ? prevPlayerRank : (idx + 1);
      prevMetric = curVal;
      prevPlayerRank = rank;
      return { ...p, rank };
    });

    const rankedUnplayed = [...unplayed].map(p => ({ ...p, rank: null }));
    const sortedPlayers = [...rankedPlayed, ...rankedUnplayed];

    const canEditMatch = NL.state.canEditMatches();

    el.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-xl font-black text-white">🏆 リーグ成績</h2>
        <div class="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-700">
          <button type="button" onclick="NL.views.league.setMode('league')"
            class="px-3.5 py-1.5 rounded-lg text-xs font-bold ${this.mode === 'league' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}">
            リーグ公式戦
          </button>
          <button type="button" onclick="NL.views.league.setMode('casual')"
            class="px-3.5 py-1.5 rounded-lg text-xs font-bold ${this.mode === 'casual' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}">
            交流戦
          </button>
        </div>
      </div>

      <!-- 個人タイトル4冠 -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        ${titles.map(t => `
          <div class="rounded-2xl bg-gradient-to-br ${t.cls} border p-3.5">
            <div class="text-[11px] font-bold text-slate-300">${t.icon} ${t.label}</div>
            <div class="text-sm sm:text-base font-black text-white mt-1 line-clamp-2 leading-snug">${t.namesHtml}</div>
            <div class="text-xs sm:text-sm font-black text-cyan-300 mt-0.5">${t.val}</div>
          </div>
        `).join('')}
      </div>

      ${this.mode === 'league' ? `
        <!-- チーム順位表 & 推移グラフ -->
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div class="lg:col-span-2 glass rounded-2xl p-4 space-y-2.5">
            <h3 class="font-bold text-sm text-white">チーム総合順位</h3>
            ${visibleTeams.map(t => `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border ${NL.state.me && t.teamId === NL.state.me.teamId ? 'border-cyan-500/50' : 'border-slate-800'}">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-5 text-center font-black text-xs ${t.rank === 1 ? 'text-amber-400' : 'text-slate-400'}">${t.rank}</span>
                  <span class="w-1.5 h-7 rounded-full shrink-0" style="background:${esc(t.color)}"></span>
                  <div class="min-w-0">
                    <div class="font-bold text-xs sm:text-sm text-white truncate">${esc(t.icon)} ${esc(t.name)}</div>
                    <div class="text-[10px] text-slate-500">${t.matchCount}対局（延べ${t.games}席）</div>
                  </div>
                </div>
                <div class="font-black text-sm shrink-0 ${t.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(t.totalPt)}</div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400">参加チームがありません。</p>'}
          </div>

          <div class="lg:col-span-3 glass rounded-2xl p-4">
            <div class="flex items-center justify-between mb-3">
              <h3 class="font-bold text-sm text-white">チームポイント推移</h3>
              <span class="text-[10px] text-slate-400">全${matches.length}対局</span>
            </div>
            <div class="h-64 relative">
              <canvas id="league-trend-chart"></canvas>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- 個人成績テーブル -->
      <div class="glass rounded-2xl p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-bold text-sm text-white">個人成績ランキング</h3>
            <p class="sm:hidden text-[10px] text-cyan-400/90 mt-0.5">← 表を横にスクロールすると詳細指標が見られます →</p>
          </div>
          <select onchange="NL.views.league.setSort(this.value)"
            class="bg-slate-900 border border-slate-700 text-xs rounded-lg px-2.5 py-1.5 text-slate-200">
            <option value="totalPt" ${this.sortKey === 'totalPt' ? 'selected' : ''}>累計Pt順</option>
            <option value="maxScore" ${this.sortKey === 'maxScore' ? 'selected' : ''}>最高点順</option>
            <option value="avoid4Rate" ${this.sortKey === 'avoid4Rate' ? 'selected' : ''}>4着回避率順</option>
            <option value="top2Rate" ${this.sortKey === 'top2Rate' ? 'selected' : ''}>連対率順</option>
            <option value="games" ${this.sortKey === 'games' ? 'selected' : ''}>対局数順</option>
          </select>
        </div>
        <div class="overflow-x-auto pb-1">
          <table class="w-full text-xs text-left whitespace-nowrap">
            <thead class="text-[11px] text-slate-400 border-b border-slate-700">
              <tr>
                <th class="py-2 px-2">#</th>
                <th class="py-2 px-2">選手</th>
                <th class="py-2 px-2">チーム</th>
                <th class="py-2 px-2 text-right">対局</th>
                <th class="py-2 px-2 text-right">累計Pt</th>
                <th class="py-2 px-2 text-right">平均着順</th>
                <th class="py-2 px-2 text-right">連対率</th>
                <th class="py-2 px-2 text-right">4着回避</th>
                <th class="py-2 px-2 text-right">最高点</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              ${sortedPlayers.map(p => {
                const t = NL.state.getTeam(p.teamId);
                const isUnplayed = p.rank === null;
                return `
                  <tr class="hover:bg-slate-800/50 cursor-pointer ${isUnplayed ? 'opacity-65' : ''}" onclick="NL.views.teamAdmin.openPlayerDetailModal('${esc(p.playerId)}')">
                    <td class="py-2.5 px-2 font-bold ${p.rank === 1 ? 'text-amber-400' : 'text-slate-400'}">${isUnplayed ? '-' : p.rank}</td>
                    <td class="py-2.5 px-2 font-bold text-white max-w-[110px] sm:max-w-[160px] truncate" title="${esc(p.name)}">${esc(p.name)}</td>
                    <td class="py-2.5 px-2">
                      <span class="text-[10px] px-1.5 py-0.5 rounded font-bold" style="background:${esc(t ? t.color : '#475569')}25;color:${esc(t ? t.color : '#cbd5e1')}">
                        ${esc(t ? t.shortName : '-')}
                      </span>
                    </td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games}</td>
                    <td class="py-2.5 px-2 text-right font-mono font-bold ${isUnplayed ? 'text-slate-500' : (p.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400')}">
                      ${isUnplayed ? '-' : NL.state.formatPt(p.totalPt)}
                    </td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games ? p.avgRank.toFixed(2) : '-'}</td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games ? p.top2Rate.toFixed(1) + '%' : '-'}</td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games ? p.avoid4Rate.toFixed(1) + '%' : '-'}</td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games ? p.maxScore.toLocaleString() : '-'}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 対局履歴ログ -->
      <div class="glass rounded-2xl p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-bold text-sm text-white">対局履歴（${matches.length}件）</h3>
          ${canEditMatch ? '<span class="text-[10px] text-amber-300">管理者・リーダー権限：対局の修正・削除可</span>' : ''}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${[...matches].reverse().slice(0, 20).map(m => `
            <div class="space-y-1.5">
              ${NL.views.home.renderMatchCard(m)}
              <div class="flex items-center justify-end gap-2 px-1">
                <button type="button" onclick="NL.views.league.openMatchDetailModal('${esc(m.matchId)}')"
                  class="text-[11px] text-slate-300 hover:text-white font-bold px-2 py-0.5 rounded bg-slate-800/80">
                  📄 詳細
                </button>
                ${canEditMatch ? `
                  <button type="button" onclick="NL.views.league.openEditMatchModal('${esc(m.matchId)}')"
                    class="text-[11px] text-cyan-300 hover:text-cyan-200 font-bold px-2 py-0.5 rounded bg-cyan-500/15">
                    ✏️ 修正
                  </button>
                  <button type="button" onclick="NL.views.league.deleteMatch('${esc(m.matchId)}')"
                    class="text-[11px] text-rose-400 hover:text-rose-300 font-bold px-2 py-0.5 rounded bg-rose-500/15">
                    🗑️ 削除
                  </button>
                ` : ''}
              </div>
            </div>
          `).join('') || '<p class="text-xs text-slate-400">対局ログがありません。</p>'}
        </div>
      </div>
    `;

    if (this.mode === 'league') {
      this.renderChart(visibleTeams, matches);
    }
  },

  renderChart(visibleTeams, matches) {
    const canvas = document.getElementById('league-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (NL.state.charts.leagueTrend) {
      NL.state.charts.leagueTrend.destroy();
    }

    // X軸ラベルは対局番号（開幕, #1, #2...）にして長文タイトルのはみ出しを防止
    const shortLabels = ['開幕', ...matches.map((_, idx) => `#${idx + 1}`)];
    const fullTitles = ['開幕時 (0.0pt)', ...matches.map((m, idx) => `#${idx + 1} ${m.round} (${m.date})`)];

    NL.state.charts.leagueTrend = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels: shortLabels,
        datasets: visibleTeams.map(t => ({
          label: t.shortName || t.name,
          data: t.history,
          borderColor: t.color,
          backgroundColor: t.color,
          tension: 0.25,
          borderWidth: 2.5,
          pointRadius: matches.length > 20 ? 1.5 : 3
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#cbd5e1', font: { size: 11 } } },
          tooltip: {
            callbacks: {
              title: (items) => {
                const idx = items && items[0] ? items[0].dataIndex : 0;
                return fullTitles[idx] || '';
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
            grid: { color: 'rgba(148,163,184,0.1)' }
          },
          y: {
            ticks: { color: '#94a3b8', font: { size: 10 } },
            grid: { color: 'rgba(148,163,184,0.1)' }
          }
        }
      }
    });
  },

  /* ==================== 対局詳細・修正・削除モーダル ==================== */

  openMatchDetailModal(matchId) {
    const m = (NL.state.matches || []).find(x => x.matchId === matchId);
    if (!m) return;
    const esc = NL.state.esc;
    const canEditMatch = NL.state.canEditMatches();
    const seats = ['東家', '南家', '西家', '北家'];
    const modeLabel = m.mode === 'casual' ? '交流戦' : 'リーグ公式戦';

    NL.ui.openModal('📄 対局詳細', `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded text-[11px] font-bold ${m.mode === 'casual' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-blue-500/20 text-blue-300'}">${modeLabel}</span>
            <span class="text-xs font-mono text-slate-400">${esc(m.date)}</span>
          </div>
          <span class="text-[11px] text-slate-400">${esc(m.venue || '')}</span>
        </div>

        <h3 class="text-base font-black text-white">${esc(m.round)}</h3>

        <div class="space-y-2">
          ${(m.results || []).map((r, idx) => {
            const p = NL.state.getPlayer(r.playerId);
            const t = NL.state.getTeam(r.teamId);
            const pt = Number(r.pt) || 0;
            return `
              <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-[10px] font-bold text-slate-400 w-7">${seats[idx] || ''}</span>
                  <span class="text-xs font-black px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">${r.rank}着</span>
                  <span class="font-bold text-xs sm:text-sm text-white truncate">${esc(p ? p.name : '不明')}</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0" style="background:${esc(t ? t.color : '#475569')}25;color:${esc(t ? t.color : '#cbd5e1')}">${esc(t ? t.shortName : '-')}</span>
                </div>
                <div class="text-right font-mono shrink-0">
                  <div class="text-xs text-slate-300">${Number(r.score || 0).toLocaleString()}点</div>
                  <div class="text-xs font-black ${pt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(pt)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${m.comment ? `
          <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
            <div class="text-[10px] font-bold text-slate-400">💬 一言ハイライト</div>
            <div class="text-xs text-slate-200 whitespace-pre-line break-words leading-relaxed">${esc(m.comment)}</div>
          </div>
        ` : ''}

        ${m.paifuUrl ? `
          <div>
            <a href="${esc(m.paifuUrl)}" target="_blank" rel="noopener"
              class="block w-full py-2.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/35 border border-indigo-400/40 text-indigo-200 text-xs font-black text-center">
              🀄 牌譜を開く ↗
            </a>
          </div>
        ` : ''}

        <div class="text-[10px] text-slate-500 text-right">
          記録者: ${esc(m.createdBy || '-')} / ${esc(m.createdAt || '')}
        </div>

        ${canEditMatch ? `
          <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
            <button type="button" onclick="NL.views.league.openEditMatchModal('${esc(m.matchId)}')"
              class="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black">
              ✏️ この対局を修正する
            </button>
            <button type="button" onclick="NL.views.league.deleteMatch('${esc(m.matchId)}', true)"
              class="py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-black">
              🗑️ 削除する
            </button>
          </div>
        ` : ''}
      </div>
    `);
  },

  openEditMatchModal(matchId) {
    if (!NL.state.canEditMatches()) {
      NL.api.toast('対局記録の修正は管理者またはチームリーダーのみ実行できます。', 'error');
      return;
    }
    const m = (NL.state.matches || []).find(x => x.matchId === matchId);
    if (!m) return;
    const esc = NL.state.esc;
    const seats = ['東家', '南家', '西家', '北家'];
    const dateYMD = NL.state.toYYYYMMDD(m.date) || NL.state.todayYYYYMMDD();

    const buildPlayerOptions = (selectedId) => {
      const opts = ['<option value="">-- 選手を選択 --</option>'];
      NL.state.players.forEach(p => {
        const t = NL.state.getTeam(p.teamId);
        const sel = p.playerId === selectedId ? 'selected' : '';
        opts.push(`<option value="${esc(p.playerId)}" ${sel}>${esc(p.name)} [${esc(t ? t.shortName : '-')}]</option>`);
      });
      if (selectedId && !NL.state.players.some(p => p.playerId === selectedId)) {
        opts.push(`<option value="${esc(selectedId)}" selected>（除籍済み選手: ${esc(selectedId)}）</option>`);
      }
      return opts.join('');
    };

    const venues = ['リアル（雀荘）', 'ネット（雀魂）', 'ネット（その他）'];
    const venueOpts = venues.map(v => `<option value="${esc(v)}" ${m.venue === v ? 'selected' : ''}>${esc(v)}</option>`);
    if (m.venue && !venues.includes(m.venue)) {
      venueOpts.push(`<option value="${esc(m.venue)}" selected>${esc(m.venue)}</option>`);
    }

    NL.ui.openModal('✏️ 対局記録を修正', `
      <form novalidate onsubmit="NL.views.league.submitEditMatch(event, '${esc(m.matchId)}')" class="space-y-3.5">
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">対局区分</label>
            <select id="em-match-mode" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white">
              <option value="league" ${m.mode === 'league' ? 'selected' : ''}>リーグ公式戦</option>
              <option value="casual" ${m.mode === 'casual' ? 'selected' : ''}>交流戦（自由）</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">対局環境</label>
            <select id="em-match-venue" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white">
              ${venueOpts.join('')}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">開催日 *</label>
            <input id="em-match-date" type="date" value="${esc(dateYMD)}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-300 mb-1">節・タイトル *</label>
            <input id="em-match-round" type="text" maxlength="100" value="${esc(m.round)}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
          </div>
        </div>

        <div class="space-y-2 pt-2 border-t border-slate-800">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-300">選手と素点（東家〜北家）</span>
            <span id="em-match-sum-badge" class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">合計: 100,000 OK</span>
          </div>
          ${seats.map((seat, idx) => {
            const r = (m.results && m.results[idx]) || { playerId: '', score: 25000 };
            return `
              <div class="grid grid-cols-12 gap-1.5 items-center bg-slate-900/80 p-2 rounded-xl border border-slate-800">
                <span class="col-span-2 text-[11px] font-black text-cyan-400 text-center">${seat}</span>
                <select id="em-mp-${idx}" onchange="NL.views.league.updateEditPreview()"
                  class="col-span-6 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">${buildPlayerOptions(r.playerId)}</select>
                <input id="em-ms-${idx}" type="number" step="100" value="${Number(r.score ?? 25000)}" oninput="NL.views.league.updateEditPreview()"
                  class="col-span-4 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-right font-mono text-xs text-white" />
                <div id="em-mpt-${idx}" class="col-span-12 text-right font-mono text-[11px] font-bold text-slate-300">0.0pt</div>
              </div>
            `;
          }).join('')}
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">一言ハイライト（任意）</label>
          <textarea id="em-match-comment" rows="2" maxlength="500"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white">${esc(m.comment || '')}</textarea>
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">牌譜URL（任意）</label>
          <input id="em-match-paifu" type="url" value="${esc(m.paifuUrl || '')}" placeholder="https://..."
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
        </div>

        <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm shadow-lg">
          💾 修正内容を保存する
        </button>
      </form>
    `);

    this.updateEditPreview();
  },

  collectEditEntries() {
    const entries = [];
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const pid = document.getElementById(`em-mp-${i}`)?.value || '';
      const rawScore = document.getElementById(`em-ms-${i}`)?.value;
      const score = rawScore === '' ? NaN : Number(rawScore);
      const p = NL.state.getPlayer(pid);
      sum += Number.isFinite(score) ? score : 0;
      entries.push({ playerId: pid, teamId: p ? p.teamId : '', score });
    }
    return { entries, sum };
  },

  updateEditPreview() {
    const { entries, sum } = this.collectEditEntries();
    const badge = document.getElementById('em-match-sum-badge');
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

    const safeEntries = entries.map(e => ({ ...e, score: Number.isFinite(e.score) ? e.score : 0 }));
    const calc = NL.state.calculateMatchPoints(safeEntries);
    calc.forEach(c => {
      const ptEl = document.getElementById(`em-mpt-${c.origIdx}`);
      if (ptEl) {
        ptEl.textContent = `${c.rank}着 ${NL.state.formatPt(c.pt)}`;
        ptEl.className = `col-span-12 text-right font-mono text-[11px] font-bold ${c.pt >= 0 ? 'text-cyan-400' : 'text-rose-400'}`;
      }
    });
  },

  async submitEditMatch(e, matchId) {
    e.preventDefault();
    const rawDate = document.getElementById('em-match-date').value.trim();
    const validDate = NL.state.toYYYYMMDD(rawDate);
    if (!validDate) {
      NL.api.toast('開催日は正しい日付（YYYY-MM-DD）を選択してください。', 'error');
      return;
    }

    const round = document.getElementById('em-match-round').value.trim();
    if (!round) {
      NL.api.toast('節・タイトルを入力してください（空白のみは登録できません）。', 'error');
      return;
    }

    const paifuUrl = document.getElementById('em-match-paifu').value.trim();
    if (paifuUrl && !/^https?:\/\/[^\s]+$/i.test(paifuUrl)) {
      NL.api.toast('牌譜URLは http:// または https:// で始まる正しいURLを入力してください。', 'error');
      return;
    }

    const { entries, sum } = this.collectEditEntries();
    const seen = new Set();
    for (const r of entries) {
      if (!r.playerId) { NL.api.toast('4名全員の選手を選択してください。', 'error'); return; }
      if (seen.has(r.playerId)) { NL.api.toast('同じ選手が重複して選択されています。', 'error'); return; }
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

    const existing = (NL.state.matches || []).find(x => x.matchId === matchId);
    const results = NL.state.calculateMatchPoints(entries).map(({ playerId, teamId, score, rank, pt }) => ({
      playerId, teamId, score, rank, pt
    }));

    const payload = {
      matchId,
      eventId: existing ? (existing.eventId || '') : '',
      date: validDate,
      mode: document.getElementById('em-match-mode').value,
      round,
      venue: document.getElementById('em-match-venue').value,
      comment: document.getElementById('em-match-comment').value.trim(),
      paifuUrl,
      results
    };

    try {
      const updated = await NL.api.post('updateMatch', payload, '対局結果を更新中...');
      const idx = NL.state.matches.findIndex(x => x.matchId === matchId);
      if (idx >= 0) NL.state.matches[idx] = updated;
      NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('対局結果を修正しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async deleteMatch(matchId, fromModal = false) {
    if (!NL.state.canEditMatches()) {
      NL.api.toast('対局記録の削除は管理者またはチームリーダーのみ実行できます。', 'error');
      return;
    }
    if (!confirm('この対局結果を完全に削除しますか？（順位表から即座に除外されます）')) return;
    try {
      await NL.api.post('deleteMatch', { matchId }, '対局結果を削除中...');
      NL.state.matches = NL.state.matches.filter(m => m.matchId !== matchId);
      if (fromModal) NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('対局結果を削除しました');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  }
};
