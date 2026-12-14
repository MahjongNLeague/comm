/**
 * N-LEAGUE 認証・招待登録・セッション制御モジュール（Phase 1-1 対応版）
 * - ダイレクトアクセスURL (?u=...) / 招待登録URL (?join=... / ?mode=...) ルーティング
 * - ログイン中端末で別アカウントの有効な ?u=... を開いた際の確認ダイアログ（誤切替防止）
 * - ログイン中端末での招待URLアクセス警告＆エラー時セッション維持
 * - 雀魂ID（または任意の8〜9桁半角数字）厳格化＆公開案内
 * - PIN初期化（0000）後の強制PIN再設定モーダル
 */
window.NL = window.NL || {};

NL.auth = {
  _hasActiveSessionOnInvite: false,
  _pendingSwitchToken: '',

  cleanUrlQuery() {
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', location.pathname);
    }
  },

  showAppShell() {
    const gate = document.getElementById('auth-gate');
    const shell = document.getElementById('app-shell');
    if (gate) gate.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
  },

  showGate(html, showSwitchBanner = true) {
    const shell = document.getElementById('app-shell');
    const gate = document.getElementById('auth-gate');
    const body = document.getElementById('auth-gate-body');
    if (shell) shell.classList.add('hidden');
    if (gate) gate.classList.remove('hidden');

    const banner = (showSwitchBanner && this._hasActiveSessionOnInvite) ? `
      <div class="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 space-y-2">
        <div class="text-xs font-black text-amber-300">⚠️ 現在ログイン中の端末です</div>
        <p class="text-[11px] text-slate-200 leading-relaxed">
          このまま新規登録すると、この端末のログイン先が別アカウントへ切り替わります。
        </p>
        <button type="button" onclick="NL.auth.goNormalTop()"
          class="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-600">
          元のアカウントでポータルへ戻る
        </button>
      </div>
    ` : '';

    if (body) body.innerHTML = banner + html;
  },

  showGateError(msg) {
    this._hasActiveSessionOnInvite = false;
    const hasSession = !!NL.api.getUserToken();
    this.showGate(`
      <div class="space-y-4 text-center">
        <div class="text-3xl">⚠️</div>
        <h2 class="text-base font-black text-rose-300">アクセスできませんでした</h2>
        <p class="text-xs text-slate-300 leading-relaxed">${NL.state.esc(msg)}</p>
        <button type="button" onclick="NL.auth.goNormalTop()"
          class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">
          ${hasSession ? '元のアカウントでポータルへ戻る' : '通常アクセス画面へ戻る'}
        </button>
      </div>
    `, false);
  },

  goNormalTop() {
    this._hasActiveSessionOnInvite = false;
    this._pendingSwitchToken = '';
    this.cleanUrlQuery();
    if (NL.api.getUserToken()) {
      NL.main.boot();
    } else {
      this.showLoginView();
    }
  },

  /* ==================== 起動時ルーティング ==================== */
  async handleStartupRoute() {
    const qs = new URLSearchParams(location.search);

    // 1. ダイレクトアクセスURL (?u=userToken)
    const directTokenRaw = qs.get('u');
    if (directTokenRaw) {
      const directToken = directTokenRaw.trim();
      const existingToken = NL.api.getUserToken();
      this.cleanUrlQuery();

      // すでに別アカウントでログイン中の端末で異なる ?u=... を開いた場合
      if (existingToken && directToken && existingToken !== directToken) {
        return await this.handleAccountSwitchPrompt(existingToken, directToken);
      }

      if (directToken) {
        NL.api.setUserToken(directToken);
      }
    }

    // 2. 招待登録URL
    const mode = qs.get('mode');
    const joinTeamId = qs.get('join');
    const token = qs.get('token');
    const isAdminInvite = (mode === 'register_admin' && token);
    const isLeaderInvite = (mode === 'register_leader' && token);
    const isMemberInvite = ((joinTeamId && token) || (mode === 'register_member' && qs.get('teamId') && token));

    this._hasActiveSessionOnInvite = !!((isAdminInvite || isLeaderInvite || isMemberInvite) && NL.api.getUserToken());

    if (isAdminInvite) {
      await this.showAdminRegisterView(token);
      return false;
    }
    if (isLeaderInvite) {
      await this.showLeaderRegisterView(token);
      return false;
    }
    if (isMemberInvite) {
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
        this.showLoginView('保存されたアクセス情報が無効になりました。雀魂ID（または8〜9桁の数字）と4桁PINで再アクセスしてください。');
        return false;
      }
      NL.state.applyBootstrap(data);
      this.showAppShell();

      if (NL.state.me && NL.state.me.pinResetRequired) {
        this.showForcePinResetModal();
      }
      return true;
    } catch (err) {
      this.showGateError(err.message);
      return false;
    }
  },

  /**
   * 別アカウントログイン中に有効な ?u=... を開いたときの切替確認
   */
  async handleAccountSwitchPrompt(existingToken, newToken) {
    try {
      const probe = await NL.api.get('bootstrap', { userToken: newToken }, 'アクセスリンクを確認中...');
      if (!probe.authenticated || !probe.me) {
        // 無効な ?u=... なら元のログインセッションをそのまま維持
        NL.api.toast('アクセスリンクが無効だったため、元のアカウントのまま起動します。', 'error');
        return await this.bootWithToken(existingToken);
      }

      const esc = NL.state.esc;
      const targetName = probe.me.name || '別メンバー';
      this._pendingSwitchToken = newToken;

      this.showGate(`
        <div class="space-y-4 text-center">
          <div class="text-3xl">🔄</div>
          <h2 class="text-base font-black text-white">アカウントを切り替えますか？</h2>
          <p class="text-xs text-slate-300 leading-relaxed">
            この端末はすでに別のアカウントでログイン中です。<br>
            開いた専用リンクのアカウント（<strong class="text-cyan-300">${esc(targetName)}</strong> さん）へ切り替えますか？
          </p>
          <div class="space-y-2 pt-1">
            <button type="button" onclick="NL.auth.confirmAccountSwitch()"
              class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-black shadow-lg">
              ${esc(targetName)} さんに切り替える
            </button>
            <button type="button" onclick="NL.auth.goNormalTop()"
              class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700">
              元のアカウントのまま戻る
            </button>
          </div>
        </div>
      `, false);
      return false;
    } catch (_) {
      return await this.bootWithToken(existingToken);
    }
  },

  async confirmAccountSwitch() {
    if (!this._pendingSwitchToken) {
      this.goNormalTop();
      return;
    }
    NL.api.setUserToken(this._pendingSwitchToken);
    this._pendingSwitchToken = '';
    await NL.main.boot();
  },

  async bootWithToken(token) {
    const data = await NL.api.get('bootstrap', { userToken: token }, 'N-LEAGUE 読み込み中...');
    if (!data.authenticated) {
      NL.api.setUserToken('');
      this.showLoginView('保存されたアクセス情報が無効になりました。再度ログインしてください。');
      return false;
    }
    NL.state.applyBootstrap(data);
    this.showAppShell();
    if (NL.state.me && NL.state.me.pinResetRequired) {
      this.showForcePinResetModal();
    }
    return true;
  },

  /* ==================== 1. 再アクセス（ログイン）画面 ==================== */
  showLoginView(noticeMsg = '') {
    const esc = NL.state.esc;
    this.showGate(`
      <form novalidate onsubmit="NL.auth.submitLogin(event)" class="space-y-4">
        <div class="text-center space-y-1">
          <div class="text-3xl">🀄</div>
          <h2 class="text-lg font-black text-white">N-LEAGUE メンバーログイン</h2>
          <p class="text-xs text-slate-400">登録済みのIDと4桁PINでアクセスします</p>
        </div>

        ${noticeMsg ? `
          <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 leading-relaxed">
            ${esc(noticeMsg)}
          </div>
        ` : ''}

        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">雀魂ID または 登録した8〜9桁の数字</label>
          <input id="login-id" type="text" inputmode="numeric" maxlength="9" pattern="\\d{8,9}" required
            placeholder="例：123456789 / 19900415"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono" />
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN</label>
          <input id="login-pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="4桁の数字"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono" />
        </div>

        <button type="submit"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-sm shadow-lg transition">
          ログインする
        </button>

        <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 text-[11px] text-slate-400 leading-relaxed">
          <div>・管理者によるPIN初期化後は <strong class="text-amber-300 font-mono">0000</strong> でログインし、新しい4桁PINを再設定してください。</div>
          <div>・未登録の方は、リーダーまたは管理者から共有された<strong>招待URL・QRコード</strong>から初回登録を行ってください。</div>
        </div>
      </form>
    `, false);
  },

  async submitLogin(e) {
    e.preventDefault();
    const jantamaId = document.getElementById('login-id').value.trim();
    const pin = document.getElementById('login-pin').value.trim();

    if (!/^\d{8,9}$/.test(jantamaId)) {
      NL.api.toast('雀魂ID、または登録した8〜9桁の半角数字を入力してください。', 'error');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      NL.api.toast('4桁の半角数字でPINを入力してください。', 'error');
      return;
    }

    try {
      const res = await NL.api.post('loginByCredentials', { jantamaId, pin }, '認証中...');
      NL.api.setUserToken(res.userToken);
      NL.api.toast('ログインしました！');
      await NL.main.boot();
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 2. 共通メンバー入力フォーム ==================== */
  renderCommonMemberFields(prefix) {
    return `
      <div>
        <label class="block text-xs font-bold text-slate-300 mb-1">表示名（ニックネーム）*</label>
        <input id="${prefix}-name" type="text" maxlength="20" required placeholder="例：センボクヤ"
          class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        <p class="text-[11px] text-slate-400 mt-1">※他メンバーと重複する表示名は登録できません。</p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-300 mb-1">雀魂ID（または任意の8〜9桁の数字）*</label>
        <input id="${prefix}-jid" type="text" inputmode="numeric" maxlength="9" pattern="\\d{8,9}" required
          placeholder="例：123456789（非公開・未プレイ時は 19900415 など8〜9桁）"
          class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono" />
        <p class="text-[11px] text-slate-400 mt-1 leading-relaxed">
          ※雀魂IDはフレンド申請のためメンバー一覧で公開されます。公開したくない場合や雀魂未プレイの方は、誕生日などの任意の8〜9桁の数字を設定してください（他メンバーと重複する場合はエラーになります）。
        </p>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN（0000以外）*</label>
          <input id="${prefix}-pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="4桁の数字"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN（確認用）*</label>
          <input id="${prefix}-pin2" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="もう一度入力"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-300 mb-1">雀風タグ（任意・カンマ区切り）</label>
        <input id="${prefix}-tags" type="text" placeholder="例：攻撃型, 門前派, 初心者歓迎"
          class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
      </div>
    `;
  },

  readCommonMemberFields(prefix) {
    const name = document.getElementById(`${prefix}-name`)?.value.trim() || '';
    const jantamaId = document.getElementById(`${prefix}-jid`)?.value.trim() || '';
    const pin = document.getElementById(`${prefix}-pin`)?.value.trim() || '';
    const confirmPin = document.getElementById(`${prefix}-pin2`)?.value.trim() || '';
    const tagsRaw = document.getElementById(`${prefix}-tags`)?.value || '';

    if (!name) {
      NL.api.toast('表示名を入力してください。', 'error');
      return null;
    }
    if (!/^\d{8,9}$/.test(jantamaId)) {
      NL.api.toast('雀魂ID、または任意の8〜9桁の半角数字（生年月日など）を入力してください。', 'error');
      return null;
    }
    if (!/^\d{4}$/.test(pin)) {
      NL.api.toast('4桁の半角数字でPINを設定してください。', 'error');
      return null;
    }
    if (pin === '0000') {
      NL.api.toast('「0000」以外の4桁PINを設定してください。', 'error');
      return null;
    }
    if (pin !== confirmPin) {
      NL.api.toast('確認用PINが一致しません。', 'error');
      return null;
    }

    const styleTags = NL.state.normalizeTags(tagsRaw);
    return { name, jantamaId, pin, confirmPin, styleTags };
  },

  /* ==================== 3. 管理者登録画面 ==================== */
  async showAdminRegisterView(token) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'register_admin', token }, '管理者招待リンクを確認中...');
      const esc = NL.state.esc;
      const teamOpts = (info.teams || []).map(t =>
        `<option value="${esc(t.teamId)}">${esc(t.icon)} ${esc(t.name)}</option>`
      ).join('');

      this.showGate(`
        <form novalidate onsubmit="NL.auth.submitAdminRegister(event, '${esc(token)}')" class="space-y-4">
          <div class="text-center space-y-1">
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black">ADMIN INVITATION (${info.adminCount}/${info.maxAdmins}名)</span>
            <h2 class="text-lg font-black text-white">👑 N-LEAGUE 管理者登録</h2>
            <p class="text-xs text-slate-400">リーグ全体の運営・設定権限を持つアカウントを作成します</p>
          </div>

          ${teamOpts ? `
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">所属チーム（任意）</label>
              <select id="adm-team" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="">運営事務局（自動割当）</option>
                ${teamOpts}
              </select>
            </div>
          ` : ''}

          ${this.renderCommonMemberFields('adm')}

          <button type="submit"
            class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm shadow-lg">
            管理者として登録する
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  async submitAdminRegister(e, token) {
    e.preventDefault();
    const fields = this.readCommonMemberFields('adm');
    if (!fields) return;
    const teamId = document.getElementById('adm-team')?.value || '';

    try {
      const res = await NL.api.post('registerAdmin', { token, teamId, ...fields }, '管理者アカウントを登録中...');
      NL.api.setUserToken(res.userToken);
      this.showRegistrationComplete(res);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 4. リーダー兼チーム設立登録画面 ==================== */
  async showLeaderRegisterView(token) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'register_leader', token }, 'リーダー招待リンクを確認中...');
      const esc = NL.state.esc;

      this.showGate(`
        <form novalidate onsubmit="NL.auth.submitLeaderRegister(event, '${esc(token)}')" class="space-y-4">
          <div class="text-center space-y-1">
            <span class="inline-block px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-black">TEAM LEADER INVITATION</span>
            <h2 class="text-lg font-black text-white">🚩 新規チーム設立＆リーダー登録</h2>
            ${info.memo ? `<p class="text-xs text-cyan-300">対象メモ：${esc(info.memo)}</p>` : '<p class="text-xs text-slate-400">あなたのチームを作成し、メンバー招待用URLを発行します</p>'}
          </div>

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
            <div class="text-xs font-black text-blue-300">1. チーム情報</div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">チーム名 *</label>
              <input id="ldr-tname" type="text" maxlength="24" required placeholder="例：チームフェニックス"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">略称(〜4文字)*</label>
                <input id="ldr-tshort" type="text" maxlength="4" required placeholder="PHX"
                  class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white uppercase" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">カラー</label>
                <input id="ldr-tcolor" type="color" value="#3b82f6"
                  class="w-full h-10 bg-slate-950 border border-slate-700 rounded-xl p-1 cursor-pointer" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">アイコン</label>
                <input id="ldr-ticon" type="text" maxlength="2" value="🔥"
                  class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-center text-white" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">チームキャッチコピー（任意）</label>
              <input id="ldr-tcatch" type="text" maxlength="60" placeholder="例：攻撃は最大の防御！"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">チーム紹介（任意）</label>
              <textarea id="ldr-tdesc" rows="2" maxlength="200" placeholder="チームの雰囲気や目標など"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
            <div class="text-xs font-black text-cyan-300">2. リーダー本人プロフィール</div>
            ${this.renderCommonMemberFields('ldr')}
          </div>

          <button type="submit"
            class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm shadow-lg">
            チームを設立して登録する
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  async submitLeaderRegister(e, token) {
    e.preventDefault();
    const teamName = document.getElementById('ldr-tname')?.value.trim() || '';
    const shortName = document.getElementById('ldr-tshort')?.value.trim() || '';
    if (!teamName || !shortName) {
      NL.api.toast('チーム名と略称（4文字以内）を入力してください。', 'error');
      return;
    }

    const fields = this.readCommonMemberFields('ldr');
    if (!fields) return;

    const payload = {
      token,
      teamName,
      shortName,
      color: document.getElementById('ldr-tcolor')?.value || '#3b82f6',
      icon: document.getElementById('ldr-ticon')?.value.trim() || '🀄',
      catchcopy: document.getElementById('ldr-tcatch')?.value.trim() || '',
      description: document.getElementById('ldr-tdesc')?.value.trim() || '',
      leaderName: fields.name,
      ...fields
    };

    try {
      const res = await NL.api.post('registerLeader', payload, 'チームとリーダーを登録中...');
      NL.api.setUserToken(res.userToken);
      this.showRegistrationComplete(res);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 5. 一般チームメンバー登録画面 ==================== */
  async showMemberRegisterView(teamId, token) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'register_member', join: teamId, token }, 'チーム招待リンクを確認中...');
      const esc = NL.state.esc;

      this.showGate(`
        <form novalidate onsubmit="NL.auth.submitMemberRegister(event, '${esc(info.teamId)}', '${esc(token)}')" class="space-y-4">
          <div class="text-center space-y-1.5">
            <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border"
                 style="background:${esc(info.color || '#3b82f6')}20; border-color:${esc(info.color || '#3b82f6')}60; color:#fff;">
              <span>${esc(info.icon || '🀄')}</span>
              <span>${esc(info.teamName)}</span>
            </div>
            <h2 class="text-lg font-black text-white">新規メンバー登録</h2>
            <p class="text-xs text-slate-400">プロフィールを設定してチームに参加します</p>
          </div>

          ${this.renderCommonMemberFields('mem')}

          <button type="submit"
            class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-sm shadow-lg">
            この内容で登録して参加する
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  async submitMemberRegister(e, teamId, token) {
    e.preventDefault();
    const fields = this.readCommonMemberFields('mem');
    if (!fields) return;

    try {
      const res = await NL.api.post('registerMember', { teamId, token, ...fields }, 'メンバー登録中...');
      NL.api.setUserToken(res.userToken);
      this.showRegistrationComplete(res);
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 6. 登録完了＆専用アクセスURL発行画面 ==================== */
  showRegistrationComplete(res) {
    this._hasActiveSessionOnInvite = false;
    const esc = NL.state.esc;
    const directUrl = NL.state.buildDirectAccessUrl(res.userToken);
    const name = (res.me && res.me.name) ? res.me.name : '';

    this.showGate(`
      <div class="space-y-4 text-center">
        <div class="text-4xl">🎉</div>
        <h2 class="text-lg font-black text-white">登録が完了しました！</h2>
        <p class="text-xs text-slate-300">ようこそ、<strong class="text-cyan-300">${esc(name)}</strong> さん！</p>

        <div class="p-3.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-left space-y-2.5">
          <div class="text-xs font-black text-emerald-300">🔑 あなたの専用ダイレクトアクセスURL</div>
          <p class="text-[11px] text-slate-300 leading-relaxed">
            このURLをブックマークすると、次回からPIN入力なしで即アクセスできます。<br>
            <span class="text-rose-300 font-bold">※このURLを知っている人はあなたのアカウントでログインできるため、他人には共有しないでください。</span>
          </p>
          <input type="text" readonly value="${esc(directUrl)}"
            class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-[11px] text-slate-300 font-mono" />
          <button type="button" onclick="NL.api.copyText('${esc(directUrl)}', '専用アクセスURLをコピーしました！')"
            class="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">
            📋 専用アクセスURLをコピー
          </button>
        </div>

        <button type="button" onclick="NL.auth.finishRegistration()"
          class="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm shadow-lg">
          N-LEAGUE ポータルへ進む ›
        </button>
      </div>
    `, false);
  },

  async finishRegistration() {
    this.cleanUrlQuery();
    await NL.main.boot();
  },

  /* ==================== 7. PIN初期化後の強制再設定モーダル ==================== */
  showForcePinResetModal() {
    const html = `
      <form novalidate onsubmit="NL.auth.submitForcePinReset(event)" class="space-y-4">
        <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 leading-relaxed">
          管理者によってログイン用PINが初期化されました。セキュリティ保護のため、新しい4桁PIN（0000以外）を設定してください。
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">新しい4桁PIN（0000以外）*</label>
          <input id="force-pin-1" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="4桁の数字"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-mono" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">新しい4桁PIN（確認用）*</label>
          <input id="force-pin-2" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="もう一度入力"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-mono" />
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm">
          新しいPINを登録する
        </button>
      </form>
    `;
    if (NL.ui && typeof NL.ui.openModal === 'function') {
      NL.ui.openModal('🔐 新しい4桁PINの設定', html);
    }
  },

  async submitForcePinReset(e) {
    e.preventDefault();
    const newPin = document.getElementById('force-pin-1')?.value.trim() || '';
    const confirmPin = document.getElementById('force-pin-2')?.value.trim() || '';

    if (!/^\d{4}$/.test(newPin)) {
      NL.api.toast('4桁の半角数字でPINを入力してください。', 'error');
      return;
    }
    if (newPin === '0000') {
      NL.api.toast('「0000」以外の4桁PINを設定してください。', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      NL.api.toast('確認用PINが一致しません。', 'error');
      return;
    }

    try {
      await NL.api.post('completePinReset', { newPin, confirmPin }, '新しいPINを保存中...');
      if (NL.state.me) NL.state.me.pinResetRequired = false;
      if (NL.ui && typeof NL.ui.closeModal === 'function') NL.ui.closeModal();
      NL.api.toast('新しい4桁PINを設定しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 8. ログアウト ==================== */
  logout() {
    if (!confirm('この端末からログアウトしますか？（次回はIDと4桁PIN、または専用URLで再ログインできます）')) {
      return;
    }
    NL.api.setUserToken('');
    NL.state.authenticated = false;
    NL.state.me = null;
    this.cleanUrlQuery();
    this.showLoginView('ログアウトしました。');
  }
};
