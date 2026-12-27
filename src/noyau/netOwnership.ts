/**
 * Possession réseau (Jalon 7) — l'HÔTE valide les INTENTS reçus : un invité ne pilote que SES
 * combattants. Le « qui est concerné » vient du REGISTRE des modales (`modalArbiter.MODAL_DEFS`,
 * source unique partagée avec le gating d'affichage UI) — ajouter une modale n'exige RIEN ici.
 */
import type { Compagnie, Jeu } from './etat';
import type { Get } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import { isOutOfAction } from '../engine/conditions';
import { effetAgissant } from '../engine/suspension';
import { catalogueDu } from '../engine/catalogueDu';
import {
  fenetreDuRegistre,
  modalOwnerOf,
  horsModalByPending,
  sortieDeLaFenetre,
  validationDeLaFenetre,
  type GesteDeFenetreDeclare,
  type HorsModalDef,
  type QuiValideLaFenetre,
} from './modalArbiter';
import { inBattleId, porteurParId } from './monde/combatants';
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
} from './sieges';
import type { RaisonDuRefus } from '../engine/journal';
import { roundOuvertAuxSoins } from './sortieDeLEtat';
import { premiereCompagnieTenante, sujetsDuTransfert } from './compagnies';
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
  type JetOwnerRef,
  type NomDeVerbeDeJet,
  type RollVerb,
} from './flowVerbs';
import { ACTIONS_DU_MONDE, type ActionDeClasse } from './classesDesActions';
import type { PendingKey } from './stateFields';
import { declarationDuReglage, estFluxRegle } from './reglagesDuJet';
import { declarationDuChoix } from './choixDesFenetres';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { CascadeStep } from './pendings/cascade';
import type { PendingCast } from './pendings/incantation';
import type { PendingDefense } from './pendings/defense';
import type { PendingDisengage } from './pendings/fuite';

/** Fenêtres HORS-modale indexées par leur `pending*` (#1016) — la possession du CLIC DE CARTE s'y
 *  prend quand `targetingHolder` désigne l'une d'elles. */
const HORS_MODAL_BY_PENDING: Readonly<Record<string, HorsModalDef>> = horsModalByPending();

/**
 * VERROU DE COMPILATION (#1005) : toute clé `pending` déclarée par un `jetOwner` de `FLOW_VERBS` doit
 * être un `pending*` RÉEL de l'état (`PendingKey`, dérivé — cf. `stateFields.ts`). Le verrou vit ICI et
 * pas dans la table : `flowVerbs.ts` ne peut pas importer un type de `Jeu` sans rendre `FLOWS`
 * `any` (cf. son en-tête). Une coquille (`pendingCastX`) ne lèverait AUCUNE erreur au site de la table
 * et fermerait en silence TOUS les verbes du flux — elle s'affiche ici en litige (patron
 * `modalArbiter._pendingOwnerCoverage`).
 */
type _JetOwnerPending = {
  [K in keyof typeof FLOW_VERBS]: (typeof FLOW_VERBS)[K] extends { jetOwner: { pending: infer P } } ? P : never;
}[keyof typeof FLOW_VERBS];
type _JetOwnerPendingReal = [Exclude<_JetOwnerPending, PendingKey>] extends [never]
  ? true
  : ['jetOwner.pending inconnu de PendingKey', Exclude<_JetOwnerPending, PendingKey>];
const _jetOwnerPendingCheck: _JetOwnerPendingReal = true;
void _jetOwnerPendingCheck;

/**
 * 2ᵉ VERROU DE COMPILATION (#1015) : le `field` d'un `jetOwner` doit être un champ RÉEL du pending
 * déclaré, et de type `string` (l'id d'un combattant). Le verrou de `pending` seul laissait passer une
 * coquille de `field` (`attackerId2`) ou un champ non-id (`result`) : `intentAllowedFor` n'y lirait
 * jamais d'`ownerId` et FERMERAIT en silence tous les verbes du flux. Le litige est NOMINATIF —
 * l'erreur affiche le tuple `[clé de flux, field fautif]`. ANGLE MORT ASSUMÉ : un champ ÉCHANGÉ de
 * même type (`moverId`→`foeId`) compile ; c'est la confrontation table⇄spec runtime qui le rattrape
 * (`jet-owner-vs-spec.test.ts`).
 */
type _NonNull<T> = Exclude<T, null | undefined>;
type _StringFieldsOf<K extends PendingKey> = Extract<
  { [F in keyof _NonNull<Jeu[K]>]-?: _NonNull<Jeu[K]>[F] extends string | undefined ? F : never }[keyof _NonNull<Jeu[K]>],
  string
>;
type _JetOwnerFieldBad = {
  [K in keyof typeof FLOW_VERBS]: (typeof FLOW_VERBS)[K] extends { jetOwner: { pending: infer P; field: infer F } }
    ? P extends PendingKey
      ? F extends _StringFieldsOf<P>
        ? never
        : [K, F]
      : never // clé de pending fautive : déjà en litige au verrou ci-dessus
    : never;
}[keyof typeof FLOW_VERBS];
type _JetOwnerFieldReal = [_JetOwnerFieldBad] extends [never]
  ? true
  : ['jetOwner.field inconnu du pending (ou non-string)', _JetOwnerFieldBad];
