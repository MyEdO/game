/** Marche du groupe en exploration : pas, pivot, pas relatif au regard, saut et porte. */
import { basculerLaPorteBatie, toggleDoorIn, setDoorOpen } from './monde/gestesDePorte';
import {
  type Scene,
} from './monde/scene';
import { basculerLesVolets } from './monde/fermetures';
import { releaseSeat, RANG_MENEUR, memeCase } from './monde/seating';
import { membresDeLaCompagnieDuGroupe } from './compagnies';
import { ecrireActeur, poserCapDuGroupe, meneurDeboutDuMonde, meneurDuMonde, capDuGroupe, estDebout, inBattleId, niMortNiATerre } from './monde/combatants';
import { facingToward, rotateDir8 } from '../geometry/dir8';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { bus, EVT } from './bus';
import { eclairerLesPassages } from './revelation';
import { checkTriggers } from './effets/declencheurs';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { cheminsDuGroupe, groupePosable, mouvementDuGroupe, optionsDeCheminDuGroupe, povStepDest, solsDuGroupe } from './monde/exploreNav';
import { atterrissagesDeSaut, dUnPas, pasAutour, type MoveEnv, type Pt } from './monde/path';
import { planJump, rattrapeurDuSaut } from './monde/jumpMove';
import { chebyshev, porteeEnCases } from '../engine/grid';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { surfaceTientLaMain, type ArbiterState } from './modalArbiter';
import { nomDe } from '../engine/nom';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { allongeDeLaPrise } from '../engine/items/reception';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie, FabriqueDuNoyau, JeuDuNoyau } from './machinerieDuNoyau';
import {
  portalsForParty,
  portesBatiesAuContact,
  sceneAuxPortesOuvertes,
  type PorteBatie,
  type RoomPortal,
  voletsAuContact,
  type VoletsAuContact,
} from './monde/roomPortals';
import { espaceDeLaScene, type CorpsEnPlace } from './monde/espaceDeLaScene';
import { corpsEnPlace } from './monde/combatGeometry';
import { rayonDeLEntite, rayonDuCorps } from './monde/footprint';
import { applyZoneCrossings, emettreLeDeplacement } from './combatPlacement';
import { eprouverLeSeuil } from './entree';
import { barrierePassee, zonesEnJeu, type PoseDeZone } from './monde/zones';
import { reperesDuReleve } from './monde/reperesDuReleve';
import { activeCombatant } from './combat/arme';
import { aUneActionADonner, payerLesActions } from './combat/etapes';
import { refusActionIndisponible, refusPriereImposee } from './refusDuTour';
import { refusVerrouDAction } from '../engine/conditions';
import { actifDuTour, refusDuTour } from './combat/deplacement';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IdDePorte, IdDeMembre, IdDeHeros } from './designations';
import { ouvrirParMoyen } from './verrous';
import { moyensDOuverture, type MoyenDOuverture } from './monde/moyensDOuverture';
import type { Combatant } from '../engine/types';
import { refermer } from './stateFields';
import type { PasRelatif } from './actionsDuNoyau';
import type { GestesDe } from './classesDesActions';
import { worldSeat } from './sieges';

/** L'épaisseur (m) du seuil d'une porte bâtie : celle d'un mur de zone. LDB 48 l.284 */
const EPAISSEUR_D_UN_SEUIL_M = 1;

/** Le pas du groupe vers `pt` est-il une MARCHE : un seul pas depuis sa place (`dUnPas`, la connectivité du
 *  pathfinder) ? La garde du verbe `deplacerLeGroupe`, que l'écran lit avant d'animer un pas. */
export const pasDuGroupe = (s: Pick<Jeu, 'scene' | 'partyPos' | 'party'> & Partial<CatalogueDeLaPartie>, pt: Pt): boolean =>
  !!s.scene && dUnPas(s.scene, s.partyPos, pt, catalogueDu(s), solsDuGroupe(s.scene, s.partyPos, s.party, catalogueDu(s)));

