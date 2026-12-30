/** Réparer une Structure : le geste qu'elle offre à qui se tient à son contact et sait le Métier de sa matière. AA 10 l.131-134 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { libelleDeLaCible } from '../data/schemas/catalogue/libelles';
import { EMPTY_FLOW } from './flowCore';
import type { GesteOffertPorte } from './gesteOffert';
import type { CodexTarget } from './ruleRefs';
import { peutTenter } from './skills';
import { isStructure } from './structures';
import { memeSource } from './suspension';
import { effectRef, type Combatant } from './types';

const REGLE: CodexTarget = { category: 'regles', id: 'reparer-une-structure' };

/** Les travaux que la règle prescrit, et le Test du Métier de `structure` à la Difficulté du moment : `enCombat` ou au calme ; `undefined` : rien à
 *  réparer, ou rien pour le faire. AA 10 l.132-134 */
export function travauxSur(structure: Combatant, enCombat: boolean, cat: Catalogue) {
  const travaux = entreeDe('regles', REGLE.id, cat)?.travauxSurStructure;
  const metier = isStructure(structure) && structure.wounds.current < structure.wounds.max && entreeDe('structures', structure.creatureId, cat)?.metier;
  return travaux && metier ? { ...travaux, test: { skill: metier, difficulty: (enCombat ? travaux.auCombat : travaux.auCalme).difficulty } } : undefined;
}

/** Le geste de réparer `structure` qu'elle offre à `c` : dans le feu du combat, un Test étendu dont elle garde le total ; au calme, un Test.
 *  AA 10 l.132-134 */
export function gesteDeReparation(structure: Combatant, c: Combatant, enCombat: boolean, cat: Catalogue): GesteOffertPorte[] {
  const travaux = travauxSur(structure, enCombat, cat);
  if (!travaux || !peutTenter(c, travaux.test, cat)) return [];
  const { auCombat: { dr, blessures } } = travaux;
  const enCours = structure.activeEffects?.find((e) => e.gesteOffert && memeSource(effectRef(e), REGLE));
  return [{ id: `${REGLE.category}/${REGLE.id}/${structure.id}`, ref: REGLE, coque: structure, effet: {
    label: libelleDeLaCible(REGLE, cat), bonus: 0, duration: { scale: 'permanent' }, source: { kind: 'regle', id: REGLE.id }, ...enCours,
    gesteOffert: enCours?.gesteOffert ?? {
      flow: { kind: 'test', test: { ...travaux.test, jeteur: 'auteur' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW },
      ...(enCombat ? { cumul: { cible: dr, total: 0, atteint: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: blessures, ouvrage: true }] } } } } : {}),
    },
  } }];
}
