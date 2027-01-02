/** Ce que l'ordinateur décide de son tour, et le geste qui le joue. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { type BattleState, type GesteDeSuite, tourEnCoursDe } from '../etatDeBataille';
import { type AiCandTrace, consumeAiRanking } from '../monde/ai/candidats';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { type DecisionDeLIA, type EnemyAction, type EnemyTurnInput, nouveauMemoDeLaDecision } from '../monde/ai/contrat';
import { decisionNotee, malDuChemin } from '../monde/ai';
import { sortDeLAction } from '../monde/ai/frappe';
import type { MoveEnv, Pt } from '../monde/path';
import { barrieresATest, casesDeLaZdE, clampZoneTiles, zonesEnJeu } from '../monde/zones';
import { moveEnv } from '../monde/combatGeometry';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { combatConditionCtx } from './flowEval';
import { chanceDuTest } from '../monde/chanceDuTest';
import { estDUneMenace } from '../compagnies';
import { inBattleId } from '../monde/combatants';
import { empoignerParLeGeste, enJeu, etatDuGeste, jouerLeGesteVoulu, jouerSousLePiloteIA, rienNaBouge, tourEnJeu, tourPasse } from './tourPilote';
import { combatAdvanceBlocked } from '../combatGate';
import { type GesteRetenu, gesteVoulu } from '../gestesDeLIA';
import { surFichesFigees } from '../../engine/fichesFigees';
import { armerLaSuite, poursuivreApresLaFrappe } from './tourDeLIA';
import { canTakeAction } from '../../engine/porteeDUnTest';
import { stacks } from '../../engine/pionsDEtat';
import { areGrappling } from '../../engine/grapple';
import { executerPoussee } from '../pousseeDeCombat';
import { posteDeLaBataille, rechargeDuTour } from '../monde/shipPostes';
import { franchirLaConscience } from '../infraction';
import { portDe } from '../../engine/actesReconnus';
import { servirLaPiece } from './pieces';
import { EVT, bus } from '../bus';
import { casesParcourues, ciblesDeLaMonture, mountOf } from '../mount';
import { buildAiInput } from './vueIA';
import { eprouveUneBarriere, etapeSansBarriere, incantationLibreVoulue } from './derouleDuTour';
import { AI_TURN_LOG, describeAiAction } from './journalIA';
import { frappeDArmeJouable } from '../effetsDeManoeuvre';
import { advanceTurn } from './passageDuTour';
import { TEMPO } from '../monde/tempo';
import { aiApproachPlan, budgetDeCharge, budgetDeCourse, cheminDuDeplacement } from './deplacement';
import { beatHold } from '../combatDirector';
import { garanti } from '../../lib/garanti';
import { ancreDeLaZdE, toucheApresSaPose } from '../../engine/spellRange';
import { ancreDuLanceur } from './lancer';
import { etapeDeFocalisation } from './etapesDuMage';
import { poseAttendue } from './incantation';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { ouvrirLEtape } from '../rollSeam';
import { t as tr } from '../../i18n';
import { ouvrirLaRecharge } from './etapes';
import { checkBattleOver } from './finDeCombat';
import { lacherLeBouclierDuBinome } from '../objetsAuSol';
import { echelleDe } from '../../geometry/grid';
import { budgetsDAllure, refusDeCharge } from '../refusDuTour';
import { attackPlan } from './resolution';
import type { ActionsDuNoyau } from '../actionsDuNoyau';

type GenreDAction = EnemyAction['kind'];
/** L'action de ce genre. */
type ActionDe<K extends GenreDAction> = { [P in GenreDAction]: Extract<EnemyAction, { kind: P }> }[K];

/** La décision d'un tour d'IA en train de se prendre : l'acteur et la bataille vivants, relus après chaque geste (`relire`),
 *  et l'action en vigueur, qu'une re-décision remplace (`decider`). */
