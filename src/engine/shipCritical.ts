/**
 * Résolveur de Blessures critiques sur un NAVIRE (MDG 70) — CODE GÉNÉRIQUE lisant la DONNÉE verbatim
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
 *    Critiques de PERSONNAGE (MDG 68 l.20) — aucune table dupliquée.
 * Les Critiques de Coque en plus (`hullCrits`) sont un dé DEMANDÉ : chacun est un Critique entier, ouvert à son tour.
 */
import { sectionDuVent } from './navigationAuVent';
import type { EntreeDuJournal } from './journal';
import { hasCondition, projeterLesEtats, purgerLesEtats } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { stacks, type PorteurDEtats } from './pionsDEtat';
import { isPersistentCondition } from './persistence';
import type { FabriqueDId } from './fabriqueDId';
import type { Tirage } from './dice';
import { findTableEntry } from './tables';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { catalogueDu } from './catalogueDu';
import { objetTenu } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { armeAPoudre } from './oups';
import { demandesDeDes, type DemandeDe } from './faitsDOp';
import { poserEnjeu, type FlowTestNode } from './flowCore';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { valeurSansActeur } from './formule';
import { drDuTypeDeTest, ficheDeLaCoque, ficheEquipee, hullNavalTraits, navalNavTestModLines, navalTraitsDe, shipHasNavalTrait } from './navalTraits';
import type { Applique, ObjetTenu } from './faits';
import type { Combatant, ConditionInstance, LigneDeDR, ModLine, NavalTraitRef, ShipPoste } from './types';
import {
  critiquesEnVigueur,
  defaireLeRafistolage,
  entreeDuCritiqueDeNavire,
  estRafistole,
  passifsDesCritiques,
  reparationDuCritique,
  reparerDeFortune,
  tientDeFortune,
  type ReparationDeCritique,
} from './critiquesAuRegistre';
import { propulsionsDuNavire, type PropulsionDuNavire } from './shipBuild';
import { postesDeLaFamille } from './coque';
import { etatDeLaJauge, jaugesTenues } from './jauges';
import type { WindEffectCell } from './navigationAuVent';
import {
  type ShipCritTable,
  type ShipCrewHit,
  type CrewTarget,
  type ShipCritEntry,
} from '../data/schemas/catalogue/shipCriticals';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import type { PlayerText } from '../i18n/playerText';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';

/** Catégorie Codex des rangées de Critique de coque. */
const CATEGORIE_DES_RANGEES = 'rangeesDeCritiqueDeCoque';

/** Le coup `hit` de la rangée `rangee`, l'enjeu de son épreuve à elle. MDG 70 l.109 ; MSRC 29 l.35/39/43/51 ; SWC 05 l.95 */
export function coupDeRangee(hit: ShipCrewHit, rangee: CodexTarget, enjeuDuCoup: 'bateau-coup-equipage' | 'vehicule-coup-aux-siens', cat: Catalogue): ShipCrewHit {
  if (!hit.test) return hit;
  const enjeu = combatStakeRef(enjeuDuCoup, { entryId: rangee.id, entryCategory: rangee.category }, cat);
  return { ...hit, test: { ...hit.test, test: poserEnjeu(hit.test.test, enjeu) } };
}

/** Le coup que la rangée `rangee` porte à qui grimpe (`aLaMontee`), l'enjeu de son épreuve à elle ; `undefined` : aucun. MDG 70 l.57 */
export const coupALaMontee = ({ id, aLaMontee }: ShipCritEntry, cat: Catalogue): ShipCrewHit | undefined =>
  aLaMontee && coupDeRangee(aLaMontee.coup, { category: CATEGORIE_DES_RANGEES, id }, 'bateau-coup-equipage', cat);

/** Un Critique de coque tel que le journal le dit : sa localisation (`localisations-de-coque.json`) et sa rangée désignée
 *  au Codex (#4574). `eclats` : l'Indice d'Éclats, posé sur le seul Critique dont les Éclats s'appliquent
 *  (`appliquerCritiqueDeNavire`). `repliSansExpose` : le coup à l'Équipage retombé sur cette Localisation, faute de marin
 *  exposé (MDG 68 l.20 ; MSRC 29 l.27). `stationsFermees` : les stations visées que la coque n'a pas (MSRC 29 l.51). `piece` : celle
 *  que la rangée met hors service (EW 17 l.32).
 *  MDG 70 l.13/45 ; MSRC 29 l.29-51 */
export interface CritiqueDeCoque {
  localisation: string;
  rangee: CodexTarget;
  eclats?: number;
  /** Ceux des touchés que nulle fiche ni registre ne compte. MDG 70 l.17 */
  anonymes?: number;
  repliSansExpose?: true;
  stationsFermees?: readonly string[];
  piece?: ObjetTenu;
  marin?: never;
}

/** Un Critique de navire au journal : celui de la coque, ou le marin exposé qui encaisse le coup à l'Équipage
 *  (MDG 68 l.20). */
export type CritiqueDuNavire = CritiqueDeCoque | { localisation: string; marin: PlayerText; rangee?: never };

/** Un Critique de coque tiré, avec ce que sa rangée applique au navire et à son bord. */
export interface ShipCriticalResolved {
  /** Sans `eclats` : l'Indice ne se dit que sur l'entrée du Critique dont les Éclats s'appliquent (`appliquerCritiqueDeNavire`). */
  critique: Pick<CritiqueDeCoque, 'localisation' | 'rangee'>;
  label: string;
  /** Effets « État » à appliquer AU NAVIRE (En flammes / Voie d'eau) — langue unique `GameOp`. */
  ops: GameOp[];
  /** Éclats (Indice) : `shrapnel` membres d'équipage subissent l'effet Éclats de la table de coque
   *  (`shrapnelHit`) — appliqué par la boucle de combat. Seul l'Indice est per-entry. */
  shrapnel: number;
  /** Le nombre de Critiques de Coque en plus, à tirer. MDG 70 l.51 */
  hullCrits?: Tirage;
  /** Les localisations où la rangée porte chacune un Critique de plus. MDG 56 l.153 ; MSRC 39 l.258 */
  critiquesA?: ShipCritEntry['critiquesA'];
  /** MDG 56 l.153 ; MSRC 39 l.258 */
  detruitLeMoteur?: true;
  /** « Canon détaché » : ce que la rangée fait à l'ÉQUIPAGE (DATA — cible, ops certaines, épreuve). */
  crewHit?: ShipCrewHit;
  /** Le problème que la coque en marche subit à la place. SWC 05 l.67 */
  problemeEnMarche?: ShipCritEntry['problemeEnMarche'];
  /** Ce qui, vrai de la coque, relance le dé. EW 17 l.32, l.36 */
  relanceSi?: ShipCritEntry['relanceSi'];
  /** La rangée que le dé a lue, et que la visée du coup remplace. EW 19 l.128-129 */
  remplacee?: string;
  /** La visée du coup joue la rangée deux fois. EW 19 l.130 */
  deuxFois?: true;
  /** La pièce visée (`ItemInstance.uid`). EW 19 l.129 */
  pieceVisee?: string;
}

