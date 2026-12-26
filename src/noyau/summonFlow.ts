/**
 * Invocation de créatures en combat (champ `SpellSpec.summon`) — Nécromancie (« Réanimation »,
 * « Relever les morts »), Ulric (« Hurlement du loup »), Démonologie (« Manifestation de Démon
 * mineur »), Chaos (« Déchirer l'Aethyr »)…
 *
 * La créature est tirée du bestiaire (`spawnEnemy`), placée sur une case libre de la zone visée ou près du lanceur,
 * insérée dans l'initiative (juste après le lanceur) et marquée `Combatant.summon`. Elle combat
 * dans le camp du lanceur (`camp`, par défaut) — donc CONTRÔLÉE comme un membre du groupe
 * si le lanceur est un héros (`kind: 'heros'`), ou pilotée par l'IA s'il est un ennemi — ou bien
 * HOSTILE (`camp: 'adverse'` — démons « pas sous votre contrôle »). Elle se dissipe au
 * franchissement de Round une fois sa durée écoulée, ou si le lanceur tombe (`despawnIfCasterDown`,
 * minions morts-vivants liés au sorcier).
 */
import type { Combatant } from '../engine/types';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { PorteurDeFiche } from '../engine/statblock';
import type { BattleState, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { pointDeCase, type Pt, tileKey } from './monde/path';
import type { Scene, SceneEntity } from './monde/scene';
import { corpsEnPlace, occupied, placesEnCercles, tientDebout } from './monde/combatGeometry';
import { auContact, footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { actorIn, inBattleId } from './monde/combatants';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { bus, EVT } from './bus';
import { garderLesFichesDesPnj, retirerDeSaScene } from './combatPlacement';
import { addEntity } from './sceneEdit';
import { GRAPPLE_SOURCE, sortirDeLOrdre } from './combatFlow';
import { placerLeCouple, spawnEnemy, traitsDeLIndividu } from './monde/spawn';
import { posesOctroyees } from '../engine/traitOctroye';
import { effectiveMovement } from '../engine/encumbrance';
import { areGrappling, peutEtreEmpoigne } from '../engine/grapple';
import { reglesDEmpoignade } from '../data/schemas/catalogue/documentsDeCombat';
import { engage } from '../engine/engagement';
import { grantTrait } from '../engine/grantedTraits';
import { applyOps, resolveFormula, type GameOp } from '../engine/ops';
import { TIME_COST } from '../engine/timeCost';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { entreeEnPresence, sourceDuLot, type Applique } from '../engine/faits';
import { indiceSurLeProfil, slBonus, valeurAuDR, valeurSansTirage, type DrsDuCtx } from '../engine/formule';
import { suspendSource } from '../engine/suspension';
import { isOutOfAction, poserLEtat, sortirDeLaRencontre } from '../engine/conditions';
import { chebyshev, distanceEntre, enUnites } from '../engine/grid';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { mirrorPools } from '../engine/advantagePool';
import { nomDe } from '../engine/nom';
import { campOf } from '../engine/relations';
import { entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { sourceSansDe } from './rollSeam';
import { bienDuHeros } from './bourseFlow';
import { feuxDuDecor } from './feuDuDecor';
import { discTiles } from './monde/zones';
import { aguerrirLesRecrues } from './marques';
import { sourdsALAppel } from './personnel';

/** Descripteur d'invocation = la charge utile de l'op `summon` du Flow (donnée éditable du sort) ;
 *  le discriminant `op` est superflu pour cette fonction dédiée → l'op complète s'assigne quand même. */
type Summon = Omit<Extract<GameOp, { op: 'summon' }>, 'op'>;
/** Ce qu'`applySummon` invoque : l'op `summon` (réf. du bestiaire), ou la fiche d'un défunt qui se
 *  reconstitue (`ScheduledRespawn`, #1882), le premier à la place et sous l'id de ce défunt s'il est encore en bataille. */
export type Invocation = Summon | (Omit<Summon, 'creature'> & { porteur: PorteurDeFiche; blessures?: number });

/** Cases d'ancrage LIBRES autour de `center`, en anneaux croissants (≤8), sur l'ÉTAGE de `center` (z-aware, #802) : chaque
 *  case de l'empreinte de `pose` (`footprintN`, LDB 15 l.12) y tient debout (`tientDebout` : marchable, joignable à pied
 *  depuis `center`), parmi les cases `dans` (clés `x,y,z`) quand elles sont données, hors de toute empreinte en bataille et
 *  des empreintes déjà rendues. Le premier anneau est celui des voisines de `center`, ou `center` même (`premierAnneau` 0). Au déplacement libre, `placesEnCercles`. Un lanceur posé sur un chemin de ronde `z>0` invoque sur SON étage, jamais au sol en contrebas. */
export function freeTilesNear(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, center: Pt, n: number, pose: Parameters<typeof footprintN>[0], cat: Catalogue, dans?: ReadonlySet<string>, premierAnneau = 1): Pt[] {
  if (scene.deplacement === 'libre') {
    const corps = corpsEnPlace(scene, battle.combatants, () => true, cat);
    return placesEnCercles(scene, center, Array.from({ length: n }, () => rayonDuCorps(pose, sceneMetresPerTile(scene), cat)), corps, cat);
  }
  const blocked = occupied(scene, battle, '__summon-placement__', cat); // un id ⇒ toutes les empreintes bloquent
  const z = center.z ?? 0;
  const cote = footprintN(pose, cat);
  const debout = tientDebout(scene, center, blocked, cat);
  const out: Pt[] = [];
  for (let r = premierAnneau; r <= 8 && out.length < n; r++)
    for (let dy = -r; dy <= r && out.length < n; dy++)
      for (let dx = -r; dx <= r && out.length < n; dx++) {
        const x = center.x + dx, y = center.y + dy;
        if (chebyshev({ x, y }, center) !== r) continue; // seulement l'anneau de rayon r
        const cases = footprintTiles({ x, y }, cote);
        if (!cases.every((t) => debout(t.x, t.y) && (!dans || dans.has(`${t.x},${t.y},${z}`)))) continue;
        for (const t of cases) blocked.add(tileKey(t.x, t.y, z));
        out.push(pointDeCase(x, y, z));
      }
  return out;
}

function insertAfter(order: string[], afterId: string | undefined, id: string): void {
  const i = afterId === undefined ? -1 : order.indexOf(afterId);
  if (i >= 0) order.splice(i + 1, 0, id);
  else order.push(id); // sans place nommée dans l'ordre → le combattant agit en fin de Round
}

/** Inscrit `c` en bataille : parmi les combattants, dans l'ordre du Round courant ET dans l'ordre canonique d'où repart
 *  chaque Round (`baseOrder`, `advanceTurn`), juste après `apresId` (en fin d'ordre sans lui), puis dans la réserve
 *  d'Avantage de son camp (AA 11 l.11-13). Mute la bataille. L'invocation et l'outillage de recette l'appellent. */
export function inscrireEnBataille(battle: BattleState, c: Combatant, apresId?: string): void {
  // `baseOrder` peut être LE MÊME tableau que `order` en début de combat : dédoublé, sinon les deux insertions
  // frapperaient le même tableau et l'id y serait DEUX fois (doublon dans l'initiative → clés React en double).
  if (!battle.baseOrder || battle.baseOrder === battle.order) battle.baseOrder = [...battle.order];
  battle.combatants.push(c);
  insertAfter(battle.baseOrder, apresId, c.id);
  insertAfter(battle.order, apresId, c.id);
  if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]);
}

export interface SummonOpts extends DrsDuCtx {
  /** Durée du Sort en Rounds (null = pas d'expiration par Round — « Jusqu'à l'aube », etc.). */
  rounds?: number | null;
  /** Sa fin à l'horloge (`gameTime`). */
  jusqua?: number;
  /** Libellé du Sort (journal de dissipation). */
  label?: string;
  /** Id du sort source (absent pour un death-spawn de trait). */
  spellId?: string;
  /** Centre de la zone visée du Sort, ou case de sa cible ; absent, la place du lanceur. LDB 50 l.94, l.106 ; EDOC 13 l.443 */
  centre?: Pt;
  /** Celui que vise l'op : la créature qui `empoigne` arrive à son contact et le tient. VDM 11 l.504 */
  cible?: Combatant;
}

/** Le `kind` de ce que `caster` invoque au camp `camp`, le sien sans lui. */
export function kindDeLInvoque(caster: Pick<Combatant, 'kind' | 'activeEffects'>, camp: Invocation['camp']): Combatant['kind'] {
  const sien = campOf(caster);
  const adverse = camp === 'adverse';
  if (camp === 'neutre' || (sien === 'neutre' && !adverse)) return 'pnj';
  return (sien === 'groupe') === adverse ? 'ennemi' : 'heros';
}

/**
 * Invoque la/les créature(s) de `summon` dans la zone visée, au contact de la cible qu'elles empoignent, ou près du lanceur : mute la bataille (combattants et ordre) et rend l'entrée en
 * rencontre de chacune, sous le sort qui l'invoque ; les gens d'un poste de l'établissement du héros viennent moins nombreux
 * de tous ceux qui n'y répondent pas (`sourdsALAppel`), et ses recrues répondront au suivant (`aguerrirLesRecrues`). Hors rencontre, chacune se pose dans la scène, près du
 * groupe (`poserEnScene`) ; sans scène ni case libre, rien n'est posé et l'entrée le dit. DSLF 060 l.49
 */
export function applySummon(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const porteur: PorteurDeFiche = 'porteur' in summon ? summon.porteur : { ref: summon.creature.id };
  const { battle, scene, catalogue: cat, forgerUnId, gameTime } = get();
  const invoque = 'porteur' in summon ? nomDe(caster) : refLabel('creatures', summon.creature, undefined, cat);
  const poste = 'poste' in summon ? summon.poste : undefined;
  const bien = poste && bienDuHeros(get(), caster.id, poste.sorte.id);
  const manque = poste ? (bien ? sourdsALAppel(get(), bien, poste.id) : Infinity) : 0;
  const parDR = summon.countPerSL && { ...summon.countPerSL, amount: valeurAuDR(summon.countPerSL.amount, caster, opts, cat) };
  const count = Math.max(0, resolveFormula(summon.count, caster, undefined, undefined, undefined, undefined, undefined, opts, cat) + slBonus(opts, parDR) - manque);
  if (poste && bien && battle) aguerrirLesRecrues(get, set, bien, poste.id);
  if (count === 0) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque })];
  const centre = opts.centre ?? (battle ? caster.pos : get().partyPos);
  if (!scene || !centre || (!battle && 'porteur' in summon)) {
    return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  }
  const borne = summon.laisse;
  const [feu] = borne?.autour === 'feu' ? feuxDuDecor(scene, discTiles(centre, 1, centre.z, echelleDe(scene)), true, cat) : [];
  if (borne?.autour === 'feu' && !feu) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) })];
  const kind = kindDeLInvoque(caster, summon.camp);
  const base = battle?.combatants.length;
  // SWC 06 l.89
  const defunt = battle && 'porteur' in summon ? inBattleId(battle, caster.id) : undefined;
  const proie = battle && summon.empoigne && opts.cible?.pos && opts.cible.id !== caster.id && peutEtreEmpoigne(opts.cible) ? opts.cible : undefined;
  const caracteristiquesFixees = Object.fromEntries(Object.entries(summon.caracteristiques ?? {}).map(([k, f]) => [k, valeurSansTirage(f, caster, cat)]));
  const invoquer = (i: number): Combatant => {
    const revient = i === 0 ? defunt : undefined;
    const id = revient?.id ?? (battle ? `summon-${caster.id}-${battle.round}-${base! + i}-${i}` : forgerUnId('invocation'));
    const c = spawnEnemy(porteur, id, undefined, sourceSansDe, { caracteristiquesFixees }, cat);
    if (revient) c.label = revient.label;
    c.kind = kind;
    if (summon.conduite === 'soi') c.aiControlled = true;
    if (summon.size) c.size = summon.size;
    if (summon.mouvement) c.movement = effectiveMovement(caster, cat);
    const poses = (summon.addTraits ?? []).flatMap(({ indicePerSL, ...trait }) => posesOctroyees({ trait, indicePerSL }, c, [], opts, cat));
    for (const t of traitsDeLIndividu(poses, { id, indice: indiceSurLeProfil(c, cat) }, sourceSansDe, { dejaPortes: c.traits }, cat)) grantTrait(c, t, undefined, cat);
    if ('blessures' in summon && summon.blessures !== undefined) c.wounds.current = Math.min(c.wounds.max, summon.blessures);
    return c;
  };
  const premier = invoquer(0);
  const enPlace = battle ?? pnjsEnPlace(get());
  const tiles = proie?.pos ? freeTilesNear(scene, enPlace, proie.pos, count, premier, cat)
    : freeTilesNear(scene, enPlace, centre, count, premier, cat, undefined, opts.centre ? 0 : undefined);
  const fin = opts.jusqua ?? (!battle && opts.rounds != null ? gameTime + opts.rounds * TIME_COST.combatRound : undefined);
  const venues: EntreeDuJournal[] = [];
  const source = sourceDuLot({ ...(opts.spellId ? { source: { kind: 'sort', id: opts.spellId } } : {}), ...(opts.label ? { label: opts.label } : {}) });
  const entrer = (c: Combatant): EntreeDuJournal[] =>
    [entreeEnPresence(c, 'porteur' in summon ? 'reconstitution' : 'invocation', source), ...(summon.etats ?? []).flatMap((etat) => poserLEtat(c, etat, 1, cat, { auteur: caster.id, source }))];
  tiles.forEach((pos, i) => {
    const c = i === 0 ? premier : invoquer(i);
    c.pos = pos;
    if (battle && defunt && i === 0) {
      battle.combatants[battle.combatants.indexOf(defunt)] = c;
      venues.push(...entrer(c));
      return;
    }
    const laisse = borne && {
      metres: valeurSansTirage(borne.metres, caster, cat), ...(borne.autour === 'lanceur' ? {} : { centre: feu ? { ...feu.pos } : pos }),
      ...(borne.sursis === undefined ? {} : { sursis: Math.max(1, valeurSansTirage(borne.sursis, c, cat)) }), ...(borne.retour ? { retour: borne.retour } : {}),
    };
    c.summon = {
      byId: caster.id,
      ...(opts.label ? { label: opts.label } : {}),
      ...(laisse ? { laisse } : {}),
      ...(laisse?.sursis === undefined && battle && opts.rounds != null && !summon.traitsSuspendus ? { expiresAtRound: battle.round + opts.rounds } : {}),
      ...(fin !== undefined && !summon.traitsSuspendus ? { expiresAtTime: fin } : {}),
      ...(summon.despawnIfCasterDown ? { despawnIfSummonerDown: true } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
      ...(summon.ciblesDistinctes ? { ciblesDistinctes: true as const } : {}),
      ...(poste && bien ? { poste: { bien, id: poste.id } } : {}),
      ...(proie ? { empoigne: proie.id } : {}),
    };
    for (const id of summon.traitsSuspendus ?? []) suspendSource(c, { category: 'traits', id }, opts.rounds != null ? { scale: 'rounds', left: opts.rounds } : { scale: 'permanent' }, opts.label ?? invoque);
    if (battle) inscrireEnBataille(battle, c, caster.id);
    else poserEnScene(get, set, c);
    if (proie) engage(c, proie);
    venues.push(...entrer(c));
    if (proie) venues.push(...applyOps(proie, reglesDEmpoignade(cat).init, { idNeuf: forgerUnId, caster: c, auteurId: c.id, source: GRAPPLE_SOURCE, catalogue: cat })); // LDB 14 l.159
  });
  if (battle) set({ battle: { ...battle } });
  return venues.length ? venues : [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) })];
}

