/**
 * LA PROJECTION DE L'ÉTAT D'UNE PARTIE (#2898, plan v3 « La forme » ; #2928 M-i), commune aux hôtes du noyau : ce
 * qu'une vue montre, lu champ par champ par les lecteurs de la surface du noyau (`../noyau/index`), chaque liste
 * tranchée aux bornes que l'hôte fixe (`BornesDeLaProjection`), les cases atteignables au tour de l'actif, et ce que le
 * clic du champ désigne (`Designation`). Aucune
 * règle ne se calcule ici : un champ est un lecteur du noyau, ou un champ de l'état lu tel quel (provenance :
 * `scripts/docs/build-hote-texte.mjs`). Chaque champ est une donnée, que chaque hôte met en forme à sa façon.
 */
import { aretesConnues } from './aretesConnues';
import { batisConnus } from './batisEnVue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { depuisBase64 } from '../lib/base64';
import { dansLeContour } from '../geometry/contour';
import { HAUTEUR_D_ARETE, TH, TW } from '../geometry/iso';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { listeEt, t } from '../i18n';
import { texteDeLaRevelation } from './journalDesRevelations';
import { banniereDe } from './campDuCombattant';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { avecSigne } from '../lib/avecSigne';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import {
  butsAuSol,
  casesDuDeploiement,
  casesDuPiege,
  combattantsAPlacer,
  activeCombatant,
  humanizeRefus,
  refusDeSesTirs,
  isStructure,
  ambientScalar,
  campaignStart,
  CLIC_DU_CHAMP,
  enTeteDuPorteur,
  offreArmee,
  mouvementDuTour,
  corpsQuiPorte,
  pointsDuCorps,
  echelleDe,
  sceneMetresPerTile,
  fenetreDuJeu,
  etatDeLaBarre,
  offresDeLActif,
  validTargets,
  verbeDeJetDe,
  cleDuGeste,
  endTurnArmed,
  gestesDExploration,
  gestesDuMobileDuTour,
  apercuDuPreview,
  apercuSurLaCible,
  chancesDuCoupVise,
  pourcentDit,
  couvertDeLApercu,
  jetsEnVue,
  consequencesDeLEtape,
  capDuGroupe,
  meneurDuMonde,
  stepInteraction,
  casesDeLaPose,
  armedIntentPortee,
  porteesDuTour,
  tileFromKey,
  blocDuCamp,
  blocDuGroupe,
  blocEnTete,
  issueEnVue,
  fermeturesDeLaFenetre,
  combattantEnVue,
  consigneDuCiblage,
  nomEnVue,
  porteurEnVue,
  porteurParId,
  voyageEnVue,
  carteEnVue,
  mondeEnVue,
  recitEnVue,
  reposEnVue,
  marchandEnVue,
  departEnVue,
  interludeEnVue,
  marcheEnVue,
  siteEnVue,
  catalogueDu,
  conversationEnVue,
  toDate,
  dayPhase,
  couvercleDuGroupe,
  casesDuGroupe,
  plancherPresent,
  buildRoofs,
  capsSolid,
  capsSolidDirect,
  DECK_THICKNESS_M,
  hauteurLibreSousLaVoute,
  memoByRef,
  rectJouable,
  visionDuMonde,
  type Scene,
  type Catalogue,
  marquesDuCombattant,
  sourcesDesSoinsTenus,
  type MarqueDEtat,
  isOutOfAction,
  type Combatant,
  type GesteDuNoyau,
  type Jeu,
  contourDeLaPart,
  distanceEnMots,
  entreesDeLaVue,
  regardsDuGroupe,
  solDuTour,
  solEnVue,
  touchesDeLaPose,
  zoneEnPose,
  zoneSousLeCurseur,
  zonesQuiDurentEnVue,
  type CheminVise,
  type PartDeZone,
  type SolDuTour,
  type ZoneVisee,
  type Offre,
  type Pt,
  COUCHES_DE_PAYSAGE,
  type RaisonDuRefus,
  presencesRevelees,
  iconeDeLObjet,
  type IconId,
} from '../noyau/index';
import { NOM_DE_VERBE } from './verbes.generated';
import {
  type Apercu,
  type BornesDeLaProjection,
  type CaseEnVue,
  type CombattantProjete,
  type EntiteProjetee,
  type EtapeProjetee,
  type EtatPourLaProjection,
  type FaceEnVue,
  type NappeAuSol,
  type OffreEnVue,
  type Projection,
  proprietaireDeLaFenetre,
  type SolEnVue,
  type TerrainEnVue,
} from './formesDeLaProjection';
import { actifEnVue, cleDeLaCase, combattant, combattantsTries, entitesConnues, formesDeLaScene, horsCarteEnVue, horsCombat } from './figurinesEnVue';

/** Le terrain en vue retenu par scène, d'une partie branchée à l'autre, rebâti quand le masque du regard, ses toits levés, celui de la
 *  vision, ses décors connus, le palier de sa lumière, ses buts au sol, le catalogue ou la bibliothèque changent. */
const terrainRetenu = memoParIdentiteEtDeps<Scene, TerrainEnVue>();

const terrainLibreRetenu = memoParIdentiteEtDeps<object, TerrainEnVue>(memoByRef);
const terrainAuSolRetenu = memoParIdentiteEtDeps<TerrainEnVue, TerrainEnVue>();

/** Le sol de la scène libre `scene` sur `etat` (`SolEnVue`) et ce dont il dépend, écrit en JSON. */
function solDeLaScene(etat: EtatPourLaProjection, scene: Scene, cat: Catalogue): { cle: string; sol: SolEnVue } {
  const yeux = regardsDuGroupe(scene, etat, cat), { voile, ...lumiere } = entreesDeLaVue(etat, cat);
  const auSol = (cases: readonly PartDeZone[], couleur: string | null) => cases.map((c): NappeAuSol => ({ contour: contourDeLaPart(c), z: c.z ?? 0, couleur }));
  const nappes = [...zonesQuiDurentEnVue(etat).flatMap((z) => auSol(z.cases, z.couleur)), ...auSol(etat.actorAoe?.cases ?? [], null)];
  return { cle: JSON.stringify([yeux, lumiere, voile, nappes]), sol: { nappes, vu: (z) => solEnVue(scene, yeux, lumiere, voile.fumee, z, cat) } };
}

/** Le terrain sans case de la scène libre `scene`, son `libre` le même objet tant que son bâti et ses décors ne changent
 *  pas, sous les drapeaux de la scène et avec ce que montre son sol (`solDeLaScene`). */
