/** Le déclenchement des effets : le dé du ciblage, les effets joués, et l’issue d’un Test, d’un acte ou d’un État. */
import { withSource } from './effetsDeLaSource';
import { lancerLesDureesEnAttente } from '../engine/disease';
import { hebergerLesCibles } from './combatPlacement';
import { posteDeLaBataille } from './monde/shipPostes';
import type { SpellData } from '../data';
import { nomDe } from '../engine/nom';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { CATEGORY_BY_SOURCE_KIND, memeLancer, type CharKey, type Combatant, type EffectSource, type ItemInstance } from '../engine/types';
import type { Get, Set as SetFn } from './flowTypes';
import { auteurDeLEffet, type OpsCtx } from '../engine/ops/contexte';
import { type DemandeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PouvoirRechargeable } from '../engine/recharge';
import { nomDeSource } from '../engine/faits';
import { garanti } from '../lib/garanti';
import type { EntreeDuJournal } from '../engine/journal';
import { type EffectTrigger, flowHasTest, flowPorteUneOp, type TriggeredEffect } from '../engine/flowCore';
import { flowHasFreeAttack, flowLitLaCondition, flowOuJetteLAuteur } from '../engine/marcheDuFlux';
import { faitsDuLieu } from './faitsDuLieu';
import { qualitesEnVigueur } from '../engine/pieceDArmure';
import { isOutOfAction } from '../engine/poseDesEtats';
import { accomplirEnConscience, type LaissezPasser } from '../engine/actesReconnus';
import { TEST_DE_PRIERE } from '../engine/testDeMagie';
import { pushDie } from './etapesSansTest';
import { surfaceDuJet } from './surfaceDesJets';
import { type CodexTarget } from '../engine/ruleRefs';
import { auteurDeLActe } from './mount';
import { actorIn, porteurParId, tientLeTour, inBattleId } from './monde/combatants';
import { touchActors } from './combatOrParty';
import { endShanty } from './finDuChant';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { effetsDesAttributs } from '../engine/domainAttributes';
import { isFumble } from '../engine/oups';
import { viseLeTest } from '../engine/talentsPossedes';
import { tablesPosees } from './tablesPosees';
import { runPureFlowLines } from './combat/flowEval';
import { type CibleEnVue, type PsychAffliction } from '../engine/psychology';
import { type IssueDuTest } from '../engine/issueDeTest';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { crochetDeLOccupant, porterOpsCtx } from './effets/ops';
import { drainPendingLog, enfilerAuJournal, entreesDe } from './effets/journal';
import { campAdvantageHooks } from './combat/advantagePool';
import { sortsDesEtatsDe } from '../engine/actorView';
import { lancerDe } from '../engine/dispel';
import { crochetsDeCorruption } from './corruptionFlow';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { ancreDuDeclencheur, brancheDuWalkerDeCombat } from './combat/jetDuTestDeclenche';
import { dansUnEvenement, runCombatFlow } from './combat/triggeredTest';
import { routeTriggeredTest } from './combat/testsSubis';
import { ligneDeDesignation } from './combat/choixDuFlux';
import {
  aBougeOuAgiCeTour,
  type Ciblage,
  cibleDuSortEnVue,
  ciblesDeLEffet,
  effectsOf,
  effectSourcesOf,
  engagedAdvantageGap,
  engagedAdvantageLead,
  estOffert,
  figerLEvenement,
  flowOffert,
  mesurerCibleEnVue,
  offreSansReponse,
  payerLActe,
  releveDeRound,
  resoudreSansRouteur,
  sortDeLEffet,
  sourceDeFiche,
  sourceDeQualite,
  sourcesDEtats,
  sourcesPsychologiques,
  type TriggerCtx,
  vehiculeDeLActeur,
} from './triggeredEffects';
import type { Weapon } from '../engine/objetPossede';
import { dosesPourUnEffet, usageDePoison } from '../engine/consumables';

/** `porteur` vient d'utiliser l'objet `it`, qu'il le garde ou non : SEUL émetteur d'`onObjetUtilise`, aux effets de cet objet seul,
 *  sa fiche puis ses Qualités en vigueur, une Qualité à `recharge` pour le seul pouvoir `depense` ; rien quand sa magie dort. Rend le
 *  journal de ces effets. L'engin dont l'objet est une pièce en est la victime ; `sortLu`, le Sort qu'il y lit. ADE II 21 l.162, l.169, l.210 ;
 *  LSS 09 l.59 ; DPG 34 l.431 ; VDM 76 l.76 */
