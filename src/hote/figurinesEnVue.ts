/** Les figurines et les formes bâties de la scène. */
import { batisDeLaScene } from './batisEnVue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { heroDuPretire } from '../data/pregens';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import type { WallPart } from '../data/schemas/structureAppearance.types';
import { coqueDesPonts } from '../data/schemas/grammaire/carte-ascii';
import { garanti } from '../lib/garanti';
import { recrueMontree } from './figurants';
import { banniereDuCombattant, campDuPersonnage, campEnVue, chevronsDuCombattant } from './campDuCombattant';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import {
  sceneDuVolume,
  activeCombatant,
  actorIn,
  critiquesEnVigueur,
  idDeLaStructure,
  candidatsDuDepart,
  etatDeLaJauge,
  jaugesTenues,
  sureteDe,
  isEngagedWith,
  sceneMetresPerTile,
  distanceDeCombat,
  footprintN,
  coteDeLEmpreinte,
  definitionDeVehicule,
  entiteFootTiles,
  formeDuCombattant,
  porteeDuCombattant,
  vehiculeDuCombattant,
  rayonDuCorps,
  tientDebout,
  meneurDuMonde,
  tileFromKey,
  capEnCombat,
  combattantEnVue,
  formeInapercue,
  entiteConnue,
  nomEnVue,
  pnjDeSceneEnVue,
  ficheDeLInterlocuteur,
  porteParoleAuLieu,
  porteurParId,
  catalogueDu,
  toutesLesAretesDeLaScene,
  dessinsDesAretes,
  coquesDeLaScene,
  provenanceDesNavires,
  tileKey,
  couleurDeMatiere,
  murDeLApparence,
  buildRoofs,
  cretesDesFacades,
  montantsDeLaCouche,
  capsSolidDirect,
  roofMaterial,
  solDuTerrain,
  horsCarteVuDeHaut,
  terrainDuPourtour,
  displayHeightAt,
  facesDuDecor,
  memoByRef,
  posesDesDecors,
  sourcesPoseesDeLaScene,
  tileAt,
  type Scene,
  type Catalogue,
  isOutOfAction,
  isVehicle,
  type Combatant,
  type Jeu,
  type FormeDuCombattant,
  type PorteeDeComposition,
  type Pt,
  type VehiculeDuCombattant,
  elanDe,
  uniteDElan,
  dessinDeLEmbleme,
  dessinDuCorps,
  dessinDeLaTete,
  humeurDeLaTenue,
  dessinDeLaCoiffure,
  dessinDeLaPiece,
  porteesDeLaTenueDeRace,
  silhouetteDeLaRace,
  type DessinDuCorps,
  type DessinDeLaTete,
  type DessinDeLaCoiffure,
  type Humeur,
  type DessinDeLaPiece,
  type SilhouetteDeLaRace,
  ID_D_APERCU,
  apercuDuHeros,
  withCareer,
  withSpecies,
  creationDuSiege,
  fabriqueLocale,
  corpsMontre,
  creatureMontree,
  lanceurDeLaCorde,
  interlocuteursEnScene,
  avanceDuTrait,
  estLaPersonneDuScenario,
  iconeDeLObjet,
  objetsDuScenarioPortes,
  armesDuSet,
  pnjDuRegistre,
} from '../noyau/index';
import {
  type CombattantProjete,
  type EntiteProjetee,
  type EtatPourLaProjection,
  type FaceEnVue,
  penteDeLaCase,
  type TerrainEnVue,
  type VueDuVehicule,
  type InsigneDuScenario,
} from './formesDeLaProjection';
import { iconeDeLaPersonne } from './objectif';

/** `c` est hors du combat : mort, ou sorti de la rencontre. */
export const horsCombat = (c: Combatant): boolean => !!c.dead || !!c.outOfRencontre;

const pretiresRetenus = memoParIdentiteEtDeps<EntreeDuDataset<'pregens'>, Combatant>(memoByRef);

/** Le héros du pré-tiré du catalogue `cat` à l'id de son héros `id` (`idDuPretire`), bâti une fois par entrée et par
 *  catalogue, hors de l'état : ses objets tirent leurs uids d'une fabrique locale (`fabriqueLocale`) ; `undefined` à un
 *  id qu'aucun pré-tiré ne porte. */
const pretireDuCatalogue = (cat: Catalogue, id: string): Combatant | undefined => {
  const d = collectionDuCatalogue('pregens', cat).find((p) => idDuPretire(p.id) === id);
  return d && pretiresRetenus(d, [cat], () => heroDuPretire(d, fabriqueLocale(ID_D_APERCU), cat));
};

