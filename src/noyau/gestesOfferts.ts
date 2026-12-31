/** Les gestes que l’actif peut offrir et ce qui les retient. */
import { regleDElanJoue } from '../engine/elan';
import { campOf } from '../engine/relations';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { refusDeFocalisation } from './refusDeFocalisation';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import { type Scene } from './monde/scene';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type {
  IdDAffliction,
  IdDAttaque,
  IdDeCombattant,
  IdDeCompetence,
  IdDeCondition,
  IdDeManoeuvre,
  IdDEntiteDeScene,
  IdDeSort,
  IdDePanoplie,
  IdDObjet,
  IdDeGesteOffert,
  IdDObjetRamassable,
  IdDePoste,
  IdDUsage,
  IdDeStation,
  IdDeRuneDormante,
} from './designations';
import { appareilAuxCommandes } from './altitudeDuVol';
import { altitudeDuMouvement, appareilAManoeuvre, navireServi } from './shipManeuver';
import { coqueQuiPlonge, refusDePlonger } from './plongee';
import { estUnAeronef } from '../engine/airNavigation';
import { fermetureDuReveil, runesDormantesDe } from './defautsDeRune';
import { entityPickables } from './effets/butin';
import { refusDEquiperLHomme } from './lieutenants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { designeGaranti } from './ligneDeJet';
import { armeTientUnPion, isOutOfAction, raisonVerrouDe, raisonVerrouEtat } from '../engine/poseDesEtats';
import { refusDeDetermination } from '../engine/porteeDUnTest';
import { refusVerrouDAction } from '../engine/conditions';
import { engagesDe } from '../engine/engagement';
import { sizeGap } from '../engine/size';
import { armeDeMainPrincipale } from '../engine/combat';
import { tirInterdit } from '../engine/modeDeCombat';
import { passageARamper } from './monde/passages';
import { desengagementSansAction, refusDEsquiveDeDesengagement } from './combat/desengagement';
import { adversairesEngages } from './combat/surnombre';
import { plateauAQuitter, refusDeQuitterLeCombat } from './combat/sortieDuCombat';
import { isFrenzied, isFrenzyCapable } from '../engine/psychology';
import { isVehicle, estNavire } from '../engine/coque';
import { pionsSansLigne, tireLaCoque } from '../engine/shipCritical';
import { critiquesReparables } from '../engine/critiquesAuRegistre';
import { peutAvancerLOuvrage } from './reparationEnRoute';
import { gestesDExtinction } from '../engine/feuDeCoque';
import { munitionQuiManque } from '../engine/items/munitions';
import { aRecharger } from '../engine/weaponLoad';
import { dataLabel } from '../data/schemas/dataLabel';
import { activeLoadout, bouclierUtilisable } from '../engine/items/lots';
import { casqueAVisiere } from '../engine/items/mecanisme';
import { isUnarmed } from '../engine/items/arme';
import { mannedPosteWeapon } from '../engine/items/postes';
import { canPushback } from '../engine/qualities/dispatch';
import { armeLeModeDeTouche, hasBattement, hasDesarmer, sourceDeLaCapacite } from '../engine/combatFeatures/dispatch';
import { consommableDe, usageDeLObjet } from '../engine/consumables';
import { refusDeLaRecuperation } from './combat/recover';
import { refusDuGesteOffert } from '../engine/gesteOffert';
import { subitLIvresse } from '../engine/passifsDIvresse';
import { refusDeConsommer } from './verdictDeConsommation';
import { adversairesADesarmer, adversairesAIntimider, battementFoes, distraireFoes, meilleurTestDuDistraire, alliesDuRang } from './battement';
import { animauxADresser, animauxAdversesEnVue, animauxAInfluencer, adversairesSensibles, sensiblesACharmer } from './combatManeuvers';
import { availableAttacks, refusDeLaManoeuvre } from './effetsDeManoeuvre';
import { peutTenter, possesses, refusPersonneNePeutTenter } from '../engine/skills';
import { canAidTeam } from './monde/commandTeam';
import { spendableAdvantage, aUnAdversaireARenverser } from './combat/advantagePool';
import { adversairesDuCoup } from './combat/coupsDAvantage';
import { groupAdvantage } from '../engine/advantagePool';
import { pousseeAuBouclierPayable, prixDeLaReaction, reactionDeBouclierPortee } from './combat/porteBouclier';
import { ciblesDeLaVisee, gestesAuGreDe } from './visee';
import { refusDeLireAuGrimoire } from '../engine/grimoire';
import { combatAdvantageSkills, elanAuPlafond } from '../engine/skillCombatApps';
import { STANCE_BLOCK } from './combat/defense';
import { voileDuLieu } from './meteoDuLieu';
import type { VoileDeVue } from './monde/lineOfSight';
import { placeAPrendre } from './stationABord';
import { corpsQuiPorte, segmentJoue, dirigeLibrement, mountOf } from './mount';
import { inBattleId } from './monde/combatants';
import {
  cibleImposee,
  refusActionDepensee,
  refusDeMagieDuTour,
  refusDIncantationLibre,
  refusDeDirigerLaMonture,
  refusCoque,
  refusDeCharge,
  refusDeCourse,
  refusDeMarcher,
  refusDeTransmettreLElan,
  refusHorsDEtatDAgir,
  refusHorsDeLaCibleImposee,
  refusDuMouvementImpose,
  refusPriereImposee,
  refusSansMouvementIntact,
  refusSetDejaChange,
  refusABord,
} from './refusDuTour';
import { refusDeSaut, sautsDuTour } from './saut';
import { actionDePlusOfferte, refusDAcheterUneAction } from './endTurnGuard';
import { posteDeLaBataille, shipOfCrew, stationTenue, pieceADesamorcer, rechargeDuTour, objetsUtilisables } from './monde/shipPostes';
import { chanteurDuNavire, quartChante } from './shipCrew';
import { type Weapon } from '../engine/types';
import { pushSlot } from './siegePush';
import { depenseOfferteDe, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { GateDAction } from '../data/schemas/defs/combat/actions';
import { garanti } from '../lib/garanti';
import { influenceOuverte } from '../engine/influence';
import { castInfoIsPrayer } from '../engine/canauxDeMagie';
import { reserveAEvacuer } from '../engine/magic';
import { postesPretsAFaireFeu } from './monde/shipBattery';
import { nomDe } from '../engine/nom';

export type ActionDef = EntreeDuDataset<'actions'>;
export type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** Verdict d'un gate : l'indisponibilité PORTE SA RAISON (patron `GatedAction`, charte UI). */
export interface ActionGate {
  ok: boolean;
  reason?: RaisonDuRefus;
}

/** Contexte d'évaluation — PUR : l'acteur et son combat suffisent aux prédicats de règle. Les rares
 *  gates de TABLE (coop) lisent `netMode`, jamais le store entier. */
export interface ActionCtx extends Partial<CatalogueDeLaPartie>, Partial<Pick<Jeu, 'campaignNarratif'>> {
  active: Combatant;
  battle: BattleState;
  scene: Scene | null;
  netMode?: string;
  /** L'ENTRÉE évaluée, posée par `actionGate` à partir de l'entrée résolue : un gate y lit ce que
   *  l'action DÉCLARE (l'État qu'elle traite) au lieu de nommer un id. */
  def?: ActionDef;
  /** PARAMÈTRES DE LA CASE (`ContexteDOffre` — la Compétence visée, l'arme, l'objet) : une entrée du
   *  registre peut être rendue N fois, une par candidat, et le verdict d'offre porte alors sur CE
   *  candidat (« au plafond de CETTE méthode d'Avantage »). Les gates de règle pure les ignorent ; le
   *  geste de l'offre se lit sur exactement les mêmes (`gesteDeLOffre`), d'où une seule et même mesure. */
  args?: ContexteDOffre;
  /** L'heure de jeu (`Jeu.gameTime`) : le quart de veille (`chanteur-disponible`) s'y lit. Chaque surface la
   *  prend à SON état. */
  gameTime: number;
  /** L'état lu par un gate dont le verdict porte sur le groupe (`consommable-prenable`) ou sur la vue du lieu (`voileDuLieu`). */
  state?: Jeu & Partial<CatalogueDeLaPartie>;
}

/** Le voile du lieu (`voileDuLieu`) où `ctx` se juge. */
export const voileDuContexte = (ctx: ActionCtx): VoileDeVue => voileDuLieu(garanti(ctx.state, ctx.def?.id ?? ctx.active.id, 'état du lieu'), ctx.active);

/** Le Mouvement de l'aéronef que mène l'actif change-t-il son altitude dans ce `sens` (`altitudeDuMouvement`) ? */
function gateDAltitude(ctx: ActionCtx, sens: 'haut' | 'bas'): ActionGate {
  const cat = catalogueDu(ctx);
  const vol = appareilAuxCommandes(ctx.battle, ctx.active, cat);
  if (!vol) return no({ motif: 'notAtHelm' });
  const etat = garanti(ctx.state, vol.coque.id, 'état de la partie');
  return altitudeDuMouvement(() => ({ ...etat, catalogue: cat }), vol.coque, sens) === vol.coque.altitude
    ? no({ motif: sens === 'haut' ? 'altitudeAuPlusHaut' : 'altitudeAuPlusBas', qui: nomDe(vol.coque) }) : ok;
}

/** Le gate qui désigne une entrée comme REMÈDE de l'État qu'elle déclare : deux lecteurs le nomment,
 *  la donnée (`actions.json`) et `remedesPertinents`. */
export const GATE_ETAT_PORTE = 'etat-porte' satisfies GateDAction;

const ok: ActionGate = { ok: true };
export const no = (reason: RaisonDuRefus): ActionGate => ({ ok: false, reason });
/** Un refus élémentaire (`refusDuTour.ts`) en verdict de gate. */
export const verdict = (refus: RaisonDuRefus | null): ActionGate => (refus ? no(refus) : ok);

/** L'ÉTAT qu'une entrée de remède déclare (`rule`, de type `etat`). FAIL-FAST : une entrée
 *  portée au gate `etat-porte` sans État déclaré est un bug de donnée, que la garde de registre
 *  (`action-atteignabilite.test`) refuse déjà — il ne se traduit pas en refus de jeu. */
export function etatDeclare(def?: ActionDef): string {
  const id = def?.rule?.type === 'etat' ? def.rule.id : undefined;
  if (!id) throw new Error(`gate de remède : l'entrée « ${def?.id ?? '?'} » ne déclare aucun État (rule de type « etat »)`);
  return id;
}

/** L'instance de l'État que l'entrée traite, si le porteur l'a. */
const instanceDeLEtat = ({ active, def }: ActionCtx) =>
  active.conditions?.find((c) => c.id === etatDeclare(def));

/** Un État récupérable (`EtatData.recover`) du véhicule `coque`, ou l'un de ses Critiques, par sa clé, et le membre d'équipage `marin`
 *  qui le combattrait. */
export interface SecoursALaCoque { marin: Combatant; coque: Combatant; affliction: string }

/** Les secours que l'actif offre à son véhicule : les siens, s'il est de l'équipage (`shipOfCrew`) ; ceux de son équipage sans
 *  tour propre, s'il est le véhicule. Qui n'est pas en état d'agir n'en offre aucun, ni qui ne tient pas la
 *  station que l'État exige (`recover.stations`). EDOC 044 l.103 ; EW 17 l.20 ; MDG 67 l.27, MDG 68 l.24, MDG 70 l.25, l.41 ; MDG 72 l.34 */
export function secoursALaCoque({ active, battle, catalogue }: Pick<ActionCtx, 'active' | 'battle' | 'catalogue'>): SecoursALaCoque[] {
  const cat = catalogueDu({ catalogue });
  const coque = isVehicle(active) ? active : shipOfCrew(battle.combatants, active.id);
  if (!coque) return [];
  const marins = coque === active ? battle.combatants.filter((c) => coque.crewIds?.includes(c.id) && !battle.order.includes(c.id)) : [active];
  const etats = coque.conditions.flatMap(({ id }) => { const recover = entreeDe('etats', id, cat)?.recover; return recover && pionsSansLigne(coque, id, cat) > 0 ? [{ id, stations: recover.stations }] : []; });
  const critiques = critiquesReparables(coque, cat).map((id) => ({ id, stations: undefined }));
  return marins.filter((m) => !(estNavire(coque, cat) && tireLaCoque(m, cat)) && !refusHorsDEtatDAgir(m, cat)).flatMap((marin) =>
    [...etats, ...critiques].filter(({ stations }) => !stations || stations.some((id) => id === marin.station)).map(({ id }) => ({ marin, coque, affliction: id })));
}

/** Le porteur est-il libre de tout État qui VERROUILLE son Action et son Mouvement (`restrictsAction`,
 *  `refusVerrouDAction`) ? `LDB 16 l.52`. Ce qui sert la fuite ne le compose pas (course,
 *  mouvement, désengagement, se relever) ; tout ce qui coûte l'Action le compose par `action-libre`. */
function horsVerrouDEtat(ctx: ActionCtx): ActionGate {
  return verdict(refusVerrouDAction(ctx.active, catalogueDu(ctx)));
}

/** Le porteur PEUT-il effectuer une Action (`canTakeAction`, `LDB 16 l.125`) ? Composé par `actionLibre`,
 *  et seul par l'entrée qui n'engage pas l'Action du Tour elle-même (`attaque-trait`). */
function peutAgir(ctx: ActionCtx): ActionGate {
  return verdict(refusHorsDEtatDAgir(ctx.active, catalogueDu(ctx)));
}

/** `peut-agir`, sauf pour une attaque d'Empoignade, qui juge l'état d'agir à son ouverture (`ouvrirLEmpoignade`) :
 *  « Briser » n'est pas une Action. LDB 14 l.159 */
function peutAgirHorsEmpoignade(ctx: ActionCtx): ActionGate {
  const attaque = ctx.args?.attackId;
  const option = attaque ? availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDu(ctx)).find((o) => o.id === attaque) : undefined;
  return option?.targeting === 'grapple' ? ok : peutAgir(ctx);
}

