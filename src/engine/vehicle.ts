/**
 * Une coque de véhicule (`vehicles.json › hull`) comme `Combatant` (`inanimateCombatant`), et la course forcée de son
 * attelage. Tables de la coque : `./shipCritical`.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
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
  /** La voie du trajet qu'elle fait (`voies-de-deplacement.json`). MSRC 07 l.48-58, l.72-94 ; MDG 13 l.569-580, l.654-662. */
  voie?: string;
};

/** La coque du véhicule `v` (`inanimateCombatant`) ; `undefined` sans facette `hull`. */
export function vehicleCombatant(
  v: VehicleData, id = `vehicle-${v.id}`, voie: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): CombatantEnVoie | undefined {
  if (!v.hull) return undefined;
  const coque = inanimateCombatant({
    id,
    label: v.label,
    refId: v.id,
    bodyShape: v.hull.bodyShape,
    hull: { e: v.hull.char.endurance, woundsB: v.hull.char.B },
    traits: structuredClone(v.hull.traits),
    footprint: v.hull.footprint,
    size: v.hull.size, // DPG 28 l.23 ; EW 19 l.118 ; EDOC 07 l.332
  }, cat);
  return voie ? { ...coque, voie } : coque;
}

/** L'Endurance et les Blessures de l'engin de siège `engin`, posé au sol : celles de sa `carcasse`. AA 10 l.31-34 ; #1595 */
export const profilDeLaPiece = (engin: EntreeDuDataset<'siegeEngines'>, cat: Catalogue): { endurance: number; B: number } =>
  garanti(entreeDe('vehicles', engin.carcasse.id, cat)?.hull, engin.carcasse.id, 'coque de la carcasse').char;

/** L'artillerie de conception du véhicule `v`, une entrée par pièce. HEPG 11 l.52-76 ; TOS 23 l.9-17 ; DPG 29 l.40, l.52-56 */
export const postesDeSerie = (v: Pick<VehicleData, 'postes'>): PieceMontee[] | undefined =>
  v.postes?.flatMap(({ count: nombre, ...poste }) => Array.from({ length: nombre }, () => poste));

/** Les postes d'une coque : ceux que sa scène pose, sinon ceux de sa fiche `v`. MDG 12 l.412-426 */
export const postesDeLaCoque = (poses: readonly AuthoredShipPoste[] | undefined, v: Pick<VehicleData, 'postes'> | undefined): readonly AuthoredShipPoste[] | undefined =>
  poses ?? (v && postesDeSerie(v));

/** La ligne du Test de Conduite d'attelage d'un kilomètre au pas de course ; `null` au premier. EDOC 07 l.229 */
export function ligneAllureForcee(kmDejaCourus: number | undefined = 0, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return kmDejaCourus === 0 ? null : ligneDeRegle('allure-forcee-attelage', 'par-km', { ajuste: (parKm) => parKm * kmDejaCourus }, cat);
}

/** Le jet de Résistance d'une bête de trait, sans fiche de combattant. EDOC 07 l.229 */
export const RESISTANCE_DE_LA_BETE: TestDesigne = { skill: { id: 'resistance' } };

/** EDOC 07 l.229 */
export const DIFFICULTE_DE_LA_BETE: Difficulty = 'intermediaire';

/** Ce que coûte à une bête son jet de Résistance : ses États, et si elle est blessée. EDOC 07 l.229, l.253 */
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
