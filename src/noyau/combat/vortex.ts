/**
 * LES VORTEX ALÉATOIRES : une zone de combat qui se déplace (`BattleZone.vortex`), à sa pose puis à la fin du tour de son
 * lanceur, et touche ce qu'elle balaie (`toucherLesCouverts`). Direction, Test, dés : une étape chacun, au siège du lanceur.
 * Celle que son lanceur dirige (`vortex.dirige`) suit le cap ou la place qu'il lui donne ; sans Tableau de mouvements, elle ne porte
 * que l'aire des effets de son Sort. VDM 02 l.70-97 ; HEPG 46 l.133, l.243 ; LRCC 23 l.269
 */
import { casesDansLaPortee, distanceEntre, porteeEnCases, rayonDuDisque } from '../../engine/grid';
import { DIR8_ORDER, secteurDe, type Dir8 } from '../../geometry/dir8';
import { echelleDe } from '../../geometry/grid';
import { quantiteParDR, valeurSansTirage } from '../../engine/formule';
import { isOutOfAction } from '../../engine/conditions';
import { dissipateSpell, isFromSpell } from '../../engine/dispel';
import { spellOps } from '../../engine/flowCore';
import { sortDansSaZone, spellIsOffensive } from '../../engine/polariteDesOps';
import { campOf, effectivelyHostile } from '../../engine/relations';
import type { DiceSpec } from '../../engine/dice';
import { inanimateCombatant } from '../../engine/inanimate';
import { idDeLaStructure } from '../../engine/structures';
import { reprouve } from '../../engine/magic';
import type { SpellData } from '../../data';
import { entreeDeLaCollection, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { nomDe } from '../../engine/nom';
import { campDuJet, type EntreeDuJournal } from '../../engine/journal';
import { testValue } from '../../engine/skills';
import { deplacementDuVortex, findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs';
import { dataLabel } from '../../data/schemas/dataLabel';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { bus, EVT } from '../bus';
import { battleRng } from '../battleRng';
import { changerLesZones, revealPurpose } from '../combatEffects';
import {
  choixDUneIssue,
  cleDuPoint,
  collapseStructure,
  domaineDe,
  issuesDImpact,
  markActed,
  toucherLesCouverts,
  eprouverLApproche,
} from '../combatFlow';
import { journaliser } from '../combatLog';
import { agressionDe, choixAverti, consentir, franchirLaPorte, sortSEnPrendA } from '../infraction';
import { jouerLAgression } from '../triggeredEffects';
import { touchActors } from '../combatOrParty';
import { designeGaranti } from '../ligneDeJet';
import { quitterLesAires } from '../combatPlacement';
import { refusHorsDEtatDAgir } from '../refusDuTour';
import { pushStep } from '../cascade';
import { tenuParUnHumain } from '../sieges';
import { choiceStep, openSequence, pousseSi, pushChoice, pushDie, pushMono, surfaceOf, tableStep } from '../rollSeam';
import { rollSansPilote } from '../testSansFenetre';
import type { BuiltCascadeStep } from '../stepBrand';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep, EtapeDeVortex } from '../pendings';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { corpsDuCouple, inBattleId } from '../monde/combatants';
import { apparenceDArete } from '../monde/facades';
import { estUneEchelle, structureIsDown, type Scene } from '../monde/scene';
import type { Pt } from '../monde/path';
import {
  auCoeur,
  balayes,
  centreAuContact,
  clampZoneTiles,
  discTiles,
  entreeDeDeplacement,
  entreeDeZone,
  etiquetteDeLaZone,
  inMapBounds,
  semisDeLaPart,
  trajetDuVortex,
  zoneTraversee,
  type BattleZone,
  type VortexDeZone,
} from '../monde/zones';
import { occupants } from '../monde/combatGeometry';
import { meilleurCap } from '../monde/vortex';
import { jouerLesFinsDEffet } from './triggeredTest';

type ZoneVortex = BattleZone & { id: string; vortex: VortexDeZone };
const estVortex = (z: BattleZone): z is ZoneVortex => z.vortex !== undefined && z.id !== undefined;

const ENJEU = 'vdm-mouvement-du-vortex';
/** Le choix de ne pas mener la zone. */
const LAISSER = 'laisser';

/** Le Tableau de mouvements du vortex `zone`, que lui donne son op. */
const tableauDe = (zone: ZoneVortex) => garanti(zone.vortex.mouvement.mouvements, zone.id, 'Tableau de mouvements du vortex');

/** Le vortex `id` en jeu et son lanceur. */
function vortexDe(get: Get, id: string): { zone: ZoneVortex; lanceur: Combatant } | undefined {
  const { battle } = get();
  const zone = battle?.zones?.filter(estVortex).find((z) => z.id === id);
  const lanceur = zone?.casterId ? inBattleId(battle, zone.casterId) : undefined;
  return zone && lanceur ? { zone, lanceur } : undefined;
}

/** Remplace la zone `zone` du combat, ou la retire et le dit quand `suivante` est `null`. */
export function changerLaZone(get: Get, set: SetFn, zone: BattleZone & { id: string }, suivante: BattleZone | null): EntreeDuJournal[] {
  const { zones = [] } = garanti(get().battle, zone.id, 'combat de la zone');
  const finies = changerLesZones(get, set, zones.flatMap((z) => (z.id !== zone.id ? [z] : suivante ? [suivante] : [])));
  return suivante ? finies : [entreeDeZone(zone, 'dissipee'), ...finies];
}

/** Le centre où naît le vortex `zone` de `lanceur` vers `cap`, et ceux qu'il couvre là et à qui son Sort s'en prend. VDM 02 l.78 ; LDB 40 l.25-31 */
function departDuVortex(get: Get, { vortex: { rayon, lancer } }: ZoneVortex, lanceur: Combatant, cap: Dir8): { centre: Pt; agresses: Combatant[] } {
  const { scene, battle, catalogue: cat } = get();
  const centre = centreAuContact(scene, { ...lanceur, pos: garanti(lanceur.pos, lanceur.id, 'case du lanceur') }, rayon, cap, cat);
  const presents = (battle?.combatants ?? []).filter((c) => !isOutOfAction(c, cat));
  return { centre, agresses: balayes(scene, presents, [centre], rayon, cat).filter((c) => sortSEnPrendA(lanceur, c, lancer.spell, cat)) };
}

/** Retire le vortex `id`, que son lanceur n'a pas lancé. LDB 41 l.76 */
export function dissiperLeVortex(get: Get, set: SetFn, id: string): EntreeDuJournal[] {
  const v = vortexDe(get, id);
  return v ? changerLaZone(get, set, v.zone, null) : [];
}

/** Invoque les vortex que déclare `vortex.mouvement`, chacun au cap que le lanceur choisit : le siège qui le tient à une étape,
 *  sinon le meilleur (`meilleurCap`), de ceux qu'aucun dieu qui le tient ne réprouve tant qu'il en reste ; `auPoint`, il est déjà en place.
 *  VDM 02 l.78 ; VDM 07 l.465 ; HEPG 42 l.225 */
export function invoquerLesVortex(get: Get, set: SetFn, lanceur: Combatant, zone: BattleZone, vortex: VortexDeZone): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  const pilote = tenuParUnHumain(get(), lanceur.id);
  for (let n = 0; n < (vortex.mouvement.nombre ?? 1); n++) {
    const id = get().forgerUnId('zone');
    const neuve: ZoneVortex = { ...structuredClone(zone), id, vortex: structuredClone(vortex) }; // #2097
    const battle = garanti(get().battle, id, 'combat du vortex');
    battle.zones = [...(battle.zones ?? []), neuve];
    if (vortex.mouvement.auPoint) { lignes.push(entreeDeZone(neuve, 'posee')); continue; }
    const { catalogue: cat } = get();
    const faits = (c: Dir8) => departDuVortex(get, neuve, lanceur, c).agresses.map(agressionDe);
    const permis = DIR8_ORDER.filter((c) => !faits(c).some((f) => reprouve(lanceur, f, cat)));
    const { cap } = meilleurCap({ ...lanceur, pos: garanti(lanceur.pos, lanceur.id, 'case du lanceur') }, vortex.lancer.spell, { ...vortex.mouvement, mouvements: tableauDe(neuve) }, vortex.rayon,
      battle.combatants.filter((c) => !isOutOfAction(c, get().catalogue)), get().scene, { landProb: 1, refEnemy: null, horizon: 1, catalogue: cat }, cat, permis.length ? permis : DIR8_ORDER);
    if (n === 0) lignes.push(entreeDeZone(neuve, 'posee'));
    if (!pilote) { lignes.push(...lancerVers(get, set, id, cap)); continue; }
    pushChoice(set, (i) => ({
      id: `vortexCap-${id}-${i}`, kind: 'vortexCap', actorId: lanceur.id, icon: 'navigation/des', label: t('step.vortex.cap', { sort: dataLabel(zone.label) }),
      ...DIR8_ORDER.reduce<{ options: NonNullable<CascadeStep['options']>; defaultChoice?: string }>((choix, c) => choixAverti(get(), lanceur, choix, [c], faits(c), cap, cat), {
        options: DIR8_ORDER.map((c) => ({ key: c, label: dataLabel(libelleDeValeur(dir8Schema, c)) })), defaultChoice: cap,
      }),
      meta: { differeLaSuite: true, vortex: { zoneId: id } },
    }));
  }
  return lignes;
}

