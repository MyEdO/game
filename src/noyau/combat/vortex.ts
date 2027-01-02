/**
 * LES VORTEX ALÉATOIRES : une zone de combat qui se déplace (`BattleZone.vortex`), à sa pose puis à la fin du tour de son
 * lanceur, et touche ce qu'elle balaie (`toucherLesCouverts`). Direction, Test, dés : une étape chacun, au siège du lanceur.
 * Celle que son lanceur dirige (`vortex.dirige`) suit le cap ou la place qu'il lui donne ; sans Tableau de mouvements, elle ne porte
 * que l'aire des effets de son Sort. VDM 10 l.70-97 ; HEPG 46 l.133, l.243
 */
import type { Jeu } from '../etat';
import { casesDansLaPortee, distanceEntre, rayonDuDisque } from '../../engine/grid';
import { DIR8_DELTA, DIR8_ORDER, secteurDe, type Dir8 } from '../../geometry/dir8';
import { echelleDe } from '../../geometry/grid';
import { quantiteParDR, valeurSansTirage } from '../../engine/formule';
import { hasCondition } from '../../engine/conditions';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { dissipateSpell, isFromSpell } from '../../engine/dispel';
import { spellOps } from '../../engine/flowCore';
import { ctxDeLaDuree } from '../../engine/ops/contexte';
import { sortDansSaZone, spellIsOffensive } from '../../engine/polariteDesOps';
import { effectivelyHostile } from '../../engine/relations';
import type { DiceSpec } from '../../engine/dice';
import { reprouve } from '../../engine/magic';
import type { SpellData } from '../../data';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { type EntreeDuJournal } from '../../engine/journal';
import { deplacementDuVortex, rangeeNommee } from '../../data/schemas/catalogue/effectTables';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs/enums';
import { dataLabel } from '../../data/schemas/dataLabel';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { bus, EVT } from '../bus';
import { changerLesZones } from '../effets/echeances';
import { revealPurpose } from '../effets/journal';
import { collapseStructure } from './critiqueDeStructure';
import { domaineDe } from './incantation';
import { toucherLesCouverts } from './sortSurCible';
import { eprouverLApproche } from './tourPilote';
import { journaliser } from '../combatLog';
import { agressionDe, choixAverti, consentir, franchirLaPorte, sortSEnPrendA } from '../infraction';
import { jouerLAgression } from '../declenchement';
import { touchActors } from '../combatOrParty';
import { quitterLesAires } from '../combatPlacement';
import { refusHorsDEtatDAgir } from '../refusDuTour';
import { pushStep } from '../cascade';
import { tenuParUnHumain } from '../sieges';
import { choiceStep, openSequence, pushChoice, pushMono } from '../rollSeam';
import { pousseSi } from '../bandes';
import { pushDie } from '../etapesSansTest';
import { tableStep } from '../etapesATable';
import type { BuiltCascadeStep } from '../stepBrand';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { EtapeDeVortex } from '../pendings/suiteDuCoup';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { corpsDuCouple, inBattleId } from '../monde/combatants';
import { corpsDeLArete } from '../monde/decorVise';
import { estUneEchelle, structureIsDown, type Scene } from '../monde/scene';
import { type Pt } from '../monde/path';
import { pushAway } from '../monde/projection';
import { porteUneFlamme } from '../monde/vision';
import {
  auCoeur,
  balayes,
  casesContiennent,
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
  type PartDeZone,
  type VortexDeZone,
} from '../monde/zones';
import { occupants } from '../monde/combatGeometry';
import { meilleurCap } from '../monde/vortex';
import { jouerLesFinsDEffet } from './testsSubis';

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

/** Le centre où naît le vortex `zone` de `lanceur` vers `cap`, et ceux qu'il couvre là et à qui son Sort s'en prend. VDM 10 l.78 ; LDB 40 l.25-31 */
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

