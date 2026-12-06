// Questionnaire « Modus x Course de l'Escalade » : toutes les questions du Google Forms,
// avec les règles qui décident, à chaque réponse, de ce qui est posé, déduit ou non concerné.

export const BASTIONS_ID = 'lieu:bastions';

// Couleurs inspirées des réseaux (train CFF/SNCF, TPG, CGN…) ; les modes sans réseau ont une teinte distincte.
export const MODES = [
  { id: 'train',   v: 'Train',                  label: 'Train',        icon: '🚆', color: '#EB0000' },
  { id: 'bus',     v: 'Bus / tram',             label: 'Bus / tram',   icon: '🚋', color: '#F18700' },
  { id: 'metro',   v: 'Métro',                  label: 'Métro',        icon: '🚇', color: '#1A3E8C' },
  { id: 'voiture', v: 'Voiture',                label: 'Voiture',      icon: '🚗', color: '#3A3A3C' },
  { id: 'pied',    v: 'À pied',                 label: 'À pied',       icon: '🚶', color: '#8E8E93' },
  { id: 'velo',    v: 'Vélo',                   label: 'Vélo',         icon: '🚲', color: '#3BA935' },
  { id: 'bateau',  v: 'Bateau',                 label: 'Bateau',       icon: '⛴️', color: '#0090D1' },
  { id: 'moto',    v: 'Moto / scooter',         label: 'Moto',         icon: '🛵', color: '#8E44AD' },
  { id: 'taxi',    v: 'Taxi / Uber',            label: 'Taxi / Uber',  icon: '🚕', color: '#E0B000' },
  { id: 'covoit',  v: 'Service de covoiturage', label: 'Covoiturage',  icon: '👥', color: '#00A99D' },
  { id: 'trott',   v: 'Trottinette',            label: 'Trottinette',  icon: '🛴', color: '#E5007E' },
  { id: 'autre',   v: 'Autre',                  label: 'Autre',        icon: '•••', color: '#6E6E73' },
];
export const modeById = id => MODES.find(m => m.id === id);
export const MAX_LEGS = 4;
const CAR_MODES = ['voiture', 'moto'];

const o = (v, label = v, sub) => ({ v, label, sub });

