/**
 * LA BANDE TIRÉE AU HASARD : les profils du bestiaire qui se trouvent dans des milieux, chacun sa valeur et son peuple, la
 * bande qu'on en tire sous une valeur visée, et la scène où des adversaires prennent leur place. Le tirage ne lit aucun
 * groupe de joueurs : la valeur visée est son argument. PUR. MyEdO/game#6553 ; MyEdO/game#7502
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { isNamed } from '../data/schemas/catalogue/porteurs';
import type { FluxDeDes } from '../engine/dice';
import { chebyshev } from '../engine/grid';
import { groupMatch, groupsFor, racesDe } from '../engine/groups';
import { maxBy } from '../engine/pick';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { memoParIdentite } from '../lib/memoParIdentite';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { buildEncounters } from './monde/encounterAuthoring';
import type { EncounterDef, Scene } from './monde/scene';
import type { Pt } from './monde/path';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { freeTilesNear } from './summonFlow';
import { valeurDuCombattant } from './valeurDuCombattant';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import { trouveDans } from '../engine/milieux';
import { profilDeVoyageDeLaRoute, regionDe, valeurDesRencontresDe, type MapRoute, type WorldMap } from './worldMap';

/** Un profil à tirer : son id au bestiaire, sa valeur (`valeurDuCombattant`), son peuple. */
export interface Candidat { profil: string; valeur: number; peuple: string }
/** Une bande : chaque profil, son effectif et les gabarits que prennent ses hommes, le premier tiré en tête. */
export type Bande = readonly { profil: string; effectif: number; gabarits?: GabaritApplique[] }[];

/** L'effectif d'une bande tirée, au plus : valeur d'adaptation. */
export const effectifMax = (cat: Catalogue = catalogueDuProcessus()): number => regle('rencontre-effectif-max', cat);
/** Combien de bandes se tirent au plus pour approcher la valeur visée : valeur d'adaptation. */
const ESSAIS = 20;

/** Une bande tirée au flux `des` parmi `candidats` : le premier à chance égale, les suivants de même parmi son peuple, tant
 *  qu'un profil tient dans ce qui reste de `valeur` et la bande dans `effectifMax`. */
function essai(des: FluxDeDes, candidats: readonly Candidat[], valeur: number, effectifMax: number): Candidat[] {
  const bande: Candidat[] = [];
  let offerts = candidats;
  let reste = valeur;
  while (bande.length < effectifMax) {
    offerts = offerts.filter((c) => c.valeur <= reste);
    const tire = des.parmi(offerts, t('rencontre.membreDeLaBande'));
    if (!tire) break;
    if (!bande.length) offerts = offerts.filter((c) => c.peuple === tire.peuple);
    bande.push(tire);
    reste -= tire.valeur;
  }
  return bande;
}

/** La bande tirée au flux `des` parmi `candidats`, sa valeur au plus `valeur` et son effectif au plus `effectifMax` : la
 *  première qui atteint la part `rencontre-part-suffisante-pct` de `valeur`, sinon la plus proche en `ESSAIS` tirages ; vide si aucun ne tient
 *  sous `valeur`. MyEdO/game#6553 */
export function tirerUneBande(des: FluxDeDes, candidats: readonly Candidat[], { valeur, effectifMax }: { valeur: number; effectifMax: number }, cat: Catalogue = catalogueDuProcessus()): Bande {
  const suffit = (valeur * regle('rencontre-part-suffisante-pct', cat)) / 100;
  let bande: Candidat[] = [];
  let atteinte = 0;
  for (let i = 0; i < ESSAIS && atteinte < suffit; i++) {
    const tiree = essai(des, candidats, valeur, effectifMax);
    const somme = tiree.reduce((s, c) => s + c.valeur, 0);
    if (somme > atteinte) [bande, atteinte] = [tiree, somme];
  }
  return [...new Set(bande.map((c) => c.profil))].map((profil) => ({ profil, effectif: bande.filter((c) => c.profil === profil).length }));
}

/** Les espèces de création dont le profil `c` a le corps : celle que son apparence nomme, sinon chacune de la race qu'elle
 *  nomme (`refChar`), hors `horsDeLaCreation`. */
export function especesDuCorps(c: EntreeDuDataset<'creatures'> | undefined, cat: Catalogue): EntreeDuDataset<'species'>[] {
  const corps = c?.appearance?.species;
  if (corps === undefined) return [];
  const espece = entreeDe('species', corps, cat);
  return espece ? [espece] : collectionDuCatalogue('species', cat).filter((e) => e.refChar.id === corps && !e.horsDeLaCreation);
}

/** Le peuple du profil `c` : la Race de ses Groupes (`racesDe`), avec sa catégorie du Codex quand il désigne une espèce de
 *  création, dont les profils sont des métiers ; sans Race, son corps dessiné et sa catégorie. */
const peupleDe = (c: EntreeDuDataset<'creatures'>, groupes: readonly string[], cat: Catalogue): string => {
  const race = racesDe(groupes, cat)[0];
  return race && !especesDuCorps(c, cat).length ? race : `${race ?? c.appearance?.species}/${c.folder}`;
};

/** Les profils non nommés du bestiaire qui ont un milieu et une valeur positive, chacun ses milieux et ses Groupes :
 *  chiffrés à la première lecture, une fois par catalogue. */
const profilsAMilieu = memoParIdentite((cat: Catalogue): (Candidat & { milieux: readonly string[]; groupes: readonly string[] })[] =>
  collectionDuCatalogue('creatures', cat).flatMap((c) => {
    if (!c.milieux || isNamed(c)) return [];
    const valeur = valeurDuCombattant(spawnEnemy({ ref: c.id }, c.id, undefined, sourceDeLaGraine, undefined, cat), cat) ?? 0;
    const groupes = groupsFor({ creature: c }, cat);
    return valeur > 0 ? [{ profil: c.id, valeur, peuple: peupleDe(c, groupes, cat), milieux: c.milieux, groupes }] : [];
  }));