/** Les huit caps d'un vortex de `lanceur`, chacun averti des agressions de ses `faits` (`choixAverti`), `defaut` d'abord, `repli` s'il en blesse un interdit. */
const capsAvertis = (s: Jeu, lanceur: Combatant, faits: (cap: Dir8) => Parameters<typeof choixAverti>[4], defaut: string, repli: string, cat: Catalogue) =>
  DIR8_ORDER.reduce<{ options: NonNullable<CascadeStep['options']>; defaultChoice?: string }>((choix, c) => choixAverti(s, lanceur, choix, [c], faits(c), repli, cat), {
    options: DIR8_ORDER.map((c) => ({ key: c, label: dataLabel(libelleDeValeur(dir8Schema, c)) })), defaultChoice: defaut,
  });

/** Invoque les vortex que déclare `vortex.mouvement`, chacun au cap que le lanceur choisit : le siège qui le tient à une étape,
 *  sinon le meilleur (`meilleurCap`), de ceux qu'aucun dieu qui le tient ne réprouve tant qu'il en reste ; `auPoint`, il est déjà en place.
 *  VDM 10 l.78 ; VDM 45 l.230 ; HEPG 42 l.225 */
export function invoquerLesVortex(get: Get, set: SetFn, lanceur: Combatant, zone: BattleZone, vortex: VortexDeZone): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  const pilote = tenuParUnHumain(get(), lanceur.id);
  for (let n = 0; n < (vortex.mouvement.count ?? 1); n++) {
    const id = get().forgerUnId('zone');
    const neuve: ZoneVortex = { ...structuredClone(zone), id, vortex: structuredClone(vortex) }; // #2097
    const battle = garanti(get().battle, id, 'combat du vortex');
    battle.zones = [...(battle.zones ?? []), neuve];
    if (vortex.mouvement.auPoint) {
      if (vortex.mouvement.dirige?.balayage) neuve.vortex.touches = occupantsDe(get, neuve).map((c) => c.id);
      lignes.push(entreeDeZone(neuve, 'posee', get().gameTime));
      continue;
    }
    const { catalogue: cat } = get();
    const faits = (c: Dir8) => departDuVortex(get, neuve, lanceur, c).agresses.map(agressionDe);
    const permis = DIR8_ORDER.filter((c) => !faits(c).some((f) => reprouve(lanceur, f, cat)));
    const { cap } = meilleurCap({ ...lanceur, pos: garanti(lanceur.pos, lanceur.id, 'case du lanceur') }, vortex.lancer.spell, { ...vortex.mouvement, mouvements: tableauDe(neuve) }, vortex.rayon,
      battle.combatants.filter((c) => !isOutOfAction(c, get().catalogue)), get().scene, { landProb: 1, refEnemy: null, horizon: 1, catalogue: cat }, cat, permis.length ? permis : DIR8_ORDER);
    if (n === 0) lignes.push(entreeDeZone(neuve, 'posee', get().gameTime));
    if (!pilote) { lignes.push(...lancerVers(get, set, id, cap)); continue; }
    pushChoice(set, (i) => ({
      id: `vortexCap-${id}-${i}`, kind: 'vortexCap', actorId: lanceur.id, icon: 'navigation/des', label: t('step.vortex.cap', { sort: dataLabel(zone.label) }),
      ...capsAvertis(get(), lanceur, faits, cap, cap, cat),
      meta: { differeLaSuite: true, vortex: { zoneId: id } },
    }));
  }
  return lignes;
}

/** Pose le vortex `id` au contact de son lanceur vers `cap`, admis par la porte, puis joue le Test de sa trajectoire ; refusé, il
 *  se dissipe. VDM 10 l.78 ; LDB 40 l.25-31 ; LDB 41 l.76 */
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
  const deplacement = deplacementDuVortex(tableauDe(zone), cat);
  const lignes = agresses.flatMap((c) => jouerLAgression(get, set, passe, lanceur, c));
  if (!deplacement.test) { ouvrirLaDistance(get, set, id, cap); return lignes; }
  const { test } = deplacement;
  const { difficulty } = test;
  pushMono(set, (i) => ({
    id: `vortexTrajectoire-${id}-${i}`, kind: 'vortexTrajectoire', icon: 'navigation/des', label: t('step.vortex.trajectoire', { sort: dataLabel(zone.label) }),
    actor: lanceur, ligne: { test, combat: { kind: 'test' } }, difficulty, stake: combatStakeRef(ENJEU, undefined, cat), meta: { differeLaSuite: true, vortex: { zoneId: id, cap } },
  }), cat);
  return lignes;
}