interface DecisionDuTour {
  readonly get: Get;
  readonly set: SetFn;
  acteur: Combatant;
  battle: BattleState;
  /** La géométrie porteuse du déplacement : la monture d'un cavalier, dont le couple est solidaire. LDB 14 l.177 */
  readonly geom: Combatant;
  input: EnemyTurnInput;
  decision: DecisionDeLIA;
  action: EnemyAction;
  /** Le classement de la décision jouée (`consumeAiRanking`), relevé à chaque décision : les estimations qui suivent la
   *  rejouent (`gesteVoulu`, `aiApproachPlan`). */
  classement: AiCandTrace[];
  /** L'atteinte des barrières à Test fermées, quand le tour les contourne. VDM 27 l.122-129 */
  contourne?: MoveEnv;
  /** Le geste de la barre qui vaut plus que l'action (`gesteVoulu`), quand l'action en laisse jouer un (`attendLaBarre`). */
  geste?: GesteRetenu;
  pieceServie?: true;
  pousseeJouee?: EnemyAction;
}

/** Décide sur `input` ; une barrière à Test se pèse à la chance de la passer, contre la décision qui la contourne. */
function decider({ get, acteur, battle, geom }: Pick<DecisionDuTour, 'get' | 'acteur' | 'battle' | 'geom'>, input: EnemyTurnInput): Pick<DecisionDuTour, 'decision' | 'action' | 'classement' | 'contourne'> {
  const { catalogue, scene } = get();
  const retenue = (decision: DecisionDeLIA, contourne?: MoveEnv) => ({ decision, action: decision.action, classement: consumeAiRanking(), contourne });
  const ouverte = retenue(decisionNotee(input));
  const { fermees, tests } = barrieresATest(zonesEnJeu({ battle }, catalogue), acteur, battle.combatants, catalogue);
  if (!tests.length) return ouverte;
  const env = moveEnv(scene!, { ...battle, zones: fermees }, geom, catalogue);
  const parContournement = retenue(decisionNotee({ ...input, env, zonePosee: undefined, memoDeLaDecision: nouveauMemoDeLaDecision() }), env);
  const chance = Math.min(...tests.map(({ test, caster = acteur }) => {
    const { joue, difficulty } = resoudreFlowTest(test, { cc: combatConditionCtx(acteur, { caster, catalogue }), sujet: acteur, catalogue });
    return joue ? chanceDuTest(test, acteur, caster, difficulty, catalogue) : 1;
  }));
  return chance * ouverte.decision.utilite < parContournement.decision.utilite ? parContournement : ouverte;
}

/** Relit la bataille et l'acteur : une écriture remplace l'objet du combattant dont le maximum des Blessures bouge
 *  (`transitionDuJeu.ts`), la Frénésie par son Bonus de Force. LDB 21 l.33 */
function relire(d: DecisionDuTour): void {
  d.battle = d.get().battle!;
  d.acteur = inBattleId(d.battle, d.acteur.id) ?? d.acteur;
}

/** Ce que laisse un geste joué avant l'action du tour : l'IA re-décide, sans que le geste compte (`consigne`) s'il ne peut pas
 *  se rejouer ; l'action en vigueur se joue ; ou le tour n'est plus à décider. */
type ApresLeGeste = 'redecide' | 'consigne' | 'joue' | 'rendu';
type JoueurAvantLAction = { readonly [K in GenreDAction]?: (d: DecisionDuTour, action: ActionDe<K>) => ApresLeGeste };

/** Joue `geste` par le verbe du joueur, sans prendre l'Action : l'IA re-décide sur ce qui reste du tour. */
function jouerPuisRedecider({ get, acteur }: DecisionDuTour, geste: (a: ActionsDuNoyau) => void): ApresLeGeste {
  const avant = etatDuGeste(get, acteur);
  jouerSousLePiloteIA(get, acteur, geste);
  if (combatAdvanceBlocked(get())) return 'rendu';
  return rienNaBouge(get, acteur, avant) ? 'joue' : 'redecide';
}

