import { gestesDesEffets } from '../../engine/gesteOffert';
import { nomDe } from '../../engine/nom';
import type { BattleState, GesteDeSuite } from '../etatDeBataille';
import { tourEnCoursDe } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { GesteRetenu as GesteDeLIA } from '../gestesDeLIA';
import type { Combatant, Difficulty } from '../../engine/types';
import { evDuGeste, evLines, prolonger } from '../combatLog';
import type { CombatEvent, CombatEventKind } from '../combatLog';
import type { TEMPO } from '../monde/tempo';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { setContact, clearContact } from '../../engine/engagement';
import { direLElan, perdreLElan } from '../../engine/elan';
import type { RegleDElan } from '../../engine/elan';
import { spendableAdvantage } from './advantagePool';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { faitsDuLieu } from '../faitsDuLieu';
import { inBattleId, corpsEntraines } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { canTakeAction } from '../../engine/porteeDUnTest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { climbEdgeBetween } from '../monde/escalade';
import { echelleDe } from '../../geometry/grid';
import { casesParcourues } from '../mount';
import { losClear, pointDeVueDe } from '../monde/lineOfSight';
import { gacherLaVisee } from '../visee';
import { etiquettesDesObjetsPortes } from '../monde/porteurs';
import { PSY, indiceDePeur } from '../../engine/psychology';
import { voileDuLieu } from '../meteoDuLieu';
import { tileKey } from '../monde/path';
import type { Pt } from '../monde/path';
import { distanceEntre } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { combatAdvanceBlocked } from '../combatGate';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { pushCombatStep, drainPendingLog } from '../effets/journal';
import { runCombatFlow } from './triggeredTest';
import { simpleBatchTestStep, type TestAEnjeu } from './jetDuTestDeclenche';
import { frappeDArmeJouable, availableAttacks } from '../effetsDeManoeuvre';
import type { AttackOption } from '../effetsDeManoeuvre';
import type { ArgumentsDuReglage } from '../reglagesDuJet';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { jouerPourLIA, passerDevant } from '../piloteDeCascade';
import type { ActionsDuNoyau } from '../actionsDuNoyau';
import { surfaceDuJet } from '../surfaceDesJets';
import { entreeDeGeste } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { conditionsTenues } from '../soldeDuJet';
import { cesserDeChanter } from '../chantDuVent';
import { activeCombatant } from './arme';
import type { ActionId } from './arme';
import { peursDApproche, groupesDesSources } from './psychologie';
import { COND } from '../../engine/etatsNommes';

/** Un geste que mène le pilote du tour, devant tout geste de l'IA : sa frappe, ou sa Charge pas à pas. */
export const estPilotee = (geste: GesteDeSuite | undefined): geste is Extract<GesteDeSuite, { reprise?: GesteDeSuite }> =>
  geste?.kind === 'frappePilotee' || geste?.kind === 'chargeDeChoc';

/** Le tour de ce combattant attend encore l’ouverture de sa frappe pilotée. */
export function frappePiloteeEnAttente(battle: BattleState, id: string): boolean {
  return estPilotee(tourEnCoursDe(battle, id)?.suite?.geste);
}

/** Chaque genre de geste différé : `tenue` de sa reprise parquée ; `decideParLIA` — un geste que l'IA a décidé, qui ne
 *  part que si elle tient toujours le siège ; `consomme` — le budget du tour qu'il dépense, caduc si ce budget a été
 *  dépensé depuis la décision (« poursuivre » à la place, `budgetCaduc`). */
