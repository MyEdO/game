/**
 * Résolveur de Blessures critiques sur un NAVIRE (MDG 13) — CODE GÉNÉRIQUE lisant la DONNÉE verbatim
 * (`critiques-de-coque.json`, `catalogue/shipCriticals.ts`). Module FRÈRE de `critical.ts` : il LIT la rangée que le dé
 * tiré à la porte désigne (`lireCritiqueDeNavire`), dit les dés qu'elle demande encore (`demandesDuCritique`), puis
 * l'applique à la coque et à son équipage (`appliquerCritiqueDeNavire`). `noyau/critiqueDeNavire.ts` ouvre les étapes.
 *
 * Réutilisation stricte (pas de mécanique parallèle) :
 *  - les effets « État » (`fire`→En flammes, `leak`→Voie d'eau) sont rendus en **`GameOp`** (`condition`),
 *    appliqués par `applyOps` → posent les États NAVALS data-driven d'`etats.json` (mêmes briques que
 *    `critical.ts` qui pose Sonné/Inconscient) ;
 *  - `findTableEntry` pour le lookup d10 ;
 *  - l'Équipage touché désigne le marin qui encaisse le coup : l'appelant le résout par le pipeline des
 *    Critiques de PERSONNAGE (MDG 13 l.584) — aucune table dupliquée.
 * Les Critiques de Coque en plus (`hullCrits`) sont un dé DEMANDÉ : chacun est un Critique entier, ouvert à son tour.
 */
import type { EntreeDuJournal } from './journal';
import { projeterLesEtats, purgerLesEtats, type PorteurDEtats } from './conditions';
import { isPersistentCondition } from './persistence';
import type { FabriqueDId } from './fabriqueDId';
import type { Tirage } from './dice';
import { findTableEntry } from './tables';
import {
  applyOps,
  type GameOp,
  type OpPassive,
  type OpsCtx,
} from './ops';
import { catalogueDu } from './catalogueDu';
import { demandesDeDes, type DemandeDe } from './faitsDOp';
import { poserEnjeu, type FlowTestNode } from './flowCore';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { drDuTypeDeTest, hullNavalTraits, shipHasNavalTrait } from './navalTraits';
import type { Combatant, ConditionInstance, LigneDeDR, NavalTraitRef } from './types';
import { propulsionsDuNavire, type PropulsionDuNavire } from './shipBuild';
import { postesDeLaFamille } from './coque';
import {
  rangeesDeCritiqueDeCoque,
  type ShipCritTable,
  type ShipCrewHit,
  type CrewTarget,
  type ShipCritEntry,
} from '../data/schemas/catalogue/shipCriticals';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import type { PlayerText } from '../i18n/playerText';
import type { FamilleDEngin } from '../data/schemas/grammaire/valeurs';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';

/** Catégorie Codex des rangées de Critique de coque. */
const CATEGORIE_DES_RANGEES = 'rangeesDeCritiqueDeCoque';

/** MDG 13 l.763 ; MSRC 07 l.78/82/86/94 */
function coupDeRangee(hit: ShipCrewHit | undefined, rangee: CodexTarget, cat: Catalogue): ShipCrewHit | undefined {
  if (!hit?.test) return hit;
  const enjeu = combatStakeRef('bateau-coup-equipage', { entryId: rangee.id, entryCategory: rangee.category }, cat);
  return { ...hit, test: { ...hit.test, test: poserEnjeu(hit.test.test, enjeu) } };
}

/** Un Critique de coque tel que le journal le dit : sa localisation (`localisations-de-coque.json`) et sa rangée désignée
 *  au Codex (#4574). `eclats` : l'Indice d'Éclats, posé sur le seul Critique dont les Éclats s'appliquent
 *  (`appliquerCritiqueDeNavire`). `repliSansExpose` : le coup à l'Équipage retombé sur cette Localisation, faute de marin
 *  exposé (MDG 13 l.584 ; MSRC 07 l.70). `stationsFermees` : les stations visées que la coque n'a pas (MSRC 07 l.94).
 *  MDG 13 l.664/696 ; MSRC 07 l.72-94 */
