/**
 * REGISTRE DES ACTIONS — le CODE derrière `src/data/actions.json` (spec HUD « Zone 12 »).
 *
 * Trois tables, trois responsabilités, aucune logique en JSON :
 *  - `ACTION_GATES`    — les PRÉDICATS d'offre, par id. Source UNIQUE : `CombatConsole` et `turnEconomy`
 *                        les consomment (ils en tenaient chacun une dérivation manuscrite, et la
 *                        divergence a déjà coûté un bug — Détermination, commit `0e14119b`).
 *  - `ACTION_CANDIDATES` — les SÉLECTEURS impurs (listes de cibles/objets), enveloppes NOMMÉES des
 *                        fonctions existantes : aucune n'est réécrite ici.
 *  - `ENTREES_PAR_RUN` — les GESTES : le verbe du noyau qui joue chaque offre et ses arguments (#3610).
 *
 * Une offre est un geste déclaré (`Offre.geste`, `gesteDeLOffre`) : le clavier, la console, les pastilles et les hôtes
 * jouent son verbe ; le verbe de la barre juge son geste (`refusDuGeste`), dont l'offre est la projection sur ses
 * candidats (`Offre.gate`), plus
 * jamais par des closures anonymes publiées positionnellement.
 */
import { regleDElanJoue } from '../engine/elan';
import { campOf } from '../engine/relations';
import { catalogueDu } from '../engine/catalogueDu';
import type { IconId } from '../data/schemas/icons';
import type { RaisonDuRefus } from '../engine/journal';
import { refusDeFocalisation } from './refusDeFocalisation';
import type { BattleState, Jeu } from './etat';
import { type Scene } from './monde/scene';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { ActionsDuNoyau, GesteDuNoyau, VerbesDeLaBarre } from './actionsDuNoyau';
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
import { refuserGesteDuSiege } from './refusVisible';
import { appareilAuxCommandes } from './airVoyageFlow';
import { altitudeDuMouvement, appareilAManoeuvre, navireServi } from './shipManeuver';
import { coqueQuiPlonge, refusDePlonger } from './plongee';
import { estUnAeronef } from '../engine/airNavigation';
import { fermetureDuReveil, runesDormantesDe } from './defautsDeRune';
import { entityPickables } from './effets/butin';
import { auContact } from './monde/footprint';
import { effectSourcesOf } from './triggeredEffects';
import { refusDEquiperLHomme } from './lieutenants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { designeGaranti } from './ligneDeJet';
import { currentTargetingMode, teleporteDe } from './targetingModes';
import { armeTientUnPion, isOutOfAction, refusDeDetermination, raisonVerrouDe, raisonVerrouEtat, refusVerrouDAction } from '../engine/conditions';
import { engagesDe } from '../engine/engagement';
import { sizeGap } from '../engine/size';
import { armeDeMainPrincipale, tirInterdit } from '../engine/combat';
import { passageARamper } from './monde/passages';
import { desengagementSansAction, refusDEsquiveDeDesengagement } from './combat/desengagement';
import { adversairesEngages } from './combat/surnombre';
import { plateauAQuitter, refusDeQuitterLeCombat } from './combat/sortieDuCombat';
import { isFrenzied, isFrenzyCapable } from '../engine/psychology';
import { isVehicle, estNavire, seDeplace } from '../engine/coque';
import { pionsSansLigne, tireLaCoque } from '../engine/shipCritical';
import { critiquesReparables } from '../engine/critiquesAuRegistre';
import { nomDuCritique, peutAvancerLOuvrage } from './reparationEnRoute';
import { gestesDExtinction } from '../engine/feuDeCoque';
import { compatibleAmmo, munitionQuiManque } from '../engine/items/munitions';
import { aRecharger } from '../engine/weaponLoad';
import { dataLabel } from '../data/schemas/dataLabel';
import { nomDeLaPanoplie } from './libelles';
import { activeLoadout, bouclierUtilisable } from '../engine/items/lots';
import { casqueAVisiere } from '../engine/items/mecanisme';
import { itemLabel } from '../engine/items/don';
import { isUnarmed } from '../engine/items/arme';
import { mannedPosteWeapon } from '../engine/items/postes';
import { allongeDeLaPrise } from '../engine/items/reception';
import { canPushback } from '../engine/qualities/dispatch';
import { armeLeModeDeTouche, hasBattement, hasDesarmer, sourceDeLaCapacite } from '../engine/combatFeatures/dispatch';
import { consommableDe, isConsumable, usageDeLObjet, usagesAuChoix, type UsageVise } from '../engine/consumables';
import { refusDeLaRecuperation } from './combat/recover';
import { refusDuGesteOffert, type GesteOffertPorte } from '../engine/gesteOffert';
import { subitLIvresse } from '../engine/passifsDIvresse';
import { libelleDeLUsage, refusDeConsommer } from './verdictDeConsommation';
import {
  adversairesADesarmer,
  adversairesAIntimider,
  animauxADresser,
  animauxAdversesEnVue,
  animauxAInfluencer,
  battementFoes,
  distraireFoes,
  meilleurTestDuDistraire,
  alliesDuRang,
  availableAttacks,
  attaqueImmediate,
  enginMene,
  manoeuvreSurSoiJouable,
  refusDeLaManoeuvre,
  type AttackOption,
  adversairesSensibles,
  sensiblesACharmer,
} from './combatManeuvers';
import { routeDuTrace } from './conduiteDeCoque';
import { DIR8_ORDER, rotateDir8 } from '../geometry/dir8';
import { selfManeuversOf } from '../engine/creatureAttacks';
import { peutTenter, possesses, refusPersonneNePeutTenter } from '../engine/skills';
import { estUneOuverture, ouvertureDuSoin } from './soin';
import { campAuContact } from './monde/combatGeometry';
import { hasWaterContainer, waterSprayCandidates } from '../engine/suffocation';
import { alliesAPorteeDeVoix, canAidTeam } from './monde/commandTeam';
import { aUnAdversaireARenverser, spendableAdvantage } from './combat/advantagePool';
import { adversairesDuCoup } from './combat/coupsDAvantage';
import { groupAdvantage } from '../engine/advantagePool';
import { alliesSansBouclier, pousseeAuBouclierPayable, prixDeLaReaction, reactionDeBouclierPortee } from './combat/porteBouclier';
import { controlsCombatant, decidingSeat, unSiegeAgit } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { ciblesDeLaVisee, ciblesDuGesteOffert, gacherLaVisee, gestesAuGreDe } from './visee';
import type { DispellableSpell } from '../engine/dispel';
import { SANS_TEST, sortsAussiSansTest, sortsDisponibles } from '../engine/sortsDuPnj';
import { parcheminsSus, type ParcheminPorte } from '../engine/lecture';
import { nomDuSort, refusDeLireAuGrimoire, sortsDuGrimoire } from '../engine/grimoire';
import { combatAdvantageSkills, elanAuPlafond } from '../engine/skillCombatApps';
import { activeCombatant } from './combat/arme';
import { placingZoneOf, runesAPortee, sortsDissipables } from './combat/incantation';
import { STANCE_BLOCK } from './combat/defense';
import { voileDuLieu } from './meteoDuLieu';
import type { VoileDeVue } from './monde/lineOfSight';
import { refusDEntrer } from './entree';
import { embarqueSurLEau, placeAPrendre, sautEnMarche, stationsAPrendre, type StationAPrendre } from './stationABord';
import {
  corpsQuiPorte,
  mountablesNear,
  segmentJoue,
  ciblesDirigees,
  dirigeLibrement,
  mountOf,
  sautVers,
} from './mount';
import { testDeRegle } from '../engine/reglesChiffrees';
import { isSkittishMount } from '../engine/traits/dispatch';
import { inBattleId } from './monde/combatants';
import {
  cibleImposee,
  coutDeLAction,
  refusActionDepensee,
  refusDeMagieDuTour,
  refusDIncantationLibre,
  sIncanteEnActionGratuite,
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
import {
  servablePostes,
  posteDeLaBataille,
  crewPosteOf,
  shipOfCrew,
  stationTenue,
  pieceADesamorcer,
  rechargeDuTour,
  vehiculeDeBord,
  objetsUtilisables,
} from './monde/shipPostes';
import { chanteurDuNavire, quartChante } from './shipCrew';
import type { Combatant, ItemInstance, ShipPoste, Weapon, WeaponLoadout } from '../engine/types';
import { pushSlot } from './siegePush';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { difficultyText } from './difficultyText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, depenseOfferteDe, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { BattleActionMode, GateDAction, RunDAction, SelecteurDAction } from '../data/schemas/defs/combat/actions';
import { garanti } from '../lib/garanti';
import { influenceOuverte } from '../engine/influence';
import { tableTotale } from '../lib/tableTotale';
import {
  castInfoIsPrayer,
  peutDissiper,
  reserveAEvacuer,
} from '../engine/magic';
import { t } from '../i18n';
import { aPorteeDe } from './monde/exploreNav';
import { postesPretsAFaireFeu } from './monde/shipBattery';
import { decorInapercu, nomEnVue } from './visionDuGroupe';
import { nomDe } from '../engine/nom';
import { etapeDIncantationCourante } from './etapeDIncantation';

type ActionDef = EntreeDuDataset<'actions'>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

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
const voileDuContexte = (ctx: ActionCtx): VoileDeVue => voileDuLieu(garanti(ctx.state, ctx.def?.id ?? ctx.active.id, 'état du lieu'), ctx.active);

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
const no = (reason: RaisonDuRefus): ActionGate => ({ ok: false, reason });
/** Un refus élémentaire (`refusDuTour.ts`) en verdict de gate. */
const verdict = (refus: RaisonDuRefus | null): ActionGate => (refus ? no(refus) : ok);

/** L'ÉTAT qu'une entrée de remède déclare (`rule`, de type `etat`). FAIL-FAST : une entrée
 *  portée au gate `etat-porte` sans État déclaré est un bug de donnée, que la garde de registre
 *  (`action-atteignabilite.test`) refuse déjà — il ne se traduit pas en refus de jeu. */
function etatDeclare(def?: ActionDef): string {
  const id = def?.rule?.type === 'etat' ? def.rule.id : undefined;
  if (!id) throw new Error(`gate de remède : l'entrée « ${def?.id ?? '?'} » ne déclare aucun État (rule de type « etat »)`);
  return id;
}

/** L'instance de l'État que l'entrée traite, si le porteur l'a. */
const instanceDeLEtat = ({ active, def }: ActionCtx) =>
  active.conditions?.find((c) => c.id === etatDeclare(def));

/** Un État récupérable (`EtatData.recover`) du véhicule `coque`, ou l'un de ses Critiques, par sa clé, et le membre d'équipage `marin`
 *  qui le combattrait. */
interface SecoursALaCoque { marin: Combatant; coque: Combatant; affliction: string }

/** Les secours que l'actif offre à son véhicule : les siens, s'il est de l'équipage (`shipOfCrew`) ; ceux de son équipage sans
 *  tour propre, s'il est le véhicule. Qui n'est pas en état d'agir n'en offre aucun, ni qui ne tient pas la
 *  station que l'État exige (`recover.stations`). EDOC 044 l.103 ; EW 17 l.20 ; MDG 67 l.27, MDG 68 l.24, MDG 70 l.25, l.41 ; MDG 72 l.34 */
function secoursALaCoque({ active, battle, catalogue }: Pick<ActionCtx, 'active' | 'battle' | 'catalogue'>): SecoursALaCoque[] {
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
const et =
  (...gates: ((ctx: ActionCtx) => ActionGate)[]) =>
  (ctx: ActionCtx): ActionGate => {
    for (const g of gates) {
      const v = g(ctx);
      if (!v.ok) return v;
    }
    return ok;
  };

/** La place que vise la case de `ctx`, station d'un véhicule ou pièce qui nomme la sienne (`placeAPrendre`), ou son refus d'embarquer (`refusDEntrer`). EW 16 l.11-15, l.31 ; VDM 61 l.21 */
function placeVisee(ctx: ActionCtx): ReturnType<typeof placeAPrendre> | undefined {
  const cat = catalogueDu(ctx);
  const { posteUid, shipId, stationId } = ctx.args ?? {};
  const piece = posteUid === undefined ? undefined : posteDeLaBataille(posteUid, ctx.battle.combatants);
  const vehicule = piece?.porteur ?? inBattleId(ctx.battle, shipId);
  const station = entreeDe('stations', piece ? piece.poste.station?.id : stationId, cat);
  if (!vehicule || !station) return undefined;
  const refus = ctx.state && embarqueSurLEau(ctx.active, vehicule, cat) ? refusDEntrer(ctx.state, 'eaux', [ctx.active]) : null;
  return refus ? { refus } : placeAPrendre({ possessions: ctx.state?.possessions ?? [] }, ctx.battle, ctx.scene, ctx.active, { vehicule, station }, cat, piece?.poste);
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
   *  verbe (`battementFoes`, `combatManeuvers.ts`) — offerte si et seulement si `faireUnBattement`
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
  'equipe-a-aider': ({ active, battle, scene }) => (canAidTeam(scene, active, battle.combatants) ? ok : no({ motif: 'noTeamToAid' })),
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
function armesADistance(active: Combatant) {
  return active.weapons.filter((w) => w.type === 'distance');
}

/** Les armes à distance qui ont un cycle de charge, la pièce que `active` aide à servir comprise. EW 16 l.29 */
function armesARecharge(active: Combatant, cat: Catalogue): Weapon[] {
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

/** Les entrées de REMÈDE du registre — celles que la donnée porte au gate `etat-porte`.
 * Le catalogue peut partager des collections avec la bibliothèque vivante. Le cache garde son identité sans les geler. */
const remedesDuCatalogue = memoParIdentite((cat: Catalogue) =>
  collectionDuCatalogue('actions', cat).filter((a) => [a.gate].flat().includes(GATE_ETAT_PORTE)));

export function remedes(cat: Catalogue = catalogueDuProcessus()): ActionDef[] {
  return remedesDuCatalogue(cat);
}

/** Verdict d'offre d'une action, par son id — porte de lecture UNIQUE pour les surfaces.
 *  Le champ `gate` de l'entrée peut nommer PLUSIEURS prédicats : ils se composent par l'ET séquentiel
 *  déjà écrit (`et`) — toutes passent, sinon la PREMIÈRE raison refusée est rendue (aucune raison
 *  fabriquée). Une condition de plus sur une action = une ligne de JSON, jamais un gate composé à la main. */
export function actionGate(actionId: string, ctx: ActionCtx): ActionGate {
  const def = entreeDe('actions', actionId, catalogueDu(ctx));
  if (!def) return no({ motif: 'actionInconnue', id: actionId });
  const noms = Array.isArray(def.gate) ? def.gate : [def.gate];
  return et(...noms.map((g) => ACTION_GATES[g]))({ ...ctx, def });
}

/** Contexte des sélecteurs : impurs par nature (ils lisent le combat, parfois la scène). */
export interface ActionSelectorCtx extends ActionCtx {
  state: Jeu & Partial<CatalogueDeLaPartie>;
  /** Arme visée quand le sélecteur dépend d'une arme précise (munitions compatibles). */
  weaponUid?: string;
}

function catalogueDuSelecteur(ctx: Pick<ActionSelectorCtx, 'state' | 'catalogue'>): Catalogue {
  return ctx.catalogue ?? catalogueDu(ctx.state ?? ctx);
}

/** Ceux que l'actif, son contenant d'eau en main (`hasWaterContainer`), peut asperger à son contact : une Créature marine de son camp
 *  hors de l'eau (`waterSprayCandidates`), et quiconque porte un effet `onAsperge`. MDG 82 l.19 ; VDM 63 l.65 */
export function ciblesAAsperger({ active, battle, scene, campaignNarratif }: Pick<ActionCtx, 'active' | 'battle' | 'scene' | 'campaignNarratif'>, cat: Catalogue): Combatant[] {
  if (!hasWaterContainer(active)) return [];
  const marines = waterSprayCandidates(active, campAuContact(scene, battle, active), cat);
  const craintLEau = (c: Combatant): boolean => effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).some(({ effects }) => effects.some((e) => e.trigger === 'onAsperge'));
  return battle.combatants.filter((c) => marines.includes(c) || (c.id !== active.id && !isOutOfAction(c, cat) && auContact(scene, active, c) && craintLEau(c)));
}

/** Les Sorts que le porteur peut dissiper (`sortsDissipables`), s'il le peut (`peutDissiper`).
 *  LDB 46 l.161-165 ; ADE3 56 l.137 ; DPG 34 l.361 */
function sortsADissiper(ctx: ActionSelectorCtx): DispellableSpell[] {
  const cat = catalogueDuSelecteur(ctx);
  return peutDissiper(ctx.active, cat, true) ? sortsDissipables(ctx.state) : [];
}

/** Une manœuvre sur soi à offrir, ou celle qui mène un engin sur le tracé `trace` (`tracesAOffrir`). */
type ManoeuvreSurSoi = ManeuverDef & { trace?: string };

/** Les tracés qui s'offrent sous l'aperçu de la marche de `def` (`battle.preview`) : partir sur celui qu'il montre, son prix et ce
 *  qui reste dits, l'allonger d'un pas, ou en reprendre le dernier. EW 18 l.31-35 */
function tracesAOffrir({ battle, scene, active }: ActionSelectorCtx, def: ManeuverDef, cat: Catalogue): ManoeuvreSurSoi[] {
  const apercu = battle.preview?.kind === 'marche' && battle.preview.maneuverId === def.id ? battle.preview : undefined;
  const engin = apercu && enginMene(battle, active, def, cat);
  const route = engin && routeDuTrace(scene, battle, engin.coque, apercu.trace, cat);
  if (!apercu || !engin || !route) return [];
  const { points, cap, suites } = route, { marche } = engin;
  const pas = suites.map((trace): ManoeuvreSurSoi => {
    const [sens, virage] = trace.slice(trace.lastIndexOf(',') + 1).split(':') as ['avant' | 'arriere', string], n = Number(virage);
    const distance = t('distance.metres', { m: marche[sens] });
    return { ...def, trace, label: n
      ? t(`offre.marche.${sens}.virer`, { distance, n: Math.abs(n) * 360 / DIR8_ORDER.length, cap: t(`incantation.direction.${rotateDir8(cap, n)}`) })
      : t(`offre.marche.${sens}`, { distance }) };
  });
  return [
    ...(points ? [{ ...def, trace: apercu.trace, label: t('offre.marche.partir', { points, jauge: marche.jauge, reste: marche.points - points }) }] : []),
    ...pas,
    ...(points ? [{ ...def, trace: apercu.trace.split(',').slice(0, -1).join(','), label: t('offre.marche.reprendre') }] : []),
  ];
}

/** Les manœuvres sur soi d'`activation` que l'actif peut jouer (`manoeuvreSurSoiJouable`), chacune suivie des tracés qu'elle offre
 *  (`tracesAOffrir`). */
const manoeuvresSurSoiJouables = (ctx: ActionSelectorCtx, activation: ManeuverDef['activation']): ManoeuvreSurSoi[] => {
  const cat = catalogueDuSelecteur(ctx);
  return selfManeuversOf(ctx.active, cat).filter((m) => m.activation === activation && manoeuvreSurSoiJouable(ctx.battle, ctx.active, m, cat))
    .flatMap((def) => [def, ...tracesAOffrir(ctx, def, cat)]);
};

/** Un geste offert à l'actif, sur la cible qu'il désigne. */
interface GesteAuChoix { offert: GesteOffertPorte; cible: Combatant | undefined }
/** Les gestes offerts à l'actif pour la part du tour `cout` (l'Action sans elle), chacun sur chacune de ses cibles. */
const gestesOffertsAuCout = (ctx: ActionSelectorCtx, cout: GesteOffertPorte['effet']['gesteOffert']['cout']): GesteAuChoix[] =>
  gestesAuGreDe(ctx, ctx.active, catalogueDuSelecteur(ctx)).filter((g) => g.effet.gesteOffert.cout === cout)
    .flatMap((offert) => ciblesDuGesteOffert(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, offert, catalogueDuSelecteur(ctx), ctx.gameTime).map((cible) => ({ offert, cible })));

/** Les SÉLECTEURS de candidats, par id (`candidates` de `actions.json`) — enveloppes nommées des
 *  fonctions déjà écrites. */
export const ACTION_CANDIDATES: Record<SelecteurDAction, (ctx: ActionSelectorCtx) => unknown[]> = {
  'montures-adjacentes': ({ active, battle, scene, state }) => mountablesNear(state, battle, scene, active),
  /** Les stations que l'actif peut demander, à bord ou au contact d'un véhicule (`stationsAPrendre`). */
  'stations-a-prendre': (ctx) => stationsAPrendre(ctx.battle, ctx.scene, ctx.active, catalogueDuSelecteur(ctx)),
  'pieces-servables': (ctx) => servablePostes(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).filter(({ poste }) => !poste.station),
  /** Celles qui nomment leur station. EW 16 l.17-31 */
  'pieces-a-bord': (ctx) => servablePostes(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).filter(({ poste }) => poste.station),
  /** La pièce POUSSABLE que l'actif sert — l'entité qui porte le geste de Pousser (spec zone 4 : le
   *  geste vit sur ce qui l'offre). Le verdict d'AFFORDANCE est celui de la source unique déjà écrite
   *  (`pushSlot.show` : chef d'un engin à roues résolu, arme + affût présents, ADE II 29 l.149) — une
   *  pièce non poussable (pierrier naval) n'est donc pas un candidat, et n'ouvre aucune pastille muette.
   *  La coque, elle, se lit à la source unique de l'appartenance à un équipage (`crewPosteOf`). */
  'piece-poussable': (ctx) => {
    if (!pushSlot(ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).show) return [];
    const sp = crewPosteOf(ctx.active.id, ctx.battle.combatants);
    return sp ? [sp] : [];
  },
  'cibles-soin': (ctx) => {
    const s = { ...ctx.state, battle: ctx.battle, catalogue: catalogueDuSelecteur(ctx) };
    return campAuContact(ctx.scene, ctx.battle, ctx.active).filter((c) => estUneOuverture(ouvertureDuSoin(s, ctx.active, c)));
  },
  'cibles-aspersion': (ctx) =>
    ciblesAAsperger(ctx, catalogueDuSelecteur(ctx)),
  'allies-a-portee-de-voix': ({ active, battle, scene }) => alliesAPorteeDeVoix(scene, active, battle.combatants),
  'allies-sans-bouclier-adjacents': (ctx) => alliesSansBouclier(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Les adversaires que sa monture frappe (`ciblesDirigees`). AA 67 l.33-38 */
  'cibles-de-la-monture': (ctx) => ciblesDirigees(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Dissiper est un Test de Langue (Magick) (`LDB 46 l.161-165`) : qui ne peut la tenter (`knowsCastingSkill`) n'a rien
   *  à dissiper. Le mode Dissiper (`dissipation`) s'offre une fois s'il en existe un. */
  'sorts-dissipables': sortsADissiper,
  /** Les MÊMES Sorts, chacun le candidat de son geste (`dissipation-sort` → `dissiperLeSort`, `ACTION_PORTEURS`). */
  'sorts-a-dissiper': sortsADissiper,
  /** Méthodes d'Avantage POSSÉDÉES (dédupliquées par Compétence : un Savoir groupé = une case). Le
   *  PLAFOND ne filtre plus ici : il est le verdict d'offre `avantage-sous-plafond`, qui laisse la case
   *  dessinée fermée avec sa raison — une seule source, jamais un filtre muet doublé d'un gate. */
  'competences-avantage': (ctx) =>
    [...new Map(combatAdvantageSkills(ctx.active, catalogueDuSelecteur(ctx)).map((s) => [s.skillId, s])).values()],
  /** Attaques de TRAIT qui ARMENT le clic, une cible ou un point à désigner (`attaque-trait`), et attaques IMMÉDIATES,
   *  sans cible (`attaque-zone`) : le tri se lit à la forme de ciblage de leur manœuvre (`attaqueImmediate`). L'attaque
   *  d'ARME est le geste du conduit (`attaque`), jamais une case de la grille. */
  'attaques-de-trait': (ctx) =>
    availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDuSelecteur(ctx)).filter((a) => a.kind !== 'arme' && !attaqueImmediate(a)),
  'attaques-de-zone': (ctx) =>
    availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDuSelecteur(ctx)).filter((a) => a.kind !== 'arme' && attaqueImmediate(a)),
  /** Les Sorts que l'actif a (`sortsDisponibles`), puis ceux qu'il lit à son grimoire (`sortsDuGrimoire`). LDB 47 l.21 */
  'sorts-du-heros': (ctx) => {
    const cat = catalogueDuSelecteur(ctx);
    return [...sortsDisponibles(ctx.active, cat), ...sortsDuGrimoire(ctx.active, cat)].map((id) => ({ id, label: nomDuSort(ctx.active, id, cat) }));
  },
  /** Ceux des `sorts-du-heros` que l'actif incante en Action gratuite. CRB 021 l.728 */
  'sorts-en-action-gratuite': (ctx) => {
    const cat = catalogueDuSelecteur(ctx);
    return ACTION_CANDIDATES['sorts-du-heros'](ctx).filter((c) => {
      const spell = entreeDe('spells', (c as { id: string }).id, cat);
      return !!spell && sIncanteEnActionGratuite(ctx.active, spell, cat);
    });
  },
  /** Les Sorts que l'actif connaît et peut aussi lancer sans Test (`sortsAussiSansTest`). EDOC 084 l.36 */
  'sorts-sans-test': (ctx) => sortsAussiSansTest(ctx.active, catalogueDuSelecteur(ctx)).map((id) => ({ id, label: nomDuSort(ctx.active, id, catalogueDuSelecteur(ctx)) })),
  parchemins: (ctx) => parcheminsSus(ctx.active, objetDuNarratif(ctx.state?.campaignNarratif, catalogueDuSelecteur(ctx))),
  /** Les runes que l'actif frappe sur les objets posés à portée de main (`runesAPortee`). DPG 34 l.441-443 */
  'runes-a-frapper': (ctx) => (ctx.state ? runesAPortee({ ...ctx.state, catalogue: catalogueDuSelecteur(ctx) }, ctx.active) : []),
  /** Les États PORTÉS, au catalogue `etats` : un marqueur narratif (`NARRATIVE_MARKERS`) n'en est pas un. La réserve de
   *  Détermination est le verdict d'offre (`determination-en-reserve`), qui dit son refus. LDB 17 l.61 ; LDB 85 */
  'etats-retirables': (ctx) => ctx.active.conditions.filter((c) => entreeDe('etats', c.id, catalogueDuSelecteur(ctx))),
  /** Les gestes que les effets de l'actif lui offrent, un par source et par cible au choix (`ciblesDuGesteOffert`) : ceux qui
   *  prennent l'Action, le Mouvement, puis les gratuits. MSRC 10 l.113 ; LDB 13 l.106 */
  'gestes-offerts': (ctx) => gestesOffertsAuCout(ctx, undefined),
  'gestes-offerts-de-mouvement': (ctx) => gestesOffertsAuCout(ctx, 'mouvement'),
  'gestes-offerts-gratuits': (ctx) => gestesOffertsAuCout(ctx, 'gratuit'),
  /** Les secours offerts au véhicule de l'actif (`secoursALaCoque`). MDG 67 l.27, MDG 68 l.24, MDG 70 l.25 */
  'etats-de-la-coque': (ctx) => secoursALaCoque({ ...ctx, catalogue: catalogueDuSelecteur(ctx) }),
  consommables: (ctx) => {
    const resolveTrapping = objetDuNarratif(ctx.state?.campaignNarratif, catalogueDuSelecteur(ctx));
    return objetsUtilisables(ctx.active, ctx.battle.combatants).filter((item) => isConsumable(item, resolveTrapping, catalogueDuSelecteur(ctx))).flatMap((objet): UsageOffert[] => {
      const usages = usagesAuChoix(objet, resolveTrapping, catalogueDuSelecteur(ctx));
      return usages.length ? usages.map((usage) => ({ objet, usage })) : [{ objet }];
    });
  },
  /** Les objets que l'actif porte : chacun se pose au sol (`poserLObjet`). */
  'objets-portes': ({ active }) => active.items ?? [],
  'armes-a-distance': ({ active }) => armesADistance(active),
  /** Les armes à distance qui ont un cycle de charge (`reload`) : c'est l'arme que `rechargerLArme` recharge. */
  'armes-a-recharge': (ctx) => armesARecharge(ctx.active, catalogueDuSelecteur(ctx)),
  /** Les armes de l'actif qui tiennent un pion (`armeTientUnPion`) : celles dont `mettreFinALEntrave` lève l'entrave. */
  'armes-qui-entravent': ({ active, battle }) => active.weapons.filter((w) => !!w.uid && armeTientUnPion(battle.combatants, w.uid)),
  /** Les runes capricieuses qui dorment sur ce que l'actif porte ou sert (`reveillerLaRune`). DPG 33 l.60 */
  'runes-a-reveiller': ({ active }) => runesDormantesDe(active),
  /** Les munitions compatibles de l'arme visée, ou de chaque arme à distance quand aucune n'est visée : la paire de
   *  l'arme et de sa munition, que `approvisionnerLArme` reçoit. */
  'munitions-compatibles': (ctx) => {
    const { active, weaponUid, state } = ctx;
    const cat = catalogueDuSelecteur(ctx);
    const resolveTrapping = objetDuNarratif(state?.campaignNarratif, cat);
    const visee = active.weapons.find((x) => x.uid === weaponUid);
    return (visee ? [visee] : armesADistance(active)).flatMap((arme) => compatibleAmmo(resolveTrapping, active, arme, cat).map((munition) => ({ arme, munition })));
  },
  /** Les manœuvres sur soi jouables (`manoeuvreSurSoiJouable`), celles qui prennent l'Action, puis les gratuites : leur
   *  `activation` fixe la part du tour qu'elles prennent. */
  'manoeuvres-sur-soi': (ctx) => manoeuvresSurSoiJouables(ctx, 'action'),
  'manoeuvres-sur-soi-gratuites': (ctx) => manoeuvresSurSoiJouables(ctx, 'free'),
  /** Les sets d'armes du porteur, chacun nommé par ses armes (`nomDeLaPanoplie`). */
  'sets-d-armes': (ctx) =>
    (ctx.active.loadouts ?? []).map((set) => ({ set, label: nomDeLaPanoplie(ctx.active, set, catalogueDuSelecteur(ctx)) })),
  'objets-au-sol': (ctx) => {
    const { active, state } = ctx;
    if (!state || !active.pos) return [];
    const flags = state.flags ?? {};
    const cat = catalogueDuSelecteur(ctx);
    const objetDe = objetDuNarratif(state.campaignNarratif, cat);
    return (state.scene?.entities ?? [])
      // La portée se lit à la SOURCE UNIQUE (`exploreNav.aPorteeDe`, étage compris) : ce que l'alvéole
      // propose de ramasser est exactement ce que `ramasserLObjet` acceptera.
      .filter((e) => e.kind === 'prop' && !decorInapercu(state, e) && aPorteeDe(state.scene, { ...active.pos!, altitude: active.altitude }, e, cat, allongeDeLaPrise(active, state.objetsAuSol[e.id]?.[0].enc ?? 0, cat)))
      // L'ÉPUISEMENT n'est pas une garde séparée : `entityPickables` ne rend que les feuilles des
      // actions ENCORE jouables (`actionsAuthorees` filtre les drapeaux), donc un décor épuisé sort
      // avec zéro candidat sans qu'une seconde garde ait à redire la même chose.
      .flatMap((e) => entityPickables(state.scene, e, flags, objetDe, state.objetsAuSol, cat).map((p) => ({ entityId: e.id, ...p })));
  },
};

/** Un consommable offert, et son usage quand il en a plusieurs (`usagesAuChoix`). MSRC 09 l.7-23 ; ZI 47 l.27-30 */
interface UsageOffert { objet: ItemInstance; usage?: UsageVise }

/** L'IDENTITÉ DÉCLARÉE d'un candidat : QUI le PORTE (`porteurId` — une entité du champ pour une
 *  pastille, l'objet paramètre d'une alvéole pour un geste secondaire), les PARAMÈTRES que son
 *  verbe attend, et le nom du candidat quand un même porteur en offre plusieurs (deux pièces
 *  d'une coque, deux objets d'un tas). */
export interface ActionPorteur {
  porteurId: string;
  args: ContexteDOffre;
  /** Nom du CANDIDAT (pas de l'action), quand ce n'est pas une entité du champ : ce qui le distingue des autres
   *  candidats de la même entrée. */
  label?: string;
}

/** Un PORTEUR déclaré : la fonction qui traduit un candidat en identité + arguments, et les CLÉS de case que ces
 *  arguments portent (`cles`), que le registre lit sans candidat (verrou de chargement `verifierLesClesDesignables`). */
export type PorteurDeclare = ((candidat: unknown, cat: Catalogue) => ActionPorteur | null) & { readonly cles: readonly (keyof ContexteDOffre)[] };

/** Déclare un porteur sur ses clés `cles` : ses arguments n'en portent pas d'autre (vérifié à la compilation). */
export function declarerPorteur<K extends keyof ContexteDOffre>(
  cles: readonly K[], porter: (candidat: unknown, cat: Catalogue) => (Omit<ActionPorteur, 'args'> & { args: Pick<ContexteDOffre, K> }) | null,
): PorteurDeclare {
  return Object.assign((c: unknown, cat: Catalogue) => porter(c, cat), { cles });
}

const porteurDArme = declarerPorteur(['weaponUid'], (c) => {
  const w = c as { uid: string; label?: string };
  return { porteurId: w.uid, args: { weaponUid: w.uid }, label: w.label };
});

/** Le porteur d'un Sort du héros : son id. */
const porteurDeSort = declarerPorteur(['spellId'], (c) => {
  const { id, label } = c as { id: string; label: string };
  return { porteurId: id, args: { spellId: id }, label };
});

/** Le porteur d'une manœuvre sur soi : elle-même, désignée par son id et son tracé. */
const porteurDeManoeuvreSurSoi = declarerPorteur(['maneuverId', 'trace'], (c) => {
  const { id, label, trace } = c as ManoeuvreSurSoi;
  return { porteurId: trace === undefined ? id : `${id}/${trace}`, args: { maneuverId: id, ...(trace === undefined ? {} : { trace }) }, label };
});

/** Le porteur d'une pièce à servir : sa coque, la pièce désignée par son uid. */
const porteurDePiece = declarerPorteur(['posteUid'], (c) => {
  const sp = c as { hull: Combatant; poste: ShipPoste };
  return { porteurId: sp.hull.id, args: { posteUid: sp.poste.item.uid }, label: sp.poste.item.label };
});

/** Le porteur d'un geste offert (`jouerLeGesteOffert`) : la source de l'effet, et la cible au choix. */
const porteurDeGesteOffert = declarerPorteur(['gesteOffertId', 'targetId'], (c) => {
  const { offert: { id, effet }, cible } = c as GesteAuChoix;
  return cible
    ? { porteurId: `${id}@${cible.id}`, args: { gesteOffertId: id, targetId: cible.id }, label: t('offre.gesteSurCible', { geste: effet.label, cible: nomDe(cible) }) }
    : { porteurId: id, args: { gesteOffertId: id }, label: effet.label };
});

/** Les PORTEURS, par id de SÉLECTEUR (`candidates`) : une enveloppe NOMMÉE par sélecteur, qui traduit
 *  SON candidat en identité + arguments de son geste. Même patron qu'`ENTREES_PAR_RUN` (une entrée = une
 *  forme, jamais un aiguillage par type de candidat écrit dans une surface). Aucune
 *  DEVINETTE d'identité (`o?.id ?? o?.uid`) : le registre la DÉCLARE, les deux surfaces qui offrent
 *  des candidats (pastilles du champ, gestes secondaires de la console) la LISENT. Toute action dont
 *  la surface offre par candidat doit avoir la sienne — garde `action-atteignabilite`. */
export const ACTION_PORTEURS: Partial<Record<SelecteurDAction, PorteurDeclare>> = {
  'montures-adjacentes': declarerPorteur(['targetId'], (c) => {
    const m = c as Combatant;
    return { porteurId: m.id, args: { targetId: m.id } };
  }),
  'stations-a-prendre': declarerPorteur(['shipId', 'stationId'], (c) => {
    const { vehicule, station } = c as StationAPrendre;
    return { porteurId: vehicule.id, args: { shipId: vehicule.id, stationId: station.id }, label: station.label };
  }),
  'pieces-servables': porteurDePiece,
  'pieces-a-bord': porteurDePiece,
  'piece-poussable': declarerPorteur([], (c) => {
    const sp = c as { hull: Combatant; poste: ShipPoste };
    return { porteurId: sp.hull.id, args: {}, label: sp.poste.item.label };
  }),
  'objets-au-sol': declarerPorteur(['entityId', 'pickKey'], (c) => {
    const o = c as { entityId: string; key: string; label: string };
    return { porteurId: o.entityId, args: { entityId: o.entityId, pickKey: o.key }, label: o.label };
  }),
  /** Un SORT du héros, nommé avec le Domaine où il le retient (`nomDuSort`) : c'est son id que porte
   *  l'alvéole du sort, et lui que le geste secondaire de Focalisation paramètre. */
  'sorts-du-heros': porteurDeSort,
  'sorts-en-action-gratuite': porteurDeSort,
  /** Un Sort que le porteur lance sans Test (`incanterLeSort`). EDOC 084 l.36 */
  'sorts-sans-test': declarerPorteur(['spellId', 'itemUid'], (c) => { const { id, label } = c as { id: string; label: string }; return { porteurId: id, args: { spellId: id, itemUid: SANS_TEST }, label }; }),
  /** Un parchemin du porteur et un Sort qu'il porte (`incanterLeSort`). ADE II 21 l.418 ; LRCC 21 l.334 */
  parchemins: declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort, recueil } = c as ParcheminPorte;
    const label = itemLabel(item, cat);
    return { porteurId: recueil ? `${item.uid}/${sort}` : item.uid, args: { spellId: sort, itemUid: item.uid }, label: recueil ? t('objet.sortDeLObjet', { objet: label, sort: refLabel('spells', { id: sort }, undefined, cat) }) : label };
  }),
  /** Une rune et l'objet posé où elle se frappe (`incanterLeSort`). DPG 34 l.441-443 */
  'runes-a-frapper': declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort } = c as ParcheminPorte;
    return { porteurId: `${item.uid}/${sort}`, args: { spellId: sort, itemUid: item.uid }, label: garanti(entreeDe('spells', sort, cat), sort, 'rune').label };
  }),
  /** Une ARME à distance : son `uid` porte le candidat (l'alvéole de recharge en est paramétrée). */
  'armes-a-distance': porteurDArme,
  'armes-a-recharge': porteurDArme,
  'armes-qui-entravent': porteurDArme,
  /** Une rune endormie et l'objet qui la porte (`reveillerLaRune`). DPG 33 l.60 */
  'runes-a-reveiller': declarerPorteur(['itemUid', 'qualityId'], (c, cat) => {
    const { item, rune } = c as ReturnType<typeof runesDormantesDe>[number];
    return { porteurId: `${item.uid}/${rune}`, args: { itemUid: item.uid, qualityId: rune }, label: garanti(entreeDe('qualities', rune, cat), rune, 'rune').label };
  }),
  /** Une ATTAQUE de trait : son id porte le candidat, et c'est lui que `armerLAttaque` arme. */
  'attaques-de-trait': declarerPorteur(['attackId'], (c) => {
    const a = c as AttackOption;
    return { porteurId: a.id, args: { attackId: a.id }, label: a.label };
  }),
  /** Une MUNITION d'une arme à distance : la paire que `approvisionnerLArme` reçoit. */
  'munitions-compatibles': declarerPorteur(['ammoUid', 'weaponUid'], (c) => {
    const { arme, munition } = c as { arme: Weapon; munition: ItemInstance };
    return { porteurId: munition.uid, args: { ammoUid: munition.uid, weaponUid: arme.uid }, label: munition.label };
  }),
  /** Un allié à asperger (`aspergerDEau`) : une entité du champ. */
  'cibles-aspersion': declarerPorteur(['targetId'], (c) => {
    const cible = c as Combatant;
    return { porteurId: cible.id, args: { targetId: cible.id } };
  }),
  /** Un allié à qui transmettre le Momentum (`transmettreLeMomentum`). CRB 037 l.29 */
  'allies-a-portee-de-voix': declarerPorteur(['targetId'], (c) => {
    const allie = c as Combatant;
    return { porteurId: allie.id, args: { targetId: allie.id } };
  }),
  /** Un allié adjacent sans bouclier à qui prêter les PA du sien (`transmettreLaProtection`). CRB 021 l.592 */
  'allies-sans-bouclier-adjacents': declarerPorteur(['targetId'], (c) => {
    const allie = c as Combatant;
    return { porteurId: allie.id, args: { targetId: allie.id } };
  }),
  /** L'adversaire que la monture attaque (`dirigerLaMonture`). AA 67 l.33-38 */
  'cibles-de-la-monture': declarerPorteur(['targetId'], (c) => {
    const cible = c as Combatant;
    return { porteurId: cible.id, args: { targetId: cible.id } };
  }),
  /** Une méthode d'Avantage : sa Compétence (`gagnerLAvantage`). */
  'competences-avantage': declarerPorteur(['skillId'], (c, cat) => {
    const { skillId } = c as { skillId: IdDeCompetence };
    return { porteurId: skillId, args: { skillId }, label: entreeDe('skills', skillId, cat)?.label };
  }),
  /** Une manœuvre sur soi (`manoeuvrerSurSoi`). */
  'manoeuvres-sur-soi': porteurDeManoeuvreSurSoi,
  'manoeuvres-sur-soi-gratuites': porteurDeManoeuvreSurSoi,
  /** Un Sort à dissiper, par son lanceur (`dissiperLeSort`). */
  'sorts-a-dissiper': declarerPorteur(['spellId', 'casterId'], (c) => {
    const d = c as DispellableSpell;
    return { porteurId: `${d.spellId}@${d.casterId}`, args: { spellId: d.spellId, casterId: d.casterId }, label: d.label };
  }),
  /** Un consommable du porteur, dans l'un de ses usages s'il en a plusieurs (`utiliserLObjet`). */
  consommables: declarerPorteur(['itemUid', 'usage'], (c, cat) => {
    const { objet, usage } = c as UsageOffert;
    return {
      porteurId: objet.uid, args: { itemUid: objet.uid, ...(usage ? { usage } : {}) },
      label: usage ? t('offre.usage', { objet: objet.label, usage: libelleDeLUsage(usage, cat) }) : objet.label,
    };
  }),
  /** Un objet du porteur à poser au sol (`poserLObjet`). */
  'objets-portes': declarerPorteur(['itemUid'], (c, cat) => {
    const objet = c as ItemInstance;
    return { porteurId: objet.uid, args: { itemUid: objet.uid }, label: itemLabel(objet, cat) };
  }),
  /** Un set d'armes du porteur (`prendreLaPanoplie`). */
  'sets-d-armes': declarerPorteur(['loadoutId'], (c) => {
    const { set, label } = c as { set: WeaponLoadout; label: string };
    return { porteurId: set.id, args: { loadoutId: set.id }, label };
  }),
  /** Un État porté (`depenserLaDetermination(…, 'retirerUnEtat', id)`) : la pastille de l'État. */
  'etats-retirables': declarerPorteur(['conditionId'], (c, cat) => {
    const etat = c as { id: IdDeCondition };
    return { porteurId: etat.id, args: { conditionId: etat.id }, label: entreeDe('etats', etat.id, cat)?.label };
  }),
  'gestes-offerts': porteurDeGesteOffert,
  'gestes-offerts-de-mouvement': porteurDeGesteOffert,
  'gestes-offerts-gratuits': porteurDeGesteOffert,
  /** Le secours d'un marin à un État ou à un Critique de son véhicule (`seRemettre`), et les Rounds qu'il y a déjà consacrés. */
  'etats-de-la-coque': declarerPorteur(['crewId', 'afflictionId', 'shipId'], (c, cat) => {
    const { marin, coque, affliction } = c as SecoursALaCoque;
    const def = entreeDe('etats', affliction, cat);
    const rounds = def?.recover?.rounds;
    return {
      porteurId: `${affliction}@${marin.id}`, args: { crewId: marin.id, afflictionId: affliction, shipId: coque.id },
      label: t('offre.secours', { etat: def?.label ?? nomDuCritique(affliction, cat), marin: nomDe(marin), effort: rounds ? t('offre.secours.rounds', { faits: marin.tache?.etat === affliction ? marin.tache.rounds : 0, rounds }) : '' }),
    };
  }),
  /** Une attaque de ZONE : `lancerLAttaqueDeZone` la résout par son `id`. */
  'attaques-de-zone': declarerPorteur(['attackId'], (c) => {
    const a = c as AttackOption;
    return { porteurId: a.id, args: { attackId: a.id }, label: a.label };
  }),
};