/** Le Test réussi garde le cap choisi ; raté, le Tableau de mouvements le tire. VDM 10 l.79 */
function suivreLaTrajectoire(get: Get, set: SetFn, { zoneId, cap }: EtapeDeVortex, reussi: boolean): void {
  if (reussi && cap) { ouvrirLaDistance(get, set, zoneId, cap); return; }
  const v = vortexDe(get, zoneId);
  if (v) pushStep(set, () => etapeDeDirection(get, v.zone), revealPurpose('combat', false));
}

/** L'étape qui tire la direction du vortex `zone` à son Tableau de mouvements. VDM 10 l.82-97 */
const etapeDeDirection = (get: Get, zone: ZoneVortex): BuiltCascadeStep | undefined => tableStep({
  id: `vortexDirection-${zone.id}-${garanti(get().battle, zone.id, 'combat du vortex').round}`, kind: 'vortexDirection', icon: 'navigation/des', actorId: zone.casterId,
  label: t('step.vortex.direction', { sort: dataLabel(zone.label) }), table: { tableId: tableauDe(zone).id },
  stake: combatStakeRef(ENJEU, undefined, get().catalogue), meta: { differeLaSuite: true, vortex: { zoneId: zone.id } },
});

/** Ouvre le dé de la distance du vortex `zoneId` vers `cap` : celui de son Tableau, ou `des`, dont son lanceur le mène. */
function ouvrirLaDistance(get: Get, set: SetFn, zoneId: string, cap: Dir8, des?: DiceSpec): void {
  const v = vortexDe(get, zoneId);
  if (!v) return;
  pushDie(set, {
    id: `vortexDistance-${zoneId}`, kind: 'vortexDistance', icon: 'navigation/des', label: t('step.vortex.distance', { sort: dataLabel(v.zone.label) }),
    spec: des ?? deplacementDuVortex(tableauDe(v.zone), get().catalogue).distance, unite: 'm', actorId: v.lanceur.id, meta: { differeLaSuite: true, vortex: { zoneId, cap, ...(des ? { mene: true as const } : {}) } },
  }, revealPurpose('combat', false));
}

/** Les murs et portes debout de `scene` sans Structure, chacun un objet inanimé sur son arête, hors de la bataille. VDM 57 l.66 */
export const obstaclesNus = (scene: Scene, cat: Catalogue): Combatant[] => (scene.walls ?? [])
  .filter((w) => !w.structure && !estUneEchelle(w) && !structureIsDown(scene, w))
  .map((w) => corpsDeLArete(scene, w, cat));

/** Le rayon du cœur `coeur` d'un vortex de `lanceur`, dans l'unité du plan de `scene`. VDM 57 l.64 */
const rayonDuCoeur = (scene: Scene | null, coeur: NonNullable<VortexDeZone['mouvement']['coeur']>, lanceur: Combatant, cat: Catalogue): number =>
  rayonDuDisque('diameter', valeurSansTirage(coeur.diametre, lanceur, cat), echelleDe(scene));

/** Le lanceur a-t-il encore, au Round `round`, la conduite de `vortex`, un temps qu'il est en état d'agir ? LRCC 23 l.171 */
const estMene = ({ mouvement: { dirige }, libreAu }: VortexDeZone, round: number): boolean => !!dirige && (libreAu === undefined || round < libreAu);

/** De `couverts`, ceux à qui le vortex s'en prend, jamais qui porte un État qu'il `evite` ; une horde libre, à qui porte une flamme nue seulement si elle n'a
 *  pas d'autre proie que `lanceur` parmi `couverts` et `autres`. LRCC 23 l.171-175 */