/** La note d'un Critique de navire désigné par sa clé, sinon son libellé. */
export function noteDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): string {
  const { note, label } = entreeDuCritiqueDeNavire(cle, cat).entree;
  return note ?? label;
}

/** Les ops que joue le Critique `cle` tant qu'il est au registre, celles de sa rupture comprises. MDG 70 l.74 */
export function opsDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): readonly GameOp[] {
  const { entree: { ops = [], rupture }, deFortune } = entreeDuCritiqueDeNavire(cle, cat);
  return deFortune || estRafistole(cle) ? [] : [...ops, ...(rupture?.ops ?? [])];
}

/** Les États persistants de `source` (`isPersistentCondition`), hors ceux que borne la rencontre, remplacent ceux de `cible`, et ses effets
 *  actifs les siens : les deux copies d'une même coque (rencontre, trajet). MDG 70 l.4-48 ; LDB 18 l.53 ; LDB 46 l.122 */
export function synchroniserLesEtatsNavals(cible: PorteurDEtats & Pick<Combatant, 'activeEffects'>, source: PorteurDEtats & Pick<Combatant, 'activeEffects'>, cat: Catalogue = catalogueDuProcessus()): void {
  cible.activeEffects = structuredClone(source.activeEffects);
  const persiste = (etat: ConditionInstance) => isPersistentCondition(etat.id, cat);
  projeterLesEtats(cible, [...cible.conditions.filter((etat) => !persiste(etat)), ...structuredClone(source.conditions.filter((etat) => persiste(etat) && !etat.finDeRencontre))]);
}

/** Ce qu'un navire subit : ses Critiques mémorisés et ses États. */
type PorteurDAvaries = Pick<Combatant, 'critEntriesSuffered' | 'conditions'>;

/** Les entrées d'`etats.json` que porte `navire`. */
const etatsAuCatalogue = (navire: PorteurDAvaries | undefined, cat: Catalogue) =>
  (navire?.conditions ?? []).flatMap(({ id }) => entreeDe('etats', id, cat) ?? []);

/** Ce que les Critiques et les États d'un navire retirent à une propulsion ; `arret` : le nom de la première avarie qui l'arrête. */
interface AvarieDePropulsion { bloque: boolean; arret: string | null; mMod: number; facteur: number; facteurDeVitesse: number }

/** La `propulsion` porte-t-elle la Localisation : une des siennes, ou son moteur ? MDG 70 l.49-102 ; MDG 56 l.117 */
const porteLaLocalisation = ({ moteur, localisations }: Pick<PropulsionDuNavire['propulsion'], 'moteur' | 'localisations'>, localisation: string): boolean =>
  moteur?.id === localisation || localisations.some((l) => l === localisation);

/** L'avarie de `propulsion` sous les Critiques et les États de `navire` : ceux qui frappent une de ses Localisations ou son
 *  moteur, et les États sans localisation. MDG 70 l.21, l.58-66, l.97-102 ; MDG 56 l.117-158 */
export function avarieDeLaPropulsion(
  propulsion: PropulsionDuNavire['propulsion'], navire: PorteurDAvaries | undefined, cat: Catalogue = catalogueDuProcessus(),
): AvarieDePropulsion {
  const frappee = (localisation: string) => porteLaLocalisation(propulsion, localisation);
  const siennes = critiquesEnVigueur(navire?.critEntriesSuffered).filter((cle) => frappee(entreeDuCritiqueDeNavire(cle, cat).localisation));
  const ops = [
    ...passifsDesCritiques(siennes, cat).map(({ op, entree, deFortune }) => ({ op, nom: entree.label, deFortune })),
    ...etatsAuCatalogue(navire, cat).flatMap(({ label, localisation, passive }) => (!localisation || frappee(localisation.id) ? passive ?? [] : []).map((op) => ({ op, nom: label, deFortune: false }))),
  ];
  let mMod = 0;
  let facteur = 1;
  let facteurDeVitesse = 1;
  let arret: string | null = null;
  for (const { op, nom, deFortune } of ops) {
    if (op.op === 'moveMod') mMod += op.mod;
    if (op.op !== 'moveScale') continue;
    facteur *= op.num / op.den;
    if (deFortune) facteurDeVitesse *= op.num / op.den;
    if (op.num === 0) arret ??= nom;
  }
  return { bloque: facteur === 0, arret, mMod, facteur, facteurDeVitesse };
}

/** L'altitude maximum de la coque, en pieds : le plafond de son appareil, moins la part que chacun de ses Critiques lui ôte ;
 *  jamais sous 0. EER 014 l.45, l.103. PUR. */
export function plafondEnVigueur({ creatureId, critEntriesSuffered }: Pick<Combatant, 'creatureId' | 'critEntriesSuffered'>, cat: Catalogue = catalogueDuProcessus()): number {
  const plafond = garanti(entreeDe('vehicles', creatureId, cat)?.plafond, creatureId, 'plafond de l’aéronef');
  const reste = passifsDesCritiques(critEntriesSuffered, cat).reduce((part, { op }) => (op.op === 'plafondDeVol' ? part - op.num / op.den : part), 1);
  return Math.max(0, Math.round(plafond * reste));
}