/** Pose le vortex `id` au contact de son lanceur vers `cap`, admis par la porte, puis joue le Test de sa trajectoire ; refusé, il
 *  se dissipe. VDM 02 l.78 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function lancerVers(get: Get, set: SetFn, id: string, cap: Dir8): EntreeDuJournal[] {
  const v = vortexDe(get, id);
  if (!v?.lanceur.pos) return v ? changerLaZone(get, set, v.zone, null) : [];
  const { zone, lanceur } = v;
  const { catalogue: cat, scene } = get();
  const { centre, agresses } = departDuVortex(get, zone, lanceur, cap);
  const passe = franchirLaPorte(get, set, lanceur, agresses.map(agressionDe), { mode: 'vortex', zoneId: id, cap }, { enchaine: true });
  if (passe === 'attend') return [];
  if (passe === 'perdu') return dissiperLeVortex(get, set, id);
  changerLaZone(get, set, zone, { ...zone, tiles: clampZoneTiles(discTiles(centre, zone.vortex.rayon, centre.z, echelleDe(scene)), scene?.dimensions), vortex: { ...zone.vortex, centre } });
  const { test } = deplacementDuVortex(tableauDe(zone), cat);
  const { difficulty } = test;
  const lignes = agresses.flatMap((c) => jouerLAgression(get, set, passe, lanceur, c));
  if (surfaceOf(get, lanceur.id)) {
    pushMono(set, (i) => ({
      id: `vortexTrajectoire-${id}-${i}`, kind: 'vortexTrajectoire', icon: 'navigation/des', label: t('step.vortex.trajectoire', { sort: dataLabel(zone.label) }),
      actor: lanceur, ligne: { test, combat: { kind: 'test' } }, difficulty, stake: combatStakeRef(ENJEU, undefined, cat), meta: { differeLaSuite: true, vortex: { zoneId: id, cap } },
    }), cat);
    return lignes;
  }
  const teste = designeGaranti(test, id);
  return [...lignes, ...rollSansPilote(get, lanceur, teste, testValue(lanceur, test, undefined, cat), difficulty, battleRng(), (jet) => {
    suivreLaTrajectoire(get, set, { zoneId: id, cap }, jet.success);
    return [{ sorte: 'jet', camp: campDuJet(nomDe(lanceur), { teste, difficulte: difficulty }, jet), reussi: jet.success }];
  })];
}

/** Le Test réussi garde le cap choisi ; raté, le Tableau de mouvements le tire. VDM 02 l.79 */
function suivreLaTrajectoire(get: Get, set: SetFn, { zoneId, cap }: EtapeDeVortex, reussi: boolean): void {
  if (reussi && cap) { ouvrirLaDistance(get, set, zoneId, cap); return; }
  const v = vortexDe(get, zoneId);
  if (v) pushStep(set, () => etapeDeDirection(get, v.zone), revealPurpose('combat', false));
}

