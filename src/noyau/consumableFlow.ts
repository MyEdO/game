/**
 * RUNNER de CONSOMMABLE (#50) — exécute le **Flow** d'un objet consommé (drogues LDB 71, herbes/potions
 * LDB 72, nécessaires LDB 67) sur son BUVEUR, cadence-aware (« zéro jet silencieux ») :
 *
 * Le geste est `utiliserLObjet` (combat/gestes/equipement), en combat comme hors combat ; la voie suit le contexte :
 *  - EN COMBAT : délègue à `runCombatFlow` (héros manuel → un nœud `test` devient une
 *    étape de cascade INFLUENÇABLE ; cadence auto → jet inline) — la même voie que les sorts/triggers.
 *  - HORS COMBAT : hôte de scène d'`executerFlow` — un nœud `test` ouvre la modale de Test
 *    (`openSkillTest`) RESTREINTE AU BUVEUR (`actorId` : c'est LUI qui boit, pas le meilleur du groupe),
 *    branches + continuation reprises par `jetValider('test')`.
 *
 * La DURÉE d'horloge (LDB 71/72 « Durée : … ») se LIE à la prise, ses dés à la porte (`lierLaSuite`), puis est BAKÉE
 * sur chaque feuille du Flow (`bakeConsumableFlow`) : une branche suspendue (sérialisée dans un pending)
 * garde son échéance quel que soit l'exécuteur qui la reprend (`applyLeafOps`/`leafOpsCtx`). Les ops
 * IMPURES `delayed` (Bonnet de fou/Délice de Ranald/Belladone) sont PROGRAMMÉES (`scheduleDelayedOps`).
 */