/** Le geste de la barre qui vaut plus que la décision ; celui qui prend l'Action laisse la suite du tour. */
function jouerLeGesteDeLaBarre({ get, set, acteur, geste }: DecisionDuTour): ApresLeGeste {
  if (!geste) return 'joue';
  const prendLAction = geste.economie === 'action' && !get().battle!.acted;
  jouerLeGesteVoulu(get, acteur, geste);
  if (combatAdvanceBlocked(get()) || tourPasse(get().battle!, acteur)) return 'rendu';
  if (prendLAction && get().battle!.acted) {
    poursuivreApresLaFrappe(get, set, acteur);
    return 'rendu';
  }
  return tourEnCoursDe(get().battle!, acteur.id)?.gestesJoues?.includes(geste.cle) ? 'consigne' : 'redecide';
}

/** Les gestes que l'IA joue sans son Action, puis re-décide : un geste sans effet laisse l'action en vigueur se jouer. */
const AVANT_L_ACTION: JoueurAvantLAction = {
  // LDB 17 l.57-61
  depenseDeRessource: ({ get, acteur }, { id }) => {
    const avant = stacks(acteur, id, get().catalogue);
    get().depenserLaDetermination(acteur.id, 'retirerUnEtat', id);
    return stacks(acteur, id, get().catalogue) < avant ? 'redecide' : 'joue';
  },
  // Briser l'Empoignade, un lien à la fois. LDB 14 l.159
  empoignade: (d, { targetId, resolution }) => {
    if (resolution !== 'briser') return jouerLeGesteDeLaBarre(d);
    const { get, acteur } = d;
    const foe = inBattleId(get().battle!, targetId);
    if (!foe) return 'joue';
    empoignerParLeGeste(get, acteur, foe, 'grapple');
    const [moi, lui] = [inBattleId(get().battle!, acteur.id), inBattleId(get().battle!, foe.id)]; // le geste a pu réécrire les porteurs
    return !moi || !lui || areGrappling(moi, lui) ? 'joue' : 'redecide';
  },
  poussee: (d, action) => {
    if (d.pousseeJouee) return 'joue';
    if (executerPoussee(d.get, d.set, d.acteur, action.to)) {
      d.pousseeJouee = action;
      return 'redecide';
    }
    Object.assign(d, decider(d, { ...d.input, movement: 0 }));
    return 'joue';
  },
  // Action gratuite : LDB 13 l.106 ; #3595
  servirLePoste: (d, { posteUid }) => {
    const { get, set, acteur } = d;
    const poste = posteDeLaBataille(posteUid, get().battle!.combatants)?.poste;
    if (!poste || d.pieceServie || (poste.crewIds ?? []).includes(acteur.id)) return 'joue';
    d.pieceServie = true;
    const passe = franchirLaConscience(get, set, acteur, [portDe([poste.item])]); // LDB 41 l.76
    if (!passe) return 'joue';
    servirLaPiece(get, set, passe, acteur, poste);
    bus.emit(EVT.SCENE_DIRTY);
    return 'redecide';
  },
  franchir: (d, { vers, geste }) => jouerPuisRedecider(d, (a) => a.franchirLArete(vers, geste)),
  saut: (d, { arrivee }) => jouerPuisRedecider(d, (a) => a.cliquerLaCase(arrivee, undefined, { confirm: true, intentionId: 'saut' })),
  ouvrirLaPorte: ({ get, acteur }, { porte }) => {
    const { scene } = get();
    jouerSousLePiloteIA(get, acteur, (a) => a.actionnerLaPorte(porte));
    return get().scene === scene ? 'joue' : 'redecide';
  },
};
const avantLAction = <K extends GenreDAction>(d: DecisionDuTour, kind: K, action: ActionDe<K>): ApresLeGeste =>
  (AVANT_L_ACTION[kind] ?? jouerLeGesteDeLaBarre)(d, action);

/** L'action `action` laisse-t-elle d'abord jouer un geste de la barre (`jouerLeGesteDeLaBarre`) ? */
const attendLaBarre = (action: EnemyAction): boolean => !AVANT_L_ACTION[action.kind] || (action.kind === 'empoignade' && action.resolution !== 'briser');

