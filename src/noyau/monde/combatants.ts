/**
 * RECHERCHE d'un combattant par id — les primitives partagées (`docs/primitives.md`) : `actorIn`
 * (combat OU groupe), `inBattleId` (en combat seulement), et leur jumelle d'écriture `ecrireActeur`,
 * qui rend un patch d'état sans jamais l'appliquer. Fonctions pures de l'état.
 *
 * Module VOLONTAIREMENT LÉGER (patron `targetingHolder`, #1054) : le type de l'état seulement.
 * `netOwnership` ne demande que « qui est ce combattant ? » ; or `combatOrParty` importe
 * `targetingModes` pour son affordance de clic, donc le moteur de combat — chaîne runtime LOURDE. Ces
 * primitives descendent donc ici, et la dépendance va du LOURD vers le LÉGER : `combatOrParty`
 * consomme ce module, jamais l'inverse.
 */
import { catalogueDu } from '../../engine/catalogueDu';
import { isOutOfAction } from '../../engine/poseDesEtats';
import type { Combatant } from '../../engine/types';
import type { Possession, PossessionVivante } from '../../engine/possession';
import type { BattleState } from '../etatDeBataille';
import type { EtatDeJeu, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { CascadeStep } from '../pendings/cascade';
import type { Dir8 } from '../../geometry/dir8';
import type { Pt } from './path';
import { tablesPosees } from '../tablesPosees';
import { herosPlaces } from '../compagnies';
import { ecrireLeCorpsDeLaBete, estNeeEnPersonnage, estVivante, partageLaCorruption } from '../../engine/possession';
import { entreeDeFait, type FaitApplique } from '../../engine/faits';
import type { EntreeDuJournal } from '../../engine/journal';
import { garanti } from '../../lib/garanti';
import { memoParIdentite } from '../../lib/memoParIdentite';
import {
  compagnieDeLaPlace,
  effectifDeLaCompagnie,
  effectifDesVoyageurs,
  membreSoumisALEntretien,
  placeDuHeros,
  possessionLaOuEstLeGroupe,
  possessionQuiPorte,
  type VoyageursDuTrajet,
  placeDuPorteur,
} from '../compagnies';
import type { IdDeCompagnie } from '../designations';
import { decorVise } from './decorVise';
import { ciblesDesLancements } from '../etapeDIncantation';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Le report de fin de rencontre est-il fait (`battle.over`, posé après `finalizeBattle`) ? #4860 */
export function apresLeReport(s: Pick<Jeu, 'battle'>): boolean {
  return !!s.battle?.over;
}

/** Les combattants où se cherche un acteur, choisis par l'état : la file de combat, les fiches d'une course (`fichesDeLaCourse`) et les membres du bord hébergés (`pnjsHeberges`) ; après le report
 *  (`apresLeReport`), les héros placés (`herosPlaces`, #5252) et les combattants de la
 *  file hors d'eux (par id), une bête ou un serviteur possédé par sa projection (`acteurApresLeReport`, #7465 ; #6536) ; hors combat, le groupe,
 *  les combattants de la série d'attaques subies (`combattantsDeLaSerie`), les fiches d'une course, les PNJ de scène
 *  hébergés (`pnjsHeberges`), les bêtes qui y agissent (`betesActrices`) et la coque du trajet que vise un lancement (`ciblesDesLancements`) ; le décor qu'il vise (`decorVise`), partout. Le groupe seul se lit par `groupeEnJeu` ;
 *  `porteurParId` y ajoute les héros hors de la file. #4860 #7465 */
export function acteursEnJeu(s: Partial<Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'compagnieDuGroupe' | 'detenus' | 'serieSubie' | 'sequence' | 'pnjsHeberges' | 'pendingCascade' | 'suspendedCascades' | 'possessions' | 'travelPlan' | 'scene'> & CatalogueDeLaPartie>): readonly Combatant[] {
  const party = s.party ?? [];
  const cibles = ciblesDesLancements(s), vises = cibles.flatMap((id) => decorVise(s.scene, id, catalogueDu(s)) ?? []);
  if (!s.battle) {
    const coque = s.travelPlan?.vehicle;
    return [...party, ...combattantsDeLaSerie(s), ...fichesDeLaCourse(s), ...(s.pnjsHeberges ?? []).map((h) => h.fiche), ...betesActrices(s), ...(coque && cibles.includes(coque.id) ? [coque] : []), ...vises];
  }
  if (!s.battle.over) {
    const deLaCourse = fichesDeLaCourse(s);
    const duBord = (s.pnjsHeberges ?? []).flatMap((h) => (h.sceneId === undefined ? [h.fiche] : []));
    return deLaCourse.length || duBord.length || vises.length ? [...s.battle.combatants, ...deLaCourse, ...duBord, ...vises] : s.battle.combatants;
  }
  const places = herosPlaces({ party, compagnies: s.compagnies ?? [], detenus: s.detenus ?? [] });
  const ids = new Set(places.map((h) => h.id));
  const { battle, possessions = [], catalogue } = s;
  return [...places, ...battle.combatants.filter((c) => !ids.has(c.id)).map((c) => acteurApresLeReport({ battle, possessions, catalogue }, c))];
}

/** Ceux qui se tiennent sur le terrain, lus à leur case : la file de combat, report fait ou non, le groupe hors d'elle. Qui en écrit un
 *  passe par son acteur (`actorIn`), sa copie de place après le report. #4879 */
export const surLeTerrain = (s: { readonly battle?: FilePosee | null; readonly party?: readonly Combatant[] }): readonly Combatant[] => s.battle?.combatants ?? s.party ?? [];

/** Ceux sur qui un Sort peut tenir : les acteurs en jeu (`acteursEnJeu`) et la coque du trajet. LDB 46 l.122, l.161 */
export function porteursDeSorts(s: Parameters<typeof acteursEnJeu>[0]): readonly Combatant[] {
  const acteurs = acteursEnJeu(s);
  const coque = s.travelPlan?.vehicle;
  return !coque || acteurs.some((c) => c.id === coque.id) ? acteurs : [...acteurs, coque];
}

/** Ce que devient le combattant `c` de la file après le report : une bête ou un serviteur possédé se lit par sa projection
 *  (`laBeteEnJeu`), hors du jeu si sa possession est détruite depuis ; tout autre, une bête morte au combat comprise, reste
 *  `c`. #4860 #7465 */
function acteurApresLeReport(s: Pick<Jeu, 'battle' | 'possessions'> & Partial<CatalogueDeLaPartie>, c: Combatant): Combatant {
  const p = possessionEnJeu(s, c.id);
  return !p || !estVivante(p) || c.dead ? c : laBeteEnJeu(s, p);
}

/** La bête ou le serviteur `p` : sa copie de la file jusqu'au report (`apresLeReport`), sa projection sinon. #4860 #7465 */
export function laBeteEnJeu(s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, p: PossessionVivante): Combatant {
  return (apresLeReport(s) ? undefined : inBattleId(s.battle, p.uid)) ?? tablesPosees().projeterLaBeteHorsRencontre(p, catalogueDu(s));
}

/** Les bêtes et les serviteurs des `possessions`, et l'uid des bêtes nées en Personnage (`estNeeEnPersonnage`). MyEdO/game#5982 */
const betesPossedees = memoParIdentite((possessions: readonly Possession[]) => {
  const betes = possessions.filter(estVivante);
  return { betes, nees: new Set(betes.filter(estNeeEnPersonnage).map((p) => p.uid)) };
});

/** Hors combat, les bêtes et serviteurs possédés parmi les acteurs, chacun par sa projection : les bêtes nées en Personnage
 *  qui accompagnent le groupe (`betesHorsRencontre`), et ceux que vise un lancement (`ciblesDesLancements`). ADE3 70 l.11-15 ; VDM 12 l.149 */
export function betesActrices(s: Parameters<typeof acteursEnJeu>[0]): Combatant[] {
  const { party, possessions, compagnies, compagnieDuGroupe, detenus = [], catalogue } = s;
  if (!possessions?.length) return [];
  const { betes, nees } = betesPossedees(possessions);
  const cibles = ciblesDesLancements(s);
  const visees = betes.filter((p) => cibles.includes(p.uid));
  const suivent = nees.size && party && compagnies && compagnieDuGroupe !== undefined
    ? betesHorsRencontre({ battle: null, party, possessions, compagnies, compagnieDuGroupe, detenus, catalogue }).filter((c) => nees.has(c.id)) : [];
  return [...suivent, ...visees.filter((p) => !suivent.some((c) => c.id === p.uid)).map((p) => tablesPosees().projeterLaBeteHorsRencontre(p, catalogueDu(s)))];
}

/** Les membres vivants du groupe engagé (`party`), damnés exclus (LDB 19 l.89), lus dans `acteursEnJeu` : en combat comme après le report, jamais une
 *  réserve ni l'adversaire. La source unique du « groupe » d'un Effet ou d'un Test de scène. MyEdO/game#5204 */
export function groupeEnJeu(s: Partial<Pick<Jeu, 'battle' | 'compagnies' | 'detenus' | 'serieSubie' | 'sequence' | 'pnjsHeberges'>> & Pick<Jeu, 'party'>): Combatant[] {
  const engages = new Set(s.party.map((h) => h.id));
  return acteursEnJeu(s).filter((c) => engages.has(c.id) && !c.dead && !c.damned);
}

/** Acteur d'une action joueur résolu dans le bon ensemble (`acteursEnJeu`). */
export function actorIn(state: Parameters<typeof acteursEnJeu>[0], id: string): Combatant | undefined {
  return acteursEnJeu(state).find((c) => c.id === id);
}

/** Les adversaires qu'héberge la poursuite en cours, sans porteur ailleurs (`CampsDePoursuite.fiches`). LDB 15 l.92 */
export function fichesDeLaCourse(s: Partial<Pick<Jeu, 'sequence'>>): Combatant[] {
  const p = s.sequence?.chargeUtile;
  return (p && 'fuyards' in p && p.fiches) || [];
}

/** Les combattants qu'HÉBERGE la série d'attaques subies (`serieSubie`), hors du groupe : lus par `acteursEnJeu`.
 *  MDG 79 l.65 */
export function combattantsDeLaSerie(s: Partial<Pick<Jeu, 'serieSubie'>>): Combatant[] {
  return s.serieSubie ? [s.serieSubie.assaillant, ...(s.serieSubie.membre ? [s.serieSubie.membre.combattant] : [])] : [];
}

/**
 * ÉCRITURE d'un acteur par id, jumelle d'`actorIn` (#2312) : `transformer` s'applique à la copie du
 * groupe (`party`), à celle d'une réserve de compagnie (#5251), à celle d'une geôle ET, en combat, à celle de la file de combat (`battle.combatants`). Rend le patch
 * d'état, que l'appelant compose dans SON `set`. `qui` : un id, ou une liste d'ids. Seuls le groupe, la file ou la compagnie qui porte un
 * id visé et, en eux, le membre visé sont des objets neufs : tout autre membre, et le groupe, la file ou la compagnie sans id visé, gardent le
 * leur (`transitionDuJeu`).
 * `transformer` s'applique à CHAQUE copie : il ne tire aucun dé — un dé se tire AVANT, sur l'acteur lu,
 * et entre dans la transformation comme une valeur. Il ne mute pas la copie reçue. Le seul effet de bord
 * admis est une AFFECTATION idempotente (un message, un verdict) : chaque copie y écrit la même valeur.
 */
export function ecrireActeur(
  state: Pick<Jeu, 'party' | 'battle' | 'compagnies' | 'detenus'>,
  qui: string | readonly string[],
  transformer: (c: Combatant) => Combatant,
): Pick<Jeu, 'party' | 'compagnies' | 'detenus'> & Partial<Pick<Jeu, 'battle'>> {
  const ids = new Set(typeof qui === 'string' ? [qui] : qui);
  const vise = (c: Combatant): boolean => ids.has(c.id);
  const patch = (liste: Combatant[]): Combatant[] => (liste.some(vise) ? liste.map((c) => (vise(c) ? transformer(c) : c)) : liste);
  const b = state.battle;
  const visee = (c: Jeu['compagnies'][number]) => c.reserve.some((m) => ids.has(m.heros.id));
  return {
    party: patch(state.party),
    compagnies: state.compagnies.some(visee)
      ? state.compagnies.map((c) => (visee(c) ? { ...c, reserve: c.reserve.map((m) => (ids.has(m.heros.id) ? { ...m, heros: transformer(m.heros) } : m)) } : c))
      : state.compagnies,
    detenus: state.detenus.some((d) => ids.has(d.heros.id)) ? state.detenus.map((d) => (ids.has(d.heros.id) ? { ...d, heros: transformer(d.heros) } : d)) : state.detenus,
    ...(b?.combatants.some(vise) ? { battle: { ...b, combatants: patch(b.combatants) } } : {}),
  };
}

/** Le patch d'état où chaque porteur `qui` est réécrit par `transformer` : un héros par `ecrireActeur`, une bête ou un serviteur possédé
 *  dans sa possession, depuis sa projection (`laBeteEnJeu`, `ecrireLeCorpsDeLaBete`), que `transformer` ne mute pas, et,
 *  jusqu'au report (`apresLeReport`), dans sa copie de la file. #6145 ; #7465 */
export function ecrireLePorteur(
  s: Parameters<typeof ecrireActeur>[0] & Pick<Jeu, 'possessions'> & Partial<CatalogueDeLaPartie>,
  qui: string | readonly string[],
  transformer: (c: Combatant) => Combatant,
): Partial<Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'battle' | 'possessions'>> {
  const ids = typeof qui === 'string' ? [qui] : qui;
  const betes = new Set(s.possessions.flatMap((p) => (estVivante(p) && ids.includes(p.uid) ? [p.uid] : [])));
  const acteurs = ids.filter((id) => !betes.has(id) || (!apresLeReport(s) && inBattleId(s.battle, id)));
  return {
    ...(acteurs.length ? ecrireActeur(s, acteurs, transformer) : {}),
    ...(betes.size ? { possessions: s.possessions.map((p) => (estVivante(p) && betes.has(p.uid) ? ecrireLeCorpsDeLaBete(p, transformer(laBeteEnJeu(s, p)), catalogueDu(s)) : p)) } : {}),
  };
}

/** La file de combat, lue sans l'écrire. */
export type FilePosee = Readonly<Record<'combatants', readonly Combatant[]>>;

/**
 * Combattant EN COMBAT (`battle.combatants`) par id — distinct d'`actorIn` (combat OU groupe).
 * `battle` prend le type du champ `Jeu['battle']` (nullable) : la plupart des call-sites tiennent
 * déjà un `battle` non-null en main (narrowed en amont), mais accepter le nullable rend la migration
 * mécanique (`inBattleId(battle, id)` remplace `battle.combatants.find(...)` sans changer les gardes
 * d'appel) plutôt que d'imposer un narrowing supplémentaire à chaque site. `id` accepte aussi
 * `undefined` (plusieurs sites cherchent un id OPTIONNEL, ex. `sourceId?`) — même repli honnête que
 * `.find` sur une valeur absente : ne matche jamais, retourne `undefined`.
 */
export function inBattleId(battle: FilePosee | null, id: string | undefined): Combatant | undefined {
  return id == null ? undefined : battle?.combatants.find((c) => c.id === id);
}

/** Le combat en cours, qui y mène l'étape `step`, et l'adversaire que fige son opposition ou que son `meta` nomme. */
export function duelDeLEtape(s: Pick<Jeu, 'battle'>, step: Pick<CascadeStep, 'id' | 'kind' | 'actorId' | 'meta'>): { battle: BattleState; mover: Combatant; foe: Combatant } {
  const battle = garanti(s.battle, step.id, 'combat de l’étape');
  return {
    battle,
    mover: garanti(inBattleId(battle, step.actorId), step.id, 'meneur de l’étape'),
    foe: garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? step.meta?.adversaire as string | undefined), step.id, 'adversaire de l’étape'),
  };
}

