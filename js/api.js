/**
 * N-LEAGUE API 通信クライアント & 共通フィードバックUI
 */
window.NL = window.NL || {};

NL.api = {
  getUrl() {
    const url = (NL.config.GAS_API_URL || '').trim();
    if (!url || url.includes('YOUR_DEPLOYMENT_ID')) {
      throw new Error('js/config.js の GAS_API_URL にデプロイ済みGASのURLを設定してください。');
    }
    return url;
  },

  getUserToken() {
    return localStorage.getItem(NL.config.STORAGE_KEYS.USER_TOKEN) || '';
  },

  setUserToken(token) {
    if (token) {
      localStorage.setItem(NL.config.STORAGE_KEYS.USER_TOKEN, token);
    } else {
      localStorage.removeItem(NL.config.STORAGE_KEYS.USER_TOKEN);
    }
  },

  async get(action, params = {}, loadingMsg = '') {
    const url = this.getUrl();
    const qs = new URLSearchParams({ action, ...params, _t: String(Date.now()) });
    if (loadingMsg) this.showLoading(loadingMsg);
    try {
      const res = await fetch(`${url}?${qs.toString()}`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'データの取得に失敗しました。');
      return json.data;
    } finally {
      if (loadingMsg) this.hideLoading();
    }
  },

  async post(action, payload = {}, loadingMsg = '保存中...') {
    const url = this.getUrl();
    if (loadingMsg) this.showLoading(loadingMsg);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          userToken: this.getUserToken(),
          payload
        })
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || '処理に失敗しました。');
      return json.data;
    } finally {
      if (loadingMsg) this.hideLoading();
    }
  },

  showLoading(msg = '通信中...') {
    const el = document.getElementById('loading-overlay');
    const txt = document.getElementById('loading-text');
    if (txt) txt.textContent = msg;
    if (el) el.classList.remove('hidden');
  },

  hideLoading() {
    const el = document.getElementById('loading-overlay');
    if (el) el.classList.add('hidden');
  },

  _toastTimer: null,
  toast(msg, type = 'success') {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    const style = type === 'error'
      ? 'bg-rose-950/95 text-rose-200 border-rose-500/50'
      : 'bg-emerald-950/95 text-emerald-200 border-emerald-500/50';
    el.className = `fixed top-16 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-2xl border max-w-[90vw] text-center ${style}`;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  },

  async copyText(text, successMsg = 'コピーしました！') {
    try {
      await navigator.clipboard.writeText(text);
      this.toast(successMsg, 'success');
    } catch (e) {
      // Clipboard API非対応環境向けフォールバック
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      this.toast(successMsg, 'success');
    }
  }
};
