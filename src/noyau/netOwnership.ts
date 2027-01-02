/**
 * Possession réseau (Jalon 7) — l'HÔTE valide les INTENTS reçus : un invité ne pilote que SES
 * combattants. Le « qui est concerné » vient du REGISTRE des modales (`modalArbiter.MODAL_DEFS`,
 * source unique partagée avec le gating d'affichage UI) — ajouter une modale n'exige RIEN ici.
 */
import type { Compagnie, Jeu } from './etat';
import type { Get } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import { isOutOfAction } from '../engine/poseDesEtats';
import { effetAgissant } from '../engine/suspension';
import { catalogueDu } from '../engine/catalogueDu';
import {
  fenetreDuRegistre,
  modalOwnerOf,
  horsModalByPending,
  type GesteDeFenetreDeclare,
  type HorsModalDef,
  type QuiValideLaFenetre,
  estATousLesSieges,
} from './modalArbiter';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { porteurDeLObjet, utilisateurDeLObjet } from './monde/carrier';
import { payeurDeLEtape, payeurDuFlux, payeurHumain } from './relanceImposee';
import {
  nomDuSiege,
  seatOwns,
  jetSurfaced,
  siegeDeLaCompagnie,
  siegeDuHeros,
  tenuParUnHumain,
  worldSeat,
  conduitParLeSiegeDuMonde,
  batailleEntreJoueurs,
  joueursDeLaRencontre,
  siegeDe,
  siegeDuCombattant,
  idArg,
} from './sieges';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { premiereCompagnieTenante } from './compagnies';
import { targetingHolder } from './targetingHolder';
import { CADENCE_DEFAULT, cadence, type Cadence } from '../engine/cadence';
import { desFixes } from '../engine/fixedDie';
import {
  FLOW_VERBS,
  NOM_DU_VERBE_DE_JET,
  VERBES_DE_JET,
  estVerbeDeFenetre,
  fluxAccepte,
  rangeeFacultative,
  type FlowVerbs,
  type RollVerb,
} from './flowVerbs';
import type { DeclarationDeGeste, LectureDesSujets, RegleDeSiege, SiegeDuGeste, SujetsDuGeste } from './classesDesActions';
import { tablesPosees } from './tablesPosees';
import { declarationDuReglage, estFluxRegle } from './reglagesDuJet';
import { declarationDuChoix } from './choixDesFenetres';
import { estAuMonde, WORLD_STEP_OWNER } from './pendings/cascade';
import type { CascadeStep } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';
import type { DefenseEnCours } from './pendings/defense';
import { etapeDIncantationCourante, incantationCourante } from './etapeDIncantation';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Fenêtres HORS-modale indexées par leur `pending*` (#1016) — la possession du CLIC DE CARTE s'y
 *  prend quand `targetingHolder` désigne l'une d'elles. */
const HORS_MODAL_BY_PENDING: Readonly<Record<string, HorsModalDef>> = horsModalByPending();

/**
 * SIÈGES REQUIS par un READY-CHECK (source UNIQUE : pause de Round, écran de Victoire, nuit de repos) :
 *  - dans une bataille entre joueurs (`joueursDeLaRencontre`, MyEdO/game#6358), chacun de ceux qui y tiennent un combattant
 *    ENCORE EN JEU (ni mort, ni hors rencontre), tous s'il n'en reste aucun ;
 *  - ailleurs, celui qui la mène, sinon le siège hôte (0), et tout siège NOMMÉ (présent dans `net.seatNames`) qui tient au moins un héros du groupe encore en jeu.
 * Un siège nommé sans héros vivant n'a rien à valider : l'attendre bloquerait la table, l'afficher en
 * « en attente » mentirait. Le verdict est le même chez l'hôte et chez chaque joueur (`partieVueDuSiege`).
 */
export function siegesRequis(s: Jeu): number[] {
  const joueurs = s.battle ? joueursDeLaRencontre(s) : [];
  if (joueurs.length > 1) {
    const enJeu = new Set(s.battle!.combatants.filter((c) => !c.dead && !c.outOfRencontre).map((c) => siegeDe(s, c.id)));
    const debout = joueurs.filter((siege) => enJeu.has(siege));
    return debout.length ? debout : joueurs;
  }
  const requis = new Set<number>(joueurs.length ? joueurs : [0]);
  for (const h of s.party) {
    const acteur = actorIn(s, h.id) ?? h;
    if (acteur.dead || acteur.outOfRencontre) continue;
    const owner = siegeDuHeros(s.net, h);
    if (s.net.seatNames[owner] != null) requis.add(owner);
  }
  return [...requis].sort((a, b) => a - b);
}

/** Tous les sièges requis ont-ils validé ? (même quorum, une seule lecture) */
export function quorumAtteint(s: Jeu, readyBySeat: Record<number, boolean> = {}): boolean {
  return siegesRequis(s).every((seat) => readyBySeat[seat]);
}

/**
 * SIÈGE AGISSANT (#1017) — quel siège joue le geste EN COURS. Normalement `net.mySeat` (le joueur
 * devant l'écran) ; mais l'HÔTE exécute aussi les gestes des AUTRES sièges quand il applique un
 * intent reçu (`appliquerLIntentionDUnSiege`), et il les exécute DANS SON PROPRE store. Sans ce contexte,
 * toute garde d'action bâtie sur « le siège local possède-t-il ce combattant ? » (les ~30
 * `controlsCombatant` de `combat/gestes/`, dont `faireUnBattement`/`rompreLEngagement`) répondait NON
 * chez l'hôte pour le héros d'un invité : l'intent était accepté par `intentAllowedFor` puis
 * l'action refusait EN SILENCE, sans journal ni erreur (mesuré : le jet du Battement jamais ouvert).
 * Le contexte est posé UNIQUEMENT autour de l'appel synchrone de l'action, jamais pendant un rendu.
 */
interface RetourDuSiege {
  get: Get;
  refuser: (raison: RaisonDuRefus) => void;
  /** Le PILOTE IA (#5042) : l'IA joue le geste de ce combattant qu'elle conduit (`aiDriven`), ou du monde (`WORLD_STEP_OWNER`), par le verbe du joueur.
   *  Posé par le tour de l'IA au siège qui le tient (`siegeDe`), jamais par le transport (`appliquerLIntentionDUnSiege`). */
  pilote?: string;
}

let actionDuSiege: { siege: number; retour?: RetourDuSiege } | null = null;

/**
 * Exécute `fn` AU NOM de `seat` (application d'un intent reçu). CONTRAT : le contexte couvre l'appel
 * SYNCHRONE — un travail différé par l'action (timer de cadence, animation) le relira retombé, donc
 * il retrouve le siège local, comme avant. Réentrant (restaure la valeur précédente, pas `null`).
 */
export function withActingSeat<T>(seat: number, fn: () => T, retour?: RetourDuSiege): T {
  const precedent = actionDuSiege;
  actionDuSiege = { siege: seat, retour };
  try {
    return fn();
  } finally {
    actionDuSiege = precedent;
  }
}

/** Le PILOTE IA (`RetourDuSiege.pilote`) joue-t-il MAINTENANT le geste du siège agissant (`withActingSeat`), et celui de `acteurId` s'il est donné ? #5042 */
export function piloteIAAgit(acteurId?: string): boolean {
  const pilote = actionDuSiege?.retour?.pilote;
  return pilote !== undefined && (acteurId === undefined || pilote === acteurId);
}

/** Le porteur `porteurId` est-il le monde, dont le pilote IA joue MAINTENANT le geste (`piloteIAAgit`) ? MyEdO/game#7625 */
export const piloteTientLeMonde = (porteurId: string | undefined): boolean => estAuMonde(porteurId) && piloteIAAgit(WORLD_STEP_OWNER);

/** Un tirage du monde se montre-t-il à la table, ou tombe-t-il en silence ? Un siège MJ est présent et le pilote IA ne joue
 *  pas le geste (`piloteIAAgit`). #273 ; MyEdO/game#5214 ; MyEdO/game#7472 */
export const tirageVisible = (s: Pick<Jeu, 'net'>): boolean => s.net.gmSeat != null && !piloteIAAgit();

/** Confie le refus de ce jeu au contexte du siège distant qui y agit. */
export function refuserAuSiegeAgissant(etat: Jeu, raison: RaisonDuRefus): boolean {
  if (!actionDuSiege) return false;
  const { retour } = actionDuSiege;
  if (actionDuSiege.siege === etat.net.mySeat && !piloteIAAgit()) return false;
  if (retour && retour.get() !== etat) return false;
  retour?.refuser(raison);
  return true;
}

/** Un siège agit-il MAINTENANT (application d'un intent reçu, `withActingSeat`) ? */
export function unSiegeAgit(): boolean {
  return actionDuSiege !== null;
}

/** Le siège au nom duquel on décide MAINTENANT : celui qui agit s'il y en a un, sinon le siège local.
 *  Exporté pour les gestes qui MARQUENT leur siège dans l'état partagé (demande de pause de Round) :
 *  le siège vient du TRANSPORT (`withActingSeat`, posé par `appliquerLIntentionDUnSiege`), jamais des arguments
 *  de l'émetteur — un siège ne peut donc marquer ni démarquer que lui-même. */
export function decidingSeat(s: Pick<Jeu, 'net'>): number {
  return actionDuSiege?.siege ?? s.net.mySeat;
}

/**
 * Le siège LOCAL possède-t-il ce combattant ? Prédicat d'AFFICHAGE (qui rend la fenêtre, qui voit le
 * bandeau spectateur) — il DÉLÈGUE à `seatOwns`, source unique du routage siège→combattant employée par
 * la validation d'intent : afficher et agir ne peuvent pas répondre différemment. Un ennemi / une étape
 * MONDE appartient donc au siège MJ (`gmSeat`) quand il existe, pas « à l'hôte par défaut ».
 * Solo (`mode:'local'`) : toujours vrai. Sans combattant concerné : le siège du monde (`siegeDe`).
 * Pendant l'application d'un intent, « local » = le siège AGISSANT (cf. `withActingSeat`) — c'est ce
 * qui permet aux gardes d'action de `combat/gestes/` de servir l'invité sans une ligne de code par flux.
 */
export function ownsLocal(state: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>, combatantId: string | undefined): boolean {
  const { mode, mySeat } = state.net;
  if (mode === 'local') return true;
  return seatOwns(state, actionDuSiege?.siege ?? mySeat, combatantId);
}

/**
 * DÉCISION DE GROUPE — le geste qui n'appartient à AUCUN combattant : la conversation (`dialogue.ts`), la marche du groupe
 * hors combat (`cliquerLaCase`), les verbes de la classe `monde` et les gestes de fenêtre que leur registre déclare au
 * monde, au siège du monde (`worldSeat`, #4530, #4813). Ce siège est ce que `seatOwns` rend sur le sentinel MONDE
 * (`WORLD_STEP_OWNER`) : le prédicat y délègue, au siège qui agit (`withActingSeat`) comme au siège local, et l'offre, le
 * refus local (`refusDeLIntention`) et l'intention routée (`routeDe`) répondent par la même table de vérité.
 * SOLO : toujours vrai.
 */
export function ownsGroupDecision(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>): boolean {
  return ownsLocal(s, WORLD_STEP_OWNER);
}

/** Le refus d'une décision de groupe que ce siège ne tient pas (`ownsGroupDecision`), nommant le siège du monde qui la
 *  tient (`worldSeat`) ; `null` s'il la tient. #4530 */
export function refusDeDecisionDeGroupe(s: Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>): RaisonDuRefus | null {
  return ownsGroupDecision(s) ? null : { motif: 'decideParUnAutreSiege', siege: nomDuSiege(s.net, worldSeat(s)) };
}

/** Surfaçage de la DÉFENSE (#989) — nom de domaine des sites d'attaque (`maybeOpenDefense`,
 *  `resolveAttack`, `surfacedDefensePending`), qui DÉLÈGUE au prédicat général `jetSurfaced` (`sieges`) : une seule
 *  implémentation du surfaçage réactif, jamais deux tables de vérité. */
export function defenseSurfaced(s: Jeu, defender: Combatant): boolean {
  return jetSurfaced(s, defender);
}

/**
 * Le combattant `c` est-il piloté À LA MAIN par un humain ? — CADENCE-AGNOSTIQUE (vrai même en Rapide/
 * Auto : décrit QUI possède le contrôle, pas s'il est déféré à un automate). Mené par un joueur (`siegeDuCombattant`), son
 * siège le possède ici ; conduit par le siège MJ (`conduitParLeSiegeDuMonde`), vrai à tout siège (les jets du monde remontent
 * au siège MJ) ; à l'IA → faux ; sous une allégeance, ses JETS seuls : son tour se lit à `controlsCombatant`. Prédicat de l'AFFORDANCE LOCALE
 * (qui a la main ICI) ; le SURFAÇAGE d'une défense, lui, passe par `defenseSurfaced` ci-dessus.
 */
export function pilotedByHuman(s: Jeu, c: Combatant): boolean {
  return siegeDuCombattant(s, c) !== null && (conduitParLeSiegeDuMonde(s, c.id) || ownsLocal(s, c.id));
}

/**
 * Ce siège a-t-il produit CE jet lui-même ? — prédicat de PRÉSENTATION (#990) : un siège ne se masque
 * jamais son propre dé. COMPOSE l'existant : contrôle humain LOCAL (`pilotedByHuman`, qui encode déjà
 * l'affordance de siège) ET possession locale (`ownsLocal`). Distinct de `ownsLocal` seul (vrai
 * pour TOUS en solo — un masque bâti dessus serait mort en solo) et de `controlsCombatant` (faux pour
 * mon propre héros en Auto-combat — son jet reste le mien). `ownerId` absent = adversaire ABSTRAIT
 * (table de taverne, aucun Combatant) : jamais produit par ce siège.
 */
export function rolledLocally(s: Jeu, ownerId: string | undefined): boolean {
  if (!ownerId) return false;
  const c = porteurParId(s, ownerId);
  return !!c && pilotedByHuman(s, c) && ownsLocal(s, c.id);
}

/** Participant d'un Test opposé à jet figé, réduit à ce que le calendrier #990 lit : id, rangée jouée
 *  ou témoin, jet posé. */
export interface ParticipantDeJetFige {
  id?: string;
  interactive?: boolean;
  result?: unknown;
}

/**
 * Le RÉPONDANT d'un Test opposé à jet figé a-t-il joué, vu de CE siège ? (#990). Formule unique, mono
 * comme multi (le mono = un participant) :
 *  - au moins une rangée de ce siège (jouée et produite ici) : toutes doivent porter leur jet (multi
 *    acteur : chacun joue à l'aveugle et ne voit qu'après SON jet) ;
 *  - aucune rangée de ce siège (spectateur tiers) : la première réponse posée suffit ;
 *  - aucun participant (jet non opposé) : rien à attendre.
 */
export function reponseDonnee(s: Jeu, participants: readonly ParticipantDeJetFige[]): boolean {
  if (!participants.length) return true;
  const miennes = participants.filter((p) => p.interactive && rolledLocally(s, p.id));
  return miennes.length ? miennes.every((p) => !!p.result) : participants.some((p) => !!p.result);
}

/** Le jet FIGÉ d'un Test opposé : son porteur (`undefined` : adversaire abstrait, sans combattant) et ses
 *  répondants. */
export interface JetFige {
  ownerId: string | undefined;
  participants: readonly ParticipantDeJetFige[];
}

/** Le jet figé est-il RÉVÉLÉ à ce siège ? (#990) Un siège ne se masque jamais son propre dé (`rolledLocally`) ;
 *  sinon la révélation suit la réponse (`reponseDonnee`). */
export function jetFigeRevele(s: Jeu, jet: JetFige): boolean {
  return rolledLocally(s, jet.ownerId) || reponseDonnee(s, jet.participants);
}

const repondant = (id: string, result: unknown): ParticipantDeJetFige[] => [{ id, interactive: true, result }];

/**
 * LE JET FIGÉ DE CHAQUE TEST OPPOSÉ À JET FIGÉ (#990), lu de son pending : la source unique de ses répondants,
 * lue par la fenêtre web qui le montre et par `jetsEnVue`.
 */
export const JET_FIGE = {
  defense: (pd: Pick<DefenseEnCours, 'attackerId' | 'defenderId' | 'result'>): JetFige => ({ ownerId: pd.attackerId, participants: repondant(pd.defenderId, pd.result) }),
  /** Les répondants de l'incantation : les candidats au Contre-sort dont la déclaration
   *  reste due (`attendus`, `combat/contreSort.contreSortAttendu`), à qui le jet du lanceur reste caché. Fiche
   *  `user-doctrine-declaration-avant-jets` */
  incantation: (pc: IncantationEnCours, attendus: readonly { id: string }[]): JetFige => ({
    ownerId: pc.casterId,
    participants: attendus.map(({ id }) => ({ id, interactive: true })),
  }),
  /** L'étape opposée d'une cascade (`meta.opposed`) : chaque rangée de sa bande, ou son acteur. */
  cascade: (step: CascadeStep): JetFige => ({
    ownerId: step.meta?.opposed?.attackerId,
    participants: step.participants
      ? step.participants.map((p) => ({ id: p.id, interactive: p.interactive !== false, result: p.result }))
      : [{ id: step.actorId, interactive: true, result: step.result }],
  }),
};

export function cadenceDeTable(s: Pick<Jeu, 'net' | 'cadenceHote'>) {
  return detientLAutoriteDuJeu(s) ? cadence() : (s.cadenceHote ?? CADENCE_DEFAULT);
}

/** Le jeu `s` joue-t-il ses jets de fond sans fenêtre : l'entretien (`ReglageDuTour.entretienDOffice`) ou le repérage (`reperageDOffice`), que Manuel redemande quand ils
 *  suivent la cadence (`fondSelonLaCadence`) ? PUR. MyEdO/game#7875 */
export const fondDOffice = (s: Pick<Jeu, 'net' | 'cadenceHote' | 'reglageDuTour'>, fond: 'entretienDOffice' | 'reperageDOffice'): boolean =>
  !!s.reglageDuTour?.[fond] && !(s.reglageDuTour.fondSelonLaCadence && cadenceDeTable(s) === 'manuel');

export function detientLAutoriteDuJeu(s: Pick<Jeu, 'net'>): boolean {
  return s.net.mode !== 'invite';
}

/** La cadence du combattant `c`, que mène le siège `siege` : celle de la table ; dans la bataille des bandes de plusieurs
 *  joueurs (`batailleEntreJoueurs`), manuelle pour chaque joueur hors de l'hôte. PUR. MyEdO/game#6358 */
const cadenceDuSiege = (s: Jeu, siege: number): Cadence =>
  (siege !== 0 && batailleEntreJoueurs(s) ? 'manuel' : cadenceDeTable(s));

/** Qui mène le tour de `c` : le conducteur de son allégeance (`ActiveEffect.allegeance`), sinon lui-même ; `undefined` quand cette
 *  allégeance n'a pas de conducteur en action. ZI 44 l.53 */
function meneurDuTour(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): Combatant | undefined {
  const allegeance = effetAgissant(c, 'allegeance')?.allegeance;
  if (!allegeance) return c;
  const conducteur = inBattleId(s.battle, allegeance.conducteur);
  return conducteur && !isOutOfAction(conducteur, catalogueDu(s)) ? conducteur : undefined;
}

/** L'IA conduit-elle le tour de `c` : nul ne le mène (`meneurDuTour`), aucun joueur ne mène ce meneur (`siegeDuCombattant`), ou sa
 *  cadence (`cadenceDuSiege`) est Auto, qui laisse au siège MJ ceux qu'il conduit. Pilotage partagé par l'hôte et ses miroirs. */
export function aiDriven(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): boolean {
  const meneur = meneurDuTour(s, c);
  const siege = meneur ? siegeDuCombattant(s, meneur) : null;
  return !meneur || siege === null || (cadenceDuSiege(s, siege) === 'auto' && !conduitParLeSiegeDuMonde(s, meneur.id));
}

/**
 * Le siège LOCAL pilote-t-il À LA MAIN ce combattant MAINTENANT ? — prédicat UNIQUE des affordances de TOUR
 * (grille de déplacement, réticule, barre d'action, hotbar) : celui que l'IA ne conduit pas (`aiDriven`) et que possède le
 * siège qui DÉCIDE (le siège local, ou le siège AGISSANT pendant l'application de son intent), quel que soit son camp ; sous une allégeance, celui de son conducteur (`meneurDuTour`). Sous le PILOTE IA
 * (`RetourDuSiege.pilote`), le combattant que l'IA conduit (`aiDriven`) → vrai, tout autre → faux (#5042).
 */
export function controlsCombatant(s: Jeu, c: Combatant): boolean {
  if (piloteIAAgit()) return aiDriven(s, c);
  const meneur = meneurDuTour(s, c);
  return !!meneur && pilotedByHuman(s, meneur) && !aiDriven(s, c) && ownsLocal(s, meneur.id);
}

/**
 * CE siège peut-il INFLUENCER ce jet — y dépenser des ressources (Chance, relance, +1 DR, Sombre Pacte,
 * Résilience) ou en fixer le dé ? Prédicat UNIQUE de l'affordance d'influence (#1005), routé par le
 * PORTEUR du jet, employé PAR L'AFFICHAGE (`influencesLocally`, siège local) ET par la VALIDATION
 * D'INTENT (`intentAllowedFor`, siège émetteur) : afficher et agir ne peuvent pas répondre différemment.
 *  - combattant → un joueur le mène (`siegeDuCombattant`) et ce siège le possède (`seatOwns`) ; à l'IA (qui roule sans ces
 *    verbes), personne, hôte compris, ne dépense ses ressources ;
 *  - étape MONDE (`WORLD_STEP_OWNER`) ou jet sans acteur → `seatOwns` (le siège du monde, `worldSeat`).
 *  - porteur sans fiche (brouillon de création, #6048 ; compagnie d'une étape de monde, MyEdO/game#7138) → un siège le tient
 *    (`tenuParUnHumain`) et ce siège le possède (`seatOwns`).
 * Un `ownerId` qui ne désigne aucun combattant connu, aucune compagnie tenue ni le porteur de la création → faux (jamais d'affordance sur un jet inconnu).
 * Solo (`mode:'local'`) : un seul siège, il tient tout ce qu'un humain pilote.
 */
export function seatInfluences(s: Jeu, seat: number, ownerId: string | undefined): boolean {
  if (ownerId == null || estAuMonde(ownerId)) return seatOwns(s, seat, WORLD_STEP_OWNER);
  const c = porteurParId(s, ownerId);
  const solo = s.net.mode === 'local';
  if (!c) return tenuParUnHumain(s, ownerId) && (solo || seatOwns(s, seat, ownerId));
  return siegeDuCombattant(s, c) !== null && (solo || seatOwns(s, seat, c.id));
}

/**
 * Le siège LOCAL peut-il influencer ce jet ? Vue au siège local de `seatInfluences` ci-dessus (source
 * unique). Distinct de `ownsLocal` (vrai pour TOUS en solo : un gate bâti dessus laisse le joueur
 * dépenser la Résilience d'un ENNEMI) et de `rolledLocally` (calendrier de MASQUAGE, #990).
 * « Local » = le siège qui DÉCIDE maintenant (`decidingSeat`, patron `ownsLocal`) : pendant
 * l'application d'un intent, c'est le siège AGISSANT : le jet sans rangée d'un flux multi (`lancerSansRangee`) roule,
 * chez l'hôte, les rangées de l'invité émetteur. Hors application d'intent (rendu), `actionDuSiege` est nul.
 */
export function influencesLocally(s: Jeu, ownerId: string | undefined): boolean {
  return seatInfluences(s, decidingSeat(s), ownerId);
}

/**
 * Le joueur LOCAL peut-il FIXER lui-même la valeur du d100 de ce jet ? Prédicat UNIQUE de l'option de
 * confort « Dés fixés » (`engine/fixedDie.ts`) : l'option est active ET le siège local peut influencer
 * ce jet (`influencesLocally` ci-dessus — même routage porteur→siège, source unique).
 */
export function canFixDie(s: Jeu, ownerId: string | undefined): boolean {
  return desFixes() && influencesLocally(s, ownerId);
}

/** Emplacements de groupe encore à remplir par ce siège : ses emplacements parmi les `tailleDuGroupe` (`slots[rang] ?? 0`,
 *  l'hôte tient tout emplacement non attribué) − héros possédés. */
export function seatSlotsRemaining(s: Pick<Jeu, 'net' | 'party' | 'tailleDuGroupe'>, seat: number): number {
  const slots = Array.from({ length: s.tailleDuGroupe }, (_, rang) => s.net.slots[rang] ?? 0).filter((x) => x === seat).length;
  const owned = s.party.filter((h) => siegeDuHeros(s.net, h) === seat).length;
  return slots - owned;
}

/**
 * ROUTE de possession d'un intent (#1051) — verdict à TROIS états : `true`/`false` TRANCHENT,
 * `null` = « cette route ne se prononce pas » et la décision revient au REPLI universel
 * (`repliUniversel`). `false` n'est donc JAMAIS relu comme une abstention.
 */
export interface Route {
  rule: RegleDeSiege;
  /** Les ids que le geste touche (héros, objet porté, possession, compagnie de destination), que la tenue par l'IA
   *  refuse à tout siège (`compagnieTenueDeLIntention`) ; `null` : le geste ne touche aucun héros, objet, possession ni
   *  compagnie. MyEdO/game#5214 */
  sujets: LectureDesSujets | null;
}

/** La route du siège nommé d'un geste `invité` (`SiegeDuGeste`) ; `main` n'en a pas : le repli universel. */
const ROUTES_DES_SIEGES: Readonly<Record<Exclude<SiegeDuGeste, 'main'>, Route>> = {
  toujours: { rule: () => true, sujets: null },
  arg0: { rule: (s, seat, args) => seatOwns(s, seat, idArg(args[0])), sujets: (_s, args) => [idArg(args[0])] },
  herosArg1: { rule: (s, seat, args) => seatOwns(s, seat, idArg(args[1])), sujets: (_s, args) => [idArg(args[0]), idArg(args[1])] },
  compagnieArg0: {
    rule: (s, seat, [c]) => {
      const compagnie = idArg(c);
      return compagnie !== undefined && seat === siegeDeLaCompagnie(s, compagnie);
    },
    sujets: (_s, [c]) => [idArg(c)],
  },
  porteurDeLObjet: parQui(porteurDeLObjet),
  utilisateurDeLObjet: parQui(utilisateurDeLObjet),
};
/** Le siège de celui que `qui` lit de l'objet du 1ᵉʳ argument ; personne, sans lui. */
function parQui(qui: (s: Jeu, uid: string, cat: Catalogue) => string | undefined): Route {
  const lu = (s: Jeu & Partial<CatalogueDeLaPartie>, [uid]: readonly unknown[]): string | undefined => (typeof uid === 'string' && uid ? qui(s, uid, catalogueDu(s)) : undefined);
  return {
    rule: (s, seat, args) => {
      const id = lu(s, args);
      return !!id && seatOwns(s, seat, id);
    },
    sujets: (s, args) => [lu(s, args)],
  };
}

/**
 * CLIC DE CARTE pendant un ciblage détenu par une fenêtre HORS registre de modales (#1016) — c'est
 * LE chemin : le balayage et la 2ᵉ frappe (`frapperEnBalayage`/`frapperDeLaSecondeArme`) sont la machinerie du clic
 * (`targetingModes`, `MachinerieDuNoyau`), et le clic voyage par `cliquerLaCase`. Ce clic retombait sur
 * `modalOwnerOf`, qui ne consulte que `MODAL_DEFS` : sous un `destin` (1ʳᵉ entrée, priorité maximale) l'attaquant qui balaie était
 * REFUSÉ et la victime acceptée — son clic mourait ensuite dans les gardes de `cliquerLeCombattant`,
 * donc PERSONNE ne poursuivait le balayage. Tant qu'un pending hors-modale tient le ciblage
 * (`targetingHolder`, projection de `detenteurDuCiblage`, que l'aiguilleur projette aussi), le clic
 * appartient au PORTEUR de ce pending : l'attaquant du balayage / de la 2ᵉ frappe, l'artilleur du
 * pilonnage indirect. Aucun pending détenteur → `null` : le clic universel garde ses règles (repli).
 */
const siegeDuClicDeCarte: RegleDeSiege = (s, seat) => {
  const held = targetingHolder(s);
  const def = held ? HORS_MODAL_BY_PENDING[held] : undefined;
  if (!def) return null;
  const owner = def.owner(s);
  return estATousLesSieges(owner) || seatOwns(s, seat, owner); // `undefined` → le siège du monde (`siegeDe`)
};

/**
 * CLIC-TOKEN pendant une visée de TIR RAPIDE armée (Talent « Tir rapide ») : le clic n'ouvre pas un
 * ciblage ordinaire, il DÉCLENCHE le tir d'interruption du héros visant (`gestes/champ.cliquerLeCombattant`
 * consulte `preemptAiming` AVANT toute autre garde) — la possession suit donc le TIREUR. Sans cela, la
 * pause de début de Round n'a AUCUN combattant actif (`turn: -1`) et le repli universel rendait le siège du monde :
 * le clic de l'invité tireur était refusé. Hors visée armée : la route du clic de carte, inchangée.
 */
const siegeDuClicDEntite: RegleDeSiege = (s, seat, args) => (s.preemptAiming ? seatOwns(s, seat, s.preemptAiming) : siegeDuClicDeCarte(s, seat, args));

/** LE CLIC DU CHAMP (`cliquerLaCase(pt, entite?)`), par ce qu'il désigne : hors combat, la marche du groupe est une
 *  décision de GROUPE (#669), au siège du monde (`worldSeat`) ; en combat, un combattant désigné prend `siegeDuClicDEntite`,
 *  une case libre `siegeDuClicDeCarte`. */
export const siegeDuClicDuChamp: RegleDeSiege = (s, seat, args) =>
  (!s.battle ? seat === worldSeat(s) : args[1] ? siegeDuClicDEntite(s, seat, args) : siegeDuClicDeCarte(s, seat, args));

/**
 * Dépense (`depenseDuPorteur`) sur une étape de CASCADE : `pid` est l'id de l'ÉTAPE, pas un
 * combattant — mais ces verbes DÉPENSENT la ressource de l'acteur de cette étape (Chance, Talent, jeton
 * d'inversion), donc la possession le suit (même prédicat que l'affordance affichée, `seatInfluences`).
 * Le repli aurait rendu le owner de la MODALE, qui vaut `'*'` sur une étape de GROUPE : n'importe quel
 * siège aurait brûlé la ressource d'autrui (#1005).
 */
const acteurDEtape = (s: Jeu, seat: number, pid: string | undefined): boolean => {
  const step = s.pendingCascade?.participants.find((p) => p.id === pid);
  return !!step && !step.committed && seatInfluences(s, seat, step.actorId); // étape inconnue/fermée → personne
};

/** Le geste de jet `verbe` dépense-t-il une ressource du porteur ? Tous, sauf le lancer et les verbes de fenêtre
 *  (`estVerbeDeFenetre` : l'annulation et la clôture). */
const depenseDuPorteur = (verbe: RollVerb): boolean => verbe !== 'lancer' && !estVerbeDeFenetre(verbe);

/** La rangée (`pid`) d'un geste de jet : son dernier argument (`VerbesDeJet` : après le dé posé de `jetImposerLeResultat`, l'issue de `jetDeciderLIssue`). */
const rangeeDuGeste = (verbe: RollVerb, args: readonly unknown[]): string | undefined => idArg(args[verbe === 'imposerLeResultat' || verbe === 'deciderLIssue' ? 2 : 1]);

/**
 * Possession d'un geste de jet `verbe`, d'après le flux qu'il vise (1ᵉʳ argument) — un flux qui ne l'accepte pas :
 * personne.
 *  - l'annulation d'une bande : qui l'a déclarée (`CascadeStep.annulable`) ;
 *  - l'incantation que joue l'étape courante : son lanceur, pour tout geste (la fenêtre du Sort d'un ennemi est à tous, `groupOwner`),
 *    et toute la table pour valider le Sort d'un lanceur que nul siège ne tient ;
 *  - dépense sur une étape de `cascade` : l'acteur de l'étape (`acteurDEtape`) ;
 *  - flux dont la rangée porte SON acteur (`pidIsActor`) : le propriétaire de ce combattant ; le jet sans
 *    rangée (« Tout lancer », `rangeeFacultative`) : tout siège, il ne lance que les rangées du siège qui agit
 *    (`lancerSansRangee`, `influencesLocally`) ; un verbe de
 *    fenêtre (`estVerbeDeFenetre` : l'annulation et la clôture, qui agissent pour TOUS), et les flux dont la rangée n'a
 *    pas d'acteur propre (Round, étape, dé) retombent sur le repli universel (le owner de LEUR modale).
 */
const etapeCourante = (s: Jeu): CascadeStep | undefined => s.pendingCascade?.participants[s.pendingCascade.cursor];
const routeDuVerbeDeJet = (verbe: RollVerb): Route => ({
  rule: (s, seat, args) => {
    const flux = args[0];
    if (!fluxAccepte(flux, verbe)) return false;
    const w: FlowVerbs = FLOW_VERBS[flux];
    if (verbe === 'imposerLaRelance') {
      const payeur = payeurDuFlux(s, flux, rangeeDuGeste(verbe, args));
      return !!payeur && seatInfluences(s, seat, payeur.id);
    }
    const etape = etapeCourante(s);
    const payeur = etape && payeurDeLEtape(s, etape);
    if (payeur && !depenseDuPorteur(verbe) && (!w.pidIsActor || (etape.actorId !== undefined && rangeeDuGeste(verbe, args) === etape.actorId))) {
      return seatInfluences(s, seat, etape.actorId && tenuParUnHumain(s, etape.actorId) ? etape.actorId : payeur);
    }
    // Un porteur sans siège n'a aucune ressource à dépenser (`CascadeStep.decideur`).
    if (flux === 'cascade' && etape?.decideur && depenseDuPorteur(verbe)) return false;
    if (flux === 'cascade' && verbe === 'annuler' && etape?.annulable?.par) return seatOwns(s, seat, etape.annulable.par);
    const aLaTable = verbe === 'valider' && !tenuParUnHumain(s, etape?.actorId);
    if (flux === 'cascade' && incantationCourante(s) && !aLaTable) return seatInfluences(s, seat, etape?.actorId);
    if (flux === 'cascade' && depenseDuPorteur(verbe)) return acteurDEtape(s, seat, rangeeDuGeste(verbe, args));
    if (!w.pidIsActor || estVerbeDeFenetre(verbe)) return null;
    const rangee = rangeeDuGeste(verbe, args);
    if (rangee === undefined && rangeeFacultative(verbe)) return true;
    const tiers = verbe === 'lancer' && !tenuParUnHumain(s, rangee) ? payeurHumain(s, rangee)?.id ?? (flux === 'cascadeEnBande' ? payeur : null) : null;
    return tiers ? seatInfluences(s, seat, tiers) : seatOwns(s, seat, rangee);
  },
  sujets: null,
});

/**
 * Possession du réglage d'un jet (`jetRegler(flux, reglage, valeur, pid?)`), d'après sa déclaration (`REGLAGES_DU_JET`)
 * — un réglage que son flux ne déclare pas : personne.
 *  - le réglage du monde (`qui`, l'abandon de la séquence) : le siège du monde (`worldSeat`) ;
 *  - le réglage que le siège d'un autre combattant joue (`porteurDeLaValeur` : l'objet engagé dans un soin, LDB 74 l.41 ; LDB 67 l.13) : ce
 *    combattant ;
 *  - un réglage de rangée (l'arme d'enfoncement, EDO 80 l.15) : le combattant de la rangée (`pid`) ; la
 *    rangée d'un flux dont elle n'est pas un combattant (l'étape de cascade) : le repli universel ;
 *  - un réglage de l'incantation courante : son lanceur ;
 *  - un réglage d'une bande annulable (les participants d'un Test étendu) : qui l'a déclarée ;
 *  - un réglage de fenêtre (le virage d'une manœuvre navale) : le repli universel (le owner de sa
 *    modale).
 */
export const siegeDuReglage: RegleDeSiege = (s, seat, args) => {
    const [flux, reglage, valeur, pid] = args;
    const declaration = declarationDuReglage(flux, reglage);
    if (!declaration || !estFluxRegle(flux)) return false;
    if (declaration.qui === 'monde') return seat === worldSeat(s);
    if (declaration.porteurDeLaValeur) return seatInfluences(s, seat, declaration.porteurDeLaValeur(s, valeur));
    const w: FlowVerbs = FLOW_VERBS[flux];
    const declarant = flux === 'cascade' ? etapeCourante(s)?.annulable?.par : undefined;
    if (declarant) return seatOwns(s, seat, declarant);
    if (declaration.portee === 'rangee') {
      const etape = flux === 'cascade' ? etapeDIncantationCourante(s) : undefined;
      if (etape) return seatInfluences(s, seat, etape.actorId);
      if (!w.pidIsActor) return null;
      return seatInfluences(s, seat, idArg(pid));
    }
    return null;
  };

/**
 * La validation, la sortie ou un choix d'une fenêtre (`fenetreValider`, `fenetreFermer`, `fenetreChoisir`), dont `geste` est la
 * déclaration, qui dit qui le joue : le siège du monde (`worldSeat`), le siège du propriétaire de la fenêtre nommée ('*' : tout
 * siège), ou, à quorum, tout siège, qui ne marque prêt que le sien (lu au transport, `decidingSeat`). Une fenêtre ou un choix
 * inconnu, une fenêtre fermée : personne.
 */
export function siegeDuGesteDeFenetre(geste: GesteDeFenetreDeclare<QuiValideLaFenetre> | undefined, s: Jeu, seat: number): boolean {
  if (!geste?.ouverte(s)) return false;
  if (geste.qui === 'quorum' || geste.qui === 'mondeAuQuorum') return true;
  if (geste.qui === 'monde') return seat === worldSeat(s);
  const owner = geste.proprietaire(s);
  return estATousLesSieges(owner) || seatOwns(s, seat, owner); // `undefined` → le siège du monde (`siegeDe`)
}

/** Le choix d'une fenêtre (`fenetreChoisir`), par ce que sa déclaration nomme (`CHOIX_DES_FENETRES`) : le siège du propriétaire de
 *  la fenêtre nommée, pas celui de la modale prioritaire (`modalOwnerOf`), sur une rangée celui de son héros (`pid`, 4ᵉ
 *  argument), et celui du combattant que la valeur nomme (`porteurDeLaValeur` : la Chance dépensée à agir en premier,
 *  LDB 17 l.25 ; la visée du Tir rapide, LDB 11 l.97-103). */
export const siegeDuChoix: RegleDeSiege = (s, seat, [fenetre, axe, valeur, pid]) => {
  const declaration = declarationDuChoix(fenetre, axe);
  const registre = fenetreDuRegistre(fenetre);
  if (!declaration || !registre) return false;
  const duHeros = declaration.portee === 'rangee' && declaration.qui === 'proprietaire';
  const ouvert = siegeDuGesteDeFenetre({ ...registre, qui: declaration.qui, ...(duHeros ? { proprietaire: () => idArg(pid) } : {}) }, s, seat);
  return declaration.porteurDeLaValeur ? ouvert && seatInfluences(s, seat, declaration.porteurDeLaValeur(s, valeur)) : ouvert;
};

/** Ce que le module de l'action `action` en déclare (`tablesPosees().gestes`) ; `undefined` : un verbe de jet, ou aucun verbe. */
export function gesteDeclare(action: string): DeclarationDeGeste | undefined {
  const { gestes } = tablesPosees();
  return Object.prototype.hasOwnProperty.call(gestes, action) ? gestes[action as keyof typeof gestes] : undefined;
}

/** Les gestes de jet, clôture comprise, routés par le flux qu'ils visent (`routeDuVerbeDeJet`). */
const ROUTES_DES_JETS: ReadonlyMap<string, Route> = new Map(VERBES_DE_JET.map((v) => [NOM_DU_VERBE_DE_JET[v], routeDuVerbeDeJet(v)] as const));

/** Les sujets déclarés, lus sur les arguments. */
const lectureDesSujets = (sujets: SujetsDuGeste): LectureDesSujets => (typeof sujets === 'function' ? sujets : (_s, args) => sujets.map((rang) => idArg(args[rang])));

/** La route d'un intent (#1051) : celle du verbe de jet, sinon celle que son module déclare ; `undefined` : le repli universel,
 *  tout intent inconnu compris. Un geste `monde` va au siège du monde (`worldSeat`) : elle dit QUI ; QUAND (combat, lieu, option)
 *  est au corps du geste. */
export function routeDe(action: string): Route | undefined {
  const geste = gesteDeclare(action);
  if (!geste) return ROUTES_DES_JETS.get(action);
  if (geste.classe === 'monde') return { rule: geste.qui ?? ((s, seat) => seat === worldSeat(s)), sujets: lectureDesSujets(geste.sujets) };
  if (!('qui' in geste) || geste.qui === 'main') return undefined;
  const route: Route = typeof geste.qui === 'function' ? { rule: geste.qui, sujets: null } : ROUTES_DES_SIEGES[geste.qui];
  return geste.sujets ? { ...route, sujets: lectureDesSujets(geste.sujets) } : route;
}

/**
 * REPLI UNIVERSEL — la règle de TOUT geste non routé, intent inconnu compris : modale ouverte → seul
 * son concerné agit ('*' = tous) ; sinon → seul le propriétaire du combattant ACTIF agit. Ce n'est PAS
 * une route de `routeDe` : c'est la décision par défaut, appliquée dès
 * qu'aucune route ne tranche.
 */
function repliUniversel(s: Jeu, seat: number): boolean {
  const main = quiTientLaMain(s);
  return estATousLesSieges(main) || seatOwns(s, seat, main);
}

/** QUI TIENT LA MAIN au repli universel : le concerné de la modale ouverte ('*' = tous), sinon le combattant actif, ou qui
 *  le conduit sous une allégeance (`ActiveEffect.allegeance`) ; `undefined` : personne (hors combat, aucune modale, retourné
 *  qui agit de lui-même), donc le siège du monde (`siegeDe`). */
export function quiTientLaMain(s: Jeu): string | undefined {
  const owner = modalOwnerOf(s);
  if (owner !== null) return owner;
  const id = s.battle?.order[s.battle.turn];
  const actif = inBattleId(s.battle, id);
  const { allegeance } = (actif && effetAgissant(actif, 'allegeance')) ?? {};
  return allegeance ? allegeance.conducteur : id;
}

/** La compagnie tenue par l'IA (`compagnieTenante`) du premier sujet de la route de `action` qu'elle tient : aucun siège
 *  ne joue ce geste. MyEdO/game#5214 */
export const compagnieTenueDeLIntention = (s: Jeu, action: string, args: readonly unknown[]): Compagnie | undefined =>
  premiereCompagnieTenante(s, routeDe(action)?.sujets?.(s, args) ?? []);

/** L'HÔTE accepte-t-il cet intent de `seat` ? UNE décision : la route de l'intent si elle TRANCHE
 *  (`true`/`false`), le repli universel si elle s'abstient (`null`) ou si l'intent n'est pas routé. */
export function intentAllowedFor(s: Jeu, seat: number, action: string, args: readonly unknown[] = []): boolean {
  if (compagnieTenueDeLIntention(s, action, args)) return false;
  const verdict = routeDe(action)?.rule(s, seat, args) ?? null;
  return verdict === null ? repliUniversel(s, seat) : verdict;
}
