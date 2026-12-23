/**
 * Résolveur de Blessures critiques sur un NAVIRE (MDG 13) — CODE GÉNÉRIQUE lisant la DONNÉE verbatim
 * (`ship-criticals.json` via `data/shipCriticals`). Module FRÈRE de `critical.ts` : il LIT la rangée que le dé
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
import type { Applique } from './faits';
import { projeterLesEtats } from './conditions';
import type { FabriqueDId } from './fabriqueDId';
import type { RNG, Tirage } from './dice';
import { findTableEntry } from './tables';
import {
  applyOps,
  type GameOp,
  type OpPassive,
  type OpsCtx,
} from './ops';
import { catalogueDu } from './catalogueDu';
import type { ShipLocation } from './combat';
import { demandesDeDes, type DemandeDe } from './faitsDOp';
import { poserEnjeu, type FlowTestNode } from './flowCore';
import { categorieDeLaNiche, idsDesEtatsDuLivre } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { suiteAvecPas } from '../data/schemas/grammaire/cle-d-espace';
import { hullNavalTraits, shipHasNavalTrait } from './navalTraits';
import type { Combatant, ConditionInstance, NavalTraitRef } from './types';
import { propulsionsDuNavire, type PropulsionDuNavire } from './shipBuild';
import {
  voieEnVigueur,
  type CoqueEnVoie,
  type TrajetEnVoie,
  postesDeLaFamille,
} from './coque';
import {
  jeuDesCritiquesMaritimes,
  jeuxDesCritiquesDeNavire,
  type ShipCritSet,
  type ShipCritKey,
  type ShipCrewHit,
  type CrewTarget,
  type ShipCritEntry,
} from '../data/schemas/catalogue/shipCriticals';
import { t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import type { PlayerText } from '../i18n/playerText';
import type { FamilleDEngin } from '../data/schemas/grammaire/valeurs';

/** Clés de libellé des Localisations de bateau (MDG 13) — des CLÉS, jamais des textes résolus : une
 *  carte de phrases figée à l'évaluation du module ne suivrait pas `setLocale` (`src/i18n/index.ts`). */
const SHIP_LOC_KEY: Record<ShipLocation, MsgKey> = {
  equipage: 'shipLoc.equipage', avirons: 'shipLoc.avirons', greement: 'shipLoc.greement',
  coque: 'shipLoc.coque', equipements: 'shipLoc.equipements', cargaison: 'shipLoc.cargaison',
  gouvernail: 'shipLoc.gouvernail', superstructure: 'shipLoc.superstructure',
};

/** Libellé JOUEUR d'une Localisation de bateau — la donnée n'en porte pas (tables keyées par id).
 *  Résolveur TOTAL : aucun repli sur l'id, donc aucun moteur-speak à l'écran. FOYER UNIQUE (la
 *  navigation fluviale s'y branche, `noyau/riverVoyageFlow.ts`). */
export const shipLocationLabel = (loc: ShipLocation): PlayerText => t(SHIP_LOC_KEY[loc]);

/** La Localisation de bateau que nomme la rangée tirée `id`. */
export const localisationDeNavire = (id: string): ShipLocation =>
  garanti((Object.keys(SHIP_LOC_KEY) as ShipLocation[]).find((loc) => loc === id), id, 'Localisation de bateau tirée');

/** Réfs de tables data-driven d'une coque (MDG naval par défaut / MSRC fluvial), celles de sa voie en vigueur : la table
 *  de Localisation et le jeu de Critiques. Absentes → jeu naval MDG (comportement historique). */
export interface HullCritOpts { locationTable?: string | null; criticalTable?: string | null }

/** MSRC 07 l.48-58, l.72-94 ; MDG 13 l.571-582, l.656-664. */
export function optsDeCritiqueDeCoque(
  coque: CoqueEnVoie,
  trajet: TrajetEnVoie | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): HullCritOpts {
  const voie = entreeDe('voiesDeDeplacement', voieEnVigueur(coque, trajet, cat), cat);
  return { locationTable: voie?.locationTable, criticalTable: voie?.criticalTable };
}

