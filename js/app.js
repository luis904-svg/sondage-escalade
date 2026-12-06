import { QUESTIONS, MODES, MAX_LEGS, BASTIONS_ID, modeById, qById, applies, stateOf, isAnswered, isPartial, missing,
  gridRows, summary, optLabel, prefill, tripLegs } from './questions.js';
import { search, pick, placeById, TYPE_LABEL, loadFullPlaces } from './places.js';
import { db, uid } from './store.js';
import { haptic, attachGestures, slideIn, pop, springBack } from './gestures.js';
import { qrSvg } from './qr.js';
import { downloadCsv } from './export.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const hhmm = t => new Date(t).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' });
const isToday = t => t && new Date(t).toDateString() === new Date().toDateString();
const go = h => { if (location.hash === h) route(); else location.hash = h; };
let timer = null;
// Centre un élément dans son conteneur défilant horizontal, sans faire défiler la page.
function centerIn(box, el) {
  if (!box || !el) return;
  const b = box.getBoundingClientRect(), e = el.getBoundingClientRect();
  box.scrollLeft += (e.left + e.width / 2) - (b.left + b.width / 2);
}

// ════════════════════ Routeur ════════════════════
function route() {
  clearInterval(timer);
  const [r, p] = location.hash.slice(2).split('/');
  if (r === 'login') return doLogin(p);
  if (r === 'admin') return renderAdmin(p);
  const me = db.me();
  if (!me) return renderWelcome();
  if (r === 'survey') return openSurvey(me, p);
  if (r === 'stats') return renderStats(me);
  return renderHome(me);
}
addEventListener('hashchange', route);

function doLogin(token) {
  const s = db.login(token);
  if (s) { haptic('success'); location.replace('#/'); }
  else { app.innerHTML = page(`<div class="empty"><div class="empty-ico">⚠️</div><h1>Lien invalide</h1><p>Ce lien de connexion n’existe pas ou a été désactivé. Demandez un nouveau QR code à l’organisateur.</p></div>`); }
}

const page = (inner, cls = '') => `<div class="screen ${cls}">${inner}</div>`;

function renderWelcome() {
  app.innerHTML = page(`
    <div class="empty">
      <div class="logo">E</div>
      <h1>Sondage mobilité</h1>
      <p>Course de l’Escalade. Scannez le QR code personnel fourni par l’organisateur pour vous connecter.</p>
      <a class="link" href="#/admin">Espace organisateur</a>
    </div>`);
}

// ════════════════════ Accueil sondeur ════════════════════
function myStats(me) {
  const mine = db.surveys().filter(s => s.surveyorId === me.id && s.submittedAt);
  const today = mine.filter(s => isToday(s.submittedAt));
  const avg = arr => arr.length ? arr.reduce((t, s) => t + (s.durationMs || 0), 0) / arr.length : 0;
  return { mine, today, avgToday: avg(today), avgAll: avg(mine) };
}

function renderHome(me) {
  const st = myStats(me);
  const draft = db.draft(me.id);
  const list = st.mine.slice().sort((a, b) => b.submittedAt - a.submittedAt).slice(0, 40);
  app.innerHTML = page(`
    <header class="large">
      <div class="eyebrow">Course de l’Escalade · Mobilité</div>
      <h1>Bonjour ${esc(me.name.split(' ')[0])}</h1>
    </header>
    ${draft ? `<button class="hero hero-alt" data-act="resume">
        <span class="hero-ico">↺</span><span><b>Reprendre le questionnaire</b><small>Commencé à ${hhmm(draft.startedAt)}</small></span></button>` : ''}
    <button class="hero" data-act="new"><span class="hero-ico">＋</span><span><b>Nouveau questionnaire</b><small>Le chrono démarre tout de suite</small></span></button>
    <div class="tiles">
      <div class="tile"><b>${st.today.length}</b><span>aujourd’hui</span></div>
      <div class="tile"><b>${st.today.length ? mmss(st.avgToday) : '–'}</b><span>durée moy.</span></div>
      <div class="tile"><b>${st.mine.length}</b><span>au total</span></div>
    </div>
    <h2 class="group-title">Mes questionnaires</h2>
    ${list.length ? `<div class="list">${list.map(s => surveyCard(s)).join('')}</div>`
      : `<p class="muted pad">Vos questionnaires envoyés apparaîtront ici. Touchez-en un pour le corriger.</p>`}
    ${tabbar('home')}
  `, 'with-tabs');
  app.onclick = e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'new') {
      if (draft && !confirm('Un questionnaire est en cours. L’abandonner et en commencer un nouveau ?')) return;
      haptic(); go('#/survey/new');
    }
    if (act === 'resume') { haptic(); go('#/survey/draft'); }
    if (act === 'open') { haptic(); go('#/survey/' + a.dataset.id); }
  };
}

function surveyCard(s) {
  const a = s.answers || {};
  const legs = tripLegs(a, 'aller');
  const edited = s.updatedAt && s.updatedAt - s.submittedAt > 1000;
  return `<button class="card row-card" data-act="open" data-id="${s.id}">
    <div class="rc-main">
      <div class="rc-top"><b>${esc(a.residence?.name || 'Résidence ?')}</b><span class="muted">${isToday(s.submittedAt) ? hhmm(s.submittedAt) : new Date(s.submittedAt).toLocaleDateString('fr-CH')}${edited ? ' · modifié' : ''}</span></div>
      ${legs.length ? miniTimeline(legs) : '<span class="muted small">Trajet non renseigné</span>'}
    </div><span class="chev">›</span></button>`;
}

function tabbar(cur) {
  return `<nav class="tabbar">
    <a href="#/" class="${cur === 'home' ? 'on' : ''}"><span>◉</span>Accueil</a>
    <a href="#/stats" class="${cur === 'stats' ? 'on' : ''}"><span>▥</span>Statistiques</a>
  </nav>`;
}