/** L'étape qui tire la direction du vortex `zone` à son Tableau de mouvements. VDM 02 l.82-97 */
const etapeDeDirection = (get: Get, zone: ZoneVortex): BuiltCascadeStep | undefined => tableStep({
  id: `vortexDirection-${zone.id}-${garanti(get().battle, zone.id, 'combat du vortex').round}`, kind: 'vortexDirection', icon: 'navigation/des', actorId: zone.casterId,
  label: t('step.vortex.direction', { sort: dataLabel(zone.label) }), table: { tableId: tableauDe(zone).id },
  stake: combatStakeRef(ENJEU, undefined, get().catalogue), meta: { differeLaSuite: true, vortex: { zoneId: zone.id } },
});

/** Ouvre le dé de la distance du vortex `zoneId` vers `cap` : celui de son Tableau, ou `des`, dont son lanceur le dirige. */
function ouvrirLaDistance(get: Get, set: SetFn, zoneId: string, cap: Dir8, des?: DiceSpec): void {
  const v = vortexDe(get, zoneId);
  if (!v) return;
  pushDie(set, {
    id: `vortexDistance-${zoneId}`, kind: 'vortexDistance', icon: 'navigation/des', label: t('step.vortex.distance', { sort: dataLabel(v.zone.label) }),
    spec: des ?? deplacementDuVortex(tableauDe(v.zone), get().catalogue).distance, unite: 'm', actorId: v.lanceur.id, meta: { differeLaSuite: true, vortex: { zoneId, cap } },
  }, revealPurpose('combat', false));
}

