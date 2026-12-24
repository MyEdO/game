/**
 * Invocation de créatures en combat (champ `SpellSpec.summon`) — Nécromancie (« Réanimation »,
 * « Relever les morts »), Ulric (« Hurlement du loup »), Démonologie (« Manifestation de Démon
 * mineur »), Chaos (« Déchirer l'Aethyr »)…
 *
 * La créature est tirée du bestiaire (`spawnEnemy`), placée sur une case libre près du lanceur,
 * insérée dans l'initiative (juste après le lanceur) et marquée `Combatant.summon`. Elle combat
 * dans le camp du lanceur (`allyOfCaster`, par défaut) — donc CONTRÔLÉE comme un membre du groupe
 * si le lanceur est un héros (`kind: 'heros'`), ou pilotée par l'IA s'il est un ennemi — ou bien
 * HOSTILE (`allyOfCaster: false` — démons « pas sous votre contrôle »). Elle se dissipe au
 * franchissement de Round une fois sa durée écoulée, ou si le lanceur tombe (`despawnIfCasterDown`,
 * minions morts-vivants liés au sorcier).
 */
import type { Combatant } from '../engine/types';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { PorteurDeFiche } from '../engine/statblock';
import type { BattleState } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { pointDeCase, type Pt, tileKey } from './monde/path';
import { Scene } from './monde/scene';
import { corpsEnPlace, occupied, placesEnCercles, tientDebout } from './monde/combatGeometry';
import { footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { inBattleId } from './monde/combatants';
import { sortirDeLOrdre } from './combatFlow';
import { spawnEnemy, traitsDeLIndividu } from './monde/spawn';
import { grantTrait } from '../engine/grantedTraits';
import { resolveFormula, SERVITEUR_DIVIN, type Formula, type GameOp } from '../engine/ops';
import { culteDe, serviteurDe } from '../engine/magic';
import { ciblePsy } from '../engine/psych/ciblage';
import { entreeEnPresence, sourceDuLot, type Applique } from '../engine/faits';
import { indiceSurLeProfil, slBonus, type DrsDuCtx } from '../engine/formule';
import { isOutOfAction, sortirDeLaRencontre } from '../engine/conditions';
import { RNG } from '../engine/dice';
import { chebyshev, distanceEntre, porteeEnCases } from '../engine/grid';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { mirrorPools } from '../engine/advantagePool';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Descripteur d'invocation = la charge utile de l'op `summon` du Flow (donnée éditable du sort) ;
 *  le discriminant `op` est superflu pour cette fonction dédiée → l'op complète s'assigne quand même. */
type Summon = Omit<Extract<GameOp, { op: 'summon' }>, 'op'>;
/** Ce qu'`applySummon` invoque : l'op `summon` (réf. du bestiaire), ou la fiche d'un défunt qui se
 *  reconstitue (`ScheduledRespawn`, #1882). */
export type Invocation = Summon | (Omit<Summon, 'creature'> & { porteur: PorteurDeFiche });

/** Cases d'ancrage LIBRES autour de `center`, en anneaux croissants (≤8), sur l'ÉTAGE de `center` (z-aware, #802) : chaque
 *  case de l'empreinte de `pose` (`footprintN`, LDB 15 l.12) y tient debout (`tientDebout` : marchable, joignable à pied
 *  depuis `center`), parmi les cases `dans` (clés `x,y,z`) quand elles sont données, hors de toute empreinte en bataille et
 *  des empreintes déjà rendues. Au déplacement libre, `placesEnCercles`. Un lanceur posé sur un chemin de ronde `z>0` invoque sur SON étage, jamais au sol en contrebas. */
export function freeTilesNear(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, center: Pt, n: number, pose: Parameters<typeof footprintN>[0], cat: Catalogue, dans?: ReadonlySet<string>): Pt[] {
  if (scene.deplacement === 'libre') {
    const corps = corpsEnPlace(scene, battle.combatants, () => true, cat);
    return placesEnCercles(scene, center, Array.from({ length: n }, () => rayonDuCorps(pose, sceneMetresPerTile(scene), cat)), corps, cat);
  }
  const blocked = occupied(scene, battle, '__summon-placement__', cat); // un id ⇒ toutes les empreintes bloquent
  const z = center.z ?? 0;
  const cote = footprintN(pose, cat);
  const debout = tientDebout(scene, center, blocked, cat);
  const out: Pt[] = [];
  for (let r = 1; r <= 8 && out.length < n; r++)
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

/** Le point où tenir debout, à l'étage de `centre` et à pied depuis lui, dont la distance approche le plus `metres` : celui
 *  que `auSort` tire parmi les ex æquo, le plus loin où la scène s'arrête avant. LDB 40 l.76, l.87 */
function pointADistance(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, centre: Pt, metres: number, auSort: (n: number) => number, cat: Catalogue): Pt {
  const echelle = echelleDe(scene), voulue = porteeEnCases(metres, echelle), z = centre.z ?? 0;
  const debout = tientDebout(scene, centre, occupied(scene, battle, '__summon-placement__', cat), cat);
  let retenus: Pt[] = [];
  let ecart = Infinity;
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      const e = Math.abs(distanceEntre(echelle, centre, { x, y }) - voulue);
      if (e > ecart || !debout(x, y)) continue;
      if (e < ecart) { ecart = e; retenus = []; }
      retenus.push(pointDeCase(x, y, z));
    }
  }
  return retenus.length ? retenus[auSort(retenus.length)] : centre;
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
  /** La divinité de la Prière qui appelle l'invocation ; absente : le culte du lanceur. LDB 40 l.87 */
  divinite?: string;
  /** Libellé du Sort (journal de dissipation). */
  label?: string;
  rng: RNG;
  /** Id du sort source (absent pour un death-spawn de trait). */
  spellId?: string;
}