/** Le combattant `id` tient-il le Turn courant de `battle` ? */
export const tientLeTour = (battle: Pick<BattleState, 'order' | 'turn'> | null | undefined, id: string | null | undefined): battle is BattleState =>
  !!battle && battle.order[battle.turn] === id;

/** `id` a-t-il déjà eu son tour ce Round : rangé avant l'actif dans l'ordre d'Initiative. LDB 13 l.23 */
export const aAgiCeRound = (battle: Pick<BattleState, 'order' | 'turn'>, id: string): boolean => {
  const rang = battle.order.indexOf(id);
  return rang >= 0 && rang < battle.turn;
};

/** Les corps du couple de `c` en combat, `c` en tête : lui seul, ou avec sa monture s'il est cavalier, son cavalier s'il
 *  est monture chevauchée. LDB 14 l.177 ; CRB 032 l.53 */
export function corpsDuCouple(battle: Pick<BattleState, 'combatants'> | null, c: Combatant): Combatant[] {
  const partenaire = inBattleId(battle, c.mountId ?? c.riderId);
  return partenaire ? [c, partenaire] : [c];
}

/** Est-il tenu au-dessus d'un autre (`ActiveEffect.suspendu`), qu'il suit ? VDM 27 l.65 */
export const estSuspendu = (c: Combatant, parId?: string): boolean =>
  !!c.activeEffects?.some(({ suspendu }) => suspendu?.attire && (parId === undefined || suspendu.parId === parId));

