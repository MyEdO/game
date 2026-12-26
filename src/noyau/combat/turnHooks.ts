/**
 * DÉBUT ET FIN DE TOUR : les effets de bord de tour authorés (`fireTurnStartTriggers`, `fireTurnEndTriggers`), l'Interruption
 * de la Focalisation en fin de tour (`rompreLaFocalisationEnFinDeTour`) et le gate
 * d'action par Round (`resolveActGates`). La psychologie de combat se joue aux passes de Round (`openRoundStartPsych`,
 * `openRoundEndCascade`, LDB 21 l.9, l.25).
 */
import { nomDe } from '../../engine/nom';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { catalogueDu } from '../../engine/catalogueDu';
import { idDansLaSequence, surfaceDuChoix, surfaceOf, choiceStep, pushChoice, pushMono, monoStep, openSequence } from '../rollSeam';
import type { CombatHookCtx } from '../combatHooks';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CascadeStep } from '../pendings';
import { battleRng } from '../battleRng';
import { ev, prolonger } from '../combatLog';
import {
  isOutOfAction, combatTestPenalty, COND, poserInconscientDeSaignement, sourceDeLEtat,
} from '../../engine/conditions';
import { cleDuTeste, contexteDesEtats, rawCombatTestBase, testValue, type TestDesigne } from '../../engine/skills';
import { applyOps } from '../../engine/ops';
import { CHAR_LABELS, CATEGORY_BY_SOURCE_KIND } from '../../engine/types';
import { reconcileAdvantageToPool, creditOpposingAdvantage } from './advantagePool';
import { combatGeomOf, crochetDuTourPerdu, mouvementDonne } from '../mount';
import {
  corpsDe,
  expositionDesDecors,
  auContact,
} from '../monde/footprint';
import { tientLeTour } from '../monde/combatants';
import { coqueDuSansTour } from '../monde/shipPostes';
import { materialiserLaBarre } from '../dispositionConsole';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { pireExposition } from '../../engine/corruption';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { combatStakeRef as enjeuDeCombatSousCatalogue } from '../../data/schemas/catalogue/enjeuDeCascade';
import { touchActors } from '../combatOrParty';
import { drainPendingLog } from '../combatEffects';
import { rollSansPilote } from '../testSansFenetre';
import { fireTriggers } from '../triggeredEffects';
import { checkFocusInterruption, eprouverLaGardeDeLaReserve } from '../combatFlow';
import { focalisationRompueParLeTour, reserveAGarder } from '../../engine/magic';
import { perdreLAction } from '../endTurnGuard';
import { t } from '../../i18n';
import type { Combatant, EchecDuTestDAgir } from '../../engine/types';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { retirerLesConsentements } from '../infraction';
import { campDuJet, type EntreeDuJournal } from '../../engine/journal';
import { effetsAgissants } from '../../engine/suspension';

/** Effets « début de tour » authorés du combattant qui DEVIENT actif (`onTurnStart`), joués par l'ouverture de tour
 *  unique (`ouvrirLeTour`, combatFlow). Inerte tant qu'aucune donnée ne porte un effet `onTurnStart`.
 *  Journalisé en `detail` (kind agnostique — l'IA comme le héros). No-op si hors d'action. Il matérialise d'abord la
 *  barre du combattant (`materialiserLaBarre`), avant tout rendu de son tour, et retient le Degré des décors
 *  corrupteurs qu'il côtoie (`expositionDesDecors`). */
export function fireTurnStartTriggers(get: Get, set: SetFn, c: Combatant): void {
  const etat = get();
  const cat = catalogueDu(etat);
  if (!isOutOfAction(c, cat)) {
    const { barre } = materialiserLaBarre(c, objetDuNarratif(etat.campaignNarratif, cat));
    if (barre !== c.barre) c.barre = barre;
  }
  // LDB 19 l.40
  const corps = corpsDe(c);
  const degre = etat.scene && corps && expositionDesDecors(etat.scene, corps, cat);
  if (degre) c.corruptionExposure = pireExposition([c.corruptionExposure, degre]) ?? undefined;
  fireTurnEdgeTriggers(get, set, c, 'onTurnStart');
  // Mode « Avantage de groupe » : l'op `topUpAdvantage` (Redoutable) écrit sur la projection, la réserve du camp
  // se relève d'elle. AA 11 l.30-38
  reconcileAdvantageToPool(get, c);
}

