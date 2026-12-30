import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Status } from './money';
import { actorStatus, statutTenu } from './social';
import type { Combatant } from './types';

/** Les Points de Standing que chaque effet actif de `c` lui donne ou lui ôte. */
export const pointsDesEffets = (c: Pick<Combatant, 'activeEffects'>): number[] =>
  (c.activeEffects ?? []).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'statusMod' && typeof o.amount === 'number' ? [o.amount] : [])));

export const testeur = (career?: string, careerLevel = 1): Combatant => combattantDeTest({ id: 't', label: 't', camp: 'groupe', characteristics: { sociabilite: 40 } as never, conditions: [], talents: [], skills: [], ...(career ? { career, careerLevel } : {}) });

/** Un héros d'une carrière de `cat` à l'Échelon du Statut demandé, porté à son Standing. */
export function auStatut({ tier, standing }: Status, cat: Catalogue): Combatant {
  for (const { id } of collectionDuCatalogue('careers', cat)) for (const i of levelsForCareer(id, cat).keys()) {
    const tenu = statutTenu({ career: id, careerLevel: i + 1 }, cat);
    if (tenu.tier !== tier || tenu.standing > standing) continue;
    const c = { ...testeur(id, i + 1), activeEffects: [{ label: 'banc', bonus: 0, duration: { scale: 'permanent' as const }, passive: [{ op: 'statusMod' as const, amount: standing - tenu.standing }] }] };
    if (actorStatus(c, cat).standing !== standing) continue;
    return c;
  }
  throw new Error(`aucune carrière à ${tier} ${standing}`);
}
