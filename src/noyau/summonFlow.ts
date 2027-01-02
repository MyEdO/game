/**
 * Invocation de créatures en combat (champ `SpellSpec.summon`) — Nécromancie (« Réanimation »,
 * « Relever les morts »), Ulric (« Hurlement du loup »), Démonologie (« Manifestation de Démon
 * mineur »), Chaos (« Déchirer l'Aethyr »)…
 *
 * La créature est tirée du bestiaire (`spawnEnemy`), placée sur une case libre de la zone visée ou près du lanceur,
 * insérée dans l'initiative (juste après le lanceur) et marquée `Combatant.summon`. Elle combat
 * dans le camp du lanceur (`camp`, par défaut) — donc CONTRÔLÉE comme un membre du groupe
 * si le lanceur est un héros (`camp: 'groupe'`), ou pilotée par l'IA s'il est un ennemi — ou bien
 * HOSTILE (`camp: 'adverse'` — démons « pas sous votre contrôle »). Elle se dissipe au
 * franchissement de Round une fois sa durée écoulée, ou si le lanceur tombe (`despawnIfCasterDown`,
 * minions morts-vivants liés au sorcier).
 */
import { evalCondition } from '../engine/conditionsDuFlux';
import type { Combatant, PorteeDInvocation } from '../engine/types';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { PorteurDeFiche } from '../engine/statblock';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { JeuAvecCatalogue, SpellData } from './combat/arme';
import { catalogueDu } from '../engine/catalogueDu';
import type { Cloture } from './pendings/cloture';
import type { ScheduledRespawn } from './pendings/echeances';
import { pointDeCase, type Pt, tileKey } from './monde/path';
import type { EncounterDef, Scene, SceneEntity } from './monde/scene';
import { corpsEnPlace, occupied, placesEnCercles, tientDebout } from './monde/combatGeometry';
import { auContact, coteEntier, footprintTiles, rayonDuCorps } from './monde/footprint';
import { actorIn, ecrireActeur, inBattleId, porteurParId } from './monde/combatants';
import { membreParId } from './compagnies';
import { surfaceTientLaMain } from './modalArbiter';
import { detientLAutoriteDuJeu } from './netOwnership';
import { buildEncounter, idDeLEnnemi } from './monde/encounterAuthoring';
import { corpsDuPorteur, ficheDuPnjDeScene, registreAvecLesFiches } from './monde/sceneNpc';
import { milieuDeLaZone, zonesEnJeu, type BattleZone, casesDeLaZdE, zoneCovers } from './monde/zones';
import { idDeLEtapeEnValidation } from './sequenceOuverte';
import { gesteOuvert } from './effets/gesteHorsCascade';
import { cloturer, sequenceEnAttente } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { GRAPPLE_SOURCE } from './combat/deplacement';
import { sortirDeLOrdre } from './combat/tour';
import { journaliser } from './combatLog';
import { emitCombatEvent } from './combatEvents';
import { touchActors } from './combatOrParty';
import { ecrireLesZones, garderLesFichesDesPnj, removeEntities, retirerDeSaScene } from './combatPlacement';
import { placeZoneFromOp } from './combat/coup';
import { magieDuLieu, sceneDuLieu } from './magieDuLieu';
import { deDuFigurant, naitreAuxTraits, placeCombatant, placerLeCouple } from './monde/spawn';
import { bus, EVT } from './bus';
import { addEntity } from './sceneEdit/entites';
import { posesOctroyees } from '../engine/traitOctroye';
import {
  effectiveChar,
  poserLesBlessures,
  prendreLesAcquis,
} from '../engine/characteristics';
import { effectiveMovement } from '../engine/encumbrance';
import { testValue } from '../engine/skills';
import { areGrappling, peutEtreEmpoigne } from '../engine/grapple';
import { reglesDEmpoignade } from '../data/schemas/catalogue/documentsDeCombat';
import { engage } from '../engine/engagement';
import { grantTrait } from '../engine/grantedTraits';
import { applyOps } from '../engine/ops';
import { SERVITEUR_DIVIN, type OpsCtx } from '../engine/ops/contexte';
import type { Formula } from '../engine/ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { culteDe, formeDeLaZdE, serviteurDe } from '../engine/magic';
import { ciblePsy } from '../engine/psych/ciblage';
import { TIME_COST } from '../engine/timeCost';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { entreeEnPresence, sourceDuLot, type Applique } from '../engine/faits';
import { foisDeLInvocation, phenomenesOuverts } from '../engine/magicEnvironment';
import { slBonus, valeurAuDR, valeurSansTirage, resolveFormula } from '../engine/formule';
import { effetAgissant, suspendSource } from '../engine/suspension';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { sortirDeLaRencontre } from '../engine/conditions';
import { chebyshev, distanceEntre, porteeEnCases, enUnites } from '../engine/grid';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { mirrorPools } from '../engine/advantagePool';
import { distinguerLesHomonymes, nomDe } from '../engine/nom';
import { adverseAuGroupe, bandeDe, campOf, type Camp } from '../engine/relations';
import { blocDuCamp, campsPresents, projeterLesBlocs } from './blocs';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { entreeDeConsequencePerdue, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sourceAuxFaces, sourceSansDe } from './rollSeam';
import { ouvrirLesNaissancesPuis } from './naissances';
import type { FragmentDeTables } from './tablesPosees';
import type { SourceDeDes } from '../engine/dice';
import { bienDuHeros } from './bourseFlow';
import { feuxAuContact } from './feuDuDecor';
import { aguerrirLesRecrues } from './marques';
import { sourdsALAppel } from './personnel';
import { faitsDuLieu } from './faitsDuLieu';
import { combatConditionCtx } from './combat/flowEval';
import { spellOps } from '../engine/flowCore';
import { isFromSpell } from '../engine/dispel';
import { sourceDuLancer } from '../noyau/combat/critique';
import { isInanimate } from '../engine/structures';
import { corpsInterditAuSort } from '../engine/fortune';
import { cleDuCorpsReleve } from './monde/usable';
import { decorVise } from './monde/decorVise';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Descripteur d'invocation = la charge utile de l'op `summon` du Flow (donnée éditable du sort) ;
 *  le discriminant `op` est superflu pour cette fonction dédiée → l'op complète s'assigne quand même. */
export type Summon = Omit<Extract<GameOp, { op: 'summon' }>, 'op'>;
/** Ce qu'`applySummon` invoque : l'op `summon` (réf. du bestiaire), ou la fiche d'un défunt qui se
 *  reconstitue (`ScheduledRespawn`, #1882), ou celle qui naît de lui (`naissance`), le premier à la place et sous l'id de ce défunt s'il est encore en bataille. */
export type Invocation = Summon | (Omit<Summon, 'creature'> & { porteur: PorteurDeFiche; blessures?: number; naissance?: true });

/** Cases d'ancrage LIBRES autour de `center`, en anneaux croissants (≤8), sur l'ÉTAGE de `center` (z-aware, #802) : chaque
 *  case de l'empreinte de `pose` (`coteEntier`, LDB 15 l.12) y tient debout (`tientDebout` : marchable, joignable à pied
 *  depuis `center`), à l'altitude de `pose`, parmi les cases `dans` (clés `x,y,z`) quand elles sont données, hors de toute empreinte en bataille et
 *  des empreintes déjà rendues. Le premier anneau est celui des voisines de `center`, ou `center` même (`premierAnneau` 0). Au déplacement libre, `placesEnCercles`. Un lanceur posé sur un chemin de ronde `z>0` invoque sur SON étage, jamais au sol en contrebas. */
