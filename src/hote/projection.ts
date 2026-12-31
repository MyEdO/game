/**
 * LA PROJECTION DE L'ÉTAT D'UNE PARTIE (#2898, plan v3 « La forme » ; #2928 M-i), commune aux hôtes du noyau : ce
 * qu'une vue montre, lu champ par champ par les lecteurs de la surface du noyau (`../noyau/index`), chaque liste
 * tranchée aux bornes que l'hôte fixe (`BornesDeLaProjection`), les cases atteignables au tour de l'actif, et ce que le
 * clic du champ désigne (`Designation`). Aucune
 * règle ne se calcule ici : un champ est un lecteur du noyau, ou un champ de l'état lu tel quel (provenance :
 * `scripts/docs/build-hote-texte.mjs`). Chaque champ est une donnée, que chaque hôte met en forme à sa façon.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { heroDuPretire } from '../data/pregens';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import type { DetailRecipe } from '../data/schemas/materials.types';
import type { WallPart } from '../data/schemas/structureAppearance.types';
import { coqueDesPonts } from '../data/schemas/grammaire/carte-ascii';
import { depuisBase64 } from '../lib/base64';
import { dansLeContour } from '../geometry/contour';
import { HAUTEUR_D_ARETE, TH, TW } from '../geometry/iso';
import { garanti } from '../lib/garanti';
import { dataLabel } from '../data/schemas/dataLabel';
import { listeEt, t } from '../i18n';
import { batisConnus, batisDeLaScene, type BatiEnVue } from './batisEnVue';
import { aretesConnues } from './aretesConnues';
import { texteDeLaRevelation } from './journalDesRevelations';
import { iconeDeLaPersonne } from './objectif';
import { banniereDe, banniereDuCombattant, campDuPersonnage, campEnVue, chevronsDuCombattant, type Banniere, type CampEnVue } from './campDuCombattant';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { avecSigne } from '../lib/avecSigne';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import {
  butsAuSol,
  estLaPersonneDuScenario,
  objetsDuScenarioPortes,
  casesDuDeploiement,
  combattantsAPlacer,
  activeCombatant,
  actorIn,
  critiquesEnVigueur,
  idDeLaStructure,
  isStructure,
  ambientScalar,
  ARMES_DU_LIEU,
  boitesAuNiveau,
  candidatsDuDepart,
  campaignStart,
  ECU,
  CLIC_DU_CHAMP,
  coupe,
  enTeteDuPorteur,
  etatDeLaJauge,
  jaugesTenues,
  sureteDe,
  isEngagedWith,
  offreArmee,
  mouvementDuTour,
  corpsQuiPorte,
  pointsDuCorps,
  echelleDe,
  sceneMetresPerTile,
  fenetreDuJeu,
  distanceDeCombat,
  footprintN,
  coteDeLEmpreinte,
  definitionDeVehicule,
  entiteFootTiles,
  etatDeLaBarre,
  offresDeLActif,
  validTargets,
  verbeDeJetDe,
  cleDuGeste,
  endTurnArmed,
  formeDuCombattant,
  porteeDuCombattant,
  vehiculeDuCombattant,
  gestesDExploration,
  gestesDuMobileDuTour,
  rayonDuCorps,
  apercuDuPreview,
  apercuSurLaCible,
  chancesDeLaLigne,
  couvertDeLApercu,
  jetsEnVue,
  consequencesDeLEtape,
  capDuGroupe,
  tientDebout,
  meneurDuMonde,
  stepInteraction,
  casesDeLaPose,
  armedIntentPortee,
  porteesDuTour,
  tileFromKey,
  blocDuCamp,
  blocDuGroupe,
  blocEnTete,
  type IssueDuCamp,
  issueEnVue,
  capEnCombat,
  fermeturesDeLaFenetre,
  combattantEnVue,
  formeInapercue,
  type FormeInapercue,
  consigneDuCiblage,
  entiteConnue,
  nomEnVue,
  porteurEnVue,
  pnjDeSceneEnVue,
  ficheDeLInterlocuteur,
  porteParoleAuLieu,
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
  ligneDeLApercu,
  conversationEnVue,
  toDate,
  formatImperial,
  dayPhase,
  toutesLesAretesDeLaScene,
  dessinsDesAretes,
  masqueDuRegard,
  casesDuGroupe,
  coquesDeLaScene,
  provenanceDesNavires,
  plancherPresent,
  tileKey,
  couleurDeMatiere,
  murDeLApparence,
  buildRoofs,
  sceneDuVolume,
  cretesDesFacades,
  montantsDeLaCouche,
  capsSolid,
  capsSolidDirect,
  DECK_THICKNESS_M,
  hauteurLibreSousLaVoute,
  roofMaterial,
  solDuTerrain,
  horsCarteVuDeHaut,
  terrainDuPourtour,
  displayHeightAt,
  dessusDe,
  facesDuDessus,
  profilDArete,
  facesDuDecor,
  memoByRef,
  posesDesDecors,
  rectJouable,
  sourcesPoseesDeLaScene,
  tileAt,
  visionDuMonde,
  type AreteDessinee,
  type RectDeCases,
  type Scene,
  type CarteEnVue,
  type CompagnieDuPlan,
  type PlanMisEnPage,
  type Etiquette,
  type LieuMisEnPage,
  montreAuNiveau,
  tenantDeLaMarque,
  type Catalogue,
  marquesDuCombattant,
  sourcesDesSoinsTenus,
  type MarqueDEtat,
  isOutOfAction,
  isVehicle,
  type DayPhaseId,
  type ImperialDate,
  type VoyageEnVue,
  type RecitEnVue,
  type ReposEnVue,
  type MarchandEnVue,
  type DepartEnVue,
  type InterludeEnVue,
  type MarcheEnVue,
  type SiteEnVue,
  type ConversationEnVue,
  type Combatant,
  type ConsequenceEnVue,
  type EtatDeLaBarre,
  type GesteDExploration,
  type ModLine,
  type GesteDuJeu,
  type GesteDuNoyau,
  type Jeu,
  type JetEnVue,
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
  type PartVue,
  type SolDuTour,
  type ZoneVisee,
  type FormeDuCombattant,
  type Offre,
  type PorteeDeComposition,
  type Pt,
  type VehiculeDuCombattant,
  elanDe,
  uniteDElan,
  type UniteDElan,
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
  COUCHES_DE_PAYSAGE,
  ID_D_APERCU,
  apercuDuHeros,
  creationDuSiege,
  fabriqueLocale,
  creatureMontree,
  pnjDuRegistre,
  type RaisonDuRefus,
  lanceurDeLaCorde,
  presencesRevelees,
  type PresenceRevelee,
  couperLeTrajet,
  type EndroitDeLaCarte,
  interlocuteursEnScene,
  estATousLesSieges,
  avanceDuTrait,
  iconeDeLObjet,
  type IconId,
} from '../noyau/index';
import { NOM_DE_VERBE } from './verbes.generated';

/** La boîte `b` du plan `monde`, au repère de son cadre, ne coupe-t-elle aucun nom montré au niveau d'indice `niveau`,
 *  chaque nom à l'échelle `echelle` autour de son pivot (`boitesAuNiveau`). Le même pour tout hôte
 *  (`hotes/pions/compagnies.ts`, `piedsDesPions`). PUR. */
export function horsDesNoms(monde: PlanMisEnPage, niveau: number, echelle: number): (b: { x: number; y: number; l: number; h: number }) => boolean {
  const noms = boitesAuNiveau(monde, niveau, echelle).textes.flatMap((t) => t.boites);
  return (b) => !noms.some((n) => coupe(n, b));
}

/** Les jetons de teinte d'une faction sur la carte, du kit (`hotes/kit/jetons.css`) : une teinte par rang, au-delà
 *  elles reviennent ; puis celle d'une compagnie sans faction. */
const TEINTES = Array.from({ length: 12 }, (_, n) => `carte-teinte-${n}`);
const SANS_FACTION = 'carte-sans-faction';

/** Ce que la teinte d'une faction lit d'elle : son id, et sa couleur au catalogue (absente sans elle). */
interface FactionTeintee { readonly id: string; readonly couleur?: string }

/** La teinte de chaque faction du plan `monde`, celles de ses compagnies et des tenants que portent ses marques
 *  (`tenantDeLaMarque`) : sa couleur au catalogue (`Faction.couleur`, `#rrggbb`), sinon le jeton `carte-teinte-<n>` de son
 *  rang, triée par id, parmi celles qui n'en ont pas ; sans faction, `carte-sans-faction`. Le même pour tout hôte
 *  (`hotes/pions/carte.ts`, `planDeLaCarte`). MyEdO/game#5858, MyEdO/game#5989, MyEdO/game#5985, MyEdO/game#7563 PUR. */
