#!/usr/bin/env node
/**
 * MIGRATION (#1598) — ce que le livre laisse à choisir sous un nom (« Région », « Guildes ») est un GROUPE de
 * spécialisations, plus une spécialisation :
 *   `skills.json`  Savoir perd `region` et `local`, Signes secrets perd `guilde` ; chacune reçoit `groupesDeSpecs` (LDB 08
 *                  l.140, LDB 09 l.502) et les membres que les livres nomment
 *   carrières, bestiaire, adaptations, Voyageur aguerri : `spec: 'region' | 'local' | 'guilde'` devient `choix: { groupe }`
 *   Sigrid Sommerfeld et la guilde de la mine désignent leur spécialisation
 *   Prospecter et les profils de voyage lisent le Savoir du lieu (`duLieu`) ; les régions des cartes disent le leur (`savoir`)
 *
 * ENTRÉES : `src/data/{skills,careerLevels,creatures,races,talents,pregens,lieux-services,activities,profils-de-voyage}.json`,
 * les projets `chroniques`, `malepierre`, `ubersreik`, `lustrie` et `jeu-de-role`.
 * REJOUABLE : Savoir ne porte plus `region` → rien.
 *
 *   node scripts/migrations/2026-12-30-1598-groupes-de-specialisations.mjs
 */
import { tableTotale } from '../../src/lib/tableTotale.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const url = (chemin) => new URL(`../../${chemin}`, import.meta.url);
const lire = (chemin) => JSON.parse(readFileSync(url(chemin), 'utf8'));
/** Un dataset se sérialise par `serializeDataset` ; un projet garde le retrait de son fichier. */
const ecrire = (chemin, donnee) => writeFileSync(url(chemin), chemin.startsWith('src/data/') ? serializeDataset(donnee)
  : `${JSON.stringify(donnee, null, readFileSync(url(chemin), 'utf8').match(/^( +)"/m)[1].length)}\n`);

const EDO = (page, ligne) => ({ book: 'ennemi-dans-l-ombre', page, note: `EDO 75 l.${ligne}` });
const MCLB = (page, ref) => ({ book: 'middenheim', page, note: `MCLB ${ref}` });
const ACE = (page, ref) => ({ book: 'altdorf-couronne-de-l-empire', page, note: `ACE ${ref}` });
const guilde = (id, label, source) => ({ id: `guilde-${id}`, label: `Guilde ${label}`, source });

