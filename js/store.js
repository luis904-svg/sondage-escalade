// Stockage. V1 : localStorage (fonctionne hors ligne). Même interface que la future
// synchronisation avec la base de données en ligne : seules ces fonctions changeront.

const K = { surveyors: 'sx.surveyors', session: 'sx.session', surveys: 'sx.surveys', freq: 'sx.freq', admin: 'sx.adminPin' };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export function uid(n = 12) {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const b = new Uint8Array(n); crypto.getRandomValues(b);
  return [...b].map(x => abc[x % abc.length]).join('');
}

// Aucun sondeur prédéfini : l'organisateur les crée dans son espace (les prénoms ne sont jamais dans le code).
const SEED = [];

export const db = {
  surveyors() {
    let s = read(K.surveyors, null);
    if (!s) { s = SEED.map(name => ({ id: uid(8), name, token: uid(10), active: true, createdAt: Date.now() })); write(K.surveyors, s); }
    return s;
  },
  addSurveyor(name) {
    const s = db.surveyors(); const x = { id: uid(8), name, token: uid(10), active: true, createdAt: Date.now() };
    s.push(x); write(K.surveyors, s); return x;
  },
  updateSurveyor(id, patch) {
    const s = db.surveyors().map(x => x.id === id ? { ...x, ...patch } : x); write(K.surveyors, s);
  },
  surveyor(id) { return db.surveyors().find(x => x.id === id); },

  me() { const id = read(K.session, null); const s = id && db.surveyor(id); return s && s.active ? s : null; },
  login(token) { const s = db.surveyors().find(x => x.token === token && x.active); if (s) write(K.session, s.id); return s; },
  logout() { localStorage.removeItem(K.session); },

  surveys() { return read(K.surveys, []); },
  survey(id) { return db.surveys().find(x => x.id === id); },
  saveSurvey(sv) {
    const all = db.surveys(); const i = all.findIndex(x => x.id === sv.id);
    if (i >= 0) all[i] = sv; else all.push(sv);
    write(K.surveys, all);
  },
  deleteSurvey(id) { write(K.surveys, db.surveys().filter(x => x.id !== id)); },

  draft(sid) { return read('sx.draft.' + sid, null); },
  saveDraft(sid, d) { write('sx.draft.' + sid, d); },
  clearDraft(sid) { localStorage.removeItem('sx.draft.' + sid); },

  freq(sid) { return read(K.freq + '.' + sid, {}); },
  bumpFreq(sid, ids) {
    const f = db.freq(sid); ids.forEach(id => { if (id) f[id] = (f[id] || 0) + 1; }); write(K.freq + '.' + sid, f);
  },

  adminPin() { return read(K.admin, null); },
  setAdminPin(pin) { write(K.admin, pin); },
};