/** Une barrière sans Test arrête-t-elle l'un du groupe entre sa place et `pt` (`barrierePassee`) ? */
export const barreAuGroupe = (s: Jeu & CatalogueDeLaPartie, pt: Pt): boolean =>
  s.party.some((h) => !h.dead && barrierePassee(zonesEnJeu(s), { ...h, pos: s.partyPos }, pt, s.party, s.scene, s.catalogue));

/** POSE le groupe sur `pt`, sans garde de contiguïté : le pas validé (`deplacerLeGroupe`), le saut, l'escalade, la chute et
 *  les téléports d'outil ; il traverse les zones de son trajet (`applyZoneCrossings`). `marche` : il y va droit depuis sa place. `false` : la case ne reçoit pas le groupe (`groupePosable`), ou une barrière l'en sépare (`barreAuGroupe`). */
export function poserLeGroupe(get: Get, set: Set, pt: Pt, marche = false): boolean {
  const { scene, mode, partyPos, party, catalogue } = get();
  if (!scene || mode !== 'exploration' || !groupePosable(scene, pt, catalogue, solsDuGroupe(scene, partyPos, party, catalogue))) return false;
  if (barreAuGroupe(get(), pt)) { refuserGeste(get, set, { motif: 'horsDePas' }); return false; }
  const from = partyPos; // case quittée → oriente le meneur le long du pas
  // MARCHER, C'EST SE LEVER : le meneur assis qui fait un pas quitte sa place. Libéré AVANT
  // l'écriture de `partyPos`, dans la MÊME écriture — aucun état intermédiaire ne le montre assis
  // à une place dont il s'est déjà éloigné. Scène sans assise → aucun delta (même référence).
  const debout = get().party.length ? releaseSeat(scene, { kind: 'groupe', rang: RANG_MENEUR }) : scene;
  set(debout === scene ? { partyPos: pt } : { partyPos: pt, scene: debout });
  // CAP DU GROUPE le long du pas (écrivain unique) — `orienterSelonLeChemin` reste la couture des caps
  // INDIVIDUELS du combat. DELTA NUL : un pas qui ne change que l'ÉTAGE (escalier, `z` seul) ne
  // touche pas au regard ; `facingToward` y rendrait son défaut sud et claquerait la vue.
  if (from.x !== pt.x || from.y !== pt.y) set((s) => ({ facing: poserCapDuGroupe(s.facing, facingToward(from, pt, echelleDe(scene))) }));
  bus.emit(EVT.SCENE_DIRTY);
  const meneur = meneurDuMonde(get());
  if (meneur && !memeCase(from, pt)) applyZoneCrossings(get, set, meneur, from, [pt]);
  if (get().partyPos !== pt) return true; // le Test d'une barrière l'a ramené, ou l'y tient. VDM 27 l.122-129
  if (meneur && !memeCase(from, pt)) emettreLeDeplacement(get, set, meneur);
  eprouverLeSeuil(get, set, scene, [from, pt]);
  eclairerLesPassages(get, set);
  checkTriggers(get, set, marche ? from : undefined);
  // Déplacement-puis-interaction : l'interaction s'ouvre à la case D'ARRIVÉE du plan qui l'a
  // armée (`pendingInteract.at`), jamais à une adjacence croisée en chemin — le chemin vers l'abord
  // d'une place passe par des cases voisines du meuble qui ne SONT pas cet abord.
  const pi = get().pendingInteract;
  if (pi) {
    const target = scene.entities.find((e) => e.id === pi.id);
    if (!target) set(refermer('pendingInteract'));
    else if (memeCase(pt, pi.at)) {
      set(refermer('pendingInteract'));
      // Ce que l'arrivée a ouvert (`checkTriggers`) tient la main : l'interaction armée tombe.
      if (!marcheOuverte(get())) return true;
      // L'offre VISÉE au clic si le décor n'en portait qu'une ; sinon l'arbitrage de proximité
      // (relevage, unique offre recalculée à l'arrivée) — à N offres, la pastille les sert.
      if (pi.actionId) get().jouerAction(pi.id, pi.actionId);
      else get().interagirAvecLEntite(pi.id);
    }
  }
  return true;
}