export function freeTilesNear(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, center: Pt, n: number, pose: Parameters<typeof coteEntier>[0] & Pick<Combatant, 'altitude'>, cat: Catalogue, dans?: ReadonlySet<string>, premierAnneau = 1): Pt[] {
  if (scene.deplacement === 'libre') {
    const corps = corpsEnPlace(scene, battle.combatants, pose.altitude, () => true, cat);
    return placesEnCercles(scene, center, Array.from({ length: n }, () => rayonDuCorps(pose, sceneMetresPerTile(scene), cat)), corps, cat);
  }
  const blocked = occupied(scene, battle, '__summon-placement__', cat, pose.altitude); // un id ⇒ toutes les empreintes bloquent
  const z = center.z ?? 0;
  const cote = coteEntier(pose, cat);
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

/** Le point où tenir debout, à l'étage de `centre` et à pied depuis lui, dont la distance approche le plus `metres` : le
 *  plus loin où la scène s'arrête avant. LDB 40 l.73, l.84 */
function pointADistance(scene: Scene, battle: Pick<BattleState, 'combatants' | 'zones'>, centre: Pt, metres: number, cat: Catalogue): Pt {
  const echelle = echelleDe(scene), voulue = porteeEnCases(metres, echelle), z = centre.z ?? 0;
  const debout = tientDebout(scene, centre, occupied(scene, battle, '__summon-placement__', cat), cat);
  let retenu = centre;
  let ecart = Infinity;
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      const e = Math.abs(distanceEntre(echelle, centre, { x, y }) - voulue);
      if (e >= ecart || !debout(x, y)) continue;
      ecart = e;
      retenu = pointDeCase(x, y, z);
    }
  }
  return retenu;
}

function insertAfter(order: string[], afterId: string, id: string): void {
  const i = order.indexOf(afterId);
  if (i >= 0) order.splice(i + 1, 0, id);
  else order.push(id); // sans place nommée dans l'ordre → le combattant agit en fin de Round
}

/** Les `corps` prennent part à la bataille, sous un nom distinct (`distinguerLesHomonymes`), au bloc de leur camp (`projeterLesBlocs`) et dans la réserve d'Avantage de leur camp ;
 *  leur Initiative les range dans l'ordre (`rangerLesRenforts`). Mute la bataille. AA 84 l.11-13 */
export function prendrePart(battle: BattleState, corps: Combatant[]): void {
  distinguerLesHomonymes(battle.combatants, corps);
  projeterLesBlocs(battle, corps);
  battle.combatants.push(...corps);
  if (battle.advantagePools) mirrorPools(battle.advantagePools, corps);
}

/** Inscrit l'invoqué `c` en bataille (`prendrePart`), dans l'ordre du Round courant ET dans l'ordre canonique d'où repart
 *  chaque Round (`baseOrder`, `advanceTurn`), juste après `apresId` (en fin d'ordre s'il n'y est pas). Mute la bataille.
 *  L'invocation et l'outillage de recette l'appellent. */
export function inscrireEnBataille(battle: BattleState, c: Combatant, apresId: string): void {
  // `baseOrder` peut être LE MÊME tableau que `order` en début de combat : dédoublé, sinon les deux insertions
  // frapperaient le même tableau et l'id y serait DEUX fois (doublon dans l'initiative).
  if (!battle.baseOrder || battle.baseOrder === battle.order) battle.baseOrder = [...battle.order];
  prendrePart(battle, [c]);
  insertAfter(battle.baseOrder, apresId, c.id);
  insertAfter(battle.order, apresId, c.id);
}

export interface SummonOpts extends PorteeDInvocation {
  /** Centre de la zone visée du Sort, ou case de sa cible ; absent, la place du lanceur. LDB 50 l.94, l.106 ; EDOC 104 l.52 */
  centre?: Pt;
  /** Celui que vise l'op : la créature qui `empoigne` arrive à son contact et le tient. VDM 69 l.266 */
  cibleId?: string;
  /** Les cases que couvre la zone visée du Sort (`OpsCtx.casesDeZone`). LDB 50 l.94 */
  cases?: OpsCtx['casesDeZone'];
}

/** Le camp de ce que `caster` invoque au camp `camp` dans `battle`, le sien (`bandeDe`) sans lui ; `adverse`, le premier camp présent d'un
 *  autre bloc, les ennemis à défaut. MyEdO/game#5210 */
export function campDeLInvoque(battle: Pick<BattleState, 'camps' | 'combatants'> | null, caster: Pick<Combatant, 'camp' | 'bloc' | 'activeEffects'>, camp: Invocation['camp']): Camp {
  if (camp === 'neutre') return 'neutre';
  if (camp !== 'adverse') return bandeDe(caster);
  const enCours = battle ?? { combatants: [] };
  const sien = blocDuCamp(enCours, bandeDe(caster));
  return campsPresents(enCours).find((c) => blocDuCamp(enCours, c) !== sien) ?? 'ennemis';
}

/** La Compétence qu'un invoqué tient de son lanceur (`summon.perceptionDe`). */
const PERCEPTION = { id: 'perception' };

/** Le nom de ce que `op` invoque. */
const nomDeLInvoque = ({ creature: { id } }: Summon, cat: Catalogue) =>
  (id === SERVITEUR_DIVIN ? t('codex.op.invocation.serviteur') : refLabel('creatures', { id }, undefined, cat));

/** La source que nomme l'invocation d'`opts` : son sort, ou le libellé de ce qui l'appelle. */
const sourceDeLInvocation = (opts: PorteeDInvocation) =>
  sourceDuLot({ ...(opts.spellId ? { source: { kind: 'sort', id: opts.spellId } } : {}), ...(opts.label ? { label: opts.label } : {}) });

/** Les créatures nées d'avance : leurs ids, et la source de leurs dés tombés. #7589 */
interface Nes { ids: readonly string[]; des: SourceDeDes }

/** Où `convoquer` pose ses créatures : autour de `centre`, `centre` compris s'il est visé (`vise`), ou au contact de `proie`
 *  qu'elles empoignent, hors de `presents`, inscrites au Round `round` (aucun hors rencontre) ; `defunt`, encore en bataille,
 *  rend son id et son nom à la première. SWC 06 l.89 ; VDM 69 l.266 */
interface LieuDeLInvocation {
  scene: Scene;
  centre: Pt;
  presents: Pick<BattleState, 'combatants' | 'zones'>;
  round?: number;
  vise?: boolean;
  proie?: Combatant;
  defunt?: Combatant;
}

const valeurDeLInvocation = (get: Get, caster: Combatant, f: Formula, opts: SummonOpts): number =>
  resolveFormula(f, caster, undefined, undefined, undefined, undefined, undefined, opts, get().catalogue);

/** L'établissement de `caster` dont le poste de `summon` fournit les gens. DSLF 060 l.49 */
const bienDuPoste = (get: Get, caster: Combatant, summon: Invocation) => ('poste' in summon && summon.poste ? bienDuHeros(get(), caster.id, summon.poste.sorte.id) : undefined);