/** La décision de `tour` et le geste qui la précède, lus d'un trait sur la bataille telle qu'elle est : rien ne s'y écrit. */
const decisionLue = (tour: Pick<DecisionDuTour, 'get' | 'acteur' | 'battle' | 'geom'>): Pick<DecisionDuTour, 'input' | 'decision' | 'action' | 'classement' | 'contourne' | 'geste'> =>
  surFichesFigees([tour.acteur, ...tour.battle.combatants], () => {
    const { get, acteur } = tour, input = buildAiInput(acteur, get);
    const decidee = decider(tour, input);
    return { input, ...decidee, geste: attendLaBarre(decidee.action) ? gesteVoulu({ get, moi: acteur, input, decision: decidee.decision }) : undefined };
  });

/** Au plus autant de gestes joués avant l'action d'un tour. */
const GESTES_AVANT_L_ACTION_MAX = 8;

/** La DÉCISION du tour de l'IA (`decisionNotee`), ses gestes sans Action (`AVANT_L_ACTION`), puis le jeu de l'action décidée
 *  (`ACTIONS_DU_TOUR`) : une entrée d'`AI_TURN_LOG` par décision. Rejouée sur le budget vivant (`redeciderLeTour`). */
export function deciderLeTour(get: Get, set: SetFn, enemy: Combatant): void {
  if (!tourEnJeu) return enJeu(() => deciderLeTour(get, set, enemy));
  const battle = get().battle!;
  const tour = { get, set, acteur: enemy, battle, geom: mountOf(battle, enemy) ?? enemy };
  const d: DecisionDuTour = { ...tour, ...decisionLue(tour) };
  for (let reste = GESTES_AVANT_L_ACTION_MAX; reste > 0;) {
    const apres = avantLAction(d, d.action.kind, d.action);
    if (apres === 'rendu') return;
    if (apres === 'joue') break;
    if (apres === 'redecide') reste--;
    relire(d);
    Object.assign(d, decisionLue(d));
  }
  relire(d);
  const libre = incantationLibreVoulue(get, d.acteur, d.input, d.action);
  if (libre) d.classement = consumeAiRanking();
  consignerLaDecision(d, libre ?? (d.action.kind === 'fin' ? d.pousseeJouee ?? d.action : d.action));
  if (libre) return armerLIncantation(d, libre, true);
  if (d.acteur.riderId && !(d.action.kind === 'deplacement' && d.action.fuite)) return jouerLaMonture(d);
  jouerLAction(d, d.action.kind, d.action);
}

/** L'entrée d'`AI_TURN_LOG` de la décision jouée. */
function consignerLaDecision({ battle, acteur, classement }: DecisionDuTour, jouee: EnemyAction): void {
  AI_TURN_LOG.push({ round: battle.round, id: acteur.id, label: acteur.label, action: describeAiAction(jouee), top: classement, ...(tourEnCoursDe(battle, acteur.id)?.redecisions ? { redecision: true as const } : {}) });
  if (AI_TURN_LOG.length > 400) AI_TURN_LOG.shift();
}

/** Le tour d'une monture chevauchée : la frappe d'une de ses cibles, sinon rien. Sa fuite imposée (`fleeMove`) se joue comme
 *  celle de tout acteur. LDB 14 l.177, l.180 ; AA 67 l.29-38 ; CRB 036 l.237, l.239 ; CRB 115 l.274 ; CRB 042 l.67 ; #6793 */
function jouerLaMonture(d: DecisionDuTour): void {
  const { get, acteur, battle, input } = d;
  const { catalogue } = get();
  const cible = frappeDArmeJouable(battle, acteur, catalogue)
    ? ciblesDeLaMonture(get().scene, battle, acteur, catalogue, tourEnCoursDe(battle, acteur.id)?.ciblesRefusees).find((c) => !input.cibleInterdite?.(c.id)) : undefined;
  if (cible) annoncerLaFrappe(d, { targetId: cible.id });
  else passer(d);
}

const passer = ({ get, set }: DecisionDuTour): void => advanceTurn(get, set);

