/**
 * Migration #7490 — le voyage sous terre (LSS 34-37) entre par la donnée : un profil de voyage, ses temps, ses Activités,
 * sa table de rencontre et ses lieux.
 *
 * GESTES :
 * - `weather.json` : le `desc` des temps d'EDOC 08 devient l'adresse de leur paragraphe (`descRef`), leur
 *   pictogramme et leur couche au paysage entrent en donnée (`icon`, `couche`) ; les états des tunnels
 *   entrent en `conditions`, une table de temps par lieu entre en `seasons` (LSS 35).
 * - `profils-de-voyage.json` : `edoc` et `lustrie` portent leur longueur d'Étape, leur plafond et leurs Activités ; le
 *   profil `souterrain` entre (LSS 34 ; LSS 36 l.9 ; LSS 37 l.5).
 * - `milieux.json` : `ungdrin-ankor` et `frontiere-naine` entrent sous `souterrain` (LSS 35 l.11).
 * - `activities.json` : les quatre Activités de voyage que LSS 36 règle autrement qu'EDOC 08 entrent.
 * - `tables.json` : `rencontres-souterraines` entre (LSS 37 l.11-22).
 * - `stakes.json` : les enjeux de ces Tests entrent.
 *
 * ENTRÉES : lues et écrites — les six fichiers ci-dessus ; lu — `Source/` (EDOC 08, LSS 34-37).
 * FORME D'AVANT SEULE : le geste ne s'ouvre que si aucun profil `souterrain` n'existe. FAIL-FAST — avant toute écriture,
 * sortie 1 : un fichier hors de son formatage, une adresse qui ne résout pas, une entrée neuve déjà présente.
 * IDEMPOTENT : rejouée sur l'état final, le profil existe et rien ne s'écrit.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs';
import { estErreur, fragmentBlocs, fragmentCellule, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe.ts';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';
import { tableTotale } from '../../src/lib/tableTotale.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FICHIERS = ['weather', 'profils-de-voyage', 'milieux', 'activities', 'tables', 'stakes'];
const chemin = (nom) => join(ROOT, 'src/data', `${nom}.json`);
const erreurs = [];
const donnees = tableTotale(FICHIERS, (nom) => {
  const texte = readFileSync(chemin(nom), 'utf8');
  const valeur = JSON.parse(texte);
  if (serializeDataset(valeur) !== texte) erreurs.push(`${nom}.json : formatage non canonique`);
  return valeur;
});
if (donnees['profils-de-voyage'].some((p) => p.id === 'souterrain')) {
  console.log('migration 7490 voyage sous terre : 0 geste.');
  process.exit(0);
}

const LSS = 'lords-of-stone-and-steel';
const EDOC = 'ennemi-dans-l-ombre-compagnon';
const lss = (page, note) => ({ book: LSS, page, note: `LSS ${note}` });

/** L'adresse que `fait` scelle dans le chapitre `ch` du livre `book`, vérifiée. */
function adresse(book, ch, fait) {
  const chapitre = LECTEUR_DU_DISQUE.lire(book, ch);
  if (!chapitre) { erreurs.push(`${book} ${ch} : chapitre introuvable`); return undefined; }
  try {
    const descRef = { book, ch, parts: [fait(chapitre)] };
    const unites = unitesDeLAdresse(chapitre, descRef);
    if (estErreur(unites)) erreurs.push(`${book} ${ch} : ${unites.error} ${unites.detail ?? ''}`);
    return descRef;
  } catch (e) { erreurs.push(`${book} ${ch} : ${e.message}`); return undefined; }
}
/** Les blocs `b0` à `b1` de la section `sec`, jusqu'au dernier sans `b1`. */
const section = (book, ch, sec, b0 = 0, b1) => adresse(book, ch, (chapitre) => {
  const s = chapitre.sections.find((x) => x.slug === sec);
  if (!s) throw new Error(`section « ${sec} » introuvable`);
  return fragmentBlocs(chapitre, { sec, secOcc: s.occ, b0, b1: b1 ?? s.blocks.length - 1 });
});
const caseDe = (ch, sec, row, col) => adresse(LSS, ch, (chapitre) => fragmentCellule(chapitre, { sec, secOcc: 1, row, col }));