export function utiliserLObjetPorte(get: Get, set: SetFn, porteur: Combatant, it: ItemInstance, depense?: PouvoirRechargeable | null, sortLu?: string): EntreeDuJournal[] {
  if (it.magieEndormie !== undefined) return [];
  const etat = get();
  const cat = catalogueDu(etat);
  const fiche = sourceDeFiche(porteur, it, true, objetDuNarratif(etat.campaignNarratif, cat), cat);
  const toutes = qualitesEnVigueur(porteur, it, cat);
  const payee = depense?.src.kind === 'qualite' ? toutes.find((q) => q.id === depense.src.id) : undefined;
  const qualites = toutes.filter((q) => q === payee || !q.data?.recharge).map((q) => sourceDeQualite(q, q.effects, it.uid, cat));
  const effets = [...(fiche ? [fiche] : []), ...qualites].flatMap((s) => s.effects);
  const engin = posteDeLaBataille(it.uid, etat.battle?.combatants ?? [])?.porteur;
  const lignes = applyTriggeredEffects(get, porteur, effets, 'onObjetUtilise', { set, victim: engin, objetUtilise: it.uid, ...(sortLu === undefined ? {} : { sort: () => ({ sourceSpellId: sortLu }) }) });
  return [...lignes, ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** OUVRE à la porte le dé `demande` du ciblage de `eff`, jeté par son porteur `actor` : l'effet attend sa chute et se joue à
 *  l'applier `ciblesDeLEffet` (`combat/triggeredTest.ts`), dans le contexte `flowCtx` porté. L'événement a déjà passé les
 *  filtres de l'effet, que l'étape ne porte pas. */
export function ouvrirLeDeDuCiblage(
  set: SetFn, actor: Combatant, { trigger, on, flow, source, optional }: TriggeredEffect, flowCtx: OpsCtx,
  { demande, candidats }: Extract<Ciblage, { demande: DemandeDe }>, victimeId: string | undefined, groupe?: string,
): void {
  pushDie(set, {
    id: `ciblesDeLEffet-${actor.id}-${demande.cle}`,
    kind: 'ciblesDeLEffet',
    label: demande.libelle,
    icon: 'navigation/des',
    actorId: actor.id,
    spec: demande.spec,
    ...(demande.unite ? { unite: demande.unite } : {}),
    meta: {
      differeLaSuite: true,
      effetDeclenche: [structuredClone({ trigger, on, flow, ...(source ? { source } : {}), ...(optional ? { optional } : {}) })],
      ...(source ? { source } : {}),
      opsDeCle: demande.cle,
      opsDeCtx: porterOpsCtx(flowCtx),
      ...(groupe ? { opsDeGroupe: groupe } : {}),
      ...(victimeId !== undefined ? { choiceTargetId: victimeId } : {}),
      ...(candidats ? { candidats } : {}),
    },
  }, ancreDuDeclencheur);
}

/** Les riders « à la touche » des attributs du lancement sur `cible` (`effetsDesAttributs`), un effet du Sort : joués par
 *  l'application par cible, une fois sa touche non ignorée, au DR et à la Localisation du lancer. LDB 48 l.106 ; LRCC 23 l.105 ; LDB 85 l.98 ; CRB 025 l.25 ; CRB 074 */
export function riderDesAttributs(get: Get, set: SetFn, caster: Combatant, spell: SpellData, cible: Combatant, lancer: Required<Pick<TriggerCtx, 'issue' | 'woundsDealt' | 'drDIncantation' | 'location' | 'sort'>>): EntreeDuJournal[] {
  return applyTriggeredEffects(get, caster, effetsDesAttributs(caster, spell, get().catalogue), 'onHit', { victim: cible, set, indice: spell.cn ?? undefined, ...lancer });
}

/** CŒUR d'application : applique une LISTE d'effets `TriggeredEffect` de `actor` correspondant à
 *  `trigger`, chacun via `runPureFlowLines` aux cibles résolues (`on`) — via `runCombatFlow` si
 *  `brancheDuWalkerDeCombat` l'exige et que le contexte porte `set`. Source UNIQUE : utilisé par
 *  `fireTriggers` (effets de traits/atouts) ET par les manœuvres (effets du profil de manœuvre).
 *  Un effet dont le Flow est un nœud `test` ET pour lequel `ctx.set` est fourni (hook
 *  `onGainCondition`) est ROUTÉ vers la voie cadence-aware (jamais la branche succès silencieuse).
 *  Un Flow qui accorde une attaque gratuite (`flowHasFreeAttack`) n'est joué ici que pour une manœuvre (`ctx.frappes`) ;
 *  sinon son seul émetteur est `resolveFreeAttacks` (combat/gratuites), qui tient le tiers visé (LDB 10 l.498). */
export function applyTriggeredEffects(
  get: Get, actor: Combatant, effects: TriggeredEffect[], trigger: EffectTrigger, ctx: TriggerCtx,
): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  if (!effects.some((e) => e.trigger === trigger)) return lines;
  const etat = get();
  const cat = catalogueDu(etat);
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, cat);
  // Valeur RELATIONNELLE de combat calculée UNE fois pour le porteur (battle-aware) : écart d'Avantage
  // avec ses adversaires Engagés (Instable, LDB 85 l.177). Voyage dans l'opsCtx → Formula/Condition.
  const gap = ctx.engagedAdvantageGap ?? engagedAdvantageGap(get, actor, cat);
  const lead = ctx.engagedAdvantageLead ?? engagedAdvantageLead(get, actor, cat);
  // Relevé d'arène du Round, au seul déclencheur dont la grammaire admet `allieAuContact`. LDB 85 l.335
  const alliesAuContact = trigger === 'onRoundStart' ? releveDeRound(get, actor) : undefined;
  // Budget du tour qui s'achève, lu à sa fin seulement : le tour suivant le remet à zéro. TT 10 l.181
  const aBougeOuAgi = trigger === 'onTurnEnd' ? aBougeOuAgiCeTour(etat.battle, actor) : undefined;
  // Verdict de l'instance sur sa Cible en vue (Condition `cibleEnVue`), mesuré au premier effet qui joue.
  let verdict: { v: CibleEnVue | undefined } | undefined;
  const cibleEnVueDeLInstance = (): CibleEnVue | undefined => (verdict ??= { v: ctx.affliction ? mesurerCibleEnVue(get, actor, ctx.affliction) : cibleDuSortEnVue(get, actor, ctx.actif) }).v;
  for (const declare of effects) {
    const frappes = flowHasFreeAttack(declare.flow) ? ctx.frappes : undefined;
    if (declare.trigger !== trigger || (flowHasFreeAttack(declare.flow) && !frappes)) continue;
    const eff = figerLEvenement(get(), actor, declare);
    if (!eff || (eff.acte && estOffert(eff) && offreSansReponse(get(), actor, eff.acte))) continue;
    const ciblage = ciblesDeLEffet(get, actor, eff, trigger, { ...ctx, engagedAdvantageGap: gap });
    if ('cibles' in ciblage && !ciblage.cibles.length) continue;
    // HEPG 42 l.137
    const jeteur = eff.lanceurId && flowOuJetteLAuteur(eff.flow) ? porteurParId(get(), eff.lanceurId) ?? null : undefined;
    if (jeteur === null || jeteur && isOutOfAction(jeteur, cat)) continue;
    // Le contexte de la touche (`woundsDealt`/`issue`/`location`/`attackKind`) voyage dans l'opsCtx pour les Conditions `si`.
    const contexte = (): OpsCtx => {
      const auteurId = ctx.lanceur?.id ?? auteurDeLEffet(actor, eff.source);
      const battle = get().battle;
      // L'échéance « fin du prochain Tour de l'auteur » se lit au Tour courant, pour les seuls effets qui la posent. CRB 021 l.63 ; CRB 021 l.199
      const tourDeLAuteur = flowPorteUneOp(eff.flow, (o) => 'jusquALaFinDuProchainTour' in o && !!o.jusquALaFinDuProchainTour) && tientLeTour(battle, auteurId);
      const hull = battle && eff.on === 'sonVehicule' ? vehiculeDeLActeur(battle.combatants, actor, cat) : undefined;
      const horsDuTour = trigger === 'onCombatStart' || trigger === 'onRoundStart' || trigger === 'onRoundEnd';
      return { catalogue: cat, idNeuf: get().forgerUnId, resolveTrapping, caster: ctx.lanceur ?? actor, ...(hull ? { hull } : {}), ...(horsDuTour ? { horsDuTour } : {}), ...(ctx.victim ? { victime: ctx.victim } : {}), auteurId, round: ctx.round ?? battle?.round, now: ctx.now ?? get().gameTime, ...(ctx.auFeuDuCamp ? { auFeuDuCamp: true } : {}), tourDeLAuteur, ...(trigger === 'onTurnStart' ? { tourQuiSOuvre: true } : {}), issue: ctx.issue, source: eff.source, causeDeLEvenement: ctx.cause, woundsDealt: ctx.woundsDealt, blessuresRecues: ctx.blessuresRecues, indice: ctx.indice, stacks: ctx.stacks, pertesDeFinDeRound: ctx.pertesDeFinDeRound, engagedAdvantageGap: gap, engagedAdvantageLead: lead, affliction: ctx.affliction, cibleEnVue: cibleEnVueDeLInstance(), location: ctx.location, emplacement: ctx.emplacement, ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}), jet: ctx.jet, attackKind: ctx.attackKind, matiereAdverse: ctx.matiereAdverse, contactDuCorps: ctx.contactDuCorps, groupeAdverse: ctx.groupeAdverse, mainAdverse: ctx.mainAdverse, weapon: ctx.weapon, startleCause: ctx.startleCause, aBougeOuAgi, elanEnJeu: ctx.elanEnJeu, typesDesDegats: ctx.typesDesDegats, armeVisee: ctx.armeVisee, ...(ctx.objetUtilise === undefined ? {} : { objetUtilise: ctx.objetUtilise, objet: ctx.objetUtilise, crew: battle?.combatants }), sortDissipe: ctx.sortDissipe, ...(ctx.onLacher ? { onLacher: ctx.onLacher } : {}), alliesAuContact, ...campAdvantageHooks(get),
        ...(ctx.defenses ? { defenses: ctx.defenses } : {}),
        ...(ctx.actif ? sortDeLEffet(ctx.actif) : {}),
        ...(ctx.sort && flowLitLaCondition(eff.flow, 'sortEnJeu') ? ctx.sort() : {}),
        origineDuCoup: trigger === 'onCrit' || trigger === 'onCritSubi' ? 'critique'
          : ctx.attackType || trigger === 'onHit' || trigger === 'onHitTaken' || trigger === 'onToucheMalgreLaDefense' ? 'attaque' : undefined,
        ...(ctx.set ? { ...crochetsDeCorruption(get, ctx.set), ...crochetsDeBlessure(get, ctx.set), ...crochetDeLOccupant(get, ctx.set) } : {}),
        ...(ctx.onCorruptionExposure ? { onCorruptionExposure: ctx.onCorruptionExposure } : {}),
        // Tampon de ré-entrance : l'issue d'un sous-Test (FM de palier 2 des Crampes, MSRC 56 l.13) routé en cascade
        // ne se joue pas (son étape porte `meta.issueTue`, cf. resolveFlowTest/commitStep).
        ...(ctx.test ? { issueTue: true } : {}) };
    };
    if ('demande' in ciblage) {
      if (ctx.exercices) ctx.exercices.n++;
      ouvrirLeDeDuCiblage(garanti(ctx.set, actor.id, 'store où ouvrir le dé du ciblage'), actor, eff, contexte(), ciblage, ctx.victim?.id);
      continue;
    }
    for (const t of ctx.set ? hebergerLesCibles(get, ctx.set, ciblage.cibles) : ciblage.cibles) {
      if (ctx.exercices) ctx.exercices.n++;
      if (eff.acte && !estOffert(eff)) payerLActe(etat, actor, eff.acte, cat);
      if (frappes && ctx.set) {
        const flowCtx = contexte();
        const [freeAttack, label] = [{ key: frappes.key }, nomDeSource(flowCtx)];
        enfilerAuJournal(get, ctx.set, lines.splice(0), t.id);
        if (comptePorteursDeSuite(get()) > frappes.porteurs) confierLaSuite(ctx.set, [{ verbe: 'reprendreFlowDeCombat', flow: flowOffert(eff), cibleId: t.id, ctx: porterOpsCtx(flowCtx), label, freeAttack }]);
        else runCombatFlow({ get, set: ctx.set, target: t, caster: actor, label, opsCtx: flowCtx, freeAttack }, flowOffert(eff));
        continue;
      }
      lines.push(...exercerSurLaCible(get, ctx.set, t, jeteur ?? ctx.lanceur ?? actor, ciblage.eff, { ...contexte(), ...(jeteur ? { caster: jeteur, auteurId: jeteur.id } : {}) }, ctx.deferInteractiveTest, ctx.enLigne));
    }
  }
  return lines;
}

