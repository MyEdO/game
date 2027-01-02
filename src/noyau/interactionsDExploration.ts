/** Interactions d'exploration : offres d'un décor ou d'un PNJ (`actionsDe`), leur exécuteur unique,
 *  l'assise et la fouille de pièce (#1687). */
import { refusDInteragir } from './accueil';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeGeste, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import type { ActionGate } from './gestesOfferts';
import {
  actionsAuthorees,
  actionsDe,
  CAPACITES,
  cleActionJouee,
  estCapacite,
  estUtilisable,
  libelleDAction,
  objetDuSol,
  type ActionOfferte,
  type CapaciteId,
} from './monde/usable';
import { aPorteeDuGroupe, ramasserHorsCombat } from './objetsAuSol';
import { type SceneEntity, Scene, dialoguesDeLaScene } from './monde/scene';
import { ouvrirDialogue } from './dialogue';
import { placesJouables, RANG_MENEUR, seatPoseOf, releaseSeat, memeCase, type SeatPose, assignSeat } from './monde/seating';
import { estDebout, meneurDuMonde, poserCapDuGroupe, possessionEnJeu } from './monde/combatants';
import { referentDeScene } from './navireOps';
import type { IdDeCompagnie, IdDeHeros, IdDuClic, IdDEntiteDeScene, IdDActionDEntite, IdDeCompetence } from './designations';
import { fromBrassParCle, montantAuPct } from '../engine/money';
import { t } from '../i18n';
import { bus, EVT } from './bus';
import { ccDuHeros } from './effets/flux';
import { cloturer } from './effets/suites';
import { refusDeLaBranche } from './effets/branches';
import { runFlow, refusDOuvrirLeFlow } from './effets/effets';
import { flowRestant } from './effets/declencheurs';
import { openSkillTest } from './effets/testDuFlux';
import { voiesDuTestDeFlux } from '../engine/voiesDuTest';
import { garanti } from '../lib/garanti';
import { condCtx, conditionCtxDe, payerLePrix, payWithAllocation, membresDeLaCotisation, prixHorsChoix, refusDuPrix, type PrixResolu } from './bourseFlow';
import { lieuDeLaScene, lieuDuGroupe } from './worldMap';
import { alliesDuHeros, membreParId, placeDuHeros } from './compagnies';
import { actionNommeeAuCatalogue, type Offre, type OffreDEtablissement, type TempsDActivite } from '../data/schemas/grammaire/offre';
import type { NomDeDonnee } from '../i18n/playerText';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { PorteurDuFlow } from './pendings/dialogue';
import type { Suite } from './pendings/cloture';
import { EMPTY_FLOW, flowEffects, refusDAcces, walkFlow, type FlowTest } from '../engine/flowCore';
import { reecrireFlow } from '../engine/marcheDuFlux';
import { peutTenter, refusNePeutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { removeEntity } from './combatPlacement';
import { cheminsDuGroupe, corpsSolideEn, entiteQuiArrete, exploreMovePlan, exploreSeatPlan, type ExploreMovePlan } from './monde/exploreNav';
import { ficheExigeeDuPnjDeScene, nomDEntite } from './monde/sceneNpc';
import { nomDe } from '../engine/nom';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { enEmbuscade, entiteConnue } from './visionDuGroupe';
import { TIME_COST } from '../engine/timeCost';
import { OCCUPER_LE_TOUR } from './tourDeCampagne/reglage';
import { valeurSansTirage } from '../engine/formule';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { champTenu } from './targetingHolder';
import { refusDuService, servicesDuLieu } from './lieuFlow';
import { refusDeDecisionDeGroupe, siegeDuClicDuChamp } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { fenetreDuJeu } from './combatAuto';
import { porteurDExploration } from './gesteDArete';
import { marcherLeChemin } from './marcheDuGroupe';
import { roomFocusAt } from './monde/rooms';
import { fouilleDeLaPiece } from './monde/decouvertePorteSecrete';
import { entreeDe, ouvertParSaRegle, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { findArcanePhenomenonById } from '../data/schemas/catalogue/arcanePhenomena';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { poserEnjeu } from '../engine/enjeuDuTest';
import { effectiveTalents } from '../engine/talentEffects';
import { magieDuLieu } from './magieDuLieu';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables } from './tablesPosees';
import type { Jeu, PendingInteract } from './etat';
import type { Combatant, EffectSource, Difficulty } from '../engine/types';
import type { RoomFocus } from './monde/rooms';
import type { Pt } from './monde/path';
import { ouvrirParMoyen } from './verrous';
import { estMoyenDOuverture } from './monde/moyensDOuverture';
import { sourceDeLaGraine } from './rollSeam';
import { provenanceDesNavires } from './planDeNavire';
import { casesDuDecor } from './monde/decorVise';
import { tileFromKey } from './monde/path';
import type { OptionsDuClic } from './targetingModes';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { GestesDe } from './classesDesActions';

type JeuDExploration = Jeu & Partial<CatalogueDeLaPartie>;

/**
 * EXÉCUTEURS des capacités d'instance (#1687) — table TOTALE keyée par le MÊME `CapaciteId` que
 * `CAPACITES` (`noyau/monde/usable.ts`) : une capacité N+1 ne compile pas sans son OFFRE *et* son
 * exécuteur, et il n'existe pas de `if (actionId === …)` pour en ajouter une.
 */
const JOUER_CAPACITE: Readonly<Record<CapaciteId, (get: Get, set: Set, ent: SceneEntity, scene: Scene) => void>> = {
  parler: (get, set, ent, scene) => {
    const dlg = ent.dialogueId && dialoguesDeLaScene(scene).get(ent.dialogueId.id);
    if (dlg) set({ dialogue: ouvrirDialogue(get(), dlg, ent.id) });
  },
  commercer: (get, _set, ent) => get().ouvrirLeMarchand(ent.id),
  // Sa porte s'ouvre sur sa scène ; à l'intérieur, ou sans scène, ce qu'on y fait.
  consulter: (get, set, ent, scene) => {
    const tenu = servicesDuLieu(get()).find((x) => x.id === ent.etablissement?.id);
    if (!tenu?.scene || tenu.scene.id === scene.id) return get().ouvrirLeLieu();
    const refus = refusDuService(get(), tenu);
    if (refus) return void refuserGeste(get, set, refus);
    get().quitterLaScene(tenu.scene.id);
  },
};

/** Places JOUABLES d'une entité : la géométrie vit sur le TYPE de décor, donc seule une instance de
 *  décor en porte (`placesJouables`, `noyau/monde/seating.ts`). */
function placesDe(scene: Scene, entityId: string, cat: Catalogue) {
  const ent = scene.entities.find((e) => e.id === entityId);
  return ent?.kind === 'prop' ? placesJouables(scene, entityId, cat) : [];
}

/** Les places JOUABLES de CE meuble qu'aucun occupant ne tient : le verdict de l'offre d'assise (`porteDOffre`) et
 *  le geste d'assise (`sasseoirA`) les lisent. */
function placesLibres(scene: Scene, entityId: string, cat: Catalogue) {
  return placesDe(scene, entityId, cat).filter((p) => !scene.seatAssignments?.[entityId]?.[p.slotId]);
}

/** Verdict d'assise d'une offre d'exploration : le clic s'en sert pour choisir l'offre qu'il joue sans rien demander,
 *  dont le verbe dit ensuite le refus (`refusDeJouerAction`) ; la pastille le peint après ce refus. Ouverte par défaut
 *  (`actionsDe` a déjà retiré l'injouable) ; seule l'assise sans place libre se refuse, avec sa raison (arbitrage
 *  2026-08-24 : la raison au survol). */
export function porteDOffre(scene: Scene, ent: SceneEntity, origine: ActionOfferte['origine'], cat: Catalogue = catalogueDuProcessus()): ActionGate {
  if (origine !== 'assise' || placesLibres(scene, ent.id, cat).length) return { ok: true };
  return { ok: false, reason: { motif: 'sansPlaceLibre' } };
}

/** Une offre d'`actionsDe`, et le prix résolu de l'action authorée payante qu'elle joue (`prixHorsChoix`). */
type OffreAPrix = ActionOfferte & { prix?: PrixResolu };

/** Les offres de `ent` (`actionsDe`) sur l'état `s`, chaque action authorée payante avec son prix résolu. */
const offresDe = (s: JeuDExploration, scene: Scene, ent: SceneEntity): OffreAPrix[] =>
  actionsDe(scene, ent, s, catalogueDu(s)).map((o) => {
    const prix = o.origine === 'authoree' ? ent.usable?.actions?.find((a) => a.id === o.id)?.price : undefined;
    return prix ? { ...o, prix: prixHorsChoix(s, prix) } : o;
  });

const estLoffreDeCommerce = (offre: ActionOfferte | undefined): boolean =>
  offre?.origine === 'capacite' && estCapacite(offre.id) && CAPACITES[offre.id].pendantLesAchatsDInterlude === true;

/** La conversation de `ent` ouvre-t-elle son commerce (Effet `openMerchant`) ? MyEdO/game#7827 */
const vendEnParlant = (scene: Scene, ent: SceneEntity): boolean =>
  !!(ent.dialogueId && dialoguesDeLaScene(scene).get(ent.dialogueId.id))?.nodes.some((n) =>
    n.choix.some((c) => c.flow && flowEffects(c.flow).some((e) => e.type === 'openMerchant' && e.entityId.id === ent.id)));

/** Les offres de `ent` que son clic sert : son commerce y manque quand sa conversation l'ouvre. */
const offresServies = (s: JeuDExploration, scene: Scene, ent: SceneEntity): OffreAPrix[] => {
  const parlant = vendEnParlant(scene, ent);
  return offresDe(s, scene, ent).filter((o) => !(parlant && estLoffreDeCommerce(o)));
};

/** Les offres de `ent` que son clic sert, OUVERTES à l'assise (`porteDOffre`) : UNE se joue, et le verbe dit son refus ; de N, le joueur
 *  choisit (`choixDExploration`). */
const offresAuClic = (s: JeuDExploration, scene: Scene, ent: SceneEntity): OffreAPrix[] =>
  offresServies(s, scene, ent).filter((o) => porteDOffre(scene, ent, o.origine, catalogueDu(s)).ok);

/** Le nom de l'offre `id` visée parmi les offres `offres` de son porteur, sinon celui du catalogue des actions ; `null` :
 *  rien ne la nomme. */
export function nomDeLOffreVisee(offres: readonly Pick<Offre, 'id' | 'label'>[], id: string): NomDeDonnee | null {
  const visee = offres.find((o) => o.id === id) ?? (actionNommeeAuCatalogue(id) ? { id } : undefined);
  return visee ? dataLabel(libelleDAction(visee)) : null;
}

/** L'offre du catalogue `offre` que le héros `h` peut prendre, sous l'identifiant qui la désigne chez lui. */
interface OffreDeHeros {
  id: string;
  h: Combatant;
  offre: Omit<Offre, 'flow'> & { flow: Flow };
}

/** Le Flow `flow` d'une offre de l'entité `porteur`, l'enjeu de chacun de ses Tests lu à sa fiche (`derivedStake`). HEPG 44 l.195 ; HEPG 45 l.55 */
export const avecLePorteurDeLOffre = (flow: Flow, porteur: EffectSource, cat: Catalogue): Flow =>
  reecrireFlow(flow, (n) => (n.kind === 'test' ? { ...n, test: poserEnjeu(n.test, derivedStake(porteur, cat)) } : n));

/** Les offres du catalogue qu'ouvre au héros `h` ce qu'il est et où il se tient : ses Talents, puis les phénomènes arcaniques
 *  du lieu que leur règle ouvre. HEPG 45 l.55, l.69, l.77 ; HEPG 44 l.195 */
function offresDuHeros(s: JeuDExploration, h: Combatant): OffreDeHeros[] {
  const cat = catalogueDu(s);
  const porteurs = [
    ...[...new Set(effectiveTalents(h, cat).map((x) => x.id))].map((id) => ({ cle: `talents:${id}`, porteur: { kind: 'talent' as const, id }, offres: entreeDe('talents', id, cat)?.offres })),
    ...(magieDuLieu(s, h).phenomena ?? []).map(({ id, pose }) => {
      const p = findArcanePhenomenonById(id, cat);
      return { cle: `phenomena:${id}`, porteur: { kind: 'phenomene' as const, id }, offres: p && (pose || ouvertParSaRegle(p, cat)) ? p.offres : undefined };
    }),
  ];
  return porteurs.flatMap(({ cle, porteur, offres }) => (offres ?? []).map((offre) => ({ id: `${cle}:${offre.id}`, h, offre: { ...offre, flow: avecLePorteurDeLOffre(offre.flow, porteur, cat) } })));
}

/** Pourquoi le héros ne prend pas son offre `o`, `null` : il la prend. Le verdict commun de l'offre (`refusDeLOffre`), et ce
 *  qu'elle lui demande de donner (`refusDeLaBranche`). HEPG 45 l.55 */
const refusDeLOffreDuHeros = (s: JeuDExploration, { h, offre }: OffreDeHeros): RaisonDuRefus | null =>
  refusDeLOffre(s, offre, offre.flow, h) ?? refusDeLaBranche(offre.flow, h, alliesDuHeros(s, h.id), catalogueDu(s));

/** Les offres des héros du groupe (`offresDuHeros`) dont l'accès leur est ouvert, chacune avec le refus de la prendre ;
 *  aucune en combat ou pendant un dialogue. */
export function offresDesHeros(s: JeuDExploration): { heroId: string; actionId: string; libelle: string; refus: RaisonDuRefus | null }[] {
  if (s.battle || s.dialogue || s.mode !== 'exploration') return [];
  return s.party.filter((h) => estDebout(h, catalogueDu(s))).flatMap((h) => offresDuHeros(s, h)
    .filter(({ offre }) => refusDAccesDuPreneur(s, offre, h) === null)
    .map((o) => ({ heroId: h.id, actionId: o.id, libelle: libelleDAction(o.offre), refus: refusDeJouerAction(s, h.id, o.id) })));
}

/** Pourquoi l'offre `actionId` de l'entité `entityId` ne se joue pas (`jouerAction`), dans l'ordre : une fenêtre tient
 *  la main, le combat, l'offre absente (hors des offres d'`actionsDe`, d'une entité en embuscade, ou pendant un dialogue),
 *  hors de portée (`aPorteeDuGroupe`, sauf l'assise, mesurée à l'abord de sa place), puis le refus d'ouverture du Flow que
 *  l'action authorée joue (`refusDOuvrirLeFlow`), puis son prix que les bourses ne couvrent pas (`refusDuPrix`), ou, pour
 *  une capacité, un personnage qui refuse d'interagir avec chaque héros présent (`refusDInteragir`, LDB 21 l.39) ;
 *  `null` : elle se joue. Verdict UNIQUE du verbe et de son offre
 *  (`offresDExploration`). Pour un héros du groupe, celui de son offre (`refusDeLOffreDuHeros`). PUR. */
function refusDeJouerAction(s: JeuDExploration, entityId: string, actionId: string): RaisonDuRefus | null {
  const heros = s.party.find((h) => h.id === entityId);
  if (heros) {
    if (surfaceTientLaMain(s)) return { motif: 'mainTenue' };
    if (s.battle || s.mode !== 'exploration') return { motif: 'actionDExploration' };
    const o = !s.dialogue && estDebout(heros, catalogueDu(s)) ? offresDuHeros(s, heros).find((x) => x.id === actionId) : undefined;
    return o ? refusDeLOffreDuHeros(s, o) : { motif: 'offreAbsente', action: null };
  }
  const ent = s.scene?.entities.find((e) => e.id === entityId);
  const offre = s.scene && ent && !s.dialogue && !enEmbuscade(ent) ? offresDe(s, s.scene, ent).find((o) => o.id === actionId) : undefined;
  const achatDInterlude = s.interlude?.phase === 'achats' && !s.travelPlan
    && fenetreDuJeu(s)?.cle === 'interlude' && estLoffreDeCommerce(offre) && ent && entiteConnue(s, ent);
  if (surfaceTientLaMain(s) && !achatDInterlude) return { motif: 'mainTenue' };
  if (s.battle || s.mode !== 'exploration') return { motif: 'actionDExploration' };
  if (achatDInterlude) {
    const refus = refusDeDecisionDeGroupe(s);
    if (refus) return refus;
  }
  if (!ent || !offre) return { motif: 'offreAbsente', action: nomDeLOffreVisee(ent?.usable?.actions ?? [], actionId) };
  if (offre.origine !== 'assise' && !aPorteeDuGroupe(s, ent)) return { motif: 'actionHorsDePortee', action: dataLabel(offre.label) };
  const action = offre.origine === 'authoree' ? ent.usable?.actions?.find((a) => a.id === actionId) : undefined;
  if (action) return refusDeLOffre(s, action, flowRestant(ent.id, action, s.flags));
  return offre.origine === 'capacite' ? refusDInteragir(s, ent.id) : null;
}

/** Ce que le cœur de l'offre lit d'une offre : son accès réservé, son prix, le sens de son Marchandage et son temps,
 *  celui de l'offre ou celui de l'entrée d'offre d'interlude (`tempsDActiviteSchema`), qui n'avance aucune minute. */
type OffrePrise = Pick<OffreDEtablissement, 'when' | 'refus' | 'price' | 'negoce' | 'prendLeTour'> & { temps?: OffreDEtablissement['temps'] | TempsDActivite };

/** L'offre `offre` et son Flow `flow` à la variation signée `pct` du Marchandage (`variationDuNegoce`) : le prix d'un
 *  achat, ou chaque `money` positif du Flow d'une vente (`montantAuPct`) ; une offre sans `negoce`, telle
 *  quelle. Immuable. PUR. Lustria 86 l.40 ; LDB 59 l.43 */
export function offreAuNegoce<O extends OffrePrise>(offre: O, flow: Flow, pct: number): { offre: O; flow: Flow } {
  if (offre.negoce === 'achat') {
    const prix = garanti(offre.price, 'achat', 'prix de l’achat marchandé');
    const brass = garanti(typeof prix.montant.brass === 'number' ? prix.montant.brass : undefined, 'achat', 'montant littéral de l’achat marchandé');
    return { offre: { ...offre, price: { ...prix, montant: { brass: montantAuPct(brass, pct) } } }, flow };
  }
  if (offre.negoce !== 'vente') return { offre, flow };
  return {
    offre,
    flow: reecrireFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops'
      ? { ...n, effet: { ...n.effet, ops: n.effet.ops.map((op) => (op.op === 'money' && typeof op.montant.brass === 'number' && op.montant.brass > 0
        ? { ...op, montant: { brass: montantAuPct(op.montant.brass, pct) } } : op)) } }
      : n)),
  };
}