/**
 * Invoque la/les créature(s) de `summon` près du lanceur, ou à sa distance (`aDistance`) : mute la bataille (combattants et ordre) et rend l'entrée en
 * rencontre de chacune, sous le sort qui l'invoque. Hors rencontre, ou sans case libre, rien n'est posé et l'entrée le dit.
 */
export function applySummon(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const rng = opts.rng;
  const { battle, scene, catalogue: cat } = get();
  const creature = 'porteur' in summon ? undefined
    : summon.creature.id === SERVITEUR_DIVIN ? serviteurDe(opts.divinite ?? culteDe(caster, cat), cat) : summon.creature.id;
  const porteur: PorteurDeFiche | undefined = 'porteur' in summon ? summon.porteur : creature === undefined ? undefined : { ref: creature };
  if (!porteur) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque: t('codex.op.invocation.serviteur') })];
  const invoque = creature === undefined ? nomDe(caster) : refLabel('creatures', { id: creature }, undefined, cat);
  const tirer = (f: Formula): number => resolveFormula(f, caster, rng, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  const count = Math.max(0, tirer(summon.count) + slBonus(opts, summon.countPerSL));
  if (count === 0) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque })];
  const hostile = summon.allyOfCaster === false;
  if (!battle || !scene || !caster.pos) {
    return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  }
  // Camp : allié = même `kind` que le lanceur (contrôlé/IA selon son camp) ; hostile = camp opposé.
  const kind: Combatant['kind'] = hostile ? (caster.kind === 'heros' ? 'ennemi' : 'heros') : caster.kind;
  const base = battle.combatants.length;
  const invoquer = (i: number): Combatant => {
    const id = `summon-${caster.id}-${battle.round}-${base + i}-${i}`;
    const c = spawnEnemy(porteur, id, undefined, undefined, cat);
    c.kind = kind;
    if (summon.size) c.size = summon.size;
    for (const t of traitsDeLIndividu(summon.addTraits ?? [], { id, indice: indiceSurLeProfil(c, cat) }, { dejaPortes: c.traits })) grantTrait(c, t, undefined, cat);
    if (summon.envers) c.psychState = [...(c.psychState ?? []), { type: summon.envers.id, cible: ciblePsy.individu(caster.id), active: true }];
    return c;
  };
  const premier = invoquer(0);
  const centre = summon.aDistance === undefined ? caster.pos
    : pointADistance(scene, battle, caster.pos, tirer(summon.aDistance), (sides) => tirer({ dice: { n: 1, sides } }) - 1, cat);
  const tiles = freeTilesNear(scene, battle, centre, count, premier, cat);
  const placed: Combatant[] = [];
  tiles.forEach((pos, i) => {
    const c = i === 0 ? premier : invoquer(i);
    c.pos = pos;
    c.summon = {
      byId: caster.id,
      ...(opts.label ? { label: opts.label } : {}),
      ...(opts.rounds != null ? { expiresAtRound: battle.round + opts.rounds } : {}),
      ...(summon.despawnIfCasterDown ? { despawnIfSummonerDown: true } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
    };
    inscrireEnBataille(battle, c, caster.id);
    placed.push(c);
  });
  set({ battle: { ...battle } });
  if (!placed.length) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) })];
  const source = sourceDuLot({ ...(opts.spellId ? { source: { kind: 'sort', id: opts.spellId } } : {}), ...(opts.label ? { label: opts.label } : {}) });
  return placed.map((c) => entreeEnPresence(c, 'porteur' in summon ? 'reconstitution' : 'invocation', source));
}

/**
 * Dissipe les invocations expirées au franchissement de Round : durée écoulée (`round` a dépassé
 * `expiresAtRound`) OU lanceur hors de combat (`despawnIfSummonerDown`). Chacune sort de la rencontre
 * (`sortirDeLaRencontre`, raison `finDInvocation`), puis quitte la bataille (combattants, et ordre par `sortirDeLOrdre`) ;
 * rend leurs faits. LDB 46 l.93 ; LDB 47 l.29 ; LDB 50 l.43, l.94, l.106 ; LDB 43 l.234
 */
export function purgeExpiredSummons(get: Get, set: SetFn, battle: BattleState, round: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const gone = battle.combatants.filter((c) => {
    if (!c.summon) return false;
    if (c.summon.expiresAtRound != null && round >= c.summon.expiresAtRound) return true;
    if (c.summon.despawnIfSummonerDown) {
      const s = inBattleId(battle, c.summon!.byId);
      if (!s || isOutOfAction(s, cat)) return true;
    }
    return false;
  });
  if (!gone.length) return [];
  const a: Applique = [];
  for (const c of gone) sortirDeLaRencontre(c, 'finDInvocation', null, a, cat);
  const goneIds = new Set(gone.map((c) => c.id));
  battle.combatants = battle.combatants.filter((c) => !goneIds.has(c.id));
  sortirDeLOrdre(get, set, battle, goneIds);
  return a;
}