/** L'offre de `def` sur `args` est-elle armée ? Son intention est celle que vise le siège (`localIntent`), ou le mode
 *  qu'elle arme (`armed`, son `mode`) est celui du combat, sur le sort élu (`selectedSpellId`) et l'objet où il se lit
 *  (`selectedSupportUid`) quand elle en désigne un ; ou l'aperçu de marche est celui de sa manœuvre. */
export function offreArmee(etat: Pick<Jeu, 'battle' | 'localIntent'>, def: ActionDef, args: ContexteDOffre = {}): boolean {
  const b = etat.battle;
  if (b?.preview?.kind === 'marche' && args.maneuverId === b.preview.maneuverId && args.trace === undefined) return true;
  if (def.intent && etat.localIntent?.actionId === def.id) return true;
  return !!def.armed && !!b && b.action === def.mode && (!args.spellId || (b.selectedSpellId === args.spellId && b.selectedSupportUid === args.itemUid && !!b.sortLibre === (def.run === 'incanterEnActionGratuite')));
}

/** `acte`, dit avec les Tests et la chute que coûte le bord ou la monture en marche que son geste rejoint ou quitte. EDOC 047 l.17-21 ; EW 19 l.13 */
function ditAvecSonSaut(acte: string, ctx: ActionCtx, def: ActionDef): string {
  const cat = catalogueDu(ctx), place = placeVisee(ctx);
  const monture = def.run === 'monterEnSelle' ? inBattleId(ctx.battle, ctx.args?.targetId) : undefined;
  const versLaMonture = monture && sautVers(ctx.battle.combatants, ctx.active, monture, cat);
  const saut = def.run === 'mettrePiedATerre' ? seDeplace(vehiculeDeBord(ctx.battle.combatants, ctx.active, cat)) && sautEnMarche('allure-differente', cat) : versLaMonture ? sautEnMarche(versLaMonture, cat) : place && 'saut' in place && place.saut;
  if (!saut) return acte;
  const { test, chute } = saut;
  const dit = { acte, test: garanti(testSkillLabel(test, cat), def.id, 'Compétence du saut'), difficulte: difficultyText(test.difficulty) };
  if (!chute) return t('offre.grimper', dit);
  const ensuite = monture && (monture.riderId ? 'monture-montee' : isSkittishMount(monture.traits, cat) ? 'monture-nerveuse' : undefined);
  const suite = ensuite && testDeRegle('sauter-en-marche', ensuite, cat);
  return t(!suite ? 'offre.saut' : ensuite === 'monture-montee' ? 'offre.saut.contreLeCavalier' : 'offre.saut.nerveuse', {
    ...dit, distance: t('distance.metres', { m: chute }),
    ...(suite ? { suite: garanti(testSkillLabel(suite, cat), def.id, 'Compétence de la selle'), difficulteDeLaSuite: difficultyText(suite.difficulty) } : {}),
  });
}

