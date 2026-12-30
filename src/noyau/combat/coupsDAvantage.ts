/** Les coups payés à la réserve d'Avantage du camp : Battre et Coup tordu. AA 84 l.33-34 */
import type { Get, Set as SetFn } from '../flowTypes';
import type { BattleState } from '../etat';
import type { ActionId } from '../../data';
import type { Combatant, EffectSource } from '../../engine/types';
import type { Applique } from '../../engine/faits';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CascadeStep } from '../pendings/cascade';
import type { PartDeTable } from '../tablesPosees';
import type { TestDesigne } from '../../engine/skills';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { estJete } from '../../engine/tests';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { COND } from '../../engine/conditions';
import { entreeDeFait } from '../../engine/faits';
import { engagesDe } from '../../engine/engagement';
import { nomDe } from '../../engine/nom';
import { campOf } from '../../engine/relations';
import { peutTenter } from '../../engine/skills';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { EVT, bus } from '../bus';
import { entiteDAction } from '../combatLog';
import { touchActors } from '../combatOrParty';
import { inBattleId } from '../monde/combatants';
import { harmOfOps } from '../monde/aiSpellValue';
import { choiceStep, idDansLaSequence, monoStep, openChoice, ouvrirLEtape } from '../rollSeam';
import { participantsDuJet } from '../jetDeGroupe';
import { conditionsTenues } from '../soldeDuJet';
import { campGain, campSpend } from './advantagePool';
import { opsDeLAction } from './coup';
import { payerLesActions } from './etapes';
import { rollFrozenOpposedAttacker } from './triggeredTest';

/** La source des faits du coup `id`. */
const sourceDuCoup = (id: ActionId): EffectSource => ({ kind: 'action', id });

/** Ce que déclare chaque coup, par l'id de son action : la Caractéristique que les deux opposent, l'enjeu de son Test, et ce que
 *  la réussite de `mover` fait à `foe`. */
interface CoupDAvantage {
  test: TestDesigne;
  enjeu: 'battre-test' | 'coup-tordu-test';
  gagner: (get: Get, battle: BattleState, mover: Combatant, foe: Combatant) => { applique: Applique; insert?: BuiltCascadeStep[] };
}

/** Les coups payés à la réserve, par leur id d'action. AA 84 l.33-34 */
const COUPS: Readonly<Partial<Record<ActionId, CoupDAvantage>>> = {
  battre: {
    test: { characteristic: 'force' }, enjeu: 'battre-test',
    gagner: (get, battle, mover, foe) => {
      const perte = campSpend(get, foe, 1);
      return { applique: [
        ...opsDeLAction(get, battle, [foe], { op: 'condition', id: { id: COND.aTerre } }, mover, 'battre'),
        ...(perte ? [entreeDeFait(foe, perte, { entite: sourceDuCoup('battre') })] : []),
      ] };
    },
  },
  'coup-tordu': {
    test: { characteristic: 'agilite' }, enjeu: 'coup-tordu-test',
    gagner: (get, battle, mover, foe) => {
      const gain = campGain(get, mover, 1, 'testOpposeGagne');
      const choix = choixDeLEtat(get, battle, mover, foe);
      return { applique: gain ? [entreeDeFait(mover, gain, { entite: sourceDuCoup('coup-tordu') })] : [], ...(choix ? { insert: [choix] } : {}) };
    },
  },
};

/** Le coup de l'action `id`, garanti par le registre. */
const coupDe = (id: ActionId): CoupDAvantage => garanti(COUPS[id], id, 'coup payé en Avantage');

/** Ce que l'action `def` prend à la réserve d'Avantage. */
const coutDe = (def: EntreeDuDataset<'actions'>): number => garanti(def.coutEnAvantage, def.id, 'coût en Avantage');

/** Les adversaires que `mover` peut viser du coup `id` : au contact, et à même de tenter le Test qui s'y oppose. SOURCE UNIQUE du
 *  préalable `adversaire-au-contact`, des candidats de `tenterUnCoup` et de l'IA. AA 84 l.33-34. PUR. */