/** Le pas `i` d'un chemin du groupe : un saut quand il franchit plus d'une case, sinon un pas de marche ; au déplacement
 *  libre, où un pas va droit aussi loin qu'il peut, toujours une marche. */
export const gesteDuPas = (scene: Scene, chemin: readonly Pt[], i: number): { verbe: 'sauter'; args: [readonly Pt[], number] } | { verbe: 'deplacerLeGroupe'; args: [Pt] } =>
  scene.deplacement !== 'libre' && chebyshev(chemin[i], chemin[i - 1]) > 1 ? { verbe: 'sauter', args: [chemin, i] } : { verbe: 'deplacerLeGroupe', args: [chemin[i]] };

/** Le chemin se marche-t-il de bout en bout : chaque pas un saut (`gesteDuPas`), ou un pas de marche
 *  (`dUnPas`) sur un sol nu ou l'un des `sols` du groupe ? Un chemin du pathfinder peut emprunter ce que la marche ne joue pas (nage, escalade). */
export const cheminMarchable = (scene: Scene, chemin: readonly Pt[], cat: Catalogue = catalogueDuProcessus(), sols?: MoveEnv['swim']): boolean =>
  chemin.every((p, i) => i === 0 || gesteDuPas(scene, chemin, i).verbe === 'sauter' || dUnPas(scene, chemin[i - 1], p, cat, sols));

/** La marche du groupe est-elle ouverte : en exploration, hors dialogue, aucune fenêtre ne tenant la main
 *  (`surfaceTientLaMain`, #4123). La garde de tout pas du groupe (`pasDeLaMarche`, `avancerDUnPas`), de la marche tenue de
 *  l'écran et de son aperçu au survol. */
export const marcheOuverte = (s: Pick<Jeu, 'mode' | 'dialogue'> & ArbiterState): boolean => s.mode === 'exploration' && !s.dialogue && !surfaceTientLaMain(s);

/** Le pas d'une case du groupe vers `dest` : refusé (`MOVE_BLOCKED`) sans case, sinon le meneur glisse d'une case par
 *  l'anim de marche (`ANIM_MOVE`) et le groupe s'y pose (`deplacerLeGroupe`). Rend `false` au refus. */
function faireLePas(s: JeuDuNoyau, dest: Pt | null): boolean {
  if (!dest) { bus.emit(EVT.MOVE_BLOCKED, {}); return false; }
  const leader = meneurDuMonde(s);
  if (leader) bus.emit(EVT.ANIM_MOVE, { id: leader.id, path: [s.partyPos, dest] });
  s.deplacerLeGroupe(dest);
  return true;
}

/** Le pas `i` d'une marche du groupe sur `chemin`, dans la scène `sceneId`, s'il se joue encore (`gesteDuPas`) : le
 *  groupe explore cette scène, hors dialogue (`marcheOuverte`), depuis la case d'avant, et le pas passe sa garde (`pasDuGroupe`) ; un saut
 *  se garde lui-même. `null` : la marche s'arrête. La garde de `marcherLeChemin`. */
export function pasDeLaMarche(s: Pick<Jeu, 'mode' | 'dialogue' | 'scene' | 'partyPos' | 'party'> & Partial<CatalogueDeLaPartie>, sceneId: string, chemin: readonly Pt[], i: number): ReturnType<typeof gesteDuPas> | null {
  if (!marcheOuverte(s) || !s.scene || s.scene.id !== sceneId || i >= chemin.length || !memeCase(s.partyPos, chemin[i - 1])) return null;
  const pas = gesteDuPas(s.scene, chemin, i);
  return pas.verbe === 'sauter' || pasDuGroupe(s, chemin[i]) ? pas : null;
}

/** La marche du groupe sur `chemin`, en une passe, pas à pas, sauts compris (`pasDeLaMarche`) : elle s'arrête au premier
 *  pas qui ne se joue plus (porte refermée, déclencheur, saut à Test). Le meneur glisse ensuite le long du chemin
 *  réellement parcouru (`ANIM_MOVE`), tant que le groupe est encore dans la scène où il a marché. */