function terrainLibre(etat: EtatPourLaProjection, scene: Scene, cat: Catalogue): TerrainEnVue {
  const terrain = terrainLibreRetenu(scene.emprises ?? scene.layers, [scene.batiments, scene.quais, scene.pontons, scene.fleuve, scene.layers, cat, ...scene.entities.filter((e) => e.kind === 'prop')], () => ({
    w: 0, h: 0, metresParCase: sceneMetresPerTile(scene), cases: [], appareils: {}, cretes: [], montants: [], hauteursParCouche: {}, coques: [], parLeMonde: [],
    aretes: [], motifs: {}, decors: [], buts: [], toits: [], batis: [], palier: ambientScalar(scene, etat.gameTime, etat.lightLevel, cat), lueurs: [],
    horsCarte: horsCarteEnVue(null, cat), zoneJouable: { x: 0, y: 0, w: 0, h: 0 }, libre: { ...etat, catalogue: cat },
  }));
  const { cle, sol } = solDeLaScene(etat, scene, cat);
  return terrainAuSolRetenu(terrain, [scene.flags, cle], () => ({ ...terrain, drapeaux: scene.flags, sol }));
}

/** Les cases des pions que l'écran pose sur le plateau : le groupe (`casesDuGroupe`), et les autres, chaque combattant
 *  posé en vue (`combattantEnVue`) qui n'est pas une structure (`isStructure`) et chaque entité connue qui n'est pas un décor (`entitesConnues`).
 *  MyEdO/game#6476 MyEdO/game#6953 */
const casesDesPions = (etat: EtatPourLaProjection): { groupe: Pt[]; autres: Pt[] } => ({
  groupe: casesDuGroupe(etat),
  autres: [
    ...(etat.battle?.combatants ?? []).flatMap((c) => (c.pos && !isStructure(c) && combattantEnVue(etat, c) ? [{ x: c.pos.x, y: c.pos.y, z: c.pos.z ?? 0 }] : [])),
    ...entitesConnues(etat).flatMap(({ genre, pos: [x, y, z] }) => (genre === 'prop' ? [] : [{ x, y, z }])),
  ],
});

/** L'icône d'un lieu qui reste à fouiller. */
const A_FOUILLER = 'interface/rechercher' satisfies IconId;

/** Le milieu des cases `cases`, à la plus haute de leurs couches. */
const milieuDes = (cases: readonly Pt[]): [x: number, y: number, z: number] =>
  [cases.reduce((n, p) => n + p.x, 0) / cases.length, cases.reduce((n, p) => n + p.y, 0) / cases.length, Math.max(...cases.map((p) => p.z ?? 0))];

/** Les lots d'objets qui restent au fond des cases `cases`, un par case où nul décor ne se dresse, étalés du bord au bord ; en sortir un laisse les autres
 *  à leur place. */
function auFondDe(etat: EtatPourLaProjection, cases: readonly Pt[], cat: Catalogue): TerrainEnVue['buts'][number]['objets'] {
  const lots = etat.battle?.scenario?.fond?.lots ?? [];
  const libres = cases.filter((p) => !etat.scene!.entities.some((e) => e.kind === 'prop' && e.pos.x === p.x && e.pos.y === p.y && (e.z ?? 0) === (p.z ?? 0)));
  const places = [0, 1].flatMap((reste) => libres.filter((_, i) => i % 2 === reste));
  return lots.slice(-places.length).map((lot, i, { length }) => {
    const { x, y, z = 0 } = places[length - 1 - i];
    return { icone: iconeDeLObjet(lot[0], cat), pos: [x, y, z], auFond: true };
  });
}

/** Les buts au sol de la bataille de `etat` (`butsAuSol`), au bloc qui en a l'avantage (`blocEnTete`), lu de celui du groupe (`blocDuGroupe`), et les pièges que celui-ci connaît. */
export const butsEnVue = (etat: EtatPourLaProjection): TerrainEnVue['buts'] => {
  const cat = catalogueDu(etat);
  const pieges = (etat.battle?.zones ?? []).filter((z) => z.piege?.connus.some((camp) => blocDuCamp(etat.battle!, camp) === blocDuGroupe(etat))).map((z): TerrainEnVue['buts'][number] => ({
    objets: [], cases: z.tiles.map((p) => [p.x, p.y, p.z ?? 0]), nom: z.label, camp: blocDuCamp(etat.battle!, z.piege!.camp) === blocDuGroupe(etat) ? 'groupe' : 'ennemis', banniere: null,
  }));
  return (etat.battle ? butsAuSol(etat, etat.battle.victoryCondition, etat.battle, etat.scene, cat) : []).map(({ cases, nom, debout, arrivee, objet, aFouiller, fond, personne }): TerrainEnVue['buts'][number] => {
    const camp = arrivee?.camp ?? blocEnTete(debout), auSol = objet && etat.objetsAuSol[objet.entityId]?.find((o) => o.uid === objet.key);
    const icone = auSol ? iconeDeLObjet(auSol, cat) : aFouiller ? A_FOUILLER : null;
    return {
      objets: fond ? auFondDe(etat, cases, cat) : icone ? [{ icone, pos: milieuDes(cases) }] : [],
      cases: cases.map((p) => [p.x, p.y, p.z ?? 0]), nom: personne ? null : nom ?? null,
      camp: camp ? (blocDuCamp(etat.battle!, camp) === blocDuGroupe(etat) ? 'groupe' : 'ennemis') : null, banniere: camp ? banniereDe(etat, camp) : null,
    };
  }).concat(pieges);
};

/** La hauteur du buste d'un corps au-dessus de ses pieds, en mètres. */
const BUSTE_M = 1.2;

/** Les nappes de toit de `scene` (`RoofEl.key`) que le plateau dresserait devant un membre du groupe, dont `groupe` donne les cases : celles du corps de bâtiment (`RoofEl.bodyId`) dont une
 *  face couvre à l'écran ses pieds ou son buste. MyEdO/game#5004 */
function toitsDevant(scene: Scene, groupe: readonly Pt[], cat: Catalogue): string[] {
  const { toits, hauteursParCouche } = formesDeLaScene(scene, cat), metresParCase = sceneMetresPerTile(scene);
  const aLEcran = (x: number, y: number, hM: number) => ({ x: (x - y) * (TW / 2), y: (x + y) * (TH / 2) - (hM * HAUTEUR_D_ARETE) / metresParCase });
  const vus = groupe.flatMap(({ x, y, z = 0 }) => [0, BUSTE_M].map((hM) => aLEcran(x, y, hauteursParCouche[z][y * scene.dimensions.w + x] + hM)));
  const couvre = ({ sommets }: FaceEnVue) => {
    const face = sommets.map((s) => aLEcran(...s));
    return vus.some((p) => dansLeContour(p, face));
  };
  const corps = new Set(toits.filter(({ faces }) => faces.some(couvre)).map((t) => t.corps));
  return toits.flatMap((t) => (corps.has(t.corps) ? [t.cle] : []));
}