/** Ce que l'acte prend dans l'économie du tour, en toutes lettres, dit à l'endroit du geste (spec HUD zone 4 :
 *  « coût de l'Action affiché »). `null` = rien à annoncer. */
export function actionCostLabel(economie: ActionDef['coutAction']): string | null {
  return economie === 'aucun' ? null : t(`acost.${economie}`);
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

/** Ce que l'entrée d'une offre lit pour déclarer son geste : l'entrée, les arguments de sa case, l'état, et le combattant
 *  actif (`undefined` hors du tour d'un combattant : la pause de Round). */
interface OffreAJouer {
  def: ActionDef;
  args: ContexteDOffre;
  etat: Jeu & Partial<CatalogueDeLaPartie>;
  active: Combatant | undefined;
}

/** Le geste du verbe `verbe` sur ses arguments, typés par sa signature : une offre ne déclare qu'un verbe du noyau, à ses
 *  paramètres. Les arguments omis en fin ne s'écrivent pas. */
function geste<V extends keyof ActionsDuNoyau>(verbe: V, ...args: Parameters<ActionsDuNoyau[V]>): GesteDuNoyau {
  return { verbe, args: sansFinAbsente(args) };
}

/** Les arguments sans les `undefined` qui ferment la liste ; un `null` déclaré reste une valeur (`jetRegler(…, null)`). */
function sansFinAbsente(args: readonly unknown[]): unknown[] {
  const ecrits = [...args];
  while (ecrits.length && ecrits[ecrits.length - 1] === undefined) ecrits.pop();
  return ecrits;
}

/** L'id du combattant actif, que l'offre d'un porteur prend pour porteur. */
const idDeLActif = (o: OffreAJouer): IdDeCombattant => garanti(o.active, o.def.id, 'actif de l’offre').id;

/** Le candidat que le CORPS d'un verbe prend pour une position omise, dans le combat de l'actif : l'argument même qu'il
 *  recevrait, lu aux fonctions que lit le corps. */
type DefautDuCorps = (b: Pick<ActionSelectorCtx, 'active' | 'battle' | 'scene' | 'state' | 'catalogue'>) => unknown;

/** Ce que porte une position d'argument d'un verbe de la barre :
 *  - une clé du contexte de la case (`cle`) ;
 *    `defaut` est le candidat que le corps prend quand elle est omise, et `omissible` dit que la signature l'admet
 *    (l'offre ne l'écrit alors pas) ;
 *  - ou la valeur qu'un champ déclaré de l'ENTRÉE lui donne (`entree`), qui désigne l'entrée elle-même. */
type ArgumentDuVerbe =
  | { readonly cle: keyof ContexteDOffre; readonly defaut?: DefautDuCorps; readonly omissible?: true }
  | { readonly entree: (def: ActionDef) => unknown };

/** LA LECTURE D'UN VERBE DE LA BARRE (#3610), une déclaration lue dans les deux sens : l'offre en tire son geste (le
 *  contexte de sa case vers les arguments, `gesteDuVerbeDeLaBarre`), le verbe son contexte (les arguments vers le candidat,
 *  `contexteDesArguments`), défauts du corps compris.
 *  - `args` : ce que porte chaque position ;
 *  - `requis` : les clés sans lesquelles la case attend son paramètre, que la surface choisit (geste `null`). */
interface LectureDuVerbe {
  args?: readonly ArgumentDuVerbe[];
  requis?: readonly (keyof ContexteDOffre)[];
}

/** L'actif, que le corps prend pour sa coque ou son barreur. */
const lActif: DefautDuCorps = ({ active }) => active.id;

/** La lecture de chaque verbe de la barre (`VerbesDeLaBarre`), entrée des offres qui le déclarent par leur `run` : un
 *  verbe de la barre sans lecture, ou absent de `RUNS_D_ACTION`, ne compile pas. Chaque clé d'argument d'une entrée se désigne par les candidats de son
 *  porteur, par un PRÉALABLE qui la lit (`CLES_DES_PREALABLES`) ou par son défaut : sinon le registre lève à la lecture du catalogue
 *  (`verifierLesClesDesignables`). */
const ARGUMENTS_DE_LA_BARRE: { readonly [V in keyof VerbesDeLaBarre]: LectureDuVerbe } = {
  armerLIntention: { args: [{ entree: (def) => def.id }] },
  armerLeMode: { args: [{ entree: (def) => def.mode }] },
  armerLAttaque: { args: [{ cle: 'attackId', defaut: () => 'arme' }] },
  lancerLAttaqueDeZone: { args: [{ cle: 'attackId' }], requis: ['attackId'] },
  prendreLaVisee: {},
  rechargerLArme: { args: [{ cle: 'weaponUid', defaut: (ctx) => rechargeDuTour(objetDuNarratif(ctx.state?.campaignNarratif, catalogueDuSelecteur(ctx)), ctx.active, ctx.battle, ctx.scene, undefined, catalogueDuSelecteur(ctx))?.arme.uid, omissible: true }] },
  mettreFinALEntrave: { args: [{ cle: 'weaponUid' }], requis: ['weaponUid'] },
  approvisionnerLArme: {
    args: [{ cle: 'ammoUid' }, { cle: 'weaponUid', defaut: ({ active }) => armeADistanceParDefaut(active)?.uid, omissible: true }],
    requis: ['ammoUid'],
  },
  basculerLeModeDeTouche: { args: [{ entree: (def) => def.modeDeTouche }] },
  basculerLaPosture: { args: [{ entree: (def) => def.stance }] },
  aspergerDEau: { args: [{ cle: 'targetId', defaut: (ctx) => ciblesAAsperger(ctx, catalogueDuSelecteur(ctx))[0]?.id, omissible: true }] },
  prendreLaDefensive: {},
  prendreLActionDePlus: {},
  acheterUneAction: {},
  rompreLEngagement: {},
  quitterLeCombat: {},
  gagnerLAvantage: { args: [{ cle: 'skillId' }], requis: ['skillId'] },
  seRelever: {},
  seMettreATerre: {},
  faireUnBattement: { args: [{ cle: 'targetId', omissible: true }] },
  tenterDeDistraire: { args: [{ cle: 'targetId', omissible: true }] },
  tenterDeDesarmer: { args: [{ cle: 'targetId', omissible: true }] },
  tenterUnCoup: { args: [{ entree: (def) => def.id }, { cle: 'targetId', omissible: true }] },
  entrerEnFrenesie: {},
  manoeuvrerSurSoi: { args: [{ cle: 'maneuverId' }, { cle: 'trace', omissible: true }], requis: ['maneuverId'] },
  monterEnSelle: { args: [{ cle: 'targetId', defaut: ({ active, battle, scene, state }) => mountablesNear(state, battle, scene, active)[0]?.id, omissible: true }] },
  mettrePiedATerre: {},
  decoller: {},
  sePoser: {},
  plonger: {},
  remonter: {},
  prendreDeLAltitude: {},
  perdreDeLAltitude: {},
  eteindreLaCoque: {},
  desarmerLaPiece: { args: [{ cle: 'posteUid', defaut: (ctx) => pieceADesamorcer(ctx.active, ctx.battle, undefined, catalogueDuSelecteur(ctx))?.poste.item.uid, omissible: true }] },
  calmerLaMonture: { args: [{ entree: etatDeclare }] },
  dirigerLaMonture: { args: [{ cle: 'targetId' }], requis: ['targetId'] },
  prendreLaStation: { args: [{ cle: 'shipId' }, { cle: 'stationId' }], requis: ['shipId', 'stationId'] },
  servirLePoste: { args: [{ cle: 'posteUid', defaut: (ctx) => servablePostes(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx))[0]?.poste.item.uid, omissible: true }] },
  quitterLePoste: {},
  pousserLEngin: {},
  aiderLEquipe: {},
  transmettreLeMomentum: { args: [{ cle: 'targetId' }], requis: ['targetId'] },
  encourager: { args: [{ cle: 'targetId' }, { entree: etatDeclare }], requis: ['targetId'] },
  tenterDIntimider: { args: [{ entree: (def) => def.id }, { cle: 'targetId', omissible: true }] },
  transmettreLaProtection: { args: [{ cle: 'targetId' }], requis: ['targetId'] },
  transmettreLeMomentumAuRang: {},
  // La barre : le barreur la tient, ou la coque elle-même (`manoeuvrerLeNavire` accepte l'un ou l'autre).
  manoeuvrerLeNavire: { args: [{ cle: 'crewId', defaut: lActif }] },
  chanterLaChanson: { args: [{ cle: 'shipId', defaut: lActif }] },
  annulerLeDeplacement: {},
  terminerLeTour: {},
} satisfies Partial<Record<RunDAction, LectureDuVerbe>>;

