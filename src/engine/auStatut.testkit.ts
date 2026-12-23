import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Status } from './money';
import { actorStatus, statutTenu } from './social';
import type { Combatant } from './types';

export const testeur = (career?: string, careerLevel = 1): Combatant => combattantDeTest({ id: 't', label: 't', kind: 'heros', characteristics: { sociabilite: 40 } as never, conditions: [], talents: [], skills: [], ...(career ? { career, careerLevel } : {}) });

/** Un héros d'une carrière de `cat` à l'Échelon du Statut demandé, porté à son Standing. */
export function auStatut({ tier, standing }: Status, cat: Catalogue): Combatant {
  for (const { id } of collectionDuCatalogue('careers', cat)) for (const i of levelsForCareer(id, cat).keys()) {
    const tenu = statutTenu({ career: id, careerLevel: i + 1 }, cat);
    if (tenu.tier !== tier || tenu.standing > standing) continue;
    const c = { ...testeur(id, i + 1), activeEffects: [{ label: 'banc', bonus: 0, duration: { scale: 'permanent' as const }, statusMod: standing - tenu.standing }] };
    if (actorStatus(c, cat).standing !== standing) continue;
    return c;
  }
  throw new Error(`aucune carrière à ${tier} ${standing}`);
}