/** Effets « fin de tour » authorés du combattant qui CESSE d'être actif — appelé par `advanceTurn` au passage au
 *  combattant suivant. Même canal/garde que `onTurnStart` : `onCorpseFound` une fois s'il tombe sur un cadavre récent
 *  (`tombeSurDesCadavresRecents`), puis `onTurnEnd`, puis l'Interruption de la Focalisation (`rompreLaFocalisationEnFinDeTour`) ; ce qu'il a consenti sans l'accomplir,
 *  et les gestes que sa Conscience lui a fermés, tombent (`oublierLeTour`). */
export function fireTurnEndTriggers(get: Get, set: SetFn, c: Combatant | undefined): void {
  if (c && tombeSurDesCadavresRecents(get(), c)) fireTurnEdgeTriggers(get, set, c, 'onCorpseFound');
  fireTurnEdgeTriggers(get, set, c, 'onTurnEnd');
  if (!c) return;
  rompreLaFocalisationEnFinDeTour(get, set, c);
  oublierLeTour(get, set, c.id);
}

/** Le tour de `id` finit, joué ou sauté : ce que consentaient, et les gestes que s'était fermés, lui et ceux dont c'est le
 *  tour faute d'en avoir un, l'équipage qu'il porte, ou quiconque n'a ni tour ni coque qui en ait un. LDB 40 l.25-31 ;
 *  LDB 41 l.76 ; MDG 14 l.37, l.53 */
export function oublierLeTour(get: Get, set: SetFn, id: string): void {
  const { battle } = get();
  const duTour = (c: Combatant): boolean => {
    if (!battle || c.id === id || battle.order.includes(c.id)) return c.id === id;
    const coque = coqueDuSansTour(battle, c.id);
    return !coque || !battle.order.includes(coque.id) || coque.id === id;
  };
  for (const c of battle?.combatants ?? []) if (c.infractionsConsenties && duTour(c)) retirerLesConsentements(get, set, c.id);
}

/** Le Test d'Interruption (`checkFocusInterruption`) du focaliseur dont l'Action du Tour, lue à sa fin, a fait autre
 *  chose (`focalisationRompueParLeTour`), ou celui qui garde sa réserve (`reserveAGarder`) ; ses lignes en file différée
 *  versées au journal. VDM 02 l.139 ; CRB 070 l.59 */
function rompreLaFocalisationEnFinDeTour(get: Get, set: SetFn, c: Combatant): void {
  const etat = get();
  const { battle } = etat;
  const cat = catalogueDu(etat);
  if (!battle || isOutOfAction(c, cat)) return;
  if (focalisationRompueParLeTour(c, battle.acted, battle.reserveTenue, cat)) checkFocusInterruption(get, set, c);
  else if (reserveAGarder(c, battle.reserveTenue, cat)) eprouverLaGardeDeLaReserve(get, set, c);
  else return;
  const extra = drainPendingLog(get, set);
  const b = get().battle;
  if (b) b.log = prolonger(get(), b.log, extra);
}

/** `c`, en action, est-il au contact (`distanceDeContact` de sa géométrie de combat, `combatGeomOf`) d'un cadavre récent
 *  qu'il n'a ni déjà rencontré (`cadavresRencontres`) ni mis lui-même hors de combat (`misHorsDeCombat`) ? Les note tous
 *  rencontrés. Cadavre récent : un combattant `dead` de la bataille, sous la règle maison `combat-cadavre-recent`.
 *  LDB 85 l.17 ; #5576 */
function tombeSurDesCadavresRecents(etat: ReturnType<Get>, c: Combatant): boolean {
  const { battle, scene } = etat;
  const cat = catalogueDu(etat);
  if (!battle || isOutOfAction(c, cat) || !regle('combat-cadavre-recent', cat)) return false;
  const corps = combatGeomOf(battle, c);
  const connus = new Set([...(c.cadavresRencontres ?? []), ...(c.misHorsDeCombat ?? [])]);
  const neufs = battle.combatants.filter((x) => x.dead && !connus.has(x.id) && auContact(scene, corps, x, cat));
  if (!neufs.length) return false;
  c.cadavresRencontres = [...(c.cadavresRencontres ?? []), ...neufs.map((x) => x.id)];
  return true;
}