function proiesDe({ mouvement: { horde, evite = [] } }: VortexDeZone, lanceur: Combatant, mene: boolean, couverts: readonly Combatant[], cat: Catalogue, autres: readonly Combatant[] = []): Combatant[] {
  const approchee = (c: Combatant): boolean => !evite.some((etat) => hasCondition(c, etat, cat));
  const sansFlamme = (c: Combatant): boolean => c.id !== lanceur.id && approchee(c) && !porteUneFlamme(c, cat);
  return couverts.filter(horde && !mene && [...couverts, ...autres].some(sansFlamme) ? sansFlamme : approchee);
}

/** Dissipe les hordes que touche une attaque dont l'aire couvre `aire`. LRCC 23 l.175 */
export function detruireLesHordes(get: Get, set: SetFn, aire: readonly PartDeZone[]): EntreeDuJournal[] {
  const { battle, catalogue: cat, scene } = get();
  const touche = (a: readonly PartDeZone[], b: readonly PartDeZone[]): boolean => b.some((p) => casesContiennent(a, p, scene, cat));
  return (battle?.zones ?? []).filter(estVortex).filter((z) => z.vortex.mouvement.horde && (touche(aire, z.tiles) || touche(z.tiles, aire))).flatMap((z) => changerLaZone(get, set, z, null));
}

/** Touche `mover` et l'autre corps de son couple, qui parcourent `path`, par chaque vortex où ils entrent, et par son cœur, une
 *  fois chacun par déplacement du vortex. VDM 45 l.256 ; VDM 57 l.64-66 */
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
      const parLeNuage = !touches.includes(c.id) && zoneTraversee(nuage, c, path, scene, cat)
        ? proiesDe(zone.vortex, lanceur, estMene(zone.vortex, battle!.round), [c], cat, occupantsDe(get, zone).filter((x) => x.id !== c.id)) : [];
      const parLeCoeur = auCentre && !touchesAuCoeur.includes(c.id) && zoneTraversee(auCentre, c, path, scene, cat) ? [c] : [];
      if (!parLeNuage.length && !parLeCoeur.length) continue;
      touches.push(...parLeNuage.map((x) => x.id));
      zone.vortex.touchesAuCoeur = touchesAuCoeur;
      touchesAuCoeur.push(...parLeCoeur.map((x) => x.id));
      journaliser(get, set, toucherLesCouverts(get, set, lanceur, lancer, parLeNuage, coeur && { effets: coeur.effects, cibles: parLeCoeur }), 'etat', { actorId: c.id });
    }
  }
}

/** Les combattants encore debout à l'altitude de la zone `zone`. LDB 85 l.437 */
const presentsAvec = (get: Get, zone: ZoneVortex): Combatant[] =>
  (get().battle?.combatants ?? []).filter((c) => !isOutOfAction(c, get().catalogue) && (c.altitude ?? 0) === (zone.altitude ?? 0));

/** Les centres du vortex `zone` mené de `metres` vers `cap` ; une horde s'arrête à ce qui arrête un corps. LRCC 23 l.173 */
function parcoursDe(get: Get, { vortex: { centre, mouvement } }: ZoneVortex, cap: Dir8 | null, metres: number): Pt[] {
  const { scene, catalogue: cat } = get();
  const echelle = echelleDe(scene);
  const voulu = casesDansLaPortee(metres, echelle);
  return trajetDuVortex(centre, cap, mouvement.horde && cap && scene ? pushAway(scene, DIR8_DELTA[cap], centre, voulu, { blocked: new Set() }, cat).pushed : voulu, echelle);
}

/** Déplace le vortex `zoneId` de `metres` vers `cap`, ou le laisse sur place, puis touche une fois chacun de ceux qu'il balaie ;
 *  hors de la carte, ou éphémère, il disparaît. Une horde s'arrête à ce qui arrête un corps ; `mene` : son lanceur la conduit (`proiesDe`).
 *  VDM 10 l.79-97 ; VDM 63 l.291 ; LRCC 23 l.171-175 */
