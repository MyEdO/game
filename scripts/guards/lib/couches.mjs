// LES ZONES DU DÉPÔT ET LEURS SENS D'IMPORT (#2882, #2928 ; AGENTS.md règle 3). Une seule source : les murs de
// `couchesLint.mjs`, les couches CSS (`cssCouches.mjs`) et les racines que l'arbre porte (`racinesPresentes.mjs`) la
// lisent, `docs/architecture.md` (§ Couches) la décrit.
//
// Une zone est un dossier : `dossier`, `src/<zone>` par défaut ; `racine` désigne les fichiers posés à même `src/`
// (tests transverses). Hors de `src/`, chaque dossier de `hotes/` est un affichage et chaque dossier de `projets/` un
// projet (#4903 H3), chacun sa zone. La ligne d'un projet se construit (`ligneDeProjet`) : les droits d'un projet
// (`DROITS_D_UN_PROJET`), les affichages et l'outillage qu'il déclare, et les ouvertures de son dossier dans le
// registre privé, chacune nommée par son ticket (#5198). Un projet est fermé à toute autre zone,
// `importe: '*'` compris (`fermeParLeProjet`). Par zone :
//  - `importe` : les zones qu'elle importe librement (`'*'` : toutes) ;
//  - `types` : les zones qu'elle ne lit que par un arc effacé à la compilation (`import type`…) ;
//  - `portes` : pour une zone importée, les SEULS modules qu'elle en lit (ses surfaces), en valeur comme en type ;
//  - `survit` : la zone survit à la bascule vers Godot (#2794) — elle ferme par défaut les paquets web
//    (`PAQUETS_DE_L_HOTE_WEB`), même pour un type, n'écrit aucun JSX, et ne lit aucun module hors des zones ; ses
//    suites et bancs n'atteignent aucune zone qui ne survit pas, même pour un type (`fermeParLaSurvie`, #3058), et la
//    clôture d'imports d'aucun de ses modules n'en compte un, outillage déclaré compris (#3337) ;
//  - `paquets` : les paquets web que la zone charge en production (#7142) ;
//  - `outillage` : pour un outillage de la zone (lancé par Node à la construction, à la recette ou par les tests,
//    jamais chargé par l'hôte), les seuls modules hors des zones qu'il lit (`horsZoneOuvert`) ;
//  - `paquetsDOutillage` : pour un outillage de la zone, les seuls paquets de l'hôte web que ses modules chargent
//    (`paquetFerme`) ; aucun module de la zone hors de cet outillage ne l'importe (`outillageAtteint`).
// La clé d'un outillage (`couvre`) : finie par `/`, un dossier et tout ce qu'il contient ; sinon, un fichier exact.
// Toute autre zone lui est fermée, même pour un type.
import { posix as cheminPosix } from 'node:path';

/** Les surfaces du noyau (#2817 D9, #5187) : les portes de `noyau` pour un hôte, la surface entière puis le vocabulaire des
 *  modèles 3D qu'elle réexporte, seuls modules de `src/noyau/` et `src/scenes/` qui réexportent (`murs/reexportation`,
 *  `couchesLint.mjs`). */
export const SURFACES_DU_NOYAU = Object.freeze(['src/noyau/index.ts', 'src/noyau/vocabulaireDesModeles.ts']);

/** Les zones dont la production ne réexporte rien hors de `SURFACES_DU_NOYAU` (#2817 D2, #5081, `murs/reexportation`). */
export const ZONES_SANS_REEXPORTATION = Object.freeze(['noyau', 'scenes', 'hote']);

/** Les paquets de l'hôte web (#2817 D9) : fermés par défaut aux zones qui survivent. */
export const PAQUETS_DE_L_HOTE_WEB = Object.freeze(['react', 'react-dom', 'zustand', 'three']);

const FEUILLES = Object.freeze(['lib', 'geometry', 'i18n']);

/** Les droits d'un hôte du noyau (#2898, #2928) : les portes du noyau, les scénarios et les feuilles. */
const DROITS_D_HOTE = Object.freeze({ importe: Object.freeze(['noyau', 'scenes', ...FEUILLES]), portes: Object.freeze({ noyau: SURFACES_DU_NOYAU }), survit: true });

/** Les droits d'un hôte qui lit le module commun des hôtes (`hote`) : ceux d'un hôte, plus `hote`. */
const DROITS_DES_HOTES = Object.freeze({ ...DROITS_D_HOTE, importe: Object.freeze([...DROITS_D_HOTE.importe, 'hote']) });

