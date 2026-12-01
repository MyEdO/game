import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { Combatant } from './types';
import type { WaterExposureMode, WaterExposureModifier } from '../data';
import { deDeLaTableTiree, facesDuDe, findTableEntry } from './tables';
import { rollDice, type RNG } from './dice';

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

/** MSRC 16 l.49/53-63 */
export function drawWaterDisease(negativeSL: number, wounded: boolean, rng: RNG, cat: Catalogue): { roll: number; modified: number; disease: string; rerolled: number } {
  const exposure = waterExposureDe(cat);
  const mod = exposure.rollModPerNegativeSL * Math.max(0, negativeSL);
  const { entries } = exposure.diseases;
  const de = deDeLaTableTiree(exposure.diseases);
  let rerolled = 0;
  for (;;) {
    const roll = rollDice(de, rng);
    const modified = Math.min(facesDuDe(de), roll + mod);
    const entry = findTableEntry(entries, modified);
    if (!entry.rerollUnlessWounded || wounded) return { roll, modified, disease: entry.disease, rerolled };
    rerolled++;
    if (rerolled >= 20) {
      const fallback = entries.find((e) => !e.rerollUnlessWounded) ?? entry;
      return { roll, modified, disease: fallback.disease, rerolled };
    }
  }
}