/** Pourquoi l'offre `offre` ne se joue pas sur l'état `s`, jouant le Flow `flow` que son porteur en tire, prise par le
 *  héros `preneur` quand il est donné, dans l'ordre : son accès réservé (`refusDAcces`, jugé sur le preneur seul par
 *  `ccDuHeros`), le premier Test de `flow` dont le preneur ne peut tenter aucune voie (`refusDuPreneur`), le refus
 *  d'ouverture de `flow` porté par le preneur (`refusDOuvrirLeFlow`), puis son prix que les bourses ne couvrent pas (`refusDuPrix`) ; `null` :
 *  elle se joue. Verdict COMMUN de l'action authorée d'une entité (`refusDeJouerAction`), de l'offre d'un établissement
 *  (`refusDePrendreLOffre`) et de l'Activité d'interlude (`refusDeLActivite`). PUR. LDB 09 l.30 ; LDB 23 l.195 */
export function refusDeLOffre(s: JeuDExploration, offre: OffrePrise, flow: Flow, preneur?: Combatant): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  return refusDAccesDuPreneur(s, offre, preneur)
    ?? (preneur ? refusDuPreneur(preneur, flow, conditionCtxDe(s).monde?.savoirs() ?? [], cat) : null)
    ?? refusDOuvrirLeFlow(s, flow, preneur?.id) ?? (offre.price ? refusDuPrix(s, prixHorsChoix(s, offre.price, preneur?.id)) : null);
}

