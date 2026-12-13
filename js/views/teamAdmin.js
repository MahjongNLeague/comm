/**
 * N-LEAGUE 交流・ディレクトリ・レギュレーション・プロフィール・リーダー/管理者コンソール（Phase 0 対応版）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.teamAdmin = {
  /* ==================== 共通ヘルパー ==================== */
  normalizeTags(raw) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) list = parsed;
        } catch (_) {
          list = trimmed.split(/[,、]/);
        }
      } else {
        list = trimmed.split(/[,、]/);
      }
    }
    const seen = {};
    const out = [];
    list.forEach(item => {
      const t = String(item || '').trim().slice(0, 24);
      if (t && !seen[t]) {
        seen[t] = true;
        out.push(t);
      }
    });
    return out.slice(0, 10);
  },

  normalizeCompareName(name) {
    return String(name || '').replace(/[\s\u3000]+/g, '').toLowerCase();
  },

  /* ==================== 1. 交流（LINEオープンチャット） ==================== */
  renderCommunity() {
    const el = document.getElementById('tab-community');
    if (!el) return;
    const esc = NL.state.esc;
    const s = NL.state.settings || {};
    const isAdmin = Boolean(NL.state.me && NL.state.me.isAdmin);
    const casualMatches = NL.state.matches.filter(m => m.mode === 'casual').reverse().slice(0, 6);

    el.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="text-xl font-black text-white">💬 交流・LINEオープンチャット</h2>
          <p class="text-xs text-slate-400 mt-0.5">卓立て募集・雑談・対局後の感想戦は公式オープンチャットで行います。</p>
        </div>

        <div class="glass rounded-2xl p-5 border-emerald-500/30 space-y-4">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-2xl">💬</div>
            <div>
              <div class="text-[11px] font-bold text-emerald-300">OFFICIAL LINE OPENCHAT</div>
              <h3 class="text-base sm:text-lg font-black text-white">N-LEAGUE 公式オープンチャット</h3>
            </div>
          </div>

          ${s.openChatNote ? `<p class="text-xs text-slate-300 bg-slate-900/80 p-3 rounded-xl border border-slate-800">${esc(s.openChatNote)}</p>` : ''}

          ${s.openChatPass ? `
            <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-900 border border-slate-700">
              <div>
                <div class="text-[10px] text-slate-400 font-bold">参加パスワード（メンバー限定）</div>
                <div class="text-sm font-black font-mono text-amber-300 tracking-wider">${esc(s.openChatPass)}</div>
              </div>
              <button type="button" onclick="NL.api.copyText('${esc(s.openChatPass)}', '参加パスワードをコピーしました！')"
                class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200">
                📋 コピー
              </button>
            </div>
          ` : ''}

          ${s.openChatUrl ? `
            <div class="flex flex-wrap gap-2">
              <a href="${esc(s.openChatUrl)}" target="_blank" rel="noopener"
                class="flex-1 min-w-[200px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm text-center shadow-lg transition">
                LINEオープンチャットを開く ↗
              </a>
              <button type="button" onclick="NL.api.copyText('${esc(s.openChatUrl)}', 'オープンチャットURLをコピーしました！')"
                class="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
                URLコピー
              </button>
            </div>
          ` : `
            <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200">
              オープンチャットのURLがまだ設定されていません。${isAdmin ? '管理者コンソールの「サイト設定」から登録できます。' : '管理者へお問い合わせください。'}
            </div>
          `}
        </div>

        <!-- 交流戦の直近ログ -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-black text-sm text-white">🀄 最近の交流戦ログ</h3>
            <button type="button" onclick="NL.ui.switchTab('score')" class="text-xs font-bold text-cyan-400 hover:underline">結果を記録する ›</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${casualMatches.map(m => NL.views.home.renderMatchCard(m)).join('') || '<p class="text-xs text-slate-400">まだ交流戦の記録がありません。</p>'}
          </div>
        </div>
      </div>
    `;
  },

  /* ==================== 2. チーム・選手ディレクトリ ==================== */
  renderDirectory() {
    const el = document.getElementById('tab-directory');
    if (!el) return;
    const esc = NL.state.esc;
    const { teamsRanked } = NL.state.computeStats('league');
    const ptMap = {};
    teamsRanked.forEach(t => { ptMap[t.teamId] = t.totalPt; });

    el.innerHTML = `
      <div class="space-y-4">
        <div>
          <h2 class="text-xl font-black text-white">👥 チーム・選手一覧</h2>
          <p class="text-xs text-slate-400 mt-0.5">選手をタップすると雀魂ID・診断タイプ・個人成績を確認できます。</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${NL.state.teams.map(t => {
            const members = NL.state.players.filter(p => p.teamId === t.teamId);
            const pt = ptMap[t.teamId] || 0;
            const canManage = NL.state.isLeaderOf(t.teamId);
            return `
              <div class="glass rounded-2xl overflow-hidden flex flex-col">
                <div class="p-4 border-b border-slate-800" style="border-top: 4px solid ${esc(t.color)}">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="text-2xl">${esc(t.icon)}</span>
                      <div class="min-w-0">
                        <h3 class="font-black text-white text-sm sm:text-base truncate">${esc(t.name)}</h3>
                        <span class="text-[11px] font-bold" style="color:${esc(t.color)}">${esc(t.shortName)}</span>
                      </div>
                    </div>
                    <div class="font-black text-sm shrink-0 ${pt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${NL.state.formatPt(pt)}</div>
                  </div>
                  ${t.catchcopy ? `<p class="text-xs font-bold text-slate-300 mt-2">${esc(t.catchcopy)}</p>` : ''}
                  ${t.description ? `<p class="text-[11px] text-slate-400 mt-1">${esc(t.description)}</p>` : ''}
                </div>

                <div class="p-3.5 space-y-2 flex-1">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-slate-400">所属メンバー（${members.length}名）</span>
                    ${canManage ? `
                      <button type="button" onclick="NL.views.teamAdmin.openTeamEditModal('${esc(t.teamId)}')"
                        class="text-[11px] font-bold text-cyan-400 hover:underline">✏️ チーム編集</button>
                    ` : ''}
                  </div>
                  ${members.map(p => {
                    const tags = this.normalizeTags(p.styleTags);
                    return `
                      <button type="button" onclick="NL.views.teamAdmin.openPlayerDetailModal('${esc(p.playerId)}')"
                        class="w-full text-left p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 flex items-center justify-between gap-2 transition">
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5">
                            <span class="font-bold text-xs sm:text-sm text-white truncate">${esc(p.name)}</span>
                            ${p.teamRole === 'leader' ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">LEADER</span>' : ''}
                            ${p.isAdmin ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">ADMIN</span>' : ''}
                          </div>
                          <div class="flex flex-wrap gap-1 mt-1">
                            ${p.personalityType ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">🔮 ${esc(p.personalityType)}</span>` : ''}
                            ${tags.map(tag => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">#${esc(tag)}</span>`).join('')}
                          </div>
                        </div>
                        <span class="text-xs text-slate-500 shrink-0">›</span>
                      </button>
                    `;
                  }).join('') || '<p class="text-xs text-slate-500">まだメンバーがいません。</p>'}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  /* ==================== 3. 公式レギュレーション（管理者編集可） ==================== */
  renderRegulations() {
    const el = document.getElementById('tab-regulations');
    if (!el) return;
    const esc = NL.state.esc;
    const isAdmin = Boolean(NL.state.me && NL.state.me.isAdmin);
    const regs = NL.state.regulations || [];

    el.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-xl font-black text-white">📜 N-LEAGUE 公式レギュレーション</h2>
            <p class="text-xs text-slate-400 mt-0.5">最新の規約・ルールです（更新時は自動的に変更履歴が保存されます）。</p>
          </div>
          ${isAdmin ? `
            <button type="button" onclick="NL.views.teamAdmin.openRegulationModal()"
              class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow">
              ＋ 条項を追加
            </button>
          ` : ''}
        </div>

        <div class="space-y-3">
          ${regs.map(r => `
            <div class="glass rounded-2xl p-4 sm:p-5 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 mb-1">${esc(r.category)}</span>
                  <h3 class="text-base font-black text-white">${esc(r.title)}</h3>
                </div>
                ${isAdmin ? `
                  <div class="flex gap-1.5 shrink-0">
                    <button type="button" onclick="NL.views.teamAdmin.openRegulationModal('${esc(r.regId)}')"
                      class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200">✏️ 編集</button>
                    <button type="button" onclick="NL.views.teamAdmin.deleteRegulation('${esc(r.regId)}')"
                      class="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-bold text-rose-300">削除</button>
                  </div>
                ` : ''}
              </div>
              <div class="text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed bg-slate-900/60 p-3.5 rounded-xl border border-slate-800/80">${esc(r.body)}</div>
              <div class="text-[10px] text-slate-500 text-right">最終更新: ${esc(r.updatedAt)}（${esc(r.updatedBy)}）</div>
            </div>
          `).join('') || '<div class="glass rounded-2xl p-6 text-center text-xs text-slate-400">レギュレーションが登録されていません。</div>'}
        </div>
      </div>
    `;
  },

  openRegulationModal(regId = '') {
    const esc = NL.state.esc;
    const target = regId ? NL.state.regulations.find(r => r.regId === regId) : null;
    NL.ui.openModal(target ? '✏️ レギュレーションを編集' : '＋ レギュレーション条項を追加', `
      <form onsubmit="NL.views.teamAdmin.submitRegulation(event, '${esc(regId)}')" class="space-y-3.5">
        <div class="grid grid-cols-3 gap-2.5">
          <div class="col-span-2">
            <label class="block text-xs font-bold text-slate-300 mb-1">カテゴリ *</label>
            <input id="reg-cat" required value="${esc(target ? target.category : '基本ルール')}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">表示順</label>
            <input id="reg-order" type="number" value="${target ? target.sortOrder : (NL.state.regulations.length + 1)}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">タイトル *</label>
          <input id="reg-title" required value="${esc(target ? target.title : '')}" placeholder="例：遅刻・代打ち規定"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">本文 *</label>
          <textarea id="reg-body" rows="7" required placeholder="箇条書きなどでルール内容を記載"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white leading-relaxed">${esc(target ? target.body : '')}</textarea>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm">
          保存する（旧版は履歴へ退避）
        </button>
      </form>
    `);
  },

  async submitRegulation(e, regId) {
    e.preventDefault();
    const payload = {
      regId: regId || '',
      sortOrder: Number(document.getElementById('reg-order').value || 10),
      category: document.getElementById('reg-cat').value.trim(),
      title: document.getElementById('reg-title').value.trim(),
      body: document.getElementById('reg-body').value.trim()
    };
    try {
      const saved = await NL.api.post('upsertRegulation', payload, 'レギュレーションを更新中...');
      const idx = NL.state.regulations.findIndex(r => r.regId === saved.regId);
      if (idx >= 0) NL.state.regulations[idx] = saved;
      else NL.state.regulations.push(saved);
      NL.state.regulations.sort((a, b) => a.sortOrder - b.sortOrder);
      NL.ui.closeModal();
      this.renderRegulations();
      NL.api.toast('レギュレーションを保存しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async deleteRegulation(regId) {
    if (!confirm('この条項を削除しますか？（削除前の内容はスプレッドシート履歴へ残ります）')) return;
    try {
      await NL.api.post('deleteRegulation', { regId }, '削除中...');
      NL.state.regulations = NL.state.regulations.filter(r => r.regId !== regId);
      this.renderRegulations();
      NL.api.toast('条項を削除しました');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 4. リーダー専用チーム管理 ==================== */
  renderLeader() {
    const el = document.getElementById('tab-leader');
    if (!el || !NL.state.me) return;
    const esc = NL.state.esc;
    const myTeam = NL.state.getMyTeam();

    if (!myTeam || !NL.state.isLeaderOf(myTeam.teamId)) {
      el.innerHTML = `<div class="glass rounded-2xl p-6 text-center text-xs text-slate-400">リーダー権限がありません。</div>`;
      return;
    }

    const inviteUrl = NL.state.buildTeamInviteUrl(myTeam);
    const members = NL.state.players.filter(p => p.teamId === myTeam.teamId);

    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-[10px] font-black text-blue-300 tracking-widest">LEADER CONSOLE</span>
            <h2 class="text-xl font-black text-white">🚩 ${esc(myTeam.icon)} ${esc(myTeam.name)} 管理</h2>
          </div>
          <button type="button" onclick="NL.views.teamAdmin.openTeamEditModal('${esc(myTeam.teamId)}')"
            class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow">
            ✏️ チーム情報を編集
          </button>
        </div>

        <!-- メンバー招待URL・QRコード -->
        <div class="glass rounded-2xl p-5 border-blue-500/30 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-black text-sm sm:text-base text-white">📲 メンバー登録用URL・QRコード</h3>
              <p class="text-xs text-slate-400 mt-0.5">新規メンバーに共有すると、自チーム専用の登録画面が開きます。</p>
            </div>
            <button type="button" onclick="NL.views.teamAdmin.regenerateTeamInvite('${esc(myTeam.teamId)}')"
              class="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
              🔄 招待URLを再発行（旧URL失効）
            </button>
          </div>

          <div class="flex flex-col sm:flex-row items-center gap-4">
            <div id="leader-team-qr" class="shrink-0"></div>
            <div class="flex-1 w-full space-y-2.5">
              <input type="text" readonly value="${esc(inviteUrl)}"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono" />
              <button type="button" onclick="NL.api.copyText('${esc(inviteUrl)}', 'メンバー登録用URLをコピーしました！')"
                class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black">
                📋 メンバー登録用URLをコピー
              </button>
            </div>
          </div>
        </div>

        <!-- 自チームメンバー管理（雀魂IDの代理変更対応） -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 class="font-black text-sm sm:text-base text-white">👥 自チームメンバー管理（${members.length}名）</h3>
            <p class="text-xs text-slate-400 mt-0.5">雀魂を始めたメンバーのID変更（誕生日→雀魂ID）や名前・タグ更新を代理で行えます。</p>
          </div>
          <div class="space-y-2">
            ${members.map(p => `
              <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-bold text-sm text-white">${esc(p.name)}</span>
                    ${p.teamRole === 'leader' ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">LEADER</span>' : ''}
                  </div>
                  <div class="text-xs text-slate-400 font-mono">ID: ${esc(p.jantamaId)}</div>
                </div>
                <div class="flex gap-1.5">
                  <button type="button" onclick="NL.views.teamAdmin.openMemberEditModal('${esc(p.playerId)}')"
                    class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300">
                    ✏️ 編集（ID変更可）
                  </button>
                  ${p.playerId !== NL.state.me.playerId && p.teamRole !== 'leader' && !p.isAdmin ? `
                    <button type="button" onclick="NL.views.teamAdmin.removeMember('${esc(p.playerId)}', '${esc(p.name)}')"
                      class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300">
                      除籍
                    </button>
                  ` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    NL.state.renderQr(document.getElementById('leader-team-qr'), inviteUrl, 160);
  },

  /* ==================== 5. 管理者コンソール（最大4名） ==================== */
  renderAdmin() {
    const el = document.getElementById('tab-admin');
    if (!el || !NL.state.me || !NL.state.me.isAdmin) {
      if (el) el.innerHTML = `<div class="glass rounded-2xl p-6 text-center text-xs text-slate-400">管理者権限が必要です。</div>`;
      return;
    }

    const esc = NL.state.esc;
    const s = NL.state.settings || {};
    const adm = NL.state.adminSettings || {};
    const invites = [...(NL.state.leaderInvites || [])].reverse();

    el.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-[10px] font-black text-amber-300 tracking-widest">ADMIN CONSOLE</span>
            <h2 class="text-xl font-black text-white">👑 N-LEAGUE 管理者コンソール</h2>
          </div>
          <button type="button" onclick="NL.ui.switchTab('regulations')"
            class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold">
            📜 レギュレーション編集へ ›
          </button>
        </div>

        <!-- 1) リーダー登録用URLの払い出し -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 class="font-black text-sm sm:text-base text-white">🚩 リーダー登録用URLの払い出し（使い捨て）</h3>
            <p class="text-xs text-slate-400 mt-0.5">チーム設立を許可するリーダーへ専用URL/QRを発行します。1回登録すると自動で無効化されます。</p>
          </div>
          <form onsubmit="NL.views.teamAdmin.issueLeaderInvite(event)" class="flex flex-wrap gap-2">
            <input id="adm-ldr-memo" type="text" placeholder="メモ（例：〇〇チーム 佐藤さん向け）"
              class="flex-1 min-w-[200px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
            <button type="submit" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-black shadow">
              ＋ リーダーURLを発行
            </button>
          </form>

          <div class="space-y-2 max-h-72 overflow-y-auto pr-1">
            ${invites.map(inv => {
              const url = NL.state.buildLeaderInviteUrl(inv.token);
              const badge = inv.status === 'unused'
                ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">未使用</span>'
                : (inv.status === 'used'
                  ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-700 text-slate-300">登録済</span>'
                  : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">失効</span>');
              return `
                <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      ${badge}
                      <span class="text-xs font-bold text-white truncate">${esc(inv.memo || '（メモなし）')}</span>
                    </div>
                    <div class="text-[10px] text-slate-500 mt-0.5">発行: ${esc(inv.issuedAt)} / ${esc(inv.issuedBy)}</div>
                  </div>
                  ${inv.status === 'unused' ? `
                    <div class="flex gap-1.5">
                      <button type="button" onclick="NL.views.teamAdmin.openQrModal('🚩 リーダー登録用QRコード', '${esc(url)}', '${esc(inv.memo || 'チーム設立・リーダー登録用URL')}')"
                        class="px-2.5 py-1.5 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 text-blue-200 text-xs font-bold">QR表示</button>
                      <button type="button" onclick="NL.api.copyText('${esc(url)}', 'リーダー登録URLをコピーしました！')"
                        class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">コピー</button>
                      <button type="button" onclick="NL.views.teamAdmin.revokeLeaderInvite('${esc(inv.token)}')"
                        class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold">失効</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('') || '<p class="text-xs text-slate-500">まだ発行履歴がありません。</p>'}
          </div>
        </div>

        <!-- 2) 管理者登録用URL（最大4名） -->
        <div class="glass rounded-2xl p-4 sm:p-5 border-amber-500/30 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-black text-sm sm:text-base text-white">👑 管理者登録用URL（現在 ${s.adminCount || 0} / 最大 ${s.maxAdmins || 4} 名）</h3>
              <p class="text-xs text-slate-400 mt-0.5">最大4名に達している場合、URLへアクセスしても自動でエラーブロックされます。</p>
            </div>
            <button type="button" onclick="NL.views.teamAdmin.regenerateAdminToken()"
              class="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
              🔄 URL再発行（旧URL失効）
            </button>
          </div>
          <div class="flex flex-wrap gap-2">
            <input type="text" readonly value="${esc(adm.adminRegisterUrl || '')}"
              class="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono" />
            <button type="button" onclick="NL.api.copyText('${esc(adm.adminRegisterUrl || '')}', '管理者登録用URLをコピーしました！')"
              class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">コピー</button>
            <button type="button" onclick="NL.views.teamAdmin.openQrModal('👑 管理者登録用QRコード', '${esc(adm.adminRegisterUrl || '')}', '最大4名まで登録可能です（共有注意）')"
              class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">QR</button>
          </div>
        </div>

        <!-- 3) 全メンバー管理（ID代理変更・チーム移動・管理者フラグ・PIN 0000 初期化） -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 class="font-black text-sm sm:text-base text-white">🛠️ 全メンバー管理（${NL.state.players.length}名）</h3>
          <p class="text-xs text-slate-400">全メンバーの雀魂ID変更・チーム移動・管理者権限（最大4名）・PIN初期化（0000）を行えます。</p>
          <div class="space-y-2 max-h-96 overflow-y-auto pr-1">
            ${NL.state.players.map(p => {
              const t = NL.state.getTeam(p.teamId);
              return `
                <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-bold text-xs sm:text-sm text-white">${esc(p.name)}</span>
                      <span class="text-[10px] px-1.5 py-0.5 rounded font-bold" style="background:${esc(t ? t.color : '#475569')}25;color:${esc(t ? t.color : '#cbd5e1')}">${esc(t ? t.shortName : '-')}</span>
                      ${p.teamRole === 'leader' ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">LEADER</span>' : ''}
                      ${p.isAdmin ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">ADMIN</span>' : ''}
                      ${p.pinResetRequired ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">PIN初期化中</span>' : ''}
                    </div>
                    <div class="text-[11px] text-slate-400 font-mono">ID: ${esc(p.jantamaId)}</div>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="NL.views.teamAdmin.openMemberEditModal('${esc(p.playerId)}')"
                      class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300">編集</button>
                    <button type="button" onclick="NL.views.teamAdmin.resetPlayerPin('${esc(p.playerId)}', '${esc(p.name)}')"
                      class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-xs font-bold text-amber-300">PIN初期化</button>
                    <button type="button" onclick="NL.views.teamAdmin.toggleAdminFlag('${esc(p.playerId)}', ${!p.isAdmin}, '${esc(p.name)}')"
                      class="px-2.5 py-1.5 rounded-lg ${p.isAdmin ? 'bg-slate-700 text-slate-300' : 'bg-purple-500/20 text-purple-200'} text-xs font-bold">
                      ${p.isAdmin ? '管理者解除' : '管理者付与'}
                    </button>
                    ${p.playerId !== NL.state.me.playerId ? `
                      <button type="button" onclick="NL.views.teamAdmin.removeMember('${esc(p.playerId)}', '${esc(p.name)}')"
                        class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300">除籍</button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 4) サイト共通設定（Settingsシート一括編集） -->
        <form onsubmit="NL.views.teamAdmin.submitSettings(event)" class="glass rounded-2xl p-4 sm:p-5 space-y-3.5">
          <h3 class="font-black text-sm sm:text-base text-white">⚙️ サイト共通設定（Settingsシート連動）</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">LINEオープンチャット URL</label>
              <input id="set-oc-url" type="url" value="${esc(s.openChatUrl || '')}" placeholder="https://line.me/ti/g2/..."
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">LINEオープンチャット パスワード</label>
              <input id="set-oc-pass" type="text" value="${esc(s.openChatPass || '')}" placeholder="参加コード"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-400 mb-1">オープンチャット案内メモ</label>
            <input id="set-oc-note" type="text" value="${esc(s.openChatNote || '')}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">Googleカレンダー ID</label>
              <input id="set-cal-id" type="text" value="${esc(adm.calendarId || '')}" placeholder="xxxx@group.calendar.google.com"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">個人カレンダー一括購読 URL</label>
              <input id="set-cal-sub" type="url" value="${esc(s.calendarSubscribeUrl || '')}" placeholder="https://calendar.google.com/..."
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white" />
            </div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="col-span-2">
              <label class="block text-xs font-bold text-slate-400 mb-1">牌画像ベースパス</label>
              <input id="set-tile-base" type="text" value="${esc(s.tileBaseUrl || './assets/tiles/')}"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">画像拡張子</label>
              <input id="set-tile-ext" type="text" value="${esc(s.tileExt || '.png')}"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">曜日バックアップ</label>
              <select id="set-bk-en" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                <option value="TRUE" ${adm.backupEnabled ? 'selected' : ''}>有効 (TRUE)</option>
                <option value="FALSE" ${!adm.backupEnabled ? 'selected' : ''}>停止 (FALSE)</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">
                Gemini APIキー（任意・何切るAI生成用） ${adm.hasGeminiApiKey ? '<span class="text-emerald-400">※設定済</span>' : '<span class="text-slate-500">※未設定(Pool出題)</span>'}
              </label>
              <input id="set-gemini-key" type="password" placeholder="変更時のみ入力（空欄なら現状維持）"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-400 mb-1">バックアップ先ドライブフォルダID（任意）</label>
              <input id="set-bk-folder" type="text" value="${esc(adm.backupFolderId || '')}" placeholder="空欄なら自動作成"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
            </div>
          </div>
          <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm shadow-lg">
            💾 設定をスプレッドシートへ保存
          </button>
        </form>
      </div>
    `;
  },

  /* ==================== モーダル群（プロフィール・PIN変更・チーム・選手・QR） ==================== */

  openMyProfileModal() {
    const me = NL.state.me;
    if (!me) return;
    const esc = NL.state.esc;
    const directUrl = NL.state.buildDirectAccessUrl();

    // state.me と state.players の両方から確実に既存タグを復元（初回編集時の消失防止）
    const meInPlayers = NL.state.getPlayer ? NL.state.getPlayer(me.playerId) : null;
    const resolvedTags = this.normalizeTags(
      (me.styleTags && me.styleTags.length > 0)
        ? me.styleTags
        : (meInPlayers && meInPlayers.styleTags ? meInPlayers.styleTags : me.styleTags)
    );
    me.styleTags = resolvedTags;
    if (meInPlayers) meInPlayers.styleTags = resolvedTags;

    NL.ui.openModal('✏️ マイプロフィール編集', `
      <div class="space-y-5">
        <!-- 1. 基本プロフィール編集 -->
        <form onsubmit="NL.views.teamAdmin.submitMyProfile(event)" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">表示名 *</label>
            <input id="my-prof-name" required value="${esc(me.name)}"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">雀風タグ（カンマ区切り）</label>
            <input id="my-prof-tags" value="${esc(resolvedTags.join(', '))}" placeholder="例：攻撃型, 門前派"
              class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
          </div>
          <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1 text-xs">
            <div class="text-slate-400">登録済み ID（8〜9桁）：<strong class="text-white font-mono">${esc(me.jantamaId)}</strong></div>
            <p class="text-[11px] text-slate-500">※雀魂IDの変更はチームリーダーまたは管理者へご依頼ください。</p>
          </div>
          <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
            プロフィールを更新する
          </button>
        </form>

        <!-- 2. 本人による4桁PIN変更 -->
        <form onsubmit="NL.views.teamAdmin.submitChangePin(event)" class="pt-4 border-t border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-black text-amber-300">🔐 ログイン用4桁PINの変更</div>
            ${me.pinResetRequired ? '<span class="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">現在: 0000（要変更）</span>' : ''}
          </div>
          ${me.pinResetRequired ? `
            <p class="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
              PINが初期化されています。「現在のPIN」に <strong class="font-mono">0000</strong> を入力し、新しい4桁PINへ変更してください。
            </p>
          ` : ''}
          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block text-[10px] font-bold text-slate-400 mb-1">現在のPIN</label>
              <input id="my-pin-cur" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}"
                placeholder="${me.pinResetRequired ? '0000' : '4桁'}"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-sm text-center text-white font-mono" />
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-400 mb-1">新しいPIN</label>
              <input id="my-pin-new" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}"
                placeholder="0000以外"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-sm text-center text-white font-mono" />
            </div>
            <div>
              <label class="block text-[10px] font-bold text-slate-400 mb-1">新しいPIN(確認)</label>
              <input id="my-pin-conf" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}"
                placeholder="再入力"
                class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-sm text-center text-white font-mono" />
            </div>
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-black">
            4桁PINを変更する
          </button>
        </form>

        <!-- 3. 専用ダイレクトアクセスURL -->
        <div class="pt-4 border-t border-slate-800 space-y-2">
          <div class="text-xs font-bold text-emerald-300">🔑 あなたの専用ダイレクトアクセスURL</div>
          <button type="button" onclick="NL.api.copyText('${esc(directUrl)}', '専用アクセスURLをコピーしました！')"
            class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
            📋 専用アクセスURLをコピー
          </button>
        </div>
      </div>
    `);
  },

  async submitMyProfile(e) {
    e.preventDefault();
    const me = NL.state.me;
    const name = document.getElementById('my-prof-name').value.trim();
    if (!name) {
      NL.api.toast('表示名を入力してください。', 'error');
      return;
    }

    // 表示名の重複事前チェック（自分自身は除外）
    const normNew = this.normalizeCompareName(name);
    const dup = (NL.state.players || []).some(p =>
      p.playerId !== me.playerId && this.normalizeCompareName(p.name) === normNew
    );
    if (dup) {
      NL.api.toast('同じ表示名のメンバーがすでに登録されています。別の表示名を入力してください。', 'error');
      return;
    }

    const styleTags = this.normalizeTags(document.getElementById('my-prof-tags').value);
    try {
      const updated = await NL.api.post('updateMyProfile', { name, styleTags }, 'プロフィールを更新中...');
      NL.state.me.name = updated.name;
      NL.state.me.styleTags = this.normalizeTags(updated.styleTags);
      const p = NL.state.getPlayer(NL.state.me.playerId);
      if (p) {
        p.name = updated.name;
        p.styleTags = NL.state.me.styleTags;
      }
      NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('プロフィールを更新しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async submitChangePin(e) {
    e.preventDefault();
    const currentPin = document.getElementById('my-pin-cur').value.trim();
    const newPin = document.getElementById('my-pin-new').value.trim();
    const confirmPin = document.getElementById('my-pin-conf').value.trim();

    if (!/^\d{4}$/.test(currentPin)) {
      NL.api.toast('現在の4桁PINを半角数字で入力してください。', 'error');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      NL.api.toast('新しい4桁PINを半角数字で入力してください。', 'error');
      return;
    }
    if (newPin === '0000') {
      NL.api.toast('「0000」以外の4桁PINを設定してください。', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      NL.api.toast('新しいPIN（確認）が一致しません。', 'error');
      return;
    }
    if (currentPin === newPin) {
      NL.api.toast('現在と異なる4桁PINを入力してください。', 'error');
      return;
    }

    try {
      await NL.api.post('changeMyPin', { currentPin, newPin, confirmPin }, 'PINを変更中...');
      if (NL.state.me) NL.state.me.pinResetRequired = false;
      const p = NL.state.getPlayer(NL.state.me.playerId);
      if (p) p.pinResetRequired = false;
      document.getElementById('my-pin-cur').value = '';
      document.getElementById('my-pin-new').value = '';
      document.getElementById('my-pin-conf').value = '';
      NL.api.toast('ログイン用4桁PINを変更しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  openPlayerDetailModal(playerId) {
    const p = NL.state.getPlayer(playerId);
    if (!p) return;
    const esc = NL.state.esc;
    const t = NL.state.getTeam(p.teamId);
    const leagueStat = NL.state.computeStats('league').playersStats.find(x => x.playerId === playerId);
    const casualStat = NL.state.computeStats('casual').playersStats.find(x => x.playerId === playerId);
    const canEdit = NL.state.isLeaderOf(p.teamId);
    const tags = this.normalizeTags(p.styleTags);
    const sc = p.personalityScores || {};

    NL.ui.openModal('👤 選手プロフィール', `
      <div class="space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-bold px-2 py-0.5 rounded" style="background:${esc(t ? t.color : '#64748b')}25;color:${esc(t ? t.color : '#cbd5e1')}">
              ${esc(t ? `${t.icon} ${t.name}` : '未所属')}
            </span>
            <h4 class="text-xl font-black text-white mt-1">${esc(p.name)}</h4>
            <div class="text-xs text-slate-400 font-mono">雀魂ID: ${esc(p.jantamaId || '未登録')}</div>
          </div>
          ${canEdit ? `
            <button type="button" onclick="NL.views.teamAdmin.openMemberEditModal('${esc(p.playerId)}')"
              class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300">✏️ 編集</button>
          ` : ''}
        </div>

        ${p.personalityType ? `
          <div class="p-3 rounded-xl bg-purple-500/15 border border-purple-500/30 text-xs text-purple-200 space-y-1">
            <div>
              🔮 麻雀性格診断：<strong class="text-white text-sm ml-1">${esc(p.personalityType)}</strong>
              ${sc.work ? `<span class="text-[11px] text-purple-300 ml-1">（${esc(sc.work)}）</span>` : ''}
            </div>
            ${sc.code ? `<div class="text-[11px] font-mono text-cyan-300">タイプ軸：${esc(String(sc.code).split('').join(' × '))}</div>` : ''}
          </div>
        ` : ''}

        <div>
          <div class="text-xs font-bold text-slate-400 mb-1.5">雀風タグ</div>
          <div class="flex flex-wrap gap-1.5">
            ${tags.map(tag => `<span class="text-xs px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-200">#${esc(tag)}</span>`).join('') || '<span class="text-xs text-slate-500">なし</span>'}
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-center">
          <div class="p-3 rounded-xl bg-slate-900">
            <div class="text-[11px] text-slate-400">公式戦トータル</div>
            <div class="text-lg font-black ${leagueStat && leagueStat.totalPt >= 0 ? 'text-cyan-400' : 'text-rose-400'}">${leagueStat ? NL.state.formatPt(leagueStat.totalPt) : '0.0pt'}</div>
            <div class="text-[11px] text-slate-500">${leagueStat ? `${leagueStat.games}半荘 / 平均${leagueStat.games ? leagueStat.avgRank.toFixed(2) : '-'}着` : '0半荘'}</div>
          </div>
          <div class="p-3 rounded-xl bg-slate-900">
            <div class="text-[11px] text-slate-400">交流戦トータル</div>
            <div class="text-lg font-black ${casualStat && casualStat.totalPt >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${casualStat ? NL.state.formatPt(casualStat.totalPt) : '0.0pt'}</div>
            <div class="text-[11px] text-slate-500">${casualStat ? `${casualStat.games}半荘` : '0半荘'}</div>
          </div>
        </div>
      </div>
    `);
  },

  openTeamEditModal(teamId) {
    const t = NL.state.getTeam(teamId);
    if (!t) return;
    const esc = NL.state.esc;
    NL.ui.openModal('✏️ チーム情報を編集', `
      <form onsubmit="NL.views.teamAdmin.submitTeamEdit(event, '${esc(teamId)}')" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">チーム名 *</label>
          <input id="et-name" required value="${esc(t.name)}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">略称(〜4文字)*</label>
            <input id="et-short" required maxlength="4" value="${esc(t.shortName)}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white uppercase" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">カラー</label>
            <input id="et-color" type="color" value="${esc(t.color)}" class="w-full h-10 bg-slate-900 border border-slate-700 rounded-xl p-1 cursor-pointer" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-300 mb-1">アイコン</label>
            <input id="et-icon" maxlength="2" value="${esc(t.icon)}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-center text-white" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">キャッチコピー</label>
          <input id="et-catch" value="${esc(t.catchcopy)}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">チーム紹介</label>
          <textarea id="et-desc" rows="3" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">${esc(t.description)}</textarea>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
          チーム情報を保存する
        </button>
      </form>
    `);
  },

  async submitTeamEdit(e, teamId) {
    e.preventDefault();
    const payload = {
      teamId,
      name: document.getElementById('et-name').value.trim(),
      shortName: document.getElementById('et-short').value.trim(),
      color: document.getElementById('et-color').value,
      icon: document.getElementById('et-icon').value.trim() || '🀄',
      catchcopy: document.getElementById('et-catch').value.trim(),
      description: document.getElementById('et-desc').value.trim()
    };
    try {
      const updated = await NL.api.post('updateTeam', payload, 'チーム情報を更新中...');
      const t = NL.state.getTeam(teamId);
      if (t) Object.assign(t, updated);
      NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('チーム情報を更新しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  openMemberEditModal(playerId) {
    const p = NL.state.getPlayer(playerId);
    if (!p) return;
    const esc = NL.state.esc;
    const isAdmin = Boolean(NL.state.me && NL.state.me.isAdmin);
    const tags = this.normalizeTags(p.styleTags);
    const teamOpts = NL.state.teams.map(t =>
      `<option value="${esc(t.teamId)}" ${t.teamId === p.teamId ? 'selected' : ''}>${esc(t.icon)} ${esc(t.name)}</option>`
    ).join('');

    NL.ui.openModal('✏️ メンバー情報の代理編集', `
      <form onsubmit="NL.views.teamAdmin.submitMemberEdit(event, '${esc(playerId)}')" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">選手名 *</label>
          <input id="em-name" required value="${esc(p.name)}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">雀魂ID（または任意の8〜9桁の数字）*</label>
          <input id="em-jid" type="text" inputmode="numeric" maxlength="9" pattern="\\d{8,9}" required value="${esc(p.jantamaId)}"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono" />
          <p class="text-[11px] text-slate-400 mt-1">※半角数字8〜9桁（非公開・未プレイ時は生年月日8桁など重複しない数字）</p>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">雀風タグ（カンマ区切り）</label>
          <input id="em-tags" value="${esc(tags.join(', '))}" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
        ${isAdmin ? `
          <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
            <div>
              <label class="block text-xs font-bold text-amber-300 mb-1">所属チーム（管理者）</label>
              <select id="em-team" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white">${teamOpts}</select>
            </div>
            <div>
              <label class="block text-xs font-bold text-amber-300 mb-1">チーム内役割（管理者）</label>
              <select id="em-role" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white">
                <option value="member" ${p.teamRole === 'member' ? 'selected' : ''}>一般メンバー</option>
                <option value="leader" ${p.teamRole === 'leader' ? 'selected' : ''}>チームリーダー</option>
              </select>
            </div>
          </div>
        ` : ''}
        <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
          メンバー情報を更新する
        </button>
      </form>
    `);
  },

  async submitMemberEdit(e, playerId) {
    e.preventDefault();
    const name = document.getElementById('em-name').value.trim();
    const jantamaId = document.getElementById('em-jid').value.trim();

    if (!name) {
      NL.api.toast('選手名を入力してください。', 'error');
      return;
    }
    if (!/^\d{8,9}$/.test(jantamaId)) {
      NL.api.toast('雀魂ID、または任意の8〜9桁の半角数字を入力してください。', 'error');
      return;
    }

    const normNew = this.normalizeCompareName(name);
    const dupName = (NL.state.players || []).some(p =>
      p.playerId !== playerId && this.normalizeCompareName(p.name) === normNew
    );
    if (dupName) {
      NL.api.toast('同じ表示名のメンバーがすでに登録されています。', 'error');
      return;
    }

    const dupId = (NL.state.players || []).some(p =>
      p.playerId !== playerId && String(p.jantamaId).trim() === jantamaId
    );
    if (dupId) {
      NL.api.toast('このID（8〜9桁の数字）はすでに別のメンバーに使用されています。', 'error');
      return;
    }

    const payload = {
      playerId,
      name,
      jantamaId,
      styleTags: this.normalizeTags(document.getElementById('em-tags').value)
    };
    const teamSel = document.getElementById('em-team');
    const roleSel = document.getElementById('em-role');
    if (teamSel) payload.teamId = teamSel.value;
    if (roleSel) payload.teamRole = roleSel.value;

    try {
      await NL.api.post('updateTeamMember', payload, 'メンバー情報を更新中...');
      NL.ui.closeModal();
      await NL.main.reload();
      NL.api.toast('メンバー情報を更新しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async removeMember(playerId, name) {
    if (!confirm(`「${name}」さんをメンバー一覧から除籍しますか？（過去の対局履歴は保持されます）`)) return;
    try {
      await NL.api.post('removeTeamMember', { playerId }, '除籍処理中...');
      await NL.main.reload();
      NL.api.toast(`${name} さんを除籍しました`);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async regenerateTeamInvite(teamId) {
    if (!confirm('メンバー招待URLを再発行しますか？（以前のURL・QRコードは無効になります）')) return;
    try {
      const res = await NL.api.post('regenerateTeamInvite', { teamId }, '招待URLを再発行中...');
      const t = NL.state.getTeam(teamId);
      if (t) t.inviteToken = res.inviteToken;
      this.renderLeader();
      NL.api.toast('メンバー招待URLを再発行しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async issueLeaderInvite(e) {
    e.preventDefault();
    const memo = document.getElementById('adm-ldr-memo').value.trim();
    try {
      const inv = await NL.api.post('issueLeaderInvite', { memo }, 'リーダー登録URLを発行中...');
      NL.state.leaderInvites.push(inv);
      document.getElementById('adm-ldr-memo').value = '';
      this.renderAdmin();
      const url = NL.state.buildLeaderInviteUrl(inv.token);
      this.openQrModal('🚩 リーダー登録用URLを発行しました', url, memo || 'このURLまたはQRをチームリーダーへ共有してください（1回限り有効）。');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async revokeLeaderInvite(token) {
    if (!confirm('この未使用のリーダー登録URLを失効させますか？')) return;
    try {
      await NL.api.post('revokeLeaderInvite', { token }, '失効処理中...');
      const inv = NL.state.leaderInvites.find(i => i.token === token);
      if (inv) inv.status = 'revoked';
      this.renderAdmin();
      NL.api.toast('リーダー登録URLを失効しました');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async regenerateAdminToken() {
    if (!confirm('管理者登録用URLを再発行しますか？（旧URLは使えなくなります）')) return;
    try {
      const res = await NL.api.post('regenerateAdminToken', {}, '管理者登録URLを再発行中...');
      if (NL.state.adminSettings) NL.state.adminSettings.adminRegisterUrl = res.adminRegisterUrl;
      this.renderAdmin();
      NL.api.toast('管理者登録用URLを再発行しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async resetPlayerPin(playerId, name) {
    if (!confirm(`「${name}」さんの4桁PINを「0000」へ初期化しますか？\n次回アクセス時に新しいPINの再設定画面が表示されます。`)) return;
    try {
      await NL.api.post('resetPlayerPin', { playerId }, 'PINを初期化中...');
      const p = NL.state.getPlayer(playerId);
      if (p) p.pinResetRequired = true;
      this.renderAdmin();
      NL.api.toast(`${name} さんのPINを「0000」へ初期化しました`);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async toggleAdminFlag(playerId, nextFlag, name) {
    const label = nextFlag ? '管理者権限を付与' : '管理者権限を解除';
    if (!confirm(`「${name}」さんの${label}しますか？`)) return;
    try {
      await NL.api.post('setAdminFlag', { playerId, isAdmin: nextFlag }, '権限を更新中...');
      await NL.main.reload();
      NL.api.toast(`${name} さんの${label}しました`);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  async submitSettings(e) {
    e.preventDefault();
    const payload = {
      openChatUrl: document.getElementById('set-oc-url').value.trim(),
      openChatPass: document.getElementById('set-oc-pass').value.trim(),
      openChatNote: document.getElementById('set-oc-note').value.trim(),
      calendarId: document.getElementById('set-cal-id').value.trim(),
      calendarSubscribeUrl: document.getElementById('set-cal-sub').value.trim(),
      tileBaseUrl: document.getElementById('set-tile-base').value.trim(),
      tileExt: document.getElementById('set-tile-ext').value.trim(),
      backupEnabled: document.getElementById('set-bk-en').value,
      backupFolderId: document.getElementById('set-bk-folder').value.trim(),
      geminiApiKey: document.getElementById('set-gemini-key').value.trim()
    };
    try {
      await NL.api.post('updateSettings', payload, '設定をスプレッドシートへ保存中...');
      await NL.main.reload();
      NL.api.toast('サイト設定を保存しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  openQrModal(title, url, desc = '') {
    const esc = NL.state.esc;
    NL.ui.openModal(title, `
      <div class="space-y-4 text-center">
        ${desc ? `<p class="text-xs text-slate-300">${esc(desc)}</p>` : ''}
        <div id="modal-qr-box" class="flex justify-center"></div>
        <input type="text" readonly value="${esc(url)}"
          class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono" />
        <button type="button" onclick="NL.api.copyText('${esc(url)}', 'URLをコピーしました！')"
          class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black">
          📋 URLをコピー
        </button>
      </div>
    `);
    NL.state.renderQr(document.getElementById('modal-qr-box'), url, 190);
  }
};