/** Les corps que `c` emmène où il va, `c` en tête : son couple (`corpsDuCouple`) et ceux que l'un d'eux tient au-dessus de lui
 *  (`estSuspendu`). LDB 14 l.177 ; VDM 27 l.65 */
export function corpsEntraines(battle: Pick<BattleState, 'combatants'> | null, c: Combatant): Combatant[] {
  const couple = corpsDuCouple(battle, c);
  return [...couple, ...(battle?.combatants ?? []).filter((x) => !couple.includes(x) && couple.some((k) => estSuspendu(x, k.id)))];
}

/** Chaque combattant une fois par id : ceux de la bataille d'abord, tels qu'`acteursEnJeu` les rend, puis les porteurs de
 *  `hors` hors de la bataille. */
export function avecLaBataille(s: Parameters<typeof acteursEnJeu>[0], hors: readonly Combatant[]): Combatant[] {
  const engages = new Set(s.battle?.combatants.map((c) => c.id));
  return [...acteursEnJeu(s).filter((c) => engages.has(c.id)), ...hors.filter((h) => !engages.has(h.id))];
}

/**
 * Le porteur d'un dé, résolu par ID dans TOUT l'univers de jeu : les acteurs en jeu (`acteursEnJeu`), les héros placés
 * (`placeDuHeros` : groupe, réserve de toute compagnie, geôle), les réservistes suivis d'abord par leur index
 * (`membreSoumisALEntretien`, MyEdO/game#5302), les PNJ de scène hébergés et, en combat comme hors combat, les bêtes et serviteurs
 * suivis (`betesSuivies`), une bête liée comprise où qu'elle soit, puis les bêtes d'un passage payé (`TravelPlan.attelage`).
 * DISTINCT d'`actorIn`, qui s'en tient aux acteurs en jeu : un héros du
 * groupe resté HORS de la file d'un combat ouvert (allié laissé hors de la file, héros non engagé) y est
 * introuvable, et un porteur introuvable ne se surface pas — son dé se résoudrait d'office alors
 * qu'un siège le tient. La possession, elle, ne connaît pas cette frontière : `net.ownership` est
 * keyée par id, sans égard au combat en cours.
 *
 * EXPORTÉ (#1426) pour la porte des jets (`rollSeam`), qui résout les MÊMES porteurs : l'acteur d'une
 * requête (`buildMonoStep`) et le porteur d'une rangée de bande (`rowSurfacee`). Possession, surface
 * et valeur d'un dé ne peuvent pas répondre depuis deux univers différents.
 */