const dictionnaireFige = (champs) => Object.freeze(Object.assign(Object.create(null), champs));

/** Les droits d'un projet (#4903 H3) : ceux des hôtes (`DROITS_DES_HOTES`), sans `scenes`. */
export const DROITS_D_UN_PROJET = dictionnaireFige({
  ...DROITS_DES_HOTES,
  importe: Object.freeze(DROITS_DES_HOTES.importe.filter((z) => z !== 'scenes')),
  portes: dictionnaireFige(DROITS_DES_HOTES.portes),
});

const AUCUNE_OUVERTURE = dictionnaireFige({});
const OUVERTURES_DES_PROJETS = dictionnaireFige({
  'projets/jeu-de-role': dictionnaireFige({ data: 5007, schemas: 5007, scenes: 5007 }),
});
const LIGNES_DE_PROJET = new WeakSet();

/** Un projet déclare ses données et ses gestes à une famille de pages. Aucun rendu interne de l'hôte
 *  n'est importable, même via un autre chemin, une réexportation ou un import dynamique. Un projet d'affichage `godot`
 *  écrit aussi ses propres maquettes (`projets/<projet>/cibles/maquettes/`, `ecransDesMaquettes`, #5022) sur les modules
 *  de support du commun qu'elles importent : la compagnie, ses éléments et ses fenêtres, la séance, et le format d'un état. MyEdO/game#5236 */
const PORTES_D_AFFICHAGE = dictionnaireFige({
  pions: Object.freeze(['pageDeCampagne', 'choixDeCampagne', 'partieDeGestion', 'pageDAtelier', 'pageDAtelierDeVille', 'pageDAventure', 'compositionDAventure']
    .map((nom) => `hotes/pions/${nom}.ts`)),
  godot: Object.freeze(['hotes/godot/pont/entree.ts', 'hotes/godot/lot-de-recettes.mjs',
    ...['compagnie', 'dome', 'elements', 'maquette', 'systeme'].map((nom) => `hotes/godot/cibles/propositions/sources/maquettes/${nom}.ts`)]),
});

/** La ligne du projet de dossier `dossier` (#4903 H3) : les droits d'un projet, ses affichages et ses ouvertures
 *  historiques. Seule une ouverture retire la porte de la zone. */
export function ligneDeProjet(dossier, declarations = {}) {
  if (typeof dossier !== 'string' || arguments.length > 2 || declarations === null
    || Object.getPrototypeOf(declarations) !== Object.prototype
    || Reflect.ownKeys(declarations).some((cle) => cle !== 'affichages' && cle !== 'outillage')) {
    throw new TypeError(`ligneDeProjet(${typeof dossier === 'string' ? dossier : '?'}) attend les options affichages et outillage`);
  }
  const { affichages = [], outillage } = declarations;
  const affichagesDeclares = Object.freeze([...affichages]);
  const ouvertures = OUVERTURES_DES_PROJETS[dossier] ?? AUCUNE_OUVERTURE;
  const ouvertes = Object.keys(ouvertures);
  const ligne = dictionnaireFige({
    ...DROITS_D_UN_PROJET,
    dossier,
    importe: Object.freeze([...new Set([...DROITS_D_UN_PROJET.importe, ...affichagesDeclares, ...ouvertes])]),
    portes: dictionnaireFige(Object.fromEntries([
      ...Object.entries(DROITS_D_UN_PROJET.portes ?? {}).filter(([z]) => !ouvertes.includes(z)),
      ...affichagesDeclares.map((z) => [z, PORTES_D_AFFICHAGE[z] ?? Object.freeze([])]),
    ])),
    ...(outillage && { outillage: Object.freeze({ ...outillage }) }),
    affichages: affichagesDeclares,
    ouvertures,
  });
  LIGNES_DE_PROJET.add(ligne);
  return ligne;
}

/** La ligne est-elle issue du constructeur de ce module ? */
export const estLigneDeProjet = (ligne) => LIGNES_DE_PROJET.has(ligne);