/** Les murs et portes debout de `scene` sans Structure, chacun un objet inanimé sur son arête, hors de la bataille. VDM 09 l.303 */
export const obstaclesNus = (scene: Scene, cat: Catalogue): Combatant[] => (scene.walls ?? [])
  .filter((w) => !w.structure && !estUneEchelle(w) && !structureIsDown(scene, w))
  .map((w) => {
    const apparence = garanti(entreeDeLaCollection(cat['structureAppearance.json'] ?? [], apparenceDArete(scene, w), cat), idDeLaStructure(w), 'apparence de l’arête');
    return { ...inanimateCombatant({ id: idDeLaStructure(w), label: apparence.label, refId: apparence.id, bodyShape: 'structure' }, cat), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: w.z ?? 0 } };
  });

/** Le rayon du cœur `coeur` d'un vortex de `lanceur`, dans l'unité du plan de `scene`. VDM 09 l.301 */
const rayonDuCoeur = (scene: Scene | null, coeur: NonNullable<VortexDeZone['mouvement']['coeur']>, lanceur: Combatant, cat: Catalogue): number =>
  rayonDuDisque('diameter', valeurSansTirage(coeur.diametre, lanceur, cat), echelleDe(scene));

/** Touche `mover` et l'autre corps de son couple, qui parcourent `path`, par chaque vortex où ils entrent, et par son cœur, une
 *  fois chacun par déplacement du vortex. VDM 07 l.491 ; VDM 09 l.301-303 */
export function toucherQuiEntre(get: Get, set: SetFn, mover: Combatant, path: readonly Pt[]): void {
  const { battle, catalogue: cat, scene } = get();
  for (const zone of battle?.zones?.filter(estVortex) ?? []) {
    const { touches, touchesAuCoeur = [], centre, rayon, lancer, mouvement: { coeur } } = zone.vortex;
    const lanceur = vortexDe(get, zone.id)?.lanceur;
    if (!touches || !lanceur) continue;
    const disque = (r: number) => ({ tiles: discTiles(centre, r, centre.z, echelleDe(scene)), altitude: zone.altitude });
    const nuage = disque(rayon), auCentre = coeur && disque(rayonDuCoeur(scene, coeur, lanceur, cat));
    for (const c of corpsDuCouple(battle, mover)) {
      if (isOutOfAction(c, cat)) continue;
      const parLeNuage = !touches.includes(c.id) && zoneTraversee(nuage, c, path, scene, cat) ? [c] : [];
      const parLeCoeur = auCentre && !touchesAuCoeur.includes(c.id) && zoneTraversee(auCentre, c, path, scene, cat) ? [c] : [];
      if (!parLeNuage.length && !parLeCoeur.length) continue;
      touches.push(...parLeNuage.map((x) => x.id));
      zone.vortex.touchesAuCoeur = touchesAuCoeur;
      touchesAuCoeur.push(...parLeCoeur.map((x) => x.id));
      journaliser(get, set, toucherLesCouverts(get, set, lanceur, lancer, parLeNuage, coeur && { effets: coeur.effets, cibles: parLeCoeur }), 'etat', { actorId: c.id });
    }
  }
}

/** Déplace le vortex `zoneId` de `metres` vers `cap`, ou le laisse sur place, puis touche une fois chacun de ceux qu'il balaie ;
 *  hors de la carte, ou éphémère, il disparaît. VDM 02 l.79-97 ; VDM 10 l.542 */