const GUILDES = [
  guilde('des-alchimistes-ordinaires', 'des Alchimistes ordinaires', ACE(156, '55 l.105')),
  guilde('des-apothicaires', 'des Apothicaires', MCLB(83, '24 l.37')),
  guilde('des-bateliers', 'des Bateliers', { book: 'aventures-a-ubersreik-2', page: 101, note: 'AU2 59 l.7' }),
  guilde('des-cartographes-imperiaux', 'des Cartographes impériaux', ACE(170, '59 l.7')),
  guilde('des-charpentiers', 'des Charpentiers', EDO(125, 150)),
  guilde('des-charretiers', 'des Charretiers', EDO(123, 101)),
  guilde('des-conducteurs', 'des Conducteurs', EDO(125, 135)),
  guilde('des-debardeurs', 'des Débardeurs', EDO(124, 124)),
  guilde('des-ferronniers', 'des Ferronniers', EDO(125, 159)),
  guilde('des-ingenieurs-nains', 'des Ingénieurs nains', MCLB(103, '30 l.19')),
  guilde('des-joaillers', 'des Joaillers', EDO(135, 414)),
  guilde('des-legislateurs', 'des Législateurs', MCLB(37, '09 l.106')),
  guilde('des-macons', 'des Maçons', EDO(126, 170)),
  guilde('des-marchands', 'des Marchands', EDO(128, 248)),
  guilde('des-medecins', 'des Médecins', EDO(135, 434)),
  guilde('des-restaurateurs', 'des Restaurateurs', MCLB(61, '17 l.27')),
  guilde('des-tisserands-et-des-tailleurs', 'des Tisserands et des Tailleurs', EDO(136, 445)),
];
const REGIONS = [
  { id: 'altdorf', label: 'Altdorf', source: { book: 'livre-de-base', page: 52, note: 'LDB 08 l.140' } },
  { id: 'ubersreik', label: 'Ubersreik', source: { book: 'livre-de-base', page: 147, note: 'LDB 11 l.206' } },
  { id: 'vorbergland', label: 'Vorbergland', source: { book: 'livre-de-base', page: 147, note: 'LDB 11 l.206' } },
];
const COMPETENCES = {
  savoir: {
    retirees: ['region', 'local'],
    versees: REGIONS,
    groupe: {
      id: 'region', label: 'Région', source: { book: 'livre-de-base', page: 52, note: 'LDB 08 l.140' },
      alsoIn: [{ book: 'middenheim', page: 72, note: 'MCLB 20 l.107', quote: 'Savoir (Local)' }],
      membres: ['altdorf', 'bylorak', 'cote-des-vampires', 'drakenhof', 'drakwald', 'empire', 'le-moot', 'lustrie', 'middenheim', 'middenland',
        'montagnes-du-bord-du-monde', 'nehekhara', 'nordland', 'norsca', 'ostermark', 'ostland', 'principautes-frontalieres', 'reikland', 'skeggi',
        'stirland', 'sylvanie', 'tilee', 'ubersreik', 'voies-fluviales', 'vorbergland', 'wasteland'],
    },
  },
  'signes-secrets': {
    retirees: ['guilde'],
    versees: GUILDES,
    groupe: {
      id: 'guilde', label: 'Guilde', source: { book: 'livre-de-base', page: 130, note: 'LDB 09 l.502' },
      alsoIn: [{ book: 'livre-de-base', page: 54, note: 'LDB 08 l.252' }],
      membres: [...GUILDES.map((g) => g.id), 'mineur'],
    },
  },
};
/** Le groupe que nommait la spécialisation `spec` de l'entrée `id` ; `undefined` : une vraie spécialisation. */
const groupeDe = (id, spec) => {
  if ((id === 'savoir' || id === 'savant') && (spec === 'region' || spec === 'local')) return 'region';
  return id === 'signes-secrets' && spec === 'guilde' ? 'guilde' : undefined;
};
const choixDuGroupe = (groupe) => ({ choix: { groupe } });

/** `noeud` et sa descendance, chaque objet passé par `geste` après ses enfants. */
function parcourir(noeud, geste) {
  if (Array.isArray(noeud)) return noeud.map((n) => parcourir(n, geste));
  if (noeud === null || typeof noeud !== 'object') return noeud;
  return geste(Object.fromEntries(Object.entries(noeud).map(([k, v]) => [k, parcourir(v, geste)])));
}
/** `objet`, sa clé `cle` remplacée sur place par les entrées de `par`. */
const remplacer = (objet, cle, par) => Object.fromEntries(Object.entries(objet).flatMap(([k, v]) => (k === cle ? Object.entries(par) : [[k, v]])));

/** Une référence au groupe d'une Compétence, à son emplacement : `choix: { groupe }`, ou « 1 parmi » quand le livre le lie à une autre. */
function enChoix(o) {
  if (typeof o.id !== 'string') return o;
  const nomme = groupeDe(o.id, o.spec);
  if (nomme) return remplacer(o, 'spec', choixDuGroupe(nomme));
  if (!Array.isArray(o.choix) || !o.choix.some((s) => groupeDe(o.id, s))) return o;
  return { pick: 1, of: o.choix.map((spec) => ({ id: o.id, ...(groupeDe(o.id, spec) ? choixDuGroupe(groupeDe(o.id, spec)) : { spec }) })) };
}
/** La spécialisation que l'auteur désigne à la place du groupe. */
const enSpec = (specs) => (o) => (typeof o.id === 'string' && groupeDe(o.id, o.spec) ? { ...o, spec: specs[o.id] } : o);
/** Un Test de Savoir (Région) : la Compétence nue, que le lieu spécialise. */
const auLieu = (o) => (o.skill && groupeDe(o.skill.id, o.skill.spec) ? Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (k === 'skill' ? [['skill', { id: v.id }], ['duLieu', true]] : [[k, v]]))) : o);
const duTrajetAuLieu = (o) => (o.skill && o.duTrajet ? remplacer(o, 'duTrajet', { duLieu: true }) : o);

const skills = lire('src/data/skills.json');
if (!skills.find((s) => s.id === 'savoir')?.specs.some((s) => s.id === 'region')) {
  console.log('Rien à migrer.');
  process.exit(0);
}