const RIEN = { kind: 'sequence', etapes: [] };
const joue = (on, ...ops) => ({ kind: 'effet', effet: { type: 'ops', on, ops } });
const EXTENUE = { op: 'condition', id: { id: 'extenue' }, value: 1 };
const COUP_AU_HASARD = { op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false, min: 1, localisationAuHasard: true };
const enjeuDe = (kind, extra) => ({ key: { dataset: 'voyage', kind, ...extra } });
const epreuve = (skill, difficulty, stake, echec, { reussite = RIEN, ...reste } = {}) => ({ kind: 'test', test: { skill, difficulty, ...reste, stake }, reussite, echec });

// ── Les temps : la prose d'EDOC à son adresse, les états des tunnels, une table par lieu ──
const { weather } = donnees;
for (const c of weather.conditions) {
  c.icon = `meteo/${c.id}`;
  if (!['sec', 'beau'].includes(c.id)) c.couche = `meteo-${c.id}`;
  if (c.desc === undefined) continue;
  delete c.desc;
  c.descRef = section(EDOC, '08', c.id, 0, 0);
}
const etatDuTunnel = (id, label, icon, sec, lignes, champs, b1) => ({ id, label, icon, descRef: section(LSS, '35', sec, 0, b1), ...champs, source: lss(54, `35 ${lignes}`) });
weather.conditions.push(
  etatDuTunnel('tunnel-patrouille', 'Tunnel patrouillé', 'objet/bouclier', 'patrolled', 'l.31-41', {
    rencontresTirees: 2,
    maison: 'LSS 35 l.33 laisse au MJ la rencontre d’une patrouille, son troc et son péage : elle n’est pas jouée.',
  }),
  etatDuTunnel('tunnel-entretenu', 'Tunnel entretenu', 'feu/flamme', 'maintained', 'l.43-49', {}),
  etatDuTunnel('tunnel-deserte', 'Tunnel déserté', 'son/coupe', 'deserted', 'l.51-59', {
    passive: [
      { op: 'testMod', amount: 1, unite: 'dr', skills: [{ id: 'perception' }], sense: 'ouie' },
      { op: 'testMod', amount: -1, unite: 'dr', skills: [{ id: 'calme' }] },
    ],
    activitesFermees: ['recuperer-sous-terre'],
  }),
  etatDuTunnel('tunnel-delabre', 'Tunnel délabré', 'journal/chute', 'crumbling', 'l.61-69', {
    activitesFermees: ['recuperer-sous-terre'],
    epreuve: epreuve({ id: 'athletisme' }, 'intermediaire', enjeuDe('etape-tunnel-delabre', { entryId: 'tunnel-delabre', entryCategory: 'weatherConditions' }), joue('heros', EXTENUE), { chacun: 'pourSoi' }),
  }, 1),
  etatDuTunnel('tunnel-occupe', 'Tunnel occupé', 'scenario/embuscade', 'occupied', 'l.71-83', {
    activitesFermees: ['recuperer-sous-terre'],
    epreuve: epreuve({ id: 'discretion', spec: 'souterrains' }, 'accessible', enjeuDe('etape-tunnel-occupe', { entryId: 'tunnel-occupe', entryCategory: 'weatherConditions' }), joue('groupe', {
      op: 'poursuiteDeRoute', distance: 2, perSL: { every: 1, amount: 1 }, competence: { id: 'athletisme' }, poursuivants: { id: 'gobelin', nombre: 3 },
      rattrape: joue('groupe', COUP_AU_HASARD),
    }), { chacun: 'compter' }),
    maison: 'LSS 35 l.73 nomme plusieurs occupants sans les compter : trois gobelins donnent la chasse. Rattrapé, le groupe tombe dans l’embuscade de la route si elle en a une ; sinon chacun reçoit 8 Dégâts en fuyant, comme au Danger tapi (LSS 37 l.15). Valeurs maison révisables.',
  }, 3),
);
const TUNNELS = ['tunnel-patrouille', 'tunnel-entretenu', 'tunnel-deserte', 'tunnel-delabre', 'tunnel-occupe'];
/** Une table de temps d'un lieu : le plus haut résultat de chaque état, `null` sans rangée, le dernier ouvert. */
const tableDuLieu = (id, label, lieu, hauts) => ({
  id, label, ...(lieu ? { lieu: { id: lieu } } : {}), die: { n: 1, sides: 10 },
  entries: TUNNELS.flatMap((temps, i) => (hauts[i] === null ? [] : [{ min: (hauts.slice(0, i).findLast((h) => h !== null) ?? 0) + 1, max: i === hauts.length - 1 ? null : hauts[i], weather: { id: temps } }])),
  source: lss(53, '35 l.17-23'),
});
weather.seasons.push(
  tableDuLieu('tunnels-ungdrin-ankor', 'Tunnels de l’Ungdrin Ankor', 'ungdrin-ankor', [2, 4, 6, 8, 10]),
  tableDuLieu('tunnels-frontiere-naine', 'Tunnels de la frontière naine', 'frontiere-naine', [1, 3, 5, 7, 10]),
  tableDuLieu('terriers-redoutes', 'Terriers redoutés', undefined, [null, 1, 4, 7, 10]),
);

