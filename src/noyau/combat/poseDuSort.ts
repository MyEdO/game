/** La pose d'un sort de zone : où elle se tient, qui elle touche, comment elle se déplace. */
import { detruireLesHordes } from './vortex';
import { spellIsOffensive, sortDansSaZone } from '../../engine/polariteDesOps';
import { maxBy } from '../../engine/pick';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { IncantationEnCours } from '../pendings/incantation';
import type { SortJoue } from '../pendings/coup';
import type { PendingZoneADeplacer } from '../pendings/attaque';
import type { Combatant } from '../../engine/types';
import { nomDeSource } from '../../engine/faits';
import { secteurDe } from '../../geometry/dir8';
import { formeDeLaZdE, porteeDeLaVisee } from '../../engine/magic';
import type { FormeDeZdE, CastResult } from '../../engine/magic';
import { faitsDuLieu } from '../faitsDuLieu';
import type { OpsCtx } from '../../engine/ops/contexte';
import { dataLabel } from '../../data/schemas/dataLabel';
import { inBattleId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { entreeDeDeplacement, casesDeLaZdE, casesCouvrent, milieuDeLaZone, surLaCarte } from '../monde/zones';
import type { BattleZone, PoseDeZone, PartDeZone } from '../monde/zones';
import { lancerDe } from '../../engine/dispel';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { tileAt } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { tileKey } from '../monde/path';
import type { Pt } from '../monde/path';
import { estAbsent } from '../monde/terrain';
import { distanceEntre } from '../../engine/grid';
import { ancreDeLaZdE } from '../../engine/spellRange';
import { bus, EVT } from '../bus';
import { combatantAtTile, occupants } from '../monde/combatGeometry';
import { aiDriven } from '../netOwnership';
import { agitEnHeros } from '../sieges';
import { zoneEnPose } from '../targetingHolder';
import type { ZoneEnPose } from '../targetingHolder';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { resolveSpell, refusDuLargage, activeCombatant } from './arme';
import { castSightBlocked } from './deplacement';
import type { JeuAvecCatalogue } from './arme';
import { effectiveSpellOf } from './surincantation';
import { incantationEnCours } from '../etapeDIncantation';
import { formeDuLancer, occupantsVises, refusSurLaCase, SANS_PALIER, zonesDuLancer } from './incantation';

/** `aVue` : le point se pose en Ligne de Vue de l'ancre. `forme` : celle de la ZdE, `null` quand le lancement n'en chiffre aucune (lanceur hors du plateau, Cible non chiffrable). */
export type PlacingZone = { source: ZoneEnPose['source']; sort?: SortJoue; label: string; casterId: string; forme: FormeDeZdE | null; rangeTiles: number | null; aVue: boolean };
/** Gabarit de la zone EN POSE, celui qui suit le curseur : projection de `zoneEnPose`
 *  (`targetingHolder.ts`), qui en choisit la source (sort ou miracle à ZdE, pilonnage indirect).
 *  Ici se projettent libellé, ancre (`casterId`) et portée. Tout consommateur de `ZoneEnPose['source']`
 *  est TOTAL (`switch` fermé par `satisfies never`, ou table `satisfies Record<…['source'], …>`) :
 *  une source neuve fait nommer par le compilateur chaque site à compléter. Souffle et
 *  Vomissement n'en sont pas : LDB 85, `resolveManeuver`. */
export function placingZoneOf(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades' | 'pendingSiegeAim' | 'pendingZoneADeplacer' | 'battle' | 'scene'>, cat: Catalogue = catalogueDuProcessus()): PlacingZone | null {
  const zp = zoneEnPose(s);
  switch (zp?.source) {
    case 'deplacement': return zoneADeplacerEnPose(s, zp.zone, cat);
    case 'incantation': {
      const pc = zp.cast;
      const caster = inBattleId(s.battle, pc.casterId);
      const spell = effectiveSpellOf(pc, caster, cat);
      const forme = spell && caster ? formeDuLancer(s, pc, spell, caster, cat) : null;
      return {
        source: 'incantation', aVue: true, ...(spell ? { sort: spell } : {}), label: spell?.label ?? pc.spellId, casterId: pc.casterId, forme,
        rangeTiles: spell && caster ? porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(s.scene), cat) : null,
      };
    }
    // Pilonnage INDIRECT (AA 78 l.33/35 ; DPG 27 l.38, l.54) : l'ancre est le servant (`casterId`).
    case 'siege': return { source: 'siege', aVue: false, label: 'Pilonnage', casterId: zp.aim.gunnerId, forme: { kind: 'disque', rayon: zp.aim.radius }, rangeTiles: zp.aim.rangeTiles };
    case undefined: return null;
    default: return zp satisfies never;
  }
}
/** Celles que `deplacee` déplace : toutes, ou celle qui attend sa place. */
const zonesADeplacer = (battle: BattleState | null, deplacee: PendingZoneADeplacer, cat: Catalogue = catalogueDuProcessus()): BattleZone[] =>
  zonesDuLancer(battle, deplacee, cat).filter((z) => deplacee.zoneId === undefined || z.id === deplacee.zoneId);