export function porteurParId(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, id: string): Combatant | undefined {
  return actorIn(s, id) ?? membreSoumisALEntretien(s, id)?.heros ?? placeDuHeros(s, id)?.heros
    ?? s.pnjsHeberges?.find((h) => h.fiche.id === id)?.fiche
    ?? betesSuivies(s).find((c) => c.id === id) ?? s.travelPlan?.attelage?.find((b) => b.id === id);
}

/** Le propriétaire de la possession `id`, où qu'il soit placé, pour les emplacements de carrière et les sorts que sa bête
 *  tient de lui (`skillSlots`, `verdictApprentissage`) ; sans Compétence ni sort s'il n'a plus de place, `undefined` pour un
 *  porteur qui n'est la possession de personne. ADE3 72 l.35 ; VDM 82 l.104 */
export function maitreDuPorteur(s: Pick<Jeu, 'party' | 'compagnies' | 'detenus' | 'possessions'>, id: string): Pick<Combatant, 'skills' | 'spells' | 'careerLevel'> | undefined {
  const possession = possessionEnJeu(s, id);
  return possession && (placeDuHeros(s, possession.ownerId)?.heros ?? { skills: [] });
}

/** Le héros `id`, qui n'est pas en scène, ou le propriétaire de la bête `id` (`placeDuPorteur`), est-il d'une autre
 *  compagnie que celle du groupe, en réserve ou détenu ? MyEdO/game#5251 ; MyEdO/game#7420 ; #7726 */
