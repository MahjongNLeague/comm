/**
 * N-LEAGUE リーグ戦・個人成績画面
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

  render() {
    const el = document.getElementById('tab-league');
    if (!el) return;
    const esc = NL.state.esc;
    const { teamsRanked, playersStats, labels, matches } = NL.state.computeStats(this.mode);
    const played = playersStats.filter(p => p.games > 0);

    // 個人タイトル4冠
    const mvp = [...played].sort((a, b) => b.totalPt - a.totalPt)[0];
    const maxS = [...played].sort((a, b) => b.maxScore - a.maxScore)[0];
    const av4 = [...played].sort((a, b) => b.avoid4Rate - a.avoid4Rate || b.games - a.games)[0];
    const top2 = [...played].sort((a, b) => b.top2Rate - a.top2Rate || b.games - a.games)[0];

    const titles = [
      { label: '総合MVP', icon: '👑', player: mvp, val: mvp ? NL.state.formatPt(mvp.totalPt) : '-', cls: 'from-amber-500/20 to-yellow-500/5 border-amber-500/30' },
      { label: '最高スコア賞', icon: '💥', player: maxS, val: maxS ? maxS.maxScore.toLocaleString() + '点' : '-', cls: 'from-rose-500/20 to-pink-500/5 border-rose-500/30' },
      { label: '4着回避率賞', icon: '🛡️', player: av4, val: av4 ? av4.avoid4Rate.toFixed(1) + '%' : '-', cls: 'from-blue-500/20 to-cyan-500/5 border-blue-500/30' },
      { label: '連対率賞', icon: '🔥', player: top2, val: top2 ? top2.top2Rate.toFixed(1) + '%' : '-', cls: 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30' }
    ];

    const sortedPlayers = [...playersStats].sort((a, b) => {
      if (b.games === 0 && a.games > 0) return -1;
      if (a.games === 0 && b.games > 0) return 1;
      return (b[this.sortKey] || 0) - (a[this.sortKey] || 0);
    });

    const isAdmin = Boolean(NL.state.me && NL.state.me.isAdmin);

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
            <div class="text-sm sm:text-base font-black text-white mt-1 truncate">${t.player ? esc(t.player.name) : 'データなし'}</div>
            <div class="text-xs sm:text-sm font-black text-cyan-300 mt-0.5">${t.val}</div>
          </div>
        `).join('')}
      </div>

      ${this.mode === 'league' ? `
        <!-- チーム順位表 & 推移グラフ -->
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div class="lg:col-span-2 glass rounded-2xl p-4 space-y-2.5">
            <h3 class="font-bold text-sm text-white">チーム総合順位</h3>
            ${teamsRanked.map((t, idx) => `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border ${NL.state.me && t.teamId === NL.state.me.teamId ? 'border-cyan-500/50' : 'border-slate-800'}">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-5 text-center font-black text-xs ${idx === 0 ? 'text-amber-400' : 'text-slate-400'}">${idx + 1}</span>
                  <span class="w-1.5 h-7 rounded-full shrink-0" style="background:${esc(t.color)}"></span>
                  <div class="min-w-0">
                    <div class="font-bold text-xs sm:text-sm text-white truncate">${esc(t.icon)} ${esc(t.name)}</div>
                    <div class="text-[10px] text-slate-500">${t.games}半荘</div>
                  </div>
                </div>
                <div class="font-black text-sm shrink-0 ${t.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(t.totalPt)}</div>
              </div>
            `).join('') || '<p class="text-xs text-slate-400">チームがありません。</p>'}
          </div>

          <div class="lg:col-span-3 glass rounded-2xl p-4">
            <h3 class="font-bold text-sm text-white mb-3">チームポイント推移</h3>
            <div class="h-64 relative">
              <canvas id="league-trend-chart"></canvas>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- 個人成績テーブル -->
      <div class="glass rounded-2xl p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-bold text-sm text-white">個人成績ランキング</h3>
          <select onchange="NL.views.league.setSort(this.value)"
            class="bg-slate-900 border border-slate-700 text-xs rounded-lg px-2.5 py-1.5 text-slate-200">
            <option value="totalPt" ${this.sortKey === 'totalPt' ? 'selected' : ''}>累計Pt順</option>
            <option value="maxScore" ${this.sortKey === 'maxScore' ? 'selected' : ''}>最高点順</option>
            <option value="avoid4Rate" ${this.sortKey === 'avoid4Rate' ? 'selected' : ''}>4着回避率順</option>
            <option value="top2Rate" ${this.sortKey === 'top2Rate' ? 'selected' : ''}>連対率順</option>
            <option value="games" ${this.sortKey === 'games' ? 'selected' : ''}>半荘数順</option>
          </select>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left whitespace-nowrap">
            <thead class="text-[11px] text-slate-400 border-b border-slate-700">
              <tr>
                <th class="py-2 px-2">#</th>
                <th class="py-2 px-2">選手</th>
                <th class="py-2 px-2">チーム</th>
                <th class="py-2 px-2 text-right">半荘</th>
                <th class="py-2 px-2 text-right">累計Pt</th>
                <th class="py-2 px-2 text-right">平均着順</th>
                <th class="py-2 px-2 text-right">連対率</th>
                <th class="py-2 px-2 text-right">4着回避</th>
                <th class="py-2 px-2 text-right">最高点</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/80">
              ${sortedPlayers.map((p, idx) => {
                const t = NL.state.getTeam(p.teamId);
                return `
                  <tr class="hover:bg-slate-800/50 cursor-pointer" onclick="NL.views.teamAdmin.openPlayerDetailModal('${esc(p.playerId)}')">
                    <td class="py-2.5 px-2 font-bold text-slate-400">${idx + 1}</td>
                    <td class="py-2.5 px-2 font-bold text-white">${esc(p.name)}</td>
                    <td class="py-2.5 px-2">
                      <span class="text-[10px] px-1.5 py-0.5 rounded font-bold" style="background:${esc(t ? t.color : '#475569')}25;color:${esc(t ? t.color : '#cbd5e1')}">
                        ${esc(t ? t.shortName : '-')}
                      </span>
                    </td>
                    <td class="py-2.5 px-2 text-right font-mono">${p.games}</td>
                    <td class="py-2.5 px-2 text-right font-mono font-bold ${p.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(p.totalPt)}</td>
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
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-sm text-white">対局履歴（${matches.length}件）</h3>
          ${isAdmin ? '<span class="text-[10px] text-amber-300">管理者モード：誤登録削除可</span>' : ''}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${[...matches].reverse().slice(0, 12).map(m => `
            <div class="space-y-1">
              ${NL.views.home.renderMatchCard(m)}
              ${isAdmin ? `
                <div class="text-right">
                  <button type="button" onclick="NL.views.league.deleteMatch('${esc(m.matchId)}')"
                    class="text-[11px] text-rose-400 hover:text-rose-300 font-bold px-2 py-0.5">
                    🗑️ この対局を削除
                  </button>
                </div>
              ` : ''}
            </div>
          `).join('') || '<p class="text-xs text-slate-400">対局ログがありません。</p>'}
        </div>
      </div>
    `;

    if (this.mode === 'league') {
      this.renderChart(teamsRanked, labels);
    }
  },

  renderChart(teamsRanked, labels) {
    const canvas = document.getElementById('league-trend-chart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (NL.state.charts.leagueTrend) {
      NL.state.charts.leagueTrend.destroy();
    }
    // 運営チーム(t_admin)は対局がある場合のみグラフ表示
    const chartTeams = teamsRanked.filter(t => !(t.teamId === 't_admin' && t.games === 0));
    NL.state.charts.leagueTrend = new Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: chartTeams.map(t => ({
          label: t.shortName,
          data: t.history,
          borderColor: t.color,
          backgroundColor: t.color,
          tension: 0.25,
          borderWidth: 2.5,
          pointRadius: 3
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(148,163,184,0.1)' } },
          y: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(148,163,184,0.1)' } }
        }
      }
    });
  },

  async deleteMatch(matchId) {
    if (!confirm('この対局結果を完全に削除しますか？（順位表から即座に除外されます）')) return;
    try {
      await NL.api.post('deleteMatch', { matchId }, '対局結果を削除中...');
      NL.state.matches = NL.state.matches.filter(m => m.matchId !== matchId);
      NL.main.renderAll();
      NL.api.toast('対局結果を削除しました');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  }
};
