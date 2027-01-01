/** Les coups payés à la réserve d'Avantage du camp (`actions.json › coup`) : leur Test opposé et l'issue que leur donnée joue. AA 84 l.33-34 */
import type { Get, Set as SetFn } from '../flowTypes';
import type { ActionId } from '../../data';
import type { Combatant, EffectSource } from '../../engine/types';
import type { Applique } from '../../engine/faits';
import type { SujetContextualise } from '../../engine/skills';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CascadeStep } from '../pendings/cascade';
import type { PartDeTable } from '../tablesPosees';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { dataLabel } from '../../data/schemas/dataLabel';
import { estJete } from '../../engine/tests';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { direLElan } from '../../engine/elan';
import { engagesDe } from '../../engine/engagement';
import { nomDe } from '../../engine/nom';
import { campOf } from '../../engine/relations';
import { peutTenter } from '../../engine/skills';
import { garanti } from '../../lib/garanti';
import { EVT, bus } from '../bus';
import { entiteDAction } from '../combatLog';
import { touchActors } from '../combatOrParty';
import { faitsDuLieu } from '../faitsDuLieu';
import { designeGaranti } from '../ligneDeJet';
import { duelDeLEtape, inBattleId } from '../monde/combatants';
import { idDansLaSequence, monoStep, openChoice, ouvrirLEtape } from '../rollSeam';
import { participantsDuJet } from '../jetDeGroupe';
import { conditionsTenues } from '../soldeDuJet';
import { campSpend } from './advantagePool';
import { payerLesActions } from './etapes';
import { combatConditionCtx } from './flowEval';
import { issueDeLEtape, rollFrozenOpposedAttacker, sujetDeLOpposition, withDerivedStake  } from './jetDuTestDeclenche';
import { applyTriggeredTestBranch } from './triggeredTest';

type Action = EntreeDuDataset<'actions'>;

/** Le Test du coup de l'action `def`, ses deux branches et son prix. */
export function coupDe(def: Action) {
  const { test, reussite, echec } = garanti(def.coup, def.id, 'coup payé en Avantage');
  return {
    test, reussite, echec,
    cout: garanti(def.coutEnAvantage, def.id, 'coût en Avantage'),
    deLAuteur: sujetDeLOpposition(garanti(test.opposed, def.id, 'opposition du coup')),
    deLAdversaire: { skill: test.skill, characteristic: test.characteristic } satisfies SujetContextualise,
  };
}

const actionDe = (id: string, cat: Catalogue): Action => garanti(entreeDe('actions', id, cat), id, 'coup payé en Avantage');

/** Les adversaires que `mover` peut viser du coup `id` : au contact, et à même de tenter le Test qui s'y oppose. SOURCE UNIQUE du
 *  préalable `adversaire-au-contact`, des candidats de `tenterUnCoup` et de l'IA. AA 84 l.33-34. PUR. */
export function adversairesDuCoup(id: ActionId, mover: Combatant, combatants: readonly Combatant[], cat: Catalogue): Combatant[] {
  const { deLAuteur, deLAdversaire } = coupDe(actionDe(id, cat));
  return peutTenter(mover, deLAuteur, cat) ? engagesDe(mover, combatants, cat).filter((f) => campOf(f) !== campOf(mover) && peutTenter(f, deLAdversaire, cat)) : [];
}

/** L'étape du Test opposé du coup `def` de `mover` contre `foe`, dont le jet est figé à la construction. AA 84 l.33-34 */
function etapeDuCoup(get: Get, def: Action, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { test, deLAuteur, deLAdversaire } = coupDe(def);
  const { difficulty } = resoudreFlowTest(test, { cc: combatConditionCtx(foe, { caster: mover, catalogue: cat }, faitsDuLieu(get)), sujet: foe, adversaire: mover, catalogue: cat });
  const aT = rollFrozenOpposedAttacker(foe, deLAdversaire, difficulty, conditionsTenues(get()), cat);
  return monoStep({
    id: idDansLaSequence(get, 'coupDAvantage'), kind: 'coupDAvantage', label: dataLabel(def.label), actor: mover,
    ligne: { test: deLAuteur }, difficulty, stake: structuredClone(withDerivedStake(test, entiteDAction(def.id), cat).stake), // #2097
    meta: { source: entiteDAction(def.id), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: designeGaranti(deLAdversaire, def.id), difficulty, defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le coup `id` de `mover` parmi les adversaires `candidats` (`adversairesDuCoup`) : l'étape de son Test contre le seul,
 *  sinon celle du choix de l'adversaire, le premier par défaut. AA 84 l.33-34 */
export function ouvrirLeCoup(get: Get, set: SetFn, id: ActionId, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  const def = actionDe(id, get().catalogue);
  const titre = dataLabel(def.label);
  if (candidats.length > 1) return openChoice(get, set, {
    title: titre, purpose: 'test', id: idDansLaSequence(get, 'adversaireDuCoup'), kind: 'adversaireDuCoup', label: titre, actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction(id) }, annulable: {},
  });
  const step = etapeDuCoup(get, def, mover, premier);
  if (step) ouvrirLEtape(get, set, step, titre);
}

/** L'action que joue l'étape `step`. */
const actionDeLEtape = (step: CascadeStep, cat: Catalogue): Action => actionDe(garanti(step.meta?.source, step.id, 'action du coup').id, cat);

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['adversaireDuCoup', 'coupDAvantage'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    adversaireDuCoup: (get, _set, step, mover) => {
      const foe = mover && step.chosen !== undefined ? inBattleId(get().battle, step.chosen) : undefined;
      const test = mover && foe && etapeDuCoup(get, actionDeLEtape(step, get().catalogue), mover, foe);
      if (test) return { insert: [test] };
    },
    // Le prix payé à la réserve, puis l'Action ; l'égalité ne change rien, sinon la branche du vainqueur se joue. LDB 12 l.160 ; AA 84 l.33-34
    coupDAvantage: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const cat = get().catalogue;
      const { mover, foe } = duelDeLEtape(get(), step);
      const def = actionDeLEtape(step, cat);
      const { cout, reussite, echec } = coupDe(def);
      const source: EffectSource = { kind: 'action', id: def.id };
      const prix = campSpend(get, mover, cout);
      const applique: Applique = [
        ...direLElan(mover, prix, source),
        ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source),
      ];
      if (!step.result.statuQuo) applique.push(...applyTriggeredTestBranch(foe, issueDeLEtape(step, step.result, cat), { onSuccess: echec, onFail: reussite }, { get, set, opsCtx: { caster: mover, source } }));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
