import type { Scene } from '../monde/scene';
import type { MapPlace, MapRoute, PlacePoi, WorldMap } from '../worldMap';
import type { CollectionDuDecor, DecorDeCarte } from '../../data/schemas/grammaire/decor';
import {
  ajouterLieu,
  ajouterPoi,
  BORNES_DE_CARTE,
  lierLieux,
  majRoute,
  decorDe,
  majDuDecor,
  retirerDuDecor,
  ajouterRegion,
  supprimerRegion,
  reprojeter,
} from '../worldMapEdit';
import type { PatchDeRoute } from '../worldMapEdit';
import { t as tr } from '../../i18n';
import { nextEntityId } from '../../lib/entityId';
import type { IdDeRegion } from '../../lib/idDeLieu';
import type { EcritureDeValeur } from '../edition/formulaire';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { sitesDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import { worldMapSchema } from '../../data/schemas/defs-scenes/worldmap';
import { REGIONS_DE_LA_CARTE } from '../../data/schemas/grammaire/route';
import { idDeRegionSchema } from '../../data/schemas/grammaire/lieu';
import { idFrais } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import type { CorpsNeuf, RegistreCreable } from '../../data/schemas/defs-scenes/ecritures-du-narratif';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { DOCUMENTS } from '../sceneEditLecture';
import type { ProjetDEdition, DonneeDuPorteur, Sel } from '../sceneEditLecture';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { patchEntre, remplace } from './porteurs';
import type { EcritureDuPorteur } from './porteurs';
import { reecritSites } from './racine';

/** Le projet `projet` dont la carte du monde devient celle que `f` écrit ; tel quel sans carte. */
export function surLaCarte(projet: ProjetDEdition, f: (carte: WorldMap) => WorldMap): ProjetDEdition {
  const carte = projet.worldMap;
  return carte ? DOCUMENTS.carte.ecrire(projet, '', f(carte)) : projet;
}

/** Le projet `projet` où la route `avant` devient `apres` par son écrivain (`majRoute`), du patch qui les sépare
 *  (`patchEntre`) ; refusé, dit, quand l'écrivain rend la carte telle quelle alors que la route change : elle n'offrirait
 *  plus le mode d'un de ses billets. #3606 */
export function routeEcrite(projet: ProjetDEdition, _sceneId: string, avant: MapRoute, apres: MapRoute): EcritureDeValeur<ProjetDEdition> {
  const carte = projet.worldMap!;
  const ecrite = majRoute(carte, avant.id, patchEntre(avant, apres) as PatchDeRoute);
  if (ecrite === carte && !memeJsonCanonique(avant, apres)) return { ok: false, refus: { regle: tr('ecran.editeur.route.modeDuBillet', { id: avant.id }) } };
  return { ok: true, valeur: DOCUMENTS.carte.ecrire(projet, '', ecrite) };
}

/** Le lieu sélectionné par `depuis` sur la carte du projet `projet`, `undefined` hors d'un lieu. */
const lieuDeLaSel = (projet: ProjetDEdition, depuis: Sel): MapPlace | undefined =>
  (depuis?.type === 'place' ? projet.worldMap?.places.find((p) => p.id === depuis.id) : undefined);

/** La carte `carte` où un lieu neuf est posé à `pos` du cadre `cadre` (`ajouterLieu`, borné et décalé), sous un
 *  identifiant qu'aucun de ses lieux ne porte (`nextEntityId`), lié à la première des scènes `scenes`. #3606
 *  MyEdO/game#4277 */
export function lieuNeuf(carte: WorldMap, pos: MapPlace['pos'], scenes: readonly { id: string }[], cadre: IdDeRegion | null, cat: Catalogue): { carte: WorldMap; id: string } {
  const id = nextEntityId('lieu', carte.places.map((p) => p.id));
  return { carte: ajouterLieu(carte, id, pos, scenes, cadre, cat), id };
}

/** La carte `carte` où un point d'intérêt neuf est posé au plan du lieu `lieu`, à `pos` (`ajouterPoi`, borné), sous un
 *  identifiant qu'aucun point de la carte ne porte (`nextEntityId`), menant à la première des scènes `scenes`, dont il
 *  prend le nom ; `undefined` pour un lieu inconnu. #3606 */
export function poiNeuf(carte: WorldMap, lieu: string, pos: PlacePoi['pos'], scenes: readonly Pick<Scene, 'id' | 'label'>[]): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('poi', carte.places.flatMap((p) => (p.poi ?? []).map((x) => x.id)));
  const [scene] = scenes;
  const posee = ajouterPoi(carte, lieu, { id, label: scene.label, pos, sceneId: { id: scene.id } });
  return posee === carte ? undefined : { carte: posee, id };
}

/** Le préfixe de l'identifiant d'un élément neuf de chaque collection du décor (`nextEntityId`). */
const PREFIXES_DU_DECOR: { readonly [C in CollectionDuDecor]: string } = { poses: 'pose', zones: 'zone', traces: 'trace' };