export const COUCHES = Object.freeze({
  lib: { importe: [], survit: true },
  geometry: { importe: [], survit: true },
  i18n: { importe: [], survit: true },
  engine: { importe: ['data', 'schemas', ...FEUILLES], survit: true },
  data: {
    importe: ['engine', 'schemas', ...FEUILLES],
    survit: true,
    outillage: { 'src/data/specsNommees.testkit.ts': ['scripts/guards/lib/stock.mjs', 'scripts/data/lib/skillSpecWalk.mjs'] },
  },
  noyau: {
    importe: ['engine', 'data', 'schemas', ...FEUILLES],
    survit: true,
    outillage: { 'src/noyau/noeudsDeTest.testkit.ts': ['scripts/guards/lib/lister.mjs'] },
  },
  schemas: {
    dossier: 'src/data/schemas',
    importe: ['engine', ...FEUILLES],
    survit: true,
    outillage: { 'src/data/schemas/source/corpusForge.testkit.ts': ['scripts/source/prose-source-plugin.mjs'] },
  },
  hote: { ...DROITS_D_HOTE, importe: [...DROITS_D_HOTE.importe, 'data', 'schemas'] },
  texte: { dossier: 'hotes/texte', ...DROITS_DES_HOTES },
  immersion: {
    dossier: 'hotes/immersion', importe: ['noyau', 'kit', ...FEUILLES],
    portes: { noyau: ['src/noyau/index.ts', 'src/noyau/monde/bati/atelierDuMonde.ts', 'src/noyau/monde/bati/dessinsServis.ts'] },
    survit: true, paquets: ['three'],
  },
  pions: {
    dossier: 'hotes/pions', importe: ['hote', 'kit', 'immersion', ...FEUILLES], survit: true,
    portes: { immersion: ['hotes/immersion/immersion.ts'] },
    outillage: {
      'hotes/pions/immersion/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/compendium/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/editeur/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/galerie/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/decors/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/avant-apres/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'hotes/pions/plateaux/construire.mjs': ['scripts/web/construire-une-page.mjs', 'scripts/source/projetLivre.mjs'],
    },
  },
  kit: { dossier: 'hotes/kit', importe: [], types: ['hote'], survit: true, outillage: { 'hotes/kit/construire.mjs': ['scripts/web/construire-une-page.mjs'] } },
  godot: {
    dossier: 'hotes/godot',
    ...DROITS_DES_HOTES,
    importe: [...DROITS_DES_HOTES.importe, 'kit'],
    outillage: {
      'hotes/godot/construire.mjs': ['scripts/entree-d-hote.mjs', 'scripts/web/options-de-vite.mjs', 'scripts/guards/lib/ecritureJsonAtomique.mjs', 'scripts/guards/lib/fileBornee.mjs', 'scripts/guards/lib/lister.mjs', 'scripts/recette/relayLocal.mjs', 'scripts/test/verrou.mjs'],
      'hotes/godot/avis.mjs': ['scripts/guards/lib/lister.mjs'],
      'hotes/godot/asset/charger.mjs': ['scripts/entree-d-hote.mjs'],
      'hotes/godot/asset/evaluer.mjs': ['scripts/test/partition.mjs'],
      'hotes/godot/asset/importer.ts': ['scripts/guards/lib/ecritureJsonAtomique.mjs'],
      'hotes/godot/asset/release.ts': ['scripts/guards/lib/ecritureJsonAtomique.mjs'],
      'hotes/godot/etalons.mjs': ['scripts/guards/lib/fileBornee.mjs', 'scripts/recette/ecart.mjs', 'scripts/recette/lib.mjs', 'scripts/recette/navigateur.mjs'],
      'hotes/godot/lot-de-recettes.mjs': ['scripts/guards/lib/fileBornee.mjs'],
      'hotes/godot/parcours/editeur/': ['scripts/guards/lib/projetsLivres.mjs', 'scripts/qc/lib/pngEncode.mjs'],
      'hotes/godot/parcours/vision.mjs': ['scripts/qc/lib/pngDecode.mjs'],
      'hotes/godot/pilotage/': ['scripts/recette/lib.mjs'],
      'hotes/godot/pilotage/seance.mjs': ['scripts/docs/lib/cibles-registres.mjs', 'scripts/guards/lib/projetsLivres.mjs'],
      'hotes/godot/planches.mjs': ['scripts/qc/lib/pngDecode.mjs', 'scripts/qc/lib/pngEncode.mjs'],
      'hotes/godot/servir.d.mts': ['scripts/source/porteDuSource.mjs'],
      'hotes/godot/servir.mjs': ['scripts/guards/lib/projetsLivres.mjs', 'scripts/source/projetLivre.mjs', 'scripts/source/porteDuSource.mjs', 'scripts/source/prose-source-plugin.mjs', 'scripts/guards/lib/ecritureJsonAtomique.mjs', 'scripts/docs/lib/cibles-registres.mjs', 'scripts/test/verrou.mjs', 'scripts/web/declarationsDeVille.mjs'],
    },
    paquetsDOutillage: { 'hotes/godot/asset/evaluateur/': ['three'] },
  },
  roguelite: ligneDeProjet('projets/roguelite', {
    affichages: ['pions'],
    outillage: {
      'projets/roguelite/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'projets/roguelite/recette/commun.mjs': ['scripts/recette/navigateur.mjs'],
      'projets/roguelite/recette/images.mjs': ['scripts/recette/ecart.mjs'],
      'projets/roguelite/catalogue.ts': ['scripts/docs/lib/tableauMarkdown.mjs'],
    },
  }),
  'jeu-de-role': ligneDeProjet('projets/jeu-de-role', {
    affichages: ['pions', 'godot'],
    outillage: {
      'projets/jeu-de-role/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'projets/jeu-de-role/suites/projetsLivres.testkit.ts': ['scripts/guards/lib/projetsLivres.mjs'],
    },
  }),
  malepierre: ligneDeProjet('projets/malepierre', {
    affichages: ['pions'],
    outillage: { 'projets/malepierre/construire.mjs': ['scripts/web/construire-une-page.mjs'] },
  }),
  chroniques: ligneDeProjet('projets/chroniques', {
    affichages: ['pions'],
    outillage: { 'projets/chroniques/construire.mjs': ['scripts/web/construire-une-page.mjs'] },
  }),
  'atelier-pnj': ligneDeProjet('projets/atelier-pnj', {
    affichages: ['pions'],
    outillage: { 'projets/atelier-pnj/construire.mjs': ['scripts/web/construire-une-page.mjs', 'scripts/source/projetLivre.mjs'] },
  }),
  ubersreik: ligneDeProjet('projets/ubersreik', {
    affichages: ['pions'],
    outillage: { 'projets/ubersreik/construire.mjs': ['scripts/web/construire-une-page.mjs'] },
  }),
  lustrie: ligneDeProjet('projets/lustrie', {
    affichages: ['pions'],
    outillage: {
      'projets/lustrie/construire.mjs': ['scripts/web/construire-une-page.mjs'],
      'projets/lustrie/enNode.mjs': ['scripts/entree-d-hote.mjs'],
      'projets/lustrie/recette/commun.mjs': ['scripts/recette/navigateur.mjs'],
      'projets/lustrie/catalogue.ts': ['scripts/docs/lib/tableauMarkdown.mjs'],
    },
  }),
  'atelier-des-villes': ligneDeProjet('projets/atelier-des-villes', {
    affichages: ['pions'],
    outillage: { 'projets/atelier-des-villes/construire.mjs': ['scripts/web/construire-une-page.mjs'] },
  }),
  scenes: {
    importe: ['noyau', 'data', 'schemas', 'engine', ...FEUILLES],
    survit: true,
  },
  racine: {
    dossier: 'src',
    importe: '*',
    survit: true,
    outillage: {
      'src/compendiumJoue.testkit.ts': ['scripts/guards/lib/editabiliteDesChamps.mjs', 'scripts/source/prose-source-plugin.mjs'],
      'src/ecrituresJouees.testkit.ts': ['scripts/guards/lib/editabiliteDesChamps.mjs', 'scripts/source/prose-source-plugin.mjs'],
      'src/formulaireJoue.testkit.ts': ['scripts/guards/lib/editabiliteDesChamps.mjs'],
    },
  },
});

