/**
 * LES PIÈGES D'UNE BATAILLE : au déploiement, chaque piégeur d'un camp qui en a eu le temps (`ScenarioEnBataille.pieges`) en pose un sur le plateau, hors du bord
 * adverse, à l'insu des autres camps ; au combat, qui le traverse l'aperçoit ou le déclenche (`traverserUnPiege`), et l'on peut les chercher et les désarmer.
 * CRB 027 l.100-180 ; MyEdO/game#8113
 */
import { entreeDe, regle as regleDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Pieges, SorteDePiege } from '../data/schemas/grammaire/piege';
import { catalogueDu } from '../engine/catalogueDu';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import type { GesteOffertPorte } from '../engine/gesteOffert';
import { issueDeTest } from '../engine/issueDeTest';
import { retirerLesUnites } from '../engine/items/inventaire';
import { weaponFromItem } from '../engine/items/lots';
import { entreeDeGeste } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { OpsCtx } from '../engine/ops/contexte';
import { maxBy } from '../engine/pick';
import { desarmementDuPiege, duretePourLaFouille, flowDuPiege, reperageDuPiege } from '../engine/pieges';
import { campOf, CAMPS_ADVERSES } from '../engine/relations';
import { peutTenter } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { distanceEntre } from '../engine/grid';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { seedStream, tirerAuPoids } from '../lib/hash';
import { enSecret } from './approches';
import { graineDuTirage } from './battleRng';
import { campsPresents } from './blocs';
import { bus, EVT } from './bus';
import { runCombatFlow } from './combat/triggeredTest';
import { ecrireLesZones } from './combatPlacement';
import type { GestesDe } from './classesDesActions';
import { combattantsAPlacer, estOuvert, sePlace } from './deploiement';
import type { IdDeCombattantAPlacer, IdDeSorteDePiege } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { placesDuCamp } from './monde/bordsDuPlateau';
import { casesDuRect, inRect, occupied, tientDebout } from './monde/combatGeometry';
import { inBattleId } from './monde/combatants';
import { auContact } from './monde/footprint';
import { tileKey, type Pt } from './monde/path';
import { porteEnJeu, rectJouable, type Scene } from './monde/scene';
import { piegeConnuDe, type BattleZone } from './monde/zones';
import { aiDriven, controlsCombatant } from './netOwnership';
import { deposerAuSol } from './objetsAuSol';
import { refuserGeste } from './refusVisible';
import { jetEnSecret } from './testSansFenetre';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { PoseDePiege } from './etatDeBataille';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** La règle des pièges du catalogue `cat` ; `undefined` : il n'en a pas. CRB 027 l.100-180 */
const regleDesPieges = (cat: Catalogue): Pieges | undefined => entreeDe('regles', 'pieges', cat)?.pieges;

/** L'objet que `c` laisse au piège `sorte` : son piège, ou une lame qu'il ne tient pas ; `null` : il n'en a pas, `undefined` : il n'en faut pas. */
function objetDuPiege(c: Combatant, sorte: SorteDePiege): ItemInstance | null | undefined {
  if (!sorte.objet && !sorte.lame) return undefined;
  return c.items?.find((i) => !i.destroyed && (sorte.objet ? i.trappingId === sorte.objet.id : !!i.bladed && !i.equipped)) ?? null;
}

/** `c` peut-il poser un piège : formé, d'un camp qui en a eu le temps, debout sur le plateau, et sans en avoir déjà tenté un. PUR. */
function peutPieger(s: EnJeu, c: Combatant): boolean {
  const pieges = s.battle?.scenario?.pieges, regle = regleDesPieges(catalogueDu(s));
  return !!pieges && !!regle && pieges.camps.some((camp) => camp === c.camp) && sePlace(c, s.battle!.combatants, catalogueDu(s))
    && !pieges.poses.some((p) => p.poseur === c.id) && peutTenter(c, { skill: regle.pose }, catalogueDu(s));
}