/** La carte `carte` où `poser` pose un élément neuf de la collection `collection` du décor, sous un identifiant
 *  qu'aucun élément de cette collection, dans aucun décor de la carte (`decorDe`), ne porte (`nextEntityId`) ;
 *  `undefined` s'il le refuse. #5630 MyEdO/game#4277 */
export function decorNeuf(carte: WorldMap, collection: CollectionDuDecor, poser: (carte: WorldMap, id: string) => WorldMap): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId(PREFIXES_DU_DECOR[collection], decorDe(carte)[collection].map((e) => e.id));
  const posee = poser(carte, id);
  return posee === carte ? undefined : { carte: posee, id };
}

/** L'écriture d'un élément de la collection `collection` du décor : son patch (`majDuDecor`), du patch qui sépare
 *  `avant` d'`apres` (`patchEntre`), et son retrait (`retirerDuDecor`). #5630 */
export const ecritureDuDecor = <C extends CollectionDuDecor>(collection: C): EcritureDuPorteur<DecorDeCarte[C][number]> => ({
  ecrire: (projet, _sceneId, avant, apres) => ({ ok: true, valeur: surLaCarte(projet, (carte) => majDuDecor(carte, collection, avant.id, patchEntre(avant, apres))) }),
  retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => retirerDuDecor(carte, collection, id)),
});

/** La carte `carte` où une région neuve est déclarée, fille de la ville du cadre `cadre` (`null` : d'aucune région), de
 *  contour `contour` s'il en a un (`ajouterRegion`), sous un identifiant qu'aucune de ses régions ne porte
 *  (`nextEntityId`), libellée ; `undefined` si elle la refuse. MyEdO/game#5490 MyEdO/game#4277 */
export function regionNeuve(carte: WorldMap, cadre: IdDeRegion | null, contour?: readonly MapPlace['pos'][]): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('region', (carte.regions ?? []).map((r) => r.id));
  const posee = ajouterRegion(carte, id, tr('ecran.editeur.region.neuve'), cadre, contour);
  return posee === carte ? undefined : { carte: posee, id };
}

/** Le projet `projet` où la région `de` de sa carte prend l'identifiant `vers`, propagé à ce qui la désigne : lieux,
 *  routes et régions filles (`sitesDeLaPortee`, `REGIONS_DE_LA_CARTE`) ; tel quel sous un identifiant vide, inchangé ou
 *  déjà pris. MyEdO/game#5490 */
function regionRenommee(projet: ProjetDEdition, de: string, vers: string, cat: Catalogue): ProjetDEdition {
  const carte = projet.worldMap;
  const next = vers.trim();
  const regions = carte?.regions ?? [];
  if (!carte || !next || next === de || regions.some((r) => r.id === next) || !regions.some((r) => r.id === de)) return projet;
  const sites = jugerSousCatalogue(cat, () => sitesDeLaPortee(worldMapSchema, carte, REGIONS_DE_LA_CARTE)).filter((site) => site.id === de);
  const copie = reecritSites(carte, sites, next);
  return DOCUMENTS.carte.ecrire(projet, '', { ...copie, regions: copie.regions!.map((r) => (r.id === de ? { ...r, id: idDeRegionSchema.parse(next) } : r)) });
}

/** L'écriture d'une région de la carte : son remplacement (`remplace`), ce qui y change de cadre reprojeté (`reprojeter`) ;
 *  sa création, sans contour, au cadre montré (`regionNeuve`), son renommage propagé (`regionRenommee`) et son retrait en
 *  cascade (`supprimerRegion`), reprojeté de même. MyEdO/game#5490 MyEdO/game#4277 */
export const ECRITURE_DE_LA_REGION: EcritureDuPorteur<DonneeDuPorteur['region']> = {
  ecrire: (projet, sceneId, avant, apres, cat) => {
    const ecrite = remplace('region')(projet, sceneId, avant, apres, cat);
    return ecrite.ok ? { ok: true, valeur: surLaCarte(ecrite.valeur, (carte) => reprojeter(projet.worldMap!, carte)) } : ecrite;
  },
  creer: (projet, _sceneId, _depuis, _avec, _entrees, _cat, cadre) => {
    const neuve = projet.worldMap && regionNeuve(projet.worldMap, cadre);
    return neuve && { projet: DOCUMENTS.carte.ecrire(projet, '', neuve.carte), id: neuve.id };
  },
  renommer: (projet, _sceneId, de, vers, _entrees, cat) => regionRenommee(projet, de, vers, cat),
  retirer: (projet, _sceneId, id) => surLaCarte(projet, (carte) => reprojeter(carte, supprimerRegion(carte, id))),
};

/** Le centre des bornes de la carte (`BORNES_DE_CARTE`). */
export const CENTRE_DE_CARTE = { x: (BORNES_DE_CARTE.x.min + BORNES_DE_CARTE.x.max) / 2, y: (BORNES_DE_CARTE.y.min + BORNES_DE_CARTE.y.max) / 2 };

