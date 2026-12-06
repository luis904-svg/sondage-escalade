// Base de lieux. Ce jeu de départ couvre la région genevoise et les grands axes CH/FR ;
// il sera remplacé par l'export complet des données officielles (opentransportdata.swiss,
// transport.data.gouv.fr) au même format : [id, nom, type, pays, npa?, alias?].
// Types : gare, arret, pr (P+R), parking, commune, lieu.

const RAW = [
  // Lieu de la course
  ['lieu:bastions', 'Place de Neuve – Parc des Bastions', 'lieu', 'CH', '1204', 'escalade course'],
  ['arret:place-de-neuve', 'Place de Neuve', 'arret', 'CH', '1204'],
  // Gares et P+R listés dans le Google Forms
  ['gare:gva-aeroport', 'Genève-Aéroport', 'gare', 'CH', '1215', 'aeroport cointrin gva'],
  ['gare:cornavin', 'Genève-Cornavin', 'gare', 'CH', '1201', 'gare centrale'],
  ['gare:eaux-vives', 'Genève-Eaux-Vives', 'gare', 'CH', '1207'],
  ['gare:bachet', 'Lancy-Bachet', 'gare', 'CH', '1212'],
  ['gare:pont-rouge', 'Lancy-Pont-Rouge', 'gare', 'CH', '1212'],
  ['gare:chene-bourg', 'Chêne-Bourg', 'gare', 'CH', '1225'],
  ['gare:champel', 'Genève-Champel', 'gare', 'CH', '1206'],
  ['gare:secheron', 'Genève-Sécheron', 'gare', 'CH', '1202'],
  ['arret:bel-air', 'Bel-Air', 'arret', 'CH', '1204', 'tram'],
  ['arret:plainpalais', 'Plainpalais', 'arret', 'CH', '1205', 'tram parking'],
  ['parking:plainpalais', 'Parking de Plainpalais', 'parking', 'CH', '1205'],
  ['pr:bernex', 'P+R Bernex', 'pr', 'CH', '1233'],
  ['pr:geneve-plage', 'P+R Genève-Plage', 'pr', 'CH', '1207'],
  ['pr:sous-moulin', 'P+R Sous-Moulin', 'pr', 'CH', '1226'],
  ['pr:bachet', 'P+R Bachet', 'pr', 'CH', '1212'],
  ['pr:etoile', 'P+R Étoile', 'pr', 'CH', '1227'],
  ['pr:moillesulaz', 'P+R Moillesulaz', 'pr', 'CH', '1226'],
  ['pr:balexert', 'P+R Balexert', 'pr', 'CH', '1219'],
  ['pr:pallanterie', 'P+R Pallanterie', 'pr', 'CH', '1252'],
  ['pr:voie-centrale', 'P+R Voie-Centrale', 'pr', 'CH', '1217'],
  ['pr:frontenex', 'P+R Frontenex', 'pr', 'CH', '1208'],
  ['parking:uni-dufour', 'Parking Uni-Dufour', 'parking', 'CH', '1204'],
  ['parking:saint-antoine', 'Parking Saint-Antoine', 'parking', 'CH', '1204'],
  ['parking:mont-blanc', 'Parking du Mont-Blanc', 'parking', 'CH', '1201'],
  ['parking:cornavin', 'Parking de Cornavin', 'parking', 'CH', '1201'],
  // Arrêts TPG fréquents
  ['arret:cirque', 'Cirque', 'arret', 'CH', '1204'],
  ['arret:stand', 'Stand', 'arret', 'CH', '1204'],
  ['arret:rive', 'Rive', 'arret', 'CH', '1204'],
  ['arret:molard', 'Molard', 'arret', 'CH', '1204'],
  ['arret:bourg-de-four', 'Bourg-de-Four', 'arret', 'CH', '1204'],
  ['arret:palais-eynard', 'Palais Eynard', 'arret', 'CH', '1204'],
  ['arret:musee-ariana', 'Nations', 'arret', 'CH', '1202', 'onu'],
  ['arret:jardin-botanique', 'Jardin Botanique', 'arret', 'CH', '1202'],
  ['arret:carouge-marche', 'Carouge-Marché', 'arret', 'CH', '1227'],
  ['arret:moillesulaz', 'Moillesulaz', 'arret', 'CH', '1226'],
  ['arret:palettes', 'Palettes', 'arret', 'CH', '1212'],
  ['arret:cern', 'CERN', 'arret', 'CH', '1217'],
  ['arret:meyrin-gravière', 'Meyrin-Gravière', 'arret', 'CH', '1217'],
  ['arret:onex-salle', 'Onex-Salle communale', 'arret', 'CH', '1213'],
  ['arret:bernex-p+r', 'Bernex-P+R', 'arret', 'CH', '1233'],
  ['arret:annemasse-parc', 'Annemasse-Parc Montessuit', 'arret', 'FR', '74100'],
  ['arret:gare-annemasse-tram', 'Annemasse-Gare (tram)', 'arret', 'FR', '74100'],
  ['arret:st-julien-gare', 'Saint-Julien-en-Genevois Gare (tram)', 'arret', 'FR', '74160'],
  ['arret:ferney-mairie', 'Ferney-Voltaire Mairie', 'arret', 'FR', '01210'],
  ['arret:jardin-anglais', 'Jardin Anglais (débarcadère)', 'arret', 'CH', '1204', 'mouettes bateau'],
  ['arret:paquis-mouettes', 'Pâquis (Mouettes)', 'arret', 'CH', '1201', 'bateau'],
  ['arret:molard-mouettes', 'Molard (Mouettes)', 'arret', 'CH', '1204', 'bateau'],
  // Léman Express et grandes gares
  ['gare:annemasse', 'Annemasse', 'gare', 'FR', '74100'],
  ['gare:ambilly', 'Ambilly (Gare)', 'gare', 'FR', '74100'],
  ['gare:reignier', 'Reignier', 'gare', 'FR', '74930'],
  ['gare:la-roche', 'La Roche-sur-Foron', 'gare', 'FR', '74800'],
  ['gare:bonneville', 'Bonneville', 'gare', 'FR', '74130'],
  ['gare:cluses', 'Cluses', 'gare', 'FR', '74300'],
  ['gare:st-gervais', 'Saint-Gervais-les-Bains-Le Fayet', 'gare', 'FR', '74190'],
  ['gare:thonon', 'Thonon-les-Bains', 'gare', 'FR', '74200'],
  ['gare:evian', 'Évian-les-Bains', 'gare', 'FR', '74500'],
  ['gare:annecy', 'Annecy', 'gare', 'FR', '74000'],
  ['gare:bellegarde', 'Bellegarde (Valserhône)', 'gare', 'FR', '01200'],
  ['gare:lyon-pd', 'Lyon Part-Dieu', 'gare', 'FR', '69003'],
  ['gare:paris-gdl', 'Paris Gare de Lyon', 'gare', 'FR', '75012'],
  ['gare:chambery', 'Chambéry', 'gare', 'FR', '73000'],
  ['gare:coppet', 'Coppet', 'gare', 'CH', '1296'],
  ['gare:versoix', 'Versoix', 'gare', 'CH', '1290'],
  ['gare:nyon', 'Nyon', 'gare', 'CH', '1260'],
  ['gare:gland', 'Gland', 'gare', 'CH', '1196'],
  ['gare:rolle', 'Rolle', 'gare', 'CH', '1180'],
  ['gare:morges', 'Morges', 'gare', 'CH', '1110'],
  ['gare:lausanne', 'Lausanne', 'gare', 'CH', '1003'],
  ['gare:vevey', 'Vevey', 'gare', 'CH', '1800'],
  ['gare:montreux', 'Montreux', 'gare', 'CH', '1820'],
  ['gare:yverdon', 'Yverdon-les-Bains', 'gare', 'CH', '1400'],
  ['gare:neuchatel', 'Neuchâtel', 'gare', 'CH', '2000'],
  ['gare:fribourg', 'Fribourg/Freiburg', 'gare', 'CH', '1700'],
  ['gare:bern', 'Bern', 'gare', 'CH', '3011', 'berne'],
  ['gare:zurich', 'Zürich HB', 'gare', 'CH', '8001', 'zurich'],
  ['gare:basel', 'Basel SBB', 'gare', 'CH', '4051', 'bale'],
  ['gare:sion', 'Sion', 'gare', 'CH', '1950'],
  ['gare:la-plaine', 'La Plaine', 'gare', 'CH', '1283'],
  ['gare:satigny', 'Satigny', 'gare', 'CH', '1242'],
  ['gare:meyrin', 'Meyrin', 'gare', 'CH', '1217'],
  ['gare:vernier', 'Vernier', 'gare', 'CH', '1214'],
  ['gare:zimeysa', 'Zimeysa', 'gare', 'CH', '1217'],
  ['gare:mies', 'Mies', 'gare', 'CH', '1295'],
  ['gare:genthod', 'Genthod-Bellevue', 'gare', 'CH', '1294'],
  // Communes — canton de Genève (hors Ville)
  ...[['Aire-la-Ville','1288'],['Anières','1247'],['Avully','1237'],['Avusy','1285'],['Bardonnex','1257'],['Bellevue','1293'],['Bernex','1233'],
    ['Carouge','1227'],['Cartigny','1236'],['Céligny','1298'],['Chancy','1284'],['Chêne-Bougeries','1224'],['Chêne-Bourg','1225'],['Choulex','1244'],
    ['Collex-Bossy','1239'],['Collonge-Bellerive','1245'],['Cologny','1223'],['Confignon','1232'],['Corsier','1246'],['Dardagny','1283'],['Genthod','1294'],
    ['Gy','1251'],['Hermance','1248'],['Jussy','1254'],['Laconnex','1287'],['Lancy','1212'],['Le Grand-Saconnex','1218'],['Meinier','1252'],['Meyrin','1217'],
    ['Onex','1213'],['Perly-Certoux','1258'],['Plan-les-Ouates','1228'],['Pregny-Chambésy','1292'],['Presinge','1243'],['Puplinge','1241'],['Russin','1281'],
    ['Satigny','1242'],['Soral','1286'],['Thônex','1226'],['Troinex','1256'],['Vandœuvres','1253'],['Vernier','1214'],['Versoix','1290'],['Veyrier','1255']]
    .map(([n, z]) => ['commune:ch-' + n.toLowerCase(), n, 'commune', 'CH', z]),
  // Communes — Vaud et Suisse romande
  ...[['Nyon','1260'],['Gland','1196'],['Rolle','1180'],['Morges','1110'],['Lausanne','1003'],['Coppet','1296'],['Founex','1297'],['Commugny','1291'],
    ['Mies','1295'],['Tannay','1295'],['Prangins','1197'],['Vevey','1800'],['Montreux','1820'],['Yverdon-les-Bains','1400'],['Renens','1020'],['Pully','1009'],
    ['Neuchâtel','2000'],['Fribourg','1700'],['Sion','1950'],['Bern','3011'],['Zürich','8001'],['Basel','4051']]
    .map(([n, z]) => ['commune:ch-' + n.toLowerCase(), n, 'commune', 'CH', z]),
  // Communes — France voisine
  ...[['Annemasse','74100'],['Ambilly','74100'],['Gaillard','74240'],['Ville-la-Grand','74100'],['Vétraz-Monthoux','74100'],['Saint-Julien-en-Genevois','74160'],
    ['Archamps','74160'],['Collonges-sous-Salève','74160'],['Viry','74580'],['Cruseilles','74350'],['Reignier-Ésery','74930'],['La Roche-sur-Foron','74800'],
    ['Bonneville','74130'],['Cluses','74300'],['Douvaine','74140'],['Thonon-les-Bains','74200'],['Évian-les-Bains','74500'],['Annecy','74000'],
    ['Ferney-Voltaire','01210'],['Prévessin-Moëns','01280'],['Gex','01170'],['Divonne-les-Bains','01220'],['Saint-Genis-Pouilly','01630'],['Thoiry','01710'],
    ['Valserhône (Bellegarde)','01200'],['Lyon','69001'],['Paris','75001'],['Chambéry','73000'],['Grenoble','38000']]
    .map(([n, z]) => ['commune:fr-' + n.toLowerCase(), n, 'commune', 'FR', z]),
];