/** La fiche et le nom de ce que `summon` appelle, sans fiche quand le culte de `caster` ne nomme aucun serviteur. */
function appele(get: Get, caster: Combatant, summon: Invocation, opts: SummonOpts): { porteur?: PorteurDeFiche; invoque: string } {
  const cat = get().catalogue;
  if ('porteur' in summon) return { porteur: summon.porteur, invoque: nomDe(caster) };
  const id = summon.creature.id === SERVITEUR_DIVIN ? serviteurDe(opts.divinite ?? culteDe(caster, cat), cat) : summon.creature.id;
  return id === undefined ? { invoque: t('codex.op.invocation.serviteur') } : { porteur: { ref: id }, invoque: refLabel('creatures', { id }, undefined, cat) };
}

/** Les Traits que `summon` ajoute à ses créatures, leur Indice au DR de l'incantation. LDB 47 l.418 */
const traitsAjoutes = (get: Get, caster: Combatant, summon: Invocation, opts: SummonOpts) =>
  (summon.addTraits ?? []).flatMap(({ indiceParDR, ...trait }) => posesOctroyees({ trait, indiceParDR }, caster, [], opts, get().catalogue));

/** Le décor que vaut, pour `summon.corps`, un mort de la rencontre. LDB 50 l.94 */
const DEPOUILLE = 'cadavre';

/** Les corps que `summon` de `caster` peut encore relever, du plus proche du centre au plus lointain : dans l'aire que nomme `opts`, sinon celle de
 *  son Sort autour du centre, les décors que l'op nomme et, quand elle nomme le `cadavre`, les morts de la rencontre, hors de ceux nés d'une invocation. LDB 50 l.94 ; LDB 42 l.110 */
export function corpsALever(get: Get<JeuAvecCatalogue>, caster: Combatant, { corps }: Pick<Invocation, 'corps'>, opts: Pick<SummonOpts, 'centre' | 'cases' | 'spellId'>): Combatant[] {
  const s = get(), { battle, scene, partyPos, gameTime, flags } = s, cat = catalogueDu(s);
  const centre = opts.centre ?? (battle ? caster.pos : partyPos);
  if (!corps || !scene || !centre) return [];
  const echelle = echelleDe(scene), sort = entreeDe('spells', opts.spellId, cat);
  const forme = sort && formeDeLaZdE(sort, caster, { zone: 0, range: 0 }, echelle, cat);
  const tiles = [...opts.cases ?? (forme ? casesDeLaZdE(forme, centre, centre, centre.z, scene) : [centre])];
  const morts = (corps.includes(DEPOUILLE) ? battle?.combatants ?? [] : []).filter((c) => c.dead && !c.summon && !isInanimate(c) && !corpsInterditAuSort(c, sort?.domain?.id, gameTime));
  const decors = scene.entities.flatMap((e) => (e.kind === 'prop' && corps.some((id) => id === e.decor?.id) && !flags[cleDuCorpsReleve(e.id)] ? decorVise(scene, e.id, cat) ?? [] : []));
  const loin = (c: Combatant): number => distanceEntre(echelle, centre, c.pos!);
  return [...morts, ...decors].filter((c) => c.pos && zoneCovers({ tiles }, c, scene, cat)).sort((a, b) => loin(a) - loin(b));
}

/** Combien de corps chaque appel du Sort `spell` de `caster`, ses options comprises, trouverait à relever (`corpsALever`), sous la liste de ceux qu'il nomme
 *  (`OpEvalCtx.corps`), pour l'IA qui l'évalue ; vide quand il n'en relève aucun. LDB 50 l.94 */
export function corpsDuSort(get: Get<JeuAvecCatalogue>, caster: Combatant, spell: Pick<SpellData, 'id' | 'effects'>): { corps?: ReadonlyMap<string, number> } {
  const appels = spellOps(spell.effects, 'caster').flatMap((o) => (o.op === 'summon' && o.corps ? [[o.corps.join(), corpsALever(get, caster, o, { spellId: spell.id }).length] as const] : []));
  return appels.length ? { corps: new Map(appels) } : {};
}

/** Les corps `releves` ne se relèvent plus, ni ne se visent ; ce qu'ils portaient reste sur eux. LDB 50 l.94 */
function prendreLesCorps(get: Get, set: SetFn, releves: readonly Combatant[]): void {
  const { battle } = get();
  const decors = releves.filter(({ id }) => {
    const mort = inBattleId(battle, id);
    if (mort) mort.corpsPerdu = {};
    return !mort;
  });
  if (decors.length) set((s) => ({ flags: { ...s.flags, ...Object.fromEntries(decors.map(({ id }) => [cleDuCorpsReleve(id), true])) } }));
}

/** Combien répondent à `summon`, les gens d'un poste moins nombreux de tous ceux qui n'y répondent pas (`sourdsALAppel`), les créatures
 *  d'un Sort plus nombreuses près d'un phénomène qui les multiplie (`foisDeLInvocation`). DSLF 060 l.49 ; VDM 87 l.63 */
function effectifAppele(get: Get, caster: Combatant, summon: Invocation, opts: SummonOpts): number {
  const poste = 'poste' in summon ? summon.poste : undefined;
  const bien = bienDuPoste(get, caster, summon);
  const manque = poste ? (bien ? sourdsALAppel(get(), bien, poste.id) : Infinity) : 0;
  const parDR = summon.countParDR && { ...summon.countParDR, amount: valeurAuDR(summon.countParDR.amount, caster, opts, get().catalogue) };
  const appelee = opts.spellId !== undefined && 'creature' in summon ? entreeDe('creatures', summon.creature.id, get().catalogue) : undefined;
  const fois = appelee ? foisDeLInvocation(phenomenesOuverts(magieDuLieu(get(), caster), get().catalogue).map(({ phenomene }) => phenomene.id), appelee.traits, get().catalogue) : 1;
  return Math.max(0, fois * (valeurDeLInvocation(get, caster, summon.count, opts) + slBonus(opts, parDR)) - manque);
}

/** Les ids que `idDe` donne aux créatures de `summon`, nées sans dé ; `null` quand leur fiche du bestiaire en demande : ils tombent
 *  d'abord, puis la clôture `poserLesInvoques` les pose, l'attente de l'appel `dejaDit` déjà. ZI 47 l.155 ; #7589 */
function naitreDAbord(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, idDe: (rang: number) => string, dejaDit: boolean): Nes | null {
  const { porteur } = appele(get, caster, summon, opts);
  const ids = porteur ? Array.from({ length: effectifAppele(get, caster, summon, opts) }, (_, i) => idDe(i)) : [];
  const ajoutes = traitsAjoutes(get, caster, summon, opts);
  if (!porteur || !ids.length || !('creature' in summon) || deDuFigurant(porteur, ajoutes, get().catalogue) === null) return { ids, des: sourceSansDe };
  ouvrirLesNaissancesPuis(get, set, { individus: ids.map((id) => ({ id, porteur, ajoutes })) },
    { verbe: 'poserLesInvoques', invocateur: caster.id, invocation: summon, opts, ids, ...(dejaDit ? { dejaDit } : {}) });
  return null;
}

/** La zone que le Sort `sort` de `caster` tient dans la scène. LDB 50 l.55 */
export const zoneDuSort = (s: Pick<Jeu, 'battle' | 'scene'>, caster: Pick<Combatant, 'id'>, sort: string, cat: Catalogue = catalogueDuProcessus()): BattleZone | undefined => zonesEnJeu(s, cat).find((z) => isFromSpell(z, sort, caster.id));

