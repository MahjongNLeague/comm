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
            <p class="text-[11px] text-slate-300 mt-1">現在の管理者: ${info.currentAdmins}名（残り枠: ${info.remainingSlots}名）</p>
          </div>

          <div class="space-y-3 border-b border-slate-800 pb-4">
            <div class="text-xs font-black text-cyan-400">STEP 1：管理者（あなた）の情報</div>
            ${this.renderCommonMemberFields('adm', false)}
          </div>

          <div class="space-y-3">
            <div class="text-xs font-black text-cyan-400">STEP 2：所属チームの設定</div>
            <input id="adm-team-mode" type="hidden" value="create" />

            <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button id="adm-mode-btn-create" type="button" onclick="NL.auth.toggleAdminTeamMode('create')"
                class="py-2 rounded-lg text-xs font-bold bg-blue-600 text-white shadow transition">
                🚩 新規チーム設立
              </button>
              <button id="adm-mode-btn-existing" type="button" onclick="NL.auth.toggleAdminTeamMode('existing')"
                class="py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition">
                👥 既存チームに参加
              </button>
            </div>

            <!-- 新規チーム設立フォーム（リーダー兼任） -->
            <div id="adm-team-create-box" class="space-y-3 p-3.5 rounded-xl bg-slate-900/70 border border-blue-500/30">
              <p class="text-[11px] text-blue-200">チームを新規設立し、そのままリーダー（＋管理者）として登録します。完了時にメンバー招待QRを発行します。</p>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">チーム名 *</label>
                <input id="adm-tname" required placeholder="例：RED DRAGONS"
                  class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
              </div>
              <div class="grid grid-cols-3 gap-2.5">
                <div>
                  <label class="block text-xs font-bold text-slate-300 mb-1">略称(〜4文字)*</label>
                  <input id="adm-tshort" required maxlength="4" placeholder="RED"
                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white uppercase" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-300 mb-1">カラー</label>
                  <input id="adm-tcolor" type="color" value="#3b82f6"
                    class="w-full h-10 bg-slate-950 border border-slate-700 rounded-xl p-1 cursor-pointer" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-300 mb-1">アイコン</label>
                  <input id="adm-ticon" value="🐉" maxlength="2"
                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-center text-white" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">キャッチコピー</label>
                <input id="adm-tcatch" placeholder="例：一撃必殺の攻撃麻雀"
                  class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">チーム紹介</label>
                <textarea id="adm-tdesc" rows="2" placeholder="チームの雰囲気や目標など"
                  class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"></textarea>
              </div>
            </div>

            <!-- 既存チーム選択フォーム -->
            <div id="adm-team-existing-box" class="hidden space-y-2 p-3.5 rounded-xl bg-slate-900/70 border border-slate-700">
              <label class="block text-xs font-bold text-slate-300">所属するチームを選択</label>
              <select id="adm-team" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white">
                ${teamOpts || '<option value="t_admin">👑 N-LEAGUE 運営 (ADM)</option>'}
              </select>
              <p class="text-[11px] text-slate-400">※未定の場合は「N-LEAGUE 運営」を選び、後から管理者コンソールで別チームへ移動できます。</p>
            </div>
          </div>

          <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-sm shadow-lg">
            管理者として登録する
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  toggleAdminTeamMode(mode) {
    const isCreate = mode === 'create';
    document.getElementById('adm-team-mode').value = mode;
    document.getElementById('adm-team-create-box').classList.toggle('hidden', !isCreate);
    document.getElementById('adm-team-existing-box').classList.toggle('hidden', isCreate);

    document.getElementById('adm-tname').required = isCreate;
    document.getElementById('adm-tshort').required = isCreate;

    const btnCreate = document.getElementById('adm-mode-btn-create');
    const btnExisting = document.getElementById('adm-mode-btn-existing');
    btnCreate.className = isCreate
      ? 'py-2 rounded-lg text-xs font-bold bg-blue-600 text-white shadow transition'
      : 'py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
    btnExisting.className = !isCreate
      ? 'py-2 rounded-lg text-xs font-bold bg-blue-600 text-white shadow transition'
      : 'py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
  },

  async submitAdminRegister(e, token) {
    e.preventDefault();
    const fields = this.readCommonMemberFields('adm');
    if (!fields) return;

    const teamMode = document.getElementById('adm-team-mode').value;
    const payload = {
      token,
      teamMode,
      name: fields.name,
      jantamaId: fields.jantamaId,
      pin: fields.pin,
      confirmPin: fields.confirmPin,
      styleTags: fields.styleTags
    };

    if (teamMode === 'create') {
      payload.teamName = document.getElementById('adm-tname').value.trim();
      payload.shortName = document.getElementById('adm-tshort').value.trim();
      payload.color = document.getElementById('adm-tcolor').value;
      payload.icon = document.getElementById('adm-ticon').value.trim() || '🀄';
      payload.catchcopy = document.getElementById('adm-tcatch').value.trim();
      payload.description = document.getElementById('adm-tdesc').value.trim();
    } else {
      const teamSel = document.getElementById('adm-team');
      payload.teamId = teamSel ? teamSel.value : 't_admin';
    }

    try {
      const res = await NL.api.post('registerAdmin', payload, '管理者を登録中...');
      NL.api.setUserToken(res.userToken);
      this.cleanUrlQuery();
      this.showRegisterCompleteView({
        title: res.team
          ? `管理者登録とチーム「${res.team.name}」の設立が完了しました！`
          : '管理者登録が完了しました！',
        userName: res.me.name,
        userToken: res.userToken,
        teamForInvite: res.team || null
      });
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 3. リーダー登録＆チーム設立画面 ==================== */
  async showLeaderRegisterView(token) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'leader', token }, 'リーダー登録URLを確認中...');
      this.showGate(`
        <form onsubmit="NL.auth.submitLeaderRegister(event, '${NL.state.esc(token)}')" class="space-y-4">
          <div class="p-3 rounded-xl bg-blue-500/15 border border-blue-400/30">
            <div class="text-xs font-black text-blue-300">🚩 チーム設立＆リーダー登録</div>
            ${info.memo ? `<p class="text-[11px] text-slate-300 mt-1">案内メモ: ${NL.state.esc(info.memo)}</p>` : ''}
          </div>

          <div class="space-y-3 border-b border-slate-800 pb-4">
            <div class="text-xs font-black text-cyan-400">STEP 1：チーム情報</div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">チーム名 *</label>
              <input id="ldr-tname" required placeholder="例：RED DRAGONS" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div class="grid grid-cols-3 gap-2.5">
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">略称(〜4文字)*</label>
                <input id="ldr-tshort" required maxlength="4" placeholder="RED" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white uppercase" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">カラー</label>
                <input id="ldr-tcolor" type="color" value="#3b82f6" class="w-full h-10 bg-slate-900 border border-slate-700 rounded-xl p-1 cursor-pointer" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">アイコン</label>
                <input id="ldr-ticon" value="🐉" maxlength="2" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-center text-white" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">キャッチコピー</label>
              <input id="ldr-tcatch" placeholder="例：一撃必殺の攻撃麻雀" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1">チーム紹介</label>
              <textarea id="ldr-tdesc" rows="2" placeholder="チームの雰囲気や目標など" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"></textarea>
            </div>
          </div>

          <div class="space-y-3">
            <div class="text-xs font-black text-cyan-400">STEP 2：リーダー（あなた）の情報</div>
            ${this.renderCommonMemberFields('ldr', false)}
          </div>

          <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-black text-sm shadow-lg">
            チームを設立して招待URLを発行
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  async submitLeaderRegister(e, token) {
    e.preventDefault();
    const fields = this.readCommonMemberFields('ldr');
    if (!fields) return;
    try {
      const res = await NL.api.post('registerLeader', {
        token,
        teamName: document.getElementById('ldr-tname').value.trim(),
        shortName: document.getElementById('ldr-tshort').value.trim(),
        color: document.getElementById('ldr-tcolor').value,
        icon: document.getElementById('ldr-ticon').value.trim() || '🀄',
        catchcopy: document.getElementById('ldr-tcatch').value.trim(),
        description: document.getElementById('ldr-tdesc').value.trim(),
        leaderName: fields.name,
        jantamaId: fields.jantamaId,
        pin: fields.pin,
        confirmPin: fields.confirmPin,
        styleTags: fields.styleTags
      }, 'チームとリーダーを登録中...');

      NL.api.setUserToken(res.userToken);
      this.cleanUrlQuery();
      this.showRegisterCompleteView({
        title: `チーム「${res.team.name}」を設立しました！`,
        userName: res.me.name,
        userToken: res.userToken,
        teamForInvite: res.team
      });
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 4. チームメンバー登録画面 ==================== */
  async showMemberRegisterView(teamId, inviteToken) {
    try {
      const info = await NL.api.get('verifyInvite', { mode: 'member', teamId, token: inviteToken }, 'チーム招待情報を確認中...');
      const t = info.team;
      this.showGate(`
        <form onsubmit="NL.auth.submitMemberRegister(event, '${NL.state.esc(teamId)}', '${NL.state.esc(inviteToken)}')" class="space-y-4">
          <div class="p-4 rounded-xl bg-slate-900/90 border text-center space-y-1" style="border-color:${NL.state.esc(t.color)}66">
            <div class="text-3xl">${NL.state.esc(t.icon)}</div>
            <div class="text-xs font-bold" style="color:${NL.state.esc(t.color)}">TEAM MEMBER REGISTRATION</div>
            <h2 class="text-lg font-black text-white">${NL.state.esc(t.name)}</h2>
            ${t.catchcopy ? `<p class="text-xs text-slate-400">${NL.state.esc(t.catchcopy)}</p>` : ''}
          </div>
          ${this.renderCommonMemberFields('mem', false)}
          <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-500 text-white font-black text-sm shadow-lg">
            このチームへ参加登録する
          </button>
        </form>
      `);
    } catch (err) {
      this.showGateError(err.message);
    }
  },

  async submitMemberRegister(e, teamId, inviteToken) {
    e.preventDefault();
    const fields = this.readCommonMemberFields('mem');
    if (!fields) return;
    try {
      const res = await NL.api.post('registerMember', {
        teamId,
        inviteToken,
        name: fields.name,
        jantamaId: fields.jantamaId,
        pin: fields.pin,
        confirmPin: fields.confirmPin,
        styleTags: fields.styleTags
      }, 'メンバー登録中...');

      NL.api.setUserToken(res.userToken);
      this.cleanUrlQuery();
      this.showRegisterCompleteView({
        title: 'メンバー登録が完了しました！',
        userName: res.me.name,
        userToken: res.userToken
      });
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  /* ==================== 共通入力部品（雀魂ID/誕生日＋4桁PIN2回） ==================== */
  renderCommonMemberFields(prefix, isAdmin) {
    return `
      <div>
        <label class="block text-xs font-bold text-slate-300 mb-1">表示名（ニックネーム可）*</label>
        <input id="${prefix}-name" required placeholder="例：佐藤 健太"
          class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
      </div>
      <div>
        <label class="block text-xs font-bold text-slate-300 mb-1">雀魂ID（8〜9桁）*</label>
        <input id="${prefix}-jid" type="text" inputmode="numeric" pattern="\\d{4,9}" required
          placeholder="例：123456789（未プレイは生年月日8桁例:19900415）"
          class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        <p class="text-[11px] text-slate-400 mt-1">
          ※雀魂を未プレイの方は誕生日（推奨：西暦含む8桁／月日4桁も可）を入力してください。後日雀魂を始めた際はリーダーまたは管理者へ変更を依頼できます。
        </p>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN *</label>
          <input id="${prefix}-pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="半角数字4桁"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white tracking-widest" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">4桁PIN（確認）*</label>
          <input id="${prefix}-pin2" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="もう一度入力"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white tracking-widest" />
        </div>
      </div>
      <p class="text-[11px] text-slate-500 -mt-2">※「0000」は初期化専用のため設定できません。別端末から入る際に使用します。</p>
      ${isAdmin ? '' : `
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">雀風タグ（任意・カンマ区切り）</label>
          <input id="${prefix}-tags" placeholder="例：攻撃型, 門前派, 初心者歓迎"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </div>
      `}
    `;
  },

  readCommonMemberFields(prefix) {
    const name = document.getElementById(`${prefix}-name`).value.trim();
    const jantamaId = document.getElementById(`${prefix}-jid`).value.trim();
    const pin = document.getElementById(`${prefix}-pin`).value.trim();
    const confirmPin = document.getElementById(`${prefix}-pin2`).value.trim();
    const tagsEl = document.getElementById(`${prefix}-tags`);
    const styleTags = tagsEl
      ? tagsEl.value.split(/[,、]/).map(s => s.trim()).filter(Boolean)
      : [];

    if (!/^\d{4,9}$/.test(jantamaId)) {
      NL.api.toast('雀魂ID（8〜9桁）または誕生日（4〜8桁）を半角数字で入力してください。', 'error');
      return null;
    }
    if (!/^\d{4}$/.test(pin)) {
      NL.api.toast('PINは半角数字4桁で入力してください。', 'error');
      return null;
    }
    if (pin !== confirmPin) {
      NL.api.toast('確認用PINが一致しません。', 'error');
      return null;
    }
    if (pin === '0000') {
      NL.api.toast('「0000」は初期化専用のため設定できません。別の4桁を入力してください。', 'error');
      return null;
    }
    return { name, jantamaId, pin, confirmPin, styleTags };
  },

  /* ==================== 登録完了画面（専用アクセスURL ＋ リーダー用招待QR） ==================== */
  showRegisterCompleteView({ title, userName, userToken, teamForInvite = null }) {
    const directUrl = NL.state.buildDirectAccessUrl(userToken);
    const inviteUrl = teamForInvite ? NL.state.buildTeamInviteUrl(teamForInvite) : '';

    this.showGate(`
      <div class="space-y-5">
        <div class="text-center space-y-1">
          <div class="text-4xl">🎉</div>
          <h2 class="text-lg font-black text-white">${NL.state.esc(title)}</h2>
          <p class="text-xs text-slate-300">${NL.state.esc(userName)} さんの認証情報をこの端末に保存しました。</p>
        </div>

        ${inviteUrl ? `
          <div class="p-4 rounded-2xl bg-blue-500/10 border border-blue-400/30 space-y-3 text-center">
            <div class="text-xs font-black text-cyan-300">👥 チームメンバー登録用URL・QRコード</div>
            <p class="text-[11px] text-slate-300">このURLまたはQRコードをチームメンバーへ共有してください（後からメニューでも再表示できます）。</p>
            <div id="complete-invite-qr" class="flex justify-center"></div>
            <input type="text" readonly value="${NL.state.esc(inviteUrl)}"
              class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 font-mono" />
            <button type="button" onclick="NL.api.copyText('${NL.state.esc(inviteUrl)}', 'メンバー登録用URLをコピーしました！')"
              class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black">
              📋 メンバー登録用URLをコピー
            </button>
          </div>
        ` : ''}

        <div class="p-4 rounded-2xl bg-slate-900/90 border border-slate-700 space-y-2.5">
          <div class="text-xs font-black text-emerald-300">🔑 あなた専用のダイレクトアクセスURL</div>
          <p class="text-[11px] text-slate-400">通常URLからでも自動ログインできますが、LINE Keepやブックマークへ控えておくと別端末でも一発で入れます（他人に共有しないでください）。</p>
          <input type="text" readonly value="${NL.state.esc(directUrl)}"
            class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 font-mono" />
          <button type="button" onclick="NL.api.copyText('${NL.state.esc(directUrl)}', '専用アクセスURLをコピーしました！')"
            class="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
            📋 専用アクセスURLをコピー
          </button>
        </div>

        <button type="button" onclick="NL.main.boot()"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-sm shadow-lg">
          🚀 N-LEAGUE ポータルを開く
        </button>
      </div>
    `);

    if (inviteUrl) {
      NL.state.renderQr(document.getElementById('complete-invite-qr'), inviteUrl, 170);
    }
  },

  /* ==================== 管理者初期化(0000)後の強制PIN再設定モーダル ==================== */
  showForcePinResetModal() {
    NL.ui.openModal('🔐 新しい4桁PINを設定してください', `
      <form onsubmit="NL.auth.submitForcePinReset(event)" class="space-y-4">
        <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
          管理者によりPINが初期化（0000）されています。セキュリティ保護のため、新しい4桁の数字PINを登録してください。
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">新しい4桁PIN *</label>
          <input id="reset-pin1" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="半角数字4桁（0000以外）"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white tracking-widest" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">新しい4桁PIN（確認）*</label>
          <input id="reset-pin2" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required
            placeholder="もう一度入力"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white tracking-widest" />
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
          新しいPINを登録する
        </button>
      </form>
    `, { lockClose: true });
  },

  async submitForcePinReset(e) {
    e.preventDefault();
    const newPin = document.getElementById('reset-pin1').value.trim();
    const confirmPin = document.getElementById('reset-pin2').value.trim();
    if (!/^\d{4}$/.test(newPin) || newPin === '0000') {
      NL.api.toast('「0000」以外の半角数字4桁を入力してください。', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      NL.api.toast('確認用PINが一致しません。', 'error');
      return;
    }
    try {
      await NL.api.post('completePinReset', { newPin, confirmPin }, 'PINを更新中...');
      if (NL.state.me) NL.state.me.pinResetRequired = false;
      NL.ui.closeModal(true);
      NL.api.toast('新しい4桁PINを登録しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  logout() {
    if (!confirm('この端末のログイン情報を解除しますか？（再度入るには専用URLか雀魂ID＋PINが必要です）')) return;
    NL.api.setUserToken('');
    NL.ui.closeDrawer();
    this.showLoginView('ログアウトしました。');
  }
};