/** Le terrain que le groupe connaît (`TerrainEnVue`) d'un regard de biais, dégagé au-dessus de chacun de ses
 *  pions (`casesDesPions`), le groupe et les autres : les cases hors de `couvercleDuGroupe` (MyEdO/game#6953), les toits que ne lève ni `buildRoofs` (`roofOccupied`) ni un membre du groupe qu'ils cacheraient (`toitsDevant`), puisqu'un pion se pose par-dessus le
 *  plateau. Le même objet tant que ce que le groupe en connaît ne change pas : les cases retirées, les toits levés,
 *  celui de la vision (`VisionDuMonde.masque`, 0 inconnue, 128 explorée, 255 vue), les décors connus, le palier de la
 *  lumière, les buts au sol de la bataille (`butsEnVue`) et le catalogue de l'état (`catalogueDu`). Une scène au déplacement libre n'en calcule rien (`terrainLibre`). */
export function terrainEnVue(etat: EtatPourLaProjection): TerrainEnVue {
  const scene = garanti(etat.scene, 'scene', 'scène du terrain en vue');
  const cat = catalogueDu(etat);
  if (scene.deplacement === 'libre') return terrainLibre(etat, scene, cat);
  const { groupe, autres } = casesDesPions(etat);
  const pions = [...groupe, ...autres];
  const retirees = couvercleDuGroupe(scene, groupe, cat, autres);
  const leves = [...new Set([...buildRoofs(scene, { allies: pions }, cat).flatMap((r) => (r.roofOccupied ? [r.key] : [])), ...toitsDevant(scene, groupe, cat)])].sort();
  const { masque } = visionDuMonde({ ...etat, scene });
  const connus = entitesConnues(etat).filter((e) => e.genre === 'prop');
  const palier = ambientScalar(scene, etat.gameTime, etat.lightLevel, cat);
  const buts = butsEnVue(etat);
  return terrainRetenu(scene, [[...retirees].sort().join('|'), leves.join('|'), masque, JSON.stringify(connus), palier, JSON.stringify(buts), cat, versionDeLaBibliotheque()], () => terrainConnu(scene, (x, y, z) => retirees.has(`${x},${y},${z}`), new Set(leves), depuisBase64(masque), connus, palier, buts, cat));
}

/** Le terrain entier, dégagé au-dessus des deux camps et le long de leurs déplacements, y compris les
 *  planchers sans pièce ni corps de bâtiment. MyEdO/game#8159 */
export function terrainDuSpectateur(etat: EtatPourLaProjection, chemin: readonly Pt[]): TerrainEnVue {
  const scene = garanti(etat.scene, 'scene', 'scène du spectateur');
  const cat = catalogueDu(etat);
  const pions = (etat.battle?.combatants ?? []).flatMap((c) => c.pos && !isStructure(c) ? [c.pos] : []);
  const parcours = [...pions, ...chemin];
  const bas = Math.min(...scene.layers.map((l) => l.z));
  if (parcours.length && parcours.every((p) => (p.z ?? 0) === bas)) {
    return terrainRetenu(scene, ['spectateur', bas, cat, versionDeLaBibliotheque()], () => terrainDeLaScene(scene, cat, bas));
  }
  const retirees = new Set(couvercleDuGroupe(scene, parcours, cat));
  const { hauteursParCouche } = formesDeLaScene(scene, cat);
  const { w, h } = scene.dimensions;
  const pixelsParMetre = HAUTEUR_D_ARETE / sceneMetresPerTile(scene);
  for (const { x, y, z = 0 } of parcours) {
    const pied = hauteursParCouche[z][y * w + x];
    for (const couche of scene.layers) {
      if (couche.z <= z) continue;
      // La diagonale du pion à l’écran et les deux qui bordent son socle.
      for (let dx = 0; x + dx < w && y + dx - 1 < h; dx++) {
        for (let dy = Math.max(0, dx - 1); dy <= dx + 1 && y + dy < h; dy++) {
          const haut = hauteursParCouche[couche.z][(y + dy) * w + x + dx];
          if (haut <= pied || (dx + dy - 1) * (TH / 2) > (haut - pied) * pixelsParMetre) continue;
          if (plancherPresent(scene, x + dx, y + dy, couche.z, cat)) retirees.add(`${x + dx},${y + dy},${couche.z}`);
        }
      }
    }
  }
  for (const { x, y, z = 0 } of parcours) retirees.delete(`${x},${y},${z}`);
  const leves = [...new Set([...buildRoofs(scene, { allies: parcours }, cat).flatMap((r) => (r.roofOccupied ? [r.key] : [])), ...toitsDevant(scene, parcours, cat)])].sort();
  return terrainRetenu(scene, ['spectateur', [...retirees].sort().join('|'), leves.join('|'), cat, versionDeLaBibliotheque()], () => terrainEntier(scene, cat, undefined, retirees, new Set(leves)));
}

/** Le terrain de `scene` tout en vue, chaque case à sa couche la plus haute, tous ses décors posés compris, sous son éclairage ambiant à l'heure où commence une partie
 *  (`campaignStart`), sous le catalogue `cat` : ce qu'un écran montre d'un lieu hors de la partie. La coupe de l’éditeur
 *  à la couche indiquée retire les autres étages et les toits. */
export function terrainDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus(), couche?: number): TerrainEnVue {
  return terrainEntier(scene, cat, couche, new Set(), new Set());
}

function terrainEntier(scene: Scene, cat: Catalogue, couche: number | undefined, retirees: ReadonlySet<string>, leves: ReadonlySet<string>): TerrainEnVue {
  const { w, h } = scene.dimensions;
  const decors = scene.entities.filter((e) => e.kind === 'prop')
    .map((e): EntiteProjetee => ({ id: e.id, genre: e.kind, nom: e.label ?? null, pos: [e.pos.x, e.pos.y, e.z ?? 0] }));
  const vue = new Uint8Array(2 * scene.layers.length * w * h).fill(255);
  if (couche !== undefined) vue.fill(0, scene.layers.length * w * h);
  return terrainConnu(scene, (x, y, z) => couche !== undefined ? z !== couche : retirees.has(`${x},${y},${z}`), leves, vue, decors, ambientScalar(scene, campaignStart(), null, cat), [], cat);
}

