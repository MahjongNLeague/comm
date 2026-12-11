/**
 * N-LEAGUE 麻雀性格診断（8問・4軸レーダーチャート・プロフィール反映）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.diagnosis = {
  step: 0,
  answers: [],

  QUESTIONS: [
    {
      q: '東1局、ドラなし愚形（カンチャン）のテンパイ。巡目は5巡目。',
      opts: [
        { label: '迷わず即リーチ！先制こそ正義', score: { atk: 3, def: 0, spd: 2, rom: 1 } },
        { label: '手変わりを待ってダマテンにする', score: { atk: 1, def: 2, spd: 1, rom: 1 } },
        { label: '打点が低いので手役・高打点へ組み直す', score: { atk: 2, def: 1, spd: 0, rom: 3 } }
      ]
    },
    {
      q: '他家から早い親リーチ！自分の手はドラ1の両面イーシャンテン。',
      opts: [
        { label: '自分の手も勝負手。無筋でもガンガン押す', score: { atk: 3, def: 0, spd: 1, rom: 2 } },
        { label: 'ワンチャンスや筋を選んで粘りつつ様子見', score: { atk: 1, def: 2, spd: 2, rom: 0 } },
        { label: '親リーチには逆らわない。即ベタオリ', score: { atk: 0, def: 3, spd: 1, rom: 0 } }
      ]
    },
    {
      q: '配牌で役牌がトイツ、ほかはバラバラ。1枚目が切られたら？',
      opts: [
        { label: '1枚目から即ポン！スピード重視で局を流す', score: { atk: 1, def: 1, spd: 3, rom: 0 } },
        { label: '1枚目はスルーして門前やホンイツの様子を見る', score: { atk: 2, def: 1, spd: 1, rom: 2 } },
        { label: '守備の要として抱えつつ、安手にはしない', score: { atk: 0, def: 3, spd: 0, rom: 2 } }
      ]
    },
    {
      q: '一番テンションが上がるアガリ方は？',
      opts: [
        { label: 'メンタンピン赤ドラの裏ドラ爆発！', score: { atk: 3, def: 0, spd: 1, rom: 2 } },
        { label: '三色・一通・役満など美しい手役のアガリ', score: { atk: 1, def: 1, spd: 0, rom: 3 } },
        { label: '仕掛けを駆使した1000点の電光石火の局回し', score: { atk: 1, def: 1, spd: 3, rom: 0 } }
      ]
    },
    {
      q: '自分がラス目（4着）で迎えた南2局。',
      opts: [
        { label: '倍満・跳満を狙って逆転トップまで見据える', score: { atk: 3, def: 0, spd: 0, rom: 3 } },
        { label: 'まずは3着浮上を最優先に手堅くアガリを拾う', score: { atk: 1, def: 2, spd: 3, rom: 0 } },
        { label: '放銃だけは避け、勝負できる局を冷静に待つ', score: { atk: 0, def: 3, spd: 1, rom: 1 } }
      ]
    },
    {
      q: 'トップ目で迎えたオーラス。2着目とは3,000点差。',
      opts: [
        { label: '最速で鳴いてでも1000点で終わらせる', score: { atk: 1, def: 1, spd: 3, rom: 0 } },
        { label: 'リーチで突き放して完全勝利を狙う', score: { atk: 3, def: 0, spd: 1, rom: 2 } },
        { label: '放銃リスクをゼロにしながらノーテン終了も視野', score: { atk: 0, def: 3, spd: 1, rom: 0 } }
      ]
    },
    {
      q: '麻雀で一番ストレスを感じるのは？',
      opts: [
        { label: 'オリたのに結局ツモられて点棒を減らすこと', score: { atk: 3, def: 0, spd: 1, rom: 2 } },
        { label: '押しすぎて高打点に放銃してしまうこと', score: { atk: 0, def: 3, spd: 1, rom: 0 } },
        { label: '手が進まず地蔵のまま半荘が終わること', score: { atk: 1, def: 0, spd: 3, rom: 1 } }
      ]
    },
    {
      q: 'チーム戦（Nリーグ）で自分の強みを発揮するなら？',
      opts: [
        { label: '大量リードを奪うエースアタッカー枠', score: { atk: 3, def: 0, spd: 1, rom: 2 } },
        { label: '絶対にラスを引かない安定の守護神枠', score: { atk: 0, def: 3, spd: 1, rom: 0 } },
        { label: '相手のチャンス手を潰すスピード＆撹乱枠', score: { atk: 1, def: 1, spd: 3, rom: 1 } }
      ]
    }
  ],

  render(container) {
    if (!container) return;
    const esc = NL.state.esc;

    if (this.step < this.QUESTIONS.length) {
      const q = this.QUESTIONS[this.step];
      const pct = Math.round((this.step / this.QUESTIONS.length) * 100);
      container.innerHTML = `
        <div class="glass rounded-2xl p-5 sm:p-6 space-y-5 max-w-2xl mx-auto">
          <div class="space-y-2">
            <div class="flex justify-between text-xs font-bold text-slate-400">
              <span>Q${this.step + 1} / ${this.QUESTIONS.length}</span>
              <span>${pct}%</span>
            </div>
            <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all" style="width:${pct}%"></div>
            </div>
          </div>
          <h3 class="text-base sm:text-lg font-black text-white leading-snug">${esc(q.q)}</h3>
          <div class="space-y-2.5">
            ${q.opts.map((opt, idx) => `
              <button type="button" onclick="NL.views.diagnosis.answer(${idx})"
                class="w-full text-left p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400 text-xs sm:text-sm font-bold text-slate-100 transition">
                ${esc(opt.label)}
              </button>
            `).join('')}
          </div>
          ${this.step > 0 ? `
            <button type="button" onclick="NL.views.diagnosis.prev()" class="text-xs font-bold text-slate-400 hover:text-white">
              ← 前の質問に戻る
            </button>
          ` : ''}
        </div>
      `;
      return;
    }

    const totals = this.calcTotals();
    const res = this.classify(totals);

    container.innerHTML = `
      <div class="glass rounded-2xl p-5 sm:p-6 space-y-5 max-w-2xl mx-auto text-center">
        <div class="space-y-1.5">
          <div class="text-4xl">${res.icon}</div>
          <div class="text-[11px] font-bold text-purple-300 tracking-widest">YOUR MAHJONG STYLE</div>
          <h3 class="text-2xl font-black text-white">${esc(res.type)}</h3>
          <p class="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">${esc(res.desc)}</p>
        </div>

        <div class="max-w-xs mx-auto h-60">
          <canvas id="diag-radar-chart"></canvas>
        </div>

        <div class="flex flex-wrap justify-center gap-2.5">
          <button type="button" onclick="NL.views.diagnosis.saveToProfile()"
            class="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-black shadow-lg">
            💾 マイプロフィールへ保存
          </button>
          <button type="button" onclick="NL.views.diagnosis.copyResult()"
            class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold">
            📋 結果をコピー
          </button>
          <button type="button" onclick="NL.views.diagnosis.reset()"
            class="px-4 py-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-200 border border-blue-500/30 text-xs font-bold">
            🔄 やり直す
          </button>
        </div>
      </div>
    `;

    const canvas = document.getElementById('diag-radar-chart');
    if (canvas && typeof Chart !== 'undefined') {
      if (NL.state.charts.diagRadar) NL.state.charts.diagRadar.destroy();
      NL.state.charts.diagRadar = new Chart(canvas.getContext('2d'), {
        type: 'radar',
        data: {
          labels: ['攻撃力', '守備力', 'スピード', '打点・ロマン'],
          datasets: [{
            label: '雀風パラメータ',
            data: [totals.atk, totals.def, totals.spd, totals.rom],
            backgroundColor: 'rgba(168, 85, 247, 0.28)',
            borderColor: '#a855f7',
            pointBackgroundColor: '#38bdf8',
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            r: {
              suggestedMin: 0,
              suggestedMax: 20,
              angleLines: { color: 'rgba(148,163,184,0.2)' },
              grid: { color: 'rgba(148,163,184,0.2)' },
              pointLabels: { color: '#e2e8f0', font: { size: 11, weight: 'bold' } },
              ticks: { display: false }
            }
          }
        }
      });
    }
  },

  answer(idx) {
    this.answers[this.step] = idx;
    this.step++;
    NL.views.labo.render();
  },

  prev() {
    if (this.step > 0) {
      this.step--;
      NL.views.labo.render();
    }
  },

  reset() {
    this.step = 0;
    this.answers = [];
    NL.views.labo.render();
  },

  calcTotals() {
    const totals = { atk: 0, def: 0, spd: 0, rom: 0 };
    this.answers.forEach((optIdx, qIdx) => {
      const s = this.QUESTIONS[qIdx].opts[optIdx].score;
      totals.atk += s.atk;
      totals.def += s.def;
      totals.spd += s.spd;
      totals.rom += s.rom;
    });
    return totals;
  },

  classify(t) {
    const top = Object.entries(t).sort((a, b) => b[1] - a[1])[0][0];
    if (top === 'atk' && t.rom >= 10) {
      return { type: '一撃必殺のロマン砲', icon: '💥', tag: 'ロマン派', desc: '高打点と勝負強さで卓を制圧するアタッカー。爆発したときの破壊力はリーグ屈指。' };
    }
    if (top === 'atk') {
      return { type: '剛腕ストライカー', icon: '🐉', tag: '攻撃型', desc: '先制リーチと押し返しで主導権を握る攻撃派。チームに勢いをもたらすエース気質。' };
    }
    if (top === 'def') {
      return { type: '精密デジタル雀士', icon: '🛡️', tag: '守備型', desc: '冷静なリスク管理と鉄壁のベタオリでラスを回避する守護神。長期戦で無類の強さを発揮。' };
    }
    if (top === 'spd') {
      return { type: '電光石火のスピードスター', icon: '🌪️', tag: 'スピード派', desc: '軽快な仕掛けと効率的な手組みで相手の大物手を蹴り飛ばす曲者タイプ。' };
    }
    return { type: '盤上のトリックスター', icon: '🃏', tag: '技巧派', desc: '美しい手役と柔軟な発想で卓を彩る策士。読みと創造力で相手を翻弄します。' };
  },

  async saveToProfile() {
    const totals = this.calcTotals();
    const res = this.classify(totals);
    try {
      await NL.api.post('updateMyPersonality', {
        personalityType: res.type,
        personalityScores: totals,
        addTag: res.tag
      }, '診断結果をプロフィールへ保存中...');

      if (NL.state.me) {
        NL.state.me.personalityType = res.type;
        NL.state.me.personalityScores = totals;
        if (!NL.state.me.styleTags.includes(res.tag)) NL.state.me.styleTags.push(res.tag);
        const p = NL.state.getPlayer(NL.state.me.playerId);
        if (p) {
          p.personalityType = res.type;
          if (!p.styleTags.includes(res.tag)) p.styleTags.push(res.tag);
        }
      }
      NL.main.renderAll();
      NL.api.toast('診断結果をプロフィールに反映しました！');
    } catch (err) {
      NL.api.toast(err.message, 'error');
    }
  },

  copyResult() {
    const res = this.classify(this.calcTotals());
    const name = NL.state.me ? `${NL.state.me.name}の` : '';
    NL.api.copyText(`🔮 N-LEAGUE 麻雀性格診断\n${name}診断タイプ：【${res.type}】\n${res.desc}`, '診断結果をコピーしました！');
  }
};