function deplacer(get: Get, set: SetFn, zoneId: string, cap: Dir8 | null, metres: number, mene = false): EntreeDuJournal[] {
  const v = vortexDe(get, zoneId);
  if (!v) return [];
  const { zone, lanceur } = v;
  const { catalogue: cat, scene, battle } = get();
  const { rayon, mouvement, lancer, ephemere } = zone.vortex;
  const echelle = echelleDe(scene);
  const trajet = parcoursDe(get, zone, cap, metres);
  const centre = trajet[trajet.length - 1];
  if (!mouvement.mouvements) return [entreeDeDeplacement(zone, cap, metres), ...porterLAire(get, set, v, trajet)];
  const surLaCarte = (centres: readonly Pt[]) => clampZoneTiles(centres.flatMap((p) => discTiles(p, rayon, p.z, echelle)), scene?.dimensions);
  const tiles = surLaCarte([centre]).filter((t) => semisDeLaPart(t).some((p) => inMapBounds(scene?.dimensions, p)));
  const { round } = garanti(battle, zoneId, 'combat du vortex');
  const aSonAltitude = (c: Combatant): boolean => (c.altitude ?? 0) === (zone.altitude ?? 0); // LDB 85 l.437
  const presents = presentsAvec(get, zone);
  const obstacles = scene && mouvement.coeur ? obstaclesNus(scene, cat).filter(aSonAltitude) : [];
  const couverts = proiesDe(zone.vortex, lanceur, mene, balayes(scene, presents, trajet, rayon, cat), cat);
  const coeur = mouvement.coeur && { effets: mouvement.coeur.effects, cibles: auCoeur(scene, [...presents, ...obstacles], trajet, rayonDuCoeur(scene, mouvement.coeur, lanceur, cat), cat) };
  const arrivee: ZoneVortex = { ...zone, tiles, vortex: { ...zone.vortex, centre, deplaceAu: round, touches: couverts.map((c) => c.id), ...(coeur ? { touchesAuCoeur: coeur.cibles.map((c) => c.id) } : {}) } };
  const demeure = tiles.length > 0 && !ephemere;
  const etiquette = etiquetteDeLaZone(zone);
  const lignes = [entreeDeDeplacement(zone, cap, metres), ...changerLaZone(get, set, zone, arrivee)];
  if (demeure && etiquette) eprouverLApproche(get, set, [etiquette], zone.vortex.centre, centre);
  bus.emit(EVT.ANIM_AOE, { de: lanceur.id, centre, tiles: surLaCarte(trajet), sort: lancer.spell.id, ...domaineDe(lancer.spell) });
  lignes.push(...toucherLesCouverts(get, set, lanceur, lancer, couverts, coeur));
  for (const o of obstacles.filter((x) => x.effondree)) collapseStructure(get, set, o);
  if (!demeure) lignes.push(...changerLaZone(get, set, arrivee, null));
  const petits = mouvement.petits;
  if (petits && cap && metres <= petits.jusquA && tiles.length) {
    const nombre = Math.min(petits.max, quantiteParDR(petits.count, { drDIncantation: lancer.res.sl, drDOption: lancer.drDOption }, lanceur, cat));
    for (let n = 0; n < nombre; n++) produireUnPetit(get, set, arrivee, petits, rayonDuDisque('diameter', valeurSansTirage(petits.diametre, lanceur, cat), echelle));
  }
  set(touchActors(get()));
  return lignes;
}

/** Les combattants que couvre la zone `zone`, à son altitude. LDB 47 l.28 ; LDB 85 l.437 */
const occupantsDe = (get: Get, { tiles, altitude, vortex }: Pick<BattleZone, 'tiles' | 'altitude'> & { vortex: Pick<VortexDeZone, 'centre'> }): Combatant[] =>
  occupants(get().scene, get().battle?.combatants ?? [], { centre: { ...vortex.centre, altitude }, cases: tiles }, get().catalogue);

/** Ceux que la zone `zone`, sans Tableau de mouvements, rejoint au bout de `trajet`, ou, si elle balaie, croise en chemin, et qu'elle ne
 *  couvrait pas. Lustria 53 l.113 ; LRCC 23 l.495 */