function deplacer(get: Get, set: SetFn, zoneId: string, cap: Dir8 | null, metres: number): EntreeDuJournal[] {
  const v = vortexDe(get, zoneId);
  if (!v) return [];
  const { zone, lanceur } = v;
  const { catalogue: cat, scene, battle } = get();
  const { rayon, mouvement, lancer, ephemere } = zone.vortex;
  const echelle = echelleDe(scene);
  const trajet = trajetDuVortex(zone.vortex.centre, cap, casesDansLaPortee(metres, echelle), echelle);
  const centre = trajet[trajet.length - 1];
  if (!mouvement.mouvements) return [entreeDeDeplacement(zone, cap, metres), ...porterLAire(get, set, v, centre)];
  const surLaCarte = (centres: readonly Pt[]) => clampZoneTiles(centres.flatMap((p) => discTiles(p, rayon, p.z, echelle)), scene?.dimensions);
  const tiles = surLaCarte([centre]).filter((t) => semisDeLaPart(t).some((p) => inMapBounds(scene?.dimensions, p)));
  const { combatants, round } = garanti(battle, zoneId, 'combat du vortex');
  const aSonAltitude = (c: Combatant): boolean => (c.altitude ?? 0) === (zone.altitude ?? 0); // LDB 85 l.437
  const presents = combatants.filter((c) => !isOutOfAction(c, cat) && aSonAltitude(c));
  const obstacles = scene && mouvement.coeur ? obstaclesNus(scene, cat).filter(aSonAltitude) : [];
  const couverts = balayes(scene, presents, trajet, rayon, cat);
  const coeur = mouvement.coeur && { effets: mouvement.coeur.effets, cibles: auCoeur(scene, [...presents, ...obstacles], trajet, rayonDuCoeur(scene, mouvement.coeur, lanceur, cat), cat) };
  const arrivee: ZoneVortex = { ...zone, tiles, vortex: { ...zone.vortex, centre, deplaceAu: round, touches: couverts.map((c) => c.id), ...(coeur ? { touchesAuCoeur: coeur.cibles.map((c) => c.id) } : {}) } };
  const demeure = tiles.length > 0 && !ephemere;
  const etiquette = etiquetteDeLaZone(zone);
  const lignes = [entreeDeDeplacement(zone, cap, metres), ...changerLaZone(get, set, zone, arrivee)];
  if (demeure && etiquette) eprouverLApproche(get, set, etiquette, zone.vortex.centre, centre);
  bus.emit(EVT.ANIM_AOE, { de: lanceur.id, centre, tiles: surLaCarte(trajet), sort: lancer.spell.id, ...domaineDe(lancer.spell) });
  lignes.push(...toucherLesCouverts(get, set, lanceur, lancer, couverts, coeur));
  for (const o of obstacles.filter((x) => x.effondree)) collapseStructure(get, set, o);
  if (!demeure) lignes.push(...changerLaZone(get, set, arrivee, null));
  const petits = mouvement.petits;
  if (petits && cap && metres <= petits.jusquA && tiles.length) {
    const nombre = Math.min(petits.max, quantiteParDR(petits.nombre, { drDIncantation: lancer.res.sl, drDOption: lancer.drDOption }, lanceur, cat));
    for (let n = 0; n < nombre; n++) produireUnPetit(get, set, arrivee, petits, rayonDuDisque('diameter', valeurSansTirage(petits.diametre, lanceur, cat), echelle));
  }
  set(touchActors(get()));
  return lignes;
}

/** Les combattants que couvre la zone `zone`, à son altitude. LDB 47 l.28 ; LDB 85 l.437 */
const occupantsDe = (get: Get, { tiles, altitude, vortex }: Pick<BattleZone, 'tiles' | 'altitude'> & { vortex: Pick<VortexDeZone, 'centre'> }): Combatant[] =>
  occupants(get().scene, get().battle?.combatants ?? [], { centre: { ...vortex.centre, altitude }, cases: tiles }, get().catalogue);

/** Met en `centre` la zone d'un Sort sans Tableau de mouvements : l'aire de ses effets la suit, qui n'y est plus les perd, qui elle
 *  rejoint les prend jusqu'à l'échéance du lancer. HEPG 46 l.243 ; LRCC 23 l.269 */
function porterLAire(get: Get, set: SetFn, { zone, lanceur }: { zone: ZoneVortex; lanceur: Combatant }, centre: Pt): EntreeDuJournal[] {
  const { scene, battle } = get();
  const { rayon, lancer, centre: quitte } = zone.vortex;
  const { spell, duree } = lancer;
  const { combatants, round } = garanti(battle, zone.id, 'combat de la zone');
  const tiles = clampZoneTiles(discTiles(centre, rayon, centre.z, echelleDe(scene)), scene?.dimensions);
  const dedans = occupantsDe(get, zone);
  const lignes = changerLaZone(get, set, zone, { ...zone, tiles, vortex: { ...zone.vortex, centre, deplaceAu: round } });
  bus.emit(EVT.ANIM_AOE, { de: lanceur.id, centre, tiles, sort: spell.id, ...domaineDe(spell) });
  const aire = { ...centre, rayon };
  for (const c of combatants) {
    const suivent = (c.activeEffects ?? []).filter((e) => e.aire && isFromSpell(e, spell.id, lanceur.id) && e.aire.x === quitte.x && e.aire.y === quitte.y);
    for (const e of suivent) e.aire = { ...aire };
    if (suivent.length) quitterLesAires(get, set, c);
  }
  const rejoints = spellOps(spell.effects, 'target').length ? occupantsDe(get, { tiles, altitude: zone.altitude, vortex: { centre } }).filter((c) => !dedans.includes(c)) : [];
  if (rejoints.length) lignes.push(...toucherLesCouverts(get, set, lanceur, { ...lancer, aire, duree: duree.defaultUntilTime === undefined ? { defaultDurationRounds: zone.rounds } : duree }, rejoints));
  set(touchActors(get()));
  return lignes;
}