const _jetOwnerFieldCheck: _JetOwnerFieldReal = true;
void _jetOwnerFieldCheck;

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
    if (h.dead || h.outOfRencontre) continue;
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
 * `controlsCombatant` de `combatSlice`, dont `faireUnBattement`/`rompreLEngagement`) répondait NON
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
export const piloteTientLeMonde = (porteurId: string | undefined): boolean => porteurId === WORLD_STEP_OWNER && piloteIAAgit(WORLD_STEP_OWNER);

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
 * qui permet aux gardes d'action de `combatSlice` de servir l'invité sans une ligne de code par flux.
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
 * refus local (`refusDeLIntention`) et l'intention routée (`ROUTE_DU_MONDE`) répondent par la même table de vérité.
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
  defense: (pd: PendingDefense): JetFige => ({ ownerId: pd.attackerId, participants: repondant(pd.defenderId, pd.result) }),
  /** Les répondants de l'incantation : l'opposition de cible, et les candidats au Contre-sort dont la déclaration
   *  reste due (`attendus`, `combat/contreSort.contreSortAttendu`), à qui le jet du lanceur reste caché. Fiche
   *  `user-doctrine-declaration-avant-jets` */
  incantation: (s: Pick<Jeu, 'pendingCastOpposition'>, pc: PendingCast, attendus: readonly { id: string }[]): JetFige => ({
    ownerId: pc.casterId,
    participants: [
      ...(s.pendingCastOpposition?.participants ?? []),
      ...attendus.map(({ id }) => ({ id, interactive: true })),
    ],
  }),
  desengagement: (pd: PendingDisengage): JetFige => ({ ownerId: pd.foeId, participants: repondant(pd.moverId, pd.def) }),
  /** L'étape opposée d'une cascade (`meta.opposed`) : chaque rangée de sa bande, ou son acteur. */
  cascade: (step: CascadeStep): JetFige => ({
    ownerId: step.meta?.opposed?.attackerId,
    participants: step.participants
      ? step.participants.map((p) => ({ id: p.id, interactive: p.interactive !== false, result: p.result }))
      : [{ id: step.actorId, interactive: true, result: step.result }],
  }),
};

function cadenceDeTable(s: Pick<Jeu, 'net' | 'cadenceHote'>) {
  return detientLAutoriteDuJeu(s) ? cadence() : (s.cadenceHote ?? CADENCE_DEFAULT);
}

export function detientLAutoriteDuJeu(s: Pick<Jeu, 'net'>): boolean {
  return s.net.mode !== 'invite';
}

/** La cadence du combattant `c`, que mène le siège `siege` : celle de la table ; dans la bataille des bandes de plusieurs
 *  joueurs (`batailleEntreJoueurs`), manuelle pour chaque joueur hors de l'hôte. PUR. MyEdO/game#6358 */
const cadenceDuSiege = (s: Jeu, siege: number): Cadence =>
  (siege !== 0 && batailleEntreJoueurs(s) ? 'manuel' : cadenceDeTable(s));

/** Qui mène le tour de `c` : le conducteur de son allégeance (`ActiveEffect.allegeance`), sinon lui-même ; `undefined` quand cette
 *  allégeance n'a pas de conducteur en action. ZI 13 l.193 */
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
 * Le Test d'un combattant doit-il REMONTER à un humain (modale/étape de cascade influençable) plutôt
 * qu'être résolu en silence ? SOURCE UNIQUE d'escalade des jets de FIN DE ROUND / entretien : contrôle
 * HUMAIN (`pilotedByHuman`) ET cadence MANUELLE (`!cadenceAuto` : en Rapide/Auto les jets se lancent
 * seuls, sans influence, donc résolus inline comme un monstre).
 */
export function humanControlled(s: Jeu, c: Combatant): boolean {
  return cadenceDuSiege(s, siegeDuCombattant(s, c) ?? 0) === 'manuel' && pilotedByHuman(s, c);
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
  if (ownerId == null || ownerId === WORLD_STEP_OWNER) return seatOwns(s, seat, WORLD_STEP_OWNER);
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
  rule: (s: Jeu, seat: number, args: unknown[]) => boolean | null;
  /** Les ids que le geste touche (héros, objet porté, possession, compagnie de destination), que la tenue par l'IA
   *  refuse à tout siège (`compagnieTenueDeLIntention`) ; `null` : le geste ne touche aucun héros, objet, possession ni
   *  compagnie. MyEdO/game#5214 */
  sujets: ((s: Jeu, args: unknown[]) => readonly (string | undefined)[]) | null;
}

/** L'entrée d'une route, par nom de verbe (#3371 §3.5) : un verbe que l'invité joue. */
type EntreeDeRoute = readonly [ActionDeClasse<'invité' | 'monde'> | NomDeVerbeDeJet, Route];

/**
 * Assemble la table des routes en FAIL-FAST : une clé fournie deux fois lève un litige NOMINATIF au
 * chargement du module, jamais un écrasement silencieux. Les routes manuscrites et la famille dérivée des verbes de jet
 * sont disjointes aujourd'hui (`intent-routes.test.ts`) ; ce garde-fou verrouille
 * l'invariant — sans lui, un verbe qui migrerait d'une famille à l'autre changerait de route sans
 * qu'aucun test ne le voie.
 */
export function buildRoutes(...groupes: readonly (readonly EntreeDeRoute[])[]): ReadonlyMap<string, Route> {
  const out = new Map<string, Route>();
  for (const groupe of groupes) {
    for (const [action, route] of groupe) {
      if (out.has(action)) throw new Error(`netOwnership.ROUTES : route dupliquée pour l'intent « ${action} »`);
      out.set(action, route);
    }
  }
  return out;
}

const idArg = (a: unknown): string | undefined => (typeof a === 'string' ? a : undefined);

