/**
 * Migration #5277 lot L2b — les tables d'événements de l'intermède 5e (CRB 046 Regional Events, CRB 047 Character
 * Events) entrent dans `src/data/tables.json` à côté du Tableau des Événements du LDB 22, et ce dernier reçoit ses
 * rangées à Test et à choix (`consequence`, grammaire `Flow` jouée par `runFlow`) et les ops que le lot L2a lui laissait.
 *
 * Chaque rangée CRB porte son `id` stable (titre de sa section au Source), sa fourchette, son `label` VO verbatim et
 * l'adresse de sa prose au livre (`descRef`), jamais recopiée. Une rangée sans effet joué par une op existante porte
 * `ops: []` ; ce qu'elle attend est dit au manifeste RAW (`src/data/raw.manifest.json`).
 *
 * Entrées : `src/data/tables.json`, `Source/` (chapitres 046 et 047 du CRB). FAIL-FAST : une adresse qui ne résout pas,
 * ou une rangée sans ops déclarées arrête tout (exit 1), sans écriture. Seul le Tableau du LDB à sa forme L2a ouvre
 * ce geste : une table retirée ou révisée depuis ne recrée ni sa donnée ni les deux tables du CRB.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { estErreur, fragmentBlocs, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { empreinteDeForme } from './lib/formeDAvant.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CIBLE = join(ROOT, 'src/data/tables.json');
const CRB = 'core-rulebook-5e';
/** Tableau après le déplacement L2a, avant ses conséquences et les deux tables du CRB (`f84f70acaa`). */
const FORME_LDB_L2A = '28681709abb97ee2dc1f98182d2c0da9ee5e4c526f0641e3eb3626acd77f9dca';

const RIEN = { kind: 'sequence', etapes: [] };
/** Une feuille d'ops portée par le héros qui tire la rangée (`PorteurDuFlow`, `makeEffectEnv`). */
const auPorteur = (...ops) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const choix = (invite, oui, non) => ({ kind: 'choix', invite, oui, ...(non ? { non } : {}) });
const test = (skill, difficulty, reussite = RIEN, echec = RIEN) => ({ kind: 'test', test: { skill, difficulty }, reussite, echec });
/** Un nœud jugé sur le porteur (`runFlow`, `ccDuTesteur`) : sa bourse, ses objets. */
const si = (condition, alors, sinon) => ({ kind: 'si', condition, alors, ...(sinon ? { sinon } : {}) });
/** Un achat offert au seul porteur qui peut le payer. */
const achat = (brass, invite, ...ops) => si({ kind: 'money', atLeast: { brass } }, choix(invite, auPorteur({ op: 'money', montant: { brass: -brass } }, ...ops)));
/** La défense d'un allié : par la Licence de la Guilde de Droit et un Test de Savoir (Loi), sinon par le groupe. */
const defenseDeLAllie = (inviteLicence, inviteGroupe) => si(
  { kind: 'hasItem', objet: { id: 'licence-guilde-de-droit' } },
  choix(inviteLicence, sequence(auPorteur({ op: 'activitesDIntermede', delta: -1 }), test({ id: 'savoir', spec: 'loi' }, 'accessible'))),
  choix(inviteGroupe, auPorteur({ op: 'activitesDuGroupe', n: 3 })),
);
const sequence = (...etapes) => ({ kind: 'sequence', etapes });

/** Compétences et Talents « martiaux » (CRB 046 l.13 ; LDB 22 l.135) : Corps à corps, Projectiles, Esquive, et les
 *  Talents dont la donnée rattache le Test à l'une d'elles (`talents.json`, `test.matches`). */
const COMPETENCES_MARTIALES = ['corps-a-corps', 'projectiles', 'esquive'];
const talentsMartiaux = () => JSON.parse(readFileSync(join(ROOT, 'src/data/talents.json'), 'utf8'))
  .filter((t) => (t.test?.matches ?? []).some((m) => COMPETENCES_MARTIALES.includes(m.skill?.id)))
  .map((t) => t.id);
const MAISON_MARTIAL = 'Compétences et Talents martiaux : Corps à corps, Projectiles, Esquive, et les Talents dont le Test porte sur l’une d’elles (talents.json, test.matches)';
const CLASSES_LEGALES = ['citadins', 'cotiers', 'courtisans', 'guerriers', 'itinerants', 'lettres', 'riverains', 'ruraux'];