export const QUESTIONS = [
  { id: 'residence', section: 'Profil', type: 'place', required: true,
    title: 'Lieu de résidence', hint: 'Ville ou code postal — hors Ville de Genève (1200 à 1209)' },
  { id: 'age', section: 'Profil', type: 'single', required: true, title: "Tranche d'âge",
    options: [o('Moins de 18 ans'), o('18–24 ans'), o('25–39 ans'), o('40–64 ans'), o('65 ans et plus')] },
  { id: 'genre', section: 'Profil', type: 'single', required: true, title: 'Genre',
    options: [o('Homme'), o('Femme'), o('Non binaire'), o('Préfère ne pas répondre')] },
  { id: 'role', section: 'Profil', type: 'single', required: true, title: 'Êtes-vous :',
    options: [o('Spectateur'), o('Coureur'), o('Bénévole'), o('Autres')] },
  { id: 'abonnement', section: 'Profil', type: 'single', required: true, other: true,
    title: 'Possédez-vous un abonnement de transport public ?',
    options: [
      o('Non'),
      o('Oui - Abonnement de transport public local ou régional (TPG, Unireso, LemanPass, TL, MBC…)', 'Local ou régional', 'TPG, Unireso, LemanPass, TL, MBC…'),
      o('Oui - Abonnement général CFF', 'AG CFF'),
      o('Oui - Abonnement demi-tarif CFF', 'Demi-tarif CFF'),
      o('Oui - Vélo Station', 'Vélo Station'),
      o('Oui - Abonnement P+R', 'P+R'),
    ] },
  { id: 'depart', section: 'Trajet aller', type: 'single', required: true, other: true,
    title: 'Lieu de départ principal avant de venir à la course ?',
    options: [o('Domicile'), o('Travail'), o('Hébergement temporaire (hôtel, camping...)', 'Hébergement temporaire', 'Hôtel, camping…'), o('Chez des proches')] },
  { id: 'duree', section: 'Trajet aller', type: 'single', required: true,
    title: 'Durée du trajet aller porte-à-porte ?',
    options: [o('Moins de 15 min'), o('15–30 min'), o('30–60 min'), o('1–2 h'), o('Plus de 2 h')] },
  { id: 'aller', section: 'Trajet aller', type: 'trip', dir: 'aller', required: true,
    title: 'Trajet aller', hint: "Jusqu'au dernier arrêt avant les Bastions" },
  { id: 'retourIdentique', section: 'Trajet retour', type: 'single', required: true,
    title: 'Le trajet retour est-il identique à l’aller ?',
    options: [o('Oui', 'Oui, identique'), o('Non, il est différent')] },
  { id: 'retour', section: 'Trajet retour', type: 'trip', dir: 'retour',
    title: 'Trajet retour', hint: 'Prérempli avec l’aller inversé — corrigez ce qui change',
    when: a => a.retourIdentique === 'Non, il est différent',
    naReason: 'Identique à l’aller' },
  { id: 'voiturePourquoi', section: 'Voiture, moto, scooter', type: 'multi', other: true,
    title: 'Pourquoi avez-vous utilisé ce mode de transport ?',
    options: [o('Plus rapide'), o('Plus économique'), o('Praticité (transport et stockage de matériel)', 'Praticité — matériel'),
      o('Praticité (transport de personnes)', 'Praticité — personnes'), o('Flexibilité des horaires'), o('Habitude'),
      o('Convivialité'), o('Sentiment de sécurité')],
    when: a => usesCar(a), naReason: 'Ni voiture ni moto dans les trajets' },
  { id: 'voitureNb', section: 'Voiture, moto, scooter', type: 'single',
    title: 'Combien étiez-vous au total dans le véhicule ?',
    options: [o('1'), o('2'), o('3'), o('4'), o('5 ou plus')],
    when: a => usesCar(a), naReason: 'Ni voiture ni moto dans les trajets' },
  { id: 'voitureSouhait', section: 'Voiture, moto, scooter', type: 'single',
    title: 'Auriez-vous souhaité venir sans voiture, moto ou scooter ?',
    options: [o('Non'), o("Oui, j’ai cherché des alternatives mais je pense que c'est impossible", 'Oui, mais c’est impossible', 'J’ai cherché des alternatives'),
      o('Oui, mais je n’ai pas cherché d’alternatives', 'Oui, sans chercher d’alternatives')],
    when: a => usesCar(a), naReason: 'Ni voiture ni moto dans les trajets' },
  { id: 'connaissance', section: 'Connaissance des alternatives', type: 'grid', required: true,
    title: 'Avant de venir, saviez-vous que :',
    cols: ['Oui', 'Non'],
    rows: [
      { id: 'velo', v: 'Il y a deux grands parkings à vélos gratuits', label: 'Deux grands parkings à vélos gratuits' },
      { id: 'casiers', v: 'Des casiers sont disponibles sur place pour stocker les affaires', label: 'Casiers sur place pour les affaires', runner: true },
      { id: 'douches', v: 'Des vestiaires avec des douches sont mis à disposition à proximité', label: 'Vestiaires avec douches à proximité', runner: true },
    ] },
  { id: 'report', section: 'Potentiel de report modal', type: 'grid', required: true,
    title: 'Seriez-vous prêt à venir autrement si…',
    cols: ['Pas du tout', 'Plutôt non', 'Plutôt oui', 'Tout à fait'],
    rows: [
      { id: 'casier', v: 'Si vous aviez un casier dédié et réservé', label: '…un casier dédié et réservé', runner: true },
      { id: 'tpGratuits', v: 'Si les transports publics étaient gratuits', label: '…les transports publics étaient gratuits',
        deduce: a => a.abonnement === 'Oui - Abonnement général CFF' ? { value: 'Non concerné', reason: 'A l’AG' } : null },
      { id: 'tpBondes', v: 'Si les transports publics étaient moins bondés', label: '…les TP étaient moins bondés' },
      { id: 'navettes', v: 'Si des navettes étaient mises à disposition', label: '…des navettes étaient proposées' },
      { id: 'veloLibre', v: 'Si l’utilisation des vélos en libre-service était garantie', label: '…les vélos en libre-service étaient garantis' },
      { id: 'veloParking', v: 'Si les parkings des vélos étaient sécurisés', label: '…les parkings vélos étaient sécurisés' },
      { id: 'prGratuits', v: 'Si des parkings P+R étaient gratuits', label: '…les P+R étaient gratuits' },
      { id: 'pistes', v: 'Si les pistes cyclables et chemins piétons étaient mieux aménagés et sécurisés', label: '…pistes cyclables et chemins piétons étaient mieux aménagés' },
    ] },
  { id: 'remarque', section: 'Remarque', type: 'text',
    title: 'Une information ou une remarque sur la mobilité pour venir à la course ?' },
];
export const qById = id => QUESTIONS.find(q => q.id === id);

