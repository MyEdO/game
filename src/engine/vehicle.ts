/**
 * Véhicule-à-coque comme `Combatant` (le cœur du modèle unifié terre/fleuve/mer).
 *
 * Un véhicule (`vehicles.json`, facette `hull`) devient une entité À PV : il encaisse des Dégâts
 * exactement comme une créature (langue UNIQUE `GameOp`/`applyOps`). Les montures restent, elles, des
 * créatures (`creatures.json`) ; ce module ne couvre que les coques inertes (chariots, barges, navires).
 *
 * Tables de Localisation/Critiques de la coque (`voies-de-deplacement.json`) : lues par `./shipCritical`.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  Combatant,
  DIFFICULTE_PAR_DEFAUT,
  AuthoredShipPoste,
  VehicleData,
  type Difficulty,
  type LigneDeModificateur,
} from './types';
import { ligneDeRegle } from './reglesChiffrees';
import { RNG, d10 } from './dice';
import { inanimateCombatant } from './inanimate';
import { rollTest, isImpressiveFailure, isAstoundingFailure, type JetDeTest, type TestResult } from './tests';
import { COND } from './conditions';
import { getTestPolicy } from './testPolicy';
import type { TestDesigne } from './skills';

/** Une coque qui fait un trajet. */
export type CombatantEnVoie = Combatant & {
  /** La voie du trajet qu'elle fait (`voies-de-deplacement.json`). MSRC 07 l.48-58, l.72-94 ; MDG 13 l.571-582, l.656-664. */
  voie?: string;
};

/** Adaptateur de `inanimateCombatant` (builder UNIQUE des objets inanimés) pour une coque de véhicule
 *  depuis sa facette `hull` (Endurance + Blessures). `undefined` si le véhicule n'a pas de profil de coque
 *  (transports sans entité à PV). */
