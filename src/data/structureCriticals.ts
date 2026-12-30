import structureCriticalsJson from './structure-criticals.json';
import { rangeesDe } from './schemas/rangees';
import type * as critiquesDeStructure from './schemas/defs/combat/structure-criticals';

/**
 * Blessures critiques sur une STRUCTURE — Aux Armes « Tableau des Blessures critiques sur une Structure »
 * (p.120), transcrites verbatim. 3ᵉ FAMILLE du modèle de coque, alignée sur `critiques-de-coque.json`
 * (navire) et la table `problemes-vehicule` (véhicule) : le RAW dit lui-même que Structure / Véhicule /
 * Navire suivent le MÊME patron Endurance/Blessures + table de Critiques (AA 76 l.7, AA 77 l.24).
 *
 * Un Critique de Structure est tiré sur un d100 (double + ≥25 % des PB retirés, ou tout coup à 0 PB).
 * Champs :
 *  - `wounds` : Blessures SUPPLÉMENTAIRES perdues par la Structure (`0` pour une Blessure Triviale « T »,
 *    AA 46 l.11-13 ; `null` quand la Structure est `destroyed`).
 *  - `trivial` : Blessure Triviale (« T ») — n'inflige aucune Blessure et ne compte pas vers la destruction.
 *  - `destroyed` : « Effondrement » → la Structure entière s'écroule.
 *  - `note` : effets verbatim sur les PERSONNES (Dégâts = Bonus d'Endurance, Tests d'Athlétisme, couvert,
 *    Limite d'Encombrement) — appliqués par le résolveur de combat (qui connaît occupants/couvert).
 */
export const STRUCTURE_CRITICALS = rangeesDe<typeof critiquesDeStructure>(structureCriticalsJson);
