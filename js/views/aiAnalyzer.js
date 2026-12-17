/**
 * N-LEAGUE AI牌姿解析（Phase 3: タスク 3-1）
 * - 四麻 / 三麻 / 自動判定 ＋ 自家・下家・対面・上家の複数河分離表示
 * - 画像送信前にブラウザ側Canvasで長辺1024px JPEGへ圧縮（容量超過時は自動再圧縮）
 * - AI認識手牌（13〜14枚）をタップで手動差し替え補正＆再分析
 * - オプチャ感想戦コピー ／ 何切る出題用JSONコピー
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.aiAnalyzer = {
  ALL_TILES_37: [
    'man1', 'man2', 'man3', 'man4', 'man5', 'man5r', 'man6', 'man7', 'man8', 'man9',
    'pin1', 'pin2', 'pin3', 'pin4', 'pin5', 'pin5r', 'pin6', 'pin7', 'pin8', 'pin9',
    'sho1', 'sho2', 'sho3', 'sho4', 'sho5', 'sho5r', 'sho6', 'sho7', 'sho8', 'sho9',
    'ton', 'nan', 'sha', 'pei', 'hak', 'hat', 'tyu'
  ],
  SANMA_BANNED: new Set(['man2', 'man3', 'man4', 'man5', 'man5r', 'man6', 'man7', 'man8']),

  _containerId: '',
  _ruleMode: 'auto',      // 'auto' | 'yonma' | 'sanma'
  _style: 'balance',      // 'balance' | 'speed' | 'defense'
  _memo: '',
  _imageDataUrl: '',
  _imageBase64: '',
  _mimeType: 'image/jpeg',
  _imageInfo: null,
  _analyzing: false,
  _error: '',
  _response: null,
  _editedHand: [],
  _handDirty: false,
  _editingSlotIdx: -1,

  ensureStyle() {
    if (document.getElementById('nl-ai-analyzer-style')) return;
    const style = document.createElement('style');
    style.id = 'nl-ai-analyzer-style';
    style.textContent = `
      .ai-tile-sm .tile-wrap { width: 24px; height: 34px; display: inline-flex; align-items: center; justify-content: center; }
      .ai-tile-sm .tile-wrap img { max-width: 24px; max-height: 34px; width: auto; height: auto; }
      .ai-tile-sm .tile-text-fallback { font-size: 9px; line-height: 1; padding: 2px; }
      .ai-tile-hand .tile-wrap { width: 32px; height: 44px; display: inline-flex; align-items: center; justify-content: center; }
      .ai-tile-hand .tile-wrap img { max-width: 32px; max-height: 44px; width: auto; height: auto; }
      @media (max-width: 480px) {
        .ai-tile-hand .tile-wrap { width: 26px; height: 36px; }
        .ai-tile-hand .tile-wrap img { max-width: 26px; max-height: 36px; }
      }
      .ai-tile-pick .tile-wrap { width: 30px; height: 42px; display: inline-flex; align-items: center; justify-content: center; }
      .ai-tile-pick .tile-wrap img { max-width: 30px; max-height: 42px; width: auto; height: auto; }
    `;
    document.head.appendChild(style);
  },

  mount(containerId) {
    this._containerId = containerId;
    this.ensureStyle();
    this.render();
  },

  setRuleMode(mode) {
    if (mode !== 'auto' && mode !== 'yonma' && mode !== 'sanma') return;
    this._ruleMode = mode;
    this.render();
  },

  setStyle(style) {
    if (style !== 'balance' && style !== 'speed' && style !== 'defense') return;
    this._style = style;
    this.render();
  },

  clearImage() {
    this._imageDataUrl = '';
    this._imageBase64 = '';
    this._imageInfo = null;
    this._error = '';
    this.render();
  },

  resetAll() {
    this._imageDataUrl = '';
    this._imageBase64 = '';
    this._imageInfo = null;
    this._error = '';
    this._response = null;
    this._editedHand = [];
    this._handDirty = false;
    this._memo = '';
    this.render();
  },

  resetHandToAi() {
    if (!this._response || !this._response.result) return;
    this._editedHand = [...(this._response.result.hand || [])];
    this._handDirty = false;
    this.render();
  },

  getEffectiveRule() {
    if (this._ruleMode === 'sanma' || this._ruleMode === 'yonma') return this._ruleMode;
    return (this._response && this._response.result && this._response.result.detectedRule === 'sanma')
      ? 'sanma'
      : 'yonma';
  },

  getCandidateTiles(rule) {
    const isSanma = rule === 'sanma';
    return this.ALL_TILES_37.filter(c => !(isSanma && this.SANMA_BANNED.has(c)));
  },

  /* ==================== 画像圧縮（長辺1024px・JPEG） ==================== */
  async onFileSelected(event) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    this._error = '';

    try {
      const compressed = await this.compressImage(file, 1024);
      this._imageDataUrl = compressed.dataUrl;
      this._imageBase64 = compressed.base64;
      this._mimeType = 'image/jpeg';
      this._imageInfo = {
        name: file.name,
        origW: compressed.origW,
        origH: compressed.origH,
        outW: compressed.outW,
        outH: compressed.outH,
        origKB: Math.round(file.size / 1024),
        outKB: Math.round((compressed.base64.length * 0.75) / 1024)
      };
      this.render();
    } catch (err) {
      this._error = err.message || '画像の読み込みに失敗しました。JPEG / PNG / WebP形式の画像をお試しください。';
      this.render();
    }
  },

  compressImage(file, maxDim = 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('画像ファイルの読み込みに失敗しました。'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('非対応の画像形式です（iPhoneのHEICの場合はスクリーンショットやJPEGで選択してください）。'));
        img.onload = () => {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          if (!origW || !origH) {
            reject(new Error('画像サイズを取得できませんでした。'));
            return;
          }

          let outW = origW;
          let outH = origH;
          if (Math.max(origW, origH) > maxDim) {
            const ratio = maxDim / Math.max(origW, origH);
            outW = Math.max(1, Math.round(origW * ratio));
            outH = Math.max(1, Math.round(origH * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, outW, outH);

          let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          let base64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, '');

          // 容量が大きければ品質を下げて再圧縮
          if (base64.length > 3500000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.65);
            base64 = dataUrl.replace(/^data:image\/[^;]+;base64,/, '');
          }
          if (base64.length > 5200000) {
            reject(new Error('圧縮後の画像サイズが上限を超えています。別の画像または少しトリミングした画像をお試しください。'));
            return;
          }

          resolve({ dataUrl, base64, origW, origH, outW, outH });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  },

  /* ==================== API呼び出し（初回解析 ／ 補正再分析） ==================== */
  async runAnalyze() {
    if (this._analyzing) return;
    if (!this._imageBase64) {
      NL.api.toast('先に卓写真またはスクリーンショットを選択してください。', 'error');
      return;
    }

    this._analyzing = true;
    this._error = '';
    this.render();

    try {
      const res = await NL.api.post('analyzeHandImage', {
        ruleMode: this._ruleMode,
        style: this._style,
        memo: this._memo.trim(),
        imageBase64: this._imageBase64,
        mimeType: this._mimeType
      }, 'AIが牌姿と複数の河を解析中...（約10〜20秒）');

      this._response = res;
      this._editedHand = [...((res && res.result && res.result.hand) || [])];
      this._handDirty = false;
      NL.api.toast('牌姿解析が完了しました！');
    } catch (err) {
      this._error = err.message || 'AI解析中にエラーが発生しました。';
      NL.api.toast(this._error, 'error');
    } finally {
      this._analyzing = false;
      this.render();
    }
  },

  async runReanalyze() {
    if (this._analyzing || !this._response || !this._response.result) return;
    if (this._editedHand.length < 13 || this._editedHand.length > 14) {
      NL.api.toast('再分析には手牌が13〜14枚必要です。', 'error');
      return;
    }

    this._analyzing = true;
    this._error = '';
    this.render();

    const prev = this._response.result;
    const keepHand = [...this._editedHand];

    try {
      const res = await NL.api.post('analyzeHandImage', {
        ruleMode: this.getEffectiveRule(),
        style: this._style,
        memo: this._memo.trim(),
        correctedHand: keepHand,
        boardContext: {
          detectedRule: prev.detectedRule,
          roundText: prev.roundText,
          doraIndicators: prev.doraIndicators || [],
          kitaCount: prev.kitaCount || 0,
          rivers: prev.rivers || {}
        }
      }, '補正した手牌・選択方針で再分析中...');

      // 手動確定した手牌と直前の複数河情報を優先保持
      if (res && res.result) {
        res.result.hand = keepHand;
        if (!res.result.rivers || (!res.result.rivers.self.visible && prev.rivers && prev.rivers.self && prev.rivers.self.visible)) {
          res.result.rivers = prev.rivers;
        }
      }

      this._response = res;
      this._editedHand = keepHand;
      this._handDirty = false;
      NL.api.toast('再分析が完了しました！');
    } catch (err) {
      this._error = err.message || '再分析中にエラーが発生しました。';
      NL.api.toast(this._error, 'error');
    } finally {
      this._analyzing = false;
      this.render();
    }
  },

  /* ==================== 手牌タップ補正ピッカー ==================== */
  openTilePicker(slotIdx) {
    if (slotIdx < 0 || slotIdx >= this._editedHand.length) return;
    this._editingSlotIdx = slotIdx;
    const currentCode = this._editedHand[slotIdx];
    const rule = this.getEffectiveRule();
    const tiles = this.getCandidateTiles(rule);
    const esc = NL.state.esc;

    const groups = [
      { label: '萬子', list: tiles.filter(c => c.startsWith('man')) },
      { label: '筒子', list: tiles.filter(c => c.startsWith('pin')) },
      { label: '索子', list: tiles.filter(c => c.startsWith('sho')) },
      { label: '字牌', list: tiles.filter(c => !c.startsWith('man') && !c.startsWith('pin') && !c.startsWith('sho')) }
    ].filter(g => g.list.length > 0);

    NL.ui.openModal(`🀄 ${slotIdx + 1}枚目の牌を修正`, `
      <div class="space-y-3 ai-tile-pick">
        <div class="flex items-center justify-between text-xs bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
          <div class="flex items-center gap-2">
            <span class="text-slate-400">現在の牌:</span>
            ${NL.state.renderTileImg(currentCode)}
            <strong class="text-white">${esc(NL.state.tileLabelText(currentCode))}</strong>
          </div>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold">
            ${rule === 'sanma' ? '三麻候補(29種)' : '四麻候補(37種)'}
          </span>
        </div>

        <div class="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
          ${groups.map(g => `
            <div class="space-y-1">
              <div class="text-[10px] font-bold text-slate-400">${esc(g.label)}</div>
              <div class="grid grid-cols-5 sm:grid-cols-7 gap-1.5">
                ${g.list.map(c => `
                  <button type="button" onclick="NL.views.aiAnalyzer.applyTilePick('${esc(c)}')"
                    class="p-1.5 rounded-xl border flex flex-col items-center justify-center transition ${c === currentCode ? 'bg-cyan-500/25 border-cyan-400' : 'bg-slate-900 hover:bg-slate-800 border-slate-800'}">
                    ${NL.state.renderTileImg(c)}
                    <span class="text-[9px] text-slate-300 mt-0.5 leading-none">${esc(NL.state.tileLabelText(c))}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `);
  },

  applyTilePick(code) {
    if (this._editingSlotIdx < 0 || this._editingSlotIdx >= this._editedHand.length) return;
    this._editedHand[this._editingSlotIdx] = code;
    this._handDirty = true;
    this._editingSlotIdx = -1;
    NL.ui.closeModal();
    this.render();
  },

  addHandSlot() {
    if (this._editedHand.length >= 14) return;
    this._editedHand.push('man1');
    this._handDirty = true;
    this.render();
    this.openTilePicker(this._editedHand.length - 1);
  },

  removeLastHandSlot() {
    if (this._editedHand.length <= 13) return;
    this._editedHand.pop();
    this._handDirty = true;
    this.render();
  },

  /* ==================== 共有・出力ヘルパー ==================== */
  copyShareText() {
    if (!this._response || !this._response.result) return;
    const r = this._response.result;
    const ruleLabel = r.detectedRule === 'sanma' ? '三麻' : '四麻';
    const styleLabel = { balance: 'バランス', speed: '効率重視', defense: '守備重視' }[this._style] || 'バランス';
    const handText = this._editedHand.map(c => NL.state.tileLabelText(c)).join(' ');

    const lines = [
      `【N-LEAGUE AI牌姿解析】${ruleLabel} / ${styleLabel}`,
      `場況：${r.roundText || '未検出'}${r.shantenText ? `（${r.shantenText}）` : ''}`,
      `手牌：${handText}`
    ];
    if (r.doraIndicators && r.doraIndicators.length) {
      lines.push(`ドラ表示：${r.doraIndicators.map(c => NL.state.tileLabelText(c)).join('・')}`);
    }
    if (Array.isArray(r.recommendations) && r.recommendations.length) {
      lines.push('--- 推奨打牌 ---');
      r.recommendations.forEach((rec, i) => {
        lines.push(`${i + 1}. ${rec.action} [${rec.tag}/${rec.score}点] ${rec.reason}`);
      });
    }
    if (r.summary) lines.push(`総評：${r.summary}`);

    NL.api.copyText(lines.join('\n'), 'オプチャ感想戦用テキストをコピーしました！');
  },

  copyNanikiruJson() {
    if (!this._response || !this._response.result) return;
    const r = this._response.result;
    const payload = {
      title: `${r.roundText || '対局振り返り'}（AI解析より）`,
      situation: `${r.detectedRule === 'sanma' ? '三麻' : '四麻'} / ${r.shantenText || ''} ${this._memo ? '/ ' + this._memo : ''}`.trim(),
      handJson: [...this._editedHand],
      choicesJson: (r.recommendations || []).map(rec => rec.tile).filter(Boolean),
      explanation: r.summary || ((r.recommendations && r.recommendations[0]) ? r.recommendations[0].reason : '')
    };
    NL.api.copyText(JSON.stringify(payload, null, 2), '何切る出題用JSONをコピーしました！');
  },

  /* ==================== 描画 ==================== */
  render() {
    const el = document.getElementById(this._containerId || 'labo-sub-content');
    if (!el) return;
    const esc = NL.state.esc;
    const hasKey = Boolean(NL.state.settings && NL.state.settings.hasGeminiApiKey);
    const isAdmin = Boolean(NL.state.me && NL.state.me.isAdmin);
    const res = this._response;
    const data = res ? res.result : null;

    const ruleBtns = [
      { id: 'auto', label: '🤖 自動判定' },
      { id: 'yonma', label: '4️⃣ 四麻' },
      { id: 'sanma', label: '3️⃣ 三麻' }
    ];
    const styleBtns = [
      { id: 'balance', label: '⚖️ バランス' },
      { id: 'speed', label: '⚡ 効率重視' },
      { id: 'defense', label: '🛡️ 守備重視' }
    ];

    el.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-lg font-black text-white">📸 AI牌姿解析（四麻・三麻／複数河対応）</h3>
            <p class="text-xs text-slate-400">卓写真や雀魂・天鳳スクショから、手牌と最大4方向の河を読み取って打牌候補を分析します。</p>
          </div>
          ${res ? `
            <span class="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 text-cyan-300 font-mono font-bold">
              本日残り約 ${res.remainingToday}回
            </span>
          ` : ''}
        </div>

        ${!hasKey ? `
          <div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 space-y-1">
            <strong>⚠️ Gemini APIキーが未設定です</strong>
            <p class="text-[11px] text-amber-200/90">
              ${isAdmin ? '管理者コンソール ＞ サイト共通設定 から Gemini APIキー を登録すると解析機能が使えます。' : '管理者がGemini APIキーを設定すると利用できるようになります。'}
            </p>
          </div>
        ` : ''}

        <!-- 入力コントロール -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- 左：画像アップロード＆プレビュー -->
            <div class="space-y-2.5">
              <label class="block text-xs font-bold text-slate-300">1. 卓写真・スクリーンショット</label>
              ${this._imageDataUrl ? `
                <div class="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
                  <img src="${this._imageDataUrl}" alt="解析対象画像" class="w-full max-h-60 object-contain mx-auto" />
                  <button type="button" onclick="NL.views.aiAnalyzer.clearImage()"
                    class="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-slate-950/85 hover:bg-rose-600 text-white text-[11px] font-bold border border-slate-700 transition">
                    × 外す
                  </button>
                </div>
                ${this._imageInfo ? `
                  <div class="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400 font-mono px-1">
                    <span class="truncate max-w-[180px]">${esc(this._imageInfo.name)}</span>
                    <span>${this._imageInfo.origW}×${this._imageInfo.origH} (${this._imageInfo.origKB}KB) → ${this._imageInfo.outW}×${this._imageInfo.outH} (${this._imageInfo.outKB}KB)</span>
                  </div>
                ` : ''}
              ` : `
                <label class="block border-2 border-dashed border-slate-700 hover:border-cyan-400/60 bg-slate-900/60 rounded-2xl p-6 text-center cursor-pointer transition">
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/*" class="hidden" onchange="NL.views.aiAnalyzer.onFileSelected(event)" />
                  <div class="text-3xl mb-2">📷</div>
                  <div class="text-xs sm:text-sm font-black text-white">画像を選択 / カメラで撮影</div>
                  <div class="text-[11px] text-slate-400 mt-1">送信前に自動で長辺1024px JPEGへ圧縮します（画像は保存されません）</div>
                </label>
              `}
            </div>

            <!-- 右：ルール・スタイル・メモ -->
            <div class="space-y-3">
              <div>
                <div class="text-xs font-bold text-slate-300 mb-1.5">2. 対局ルール</div>
                <div class="grid grid-cols-3 gap-1.5">
                  ${ruleBtns.map(b => `
                    <button type="button" onclick="NL.views.aiAnalyzer.setRuleMode('${b.id}')"
                      class="py-2 rounded-xl text-xs font-bold border transition ${this._ruleMode === b.id ? 'bg-blue-600/30 border-blue-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'}">
                      ${b.label}
                    </button>
                  `).join('')}
                </div>
              </div>

              <div>
                <div class="text-xs font-bold text-slate-300 mb-1.5">3. 打ち方スタイル</div>
                <div class="grid grid-cols-3 gap-1.5">
                  ${styleBtns.map(b => `
                    <button type="button" onclick="NL.views.aiAnalyzer.setStyle('${b.id}')"
                      class="py-2 rounded-xl text-xs font-bold border transition ${this._style === b.id ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'}">
                      ${b.label}
                    </button>
                  `).join('')}
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-300 mb-1">4. 補足メモ（任意）</label>
                <textarea rows="2" maxlength="300" placeholder="例：東2局8巡目、親リーチあり、ラス目なので打点重視"
                  oninput="NL.views.aiAnalyzer._memo = this.value"
                  class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">${esc(this._memo)}</textarea>
              </div>
            </div>
          </div>

          ${this._error ? `
            <div class="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">${esc(this._error)}</div>
          ` : ''}

          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="NL.views.aiAnalyzer.runAnalyze()" ${this._analyzing || !this._imageBase64 || !hasKey ? 'disabled' : ''}
              class="flex-1 min-w-[180px] py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm shadow-lg transition">
              ${this._analyzing ? '⏳ 解析中...' : '🔍 この画像をAI解析する'}
            </button>
            ${data ? `
              <button type="button" onclick="NL.views.aiAnalyzer.resetAll()"
                class="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold">
                クリア
              </button>
            ` : ''}
          </div>
        </div>

        <!-- 解析結果 -->
        ${data ? this.renderResult(data, res) : ''}
      </div>
    `;
  },

  renderResult(data, res) {
    const esc = NL.state.esc;
    const isSanma = data.detectedRule === 'sanma';
    const confBadge = {
      high: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
      medium: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
      low: 'bg-rose-500/20 text-rose-300 border-rose-400/30'
    }[data.confidence] || 'bg-slate-800 text-slate-300 border-slate-700';
    const confLabel = { high: '認識精度: 高', medium: '認識精度: 中（要確認）', low: '認識精度: 低（手動補正推奨）' }[data.confidence] || '認識精度: 中';

    const styleChanged = res && res.style && res.style !== this._style;

    return `
      <div class="space-y-4">
        <!-- 1. 場況サマリ -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3 border-indigo-500/30">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${isSanma ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'}">
                ${isSanma ? '三麻判定' : '四麻判定'}
              </span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${confBadge}">${confLabel}</span>
              ${data.shantenText ? `<span class="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 text-[11px] font-bold">${esc(data.shantenText)}</span>` : ''}
            </div>
            <span class="text-xs font-bold text-slate-300">${esc(data.roundText || '場況未検出')}</span>
          </div>

          ${data.confidenceNote ? `<p class="text-[11px] text-slate-400 bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-800">ℹ️ ${esc(data.confidenceNote)}</p>` : ''}

          <div class="flex flex-wrap items-center gap-4 text-xs ai-tile-sm">
            ${(data.doraIndicators && data.doraIndicators.length) ? `
              <div class="flex items-center gap-1.5">
                <span class="text-slate-400 font-bold">ドラ表示:</span>
                <div class="flex items-center gap-0.5">${data.doraIndicators.map(c => NL.state.renderTileImg(c)).join('')}</div>
              </div>
            ` : ''}
            ${isSanma ? `
              <div class="flex items-center gap-1.5">
                <span class="text-slate-400 font-bold">北抜き:</span>
                <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">${data.kitaCount || 0}枚</span>
              </div>
            ` : ''}
            ${(data.safeTiles && data.safeTiles.length) ? `
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-emerald-300 font-bold">安全候補:</span>
                <div class="flex flex-wrap items-center gap-0.5">${data.safeTiles.map(c => NL.state.renderTileImg(c)).join('')}</div>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- 2. AI認識手牌（タップで補正＆再分析） -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3 ai-tile-hand">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-black text-white">🀄 認識手牌（${this._editedHand.length}枚）</h4>
              <p class="text-[11px] text-slate-400">読み間違いがあれば牌をタップして差し替え、再分析できます。</p>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${this._editedHand.length < 14 ? `
                <button type="button" onclick="NL.views.aiAnalyzer.addHandSlot()"
                  class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-cyan-300">＋1枚追加</button>
              ` : `
                <button type="button" onclick="NL.views.aiAnalyzer.removeLastHandSlot()"
                  class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300">末尾1枚削除</button>
              `}
              ${this._handDirty ? `
                <button type="button" onclick="NL.views.aiAnalyzer.resetHandToAi()"
                  class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300">元に戻す</button>
              ` : ''}
            </div>
          </div>

          <div class="p-3 rounded-2xl bg-emerald-950/35 border border-emerald-500/25 flex flex-wrap items-end justify-center gap-1">
            ${this._editedHand.map((code, idx) => {
              const isTsumoSlot = (this._editedHand.length === 14 && idx === 13);
              return `
                <button type="button" onclick="NL.views.aiAnalyzer.openTilePicker(${idx})"
                  class="group relative p-0.5 rounded-lg border transition ${isTsumoSlot ? 'ml-2 border-amber-400/70 bg-amber-500/10' : 'border-transparent hover:border-cyan-400 hover:bg-cyan-500/15'}"
                  title="${idx + 1}枚目を修正">
                  ${isTsumoSlot ? '<span class="block text-[8px] font-black text-amber-300 text-center leading-none mb-0.5">ツモ</span>' : ''}
                  ${NL.state.renderTileImg(code)}
                </button>
              `;
            }).join('')}
          </div>

          ${(this._handDirty || styleChanged) ? `
            <button type="button" onclick="NL.views.aiAnalyzer.runReanalyze()" ${this._analyzing ? 'disabled' : ''}
              class="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs sm:text-sm shadow transition">
              🔄 ${this._handDirty ? '補正した手牌で再分析する' : '選択中の打ち方スタイルで再分析する'}
            </button>
          ` : `
            <button type="button" onclick="NL.views.aiAnalyzer.runReanalyze()" ${this._analyzing ? 'disabled' : ''}
              class="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition">
              同じ手牌・場況で再分析する
            </button>
          `}
        </div>

        <!-- 3. 推奨打牌トップ3 -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3 ai-tile-hand">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-sm font-black text-white">🎯 推奨打牌ランキング</h4>
            <div class="flex gap-1.5">
              <button type="button" onclick="NL.views.aiAnalyzer.copyShareText()"
                class="px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/30 text-[11px] font-bold text-emerald-200">
                📋 オプチャ共有
              </button>
              <button type="button" onclick="NL.views.aiAnalyzer.copyNanikiruJson()"
                class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300">
                JSONコピー
              </button>
            </div>
          </div>

          <div class="space-y-2.5">
            ${(data.recommendations || []).map((rec, i) => {
              const rankCls = i === 0
                ? 'border-amber-400/50 bg-amber-500/10'
                : (i === 1 ? 'border-cyan-500/35 bg-slate-900/80' : 'border-slate-800 bg-slate-900/60');
              const safetyCls = rec.safetyLevel === '現物' || rec.safetyLevel === '安全'
                ? 'text-emerald-300 bg-emerald-500/15'
                : (rec.safetyLevel === '危険' ? 'text-rose-300 bg-rose-500/15' : 'text-slate-300 bg-slate-800');
              return `
                <div class="p-3 rounded-xl border ${rankCls} flex items-start gap-3">
                  <div class="flex flex-col items-center shrink-0 min-w-[44px]">
                    <span class="text-[10px] font-black ${i === 0 ? 'text-amber-300' : 'text-slate-400'}">${i + 1}位</span>
                    <div class="mt-0.5">${rec.tile ? NL.state.renderTileImg(rec.tile) : ''}</div>
                  </div>
                  <div class="flex-1 min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-sm font-black text-white">${esc(rec.action)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold">${esc(rec.tag)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded font-bold ${safetyCls}">安全度: ${esc(rec.safetyLevel)}</span>
                      </div>
                      <span class="text-xs font-black font-mono text-amber-300">${rec.score}点</span>
                    </div>
                    ${rec.ukeireText ? `<div class="text-[11px] text-cyan-300/90">受け入れ：${esc(rec.ukeireText)}</div>` : ''}
                    <p class="text-xs text-slate-200 leading-relaxed">${esc(rec.reason)}</p>
                  </div>
                </div>
              `;
            }).join('') || '<p class="text-xs text-slate-400">推奨候補を取得できませんでした。</p>'}
          </div>

          ${data.summary ? `
            <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-200 leading-relaxed">
              <strong class="text-cyan-300">総評：</strong>${esc(data.summary)}
            </div>
          ` : ''}
        </div>

        <!-- 4. 卓上の複数河（自家・下家・対面・上家） -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-3 ai-tile-sm">
          <h4 class="text-sm font-black text-white">🌊 卓上の河・他家状況（${isSanma ? '3方向' : '4方向'}）</h4>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${this.renderRiverSeat('自家（あなた）', 'bg-cyan-500/20 text-cyan-300', data.rivers && data.rivers.self)}
            ${this.renderRiverSeat('下家（右）', 'bg-blue-500/20 text-blue-300', data.rivers && data.rivers.shimocha)}
            ${!isSanma ? this.renderRiverSeat('対面（奥）', 'bg-indigo-500/20 text-indigo-300', data.rivers && data.rivers.toimen) : ''}
            ${this.renderRiverSeat('上家（左）', 'bg-purple-500/20 text-purple-300', data.rivers && data.rivers.kamicha)}
          </div>
        </div>
      </div>
    `;
  },

  renderRiverSeat(label, badgeCls, seat) {
    const esc = NL.state.esc;
    if (!seat || !seat.visible) {
      return `
        <div class="p-3 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 space-y-1">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold px-2 py-0.5 rounded ${badgeCls}">${esc(label)}</span>
            <span class="text-[10px] text-slate-500">未検出・画角外</span>
          </div>
          ${seat && seat.notes ? `<p class="text-[11px] text-slate-500">${esc(seat.notes)}</p>` : ''}
        </div>
      `;
    }

    return `
      <div class="p-3 rounded-xl bg-slate-900/85 border ${seat.riichi ? 'border-rose-500/50' : 'border-slate-800'} space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded ${badgeCls}">${esc(label)}</span>
          <div class="flex items-center gap-1">
            ${seat.riichi ? '<span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-400/40">⚡ リーチ中</span>' : ''}
            <span class="text-[10px] text-slate-500 font-mono">${(seat.discards || []).length}枚切</span>
          </div>
        </div>

        ${(seat.discards && seat.discards.length) ? `
          <div class="flex flex-wrap gap-0.5">${seat.discards.map(c => NL.state.renderTileImg(c)).join('')}</div>
        ` : '<div class="text-[11px] text-slate-500">捨て牌の読み取りなし</div>'}

        ${(seat.melds && seat.melds.length) ? `
          <div class="flex flex-wrap gap-1 pt-0.5">
            ${seat.melds.map(m => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/30 font-bold">鳴き: ${esc(m)}</span>`).join('')}
          </div>
        ` : ''}

        ${seat.notes ? `<p class="text-[11px] text-slate-300 leading-relaxed">${esc(seat.notes)}</p>` : ''}
      </div>
    `;
  }
};