/** Catégorie Codex EXACTE d'une rangée de Critique de coque, par jeu × Localisation : celle de la niche
 *  `tables.<Localisation>` du fichier du jeu (`categorieDeLaNiche`) — jumelle de `critEntryCodexCategory`
 *  (`critical.ts`). Une Localisation sans fiche au Codex est une anomalie levée (`garanti`), jamais un nom
 *  inventé ni un repli. */
export function shipCritEntryCodexCategory(set: ShipCritSet, location: ShipCritKey): string {
  return garanti(categorieDeLaNiche(set.fichier, suiteAvecPas('tables', { champ: location })), `${set.id}.${location}`, 'catégorie Codex des rangées de la table de Critique de coque');
}

/** MDG 13 l.763 ; MSRC 07 l.78/82/86/94 */
function coupDeRangee(hit: ShipCrewHit | undefined, rangee: CodexTarget, cat: Catalogue): ShipCrewHit | undefined {
  if (!hit?.test) return hit;
  const enjeu = combatStakeRef('bateau-coup-equipage', { entryId: rangee.id, entryCategory: rangee.category }, cat);
  return { ...hit, test: { ...hit.test, test: poserEnjeu(hit.test.test, enjeu) } };
}

/** Un Critique de coque tel que le journal le dit : sa Localisation et sa rangée désignée au Codex dans la table du
 *  jeu qui l'a tiré (#4574). `eclats` : l'Indice d'Éclats, posé sur le seul Critique dont les Éclats s'appliquent
 *  (`appliquerCritiqueDeNavire`). `repliSansExpose` : le coup à l'Équipage retombé sur cette Localisation, faute de marin
 *  exposé (MDG 13 l.584 ; MSRC 07 l.70). `stationsFermees` : les stations visées que la coque n'a pas (MSRC 07 l.94).
 *  MDG 13 l.664/696 ; MSRC 07 l.72-94 */
export interface CritiqueDeCoque {
  localisation: ShipCritKey;
  rangee: CodexTarget;
  eclats?: number;
  repliSansExpose?: true;
  stationsFermees?: readonly string[];
}

/** Un Critique de navire au journal : celui de la coque, ou le marin exposé qui encaisse le coup à l'Équipage
 *  (MDG 13 l.584). */
export type CritiqueDuNavire = CritiqueDeCoque | { localisation: 'equipage'; marin: PlayerText };

export interface ShipCriticalResolved {
  /** Sans `eclats` : l'Indice ne se dit que sur l'entrée du Critique dont les Éclats s'appliquent (`appliquerCritiqueDeNavire`). */
  critique: Pick<CritiqueDeCoque, 'localisation' | 'rangee'>;
  label: string;
  /** Effets « État » à appliquer AU NAVIRE (En flammes / Voie d'eau) — langue unique `GameOp`. */
  ops: GameOp[];
  /** Éclats (Indice) : `shrapnel` membres d'équipage subissent l'effet Éclats du jeu (`set.shrapnelHit` — 9
   *  Dégâts en mer MDG, +5 en fleuve MSRC) — appliqué par la boucle de combat. Seul l'Indice est per-entry. */
  shrapnel: number;
  /** Le nombre de Critiques de Coque en plus, à tirer. MDG 13 l.702 */
  hullCrits?: Tirage;
  /** « Canon détaché » : ce que la rangée fait à l'ÉQUIPAGE (DATA — cible, épreuve ou ops certaines). */
  crewHit?: ShipCrewHit;
}

const PREFIXE_CRITIQUE_NAVAL = 'critique-navire';
const VOILE_IMPROVISEE = 'voile-improvisee';

export function cleDuCritiqueDeNavire(
  crit: ShipCriticalResolved, set: ShipCritSet | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): string {
  const jeu = set ?? jeuDesCritiquesMaritimes(cat);
  return [PREFIXE_CRITIQUE_NAVAL, jeu.id, crit.critique.localisation, crit.critique.rangee.id].join('/');
}

function entreeDuCritiqueDeNavire(cle: string, cat: Catalogue): { entree: ShipCritEntry; localisation: ShipCritKey; improvisee: boolean } | undefined {
  const [prefixe, jeuId, localisation, id, etat] = cle.split('/');
  if (prefixe !== PREFIXE_CRITIQUE_NAVAL) return undefined;
  const jeu = jeuxDesCritiquesDeNavire(cat).find((candidat) => candidat.id === jeuId);
  const entree = jeu?.tables[localisation as ShipCritKey]?.find((rangee) => rangee.id === id);
  return entree && { entree, localisation: localisation as ShipCritKey, improvisee: etat === VOILE_IMPROVISEE };
}

