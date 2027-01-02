/**
 * Évaluation d'un `FlowTest`/`Condition` EN COMBAT — briques PURES partagées par les trois voies de
 * résolution d'un Test déclenché (étape de cascade héros `testDeclenche`, jet inline ennemi/auto
 * `resolveFlowTest`, jet inline hors-cascade `resolveInlineFlowTest`). SOURCE UNIQUE : la vue d'acteur et
 * le `ConditionCtx` de combat vivent ICI ; la décision du Test, dans `engine/decisionDuTest`.
 *
 * Module FEUILLE : n’importe ni le flux de combat ni `effets/` (que des briques engine + le modèle `flow`)
 * → aucun cycle. Définit l'hôte pur `runPureFlowLines` (`executerFlow`) ; réutilisé par `testSansFenetre` (resolveInlineFlowTest)
 * et `combat/triggeredTest` (resolveFlowTest / simpleTriggeredTestStep).
 */
import { type Combatant } from '../../engine/types';
import { buildActorView } from '../../engine/actorView';
import { catalogueDu } from '../../engine/catalogueDu';
import { type ContexteDOps, type OpsCtx, durationFromCtx } from '../../engine/ops/contexte';
import { applyOps } from '../../engine/ops';
import type { EntreeDuJournal } from '../../engine/journal';
import { evalCondition, type ActorView, type ConditionCtx } from '../../engine/conditionsDuFlux';
import { executerFlow, flowHasOpADe, flowHasTest, optionDOffice, leafOpsCtx, repartitionHorsDuLancer, type OptionDeChoix } from '../../engine/flowCore';
import { deployerLesOptions } from '../../engine/optionsDuChoix';
import { qualitesDeLObjet } from '../../engine/qualities/dispatch';
import { effectivelyHostile } from '../../engine/relations';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { deSaReserve } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { faitsDuLieu } from '../faitsDuLieu';


/** SOURCE UNIQUE du `ConditionCtx` de combat : vues des acteurs + l'`OpsCtx` de la touche/du Round (géométrie
 *  d'arène, issue/location/woundsDealt, verdict de Cible en vue…). `target` = le combattant visé ou qui jette
 *  (absent hors cible) ; `caster` = le porteur (`ctx.caster`) ; `victime` = l'autre combattant de l'événement. Toute clé d'`OpsCtx` lue par une Condition
 *  passe ICI, pour toutes les voies (cascade, inline, nœud `si` de `runCombatFlow`). `lieu` : le monde et le lieu des acteurs
 *  (`faitsDuLieu`), que lisent les Conditions de campagne, du lieu et de l'arène, dérivés à la première qui les lit ; son heure
 *  vaut pour un `ctx` qui n'en dit pas. */
