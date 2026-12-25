/**
 * Invocation de créatures en combat (champ `SpellSpec.summon`) — Nécromancie (« Réanimation »,
 * « Relever les morts »), Ulric (« Hurlement du loup »), Démonologie (« Manifestation de Démon
 * mineur »), Chaos (« Déchirer l'Aethyr »)…
 *
 * La créature est tirée du bestiaire (`spawnEnemy`), placée sur une case libre près du lanceur,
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
import type { BattleState } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { pointDeCase, type Pt, tileKey } from './monde/path';
import { Scene } from './monde/scene';
import { corpsEnPlace, occupied, placesEnCercles, tientDebout } from './monde/combatGeometry';
import { footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { inBattleId, porteurParId } from './monde/combatants';
import { sortirDeLOrdre } from './combatFlow';
import { deDuFigurant, naitreAuxTraits } from './monde/spawn';
import { grantTrait } from '../engine/grantedTraits';
import { resolveFormula, type GameOp } from '../engine/ops';
import { entreeEnPresence, sourceDuLot, type Applique } from '../engine/faits';
import { slBonus, valeurSansTirage, type DrsDuCtx } from '../engine/formule';
import { suspendSource } from '../engine/suspension';
import { isOutOfAction, poserLEtat, sortirDeLaRencontre } from '../engine/conditions';
import { chebyshev, distanceEntre, enUnites } from '../engine/grid';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { mirrorPools } from '../engine/advantagePool';
import { nomDe } from '../engine/nom';
import { entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { sourceAuxFaces, sourceSansDe } from './rollSeam';
import { ouvrirLesNaissancesPuis } from './naissances';
import { sceneAuxAdversaires } from './bandeDeRencontre';
import { comptePorteursDeSuite, confierLaSuite, jouerLesClotures, sequenceEnAttente } from './combatEffects';
import type { FragmentDeTables } from './tablesPosees';
import type { SourceDeDes } from '../engine/dice';

import { bienDuHeros } from './bourseFlow';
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
  /** Libellé du Sort (journal de dissipation). */
  label?: string;
  /** Id du sort source (absent pour un death-spawn de trait). */
  spellId?: string;
  /** La case autour de laquelle elle surgit ; le lanceur sans elle. EDOC 13 l.443 */
  autourDe?: Pt;
}

/** Le `kind` de ce que `caster` invoque au camp `camp`, le sien sans lui. */
export const kindDeLInvoque = (caster: Pick<Combatant, 'kind'>, camp: Invocation['camp']): Combatant['kind'] =>
  camp === 'neutre' ? 'pnj' : camp === 'adverse' ? (caster.kind === 'heros' ? 'ennemi' : 'heros') : caster.kind;

const porteurDeLInvocation = (summon: Invocation): PorteurDeFiche => ('porteur' in summon ? summon.porteur : { ref: summon.creature.id });
const nomDeLInvoque = (caster: Combatant, summon: Invocation, cat: Catalogue): string => ('porteur' in summon ? nomDe(caster) : refLabel('creatures', summon.creature, undefined, cat));

/**
 * Invoque la/les créature(s) de `summon` près du lanceur : mute la bataille (combattants et ordre) et rend l'entrée en
 * rencontre de chacune, sous le sort qui l'invoque ; les gens d'un poste de l'établissement du héros viennent moins nombreux
 * de tous ceux qui n'y répondent pas (`sourdsALAppel`), et ses recrues répondront au suivant (`aguerrirLesRecrues`). Les
 * dés que demande une fiche du bestiaire tombent d'abord (`ouvrirLesNaissancesPuis`, puis la clôture `poserLesInvoques`).
 * Hors rencontre, une créature hostile en ouvre une (`ouvrirLaRencontreDeLInvoque`) ; toute autre, ou sans case libre, n'est
 * pas posée et l'entrée le dit. DSLF 060 l.49 ; ZI 13 l.596 ; #7589
 */