/** L'id sous lequel un écran montre la créature `ref` du catalogue, hors de toute partie. */
const CREATURE_MONTREE = 'creature/';
export const idDeCreatureMontree = (ref: string): string => `${CREATURE_MONTREE}${ref}`;

/** L'id sous lequel un écran montre le héros que crée le siège dans la carrière `id`. */
const CARRIERE_ESSAYEE = `${ID_D_APERCU}/carriere/`;
export const idDansLaCarriere = (id: string): string => `${CARRIERE_ESSAYEE}${id}`;

/** L'id sous lequel un écran montre le héros que crée le siège, né de l'espèce `id`, dans la carrière `carriere`. */
const ESPECE_ESSAYEE = `${ID_D_APERCU}/espece/`;
export const idNeDeLEspece = (id: string, carriere: string): string => `${ESPECE_ESSAYEE}${id}/${carriere}`;

/** Le combattant `id` qu'une zone de l'écran peut montrer : un porteur de la partie (`porteurParId`), un candidat
 *  (`candidatsOfferts`) compris, sinon un PNJ de la scène en vue (`pnjDeSceneEnVue`), l'interlocuteur du dialogue (`ficheDeLInterlocuteur`) ou d'une autre (`pnjDuRegistre`), un porte-parole du lieu (`porteParoleAuLieu`), sinon, à l'id de son aperçu
 *  (`ID_D_APERCU`), le héros que crée le siège, sa carrière choisie (`apercuDuHeros`) ou celle, ou l'espèce, qu'il essaie (`idDansLaCarriere`, `idNeDeLEspece`), sinon qui s'offre au départ en préparation
 *  (`candidatsDuDepart`), sinon un pré-tiré du catalogue de la partie (`pretireDuCatalogue`) une de ses créatures (`idDeCreatureMontree`) ou une recrue d'un profil de compagnie (`idDeRecrueMontree`). MyEdO/game#5236, MyEdO/game#6916, MyEdO/game#7160 */
export const combattantDeLEcran = (etat: EtatPourLaProjection, id: string): Combatant | undefined => {
  if (id.startsWith(CREATURE_MONTREE)) return creatureMontree(id.slice(CREATURE_MONTREE.length), id, catalogueDu(etat));
  const recrue = recrueMontree(id, etat);
  if (recrue) return recrue;
  const enCreation = id.startsWith(ID_D_APERCU) ? creationDuSiege(etat)?.brouillon : undefined;
  if (enCreation && id.startsWith(CARRIERE_ESSAYEE)) return apercuDuHeros(withCareer(enCreation, id.slice(CARRIERE_ESSAYEE.length)), catalogueDu(etat));
  if (enCreation && id.startsWith(ESPECE_ESSAYEE)) {
    const [espece, carriere] = id.slice(ESPECE_ESSAYEE.length).split('/');
    return apercuDuHeros(withCareer(withSpecies(enCreation, espece, catalogueDu(etat)), carriere), catalogueDu(etat));
  }
  const brouillon = id === ID_D_APERCU ? enCreation : undefined;
  const interlocuteur = ficheDeLInterlocuteur(etat);
  return porteurParId(etat, id) ?? pnjDeSceneEnVue(etat, id) ?? (interlocuteur?.id === id ? interlocuteur : undefined) ?? pnjDuRegistre(etat, id) ?? porteParoleAuLieu({ ...etat, catalogue: catalogueDu(etat) }).find((p) => p.heros.id === id)?.heros ?? (brouillon?.careerId ? apercuDuHeros(brouillon, catalogueDu(etat)) : undefined)
    ?? candidatsDuDepart({ ...etat, catalogue: catalogueDu(etat) }).find((c) => c.id === id)?.heros
    ?? pretireDuCatalogue(catalogueDu(etat), id);
};

