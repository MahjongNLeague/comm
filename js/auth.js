/**
 * N-LEAGUE 認証・招待登録・QR出力・強制PIN再設定モジュール
 */
window.NL = window.NL || {};

NL.auth = {
  /**
   * 起動時のURL・トークン判定ルーティング
   * 戻り値: true = アプリ本体へ進んでOK / false = ゲート画面を表示中
   */
  async handleStartupRoute() {
    const qs = new URLSearchParams(location.search);

    // 1. ダイレクトアクセスURL (?u=userToken) → ローカル保存してURLをクリーン化
    const directToken = qs.get('u');
    if (directToken) {
      NL.api.setUserToken(directToken.trim());
      this.cleanUrlQuery();
    }

    // 2. 招待登録URL (?mode=register_admin / ?mode=register_leader / ?join=teamId&token=xxx)
    const mode = qs.get('mode');
    const joinTeamId = qs.get('join');
    const token = qs.get('token');

    if (mode === 'register_admin' && token) {
      await this.showAdminRegisterView(token);
      return false;
    }
    if (mode === 'register_leader' && token) {
      await this.showLeaderRegisterView(token);
      return false;
    }
    if ((joinTeamId && token) || (mode === 'register_member' && qs.get('teamId') && token)) {
      await this.showMemberRegisterView(joinTeamId || qs.get('teamId'), token);
      return false;
    }

    // 3. ローカル保存済みトークンで自動認証
    const savedToken = NL.api.getUserToken();
    if (!savedToken) {
      this.showLoginView();
      return false;
    }

    try {
      const data = await NL.api.get('bootstrap', { userToken: savedToken }, 'N-LEAGUE 読み込み中...');
      if (!data.authenticated) {
        NL.api.setUserToken('');
        this.showLoginView('保存されたアクセス情報が無効になりました。雀魂ID（または誕生日）と4桁PINで再アクセスしてください。');
        return false;
      }
      NL.state.applyBootstrap(data);
      this.showAppShell();

      // 管理者によりPIN初期化(0000)されている場合は、初回アクセス時に強制PIN変更画面を表示
      if (NL.state.me && NL.state.me.pinResetRequired) {
        this.showForcePinResetModal();
      }
      return true;
    } catch (err) {
      this.showGateError(err.message);
      return false;
    }
  },

  cleanUrlQuery() {
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, location.origin + location.pathname);
    }
  },

  showGate(html) {
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-gate').classList.remove('hidden');
    document.getElementById('auth-gate-body').innerHTML = html;
  },

  showAppShell() {
    document.getElementById('auth-gate').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
  },

  showGateError(msg) {
    this.showGate(`
      <div class="space-y-4 text-center">
        <div class="text-3xl">⚠️</div>
        <h2 class="text-base font-black text-rose-300">アクセスできませんでした</h2>
        <p class="text-xs text-slate-300 leading-relaxed">${NL.state.esc(msg)}</p>
        <button type="button" onclick="NL.auth.goNormalTop()"
          class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">
          通常アクセス画面へ戻る
        </button>
      </div>
    `);
  },

  goNormalTop() {
    this.cleanUrlQuery();
    this.showLoginView();
  },

  /* ==================== 1. 別端末・再アクセス画面 ==================== */
  showLoginView(notice = '') {
    this.showGate(`
      <form onsubmit="NL.auth.submitLogin(event)" class="space-y-4">
        <div>
          <h2 class="text-lg font-black text-white">メンバー認証（再アクセス）</h2>
          <p class="text-xs text-slate-400 mt-1">
            登録済みの雀魂ID（未プレイの方は登録した誕生日）と4桁PINを入力すると、この端末にログイン状態が保存されます。
          </p>
        </div>
        ${notice ? `<div class="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200">${NL.state.esc(notice)}</div>` : ''}
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">雀魂ID（8〜9桁）または誕生日（4〜8桁）</label>
          <input id="login-id" type="text" inputmode="numeric" pattern="\\d{4,9}" required
            placeholder="例：12345678 / 19900415"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN（初期化後は 0000）</label>
          <input id="login-pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="4桁の半角数字"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white tracking-widest" />
        </div>
        <button type="submit"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-sm shadow-lg">
          ログインしてアクセスする
        </button>
        <p class="text-[11px] text-slate-500 leading-relaxed pt-1">
          ※初めて参加される方は、チームリーダーから共有された「メンバー登録用URL」またはQRコードから登録してください。<br>
          ※PINを忘れた場合は管理者へ初期化（0000）を依頼してください。
        </p>
      </form>
    `);
  },

  async submitLogin(e) {
    e.preventDefault();
    const jantamaId = document.getElementById('login-id').value.trim();
    const pin = document.getElementById('login-pin').value.trim();
    try {
      const res = await NL.api.post('loginByCredentials', { jantamaId, pin }, '本人確認中...');
      NL.api.setUserToken(res.userToken);
      NL.api.toast(`ようこそ、${res.me.name} さん！`);
      await NL.main.boot();
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 2. 管理者登録画面（最大4名・チーム設立/選択対応） ==================== */
  async showAdminRegisterView(token) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'admin', token }, '管理者登録URLを確認中...');
      const teamOpts = (info.teams || []).map(t =>
        `<option value="${NL.state.esc(t.teamId)}">${NL.state.esc(t.icon)} ${NL.state.esc(t.name)} (${NL.state.esc(t.shortName)})</option>`
      ).join('');

      this.showGate(`
        <form onsubmit="NL.auth.submitAdminRegister(event, '${NL.state.esc(token)}')" class="space-y-4">
          <div class="p-3 rounded-xl bg-cyan-500/15 border border-cyan-400/30">
            <div class="text-xs font-black text-cyan-300">👑 N-LEAGUE 管理者登録</div>
            <p class