export function applySummon(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const porteur = porteurDeLInvocation(summon);
  const { battle, catalogue: cat } = get();
  const poste = 'poste' in summon ? summon.poste : undefined;
  const bien = poste && bienDuHeros(get(), caster.id, poste.sorte.id);
  const manque = poste ? (bien ? sourdsALAppel(get(), bien, poste.id) : Infinity) : 0;
  const count = Math.max(0, resolveFormula(summon.count, caster, undefined, undefined, undefined, undefined, undefined, opts, cat) + slBonus(opts, summon.countPerSL) - manque);
  if (poste && bien && battle) aguerrirLesRecrues(get, set, bien, poste.id);
  if (count === 0) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque: nomDeLInvoque(caster, summon, cat) })];
  if (!battle && summon.camp === 'adverse' && 'creature' in summon && ouvrirLaRencontreDeLInvoque(get, set, summon, count)) return [];
  if (!battle) return poserLesInvoques(get, set, caster, summon, opts, [], sourceSansDe);
  const ids = Array.from({ length: count }, (_, i) => `summon-${caster.id}-${battle.round}-${battle.combatants.length + i}-${i}`);
  if (!('creature' in summon) || deDuFigurant(porteur, summon.addTraits, cat) === null) return poserLesInvoques(get, set, caster, summon, opts, ids, sourceSansDe);
  ouvrirLesNaissancesPuis(get, set, { individus: ids.map((id) => ({ id, porteur, ajoutes: summon.addTraits })) }, { verbe: 'poserLesInvoques', invocateur: caster.id, invocation: summon, opts, ids });
  return [];
}

/** Ouvre la rencontre des `nombre` créatures hostiles de `summon`, nées près du groupe dans sa scène (`sceneAuxAdversaires`), une fois
 *  jouée la séquence ouverte ; `false` sans scène où les poser. ZI 13 l.596 */
function ouvrirLaRencontreDeLInvoque(get: Get, set: SetFn, summon: Summon, nombre: number): boolean {
  const { scene, partyPos, forgerUnId, catalogue } = get();
  if (!scene) return false;
  const id = forgerUnId('rencontre');
  const peuplee = sceneAuxAdversaires(scene, partyPos, [{ id, adversaires: [{ id: summon.creature.id, nombre }] }], catalogue);
  if (peuplee.entities.length === scene.entities.length) return false;
  set({ scene: { ...peuplee, encounters: [...scene.encounters, ...peuplee.encounters] } });
  const combat = [{ verbe: 'lancerLeCombat' as const, rencontre: id }];
  if (comptePorteursDeSuite(get()) || sequenceEnAttente(get())) confierLaSuite(set, combat);
  else jouerLesClotures(get, set, combat);
  return true;
}

/** Pose en rencontre les invoqués `ids` de `summon`, nés aux dés de `des`, et rend leurs entrées. */
function poserLesInvoques(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, ids: readonly string[], des: SourceDeDes): EntreeDuJournal[] {
  const porteur = porteurDeLInvocation(summon);
  const { battle, scene, catalogue: cat } = get();
  const invoque = nomDeLInvoque(caster, summon, cat);
  const poste = 'poste' in summon ? summon.poste : undefined;
  const bien = poste && bienDuHeros(get(), caster.id, poste.sorte.id);
  const centre = opts.autourDe ?? caster.pos;
  if (!battle || !scene || !centre) {
    return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  }
  const kind = kindDeLInvoque(caster, summon.camp);
  // SWC 06 l.89
  const defunt = 'porteur' in summon ? inBattleId(battle, caster.id) : undefined;
  const invoquer = (i: number): Combatant => {
    const revient = i === 0 ? defunt : undefined;
    const id = revient?.id ?? ids[i];
    const { c, traits } = naitreAuxTraits(porteur, summon.addTraits ?? [], id, des, undefined, cat);
    if (revient) c.label = revient.label;
    c.kind = kind;
    if (summon.aiControlled) c.aiControlled = true;
    if (summon.size) c.size = summon.size;
    for (const t of traits) grantTrait(c, t, undefined, cat);
    if ('blessures' in summon && summon.blessures !== undefined) c.wounds.current = Math.min(c.wounds.max, summon.blessures);
    return c;
  };
  const premier = invoquer(0);
  const tiles = freeTilesNear(scene, battle, centre, ids.length, premier, cat);
  const venues: EntreeDuJournal[] = [];
  const source = sourceDuLot({ ...(opts.spellId ? { source: { kind: 'sort', id: opts.spellId } } : {}), ...(opts.label ? { label: opts.label } : {}) });
  const entrer = (c: Combatant): EntreeDuJournal[] =>
    [entreeEnPresence(c, 'porteur' in summon ? 'reconstitution' : 'invocation', source), ...(summon.etats ?? []).flatMap((etat) => poserLEtat(c, etat, 1, cat, { auteur: caster.id, source }))];
  tiles.forEach((pos, i) => {
    const c = i === 0 ? premier : invoquer(i);
    c.pos = pos;
    if (defunt && i === 0) {
      battle.combatants[battle.combatants.indexOf(defunt)] = c;
      venues.push(...entrer(c));
      return;
    }
    const cercle = summon.cercle && {
      centre: pos, rayonM: valeurSansTirage(summon.cercle.diametre, caster, cat) / 2, sursis: Math.max(1, valeurSansTirage(summon.cercle.sursis, c, cat)),
    };
    c.summon = {
      byId: caster.id,
      ...(opts.label ? { label: opts.label } : {}),
      ...(cercle ? { cercle } : opts.rounds != null && !summon.traitsSuspendus ? { expiresAtRound: battle.round + opts.rounds } : {}),
      ...(summon.despawnIfCasterDown ? { despawnIfSummonerDown: true } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
      ...(poste && bien ? { poste: { bien, id: poste.id } } : {}),
    };
    for (const id of summon.traitsSuspendus ?? []) suspendSource(c, { category: 'traits', id }, opts.rounds != null ? { scale: 'rounds', left: opts.rounds } : { scale: 'permanent' }, opts.label ?? invoque);
    inscrireEnBataille(battle, c, caster.id);
    venues.push(...entrer(c));
  });
  set({ battle: { ...battle } });
  return venues.length ? venues : [entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) })];
}