/** L'attaque, de mêlée ou de tir, se joue par le geste du joueur après son télégraphe, qu'`armerLaSuite` pose. */
function annoncerLaFrappe({ get, set, acteur }: DecisionDuTour, { targetId, weaponUid, deuxArmes }: { targetId: string; weaponUid?: string; deuxArmes?: true }): void {
  armerLaSuite(get, set, acteur, { kind: 'frappe', cibleId: targetId, ...(weaponUid ? { weaponUid } : {}), ...(deuxArmes ? { deuxArmes } : {}) }, TEMPO.aimTelegraph);
}

/** Télégraphe d'un déplacement : le chemin et l'arrivée se montrent, puis le mouvement et sa suite se jouent après la tenue. */
function annoncerLeDeplacement({ get, set, acteur, battle, geom, contourne }: DecisionDuTour, to: Pt, suite: Partial<Pick<Extract<GesteDeSuite, { kind: 'deplacer' }>, 'thenTargetId' | 'allure'>> = {}): void {
  const path = cheminDuDeplacement(get().scene!, battle, geom, acteur.pos!, to, get().catalogue, { env: contourne, enCourse: suite.allure === 'course' || undefined });
  const vers = (contourne && path && etapeSansBarriere(get, acteur, geom, path)) || to;
  set({ actorMove: { id: acteur.id, path: path ?? [{ ...acteur.pos! }, { ...to }] }, battle: { ...battle } });
  bus.emit(EVT.SCENE_DIRTY);
  armerLaSuite(get, set, acteur, { kind: 'deplacer', vers: { ...vers }, allure: 'marche', mouvementAvant: casesParcourues(battle), ...suite }, beatHold(get, 'moveTelegraph'));
}

/** Télégraphe d'une incantation : la ligne vers sa cible, ou les cases de sa Zone d'Effet, celle du Sort choisi. */
function armerLIncantation({ get, set, acteur, input }: DecisionDuTour, action: ActionDe<'incantation' | 'incantationDeZone'>, libre?: true): void {
  const commun = { spellId: action.spell, ...(action.supportUid !== undefined ? { supportUid: action.supportUid } : {}), ...(libre ? { libre } : {}) };
  const annoncer = (geste: GesteDeSuite): void => {
    bus.emit(EVT.SCENE_DIRTY);
    armerLaSuite(get, set, acteur, geste, TEMPO.aimTelegraph);
  };
  if (action.kind === 'incantation') {
    const cible = garanti(inBattleId(get().battle!, action.targetId), action.targetId, 'cible du sort de l’IA');
    set({ actorAim: { fromId: acteur.id, toId: cible.id, kind: 'incantation' } });
    return annoncer({ kind: 'sort', cibleId: cible.id, ...commun });
  }
  const choisi = sortDeLAction(input.spells, action);
  const forme = garanti(choisi && typeof choisi.shape === 'object' ? choisi.shape.area : undefined, action.spell, 'forme de la Zone d’Effet');
  const sort = choisi?.data;
  const auLanceur = !!sort && ancreDeLaZdE(sort) === 'caster';
  const centre = auLanceur ? ancreDuLanceur(sort, acteur) ?? action.center : action.center;
  const { scene } = get();
  const pose = auLanceur && toucheApresSaPose(sort.effects) ? poseAttendue(get(), acteur, sort) : undefined;
  const cases = pose ? clampZoneTiles(pose.cases, scene?.dimensions) : casesDeLaZdE(forme, acteur.pos ?? centre, centre, centre.z, scene);
  set({ actorAoe: { casterId: acteur.id, cases } });
  annoncer({ kind: 'zone', centre, ...commun });
}

/** Joue `geste` par le verbe du joueur, puis poursuit le tour après la tenue `tenue` ; refusé, sans que rien bouge, il finit.
 *  Une fenêtre ouverte reprend le tour à sa clôture. #5042 */