/** L'Action du Tour est-elle encore disponible ET utilisable ? Dépensée, impossible (`peutAgir`),
 *  verrouillée par un État (`horsVerrouDEtat`), ou due à une Prière (`prierePourLAction`). La Frénésie est
 *  un gate à part (`action-libre-hors-frenesie`). */
function actionLibre(ctx: ActionCtx): ActionGate {
  const cat = catalogueDu(ctx);
  return verdict(refusActionDepensee(ctx.battle) ?? refusHorsDEtatDAgir(ctx.active, cat) ?? refusVerrouDAction(ctx.active, cat) ?? prierePourLAction(ctx));
}

/** L'Action est due à une Prière (`refusPriereImposee`) : seule la case d'un sort qui EST une Prière y
 *  satisfait. LDB 40 l.71 */
function prierePourLAction(ctx: ActionCtx): RaisonDuRefus | null {
  const sort = entreeDe('spells', ctx.args?.spellId, catalogueDu(ctx));
  return sort && castInfoIsPrayer(sort) ? null : refusPriereImposee(ctx.active);
}

/** Désengagement (LDB 15 l.43-49 ; CRB 035 l.45-51) : ouvert si l'UNE de ses options l'est (`noyau/combat/desengagement.ts`) —
 *  l'Esquive, l'Avantage ou le départ libre —, et si nul effet ne prend le Mouvement. Sa pertinence (être Engagé) est le gate `engage`. */