/** Aucune possession en jeu, tout siège agit en tout temps : le geste marque le SIEN (siège lu au
 *  transport, `decidingSeat`, jamais dans les arguments) ou annote un état de GROUPE sans porteur ni
 *  effet de règle (épingle du carnet, #670). */
const TOUJOURS: Route = { rule: () => true, sujets: null };
/** La décision de groupe, au siège du monde (`worldSeat`) : la route de la classe `monde` et des gestes que leur
 *  déclaration donne au monde. Elle dit QUI ; QUAND (combat, lieu, option) est au corps du geste. */
const ROUTE_DU_MONDE: Route = { rule: (s, seat) => seat === worldSeat(s), sujets: null };
/** Possession du combattant désigné par le 1ᵉʳ argument. */
const PAR_ARG0: Route = { rule: (s, seat, args) => seatOwns(s, seat, idArg(args[0])), sujets: (_s, args) => [idArg(args[0])] };
/** Le siège qui tient la compagnie du 1ᵉʳ argument (`siegeDeLaCompagnie`), la compagnie en sujet. */
const PAR_LA_COMPAGNIE_ARG0: Route = {
  rule: (s, seat, [c]) => {
    const compagnie = idArg(c);
    return compagnie !== undefined && seat === siegeDeLaCompagnie(s, compagnie);
  },
  sujets: (_s, [c]) => [idArg(c)],
};
/** Le siège qui tient le héros du 2ᵉ argument (`seatOwns`), sa compagnie (1ᵉʳ argument) et lui en sujets. */
const PAR_LE_HEROS_ARG1: Route = { rule: (s, seat, args) => seatOwns(s, seat, idArg(args[1])), sujets: (_s, args) => [idArg(args[0]), idArg(args[1])] };
/** Le geste de composition sur le héros du 1ᵉʳ argument, tranché par son corps (`TOUJOURS`). */
const COMPOSITION_PAR_ARG0: Route = { ...TOUJOURS, sujets: PAR_ARG0.sujets };
/** Le porteur de l'objet désigné par le 1ᵉʳ argument, lu dans l'état (`porteurDeLObjet`). */
const porteurDeLArg0 = (s: Jeu, args: unknown[]): string | undefined => {
  const uid = idArg(args[0]);
  return uid ? porteurDeLObjet(s, uid) : undefined;
};
/** Possession du porteur de l'objet désigné par le 1ᵉʳ argument ; objet sans porteur → personne. */
const parQui = (quiDeLArg0: typeof porteurDeLArg0): Route => ({
  rule: (s, seat, args) => {
    const qui = quiDeLArg0(s, args);
    return !!qui && seatOwns(s, seat, qui);
  },
  sujets: (s, args) => [quiDeLArg0(s, args)],
});
const PAR_PORTEUR_DE_L_OBJET = parQui(porteurDeLArg0);
/** Possession de qui se sert de l'objet désigné par le 1ᵉʳ argument (`utilisateurDeLObjet`). */
const PAR_UTILISATEUR_DE_L_OBJET = parQui((s, args) => { const uid = idArg(args[0]); return uid ? utilisateurDeLObjet(s, uid) : undefined; });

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
const CLIC_CARTE: Route = {
  rule: (s, seat) => {
    const held = targetingHolder(s);
    const def = held ? HORS_MODAL_BY_PENDING[held] : undefined;
    if (!def) return null;
    const owner = def.owner(s);
    return owner === '*' || seatOwns(s, seat, owner); // `undefined` → le siège du monde (`siegeDe`)
  },
  sujets: null,
};

/**
 * CLIC-TOKEN pendant une visée de TIR RAPIDE armée (Talent « Tir rapide ») : le clic n'ouvre pas un
 * ciblage ordinaire, il DÉCLENCHE le tir d'interruption du héros visant (`combatSlice.cliquerLeCombattant`
 * consulte `preemptAiming` AVANT toute autre garde) — la possession suit donc le TIREUR. Sans cela, la
 * pause de début de Round n'a AUCUN combattant actif (`turn: -1`) et le repli universel rendait le siège du monde :
 * le clic de l'invité tireur était refusé. Hors visée armée : la route du clic de carte, inchangée.
 */
const CLIC_ENTITE: Route = {
  rule: (s, seat, args) => (s.preemptAiming ? seatOwns(s, seat, s.preemptAiming) : CLIC_CARTE.rule(s, seat, args)),
  sujets: null,
};

/** LE CLIC DU CHAMP (`cliquerLaCase(pt, entite?)`), par ce qu'il désigne : hors combat, la marche du groupe est une
 *  décision de GROUPE (#669), au siège du monde (`worldSeat`) ; en combat, un combattant désigné prend `CLIC_ENTITE`,
 *  une case libre `CLIC_CARTE`. */
const CLIC_DU_CHAMP: Route = {
  rule: (s, seat, args) => (!s.battle ? ROUTE_DU_MONDE.rule(s, seat, args) : args[1] ? CLIC_ENTITE.rule(s, seat, args) : CLIC_CARTE.rule(s, seat, args)),
  sujets: null,
};

/**
 * Résistance (Menace) et inversion sur une étape de CASCADE : `pid` est l'id de l'ÉTAPE, pas un
 * combattant — mais ces verbes DÉPENSENT la ressource de l'acteur de cette étape (Talent, jeton
 * d'inversion), donc la possession le suit (même prédicat que l'affordance affichée, `seatInfluences`).
 * Le repli aurait rendu le owner de la MODALE, qui vaut `'*'` sur une étape de GROUPE : n'importe quel
 * siège aurait brûlé la ressource d'autrui (#1005).
 */
