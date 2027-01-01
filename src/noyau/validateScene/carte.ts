/** La carte du monde : les scènes que visent ses lieux, ses routes et ses points d'intérêt, et ce qu'elles en attendent. */
import { coeurDeLaPartie, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { worldMapSchema } from '../../data/schemas/defs-scenes/worldmap';
import { estVoieTerrestre } from '../../engine/coque';
import { tailleEcrite } from '../../engine/croissances';
import { flowPorteUneOp } from '../../engine/flowCore';
import { libelleDEchelon } from '../../engine/money';
import { MODELES_DE_PROGRESSION } from '../../engine/modeleDeProgression';
import { dangersDeLaRoute, placeDeLAdversaire } from '../bandeDeRencontre';
import { estDesGensDuLieu } from '../monde/accueil';
import { resolvePresetCreature } from '../monde/resolveursDuNarratif';
import { startOf, type Scene } from '../monde/scene';
import { refusDuFigurant } from '../monde/spawn';
import { perilDuJour, rencontresEnPleineNature, tableDuJourDuProfil } from '../rencontresDeVoyage';
import {
  colonneDeDisponibiliteDuMarchand, estUnHebergement, nomDuPoi, placeServices, profilDeVoyageDeLaRoute, sceneAubergeOffer, type MapPlace, type WorldMap,
} from '../worldMap';
import type { ProjetValide } from './avis';
import { signalerLeSchema } from './schema';

type Route = WorldMap['routes'][number];
type Service = NonNullable<MapPlace['services']>[number];
type Signaler = (refId: string, message: string) => void;

const sceneDe = (p: ProjetValide, id: string | undefined): Scene | undefined => p.scenes.find((s) => s.id === id);

/** Une rangée des `tables` peut-elle tendre une embuscade ? */
const peuventTendreUneEmbuscade = (tables: readonly EntreeDuDataset<'effectTables'>[]): boolean =>
  tables.some((table) => table.entries.some((e) => e.consequence && flowPorteUneOp(e.consequence, (o) => o.op === 'embuscadeDeRoute')));

/** Un tirage de la route `route` de la carte `carte` peut-il tendre une embuscade : une rangée de ses tables d'Étape, ou de
 *  celles de son jour, de son profil (`tableDuJourDuProfil`), de la pleine nature (`rencontresEnPleineNature`) ou du modèle
 *  (`perilDuJour`), ou de celle qu'elle nomme pour son jour ou ses écluses. MyEdO/game#7502 ; MyEdO/game#6595 */
function peutTomberDansUneEmbuscade(carte: WorldMap, route: Route, cat: Catalogue): boolean {
  const { tablesDEtape = [], tablesDuJour } = profilDeVoyageDeLaRoute(carte, route.id, cat);
  const dEtape = tablesDEtape.flatMap((id) => entreeDe('effectTables', id, cat) ?? []);
  const duJour = tablesDuJour ? [tableDuJourDuProfil(carte, route, cat)?.table].filter((table) => table !== undefined) : perilDuJour(MODELES_DE_PROGRESSION[coeurDeLaPartie(cat)].voyage, carte, route, cat)?.tables ?? [];
  const nommees = [route.rencontres, route.rencontresALEcluse].flatMap((table) => (table && entreeDe('effectTables', table.id, cat)) ?? []);
  if (route.rencontres) return peuventTendreUneEmbuscade([...dEtape, ...nommees]);
  const enPleineNature = (rencontresEnPleineNature(carte, route, true, cat)?.tables ?? []).flatMap((id) => entreeDe('effectTables', id, cat) ?? []);
  return peuventTendreUneEmbuscade([...dEtape, ...duJour, ...enPleineNature, ...nommees]);
}

/** Le service `svc` du lieu `lieu` : sa scène, et qui y accueille à son Échelon. GMB 33 l.23 */
function validerLEtablissement(p: ProjetValide, carte: WorldMap, lieu: MapPlace, svc: Service, signaler: Signaler): void {
  const nom = svc.label ?? svc.id;
  if (svc.scene && !p.sceneIds.has(svc.scene.id)) signaler(lieu.id, `Lieu « ${lieu.label} » → l’établissement « ${nom} » → scène inexistante « ${svc.scene.id} »`);
  const { echelon } = svc;
  const salle = echelon && sceneDe(p, svc.scene?.id);
  if (!salle) return;
  const accueille = salle.entities.some((e) => { const c = p.pnj(salle, e.id); return c && estDesGensDuLieu(c, echelon, p.cat); });
  if (!accueille) p.avis.push({ level: 'warn', sceneId: carte.id, scope: 'worldMap', refId: lieu.id, message: `Lieu « ${lieu.label} » → l’établissement « ${nom} » est d’Échelon ${libelleDEchelon(echelon)}, mais aucun personnage de sa scène « ${salle.label} » n’a ce Statut : personne n’y accueille les visiteurs selon le leur` });
}

/** L'offre de repos d'un lieu à hébergement a un porteur, l'établissement (`PlaceService.rest`), jamais la scène du lieu ni
 *  celle d'un hébergement (`PlaceService.scene`). #4277 ; MyEdO/game#5474 */
function validerLeRepos(p: ProjetValide, lieu: MapPlace): void {
  const hebergements = (lieu.services ?? []).filter((s) => estUnHebergement(s, p.cat));
  const scenes = [
    ...(hebergements[0] ? [{ id: lieu.scene.id, hebergement: hebergements[0] }] : []),
    ...hebergements.filter((h) => h.scene?.id !== lieu.scene.id).map((hebergement) => ({ id: hebergement.scene?.id, hebergement })),
  ];
  for (const { id, hebergement } of scenes) {
    const scene = sceneDe(p, id);
    if (!scene) continue;
    const signaler = (retrait: string) =>
      p.avis.push({ level: 'error', sceneId: scene.id, scope: 'scene', refId: scene.id, message: `Scène « ${scene.label} » → le lieu « ${lieu.label} » déclare l’hébergement « ${hebergement.label ?? hebergement.id} » : ${retrait}` });
    if (scene.rest?.qualiteDuRepos) signaler('la qualité du repos se règle sur l’établissement, retire-la de la scène');
    if (scene.rest?.couchages) signaler('les couchages d’auberge se règlent sur l’établissement, retire-les de la scène');
    if ((scene.restZones ?? []).some((z) => z.qualiteDuRepos)) signaler('la qualité du repos se règle sur l’établissement, retire-la des zones de repos');
    if (sceneAubergeOffer(scene)) signaler('l’auberge est celle de l’établissement, retire-la de la scène');
  }
}

/** Les services que le lieu résout (`placeServices` à sa scène), port, marché et auberge automatiques compris (#360), chacun
 *  sous un id unique (#4277), et les points d'intérêt qui les visent. */
function validerLesServices(p: ProjetValide, lieu: MapPlace, signaler: Signaler): void {
  const resolus = placeServices(lieu, sceneDe(p, lieu.scene.id), p.cat);
  if (colonneDeDisponibiliteDuMarchand(undefined, tailleEcrite(lieu), p.cat) === undefined)
    for (const svc of resolus)
      if (svc.merchantArchetype !== undefined) signaler(lieu.id, `Lieu « ${lieu.label} » → l’échoppe « ${svc.label} » ouvre un marchand, mais le lieu n’a pas de Taille : pose-lui une Taille`);
  const ids = new Set<string>();
  for (const s of resolus) {
    if (ids.has(s.id)) signaler(lieu.id, `Lieu « ${lieu.label} » → deux services du lieu portent l’identifiant « ${s.id} »`);
    ids.add(s.id);
  }
  for (const poi of lieu.poi ?? []) {
    const nom = nomDuPoi(poi, resolus);
    if (poi.sceneId != null && !p.sceneIds.has(poi.sceneId.id)) signaler(poi.id, `POI « ${nom} » → scène inexistante « ${poi.sceneId.id} »`);
    if (poi.service != null && !ids.has(poi.service.id)) signaler(poi.id, `POI « ${nom} » → service absent du lieu « ${poi.service.id} »`);
  }
}

/** Le plateau des enceintes bâties de la carte existe. */
function validerLEnceinteBatie(p: ProjetValide, carte: WorldMap, signaler: Signaler): void {
  if (carte.enceinteBatie && !p.sceneIds.has(carte.enceinteBatie.id)) signaler('carte', `Carte → scène des enceintes bâties inexistante « ${carte.enceinteBatie.id} »`);
}

/** Les hommes en armes qu'un lieu porte dès l'ouverture servent son tenant d'auteur ; en cours de partie, `EtatDeJeu.tenants` dit le sien. MyEdO/game#7672 */
function validerLesHommesDArmes({ id, label, tenant, guet, effectif: { guet: _, ...duTenant } = {} }: MapPlace, signaler: Signaler): void {
  if (tenant === undefined && (Object.keys(duTenant).length > 0 || (guet && guet.faction === undefined)))
    signaler(id, `Lieu « ${label} » → des hommes en armes servent le tenant du lieu : posez « tenant », ou la faction du Guet.`);
}

function validerLeLieu(p: ProjetValide, carte: WorldMap, lieu: MapPlace, signaler: Signaler): void {
  if (!p.sceneIds.has(lieu.scene.id)) signaler(lieu.id, `Lieu « ${lieu.label} » → scène inexistante « ${lieu.scene.id} »`);
  if (lieu.assaut && !p.sceneIds.has(lieu.assaut.id)) signaler(lieu.id, `Lieu « ${lieu.label} » → scène d’assaut inexistante « ${lieu.assaut.id} »`);
  const { scenesSelonSesHabitants: selon } = lieu;
  if (selon && lieu.scene.id !== selon.peuple.id && lieu.scene.id !== selon.desert.id) signaler(lieu.id, `Lieu « ${lieu.label} » → sa scène « ${lieu.scene.id} » n’est ni celle du lieu peuplé, ni celle du lieu désert`);
  for (const { id } of selon ? [selon.peuple, selon.desert] : []) if (!p.sceneIds.has(id)) signaler(lieu.id, `Lieu « ${lieu.label} » → scène inexistante « ${id} »`);
  for (const svc of lieu.services ?? []) validerLEtablissement(p, carte, lieu, svc, signaler);
  validerLesHommesDArmes(lieu, signaler);
  validerLeRepos(p, lieu);
  validerLesServices(p, lieu, signaler);
}

/** L'embuscade de la route `r` se joue, ou la route s'en passe. */
function validerLEmbuscade(p: ProjetValide, carte: WorldMap, r: Route, signaler: Signaler): void {
  const { ambush } = r, dangers = dangersDeLaRoute(carte, r, p.cat);
  const dire = (faute: string) => signaler(r.id, `Route « ${r.id} » → ${faute}`);
  if (!ambush) {
    if (dangers && estVoieTerrestre(r.voie?.id, p.cat) && peutTomberDansUneEmbuscade(carte, r, p.cat))
      dire("sa région dit la valeur de ses rencontres et ses tables peuvent tendre une embuscade, mais la route n'en déclare aucune : pose-lui sa scène d'embuscade");
    return;
  }
  const scene = sceneDe(p, ambush.scene.id);
  if (!scene) return dire(`scène d'embuscade inexistante « ${ambush.scene.id} »`);
  const rencontre = scene.encounters.find((e) => e.id === ambush.encounter);
  if (!rencontre) return dire(`rencontre d'embuscade inexistante « ${ambush.encounter} » dans « ${ambush.scene.id} »`);
  if (!placeDeLAdversaire(scene, rencontre)) return;
  if (dangers && !dangers.candidats.length)
    dire(`aucun agresseur de ses milieux ne tient sous la valeur des rencontres de sa région (${dangers.valeur}) : l'embuscade « ${ambush.encounter} » serait vide`);
}

function validerLaRoute(p: ProjetValide, carte: WorldMap, r: Route, signaler: Signaler): void {
  for (const billet of Object.values(r.billets ?? {})) {
    const presetId = billet?.marchandage?.presetId;
    const vendeur = presetId === undefined ? undefined : resolvePresetCreature(presetId, p.presetDe, p.cat);
    const refus = presetId !== undefined && vendeur ? refusDuFigurant(`Route « ${r.id} » → vendeur du billet`, { presetCreature: vendeur.creature, presetId }, p.cat) : null;
    if (refus) signaler(r.id, refus);
  }
  validerLEmbuscade(p, carte, r, signaler);
}

/** Le départ du groupe d'une scène où l'on débarque sans point d'arrivée nommé (`MapPlace.entry`) : le jeu se replie sur la
 *  première case libre (`noyau/entreeEnScene.ts`), d'où un `warn`. */
function validerLesArrivees(p: ProjetValide, carte: WorldMap): void {
  const portes = new Map<string, string>();
  for (const lieu of carte.places) {
    if (!lieu.entry) portes.set(lieu.scene.id, `le lieu « ${lieu.label} »`);
    for (const poi of lieu.poi ?? [])
      if (poi.sceneId) portes.set(poi.sceneId.id, `le point d'intérêt « ${poi.label} » du lieu « ${lieu.label} »`);
  }
  for (const [sceneId, porte] of portes) {
    const cible = sceneDe(p, sceneId);
    if (!cible || startOf(cible)) continue;
    p.avis.push({
      level: 'warn', sceneId, scope: 'scene', refId: sceneId,
      message: `Aucun départ du groupe (heroStart) dans « ${cible.label} », où mène ${porte} sans point d'arrivée nommé — le jeu posera le groupe sur la première case libre venue. Pose un départ, ou nomme un point d'arrivée sur la porte.`,
    });
  }
}

export function validerLaCarte(p: ProjetValide, carte: WorldMap): void {
  const signaler: Signaler = (refId, message) => p.avis.push({ level: 'error', sceneId: carte.id, scope: 'worldMap', refId, message });
  signalerLeSchema(p, worldMapSchema, carte, carte.id, 'worldMap');
  validerLEnceinteBatie(p, carte, signaler);
  for (const lieu of carte.places) validerLeLieu(p, carte, lieu, signaler);
  for (const r of carte.routes) validerLaRoute(p, carte, r, signaler);
  validerLesArrivees(p, carte);
}