function desengagementGate(ctx: ActionCtx): ActionGate {
  const cloue = refusABord(ctx.battle.combatants, ctx.active, catalogueDu(ctx)) ?? refusDuMouvementImpose(ctx.battle, ctx.active, catalogueDu(ctx));
  if (cloue) return no(cloue);
  const refus = refusDEsquiveDeDesengagement(ctx, catalogueDu(ctx));
  return !refus || desengagementSansAction(ctx, catalogueDu(ctx)) ? ok : no(refus);
}

/** Le Mouvement du Tour est-il ENCORE INTACT ? Prédicat PARTAGÉ (gestes qui exigent l'élan complet). */
function mouvementIntact(ctx: ActionCtx): ActionGate {
  // Un porteur qu'un État CLOUE (`gating.movement: 'none'` — Inconscient, Surpris ; LDB 16 l.113/l.131)
  // n'a aucun Mouvement à dépenser : le geste qui en coûte se REFUSE en le disant, au lieu de laisser
  // le verbe rendre en silence. Le budget est celui de la monture s'il en a une (`mountMovement`).
  return verdict(refusSansMouvementIntact(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx)));
}

/** L'acteur a-t-il un CORPS de fantassin ? Une coque n'en a pas (`engine/vehicle.ts` : « ni arme
 *  tenue, ni sort, ni marche de fantassin ») : les gestes du corps — marcher, courir, se mettre sur
 *  la défensive — ne lui sont pas offerts, et le refus le DIT au lieu de dépenser son Action. Un
 *  navire agit par ses Tests d'équipage et sa barre. */
function fantassin({ active }: ActionCtx): ActionGate {
  return verdict(refusCoque(active));
}

/** ET séquentiel de gates : le PREMIER refus l'emporte, avec SA raison (aucune raison fabriquée). */
export const et =
  (...gates: ((ctx: ActionCtx) => ActionGate)[]) =>
  (ctx: ActionCtx): ActionGate => {
    for (const g of gates) {
      const v = g(ctx);
      if (!v.ok) return v;
    }
    return ok;
  };

/** La place que vise la case de `ctx`, station d'un véhicule ou pièce qui nomme la sienne (`placeAPrendre`). EW 16 l.11-15, l.31 */
export function placeVisee(ctx: ActionCtx): ReturnType<typeof placeAPrendre> | undefined {
  const cat = catalogueDu(ctx);
  const { posteUid, shipId, stationId } = ctx.args ?? {};
  const piece = posteUid === undefined ? undefined : posteDeLaBataille(posteUid, ctx.battle.combatants);
  const vehicule = piece?.porteur ?? inBattleId(ctx.battle, shipId);
  const station = entreeDe('stations', piece ? piece.poste.station?.id : stationId, cat);
  return vehicule && station && placeAPrendre({ possessions: ctx.state?.possessions ?? [] }, ctx.battle, ctx.scene, ctx.active, { vehicule, station }, cat, piece?.poste);
}