const acteurDEtape = (s: Jeu, seat: number, pid: string | undefined): boolean => {
  const step = s.pendingCascade?.participants.find((p) => p.id === pid);
  return !!step && seatInfluences(s, seat, step.actorId); // étape inconnue/fermée → personne
};

/**
 * Flux MONO à fenêtre PARTAGÉE (`FLOW_VERBS.jetOwner`, #1005) : ces verbes DÉPENSENT les ressources du
 * porteur du jet (Chance, Résilience, Corruption du Pacte) — la possession suit ce porteur, désigné en
 * donnée, et par le MÊME prédicat que l'affordance affichée (`seatInfluences`). Sans cette route, un
 * Sort ENNEMI (étape `groupOwner` → owner de modale '*', pour que cible et contre-lanceurs voient la
 * fenêtre) accepterait la dépense de n'importe quel siège.
 * Portée : comme la route participant, elle court-circuite `modalOwnerOf` — un `pendingCast`
 * résiduel reste dépensable par son porteur pendant qu'une modale prioritaire d'un autre siège est
 * ouverte.
 */
const routeJet = (jet: JetOwnerRef, depense: boolean): Route => ({
  rule: (s, seat) => {
    const pending = (s as unknown as Record<string, Record<string, unknown> | null | undefined>)[jet.pending];
    const ownerId = pending && typeof pending[jet.field] === 'string' ? (pending[jet.field] as string) : undefined;
    if (!ownerId) return false; // jet fermé/inconnu → personne
    // Un porteur qui n'est pas un combattant (le PNJ soigneur d'une scène) n'a aucune ressource à dépenser, et ne tient
    // aucun siège : le geste qui ne dépense rien retombe sur le repli universel, comme la rangée sans acteur propre.
    if (ownerId !== WORLD_STEP_OWNER && !porteurParId(s, ownerId)) return depense ? false : null;
    return seatInfluences(s, seat, ownerId);
  },
  sujets: null,
});

/** Le geste de jet `verbe` dépense-t-il une ressource du porteur ? Tous, sauf le lancer et les verbes de fenêtre
 *  (`estVerbeDeFenetre` : l'annulation et la clôture). */
const depenseDuPorteur = (verbe: RollVerb): boolean => verbe !== 'lancer' && !estVerbeDeFenetre(verbe);

/** La rangée (`pid`) d'un geste de jet : son dernier argument (`VerbesDeJet` : après le dé posé de `jetImposerLeResultat`, l'issue de `jetDeciderLIssue`). */
const rangeeDuGeste = (verbe: RollVerb, args: unknown[]): string | undefined => idArg(args[verbe === 'imposerLeResultat' || verbe === 'deciderLIssue' ? 2 : 1]);

/**
 * Possession d'un geste de jet `verbe`, d'après le flux qu'il vise (1ᵉʳ argument) — un flux qui ne l'accepte pas :
 * personne.
 *  - flux MONO : le porteur du jet (`routeJet`) ; un porteur non combattant : le repli universel pour le lancer et les
 *    verbes de fenêtre, personne pour un verbe qui dépense (`depenseDuPorteur`) ;
 *  - issue décidée et inversion d'une étape de `cascade` : l'acteur de l'étape (`acteurDEtape`) ;
 *  - flux MULTI dont la rangée porte SON acteur (`pidIsActor`) : le propriétaire de ce combattant ; le jet sans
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
    if (payeur && !depenseDuPorteur(verbe) && (w.kind === 'mono' ? etape.jet === flux : !w.pidIsActor || (etape.actorId !== undefined && rangeeDuGeste(verbe, args) === etape.actorId))) {
      return seatInfluences(s, seat, etape.actorId && tenuParUnHumain(s, etape.actorId) ? etape.actorId : payeur);
    }
    // Un porteur sans siège n'a aucune ressource à dépenser (`CascadeStep.decideur`).
    if (flux === 'cascade' && etape?.decideur && depenseDuPorteur(verbe)) return false;
    if (w.kind === 'mono') return routeJet(w.jetOwner, depenseDuPorteur(verbe)).rule(s, seat, args);
    if (flux === 'cascade' && (verbe === 'deciderLIssue' || verbe === 'inverser' || verbe === 'jouerSansMalus' || verbe === 'jouerLeModificateur')) return acteurDEtape(s, seat, rangeeDuGeste(verbe, args));
    if (!w.pidIsActor || estVerbeDeFenetre(verbe)) return null;
    const rangee = rangeeDuGeste(verbe, args);
    if (rangee === undefined && rangeeFacultative(flux, verbe)) return true;
    const tiers = verbe === 'lancer' && !tenuParUnHumain(s, rangee) ? payeurHumain(s, rangee)?.id ?? (flux === 'cascadeEnBande' ? payeur : null) : null;
    return tiers ? seatInfluences(s, seat, tiers) : seatOwns(s, seat, rangee);
  },
  sujets: null,
});

/**
 * Possession du réglage d'un jet (`jetRegler(flux, reglage, valeur, pid?)`), d'après sa déclaration (`REGLAGES_DU_JET`)
 * — un réglage que son flux ne déclare pas : personne.
 *  - le réglage du monde (`qui`, l'abandon de la séquence) : le siège du monde (`ROUTE_DU_MONDE`) ;
 *  - le réglage que le siège d'un autre combattant joue (`porteurDeLaValeur` : l'objet engagé dans un soin, LDB 74 l.41 ; LDB 67 l.13) : ce
 *    combattant ;
 *  - un réglage de rangée (l'arme d'enfoncement, EDO 11 l.93) : le combattant de la rangée (`pid`) ; la
 *    rangée d'un flux dont elle n'est pas un combattant (l'étape de cascade) : le repli universel ;
 *  - sur un flux MONO : le porteur du jet (`routeJet`), comme son lancer — sur le Sort d'un ennemi, dont la
 *    fenêtre est à tous (`'*'`), le siège qui joue l'ennemi, jamais un autre ;
 *  - un réglage de fenêtre sur un flux MULTI (le virage d'une manœuvre navale) : le repli universel (le owner de sa
 *    modale).
 */
