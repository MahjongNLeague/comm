/**
 * N-LEAGUE 状態管理・集計・個人詳細分析・牌譜URL判定・出欠管理（Phase 3 対応版）
 */
window.NL = window.NL || {};

NL.state = {
  authenticated: false,
  me: null,
  teams: [],
  players: [],
  matches: [],
  matchComments: [],
  events: [],
  regulations: [],
  nanikiruQuestions: [],
  nanikiruVotes: [],
  quizRankingTop10: [],
  leaderInvites: [],
  settings: {
    siteBaseUrl: '',
    openChatUrl: '',
    openChatPass: '',
    openChatNote: '',
    calendarSubscribeUrl: '',
    tileBaseUrl: './assets/tiles/',
    tileExt: '.png',
    hasGeminiApiKey: false,
    maxAdmins: 4,
    adminCount: 0
  },
  adminSettings: null,
  currentTab: 'home',
  charts: {},

  normalizeTags(raw) {
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) list = parsed;
        } catch (_) {
          list = trimmed.split(/[,、]/);
        }
      } else {
        list = trimmed.split(/[,、]/);
      }
    }
    const seen = {};
    const out = [];
    list.forEach(item => {
      const t = String(item || '').trim().slice(0, 24);
      if (t && !seen[t]) {
        seen[t] = true;
        out.push(t);
      }
    });
    return out.slice(0, 10);
  },

  applyBootstrap(data) {
    this.authenticated = Boolean(data.authenticated);
    if (!this.authenticated) return;

    if (data.me) {
      this.me = {
        ...data.me,
        styleTags: this.normalizeTags(data.me.styleTags)
      };
    } else {
      this.me = null;
    }

    this.teams = data.teams || [];
    this.players = (data.players || []).map(p => ({
      ...p,
      styleTags: this.normalizeTags(p.styleTags)
    }));
    this.matches = data.matches || [];
    this.matchComments = Array.isArray(data.matchComments) ? data.matchComments : [];
    this.events = (data.events || []).map(ev => ({
      ...ev,
      attendances: Array.isArray(ev.attendances) ? ev.attendances : []
    }));
    this.regulations = data.regulations || [];
    this.nanikiruQuestions = data.nanikiruQuestions || [];
    this.nanikiruVotes = data.nanikiruVotes || [];
    this.quizRankingTop10 = Array.isArray(data.quizRankingTop10) ? data.quizRankingTop10 : [];
    this.leaderInvites = data.leaderInvites || [];
    this.settings = { ...this.settings, ...(data.settings || {}) };
    this.adminSettings = data.adminSettings || null;
  },

  /* ==================== 参照・権限ヘルパー ==================== */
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

  canEditMatches() {
    if (!this.me) return false;
    return Boolean(this.me.isAdmin || this.me.teamRole === 'leader');
  },

  getMatchComments(matchId) {
    return (this.matchComments || []).filter(c => c.matchId === matchId);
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

  /* ==================== 2-4: 牌譜URL検証＆プラットフォーム判定 ==================== */
  parsePaifuInfo(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return { valid: true, empty: true, platform: '', label: '' };
    if (s.length > 500 || !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s)) {
      return { valid: false, empty: false, platform: '', label: 'http:// または https:// で始まる有効なURLを入力してください' };
    }
    try {
      const u = new URL(s);
      const host = u.hostname.toLowerCase();
      if (host.includes('mahjongsoul') || host.includes('maj-soul') || host.includes('majsoul')) {
        return { valid: true, empty: false, platform: '雀魂', label: '雀魂 牌譜リンク' };
      }
      if (host.includes('tenhou.net')) {
        return { valid: true, empty: false, platform: '天鳳', label: '天鳳 牌譜リンク' };
      }
      return { valid: true, empty: false, platform: '牌譜', label: '牌譜リンク' };
    } catch (_) {
      return { valid: false, empty: false, platform: '', label: 'URLの形式が正しくありません' };
    }
  },

  /* ==================== 日付変換・実在日付検証 ==================== */
  todayYYYYMMDD() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  toYYYYMMDD(rawDate, fallbackMs) {
    const s = String(rawDate || '').trim().replace(/\//g, '-');

    const mFull = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (mFull) {
      const y = Number(mFull[1]);
      const mo = Number(mFull[2]);
      const d = Number(mFull[3]);
      if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
      const dt = new Date(y, mo - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    const mShort = s.match(/^(\d{1,2})-(\d{1,2})$/);
    if (mShort) {
      const baseYear = (typeof fallbackMs === 'number' && Number.isFinite(fallbackMs))
        ? new Date(fallbackMs).getFullYear()
        : new Date().getFullYear();
      const mo = Number(mShort[1]);
      const d = Number(mShort[2]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
      const dt = new Date(baseYear, mo - 1, d);
      if (dt.getFullYear() !== baseYear || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
      return `${baseYear}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    if (typeof fallbackMs === 'number' && Number.isFinite(fallbackMs)) {
      const dt = new Date(fallbackMs);
      if (!Number.isNaN(dt.getTime())) {
        const y = dt.getFullYear();
        const mo = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${mo}-${d}`;
      }
    }

    return '';
  },

  /* ==================== リーグ・個人集計（2-1 詳細スタッツ対応） ==================== */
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
        maxScore: null,
        agariSum: 0, agariHandsSum: 0,
        houjuSum: 0, houjuHandsSum: 0
      };
    });

    const labels = ['開幕'];
    filtered.forEach((m, idx) => {
      labels.push(m.round || `#${idx + 1}`);
      (m.results || []).forEach(r => {
        const pt = Number(r.pt) || 0;
        const score = Number(r.score) || 0;
        const rank = Number(r.rank) || 4;
        const hands = (r.totalHands !== null && r.totalHands !== undefined && r.totalHands !== '')
          ? Number(r.totalHands) : null;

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

          if (hands && hands > 0) {
            if (r.agari !== null && r.agari !== undefined && r.agari !== '') {
              pm.agariSum += Number(r.agari) || 0;
              pm.agariHandsSum += hands;
            }
            if (r.houju !== null && r.houju !== undefined && r.houju !== '') {
              pm.houjuSum += Number(r.houju) || 0;
              pm.houjuHandsSum += hands;
            }
          }
        }
      });
      Object.values(teamMap).forEach(t => t.history.push(t.totalPt));
    });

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
      maxScore: p.games ? p.maxScore : 0,
      agariRate: p.agariHandsSum > 0 ? (p.agariSum / p.agariHandsSum * 100) : null,
      houjuRate: p.houjuHandsSum > 0 ? (p.houjuSum / p.houjuHandsSum * 100) : null
    }));

    return { teamsRanked, playersStats, labels, matches: filtered };
  },

  /* ==================== 2-2: 個人詳細分析 ==================== */
  getPlayerAnalytics(playerId, mode = 'league') {
    const { playersStats, matches } = this.computeStats(mode);
    const base = playersStats.find(p => p.playerId === playerId) || {
      playerId,
      games: 0, totalPt: 0, avgRank: 0,
      r1: 0, r2: 0, r3: 0, r4: 0,
      top2Rate: 0, avoid4Rate: 0, maxScore: 0,
      agariSum: 0, agariHandsSum: 0, agariRate: null,
      houjuSum: 0, houjuHandsSum: 0, houjuRate: null
    };

    const g = base.games || 0;
    const rankDist = {
      r1Pct: g ? (base.r1 / g * 100) : 0,
      r2Pct: g ? (base.r2 / g * 100) : 0,
      r3Pct: g ? (base.r3 / g * 100) : 0,
      r4Pct: g ? (base.r4 / g * 100) : 0
    };

    const playerHistory = [];
    const vsMap = {};
    let runningPt = 0;

    matches.forEach(m => {
      const results = Array.isArray(m.results) ? m.results : [];
      const myRes = results.find(r => r.playerId === playerId);
      if (!myRes) return;

      const myPt = Number(myRes.pt) || 0;
      const myRank = Number(myRes.rank) || 4;
      runningPt = this.round1(runningPt + myPt);

      playerHistory.push({
        matchId: m.matchId,
        date: m.date,
        round: m.round,
        rank: myRank,
        score: Number(myRes.score) || 0,
        pt: myPt,
        cumPt: runningPt
      });

      results.forEach(opp => {
        if (!opp.playerId || opp.playerId === playerId) return;
        if (!vsMap[opp.playerId]) {
          const oppObj = this.getPlayer(opp.playerId);
          vsMap[opp.playerId] = {
            opponentId: opp.playerId,
            opponentName: oppObj ? oppObj.name : '退会/不明',
            opponentTeamId: oppObj ? oppObj.teamId : opp.teamId,
            games: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            ptDiffSum: 0
          };
        }
        const rec = vsMap[opp.playerId];
        const oppRank = Number(opp.rank) || 4;
        const oppPt = Number(opp.pt) || 0;
        rec.games += 1;
        if (myRank < oppRank) rec.wins += 1;
        else if (myRank > oppRank) rec.losses += 1;
        else rec.ties += 1;
        rec.ptDiffSum = this.round1(rec.ptDiffSum + (myPt - oppPt));
      });
    });

    const recent10 = playerHistory.slice(-10);
    const headToHead = Object.values(vsMap)
      .map(v => ({
        ...v,
        winRate: v.games ? (v.wins / v.games * 100) : 0
      }))
      .sort((a, b) => b.games - a.games || b.ptDiffSum - a.ptDiffSum);

    return {
      ...base,
      rankDist,
      recent10,
      headToHead
    };
  },

  calculateMatchPoints(entries) {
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
  getSchedulableEvents(mode = 'league') {
    const all = [...this.events].sort((a, b) => a.startMs - b.startMs);
    const exact = all.filter(ev => ev.mode === mode);
    if (exact.length > 0) return exact;
    const others = all.filter(ev => ev.mode === 'other');
    return others.length > 0 ? others : all;
  },

  findNearestEvent(mode = 'league') {
    const list = this.getSchedulableEvents(mode);
    if (list.length === 0) return null;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const future = list.filter(ev => (ev.endMs || ev.startMs) >= todayMs).sort((a, b) => a.startMs - b.startMs);
    if (future.length > 0) return future[0];

    const past = [...list].sort((a, b) => b.startMs - a.startMs);
    return past[0] || null;
  },

  /* ==================== 外部麻雀牌画像レンダラ ==================== */
  tileLabelText(code) {
    const c = String(code || '');
    if (NL.config && NL.config.TILE_LABELS && NL.config.TILE_LABELS[c]) return NL.config.TILE_LABELS[c].top;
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

    wrap.classList.remove('tile-red-fallback');
    let html = '';
    if (NL.config && NL.config.TILE_LABELS && NL.config.TILE_LABELS[code]) {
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
