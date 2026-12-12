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

    // 非表示側の required を外してフォーム送信ブロックを防止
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