/** Où `choix` d'`etapeDuCap` porte la zone de `v` ; `undefined` : elle reste, ou un dé en décide. HEPG 46 l.133, l.243 ; LRCC 23 l.269 */
function arriveeDe(get: Get, { zone, lanceur }: { zone: ZoneVortex; lanceur: Combatant }, choix: string): Pt | undefined {
  const { centre, mouvement: { dirige } } = zone.vortex;
  const { metres, action } = garanti(dirige, zone.id, 'direction de la zone');
  if (choix === LAISSER) return undefined;
  if (action) {
    const [x, y] = choix.split(',').map(Number);
    return lanceur.pos && { ...lanceur.pos, x, y };
  }
  if (typeof metres === 'object' && 'sides' in metres) return undefined;
  const echelle = echelleDe(get().scene);
  const trajet = trajetDuVortex(centre, dir8Schema.parse(choix), casesDansLaPortee(valeurSansTirage(metres, lanceur, get().catalogue), echelle), echelle);
  return trajet[trajet.length - 1];
}

/** Ceux que `choix` d'`etapeDuCap` porte sous la zone de `v` et à qui son Sort s'en prend. LDB 40 l.25-31 */
function agressesPar(get: Get, v: { zone: ZoneVortex; lanceur: Combatant }, choix: string): Combatant[] {
  const centre = arriveeDe(get, v, choix);
  if (!centre) return [];
  const { zone, lanceur } = v;
  const { rayon, lancer: { spell } } = zone.vortex;
  const dedans = occupantsDe(get, zone);
  const sort = sortDansSaZone(spell);
  return occupantsDe(get, { tiles: discTiles(centre, rayon, centre.z, echelleDe(get().scene)), altitude: zone.altitude, vortex: { centre } })
    .filter((c) => !dedans.includes(c) && sortSEnPrendA(lanceur, c, sort, get().catalogue));
}

/** L'étape où `lanceur`, qui peut agir, met la zone `zone` qu'il dirige : un cap, ou un emplacement pour son Action
 *  (`issuesDImpact`), à défaut le hasard de son Tableau ou la place qu'elle a ; `undefined` : rien ne se choisit. Une zone qui blesse
 *  va par défaut au plus proche adversaire, si aucun dieu ne l'y réprouve. HEPG 46 l.133, l.243 ; LRCC 23 l.269 ; LDB 40 l.25-31 */
function etapeDuCap(get: Get, zone: ZoneVortex, lanceur: Combatant): BuiltCascadeStep | undefined {
  const { battle, scene, catalogue: cat } = get();
  const { rayon, centre, mouvement: { mouvements, dirige }, lancer: { spell } } = zone.vortex;
  const { combatants, round, acted } = garanti(battle, zone.id, 'combat de la zone');
  const { metres, action } = garanti(dirige, zone.id, 'direction de la zone');
  const fixes = typeof metres === 'object' && 'sides' in metres ? undefined : valeurSansTirage(metres, lanceur, cat);
  if (fixes === 0 || (action && (acted || !lanceur.pos))) return undefined;
  const echelle = echelleDe(scene);
  const offensif = spellIsOffensive(sortDansSaZone(spell), cat);
  const faits = (choix: string) => agressesPar(get, { zone, lanceur }, choix).map(agressionDe);
  const issues = action && lanceur.pos ? issuesDImpact(get, lanceur, lanceur.pos, porteeEnCases(fixes ?? 0, echelle),
    (p) => occupantsDe(get, { tiles: discTiles(p, rayon, p.z, echelle), altitude: zone.altitude, vortex: { centre: p } }), (p) => faits(cleDuPoint(p))) : [];
  const permise = issues.find((i) => !i.reprouvee);
  const [proche] = combatants.flatMap((c) => (c.pos && !isOutOfAction(c, cat) && effectivelyHostile(lanceur, c) ? [c.pos] : []))
    .sort((a, b) => distanceEntre(echelle, centre, a) - distanceEntre(echelle, centre, b));
  const mieux = action
    ? permise?.adverses.length && !occupantsDe(get, zone).some((c) => campOf(c) !== campOf(lanceur)) ? cleDuPoint(permise.point) : undefined
    : offensif && proche ? secteurDe({ x: proche.x - centre.x, y: proche.y - centre.y }) : undefined;
  const caps = (action ? [] : DIR8_ORDER).reduce<{ options: NonNullable<CascadeStep['options']>; defaultChoice?: string }>((choix, c) => choixAverti(get(), lanceur, choix, [c], faits(c), LAISSER, cat), {
    options: DIR8_ORDER.map((c) => ({ key: c, label: dataLabel(libelleDeValeur(dir8Schema, c)) })), defaultChoice: mieux ?? LAISSER,
  });
  return choiceStep({
    id: `vortexCap-${zone.id}-${round}`, kind: 'vortexCap', actorId: lanceur.id, icon: 'navigation/des', label: t('step.vortex.dirige', { sort: dataLabel(zone.label) }),
    options: [
      ...(action ? choixDUneIssue(get, lanceur, issues, (p) => faits(cleDuPoint(p))).options : caps.options),
      { key: LAISSER, label: t(mouvements ? 'step.vortex.laisserFaire' : 'step.vortex.laisser') },
    ],
    defaultChoice: caps.defaultChoice, meta: { differeLaSuite: true, vortex: { zoneId: zone.id } },
  });
}

