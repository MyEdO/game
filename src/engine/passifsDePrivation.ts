import type { EffetDurableId } from '../data/schemas/grammaire/valeurs/enums';
import type { CharKey, Combatant } from './types';
import type { DiceSpec } from './dice';
import type { ExposureKind } from './exposure';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { effetsAgissants } from './suspension';

/** LDB 18 l.328, l.332, l.338, l.340 ; CRB 037 l.57-67 */
export const PREMIER_ECHEC: Record<ExposureKind | 'faim' | 'soif', CharKey[]> = {
  froid: ['capacite-de-tir', 'agilite', 'dexterite'],
  chaleur: ['intelligence', 'force-mentale'],
  faim: ['force', 'endurance'],
  soif: ['intelligence', 'force-mentale', 'sociabilite'],
};

/** L'id de l'effet que pose chaque volet d'Exposition. */
export const EFFET_D_EXPOSITION: Record<ExposureKind, EffetDurableId> = { froid: 'exposition-froid', chaleur: 'exposition-chaleur' };

/** Ce qu'inflige un Test échoué de la privation que règle `regle`. LDB 18 l.327-340 ; CRB 037 l.57-67 */
export function penaliteDEchec(regle: 'exposition' | 'faim-et-soif', cat: Catalogue): 'caracteristiques' | 'desavantage' {
  return garanti(entreeDe('regles', regle, cat)?.penaliteDEchec, regle, 'pénalité d’échec');
}

/** CRB 037 l.57-67 */
export function chuteSansCritique(regle: 'exposition' | 'faim-et-soif', cat: Catalogue): boolean {
  return garanti(entreeDe('regles', regle, cat)?.chuteSansCritique, regle, 'chute sans Coup critique');
}

function touche(cause: keyof typeof PREMIER_ECHEC, echecs: number, key?: CharKey): boolean {
  return echecs >= 2 || (echecs === 1 && !!key && PREMIER_ECHEC[cause].includes(key));
}

/** LDB 18 l.340 */
export function hungerCharPenalties(c: Combatant, key: CharKey): number[] {
  return touche('faim', c.hunger?.failures ?? 0, key) ? [-10] : [];
}

/** LDB 18 l.338 */
export function thirstCharPenalties(c: Combatant, key: CharKey): number[] {
  return touche('soif', c.thirst?.failures ?? 0, key) ? [-10] : [];
}

/** Un Désavantage par cause dont la règle le dit, le second échec étendant sa portée. CRB 037 l.57-67 */
export function desavantagesDePrivation(c: Combatant, key: CharKey | undefined, cat: Catalogue): number {
  const echecs = (kind: ExposureKind) => effetsAgissants(c).filter((e) => e.effectId === EFFET_D_EXPOSITION[kind]).length;
  const parRegle = (regle: 'exposition' | 'faim-et-soif', touchees: boolean[]) => {
    const n = touchees.filter(Boolean).length;
    return n && penaliteDEchec(regle, cat) === 'desavantage' ? n : 0;
  };
  return parRegle('faim-et-soif', [touche('faim', c.hunger?.failures ?? 0, key), touche('soif', c.thirst?.failures ?? 0, key)])
    + parRegle('exposition', [touche('froid', echecs('froid'), key), touche('chaleur', echecs('chaleur'), key)]);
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