/** Les PRÉDICATS d'offre du registre, par id (`gate` de `actions.json`). */
export const ACTION_GATES: Record<GateDAction, (ctx: ActionCtx) => ActionGate> = {
  toujours: () => ok,
  'hors-verrou-d-etat': horsVerrouDEtat,
  'peut-agir': peutAgir,
  'peut-agir-hors-empoignade': peutAgirHorsEmpoignade,
  'action-libre': actionLibre,
  'avantage-de-groupe': (ctx) => (groupAdvantage(catalogueDu(ctx)) ? ok : no({ motif: 'avantageIndividuel' })),
  /** La réserve du camp de l'actif paie `coutEnAvantage`. AA 84 l.29 */
  'avantage-suffisant': ({ battle, active, def }) => {
    const cout = def?.coutEnAvantage ?? 0;
    const avantage = spendableAdvantage(battle, active);
    return avantage >= cout ? ok : no({ motif: 'elanInsuffisant', qui: nomDe(active), cout, avantage });
  },
  /** Un adversaire au contact peut s'opposer au coup de l'offre (`adversairesDuCoup`), celui de la case s'il est nommé. AA 84 l.33-34 */
  'adversaire-au-contact': (ctx) => {
    const foes = ctx.def ? adversairesDuCoup(ctx.def.id, ctx.active, ctx.battle.combatants, catalogueDu(ctx)) : [];
    return foes.some((f) => ctx.args?.targetId === undefined || f.id === ctx.args.targetId) ? ok : no({ motif: 'aucunEngageABattre' });
  },
  'action-a-acheter': (ctx) => verdict(refusDAcheterUneAction(ctx.battle, ctx.active, catalogueDu(ctx))),
  'action-de-plus-offerte': (ctx) => (actionDePlusOfferte(ctx.active, ctx.battle, catalogueDu(ctx)) ? ok : no({ motif: 'noExtraAction' })),
  'action-libre-hors-frenesie': (ctx) => {
    if (isFrenzied(ctx.active)) return no({ motif: 'frenzyOnly' });
    const cible = cibleImposee(ctx, () => voileDuContexte(ctx), ctx.active, catalogueDu(ctx));
    return cible ? no(refusHorsDeLaCibleImposee(ctx.active, cible, 'frenzyMustAttack', catalogueDu(ctx))) : actionLibre(ctx);
  },
  'action-libre-hors-frenesie-fantassin': (ctx) =>
    et(fantassin, ACTION_GATES['action-libre-hors-frenesie'])(ctx),
  'mouvement-intact': mouvementIntact,
  'mouvement-restant-fantassin': (ctx) => et(fantassin, ACTION_GATES['mouvement-restant'])(ctx),
  /** MIROIR de la garde de `annulerLeDeplacement` (`combat/gestes/champ.ts`) : le segment restaurable est le
   *  SNAPSHOT, pas le compteur — `seRelever` écrit `movementUsed` sans en poser un, et le
   *  verbe n'aurait rien à défaire. Le contrôle du siège n'entre pas ici (il est au verbe
   *  et aux contextes de surface : `live` pour la console, `cur` pour la touche). */
  'deplacement-annulable': ({ battle }) => {
    if (!battle.moveSnapshot || !segmentJoue(battle)) return no({ motif: 'noMoveToUndo' });
    return verdict(refusActionDepensee(battle));
  },
  /** Charge — fiche `regles/charger` (`LDB 15 l.35-37`), foyer du verbatim au Codex. */
  'charge-possible': (ctx) => verdict(refusDeCharge(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx))),
  'mouvement-restant': (ctx) => verdict(refusDeMarcher(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx))),
  desengagement: desengagementGate,
  /** Quitter la rencontre par une issue du plateau (`refusDeQuitterLeCombat`). LDB 13 l.19 ; CRB 033 l.19 */
  'sortie-possible': (ctx) => verdict(refusDeQuitterLeCombat(ctx, catalogueDu(ctx))),
  /** Se mettre à terre pour ramper (`passageARamper`). LSS 38 l.15, l.25 */
  'passage-a-ramper': (ctx) => (ctx.scene && passageARamper(ctx.scene, ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'aucunPassageBas' })),
  'plateau-a-quitter': ({ scene }) => (plateauAQuitter(scene) ? ok : no({ motif: 'horsDIssue' })),
  /** Course — verdict `refusDeCourse` (`refusDuTour.ts`, LDB 15 l.41), que lisent aussi `ouvrirLaCourse` et `computeRunReach`. */
  'course-possible': (ctx) => verdict(refusDeCourse(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx))),
  /** Saut — verdict `refusDeSaut` (`saut.ts`), que lisent aussi la zone, le clic et l'IA (`sautsOuverts`). LDB 15 l.76 ; CRB 034 l.17 */
  'saut-possible': (ctx) => verdict(refusDeSaut(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx))),
  'gouffre-a-sauter': (ctx) => (sautsDuTour(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx)).length ? ok : no({ motif: 'aucunGouffre' })),
  /** La dépense que l'entrée joue (`run`) est-elle offerte par la réserve qu'elle déclare (`rule`, de type
   *  `characteristic`), dans la liste de l'édition de la partie ? LDB 17 l.59-61 ; CRB 025 l.7-11 */
  'depense-offerte': ({ def, ...ctx }) => {
    if (def?.rule?.type !== 'characteristic' || !def.run) throw new Error(`gate depense-offerte : l'entrée « ${def?.id} » ne déclare ni réserve (rule de type « characteristic ») ni dépense (run)`);
    const cat = catalogueDu(ctx);
    const reserve = entreeDe('characteristics', def.rule.id, cat);
    return reserve && depenseOfferteDe(reserve.id, def.run, cat) ? ok : no({ motif: 'offreAbsente', action: { id: def.id } });
  },
  /** Verdict `refusDeDetermination` (LDB 17 l.59-61, LDB 20 l.182), que lisent aussi `depenserLaDetermination` et `DeterminationButton`. */
  'determination-en-reserve': (ctx) => verdict(refusDeDetermination(ctx.active, ctx.args?.conditionId, catalogueDu(ctx)) ?? null),
  'pietinement-gratuit': (ctx) =>
    availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDu(ctx)).some((o) => o.kind === 'pietinement' && !o.refus) ? ok : no({ motif: 'noTrample' }),
  /** La manœuvre de la case est ouverte (`refusDeLaManoeuvre`, porté par l'offre d'une attaque). */
  'manoeuvre-ouverte': (ctx) => {
    const cat = catalogueDu(ctx);
    const { attackId, maneuverId, trace } = ctx.args ?? {};
    const def = entreeDe('maneuvers', maneuverId, cat);
    const attaque = attackId ? availableAttacks(ctx.scene, ctx.active, ctx.battle, cat).find((o) => o.id === attackId) : undefined;
    return verdict(attaque?.refus ?? (def ? refusDeLaManoeuvre(ctx.scene, ctx.battle, ctx.active, def, cat, trace) : null));
  },
  'set-commutable': ({ active, battle }) => ((active.loadouts?.length ?? 0) < 2 ? no({ motif: 'singleLoadout' }) : verdict(refusSetDejaChange(battle))),
  /** PERTINENCE d'un remède : le porteur a l'État que l'entrée déclare. */
  [GATE_ETAT_PORTE]: (ctx) => (instanceDeLEtat(ctx) ? ok : no({ motif: 'etatNonPorte' })),
  /** Le porteur n'a pas l'État que l'entrée déclare, miroir d'`etat-porte`. CRB 037 l.27 */
  'sans-l-etat': (ctx) => (instanceDeLEtat(ctx) ? no({ motif: 'sousLEtat' }) : ok),
  /** REMÈDE ATTEIGNABLE : le porteur n'est pas hors d'état d'agir (`isOutOfAction`, lu aussi par
   *  `seRelever`), et l'instance de l'État n'est pas VERROUILLÉE — verrou de type (`etats.json`),
   *  d'instance, ou acte de soin attendu. Ce verrou (`raisonVerrouEtat`) est l'invariant que les deux
   *  verbes de remède partagent avec cette case. `LDB 18 l.15`. */
  'remede-atteignable': (ctx) => {
    const inst = instanceDeLEtat(ctx);
    const cat = catalogueDu(ctx);
    if (!inst) return no({ motif: 'etatNonPorte' });
    if (isOutOfAction(ctx.active, cat)) return no({ motif: 'unableToAct' });
    const verrou = raisonVerrouEtat(inst, ctx.active, cat);
    return verdict(verrou ?? refusDeLaRecuperation(ctx.active, inst.id, ctx.battle.combatants, cat, ctx.def?.autrement));
  },
  /** L'État se retire-t-il par un TEST ? Prérequis du verbe `seRemettre` (`EtatData.recover`),
   *  pas une propriété du remède : un remède-GESTE ne le porte pas. */
  'etat-recuperable-par-test': (ctx) =>
    entreeDe('etats', etatDeclare(ctx.def), catalogueDu(ctx))?.recover ? ok : no({ motif: 'stateNoRecoverTest' }),
  /** Verdict `refusDuGesteOffert` de la source que sa case désigne, que lit aussi `jouerLeGesteOffert`. MSRC 10 l.113 */
  'geste-offert-ouvert': (ctx) => verdict(refusDuGesteOffert(ctx.active, gestesAuGreDe(ctx, ctx.active, catalogueDu(ctx)), ctx.args?.gesteOffertId, ctx.gameTime, catalogueDu(ctx), ctx.battle.round) ?? null),
  /** Le secours que sa case désigne (`secoursALaCoque`) : l'Action du marin, par son tour ou par son engagement du Round
   *  (`crewActed`), l'État sans verrou et la Compétence de son Test, ou celle de l'ouvrage du Critique. LDB 09 l.30 ; MDG 70 l.41 ; MDG 72 l.48 */
  'secours-ouvert': (ctx) => {
    const cat = catalogueDu(ctx);
    const { crewId, shipId, afflictionId } = ctx.args ?? {};
    const secours = secoursALaCoque({ ...ctx, catalogue: cat }).find((s) => s.marin.id === crewId && s.coque.id === shipId && s.affliction === afflictionId);
    if (!secours) return no({ motif: 'unableToAct' });
    const { marin, coque, affliction } = secours;
    if (marin === ctx.active) { const libre = actionLibre(ctx); if (!libre.ok) return libre; }
    else if (Object.values(ctx.battle.crewActed ?? {}).some((ids) => ids.includes(marin.id))) return no({ motif: 'actionSpent' });
    else { const verrou = refusVerrouDAction(marin, cat); if (verrou) return no(verrou); }
    const { state } = ctx;
    if (coque.critEntriesSuffered?.includes(affliction))
      return !state || peutAvancerLOuvrage(() => ({ ...state, catalogue: cat }), coque, affliction, marin) ? ok : no({ motif: 'unableToAct' });
    const recover = entreeDe('etats', affliction, cat)?.recover;
    return verdict(raisonVerrouDe(coque, affliction, cat) ?? (recover && !peutTenter(marin, recover, cat) ? refusPersonneNePeutTenter(designeGaranti(recover, affliction)) : null));
  },
  /** PERTINENCE de la dépense contre l'ivresse. LDB 09 l.485 */
  'sous-l-ivresse': ({ active }) => (subitLIvresse(active) ? ok : no({ motif: 'sansMalusDIvresse' })),
  /** Cumuler l'Avantage (LDB 09 l.303-306) : chaque méthode a SON plafond (`skillAdvantageCap`), et
   *  au plafond le Test ne peut plus rien rendre. Le refus est DIT (« Avantage au plafond (N) ») et la
   *  case reste dessinée : la faire disparaître privait le joueur de la raison. La méthode visée vient
   *  des ARGS de la case — les mêmes que le verbe `gagnerLAvantage` reçoit. */
  'avantage-sous-plafond': (ctx) =>
    et(ACTION_GATES['action-libre-hors-frenesie'], (contexte) => {
      const { active, args } = contexte;
      const methode = combatAdvantageSkills(active, catalogueDu(contexte)).find((s) => s.skillId === args?.skillId);
      return methode && elanAuPlafond(active, methode.cap, catalogueDu(contexte))
        ? no({ motif: 'plafondDElan', n: methode.cap })
        : ok;
    })(ctx),
  /** Postures de tir (spec §1a G5) — PRÉDICATS UNIQUES de `combat/`, partagés avec le store
   *  (`basculerLaPosture`), le versement dans le pending et la fenêtre de jet. Le refus est celui
   *  du prédicat : la raison appartient à `STANCE_BLOCK`, jamais au gate. */
  'tir-immobile-armable': (ctx) => {
    const refus = STANCE_BLOCK.tirImmobile(ctx.scene, ctx.battle, ctx.active, undefined, undefined, catalogueDu(ctx));
    return refus ? no(refus) : ok;
  },
  'tir-dans-le-tas-armable': (ctx) => {
    const refus = STANCE_BLOCK.dansLeTas(ctx.scene, ctx.battle, ctx.active, undefined, undefined, catalogueDu(ctx));
    return refus ? no(refus) : ok;
  },
  /** Battement (`LDB 10 l.103` · `AA 86 l.11-17` · `LDB 13 l.114`) : la case porte le prédicat du
   *  verbe (`battementFoes`, `battement.ts`) — offerte si et seulement si `faireUnBattement`
   *  a un adversaire à traiter, sinon refusée AVEC sa raison. */
  'battement-cible-eligible': (ctx) =>
    battementFoes(ctx.active, ctx.battle, catalogueDu(ctx)).some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noBattementTarget' }),
  /** Distraire (`LDB 10 l.362` · `AA 86 l.46-51` · CRB 021 l.199) : même prédicat que le verbe (`distraireFoes`) —
   *  offerte si et seulement si `tenterDeDistraire` a un adversaire à traiter. */
  'distraire-cible-eligible': (ctx) =>
    distraireFoes(ctx.scene, ctx.active, ctx.battle, catalogueDu(ctx)).some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noDistraireTarget' }),
  /** Focalisation (`LDB 46`) : le Sort visé vient des ARGS de l'alvéole ; verdict de `refusDeFocalisation` ; un
   *  Rituel ne se joue pas en combat (`4e/magie#rituels-liste-vdm`, `raw.manifest.json`). */
  'sort-focalisable': (ctx) => {
    const spell = entreeDe('spells', ctx.args?.spellId, catalogueDu(ctx));
    const refus = spell?.isRitual ? { motif: 'rituelEnCombat' as const, sort: { id: spell.id } } : spell ? refusDeFocalisation(ctx.active, spell, catalogueDu(ctx)) : { motif: 'spellNotFocusable' as const };
    return refus ? no(refus) : ok;
  },
  /** Le consommable et son usage viennent des ARGS de l'alvéole ; verdict de `refusDeConsommer`. LDB 72 l.22-30 ; MSRC 09 l.7-23 */
  'consommable-prenable': ({ active, battle, state, args }) => {
    const objet = objetsUtilisables(active, battle.combatants).find((i) => i.uid === args?.itemUid);
    if (!state || !objet) return ok;
    const resoudre = objetDuNarratif(state.campaignNarratif, catalogueDu(state));
    const vu = usageDeLObjet(objet, resoudre, catalogueDu(state), args?.usage);
    const flow = vu && consommableDe(objet, resoudre, catalogueDu(state), vu.vise);
    return flow ? verdict(refusDeConsommer(state, active, objet, flow, vu.vise)) : ok;
  },
  /** L'objet au sol de la case se remet à l'actif (`refusDEquiperLHomme`). MyEdO/game#7875 */
  'ramassable-par-l-actif': ({ active, state, args }) => {
    const decor = state?.scene?.entities.find((e) => e.id === args?.entityId);
    if (!state || !decor) return ok;
    const cat = catalogueDu(state);
    const objet = entityPickables(state.scene, decor, state.flags, objetDuNarratif(state.campaignNarratif, cat), state.objetsAuSol, cat).find((p) => p.key === args?.pickKey);
    return verdict(objet ? refusDEquiperLHomme(state, active, objet.lot) : null);
  },
  /** Le Tour de l'actif lui laisse un Test de magie. CRB 021 l.728 */
  'magie-du-tour-ouverte': (ctx) => verdict(refusDeMagieDuTour(ctx.battle, entreeDe('spells', ctx.args?.spellId, catalogueDu(ctx)))),
  /** Le Sort de la case s'incante en Action gratuite. CRB 021 l.728 */
  'incantation-libre-ouverte': (ctx) => {
    const spell = entreeDe('spells', ctx.args?.spellId, catalogueDu(ctx));
    return verdict(spell ? refusDIncantationLibre(ctx.battle, ctx.active, spell, catalogueDu(ctx)) : null);
  },
  /** Les mains que prend le Sort de la case s'il se lit au grimoire (`refusDeLireAuGrimoire`). LDB 47 l.21 */
  'mains-pour-le-grimoire': (ctx) => {
    const spell = entreeDe('spells', ctx.args?.spellId, catalogueDu(ctx));
    return verdict(spell ? refusDeLireAuGrimoire(ctx.active, spell, true, catalogueDu(ctx)) : null);
  },
  coop: ({ netMode }) => (netMode && netMode !== 'local' ? ok : no({ motif: 'localGame' })),
  /** ÉQUIPAGE de poussée SUFFISANT — verdict de la source unique (`pushSlot.undercrew`, seuil
   *  ADE II 29 l.124). Le geste reste OFFERT et porte sa raison : un engin sous-servi se voit, il ne disparaît
   *  pas (loi du refus visible au point du geste, arbitrage 2026-08-19). */
  'equipage-suffisant': (ctx) =>
    (pushSlot(ctx.active, ctx.battle.combatants, catalogueDu(ctx)).undercrew ? no({ motif: 'pushUndercrew' }) : ok),

  // ── PRÉALABLES DE VERBE : le prédicat même que lit le verbe, pour que l'offre refuse ce qu'il refuse.
  /** L'arme de la case (`args.weaponUid`), ou à défaut une arme du Tour, est à recharger par un porteur à l'Action
   *  libre (`rechargeDuTour`, lu par `rechargerLArme`) ; sinon, la munition qui manque à la sienne (`munitionQuiManque`). */
  'arme-a-recharger': (ctx) => {
    const cat = catalogueDu(ctx);
    const objetDe = objetDuNarratif(ctx.campaignNarratif, cat);
    const uid = ctx.args?.weaponUid;
    if (rechargeDuTour(objetDe, ctx.active, ctx.battle, ctx.scene, uid, cat)) return ok;
    for (const arme of ctx.active.weapons.filter((w) => (uid == null || w.uid === uid) && aRecharger(ctx.active, w))) {
      if (tirInterdit(ctx.active, arme, cat)) return no({ motif: 'sansSpecialisationDeTir', qui: nomDe(ctx.active), arme: dataLabel(arme.label) });
      const munition = munitionQuiManque(objetDe, ctx.active, arme, cat);
      if (munition !== undefined) return no({ motif: 'sansMunition', arme: dataLabel(arme.label), munition });
    }
    return no({ motif: 'nothingToReload' });
  },
  /** Un servant du Tour a un coup coincé à désamorcer, dans la pièce de la case ou une autre (`pieceADesamorcer`). DPG 30 l.167 */
  'piece-a-desamorcer': (ctx) =>
    (pieceADesamorcer(ctx.active, ctx.battle, ctx.args?.posteUid, catalogueDu(ctx)) ? ok : no({ motif: 'offreAbsente', action: ctx.def ? { id: ctx.def.id } : null })),
  /** L'arme de la case (`args.weaponUid`), ou à défaut une arme de l'actif, tient un pion (`armeTientUnPion`, lu par
   *  `mettreFinALEntrave`). LDB 62 l.256 ; CRB 086 l.238 */
  'arme-qui-entrave': (ctx) =>
    (ctx.active.weapons.some((w) => !!w.uid && (!ctx.args?.weaponUid || w.uid === ctx.args.weaponUid) && armeTientUnPion(ctx.battle.combatants, w.uid)) ? ok : no({ motif: 'noEntanglingWeapon' })),
  /** Chant de marin (MDG 39 l.32-40) : le quart n'a pas eu sa chanson (`quartChante`) et un chanteur est libre
   *  (`chanteurDuNavire`) — les prédicats de `chanterLaChanson`. */
  'chanteur-disponible': (ctx) => {
    if (quartChante(ctx.active, ctx.gameTime)) return no({ motif: 'shantyQuartSung' });
    return chanteurDuNavire(ctx.active, ctx.battle, catalogueDu(ctx)) ? ok : no({ motif: 'noShantySinger' });
  },
  /** Une pièce du navire est prête à faire feu (`postesPretsAFaireFeu`, lu par `ouvrirLaBordee` via `batteryBlock`). */
  'pieces-au-navire': ({ active }) => (postesPretsAFaireFeu(active).length > 0 ? ok : no({ motif: 'noLoadedPostes' })),
  // ── PERTINENCE (#2911) : l'entrée a-t-elle lieu d'être offerte à CE porteur (`GATES_DE_PERTINENCE`) ?
  fantassin,
  /** Déjà en joue : Viser n'a pas lieu d'être offert, sauf vers une autre cible (`ciblesDeLaVisee`). LDB 14 l.61 ; CRB 036 l.175 */
  'pas-deja-en-joue': (ctx) => (ctx.active.aiming && !ciblesDeLaVisee(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))?.length ? no({ motif: 'alreadyAiming' }) : ok),
  /** Un adversaire en vue, quand la visée retient sa cible (`ciblesDeLaVisee`). CRB 036 l.175 */
  'cible-a-viser': (ctx) => (ciblesDeLaVisee(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))?.length === 0 ? no({ motif: 'noAimTarget' }) : ok),
  'set-de-melee': (ctx) => et(fantassin, ({ active }) => (setDeMelee(active) ? ok : no({ motif: 'noMeleeSet' })))(ctx),
  /** Une rune capricieuse dort sur ce que l'actif porte ou sert, et il a la Chance de la réveiller. DPG 33 l.60 */
  'rune-a-reveiller': (ctx) => {
    if (!runesDormantesDe(ctx.active).length) return no({ motif: 'runeEveillee' });
    const fermeture = fermetureDuReveil(ctx.active, catalogueDu(ctx));
    return fermeture ? no({ motif: 'jetFerme', fermeture }) : ok;
  },
  'casque-a-visiere': (ctx) => (casqueAVisiere(ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'noVisor' })),
  tireur: ({ active }) => (armesADistance(active).length > 0 ? ok : no({ motif: 'noRangedWeapon' })),
  /** Une arme Perturbante, ou la réaction de Porte-Bouclier payable après un Test opposé de Corps à corps gagné contre
   *  un adversaire par une attaque qui crédite son gain à la touche (`pousseeAuBouclierPayable`, gain non différé).
   *  LDB 62 l.270-272 ; CRB 021 l.592 ; CRB 037 l.11 */
  'arme-de-repousse': (ctx) => {
    const cat = catalogueDu(ctx);
    const arme = armeDeMainPrincipale(ctx.active, cat);
    const victoire: Parameters<typeof pousseeAuBouclierPayable>[4] = { advantageTo: 'attaquant', hit: true, defenderDetail: { success: false } };
    return ctx.active.weapons.some((w) => w.type === 'melee' && canPushback(w, cat))
      || ctx.battle.combatants.some((f) => campOf(f) !== campOf(ctx.active) && pousseeAuBouclierPayable(ctx.battle, ctx.active, f, arme, victoire, false, cat))
      ? ok : no({ motif: 'noPushbackWeapon' });
  },
  /** CRB 021 l.63 */
  'battement-de-lame-connu': (ctx) => (armeLeModeDeTouche(ctx.active, 'battement', catalogueDu(ctx)) ? ok : no({ motif: 'noBattement' })),
  /** Un adversaire Engagé qui n'est pas de Taille supérieure. CRB 021 l.63 ; CRB 115 l.204-215 */
  'adversaire-a-battre': (ctx) =>
    (engagesDe(ctx.active, ctx.battle.combatants, catalogueDu(ctx)).some((f) => sizeGap(f.size, ctx.active.size, catalogueDu(ctx)) <= 0) ? ok : no({ motif: 'adversairesPlusGrands' })),
  /** CRB 021 l.195 */
  'desarmement-connu': (ctx) => (armeLeModeDeTouche(ctx.active, 'desarmement', catalogueDu(ctx)) ? ok : no({ motif: 'noDesarmement' })),
  /** CRB 021 l.191 */
  'coup-bas-connu': (ctx) => (armeLeModeDeTouche(ctx.active, 'coupBas', catalogueDu(ctx)) ? ok : no({ motif: 'noCoupBas' })),
  /** Les Mains nues sont l'arme de sa main principale. CRB 021 l.191 */
  'a-mains-nues': (ctx) => (isUnarmed(armeDeMainPrincipale(ctx.active, catalogueDu(ctx))) ? ok : no({ motif: 'pasAMainsNues' })),
  'renversement-connu': (ctx) => (sourceDeLaCapacite(ctx.active, 'stealAdvantage', catalogueDu(ctx)) || sourceDeLaCapacite(ctx.active, 'stealOne', catalogueDu(ctx)) ? ok : no({ motif: 'noRenversement' })),
  'adversaire-a-renverser': (ctx) => (aUnAdversaireARenverser(ctx.battle, ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'aucunAvantageAPrendre' })),
  /** LDB 10 l.304 */
  'desarmer-connu': (ctx) => (hasDesarmer(ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'noDesarmement' })),
  /** Un adversaire à désarmer (`adversairesADesarmer`). LDB 10 l.304 ; CRB 021 l.195 ; CRB 115 l.204-215 */
  'adversaire-a-desarmer': (ctx) => adversairesADesarmer(ctx.active, ctx.battle.combatants, objetDuNarratif(ctx.campaignNarratif, catalogueDu(ctx)), catalogueDu(ctx))
    .some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'aucuneArmeADesarmer' }),
  /** Un adversaire en vue à intimider (`adversairesAIntimider`). CRB 037 l.33 */
  'adversaire-a-intimider': (ctx) => adversairesAIntimider(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))
    .some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noIntimiderTarget' }),
  /** Une Compétence possédée dont la substitution en combat tient à la Peur que cause cette action. LDB 09 l.204-207 ;
   *  CRB 020 l.61-65 */
  'dressage-en-combat': (ctx) => (ctx.active.skills.some((s) => {
    const cause = entreeDe('skills', s.id, catalogueDu(ctx))?.combatSubstitute?.peurDeLAction;
    return cause !== undefined && cause.id === ctx.def?.id && possesses(ctx.active, { id: s.id, spec: s.spec }, catalogueDu(ctx));
  }) ? ok : no({ motif: 'noDressageEnCombat' })),
  /** Un animal en vue à dresser (`animauxADresser`). LDB 09 l.204 */
  'animal-a-dresser': (ctx) => animauxADresser(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))
    .some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noDresserTarget' }),
  /** LDB 09 l.219 */
  'emprise-en-combat': (ctx) => (regleDElanJoue('empriseDuLDB', catalogueDu(ctx)) && animauxAdversesEnVue(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx)).length ? ok : no({ motif: 'noEmpriseTarget' })),
  /** Un adversaire en vue sensible au Charme (`adversairesSensibles`). LDB 09 l.103 */
  'charme-en-combat': (ctx) => (adversairesSensibles(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx)).length ? ok : no({ motif: 'noCharmerTarget' })),
  /** L'un d'eux, que rien ne détourne du porteur (`sensiblesACharmer`). LDB 09 l.108 */
  'adversaire-a-charmer': (ctx) => sensiblesACharmer(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))
    .some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noCharmerTarget' }),
  /** L'influence de l'action tient encore dans la rencontre (`influenceOuverte`). LDB 09 l.108, l.219 */
  'influence-ouverte': (ctx) => (influenceOuverte(ctx.active, garanti(ctx.def, 'influence-ouverte', 'entrée d’action').id) ? ok : no({ motif: 'influencePerdue' })),
  /** Un animal adverse en vue à influencer (`animauxAInfluencer`). LDB 09 l.217-219 */
  'animal-a-influencer': (ctx) => animauxAInfluencer(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, catalogueDu(ctx))
    .some((f) => !ctx.args?.targetId || f.id === ctx.args.targetId) ? ok : no({ motif: 'noEmpriseTarget' }),
  engage: (ctx) => (adversairesEngages(ctx, catalogueDu(ctx)).length ? ok : no({ motif: 'notEngaged' })),
  'battement-connu': (ctx) => (hasBattement(ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'noBattement' })),
  'distraire-connu': (ctx) => (meilleurTestDuDistraire(ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'noDistraire' })),
  'frenesie-possible': (ctx) => (isFrenzyCapable(ctx.active, catalogueDu(ctx)) && !isFrenzied(ctx.active) ? ok : no({ motif: 'noFrenzy' })),
  'equipe-a-aider': (ctx) => (canAidTeam(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDu(ctx)) ? ok : no({ motif: 'noTeamToAid' })),
  /** À descendre : en selle, ou à bord d'un véhicule sans ponts (`corpsQuiPorte`), hors d'une station `posee`. */
  monte: (ctx) => (corpsQuiPorte(ctx.battle.combatants, ctx.active) !== ctx.active && !stationTenue(ctx.battle.combatants, ctx.active, catalogueDu(ctx))?.posee ? ok : no({ motif: 'notMounted' })),
  /** La monture du porteur a l'État que l'entrée déclare. AA 67 l.48 */
  'monture-dans-l-etat': ({ active, battle, def }) => (mountOf(battle, active)?.conditions.some((c) => c.id === etatDeclare(def)) ? ok : no({ motif: 'etatNonPorte' })),
  /** L'entrée est celle de ce cavalier, libre (`coutAction` gratuit) ou payée de son Action (`dirigeLibrement`), et sa monture attend
   *  son ordre (`refusDeDirigerLaMonture`). AA 67 l.13-15 */
  'monture-a-diriger': (ctx) => {
    const cat = catalogueDu(ctx);
    const refus = refusDeDirigerLaMonture(ctx.battle, ctx.active, cat);
    if (refus) return no(refus);
    const monture = garanti(mountOf(ctx.battle, ctx.active), ctx.active.id, 'monture à diriger');
    return dirigeLibrement(ctx.active, monture, cat) === (ctx.def?.coutAction === 'gratuit') ? ok : no({ motif: 'offreAbsente', action: { id: garanti(ctx.def, ctx.active.id, 'entrée de la monture dirigée').id } });
  },
  'poste-servi': ({ active }) => (active.mannedPoste && !active.mannedPoste.station ? ok : no({ motif: 'noPosteManned' })),
  /** La pièce servie nomme sa station : la quitter prend le Mouvement. EW 16 l.17-31 */
  'poste-a-bord-servi': ({ active }) => (active.mannedPoste?.station ? ok : no({ motif: 'noPosteManned' })),
  /** La place de la case, station ou pièce, s'ouvre ou s'échange (`placeVisee`). EW 16 l.11-15, l.31 */
  'place-a-bord': (ctx) => {
    const place = placeVisee(ctx);
    return place && 'refus' in place ? no(place.refus) : ok;
  },
  /** La barre d'un navire, non d'un aéronef (`appareilAuxCommandes`), au tour du BARREUR ou de la COQUE, que quelqu'un à bord
   *  peut tenir (`navireServi`). MDG 62 l.9 */
  'a-la-barre': (ctx) => {
    const { active, battle } = ctx;
    const navire = [active, shipOfCrew(battle.combatants, active.id)].some((c) => c && navireServi(ctx, c) && !estUnAeronef(c.creatureId, catalogueDu(ctx)));
    return navire ? ok : no({ motif: 'notAtHelm' });
  },
  /** L'aéronef que mène l'actif est au sol. DPG 29 l.58 */
  'appareil-au-sol': (ctx) => {
    const vol = appareilAuxCommandes(ctx.battle, ctx.active, catalogueDu(ctx));
    return !vol ? no({ motif: 'notAtHelm' }) : vol.coque.altitude ? no({ motif: 'offreAbsente', action: ctx.def ? { id: ctx.def.id } : null }) : ok;
  },
  /** Il est en vol. DPG 29 l.58 */
  'appareil-en-vol': (ctx) => {
    const vol = appareilAuxCommandes(ctx.battle, ctx.active, catalogueDu(ctx));
    return !vol ? no({ motif: 'notAtHelm' }) : vol.coque.altitude ? ok : no({ motif: 'auSol', qui: nomDe(vol.coque) });
  },
  /** `appareilAManoeuvre` : DPG 28 l.19. */
  'appareil-a-manoeuvrer': (ctx) => {
    const vol = appareilAuxCommandes(ctx.battle, ctx.active, catalogueDu(ctx));
    return !vol ? no({ motif: 'notAtHelm' }) : appareilAManoeuvre(ctx.battle, vol.coque) ? no({ motif: 'appareilDejaManoeuvre', qui: nomDe(vol.coque) }) : ok;
  },
  /** L'actif mène une coque qui plonge, sans ordre de profondeur en attente. DPG 30 l.107 */
  'coque-qui-plonge': (ctx) => {
    const coque = coqueQuiPlonge(ctx.battle, ctx.active, catalogueDu(ctx));
    return !coque ? no({ motif: 'notAtHelm' }) : ctx.battle.profondeurs?.[coque.id] !== undefined ? no({ motif: 'offreAbsente', action: ctx.def ? { id: ctx.def.id } : null }) : ok;
  },
  /** Rien ne la retient à la surface (`refusDePlonger`). DPG 30 l.107 */
  'plongee-ouverte': (ctx) => {
    const coque = coqueQuiPlonge(ctx.battle, ctx.active, catalogueDu(ctx));
    const refus = coque ? refusDePlonger({ ...ctx.state, battle: ctx.battle, scene: ctx.scene }, coque) : null;
    return refus ? no(refus) : ok;
  },
  /** Elle est sous la surface. DPG 30 l.115 */
  'coque-en-plongee': (ctx) => ((coqueQuiPlonge(ctx.battle, ctx.active, catalogueDu(ctx))?.altitude ?? 0) < 0 ? ok : no({ motif: 'offreAbsente', action: ctx.def ? { id: ctx.def.id } : null })),
  /** Son Mouvement l'élève (`altitudeDuMouvement`). DPG 28 l.19 ; EER 014 l.103 */
  'altitude-a-prendre': (ctx) => gateDAltitude(ctx, 'haut'),
  /** Son Mouvement l'abaisse sans le mettre en danger. DPG 28 l.19 ; EER 014 l.109 */
  'altitude-a-perdre': (ctx) => gateDAltitude(ctx, 'bas'),
  /** La coque qui porte l'actif brûle, et il a de quoi l'éteindre (`gestesDExtinction`). EER 014 l.79, l.105 */
  'bord-en-flammes': (ctx) => {
    const coque = shipOfCrew(ctx.battle.combatants, ctx.active.id);
    return coque && gestesDExtinction(coque, ctx.active, catalogueDu(ctx)).length ? ok : no({ motif: 'offreAbsente', action: ctx.def ? { id: ctx.def.id } : null });
  },
  /** Un navire que quelqu'un sert : ses Tests d'équipage se jettent. MDG 72 l.32 ; MDG 73 l.3 ; MDG 73 l.73 */
  navire: (ctx) => (navireServi(ctx, ctx.active) ? ok : no({ motif: 'notAVessel' })),
  vehicule: ({ active }) => (isVehicle(active) ? ok : no({ motif: 'notAVehicle' })),
  /** La pause de début de Round (`LDB 17 l.25`) : personne n'agit encore (`turn: -1`, `enterRoundStartPause`). */
  'pause-de-round': ({ battle }) => (battle.turn < 0 ? ok : no({ motif: 'notRoundStart' })),
  /** Une réserve de Focalisation à évacuer (`reserveAEvacuer`), prédicat de `quitterLaFocalisation`. VDM 10 l.141 */
  'reserve-a-evacuer': (ctx) => (reserveAEvacuer(ctx.active, catalogueDu(ctx)) ? ok : no({ motif: 'noReserveToVent' })),
  /** Aucun Mouvement parcouru ce Tour (`movedPreAction`), un Mouvement perdu ou absent (Empoigné) n'en étant pas un. VDM 10 l.141 */
  'mouvement-non-entame': ({ battle }) => (battle.movedPreAction ? no({ motif: 'movementStarted' }) : ok),
  /** L'actif a de l'élan à transférer. LDB 09 l.128 ; CRB 037 l.29 */
  'momentum-transmissible': (ctx) => { const refus = refusDeTransmettreLElan(ctx.battle, ctx.active, catalogueDu(ctx)); return refus ? no(refus) : ok; },
  /** L'actif a le Momentum, et des alliés du rang à qui le donner (`alliesDuRang`). CRB 021 l.228 */
  'rang-a-transmettre': (ctx) => (!refusDeTransmettreLElan(ctx.battle, ctx.active, catalogueDu(ctx)) && alliesDuRang(ctx.scene, ctx.battle, ctx.active, catalogueDu(ctx)).length ? ok : no({ motif: 'noRank' })),
  /** La réaction de Porte-Bouclier qui prête les PA du bouclier, bouclier en main. CRB 021 l.592 */
  'porte-bouclier-du-crb': (ctx) => (reactionDeBouclierPortee(ctx.active, bouclierUtilisable(ctx.active, catalogueDu(ctx)), 'porteBouclierPreteSesPa', catalogueDu(ctx)) ? ok : no({ motif: 'noShieldsman' })),
  /** La réaction de ce Round libre et payable. CRB 021 l.592 */
  'reaction-de-bouclier-disponible': (ctx) => {
    if (ctx.active.usedShieldReactionRound) return no({ motif: 'bouclierUtilise' });
    return prixDeLaReaction(spendableAdvantage(ctx.battle, ctx.active), ctx.active, bouclierUtilisable(ctx.active, catalogueDu(ctx)), 'porteBouclierPreteSesPa', catalogueDu(ctx)) !== null ? ok : no({ motif: 'noMomentum' });
  },
};