/** LDB 22 : opérations, Tests et précisions portés par chaque rangée migrée. */
const LDB = () => ({
  'allie-inculpe': {
    consequence: defenseDeLAllie('Défendre l’allié (une Activité, Test de Savoir (Loi))', 'Disculper l’allié (trois Activités du groupe)'), // l.12
    maison: 'Allié inculpé : aucun allié n’est modélisé ; la rangée offre la défense (Licence de la Guilde de Droit et Test, sinon trois Activités du groupe), l’issue tient en une ligne de journal',
  },
  'encheres-esoteriques': {
    consequence: achat(2400, 'Acheter le vieux livre (10 CO)', { op: 'modificateurDActivite', activites: ['recherche-de-savoir'], mod: 20, classes: ['lettres'] }), // l.16
    maison: 'Enchères ésotériques : le +20 à Recherche de Savoir profite à l’acheteur du livre s’il est de la Classe Lettrés ; les autres avantages du livre tiennent en une ligne de journal',
  },
  'repression-du-crime': { ops: [{ op: 'revenusInterdits', classes: ['roublards'], groupe: true }, { op: 'depotsRestreints', genres: ['planque'], classes: ['roublards'], groupe: true }] }, // l.32
  'complications-monstrueuses': {
    consequence: choix('Sacrifier une Activité pour régler la menace', auPorteur({ op: 'activitesDIntermede', delta: -1 }, { op: 'activiteOfferte', activites: ['revenus'] }), auPorteur({ op: 'revenusInterdits', groupe: true })), // l.72-75
    maison: 'Complications monstrueuses : la rencontre n’est pas jouée ; sacrifier une Activité règle la menace et ouvre une Activité Revenus gratuite, l’ignorer interdit les Revenus de tout le groupe',
    ops: [],
  },
  colporteur: { consequence: achat(3, 'Payer un pichet de bière (3 sc)', { op: 'modificateurDActivite', activites: ['dernieres-nouvelles'], mod: 10 }) }, // l.99
  'mise-a-sac': { ops: [{ op: 'planquePillee', objetSousLeButin: 240 }] }, // l.107
  emeutes: { ops: [{ op: 'revenusInterdits', classes: ['courtisans'], groupe: true }, { op: 'failliteBancaire' }, { op: 'modificateurDActivite', activites: ['semer-dissension-reperage', 'semer-dissension-emeute'], mod: 10, groupe: true }] }, // l.111
  'soupconne-d-heresie': {
    consequence: test({ id: 'charme' }, 'tresDifficile'), // l.119
    maison: 'Soupçonné d’hérésie : la némésis gagnée à l’échec tient en une ligne de journal',
  },
  'consideration-inattendue': {
    ops: [{ op: 'argentParEchelon', bronze: 20, argent: 120, or: 480, aLaCloture: true }], // l.131
    maison: 'Considération inattendue : une bourse selon l’Échelon (20 sc, 10 pa, 2 CO), remise au début de la prochaine aventure ; aucune complication',
  },
  'mercenaires-particuliers': {
    ops: [
      { op: 'modificateurDActivite', activites: ['entrainement', 'learn'], pctDuTuteur: -20, competences: COMPETENCES_MARTIALES, talents: talentsMartiaux(), groupe: true },
      { op: 'modificateurDActivite', activites: ['entrainement-au-combat'], mod: 20, groupe: true },
    ], // l.135
    maison: MAISON_MARTIAL,
  },
});

