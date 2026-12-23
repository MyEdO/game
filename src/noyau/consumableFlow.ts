/**
 * RUNNER de CONSOMMABLE (#50) — exécute le **Flow** d'un objet consommé (drogues LDB 71, herbes/potions
 * LDB 72, nécessaires LDB 67) sur son BUVEUR, cadence-aware (« zéro jet silencieux ») :
 *
 * Le geste est `utiliserLObjet` (combatSlice), en combat comme hors combat ; la voie suit le contexte :
 *  - EN COMBAT : délègue à `runCombatFlow` (héros manuel → un nœud `test` devient une
 *    étape de cascade INFLUENÇABLE ; cadence auto → jet inline) — la même voie que les sorts/triggers.
 *  - HORS COMBAT : hôte de scène d'`executerFlow` — un nœud `test` ouvre la modale de Test
 *    (`openSkillTest`) RESTREINTE AU BUVEUR (`actorId` : c'est LUI qui boit, pas le meilleur du groupe),
 *    branches + continuation reprises par `jetValider('test')`.
 *
 * La DURÉE d'horloge (LDB 71/72 « Durée : … ») est résolue AU BOIRE (`consumableUntilTime`) puis BAKÉE
 * sur chaque feuille du Flow (`bakeConsumableFlow`) : une branche suspendue (sérialisée dans un pending)
 * garde son échéance quel que soit l'exécuteur qui la reprend (`applyLeafOps`/`leafOpsCtx`). Les ops
 * IMPURES `delayed` (Bonnet de fou/Délice de Ranald/Belladone) sont PROGRAMMÉES (`scheduleDelayedOps`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Combatant, ItemInstance, EffectSource } from '../engine/types';
import {
  cleDeDose,
  consommableDe,
  consumableUntilTime,
  bakeConsumableFlow,
  doseDejaPrise,
  pouvoirDeLObjet,
  prendreLaDose,
  usageConsommeLObjet,
  type PeriodeDeDose,
  usageDe,
} from '../engine/consumables';
import { decharger, rechargeA } from '../engine/recharge';
import type { Applique } from '../engine/faits';
import { entiteDAction } from './combatLog';
import { catalogueDu } from '../engine/catalogueDu';
import { ficheDObjetPorte, isWearable, retirerLesUnites, unitesDeLObjet } from '../engine/items';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { evalCondition, executerFlow, type ArretDeFlow, type Condition, type ConditionCtx, type FlowTest } from '../engine/flowCore';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { conditionCtxDe, type EtatDesConditions } from './bourseFlow';
import type { PreparationId } from '../data/schemas/grammaire/valeurs';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { buildActorView } from '../engine/actorView';
import { runCombatFlow, withDerivedStake } from './combat/triggeredTest';
import {
  openSkillTest,
  runFlow,
  applyLeafOps,
  apresLesOpsDuMonde,
  confierLaSuite,
  ouvrirEtConfier,
  ouvrirLeChoixDuFlow,
  jouerFlowEntier,
  MAIN_RENDUE,
} from './combatEffects';
import { touchActors } from './combatOrParty';
import { battleRng } from './battleRng';
import type { Get, Set as SetFn } from './flowTypes';
import { reussiteSansObjet, type GameOp } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { dayIndex } from '../engine/clock';
import type { Jeu } from './etat';
import { acteursEnJeu } from './monde/combatants';

/** ConditionCtx de SCÈNE augmenté du BUVEUR comme acteur (`target` ET `caster`) — les Conditions
 *  d'acteur (`has group elfe` de la Fleur de lune, `compare woundsCurrent` de la Potion de guérison)
 *  s'évaluent sur LUI, les Conditions de scène (flags/horloge/bourse) restent celles du monde. */
function drinkerCtx(s: EtatDesConditions, hero: Combatant): ConditionCtx {
  const view = buildActorView(hero, catalogueDu(s));
  return { ...conditionCtxDe(s), roundDeCombat: !!s.battle, target: view, caster: view };
}

/** Hôte de SCÈNE (`executerFlow`) du Flow baké d'un consommable — comme `runFlow`, mais : feuilles appliquées au
 *  BUVEUR via `applyLeafOps` (durée bakée + `delayed` programmées), `si` évalués avec sa vue d'acteur,
 *  `test` gaté (`exceptGroups` du Bonnet de fou…) puis ouvert RESTREINT à lui (`actorId`), `choix` ouvert à lui.
 *  Les branches d'une décision ouverte sont reprises par `runFlow` : leurs
 *  feuilles BAKÉES (`on:'hero'` + untilTime) y retombent sur le handler `ops` (applyLeafOps). */