// ── Les lieux ──
const lieu = (id, label) => ({ id, type: 'milieux', label, source: lss(53, '35 l.11'), parent: { id: 'souterrain' } });
donnees.milieux.push(lieu('ungdrin-ankor', 'Ungdrin Ankor'), lieu('frontiere-naine', 'Frontière naine'));

// ── Les profils ──
const profils = donnees['profils-de-voyage'];
const ACTIVITES_D_EDOC = ['plein-air', 'chasser-et-pecher', 'pieger', 'approvisionnement', 'recueillir-informations', 'rester-aux-aguets', 'etablir-cartes', 'pratiquer-competence', 'recuperer', 'monter-camp'];
for (const p of profils) Object.assign(p, { kmParEtape: { rule: 'voyage-etapes-km-par-etape' }, etapesMax: 4, activites: ACTIVITES_D_EDOC });
profils.push({
  id: 'souterrain', type: 'profils-de-voyage', label: 'Expédition sous terre', source: lss(52, '34 l.5-9'),
  maison: 'LSS 34 l.9 donne +2 DR à la carte et LSS 36 l.33 un +20 au même Test, qui ne rend que réussite ou échec : le +20 joue seul. LSS 36 l.9 : tout Exténué du voyageur tient jusqu’à l’arrivée, d’où qu’il vienne.',
  kmParEtape: 21, joursParEtape: 1, relief: 'relief-galerie', modificateurs: [],
  orientation: epreuve({ id: 'orientation' }, 'intermediaire', enjeuDe('etape-orientation', { entryId: 'souterrain', entryCategory: 'profilsDeVoyage' }), RIEN, {
    modificateurs: [{ when: { kind: 'hasItem', objet: { id: 'carte' }, duTrajet: true }, mod: 20, label: 'Carte récente et précise' }],
    reussite: joue('groupe', { op: 'etapes', n: -1 }),
  }),
  saisons: ['tunnels-ungdrin-ankor', 'tunnels-frontiere-naine', 'terriers-redoutes'],
  activites: ['trouver-de-l-eau', 'rester-aux-aguets', 'monter-camp-sous-terre', 'cartographier-sous-terre', 'recuperer-sous-terre'],
  passive: [{ op: 'etatTenace', etat: { id: 'extenue' } }],
  cadence: { die: { n: 1, sides: 10 }, seuil: 8 },
  tablesDEtape: ['rencontres-souterraines'],
});