export function teintesDesFactions(monde: Pick<PlanMisEnPage, 'compagnies' | 'lieux'>): (faction: FactionTeintee | null) => string {
  const ids = [...new Set([
    ...monde.compagnies.flatMap((c) => (c.faction && !c.faction.couleur ? [c.faction.id] : [])),
    ...monde.lieux.flatMap((l) => {
      const t = tenantDeLaMarque(l);
      return t?.genre === 'faction' && !t.couleur ? [t.id] : [];
    }),
  ])].sort();
  return (f) => (f ? f.couleur ?? TEINTES[ids.indexOf(f.id) % TEINTES.length] : SANS_FACTION);
}

/** La faction du tenant du lieu `l` du plan `monde` : la sienne, celle de la compagnie qui le tient ; `null` : aucune.
 *  PUR. */
function factionDuTenant(monde: Pick<PlanMisEnPage, 'compagnies'>, l: Pick<LieuMisEnPage, 'tenant'>): FactionTeintee | null {
  const t = l.tenant;
  if (t?.genre === 'faction') return t;
  return t?.genre === 'compagnie' ? monde.compagnies.find((c) => c.id === t.id)?.faction ?? null : null;
}

/** La teinte de l'écu que porte la marque du lieu `l` du plan `monde` (`tenantDeLaMarque`), celle de la faction de son
 *  tenant (`teintesDesFactions`, `factionDuTenant`) ; `null` : aucun écu. Le même pour tout hôte. MyEdO/game#7024 PUR. */
export function teinteDeLEcu(monde: Pick<PlanMisEnPage, 'compagnies' | 'lieux'>, l: Pick<LieuMisEnPage, 'tenant' | 'sortie'>): string | null {
  return tenantDeLaMarque(l) ? teintesDesFactions(monde)(factionDuTenant(monde, l)) : null;
}

/** Le point du lieu `id` du plan `monde`, en fractions du plan. PUR. */
export const pointDuLieuDuPlan = (monde: Pick<PlanMisEnPage, 'lieux'>, id: string) => {
  const l = garanti(monde.lieux.find((x) => x.id === id), id, 'lieu du plan');
  return { x: l.x, y: l.y };
};

/** Le point de la compagnie `c` du plan `monde`, en fractions du plan : son lieu, ou le point de sa marche, à la part
 *  faite du tracé de sa route (`couperLeTrajet`). PUR. MyEdO/game#7308 */
export function pointDeLaCompagnie(monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, c: CompagnieDuPlan): { x: number; y: number } {
  return 'lieu' in c.ou ? pointDuLieuDuPlan(monde, c.ou.lieu) : couperLeTrajet(monde, c.ou.marche, c.ou.marche.part).reste[0];
}

/** Les sommets qui restent à la compagnie `c` du plan `monde` devant elle, jusqu'au lieu qu'elle vise, en fractions du
 *  plan ; aucun quand elle se tient à un lieu. PUR. MyEdO/game#7308 */
export const resteDuTrajet = (monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, c: CompagnieDuPlan): readonly { x: number; y: number }[] =>
  ('lieu' in c.ou ? [] : couperLeTrajet(monde, c.ou.marche, c.ou.marche.part).reste.slice(1));

/** Le point de l'endroit `ou` du plan `monde`, en fractions du plan : son lieu, ou le milieu du tracé de sa route. PUR.
 *  MyEdO/game#7308 */
export function pointDeLEndroit(monde: Pick<PlanMisEnPage, 'lieux' | 'routes' | 'cadre'>, ou: EndroitDeLaCarte): { x: number; y: number } {
  if ('lieu' in ou) return pointDuLieuDuPlan(monde, ou.lieu);
  const { route, entre: [de, vers] } = ou;
  return couperLeTrajet(monde, { route, de, vers }, 0.5).reste[0];
}

/** La largeur d'un pion de compagnie, en symboles de lieu. */
export const LARGEUR_DU_PION = 0.62;
/** Le pion d'une compagnie, un écu (`ECU`), en largeurs de son écu : son effectif seul au corps `effectif.corps`, centré
 *  `effectif.haut` au-dessus de sa pointe ; sous l'emblème de sa faction, le disque de rayon `disque.rayon` centré
 *  `disque.haut` au-dessus d'elle porte l'emblème large de `disque.embleme`, et l'effectif passe au corps
 *  `sousLEmbleme.corps`, centré `sousLEmbleme.haut` au-dessus d'elle. Le même pour tout hôte. MyEdO/game#5985 */
const PION = {
  effectif: { corps: 0.62, haut: 0.68 },
  disque: { rayon: 0.3, haut: 0.78, embleme: 0.46 },
  sousLEmbleme: { corps: 0.34, haut: 0.32 },
} as const;
/** Les proportions des armes de la carte du monde que chaque hôte trace : celles d'un lieu (`ARMES_DU_LIEU`), le
 *  contour d'un écu (`ECU`) et le pion d'une compagnie (`PION`). */
export const HERALDIQUE_DE_LA_CARTE = { armes: ARMES_DU_LIEU, ecu: ECU, pion: PION } as const;

/** Où se plante le pion de chaque compagnie du plan `monde` au niveau d'indice `niveau`, ses noms à l'échelle `echelle`,
 *  au repère du cadre : la pointe de son écu. Les compagnies d'un même lieu côte à côte, au-dessus du milieu de son
 *  symbole, une compagnie en marche à son point ; sinon dessous, à droite puis à gauche de lui : à la première place où
 *  la rangée ne couvre aucun nom montré (`horsDesNoms`), la première quand toutes en couvrent un. Le même pour tout
 *  hôte (`hotes/pions/compagnies.ts`, `planDeLaCarte`). MyEdO/game#5858, MyEdO/game#5985 PUR. */
export function piedsDesPions(monde: PlanMisEnPage, niveau: number, echelle: number): ReadonlyMap<string, { x: number; y: number }> {
  const { w: L, h: H } = monde.cadre;
  const cote = (monde.symbole * L) / monde.niveaux[niveau];
  const largeur = cote * LARGEUR_DU_PION;
  const pas = largeur * 1.1;
  const haut = largeur * ECU.hauteur;
  const libre = horsDesNoms(monde, niveau, echelle);
  const rangees = new Map<string, CompagnieDuPlan[]>();
  for (const c of monde.compagnies) {
    const cle = 'lieu' in c.ou ? c.ou.lieu : c.id;
    rangees.set(cle, [...(rangees.get(cle) ?? []), c]);
  }
  return new Map([...rangees.values()].flatMap((rangee) => {
    const p = pointDeLaCompagnie(monde, rangee[0]);
    const [x, y] = [p.x * L, p.y * H];
    const long = largeur + pas * (rangee.length - 1);
    const places = [
      [0, 'lieu' in rangee[0].ou ? -cote * 0.15 : 0], [0, cote / 2 + haut], [cote / 2 + long / 2, haut / 2], [-cote / 2 - long / 2, haut / 2],
    ];
    const [dx, dy] = places.find(([dx, dy]) => libre({ x: x + dx - long / 2, y: y + dy - haut, l: long, h: haut })) ?? places[0];
    return rangee.map((c, i) => [c.id, { x: x + dx + (i - (rangee.length - 1) / 2) * pas, y: y + dy }] as const);
  }));
}

/** Le nom posé du lieu `l` montré au niveau de zoom d'indice `niveau` (`montreAuNiveau`), `null` sinon. Le même
 *  pour tout hôte (`hotes/pions/carte.ts`, `pointDuLieu`). PUR. */
export function etiquetteAuNiveau(l: Pick<LieuMisEnPage, 'etiquette' | 'apparition'>, niveau: number): Etiquette | null {
  return montreAuNiveau(l, niveau) ? l.etiquette : null;
}

/** Le symbole du lieu `l` du plan `plan` au niveau de zoom d'indice `niveau` et son échelle : entier là où il se montre
 *  (`montreAuNiveau`), à l'échelle d'un lieu sans nom (`PlanMisEnPage.echelleSansNom`) avant ; `null` : le lieu n'a pas
 *  de symbole, il est un point. Le même pour tout hôte (`hotes/pions/carte.ts`, `pointDuLieu`). MyEdO/game#5728 PUR. */