function runSceneConsumableFlow(get: Get, set: SetFn, buveur: Combatant, flow: Flow, label: string, source?: EffectSource): void {
  const fini: ArretDeFlow<void> = { arret: undefined };
  let hero = buveur;
  executerFlow<Effect, void>(flow, {
    conditions: () => drinkerCtx(get(), hero),
    feuille: (node, reste) => {
      if (node.effet.type !== 'ops') return undefined;
      const lines = applyLeafOps(get, set, hero, node.effet, { idNeuf: get().forgerUnId,
        rng: battleRng(),
        auteurId: null,
      });
      hero = apresLesOpsDuMonde(get, hero, node.effet.ops);
      // Feuille partie à la PORTE (#1508) : le reste de la pile est SA suite, exactement comme
      // pour un nœud `test` ci-dessous — sans quoi la fin du produit s'appliquerait par-dessus un
      // dé en vol. Reprise par `runFlow` : les feuilles bakées y retombent sur `ops`.
      if (lines === MAIN_RENDUE) {
        const steps = reste().etapes;
        if (steps.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: steps }, label }]);
        return fini;
      }
      set(touchActors(get()));
      for (const l of lines) get().ecrireAuJournal(l);
      return undefined;
    },
    test: (node, reste) => {
      const cc = drinkerCtx(get(), hero);
      // Test non joué (Bonnet de fou : `exceptGroups: ['peau-verte']`, LDB 71 l.20) : la séquence
      // continue dans CETTE exécution.
      if (!resoudreFlowTest(node.test, { cc, sujet: hero, catalogue: get().catalogue }).joue) return undefined;
      const after = reste();
      // Le BUVEUR encaisse seul ce que le produit lui fait (LDB 12 l.197) — défaut de la VOIE,
      // tri-état : la donnée le rouvre là où le Test n'est pas une résistance (`noSupport:false`,
      // Nécessaire antipoison : Test de Guérison).
      // Enjeu DÉRIVÉ du PRODUIT bu quand la donnée n'en déclare pas (#1262 V2 L6d) : « ce qui se joue »
      // EST le consommable, et sa fiche Codex porte déjà sa règle verbatim.
      const ft = { ...withDerivedStake(node.test, source), noSupport: node.test.noSupport ?? true };
      // Modale RESTREINTE au buveur. Elle tient la main : le reste de la pile est sa suite ; impossible (mort) ou
      // résolue aussitôt → continuation directe.
      if (!ouvrirEtConfier(get, set, () => openSkillTest(get, set, ft, cc, node.reussite, node.echec, { actorId: hero.id }), after, label)) {
        jouerFlowEntier(runFlow(get, set, after, label));
      }
      return fini;
    },
    choix: (node, reste) => {
      const after = reste();
      const porteur = { heroId: hero.id };
      let ouverte = false;
      if (!ouvrirEtConfier(get, set, () => { ouverte = ouvrirLeChoixDuFlow(get, set, node, label, undefined, porteur); }, after, label, undefined, porteur)) {
        jouerFlowEntier(runFlow(get, set, ouverte || !node.non ? after : { kind: 'sequence', etapes: [node.non, after] }, label, undefined, porteur));
      }
      return fini;
    },
    fin: () => undefined,
  });
}

/** Les ops que le Flow d'un consommable pose à son buveur, chaque `si` jugé sur lui (`cc`), chaque Test qu'il ne joue pas
 *  (`joue`) sauté et chaque `choix` par ses deux branches : à la réussite de ses Tests (`issues: 'reussite'`), ou à l'une quelconque de leurs issues
 *  (`'toutes'`) ; `null` si une feuille atteinte n'est pas une op : son effet ne se lit pas en ops. */
function opsAtteintes(f: Flow, cc: ConditionCtx, issues: 'reussite' | 'toutes', joue: (test: FlowTest) => boolean): GameOp[] | null {
  const de = (fs: (Flow | undefined)[]): GameOp[] | null => {
    const parts = fs.filter((x): x is Flow => !!x).map((x) => opsAtteintes(x, cc, issues, joue));
    return parts.some((p) => p == null) ? null : parts.flatMap((p) => p!);
  };
  switch (f.kind) {
    case 'effet': return f.effet.type === 'ops' ? f.effet.ops : null;
    case 'sequence': return de(f.etapes);
    case 'si': return de([evalCondition(f.condition, cc) ? f.alors : f.sinon]);
    case 'test': return !joue(f.test) ? [] : de(issues === 'reussite' ? [f.reussite] : [f.reussite, f.echec]);
    case 'choix': return de([f.oui, f.non]);
  }
}

