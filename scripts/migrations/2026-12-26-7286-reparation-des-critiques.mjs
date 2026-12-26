/**
 * Migration #7286 — chaque Critique de navire écrit sa ligne « Réparation » (`reparation`, MDG 13 l.692-766 ; MSRC 07 l.80-86), où se
 * fond `reparationDeVoile`, et l'effet que sa rangée décrit : cargaison perdue, rupture de la barre, chute à la montée, États du mât
 * fissuré et du cabestan.
 *
 * ENTRÉES :
 *   - `src/data/critiques-de-coque.json`
 *   - `src/data/etats.json`
 *   - `src/data/tables-de-coque.json`
 *   - `src/data/stakes.json`
 *
 * Sortie 1 nominative à la première panne. IDEMPOTENT : une rangée qui porte `reparation` reste telle quelle, un livre sans
 * les entrées nommées aussi.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const metier = (spec) => ({ skill: { id: 'metier', spec } });
const VOILE = { skill: { id: 'voile' } };
const FORCE = { characteristic: 'force' };
const ENTRETIEN = { crewTestType: { id: 'entretien' } };
const REPERAGE = { skill: { id: 'perception' }, difficulty: 'difficile' };
const essai = (test, difficulty, dr) => ({ test: { ...test, difficulty }, ...(dr === undefined ? {} : { dr }) });
const par = (test, difficulty, dr, plus = {}) => ({ ...plus, essais: [essai(test, difficulty, dr)] });
const CALE = { lieu: 'caleSeche' };
const CHARPENTIER = metier('charpentier');
const etat = (id, value = 1) => ({ op: 'condition', id: { id }, value });
const perte = (n) => ({ op: 'cargaison', perdueEnc: { dice: { n, sides: 100 } } });
const CHUTE_DU_GREEMENT = {
  crewTarget: { stations: ['greement', 'nid-de-pie'] },
  test: {
    kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'complexe' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } }], on: 'target' } },
  },
};

/** Ce que chaque rangée gagne. MDG 13 l.698-766 ; MSRC 07 l.80-86 */
const RANGEES = {
  'ballots-a-la-mer': { ops: [perte(1)], sansAvarie: true },
  'cargaison-endommagee': { ops: [perte(1)], sansAvarie: true },
  'cargaison-detruite': { ops: [perte(2)], sansAvarie: true },
  'cordages-rompus': { reparation: par(VOILE, 'facile', 10, { reperage: REPERAGE }), aLaMontee: { chance: 25, coup: CHUTE_DU_GREEMENT } },
  'voiles-trouees': { reparation: par(metier('tailleur'), 'facile', 20) },
  'vergue-detachee': { reparation: par(VOILE, 'accessible', 30) },
  'voiles-dechirees': { reparation: par(metier('tailleur'), 'accessible', 30) },
  'beaupre-brise': { reparation: par(metier('constructeur-de-navires'), 'intermediaire', 40) },
  'greement-degrade': { reparation: par(VOILE, 'intermediaire', 40) },
  'voiles-detruites': { reparation: par(metier('tailleur'), 'complexe', 40) },
  'mat-fissure': { ops: [etat('mat-fissure')], reparation: par(CHARPENTIER, 'complexe', 40) },
  'vergue-brisee': { reparation: par(CHARPENTIER, 'complexe', 50) },
  'mat-brise': { reparation: par(ENTRETIEN, 'difficile', 80, { fortune: [{ op: 'moveScale', num: 1, den: 4 }] }) },
  'coque-abimee': { reparation: par(CHARPENTIER, 'facile', 10) },
  'barre-abimee': { reparation: par(CHARPENTIER, 'facile', 10, { reperage: REPERAGE }), rupture: { testType: { id: 'manoeuvre' }, drDEchec: 3, ops: [etat('barre-brisee')] } },
  'coque-degradee': { reparation: par(CHARPENTIER, 'facile', 20) },
  'dommages-sous-la-ligne-de-flottaison': { reparation: par(CHARPENTIER, 'facile', 20, CALE) },
  'gouvernail-endommage': { reparation: par(CHARPENTIER, 'intermediaire', 10) },
  'quille-dechiquetee': { reparation: par(CHARPENTIER, 'intermediaire', 20, CALE) },
  'gouvernail-brise': { reparation: par(ENTRETIEN, 'difficile', 80, { fortune: [{ op: 'skillDRBonus', testType: { id: 'manoeuvre' }, bonus: -1 }] }) },
  'voie-d-eau-au-dessus-de-la-ligne-de-flottaison': { reparation: par(CHARPENTIER, 'intermediaire', 20) },
  'voie-d-eau-au-niveau-de-la-ligne-de-flottaison': { reparation: par(CHARPENTIER, 'complexe', 30) },
  'voie-d-eau-en-dessous-de-la-ligne-de-flottaison': { reparation: par(CHARPENTIER, 'difficile', 30) },
  'bancs-disperses': { reparation: par(FORCE, 'facile', 10) },
  'avirons-degrades': { reparation: par(CHARPENTIER, 'intermediaire', 10) },
  'tolets-abimes': { reparation: par(CHARPENTIER, 'intermediaire', 20) },
  'avirons-brises': { reparation: par(CHARPENTIER, 'complexe', 20) },
  'bancs-fracasses': { reparation: par(CHARPENTIER, 'difficile', 40) },
  'cabestan-bloque': { ops: [etat('ancre-a-la-traine')], reparation: { essais: [essai(metier('ingenieur'), 'facile', 10), essai(FORCE, 'tresDifficile', 20)] } },
  'canon-detache': { reparation: par(FORCE, 'accessible', 5) },
  'ancre-perdue': { reparation: 'remplacer' },
  'canon-perdu': { reparation: 'remplacer' },
  'embarcation-de-bord-perdue': { reparation: 'remplacer' },
  'rames-fluvial': { reparation: { essais: [essai(metier('construction-de-bateaux'), 'complexe'), essai(CHARPENTIER, 'complexe')], fortune: [{ op: 'moveScale', num: 1, den: 2 }] } },
};