/** Joue `eff` de `actor` sur sa cible `t`, dans le contexte `flowCtx` ; une cible tirée au hasard est d'abord nommée. */
export function exercerSurLaCible(
  get: Get, set: SetFn | undefined, t: Combatant, actor: Combatant, eff: TriggeredEffect, flowCtx: OpsCtx, deferInteractiveTest?: boolean, enLigne?: boolean,
): EntreeDuJournal[] {
  const designee = typeof eff.on === 'object' && 'near' in eff.on && eff.on.auHasard
    ? [ligneDeDesignation(actor, { id: t.id, label: nomDe(t) }, flowCtx)] : [];
  // Flow PORTANT un nœud `test` (à n'importe quelle profondeur — top-level Mâchoires, ou enfoui sous
  // `si`/`sequence` : Venin/Hurlement/2 enchants) routé vers la voie cadence-aware (héros manuel → cascade
  // influençable ; ennemi/auto → inline) plutôt qu'avalé silencieusement — seulement si l'appelant
  // fournit `set`. Un Flow `test` non routé (pas de `set`) atteindrait
  // `runPureFlowLines`, qui LÈVE (jamais de branche succès muette).
  if (flowHasTest(eff.flow)) {
    // Test de FIN DE ROUND (`deferInteractiveTest`, posé par le hook `end-of-round` : la cascade n'est
    // pas encore ouverte) : un porteur SURFACÉ (`surfaceOf` — un siège humain QUELCONQUE le tient,
    // cadence manuelle) est COLLECTÉ par `collectHeroRoundEndUpkeep` (on saute ici), comme l'offre `optional`, que
    // `ciblesDeLEffet` n'admet qu'au porteur qui la tranche ; personne au pilotage / cadence auto → résolu INLINE (lignes RENDUES → sinkées dans le journal comme les dégâts).
    // Prédicat MIROIR de celui du collecteur : le décaler d'un côté PERD le Test (ni différé ni collecté)
    // ou le DOUBLE (inline + étape).
    if (deferInteractiveTest) return eff.optional || surfaceDuJet(get, t.id) ? designee : [...designee, ...resoudreSansRouteur(t, actor, eff.flow, flowCtx, get, set)];
    // Le gain et l'entretien des États confient leur suite à la cascade pendant le Test.
    // Les effets opt-in passent par le même Flow de choix.
    if (set && !enLigne) {
      routeTriggeredTest(get, set, t, actor, flowOffert(eff), flowCtx, eff.trigger === 'onGainCondition' || eff.trigger === 'onEtatPsychologique' || eff.trigger === 'onRoundEnd' || eff.trigger === 'onHorloge', estOffert(eff) ? eff.acte : undefined);
      return designee;
    }
    return eff.optional ? designee : [...designee, ...resoudreSansRouteur(t, actor, eff.flow, flowCtx, get, set)];
  }
  // Témoin figé (`figerLEvenement`), op IMPURE (`zone`…), à DÉ (`rollThreshold`…) ou à CHOIX : le walker de COMBAT relit le
  // témoin par son id, résout l'op par son crochet ou ouvre son dé à la porte, le chemin pur l'avalerait. Son journal
  // part dans la file différée (`enfilerAuJournal`), drainée par l'émetteur.
  if (set && brancheDuWalkerDeCombat(eff.flow)) {
    runCombatFlow({ get, set, target: t, caster: actor, label: nomDeSource(flowCtx), opsCtx: flowCtx }, eff.flow);
    return designee;
  }
  return [...designee, ...dansUnEvenement(() => runPureFlowLines(t, actor, eff.flow, flowCtx, faitsDuLieu(get)))];
}