/** `z` est-il une zone de la table ? Clé PROPRE seulement : `constructor` ou `__proto__` n'en sont pas. */
export const estZone = (z) => typeof z === 'string' && Object.hasOwn(COUCHES, z);

/** Le dossier de la zone `z`, relatif à la racine du dépôt : `src/<z>` sauf déclaration. */
export const dossierDe = (z) => COUCHES[z].dossier ?? `src/${z}`;

/** Les dossiers de premier niveau dont chaque dossier est une zone (#4903 H3) : les affichages, les projets. */
const RACINES_PAR_DOSSIER = Object.freeze(['hotes', 'projets']);

/** Les dossiers de premier niveau du dépôt qui portent une zone (`src`, `hotes`, `projets`). */
export const RACINES_DES_ZONES = Object.freeze([...new Set([...Object.keys(COUCHES).map((z) => dossierDe(z).split('/')[0]), ...RACINES_PAR_DOSSIER])]);


/** Les hôtes du noyau (#2898, #4903 H3) : les zones bâties sur les droits d'un hôte ou d'un projet, celles dont la ligne
 *  importe chaque zone des droits d'un projet (`DROITS_D_UN_PROJET`) autre qu'elle-même. */
export const HOTES_DU_NOYAU = Object.freeze(Object.keys(COUCHES).filter((z) => {
  const { importe } = COUCHES[z];
  return importe !== '*' && DROITS_D_UN_PROJET.importe.every((v) => v === z || importe.includes(v));
}));