export interface CritiqueDeCoque {
  localisation: string;
  rangee: CodexTarget;
  eclats?: number;
  repliSansExpose?: true;
  stationsFermees?: readonly string[];
  marin?: never;
}

/** Un Critique de navire au journal : celui de la coque, ou le marin exposé qui encaisse le coup à l'Équipage
 *  (MDG 13 l.584). */
export type CritiqueDuNavire = CritiqueDeCoque | { localisation: string; marin: PlayerText; rangee?: never };

export interface ShipCriticalResolved {
  /** Sans `eclats` : l'Indice ne se dit que sur l'entrée du Critique dont les Éclats s'appliquent (`appliquerCritiqueDeNavire`). */
  critique: Pick<CritiqueDeCoque, 'localisation' | 'rangee'>;
  label: string;
  /** Effets « État » à appliquer AU NAVIRE (En flammes / Voie d'eau) — langue unique `GameOp`. */
  ops: GameOp[];
  /** Éclats (Indice) : `shrapnel` membres d'équipage subissent l'effet Éclats de la table de coque
   *  (`shrapnelHit`) — appliqué par la boucle de combat. Seul l'Indice est per-entry. */
  shrapnel: number;
  /** Le nombre de Critiques de Coque en plus, à tirer. MDG 13 l.702 */
  hullCrits?: Tirage;
  /** Les localisations où la rangée porte chacune un Critique de plus. MDG 12 l.347 ; MSRC 12 l.265 */
  critiquesA?: ShipCritEntry['critiquesA'];
  /** MDG 12 l.347 ; MSRC 12 l.265 */
  detruitLeMoteur?: true;
  /** « Canon détaché » : ce que la rangée fait à l'ÉQUIPAGE (DATA — cible, épreuve ou ops certaines). */
  crewHit?: ShipCrewHit;
}

/** La marque d'un Critique de voilure sous voile improvisée, après l'id de sa rangée. MDG 13 l.718 */
const VOILE_IMPROVISEE = '/voile-improvisee';

/** La rangée d'un Critique mémorisé (`Combatant.critEntriesSuffered`), sa localisation, et la voile improvisée. */
function entreeDuCritiqueDeNavire(cle: string, cat: Catalogue): { entree: ShipCritEntry; localisation: string; improvisee: boolean } {
  const improvisee = cle.endsWith(VOILE_IMPROVISEE);
  const id = improvisee ? cle.slice(0, -VOILE_IMPROVISEE.length) : cle;
  const { document, rangee } = garanti(rangeesDeCritiqueDeCoque(cat).find((r) => r.rangee.id === id), id, 'rangée de Critique de coque');
  return { entree: rangee, localisation: document.localisation.id, improvisee };
}

export function noteDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): string {
  return entreeDuCritiqueDeNavire(cle, cat).entree.note;
}

export function opsDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): readonly GameOp[] {
  return entreeDuCritiqueDeNavire(cle, cat).entree.ops ?? [];
}

/** Les États persistants de `source` (`isPersistentCondition`), hors ceux que borne la rencontre, remplacent ceux de `cible`.
 *  MDG 13 l.655-699 ; LDB 18 l.53 */
export function synchroniserLesEtatsNavals(cible: PorteurDEtats, source: PorteurDEtats, cat: Catalogue = catalogueDuProcessus()): void {
  const persiste = (etat: ConditionInstance) => isPersistentCondition(etat.id, cat);
  projeterLesEtats(cible, [...cible.conditions.filter((etat) => !persiste(etat)), ...structuredClone(source.conditions.filter((etat) => persiste(etat) && !etat.finDeRencontre))]);
}