export function noteDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): string {
  return entreeDuCritiqueDeNavire(cle, cat)?.entree.note ?? cle;
}

export function opsDuCritiqueDeNavire(cle: string, cat: Catalogue = catalogueDuProcessus()): readonly GameOp[] {
  return entreeDuCritiqueDeNavire(cle, cat)?.entree.ops ?? [];
}

/** MDG 13 l.655-699 */
export function synchroniserLesEtatsNavals(cible: Combatant, source: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const idsNavals = idsDesEtatsDuLivre('mer-des-griffes', cat);
  if (!idsNavals?.size) return;
  const naval = (etat: ConditionInstance) => idsNavals.has(etat.id);
  projeterLesEtats(cible, [...cible.conditions.filter((etat) => !naval(etat)), ...source.conditions.filter(naval).map((etat) => ({ ...etat }))]);
}

/** MDG 13 l.718 */
export function reparationDeVoile(cle: string, cat: Catalogue = catalogueDuProcessus()): (NonNullable<ShipCritEntry['reparationDeVoile']> & { improvisee: boolean }) | undefined {
  const rangee = entreeDuCritiqueDeNavire(cle, cat);
  if (!rangee?.entree.reparationDeVoile) return undefined;
  return { ...rangee.entree.reparationDeVoile, improvisee: rangee.improvisee };
}