/** Le document SVG de l'emblème que porte la portée `portee` (`dessinDeLEmbleme`), à peindre par l'hôte. MyEdO/game#6427 */
export const svgDeLEmblemePorte = (portee: PorteeDeComposition | null | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined =>
  portee?.embleme && dessinDeLEmbleme(portee.embleme, cat);

/** Le dessin du corps de la forme `forme` (`dessinDuCorps`), à peindre par l'hôte. MyEdO/game#6433 */
export const dessinDuCorpsPorte = (forme: FormeDuCombattant | null | undefined, cat: Catalogue = catalogueDuProcessus()): DessinDuCorps | undefined =>
  forme?.corps && dessinDuCorps(forme.corps, cat);

/** La tête que porte une portée, à peindre par l'hôte : son dessin, l'allure et le corps dessiné de sa race, et le dessin
 *  de chaque coiffure portée. */
export type TeteDessinee = DessinDeLaTete & Omit<SilhouetteDeLaRace, 'coiffures'> & { coiffures: DessinDeLaCoiffure[]; humeur?: Humeur };

/** Les coiffures que porte la portée `portee`, dessinées, hors celle que sa race porte en commun. */
export const coiffuresDessineesPortees = (portee: PorteeDeComposition | null | undefined, cat: Catalogue = catalogueDuProcessus()): DessinDeLaCoiffure[] =>
  (portee?.portees ?? []).flatMap(({ cle }) => (cle.champ === 'coiffure' ? [dessinDeLaCoiffure(cle, cat)] : []));

/** La tête que porte la portée `portee` (`dessinDeLaTete`), sous la silhouette de sa race de rendu, dont la tête porte
 *  l'id (`silhouetteDeLaRace`), coiffée de la coiffure de sa race pour son sexe puis de chaque coiffure qu'elle porte,
 *  chacune une fois (`dessinDeLaCoiffure`), à l'humeur de sa tenue ; aucune sans tête. MyEdO/game#6432 #6464 */
export function teteDessineePortee(portee: PorteeDeComposition | null | undefined, cat: Catalogue = catalogueDuProcessus()): TeteDessinee | undefined {
  const tete = portee?.portees.find(({ cle }) => cle.champ === 'tete');
  if (!portee || !tete) return undefined;
  const { coiffures, ...silhouette } = silhouetteDeLaRace(tete.cle, cat);
  const deLaRace = coiffures[portee.sex]?.id;
  const portees = coiffuresDessineesPortees(portee, cat);
  const commune = deLaRace && dessinDeLaCoiffure({ id: deLaRace }, cat);
  const tenue = portee.portees.find(({ par }) => par?.type === 'tenue')?.par?.id, humeur = tenue === undefined ? undefined : humeurDeLaTenue(tenue, cat);
  const remplacee = !commune || portees.some(({ auVisage }) => auVisage === commune.auVisage);
  return { ...dessinDeLaTete(tete.cle, cat, portee.sex), ...silhouette, ...(humeur && { humeur }), coiffures: [...(remplacee ? [] : [commune]), ...portees] };
}

/** Les pièces que porte la portée `portee` sur son pion, chacune dessinée (`dessinDeLaPiece`), dans l'ordre de la
 *  portée ; sans pièce de tenue, celles que porte la race de sa tête sans tenue de carrière (`porteesDeLaTenueDeRace`) en
 *  plus, chacune hors des pièces déjà portées. MyEdO/game#6455 #6464 */
export function piecesDessineesPortees(portee: PorteeDeComposition | null | undefined, cat: Catalogue = catalogueDuProcessus()): DessinDeLaPiece[] {
  const pieces = (portee?.portees ?? []).filter(({ cle }) => cle.champ === 'piece');
  const tete = portee?.portees.find(({ cle }) => cle.champ === 'tete');
  const vetue = !tete || portee!.portees.some(({ par }) => par?.type === 'tenue');
  const racine = ({ cle }: (typeof pieces)[number]) => ('racine' in cle ? cle.racine : undefined) ?? cle.id;
  const portees = new Set(pieces.map(racine));
  const deRace = vetue ? [] : porteesDeLaTenueDeRace(tete.cle.id, cat).filter((p) => !portees.has(racine(p)));
  return [...pieces, ...deRace].map(({ cle }) => dessinDeLaPiece(cle, cat));
}

/** Les données d’apparence d’un combattant pour les hôtes, qui il est (`id`) et le corps qu'il montre (`corpsMontre`), sous le catalogue `cat`, ses armes au poing (`auPoing`) ou rangées. */
export function apparenceDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus(), auPoing = true): Pick<CombattantProjete, 'id' | 'portee' | 'forme'> {
  const corps = corpsMontre(c, cat);
  return { id: c.id, portee: porteeDuCombattant(corps, cat, auPoing), forme: formeDuCombattant(corps, cat) };
}

/** `c`, les armes de son jeu `jeu` en main ; tel quel sans lui. */
export function auJeuDArmes(c: Combatant, jeu: string | undefined, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const set = c.loadouts?.find((l) => l.id === jeu);
  return set ? { ...c, weapons: armesDuSet(c, set, cat) } : c;
}

/** Les armes sont au poing dans l'état `etat` : en combat, et partout hors d'une scène qui se parcourt en paix. */
export const armesAuPoing = (etat: { battle?: unknown; scene?: unknown }): boolean => !!etat.battle || !etat.scene;