export const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/œ/g, 'oe').replace(/[-'’./()+,]/g, ' ').replace(/\s+/g, ' ').trim();

let PLACES = [];
let byId = new Map();
export function loadPlaces(raw = RAW) {
  const seen = new Set();
  PLACES = raw.filter(r => !seen.has(r[0]) && seen.add(r[0])).map(([id, name, type, country, npa, alias]) => ({
    id, name, type, country, npa: npa || '', tokens: norm(name + ' ' + (alias || '')).split(' '),
  }));
  byId = new Map(PLACES.map(p => [p.id, p]));
}
loadPlaces();

// Les données officielles complètes (générées par scripts/build-places.py) remplacent le jeu de départ.
export async function loadFullPlaces() {
  try {
    const r = await fetch('data/places.json');
    if (!r.ok) return false;
    loadPlaces([...RAW, ...(await r.json())]);
    return true;
  } catch { return false; }
}

export const placeById = id => byId.get(id);
export const pick = p => p && { id: p.id, name: p.name, type: p.type, country: p.country };

// Les lieux du Google Forms, proposés d'office.
export const HUBS = ['gare:cornavin', 'gare:eaux-vives', 'gare:bachet', 'gare:pont-rouge', 'gare:gva-aeroport', 'gare:chene-bourg',
  'arret:bel-air', 'arret:plainpalais', 'pr:bernex', 'pr:geneve-plage', 'pr:sous-moulin', 'lieu:bastions'];

const TYPE_RANK = {
  train:  { gare: 3, commune: 1 },
  bus:    { arret: 3, gare: 2, pr: 1, lieu: 1 },
  metro:  { arret: 3, gare: 2 },
  bateau: { arret: 3 },
  voiture:{ pr: 3, parking: 3, commune: 2, gare: 1, lieu: 1 },
  moto:   { pr: 3, parking: 3, commune: 2, gare: 1, lieu: 1 },
  taxi:   { gare: 2, lieu: 2, commune: 2, arret: 1 },
  covoit: { pr: 2, commune: 2, parking: 2, gare: 1 },
  velo:   { lieu: 2, gare: 2, commune: 2, arret: 1 },
  trott:  { lieu: 2, arret: 2, gare: 1, commune: 1 },
  pied:   { lieu: 2, arret: 2, gare: 1 },
};

/**
 * Recherche : chaque mot tapé doit être le début d'un mot du nom (ou du code postal).
 * Classement : correspondance exacte en tête > adéquation avec le mode > lieux fréquents du sondeur.
 */
export function search(q, { mode, kind, freq = {}, limit = 8 } = {}) {
  const nq = norm(q);
  const ranks = TYPE_RANK[mode] || {};
  const pool = kind === 'commune' ? PLACES.filter(p => p.type === 'commune') : PLACES;
  if (!nq) {
    const fav = Object.entries(freq).sort((a, b) => b[1] - a[1]).map(([id]) => byId.get(id)).filter(Boolean)
      .filter(p => kind !== 'commune' || p.type === 'commune');
    const base = kind === 'commune' ? [] : HUBS.map(id => byId.get(id));
    const list = [...fav, ...base].filter((p, i, arr) => p && arr.indexOf(p) === i);
    return list.map(p => ({ p, s: (freq[p.id] || 0) * 2 + (ranks[p.type] || 0) * 3 }))
      .sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.p);
  }
  const qt = nq.split(' ');
  const res = [];
  for (const p of pool) {
    let ok = true, score = 0;
    for (const t of qt) {
      if (/^\d+$/.test(t)) { if (p.npa.startsWith(t)) { score += 4; continue; } }
      const hit = p.tokens.findIndex(w => w.startsWith(t));
      if (hit < 0) { ok = false; break; }
      score += hit === 0 ? 6 : 3;
      if (p.tokens[hit] === t) score += 2;
    }
    if (!ok) continue;
    score += (ranks[p.type] || 0) * 4 + Math.min(freq[p.id] || 0, 10) * 1.5;
    if (p.country === 'CH') score += 0.2;
    res.push({ p, s: score - p.name.length * 0.01 });
  }
  return res.sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.p);
}

export const TYPE_LABEL = { gare: 'Gare', arret: 'Arrêt', pr: 'P+R', parking: 'Parking', commune: 'Commune', lieu: 'Lieu' };