function rejointsPar(get: Get, zone: ZoneVortex, trajet: readonly Pt[]): Combatant[] {
  const { scene, catalogue: cat } = get(), { rayon, mouvement: { dirige } } = zone.vortex, centre = trajet[trajet.length - 1];
  const dedans = occupantsDe(get, zone);
  return (dirige?.balayage ? balayes(scene, presentsAvec(get, zone), trajet, rayon, cat)
    : occupantsDe(get, { tiles: discTiles(centre, rayon, centre.z, echelleDe(scene)), altitude: zone.altitude, vortex: { centre } })).filter((c) => !dedans.includes(c));
}

/** Mène au bout de `trajet` la zone d'un Sort sans Tableau de mouvements : l'aire de ses effets la suit, qui n'y est plus les perd, qui
 *  elle rejoint (`rejointsPar`) les prend jusqu'à l'échéance du lancer, ou subit ceux de `dirige.effects`. HEPG 46 l.243 ; Lustria 53 l.113 */
function porterLAire(get: Get, set: SetFn, { zone, lanceur }: { zone: ZoneVortex; lanceur: Combatant }, trajet: readonly Pt[]): EntreeDuJournal[] {
  const { scene, battle } = get();
  const { rayon, lancer, centre: quitte } = zone.vortex, centre = trajet[trajet.length - 1];
  const { spell, duree } = lancer;
  const { effects, balayage } = garanti(zone.vortex.mouvement.dirige, zone.id, 'direction de la zone');
  const { combatants, round } = garanti(battle, zone.id, 'combat de la zone');
  const tiles = clampZoneTiles(discTiles(centre, rayon, centre.z, echelleDe(scene)), scene?.dimensions);
  const croises = rejointsPar(get, zone, trajet), touches = balayage && [...occupantsDe(get, zone), ...croises].map((c) => c.id);
  const lignes = changerLaZone(get, set, zone, { ...zone, tiles, vortex: { ...zone.vortex, centre, deplaceAu: round, ...(touches ? { touches } : {}) } });
  bus.emit(EVT.ANIM_AOE, { de: lanceur.id, centre, tiles, sort: spell.id, ...domaineDe(spell) });
  const aire = { ...centre, rayon };
  for (const c of combatants) {
    const suivent = (c.activeEffects ?? []).filter((e) => e.aire && isFromSpell(e, spell.id, lanceur.id) && e.aire.x === quitte.x && e.aire.y === quitte.y);
    for (const e of suivent) e.aire = { ...aire };
    if (suivent.length) quitterLesAires(get, set, c);
  }
  const subi = effects ? { ...spell, effects: effects as SpellData['effects'] } : spell;
  const rejoints = spellOps(subi.effects, 'target').length ? croises : [];
  if (rejoints.length) lignes.push(...toucherLesCouverts(get, set, lanceur, { ...lancer, spell: subi, aire, duree: duree.defaultUntilTime === undefined ? ctxDeLaDuree(zone.duration) : duree }, rejoints));
  set(touchActors(get()));
  return lignes;
}

/** Le trajet où `choix` d'`etapeDuCap` mène la zone de `v` ; `undefined` : elle reste, ou un dé en décide. HEPG 46 l.133, l.243 ; LRCC 23 l.171 */
function trajetVers(get: Get, { zone, lanceur }: { zone: ZoneVortex; lanceur: Combatant }, choix: string): Pt[] | undefined {
  const { centre, mouvement: { dirige } } = zone.vortex;
  const { metres } = garanti(dirige, zone.id, 'direction de la zone');
  if (choix === LAISSER) return dirige?.pendantRounds ? [centre] : undefined;
  if (typeof metres === 'object' && 'sides' in metres) return undefined;
  return parcoursDe(get, zone, dir8Schema.parse(choix), valeurSansTirage(metres, lanceur, get().catalogue));
}