/** Le Mouvement `m` après l'avarie de sa propulsion. MDG 70 l.58-66, l.97-102. PUR. */
export const mApresAvarie = (m: number, { mMod, facteur }: AvarieDePropulsion): number => Math.max(0, m + mMod) * facteur;

/** Les DR nommés que les États de `navire` mettent au Test de `skill` : `testMod` à celui de Navigation, `skillDRBonus` à celui
 *  de la Compétence qu'il désigne. MDG 65 l.41, MDG 70 l.21 ; SYL 09 l.137 */
export function navigationSousSesEtats(navire: PorteurDEtats | undefined, skill: RefDesignee, cat: Catalogue): LigneDeDR[] {
  const navigue = collectionDuCatalogue('propulsions', cat).some((p) => p.skill.id === skill.id);
  return etatsAuCatalogue(navire, cat).flatMap(({ id, passive }) => (passive ?? []).flatMap((op): LigneDeDR[] => {
    const dr = op.op === 'testMod' && op.unite === 'dr' && navigue ? op.amount
      : op.op === 'skillDRBonus' && op.skill && refCouvre(op.skill, skill) ? valeurSansActeur(op.bonus, cat) : 0;
    return dr ? [{ label: refLabel('etats', { id }, undefined, cat), famille: 'jet', dr, ref: { category: 'etats', id } }] : [];
  }));
}

/** Le navire encalminé que tire son embarcation : son Mouvement, le DR de sa Manœuvre et la Compétence de ses rameurs. MDG 63 l.136 */
export interface RemorqueDuBord { m: number; manDR: number; competence: RefDesignee }

/** Une propulsion et ce que les Critiques et les États du navire lui retirent, `remorque` quand le vent la laisse sans effet. */
export type PropulsionEnVigueur = PropulsionDuNavire & { avarie: AvarieDePropulsion; remorque?: RemorqueDuBord };

/** La remorque de la coque `ship`, dont le vent `vent` encalmine la propulsion `propulsion` : une embarcation du bord la tire. MDG 63 l.136. PUR. */
export function remorqueDuBord(ship: Combatant, { propulsion }: Pick<PropulsionEnVigueur, 'propulsion'>, vent: WindEffectCell | undefined, cat: Catalogue): RemorqueDuBord | undefined {
  if (!vent?.encalmine || propulsion.vent !== 'voiles') return undefined;
  const { towEmbarcation: embarcation, towPropulsion: rames, towM: m, towManDR: manDR } = sectionDuVent(cat).encalmine;
  return shipHasNavalTrait(hullNavalTraits(ship, cat), embarcation.id)
    ? { m, manDR, competence: garanti(entreeDe('propulsions', rames.id, cat), rames.id, 'propulsion de la remorque').skill } : undefined;
}

/** La propulsion en vigueur d'un navire sur la voie `voie` : `retenue` tant qu'elle meut, sinon la première qui meut et
 *  n'est pas `ecartee`, sinon la première qui meut ; aucune ne meut : la première, bloquée. `null` = navire sans
 *  propulsion. MDG 60 l.7-14, MDG 63 l.132-134, MDG 70 l.63-66, l.97-102 */
export function propulsionAvarieeDuNavire(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, voie: string | undefined,
  navire: PorteurDAvaries | undefined, retenue: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  ecartee: ((propulsion: PropulsionDuNavire) => boolean) | undefined = undefined,
): PropulsionEnVigueur | null {
  const toutes = propulsionsDuNavire(vehicleId, upgrades, voie, cat).map((p) => ({ ...p, avarie: avarieDeLaPropulsion(p.propulsion, navire, cat) }));
  const mobiles = toutes.filter((p) => !p.avarie.bloque);
  return mobiles.find((p) => p.propulsion.id === retenue)
    ?? mobiles.find((p) => !ecartee?.(p))
    ?? mobiles[0] ?? toutes[0] ?? null;
}

/** Le DR que les Critiques et les États de `navire` retirent aux Tests de `skill`, Spécialisation comprise. MDG 70 l.21, l.58-62, l.97-102 */
export function drDuCritiqueDeNavire(navire: PorteurDAvaries | undefined, skill: RefDesignee, cat: Catalogue = catalogueDuProcessus()): number {
  const desCritiques = passifsDesCritiques(navire?.critEntriesSuffered, cat).reduce((dr, { op }) => (op.op === 'skillDRBonus' && op.skill && refCouvre(op.skill, skill) ? dr + valeurSansActeur(op.bonus, cat) : dr), 0);
  return navigationSousSesEtats(navire, skill, cat).reduce((dr, ligne) => dr + ligne.dr, desCritiques);
}

/** Le DR que les Critiques et les États de `navire` retirent au Test d'équipage `testTypeId`. MDG 70 l.100 */
export function drDuCritiqueAuTestDEquipage(navire: PorteurDAvaries | undefined, testTypeId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return drDuTypeDeTest([...passifsDesCritiques(navire?.critEntriesSuffered, cat).map(({ op }) => op), ...etatsAuCatalogue(navire, cat).flatMap(({ passive }) => passive ?? [])], testTypeId, cat);
}

/** L'Enc que les Critiques `cles` font sortir de la cale à chaque Round. EER 014 l.66. PUR. */
export const encPerduParRound = (cles: readonly string[] | undefined, cat: Catalogue = catalogueDuProcessus()): number =>
  passifsDesCritiques(cles, cat).reduce((enc, { op }) => (op.op === 'fuiteDeCargaison' ? enc + op.encParRound : enc), 0);

/** Les malus de cible que les États de `navire` mettent aux Tests de Navigation qui le dirigent. MSRC 29 l.43. PUR. */
export const malusDeBarreDesEtats = (navire: PorteurDEtats | undefined, cat: Catalogue): ModLine[] =>
  etatsAuCatalogue(navire, cat).flatMap(({ id, passive }) => (passive ?? []).flatMap((op): ModLine[] => (op.op === 'testMod' && op.unite !== 'dr'
    ? [{ label: refLabel('etats', { id }, undefined, cat), value: valeurSansActeur(op.amount, cat), famille: 'circonstance', ref: { category: 'etats', id } }] : [])));