/** Fait durer jusqu'à `jusqua` au moins la zone du Sort `sort` de `caster`, et rend son milieu ; absente, elle se pose d'abord sur `centre`,
 *  à la taille que son Sort lui donne : l'Activité qui accomplit le Rituel l'a tracée. VDM 12 l.266, l.272, VDM 13 l.5-13 ; valeur maison, #6925 */
export function tenirLaZone(get: Get, set: SetFn, caster: Combatant, sort: string, centre: Pt, jusqua: number | undefined): Pt | undefined {
  const cat = get().catalogue;
  if (!zoneDuSort(get(), caster, sort, cat)) {
    const pose = garanti(entreeDe('spells', sort, cat), sort, 'Sort de la zone');
    const aire = formeDeLaZdE(pose, caster, { zone: 0, range: 0 }, echelleDe(get().scene), cat);
    const lignes: EntreeDuJournal[] = [];
    for (const op of spellOps(pose.effects, 'caster')) if (op.op === 'zone' && aire) {
      placeZoneFromOp(get, set, caster, { centre: { ...centre }, forme: aire }, op, pose.label, { scale: 'clock', until: jusqua ?? get().gameTime }, {}, lignes, sourceDuLancer(caster.id, pose, 0), pose.domain?.id);
    }
    get().ecrireAuJournal(lignes);
  }
  const zone = zoneDuSort(get(), caster, sort, cat);
  if (zone && jusqua !== undefined) ecrireLesZones(get, set, zonesEnJeu(get(), cat).map((z) => (z === zone && z.duration.scale === 'clock' && z.duration.until < jusqua ? { ...z, duration: { ...z.duration, until: jusqua } } : z)));
  return zone && milieuDeLaZone(zone);
}

/** Chaque corps de `releves` qui a de quoi se lever, et où : sa place, ou la case libre la plus proche, à l'empreinte de `pose`. LDB 50 l.94 */
function placesDesCorps(scene: Scene, presents: LieuDeLInvocation['presents'], releves: readonly Combatant[], pose: Combatant, cat: Catalogue): { corps: Combatant; pos: Pt }[] {
  const leves: { corps: Combatant; pos: Pt }[] = [];
  for (const corps of releves) {
    const debout = leves.map((l) => ({ ...pose, id: l.corps.id, pos: l.pos }));
    const [pos] = freeTilesNear(scene, { ...presents, combatants: [...presents.combatants, ...debout] }, corps.pos!, 1, pose, cat, undefined, 0);
    if (pos) leves.push({ corps, pos });
  }
  return leves;
}

/**
 * Les créatures `nes` de `summon`, chacune sur sa case autour du centre, ou à sa distance (`aDistance`), et `dire`, l'entrée de
 * chacune sous le nom qu'elle porte une fois inscrite ; à défaut, l'entrée qui dit pourquoi personne ne vient. Les recrues de l'établissement du héros répondront à
 * l'appel suivant (`aguerrirLesRecrues`). DSLF 060 l.49
 */
function convoquer(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, ici: LieuDeLInvocation, nes: Nes): { venus: Combatant[]; dire: () => EntreeDuJournal[] } {
  const centreDeZone = summon.dansLaZone && tenirLaZone(get, set, caster, summon.dansLaZone.id, ici.centre, opts.jusqua);
  const lieu = centreDeZone ? { ...ici, scene: garanti(get().scene, caster.id, 'scène de la zone'), centre: centreDeZone, vise: true } : ici;
  const { scene, presents, round, vise, proie, defunt } = lieu;
  const { catalogue: cat, gameTime } = get();
  const personne = (entree: EntreeDuJournal) => ({ venus: [], dire: () => [entree] });
  const { porteur, invoque } = appele(get, caster, summon, opts);
  const poste = 'poste' in summon ? summon.poste : undefined;
  const bien = bienDuPoste(get, caster, summon);
  if (poste && bien) aguerrirLesRecrues(get, set, bien, poste.id);
  const releves = summon.corps && corpsALever(get, caster, summon, { ...opts, centre: lieu.centre }).slice(0, nes.ids.length);
  if (!porteur || !nes.ids.length || releves?.length === 0) return personne(entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansRenfort', invoque }));
  const borne = summon.laisse;
  const [feu] = borne?.autour === 'feu' ? feuxAuContact(scene, lieu.centre, cat) : [];
  if (borne?.autour === 'feu' && !feu) return personne(entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) }));
  const camp = campDeLInvoque(get().battle, caster, summon.camp);
  const caracteristiquesFixees = Object.fromEntries(Object.entries(summon.characteristics ?? {}).map(([k, f]) => [k, valeurSansTirage(f, caster, cat)]));
  const ajoutes = traitsAjoutes(get, caster, summon, opts);
  const invoquer = (i: number): Combatant => {
    const revient = i === 0 ? defunt : undefined;
    const id = revient?.id ?? nes.ids[i];
    const { c, traits } = naitreAuxTraits(porteur, ajoutes, id, nes.des, { caracteristiquesFixees, ...(summon.facultatifs ? { optionals: [...summon.facultatifs] } : {}) }, cat);
    if (revient) c.label = revient.label;
    c.camp = camp;
    if (summon.conduite === 'soi') c.aiControlled = true;
    if (summon.size) c.size = summon.size;
    if (summon.movement) c.movement = effectiveMovement(caster, cat);
    if (summon.acquis) prendreLesAcquis(c, caster);
    if (summon.perceptionDe) c.skills = [...(c.skills ?? []).filter((s) => !refCouvre(PERCEPTION, s)), { ...PERCEPTION, characteristic: 'initiative', advances: testValue(caster, { skill: summon.perceptionDe }, undefined, cat) - effectiveChar(c, 'initiative', cat) }];
    for (const t of traits) grantTrait(c, t, undefined, cat);
    if ('blessures' in summon && summon.blessures !== undefined) poserLesBlessures(c, { ...c.wounds, current: Math.min(c.wounds.max, summon.blessures) });
    if (summon.envers) c.psychState = [...(c.psychState ?? []), { type: summon.envers.id, cible: ciblePsy.individu(caster.id), active: true }];
    return c;
  };
  const premier = invoquer(0);
  const centre = summon.aDistance === undefined ? lieu.centre : pointADistance(scene, presents, lieu.centre, valeurDeLInvocation(get, caster, summon.aDistance, opts), cat);
  const source = sourceDeLInvocation(opts);
  const fin = opts.jusqua ?? (round === undefined && opts.rounds != null ? gameTime + opts.rounds * TIME_COST.combatRound : undefined);
  const leves = releves && placesDesCorps(scene, presents, releves, premier, cat);
  const places = leves?.map((l) => l.pos)
    ?? freeTilesNear(scene, presents, proie?.pos ?? centre, nes.ids.length, premier, cat, undefined, vise && !proie ? 0 : undefined);
  const venus = places.map((pos, i) => {
    const c = i === 0 ? premier : invoquer(i);
    placeCombatant(c, scene, pos, cat, presents);
    if (defunt && i === 0) return c;
    const laisse = borne && {
      metres: valeurSansTirage(borne.metres, caster, cat), ...(borne.autour === 'lanceur' ? {} : { centre: feu ? { ...feu.pos } : pos }),
      ...(borne.sursis === undefined ? {} : { sursis: Math.max(1, valeurSansTirage(borne.sursis, c, cat)) }), ...(borne.retour ? { retour: borne.retour } : {}),
    };
    c.summon = {
      byId: caster.id,
      ...(opts.label ? { label: opts.label } : {}),
      ...(laisse ? { laisse } : {}),
      ...(laisse?.sursis === undefined && round !== undefined && opts.rounds != null && !summon.traitsSuspendus && !summon.demeure ? { expiresAtRound: round + opts.rounds } : {}),
      ...(fin !== undefined && !summon.traitsSuspendus && !summon.demeure ? { expiresAtTime: fin } : {}),
      ...(summon.dureeDouble ? { dureeDouble: summon.dureeDouble } : {}),
      ...(summon.despawnIfCasterDown ? { despawnIfSummonerDown: true } : {}),
      ...(opts.spellId ? { spellId: opts.spellId, aAccueillir: true as const } : {}), ...(opts.lancement ? { lancement: opts.lancement } : {}),
      ...(summon.ciblesDistinctes ? { ciblesDistinctes: true as const } : {}),
      ...(poste && bien ? { poste: { bien, id: poste.id } } : {}),
      ...(proie ? { empoigne: proie.id } : {}),
    };
    for (const id of summon.traitsSuspendus ?? []) suspendSource(c, { category: 'traits', id }, opts.rounds != null ? { scale: 'rounds', left: opts.rounds } : { scale: 'permanent' }, opts.label ?? invoque);
    return c;
  });
  if (!venus.length) return personne(entreeDeSansObjet(nomDe(caster), { motif: 'invocationSansCase', ...echelleDuFait(scene) }));
  if (leves) prendreLesCorps(get, set, leves.map((l) => l.corps));
  const atteints = venus.map((c) => ({ c, etats: (summon.etats ?? []).flatMap((etat) => poserLEtat(c, etat, 1, cat, { auteur: caster.id, source })) }));
  return { venus, dire: () => atteints.flatMap(({ c, etats }) => [entreeEnPresence(c, 'porteur' in summon && !summon.naissance ? 'reconstitution' : 'invocation', source), ...etats]) };
}