export function marqueAuNiveau(plan: Pick<PlanMisEnPage, 'echelleSansNom'>, l: Pick<LieuMisEnPage, 'symbole' | 'apparition'>, niveau: number): { symbole: string; echelle: number } | null {
  return l.symbole ? { symbole: l.symbole, echelle: montreAuNiveau(l, niveau) ? 1 : plan.echelleSansNom } : null;
}

/** Un combattant projeté ; `camp` se lit du camp du groupe (`campEnVue`). */
export interface CombattantProjete {
  id: string;
  nom: string;
  camp: CampEnVue;
  /** Le camp nommé où il se bat, quand la bataille en oppose plus de deux (`banniereDe`) ; `null` sinon. */
  banniere: Banniere | null;
  /** Son rang de carrière en chevrons (`chevronsDuCombattant`). */
  chevrons: number | undefined;
  pb: [courant: number, max: number];
  avantage: number;
  /** L'unité de `avantage` (`uniteDElan`). */
  uniteDElan: UniteDElan;
  /** Sa case et sa couche (`Combatant.pos`, `z` absent : 0) ; `null` sans position. */
  pos: [x: number, y: number, z: number] | null;
  /** Ce dont sa figure se montre en avant de sa case, en cases (`avanceDuTrait`) ; `null` : elle s'y tient. */
  avance: [dx: number, dy: number] | null;
  /** Distance de l'actif en vue, en cases (`distanceDeCombat`) ; `null` sans position ou sans actif en vue. */
  distance: number | null;
  /** Engagé avec l'actif en vue (`engagedWith`). */
  engage: boolean;
  /** Ses États (`conditions`), chacun avec sa valeur. */
  etats: { id: string; valeur: number }[];
  /** La hauteur de son vol, en pieds (`Combatant.altitude`) ; 0 au sol, négative sous la surface de l'eau. */
  altitude: number;
  /** D'une coque (`isVehicle`), l'id de la rangée de chacun de ses Critiques en vigueur (`critEntriesSuffered`) ; vide pour un corps. */
  critiques: string[];
  horsCombat: boolean;
  /** Hors de combat au sens de la règle (`isOutOfAction`), que l'hôte éteint ; `horsCombat` n'en est que la part
   *  retirée du combat, mort ou sorti. */
  horsDAction: boolean;
  /** Sorti vivant de la rencontre (`outOfRencontre`, quelle qu'en soit la raison, `exitReason`) : hors du combat sans y
   *  être tombé. */
  sorti: boolean;
  /** Ce qui le cache à ses adversaires, que le groupe sait (`formeInapercue`) ; `null` : rien. */
  inapercu: FormeInapercue | null;
  /** Ce qu'il porte (`porteeDuCombattant`) ; `null` : son espèce n'a aucune race de rendu. */
  portee: PorteeDeComposition | null;
  /** La forme de son corps (`formeDuCombattant`) ; `null` : son espèce n'a aucun plan de bestiaire, ou y est omise. */
  forme: FormeDuCombattant | null;
  /** Le véhicule ou l'engin qu'il est (`vehiculeDuCombattant`) ; `null` : ni l'un ni l'autre. */
  vehicule: VehiculeDuCombattant | null;
  /** Le dessin du véhicule entier qu'il est, à son cap, et son sommet (`vueDuVehicule`) ; `null` : ni véhicule, ni
   *  dessin. */
  vue: (VueDuVehicule & { sommet: number }) | null;
  /** La réserve du véhicule qu'il est (`VehicleData.reserve`) : son score et sa plage sûre ; absente sans réserve. EW 18 l.7-15 */
  reserve?: { id: string; libelle: string; score: number; surete: [min: number, max: number] };
  /** Le côté de l'empreinte de son corps, en cases (`footprintN` : 2 pour un Grand). */
  empreinte: number;
  /** Le rayon (m) de son corps (`rayonDuCorps`), sur une scène au déplacement libre. */
  rayonM?: number;
  /** La créature du Bestiaire qu'il est (`creatureId`) ; `null` : un personnage ou un statbloc. */
  creature: string | null;
  /** Monture, le combattant qui la chevauche (`riderId`) ; `null` : personne. */
  cavalier: string | null;
  /** Ligne de grappin, le combattant qui la tient (`lanceurDeLaCorde`) ; `null` : personne. MyEdO/game#7418 */
  lanceur: string | null;
  /** Ce que le scénario de la bataille met en jeu en lui (`insigneDuScenario`) ; `null` : rien. */
  insigne: InsigneDuScenario | null;
}

/** L'enseigne d'un combattant que le scénario met en jeu : l'icône de l'objet qu'il porte et leur nombre, ou celle de la personne, attachée ou non,
 *  et le camp de qui la mène. MyEdO/game#5215 */
export interface InsigneDuScenario { icone: string; nombre: number; meneur: CampEnVue | null }

/** Une entité de la scène en exploration : id, genre, nom, case et couche (`SceneEntity.z`, absent : 0). */
export interface EntiteProjetee {
  id: string;
  genre: string;
  nom: string | null;
  pos: [x: number, y: number, z: number];
}

/** Une face d'un décor en volume : ses sommets, en cases continues dans le plan (la case centrée sur l'entier) et en
 *  mètres en hauteur, la couleur de sa matière (`couleurDeMatiere`) et, d'une matière de mur, le dessin de ce mur et
 *  sa palette (`murDeLApparence`). MyEdO/game#6082 MyEdO/game#6515 */
export interface FaceEnVue { sommets: [x: number, y: number, hM: number][]; couleur: string; mur: { svg: string; palette: Record<string, string> } | null }

/** L'appareil d'un flanc de pierre : les assises d'une apparence de structure (`StructureAppearanceDef.detail.courses`)
 *  et la teinte de sa face (`face`). MyEdO/game#6518 */
export type AppareilEnVue = NonNullable<DetailRecipe['courses']> & { face: string };

/** Le motif d'un terrain (`TerrainDef.motif`) : sa tuile par face qu'elle habille. */
type MotifDeTerrain = NonNullable<Catalogue['terrains.json'][number]['motif']>;

/** Une case montrée : sa couche `z`, son terrain, son sol (`solDuTerrain` : ses deux tons, s'il est bâti, son rang sur ses voisins), sa hauteur
 *  d'affichage en mètres (`displayHeightAt`, le bloc plein d'un mur compris), 1 explorée ou 2 vue (`visionDuMonde`, au
 *  plan `sol` de sa couche), et l'appareil de ses flancs, sa clé dans `appareils` : celui de l'apparence d'une crête
 *  de façade couronnée (`cretesDesFacades`) dont la case maçonnée est dans sa colonne, à son étage ou au-dessus, ou du
 *  corps couronné dont elle est une partie, à défaut celui que nomme son terrain (`TerrainDef.appareil`), ou
 *  celui du bloc plein qu'elle coiffe, `null` sans l'un ni l'autre ; `dalle`, faux quand cet appareil est celui du bloc
 *  coiffé : son dessus garde le sol de son terrain ; `pente`, son dessus quand il se raccorde à ses voisines (`PenteEnVue`). `piedM` est la hauteur en mètres d'où se dressent ses flancs : 0 pour une case de la couche du sol ou qui
 *  coiffe un bloc plein (`capsSolidDirect`) ; pour une case posée par un navire dessiné, `coques`, le pont le plus bas
 *  au-dessus de sa cale, sa coque dessinée remplaçant ses flancs dessous ; pour le plancher d'une autre couche haute,
 *  le dessous de ce qui surplombe : la dalle d'un tablier (`DECK_THICKNESS_M`), ou, sur un passage que borde une masse
 *  pleine (`capsSolid`), sa maçonnerie descendue jusqu'à la hauteur libre de sa voûte
 *  (`hauteurLibreSousLaVoute`) au-dessus du sol du passage : un étage par défaut, la hauteur d'un cavalier sous la voûte
 *  d'une porte d'enceinte (#6529), celle de son type de bâtiment sinon (#6532).
 *  `sous` est la case montrée dessous, dans sa colonne, quand elle surplombe ; `navire`, l'id du navire dont un pont
 *  la pose (`provenanceDesNavires`), absent hors des ponts. MyEdO/game#6518 */
export interface CaseEnVue { z: number; terrain: string; teintes: [clair: string, sombre: string]; bati: boolean; priorite: number; hauteurM: number; piedM: number; vue: 1 | 2; appareil: string | null; dalle?: false; pente: PenteEnVue | null; sous: CaseEnVue | null; navire?: string }