/** Joue le choix `choix` d'`etapeDuCap` pour la zone `zoneId` : un cap, l'emplacement que paie l'Action du lanceur, ou `LAISSER`. La
 *  porte ne l'admet pas : la zone reste. LDB 40 l.25-31 ; LDB 41 l.76 */
export function dirigerVers(get: Get, set: SetFn, zoneId: string, choix: string): EntreeDuJournal[] {
  const v = vortexDe(get, zoneId);
  if (!v) return [];
  const { zone, lanceur } = v;
  const { mouvements, dirige } = zone.vortex.mouvement;
  const { metres, action } = garanti(dirige, zone.id, 'direction de la zone');
  if (choix === LAISSER) {
    if (mouvements) pushStep(set, () => etapeDeDirection(get, zone), revealPurpose('combat', false));
    return [];
  }
  if (action && (get().battle?.acted || !lanceur.pos)) return [];
  const agresses = agressesPar(get, v, choix);
  const passe = franchirLaPorte(get, set, lanceur, agresses.map(agressionDe), { mode: 'vortexDirige', zoneId, choix }, { enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return [];
  const centre = arriveeDe(get, v, choix);
  const lignes = agresses.flatMap((c) => jouerLAgression(get, set, passe, lanceur, c));
  if (action) {
    set({ battle: markActed(get, set) });
    return [...lignes, ...porterLAire(get, set, v, garanti(centre, zoneId, 'emplacement de la zone'))];
  }
  const cap = dir8Schema.parse(choix);
  if (typeof metres !== 'object' || !('sides' in metres)) return [...lignes, ...deplacer(get, set, zone.id, cap, valeurSansTirage(metres, lanceur, get().catalogue))];
  ouvrirLaDistance(get, set, zone.id, cap, metres);
  return lignes;
}

/** La zone `zone` que `lanceur` ne tient plus tombe, les effets de son Sort avec elle. HEPG 46 l.243 */
function lacher(get: Get, set: SetFn, zone: ZoneVortex, lanceur: Combatant): EntreeDuJournal[] {
  const lignes = changerLaZone(get, set, zone, null);
  const retraits = dissipateSpell(garanti(get().battle, zone.id, 'combat de la zone').combatants, zone.vortex.lancer.spell.id, lanceur.id, lignes, get().catalogue);
  for (const { porteur, echus } of retraits) lignes.push(...jouerLesFinsDEffet(get, set, porteur, echus));
  set(touchActors(get()));
  return lignes;
}

/** Produit au centre de `parent` un vortex plus petit, qui se déplace une fois aussitôt. VDM 10 l.542 */
function produireUnPetit(get: Get, set: SetFn, parent: ZoneVortex, petits: NonNullable<VortexDeZone['mouvement']['petits']>, rayon: number): void {
  const { touches: _touches, touchesAuCoeur: _touchesAuCoeur, ...mobile } = parent.vortex;
  const { lancer, mouvement: { mouvements } } = mobile;
  const { perRound: _perRound, onCross: _onCross, ...zone } = parent;
  const petit: ZoneVortex = {
    ...structuredClone(zone), id: get().forgerUnId('zone'), tiles: clampZoneTiles(discTiles(parent.vortex.centre, rayon, parent.vortex.centre.z, echelleDe(get().scene)), get().scene?.dimensions), // #2097
    vortex: structuredClone({ ...mobile, rayon, ephemere: true as const, mouvement: { mouvements }, lancer: { ...lancer, spell: { ...lancer.spell, damage: petits.degats, effects: petits.effets as SpellData['effects'] } } }), // #2097
  };
  const battle = garanti(get().battle, petit.id, 'combat du vortex');
  battle.zones = [...(battle.zones ?? []), petit];
  pushStep(set, () => etapeDeDirection(get, petit), revealPurpose('combat', false));
}

/** Ouvre le déplacement de ce Round des vortex du lanceur `parId`, à la fin de son tour, ou de tous ceux qui ne se sont pas
 *  déplacés, à la fin du Round ; `false` : aucun n'est dû. Celui que son lanceur dirige attend son choix (`etapeDuCap`) ; hors d'état
 *  d'agir, il le laisse au Tableau, ou le lâche. La séquence reprend le passage de tour. VDM 02 l.82 ; HEPG 46 l.133, l.243 */
export function ouvrirLeDeplacementDesVortex(get: Get, set: SetFn, parId?: string): boolean {
  const { battle } = get();
  if (!battle || battle.over) return false;
  const steps: BuiltCascadeStep[] = [];
  for (const z of battle.zones?.filter(estVortex) ?? []) {
    const lanceur = vortexDe(get, z.id)?.lanceur;
    if (!lanceur) { get().ecrireAuJournal(changerLaZone(get, set, z, null)); continue; }
    if (z.vortex.deplaceAu === battle.round || (parId !== undefined && z.casterId !== parId)) continue;
    const { mouvements, dirige } = z.vortex.mouvement;
    if (!dirige) { pousseSi(steps, etapeDeDirection(get, z)); continue; }
    const tenue = !refusHorsDEtatDAgir(lanceur, get().catalogue);
    if (!tenue && !mouvements && !dirige.action) { get().ecrireAuJournal(lacher(get, set, z, lanceur)); continue; }
    if (tenue && !(dirige.action && parId === undefined)) pousseSi(steps, etapeDuCap(get, z, lanceur));
    else if (mouvements) pousseSi(steps, etapeDeDirection(get, z));
    changerLaZone(get, set, z, { ...z, vortex: { ...z.vortex, deplaceAu: battle.round } });
  }
  if (!steps.length) return false;
  openSequence(get, set, { title: t('fenetre.vortex'), icon: 'navigation/des', purpose: 'combat', steps, borne: 'turnBoundary' });
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['vortexCap', 'vortexTrajectoire', 'vortexDirection', 'vortexDistance'] as const;

const etapeDe = (step: CascadeStep): EtapeDeVortex => garanti(step.meta?.vortex, step.id, 'vortex de l’étape');

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    vortexCap: (get, set, step) => {
      const { zoneId } = etapeDe(step);
      const v = vortexDe(get, zoneId);
      if (v?.zone.vortex.mouvement.dirige) {
        if (step.chosen === undefined) return {};
        const choix = String(step.chosen);
        consentir(v.lanceur, agressesPar(get, v, choix).map(agressionDe), get().gameTime, get().catalogue);
        return { applique: dirigerVers(get, set, zoneId, choix) };
      }
      const cap = DIR8_ORDER.find((c) => c === step.chosen);
      if (!cap || !v) return {};
      consentir(v.lanceur, departDuVortex(get, v.zone, v.lanceur, cap).agresses.map(agressionDe), get().gameTime, get().catalogue);
      return { applique: lancerVers(get, set, zoneId, cap) };
    },
    vortexTrajectoire: (get, set, step) => {
      if (step.result) suivreLaTrajectoire(get, set, etapeDe(step), step.result.success);
      return {};
    },
    vortexDirection: (get, set, step) => {
      const { zoneId } = etapeDe(step);
      const v = vortexDe(get, zoneId);
      if (!v || !step.table?.result) return {};
      const { id } = step.table.result;
      const mouvement = garanti(findEffectTableById(step.table.tableId, get().catalogue).entries.find((r) => r.id === id)?.mouvement, id, 'mouvement du vortex');
      if (mouvement === 'disparition') return { applique: changerLaZone(get, set, v.zone, null) };
      if (mouvement === 'immobile') return { applique: deplacer(get, set, zoneId, null, 0) };
      ouvrirLaDistance(get, set, zoneId, mouvement);
      return {};
    },
    vortexDistance: (get, set, step) => {
      const { zoneId, cap } = etapeDe(step);
      return step.de?.result && cap ? { applique: deplacer(get, set, zoneId, cap, step.de.result.total) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