export function marcherLeChemin(get: Get, chemin: readonly Pt[]): void {
  const depart = get();
  if (!depart.scene) return;
  const sceneId = depart.scene.id;
  const meneur = meneurDuMonde(depart);
  const parcouru: Pt[] = [depart.partyPos];
  for (let i = 1; ; i++) {
    const pas = pasDeLaMarche(get(), sceneId, chemin, i);
    if (!pas) break;
    const continuer = pas.verbe === 'sauter' ? get().sauter(...pas.args) : (get().deplacerLeGroupe(...pas.args), true);
    if (get().scene?.id !== sceneId || !memeCase(get().partyPos, chemin[i])) break;
    parcouru.push(chemin[i]);
    if (!continuer) break;
  }
  if (meneur && parcouru.length > 1 && get().scene?.id === sceneId) bus.emit(EVT.ANIM_MOVE, { id: meneur.id, path: parcouru });
}

/** L'accès s'actionne-t-il ? En combat tout battant (un passage n'en a pas), en exploration la porte fermée seule, un
 *  accès ouvert se franchissant en marchant ; une porte du bâti et des volets s'ouvrent et se ferment dans les deux. */
export const porteActionnable = (mode: Jeu['mode'], portail: Pick<RoomPortal, 'kind' | 'edge'> | PorteBatie | VoletsAuContact): boolean =>
  mode === 'battle' ? portail.kind !== 'passage' : mode === 'exploration' && (!('edge' in portail) || portail.kind === 'door-closed');

/** Les accès que le mobile du monde emprunte (`portalsForParty`, `portesBatiesAuContact`), et les volets qu'il touche
 *  (`voletsAuContact`) : depuis la case du groupe, en combat depuis celle de l'actif. */
export function portesDuMobile(s: Pick<Jeu, 'scene' | 'mode' | 'partyPos' | 'battle' | 'party'> & Partial<CatalogueDeLaPartie>): (RoomPortal | PorteBatie | VoletsAuContact)[] {
  const mains = s.mode === 'battle' ? [(s.battle && activeCombatant(s.battle)) ?? []].flat() : s.party;
  const depuis = s.mode === 'battle' ? (s.battle && activeCombatant(s.battle))?.pos : s.partyPos;
  return s.scene && depuis ? [...portalsForParty(s.scene, depuis, catalogueDu(s)), ...portesBatiesAuContact(s.scene, depuis, catalogueDu(s), Math.max(0, ...mains.map((c) => allongeDeLaPrise(c, 0, catalogueDu(s))))), ...voletsAuContact(s.scene, depuis)] : [];
}

/** Un accès du groupe : son genre, la place de son seuil que tient une zone, et les corps qu'il sépare du groupe. */
export interface AccesVers { id: IdDePorte; kind: RoomPortal['kind']; seuil: PoseDeZone; audela: string[] }

/** Les accès du groupe (`portesDuMobile`) que passe, chaque porte poussée, son plus court chemin vers l'un de `corps`. Le seuil est la case d'où
 *  le groupe y entre, ou l'ouverture d'une porte bâtie. VDM 12 l.211 ; valeur maison, #6925 */