export function estMembreHorsGroupe(s: Parameters<typeof actorIn>[0] & Parameters<typeof placeDuPorteur>[0] & Pick<Jeu, 'compagnieDuGroupe'>, id: string): boolean {
  const place = actorIn(s, id) ? undefined : placeDuPorteur(s, id);
  return !!place && compagnieDeLaPlace(s, place) !== s.compagnieDuGroupe;
}

/** La minute jusqu'où le héros ou la bête `id` a vécu chez son joueur (`Compagnie.vecu`). MyEdO/game#5325 */
export function minuteVecue(s: Jeu, id: string): number | undefined {
  const place = placeDuPorteur(s, id);
  return place && s.compagnies.find((c) => c.id === compagnieDeLaPlace(s, place))?.vecu?.minute;
}

/** Les entrées des faits `faits`, chacune nommée par le porteur de sa cible (`porteurParId`). */
export const entreesDesFaits = (s: Jeu, faits: readonly FaitApplique[]): EntreeDuJournal[] =>
  faits.map((f) => entreeDeFait(garanti(porteurParId(s, f.cible), f.cible, 'cible d’un fait appliqué'), f));

/** Hors combat, les bêtes et serviteurs possédés des `voyageurs` (`betesALEntretien`) : le repos les compte avec les héros. LDB 18 l.294 ;
 *  #4804 ; #6144 */
export function betesHorsRencontre(s: Pick<Jeu, 'battle' | 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet = 'groupe'): Combatant[] {
  return s.battle ? [] : betesALEntretien(s, voyageurs);
}

/** CRB 038 l.13+27. Les bêtes et serviteurs qui accompagnent les `voyageurs`, chacun par `laBeteEnJeu` : ceux d'un propriétaire
 *  engagé au groupe, là où est le groupe (`possessionLaOuEstLeGroupe` : avec lui, au lieu où il se tient, ou à bord d'un
 *  hôte qui l'est), ou ceux d'un propriétaire de l'effectif d'une compagnie (`effectifDesVoyageurs`), là où est cette
 *  compagnie. En rencontre comme hors d'elle.
 *  MyEdO/game#7127 ; #6536 ; #7465 */
export function betesALEntretien(s: Parameters<typeof betesHorsRencontre>[0], voyageurs: VoyageursDuTrajet = 'groupe'): Combatant[] {
  const proprietaires = new Set(effectifDesVoyageurs(s, voyageurs).map((h) => h.id));
  const compagnie = voyageurs === 'groupe' ? s.compagnieDuGroupe : voyageurs.compagnie;
  const betes = s.possessions.filter((p): p is PossessionVivante => estVivante(p) && proprietaires.has(p.ownerId) && possessionLaOuEstLeGroupe(s, p, compagnie));
  return betes.map((p) => laBeteEnJeu(s, p));
}

/** Les vivants que la propriété lie à `c`, où qu'ils soient, en combat comme hors combat : le propriétaire de la bête `c`, ou
 *  les bêtes du héros `c`, restreints aux bêtes que `lie` retient ; jamais les autres bêtes d'un même propriétaire.
 *  Lecture UNIQUE de l'autre bout du lien d'un familier. ADE3 70 l.45-47 */