/** MDG 13 l.718 */
export function reparationDeVoile(cle: string, cat: Catalogue = catalogueDuProcessus()): (NonNullable<ShipCritEntry['reparationDeVoile']> & { improvisee: boolean }) | undefined {
  const rangee = entreeDuCritiqueDeNavire(cle, cat);
  if (!rangee.entree.reparationDeVoile) return undefined;
  return { ...rangee.entree.reparationDeVoile, improvisee: rangee.improvisee };
}

export function marquerLaVoileImprovisee(cle: string): string {
  return `${cle}${VOILE_IMPROVISEE}`;
}

function facteurDeLaVoileImprovisee(cles: readonly string[] | undefined, cat: Catalogue): number | undefined {
  for (const cle of cles ?? []) {
    const reparation = reparationDeVoile(cle, cat);
    if (reparation?.improvisee) return reparation.facteur;
  }
  return undefined;
}

export function voileImproviseeDuNavire(cles: readonly string[] | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return facteurDeLaVoileImprovisee(cles, cat) !== undefined;
}

/** Ce qu'un navire subit : ses Critiques mémorisés et ses États. */
type PorteurDAvaries = Pick<Combatant, 'critEntriesSuffered' | 'conditions'>;

/** Les entrées d'`etats.json` que porte `navire`. */
const etatsAuCatalogue = (navire: PorteurDAvaries | undefined, cat: Catalogue) =>
  (navire?.conditions ?? []).flatMap(({ id }) => entreeDe('etats', id, cat) ?? []);

/** Ce que les Critiques et les États d'un navire retirent à une propulsion ; `arret` : le nom de la première avarie qui l'arrête. */
interface AvarieDePropulsion { bloque: boolean; arret: string | null; mMod: number; facteur: number; facteurDeVitesse: number }

/** L'avarie de `propulsion` sous les Critiques et les États de `navire` : ceux qui frappent une de ses Localisations ou son
 *  moteur, et les États sans localisation. MDG 13 l.672, l.710-718, l.751-756 ; MDG 12 l.313-352 */
export function avarieDeLaPropulsion(
  propulsion: PropulsionDuNavire['propulsion'], navire: PorteurDAvaries | undefined, cat: Catalogue = catalogueDuProcessus(),
): AvarieDePropulsion {
  const frappee = (localisation: string) => propulsion.moteur?.id === localisation || propulsion.localisations.some((l) => l === localisation);
  const siennes = (navire?.critEntriesSuffered ?? []).filter((cle) => frappee(entreeDuCritiqueDeNavire(cle, cat).localisation));
  const improvisation = facteurDeLaVoileImprovisee(siennes, cat);
  const ops = [
    ...siennes.flatMap((cle) => {
      const { entree } = entreeDuCritiqueDeNavire(cle, cat);
      return (entree.passive ?? []).filter((op) => !(improvisation !== undefined && entree.reparationDeVoile && op.op === 'moveScale' && op.num === 0)).map((op) => ({ op, nom: entree.label }));
    }),
    ...etatsAuCatalogue(navire, cat).flatMap(({ label, localisation, passive }) => (!localisation || frappee(localisation.id) ? passive ?? [] : []).map((op) => ({ op, nom: label }))),
  ];
  let mMod = 0;
  let facteur = 1;
  let arret: string | null = null;
  for (const { op, nom } of ops) {
    if (op.op === 'moveMod') mMod += op.mod;
    if (op.op !== 'moveScale') continue;
    facteur *= op.num / op.den;
    if (op.num === 0) arret ??= nom;
  }
  const facteurDeVitesse = improvisation ?? 1;
  return { bloque: facteur === 0, arret, mMod, facteur: facteur * facteurDeVitesse, facteurDeVitesse };
}

/** Le Mouvement `m` après l'avarie de sa propulsion. MDG 13 l.710-718, l.751-756. PUR. */
export const mApresAvarie = (m: number, { mMod, facteur }: AvarieDePropulsion): number => Math.max(0, m + mMod) * facteur;

/** Les DR nommés que les États de `navire` mettent au Test de `skill` : `testMod` à celui de Navigation, `skillDRBonus` à celui
 *  de la Compétence qu'il désigne. MDG 13 l.392, l.672 ; SYL 09 l.137 */