/** Le dessus d'une case qui se raccorde à ses voisines (`dessusDe`, `Dessus.pente`) : ses faces (`facesDuDessus`), en
 *  pente ou en marches (`marches`) rangées de bas en haut, leurs sommets en cases continues et en mètres ; et le bord de
 *  ce dessus le long de chacun de ses côtés (`profilDArete`), en points [t, hauteur en mètres] du premier coin (t = 0)
 *  au second (t = 1), dans le sens des aiguilles d'une montre vu du ciel (`COINS_DES_BORDS`). `null` : un dessus plat,
 *  à la hauteur `hauteurM`. MyEdO/game#6531 */
export interface PenteEnVue { faces: [x: number, y: number, hM: number][][]; marches: boolean; bords: Record<CoteDuBord, [t: number, hM: number][]> }

/** Un côté d'une case. */
export type CoteDuBord = 'N' | 'E' | 'S' | 'O';
/** Les deux coins de chaque côté d'une case (`PenteEnVue.bords`), relatifs à son centre, du premier au second. */
export const COINS_DES_BORDS: Record<CoteDuBord, [[number, number], [number, number]]> = {
  N: [[-0.5, -0.5], [0.5, -0.5]],
  E: [[0.5, -0.5], [0.5, 0.5]],
  S: [[0.5, 0.5], [-0.5, 0.5]],
  O: [[-0.5, 0.5], [-0.5, -0.5]],
};

/** Le bord du dessus `d` de A à B (`profilDArete`), en points [t, hauteur] sans doublon consécutif (`PenteEnVue.bords`). */
const bordDuDessus = (d: ReturnType<typeof dessusDe>, A: { x: number; y: number }, B: { x: number; y: number }): [number, number][] => {
  const profil = profilDArete(d, A, B);
  const points = profil.flatMap(([h0, h1], k): [number, number][] => [[k / profil.length, h0], [(k + 1) / profil.length, h1]]);
  return points.filter(([t, hM], i) => i === 0 || t !== points[i - 1][0] || hM !== points[i - 1][1]);
};

/** La pente de la case (x, y, z) de `scene` (`PenteEnVue`), `null` si son dessus est plat. */
function penteDeLaCase(scene: Scene, x: number, y: number, z: number, terrain: string, cat: Catalogue): PenteEnVue | null {
  const d = dessusDe(scene, x, y, z, cat);
  if (!d.pente) return null;
  const coin = ([dx, dy]: [number, number]) => ({ x: x + dx, y: y + dy });
  const bords = Object.fromEntries(Object.entries(COINS_DES_BORDS).map(([cote, [a, b]]) => [cote, bordDuDessus(d, coin(a), coin(b))])) as PenteEnVue['bords'];
  return { faces: facesDuDessus(d, terrain).map((f) => f.poly.map((p): [number, number, number] => [p.x, p.y, p.h])), marches: d.marches, bords };
}

/** Le terrain que le groupe connaît, tel qu'un affichage le dessine : à chaque case, la couche que le regard montre
 *  (`masqueDuRegard`). */
export interface TerrainEnVue {
  /** Les dimensions de la scène, comme `plateauDeLaScene` les nomme. */
  w: number;
  h: number;
  /** Le côté d'une case, en mètres (`sceneMetresPerTile`). */
  metresParCase: number;
  /** Chaque case, rangée par rangée, à sa couche montrée, la plus haute que le masque du regard laisse (octet 0 de son
   *  plan `sol`) et dont le plancher est présent (`plancherPresent`) : `null` sans couche montrée ou inconnue
   *  (`CaseEnVue`). */
  cases: (CaseEnVue | null)[];
  /** Par id d'apparence de structure qu'une case ou une crête nomme, son appareil (`AppareilEnVue`). MyEdO/game#6518 */
  appareils: Record<string, AppareilEnVue>;
  /** Les crêtes des façades couronnées de la scène (`cretesDesFacades`) dont la case est montrée : la case qui la porte, le côté
   *  de cette case où elle se dresse, l'appareil de son apparence (sa clé dans `appareils`, `null` si elle n'en porte
   *  pas) et les faces des volumes fermés de sa couronne sur cette arête (`couronnesDesParcours`), tournées vers leur
   *  dehors, chacune à sa pièce (parapet, bande, arase, merlon) et à la teinte que l'apparence lui donne
   *  (`wallPartColor`). MyEdO/game#6528 */
  cretes: { case: [x: number, y: number, z: number]; cote: 'N' | 'E' | 'S' | 'O'; appareil: string | null; faces: (FaceEnVue & { piece: WallPart })[] }[];
  /** Les montants des planchers en surplomb (`montantsDeLaCouche`) dont la case qui les porte est montrée : cette case, et
   *  leurs deux bouts, le dessous de la dalle puis le sol qui les porte, à la couleur de leur matière. */
  montants: { case: [x: number, y: number, z: number]; face: FaceEnVue }[];
  /** Par couche de la scène, la hauteur d'affichage en mètres de chacune de ses cases, rangée par rangée
   *  (`displayHeightAt`) : celle où se pose ce qui s'y tient. */
  hauteursParCouche: Record<number, number[]>;
  /** Les coques dessinées de la scène (`coquesDeLaScene`) dont une case est montrée : celle d'un navire posé par ses
   *  ponts, sa seule coque (`VehicleData.dessins`) sous eux, et une coque terrestre ou un engin de siège posé, le corps
   *  entier (`vues`). Pour chacune, l'id de son entité, le centre de ses ponts ou de son empreinte en cases
   *  continues, la hauteur en mètres où il se pose (`hM` : 0 à la flottaison, le sol de sa case sinon), son dessin au
   *  cap (`vueAuCap`), et la case la plus au fond de ses ponts ou de son empreinte (`depth` la plus petite) : il se
   *  peint juste avant elle. MyEdO/game#6461 MyEdO/game#6491 MyEdO/game#6522 */
  coques: { id: string; centre: [x: number, y: number]; hM: number; fond: [x: number, y: number]; dessin: VueDuVehicule }[];
  /** Les ids des corps que le plateau montre lui-même, que leur pion désigne sans figure : les navires posés par leurs
   *  ponts (`provenanceDesNavires`), ses cases, les coques et engins dessinés (`coques`), et la structure de chaque
   *  arête qui en porte une (`idDeLaStructure`), dessinée par sa pièce. MyEdO/game#6461 MyEdO/game#6491 MyEdO/game#6522 */
  parLeMonde: string[];
  /** Les arêtes dessinées de la scène, ponts des navires compris (`toutesLesAretesDeLaScene`), dont une case est montrée
   *  et connue à leur couche ou au-dessus (le mur d'un étage sous le plancher du dessus), chacune avec son pied, ses
   *  dessins (`dessinsDesAretes` : celui de sa pièce, celui du mur qui monte au-dessus, `null` quand la pièce emplit
   *  seule l'arête), `null` sans dessin, et ses
   *  `etages` : 1 pan d'un côté de case (`metresParCase`), coupée comme sur un plateau de jeu, ou abattue ; autant de pans qu'en tient
   *  sa hauteur (`AreteDessinee.hauteurM`) quand un plancher montré ou un toit montré la couvre, jusqu'à l'égout de ce
   *  toit (`RoofEl.eaveHeightM`), qu'un socle de relief hausse au-dessus d'elle, sans dépasser le dessous du plancher qui
   *  surplombe une de ses cases (`CaseEnVue.piedM`) ; tout son dénivelé quand elle s'escalade (`AreteDessinee.escaladee`), et montrée si le sol de son pied l'est ; et `navire`, l'id du navire dont un pont la pose
   *  (`provenanceDesNavires`), absent hors des ponts. Un pan debout sans plancher à son étage se montre avec le sol sous lui, et l'arête d'en bas monte jusqu'à son pied. MyEdO/game#6476 MyEdO/game#6515 MyEdO/game#5217 */
  aretes: (Pick<AreteDessinee, 'cle' | 'cases' | 'milieu' | 'sens' | 'pied' | 'piece' | 'famille' | 'palette' | 'escaladee'> & { dessin: { piece: string; mur: string | null } | null; etages: number; navire?: string })[];
  /** Par terrain des cases et du pourtour qui en porte un, son motif (`TerrainDef.motif` : les tuiles de son dessus, de ses
   *  flancs et du sommet de ses flancs). MyEdO/game#6457 #6476 */
  motifs: Record<string, MotifDeTerrain>;
  /** Les décors connus (`entitesConnues`, genre `prop`) et ceux que le terrain ou le bâti posent sans entité (arbres d'un
   *  bois, ornements d'un bâtiment : `PoseDeDecor.entId` absent, l'id de leur pose, `PoseDeDecor.cle`), posés à une
   *  couche montrée de leur case, `surplombe` quand un plancher montré les couvre, chacun avec les faces de son volume
   *  (`posesDesDecors`, `facesDuDecor`), `null` pour un décor sans volume, et son dessin (`PropData.svg`), posé à
   *  l'ancre de sa recette (`PoseDeDecor.ancre`) et retourné quand son cap (`PoseDeDecor.cap`) regarde l'est ou
   *  l'ouest, un quart de tour échangeant à l'écran les deux axes de la grille ; `null` pour un décor sans dessin ; et la
   *  hauteur de son pied en mètres (`PoseDeDecor.piedM`) ; et `navire`, l'id du navire qui l'emporte
   *  (`provenanceDesNavires`), absent pour un décor qu'aucun navire n'emporte ; et `vif`, un décor
   *  qui éclaire ou porte un métal ou une gemme. MyEdO/game#6476 MyEdO/game#6515 */
  decors: (EntiteProjetee & { faces: FaceEnVue[] | null; dessin: { svg: string; miroir: boolean; ancre: [x: number, y: number] } | null; piedM: number; vif?: true; surplombe?: true; navire?: string })[];
  /** Les nappes de toit (`buildRoofs`) que le regard ne lève pas et que le groupe connaît (plan `toit` de
   *  `VisionDuMonde`), chacune avec sa clé, ses faces (pans, avant-toits, rives, pignons), la tuile de couverture de sa
   *  matière (`RoofMaterialDef.motif`), `null` sans tuile, et son état : 2 vue, 1 explorée. MyEdO/game#6476 */
  toits: { cle: string; faces: FaceEnVue[]; tuile: string | null; vue: 1 | 2 }[];
  /** Le palier de la lumière ambiante de la scène (`ambientScalar`, de 0 les ténèbres à 1 le plein jour). MyEdO/game#6441 */
  palier: number;
  /** Les sources de lumière posées (`sourcesPoseesDeLaScene`) à la couche montrée de leur case, connue, celles que l'hôte
   *  allume : leur foyer en cases, leur rayon en cases et leur couleur. MyEdO/game#6441 */
  lueurs: { x: number; y: number; rayonCases: number; couleur: string }[];
  /** Ce qui se voit au-delà des bords de la carte (`horsCarteEnVue`, le hors-carte que l'hôte pose) : le sol du
   *  pourtour (`solDuTerrain` de son terrain, `null` en intérieur), la largeur en cases du fondu où il se perd, et la
   *  pénombre où il se perd. MyEdO/game#6438 */
  horsCarte: { sol: { terrain: string; teintes: [clair: string, sombre: string]; bati: boolean; priorite: number } | null; fonduCases: number; penombre: string };
  /** Les maisons du format des villes (`Scene.emprises`) dont une case est montrée. MyEdO/game#5217 */
  batis: (BatiEnVue & { vue: 1 | 2 })[];
  /** Le rectangle de cases où se joue la scène (`rectJouable`) ; ses cases au-delà sont du décor, sa lisière
   *  (`Scene.lisiere`, semée par `sceneEnJeu`). MyEdO/game#6441 MyEdO/game#6459 */
  zoneJouable: RectDeCases;
  /** Les buts au sol de l'objectif de la bataille (`butsAuSol`) : leurs cases, à la couche montrée ou à la plus basse d'une
   *  case inconnue, le camp qui en a l'avantage (celui d'une arrivée, celui qui tient un lieu, `null` à égalité), sa bannière
   *  (`banniereDe`), son nom, et ce qu'on y prend, l'icône de chaque objet ou de la fouille qui y reste à faire, à sa place, `auFond` de l'eau d'où l'on en sort plusieurs. Vide sans but au sol. MyEdO/game#5215 */
  buts: { cases: [x: number, y: number, z: number][]; camp: Exclude<CampEnVue, 'neutre'> | null; banniere: Banniere | null; nom: string | null; objets: { icone: string; pos: [x: number, y: number, z: number]; auFond?: true }[] }[];
  /** L'état dont la scène est au déplacement libre (`Scene.deplacement`), que l'hôte bâtit en 3D : ce terrain n'a alors
   *  aucune case. MyEdO/game#7456 */
  libre?: Jeu & { readonly catalogue: Catalogue };
  /** Ce que cette scène montre à son sol. */
  sol?: SolEnVue;
  /** Les drapeaux de cette scène, l'état de ses portes (`porteBatieOuverte`). */
  drapeaux?: Scene['flags'];
}