/** Les lignes de cible du Test de Navigation qui dirige `navire` : ses Améliorations, et ses États. MSRC 39 l.65, l.135 ;
 *  MSRC 29 l.43. PUR. */
export const lignesDeLaBarre = (navire: Parameters<typeof hullNavalTraits>[0] & PorteurDEtats, cat: Catalogue): ModLine[] =>
  [...navalNavTestModLines(hullNavalTraits(navire, cat), cat), ...malusDeBarreDesEtats(navire, cat)];

/** Le navire obéit-il encore à sa barre ? MDG 70 l.74. PUR. */
export const obeitALaBarre = (navire: PorteurDEtats | undefined, cat: Catalogue): boolean => !etatsAuCatalogue(navire, cat).some((e) => e.sansVirage);

/** La Localisation existe-t-elle sur `coque` : celle qu'une propulsion porte veut une telle propulsion à bord. MDG 68 l.7-18.
 *  PUR. */
export function localisationApplicable(coque: Pick<Combatant, 'creatureId' | 'upgrades'>, localisation: string, cat: Catalogue): boolean {
  const porteuses = collectionDuCatalogue('propulsions', cat).filter((p) => porteLaLocalisation(p, localisation));
  if (!porteuses.length) return true;
  const aBord = [
    ...(entreeDe('vehicles', coque.creatureId, cat)?.propulsions ?? []).map((p) => p.propulsion.id),
    ...navalTraitsDe(coque.creatureId, coque.upgrades, undefined, cat).flatMap(({ id }) => entreeDe('navalTraits', id, cat)?.apporte?.propulsion.id ?? []),
  ];
  return porteuses.some((p) => aBord.some((id) => id === p.id));
}

/** `rangee` a-t-elle sur `hull` ce qu'elle vise : une pièce de ses familles, chacun des Traits qu'elle `exige` ? MDG 70 l.108-112. PUR. */
function rangeeApplicable({ exige, crewHit, ops }: ShipCritEntry, hull: Combatant, cat: Catalogue): boolean {
  const traits = hullNavalTraits(hull, cat);
  const familles = [
    ...(crewHit && 'poste' in crewHit.crewTarget ? [crewHit.crewTarget.poste.familles] : []),
    ...(ops ?? []).flatMap((o) => (o.op === 'removeShipPoste' ? [o.familles] : [])),
  ];
  return (exige ?? []).every((id) => shipHasNavalTrait(traits, id)) && familles.every((f) => !f || postesDeLaFamille(hull, f, cat).length > 0);
}

/** La rangée d'`entries` qui joue sur `hull` quand le dé a désigné `id` : elle-même, sinon l'applicable la plus proche en rangs, la
 *  première à égalité ; `undefined` : aucune. MDG 70 l.108-112. PUR. */
export function rangeeQuiJoue(entries: readonly ShipCritEntry[], id: string, hull: Combatant, cat: Catalogue): string | undefined {
  const rang = entries.findIndex((r) => r.id === id);
  return entries.map((rangee, i) => ({ rangee, ecart: Math.abs(i - rang) }))
    .filter(({ rangee }) => rangeeApplicable(rangee, hull, cat))
    .sort((a, b) => a.ecart - b.ecart)[0]?.rangee.id;
}

/** La rangée que le dé `de` lit dans la table `table`, celle que `lieu` lui substitue s'il est visé (`siVise`), ou `par` à leur
 *  place ; `null` : l'effet certain d'une table sans dé. MDG 70 l.13, l.45 ; MSRC 29 l.29-51 ; EW 19 l.126-130 */
export function lireCritiqueDeNavire(
  { document, tirage }: ShipCritTable, de: number | null, cat: Catalogue = catalogueDuProcessus(), lieu?: { readonly id: string; readonly piece?: string }, par?: string,
): ShipCriticalResolved {
  const lue = tirage && (de !== null || par === undefined) ? findTableEntry(tirage.rows, garanti(de, document.id, 'dé du Critique de coque')) : document.entries[0];
  const visee = lue.siVise?.find((v) => v.localisation.id === lieu?.id);
  const jouee = par ?? visee?.par;
  const entry = structuredClone(jouee === undefined ? lue : garanti(document.entries.find((r) => r.id === jouee), jouee, 'rangée jouée à la place')); // #2097
  const rangee: CodexTarget = { category: CATEGORIE_DES_RANGEES, id: entry.id };
  return {
    critique: { localisation: document.localisation.id, rangee },
    label: entry.label,
    ops: entry.ops ?? [],
    shrapnel: entry.shrapnel ?? 0,
    ...(entry.hullCrits ? { hullCrits: entry.hullCrits } : {}),
    ...(entry.critiquesA ? { critiquesA: entry.critiquesA } : {}),
    ...(entry.detruitLeMoteur ? { detruitLeMoteur: entry.detruitLeMoteur } : {}),
    ...(entry.problemeEnMarche ? { problemeEnMarche: entry.problemeEnMarche } : {}),
    ...(entry.relanceSi ? { relanceSi: entry.relanceSi } : {}),
    ...(par === undefined && entry.id !== lue.id ? { remplacee: lue.id } : {}),
    ...(par === undefined && visee?.fois ? { deuxFois: true } : {}),
    ...(lieu?.piece === undefined ? {} : { pieceVisee: lieu.piece }),
    crewHit: entry.crewHit && coupDeRangee(entry.crewHit, rangee, 'bateau-coup-equipage', cat),
  };
}

/** Les clés des dés qu'une rangée demande hors de ses ops : le poste dont l'équipage encaisse, l'occupant touché au hasard,
 *  le nombre de Critiques de Coque en plus, ceux que les Éclats atteignent. MDG 70 l.17, l.51, l.109 ; EDOC 047 l.38 */
const DE_DU_POSTE = 'equipage.poste';
/** La clé du dé des occupants que les Éclats atteignent. MDG 70 */
export const DE_DES_ECLATS = 'equipage.eclats';
const DE_DE_L_OCCUPANT = 'equipage.occupant';
/** La clé du dé des Critiques de coque en plus. MDG 70 */
export const DE_DES_CRITIQUES_DE_COQUE = 'coque.critiques';

/** Les dés tombés d'une rangée, par clé (`DemandeDe.cle`). */
type DesDuCritique = ReadonlyMap<string, number>;