export function combatConditionCtx(c: Combatant | undefined, ctx: ContexteDOps, lieu?: ReturnType<typeof faitsDuLieu>): ConditionCtx {
  const cat = catalogueDu(ctx);
  return {
    flags: {}, gameTime: ctx.now ?? lieu?.voyage.gameTime ?? 0, party: c ? [c] : [], issue: ctx.issue, incantationCritique: ctx.incantationCritique, touches: ctx.ciblesDuSort?.length, drDIncantation: ctx.drDIncantation, drDOption: ctx.drDOption,
    location: ctx.location, woundsDealt: ctx.woundsDealt, engagedAdvantageGap: ctx.engagedAdvantageGap, engagedAdvantageLead: ctx.engagedAdvantageLead,
    attackKind: ctx.attackKind, typesDesDegats: ctx.typesDesDegats, matiereAdverse: ctx.matiereAdverse, contactDuCorps: ctx.contactDuCorps, groupeAdverse: ctx.groupeAdverse, startleCause: ctx.startleCause,
    aBougeOuAgi: ctx.aBougeOuAgi, elanEnJeu: ctx.elanEnJeu,
    source: ctx.source, causeDeLEvenement: ctx.causeDeLEvenement,
    alliesAuContact: ctx.alliesAuContact,
    ...(ctx.objet === undefined ? {} : { qualitesDeLObjetVise: (c?.items ?? []).filter((it) => [ctx.objet].flat().includes(it.uid)).flatMap((it) => qualitesDeLObjet(it, cat).map((q) => q.id)) }),
    ...(ctx.sourceSpellId ? { sortEnJeu: { durable: durationFromCtx(ctx).scale !== 'permanent', protecteur: entreeDe('spells', ctx.sourceSpellId, cat)?.protection === true, piege: !!c?.items?.some((i) => i.uid === ctx.objetUtilise && i.sortsPieges?.includes(ctx.sourceSpellId!)) } } : {}),
    cibleEnVue: ctx.cibleEnVue, roundDeCombat: ctx.round !== undefined,
    target: vueDeLaCible(buildActorView(c, cat), ctx.blessuresRecues), caster: buildActorView(ctx.caster, cat), victime: buildActorView(ctx.victime, cat),
    get monde() { return lieu?.monde; },
    get compagnie() { return lieu?.compagnie; },
    ...(lieu ? { faitsDuLieu: (qui) => { const corps = qui === 'caster' ? ctx.caster : c; return corps && lieu.duCorps(corps, { lanceur: ctx.caster, point: ctx.centreDeZone, auFeuDuCamp: ctx.auFeuDuCamp }); } } : {}),
  };
}

/** Les options d'un `choix` de sort sur sa cible (`deployerLesOptions`), dont la Condition `when` tient sur elle, son lanceur et leur `lieu`. */
export const optionsAdmises = <E>(options: readonly OptionDeChoix<E>[], lanceur: Combatant | undefined, cible: Combatant | undefined, cat: Catalogue, lieu: ReturnType<typeof faitsDuLieu> | undefined): OptionDeChoix<E>[] =>
  deployerLesOptions(options, cible, cat, 0, lieu?.entreesDuMonde(lanceur ?? cible)).filter((o) => !o.when || evalCondition(o.when, combatConditionCtx(cible, { caster: lanceur, catalogue: cat }, lieu), cat));

/** L'option que `cible` prend d'elle-même d'un choix que `lanceur` lui laisse (`choix.par`) : un adversaire, la première qui lui ouvre
 *  un Test ou qu'il paie de sa Détermination ou de son Destin, tout autre la première qui n'en ouvre pas ; la dernière quand aucune ne l'emporte. LDB 43 l.70 ; ADE II 13 l.52 ; EDOC 104 l.39 */
export function reponseDeLaCible<E>(options: readonly OptionDeChoix<E>[], lanceur: Combatant | undefined, cible: Combatant): OptionDeChoix<E> {
  const resiste = (o: OptionDeChoix<E>): boolean => deSaReserve(o.cout) || (!!o.flow && flowHasTest(o.flow));
  const derniere = optionDOffice(options);
  if (options.every(resiste) || !options.some(resiste)) return derniere;
  const veutResister = !!lanceur && effectivelyHostile(lanceur, cible);
  return options.find((o) => resiste(o) === veutResister) ?? derniere;
}

/** Le Projectile magique du Sort frappe-t-il `cible`, ou n'en reçoit-elle que les effets (`missileContre`) ? LDB 48 l.580 ;
 *  CRB 071 l.127 */
export function projectileFrappe(caster: Combatant, spell: Pick<EntreeDuDataset<'spells'>, 'missileContre'>, cible: Combatant, now: number | undefined, cat: Catalogue): boolean {
  return !spell.missileContre || evalCondition(spell.missileContre, combatConditionCtx(cible, { caster, now, catalogue: cat }), cat);
}

/** La vue de la cible, avec les Blessures qu'elle reçoit de la touche courante. LDB 51 l.17
 *  La copie reprend les DESCRIPTEURS de la vue : ses champs paresseux (`buildActorView`) ne se calculent pas à la copie. */