import type { EntreeDuJournal } from '../engine/journal';
import { usageCapricieux } from '../engine/defautDeRune';
import { depenserLaChance } from './corruptionFlow';
import { revelerLesDefauts } from './defautsDeRune';
import { effectRef, type Combatant, type ItemInstance, type EffectSource } from '../engine/types';
import { memeSource } from '../engine/suspension';
import {
  flowDUsage,
  dureeDeLUsage,
  bakeConsumableFlow,
  cleDeDose,
  compterLUsage,
  dosesDeLUsage,
  prendreDesDoses,
  pouvoirDeLObjet,
  compterLaDose,
  prendreLaDose,
  usageBrutDe,
  usageConsommeLObjet,
  usageDeLObjet,
  type OpChargee,
  type UsageVise,
  usagePermanent,
} from '../engine/consumables';
import { deteriorationDe } from '../engine/deterioration';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { decharger } from '../engine/recharge';
import type { Applique } from '../engine/faits';
import { entiteDAction } from './combatLog';
import { catalogueDu } from '../engine/catalogueDu';
import { testDeSoinDe } from '../engine/healing';
import { ctxDeLaDuree } from '../engine/ops/contexte';
import { consignerLInspection, type GesteOffertPorte } from '../engine/gesteOffert';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { retirerLesUnites } from '../engine/items/inventaire';
import type { TrappingData } from '../data/schemas/trappings.types';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import {
  EMPTY_FLOW,
  executerFlow,
  optionDOffice,
  repartitionHorsDuLancer,
  type ArretDeFlow,
  type Flow as FlowDuMoteur,
  spellEffectOps,
} from '../engine/flowCore';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import type { IssueDeTest } from '../engine/issueDeTest';
import { doseDe, drinkerCtx, sourceDeLUsage, type EtatDeConsommation } from './verdictDeConsommation';
import type { Cloture } from './pendings/cloture';
import type { FragmentDeTables } from './tablesPosees';
import { deSansFenetre } from './testSansFenetre';
import { garanti } from '../lib/garanti';
import { valeurLiee } from '../engine/formule';
import { porteurParId } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { runCombatFlow } from './combat/triggeredTest';
import { withDerivedStake } from './combat/jetDuTestDeclenche';
import { utiliserLObjetPorte } from './triggeredEffects';
import { openSkillTest, ouvrirEtConfier } from './effets/testDuFlux';
import { runFlow } from './effets/effets';
import { cloturer, comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { applyLeafOps, apresLesOpsDuMonde, lierLaSuite } from './effets/ops';
import { ouvrirLeChoixDuFlow } from './effets/branches';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { ouvrirLesContagions } from './combat/finDeCombat';
import { touchActors } from './combatOrParty';
import { estUnVerre, fireBoisson } from './triggeredEffects';
import type { Get, Set as SetFn } from './flowTypes';
import { actorIn } from './monde/combatants';

/** Hôte de SCÈNE (`executerFlow`) du Flow baké d'un consommable — comme `runFlow`, mais : feuilles appliquées au
 *  BUVEUR via `applyLeafOps` (durée bakée + `delayed` programmées), `si` évalués avec sa vue d'acteur,
 *  `test` gaté (`exceptGroups` du Bonnet de fou…) puis ouvert RESTREINT à lui (`actorId`), `choix` ouvert à lui.
 *  Les branches d'une décision ouverte sont reprises par `runFlow` : leurs
 *  feuilles BAKÉES (`on:'hero'` + untilTime) y retombent sur le handler `ops` (applyLeafOps). Toute suite confiée garde le
 *  buveur pour porteur (`PorteurDuFlow`) : ses `si` et ses Tests se jugent sur lui. */
function runSceneConsumableFlow(get: Get, set: SetFn, buveur: Combatant, flow: Flow, label: string, source?: EffectSource, issue?: IssueDeTest): void {
  const fini: ArretDeFlow<void> = { arret: undefined };
  const duTest = issue === undefined ? {} : { issue };
  let hero = buveur;
  const porteur = { heroId: buveur.id };
  executerFlow<Effect, void>(flow, {
    conditions: () => ({ ...drinkerCtx(get(), hero), ...duTest }),
    feuille: (node, reste) => {
      if (node.effet.type !== 'ops') return undefined;
      const lines = applyLeafOps(get, set, hero, node.effet, { idNeuf: get().forgerUnId,
        auteurId: null, ...duTest,
      });
      hero = apresLesOpsDuMonde(get, hero, node.effet.ops);
      // Feuille partie à la PORTE (#1508) : le reste de la pile est SA suite, exactement comme
      // pour un nœud `test` ci-dessous — sans quoi la fin du produit s'appliquerait par-dessus un
      // dé en vol. Reprise par `runFlow` : les feuilles bakées y retombent sur `ops`.
      if (lines === MAIN_RENDUE) {
        const steps = reste().etapes;
        if (steps.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: steps }, label, porteur, ...duTest }]);
        return fini;
      }
      set(touchActors(get()));
      for (const l of lines) get().ecrireAuJournal(l);
      ouvrirLesContagions(get, set, [hero.id]);
      hero = actorIn(get(), hero.id) ?? hero;
      return undefined;
    },
    test: (node, reste) => {
      const cc = drinkerCtx(get(), hero);
      // Test non joué (Bonnet de fou : `exceptGroups: ['peau-verte']`, LDB 71 l.20) : la séquence
      // continue dans CETTE exécution.
      if (!resoudreFlowTest(node.test, { cc, sujet: hero, catalogue: get().catalogue }).joue) return undefined;
      const after = reste();
      // Le BUVEUR encaisse seul ce que le produit lui fait (LDB 12 l.197).
      // Enjeu DÉRIVÉ du PRODUIT bu quand la donnée n'en déclare pas (#1262 V2 L6d) : « ce qui se joue »
      // EST le consommable, et sa fiche Codex porte déjà sa règle verbatim.
      const ft = { ...withDerivedStake(node.test, source), noSupport: true };
      // Modale RESTREINTE au buveur. Elle tient la main : le reste de la pile est sa suite ; impossible (mort) ou
      // résolue aussitôt → continuation directe.
      if (!ouvrirEtConfier(get, set, () => openSkillTest(get, set, ft, cc, node.reussite, node.echec, { actorId: hero.id, porteur }), after, label, porteur, issue)) {
        jouerFlowEntier(runFlow(get, set, after, label, porteur, issue));
      }
      return fini;
    },
    choix: (node, reste) => {
      const after = reste();
      let ouverte = false;
      if (!ouvrirEtConfier(get, set, () => { ouverte = ouvrirLeChoixDuFlow(get, set, node, label, { ...drinkerCtx(get(), hero), ...duTest }, porteur, issue); }, after, label, porteur, issue)) {
        jouerFlowEntier(runFlow(get, set, ouverte ? after : { kind: 'sequence', etapes: [optionDOffice(node.options).flow ?? EMPTY_FLOW, after] }, label, porteur, issue));
      }
      return fini;
    },
    repartition: repartitionHorsDuLancer,
    fin: () => undefined,
  });
}