/** L'apparence de `c` dans l'état `etat` (`apparenceDuCombattant`), ses armes au poing ou rangées (`armesAuPoing`) ; d'un cavalier, la forme de sa monture ; d'un véhicule, son dessin entier à son cap (`capEnCombat`). */
export function apparenceEnVue(etat: Parameters<typeof capEnCombat>[0] & Parameters<typeof armesAuPoing>[0] & Parameters<typeof actorIn>[0], c: Combatant): Pick<CombattantProjete, 'id' | 'portee' | 'forme' | 'monture' | 'vue'> {
  const cat = catalogueDu(etat);
  const vehicule = vehiculeDuCombattant(c, capEnCombat(etat, c.id), cat);
  const bete = c.mountId && actorIn(etat, c.mountId), monture = bete && formeDuCombattant(bete, cat);
  return { ...apparenceDuCombattant(c, cat, armesAuPoing(etat)), ...(monture && { monture }), vue: vehicule && vueDuVehicule(vehicule, cat) };
}


/** L'enseigne de `c` au scénario de `battle` ; `null` d'un combattant que rien n'y met en jeu. */
function insigneDuScenario(etat: EtatPourLaProjection, battle: NonNullable<Jeu['battle']>, c: Combatant, cat: Catalogue): InsigneDuScenario | null {
  if (estLaPersonneDuScenario(battle, c)) {
    const { escorte } = battle.scenario!.personne!, guide = escorte ? actorIn(etat, escorte) : undefined;
    return { icone: iconeDeLaPersonne(battle), nombre: 1, meneur: guide ? campEnVue(etat, guide) : null };
  }
  const portes = objetsDuScenarioPortes(battle, c);
  return portes.length ? { icone: iconeDeLObjet(portes[0], cat), nombre: portes.length, meneur: null } : null;
}

/** Le combattant `c` de la file, projeté : sa place et ses engagements y sont lus, son corps (Blessures, États, apparence) sur
 *  l'acteur que rend l'état (`actorIn`), qui n'est plus sa copie après le report de fin de rencontre ; `nom` : celui que le groupe lui connaît. #4860 ; #7465 */
export function combattant(etat: EtatPourLaProjection, c: Combatant, actif: Combatant | undefined, nom: string = garanti(nomEnVue(etat, c.id), c.id, 'nom du combattant projeté')): CombattantProjete {
  const cat = catalogueDu(etat);
  const d = actif ? distanceDeCombat(etat.scene, actif, c, cat) : Infinity;
  const corps = etat.battle ? garanti(actorIn(etat, c.id), c.id, 'corps du combattant projeté') : c;
  const reserve = jaugesTenues(corps, cat).find((j) => j.surete);
  const surete = reserve && sureteDe(corps, reserve, cat);
  return {
    nom,
    camp: campEnVue(etat, c),
    banniere: banniereDuCombattant(etat, c),
    chevrons: chevronsDuCombattant(etat, corps),
    pb: [corps.wounds.current, corps.wounds.max],
    avantage: elanDe(c),
    uniteDElan: uniteDElan(cat),
    pos: c.pos ? [c.pos.x, c.pos.y, c.pos.z ?? 0] : null,
    avance: avanceDuTrait(etat, c),
    distance: Number.isFinite(d) ? d : null,
    engage: !!actif && c.id !== actif.id && isEngagedWith(actif, c, cat),
    etats: corps.conditions.map((e) => ({ id: e.id, valeur: e.value })),
    altitude: corps.altitude ?? 0,
    critiques: isVehicle(corps) ? critiquesEnVigueur(corps.critEntriesSuffered) : [],
    horsCombat: horsCombat(c) || horsCombat(corps),
    horsDAction: isOutOfAction(c, cat) || isOutOfAction(corps, cat),
    sorti: !!c.outOfRencontre && !corps.dead,
    inapercu: formeInapercue(etat, c),
    ...apparenceEnVue(etat, corps),
    vehicule: vehiculeDuCombattant(c, capEnCombat(etat, c.id), cat),
    ...(surete && { reserve: { id: reserve.id, libelle: reserve.label, score: etatDeLaJauge(corps.jauges, reserve).score, surete: [surete.min, surete.max] as [number, number] } }),
    empreinte: footprintN(c, cat),
    ...(etat.scene?.deplacement === 'libre' && { rayonM: rayonDuCorps(c, sceneMetresPerTile(etat.scene), cat) }),
    creature: c.creatureId ?? null,
    ...(c.summon && etat.battle?.combatants.some((a) => a.id === c.summon!.byId && combattantEnVue(etat, a)) && { invoquePar: c.summon.byId }),
    cavalier: c.riderId ?? null,
    lanceur: (etat.battle && lanceurDeLaCorde(etat.battle, c.id, cat)) ?? null,
    insigne: etat.battle ? insigneDuScenario(etat, etat.battle, c, cat) : null,
  };
}