function jouerPuisPoursuivre(d: DecisionDuTour, geste: (a: ActionsDuNoyau) => void, tenue: Parameters<typeof beatHold>[1]): void {
  const { get, set, acteur } = d;
  const avant = etatDuGeste(get, acteur);
  jouerSousLePiloteIA(get, acteur, geste);
  if (combatAdvanceBlocked(get())) return;
  if (rienNaBouge(get, acteur, avant)) return passer(d);
  armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, tenue));
}

/** L'action d'un tour, jouée si l'acteur a son Action, sinon passée. LDB 16 l.125 */
const siLAction = <A extends EnemyAction>(jouer: (d: DecisionDuTour, action: A) => void) => (d: DecisionDuTour, action: A): void => (canTakeAction(d.acteur, d.get().catalogue) ? jouer : passer)(d, action);

/** Le jeu de chaque action décidée. Un geste d'avant l'action (`AVANT_L_ACTION`) resté sans effet passe le tour : l'acteur n'a pas
 *  d'autre action légale. */
const ACTIONS_DU_TOUR: { readonly [K in GenreDAction]: (d: DecisionDuTour, action: ActionDe<K>) => void } = {
  fin: (d, action) => (d.input.env.enElan ? jouerLeDeplacement(d, action) : passer(d)),
  prier: passer,
  poussee: passer,
  servirLePoste: passer,
  depenseDeRessource: passer,
  franchir: passer,
  saut: passer,
  ouvrirLaPorte: passer,
  incantation: siLAction((d, action) => armerLIncantation(d, action)),
  incantationDeZone: siLAction((d, action) => armerLIncantation(d, action)),
  sortieDuCombat: (d) => {
    const { get, acteur } = d;
    if (estDUneMenace(get(), acteur.id)) return passer(d);
    jouerSousLePiloteIA(get, acteur, (a) => a.quitterLeCombat());
    const battle = get().battle;
    if (!battle || inBattleId(battle, acteur.id)?.exitReason !== 'fuite') passer(d);
  },
  gesteOffert: (d, { gesteId, cibleId }) => jouerPuisPoursuivre(d, (a) => a.jouerLeGesteOffert(d.acteur.id, gesteId, cibleId), 'enemyAdvance'),
  defensive: (d) => jouerPuisPoursuivre(d, (a) => a.prendreLaDefensive(), 'enemyAdvance'),
  manoeuvreSurSoi: (d, { maneuverId }) => jouerPuisPoursuivre(d, (a) => a.manoeuvrerSurSoi(maneuverId), 'enemyAdvance'),
  ramassage: (d, { entityId, key }) => jouerPuisPoursuivre(d, (a) => a.ramasserLObjet(entityId, key), 'afterMove'),
  eteindreLaCoque: siLAction((d) => jouerPuisPoursuivre(d, (a) => a.eteindreLaCoque(), 'afterMove')), // EER 014 l.79
  attaqueDeZone: (d, { attaqueId }) => {
    const { get, set, acteur } = d;
    const avant = etatDuGeste(get, acteur);
    jouerSousLePiloteIA(get, acteur, (a) => a.lancerLAttaqueDeZone(attaqueId));
    if (rienNaBouge(get, acteur, avant)) return passer(d);
    poursuivreApresLaFrappe(get, set, acteur);
  },
  survol: (d, { to }) => annoncerLeDeplacement(d, to),
  // LDB 46 l.131-135
  focalisation: siLAction((d, { spell }) => {
    const { get, set, acteur } = d;
    const sort = entreeDe('spells', spell, get().catalogue);
    const step = sort && etapeDeFocalisation(get, acteur, sort);
    if (!step) return passer(d);
    if (ouvrirLEtape(get, set, step, tr('fenetre.focalisation'))) armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }),
  tir: annoncerLaFrappe,
  melee: annoncerLaFrappe,
  // LDB 62 l.333 ; CRB 086 l.296
  rechargement: siLAction((d) => {
    const { get, set, acteur, battle } = d;
    const { campaignNarratif, catalogue, scene } = get();
    const recharge = rechargeDuTour(objetDuNarratif(campaignNarratif, catalogue), acteur, battle, scene, undefined, catalogue);
    const issue = recharge && ouvrirLaRecharge(get, set, recharge.porteur, recharge.arme);
    if (!issue) return passer(d);
    if (issue === 'resolue') armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }),
  // Le Test opposé de Force d'un Empoigné. LDB 14 l.159
  empoignade: (d, { targetId }) => {
    const { get, set, acteur, battle } = d;
    const foe = inBattleId(battle, targetId);
    if (!foe) return passer(d);
    const avant = etatDuGeste(get, acteur);
    empoignerParLeGeste(get, acteur, foe, 'grapple');
    if (combatAdvanceBlocked(get())) return;
    if (rienNaBouge(get, acteur, avant)) return passer(d);
    checkBattleOver(get, set);
    armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
  },
  deplacement: jouerLeDeplacement,
};
const jouerLAction = <K extends GenreDAction>(d: DecisionDuTour, kind: K, action: ActionDe<K>): void => ACTIONS_DU_TOUR[kind](d, action);

