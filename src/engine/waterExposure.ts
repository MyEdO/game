import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { Combatant } from './types';
import type { WaterExposureMode, WaterExposureModifier } from '../data';

/** MSRC 16 l.13/25/37/49-63 */
export function waterExposureDe(cat: Catalogue) {
  return garanti(cat['water-exposure.json'], 'water-exposure.json', 'exposition hydrique');
}

/** MSRC 16 l.63 */
export function isWounded(c: Combatant): boolean {
  return c.wounds.current < c.wounds.max;
}

function autoTimes(c: Combatant, m: WaterExposureModifier): number {
  const a = m.auto;
  if (!a) return 0;
  switch (a.kind) {
    case 'woundsRemaining': return c.wounds.current <= a.value ? 1 : 0;
    case 'woundsLost': {
      const lost = Math.max(0, c.wounds.max - c.wounds.current);
      if (a.op === '>=') return lost >= a.value ? 1 : 0;
      return lost >= a.min && lost <= a.max ? 1 : 0;
    }
    case 'perCondition': return c.conditions.find((x) => x.id === a.condition)?.value ?? 0;
    case 'hasCondition': return c.conditions.some((x) => x.id === a.condition) ? 1 : 0;
  }
}

/** MSRC 16 l.13/37 */
export function autoExposureMods(c: Combatant, mode: WaterExposureMode, cat: Catalogue): { label: string; mod: number }[] {
  const out: { label: string; mod: number }[] = [];
  for (const m of waterExposureDe(cat).modifiers) {
    if (!m.auto || !m.appliesTo.includes(mode)) continue;
    const times = autoTimes(c, m);
    if (times > 0) out.push({ label: times > 1 ? `${m.label} ×${times}` : m.label, mod: m.mod * times });
  }
  return out;
}

/** MSRC 16 l.25 */
export function sourceExposureMod(sourceId: string | undefined, cat: Catalogue): { label: string; mod: number } | null {
  const m = waterExposureDe(cat).modifiers.find((x) => x.table === 'source-d-eau' && x.id === sourceId);
  return m ? { label: m.label, mod: m.mod } : null;
}

/** La maladie `maladie` tirée par `c` se retire-t-elle ? MSRC 16 l.63 */
export const seRetire = (c: Combatant, maladie: string, cat: Catalogue): boolean =>
  !isWounded(c) && !!waterExposureDe(cat).diseases.entries.find((e) => e.disease === maladie)?.rerollUnlessWounded;
