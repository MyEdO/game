/**
 * DÉBUT ET FIN DE TOUR : les effets de bord de tour authorés (`fireTurnStartTriggers`, `fireTurnEndTriggers`), l'Interruption
 * de la Focalisation en fin de tour (`rompreLaFocalisationEnFinDeTour`) et le gate
 * d'action par Round (`resolveActGates`). La psychologie de combat se joue aux passes de Round (`openRoundStartPsych`,
 * `openRoundEndCascade`, LDB 21 l.9, l.25).
 */
import { nomDe } from '../../engine/nom';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { hasSecondeVue } from '../../engine/windsOfMagic';
import { catalogueDu } from '../../engine/catalogueDu';
import { idDansLaSequence, jouerLaSequence, choiceStep, monoStep } from '../rollSeam';
import type { CombatHookCtx } from '../combatHooks';
import type { BuiltCascadeStep } from '../stepBrand';
import { designeGaranti } from '../ligneDeJet';
import type { CascadeStep } from '../pendings/cascade';
import { ev, journaliser, prolonger } from '../combatLog';
import {
  cibleDuTesteur,
  isOutOfAction,
  COND,
  poserInconscientDeSaignement,
  sourceDeLEtat,
} from '../../engine/conditions';
import type { TestDesigne } from '../../engine/skills';
import { CATEGORY_BY_SOURCE_KIND } from '../../engine/types';
import { reconcileAdvantageToPool, creditOpposingAdvantage } from './advantagePool';
import { combatGeomOf, crochetDuTourPerdu, mouvementDonne } from '../mount';
import {
  corpsDe,
  expositionDesDecors,
  auContact,
} from '../monde/footprint';
import { coqueDuSansTour } from '../monde/shipPostes';
import { inBattleId, tientLeTour } from '../monde/combatants';
import { voileDuLieu } from '../meteoDuLieu';
import { zonesEnJeu } from '../monde/zones';
import { cibleDegagee, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import { drQuiBatLIncantation } from '../../engine/flowCore';
import {
  apercoit,
  reperagesOuverts,
  illusionsPercees,
  reperer,
  percerLesTenebres,
  tenebresAPercer,
  testDesTenebres,
} from '../../engine/perception';
import { rangeeDeRegle } from '../../engine/reglesChiffrees';
import { lancerDe } from '../../engine/dispel';
import { opsDuPorteur } from '../../engine/trauma';
import { applyOps } from '../../engine/ops';
import { incomingTestLines } from '../../engine/ops/passifs';
import { auDRRequis } from '../../engine/tests';
import { chancesDuJet, conditionsTenues } from '../soldeDuJet';
import { rollFrozenOpposedAttacker } from './triggeredTest';
import { materialiserLaBarre } from '../dispositionConsole';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { pireExposition } from '../../engine/corruption';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { combatStakeRef as enjeuDeCombatSousCatalogue } from '../../data/schemas/catalogue/enjeuDeCascade';
import { touchActors } from '../combatOrParty';
import { drainPendingLog } from '../effets/journal';
import { fireTriggers } from '../triggeredEffects';
import { checkFocusInterruption, eprouverLaGardeDeLaReserve } from './focalisation';
import { focalisationRompueParLeTour, reserveAGarder } from '../../engine/magic';
import { perdreLAction } from '../endTurnGuard';
import { t } from '../../i18n';
import type { ActiveEffect, Combatant, Difficulty, EchecDuTestDAgir } from '../../engine/types';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { retirerLesConsentements } from '../infraction';
import { effetsAgissants, tempsSuspendu } from '../../engine/suspension';
import { garanti } from '../../lib/garanti';

/** Effets « début de tour » authorés du combattant qui DEVIENT actif (`onTurnStart`), joués par l'ouverture de tour
 *  unique (`ouvrirLeTour`, combat/oups). Inerte tant qu'aucune donnée ne porte un effet `onTurnStart`.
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
  if (degre) {
    const contenants = (etat.battle?.combatants ?? []).flatMap((x) => effetsAgissants(x).flatMap((e) => e.corruptionContenue ?? []));
    const nue = pireExposition([c.corruptionContenue ? undefined : c.corruptionExposure, expositionDesDecors(etat.scene!, corps!, cat, contenants.flatMap((x) => x.cibles))]);
    c.corruptionExposure = pireExposition([c.corruptionExposure, degre]) ?? undefined;
    c.corruptionContenue = nue === c.corruptionExposure ? undefined : contenants[0]?.difficulty ?? c.corruptionContenue;
  }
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

/** Résistance à zéro Blessure. AA 07 l.5 ; CRB 042 l.53 */
export function testDePerteDeSang(get: Get, c: Combatant, regime: 'aa' | 'crb'): BuiltCascadeStep | undefined {
  const catalogue = catalogueDu(get());
  if (c.wounds.current > 0 || !c.conditions.some((inst) => inst.id === COND.hemorragique && inst.value > 0)
    || isOutOfAction(c, catalogue) || tempsSuspendu(c) || regimeDesBlessures(catalogue).regime !== regime) return undefined;
  const enjeu = regime === 'aa' ? 'combat-aa-hemorragie' : 'combat-crb-hemorragie';
  return monoStep({
    id: get().battle ? `${regime}Bleed-${c.id}` : idDansLaSequence(get, `crbBleed-${c.id}`, 'upkeep'),
    ...(regime === 'crb' ? { meta: { differeLaSuite: true } } : {}),
    kind: 'hemorragieInconscient', icon: 'etat/hemorragique', label: t('step.perteDeSang'),
    actor: c, ligne: { test: RESISTANCE }, difficulty: 'intermediaire',
    stake: enjeuDeCombatSousCatalogue(enjeu, undefined, catalogue),
  }, catalogue);
}

/** Le Test de perte de sang qui finit le tour de `c` ; vrai s'il attend son joueur. AA 07 l.5 */
export function ouvrirLeTestDePerteDeSang(get: Get, set: SetFn, c: Combatant): boolean {
  const etape = get().battle ? testDePerteDeSang(get, c, 'aa') : undefined;
  return !!etape && jouerLaSequence(get, set, { title: t('step.perteDeSang'), icon: etape.icon, purpose: 'combat', steps: [etape], borne: 'turnBoundary' });
}

/** CRB 042 l.53 */
export function ouvrirLesTestsDuRound({ get, set, battle }: CombatHookCtx): void {
  for (const etape of battle.combatants.flatMap((c) => testDePerteDeSang(get, c, 'crb') ?? [])) {
    jouerLaSequence(get, set, { title: t('step.perteDeSang'), icon: etape.icon, purpose: 'combat', steps: [etape] });
  }
}

/** AA 07 l.5 ; CRB 042 l.53 */
function appliquerLeTestDePerteDeSang(c: Combatant, success: boolean, a: Applique, catalogue: Catalogue): void {
  if (success) return;
  a.push(...poserInconscientDeSaignement(c, sourceDeLEtat(c, COND.hemorragique), catalogue));
}

// ============================================================================================
// GATE D'ACTION (op `testDAgir` sans `contre`, LDB 71 l.35 ; VDM 08 l.328, l.344 ; TOS 28 l.89), joué au tour ouvert du porteur : une
// étape `testDAgir` par exigence, à ses voies au choix ; sur un échec, l'applier joue l'`echec` déclaré, ou INSÈRE l'étape de CHOIX
// `choixDAgir`.
// ============================================================================================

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

/** Prend à `c`, dont le tour court, son Action ou son Mouvement. LDB 71 l.35 ; VDM 08 l.328, l.344 */
function perdreAuTour(get: Get, set: SetFn, c: Combatant, what: 'action' | 'movement'): Applique {
  const battle = get().battle;
  if (!tientLeTour(battle, c.id)) return []; // plus son tour → sans objet
  set({ battle: what === 'action' ? perdreLAction(battle) : { ...battle, ...mouvementDonne(get().scene, battle, c, get().catalogue) } });
  return [entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn', what }, valeur: 1 })];
}

/** L'échec `echec` d'un Test du tour de `c`. TOS 28 l.89 */
function subirLEchec(get: Get, c: Combatant, { ops, source }: EchecDuTestDAgir): Applique {
  const { catalogue, forgerUnId, gameTime } = get();
  return applyOps(c, ops, { idNeuf: forgerUnId, auteurId: null, ...(source ? { source } : {}), now: gameTime, catalogue });
}

/** Joue les gates d'action du combattant dont le tour vient de s'ouvrir : UN Test par exigence distincte et par Round (LDB 71 l.35 ;
 *  VDM 08 l.328, l.344) ; un effet `mouvementOuAction` ouvre le choix sans Test, et l'emporte sur un gate dont l'échec
 *  l'ouvrirait (LDB 09 l.481 ; CRB 028 l.222). */
export function resolveActGates(get: Get, set: SetFn, c: Combatant): void {
  const etat = get();
  const cat = catalogueDu(etat);
  if (isOutOfAction(c, cat) || !etat.battle) return;
  const effets = effetsAgissants(c);
  const auChoix = effets.some((e) => e.mouvementOuAction);
  const gates = new Map(effets.flatMap(({ label, source: src, testDAgir }) =>
    (testDAgir && !testDAgir.contre && !(auChoix && !testDAgir.echec) ? [[JSON.stringify(testDAgir), { label, src, ...testDAgir }] as const] : [])));
  const steps = [
    ...(auChoix ? [choiceStep(choixDAgir(c.id))] : []),
    ...[...gates.values()].map(({ label, src, tests, echec }, rang) => monoStep({
      id: `testDAgir-${c.id}-${rang}`, kind: 'testDAgir', icon: 'objet/consommable', label: t('turn.testDAgir', { label }),
      groupe: { membres: [c], impose: c, sansSoutien: true }, test: tests.map(({ difficulty, ...test }) => ({ test, difficulty: () => difficulty })),
      difficulty: tests[0].difficulty, ligne: { combat: { kind: 'test' } },
      // #1117
      stake: enjeuDeCombatSousCatalogue('agir-malgre-effet', src ? { entryId: src.id, entryCategory: CATEGORY_BY_SOURCE_KIND[src.kind] } : undefined, cat),
      ...(echec ? { meta: { echec: { ops: echec, ...(src ? { source: src } : {}) } } } : {}),
    }, cat)),
  ].flatMap((etape) => etape ?? []);
  jouerLaSequence(get, set, { title: t('turn.testDAgir', { label: nomDe(c) }), icon: 'objet/consommable', purpose: 'combat', steps });
}

// ============================================================================================
// REPÉRAGE D'UN INAPERÇU : à l'ouverture de son tour, l'observateur joue un Test par adversaire inaperçu qu'une op `inapercu`,
// une op `percer` ou le souvenir de son coup (`memoireDeLInvisible`) lui permet de repérer. VDM 12 l.554 ; LDB 48 l.625-637
// ============================================================================================

/** La tête de l'`effectId` du souvenir qu'une victime garde du coup de l'invisible `id` ; le Round du coup la suit. */
export const memoireDeLInvisible = (id: string): string => `adversaire-invisible:${id}:`;

/** La Ligne de Vue de `c` atteint-elle `cible` ? */
function enVueDe(etat: ReturnType<Get>, c: Combatant, cible: Combatant): boolean {
  const { scene } = etat, cat = catalogueDu(etat);
  return !!scene && !!c.pos && !!cible.pos && cibleDegagee(scene, pointDeVueDe(c, c.pos), cible, makeLosMemo(scene, voileDuLieu(etat, c), cat).clear, cat);
}

/** Le Test de `c` contre l'inaperçu `cible`, le plus sûr de ceux qu'il peut jouer à ce Round. */
function etapeDeReperage(get: Get, c: Combatant, cible: Combatant): BuiltCascadeStep | undefined {
  const etat = get();
  const { battle, scene } = etat;
  const cat = catalogueDu(etat);
  const ouverts = reperagesOuverts(c, cible, cat);
  if (!battle || !ouverts.length || (campOf(c) !== 'groupe' && apercoit(c, cible, cat, 'adversaire'))) return undefined;
  const enVue = enVueDe(etat, c, cible);
  const souvenir = c.activeEffects?.find((e) => e.effectId?.startsWith(memoireDeLInvisible(cible.id)));
  const duSouvenir = souvenir && souvenir.effectId !== `${memoireDeLInvisible(cible.id)}${battle.round}` ? rangeeDeRegle('adversaire-invisible', 'reperer', cat)?.palier : undefined;
  const voies: { test: { skill?: TestDesigne['skill']; characteristic?: TestDesigne['characteristic'] }; difficulty: Difficulty; contre?: 'incantation' | 'lanceur'; effet?: ActiveEffect; surprend?: true }[] = [
    ...(enVue ? ouverts.flatMap(({ effet, tests }) => tests.map(({ skill, characteristic, difficulty, contre }) => ({ test: { skill, characteristic }, difficulty, contre, effet }))) : []),
    ...(duSouvenir ? [{ test: { characteristic: 'intelligence' as const }, difficulty: duSouvenir, effet: ouverts[0].effet, surprend: true as const }] : []),
  ];
  const chance = ({ test, difficulty }: (typeof voies)[number]) => {
    const teste = designeGaranti(test, c.id);
    return chancesDuJet(etat, { porteur: c.id, teste }, cibleDuTesteur(c, teste, difficulty, cat));
  };
  const voie = voies.reduce<(typeof voies)[number] | undefined>((m, v) => (m && chance(m) >= chance(v) ? m : v), undefined);
  if (!voie) return undefined;
  const teste = designeGaranti(voie.test, c.id);
  const lanceur = voie.contre === 'lanceur' ? inBattleId(battle, voie.effet?.spell?.casterId ?? cible.id) ?? cible : undefined;
  return monoStep({
    id: `reperage-${c.id}-${cible.id}-${battle.round}`, kind: 'reperage', icon: 'etat/surpris', label: t('turn.reperage'),
    actor: c, ligne: { test: { ...teste, contexte: 'localiser', adversaire: cible }, ...incomingTestLines(cible, { ...teste, contexte: 'localiser' }, scene?.environment, cat) }, difficulty: voie.difficulty,
    stake: enjeuDeCombatSousCatalogue('embuscade-reperer', undefined, cat),
    ...(voie.contre === 'incantation' && voie.effet?.drDIncantation !== undefined ? { requireSL: drQuiBatLIncantation(voie.effet.drDIncantation) } : {}),
    meta: {
      cibleId: cible.id, ...(voie.surprend ? { surprend: true } : {}),
      ...(lanceur ? { opposed: { aT: rollFrozenOpposedAttacker(lanceur, teste, voie.difficulty, conditionsTenues(etat), cat), attackerId: lanceur.id, attackerName: nomDe(lanceur), test: teste, difficulty: voie.difficulty, defenderMustWin: true } } : {}),
    },
  }, cat);
}

/** Le Test de `c` pour percer l'obscurité magique qu'a posée `lanceur`, au prix que dit son op `percer`. VDM 04 l.434 */
function etapeDesTenebres(get: Get, c: Combatant, lanceur: Combatant): BuiltCascadeStep | undefined {
  const etat = get(), cat = catalogueDu(etat), { skill, characteristic, difficulty, contre } = garanti(testDesTenebres(c, cat), c.id, 'Test des ténèbres');
  const teste = designeGaranti({ skill, characteristic }, c.id);
  return monoStep({
    id: `reperage-${c.id}-tenebres-${lanceur.id}-${etat.battle!.round}`, kind: 'reperage', icon: 'etat/surpris', label: t('turn.tenebres'),
    actor: c, ligne: { test: { ...teste, adversaire: lanceur } }, difficulty, stake: enjeuDeCombatSousCatalogue('embuscade-reperer', undefined, cat),
    meta: {
      cibleId: lanceur.id, tenebres: true,
      ...(contre === 'lanceur' ? { opposed: { aT: rollFrozenOpposedAttacker(lanceur, teste, difficulty, conditionsTenues(etat), cat), attackerId: lanceur.id, attackerName: nomDe(lanceur), test: teste, difficulty, defenderMustWin: true } } : {}),
    },
  }, cat);
}

/** Dit au siège du héros `c` le Sort de chaque illusion qu'il perce et a sous les yeux, une fois (op `demasquerLeFaux`, `procede`). DPG 34 l.189 */
function direLesProcedes(get: Get, set: SetFn, c: Combatant): void {
  const etat = get(), cat = catalogueDu(etat);
  if (c.kind !== 'heros' || !opsDuPorteur(c, 'demasquerLeFaux', cat).some((o) => o.procede)) return;
  for (const cible of etat.battle?.combatants ?? []) {
    const percees = enVueDe(etat, c, cible) ? illusionsPercees(c, cible, cat) : [];
    const ids = [...new Set(percees.flatMap((e) => lancerDe(e)?.spellId ?? []))];
    if (!ids.length) continue;
    for (const e of percees) e.repereePar = [...(e.repereePar ?? []), c.id];
    set(touchActors(get()));
    journaliser(get, set, [{ sorte: 'revelation', revele: { quoi: 'sorts', nom: nomDe(cible), ids }, auSiegeDe: c.id }], 'information', { actorId: c.id });
  }
}

/** Ouvre les Tests de repérage de `c`, dont le tour s'ouvre (`etapeDeReperage`, `etapeDesTenebres`), et lui dit les illusions qu'il perce (`direLesProcedes`). */
export function ouvrirLesReperages(get: Get, set: SetFn, c: Combatant): void {
  const { battle } = get();
  if (!battle || isOutOfAction(c, catalogueDu(get()))) return;
  direLesProcedes(get, set, c);
  const ouvrir = (step: BuiltCascadeStep | undefined): void => {
    if (step) jouerLaSequence(get, set, { title: t('turn.reperage'), icon: step.icon, purpose: 'combat', steps: [step] });
  };
  for (const cible of battle.combatants) if (!isOutOfAction(cible, catalogueDu(get()))) ouvrir(etapeDeReperage(get, c, cible));
  const noircis = new Set(zonesEnJeu({ battle }).flatMap((z) => (z.lumiere === 'tenebres' && z.casterId && tenebresAPercer(c, z.casterId, catalogueDu(get())) ? [z.casterId] : [])));
  for (const lanceur of battle.combatants) if (noircis.has(lanceur.id)) ouvrir(etapeDesTenebres(get, c, lanceur));
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['testDAgir', 'choixDAgir', 'hemorragieInconscient', 'reperage'] as const;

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
    // EDOC 13 l.288 ; VDM 12 l.554
    reperage: (get, set, step, hero) => {
      const cible = inBattleId(get().battle, String(step.meta?.cibleId));
      if (!hero || !cible || !step.result) return;
      if (step.meta?.tenebres) {
        if (!step.result.success) return {};
        percerLesTenebres(hero, cible.id, get().catalogue);
        set(touchActors(get()));
        return {};
      }
      if (auDRRequis(step.result, step.requireSL ?? 0)) {
        const farde = apercoit(hero, cible, get().catalogue, 'adversaire');
        reperer(hero, cible, get().catalogue);
        hero.activeEffects = hero.activeEffects?.filter((e) => !e.effectId?.startsWith(memoireDeLInvisible(cible.id)));
        set(touchActors(get()));
        const nom = nomDe(cible);
        return farde ? { applique: [{ sorte: 'revelation', revele: hasSecondeVue(hero, get().catalogue) ? { quoi: 'magie', nom, vents: [], sort: true } : { quoi: 'apparenceFardee', nom } }] } : {};
      }
      if (!step.meta?.surprend) return {};
      const applique = applyOps(hero, [{ op: 'condition', id: { id: COND.surpris }, value: 1 }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source: { kind: 'regle', id: 'adversaire-invisible' } });
      set(touchActors(get()));
      return { applique };
    },
    // Étape `testDAgir` : un `echec` déclaré s'applique ; au dernier des autres Tests, un échec parmi eux insère l'étape de CHOIX.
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
      return choix ? { insert: [choix] } : {};
    },
    // Étape `choixDAgir` : applique l'issue sur la battle COURANTE (le tour du porteur vient de démarrer).
    choixDAgir: (get, set, step, hero) => {
      if (!hero) return;
      return { applique: perdreAuTour(get, set, hero, step.chosen === 'mouvement' ? 'action' : 'movement') };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