/** Le terrain de `scene` (`TerrainEnVue`) hors des cases `retiree`,
 *  sans les nappes de toit `leves` (`RoofEl.key`), et que connaît le masque de la vision `vue` (ses plans `sol` puis
 *  `toit`, un octet par case de chaque couche : 0 inconnue, 128 explorée, 255 vue), avec ses décors `connus`, sous le
 *  catalogue `cat`. */
function terrainConnu(scene: Scene, retiree: (x: number, y: number, z: number) => boolean, leves: ReadonlySet<string>, vue: Uint8Array, connus: readonly EntiteProjetee[], palier: number, buts: TerrainEnVue['buts'], cat: Catalogue): TerrainEnVue {
  const { w, h } = scene.dimensions;
  const { couches, appareils, cretes: couronnes, montants: dresses, faces, dessins, vifs, pieds, duMonde, toits: nappes, batis: maisons, aretes: toutes, dessinsDArete, lueurs, horsCarte, motifs, coques: dessinees, piedDesCases, hauteursParCouche, parLeMonde, provenance } = formesDeLaScene(scene, cat);
  const duNavire = (navire: string | undefined) => (navire ? { navire } : {});
  const metresParCase = sceneMetresPerTile(scene);
  const caseSous = (x: number, y: number, plafond: number): CaseEnVue | null => {
    let rang = -1;
    scene.layers.forEach(({ z }, r) => {
      if (z < plafond && !retiree(x, y, z) && plancherPresent(scene, x, y, z, cat) && (rang < 0 || z > scene.layers[rang].z)) rang = r;
    });
    const octet = rang < 0 ? 0 : vue[(rang * h + y) * w + x];
    if (octet === 0) return null;
    const { z } = scene.layers[rang];
    const sol = couches.get(z)![y * w + x];
    const montre = { z, ...sol, vue: octet === 255 ? 2 as const : 1 as const, ...duNavire(provenance.cases.get(`${x},${y},${z}`)) };
    const coque = piedDesCases.get(cleDeLaCase(x, y, z));
    if (coque !== undefined || rang === 0 || capsSolidDirect(scene, x, y, z, cat)) return { ...montre, piedM: coque ?? 0, sous: null };
    const sous = caseSous(x, y, z);
    const dalle = sol.hauteurM - DECK_THICKNESS_M;
    return { ...montre, piedM: sous && capsSolid(scene, x, y, z, cat) ? Math.min(dalle, sous.hauteurM + hauteurLibreSousLaVoute(scene, x, y, z, cat)) : dalle, sous };
  };
  const cases = Array.from({ length: w * h }, (_, i) => caseSous(i % w, Math.floor(i / w), Infinity));
  const n = scene.layers.length;
  const toits = nappes.filter(({ cle, couche, cases: [pied] }) => !leves.has(cle) && vue[((n + couche) * h + pied.y) * w + pied.x] > 0);
  const sousUnToit = new Map<string, { z: number; egoutM: number }>();
  for (const { z, egoutM, cases: emprise } of toits) for (const c of emprise) {
    const avant = sousUnToit.get(`${c.x},${c.y}`);
    sousUnToit.set(`${c.x},${c.y}`, { z: Math.max(z, avant?.z ?? -Infinity), egoutM: Math.max(egoutM, avant?.egoutM ?? -Infinity) });
  }
  const montree = (x: number, y: number, z: number) => cases[y * w + x]?.z === z;
  const surplombee = ({ x, y, z }: Required<Pt>) => (cases[y * w + x]?.z ?? -Infinity) > z;
  const coiffee = ({ x, y, z }: Required<Pt>) => (sousUnToit.get(`${x},${y}`)?.z ?? -Infinity) >= z;
  const couverte = (p: Required<Pt>) => surplombee(p) || coiffee(p);
  /** Une case montrée en (x, y), à découvert ou sous un plancher, est-elle `voulue` ? */
  const entrevue = ({ x, y }: Pt, voulue: (c: CaseEnVue) => boolean) => {
    let c = cases[y * w + x];
    while (c && !voulue(c)) c = c.sous;
    return !!c;
  };
  const aretes = aretesConnues(toutes, { cases, w, metresParCase, dessins: dessinsDArete, navires: provenance.aretes, sousUnToit, couverte, entrevue, plancher: (c) => plancherPresent(scene, c.x, c.y, c.z, cat) });
  const decors = [...connus, ...duMonde].map((e) => ({ e, p: { x: e.pos[0], y: e.pos[1], z: e.pos[2] } })).filter(({ p }) => entrevue(p, (c) => c.z === p.z) && !coiffee(p)).map(({ e, p }) => ({ ...e, ...(surplombee(p) ? { surplombe: true as const } : {}), faces: faces.get(e.id) ?? null, dessin: dessins.get(e.id) ?? null, piedM: pieds.get(e.id) ?? 0, ...(vifs.has(e.id) ? { vif: true as const } : {}), ...duNavire(provenance.entites.get(e.id)) }));
  const allumees = lueurs.filter((l) => montree(Math.round(l.x), Math.round(l.y), l.z)).map(({ x, y, rayonCases, couleur }) => ({ x, y, rayonCases, couleur }));
  const coques = dessinees.filter((c) => c.cases.some((p) => montree(p.x, p.y, p.z ?? 0))).map(({ id, centre, hM, fond, dessin }) => ({ id, centre, hM, fond, dessin }));
  const cretes = couronnes.filter((c) => montree(...c.case));
  const montants = dresses.filter((m) => montree(...m.case));
  const batis = batisConnus(maisons, w, cases);
  return {
    w, h, metresParCase, cases, appareils, cretes, montants, batis, hauteursParCouche, coques, parLeMonde, aretes, motifs, decors, lueurs: allumees, horsCarte, zoneJouable: rectJouable(scene), palier,
    buts: buts.map((b) => ({ ...b, cases: b.cases.filter(([x, y, z]) => montree(x, y, z) || (cases[y * w + x] === null && !b.cases.some((c) => c[0] === x && c[1] === y && c[2] < z))) })),
    toits: toits.map(({ cle, couche, cases: [pied], faces: pans, tuile }) => ({ cle, faces: pans, tuile, vue: vue[((n + couche) * h + pied.y) * w + pied.x] === 255 ? 2 as const : 1 as const })),
  };
}

/** Par id de chacun de `combattants`, ses marques durables (`marquesDuCombattant`). */
export const marquesEnVue = (etat: Jeu, combattants: readonly Pick<CombattantProjete, 'id'>[], catalogue?: Catalogue): Record<string, MarqueDEtat[]> =>
  Object.fromEntries(combattants.map((c) => [c.id, marquesDuCombattant(garanti(porteurParId(etat, c.id), c.id, 'porteur des marques'), etat.battle, (id) => porteurParId(etat, id), catalogue, sourcesDesSoinsTenus(etat, c.id))]));