/** Les `declenches` des sorts lancés dont dépend l'événement que vit `actor` : celui qui le cause (`ctx.cause`) et ceux qui
 *  tiennent un pion de ses États (`sortsDesEtatsDe`), une fois par lanceur, au DR de leur lancer ; ce que cause un État dû à un
 *  sort, ce sort le cause. EDOC 104 l.52, l.78, l.171 ;
 *  VDM 63 l.267 */
function declenchesDesSorts(get: Get, actor: Combatant, trigger: EffectTrigger, ctx: TriggerCtx, cat: Catalogue): EntreeDuJournal[] {
  const parEtat = sortsDesEtatsDe(actor);
  const candidats = [...(ctx.cause?.lancer ? [ctx.cause] : []), ...parEtat.flatMap(([, sorts]) => sorts)];
  const dusA = (etat: string, sort: EffectSource): boolean => parEtat.some(([id, sorts]) => id === etat && sorts.some((s) => memeLancer(s, sort)));
  const lancers = candidats.filter((s, i) => candidats.findIndex((autre) => memeLancer(autre, s)) === i);
  return lancers.flatMap((sort) => {
    const effets = entreeDe('spells', sort.id, cat)?.declenches?.filter((e) => e.trigger === trigger);
    if (!effets?.length || !sort.lancer) return [];
    const cause = ctx.cause?.kind === 'etat' && dusA(ctx.cause.id, sort) ? sort : ctx.cause;
    return applyTriggeredEffects(get, actor, withSource(effets, sort), trigger, { ...ctx, cause, lanceur: porteurParId(get(), sort.lancer.parId), drDIncantation: sort.lancer.dr });
  });
}