/** Les gates de PERTINENCE (#2911) : une entrée dont l'un refuse n'a pas lieu d'être pour ce porteur, et
 *  `offresDeLActif` ne l'offre pas ; tout autre refus FERME l'offre en gardant sa raison. */
export const GATES_DE_PERTINENCE: ReadonlySet<GateDAction> = new Set<GateDAction>([
  'fantassin', 'set-de-melee', 'tireur', 'casque-a-visiere', 'rune-a-reveiller', 'arme-de-repousse', 'avantage-de-groupe', 'engage', 'battement-connu', 'distraire-connu', 'battement-de-lame-connu', 'desarmement-connu', 'coup-bas-connu', 'renversement-connu', 'desarmer-connu', 'porte-bouclier-du-crb', 'rang-a-transmettre',
  'dressage-en-combat', 'emprise-en-combat', 'charme-en-combat', 'frenesie-possible', 'equipe-a-aider', 'monte', 'monture-dans-l-etat', 'monture-a-diriger', 'pas-deja-en-joue', 'poste-servi', 'poste-a-bord-servi', 'a-la-barre', 'appareil-au-sol', 'appareil-en-vol', 'coque-qui-plonge', 'coque-en-plongee', 'altitude-a-prendre', 'altitude-a-perdre', 'bord-en-flammes', 'piece-a-desamorcer', 'navire', 'vehicule', 'pause-de-round', 'reserve-a-evacuer', GATE_ETAT_PORTE, 'depense-offerte', 'sous-l-ivresse', 'plateau-a-quitter', 'passage-a-ramper', 'gouffre-a-sauter',
]);