/**
 * Invoque la/les créature(s) de `summon` (`convoquer`) : mute la bataille (combattants et ordre) et rend l'entrée en
 * rencontre de chacune. Un héros hors de la rencontre voit venir la créature hostile une fois le geste en cours résolu
 * (`ouvrirLInvocation`), un héros engagé sans place pour elle garde l'appel sur lui ; toute autre se pose hors rencontre dans la
 * scène, près du groupe (`poserPresDuGroupe`). LDB 40 l.73, l.84 ; LDB 46 l.96
 */
export function applySummon(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts): EntreeDuJournal[] {
  const appel = appelDe(get, caster, summon, opts);
  // Un appel précédent des mêmes ops a pu ouvrir la rencontre : le héros y tient sa place.
  const present = caster.pos ? caster : inBattleId(get().battle, caster.id) ?? caster;
  if (!appel || estEnRencontre(get().battle, caster.id)) return poserLInvocation(get, set, present, summon, opts);
  const tenue = idDeLEtapeEnValidation() !== null || sequenceEnAttente(get()) || gesteOuvert(get());
  cloturer(get, set, tenue ? MAIN_RENDUE : undefined, [{ verbe: 'ouvrirLInvocation', casterId: caster.id, ...appel }]);
  return [];
}

/** L'appel qu'un héros garde sur lui tant que la créature hostile de `summon` n'a pas de place, ou que toute autre, qui ne vit pas en Rounds, n'a pas de
 *  scène où se tenir ; `null` sinon, dont celle qui surgit à une case de la rencontre (`centre`). LDB 40 l.73, l.84 ; ZI 47 l.155 ; VDM 13 l.9 */
const appelDe = (get: Get, caster: Combatant, summon: Invocation, { centre, cibleId: _cible, cases: _cases, ...opts }: SummonOpts): Appel | null => {
  if ('porteur' in summon || caster.camp !== 'groupe' || (centre && estEnRencontre(get().battle, caster.id))) return null;
  const attendSaScene = opts.rounds == null && !get().battle && !sceneDuLieu(get()) && !!membreParId(get(), caster.id);
  return summon.camp === 'adverse' || attendSaScene ? { op: summon, opts } : null;
};

/** Pose les créatures de `summon` là où se tient `caster` : dans la rencontre en cours, sinon dans la scène ; rend ce qui s'en dit. */
const poserLInvocation = (get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, nes?: Nes): EntreeDuJournal[] =>
  (get().battle ? appelerEnRencontre : poserPresDuGroupe)(get, set, caster, summon, opts, nes);

/** Joue `onInvocation` sur `casterId` pour chaque créature de ses Sorts qui vient d'arriver, dans la rencontre ou dans la scène, une seule
 *  fois. Hors du lancer (`apresCoup`), une créature née avant l'effet de son invocateur attend la fin du lancer
 *  (`cloreLeLancement`). L'effet joué quitte l'invocateur : un second lancer ne le rejoue pas. VDM 12 l.295 ; LDB 50 l.94 */
export function accueillirLesInvoques(get: Get, set: SetFn, casterId: string, sink: (entree: EntreeDuJournal) => void, apresCoup = false): void {
  const venue = (c: Combatant): boolean => c.summon?.byId === casterId && !!c.summon.aAccueillir
    && (!apresCoup || !!porteurParId(get(), casterId)?.activeEffects?.some((e) => e.sourceSpellId === c.summon!.spellId && e.effects?.some((f) => f.trigger === 'onInvocation')));
  const { battle } = get();
  const venues = [...(battle && !battle.over ? battle.combatants : []), ...invocationsEnScene(get())].filter(venue);
  const arrivees = venues.map((c) => c.id), sorts = new Set(venues.map((c) => c.summon!.spellId));
  for (const id of arrivees) {
    const accueilli = ({ aAccueillir: _fait, ...lien }: NonNullable<Combatant['summon']>) => lien;
    const enBataille = inBattleId(get().battle, id);
    const enScene = enBataille ? undefined : invocationsEnScene(get()).find((c) => c.id === id);
    if (enBataille) enBataille.summon = accueilli(enBataille.summon!);
    else if (enScene) garderLesFichesDesPnj(get, set, [{ ...enScene, summon: accueilli(enScene.summon!) }]);
    const victim = enBataille ?? invocationsEnScene(get()).find((c) => c.id === id);
    const self = porteurParId(get(), casterId);
    if (victim && self) emitCombatEvent('onInvocation', { get, set, battle: enBataille ? get().battle : null, self, sink, triggerCtx: { victim } });
  }
  const invocateur = arrivees.length ? porteurParId(get(), casterId) : undefined;
  if (!invocateur?.activeEffects) return;
  invocateur.activeEffects = invocateur.activeEffects.flatMap((e) => {
    if (!sorts.has(e.sourceSpellId) || !e.effects?.some((f) => f.trigger === 'onInvocation')) return [e];
    const effects = e.effects.filter((f) => f.trigger !== 'onInvocation');
    return effects.length ? [{ ...e, effects }] : [];
  });
  set(touchActors(get()));
}