/** LES DÉS que la rangée `crit` demande avant de s'appliquer à `hull` : ceux de ses ops (`demandesDeDes`), le poste visé
 *  parmi plusieurs (même `equipageEpargne`, s'il passe `horsService`), l'occupant touché parmi plusieurs exposés et les `chargement` éléments qu'il porte, ceux que les Éclats atteignent parmi les `aBord`, le nombre de Critiques de Coque en
 *  plus à bord d'une coque qui porte une pièce à poudre. PUR. MDG 70 l.17, l.51, l.109, l.111 ; EDOC 047 l.38 */
export function demandesDuCritique(crit: ShipCriticalResolved, hull: Combatant, equipageEpargne: boolean | undefined, ctx: OpsCtx, aBord?: number, chargement = 0): DemandeDe[] {
  const cat = catalogueDu(ctx);
  const cible = crit.crewHit?.crewTarget;
  const postes = cible && 'poste' in cible && (!equipageEpargne || cible.poste.horsService) ? postesVises(hull, cible.poste, cat, crit.pieceVisee).length : 0;
  const occupants = cible && 'occupants' in cible && (cible.occupants === 'un' || cible.occupants === 'unOuChargement') && !equipageEpargne
    ? occupantsDuBord(hull, exposedCrew(ctx.crew ?? []), cible.bord, cat).length + (cible.occupants === 'un' ? 0 : chargement) : 0;
  return [
    ...demandesDeDes(crit.ops, hull, ctx),
    ...(postes > 1 ? [{ cle: DE_DU_POSTE, spec: { n: 1, sides: postes }, libelle: t('op.posteDeNavire.de') }] : []),
    ...(occupants > 1 ? [{ cle: DE_DE_L_OCCUPANT, spec: { n: 1, sides: occupants }, libelle: t('shipCrit.occupantTouche') }] : []),
    ...(aBord !== undefined && crit.shrapnel > 0 && crit.shrapnel < aBord && !equipageEpargne ? [{ cle: DE_DES_ECLATS, spec: { n: 1, sides: aBord }, libelle: t('shipCrit.eclatsTouches') }] : []),
    ...(crit.hullCrits && portePieceAPoudre(hull, cat) ? [{ cle: DE_DES_CRITIQUES_DE_COQUE, spec: crit.hullCrits.dice, libelle: t('shipCrit.critiquesDeCoque') }] : []),
  ];
}

/** La coque porte-t-elle une pièce à poudre en état ? MDG 70 l.51. PUR. */
const portePieceAPoudre = (hull: Combatant, cat: Catalogue): boolean =>
  (hull.postes ?? []).some(({ item }) => !item.destroyed && armeAPoudre(weaponFromItem(item, undefined, undefined, undefined, cat), cat));

/** Membres d'équipage EXPOSÉS au coup (`MSRC 29 l.27`, `MDG 68 l.20`) pouvant encaisser une touche
 *  (Équipage / Éclats) : vivants et pas à 0 Blessure. PUR. */
export function exposedCrew(crew: Combatant[]): Combatant[] {
  return crew.filter((c) => !c.dead && (c.wounds?.current ?? 0) > 0);
}

/** `c` tire-t-il la coque : il tient la station d'une propulsion (`propulsions.json › station`) ? SWC 05 l.157, l.161 ;
 *  EDOC 044 l.52-62 */
export const tireLaCoque = (c: Pick<Combatant, 'station'>, cat: Catalogue): boolean =>
  c.station !== undefined && collectionDuCatalogue('propulsions', cat).some((p) => p.station?.id === c.station);

/** Ceux de l'équipage `crew` que porte la coque, exposés (`exposedCrew`), sans ceux qui la tirent (`tireLaCoque`) ni leurs cavaliers. EDOC 047 l.34, l.38 */
export const occupantsExposes = (crew: Combatant[], cat: Catalogue): Combatant[] => {
  const attelage = new Set(crew.filter((c) => tireLaCoque(c, cat)).map((c) => c.id));
  return exposedCrew(crew).filter((c) => !attelage.has(c.id) && !(c.mountId && attelage.has(c.mountId)));
};

/** Ceux d'`exposes` que porte la coque (`occupantsExposes`), à une station du `bord` quand la rangée le nomme. EW 17 l.24 */
const occupantsDuBord = (hull: Combatant, exposes: Combatant[], bord: string | undefined, cat: Catalogue): Combatant[] => {
  const occupants = occupantsExposes(exposes, cat);
  if (bord === undefined) return occupants;
  const stations = ficheDeLaCoque(hull, cat)?.stations?.filter((s) => s.bord?.id === bord).map((s) => s.station.id) ?? [];
  return occupants.filter((c) => stations.some((id) => id === c.station));
};

/** Les marins ÉPINGLÉS au rôle `roleId` (`Combatant.shipRole`, jamais une inférence par Compétence) : la cible
 *  `{ role }` d'un coup d'équipage et d'une feuille de scène. MSRC 29 l.43 ; MDG 79 l.94 */
export function marinsDuRole(crew: readonly Combatant[], roleId: string): Combatant[] {
  return crew.filter((c) => c.shipRole === roleId);
}

/** Ce qu'un Critique appliqué à une coque laisse à son appelant : le coup à l'équipage de sa rangée, dont `noyau` joue
 *  l'épreuve ou les ops par la porte, et ses lignes. */
export interface HullCriticalOutcome {
  crewHit?: CrewHitOutcome;
  /** Les Améliorations que la coque n'a plus, leur moteur détruit. MDG 56 l.153 */
  perdues: readonly NavalTraitRef[];
  lines: EntreeDuJournal[];
}

type PosteVise = Extract<CrewTarget, { poste: unknown }>['poste'];

/** Les pièces de `hull` parmi lesquelles la rangée frappe : de la première de ses `familles`, toutes sans elles ; en état
 *  seulement quand elle en met une hors service ; la seule `visee` tant qu'elle en est. MDG 70 l.109 ; EW 17 l.32 ; EW 19 l.129 */