/** État que lit le verdict de consommation : les conditions du monde, l'horloge, la fiche courante de l'objet et les
 *  héros en jeu (`acteursEnJeu`). */
type EtatDeConsommation = EtatDesConditions & Pick<Jeu, 'campaignNarratif' | 'battle'>;

/** La provenance de ce que pose l'usage `preparation` de l'objet `item`, `undefined` hors catalogue. MSRC 04 l.77-93 */
const sourceDeLUsage = (item: ItemInstance, preparation: PreparationId | undefined): EffectSource | undefined =>
  item.trappingId ? { kind: 'objet', id: item.trappingId, ...(preparation ? { preparation } : {}) } : undefined;

/** Clé (`cleDeDose`), période de la Dose de l'usage `preparation` de `item` et jour de jeu qui la date, lus de sa fiche
 *  courante (`usageDe`) ; `null` sans Dose. */
function doseDe(s: EtatDeConsommation, item: ItemInstance, preparation: PreparationId | undefined): { cle: string; periode: PeriodeDeDose; jour: number } | null {
  const periode = usageDe(ficheDObjetPorte(item, objetDuNarratif(s.campaignNarratif, catalogueDu(s))), preparation)?.dose;
  return periode && item.trappingId ? { cle: cleDeDose({ ...item, trappingId: item.trappingId }, preparation), periode, jour: dayIndex(s.gameTime) } : null;
}

/** Refus d'utiliser un objet, geste du groupe engagé, par `hero` hors des héros en jeu (`acteursEnJeu`) : hors de la
 *  rencontre, ou en réserve d'une compagnie ; `null` s'il est en jeu. MyEdO/game#5251 */
export function refusHorsDuJeu(s: Pick<Jeu, 'battle' | 'party'>, hero: Combatant): RaisonDuRefus | null {
  if (acteursEnJeu(s).some((c) => c.id === hero.id)) return null;
  return s.party.some((h) => h.id === hero.id) ? { motif: 'consommableHorsRencontre', qui: nomDe(hero) } : { motif: 'objetHorsDesHeros' };
}

/** La Compétence qu'exige la première branche de `f` que `cc` ferme sans rien poser à la place, `undefined` sans elle.
 *  MSRC 04 l.81, l.85, l.89 */
function competenceManquante(f: Flow, cc: ConditionCtx): Extract<Condition, { kind: 'skill' }> | undefined {
  if (f.kind === 'sequence') return f.etapes.map((x) => competenceManquante(x, cc)).find((x) => x);
  if (f.kind !== 'si') return undefined;
  if (evalCondition(f.condition, cc)) return competenceManquante(f.alors, cc);
  return f.sinon ? competenceManquante(f.sinon, cc) : f.condition.kind === 'skill' ? f.condition : undefined;
}

/** Refus de consommer `item` sous sa préparation `preparation` quand `hero` n'est pas en jeu (`refusHorsDuJeu`), quand il ne
 *  porte pas l'objet qui se porte (ADE II 04 l.467), quand le pouvoir de l'objet se recharge (`rechargeA`, ADE II 04
 *  l.465-468), quand il en a déjà pris sa dose dans la période en cours (LDB 72 l.22-30), quand la Compétence de sa
 *  préparation manque (`competenceManquante`), quand son Flow ne lui poserait rien (ses conditions jugées sur lui), ou quand
 *  son effet réussi n'aurait rien à lui changer (`reussiteSansObjet`, jugée avant le Test au boire) : l'objet n'est pas
 *  perdu pour rien. Verdict UNIQUE d'`utiliserLObjet` et de son offre (`gestesDeLObjet`), avant toute consommation.
 *  LDB 72 l.24 */