ecrire('src/data/skills.json', skills.map((s) => {
  const lot = COMPETENCES[s.id];
  if (!lot) return s;
  const specs = [...s.specs.filter((x) => !lot.retirees.includes(x.id)), ...lot.versees];
  const inconnus = lot.groupe.membres.filter((m) => !specs.some((x) => x.id === m));
  if (inconnus.length) throw new Error(`${s.id} : membres sans spécialisation : ${inconnus.join(', ')}`);
  return remplacer(s, 'specs', { specs, groupesDeSpecs: [lot.groupe] });
}));

/** Deux entrées imprimées d'un même groupe à la même valeur (Région et Local) n'en font qu'une. */
const sansJumelles = (refs) => refs.filter((r, i) => refs.findIndex((x) => JSON.stringify(x) === JSON.stringify(r)) === i);
const profil = (e) => ({ ...e, ...(e.skills ? { skills: sansJumelles(e.skills) } : {}) });

for (const nom of ['careerLevels', 'races', 'talents']) {
  const chemin = `src/data/${nom}.json`;
  ecrire(chemin, parcourir(lire(chemin), enChoix));
}
ecrire('src/data/creatures.json', parcourir(lire('src/data/creatures.json'), enChoix).map(profil));
ecrire('src/data/pregens.json', parcourir(lire('src/data/pregens.json'), enSpec({ savoir: 'Wittgendorf' }))); // MSRC 72 l.381
ecrire('src/data/lieux-services.json', parcourir(lire('src/data/lieux-services.json'), enSpec({ 'signes-secrets': 'mineur' })));
ecrire('src/data/activities.json', parcourir(lire('src/data/activities.json'), auLieu));
ecrire('src/data/profils-de-voyage.json', parcourir(lire('src/data/profils-de-voyage.json'), duTrajetAuLieu));

ecrire('projets/malepierre/composition.json', parcourir(lire('projets/malepierre/composition.json'), enChoix));

/** Le Savoir de chaque région d'une carte. */
const provenance = (book, page) => ({ source: { book, page } });
const SAVOIRS_DES_REGIONS = {
  'projets/jeu-de-role/campagnes/diligence/diligence-projet.json': { reikland: ['reikland', provenance('ennemi-dans-l-ombre-compagnon', 31)] },
  'projets/jeu-de-role/campagnes/loup-et-saumure/loup-et-saumure-projet.json': { kislev: ['Kislev', { maison: 'Erengrad est un port de Kislev.' }] },
  'projets/lustrie/skeggi-projet.json': { skeggi: ['skeggi', { maison: 'La colonie de Skeggi et ses alentours.' }] },
  'projets/malepierre/malepierre-projet.json': tableTotale(['hors-les-murs-est', 'hors-les-murs-nord', 'hors-les-murs-ouest', 'hors-les-murs-sud'], () => ['ostermark', { maison: 'Mordheim est en Ostermark.' }]),
  'projets/ubersreik/ubersreik-projet.json': { ubersreik: ['ubersreik', provenance('boite-guide-d-ubersreik', 55)] },
};
for (const [chemin, savoirs] of Object.entries(SAVOIRS_DES_REGIONS)) {
  const projet = lire(chemin);
  const regions = projet.worldMap.regions.map((r) => (savoirs[r.id] ? { ...r, savoir: savoirs[r.id][0], provenanceDuSavoir: savoirs[r.id][1] } : r));
  ecrire(chemin, { ...projet, worldMap: { ...projet.worldMap, regions } });
}

/** Reconnaître Brunner : le Savoir du lieu, écrit à chacun des deux. */
const chemin = 'projets/chroniques/chroniques-projet.json';
const chroniques = lire(chemin);
const ICI = { altdorf: ['reikland', 'altdorf', 'empire'], nuln: ['empire', 'reikland'] };
const places = chroniques.worldMap.places.map((p) => (ICI[p.id] ? parcourir(p, (o) => {
  if (!o.skill || !groupeDe(o.skill.id, o.skill.spec)) return o;
  const [premier, ...autres] = ICI[p.id].map((spec) => ({ skill: { id: 'savoir', spec } }));
  return { ...o, ...premier, ou: autres };
}) : p));
ecrire(chemin, { ...chroniques, worldMap: { ...chroniques.worldMap, places } });
console.log('Les groupes de spécialisations se choisissent.');