export function adversairesDuCoup(id: ActionId, mover: Combatant, combatants: readonly Combatant[], cat: Catalogue): Combatant[] {
  const { test } = coupDe(id);
  return peutTenter(mover, test, cat) ? engagesDe(mover, combatants, cat).filter((f) => campOf(f) !== campOf(mover) && peutTenter(f, test, cat)) : [];
}

/** Le Test qu'opposent les deux adversaires du coup `id`. AA 84 l.33-34 */
export const testDuCoup = (id: ActionId): TestDesigne => coupDe(id).test;

/** La clé des États que `mover` a infligés à `foe` par Coup tordu ce combat (`BattleState.coupsTordus`). */
const cleDesCoupsTordus = (mover: Combatant, foe: Combatant): string => `${mover.id}>${foe.id}`;

/** Les États que Coup tordu laisse à `mover` infliger à `foe` : l'un de leurs objets porté, et jamais deux fois au même. AA 84 l.34 (maison
 *  de l'action). PUR. */
export function etatsDuCoupTordu(battle: Pick<BattleState, 'coupsTordus'>, mover: Combatant, foe: Combatant, cat: Catalogue): string[] {
  const deja = battle.coupsTordus?.[cleDesCoupsTordus(mover, foe)] ?? [];
  return (entreeDe('actions', 'coup-tordu', cat)?.etatsAuChoix ?? [])
    .filter(({ etat, objets }) => !deja.includes(etat.id) && (!objets || !!mover.items?.some((i) => !i.destroyed && i.trappingId !== undefined && objets.some((o) => o === i.trappingId))))
    .map(({ etat }) => etat.id);
}

/** L'État `etats` qui coûte le plus à `foe`, et ce qu'il lui coûte ; `null` quand aucun ne lui coûte. */
export function meilleurEtat(mover: Combatant, foe: Combatant, etats: readonly string[], cat: Catalogue): { id: string; mal: number } | null {
  let meilleur: { id: string; mal: number } | null = null;
  for (const id of etats) {
    const mal = harmOfOps(mover, foe, [{ op: 'condition', id: { id } }], cat, undefined);
    if (mal > (meilleur?.mal ?? 0)) meilleur = { id, mal };
  }
  return meilleur;
}

const AUCUN_ETAT = 'aucun';

/** Le choix de l'État que le Coup tordu gagné inflige, celui qui coûte le plus à `foe` par défaut. AA 84 l.34 */
function choixDeLEtat(get: Get, battle: BattleState, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const etats = etatsDuCoupTordu(battle, mover, foe, cat);
  return etats.length ? choiceStep({
    id: idDansLaSequence(get, 'etatDuCoupTordu'), kind: 'etatDuCoupTordu', label: titreDuCoup('coup-tordu', cat), actorId: mover.id,
    options: [...etats.map((id) => ({ key: id, label: dataLabel(garanti(entreeDe('etats', id, cat), id, 'État du Coup tordu').label) })), { key: AUCUN_ETAT, label: t('step.coupTordu.aucun') }],
    defaultChoice: meilleurEtat(mover, foe, etats, cat)?.id ?? AUCUN_ETAT,
    stakeRule: { category: 'regles', id: 'depenses-d-avantage' },
    meta: { source: entiteDAction('coup-tordu'), adversaire: foe.id },
  }) : undefined;
}

/** Le titre des fenêtres du coup `id` : le libellé de son action. */
const titreDuCoup = (id: ActionId, cat: Catalogue) => dataLabel(garanti(entreeDe('actions', id, cat), id, 'coup payé en Avantage').label);