export function navigationSousSesEtats(navire: PorteurDEtats | undefined, skill: RefDesignee, cat: Catalogue): LigneDeDR[] {
  const navigue = collectionDuCatalogue('propulsions', cat).some((p) => p.competence.id === skill.id);
  return etatsAuCatalogue(navire, cat).flatMap(({ id, passive }) => (passive ?? []).flatMap((op): LigneDeDR[] => {
    const dr = op.op === 'testMod' && op.unite === 'dr' && navigue ? op.amount
      : op.op === 'skillDRBonus' && typeof op.bonus === 'number' && op.skill && refCouvre(op.skill, skill) ? op.bonus : 0;
    return dr ? [{ label: refLabel('etats', { id }, undefined, cat), famille: 'jet', dr, ref: { category: 'etats', id } }] : [];
  }));
}

/** Une propulsion et ce que les Critiques et les États du navire lui retirent. */
export type PropulsionEnVigueur = PropulsionDuNavire & { avarie: AvarieDePropulsion };

/** La propulsion en vigueur d'un navire sur la voie `voie` : `retenue` tant qu'elle meut, sinon la première qui meut et
 *  n'est pas `ecartee`, sinon la première qui meut ; aucune ne meut : la première, bloquée. `null` = navire sans
 *  propulsion. MDG 13 l.17-24, l.296-298, l.715-718, l.751-756 */
export function propulsionAvarieeDuNavire(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, voie: string | undefined,
  navire: PorteurDAvaries | undefined, retenue: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  ecartee: ((propulsion: PropulsionDuNavire['propulsion']) => boolean) | undefined = undefined,
): PropulsionEnVigueur | null {
  const toutes = propulsionsDuNavire(vehicleId, upgrades, voie, cat).map((p) => ({ ...p, avarie: avarieDeLaPropulsion(p.propulsion, navire, cat) }));
  const mobiles = toutes.filter((p) => !p.avarie.bloque);
  return mobiles.find((p) => p.propulsion.id === retenue)
    ?? mobiles.find((p) => !ecartee?.(p.propulsion))
    ?? mobiles[0] ?? toutes[0] ?? null;
}

/** Le DR que les Critiques et les États de `navire` retirent aux Tests de `skill`, Spécialisation comprise. MDG 13 l.672, l.710-714, l.751-756 */
export function drDuCritiqueDeNavire(navire: PorteurDAvaries | undefined, skill: RefDesignee, cat: Catalogue = catalogueDuProcessus()): number {
  const desCritiques = passifsDesCritiques(navire, cat).reduce((dr, op) => (op.op === 'skillDRBonus' && typeof op.bonus === 'number' && op.skill && refCouvre(op.skill, skill) ? dr + op.bonus : dr), 0);
  return navigationSousSesEtats(navire, skill, cat).reduce((dr, ligne) => dr + ligne.dr, desCritiques);
}

/** Le DR que les Critiques et les États de `navire` retirent au Test d'équipage `testTypeId`. MDG 13 l.754 */
export function drDuCritiqueAuTestDEquipage(navire: PorteurDAvaries | undefined, testTypeId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return drDuTypeDeTest([...passifsDesCritiques(navire, cat), ...etatsAuCatalogue(navire, cat).flatMap(({ passive }) => passive ?? [])], testTypeId);
}

/** Les ops passives des Critiques de `navire`. */
const passifsDesCritiques = (navire: PorteurDAvaries | undefined, cat: Catalogue): OpPassive[] =>
  (navire?.critEntriesSuffered ?? []).flatMap((cle) => entreeDuCritiqueDeNavire(cle, cat).entree.passive ?? []);

/** La rangée que le dé `de` lit dans la table `table` ; `null` : l'effet certain d'une table sans dé.
 *  MDG 13 l.664, l.696 ; MSRC 07 l.72-94 */