/** L'ordre du tour (`battle.order`) réduit aux combattants en vue (`porteurEnVue`). */
export const ordreEnVue = (etat: Jeu): string[] => (etat.battle?.order ?? []).filter((id) => porteurEnVue(etat, id));

/** Le tour du combat de `etat` : son round, le rang de l'actif en vue (`actifEnVue`) dans l'ordre du tour en vue
 *  (`ordreEnVue`), `null` avant le premier tour ou quand l'actif n'est pas en vue, et le nombre de rangs de cet ordre ;
 *  `null` hors combat. */
export function tourEnVue(etat: Jeu): Pick<NonNullable<Projection['combat']>, 'round' | 'tour' | 'tours'> | null {
  if (!etat.battle) return null;
  const actif = actifEnVue(etat);
  const ordre = ordreEnVue(etat);
  return { round: etat.battle.round, tour: actif ? ordre.indexOf(actif.id) + 1 : null, tours: ordre.length };
}

/** Les gestes de la fenêtre que son jet ferme maintenant (`fermeturesDeLaFenetre`), par leur identité (`cleDuGeste`),
 *  chacun avec sa raison. */
const fermesDe = (etat: Jeu, f: NonNullable<ReturnType<typeof fenetreDuJeu>>): Record<string, RaisonDuRefus> =>
  Object.fromEntries([...fermeturesDeLaFenetre(etat, f)].flatMap(([cle, fermeture]) => (fermeture ? [[cle, { motif: 'jetFerme' as const, fermeture }]] : [])));

/** L'étape de cascade que la fenêtre rend (`fenetreDuJeu`) : son id, son genre, son interaction, les clés de son choix,
 *  ses conséquences quand elle ne porte aucune ligne de jet. */
function etapeDe(etat: Jeu, f: NonNullable<ReturnType<typeof fenetreDuJeu>>): { etape?: EtapeProjetee } {
  if (!f.etape) return {};
  const consequences = consequencesDeLEtape(etat, f.etape);
  return { etape: { id: f.etape.id, genre: f.etape.kind, interaction: stepInteraction(f.etape), choix: (f.etape.options ?? []).map((o) => o.key), ...(consequences.length ? { consequences } : {}) } };
}

/** Les offres de l'actif (`offresDeLActif`, l'énumération que lit la console) : toutes, sa barre ouverte ; les sorties du
 *  ciblage, quand la carte tient la barre sans fenêtre (`fenetreDuJeu`) ; `null` sinon. */
export function offresDuTour(etat: Jeu): Offre[] | null {
  const { forme } = etatDeLaBarre(etat);
  const { battle } = etat;
  const active = battle && activeCombatant(battle);
  if (!active || forme === 'spectatrice' || (forme === 'tenue' && fenetreDuJeu(etat))) return null;
  const offres = offresDeLActif({ active, battle, scene: etat.scene, netMode: etat.net.mode, gameTime: etat.gameTime, state: etat });
  if (forme === 'ouverte') return offres;
  const sorties = offres.filter((o) => o.def.surface === 'interlude' && o.geste);
  return sorties.length ? sorties : null;
}

/** Les offres, une par action, dans l'ordre du registre : ses candidats ouverts comptés ; fermée quand aucun ne
 *  l'ouvre, avec la raison de son premier candidat (loi du refus visible, `offresDeLActif`). */
function offresEnVue(etat: Jeu, offres: readonly Offre[]): OffreEnVue[] {
  const parId = new Map<string, OffreEnVue>();
  for (const o of offres) {
    const refus = o.gate.ok ? null : garanti(o.gate.reason, o.actionId, 'raison du refus de l’offre');
    const vue = parId.get(o.actionId) ?? { id: o.actionId, n: 0, cout: o.cost, economie: o.economie, refus, armee: false, geste: null, candidats: [] };
    const armee = offreArmee(etat, o.def, o.args);
    vue.armee ||= armee;
    if (Object.keys(o.args).length) {
      const nom = o.candidat ?? (o.porteurId === undefined ? undefined : nomEnVue(etat, o.porteurId));
      vue.candidats.push({ nom: garanti(nom, o.actionId, 'nom du candidat de l’offre'), icone: o.icon, ...(o.porteurId === undefined ? {} : { porteur: o.porteurId }), ctx: o.args, geste: o.geste, refus, armee });
    } else {
      vue.geste = o.geste;
      vue.porteur = o.porteurId;
    }
    if (o.gate.ok) {
      vue.n++;
      vue.refus = null;
    }
    parId.set(o.actionId, vue);
  }
  return [...parId.values()];
}

/** Les héros du groupe, le meneur (`meneurDuMonde`) d'abord, les autres dans l'ordre du groupe. */
const herosMeneurDAbord = (etat: Jeu): Combatant[] => {
  const meneur = meneurDuMonde(etat);
  return meneur ? [meneur, ...etat.party.filter((h) => h !== meneur)] : etat.party;
};

const tranche = <T>(liste: readonly T[], n: number): { liste: T[]; enPlus: number } => ({ liste: liste.slice(0, n), enPlus: Math.max(0, liste.length - n) });

/** Les cases que couvre, chacune une fois et jusqu'à son arrivée, le corps qui suit le déplacement de l'aperçu de `b` : celui
 *  de l'actif, ou celui qui le porte (`corpsQuiPorte`, `pointsDuCorps`). */
function casesDuTrajet(etat: EtatPourLaProjection, b: NonNullable<Jeu['battle']>): Apercu['chemin'] {
  const a = b.preview, actif = activeCombatant(b);
  if (!a || !actif || !('path' in a)) return [];
  const cat = catalogueDu(etat);
  const fin = 'dest' in a ? a.dest : a.tile, corps = corpsQuiPorte(b.combatants, actif);
  const arrivee = a.path.findIndex((p) => p.x === fin.x && p.y === fin.y && (p.z ?? 0) === (fin.z ?? 0));
  const cases = a.path.slice(0, arrivee < 0 ? undefined : arrivee + 1).flatMap((p) => pointsDuCorps(etat.scene, corps, p, cat));
  return [...new Map(cases.map(({ x, y, z = 0 }) => [cleDeLaCase(x, y, z), [x, y, z] as Apercu['chemin'][number]])).values()];
}