/**
 * Dissipe les invocations expirées, au franchissement de Round ou à la fin d'une prise : durée écoulée (`round` a dépassé
 * `expiresAtRound`), lanceur hors de combat (`despawnIfSummonerDown`) OU cible de la prise libérée (`empoigne`, VDM 11 l.509). Chacune sort de la rencontre
 * (`sortirDeLaRencontre`, raison `finDInvocation`), puis quitte la bataille (combattants, et ordre par `sortirDeLOrdre`) ;
 * rend leurs faits. Une créature qui a passé une `laisse` à sursis y gagne d'abord ses Rounds. LDB 46 l.93 ; LDB 47 l.29 ; LDB 50 l.43, l.94, l.106 ; LDB 43 l.234 ; RM 48 l.435
 */
export function purgeExpiredSummons(get: Get, set: SetFn, battle: BattleState, round: number): EntreeDuJournal[] {
  const { catalogue: cat, scene, gameTime } = get();
  const echelle = echelleDe(scene);
  if (round > battle.round) for (const c of battle.combatants) {
    const { laisse, expiresAtRound } = c.summon ?? {};
    const centre = laisse?.centre ?? inBattleId(battle, c.summon?.byId)?.pos;
    if (laisse?.sursis === undefined || expiresAtRound !== undefined || !c.pos || !centre || distanceEntre(echelle, c.pos, centre) <= enUnites(laisse.metres, echelle, Math.floor)) continue;
    c.summon!.expiresAtRound = round + laisse.sursis;
  }
  return retirerLesInvocations(get, set, battle, (c) => {
    if (!c.summon) return false;
    if (c.summon.expiresAtRound != null && round >= c.summon.expiresAtRound) return true;
    if (c.summon.expiresAtTime !== undefined && gameTime >= c.summon.expiresAtTime) return true;
    if (c.summon.empoigne) {
      const proie = inBattleId(battle, c.summon.empoigne);
      if (!proie || !areGrappling(c, proie)) return true;
    }
    if (c.summon.despawnIfSummonerDown) {
      const s = inBattleId(battle, c.summon!.byId);
      if (!s || isOutOfAction(s, cat)) return true;
    }
    return false;
  });
}