const ROUTE_DU_REGLAGE: Route = {
  rule: (s, seat, args) => {
    const [flux, reglage, valeur, pid] = args;
    const declaration = declarationDuReglage(flux, reglage);
    if (!declaration || !estFluxRegle(flux)) return false;
    if (declaration.qui === 'monde') return ROUTE_DU_MONDE.rule(s, seat, args);
    if (declaration.porteurDeLaValeur) return seatInfluences(s, seat, declaration.porteurDeLaValeur(s, valeur));
    const w: FlowVerbs = FLOW_VERBS[flux];
    if (declaration.portee === 'rangee') {
      if (w.kind === 'multi' && !w.pidIsActor) return null;
      return seatInfluences(s, seat, idArg(pid));
    }
    return w.kind === 'mono' ? routeJet(w.jetOwner, false).rule(s, seat, args) : null;
  },
  sujets: null,
};

/**
 * La validation, la sortie ou un choix d'une fenêtre (`fenetreValider`, `fenetreFermer`, `fenetreChoisir`) : la fenêtre
 * est le 1ᵉʳ argument, et sa déclaration dit qui joue le geste — le siège du monde (`ROUTE_DU_MONDE`), le siège du
 * propriétaire de la fenêtre nommée ('*' : tout siège), ou, à quorum, tout siège, qui ne marque prêt que le sien (lu au transport,
 * `decidingSeat`). Une fenêtre ou un choix inconnu, une fenêtre fermée : personne.
 */
const routeDuGesteDeFenetre = (declaration: (args: unknown[]) => GesteDeFenetreDeclare<QuiValideLaFenetre> | undefined): Route => ({
  rule: (s, seat, args) => {
    const geste = declaration(args);
    if (!geste?.ouverte(s)) return false;
    if (geste.qui === 'quorum' || geste.qui === 'mondeAuQuorum') return true;
    if (geste.qui === 'monde') return ROUTE_DU_MONDE.rule(s, seat, args);
    const owner = geste.proprietaire(s);
    return owner === '*' || seatOwns(s, seat, owner); // `undefined` → le siège du monde (`siegeDe`)
  },
  sujets: null,
});

const ROUTE_DU_GESTE_DE_CHOIX = routeDuGesteDeFenetre(([fenetre, axe, , pid]) => {
  const declaration = declarationDuChoix(fenetre, axe);
  const registre = fenetreDuRegistre(fenetre);
  if (!declaration || !registre) return undefined;
  const duHeros = declaration.portee === 'rangee' && declaration.qui === 'proprietaire';
  return { ...registre, qui: declaration.qui, ...(duHeros ? { proprietaire: () => idArg(pid) } : {}) };
});
const ROUTE_DU_CHOIX: Route = {
  rule: (s, seat, args) => {
    const ouvert = ROUTE_DU_GESTE_DE_CHOIX.rule(s, seat, args);
    const porteur = declarationDuChoix(args[0], args[1])?.porteurDeLaValeur;
    return porteur ? ouvert === true && seatInfluences(s, seat, porteur(s, args[2])) : ouvert;
  },
  sujets: null,
};

/** Le poste à bord du marin du 1ᵉʳ argument : à qui le mène, en bataille (`PAR_ARG0`) ; au siège du monde, hors d'elle. */
const posteABord: Route['rule'] = (s, seat, args) => (inBattleId(s.battle, idArg(args[0])) ? PAR_ARG0 : ROUTE_DU_MONDE).rule(s, seat, args);
/** Les verbes de la classe `monde` qui ont leur règle ; tout autre suit celle du monde (`ROUTE_DU_MONDE`). */
const REGLES_DU_MONDE: Partial<Record<ActionDeClasse<'monde'>, Route['rule']>> = { affecterAuRoleABord: posteABord, affecterALaStation: posteABord };

