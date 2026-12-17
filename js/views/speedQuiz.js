/**
 * N-LEAGUE 60秒スピード実戦クイズ ＆ トレーニング（Phase 3: タスク 3-2）
 * - タイムアタック: 60秒 / 20秒ごとLvアップ (Lv1:5pt, Lv2:10pt, Lv3:20pt) / 複利×1.1 (上限×2.00) / Top10登録
 * - トレーニング: ジャンル・難易度・問題数を絞り込み可能 / 制限時間なし / 詳細解説 / ランキング対象外
 * - プレーヤー名はシステムアカウント名（NL.state.me.name）を自動採用
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.speedQuiz = {
  // ===== 調整用定数（00_Config.gs の QUIZ_CONFIG と一致させること） =====
  CFG: {
    DURATION_SEC: 60,
    LEVEL_STEP_SEC: 20,
    LEVEL_POINTS: { 1: 5, 2: 10, 3: 20 },
    COMBO_BASE: 1.1,
    COMBO_MAX_MULT: 2.0
  },

  // ===== 簡易点数表（符計算なし） =====
  SIMPLE_POINTS: [
    { han: 1, label: '1翻',          oyaRon: '1500',  oyaTsumo: '500オール',   koRon: '1000',  koTsumo: '500/300',    lvRon: 1, lvTsumo: 2 },
    { han: 2, label: '2翻',          oyaRon: '3000',  oyaTsumo: '1000オール',  koRon: '2000',  koTsumo: '1000/500',   lvRon: 1, lvTsumo: 2 },
    { han: 3, label: '3翻',          oyaRon: '5800',  oyaTsumo: '2000オール',  koRon: '3900',  koTsumo: '2000/1000',  lvRon: 2, lvTsumo: 3 },
    { han: 4, label: '4翻（満貫）',   oyaRon: '12000', oyaTsumo: '4000オール',  koRon: '8000',  koTsumo: '4000/2000',  lvRon: 1, lvTsumo: 2 },
    { han: 6, label: '6翻（跳満）',   oyaRon: '18000', oyaTsumo: '6000オール',  koRon: '12000', koTsumo: '6000/3000',  lvRon: 2, lvTsumo: 3 },
    { han: 8, label: '8翻（倍満）',   oyaRon: '24000', oyaTsumo: '8000オール',  koRon: '16000', koTsumo: '8000/4000',  lvRon: 2, lvTsumo: 3 },
    { han: 11, label: '11翻（三倍満）', oyaRon: '36000', oyaTsumo: '12000オール', koRon: '24000', koTsumo: '12000/6000', lvRon: 3, lvTsumo: 3 },
    { han: 13, label: '13翻（役満）',  oyaRon: '48000', oyaTsumo: '16000オール', koRon: '32000', koTsumo: '16000/8000', lvRon: 3, lvTsumo: 3 }
  ],

  GENRE_META: {
    han:    { id: 'han',    label: '何翻？',          short: '翻数', color: 'bg-blue-500/20 text-blue-300 border-blue-400/30' },
    point:  { id: 'point',  label: '何点？（簡易）',   short: '点数', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
    yaku:   { id: 'yaku',   label: '役は？',          short: '役判定', color: 'bg-purple-500/20 text-purple-300 border-purple-400/30' },
    waits:  { id: 'waits',  label: '待ちの数は？',     short: '待ち数', color: 'bg-amber-500/20 text-amber-300 border-amber-400/30' }
  },

  // ===== 実行状態 =====
  _containerId: '',
  _screen: 'menu', // 'menu' | 'playing' | 'result' | 'ranking'
  _mode: 'timeattack', // 'timeattack' | 'training'
  _timerId: null,
  _startedAtMs: 0,
  _remainingSec: 60,
  _locked: false,

  // トレーニング絞込設定
  _trainCfg: {
    genres: ['han', 'point', 'yaku', 'waits'],
    levels: [1, 2, 3],
    limit: 10 // 0=エンドレス
  },

  // プレイ中スコア
  _run: {
    score: 0,
    correctCount: 0,
    totalAnswered: 0,
    streak: 0,
    maxCombo: 0,
    maxLevel: 1,
    currentQ: null,
    lastResultText: '',
    history: [],
    usedKeys: new Set(),
    submitState: 'idle', // 'idle' | 'saving' | 'saved' | 'error'
    submitMeta: null
  },

  /* ==================== 牌コード変換＆待ち牌厳密計算 ==================== */
  SHORT_TO_TILE: {
    m1: 'man1', m2: 'man2', m3: 'man3', m4: 'man4', m5: 'man5', m5r: 'man5r', m6: 'man6', m7: 'man7', m8: 'man8', m9: 'man9',
    p1: 'pin1', p2: 'pin2', p3: 'pin3', p4: 'pin4', p5: 'pin5', p5r: 'pin5r', p6: 'pin6', p7: 'pin7', p8: 'pin8', p9: 'pin9',
    s1: 'sho1', s2: 'sho2', s3: 'sho3', s4: 'sho4', s5: 'sho5', s5r: 'sho5r', s6: 'sho6', s7: 'sho7', s8: 'sho8', s9: 'sho9',
    ton: 'ton', nan: 'nan', sha: 'sha', pei: 'pei', hak: 'hak', hat: 'hat', tyu: 'tyu'
  },

  ALL_34_IDX_TO_CODE: [
    'man1','man2','man3','man4','man5','man6','man7','man8','man9',
    'pin1','pin2','pin3','pin4','pin5','pin6','pin7','pin8','pin9',
    'sho1','sho2','sho3','sho4','sho5','sho6','sho7','sho8','sho9',
    'ton','nan','sha','pei','hak','hat','tyu'
  ],

  tileCodeToIdx(code) {
    const clean = String(code || '').replace(/r$/, '');
    return this.ALL_34_IDX_TO_CODE.indexOf(clean);
  },

  mapShortCode(shortCode, suitMap) {
    const s = String(shortCode || '').trim();
    const m = s.match(/^([mps])([1-9])(r?)$/);
    if (m) {
      const mapped = suitMap ? (suitMap[m[1]] || m[1]) : m[1];
      return this.SHORT_TO_TILE[mapped + m[2] + m[3]] || s;
    }
    return this.SHORT_TO_TILE[s] || s;
  },

  randomSuitMap() {
    const suits = ['m', 'p', 's'];
    for (let i = suits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [suits[i], suits[j]] = [suits[j], suits[i]];
    }
    return { m: suits[0], p: suits[1], s: suits[2] };
  },

  sortTileCodes(codes) {
    const order = (c) => {
      const idx = this.tileCodeToIdx(c);
      return idx >= 0 ? idx * 2 + (String(c).endsWith('r') ? 1 : 0) : 999;
    };
    return [...codes].sort((a, b) => order(a) - order(b));
  },

  isStandardWin(counts) {
    const dfs = (c, setsLeft) => {
      if (setsLeft === 0) return true;
      let i = 0;
      while (i < 34 && c[i] === 0) i++;
      if (i >= 34) return true;
      if (c[i] >= 3) {
        c[i] -= 3;
        if (dfs(c, setsLeft - 1)) { c[i] += 3; return true; }
        c[i] += 3;
      }
      if (i < 27 && (i % 9) <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
        c[i]--; c[i + 1]--; c[i + 2]--;
        if (dfs(c, setsLeft - 1)) { c[i]++; c[i + 1]++; c[i + 2]++; return true; }
        c[i]++; c[i + 1]++; c[i + 2]++;
      }
      return false;
    };

    for (let p = 0; p < 34; p++) {
      if (counts[p] >= 2) {
        counts[p] -= 2;
        const ok = dfs(counts, 4);
        counts[p] += 2;
        if (ok) return true;
      }
    }
    return false;
  },

  isChiitoitsuWin(counts) {
    let pairs = 0;
    for (let i = 0; i < 34; i++) {
      if (counts[i] === 2) pairs++;
      else if (counts[i] !== 0) return false;
    }
    return pairs === 7;
  },

  isKokushiWin(counts) {
    const yao = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    let hasPair = false;
    for (const idx of yao) {
      if (counts[idx] === 0) return false;
      if (counts[idx] === 2) hasPair = true;
    }
    return hasPair;
  },

  getWaits(codes13) {
    const counts = new Array(34).fill(0);
    for (const code of codes13) {
      const idx = this.tileCodeToIdx(code);
      if (idx >= 0) counts[idx]++;
    }
    const waits = [];
    for (let t = 0; t < 34; t++) {
      if (counts[t] >= 4) continue;
      counts[t]++;
      if (this.isStandardWin(counts) || this.isChiitoitsuWin(counts) || this.isKokushiWin(counts)) {
        waits.push(this.ALL_34_IDX_TO_CODE[t]);
      }
      counts[t]--;
    }
    return waits;
  },

  /* ==================== 検証済み問題テンプレートプール ==================== */
  WAITS_TEMPLATES: [
    // Lv1 (1〜2種待ち・基本形)
    { id: 'w1', lv: 1, tiles: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','ton','ton','m5','m6'], hint: '両面（リャンメン）待ちの基本形。' },
    { id: 'w2', lv: 1, tiles: ['m2','m3','m4','p1','p2','p3','s6','s7','s8','hak','hak','s2','s4'], hint: '間（カン）を埋めるカンチャン待ち。' },
    { id: 'w3', lv: 1, tiles: ['m4','m5','m6','p5','p6','p7','s2','s3','s4','nan','nan','m1','m2'], hint: '端にかかるペンチャン待ち。' },
    { id: 'w4', lv: 1, tiles: ['m2','m3','m4','p6','p7','p8','s3','s4','s5','m8','m8','hat','hat'], hint: '対子2つのシャンポン待ち。' },
    { id: 'w5', lv: 1, tiles: ['m1','m2','m3','p2','p3','p4','s5','s6','s7','tyu','tyu','tyu','m9'], hint: '頭を探す単騎待ち。' },
    // Lv2 (2〜3種待ち・変則形)
    { id: 'w6', lv: 2, tiles: ['m2','m3','m4','p6','p7','p8','s1','s2','s3','m5','m6','m7','m8'], hint: '4連形（ノベタン）で両端の単騎待ち。' },
    { id: 'w7', lv: 2, tiles: ['m1','m2','m3','p3','p4','p5','s7','s8','s9','m5','m6','m7','m7'], hint: '順子＋対子の亜両面形。' },
    { id: 'w8', lv: 2, tiles: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','s2','s2','s2','s3'], hint: '暗刻＋単牌（2223形）の3面張。' },
    { id: 'w9', lv: 2, tiles: ['m1','m2','m3','p2','p3','p4','hak','hak','s2','s3','s4','s5','s6'], hint: '5連形（23456）の三面張。' },
    { id: 'w10', lv: 2, tiles: ['m1','m2','m3','p6','p7','p8','s4','s5','s6','m5','m5','m6','m7'], hint: '対子と両面がくっついた複合形。' },
    // Lv3 (4〜13種待ち・多面張＆清一色＆特殊形)
    { id: 'w11', lv: 3, tiles: ['m2','m2','m2','m3','m4','m5','m6','p1','p1','p1','s7','s8','s9'], hint: '暗刻＋4連形（2223456）の4種待ち。' },
    { id: 'w12', lv: 3, tiles: ['m2','m3','m3','m3','m4','m5','m6','p8','p8','p8','s4','s5','s6'], hint: '中膨れ＋暗刻複合の4種待ち。' },
    { id: 'w13', lv: 3, tiles: ['m2','m3','m4','m5','m6','m7','m8','m9','m9','m9','s2','s2','s2'], hint: '清一色系の長い連続形＋暗刻の多面張。' },
    { id: 'w14', lv: 3, tiles: ['m1','m1','m1','m2','m3','m4','m5','m6','m7','m8','m9','m9','m9'], hint: '九蓮宝燈（純正9面張）。' },
    { id: 'w15', lv: 3, tiles: ['m1','m9','p1','p9','s1','s9','ton','nan','sha','pei','hak','hat','tyu'], hint: '国士無双13面待ち。', noSuitPermute: true }
  ],

  HAN_TEMPLATES: [
    // Lv1
    {
      id: 'h1', lv: 1, han: 1, badges: ['鳴き(ポンあり)', 'ロン', 'ドラ0'],
      tiles: ['m2','m3','m4','p3','p4','p5','m6','m7','m8','s2','s2'],
      melds: ['ポン: 8s8s8s'], winTile: 's2',
      exp: '鳴いた断么九（タンヤオ）のみ＝1翻。'
    },
    {
      id: 'h2', lv: 1, han: 1, badges: ['東場・南家', '鳴き(ポンあり)', 'ロン', 'ドラ0'],
      tiles: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m9','m9'],
      melds: ['ポン: 白白白'], winTile: 'm9',
      exp: '役牌（白）のみ＝1翻。'
    },
    {
      id: 'h3', lv: 1, han: 2, badges: ['東場・南家', 'リーチ', 'ツモ', 'ドラ0'],
      tiles: ['m1','m2','m3','p4','p6','s7','s8','s9','m9','m9','m9','s3','s3'],
      melds: [], winTile: 'p5',
      exp: 'リーチ(1)＋門前清自摸和(1)＝2翻。カンチャン＆暗刻ありなので平和は不成立。'
    },
    {
      id: 'h4', lv: 1, han: 2, badges: ['門前', 'ロン', 'ドラ0'],
      tiles: ['m1','m1','m9','m9','p2','p2','p8','p8','s3','s3','s7','s7','hak'],
      melds: [], winTile: 'hak',
      exp: '七対子＝2翻。'
    },
    {
      id: 'h5', lv: 1, han: 2, badges: ['東場・西家', '鳴き(ポンあり)', 'ロン', 'ドラ0'],
      tiles: ['s3','s3','s3','m7','m7','m7','nan'],
      melds: ['ポン: 1m1m1m', 'ポン: 9p9p9p'], winTile: 'nan',
      exp: '南はオタ風のため役牌不成立。対々和のみ＝2翻。'
    },
    // Lv2
    {
      id: 'h6', lv: 2, han: 2, badges: ['東場・南家', '鳴き(ポンあり)', 'ロン', 'ドラ0'],
      tiles: ['m2','m3','m4','m7','m8','m9','m5'],
      melds: ['ポン: 北北北', 'ポン: 1m1m1m'], winTile: 'm5',
      exp: '混一色の喰い下がり＝2翻（北はオタ風）。'
    },
    {
      id: 'h7', lv: 2, han: 1, badges: ['東場・南家', '鳴き(チーあり)', 'ロン', 'ドラ0'],
      tiles: ['m4','m5','m6','m7','m8','m9','p2','p3','p4','s9'],
      melds: ['チー: 1m2m3m'], winTile: 's9',
      exp: '一気通貫は鳴くと喰い下がりで1翻。'
    },
    {
      id: 'h8', lv: 2, han: 3, badges: ['東場・南家', 'リーチ', 'ロン', 'ドラ表示: 北(ドラ0)'],
      tiles: ['m1','m2','m3','p7','p8','p9','s3','s4','s5','p2','p2','m5r','m6'],
      melds: [], winTile: 'm7',
      exp: 'リーチ(1)＋平和(1)＋赤ドラ(1)＝3翻。1m・9pがあるのでタンヤオは不成立。'
    },
    {
      id: 'h9', lv: 2, han: 2, badges: ['東場・南家', '鳴き(ポンあり)', 'ロン', 'ドラ0'],
      tiles: ['m1','m2','m3','p7','p8','p9','s1','s2','s3','pei'],
      melds: ['ポン: 白白白'], winTile: 'pei',
      exp: 'チャンタ鳴き(1)＋白(1)＝2翻（北はオタ風）。'
    },
    {
      id: 'h10', lv: 2, han: 3, badges: ['リーチ', '一発', 'ロン', 'ドラ0'],
      tiles: ['m2','m3','m4','p3','p4','p5','s2','s3','s4','m6','m8','s6','s6'],
      melds: [], winTile: 'm7',
      exp: 'リーチ(1)＋一発(1)＋タンヤオ(1)＝3翻（カン7m待ちのため平和なし）。'
    },
    // Lv3
    {
      id: 'h11', lv: 3, han: 5, badges: ['東場・南家', '門前', 'ロン', 'ドラ表示: 1p(ドラ2p)'],
      tiles: ['p2','p3','p4','p5','p6','p7','p9','p9','p9','hat','hat','hat','sha'],
      melds: [], winTile: 'sha',
      exp: '混一色・門前(3)＋發(1)＋ドラ2p(1)＝5翻（満貫）。'
    },
    {
      id: 'h12', lv: 3, han: 5, badges: ['東場・南家', 'リーチ', 'ツモ', 'ドラ表示: 西(ドラ0)'],
      tiles: ['m2','m3','m4','p2','p3','p4','s2','s3','s7','s8','s9','p9','p9'],
      melds: [], winTile: 's4',
      exp: 'リーチ(1)＋ツモ(1)＋平和(1)＋三色同順(2)＝5翻（満貫）。'
    },
    {
      id: 'h13', lv: 3, han: 5, badges: ['東場・南家', '鳴き(チーあり)', 'ロン', 'ドラ表示: 9m(ドラ0)'],
      tiles: ['p2','p3','p4','p5','p6','p7','p6','p7','p8','p9'],
      melds: ['チー: 1p2p3p'], winTile: 'p9',
      exp: '清一色の喰い下がり＝5翻（満貫）。一通・一盃口・チャンタはいずれも不成立。'
    },
    {
      id: 'h14', lv: 3, han: 6, badges: ['リーチ', 'ロン', 'ドラ表示: 1m(ドラ2m)'],
      tiles: ['m2','m2','m5','m5r','m9','m9','p3','p3','p8','p8','s4','s4','s6'],
      melds: [], winTile: 's6',
      exp: 'リーチ(1)＋七対子(2)＋赤5m(1)＋ドラ2m×2枚(2)＝6翻（跳満）。'
    },
    {
      id: 'h15', lv: 3, han: 4, badges: ['東場・南家', '門前', 'ツモ', 'ドラ表示: 北(ドラ0)'],
      tiles: ['m3','m3','m4','m4','m5','m5','p2','p3','p4','s4','s4','s7','s8'],
      melds: [], winTile: 's6',
      exp: '門前ツモ(1)＋タンヤオ(1)＋平和(1)＋一盃口(1)＝4翻。'
    }
  ],

  YAKU_TEMPLATES: [
    // Lv1
    {
      id: 'y1', lv: 1, answer: '断么九（タンヤオ）',
      wrongs: ['平和（ピンフ）', '一盃口', '混全帯么九'],
      badges: ['鳴き(ポンあり)', 'ロン'],
      tiles: ['m2','m3','m4','p4','p5','p6','m6','m7','m8','s3'],
      melds: ['ポン: 8s8s8s'], winTile: 's3',
      exp: 'すべて2〜8の数牌（中張牌）で構成されたタンヤオ。'
    },
    {
      id: 'y2', lv: 1, answer: '役牌（中）',
      wrongs: ['対々和', '三色同順', '混老頭'],
      badges: ['東場・南家', '鳴き(ポンあり)', 'ロン'],
      tiles: ['m1','m2','m3','p4','p5','p6','s7','s8','s9','m9'],
      melds: ['ポン: 中中中'], winTile: 'm9',
      exp: '三元牌「中」の刻子がある役牌。'
    },
    {
      id: 'y3', lv: 1, answer: '七対子',
      wrongs: ['二盃口', '対々和', '一盃口'],
      badges: ['門前', 'ロン'],
      tiles: ['m1','m1','m9','m9','p2','p2','p7','p7','s3','s3','s8','s8','ton'],
      melds: [], winTile: 'ton',
      exp: '7種類の対子を揃えた七対子（チートイツ）。'
    },
    {
      id: 'y4', lv: 1, answer: '対々和',
      wrongs: ['三暗刻', '混老頭', '七対子'],
      badges: ['東場・南家', '鳴き(ポンあり)', 'ロン'],
      tiles: ['s4','s4','s4','m7','m7','m7','sha'],
      melds: ['ポン: 2m2m2m', 'ポン: 9p9p9p'], winTile: 'sha',
      exp: '4つの面子がすべて刻子（ポン・暗刻）の対々和。'
    },
    {
      id: 'y5', lv: 1, answer: '一気通貫',
      wrongs: ['三色同順', '混一色', '純全帯么九'],
      badges: ['東場・南家', '鳴き(チーあり)', 'ロン'],
      tiles: ['m4','m5','m6','m7','m8','m9','p2','p3','p4','s9'],
      melds: ['チー: 1m2m3m'], winTile: 's9',
      exp: '同じスート（萬子）で123・456・789を揃えた一気通貫。'
    },
    // Lv2
    {
      id: 'y6', lv: 2, answer: '三色同順',
      wrongs: ['一気通貫', '一盃口', '三色同刻'],
      badges: ['東場・南家', '門前', 'ロン'],
      tiles: ['m2','m3','m4','p2','p3','p4','s2','s3','s4','p7','p8','p9','m9'],
      melds: [], winTile: 'm9',
      exp: '萬・筒・索の3スートで同じ順子（234）を揃えた三色同順。'
    },
    {
      id: 'y7', lv: 2, answer: '混一色',
      wrongs: ['清一色', '一気通貫', '混全帯么九'],
      badges: ['東場・南家', '鳴き(ポンあり)', 'ロン'],
      tiles: ['m1','m2','m3','m2','m3','m4','m7','m8','m9','sha'],
      melds: ['ポン: 北北北'], winTile: 'sha',
      exp: '1種類の数牌（萬子）と字牌のみで構成された混一色。'
    },
    {
      id: 'y8', lv: 2, answer: '一盃口',
      wrongs: ['二盃口', '三色同順', '一気通貫'],
      badges: ['東場・西家', '門前', 'ロン'],
      tiles: ['m1','m1','m2','m2','m3','m3','p5','p6','p7','s7','s8','nan','nan'],
      melds: [], winTile: 's9',
      exp: '門前で同じ順子（123m）を2組揃えた一盃口（ペン9sなので平和なし）。'
    },
    {
      id: 'y9', lv: 2, answer: '混全帯么九（チャンタ）',
      wrongs: ['純全帯么九', '混老頭', '一気通貫'],
      badges: ['東場・南家', '鳴き(チーあり)', 'ロン'],
      tiles: ['p7','p8','p9','s1','s2','s3','sha','sha','sha','pei'],
      melds: ['チー: 1m2m3m'], winTile: 'pei',
      exp: 'すべての面子と雀頭に么九牌（1・9・字牌）を含み、順子もあるためチャンタ。'
    },
    {
      id: 'y10', lv: 2, answer: '三暗刻',
      wrongs: ['対々和', '四暗刻', '三色同刻'],
      badges: ['東場・南家', '門前', 'ロン'],
      tiles: ['m2','m2','m2','p5','p5','p5','s8','s8','s8','m6','m7','m8','s1'],
      melds: [], winTile: 's1',
      exp: '門前で完成した3つの暗刻を持つ三暗刻（順子があるため対々和ではない）。'
    },
    // Lv3
    {
      id: 'y11', lv: 3, answer: '純全帯么九（ジュンチャン）',
      wrongs: ['混全帯么九', '混老頭', '一気通貫'],
      badges: ['鳴き(チーあり)', 'ロン'],
      tiles: ['m7','m8','m9','p1','p2','p3','s7','s8','s9','p9'],
      melds: ['チー: 1m2m3m'], winTile: 'p9',
      exp: '字牌を含まず、1・9の数牌だけで全ブロックを構成したジュンチャン。'
    },
    {
      id: 'y12', lv: 3, answer: '混老頭（＋対々和）',
      wrongs: ['清老頭', '混全帯么九', '純全帯么九'],
      badges: ['東場・南家', '鳴き(ポンあり)', 'ロン'],
      tiles: ['s1','s1','s1','ton','ton','ton','sha'],
      melds: ['ポン: 1m1m1m', 'ポン: 9p9p9p'], winTile: 'sha',
      exp: '1・9と字牌のみで構成された混老頭（対々和とも複合）。'
    },
    {
      id: 'y13', lv: 3, answer: '二盃口',
      wrongs: ['七対子', '一盃口', '純全帯么九'],
      badges: ['門前', 'ロン'],
      tiles: ['m1','m1','m2','m2','m3','m3','p6','p6','p7','p7','p8','p8','s9'],
      melds: [], winTile: 's9',
      exp: '同じ順子のペアが2組（112233m・667788p）の二盃口（七対子とは複合しない）。'
    },
    {
      id: 'y14', lv: 3, answer: '清一色',
      wrongs: ['混一色', '一気通貫', '二盃口'],
      badges: ['鳴き(チーあり)', 'ロン'],
      tiles: ['s2','s3','s4','s5','s6','s7','s7','s8','s9','s4'],
      melds: ['チー: 1s2s3s'], winTile: 's4',
      exp: '字牌を含まず1種類の数牌（索子）だけで構成された清一色。'
    },
    {
      id: 'y15', lv: 3, answer: '小三元',
      wrongs: ['大三元', '混老頭', '混一色'],
      badges: ['東場・南家', '鳴き(ポンあり)', 'ロン'],
      tiles: ['m1','m2','m3','p5','p6','p7','tyu'],
      melds: ['ポン: 白白白', 'ポン: 發發發'], winTile: 'tyu',
      exp: '三元牌のうち2種が刻子、1種が雀頭の小三元。'
    }
  ],

  /* ==================== 問題生成エンジン ==================== */
  shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  formatMeldText(str, suitMap) {
    return String(str || '').replace(/([1-9])([mps])/g, (_, num, s) => {
      const mapped = suitMap ? (suitMap[s] || s) : s;
      const kanji = mapped === 'm' ? '萬' : (mapped === 'p' ? '筒' : '索');
      return num + kanji;
    });
  },

  buildQuestion(genre, level) {
    const r = this._run;
    if (genre === 'waits') {
      const pool = this.WAITS_TEMPLATES.filter(q => q.lv === level);
      let pick = this.shuffle(pool).find(q => !r.usedKeys.has(`w_${q.id}`)) || this.shuffle(pool)[0];
      r.usedKeys.add(`w_${pick.id}`);
      const suitMap = pick.noSuitPermute ? null : this.randomSuitMap();
      const codes13 = this.sortTileCodes(pick.tiles.map(t => this.mapShortCode(t, suitMap)));
      const waits = this.getWaits(codes13);
      const ansNum = waits.length;

      const candSet = new Set([ansNum]);
      const offsets = ansNum <= 2 ? [1, 2, 3] : (ansNum <= 4 ? [-1, 1, 2, -2] : [-2, -1, 1, 2, -3]);
      for (const d of this.shuffle(offsets)) {
        const v = ansNum + d;
        if (v >= 1 && v <= 13) candSet.add(v);
        if (candSet.size >= 4) break;
      }
      for (let v = 1; candSet.size < 4; v++) candSet.add(v);
      const choices = [...candSet].sort((a, b) => a - b).map(v => ({ label: `${v}種待ち`, value: `${v}` }));

      return {
        genre: 'waits',
        level,
        title: 'この13枚テンパイの待ちは何種類？',
        badges: ['テンパイ13枚', '待ちの種類数'],
        tiles: codes13,
        melds: [],
        winTile: '',
        choices,
        answer: `${ansNum}`,
        answerLabel: `${ansNum}種待ち`,
        waits,
        exp: `${pick.hint} 待ち牌は ${waits.map(c => NL.state.tileLabelText(c)).join('・')} の計${ansNum}種類。`
      };
    }

    if (genre === 'han') {
      const pool = this.HAN_TEMPLATES.filter(q => q.lv === level);
      let pick = this.shuffle(pool).find(q => !r.usedKeys.has(`h_${q.id}`)) || this.shuffle(pool)[0];
      r.usedKeys.add(`h_${pick.id}`);
      const suitMap = this.randomSuitMap();
      const codes = this.sortTileCodes(pick.tiles.map(t => this.mapShortCode(t, suitMap)));
      const winTile = this.mapShortCode(pick.winTile, suitMap);
      const melds = (pick.melds || []).map(m => this.formatMeldText(m, suitMap));
      const badges = (pick.badges || []).map(b => this.formatMeldText(b, suitMap));

      const ansNum = pick.han;
      const candSet = new Set([ansNum]);
      for (const d of this.shuffle([-2, -1, 1, 2, 3])) {
        const v = ansNum + d;
        if (v >= 1 && v <= 13) candSet.add(v);
        if (candSet.size >= 4) break;
      }
      const choices = [...candSet].sort((a, b) => a - b).map(v => ({ label: `${v}翻`, value: `${v}` }));

      return {
        genre: 'han',
        level,
        title: 'このアガリ形は何翻？',
        badges,
        tiles: codes,
        melds,
        winTile,
        choices,
        answer: `${ansNum}`,
        answerLabel: `${ansNum}翻`,
        waits: [],
        exp: pick.exp
      };
    }

    if (genre === 'yaku') {
      const pool = this.YAKU_TEMPLATES.filter(q => q.lv === level);
      let pick = this.shuffle(pool).find(q => !r.usedKeys.has(`y_${q.id}`)) || this.shuffle(pool)[0];
      r.usedKeys.add(`y_${pick.id}`);
      const suitMap = this.randomSuitMap();
      const codes = this.sortTileCodes(pick.tiles.map(t => this.mapShortCode(t, suitMap)));
      const winTile = this.mapShortCode(pick.winTile, suitMap);
      const melds = (pick.melds || []).map(m => this.formatMeldText(m, suitMap));
      const badges = (pick.badges || []).map(b => this.formatMeldText(b, suitMap));

      const choices = this.shuffle([pick.answer, ...pick.wrongs]).map(lbl => ({ label: lbl, value: lbl }));
      return {
        genre: 'yaku',
        level,
        title: '成立する主な役はどれ？',
        badges,
        tiles: codes,
        melds,
        winTile,
        choices,
        answer: pick.answer,
        answerLabel: pick.answer,
        waits: [],
        exp: pick.exp
      };
    }

    // genre === 'point' (簡単点数表・符計算なし)
    const combos = [];
    this.SIMPLE_POINTS.forEach(row => {
      if (row.lvRon === level) {
        combos.push({ row, seat: '親', win: 'ロン', ans: row.oyaRon, field: 'oyaRon' });
        combos.push({ row, seat: '子', win: 'ロン', ans: row.koRon, field: 'koRon' });
      }
      if (row.lvTsumo === level) {
        combos.push({ row, seat: '親', win: 'ツモ', ans: row.oyaTsumo, field: 'oyaTsumo' });
        combos.push({ row, seat: '子', win: 'ツモ', ans: row.koTsumo, field: 'koTsumo' });
      }
    });
    const pick = this.shuffle(combos).find(c => !r.usedKeys.has(`p_${c.row.han}_${c.seat}_${c.win}`)) || this.shuffle(combos)[0];
    r.usedKeys.add(`p_${pick.row.han}_${pick.seat}_${pick.win}`);

    const wrongPool = this.SIMPLE_POINTS
      .map(row => row[pick.field])
      .filter(val => val !== pick.ans);
    const choices = this.shuffle([pick.ans, ...this.shuffle(wrongPool).slice(0, 3)])
      .map(val => ({ label: val, value: val }));

    return {
      genre: 'point',
      level,
      title: `簡単点数表：${pick.seat}の${pick.row.label} ${pick.win}は何点？`,
      badges: ['符計算なし', pick.seat, pick.win, pick.row.label],
      tiles: [],
      melds: [],
      winTile: '',
      pointCard: { seat: pick.seat, win: pick.win, hanLabel: pick.row.label },
      choices,
      answer: pick.ans,
      answerLabel: pick.ans,
      waits: [],
      exp: `簡単点数表（符計算なし）：${pick.seat} ${pick.row.label} ${pick.win} ＝ ${pick.ans}。`
    };
  },

  /* ==================== 画面エントリ ==================== */
  mount(containerId) {
    this._containerId = containerId;
    this.stopTimer();
    this._screen = 'menu';
    this.render();
  },

  unmount() {
    this.stopTimer();
  },

  stopTimer() {
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  },

  getCurrentTimeLevel() {
    const elapsed = this.CFG.DURATION_SEC - this._remainingSec;
    if (elapsed >= this.CFG.LEVEL_STEP_SEC * 2) return 3;
    if (elapsed >= this.CFG.LEVEL_STEP_SEC) return 2;
    return 1;
  },

  getComboMult(streak) {
    if (streak <= 1) return 1.0;
    return Math.min(this.CFG.COMBO_MAX_MULT, Math.pow(this.CFG.COMBO_BASE, streak - 1));
  },

  /* ==================== モード開始・進行・終了 ==================== */
  startTimeAttack() {
    this.stopTimer();
    this._mode = 'timeattack';
    this._screen = 'playing';
    this._remainingSec = this.CFG.DURATION_SEC;
    this._startedAtMs = Date.now();
    this._locked = false;
    this._run = {
      score: 0, correctCount: 0, totalAnswered: 0,
      streak: 0, maxCombo: 0, maxLevel: 1,
      currentQ: null, lastResultText: '', history: [],
      usedKeys: new Set(), submitState: 'idle', submitMeta: null
    };

    this.nextQuestion();
    this._timerId = setInterval(() => {
      const elapsed = (Date.now() - this._startedAtMs) / 1000;
      this._remainingSec = Math.max(0, this.CFG.DURATION_SEC - elapsed);
      this.updateTimerBar();
      if (this._remainingSec <= 0) {
        this.finishRun();
      }
    }, 100);
  },

  startTraining() {
    if (this._trainCfg.genres.length === 0) {
      NL.api.toast('出題ジャンルを1つ以上選択してください。', 'error');
      return;
    }
    if (this._trainCfg.levels.length === 0) {
      NL.api.toast('難易度を1つ以上選択してください。', 'error');
      return;
    }
    this.stopTimer();
    this._mode = 'training';
    this._screen = 'playing';
    this._startedAtMs = Date.now();
    this._locked = false;
    this._run = {
      score: 0, correctCount: 0, totalAnswered: 0,
      streak: 0, maxCombo: 0, maxLevel: 1,
      currentQ: null, lastResultText: '', history: [],
      usedKeys: new Set(), submitState: 'idle', submitMeta: null
    };
    this.nextQuestion();
  },

  toggleTrainGenre(gid) {
    const arr = this._trainCfg.genres;
    if (arr.includes(gid)) {
      if (arr.length <= 1) return;
      this._trainCfg.genres = arr.filter(x => x !== gid);
    } else {
      this._trainCfg.genres = [...arr, gid];
    }
    this.render();
  },

  toggleTrainLevel(lv) {
    const arr = this._trainCfg.levels;
    if (arr.includes(lv)) {
      if (arr.length <= 1) return;
      this._trainCfg.levels = arr.filter(x => x !== lv);
    } else {
      this._trainCfg.levels = [...arr, lv].sort();
    }
    this.render();
  },

  setTrainLimit(limit) {
    this._trainCfg.limit = Number(limit) || 0;
    this.render();
  },

  nextQuestion() {
    this._locked = false;
    let genre, lv;
    if (this._mode === 'timeattack') {
      const genres = ['han', 'point', 'yaku', 'waits'];
      genre = genres[Math.floor(Math.random() * genres.length)];
      lv = this.getCurrentTimeLevel();
    } else {
      const gs = this._trainCfg.genres;
      const ls = this._trainCfg.levels;
      genre = gs[Math.floor(Math.random() * gs.length)];
      lv = ls[Math.floor(Math.random() * ls.length)];
    }
    this._run.maxLevel = Math.max(this._run.maxLevel, lv);
    this._run.currentQ = this.buildQuestion(genre, lv);
    this.render();
  },

  answer(selectedValue) {
    if (this._locked || this._screen !== 'playing' || !this._run.currentQ) return;
    this._locked = true;

    const q = this._run.currentQ;
    const isCorrect = String(selectedValue) === String(q.answer);
    this._run.totalAnswered += 1;

    let earned = 0;
    let appliedMult = 1.0;

    if (isCorrect) {
      this._run.correctCount += 1;
      this._run.streak += 1;
      this._run.maxCombo = Math.max(this._run.maxCombo, this._run.streak);
      appliedMult = this.getComboMult(this._run.streak);
      earned = Math.round((this.CFG.LEVEL_POINTS[q.level] || 5) * appliedMult);
      this._run.score += earned;
    } else {
      // ミス時はコンボのみリセット（難易度は維持）
      this._run.streak = 0;
    }

    const pickedChoice = q.choices.find(c => String(c.value) === String(selectedValue));
    this._run.history.push({
      genre: q.genre,
      level: q.level,
      title: q.title,
      tiles: q.tiles,
      melds: q.melds,
      winTile: q.winTile,
      waits: q.waits,
      pickedLabel: pickedChoice ? pickedChoice.label : String(selectedValue),
      answerLabel: q.answerLabel,
      isCorrect,
      earned,
      exp: q.exp
    });

    if (this._mode === 'timeattack') {
      this._run.lastResultText = isCorrect
        ? `⭕ 正解！ +${earned}pt (${this._run.streak}連続 ×${appliedMult.toFixed(2)})`
        : `❌ 不正解（正解: ${q.answerLabel}）コンボリセット`;
      this.highlightChoiceButtons(selectedValue, q.answer);
      setTimeout(() => {
        if (this._screen === 'playing' && this._mode === 'timeattack' && this._remainingSec > 0) {
          this.nextQuestion();
        }
      }, 360);
    } else {
      // トレーニングモードは解説パネルを出して「次へ」ボタンで進行
      this.renderTrainingFeedback(selectedValue, q, isCorrect);
    }
  },

  highlightChoiceButtons(selectedValue, answerValue) {
    document.querySelectorAll('.sq-choice-btn').forEach(btn => {
      const val = btn.dataset.val;
      if (String(val) === String(answerValue)) {
        btn.classList.add('border-emerald-400', 'bg-emerald-500/30', 'text-emerald-100');
      } else if (String(val) === String(selectedValue)) {
        btn.classList.add('border-rose-400', 'bg-rose-500/30', 'text-rose-100');
      }
      btn.disabled = true;
    });
    const fb = document.getElementById('sq-quick-feedback');
    if (fb) fb.textContent = this._run.lastResultText;
  },

  renderTrainingFeedback(selectedValue, q, isCorrect) {
    this.highlightChoiceButtons(selectedValue, q.answer);
    const box = document.getElementById('sq-train-exp-box');
    if (!box) return;
    const esc = NL.state.esc;
    const reachedLimit = this._trainCfg.limit > 0 && this._run.totalAnswered >= this._trainCfg.limit;

    box.innerHTML = `
      <div class="p-3.5 rounded-xl border ${isCorrect ? 'bg-emerald-500/15 border-emerald-400/40' : 'bg-rose-500/15 border-rose-400/40'} space-y-2 mt-3">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-black ${isCorrect ? 'text-emerald-300' : 'text-rose-300'}">
            ${isCorrect ? '⭕ 正解！' : `❌ 不正解（正解：${esc(q.answerLabel)}）`}
          </span>
        </div>
        <p class="text-xs text-slate-200 leading-relaxed">${esc(q.exp)}</p>
        ${q.waits && q.waits.length ? `
          <div class="flex flex-wrap items-center gap-1 pt-1">
            <span class="text-[10px] font-bold text-slate-400 mr-1">待ち牌:</span>
            ${q.waits.map(c => NL.state.renderTileImg(c)).join('')}
          </div>
        ` : ''}
        <div class="pt-1 flex gap-2">
          ${reachedLimit ? `
            <button type="button" onclick="NL.views.speedQuiz.finishRun()"
              class="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">
              結果サマリーを見る
            </button>
          ` : `
            <button type="button" onclick="NL.views.speedQuiz.nextQuestion()"
              class="flex-1 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black">
              次の問題へ ›
            </button>
          `}
        </div>
      </div>
    `;
  },

  updateTimerBar() {
    const bar = document.getElementById('sq-timer-bar');
    const txt = document.getElementById('sq-timer-text');
    const lvBadge = document.getElementById('sq-lv-badge');
    if (bar) {
      const pct = Math.max(0, Math.min(100, (this._remainingSec / this.CFG.DURATION_SEC) * 100));
      bar.style.width = `${pct}%`;
      if (this._remainingSec <= 10) bar.className = 'h-full bg-rose-500 transition-all duration-100';
      else if (this._remainingSec <= 20) bar.className = 'h-full bg-amber-400 transition-all duration-100';
      else bar.className = 'h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-100';
    }
    if (txt) {
      txt.textContent = `${this._remainingSec.toFixed(1)}秒`;
    }
    if (lvBadge) {
      const lv = this.getCurrentTimeLevel();
      lvBadge.textContent = `Lv${lv} (${this.CFG.LEVEL_POINTS[lv]}pt)`;
    }
  },

  async finishRun() {
    this.stopTimer();
    this._screen = 'result';

    if (this._mode === 'timeattack' && this._run.score > 0 && NL.state.authenticated) {
      this._run.submitState = 'saving';
      this.render();
      try {
        const res = await NL.api.post('submitQuizScore', {
          mode: 'timeattack',
          score: this._run.score,
          correctCount: this._run.correctCount,
          totalAnswered: this._run.totalAnswered,
          maxCombo: this._run.maxCombo,
          maxLevel: this._run.maxLevel
        }, 'ランキング記録を更新中...');
        this._run.submitState = 'saved';
        this._run.submitMeta = res;
        if (Array.isArray(res.rankingTop10)) {
          NL.state.quizRankingTop10 = res.rankingTop10;
          if (NL.views.home && typeof NL.views.home.render === 'function') {
            NL.views.home.render();
          }
        }
        this.render();
      } catch (err) {
        this._run.submitState = 'error';
        this._run.submitMeta = { error: err.message };
        this.render();
      }
    } else {
      this.render();
    }
  },

  showScreen(screen) {
    this.stopTimer();
    this._screen = screen;
    this.render();
  },

  openPointTableModal() {
    const esc = NL.state.esc;
    NL.ui.openModal('📊 簡単点数表（符計算なし）', `
      <div class="space-y-3">
        <p class="text-xs text-slate-400">「何点？（簡易）」クイズでは、以下の簡易点数表（符計算なし）を基準に出題します。</p>
        <div class="overflow-x-auto">
          <table class="w-full text-[11px] sm:text-xs text-center border-collapse">
            <thead>
              <tr class="bg-slate-800 text-slate-200 border-b border-slate-700">
                <th class="py-2 px-1" colspan="2">親</th>
                <th class="py-2 px-1 bg-slate-900">翻</th>
                <th class="py-2 px-1" colspan="2">子</th>
              </tr>
              <tr class="text-[10px] text-slate-400 border-b border-slate-800">
                <th class="py-1.5 px-1">ツモ</th>
                <th class="py-1.5 px-1">ロン</th>
                <th class="py-1.5 px-1 bg-slate-900/70">役</th>
                <th class="py-1.5 px-1">ツモ</th>
                <th class="py-1.5 px-1">ロン</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800 font-mono">
              ${this.SIMPLE_POINTS.map(r => `
                <tr>
                  <td class="py-1.5 px-1 text-slate-300">${esc(r.oyaTsumo)}</td>
                  <td class="py-1.5 px-1 text-amber-300 font-bold">${esc(r.oyaRon)}</td>
                  <td class="py-1.5 px-1 font-sans font-black text-white bg-slate-900/70">${esc(r.label)}</td>
                  <td class="py-1.5 px-1 text-slate-300">${esc(r.koTsumo)}</td>
                  <td class="py-1.5 px-1 text-cyan-300 font-bold">${esc(r.koRon)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `);
  },

  /* ==================== 画面描画 ==================== */
  render() {
    const el = document.getElementById(this._containerId || 'labo-sub-content');
    if (!el) return;
    if (this._screen === 'playing') { this.renderPlaying(el); return; }
    if (this._screen === 'result') { this.renderResult(el); return; }
    if (this._screen === 'ranking') { this.renderRanking(el); return; }
    this.renderMenu(el);
  },

  renderMenu(el) {
    const esc = NL.state.esc;
    const me = NL.state.me;
    const myRankEntry = (NL.state.quizRankingTop10 || []).find(r => me && r.playerId === me.playerId) || null;
    const top3 = (NL.state.quizRankingTop10 || []).slice(0, 3);
    const medalIcons = ['🥇', '🥈', '🥉'];

    el.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-lg font-black text-white">⏱️ 60秒スピード実戦クイズ</h3>
            <p class="text-xs text-slate-400">挑戦アカウント：<strong class="text-cyan-300">${esc(me ? me.name : '-')}</strong>（ランキング自動連動）</p>
          </div>
          <div class="flex gap-2">
            <button type="button" onclick="NL.views.speedQuiz.openPointTableModal()"
              class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
              📊 簡単点数表
            </button>
            <button type="button" onclick="NL.views.speedQuiz.showScreen('ranking')"
              class="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-bold text-amber-300 border border-amber-400/30">
              🏆 TOP10
            </button>
          </div>
        </div>

        <!-- 2モード選択カード -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- タイムアタック -->
          <div class="glass rounded-2xl p-5 border-amber-500/30 flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/30">ランキング対象</span>
                <span class="text-xs font-mono text-slate-400">60秒一本勝負</span>
              </div>
              <h4 class="text-lg font-black text-white">🔥 タイムアタック（全ジャンル）</h4>
              <ul class="text-xs text-slate-300 space-y-1 leading-relaxed">
                <li>・全4ジャンル（何翻・何点簡易・役判定・待ち数）ランダム連続</li>
                <li>・20秒ごとに難易度UP：<span class="font-mono text-cyan-300">Lv1(5pt) → Lv2(10pt) → Lv3(20pt)</span></li>
                <li>・連続正解ごとに複利 <strong class="text-amber-300">×1.1倍（上限 ×2.00倍）</strong></li>
                <li>・誤答時はコンボのみリセット（難易度は維持）</li>
              </ul>
              ${myRankEntry ? `
                <div class="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs">
                  <span class="text-slate-400">あなたの自己ベスト</span>
                  <span class="font-black font-mono text-amber-300">${myRankEntry.rank}位 / ${myRankEntry.score}pt（${myRankEntry.correctCount}正解）</span>
                </div>
              ` : ''}
            </div>
            <button type="button" onclick="NL.views.speedQuiz.startTimeAttack()"
              class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg transition">
              ⏱️ タイムアタック開始！
            </button>
          </div>

          <!-- トレーニング -->
          <div class="glass rounded-2xl p-5 border-cyan-500/30 flex flex-col justify-between gap-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">練習・絞込可</span>
                <span class="text-xs font-mono text-slate-400">時間制限なし</span>
              </div>
              <h4 class="text-lg font-black text-white">🎯 トレーニングモード</h4>

              <div>
                <div class="text-[11px] font-bold text-slate-400 mb-1.5">出題ジャンル（複数選択可）</div>
                <div class="grid grid-cols-2 gap-1.5">
                  ${Object.values(this.GENRE_META).map(g => {
                    const active = this._trainCfg.genres.includes(g.id);
                    return `
                      <button type="button" onclick="NL.views.speedQuiz.toggleTrainGenre('${g.id}')"
                        class="py-1.5 px-2.5 rounded-xl text-xs font-bold border transition ${active ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' : 'bg-slate-900 border-slate-800 text-slate-500'}">
                        ${active ? '✓ ' : ''}${esc(g.label)}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-[11px] font-bold text-slate-400 mb-1">難易度</div>
                  <div class="flex gap-1.5">
                    ${[1, 2, 3].map(lv => {
                      const active = this._trainCfg.levels.includes(lv);
                      return `
                        <button type="button" onclick="NL.views.speedQuiz.toggleTrainLevel(${lv})"
                          class="px-3 py-1 rounded-lg text-xs font-bold border transition ${active ? 'bg-blue-500/25 border-blue-400/50 text-blue-200' : 'bg-slate-900 border-slate-800 text-slate-500'}">
                          Lv${lv}
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
                <div>
                  <div class="text-[11px] font-bold text-slate-400 mb-1">出題数</div>
                  <select onchange="NL.views.speedQuiz.setTrainLimit(this.value)"
                    class="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white">
                    <option value="5" ${this._trainCfg.limit === 5 ? 'selected' : ''}>5問</option>
                    <option value="10" ${this._trainCfg.limit === 10 ? 'selected' : ''}>10問</option>
                    <option value="20" ${this._trainCfg.limit === 20 ? 'selected' : ''}>20問</option>
                    <option value="0" ${this._trainCfg.limit === 0 ? 'selected' : ''}>エンドレス</option>
                  </select>
                </div>
              </div>
            </div>

            <button type="button" onclick="NL.views.speedQuiz.startTraining()"
              class="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-black text-sm shadow-lg transition">
              🎯 トレーニング開始（解説付き）
            </button>
          </div>
        </div>

        <!-- 現在のTOP3プレビュー -->
        <div class="glass rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black text-white">現在のTOP3（1人1枠・自己ベスト）</span>
            <button type="button" onclick="NL.views.speedQuiz.showScreen('ranking')" class="text-[11px] font-bold text-amber-300 hover:underline">全TOP10を見る ›</button>
          </div>
          ${top3.length ? `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${top3.map((r, i) => `
                <div class="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span>${medalIcons[i] || `${r.rank}.`}</span>
                    <span class="text-xs font-bold text-white truncate">${esc(r.playerName)}</span>
                  </div>
                  <span class="text-xs font-black font-mono text-amber-300 shrink-0">${r.score}pt</span>
                </div>
              `).join('')}
            </div>
          ` : '<p class="text-xs text-slate-500">まだ記録がありません。</p>'}
        </div>
      </div>
    `;
  },

  renderPlaying(el) {
    const esc = NL.state.esc;
    const q = this._run.currentQ;
    if (!q) return;
    const gMeta = this.GENRE_META[q.genre] || this.GENRE_META.han;
    const nextMult = this.getComboMult(this._run.streak + 1);
    const isMax = nextMult >= this.CFG.COMBO_MAX_MULT - 1e-6;
    const isTimeAttack = this._mode === 'timeattack';

    el.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-3">
        <!-- ヘッダ情報 -->
        <div class="glass rounded-2xl p-3.5 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full font-black text-[10px] ${isTimeAttack ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'}">
                ${isTimeAttack ? 'タイムアタック' : 'トレーニング'}
              </span>
              <span id="sq-lv-badge" class="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono font-bold text-[11px]">
                Lv${q.level} (${this.CFG.LEVEL_POINTS[q.level]}pt)
              </span>
              <span class="font-mono text-slate-300 font-bold">
                正解 ${this._run.correctCount}/${this._run.totalAnswered}${!isTimeAttack && this._trainCfg.limit > 0 ? ` (全${this._trainCfg.limit}問)` : ''}
              </span>
            </div>
            <div class="flex items-center gap-2">
              <span class="font-mono font-black text-amber-300">${this._run.score}pt</span>
              <button type="button" onclick="NL.views.speedQuiz.${isTimeAttack ? "showScreen('menu')" : 'finishRun()'}"
                class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300">
                ${isTimeAttack ? '中断' : '終了'}
              </button>
            </div>
          </div>

          ${isTimeAttack ? `
            <div class="relative h-3 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div id="sq-timer-bar" class="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-100"
                style="width:${Math.max(0, Math.min(100, (this._remainingSec / this.CFG.DURATION_SEC) * 100))}%"></div>
              <div class="absolute top-0 bottom-0 left-[33.33%] w-0.5 bg-slate-950/80" title="Lv2"></div>
              <div class="absolute top-0 bottom-0 left-[66.66%] w-0.5 bg-slate-950/80" title="Lv3"></div>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span id="sq-timer-text" class="font-mono font-black text-white">${this._remainingSec.toFixed(1)}秒</span>
              <span class="font-bold ${isMax ? 'text-amber-300 animate-pulse' : 'text-cyan-300'}">
                ${this._run.streak}連続正解！ 次問: ×${nextMult.toFixed(2)}${isMax ? ' MAX' : ''}
              </span>
            </div>
          ` : `
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-slate-400">※解説付き・ランキング対象外</span>
              <span class="text-cyan-300 font-bold">${this._run.streak}連続正解</span>
            </div>
          `}
        </div>

        <!-- 問題カード -->
        <div class="glass rounded-2xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black border ${gMeta.color}">${esc(gMeta.label)}</span>
            <div class="flex flex-wrap gap-1">
              ${(q.badges || []).map(b => `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-bold">${esc(b)}</span>`).join('')}
            </div>
          </div>

          <h4 class="text-sm sm:text-base font-black text-white">${esc(q.title)}</h4>

          ${q.pointCard ? `
            <div class="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/30 flex items-center justify-center gap-4 text-center">
              <div>
                <div class="text-[10px] text-slate-400">立場</div>
                <div class="text-2xl font-black text-amber-300">${esc(q.pointCard.seat)}</div>
              </div>
              <div class="w-px h-10 bg-slate-700"></div>
              <div>
                <div class="text-[10px] text-slate-400">翻数</div>
                <div class="text-2xl font-black text-white">${esc(q.pointCard.hanLabel)}</div>
              </div>
              <div class="w-px h-10 bg-slate-700"></div>
              <div>
                <div class="text-[10px] text-slate-400">和了方</div>
                <div class="text-2xl font-black text-cyan-300">${esc(q.pointCard.win)}</div>
              </div>
            </div>
          ` : `
            <div class="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/25 space-y-2">
              <div class="flex flex-wrap items-center justify-center gap-0.5 sm:gap-1">
                ${(q.tiles || []).map(c => NL.state.renderTileImg(c)).join('')}
                ${q.winTile ? `
                  <span class="mx-1.5 text-[10px] font-black text-amber-300">和了</span>
                  <span class="ring-2 ring-amber-400/80 rounded p-0.5">${NL.state.renderTileImg(q.winTile)}</span>
                ` : ''}
              </div>
              ${(q.melds && q.melds.length) ? `
                <div class="flex flex-wrap items-center justify-center gap-1.5 pt-1 border-t border-emerald-500/20">
                  ${q.melds.map(m => `<span class="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-900/90 text-amber-200 border border-amber-400/30">${esc(m)}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          `}

          <!-- 4択ボタン -->
          <div class="grid grid-cols-2 gap-2.5">
            ${q.choices.map(c => `
              <button type="button" data-val="${esc(c.value)}"
                onclick="NL.views.speedQuiz.answer('${esc(c.value)}')"
                class="sq-choice-btn py-3 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-black text-white transition active:scale-95">
                ${esc(c.label)}
              </button>
            `).join('')}
          </div>

          ${isTimeAttack
            ? `<div id="sq-quick-feedback" class="h-5 text-center text-xs font-black text-cyan-300">${esc(this._run.lastResultText)}</div>`
            : `<div id="sq-train-exp-box"></div>`
          }
        </div>
      </div>
    `;
  },

  renderResult(el) {
    const esc = NL.state.esc;
    const isTimeAttack = this._mode === 'timeattack';
    const r = this._run;
    const acc = r.totalAnswered ? Math.round((r.correctCount / r.totalAnswered) * 100) : 0;

    let syncBanner = '';
    if (isTimeAttack) {
      if (r.submitState === 'saving') {
        syncBanner = '<div class="p-3 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-xs text-cyan-200 text-center font-bold">ランキングへスコアを送信中...</div>';
      } else if (r.submitState === 'saved' && r.submitMeta) {
        const m = r.submitMeta;
        syncBanner = m.isNewBest
          ? `<div class="p-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-xs text-amber-200 text-center font-black">🎉 自己ベスト更新！ 現在 ${m.myRank}位 / ${m.totalPlayers}人（記録者: ${esc(m.playerName)}）</div>`
          : `<div class="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300 text-center">現在順位：${m.myRank || '-'}位（自己ベスト: ${m.personalBest}pt）</div>`;
      } else if (r.submitState === 'error' && r.submitMeta) {
        syncBanner = `<div class="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 text-center">送信失敗：${esc(r.submitMeta.error)}</div>`;
      }
    }

    el.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-4">
        <div class="glass rounded-2xl p-5 text-center space-y-3 border-amber-500/30">
          <div class="text-xs font-bold text-slate-400">${isTimeAttack ? '⏱️ タイムアタック終了！' : '🎯 トレーニング完了！'}</div>
          <div class="text-4xl font-black font-mono text-amber-300">${r.score}<span class="text-base ml-1">pt</span></div>
          <div class="grid grid-cols-3 gap-2 text-center pt-1">
            <div class="p-2 rounded-xl bg-slate-900/80">
              <div class="text-[10px] text-slate-400">正解数 / 正答率</div>
              <div class="text-sm font-black text-white">${r.correctCount}/${r.totalAnswered} (${acc}%)</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/80">
              <div class="text-[10px] text-slate-400">最大連続</div>
              <div class="text-sm font-black text-cyan-300">${r.maxCombo}連</div>
            </div>
            <div class="p-2 rounded-xl bg-slate-900/80">
              <div class="text-[10px] text-slate-400">最高到達</div>
              <div class="text-sm font-black text-emerald-300">Lv${r.maxLevel}</div>
            </div>
          </div>
          ${syncBanner}
          <div class="flex flex-wrap gap-2 pt-2">
            <button type="button" onclick="NL.views.speedQuiz.${isTimeAttack ? 'startTimeAttack()' : 'startTraining()'}"
              class="flex-1 min-w-[140px] py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs sm:text-sm">
              🔁 もう一度挑戦
            </button>
            <button type="button" onclick="NL.views.speedQuiz.showScreen('ranking')"
              class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs sm:text-sm">
              🏆 ランキング
            </button>
            <button type="button" onclick="NL.views.speedQuiz.showScreen('menu')"
              class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm">
              メニューへ
            </button>
          </div>
        </div>

        <!-- 回答レビュー -->
        <div class="glass rounded-2xl p-4 space-y-2.5">
          <h4 class="text-xs font-black text-white">📋 振り返りレビュー（${r.history.length}問）</h4>
          <div class="space-y-2 max-h-96 overflow-y-auto pr-1">
            ${r.history.map((h, i) => `
              <div class="p-3 rounded-xl bg-slate-900/80 border ${h.isCorrect ? 'border-emerald-500/30' : 'border-rose-500/30'} space-y-1.5">
                <div class="flex items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-white">#${i + 1} [Lv${h.level}] ${esc(h.title)}</span>
                  <span class="font-black shrink-0 ${h.isCorrect ? 'text-emerald-300' : 'text-rose-300'}">
                    ${h.isCorrect ? `⭕ +${h.earned}pt` : '❌'}
                  </span>
                </div>
                <div class="text-[11px] text-slate-400">
                  あなた: <strong class="${h.isCorrect ? 'text-emerald-300' : 'text-rose-300'}">${esc(h.pickedLabel)}</strong>
                  ${!h.isCorrect ? ` / 正解: <strong class="text-amber-300">${esc(h.answerLabel)}</strong>` : ''}
                </div>
                ${h.waits && h.waits.length ? `
                  <div class="flex flex-wrap items-center gap-0.5">${h.waits.map(c => NL.state.renderTileImg(c)).join('')}</div>
                ` : ''}
                <p class="text-[11px] text-slate-300 leading-relaxed">${esc(h.exp)}</p>
              </div>
            `).join('') || '<p class="text-xs text-slate-500">回答履歴がありません。</p>'}
          </div>
        </div>
      </div>
    `;
  },

  renderRanking(el) {
    const esc = NL.state.esc;
    const me = NL.state.me;
    const list = NL.state.quizRankingTop10 || [];
    const medalIcons = ['🥇', '🥈', '🥉'];

    el.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-lg font-black text-white">🏆 60秒スピードクイズ TOP10</h3>
            <p class="text-xs text-slate-400">1人1枠（自己ベスト記録・タイムアタックのみ対象）</p>
          </div>
          <button type="button" onclick="NL.views.speedQuiz.showScreen('menu')"
            class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200">
            ← 戻る
          </button>
        </div>

        <div class="glass rounded-2xl p-4 space-y-2">
          ${list.length ? list.map((r, idx) => {
            const isMe = me && r.playerId === me.playerId;
            return `
              <div class="p-3 rounded-xl bg-slate-900/80 border ${isMe ? 'border-amber-400/50 bg-amber-500/10' : 'border-slate-800'} flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-6 text-center text-sm font-black ${idx < 3 ? 'text-amber-300' : 'text-slate-400'}">${medalIcons[idx] || r.rank}</span>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <span class="text-sm font-bold text-white truncate">${esc(r.playerName)}</span>
                      ${r.teamShortName ? `<span class="text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0" style="background:${esc(r.teamColor)}25;color:${esc(r.teamColor)}">${esc(r.teamShortName)}</span>` : ''}
                    </div>
                    <div class="text-[10px] text-slate-400 font-mono">
                      正解${r.correctCount}/${r.totalAnswered} ・ 最大${r.maxCombo}連続 ・ Lv${r.maxLevel} ・ ${esc(r.playedAt)}
                    </div>
                  </div>
                </div>
                <div class="text-base font-black font-mono text-amber-300 shrink-0">${Number(r.score).toLocaleString()}<span class="text-[10px] ml-0.5">pt</span></div>
              </div>
            `;
          }).join('') : '<p class="text-xs text-slate-400 text-center py-6">まだ記録がありません。タイムアタックに挑戦して1位を目指しましょう！</p>'}
        </div>

        <button type="button" onclick="NL.views.speedQuiz.startTimeAttack()"
          class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-sm shadow-lg">
          ⏱️ タイムアタックに挑戦する
        </button>
      </div>
    `;
  }
};