/** `arme` sans le poison qui l'enduit, d'une seule dose, quand il en faut plus à `victime`. ADE II 12 l.106 */
const armeSurSaVictime = (arme: Weapon, victime: Combatant, cat: Catalogue): Weapon =>
  (arme.onHitEffects?.length && dosesPourUnEffet(victime, cat) > 1 ? { ...arme, onHitEffects: arme.onHitEffects.filter((e) => !usageDePoison(e.flow)) } : arme);

/**
 * DISPATCHER UNIQUE des effets déclenchés de `actor` pour un `trigger` — SOURCE UNIQUE, sans code
 * spécifique par KIND d'entité ni par trigger. Réunit TOUTES les sources d'effets portées par le
 * combattant : Traits, Talents, Atouts d'arme (`sourcesHorsStatut`) ET États (`fireConditionEffects`, qui
 * apporte le `stacks` de chaque État). Maladies et Mutations portent AUSSI leurs propres `effects`
 * (symptômes actifs ; `mutations.json` résolu au registre) — énumérés par `effectSourcesOf` comme
 * les autres, sans chemin dédié. Ajouter une source =
 * l'AJOUTER ICI, jamais un nouveau chemin de dispatch. (Effets propres à une MANŒUVRE = scoped à son
 * profil via `applyFreeAttackEffects`.)
 */