export function accesVers(s: Pick<Jeu, 'scene' | 'mode' | 'partyPos' | 'battle' | 'party'> & Partial<CatalogueDeLaPartie>, corps: readonly { id: string; pos: Pt }[]): AccesVers[] {
  const { scene, partyPos, party } = s, cat = catalogueDu(s);
  if (!scene || !corps.length) return [];
  const poussees = sceneAuxPortesOuvertes(scene, cat);
  const vers = (par: Scene, pos: Pt): Pt[] | null => { const chemin = cheminsDuGroupe(par, partyPos, party, cat).vers(pos); return chemin && [partyPos, ...chemin]; };
  const longueur = (chemin: readonly Pt[]): number => chemin.reduce((n, p, i) => (i ? n + Math.hypot(p.x - chemin[i - 1].x, p.y - chemin[i - 1].y) : 0), 0);
  const la = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0);
  return portesDuMobile(s).flatMap((acces): AccesVers[] => {
    if ('volets' in acces) return [];
    const { id, kind, verrous } = acces;
    if ('edge' in acces) {
      const { edge, from, to, z } = acces;
      const ouverte = verrous ? setDoorOpen(poussees, edge.x, edge.y, edge.side, z, true) : poussees;
      const audela = corps.filter(({ pos }) => vers(ouverte, pos)?.some((p, i, chemin) => i > 0 && la(chemin[i - 1], from) && la(p, to)));
      return audela.length ? [{ id, kind, seuil: { centre: from, cases: [from] }, audela: audela.map((c) => c.id) }] : [];
    }
    const { porte } = acces;
    const [ouverte, fermee] = verrous ? [basculerLaPorteBatie(poussees, porte), poussees] : [poussees, basculerLaPorteBatie(poussees, porte)];
    const audela = corps.filter(({ pos }) => {
      const [par, sans] = [vers(ouverte, pos), vers(fermee, pos)];
      return par && (!sans || longueur(sans) > longueur(par));
    });
    const { enScene } = reperesDuReleve(scene), [demi, centre] = [porte.largeur / 2, enScene({ x: porte.x, y: porte.z })];
    const bout = (n: number): Pt => ({ ...enScene({ x: porte.x - n * porte.nz, y: porte.z + n * porte.nx }), z: partyPos.z });
    const largeur = porteeEnCases(EPAISSEUR_D_UN_SEUIL_M, echelleDe(scene));
    const cases = [{ ...bout(-demi), forme: { kind: 'ligne' as const, longueur: porteeEnCases(porte.largeur, echelleDe(scene)), largeur }, vers: bout(demi) }];
    return audela.length ? [{ id, kind, seuil: { centre: { ...centre, z: partyPos.z }, cases }, audela: audela.map((c) => c.id) }] : [];
  });
}

/** Ce qui défend au siège d'actionner une porte : en combat, l'actif qu'il ne mène pas (`actifDuTour`) ; hors combat, une
 *  fenêtre qui tient la main (`surfaceTientLaMain`, #4123) ; `null` sinon.
 *  Sans coût : LDB 13 l.106 ; CRB 034 l.39. */
export function refusDeLaPorte(s: Jeu): RaisonDuRefus | null {
  if (s.mode !== 'battle' || !s.battle) return surfaceTientLaMain(s) ? { motif: 'mainTenue' } : null;
  const tour = actifDuTour(s, s.battle);
  return 'refus' in tour ? refusDuTour(tour) : null;
}

/** Ce qui défend au mobile du monde de manier des volets : en combat, une Action qu'il n'a plus à donner. MDG 56 l.168 */
export function refusDesVolets(s: Jeu & Partial<CatalogueDeLaPartie>): RaisonDuRefus | null {
  const actif = s.battle && activeCombatant(s.battle);
  return actif ? refusActionIndisponible(s.battle!, actif, catalogueDu(s)) ?? refusVerrouDAction(actif, catalogueDu(s)) ?? refusPriereImposee(actif) : null;
}

/** Les corps que porte une scène au déplacement libre : les combattants, hors combat le meneur, et les personnages que
 *  la bataille ne tient pas. */
export function corpsDuMonde(s: Jeu, scene: Scene, cat: Catalogue): CorpsEnPlace[] {
  const mpt = sceneMetresPerTile(scene);
  return [
    ...(s.battle ? corpsEnPlace(scene, s.battle.combatants, undefined, () => true, cat) : [{ p: s.partyPos, rayonM: rayonDuCorps(meneurDuMonde(s) ?? {}, mpt, cat) }]),
    ...scene.entities.filter((e) => e.kind === 'personnage' && !inBattleId(s.battle, e.id))
      .map((e) => ({ p: { ...e.pos, z: e.z ?? 0 }, rayonM: rayonDeLEntite(e, mpt, cat) })),
  ];
}

/** Le geste qu'ouvre l'activation d'un accès. */
export type GesteDuPortail = { verbe: 'actionnerLaPorte'; args: [IdDePorte, MoyenDOuverture?] } | { verbe: 'cliquerLaCase'; args: [Pt] };