/** Une nappe au sol d'une scène au déplacement libre : son contour au plan de la scène, son étage, et sa teinte (`null` :
 *  la zone que vise le geste d'un adversaire, `EtatDeJeu.actorAoe`). */
export interface NappeAuSol { contour: Pt[]; z: number; couleur: string | null }
/** Le sol d'une scène au déplacement libre : ses nappes, et ce qu'en voit le groupe à l'étage `z`, part après part (`solEnVue`). */
export interface SolEnVue { nappes: NappeAuSol[]; vu(z: number): Iterable<PartVue> }

/** Une offre de la vue : l'action, ses candidats ouverts comptés, son coût en mots, la part de l'économie du tour
 *  qu'elle prend (`Offre.economie`, son id), et pourquoi elle est fermée quand aucun candidat ne l'ouvre (`refus`,
 *  la raison de son premier candidat ; `null` : ouverte). */
export interface OffreEnVue {
  id: string;
  n: number;
  cout: string | null;
  economie: Offre['def']['coutAction'];
  refus: RaisonDuRefus | null;
  /** L'offre est armée (`offreArmee`) : son intention visée, ou son mode celui du combat. */
  armee: boolean;
  /** Le geste qui joue l'offre sans argument (`Offre.geste`) ; `null` : elle s'offre par candidat, ou sa case attend un
   *  paramètre que seule la console choisit. */
  geste: GesteDuNoyau | null;
  /** L'entité du champ qui porte l'offre sans argument (`Offre.porteurId`). */
  porteur?: string;
  /** Les candidats d'une offre qui s'offre par candidat (le sort, l'arme, l'attaque de trait), chacun nommé, le
   *  contexte qui le désigne (`offreDesignee`), le geste qui le joue et la raison qui le refuse ; vide pour une offre
   *  sans argument. */
  candidats: CandidatEnVue[];
}

/** Un candidat d'une offre : son nom (`Offre.candidat`, sinon l'entité du champ qui le porte), l'entité qui le porte
 *  (`Offre.porteurId`), son contexte, le geste qui le joue (`Offre.geste`), son refus, et s'il est armé (`offreArmee`). */
export interface CandidatEnVue {
  nom: string;
  porteur?: string;
  ctx: Offre['args'];
  geste: GesteDuNoyau | null;
  refus: RaisonDuRefus | null;
  armee: boolean;
}

/** Les éléments au plus de chaque liste de la projection, le reste compté (`enPlus`) : les combattants après l'actif et
 *  ses engagés, les offres ouvertes, les cibles, les gestes d'exploration, les entités de la scène. */
export interface BornesDeLaProjection {
  autres: number;
  offres: number;
  cibles: number;
  gestes: number;
  entites: number;
}

/** Les bornes d'une projection qui porte tout : celle d'un hôte qui ne pagine rien. */
export const PROJECTION_SANS_BORNE: BornesDeLaProjection = { autres: Infinity, offres: Infinity, cibles: Infinity, gestes: Infinity, entites: Infinity };

/**
 * L'étape de cascade que la fenêtre rend.
 */
export interface EtapeProjetee {
  /** L'id de l'étape. */
  id: string;
  /** Son genre (`CascadeStep.kind`). */
  genre: string;
  /** Son interaction (`stepInteraction`). */
  interaction: string;
  /** Les clés de son choix. */
  choix: string[];
  /** Les conséquences d'une étape sans ligne de jet (`consequencesDeLEtape`) : prévues tant qu'elle attend sa
   *  validation, appliquées ensuite ; absentes si elle n'en publie aucune. Une étape à jet les publie sur ses lignes
   *  (`LigneDeJet.consequences`). */
  consequences?: ConsequenceEnVue[];
}

/** Le moment de jeu `minute` en texte : sa date impériale (`jourImperial`) et son heure, « 33 Jahrdrung 2512 CI · 08:00 ». */
export const quandDuMonde = (minute: number): string => formatImperial(minute);

/** La projection : ce que la vue montre, et rien de plus. Les listes `cibles`, `offres`, `voisins`, `gestes` et
 *  `entites` sont bornées (`BornesDeLaProjection`), le reste compté ; `jets`, `exploration.heros`, `voyage`, `carte`,
 *  `monde`, `recit`, `repos`, `marchand`, `marche`, `site`, `interlude` et `conversation` ne le sont pas, la donnée de la fenêtre,
 *  du groupe, de la carte, du trajet, de l'échoppe, du marché, du site, de l'interlude ou du dialogue les borne. */