/** Consigne sur `hero` la dose de `item` qu'il prend dans son usage `vise`, quand cet usage en porte une, et compte l'usage
 *  par défaut d'un objet aux effets un jour permanents. LDB 72 l.22-30 ; MSRC 10 l.55, l.77, l.141 ; TOS 21 l.23 */
export function consignerLaDose(s: EtatDeConsommation, hero: Combatant, item: ItemInstance, vise?: UsageVise): void {
  const dose = doseDe(s, item, vise);
  if (dose) prendreLaDose(hero, dose.cle, dose.periode, dose.jour);
  else if (item.trappingId && usageDeLObjet(item, objetDuNarratif(s.campaignNarratif, catalogueDu(s)), catalogueDu(s), vise)?.usage.dose === 'comptee') compterLaDose(hero, item.trappingId);
  const compte = usageCompteDe(s, item, vise);
  if (compte) compterLUsage(hero, compte.cle, compte.fiche);
}

/** La clé et la fiche de l'usage par défaut de `item`, seul compté vers des effets permanents ; `undefined` d'un autre usage. TOS 21 l.23 */
function usageCompteDe(s: EtatDeConsommation, item: ItemInstance, vise: UsageVise | undefined): { cle: string; fiche: TrappingData } | undefined {
  const resoudre = objetDuNarratif(s.campaignNarratif, catalogueDu(s));
  const fiche = ficheDObjetPorte(item, resoudre);
  const { trappingId } = item;
  if (!fiche?.permanentAuNiemeUsage || trappingId === undefined || usageDeLObjet(item, resoudre, catalogueDu(s), vise)?.usage.preparation) return undefined;
  return { cle: cleDeDose({ ...item, trappingId }), fiche };
}

/** Prend à `porteur` le point de Chance d'un usage capricieux (`usageCapricieux`), une fois l'usage joué. DPG 33 l.60 */
const payerLeCaprice = (get: Get, set: SetFn, porteur: Combatant): void =>
  depenserLaChance(porteur, get, set, (depense) => { depense(); set(touchActors(get())); });

/** PAIE l'usage de `item` `vise` par `hero`, ou du `sort` qu'il y lit, PORTE UNIQUE de l'usage d'un objet : l'objet à `consumable`
 *  quitte son porteur sauf s'il lui reste (`usageConsommeLObjet`), une pièce récoltée pour les unités de son usage (`usageBrutDe`), son pouvoir entre en recharge et la dose de cet usage se
 *  consigne, puis ce que son usage déclenche joue (`utiliserLObjetPorte`). Rend ce que le porteur perd et les suites de
 *  l'usage. LDB 72 l.22-30 ; ADE II 21 l.162, l.463-466 ; ZI 47 l.27-30 */