/** Le gabarit des zones que déplace un geste offert, à la portée de leur Sort. LDB 48 l.100 ; LRCC 23 l.269 */
function zoneADeplacerEnPose(s: Pick<Jeu, 'battle' | 'scene'>, deplacee: PendingZoneADeplacer, cat: Catalogue): PlacingZone | null {
  const [zone] = zonesADeplacer(s.battle, deplacee, cat);
  const caster = inBattleId(s.battle, deplacee.casterId);
  const sort = resolveSpell(deplacee.spellId, cat);
  if (!zone?.forme || !caster || !sort) return null;
  return { source: 'deplacement', aVue: true, sort, label: zone.label, casterId: caster.id, forme: zone.forme, rangeTiles: porteeDeLaVisee(zone.forme, sort, caster, 0, echelleDe(s.scene), cat) };
}

/** La moyenne de `v`. */
const moyenne = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** Les zones du Sort `deplacee` se déplacent d'un même pas, la première sur `pt`, chacune sur la carte. LDB 47 l.158 ; LDB 48 l.100 ;
 *  LRCC 23 l.269 ; VDM 45 l.167 */
export function deplacerLesZones(get: Get, set: SetFn, deplacee: PendingZoneADeplacer, pt: Pt): EntreeDuJournal[] {
  const { battle, scene } = get();
  const origine = inBattleId(battle, deplacee.casterId)?.pos;
  if (!battle || !origine) return [];
  const siennes = zonesADeplacer(battle, deplacee, get().catalogue), ancre = siennes[0] && milieuDeLaZone(siennes[0]);
  const mues = siennes.flatMap((z) => {
    const milieu = milieuDeLaZone(z);
    if (!z.forme || !milieu || !ancre) return [];
    const centre = surLaCarte({ ...pt, x: pt.x + milieu.x - ancre.x, y: pt.y + milieu.y - ancre.y }, scene?.dimensions);
    return [{ z, centre, tiles: casesDeLaZdE(z.forme, origine, centre, centre.z, scene) }];
  });
  set({ battle: { ...battle, zones: battle.zones?.map((z) => {
    const mue = mues.find((m) => m.z === z);
    return mue ? { ...z, tiles: mue.tiles, ...(z.solAVenir ? { solAVenir: { ...z.solAVenir, tenus: 0 } } : {}), ...(typeof z.lumiere === 'object' ? { lumiere: { ...z.lumiere, centre: mue.centre } } : {}) } : z;
  }) } });
  for (const { z, centre, tiles } of mues) bus.emit(EVT.ANIM_AOE, { de: deplacee.casterId, centre: { ...centre }, tiles, sort: deplacee.spellId, ...(z.rendu ? { rendu: z.rendu.id } : {}) });
  bus.emit(EVT.SCENE_DIRTY);
  const sort = resolveSpell(deplacee.spellId, get().catalogue);
  const hordes = sort && spellIsOffensive(sortDansSaZone(sort), get().catalogue) ? detruireLesHordes(get, set, mues.flatMap((m) => m.tiles)) : [];
  return [...mues.slice(0, 1).map(({ z, tiles }) => {
    const [de, vers] = [z.tiles, tiles].map((cases) => ({ x: moyenne(cases.map((c) => c.x)), y: moyenne(cases.map((c) => c.y)) }));
    const [dx, dy] = [vers.x - de.x, vers.y - de.y];
    return entreeDeDeplacement(z, dx || dy ? secteurDe({ x: dx, y: dy }) : null, Math.round(Math.hypot(dx, dy) * sceneMetresPerTile(scene)));
  }), ...hordes];
}