/** Le refus de l'accès réservé `acces` (`refusDAcces`) sur l'état `s`, jugé sur le `preneur` seul quand il est donné,
 *  sous le contexte de sa compagnie (`ccDuHeros`) ; une bête possédée l'est sur son propriétaire. PUR. MyEdO/game#7105 ; #7465 */
export function refusDAccesDuPreneur(s: JeuDExploration, acces: Pick<OffrePrise, 'when' | 'refus'>, preneur?: Combatant): RaisonDuRefus | null {
  const id = preneur && (possessionEnJeu(s, preneur.id)?.ownerId ?? preneur.id);
  return refusDAcces(acces, id === undefined ? conditionCtxDe(s) : ccDuHeros(s, garanti(placeDuHeros(s, id), id, 'place du preneur')));
}

/** Refus du `preneur` imposé au premier Test de `flow` qu'il jette seul (sans `chacun`) : la première de ses voies (`voiesDuTestDeFlux`), quand il n'en
 *  peut tenter aucune (`peutTenter`) ; `null` sans Test ou quand il en peut une. PUR. LDB 09 l.30 */
function refusDuPreneur(preneur: Combatant, flow: Flow, savoirs: readonly string[], cat: Catalogue): RaisonDuRefus | null {
  let test: FlowTest | undefined;
  walkFlow(flow, (n) => (n.kind === 'test' && !n.test.chacun ? ((test = n.test), 'stop') : undefined));
  if (!test?.skill || voiesDuTestDeFlux(test, savoirs).some((voie) => peutTenter(preneur, voie, cat))) return null;
  return refusNePeutTenter(preneur, { skill: test.skill }, cat);
}