/** Les pièges que `id` peut poser au déploiement, selon ce qu'il porte ; aucun si le siège ne le place pas. PUR. */
export function piegesAPoser(s: EnJeu, id: string): SorteDePiege[] {
  const c = inBattleId(s.battle, id);
  if (!c || !estOuvert(s) || !controlsCombatant(s, c) || !peutPieger(s, c)) return [];
  return regleDesPieges(catalogueDu(s))!.sortes.filter((x) => objetDuPiege(c, x) !== null && casesAPieger(s, c, x).length > 0);
}

/** Y a-t-il une porte à l'une des arêtes de la case `p` ? */
const auPiedDUnePorte = (scene: Scene, { x, y, z = 0 }: Pt): boolean => (scene.walls ?? []).some((w) => porteEnJeu(scene, w) && (w.z ?? 0) === z
  && ((w.x === x && w.y === y) || (w.side === 'N' ? w.x === x && w.y === y + 1 : w.side === 'E' && w.x === x - 1 && w.y === y)));

/** Où `c` peut poser le piège `sorte` : les cases libres du plateau hors du bord adverse, sans autre piège des siens, au pied d'une porte s'il le veut. PUR. */
function casesAPieger(s: EnJeu, c: Combatant, sorte: SorteDePiege): Pt[] {
  const { battle, scene } = s, cat = catalogueDu(s);
  if (!battle || !scene || !c.pos) return [];
  const z = c.pos.z ?? 0, debout = tientDebout(scene, c.pos, occupied(scene, battle, c, cat), cat);
  const enc = garanti(scene.encounters.find((e) => e.adversaire && e.siege === battle.siege), scene.id, 'rencontre à camps');
  const adverses = CAMPS_ADVERSES.slice(0, campsPresents(battle).length).filter((camp) => camp !== c.camp)
    .flatMap((camp) => placesDuCamp(scene, enc, camp, campsPresents(battle).length, battle.scenario?.encercle, cat, regleDuCatalogue('deploiement-profondeur-cases', cat)));
  const pris = new Set((battle.zones ?? []).flatMap((x) => (piegeConnuDe(x, campOf(c)) ? x.tiles.map((p) => tileKey(p.x, p.y, p.z ?? 0)) : [])));
  return casesDuRect(rectJouable(scene)).map((p) => ({ ...p, z })).filter((p) => debout(p.x, p.y, z) && !adverses.some((r) => inRect(p, r))
    && !pris.has(tileKey(p.x, p.y, z)) && (!sorte.aLaPorte || auPiedDUnePorte(scene, p)));
}

/** Les sortes de pièges que le siège peut encore poser, tous ses piégeurs confondus. PUR. */
export const sortesAPoser = (s: EnJeu): SorteDePiege[] => [...new Set(combattantsAPlacer(s, catalogueDu(s)).flatMap((id) => piegesAPoser(s, id)))];

/** Un piégeur du siège au déploiement : les pièges qu'il peut poser et ses chances sur cent d'y réussir, ou ce qu'a donné celui qu'il a tenté. */
export interface PiegeurEnVue { id: string; nom: string; sortes: { id: string; label: string; chances: number }[]; pose: { piege: string; issue: PoseDePiege['issue'] } | null }

/** Les piégeurs que le siège place. PUR. */
export function piegeursEnVue(s: EnJeu): PiegeurEnVue[] {
  const cat = catalogueDu(s), regle = regleDesPieges(cat);
  return !regle ? [] : combattantsAPlacer(s, cat).flatMap((id) => {
    const c = garanti(inBattleId(s.battle, id), id, 'piégeur'), pose = s.battle!.scenario!.pieges?.poses.find((p) => p.poseur === id);
    const sortes = piegesAPoser(s, id).map((x) => ({ id: x.id, label: x.label, chances: enSecret(c, { skill: regle.pose }, x.difficulty, cat).cible.valeur }));
    return pose || sortes.length ? [{ id, nom: nomDe(c), sortes, pose: pose ? { piege: garanti(regle.sortes.find((x) => x.id === pose.sorte), pose.sorte, 'sorte de piège').label, issue: pose.issue } : null }] : [];
  });
}