export const GENRES_DE_GESTE: Record<GesteDeSuite['kind'], { tenue: keyof typeof TEMPO; decideParLIA: boolean; consomme?: 'action' | 'frappe' | 'mouvement' }> = {
  frappePilotee: { tenue: 'preAttack', decideParLIA: false },
  chargeDeChoc: { tenue: 'preAttack', decideParLIA: false },
  frappe: { tenue: 'preAttack', decideParLIA: true, consomme: 'frappe' },
  sort: { tenue: 'aimTelegraph', decideParLIA: true, consomme: 'action' },
  zone: { tenue: 'aimTelegraph', decideParLIA: true, consomme: 'action' },
  deplacer: { tenue: 'moveTelegraph', decideParLIA: true, consomme: 'mouvement' },
  poursuivre: { tenue: 'enemyAdvance', decideParLIA: false },
};

/** Le budget que dépense `geste` l'est-il déjà ? L'Action : prise, ou que l'acteur ne peut prendre ; la frappe : ni
 *  l'Action ni une attaque d'Arme gratuite (`frappeDArmeJouable`) ; le Mouvement : parcouru depuis la décision.
 *  LDB 13 l.14 ; LDB 21 l.33 */
export function budgetCaduc(battle: BattleState, acteur: Combatant, geste: GesteDeSuite, cat: Catalogue): boolean {
  switch (GENRES_DE_GESTE[geste.kind].consomme) {
    case 'action': return !('libre' in geste && geste.libre) && (battle.acted || !canTakeAction(acteur, cat));
    case 'frappe': return !frappeDArmeJouable(battle, acteur, cat);
    case 'mouvement': return geste.kind === 'deplacer' && casesParcourues(battle) > geste.mouvementAvant;
    default: return false;
  }
}

/** Le geste que `acteur` vient de jouer a passé la main (la frappe gratuite de sa Fuite l'a abattu, LDB 15 l.61) : le
 *  tour en cours est celui d'un autre, que rien de ce geste n'arme ni ne finit. */
export const tourPasse = (battle: BattleState, acteur: Combatant): boolean => activeCombatant(battle)?.id !== acteur.id;

/** L'offre d'attaque que le geste de l'IA arme pour frapper de `weaponUid` : celle qui porte cette arme (poste
 *  servi, attaque naturelle armée), sinon l'attaque de l'arme tenue. Sa porte teste l'arme de l'offre. */
export function offreDuGeste(get: Get, acteur: Combatant, weaponUid: string | undefined): AttackOption | undefined {
  const offres = availableAttacks(get().scene, acteur, get().battle!, get().catalogue).filter((o) => !o.refus);
  return offres.find((o) => !!weaponUid && o.weaponUid === weaponUid) ?? offres.find((o) => o.kind === 'arme');
}

/** Le geste du joueur qui joue l'offre `offre` de l'actif sur `cible` (#5042) : l'offre s'arme (`armerLAttaque`) et la
 *  cible se clique, `intentionId` armée. */
export function jouerLOffre(get: Get, offre: AttackOption | undefined, cible: Combatant, intentionId?: 'charge'): void {
  if (offre && get().battle!.selectedAttack !== offre.id) get().armerLAttaque(offre.id);
  get().cliquerLaCase({ ...cible.pos! }, cible.id, { confirm: true, ...(intentionId ? { intentionId } : {}) });
}

/** L'Empoignade de l'IA au geste du joueur (#5245) : l'offre `offreId` s'arme et l'adversaire se clique (`jouerLOffre`) ;
 *  la cascade tranche le choix d'ouverture et l'issue. LDB 14 l.159 ; LDB 85 l.405 */
export function empoignerParLeGeste(get: Get, acteur: Combatant, foe: Combatant, offreId: string): void {
  const offre = availableAttacks(get().scene, acteur, get().battle!, get().catalogue).find((o) => o.id === offreId);
  if (!offre) return;
  jouerSousLePiloteIA(get, acteur, () => jouerLOffre(get, offre, foe));
}

/** Les porteurs d'un déplacement, dont l'hôte peut attendre la marche : l'acteur, et ceux qui l'accompagnent
 *  (`corpsEntraines`). */
export function porteursDuDeplacement(battle: Pick<BattleState, 'combatants'>, acteur: Combatant): readonly string[] {
  return corpsEntraines(battle, acteur).map((c) => c.id);
}