/** À la fin de son Tour, l'invocation `c` que sa laisse ramène (`retour`) revient à la case libre la plus proche de son lanceur. VDM 10 l.400 */
export function ramenerAuLanceur(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const lanceur = c.summon?.laisse?.retour && inBattleId(battle, c.summon.byId);
  if (!battle || !scene || !lanceur || !lanceur.pos || !c.pos || auContact(scene, c, lanceur, cat)) return;
  const [pos] = freeTilesNear(scene, battle, lanceur.pos, 1, c, cat);
  if (!pos) return;
  placerLeCouple(battle, scene, c, pos, cat);
  bus.emit(EVT.ANIM_MOVE, { id: c.id, path: [{ ...pos }] });
  set({ battle: { ...battle } });
}

/** Les invocations posées dans la scène courante, hors celles que tient la rencontre en cours. LDB 46 l.93 */
export function invocationsEnScene(s: Pick<Jeu, 'battle' | 'scene' | 'fichesDesPnj'>): Combatant[] {
  return s.fichesDesPnj.flatMap(({ sceneId, fiche }) => (fiche.summon && sceneId === s.scene?.id && !enRencontre(s, fiche.id) ? [fiche] : []));
}

/** La rencontre en cours tient-elle l'invocation `id` ? Elle seule y met alors fin (`purgeExpiredSummons`). LDB 46 l.93 */
const enRencontre = ({ battle }: Pick<Jeu, 'battle'>, id: string): boolean => !!battle && !battle.over && !!inBattleId(battle, id);