/** Le projet `projet` où un lieu neuf est posé au centre des bornes du cadre `cadre` de sa carte (`lieuNeuf`) ;
 *  `undefined` sans carte. Le pointeur, lui, le pose au point appuyé. #3606 MyEdO/game#4277 */
export function lieuCree(projet: ProjetDEdition, cadre: IdDeRegion | null, cat: Catalogue): { projet: ProjetDEdition; id: string } | undefined {
  const carte = projet.worldMap;
  if (!carte) return undefined;
  const pose = lieuNeuf(carte, CENTRE_DE_CARTE, projet.scenes, cadre, cat);
  return { projet: DOCUMENTS.carte.ecrire(projet, '', pose.carte), id: pose.id };
}

/** La route neuve que `lierLieux` pose du lieu `depuis` au lieu `vers` de la carte `carte`, sous un identifiant
 *  qu'aucune de ses routes ne porte (`nextEntityId`) ; `undefined` si elle la refuse. */
export function routeLiee(carte: WorldMap, depuis: string, vers: string): { carte: WorldMap; id: string } | undefined {
  const id = nextEntityId('trajet', carte.routes.map((r) => r.id));
  const liee = lierLieux(carte, id, depuis, vers);
  return liee === carte ? undefined : { carte: liee, id };
}

/** Les lieux de la carte du projet `projet` que le lieu sélectionné par `depuis` peut rejoindre par une route neuve
 *  (`routeLiee`). #3606 */
export function lieuxAJoindre(projet: ProjetDEdition, _sceneId: string, depuis: Sel): readonly string[] {
  const lieu = lieuDeLaSel(projet, depuis);
  const carte = projet.worldMap;
  return lieu && carte ? carte.places.flatMap((p) => (routeLiee(carte, lieu.id, p.id) ? [p.id] : [])) : [];
}

/** Le projet `projet` où une route neuve relie le lieu sélectionné par `depuis` au lieu `avec` (`routeLiee`) ;
 *  `undefined` sans lui ou si elle est refusée. #3606 */
export function routeCreee(projet: ProjetDEdition, _sceneId: string, depuis: Sel, avec?: string): { projet: ProjetDEdition; id: string } | undefined {
  const lieu = lieuDeLaSel(projet, depuis);
  const liee = lieu && avec !== undefined ? routeLiee(projet.worldMap!, lieu.id, avec) : undefined;
  return liee && { projet: DOCUMENTS.carte.ecrire(projet, '', liee.carte), id: liee.id };
}

/** Le corps neuf d'une entrée de chaque registre créable du narratif, dans le narratif `narratif`, celui que pose
 *  l'éditeur web (`NarratifEditor.tsx` : `addAffaire`, `addIndice`, `addPreset`, `addDocument`, `addEtat`) ; d'un objet,
 *  une possession sans provenance, que son schéma dit fautive tant que l'auteur ne la pose pas ; ou le refus de la créer,
 *  dit : un indice sans affaire à rattacher. */
export const CORPS_NEUFS: { readonly [R in RegistreCreable]: (narratif: NarratifBlock, cat: Catalogue) => CorpsNeuf<R> | string } = {
  affaires: () => ({ titre: tr('ecran.editeur.narratif.affaireNeuve') }),
  indices: ({ affaires: [affaire] }) => (affaire
    ? { affaireId: affaire.id, kind: 'indice', titre: tr('ecran.editeur.narratif.indiceNeuf'), stades: [{ id: 'stade-1', prose: '' }] }
    : tr('ecran.editeur.narratif.indiceSansAffaire')),
  presetsPnj: (_narratif, cat) => {
    const [premiere] = [...collectionDuCatalogue('creatures', cat)].sort((a, b) => a.label.localeCompare(b.label));
    return { base: premiere && { id: premiere.id } };
  },
  documents: () => ({ titre: tr('ecran.editeur.narratif.documentNeuf'), prose: '' }),
  etats: () => ({ label: tr('ecran.editeur.narratif.etatNeuf'), forme: { kind: 'heros' } }),
  objets: () => ({ type: 'trappings', label: tr('ecran.editeur.narratif.objetNeuf'), accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null }),
  ambitions: ({ ambitions }) => ({ titre: tr('ecran.editeur.narratif.ambitionNeuve'), desc: tr('ecran.editeur.narratif.recitNeuf'), sorte: { id: 'ambition-longue' }, etapes: [{ id: idFrais('etape', [], ambitions.flatMap((a) => a.etapes)), desc: tr('ecran.editeur.narratif.etapeNeuve'), quand: { kind: 'always' } }] }),
  origines: () => ({ titre: tr('ecran.editeur.narratif.origineNeuve'), desc: tr('ecran.editeur.narratif.recitNeuf') }),
  clotures: () => ({ titre: tr('ecran.editeur.narratif.finNeuve'), when: { kind: 'flag', expr: '' } }),
};
