/** Les Tests subis : bande, prise de zone, État gagné et Blessures perdues. */
import { garanti } from '../../lib/garanti';
import { lancerDe, type EffetsRetires } from '../../engine/dispel';
import { nomDe } from '../../engine/nom';
import { estJete, hydrateTR } from '../../engine/tests';
import { issueDeTest, type IssueDeTest } from '../../engine/issueDeTest';
import { removeActiveEffects } from '../../engine/conditions';
import { type FaitsDeLaPose, stacks } from '../../engine/pionsDEtat';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { auteurDeLEffet, type ContexteDOps, type OpsCtx } from '../../engine/ops/contexte';
import { requiredTerrains } from '../../engine/ops/passifs';
import { nomDeSource, sourceDuLot, type Applique } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { clearEngagementOf } from '../../engine/engagement';
import { mirrorPools } from '../../engine/advantagePool';
import { type ActiveEffect, type Combatant } from '../../engine/types';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { optionDOffice, EMPTY_FLOW, type ActeReconnu, avecLeContexteDEtat } from '../../engine/flowCore';
import { contreLIncantation } from '../../engine/marcheDuFlux';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { combatConditionCtx } from './flowEval';
import type { Get, Set as SetFn } from '../flowTypes';
import type { TestDeScene } from '../pendings/test';
import { openSkillTest } from '../effets/testDuFlux';
import { porterOpsCtx, ctxRepris, desDeLaGrappe, groupeDe } from '../effets/ops';
import { drainPendingLog, enfilerAuJournal } from '../effets/journal';
import { brancheDeLEtape } from '../effets/branches';
import { MAIN_RENDUE } from '../effets/marche';
import { perdreLesSoins } from '../effets/soins';
import { openWaterExposure } from '../effets/exposition';
import { placeCombatant, terrainSousLeCorps } from '../monde/spawn';
import { terrainEntree } from '../monde/terrain';
import { ev, journaliser, type CombatEvent } from '../combatLog';
import { alliesDuHeros } from '../compagnies';
import { poursuivreLeFranchissement, reposerLeSuspendu } from '../combatPlacement';
import type { PriseDeZone } from '../monde/zones';
import { refuserGeste } from '../refusVisible';
import { agressionDe, consentir } from '../infraction';
import { ancreDeLaCascade } from '../sequenceOuverte';
import { oppositionDeLEtape } from '../jetDeLEtape';
import { surfaceDuJet, surfaceOf } from '../surfaceDesJets';
import { pousseSi } from '../bandes';
import { choiceStep } from '../rollSeam';
import { offreDesOptions, optionPrise, ouiOuNon } from '../noeudDeChoix';
import { conditionsTenues } from '../soldeDuJet';
import { faitsDuLieu } from '../faitsDuLieu';
import { type BuiltCascadeStep } from '../stepBrand';
import { figerLEvenement, effectSourcesOf, type TriggerSource, prendreLActe, ciblesDeLEffet, sortDeLEffet } from '../triggeredEffects';
import { exercerSurLaCible, ouvrirLeDeDuCiblage } from '../declenchement';
import { emitCombatEvent } from '../combatEvents';
import { inBattleId, actorIn, coqueParId, rencontreEngagee, porteurParId, acteursEnJeu } from '../monde/combatants';
import { decorVise } from '../monde/decorVise';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { fluxDEnvers, personnesConnues, sontAmis } from '../personneChoisie';
import { acquerirLeTrait, poserLeTraitAcquis } from '../cibleAcquise';
import { ciblePsyLue } from '../../engine/psych/ciblage';
import { ciblesDeTrauma, TRAITS_DE_TRAUMA } from '../../engine/psych/ciblesAcquises';
import { touchActors } from '../combatOrParty';
import { partagerLaChance } from '../reserveCommune';
import { largeurDeLEtendue } from '../monde/combatGeometry';
import { CIBLE_CHOISIE_KIND } from '../targetingHolder';
import { revenirEnJeu } from '../retraitDuJeu';
import { payerLePrix, prixDeLEtape } from '../bourseFlow';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { confierLaSuiteDeLEtape } from './attaque';
import { coupEnCours } from './defense';
import { adversaireAuContact, resolveFreeAttacks } from './gratuites';
import { interrompreParUnEtat } from './focalisation';
import { confierALaPerte } from './effetsDuCoup';
import { endShanty } from '../finDuChant';
import { subirEnSelle } from './desarconnement';
import { lacherPrise } from './paroi';
import { entreeDeConsequencePerdue, entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import {
  applyTriggeredTestBranch,
  detailDeLOffre,
  eprouves,
  faitsDeLaGratuite,
  jouerLaDesignation,
  jouerLaRepartition,
  releverLaMain,
  roundSuivant,
  runCombatFlow,
  suiteDEtape,
} from './triggeredTest';
import {
  type ExecCtx,
  issueDeLEtape,
  jetAuDRNet,
  jetDeLAuteurOppose,
  simpleBatchTestStep,
  simpleTriggeredTestStep,
  withDerivedStake,
} from './jetDuTestDeclenche';
import {
  agressesDuGroupe,
  ciblesADesigner,
  jouerContreLesDesignes,
  ligneDeDesignation,
  ouvrirLaDesignation,
  payerLeCout,
  PERSONNE_D_AUTRE,
  quantiteLiee,
  refusDuCout,
  repartitionSuivante,
  roundOppose,
} from './choixDuFlux';

/** Étapes de cascade des Tests de FIN DE ROUND en DONNÉES pour un porteur SURFACÉ (un siège humain QUELCONQUE le
 *  tient ; la cadence se juge à l'appelant, `collectHeroRoundEndUpkeep`) : pour chaque SOURCE d'effets déclenchés
 *  (États : récupération d'Empoisonné/Brisé LDB 16 ; TALENTS : Contrôle de la
 *  Frénésie LDB 10 ; Traits/psy demain) dont un `effects: onRoundEnd` porte un nœud `test`, une étape
 *  INFLUENÇABLE bâtie depuis la MÊME donnée (`simpleTriggeredTestStep`) que la voie inline (ennemi/auto)
 *  et la voie hors-combat. GÉNÉRIQUE (aucune entité nommée). Un effet OPT-IN (`optional`, RAW « Vous
 *  pouvez… ») devient une étape de CHOIX `choixDeclenche` (Oui → le Test est poussé par l'applier ;
 *  Renoncer par défaut), émise APRÈS les Tests obligatoires (du plus mécanique au plus optionnel).
 *  `after` vide : un Test de fin de Round est top-level. Jumeau du dispatcher (`effectSourcesOf` —
 *  MÊME énumération que `fireTriggers`, qui a lui SAUTÉ ces porteurs via `deferInteractiveTest`) ; `sources` la
 *  restreint, celle de l'Inconscient à ses États. LDB 16 l.74-76 */
export function collectRoundEndTestSteps(get: Get, c: Combatant, sources?: readonly TriggerSource[]): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  const optional: BuiltCascadeStep[] = [];
  const etat = get();
  const { catalogue: cat } = etat;
  // `ConditionCtx` de combat, aux mêmes faits (`faitsDuLieu`) que la voie inline, pour évaluer GATE et difficulté DYNAMIQUE (algèbre fermée : ni `allieAuContact`).
  const ccDuPorteur = combatConditionCtx(c, { caster: c, catalogue: cat, round: etat.battle?.round }, faitsDuLieu(get));
  for (const src of sources ?? effectSourcesOf(c, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat)) {
    const relaye = src.actif?.drDIncantation !== undefined ? { drDIncantation: src.actif.drDIncantation } : {};
    for (const declare of src.effects) {
      if (declare.trigger !== 'onRoundEnd' || declare.flow.kind !== 'test') continue;
      const eff = figerLEvenement(etat, c, declare);
      if (eff?.flow.kind !== 'test') continue;
      const cc = { ...ccDuPorteur, ...relaye, source: eff.source };
      const ft = contreLIncantation(avecLeContexteDEtat(eff.flow, cat).test, cc);
      if (!resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat }).joue) continue; // gate fermée (Brisé caché/Engagé ; pas en Frénésie) → pas d'étape
      if (eff.optional) {
        // « Vous pouvez… » : étape de CHOIX (applier générique `choixDeclenche`) — le Oui pousse le
        // Test influençable dans la MÊME cascade (runCombatFlow → resolveFlowTest, liveMerge).
        const prompt = ft.label ?? src.label;
        const { options, optionsDuChoix } = offreDesOptions(ouiOuNon(eff.flow).map((option) => ({ option })), cat);
        const choix = choiceStep({
          id: `choixDeclenche-${c.id}-${prompt}`, kind: 'choixDeclenche', actorId: c.id,
          icon: 'interface/reflexion', label: dataLabel(prompt),
          options: options.map((o, i) => ({ ...o, ...detailDeLOffre(c, i === options.length - 1, optionsDuChoix[i].flow, cc, eff.acte, cat) })),

          defaultChoice: 'non',
          // ENTITÉ PORTEUSE (ids) : le OUI ouvre LE Test — il en dérive son enjeu (#1262 V2 L6d).
          meta: { differeLaSuite: true, optionsDuChoix, after: EMPTY_FLOW, opsDeCtx: porterOpsCtx({ idNeuf: etat.forgerUnId, caster: c, auteurId: auteurDeLEffet(c, eff.source), ...relaye, ...(eff.source ? { source: eff.source } : {}), ...(src.actif ? sortDeLEffet(src.actif) : {}) }) },
        });
        pousseSi(optional, choix);
        continue;
      }
      // L'ENTITÉ SOURCE voyage dans le `meta` (déjà estampillée par `withSource`) : c'est la
      // coordonnée `entryId` du contrat d'enjeu (#1117) — le renvoi d'un Test déclenché doit viser
      // l'État/le Trait/le Talent/le symptôme qui l'exige, jamais une fiche générique. C'est AUSSI
      // l'entité dont l'étape DÉRIVE son enjeu quand la donnée n'en déclare pas (#1262 V2 L6d).
      const step = simpleTriggeredTestStep(c, withDerivedStake(ft, eff.source, cat), cc, { onSuccess: eff.flow.reussite, onFail: eff.flow.echec }, EMPTY_FLOW, conditionsTenues(etat),
        { opsDeCtx: porterOpsCtx({ idNeuf: etat.forgerUnId, caster: c, auteurId: auteurDeLEffet(c, eff.source), ...relaye, ...(eff.source ? { source: eff.source } : {}), ...(src.actif ? sortDeLEffet(src.actif) : {}) }) }, cat, etat.battle);
      pousseSi(steps, step);
    }
  }
  return [...steps, ...optional];
}

