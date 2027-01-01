/**
 * LA NOYADE HORS COMBAT : un héros qu'une étreinte (un État que l'op `noyade` nomme) tient sous l'eau lutte Round après Round, chacun un
 * Test opposé contre elle ; inconscient, un compagnon plonge à sa place ; libre, il reprend son souffle.
 * LDB 16 l.66 ; LDB 18 l.342-344 ; SYL 09 l.143
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { causeDeLaMortLente, hasCondition, inDeathCondition } from '../engine/conditions';
import { isOutOfAction, retirerLEtat } from '../engine/poseDesEtats';
import { effectiveChar } from '../engine/characteristics';
import type { Applique } from '../engine/faits';
import { fateSaveOrDie } from '../engine/fortune';
import { applyOps } from '../engine/ops';
import { peutTenter } from '../engine/skills';
import { estJete } from '../engine/tests';
import { reprendreSonSouffle, suffocationTick } from '../engine/suffocation';
import type { Combatant, EffectSource } from '../engine/types';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { pushStep } from './cascade';
import { etapeDeRecuperation, issueDeLaRecuperation } from './combat/recover';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { idDansLaSequence } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['lutteContreLaNoyade'] as const;

/** La source des effets de l'étreinte : l'État `etat`. */
const sourceDe = (etat: string): EffectSource => ({ kind: 'etat', id: etat });
const FORCE = { characteristic: 'force' } as const;

/** Qui se débat contre ce qui tient `noye` : lui, sinon le plus fort de ses compagnons en état de plonger. SYL 09 l.143 */
function lutteur(get: Get, noye: Combatant, cat: Catalogue): Combatant | undefined {
  const apte = (c: Combatant) => !isOutOfAction(c, cat) && peutTenter(c, FORCE, cat);
  if (apte(noye)) return noye;
  return get().party.filter((c) => c.id !== noye.id && apte(c)).sort((a, b) => effectiveChar(b, 'force', cat) - effectiveChar(a, 'force', cat))[0];
}

/** Ce qui suit `applique` pour `noye`, que tient l'État `etat` : libre, il reprend son souffle ; sinon l'étape `id` du Round, précédée de ceux que
 *  personne ne lutte. Le Destin qui le sauve de la mort le libère. LDB 18 l.344 ; LDB 17 l.29-37 */
function roundSuivant(get: Get, noye: Combatant, etat: string, applique: Applique, id: string): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const cat = get().catalogue;
  while (!noye.dead && hasCondition(noye, etat, cat)) {
    const acteur = lutteur(get, noye, cat);
    const etape = acteur && etapeDeRecuperation(get, noye, etat, {
      id, kind: GENRES_D_ETAPE[0], icon: 'nautique/natation',
      label: t('step.noyade', { nom: nomDe(noye) }), meta: { choiceTargetId: noye.id },
    }, { acteur });
    if (etape) return { applique, insert: [etape] };
    finirLeRound(noye, etat, applique, cat);
  }
  reprendreSonSouffle(noye, sourceDe(etat));
  return { applique };
}

/** La fin d'un Round sous l'eau : une Blessure, l'Inconscience, puis la mort au bout du décompte. LDB 18 l.344 */
function finirLeRound(noye: Combatant, etat: string, applique: Applique, cat: Catalogue): void {
  applique.push(...suffocationTick(noye, cat));
  if (inDeathCondition(noye, cat) && fateSaveOrDie(noye, causeDeLaMortLente(noye), null, false, applique, cat)) {
    applique.push(...retirerLEtat(noye, etat, 'tous', cat, { entite: sourceDe(etat) }));
  }
}

/** Les héros `heros`, que l'État `etat` tient sous l'eau, suffoquent et se débattent. LDB 18 l.344 ; SYL 09 l.143 */
export function seNoyer(get: Get, set: Set, heros: readonly string[], etat: string): Applique {
  const { catalogue, forgerUnId } = get();
  const applique: Applique = [];
  for (const noye of heros.flatMap((id) => porteurParId(get(), id) ?? []).filter((c) => !c.dead)) {
    applique.push(...applyOps(noye, [{ op: 'suffocate' }], { idNeuf: forgerUnId, caster: noye, auteurId: null, catalogue, source: sourceDe(etat) }));
    const { insert = [] } = roundSuivant(get, noye, etat, applique, idDansLaSequence(get, `noyade-${noye.id}`));
    for (const etape of insert) pushStep(set, etape, purposeDeLaCascadeEnCours);
  }
  set(touchActors(get()));
  return applique;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    lutteContreLaNoyade: (get, set, step) => {
      const { result } = step;
      const etat = garanti(step.meta?.etat, step.id, 'État de l’étape');
      const noye = porteurParId(get(), garanti(step.meta?.choiceTargetId, step.id, 'noyé'));
      if (!estJete(result) || !noye) return;
      const applique = issueDeLaRecuperation(get, set, noye, { ...step, result });
      if (hasCondition(noye, etat, get().catalogue)) finirLeRound(noye, etat, applique, get().catalogue);
      const suite = roundSuivant(get, noye, etat, applique, `${step.id}-suivant`);
      set(touchActors(get()));
      return suite;
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