export function marquerLaVoileImprovisee(cle: string): string {
  return `${cle}/${VOILE_IMPROVISEE}`;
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

/** Ce que les Critiques d'un navire retirent à une propulsion. */
interface AvarieDePropulsion { bloque: boolean; mMod: number; facteur: number; facteurDeVitesse: number }

/** L'avarie de `propulsion` sous les Critiques `cles` : ceux qui frappent une de ses Localisations.
 *  MDG 13 l.710-718, l.751-756 */
export function avarieDeLaPropulsion(
  propulsion: PropulsionDuNavire['propulsion'], cles: readonly string[] | undefined, cat: Catalogue = catalogueDuProcessus(),
): AvarieDePropulsion {
  const siennes = (cles ?? []).filter((cle) => {
    const localisation = entreeDuCritiqueDeNavire(cle, cat)?.localisation;
    return propulsion.localisations.some((l) => l === localisation);
  });
  let mMod = 0;
  let facteur = 1;
  const improvisation = facteurDeLaVoileImprovisee(siennes, cat);
  for (const cle of siennes) {
    const { entree } = entreeDuCritiqueDeNavire(cle, cat)!;
    for (const op of entree.passive ?? []) {
      if (op.op === 'moveMod') mMod += op.mod;
      if (op.op !== 'moveScale') continue;
      if (improvisation !== undefined && op.num === 0 && entree.reparationDeVoile) continue;
      facteur *= op.num / op.den;
    }
  }
  const facteurDeVitesse = improvisation ?? 1;
  return { bloque: facteur === 0, mMod, facteur: facteur * facteurDeVitesse, facteurDeVitesse };
}

/** Le Mouvement `m` après l'avarie de sa propulsion. MDG 13 l.710-718, l.751-756. PUR. */
export const mApresAvarie = (m: number, { mMod, facteur }: AvarieDePropulsion): number => Math.max(0, m + mMod) * facteur;

/** Une propulsion et ce que les Critiques du navire lui retirent. */
export type PropulsionEnVigueur = PropulsionDuNavire & { avarie: AvarieDePropulsion };

/** La propulsion en vigueur d'un navire sur la voie `voie` : `retenue` tant qu'elle meut, sinon la première qui meut et
 *  n'est pas `ecartee`, sinon la première qui meut ; aucune ne meut : la première, bloquée. `null` = navire sans
 *  propulsion. MDG 13 l.17-24, l.296-298, l.715-718, l.751-756 */
export function propulsionAvarieeDuNavire(
  vehicleId: string | undefined, upgrades: NavalTraitRef[] | undefined, voie: string | undefined,
  critiques: readonly string[] | undefined, retenue: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  ecartee: ((propulsion: PropulsionDuNavire['propulsion']) => boolean) | undefined = undefined,
): PropulsionEnVigueur | null {
  const toutes = propulsionsDuNavire(vehicleId, upgrades, voie, cat).map((p) => ({ ...p, avarie: avarieDeLaPropulsion(p.propulsion, critiques, cat) }));
  const mobiles = toutes.filter((p) => !p.avarie.bloque);
  return mobiles.find((p) => p.propulsion.id === retenue)
    ?? mobiles.find((p) => !ecartee?.(p.propulsion))
    ?? mobiles[0] ?? toutes[0] ?? null;
}

/** Le DR que les Critiques `cles` retirent aux Tests de la Compétence `skillId`. MDG 13 l.710-714, l.751-756 */
export function drDuCritiqueDeNavire(cles: readonly string[] | undefined, skillId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return drDesCritiques(cles, (op) => op.skill?.id === skillId, cat);
}

/** Le DR que les Critiques `cles` retirent au Test d'équipage `testTypeId`. MDG 13 l.754 */
export function drDuCritiqueAuTestDEquipage(cles: readonly string[] | undefined, testTypeId: string, cat: Catalogue = catalogueDuProcessus()): number {
  return drDesCritiques(cles, (op) => op.testType?.id === testTypeId, cat);
}

function drDesCritiques(cles: readonly string[] | undefined, vise: (op: Extract<OpPassive, { op: 'skillDRBonus' }>) => boolean, cat: Catalogue): number {
  return (cles ?? []).flatMap((cle) => entreeDuCritiqueDeNavire(cle, cat)?.entree.passive ?? [])
    .reduce((dr, op) => (op.op === 'skillDRBonus' && typeof op.bonus === 'number' && vise(op) ? dr + op.bonus : dr), 0);
}

/** La rangée que le dé `de` lit dans la table de la Localisation `location` ; `null` : l'effet certain d'un jeu sans dé.
 *  MDG 13 l.664, l.696 ; MSRC 07 l.72-94 */
export function lireCritiqueDeNavire(
  location: ShipCritKey, de: number | null, jeu: ShipCritSet | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): ShipCriticalResolved {
  const set: ShipCritSet = jeu ?? jeuDesCritiquesMaritimes(cat);
  const table = garanti(set.tables[location], `${set.id}.${location}`, 'table de Critique de coque de la Localisation');
  if (de === null && table.length !== 1) throw new Error(`${set.id}.${location} : un effet certain exige une seule rangée`);
  const entry = structuredClone(de === null ? table[0] : findTableEntry(table, de)); // #2097
  const rangee: CodexTarget = { category: shipCritEntryCodexCategory(set, location), id: entry.id };
  return {
    critique: { localisation: location, rangee },
    label: entry.label,
    ops: entry.ops ?? [],
    shrapnel: entry.shrapnel ?? 0,
    ...(entry.hullCrits ? { hullCrits: entry.hullCrits } : {}),
    crewHit: coupDeRangee(entry.crewHit, rangee, cat),
  };
}

/** Les clés des dés qu'une rangée demande hors de ses ops : le poste dont l'équipage encaisse, le nombre de Critiques de
 *  Coque en plus. MDG 13 l.702, l.763 */
const DE_DU_POSTE = 'equipage.poste';
export const DE_DES_CRITIQUES_DE_COQUE = 'coque.critiques';

/** Les dés tombés d'une rangée, par clé (`DemandeDe.cle`). */
type DesDuCritique = ReadonlyMap<string, number>;

/** LES DÉS que la rangée `crit` demande avant de s'appliquer à `hull` : ceux de ses ops (`demandesDeDes`), le poste visé
 *  quand la coque en porte plusieurs, le nombre de Critiques de Coque en plus. PUR. MDG 13 l.702, l.763, l.765 */
export function demandesDuCritique(crit: ShipCriticalResolved, hull: Combatant, equipageEpargne: boolean | undefined, ctx: OpsCtx): DemandeDe[] {
  const cible = crit.crewHit?.crewTarget;
  const postes = cible && 'poste' in cible && !equipageEpargne ? postesDeLaFamille(hull, cible.poste.familles, catalogueDu(ctx)).length : 0;
  return [
    ...demandesDeDes(crit.ops, hull, ctx),
    ...(postes > 1 ? [{ cle: DE_DU_POSTE, spec: { n: 1, sides: postes }, libelle: t('op.posteDeNavire.de') }] : []),
    ...(crit.hullCrits ? [{ cle: DE_DES_CRITIQUES_DE_COQUE, spec: crit.hullCrits.dice, libelle: t('shipCrit.critiquesDeCoque') }] : []),
  ];
}

/** Membres d'équipage EXPOSÉS au coup (`MSRC 07 l.70`, `MDG 13 l.584`) pouvant encaisser une touche
 *  (Équipage / Éclats) : vivants et pas à 0 Blessure. PUR. */
export function exposedCrew(crew: Combatant[]): Combatant[] {
  return crew.filter((c) => !c.dead && (c.wounds?.current ?? 0) > 0);
}

/** Les marins ÉPINGLÉS au rôle `roleId` (`Combatant.shipRole`, jamais une inférence par Compétence) : la cible
 *  `{ role }` d'un coup d'équipage et d'une feuille de scène. MSRC 07 l.86 ; MDG 15 l.233 */
export function marinsDuRole(crew: readonly Combatant[], roleId: string): Combatant[] {
  return crew.filter((c) => c.shipRole === roleId);
}

/** Ce qu'un Critique appliqué à une coque laisse à son appelant : le coup à l'équipage de sa rangée, dont la conséquence
 *  certaine est DÉJÀ appliquée et l'épreuve RENDUE (`testFlow`, que `noyau` ouvre par la porte), et ses lignes. */
export interface HullCriticalOutcome {
  crewHit?: CrewHitOutcome;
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

/** Issue d'un coup à l'ÉQUIPAGE : QUI est visé, l'ÉPREUVE à ouvrir par la porte, et ce que la
 *  conséquence CERTAINE a déjà fait. */
export interface CrewHitOutcome {
  /** Ids des marins VISÉS par le coup (`crewTarget`) — l'ordre est celui de la sélection. */
  victims: string[];
  /** Nœud `test` de la rangée, ENJEU POSÉ : la couche `noyau` l'OUVRE (une bande de N rangées, une
   *  par siège). Absent quand la rangée n'appelle aucun jet. */
  testFlow?: FlowTestNode;
  /** Ce que la conséquence CERTAINE a fait, marin par marin (sorties d'`applyOps`) : l'appelant le journalise. */
  applique: Applique;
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
 * QUI encaisse — les trois désignations de `crewTarget`, résolues sur l'ÉPINGLAGE du joueur, jamais
 * sur une inférence par Compétence (le livre demande qui « se trouve » à un poste, pas qui SAIT y
 * servir) :
 *  - `{poste}` : l'équipage d'un poste d'une famille d'engins (`MDG 13 l.763`), celui que le dé `de` désigne ;
 *  - `{stations}` : `Combatant.station` STRICTEMENT égal à l'une des stations OUVERTES à bord
 *    (`MDG 13 l.680/l.714/l.730/l.751`, `MSRC 07 l.78/l.82/l.94`) ;
 *  - `{role}` : `Combatant.shipRole` STRICTEMENT égal (`MSRC 07 l.86` « au timonier », singulier) — une
 *    affectation déduite des Compétences en désignerait autant que de marins à Voile, là où le livre
 *    n'en frappe qu'UN.
 * PUR.
 */
function crewHitVictims(hull: Combatant, crew: Combatant[], crewTarget: CrewTarget, de: number | undefined, cat: Catalogue): { victims: Combatant[]; fermees: string[] } {
  if ('poste' in crewTarget) return { victims: posteCrew(hull, crew, crewTarget.poste.familles, de, cat), fermees: [] };
  if ('role' in crewTarget) return { victims: marinsDuRole(exposedCrew(crew), crewTarget.role.id), fermees: [] };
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
 *  - `ops` à la place → conséquence CERTAINE, sans jet, appliquée ici (MSRC 07 l.82).
 * La branche d'ÉCHEC porte seule la conséquence (une réussite n'applique rien), verrouillé par
 * `echecSeulServi` (`grammaire/mecanique.ts`) ; c'est la porte qui la joue. PUR (mute les marins
 * touchés par un coup CERTAIN via `applyOps`) ; `de` désigne le poste parmi plusieurs (MDG 13 l.763).
 */
export function applyCrewHit(
  hull: Combatant, crew: Combatant[], crewHit: ShipCrewHit, de: number | undefined, rng: RNG, idNeuf: FabriqueDId, auteur: string | null, cat: Catalogue = catalogueDuProcessus(),
): CrewHitOutcome {
  const { victims, fermees } = crewHitVictims(hull, crew, crewHit.crewTarget, de, cat);
  const ids = victims.map((c) => c.id);
  if (crewHit.test) return { victims: ids, testFlow: crewHit.test, applique: [], stationsFermees: fermees };
  const ops = crewHit.ops ?? [];
  const applique = victims.flatMap((sailor) => applyOps(sailor, ops, { rng, idNeuf, hull, auteurId: auteur, catalogue: cat }));
  return { victims: ids, applique, stationsFermees: fermees };
}

/** APPLIQUE la rangée `crit` à la coque et à son équipage : ses ops, le coup à l'équipage, puis les Éclats sur autant de
 *  marins exposés que l'Indice. `des` : les dés tombés de `demandesDuCritique`. PUR (mute la coque et les marins).
 *  MDG 13 l.664-668 ; MDG 15 l.49-51 ; MSRC 07 l.72-94 */
export function appliquerCritiqueDeNavire(
  hull: Combatant, crew: Combatant[], crit: ShipCriticalResolved, rng: RNG, idNeuf: FabriqueDId, auteur: string | null,
  { set: jeu, equipageEpargne, repliSansExpose, des }: { set?: ShipCritSet; equipageEpargne?: boolean; repliSansExpose?: true; des?: DesDuCritique } = {},
  cat: Catalogue = catalogueDuProcessus(),
): HullCriticalOutcome {
  const set: ShipCritSet = jeu ?? jeuDesCritiquesMaritimes(cat);
  if (crit.shrapnel > 0 && !set.shrapnelHit) {
    throw new Error(`appliquerCritiqueDeNavire : la rangée « ${crit.label} » porte Éclats ${crit.shrapnel} mais le jeu « ${set.id} » n'authore aucun effet d'Éclats (shrapnelHit).`);
  }
  const exposed = equipageEpargne ? [] : exposedCrew(crew);
  memoriserLeCritique(hull, crit, set, cat);
  const tete: CritiqueDeCoque = { ...crit.critique, ...(crit.shrapnel ? { eclats: crit.shrapnel } : {}), ...(repliSansExpose ? { repliSansExpose } : {}) };
  const surLaCoque = applyOps(hull, crit.ops, { rng, idNeuf, crew, auteurId: auteur, catalogue: cat, ...(des ? { des } : {}) });
  const crewHit = crit.crewHit && !equipageEpargne ? applyCrewHit(hull, crew, crit.crewHit, des?.get(DE_DU_POSTE), rng, idNeuf, auteur, cat) : undefined;
  const eclats = exposed.slice(0, crit.shrapnel).flatMap((marin) => applyOps(marin, set.shrapnelHit ?? [], { rng, idNeuf, auteurId: auteur, catalogue: cat }));
  const critique: CritiqueDeCoque = { ...tete, ...(crewHit?.stationsFermees.length ? { stationsFermees: crewHit.stationsFermees } : {}) };
  return {
    lines: [{ sorte: 'critiqueDeNavire', critique }, ...surLaCoque, ...(crewHit?.applique ?? []), ...eclats],
    ...(crewHit ? { crewHit } : {}),
  };
}

/** Inscrit la rangée subie au registre de la coque, sous voile improvisée quand elle l'était déjà. MDG 13 l.710-718 */
function memoriserLeCritique(hull: Combatant, crit: ShipCriticalResolved, set: ShipCritSet, cat: Catalogue): void {
  if (set.fichier !== 'ship-criticals.json') return;
  const entree = set.tables[crit.critique.localisation]?.find((candidate) => candidate.id === crit.critique.rangee.id);
  if (!entree) return;
  const cles = hull.critEntriesSuffered ?? [];
  const cle = cleDuCritiqueDeNavire(crit, set, cat);
  hull.critEntriesSuffered = [...cles, entree.reparationDeVoile && voileImproviseeDuNavire(cles, cat) ? marquerLaVoileImprovisee(cle) : cle];
}