/** Joue sur `c`, à la cadence de jet (`runCombatFlow`), le Flow d'expiration (`flowAtExpiry`) de chaque effet de
 *  `echus` : collecteur UNIQUE de tout retrait qui achève un effet — frontière de Round (`tickDurations`,
 *  `resolvePlusExtension`) en combat comme hors combat, purge d'horloge (`purgeClockEffects`), Dissipation
 *  (`dissipateSpell`, qui `dissipe`), levée (`leverLEffetDurable`). Son lanceur est celui du Sort, à défaut `c`. Rend le
 *  journal de ces fins (`drainPendingLog`), que l'appelant verse après le fait de fin d'effet. Une allégeance finie lève les
 *  liens de `c` avec le camp qu'il retrouve. #6043 ; LDB 46 l.163 ; LDB 13 l.169-171 ; AA 84 l.11-13 */
export function jouerLesFinsDEffet(get: Get, set: SetFn, c: Combatant, echus: readonly ActiveEffect[], dissipe = false, ensemble: readonly EffetsRetires[] = [{ porteur: c, echus: [...echus] }]): EntreeDuJournal[] {
  const { battle } = get();
  if (battle && echus.some((e) => e.allegeance)) {
    clearEngagementOf(battle.combatants.filter((o) => campOf(o) === campOf(c)), c.id);
    if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]);
  }
  const fins = echus.flatMap((e) => (e.flowAtExpiry && (dissipe || !e.surDissipation) ? [{ e, flow: e.flowAtExpiry }] : []));
  quitterSonTerrain(get, set, c, echus);
  const partage = [...revenirEnJeu(get, set, c, echus), ...partagerLaChance(ensemble, acteursEnJeu(get()), get().catalogue)]; // LDB 48 l.157
  if (!fins.length) return partage;
  const { scene, catalogue } = get();
  for (const { e, flow } of fins) {
    const porteur = e.suspendu?.attire && battle ? inBattleId(battle, e.suspendu.parId) : undefined;
    if (battle && scene && porteur) reposerLeSuspendu(battle, scene, c, porteur, catalogue);
    jouerLeFlowDeLEffet(get, set, c, e, flow);
  }
  return [...partage, ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** Un effet d'`echus` ouvrait à `c` le terrain infranchissable (`offTerrainMod`) où il se tient, et rien d'autre ne le lui
 *  ouvre : ses drapeaux de position se reposent (`placeCombatant`), et il y est immergé. LDB 42 l.33 ; MSRC 53 l.7-9 */
function quitterSonTerrain(get: Get, set: SetFn, c: Combatant, echus: readonly ActiveEffect[]): void {
  const { scene, catalogue: cat } = get();
  const ouverts: readonly string[] = echus.flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'offTerrainMod' ? [o.terrain.id] : [])));
  if (!scene || !c.pos || !ouverts.length) return;
  placeCombatant(c, scene, c.pos, cat);
  const sol = terrainSousLeCorps(scene, c.pos, cat);
  if (!ouverts.includes(sol) || terrainEntree(sol, cat)?.walkable || requiredTerrains(c, cat, () => largeurDeLEtendue(scene, c.pos!)).includes(sol)) return;
  openWaterExposure(get, set, [c], { mode: 'immersion' });
}