/** L'aperçu du premier clic (`battle.preview`), `null` sans aperçu ou pour une cible hors de vue pendant
 *  `personneChoisie` ; son couvert, celui de l'aperçu d'attaque (`apercuDuPreview`). */
export function apercuDe(etat: EtatPourLaProjection): Apercu | null {
  const a = etat.battle?.preview;
  if (!a) return null;
  if ('targetId' in a) {
    if (fenetreDuJeu(etat)?.etape?.kind === 'personneChoisie' && !porteurEnVue(etat, a.targetId)) return null;
    const attaque = apercuDuPreview(() => etat);
    return { genre: a.kind, cible: a.targetId, case: null, chemin: casesDuTrajet(etat, etat.battle!), cout: 'cost' in a ? a.cost : null, couvert: attaque ? couvertDeLApercu(attaque) : null };
  }
  return { genre: a.kind, cible: null, case: [a.tile.x, a.tile.y, a.tile.z ?? 0], chemin: casesDuTrajet(etat, etat.battle!), cout: 'cost' in a ? a.cost : null, couvert: null };
}

/** Une case que le champ peint au tour de l'actif : sa zone (`porteesDuTour`, `pose` sous une zone en pose), la case, son coût. */
export interface CaseAtteignable {
  zone: string;
  case: Pt;
  cout: number;
}

/** Les cases que le champ peint au tour de l'actif (`porteesDuTour`, le lecteur de sa surbrillance) ou celles où se pose sa zone
 *  (`casesDeLaPose`), par zone, puis par coût et par case. Hors combat, ou hors du tour du joueur (`laCarteAttend` ; `monTour`, par
 *  défaut : la barre ouverte, `etatDeLaBarre`) : aucune. */
export function casesAtteignables(etat: Jeu, monTour = etatDeLaBarre(etat).forme === 'ouverte'): CaseAtteignable[] {
  if (!etat.battle) return [];
  const portees = { ...porteesDuTour(() => etat, monTour), pose: laCarteAttend(etat) ? casesDeLaPose(() => etat) : new Map<string, number>() };
  return (Object.entries(portees) as [string, Map<string, number>][]).flatMap(([zone, cases]) =>
    [...cases].map(([cle, cout]) => ({ zone, case: tileFromKey(cle), cout })).sort((a, b) => a.cout - b.cout || a.case.y - b.case.y || a.case.x - b.case.x));
}

/** Ce que montre le curseur au sol d'une scène au déplacement libre (`SolDuTour`) : un chemin et ce qu'il coûte, en mots, ou
 *  le contour d'une zone ; `jeu`, ce que joue son clic. */
export type ViseeDuSol = ((CheminVise & { mots: string }) | (Pick<ZoneVisee, 'genre' | 'valide'> & { contours: Pt[][] })) & { jeu: { type: typeof CLIC_DU_CHAMP; args: unknown[] } | null };
export interface SolDuTourEnVue extends Pick<SolDuTour, 'portees'> {
  viser(...ou: Parameters<SolDuTour['viser']>): ViseeDuSol | null;
  approcher(id: string): ViseeDuSol | null;
}
const MOTS_DE_L_ALLURE = { marche: 'ecran.sol.marche', course: 'ecran.sol.course', charge: 'ecran.sol.charge' } as const;

/** Ce que dit la case `c` au survol : ce que coûte d'y aller, dans les mots du sol (la marche ou la Course et sa distance ; la
 *  distance seule sous une autre intention armée), ou ceux en vue que toucherait la zone en pose déposée là (`touchesDeLaPose`). */
export function motsDeLaCase(etat: EtatPourLaProjection, { zone, case: ou, cout }: CaseAtteignable): string {
  if (zone === 'pose') {
    const touches = touchesDeLaPose(() => etat, ou).filter((c) => combattantEnVue(etat, c));
    return touches.length ? t('ecran.pose.touche', { noms: listeEt(touches.map((c) => nomEnVue(etat, c.id) ?? c.label)) }) : t('ecran.pose.personne');
  }
  const distance = distanceEnMots(cout);
  return zone === 'marche' || zone === 'course' ? t(MOTS_DE_L_ALLURE[zone], { distance }) : distance;
}

/** Ce que dit un combattant `id` au survol : son nom, ses Blessures en vue, et ce que l'attaque armée fait de lui s'il est
 *  `vise` : ses chances, celles de sa fenêtre (`chancesDuCoupVise`), et ses Dégâts avant le dé. */
export function motsDuCombattant(etat: EtatPourLaProjection, id: string, vise: boolean): string | null {
  const c = porteurEnVue(etat, id) ? porteurParId(etat, id) : null, nom = nomEnVue(etat, id);
  if (!c || !nom) return nom;
  const chances = vise ? chancesDuCoupVise(etat, id) : null, attaque = chances && apercuSurLaCible(() => etat, id);
  return [
    nom,
    ...(c.wounds.max > 0 ? [`${t('ecran.jauge.blessures')} ${t('ecran.jauge', { courant: Math.max(0, c.wounds.current), max: c.wounds.max })}`] : []),
    ...(chances && attaque ? [t('ecran.enScene.chances', { chances: pourcentDit(chances) }), `${t('ecran.degats')} ${avecSigne(attaque.dmg)}`] : []),
  ].join(t('ecran.separateur'));
}

/** Les cases que couvrirait la zone en pose déposée sur `c`, en clés (`cleDeLaCase`), et si elle s'y pose ; `null` sans zone
 *  en pose. */
export function zoneSurLaCase(etat: EtatPourLaProjection, c: Pt): { cles: string[]; valide: boolean } | null {
  const zone = zoneEnPose(etat) && laCarteAttend(etat) ? zoneSousLeCurseur(() => etat, c) : null;
  return zone && { cles: zone.cases.map((p) => cleDeLaCase(p.x, p.y, p.z ?? 0)), valide: zone.valide };
}

/** La carte attend-elle un geste de l'actif du joueur : sa barre est ouverte (`etatDeLaBarre`), ou tenue par la zone qu'il
 *  pose (`zoneEnPose`), sans fenêtre devant elle (`fenetreDuJeu`) ? */
export function laCarteAttend(etat: EtatPourLaProjection): boolean {
  const { forme } = etatDeLaBarre(etat);
  return forme === 'ouverte' || (forme === 'tenue' && !!zoneEnPose(etat) && !fenetreDuJeu(etat));
}

/** Ce que la carte attend du joueur au tour de son actif (`consigneDuCiblage`), en mots ; `null` sous un ciblage ordinaire. */
export function consigneDeLaCarte(etat: EtatPourLaProjection): string | null {
  const attendue = etatDeLaBarre(etat).forme === 'spectatrice' ? null : consigneDuCiblage(() => etat);
  return attendue && t('consigne.phase', { phase: t(attendue.phase), consigne: t(attendue.consigne) });
}