/** CRB 046 : les ops de chaque rangée, pour les seuls héros dont le modèle porte la table (jamais `groupe`). */
const REGIONAUX = () => ({
  'grand-procession': { ops: [] },
  'unusual-mercenaries': { ops: [{ op: 'modificateurDActivite', activites: ['entrainement-5e', 'learn-5e'], pctDuTuteur: -20, competences: COMPETENCES_MARTIALES, talents: talentsMartiaux() }], maison: MAISON_MARTIAL }, // l.13
  'auguries-of-the-west-wind': { ops: [] },
  'teacher-teacher': { ops: [] },
  'the-doktor-is-in': { ops: [] },
  'artisan-caravan': { ops: [{ op: 'modificateurDActivite', activites: ['craft-5e'], dr: 2 }] }, // l.29
  'flowing-profit': { ops: [{ op: 'revenusDIntermede', pct: 50, classes: ['riverains'] }] }, // l.33
  'opportunity-saunters-through': { ops: [{ op: 'revenusDIntermede', pct: 50, classes: ['citadins', 'ruraux'] }] }, // l.37
  festivities: { ops: [{ op: 'revenusDIntermede', pct: 100, carrieres: ['artiste', 'artiste-5e', 'saltimbanque', 'saltimbanque-5e'] }], maison: 'Festivities : Artists and Entertainers = carrières Artiste et Saltimbanque' }, // l.41
  'marvellous-miracle-cures': { ops: [] },
  levy: { ops: [{ op: 'revenusDIntermede', pct: 50, classes: ['guerriers'] }] }, // l.49
  'travelling-players': { ops: [{ op: 'coutDActivite', activites: ['semer-dissension-5e', 'dernieres-nouvelles-5e'], delta: 1 }] }, // l.53
  'inclement-weather': { ops: [] },
  'religious-mania': { ops: [] },
  'power-vacuum': { ops: [{ op: 'coutDActivite', activites: ['semer-dissension-5e'], delta: -1 }] }, // l.65
  'new-moon': { ops: [{ op: 'revenusDIntermede', pct: 50, classes: ['roublards'] }] }, // l.69
  'false-silver': { ops: [{ op: 'revenusDIntermede', pct: -20 }, { op: 'depotsDIntermede', pct: -20 }] }, // l.73
  'tax-collector': {
    ops: [{ op: 'revenusDIntermede', pct: -50, classes: CLASSES_LEGALES }, { op: 'revenusDIntermede', pct: 100, classes: ['roublards'] }], // l.77
    maison: 'Tax Collector : legal employment = toute Classe sauf Roublards ; « others who operate outside the law » = Roublards',
  },
  'crime-crackdown': { ops: [{ op: 'revenusInterdits', classes: ['roublards'] }, { op: 'depotsRestreints', genres: ['planque'], classes: ['roublards'] }] }, // l.81
  'glorious-weather': { ops: [] },
  'local-crop-failure': { ops: [{ op: 'revenusInterdits', classes: ['ruraux'] }] }, // l.89
  'malicious-malady': { ops: [] },
  riots: { ops: [{ op: 'revenusInterdits', classes: ['courtisans'] }] }, // l.97
  'under-suspicion': { ops: [{ op: 'activitesDIntermede', delta: -1 }, { op: 'revenusInterdits', classes: ['roublards'] }] }, // l.101
});

/** CRB 047 : les ops et la conséquence de chaque rangée, portées par le héros qui la tire. */
const PERSONNAGE = () => ({
  'inspiration-strikes': { ops: [{ op: 'px', amount: 50 }] }, // l.9
  'unexpected-esteem': {
    ops: [{ op: 'argentParEchelon', bronze: 20, argent: 120, or: 480, aLaCloture: true }], // l.13
    maison: 'Unexpected Esteem : la bourse de Morr’s Embrace selon l’Échelon (CRB 047 l.33), remise au début de la prochaine aventure ; aucune complication',
  },
  'somebody-else-s-problem': { ops: [{ op: 'activitesDIntermede', delta: 1 }] }, // l.17
  'a-quiet-week': { ops: [] },
  'a-good-day-s-work': { ops: [{ op: 'revenusDIntermede', standing: 3 }] }, // l.25
  'is-that-an-original-von-klapper': { ops: [] },
  'morr-s-embrace': { ops: [{ op: 'argentParEchelon', bronze: 20, argent: 120, or: 480 }] }, // l.33
  'forewarned-is-forearmed': { ops: [{ op: 'attrMod', attr: 'fortune', mod: 1, pourLaProchaineAventure: true }] }, // l.37
  'what-a-bargain': { ops: [] },
  pedlar: { ops: [], consequence: achat(6, 'Payer un flagon de bière (6 d)', { op: 'activiteOfferte', activites: ['dernieres-nouvelles-5e'] }) }, // l.45
  'a-useful-connection': { ops: [{ op: 'activiteOfferte', activites: ['recherche-de-savoir-5e'] }] }, // l.49
  soothsayer: { ops: [] },
  'arcane-auction': {
    ops: [],
    consequence: achat(480, 'Acheter le vieux livre (2 GC)', { op: 'activiteOfferte', activites: ['recherche-de-savoir-5e'] }), // l.57
    maison: 'Arcane Auction : Research Lore offert à l’acheteur ; les secrets du livre tiennent en une ligne de journal',
  },
  'oi-you-spilled-my-pint': { ops: [], maison: 'Oi! You spilled my pint! : aucun PNJ ne porte de faction en donnée, la rangée tient en une ligne de journal' },
  'onerous-obligations': { ops: [{ op: 'activitesDIntermede', delta: -1 }] }, // l.65
  impounded: {
    ops: [],
    consequence: choix('Récupérer l’objet saisi (1 Endeavour)', auPorteur({ op: 'activitesDIntermede', delta: -1 }), auPorteur({ op: 'objetPerdu', tirage: 'auHasard' })), // l.69
    maison: 'Impounded : l’objet saisi est tiré parmi les objets du héros qui ont un prix ; sans l’Endeavour, il est perdu',
  },
  'ranald-s-wrath': { ops: [{ op: 'attrMod', attr: 'fortune', mod: -1, pourLaProchaineAventure: true }] }, // l.73
  'scandalous-rumours': { ops: [] },
  betrayed: { ops: [], maison: 'Betrayed! : le traître et ses manœuvres tiennent en une ligne de journal' },
  'accused-ally': {
    ops: [],
    consequence: defenseDeLAllie('Défendre l’allié (1 Endeavour, Test de Lore (Law))', 'Disculper l’allié (3 Endeavours du groupe)'), // l.85
    maison: 'Accused Ally : aucun allié n’est modélisé ; la rangée offre la défense (Law Guild Licence et Test, sinon trois Endeavours du groupe), l’issue tient en une ligne de journal',
  },
  'they-re-a-witch': {
    ops: [],
    consequence: choix('Laver son nom (1 Endeavour, Test de Charme)', sequence(auPorteur({ op: 'activitesDIntermede', delta: -1 }), test({ id: 'charme' }, 'complexe'))), // l.89
  },
});