/**
 * Dissipe les invocations expirées au franchissement de Round : durée écoulée (`round` a dépassé
 * `expiresAtRound`) OU lanceur hors de combat (`despawnIfSummonerDown`). Chacune sort de la rencontre
 * (`sortirDeLaRencontre`, raison `finDInvocation`), puis quitte la bataille (combattants, et ordre par `sortirDeLOrdre`) ;
 * rend leurs faits. Une créature sortie de son `cercle` y gagne d'abord son sursis. LDB 46 l.93 ; LDB 47 l.29 ; LDB 50 l.43, l.94, l.106 ; LDB 43 l.234 ; RM 48 l.435
 */
export function purgeExpiredSummons(get: Get, set: SetFn, battle: BattleState, round: number): EntreeDuJournal[] {
  const { catalogue: cat, scene } = get();
  const echelle = echelleDe(scene);
  for (const c of battle.combatants) {
    const { cercle, expiresAtRound } = c.summon ?? {};
    if (!cercle || expiresAtRound !== undefined || !c.pos || distanceEntre(echelle, c.pos, cercle.centre) <= enUnites(cercle.rayonM, echelle, Math.floor)) continue;
    c.summon!.expiresAtRound = round + cercle.sursis;
  }
  return retirerLesInvocations(get, set, battle, (c) => {
    if (!c.summon) return false;
    if (c.summon.expiresAtRound != null && round >= c.summon.expiresAtRound) return true;
    if (c.summon.despawnIfSummonerDown) {
      const s = inBattleId(battle, c.summon!.byId);
      if (!s || isOutOfAction(s, cat)) return true;
    }
    return false;
  });
}

/** Retire de `battle` les invocations que `partie` désigne et rend leurs sorties. LDB 46 l.93, l.160 */
export function retirerLesInvocations(get: Get, set: SetFn, battle: BattleState, partie: (c: Combatant) => boolean): EntreeDuJournal[] {
  const cat = get().catalogue;
  const gone = battle.combatants.filter(partie);
  if (!gone.length) return [];
  const a: Applique = [];
  for (const c of gone) sortirDeLaRencontre(c, 'finDInvocation', null, a, cat);
  const goneIds = new Set(gone.map((c) => c.id));
  battle.combatants = battle.combatants.filter((c) => !goneIds.has(c.id));
  sortirDeLOrdre(get, set, battle, goneIds);
  return a;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** Pose les invoqués, leurs dés tombés ; l'invocateur sorti de la partie entre-temps n'amène personne. #7589 */
    poserLesInvoques: (get, set, { invocateur, invocation, opts, ids, faces }) => {
      const caster = porteurParId(get(), invocateur);
      if (caster) get().ecrireAuJournal(poserLesInvoques(get, set, caster, invocation, opts, ids, sourceAuxFaces(new Map(Object.entries(faces))).des));
    },
  },
} satisfies FragmentDeTables;
