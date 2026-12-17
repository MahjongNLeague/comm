/**
 * N-LEAGUE ホーム（マイダッシュボード）画面（Phase 3 対応版）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.home = {
  render() {
    const el = document.getElementById('tab-home');
    if (!el || !NL.state.me) return;

    const me = NL.state.me;
    const myTeam = NL.state.getMyTeam();
    const esc = NL.state.esc;

    const leagueStats = NL.state.computeStats('league');
    const casualStats = NL.state.computeStats('casual');

    const activeTeams = leagueStats.teamsRanked.filter(t =>
      NL.state.players.some(p => p.teamId === t.teamId) || t.games > 0
    );
    let prevPt = null;
    let prevRank = 1;
    const rankedTeams = activeTeams.map((t, idx) => {
      const rank = (prevPt !== null && t.totalPt === prevPt) ? prevRank : (idx + 1);
      prevPt = t.totalPt;
      prevRank = rank;
      return { ...t, rank };
    });

    const myTeamStat = rankedTeams.find(t => t.teamId === me.teamId) || null;
    const leaderTeam = rankedTeams[0] || null;
    let diffText = '-';
    if (myTeamStat && leaderTeam) {
      if (myTeamStat.rank === 1) {
        const nextTeam = rankedTeams.find(t => t.rank > 1);
        diffText = nextTeam ? `2位と +${NL.state.round1(myTeamStat.totalPt - nextTeam.totalPt).toFixed(1)}pt` : '暫定首位';
      } else {
        diffText = `首位まで ${NL.state.round1(leaderTeam.totalPt - myTeamStat.totalPt).toFixed(1)}pt`;
      }
    }

    const myLeague = leagueStats.playersStats.find(p => p.playerId === me.playerId) || { games: 0, totalPt: 0, avgRank: 0, top2Rate: 0, avoid4Rate: 0 };
    const myCasual = casualStats.playersStats.find(p => p.playerId === me.playerId) || { games: 0, totalPt: 0, avgRank: 0 };

    const latestQ = NL.state.nanikiruQuestions[0] || null;
    const myVote = latestQ
      ? NL.state.nanikiruVotes.find(v => v.questionId === latestQ.questionId && v.playerId === me.playerId)
      : null;

    const quizTop3 = (NL.state.quizRankingTop10 || []).slice(0, 3);
    const medalIcons = ['🥇', '🥈', '🥉'];

    const nowMs = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const upcomingEvents = NL.state.events
      .filter(ev => ev.timeRange === '終日' ? ev.startMs >= todayStart.getTime() : (Number(ev.endMs) || Number(ev.startMs) || 0) >= nowMs)
      .sort((a, b) => a.startMs - b.startMs)
      .slice(0, 2);

    const recentMatches = [...NL.state.matches].reverse().slice(0, 4);

    const roleBadges = [];
    if (me.isAdmin) roleBadges.push('<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/30">👑 管理者</span>');
    if (me.teamRole === 'leader') roleBadges.push('<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-400/30">🚩 リーダー</span>');

    el.innerHTML = `
      <!-- マイチーム＆個人サマリヘッダー -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="glass rounded-2xl p-5 relative overflow-hidden" style="border-top: 4px solid ${esc(myTeam ? myTeam.color : '#38bdf8')}">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center text-2xl shrink-0">
                ${esc(myTeam ? myTeam.icon : '🀄')}
              </div>
              <div class="min-w-0">
                <div class="text-[10px] font-bold text-slate-400 tracking-widest">MY TEAM SUMMARY</div>
                <h2 class="text-lg font-black text-white truncate">${esc(myTeam ? myTeam.name : '未所属')}</h2>
                <p class="text-[11px] text-slate-400 truncate">${esc(myTeam ? myTeam.catchcopy : '')}</p>
              </div>
            </div>
            <button type="button" onclick="NL.ui.switchTab('league')" class="text-[11px] font-bold text-cyan-400 hover:underline shrink-0">全体順位 ›</button>
          </div>

          <div class="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/90 text-center">
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">現在順位</div>
              <div class="text-xl font-black text-white mt-0.5">${myTeamStat ? `${myTeamStat.rank}<span class="text-xs font-bold text-slate-400 ml-0.5">位</span>` : '-'}</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">チームPt</div>
              <div class="text-lg font-black mt-0.5 ${myTeamStat && myTeamStat.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">
                ${myTeamStat ? NL.state.formatPt(myTeamStat.totalPt) : '0.0pt'}
              </div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/75 flex flex-col justify-center">
              <div class="text-[10px] text-slate-400">順位差</div>
              <div class="text-xs font-bold text-slate-200 mt-1">${esc(diffText)}</div>
            </div>
          </div>

          ${(me.teamRole === 'leader' || me.isAdmin) ? `
            <div class="flex flex-wrap gap-2 mt-3">
              ${me.teamRole === 'leader' ? `
                <button type="button" onclick="NL.ui.switchTab('leader')"
                  class="flex-1 py-2 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-200 text-xs font-bold transition">
                  🚩 チーム管理・招待QR
                </button>
              ` : ''}
              ${me.isAdmin ? `
                <button type="button" onclick="NL.ui.switchTab('admin')"
                  class="flex-1 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-xs font-bold transition">
                  👑 管理者コンソール
                </button>
              ` : ''}
            </div>
          ` : ''}
        </div>

        <div class="glass rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-bold text-slate-400 tracking-widest">MY STATS</span>
                ${roleBadges.join('')}
              </div>
              <h2 class="text-lg font-black text-white mt-0.5 truncate">${esc(me.name)}</h2>
              <div class="text-[11px] text-slate-400 font-mono">ID: ${esc(me.jantamaId || '未登録')}</div>
            </div>
            <div class="flex flex-wrap gap-1.5 shrink-0">
              <button type="button" onclick="NL.views.teamAdmin.openPlayerDetailModal('${esc(me.playerId)}')"
                class="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-bold text-cyan-200 transition">
                📊 個人分析
              </button>
              <button type="button" onclick="NL.views.teamAdmin.openMyProfileModal()"
                class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition">
                ✏️ 編集
              </button>
            </div>
          </div>

          <div class="grid grid-cols-4 gap-2 text-center">
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">公式Pt</div>
              <div class="text-sm font-black mt-0.5 ${myLeague.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(myLeague.totalPt)}</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">平均着順</div>
              <div class="text-sm font-black text-white mt-0.5">${myLeague.games ? myLeague.avgRank.toFixed(2) : '-'}</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">連対率</div>
              <div class="text-sm font-black text-emerald-400 mt-0.5">${myLeague.games ? myLeague.top2Rate.toFixed(0) + '%' : '-'}</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/75">
              <div class="text-[10px] text-slate-400">交流戦</div>
              <div class="text-sm font-black text-slate-200 mt-0.5">${myCasual.games}対局</div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            ${me.personalityType
              ? `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30 font-bold">🔮 ${esc(me.personalityType)}</span>`
              : `<button type="button" onclick="NL.views.labo.openSub('diagnosis')" class="text-[11px] px-2.5 py-0.5 rounded-full bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 font-bold">🔮 麻雀性格診断を受ける →</button>`
            }
            ${(me.styleTags || []).map(tag => `<span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">#${esc(tag)}</span>`).join('')}
          </div>
        </div>
      </div>

      <!-- クイックアクション -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button type="button" onclick="NL.ui.switchTab('score')"
          class="p-3 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-xs shadow-lg flex items-center justify-center gap-1.5 transition">
          <span>⚡</span><span>スコア入力</span>
        </button>
        <button type="button" onclick="NL.views.labo.openSub('speedQuiz')"
          class="p-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-1.5 transition">
          <span>⏱️</span><span>60秒クイズ</span>
        </button>
        <button type="button" onclick="NL.views.labo.openSub('aiAnalyzer')"
          class="p-3 rounded-2xl bg-indigo-600/90 hover:bg-indigo-500 text-white font-black text-xs shadow-lg flex items-center justify-center gap-1.5 transition">
          <span>📸</span><span>AI牌姿解析</span>
        </button>
        <button type="button" onclick="NL.ui.switchTab('community')"
          class="p-3 rounded-2xl bg-emerald-600/90 hover:bg-emerald-500 text-white font-black text-xs shadow-lg flex items-center justify-center gap-1.5 transition">
          <span>💬</span><span>オプチャ</span>
        </button>
      </div>

      <!-- 今日の何切る & 60秒クイズ TOP3 & 直近スケジュール -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <!-- 今日の何切る -->
        <div class="glass rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="font-black text-sm text-white">🀄 今日の何切る？</span>
              ${latestQ ? (myVote
                ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">回答済</span>'
                : '<span class="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">未回答</span>') : ''}
            </div>
            <button type="button" onclick="NL.views.labo.openSub('nanikiru')" class="text-xs font-bold text-cyan-400 hover:underline">回答 ›</button>
          </div>
          ${latestQ ? `
            <div onclick="NL.views.labo.openSub('nanikiru')" class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 cursor-pointer transition space-y-1.5">
              <div class="text-[11px] text-slate-400">${esc(latestQ.publishDate)} 出題</div>
              <div class="text-sm font-bold text-white">${esc(latestQ.title)}</div>
              <p class="text-xs text-slate-400 line-clamp-2">${esc(latestQ.situation)}</p>
            </div>
          ` : '<p class="text-xs text-slate-400">出題データがありません。</p>'}
        </div>

        <!-- Phase 3: 60秒スピードクイズ TOP3 -->
        <div class="glass rounded-2xl p-4 space-y-2.5 border-amber-500/25">
          <div class="flex items-center justify-between">
            <span class="font-black text-sm text-white">🏆 60秒クイズ TOP3</span>
            <button type="button" onclick="NL.views.labo.openSub('speedQuiz')" class="text-xs font-bold text-amber-300 hover:underline">挑戦する ›</button>
          </div>
          ${quizTop3.length ? `
            <div class="space-y-1.5">
              ${quizTop3.map((r, idx) => {
                const isMe = r.playerId === me.playerId;
                return `
                  <div class="px-2.5 py-2 rounded-xl bg-slate-900/80 border ${isMe ? 'border-amber-400/50 bg-amber-500/10' : 'border-slate-800'} flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="text-sm shrink-0">${medalIcons[idx] || `${r.rank}.`}</span>
                      <div class="min-w-0">
                        <div class="text-xs font-bold text-white truncate">${esc(r.playerName)}</div>
                        <div class="text-[10px] text-slate-400 font-mono">正解${r.correctCount}問 / 最大${r.maxCombo}連</div>
                      </div>
                    </div>
                    <div class="text-sm font-black font-mono text-amber-300 shrink-0">${Number(r.score).toLocaleString()}<span class="text-[10px] font-bold ml-0.5">pt</span></div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div onclick="NL.views.labo.openSub('speedQuiz')" class="p-3 rounded-xl bg-slate-900/80 border border-dashed border-slate-700 hover:border-amber-400/50 cursor-pointer text-center space-y-1 transition">
              <div class="text-xs font-bold text-amber-300">まだ記録がありません</div>
              <div class="text-[11px] text-slate-400">最初の初代チャンピオンになろう！</div>
            </div>
          `}
        </div>

        <!-- 直近スケジュール -->
        <div class="glass rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="font-black text-sm text-white">📅 直近スケジュール</span>
            <button type="button" onclick="NL.ui.switchTab('calendar')" class="text-xs font-bold text-cyan-400 hover:underline">一覧 ›</button>
          </div>
          ${upcomingEvents.length ? upcomingEvents.map(ev => `
            <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${ev.mode === 'league' ? 'bg-blue-500/20 text-blue-300' : 'bg-emerald-500/20 text-emerald-300'}">
                    ${ev.mode === 'league' ? '公式' : (ev.mode === 'casual' ? '交流' : '予定')}
                  </span>
                  <span class="text-xs font-bold text-cyan-300">${esc(ev.dateMMDD)}(${esc(ev.weekday)}) ${esc(ev.timeRange)}</span>
                </div>
                <div class="text-xs sm:text-sm font-bold text-white truncate mt-1">${esc(ev.cleanTitle)}</div>
                ${ev.location ? `<div class="text-[11px] text-slate-400 truncate">📍 ${esc(ev.location)}</div>` : ''}
              </div>
              <a href="${esc(ev.addCalendarUrl)}" target="_blank" rel="noopener"
                class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 shrink-0">
                ＋登録
              </a>
            </div>
          `).join('') : '<p class="text-xs text-slate-400 py-2">直近の予定はまだ登録されていません。</p>'}
        </div>
      </div>

      <!-- 最新対局速報 -->
      <div class="glass rounded-2xl p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-black text-sm sm:text-base text-white">📢 最新対局速報</h3>
          <button type="button" onclick="NL.ui.switchTab('league')" class="text-xs font-bold text-cyan-400 hover:underline">成績詳細 ›</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${recentMatches.map(m => this.renderMatchCard(m, me.teamId, true)).join('') || '<p class="text-xs text-slate-400">まだ対局履歴がありません。</p>'}
        </div>
      </div>
    `;
  },

  renderMatchCard(m, highlightTeamId = '', showQuickFooter = false) {
    const esc = NL.state.esc;
    const isMyTeamInvolved = highlightTeamId && (m.results || []).some(r => r.teamId === highlightTeamId);
    const badge = m.mode === 'league'
      ? '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300">公式戦</span>'
      : '<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300">交流戦</span>';

    const firstRes = (m.results && m.results[0]) || null;
    const totalHands = (firstRes && firstRes.totalHands) ? Number(firstRes.totalHands) : null;
    const commentsCount = NL.state.getMatchComments(m.matchId).length;
    const paifuInfo = NL.state.parsePaifuInfo(m.paifuUrl);

    const rows = (m.results || []).map(r => {
      const p = NL.state.getPlayer(r.playerId);
      const t = NL.state.getTeam(r.teamId);
      const isMe = NL.state.me && r.playerId === NL.state.me.playerId;
      const hasAgari = r.agari !== null && r.agari !== undefined && r.agari !== '';
      const hasHouju = r.houju !== null && r.houju !== undefined && r.houju !== '';
      const statChip = (hasAgari || hasHouju)
        ? `<span class="text-[9px] text-slate-400 font-mono ml-1">(${hasAgari ? `和${r.agari}` : ''}${hasAgari && hasHouju ? '/' : ''}${hasHouju ? `銃${r.houju}` : ''})</span>`
        : '';

      return `
        <div class="flex items-center justify-between text-xs py-1 ${isMe ? 'bg-cyan-500/10 -mx-1.5 px-1.5 rounded' : ''}">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="w-4 font-black ${r.rank === 1 ? 'text-amber-400' : 'text-slate-500'}">${r.rank}</span>
            <span class="font-bold text-slate-100 truncate">${esc(p ? p.name : '退会/不明')}</span>
            <span class="text-[10px] px-1 rounded shrink-0" style="background:${esc(t ? t.color : '#64748b')}25;color:${esc(t ? t.color : '#94a3b8')}">${esc(t ? t.shortName : '-')}</span>
            ${statChip}
          </div>
          <div class="font-mono shrink-0">
            <span class="text-slate-400 mr-2">${Number(r.score).toLocaleString()}</span>
            <span class="font-bold ${r.pt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(r.pt)}</span>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="p-3.5 rounded-xl bg-slate-900/80 border ${isMyTeamInvolved ? 'border-cyan-500/40' : 'border-slate-800'} space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            ${badge}
            <span class="font-bold text-xs text-white truncate">${esc(m.round)}</span>
            ${totalHands ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono shrink-0">全${totalHands}局</span>` : ''}
          </div>
          <span class="text-[10px] text-slate-400 shrink-0">${esc(m.date)} ・ ${esc(m.venue)}</span>
        </div>
        <div class="divide-y divide-slate-800/70">${rows}</div>
        ${m.comment ? `<p class="text-[11px] text-slate-300 bg-slate-800/60 rounded-lg px-2.5 py-1.5 whitespace-pre-line break-words leading-relaxed">💬 ${esc(m.comment)}</p>` : ''}

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>
            ${(!paifuInfo.empty && paifuInfo.valid) ? `
              <a href="${esc(m.paifuUrl)}" target="_blank" rel="noopener"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-[11px] font-bold text-indigo-200 transition">
                <span>🀄</span><span>${esc(paifuInfo.platform)}牌譜 ↗</span>
              </a>
            ` : ''}
          </div>
          ${showQuickFooter ? `
            <button type="button" onclick="NL.views.league.openMatchDetailModal('${esc(m.matchId)}')"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300 transition">
              <span>💬 詳細・感想</span>
              <span class="px-1.5 py-0.2 rounded-full bg-slate-950 text-cyan-300 font-mono text-[10px]">${commentsCount}</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }
};