/** `verbe` est-il un verbe de la barre (`VerbesDeLaBarre`) ? */
export function estVerbeDeLaBarre(verbe: string): verbe is keyof VerbesDeLaBarre {
  return Object.prototype.hasOwnProperty.call(ARGUMENTS_DE_LA_BARRE, verbe);
}

/** Les clés du contexte de case qu'une position porte. */
const clesDe = (a: ArgumentDuVerbe): (keyof ContexteDOffre)[] => ('cle' in a ? [a.cle] : []);

/** L'argument d'une position, tiré du contexte `ctx` (`undefined` quand il n'y est pas). */
function argumentDuContexte(a: ArgumentDuVerbe, def: ActionDef, ctx: ContexteDOffre, i: number): unknown {
  if ('entree' in a) return garanti(a.entree(def), def.id, `argument ${i} déclaré par l’entrée`);
  return ctx[a.cle];
}

/** Les arguments du verbe lu par `lecture` que le contexte `ctx` de l'entrée `def` déclare. */
function argumentsDuContexte(lecture: LectureDuVerbe, def: ActionDef, ctx: ContexteDOffre): unknown[] {
  return sansFinAbsente((lecture.args ?? []).map((a, i) => argumentDuContexte(a, def, ctx, i)));
}

/** Sens CANDIDAT → ARGUMENTS : le geste du verbe de la barre `verbe` qu'une offre déclare, ou `null` quand sa case attend
 *  son paramètre (`requis`). Une position que la signature exige (non `omissible`) prend le défaut du corps. */
