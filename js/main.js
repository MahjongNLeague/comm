/**
 * N-LEAGUE アプリ起動・ナビゲーション・ドロワー・モーダル制御（Phase 3 対応版）
 */
window.NL = window.NL || {};

NL.ui = {
  _modalLocked: false,

  stopBackgroundTasks() {
    if (NL.views.speedQuiz && typeof NL.views.speedQuiz.unmount === 'function') {
      NL.views.speedQuiz.unmount();
    }
  },

  switchTab(tab) {
    if (tab !== 'labo') {
      this.stopBackgroundTasks();
    }

    NL.state.currentTab = tab;
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
    const target = document.getElementById('tab-' + tab);
    if (target) target.classList.remove('hidden');

    // フッター6タブのアクティブ状態更新
    document.querySelectorAll('.footer-tab').forEach(btn => {
      const isActive = btn.dataset.tab === tab;
      btn.classList.toggle('active', isActive);
      btn.classList.toggle('text-cyan-400', isActive);
      btn.classList.toggle('text-slate-400', !isActive);
    });

    this.closeDrawer();

    // 画面別の再描画（グラフサイズ計算や最新状態反映のため）
    if (tab === 'home') NL.views.home.render();
    else if (tab === 'league') NL.views.league.render();
    else if (tab === 'score') NL.views.score.render();
    else if (tab === 'calendar') NL.views.calendar.render();
    else if (tab === 'labo') NL.views.labo.render();
    else if (tab === 'community') NL.views.teamAdmin.renderCommunity();
    else if (tab === 'directory') NL.views.teamAdmin.renderDirectory();
    else if (tab === 'regulations') NL.views.teamAdmin.renderRegulations();
    else if (tab === 'leader') NL.views.teamAdmin.renderLeader();
    else if (tab === 'admin') NL.views.teamAdmin.renderAdmin();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  openDrawer() {
    this.renderDrawer();
    document.getElementById('drawer-backdrop').classList.remove('hidden');
    document.getElementById('drawer-panel').classList.remove('-translate-x-full');
  },

  closeDrawer() {
    document.getElementById('drawer-backdrop')?.classList.add('hidden');
    document.getElementById('drawer-panel')?.classList.add('-translate-x-full');
  },

  renderDrawer() {
    const el = document.getElementById('drawer-content');
    const me = NL.state.me;
    if (!el || !me) return;
    const esc = NL.state.esc;
    const myTeam = NL.state.getMyTeam();
    const directUrl = NL.state.buildDirectAccessUrl();

    el.innerHTML = `
      <!-- ユーザーカード -->
      <div class="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-xl shrink-0">
            ${esc(myTeam ? myTeam.icon : '🀄')}
          </div>
          <div class="min-w-0">
            <div class="font-black text-sm text-white truncate">${esc(me.name)}</div>
            <div class="text-[11px] text-slate-400 truncate">${esc(myTeam ? myTeam.name : '未所属')}</div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1">
          ${me.isAdmin ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">👑 管理者</span>' : ''}
          ${me.teamRole === 'leader' ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold">🚩 リーダー</span>' : ''}
          <span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">ID: ${esc(me.jantamaId)}</span>
        </div>
      </div>

      <!-- サークルメニュー -->
      <div class="space-y-1">
        <div class="px-2 text-[10px] font-black text-slate-500 tracking-wider">CIRCLE</div>
        <button type="button" onclick="NL.ui.switchTab('directory')" class="drawer-item"><span>👥</span><span>チーム・選手一覧</span></button>
        <button type="button" onclick="NL.ui.switchTab('regulations')" class="drawer-item"><span>📜</span><span>公式レギュレーション</span></button>
        <button type="button" onclick="NL.views.labo.openSub('speedQuiz')" class="drawer-item"><span>⏱️</span><span>60秒スピードクイズ</span></button>
        <button type="button" onclick="NL.views.labo.openSub('aiAnalyzer')" class="drawer-item"><span>📸</span><span>AI牌姿解析</span></button>
        <button type="button" onclick="NL.views.labo.openSub('diagnosis')" class="drawer-item"><span>🔮</span><span>麻雀性格診断</span></button>
      </div>

      <!-- リーダー / 管理者限定メニュー -->
      ${(me.teamRole === 'leader' || me.isAdmin) ? `
        <div class="space-y-1 pt-2 border-t border-slate-800">
          <div class="px-2 text-[10px] font-black text-cyan-500 tracking-wider">MANAGEMENT</div>
          ${me.teamRole === 'leader' ? `
            <button type="button" onclick="NL.ui.switchTab('leader')" class="drawer-item text-blue-200">
              <span>🚩</span><span>リーダー管理（チーム・招待QR）</span>
            </button>
          ` : ''}
          ${me.isAdmin ? `
            <button type="button" onclick="NL.ui.switchTab('admin')" class="drawer-item text-amber-200">
              <span>👑</span><span>管理者コンソール</span>
            </button>
          ` : ''}
        </div>
      ` : ''}

      <!-- アカウント・端末設定 -->
      <div class="space-y-1 pt-2 border-t border-slate-800">
        <div class="px-2 text-[10px] font-black text-slate-500 tracking-wider">ACCOUNT</div>
        <button type="button" onclick="NL.ui.closeDrawer(); NL.views.teamAdmin.openMyProfileModal()" class="drawer-item">
          <span>✏️</span><span>マイプロフィール編集</span>
        </button>
        <button type="button" onclick="NL.api.copyText('${esc(directUrl)}', '専用アクセスURLをコピーしました！')" class="drawer-item">
          <span>🔑</span><span>専用アクセスURLをコピー</span>
        </button>
        <button type="button" onclick="NL.ui.stopBackgroundTasks(); NL.auth.logout()" class="drawer-item text-rose-300">
          <span>🚪</span><span>この端末からログアウト</span>
        </button>
      </div>
    `;
  },

  openModal(title, bodyHtml, opts = {}) {
    this._modalLocked = Boolean(opts.lockClose);
    document.getElementById('app-modal-title').textContent = title;
    document.getElementById('app-modal-body').innerHTML = bodyHtml;
    const closeBtn = document.getElementById('app-modal-close');
    if (closeBtn) closeBtn.classList.toggle('hidden', this._modalLocked);
    document.getElementById('app-modal').classList.remove('hidden');
  },

  closeModal(force = false) {
    if (this._modalLocked && !force) return;
    this._modalLocked = false;
    document.getElementById('app-modal')?.classList.add('hidden');
  }
};

NL.main = {
  async boot() {
    const ok = await NL.auth.handleStartupRoute();
    if (!ok) return;
    this.updateHeader();
    this.renderAll();
    NL.ui.switchTab(NL.state.currentTab || 'home');
  },

  async reload() {
    const token = NL.api.getUserToken();
    if (!token) {
      NL.auth.showLoginView();
      return;
    }
    try {
      const data = await NL.api.get('bootstrap', { userToken: token }, '最新データを同期中...');
      if (!data.authenticated) {
        NL.api.setUserToken('');
        NL.auth.showLoginView('認証情報が無効です。再アクセスしてください。');
        return;
      }
      NL.state.applyBootstrap(data);
      this.renderAll();
      NL.api.toast('最新データを読み込みました');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  updateHeader() {
    const sub = document.getElementById('header-user-sub');
    const me = NL.state.me;
    if (!sub || !me) return;
    const t = NL.state.getMyTeam();
    sub.textContent = `${me.name}${t ? ` / ${t.shortName}` : ''}`;
  },

  renderAll() {
    this.updateHeader();
    NL.views.home.render();
    NL.views.league.render();
    NL.views.score.render();
    NL.views.calendar.render();

    const labo = NL.views.labo;
    const sq = NL.views.speedQuiz;
    const ai = NL.views.aiAnalyzer;
    const keepQuizScreen = labo && labo.subTab === 'speedQuiz' && sq && (sq._screen === 'playing' || sq._screen === 'result');
    const keepAiScreen = labo && labo.subTab === 'aiAnalyzer' && ai && (ai._analyzing || ai._response);
    if (labo && !keepQuizScreen && !keepAiScreen) {
      labo.render();
    }

    NL.views.teamAdmin.renderCommunity();
    NL.views.teamAdmin.renderDirectory();
    NL.views.teamAdmin.renderRegulations();
    if (NL.state.me && NL.state.me.teamRole === 'leader') NL.views.teamAdmin.renderLeader();
    if (NL.state.me && NL.state.me.isAdmin) NL.views.teamAdmin.renderAdmin();
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const openBtn = document.getElementById('btn-drawer-open');
  if (openBtn) openBtn.addEventListener('click', () => NL.ui.openDrawer());
  NL.main.boot();
});