export interface Projection {
  pas: number;
  ecran: Jeu['screen'];
  scene: { id: string; nom: string } | null;
  /** L'heure de la partie : sa date impériale (`toDate`) et son moment du jour (`dayPhase`). */
  temps: { date: ImperialDate; moment: { id: DayPhaseId; nom: string } };
  /** Le trajet en cours (`voyageEnVue`), `null` sans lui. */
  voyage: VoyageEnVue | null;
  /** La carte du monde qui tient la main (`carteEnVue`), `null` sans elle. */
  carte: CarteEnVue | null;
  /** Le plan mis en page de la carte de la partie, hors de toute fenêtre (`mondeEnVue`), `null` sans carte. */
  monde: PlanMisEnPage | null;
  /** Le récit du trajet qui tient la main (`recitEnVue`), `null` sans lui. */
  recit: RecitEnVue | null;
  /** La nuit à régler (`reposEnVue`), `null` hors du repos. */
  repos: ReposEnVue | null;
  /** L'échoppe qui tient la main (`marchandEnVue`), `null` sans elle. */
  marchand: MarchandEnVue | null;
  /** Le départ que le groupe prépare (`departEnVue`), `null` sans lui. */
  depart: DepartEnVue | null;
  /** Le marché de cargaison qui tient la main (`marcheEnVue`), `null` sans lui. */
  marche: MarcheEnVue | null;
  /** Le site où se tient le groupe (`siteEnVue`), `null` hors de tout site. */
  site: SiteEnVue | null;
  /** L'interlude qui tient la main (`interludeEnVue`), `null` sans lui. */
  interlude: InterludeEnVue | null;
  /** La conversation en cours (`conversationEnVue`), `null` hors dialogue. */
  conversation: ConversationEnVue | null;
  /** La fenêtre qui tient la main, en combat comme hors combat, ses gestes (un verbe, et le flux d'un verbe de jet),
   *  ceux qui sont fermés maintenant avec leur raison, par l'identité du geste (`cleDuGeste`, `fermeturesDeLaFenetre`),
   *  et l'id que ses gestes désignent (`pid`, `argumentsPosesDuGeste`) ; pour la cascade, son étape courante
   *  (`EtapeProjetee`). */
  fenetre: { cle: string; proprietaire: ProprietaireDeLaFenetre; gestes: GesteDuJeu[]; fermes: Record<string, RaisonDuRefus>; pid: string | null; etape?: EtapeProjetee } | null;
  /** Les jets de la fenêtre qui tient la main (`jetsEnVue`), avec leur état, les valeurs visibles au siège et
   *  le DR net d'un Test opposé tranché et révélé. Les zones reprennent cette lecture. */
  jets: JetEnVue[];
  combat: null | {
    round: number;
    /** Le rang de l'actif dans l'ordre du tour en vue (`ordreEnVue`), `null` avant le premier tour ou quand l'actif
     *  n'est pas en vue. */
    tour: number | null;
    /** Les combattants de l'ordre du tour en vue (`ordreEnVue`). */
    tours: number;
    fin: IssueDuCamp | null;
    /** L'actif, `null` quand il n'est pas en vue (`combattantEnVue`). */
    actif: (CombattantProjete & { action: 'libre' | 'prise'; mouvement: [restant: number, total: number] }) | null;
    /** L'aperçu du premier clic du champ (`battle.preview`), que le second confirme. */
    apercu: Apercu | null;
    /** La barre de l'actif (`etatDeLaBarre`) : sa forme, et la raison d'une barre fermée (`null` : ouverte). */
    barre: { forme: EtatDeLaBarre['forme']; raison: RaisonDuRefus | null };
    intention: string | null;
    finDeTourArmee: boolean;
    cibles: { liste: string[]; enPlus: number };
    /** Les offres de l'actif, `null` sans offre (`offresDuTour`). */
    offres: { liste: OffreEnVue[]; enPlus: number } | null;
    /** Les gestes d'arête du mobile du tour (`gestesDuMobileDuTour`), chacun prêt à jouer. */
    gestes: { liste: GesteDExploration[]; enPlus: number };
    /** Les combattants en vue (`combattantsTries`) : l'actif, ses engagés, puis au plus `BornesDeLaProjection.autres`
     *  autres, par distance croissante. */
    voisins: { liste: CombattantProjete[]; enPlus: number };
  };
  /** Ce que le groupe peut jouer hors combat, chaque geste prêt à jouer (`gestesDExploration`), avec ou sans scène ;
   *  `null` en combat. */
  gestes: { liste: GesteDExploration[]; enPlus: number } | null;
  /** Les êtres que des sorts en cours révèlent au siège local (`presencesRevelees`), au combat comme hors de lui. */
  presences: PresenceRevelee[];
  /** Le plateau d'exploration, `null` en combat ou sans scène. */
  exploration: null | {
    /** La case du groupe, son étage quand la scène en a plusieurs, son cap (`capDuGroupe`). */
    groupe: [x: number, y: number];
    etage: number | null;
    cap: string | null;
    /** Les héros du groupe, le meneur (`meneurDuMonde`) d'abord, chacun à la case du groupe. */
    heros: CombattantProjete[];
    /** Les entités de la scène que le groupe connaît (`entiteConnue`), chacune à sa case : décors, PNJ, objets ; hors
     *  des corps que le plateau montre lui-même (`TerrainEnVue.parLeMonde`). */
    entites: { liste: EntiteProjetee[]; enPlus: number };
  };
  refus: { raison: RaisonDuRefus; nonce: number } | null;
  journal: number;
}

/** L'aperçu du premier clic : son genre, sa cible ou sa case, les cases que couvre en chemin le corps qui se déplace
 *  (`casesDuTrajet`, vide sans déplacement), son coût, et le couvert de sa cible que l'attaque aperçue
 *  applique (`couvertDeLApercu`), `null` sans couvert ou sans attaque. */
export interface Apercu {
  genre: string;
  cible: string | null;
  case: [x: number, y: number, z: number] | null;
  chemin: [x: number, y: number, z: number][];
  cout: number | null;
  couvert: ModLine | null;
}

/** Qui tient la main d'une fenêtre : `tous` les sièges, `aucun` propriétaire (l'hôte), ou un `porteur`, nommé par
 *  l'état (`null` : l'état ne le nomme pas). Un hôte le dit en ses mots ; jamais un id. */
export type ProprietaireDeLaFenetre = { genre: 'tous' } | { genre: 'aucun' } | { genre: 'porteur'; nom: string | null };

/** Le propriétaire d'une fenêtre (`fenetreDuJeu`) : tous les sièges (`estATousLesSieges`) ; sans id, aucun (`modalOwnerOf`) ; un id, son porteur
 *  (`nomEnVue`). */
export const proprietaireDeLaFenetre = (etat: Jeu, proprietaire: string | undefined | null): ProprietaireDeLaFenetre => {
  if (proprietaire == null) return { genre: 'aucun' };
  if (estATousLesSieges(proprietaire)) return { genre: 'tous' };
  return { genre: 'porteur', nom: nomEnVue(etat, proprietaire) };
};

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

/** Le combattant `id` qu'une zone de l'écran peut montrer : un porteur de la partie (`porteurParId`), un candidat
 *  (`candidatsOfferts`) compris, sinon un PNJ de la scène en vue (`pnjDeSceneEnVue`), l'interlocuteur du dialogue (`ficheDeLInterlocuteur`) ou d'une autre (`pnjDuRegistre`), un porte-parole du lieu (`porteParoleAuLieu`), sinon, à l'id de son aperçu
 *  (`ID_D_APERCU`), le héros que crée le siège, sa carrière choisie (`apercuDuHeros`), sinon qui s'offre au départ en préparation
 *  (`candidatsDuDepart`), sinon un pré-tiré du catalogue de la partie (`pretireDuCatalogue`) ou une de ses créatures (`idDeCreatureMontree`). MyEdO/game#5236, MyEdO/game#6916, MyEdO/game#7160 */