/** Ceux que `choix` d'`etapeDuCap` porte sous la zone de `v` et à qui son Sort s'en prend. LDB 40 l.25-31 */
function agressesPar(get: Get, v: { zone: ZoneVortex; lanceur: Combatant }, choix: string): Combatant[] {
  const trajet = trajetVers(get, v, choix);
  if (!trajet) return [];
  const { zone, lanceur } = v;
  const { rayon, lancer: { spell }, mouvement } = zone.vortex;
  const sort = sortDansSaZone(spell), cat = get().catalogue;
  if (mouvement.mouvements) return balayes(get().scene, presentsAvec(get, zone), trajet, rayon, cat).filter((c) => sortSEnPrendA(lanceur, c, sort, cat));
  return rejointsPar(get, zone, trajet).filter((c) => sortSEnPrendA(lanceur, c, sort, cat));
}

/** L'étape où `lanceur`, qui peut agir, met la zone `zone` qu'il dirige : un cap, à défaut
 *  le hasard de son Tableau ou la place qu'elle a ; `undefined` : rien ne se choisit. Une zone qui blesse
 *  va par défaut au plus proche adversaire, si aucun dieu ne l'y réprouve. HEPG 46 l.133, l.243 ; LDB 40 l.25-31 */
function etapeDuCap(get: Get, zone: ZoneVortex, lanceur: Combatant): BuiltCascadeStep | undefined {
  const { battle, scene, catalogue: cat } = get();
  const { centre, mouvement: { mouvements, dirige }, lancer: { spell } } = zone.vortex;
  const { combatants, round } = garanti(battle, zone.id, 'combat de la zone');
  const { metres } = garanti(dirige, zone.id, 'direction de la zone');
  if (!(typeof metres === 'object' && 'sides' in metres) && valeurSansTirage(metres, lanceur, cat) === 0) return undefined;
  const echelle = echelleDe(scene);
  const offensif = spellIsOffensive(sortDansSaZone(spell), cat);
  const faits = (choix: string) => agressesPar(get, { zone, lanceur }, choix).map(agressionDe);
  const [proche] = combatants.flatMap((c) => (c.pos && !isOutOfAction(c, cat) && effectivelyHostile(lanceur, c) ? [c.pos] : []))
    .sort((a, b) => distanceEntre(echelle, centre, a) - distanceEntre(echelle, centre, b));
  const mieux = offensif && proche ? secteurDe({ x: proche.x - centre.x, y: proche.y - centre.y }) : undefined;
  const caps = capsAvertis(get(), lanceur, faits, mieux ?? LAISSER, LAISSER, cat);
  return choiceStep({
    id: `vortexCap-${zone.id}-${round}`, kind: 'vortexCap', actorId: lanceur.id, icon: 'navigation/des', label: t('step.vortex.dirige', { sort: dataLabel(zone.label) }),
    options: [
      ...caps.options,
      { key: LAISSER, label: t(mouvements && !dirige?.pendantRounds ? 'step.vortex.laisserFaire' : 'step.vortex.laisser') },
    ],
    defaultChoice: caps.defaultChoice, meta: { differeLaSuite: true, vortex: { zoneId: zone.id } },
  });
}

/** Joue le choix `choix` d'`etapeDuCap` pour la zone `zoneId` : un cap, ou `LAISSER`. La
 *  porte ne l'admet pas : la zone reste. LDB 40 l.25-31 ; LDB 41 l.76 */