/** Ce que le geste `arme` de l'actif, nommé à sa barre, attend du joueur : sa cible, ce qui retient ses tirs (`refusDeSesTirs`) ou d'aller en prendre une s'il n'y en a aucune (`vises`), ou l'endroit où il se joue ;
 *  `null` sans geste armé. */
export function consigneDuGesteArme(etat: EtatPourLaProjection, arme: { libelle: string } | undefined, vises: boolean): string | null {
  if (!arme || (etat.localIntent === null && !etat.battle?.action) || etatDeLaBarre(etat).forme === 'spectatrice') return null;
  const portee = armedIntentPortee(() => etat), auSol = portee === 'portee-mouvement' || portee === 'portee-course' || portee === 'portee-saut';
  const actif = actifEnVue(etat), retenu = !auSol && !vises && portee === 'portee-arme' && actif ? humanizeRefus(refusDeSesTirs(() => etat, actif), etat.catalogue) : null;
  return t('consigne.phase', { phase: arme.libelle, consigne: retenu ?? t(auSol ? 'consigne.endroit' : vises ? 'consigne.cible' : 'consigne.sansCible') });
}

/** Ce que l'actif peut faire du sol de la scène au déplacement libre (`solDuTour`) ; `null` hors du tour du joueur (par
 *  défaut : `laCarteAttend`). */
export function solDuTourEnVue(etat: EtatPourLaProjection, monTour = laCarteAttend(etat)): SolDuTourEnVue | null {
  const sol = solDuTour(() => etat, monTour);
  const clicEn = (arret: Pt | null): ViseeDuSol['jeu'] => arret && { type: CLIC_DU_CHAMP, args: [arret, null, { confirm: true }] };
  const enMots = (v: CheminVise | null) => v && { ...v, jeu: clicEn(v.arret), mots: t(v.allure ? MOTS_DE_L_ALLURE[v.allure] : 'ecran.sol.horsDePortee', { distance: distanceEnMots(v.cout, echelleDe(etat.scene!)) }) };
  return sol && {
    portees: sol.portees,
    viser(p, coupe) {
      const v = sol.viser(p, coupe);
      return v?.genre === 'zone' ? { genre: v.genre, valide: v.valide, jeu: clicEn(v.arret), contours: v.cases.map(contourDeLaPart) } : enMots(v);
    },
    approcher: (id) => enMots(sol.approcher(id)),
  };
}

/** Le déploiement que le joueur mène encore : ceux qu'il place, celui qu'il tient, le piège que celui-ci s'apprête à poser, et les cases où un clic pose l'un ou l'autre. */
export interface DeploiementEnVue { siens: readonly string[]; tenu: string; piege: string | null; cases: ReadonlyMap<string, GesteDuNoyau> }

/** Le déploiement à l'écran, `tenu` celui des siens que le joueur a pris, à défaut le premier, `piege` celui qu'il lui fait poser, s'il le peut encore ; `null` : rien ne s'y place. */
export function deploiementEnVue(etat: EtatPourLaProjection, tenu: string | null, piege: string | null): DeploiementEnVue | null {
  const siens = combattantsAPlacer(etat);
  if (!siens.length) return null;
  const pris = siens.find((id) => id === tenu) ?? siens[0];
  const sorte = piege && casesDuPiege(etat, pris, piege).length ? piege : null;
  const cases = sorte ? casesDuPiege(etat, pris, sorte) : casesDuDeploiement(etat, pris);
  return { siens, tenu: pris, piege: sorte, cases: new Map(cases.map((p) => [cleDeLaCase(p.x, p.y, p.z ?? 0), sorte ? { verbe: NOM_DE_VERBE.poserUnPiege, args: [pris, sorte, p] } : { verbe: NOM_DE_VERBE.poserLeCombattant, args: [pris, p] }])) };
}

/** Le verbe du clic du champ (`CLIC_DU_CHAMP`) : en combat, quand la carte attend l'actif (`laCarteAttend`) ; hors combat, sans
 *  fenêtre (`fenetreDuJeu`) ; `null` sinon. */
export const champDuClic = (etat: EtatPourLaProjection, projection: Pick<Projection, 'combat' | 'exploration'>): typeof CLIC_DU_CHAMP | null =>
  (projection.combat ? laCarteAttend(etat) : projection.exploration && !fenetreDuJeu(etat)) ? CLIC_DU_CHAMP : null;

/** Par case et couche `"x,y,z"`, l'id de l'occupant que le clic du champ désigne : en combat, tout combattant posé, hors
 *  de combat exclus (`horsCombat`), seuls ceux en vue pendant la désignation d'une personne (`personneChoisie`,
 *  `combattantEnVue`), et sur une case partagée avec un corps hors d'action, qui s'y tient debout ; hors combat, le personnage connu dont le porteur en tête a la fiche (`enTeteDuPorteur`). */
export function occupantsEnVue(etat: EtatPourLaProjection, projection: Pick<Projection, 'fenetre' | 'exploration'>): Record<string, string> {
  if (!etat.battle) {
    return Object.fromEntries((projection.exploration?.entites.liste ?? [])
      .filter((e) => e.genre === 'personnage' && enTeteDuPorteur(etat, e.id))
      .map((e) => [e.pos.join(','), e.id]));
  }
  const choixDunePersonne = projection.fenetre?.etape?.genre === 'personneChoisie';
  const debout = (c: Combatant) => Number(!isOutOfAction(c, etat.catalogue));
  return Object.fromEntries([...etat.battle.combatants].sort((a, b) => debout(a) - debout(b)).flatMap((c) => {
    if (!c.pos || horsCombat(c) || (choixDunePersonne && !combattantEnVue(etat, c))) return [];
    return [[`${c.pos.x},${c.pos.y},${c.pos.z ?? 0}`, c.id]];
  }));
}

/** Par id, la case `[x, y, z]` de chaque cible de `combat` (ses `cibles`, la cible de son aperçu), lue à
 *  `battle.combatants`. */
export function casesDesCiblesDe(etat: Jeu, combat: Projection['combat']): Record<string, [number, number, number]> {
  const vises = new Set([...(combat?.cibles.liste ?? []), combat?.apercu?.cible]);
  return Object.fromEntries((etat.battle?.combatants ?? []).flatMap((c) => (c.pos && vises.has(c.id) ? [[c.id, [c.pos.x, c.pos.y, c.pos.z ?? 0]]] : [])));
}