/** Pose les créatures de `summon` hors rencontre dans la scène courante, autour de la case que `opts` nomme ou du groupe, et rend
 *  l'entrée de chacune, ou pourquoi personne n'y vient. Vide quand leurs dés tombent d'abord. LDB 46 l.96 */
function poserPresDuGroupe(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, dejaNes?: Nes): EntreeDuJournal[] {
  const { partyPos } = get(), scene = sceneDuLieu(get());
  const centre = opts.centre ?? partyPos;
  if (!scene || !centre) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  const nes = dejaNes ?? naitreDAbord(get, set, caster, summon, opts, () => get().forgerUnId('invocation'), false);
  if (!nes) return [];
  const { venus, dire } = convoquer(get, set, caster, summon, opts, { scene, centre, vise: !!opts.centre, presents: pnjsEnPlace(get()) }, nes);
  for (const c of venus) poserEnScene(get, set, c);
  return dire();
}

/** Pose les créatures de `summon` dans la rencontre en cours, et rend ce qui s'en dit ; sans place, l'appel reste sur `caster`
 *  (`appelDe`). Vide quand leurs dés tombent d'abord. */
function appelerEnRencontre(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, nes?: Nes): EntreeDuJournal[] {
  const lignes = rejoindreLaRencontre(get, set, caster, summon, opts, false, nes) ?? [];
  const appel = appelDe(get, caster, summon, opts);
  if (!appel || !sansPlace(lignes)) return lignes;
  caster.appelsEnAttente = avecLAppel(caster, { ...appel, sansPlace: garanti(get().scene, caster.id, 'scène de la rencontre').id });
  return [...lignes, entreeDeLAttente(caster, appel, get().catalogue)];
}

/** Les créatures de `summon` posées dans la rencontre en cours, autour de `caster` ou de la case que `opts` nomme, l'entrée
 *  de chacune, ou pourquoi personne n'y vient ; `null` quand leurs dés tombent d'abord (`naitreDAbord`). */
function rejoindreLaRencontre(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, dejaDit: boolean, dejaNes?: Nes): EntreeDuJournal[] | null {
  const { battle, scene, catalogue: cat, forgerUnId } = get();
  const centre = opts.centre ?? caster.pos;
  if (!battle || !scene || !centre) return [entreeDeSansObjet(nomDe(caster), { motif: 'invocationHorsRencontre' })];
  const base = battle.combatants.length;
  // Des nés d'un autre lieu, dont un id est pris, renaissent.
  const nes = dejaNes?.ids.every((id) => !inBattleId(battle, id)) ? dejaNes : naitreDAbord(get, set, caster, summon, opts, (i) => `summon-${caster.id}-${battle.round}-${base + i}-${i}`, dejaDit);
  if (!nes) return null;
  const defunt = 'porteur' in summon ? inBattleId(battle, caster.id) : undefined;
  const visee = inBattleId(battle, opts.cibleId);
  const proie = summon.empoigne && visee?.pos && visee.id !== caster.id && peutEtreEmpoigne(visee) ? visee : undefined;
  const { venus, dire } = convoquer(get, set, caster, summon, opts, { scene, centre, vise: !!opts.centre, presents: battle, round: battle.round, proie, defunt }, nes);
  const prises: EntreeDuJournal[] = [];
  for (const c of venus) {
    if (defunt && c.id === defunt.id) battle.combatants[battle.combatants.indexOf(defunt)] = c;
    else inscrireEnBataille(battle, c, caster.id);
    if (summon.engage && visee && !isOutOfAction(visee, cat)) prises.push(...engage(c, visee, cat));
    if (!proie) continue;
    prises.push(...engage(c, proie, cat), ...applyOps(proie, reglesDEmpoignade(cat).init, { idNeuf: forgerUnId, caster: c, auteurId: c.id, source: GRAPPLE_SOURCE, catalogue: cat })); // LDB 14 l.157
  }
  if (venus.length) set({ battle: { ...battle } });
  return [...dire(), ...prises];
}

/** `id` tient-il une place dans la rencontre `battle`, encore disputée ? */
const estEnRencontre = (battle: BattleState | null, id: string): boolean => !!battle && !battle.over && !!inBattleId(battle, id)?.pos;

type Appel = NonNullable<Combatant['appelsEnAttente']>[number];

