/** Qui entend une voix que le bruit d'un combat couvre. VDM 43 l.23 */
import { effectiveTarget } from '../libellesDeJet';
import type { Combatant } from '../../engine/types';
import type { Get } from '../flowTypes';
import { opsDuPorteur } from '../../engine/trauma';
import { testValue } from '../../engine/skills';
import { cibleDe } from '../../engine/tests';
import { entreeDeSansObjet } from '../../engine/journal';
import { nomDe } from '../../engine/nom';
import { jetEnSecret } from '../testSansFenetre';

/** Ceux d'`auditeurs` qui entendent `orateur` : tous, ou, dans une rencontre, ceux dont réussit le Test que demande sa voix
 *  (`porteeDeVoix.dansLeBruit`), tiré une fois à l'insu de tous ; le journal dit les autres. VDM 43 l.23 */
export function ceuxQuiEntendent(get: Get, orateur: Combatant, auditeurs: readonly Combatant[]): Combatant[] {
  const { battle, catalogue: cat } = get();
  const tests = opsDuPorteur(orateur, 'porteeDeVoix', cat).flatMap((o) => o.dansLeBruit ?? []);
  if (!battle || battle.over || !tests.length) return [...auditeurs];
  return auditeurs.filter((c) => {
    const entend = tests.every(({ skill, sense, difficulty }) =>
      jetEnSecret({ porteur: c.id, teste: { skill } }, cibleDe(effectiveTarget(c, { skill }, difficulty, testValue(c, { skill }, sense, cat), cat)), cat).success);
    if (!entend) get().ecrireAuJournal(entreeDeSansObjet(nomDe(c), { motif: 'voixCouverte', orateur: nomDe(orateur) }));
    return entend;
  });
}
