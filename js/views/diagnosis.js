/**
 * N-LEAGUE エンタメ寄り・雀士16タイプ性格診断モジュール（Phase 0 対応版）
 * - 全20問（前半12問・4軸交互4段階 ＋ 後半8問・シチュエーション4択）同点ゼロ設計
 * - 回答途中経過を sessionStorage に自動保存（誤リロード時も続きから再開可能）
 * - イラストは assets/diagnosis/{imgKey}.png を優先表示し、未配置時はSVG勝負師カードへ自動フォールバック
 * - 5項目SVGレーダーチャート（基礎ステータス＋回答パーソナライズ補正）
 * - 全16タイプ図鑑（サークル内メンバーの該当者も自動表示）
 */
window.NL = window.NL || {};
NL.views = NL.views || {};

NL.views.diagnosis = {
  // 画面状態: 'title' | 'quiz' | 'result' | 'dex'
  mode: 'title',
  currentIdx: 0,
  answers: [],
  lastResult: null,
  dexFilter: 'all',

  /* ==================== 1. 質問データ（全20問） ==================== */
  QUESTIONS: [
    // --- 前半：4段階評価（各軸3問・交互配置） ---
    {
      id: 'Q1', phase: 'scale', axis: 'atk',
      text: '大差で負けている終盤、小さく確実に点を取るより「一発逆転の大勝負」に賭けたい。'
    },
    {
      id: 'Q4', phase: 'scale', axis: 'log',
      text: '「流れ」や「ツキ」といった曖昧な言葉より、確率やデータ、根拠のある説明のほうがしっくりくる。'
    },
    {
      id: 'Q7', phase: 'scale', axis: 'stl',
      text: '勝負やイベントの場では、周囲を盛り上げるムードメーカーより、黙々と自分の世界に集中したい。'
    },
    {
      id: 'Q10', phase: 'scale', axis: 'ort',
      text: '勝つためであっても、相手をイラつかせる心理戦や裏ワザより、正々堂々と勝ちたい。'
    },
    {
      id: 'Q2', phase: 'scale', axis: 'atk',
      text: '相手が先に仕掛けてきても、自分の手（プラン）に自信があれば引かずに真っ向勝負する。'
    },
    {
      id: 'Q5', phase: 'scale', axis: 'log',
      text: 'ピンチのときほど感情を切り離し、冷静に損得や期待値を計算して判断するタイプだ。'
    },
    {
      id: 'Q8', phase: 'scale', axis: 'stl',
      text: '心の中でガッツポーズをしていても、感情やテンションはあまり表に出さないほうだ。'
    },
    {
      id: 'Q11', phase: 'scale', axis: 'ort',
      text: '常識外れな一手で相手を驚かせるより、基本に忠実で美しい勝ち方に美学を感じる。'
    },
    {
      id: 'Q3', phase: 'scale', axis: 'atk',
      text: '普段の選択でも「失敗しない安全な道」より「ハイリスク・ハイリターンな挑戦」にワクワクする。'
    },
    {
      id: 'Q6', phase: 'scale', axis: 'log',
      text: '物事を決めるとき、「なんかイケそう・ヤバそう」という直感より、事前の計画を信じる。'
    },
    {
      id: 'Q9', phase: 'scale', axis: 'stl',
      text: '大勢でワイワイ競い合うより、静かな緊張感の中でじっくり駆け引きをするほうが好きだ。'
    },
    {
      id: 'Q12', phase: 'scale', axis: 'ort',
      text: '他人から「何考えてるか分からないクレイジーな奴」と言われるより、「筋が通っている」と言われたい。'
    },

    // --- 後半：シチュエーション4択（各軸4回登場・±2点） ---
    {
      id: 'Q13', phase: 'choice',
      text: '最終局面（オーラス）、トップとは大差の3位。残り時間も少ない。どう動く？',
      options: [
        { key: 'A', label: '確率と条件を冷静に計算し、逆転できる最速ルートで押し切る', delta: { atk: 2, log: 2 } },
        { key: 'B', label: '「今なら引ける」と流れを信じ、一発大逆転の大技を強引に狙う', delta: { atk: 2, log: -2 } },
        { key: 'C', label: '無理に追って最下位に落ちるリスクを避け、堅実に3位キープへ切り替える', delta: { atk: -2, log: 2 } },
        { key: 'D', label: '周りから嫌な気配がするので、ひとまず様子を見ながらスキを待つ', delta: { atk: -2, log: -2 } }
      ]
    },
    {
      id: 'Q14', phase: 'choice',
      text: '開始早々、初期手札（配牌）がボロボロの絶望スタート。最初に浮かぶのは？',
      options: [
        { key: 'A', label: '最悪の条件からでも勝てる現実的なプランを淡々と組み立て直す', delta: { atk: 2, log: 2 } },
        { key: 'B', label: '「むしろこの状況こそ大逆転のフラグだ」と変なスイッチが入る', delta: { atk: 2, log: -2 } },
        { key: 'C', label: '今回は参加しない回と割り切り、失点ゼロの安全策に徹する', delta: { atk: -2, log: 2 } },
        { key: 'D', label: '嵐が過ぎるのを待ちつつ、場が動いた瞬間のワンチャンスを嗅ぎ分ける', delta: { atk: -2, log: -2 } }
      ]
    },
    {
      id: 'Q15', phase: 'choice',
      text: '絶対に負けられない大勝負の直前。あなたのテンションは？',
      options: [
        { key: 'A', label: '余計なことは考えず、静かに集中力を高めて正攻法で挑む', delta: { stl: 2, ort: 2 } },
        { key: 'B', label: '無表情のまま「相手の心をどうやって折るか」を密かに企む', delta: { stl: 2, ort: -2 } },
        { key: 'C', label: '「よっしゃ行くぞ！」と気合いを入れ、堂々と勝負の場を楽しむ', delta: { stl: -2, ort: 2 } },
        { key: 'D', label: '開始前から派手なハッタリや言動で、場を自分のペースに飲み込む', delta: { stl: -2, ort: -2 } }
      ]
    },
    {
      id: 'Q16', phase: 'choice',
      text: '格上のライバルを完璧に読み切って撃破した！その瞬間のリアクションは？',
      options: [
        { key: 'A', label: '静かに一礼し、淡々と次の勝負へ気持ちを切り替える', delta: { stl: 2, ort: 2 } },
        { key: 'B', label: '口角だけわずかに上げ、相手が絶望する顔を静かに眺める', delta: { stl: 2, ort: -2 } },
        { key: 'C', label: '思わずガッツポーズし、「いい勝負だった！」と素直に喜び合う', delta: { stl: -2, ort: 2 } },
        { key: 'D', label: '高笑いしながら「俺の勝ちだ！」と盛大に勝利を誇示する', delta: { stl: -2, ort: -2 } }
      ]
    },
    {
      id: 'Q17', phase: 'choice',
      text: 'ライバルが明らかに大技を仕掛けてきた！プレッシャーがかかる場面でどうする？',
      options: [
        { key: 'A', label: '真正面から自分の最強の手をぶつけ、力比べでねじ伏せる', delta: { atk: 2, ort: 2 } },
        { key: 'B', label: 'あえて奇妙な動きやブラフを混ぜ、相手の判断を狂わせて刺す', delta: { atk: 2, ort: -2 } },
        { key: 'C', label: '正面衝突は避け、鉄壁のガードで相手に決定打を与えない', delta: { atk: -2, ort: 2 } },
        { key: 'D', label: '気配を消して徹底的に隠れ、相手が油断した背後から差し込む', delta: { atk: -2, ort: -2 } }
      ]
    },
    {
      id: 'Q18', phase: 'choice',
      text: '1日だけ使える「必殺スキル」が手に入るとしたら、どれを選ぶ？',
      options: [
        { key: 'A', label: '正々堂々と相手を圧倒する「最強の引き・火力アップ」', delta: { atk: 2, ort: 2 } },
        { key: 'B', label: '相手の思考を丸裸にしてハメる「完全心理誘導」', delta: { atk: 2, ort: -2 } },
        { key: 'C', label: 'あらゆる罠や危険を事前に弾く「絶対防御バリア」', delta: { atk: -2, ort: 2 } },
        { key: 'D', label: '存在感をゼロにして誰にもマークされない「完全ステルス」', delta: { atk: -2, ort: -2 } }
      ]
    },
    {
      id: 'Q19', phase: 'choice',
      text: 'チーム戦（団体戦）に参加することになった。一番しっくりくる役割は？',
      options: [
        { key: 'A', label: 'データと戦況を冷静に分析し、最適解を淡々と実行する参謀・職人', delta: { log: 2, stl: 2 } },
        { key: 'B', label: '作戦を共有しながら、声掛けと連携でチームを引っ張る司令塔', delta: { log: 2, stl: -2 } },
        { key: 'C', label: '言葉少なに黙々と打ち、土壇場で流れを引き寄せる孤高のエース', delta: { log: -2, stl: 2 } },
        { key: 'D', label: '勢いとノリで一気に流れを変え、会場ごと沸かせる切り込み隊長', delta: { log: -2, stl: -2 } }
      ]
    },
    {
      id: 'Q20', phase: 'choice',
      text: '勝負が終わったあとの感想戦（反省会）。あなたのスタンスは？',
      options: [
        { key: 'A', label: '一人で静かに振り返り、判断ミスや確率のズレをメモして修正する', delta: { log: 2, stl: 2 } },
        { key: 'B', label: '「あの場面の選択どうだった？」とみんなで議論してロジックを磨く', delta: { log: 2, stl: -2 } },
        { key: 'C', label: '細かい理屈は語らず、「今日は流れが違ったな」と余韻だけ噛み締める', delta: { log: -2, stl: 2 } },
        { key: 'D', label: '「あの引きヤバくなかった！？」と名場面をワイワイ語り合って盛り上がる', delta: { log: -2, stl: -2 } }
      ]
    }
  ],

  SCALE_OPTIONS: [
    { label: 'すごく当てはまる', val: 3, badge: '++', cls: 'border-amber-400/50 hover:bg-amber-500/20 text-amber-200' },
    { label: 'やや当てはまる', val: 1, badge: '+', cls: 'border-cyan-400/40 hover:bg-cyan-500/20 text-cyan-200' },
    { label: 'あまり当てはまらない', val: -1, badge: '-', cls: 'border-slate-600 hover:bg-slate-700/60 text-slate-300' },
    { label: '全く当てはまらない', val: -3, badge: '--', cls: 'border-rose-400/40 hover:bg-rose-500/20 text-rose-200' }
  ],

  /* ==================== 2. 16タイプ雀士マトリクス ==================== */
  TYPES: {
    '攻理静正': {
      no: 1, code: '攻理静正', imgKey: '01_takatsu',
      name: '高津', work: '凍牌',
      catchcopy: '情を捨て、冷徹な合理主義でねじ伏せる完全ロジカル派',
      color: '#3b82f6', color2: '#1e3a8a', emoji: '🧊', motif: 'LOGICAL STRIKER',
      baseStats: { atk: 4.3, def: 3.4, spd: 4.1, luck: 2.5, mad: 2.4 },
      daily: '感情論や根性論をきっぱり切り離し、最短距離で成果を取りに行く徹底的なリアリスト。普段は物静かで無駄口を叩かないためクールに見られがちですが、裏では常に複数の勝ち筋をシミュレーションしています。情に流されず決断できるため、修羅場ほど頼りにされるタイプ。ただし効率を重視しすぎて、たまに周囲から「AIみたい」とツッコまれることも。',
      style: '期待値と押し引きの基準が極めて明確なデジタル攻撃型。勝算があると見れば一切迷わず踏み込み、高打点とスピードを両立させて機械のように点棒を削り取ります。',
      good: { code: '受理静正', reason: '理屈が通じる者同士、余計なストレスゼロで最強の連携が組める。' },
      bad: { code: '攻勘動異', reason: '理屈も確率もすべて破壊する豪運と狂気のゴリ押しに一番調子を狂わされる。' }
    },
    '攻理静異': {
      no: 2, code: '攻理静異', imgKey: '02_akagi',
      name: '赤木 しげる', work: 'アカギ',
      catchcopy: '相手の心理を解体して刺す「静かな狂気」の天才',
      color: '#6366f1', color2: '#1e1b4b', emoji: '⚡', motif: 'SILENT MADNESS',
      baseStats: { atk: 4.6, def: 3.8, spd: 3.9, luck: 3.7, mad: 4.8 },
      daily: '普段は驚くほど淡々としていて欲がないのに、ヒリつく勝負やギリギリの場面になると急に目が冴える孤高の天才肌。他人の建前や弱点を一瞬で見抜く洞察力があり、「普通の人が選ぶ安全策」をあえて外すことに快感を覚えます。群れるのを好まずマイペースですが、ここぞという場面の決断力は常人の次元を超えています。',
      style: '相手の思考や恐怖心を逆手に取る究極の心理戦アタッカー。セオリーを熟知したうえで意図的に外し、相手が「絶対にあり得ない」と思った一点を無表情で撃ち抜きます。',
      good: { code: '受理静異', reason: '静寂の中で高度な読み合いを共有できる、数少ない同格の理解者。' },
      bad: { code: '攻勘動正', reason: '裏の裏を読む前にノーガードの全力直球で突っ込まれると逆に読みづらい。' }
    },
    '攻理動正': {
      no: 3, code: '攻理動正', imgKey: '03_harada',
      name: '原田 克美', work: '天',
      catchcopy: '現実主義と圧倒的胆力で場を制圧する豪腕のボス',
      color: '#ea580c', color2: '#7c2d12', emoji: '👑', motif: 'IRON BOSS',
      baseStats: { atk: 4.5, def: 3.5, spd: 3.8, luck: 3.2, mad: 2.7 },
      daily: '数字や現実をしっかり押さえつつ、最後は自分の度胸とリーダーシップで場を仕切る親分肌タイプ。きれいごとよりも「勝つために今何をすべきか」をハッキリ言語化でき、周囲を巻き込む推進力に長けています。プレッシャーがかかるほど闘志が燃え上がるタイプで、仕事でもサークルでも自然と中心人物になりがちです。',
      style: '緻密な状況判断と強気な押しを兼ね備えた王道の剛腕スタイル。リスクを把握したうえで堂々と踏み込み、卓の主導権と空気を丸ごと自分のものにします。',
      good: { code: '受理動正', reason: '豪腕の攻めを的確なフォローと気配りで支えてくれる最高の右腕。' },
      bad: { code: '受勘静異', reason: '正面から制圧しようとしても気配を消してすり抜けられるのが厄介。' }
    },
    '攻理動異': {
      no: 4, code: '攻理動異', imgKey: '04_tetsuya',
      name: '坊や哲', work: '哲也',
      catchcopy: '機転と玄人技で場をかき回す生粋のトリックスター',
      color: '#0ea5e9', color2: '#0c4a6e', emoji: '🃏', motif: 'TRICKSTER PRO',
      baseStats: { atk: 4.2, def: 3.1, spd: 4.5, luck: 3.6, mad: 4.0 },
      daily: '頭の回転が速く、ルールや仕組みの隙間を見つけて鮮やかに立ち回る策士タイプ。真面目にコツコツやるよりも「どうすれば面白く勝てるか」を常に考えており、ピンチの時ほどアドリブ力が炸裂します。ノリが良くて人懐っこい反面、勝負事になると目が笑っていない一面も持つ油断ならない人物です。',
      style: '鳴き・ブラフ・変則手を駆使して卓のペースを自在に操る技巧派アタッカー。相手が警戒しているルートを華麗にすり抜け、気づけば一番オイシイところを持っていきます。',
      good: { code: '受勘静正', reason: '勢い余って突っ走りそうなとき、どっしり本質を見抜いて軌道修正してくれる師匠枠。' },
      bad: { code: '攻理静正', reason: '小細工やブラフに一切動じず、淡々と期待値で押し返されるとやりにくい。' }
    },
    '攻勘静正': {
      no: 5, code: '攻勘静正', imgKey: '05_dojima',
      name: '堂嶋', work: '凍牌',
      catchcopy: '規格外の豪運と貫禄で正面からねじ伏せる漢気アタッカー',
      color: '#dc2626', color2: '#7f1d1d', emoji: '🔥', motif: 'HEAVYWEIGHT',
      baseStats: { atk: 4.8, def: 2.9, spd: 3.3, luck: 4.5, mad: 2.8 },
      daily: '細かい理屈や小細工は好まず、どっしり構えて「ここぞ」の一撃で勝負を決める漢気あふれるタイプ。口数は少なめでも存在感があり、いざという時に頼れる兄貴・姉御的な貫禄を持っています。直感の鋭さと腹の据わり方が抜けており、周囲が尻込みする場面でも平然とアクセルを踏める大物感があります。',
      style: '打点と勝負勘を信じて真っ向から叩き潰すヘビー級スタイル。小手先の交わし手より、メンゼン高打点の直球勝負で相手の心ごと粉砕します。',
      good: { code: '受勘動正', reason: '熱さと筋の通し方に共鳴し、互いに背中を預け合える熱い相性。' },
      bad: { code: '受理静異', reason: '大技を構えた瞬間に冷徹なカウンターを合わされるのが一番痛い。' }
    },
    '攻勘静異': {
      no: 6, code: '攻勘静異', imgKey: '06_saki',
      name: '宮永 咲', work: '咲-Saki-',
      catchcopy: '普段はおっとり、スイッチが入ると嶺上で薙ぎ払う魔王',
      color: '#ec4899', color2: '#831843', emoji: '🌸', motif: 'RINSHAN MAOU',
      baseStats: { atk: 4.7, def: 2.8, spd: 3.5, luck: 4.8, mad: 4.2 },
      daily: '日常では穏やかでおっとりしていて、争いごとは苦手そうに見える平和主義者。ところが大好きな分野や本気モードに入った瞬間、周囲がドン引きするほどの集中力と爆発力を発揮する「静かなるギャップ系」です。本人には威圧している自覚がゼロなのに、結果だけ見ると完全に無双しているタイプ。',
      style: 'カンやドラを味方につけ、あり得ない爆発力で一気に点棒をさらう一撃必殺型。序盤はおとなしく見えても、ひとたびスイッチが入ると手が付けられません。',
      good: { code: '受理動異', reason: '自分の異能を面白がって活かし、絶妙なポジションで背中を押してくれる名将。' },
      bad: { code: '攻理動正', reason: '序盤から圧倒的プレッシャーでペースを握られると、エンジンがかかる前に押し切られがち。' }
    },
    '攻勘動正': {
      no: 7, code: '攻勘動正', imgKey: '07_yuki',
      name: '片岡 優希', work: '咲-Saki-',
      catchcopy: '東場から全力疾走！勢いと明るさで押し切るロケット型',
      color: '#f59e0b', color2: '#78350f', emoji: '🌮', motif: 'EAST ROCKET',
      baseStats: { atk: 4.4, def: 2.0, spd: 4.9, luck: 4.4, mad: 2.9 },
      daily: '思い立ったら即行動、場の空気を一瞬で明るくする太陽のようなムードメーカー。難しいことを延々と悩むより「まずやってみよう！」の勢いで結果を引き寄せる天才です。序盤のスタートダッシュと瞬発力は全タイプ随一ですが、後半にちょっとガス欠したり気分屋な一面が出るのも愛されポイント。',
      style: '迷わずリーチ、迷わず鳴いて先手を取り続ける超スピード連荘型。ツキに乗ったときの破壊力は凄まじく、東場だけで半荘を終わらせる勢いで駆け抜けます。',
      good: { code: '受勘動正', reason: '勢いに乗っている時は一緒に盛り上がり、ガス欠した後半はしっかり支えてくれる。' },
      bad: { code: '受勘静正', reason: '全力ダッシュを涼しい顔でいなされ、後半にじっくり差し返される展開が天敵。' }
    },
    '攻勘動異': {
      no: 8, code: '攻勘動異', imgKey: '08_washizu',
      name: '鷲巣 巌', work: 'アカギ',
      catchcopy: '剛運と「派手な狂気」で場を支配する絶対皇帝',
      color: '#eab308', color2: '#713f12', emoji: '🦁', motif: 'ABSOLUTE EMPEROR',
      baseStats: { atk: 4.9, def: 2.2, spd: 3.4, luck: 4.9, mad: 4.9 },
      daily: 'スケールが大きく、普通の基準や常識に収まりきらないカリスマ＆エンターテイナー。勝負も遊びも「ド派手にやってナンボ！」の精神で、自分が主役じゃないと気が済みません。圧倒的なエネルギーと謎の強運で周りを振り回しつつも、なぜか憎めない強烈な磁力を持っています。',
      style: '確率をねじ伏せる剛運と派手な大物手で卓を支配する絶対王者スタイル。降りるという辞書はなく、相手ごと押し潰す豪快な一撃で場内を沸かせます。',
      good: { code: '攻勘静正', reason: '互いに正面からデカい勝負をぶつけ合える、最高に燃える好敵手。' },
      bad: { code: '攻理静異', reason: '自分の派手な圧力を涼しい顔で解体し、逆にトラップへ引きずり込んでくる宿敵。' }
    },
    '受理静正': {
      no: 9, code: '受理静正', imgKey: '09_hiroyuki',
      name: '井川 ひろゆき', work: '天',
      catchcopy: '真面目で慎重、理詰めで堅実に立ち回る常識人',
      color: '#10b981', color2: '#064e3b', emoji: '📘', motif: 'SOLID THINKER',
      baseStats: { atk: 2.8, def: 4.5, spd: 3.5, luck: 2.6, mad: 1.5 },
      daily: '誠実で気配り上手、どんな場面でも一歩引いて冷静に状況を整理できる信頼度No.1の常識人。無茶な賭けはせず、リスクをきちんと洗い出してから着実に成果を積み上げます。クセの強い人たちの中で自然とツッコミ役・調整役になりがちですが、長期戦になればなるほど最後に笑うのはこのタイプです。',
      style: '放銃を徹底的に避け、高い守備力と丁寧な牌効率で着順をまとめる堅実バランス型。ラス回避率が抜群に高く、リーグ戦ではチームに必須の安定資産です。',
      good: { code: '攻理静正', reason: '論理的アプローチが一致し、攻守の役割分担が完璧にハマる。' },
      bad: { code: '受勘動異', reason: '常識もセオリーも飛び越えた奇策の連発に頭を抱えがち。' }
    },
    '受理静異': {
      no: 10, code: '受理静異', imgKey: '10_kei',
      name: 'ケイ（氷のK）', work: '凍牌',
      catchcopy: '驚異の記憶力と冷徹な罠で仕留めるカウンター型',
      color: '#06b6d4', color2: '#164e63', emoji: '❄️', motif: 'ICE COUNTER',
      baseStats: { atk: 3.6, def: 4.7, spd: 3.8, luck: 3.0, mad: 4.4 },
      daily: '感情を一切表に出さず、周囲の言動や小さな違和感をすべて記憶して静かに観察しているタイプ。普段は目立たず省エネに過ごしていますが、ここぞという瞬間の観察眼と計算高さは鳥肌レベル。相手が油断して踏み込んできた瞬間を逃さず、最も効く一手を冷徹に突き刺します。',
      style: '河の情報と相手の癖を完全に把握し、攻め込んできた相手をダマテンや罠で仕留める精密カウンター型。無謀な勝負はせず、勝てる瞬間だけ牙を剥きます。',
      good: { code: '攻理静異', reason: '言葉少なに互いの高度な意図を読み合える、静かで危険な最強タッグ。' },
      bad: { code: '攻勘動正', reason: '読みや罠を仕掛ける前にノータイムの勢いで押し切られると調子が狂う。' }
    },
    '受理動正': {
      no: 11, code: '受理動正', imgKey: '11_danchi',
      name: 'ダンチ', work: '哲也',
      catchcopy: '相棒を支える気配りと連携の愛されムードメーカー',
      color: '#22c55e', color2: '#14532d', emoji: '🤝', motif: 'TEAM SUPPORTER',
      baseStats: { atk: 2.9, def: 4.1, spd: 3.7, luck: 3.2, mad: 2.0 },
      daily: '周囲の空気やメンバーのコンディションに誰よりも早く気づく、優しさとフットワークの塊。自分が前に出て目立つよりも、仲間が力を発揮できるようにサポートすることに喜びを感じます。明るく誠実なのでどこへ行っても好かれ、チームに一人いるだけで雰囲気が劇的に良くなる潤滑油タイプです。',
      style: '無理な特攻は避けつつ、場の流れや他家の動きに合わせて柔軟に立ち回るアシスト＆守備重視型。大崩れせず、要所でしっかり仕事をこなします。',
      good: { code: '攻理動異', reason: '破天荒なエースの背中を的確なサポートで支え切る黄金コンビ。' },
      bad: { code: '攻理静異', reason: '優しさや人の良さを心理戦のターゲットにされると苦戦しやすい。' }
    },
    '受理動異': {
      no: 12, code: '受理動異', imgKey: '12_hisa',
      name: '竹井 久', work: '咲-Saki-',
      catchcopy: 'あえて悪待ちを選ぶ大胆不敵な策士キャプテン',
      color: '#a855f7', color2: '#581c87', emoji: '🎯', motif: 'BOLD CAPTAIN',
      baseStats: { atk: 3.7, def: 3.9, spd: 3.8, luck: 3.9, mad: 4.3 },
      daily: '普段は頼れる明るいリーダーなのに、勝負どころで急に「えっ、そっち選ぶの！？」と周囲を驚かせる大胆不敵な策士。基本理論をすべて理解したうえで、あえて逆張りや意表を突く選択を楽しめる胆力があります。人をまとめる力と勝負師としての遊び心を兼ね備えた、魅力的なキャプテン肌です。',
      style: '鉄壁の守備判断をベースにしながら、地獄単騎や変則待ちなど相手の死角を突くトリッキーなカウンターを得意とします。読みづらいのに安定感もある厄介な強者。',
      good: { code: '攻勘静異', reason: '個性派メンバーの長所を引き出し、チームごと勝利へ導く名キャプテン相性。' },
      bad: { code: '受理静正', reason: 'トリッキーな誘い水に一切乗ってこない鉄壁の堅実派は崩しにくい。' }
    },
    '受勘静正': {
      no: 13, code: '受勘静正', imgKey: '13_boshu',
      name: '房州さん', work: '哲也',
      catchcopy: 'ツキの流れを静かに読み切り勝負所を待つ孤高の師匠',
      color: '#64748b', color2: '#1e293b', emoji: '🍵', motif: 'FLOW MASTER',
      baseStats: { atk: 3.5, def: 4.6, spd: 3.1, luck: 4.2, mad: 2.5 },
      daily: '焦らず騒がず、どっしり構えて「機が熟す瞬間」を待ち続けられる大人の風格を持ったタイプ。目先の損得に一喜一憂せず、経験と直感から本質を見抜くため、周りから相談役やご意見番として慕われます。普段は静かに見守っていますが、勝負所を見定めた瞬間の踏み込みは誰よりも鋭いです。',
      style: '序盤は無理をせず場の空気とツキの偏りを静かに見極め、勝機が来た局だけ確実に仕留める玄人スタイル。無駄な失点が極めて少ないいぶし銀の実力派です。',
      good: { code: '攻理動異', reason: '才能ある若手や勢いのある相棒を導き、一段上へ引き上げる師弟関係。' },
      bad: { code: '攻勘動異', reason: '静かな間合いを無視して豪運と大声で卓を荒らされる展開は少し苦手。' }
    },
    '受勘静異': {
      no: 14, code: '受勘静異', imgKey: '14_momoko',
      name: '東横 桃子', work: '咲-Saki-',
      catchcopy: '気配を消して徹底的に目立たず差し込むステルス型',
      color: '#14b8a6', color2: '#134e4a', emoji: '🫥', motif: 'STEALTH SNIPER',
      baseStats: { atk: 3.3, def: 4.6, spd: 4.0, luck: 4.0, mad: 3.9 },
      daily: '前に出て主張するより、静かに気配を消して自分のペースを守るのが得意なステルス系。普段は控えめで物静かですが、実は誰よりも周囲をよく見ており、「みんなが見落としている穴」に気づく天才です。騒がしい場では影が薄いのに、最終結果を見るとしれっと上位に入っているダークホース。',
      style: '他家同士がやり合っている間に存在感を消し、警戒が緩んだ瞬間を狙ってダマテンや鳴きで的確に差し込むステルス戦法。気づいたときにはもう手遅れです。',
      good: { code: '攻理動正', reason: '派手にヘイトを集めてくれる味方の陰から、ノーマークで自由に動ける。' },
      bad: { code: '受理静異', reason: '気配を消しても河と打牌の違和感からピンポイントで見つけ出してくる天敵。' }
    },
    '受勘動正': {
      no: 15, code: '受勘動正', imgKey: '15_ten',
      name: '天 貴史', work: '天',
      catchcopy: '逆境を耐え人情と勝負勘でひっくり返す兄貴肌リーダー',
      color: '#f97316', color2: '#7c2d12', emoji: '🌅', motif: 'SOUL LEADER',
      baseStats: { atk: 3.8, def: 4.1, spd: 3.5, luck: 4.1, mad: 2.6 },
      daily: '義理人情に厚く、困っている人を放っておけない頼れる兄貴肌・姉御肌。普段は気さくでどこか抜けたところもあるのに、追い込まれた逆境になるほど底知れない粘り強さと人間力を発揮します。正攻法と筋の通し方を大切にするため、敵味方問わず多くの人から自然と信頼を集めるタイプです。',
      style: '苦しい展開でも絶対に折れず、我慢強くチャンスを待って勝負所でひっくり返す粘りの逆転型。人読みと勝負勘が冴えわたる後半戦に無類の強さを誇ります。',
      good: { code: '攻勘静正', reason: '真っすぐな魂同士で通じ合い、どんな逆境でも笑い飛ばせる熱い相性。' },
      bad: { code: '攻理静正', reason: '情や空気の読み合いが一切通じない完全機械ロジックはやりづらさを感じやすい。' }
    },
    '受勘動異': {
      no: 16, code: '受勘動異', imgKey: '16_kaiji',
      name: '伊藤 カイジ', work: 'カイジ',
      catchcopy: '絶体絶命から閃く感情爆発・常識外の逆転サバイバー',
      color: '#e11d48', color2: '#881337', emoji: '🎲', motif: 'EDGE SURVIVOR',
      baseStats: { atk: 3.9, def: 3.4, spd: 3.2, luck: 4.3, mad: 4.7 },
      daily: '普段はちょっと流されやすかったり感情が顔に出やすい人間味あふれるタイプ。ところが本当に追い詰められた土壇場で、誰も思いつかない奇抜な発想と圧倒的な執念が覚醒する「崖っぷちの天才」です。喜怒哀楽が豊かで一緒にいると飽きず、物語の主人公みたいなドラマチックな展開を自ら引き寄せがち。',
      style: '平時は慎重なのに、ラス目や土壇場になると常識外の一手で大逆転をもぎ取るサバイバー型。感情の振れ幅そのままに、卓上で一番ドラマを生み出します。',
      good: { code: '受理動正', reason: '感情が暴走しそうなときに優しくブレーキをかけ、窮地を一緒に乗り切ってくれる。' },
      bad: { code: '受理静正', reason: '奇策を仕掛けようとしても淡々と安全牌でやり過ごされ、空回りしやすい。' }
    }
  },

  /* ==================== 3. ヘルパー ==================== */
  esc(s) {
    if (NL.state && typeof NL.state.esc === 'function') return NL.state.esc(s);
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  getTypeList() {
    return Object.values(this.TYPES).sort((a, b) => a.no - b.no);
  },

  findTypeByCodeOrName(key) {
    if (!key) return null;
    if (this.TYPES[key]) return this.TYPES[key];
    return this.getTypeList().find(t => t.name === key || t.imgKey === key) || null;
  },

  getSavedResultFromMe() {
    const me = NL.state && NL.state.me;
    if (!me) return null;
    const sc = me.personalityScores;
    const typeObj = (sc && sc.code && this.TYPES[sc.code])
      ? this.TYPES[sc.code]
      : this.findTypeByCodeOrName(me.personalityType);
    if (!typeObj) return null;

    const axes = (sc && sc.axes && typeof sc.axes.atk === 'number')
      ? sc.axes
      : {
          atk: typeObj.code[0] === '攻' ? 7 : -7,
          log: typeObj.code[1] === '理' ? 7 : -7,
          stl: typeObj.code[2] === '静' ? 7 : -7,
          ort: typeObj.code[3] === '正' ? 7 : -7
        };

    const radar = (sc && sc.radar && typeof sc.radar.atk === 'number')
      ? sc.radar
      : this.computeRadar(typeObj, axes);

    return { type: typeObj, axes, radar, isSavedSnapshot: true };
  },

  getMembersOfType(typeObj) {
    const players = (NL.state && Array.isArray(NL.state.players)) ? NL.state.players : [];
    return players.filter(p => {
      const savedCode = p.personalityScores && p.personalityScores.code;
      return savedCode === typeObj.code || p.personalityType === typeObj.name || p.personalityType === typeObj.code;
    });
  },

  /* ==================== 4. スコア計算（同点ゼロ＆パーソナライズ） ==================== */
  clampStat(v) {
    return Math.round(Math.max(1.0, Math.min(5.0, v)) * 10) / 10;
  },

  computeRadar(typeObj, axes) {
    const b = typeObj.baseStats;
    const nAtk = axes.atk / 17;
    const nLog = axes.log / 17;
    const nStl = axes.stl / 17;
    const nOrt = axes.ort / 17;

    return {
      atk: this.clampStat(b.atk + nAtk * 0.5),
      def: this.clampStat(b.def - nAtk * 0.4 + nLog * 0.1),
      spd: this.clampStat(b.spd - nStl * 0.25 + nAtk * 0.25),
      luck: this.clampStat(b.luck - nLog * 0.5),
      mad: this.clampStat(b.mad - nOrt * 0.5)
    };
  },

  calculateResult() {
    const axes = { atk: 0, log: 0, stl: 0, ort: 0 };

    this.QUESTIONS.forEach((q, idx) => {
      const ans = this.answers[idx];
      if (ans === undefined || ans === null) return;
      if (q.phase === 'scale') {
        axes[q.axis] += Number(ans);
      } else {
        const opt = q.options[Number(ans)];
        if (opt && opt.delta) {
          Object.keys(opt.delta).forEach(k => {
            axes[k] += opt.delta[k];
          });
        }
      }
    });

    const code =
      (axes.atk >= 0 ? '攻' : '受') +
      (axes.log >= 0 ? '理' : '勘') +
      (axes.stl >= 0 ? '静' : '動') +
      (axes.ort >= 0 ? '正' : '異');

    const type = this.TYPES[code] || this.TYPES['攻理静正'];
    const radar = this.computeRadar(type, axes);
    return { type, axes, radar, isSavedSnapshot: false };
  },

  /* ==================== 5. SVGビジュアル部品（カード＆レーダーチャート） ==================== */

  renderCharacterVisual(typeObj, size = 'lg') {
    const isSm = size === 'sm';
    const imgPath = `./assets/diagnosis/${typeObj.imgKey}.png`;
    const boxCls = isSm
      ? 'w-16 h-20 rounded-xl'
      : 'w-44 h-56 sm:w-48 sm:h-60 rounded-2xl mx-auto';

    return `
      <div class="relative ${boxCls} overflow-hidden shrink-0 border-2 shadow-xl select-none"
           style="border-color:${typeObj.color}99; background: radial-gradient(circle at 30% 20%, ${typeObj.color}55, ${typeObj.color2} 75%, #020617 100%);">
        <!-- SVG勝負師カード（フォールバック兼ベース） -->
        <div class="w-full h-full flex flex-col items-center justify-between ${isSm ? 'p-1.5' : 'p-3.5'} relative">
          <svg viewBox="0 0 180 230" class="absolute inset-0 w-full h-full opacity-25 pointer-events-none" aria-hidden="true">
            <defs>
              <pattern id="grid-${typeObj.imgKey}-${size}" width="18" height="18" patternUnits="userSpaceOnUse">
                <path d="M 18 0 L 0 0 0 18" fill="none" stroke="${typeObj.color}" stroke-width="0.6" />
              </pattern>
            </defs>
            <rect width="180" height="230" fill="url(#grid-${typeObj.imgKey}-${size})" />
            <rect x="8" y="8" width="164" height="214" rx="12" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="4 3" />
            <circle cx="90" cy="105" r="56" fill="none" stroke="${typeObj.color}" stroke-width="2" />
            <polygon points="90,34 148,136 32,136" fill="none" stroke="#fbbf24" stroke-width="1" opacity="0.6" />
          </svg>

          <div class="relative z-10 w-full flex items-center justify-between ${isSm ? 'text-[8px]' : 'text-[10px]'} font-black tracking-wider">
            <span class="px-1.5 py-0.5 rounded bg-slate-950/75 border border-amber-400/40 text-amber-300">No.${String(typeObj.no).padStart(2, '0')}</span>
            ${isSm ? '' : `<span class="text-slate-200/90 font-mono">${this.esc(typeObj.code)}</span>`}
          </div>

          <div class="relative z-10 flex flex-col items-center justify-center my-auto">
            <div class="${isSm ? 'text-2xl' : 'text-6xl'} drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">${typeObj.emoji}</div>
            ${isSm ? '' : `
              <div class="mt-2 px-2.5 py-0.5 rounded-full bg-slate-950/80 border border-white/15 text-[9px] font-black tracking-widest text-amber-300">
                ${this.esc(typeObj.motif)}
              </div>
            `}
          </div>

          <div class="relative z-10 w-full text-center ${isSm ? 'text-[9px] truncate' : 'text-xs'} font-black text-white drop-shadow">
            ${this.esc(typeObj.name)}
          </div>
        </div>

        <!-- オリジナル画像（存在する場合のみ全面表示、未配置時は自動で非表示になりSVGカードが見える） -->
        <img src="${imgPath}" alt="${this.esc(typeObj.name)}"
             onerror="this.style.display='none'"
             class="absolute inset-0 w-full h-full object-cover z-20" />
      </div>
    `;
  },

  renderRadarSvg(radar, accentColor) {
    const items = [
      { key: 'atk', label: '攻撃', val: radar.atk },
      { key: 'def', label: '防御', val: radar.def },
      { key: 'spd', label: 'スピード', val: radar.spd },
      { key: 'luck', label: '運', val: radar.luck },
      { key: 'mad', label: '狂気', val: radar.mad }
    ];

    const cx = 140;
    const cy = 128;
    const maxR = 82;
    const pt = (idx, ratio) => {
      const ang = (-Math.PI / 2) + (idx * 2 * Math.PI / 5);
      return [cx + maxR * ratio * Math.cos(ang), cy + maxR * ratio * Math.sin(ang)];
    };

    const rings = [1, 2, 3, 4, 5].map(level => {
      const pts = items.map((_, i) => pt(i, level / 5).map(n => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="${level === 5 ? '#475569' : '#334155'}" stroke-width="${level === 5 ? 1.4 : 0.9}" />`;
    }).join('');

    const spokes = items.map((_, i) => {
      const [x, y] = pt(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#334155" stroke-width="0.9" />`;
    }).join('');

    const dataCoords = items.map((it, i) => pt(i, Math.max(0.1, Math.min(1, it.val / 5))));
    const dataPoly = dataCoords.map(c => `${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ');
    const dots = dataCoords.map(c =>
      `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="4" fill="#fbbf24" stroke="#0f172a" stroke-width="1.5" />`
    ).join('');

    const labels = items.map((it, i) => {
      const [lx, ly] = pt(i, 1.24);
      const anchor = Math.abs(lx - cx) < 10 ? 'middle' : (lx > cx ? 'start' : 'end');
      const dy = ly < cy - 50 ? -4 : (ly > cy + 50 ? 8 : 2);
      return `
        <text x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" fill="#e2e8f0" font-size="11" font-weight="800">${it.label}</text>
        <text x="${lx.toFixed(1)}" y="${(ly + dy + 13).toFixed(1)}" text-anchor="${anchor}" fill="#fbbf24" font-size="10" font-weight="800">${it.val.toFixed(1)}</text>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 280 256" class="w-full max-w-[280px] mx-auto block" role="img" aria-label="5項目ステータスレーダーチャート">
        ${rings}
        ${spokes}
        <polygon points="${dataPoly}" fill="${accentColor}55" stroke="${accentColor}" stroke-width="2.4" stroke-linejoin="round" />
        ${dots}
        ${labels}
      </svg>
    `;
  },

  renderAxisBars(axes) {
    const defs = [
      { key: 'atk', left: '攻（突破・一撃）', right: '受（守備・調整）', val: axes.atk, color: '#ef4444', colorR: '#10b981' },
      { key: 'log', left: '理（ロジック）', right: '勘（直感・流れ）', val: axes.log, color: '#3b82f6', colorR: '#f59e0b' },
      { key: 'stl', left: '静（クール）', right: '動（熱血・派手）', val: axes.stl, color: '#06b6d4', colorR: '#ec4899' },
      { key: 'ort', left: '正（王道）', right: '異（異端・狂気）', val: axes.ort, color: '#22c55e', colorR: '#a855f7' }
    ];

    return defs.map(d => {
      const isPlus = d.val >= 0;
      const pct = Math.min(100, Math.round((Math.abs(d.val) / 17) * 100));
      const barColor = isPlus ? d.color : d.colorR;
      return `
        <div class="space-y-1">
          <div class="flex justify-between text-[11px] font-bold">
            <span class="${isPlus ? 'text-white' : 'text-slate-500'}">${d.left}</span>
            <span class="font-mono text-amber-300">${isPlus ? '+' : ''}${d.val}</span>
            <span class="${!isPlus ? 'text-white' : 'text-slate-500'}">${d.right}</span>
          </div>
          <div class="relative h-2 rounded-full bg-slate-800 overflow-hidden">
            <div class="absolute top-0 bottom-0 left-1/2 w-px bg-slate-600 z-10"></div>
            <div class="absolute top-0 bottom-0 rounded-full transition-all"
                 style="${isPlus ? `right:50%; width:${pct / 2}%;` : `left:50%; width:${pct / 2}%;`} background:${barColor};">
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  /* ==================== 6. 途中経過保持＆メイン描画 ==================== */
  saveDraft() {
    try {
      sessionStorage.setItem('nl_diag_draft', JSON.stringify({
        mode: this.mode,
        currentIdx: this.currentIdx,
        answers: this.answers
      }));
    } catch (_) {}
  },

  clearDraft() {
    try { sessionStorage.removeItem('nl_diag_draft'); } catch (_) {}
  },

  restoreDraftIfNeeded() {
    if (this.mode !== 'title' || this.answers.length > 0) return;
    try {
      const raw = sessionStorage.getItem('nl_diag_draft');
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && d.mode === 'quiz' && Array.isArray(d.answers)) {
        this.mode = 'quiz';
        this.currentIdx = Math.max(0, Math.min(this.QUESTIONS.length - 1, Number(d.currentIdx) || 0));
        this.answers = d.answers;
      }
    } catch (_) {}
  },

  render(targetEl) {
    this.restoreDraftIfNeeded();
    const html = `<div id="nl-diag-root" class="space-y-4">${this.buildInnerHtml()}</div>`;
    if (targetEl && typeof targetEl === 'object') {
      targetEl.innerHTML = html;
    }
    return html;
  },

  rerender() {
    const root = document.getElementById('nl-diag-root');
    if (root) {
      root.innerHTML = this.buildInnerHtml();
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const sub = document.getElementById('labo-sub-container');
    if (sub) {
      sub.innerHTML = this.render();
    }
  },

  buildInnerHtml() {
    if (this.mode === 'quiz') return this.renderQuizView();
    if (this.mode === 'result') return this.renderResultView();
    if (this.mode === 'dex') return this.renderDexView();
    return this.renderTitleView();
  },

  /* ==================== 7. タイトル画面 ==================== */
  renderTitleView() {
    const saved = this.getSavedResultFromMe();
    const me = NL.state && NL.state.me;
    const hasLegacy = !saved && me && me.personalityType;

    return `
      <div class="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-amber-500/30 p-5 sm:p-6 space-y-5 shadow-xl relative overflow-hidden">
        <div class="absolute -right-6 -top-6 text-8xl opacity-5 pointer-events-none select-none">🀄</div>

        <div class="text-center space-y-2 relative z-10">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-[11px] font-black text-amber-300 tracking-wider">
            🀄 エンタメ雀士16タイプ診断
          </div>
          <h2 class="text-xl sm:text-2xl font-black text-white leading-snug">
            あなたの打ち筋＆性格は<br class="sm:hidden" />どの伝説雀士タイプ？
          </h2>
          <p class="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-lg mx-auto">
            全20問（所要2〜3分）で「攻受・理勘・静動・正異」の4軸を精密判定。<br>
            『アカギ』『天』『カイジ』『哲也』『凍牌』『咲-Saki-』の16雀士から、あなたにぴったりのタイプと5項目ステータスを診断します。
          </p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-xs font-black text-rose-300">攻 vs 受</div>
            <div class="text-[10px] text-slate-400 mt-0.5">一撃突破 / 鉄壁調整</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-xs font-black text-cyan-300">理 vs 勘</div>
            <div class="text-[10px] text-slate-400 mt-0.5">デジタル / 流れ直感</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-xs font-black text-amber-300">静 vs 動</div>
            <div class="text-[10px] text-slate-400 mt-0.5">クール孤高 / 熱血派手</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-xs font-black text-purple-300">正 vs 異</div>
            <div class="text-[10px] text-slate-400 mt-0.5">王道正攻 / 異端狂気</div>
          </div>
        </div>

        ${saved ? `
          <div class="p-3.5 rounded-xl bg-slate-950/80 border border-slate-700/80 flex items-center gap-3">
            ${this.renderCharacterVisual(saved.type, 'sm')}
            <div class="min-w-0 flex-1">
              <div class="text-[10px] font-bold text-amber-300">現在プロフィールに登録中</div>
              <div class="text-sm font-black text-white truncate">${this.esc(saved.type.name)} <span class="text-xs font-normal text-slate-400">（${this.esc(saved.type.work)}）</span></div>
              <div class="text-[11px] text-slate-400 line-clamp-1">${this.esc(saved.type.catchcopy)}</div>
            </div>
            <button type="button" onclick="NL.views.diagnosis.openSavedResult()"
              class="shrink-0 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 border border-slate-700">
              結果を見る
            </button>
          </div>
        ` : hasLegacy ? `
          <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            ✨ 診断が新・雀士16タイプ版にパワーアップしました！（旧設定：${this.esc(me.personalityType)}）再診断してプロフィールを更新しましょう。
          </div>
        ` : ''}

        <div class="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button type="button" onclick="NL.views.diagnosis.startQuiz()"
            class="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:brightness-110 text-slate-950 font-black text-sm shadow-lg transition">
            🔥 診断をスタートする（全20問）
          </button>
          <button type="button" onclick="NL.views.diagnosis.openDex()"
            class="sm:w-auto py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition">
            📖 全16タイプ図鑑
          </button>
        </div>
      </div>
    `;
  },

  /* ==================== 8. 質問画面 ==================== */
  renderQuizView() {
    const total = this.QUESTIONS.length;
    const q = this.QUESTIONS[this.currentIdx];
    const pct = Math.round(((this.currentIdx) / total) * 100);
    const prevAns = this.answers[this.currentIdx];
    const isScale = q.phase === 'scale';

    return `
      <div class="rounded-2xl bg-slate-900/95 border border-slate-700/80 p-5 space-y-5 shadow-xl">
        <!-- 進捗バー -->
        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="px-2.5 py-0.5 rounded-full font-black ${isScale ? 'bg-cyan-500/20 text-cyan-300' : 'bg-amber-500/20 text-amber-300'}">
              ${isScale ? '前半：直感チェック（12問）' : '後半：シチュエーション選択（8問）'}
            </span>
            <span class="font-mono font-black text-amber-300">Q ${this.currentIdx + 1} / ${total}</span>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-300" style="width:${pct}%"></div>
          </div>
        </div>

        <!-- 設問文 -->
        <div class="py-2">
          <h3 class="text-base sm:text-lg font-black text-white leading-relaxed">
            ${this.esc(q.text)}
          </h3>
        </div>

        <!-- 選択肢 -->
        <div class="space-y-2.5">
          ${isScale ? this.SCALE_OPTIONS.map(opt => {
            const active = prevAns === opt.val;
            return `
              <button type="button" onclick="NL.views.diagnosis.answerQuestion(${opt.val})"
                class="w-full text-left px-4 py-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${active ? 'bg-amber-500/25 border-amber-400 ring-1 ring-amber-400' : 'bg-slate-950/70 ' + opt.cls}">
                <span class="text-sm font-bold text-white">${opt.label}</span>
                <span class="text-xs font-mono font-black opacity-80">${opt.badge}</span>
              </button>
            `;
          }).join('') : q.options.map((opt, idx) => {
            const active = prevAns === idx;
            return `
              <button type="button" onclick="NL.views.diagnosis.answerQuestion(${idx})"
                class="w-full text-left px-4 py-3.5 rounded-xl border transition flex items-start gap-3 ${active ? 'bg-amber-500/25 border-amber-400 ring-1 ring-amber-400' : 'bg-slate-950/70 border-slate-700 hover:border-amber-400/60 hover:bg-slate-800/80'}">
                <span class="shrink-0 w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black flex items-center justify-center mt-0.5">${opt.key}</span>
                <span class="text-xs sm:text-sm font-bold text-slate-100 leading-relaxed">${this.esc(opt.label)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- ナビゲーション -->
        <div class="flex items-center justify-between pt-2 border-t border-slate-800">
          <button type="button" onclick="NL.views.diagnosis.prevQuestion()"
            class="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300">
            ← ${this.currentIdx === 0 ? 'タイトルへ' : '1つ戻る'}
          </button>
          <button type="button" onclick="NL.views.diagnosis.goTitle()"
            class="text-[11px] text-slate-500 hover:text-slate-300">
            中断してトップへ
          </button>
        </div>
      </div>
    `;
  },

  /* ==================== 9. 結果画面 ==================== */
  renderResultView() {
    const res = this.lastResult || this.getSavedResultFromMe();
    if (!res) return this.renderTitleView();

    const t = res.type;
    const goodType = this.TYPES[t.good.code];
    const badType = this.TYPES[t.bad.code];
    const peers = this.getMembersOfType(t);
    const codeSpaced = t.code.split('').join(' × ');

    return `
      <div class="space-y-4">
        <!-- ヒーローカード -->
        <div class="rounded-2xl bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 p-5 sm:p-6 space-y-5 shadow-2xl"
             style="border-color:${t.color}66">
          <div class="text-center space-y-1">
            <div class="text-[11px] font-black tracking-widest uppercase text-amber-300">
              ${res.isSavedSnapshot ? 'SAVED DIAGNOSIS RESULT' : 'YOUR MAHJONG ARCHETYPE'}
            </div>
            <div class="inline-block px-3 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-black text-cyan-300">
              ${codeSpaced}
            </div>
          </div>

          <div class="flex flex-col sm:flex-row items-center gap-5">
            ${this.renderCharacterVisual(t, 'lg')}

            <div class="flex-1 text-center sm:text-left space-y-2.5">
              <div class="text-xs font-bold text-slate-400">作品：『${this.esc(t.work)}』</div>
              <h2 class="text-2xl sm:text-3xl font-black text-white tracking-tight">
                ${this.esc(t.name)}
              </h2>
              <p class="text-sm font-bold leading-relaxed" style="color:${t.color}">
                「${this.esc(t.catchcopy)}」
              </p>

              <!-- 5項目バッジ一覧 -->
              <div class="grid grid-cols-5 gap-1.5 pt-2">
                ${[
                  ['攻撃', res.radar.atk],
                  ['防御', res.radar.def],
                  ['速度', res.radar.spd],
                  ['運', res.radar.luck],
                  ['狂気', res.radar.mad]
                ].map(([lb, v]) => `
                  <div class="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-center">
                    <div class="text-[10px] text-slate-400">${lb}</div>
                    <div class="text-xs font-black text-amber-300 font-mono">${v.toFixed(1)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- レーダーチャート ＋ 4軸バランス -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80 items-center">
            <div class="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80">
              <div class="text-center text-[11px] font-bold text-slate-400 mb-1">5項目ステータス（回答補正込み）</div>
              ${this.renderRadarSvg(res.radar, t.color)}
            </div>
            <div class="bg-slate-950/60 rounded-xl p-4 border border-slate-800/80 space-y-3">
              <div class="text-xs font-black text-slate-200">📊 あなたの4軸バランス</div>
              ${this.renderAxisBars(res.axes)}
              <p class="text-[10px] text-slate-500 pt-1">
                ※各軸 -17〜+17 の奇数スコアで判定（引き分けなし）。基礎ステータスに回答傾向を±0.5補正しています。
              </p>
            </div>
          </div>

          <!-- 性格＆打ち筋解説 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
              <div class="text-xs font-black text-amber-300">🧠 性格・日常での特徴</div>
              <p class="text-xs sm:text-[13px] text-slate-200 leading-relaxed">${this.esc(t.daily)}</p>
            </div>
            <div class="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
              <div class="text-xs font-black text-cyan-300">🀄 麻雀の打ち筋</div>
              <p class="text-xs sm:text-[13px] text-slate-200 leading-relaxed">${this.esc(t.style)}</p>
            </div>
          </div>

          <!-- 相性 -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${goodType ? `
              <button type="button" onclick="NL.views.diagnosis.showTypeDetailModal('${goodType.code}')"
                class="text-left p-3.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/30 transition space-y-1">
                <div class="text-[11px] font-black text-emerald-300">💚 相性の良い雀士</div>
                <div class="text-sm font-black text-white">${goodType.emoji} ${this.esc(goodType.name)} <span class="text-[11px] font-normal text-slate-400">（${this.esc(goodType.work)} / ${goodType.code}）</span></div>
                <p class="text-xs text-slate-300 leading-relaxed">${this.esc(t.good.reason)}</p>
              </button>
            ` : ''}
            ${badType ? `
              <button type="button" onclick="NL.views.diagnosis.showTypeDetailModal('${badType.code}')"
                class="text-left p-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/30 transition space-y-1">
                <div class="text-[11px] font-black text-rose-300">⚡ 天敵の雀士</div>
                <div class="text-sm font-black text-white">${badType.emoji} ${this.esc(badType.name)} <span class="text-[11px] font-normal text-slate-400">（${this.esc(badType.work)} / ${badType.code}）</span></div>
                <p class="text-xs text-slate-300 leading-relaxed">${this.esc(t.bad.reason)}</p>
              </button>
            ` : ''}
          </div>

          <!-- サークル内の同じタイプ仲間 -->
          <div class="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
            <div class="text-xs font-black text-slate-200">👥 N-LEAGUE内の「${this.esc(t.name)}」タイプ</div>
            ${peers.length > 0 ? `
              <div class="flex flex-wrap gap-1.5">
                ${peers.map(p => `<span class="px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-cyan-200">${this.esc(p.name)}</span>`).join('')}
              </div>
            ` : `
              <p class="text-xs text-slate-400">まだプロフィール登録者がいません。あなたがサークル初の「${this.esc(t.name)}」になりましょう！</p>
            `}
          </div>

          <!-- アクションボタン -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button type="button" onclick="NL.views.diagnosis.saveToProfile()"
              class="py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-lg transition">
              💾 プロフィールに保存する
            </button>
            <button type="button" onclick="NL.views.diagnosis.copyResult()"
              class="py-3 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-black text-xs sm:text-sm transition">
              📋 結果テキストをコピー（共有用）
            </button>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <button type="button" onclick="NL.views.diagnosis.openDex()"
              class="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700">
              📖 全16タイプ図鑑
            </button>
            <button type="button" onclick="NL.views.diagnosis.startQuiz()"
              class="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700">
              🔄 もう一度診断する
            </button>
          </div>
        </div>
      </div>
    `;
  },

  /* ==================== 10. 全16タイプ図鑑 ==================== */
  renderDexView() {
    const works = ['all', 'アカギ', '天', 'カイジ', '哲也', '凍牌', '咲-Saki-'];
    const list = this.getTypeList().filter(t => this.dexFilter === 'all' || t.work === this.dexFilter);

    return `
      <div class="rounded-2xl bg-slate-900/95 border border-slate-700/80 p-4 sm:p-5 space-y-4 shadow-xl">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-base sm:text-lg font-black text-white">📖 雀士16タイプ図鑑</h2>
            <p class="text-[11px] text-slate-400">タップすると詳細ステータス＆解説を確認できます</p>
          </div>
          <button type="button" onclick="NL.views.diagnosis.backFromDex()"
            class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700">
            ← 戻る
          </button>
        </div>

        <!-- 作品フィルタ -->
        <div class="flex flex-wrap gap-1.5">
          ${works.map(w => {
            const active = this.dexFilter === w;
            return `
              <button type="button" onclick="NL.views.diagnosis.setDexFilter('${w}')"
                class="px-2.5 py-1 rounded-full text-[11px] font-bold transition ${active ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">
                ${w === 'all' ? 'すべて (16)' : w}
              </button>
            `;
          }).join('')}
        </div>

        <!-- 16タイプ一覧グリッド -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${list.map(t => {
            const peers = this.getMembersOfType(t);
            return `
              <button type="button" onclick="NL.views.diagnosis.showTypeDetailModal('${t.code}')"
                class="text-left p-3 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-400/50 transition flex items-center gap-3">
                ${this.renderCharacterVisual(t, 'sm')}
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-center gap-1.5">
                    <span class="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono font-bold text-cyan-300">${t.code}</span>
                    <span class="text-[10px] text-slate-400">${this.esc(t.work)}</span>
                  </div>
                  <div class="text-sm font-black text-white truncate">${this.esc(t.name)}</div>
                  <div class="text-[11px] text-slate-400 line-clamp-2 leading-snug">${this.esc(t.catchcopy)}</div>
                  ${peers.length > 0 ? `
                    <div class="text-[10px] text-emerald-300 font-bold truncate">
                      👥 ${peers.map(p => this.esc(p.name)).join('・')}
                    </div>
                  ` : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  showTypeDetailModal(code) {
    const t = this.TYPES[code];
    if (!t) return;
    const goodType = this.TYPES[t.good.code];
    const badType = this.TYPES[t.bad.code];
    const peers = this.getMembersOfType(t);

    const html = `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row items-center gap-4">
          ${this.renderCharacterVisual(t, 'lg')}
          <div class="flex-1 text-center sm:text-left space-y-1.5">
            <div class="inline-block px-2.5 py-0.5 rounded-full bg-slate-800 text-[11px] font-black text-cyan-300">${t.code.split('').join(' × ')}</div>
            <div class="text-xs text-slate-400">作品：『${this.esc(t.work)}』</div>
            <h3 class="text-xl font-black text-white">${this.esc(t.name)}</h3>
            <p class="text-xs font-bold leading-relaxed" style="color:${t.color}">「${this.esc(t.catchcopy)}」</p>
          </div>
        </div>

        <div class="bg-slate-950/70 rounded-xl p-3 border border-slate-800">
          <div class="text-center text-[11px] font-bold text-slate-400 mb-1">基礎ステータス</div>
          ${this.renderRadarSvg(t.baseStats, t.color)}
        </div>

        <div class="space-y-2.5 text-xs text-slate-200 leading-relaxed">
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div class="font-black text-amber-300 mb-1">🧠 性格・日常での特徴</div>
            ${this.esc(t.daily)}
          </div>
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div class="font-black text-cyan-300 mb-1">🀄 麻雀の打ち筋</div>
            ${this.esc(t.style)}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${goodType ? `<div class="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30"><div class="text-[10px] font-black text-emerald-300">💚 相性◎：${this.esc(goodType.name)}</div><div class="mt-0.5 text-[11px] text-slate-300">${this.esc(t.good.reason)}</div></div>` : ''}
            ${badType ? `<div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30"><div class="text-[10px] font-black text-rose-300">⚡ 天敵：${this.esc(badType.name)}</div><div class="mt-0.5 text-[11px] text-slate-300">${this.esc(t.bad.reason)}</div></div>` : ''}
          </div>
          ${peers.length > 0 ? `
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
              <div class="text-[10px] font-black text-slate-400 mb-1">👥 このタイプのメンバー</div>
              <div class="flex flex-wrap gap-1">${peers.map(p => `<span class="px-2 py-0.5 rounded-full bg-slate-800 text-[11px] font-bold text-cyan-200">${this.esc(p.name)}</span>`).join('')}</div>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    if (NL.ui && typeof NL.ui.openModal === 'function') {
      NL.ui.openModal(`No.${String(t.no).padStart(2, '0')} ${t.name}（${t.work}）`, html);
    }
  },

  /* ==================== 11. 操作アクション ==================== */
  startQuiz() {
    this.mode = 'quiz';
    this.currentIdx = 0;
    this.answers = [];
    this.saveDraft();
    this.rerender();
  },

  goTitle() {
    this.mode = 'title';
    this.clearDraft();
    this.rerender();
  },

  openSavedResult() {
    const saved = this.getSavedResultFromMe();
    if (!saved) {
      this.startQuiz();
      return;
    }
    this.lastResult = saved;
    this.mode = 'result';
    this.rerender();
  },

  openDex() {
    this.prevModeBeforeDex = this.mode;
    this.mode = 'dex';
    this.rerender();
  },

  backFromDex() {
    this.mode = (this.prevModeBeforeDex === 'result' && this.lastResult) ? 'result' : 'title';
    this.rerender();
  },

  setDexFilter(work) {
    this.dexFilter = work;
    this.rerender();
  },

  answerQuestion(val) {
    this.answers[this.currentIdx] = val;
    if (this.currentIdx + 1 < this.QUESTIONS.length) {
      this.currentIdx++;
      this.saveDraft();
      this.rerender();
    } else {
      this.lastResult = this.calculateResult();
      this.mode = 'result';
      this.clearDraft();
      this.rerender();
    }
  },

  prevQuestion() {
    if (this.currentIdx <= 0) {
      this.mode = 'title';
      this.clearDraft();
    } else {
      this.currentIdx--;
      this.saveDraft();
    }
    this.rerender();
  },

  async saveToProfile() {
    const res = this.lastResult;
    const me = NL.state && NL.state.me;
    if (!res || !me) {
      NL.api && NL.api.toast('ログイン情報が取得できません。再読込してください。', 'error');
      return;
    }

    const payloadScores = {
      code: res.type.code,
      name: res.type.name,
      work: res.type.work,
      axes: res.axes,
      radar: res.radar
    };

    try {
      const updated = await NL.api.post('updateMyPersonality', {
        playerId: me.playerId,
        personalityType: res.type.name,
        personalityScores: payloadScores,
        addTag: res.type.name
      }, '診断結果をプロフィールへ保存中...');

      // ローカル状態へ即時反映
      me.personalityType = res.type.name;
      me.personalityScores = payloadScores;
      if (updated && Array.isArray(updated.styleTags)) {
        me.styleTags = updated.styleTags;
      }
      if (Array.isArray(NL.state.players)) {
        const target = NL.state.players.find(p => p.playerId === me.playerId);
        if (target) {
          target.personalityType = res.type.name;
          target.personalityScores = payloadScores;
          if (updated && Array.isArray(updated.styleTags)) {
            target.styleTags = updated.styleTags;
          }
        }
      }

      NL.api.toast(`プロフィールに「${res.type.name}」を保存しました！`);
      this.rerender();
    } catch (err) {
      NL.api.toast(err.message || '保存に失敗しました。', 'error');
    }
  },

  copyResult() {
    const res = this.lastResult || this.getSavedResultFromMe();
    if (!res) return;
    const t = res.type;
    const r = res.radar;
    const text = [
      `【N-LEAGUE 雀士16タイプ診断】`,
      `私は『${t.name}』（${t.work}）タイプでした！`,
      `タイプ：${t.code.split('').join('×')}`,
      `「${t.catchcopy}」`,
      `攻:${r.atk.toFixed(1)} / 防:${r.def.toFixed(1)} / 速:${r.spd.toFixed(1)} / 運:${r.luck.toFixed(1)} / 狂気:${r.mad.toFixed(1)}`
    ].join('\n');

    if (NL.api && typeof NL.api.copyText === 'function') {
      NL.api.copyText(text, '診断結果をコピーしました！LINE等に貼り付けて共有できます');
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  }
};