// ════════════════════ Statistiques sondeur ════════════════════
function renderStats(me) {
  const st = myStats(me);
  const hours = Array(24).fill(0); st.today.forEach(s => hours[new Date(s.submittedAt).getHours()]++);
  const used = hours.map((n, h) => ({ n, h })).filter((x, i) => x.n || (i >= 8 && i <= 20));
  const max = Math.max(1, ...hours);
  const fastest = st.mine.length ? Math.min(...st.mine.map(s => s.durationMs || Infinity)) : 0;
  const full = st.mine.filter(s => !(s.skipped || []).length).length;
  const byDay = {}; st.mine.forEach(s => { const d = new Date(s.submittedAt).toLocaleDateString('fr-CH'); byDay[d] = (byDay[d] || 0) + 1; });
  const perHourNow = (() => {
    if (st.today.length < 2) return '–';
    const t = st.today.map(s => s.submittedAt).sort(); const h = (t.at(-1) - t[0]) / 3.6e6;
    return h > 0.1 ? (st.today.length / h).toFixed(1) : '–';
  })();
  app.innerHTML = page(`
    <header class="large"><div class="eyebrow">${esc(me.name)}</div><h1>Statistiques</h1></header>
    <div class="tiles tiles-2">
      <div class="tile"><b>${st.today.length}</b><span>aujourd’hui</span></div>
      <div class="tile"><b>${st.mine.length}</b><span>au total</span></div>
      <div class="tile"><b>${st.today.length ? mmss(st.avgToday) : '–'}</b><span>durée moyenne du jour</span></div>
      <div class="tile"><b>${perHourNow}</b><span>questionnaires / heure</span></div>
      <div class="tile"><b>${fastest && isFinite(fastest) ? mmss(fastest) : '–'}</b><span>le plus rapide</span></div>
      <div class="tile"><b>${st.mine.length ? Math.round(full / st.mine.length * 100) + ' %' : '–'}</b><span>complets à 100 %</span></div>
    </div>
    <h2 class="group-title">Rythme aujourd’hui</h2>
    <div class="card chart">
      ${used.map(x => `<div class="bar-col"><div class="bar" style="height:${x.n / max * 100}%"><em>${x.n || ''}</em></div><span>${x.h}h</span></div>`).join('')}
    </div>
    <h2 class="group-title">Par jour</h2>
    <div class="list">${Object.entries(byDay).reverse().map(([d, n]) => `<div class="card kv"><span>${d}</span><b>${n}</b></div>`).join('') || '<p class="muted pad">Pas encore de données.</p>'}</div>
    <button class="btn-text danger" data-act="logout">Se déconnecter de cet appareil</button>
    ${tabbar('stats')}
  `, 'with-tabs');
  app.onclick = e => {
    if (e.target.closest('[data-act="logout"]') && confirm('Se déconnecter ? Il faudra rescanner votre QR code.')) { db.logout(); go('#/'); }
  };
}

// ════════════════════ Questionnaire ════════════════════
let S = null; // état du questionnaire ouvert

function openSurvey(me, p) {
  let sv, review = false, editing = false;
  if (p === 'new') {
    sv = { id: uid(), surveyorId: me.id, startedAt: Date.now(), answers: {}, visited: [] };
    db.saveDraft(me.id, sv);
    history.replaceState(null, '', '#/survey/draft');
  } else if (p === 'draft') {
    sv = db.draft(me.id);
    if (!sv) return go('#/');
  } else {
    const s = db.survey(p); if (!s) return go('#/');
    sv = clone(s); review = true; editing = true;
  }
  S = { me, sv, editing, dirty: false, idx: 0, view: review ? 'review' : 'q', back: false,
        trip: { edit: null, showModes: false, fromMode: false, q: '' }, ui: { other: null, override: new Set() } };
  if (!review) {
    // reprendre à la première question non vue
    const first = QUESTIONS.findIndex(q => applies(q, sv.answers) && !sv.visited.includes(q.id));
    S.idx = first < 0 ? 0 : first;
  }
  renderSurvey();
  timer = setInterval(() => { const t = document.querySelector('.timer'); if (t && !S.editing) t.textContent = mmss(Date.now() - S.sv.startedAt); }, 1000);
}

const A = () => S.sv.answers;
const curQ = () => QUESTIONS[S.idx];

function save() {
  prefill(A());
  if (S.editing) S.dirty = true; else db.saveDraft(S.me.id, S.sv);
}
function setAnswer(qid, v) { A()[qid] = v; save(); }
function markVisited(q) { if (q && !S.sv.visited.includes(q.id)) S.sv.visited.push(q.id); }

function nextIndex(from, dir) {
  for (let i = from + dir; i >= 0 && i < QUESTIONS.length; i += dir) if (applies(QUESTIONS[i], A())) return i;
  return -1;
}
function next() {
  markVisited(curQ()); save();
  if (S.back) {
    // Une correction peut rendre de nouvelles questions pertinentes (retour, voiture…) : on les pose d'abord.
    const j = QUESTIONS.findIndex((x, k) => k > S.idx && applies(x, A()) && !S.sv.visited.includes(x.id));
    if (j > 0) { S.idx = j; resetQ(); return renderSurvey('next'); }
    S.back = false; return showReview('next');
  }
  const i = nextIndex(S.idx, 1);
  if (i < 0) return showReview('next');
  S.idx = i; resetQ(); renderSurvey('next');
}
function prev() {
  if (S.view === 'review') { const i = nextIndex(QUESTIONS.length, -1); S.idx = i; S.view = 'q'; resetQ(); return renderSurvey('prev'); }
  const i = nextIndex(S.idx, -1); if (i < 0) return springBack(document.querySelector('.sv-page'));
  markVisited(curQ()); S.idx = i; resetQ(); renderSurvey('prev');
}
function goToQ(qid, fromReview) {
  S.idx = QUESTIONS.findIndex(q => q.id === qid); S.view = 'q'; S.back = !!fromReview; resetQ(); renderSurvey('next');
}
function showReview(dir) { S.view = 'review'; renderSurvey(dir); }
function resetQ() { S.trip = { edit: null, showModes: false, fromMode: false, q: '' }; S.ui.other = null; }