/** Les sujets de chaque verbe de la classe `monde`. MyEdO/game#5214 */
const SUJETS_DU_MONDE: Record<ActionDeClasse<'monde'>, Route['sujets']> = {
  ouvrirLaCarte: null,
  ouvrirLesPreparatifs: null,
  changerDeCadre: null,
  ouvrirLeLieu: null,
  prendreLOffre: (_s, args) => [idArg(args[2])],
  partirEnVoyage: null,
  marchanderLeBillet: null,
  reprendreLeVoyage: null,
  fixerLaCadence: null,
  fouillerLaPiece: null,
  jouerAction: null,
  tenterLeTest: (_s, args) => [idArg(args[2])],
  avancerDUnPas: null,
  pivoterLeGroupe: null,
  designerLeMeneur: PAR_ARG0.sujets,
  fixerLaDestinee: PAR_ARG0.sujets,
  repartirLaCharge: null,
  entrerAuSite: null,
  quitterLeSite: null,
  affronterLaGarde: null,
  creerLaCompagnie: null,
  changerDeCompagnie: (s, args) => sujetsDuTransfert(s, idArg(args[0]), idArg(args[1]), (args[2] ?? {}) as { aGages?: true }),
  installerLeMembre: PAR_ARG0.sujets,
  ouvrirLaBoutique: (_s, args) => [idArg(args[1])],
  ouvrirLeMarche: null,
  chercherLaContrebande: null,
  evaluerLeVin: null,
  deplacerLaCargaison: (_s, args) => [idArg(args[1])],
  ouvrirLePort: null,
  ouvrirEntretienDuNavire: null,
  plongerEnMer: null,
  reparerLeNavire: null,
  reparerParLeGroupe: null,
  reparerEnRoute: null,
  carenerLeNavire: null,
  installerLAmelioration: null,
  recruterLEquipage: null,
  renvoyerLEquipage: null,
  avitaillerLeNavire: null,
  affecterAuRoleABord: PAR_ARG0.sujets,
  affecterALaStation: PAR_ARG0.sujets,
  ouvrirLesJeux: null,
  ouvrirLeRepos: null,
  laisserPasserLeTemps: null,
  resoudreLeTour: null,
  restaurerLaFortune: null,
};

/**
 * TABLE UNIQUE intent → route (#1051), ÉNUMÉRABLE sans monter le store. Composition STATIQUE de maps
 * exportées par des modules FEUILLES (`flowVerbs`, `modalArbiter`) : aucun enregistrement à l'import
 * d'un module lourd, dont l'absence de chargement ferait retomber un geste sur le repli EN SILENCE
 * (classe de bug #1015/#1016/#1017). Ce qui N'EST PAS ici tombe sur `repliUniversel` — y compris tout
 * intent inconnu.
 */