/** Émet les effets de l’approche, à l'`allure` de l'action qui la résout, et désigne les porteurs dont l’hôte peut
 *  attendre la marche. */
export function emettreLApproche(battle: Pick<BattleState, 'combatants'>, acteur: Combatant, parcours: Pt[], allure?: ActionId): readonly string[] | undefined {
  const porteurs = porteursDuDeplacement(battle, acteur);
  for (const id of porteurs) bus.emit(EVT.ANIM_MOVE, { id, path: parcours, allure });
  return parcours.length > 1 ? porteurs : undefined;
}

/** Le geste `franchir` d'escalade de `mover` dont le chemin franchit une arête `WallSeg.climb` sans Test, celui de
 *  `franchirLArete` ; le clic-sol et l'approche qui précède une frappe (`attackClickCommit`) l'écrivent. LDB 85 l.160-162 ; #504 */
export function journaliserLEscalade(get: Get, mover: Combatant, path: readonly Pt[]): void {
  const scene = get().scene;
  if (scene && path.some((p, i) => i > 0 && climbEdgeBetween(scene, path[i - 1], p, get().catalogue)?.climb)) {
    const b = get().battle!;
    b.log = prolonger(get(), b.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'franchir', passage: 'escalade' })]);
  }
}

/** Au plus autant de re-décisions d'un tour d'IA (geste refusé, tour resté sans suite) avant qu'il ne finisse. */
export const REDECISIONS_DU_TOUR_MAX = 3;

/** Un tour est EN JEU : sa décision ou son geste, jusqu'à leur retour synchrone (#5042). La pile d'appels est celle
 *  d'un seul état : le drapeau ne couvre qu'elle. */
export let tourEnJeu = false;

/** Joue `jouer` dans le tour EN JEU (`tourEnJeu`) ; la plus externe des imbrications le referme. */
export function enJeu(jouer: () => void): void {
  const externe = !tourEnJeu;
  tourEnJeu = true;
  try {
    jouer();
  } finally {
    if (externe) tourEnJeu = false;
  }
}

/** Joue `geste` au nom de l'IA qui conduit `acteur` en combat (`jouerPourLIA`), puis la cible d'un couple monté que
 *  demande le geste (LDB 14 l.179), `cibleId`, celle de la décision, au même pilote. Un refus s'y tait : il se lit à
 *  l'état inchangé (`rienNaBouge`). */
export function jouerSousLePiloteIA(get: Get, acteur: Combatant, geste: (actions: ActionsDuNoyau) => void, cibleId?: string): RaisonDuRefus | null {
  const refus = jouerPourLIA(get, acteur.id, geste);
  if (cibleId && get().pendingMountTarget) jouerPourLIA(get, acteur.id, (a) => a.fenetreChoisir('cibleDeMonture', 'cible', cibleId));
  const tour = tourEnCoursDe(get().battle!, acteur.id);
  if (tour?.reglages && !combatAdvanceBlocked(get()) && !frappePiloteeEnAttente(get().battle!, acteur.id)) delete tour.reglages;
  return refus;
}

/** Joue le geste `geste` de la barre (`gesteVoulu`), consigné au tour, refusé ou non : il ne s'y rejoue pas. Rend son refus. #5042 */
export function jouerLeGesteVoulu(get: Get, acteur: Combatant, geste: GesteDeLIA): RaisonDuRefus | null {
  const tour = tourEnCoursDe(get().battle!, acteur.id);
  if (tour) tour.gestesJoues = [...(tour.gestesJoues ?? []), geste.cle];
  return jouerSousLePiloteIA(get, acteur, geste.jouer, geste.cibleId);
}

/** Les réglages `gestes` que la décision de l'IA pose sur l'étape d'attaque que son prochain geste ouvre à `acteur` :
 *  le jeu d'office les joue avant son dé (`prendreLesReglagesDeLaDecision`). */