/** L'invocation dit-elle dans `lignes` que ses créatures n'ont trouvé aucune place ? */
const sansPlace = (lignes: readonly EntreeDuJournal[]): boolean => lignes.some((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'invocationSansCase');

const avecLAppel = (h: Combatant, appel: Appel): Appel[] => [...(h.appelsEnAttente ?? []), appel];

/** L'entrée de l'appel `appel` que `casterId` garde sur lui jusqu'à la prochaine scène. */
const entreeDeLAttente = (caster: Combatant, { op, opts }: Appel, cat: Catalogue): EntreeDuJournal => ({
  sorte: 'differe', echeance: 'prochaineScene', nom: nomDeLInvoque(op, cat), source: sourceDeLInvocation(opts),
  fait: { genre: 'presence', cible: caster.id, camp: campDeLInvoque(null, caster, op.camp), raison: 'invocation', valeur: 1 },
});

/** La clôture `ouvrirLInvocation` : l'appel que `casterId` vient de subir se joue, ou reste sur lui (`jouerLAppel`). */
export function ouvrirLInvocation(get: Get, set: SetFn, { casterId, op, opts }: Extract<Cloture, { verbe: 'ouvrirLInvocation' }>): void {
  jouerLAppel(get, set, casterId, { op, opts }, false);
}

/** Joue l'appel `appel` de `casterId` : il rejoint la rencontre où il se bat, sinon ouvre son combat dans la scène où le
 *  groupe se tient avec lui ; sans l'une ni l'autre, ou sans place pour la créature, l'appel reste sur lui
 *  (`appelsEnAttente`), ce que le journal dit une fois (`dejaDit`). Il ne se perd qu'avec lui, mort ou sorti de la
 *  partie. LDB 40 l.73, l.84 */
function jouerLAppel(get: Get, set: SetFn, casterId: string, appel: Appel, dejaDit: boolean, nes?: Nes): void {
  const s = get();
  const { op, opts } = appel;
  const caster = membreParId(s, casterId);
  const dire = (lignes: EntreeDuJournal[]) => journaliser(get, set, lignes, 'information', { actorId: casterId });
  if (!caster || caster.dead) return dire([entreeDeConsequencePerdue({ libelle: nomDeLInvoque(op, s.catalogue) }, 'cible')]);
  if (opts.jusqua !== undefined && s.gameTime >= opts.jusqua) return dire([entreeDeSansObjet(nomDe(caster), { motif: 'invocationDissipee', invoque: nomDeLInvoque(op, s.catalogue) })]);
  const enScene = !s.battle && sceneDuLieu(s) && s.party.some((h) => h.id === casterId);
  const lignes = estEnRencontre(s.battle, casterId) ? rejoindreLaRencontre(get, set, caster, op, opts, dejaDit, nes)
    : !enScene ? []
    : adverseAuGroupe(campDeLInvoque(null, caster, op.camp)) ? ouvrirLeCombatDesInvoques(get, set, caster, op, opts, dejaDit, nes) : poserPresDuGroupe(get, set, caster, op, opts, nes);
  if (!lignes || (enScene && !lignes.length)) return;
  if (lignes.length && !sansPlace(lignes)) {
    dire(lignes);
    return accueillirLesInvoques(get, set, casterId, (entree) => dire([entree]), true);
  }
  const garde: Appel = lignes.length ? { op, opts, sansPlace: garanti(s.scene, casterId, 'scène de l’appel').id } : appel;
  set(ecrireActeur(get(), casterId, (h) => ({ ...h, appelsEnAttente: avecLAppel(h, garde) })));
  dire([...(appel.sansPlace === undefined ? lignes : []), ...(dejaDit ? [] : [entreeDeLAttente(caster, appel, s.catalogue)])]);
}

/** Rien ne tient-il la main du groupe, hors de toute rencontre ? */
const sansRienEnCours = (s: Jeu): boolean => detientLAutoriteDuJeu(s) && !s.battle && !sequenceEnAttente(s) && !surfaceTientLaMain(s);

/** La reconstitution de `respawn` échue attend-elle le groupe, faute d'une rencontre disputée dans sa scène ? Middenheim 38 p.115 */
export const attendLeGroupe = ({ battle, scene }: Pick<Jeu, 'battle' | 'scene'>, { sceneId }: ScheduledRespawn): boolean => !battle || !!battle.over || scene?.id !== sceneId;

/** Joue les reconstitutions échues de la scène où le groupe se tient, à la place du défunt : l'hostile ouvre son combat, tout autre
 *  se pose dans la scène ; celle que son `cancelFlag` désamorce s'éteint. Middenheim 38 p.115 ; LRCC 65 l.84 */
function jouerLesRetours(get: Get, set: SetFn): void {
  const s = get();
  const scene = sceneDuLieu(s);
  const du = scene && s.scheduledEffects.find(({ respawn, executeAt }) => respawn && executeAt <= s.gameTime && (respawn.sceneId ?? scene.id) === scene.id);
  if (!du?.respawn || !sansRienEnCours(s)) return;
  set({ scheduledEffects: s.scheduledEffects.filter((e) => e !== du) });
  if (!du.cancelFlag || !s.flags[du.cancelFlag]) {
    const { caster, summon } = du.respawn;
    const defunt = caster as Combatant;
    const jouer = adverseAuGroupe(campDeLInvoque(null, defunt, summon.camp)) ? ouvrirLeCombatDesInvoques : poserPresDuGroupe;
    journaliser(get, set, jouer(get, set, defunt, summon, { centre: caster.pos }) ?? [], 'information', {});
  }
  jouerLesRetours(get, set);
}

/** Joue les appels qu'attendent les héros du groupe dès qu'il se tient dans une scène et que rien ne tient la main, à la fin de
 *  chaque appel de la partie (`partie.ts`), sauf ceux que cette scène a déjà laissés sans place. LDB 40 l.73, l.84 */
export function jouerLesAppelsEnAttente(get: Get, set: SetFn): void {
  jouerLesRetours(get, set);
  attaquerLesMaitres(get, set);
  const s = get();
  const scene = sceneDuLieu(s);
  const jouable = (a: Appel): boolean => a.sansPlace !== scene?.id;
  const appeles = s.party.filter((h) => h.appelsEnAttente?.some(jouable));
  if (!appeles.length || !scene || !sansRienEnCours(s)) return;
  set(ecrireActeur(s, appeles.map((h) => h.id), ({ appelsEnAttente = [], ...h }) => {
    const restent = appelsEnAttente.filter((a) => !jouable(a));
    return { ...h, ...(restent.length ? { appelsEnAttente: restent } : {}) };
  }));
  for (const h of appeles) for (const appel of h.appelsEnAttente!.filter(jouable)) jouerLAppel(get, set, h.id, appel, true);
}

/** Les créatures de la scène qui se sont retournées contre un héros (op `allegeance.contre`) l'attaquent, dès que rien ne tient la main :
 *  adversaires, elles gardent leur place et leur fiche. VDM 12 l.360-364 */
function attaquerLesMaitres(get: Get, set: SetFn): void {
  const s = get();
  const scene = sceneDuLieu(s);
  if (!scene || !sansRienEnCours(s)) return;
  const tournees = s.fichesDesPnj.flatMap(({ sceneId, fiche }) =>
    (sceneId === scene.id && !fiche.dead && scene.entities.some((e) => e.id === fiche.id) && effetAgissant(fiche, 'allegeance')?.allegeance?.contre ? [fiche] : []));
  if (!tournees.length) return;
  const encounter: EncounterDef = { id: `retournees-${tournees[0].id}`, members: tournees.map((c) => ({ entityId: { id: c.id } })) };
  garderLesFichesDesPnj(get, set, tournees.map((c) => ({ ...c, camp: 'ennemis', activeEffects: c.activeEffects?.filter((e) => !e.allegeance) })));
  set({ scene: { ...garanti(get().scene, scene.id, 'scène du groupe'), encounters: [...scene.encounters, encounter] } });
  get().lancerLeCombat(encounter.id);
  set((x) => (x.scene ? { scene: { ...x.scene, encounters: x.scene.encounters.filter((e) => e.id !== encounter.id) } } : {}));
}

/** Ouvre, dans la scène du groupe, le combat des créatures hostiles que `summon` appelle autour de lui : leur rencontre
 *  entre dans la scène, à la case que `opts` nomme ou près de lui, avec leurs fiches (`fichesDesPnj`), se lance (`lancerLeCombat`), puis en sort : les invoqués
 *  vivent dans la seule bataille, comme ceux qu'on y appelle ; `null` quand leurs dés tombent d'abord (`naitreDAbord`).
 *  LDB 40 l.73, l.84 ; ZI 47 l.155 */
function ouvrirLeCombatDesInvoques(get: Get, set: SetFn, caster: Combatant, summon: Invocation, opts: SummonOpts, dejaDit = false, dejaNes?: Nes): EntreeDuJournal[] | null {
  const { partyPos, party } = get();
  const scene = garanti(sceneDuLieu(get()), caster.id, 'scène du groupe');
  const rencontre = `invocation-${caster.id}`;
  const nes = dejaNes?.ids.every((id, i) => id === idDeLEnnemi(rencontre, i)) ? dejaNes : naitreDAbord(get, set, caster, summon, opts, (i) => idDeLEnnemi(rencontre, i), dejaDit);
  if (!nes) return null;
  const { venus, dire } = convoquer(get, set, caster, summon, opts, {
    scene, centre: opts.centre ?? partyPos, vise: !!opts.centre, presents: { combatants: [{ ...('porteur' in summon ? party[0] : caster), pos: partyPos }], zones: zonesEnJeu({ scene }, get().catalogue) },
    round: 1,
  }, nes);
  if (!venus.length) return dire();
  const { entities, encounter } = buildEncounter({
    id: rencontre,
    enemies: venus.map((c) => ({ ...corpsDuPorteur(garanti(c.porteurDeFiche, c.id, 'fiche de l’invoqué')), pos: garanti(c.pos, c.id, 'case de l’invoqué'), z: c.pos?.z })),
  });
  set({
    scene: { ...scene, entities: [...scene.entities, ...entities], encounters: [...scene.encounters, encounter] },
    fichesDesPnj: registreAvecLesFiches(get().fichesDesPnj, scene.id, venus),
  });
  get().lancerLeCombat(rencontre);
  removeEntities(get, set, venus.map((c) => c.id));
  set((s) => (s.scene ? { scene: { ...s.scene, encounters: s.scene.encounters.filter((e) => e.id !== rencontre) } } : {}));
  return dire();
}

/**
 * Dissipe les invocations expirées, au franchissement de Round ou à la fin d'une prise : durée écoulée (`round` a dépassé
 * `expiresAtRound`), lanceur hors de combat (`despawnIfSummonerDown`) OU cible de la prise libérée (`empoigne`, VDM 69 l.271). Chacune sort de la rencontre
 * (`sortirDeLaRencontre`, raison `finDInvocation`), puis quitte la bataille (combattants, et ordre par `sortirDeLOrdre`) ;
 * rend leurs faits. Une créature qui a passé une `laisse` à sursis y gagne d'abord ses Rounds. LDB 46 l.96 ; LDB 47 l.29 ; LDB 50 l.43, l.94, l.106 ; LDB 43 l.234 ; RM 48 l.435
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

/** À la fin de son Tour, l'invocation `c` que sa laisse ramène (`retour`) revient à la case libre la plus proche de son lanceur. VDM 63 l.151 */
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

/** Les invocations posées dans la scène courante, hors celles que tient la rencontre en cours. LDB 46 l.96 */
export function invocationsEnScene(s: Pick<Jeu, 'battle' | 'scene' | 'fichesDesPnj'>): Combatant[] {
  return s.fichesDesPnj.flatMap(({ sceneId, fiche }) => (fiche.summon && sceneId === s.scene?.id && !enRencontre(s, fiche.id) ? [fiche] : []));
}

/** La rencontre en cours tient-elle l'invocation `id` ? Elle seule y met alors fin (`purgeExpiredSummons`). LDB 46 l.96 */
const enRencontre = ({ battle }: Pick<Jeu, 'battle'>, id: string): boolean => !!battle && !battle.over && !!inBattleId(battle, id);

/** L'invocation `c`, au sortir de la rencontre, reste-t-elle dans la scène : née d'un Sort ou bornée à l'horloge, sans échéance de
 *  Rounds ni prise qui la tienne ? LDB 46 l.96 ; VDM 12 l.70 ; EDOC 104 l.52 ; VDM 69 l.271 */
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
  set({ scene: addEntity(scene!, { id: c.id, kind: 'personnage', ...corpsDuPorteur(garanti(c.porteurDeFiche, c.id, 'fiche de l’invoqué')), pos: { x, y } } as SceneEntity, z, catalogue) });
  garderLesFichesDesPnj(get, set, [c]);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Retire de leurs scènes, courante ou quittées, les invocations que `partie` désigne et rend leurs sorties. LDB 46 l.96, l.163 */
export function retirerLesInvocationsEnScene(get: Get, set: SetFn, partie: (c: Readonly<Combatant>) => boolean): EntreeDuJournal[] {
  const a: Applique = [];
  for (const { sceneId, fiche } of get().fichesDesPnj.filter((g) => partie(g.fiche) && !enRencontre(get(), g.fiche.id))) {
    sortirDeLaRencontre(structuredClone(fiche) as Combatant, 'finDInvocation', null, a, get().catalogue);
    retirerDeSaScene(get, set, sceneId, [fiche.id]);
  }
  return a;
}

/** Rend à chaque créature qui se tient en un lieu où sa durée double (`dureeDouble`) la moitié des `minutes` qui vont passer, et aux
 *  effets que son Sort tient sur elle et sur son invocateur. VDM 12 l.297, l.394 */
export function doublerLaVieDesInvoques(get: Get, set: SetFn, minutes: number): void {
  const { battle, gameTime, catalogue } = get();
  const lieu = faitsDuLieu(get);
  const rendu = minutes / 2;
  const doubles = [...(battle && !battle.over ? battle.combatants : []), ...(sceneDuLieu(get()) ? invocationsEnScene(get()) : [])]
    .filter((c) => c.summon?.dureeDouble && c.summon.expiresAtTime !== undefined && c.summon.expiresAtTime > gameTime && evalCondition(c.summon.dureeDouble, combatConditionCtx(c, { catalogue }, lieu), catalogue));
  if (!rendu || !doubles.length) return;
  const reculer = (c: Combatant, { spellId, byId }: NonNullable<Combatant['summon']>): Combatant => ({
    ...c, activeEffects: c.activeEffects?.map((e) => (spellId && e.duration.scale === 'clock' && isFromSpell(e, spellId, byId) ? { ...e, duration: { ...e.duration, until: e.duration.until + rendu } } : e)),
  });
  for (const { id, summon } of doubles) {
    const lien = { ...summon!, expiresAtTime: summon!.expiresAtTime! + rendu };
    const enBataille = inBattleId(get().battle, id);
    if (enBataille) Object.assign(enBataille, reculer(enBataille, lien), { summon: lien });
    else garderLesFichesDesPnj(get, set, invocationsEnScene(get()).filter((c) => c.id === id).map((c) => ({ ...reculer(c, lien), summon: lien })));
    if (actorIn(get(), lien.byId)) set(ecrireActeur(get(), lien.byId, (c) => reculer(c, lien)));
  }
}

/** Dissipe les invocations posées en scène à leur échéance (`expiresAtTime`), ou quand tombe le lanceur qui les tient
 *  (`despawnIfSummonerDown`). LDB 46 l.96 ; LDB 50 l.43 */
export function purgerLesInvocationsEnScene(get: Get, set: SetFn): void {
  const { gameTime, catalogue } = get();
  get().ecrireAuJournal(retirerLesInvocationsEnScene(get, set, ({ summon }) => {
    if (!summon) return false;
    if (summon.expiresAtTime !== undefined && gameTime >= summon.expiresAtTime) return true;
    const lanceur = summon.despawnIfSummonerDown ? actorIn(get(), summon.byId) : undefined;
    return !!lanceur && isOutOfAction(lanceur, catalogue);
  }));
}

/** Retire de `battle`, et de la scène où elles étaient posées, les invocations que `partie` désigne et rend leurs sorties. LDB 46 l.96, l.163 */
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

/** L'invoqué `id` s'en va, en rencontre ou en scène, et rend sa sortie ; rien de qui n'est pas invoqué. VDM 12 l.364 */
export function renvoyerLInvoque(get: Get, set: SetFn, id: string): EntreeDuJournal[] {
  const lui = (c: Readonly<Combatant>): boolean => c.id === id && !!c.summon;
  const { battle } = get();
  return [...retirerLesInvocationsEnScene(get, set, lui), ...(battle ? retirerLesInvocations(get, set, battle, lui) : [])];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** Pose les invoqués, leurs dés tombés ; l'invocateur sorti de la partie entre-temps n'amène personne. #7589 */
    poserLesInvoques: (get, set, { invocateur, invocation, opts, ids, dejaDit = false, faces }) => {
      const caster = porteurParId(get(), invocateur);
      if (!caster) return;
      const nes = { ids, des: sourceAuxFaces(new Map(Object.entries(faces))).des };
      const appel = appelDe(get, caster, invocation, opts);
      if (appel) jouerLAppel(get, set, invocateur, appel, dejaDit, nes);
      else {
        get().ecrireAuJournal(poserLInvocation(get, set, caster, invocation, opts, nes));
        accueillirLesInvoques(get, set, invocateur, (entree) => get().ecrireAuJournal([entree]), true);
      }
    },
  },
} satisfies FragmentDeTables;