/** L'actif du combat, s'il est en vue (`combattantEnVue`). */
export const actifEnVue = (etat: Jeu): Combatant | undefined => {
  const actif = etat.battle && activeCombatant(etat.battle);
  return actif && combattantEnVue(etat, actif) ? actif : undefined;
};

/** Les combattants en vue (`combattantEnVue`), projetés : l'actif, ses engagés, puis par distance croissante de l'actif
 *  en vue. */
export function combattantsTries(etat: EtatPourLaProjection): CombattantProjete[] {
  const b = etat.battle;
  if (!b) return [];
  const actif = actifEnVue(etat);
  const rangDe = (c: CombattantProjete): number => (c.id === actif?.id ? -2 : c.engage ? -1 : (c.distance ?? Infinity));
  return b.combatants.filter((c) => combattantEnVue(etat, c)).map((c) => combattant(etat, c, actif)).sort((x, y) => rangDe(x) - rangDe(y));
}

/** Le plateau, projeté sans actif (ni distance ni engagement) : en combat, les combattants en vue (`combattantEnVue`) dans
 *  l'ordre de la bataille ; en exploration, le meneur (`meneurDuMonde`) à la case du groupe, puis chaque personnage connu
 *  de la scène (`entitesConnues`) à la sienne, `neutre` qui n'est l'adversaire d'aucune de ses rencontres, ceux à qui il y parle (`interlocuteursEnScene`), puis le reste du groupe
 *  autour de lui (`compagnonsEnVue`). MyEdO/game#7827 */
export function plateauEnVue(etat: EtatPourLaProjection): CombattantProjete[] {
  if (etat.battle) return etat.battle.combatants.filter((c) => combattantEnVue(etat, c)).map((c) => combattant(etat, c, undefined));
  const meneur = etat.scene && meneurDuMonde(etat, catalogueDu(etat));
  const gens = entitesConnues(etat).flatMap(({ genre, id, pos }): CombattantProjete[] => {
    const c = genre === 'personnage' ? pnjDeSceneEnVue(etat, id) : undefined;
    return c ? [{ ...combattant(etat, c, undefined), camp: campDuPersonnage(etat, c, id), pos }] : [];
  });
  const { x, y, z = 0 } = etat.partyPos;
  const passants = interlocuteursEnScene(etat).map(({ heros: chef, nom, pos }): CombattantProjete => ({ ...combattant(etat, chef, undefined, nomEnVue(etat, chef.id) ?? nom), pos: [pos.x, pos.y, pos.z ?? 0] }));
  return [...(meneur ? [{ ...combattant(etat, meneur, undefined), pos: [x, y, z] as [number, number, number] }] : []), ...gens, ...passants, ...(meneur ? compagnonsEnVue(etat, meneur) : [])];
}

/** Où se tient chaque compagnon autour du meneur, du premier choix au dernier : de part et d'autre, derrière lui à la vue. */
const PLACES_DES_COMPAGNONS = [[-1, 0], [0, -1], [-1, 1], [1, -1], [-2, 0], [0, -2]] as const;

/** Les héros vivants qui suivent `meneur`, projetés aux premières places libres (`PLACES_DES_COMPAGNONS`, `tientDebout`) à
 *  l'écart des personnages de la scène, aucun sans place : à l'écran seul, le groupe tenant une case (`partyPos`).
 *  MyEdO/game#7827 */
function compagnonsEnVue(etat: EtatPourLaProjection, meneur: Combatant): CombattantProjete[] {
  const { scene, partyPos: { x, y, z = 0 } } = etat;
  const autres = etat.party.filter((h) => h.id !== meneur.id && !h.dead);
  if (!scene || !autres.length) return [];
  const tenues = new Set(scene.entities.flatMap((e) => (e.kind === 'personnage' ? [tileKey(e.pos.x, e.pos.y, e.z ?? 0)] : [])));
  const tient = tientDebout(scene, { x, y, z }, tenues, catalogueDu(etat));
  const places = PLACES_DES_COMPAGNONS.map(([dx, dy]) => [x + dx, y + dy] as const).filter(([a, b]) => tient(a, b, z));
  return autres.slice(0, places.length).map((h, i) => ({ ...combattant(etat, h, undefined), pos: [places[i][0], places[i][1], z] }));
}

/** Les entités de la scène que le groupe connaît (`entiteConnue`), chacune à sa case, hors des corps que le plateau
 *  montre lui-même (`TerrainEnVue.parLeMonde`) ; aucune sans scène. */