/** Ce que la prise d'une offre reçoit de son porteur : l'offre, le Flow qu'il en tire, le nom du porteur au journal
 *  (`undefined` : le nom générique), le libellé de l'offre, les clôtures propres au porteur, et le héros qui la prend
 *  (`preneur`) quand elle est la sienne. */
export interface PriseDOffre {
  offre: OffrePrise;
  flow: Flow;
  nom: string | undefined;
  libelle: string;
  clotures: Suite;
  /** La compagnie hors du groupe qui prend l'offre (délégation). */
  compagnie?: IdDeCompagnie;
  preneur?: PorteurDuFlow;
  /** Les apports, en sous de cuivre par héros, que leurs bourses paient à la prise à la place d'un prix
   *  (`payWithAllocation`), tout ou rien. ADE3 06 l.24 */
  debits?: Readonly<Record<IdDeHeros, number>>;
}

/** Les minutes d'horloge de l'offre `offre` : sa formule `temps.minutes` lue (`valeurSansTirage`, sous le catalogue de la
 *  partie) sur le premier membre vivant de la compagnie `compagnie` qui la prend, sinon sur le référent de la scène
 *  (`referentDeScene`) ; le temps d'une entrée d'offre d'interlude, ou une offre qui prend le tour (`prendLeTour`), n'en avance aucune ; sans temps, `TIME_COST.search`. PUR. */
function minutesDeLOffre(s: Jeu & Partial<CatalogueDeLaPartie>, offre: OffrePrise, compagnie: IdDeCompagnie | undefined): number {
  if (offre.prendLeTour) return 0;
  if (!offre.temps) return TIME_COST.search;
  if (!('minutes' in offre.temps)) return 0;
  const referent = compagnie === undefined ? referentDeScene(s) : membresDeLaCotisation(s, { compagnie }).find((h) => !h.dead);
  return valeurSansTirage(offre.temps.minutes, garanti(referent, compagnie ?? 'groupe', 'référent du temps de l’offre'), catalogueDu(s));
}

/** CONCLUT la prise `prise`, que `refusDeLOffre` a laissée passer, à la variation `pct` de son Marchandage (`0` : sans
 *  Marchandage) : l'offre et son Flow modulés (`offreAuNegoce`), son prix payé (`payerLePrix`) par son preneur (sinon par
 *  le premier membre vivant de sa compagnie, sinon par le meneur du monde), ou ses apports
 *  (`payWithAllocation`), dont le refus se dit
 *  (`refuserGeste`) et arrête la prise, le geste `accepterLOffre` de ce même acteur, tu quand l'offre du groupe ne fait
 *  qu'ouvrir sa fenêtre, l'ordre qui occupe sa compagnie
 *  (`OCCUPER_LE_TOUR`) quand l'offre prend le tour, le Flow joué (`runFlow`), porté par
 *  le `preneur`, sinon par ce membre, puis
 *  l'horloge (`minutesDeLOffre`) et les clôtures du porteur (`cloturer`). Le cœur COMMUN de `jouerAction`, de
 *  `prendreLOffre`, de son Marchandage et de l'Activité d'interlude. LDB 23 l.195 ; MyEdO/game#7017 ; MyEdO/game#7105 */
export function conclureLaPrise(get: Get, set: Set, prise: PriseDOffre, pct: number): void {
  const { nom, libelle, clotures, compagnie, preneur } = prise;
  const { offre, flow } = offreAuNegoce(prise.offre, prise.flow, pct);
  const acteur = preneur ? garanti(membreParId(get(), preneur.heroId), preneur.heroId, 'preneur de l’offre')
    : compagnie === undefined ? undefined : membresDeLaCotisation(get(), { compagnie }).find((h) => !h.dead);
  const source: SourceDuFait = preneur?.activite === undefined ? { libelle: dataLabel(nom ?? libelle) } : { entite: { kind: 'activite', id: preneur.activite } };
  const apports = prise.debits && payWithAllocation(get, set, { debits: fromBrassParCle(prise.debits), motif: 'service', source });
  const refus: RaisonDuRefus | null = apports === null ? { motif: 'apportsHorsBourse' }
    : !apports && offre.price ? payerLePrix(get, set, prixHorsChoix(get(), offre.price, acteur?.id), source) : null;
  if (refus) return void refuserGeste(get, set, refus);
  if (apports) get().ecrireAuJournal(apports);
  const ouvreUneFenetre = !acteur && !offre.price && flow.kind === 'effet' && flow.effet.type === 'ouvrirLEtablissement';
  if (!ouvreUneFenetre) get().ecrireAuJournal(entreeDeGeste(acteur ? { id: acteur.id, nom: nomDe(acteur) } : null, {
    verbe: 'accepterLOffre', offre: dataLabel(libelle), ...(nom ? { lieu: dataLabel(nom) } : {}),
  }));
  if (offre.prendLeTour) get().ordonner(compagnie ?? get().compagnieDuGroupe, OCCUPER_LE_TOUR);
  const minutes = minutesDeLOffre(get(), offre, compagnie);
  const porteur = preneur ?? (acteur ? { heroId: acteur.id } : undefined);
  const signal = runFlow(get, set, flow, nom ?? libelle, porteur);
  // CLÔTURES (#1508) : l'horloge (« tout est horodaté ») puis celles du porteur. L'horloge tire les effets PROGRAMMÉS et
  // les ticks — jouée devant un dé de chute, elle les tirerait sur des Blessures qui n'ont pas encaissé.
  cloturer(get, set, signal, [{ verbe: 'avancerHorloge', minutes }, ...clotures]);
}