export function poserLesReglages(get: Get, acteur: Combatant, gestes: readonly ArgumentsDuReglage[]): void {
  const tour = tourEnCoursDe(get().battle!, acteur.id);
  if (!tour) return;
  if (gestes.length) tour.reglages = gestes;
  else delete tour.reglages;
}

/** Ce qu'un geste de l'IA peut changer à son tour : armements, Action, Mouvement, position, Avantage dépensable,
 *  psychologie, objets, gratuites jouées, gestes de ses effets. */
export function etatDuGeste(get: Get, acteur: Combatant): { armements: number; acted: boolean; mouvement: number; pos: string; avantage: number; psy: string; objets: string; gratuites: string; gestes: string } {
  const battle = get().battle!;
  const moi = inBattleId(battle, acteur.id) ?? acteur;
  return {
    armements: tourEnCoursDe(battle, acteur.id)?.armements ?? 0, acted: battle.acted, mouvement: casesParcourues(battle), pos: moi.pos ? tileKey(moi.pos.x, moi.pos.y, moi.pos.z ?? 0) : '',
    avantage: spendableAdvantage(battle, moi), psy: JSON.stringify(moi.psychState ?? []), objets: JSON.stringify(moi.items ?? []), gratuites: JSON.stringify(moi.freeAttacksThisTurn ?? {}), gestes: JSON.stringify(gestesDesEffets(moi)),
  };
}

/** Le geste de l'IA a-t-il été refusé ? Aucune fenêtre ne s'est ouverte et rien de son tour n'a bougé (#5042). */
export function rienNaBouge(get: Get, acteur: Combatant, avant: ReturnType<typeof etatDuGeste>): boolean {
  if (combatAdvanceBlocked(get())) return false;
  const apres = etatDuGeste(get, acteur);
  return (Object.keys(avant) as (keyof typeof avant)[]).every((k) => apres[k] === avant[k]);
}

/** LDB 21 (Psychologie) l.27, Test de la fiche `calme-d-approche`. L'unité de la règle est LE DÉPLACEMENT :
 *  appelé une fois, APRÈS le déplacement COMPLET de `mover`, il compare la position de DÉPART
 *  (`fromPos`) à sa position d'ARRIVÉE — les cases traversées n'existent pas pour la règle. Tout
 *  combattant qui le craint (Peur active non vaincue) et dont il a fini plus près fait le Test
 *  `calme-d-approche` › `source-se-rapproche` ; la source, elle, ne jette RIEN (Test simple, aucune opposition). Les craintifs appelés par
 *  CE déplacement et affrontant la MÊME entrée de règle (la Peur de cette source, à cet Indice) forment
 *  UNE BANDE influençable quand ils sont pilotés à la main ; les autres (ennemi, héros auto) restent
 *  résolus INLINE par le même Flow — patron EXACT de la Surprise (`resolveAmbush`). La conséquence PURE
 *  de l'échec (1 État Brisé) est une op `condition` portée par la branche `echec`. */
export function approachFearTrigger(get: Get, set: SetFn, mover: Combatant, fromPos: Pt, toPos?: Pt): boolean {
  const arrivee = toPos ?? mover.pos;
  if (!arrivee || !eprouverLApproche(get, set, corpsEntraines(get().battle, mover).map((x) => x.id), fromPos, arrivee, mover)) return false;
  // Inline (mover ennemi → héros auto/ennemi craintif) : les lignes partent dans la file différée. Le héros
  // manuel suspend (cascade) et n'en pousse aucune. On les folde dans le `battle.log` que le `move` réécrit.
  const verses = drainPendingLog(get, set);
  const vivante = get().battle;
  if (vivante) vivante.log = prolonger(get(), vivante.log, verses);
  return true;
}