export const ROUTES: ReadonlyMap<string, Route> = buildRoutes(
  [
    // Levée de main : le siège pose ou retire la SIENNE. `leverLaMain` ne prend que le sens et lit son siège au
    // transport (`decidingSeat`) : il n'y a aucun siège à valider ici.
    ['leverLaMain', TOUJOURS],
    // Carnet d'enquête (#670) : `epinglerLIndice` et `epinglerLObjectif` annotent l'épingle de GROUPE ; `marquerLesIndices` marque la
    // nouveauté vue par le siège qui l'émet, lu au transport (`decidingSeat`).
    ['epinglerLIndice', TOUJOURS],
    ['epinglerLObjectif', TOUJOURS],
    ['marquerLesIndices', TOUJOURS],
    // L'Ambition d'un héros (2ᵉ argument) se choisit, et son étape se déclare, au siège qui le tient, celles du groupe au siège du monde.
    // MyEdO/game#7315
    ...(['fixerLAmbition', 'declarerLEtape'] as const).map((verbe) => [verbe, {
      rule: (s, seat, args) => (args[1] === undefined ? ROUTE_DU_MONDE.rule(s, seat, args) : seatOwns(s, seat, idArg(args[1]))),
      sujets: (_s, args) => [idArg(args[1])],
    }] satisfies EntreeDeRoute),
    // L'infirmerie s'ouvre au siège du monde, et au Round qui l'ouvre aux soins (`roundOuvertAuxSoins`), à celui à qui
    // l'étape s'offre, pour son patient (1ᵉʳ argument). MyEdO/game#7415 ; MyEdO/game#7854
    ['ouvrirLeMedecin', {
      rule: (s, seat, args) => {
        const round = roundOuvertAuxSoins(s.pendingCascade);
        return ROUTE_DU_MONDE.rule(s, seat, args) || (!!round && round.patientId === args[0] && seatOwns(s, seat, round.porteurId));
      },
      sujets: PAR_ARG0.sujets,
    }],
    // Composition du groupe : tranchée par le geste, une fois — l'ajout par `refusDAjoutAuGroupe`, le retrait et le
    // remplacement par `refusDeComposerLeHeros`, l'engagement et la mise en réserve par `refusDEngager` et
    // `refusDeMettreEnReserve` (`partyFlow.ts`).
    // La compagnie de destination d'une recrue (2ᵉ argument) en est le sujet.
    ['recruterLeHeros', { ...TOUJOURS, sujets: (_s, args) => [idArg(args[1])] }],
    ['renvoyerLeHeros', COMPOSITION_PAR_ARG0],
    ['remplacerLeHeros', COMPOSITION_PAR_ARG0],
    ['engagerLeHeros', COMPOSITION_PAR_ARG0],
    ['mettreEnReserve', COMPOSITION_PAR_ARG0],
    // L'ouverture de la création en cours (#6048) : tout siège, le corps refusant une seconde ou l'entrée refusée (`refusDOuvrirLaCreation`).
    ['ouvrirLaCreation', TOUJOURS],
    // Le lien d'un Homme de main à son patron : le siège qui tient l'Homme de main (1ᵉʳ argument), le verdict du geste
    // refusant un patron d'un autre siège (`refusDAffecterAuPatron`, `partyFlow.ts`).
    ['affecterAuPatron', { ...PAR_ARG0, sujets: (_s, args) => [idArg(args[0]), idArg(args[1])] }],
    // L'ordre d'une compagnie au tour de campagne et l'affectation des hommes qu'elle commande, leur solde, l'indemnité qu'elle paie, ses captifs et les siens, la place qu'elle assiège ou défend, et le poste que prend un des siens : le siège qui la tient (`siegeDeLaCompagnie`), la compagnie en sujet
    // (MyEdO/game#5221).
    ['ordonner', PAR_LA_COMPAGNIE_ARG0],
    ['passerChezSoi', PAR_LA_COMPAGNIE_ARG0],
    ['envoyerUnEclaireur', PAR_LA_COMPAGNIE_ARG0],
    ['affecterDesHommes', PAR_LA_COMPAGNIE_ARG0],
    ['fixerLaSolde', PAR_LA_COMPAGNIE_ARG0],
    ['indemniserLesHabitants', PAR_LA_COMPAGNIE_ARG0],
    ['prendreLePoste', PAR_LA_COMPAGNIE_ARG0],
    ['quitterLeCommandement', PAR_LA_COMPAGNIE_ARG0],
    ['deciderDuCaptif', PAR_LA_COMPAGNIE_ARG0],
    ['echangerDesCaptifs', PAR_LA_COMPAGNIE_ARG0],
    ['racheterLeSien', PAR_LA_COMPAGNIE_ARG0],
    ['tenterLEvasion', PAR_LA_COMPAGNIE_ARG0],
    ['traiterAvecLeChef', PAR_LA_COMPAGNIE_ARG0],
    ['traiterAvecUneFranche', PAR_LA_COMPAGNIE_ARG0],
    ['proposerUnAccord', PAR_LA_COMPAGNIE_ARG0],
    ['traiterAvecUneFaction', PAR_LA_COMPAGNIE_ARG0],
    ['sommerLaPlace', PAR_LA_COMPAGNIE_ARG0],
    ['rendreLaPlace', PAR_LA_COMPAGNIE_ARG0],
    // Un héros au conseil d'une ville : le siège qui le tient. EERC 102 l.17
    ['peserSurUneVoix', PAR_LE_HEROS_ARG1],
    ['parlerAuConseil', PAR_LE_HEROS_ARG1],
    ['voterAuConseil', PAR_LE_HEROS_ARG1],
    ['briguerUnSiege', PAR_LE_HEROS_ARG1],
    ['proposerUneAffaire', PAR_LE_HEROS_ARG1],
    // Le geste d'un héros du groupe hors combat : son Activité de marche (EDOC 05), sa mise à la table de jeu, sa fouille
    // d'un site (Lustria 84 l.44).
    ['affecterAuRang', PAR_ARG0],
    ['affecterAuRoleDeMarche', PAR_ARG0],
    ['jouerALaTaverne', PAR_ARG0],
    ['fouillerLeSite', PAR_ARG0],
    // Activités d'interlude (audit M7) : le 1er argument est le héros visé — son propriétaire agit ; composer et
    // pratiquer une Activité se choisit au siège du héros de la rangée (`fenetreChoisir('interlude', …)`).
    ['commanderLObjet', PAR_ARG0],
    ['deposerALaBanque', PAR_ARG0],
    ['solderLaFaveur', PAR_ARG0],
    ['menerLActionDeBataille', PAR_ARG0],
    // Retrait bancaire : le dépôt appartient à un héros — son propriétaire retire.
    ['retirerDeLaBanque', {
      rule: (s, seat, [depotId]) => {
        const dep = s.bank?.find((d) => d.uid === depotId);
        return dep ? seatOwns(s, seat, dep.heroId) : false; // dépôt inconnu → personne
      },
      sujets: (s, [depotId]) => [s.bank?.find((d) => d.uid === depotId)?.heroId],
    }],
    // Les gestes d'un LANCEUR, en combat comme hors combat : le siège du lanceur (1ᵉʳ argument).
    ['incanterLeSort', PAR_ARG0],
    ['incanterEnActionGratuite', PAR_ARG0],
    ['focaliserLeSort', PAR_ARG0],
    ['quitterLaFocalisation', PAR_ARG0],
    // Celui qui se remet d'un État, ou joue le geste qu'un effet lui offre (1ᵉʳ argument).
    ['seRemettre', PAR_ARG0],
    ['jouerLeGesteOffert', PAR_ARG0],
    ['dissiperLeSort', PAR_ARG0],
    // La Détermination dépense le point de son porteur (1ᵉʳ argument), à sa barre comme dans la fenêtre d'un jet :
    // le siège qui influence ce combattant (`seatInfluences`), jamais celui qui tient la main.
    ['depenserLaDetermination', { rule: (s, seat, [id]) => typeof id === 'string' && seatInfluences(s, seat, id), sujets: PAR_ARG0.sujets }],
    // Les gestes d'un PORTEUR, en combat comme hors combat : le siège du porteur de l'objet, lu dans l'état.
    ['utiliserLObjet', PAR_UTILISATEUR_DE_L_OBJET],
    ['poserLObjet', PAR_PORTEUR_DE_L_OBJET],
    ['basculerLaVisiere', PAR_PORTEUR_DE_L_OBJET],
    ['reveillerLaRune', PAR_ARG0],
    // Ce que possède un héros (#5287) : sa progression, son historique, ses faveurs et ses panoplies (le héros, 1ᵉʳ
    // argument), ses objets (leur porteur ; le donneur transmet) et ses possessions (leur propriétaire, `siegeDe` ;
    // l'embarquée décide de son embarquement, et la bête de son attelage, dont l'hôte ou le véhicule, 2ᵉ argument, est aussi le sujet), au siège de son propriétaire.
    ...(['embarquer', 'attelerLaBete'] as const).map((a) => [a, { ...PAR_ARG0, sujets: (_s: Jeu, args: unknown[]) => [idArg(args[0]), idArg(args[1])] }] as const),
    ...([
      'acheterLaCaracteristique', 'acheterLaCompetence', 'acheterLeTalent', 'quitterLeTalent', 'acheterLeTrait', 'donnerDesPx', 'acheterLeSort', 'entrainerLaMainSecondaire', 'acheterLaComposante', 'prendreDansSesPoches',
      'designerLeCreneau', 'changerDeCarriere', 'ecrireLHistorique', 'tirerLaDestinee', 'tirerSurLaFiche', 'rompreLaFaveur', 'creerLaPanoplie',
      'supprimerLaPanoplie', 'garnirLaPanoplie', 'prendreLaPanoplie', 'garnirLEmplacement', 'renommerLaPossession', 'remiserLaPossession',
      'recupererLaPossession', 'debarquer', 'monterLaBete', 'quitterLaSelle', 'detelerLaBete', 'forcerLaBete', 'menagerLaBete', 'cederLaPossession',
      'suivreLePlanDuHeros', 'designerLeLieutenant', 'retirerLeLieutenant', 'fixerLaProgression',
    ] as const).map((a) => [a, PAR_ARG0] as const),
    ...([
      'equiperLObjet', 'rangerLObjet', 'verserLaDose', 'ecrireLeParchemin', 'poserLePrisme', 'nourrirLObjet', 'libererLOccupant', 'poserLApparence', 'designerLObjet', 'entrainerLaProthese', 'transmettreLObjet',
      'reparerParLeMetier', 'reparerLeMecanisme', 'forcerLeMecanisme',
    ] as const).map((a) => [a, PAR_PORTEUR_DE_L_OBJET] as const),
    // L'évaluation d'un objet porté : son porteur ; d'une ligne de butin en fenêtre de partage (à tous), tout siège, le
    // corps refusant une ligne absente (`cibleAEvaluer`).
    ['evaluerLObjet', {
      rule: (s, seat, args) => {
        const uid = idArg(args[0]);
        return uid !== undefined && porteurDeLObjet(s, uid) !== undefined ? PAR_PORTEUR_DE_L_OBJET.rule(s, seat, args) : true;
      },
      sujets: PAR_PORTEUR_DE_L_OBJET.sujets,
    }],
    ['cliquerLaCase', CLIC_DU_CHAMP],
    // La porte : hors combat, une décision de groupe ; en combat, l'actif (repli universel). MyEdO/game#6097
    ['actionnerLaPorte', { rule: (s, seat, args) => (s.battle ? null : ROUTE_DU_MONDE.rule(s, seat, args)), sujets: null }],
    // Le réglage d'un jet en attente (`routeDuReglage`).
    ['jetRegler', ROUTE_DU_REGLAGE],
    // La sortie et la validation d'une fenêtre, par ce que son registre déclare (`routeDuGesteDeFenetre`).
    ['fenetreFermer', routeDuGesteDeFenetre((args) => sortieDeLaFenetre(args[0]))],
    ['fenetreValider', routeDuGesteDeFenetre((args) => validationDeLaFenetre(args[0]))],
    // Le choix d'une fenêtre (`fenetreChoisir`), par ce que sa déclaration nomme (`CHOIX_DES_FENETRES`) : le siège du
    // propriétaire de la fenêtre nommée, pas celui de la modale prioritaire (`modalOwnerOf`), sur une rangée celui de
    // son héros (`pid`, 4ᵉ argument), et celui du combattant que la valeur nomme (`porteurDeLaValeur` : la Chance
    // dépensée à agir en premier, LDB 17 l.25 ; la visée du Tir rapide, LDB 11 l.97-103).
    ['fenetreChoisir', ROUTE_DU_CHOIX],
  ],
  // Les gestes de jet, clôture comprise, routés par le flux qu'ils visent (`routeDuVerbeDeJet`).
  VERBES_DE_JET.map((v) => [NOM_DU_VERBE_DE_JET[v], routeDuVerbeDeJet(v)] as const),
  // Les décisions de groupe de la classe `monde`, au siège du monde (#4813).
  ACTIONS_DU_MONDE.map((a) => [a, { rule: REGLES_DU_MONDE[a] ?? ROUTE_DU_MONDE.rule, sujets: SUJETS_DU_MONDE[a] }] as const),
);