export function entitesConnues(etat: EtatPourLaProjection): EntiteProjetee[] {
  const { scene } = etat;
  if (!scene) return [];
  const { parLeMonde } = formesDeLaScene(scene, catalogueDu(etat));
  return scene.entities.filter((e) => !parLeMonde.includes(e.id) && entiteConnue(etat, e)).map((e) => ({ id: e.id, genre: e.kind, nom: e.label ?? null, pos: [e.pos.x, e.pos.y, e.z ?? 0] }));
}

/** Le hors-carte d'une carte au pourtour de `terrain` (`TerrainEnVue.horsCarte`). */
export function horsCarteEnVue(terrain: string | null, cat: Catalogue): TerrainEnVue['horsCarte'] {
  const { fonduCases, penombre } = horsCarteVuDeHaut(cat);
  return { sol: terrain === null ? null : { terrain, ...solDuTerrain(terrain, cat) }, fonduCases, penombre };
}

/** La clé d'une case de la scène (`tileKey`) : celle d'une case à jouer (`casesAtteignables`) et d'une case dessinée. */
export const cleDeLaCase = (x: number, y: number, z: number): string => tileKey(x, y, z);
/** La case d'une clé (`cleDeLaCase`). */
export const caseDeLaCle = (cle: string): Pt => tileFromKey(cle);

/** La hauteur d'affichage de chaque case de chaque couche (`TerrainEnVue.hauteursParCouche`), des cases `couches` de
 *  chaque couche, rangée par rangée. */
export const hauteursDesCouches = (couches: ReadonlyMap<number, readonly { hauteurM: number }[]>): Record<number, number[]> =>
  Object.fromEntries([...couches].map(([z, sol]) => [z, sol.map((c) => c.hauteurM)]));

/** Une face d'un volume (`buildPropVolumes`, `buildRoofs`), ses sommets, la couleur de sa matière et le dessin du mur
 *  d'une matière de mur (`FaceEnVue`), sous le catalogue `cat`. */
const faceEnVue = (f: { poly: { x: number; y: number; h: number }[]; material: Parameters<typeof couleurDeMatiere>[0] }, cat: Catalogue): FaceEnVue =>
  ({ sommets: f.poly.map((p) => [p.x, p.y, p.h]), couleur: couleurDeMatiere(f.material, cat), mur: f.material.domain === 'structure' ? murDeLApparence(f.material.id, cat) : null });

/** Le dessin de `dessins` (`VehicleData.dessins` ou `vues`) au cap `cap` : celui du cap S aux caps S et E, celui du cap
 *  N aux caps N et O, retourné aux caps E et O ; `null` sans dessin à ce cap. */
export const vueAuCap = (dessins: Partial<Record<'S' | 'N', string>> | undefined, cap: VehiculeDuCombattant['cap']): VueDuVehicule | null => {
  const svg = dessins?.[cap === 'N' || cap === 'O' ? 'N' : 'S'];
  return svg ? { svg, miroir: cap === 'E' || cap === 'O' } : null;
};

/** Le dessin entier de la coque ou de l'engin `definition` (`definitionDeVehicule`, `vues`) au cap `cap` (`vueAuCap`), et
 *  son sommet (`sommetDesVues`), sous le catalogue `cat`. MyEdO/game#6491 MyEdO/game#6522 */
const vueDuVehicule = ({ definition, cap }: VehiculeDuCombattant, cat: Catalogue): CombattantProjete['vue'] => {
  const fiche = definitionDeVehicule(definition, cat);
  const vue = vueAuCap(fiche?.vues, cap);
  return vue && { ...vue, sommet: fiche!.sommetDesVues! };
};

/** Ce que la scène montre sans la vision : par couche, chaque case, rangée par rangée, son terrain, son sol
 *  (`solDuTerrain`) et sa hauteur d'affichage (`displayHeightAt`) ; par id d'entité, les faces du volume de chaque
 *  décor posé (`posesDesDecors`, `facesDuDecor`) et son dessin ; ses arêtes, ponts des navires compris
 *  (`toutesLesAretesDeLaScene`), et par clé d'arête le dessin de sa pièce (`dessinsDesAretes`) ; les crêtes de ses façades
 *  couronnées (`cretesDesFacades`) et l'appareil de chaque apparence que nomme une case ou une crête ; ses sources de lumière
 *  posées (`sourcesPoseesDeLaScene`) ; son hors-carte (`horsCarteEnVue`) ; le motif de chaque terrain de ses cases et de
 *  son pourtour qui en porte un ; la coque de chaque navire dessiné (`coquesDeLaScene`, `VehicleData.dessins`) avec les
 *  cases qu'il pose (`provenanceDesNavires`) et son pont le plus bas au-dessus de sa cale (`coqueDesPonts`), le pied
 *  des flancs de chacune de ces cases ; le dessin entier (`vues`) de chaque coque terrestre et de chaque engin de siège
 *  posé (`engin`), sous le centre de son empreinte (`coteDeLEmpreinte`) ; chaque forme lue sous le catalogue `cat`. */