/** Ce qu'un écran désigne au clic : le combat projeté, le verbe du clic du champ (`champDuClic`) et les occupants par
 *  case (`occupantsEnVue`). */
export interface Designation {
  projection: Pick<Projection, 'combat'>;
  champ: typeof CLIC_DU_CHAMP | null;
  occupants: Record<string, string>;
}

/** En combat, le clic du champ sur le combattant `id` : le verbe de `champ`, la case
 *  où `occupants` le tient, puis l'id ; `null` hors combat, sans champ cliquable ou sans case du combattant. */
export function clicDuCombattant({ projection, champ, occupants }: Designation, id: string): { type: typeof CLIC_DU_CHAMP; args: [Pt, string] } | null {
  if (!projection.combat || !champ) return null;
  const cle = Object.keys(occupants).find((k) => occupants[k] === id);
  if (!cle) return null;
  const [x, y, z] = cle.split(',').map(Number);
  return { type: champ, args: [z ? { x, y, z } : { x, y }, id] };
}

/**
 * La projection de l'état après `pas` gestes, sur un journal de `journal` lignes, chaque liste à ses `bornes`.
 *
 * `projection.jets` porte les rangées de la fenêtre dans l'ordre de lecture. Chaque rangée donne son identifiant,
 * sa référence connue, son état et les valeurs publiées pour le siège. Le verdict propre du Test et l'opposition
 * tranchée sont des données distinctes. Les zones de l'écran reprennent cette lecture pour présenter les jets.
 * Un résultat masqué ne se publie pas par une autre zone ni par les réglages de ce jet. La valeur du marchand
 * reste cachée après révélation de son dé. La présentation filtre les données à partir du calendrier du noyau.
 */
export function projeter(etat: EtatPourLaProjection, pas: number, journal: number, bornes: BornesDeLaProjection): Projection {
  const b = etat.battle;
  const actif = actifEnVue(etat);
  const tour = tourEnVue(etat);
  const fenetre = fenetreDuJeu(etat);
  const barre = etatDeLaBarre(etat);
  const offres = offresDuTour(etat);
  const tous = combattantsTries(etat);
  const engages = tous.filter((c) => c.id === actif?.id || c.engage);
  const autres = tous.filter((c) => c.id !== actif?.id && !c.engage);
  const mvt = b && actif ? mouvementDuTour(b, actif, echelleDe(etat.scene), etat.catalogue) : null;
  const jets = jetsEnVue(etat);
  const incantationMasquee = !!fenetre?.etape?.meta?.incantation && jets.some((j) => j.lignes.some((l) => l.etat === 'masque'));
  const moment = dayPhase(etat.gameTime);
  const fermesDuJet = fenetre && incantationMasquee ? fermeturesDeLaFenetre(etat, fenetre) : null;
  const fenetreProjetee = fenetre && {
    ...fenetre,
    // Du jet masqué, seule la validation ouverte reste : elle cède la main au Contre-sort, sa fermeture dirait le jet.
    // LDB 46 l.159 ; fiche `user-doctrine-declaration-avant-jets`
    gestes: fenetre.gestes.filter((g) => !fermesDuJet || g.flux !== 'cascade' || (verbeDeJetDe(g.verbe) === 'valider' && !fermesDuJet.get(cleDuGeste(g)))),
  };
  const cat = catalogueDu(etat);
  return {
    pas,
    ecran: etat.screen,
    scene: etat.scene ? { id: etat.scene.id, nom: etat.scene.label } : null,
    temps: { date: toDate(etat.gameTime), moment: { id: moment.id, nom: moment.label } },
    voyage: voyageEnVue(etat, cat),
    carte: carteEnVue(etat),
    monde: mondeEnVue(etat),
    recit: recitEnVue(etat, cat),
    repos: reposEnVue(etat),
    marchand: marchandEnVue(etat, cat),
    depart: departEnVue({ ...etat, catalogue: cat }),
    marche: marcheEnVue(etat, cat),
    site: siteEnVue(etat),
    interlude: interludeEnVue(etat),
    conversation: conversationEnVue(etat),
    fenetre: fenetreProjetee ? { cle: fenetreProjetee.cle, proprietaire: proprietaireDeLaFenetre(etat, fenetreProjetee.proprietaire), gestes: fenetreProjetee.gestes, fermes: fermesDe(etat, fenetreProjetee), pid: fenetreProjetee.pid ?? null, ...etapeDe(etat, fenetreProjetee) } : null,
    jets,
    combat: b && tour
      ? {
          ...tour,
          fin: issueEnVue(etat),
          actif: actif && mvt ? { ...combattant(etat, actif, actif), action: b.acted ? 'prise' : 'libre', mouvement: [mvt.restant, mvt.total] } : null,
          apercu: apercuDe(etat),
          barre: { forme: barre.forme, raison: barre.forme === 'ouverte' ? null : barre.raison },
          intention: etat.localIntent?.actionId ?? null,
          finDeTourArmee: endTurnArmed(b),
          cibles: tranche(barre.forme === 'ouverte' ? validTargets(() => etat).map((c) => c.id) : [], bornes.cibles),
          offres: offres ? tranche(offresEnVue(etat, offres), bornes.offres) : null,
          gestes: tranche(gestesDuMobileDuTour(etat), bornes.gestes),
          voisins: { liste: [...engages, ...autres.slice(0, bornes.autres)], enPlus: Math.max(0, autres.length - bornes.autres) },
        }
      : null,
    gestes: b ? null : tranche(gestesDExploration(etat), bornes.gestes),
    presences: presencesRevelees({ ...etat, catalogue: cat }).map(({ faits, ...p }) => (faits ? { ...p, nom: dataLabel(faits.map(texteDeLaRevelation).join(' ')) } : p)),
    exploration: b || !etat.scene
      ? null
      : {
          groupe: [etat.partyPos.x, etat.partyPos.y],
          etage: etat.scene.layers.length > 1 ? (etat.partyPos.z ?? 0) : null,
          cap: capDuGroupe(etat),
          heros: herosMeneurDAbord(etat).map((h) => ({ ...combattant(etat, h, undefined), pos: [etat.partyPos.x, etat.partyPos.y, etat.partyPos.z ?? 0] })),
          entites: tranche(entitesConnues(etat), bornes.entites),
        },
    refus: etat.refus,
    journal,
  };
}

/** Le décor de la scène, dans l’ordre des plans sélectionnés par le voyage ou la halte. */
export function dessinDuPaysage(couches: readonly string[]): string {
  return couches.map((id) => COUCHES_DE_PAYSAGE[id]?.svg ?? '').join('');
}