/** L'arme à distance que prend `approvisionnerLArme` sans arme désignée : la première du porteur. */
export function armeADistanceParDefaut(active: Combatant) {
  return active.weapons.find((w) => w.type === 'distance');
}

/** Les armes à distance du porteur — population du sélecteur `armes-a-distance` et du gate `tireur`. */
export function armesADistance(active: Combatant) {
  return active.weapons.filter((w) => w.type === 'distance');
}

/** Les armes à distance qui ont un cycle de charge, la pièce que `active` aide à servir comprise. EW 16 l.29 */
export function armesARecharge(active: Combatant, cat: Catalogue): Weapon[] {
  const armes = armesADistance(active);
  const servie = active.mannedPoste && mannedPosteWeapon(active, active.mannedPoste, cat);
  return [...armes, ...(servie?.type === 'distance' && !armes.some((w) => w.uid === servie.uid) ? [servie] : [])].filter((w) => (w.reload ?? 0) > 0);
}

/** Le set au poing ouvre-t-il un corps à corps ? Arme de mêlée DU set, ou set MAINS NUES (`LDB 15 l.35-37`,
 *  `LDB 13 l.90`). Sans set (statbloc de créature), l'arsenal réel, Mains nues comprises (`LDB 14 l.153`). */
function setDeMelee(active: Combatant): boolean {
  const set = activeLoadout(active);
  const armes = set
    ? [set.main, set.secondaire].flatMap((uid) => active.weapons.filter((w) => !!uid && w.uid === uid))
    : active.weapons;
  return armes.length === 0 || armes.some((w) => w.type === 'melee');
}

