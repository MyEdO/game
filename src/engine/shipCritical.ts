/**
 * Résolveur de Blessures critiques sur un NAVIRE (MDG 13) — CODE GÉNÉRIQUE lisant la DONNÉE verbatim
 * (`ship-criticals.json` via `data/shipCriticals`). Module FRÈRE de `critical.ts` : il tire le d10 sur la
 * table de la Localisation et rend une issue STRUCTURÉE et PURE (ne mute rien — l'appelant applique).
 *
 * Réutilisation stricte (pas de mécanique parallèle) :
 *  - les effets « État » (`fire`→En flammes, `leak`→Voie d'eau) sont rendus en **`GameOp`** (`condition`),
 *    appliqués par `applyOps` → posent les États NAVALS data-driven d'`etats.json` (mêmes briques que
 *    `critical.ts` qui pose Sonné/Inconscient) ;
 *  - `findTableEntry` pour le lookup d10 ;
 *  - l'Équipage touché désigne le marin qui encaisse le coup : l'appelant le résout par le pipeline des
 *    Critiques de PERSONNAGE (MDG 13 l.584) — aucune table dupliquée.
 * Les Éclats (Indice → équipage) et les Critiques de Coque supplémentaires sont RENDUS (l'équipage et la
 * récursion de Coque relèvent de la boucle de combat naval, qui connaît l'équipage du navire).
 */
import type { EntreeDuJournal } from './journal';
import type { Applique } from './faits';
import { projeterLesEtats } from './conditions';
import type { FabriqueDId } from './fabriqueDId';
import { d100, rollDice, tirer, type RNG } from './dice';
import { findTableEntry } from './tables';
import { applyOps, type GameOp, type OpPassive } from './ops';
import { shipHitLocation, type ShipRig, type ShipLocation } from './combat';
import { poserEnjeu, type FlowTestNode } from './flowCore';
import { categorieDeLaNiche, idsDesEtatsDuLivre } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { suiteAvecPas } from '../data/schemas/grammaire/cle-d-espace';
import { hullNavalTraits, shipHasNavalTrait } from './navalTraits';
import type { Combatant, ConditionInstance, NavalTraitRef } from './types';
import { propulsionsDuNavire, type PropulsionDuNavire } from './shipBuild';
import { voieEnVigueur, type CoqueEnVoie, type TrajetEnVoie } from './coque';
import {
  jeuDesCritiquesMaritimes, jeuDeCritiquesParId, jeuxDesCritiquesDeNavire,
  type ShipCritSet, type ShipCritKey, type ShipCrewHit, type CrewTarget, type ShipCritEntry,
} from '../data/schemas/catalogue/shipCriticals';
import { t, type MsgKey } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import type { PlayerText } from '../i18n/playerText';
import { nomDe } from './nom';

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
  /** MDG 13 l.696 ; MSRC 07 l.72-94 */
  roll: number | null;
  /** Effets « État » à appliquer AU NAVIRE (En flammes / Voie d'eau) — langue unique `GameOp`. */
  ops: GameOp[];
  /** Éclats (Indice) : `shrapnel` membres d'équipage subissent l'effet Éclats du jeu (`set.shrapnelHit` — 9
   *  Dégâts en mer MDG, +5 en fleuve MSRC) — appliqué par la boucle de combat. Seul l'Indice est per-entry. */
  shrapnel: number;
  /** Critiques de Coque SUPPLÉMENTAIRES (déjà tirés depuis `hullCrits`). */
  extraHullCrits: number;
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

/** MDG 13 l.664/696 ; MSRC 07 l.72-94 */
export function rollShipCritical(
  location: ShipCritKey, rng: RNG, forcedRoll: number | undefined = undefined,
  jeu: ShipCritSet | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): ShipCriticalResolved {
  const set: ShipCritSet = jeu ?? jeuDesCritiquesMaritimes(cat);
  const table = garanti(set.tables[location], `${set.id}.${location}`, 'table de Critique de coque de la Localisation');
  const roll = set.die ? forcedRoll ?? rollDice(set.die, rng) : null;
  if (set.die === null && table.length !== 1) throw new Error(`${set.id}.${location} : un effet certain exige une seule rangée`);
  const entry = structuredClone(roll === null ? table[0] : findTableEntry(table, roll)); // #2097
  // Effets « État » : AUTHORÉS en donnée (`entry.ops`, GameOp) — le résolveur n'a aucun couplage nom-d'État.
  const ops: GameOp[] = entry.ops ?? [];
  const extraHullCrits = entry.hullCrits ? tirer(entry.hullCrits, rng) : 0;
  const rangee: CodexTarget = { category: shipCritEntryCodexCategory(set, location), id: entry.id };
  return {
    critique: { localisation: location, rangee },
    label: entry.label,
    roll,
    ops,
    shrapnel: entry.shrapnel ?? 0,
    extraHullCrits,
    crewHit: coupDeRangee(entry.crewHit, rangee, cat),
  };
}