/** Point UNIQUE de déclenchement des effets de bord de tour (début/fin, cadavre rencontré) — kind agnostique, journalisé
 *  en `detail`, suivi des entrées que ses Flows ont mises en file différée (`drainPendingLog`), no-op hors d'action.
 *  Inerte tant qu'aucune donnée ne porte l'effet correspondant.
 *  `onTurnStart` seul fournit `onOpposingAdvantage` (Redoutable AA, `MDG 16 l.13`) : l'op `topUpAdvantage`
 *  du porteur y appelle `creditOpposingAdvantage`, self-gardée `groupAdvantage()`. */
function fireTurnEdgeTriggers(get: Get, set: SetFn, c: Combatant | undefined, trigger: 'onTurnStart' | 'onCorpseFound' | 'onTurnEnd'): void {
  const etat = get();
  if (!c || isOutOfAction(c, catalogueDu(etat))) return;
  if (!etat.battle) return;
  const onOpposingAdvantage = trigger === 'onTurnStart' ? (n: number) => creditOpposingAdvantage(get, c, n) : undefined;
  const entrees = fireTriggers(get, c, trigger, { set, onOpposingAdvantage });
  const suite = drainPendingLog(get, set);
  const b = get().battle;
  if (b) b.log = prolonger(get(), b.log, [...entrees.map((entree) => ev('detail', entree, c.id)), ...suite]);
}

const RESISTANCE: TestDesigne = { skill: { id: 'resistance' } };

/** Résistance à zéro Blessure. Une étape pour le pilote ou les entrées du jet déjà résolu.
 *  AA 07 l.5 ; CRB 042 l.53 */
export function testDePerteDeSang(get: Get, c: Combatant, regime: 'aa' | 'crb'): BuiltCascadeStep | EntreeDuJournal[] | undefined {
  const catalogue = catalogueDu(get());
  if (c.wounds.current > 0 || !c.conditions.some((inst) => inst.id === COND.hemorragique && inst.value > 0)
    || isOutOfAction(c, catalogue) || regimeDesBlessures(catalogue).regime !== regime) return undefined;
  if (surfaceOf(get, c.id)) {
    const enjeu = regime === 'aa' ? 'combat-aa-hemorragie' : 'combat-crb-hemorragie';
    return monoStep({
      id: get().battle ? `${regime}Bleed-${c.id}` : idDansLaSequence(get, `crbBleed-${c.id}`, 'upkeep'),
      ...(regime === 'crb' ? { meta: { differeLaSuite: true } } : {}),
      kind: 'hemorragieInconscient', icon: 'etat/hemorragique', label: t('step.perteDeSang'),
      actor: c, ligne: { test: RESISTANCE }, difficulty: 'intermediaire',
      stake: enjeuDeCombatSousCatalogue(enjeu, undefined, catalogue),
    }, catalogue);
  }
  const cible = testValue(c, RESISTANCE, undefined, catalogue);
  return rollSansPilote(get, c, RESISTANCE, cible, 'intermediaire', battleRng(), (resultat) => {
    const a: Applique = [
      { sorte: 'jet', camp: campDuJet(nomDe(c), { teste: RESISTANCE, difficulte: 'intermediaire' }, resultat), reussi: resultat.success },
    ];
    appliquerLeTestDePerteDeSang(c, resultat.success, a, catalogue);
    return a;
  });
}

/** Les Tests de perte de sang de `porteurs` : ceux d'un pilote en étapes, les autres joués sur place, leurs jets rendus à
 *  `dire`. AA 07 l.5 ; CRB 042 l.53 */
function testsDePerteDeSang(
  get: Get, porteurs: readonly Combatant[], regime: 'aa' | 'crb', dire: (entree: EntreeDuJournal, c: Combatant) => void,
): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  for (const c of porteurs) {
    const test = testDePerteDeSang(get, c, regime);
    if (Array.isArray(test)) test.forEach((entree) => dire(entree, c));
    else if (test) steps.push(test);
  }
  return steps;
}

const sequenceDePerteDeSang = (steps: readonly BuiltCascadeStep[]) =>
  ({ title: t('step.perteDeSang'), icon: steps[0]?.icon, purpose: 'combat', steps } as const);