/** Les cases où le siège pose le piège `sorteId` de `id`. PUR. */
export function casesDuPiege(s: EnJeu, id: string, sorteId: string): Pt[] {
  const sorte = piegesAPoser(s, id).find((x) => x.id === sorteId);
  return sorte ? casesAPieger(s, inBattleId(s.battle, id)!, sorte) : [];
}

/** `id` tente son Test de Piégeage pour le piège `sorte` en `p` : réussi, le piège est au plateau, avec ce qu'il y laisse, connu de son seul camp ; Maladresse, il en
 *  pâtit. CRB 027 l.102-104, l.152-160 */
function tenterLaPose(get: Get, set: SetFn, id: string, sorte: SorteDePiege, p: Pt): void {
  const { catalogue: cat, battle } = get(), regle = garanti(regleDesPieges(cat), id, 'règle des pièges');
  const poseur = garanti(inBattleId(battle, id), id, 'piégeur'), { jet, cible } = enSecret(poseur, { skill: regle.pose }, sorte.difficulty, cat);
  const issue = issueDeTest(jetEnSecret(jet, cible, cat), { requis: 0 }, cat);
  const pose: PoseDePiege = { poseur: id, camp: garanti(CAMPS_ADVERSES.find((camp) => camp === poseur.camp), id, 'camp du piégeur'), sorte: sorte.id, issue: issue.reussi ? 'pose' : issue.maladresse ? 'maladresse' : 'rate' };
  const objet = objetDuPiege(poseur, sorte) ?? undefined;
  set((s) => {
    const combatants = s.battle!.combatants.map((c) => {
      if (c.id !== id || !objet || !issue.reussi) return c;
      const sans = structuredClone(c); // #2097
      retirerLesUnites(sans, { [objet.uid]: 1 }, [], undefined, cat);
      return sans;
    });
    return { battle: { ...s.battle!, combatants, scenario: { ...s.battle!.scenario!, pieges: { ...s.battle!.scenario!.pieges!, poses: [...s.battle!.scenario!.pieges!.poses, pose] } } } };
  });
  if (issue.reussi) {
    const reperage = reperageDuPiege(regle, issue.sl), degats = objet?.bladed ? degatsDeLaLame(objet, cat) : 0;
    const zone: BattleZone = {
      id: get().forgerUnId('zone'), label: sorte.label, tiles: [p], duration: { scale: 'permanent' }, source: { kind: 'regle', id: 'pieges' },
      onCross: structuredClone(flowDuPiege(regle, sorte, reperage, degats)), // #2097
      piege: { sorte: sorte.id, poseur: id, camp: campOf(poseur), reperage, connus: [campOf(poseur)], ...(objet ? { objet: { ...structuredClone(objet), equipped: false, inside: undefined, qty: undefined } } : {}) },
    };
    ecrireLesZones(get, set, [...get().battle!.zones ?? [], zone]);
  } else if (issue.maladresse) {
    const corps = inBattleId(get().battle, id)!;
    runCombatFlow({ get, set, target: corps, caster: corps, label: sorte.label }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [...sorte.maladresse] } });
  }
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les Dégâts imprimés de la lame `objet`, sans la Force de qui la tient. CRB 027 l.160 */
function degatsDeLaLame(objet: ItemInstance, cat: Catalogue): number {
  const { damage } = weaponFromItem(objet, undefined, undefined, undefined, cat);
  return 'flat' in damage ? damage.flat : 0;
}

