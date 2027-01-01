/**
 * Test de RÉCUPÉRATION par ACTION d'un État et son application (LDB 16 l.66, l.84) — SOURCE UNIQUE lue de la
 * DONNÉE (`EtatData.recover`), lue par l'étape `liberation` (`seRemettre`, combat/gestes/tour), son applier
 * (combat/) et l'entrave d'un coureur (`poursuiteComplexe.ts`). Le porteur de l'État teste, ou, pour un véhicule, son
 * équipage. MDG 67 l.27, MDG 68 l.24, MDG 70 l.25
 */
import type { Ciel } from '../../engine/ciel';
import { nomDe } from '../../engine/nom';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type ConditionInstance, type Difficulty, type EffectSource, type Entrave } from '../../engine/types';
import {
  peutTenter,
  type TestDesigne,
  testValue,
} from '../../engine/skills';
import { auDRRequis, type JetDeTest } from '../../engine/tests';
import { designeGaranti } from '../ligneDeJet';
import { issuesSelonLaTaille } from '../../engine/combat';
import { isOutOfAction, sourceDeLEtat, mettreEnTete } from '../../engine/poseDesEtats';
import { projeterLesEtats } from '../../engine/conditions';
import { recoveredStacks, stacks } from '../../engine/pionsDEtat';
import { issueDeMarge } from '../../engine/issueDeTest';
import { applyOps } from '../../engine/ops';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import { pionsSansLigne } from '../../engine/shipCritical';
import type { Applique } from '../../engine/faits';
import type { EntreeDuJournal } from '../../engine/journal';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { entiteDAction } from '../combatLog';
import { oppositionDeLEtape } from '../jetDeLEtape';
import { applyLeafOps } from '../effets/ops';
import { MAIN_RENDUE } from '../effets/marche';
import type { Get, Set } from '../flowTypes';
import { inBattleId } from '../monde/combatants';
import type { CascadeRoll, CascadeStep } from '../pendings/cascade';
import { progresDeLEtape } from '../progresEtendu';
import { porteUneLame } from '../../engine/items/arme';
import { corpsQuiForce } from '../mount';
import { seDeplace } from '../../engine/coque';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { type BandeAnnulable, buildBand } from '../bandes';
import { monoStep } from '../rollSeam';
import { jetSansPorteur } from '../testSansFenetre';
import { conditionsTenues } from '../soldeDuJet';
import type { BuiltCascadeStep } from '../stepBrand';
import { combatConditionCtx } from './flowEval';
import { crochetsDeBlessure } from './perteHorsCoup';
import { lignesDuJeteur, rollFrozenOpposedAttacker } from './jetDuTestDeclenche';
import { garanti } from '../../lib/garanti';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { actionDuVerbe, entreeDe, libelleDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le Test de l'entrave : Force contre Force. LDB 16 l.66 */
const FORCE = { characteristic: 'force' } as const satisfies TestDesigne;

/** L'entrave d'un Test de récupération OPPOSÉ : son libellé, sa Difficulté et son jet. La source vivante jette sur sa
 *  propre fiche ; seule l'entrave FIGÉE, sans porteur, porte sa valeur et sa nue. LDB 16 l.66 ; LDB 12 l.160, l.166 */
export type RecoverOpposition = {
  /** Le combattant source de l'État (`Entrave.sourceId`), ou, sans source au combat, l'État lui-même. */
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
  /** Seuil de DR d'un Test NON opposé, `escapeThreshold` de `entrave` ; exclut `opposition`. ZI 13 l.51 */
  requireSL?: number;
  /** L'entrave que ce Test affronte (`entraveLaPlusDure`). LDB 16 l.66 */
  entrave?: Entrave;
  /** Dégâts de débattement, les plus forts des entraves présentes (`struggleDamage`). ZI 13 l.53 */
  struggleDamage?: number;
}

/** L'entrave la plus dure des pions encore présents de `cond` : un DR exigé l'emporte sur une Force, puis le plus grand, à
 *  égalité la dernière posée ; `source`, son combattant, et `active` s'il est en état d'agir. LDB 16 l.66 ; ZI 13 l.51 */
function entraveLaPlusDure(cond: ConditionInstance | undefined, combattants: readonly Combatant[], cat: Catalogue) {
  const enLice = (cond?.pionsLies ?? []).flatMap(({ entrave }) => {
    if (!entrave) return [];
    const source = combattants.find((c) => c.id === entrave.sourceId);
    const active = !!source && !isOutOfAction(source, cat);
    const force = entrave.escapeStrength ?? (active ? testValue(source, FORCE, undefined, cat) : -1);
    return [{ entrave, source, active, seuil: entrave.escapeThreshold ?? -1, force }];
  });
  return enLice.length ? enLice.reduce((a, b) => ((b.seuil - a.seuil || b.force - a.force) >= 0 ? b : a)) : undefined;
}

/** Deux pions sont-ils tenus par la même entrave ? LDB 16 l.66 */
const memeEntrave = (a: Entrave, b: Entrave | undefined): boolean =>
  a.sourceId === b?.sourceId && a.escapeStrength === b?.escapeStrength && a.escapeThreshold === b?.escapeThreshold;

/** Les pions de l'État `etat` de `porteur` que tient l'entrave `entrave`. */
const pionsDeLEntrave = (porteur: Combatant, etat: string, entrave: Entrave): number =>
  (porteur.conditions.find((x) => x.id === etat)?.pionsLies ?? []).filter((p) => memeEntrave(entrave, p.entrave)).length;

/**
 * Résout les paramètres du Test de récupération d'un État pour `actor` — depuis `EtatData.recover`.
 * `opposedBy:'source'` (Empêtré) : contre l'entrave la plus dure (`entraveLaPlusDure`), son `escapeThreshold` d'abord (ZI 13 l.51),
 * sinon son `escapeStrength`, sinon la Force de sa source en état d'agir ; à défaut, Test simple. Renvoie `null` si l'État ne
 * déclare pas de `recover` (non récupérable par Action). `autrement` : l'autre Test que l'État offre. EDOC 043 l.47
 */
export function resolveRecoverTest(
  actor: Combatant,
  state: string,
  battle: { combatants: Combatant[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  autrement = false,
): RecoverResolution | null {
  const etat = entreeDe('etats', state, cat);
  if (!etat?.recover) return null;
  if (autrement) {
    const autre = garanti(etat.recover.autrement, state, 'autre Test de récupération');
    return { teste: designeGaranti(autre, state), difficulty: autre.difficulty ?? DIFFICULTE_PAR_DEFAUT };
  }
  const rec = etat.recover;
  let opposition: RecoverOpposition | undefined, requireSL: number | undefined;
  let entrave: Entrave | undefined, struggleDamage: number | undefined;
  if (rec.opposedBy === 'source') {
    const cond = actor.conditions.find((c) => c.id === state);
    const dure = entraveLaPlusDure(cond, battle?.combatants ?? [], cat);
    const difficulty = rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT;
    entrave = dure?.entrave;
    if (entrave?.escapeThreshold != null) requireSL = entrave.escapeThreshold;
    else if (entrave?.escapeStrength != null) opposition = { value: entrave.escapeStrength, base: entrave.escapeStrength, label: dure?.source ? nomDe(dure.source) : dataLabel(etat.label), difficulty, jet: { porteur: null, teste: FORCE } };
    else if (dure?.source && dure.active) opposition = { label: nomDe(dure.source), difficulty, jet: { porteur: dure.source.id, teste: FORCE } };
    const degats = (cond?.pionsLies ?? []).flatMap((p) => p.entrave?.struggleDamage ?? []);
    if (degats.length) struggleDamage = Math.max(...degats);
  }
  return { teste: designeGaranti(rec, state), difficulty: rec.difficulty ?? DIFFICULTE_PAR_DEFAUT, opposition, requireSL, entrave, struggleDamage };
}

/** Ce qui ferme à `porteur` le Test qui retire son État `etat`, ou l'autre (`autrement`) : ce que la donnée demande
 *  (`recover.exige`). EDOC 043 l.45-47 */
export function refusDeLaRecuperation(porteur: Combatant, etat: string, combattants: readonly Combatant[], cat: Catalogue, autrement = false): RaisonDuRefus | null {
  const recover = entreeDe('etats', etat, cat)?.recover;
  switch ((autrement ? recover?.autrement : recover)?.exige) {
    case undefined: return null;
    case 'sourceALArret': {
      const source = combattants.find((c) => c.id === sourceDeLEtat(porteur, etat));
      return source && seDeplace(source) && !isOutOfAction(source, cat) ? { motif: 'sourceEnMouvement', qui: nomDe(source) } : null;
    }
    case 'lameAPortee':
      return porteur.weapons.some((w) => w.type === 'melee' && porteUneLame(w)) || porteur.items?.some((i) => porteUneLame(i) && !i.destroyed) ? null : { motif: 'sansLameAPortee', qui: nomDe(porteur) };
  }
}

/** L'issue d'une tentative de récupération, joueur ou IA, et ce que l'entrave affrontée y attache. */
type TentativeDeRecuperation = Pick<RecoverResolution, 'entrave' | 'struggleDamage'> & { success: boolean; netSL: number };

/** Le Test au contexte `ctx` retire de `porteur` l'État `etat` : ses `ops`, puis, l'État parti tout entier, ce que
 *  `EtatData.recover.ensuite` déclare, joué par la porte. MDG 56 l.135-154 ; MSRC 39 l.255-257 */
function retirerParLeTest(get: Get, set: Set, porteur: Combatant, etat: string, ops: GameOp[], ctx: OpsCtx): Applique {
  const { catalogue } = get();
  const portait = stacks(porteur, etat, catalogue) > 0;
  const applique = applyOps(porteur, ops, ctx);
  const ensuite = entreeDe('etats', etat, catalogue)?.recover?.ensuite;
  if (!ensuite || !portait || stacks(porteur, etat, catalogue) > 0) return applique;
  const suite = applyLeafOps(get, set, porteur, { type: 'ops', on: 'target', ops: ensuite }, ctx);
  return suite === MAIN_RENDUE ? applique : [...applique, ...suite];
}

/** La tentative `tentative` de `porteur` sur l'État `etat`, au nom du geste `geste` : les pions
 *  de l'entrave affrontée partent d'abord, et un échec qui aggrave ajoute un pion de cette entrave. LDB 16 l.66, l.84 ; ZI 13 l.51, l.53 */
export function appliquerLaRecuperation(get: Get, set: Set, porteur: Combatant, etat: string, tentative: TentativeDeRecuperation, geste: EffectSource | undefined): Applique {
  const { catalogue, forgerUnId } = get();
  const { entrave } = tentative;
  const recover = entreeDe('etats', etat, catalogue)?.recover;
  const retires = entrave?.escapeThreshold === undefined
    ? recoveredStacks(tentative.netSL, stacks(porteur, etat, catalogue), tentative.success, recover?.parDR, recover?.aLaReussite)
    : tentative.success ? pionsDeLEntrave(porteur, etat, entrave) : 0; // ZI 13 l.51
  if (entrave && retires > 0) mettreEnTete(porteur, etat, (p) => memeEntrave(entrave, p.entrave));
  const { sourceId = sourceDeLEtat(porteur, etat), ...imposee } = entrave ?? {};
  const ops: GameOp[] = [
    ...(tentative.struggleDamage != null ? [{ op: 'wounds' as const, amount: tentative.struggleDamage, ignoreTB: false }] : []),
    ...(retires > 0 ? [{ op: 'removeCondition' as const, id: { id: etat }, value: retires }] : []),
    ...(!tentative.success && entrave?.entangleOnFail ? [{ op: 'condition' as const, id: { id: etat }, value: 1, ...imposee }] : []),
  ];
  return ops.length ? retirerParLeTest(get, set, porteur, etat, ops, {
    idNeuf: forgerUnId, caster: porteur, auteurId: sourceId, catalogue, source: geste, now: get().gameTime, ...crochetsDeBlessure(get, set),
    ...(tentative.success ? { issue: issueDeMarge(Math.max(0, tentative.netSL)) } : {}),
  }) : [];
}

/** Le DR déjà cumulé contre l'État `etat` de `porteur`. MDG 67 l.27 */
const drCumuleDe = (porteur: Combatant, etat: string): number => porteur.conditions.find((x) => x.id === etat)?.drCumule ?? 0;

/** Le Test étendu qui retire l'État `etat` de `porteur`, au jet `step` : le total atteint l'ôte tout entier, sinon l'État en
 *  porte le cumul (`drCumule`). MDG 67 l.27 ; LDB 12 l.170-185 ; CRB 076 l.111-113 */
function reunirLesDR(get: Get, set: Set, porteur: Combatant, etat: string, step: CascadeStep & { result: CascadeRoll }, cible: number): Applique {
  const { catalogue, forgerUnId } = get();
  const avant = drCumuleDe(porteur, etat);
  const { total: cumul, done, echoue } = progresDeLEtape(step.result, avant, cible, catalogue);
  if (done) {
    return retirerParLeTest(get, set, porteur, etat, [{ op: 'removeCondition', id: { id: etat }, value: pionsSansLigne(porteur, etat, catalogue) }], {
      idNeuf: forgerUnId, auteurId: null, catalogue, source: step.meta?.source, now: get().gameTime, issue: issueDeMarge(Math.max(0, step.result.sl)),
    });
  }
  projeterLesEtats(porteur, porteur.conditions.map((x) => (x.id === etat ? { ...x, drCumule: cumul } : x)));
  const entree: EntreeDuJournal = { sorte: 'etendu', test: 'degagement', objet: libelleDe('etats', etat, catalogue), cumul, cible, ...(echoue ? { echoue: true } : {}) };
  return [entree];
}

/** Les membres du bord sans fiche qui s'y mettent ensemble : leur nombre, et la valeur du Test qu'un seul jette pour tous. MDG 72 l.34 */
export interface CollectifDuBord { hommes: number; valeurDe: (test: TestDesigne) => number }

/** L'étape du Test d'`acteur` qui retire l'État `etat` de `porteur`, lu de la donnée (`resolveRecoverTest`), sur la carte `carte`. Le jet
 *  de l'entrave s'y fige à l'ouverture : sa valeur figée sans porteur, sinon celui de sa source vivante. `equipage` : qui teste
 *  pour un véhicule, sous son `ciel`, un Test chacun, et un pour le `collectif` des membres sans fiche, ou un seul Test du groupe quand il est étendu ; `undefined` si nul ne peut le tenter.
 *  LDB 16 l.66, l.84 ; LDB 12 l.160, l.166 ; MDG 63 l.26, MDG 67 l.27, MDG 70 l.25 ; LDB 09 l.30 */
export function etapeDeRecuperation(
  get: Get, porteur: Combatant, etat: string, carte: Pick<Parameters<typeof monoStep>[0], 'id' | 'kind' | 'label' | 'icon' | 'meta'> & { annulable?: BandeAnnulable },
  { acteur = porteur, equipage, autrement = false }: { acteur?: Combatant; equipage?: { membres: readonly Combatant[]; ciel?: (membre: Combatant) => Ciel | undefined; collectif?: CollectifDuBord }; autrement?: boolean } = {},
): BuiltCascadeStep | undefined {
  const { battle } = get();
  const cat = get().catalogue;
  const rt = garanti(resolveRecoverTest(porteur, etat, battle ?? undefined, cat, autrement), etat, 'Test de récupération admis');
  const cible = autrement ? undefined : entreeDe('etats', etat, cat)?.recover?.drCible;
  const etendu = cible === undefined ? {} : { extendedDrTarget: cible, extendedDrDone: drCumuleDe(porteur, etat) };
  if (equipage) {
    const testeurs = equipage.membres.filter((c) => peutTenter(c, rt.teste, cat));
    const { ciel } = equipage;
    const collectif = cible === undefined && equipage.collectif?.hommes ? equipage.collectif : undefined;
    if (!testeurs.length && !collectif) return undefined;
    const commun = { ...carte, difficulty: rt.difficulty, stake: derivedStake({ kind: 'etat', id: etat }, cat), meta: { ...carte.meta, etat, hullId: porteur.id } };
    const ligneDe = (actor: Combatant) => ({ test: rt.teste, ciel: ciel?.(actor), surLeDR: lignesDuJeteur({ ...rt.teste, difficulty: rt.difficulty }, actor, combatConditionCtx(actor, { catalogue: cat }), cat, battle).surLeDR });
    if (testeurs.length === 1 && !collectif) return monoStep({ ...commun, ...etendu, actor: testeurs[0], ligne: ligneDe(testeurs[0]) }, cat);
    return cible === undefined
      ? buildBand(get, { ...commun, porteurs: [
        ...testeurs.map((actor) => ({ actor, ligne: ligneDe(actor) })),
        ...(collectif ? [{ monde: t('crew.lEquipage'), ligne: { test: rt.teste, valeur: collectif.valeurDe(rt.teste) }, meta: { hommes: collectif.hommes } }] : []),
      ] })
      : monoStep({ ...commun, ...etendu, groupe: { membres: testeurs }, test: rt.teste, ligne: { ciel } }, cat);
  }
  const entrave = rt.opposition;
  const source = entrave?.jet.porteur ? garanti(inBattleId(battle, entrave.jet.porteur), entrave.jet.porteur, 'source de l’entrave') : undefined;
  const selonLaTaille = source && issuesSelonLaTaille(source, corpsQuiForce(battle, acteur), cat);
  const aT = entrave && (entrave.value !== undefined
    ? { ...jetSansPorteur(get, entrave.jet.teste, entrave.value, entrave.difficulty), base: entrave.base }
    : rollFrozenOpposedAttacker(garanti(source, etat, 'source de l’entrave'), entrave.jet.teste, entrave.difficulty, conditionsTenues(get()), cat));
  return monoStep({
    ...carte, ...etendu, actor: acteur, ligne: { test: { ...rt.teste, contexte: 'etat' } }, difficulty: rt.difficulty, stake: derivedStake({ kind: 'etat', id: etat }, cat),
    ...(rt.requireSL ? { requireSL: rt.requireSL } : {}),
    meta: { ...carte.meta, etat, ...(autrement ? { autrement } : {}), ...(entrave && aT ? { opposed: { aT, ...(entrave.jet.porteur ? { attackerId: entrave.jet.porteur } : {}), attackerName: entrave.label, test: entrave.jet.teste, difficulty: entrave.difficulty, defenderMustWin: true, ...(selonLaTaille ? { selonLaTaille } : {}) } } : {}) },
  }, cat);
}

/** L'étape de l'Action par laquelle `porteur` retire son État `etat`, ou de l'`autrement` (`etapeDeRecuperation`), d'id `id`, au
 *  combat comme aux Rounds hors combat. LDB 16 l.66, l.84 ; EDOC 043 l.45-47 */
export const etapeDeLiberation = (get: Get, porteur: Combatant, etat: string, carte: Pick<Parameters<typeof monoStep>[0], 'id' | 'meta'> & { annulable?: BandeAnnulable }, autrement = false): BuiltCascadeStep | undefined =>
  etapeDeRecuperation(get, porteur, etat, {
    ...carte, kind: 'liberation', label: t('fenetre.recuperation'),
    meta: { ...carte.meta, source: entiteDAction(actionDuVerbe(get().catalogue, 'seRemettre', etat, autrement)) },
  }, { autrement });

/** Ce que l'étape jetée `step` (`etapeDeRecuperation`) retire à `porteur`, au verdict du DR requis (`auDRRequis`) et aux DR
 *  nets de l'opposition (`oppositionDeLEtape`). LDB 16 l.66, l.84 ; ZI 13 l.51 */
export function issueDeLaRecuperation(get: Get, set: Set, porteur: Combatant, step: CascadeStep & { result: CascadeRoll }): Applique {
  const etat = garanti(step.meta?.etat, step.id, 'État de l’étape');
  if (step.extendedDrTarget != null) return reunirLesDR(get, set, porteur, etat, step, step.extendedDrTarget);
  const fige = resolveRecoverTest(porteur, etat, get().battle ?? undefined, get().catalogue, step.meta?.autrement);
  const netSL = oppositionDeLEtape(step, step.result)?.netSL ?? Math.max(0, step.result.sl);
  return appliquerLaRecuperation(get, set, porteur, etat, { entrave: fige?.entrave, struggleDamage: fige?.struggleDamage, success: auDRRequis(step.result, step.requireSL ?? 0), netSL }, step.meta?.source);
}