export function autresDuLien(s: Jeu & Partial<CatalogueDeLaPartie>, c: Pick<Combatant, 'id'>, lie: (p: Possession & { nature: 'bete' }) => boolean = () => true): Combatant[] {
  const possession = possessionEnJeu(s, c.id);
  const ids = s.possessions.flatMap((p) =>
    (p.nature === 'bete' && (possession ? p === possession : p.ownerId === c.id && !p.destroyed) && lie(p) ? [possession ? p.ownerId : p.uid] : []));
  return ids.flatMap((id) => {
    const autre = porteurParId(s, id);
    return autre && !autre.dead ? [autre] : [];
  });
}

/** Une bête ou un serviteur que l'entretien suit : son corps en jeu (`laBeteEnJeu`), et la possession qui dit où elle est
 *  (`possessionQuiPorte`), elle-même ou l'hôte qui la porte. */
export interface BeteEntretenue { heros: Combatant; possession: PossessionVivante; porteuse: Possession }

/** Les bêtes et serviteurs que l'entretien suit, chacun une fois, en rencontre comme hors d'elle, leur propriétaire placé
 *  (`placeDuHeros`) : déposés à un lieu, ou avec un maître qu'il suit lui-même, engagé au groupe, en réserve (`membreSoumisALEntretien`) ou détenu. AA 66 l.9 ; LDB 20 l.12-13 ;
 *  #7726 ; #6307 */
export function betesEntretenues(s: Parameters<typeof betesHorsRencontre>[0] & Pick<Jeu, 'tourDeCampagne' | 'travelPlan'>): BeteEntretenue[] {
  return s.possessions.flatMap((possession) => {
    const porteuse = estVivante(possession) ? possessionQuiPorte(s, possession) : undefined;
    if (!estVivante(possession) || !porteuse || !placeDuHeros(s, possession.ownerId)) return [];
    const place = placeDuHeros(s, porteuse.ownerId);
    const suivie = porteuse.location.kind === 'au-lieu' || (!!place && (place.ou !== 'reserve' || !!membreSoumisALEntretien(s, porteuse.ownerId)));
    return suivie ? [{ heros: laBeteEnJeu(s, possession), possession, porteuse }] : [];
  });
}

/** Les bêtes et serviteurs que l'entretien suit (`betesEntretenues`), puis, où qu'ils soient, les bêtes qu'un lien expose avec leur propriétaire
 *  (`partageLaCorruption`, ADE3 70 l.45, distance maison), les morts que le balayage doit constater
 *  (`constaterLesMisesHorsDeCombat`) et, après le report, ceux de la file : ceux qu'un porteur résout (`porteurParId`) et dont
 *  `touchActors` écrit le corps. MyEdO/game#7127 */
export function betesSuivies(s: Parameters<typeof betesHorsRencontre>[0] & Pick<Jeu, 'tourDeCampagne' | 'travelPlan'>): Combatant[] {
  const entretenues = betesEntretenues(s);
  const ids = new Set(entretenues.map(({ possession }) => possession.uid));
  const reportee = (p: Possession) => apresLeReport(s) && !p.destroyed && !!inBattleId(s.battle, p.uid);
  const morteAConstater = (p: PossessionVivante) => !!p.corps?.dead && !p.corps.mortNotifiee;
  const autres = s.possessions.filter((p): p is PossessionVivante => estVivante(p) && !ids.has(p.uid) && ((p.nature === 'bete' && partageLaCorruption(p, catalogueDu(s))) || morteAConstater(p) || reportee(p)));
  return [...entretenues.map(({ heros }) => heros), ...autres.map((p) => laBeteEnJeu(s, p))];
}

/** Les porteurs de la compagnie `compagnie` : hors rencontre, ses membres (`effectifDeLaCompagnie`), puis les bêtes et serviteurs qui la
 *  suivent (`betesHorsRencontre`), ceux du groupe pour la compagnie du groupe ; en rencontre, les héros du groupe et
 *  leurs bêtes et serviteurs en jeu. Ceux qu'expose une feuille `porteurs` portée par un de ses membres. Lustria 87 l.51 ;
 *  MyEdO/game#7127 */
export function porteursDeLaCompagnie(s: Pick<Jeu, 'battle' | 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie): Combatant[] {
  if (!s.battle) return [...effectifDeLaCompagnie(s, compagnie), ...betesHorsRencontre(s, compagnie === s.compagnieDuGroupe ? 'groupe' : { compagnie })];
  const duGroupe = (id: string) => s.party.some((h) => h.id === id);
  return acteursEnJeu(s).filter((c) => duGroupe(c.id) || s.possessions.some((p) => p.uid === c.id && estVivante(p) && duGroupe(p.ownerId)));
}

/** Les porteurs du groupe (`porteursDeLaCompagnie` de la compagnie du groupe) : les patients de l'infirmerie. LDB 09 l.519 ;
 *  MyEdO/game#5251 ; #6145 */
export const porteursDuGroupe = (s: Parameters<typeof porteursDeLaCompagnie>[0]): Combatant[] => porteursDeLaCompagnie(s, s.compagnieDuGroupe);