export function postesVises(hull: Combatant, { familles, horsService }: PosteVise, cat: Catalogue, visee?: string): ShipPoste[] {
  const postes = (familles ? postesDeLaFamille(hull, familles, cat) : hull.postes ?? []).filter((p) => !horsService || !(p.horsService || p.item.destroyed));
  const choisie = postes.filter((p) => p.item.uid === visee);
  return choisie.length ? choisie : postes;
}

/** La pièce de `hull` que la rangée frappe : celle que le dé désigne parmi plusieurs, l'unique sinon. PUR. MDG 70 l.109 */
function posteVise(hull: Combatant, vise: PosteVise, des: DesDuCritique | undefined, cat: Catalogue, visee: string | undefined): ShipPoste | undefined {
  const postes = postesVises(hull, vise, cat, visee);
  return postes[postes.length > 1 ? garanti(des?.get(DE_DU_POSTE), DE_DU_POSTE, 'dé du poste touché') - 1 : 0];
}

/** Issue d'un coup à l'ÉQUIPAGE : QUI est visé, et ce que `noyau` lui joue par la porte, une ÉPREUVE ou des ops CERTAINES. */
export interface CrewHitOutcome {
  /** Ids des marins VISÉS par le coup (`crewTarget`) — l'ordre est celui de la sélection. */
  victims: string[];
  /** Nœud `test` de la rangée, ENJEU POSÉ : la couche `noyau` l'OUVRE après les `ops` (une bande de N rangées, une
   *  par siège). Absent quand la rangée n'appelle aucun jet. */
  testFlow?: FlowTestNode;
  /** Les ops de la conséquence CERTAINE, à jouer sur chaque victime. */
  ops: readonly GameOp[];
  /** Le rang de l'élément du chargement que le coup touche à la place d'un occupant. EDOC 047 l.38 */
  element?: number;
  /** Stations VISÉES que cette coque n'a pas (`stationOuverte` ; MSRC 29 l.51) : personne n'y est touché, et l'entrée du Critique les porte (`appliquerCritiqueDeNavire`). */
  stationsFermees: string[];
}

/**
 * La station `id` est-elle ouverte à bord du véhicule `vehicleId` aux Traits navals `traits` : il la
 * déclare (`vehicles.json › stations`), ou un de ses Traits la donne (`requiresTrait`, MSRC 29 l.51 ;
 * MDG 56 l.103). Une station inconnue lève. La coque en jeu (`hullNavalTraits`) et le navire de
 * campagne (`vesselNavalTraits`) y entrent chacun par leur adaptateur. PUR.
 */
export function stationOuverte(vehicleId: string | undefined, traits: NavalTraitRef[] | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const station = entreeDe('stations', id, cat);
  if (!station) throw new Error(`stationOuverte : station inconnue « ${id} » (catalogue stations.json).`);
  if (ficheEquipee(vehicleId, traits ?? [], cat)?.stations?.some((s) => s.station.id === id)) return true;
  return !!station.requiresTrait && shipHasNavalTrait(traits, station.requiresTrait.id);
}

/** Où frappe un coup à l'équipage : la pièce `visee`, les `chargement` éléments que porte la coque, et la station où chacun se tient
 *  (`Combatant.station` par défaut). */
interface ViseeDuCoup { visee?: string; chargement?: number; stationDe?: (c: Combatant) => string | undefined }

/**
 * QUI encaisse — les désignations de `crewTarget`, résolues sur l'ÉPINGLAGE du joueur, jamais
 * sur une inférence par Compétence (le livre demande qui « se trouve » à un poste, pas qui SAIT y
 * servir) :
 *  - `{poste}` : l'équipage du poste que désigne `posteVise` (`MDG 70 l.109` ; `EW 17 l.32`) ;
 *  - `{stations}` : `Combatant.station`, ou la station que donne `stationDe`, STRICTEMENT égal à l'une des stations OUVERTES à bord
 *    (`MDG 70 l.29/l.62/l.77/l.97`, `MSRC 29 l.35/l.39/l.51`) ;
 *  - `{role}` : `Combatant.shipRole` STRICTEMENT égal (`MSRC 29 l.43` « au timonier », singulier) — une
 *    affectation déduite des Compétences en désignerait autant que de marins à Voile, là où le livre
 *    n'en frappe qu'UN ;
 *  - `{occupants}` : tous ceux que porte la coque (`occupantsDuBord`), ou celui que le dé désigne (`EDOC 047 l.34, l.38`),
 *    parmi eux et le chargement quand la rangée le dit,
 *    ou tous et ceux qui la tirent (`SWC 05 l.165`).
 * PUR.
 */
function crewHitVictims(hull: Combatant, exposes: Combatant[], crewTarget: CrewTarget, des: DesDuCritique | undefined, cat: Catalogue, { visee, chargement = 0, stationDe = (c) => c.station }: ViseeDuCoup): { victims: Combatant[]; element?: number; fermees: string[] } {
  if ('poste' in crewTarget) return { victims: (posteVise(hull, crewTarget.poste, des, cat, visee)?.crewIds ?? []).flatMap((id) => exposes.find((c) => c.id === id) ?? []), fermees: [] };
  if ('role' in crewTarget) return { victims: marinsDuRole(exposes, crewTarget.role.id), fermees: [] };
  if ('occupants' in crewTarget) {
    if (crewTarget.occupants === 'attelageCompris') return { victims: exposes, fermees: [] };
    const occupants = occupantsDuBord(hull, exposes, crewTarget.bord, cat);
    const exposesAuDe = occupants.length + (crewTarget.occupants === 'unOuChargement' ? chargement : 0);
    if (crewTarget.occupants === 'tous' || !exposesAuDe) return { victims: occupants, fermees: [] };
    const rang = exposesAuDe > 1 ? garanti(des?.get(DE_DE_L_OCCUPANT), DE_DE_L_OCCUPANT, 'dé de l’occupant touché') - 1 : 0;
    return rang < occupants.length ? { victims: [occupants[rang]], fermees: [] } : { victims: [], element: rang - occupants.length, fermees: [] };
  }
  const ouvertes: string[] = crewTarget.stations.filter((id) => stationOuverte(hull.creatureId, hullNavalTraits(hull, cat), id, cat));
  return {
    victims: exposes.filter((c) => ouvertes.some((id) => id === stationDe(c))),
    fermees: crewTarget.stations.filter((id) => !ouvertes.includes(id)),
  };
}