export function vehicleCombatant(
  v: VehicleData, id = `vehicle-${v.id}`, voie: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CombatantEnVoie | undefined {
  if (!v.hull) return undefined;
  const coque = inanimateCombatant({
    id,
    label: v.label,
    refId: v.id,
    bodyShape: v.hull.bodyShape, // 'vehicule' — Tableau de Localisation de coque (data-driven, dalle 2-3)
    hull: { e: v.hull.char.endurance, woundsB: v.hull.char.B },
    footprint: v.hull.footprint, // EMPREINTE de grille (côté N×N) autorée — découplée de la Taille créature
  }, cat);
  return voie ? { ...coque, voie } : coque;
}

/** L'artillerie de conception du véhicule `v`, une entrée par pièce. HEPG 11 l.52-76 ; TOS 23 l.9-17 */
export const postesDeSerie = (v: VehicleData): AuthoredShipPoste[] | undefined =>
  v.postes?.flatMap(({ nombre, ...poste }) => Array.from({ length: nombre }, () => poste));

// ── RÉPARATION DES VÉHICULES (EDOC 07 l.349-355) ──────────────────────────────────────

export interface VehicleRepairParams {
  /** Valeur TESTÉE de la Compétence Métier employée (résolue par l'appelant, `skills.testValue`). */
  valeurMetier: number;
  /** Le jet de ce Métier. */
  jet: JetDeTest;
  /** Points de Dégâts actuellement subis par la coque — plafond de ce qu'une passe peut restaurer. */
  degatsSubis: number;
  /** Trois conditions matérielles de EDOC 07 l.351, FAITS fournis par l'appelant (le moteur ne les déduit pas). */
  materiaux: boolean;
  outils: boolean;
  installations: boolean;
  difficulty?: Difficulty;
  rng: RNG;
}

export interface VehicleRepairResult {
  /** Les trois conditions de EDOC 07 l.351 sont-elles réunies ? Sinon aucun jet n'est lancé. */
  possible: boolean;
  test?: TestResult;
  /** Points de Dégâts rendus à la coque (EDOC 07 l.353), bornés par `degatsSubis`. */
  restaure: number;
  /** Heures consommées par la TENTATIVE, réussie ou non — arbitrage MAISON (cf. `repairVehicleAttempt`). */
  heures: number;
  degatsRestants: number;
}

/**
 * Une passe de réparation terrestre — EDOC 07 l.349-353 : « Chaque réparation prend une heure et
 * restaure (1d10 + DR) points de Dégâts. » Le résolveur est PUR : il ne mute pas la coque, il rend les
 * points à rendre ; c'est l'appelant qui les pose (`applyOps`, op `heal`).
 *
 * L'heure est facturée à la TENTATIVE, échec compris — arbitrage MAISON (AGENTS.md règle 7) : le
 * passage emploie « tenter des réparations » et « chaque réparation » pour le même geste, il ne
 * tranche pas le coût d'un jet raté ; l'attacher au seul succès rendrait la réessai gratuite et
 * illimitée, ce qui invente autant. L'absence des trois conditions matérielles (l.351), elle, ne
 * coûte rien : aucun jet n'est lancé.
 */
export function repairVehicleAttempt(p: VehicleRepairParams): VehicleRepairResult {
  if (!p.materiaux || !p.outils || !p.installations) {
    return { possible: false, restaure: 0, heures: 0, degatsRestants: p.degatsSubis };
  }
  const test = rollTest(p.jet, p.valeurMetier, p.difficulty ?? DIFFICULTE_PAR_DEFAUT, p.rng);
  const restaure = test.success ? Math.min(p.degatsSubis, d10(p.rng) + test.sl) : 0;
  return { possible: true, test, restaure, heures: 1, degatsRestants: p.degatsSubis - restaure };
}

// ── COURSE FORCÉE D'UN ATTELAGE (EDOC 07 l.229, l.253) ────────────────────────────────

export interface ForcedPaceAnimal {
  /** Valeur TESTÉE de Résistance de la bête. */
  valeurResistance: number;
  /** Bonus d'Endurance de la bête, réducteur des Blessures de EDOC 07 l.253. */
  be?: number;
}

export interface ForcedPaceAnimalOutcome {
  resistance: TestResult;
  /** États octroyés, par id STABLE (`COND.extenue`) — un élément par pion. */
  etats: string[];
  /** Blessures à infliger à la bête (EDOC 07 l.253), 0 hors Échec Stupéfiant. */
  blessures: number;
}

/**
 * Ligne NOMMÉE du modificateur du Test de Conduite d'attelage au kilomètre courant, liée à sa fiche ;
 * `null` au premier kilomètre — EDOC 07 l.229. SOURCE UNIQUE : toute surface qui annonce ou qui roule ce
 * Test passe par ici.
 */
export function ligneAllureForcee(kmDejaCourus: number | undefined = 0, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return kmDejaCourus === 0 ? null : ligneDeRegle('allure-forcee-attelage', 'par-km', { ajuste: (parKm) => parKm * kmDejaCourus }, cat);
}

/** Le jet de Résistance d'une bête de trait, sans fiche de combattant. EDOC 07 l.229 */
export const RESISTANCE_DE_LA_BETE: TestDesigne = { skill: { id: 'resistance' } };
const JET_DE_LA_BETE: JetDeTest = { porteur: null, teste: RESISTANCE_DE_LA_BETE };

/** EDOC 07 l.229 */
export const DIFFICULTE_DE_LA_BETE: Difficulty = 'intermediaire';

/**
 * Le Test de Résistance d'UNE bête de l'attelage, une fois le conducteur en échec — EDOC 07 l.229 :
 * « chacun doit réussir un Test de Résistance Intermédiaire (+0) ou acquérir un État *Exténué* », et
 * EDOC 07 l.253 : « Un Échec Impressionnant ou pire sur n'importe quel Test de Résistance d'un animal
 * impose un État *Exténué* supplémentaire, et un Échec Stupéfiant coûte à la bête 1d10 Blessures en
 * plus (modifié par le Bonus d'Endurance, avec un minimum de 1). »
 *
 * PUR : RNG injecté, aucun État posé (les ids sont RENDUS).
 */
export function forcedPaceBeastCheck(a: ForcedPaceAnimal, rng: RNG, cat: Catalogue = catalogueDuProcessus()): ForcedPaceAnimalOutcome {
  const resistance = rollTest(JET_DE_LA_BETE, a.valeurResistance, DIFFICULTE_DE_LA_BETE, rng, 0, undefined, cat);
  const etats: string[] = [];
  if (!resistance.success) etats.push(COND.extenue);
  const { paliers } = getTestPolicy(cat);
  if (isImpressiveFailure(resistance.success, resistance.sl, paliers)) etats.push(COND.extenue);
  const blessures = isAstoundingFailure(resistance.success, resistance.sl, paliers)
    ? Math.max(1, d10(rng) - (a.be ?? 0))
    : 0;
  return { resistance, etats, blessures };
}

/** La Difficulté du Test de Conduite d'attelage d'un kilomètre au pas de course. EDOC 07 l.229 */
export const DIFFICULTE_DE_L_ALLURE_FORCEE: Difficulty = 'intermediaire';