/** L'invocation `c`, au sortir de la rencontre, reste-t-elle dans la scène : née d'un Sort ou bornée à l'horloge, sans échéance de
 *  Rounds ni prise qui la tienne ? LDB 46 l.93 ; VDM 02 l.428 ; EDOC 13 l.443 ; VDM 11 l.509 */
export const survitALaRencontre = ({ summon }: Pick<Combatant, 'summon'>): boolean =>
  !!summon && summon.expiresAtRound === undefined && !summon.empoigne && (summon.expiresAtTime !== undefined || summon.spellId !== undefined);

/** Les PNJ de la scène courante, hors rencontre, comme la recherche de cases libres les lit (`freeTilesNear`). */
const pnjsEnPlace = (s: Jeu): Pick<BattleState, 'combatants'> => ({ combatants: s.scene!.entities.flatMap((e) => ficheDuPnjDeScene(s, e.id, null) ?? []) });

/** Retire de la scène que le groupe quitte les invocations de son camp, hors celle que sa `laisse` tient au lieu, et rend le geste
 *  qui les pose près de lui dans la scène d'arrivée, à sa place même sans case libre. RM 48 l.435 */
export function emmenerLesInvocations(get: Get, set: SetFn): () => void {
  const { scene: quittee, catalogue: cat } = get();
  const suivantes = invocationsEnScene({ ...get(), battle: null }).filter((c) => campOf(c) === 'groupe' && !c.summon!.laisse?.centre);
  if (quittee) retirerDeSaScene(get, set, quittee.id, suivantes.map((c) => c.id));
  return () => {
    for (const c of suivantes) {
      const { scene, partyPos } = get();
      const [libre = partyPos] = freeTilesNear(scene!, pnjsEnPlace(get()), partyPos, 1, c, cat);
      poserEnScene(get, set, { ...compteursDeRencontreRemis(c, cat), pos: { ...libre } });
    }
  };
}