/**
 * Coup à ceux que porte la coque (`exposes`, ceux qui peuvent l'encaisser), data-driven (`ShipCrewHit`) :
 *  - `crewTarget` (REQUIS) dit QUI encaisse — cf. `crewHitVictims` ;
 *  - `ops` → conséquence CERTAINE, RENDUE (MSRC 29 l.39) ;
 *  - `test` → le nœud est RENDU (jamais roulé ici) : la porte canonique décide de la surface.
 * La branche d'ÉCHEC porte seule la conséquence (une réussite n'applique rien), verrouillé par
 * `echecSeulServi` (`grammaire/mecanique/`) ; c'est la porte qui la joue. PUR ; `des` désigne le poste ou l'occupant
 * parmi plusieurs (MDG 70 l.109 ; EDOC 047 l.38).
 */
export function applyCrewHit(
  hull: Combatant, exposes: Combatant[], crewHit: ShipCrewHit, des: DesDuCritique | undefined, cat: Catalogue = catalogueDuProcessus(), ou: ViseeDuCoup = {},
): CrewHitOutcome {
  const { victims, fermees, element } = crewHitVictims(hull, exposes, crewHit.crewTarget, des, cat, ou);
  return { victims: victims.map((c) => c.id), ...(crewHit.test ? { testFlow: crewHit.test } : {}), ops: crewHit.ops ?? [], stationsFermees: fermees, ...(element === undefined ? {} : { element }) };
}

/** APPLIQUE la rangée `crit` à la coque et à son équipage : ses ops, le coup à l'équipage, la pièce mise hors service, puis les Éclats sur autant de
 *  marins exposés que l'Indice, ou sur les `eclates` désignés, à l'effet `shrapnelHit` de la table de coque. `des` : les dés tombés de `demandesDuCritique` ; `crochets` : ce que le noyau branche sur les ops des marins. PUR (mute la coque et les marins).
 *  MDG 70 l.13-17 ; MDG 78 l.48-50 ; MSRC 29 l.29-51 */
export function appliquerCritiqueDeNavire(
  hull: Combatant, crew: Combatant[], crit: ShipCriticalResolved, idNeuf: FabriqueDId, auteur: string | null,
  { shrapnelHit, eclates, anonymes, equipageEpargne, repliSansExpose, des, now, crochets, stationDe, chargement }: { chargement?: number; stationDe?: (c: Combatant) => string | undefined; shrapnelHit?: GameOp[]; eclates?: readonly Combatant[]; anonymes?: number; equipageEpargne?: boolean; repliSansExpose?: true; des?: DesDuCritique; now?: number; crochets?: Pick<OpsCtx, 'onPerteHorsCoup' | 'martyrDe'> } = {},
  cat: Catalogue = catalogueDuProcessus(),
): HullCriticalOutcome {
  const exposed = equipageEpargne ? [] : occupantsExposes(crew, cat);
  const tete: CritiqueDeCoque = { ...crit.critique, ...(crit.shrapnel ? { eclats: crit.shrapnel } : {}), ...(anonymes ? { anonymes } : {}), ...(repliSansExpose ? { repliSansExpose } : {}) };
  const surLaCoque = applyOps(hull, crit.ops, { idNeuf, crew, auteurId: auteur, effectId: crit.critique.rangee.id, catalogue: cat, now, ...(des ? { des } : {}) });
  const perdues = crit.detruitLeMoteur ? ameliorationsDuMoteur(hull, crit.critique.localisation, cat) : [];
  if (perdues.length) hull.upgrades = (hull.upgrades ?? []).filter((u) => !perdues.includes(u));
  memoriserLeCritique(hull, crit, cat);
  const duMoteur = crit.detruitLeMoteur ? purgerLesEtats(hull, ({ id }) => entreeDe('etats', id, cat)?.localisation?.id === crit.critique.localisation, cat) : [];
  const crewHit = crit.crewHit && !equipageEpargne ? applyCrewHit(hull, exposed, crit.crewHit, des, cat, { visee: crit.pieceVisee, chargement, stationDe }) : undefined;
  const cible = crit.crewHit?.crewTarget;
  const piece = cible && 'poste' in cible && cible.poste.horsService ? posteVise(hull, cible.poste, des, cat, crit.pieceVisee) : undefined;
  if (piece) piece.horsService = true;
  const eclats = (eclates ?? exposed.slice(0, crit.shrapnel)).flatMap((marin) => applyOps(marin, garanti(shrapnelHit, crit.critique.rangee.id, 'effet d’Éclats de la table de coque'), { idNeuf, auteurId: auteur, effectId: crit.critique.rangee.id, catalogue: cat, ...crochets }));
  const critique: CritiqueDeCoque = { ...tete, ...(crewHit?.stationsFermees.length ? { stationsFermees: crewHit.stationsFermees } : {}), ...(piece ? { piece: objetTenu(piece.item) } : {}) };
  return {
    perdues,
    lines: [{ sorte: 'critiqueDeNavire', critique }, ...surLaCoque, ...duMoteur, ...eclats],
    ...(crewHit ? { crewHit } : {}),
  };
}

/** Les moteurs des propulsions de `coque` qu'aucun Critique n'a détruits, et la Compétence de leur mécanicien. MDG 56 l.115-153 ;
 *  MSRC 39 l.248-258 ; DPG 28 l.27. PUR. */
export function moteursDuNavire(coque: Pick<Combatant, 'creatureId' | 'upgrades' | 'critEntriesSuffered'>, cat: Catalogue): NonNullable<PropulsionDuNavire['propulsion']['moteur']>[] {
  const detruits = critiquesEnVigueur(coque.critEntriesSuffered).map((cle) => entreeDuCritiqueDeNavire(cle, cat)).filter(({ entree }) => entree.detruitLeMoteur);
  return propulsionsDuNavire(coque.creatureId, coque.upgrades, undefined, cat)
    .flatMap(({ propulsion: { moteur } }) => (moteur && !detruits.some((d) => d.localisation === moteur.id) ? [moteur] : []));
}