export function fireTriggers(get: Get, actor: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  const etat = get();
  const cat = catalogueDu(etat);
  const lines = effectsOf(actor, objetDuNarratif(etat.campaignNarratif, cat), ctx.weapon && ctx.victim ? armeSurSaVictime(ctx.weapon, ctx.victim, cat) : ctx.weapon, cat)
    .flatMap(({ effects, actif }) => (effects.some((e) => e.trigger === trigger)
      ? applyTriggeredEffects(get, actor, effects, trigger, { ...ctx, actif, ...(actif?.drDIncantation === undefined ? {} : { drDIncantation: actif.drDIncantation }) }) : [])); // VDM 63 l.267
  lines.push(...declenchesDesSorts(get, actor, trigger, ctx, cat));
  lines.push(...fireConditionEffects(get, actor, trigger, ctx)); // États dispatchés EXACTEMENT comme Traits
  lines.push(...firePsychEffects(get, actor, trigger, ctx)); // états PSY (Frénésie…) — MÊME folding générique
  return lines;
}

/** Garde de RÉ-ENTRANCE de `jouerLIssueDuTest` : un Test résolu PENDANT le traitement (le FM de palier 2 des Crampes,
 *  MSRC 56 l.13) ne joue pas la sienne. Drapeau MODULE (le traitement est synchrone : pose→fireTriggers→dépose). */
let issueEnCours = false;

/** Reset du drapeau de ré-entrance `issueEnCours` pour le point de reset CANONIQUE des singletons de test
 *  (`src/test-setup.ts`, `isolate:false`).
 * @internal
 */
export function resetIssueDuTest(): void { issueEnCours = false; }

/**
 * ÉMETTEUR UNIQUE de l'issue d'un Test du porteur (`DECLENCHEURS_DE_L_ISSUE_D_UN_TEST`) : `onOwnTestPassed` s'il est
 * réussi, `onOwnTestFailed` sinon ; un statu quo n'est ni l'un ni l'autre. `issue`, celle du Test à son propre DR, que
 * lisent les paliers `slThreshold` ; `jet`, le Test joué. Garde-fous : (a) EARLY-OUT si
 * l'acteur est mort ou ne porte aucune source de ce déclencheur ; (b) RÉ-ENTRANCE : inerte si déjà en cours d'émission. La Colère d'un
 * Test de Prière se joue hors de ces deux garde-fous (`jouerLaColereDuTest`), dès que `set` est fourni, et un Test opposé perdu
 * finit la Chanson de marin du porteur (`endShanty`). LDB 40 l.36, l.46 ; MDG 39 l.38. `actor` : le Combatant ou son id. CADENCE-AWARE : `set` fourni ⇒ un
 * sous-Test est routé (héros → modale influençable ; PNJ → inline) ; absent, ou `enLigne` ⇒ inline. La ré-entrance tient dans les deux
 * cadences (drapeau module pour l'inline synchrone, tampon `issueTue` sur l'étape de cascade).
 */
export function jouerLIssueDuTest(
  get: Get, actor: Combatant | string, opts: IssueDuTest & { set?: SetFn; enLigne?: true },
): EntreeDuJournal[] {
  const a = typeof actor === 'string' ? porteurParId(get(), actor) : actor;
  if (!a || a.dead) return [];
  const chant = opts.oppose === 'perdu' ? endShanty(get, a) : [];
  const colere = opts.set && viseLeTest(TEST_DE_PRIERE, opts.jet.teste, catalogueDu(get()))
    ? tablesPosees().jouerLaColereDuTest(get, opts.set, a, { de: opts.de, maladresse: opts.de !== null && isFumble(opts.de, opts.issue.reussi), peche: opts.peche }) : [];
  const auLieu = opts.set && opts.de !== null && !opts.contrecoupJoue
    ? tablesPosees().jouerLeDeAuLieu(get, opts.set, a, { roll: opts.de, reussi: opts.issue.reussi, jet: opts.jet }) : []; // EDO 21 l.25

  const etat = get();
  const cat = catalogueDu(etat);
  const { teste } = opts.jet;
  lancerLesDureesEnAttente(a, teste.characteristic ?? entreeDe('skills', teste.skill?.id, cat)?.characteristic);
  if (issueEnCours || opts.tue || opts.statuQuo) return [...colere, ...auLieu];
  const trigger = opts.issue.reussi ? 'onOwnTestPassed' : 'onOwnTestFailed';
  if (!effectSourcesOf(a, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat, trigger).length) return [...chant, ...colere, ...auLieu];
  issueEnCours = true;
  try {
    const ctx = { issue: opts.issue, test: opts.jet, set: opts.set, enLigne: opts.enLigne };
    return [...chant, ...colere, ...auLieu, ...(opts.issue.reussi ? fireTriggers(get, a, 'onOwnTestPassed', ctx) : fireTriggers(get, a, 'onOwnTestFailed', ctx))];
  } finally {
    issueEnCours = false;
  }
}