/** Le Test de chacun de ceux que les sources `corps`, venues ensemble de `fromPos` à `arrivee`, ont fini par approcher, elles ou les
 *  objets que porte `mover` ; les lignes des Tests joués sans fenêtre restent en file. Rend si un Test est dû. LDB 21 l.27 */
export function eprouverLApproche(get: Get, set: SetFn, corps: readonly string[], fromPos: Pt, arrivee: Pt, mover?: Combatant): boolean {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  if (!battle) return false;
  const portees = mover ? etiquettesDesObjetsPortes(mover, objetDuNarratif(campaignNarratif, cat), cat) : [];
  const venues = new Set(corps), objets = new Set(portees.map((s) => s.id));
  const dues: { c: Combatant; indice: number | undefined; sourceIds: readonly string[] }[] = [];
  for (const c of battle.combatants) {
    const pos = c.pos;
    if (venues.has(c.id) || isOutOfAction(c, cat) || !pos) continue;
    if (distanceEntre(echelleDe(scene), arrivee, pos) >= distanceEntre(echelleDe(scene), fromPos, pos)) continue;
    const peurs = peursDApproche(battle, c, cat).filter((p) => p.sourceId !== undefined && (venues.has(p.sourceId)
      || (mover && objets.has(p.sourceId) && scene !== null && losClear(scene, pointDeVueDe(c, pos), pointDeVueDe(mover, arrivee), voileDuLieu(get(), c), cat))));
    if (peurs.length) dues.push({ c, indice: indiceDePeur(peurs[0]), sourceIds: peurs.map((p) => p.sourceId!) });
  }
  if (!dues.length) return false;
  // Le foyer est l'ENTRÉE de psychologie affrontée (`peur`), qui porte déjà son enjeu et sa fiche — pas
  // un gabarit de `kind` : c'est la MÊME Peur que celle des Tests de Round. Sa source et son Indice font donc la
  // CLÉ de bande (deux sources ou deux Indices = deux règles en jeu, donc deux fenêtres).
  const testFor = ({ indice, sourceIds }: Pick<(typeof dues)[number], 'indice' | 'sourceIds'>): TestAEnjeu & { difficulty: Difficulty; label: string } => ({
    ...testDeRegle('calme-d-approche', 'source-se-rapproche', cat),
    contexte: 'psych', psych: PSY.peur, psychGroups: groupesDesSources({ battle, sources: portees }, sourceIds, cat), // ADE II 34 l.11
    stake: combatStakeRef('combat-psychologie', { entryId: PSY.peur, ...(indice !== undefined ? { values: { indice } } : {}) }, cat),
  });
  const branches = {
    onSuccess: EMPTY_FLOW, // réussite : garde son sang-froid, rien à faire
    onFail: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.brise }, value: 1 }] } } as Flow,
  };
  // La Peur affrontée est la source de ses Tests : leurs lignes la nomment, d'où naît son geste.
  const opsCtx = { source: { kind: 'psychologie', id: PSY.peur } } as const;
  const bandes = new Map<string, typeof dues>();
  // SURFACE (#1262), pas affordance locale : le craintif d'un AUTRE siège a SA rangée dans la bande.
  const enBande = dues.filter((d) => surfaceDuJet(get, d.c.id));
  for (const d of enBande) {
    const cle = `${d.sourceIds.join('+')}-${d.indice ?? ''}`;
    bandes.set(cle, [...(bandes.get(cle) ?? []), d]);
  }
  for (const [cle, craintifs] of bandes) {
    // DEUX déplacements de la même source dans la même cascade = deux bandes de MÊME clé de règle : la
    // fabrique à `index` (pushStep) les distingue, sans quoi `jetLancer('cascadeEnBande')` retrouverait la première.
    // La bande est MONTÉE DANS la fabrique (et non recopiée après coup) : l'id indexé fait partie de la
    // déclaration, et l'étape sort mintée du socle.
    const ft = testFor(craintifs[0]);
    pushCombatStep(set, (index) => simpleBatchTestStep(
      craintifs.map((d) => d.c), ft, branches, EMPTY_FLOW, `approach-fear-${cle}-${index}`, conditionsTenues(get()), opsCtx, get().battle, faitsDuLieu(get),
    ));
  }
  for (const d of dues.filter((x) => !enBande.includes(x))) {
    const ft = testFor(d);
    runCombatFlow({ get, set, target: d.c, caster: d.c, label: ft.label, opsCtx }, testFlow<Effect>(ft, branches.onSuccess, branches.onFail));
  }
  return true;
}