/** Le déplacement décidé : au contact au bout de l'approche, la Charge ouverte et la frappe jouable, c'est le geste d'attaque du
 *  joueur, Charge armée, dont le chemin et la Peur sont les siens ; sinon la marche ou la Course. Qui ne marche vers personne ne joue que l'approche de son élan. LDB 15 l.35-41 ; LDB 85 l.63 */
function jouerLeDeplacement(d: DecisionDuTour, action: ActionDe<'deplacement'> | ActionDe<'fin'>): void {
  const { get, set, acteur, battle, geom, contourne, input } = d;
  const scene = get().scene!;
  const { catalogue } = get();
  const fuite = action.kind === 'deplacement' && action.fuite;
  if (fuite) lacherLeBouclierDuBinome(get, set, acteur); // ZI 44 l.53
  const echelle = echelleDe(scene);
  const budgets = budgetsDAllure(scene, battle, acteur, { charge: budgetDeCharge(battle, acteur, null, echelle, catalogue), course: budgetDeCourse(battle, acteur, echelle, catalogue) }, catalogue);
  const { plan, allure, auContact } = aiApproachPlan(contourne ? { ...input, env: contourne, zonePosee: undefined } : input, action, budgets, (cible) => budgetDeCharge(battle, acteur, cible, echelle, catalogue), (h) => budgetDeCharge(battle, h, null, echelle, catalogue), catalogue);
  const marche = plan.kind === 'deplacement' ? plan : action;
  if (marche.kind === 'fin') return passer(d);
  const cible = inBattleId(battle, marche.thenTargetId);
  const refusee = !!cible && !!tourEnCoursDe(battle, acteur.id)?.ciblesRefusees?.includes(cible.id);
  const charge = (contourne || input.zones?.length) && auContact && cible ? attackPlan(get, acteur, cible) : undefined;
  const elan = charge?.kind === 'charge' ? charge.path : undefined;
  const detourne = !!contourne && !!elan && eprouveUneBarriere(get, acteur, geom, elan);
  // La Charge arrive au plus court : elle ne se joue pas là où elle blesse plus que la place décidée.
  const blessante = !!elan?.length && malDuChemin(input, elan) > malDuChemin(input, cheminDuDeplacement(scene, battle, geom, acteur.pos!, marche.to, catalogue, { env: contourne, enCourse: true }) ?? [acteur.pos!, marche.to]);
  if (blessante && action.kind === 'fin') return passer(d);
  if (blessante && action.kind === 'deplacement') return annoncerLeDeplacement(d, action.to, { thenTargetId: action.thenTargetId });
  if (allure !== 'course' && auContact && !detourne && !fuite && !marche.versLeBut && cible && !refusee && !refusDeCharge(scene, battle, acteur, catalogue)) {
    armerLaSuite(get, set, acteur, { kind: 'frappe', cibleId: cible.id, charge: true }, TEMPO.aimTelegraph);
    return;
  }
  if (action.kind === 'fin' && allure !== 'course') return passer(d);
  annoncerLeDeplacement(d, marche.to, { thenTargetId: marche.thenTargetId, allure: allure === 'course' ? 'course' : 'marche' });
}