/** Joue sur `c` le Flow `flow` que son effet `e` porte, au nom de cet effet et de son lanceur. */
function jouerLeFlowDeLEffet(get: Get, set: SetFn, c: Combatant, e: ActiveEffect, flow: Flow): void {
  const opsCtx: ContexteDOps = { label: e.label, origineDuCoup: e.origineDuCoup, ...(e.source ? { source: e.source } : {}), ...(e.sourceSpellId ? { sourceSpellId: e.sourceSpellId } : {}), ...(e.objetUid ? { objet: e.objetUid } : {}) };
  const lancer = lancerDe(e);
  const caster = (lancer && porteurParId(get(), lancer.casterId)) ?? c;
  runCombatFlow({ get, set, target: c, caster, label: e.label, opsCtx }, flow);
}

/** Ce que le porteur `id` subit après la relance que `e` lui a donnée (`freeReroll.cout`). EDOC 104 l.90 */
export function payerLaRelance(get: Get, set: SetFn, id: string, e: ActiveEffect): void {
  const cout = e.regimeDeRelance?.cout;
  const c = cout && porteurParId(get(), id);
  if (!c) return;
  jouerLeFlowDeLEffet(get, set, c, e, cout);
  journaliser(get, set, drainPendingLog(get, set).map((x) => x.entree), 'etat', { actorId: id });
}

/** Achève chaque effet dont le porteur a perdu l'État ou l'état psychologique qui le tenait (`ActiveEffect.tantQueEtat`, `tantQuePsych`),
 *  et joue sa fin (`jouerLesFinsDEffet`). L'invité n'a pas l'autorité du jeu. VDM 27 l.65 ; EDOC 084 l.84 */
export function acheverLesEffetsSansEtat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  for (const c of acteursEnJeu(get())) {
    const entrees: Applique = [];
    const echus = removeActiveEffects(c, (e) => (e.tantQueEtat !== undefined && !stacks(c, e.tantQueEtat)) || (e.tantQuePsych !== undefined && !c.psychState?.some((p) => p.type === e.tantQuePsych)), entrees, get().catalogue);
    if (!echus.length) continue;
    journaliser(get, set, [...entrees, ...jouerLesFinsDEffet(get, set, c, echus)], 'sort', { actorId: c.id });
    set(touchActors(get()));
  }
}

/**
 * Route un Test déclenché vers la séquence courante ou celle de sa situation. Un Test subi
 * indépendant s'ouvre en Test de scène, qui porte sa branche et la reprise par acteur.
 */
export function routeTriggeredTest(
  get: Get, set: SetFn, target: Combatant, actor: Combatant, flow: Flow, opsCtx?: OpsCtx,
  suiteEnCascade = false, acte?: ActeReconnu,
): void {
  const s = get();
  if (!suiteEnCascade && !rencontreEngagee(s) && !ancreDeLaCascade(s) && flow.kind === 'test' && target.camp === 'groupe' && surfaceOf(get, target.id)) {
    const cat = s.catalogue;
    const cc = combatConditionCtx(target, { ...opsCtx, catalogue: cat }, faitsDuLieu(get));
    // Un Test SUBI (effet déclenché : Venin, Hurlement, Crampes, zone franchie…) n'est pas soutenu —
    // LDB 12 l.197. Défaut de la VOIE, tri-état : la donnée peut le rouvrir (`noSupport:false`).
    // Enjeu DÉRIVÉ du porteur si la donnée n'en déclare pas (#1262 V2 L6d) — la modale HORS COMBAT dit
    // ce qui se joue exactement comme l'étape de cascade : même porte, même deux étages.
    const ft = { ...withDerivedStake(flow.test, opsCtx?.source, cat), noSupport: flow.test.noSupport ?? true };
    // L'étape porte le VOCABULAIRE de la branche (`target`/`caster`) : c'est lui qui, à la reprise,
    // envoie branche et continuation au marcheur d'ACTEUR (`reprendreTestSubi`) plutôt qu'à celui de
    // scène. Ids seuls, même prédicat que l'`extraMeta` de l'étape de cascade (`resolveFlowTest`,
    // `extraMeta`) : le lanceur n'entre que lorsqu'il DIFFÈRE du sujet. Le libellé de la source voyage
    // avec : la reprise la nomme comme la porte en combat (`nomDeSource`, ci-dessous).
    const subi = {
      ...(actor.id !== target.id ? { casterId: actor.id } : {}),
      ...(opsCtx?.label ? { label: opsCtx.label } : {}),
      ...(opsCtx?.source ? { source: opsCtx.source } : {}),
      ...(opsCtx?.auteurId !== undefined ? { auteurId: opsCtx.auteurId } : {}),
      ...(opsCtx?.drDIncantation !== undefined ? { drDIncantation: opsCtx.drDIncantation } : {}),
      ...(opsCtx?.drDOption !== undefined ? { drDOption: opsCtx.drDOption } : {}),
      ...(opsCtx?.franchissement ? { franchissement: opsCtx.franchissement } : {}),
      ...(opsCtx?.critiqueId ? { critiqueId: opsCtx.critiqueId, origineDuCoup: opsCtx.origineDuCoup, location: opsCtx.location } : {}),
      ...(opsCtx?.regenerable ? { regenerable: opsCtx.regenerable } : {}),
    };
    openSkillTest(get, set, ft, cc, flow.reussite, flow.echec, { actorId: target.id, issueTue: opsCtx?.issueTue, subi });
    return;
  }
  runCombatFlow({ get, set, target, caster: actor, label: nomDeSource(opsCtx), opsCtx, ...(acte ? { acte } : {}) }, flow);
}