export const combattantDeLEcran = (etat: EtatPourLaProjection, id: string): Combatant | undefined => {
  if (id.startsWith(CREATURE_MONTREE)) return creatureMontree(id.slice(CREATURE_MONTREE.length), id, catalogueDu(etat));
  const brouillon = id === ID_D_APERCU ? creationDuSiege(etat)?.brouillon : undefined;
  const interlocuteur = ficheDeLInterlocuteur(etat);
  return porteurParId(etat, id) ?? pnjDeSceneEnVue(etat, id) ?? (interlocuteur?.id === id ? interlocuteur : undefined) ?? pnjDuRegistre(etat, id) ?? porteParoleAuLieu({ ...etat, catalogue: catalogueDu(etat) }).find((p) => p.heros.id === id)?.heros ?? (brouillon?.careerId ? apercuDuHeros(brouillon) : undefined)
    ?? candidatsDuDepart({ ...etat, catalogue: catalogueDu(etat) }).find((c) => c.id === id)?.heros
    ?? pretireDuCatalogue(catalogueDu(etat), id);
};

/** Le document SVG de l'emblème que porte la portée `portee` (`dessinDeLEmbleme`), à peindre par l'hôte. MyEdO/game#6427 */
export const svgDeLEmblemePorte = (portee: PorteeDeComposition | null | undefined): string | undefined =>
  portee?.embleme && dessinDeLEmbleme(portee.embleme);

/** Le dessin du corps de la forme `forme` (`dessinDuCorps`), à peindre par l'hôte. MyEdO/game#6433 */
export const dessinDuCorpsPorte = (forme: FormeDuCombattant | null | undefined): DessinDuCorps | undefined =>
  forme?.corps && dessinDuCorps(forme.corps);

/** La tête que porte une portée, à peindre par l'hôte : son dessin, l'allure et le corps dessiné de sa race, et le dessin
 *  de chaque coiffure portée. */
export type TeteDessinee = DessinDeLaTete & Omit<SilhouetteDeLaRace, 'coiffures'> & { coiffures: DessinDeLaCoiffure[]; humeur?: Humeur };

/** Les coiffures que porte la portée `portee`, dessinées, hors celle que sa race porte en commun. */
export const coiffuresDessineesPortees = (portee: PorteeDeComposition | null | undefined): DessinDeLaCoiffure[] =>
  (portee?.portees ?? []).flatMap(({ cle }) => (cle.champ === 'coiffure' ? [dessinDeLaCoiffure(cle)] : []));

/** La tête que porte la portée `portee` (`dessinDeLaTete`), sous la silhouette de sa race de rendu, dont la tête porte
 *  l'id (`silhouetteDeLaRace`), coiffée de la coiffure de sa race pour son sexe puis de chaque coiffure qu'elle porte,
 *  chacune une fois (`dessinDeLaCoiffure`), à l'humeur de sa tenue ; aucune sans tête. MyEdO/game#6432 #6464 */
export function teteDessineePortee(portee: PorteeDeComposition | null | undefined): TeteDessinee | undefined {
  const tete = portee?.portees.find(({ cle }) => cle.champ === 'tete');
  if (!portee || !tete) return undefined;
  const { coiffures, ...silhouette } = silhouetteDeLaRace(tete.cle);
  const deLaRace = coiffures[portee.sex]?.id;
  const portees = coiffuresDessineesPortees(portee);
  const commune = deLaRace && dessinDeLaCoiffure({ id: deLaRace });
  const tenue = portee.portees.find(({ par }) => par?.type === 'tenue')?.par?.id, humeur = tenue === undefined ? undefined : humeurDeLaTenue(tenue);
  const remplacee = !commune || portees.some(({ auVisage }) => auVisage === commune.auVisage);
  return { ...dessinDeLaTete(tete.cle, undefined, portee.sex), ...silhouette, ...(humeur && { humeur }), coiffures: [...(remplacee ? [] : [commune]), ...portees] };
}

/** Les pièces que porte la portée `portee` sur son pion, chacune dessinée (`dessinDeLaPiece`), dans l'ordre de la
 *  portée ; sans pièce de tenue, celles que porte la race de sa tête sans tenue de carrière (`porteesDeLaTenueDeRace`) en
 *  plus, chacune hors des pièces déjà portées. MyEdO/game#6455 #6464 */
export function piecesDessineesPortees(portee: PorteeDeComposition | null | undefined): DessinDeLaPiece[] {
  const pieces = (portee?.portees ?? []).filter(({ cle }) => cle.champ === 'piece');
  const tete = portee?.portees.find(({ cle }) => cle.champ === 'tete');
  const vetue = !tete || portee!.portees.some(({ par }) => par?.type === 'tenue');
  const racine = ({ cle }: (typeof pieces)[number]) => ('racine' in cle ? cle.racine : undefined) ?? cle.id;
  const portees = new Set(pieces.map(racine));
  const deRace = vetue ? [] : porteesDeLaTenueDeRace(tete.cle.id).filter((p) => !portees.has(racine(p)));
  return [...pieces, ...deRace].map(({ cle }) => dessinDeLaPiece(cle));
}

/** Les données d’apparence d’un combattant pour les hôtes, qui il est (`id`) compris, sous le catalogue `cat`, ses armes au poing (`auPoing`) ou rangées. */
export function apparenceDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus(), auPoing = true): Pick<CombattantProjete, 'id' | 'portee' | 'forme'> {
  return { id: c.id, portee: porteeDuCombattant(c, cat, auPoing), forme: formeDuCombattant(c, cat) };
}

/** Les armes sont au poing dans l'état `etat` : en combat, et partout hors d'une scène qui se parcourt en paix. */
export const armesAuPoing = (etat: { battle?: unknown; scene?: unknown }): boolean => !!etat.battle || !etat.scene;

/** L'apparence de `c` dans l'état `etat` (`apparenceDuCombattant`), ses armes au poing ou rangées (`armesAuPoing`), et, d'un véhicule, son dessin entier à son cap (`capEnCombat`). */
export function apparenceEnVue(etat: Parameters<typeof capEnCombat>[0] & Parameters<typeof armesAuPoing>[0], c: Combatant): Pick<CombattantProjete, 'id' | 'portee' | 'forme' | 'vue'> {
  const cat = catalogueDu(etat);
  const vehicule = vehiculeDuCombattant(c, capEnCombat(etat, c.id), cat);
  return { ...apparenceDuCombattant(c, cat, armesAuPoing(etat)), vue: vehicule && vueDuVehicule(vehicule, cat) };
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
function combattant(etat: EtatPourLaProjection, c: Combatant, actif: Combatant | undefined, nom: string = garanti(nomEnVue(etat, c.id), c.id, 'nom du combattant projeté')): CombattantProjete {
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
    engage: !!actif && c.id !== actif.id && isEngagedWith(actif, c),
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
    cavalier: c.riderId ?? null,
    lanceur: (etat.battle && lanceurDeLaCorde(etat.battle, c.id)) ?? null,
    insigne: etat.battle ? insigneDuScenario(etat, etat.battle, c, cat) : null,
  };
}