export function payerLUsage(get: Get, set: SetFn, hero: Combatant, item: ItemInstance, vise?: UsageVise, sort?: string): { perdu: Applique; suites: EntreeDuJournal[] } {
  if (item.sortRetenu) { // VDM 77 l.28
    delete item.sortRetenu;
    return { perdu: [], suites: [] };
  }
  const s = get();
  const resoudre = objetDuNarratif(s.campaignNarratif, catalogueDu(s));
  const perdu: Applique = [];
  const epuisees = usageConsommeLObjet(item, resoudre, catalogueDu(s)) ? prendreDesDoses(item, resoudre, dosesDeLUsage(item, resoudre, hero, catalogueDu(s), vise)) : 0;
  if (epuisees) {
    const unites = epuisees * (ficheDObjetPorte(item, resoudre)?.doses ? 1 : usageBrutDe(item, catalogueDu(s), vise)?.unites ?? 1);
    retirerLesUnites(hero, { [item.uid]: unites }, perdu, { entite: entiteDAction('usage-objet')! }, catalogueDu(s));
  }
  const pouvoir = pouvoirDeLObjet(item, resoudre, catalogueDu(s), sort);
  const capricieux = !!pouvoir && usageCapricieux(item, pouvoir, s.gameTime);
  if (pouvoir) decharger(item, pouvoir, s.gameTime);
  consignerLaDose(s, hero, item, vise);
  const suites = [...utiliserLObjetPorte(get, set, hero, item, pouvoir), ...(pouvoir ? revelerLesDefauts(get, set, hero, item, 'usage', pouvoir.src.id) : [])];
  if (capricieux) payerLeCaprice(get, set, hero);
  return { perdu, suites };
}

/** PAIE l'op `charge` (`objetChargeDe`) dont `porteur` use : le pouvoir d'une fiche par l'usage de l'objet (`payerLUsage`), celui
 *  d'une Qualité par lui seul. Rend les suites. ADE II 21 l.448 ; DPG 34 l.219, l.383, l.437 */
export function payerLaCharge(get: Get, set: SetFn, porteur: Combatant, { objet, pouvoir }: Pick<OpChargee<OpPassive['op']>, 'objet' | 'pouvoir'>): EntreeDuJournal[] {
  if (!pouvoir) return [];
  if (pouvoir.src.kind === 'objet') return payerLUsage(get, set, porteur, objet).suites;
  const capricieux = usageCapricieux(objet, pouvoir, get().gameTime);
  decharger(objet, pouvoir, get().gameTime);
  const suites = revelerLesDefauts(get, set, porteur, objet, 'usage', pouvoir.src.id);
  if (capricieux) payerLeCaprice(get, set, porteur);
  return suites;
}

/** Exécute le Flow d'un consommable, dans son usage `vise`, sur son buveur (durée résolue + bake, puis la voie du
 *  contexte) ; sous l'issue `soin` du Test de soin qui l'ouvre (`testDeSoinDe`), sa seule branche, au DR de ce Test. */
export function runConsumable(
  get: Get, set: SetFn, hero: Combatant, item: ItemInstance,
  { vise, soin, flow: impose }: { vise?: UsageVise; soin?: IssueDeTest; flow?: FlowDuMoteur } = {},
): void {
  const usage = impose ?? flowDUsage(item, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue, vise);
  const test = soin && usage && testDeSoinDe(usage);
  const flow = test ? (soin.reussi ? test.reussite : test.echec) : usage;
  if (!flow) return;
  const source = sourceDeLUsage(item, vise, get().catalogue);
  const gatee = impose ? undefined : deteriorationDe(item, vise, { buveur: hero, maintenant: get().gameTime, lancer: deSansFenetre, cat: get().catalogue });
  const suites = gatee?.suites.length ? { suites: gatee.suites } : {};
  if (gatee?.effetVoulu === 'perdu') { jouerLesSuites(get, set, { heroId: hero.id, ...suites, ...(source ? { source } : {}) }); return; }
  // DPG 21 l.127
  if (estUnVerre(spellEffectOps(flow))) for (const l of fireBoisson(get, hero)) get().ecrireAuJournal(l);
  const vu = usageDeLObjet(item, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue, vise);
  const compte = usageCompteDe(get(), item, vise);
  const duree = compte && usagePermanent(hero, compte.cle, compte.fiche) ? undefined : dureeDeLUsage(vu?.usage ?? item);
  const lie = lierLaSuite(get, set, {
    verbe: 'jouerLUsage', heroId: hero.id, flow, ...(duree === undefined ? {} : { duree: { tire: DUREE_DE_L_USAGE, de: duree } }), label: item.label,
    ...(source ? { source } : {}), ...(soin ? { issue: soin } : {}), ...suites,
  });
  if (lie !== MAIN_RENDUE) jouerLUsage(get, set, lie);
}