export function lireCritiqueDeNavire(
  { document, tirage }: ShipCritTable, de: number | null, cat: Catalogue = catalogueDuProcessus(),
): ShipCriticalResolved {
  const entry = structuredClone(tirage ? findTableEntry(tirage.rows, garanti(de, document.id, 'dé du Critique de coque')) : document.entries[0]); // #2097
  const rangee: CodexTarget = { category: CATEGORIE_DES_RANGEES, id: entry.id };
  return {
    critique: { localisation: document.localisation.id, rangee },
    label: entry.label,
    ops: entry.ops ?? [],
    shrapnel: entry.shrapnel ?? 0,
    ...(entry.hullCrits ? { hullCrits: entry.hullCrits } : {}),
    ...(entry.critiquesA ? { critiquesA: entry.critiquesA } : {}),
    ...(entry.detruitLeMoteur ? { detruitLeMoteur: entry.detruitLeMoteur } : {}),
    crewHit: coupDeRangee(entry.crewHit, rangee, cat),
  };
}

/** Les clés des dés qu'une rangée demande hors de ses ops : le poste dont l'équipage encaisse, l'occupant touché au hasard,
 *  le nombre de Critiques de Coque en plus. MDG 13 l.702, l.763 ; EDOC 07 l.347 */
const DE_DU_POSTE = 'equipage.poste';
const DE_DE_L_OCCUPANT = 'equipage.occupant';
export const DE_DES_CRITIQUES_DE_COQUE = 'coque.critiques';

/** Les dés tombés d'une rangée, par clé (`DemandeDe.cle`). */
type DesDuCritique = ReadonlyMap<string, number>;

/** LES DÉS que la rangée `crit` demande avant de s'appliquer à `hull` : ceux de ses ops (`demandesDeDes`), le poste visé
 *  quand la coque en porte plusieurs, l'occupant touché parmi plusieurs exposés, le nombre de Critiques de Coque en plus. PUR.
 *  MDG 13 l.702, l.763, l.765 ; EDOC 07 l.347 */
export function demandesDuCritique(crit: ShipCriticalResolved, hull: Combatant, equipageEpargne: boolean | undefined, ctx: OpsCtx): DemandeDe[] {
  const cible = crit.crewHit?.crewTarget;
  const postes = cible && 'poste' in cible && !equipageEpargne ? postesDeLaFamille(hull, cible.poste.familles, catalogueDu(ctx)).length : 0;
  const occupants = cible && 'occupants' in cible && cible.occupants === 'un' && !equipageEpargne ? occupantsExposes(ctx.crew ?? [], catalogueDu(ctx)).length : 0;
  return [
    ...demandesDeDes(crit.ops, hull, ctx),
    ...(postes > 1 ? [{ cle: DE_DU_POSTE, spec: { n: 1, sides: postes }, libelle: t('op.posteDeNavire.de') }] : []),
    ...(occupants > 1 ? [{ cle: DE_DE_L_OCCUPANT, spec: { n: 1, sides: occupants }, libelle: t('shipCrit.occupantTouche') }] : []),
    ...(crit.hullCrits ? [{ cle: DE_DES_CRITIQUES_DE_COQUE, spec: crit.hullCrits.dice, libelle: t('shipCrit.critiquesDeCoque') }] : []),
  ];
}

/** Membres d'équipage EXPOSÉS au coup (`MSRC 07 l.70`, `MDG 13 l.584`) pouvant encaisser une touche
 *  (Équipage / Éclats) : vivants et pas à 0 Blessure. PUR. */
export function exposedCrew(crew: Combatant[]): Combatant[] {
  return crew.filter((c) => !c.dead && (c.wounds?.current ?? 0) > 0);
}

/** `c` tire-t-il la coque : il tient la station d'une propulsion (`propulsions.json › station`) ? SWC 05 l.157, l.161 ;
 *  EDOC 07 l.233-243 */
export const tireLaCoque = (c: Pick<Combatant, 'station'>, cat: Catalogue): boolean =>
  c.station !== undefined && collectionDuCatalogue('propulsions', cat).some((p) => p.station?.id === c.station);