/** Résultat d'un Critique encaissé par un NAVIRE : la Localisation touchée, et soit un coup à l'ÉQUIPAGE
 *  (résolu par l'appelant, sur un marin exposé, par le pipeline des Critiques de PERSONNAGE), soit un
 *  Critique de Coque (`crit`). */
export interface ShipCriticalHit {
  location: ShipLocation;
  /** Coup sur l'Équipage (MDG 13) : la touche revient à un membre d'équipage exposé. */
  crewHit: boolean;
  /** Critique de coque (Localisation ≠ Équipage). */
  crit?: ShipCriticalResolved;
}

/**
 * BRAIN du combat naval (MDG 13) — un coup CRITIQUE sur un navire : on détermine d'abord la
 * Localisation selon le gréement (`shipHitLocation`), puis on résout la table de cette Localisation.
 * Un coup à l'Équipage revient à un marin (Critique de personnage, géré par l'appelant qui connaît
 * l'équipage exposé). PUR — `forcedLocRoll`/`forcedCritRoll` figent les d100/d10 pour les tests.
 */
export function resolveShipCriticalHit(
  rig: ShipRig, rng: RNG, forcedLocRoll: number | undefined = undefined, forcedCritRoll: number | undefined = undefined,
  opts: HullCritOpts | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): ShipCriticalHit {
  const set = jeuDeCritiquesParId(opts?.criticalTable, cat);
  const location = shipHitLocation(rig, forcedLocRoll ?? d100(rng), opts?.locationTable ?? 'navire', cat);
  if (location === 'equipage') return { location, crewHit: true };
  return { location, crewHit: false, crit: rollShipCritical(location, rng, forcedCritRoll, set, cat) };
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

/** Issue d'un Critique encaissé par une COQUE et RÉPERCUTÉ sur son équipage (MDG 13-14). */
export interface HullCriticalOutcome {
  location: ShipLocation;
  /** États NAVALS posés sur la coque (Voie d'eau / En flammes) — déjà appliqués. */
  hullOps: GameOp[];
  /** Localisation « Équipage » : le marin exposé qui encaisse le coup, que l'appelant résout (MDG 13 l.584). */
  marinId?: string;
  /** Éclats : marins touchés (effet data `set.shrapnelHit` déjà appliqué — le Dégât réel, mitigé BE/PA, est
   *  journalisé par l'op `wounds` dans `lines`, pas réintrospecté ici). */
  shrapnel: { crewId: string }[];
  /** Critiques de Coque SUPPLÉMENTAIRES résolus (1d10…) — ops déjà appliqués à la coque. */
  extraHullCrits: ShipCriticalResolved[];
  /** Coup à l'ÉQUIPAGE de la rangée : conséquence certaine DÉJÀ appliquée, épreuve RENDUE. L'appelant
   *  (`noyau`) ouvre `testFlow` par la porte canonique sur les `victims`. */
  crewHit?: CrewHitOutcome & { label: string };
  lines: EntreeDuJournal[];
}

/** Équipage EXPOSÉ d'un poste tiré au sort (MDG « Canon détaché »). PUR. `[]` si la coque n'a aucun poste. */
function posteCrew(hull: Combatant, crew: Combatant[], rng: RNG): Combatant[] {
  const postes = hull.postes;
  if (!postes?.length) return [];
  const poste = postes[rng.int(0, postes.length - 1)];
  return (poste.crewIds ?? [])
    .map((id) => crew.find((c) => c.id === id))
    .filter((c): c is Combatant => !!c && !c.dead && (c.wounds?.current ?? 0) > 0);
}

/** Issue d'un coup à l'ÉQUIPAGE : QUI est visé, l'ÉPREUVE à ouvrir par la porte, et ce que la
 *  conséquence CERTAINE a déjà fait. */
export interface CrewHitOutcome {
  /** Ids des marins VISÉS par le coup (`crewTarget`) — l'ordre est celui de la sélection. */
  victims: string[];
  /** Nœud `test` de la rangée, ENJEU POSÉ : la couche `noyau` l'OUVRE (une bande de N rangées, une
   *  par siège). Absent quand la rangée n'appelle aucun jet. */
  testFlow?: FlowTestNode;
  /** Marins ayant réellement encaissé la conséquence CERTAINE (`ops`, déjà appliquée). */
  hits: { crewId: string }[];
  /** Ce que la conséquence CERTAINE a fait, marin par marin (sorties d'`applyOps`) : l'appelant le journalise. */
  applique: Applique;
  /** Stations VISÉES que cette coque n'a pas (`requiresTrait` non tenu — `MSRC 07 l.94` « Si le bateau
   *  dispose d'une cale ») : personne n'y est touché, et l'entrée du Critique les porte (`appliquerCritiqueDeNavire`). */
  stationsFermees: string[];
}

/**
 * La station `id` existe-t-elle À BORD ? La DONNÉE porte le gate (`requiresTrait` de
 * `ship-stations.json`) : `cale` exige le Trait naval `cale` (`MSRC 07 l.94` « Si le bateau dispose
 * d'une cale »), `nid-de-pie` l'Amélioration du même nom (`MDG 12 l.299`). Aucun branchement par id
 * de station ne vit ici. Station inconnue = anomalie NOMMÉE (l'authoring l'a écrite hors catalogue).
 *
 * Prend les RÉFS NAVALES, pas un porteur — même forme que `shipHasNavalTrait`, et les deux porteurs
 * du dépôt (coque en jeu `hullNavalTraits`, navire de campagne `vesselNavalTraits`) y entrent par
 * leur propre adaptateur : l'écran d'appareillage gate ses stations avec CE gate, pas une copie. PUR.
 */
export function shipStationOuverte(traits: NavalTraitRef[] | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const station = entreeDe('shipStations', id, cat);
  if (!station) throw new Error(`shipStationOuverte : station inconnue « ${id} » (catalogue ship-stations.json).`);
  if (!station.requiresTrait) return true;
  return shipHasNavalTrait(traits, station.requiresTrait.id);
}

/**
 * QUI encaisse — les trois désignations de `crewTarget`, résolues sur l'ÉPINGLAGE du joueur, jamais
 * sur une inférence par Compétence (le livre demande qui « se trouve » à un poste, pas qui SAIT y
 * servir) :
 *  - `{poste:true}` : l'équipage d'un poste tiré au sort (`MDG 13 l.763`) ;
 *  - `{stations}` : `Combatant.shipStation` STRICTEMENT égal à l'une des stations OUVERTES à bord
 *    (`MDG 13 l.680/l.714/l.730/l.751`, `MSRC 07 l.78/l.82/l.94`) ;
 *  - `{role}` : `Combatant.shipRole` STRICTEMENT égal (`MSRC 07 l.86` « au timonier », singulier) — une
 *    affectation déduite des Compétences en désignerait autant que de marins à Voile, là où le livre
 *    n'en frappe qu'UN.
 * PUR ; le RNG ne sert qu'au tirage du poste.
 */
function crewHitVictims(hull: Combatant, crew: Combatant[], crewTarget: CrewTarget, rng: RNG, cat: Catalogue): { victims: Combatant[]; fermees: string[] } {
  if ('poste' in crewTarget) return { victims: posteCrew(hull, crew, rng), fermees: [] };
  if ('role' in crewTarget) return { victims: marinsDuRole(exposedCrew(crew), crewTarget.role.id), fermees: [] };
  const ouvertes: string[] = crewTarget.stations.filter((id) => shipStationOuverte(hullNavalTraits(hull, cat), id, cat));
  return {
    victims: exposedCrew(crew).filter((c) => c.shipStation !== undefined && ouvertes.includes(c.shipStation)),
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
 * touchés par un coup CERTAIN via `applyOps`) ; le RNG injecté sert au
 * SEUL tirage du poste (MDG 13 l.763), jamais à l'issue d'un Test.
 */
export function applyCrewHit(hull: Combatant, crew: Combatant[], crewHit: ShipCrewHit, rng: RNG, idNeuf: FabriqueDId, auteur: string | null, cat: Catalogue = catalogueDuProcessus()): CrewHitOutcome {
  const { victims, fermees } = crewHitVictims(hull, crew, crewHit.crewTarget, rng, cat);
  const ids = victims.map((c) => c.id);
  if (crewHit.test) return { victims: ids, testFlow: crewHit.test, hits: [], applique: [], stationsFermees: fermees };
  const ops = crewHit.ops ?? [];
  const hits: { crewId: string }[] = [];
  const applique: Applique = [];
  for (const sailor of victims) {
    applique.push(...applyOps(sailor, ops, { rng, idNeuf, hull, auteurId: auteur, catalogue: cat }));
    hits.push({ crewId: sailor.id });
  }
  return { victims: ids, hits, applique, stationsFermees: fermees };
}

/**
 * APPLIQUE un coup critique encaissé par une COQUE à elle-même ET à son ÉQUIPAGE (MDG 13-14) — la
 * brique qui fait que `crewIds` touche de VRAIS marins. PUR (mute la coque + les marins via `applyOps`, RNG
 * injecté) :
 *  - Localisation « Équipage » → le marin EXPOSÉ qui encaisse le coup (`marinId`), rien n'est résolu ici :
 *    MDG 13 l.584 ;
 *  - sinon → les États navals de la table sont posés sur la coque ; les Éclats infligent 9 Dégâts à
 *    autant de marins exposés ; les Critiques de Coque supplémentaires (1d10…) sont résolus sur la coque.
 */
export function applyHullCritical(
  hull: Combatant, crew: Combatant[], rig: ShipRig, rng: RNG, idNeuf: FabriqueDId, auteur: string | null, forcedLocRoll: number | undefined = undefined, forcedCritRoll: number | undefined = undefined,
  opts: HullCritOpts | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): HullCriticalOutcome {
  const set = jeuDeCritiquesParId(opts?.criticalTable, cat);
  let hit = resolveShipCriticalHit(rig, rng, forcedLocRoll, forcedCritRoll, opts, cat);
  const exposed = exposedCrew(crew);
  let repliSansExpose = false;

  // Aucun marin exposé : le coup NE SE PERD PAS — il retombe sur la Localisation que le jeu de tables
  // AUTHORE (`replisSansExpose`). MDG 13 l.584 l'imprime ; MSRC 07 l.70 le laissait au MJ, et il n'y a
  // pas de MJ (AGENTS.md règle 7) : l'arbitrage vit en donnée, éditable.
  if (hit.crewHit && !exposed.length) {
    const cible = set.replisSansExpose.cible;
    repliSansExpose = true;
    hit = { location: cible, crewHit: false, crit: rollShipCritical(cible, rng, forcedCritRoll, set, cat) };
  }

  if (hit.crewHit) {
    const marin = exposed[0]!;
    const lines: EntreeDuJournal[] = [{ sorte: 'critiqueDeNavire', critique: { localisation: 'equipage', marin: nomDe(marin) } }]; // MDG 13 l.584
    return { location: 'equipage', hullOps: [], shrapnel: [], extraHullCrits: [], marinId: marin.id, lines };
  }

  return appliquerCritiqueDeNavire(hull, crew, hit.crit!, rng, idNeuf, auteur, { set, ...(repliSansExpose ? { repliSansExpose } : {}) }, cat);
}

/** MDG 13 l.664-668 ; MDG 15 l.49-51 ; MSRC 07 l.72-94 */
export function appliquerCritiqueDeNavire(
  hull: Combatant, crew: Combatant[], crit: ShipCriticalResolved, rng: RNG, idNeuf: FabriqueDId, auteur: string | null,
  { set: jeu, equipageEpargne, repliSansExpose }: { set?: ShipCritSet; equipageEpargne?: boolean; repliSansExpose?: true } = {},
  cat: Catalogue = catalogueDuProcessus(),
): HullCriticalOutcome {
  const set: ShipCritSet = jeu ?? jeuDesCritiquesMaritimes(cat);
  const lines: EntreeDuJournal[] = [];
  const exposed = equipageEpargne ? [] : exposedCrew(crew);
  const memoriser = (rangee: ShipCriticalResolved): void => {
    if (set.fichier !== 'ship-criticals.json') return;
    const entree = set.tables[rangee.critique.localisation]?.find((candidate) => candidate.id === rangee.critique.rangee.id);
    if (!entree) return;
    const cles = hull.critEntriesSuffered ?? [];
    const cle = cleDuCritiqueDeNavire(rangee, set, cat);
    const avecVoileDeSecours = entree.reparationDeVoile && voileImproviseeDuNavire(cles, cat);
    hull.critEntriesSuffered = [...cles, avecVoileDeSecours ? marquerLaVoileImprovisee(cle) : cle];
  };
  memoriser(crit);
  const tete: CritiqueDeCoque = { ...crit.critique, ...(crit.shrapnel ? { eclats: crit.shrapnel } : {}), ...(repliSansExpose ? { repliSansExpose } : {}) };
  const rangDeTete = lines.push({ sorte: 'critiqueDeNavire', critique: tete }) - 1;
  // Effets de coque en `GameOp` : États navals (Voie d'eau / En flammes) ET « Canon perdu » (op
  // `removeShipPoste`, qui démancipe le chef via `crew`). On capte leurs lignes de journal.
  lines.push(...applyOps(hull, crit.ops, { rng, idNeuf, crew, auteurId: auteur, catalogue: cat }));

  // Coup à l'équipage consécutif au Critique (`crewHit` data-driven) : l'équipage d'un poste tiré au
  // sort (MDG 13 l.763), les PRÉSENCES nommées (MDG 13 l.680/l.714/l.730/l.751, MSRC 07 l.78/l.82/
  // l.94) ou le rôle nommé (MSRC 07 l.86). Le canon reste à bord (≠ « Canon perdu », op
  // `removeShipPoste`). L'ÉPREUVE n'est PAS jouée ici : elle ressort en `crewHit.testFlow`, que
  // l'appelant ouvre par la porte.
  let crewHitOut: (CrewHitOutcome & { label: string }) | undefined;
  if (crit.crewHit && !equipageEpargne) {
    const out = applyCrewHit(hull, crew, crit.crewHit, rng, idNeuf, auteur, cat);
    crewHitOut = { ...out, label: crit.label };
    if (out.stationsFermees.length) lines[rangDeTete] = { sorte: 'critiqueDeNavire', critique: { ...tete, stationsFermees: out.stationsFermees } };
    lines.push(...out.applique);
  }

  // Éclats → effet data `set.shrapnelHit` (op `wounds` : 9 Dégâts en mer MDG / +5 en fleuve MSRC) à autant de
  // marins exposés que l'Indice (plafonné au nombre de marins). L'op JOURNALISE elle-même le Dégât réel
  // (mitigé BE/PA) → on capte ses lignes (comme les ops de coque ci-dessus), aucun littéral ni réintrospection.
  const shrapnel: { crewId: string }[] = [];
  const shrapnelLines: EntreeDuJournal[] = [];
  if (crit.shrapnel > 0 && !set.shrapnelHit) {
    throw new Error(`applyHullCritical : la rangée « ${crit.label} » porte Éclats ${crit.shrapnel} mais le jeu « ${set.id} » n'authore aucun effet d'Éclats (shrapnelHit).`);
  }
  for (let i = 0; i < crit.shrapnel && i < exposed.length; i++) {
    const sailor = exposed[i];
    shrapnelLines.push(...applyOps(sailor, set.shrapnelHit!, { rng, idNeuf, auteurId: auteur, catalogue: cat }));
    shrapnel.push({ crewId: sailor.id });
  }
  lines.push(...shrapnelLines);

  // Critiques de Coque supplémentaires (1d10…) — résolus sur la Coque (ops seulement, pas de récursion d'Éclats) ;
  // chacun se dit par sa rangée, suivi de ses États, comme le Critique principal.
  const extraHullCrits: ShipCriticalResolved[] = [];
  for (let i = 0; i < crit.extraHullCrits; i++) {
    const extra = rollShipCritical('coque', rng, undefined, set, cat);
    memoriser(extra);
    lines.push({ sorte: 'critiqueDeNavire', critique: extra.critique });
    lines.push(...applyOps(hull, extra.ops, { rng, idNeuf, auteurId: auteur, catalogue: cat }));
    extraHullCrits.push(extra);
  }

  return { location: crit.critique.localisation, hullOps: crit.ops, shrapnel, extraHullCrits, ...(crewHitOut ? { crewHit: crewHitOut } : {}), lines };
}
