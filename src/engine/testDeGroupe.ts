import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from './types';
import { maxBy } from './pick';
import { aidantsEligibles, peutTenter, soutienDe, testValue, type CandidatDuGroupe, type OptionsDuGroupe, type VoieDuTest } from './skills';

const sontDesVoies = <V extends VoieDuTest>(v: SujetDuJet | readonly V[]): v is readonly V[] => Array.isArray(v);

/** Le Test de groupe : chaque membre qui peut tenter l'une des `voies` (un Test, ou des Tests au choix), sur celle où sa
 *  chance est la plus forte, ses aidants éligibles et leur valeur seule sur sa voie, soutenu par ceux dont la valeur ne
 *  dépasse pas la sienne, et le proposé, la plus forte chance (premier maximum). `null` : personne ne peut tenter.
 *  LDB 12 l.187-200 ; CRB 024 l.144-146 */
export function candidatsDuGroupe<V extends VoieDuTest = VoieDuTest>(
  membres: readonly Combatant[],
  voies: SujetDuJet | readonly V[],
  opts: OptionsDuGroupe = {},
  cat: Catalogue = catalogueDuProcessus(),
): { propose: CandidatDuGroupe<V>; candidats: CandidatDuGroupe<V>[] } | null {
  const liste: readonly V[] = sontDesVoies(voies) ? voies : [{ test: voies } as V];
  const valeurSeule = (c: Combatant, test: SujetDuJet): number => testValue(c, test, opts.sense, cat) + (opts.extraMod?.(c) ?? 0);
  const chance = (c: Combatant, v: V): number => valeurSeule(c, v.test) + (v.surLaCible ?? []).reduce((n, l) => n + l.value, 0);
  const candidats = (opts.impose ? [opts.impose] : membres).flatMap((actor): CandidatDuGroupe<V>[] => {
    const voie = maxBy(liste.filter((v) => actor === opts.impose || peutTenter(actor, v.test, cat)), (v) => chance(actor, v))?.item;
    if (!voie) return [];
    const valeur = valeurSeule(actor, voie.test);
    const eligible = opts.eligible;
    const eligibles = opts.sansSoutien ? [] : aidantsEligibles(opts.soutiens?.(actor) ?? membres, actor, voie.test, eligible && ((c) => eligible(c, actor)), cat)
      .map((c) => ({ id: c.id, valeur: valeurSeule(c, voie.test) }));
    // LDB 12 l.189
    const support = opts.sansSoutien ? undefined : soutienDe(actor, voie.test, eligibles.filter((a) => a.valeur <= valeur).map((a) => a.id), cat);
    return [{ actor, voie, valeur, chance: chance(actor, voie), eligibles, soutenue: valeur + (support?.bonus ?? 0), support }];
  });
  const propose = maxBy(candidats, (c) => c.chance)?.item;
  return propose ? { propose, candidats } : null;
}