/** La case d'adversaire où les zones du Sort `deplacee` couvrent le plus d'adversaires de leur lanceur, ses alliés déduits, et ceux
 *  qu'elles y couvrent ; `null` quand aucune ne vaut mieux que la place qu'elles tiennent. */
export function meilleureZone(get: Get, deplacee: PendingZoneADeplacer): { pt: Pt; couverts: Combatant[] } | null {
  const { battle, scene, catalogue: cat } = get();
  const caster = inBattleId(battle, deplacee.casterId);
  const pz = zoneADeplacerEnPose(get(), deplacee, cat);
  if (!battle || !caster?.pos || !pz?.forme) return null;
  const { forme } = pz, origine = caster.pos;
  const actifs = battle.combatants.filter((c) => c.pos && !isOutOfAction(c, cat));
  const juger = (tiles: readonly PartDeZone[]): { couverts: Combatant[]; valeur: number } => {
    const dedans = actifs.filter((c) => casesCouvrent(tiles, c, scene, cat));
    const couverts = dedans.filter((c) => effectivelyHostile(caster, c));
    return { couverts, valeur: 2 * couverts.length - dedans.length };
  };
  const tenue = juger(zonesDuLancer(battle, deplacee, cat)[0].tiles).valeur;
  const [meilleure] = actifs.filter((c) => effectivelyHostile(caster, c)).flatMap(({ pos }) => (pos && placedZoneValidAt(get, pz, pos)
    ? [{ pt: { ...pos }, ...juger(casesDeLaZdE(forme, origine, pos, pos.z, scene)) }] : []))
    .filter((v) => v.valeur > tenue).sort((a, b) => b.valeur - a.valeur || a.pt.x - b.pt.x || a.pt.y - b.pt.y);
  return meilleure ?? null;
}

/** Le crochet d'`applyOps` qui JOUE l'op `deplacerLaZone` (`OpsCtx.onZoneDeplacee`) : le lanceur que tient un siège choisit la case
 *  (`pendingZoneADeplacer`), le moteur prend la meilleure (`meilleureZone`) ; à `entendueAM`, elles s'entendent à cette distance, sans bouger. LDB 48 l.100 ; LRCC 23 l.269 ; CRB 070 l.365 */
export function crochetDeZoneDeplacee(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onZoneDeplacee'>> {
  return {
    onZoneDeplacee: (lanceur, ctx, entendueAM) => {
      const lancer = lancerDe(ctx);
      const deplacee = lancer && { spellId: lancer.spellId, casterId: lancer.casterId };
      if (!deplacee || !zoneADeplacerEnPose(get(), deplacee, get().catalogue)) return [entreeDeSansObjet(dataLabel(nomDeSource(ctx)), { motif: 'zoneSansPlace' })];
      const battle = get().battle;
      if (battle && entendueAM !== undefined) {
        const siennes = zonesADeplacer(battle, deplacee, get().catalogue);
        set({ battle: { ...battle, zones: battle.zones?.map((z) => (z.quiLEntend && siennes.includes(z) ? { ...z, entendueAM } : z)) } });
        return [];
      }
      if (!aiDriven(get(), lanceur)) { set({ pendingZoneADeplacer: deplacee }); return []; }
      const cible = meilleureZone(get, deplacee);
      return cible ? deplacerLesZones(get, set, deplacee, cible.pt) : [];
    },
  };
}

/** Où un sort pose sa zone en visant `pt` : à l'altitude dite, sinon à celle du corps en vol qui tient la case, sinon au sol.
 *  LDB 85 l.437 */