/** Une offre d'exploration : l'offre d'`actionsDe` à son prix (`offresDe`) et son verdict, le refus de la jouer (`refusDeJouerAction`), sinon
 *  celui de son assise (`porteDOffre`). */
interface OffreDExploration extends OffreAPrix {
  gate: ActionGate;
}

/** Les offres d'exploration d'un porteur, et son nom à l'écran. */
interface OffresDExplorationParPorteur {
  porteurId: string;
  porteurLabel?: string;
  offres: OffreDExploration[];
}

/** Les porteurs et offres à portée du groupe, hors embuscade et dialogue. */
function decouverteDesOffres(s: JeuDExploration) {
  const { scene } = s;
  if (!scene || s.dialogue) return [];
  return scene.entities.flatMap((ent) => {
    if (enEmbuscade(ent) || !aPorteeDuGroupe(s, ent)) return [];
    const offres = offresDe(s, scene, ent);
    if (!offres.length) return [];
    const connu = entiteConnue(s, ent);
    const nom = connu ? nomDEntite(ent, presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, catalogueDu(s)) : t('vision.horsDeVue');
    return [{ scene, ent, offres, connu, nom }];
  });
}

/** Ce que le groupe connaît de sa scène et qui lui offre un geste (`estUtilisable`), à portée ou non, hors embuscade :
 *  chaque porteur à sa case, son genre, son nom à l'écran et les cases où le pointer : son empreinte, ou sa seule case
 *  quand c'est le navire qui porte le groupe. Le clic du champ y mène (`cliquerLaCase`). PUR. MyEdO/game#7827 */
export function porteursEnVue(s: JeuDExploration): { id: string; genre: SceneEntity['kind']; nom: string | undefined; pos: Pt; cases: Pt[] }[] {
  const { scene } = s;
  if (!scene || s.battle) return [];
  const cat = catalogueDu(s), { cases, flottaison } = provenanceDesNavires(scene, cat);
  const navires = [...new Map([...flottaison, ...cases])];
  return scene.entities.filter((ent) => !enEmbuscade(ent) && entiteConnue(s, ent) && estUtilisable(scene, ent, s, cat))
    .map((ent) => {
      const pos = { ...ent.pos, z: ent.z ?? 0 }, coque = navires.flatMap(([cle, id]) => (id === ent.id ? [tileFromKey(cle)] : []));
      const aBord = coque.some((c) => c.x === s.partyPos.x && c.y === s.partyPos.y);
      return { id: ent.id, genre: ent.kind, nom: nomDEntite(ent, presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, cat), pos, cases: aBord ? [pos] : coque.length ? coque : casesDuDecor(scene, ent, cat) };
    });
}

/** Les offres d'exploration du champ et ce qui ferme leur jeu. */
export function offresDExploration(s: JeuDExploration): OffresDExplorationParPorteur[] {
  return decouverteDesOffres(s).map(({ scene, ent, offres, nom }) => ({
    porteurId: ent.id,
    porteurLabel: nom,
    offres: offres.map((o) => {
      const refus = refusDeJouerAction(s, ent.id, o.id);
      return { ...o, gate: refus ? { ok: false as const, reason: refus } : porteDOffre(scene, ent, o.origine, catalogueDu(s)) };
    }),
  }));
}

/** Les offres de l'entité abordée `id`, à portée du groupe, quand son clic en sert plusieurs (`offresAuClic`) ; `null` sans choix. PUR. */
export function choixDExploration(s: JeuDExploration, id: string): OffresDExplorationParPorteur | null {
  const { scene } = s;
  const ent = scene?.entities.find((e) => e.id === id);
  if (!scene || !ent || s.battle || s.mode !== 'exploration') return null;
  const auClic = new Set(offresAuClic(s, scene, ent).map((o) => o.id));
  const porteur = auClic.size > 1 ? offresDExploration(s).find((p) => p.porteurId === id) : undefined;
  return porteur ? { ...porteur, offres: porteur.offres.filter((o) => auClic.has(o.id)) } : null;
}

/** Les capacités de commerce des PNJ visibles, par la même découverte que leurs offres ordinaires ; aucune quand la scène
 *  chargée se tient à un autre lieu (`lieuDeLaScene`) que celui du groupe. MyEdO/game#5215 */
export function offresDeCommerceDeScene(s: JeuDExploration): { id: string; libelle: string; actionId: string }[] {
  const lieu = lieuDeLaScene(s.worldMap, s.scene?.id);
  if (s.battle || s.mode !== 'exploration' || s.travelPlan || (lieu && lieu.id !== lieuDuGroupe(s)?.id)) return [];
  return decouverteDesOffres(s).flatMap(({ ent, offres, connu, nom }) => {
    const commerce = connu ? offres.find(estLoffreDeCommerce) : undefined;
    return commerce ? [{ id: ent.id, libelle: nom ?? commerce.label, actionId: commerce.id }] : [];
  });
}

/**
 * Ce que joue un clic d'EXPLORATION sur la case `tuile`, où l'hôte a résolu l'entité `entiteId` sous son pointeur.
 * Chaque variante nomme les verbes que l'hôte joue : `interagir` → `interagirAvecLEntite` ; `jouer` → `jouerAction` ; `rejoindre`
 * → `poserLInteraction(pending)` puis la marche du `plan` ; `marcher` → la marche du `plan` ; `refus` → `refuserGeste` :
 * le figurant qui n'a rien à dire, le décor sans usage, la case qu'aucun chemin n'atteint (et son étage dans une scène
 * à plusieurs couches) ; `annuler` (la case du groupe)
 * → rien que l'abandon du pending. Toute variante hors `rejoindre` pose d'abord `poserLInteraction(null)`.
 * `null` : rien ne se joue (hors exploration, dialogue ouvert, N offres à portée au choix du joueur, entité
 * utilisable injoignable), le pending et le survol restent.
 */
export type IntentionDExploration =
  | { kind: 'interagir'; id: string }
  | { kind: 'jouer'; id: string; actionId: string }
  | { kind: 'rejoindre'; plan: ExploreMovePlan; pending: PendingInteract }
  | { kind: 'marcher'; plan: ExploreMovePlan }
  | { kind: 'refus'; raison: RaisonDuRefus }
  | { kind: 'annuler' };

/** Le nom de l'entité que dit un refus ; `null` : elle n'en a pas. */
const nomAuJoueur = (nom: string | undefined): NomDeDonnee | null => (nom === undefined ? null : dataLabel(nom));

