/** Les verbes de la barre : ce qu’un geste désigne, ses refus et ses offres. */
import { placeVisee } from './placeVisee';
import { catalogueDu } from '../engine/catalogueDu';
import type { IconId } from '../data/schemas/icons';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import type { ActionsDuNoyau, GesteDuNoyau, VerbesDeLaBarre } from './actionsDuNoyau';
import type { IdDeCombattant } from './designations';
import { refuserGesteDuSiege } from './refusVisible';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { teleporteDe } from './targetingModes';
import { seDeplace } from '../engine/coque';
import { casqueAVisiere } from '../engine/items/mecanisme';
import { decidingSeat, unSiegeAgit } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { gacherLaVisee } from './visee';
import { activeCombatant } from './combat/arme';
import { placingZoneOf } from './combat/poseDuSort';
import { sautEnMarche } from './stationABord';
import { mountablesNear, sautVers } from './mount';
import { testDeRegle } from '../engine/reglesChiffrees';
import { isSkittishMount } from '../engine/traits/dispatch';
import { inBattleId } from './monde/combatants';
import { coutDeLAction } from './refusDuTour';
import { servablePostes, pieceADesamorcer, rechargeDuTour, vehiculeDeBord } from './monde/shipPostes';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { difficultyText } from './difficultyText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { BattleActionMode, RunDAction } from '../data/schemas/defs/combat/actions';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { t } from '../i18n';
import { etapeDIncantationCourante } from './etapeDIncantation';
import {
  ACTION_GATES,
  type ActionCtx,
  type ActionDef,
  type ActionGate,
  armeADistanceParDefaut,
  type ContexteDOffre,
  etatDeclare,
  GATES_DE_PERTINENCE,
} from './gestesOfferts';
import {
  ACTION_CANDIDATES,
  actionCostLabel,
  actionGate,
  type ActionSelectorCtx,
  catalogueDuSelecteur,
  ciblesAAsperger,
  currentInterludeActions,
  etatDeLaBarre,
  offreArmee,
} from './actionRegistry';
import { ACTION_PORTEURS, type ActionPorteur } from './porteursDAction';
import { cleDeLaMeilleureDefense } from './combat/choixDeDefense';
import type { GestesDe } from './classesDesActions';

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
  achever: { args: [{ cle: 'targetId' }], requis: ['targetId'] },
  prendreLaDefensive: { args: [{ cle: 'competenceDeDefense', defaut: (ctx) => cleDeLaMeilleureDefense(ctx.active, catalogueDuSelecteur(ctx)), omissible: true }] },
  prendreLActionDePlus: {},
  acheterUneAction: {},
  rompreLEngagement: {},
  quitterLeCombat: {},
  gagnerLAvantage: { args: [{ cle: 'skillId' }], requis: ['skillId'] },
  seRelever: {},
  secourirUnNoye: { args: [{ cle: 'targetId' }], requis: ['targetId'] },
  seMettreATerre: {},
  basculerLeVol: {},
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
 * @internal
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
  'adversaire-aux-ordres': ['targetId'],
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
  const candidats = selecteur ? selecteur({ ...ctx, def }) : [];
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

/** Les actions que `creerVerbesDeLaBarre` joue. */
export interface SortieDeLaBarre {
  /** Désarme le mode du combat (`battle.action`) et l'intention armée de l'émetteur : Échap, le re-clic d'une case armée,
   *  la sortie de la bordée. L'annulation est gratuite, rien n'étant engagé avant le clic-cible. */
  desarmerLeMode: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  armerLIntention: { classe: 'local' },
  desarmerLeMode: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<SortieDeLaBarre & Pick<VerbesDeLaBarre, 'armerLIntention'>>;

/** Les verbes de la barre (#3610), chacun jugé par le refus de son geste (`refusDuGeste`) : refusé, et dit, hors de
 *  l'entrée qui l'admet, l'intention qu'elle arme armée, puis son corps joué ; et `desarmerLeMode`, la sortie gratuite de ce
 *  qu'une offre arme. */
export function creerVerbesDeLaBarre(get: Get<JeuDuNoyau>, set: Set, corps: CorpsDeLaBarre): VerbesDeLaBarre & SortieDeLaBarre {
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
      icon: p?.icon ?? def.icon, economie, cost: cost !== null && !p?.label ? auSaut(cost) : cost, args, gate: actionGate(def.id, { ...contexte, args }), geste: gesteSurLActif(etat, ctx.active, def, args),
    };
  };
  return collectionDuCatalogue('actions', cat).flatMap((def): Offre[] => {
    if (def.surface === 'interlude' && !interludes.includes(def)) return [];
    if (!pertinente(def, contexte)) return [];
    const selecteur = def.candidates ? ACTION_CANDIDATES[def.candidates] : undefined;
    if (!selecteur) return [offre(def, {})];
    const candidats = selecteur({ ...contexte, def });
    const porteur = ACTION_PORTEURS[def.candidates!];
    if (!porteur) return candidats.length ? [offre(def, {})] : [];
    return candidats.flatMap((c) => {
      const p = porteur(c, cat);
      return p ? [offre(def, p.args, p)] : [];
    });
  });
}