export function poseDuSort(get: Get<JeuAvecCatalogue>, pt: PoseDeZone['centre']): PoseDeZone['centre'] {
  const enVol = get().battle?.combatants.filter((c) => !!c.altitude) ?? [];
  return { ...pt, altitude: pt.altitude ?? combatantAtTile(get().scene, enVol, pt.x, pt.y, pt.z, catalogueDu(get()))?.altitude };
}

/** La case `pt` est-elle une POSE valide pour la zone en cours ? Portée depuis l'ancre + Ligne
 *  de Vue vers le point si elle l'exige (`aVue`, LDB 46 l.124), et la case que le sort admet (`refusSurLaCase`) — partagé par le gabarit (couleur) et
 *  le clic. */
export function placedZoneValidAt(get: Get<JeuAvecCatalogue>, pz: Pick<PlacingZone, 'source' | 'casterId' | 'rangeTiles' | 'sort' | 'aVue'>, pt: Pt): boolean {
  const caster = inBattleId(get().battle, pz.casterId);
  if (!caster?.pos) return false;
  const piece = pz.source === 'siege' ? caster.weapons.find((w) => w.uid === get().pendingSiegeAim?.weaponUid) : undefined;
  if (piece && refusDuLargage(get(), caster, piece, pt)) return false;
  if (pz.rangeTiles != null && distanceEntre(echelleDe(get().scene), caster.pos, pt) > pz.rangeTiles) return false;
  if (pz.sort && refusSurLaCase(get(), caster, pz.sort, pt)) return false;
  return !pz.aVue || !castSightBlocked(get, caster, pz.source === 'siege' ? pt : poseDuSort(get, pt));
}

/** Le gabarit de zone sous le curseur `hover` : la zone EN POSE (`placingZoneOf`), sinon l'aperçu à la forme initiale
 *  du sort de ZdE que le héros actif a sélectionné sans modale ouverte ; ses cases (`casesDeLaZdE`, depuis le lanceur)
 *  et la validité de la pose (`placedZoneValidAt`, la règle du clic). `null` sans gabarit, ou sans lanceur posé sur le
 *  plateau. */
export function zoneSousLeCurseur(get: Get<JeuAvecCatalogue>, hover: Pt): { cases: PartDeZone[]; valide: boolean } | null {
  const s = get();
  const { battle } = s;
  if (!battle) return null;
  const cat = catalogueDu(s);
  const pz = placingZoneOf(s, cat);
  if (pz) {
    const origine = inBattleId(battle, pz.casterId)?.pos;
    return origine && pz.forme ? { cases: casesDeLaZdE(pz.forme, origine, hover, hover.z, s.scene), valide: placedZoneValidAt(get, pz, hover) } : null;
  }
  const active = s.mode === 'battle' ? activeCombatant(battle) : undefined;
  if (battle.action !== 'incantation' || !battle.selectedSpellId || !active || !agitEnHeros(s, active) || incantationEnCours(s) || !active.pos) return null;
  const spell = resolveSpell(battle.selectedSpellId, cat);
  if (!spell || ancreDeLaZdE(spell) !== 'point') return null;
  const echelle = echelleDe(s.scene);
  const forme = formeDeLaZdE(spell, active, SANS_PALIER, echelle, cat);
  if (!forme) return null;
  return {
    cases: casesDeLaZdE(forme, active.pos, hover, hover.z, s.scene),
    valide: placedZoneValidAt(get, { source: 'incantation', casterId: active.id, aVue: true, sort: spell, rangeTiles: porteeDeLaVisee(forme, spell, active, 0, echelle, cat) }, hover),
  };
}

/** Les cases de la scène où la zone EN POSE se pose (`placedZoneValidAt`, la règle du clic), et leur distance au lanceur ; un
 *  étage n'a que ses cases bâties. Vide sans zone en pose. */
export function casesDeLaPose(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const s = get(), { scene, battle } = s, cat = catalogueDu(s);
  const pz = placingZoneOf(s, cat), origine = pz?.forme && inBattleId(battle, pz.casterId)?.pos;
  const cases = new Map<string, number>();
  if (!scene || !pz || !origine) return cases;
  const { w, h } = scene.dimensions;
  for (const { z } of scene.layers) {
    for (let i = 0; i < w * h; i++) {
      const pt: Pt = { x: i % w, y: Math.floor(i / w), ...(z ? { z } : {}) };
      if (z && estAbsent(tileAt(scene, pt.x, pt.y, z, cat), cat)) continue;
      if (placedZoneValidAt(get, pz, pt)) cases.set(tileKey(pt.x, pt.y, pt.z), distanceEntre(echelleDe(scene), origine, pt));
    }
  }
  return cases;
}