/** L'équipage exposé (`exposedCrew`) que porte la coque, sans ceux qui la tirent (`tireLaCoque`). EDOC 07 l.343, l.347 */
export const occupantsExposes = (crew: Combatant[], cat: Catalogue): Combatant[] => exposedCrew(crew).filter((c) => !tireLaCoque(c, cat));

/** Les marins ÉPINGLÉS au rôle `roleId` (`Combatant.shipRole`, jamais une inférence par Compétence) : la cible
 *  `{ role }` d'un coup d'équipage et d'une feuille de scène. MSRC 07 l.86 ; MDG 15 l.174 */
export function marinsDuRole(crew: readonly Combatant[], roleId: string): Combatant[] {
  return crew.filter((c) => c.shipRole === roleId);
}

/** Ce qu'un Critique appliqué à une coque laisse à son appelant : le coup à l'équipage de sa rangée, dont `noyau` joue
 *  l'épreuve ou les ops par la porte, et ses lignes. */
export interface HullCriticalOutcome {
  crewHit?: CrewHitOutcome;
  /** Les Améliorations que la coque n'a plus, leur moteur détruit. MDG 12 l.347 */
  perdues: readonly NavalTraitRef[];
  lines: EntreeDuJournal[];
}

/** Équipage EXPOSÉ d'un poste d'une des `familles` que porte la coque : celui que `de` désigne parmi plusieurs, l'unique
 *  sinon ; personne sans poste. PUR. MDG 13 l.763 */
function posteCrew(hull: Combatant, crew: Combatant[], familles: readonly FamilleDEngin[], de: number | undefined, cat: Catalogue): Combatant[] {
  const postes = postesDeLaFamille(hull, familles, cat);
  if (!postes.length) return [];
  const poste = postes[postes.length > 1 ? garanti(de, DE_DU_POSTE, 'dé du poste touché') - 1 : 0];
  return exposedCrew((poste.crewIds ?? []).flatMap((id) => crew.find((c) => c.id === id) ?? []));
}

/** Issue d'un coup à l'ÉQUIPAGE : QUI est visé, et ce que `noyau` lui joue par la porte, une ÉPREUVE ou des ops CERTAINES. */
export interface CrewHitOutcome {
  /** Ids des marins VISÉS par le coup (`crewTarget`) — l'ordre est celui de la sélection. */
  victims: string[];
  /** Nœud `test` de la rangée, ENJEU POSÉ : la couche `noyau` l'OUVRE (une bande de N rangées, une
   *  par siège). Absent quand la rangée n'appelle aucun jet. */
  testFlow?: FlowTestNode;
  /** Les ops de la conséquence CERTAINE, à jouer sur chaque victime ; vide quand la rangée appelle un jet. */
  ops: readonly GameOp[];
  /** Stations VISÉES que cette coque n'a pas (`stationOuverte` ; MSRC 07 l.94) : personne n'y est touché, et l'entrée du Critique les porte (`appliquerCritiqueDeNavire`). */
  stationsFermees: string[];
}

/**
 * La station `id` est-elle ouverte à bord du véhicule `vehicleId` aux Traits navals `traits` : il la
 * déclare (`vehicles.json › stations`), ou un de ses Traits la donne (`requiresTrait`, MSRC 07 l.94 ;
 * MDG 12 l.299). Une station inconnue lève. La coque en jeu (`hullNavalTraits`) et le navire de
 * campagne (`vesselNavalTraits`) y entrent chacun par leur adaptateur. PUR.
 */
export function stationOuverte(vehicleId: string | undefined, traits: NavalTraitRef[] | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const station = entreeDe('stations', id, cat);
  if (!station) throw new Error(`stationOuverte : station inconnue « ${id} » (catalogue stations.json).`);
  if (entreeDe('vehicles', vehicleId, cat)?.stations?.some((s) => s.station.id === id)) return true;
  return !!station.requiresTrait && shipHasNavalTrait(traits, station.requiresTrait.id);
}