/** L'actif du combat, s'il est en vue (`combattantEnVue`). */
const actifEnVue = (etat: Jeu): Combatant | undefined => {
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
  const meneur = etat.scene && meneurDuMonde(etat);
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
function horsCarteEnVue(terrain: string | null, cat: Catalogue): TerrainEnVue['horsCarte'] {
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

/** Le dessin d'un véhicule ou de sa coque à un cap : son document SVG, et s'il se retourne. */
export interface VueDuVehicule { svg: string; miroir: boolean }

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
  const batis = batisDeLaScene(scene);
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
const formesDeLaScene = (scene: Scene, cat: Catalogue) => formesRetenues(scene, [cat, versionDeLaBibliotheque()], () => formesBaties(scene, cat));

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

/** Les buts au sol de la bataille de `etat` (`butsAuSol`), au bloc qui en a l'avantage (`blocEnTete`), lu de celui du groupe (`blocDuGroupe`). */
export const butsEnVue = (etat: EtatPourLaProjection): TerrainEnVue['buts'] => {
  const cat = catalogueDu(etat);
  return (etat.battle ? butsAuSol(etat, etat.battle.victoryCondition, etat.battle, etat.scene, cat) : []).map(({ cases, nom, debout, arrivee, objet, aFouiller, fond, personne }) => {
    const camp = arrivee?.camp ?? blocEnTete(debout), auSol = objet && etat.objetsAuSol[objet.entityId]?.find((o) => o.uid === objet.key);
    const icone = auSol ? iconeDeLObjet(auSol, cat) : aFouiller ? A_FOUILLER : null;
    return {
      objets: fond ? auFondDe(etat, cases, cat) : icone ? [{ icone, pos: milieuDes(cases) }] : [],
      cases: cases.map((p) => [p.x, p.y, p.z ?? 0]), nom: personne ? null : nom ?? null,
      camp: camp ? (blocDuCamp(etat.battle!, camp) === blocDuGroupe(etat) ? 'groupe' : 'ennemis') : null, banniere: camp ? banniereDe(etat, camp) : null,
    };
  });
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

/** Le terrain que le groupe connaît (`TerrainEnVue`) au regard `tactique` du noyau, dégagé au-dessus de chacun de ses
 *  pions (`casesDesPions`), le groupe et les autres (`masqueDuRegard`, MyEdO/game#6953) : les cases que montre
 *  `masqueDuRegard`, les toits que ne lève ni `buildRoofs` (`roofOccupied`) ni un membre du groupe qu'ils cacheraient (`toitsDevant`), puisqu'un pion se pose par-dessus le
 *  plateau. Le même objet tant que ce que le groupe en connaît ne change pas : le masque du regard, les toits levés,
 *  celui de la vision (`VisionDuMonde.masque`, 0 inconnue, 128 explorée, 255 vue), les décors connus, le palier de la
 *  lumière, les buts au sol de la bataille (`butsEnVue`) et le catalogue de l'état (`catalogueDu`). Une scène au déplacement libre n'en calcule rien (`terrainLibre`). */
export function terrainEnVue(etat: EtatPourLaProjection): TerrainEnVue {
  const scene = garanti(etat.scene, 'scene', 'scène du terrain en vue');
  const cat = catalogueDu(etat);
  if (scene.deplacement === 'libre') return terrainLibre(etat, scene, cat);
  const { groupe, autres } = casesDesPions(etat);
  const pions = [...groupe, ...autres];
  const regard = masqueDuRegard(scene, groupe, 'tactique', cat, autres).masque;
  const leves = [...new Set([...buildRoofs(scene, { allies: pions }, cat).flatMap((r) => (r.states.roofOccupied ? [r.key] : [])), ...toitsDevant(scene, groupe, cat)])].sort();
  const { masque } = visionDuMonde({ ...etat, scene });
  const connus = entitesConnues(etat).filter((e) => e.genre === 'prop');
  const palier = ambientScalar(scene, etat.gameTime, etat.lightLevel, cat);
  const buts = butsEnVue(etat);
  return terrainRetenu(scene, [regard, leves.join('|'), masque, JSON.stringify(connus), palier, JSON.stringify(buts), cat, versionDeLaBibliotheque()], () => terrainConnu(scene, depuisBase64(regard), new Set(leves), depuisBase64(masque), connus, palier, buts, cat));
}

/** Le terrain de `scene` tout en vue, chaque case à sa couche la plus haute (le regard `immersion` ne retire rien,
 *  `masqueDuRegard`), tous ses décors posés compris, sous son éclairage ambiant à l'heure où commence une partie
 *  (`campaignStart`), sous le catalogue `cat` : ce qu'un écran montre d'un lieu hors de la partie. La coupe de l’éditeur
 *  à la couche indiquée retire les autres étages et les toits. */
export function terrainDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus(), couche?: number): TerrainEnVue {
  const { w, h } = scene.dimensions;
  const decors = scene.entities.filter((e) => e.kind === 'prop')
    .map((e): EntiteProjetee => ({ id: e.id, genre: e.kind, nom: e.label ?? null, pos: [e.pos.x, e.pos.y, e.z ?? 0] }));
  const vue = new Uint8Array(2 * scene.layers.length * w * h).fill(255);
  const retire = couche === undefined ? depuisBase64(masqueDuRegard(scene, [], 'immersion', cat).masque) : new Uint8Array(vue.length);
  if (couche !== undefined) {
    vue.fill(0, scene.layers.length * w * h);
    scene.layers.forEach(({ z }, r) => {
      if (z !== couche) retire.fill(1, 2 * r * w * h, 2 * (r + 1) * w * h);
    });
  }
  return terrainConnu(scene, retire, new Set(), vue, decors, ambientScalar(scene, campaignStart(), null, cat), [], cat);
}

/** Le terrain de `scene` (`TerrainEnVue`) que montre le masque du regard `retire` (`RetraitDuMonde.masque`, ses octets)
 *  sans les nappes de toit `leves` (`RoofEl.key`), et que connaît le masque de la vision `vue` (ses plans `sol` puis
 *  `toit`, un octet par case de chaque couche : 0 inconnue, 128 explorée, 255 vue), avec ses décors `connus`, sous le
 *  catalogue `cat`. */
function terrainConnu(scene: Scene, retire: Uint8Array, leves: ReadonlySet<string>, vue: Uint8Array, connus: readonly EntiteProjetee[], palier: number, buts: TerrainEnVue['buts'], cat: Catalogue): TerrainEnVue {
  const { w, h } = scene.dimensions;
  const { couches, appareils, cretes: couronnes, montants: dresses, faces, dessins, vifs, pieds, duMonde, toits: nappes, batis: maisons, aretes: toutes, dessinsDArete, lueurs, horsCarte, motifs, coques: dessinees, piedDesCases, hauteursParCouche, parLeMonde, provenance } = formesDeLaScene(scene, cat);
  const duNavire = (navire: string | undefined) => (navire ? { navire } : {});
  const metresParCase = sceneMetresPerTile(scene);
  const caseSous = (x: number, y: number, plafond: number): CaseEnVue | null => {
    let rang = -1;
    scene.layers.forEach(({ z }, r) => {
      if (z < plafond && retire[(2 * r * h + y) * w + x] === 0 && plancherPresent(scene, x, y, z, cat) && (rang < 0 || z > scene.layers[rang].z)) rang = r;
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
      vue.candidats.push({ nom: garanti(nom, o.actionId, 'nom du candidat de l’offre'), ...(o.porteurId === undefined ? {} : { porteur: o.porteurId }), ctx: o.args, geste: o.geste, refus, armee });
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
 *  `vise` : ses chances, celles de sa fenêtre (`chancesDeLaLigne`), et ses Dégâts avant le dé. */
export function motsDuCombattant(etat: EtatPourLaProjection, id: string, vise: boolean): string | null {
  const c = porteurEnVue(etat, id) ? porteurParId(etat, id) : null, nom = nomEnVue(etat, id);
  if (!c || !nom) return nom;
  const attaque = vise ? apercuSurLaCible(() => etat, id) : undefined;
  return [
    nom,
    ...(c.wounds.max > 0 ? [`${t('ecran.jauge.blessures')} ${t('ecran.jauge', { courant: Math.max(0, c.wounds.current), max: c.wounds.max })}`] : []),
    ...(attaque?.inRange && !attaque.blocked ? [t('ecran.combat.toucher', { chances: chancesDeLaLigne(ligneDeLApercu(attaque, catalogueDu(etat)), catalogueDu(etat))! }), `${t('ecran.degats')} ${avecSigne(attaque.dmg)}`] : []),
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

/** Ce que le geste `arme` de l'actif, nommé à sa barre, attend du joueur : sa cible, d'aller en prendre une s'il n'y en a aucune (`vises`), ou l'endroit où il se joue ;
 *  `null` sans geste armé. */
export function consigneDuGesteArme(etat: EtatPourLaProjection, arme: { libelle: string } | undefined, vises: boolean): string | null {
  if (!arme || (etat.localIntent === null && !etat.battle?.action) || etatDeLaBarre(etat).forme === 'spectatrice') return null;
  const portee = armedIntentPortee(() => etat), auSol = portee === 'portee-mouvement' || portee === 'portee-course' || portee === 'portee-saut';
  return t('consigne.phase', { phase: arme.libelle, consigne: t(auSol ? 'consigne.endroit' : vises ? 'consigne.cible' : 'consigne.sansCible') });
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

/** Le déploiement que le joueur mène encore : ceux qu'il place, celui qu'il tient, et les cases de son bord où un clic le pose. */
export interface DeploiementEnVue { siens: readonly string[]; tenu: string; cases: ReadonlyMap<string, GesteDuNoyau> }

/** Le déploiement à l'écran, `tenu` celui des siens que le joueur a pris, à défaut le premier ; `null` : rien ne s'y place. */
export function deploiementEnVue(etat: EtatPourLaProjection, tenu: string | null): DeploiementEnVue | null {
  const siens = combattantsAPlacer(etat);
  if (!siens.length) return null;
  const pris = siens.find((id) => id === tenu) ?? siens[0];
  return { siens, tenu: pris, cases: new Map(casesDuDeploiement(etat, pris).map((p) => [cleDeLaCase(p.x, p.y, p.z ?? 0), { verbe: NOM_DE_VERBE.poserLeCombattant, args: [pris, p] }])) };
}

export type EtatPourLaProjection = Jeu & { readonly catalogue?: Catalogue };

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