/** Enregistre le déplacement COMPLET de `c` (`from` → `to`, à défaut là où il est) comme événement d'approche
 *  EN ATTENTE. Le déclencheur (LDB 21 l.27) ne s'évalue qu'à l'IRRÉVOCABILITÉ du déplacement : premier dé
 *  de l'acteur (`eprouverAvantLeDe`), réaction à sa Charge (`subirLaCharge`), Action prise (`markActed`) ou fin de tour
 *  (`advanceTurn`), au premier des quatre. Un déplacement encore
 *  révocable (`annulerLeDeplacement`, charge annulée avant le jet) est purgé par `clearApproachMoves`. Un
 *  déplacement = UN événement : deux déplacements dans le tour en laissent deux. */
export function noteApproachMove(c: Combatant, from: Pt, to = c.pos): void {
  if (!to) return;
  c.approcheEprouvee = undefined;
  c.approachMoves = [...(c.approachMoves ?? []), { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } }];
}

/** Purge les événements d'approche en attente de `c` — le déplacement a été DÉFAIT (la position d'avant
 *  est restaurée), il n'a donc jamais eu lieu. */
export function clearApproachMoves(c: Combatant | null | undefined): void {
  if (c) c.approachMoves = undefined;
}

/** Consomme les événements d'approche en attente de `c` : chacun rejoue `approachFearTrigger` sur SON
 *  déplacement complet (départ→arrivée de cet événement, la position courante ne décide pas). Consommés
 *  d'abord : jamais deux Tests pour le même déplacement. Rend si un Test est dû. */
export function sealApproachMoves(get: Get, set: SetFn, c: Combatant | null | undefined): boolean {
  const moves = c?.approachMoves;
  if (!c || !moves?.length) return false;
  c.approachMoves = undefined;
  if (!moves.filter((m) => approachFearTrigger(get, set, c, m.from, m.to)).length) return false;
  c.approcheEprouvee = true;
  return true;
}

/** Celui dont le déplacement en attente a mené là, seul, monté ou porté, l'acteur de l'étape courante encore à jeter, celle de
 *  `rangee` si elle est nommée. LDB 21 l.27 */
export function mobileDuDe(get: Get, rangee: string | undefined): Combatant | undefined {
  const { battle, pendingCascade } = get();
  const etape = pendingCascade?.participants[pendingCascade.cursor];
  if (!etape || etape.result || (rangee ?? etape.id) !== etape.id) return undefined;
  return battle?.combatants.find((c) => c.approachMoves && corpsEntraines(battle, c).some((x) => x.id === etape.actorId));
}

/** Le dé de l'étape courante rend irrévocable le déplacement de `mobile` (`mobileDuDe`) : ceux qu'il a approchés passent leur Test
 *  AVANT ce dé, et un Test dû ferme l'annulation du déplacement. Rend si une bande a pris la place de l'étape : le dé attend
 *  qu'elle soit close. LDB 21 l.27 */
export function eprouverAvantLeDe(get: Get, set: SetFn, mobile: Combatant): boolean {
  return passerDevant(get, set, () => {
    if (sealApproachMoves(get, set, mobile)) set({ battle: { ...garanti(get().battle, mobile.id, 'combat du dé'), moveSnapshot: null } });
  });
}