export function refusDeConsommer(s: EtatDeConsommation, hero: Combatant, item: ItemInstance, flow: Flow, preparation?: PreparationId): RaisonDuRefus | null {
  const horsDuJeu = refusHorsDuJeu(s, hero);
  if (horsDuJeu) return horsDuJeu;
  if (isWearable(item, catalogueDu(s)) && !item.equipped) return { motif: 'objetNonPorte', qui: nomDe(hero), objet: dataLabel(item.label) };
  const pouvoir = pouvoirDeLObjet(item, objetDuNarratif(s.campaignNarratif, catalogueDu(s)));
  const prete = pouvoir && rechargeA(item, pouvoir, s.gameTime);
  if (prete != null) return { motif: 'objetEnRecharge', objet: dataLabel(item.label), heures: Math.ceil((prete - s.gameTime) / 60) };
  const dose = doseDe(s, item, preparation);
  if (dose && doseDejaPrise(hero, dose.cle, dose.periode, dose.jour)) return { motif: 'doseDejaPrise', qui: nomDe(hero), objet: dataLabel(item.label), periode: dose.periode };
  const cc = drinkerCtx(s, hero);
  const competence = competenceManquante(flow, cc);
  if (competence) return { motif: 'preparationSansCompetence', objet: dataLabel(item.label), competence: { id: competence.id, ...(competence.spec ? { spec: competence.spec } : {}) } };
  const joue = (test: FlowTest): boolean => resoudreFlowTest(test, { cc, sujet: hero, catalogue: catalogueDu(s) }).joue;
  if (opsAtteintes(flow, cc, 'toutes', joue)?.length === 0) return { motif: 'consommableSansEffet', qui: nomDe(hero), objet: dataLabel(item.label) };
  const ops = opsAtteintes(flow, cc, 'reussite', joue);
  const source = sourceDeLUsage(item, preparation);
  const sansObjet = ops ? reussiteSansObjet(hero, ops, { catalogue: catalogueDu(s), avantLeJet: true, ...(source ? { source } : {}) }) : null;
  return sansObjet && { motif: 'consommableSansObjet', qui: nomDe(hero), objet: dataLabel(item.label), sansObjet };
}

/** PAIE l'usage de `item` par `hero` sous sa préparation `preparation`, PORTE UNIQUE de l'usage d'un objet à `consumable` :
 *  l'objet quitte son porteur sauf s'il lui reste (`usageConsommeLObjet`), son pouvoir entre en recharge et la dose de cet
 *  usage se consigne. Rend ce que le porteur perd.
 *  LDB 72 l.22-30 ; ADE II 04 l.465-468 */
export function payerLUsage(s: EtatDeConsommation, hero: Combatant, item: ItemInstance, preparation?: PreparationId): Applique {
  const resoudre = objetDuNarratif(s.campaignNarratif, catalogueDu(s));
  const perdu: Applique = [];
  if (usageConsommeLObjet(item, resoudre)) {
    retirerLesUnites(hero, { [item.uid]: unitesDeLObjet(item) }, perdu, { entite: entiteDAction('usage-objet')! }, catalogueDu(s));
  }
  const pouvoir = pouvoirDeLObjet(item, resoudre);
  if (pouvoir) decharger(item, pouvoir, s.gameTime);
  const dose = doseDe(s, item, preparation);
  if (dose) prendreLaDose(hero, dose.cle, dose.periode, dose.jour);
  return perdu;
}

/** Exécute le Flow d'un consommable, sous sa préparation `preparation`, sur son buveur (durée résolue + bake, puis la voie du contexte). */
export function runConsumable(
  get: Get, set: SetFn, hero: Combatant, item: ItemInstance, preparation?: PreparationId,
): void {
  const flow = consommableDe(item, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue, preparation);
  if (!flow) return;
  const now = get().gameTime;
  const fiche = ficheDObjetPorte(item, objetDuNarratif(get().campaignNarratif, get().catalogue));
  const untilTime = consumableUntilTime(usageDe(fiche, preparation) ?? item, now, hero, battleRng(), get().catalogue);
  const inBattle = !!get().battle && get().battle!.combatants.some((c) => c.id === hero.id);
  // PROVENANCE du produit bu, bakée sur chaque feuille : ce qu'il pose, et le poison dont il enduit la lame
  // (`augmentWeapon`), gardent SON identité (`stampSource`, engine/ops). #1262 V2 L6d ; #2967
  const source = sourceDeLUsage(item, preparation);
  const baked = bakeConsumableFlow(flow, hero.id, untilTime, item.label, source);
  if (inBattle) {
    runCombatFlow({
      get, set, target: hero, caster: hero, label: item.label, groupe: drinkerCtx(get(), hero).party,
      opsCtx: { now, round: get().battle!.round, ...(untilTime != null ? { defaultUntilTime: untilTime } : {}), label: item.label, ...(source ? { source } : {}) },
    }, baked);
  } else {
    runSceneConsumableFlow(get, set, hero, baked, item.label, source);
  }
}

