import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from './types';
import { maxBy } from './pick';
import { isOutOfAction } from './poseDesEtats';
import { sourcesDAvantage } from './porteeDUnTest';
import { memoParIdentite } from '../lib/memoParIdentite';
import { surFichesFigees } from './fichesFigees';
import { soldeDuTest } from './reverseToken';
import { getTestPolicy } from './testPolicy';
import { avecSource, cibleDuTest } from './tests';
import { probabiliteDeReussite } from './probabilitesDeTest';
import {
  aidantsEligibles,
  assistantsDe,
  assiste,
  employesQuiAssistent,
  peutTenter,
  soutienDe,
  testValue,
  type CandidatDuGroupe,
  type OptionsDuGroupe,
  type VoieDuTest,
} from './skills';

/** Ce que l'Avantage ou le Désavantage net de `c` au Test de la voie `voie`, de valeur `valeur` ajoute à ses chances, en points de
 *  pourcentage ; 0 à l'équilibre. CRB 024 l.50-54 ; CRB 021 l.5 */
function gainDuSolde(c: Combatant, { test, sources: deLaVoie }: VoieDuTest, valeur: number, { contexte, menace, whenHolds, sources }: OptionsDuGroupe, cat: Catalogue): number {
  const policy = getTestPolicy(cat);
  const nue = cibleDuTest(valeur, undefined, 0, policy);
  const siennes = test.skill || test.characteristic ? sourcesDAvantage(c, { ...test, contexte, menace }, whenHolds ?? (() => false), cat) : [];
  const cible = [...siennes, ...(sources?.(c) ?? []), ...(deLaVoie ?? [])].reduce(avecSource, nue);
  const { net } = soldeDuTest(c, { ...test, contexte }, cible, cat);
  return net === 0 ? 0 : 100 * (probabiliteDeReussite(cible, policy, cat, { solde: net, dr: 0 }) - probabiliteDeReussite(nue, policy, cat, { solde: 0, dr: 0 }));
}

const sontDesVoies = <V extends VoieDuTest>(v: SujetDuJet | readonly V[]): v is readonly V[] => Array.isArray(v);

/** Le Test de groupe : chaque membre qui peut tenter l'une des `voies` (un Test, ou des Tests au choix, les mêmes pour
 *  tous ou celles de chaque membre), sur celle où sa chance, Avantage compris (`gainDuSolde`), est la plus forte, ses aidants éligibles et leur valeur seule
 *  sur leur propre voie de même rang, soutenu par ceux dont la valeur ne dépasse pas la sienne, et le proposé, la plus
 *  forte chance (premier maximum). `null` : personne ne peut tenter. LDB 12 l.187-200 ; CRB 024 l.144-146 */
export function candidatsDuGroupe<V extends VoieDuTest = VoieDuTest>(
  membres: readonly Combatant[],
  voies: SujetDuJet | readonly V[] | ((actor: Combatant) => SujetDuJet | readonly V[]),
  opts: OptionsDuGroupe = {},
  cat: Catalogue = catalogueDuProcessus(),
): { propose: CandidatDuGroupe<V>; candidats: CandidatDuGroupe<V>[] } | null {
  const listeDe = memoParIdentite((actor: Combatant): readonly V[] => {
    const v = typeof voies === 'function' ? voies(actor) : voies;
    return sontDesVoies(v) ? v : [{ test: v } as V];
  });
  const valeursDe = memoParIdentite((c: Combatant) => memoParIdentite(({ test, valeur }: V): number => (c === opts.impose ? valeur : undefined) ?? testValue(c, { ...test, contexte: opts.contexte, menace: opts.menace }, opts.sense, cat) + (opts.extraMod?.(c) ?? 0)));
  const valeurSeule = (c: Combatant, v: V): number => valeursDe(c)(v);
  const chance = (c: Combatant, v: V): number => {
    const valeur = valeurSeule(c, v) + (v.surLaCible ?? []).reduce((n, l) => n + l.value, 0);
    return valeur + gainDuSolde(c, v, valeur, opts, cat);
  };
  const candidats = surFichesFigees(membres, () => (opts.impose ? [opts.impose] : membres).flatMap((actor): CandidatDuGroupe<V>[] => {
    const liste = listeDe(actor);
    const voie = maxBy(liste.filter((v) => actor === opts.impose || (opts.tenter ? !isOutOfAction(actor, cat) && opts.tenter(actor) : peutTenter(actor, { ...v.test, contexte: opts.contexte }, cat))), (v) => chance(actor, v))?.item;
    if (!voie) return [];
    const rang = liste.indexOf(voie);
    const valeur = valeurSeule(actor, voie);
    const eligible = opts.eligible;
    const { test } = voie;
    // ADE3 71 l.11 ; ADE3 11 l.21
    const horsDesMembres = opts.soutiens || eligible ? employesQuiAssistent(actor, test) : assistantsDe(actor, test).filter((id) => !membres.some((c) => c.id === id));
    const eligibles = opts.sansSoutien ? [] : [
      ...(opts.dresses ?? []).map((id) => ({ id, valeur: 0 })),
      ...aidantsEligibles(opts.soutiens?.(actor, test) ?? membres, actor, test, eligible && ((c) => eligible(c, actor, test)), cat)
        .map((c) => ({ id: c.id, valeur: assiste(actor, c, test) ? valeur : valeurSeule(c, listeDe(c)[rang]) })),
      ...horsDesMembres.map((id) => ({ id, valeur })),
    ];
    // LDB 12 l.189
    const support = opts.sansSoutien ? undefined : soutienDe(actor, voie.test, eligibles.filter((a) => a.valeur <= valeur).map((a) => a.id).slice(0, opts.aidantsMax), cat);
    return [{ actor, voie, valeur, chance: chance(actor, voie), eligibles, soutenue: valeur + (support?.bonus ?? 0), support }];
  }));
  const propose = maxBy(candidats, (c) => c.chance)?.item;
  return propose ? { propose, candidats } : null;
}
