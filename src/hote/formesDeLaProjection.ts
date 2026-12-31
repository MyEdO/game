/** Ce que la projection rend à l’hôte : pions, cases, terrain, sol et offres. */
import type { BatiEnVue } from './batisEnVue';
import type { DetailRecipe } from '../data/schemas/materials.types';
import type { WallPart } from '../data/schemas/structureAppearance.types';
import { garanti } from '../lib/garanti';
import { type Banniere, type CampEnVue } from './campDuCombattant';
import {
  ARMES_DU_LIEU,
  boitesAuNiveau,
  ECU,
  coupe,
  type IssueDuCamp,
  nomEnVue,
  formatImperial,
  dessusDe,
  facesDuDessus,
  profilDArete,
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
  type ConsequenceEnVue,
  type EtatDeLaBarre,
  type GesteDExploration,
  type ModLine,
  type GesteDuJeu,
  type GesteDuNoyau,
  type Jeu,
  type JetEnVue,
  type PartVue,
  type FormeDuCombattant,
  type Offre,
  type PorteeDeComposition,
  type Pt,
  type VehiculeDuCombattant,
  type UniteDElan,
  type RaisonDuRefus,
  type PresenceRevelee,
  couperLeTrajet,
  type EndroitDeLaCarte,
  estATousLesSieges,
} from '../noyau/index';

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
  inapercu: 'invisible' | 'leurre' | null;
  /** Ce qu'il porte (`porteeDuCombattant`) ; `null` : son espèce n'a aucune race de rendu. */
  portee: PorteeDeComposition | null;
  /** La forme de son corps (`formeDuCombattant`) ; `null` : son espèce n'a aucun plan de bestiaire, ou y est omise. */
  forme: FormeDuCombattant | null;
  /** La forme de la bête qu'il chevauche (`mountId`), que son pion dessine sous lui ; absente : aucune. */
  monture?: FormeDuCombattant;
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
}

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
export function penteDeLaCase(scene: Scene, x: number, y: number, z: number, terrain: string, cat: Catalogue): PenteEnVue | null {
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
   *  (`banniereDe`) et le nom d'un lieu. Vide sans but au sol. MyEdO/game#5215 */
  buts: { cases: [x: number, y: number, z: number][]; camp: Exclude<CampEnVue, 'neutre'> | null; banniere: Banniere | null; nom: string | null }[];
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

/** Le dessin d'un véhicule ou de sa coque à un cap : son document SVG, et s'il se retourne. */
export interface VueDuVehicule { svg: string; miroir: boolean }

export type EtatPourLaProjection = Jeu & { readonly catalogue?: Catalogue };