/** Les profils à tirer dans les `milieux` : ceux qui se trouvent dans l'un d'eux, ou dans l'un de ses parents
 *  (`trouveDans`) ; ceux du Groupe `groupe` quand il est donné (`groupMatch`). */
export const candidatsDesMilieux = (milieux: readonly string[], cat: Catalogue, groupe?: string): Candidat[] =>
  profilsAMilieu(cat).filter((c) => trouveDans(milieux, c.milieux, cat) && (groupe === undefined || groupMatch(groupe, c.groupes, cat)));

/** Ce qui attend sur la route `route` de la carte `carte` : les agresseurs de son profil de voyage
 *  (`profilDeVoyageDeLaRoute`) qui se trouvent dans ses milieux (`milieuxAuSite`) ou dans ceux de toute route (`milieuxDesRoutes`), et la valeur des
 *  rencontres de sa région (`valeurDesRencontresDe`), sous laquelle chacun tient ; `undefined` si sa région n'en dit
 *  aucune. PUR. MyEdO/game#7502 */
export function dangersDeLaRoute(carte: WorldMap, route: Pick<MapRoute, 'id'>, cat: Catalogue): { valeur: number; candidats: Candidat[] } | undefined {
  const ou = { route: route.id };
  const valeur = valeurDesRencontresDe(carte, regionDe(carte, ou));
  if (valeur === undefined) return undefined;
  const { agresseurs, milieuxDesRoutes } = profilDeVoyageDeLaRoute(carte, route.id, cat);
  return { valeur, candidats: candidatsDesMilieux([...milieuxAuSite(carte, ou, cat), ...milieuxDesRoutes], cat, agresseurs.id).filter((c) => c.valeur <= valeur) };
}

/** La place de l'adversaire de la rencontre `rencontre` dans la scène `scene` (`EncounterDef.adversaire`) ; `undefined` si
 *  elle nomme elle-même ses participants. */
export const placeDeLAdversaire = (scene: Scene, rencontre: Pick<EncounterDef, 'adversaire' | 'members'>): Pt | undefined =>
  rencontre.members?.length ? undefined : rencontre.adversaire && scene.entryPoints?.[rencontre.adversaire.id];

/** La scène `scene` d'un combat, sans les gens qui y tiennent un établissement (`SceneEntity.etablissement`). PUR. MyEdO/game#5215 */
export const sansSesTenanciers = (scene: Scene): Scene => ({ ...scene, entities: scene.entities.filter((e) => e.kind !== 'personnage' || !e.etablissement) });

/** Où une bande entre dans la scène `scene` : la rencontre qui attend un adversaire (`placeDeLAdversaire`) et sa place, la
 *  plus proche de `pos` ; `undefined` si aucune n'en attend. MyEdO/game#6595 */
export function entreeDeLaBande(scene: Scene, pos: Pt): { rencontre: EncounterDef; place: Pt } | undefined {
  const entrees = scene.encounters.flatMap((rencontre) => {
    const place = placeDeLAdversaire(scene, rencontre);
    return place ? [{ rencontre, place }] : [];
  });
  return maxBy(entrees, ({ place }) => -chebyshev(place, pos))?.item;
}

/** Une rencontre et ses adversaires, par profil et par nombre, sous leurs gabarits. */
export type RencontreAuxAdversaires = Omit<EncounterDef, 'members' | 'adversaire'> & { adversaires: readonly { readonly id: string; readonly count: number; readonly gabarits?: GabaritApplique[] }[] };

/** Les adversaires de la bande `bande`, par profil et par nombre. */
export const adversairesDeLaBande = (bande: Bande): RencontreAuxAdversaires['adversaires'] =>
  bande.map(({ profil, effectif, gabarits }) => ({ id: profil, count: effectif, gabarits }));

/** La scène `scene` où les adversaires des `rencontres` tiennent la place `place`, chacun sur sa case libre
 *  (`freeTilesNear`) ; ceux que la scène ne peut pas tenir n'y sont pas. Une rencontre remplace celle de même id ; les
 *  autres de la scène restent. MyEdO/game#7442 ; MyEdO/game#7502 ; MyEdO/game#6595 */
export function sceneAuxAdversaires(scene: Scene, place: Pt, rencontres: readonly RencontreAuxAdversaires[], cat: Catalogue): Scene {
  const postes: Combatant[] = [];
  const { entities, encounters } = buildEncounters(rencontres.map(({ id: rencontre, adversaires }) => ({
    id: rencontre,
    enemies: adversaires.flatMap(({ id, count, gabarits }) => {
      const modele = spawnEnemy({ ref: id, gabarits }, id, undefined, sourceDeLaGraine, undefined, cat);
      const cases = freeTilesNear(scene, { combatants: postes, zones: [] }, place, count, modele, cat);
      postes.push(...cases.map((pos) => ({ ...modele, id: `${id}-${postes.length}`, pos })));
      return cases.map((pos) => ({ creature: { id: modele.creatureId ?? id }, pos, ...(gabarits && { gabarits: structuredClone(gabarits) }) })); // #2097
    }),
  })));
  const posees = rencontres.map(({ adversaires: _, ...rencontre }, i): EncounterDef => ({ ...rencontre, members: encounters[i].members }));
  const remplacees = new Set(posees.map((r) => r.id));
  return { ...scene, entities: [...scene.entities, ...entities], encounters: [...scene.encounters.filter((r) => !remplacees.has(r.id)), ...posees] };
}