/** Les cases et les visés du sort jeté `pc`, sa zone `forme` posée en `centre`. LDB 47 l.28 */
export function visesDeLaPose(s: JeuAvecCatalogue, pc: IncantationEnCours, caster: Combatant, spell: SortJoue, forme: FormeDeZdE, centre: PoseDeZone['centre']): { cases: PartDeZone[]; vises: Combatant[] } {
  const { sl, resistance } = garanti(pc.result, pc.spellId, 'Test du sort en pose');
  const cases = casesDeLaZdE(forme, garanti(caster.pos, caster.id, 'case du lanceur'), centre, centre.z, s.scene);
  return { cases, vises: occupantsVises(s.scene, garanti(s.battle, pc.spellId, 'combat du sort en pose').combatants, caster, spell, forme, { centre, cases }, pc.choixDeCibles, { now: s.gameTime, sl, resistance }, catalogueDu(s), faitsDuLieu(() => s))
    .filter((c) => pc.gardes?.[c.id] !== false) };
}

/** Ceux que toucherait la zone EN POSE déposée sur `pt` : les visés du sort, les occupants d'un pilonnage ou d'une zone déplacée. */
export function touchesDeLaPose(get: Get<JeuAvecCatalogue>, pt: Pt): Combatant[] {
  const s = get(), cat = catalogueDu(s);
  const zp = zoneEnPose(s), pz = placingZoneOf(s, cat);
  const poseur = pz?.forme && inBattleId(s.battle, pz.casterId);
  if (!zp || !pz?.forme || !poseur?.pos) return [];
  if (zp.source !== 'incantation') return occupants(s.scene, s.battle!.combatants, { centre: pt, cases: casesDeLaZdE(pz.forme, poseur.pos, pt, pt.z, s.scene) }, cat);
  const spell = effectiveSpellOf(zp.cast, poseur, cat);
  return spell ? visesDeLaPose(s, zp.cast, poseur, spell, pz.forme, poseDuSort(get, pt)).vises : [];
}

/** Le centre que l'IA donne à la zone de `pc` quand son tour ne l'a pas décidé (`zone.autoCenter`), l'incantation d'un joueur
 *  reprise en route : la case valide d'un adversaire où la zone prend le plus d'adversaires en sus des siens ;
 *  `undefined` : aucune. LDB 47 l.28 */
export function centreDeLIA(get: Get, pc: IncantationEnCours, caster: Combatant, spell: SortJoue, res: CastResult): PoseDeZone['centre'] | undefined {
  const s = get();
  const { battle, catalogue: cat } = s;
  const forme = formeDuLancer(s, pc, spell, caster, cat);
  if (!battle || !forme || !caster.pos) return undefined;
  const rangeTiles = porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, sceneMetresPerTile(s.scene), cat);
  const gain = (centre: PoseDeZone['centre']): number => occupantsVises(s.scene, battle.combatants, caster, spell, forme, { centre, cases: casesDeLaZdE(forme, caster.pos!, centre, centre.z, s.scene) }, pc.choixDeCibles, { now: s.gameTime, sl: res.sl, resistance: res.resistance }, cat, faitsDuLieu(get))
    .reduce((n, c) => n + (campOf(c) === campOf(caster) ? -1 : 1), 0);
  const cases = battle.combatants.flatMap((c) => (campOf(c) !== campOf(caster) && !isOutOfAction(c, cat) && c.pos && placedZoneValidAt(get, { source: 'incantation', casterId: caster.id, aVue: true, rangeTiles }, c.pos) ? [{ ...c.pos, altitude: c.altitude ?? 0 }] : []));
  const meilleure = maxBy(cases, gain);
  return meilleure && meilleure.value > 0 ? meilleure.item : undefined;
}