function autoAdvance() { setTimeout(() => { if (S && S.view === 'q') next(); }, 240); }

function renderSurvey(dir) {
  const a = A();
  const isReview = S.view === 'review';
  const q = curQ();
  const dots = QUESTIONS.map((x, i) => {
    const st = stateOf(x, a, S.sv.visited);
    const partial = isPartial(x, a);
    return `<button class="dot ${st} ${partial ? 'partial' : ''} ${x.required ? 'req' : ''} ${!isReview && i === S.idx ? 'cur' : ''}" data-goto="${x.id}" aria-label="${esc(x.title)}"></button>`;
  }).join('');
  const bodyHtml = isReview ? reviewBody() : questionBody(q);
  const foot = isReview ? reviewFoot() : questionFoot(q);
  app.innerHTML = `
    <div class="sv">
      <header class="sv-top">
        <button class="icon-btn" data-act="close" aria-label="Fermer">✕</button>
        <div class="dots" data-nogesture>${dots}</div>
        <span class="timer">${S.editing ? '✎' : mmss(Date.now() - S.sv.startedAt)}</span>
      </header>
      <main class="sv-page">${bodyHtml}</main>
      <footer class="sv-bottom">${foot}</footer>
    </div>`;
  const pg = app.querySelector('.sv-page');
  slideIn(pg, dir);
  centerIn(app.querySelector('.dots'), app.querySelector('.dot.cur'));
  bindSurvey(pg);
  if (!isReview && q.type === 'trip') afterTripRender();
  if (!isReview && q.type === 'place') { const inp = pg.querySelector('.search input'); if (inp && !a[q.id]) setTimeout(() => inp.focus({ preventScroll: true }), 350); }
}

// ───────── Corps des questions ─────────
function qHeader(q, extra = '') {
  return `<div class="q-head">
    <div class="q-section">${esc(q.section)}${q.required ? '<span class="req-mark">obligatoire</span>' : ''}</div>
    <h1 class="q-title">${esc(q.title)}</h1>${q.hint ? `<p class="q-hint">${esc(q.hint)}</p>` : ''}${extra}</div>`;
}