/** Les dossiers des zones déclarées d’une garde de corpus, issus de `COUCHES` (#3556). La zone `racine` ne
 *  désigne pas un dossier à parcourir séparément. */
export function porteeDeGarde(zones) {
  return Object.freeze(zones.map((z) => {
    if (!estZone(z) || z === 'racine') throw new Error(`porteeDeGarde : « ${z} » ne désigne pas une zone de corpus`);
    return dossierDe(z);
  }));
}

/** Les zones à dossier propre, du plus long dossier au plus court : un dossier imbriqué se lit avant son parent. */
const PAR_DOSSIER = Object.keys(COUCHES).filter((z) => z !== 'racine').map((z) => [dossierDe(z), z]).sort(([a], [b]) => b.length - a.length);

/** La zone d'un chemin RELATIF à la racine du dépôt : celle dont le chemin est sous le dossier (`dossierDe`), `racine`
 *  pour un fichier posé à même `src/`, `null` hors des racines des zones (`RACINES_DES_ZONES`). Un dossier sans ligne
 *  rend son dossier, qui n'est jamais une zone, pour que `murs/zone` le nomme : `src/<segment>` (`src/godot/` et
 *  `src/racine/` compris, dont le nom est celui d'une zone d'un autre dossier), `hotes/<segment>` ou
 *  `projets/<segment>` ; un fichier posé à même `hotes/` ou `projets/` rend cette racine. PURE. */
export function zoneDe(rel) {
  const chemin = cheminPosix.normalize(rel.split('\\').join('/'));
  const zone = PAR_DOSSIER.find(([d]) => chemin === d || chemin.startsWith(`${d}/`));
  if (zone) return zone[1];
  const segments = chemin.split('/');
  if (segments.length < 2) return null;
  if (segments[0] === 'src') return segments.length === 2 ? 'racine' : `src/${segments[1]}`;
  if (!RACINES_PAR_DOSSIER.includes(segments[0])) return null;
  return segments.length === 2 ? segments[0] : `${segments[0]}/${segments[1]}`;
}

/** `z` est-il un projet : une zone dont le dossier est sous `projets/` (#4903 H3) ? */
export const estProjet = (z) => estZone(z) && dossierDe(z).startsWith('projets/');

/** Les zones de code de jeu hors du moteur et du noyau que jugent les gardes du code aiguillé par un id de catalogue
 *  (#6056) : le commun des hôtes (`hote`), les hôtes TypeScript (`pions`, `immersion`, `texte`) et chaque projet. */
export const ZONES_HOTES_ET_PROJETS = Object.freeze(['hote', 'pions', 'immersion', 'texte', ...Object.keys(COUCHES).filter(estProjet)]);

/** La zone `vers` est-elle fermée à la zone `de` parce qu'elle est un projet, et `de` une autre zone (#4903 H3) ? Ni
 *  `importe: '*'`, ni une ligne, ni une suite ne l'ouvrent. PURE. */
export const fermeParLeProjet = (de, vers) => estProjet(vers) && de !== vers;

/** Les zones que `de` importe librement, et celles qu'elle ne lit qu'en type ; un projet n'en est jamais
 *  (`fermeParLeProjet`). */
export function ouvertes(de) {
  const { importe, types = [] } = COUCHES[de];
  const ouverte = (z) => z !== de && !fermeParLeProjet(de, z);
  return { libres: (importe === '*' ? Object.keys(COUCHES) : importe).filter(ouverte), enType: types.filter(ouverte) };
}

/** Le verdict d'un arc de la zone `de` vers la zone `vers` : `null` s'il est ouvert, sinon ce qui le
 *  ferme — `'execution'` (un type passerait) ou `'type'` (fermé même pour un type) ; un projet est fermé à toute autre
 *  zone (`fermeParLeProjet`). */
export function fermeture(de, vers, typeSeul) {
  if (!estZone(de) || de === vers) return null;
  if (fermeParLeProjet(de, vers)) return 'type';
  const zone = COUCHES[de];
  if (zone.importe === '*' || zone.importe.includes(vers)) return null;
  if ((zone.types ?? []).includes(vers)) return typeSeul ? null : 'execution';
  return 'type';
}

