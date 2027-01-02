/**
 * LA NOYADE : un héros qu'une étreinte (un État que l'op `noyade` nomme) tient sous l'eau hors combat, ou un personnage qui y est tombé,
 * lutte Round après Round, chacun un Test opposé contre elle, ou celui qui le tire de l'eau ; inconscient, un compagnon plonge à sa place ;
 * libre, il reprend son souffle, et qui est tombé du bord pendant un combat en est sorti. LDB 16 l.66 ; LDB 18 l.342-344 ; SYL 09 l.143 ; MSRC 39 l.57
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { causeDeLaMortLente, hasCondition, inDeathCondition, sortirDeLaRencontre } from '../engine/conditions';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Applique } from '../engine/faits';
import { fateSaveOrDie } from '../engine/fortune';
import { applyOps } from '../engine/ops';
import { campOf } from '../engine/relations';
import { peutTenter, testValue, type TestDesigne } from '../engine/skills';
import { isInanimate } from '../engine/structures';
import { estJete } from '../engine/tests';
import { reprendreSonSouffle, suffocationTick } from '../engine/suffocation';
import { memeSource } from '../engine/suspension';
import { DIFFICULTE_PAR_DEFAUT, effectRef, type Combatant, type Difficulty, type EffectSource } from '../engine/types';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { pushStep } from './cascade';
import { etapeDeRecuperation, issueDeLaRecuperation } from './combat/recover';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { idDansLaSequence, monoStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { isOutOfAction, retirerLEtat } from '../engine/poseDesEtats';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['lutteContreLaNoyade'] as const;

/** La source des effets de l'étreinte : l'État `etat`. */
const sourceDe = (etat: string): EffectSource => ({ kind: 'etat', id: etat });
const FORCE = { characteristic: 'force' } as const;

/** Ce qui garde un noyé sous l'eau : l'étreinte de l'État `source`, ou l'eau de la voie `source`, dont le tire `test`. */
interface Peril { source: EffectSource; test?: TestDesigne & { difficulty?: Difficulty } }

/** Qui joue `test` pour `noye` : lui, qui le subit même sans la Compétence, sinon le plus fort à ce Test de ses compagnons qui peuvent plonger.
 *  SYL 09 l.143 ; LDB 09 l.30 */
function lutteur(get: Get, noye: Combatant, test: TestDesigne, cat: Catalogue): Combatant | undefined {
  const apte = (c: Combatant, sujet: TestDesigne) => !isOutOfAction(c, cat) && peutTenter(c, sujet, cat);
  if (apte(noye, FORCE)) return noye;
  const valeur = (c: Combatant) => testValue(c, test, undefined, cat);
  const { battle, party } = get();
  const compagnons = battle ? battle.combatants.filter((c) => campOf(c) === campOf(noye) && !isInanimate(c)) : party;
  return compagnons.filter((c) => c.id !== noye.id && apte(c, test)).sort((a, b) => valeur(b) - valeur(a))[0];
}

/** `noye` est-il encore sous l'eau ? */
const sousLEau = (noye: Combatant, { source, test }: Peril, cat: Catalogue): boolean =>
  (test ? !!noye.activeEffects?.some((e) => e.suffocates && memeSource(effectRef(e), effectRef({ source }))) : hasCondition(noye, source.id, cat));

/** L'étape `id` du Round où `noye` lutte contre `peril` ; `undefined`, personne ne peut lutter. LDB 16 l.66 ; MSRC 39 l.57 */
function etapeDuRound(get: Get, noye: Combatant, { source, test }: Peril, id: string): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const acteur = lutteur(get, noye, test ?? FORCE, cat);
  if (!acteur) return undefined;
  const commun = { id, kind: GENRES_D_ETAPE[0], icon: 'nautique/natation', label: t('step.noyade', { nom: nomDe(noye) }) } as const;
  if (!test) return etapeDeRecuperation(get, noye, source.id, { ...commun, meta: { choiceTargetId: noye.id } }, { acteur }) ?? undefined;
  const { difficulty = DIFFICULTE_PAR_DEFAUT, ...sujet } = test;
  return monoStep({
    ...commun, difficulty, actor: acteur, ligne: { test: sujet }, stake: derivedStake(source, cat), meta: { choiceTargetId: noye.id, source },
  }, cat);
}