/**
 * REPLI UNIVERSEL — la règle de TOUT geste non routé, intent inconnu compris : modale ouverte → seul
 * son concerné agit ('*' = tous) ; sinon → seul le propriétaire du combattant ACTIF agit. Ce n'est PAS
 * une entrée de `ROUTES` (aucune clé ne le nomme) : c'est la décision par défaut, appliquée dès
 * qu'aucune route ne tranche.
 */
function repliUniversel(s: Jeu, seat: number): boolean {
  const main = quiTientLaMain(s);
  return main === '*' || seatOwns(s, seat, main);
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
export const compagnieTenueDeLIntention = (s: Jeu, action: string, args: unknown[]): Compagnie | undefined =>
  premiereCompagnieTenante(s, ROUTES.get(action)?.sujets?.(s, args) ?? []);

/** L'HÔTE accepte-t-il cet intent de `seat` ? UNE décision : la route de l'intent si elle TRANCHE
 *  (`true`/`false`), le repli universel si elle s'abstient (`null`) ou si l'intent n'est pas routé. */
export function intentAllowedFor(s: Jeu, seat: number, action: string, args: unknown[] = []): boolean {
  if (compagnieTenueDeLIntention(s, action, args)) return false;
  const verdict = ROUTES.get(action)?.rule(s, seat, args) ?? null;
  return verdict === null ? repliUniversel(s, seat) : verdict;
}