/** ÉMETTEUR UNIQUE du gain de Corruption de `c`, en combat comme hors combat (`gainCorruption`), et de celui que l'`auteur` lui a provoqué.
 *  HEPG 16 l.23 ; EDOC 084 l.167 */
export const jouerLeGainDeCorruption = (get: Get, set: SetFn, c: Combatant, auteur?: Combatant): EntreeDuJournal[] =>
  entreesDe(get, set, () => [...fireTriggers(get, c, 'onGainDeCorruption', { set }), ...(auteur ? fireTriggers(get, auteur, 'onCorruptionProvoquee', { set }) : [])]);

/** ÉMETTEUR UNIQUE d'`onDepouille` : `pilleur` vient de prendre sur le `corps` d'un mort, au nom du lanceur du Sort qui le garde.
 *  VDM 57 l.179 */
export function jouerLaDepouille(get: Get, set: SetFn, corps: Combatant, pilleur: Combatant): EntreeDuJournal[] {
  const garde = corps.dead && corps.activeEffects?.find((e) => e.effects?.some((x) => x.trigger === 'onDepouille'));
  if (!garde) return [];
  const lancer = lancerDe(garde), lanceur = lancer && porteurParId(get(), lancer.casterId);
  return entreesDe(get, set, () => fireTriggers(get, corps, 'onDepouille', { set, victim: pilleur, ...(lanceur ? { lanceur } : {}) }));
}

/** ÉMETTEUR UNIQUE du trigger `onBoisson` : `buveur` boit de l'alcool, avant le Test que ce verre lui demande. DPG 21 l.127 */
export const fireBoisson = (get: Get, buveur: Combatant): EntreeDuJournal[] => fireTriggers(get, buveur, 'onBoisson', {});

/** Les ops `ops` sont-elles celles d'un verre d'alcool, dont l'Ivresse se joue à un Test ? LDB 09 l.473 */
export const estUnVerre = (ops: readonly GameOp[] | undefined): boolean => !!ops?.some((o) => o.op === 'intoxicate' && !o.ivre);

/** ÉMETTEUR UNIQUE de l'issue décidée d'un Test clos du porteur `actorId` : les effets de la seule entité `de` dont vient
 *  l'usage. HEPG 17 l.21 */
export function jouerLIssueChoisie(get: Get, set: SetFn, actorId: string, de: CodexTarget): EntreeDuJournal[] {
  const etat = get();
  const c = porteurParId(etat, actorId);
  if (!c) return [];
  const cat = catalogueDu(etat);
  const source = effectSourcesOf(c, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat)
    .find(({ effects: [{ source: s }] }) => !!s && CATEGORY_BY_SOURCE_KIND[s.kind] === de.category && s.id === de.id);
  return source ? applyTriggeredEffects(get, c, source.effects, 'onIssueChoisie', { set, stacks: source.stacks }) : [];
}

/** ÉMETTEUR UNIQUE du délit que commet `c` (`commettre`, `noyau/justiceFlow.ts`), ou dont il répond : l'attaque d'un porteur d'État
 *  à `delitDeLeFrapper`, à son auteur et à celui de l'État (`jouerLesDelitsDuCoup`). GF p.120 ; LDB 43 l.281 */
export const jouerLeDelit = (get: Get, set: SetFn, c: Combatant): EntreeDuJournal[] =>
  entreesDe(get, set, () => fireTriggers(get, c, 'onDelit', { set }));

/** Les délits du coup de l'attaquant sur une cible que `vulnerable` (`auteursDeSaVulnerabilite`) livrait à lui : le sien, puis
 *  celui de chaque auteur, `emettre` recevant ses lignes et qui l'a commis. LDB 43 l.281 */
export function jouerLesDelitsDuCoup(get: Get, set: SetFn, attaquantId: string, vulnerable: readonly (string | null)[], emettre: (lignes: EntreeDuJournal[], id: string) => void): void {
  for (const id of new Set(vulnerable.length ? [attaquantId, ...vulnerable] : [])) {
    const delinquant = inBattleId(get().battle, id ?? undefined);
    if (delinquant) emettre(jouerLeDelit(get, set, delinquant), delinquant.id);
  }
}

/** Joue `emettre` sur le membre `heroId` relu de l'état, ses lignes au journal, et propage ce qu'il a changé. */
export function accomplirLActe(get: Get, set: SetFn, heroId: string, emettre: (heros: Combatant) => EntreeDuJournal[]): void {
  const heros = actorIn(get(), heroId);
  if (!heros) return;
  const lignes = emettre(heros);
  set(touchActors(get()));
  if (lignes.length) get().ecrireAuJournal(lignes);
}