// ───────── Trajets ─────────
const legDone = l => l && l.mode && l.to;
export function tripLegs(a, dir) {
  if (dir === 'retour' && a.retourIdentique === 'Oui') return reverseLegs(a.aller || []);
  return a[dir] || [];
}
export function reverseLegs(legs) {
  return legs.filter(l => l.mode || l.to).slice().reverse()
    .map(l => ({ from: l.to || null, to: l.from || null, mode: l.mode || null }));
}
export function usesCar(a) {
  const aller = a.aller || [];
  // Sécurité : si le trajet aller n'est pas renseigné, on pose les questions plutôt que de les masquer.
  if (!aller.some(l => l.mode)) return true;
  return [...aller, ...tripLegs(a, 'retour')].some(l => CAR_MODES.includes(l.mode));
}

// ───────── États des questions ─────────
export function applies(q, a) { return !q.when || q.when(a); }

export function gridRows(q, a) {
  let rows = q.rows.slice();
  if (a.role === 'Coureur') rows.sort((x, y) => (y.runner ? 1 : 0) - (x.runner ? 1 : 0));
  return rows.map(r => {
    const explicit = a[q.id]?.[r.id];
    const ded = r.deduce ? r.deduce(a) : null;
    return { ...r, value: explicit ?? (ded ? ded.value : undefined), deduced: explicit == null && !!ded, reason: ded?.reason };
  });
}

export function isAnswered(q, a) {
  const v = a[q.id];
  switch (q.type) {
    case 'single': case 'place': return v != null && v !== '' && !(typeof v === 'object' && v.other === '' );
    case 'multi': return Array.isArray(v) && v.length > 0;
    case 'text': return typeof v === 'string' && v.trim() !== '';
    case 'trip': return (v || []).some(l => l.mode);
    case 'grid': return gridRows(q, a).every(r => r.value != null);
  }
  return false;
}
// Une grille partiellement remplie compte comme « en cours ».
export function isPartial(q, a) {
  return q.type === 'grid' && !isAnswered(q, a) && gridRows(q, a).some(r => r.value != null && !r.deduced);
}

/** 'na' | 'answered' | 'skipped' | 'pending' */
export function stateOf(q, a, visited) {
  if (!applies(q, a)) return 'na';
  if (isAnswered(q, a)) return 'answered';
  return visited.includes(q.id) ? 'skipped' : 'pending';
}

export function missing(a, visited) {
  const req = [], opt = [], na = [];
  for (const q of QUESTIONS) {
    const s = stateOf(q, a, visited);
    if (s === 'na') na.push(q);
    else if (s !== 'answered') (q.required ? req : opt).push(q);
  }
  return { req, opt, na };
}

export function optLabel(q, v) {
  if (v == null) return '';
  if (typeof v === 'object' && 'other' in v) return v.other || 'Autre';
  const opt = q.options?.find(x => x.v === v);
  return opt ? opt.label : String(v);
}
export function rawValue(v) {
  if (v == null) return '';
  if (typeof v === 'object' && 'other' in v) return v.other;
  return String(v);
}

export function summary(q, a) {
  const v = a[q.id];
  switch (q.type) {
    case 'single': return optLabel(q, v);
    case 'place': return v?.name || '';
    case 'multi': return (v || []).map(x => optLabel(q, x)).join(', ');
    case 'text': return v || '';
    case 'trip': return tripLegs(a, q.dir).filter(l => l.mode).map(l => `${modeById(l.mode)?.icon || ''} ${l.to?.name || '?'}`).join('  →  ');
    case 'grid': {
      const rows = gridRows(q, a); const n = rows.filter(r => r.value != null).length;
      return n ? `${n}/${rows.length} lignes` : '';
    }
  }
  return '';
}

// Préremplissage : le départ de l'étape 1 reprend la commune de résidence si l'on part du domicile.
export function prefill(a) {
  const aller = a.aller || [];
  const first = aller[0];
  const home = a.depart === 'Domicile' && a.residence ? { ...a.residence, auto: true } : null;
  if (!first) {
    if (home) a.aller = [{ from: home, to: null, mode: null }];
  } else if (!first.from || first.from.auto) {
    first.from = home;
  }
  if (a.retourIdentique === 'Non, il est différent' && !(a.retour || []).some(l => l.mode || l.to)) {
    const rev = reverseLegs(aller);
    if (rev.length) a.retour = rev;
  }
  return a;
}
