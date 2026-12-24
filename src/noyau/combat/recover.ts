/**
 * Test de RÉCUPÉRATION par ACTION d'un État et son application (LDB 16 l.66, l.84) — SOURCE UNIQUE lue de la
 * DONNÉE (`EtatData.recover`), lue par l'étape `liberation` (`seRemettre`, combatSlice), son applier
 * (combatFlow) et l'entrave d'un coureur (`poursuiteComplexe.ts`).
 */
import { nomDe } from '../../engine/nom';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type EffectSource } from '../../engine/types';
import type { TestDesigne } from '../../engine/skills';
import { auDRRequis, type JetDeTest } from '../../engine/tests';
import { designeGaranti } from '../ligneDeJet';
import { issuesSelonLaTaille } from '../../engine/combat';
import { isOutOfAction, recoveredStacks, sourceDeLEtat, stacks } from '../../engine/conditions';
import { appliquerLesOps, type GameOp } from '../../engine/ops';
import type { Applique } from '../../engine/faits';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { battleRng } from '../battleRng';
import { entiteDAction } from '../combatLog';
import { oppositionDeLEtape } from '../cascade';
import type { Get, Set } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import type { CascadeRoll, CascadeStep } from '../pendings';
import { monoStep } from '../rollSeam';
import { jetSansPorteur } from '../testSansFenetre';
import { conditionsTenues } from '../soldeDuJet';
import type { BuiltCascadeStep } from '../stepBrand';
import { crochetsDeBlessure } from './perteHorsCoup';
import { rollFrozenOpposedAttacker } from './triggeredTest';
import { garanti } from '../../lib/garanti';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { actionDuVerbe, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le Test de l'entrave : Force contre Force. LDB 16 l.66 */
const FORCE = { characteristic: 'force' } as const satisfies TestDesigne;

/** L'entrave d'un Test de récupération OPPOSÉ : son libellé, sa Difficulté et son jet. La source vivante jette sur sa
 *  propre fiche ; seule l'entrave FIGÉE, sans porteur, porte sa valeur et sa nue. LDB 16 l.66 ; LDB 12 l.160, l.166 */
export type RecoverOpposition = {
  /** Le combattant source de l'État (`sourceId`), ou, sans source au combat, l'État lui-même. */
  label: PlayerText;
  /** Difficulté du jet de l'entrave, lue sur l'État (`recover.opposedDifficulty`, `LDB 12 l.166`). */
  difficulty: Difficulty;
} & (
  | { jet: JetDeTest & { porteur: string; teste: typeof FORCE }; value?: never; base?: never }
  | {
    jet: JetDeTest & { porteur: null; teste: typeof FORCE };
    /** Force d'entrave opposée : `escapeStrength` FIGÉE. */
    value: number;
    /** Valeur NUE de l'entrave, pour le départage (`LDB 12 l.160`) : la valeur FIGÉE elle-même (`escapeStrength`
     *  n'a aucun porteur). */
    base: number;
  }
);

export interface RecoverResolution {
  /** Ce que teste l'acteur (#4848) : la Compétence ou la Caractéristique de `recover`. */
  teste: TestDesigne;
  difficulty: Difficulty;
  /** Test OPPOSÉ (Empêtré contre l'entrave) ; absente : Test simple (En flammes). */
  opposition?: RecoverOpposition;
  /** Seuil de DR d'un Test NON opposé, `escapeThreshold` FIGÉE sur l'entrée d'État ; exclut `opposition`. ZI 02 l.176 */
  requireSL?: number;
  /** Aggravation sur ÉCHEC, `entangleOnFail` FIGÉE sur l'entrée d'État. ZI 02 l.176 */
  entangleOnFail?: boolean;
  /** Dégâts de débattement, `struggleDamage` FIGÉE sur l'entrée d'État. ZI 02 l.178 */
  struggleDamage?: number;
}

/**
 * Résout les paramètres du Test de récupération d'un État pour `actor` — depuis `EtatData.recover`.
 * `opposedBy:'source'` (Empêtré) : `escapeThreshold` figé (ZI 02 l.176) en PRIORITÉ ; sinon `escapeStrength` figé (vaut même source absente, ex. FM du
 * lanceur d'un Enchevêtrement) → Test opposé ; sinon Force de la source VIVANTE → Test opposé ; sinon Test
 * simple. Renvoie `null` si l'État ne déclare pas de `recover` (non récupérable par Action).
 */
export function resolveRecoverTest(
  actor: Combatant,
  state: string,
  battle: { combatants: Combatant[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): RecoverResolution | null {
  const etat = entreeDe('etats', state, cat);
  if (!etat?.recover) return null;
  const rec = etat.recover;
  let opposition: RecoverOpposition | undefined, requireSL: number | undefined;
  let entangleOnFail: boolean | undefined, struggleDamage: number | undefined;
  if (rec.opposedBy === 'source') {
    const cond = actor.conditions.find((c) => c.id === state);
    const source = cond?.sourceId && battle ? battle.combatants.find((c) => c.id === cond.sourceId) : undefined;
    const src = source && !isOutOfAction(source, cat) ? source : undefined;
    if (cond?.escapeThreshold != null) { requireSL = cond.escapeThreshold; }
    else if (cond?.escapeStrength != null) opposition = { value: cond.escapeStrength, base: cond.escapeStrength, label: source ? nomDe(source) : dataLabel(etat.label), difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: null, teste: FORCE } };
    else if (src) opposition = { label: nomDe(src), difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: src.id, teste: FORCE } };
    entangleOnFail = cond?.entangleOnFail;
    struggleDamage = cond?.struggleDamage;
  }
  return { teste: designeGaranti(rec, state), difficulty: rec.difficulty ?? DIFFICULTE_PAR_DEFAUT, opposition, requireSL, entangleOnFail, struggleDamage };
}

/** L'issue d'une tentative de récupération, joueur ou IA, et ce que l'État figé y attache. */
type TentativeDeRecuperation = Pick<RecoverResolution, 'entangleOnFail' | 'struggleDamage'> & { success: boolean; netSL: number };

/** La tentative `tentative` de `porteur` sur l'État `etat`, au nom du geste `geste`. LDB 16 l.66, l.84 ; ZI 02 l.176, l.178 */
export function appliquerLaRecuperation(get: Get, set: Set, porteur: Combatant, etat: string, tentative: TentativeDeRecuperation, geste: EffectSource | undefined): Applique {
  const { catalogue, forgerUnId } = get();
  const retires = recoveredStacks(tentative.netSL, stacks(porteur, etat, catalogue), tentative.success, entreeDe('etats', etat, catalogue)?.recover?.perSL);
  const ops: GameOp[] = [
    ...(tentative.struggleDamage != null ? [{ op: 'wounds' as const, amount: tentative.struggleDamage, ignoreTB: false }] : []),
    ...(retires > 0 ? [{ op: 'removeCondition' as const, id: { id: etat }, value: retires }] : []),
    ...(!tentative.success && tentative.entangleOnFail ? [{ op: 'condition' as const, id: { id: etat }, value: 1 }] : []),
  ];
  return ops.length ? appliquerLesOps(porteur, ops, { idNeuf: forgerUnId, caster: porteur, auteurId: sourceDeLEtat(porteur, etat), catalogue, source: geste, ...crochetsDeBlessure(get, set) }) : [];
}

/** L'étape du Test qui retire l'État `etat` de `porteur`, lu de la donnée (`resolveRecoverTest`), sur la carte `carte`. Le jet
 *  de l'entrave s'y fige à l'ouverture : sa valeur figée sans porteur, sinon celui de sa source vivante. LDB 16 l.66, l.84 ;
 *  LDB 12 l.160, l.166 */
export function etapeDeRecuperation(
  get: Get, porteur: Combatant, etat: string, carte: Pick<Parameters<typeof monoStep>[0], 'id' | 'kind' | 'label' | 'icon' | 'meta' | 'annulable'>,
): BuiltCascadeStep | undefined {
  const { battle } = get();
  const cat = get().catalogue;
  const rt = garanti(resolveRecoverTest(porteur, etat, battle ?? undefined, cat), etat, 'Test de récupération admis');
  const entrave = rt.opposition;
  const source = entrave?.jet.porteur ? garanti(inBattleId(battle, entrave.jet.porteur), entrave.jet.porteur, 'source de l’entrave') : undefined;
  const selonLaTaille = source && issuesSelonLaTaille(source, porteur, cat);
  const aT = entrave && (entrave.value !== undefined
    ? { ...jetSansPorteur(get, entrave.jet.teste, entrave.value, entrave.difficulty, battleRng()), base: entrave.base }
    : rollFrozenOpposedAttacker(garanti(source, etat, 'source de l’entrave'), entrave.jet.teste, entrave.difficulty, conditionsTenues(get()), cat));
  return monoStep({
    ...carte, actor: porteur, ligne: { test: rt.teste }, difficulty: rt.difficulty, stake: derivedStake({ kind: 'etat', id: etat }, cat),
    ...(rt.requireSL ? { requireSL: rt.requireSL } : {}),
    meta: { ...carte.meta, etat, ...(entrave && aT ? { opposed: { aT, ...(entrave.jet.porteur ? { attackerId: entrave.jet.porteur } : {}), attackerName: entrave.label, test: entrave.jet.teste, difficulty: entrave.difficulty, defenderMustWin: true, ...(selonLaTaille ? { selonLaTaille } : {}) } } : {}) },
  }, cat);
}

/** L'étape de l'Action par laquelle `porteur` retire son État `etat` (`etapeDeRecuperation`), d'id `id`, au combat comme aux
 *  Rounds hors combat. LDB 16 l.66, l.84 */
export const etapeDeLiberation = (get: Get, porteur: Combatant, etat: string, carte: Pick<Parameters<typeof monoStep>[0], 'id' | 'meta' | 'annulable'>): BuiltCascadeStep | undefined =>
  etapeDeRecuperation(get, porteur, etat, {
    ...carte, kind: 'liberation', label: t('fenetre.recuperation'),
    meta: { ...carte.meta, source: entiteDAction(actionDuVerbe(get().catalogue, 'seRemettre', etat)) },
  });

/** Ce que l'étape jetée `step` (`etapeDeRecuperation`) retire à `porteur`, au verdict du DR requis (`auDRRequis`) et aux DR
 *  nets de l'opposition (`oppositionDeLEtape`). LDB 16 l.66, l.84 ; ZI 02 l.176 */
export function issueDeLaRecuperation(get: Get, set: Set, porteur: Combatant, step: CascadeStep & { result: CascadeRoll }): Applique {
  const etat = String(step.meta?.etat);
  const fige = resolveRecoverTest(porteur, etat, get().battle ?? undefined, get().catalogue);
  const netSL = oppositionDeLEtape(step, step.result)?.netSL ?? Math.max(0, step.result.sl);
  return appliquerLaRecuperation(get, set, porteur, etat, { entangleOnFail: fige?.entangleOnFail, struggleDamage: fige?.struggleDamage, success: auDRRequis(step.result, step.requireSL ?? 0), netSL }, step.meta?.source);
}