export function intentionDuClicDExploration(s: JeuDExploration, tuile: Pt, entiteId: string | null): IntentionDExploration | null {
  const sc = s.scene;
  if (!sc || s.mode !== 'exploration' || s.dialogue) return null;
  const cat = catalogueDu(s);
  const chemins = cheminsDuGroupe(sc, s.partyPos, s.party, cat);
  const connue = (e: SceneEntity) => entiteConnue(s, e);
  const ent = entiteId === null ? entiteQuiArrete(sc, tuile, connue, cat) : sc.entities.find((e) => e.id === entiteId && !enEmbuscade(e));
  // Case d'arrivée partagée avec l'aperçu de survol (`exploreMovePlan`) : escalier, abord d'une place, case
  // adjacente d'une entité, ou la case même.
  const plan = exploreMovePlan(sc, tuile, chemins, connue, cat);
  const marcherOu = (sinon: IntentionDExploration): IntentionDExploration => (plan ? { kind: 'marcher', plan } : sinon);
  const sansChemin: IntentionDExploration = memeCase(s.partyPos, tuile)
    ? { kind: 'annuler' }
    : { kind: 'refus', raison: { motif: 'aucunChemin', x: tuile.x, y: tuile.y, etage: sc.layers.length > 1 ? tuile.z ?? 0 : null } };
  const presetDe = presetDuNarratif(s.campaignNarratif);
  // MEUBLE À PLACES : il AJOUTE l'assise sans retirer d'affordance ; sans place servable, la chaîne des offres reprend
  // (son offre d'assise, `actionsDe`, le garde utilisable).
  if (ent?.kind === 'prop' && placesJouables(sc, ent.id, cat).length) {
    const assisIci = !!meneurDuMonde(s, cat) && seatPoseOf(sc, { kind: 'groupe', rang: RANG_MENEUR }, cat)?.propId === ent.id;
    // UNE source de « place LIBRE » : le plan d'assise, d'un seul point quand le groupe est déjà sur un abord libre.
    const place = exploreSeatPlan(sc, ent.id, chemins, cat);
    if (assisIci || (place && place.path.length < 2)) return { kind: 'interagir', id: ent.id };
    if (plan && place) return { kind: 'rejoindre', plan, pending: { id: ent.id, at: plan.dest } };
  }
  if (ent && estUtilisable(sc, ent, s, cat)) {
    const offres = offresAuClic(s, sc, ent);
    const seule = offres.length === 1 ? offres[0] : null;
    if (aPorteeDuGroupe(s, ent)) return seule ? { kind: 'jouer', id: ent.id, actionId: seule.id } : null;
    return plan ? { kind: 'rejoindre', plan, pending: { id: ent.id, ...(seule ? { actionId: seule.id } : null), at: plan.dest } } : null;
  }
  if (ent?.kind === 'personnage' && connue(ent)) {
    if (aPorteeDuGroupe(s, ent)) return { kind: 'refus', raison: { motif: 'figurantMuet', qui: nomDe(ficheExigeeDuPnjDeScene(s, ent, null)) } };
    return marcherOu(sansChemin);
  }
  // DÉCOR qui OCCUPE sa case (`corpsSolideEn`) : on s'en approche, sinon on le dit. Un décor
  // PASSABLE se clique comme le sol.
  if (ent?.kind === 'prop' && corpsSolideEn(sc, { ...ent.pos, z: ent.z }, cat)) {
    return marcherOu({ kind: 'refus', raison: { motif: 'propInerte', objet: nomAuJoueur(nomDEntite(ent, presetDe, sourceDeLaGraine, cat)) } });
  }
  return marcherOu(sansChemin);
}

/** Le meneur occupe-t-il CE meuble ? Alors il s'en relève, et le dit. Rend `true` s'il s'est levé —
 *  c'est la bascule du même intent, prioritaire sur toute autre affordance du meuble. */
function seLeverDe(get: Get, set: Set, entityId: string): boolean {
  const { scene, catalogue } = get();
  const meneur = meneurDuMonde(get(), catalogue);
  if (!scene || !meneur) return false;
  const occupant = { kind: 'groupe', rang: RANG_MENEUR } as const;
  if (!placesDe(scene, entityId, catalogue).length) return false;
  if (seatPoseOf(scene, occupant, catalogue)?.propId !== entityId) return false;
  set({ scene: releaseSeat(scene, occupant) });
  get().ecrireAuJournal(entreeDeGeste({ id: meneur.id, nom: nomDe(meneur) }, { verbe: 'seLever' }));
  bus.emit(EVT.SCENE_DIRTY);
  return true;
}

/** Le meneur prend place à CE meuble, ou lit la raison française du refus. SOURCE UNIQUE du geste
 *  d'assise : `interagirAvecLEntite` l'ordonne parmi les autres affordances, `jouerAction` le joue NU
 *  quand le joueur a choisi l'offre `sasseoir`. */
function sasseoirA(get: Get, set: Set, entityId: string): void {
  const { scene, partyPos, catalogue } = get();
  const meneur = meneurDuMonde(get(), catalogue);
  if (!scene || !meneur) return;
  const leaderId = meneur.id;
  const places = placesDe(scene, entityId, catalogue);
  if (!places.length) return;
  const occupant = { kind: 'groupe', rang: RANG_MENEUR } as const;
  const cible = placesLibres(scene, entityId, catalogue).find((p) => memeCase(p.approach, partyPos));
  if (cible) {
    // REVALIDATION ATOMIQUE dans le callback `set` : entre le choix de la place ci-dessus et
    // l'écriture, un autre siège coop a pu prendre la dernière — un seul gagnant en sort. La place
    // ET son abord y sont RE-RÉSOLUS sur l'état courant : l'abord lu au clic peut avoir bougé (un
    // décor posé sur la case déclarée bascule la place sur son repli).
    const gagnee: { pose: SeatPose | null } = { pose: null };
    set((s) => {
      if (!s.scene || meneurDuMonde(s, catalogue)?.id !== leaderId) return {};
      const cat = get().catalogue;
      const place = placesJouables(s.scene, entityId, cat).find((p) => p.slotId === cible.slotId);
      if (!place || !memeCase(s.partyPos, place.approach)) return {};
      const res = assignSeat(s.scene, entityId, place.slotId, occupant, s.party.length, cat);
      if (!res.ok) return {};
      gagnee.pose = res.pose;
      return { scene: res.scene };
    });
    if (gagnee.pose) {
      get().ecrireAuJournal(entreeDeGeste({ id: meneur.id, nom: nomDe(meneur) }, { verbe: 'sAsseoir' }));
      // POSE UNIQUE : le cap du GROUPE suit celui de la place — le corps, la vue subjective et tout
      // ce qui lit le regard d'exploration regardent la table, pas la direction d'où l'on venait.
      set((s) => ({ facing: poserCapDuGroupe(s.facing, gagnee.pose!.facing) }));
      bus.emit(EVT.SCENE_DIRTY);
      return;
    }
  }
  // UN SEUL message par situation : la place visée est partie (course perdue) ou toutes sont
  // prises → « occupé » ; il en reste une, mais pas sous les pieds → « rejoindre la place ».
  const { scene: apres, catalogue: catApres } = get();
  refuserGeste(get, set, { motif: apres && placesLibres(apres, entityId, catApres).length ? 'placeHorsDeLAbord' : 'sansPlaceLibre' });
}