function gesteDuVerbeDeLaBarre(verbe: keyof VerbesDeLaBarre, o: OffreAJouer): GesteDuNoyau | null {
  const lecture = ARGUMENTS_DE_LA_BARRE[verbe];
  if ((lecture.requis ?? []).some((cle) => o.args[cle] === undefined)) return null;
  const ctx: Record<string, unknown> = { ...o.args };
  for (const a of lecture.args ?? []) {
    if ('entree' in a || a.omissible || !a.defaut || argumentDuContexte(a, o.def, o.args, 0) !== undefined) continue;
    Object.assign(ctx, versLeContexte(a, a.defaut({ active: garanti(o.active, o.def.id, 'actif de l’offre'), battle: garanti(o.etat.battle, o.def.id, 'combat de l’offre'), scene: o.etat.scene, state: o.etat })));
  }
  return { verbe, args: argumentsDuContexte(lecture, o.def, ctx as ContexteDOffre) };
}

/** Les clés de contexte qu'un argument `v` de la position `a` pose. */
function versLeContexte(a: ArgumentDuVerbe, v: unknown): Record<string, unknown> {
  if (v === undefined || v === null || 'entree' in a) return {};
  return { [a.cle]: v };
}

/** Sens ARGUMENTS → CANDIDAT : le contexte de case que les arguments `args` du verbe lu par `lecture` désignent, dans le
 *  combat `b`. Un argument omis (`undefined`, ou `null` qu'un hôte JSON écrit pour omettre) prend le défaut du corps. */