/** Le geste qui actionne la porte `id`, ou l'ouvre par le moyen `moyen`. */
export const gesteDeLaPorte = (id: IdDePorte, moyen?: MoyenDOuverture) => ({ verbe: 'actionnerLaPorte' as const, args: (moyen ? [id, moyen] : [id]) as [IdDePorte, MoyenDOuverture?] });

/** Ceux dont le groupe joue les moyens sur un verrou : les siens, en combat le héros actif seul. */
const ouvreursDuGroupe = (s: Jeu): readonly Combatant[] => {
  if (!s.battle) return s.party;
  const actif = activeCombatant(s.battle);
  return actif?.camp === 'groupe' ? [actif] : [];
};

/** Les moyens offerts sur la porte tenue fermée `portail` (`moyensDOuverture`), vides sans verrou mis : en combat, l'Action de l'actif
 *  prise ne laisse que la clé et la rune de son graveur. LDB 09 l.168 ; LDB 13 l.106 ; DPG 34 l.301 */
export function moyensDeLaPorte(s: Jeu & Partial<CatalogueDeLaPartie>, portail: Pick<RoomPortal, 'verrous'>): MoyenDOuverture[] {
  if (!s.scene || !portail.verrous) return [];
  const { battle } = s, ouvreurs = ouvreursDuGroupe(s);
  const moyens = moyensDOuverture(s.scene, portail.verrous, ouvreurs, !!battle, catalogueDu(s));
  return battle && (battle.acted || !ouvreurs.every((c) => aUneActionADonner(battle, c))) ? moyens.filter((m) => m === 'cle' || m === 'graveur') : moyens;
}

/** Le geste qu'ouvre l'activation d'un accès : l'actionner s'il s'actionne (`porteActionnable`), sinon, la marche
 *  ouverte (`marcheOuverte`), marcher jusqu'à sa case d'en face ; `null` en dialogue ou sans scène. */
export function gesteDuPortail(s: Pick<Jeu, 'mode' | 'dialogue' | 'scene'>, portail: RoomPortal): GesteDuPortail | null {
  if (s.dialogue || !s.scene) return null;
  if (porteActionnable(s.mode, portail)) return gesteDeLaPorte(portail.id);
  return marcheOuverte(s) ? { verbe: 'cliquerLaCase', args: [portail.to] } : null;
}

/** Refus du verbe `designerLeMeneur` pour le héros `heroId`. PUR. #4530 */
export function refusDeDesignerLeMeneur({ battle, party }: Pick<Jeu, 'battle' | 'party'>, heroId: string): RaisonDuRefus | null {
  if (battle) return { motif: 'meneurEnCombat' };
  const heros = party.find((h) => h.id === heroId);
  if (!heros) return { motif: 'herosAbsentDuGroupe' };
  return estDebout(heros) ? null : { motif: 'meneurPasDebout', qui: nomDe(heros) };
}