/**
 * QUI encaisse — les désignations de `crewTarget`, résolues sur l'ÉPINGLAGE du joueur, jamais
 * sur une inférence par Compétence (le livre demande qui « se trouve » à un poste, pas qui SAIT y
 * servir) :
 *  - `{poste}` : l'équipage d'un poste d'une famille d'engins (`MDG 13 l.763`), celui que le dé `de` désigne ;
 *  - `{stations}` : `Combatant.station` STRICTEMENT égal à l'une des stations OUVERTES à bord
 *    (`MDG 13 l.680/l.714/l.730/l.751`, `MSRC 07 l.78/l.82/l.94`) ;
 *  - `{role}` : `Combatant.shipRole` STRICTEMENT égal (`MSRC 07 l.86` « au timonier », singulier) — une
 *    affectation déduite des Compétences en désignerait autant que de marins à Voile, là où le livre
 *    n'en frappe qu'UN ;
 *  - `{occupants}` : tous ceux que porte la coque (`occupantsExposes`), ou celui que le dé désigne (`EDOC 07 l.343, l.347`).
 * PUR.
 */
function crewHitVictims(hull: Combatant, crew: Combatant[], crewTarget: CrewTarget, des: DesDuCritique | undefined, cat: Catalogue): { victims: Combatant[]; fermees: string[] } {
  if ('poste' in crewTarget) return { victims: posteCrew(hull, crew, crewTarget.poste.familles, des?.get(DE_DU_POSTE), cat), fermees: [] };
  if ('role' in crewTarget) return { victims: marinsDuRole(exposedCrew(crew), crewTarget.role.id), fermees: [] };
  if ('occupants' in crewTarget) {
    const occupants = occupantsExposes(crew, cat);
    if (crewTarget.occupants === 'tous' || occupants.length < 2) return { victims: occupants, fermees: [] };
    return { victims: [occupants[garanti(des?.get(DE_DE_L_OCCUPANT), DE_DE_L_OCCUPANT, 'dé de l’occupant touché') - 1]], fermees: [] };
  }
  const ouvertes: string[] = crewTarget.stations.filter((id) => stationOuverte(hull.creatureId, hullNavalTraits(hull, cat), id, cat));
  return {
    victims: exposedCrew(crew).filter((c) => c.station !== undefined && ouvertes.includes(c.station)),
    fermees: crewTarget.stations.filter((id) => !ouvertes.includes(id)),
  };
}

/**
 * Coup à l'ÉQUIPAGE consécutif à un Critique de coque, data-driven (`ShipCrewHit`) :
 *  - `crewTarget` (REQUIS) dit QUI encaisse — cf. `crewHitVictims` ;
 *  - `test` PRÉSENT → le nœud est RENDU (jamais roulé ici) : la porte canonique décide de la surface ;
 *  - `ops` à la place → conséquence CERTAINE, RENDUE elle aussi (MSRC 07 l.82).
 * La branche d'ÉCHEC porte seule la conséquence (une réussite n'applique rien), verrouillé par
 * `echecSeulServi` (`grammaire/mecanique.ts`) ; c'est la porte qui la joue. PUR ; `des` désigne le poste ou l'occupant
 * parmi plusieurs (MDG 13 l.763 ; EDOC 07 l.347).
 */
export function applyCrewHit(
  hull: Combatant, crew: Combatant[], crewHit: ShipCrewHit, des: DesDuCritique | undefined, cat: Catalogue = catalogueDuProcessus(),
): CrewHitOutcome {
  const { victims, fermees } = crewHitVictims(hull, crew, crewHit.crewTarget, des, cat);
  return { victims: victims.map((c) => c.id), ...(crewHit.test ? { testFlow: crewHit.test } : {}), ops: crewHit.ops ?? [], stationsFermees: fermees };
}