/** Ce qui suit `applique` pour `noye`, que garde `peril` : libre, il reprend son souffle ; sinon l'étape `id` du Round, précédée de ceux que
 *  personne ne lutte. Le Destin qui le sauve de la mort le libère. LDB 18 l.344 ; LDB 17 l.29-37 */
function roundSuivant(get: Get, noye: Combatant, peril: Peril, applique: Applique, id: string): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const cat = get().catalogue;
  while (!noye.dead && sousLEau(noye, peril, cat)) {
    const etape = etapeDuRound(get, noye, peril, id);
    if (etape) return { applique, insert: [etape] };
    finirLeRound(get, noye, peril, applique);
  }
  reprendreSonSouffle(noye, peril.source);
  if (get().battle && peril.test && !noye.dead && !noye.mortEnSuspens && !noye.outOfRencontre) sortirDeLaRencontre(noye, 'parDessusBord', null, applique, cat);
  return { applique };
}

/** La fin d'un Round sous l'eau : une Blessure, l'Inconscience, puis la mort au bout du décompte. LDB 18 l.344 */
function finirLeRound(get: Get, noye: Combatant, { source, test }: Peril, applique: Applique): void {
  const { battle, catalogue: cat } = get();
  applique.push(...suffocationTick(noye, cat));
  if (inDeathCondition(noye, cat) && fateSaveOrDie(noye, causeDeLaMortLente(noye), null, !!battle, applique, cat)) {
    if (test) reprendreSonSouffle(noye, source);
    else applique.push(...retirerLEtat(noye, source.id, 'tous', cat, { entite: source }));
  }
}

/** `noye` passe sous l'eau, où `peril` le garde : ce qu'il subit, et l'étape `id` de son premier Round. LDB 18 l.344 */
export function passerSousLEau(get: Get, noye: Combatant, peril: Peril, id: string): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const { catalogue, forgerUnId } = get();
  const applique = applyOps(noye, [{ op: 'suffocate' }], { idNeuf: forgerUnId, caster: noye, auteurId: null, catalogue, source: peril.source });
  return roundSuivant(get, noye, peril, applique, id);
}

/** Les héros `heros`, que l'État `etat` tient sous l'eau, suffoquent et se débattent. LDB 18 l.344 ; SYL 09 l.143 */
export function seNoyer(get: Get, set: Set, heros: readonly string[], etat: string): Applique {
  const applique: Applique = [];
  for (const noye of heros.flatMap((id) => porteurParId(get(), id) ?? []).filter((c) => !c.dead)) {
    const { applique: subi, insert = [] } = passerSousLEau(get, noye, { source: sourceDe(etat) }, idDansLaSequence(get, `noyade-${noye.id}`));
    applique.push(...subi);
    for (const etape of insert) pushStep(set, etape, purposeDeLaCascadeEnCours);
  }
  set(touchActors(get()));
  return applique;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    lutteContreLaNoyade: (get, set, step) => {
      const { result, teste, difficulty } = step;
      const cat = get().catalogue;
      const noye = porteurParId(get(), garanti(step.meta?.choiceTargetId, step.id, 'noyé'));
      if (!estJete(result) || !noye) return;
      const { source } = step.meta ?? {};
      const peril: Peril = step.meta?.etat === undefined
        ? { source: garanti(source, step.id, 'eau du noyé'), test: { ...garanti(teste && !('puissance' in teste) ? teste : undefined, step.id, 'Test du noyé'), ...(difficulty ? { difficulty } : {}) } }
        : { source: sourceDe(String(step.meta.etat)) };
      const applique = peril.test ? [] : issueDeLaRecuperation(get, set, noye, { ...step, result });
      if (peril.test && result.success) reprendreSonSouffle(noye, peril.source);
      if (sousLEau(noye, peril, cat)) finirLeRound(get, noye, peril, applique);
      const suite = roundSuivant(get, noye, peril, applique, `${step.id}-suivant`);
      set(touchActors(get()));
      return suite;
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