/** Le nom de la valeur liée qu'est la durée d'un usage. */
const DUREE_DE_L_USAGE = 'duree-de-l-usage';

/** Joue l'usage `c` une fois sa durée liée : elle court de cet instant ; l'objet dont il use l'affronte ensuite
 *  (`affronterLObjetUtilise`). LDB 71 l.20-35 ; LDB 72 l.22-30 ; ADE II 08 l.168 */
function jouerLUsage(get: Get, set: SetFn, { heroId, flow, duree, label, source, issue, suites }: Extract<Cloture, { verbe: 'jouerLUsage' }>): void {
  const porteur = garanti(porteurParId(get(), heroId), heroId, 'porteur de l’usage');
  const avant = comptePorteursDeSuite(get());
  jouerSurSonPorteur(get, set, porteur, flow, { untilTime: duree === undefined ? undefined : get().gameTime + valeurLiee(duree, porteur), label, source, ...(issue ? { issue } : {}) });
  jouerLesSuites(get, set, { heroId, ...(suites ? { suites } : {}), ...(source ? { source } : {}) }, avant);
}

/** Joue ce que la potion détériorée fait de plus à `heroId` : une suite après l'autre, une fois rendue la main qu'un Test ouvert
 *  depuis `avant` tient (`comptePorteursDeSuite`) ; celle à venir se programme, et l'objet s'affronte à la fin (`affronterLObjetUtilise`). VDM 75 l.60, l.84 ; ADE II 08 l.168 */
function jouerLesSuites(get: Get, set: SetFn, { heroId, suites = [], source }: Pick<Extract<Cloture, { verbe: 'jouerLUsage' }>, 'heroId' | 'suites' | 'source'>, avant = comptePorteursDeSuite(get())): void {
  const [suite, ...reste] = suites.filter((x) => x.apres === undefined);
  const { gameTime } = get();
  const plusTard = suites.flatMap(({ apres, flow, label }) => (apres === undefined ? [] : [{ executeAt: gameTime + apres, flow: bakeConsumableFlow(flow, heroId, undefined, label, source) }]));
  if (plusTard.length) set((s) => ({ scheduledEffects: [...s.scheduledEffects, ...plusTard] }));
  const apres: Cloture[] = suite
    ? [{ verbe: 'jouerLUsage', heroId, flow: suite.flow, label: suite.label, ...(source ? { source } : {}), ...(reste.length ? { suites: reste } : {}) }]
    : source?.kind === 'objet' ? [{ verbe: 'affronterLObjetUtilise', heroId, objet: source.id }] : [];
  if (apres.length) cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, apres);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { clotures: { jouerLUsage } } satisfies FragmentDeTables;

/** Joue sur `hero`, en combat comme hors combat, le Flow `flow` du produit `source` qu'il porte ou a bu, nommé `label` : ce
 *  qu'il pose tient jusqu'à `untilTime`. */
function jouerSurSonPorteur(
  get: Get, set: SetFn, hero: Combatant, flow: FlowDuMoteur, { untilTime, label, source, issue }: { untilTime: number | undefined; label: string; source: EffectSource | undefined; issue?: IssueDeTest },
): void {
  // PROVENANCE du produit, bakée sur chaque feuille : ce qu'il pose, et le poison dont il enduit la lame
  // (`augmentWeapon`), gardent SON identité (`stampSource`, engine/ops). #1262 V2 L6d ; #2967
  const baked = bakeConsumableFlow(flow, hero.id, untilTime, label, source);
  if (get().battle?.combatants.some((c) => c.id === hero.id)) {
    runCombatFlow({
      get, set, target: hero, caster: hero, label, groupe: drinkerCtx(get(), hero).party,
      opsCtx: { now: get().gameTime, round: get().battle!.round, ...(untilTime != null ? { defaultUntilTime: untilTime } : {}), label, ...(source ? { source } : {}), ...(issue ? { issue } : {}) },
    }, baked);
  } else {
    runSceneConsumableFlow(get, set, hero, baked, label, source, issue);
  }
}