/** AA 07 l.5 */
export function ouvrirLeTestDePerteDeSang(get: Get, set: SetFn, c: Combatant): boolean {
  if (!get().battle) return false;
  const steps = testsDePerteDeSang(get, [c], 'aa', (entree) => {
    const b = get().battle;
    if (b) b.log = prolonger(get(), b.log, [ev(entree.sorte === 'jet' ? 'detail' : 'etat', entree, c.id)]);
  });
  openSequence(get, set, { ...sequenceDePerteDeSang(steps), borne: 'turnBoundary' });
  return steps.length > 0;
}

/** CRB 042 l.53 */
export function ouvrirLesTestsDuRound({ get, set, battle, sink }: CombatHookCtx): void {
  openSequence(get, set, sequenceDePerteDeSang(testsDePerteDeSang(get, battle.combatants, 'crb', sink)));
}

/** AA 07 l.5 ; CRB 042 l.53 */
function appliquerLeTestDePerteDeSang(c: Combatant, success: boolean, a: Applique, catalogue: Catalogue): void {
  if (success) return;
  a.push(...poserInconscientDeSaignement(c, sourceDeLEtat(c, COND.hemorragique), catalogue));
}

// ============================================================================================
// GATE D'ACTION PAR ROUND (op `testDAgir` sans `contre`, LDB 71 l.35 ; VDM 08 l.344 ; TOS 28 l.89), résolu au début du tour du
// porteur, cadence-aware :
//  - porteur SURFACÉ (`surfaceOf`) → étape de cascade `testDAgir` INFLUENÇABLE ; sur un échec, l'applier INSÈRE
//    l'étape de CHOIX `choixDAgir`, dont l'issue s'applique sur la battle COURANTE (le tour vient de commencer) ;
//  - sinon → jet inline ; un `echec` déclaré s'applique (`subirLEchec`), sinon le même choix au porteur que tient un siège hors
//    cadence Auto (`surfaceDuChoix`), l'Action gardée (choix de l'IA) et le Mouvement perdu, replié par `ouvrirLeTour` dans le budget du tour, pour tout autre.
// ============================================================================================

export interface ActGateOutcome { loseMovement: boolean; lines: EntreeDuJournal[] }

/** L'étape de choix entre l'Action et le Mouvement du tour de `actorId`. LDB 71 l.35 ; LDB 09 l.481 ; CRB 028 l.222 */
const choixDAgir = (actorId: string) => ({
  id: `choixDAgir-${actorId}`, kind: 'choixDAgir', actorId, icon: 'objet/consommable',
  label: t('turn.choixDAgir'),
  options: [
    { key: 'action', label: t('turn.testDAgirOptionAction') },
    { key: 'mouvement', label: t('turn.testDAgirOptionMouvement') },
  ],
  defaultChoice: 'action',
} as const);

type PartDuTour = 'action' | 'movement';

/** L'échec `echec` d'un Test du tour de `c`. TOS 28 l.89 */
function subirLEchec(get: Get, c: Combatant, { ops, source }: EchecDuTestDAgir): Applique {
  const { catalogue, forgerUnId, gameTime } = get();
  return applyOps(c, ops, { idNeuf: forgerUnId, auteurId: null, ...(source ? { source } : {}), now: gameTime, catalogue });
}

/** Retire `part` du tour en cours de `hero`. LDB 71 l.35 */
function perdreDuTour(get: Get, set: SetFn, hero: Combatant, part: PartDuTour): void {
  const { battle, scene, catalogue } = get();
  if (!battle) return;
  set({ battle: part === 'action' ? perdreLAction(battle) : { ...battle, ...mouvementDonne(scene, battle, hero, catalogue) } });
}

/** Résout les gates d'action du combattant qui DEVIENT actif. UN Test par Caractéristique ou Compétence gatée et par
 *  Round (LDB 71 l.35 ; VDM 08 l.344) ; un effet `mouvementOuAction` ouvre le choix sans Test, et s'il porte aussi un gate
 *  à Test, le choix l'emporte (LDB 09 l.481 ; CRB 028 l.222). */