function questionBody(q) {
  const a = A(); const v = a[q.id];
  switch (q.type) {
    case 'single': {
      const otherOn = q.other && v && typeof v === 'object';
      return qHeader(q) + `<div class="choices" data-scrub>
        ${q.options.map((o, i) => `<button class="choice ${v === o.v ? 'on' : ''}" data-i="${i}" data-v="${esc(o.v)}" data-label="${esc(o.label)}">
          <span class="c-txt">${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span><span class="check">✓</span></button>`).join('')}
        ${q.other ? `<button class="choice ${otherOn ? 'on' : ''}" data-i="${q.options.length}" data-other="1" data-label="Autre…"><span class="c-txt">Autre…</span><span class="check">✓</span></button>` : ''}
      </div>
      ${otherOn || S.ui.other === q.id ? `<div class="other-box"><input class="field" data-other-input placeholder="Préciser…" value="${esc(otherOn ? v.other : '')}" enterkeyhint="next"></div>` : ''}
      <p class="gesture-tip">Touchez, ou appuyez et glissez jusqu’à la bonne réponse puis relâchez.</p>`;
    }
    case 'multi': {
      const arr = Array.isArray(v) ? v : [];
      const oth = arr.find(x => typeof x === 'object');
      return qHeader(q, '<p class="q-hint">Plusieurs réponses possibles</p>') + `<div class="choices multi">
        ${q.options.map(o => `<button class="choice ${arr.includes(o.v) ? 'on' : ''}" data-multi="${esc(o.v)}"><span class="c-txt">${esc(o.label)}</span><span class="check">✓</span></button>`).join('')}
        ${q.other ? `<button class="choice ${oth ? 'on' : ''}" data-multi-other="1"><span class="c-txt">Autre…</span><span class="check">✓</span></button>` : ''}
      </div>${oth ? `<div class="other-box"><input class="field" data-multi-other-input placeholder="Préciser…" value="${esc(oth.other)}"></div>` : ''}`;
    }
    case 'place': {
      return qHeader(q) + `
        ${v ? `<div class="picked"><span class="pk-ico">📍</span><b>${esc(v.name)}</b><span class="muted small">${TYPE_LABEL[v.type] || ''} · ${v.country}</span></div>` : ''}
        <div class="search"><input class="field" type="search" placeholder="Tapez 2–3 lettres ou un code postal" autocomplete="off" autocapitalize="words" enterkeyhint="search" data-psearch></div>
        <div class="sugg" data-sugg>${suggestions('', { kind: 'commune' })}</div>`;
    }
    case 'text':
      return qHeader(q) + `<textarea class="field area" data-text placeholder="Facultatif">${esc(v || '')}</textarea>`;
    case 'grid': {
      const rows = gridRows(q, a);
      const two = q.cols.length === 2;
      return qHeader(q, `<p class="q-hint">${two ? 'Un toucher par ligne' : 'Glissez le long de la ligne, relâchez sur la réponse'}</p>`) +
        `<div class="grid ${two ? 'two' : 'four'}">${rows.map(r => {
          const key = q.id + '.' + r.id;
          if (r.deduced && !S.ui.override.has(key)) {
            return `<div class="g-row deduced"><div class="g-label">${esc(r.label)}</div>
              <button class="g-ded" data-override="${key}"><span>Non concerné · ${esc(r.reason)}</span><em>Modifier</em></button></div>`;
          }
          return `<div class="g-row ${r.value != null ? 'done' : ''}" data-row="${r.id}"><div class="g-label">${esc(r.label)}</div>
            <div class="seg" data-hscrub data-grid="${q.id}" data-rowid="${r.id}" style="--n:${q.cols.length}">
              ${q.cols.map((c, i) => `<button class="seg-b ${r.value === c ? 'on' : ''} lv${two ? (i ? 'n' : 'y') : i}" data-i="${i}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
            </div></div>`;
        }).join('')}</div>`;
    }
    case 'trip': return tripBody(q);
  }
  return '';
}

function questionFoot(q) {
  const ans = isAnswered(q, A());
  const isFirst = nextIndex(S.idx, -1) < 0;
  const back = `<button class="btn-round" data-act="prev" ${isFirst ? 'disabled' : ''} aria-label="Précédent">‹</button>`;
  if (q.type === 'trip') {
    const legs = A()[q.dir] || [];
    const any = legs.some(l => l.mode);
    return back + `<button class="btn-primary ${any ? '' : 'ghost'}" data-act="next">${any ? 'Fin du trajet' : 'Passer'}</button>`;
  }
  const morePending = S.back && QUESTIONS.some((x, k) => k > S.idx && applies(x, A()) && !S.sv.visited.includes(x.id));
  const label = S.back && !morePending ? 'Retour au résumé' : ans ? 'Suivant' : 'Passer';
  return back + `<button class="btn-primary ${ans ? '' : 'ghost'} ${ans && (q.type === 'grid') ? 'ready' : ''}" data-act="next">${label}</button>`;
}

// ───────── Lieux ─────────
function suggestions(qtext, { mode, kind, dir, exclude } = {}) {
  const freq = db.freq(S.me.id);
  let list = search(qtext, { mode, kind, freq, limit: 9 }).filter(p => p.id !== exclude);
  const a = A();
  // Retour : le domicile en premier.
  if (dir === 'retour' && !qtext && a.residence) list = [a.residence, ...list.filter(p => p.id !== a.residence.id)].slice(0, 8);
  let html = list.map(p => `<button class="sg" data-place="${esc(p.id)}" data-name="${esc(p.name)}" data-type="${p.type}" data-country="${p.country}">
      <span class="sg-ico t-${p.type}">${{ gare: '🚉', arret: '🚏', pr: 'P', parking: 'P', commune: '🏘', lieu: '📍' }[p.type] || '•'}</span>
      <span class="sg-txt"><b>${esc(p.name)}</b><small>${TYPE_LABEL[p.type] || ''}${p.country === 'FR' ? ' · France' : ''}${freq[p.id] ? ' · fréquent' : ''}</small></span></button>`).join('');
  if (qtext.trim().length >= 2) html += `<button class="sg free" data-free="${esc(qtext.trim())}"><span class="sg-ico">＋</span><span class="sg-txt"><b>Utiliser « ${esc(qtext.trim())} »</b><small>Lieu non répertorié</small></span></button>`;
  if (!qtext && !list.length) html = '<p class="muted small pad">Tapez les premières lettres…</p>';
  return html;
}
function placeFromBtn(b) {
  if (b.dataset.free) return { id: 'libre:' + b.dataset.free.toLowerCase(), name: b.dataset.free, type: 'lieu', country: '' };
  return { id: b.dataset.place, name: b.dataset.name, type: b.dataset.type, country: b.dataset.country };
}

// ───────── Trajet ─────────
function tripCtx(q) {
  const a = A(); const legs = a[q.dir] || (a[q.dir] = []);
  const last = legs.at(-1);
  const lastOpen = last && !(last.mode && last.to);
  const cur = S.trip.edit ?? (lastOpen ? legs.length - 1 : legs.length);
  return { a, legs, cur, full: cur >= MAX_LEGS };
}
function defaultFrom(q, legs, i) {
  if (i > 0) return legs[i - 1]?.to || null;
  if (q.dir === 'retour') return pick(placeById(BASTIONS_ID));
  return null;
}
function ensureLeg(q) {
  const { legs, cur } = tripCtx(q);
  if (!legs[cur]) legs[cur] = { from: defaultFrom(q, legs, cur), to: null, mode: null };
  return legs[cur];
}

function tripBody(q) {
  const { legs, cur, full } = tripCtx(q);
  const leg = legs[cur];
  const fromName = S.trip.fromMode ? null : (leg?.from || defaultFrom(q, legs, cur))?.name;
  const editing = S.trip.edit != null;
  const showModes = !leg?.mode || S.trip.showModes;
  const m = leg?.mode ? modeById(leg.mode) : null;
  let body = qHeader(q);
  body += `<div class="tl-wrap">${timeline(legs, { cur: full ? -1 : cur, startLabel: q.dir === 'aller' ? 'Départ ?' : 'Bastions' })}</div>`;
  if (full && !editing) {
    body += `<div class="card done-card"><b>4 étapes saisies</b><p class="muted small">Touchez une étape de la frise pour la corriger.</p></div>`;
    return body;
  }
  if (S.trip.fromMode) {
    body += `<div class="leg-head"><b>Point de départ</b><button class="btn-text" data-act="cancel-from">Annuler</button></div>`;
  } else {
    body += `<div class="leg-head"><span class="leg-n">Étape ${cur + 1}</span>
      <span class="leg-from">depuis <button class="from-btn" data-act="from">${esc(fromName || 'choisir le départ')}</button></span>
      ${editing ? `<button class="btn-text danger" data-act="del-leg">Supprimer</button><button class="btn-text" data-act="done-leg">OK</button>` : ''}</div>`;
    if (showModes) {
      body += `<div class="modes" data-nogesture>${MODES.map(x => `<button class="mode ${leg?.mode === x.id ? 'on' : ''}" data-mode="${x.id}" style="--c:${x.color}">
          <span class="m-ico">${x.icon}</span><span class="m-lbl">${esc(x.label)}</span></button>`).join('')}</div>`;
    } else {
      body += `<button class="mode-chip" data-act="show-modes" style="--c:${m.color}"><span class="m-ico">${m.icon}</span><b>${esc(m.label)}</b><span class="muted">changer</span></button>`;
    }
    if (leg?.mode === 'autre') body += `<div class="other-box"><input class="field" data-mode-other placeholder="Quel moyen de transport ?" value="${esc(leg.other || '')}"></div>`;
  }
  const target = S.trip.fromMode ? 'Départ' : 'Arrivée';
  const hasTo = !S.trip.fromMode && leg?.to;
  body += `<div class="search">
      ${hasTo ? `<div class="picked small-pk"><span class="pk-ico">📍</span><b>${esc(leg.to.name)}</b><span class="muted small">${leg.mode ? '' : '→ choisissez le moyen'}</span></div>` : ''}
      <input class="field" type="search" placeholder="${target} : ville, gare, arrêt, code postal" autocomplete="off" enterkeyhint="search" data-tsearch value="${esc(S.trip.q)}">
    </div>
    <div class="sugg" data-sugg>${suggestions(S.trip.q, { mode: S.trip.fromMode ? null : leg?.mode, dir: q.dir, exclude: S.trip.fromMode ? null : (leg?.from || defaultFrom(q, legs, cur))?.id })}</div>`;
  return body;
}

function afterTripRender() {
  const pg = app.querySelector('.sv-page');
  centerIn(pg.querySelector('.tl-wrap'), pg.querySelector('.tl-seg.cur'));
}

function commitLegIfComplete(q, leg) {
  if (!(leg.mode && leg.to)) return false;
  const { legs } = tripCtx(q);
  const i = legs.indexOf(leg);
  if (legs[i + 1]) legs[i + 1].from = leg.to; // la flèche suit : l'arrivée devient le départ suivant
  const wasEdit = S.trip.edit != null;
  S.trip = { edit: null, showModes: false, fromMode: false, q: '' };
  save(); haptic();
  const ended = (q.dir === 'aller' && ['lieu:bastions', 'arret:place-de-neuve'].includes(leg.to.id))
             || (q.dir === 'retour' && A().residence && leg.to.id === A().residence.id);
  if (!wasEdit && (ended || legs.filter(l => l.mode && l.to).length >= MAX_LEGS)) {
    renderSurvey(); setTimeout(() => { if (S?.view === 'q' && curQ() === q) next(); }, 420);
    return true;
  }
  renderSurvey();
  return true;
}

// ───────── Timeline (frise) ─────────
function timeline(legs, { cur = -1, startLabel = 'Départ' } = {}) {
  const shown = legs.slice();
  if (cur >= shown.length && cur < MAX_LEGS) shown.push({ from: legs.at(-1)?.to || null, to: null, mode: null, ghost: true });
  const n = Math.max(1, shown.length);
  const nodes = [shown[0]?.from, ...shown.map(l => l.to)];
  const segs = shown.map((l, i) => {
    const m = l.mode && modeById(l.mode);
    return `<button class="tl-seg ${m ? '' : 'pending'} ${i === cur ? 'cur' : ''}" data-leg="${i}" style="left:${i / n * 100}%;width:${100 / n}%;--c:${m ? m.color : 'var(--sep-strong)'}">
      <span class="tl-bar"></span><span class="ico">${m ? m.icon : (i === cur ? '…' : '?')}</span></button>`;
  }).join('');
  const nd = nodes.map((p, k) => `<button class="tl-node ${p ? '' : 'tbd'} ${k === 0 ? 'first' : ''} ${k === nodes.length - 1 && shown.at(-1)?.ghost ? 'ghost' : ''}" ${k === 0 ? 'data-act="from"' : `data-leg="${k - 1}"`} style="left:${k / n * 100}%">
      <i class="d"></i><span class="nm">${esc(p?.name || (k === 0 ? startLabel : '?'))}</span></button>`).join('');
  return `<div class="tl"><div class="tl-inner">${segs}${nd}</div></div>`;
}
function miniTimeline(legs) {
  const L = legs.filter(l => l.mode);
  return `<div class="mini-tl">${L.map(l => { const m = modeById(l.mode); return `<span class="mt-seg" style="--c:${m.color}"><i>${m.icon}</i></span>`; }).join('<span class="mt-dot"></span>')}
    <span class="mt-end">${esc(L.at(-1)?.to?.name || '')}</span></div>`;
}

// ───────── Résumé / vérification avant envoi ─────────
function reviewBody() {
  const a = A(); const { req, opt } = missing(a, S.sv.visited);
  const groups = {};
  QUESTIONS.forEach(q => (groups[q.section] ||= []).push(q));
  const row = q => {
    const na = !applies(q, a);
    const ans = isAnswered(q, a);
    const val = na ? `<span class="na">Non concerné · ${esc(q.naReason || 'déduit')}</span>` : ans || isPartial(q, a) ? esc(summary(q, a)) : '<span class="miss">—</span>';
    return `<button class="rv-row ${!na && !ans && q.required ? 'bad' : ''}" data-goto-r="${q.id}">
      <span class="rv-q">${esc(q.title)}</span><span class="rv-a">${val}</span><span class="chev">›</span></button>`;
  };
  return `<div class="q-head"><div class="q-section">${S.editing ? 'Questionnaire envoyé' : 'Dernière étape'}</div><h1 class="q-title">${S.editing ? 'Corriger' : 'Vérification'}</h1></div>
    ${req.length ? `<div class="card alert"><b>${req.length} réponse${req.length > 1 ? 's' : ''} obligatoire${req.length > 1 ? 's' : ''} manquante${req.length > 1 ? 's' : ''}</b>
      ${req.map(q => `<button class="miss-row" data-goto-r="${q.id}">${esc(q.title)}<span class="chev">›</span></button>`).join('')}</div>` : ''}
    ${opt.length ? `<div class="card soft"><b>Non remplies (facultatives)</b>
      ${opt.map(q => `<button class="miss-row" data-goto-r="${q.id}">${esc(q.title)}<span class="chev">›</span></button>`).join('')}</div>` : ''}
    ${Object.entries(groups).map(([sec, qs]) => `<h2 class="group-title">${esc(sec)}</h2><div class="card rv">${qs.map(row).join('')}</div>`).join('')}
    ${S.editing ? `<button class="btn-text danger" data-act="delete">Supprimer ce questionnaire</button>` : ''}`;
}
function reviewFoot() {
  const { req } = missing(A(), S.sv.visited);
  const back = S.editing ? `<button class="btn-round" data-act="close" aria-label="Fermer">‹</button>` : `<button class="btn-round" data-act="prev" aria-label="Précédent">‹</button>`;
  const label = S.editing ? 'Enregistrer les modifications' : 'Envoyer';
  return back + `<button class="btn-primary send ${req.length ? 'blocked' : ''}" data-act="send">${req.length ? `Il manque ${req.length} réponse${req.length > 1 ? 's' : ''}` : label}</button>`;
}

function send() {
  const { req, opt } = missing(A(), S.sv.visited);
  if (req.length) { haptic('warn'); const b = app.querySelector('.send'); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); goToQ(req[0].id, true); return; }
  const sv = S.sv; const now = Date.now();
  sv.skipped = opt.map(q => q.id);
  if (S.editing) { sv.updatedAt = now; sv.editCount = (sv.editCount || 0) + 1; }
  else { sv.submittedAt = now; sv.updatedAt = now; sv.durationMs = now - sv.startedAt; }
  // lieux fréquents du sondeur
  const a = sv.answers; const ids = [];
  ['aller', 'retour'].forEach(d => (a[d] || []).forEach(l => ids.push(l.to?.id, l.from?.id)));
  if (!S.editing) db.bumpFreq(S.me.id, ids.filter(id => id && !id.startsWith('libre:')));
  db.saveSurvey(sv);
  if (!S.editing) db.clearDraft(S.me.id);
  haptic('success');
  const n = myStats(S.me).today.length;
  const wasEdit = S.editing;
  S = null; clearInterval(timer);
  app.innerHTML = page(`<div class="sent">
      <div class="sent-check"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
      <h1>${wasEdit ? 'Modifications enregistrées' : 'Envoyé'}</h1>
      <p class="muted">${wasEdit ? '' : `Questionnaire n°${n} aujourd’hui · ${mmss(sv.durationMs)}`}</p>
      <button class="hero" data-act="new"><span class="hero-ico">＋</span><span><b>Questionnaire suivant</b><small>Démarre immédiatement</small></span></button>
      <button class="btn-text" data-act="home">Accueil</button></div>`);
  app.onclick = e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'new') { haptic(); go('#/survey/new'); } if (act === 'home') go('#/');
  };
}

// ───────── Événements du questionnaire ─────────
function bindSurvey(pg) {
  const root = app.querySelector('.sv');
  attachGestures(pg, {
    page: pg,
    onSwipe: d => { haptic('tick'); d === 'next' ? (S.view === 'review' ? springBack(pg) : next()) : prev(); },
    canSwipe: () => ({ prev: S.view === 'review' ? !S.editing : nextIndex(S.idx, -1) >= 0, next: S.view !== 'review' }),
  });

  // Choix uniques et grilles : « pick » vient du geste appuyer-glisser-relâcher (ou d'un simple toucher).
  pg.addEventListener('pick', e => {
    const b = e.target; const q = curQ();
    const seg = b.closest('[data-grid]');
    if (seg) {
      const qid = seg.dataset.grid, rid = seg.dataset.rowid;
      const cur = { ...(A()[qid] || {}) }; cur[rid] = b.dataset.v; setAnswer(qid, cur);
      haptic(); seg.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); pop(b);
      seg.closest('.g-row').classList.add('done');
      refreshDotsAndFoot();
      // ligne suivante non remplie : on la rapproche du pouce
      const nextRow = [...pg.querySelectorAll('.g-row:not(.done):not(.deduced)')][0];
      nextRow?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (q.type !== 'single') return;
    haptic();
    pg.querySelectorAll('.choice').forEach(x => x.classList.toggle('on', x === b)); pop(b);
    if (b.dataset.other) {
      S.ui.other = q.id; const prevV = A()[q.id];
      setAnswer(q.id, { other: typeof prevV === 'object' && prevV ? prevV.other : '' });
      renderSurvey(); app.querySelector('[data-other-input]')?.focus();
      return;
    }
    setAnswer(q.id, b.dataset.v);
    refreshDotsAndFoot();
    autoAdvance();
  });

  root.addEventListener('input', e => {
    const t = e.target; const q = curQ();
    if (t.matches('[data-other-input]')) { setAnswer(q.id, { other: t.value }); refreshDotsAndFoot(); }
    if (t.matches('[data-multi-other-input]')) {
      const arr = (A()[q.id] || []).filter(x => typeof x !== 'object'); arr.push({ other: t.value }); setAnswer(q.id, arr);
    }
    if (t.matches('[data-text]')) { setAnswer(q.id, t.value); refreshDotsAndFoot(); }
    if (t.matches('[data-psearch]')) pg.querySelector('[data-sugg]').innerHTML = suggestions(t.value, { kind: 'commune' });
    if (t.matches('[data-tsearch]')) {
      S.trip.q = t.value; const { legs, cur } = tripCtx(q);
      pg.querySelector('[data-sugg]').innerHTML = suggestions(t.value, { mode: S.trip.fromMode ? null : legs[cur]?.mode, dir: q.dir, exclude: S.trip.fromMode ? null : (legs[cur]?.from || defaultFrom(q, legs, cur))?.id });
    }
    if (t.matches('[data-mode-other]')) { const leg = ensureLeg(q); leg.other = t.value; save(); }
  });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.matches('[data-other-input]')) { e.preventDefault(); next(); }
    if (e.target.matches('[data-psearch], [data-tsearch]')) { e.preventDefault(); pg.querySelector('.sg')?.click(); }
  });

  root.onclick = e => {
    const q = curQ();
    const t = e.target;
    const dot = t.closest('[data-goto]');
    if (dot) { const x = qById(dot.dataset.goto); if (!applies(x, A())) { haptic('tick'); toast(`Non concernée : ${x.naReason || 'déduite'}`); return; } haptic('tick'); if (S.view === 'q') markVisited(curQ()); return goToQ(dot.dataset.goto, S.view === 'review' || S.back); }
    const gr = t.closest('[data-goto-r]'); if (gr) { haptic('tick'); return goToQ(gr.dataset.gotoR, true); }
    const act = t.closest('[data-act]')?.dataset.act;
    if (act === 'close') {
      if (S.editing && S.dirty && !confirm('Abandonner les modifications ?')) return;
      return go('#/');
    }
    if (act === 'next') { haptic('tick'); if (q?.type === 'trip') cleanTrip(q); return next(); }
    if (act === 'prev') { haptic('tick'); return prev(); }
    if (act === 'send') return send();
    if (act === 'delete') { if (confirm('Supprimer définitivement ce questionnaire ?')) { db.deleteSurvey(S.sv.id); haptic('warn'); go('#/'); } return; }

    // multi
    const mb = t.closest('[data-multi]');
    if (mb) {
      const arr = [...(A()[q.id] || [])]; const v = mb.dataset.multi; const i = arr.indexOf(v);
      i >= 0 ? arr.splice(i, 1) : arr.push(v); setAnswer(q.id, arr); haptic(); mb.classList.toggle('on'); pop(mb); refreshDotsAndFoot(); return;
    }
    if (t.closest('[data-multi-other]')) {
      let arr = [...(A()[q.id] || [])]; const has = arr.some(x => typeof x === 'object');
      arr = has ? arr.filter(x => typeof x !== 'object') : [...arr, { other: '' }];
      setAnswer(q.id, arr); haptic(); renderSurvey(); app.querySelector('[data-multi-other-input]')?.focus(); return;
    }
    // grille : ligne déduite à corriger quand même
    const ov = t.closest('[data-override]'); if (ov) { S.ui.override.add(ov.dataset.override); haptic(); renderSurvey(); return; }

    // lieu de résidence
    const sg = t.closest('.sg');
    if (sg && q.type === 'place') { setAnswer(q.id, placeFromBtn(sg)); haptic(); pop(sg); refreshDotsAndFoot(); return autoAdvance(); }

    if (q?.type === 'trip') return tripClick(q, t, sg);
  };
}

function cleanTrip(q) {
  const legs = A()[q.dir]; if (!legs) return;
  // retire les étapes vides en fin de trajet (on garde un départ seul s'il a été saisi)
  while (legs.length && !legs.at(-1).mode && !legs.at(-1).to && !(legs.length === 1 && legs[0].from)) legs.pop();
  save();
}

function tripClick(q, t, sg) {
  const { legs, cur } = tripCtx(q);
  const modeBtn = t.closest('[data-mode]');
  if (modeBtn) {
    const leg = ensureLeg(q); leg.mode = modeBtn.dataset.mode; S.trip.showModes = false; save(); haptic(); pop(modeBtn);
    if (commitLegIfComplete(q, leg)) return;
    renderSurvey();
    if (leg.mode !== 'autre') app.querySelector('[data-tsearch]')?.focus({ preventScroll: true });
    return;
  }
  if (sg) {
    const p = placeFromBtn(sg);
    if (S.trip.fromMode) {
      if (!legs.length) legs.push({ from: p, to: null, mode: null }); else legs[0].from = p;
      S.trip.fromMode = false; S.trip.q = ''; save(); haptic(); return renderSurvey();
    }
    const leg = ensureLeg(q); leg.to = p; S.trip.q = ''; save(); haptic(); pop(sg);
    if (commitLegIfComplete(q, leg)) return;
    return renderSurvey();
  }
  const act = t.closest('[data-act]')?.dataset.act;
  if (act === 'from') { S.trip.fromMode = true; S.trip.edit = null; S.trip.q = ''; haptic('tick'); renderSurvey(); app.querySelector('[data-tsearch]')?.focus(); return; }
  if (act === 'cancel-from') { S.trip.fromMode = false; return renderSurvey(); }
  if (act === 'show-modes') { S.trip.showModes = true; haptic('tick'); return renderSurvey(); }
  if (act === 'done-leg') { S.trip.edit = null; haptic('tick'); return renderSurvey(); }
  if (act === 'del-leg') {
    const i = S.trip.edit; const removed = legs.splice(i, 1)[0];
    if (legs[i]) legs[i].from = i > 0 ? legs[i - 1].to : removed.from;
    S.trip.edit = null; save(); haptic('warn'); return renderSurvey();
  }
  const segB = t.closest('[data-leg]');
  if (segB) {
    const i = +segB.dataset.leg;
    if (i >= legs.length || (i === cur && S.trip.edit == null)) return;
    S.trip.edit = i; S.trip.showModes = true; S.trip.q = ''; haptic('tick'); renderSurvey();
  }
}

function refreshDotsAndFoot() {
  const a = A();
  app.querySelectorAll('.dot').forEach(d => {
    const x = qById(d.dataset.goto); const st = stateOf(x, a, S.sv.visited);
    d.classList.remove('na', 'answered', 'skipped', 'pending', 'partial'); d.classList.add(st);
    if (isPartial(x, a)) d.classList.add('partial');
  });
  if (S.view === 'q') app.querySelector('.sv-bottom').innerHTML = questionFoot(curQ());
}

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t);
  setTimeout(() => t.classList.add('out'), 1600); setTimeout(() => t.remove(), 2000);
}

// ════════════════════ Admin ════════════════════
function renderAdmin(tab = 'sondeurs') {
  const pin = db.adminPin();
  if (sessionStorage.getItem('sx.adminOk') !== '1') {
    app.innerHTML = page(`<div class="empty">
      <div class="logo">⚙︎</div><h1>Espace organisateur</h1>
      <p>${pin ? 'Entrez votre code administrateur.' : 'Choisissez un code administrateur (4 chiffres minimum) pour protéger cet espace.'}</p>
      <input class="field pin" type="password" inputmode="numeric" autocomplete="off" placeholder="Code" data-pin>
      <button class="btn-primary" data-act="pin">${pin ? 'Entrer' : 'Créer le code'}</button>
      <a class="link" href="#/">Retour</a></div>`);
    const inp = app.querySelector('[data-pin]'); inp.focus();
    const ok = () => {
      const v = inp.value.trim();
      if (!pin) { if (v.length < 4) return toast('4 chiffres minimum'); db.setAdminPin(v); }
      else if (v !== pin) { haptic('warn'); inp.value = ''; return toast('Code incorrect'); }
      sessionStorage.setItem('sx.adminOk', '1'); haptic('success'); route();
    };
    app.onclick = e => { if (e.target.closest('[data-act="pin"]')) ok(); };
    inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
    return;
  }
  const sv = db.surveys().filter(s => s.submittedAt); const people = db.surveyors();
  const count = id => sv.filter(s => s.surveyorId === id).length;
  const todayN = sv.filter(s => isToday(s.submittedAt)).length;
  const avg = sv.length ? sv.reduce((t, s) => t + (s.durationMs || 0), 0) / sv.length : 0;
  const tabs = `<div class="segmented"><a href="#/admin/sondeurs" class="${tab === 'sondeurs' ? 'on' : ''}">Sondeurs</a><a href="#/admin/reponses" class="${tab === 'reponses' ? 'on' : ''}">Réponses</a></div>`;
  let body = '';
  if (tab === 'sondeurs') {
    body = `<div class="card add-row"><input class="field" placeholder="Nouveau sondeur" data-newname><button class="btn-primary small" data-act="add">Ajouter</button></div>
      <div class="list">${people.map(p => `<div class="card person ${p.active ? '' : 'off'}">
        <div class="ps-main"><b>${esc(p.name)}</b><small class="muted">${count(p.id)} questionnaire${count(p.id) > 1 ? 's' : ''}${p.active ? '' : ' · désactivé'}</small></div>
        <button class="btn-pill" data-act="qr" data-id="${p.id}">QR code</button>
        <button class="btn-pill ghost" data-act="toggle" data-id="${p.id}">${p.active ? 'Désactiver' : 'Activer'}</button></div>`).join('')}</div>`;
  } else {
    const rows = sv.slice().sort((a, b) => b.submittedAt - a.submittedAt);
    body = `<div class="tiles"><div class="tile"><b>${sv.length}</b><span>au total</span></div><div class="tile"><b>${todayN}</b><span>aujourd’hui</span></div><div class="tile"><b>${sv.length ? mmss(avg) : '–'}</b><span>durée moy.</span></div></div>
      <button class="hero" data-act="export"><span class="hero-ico">⤓</span><span><b>Exporter pour Excel</b><small>CSV · une colonne par étape de trajet</small></span></button>
      <h2 class="group-title">Par sondeur</h2>
      <div class="card">${people.filter(p => count(p.id)).sort((a, b) => count(b.id) - count(a.id)).map(p => `<div class="kv"><span>${esc(p.name)}</span><b>${count(p.id)}</b></div>`).join('') || '<p class="muted pad">Aucune réponse pour l’instant.</p>'}</div>
      <h2 class="group-title">Dernières réponses</h2>
      <div class="list">${rows.slice(0, 60).map(s => `<div class="card resp"><div class="rc-top"><b>${esc(s.answers?.residence?.name || '—')}</b><span class="muted">${esc(people.find(p => p.id === s.surveyorId)?.name || '')} · ${new Date(s.submittedAt).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' })}</span></div>${miniTimeline(tripLegs(s.answers || {}, 'aller'))}</div>`).join('')}</div>`;
  }
  app.innerHTML = page(`<header class="large"><div class="eyebrow">Organisateur</div><h1>Sondage Escalade</h1></header>
    <p class="note">Mode local : les réponses de cet appareil uniquement. Elles seront centralisées une fois la base de données branchée.</p>
    ${tabs}${body}<button class="btn-text" data-act="lock">Verrouiller l’espace organisateur</button>`);
  app.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'add') { const i = app.querySelector('[data-newname]'); const n = i.value.trim(); if (!n) return i.focus(); const p = db.addSurveyor(n); haptic('success'); route(); showQr(p); }
    if (act === 'toggle') { const p = db.surveyor(b.dataset.id); db.updateSurveyor(p.id, { active: !p.active }); haptic(); route(); }
    if (act === 'qr') showQr(db.surveyor(b.dataset.id));
    if (act === 'export') { downloadCsv(sv, people); haptic('success'); }
    if (act === 'lock') { sessionStorage.removeItem('sx.adminOk'); go('#/'); }
  };
  const ni = app.querySelector('[data-newname]'); if (ni) ni.onkeydown = e => { if (e.key === 'Enter') app.querySelector('[data-act="add"]').click(); };
}

function showQr(p) {
  const link = `${location.origin}${location.pathname}#/login/${p.token}`;
  const sh = document.createElement('div');
  sh.className = 'sheet-bg';
  sh.innerHTML = `<div class="sheet"><div class="grab"></div>
    <h2>${esc(p.name)}</h2><p class="muted small">À scanner une seule fois avec l’appareil photo du téléphone du sondeur.</p>
    <div class="qr">${qrSvg(link, { px: 7 })}</div>
    <input class="field mono" readonly value="${esc(link)}">
    <div class="sheet-actions"><button class="btn-primary" data-s="copy">Copier le lien</button>
    <button class="btn-pill ghost" data-s="regen">Nouveau lien</button><button class="btn-text" data-s="close">Fermer</button></div></div>`;
  document.body.append(sh);
  sh.onclick = async e => {
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (e.target === sh || s === 'close') return sh.remove();
    if (s === 'copy') { try { await navigator.clipboard.writeText(link); toast('Lien copié'); } catch { sh.querySelector('input').select(); } }
    if (s === 'regen' && confirm('Créer un nouveau lien ? L’ancien QR code ne fonctionnera plus.')) {
      db.updateSurveyor(p.id, { token: uid(10) }); sh.remove(); showQr(db.surveyor(p.id));
    }
  };
}

// ════════════════════ Démarrage ════════════════════
loadFullPlaces();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
route();