const tables = JSON.parse(readFileSync(CIBLE, 'utf8'));
const erreurs = [];

const ldb = tables.find((t) => t.id === 'tableau-des-evenements');
if (!ldb || empreinteDeForme(ldb) !== FORME_LDB_L2A) {
  console.log('tables.json : forme L2a absente, rien à écrire');
  process.exit(0);
}
for (const [id, patch] of Object.entries(LDB())) {
  const r = ldb.entries.find((x) => x.id === id);
  if (!r) { erreurs.push(`tableau-des-evenements › ${id} : rangée absente`); continue; }
  Object.assign(r, patch);
}

/** Le document CRB du chapitre `ch` : une rangée par section titrée d'une fourchette, dans l'ordre du chapitre. */
function documentDuCrb(id, label, ch, page, note, rangees) {
  const chapitre = LECTEUR_DU_DISQUE.lire(CRB, ch);
  if (!chapitre) throw new Error(`${id} : chapitre ${ch} du CRB introuvable`);
  const entries = chapitre.sections.flatMap((s) => {
    const m = /^(\d\d)-(\d\d)-(.+)$/.exec(s.slug ?? '');
    if (!m) return [];
    const [, a, b, rid] = m;
    const patch = rangees[rid];
    if (!patch) { erreurs.push(`${id} › ${rid} : aucune op déclarée`); return []; }
    const descRef = { book: CRB, ch, parts: [fragmentBlocs(chapitre, { sec: s.slug, secOcc: s.occ, b0: 0, b1: 0 })] };
    const unites = unitesDeLAdresse(chapitre, descRef);
    if (estErreur(unites)) erreurs.push(`${id} › ${rid} : ${unites.error} ${unites.detail}`);
    const titre = (s.title ?? '').replace(/^\*+|\*+$/g, '').replace(/^\d\d–\d\d:\s*/, '').trim();
    return [{ id: rid, min: Number(a) || 100, max: Number(b) || 100, label: titre, descRef, ops: [], ...patch }];
  });
  const vues = new Set(entries.map((e) => e.id));
  for (const rid of Object.keys(rangees)) if (!vues.has(rid)) erreurs.push(`${id} › ${rid} : section absente du chapitre ${ch}`);
  return { id, type: 'tables', label, source: { book: CRB, page, note }, die: { n: 1, sides: 100 }, entries };
}

const nouveaux = [
  ['evenements-regionaux', 'Regional Events', '046', 192, 'REGIONAL EVENTS, CRB 046 (pp.192-193)', REGIONAUX],
  ['evenements-de-personnage', 'Character Events', '047', 194, 'CHARACTER EVENTS, CRB 047 (pp.194-195)', PERSONNAGE],
]
  .filter(([id]) => !tables.some((t) => t.id === id))
  .map(([id, label, ch, page, note, rangees]) => documentDuCrb(id, label, ch, page, note, rangees()));
for (const d of nouveaux) for (const e of d.entries) if (!e.label) erreurs.push(`${d.id} › ${e.id} : titre introuvable`);
if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
tables.push(...nouveaux);
writeFileSync(CIBLE, serializeDataset(tables));
console.log(`tables.json : tableau-des-evenements complété, ${nouveaux.reduce((n, d) => n + d.entries.length, 0)} rangées CRB ajoutées`);
