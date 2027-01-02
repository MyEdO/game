/** La relance que garde un porteur pour un genre de jet (op `relanceTenue`) : sans dépense, une par jet, son résultat tient.
 *  TT 11 l.96, l.100, l.104, l.294 */
import type { z } from 'zod';
import type { jetRelanceSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { relancer, type De, type Jeteur, type RelanceOfferte, type TestResult } from './tests';
import { passifsAvecLesTraits, passivePartLine } from './trauma';
import type { Combatant } from './types';

/** Un genre de jet qu'une op `relanceTenue` relance. */
export type JetRelance = z.output<typeof jetRelanceSchema>;

/** La relance que `c` garde pour un jet `jet` de la Compétence `competence` (id), et le nom de ce qui la donne ; `undefined` sans elle. */
export function relanceTenueDe(c: Combatant, jet: JetRelance, competence: string | undefined, cat: Catalogue): { offerte: RelanceOfferte; label: string } | undefined {
  for (const m of passifsAvecLesTraits(c, cat)) {
    const { op } = m;
    if (op.op !== 'relanceTenue' || !op.jets.includes(jet) || (op.skills && !op.skills.some((id) => id === competence)) || (op.enCharge && !c.chargedThisTurn)) continue;
    return { offerte: { tenue: true, ...(op.surReussiteSeulement ? { apres: 'reussite' } : {}) }, label: passivePartLine(m, 0, cat).label };
  }
  return undefined;
}

/** Le jet de `c` que `lire` lit au dé `de`, relancé d'office au dé de `relance` s'il échoue et que `c` garde cette relance ;
 *  sans `relance`, la fenêtre qui tient le jet l'offre. */
export function jeterDOffice(c: Combatant, jet: JetRelance, competence: string | undefined, cat: Catalogue, de: De, relance: Jeteur | undefined, lire: (de: De) => TestResult): TestResult {
  const premier = lire(de);
  const garde = premier.success || !relance ? undefined : relanceTenueDe(c, jet, competence, cat);
  return relance && garde && garde.offerte.apres !== 'reussite' ? relancer(() => lire(relance)) : premier;
}