/**
 * REPRISE de la branche d'un Test SUBI (`TestDeScene.subi`, posé par la porte ci-dessus) — le pendant
 * de la clôture `reprendreFlowDeCombat` (`combat/`) pour la modale de Test : la branche et
 * la continuation d'un Test SUBI parlent `target`/`caster`, vocabulaire que seul `runCombatFlow`
 * honore (sa `feuille` : `on === 'caster'` → lanceur, sinon cible). Le contexte est RECONSTRUIT depuis
 * `get()` par ids — jamais capturé : entre l'ouverture et la reprise il y a une modale, donc
 * potentiellement une save, un rechargement ou un relais coop. La source se nomme comme à la porte en
 * combat (`nomDeSource`).
 *
 * Sujet MORT ou introuvable : la branche n'est PAS jouée, et la conséquence perdue se DIT
 * (`entreeDeConsequencePerdue`, comme l'applier `operationsDe`). Lanceur irrésoluble : on retombe sur le sujet,
 * parité avec le combat (`applyTriggeredTestBranch` : `exec?.caster ?? c`).
 */
export function reprendreTestSubi(get: Get, set: SetFn, actorId: string, { subi, onSuccess, onFailure }: TestDeScene, issue: IssueDeTest): void {
  const { casterId, franchissement, ...gele } = subi ?? {};
  const label = nomDeSource(gele);
  const sujet = porteurParId(get(), actorId);
  if (!sujet || sujet.dead) {
    journaliser(get, set, [entreeDeConsequencePerdue(sourceDuLot(gele) ?? { libelle: dataLabel(label) }, 'cible')]);
    return;
  }
  const caster = (casterId ? porteurParId(get(), casterId) : undefined) ?? sujet;
  runCombatFlow({
    get, set, target: sujet, caster, label, opsCtx: { ...gele, issue },
  }, issue.reussi ? onSuccess : onFailure);
  if (franchissement) poursuivreLeFranchissement(get, set, franchissement, issue.reussi);
  // Les lignes de la branche partent dans la file différée (SOURCE UNIQUE des hooks profonds) ; leur
  // destination est choisie par le ROUTAGE UNIQUE `journaliser` (`combatLog.ts`, #1881), jamais par une
  // écriture nue de `battle.log` ici.
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/**
 * MÊME PORTE, N TESTEURS (#1657 B3-2) — `routeTriggeredTest` généralisé : un SEUL nœud `test` que N
 * porteurs subissent en même temps (le coup à l'ÉQUIPAGE d'un Critique de coque, MSRC 29 l.35 « Toute
 * personne présente sur le pont »). La forme MÉCANIQUE se DÉRIVE de la situation, elle ne se déclare
 * pas : les testeurs SURFACÉS (`surfaceOf` — un siège humain les tient) prennent UNE bande de N
 * rangées, une par siège (`simpleBatchTestStep`, possession posée par `bandStep`) ; les autres
 * (marins PNJ, cadence auto) passent par la voie INLINE de la porte (`runCombatFlow` →
 * `resolveFlowTest`), qui journalise. Le mono EST le cas N=1 — aucune seconde forme.
 *
 * Rend l'étape à INSÉRER (`undefined` si personne n'est surfacé) : la couture décide où elle atterrit
 * (combat → `pushCombatStep` ; voyage → `insert` de l'applier ou `pushStep(…, revealPurpose('travelDay', false))`), et
 * DRAINE elle-même les lignes inline (`drainPendingLog`) dans SON journal.
 */
export function bandeTriggeredTest(
  get: Get, set: SetFn, testeurs: Combatant[], node: Extract<Flow, { kind: 'test' }>, id: string, opsCtx?: OpsCtx,
): BuiltCascadeStep | undefined {
  const surfaces: Combatant[] = [];
  for (const c of testeurs) {
    if (surfaceDuJet(get, c.id)) { surfaces.push(c); continue; }
    runCombatFlow({ get, set, target: c, caster: c, label: nomDeSource(opsCtx), ...(opsCtx ? { opsCtx } : {}) }, node);
  }
  if (!surfaces.length) return undefined;
  const { catalogue: cat } = get();
  const ft = withDerivedStake(contreLIncantation(avecLeContexteDEtat(node, cat).test, opsCtx), opsCtx?.source, cat);
  return simpleBatchTestStep(surfaces, ft, { onSuccess: node.reussite, onFail: node.echec }, EMPTY_FLOW, id, conditionsTenues(get()), { ...opsCtx, catalogue: cat }, get().battle, faitsDuLieu(get));
}

/** Joue ce qu'une zone fait à qui elle prend, au nom de l'entité qui l'a posée (#1262 V2 L6d). Rend les entrées écrites, que
 *  l'appelant journalise. LDB 48 l.745 ; #500 */
export function jouerLaPriseDeZone(get: Get, set: SetFn, { zone, cible, caster, flow, ctx, sansEffet }: PriseDeZone): CombatEvent[] {
  if (sansEffet) return [ev('information', entreeDeSansObjet(nomDe(cible), sansEffet), cible.id)];
  routeTriggeredTest(get, set, cible, caster ?? cible, flow, { idNeuf: get().forgerUnId, auteurId: zone.casterId ?? null, ...ctx });
  return drainPendingLog(get, set);
}

/** Note que l'événement en cours éprouve la Focalisation de `id` ; `false` s'il l'a déjà fait. CRB 070 l.65 */
export function eprouverUneFois(id: string): boolean {
  if (eprouves?.has(id)) return false;
  eprouves?.add(id);
  return true;
}

const etatsEnNotification = new WeakMap<Combatant, Set<string>>();

/** ÉMETTEUR UNIQUE du trigger `onEtatPsychologique` : l'état psychologique `type` vient d'emporter `c`, tel que l'état le tient (jamais
 *  une copie de prévision). HEPG 49 l.45 */
export function jouerLEtatPsychologique(get: Get, set: SetFn, c: Combatant, type: string): void {
  const s = get();
  if (porteurParId(s, c.id) !== c) return;
  const lines: EntreeDuJournal[] = [];
  emitCombatEvent('onEtatPsychologique', { get, set, battle: inBattleId(s.battle, c.id) ? s.battle : null, self: c, sink: (entree) => lines.push(entree), triggerCtx: { etatPsychologique: type } });
  enfilerAuJournal(get, set, lines, c.id);
}

export function handleConditionGained(get: Get, set: SetFn, c: Combatant, name: string, faits: FaitsDeLaPose): void {
  const s = get();
  if (porteurParId(s, c.id) !== c) return;
  const enCours = etatsEnNotification.get(c) ?? new Set<string>();
  if (enCours.has(name)) return;
  enCours.add(name);
  etatsEnNotification.set(c, enCours);
  try {
    const lines: EntreeDuJournal[] = [];
    const battle = inBattleId(s.battle, c.id) ? s.battle : null;
    emitCombatEvent('onGainCondition', { get, set, battle, self: c, etat: name, sink: (entree) => lines.push(entree), triggerCtx: { conditionName: name, elanEnJeu: faits.elanEnJeu } });
    enfilerAuJournal(get, set, lines, c.id);
    if (battle) resolveFreeAttacks(get, set, c, 'onGainCondition', adversaireAuContact(get, c), { conditionName: name });
    if (battle) interrompreParUnEtat(get, set, c, name);
    perdreLesSoins(get, set); // LDB 43 l.97
    subirEnSelle(get, set, c, name, faits.source);
    lacherPrise(get, set, c, name);
  } finally {
    enCours.delete(name);
    if (!enCours.size) etatsEnNotification.delete(c);
  }
}

/** Joue les effets `onWoundLoss` de `c`, qui vient de perdre `woundsDealt` Blessures de ces Types de Dégâts, et rend leurs lignes :
 *  à la perte hors d'un coup (`setWoundsLostHook`), et au coup encaissé, après ses Blessures critiques (`encaisserLeCoup`,
 *  Projectile magique) ; sa Chanson de marin prend fin (`endShanty`, MDG 39 l.38). LDB 85 l.59, l.310 ; CRB 021 l.274 ; CRB 074 l.11 ; CRB 115 l.23, l.74 */
export function reactionsALaPerte(get: Get, set: SetFn, c: Combatant, woundsDealt: number, typesDesDegats: readonly string[]): EntreeDuJournal[] {
  const { battle } = get();
  if (porteurParId(get(), c.id) !== c) return [];
  const lines: EntreeDuJournal[] = endShanty(get, c);
  emitCombatEvent('onWoundLoss', { get, set, battle: inBattleId(battle, c.id) ? battle : null, self: c, sink: (entree) => lines.push(entree), triggerCtx: { woundsDealt, typesDesDegats } });
  return lines;
}

/** `reactionsALaPerte` de `c`, au journal, ou confiées au coup dont elle est la perte (`confierALaPerte`). */
export function handleWoundsLost(get: Get, set: SetFn, c: Combatant, woundsDealt: number, types: readonly string[]): void {
  if (confierALaPerte(get, set, c, { genre: 'perte', cibleId: c.id, perdues: woundsDealt, types })) return;
  enfilerAuJournal(get, set, reactionsALaPerte(get, set, c, woundsDealt, types), c.id);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['testDeclencheEnBande', 'testDeclenche', 'choixDeclenche', 'quantiteDeclenchee', 'personneChoisie', 'cibleRepartie', CIBLE_CHOISIE_KIND, 'cibleAcquise', 'traitDeTraumatisme', 'ciblesDeLEffet'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /**
     * Étape de cascade GÉNÉRIQUE `testDeclencheEnBande` — le pendant MULTI de l'applier `testDeclenche` :
     * la MÊME conséquence partagée (`applyTriggeredTestBranch`) est jouée POUR CHAQUE RANGÉE, contre le
     * résultat de CETTE rangée. Une branche qui porte un second Test (Vigilance, LDB 13 l.67) est routée
     * par `runCombatFlow` et n'APPEND son étape que pour le défenseur concerné. Le seam `onOwnTestFailed`
     * est émis par `commitStep` PAR RANGÉE PERDANTE (source unique des deux formes, mono et bande).
     */
    testDeclencheEnBande: (get, set, step) => {
      const onSuccess = step.meta?.onSuccess;
      const onFail = step.meta?.onFail;
      if (!onSuccess || !onFail || !step.participants) return;
      const casterId = typeof step.meta?.casterId === 'string' ? step.meta.casterId : undefined;
      const caster = casterId ? actorIn(get(), casterId) : undefined;
      const hullId = typeof step.meta?.hullId === 'string' ? step.meta.hullId : undefined;
      const hull = hullId ? coqueParId(get(), hullId) : undefined;
      // La COQUE que l'étape DÉCLARE a disparu de l'état entre le mint et la résolution — une cascade
      // suspendue (`suspendActiveCascade`) et reprise après la fin du voyage : `travelPlan.vehicle` n'est
      // plus là, la file de combat non plus. La branche d'échec ne peut pas être calculée (la hauteur de
      // chute se lit sur la Taille du bateau) : le refus est JOURNALISÉ et NOMMÉ, jamais joué à moitié —
      // même régime que les gardes d'entrée ci-dessus (l'applier ne lève pas en pleine résolution).
      if (hullId && !hull) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const journal: EntreeDuJournal[] = [];
      for (const part of step.participants) {
        const hero = porteurParId(get(), part.id);
        if (!hero || !part.result) continue;
        const oc = { ...(caster ? { caster } : {}), ...(hull ? { hull } : {}), ...(step.meta?.source ? { source: step.meta.source } : {}) };
        const issue = issueDeLEtape(step, part.result, get().catalogue, part);
        journal.push(...applyTriggeredTestBranch(hero, issue, { onSuccess, onFail }, { get, set, opsCtx: oc }));
        set(touchActors(get()));
        journal.push(...suiteDEtape(get, set, hero, step.meta?.after, nomDeSource(step), { ...oc, issue }));
      }
      return { applique: journal };
    },
    /**
     * Étape de cascade GÉNÉRIQUE `testDeclenche` — UN applier pour TOUTE mécanique (zéro applier par
     * talent). Lit `step.result` (succès/DR posés par `FLOWS.cascade`) + les Flows `meta.onSuccess/onFail`
     * (sérialisables) et exécute la MÊME conséquence partagée `applyTriggeredTestBranch`, PUIS la
     * continuation `meta.after` (l'`ExecCtx` est RECONSTRUIT depuis get()/hero — jamais capturé).
     */
    testDeclenche: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const onSuccess = step.meta?.onSuccess;
      const onFail = step.meta?.onFail;
      if (!onSuccess || !onFail) return;
      // `exec` (get/set) TOUJOURS fourni : une branche IMPURE à hook (interruptFocus / la success freeAttack /
      // le breakBlade de Piège-lame) est routée vers `runCombatFlow` par `applyTriggeredTestBranch` (cf.
      // flowHasImpureOp). `freeAttack` sérialisé (Frappe réactive) → joint pour cibler le TIERS (chargeur) ;
      // `piegeALame` sérialisé → joint pour cibler la lame de l'attaquant ; absents → branche sur soi.
      const fa = step.meta?.freeAttack;
      const bt = step.meta?.piegeALame;
      // Contexte d'ops PORTÉ (`porterOpsCtx` au mint) : le référent des Formules (le lanceur — Forêt
      // d'épines LDB 48 l.745 : « qui utilise VOTRE Force Mentale »), retrouvé combat OU groupe
      // (`actorIn`), l'entité porteuse (#1262 V2 L6d), l'horloge et les durées du Flow d'origine.
      const repris = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!repris) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const exec = {
        get, set, opsCtx: repris,
        ...(fa ? { freeAttack: fa } : {}),
        ...(bt && typeof bt === 'object' && 'attackerId' in bt ? { piegeALame: bt } : {}),
      };
      // Le Test de l'auteur joue ses branches et sa suite sur la cible que porte l'étape (`choiceTargetId`). #7491
      const cibleId = step.meta?.choiceTargetId;
      const cible = typeof cibleId === 'string' ? porteurParId(get(), cibleId) ?? coqueParId(get(), cibleId) : hero;
      if (!cible || (cible !== hero && cible.dead)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const defenseOuverte = coupEnCours(get());
      const fige = step.meta?.opposed;
      const opposition = fige?.etendu && estJete(step.result) ? oppositionDeLEtape(step, step.result) : undefined;
      const round = fige?.etendu && opposition ? roundOppose(fige.etendu.cumuls, garanti(fige.etendu.noeud.test.opposed?.drCible, step.id, 'DR à atteindre'), opposition, get().catalogue) : undefined;
      if (round && !round.clos) {
        const { noeud } = garanti(fige?.etendu, step.id, 'Test opposé étendu');
        roundSuivant({ get, set, target: cible, caster: repris.caster, label: nomDeSource(step.meta?.opsDeCtx?.gele ?? {}), opsCtx: repris, ...(fa ? { freeAttack: fa } : {}) }, cible.id, garanti(fige?.attackerId, step.id, 'attaquant du Test opposé'), noeud, step.meta?.after ?? EMPTY_FLOW, round.cumuls);
        return { applique: drainPendingLog(get, set).map((e) => e.entree) };
      }
      const issue = round?.clos ? issueDeTest(garanti(opposition, step.id, 'opposition').defender, round.clos, get().catalogue) : issueDeLEtape(step, step.result, get().catalogue);
      const main = releverLaMain(get);
      const garde = jetDeLAuteurOppose(repris, step.meta?.opposed?.test);
      const oppose = garde && estJete(step.result) ? oppositionDeLEtape(step, step.result) : undefined;
      const relais = garde && oppose ? jetAuDRNet(oppose, garde)
        : cibleId !== undefined && estJete(step.result) ? { jetDeLAuteur: { ...hydrateTR({ ...step.result, success: issue.reussi, base: step.base }, get().catalogue), teste: garanti(step.teste, step.id, 'Test de l’auteur') } } : undefined;
      const journal = applyTriggeredTestBranch(cible, issue, { onSuccess, onFail }, relais ? { ...exec, opsCtx: { ...repris, ...relais } } : exec);
      const rendue = main();
      // (SEAM `onOwnTestFailed` d'une étape de cascade : centralisé dans `commitStep` — jamais ici, sinon
      //  double-émission ; l'étampe `meta.issueTue` y garde la ré-entrance du FM de palier 2.)
      set(touchActors(get())); // refléter la mutation du héros (États) dans party/battle
      // Continuation `after` (le reste du `sequence` qui suivait le `test`) — peut ré-appender une étape
      // `testDeclenche` à la MÊME cascade (commitStep `liveMerge` repart des participants courants).
      const applique = [...journal, ...suiteDEtape(get, set, cible, step.meta?.after, nomDeSource(step), { ...repris, issue }, fa, rendue)];
      return { applique, ...confierLaSuiteDeLEtape(set, step, !defenseOuverte && coupEnCours(get()) ? MAIN_RENDUE : undefined) };

    },
    /**
     * Étape de cascade GÉNÉRIQUE `choixDeclenche` — UN applier pour TOUTE décision opt-in (zéro applier par
     * mécanique). Reconstruit le décideur depuis get()/hero ; coût et prix de l'option prise payables, dépense le
     * coût, débite le prix (`payerLePrix`) + joue l'option (via `runCombatFlow` — peut empiler une étape `testDeclenche` cadence-aware,
     * Frappe réactive) ; sinon joue la dernière (`optionDOffice`). Puis la continuation `after`, dans le MÊME contexte : la cible de la
     * branche et le contexte d'ops PORTÉ (`ctxRepris`), en combat comme hors combat. Le contexte `freeAttack`
     * sérialisé rejoint l'exécution pour la frappe contre le tiers.
     */
    choixDeclenche: (get, set, step, hero) => {
      if (!hero || !step.chosen) return;
      const prise = optionPrise(step);
      const cout = prise?.cout;
      const freeAttack = step.meta?.freeAttack;
      const prix = prixDeLEtape(get(), prise, hero.id);
      const prixRefuse = prix && !refusDuCout(get, hero, cout) ? payerLePrix(get, set, prix, { libelle: dataLabel(step.label) }) : null;
      const dOffice = optionDOffice(step.meta?.optionsDuChoix ?? []);
      const acte = step.meta?.acteOffert;
      const can = prise && !prixRefuse && !refusDuCout(get, hero, cout) && (!acte || prise.id === dOffice.id || prendreLActe(get, hero, acte));
      if (can && cout) { payerLeCout(get, set, hero, cout); set(touchActors(get())); }
      // Le DÉCIDEUR (`hero`) est le `caster` (porteur). La branche vise `choiceTargetId` (la VICTIME, Déstabilisante ;
      // la cible d'un sort) si présent, sinon le décideur lui-même (Frappe réactive : Test sur soi).
      const tid = typeof step.meta?.choiceTargetId === 'string' ? step.meta.choiceTargetId : undefined;
      const branchTarget = (tid ? porteurParId(get(), tid) ?? decorVise(get().scene, tid, get().catalogue) : undefined) ?? hero;
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      // La cible qui a décidé elle-même laisse au Flow son lanceur.
      const caster = tid === hero.id ? oc.caster ?? hero : hero;
      const ctx: ExecCtx = { get, set, target: branchTarget, caster, label: step.label ?? 'Réaction', opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) };
      const branche = (can ? brancheDeLEtape(step, hero, alliesDuHeros(get(), hero.id), get().catalogue) : dOffice.flow) ?? EMPTY_FLOW;
      if (can) consentir(hero, faitsDeLaGratuite(ctx, branche), get().gameTime, get().catalogue);
      const oppose = coupEnCours(get());

      runCombatFlow(ctx, { kind: 'sequence', etapes: [branche, step.meta?.after ?? EMPTY_FLOW] });
      if (prixRefuse) refuserGeste(get, set, prixRefuse);
      return { applique: drainPendingLog(get, set).map((e) => e.entree), ...confierLaSuiteDeLEtape(set, step, !oppose && coupEnCours(get()) ? MAIN_RENDUE : undefined) };
    },
    /** Étape `quantiteDeclenchee` : le nombre posé (`amount`) se lie dans le `puis` du nœud, qui se joue avec sa continuation dans
     *  le contexte porté (`ctxRepris`). EW 18 l.9, l.19-21 */
    quantiteDeclenchee: (get, set, step, hero) => {
      const { quantite, choiceTargetId, freeAttack, opsDeCtx, after = EMPTY_FLOW } = step.meta ?? {};
      if (!hero || !quantite) return;
      const oc = ctxRepris(get, set, opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const target = (choiceTargetId === undefined ? undefined : porteurParId(get(), choiceTargetId)) ?? hero;
      const choisie = garanti(step.amount, step.id, 'quantité posée');
      runCombatFlow({ get, set, target, caster: hero, label: step.label ?? dataLabel(quantite.invite), opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) },
        { kind: 'sequence', etapes: [quantiteLiee(quantite, choisie), after] });
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /**
     * Étape `personneChoisie` (VDM 63 l.78, « nommer ou désigner la personne ») : le décideur a désigné la
     * personne (`chosen`) ; la feuille suspendue (`feuilleEnvers`) se joue sur sa cible, Traits envers cette
     * personne (`fluxDEnvers`), puis la continuation `after`, dans le contexte d'ops PORTÉ. Une personne qui
     * n'est plus désignable laisse les Traits sans effet, et le journal le dit.
     */
    personneChoisie: (get, set, step, hero) => {
      const feuille = step.meta?.feuilleEnvers;
      const tid = step.meta?.choiceTargetId;
      if (!hero || feuille?.kind !== 'effet' || feuille.effet.type !== 'ops' || typeof tid !== 'string') return;
      const cible = actorIn(get(), tid);
      if (!cible || cible.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const etat = get();
      const options = step.meta?.personnesEnOption;
      const rang = step.options?.findIndex((option) => option.key === step.chosen) ?? -1;
      const id = options?.sceneId === (etat.scene?.id ?? null) ? options.ids[rang] : undefined;
      const personne = id === undefined ? undefined : personnesConnues(etat, cible).find((p) => p.id === id);
      const ctx: ExecCtx = { get, set, target: cible, caster: oc.caster ?? hero, label: nomDeSource(oc), opsCtx: oc };
      enfilerAuJournal(get, set, [ligneDeDesignation(cible, personne, oc)], cible.id);
      runCombatFlow(ctx, { kind: 'sequence', etapes: [fluxDEnvers(feuille.effet, personne, !!personne && sontAmis(cible, personne)), step.meta?.after ?? EMPTY_FLOW] });
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /**
     * Étape `cibleRepartie` : le lanceur a désigné une cible (`chosen`), les effets de la répartition se jouent sur elle,
     * puis la désignation suivante s'ouvre (`jouerLaRepartition`) ; passer les abandonne toutes. Le contexte d'ops est PORTÉ.
     */
    cibleRepartie: (get, set, step, hero) => {
      const e = step.meta?.repartition;
      if (!hero || !e) return;
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const lanceur = oc.caster ?? hero;
      const ctx: ExecCtx = { get, set, target: lanceur, caster: lanceur, label: nomDeSource(oc), opsCtx: oc };
      const cible = ciblesADesigner(ctx, e).find((c) => c.id === step.chosen);
      if (cible) consentir(lanceur, agressesDuGroupe(get, lanceur, e, cible).map(agressionDe), get().gameTime, get().catalogue);
      const suivante = !cible ? { ...e, rang: e.total + 1 } : jouerLaDesignation(ctx, e, cible) ? repartitionSuivante(e, cible) : e;
      jouerLaRepartition(ctx, suivante, step.meta?.after ?? EMPTY_FLOW);
      return { applique: drainPendingLog(get, set).map((entree) => entree.entree) };
    },
    // L'adversaire que l'auteur d'une manœuvre désigne : le suivant s'il en reste, sinon le sous-Flow contre chacun. HEPG 30
    [CIBLE_CHOISIE_KIND]: (get, set, step, auteur) => {
      const { designation, after = EMPTY_FLOW, opsDeCtx, freeAttack } = step.meta ?? {};
      if (!designation || !opsDeCtx) return;
      if (!auteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const oc = ctxRepris(get, set, opsDeCtx);
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const designe = garanti(step.chosen ?? step.defaultChoice, step.id, 'adversaire désigné');
      const choisis = designe === PERSONNE_D_AUTRE ? designation.choisis : [...designation.choisis, designe];
      const enJeu = (id: string): Combatant[] => { const c = actorIn(get(), id); return c && !isOutOfAction(c, get().catalogue) ? [c] : []; };
      const restants = (step.options ?? []).filter((o) => !choisis.includes(o.key)).flatMap((o) => enJeu(o.key));
      if (designe !== PERSONNE_D_AUTRE && designation.reste > 1 && restants.length) {
        ouvrirLaDesignation(set, auteur, restants, { ...step.meta, designation: { ...designation, choisis, reste: designation.reste - 1 } }, nomDeSource(oc));
        return;
      }
      const ctx: ExecCtx = { get, set, target: auteur, caster: oc.caster ?? auteur, label: nomDeSource(oc), opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) };
      jouerContreLesDesignes(ctx, choisis.flatMap(enJeu), designation.faire, oc, after);
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /** APPLIER du dé de ciblage d'un effet déclenché (`ouvrirLeDeDuCiblage`), rayon ou cible au hasard : la grappe relue, le
     *  dé suivant ouvert s'il en reste, sinon l'effet joué sur les cibles que ces dés donnent, dans le contexte PORTÉ. */
    ciblesDeLEffet: (get, set, step, porteur, sctx) => {
      const eff = step.meta?.effetDeclenche?.[0];
      if (!eff || !step.de?.result) return;
      if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const repris = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!repris) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const oc = { ...repris, resolveTrapping: objetDuNarratif(get().campaignNarratif, get().catalogue) };
      const victimeId = step.meta?.choiceTargetId;
      const ciblage = ciblesDeLEffet(get, porteur, eff, eff.trigger, {
        victim: victimeId === undefined ? undefined : actorIn(get(), victimeId),
        indice: oc.indice, stacks: oc.stacks, engagedAdvantageGap: oc.engagedAdvantageGap, woundsDealt: oc.woundsDealt, issue: oc.issue,
        des: desDeLaGrappe(step, sctx), candidats: step.meta?.candidats,
      });
      if ('demande' in ciblage) { ouvrirLeDeDuCiblage(set, porteur, eff, oc, ciblage, victimeId, groupeDe(step)); return; }
      const lignes = ciblage.cibles.flatMap((cible) => exercerSurLaCible(get, set, cible, porteur, ciblage.eff, oc));
      set(touchActors(get()));
      return { applique: [...lignes, ...drainPendingLog(get, set).map((e) => e.entree)] };
    },
    /**
     * Étape `cibleAcquise` (ADE II 31 l.5, ADE II 32 l.5 ; #3045) : le porteur a choisi (`chosen`), parmi les options de
     * l'étape, la Cible du Trait qu'il acquiert (`meta.psychAcquis`), posé par `poserLeTraitAcquis`. Un porteur
     * qui n'est plus en jeu refuse la conséquence ; une Cible hors des options laisse le Trait sans effet, et le
     * journal le dit.
     */
    cibleAcquise: (get, set, step, hero) => {
      const type = step.meta?.psychAcquis;
      if (!type) return;
      if (!hero || hero.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const choisie = step.options?.find((o) => o.key === step.chosen)?.key;
      const cible = choisie === undefined ? undefined : ciblePsyLue(choisie, get().catalogue);
      const entree = cible ? poserLeTraitAcquis(get, hero, type, cible) : entreeDeSansObjet(nomDe(hero), { motif: 'cibleAcquiseAbsente' });
      set(touchActors(get()));
      return { applique: [entree] };
    },
    /**
     * Étape `traitDeTraumatisme` (ADE II 33 l.7 ; LDB 21 l.93 ; #4056) : le porteur a choisi (`chosen`) le Trait de son
     * Trauma parmi `TRAITS_DE_TRAUMA`, dont il choisit la Cible à l'étape `cibleAcquise` qui suit
     * (`acquerirLeTrait`, `ciblesDeTrauma`). Un porteur qui n'est plus en jeu refuse la conséquence ; le choix est l'une
     * des options, `setCascadeChoice` refusant toute autre clé. Une étape à choix par défaut en donne un à sa Cible : la
     * première offerte.
     */
    traitDeTraumatisme: (get, set, step, hero) => {
      if (!hero || hero.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const type = garanti(TRAITS_DE_TRAUMA.find((p) => p === step.chosen), step.chosen, 'Trait de Trauma choisi parmi les options');
      const cibles = ciblesDeTrauma(get().catalogue);
      const entree = acquerirLeTrait(get, set, hero, type, step.defaultChoice === undefined ? cibles : { ...cibles, parDefaut: cibles.candidats[0] });
      if (!entree) return;
      set(touchActors(get()));
      return { applique: [entree] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