/** Les Améliorations de `hull` dont la propulsion a son moteur à `localisation`. MDG 56 l.115-153 ; MSRC 39 l.248-258 */
const ameliorationsDuMoteur = (hull: Combatant, localisation: string, cat: Catalogue): NavalTraitRef[] =>
  (hull.upgrades ?? []).filter(({ id }) => {
    const propulsion = entreeDe('navalTraits', id, cat)?.apporte?.propulsion.id;
    return propulsion !== undefined && entreeDe('propulsions', propulsion, cat)?.moteur?.id === localisation;
  });

/** Les pions de chaque État que posent les Critiques `cles`. MDG 70 l.19-25, l.87-91 ; MSRC 29 l.29-51. PUR. */
export function etatsDesCritiques(cles: readonly string[] | undefined, cat: Catalogue): ReadonlyMap<string, number> {
  const pionsParEtat = new Map<string, number>();
  for (const critique of cles ?? []) {
    for (const op of opsDuCritiqueDeNavire(critique, cat)) {
      if (op.op !== 'condition' || typeof op.value !== 'number') continue;
      pionsParEtat.set(op.id.id, (pionsParEtat.get(op.id.id) ?? 0) + op.value);
    }
  }
  return pionsParEtat;
}

/** Les pions de l'État `etat` de `porteur` qu'aucune ligne « Réparation » de ses Critiques ne rebouche : ceux que son propre Test ôte.
 *  MDG 70 l.87-91. PUR. */
export const pionsSansLigne = (porteur: Combatant, etat: string, cat: Catalogue): number =>
  Math.max(0, stacks(porteur, etat, cat) - (porteur.bodyShape !== 'vehicule' ? 0 : etatsDesCritiques((porteur.critEntriesSuffered ?? []).filter((cle) => reparationDuCritique(cle, cat)), cat).get(etat) ?? 0));

/** Pose sur `coque` les États que ses Critiques `cles` lui font et qu'elle n'a pas, ou plus assez. DPG 28 l.25 ; EDOC 047 l.34 */
export const poserLesEtatsDesCritiques = (coque: Combatant, cles: readonly string[], cat: Catalogue): Applique =>
  [...etatsDesCritiques(cles, cat)].flatMap(([id, pions]) => {
    const manque = (entreeDe('etats', id, cat)?.nonCumulable ? 1 : pions) - stacks(coque, id, cat);
    return manque > 0 ? poserLEtat(coque, id, manque, cat, { auteur: null }) : [];
  });

/** Ce qu'est une avarie de coque : un Critique de son registre, un pion d'un de ses États, ou un point de sa réserve. */
export type SujetDAvarie = { critique: string; etat?: never; jauge?: never } | { etat: string; critique?: never; jauge?: never } | { jauge: string; critique?: never; etat?: never };

/** Ce qui se répare par des heures de travail sur une coque, et combien de fois elle l'a. */
export type AvarieDeCoque = { ligne: ReparationDeCritique; minutes: number; nombre: number } & SujetDAvarie;

/** Les avaries de `coque` : ses Critiques, rafistolés compris, dont la ligne dit ses minutes, puis ses États dont la fiche dit les
 *  siennes et qu'aucun Critique ne pose ni aucun État tenu n'emporte (`retireAvec`), enfin sa réserve sous sa base. EDOC 044 l.72-105, EDOC 047 l.27-46 ; EW 17 l.24-36 ; EW 19 l.139 ; MDG 21 l.39. PUR. */
export function avariesDeLaCoque(coque: Combatant, cat: Catalogue): AvarieDeCoque[] {
  const enMinutes = (ligne: ReparationDeCritique | 'remplacer' | undefined) => (typeof ligne === 'object' && ligne.minutes !== undefined ? [{ ligne, minutes: ligne.minutes }] : []);
  return [
    ...[...new Set(coque.critEntriesSuffered)].flatMap((critique) => enMinutes(reparationDuCritique(defaireLeRafistolage(critique), cat)).map((x) => ({ ...x, critique, nombre: coque.critEntriesSuffered!.filter((c) => c === critique).length }))),
    ...[...new Set(coque.conditions.map(({ id }) => id))].flatMap((etat) => {
      const fiche = entreeDe('etats', etat, cat), nombre = pionsSansLigne(coque, etat, cat);
      if (fiche?.retireAvec?.some((id) => hasCondition(coque, id, cat)) || nombre <= 0) return [];
      return enMinutes(fiche?.reparation).map((x) => ({ ...x, etat, nombre }));
    }),
    ...jaugesTenues(coque, cat).filter((j) => etatDeLaJauge(coque.jauges, j).score < j.base).flatMap((j) => enMinutes(j.reparation).map((x) => ({ ...x, jauge: j.id, nombre: j.base - etatDeLaJauge(coque.jauges, j).score }))),
  ];
}

/** Remet à sa place une pièce de `coque` que le Critique `cle`, réparé, avait mise hors service. MDG 70 l.109 */
export function remettreLaPiece(coque: Pick<Combatant, 'postes'>, cle: string, cat: Catalogue): void {
  const cible = entreeDuCritiqueDeNavire(cle, cat).entree.crewHit?.crewTarget;
  if (!cible || !('poste' in cible) || !cible.poste.horsService) return;
  const { familles } = cible.poste;
  const piece = (familles ? postesDeLaFamille(coque, familles, cat) : coque.postes ?? []).find((p) => p.horsService);
  if (piece) delete piece.horsService;
}

/** Inscrit la rangée subie au registre de la coque, réparée de fortune quand elle l'était déjà. MDG 70 l.58-66 ;
 *  MSRC 29 l.51 */
function memoriserLeCritique(hull: Combatant, { critique: { localisation, rangee: { id } } }: ShipCriticalResolved, cat: Catalogue): void {
  const { entree } = entreeDuCritiqueDeNavire(id, cat);
  if (entree.sansAvarie || (entree.detruitLeMoteur && !moteursDuNavire(hull, cat).some((m) => m.id === localisation))) return;
  const cles = hull.critEntriesSuffered ?? [];
  hull.critEntriesSuffered = [...cles, tientDeFortune(cles, id) ? reparerDeFortune(id) : id];
}