/** `c` perd tout son élan par `regle`, du fait d'`auteur` ; rend l'évènement du fait d'Avantage de la perte réelle. LDB 14 l.217 ; CRB 037 l.17 ; LDB 10 l.277 */
export const perdreToutLElan = (c: Combatant, regle: RegleDElan, cat: Catalogue, auteur?: string): CombatEvent[] => evLines(direLElan(c, perdreLElan(c, 'tout', regle, cat, auteur)), 'detail', c.id);

/** Pose ou retire l'état au contact du vainqueur `mover` et de `foe` selon son `choix`, `null` à l'égalité ; rend
 *  l'entrée du geste. LDB 62 l.174 ; LDB 12 l.160 */
export function applyAuContact(get: Get, set: SetFn, mover: Combatant, foe: Combatant, choix: 'normal' | 'contact' | null): EntreeDuJournal {
  if (choix === 'contact') setContact(mover, foe);
  else if (choix === 'normal') clearContact(mover, foe);
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  return entreeDeGeste({ id: mover.id, nom: nomDe(mover) }, { verbe: 'auContact', cible: { id: foe.id, nom: nomDe(foe) }, choix });
}

/** Le `BattleState` à poser après une Action gratuite qui rend irrévocable le déplacement de l'actif : l'approche scellée, son
 *  annulation close. LDB 21 l.27 */
export function scellerLeDeplacement(get: Get, set: SetFn): BattleState {
  sealApproachMoves(get, set, activeCombatant(garanti(get().battle, 'battle', 'scellerLeDeplacement')));
  return { ...garanti(get().battle, 'battle', 'scellerLeDeplacement'), moveSnapshot: null };
}

/** L'actif `c` a fait un Test de magie ce Tour, par son Action ou en Action gratuite (`libre`). CRB 021 l.728 ; EDOC 105 l.17 */
export function noterLaMagieDuTour(get: Get, set: SetFn, c: Combatant, libre?: boolean): void {
  cesserDeChanter(get, set, c);
  const { battle } = get();
  if (!battle) return;
  garanti(battle.combatants.find((x) => x.id === c.id), c.id, 'lanceur').incanteCeRound = true;
  if (activeCombatant(battle)?.id === c.id) set({ battle: { ...battle, magieDuTour: libre ? 'libre' : battle.magieDuTour ?? 'action' } });
}

/** Pose `acted` (Action du Tour consommée, ou tour d'une coque IA joué : MDG 72 l.32 ; #1852 ; #1595)
 *  et scelle du même geste les
 *  déplacements en attente de l'acteur — une Action prise interdit `annulerLeDeplacement`, donc le
 *  déplacement est irrévocable et son approche est due (LDB 21 l.27). L'Action prise gâche sa visée
 *  (`gacherLaVisee`). Rend le `BattleState` à poser. */
export function markActed(get: Get, set: SetFn): BattleState {
  // L'acteur se lit dans l'état VIVANT : un effet joué avant (`ecrireActeur`, #2312) a pu remplacer son objet.
  const vivant = garanti(get().battle, 'battle', 'markActed');
  sealApproachMoves(get, set, inBattleId(vivant, vivant.order[vivant.turn]));
  const scelle = garanti(get().battle, 'battle', 'markActed');
  gacherLaVisee(scelle, activeCombatant(scelle), 'action', get().catalogue);
  return { ...scelle, acted: true }; // RE-LU après le scellement : ce qu'il a écrit ne se réverte pas
}

/** L'actif `actif` a joué l'Action d'id `action` : la pose (`markActed`), ferme l'action choisie et la dit au journal du combat. */
export function marquerLActionJouee(get: Get, set: SetFn, actif: Combatant, kind: CombatEventKind, action: ActionId): void {
  const battle = markActed(get, set);
  set({ battle: { ...battle, action: null, log: prolonger(get(), battle.log, [evDuGeste(kind, { id: actif.id, nom: nomDe(actif) }, { verbe: 'joue', entite: { kind: 'action', id: action } })]) } });
}