/** `porteur` joue le geste que lui offre `effet` (`refusDuGesteOffert` l'admet), sur `cible` quand le geste en vise une, sur la coque qui l'offre à son équipage,
 *  sur la Structure à réparer, sur lui-même sinon : ce que le geste pose tient ses minutes, sans survivre à l'effet, et son résultat, quel qu'il soit,
 *  le ferme d'autant (op `fermerLeGesteOffert`) ; sans minutes, il se rejoue aussitôt ;
 *  l'être qu'il inspecte se consigne pour l'heure (`consignerLInspection`) ;
 *  un geste à cumul ajoute son DR au total de l'effet, que la Structure qui l'offre garde, et passe ses minutes à l'horloge ; celui d'une zone ou d'une
 *  aura se joue au nom de qui la tient (`de`). VDM 39 l.150 ; MSRC 10 l.113 ; ZI 49 l.109 ; VDM 63 l.149 ; RM 48 l.83 ; AA 77 l.41 */
export function lancerLeGesteOffert(get: Get, set: SetFn, porteur: Combatant, { ref, effet, de, coque }: GesteOffertPorte, cible: Combatant | undefined): void {
  const { gesteOffert: { flow: geste, minutes, cumul }, duration, label, source, sourceSpellId, spell } = effet;
  const { battle, gameTime } = get();
  if (coque && cumul && !coque.activeEffects?.some((e) => e.gesteOffert && memeSource(effectRef(e), ref))) (coque.activeEffects ??= []).push(structuredClone(effet));
  if (effet.gesteOffert.viseUnEtre && effet.gesteOffert.prix === undefined && cible) consignerLInspection(porteur, cible.id, effet, gameTime);
  const tenant = de === undefined ? undefined : actorIn(get(), de);
  const echeance = Math.min(minutes === undefined ? Infinity : gameTime + minutes, duration.scale === 'clock' ? duration.until : Infinity);
  const untilTime = Number.isFinite(echeance) ? echeance : undefined;
  const resolu = (suite: FlowDuMoteur): FlowDuMoteur => {
    if (suite.kind === 'si') return { ...suite, alors: resolu(suite.alors), sinon: resolu(suite.sinon ?? EMPTY_FLOW) };
    const ferme: FlowDuMoteur = { kind: 'effet', effet: { type: 'ops', on: coque ? 'target' : 'caster', ops: [{ op: 'fermerLeGesteOffert' }] } };
    return suite.kind === 'test' ? { ...suite, reussite: { kind: 'sequence', etapes: [ferme, suite.reussite] }, echec: { kind: 'sequence', etapes: [ferme, suite.echec] } } : { kind: 'sequence', etapes: [ferme, suite] };
  };
  const flow = minutes === undefined && !cumul ? geste : resolu(geste);
  if (!battle && !cible && !tenant) {
    const avant = comptePorteursDeSuite(get());
    jouerSurSonPorteur(get, set, porteur, flow, { untilTime, label, source });
    if (cumul && minutes !== undefined) cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes }]);
    return;
  }
  runCombatFlow({
    get, set, target: cible ?? coque ?? porteur, caster: tenant ?? porteur, label, groupe: drinkerCtx(get(), porteur).party,
    opsCtx: {
      now: gameTime, ...(battle ? { round: battle.round } : {}), label, ...(source ? { source } : {}), ...(sourceSpellId ? { sourceSpellId } : {}), ...(spell ? { sourceSpell: spell } : {}), ...(cible ? { victime: cible } : {}),
      ...(untilTime !== undefined ? { defaultUntilTime: untilTime } : ctxDeLaDuree(duration)),
    },
  }, flow);
}