/** Le CONTEXTE d'une offre — elle nomme SA cible ; jamais une closure qui la capture. */
export interface ContexteDOffre {
  targetId?: IdDeCombattant;
  weaponUid?: IdDObjet;
  ammoUid?: IdDObjet;
  spellId?: IdDeSort;
  /** Le PORTEUR du Sort à dissiper (`dissiperLeSort`). */
  casterId?: IdDeCombattant;
  skillId?: IdDeCompetence;
  itemUid?: IdDObjet;
  qualityId?: IdDeRuneDormante;
  usage?: IdDUsage;
  loadoutId?: IdDePanoplie;
  conditionId?: IdDeCondition;
  /** L'État ou le Critique du véhicule `shipId` que combat `crewId` (`seRemettre`). */
  afflictionId?: IdDAffliction;
  /** L'effet dont l'actif joue le geste (`jouerLeGesteOffert`), par sa source. */
  gesteOffertId?: IdDeGesteOffert;
  maneuverId?: IdDeManoeuvre;
  /** Le tracé d'un engin mené par `maneuverId` (`routeDuTrace`). */
  trace?: string;
  attackId?: IdDAttaque;
  entityId?: IdDEntiteDeScene;
  pickKey?: IdDObjetRamassable;
  /** COQUE visée (`hullId`) — bordée, chant, rechargement de pièce, prise d'une station. */
  shipId?: IdDeCombattant;
  /** MEMBRE D'ÉQUIPAGE qui agit sur la coque (`manoeuvrerLeNavire(crewId)`, `noyau/combat/gestes/equipage.ts`) : c'est le
   *  barreur, pas le navire. Deux champs parce que ce sont deux entités — un seul mentait. */
  crewId?: IdDeCombattant;
  posteUid?: IdDePoste;
  stationId?: IdDeStation;
}