/** Le registre des possessions où chaque bête ou serviteur suivi (`betesSuivies`) hors de la file, ou reportée d'elle, a repris
 *  l'état de corps de sa projection (`ecrireLeCorpsDeLaBete`), et garde cette projection (`laBeteHorsRencontre`) ; le même tableau si aucune n'a bougé. Écrit par
 *  `touchActors`. #4804 #6143 #7726 */
export function possessionsDesBetesTouchees(s: Pick<Jeu, 'battle' | 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'travelPlan'> & Partial<CatalogueDeLaPartie>): Possession[] {
  const projections = new Map(betesSuivies(s).filter((c) => apresLeReport(s) || !inBattleId(s.battle, c.id)).map((c) => [c.id, c]));
  if (!projections.size) return s.possessions;
  const suivantes = s.possessions.map((p) => {
    const c = projections.get(p.uid);
    if (!c || !estVivante(p)) return p;
    const suivante = ecrireLeCorpsDeLaBete(p, c, catalogueDu(s));
    if (suivante !== p) tablesPosees().projeterLaBeteHorsRencontre(suivante, catalogueDu(s), c);
    return suivante;
  });
  return suivantes.some((p, i) => p !== s.possessions[i]) ? suivantes : s.possessions;
}

/** La possession du registre que le combattant `id` projette en rencontre (`Combatant.id === Possession.uid`, #621). */
export function possessionEnJeu(s: Pick<Jeu, 'possessions'>, id: string): Possession | undefined {
  return s.possessions.find((p) => p.uid === id);
}

/** `c` est-il un héros du groupe ou une de ses possessions en jeu (`possessionEnJeu`) ? Le groupe choisit sa monture
 *  hors combat (#4804). */
export function choisitSaMontureHorsCombat(s: Pick<Jeu, 'party' | 'possessions'>, c: Combatant): boolean {
  return s.party.some((h) => h.id === c.id) || !!possessionEnJeu(s, c.id);
}

/** Une rencontre est-elle engagée : une bataille, ou une série d'attaques subies (`serieSubie`, #3892) ? */
export function rencontreEngagee(s: Pick<Jeu, 'battle' | 'serieSubie'>): boolean {
  return !!(s.battle || s.serieSubie);
}

/** `a` et `b` sont-ils l'assaillant et la cible de la série d'attaques subies, que la série déclare au contact ?
 *  MDG 79 l.65 */
export function auContactDeLaSerie(s: Pick<Jeu, 'serieSubie'>, a: Combatant, b: Combatant): boolean {
  const serie = s.serieSubie;
  if (!serie) return false;
  const ids = new Set([a.id, b.id]);
  return ids.has(serie.assaillant.id) && ids.has(serie.cibleId) && a.id !== b.id;
}

/**
 * COQUE par id — un navire vit dans la file de COMBAT quand il se bat (2026-07-16, verbatim
 * utilisateur : « Les navires sont des combattants oui, c’est déjà le cas non ? », fiche
 * `.claude/memory/user-arbitrage-navires-combattants.md`), et dans le PLAN DE TRAJET pendant un voyage
 * (`travelPlan.vehicle`, la coque transitoire qui encaisse les incidents, et `travelPlan.aLEau`, celle qu'elle a mise à l'eau).
 * Ces hôtes sont les seuls : `actorIn` couvre le premier, le second est hors du groupe. Sert la reconstitution du
 * contexte d'une étape de cascade née d'un Critique de coque (`meta.hullId` → `OpsCtx.hull`).
 */
export function coqueParId(state: Jeu, id: string): Combatant | undefined {
  return actorIn(state, id) ?? [state.travelPlan?.vehicle, state.travelPlan?.aLEau].find((c) => c?.id === id);
}

/**
 * DEBOUT : le héros tient encore sur ses jambes. Composé du canonique du moteur `isOutOfAction`
 * (`engine/poseDesEtats.ts`, qui attrape mort, `outOfRencontre` et l'État Inconscient) et des Blessures
 * restantes — un héros à 0 Blessure reste EN JEU (À Terre, LDB 18 l.15) mais ne marche plus. Une
 * seconde définition de « hors d'action » ferait mener, pivoter et grimper un Inconscient. Prédicat
 * CANONIQUE de l'ÉLECTION DU MENEUR. Garde : `src/hero-debout-guard.test.ts`.
 */
export function estDebout(h: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !isOutOfAction(h, cat) && h.wounds.current > 0;
}

/**
 * ÉQUIPAGE APTE : la POPULATION des postes de bord (barre, rame, rôle d'équipage, moteur), hors
 * d'action exclus (`isOutOfAction`, LDB 16 l.113 ; MDG 72 l.34). Population, pas élection : qui MÈNE
 * un Test se désigne par la porte du Test de groupe (`candidatsDuTest`, `noyau/rollSeam.ts`).
 */
export function equipageApte(party: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return party.filter((h) => !isOutOfAction(h, cat));
}