/** L'invocation `c` posée hors rencontre dans la scène courante : son entité, et sa fiche gardée, qui porte son lien au Sort. */
export function poserEnScene(get: Get, set: SetFn, c: Combatant): void {
  const { scene, catalogue } = get();
  const { x, y, z } = c.pos!;
  set({ scene: addEntity(scene!, { id: c.id, kind: 'personnage', creature: { id: c.creatureId! }, pos: { x, y } } as SceneEntity, z, catalogue) });
  garderLesFichesDesPnj(get, set, [c]);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Retire de leurs scènes, courante ou quittées, les invocations que `partie` désigne et rend leurs sorties. LDB 46 l.93, l.160 */
export function retirerLesInvocationsEnScene(get: Get, set: SetFn, partie: (c: Readonly<Combatant>) => boolean): EntreeDuJournal[] {
  const a: Applique = [];
  for (const { sceneId, fiche } of get().fichesDesPnj.filter((g) => partie(g.fiche) && !enRencontre(get(), g.fiche.id))) {
    sortirDeLaRencontre(structuredClone(fiche) as Combatant, 'finDInvocation', null, a, get().catalogue);
    retirerDeSaScene(get, set, sceneId, [fiche.id]);
  }
  return a;
}

/** Dissipe les invocations posées en scène à leur échéance (`expiresAtTime`), ou quand tombe le lanceur qui les tient
 *  (`despawnIfSummonerDown`). LDB 46 l.93 ; LDB 50 l.43 */
export function purgerLesInvocationsEnScene(get: Get, set: SetFn): void {
  const { gameTime, catalogue } = get();
  get().ecrireAuJournal(retirerLesInvocationsEnScene(get, set, ({ summon }) => {
    if (!summon) return false;
    if (summon.expiresAtTime !== undefined && gameTime >= summon.expiresAtTime) return true;
    const lanceur = summon.despawnIfSummonerDown ? actorIn(get(), summon.byId) : undefined;
    return !!lanceur && isOutOfAction(lanceur, catalogue);
  }));
}

/** Retire de `battle`, et de la scène où elles étaient posées, les invocations que `partie` désigne et rend leurs sorties. LDB 46 l.93, l.160 */
export function retirerLesInvocations(get: Get, set: SetFn, battle: BattleState, partie: (c: Combatant) => boolean): EntreeDuJournal[] {
  const cat = get().catalogue;
  const gone = battle.combatants.filter(partie);
  if (!gone.length) return [];
  const a: Applique = [];
  for (const c of gone) sortirDeLaRencontre(c, 'finDInvocation', null, a, cat);
  const goneIds = new Set(gone.map((c) => c.id));
  battle.combatants = battle.combatants.filter((c) => !goneIds.has(c.id));
  sortirDeLOrdre(get, set, battle, goneIds);
  retirerDeSaScene(get, set, get().scene?.id ?? '', [...goneIds]);
  return a;
}
