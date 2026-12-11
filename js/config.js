/**
 * N-LEAGUE フロントエンド設定
 */
window.NL = window.NL || {};

NL.config = {
  // ★ここにGASウェブアプリのデプロイURL（/exec で終わるURL）を設定してください
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbx-BT-oGcPbXwKlTKAjdn53yw3-s4_cXdhtAqHnTNBFHh7zTYAsI0Aj_laiXbdn2r8YRQ/exec',

  // ローカルストレージ保存キー
  STORAGE_KEYS: {
    USER_TOKEN: 'nleague_user_token_v2',
    ROADMAP_DONE: 'nleague_roadmap_done_v2'
  },

  // 牌画像フォールバック用ラベル定義
  TILE_LABELS: {
    ton: { top: '東', sub: '', cls: 'text-slate-900' },
    nan: { top: '南', sub: '', cls: 'text-slate-900' },
    sha: { top: '西', sub: '', cls: 'text-slate-900' },
    pei: { top: '北', sub: '', cls: 'text-slate-900' },
    hak: { top: '白', sub: '', cls: 'text-slate-400' },
    hat: { top: '發', sub: '', cls: 'tile-sho' },
    tyu: { top: '中', sub: '', cls: 'tile-man' }
  }
};