// ── Les Activités ──
const activite = (id, label, icon, sec, note, champs) => ({ id, type: 'activities', label, icon, contexts: ['voyage'], source: lss(55, `36 ${note}`), ...champs, descRef: section(LSS, '36', sec) });
const enjeux = (reussite) => ({
  stake: [{ genre: 'reussite', titre: 'Réussite', effet: reussite }, { genre: 'echec', titre: 'Échec', effet: 'un État Exténué.' }], stakeForm: 'descripteur',
});
const SURVIE = { skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' };
donnees.activities.push(
  activite('trouver-de-l-eau', 'Trouver de l’eau', 'objet/tonneau', 'find-water', 'l.11-15', {
    tests: [SURVIE], failExtenue: true,
    onSuccess: [{ op: 'vivresAssures', eauSeule: true, durationDays: { sum: [1, { sl: true }] } }],
    maison: 'LSS 36 l.15 abreuve « a number of companions » sans dire combien : tout le groupe.',
    ...enjeux('le groupe a de l’eau pour 1 jour, +1 par DR.'),
  }),
  activite('monter-camp-sous-terre', 'Monter un camp sous terre', 'journal/soin', 'make-camp', 'l.23-27', {
    tests: [{ skill: { id: 'guerison' }, difficulty: 'intermediaire' }, SURVIE], failExtenue: true, weatherMod: { 'tunnel-patrouille': 10 }, stageOutcome: 'campCare',
    camp: { drOffert: 1, soinPar: { id: 'guerison' } },
    ...enjeux('retirer 1 État Exténué, +1 par DR, à soi ou à un allié ; réussi à la Guérison, rendre plutôt des Blessures.'),
  }),
  activite('cartographier-sous-terre', 'Cartographier la route sous terre', 'navigation/campagne', 'map-the-route', 'l.29-33', {
    tests: [{ skill: { id: 'metier', spec: 'cartographe' }, difficulty: 'intermediaire' }, { skill: { id: 'art', spec: 'dessin' }, difficulty: 'complexe' }],
    extended: { reussiteParEtape: true, acheve: [{ op: 'giveTrapping', objet: { id: 'carte' } }] }, failExtenue: true, stageOutcome: 'mapMade',
    maison: 'LSS 36 l.33 : la carte griffonnée en route se vend 1 CO ; l’embellir pour 3 CO ou plus n’est pas joué.',
    stake: [
      { genre: 'etendu', titre: 'Test à chaque Étape', effet: 'la carte s’achève quand le Test est réussi à chaque Étape du trajet.' },
      { genre: 'echec', titre: 'Échec', effet: 'un État Exténué.' },
    ], stakeForm: 'descripteur',
  }),
  activite('recuperer-sous-terre', 'Récupérer sous terre', 'navigation/repos', 'recuperate', 'l.35-39', { unavailableIfExtenue: true, stageOutcome: 'countsAsRest' }),
);

// ── Les rencontres ──
const chacun = { chacun: 'pourSoi' };
const rencontreDe = (id) => enjeuDe(`etape-rencontre-${id}`, { entryId: id, entryCategory: 'effectTableRows' });
const RENCONTRES = [
  ['2', 'mal-oublie', 'Mal oublié', { ops: [{ op: 'corruptionExposure', level: 'moderee', nature: 'physique' }] }],
  ['3–4', 'passage-bouche', 'Passage bouché', {
    ops: [], consequence: {
      kind: 'choix', invite: 'La voie est bouchée. La dégager à la force des bras plutôt que de chercher un autre chemin, une Étape de plus ?',
      oui: epreuve({ id: 'resistance' }, 'intermediaire', rencontreDe('passage-bouche'), joue('heros', EXTENUE), chacun),
      non: joue('groupe', { op: 'etapes', n: 1 }),
    },
  }, ['le dégager', 'Réussi : le Personnage dégage sa part. Échec : il s’épuise et reçoit un État Exténué.']],
  ['5–6', 'danger-tapi', 'Danger tapi', {
    ops: [], consequence: epreuve({ id: 'esquive' }, 'intermediaire', rencontreDe('danger-tapi'), joue('heros', COUP_AU_HASARD), {
      ...chacun, modificateurs: [{ when: { kind: 'groupeAuxAguets' }, mod: 20, label: 'Le groupe fait le guet' }],
    }),
  }, ['esquiver', 'Réussi : le Personnage évite l’attaque. Échec : il reçoit 8 Dégâts à un endroit tiré au hasard.']],
  ['7–8', 'marche-penible', 'Marche pénible', {
    ops: [], consequence: epreuve({ id: 'resistance' }, 'accessible', rencontreDe('marche-penible'), joue('heros', EXTENUE), { ...chacun, ou: [{ skill: { id: 'survie-en-exterieur' } }] }),
  }, ['tenir l’allure', 'Réussi : le Personnage suit le rythme. Échec : il reçoit un État Exténué.']],
  ['9–12', 'sens-perdu', 'Sens perdu', {
    ops: [], consequence: epreuve({ id: 'orientation' }, 'intermediaire', rencontreDe('sens-perdu'), joue('groupe', { op: 'etapes', n: 1 }), { ou: [{ skill: { id: 'signes-secrets', spec: 'mineur' } }] }),
  }, ['garder le cap', 'Réussi : le groupe garde son cap. Échec : le voyage dure une Étape de plus.']],
  ['13–14', 'terre-empoisonnee', 'Terre empoisonnée', {
    ops: [], consequence: epreuve({ id: 'resistance' }, 'complexe', rencontreDe('terre-empoisonnee'), joue('heros', { op: 'wounds', amount: { sum: [1, { times: { of: { sl: true }, factor: -1 } }] }, ignoreTB: true, ignoreAP: true }), chacun),
  }, ['ne pas s’intoxiquer', 'Réussi : le Personnage ne souffre de rien. Échec : il perd 1 Blessure, +1 par DR négatif.']],
  ['15–16', 'gouffre-beant', 'Gouffre béant', {
    ops: [], consequence: epreuve({ id: 'escalade' }, 'accessible', rencontreDe('gouffre-beant'), joue('heros', { op: 'objetPerdu', tirage: 'plusPrecieux' }), chacun),
    maison: 'Le bien perdu est le plus précieux du Personnage ; l’aller chercher au fond n’est pas joué.',
  }, ['le franchir', 'Réussi : le Personnage passe sans encombre. Échec : il passe, mais perd son bien le plus précieux.']],
  ['17–18', 'detour-possible', 'Détour possible', {
    ops: [], consequence: {
      kind: 'choix', invite: 'Un tunnel récent s’ouvre à côté de la route. L’explorer, une Étape de plus ?',
      oui: { kind: 'sequence', etapes: [
        joue('groupe', { op: 'etapes', n: 1 }),
        epreuve({ id: 'savoir', spec: 'geologie' }, 'accessible', rencontreDe('detour-possible'), RIEN, {
          ou: [{ skill: { id: 'orientation' } }], reussite: joue('groupe', { op: 'money', montant: { brass: 480 }, groupe: true }),
        }),
      ] },
      non: RIEN,
    },
    maison: 'LSS 37 l.20 laisse au MJ la trouvaille : des minéraux rares pour 2 CO. Valeur maison révisable.',
  }, ['trouver le filon', 'Réussi : le groupe découvre des minéraux de valeur. Échec : le détour ne donne rien.']],
  ['19', 'vestiges', 'Vestiges', {
    ops: [], consequence: {
      kind: 'choix', invite: 'Des guerriers gisent là. Les fouiller plutôt que de leur donner une sépulture ?',
      oui: epreuve({ id: 'evaluation' }, 'accessible', rencontreDe('vestiges'), RIEN, { reussite: joue('groupe', { op: 'money', montant: { brass: 240 }, groupe: true }) }),
      non: RIEN,
    },
    maison: 'LSS 37 l.21 laisse au MJ le butin et le réveil des morts : 1 CO d’objets de valeur, et les morts reposent. Valeur maison révisable.',
  }, ['repérer le butin', 'Réussi : le groupe trouve des objets de valeur. Échec : rien ne vaut d’être emporté.']],
  ['20', 'raccourci', 'Raccourci', {
    ops: [], consequence: epreuve({ id: 'orientation' }, 'accessible', rencontreDe('raccourci'), RIEN, { ou: [{ skill: { id: 'signes-secrets', spec: 'mineur' } }], reussite: joue('groupe', { op: 'etapes', n: -1 }) }),
  }, ['en profiter', 'Réussi : le voyage dure une Étape de moins, s’il en reste une. Échec : le groupe garde sa route.']],
];
donnees.tables.push({
  id: 'rencontres-souterraines', type: 'tables', kind: 'tiree', label: 'Rencontres souterraines', source: lss(56, '37 l.9-22'), die: { n: 2, sides: 10 },
  enjeu: enjeuDe('etape-rencontre'), nature: 'rencontre',
  entries: RENCONTRES.map(([row, id, label, champs]) => {
    const [min, max = min] = row.split('–').map(Number);
    return { min, max, id, label, descRef: caseDe('37', 'delving-encounters-table', row, 'Encounter'), ...champs };
  }),
});

// ── Les enjeux ──
const enjeu = (id, label, template, rule, source) => ({ id, type: 'stakes', label, cascade: 'voyage', template, form: 'descripteur', rule: { id: rule, type: 'regle' }, source });
donnees.stakes.push(
  enjeu('etape-peripetie', 'Rencontre de l’Étape — le dé', 'Sur un résultat de {seuil}, une rencontre survient et se tire sur la table de l’Étape ; sinon, rien à cette Étape.', 'rencontres-de-voyage', lss(56, '37 l.5')),
  enjeu('etape-tunnel-delabre', 'Tunnel délabré — traverser', 'Réussi : le Personnage passe sans rien ébranler. Échec : il reçoit un État Exténué.', 'meteo-etape', lss(54, '35 l.65')),
  enjeu('etape-tunnel-occupe', 'Tunnel occupé — passer sans bruit', 'Réussi par chaque Personnage : le groupe passe inaperçu. Un seul échec : les occupants le prennent en chasse, d’autant plus loin que plus de Personnages ont réussi.', 'meteo-etape', lss(54, '35 l.75-77')),
  ...RENCONTRES.flatMap(([, id, label, , dit], i) => (dit ? [enjeu(`etape-rencontre-${id}`, `${label} — ${dit[0]}`, dit[1], 'rencontres-de-voyage', lss(56, `37 l.${13 + i}`))] : [])),
);

for (const nom of FICHIERS) {
  const entrees = nom === 'weather' ? [...weather.conditions, ...weather.seasons] : donnees[nom];
  const vus = new Set();
  for (const { id } of entrees) { if (vus.has(id)) erreurs.push(`${nom}.json › ${id} : déjà présent`); vus.add(id); }
}
if (erreurs.length) {
  console.error(`ARRÊT — rien n'est écrit :\n${erreurs.join('\n')}`);
  process.exit(1);
}
for (const nom of FICHIERS) writeFileSync(chemin(nom), serializeDataset(donnees[nom]));
console.log(`migration 7490 voyage sous terre : ${FICHIERS.length} fichiers, ${RENCONTRES.length} rencontres, ${TUNNELS.length} états de tunnel.`);