/** À l'ouverture, les piégeurs que le jeu mène posent chacun un piège, tiré au poids de ceux qu'il peut poser, dans le passage le plus étroit entre les camps. MyEdO/game#8113 */
export function piegerSansSiege(get: Get, set: SetFn): void {
  const regle = regleDesPieges(get().catalogue);
  if (!regle) return;
  for (const { id } of get().battle!.combatants.filter((c) => aiDriven(get(), c))) {
    const s = get(), c = garanti(inBattleId(s.battle, id), id, 'piégeur');
    if (!peutPieger(s, c)) continue;
    const possibles = regle.sortes.filter((x) => objetDuPiege(c, x) !== null && casesAPieger(s, c, x).length > 0);
    if (!possibles.length) continue;
    const sorte = tirerAuPoids(possibles, seedStream(graineDuTirage())), cases = casesAPieger(s, c, sorte), libres = new Set(cases.map((p) => tileKey(p.x, p.y)));
    const scene = garanti(s.scene, id, 'scène'), echelle = echelleDe(scene), adversaires = s.battle!.combatants.filter((x) => x.pos && campOf(x) !== campOf(c) && x.camp !== 'neutre');
    const bouchees = (p: Pt): number => [-1, 0, 1].reduce((n, dx) => n + [-1, 0, 1].filter((dy) => !libres.has(tileKey(p.x + dx, p.y + dy))).length, 0);
    const ecart = (p: Pt): number => (adversaires.length ? Math.abs(Math.min(...adversaires.map((x) => distanceEntre(echelle, p, x.pos!))) - distanceEntre(echelle, p, c.pos!)) : 0);
    const place = maxBy(cases, (p) => bouchees(p) - ecart(p))?.item;
    if (place) tenterLaPose(get, set, id, sorte, place);
  }
}

/** Ce qui empêche `id` de poser le piège `sorteId` en `vers` ; `null` : il l'y pose. PUR. */
export function refusDePieger(s: EnJeu, id: string, sorteId: string, vers: Pt): RaisonDuRefus | null {
  const c = inBattleId(s.battle, id);
  if (!c || !piegesAPoser(s, id).some((x) => x.id === sorteId)) return { motif: 'deploiementClos' };
  return casesDuPiege(s, id, sorteId).some((p) => p.x === vers.x && p.y === vers.y && p.z === (vers.z ?? 0)) ? null : { motif: 'horsDuDeploiement', qui: nomDe(c) };
}

/** Les actions que `creerActionsDesPieges` joue. */
export interface ActionsDesPieges {
  /** Fait poser par un combattant à placer le piège `sorte`, à la pause du premier Round ; refusé et dit par `refusDePieger`. CRB 027 l.100-180 */
  poserUnPiege: (aPlacerId: IdDeCombattantAPlacer, sorte: IdDeSorteDePiege, vers: Pt) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  poserUnPiege: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDesPieges>;

export function creerActionsDesPieges(get: Get, set: SetFn) {
  return {
    poserUnPiege: (aPlacerId: IdDeCombattantAPlacer, sorteId: IdDeSorteDePiege, vers: Pt) => {
      const refus = refusDePieger(get(), aPlacerId, sorteId, vers);
      if (refus) return void refuserGeste(get, set, refus);
      tenterLaPose(get, set, aPlacerId, garanti(piegesAPoser(get(), aPlacerId).find((x) => x.id === sorteId), sorteId, 'piège offert'), { x: vers.x, y: vers.y, z: vers.z ?? 0 });
    },
  } satisfies FabriqueDuNoyau;
}

/** Un geste de piégeur à l'id `id`, nommé `label`, qui joue `test` avec Avantage si `avantage`, puis `op`. */
function gesteDePiege(id: string, label: string, test: Extract<Flow, { kind: 'test' }>['test'], avantage: boolean, op: Extract<Flow, { kind: 'effet' }>): GesteOffertPorte {
  const jet: Flow = { kind: 'test', test, reussite: op, echec: EMPTY_FLOW };
  const faveur: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantReverseToken', sens: 'avantage', skill: garanti(test.skill, id, 'Compétence du geste'), jusquALaFinDuTourDuPorteur: true }] } };
  return { id: `pieges/${id}`, ref: { category: 'regles', id: 'pieges' }, icon: 'scenario/piege', effet: {
    label, bonus: 0, duration: { scale: 'permanent' }, source: { kind: 'regle', id: 'pieges' }, gesteOffert: { flow: avantage ? { kind: 'sequence', etapes: [faveur, jet] } : jet },
  } };
}

/** Les gestes de `c` sur les pièges : chercher ceux que le camp d'en face a pu poser, désarmer chacun de ceux qu'il connaît à son contact, avec Avantage sur le sien. CRB 027 l.126-138 */
export function gestesDesPieges(s: Pick<Jeu, 'battle' | 'scene'>, c: Combatant, cat: Catalogue): GesteOffertPorte[] {
  const regle = regleDesPieges(cat), { battle, scene } = s;
  if (!regle || !battle || !c.pos) return [];
  const op = (geste: { geste: 'chercher' } | { geste: 'desarmer'; zone: string }): Extract<Flow, { kind: 'effet' }> => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'piegeAlentour', ...geste }] } });
  const craints = battle.scenario?.pieges?.camps.some((camp) => camp !== campOf(c)) ?? false;
  const connus = (battle.zones ?? []).filter((z) => piegeConnuDe(z, campOf(c)) && z.tiles.some((p) => auContact(scene, c, { ...c, id: z.id!, size: undefined, footprint: undefined, pos: { x: p.x, y: p.y, z: p.z ?? 0 } }, cat)));
  return [
    ...(craints && peutTenter(c, { skill: regle.reperer }, cat) ? [gesteDePiege('chercher', t('piege.chercher'), { skill: regle.reperer, difficulty: 'intermediaire' }, true, op({ geste: 'chercher' }))] : []),
    ...(peutTenter(c, { skill: regle.pose }, cat) ? connus : []).flatMap((z) => {
      const sorte = garanti(regle.sortes.find((x) => x.id === z.piege!.sorte), z.piege!.sorte, 'sorte de piège');
      return [gesteDePiege(`desarmer/${z.id}`, t('piege.desarmer', { piege: dataLabel(z.label) }), { skill: regle.pose, difficulty: desarmementDuPiege(regle, sorte) }, z.piege!.poseur === c.id, op({ geste: 'desarmer', zone: z.id! }))];
    }),
  ];
}