/** La zone `de` ferme-t-elle la zone `vers` à ses instruments et à la clôture de ses modules : `de` survit à la bascule
 *  (`survit`) et `vers`, zone de la table, n'y survit pas (#3058, #3337) ? Une cible hors de la table ne ferme rien. PURE. */
export const fermeParLaSurvie = (de, vers) => estZone(de) && COUCHES[de].survit === true && estZone(vers) && COUCHES[vers].survit !== true;

/** La clé d'outillage `cle` couvre-t-elle le chemin `rel` (relatif à la racine) : finie par `/`, `rel` est sous ce
 *  dossier ; sinon, `rel` est ce fichier. PURE. */
export const couvre = (cle, rel) => (cle.endsWith('/') ? rel.startsWith(cle) : rel === cle);

/** Les valeurs déclarées pour `rel` dans la table d'outillage `table` (`outillage`, `paquetsDOutillage`) : celles de
 *  chaque clé qui le couvre (`couvre`). */
const declarePour = (table, rel) => Object.entries(table ?? {}).flatMap(([cle, valeurs]) => (couvre(cle, rel) ? valeurs : []));

/** Le module hors des zones `cibleRel` est-il ouvert à `importeurRel` (chemins relatifs à la racine) : un outillage
 *  de la zone `de` (`outillage`) qui le déclare ? */
export const horsZoneOuvert = (de, importeurRel, cibleRel) => estZone(de) && declarePour(COUCHES[de].outillage, importeurRel).includes(cibleRel);

/** Le paquet `paquet` est-il ouvert à `importeurRel` (chemin relatif à la racine) : un outillage de la zone `de`
 *  (`paquetsDOutillage`) le contient et le déclare ? */
const paquetDOutillage = (de, paquet, importeurRel) => importeurRel !== undefined && declarePour(COUCHES[de].paquetsDOutillage, importeurRel).includes(paquet);

/** L'outillage de la zone `de` (clé de `paquetsDOutillage`) que l'arc de `importeurRel` vers `cibleRel` (chemins
 *  relatifs à la racine) atteint du dehors : la cible est sous lui, l'importeur hors de lui ; `null` sinon. PURE. */
export const outillageAtteint = (de, importeurRel, cibleRel) => (estZone(de)
  ? Object.keys(COUCHES[de].paquetsDOutillage ?? {}).find((cle) => couvre(cle, cibleRel) && !couvre(cle, importeurRel)) ?? null
  : null);

/** Un droit de production appartient au membre qui charge le paquet, dans une zone accessible depuis la racine. */
function paquetDeProduction(de, paquet, membreRel) {
  const zone = membreRel === undefined ? de : zoneDe(membreRel);
  if (!estZone(zone) || !COUCHES[zone].paquets?.includes(paquet)) return false;
  const accessibles = new Set([de]);
  for (const z of accessibles) {
    if (z === zone) return true;
    for (const cible of ouvertes(z).libres) accessibles.add(cible);
  }
  return false;
}

/** En clôture, l'outillage est celui de la racine et le droit de production celui du membre. */
export const paquetFerme = (de, paquet, importeurRel, membreRel = importeurRel) => estZone(de) && COUCHES[de].survit === true && PAQUETS_DE_L_HOTE_WEB.includes(paquet)
  && !paquetDOutillage(de, paquet, importeurRel) && !paquetDeProduction(de, paquet, membreRel);

/** Le module d'un chemin RELATIF à la racine, sans extension de script ni `index` final : `src/noyau/index.ts`,
 *  `src/noyau/index` et `src/noyau` désignent le même module. PURE. */
const moduleDe = (rel) => rel.replace(/\.(?:[cm]?[jt]sx?)$/, '').replace(/\/index$/, '');

/** Les portes que la zone `de` impose vers la zone `vers` quand l'arc vise `cibleRel` (chemin relatif à la racine) :
 *  `null` si `de` n'en déclare aucune vers `vers` ou si l'arc passe l'une d'elles, sinon les modules des portes. */
export function porteManquee(de, vers, cibleRel) {
  const portes = estZone(de) && COUCHES[de].portes ? COUCHES[de].portes[vers] : undefined;
  if (portes === undefined || portes.some((porte) => moduleDe(cibleRel) === moduleDe(porte))) return null;
  return portes;
}