/** L'étape du Test opposé du coup `id` de `mover` contre `foe`, dont le jet est figé à la construction. AA 84 l.33-34 */
function etapeDuCoup(get: Get, id: ActionId, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { test, enjeu } = coupDe(id);
  const aT = rollFrozenOpposedAttacker(foe, test, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat);
  return monoStep({
    id: idDansLaSequence(get, 'coupDAvantage'), kind: 'coupDAvantage', label: titreDuCoup(id, cat), actor: mover,
    ligne: { test }, difficulty: DIFFICULTE_PAR_DEFAUT, stake: stakeRef('flux', enjeu, undefined, cat),
    meta: { source: entiteDAction(id), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test, difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le coup `id` de `mover` parmi les adversaires `candidats` (`adversairesDuCoup`) : l'étape de son Test contre le seul,
 *  sinon celle du choix de l'adversaire, le premier par défaut. AA 84 l.33-34 */
export function ouvrirLeCoup(get: Get, set: SetFn, id: ActionId, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  const titre = titreDuCoup(id, get().catalogue);
  if (candidats.length > 1) return openChoice(get, set, {
    title: titre, purpose: 'test', id: idDansLaSequence(get, 'adversaireDuCoup'), kind: 'adversaireDuCoup', label: titre, actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction(id) }, annulable: {},
  });
  const step = etapeDuCoup(get, id, mover, premier);
  if (step) ouvrirLEtape(get, set, step, titre);
}

/** L'action que joue l'étape `step`. */
const actionDeLEtape = (step: CascadeStep, cat: Catalogue): EntreeDuDataset<'actions'> => {
  const id = garanti(step.meta?.source, step.id, 'action du coup').id;
  return garanti(entreeDe('actions', id, cat), id, 'action du coup');
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['adversaireDuCoup', 'coupDAvantage', 'etatDuCoupTordu'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    adversaireDuCoup: (get, _set, step, mover) => {
      const foe = mover && step.chosen !== undefined ? inBattleId(get().battle, step.chosen) : undefined;
      const test = mover && foe && etapeDuCoup(get, actionDeLEtape(step, get().catalogue).id, mover, foe);
      if (test) return { insert: [test] };
    },
    // Le prix payé à la réserve, puis l'Action ; l'égalité ne change rien, l'adversaire qui l'emporte gagne l'Avantage. LDB 12 l.160 ; AA 84 l.33-34
    coupDAvantage: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du coup');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'auteur du coup');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du coup');
      const action = actionDeLEtape(step, get().catalogue);
      const prix = campSpend(get, mover, coutDe(action));
      const paye: Applique = [
        ...(prix ? [entreeDeFait(mover, prix, { entite: sourceDuCoup(action.id) })] : []),
        ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source),
      ];
      const { statuQuo, success } = step.result;
      if (statuQuo) return { applique: paye };
      const gainAdverse = success ? null : campGain(get, foe, 1, 'testOpposeGagne');
      const issue: ReturnType<CoupDAvantage['gagner']> = success ? coupDe(action.id).gagner(get, battle, mover, foe)
        : { applique: gainAdverse ? [entreeDeFait(foe, gainAdverse, { entite: sourceDuCoup(action.id) })] : [] };
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique: [...paye, ...issue.applique], ...(issue.insert ? { insert: issue.insert } : {}) };
    },
    // AA 84 l.34
    etatDuCoupTordu: (get, set, step, mover) => {
      const battle = garanti(get().battle, step.id, 'combat du Coup tordu');
      const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'adversaire du Coup tordu');
      const etat = garanti(step.chosen, step.id, 'État du Coup tordu');
      if (!mover || etat === AUCUN_ETAT) return { applique: [] };
      const cle = cleDesCoupsTordus(mover, foe);
      const applique = opsDeLAction(get, battle, [foe], { op: 'condition', id: { id: etat } }, mover, 'coup-tordu');
      set((s) => (s.battle ? { battle: { ...s.battle, coupsTordus: { ...s.battle.coupsTordus, [cle]: [...(s.battle.coupsTordus?.[cle] ?? []), etat] } } } : {}));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