/** Ôte du plateau le piège `z` et pose au sol, à sa case, l'objet qu'il tenait. */
function leverLePiege(get: Get, set: SetFn, z: BattleZone): void {
  ecrireLesZones(get, set, (get().battle!.zones ?? []).filter((x) => x.id !== z.id));
  if (z.piege!.objet) deposerAuSol(get, set, [z.piege!.objet], z.tiles[0]);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le crochet d'`applyOps` qui JOUE l'op `piegeAlentour` (`OpsCtx.onPiegeAlentour`). CRB 027 l.126-138 */
export function crochetDesPieges(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onPiegeAlentour'>> {
  return {
    onPiegeAlentour: (op, cible, { issue }) => {
      const { battle, scene, catalogue } = get(), regle = regleDesPieges(catalogue);
      if (!battle || !scene || !regle || !cible.pos) return [];
      const qui = { id: cible.id, nom: nomDe(cible) }, zones = battle.zones ?? [];
      if (op.geste === 'desarmer') {
        const z = zones.find((x) => x.id === op.zone && x.piege);
        if (!z) return [];
        leverLePiege(get, set, z);
        return [entreeDeGeste(qui, { verbe: 'desarmerLePiege', piege: dataLabel(z.label) })];
      }
      const rayon = regle.fouilleM / sceneMetresPerTile(scene);
      const camp = campOf(cible), echelle = echelleDe(scene), dr = issue?.sl ?? 0;
      const vus = zones.filter((z) => z.piege && !piegeConnuDe(z, camp) && z.tiles.some((p) => (p.z ?? 0) === (cible.pos!.z ?? 0) && distanceEntre(echelle, p, cible.pos!) <= rayon) && dr >= duretePourLaFouille(z.piege.reperage));
      if (vus.length) ecrireLesZones(get, set, zones.map((z) => (vus.includes(z) ? { ...z, piege: { ...z.piege!, connus: [...z.piege!.connus, camp] } } : z)));
      return vus.length ? vus.map((z) => entreeDeGeste(qui, { verbe: 'repererLePiege', piege: dataLabel(z.label) })) : [entreeDeGeste(qui, { verbe: 'neRepererAucunPiege' })];
    },
  };
}

/** À la fin de la bataille, chaque piège que nul n'a déclenché se lève (`leverLePiege`). CRB 091 l.55 */
export function leverLesPieges(get: Get, set: SetFn): void {
  for (const z of get().battle?.zones?.filter((x) => x.piege) ?? []) leverLePiege(get, set, z);
}