/** Les actions que `creerActionsDeMarche` joue. */
export interface ActionsDeMarche {
  /** Place un membre vivant de la compagnie du groupe dans la formation d'entrée, ou retire la consigne (#4990). */
  affecterAuRang: (membreId: IdDeMembre, rang: 'devant' | 'derriere' | null) => void;
  /** Ouvre ou ferme la porte d'un accès que le mobile du monde emprunte, ou les volets qu'il touche, d'une Action (`portesDuMobile`) : en combat toute porte,
   *  en exploration une porte fermée, ou toute porte du bâti d'une scène au déplacement libre ; tenue par un verrou,
   *  elle ne cède qu'au `moyen` offert (`moyensDeLaPorte`). Rend `true` si la porte a bougé ou si le moyen se joue. */
  actionnerLaPorte: (porte: IdDePorte, moyen?: MoyenDOuverture) => boolean;
  /** POV : pivote le REGARD du meneur d'un cran de 45° (+1 = horaire/droite, -1 = anti-horaire/gauche) —
   *  aucun déplacement (donc pas de réorientation par `orienterSelonLeChemin`). */
  pivoterLeGroupe: (turn: 1 | -1) => void;
  /** Désigne `heroId` meneur commun du groupe hors combat (`meneurChoisi`, lu par `meneurDuMonde`), au siège du monde
   *  (`ownsGroupDecision`, #4530). Refus DIT en combat, d'un autre siège, d'un héros hors du groupe ou qui n'est pas debout. */
  designerLeMeneur: (heroId: IdDeHeros) => void;
  /** POV : un pas RELATIF au cap du meneur (avance/recul/pas latéral) — cap monde = regard tourné de
   *  0/2/4/6 crans (90° par cadran), case d'arrivée via `povStepDest`. Le regard est préservé pour tout
   *  pas ≠ avant (un pas latéral/arrière ne réoriente pas le meneur). */
  avancerDUnPas: (rel: PasRelatif) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  affecterAuRang: { classe: 'invité', qui: 'arg0' },
  actionnerLaPorte: {
    classe: 'invité', qui: (s, siege) => (s.battle ? null : siege === worldSeat(s)),
  },
  pivoterLeGroupe: { classe: 'monde', sujets: [] },
  designerLeMeneur: { classe: 'monde', sujets: [0] },
  avancerDUnPas: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDeMarche>;

export function creerActionsDeMarche(get: Get, set: Set) {
  return {
    deplacerLeGroupe: (pt) => {
      const etat = get();
      if (!etat.scene || etat.mode !== 'exploration') return;
      if (!pasDuGroupe(etat, pt)) {
        const etage = pasAutour(etat.scene, etat.partyPos, etat.catalogue, solsDuGroupe(etat.scene, etat.partyPos, etat.party, etat.catalogue)).find((n) => n.x === pt.x && n.y === pt.y);
        return void refuserGeste(get, set, etage ? { motif: 'autreEtage', etage: etage.z ?? 0 } : { motif: 'horsDePas' });
      }
      poserLeGroupe(get, set, pt, true);
    },
    affecterAuRang: (membreId, rang) => {
      const etat = get();
      if (etat.battle) return void refuserGesteDuSiege(get, set, { motif: 'formationAvantLeCombat' });
      if (!membresDeLaCompagnieDuGroupe(etat).some((h) => h.id === membreId && !h.dead)) return void refuserGesteDuSiege(get, set, { motif: 'herosVivantAttendu' });
      set((s) => ecrireActeur(s, membreId, (h) => ({ ...h, rangDeCombat: rang ?? undefined })));
    },
    designerLeMeneur: (heroId) => {
      const refus = refusDeDesignerLeMeneur(get(), heroId);
      if (refus) return void refuserGeste(get, set, refus);
      if (get().meneurChoisi !== heroId) set({ meneurChoisi: heroId });
    },
    pivoterLeGroupe: (turn) => {
      if (!meneurDuMonde(get())) return; // groupe vide : personne à faire pivoter
      // Pivot du regard SEUL (aucun déplacement → pas de réorientation par `orienterSelonLeChemin`). ±1 cran = 45°.
      set((s) => ({ facing: poserCapDuGroupe(s.facing, rotateDir8(capDuGroupe(s) ?? 'S', turn)) }));
    },
    avancerDUnPas: (rel) => {
      const s = get();
      if (!marcheOuverte(s)) return;
      const scene = s.scene;
      if (!scene || !meneurDuMonde(s)) return;
      const cur = capDuGroupe(s) ?? 'S';
      // Cap MONDE du pas = regard tourné de 0/2/4/6 crans (2 crans = 90° par cadran relatif).
      const worldDir = rotateDir8(cur, { avant: 0, droite: 2, arriere: 4, gauche: 6 }[rel]);
      if (!faireLePas(s, povStepDest(scene, s.partyPos, worldDir, s.catalogue, solsDuGroupe(scene, s.partyPos, s.party, s.catalogue)))) return;
      // Un pas ≠ avant ne doit pas tourner le regard : `deplacerLeGroupe` a posé le cap du groupe le long du
      // pas → on restaure le cap d'origine (l'avance, elle, aligne naturellement regard et déplacement).
      if (rel !== 'avant') set((st) => ({ facing: poserCapDuGroupe(st.facing, cur) }));
    },
    sauter: (chemin, indice) => {
      const { scene, partyPos, party, catalogue } = get();
      const cur = chemin[indice];
      if (!scene || !marcheOuverte(get()) || !cur) return false;
      // Le saut part de la case du groupe, vers un atterrissage que le pathfinder offrirait. LDB 15 l.76 ; CRB 032 l.39
      if (indice < 1 || !memeCase(chemin[indice - 1], partyPos)) {
        refuserGeste(get, set, { motif: 'sautHorsDeLaCaseDuGroupe' });
        return false;
      }
      if (!atterrissagesDeSaut(scene, partyPos, optionsDeCheminDuGroupe(scene, partyPos, party, catalogue), catalogue).some((a) => memeCase(a, cur))) {
        refuserGeste(get, set, { motif: 'aucunSautVersLaCase' });
        return false;
      }
      // Élan = pas contigus en ligne droite menant au décollage.
      const jdx = Math.sign(cur.x - partyPos.x), jdy = Math.sign(cur.y - partyPos.y);
      let runUp = 0;
      for (let k = indice - 1; k > 0; k--) {
        const a = chemin[k], b = chemin[k - 1];
        if (Math.sign(a.x - b.x) === jdx && Math.sign(a.y - b.y) === jdy && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1) runUp++;
        else break;
      }
      const plan = planJump(scene, partyPos, cur, mouvementDuGroupe(party, catalogue), runUp, catalogue, undefined, rattrapeurDuSaut(party.filter((c) => niMortNiATerre(c) && c !== meneurDeboutDuMonde(get())), catalogue));
      if (plan.kind === 'none') {
        refuserGeste(get, set, { motif: 'sansReceptionDuSaut' });
        return false;
      }
      if (!poserLeGroupe(get, set, cur)) return false;
      if (plan.kind !== 'test') return true;
      jouerFlowEntier(runFlow(get, set, plan.flow));
      return false;
    },
    actionnerLaPorte: (porte, moyen) => {
      const { scene, battle, mode, dialogue, catalogue } = get();
      if (dialogue || !scene) return false;
      const refus = refusDeLaPorte(get());
      if (refus) { refuserGeste(get, set, refus); return false; }
      const portail = portesDuMobile(get()).find((p) => p.id === porte);
      if (!portail) { refuserGeste(get, set, { motif: 'accesHorsDePortee' }); return false; }
      if (!porteActionnable(mode, portail)) {
        if (mode === 'exploration') refuserGeste(get, set, { motif: 'accesDejaOuvert' });
        return false;
      }
      if ('volets' in portail) {
        const empeche = refusDesVolets(get());
        if (empeche) { refuserGeste(get, set, empeche); return false; }
        set({ scene: basculerLesVolets(scene, portail.volets) });
        const actif = battle && activeCombatant(battle);
        if (actif) payerLesActions(get, set, [actif.id], undefined);
        bus.emit(EVT.SCENE_DIRTY);
        return true;
      }
      if (portail.verrous || moyen) {
        if (!portail.verrous || !moyen || !moyensDeLaPorte(get(), portail).includes(moyen)) {
          refuserGeste(get, set, { motif: portail.verrous ? 'porteVerrouillee' : 'porteSansVerrou' });
          return false;
        }
        ouvrirParMoyen(get, set, portail.verrous.cle, moyen, ouvreursDuGroupe(get()));
        return true;
      }
      if (!('edge' in portail) && !espaceDeLaScene(scene, catalogue).courseLibre(portail.porte, corpsDuMonde(get(), scene, catalogue))) {
        refuserGeste(get, set, { motif: 'corpsDansLaPorte' });
        return false;
      }
      set({ scene: 'edge' in portail ? toggleDoorIn(scene, portail.edge.x, portail.edge.y, portail.edge.side, portail.z) : basculerLaPorteBatie(scene, portail.porte) });
      bus.emit(EVT.SCENE_DIRTY);
      return true;
    },
  } satisfies FabriqueDuNoyau;
}