function contexteDesArguments(lecture: LectureDuVerbe, args: readonly unknown[], b: Pick<ActionSelectorCtx, 'active' | 'battle' | 'scene' | 'state' | 'catalogue'>): ContexteDOffre {
  return Object.assign({}, ...(lecture.args ?? []).map((a, i) => {
    const pose = args[i] ?? undefined;
    return versLeContexte(a, pose === undefined && !('entree' in a) && a.defaut ? a.defaut(b) : pose);
  })) as ContexteDOffre;
}

/** L'entrée `def` est-elle celle que désignent les arguments `args` de son verbe (positions `entree` de sa lecture) ? */
function entreeDesignee(lecture: LectureDuVerbe, def: ActionDef, args: readonly unknown[]): boolean {
  return (lecture.args ?? []).every((a, i) => !('entree' in a) || a.entree(def) === args[i]);
}

/** L'ENTRÉE d'une offre (#3610) : le geste qui la joue (`null` : sa case attend son paramètre), et sa place. `barre` :
 *  l'offre est un geste du tour de l'actif, refusée hors de la barre ouverte (`etatDeLaBarre`) ; hors de la barre, elle se
 *  joue hors du tour de son siège (pause de Round, levée de main, sortie d'interlude), au verdict de ses gates, et le verbe
 *  qu'elle déclare juge avec sa propre route. */
interface EntreeDOffre {
  barre: boolean;
  geste: (o: OffreAJouer) => GesteDuNoyau | null;
}

const duTour = (g: EntreeDOffre['geste']): EntreeDOffre => ({ barre: true, geste: g });
const horsDuTour = (g: EntreeDOffre['geste']): EntreeDOffre => ({ barre: false, geste: g });

/** Le geste que joue le paramètre `valeur` de la case, `null` sans lui. */
const avec = <T>(valeur: T | undefined, jouer: (v: T) => GesteDuNoyau): GesteDuNoyau | null => (valeur === undefined ? null : jouer(valeur));

/** Les entrées des offres qui déclarent un verbe hors de `VerbesDeLaBarre`, par leur `run` : un verbe que d'autres gestes
 *  jouent aussi, son porteur l'actif, ou la sortie d'une phase. */
const ENTREES_HORS_DES_VERBES_DE_LA_BARRE: Readonly<Record<Exclude<RunDAction, keyof VerbesDeLaBarre>, EntreeDOffre>> = {
  utiliserLObjet: duTour((o) => avec(o.args.itemUid, (uid) => geste('utiliserLObjet', uid, o.args.usage))),
  poserLObjet: duTour((o) => avec(o.args.itemUid, (uid) => geste('poserLObjet', uid))),
  ramasserLObjet: duTour((o) => (o.args.entityId && o.args.pickKey ? geste('ramasserLObjet', o.args.entityId, o.args.pickKey) : null)),
  /** L'alvéole d'un sort ARME le mode d'incantation sur CE sort (`armed`, son `mode`) : le re-clic le désarme (`desarmerLeMode`),
   *  comme toute case à mode armé — annulation gratuite, rien n'est engagé avant le clic-cible. */
  incanterLeSort: duTour((o) => avec(o.args.spellId, (sort) => (o.args.itemUid === undefined
    ? geste('incanterLeSort', idDeLActif(o), sort)
    : geste('incanterLeSort', idDeLActif(o), sort, idDeLActif(o), o.args.itemUid)))),
  incanterEnActionGratuite: duTour((o) => avec(o.args.spellId, (sort) => geste('incanterEnActionGratuite', idDeLActif(o), sort))),
  focaliserLeSort: duTour((o) => avec(o.args.spellId, (sort) => geste('focaliserLeSort', idDeLActif(o), sort))),
  quitterLaFocalisation: duTour((o) => geste('quitterLaFocalisation', idDeLActif(o))),
  /** L'affliction est l'État que l'ENTRÉE déclare, ou celui du véhicule `shipId` que combat `crewId` (`candidates`). */
  seRemettre: duTour((o) => avec(o.def.candidates ? o.args.afflictionId : etatDeclare(o.def), (a) => (o.args.shipId && o.args.crewId
    ? geste('seRemettre', o.args.crewId, a, o.args.shipId) : o.def.autrement ? geste('seRemettre', idDeLActif(o), a, null, true) : geste('seRemettre', idDeLActif(o), a)))),
  jouerLeGesteOffert: duTour((o) => avec(o.args.gesteOffertId, (id) => geste('jouerLeGesteOffert', idDeLActif(o), id, o.args.targetId))),
  dissiperLeSort: duTour((o) => (o.args.spellId && o.args.casterId ? geste('dissiperLeSort', idDeLActif(o), o.args.spellId, o.args.casterId) : null)),
  prendreLaPanoplie: duTour((o) => avec(o.args.loadoutId, (id) => geste('prendreLaPanoplie', idDeLActif(o), id))),
  basculerLaVisiere: duTour((o) => avec(o.active && casqueAVisiere(o.active, catalogueDu(o.etat))?.uid, (uid) => geste('basculerLaVisiere', uid))),
  reveillerLaRune: duTour((o) => (o.args.itemUid && o.args.qualityId ? geste('reveillerLaRune', idDeLActif(o), o.args.itemUid, o.args.qualityId) : null)),
  immuniserALaPsychologie: duTour((o) => geste('depenserLaDetermination', idDeLActif(o), 'immuniserALaPsychologie')),
  ignorerLesCritiques: duTour((o) => geste('depenserLaDetermination', idDeLActif(o), 'ignorerLesCritiques')),
  ignorerLIvresse: duTour((o) => geste('depenserLaDetermination', idDeLActif(o), 'ignorerLIvresse')),
  retirerUnEtat: duTour((o) => avec(o.args.conditionId, (etat) => geste('depenserLaDetermination', idDeLActif(o), 'retirerUnEtat', etat))),
  /** PORTE UNIQUE de la pause d'initiative (LDB 17 l.25) : la validation de la pause, qui marque le siège PRÊT — c'est le
   *  quorum (sièges requis) qui lance, jamais un client ; en solo, le quorum est ce siège. */
  lancerLeRound: horsDuTour(() => geste('fenetreValider', 'debutDuRound')),
  /** Demande de pause au prochain Round — INTERRUPTEUR, lu dans l'état de l'émetteur : son siège l'a déjà posée, elle se
   *  retire (annulation gratuite), sinon elle se pose. */
  leverLaMain: horsDuTour(({ etat }) => geste('leverLaMain', !(etat.battle?.handRaisedBy ?? []).includes(decidingSeat(etat)))),
  // ── SORTIES D'INTERLUDE (`surface: 'interlude'`) : une entrée NOMMÉE par interlude, chacune la sortie de sa fenêtre.
  fermerLeBalayage: horsDuTour(() => geste('fenetreFermer', 'frappeMortelle')),
  renoncerALaSecondeFrappe: horsDuTour(() => geste('fenetreFermer', 'secondeFrappe')),
  renoncerALaCarte: horsDuTour(({ etat }) => geste('jetRegler', 'cascade', 'carte', null, etapeDIncantationCourante(etat)?.id)),
  /** Sortie du placeur de zone, ROUTÉE PAR LA SOURCE que mesure `placingZoneOf` — symétrique de `commitPlacedZone` (même
   *  aiguilleur pour poser et pour renoncer) : un sort revient à sa modale, un pilonnage referme son placeur. */
  renoncerALaZone: horsDuTour(({ etat }) => {
    const pz = placingZoneOf(etat, catalogueDu(etat));
    if (!pz) return null;
    switch (pz.source) {
      case 'incantation': return geste('jetRegler', 'cascade', 'carte', null, etapeDIncantationCourante(etat)?.id);
      case 'siege': return geste('fenetreFermer', 'viseeDeSiege');
      case 'deplacement': return geste('fenetreFermer', 'zoneADeplacer');
      default: return pz.source satisfies never;
    }
  }),
  /** Le sort jeté dont la zone est en pose se résout sans cible ; le pilonnage n'en a pas. LDB 47 l.28 */
  renoncerAuSortJete: horsDuTour(({ etat }) => (placingZoneOf(etat, catalogueDu(etat))?.source === 'incantation' ? geste('jetAnnuler', 'cascade') : null)),
  /** L'adversaire désigné sur la carte, validé dans la fenêtre de son étape. */
  validerLaDesignation: horsDuTour(() => geste('jetValider', 'cascade')),
  desarmerLaBatterie: horsDuTour(() => geste('desarmerLeMode')),
  /** Téléportation (`crochetDeTeleportation` : `reachable` = `flyReachable` depuis la case du téléporté, qui contient donc
   *  SA case au coût 0) : la sortie de l'interlude est un ARRIVAGE sur place — le même clic que le clic-sol. */
  resterSurPlace: horsDuTour(({ etat }) => {
    const depart = teleporteDe(etat)?.pos;
    return depart ? geste('cliquerLaCase', { ...depart }) : null;
  }),
};