function formesBaties(scene: Scene, cat: Catalogue) {
  const { w, h } = scene.dimensions;
  const appareils: TerrainEnVue['appareils'] = {};
  const appareilDe = (id: string | null | undefined): string | null => {
    const apparence = id ? cat['structureAppearance.json']?.find((entree) => entree.id === id) : undefined;
    if (!apparence?.detail?.courses) return null;
    appareils[apparence.id] ??= { ...apparence.detail.courses, face: apparence.face };
    return apparence.id;
  };
  const cretesDeLaScene = cretesDesFacades(scene, cat);
  /** Les emprises des corps couronnés, à leur étage, et l'apparence de la crête de chacun. */
  const couronnes = (scene.architecture ?? []).flatMap(({ storeys, facades }) => {
    const crete = facades.find((f) => cretesDeLaScene.some((c) => c.apparence.id === f.appearance));
    return crete ? storeys.flatMap(({ z, parts }) => parts.map(({ foot }) => ({ z, foot, apparence: crete.appearance }))) : [];
  });
  /** Le terrain du bloc plein que la case (x, y, z) coiffe (`capsSolidDirect`), dont elle peint les flancs. */
  const coiffe = (x: number, y: number, z: number): string | undefined => (capsSolidDirect(scene, x, y, z, cat)
    ? scene.layers.filter((l) => l.z < z).map((l) => tileAt(scene, x, y, l.z, cat)).find((t) => entreeDe('terrains', t, cat)?.solidHeightM) : undefined);
  const couches = new Map(scene.layers.map(({ z }) => [z, Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    const terrain = tileAt(scene, x, y, z, cat);
    const crete = cretesDeLaScene.find((c) => c.case.x === x && c.case.y === y && c.case.z >= z);
    const pierre = appareilDe(crete?.apparence.id ?? couronnes.find((c) => c.z >= z && x >= c.foot.x && x < c.foot.x + c.foot.w && y >= c.foot.y && y < c.foot.y + c.foot.h)?.apparence) ?? appareilDe(entreeDe('terrains', terrain, cat)?.appareil?.id);
    const dessous = pierre === null ? appareilDe(entreeDe('terrains', coiffe(x, y, z), cat)?.appareil?.id) : null;
    return { terrain, ...solDuTerrain(terrain, cat), hauteurM: displayHeightAt(scene, x, y, z, cat), pente: penteDeLaCase(scene, x, y, z, terrain, cat), appareil: pierre ?? dessous, ...(dessous === null ? {} : { dalle: false as const }) };
  })]));
  const metresParCase = sceneMetresPerTile(scene);
  const cretes = cretesDeLaScene.map(({ case: c, arete, apparence, faces: couronne }) => ({
    case: [c.x, c.y, c.z] as [number, number, number],
    cote: arete.side === 'N' ? (arete.y === c.y ? 'N' as const : 'S' as const) : arete.x === c.x ? 'E' as const : 'O' as const,
    appareil: appareilDe(apparence.id),
    faces: couronne.map((f) => ({ ...faceEnVue(f, cat), piece: f.material.part as WallPart })),
  }));
  const montants = scene.layers.flatMap(({ z }) => [...montantsDeLaCouche(scene, z, cat)].flatMap(([cle, montes]) => {
    const [x, y] = cle.split(',').map(Number);
    return montes.map((f) => ({ case: [x, y, z] as [number, number, number], face: faceEnVue(f, cat) }));
  }));
  const poses = posesDesDecors(scene, cat);
  const idDeLaPose = (pose: (typeof poses)[number]) => pose.entId ?? pose.cle;
  const faces = new Map(poses.flatMap((pose) => {
    const volume = facesDuDecor(pose.prop, { ancre: pose.ancre, facing: pose.cap, biaisDeg: pose.biaisDeg, echelle: pose.echelle, baseHeightM: pose.piedM }, metresParCase, cat);
    return volume ? [[idDeLaPose(pose), volume.map((f) => faceEnVue(f, cat))] as const] : [];
  }));
  const batis = batisDeLaScene(scene, cat);
  const toits = buildRoofs(sceneDuVolume(scene), undefined, cat).map((r) => ({
    cle: r.key, corps: r.bodyId, z: r.cell.z, egoutM: r.eaveHeightM, couche: scene.layers.findIndex((l) => l.z === r.cell.z), cases: r.cells, faces: r.faces.map((f) => faceEnVue(f, cat)), tuile: roofMaterial(r.material, cat).motif ?? null,
  }));
  const dessins = new Map(poses.flatMap((pose) => {
    const svg = entreeDe('props', pose.prop, cat)?.svg;
    return svg ? [[idDeLaPose(pose), { svg, miroir: pose.cap === 'E' || pose.cap === 'O', ancre: [pose.ancre.x, pose.ancre.y] as [number, number] }] as const] : [];
  }));
  const vifs = new Set(poses.filter((pose) => { const prop = entreeDe('props', pose.prop, cat); return prop?.light || prop?.metauxEtGemmes; }).map(idDeLaPose));
  const lueurs = sourcesPoseesDeLaScene(scene, cat).map(({ x, y, z, rayonCases, couleur }) => ({ x, y, z, rayonCases, couleur }));
  const horsCarte = horsCarteEnVue(terrainDuPourtour(scene, cat), cat);
  const motifs = Object.fromEntries([...new Set([...[...couches.values()].flat().map((c) => c.terrain), ...(horsCarte.sol ? [horsCarte.sol.terrain] : [])])]
    .flatMap((terrain) => { const motif = entreeDe('terrains', terrain, cat)?.motif; return motif ? [[terrain, motif] as const] : []; }));
  const provenance = provenanceDesNavires(scene, cat);
  const posees = [...provenance.cases];
  const engins = scene.entities.flatMap((e) => {
    if (!e.engin) return [];
    const demi = (coteDeLEmpreinte(e, cat) - 1) / 2;
    return [{ id: e.id, vehicule: { definition: e.engin.id, cap: e.facing ?? 'N' }, centre: { x: e.pos.x + demi, y: e.pos.y + demi } }];
  });
  const coques = [...coquesDeLaScene(scene, cat), ...engins].flatMap(({ id, vehicule: { definition, cap }, centre }) => {
    const ponts = posees.flatMap(([cle, navire]) => (navire === id ? [tileFromKey(cle)] : []));
    const navire = ponts.length ? entreeDe('vehicles', definition, cat) : undefined;
    const coque = navire?.ponts ? coqueDesPonts(navire.ponts) : null;
    const dessin = vueAuCap(ponts.length ? navire?.dessins : definitionDeVehicule(definition, cat)?.vues, cap);
    if (!dessin || (ponts.length && !coque)) return [];
    const entite = garanti(scene.entities.find((e) => e.id === id), id, 'entité de la coque');
    const cases = ponts.length ? ponts : entiteFootTiles(entite, sceneMetresPerTile(scene), cat).map((c) => ({ ...c, z: entite.z ?? 0 }));
    const fond = cases.reduce((a, b) => (b.x + b.y < a.x + a.y ? b : a));
    const hM = coque ? 0 : displayHeightAt(scene, entite.pos.x, entite.pos.y, entite.z ?? 0, cat);
    return [{ id, centre: [centre.x, centre.y] as [number, number], hM, fond: [fond.x, fond.y] as [number, number], dessin, cases, piedM: coque ? coque.hauteurM : null }];
  });
  const parLeMonde = [...new Set([...posees.map(([, id]) => id), ...coques.map(({ id }) => id), ...(scene.walls ?? []).filter((w) => w.structure).map(idDeLaStructure)])];
  const piedDesCases = new Map(coques.flatMap(({ cases, piedM }) => (piedM === null ? [] : cases.map((c) => [cleDeLaCase(c.x, c.y, c.z ?? 0), piedM] as const))));
  const pieds = new Map(poses.map((pose) => [idDeLaPose(pose), pose.piedM] as const));
  const duMonde = poses.flatMap((pose): EntiteProjetee[] => (pose.entId === undefined ? [{ id: pose.cle, genre: 'prop', nom: null, pos: [pose.case.x, pose.case.y, pose.case.z ?? 0] }] : []));
  return { couches, appareils, cretes, montants, faces, dessins, vifs, pieds, duMonde, toits, batis, aretes: toutesLesAretesDeLaScene(scene, cat), dessinsDArete: dessinsDesAretes(scene, cat), lueurs, horsCarte, motifs, coques, piedDesCases, hauteursParCouche: hauteursDesCouches(couches), parLeMonde, provenance };
}

/** Les formes retenues par scène, rebâties sous un autre catalogue ou une autre bibliothèque. */
const formesRetenues = memoParIdentiteEtDeps<Scene, ReturnType<typeof formesBaties>>();

/** Les formes de `scene` sous le catalogue `cat` (`formesBaties`), une fois par scène et par catalogue. */
export const formesDeLaScene = (scene: Scene, cat: Catalogue) => formesRetenues(scene, [cat, versionDeLaBibliotheque()], () => formesBaties(scene, cat));