function vueDeLaCible(vue: ActorView | undefined, blessuresRecues: number | undefined): ActorView | undefined {
  if (!vue || blessuresRecues === undefined) return vue;
  const copie = Object.defineProperties({} as ActorView, Object.getOwnPropertyDescriptors(vue));
  copie.blessuresRecues = blessuresRecues;
  return copie;
}

/**
 * Hôte PUR (`executerFlow`) d'un Flow d'EFFET DÉCLENCHÉ (traits/talents/atouts/États/psychologie/manœuvres/Attributs de
 * Domaine — JAMAIS les sorts, qui passent par `runCastFlow`→`runCombatFlow`) : exécute `sequence`/`effet`/`si`
 * contre une CIBLE (et le lanceur/porteur pour les feuilles `on:'caster'`), accumulant son journal dans
 * des entrées RENDUES, sans `get`/`set`. Couvre la Condition `compare` lue sur `target`/`caster` +
 * `issue`/`location`/`woundsDealt`/`attackKind` du contexte d'incantation.
 *
 * GARDE-FOU anti-jet-silencieux (calque `flattenFlow:280`) : un nœud `test` LÈVE — un Test EN COMBAT est
 * interactif/cadence-aware (étape de cascade ou jet inline avec branche honorée), résolu par
 * `resolveFlowTest`/`runCombatFlow`, JAMAIS en avalant la branche succès. Ses appelants sont
 * PROUVÉS sans nœud `test` au 1ᵉʳ niveau (un trigger `test` top-level est routé en amont par `routeTriggeredTest`,
 * une branche de Test n'en contient pas) ; si un `test` enfoui apparaît un jour (Lot 4), l'erreur le rend
 * détectable au lieu de redevenir un jet silencieux. MÊME doctrine pour une op qui DEMANDE UN DÉ
 * (#1508) : sa magnitude s'ouvre à la porte (`applyLeafOps`/`ouvrirChute`), et `applyOps` la tirerait
 * ici en silence — un `fall` authoré sur un passif/trait y perdait ses deux dés. */
export function runPureFlowLines(target: Combatant, caster: Combatant | undefined, flow: Flow, ctx: OpsCtx, lieu?: ReturnType<typeof faitsDuLieu>): EntreeDuJournal[] {
  const catalogue = catalogueDu(ctx);
  const contexte = ctx.catalogue == null ? { ...ctx, catalogue } : ctx;
  if (flowHasOpADe(flow)) throw new Error('runPureFlowLines: une op à DÉ ouvre sa magnitude à la porte — utiliser applyLeafOps/runCombatFlow.');
  const lines: EntreeDuJournal[] = [];
  return executerFlow<Effect, EntreeDuJournal[]>(flow, {
    // Condition `compare` : `target` = la cible du sous-Flow, `caster` = le lanceur/porteur.
    // `location`/`woundsDealt` : contexte de la touche courante (Assommante Tête, Venin sur PB).
    conditions: () => combatConditionCtx(target, { ...contexte, caster }, lieu),
    feuille: (f) => {
      if (f.effet.type === 'ops') {
        if (f.effet.heroId !== undefined) throw new Error('runPureFlowLines: un témoin désigné se relit par son id, utiliser runCombatFlow.');
        const unit = f.effet.on === 'caster' ? caster : target;
        // Contexte de FEUILLE (`leafOpsCtx`) : untilTime/label bakés (consommable) priment sur le ctx
        // appelant. Les ops IMPURES (`delayed`…) sont routées en amont vers runCombatFlow (flowHasImpureOp).
        if (unit) lines.push(...applyOps(unit, f.effet.ops, leafOpsCtx(contexte, f.effet)));
      }
      return undefined;
    },
    test: () => {
      throw new Error('runPureFlowLines: un nœud `test` est cadence-aware — utiliser runCombatFlow/resolveFlowTest.');
    },
    choix: () => undefined,
    repartition: repartitionHorsDuLancer,
    fin: () => lines,
  }, catalogue);
}