export function dirigerVers(get: Get, set: SetFn, zoneId: string, choix: string): EntreeDuJournal[] {
  const v = vortexDe(get, zoneId);
  if (!v) return [];
  const { zone, lanceur } = v;
  const { mouvements, dirige } = zone.vortex.mouvement;
  const { metres, pendantRounds } = garanti(dirige, zone.id, 'direction de la zone');
  if (choix === LAISSER) {
    if (pendantRounds) return deplacer(get, set, zone.id, null, 0, true);
    if (mouvements) pushStep(set, () => etapeDeDirection(get, zone), revealPurpose('combat', false));
    return [];
  }
  const agresses = agressesPar(get, v, choix);
  const passe = franchirLaPorte(get, set, lanceur, agresses.map(agressionDe), { mode: 'vortexDirige', zoneId, choix }, { enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return [];
  const lignes = agresses.flatMap((c) => jouerLAgression(get, set, passe, lanceur, c));
  const cap = dir8Schema.parse(choix);
  if (typeof metres !== 'object' || !('sides' in metres)) return [...lignes, ...deplacer(get, set, zone.id, cap, valeurSansTirage(metres, lanceur, get().catalogue), true)];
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

/** Produit au centre de `parent` un vortex plus petit, qui se déplace une fois aussitôt. VDM 63 l.291 */
function produireUnPetit(get: Get, set: SetFn, parent: ZoneVortex, petits: NonNullable<VortexDeZone['mouvement']['petits']>, rayon: number): void {
  const { touches: _touches, touchesAuCoeur: _touchesAuCoeur, ...mobile } = parent.vortex;
  const { lancer, mouvement: { mouvements } } = mobile;
  const { perRound: _perRound, onCross: _onCross, ...zone } = parent;
  const petit: ZoneVortex = {
    ...structuredClone(zone), id: get().forgerUnId('zone'), tiles: clampZoneTiles(discTiles(parent.vortex.centre, rayon, parent.vortex.centre.z, echelleDe(get().scene)), get().scene?.dimensions), // #2097
    vortex: structuredClone({ ...mobile, rayon, ephemere: true as const, mouvement: { mouvements }, lancer: { ...lancer, spell: { ...lancer.spell, damage: petits.damage, effects: petits.effects as SpellData['effects'] } } }), // #2097
  };
  const battle = garanti(get().battle, petit.id, 'combat du vortex');
  battle.zones = [...(battle.zones ?? []), petit];
  pushStep(set, () => etapeDeDirection(get, petit), revealPurpose('combat', false));
}

/** Ouvre le déplacement de ce Round des vortex du lanceur `parId`, à la fin de son tour, ou de tous ceux qui ne se sont pas
 *  déplacés, à la fin du Round ; `false` : aucun n'est dû. Celui que son lanceur dirige attend son choix (`etapeDuCap`) ; hors d'état
 *  d'agir, il le laisse au Tableau, ou le lâche. La séquence reprend le passage de tour. VDM 10 l.82 ; HEPG 46 l.133, l.243 */
export function ouvrirLeDeplacementDesVortex(get: Get, set: SetFn, parId?: string): boolean {
  const { battle } = get();
  if (!battle || battle.over) return false;
  const steps: BuiltCascadeStep[] = [];
  for (const z of battle.zones?.filter(estVortex) ?? []) {
    const lanceur = vortexDe(get, z.id)?.lanceur;
    if (!lanceur) { get().ecrireAuJournal(changerLaZone(get, set, z, null)); continue; }
    if (z.vortex.deplaceAu >= battle.round || (parId !== undefined && z.casterId !== parId)) continue;
    const { mouvements, dirige } = z.vortex.mouvement;
    if (!dirige || !estMene(z.vortex, battle.round)) { pousseSi(steps, etapeDeDirection(get, z)); continue; }
    const tenue = !refusHorsDEtatDAgir(lanceur, get().catalogue);
    if (!tenue && !mouvements && !dirige.auxRoundsAjoutes) { get().ecrireAuJournal(lacher(get, set, z, lanceur)); continue; }
    if (tenue) pousseSi(steps, etapeDuCap(get, z, lanceur));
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
      const mouvement = garanti(rangeeNommee(step.table.tableId, id, get().catalogue)?.mouvementDuVortex, id, 'mouvement du vortex');
      if (mouvement === 'disparition') return { applique: changerLaZone(get, set, v.zone, null) };
      if (mouvement === 'immobile') return { applique: deplacer(get, set, zoneId, null, 0) };
      ouvrirLaDistance(get, set, zoneId, mouvement);
      return {};
    },
    vortexDistance: (get, set, step) => {
      const { zoneId, cap, mene } = etapeDe(step);
      return step.de?.result && cap ? { applique: deplacer(get, set, zoneId, cap, step.de.result.total, mene) } : {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
