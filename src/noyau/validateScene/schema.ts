/** Les fautes de schéma d'une scène, de la carte et du narratif, rattachées à leur fautif. */
import { z } from 'zod';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { metaNarratif, narratifSchema, type NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { worldMapSchema } from '../../data/schemas/defs-scenes/worldmap';
import { ouvrirPortees, porteesDesignees } from '../../data/schemas/grammaire/collection-cle';
import { metaDesChamps, nommerChamps } from '../../data/schemas/grammaire/meta';
import type { PorteeLocale } from '../../data/schemas/grammaire/ref';
import { LIEUX_DU_PROJET, REGIONS_DU_PROJET, ROUTES_DU_PROJET } from '../../data/schemas/grammaire/route';
import { OBJETS_DU_PROJET } from '../../data/schemas/grammaire/valeurs/objets';
import { cheminLisible, validerFormeVivante, type ElementDeLieu, type Faute, type SegmentDeLieu } from '../../data/schemas/validate';
import { versionDeLaBibliotheque } from '../../data/versionDataset';
import { memoParIdentite } from '../../lib/memoParIdentite';
import type { Scene } from '../monde/scene';
import { memoByRefDeps } from '../monde/sceneMemo';
import type { WorldMap } from '../worldMap';
import type { ArchitectureWarningRef, ProjetValide, Warning } from './avis';

/** Le projet autour d'un objet validé : son narratif et sa carte, dont la racine du projet ouvre les portées. */
type ProjetAutour = { readonly narratif?: NarratifBlock; readonly worldMap?: WorldMap | null };

/** La charpente d'ids de la carte `carte`, à toute profondeur : tout ce que les portées de la carte (`PORTEES_DE_LA_CARTE`) lisent d'elle
 *  pour juger un autre objet. */
const idsDeLaCarte = memoParIdentite(({ places, regions, routes }: WorldMap): string =>
  JSON.stringify([places, regions, routes], (cle, v: unknown) => (cle === 'id' || typeof v === 'object' ? v : undefined)));

/** Verdict d'un SCHÉMA par objet validé (une scène, la carte), par le mémo CANONIQUE (`memoByRefDeps`),
 *  daté par le catalogue `cat`, le narratif et les ids de la carte autour (`idsDeLaCarte`) : les éditions de l'éditeur sont IMMUABLES (`useSceneHistory`),
 *  seul l'objet modifié se re-parse, et un catalogue neuf (Compendium) re-date tous les
 *  verdicts — les réfs se jugent sous `cat`. */
const verdictsDeSchema = memoByRefDeps<object, readonly Faute[] | null>(versionDeLaBibliotheque);
const depsDuVerdict = (schema: z.ZodType, cat: Catalogue, { narratif, worldMap }: ProjetAutour): readonly unknown[] => [schema, cat, narratif, worldMap ? idsDeLaCarte(worldMap) : null];
export const fautesDeSchema = (schema: z.ZodType, objet: object, cat: Catalogue, autourDeLui: ProjetAutour): readonly Faute[] | null =>
  verdictsDeSchema(objet, depsDuVerdict(schema, cat, autourDeLui), () => {
    const { narratif, worldMap } = autourDeLui;
    const autour = { ...(narratif ? { narratif: { objets: narratif.objets } } : {}), ...(worldMap ? { worldMap: { places: worldMap.places, regions: worldMap.regions, routes: worldMap.routes } } : {}) };
    const fautes = (validerFormeVivante(sousLesPorteesDuProjet(schema, narratif !== undefined), { ...autour, valeur: objet }, cat)?.fautes ?? [])
      .filter((f) => f.chemin[0] === 'valeur')
      .map((f) => ({ ...f, chemin: f.chemin.slice(1), lieu: f.lieu.slice(1) }));
    return fautes.length ? fautes : null;
  });

/** `schema` sous les portées que la racine du projet (`projetSchema`) ouvre et qu'il désigne (`porteesDesignees`), à
 *  leur collection au projet : la valeur validée sous `valeur`, les lieux, les régions et les routes de la carte sous
 *  `worldMap` (`PORTEES_DE_LA_CARTE`), et, sous un narratif (`avecObjets`), les objets de la campagne sous `narratif.objets` (`OBJETS_DU_PROJET`). */
const PORTEES_DE_LA_CARTE: readonly PorteeLocale[] = [LIEUX_DU_PROJET, REGIONS_DU_PROJET, ROUTES_DU_PROJET];
const OUVREURS_DU_PROJET = new Map<z.ZodType, Map<boolean, z.ZodType>>();
function sousLesPorteesDuProjet(schema: z.ZodType, avecObjets: boolean): z.ZodType {
  const siens = OUVREURS_DU_PROJET.get(schema) ?? new Map<boolean, z.ZodType>();
  OUVREURS_DU_PROJET.set(schema, siens);
  const connu = siens.get(avecObjets);
  if (connu) return connu;
  const narratif = nommerChamps(z.strictObject({ objets: narratifSchema.shape.objets }), { objets: metaNarratif.objets });
  const { places, regions, routes } = worldMapSchema.shape;
  const metaDeLaCarte = metaDesChamps(worldMapSchema, { exigees: true });
  const worldMap = nommerChamps(z.strictObject({ places, regions, routes }), { places: metaDeLaCarte.places, regions: metaDeLaCarte.regions, routes: metaDeLaCarte.routes });
  const racine = nommerChamps(z.strictObject({ narratif: narratif.optional(), worldMap: worldMap.optional(), valeur: schema }), { narratif: { label: 'Bloc narratif' }, worldMap: { label: 'Carte du monde' }, valeur: { label: 'valeur' } });
  const designees = porteesDesignees(schema);
  const ouvreur = ouvrirPortees(racine, [...(avecObjets ? [OBJETS_DU_PROJET] : []), ...PORTEES_DE_LA_CARTE].filter((portee) => designees.has(portee)));
  siens.set(avecObjets, ouvreur);
  return ouvreur;
}

/** PORTÉE d'une faute pour l'éditeur (clic → sélection), par la suite des LISTES à clé que son lieu
 *  traverse depuis la racine, chacune au chemin pointé des champs qui y mènent depuis la précédente
 *  (`decor.poses`, `regions › plan.decor.poses`) ; les clés rencontrées nomment la sélection. Choix d'ÉCRAN : une façade
 *  et son ornement se sélectionnent par la façade, une masse par sa section de toiture. */
type Portee = { scope: Warning['scope']; architectureRef?: ArchitectureWarningRef };
export const PORTEE_DU_LIEU: Readonly<Record<string, (cles: readonly string[]) => Portee>> = {
  entities: () => ({ scope: 'entity' }),
  triggers: () => ({ scope: 'trigger' }),
  dialogues: () => ({ scope: 'dialogue' }),
  encounters: () => ({ scope: 'encounter' }),
  effectZones: () => ({ scope: 'scene' }),
  architecture: ([id]) => ({ scope: 'architecture', architectureRef: { type: 'architectureBody', id } }),
  'architecture › storeys': ([bodyId, id]) => ({ scope: 'architecture', architectureRef: { type: 'architectureStorey', bodyId, id } }),
  'architecture › storeys › parts': ([bodyId, storeyId, id]) => ({ scope: 'architecture', architectureRef: { type: 'architecturePart', bodyId, storeyId, id } }),
  'architecture › facades': ([bodyId, id]) => ({ scope: 'architecture', architectureRef: { type: 'facadeSection', bodyId, id } }),
  'architecture › facades › features': ([bodyId, id]) => ({ scope: 'architecture', architectureRef: { type: 'facadeSection', bodyId, id } }),
  'architecture › masses': ([bodyId, id]) => ({ scope: 'architecture', architectureRef: { type: 'roofSection', bodyId, id } }),
  places: () => ({ scope: 'worldMap' }),
  'places › poi': () => ({ scope: 'worldMap' }),
  routes: () => ({ scope: 'worldMap' }),
  regions: () => ({ scope: 'worldMap' }),
  'decor.poses': () => ({ scope: 'worldMap' }),
  'decor.zones': () => ({ scope: 'worldMap' }),
  'decor.traces': () => ({ scope: 'worldMap' }),
  'regions › plan.decor.poses': () => ({ scope: 'worldMap' }),
  'regions › plan.decor.zones': () => ({ scope: 'worldMap' }),
  'regions › plan.decor.traces': () => ({ scope: 'worldMap' }),
  affaires: () => ({ scope: 'narratif' }),
  indices: () => ({ scope: 'narratif' }),
  presetsPnj: () => ({ scope: 'narratif' }),
  documents: () => ({ scope: 'narratif' }),
  etats: () => ({ scope: 'narratif' }),
  ambitions: () => ({ scope: 'narratif' }),
  origines: () => ({ scope: 'narratif' }),
  clotures: () => ({ scope: 'narratif' }),
  ecartes: () => ({ scope: 'narratif' }),
};

/** L'élément qu'une faute désigne pour l'éditeur : le plus PROFOND élément à clé de la tête de son
 *  lieu que la table de portée connaît ; le reste du lieu est le champ fautif DANS cet élément. */
export function fautifDe(lieu: readonly SegmentDeLieu[], portees: 'scene' | 'worldMap' | 'narratif'): Portee & { element?: ElementDeLieu; reste: readonly SegmentDeLieu[] } {
  const listes: string[] = [];
  const cles: string[] = [];
  let trouve: (Portee & { element: ElementDeLieu; reste: readonly SegmentDeLieu[] }) | undefined;
  let champs = '';
  for (const [k, segment] of lieu.entries()) {
    if (segment.genre === 'champ') {
      champs += `${segment.cle}.`;
      continue;
    }
    if (segment.genre !== 'element') break;
    listes.push(champs + segment.liste);
    champs = '';
    cles.push(segment.cle);
    const portee = PORTEE_DU_LIEU[listes.join(' › ')];
    if (!portee) break;
    trouve = { ...portee(cles), element: segment, reste: lieu.slice(k + 1) };
  }
  return trouve ?? { scope: portees, reste: lieu };
}

/** Le message d'une faute de schéma à l'écran de l'éditeur : l'élément par son LIBELLÉ d'auteur, puis
 *  le lieu du champ fautif, puis le message du schéma. */
const nomDAuteur = (element: ElementDeLieu): string => element.libelle ?? element.cle;
function messageDeFaute(f: ReturnType<typeof fautifDe>, message: string): string {
  const ou = cheminLisible([...(f.element ? [f.element] : []), ...f.reste], nomDAuteur);
  return ou ? `${ou} : ${message}` : message;
}

/** Les fautes `f` situées dans le projet, sous la racine `racine` et le segment `segment` de leur lieu. */
const sous = (racine: readonly (string | number)[], segment: SegmentDeLieu) => (f: Faute): Faute => ({ ...f, chemin: [...racine, ...f.chemin], lieu: [segment, ...f.lieu] });

/** Les fautes de forme de la scène `scene`, de rang `rang` au projet, sous la carte et le narratif qui l'entourent. */
export const fautesDeLaScene = (scene: Scene, cat: Catalogue, autour: ProjetAutour, rang = 0): Faute[] =>
  (fautesDeSchema(sceneSchema, scene, cat, autour) ?? []).map(sous(['scenes', rang], { genre: 'element', liste: 'scenes', cle: scene.id, nom: 'scène' }));

/** Les fautes de FORME d'un projet lancé (les schémas de sa carte, de son narratif et de chaque scène, sous la portée
 *  des objets du narratif), situées dans le projet : ce que la porte `parseProject` refuse d'un document. */
export function fautesDeFormeDuProjet(project: Scene[], cat: Catalogue, worldMap?: WorldMap | null, narratif?: NarratifBlock): Faute[] {
  return [
    ...(worldMap ? fautesDeSchema(worldMapSchema, worldMap, cat, { narratif, worldMap }) ?? [] : []).map(sous(['worldMap'], { genre: 'champ', cle: 'worldMap', nom: 'carte du monde' })),
    ...(narratif ? fautesDeSchema(narratifSchema, narratif, cat, { narratif, worldMap }) ?? [] : []).map(sous(['narratif'], { genre: 'champ', cle: 'narratif', nom: 'Bloc narratif' })),
    ...project.flatMap((scene, i) => fautesDeLaScene(scene, cat, { narratif, worldMap }, i)),
  ];
}

/** Retient, pour `fautesDeFormeDuProjet`, la preuve que `parseProject` vient de faire du document `doc` sous `cat` : son
 *  lancement ne le rejuge pas. MyEdO/game#5041 */
export function retenirLaFormeProuvee({ scenes, worldMap, narratif }: ProjetAutour & { readonly scenes: readonly Scene[] }, cat: Catalogue): void {
  const retenir = (schema: z.ZodType, objet: object) => verdictsDeSchema(objet, depsDuVerdict(schema, cat, { narratif, worldMap }), () => null);
  if (worldMap) retenir(worldMapSchema, worldMap);
  if (narratif) retenir(narratifSchema, narratif);
  for (const scene of scenes) retenir(sceneSchema, scene);
}

/** Signale les fautes du schéma `schema` dans `objet`, de l'id d'éditeur `sceneId`, à la portée `portee`. */
export function signalerLeSchema(p: ProjetValide, schema: z.ZodType, objet: object, sceneId: string, portee: 'scene' | 'worldMap' | 'narratif'): void {
  for (const faute of fautesDeSchema(schema, objet, p.cat, p) ?? []) {
    const f = fautifDe(faute.lieu, portee);
    p.avis.push({ level: 'error', sceneId, scope: f.scope, refId: f.element?.cle, message: messageDeFaute(f, faute.message), architectureRef: f.architectureRef });
  }
}