/** La fouille de la pièce : la scène et la pièce où le groupe se tient, ou le refus nommé. Le verbe `fouillerLaPiece`,
 *  sa touche et son bouton la lisent. */
export function fouilleOuverte(s: JeuDExploration): { scene: Scene; piece: RoomFocus } | { refus: RaisonDuRefus } {
  if (!s.scene) return { refus: { motif: 'sansScene' } };
  if (s.mode !== 'exploration') return { refus: { motif: 'fouilleHorsExploration' } };
  const porteur = porteurDExploration(s, catalogueDu(s));
  if ('refus' in porteur) return porteur;
  const piece = roomFocusAt(s.scene, s.partyPos);
  return piece ? { scene: s.scene, piece } : { refus: { motif: 'horsPiece' } };
}

/** Les actions que `creerActionsDInteraction` joue. */
export interface ActionsDInteraction {
  /** Le clic de la case `pt`, sur ce que le geste y désigne (`entite`), le combat lu dans `battle`. En combat, un
   *  combattant désigné se joue par `cliquerLeCombattant` (le mode de ciblage, la visée armée d'un Tir rapide), une
   *  case libre par `cliquerLaCaseDuCombat` ; `opts` porte la confirmation et l'intention du clic (`OptionsDuClic`).
   *  En exploration, sur l'entité de scène désignée, ce qu'il joue est `intentionDuClicDExploration` (interagir, jouer
   *  l'offre, rejoindre, marcher, refuser, annuler) ; la marche se joue en une passe, pas à pas, sauts compris
   *  (`marcherLeChemin`), et s'arrête au premier pas qui ne se joue plus. */
  cliquerLaCase: (pt: Pt, entite?: IdDuClic, opts?: OptionsDuClic) => void;
  /** JOUE une offre NOMMÉE d'une entité (`ActionOfferte.id`) — l'exécuteur UNIQUE des gestes
   *  d'exploration ; `interagirAvecLEntite` n'en est que le raccourci « joue l'unique offre ». */
  jouerAction: (entityId: IdDEntiteDeScene, actionId: IdDActionDEntite) => void;
  /** TENTE un Test de Compétence hors combat (LDB 12 l.7), sans conséquence, à la Difficulté que l'hôte décide
   *  (LDB 12 l.137) : le héros `heroId` le jette, le meilleur du groupe sans lui (Soutien compris, LDB 12 l.187-200),
   *  en toute cadence. Son issue est l'événement `TEST_JETE`. Refus DIT hors exploration, d'un héros hors du
   *  groupe ou qui ne peut pas le tenter (LDB 09 l.30), et quand personne ne le peut. */
  tenterLeTest: (skill: RefDesignee<IdDeCompetence>, difficulty: Difficulty, heroId?: IdDeHeros) => void;
  /** FOUILLER LA PIÈCE où se tient le groupe (`rooms.roomFocusAt`) — geste d'exploration du GROUPE :
   *  second déclencheur de la découverte des portes secrètes (`decouvertePorteSecrete.fouilleDeLaPiece`),
   *  coûte la maison `fouille-piece-minutes` une fois par geste (LDB 12 l.200). Refus DIT hors exploration,
   *  en dialogue, sans meneur debout, hors de toute pièce. */
  fouillerLaPiece: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  cliquerLaCase: { classe: 'invité', qui: (s, siege, args) => siegeDuClicDuChamp(s, siege, args) },
  jouerAction: { classe: 'monde', sujets: [] },
  tenterLeTest: { classe: 'monde', sujets: [2] },
  fouillerLaPiece: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDInteraction>;

export function creerActionsDInteraction(get: Get, set: Set) {
  return {
    cliquerLaCase: (pt, entite, opts) => {
      if (get().battle) {
        if (champTenu(get())) return void refuserGesteDuSiege(get, set, { motif: 'mainTenue' });
        return void (entite ? get().cliquerLeCombattant(entite, opts) : get().cliquerLaCaseDuCombat(pt, opts));
      }
      const refus = refusDeDecisionDeGroupe(get()) ?? (surfaceTientLaMain(get()) ? { motif: 'mainTenue' } : null);
      if (refus) return void refuserGeste(get, set, refus);
      const intention = intentionDuClicDExploration(get(), pt, entite ?? null);
      if (!intention) return;
      switch (intention.kind) {
        case 'interagir': get().poserLInteraction(null); get().interagirAvecLEntite(intention.id); return;
        case 'jouer': get().poserLInteraction(null); get().jouerAction(intention.id, intention.actionId); return;
        case 'rejoindre': get().poserLInteraction(intention.pending); marcherLeChemin(get, intention.plan.path); return;
        case 'marcher': get().poserLInteraction(null); marcherLeChemin(get, intention.plan.path); return;
        case 'refus': get().poserLInteraction(null); refuserGeste(get, set, intention.raison); return;
        case 'annuler': get().poserLInteraction(null); return;
        default: return intention satisfies never;
      }
    },
    interagirAvecLEntite: (entityId) => {
      const { scene, catalogue } = get();
      if (!scene) return;
      const ent = scene.entities.find((e) => e.id === entityId);
      if (!ent || enEmbuscade(ent)) return;
      // ── MEUBLE À PLACES — les places AJOUTENT une affordance, elles n'en retirent AUCUNE : un buffet
      // à tabourets qui porte aussi une fouille reste fouillable. Ordre servi, et c'est le seul :
      //  1. le meneur occupe CE meuble → il se relève (bascule du même intent, priorité absolue) ;
      //  2. ce que le meuble a d'ACTIF à portée : dialogue, marchand, fouille NON épuisée ;
      //  3. une place LIBRE dont l'abord est exactement sous les pieds du groupe → il s'assoit ;
      //  4. sinon la raison française du refus (assise, ou fouille déjà épuisée).
      // On loote la table, PUIS on s'y attable : aucune des deux affordances n'est inatteignable.
      // La portée d'une place ne se mesure pas au meuble mais à son ABORD (`slot.approach`, seule
      // couture `noyau/monde/seating`), qui peut tomber hors du voisinage de la case d'ancrage.
      // Le MENEUR est l'emplacement 1 du groupe ; son id ne sert qu'à re-vérifier, à l'écriture, que
      // le meneur n'a pas changé entre le clic et le commit (coop).
      const leaderId = meneurDuMonde(get(), catalogue)?.id;
      // Places JOUABLES, pas la géométrie : un décor que l'auteur n'a pas ACTIVÉ n'offre pas l'assise
      // (#1687, `placesJouables`) — le clic y reste inerte au lieu de servir une raison de refus.
      const places = placesDe(scene, entityId, catalogue);
      if (seLeverDe(get, set, entityId)) return;
      const horsPortee = !aPorteeDuGroupe(get(), ent);
      // Trop loin ou autre étage : la portée se lit à la SOURCE UNIQUE (`aPorteeDuGroupe`, qui
      // compte l'étage). Ici, aucune des affordances de proximité ne s'ouvre ; le déplacement-puis-fouille
      // est armé par l'UI (poserLInteraction).
      if (!horsPortee) {
        const offres = offresServies(get(), scene, ent).filter((o) => o.origine !== 'assise');
        // UNE offre → on la joue ; N → rien ici : l'hôte les offre au choix (`choixDExploration`),
        // et deviner à la place du joueur serait le choisir pour lui ; zéro → la chaîne d'assise, puis rien.
        if (offres.length === 1) { get().jouerAction(entityId, offres[0].id); return; }
        if (offres.length > 1) return;
      }
      if (places.length && leaderId) { sasseoirA(get, set, entityId); return; }
      // Actions authorées toutes ÉPUISÉES et rien d'autre à offrir : on le dit (le halo, lui, s'est
      // déjà éteint). Le décor en PORTE (l'auteur en a posé), aucune n'est plus jouable.
      if (!horsPortee && ent.usable?.actions?.length && !actionsAuthorees(ent, get().flags).length)
        refuserGeste(get, set, { motif: 'toutTrouve', objet: nomAuJoueur(nomDEntite(ent, presetDuNarratif(get().campaignNarratif), sourceDeLaGraine, catalogue)) });
    },
    /**
     * EXÉCUTEUR UNIQUE d'une offre d'exploration (#1687) : `actionsDe` DIT ce qui est offert, `jouerAction`
     * le JOUE — et le dispatch se fait sur l'ORIGINE de l'offre, jamais sur un champ de l'entité ni sur
     * son id. Une action authorée N+1 ne coûte AUCUNE ligne ici ; une capacité d'instance N+1 coûte une
     * ligne de `JOUER_CAPACITE`, que la table TOTALE exige pour compiler.
     *
     * Une offre refusée (`refusDeJouerAction`, recalculé ICI sur l'état courant) ne joue RIEN et dit son refus : un
     * clic arrivé en retard (coop, marche-puis-geste) ne rejoue pas une action fermée entre-temps, et une action
     * refusée ne coûte ni horloge ni usage.
     */
    jouerAction: (entityId, actionId) => {
      const refus = refusDeJouerAction(get(), entityId, actionId);
      if (refus) return void refuserGeste(get, set, refus);
      const heros = get().party.find((h) => h.id === entityId);
      if (heros) {
        const { offre } = garanti(offresDuHeros(get(), heros).find((x) => x.id === actionId), actionId, 'offre du héros');
        return conclureLaPrise(get, set, { offre, flow: offre.flow, nom: undefined, libelle: libelleDAction(offre), clotures: [], preneur: { heroId: heros.id } }, 0);
      }
      const scene = garanti(get().scene, entityId, 'scène de l’offre');
      const ent = garanti(scene.entities.find((e) => e.id === entityId), entityId, 'porteur de l’offre');
      const offre = garanti(offresDe(get(), scene, ent).find((o) => o.id === actionId), actionId, 'offre jouée');
      if (offre.origine === 'capacite') {
        if (estCapacite(actionId)) JOUER_CAPACITE[actionId](get, set, ent, scene);
        return;
      }
      if (offre.origine === 'assise') {
        if (!seLeverDe(get, set, entityId)) sasseoirA(get, set, entityId);
        return;
      }
      if (offre.origine === 'verrou') {
        if (estMoyenDOuverture(actionId)) ouvrirParMoyen(get, set, entityId, actionId, get().party);
        return;
      }
      if (offre.origine === 'objet-pose') {
        const { catalogue, objetsAuSol } = get();
        return ramasserHorsCombat(get, set, entityId, objetDuSol(ent, objetsAuSol, catalogue)[0].key);
      }
      const action = garanti((ent.usable?.actions ?? []).find((a) => a.id === actionId), actionId, 'action authorée jouée');
      const { campaignNarratif, catalogue } = get();
      conclureLaPrise(get, set, {
        offre: action,
        flow: flowRestant(entityId, action, get().flags),
        nom: nomDEntite(ent, presetDuNarratif(campaignNarratif), sourceDeLaGraine, catalogue),
        libelle: offre.label,
        clotures: [
          ...(action.consume ? [{ verbe: 'retirerEntite' as const, entityId }] : []),
          ...(action.unique ? [{ verbe: 'marquerActionJouee' as const, entityId, actionId }] : []),
        ],
      }, 0);
    },
    tenterLeTest: (skill, difficulty, heroId) => {
      const etat = get();
      if (etat.mode !== 'exploration' || etat.dialogue) return void refuserGeste(get, set, { motif: 'testHorsExploration' });
      if (surfaceTientLaMain(etat)) return void refuserGeste(get, set, { motif: 'mainTenue' });
      const heros = heroId === undefined ? undefined : etat.party.find((h) => h.id === heroId);
      if (heroId !== undefined && !heros) return void refuserGeste(get, set, { motif: 'herosAbsentDuGroupe' });
      if (heros && !peutTenter(heros, { skill }, etat.catalogue)) return void refuserGeste(get, set, refusNePeutTenter(heros, { skill }, etat.catalogue));
      if (!openSkillTest(get, set, { skill, difficulty }, condCtx(get), EMPTY_FLOW, EMPTY_FLOW, heros ? { actorId: heros.id } : undefined)) {
        refuserGeste(get, set, refusPersonneNePeutTenter({ skill }));
      }
    },
    fouillerLaPiece: () => {
      const jeu = get();
      const fouille = fouilleOuverte(jeu);
      if ('refus' in fouille) return void refuserGeste(get, set, fouille.refus);
      // La MÊME entrée qu'il y ait des portes ou non, qu'un Test échoue ou non : seule une réussite parle.
      get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'fouiller' }));
      cloturer(get, set, runFlow(get, set, fouilleDeLaPiece(fouille.scene, fouille.piece, jeu.catalogue), t('eff.titreDeDecouverte')), [
        { verbe: 'avancerHorloge', minutes: regle('fouille-piece-minutes', jeu.catalogue) },
      ]);
    },
    /** Arme (ou annule via null) un déplacement-puis-interaction : l'UI le pose au clic d'un décor
     *  éloigné AVEC la case d'arrivée du plan de marche, consommé par `deplacerLeGroupe` à CETTE case ;
     *  annulé sur tout autre clic. */
    poserLInteraction: (pending) => set({ pendingInteract: pending }),
  } satisfies FabriqueDuNoyau;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    retirerEntite: (get, set, c) => removeEntity(get, set, c.entityId),
    marquerActionJouee: (_get, set, c) => set((s) => ({ flags: { ...s.flags, [cleActionJouee(c.entityId, c.actionId)]: true } })),
  },
} satisfies FragmentDeTables;