/** Les entrées des offres, par `run` : celle de chaque verbe de la barre, et les autres. */
const ENTREES_PAR_RUN: Readonly<Record<RunDAction, EntreeDOffre>> = {
  ...ENTREES_HORS_DES_VERBES_DE_LA_BARRE,
  ...tableTotale(Object.keys(ARGUMENTS_DE_LA_BARRE) as (keyof VerbesDeLaBarre)[], (verbe) => duTour((o) => gesteDuVerbeDeLaBarre(verbe, o))),
};

/** L'entrée du registre d'id `id`, ou `undefined`. */
export function offreDeId(id: unknown, cat: Catalogue = catalogueDuProcessus()): ActionDef | undefined {
  return typeof id === 'string' ? entreeDe('actions', id, cat) : undefined;
}

/**
 * LE GESTE D'UNE OFFRE (#3610), comme toute projection du noyau (`batailleEnVue`) : le verbe qui joue l'offre `def` sur
 * les arguments `args` de sa case dans l'état `etat`, celui que déclare son entrée ; l'offre armée (`offreArmee`) se
 * désarme (`desarmerLeMode`, le re-clic de sa case). `null` : sa case attend son paramètre, ou l'action ne se joue pas
 * (`blocked`).
 */
export function gesteDeLOffre(etat: Jeu & Partial<CatalogueDeLaPartie>, def: ActionDef, args: ContexteDOffre = {}): GesteDuNoyau | null {
  return gesteSurLActif(etat, etat.battle ? activeCombatant(etat.battle) : undefined, def, args);
}

/** Le geste de l'offre `def` (`gesteDeLOffre`), son porteur l'actif `active` de l'état `etat`. */
function gesteSurLActif(etat: Jeu & Partial<CatalogueDeLaPartie>, active: Combatant | undefined, def: ActionDef, args: ContexteDOffre): GesteDuNoyau | null {
  if (offreArmee(etat, def, args)) return geste('desarmerLeMode');
  const run = offreDeId(def.id, catalogueDu(etat))?.run;
  return run ? ENTREES_PAR_RUN[run].geste({ def, args, etat, active }) : null;
}

/**
 * LE VERDICT D'UNE OFFRE HORS DE LA BARRE (#3371) : la raison qui refuse l'offre `actionId` dans l'état `s`, ou `null`.
 * Une telle offre se joue hors du tour de son siège (pause de Round, levée de main, sortie d'interlude) : son verdict est
 * celui de ses gates, sur le combat en cours ; le verbe qu'elle déclare juge ensuite, avec sa route. Une offre de la barre
 * se juge par le geste qui la joue (`refusDuGeste`).
 */
export function refusDeLOffreHorsDuTour(s: Jeu & Partial<CatalogueDeLaPartie>, actionId: string): RaisonDuRefus | null {
  const b = s.battle && !s.battle.over ? s.battle : undefined;
  const active = b && (activeCombatant(b) ?? b.combatants[0]);
  if (!b || !active) return { motif: 'personneNAgit' };
  const gate = actionGate(actionId, { active, battle: b, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s, catalogue: s.catalogue, campaignNarratif: s.campaignNarratif });
  return gate.ok ? null : garanti(gate.reason, actionId, 'raison du refus de l’offre');
}

/** Le candidat `candidat` (les arguments que son porteur déclare) est-il celui que désigne le contexte `poses` ? Chacun de
 *  ses arguments y est repris. Règle UNIQUE de la désignation : le verdict d'un geste (`refusDuGeste`) et la case qui se
 *  reconnaît parmi les offres (`offreDesignee`). */
function designe(candidat: ContexteDOffre, poses: ContexteDOffre): boolean {
  const voulus = poses as Record<string, unknown>;
  return Object.entries(candidat).every(([k, v]) => voulus[k] === v);
}

/** Les clés de case que lit chaque PRÉALABLE DE VERBE : un argument qu'il lit est jugé par lui. */
const CLES_DES_PREALABLES: Readonly<Record<string, readonly (keyof ContexteDOffre)[]>> = {
  'arme-a-recharger': ['weaponUid'],
  'piece-a-desamorcer': ['posteUid'],
  'place-a-bord': ['posteUid', 'shipId', 'stationId'],
  'arme-qui-entrave': ['weaponUid'],
  'battement-cible-eligible': ['targetId'],
  'distraire-cible-eligible': ['targetId'],
  'adversaire-a-desarmer': ['targetId'],
  'adversaire-au-contact': ['targetId'],
  'adversaire-a-intimider': ['targetId'],
  'animal-a-dresser': ['targetId'],
  'animal-a-influencer': ['targetId'],
  'adversaire-a-charmer': ['targetId'],
};

/** Les clés de case que l'entrée `def` désigne par un candidat (celles que son porteur DÉCLARE) ou par un préalable qui
 *  les lit. */
function clesJugees(def: ActionDef): { porteur: ReadonlySet<keyof ContexteDOffre>; prealables: ReadonlySet<keyof ContexteDOffre> } {
  return {
    porteur: new Set(def.candidates ? ACTION_PORTEURS[def.candidates]?.cles ?? [] : []),
    prealables: new Set([def.gate].flat().flatMap((g) => CLES_DES_PREALABLES[g] ?? [])),
  };
}

/** Le verrou du registre, joué à la première lecture de chaque catalogue : chaque clé d'argument de chaque
 *  entrée d'un verbe de la barre se désigne (porteur, préalable ou défaut du corps). Une entrée qui prendrait un argument
 *  sans pouvoir dire ses candidats lève ici, en la nommant. */
const verifierLesClesDesignables = memoParIdentite((cat: Catalogue) => collectionDuCatalogue('actions', cat).flatMap((def) => {
  if (!def.run || !estVerbeDeLaBarre(def.run)) return [];
  const { porteur, prealables } = clesJugees(def);
  for (const a of ARGUMENTS_DE_LA_BARRE[def.run].args ?? []) {
    if ('entree' in a || a.defaut) continue;
    const orpheline = clesDe(a).find((k) => !porteur.has(k) && !prealables.has(k));
    if (orpheline) throw new Error(`entrée ${def.id} : l’argument ${orpheline} de ${def.run} ne désigne aucun candidat (porteur, préalable ou défaut du corps)`);
  }
  return [def.id];
}));

/** La raison qui refuse la DÉSIGNATION du contexte `args` (défauts du corps posés) par l'entrée `def`, ou `null`.
 *  - Une clé requise absente : aucun candidat.
 *  - Une entrée à sélecteur : un candidat existe ; avec un porteur, l'un d'eux est désigné (`designe`), comme l'offre les
 *    énumère (`offresDeLActif`).
 *  - Toute autre clé posée est lue par un préalable de l'entrée, ou vaut le défaut du corps : son seul candidat. */
function refusDeDesignation(def: ActionDef, lecture: LectureDuVerbe, ctx: ActionSelectorCtx, args: ContexteDOffre): RaisonDuRefus | null {
  const cat = catalogueDuSelecteur(ctx);
  verifierLesClesDesignables(cat);
  if ((lecture.requis ?? []).some((cle) => args[cle] === undefined)) return { motif: 'sansCandidat' };
  const selecteur = def.candidates ? ACTION_CANDIDATES[def.candidates] : undefined;
  const porteur = def.candidates ? ACTION_PORTEURS[def.candidates] : undefined;
  const candidats = selecteur ? selecteur(ctx) : [];
  const porteurs = porteur ? candidats.flatMap((c) => { const p = porteur(c, cat); return p ? [p] : []; }) : [];
  if (selecteur && !(porteur ? porteurs : candidats).length) return { motif: 'sansCandidat' };
  if (porteur && !porteurs.some((p) => designe(p.args, args))) return { motif: 'sansCandidatDuContexte' };
  const { porteur: parLesCandidats, prealables } = clesJugees(def);
  const defauts = contexteDesArguments({ args: (lecture.args ?? []).filter((a) => !('entree' in a) && a.defaut) }, [], ctx);
  const poses = args as Record<string, unknown>;
  const horsCandidat = (Object.keys(poses) as (keyof ContexteDOffre)[]).some((k) => !parLesCandidats.has(k) && !prealables.has(k)
    && poses[k] !== (defauts as Record<string, unknown>)[k]);
  return horsCandidat ? { motif: 'sansCandidatDuContexte' } : null;
}

/**
 * LE REFUS D'UN GESTE DE LA BARRE (#3610), une fonction pure du geste, comme `refusDeSceneDeBataille` : l'entrée qui
 * admet le geste `g` dans l'état `s`, ou la raison qui le refuse. Le verbe l'applique (`creerVerbesDeLaBarre`), l'émetteur
 * invité aussi (`localIntent.ts`), et l'offre en est la projection sur ses candidats (`Offre.gate`).
 *  1. la barre est ouverte (`etatDeLaBarre`) ;
 *  2. les entrées de son verbe (`run`), celles que ses arguments désignent (`entree`), PERTINENTES pour l'actif ;
 *  3. ses arguments repris en contexte de case par la lecture du verbe (`contexteDesArguments`) : un argument omis prend
 *     le défaut du corps ;
 *  4. chaque clé posée désigne un candidat de l'entrée (`refusDeDesignation`) : parmi ceux de son porteur, par un
 *     préalable qui la lit, ou en valant le défaut du corps, son seul candidat ;
 *  5. les gates de l'entrée sur ce contexte (`actionGate`), les PRÉALABLES DE VERBE compris.
 * La première entrée qui passe admet le geste ; sinon la raison est celle de la première entrée pertinente que ses gates
 * refusent, à défaut celle de sa désignation.
 */
export function refusDuGeste(s: Jeu & Partial<CatalogueDeLaPartie>, g: GesteDuNoyau): { def: ActionDef; args: ContexteDOffre } | { refus: RaisonDuRefus } {
  const barre = etatDeLaBarre(s);
  if (barre.forme !== 'ouverte') return { refus: barre.raison };
  if (!estVerbeDeLaBarre(g.verbe)) return { refus: { motif: 'sansEntree' } };
  const lecture: LectureDuVerbe = ARGUMENTS_DE_LA_BARRE[g.verbe];
  const base: ActionSelectorCtx = { active: barre.active, battle: barre.battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s, catalogue: s.catalogue, campaignNarratif: s.campaignNarratif };
  const defs = collectionDuCatalogue('actions', catalogueDu(s)).filter((def) => def.run === g.verbe && entreeDesignee(lecture, def, g.args));
  if (!defs.length) return { refus: { motif: 'sansEntree' } };
  const pertinentes = defs.filter((def) => pertinente(def, base));
  if (!pertinentes.length) return { refus: garanti(actionGate(defs[0].id, base).reason, defs[0].id, 'raison de la pertinence') };
  const args = contexteDesArguments(lecture, g.args, base);
  let refusDeRegle: RaisonDuRefus | undefined;
  let refusDeCandidat: RaisonDuRefus | undefined;
  for (const def of pertinentes) {
    const gate = actionGate(def.id, { ...base, args });
    const designation = refusDeDesignation(def, lecture, base, args);
    if (gate.ok && !designation) return { def, args };
    if (!gate.ok) refusDeRegle ??= garanti(gate.reason, def.id, 'raison du refus du geste');
    refusDeCandidat ??= designation ?? undefined;
  }
  return { refus: garanti(refusDeRegle ?? refusDeCandidat, g.verbe, 'raison du refus du geste') };
}

