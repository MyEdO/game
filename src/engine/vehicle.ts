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
    size: v.hull.size, // DPG 28 l.23
  }, cat);
  return voie ? { ...coque, voie } : coque;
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