/** APPLIQUE la rangée `crit` à la coque et à son équipage : ses ops, le coup à l'équipage, puis les Éclats sur autant de
 *  marins exposés que l'Indice, à l'effet `shrapnelHit` de la table de coque. `des` : les dés tombés de `demandesDuCritique` ; `crochets` : ce que le noyau branche sur les ops des marins. PUR (mute la coque et les marins).
 *  MDG 13 l.664-668 ; MDG 15 l.49-51 ; MSRC 07 l.72-94 */
export function appliquerCritiqueDeNavire(
  hull: Combatant, crew: Combatant[], crit: ShipCriticalResolved, idNeuf: FabriqueDId, auteur: string | null,
  { shrapnelHit, equipageEpargne, repliSansExpose, des, now, crochets }: { shrapnelHit?: GameOp[]; equipageEpargne?: boolean; repliSansExpose?: true; des?: DesDuCritique; now?: number; crochets?: Pick<OpsCtx, 'onPerteHorsCoup'> } = {},
  cat: Catalogue = catalogueDuProcessus(),
): HullCriticalOutcome {
  const exposed = equipageEpargne ? [] : occupantsExposes(crew, cat);
  memoriserLeCritique(hull, crit, cat);
  const tete: CritiqueDeCoque = { ...crit.critique, ...(crit.shrapnel ? { eclats: crit.shrapnel } : {}), ...(repliSansExpose ? { repliSansExpose } : {}) };
  const surLaCoque = applyOps(hull, crit.ops, { idNeuf, crew, auteurId: auteur, catalogue: cat, now, ...(des ? { des } : {}) });
  const perdues = crit.detruitLeMoteur ? ameliorationsDuMoteur(hull, crit.critique.localisation, cat) : [];
  if (perdues.length) hull.upgrades = (hull.upgrades ?? []).filter((u) => !perdues.includes(u));
  const duMoteur = crit.detruitLeMoteur ? purgerLesEtats(hull, ({ id }) => entreeDe('etats', id, cat)?.localisation?.id === crit.critique.localisation, cat) : [];
  const crewHit = crit.crewHit && !equipageEpargne ? applyCrewHit(hull, crew, crit.crewHit, des, cat) : undefined;
  const eclats = exposed.slice(0, crit.shrapnel).flatMap((marin) => applyOps(marin, garanti(shrapnelHit, crit.critique.rangee.id, 'effet d’Éclats de la table de coque'), { idNeuf, auteurId: auteur, catalogue: cat, ...crochets }));
  const critique: CritiqueDeCoque = { ...tete, ...(crewHit?.stationsFermees.length ? { stationsFermees: crewHit.stationsFermees } : {}) };
  return {
    perdues,
    lines: [{ sorte: 'critiqueDeNavire', critique }, ...surLaCoque, ...duMoteur, ...eclats],
    ...(crewHit ? { crewHit } : {}),
  };
}

/** Les Améliorations de `hull` dont la propulsion a son moteur à `localisation`. MDG 12 l.311-347 ; MSRC 12 l.255-265 */
const ameliorationsDuMoteur = (hull: Combatant, localisation: string, cat: Catalogue): NavalTraitRef[] =>
  (hull.upgrades ?? []).filter(({ id }) => {
    const propulsion = entreeDe('navalTraits', id, cat)?.apporte?.propulsion.id;
    return propulsion !== undefined && entreeDe('propulsions', propulsion, cat)?.moteur?.id === localisation;
  });

/** Inscrit la rangée subie au registre de la coque, sous voile improvisée quand elle l'était déjà. MDG 13 l.710-718 ;
 *  MSRC 07 l.94 */
function memoriserLeCritique(hull: Combatant, { critique: { rangee: { id } } }: ShipCriticalResolved, cat: Catalogue): void {
  const { entree } = entreeDuCritiqueDeNavire(id, cat);
  if (entree.sansAvarie) return;
  const cles = hull.critEntriesSuffered ?? [];
  hull.critEntriesSuffered = [...cles, entree.reparationDeVoile && voileImproviseeDuNavire(cles, cat) ? marquerLaVoileImprovisee(id) : id];
}