const finDeRound = (flow) => [{ trigger: 'onRoundEnd', on: 'soi', flow }];
const ops = (...liste) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const PAR_JOUR = 'MDG 13 juge ce risque « à chaque Tour » : hors bataille, le navire le court une fois par jour de route. #7286';
const mdg = (page) => ({ book: 'mer-des-griffes', page });

/** Les États que ces rangées posent. MDG 13 l.716, l.727, l.762 */
const ETATS = [
  {
    id: 'mat-fissure', type: 'etats', label: 'Mât fissuré', source: mdg(118),
    desc: 'Le mât tient encore : à chaque Tour, le navire réussit un Test de Résistance Facile (+40), ou son mât se brise.',
    effects: finDeRound({
      kind: 'test', test: { characteristic: 'endurance', difficulty: 'facile', gate: { kind: 'roundDeCombat' } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: ops({ op: 'shipCritical', location: { id: 'greement' }, rangee: { par: 'mat-brise', remplace: 'mat-fissure' }, count: 1 }),
    }),
    marqueCouleur: '#a07040', persistsAfterCombat: true, maison: PAR_JOUR,
  },
  {
    id: 'barre-brisee', type: 'etats', label: 'Barre brisée', source: mdg(119),
    desc: 'La barre a cédé : le navire ne se dirige plus tant qu’elle n’est pas réparée.',
    sansVirage: true, marqueCouleur: '#a07040', persistsAfterCombat: true,
  },
  {
    id: 'ancre-a-la-traine', type: 'etats', label: 'Ancre à la traîne', source: mdg(120),
    desc: 'L’ancre file sous le navire et ne se relève plus : à chaque Tour, elle a 10 % de chances de se prendre au fond et de l’arrêter.',
    effects: finDeRound({ kind: 'si', condition: { kind: 'roundDeCombat' }, alors: {
      kind: 'si', condition: { kind: 'compare', subject: { who: 'target', condition: 'ancre-prise' }, op: '==', value: 0 },
      alors: ops({ op: 'rollThreshold', sides: 100, thresholds: [{ atLeast: 91, ops: [etat('ancre-prise')] }] }),
    } }),
    marqueCouleur: '#6aa0c0', persistsAfterCombat: true, maison: PAR_JOUR,
  },
  {
    id: 'ancre-prise', type: 'etats', label: 'Ancre prise', source: mdg(120),
    desc: 'L’ancre s’est prise au fond : le navire ne bouge plus tant que le cabestan n’est pas réparé ou l’ancre levée.',
    passive: [{ op: 'moveScale', num: 0, den: 1 }], retireAvec: ['ancre-a-la-traine'],
    marqueCouleur: '#6aa0c0', persistsAfterCombat: true,
  },
];

const VOIE_D_EAU = 'MDG 13 l.740-744 : la voie d’eau qu’ouvre un Critique se rebouche par la ligne de ce Critique ; celle qu’ouvre autre chose, sans barème, prend le plus léger, celui de la rangée 8. #7286';
const NAVIRE = ' Un inscrit qu’aucune fiche ne joue écope avec les siens : un seul Test de Force les représente tous (MDG 14 l.39), et chacun d’eux vide ce que ce Test vide. Un Test de réparation d’équipage qui remplace un Métier perd 2 DR (MDG 14 l.120). #7286';

const enjeu = (id, label, template) => ({
  id, type: 'stakes', label, cascade: 'voyage', template, form: 'descripteur',
  rule: { id: 'metier', type: 'skill' }, source: { ...mdg(117), note: 'MDG 13 l.692' },
});
const ENJEUX = [
  enjeu('reperage-de-critique', 'Repérer les dégâts', 'Réussite : les dégâts sont trouvés, la réparation peut commencer. Échec : ils restent à chercher.'),
  enjeu('ouvrage-de-critique', 'Réparer un Critique du navire', 'Chaque Round de travail ajoute ses DR à l’ouvrage. À {dr} DR, le Critique est réparé.'),
  enjeu('ouvrage-simple-de-critique', 'Réparer un Critique du navire', 'Réussite : le Critique est réparé. Échec : il reste à réparer.'),
];

const traiter = (fichier, retoucher) => {
  const chemin = fileURLToPath(new URL(`../../${fichier}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const doc = JSON.parse(brut);
  if (brut !== serializeDataset(doc)) {
    console.error(`ARRÊT — ${fichier} : forme non canonique, AUCUNE écriture`);
    process.exit(1);
  }
  const n = retoucher(doc);
  if (n) writeFileSync(chemin, serializeDataset(doc), 'utf8');
  console.log(`${fichier} — ${n} entrée(s) écrite(s)`);
};

if (import.meta.main) {
  traiter('src/data/critiques-de-coque.json', (doc) => {
    if (doc.some((d) => d.entries.some((r) => r.reparation !== undefined))) return 0;
    let n = 0;
    for (const d of doc) d.entries = d.entries.map((r) => {
      const gagne = RANGEES[r.id];
      if (!gagne) return r;
      n += 1;
      const { note, descRef, reparationDeVoile: _fondue, ...reste } = r;
      if (r.id === 'canon-detache') reste.crewHit.crewTarget.poste.horsService = true;
      return { ...reste, ...gagne, ...(note === undefined ? {} : { note }), ...(descRef === undefined ? {} : { descRef }) };
    });
    if (n && n !== Object.keys(RANGEES).length) {
      console.error(`ARRÊT — critiques-de-coque : ${n} rangée(s) trouvée(s) sur ${Object.keys(RANGEES).length}, AUCUNE écriture`);
      process.exit(1);
    }
    return n;
  });
  traiter('src/data/etats.json', (doc) => {
    const [gouvernail, voieDEau] = ['gouvernail-brise', 'voie-d-eau'].map((id) => doc.find((e) => e.id === id));
    if (!gouvernail || !voieDEau || doc.some((e) => e.id === ETATS[0].id)) return 0;
    doc.splice(doc.indexOf(gouvernail) + 1, 0, ...ETATS);
    voieDEau.maison = VOIE_D_EAU;
    gouvernail.passive = [{ op: 'testMod', amount: -30 }];
    for (const e of doc) for (const v of e.variants ?? []) v.sansVirage ??= null;
    return doc.filter((e) => e.variants).length + ETATS.length + 2;
  });
  traiter('src/data/stakes.json', (doc) => {
    const ancre = doc.findIndex((e) => e.id === 'critique-rafistole');
    if (ancre < 0 || doc.some((e) => e.id === ENJEUX[0].id)) return 0;
    doc.splice(ancre + 1, 0, ...ENJEUX);
    return ENJEUX.length;
  });
  traiter('src/data/tables-de-coque.json', (doc) => {
    const navire = doc.find((e) => e.id === 'navire');
    if (!navire || navire.maison.endsWith(NAVIRE)) return 0;
    navire.maison += NAVIRE;
    return 1;
  });
}