/**
 * NI MORT NI À TERRE (0 Blessure, LDB 18 l.15) — la population que mesure la PORTÉE DE SAUT du groupe
 * hors combat. Distincte d'`estDebout`, qui exclut en plus l'Inconscient : là, c'est l'élection du
 * meneur qui refuse un corps incapable de mener. Ici, un Inconscient porté compte encore : population
 * non sourcée, #1879.
 */
export function niMortNiATerre(h: Combatant): boolean {
  return !h.dead && h.wounds.current > 0;
}

/**
 * MENEUR du groupe hors combat : le héros désigné par le siège du monde (`meneurChoisi`) s'il est du groupe et debout,
 * sinon le premier héros debout, à défaut le premier du roster. Lu par le jeton de groupe, la caméra, le regard, l'assise,
 * le cap d'entrée de scène et les lampes portées (`noyau/visionState.ts` `sceneLightSources`). #1362, #4530. PRIVÉ : les
 * appelants passent par `meneurDuMonde`.
 */
function partyLeaderOf({ party, meneurChoisi }: MondeDuMeneur, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const choisi = meneurChoisi === null ? undefined : party.find((h) => h.id === meneurChoisi);
  return (choisi && estDebout(choisi, cat) ? choisi : undefined) ?? party.find((h) => estDebout(h, cat)) ?? party[0];
}

/**
 * MENEUR DEBOUT — le même meneur, mais SANS le dernier repli sur le premier du roster : rend
 * `undefined` quand le groupe entier est à terre. Pour les gestes que seul un héros valide peut
 * accomplir (escalade, chute volontaire, enjambée d'une croisée), qui refusent plutôt que de les faire accomplir par un
 * corps à terre. PRIVÉ : les appelants passent par `meneurDeboutDuMonde`.
 */
function partyLeaderDeboutOf(monde: MondeDuMeneur, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const meneur = partyLeaderOf(monde, cat);
  return meneur && estDebout(meneur, cat) ? meneur : undefined;
}

/**
 * La part de `Jeu` que l'élection du meneur consomme, et la SEULE : le groupe et le meneur désigné.
 * Signature la plus ÉTROITE qui suffise.
 */
export type MondeDuMeneur = Pick<Jeu, 'party' | 'meneurChoisi'>;

/** MENEUR du monde, lu sur l'ÉTAT — signature de tous les lecteurs. */
export function meneurDuMonde(monde: MondeDuMeneur, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return partyLeaderOf(monde, cat);
}

/** MENEUR DEBOUT du monde, lu sur l'ÉTAT — même meneur, sans le dernier repli (cf. `partyLeaderDeboutOf`). */
export function meneurDeboutDuMonde(monde: MondeDuMeneur, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return partyLeaderDeboutOf(monde, cat);
}

/**
 * CLÉ du cap de GROUPE dans la table `facing`. Le groupe est UN sujet de cap, comme une coque : son
 * jeton d'exploration le porte en `capKey` (`partyTokenOf`). Le cap n'est
 * donc keyé par AUCUN héros — aucune mutation du roster (Blessure,
 * Inconscience, ajout, remplacement, retrait) ne peut le désynchroniser. Préfixée `__` comme tout
 * sujet non-combattant : aucun id de héros ne la collisionne.
 */
export const CAP_GROUPE = '__party';

/**
 * CAP D'EXPLORATION, lu sur l'état : l'orientation du regard du groupe, ou `null` si aucune n'a
 * encore été posée (avant toute entrée de scène). Les lecteurs du regard hors combat passent par ici
 * — vue subjective, pivot, pas relatif, jeton du groupe. PUR.
 */
export function capDuGroupe(monde: Pick<Jeu, 'facing'>): Dir8 | null {
  return monde.facing[CAP_GROUPE] ?? null;
}

/** Les cases où se tient le groupe, couche comprise : chaque héros posé en combat, sinon la case du groupe. PUR. */
export function casesDuGroupe(monde: Pick<Jeu, 'battle' | 'partyPos'>): Pt[] {
  if (!monde.battle) return [{ ...monde.partyPos }];
  return monde.battle.combatants.flatMap((c) => (c.camp === 'groupe' && c.pos ? [{ x: c.pos.x, y: c.pos.y, z: c.pos.z ?? 0 }] : []));
}

/**
 * CAP D'EXPLORATION posé : hors combat, l'orientation du regard est UNE valeur du GROUPE, stockée
 * SOUS `CAP_GROUPE` et nulle part ailleurs. ÉCRIVAIN UNIQUE du cap d'exploration — entrée de scène,
 * marche, pivot, pas relatif et assise passent par ici ; `orienterVers`/`orienterSelonLeChemin` restent la couture
 * des caps INDIVIDUELS du combat. Les caps des combattants et des coques présents dans la table sont
 * conservés tels quels. PUR : rend la table suivante.
 */
export function poserCapDuGroupe(facing: Record<string, Dir8>, cap: Dir8): Record<string, Dir8> {
  return { ...facing, [CAP_GROUPE]: cap };
}
