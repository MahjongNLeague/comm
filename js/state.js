/**
 * N-LEAGUE 状態管理・集計・直近スケジュール抽出・外部牌画像レンダラ
 */
window.NL = window.NL || {};

NL.state = {
  authenticated: false,
  me: null,
  teams: [],
  players: [],
  matches: [],
  events: [],
  regulations: [],
  nanikiruQuestions: [],
  nanikiruVotes: [],
  leaderInvites: [],
  settings: {
    siteBaseUrl: '',
    openChatUrl: '',
    openChatPass: '',
    openChatNote: '',
    calendarSubscribeUrl: '',
    tileBaseUrl: './assets/tiles/',
    tileExt: '.png',
    maxAdmins: 4,
    adminCount: 0
  },
  adminSettings: null,
  currentTab: 'home',
  charts: {},

  applyBootstrap(data) {
    this.authenticated = Boolean(data.authenticated);
    if (!this.authenticated) return;
    this.me = data.me || null;
    this.teams = data.teams || [];
    this.players = data.players || [];
    this.matches = data.matches || [];
    this.events = data.events || [];
    this.regulations = data.regulations || [];
    this.nanikiruQuestions = data.nanikiruQuestions || [];
    this.nanikiruVotes = data.nanikiruVotes || [];
    this.leaderInvites = data.leaderInvites || [];
    this.settings = { ...this.settings, ...(data.settings || {}) };
    this.adminSettings = data.adminSettings || null;
  },

  /* ==================== 参照ヘルパー ==================== */
  getTeam(teamId) {
    return this.teams.find(t => t.teamId === teamId) || null;
  },

  getPlayer(playerId) {
    return this.players.find(p => p.playerId === playerId) || null;
  },

  getMyTeam() {
    return this.me ? this.getTeam(this.me.teamId) : null;
  },

  isLeaderOf(teamId) {
    if (!this.me) return false;
    return this.me.isAdmin || (this.me.teamRole === 'leader' && this.me.teamId === teamId);
  },

  getSiteBaseUrl() {
    const base = this.settings.siteBaseUrl || (location.origin + location.pathname);
    return base.replace(/index\.html$/, '').replace(/\/?$/, '/');
  },

  buildDirectAccessUrl(userToken) {
    const token = userToken || NL.api.getUserToken();
    return `${this.getSiteBaseUrl()}?u=${encodeURIComponent(token)}`;
  },

  buildTeamInviteUrl(team) {
    if (!team || !team.inviteToken) return '';
    return `${this.getSiteBaseUrl()}?join=${encodeURIComponent(team.teamId)}&token=${encodeURIComponent(team.inviteToken)}`;
  },

  buildLeaderInviteUrl(token) {
    return `${this.getSiteBaseUrl()}?mode=register_leader&token=${encodeURIComponent(token)}`;
  },

  /* ==================== リーグ・個人集計 ==================== */
  computeStats(mode = 'league') {
    const filtered = this.matches.filter(m => m.mode === mode);
    const teamMap = {};
    this.teams.forEach(t => {
      teamMap[t.teamId] = { ...t, totalPt: 0, games: 0, history: [0] };
    });

    const playerMap = {};
    this.players.forEach(p => {
      playerMap[p.playerId] = {
        ...p,
        games: 0, totalPt: 0, rankSum: 0,
        r1: 0, r2: 0, r3: 0, r4: 0,
        maxScore: null
      };
    });

    const labels = ['開幕'];
    filtered.forEach((m, idx) => {
      labels.push(m.round || `#${idx + 1}`);
      (m.results || []).forEach(r => {
        const pt = Number(r.pt) || 0;
        const score = Number(r.score) || 0;
        const rank = Number(r.rank) || 4;

        if (teamMap[r.teamId]) {
          teamMap[r.teamId].totalPt = this.round1(teamMap[r.teamId].totalPt + pt);
          teamMap[r.teamId].games += 1;
        }
        if (playerMap[r.playerId]) {
          const pm = playerMap[r.playerId];
          pm.games += 1;
          pm.totalPt = this.round1(pm.totalPt + pt);
          pm.rankSum += rank;
          if (rank === 1) pm.r1++;
          else if (rank === 2) pm.r2++;
          else if (rank === 3) pm.r3++;
          else pm.r4++;
          if (pm.maxScore === null || score > pm.maxScore) pm.maxScore = score;
        }
      });
      Object.values(teamMap).forEach(t => t.history.push(t.totalPt));
    });

    // 運営チーム(t_admin)は試合数0なら順位表末尾へ回す（試合があれば通常集計）
    const teamsRanked = Object.values(teamMap).sort((a, b) => {
      if (a.teamId === 't_admin' && a.games === 0 && !(b.teamId === 't_admin' && b.games === 0)) return 1;
      if (b.teamId === 't_admin' && b.games === 0 && !(a.teamId === 't_admin' && a.games === 0)) return -1;
      return b.totalPt - a.totalPt;
    });

    const playersStats = Object.values(playerMap).map(p => ({
      ...p,
      avgRank: p.games ? (p.rankSum / p.games) : 0,
      top2Rate: p.games ? ((p.r1 + p.r2) / p.games * 100) : 0,
      avoid4Rate: p.games ? ((p.games - p.r4) / p.games * 100) : 0,
      maxScore: p.games ? p.maxScore : 0
    }));

    return { teamsRanked, playersStats, labels, matches: filtered };
  },

  calculateMatchPoints(entries) {
    // 25,000点持ち / 30,000点返し / ウマ10-30 / オカ+20（同点折半）
    const baseUmaOka = [50, 10, -10, -30];
    const sorted = entries.map((e, i) => ({ ...e, origIdx: i })).sort((a, b) => b.score - a.score);

    let i = 0;
    while (i < sorted.length) {
      let j = i;
      while (j + 1 < sorted.length && sorted[j + 1].score === sorted[i].score) j++;
      let sumBonus = 0;
      for (let k = i; k <= j; k++) sumBonus += baseUmaOka[k];
      const avgBonus = sumBonus / (j - i + 1);
      for (let k = i; k <= j; k++) {
        sorted[k].rank = i + 1;
        sorted[k].pt = this.round1((sorted[k].score - 30000) / 1000 + avgBonus);
      }
      i = j + 1;
    }
    return sorted;
  },

  /* ==================== 直近スケジュール自動抽出 ==================== */
  /**
   * 今日の日付に最も近いリーグ戦予定を返す（同距離なら「当日 → 直近過去 → 直近未来」を優先）
   */
  findNearestEvent(mode = 'league') {
    const list = this.events.filter(ev => !mode || ev.mode === mode);
    if (list.length === 0) return null;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    return [...list].sort((a, b) => {
      const aDayDiff = Math.floor((a.startMs - todayMs) / dayMs);
      const bDayDiff = Math.floor((b.startMs - todayMs) / dayMs);
      const absA = Math.abs(aDayDiff);
      const absB = Math.abs(bDayDiff);
      if (absA !== absB) return absA - absB;
      // 同距離なら過去・当日側を優先（対局直後の登録を想定）
      return aDayDiff - bDayDiff;
    })[0];
  },

  /* ==================== 外部麻雀牌画像レンダラ ==================== */
  tileLabelText(code) {
    const c = String(code || '');
    if (NL.config.TILE_LABELS[c]) return NL.config.TILE_LABELS[c].top;
    const isRed = c.endsWith('r');
    const clean = isRed ? c.slice(0, -1) : c;
    const m = clean.match(/^(man|pin|sho)(\d)$/);
    if (!m) return c;
    const suit = m[1] === 'man' ? 'm' : (m[1] === 'pin' ? 'p' : 's');
    return (isRed ? '赤' : '') + m[2] + suit;
  },

  renderTileImg(code) {
    const c = String(code || '');
    const base = (this.settings.tileBaseUrl || './assets/tiles/').replace(/\/?$/, '/');
    const ext = this.settings.tileExt || '.png';
    const src = `${base}${encodeURIComponent(c)}${ext}`;
    const alt = this.tileLabelText(c);
    return `
      <span class="tile-wrap" data-tile="${this.esc(c)}">
        <img src="${this.esc(src)}" alt="${this.esc(alt)}" loading="lazy"
          onerror="NL.state.handleTileImgError(this, '${this.esc(c)}')" />
      </span>
    `;
  },

  /**
   * 2段階フォールバック:
   * 1) 赤5画像(man5r.png等)が未配置なら通常5画像(man5.png)＋赤枠バッジを試行
   * 2) それも無ければCSSテキスト牌へ置換（画像崩れゼロ）
   */
  handleTileImgError(imgEl, code) {
    const wrap = imgEl.parentElement;
    if (!wrap) return;
    if (code.endsWith('r') && !imgEl.dataset.triedBase) {
      imgEl.dataset.triedBase = '1';
      const base = (this.settings.tileBaseUrl || './assets/tiles/').replace(/\/?$/, '/');
      const ext = this.settings.tileExt || '.png';
      wrap.classList.add('tile-red-fallback');
      imgEl.src = `${base}${encodeURIComponent(code.slice(0, -1))}${ext}`;
      return;
    }

    // テキスト牌フォールバック描画
    wrap.classList.remove('tile-red-fallback');
    let html = '';
    if (NL.config.TILE_LABELS[code]) {
      const t = NL.config.TILE_LABELS[code];
      html = `<span class="tile-text-fallback ${t.cls}">${t.top}</span>`;
    } else {
      const isRed = code.endsWith('r');
      const clean = isRed ? code.slice(0, -1) : code;
      const m = clean.match(/^(man|pin|sho)(\d)$/);
      if (m) {
        const suitChar = m[1] === 'man' ? '萬' : (m[1] === 'pin' ? '筒' : '索');
        const cls = isRed ? 'tile-red' : `tile-${m[1]}`;
        html = `<span class="tile-text-fallback ${cls}"><span>${m[2]}</span><span class="text-[9px]">${suitChar}</span></span>`;
      } else {
        html = `<span class="tile-text-fallback text-slate-800">${this.esc(code)}</span>`;
      }
    }
    wrap.innerHTML = html;
  },

  /* ==================== QRコード描画＆汎用関数 ==================== */
  renderQr(containerEl, url, size = 180) {
    if (!containerEl || !url || typeof QRCode === 'undefined') return;
    containerEl.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'qr-box';
    containerEl.appendChild(box);
    new QRCode(box, {
      text: url,
      width: size,
      height: size,
      colorDark: '#0f172a',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
  },

  round1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  },

  formatPt(n) {
    const v = this.round1(n);
    return (v > 0 ? '+' : '') + v.toFixed(1) + 'pt';
  },

  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }
};
