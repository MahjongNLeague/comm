/**
 * N-LEAGUE N-LABO（日替わり何切る・60秒クイズ・AI牌姿解析・性格診断・学習ロードマップ統合）
 * Phase 3 対応版
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.labo = {
  subTab: 'nanikiru', // 'nanikiru' | 'speedQuiz' | 'aiAnalyzer' | 'diagnosis' | 'roadmap'
  selectedQuestionId: '',

  ROADMAP_MODULES: [
    {
      level: '超入門',
      badgeCls: 'bg-emerald-500/20 text-emerald-300',
      items: [
        { id: 'r1', title: 'Nリーグ公式レギュレーションと対局マナーを把握する' },
        { id: 'r2', title: '基本の役（リーチ・タンヤオ・役牌・ピンフ・七対子）を覚える' },
        { id: 'r3', title: '符計算なしでも使える30符・40符の点数早見表を押さえる' }
      ]
    },
    {
      level: '初級',
      badgeCls: 'bg-cyan-500/20 text-cyan-300',
      items: [
        { id: 'r4', title: '5ブロック理論と孤立牌の切り順（牌効率の基礎）' },
        { id: 'r5', title: '先制リーチ判断（好形・愚形・打点と巡目の基準）' },
        { id: 'r6', title: '現物・スジ・ワンチャンスを使った基本のベタオリ' }
      ]
    },
    {
      level: '中級',
      badgeCls: 'bg-purple-500/20 text-purple-300',
      items: [
        { id: 'r7', title: '親リーチに対する押し引き基準（打点×巡目×残筋）' },
        { id: 'r8', title: '仕掛け（副露）の判断と他家の鳴き読みの基礎' },
        { id: 'r9', title: 'オーラスの着順条件計算と順位点意識の立ち回り' }
      ]
    }
  ],

  stopQuizIfRunning() {
    if (NL.views.speedQuiz && typeof NL.views.speedQuiz.unmount === 'function') {
      NL.views.speedQuiz.unmount();
    }
  },

  openSub(sub) {
    if (sub !== 'speedQuiz') {
      this.stopQuizIfRunning();
    }
    this.subTab = sub;
    NL.ui.switchTab('labo');
  },

  setSub(sub) {
    if (sub !== 'speedQuiz') {
      this.stopQuizIfRunning();
    }
    this.subTab = sub;
    this.render();
  },

  selectQuestion(qId) {
    this.selectedQuestionId = qId;
    this.render();
  },

  render() {
    const el = document.getElementById('tab-labo');
    if (!el) return;

    el.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-xl font-black text-white">📚 N-LABO（学習・診断）</h2>
        <button type="button" onclick="NL.views.labo.stopQuizIfRunning(); NL.ui.switchTab('regulations');"
          class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-cyan-300">
          📜 公式レギュレーション
        </button>
      </div>

      <div class="grid grid-cols-6 sm:grid-cols-5 gap-1.5 p-1 rounded-2xl bg-slate-900 border border-slate-800">
        <button type="button" onclick="NL.views.labo.setSub('nanikiru')"
          class="col-span-2 sm:col-span-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${this.subTab === 'nanikiru' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'}">
          🀄 何切る？
        </button>
        <button type="button" onclick="NL.views.labo.setSub('speedQuiz')"
          class="col-span-2 sm:col-span-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${this.subTab === 'speedQuiz' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}">
          ⏱️ 60秒クイズ
        </button>
        <button type="button" onclick="NL.views.labo.setSub('aiAnalyzer')"
          class="col-span-2 sm:col-span-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${this.subTab === 'aiAnalyzer' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}">
          📸 AI牌姿解析
        </button>
        <button type="button" onclick="NL.views.labo.setSub('diagnosis')"
          class="col-span-3 sm:col-span-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${this.subTab === 'diagnosis' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}">
          🔮 性格診断
        </button>
        <button type="button" onclick="NL.views.labo.setSub('roadmap')"
          class="col-span-3 sm:col-span-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-bold transition whitespace-nowrap ${this.subTab === 'roadmap' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'}">
          🗺️ ロードマップ
        </button>
      </div>

      <div id="labo-sub-container"></div>
    `;

    const subEl = document.getElementById('labo-sub-container');
    if (this.subTab === 'nanikiru') {
      this.renderNanikiru(subEl);
    } else if (this.subTab === 'speedQuiz') {
      if (NL.views.speedQuiz && typeof NL.views.speedQuiz.mount === 'function') {
        NL.views.speedQuiz.mount('labo-sub-container');
      } else {
        subEl.innerHTML = `<div class="glass rounded-2xl p-6 text-center text-xs text-rose-300">speedQuiz.js が読み込まれていません。index.html の &lt;script&gt; 設定とキャッシュを確認してください。</div>`;
      }
    } else if (this.subTab === 'aiAnalyzer') {
      if (NL.views.aiAnalyzer && typeof NL.views.aiAnalyzer.mount === 'function') {
        NL.views.aiAnalyzer.mount('labo-sub-container');
      } else {
        subEl.innerHTML = `<div class="glass rounded-2xl p-6 text-center text-xs text-rose-300">aiAnalyzer.js が読み込まれていません。index.html の &lt;script&gt; 設定とキャッシュを確認してください。</div>`;
      }
    } else if (this.subTab === 'diagnosis') {
      NL.views.diagnosis.render(subEl);
    } else {
      this.renderRoadmap(subEl);
    }
  },

  renderNanikiru(container) {
    const esc = NL.state.esc;
    const questions = NL.state.nanikiruQuestions || [];
    if (!questions.length) {
      container.innerHTML = `<div class="glass rounded-2xl p-6 text-center text-xs text-slate-400">出題データがありません。GASで日次生成を実行してください。</div>`;
      return;
    }

    if (!this.selectedQuestionId || !questions.some(q => q.questionId === this.selectedQuestionId)) {
      this.selectedQuestionId = questions[0].questionId;
    }

    const q = questions.find(item => item.questionId === this.selectedQuestionId) || questions[0];
    const votes = NL.state.nanikiruVotes.filter(v => v.questionId === q.questionId);
    const total = votes.length;
    const myVote = NL.state.me ? votes.find(v => v.playerId === NL.state.me.playerId) : null;
    const counts = (q.choices || []).map((_, idx) => votes.filter(v => v.choiceIndex === idx).length);

    container.innerHTML = `
      <div class="space-y-4">
        <!-- 日付切替セレクタ（直近14問） -->
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-400">出題アーカイブ（最新${questions.length}問）</span>
          <select onchange="NL.views.labo.selectQuestion(this.value)"
            class="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white max-w-[240px]">
            ${questions.map((item, idx) => `
              <option value="${esc(item.questionId)}" ${item.questionId === q.questionId ? 'selected' : ''}>
                ${idx === 0 ? '★ ' : ''}${esc(item.publishDate)} ${esc(item.title)}
              </option>
            `).join('')}
          </select>
        </div>

        <div class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-bold text-cyan-400">📅 ${esc(q.publishDate)} 出題</span>
              <span class="text-[10px] text-slate-500">回答数: ${total}名</span>
            </div>
            <h3 class="text-base sm:text-lg font-black text-white">${esc(q.title)}</h3>
            <p class="text-xs text-slate-300 leading-relaxed">${esc(q.situation)}</p>
          </div>

          <!-- 14枚の外部麻雀牌画像 -->
          <div class="p-3 rounded-2xl bg-emerald-950/75 border border-emerald-800/60">
            <div class="flex flex-wrap gap-1 justify-center sm:justify-start">
              ${(q.hand || []).map(code => NL.state.renderTileImg(code)).join('')}
            </div>
          </div>

          <!-- 3択投票ボタン -->
          <div class="space-y-2">
            <div class="text-xs font-bold text-slate-300">
              あなたの1打を選択してください ${myVote ? '（タップで回答変更可）' : ''}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
              ${(q.choices || []).map((tileCode, idx) => {
                const pct = total ? Math.round((counts[idx] / total) * 100) : 0;
                const isMine = myVote && myVote.choiceIndex === idx;
                return `
                  <button type="button" onclick="NL.views.labo.openVoteModal('${esc(q.questionId)}', ${idx}, '${esc(tileCode)}')"
                    class="p-3 rounded-xl border text-left transition space-y-2 ${isMine ? 'bg-cyan-500/20 border-cyan-400' : 'bg-slate-900 hover:bg-slate-800 border-slate-700'}">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <div class="scale-90 origin-left">${NL.state.renderTileImg(tileCode)}</div>
                        <div>
                          <div class="text-sm font-black text-white">${esc(NL.state.tileLabelText(tileCode))} 切り</div>
                          ${isMine ? '<span class="text-[10px] font-bold text-cyan-300">あなたの選択</span>' : ''}
                        </div>
                      </div>
                      <div class="text-right">
                        <div class="text-xs font-black text-cyan-300">${counts[idx]}票</div>
                        <div class="text-[10px] text-slate-400">${pct}%</div>
                      </div>
                    </div>
                    <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div class="h-full bg-gradient-to-r from-blue-500 to-cyan-400" style="width:${pct}%"></div>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- 解説（回答済みで自動表示、未回答でもボタンで開ける） -->
          ${myVote ? `
            <div class="p-3.5 rounded-xl bg-blue-500/10 border border-blue-400/30 space-y-1">
              <div class="text-xs font-black text-cyan-300">💡 解説・ポイント</div>
              <p class="text-xs text-slate-200 leading-relaxed">${esc(q.explanation || '解説は設定されていません。')}</p>
            </div>
          ` : `
            <details class="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <summary class="text-xs font-bold text-slate-400 cursor-pointer">💡 先に解説を見る</summary>
              <p class="text-xs text-slate-300 leading-relaxed mt-2">${esc(q.explanation || '解説は設定されていません。')}</p>
            </details>
          `}

          <!-- メンバーの意見一覧 -->
          <div class="space-y-2 pt-2 border-t border-slate-800">
            <div class="text-xs font-bold text-slate-400">メンバーのコメント（${votes.length}件）</div>
            ${votes.length ? [...votes].reverse().slice(0, 10).map(v => {
              const chCode = (q.choices || [])[v.choiceIndex] || '';
              return `
                <div class="text-xs bg-slate-900/80 border border-slate-800/80 rounded-xl px-3 py-2 flex items-start justify-between gap-2">
                  <div class="space-y-0.5">
                    <div>
                      <strong class="text-cyan-300">${esc(v.voterName)}</strong>
                      <span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-bold">${esc(NL.state.tileLabelText(chCode))}切り</span>
                    </div>
                    ${v.comment ? `<p class="text-slate-300">${esc(v.comment)}</p>` : ''}
                  </div>
                  <span class="text-[10px] text-slate-500 shrink-0">${esc(v.createdAt)}</span>
                </div>
              `;
            }).join('') : '<p class="text-xs text-slate-500">まだ回答がありません。最初の1票を投じてみましょう！</p>'}
          </div>
        </div>
      </div>
    `;
  },

  openVoteModal(questionId, choiceIndex, tileCode) {
    const esc = NL.state.esc;
    const prev = NL.state.me
      ? NL.state.nanikiruVotes.find(v => v.questionId === questionId && v.playerId === NL.state.me.playerId)
      : null;

    NL.ui.openModal(`🀄 「${NL.state.tileLabelText(tileCode)}切り」に投票`, `
      <form onsubmit="NL.views.labo.submitVote(event, '${esc(questionId)}', ${choiceIndex})" class="space-y-4">
        <div class="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
          ${NL.state.renderTileImg(tileCode)}
          <div class="text-xs text-slate-300">
            <strong class="text-white text-sm block">${esc(NL.state.tileLabelText(tileCode))} 切り</strong>
            選んだ理由を一言添えると、メンバー同士の勉強になります（空欄でも投票できます）。
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-300 mb-1">理由・コメント（任意・200文字まで）</label>
          <textarea id="nq-vote-comment" rows="3" maxlength="200" placeholder="例：受け入れ最大＋赤5pを活かすため"
            class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">${esc(prev ? prev.comment : '')}</textarea>
        </div>
        <button type="submit" class="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm">
          この1打で回答する
        </button>
      </form>
    `);
  },

  async submitVote(e, questionId, choiceIndex) {
    e.preventDefault();
    const comment = document.getElementById('nq-vote-comment').value.trim();
    try {
      const saved = await NL.api.post('voteNanikiru', { questionId, choiceIndex, comment }, '回答を送信中...');
      const idx = NL.state.nanikiruVotes.findIndex(v => v.questionId === questionId && v.playerId === saved.playerId);
      if (idx >= 0) NL.state.nanikiruVotes[idx] = saved;
      else NL.state.nanikiruVotes.push(saved);

      NL.ui.closeModal();
      NL.main.renderAll();
      NL.api.toast('回答を記録しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  renderRoadmap(container) {
    const esc = NL.state.esc;
    const done = JSON.parse(localStorage.getItem(NL.config.STORAGE_KEYS.ROADMAP_DONE) || '[]');
    const allItems = this.ROADMAP_MODULES.flatMap(m => m.items);
    const pct = Math.round((done.length / allItems.length) * 100);

    container.innerHTML = `
      <div class="space-y-4">
        <div class="glass rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="text-white">学習チェック進捗（この端末に保存）</span>
            <span class="text-cyan-400">${done.length} / ${allItems.length} (${pct}%)</span>
          </div>
          <div class="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
            <div class="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all" style="width:${pct}%"></div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${this.ROADMAP_MODULES.map(mod => `
            <div class="glass rounded-2xl p-4 space-y-3">
              <span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${mod.badgeCls}">${esc(mod.level)}</span>
              <div class="space-y-2">
                ${mod.items.map(it => {
                  const checked = done.includes(it.id);
                  return `
                    <label class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer hover:border-slate-700">
                      <input type="checkbox" ${checked ? 'checked' : ''} onchange="NL.views.labo.toggleRoadmap('${esc(it.id)}')" class="mt-0.5 accent-cyan-400" />
                      <span class="text-xs leading-relaxed ${checked ? 'line-through text-slate-500' : 'text-slate-200'}">${esc(it.title)}</span>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  toggleRoadmap(id) {
    const done = JSON.parse(localStorage.getItem(NL.config.STORAGE_KEYS.ROADMAP_DONE) || '[]');
    const idx = done.indexOf(id);
    if (idx >= 0) done.splice(idx, 1); else done.push(id);
    localStorage.setItem(NL.config.STORAGE_KEYS.ROADMAP_DONE, JSON.stringify(done));
    this.render();
  }
};