/** Arme l'intention que l'offre `def` déclare (`ActionDef.intent`) : l'armement est l'état LOCAL de l'émetteur
 *  (`localIntent`), jamais posé chez l'hôte au nom d'un siège. Le verbe de la barre l'arme où il se joue ; l'invité qui
 *  envoie un verbe de la barre l'arme avant l'envoi (`preparerLIntentLocal`, `localIntent.ts`). */
export function armerLOffre(get: Get<JeuDuNoyau>, def: ActionDef): void {
  if (def.intent && !unSiegeAgit()) get().poserLIntention(def.id);
}

/** Les corps des verbes de la barre, ceux du combat (`gestesDuCombat`) : armer l'intention d'une offre est tout son
 *  geste, que son verdict joue (`armerLOffre`) ; le mode du combat se désarme par `null`. */
type CorpsDeLaBarre = Omit<VerbesDeLaBarre, 'armerLIntention' | 'armerLeMode'> & { armerLeMode: (mode: BattleActionMode | null) => void };

/** Les verbes de la barre (#3610), chacun jugé par le refus de son geste (`refusDuGeste`) : refusé, et dit, hors de
 *  l'entrée qui l'admet, l'intention qu'elle arme armée, puis son corps joué ; et `desarmerLeMode`, la sortie gratuite de ce
 *  qu'une offre arme. */
export function creerVerbesDeLaBarre(get: Get<JeuDuNoyau>, set: Set, corps: CorpsDeLaBarre): VerbesDeLaBarre & Pick<ActionsDuNoyau, 'desarmerLeMode'> {
  const corpsDe = (verbe: keyof VerbesDeLaBarre): ((...args: unknown[]) => void) | undefined =>
    (verbe === 'armerLIntention' ? undefined : corps[verbe] as (...args: unknown[]) => void);
  const verbes = tableTotale(Object.keys(ARGUMENTS_DE_LA_BARRE) as (keyof VerbesDeLaBarre)[], (verbe) => (...args: unknown[]) => {
    const verdict = refusDuGeste(get(), { verbe, args });
    if ('refus' in verdict) return void refuserGesteDuSiege(get, set, verdict.refus);
    const actif = activeCombatant(get().battle!)!;
    const gratuit = coutDeLAction(verdict.def, actif) === 'gratuit';
    armerLOffre(get, verdict.def);
    // Le corps reçoit le candidat que le verdict a désigné, défauts du corps compris.
    corpsDe(verbe)?.(...argumentsDuContexte(ARGUMENTS_DE_LA_BARRE[verbe], verdict.def, verdict.args));
    // Un geste qui n'a fait qu'ouvrir sa fenêtre s'annule encore : sa clôture gâche la visée. CRB 036 l.175
    if (gratuit && !surfaceTientLaMain(get())) gacherLaVisee(get().battle, inBattleId(get().battle, actif.id), 'autre', get().catalogue);
  }) as unknown as VerbesDeLaBarre;
  return {
    ...verbes,
    desarmerLeMode: () => {
      if (!unSiegeAgit()) get().poserLIntention(null);
      corps.armerLeMode(null);
    },
  } satisfies FabriqueDuNoyau;
}

/** UNE offre : de quoi la peindre (libellé, icône, coût), la refuser avec sa raison (`gate`), et le geste qui la joue
 *  (`geste`). */
export interface Offre {
  actionId: string;
  /** L'entrée elle-même — la surface y lit ce dont elle a besoin (`hote`, `armed`…) sans re-chercher. */
  def: ActionDef;
  /** Libellé de l'ACTION (« Monter », « Ramasser ») — ce que le joueur lit. */
  label: string;
  /** QUI porte l'offre quand l'entrée s'offre par candidat (`ACTION_PORTEURS`) : une entité du champ, l'objet
   *  paramètre d'une alvéole. Absent pour une entrée offerte une fois. */
  porteurId?: string;
  /** Nom du CANDIDAT quand un même porteur en offre plusieurs (une pièce parmi deux, un objet d'un tas). */
  candidat?: string;
  icon: IconId;
  /** Ce qu'elle prend à l'actif dans l'économie du tour (`coutDeLAction`). */
  economie: ActionDef['coutAction'];
  /** Coût dans l'économie du tour, en toutes lettres — `null` quand l'acte n'en prend aucun. */
  cost: string | null;
  args: ContexteDOffre;
  /** Le verdict de l'entrée sur les arguments de son candidat (`actionGate`) : la projection du refus de son geste
   *  (`refusDuGeste`), dont l'offre, candidat énuméré, passe la désignation. */
  gate: ActionGate;
  /** Le verbe qui la joue et ses arguments (`gesteDeLOffre`) ; `null` : sa case attend son paramètre, que la surface
   *  choisit. */
  geste: GesteDuNoyau | null;
}

/** Les offres d'une SURFACE, groupées par PORTEUR (l'identité déclarée du candidat). */
export interface OffresParPorteur {
  porteurId: string;
  offres: Offre[];
}

/** L'entrée est-elle PERTINENTE pour ce porteur ? Aucun de ses gates de `GATES_DE_PERTINENCE` ne refuse. */
function pertinente(def: ActionDef, ctx: ActionCtx): boolean {
  return [def.gate].flat().every((g) => !GATES_DE_PERTINENCE.has(g) || ACTION_GATES[g]({ ...ctx, def }).ok);
}

/**
 * TOUTES LES OFFRES DE L'ACTIF (#2898, #2911) — l'énumération UNIQUE du registre, que lisent la console, les
 * pastilles du champ et l'hôte texte. Ordre : celui du registre ; l'ordre d'affichage, le regroupement par site et
 * l'habillage appartiennent à la surface.
 *  • Une entrée qu'un gate de PERTINENCE refuse n'est pas offerte : elle n'a pas lieu d'être pour ce porteur.
 *  • Une entrée dont le sélecteur a un porteur déclaré (`ACTION_PORTEURS`) s'offre PAR CANDIDAT, son verdict
 *    évalué sur les arguments mêmes du geste (« au plafond de CETTE méthode »).
 *  • Une entrée dont le sélecteur ne rend aucun candidat n'offre rien.
 *  • Toute autre entrée est UNE offre, sans argument, au verdict d'`actionGate`.
 * Une offre fermée reste une offre (`gate.ok === false`), et sa surface la montre avec sa raison (loi du refus
 * visible, arbitrage 2026-08-19). Des entrées d'interlude, seules comptent les sorties du ciblage courant
 * (`currentInterludeActions`).
 */
export function offresDeLActif(ctx: ActionSelectorCtx): Offre[] {
  // Le combat de l'offre est celui du contexte, que l'état lu par son geste reprend.
  const cat = catalogueDuSelecteur(ctx);
  const etat = { ...ctx.state, battle: ctx.battle, catalogue: cat };
  const contexte = { ...ctx, catalogue: cat, campaignNarratif: ctx.state.campaignNarratif };
  verifierLesClesDesignables(cat);
  const interludes = currentInterludeActions(() => etat);
  const offre = (def: ActionDef, args: ContexteDOffre, p?: ActionPorteur, economie = coutDeLAction(def, ctx.active)): Offre => {
    const cost = actionCostLabel(economie), auSaut = (acte: string) => ditAvecSonSaut(acte, { ...contexte, args }, def);
    return {
      actionId: def.id, def, label: def.label, ...(p ? { porteurId: p.porteurId, candidat: p.label && auSaut(p.label) } : {}),
      icon: def.icon, economie, cost: cost !== null && !p?.label ? auSaut(cost) : cost, args, gate: actionGate(def.id, { ...contexte, args }), geste: gesteSurLActif(etat, ctx.active, def, args),
    };
  };
  return collectionDuCatalogue('actions', cat).flatMap((def): Offre[] => {
    if (def.surface === 'interlude' && !interludes.includes(def)) return [];
    if (!pertinente(def, contexte)) return [];
    const selecteur = def.candidates ? ACTION_CANDIDATES[def.candidates] : undefined;
    if (!selecteur) return [offre(def, {})];
    const candidats = selecteur(contexte);
    const porteur = ACTION_PORTEURS[def.candidates!];
    if (!porteur) return candidats.length ? [offre(def, {})] : [];
    return candidats.flatMap((c) => {
      const p = porteur(c, cat);
      return p ? [offre(def, p.args, p)] : [];
    });
  });
}

/** Les offres d'une SURFACE qui offre par candidat (pastilles du champ, gestes secondaires d'une alvéole),
 *  groupées par PORTEUR. Une offre sans porteur n'y désigne personne (garde `action-atteignabilite`). */
export function offresParPorteur(offres: readonly Offre[], surface: ActionDef['surface']): OffresParPorteur[] {
  const groupes = new Map<string, OffresParPorteur>();
  for (const o of offres) {
    if (o.def.surface !== surface || !o.porteurId) continue;
    const g = groupes.get(o.porteurId) ?? { porteurId: o.porteurId, offres: [] };
    g.offres.push(o);
    groupes.set(o.porteurId, g);
  }
  return [...groupes.values()];
}

/** L'état de la BARRE de l'actif (#2898) — verdict UNIQUE, lu par la console et par l'hôte texte :
 *  • `spectatrice` — personne n'agit (pause de Round, combat clos), ou l'actif n'est pas piloté par ce siège
 *    (`controlsCombatant` : ennemi, Auto-combat, autre siège coop) ;
 *  • `tenue` — une surface partagée tient la main (`surfaceTientLaMain` : modale, fenêtre hors-modale qui se
 *    déclare `tientLaMain`, surface hors `pending*`) ;
 *  • `ouverte` — l'actif joue ses offres (`offresDeLActif`). */
export type EtatDeLaBarre =
  | { forme: 'ouverte'; active: Combatant; battle: BattleState }
  | { forme: 'spectatrice' | 'tenue'; raison: RaisonDuRefus };

export function etatDeLaBarre(s: Jeu): EtatDeLaBarre {
  const battle = s.battle;
  const active = battle && !battle.over ? activeCombatant(battle) : undefined;
  if (!battle || !active) return { forme: 'spectatrice', raison: { motif: 'personneNAgit' } };
  if (!controlsCombatant(s, active)) return { forme: 'spectatrice', raison: { motif: 'nonPilote', qui: garanti(nomEnVue(s, active.id), active.id, 'nom de l’actif') } };
  if (surfaceTientLaMain(s)) return { forme: 'tenue', raison: { motif: 'mainTenue' } };
  return { forme: 'ouverte', active, battle };
}

/** Les actions d'INTERLUDE du ciblage COURANT : les entrées `surface: 'interlude'` dont le `mode` est celui
 *  que rend l'aiguilleur (`currentTargetingMode`). Ce sont les SORTIES d'un ciblage par la carte ; la touche
 *  d'annulation ne prend que celles qui portent `exitSafe`. Aucune : mode ordinaire (attaque, cast, soin…). */
export function currentInterludeActions(get: () => Jeu & Partial<CatalogueDeLaPartie>): ActionDef[] {
  const modeId = currentTargetingMode(get).id;
  return collectionDuCatalogue('actions', catalogueDu(get())).filter((a) => a.surface === 'interlude' && a.mode === modeId);
}