/** ÉMETTEUR UNIQUE d'un acte admis (`passe`), celui de `c` (`auteurDeLActe`), par lequel `porteur` s'en prend à `victime`, à sa résolution. LDB 40 l.25-31 */
export const jouerLAgression = (get: Get, set: SetFn, _passe: LaissezPasser, porteur: Combatant, victime: Combatant): EntreeDuJournal[] => {
  const c = auteurDeLActe(get().battle, porteur, catalogueDu(get()));
  accomplirEnConscience(c, victime);
  return [...fireTriggers(get, c, 'onAgression', { victim: victime, set }), ...fireTriggers(get, victime, 'onAgresse', { victim: c, set })];
};

/** ÉMETTEUR UNIQUE des objets `objets` que `c`, admis (`passe`), vient de porter ou de prendre en main. LDB 40 l.25-31 */
export const jouerLePort = (get: Get, set: SetFn, _passe: LaissezPasser, c: Combatant, objets: readonly ItemInstance[]): EntreeDuJournal[] => {
  accomplirEnConscience(c, undefined);
  return fireTriggers(get, c, 'onPort', { objets, set });
};

/** ÉMETTEUR UNIQUE de l'Activité `activite` que `c` vient d'accomplir. LDB 40 l.25-31 */
export const jouerLActivite = (get: Get, set: SetFn, c: Combatant, activite: string): EntreeDuJournal[] => fireTriggers(get, c, 'onActivite', { activite, set });

/** ÉMETTEUR UNIQUE de l'Augmentation de `caracteristique` que `c` vient d'acheter. MDG 51 l.71-73 */
export const jouerLAugmentation = (get: Get, set: SetFn, c: Combatant, caracteristique: CharKey): EntreeDuJournal[] => fireTriggers(get, c, 'onAugmentation', { caracteristique, set });

/** CŒUR GÉNÉRIQUE du folding des STATUTS portés (États OU psy) : applique les `effects` de
 *  chaque statut pour `trigger`, avec son nombre de pions (`stacks`). SOURCE UNIQUE — `fireConditionEffects`
 *  et `firePsychEffects` y délèguent (zéro copie du cœur `applyTriggeredEffects`). Le `[...snapshot]` côté
 *  appelant protège l'itération d'une auto-dissipation (`removeCondition`/`endPsych`) qui mute la collection. */
function fireStatusEffects(
  get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx,
  statuses: { effects?: TriggeredEffect[]; stacks: number; affliction?: PsychAffliction; condition?: true }[],
): EntreeDuJournal[] {
  const finDeRound = trigger === 'onRoundEnd'; // CRB 042 l.11, l.13
  const jouer = (): EntreeDuJournal[] => statuses.flatMap((s) => (s.effects?.length
    ? applyTriggeredEffects(get, c, s.effects, trigger, { ...ctx, stacks: s.stacks, ...(s.affliction ? { affliction: s.affliction } : {}), ...(s.condition && finDeRound ? { pertesDeFinDeRound: true } : {}) }) : []));
  // Les États qui partagent une perte de fin de Round n'en font qu'une. CRB 042 l.11, l.13
  return finDeRound && statuses.some((s) => s.condition) ? dansUnEvenement(jouer) : jouer();
}

export function fireConditionEffects(get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  return fireStatusEffects(get, c, trigger, ctx, sourcesDEtats(c, catalogueDu(get())).map((s) => ({ effects: s.effects, stacks: s.stacks ?? 1, ...(s.condition ? { condition: s.condition } : {}) })));
}

/**
 * Déclenche les `effects` data-driven des états PSYCHOLOGIQUES portés par `c` (leurs fins, LDB 21 l.19, l.35,
 * l.39, l.48), une instance ciblée avec son `affliction`. MÊME cœur que les États (`fireStatusEffects`) ; la donnée
 * vit dans `psychology.json`. Inerte tant que `psychState` ne porte aucun type doté d'`effects`.
 */
export function firePsychEffects(get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  return fireStatusEffects(get, c, trigger, ctx, sourcesPsychologiques(c, catalogueDu(get())).map((s) => ({ effects: s.effects, stacks: s.stacks ?? 1, affliction: s.affliction })));
}

/** Effets AUTHORÉS d'une MANŒUVRE, tagués de leur manœuvre source (`withSource`) — SOURCE UNIQUE des
 *  deux entrées : le chemin de mêlée FREE (`applyFreeAttackEffects`) et la résolution de manœuvre
 *  (`applyManeuverEffects`, qui tient déjà la `def`). L'identité de l'entité voyage donc dans l'`OpsCtx`
 *  jusqu'aux `ActiveEffect` posés ET jusqu'à l'enjeu d'un Test qu'elle exige (#1262 V2 L6d). */
export function maneuverEffects(def: { id: string; effects?: TriggeredEffect[] }): TriggeredEffect[] {
  return withSource(def.effects ?? [], { kind: 'manoeuvre', id: def.id });
}
