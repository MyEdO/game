import type { EffetDurableId } from '../data/schemas/grammaire/valeurs/enums';
import { CHAR_KEYS, type CharKey, type Combatant } from './types';
import type { DiceSpec } from './dice';
import type { ExposureKind } from './exposure';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { effetsAgissants } from './suspension';

type CauseDePrivation = ExposureKind | 'faim' | 'soif';
type RegleDePrivation = 'exposition' | 'faim-et-soif';

const REGLE_DE_LA_CAUSE: Record<CauseDePrivation, RegleDePrivation> = { froid: 'exposition', chaleur: 'exposition', faim: 'faim-et-soif', soif: 'faim-et-soif' };

/** Les Caractéristiques que touche le `rang`-ième échec de la privation `cause` : les siennes, puis les autres.
 *  LDB 18 l.328, l.332, l.338, l.340 ; CRB 037 l.57-67 */
export function caracteristiquesDeLEchec(cause: CauseDePrivation, rang: 1 | 2, cat: Catalogue): readonly CharKey[] {
  const regle = REGLE_DE_LA_CAUSE[cause];
  const premier = garanti(entreeDe('regles', regle, cat)?.premierEchec?.[cause], regle, `Caractéristiques du premier échec (${cause})`);
  return rang === 1 ? premier : CHAR_KEYS.filter((k) => !premier.includes(k));
}

/** Ce que perd chaque Caractéristique touchée. LDB 18 l.328-340 */
export function malusDEchec(regle: RegleDePrivation, cat: Catalogue): number {
  return garanti(entreeDe('regles', regle, cat)?.malusDEchec, regle, 'malus d’échec');
}

/** L'id de l'effet que pose chaque volet d'Exposition. */
export const EFFET_D_EXPOSITION: Record<ExposureKind, EffetDurableId> = { froid: 'exposition-froid', chaleur: 'exposition-chaleur' };

/** Ce qu'inflige un Test échoué de la privation que règle `regle`. LDB 18 l.327-340 ; CRB 037 l.57-67 */
export function penaliteDEchec(regle: RegleDePrivation, cat: Catalogue): 'caracteristiques' | 'desavantage' {
  return garanti(entreeDe('regles', regle, cat)?.penaliteDEchec, regle, 'pénalité d’échec');
}

/** CRB 037 l.57-67 */
export function chuteSansCritique(regle: RegleDePrivation, cat: Catalogue): boolean {
  return garanti(entreeDe('regles', regle, cat)?.chuteSansCritique, regle, 'chute sans Coup critique');
}

function touche(cause: CauseDePrivation, echecs: number, key: CharKey | undefined, cat: Catalogue): boolean {
  return echecs >= 2 || (echecs === 1 && !!key && caracteristiquesDeLEchec(cause, 1, cat).includes(key));
}

/** LDB 18 l.340 */
export function hungerCharPenalties(c: Combatant, key: CharKey, cat: Catalogue): number[] {
  return touche('faim', c.hunger?.failures ?? 0, key, cat) ? [malusDEchec('faim-et-soif', cat)] : [];
}

/** LDB 18 l.338 */
export function thirstCharPenalties(c: Combatant, key: CharKey, cat: Catalogue): number[] {
  return touche('soif', c.thirst?.failures ?? 0, key, cat) ? [malusDEchec('faim-et-soif', cat)] : [];
}

/** Un Désavantage par cause dont la règle le dit, le second échec étendant sa portée. CRB 037 l.57-67 */
export function desavantagesDePrivation(c: Combatant, key: CharKey | undefined, cat: Catalogue): number {
  const echecs = (kind: ExposureKind) => effetsAgissants(c).filter((e) => e.effectId === EFFET_D_EXPOSITION[kind]).length;
  const parRegle = (regle: RegleDePrivation, touchees: boolean[]) => {
    const n = touchees.filter(Boolean).length;
    return n && penaliteDEchec(regle, cat) === 'desavantage' ? n : 0;
  };
  return parRegle('faim-et-soif', [touche('faim', c.hunger?.failures ?? 0, key, cat), touche('soif', c.thirst?.failures ?? 0, key, cat)])
    + parRegle('exposition', [touche('froid', echecs('froid'), key, cat), touche('chaleur', echecs('chaleur'), key, cat)]);
}

/** Les Blessures que l'Exposition de genre `kind` a coûtées à `c` et qui lui manquent encore. MSRC 10 l.115 */
export function blessuresDExposition(c: Pick<Combatant, 'blessuresDExposition' | 'wounds'>, kind: ExposureKind): number {
  return Math.max(0, Math.min(c.blessuresDExposition?.[kind] ?? 0, c.wounds.max - c.wounds.current));
}

/** Relève sur `c` les `n` Blessures dues à l'Exposition de genre `kind`. Mute `c`. MSRC 10 l.115 */
export function releverBlessuresDExposition(c: Combatant, kind: ExposureKind, n: number): void {
  c.blessuresDExposition = { ...c.blessuresDExposition, [kind]: n };
}

/** Ramène le relevé d'Exposition de `c`, soigné, aux Blessures qui lui manquent encore : une perte ultérieure d'une autre
 *  cause ne s'y ajoute pas. Mute `c`. MSRC 10 l.115 */
export function bornerLeReleveDExposition(c: Combatant): void {
  for (const kind of Object.keys(c.blessuresDExposition ?? {}) as ExposureKind[]) releverBlessuresDExposition(c, kind, blessuresDExposition(c, kind));
}

/** LDB 18 l.328-340 ; CRB 037 l.57-67 */
export function degatsDePrivation(be: number, jet: number): number {
  return Math.max(1, jet - be);
}

/** Le dé que demande le `failures`-ième échec de Faim ou de Soif, `null` sans dé. LDB 18 l.338, l.340 ; CRB 037 l.65-67 */
export const deDePrivation = (failures: number): DiceSpec | null => (failures > 1 ? { n: 1, sides: 10 } : null);

/** Le dé que demande la `failures`-ième défaillance d'Exposition, `null` sans dé. LDB 18 l.328, l.332 ; CRB 037 l.57-59 */
export const deDExposition = (failures: number): DiceSpec | null => (failures > 2 ? { n: 1, sides: 10 } : null);