export function resolveActGates(get: Get, set: SetFn, c: Combatant): ActGateOutcome {
  const out: ActGateOutcome = { loseMovement: false, lines: [] };
  const etat = get();
  const cat = catalogueDu(etat);
  if (isOutOfAction(c, cat) || !etat.battle) return out;
  const trancher = () => {
    if (surfaceDuChoix(get, c.id)) pushChoice(set, choixDAgir(c.id));
    else out.loseMovement = true;
  };
  if (effetsAgissants(c).some((e) => e.mouvementOuAction)) {
    trancher();
    return out;
  }
  let rate = false;
  const gates = effetsAgissants(c).flatMap((e) => (e.testDAgir && !e.testDAgir.contre ? [{ ...e.testDAgir, label: e.label, src: e.source }] : []));
  for (const { teste, difficulte, echec, label, src } of new Map(gates.reverse().map((g) => [cleDuTeste(g.teste), g])).values()) {
    if (surfaceOf(get, c.id)) {
      pushMono(set, {
        id: `testDAgir-${c.id}-${cleDuTeste(teste)}`, kind: 'testDAgir', icon: 'objet/consommable',
        ...(teste.characteristic ? { rollLabel: CHAR_LABELS[teste.characteristic] } : {}),
        actor: c,
        ligne: { test: teste, combat: { kind: 'test' } },
        difficulty: difficulte,
        label: t('turn.testDAgir', { label }),
        // #1117
        stake: enjeuDeCombatSousCatalogue('agir-malgre-effet', src ? { entryId: src.id, entryCategory: CATEGORY_BY_SOURCE_KIND[src.kind] } : undefined, cat),
        ...(echec ? { meta: { echec: { ops: echec, ...(src ? { source: src } : {}) } } } : {}),
      }, cat);
      continue;
    }
    const base = rawCombatTestBase(c, teste, undefined, cat);
    const sujet = { teste, difficulte, ...(src ? { precision: { entite: src } } : {}) } as const;
    out.lines.push(...rollSansPilote(get, c, teste, base, difficulte, battleRng(), (res) => {
      const jet: EntreeDuJournal = { sorte: 'jet', camp: campDuJet(nomDe(c), sujet, res), reussi: res.success, ...(echec ? {} : { contexte: { id: 'testDAgir' } }) };
      if (res.success) return [jet];
      if (!echec) { rate = true; return [jet]; }
      return [jet, ...subirLEchec(get, c, { ops: echec, ...(src ? { source: src } : {}) })];
    }, { modifier: combatTestPenalty(c, { ...contexteDesEtats(c, teste, undefined, cat), skill: teste.skill?.id }, cat) }));
  }
  if (rate) trancher();
  return out;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['testDAgir', 'choixDAgir', 'hemorragieInconscient'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    hemorragieInconscient: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const a: Applique = [];
      appliquerLeTestDePerteDeSang(hero, step.result.success, a, get().catalogue);
      set(touchActors(get()));
      return { applique: a };
    },
    // Étape `testDAgir` (porteur surfacé) : un `echec` déclaré s'applique ; au dernier des autres Tests, un échec parmi eux insère l'étape de CHOIX.
    testDAgir: (get, set, step, hero, { steps, index }) => {
      if (!hero || !step.result) return;
      if (step.meta?.echec) {
        if (step.result.success) return {};
        const lignes = subirLEchec(get, hero, step.meta.echec);
        crochetDuTourPerdu(get, set).onTourPerdu(hero);
        set(touchActors(get()));
        return { applique: lignes };
      }
      const siens = (st: CascadeStep) => st.kind === 'testDAgir' && st.actorId === hero.id && !st.meta?.echec;
      if (steps.slice(index + 1).some(siens) || (step.result.success && !steps.slice(0, index).some((st) => siens(st) && st.result && !st.result.success))) return {};
      const choix = choiceStep(choixDAgir(hero.id));
      // LDB 71 l.35 ; VDM 08 l.344
      return choix ? { insert: [choix] } : {};
    },
    // Étape `choixDAgir` : applique l'issue sur la battle COURANTE (le tour du porteur vient de démarrer).
    choixDAgir: (get, set, step, hero) => {
      if (!hero) return;
      const battle = get().battle;
      if (!tientLeTour(battle, hero.id)) return; // plus son tour → sans objet
      const perdue = step.chosen === 'mouvement' ? 'action' : 'movement';
      perdreDuTour(get, set, hero, perdue);
      return { applique: [entreeDeFait(hero, { genre: 'effet', cible: hero.id, camp: campOf(hero), op: { op: 'loseTurn', what: perdue }, valeur: 1 })] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
