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
import type { PieceMontee } from '../data/schemas/grammaire/deplacement';
import {
  type AuthoredShipPoste,
  Combatant,
  VehicleData,
  type Difficulty,
  type LigneDeModificateur,
} from './types';
import { ligneDeRegle } from './reglesChiffrees';
import { inanimateCombatant } from './inanimate';
import { isImpressiveFailure, isAstoundingFailure, type TestResult } from './tests';
import { bonus } from './characteristics';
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
    traits: v.hull.traits,
    footprint: v.hull.footprint, // EMPREINTE de grille (côté N×N) autorée — découplée de la Taille créature
    size: v.hull.size, // DPG 28 l.23 ; EW 19 l.118 ; EDOC 07 l.332
  }, cat);
  return voie ? { ...coque, voie } : coque;
}

/** L'artillerie de conception du véhicule `v`, une entrée par pièce. HEPG 11 l.52-76 ; TOS 23 l.9-17 ; DPG 29 l.40, l.52-56 */
export const postesDeSerie = (v: Pick<VehicleData, 'postes'>): PieceMontee[] | undefined =>
  v.postes?.flatMap(({ nombre, ...poste }) => Array.from({ length: nombre }, () => poste));

/** Les postes d'une coque : ceux que sa scène pose, sinon ceux de sa fiche `v`. MDG 12 l.410-424 */
export const postesDeLaCoque = (poses: readonly AuthoredShipPoste[] | undefined, v: Pick<VehicleData, 'postes'> | undefined): readonly AuthoredShipPoste[] | undefined =>
  poses ?? (v && postesDeSerie(v));

// ── COURSE FORCÉE D'UN ATTELAGE (EDOC 07 l.229, l.253) ────────────────────────────────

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

/** EDOC 07 l.229 */
export const DIFFICULTE_DE_LA_BETE: Difficulty = 'intermediaire';

/** Ce que coûte à une bête repassée au pas son Test de Résistance `jet` : ses États Exténué, et si elle perd des
 *  Blessures. EDOC 07 l.229, l.253 */
export function epreuveDeLaBete(jet: Pick<TestResult, 'success' | 'sl'>, cat: Catalogue = catalogueDuProcessus()): { etats: number; blesse: boolean } {
  const { paliers } = getTestPolicy(cat);
  return {
    etats: jet.success ? 0 : isImpressiveFailure(jet.success, jet.sl, paliers) ? 2 : 1,
    blesse: isAstoundingFailure(jet.success, jet.sl, paliers),
  };
}

/** Les Blessures que perd la bête d'Endurance `endurance`, son dé tombé à `de`. EDOC 07 l.253 */
export const blessuresDeLaBete = (de: number, endurance: number): number => Math.max(1, de - bonus(endurance));

/** La Difficulté du Test de Conduite d'attelage d'un kilomètre au pas de course. EDOC 07 l.229 */
export const DIFFICULTE_DE_L_ALLURE_FORCEE: Difficulty = 'intermediaire';
