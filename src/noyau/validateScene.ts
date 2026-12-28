import { estVoieTerrestre, procedureDeLaVoie } from '../engine/coque';
import {
  dansLaZoneJouable,
  heightAt,
  idDuCorps,
  isMerScene,
  isWalkable,
  solPraticable,
  startOf,
  type Scene,
} from './monde/scene';
import { vehiculeDeBord } from './monde/shipPostes';
import { groupePosable } from './monde/exploreNav';
import { sceneMetresPerTile } from '../geometry/grid';
import { aUnRoleEnJeu } from './monde/usable';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { unreachableDescriptiveZones } from './mapQC';
import { isRoomZone } from './monde/rooms';
import { coteDeLEmpreinte, entiteFootTiles, footprintTiles } from './monde/footprint';
import { METRES_PER_LEVEL } from './monde/relief';
import { appentisDeCourSansCour, effectiveArchitecture, realFloorAt } from './sceneEdit/toitures';
import { borneALaCarte } from './sceneEdit/selection';
import { CHAR_LABELS } from '../engine/types';
import { libellesDesDifficultes } from '../engine/tests';
import { formatMoney, libelleDEchelon, spellMoney } from '../engine/money';
import { termeRecopie, type VocabulaireDuTag } from './dialogueLibelle';
import { type Condition, walkFlow, walkConditionLeaves, flowHasTest, carriedFlows, flowPorteUneOp, racinesDeFlow } from '../engine/flowCore';
import { sitesDeLaScene } from '../data/schemas/defs-scenes/sites-de-paquet';
import { individusNommes } from '../engine/psych/ciblage';
import { PENTE_TOIT_DEG } from '../data/schemas/grammaire/bati';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import { PERSONNAGES_DE_LA_SCENE } from '../data/schemas/defs-scenes/communs';
import { idsDeLaPortee, ouvrirPortees, porteesDesignees } from '../data/schemas/grammaire/collection-cle';
import { OBJETS_DU_PROJET } from '../data/schemas/grammaire/valeurs/objets';
import { metaDesChamps, nommerChamps } from '../data/schemas/grammaire/meta';
import { LIEUX_DU_PROJET } from '../data/schemas/grammaire/route';
import { z } from 'zod';
import { metaNarratif, narratifSchema } from '../data/schemas/defs-scenes/narratif';
import { worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { validerFormeVivante, cheminLisible, rapportDeFautes, type ElementDeLieu, type Faute, type SegmentDeLieu } from '../data/schemas/validate';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { enjeuParleSousCatalogue } from '../data/schemas/catalogue/enjeuDeCascade';
import { matieresDuCatalogue } from '../data/schemas/catalogue/matieres';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
// Registre des effets : les réfs que chaque handler valide (`handler.refs`).
import { EFFECT_HANDLERS } from './effets/effets';
import { type EffectHandler, type EffectRefCtx } from './effets/contratDesEffets';
import { estDesGensDuLieu } from './monde/accueil';
import { nomDEntite, sceneNpc } from './monde/sceneNpc';
import { possesses } from '../engine/skills';
import { HEAL_SKILL } from '../engine/healing';
import { refusDesSortsChoisis } from '../engine/sortsDuPnj';
import { humanizeRefus } from './codex/refus';
import { tailleEcrite } from '../engine/croissances';
import { objetInstanciableDuNarratif, presetDuNarratif, resolvePresetCreature } from './monde/resolveursDuNarratif';
import {
  colonneDeDisponibiliteDuMarchand,
  estUnHebergement,
  lieuDeLaScene,
  nomDuPoi,
  placeServices,
  profilDeVoyageDeLaRoute,
  PROJET_AUTRE_FORMAT,
  ProjetRefuse,
  sceneAubergeOffer,
  type WorldMap,
} from './worldMap';
import { PLAN_DEFECT_FAMILIES, scenePlanDefects, type PlanDefectAt, type PlanDefectFamily } from './planDefects';
import { seatAssignmentDefects } from './monde/seating';
import { fauteDAppui, solDEtage, type FauteDAppui } from './monde/poseDuDecor';
import { memoByRefDeps } from './monde/sceneMemo';
import { sceneEnJeu } from './lisiere';
import { dangersDeLaRoute, placeDeLAdversaire } from './bandeDeRencontre';
import { perilDuJour, tableDuJourDuProfil } from './rencontresDeVoyage';
import { MODELES_DE_PROGRESSION } from '../engine/modeleDeProgression';
import { allMusicDefs } from '../data/schemas/sons/musique';
import { sourceDeLaGraine } from './rollSeam';
import { refusDesFigurants, refusDuFigurant } from './monde/spawn';

/** Ce que l'auteur lit d'un appui qui ne tient pas (`fauteDAppui`). */
const DIT_DE_L_APPUI: Readonly<Record<FauteDAppui['faute'], (support: string) => string>> = {
  support: (id) => `posé sur « ${id} », qui n’est pas un décor de la scène`,
  couche: (id) => `posé sur « ${id} », qui est sur une autre couche`,
  dessus: (id) => `posé sur « ${id} » hors de son dessus`,
  cycle: (id) => `posé sur « ${id} », qui repose lui-même sur lui`,
};

/** Vocabulaire du tag dérivé d'une réponse (`termeRecopie`), lu à ses sources. */
const vocabulaireDuTag = (cat: Catalogue): VocabulaireDuTag => ({
  competence: (id) => entreeDe('skills', id, cat)?.label,
  carac: CHAR_LABELS,
  difficultes: libellesDesDifficultes(coeurDeLaPartie(cat)),
  monnaie: { formater: formatMoney, epeler: spellMoney },
});
/** Matières de toiture sans couverture dans ce catalogue. Le schéma vérifie déjà l'appartenance à `roof`. */
const roofNonCoveringIds = (cat: Catalogue): ReadonlySet<string> =>
  new Set(matieresDuCatalogue('roof', cat).filter((material) => !material.couverture).map((material) => material.id));

export interface Warning {
  level: 'error' | 'warn';
  sceneId: string;
  scope: 'architecture' | 'entity' | 'trigger' | 'dialogue' | 'encounter' | 'scene' | 'worldMap' | 'narratif' | 'plan';
  /** Id du fautif (pour clic → sélection dans l'éditeur). */
  refId?: string;
  architectureRef?: ArchitectureWarningRef;
  /** Défaut de PLAN (`scope: 'plan'`) : famille + endroit à corriger, pour que l'éditeur y emmène. */
  plan?: { family: PlanDefectFamily; at: PlanDefectAt };
  /** Le point d'entrée (`entree`, son id) ou l'ancre de bataille (`station`, son rang) fautifs, où l'éditeur emmène. */
  fautif?: { entree: string } | { station: number };
  message: string;
}

/** Avertissement d'un dialogue qu'aucun ouvreur de sa scène ne cite — le texte est l'IDENTITÉ de la
 *  famille (la garde de corpus `scenes/dialogue-jamais-ouvert.test.ts` le relit). */
export const avisDialogueJamaisOuvert = (dialogueId: string): string =>
  `Dialogue « ${dialogueId} » : aucune entité ni aucun effet de la scène ne l'ouvre — il est injouable. Donne-le à une entité, ou ouvre-le par un effet « ${EFFECT_HANDLERS.startDialogue.label} ».`;

/** Avertissement d'un libellé de réponse qui recopie ce que la fenêtre annonce (Test, coût). */
export const avisLibelleRecopie = (dialogueId: string, label: string, terme: string): string =>
  `Dialogue « ${dialogueId} » : le libellé « ${label} » recopie ce que la fenêtre annonce déjà (« ${terme} ») — le Test et le coût d'une réponse s'affichent d'eux-mêmes.`;

export type ArchitectureWarningRef =
  | { type: 'architectureBody'; id: string }
  | { type: 'architectureStorey'; bodyId: string; id: string }
  | { type: 'architecturePart'; bodyId: string; storeyId: string; id: string }
  | { type: 'facadeSection'; bodyId: string; id: string }
  | { type: 'roofSection'; bodyId: string; id: string };

/** Cible architecturale d'un avertissement (clic → sélection par ids stables), `null` hors architecture. */
export function architectureSelectionForWarning(warning: Warning): ArchitectureWarningRef | null {
  return warning.scope === 'architecture' ? warning.architectureRef ?? null : null;
}

/** Un tirage de la route `route` de la carte `carte` peut-il tendre une embuscade : une rangée de ses tables d'Étape, ou de
 *  celles de son jour, de son profil (`tableDuJourDuProfil`) ou du modèle (`perilDuJour`). MyEdO/game#7502 */
function peutTomberDansUneEmbuscade(carte: WorldMap, route: WorldMap['routes'][number], cat: Catalogue): boolean {
  const { tablesDEtape = [], tablesDuJour } = profilDeVoyageDeLaRoute(carte, route.id, cat);
  const dEtape = tablesDEtape.flatMap((id) => entreeDe('effectTables', id, cat) ?? []);
  const duJour = tablesDuJour ? [tableDuJourDuProfil(carte, route, cat)?.table].filter((table) => table !== undefined) : perilDuJour(MODELES_DE_PROGRESSION[coeurDeLaPartie(cat)].voyage, carte, route, cat)?.tables ?? [];
  return [...dEtape, ...duJour].some((table) => table.entries.some((e) => e.consequence && flowPorteUneOp(e.consequence, (o) => o.op === 'embuscadeDeRoute')));
}

/** Le projet autour d'un objet validé : son narratif et sa carte, dont la racine du projet ouvre les portées. */
type ProjetAutour = { readonly narratif?: NarratifBlock; readonly worldMap?: WorldMap | null };

/** Verdict d'un SCHÉMA par objet validé (une scène, la carte), par le mémo CANONIQUE (`memoByRefDeps`),
 *  daté par le catalogue `cat` et le projet autour : les éditions de l'éditeur sont IMMUABLES (`useSceneHistory`),
 *  seul l'objet modifié se re-parse, et un catalogue neuf (Compendium) re-date tous les
 *  verdicts — les réfs se jugent sous `cat`. */
const verdictsDeSchema = memoByRefDeps<object, readonly Faute[] | null>();
const fautesDeSchema = (schema: z.ZodType, objet: object, cat: Catalogue, { narratif, worldMap }: ProjetAutour): readonly Faute[] | null =>
  verdictsDeSchema(objet, [schema, cat, narratif, worldMap], () => {
    const autour = { ...(narratif ? { narratif: { objets: narratif.objets } } : {}), ...(worldMap ? { worldMap: { places: worldMap.places } } : {}) };
    const fautes = (validerFormeVivante(sousLesPorteesDuProjet(schema, narratif !== undefined), { ...autour, valeur: objet }, cat)?.fautes ?? [])
      .filter((f) => f.chemin[0] === 'valeur')
      .map((f) => ({ ...f, chemin: f.chemin.slice(1), lieu: f.lieu.slice(1) }));
    return fautes.length ? fautes : null;
  });

/** `schema` sous les portées que la racine du projet (`projetSchema`) ouvre et qu'il désigne (`porteesDesignees`), à
 *  leur collection au projet : la valeur validée sous `valeur`, les lieux de la carte sous `worldMap.places` (`LIEUX_DU_PROJET`), et, sous un narratif
 *  (`avecObjets`), les objets de la campagne sous `narratif.objets` (`OBJETS_DU_PROJET`). */
const OUVREURS_DU_PROJET = new Map<z.ZodType, Map<boolean, z.ZodType>>();
function sousLesPorteesDuProjet(schema: z.ZodType, avecObjets: boolean): z.ZodType {
  const siens = OUVREURS_DU_PROJET.get(schema) ?? new Map<boolean, z.ZodType>();
  OUVREURS_DU_PROJET.set(schema, siens);
  const connu = siens.get(avecObjets);
  if (connu) return connu;
  const narratif = nommerChamps(z.strictObject({ objets: narratifSchema.shape.objets }), { objets: metaNarratif.objets });
  const worldMap = nommerChamps(z.strictObject({ places: worldMapSchema.shape.places }), { places: metaDesChamps(worldMapSchema, { exigees: true }).places });
  const racine = nommerChamps(z.strictObject({ narratif: narratif.optional(), worldMap: worldMap.optional(), valeur: schema }), { narratif: { label: 'Bloc narratif' }, worldMap: { label: 'Carte du monde' }, valeur: { label: 'valeur' } });
  const designees = porteesDesignees(schema);
  const ouvreur = ouvrirPortees(racine, (avecObjets ? [OBJETS_DU_PROJET, LIEUX_DU_PROJET] : [LIEUX_DU_PROJET]).filter((portee) => designees.has(portee)));
  siens.set(avecObjets, ouvreur);
  return ouvreur;
}

/** PORTÉE d'une faute pour l'éditeur (clic → sélection), par la suite des LISTES à clé que son lieu
 *  traverse depuis la racine, chacune au chemin pointé des champs qui y mènent depuis la précédente
 *  (`decor.poses`, `regions › plan.decor.poses`) ; les clés rencontrées nomment la sélection. Choix d'ÉCRAN : une façade
 *  et son ornement se sélectionnent par la façade, une masse par sa section de toiture. */
type Portee = { scope: Warning['scope']; architectureRef?: ArchitectureWarningRef };
const PORTEE_DU_LIEU: Readonly<Record<string, (cles: readonly string[]) => Portee>> = {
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
function fautifDe(lieu: readonly SegmentDeLieu[], portees: 'scene' | 'worldMap' | 'narratif'): Portee & { element?: ElementDeLieu; reste: readonly SegmentDeLieu[] } {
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

/** Les fautes de FORME d'un projet lancé (les schémas de sa carte, de son narratif et de chaque scène, sous la portée
 *  des objets du narratif), situées dans le projet : ce que la porte `parseProject` refuse d'un document. */
function fautesDeFormeDuProjet(project: Scene[], cat: Catalogue, worldMap?: WorldMap | null, narratif?: NarratifBlock): Faute[] {
  const sous = (racine: readonly (string | number)[], segment: SegmentDeLieu) => (f: Faute): Faute => ({ ...f, chemin: [...racine, ...f.chemin], lieu: [segment, ...f.lieu] });
  return [
    ...(worldMap ? fautesDeSchema(worldMapSchema, worldMap, cat, { narratif, worldMap }) ?? [] : []).map(sous(['worldMap'], { genre: 'champ', cle: 'worldMap', nom: 'carte du monde' })),
    ...(narratif ? fautesDeSchema(narratifSchema, narratif, cat, { narratif, worldMap }) ?? [] : []).map(sous(['narratif'], { genre: 'champ', cle: 'narratif', nom: 'Bloc narratif' })),
    ...project.flatMap((scene, i) => (fautesDeSchema(sceneSchema, scene, cat, { narratif, worldMap }) ?? []).map(sous(['scenes', i], { genre: 'element', liste: 'scenes', cle: scene.id, nom: 'scène' }))),
  ];
}

/** Refuse le lancement d'un projet `project` (ses scènes, sa carte, son narratif) d'une forme que la porte du projet
 *  refuserait, en `ProjetRefuse` de cause `schema` : un projet bâti hors du parse n'atteint pas l'exécution. */
export function exigerUnProjetJouable(project: Scene[], worldMap: WorldMap | null | undefined = undefined, narratif: NarratifBlock | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): void {
  const fautes = fautesDeFormeDuProjet(project, cat, worldMap, narratif);
  if (fautes.length) throw new ProjetRefuse('schema', fautes, rapportDeFautes(PROJET_AUTRE_FORMAT, fautes));
}

/**
 * Vérifie un PROJET (liste de scènes + carte du monde et narratif optionnels) avant le runtime : réfs cassées
 * (dialogue / rencontre / scène / scène intérieure / nœud de dialogue / lieu et route de la carte), fautes du schéma
 * du narratif (portée `narratif`, sous la scène `narratif`),
 * zones hors-carte, ids dupliqués, musique inconnue du registre (`allMusicDefs`), chaque id jugé sous `cat`. PUR.
 */
export function validateScene(project: Scene[], worldMap: WorldMap | null | undefined = undefined, narratif: NarratifBlock | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Warning[] {
  const presetDe = presetDuNarratif(narratif);
  const resolveTrapping = objetInstanciableDuNarratif(narratif, cat);
  const vocabulaire = vocabulaireDuTag(cat);
  const out: Warning[] = [];
  const sceneIds = new Set(project.map((s) => s.id));
  if (worldMap) {
    const addWm = (refId: string, message: string) =>
      out.push({ level: 'error', sceneId: worldMap.id, scope: 'worldMap', refId, message });
    // Le SCHÉMA de carte (`worldMapSchema`) : unicité des lieux, routes et POI, lieux et routes désignés,
    // cibles exclusives d'un POI — une carte VIVANTE de l'éditeur ne repasse pas par le parse, l'auteur l'apprend ici.
    for (const faute of fautesDeSchema(worldMapSchema, worldMap, cat, { narratif, worldMap }) ?? []) {
      const f = fautifDe(faute.lieu, 'worldMap');
      out.push({ level: 'error', sceneId: worldMap.id, scope: f.scope, refId: f.element?.cle, message: messageDeFaute(f, faute.message) });
    }
    // Scènes visées : leur portée s'ouvre à la racine du projet (`projetSchema`), hors de la carte validée seule.
    for (const p of worldMap.places) {
      if (!sceneIds.has(p.scene.id)) addWm(p.id, `Lieu « ${p.label} » → scène inexistante « ${p.scene.id} »`);
      if (p.assaut && !sceneIds.has(p.assaut.id)) addWm(p.id, `Lieu « ${p.label} » → scène d’assaut inexistante « ${p.assaut.id} »`);
      // Le schéma juge le service au catalogue ou aux établissements du lieu ; ici, le LIEU doit le résoudre
      // (`placeServices` à la scène du lieu, source unique, `noyau/worldMap.ts`), port, marché et auberge AUTOMATIQUES
      // compris (#360), chacun sous un id unique (#4277).
      const sceneDuLieu = project.find((sc) => sc.id === p.scene.id);
      for (const svc of p.services ?? []) {
        if (svc.scene && !sceneIds.has(svc.scene.id)) addWm(p.id, `Lieu « ${p.label} » → l’établissement « ${svc.label ?? svc.id} » → scène inexistante « ${svc.scene.id} »`);
        // GMB 33 l.23
        const salle = svc.echelon && project.find((sc) => sc.id === svc.scene?.id);
        if (salle && !salle.entities.some((e) => { const c = sceneNpc(salle, e.id, presetDe, sourceDeLaGraine, resolveTrapping, cat); return c && estDesGensDuLieu(c, svc.echelon!, cat); }))
          out.push({ level: 'warn', sceneId: worldMap.id, scope: 'worldMap', refId: p.id, message: `Lieu « ${p.label} » → l’établissement « ${svc.label ?? svc.id} » est d’Échelon ${libelleDEchelon(svc.echelon!)}, mais aucun personnage de sa scène « ${salle.label} » n’a ce Statut : personne n’y accueille les visiteurs selon le leur` });
      }
      // L'offre de repos d'un lieu à hébergement a UN porteur, l'établissement (`PlaceService.rest`), jamais la scène du
      // lieu ni celle d'un hébergement (`PlaceService.scene`). #4277 ; MyEdO/game#5474
      const hebergements = (p.services ?? []).filter((s) => estUnHebergement(s, cat));
      const scenesDuRepos = [
        ...(hebergements[0] ? [{ scene: sceneDuLieu, hebergement: hebergements[0] }] : []),
        ...hebergements.filter((h) => h.scene?.id !== p.scene.id)
          .map((hebergement) => ({ scene: project.find((sc) => sc.id === hebergement.scene?.id), hebergement })),
      ];
      for (const { scene: sceneDuRepos, hebergement } of scenesDuRepos) {
        if (!sceneDuRepos) continue;
        const nom = hebergement.label ?? hebergement.id;
        const addScene = (message: string) => out.push({ level: 'error', sceneId: sceneDuRepos.id, scope: 'scene', refId: sceneDuRepos.id, message });
        if (sceneDuRepos.rest?.qualiteDuRepos) addScene(`Scène « ${sceneDuRepos.label} » → le lieu « ${p.label} » déclare l’hébergement « ${nom} » : la qualité du repos se règle sur l’établissement, retire-la de la scène`);
        if (sceneDuRepos.rest?.couchages) addScene(`Scène « ${sceneDuRepos.label} » → le lieu « ${p.label} » déclare l’hébergement « ${nom} » : les couchages d’auberge se règlent sur l’établissement, retire-les de la scène`);
        if ((sceneDuRepos.restZones ?? []).some((z) => z.qualiteDuRepos)) addScene(`Scène « ${sceneDuRepos.label} » → le lieu « ${p.label} » déclare l’hébergement « ${nom} » : la qualité du repos se règle sur l’établissement, retire-la des zones de repos`);
        if (sceneAubergeOffer(sceneDuRepos)) addScene(`Scène « ${sceneDuRepos.label} » → le lieu « ${p.label} » déclare l’hébergement « ${nom} » : l’auberge est celle de l’établissement, retire-la de la scène`);
      }
      const resolus = placeServices(p, sceneDuLieu, cat);
      if (colonneDeDisponibiliteDuMarchand(undefined, tailleEcrite(p), cat) === undefined)
        for (const svc of resolus)
          if (svc.merchantArchetype !== undefined) addWm(p.id, `Lieu « ${p.label} » → l’échoppe « ${svc.label} » ouvre un marchand, mais le lieu n’a pas de Taille : pose-lui une Taille`);
      const resolvedServiceIds = new Set<string>();
      for (const s of resolus) {
        if (resolvedServiceIds.has(s.id)) addWm(p.id, `Lieu « ${p.label} » → deux services du lieu portent l’identifiant « ${s.id} »`);
        resolvedServiceIds.add(s.id);
      }
      for (const poi of p.poi ?? []) {
        const nom = nomDuPoi(poi, resolus);
        if (poi.sceneId != null && !sceneIds.has(poi.sceneId.id)) addWm(poi.id, `POI « ${nom} » → scène inexistante « ${poi.sceneId.id} »`);
        if (poi.service != null && !resolvedServiceIds.has(poi.service.id)) addWm(poi.id, `POI « ${nom} » → service absent du lieu « ${poi.service.id} »`);
      }
    }
    for (const r of worldMap.routes) {
      for (const billet of Object.values(r.billets ?? {})) {
        const presetId = billet?.marchandage?.presetId;
        const vendeur = presetId === undefined ? undefined : resolvePresetCreature(presetId, presetDe, cat);
        const refus = presetId !== undefined && vendeur ? refusDuFigurant(`Route « ${r.id} » → vendeur du billet`, { presetCreature: vendeur.creature, presetId }, cat) : null;
        if (refus) addWm(r.id, refus);
      }
      const amb = r.ambush;
      const dangers = dangersDeLaRoute(worldMap, r, cat);
      if (amb) {
        const target = project.find((s) => s.id === amb.scene.id);
        const rencontre = target?.encounters.find((e) => e.id === amb.encounter);
        if (!target) addWm(r.id, `Route « ${r.id} » → scène d'embuscade inexistante « ${amb.scene.id} »`);
        else if (!rencontre)
          addWm(r.id, `Route « ${r.id} » → rencontre d'embuscade inexistante « ${amb.encounter} » dans « ${amb.scene.id} »`);
        else if (procedureDeLaVoie(r.voie?.id, cat) === 'mer' && placeDeLAdversaire(target, rencontre))
          addWm(r.id, `Route « ${r.id} » → la rencontre d'embuscade « ${amb.encounter} » attend un adversaire, que la mer ne tire pas : nomme ses participants`);
        else if (dangers && !dangers.candidats.length && placeDeLAdversaire(target, rencontre))
          addWm(r.id, `Route « ${r.id} » → aucun agresseur de ses milieux ne tient sous la valeur des rencontres de sa région (${dangers.valeur}) : l'embuscade « ${amb.encounter} » serait vide`);
      } else if (dangers && estVoieTerrestre(r.voie?.id, cat) && peutTomberDansUneEmbuscade(worldMap, r, cat))
        addWm(r.id, `Route « ${r.id} » → sa région dit la valeur de ses rencontres et ses tables peuvent tendre une embuscade, mais la route n'en déclare aucune : pose-lui sa scène d'embuscade`);
    }
    // DÉPART DU GROUPE d'une scène-DESTINATION. Le runtime replie toujours (`noyau/entreeEnScene.ts` : `lancerLaScene`
    // prend `findFreeTile` à défaut de `heroStart` ; `quitterLaScene` prend `pos`, puis le point d'arrivée
    // NOMMÉ, puis `heroStart`, puis `findFreeTile`) — d'où un `warn`, jamais une erreur. Ne sont
    // concernées que les scènes où l'on débarque SANS point d'arrivée nommé : un lieu qui déclare son
    // `entry` (`MapPlace.entry`) désigne déjà sa case, un POI de plan n'en porte aucun.
    const portesSansEntree = new Map<string, string>();
    for (const p of worldMap.places) {
      if (!p.entry) portesSansEntree.set(p.scene.id, `le lieu « ${p.label} »`);
      for (const poi of p.poi ?? [])
        if (poi.sceneId) portesSansEntree.set(poi.sceneId.id, `le point d'intérêt « ${poi.label} » du lieu « ${p.label} »`);
    }
    for (const [sceneId, porte] of portesSansEntree) {
      const cible = project.find((s) => s.id === sceneId);
      if (!cible || startOf(cible)) continue;
      out.push({
        level: 'warn', sceneId, scope: 'scene', refId: sceneId,
        message: `Aucun départ du groupe (heroStart) dans « ${cible.label} », où mène ${porte} sans point d'arrivée nommé — le jeu posera le groupe sur la première case libre venue. Pose un départ, ou nomme un point d'arrivée sur la porte.`,
      });
    }
  }
  // Le SCHÉMA du narratif (`narratifSchema`) : un narratif VIVANT de l'éditeur ne repasse pas par le parse, l'auteur
  // l'apprend ici, comme pour la carte.
  if (narratif) {
    for (const faute of fautesDeSchema(narratifSchema, narratif, cat, { narratif, worldMap }) ?? []) {
      const f = fautifDe(faute.lieu, 'narratif');
      out.push({ level: 'error', sceneId: 'narratif', scope: f.scope, refId: f.element?.cle, message: messageDeFaute(f, faute.message) });
    }
  }
  for (const s of project) {
    const { w, h } = s.dimensions;
    const within = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
    const add = (
      level: Warning['level'],
      scope: Warning['scope'],
      refId: string | undefined,
      message: string,
      architectureRef?: ArchitectureWarningRef,
    ) => out.push({ level, sceneId: s.id, scope, refId, message, architectureRef });
    // Le monde où l'on marche et où l'on pose : la scène comme au jeu (`sceneEnJeu`).
    const vue = sceneEnJeu(s, cat);
    // Contexte de réfs PARTAGÉ pour cette scène : les `refs?` des handlers (noyau/effets/contratDesEffets) le lisent
    // pour valider leurs réfs cassées (scène, personnage) et valeurs invalides (souffle de zone).
    const refCtx: EffectRefCtx = {
      catalogue: cat,
      sceneIds,
      entityIds: new Set(idsDeLaPortee(sceneSchema, s, PERSONNAGES_DE_LA_SCENE)),
      npcSheet: (id) => sceneNpc(s, id, presetDe, sourceDeLaGraine, resolveTrapping, cat),
      within,
      walkable: (x, y, z) => groupePosable(vue, { x, y, z }, cat),
    };
    // Dialogues qu'un OUVREUR de la scène cite : la capacité « parler » d'une entité (`dialogueId`),
    // et tout effet dont le handler déclare `ouvreDialogue` (le runtime cherche dans la scène COURANTE).
    const dialoguesOuverts = new Set(s.entities.flatMap((e) => (e.dialogueId ? [e.dialogueId.id] : [])));
    // Cible d'individu : un personnage de CETTE scène (EDOC 11 l.648 ; #3045).
    const individuAbsent = (id: string) => !refCtx.entityIds.has(id);
    for (const e of s.entities) for (const id of individusNommes(e, cat).filter(individuAbsent))
      add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} → Cible psy « ${id} » : aucun personnage de la scène ne porte cet id.`);
    for (const id of individusNommes({ ...s, entities: [] }, cat).filter(individuAbsent))
      add('error', 'scene', undefined, `Cible psy « ${id} » : aucun personnage de la scène ne porte cet id.`);
    // La colonne de Disponibilité d'un marchand se résout (`colonneDeDisponibiliteDuMarchand`) au lieu où se tient la scène.
    const lieuDeLaSceneValidee = lieuDeLaScene(worldMap, s.id);
    for (const e of s.entities)
      if (e.merchant && colonneDeDisponibiliteDuMarchand(e.merchant.settlement, lieuDeLaSceneValidee && tailleEcrite(lieuDeLaSceneValidee), cat) === undefined)
        add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} → marchand hors de tout lieu de Taille connue : pose une Taille au lieu de la scène, ou choisis sa colonne de Disponibilité hors lieu.`);
    const checkEffect = (eff: Effect, refId: string, scope: Warning['scope']) => {
      const handler = EFFECT_HANDLERS[eff.type] as EffectHandler;
      if (handler.refs) for (const issue of handler.refs(eff, refCtx)) add(issue.level, scope, refId, issue.message);
      for (const message of new Set(refusDesFigurants(eff, cat))) add('error', scope, refId, message);
      const ouvert = handler.ouvreDialogue?.(eff);
      if (ouvert) dialoguesOuverts.add(ouvert);
    };
    // Le SCHÉMA de scène (`sceneSchema`) : il prouve au parse toutes les références de catalogue, la
    // forme de la scène et l'unicité des clés de ses listes ; une scène VIVANTE de l'éditeur ne repasse
    // pas par le parse, l'auteur l'apprend donc ici, rattaché à son fautif (#877, #1897).
    for (const faute of fautesDeSchema(sceneSchema, s, cat, { narratif, worldMap }) ?? []) {
      const f = fautifDe(faute.lieu, 'scene');
      add('error', f.scope, f.element?.cle, messageDeFaute(f, faute.message), f.architectureRef);
    }

    for (const [slot, v] of Object.entries(s.music ?? {}))
      if (typeof v === 'string' && !allMusicDefs().some((d) => d.id === v)) add('warn', 'scene', undefined, `Musique (${slot === 'ambient' ? 'ambiance' : 'combat'}) inconnue au registre « ${v} »`);

    // Couches (`Scene.layers`) : ids d'étage valides pour rattacher les entités posées en hauteur.
    const layerZs = new Set(s.layers.map((l) => l.z));
    // Une entité se pose aussi sur les ponts d'un navire, couches de la vue.
    const couchesDesEntites = new Set(vue.layers.map((l) => l.z));
    const realFloor = realFloorAt(s, cat); // plancher RÉEL par étage — la vérité partagée avec la dérivation
    for (const e of s.entities) {
      if (!within(e.pos.x, e.pos.y)) add('warn', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} hors carte (${e.pos.x},${e.pos.y})`);
      else if (aUnRoleEnJeu(s, e, cat)) {
        // Une case hors de la grille se dit « hors de la carte » (empreinte des membres de rencontre, plus bas).
        const horsZone = entiteFootTiles(e, sceneMetresPerTile(s), cat).filter((t) => within(t.x, t.y) && !dansLaZoneJouable(s, t.x, t.y));
        if (horsZone.length)
          add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} hors de la zone jouable — ${horsZone.map((t) => `(${t.x},${t.y})`).join(' ')} : il a un rôle en jeu (rencontre, dialogue, marchand, usage ou départ du groupe) — ramène-le dans la zone au glissé, ou agrandis la zone.`);
      }
      if (e.z && !couchesDesEntites.has(e.z) && solDEtage(vue, e, cat) === undefined) add('warn', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} sur étage ${e.z} inexistant`);
      const appui = fauteDAppui(vue, e, cat);
      if (appui) add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} ${DIT_DE_L_APPUI[appui.faute](appui.support)} — repose-le au glissé`);
      const npc = e.combat?.spells?.length ? sceneNpc(s, e.id, presetDe, sourceDeLaGraine, resolveTrapping, cat) : undefined;
      const refusDesSorts = npc && refusDesSortsChoisis(npc, e.combat?.spells ?? [], cat, e.combat?.gabarits);
      if (refusDesSorts) add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} → ${humanizeRefus(refusDesSorts, cat)}`);
      // LDB 09 l.265 ; un veilleur sans fiche a déjà la faute de tout personnage sans fiche (#1882)
      const veilleur = e.kind === 'personnage' && e.veilleLesMalades ? sceneNpc(s, e.id, presetDe, sourceDeLaGraine, resolveTrapping, cat) : undefined;
      if (veilleur && !possesses(veilleur, { id: HEAL_SKILL }, cat)) add('error', 'entity', e.id, `${nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id} veille les malades sans la Compétence Guérison sur sa fiche.`);
    }
    // Point d'entrée hors de la convention de pose du noyau (`borneALaCarte`) : une scène chargée, importée
    // ou écrite à la main n'est pas passée par `editEntry`.
    for (const [id, pos] of Object.entries(s.entryPoints ?? {})) {
      const borne = borneALaCarte(s, pos, false);
      if (borne.x !== pos.x || borne.y !== pos.y) add('warn', 'scene', id, `Point d'entrée « ${id} » hors carte ou hors d'une case entière (${pos.x},${pos.y}) — le groupe y arriverait hors de la grille. Repose-le sur une case de la carte.`);
      else if (!dansLaZoneJouable(s, pos.x, pos.y)) out.push({ level: 'error', sceneId: s.id, scope: 'scene', refId: id, fautif: { entree: id }, message: `Point d'entrée « ${id} » hors de la zone jouable (${pos.x},${pos.y}) — le groupe y arriverait là où rien ne se joue. Repose-le dans la zone.` });
    }
    (s.stations ?? []).forEach((st, rang) => {
      if (!dansLaZoneJouable(s, st.pos.x, st.pos.y)) out.push({ level: 'error', sceneId: s.id, scope: 'scene', refId: st.sceneId, fautif: { station: rang }, message: `Ancre de bataille « ${st.sceneId} » hors de la zone jouable (${st.pos.x},${st.pos.y}) — repose-la dans la zone.` });
    });
    // ASSISE AUTHORÉE (`Scene.seatAssignments`) : les règles vivent dans `noyau/monde/seating`, source
    // unique partagée avec le compilateur d'authoring (`mapSpec.buildScene`, fail-fast).
    for (const defect of seatAssignmentDefects(s, cat)) add('error', 'entity', defect.at, defect.message);
    // Les familles qui MARCHENT (départ, connectivité, empreinte au sol) n'ont de sujet qu'à l'échelle du
    // PAS : à l'échelle MER (`isMerScene`, source unique — case ≥ 4 m, navire-unité), la grille est de l'eau
    // de bout en bout et tout le monde y flotte à bord. Mesuré sur les paquets livrés : les 3 scènes
    // d'abordage (10 m/case, 336 cases d'`eau`) rendaient 31 avertissements « non marchable », tous faux.
    const echelleDuPas = !isMerScene(s);
    // CONNECTIVITÉ À PIED depuis le départ du groupe (`noyau/mapQC`, harnais #778 : la même marche que
    // `walkNeighbors` au jeu). Une pièce nommée qu'aucun chemin ne rejoint est du contenu écrit pour rien.
    const start = startOf(s);
    const startEntity = s.entities.find((e) => e.kind === 'heroStart');
    // Hors de la zone jouable, l'erreur de pose ci-dessus (`aUnRoleEnJeu`) est le seul défaut du départ.
    if (start && startEntity && echelleDuPas && dansLaZoneJouable(s, start.x, start.y)) {
      if (!isWalkable(vue, start.x, start.y, start.z, undefined, cat)) {
        add('warn', 'entity', startEntity.id, `Départ du groupe en (${start.x},${start.y}) à l'étage ${start.z ?? 0} : la case n'est pas marchable — pose-le sur un sol praticable, sinon le groupe apparaît dans le décor.`);
      } else {
        // Zones évaluées SEULEMENT depuis un départ praticable : depuis une case murée, la marche ne
        // rejoint rien et TOUTES les pièces se signaleraient — un seul défaut, pas N faux.
        // La marche se lit sur la vue ; seules les pièces écrites se jugent : celles des ponts d'un navire viennent de son
        // plan, qui les relie par ses échelles (`vehicles.json › amenagement`).
        const ecrites = new Set((s.effectZones ?? []).map((zone) => zone.id));
        for (const zone of unreachableDescriptiveZones(vue, start, cat).filter((zone) => ecrites.has(zone.id)))
          add('warn', 'scene', zone.id, `Pièce « ${zone.label ?? zone.id} » inatteignable à pied depuis le départ du groupe (${start.x},${start.y}, étage ${start.z ?? 0}) — perce une porte, ou relie-la par un escalier ou une rampe.`);
      }
    }
    const validRect = (rect: { x: number; y: number; w: number; h: number }) =>
      Number.isInteger(rect.x) && Number.isInteger(rect.y) && Number.isInteger(rect.w) && Number.isInteger(rect.h)
      && rect.w > 0 && rect.h > 0 && within(rect.x, rect.y) && within(rect.x + rect.w - 1, rect.y + rect.h - 1);
    const zoneInterior = (id: string) => s.effectZones?.find((zone) => zone.id === id && isRoomZone(zone));
    /** `revealBelow` : une TOITURE révèle par cutaway les pièces qu'elle COUVRE, potentiellement à
     *  un étage inférieur au sien (`architectureVisibility.ts` ne compare aucun z — seule
     *  l'appartenance de la zone à l'ensemble `roomZoneIds` compte) — jamais au-dessus (une toiture
     *  ne découvre pas ce qu'il y a au-dessus d'elle). Un ÉTAGE (`ArchitectureStorey.roomZoneIds`)
     *  n'a AUCUN consommateur de rendu (seul `mapSpec.ts` le recopie) : sa règle reste STRICTE
     *  (`revealBelow` par défaut `false`, comme les façades) — une zone d'un autre étage doit
     *  échouer, l'authoring dérive `storey.roomZoneIds` des SEULES zones de son propre étage
     *  (`floorplan.ts`). */
    const checkZoneRefs = (
      ids: string[],
      z: number,
      refId: string,
      architectureRef?: ArchitectureWarningRef,
      revealBelow = false,
    ) => {
      for (const id of ids) {
        const zone = zoneInterior(id);
        if (!zone) { add('error', 'architecture', refId, `Architecture « ${refId} » → zone intérieure « ${id} » inexistante`, architectureRef); continue; }
        const zoneZ = zone.z ?? 0;
        if (revealBelow ? zoneZ <= z : zoneZ === z) continue;
        const message = revealBelow
          ? `Architecture « ${refId} » → zone intérieure « ${id} » à l’étage ${zoneZ}, au-dessus de la section (étage ${z})`
          : `Architecture « ${refId} » → zone intérieure « ${id} » inexistante à l’étage ${z}`;
        add('error', 'architecture', refId, message, architectureRef);
      }
    };
    const checkEdge = (
      edge: { x: number; y: number; side: string; z?: number },
      z: number,
      refId: string,
      architectureRef: ArchitectureWarningRef,
    ) => {
      if (edge.side !== 'N' && edge.side !== 'E') add('error', 'architecture', refId, `Architecture « ${refId} » : arête non canonique « ${edge.side} »`, architectureRef);
      if (!Number.isInteger(edge.x) || !Number.isInteger(edge.y) || !within(edge.x, edge.y)) add('error', 'architecture', refId, `Architecture « ${refId} » : arête hors carte`, architectureRef);
      if (edge.z !== undefined && edge.z !== z) add('error', 'architecture', refId, `Architecture « ${refId} » : arête sur étage ${edge.z} différent de la section ${z}`, architectureRef);
    };
    const nonCouvrantes = roofNonCoveringIds(cat);
    for (const body of s.architecture ?? []) {
      // Intention de toiture (`RoofDefaults`) : un appentis sans côté d'égout ne se devine pas — la
      // dérivation ne pose alors AUCUN `eaveSide` et chaque masse produite est invalide. Nommé sur le
      // CORPS, là où le réglage se fait.
      if (body.roofDefaults?.profilDuToit === 'shed' && !body.roofDefaults.eaveSide)
        add('error', 'architecture', body.id, `Corps « ${body.label ?? body.id} » : toiture en appentis sans côté d’égout — déclare le versant bas (N/E/S/O) ou la cour`, { type: 'architectureBody', id: body.id });
      if (body.roofDefaults?.profilDuToit === 'shed' && body.roofDefaults.eaveSide === 'cour'
        && effectiveArchitecture(s, cat).find((b) => b.id === body.id)!.masses.some((mass) => mass.derived && appentisDeCourSansCour(mass)))
        add('error', 'architecture', body.id, `Corps « ${body.label ?? body.id} » : toiture en appentis de cour sans cour — son emprise n’enclôt aucun vide`, { type: 'architectureBody', id: body.id });
      for (const storey of body.storeys) {
        const storeyRef: ArchitectureWarningRef = { type: 'architectureStorey', bodyId: body.id, id: storey.id };
        if (storey.z !== 0 && !layerZs.has(storey.z)) add('error', 'architecture', storey.id, `Étage ${storey.z} inexistant`, storeyRef);
        for (const part of storey.parts) {
          const partRef: ArchitectureWarningRef = { type: 'architecturePart', bodyId: body.id, storeyId: storey.id, id: part.id };
          if (!validRect(part.foot)) add('error', 'architecture', part.id, `Partie « ${part.id} » hors carte ou d’emprise invalide`, partRef);
        }
        checkZoneRefs(storey.roomZoneIds, storey.z, storey.id, storeyRef);
      }
      for (const facade of body.facades) {
        const facadeRef: ArchitectureWarningRef = { type: 'facadeSection', bodyId: body.id, id: facade.id };
        if (facade.z !== 0 && !layerZs.has(facade.z)) add('error', 'architecture', facade.id, `Étage ${facade.z} inexistant`, facadeRef);
        for (const edge of facade.edges) checkEdge(edge, facade.z, facade.id, facadeRef);
        checkZoneRefs(facade.roomZoneIds ?? [], facade.z, facade.id, facadeRef);
        for (const feature of facade.features ?? []) {
          checkEdge(feature.edge, facade.z, feature.id, facadeRef);
          if (feature.offset !== undefined && (feature.offset < 0 || feature.offset > 1))
            add('error', 'architecture', feature.id, `Feature « ${feature.id} » : offset hors 0-1`, facadeRef);
          if (feature.width !== undefined && feature.width <= 0)
            add('error', 'architecture', feature.id, `Feature « ${feature.id} » : largeur invalide`, facadeRef);
        }
      }
      for (const mass of body.masses) {
        const massRef: ArchitectureWarningRef = { type: 'roofSection', bodyId: body.id, id: mass.id };
        if (mass.z !== 0 && !layerZs.has(mass.z)) add('error', 'architecture', mass.id, `Étage ${mass.z} inexistant`, massRef);
        if (mass.footprint.length === 0)
          add('error', 'architecture', mass.id, `Masse « ${mass.id} » sans partie`, massRef);
        for (const part of mass.footprint)
          if (!validRect(part)) add('error', 'architecture', mass.id, `Masse « ${mass.id} » hors carte ou d’emprise invalide`, massRef);
        if (mass.profilDuToit === 'shed' && !mass.eaveSide) add('error', 'architecture', mass.id, `Masse « ${mass.id} » : profil appentis sans côté d’égout`, massRef);
        if (appentisDeCourSansCour(mass))
          add('error', 'architecture', mass.id, `Masse « ${mass.id} » : appentis de cour sans cour — son emprise n’enclôt aucun vide`, massRef);
        if (nonCouvrantes.has(mass.material.id))
          add('error', 'architecture', mass.id, `Masse « ${mass.id} » : « ${mass.material.id} » n’est pas une couverture de toit`, massRef);
        if (!Number.isInteger(mass.niveaux) || mass.niveaux < 1) add('error', 'architecture', mass.id, `Masse « ${mass.id} » : niveaux invalides`, massRef);
        if (mass.pitchDeg < PENTE_TOIT_DEG.min || mass.pitchDeg > PENTE_TOIT_DEG.max)
          add('error', 'architecture', mass.id, `Masse « ${mass.id} » : pente hors plage`, massRef);
        // INVARIANT d'ALTITUDE — les deux encodages de la même hauteur (l'INDEX d'étage `z` et la COTE
        // métrique que `layer.height` porte, lue par `heightAt`) ne peuvent pas diverger sans le dire.
        // L'égout dérivé (`noyau/monde/volume/toits.resolveMass`) et les murs qui le portent
        // (`buildWalls`) lisent tous deux la COTE : le relief est donc libre — une masse sur une butte,
        // une terrasse, un quai surélevé est une carte légitime. Ce qui reste falsifiable est
        // l'EMPILEMENT : le plancher de l'étage `z` doit dominer celui de l'étage `z-1` d'au moins la
        // hauteur qu'un étage REPRÉSENTE (`METRES_PER_LEVEL`, `noyau/monde/relief`), sinon ce qui remplit
        // l'étage du dessous traverse le plancher du dessus — et le toit posé dessus descend dedans.
        // Cas nommé par la garde : une couche d'étage laissée SANS cote (`layer.height` absent) — ses
        // planchers, ses murs et sa toiture retombent tous au rez sans un mot.
        // L'invariant ne porte QUE là où l'étage a un PLANCHER RÉEL (`realFloorAt`, la même vérité que la
        // dérivation et `validateBuildingMasses`) : une masse couvre aussi les colonnes OUVERTES qu'elle
        // adopte — trémie de volée, puits de rampe — où il n'y a rien à empiler, et où la case du dessous
        // rejoint précisément la cote du dessus : c'est par là qu'on MONTE.
        if (mass.z > 0 && layerZs.has(mass.z - 1)) {
          const plancherHaut = realFloor(mass.z);
          const tropBas = mass.footprint.flatMap((rect) => {
            const out: { x: number; y: number; h: number; sous: number }[] = [];
            for (let y = rect.y; y < rect.y + rect.h; y++)
              for (let x = rect.x; x < rect.x + rect.w; x++) {
                if (!plancherHaut.has(`${x},${y}`)) continue;
                const h = heightAt(s, x, y, mass.z);
                const sous = heightAt(s, x, y, mass.z - 1);
                if (h - sous < METRES_PER_LEVEL - 1e-6) out.push({ x, y, h, sous });
              }
            return out;
          });
          if (tropBas.length) {
            const { x, y, h, sous } = tropBas[0];
            add('error', 'architecture', mass.id, `Masse « ${mass.id} » : plancher (${x},${y}) à ${h} m alors que l’étage ${mass.z - 1} y est coté ${sous} m — un étage se pose sur le dessus de celui du dessous (${METRES_PER_LEVEL} m) ; côte la couche ${mass.z} ou change l’étage de la masse`, massRef);
          }
        }
      }
    }
    /** Bornes des fenêtres horaires d'une Condition — chaque site de l'énumérateur unique (`sitesDeLaScene`,
     *  `sites-de-paquet.ts` : `when`, `gate`, `difficultyBy`, `crossTest`). */
    const checkCondTimes = (cond: Condition, refId: string, scope: Warning['scope']) =>
      walkConditionLeaves(cond, (feuille) => {
        if (feuille.kind !== 'time') return;
        const tc = feuille.window;
        for (const [k, v] of [['afterHour', tc.afterHour], ['beforeHour', tc.beforeHour]] as const)
          if (v != null && (v < 0 || v > 23)) add('error', scope, refId, `Fenêtre horaire « ${refId} » : ${k} ${v} hors 0-23`);
        for (const [k, v] of [['afterMinute', tc.afterMinute], ['beforeMinute', tc.beforeMinute]] as const)
          if (v != null && (v < 0 || v > 59)) add('error', scope, refId, `Fenêtre horaire « ${refId} » : ${k} ${v} hors 0-59`);
      });
    /** Parcours RÉCURSIF d'un Flow (branches `si`/`test`, et le `flow` imbriqué d'un `delayedEffect`) :
     *  effets référencés + ENJEU des jets (les Conditions passent par `sitesDeLaScene`).
     *
     *  FLOWS PORTÉS par une feuille : trouvés PAR LA FORME (`carriedFlows`, `engine/flowCore`) — l'échéance
     *  d'un `delayedEffect`, la récompense d'une `petitePriere`, et tout champ `Flow` d'un effet à écrire.
     *  Une liste nominative serait périmée au prochain effet porteur, et ce qui échappe à ce parcours
     *  échappe à TOUTE validation d'arbre (réfs cassées et jets muets compris).
     *
     *  ENJEU (#1117, arbitrage user 2026-08-12 / #1262) : un nœud `test` LANCE un jet, et son enjeu
     *  s'AUTHORE dans le document (`FlowTest.stake`, champ de l'éditeur de Flow) — la validation le
     *  refuse muet. C'est la porte que le catalogue app-owned ne peut pas servir : ce qu'un jet de scène
     *  met en jeu appartient à la scène. Le critère est partagé avec la résolution de l'enjeu :
     *  un enjeu authoré BLANC est un enjeu absent — sans ce partage, l'authoring déclarerait bon un
     *  document que `resolveStake` refuse d'afficher. */
    const checkFlow = (flow: Flow, refId: string, scope: Warning['scope']) => {
      walkFlow(flow, (node) => {
        if (node.kind === 'effet') {
          checkEffect(node.effet, refId, scope);
          for (const { flow: porte } of carriedFlows(node.effet)) checkFlow(porte, refId, scope);
        } else if (node.kind === 'test' && !enjeuParleSousCatalogue(node.test.stake, cat)) {
          add('error', scope, refId, `Jet « ${node.test.label ?? node.test.skill ?? node.test.characteristic ?? 'Test'} » sans enjeu : dites ce que ce jet met en jeu (champ Enjeu du bloc Test)`);
        }
        if (node.kind === 'test' && node.test.interlocuteur && scope !== 'dialogue') add('error', scope, refId, `Test de l’interlocuteur hors d’une réponse de dialogue (« ${refId} ») : personne ne le jette`);
      });
    };

    for (const t of s.triggers) {
      if (!within(t.rect.x, t.rect.y) || !within(t.rect.x + t.rect.w - 1, t.rect.y + t.rect.h - 1)) add('warn', 'trigger', t.id, `Zone « ${t.id} » déborde de la carte`);
    }
    // Chaque RACINE de Flow authoré (`racinesDeFlow`) passe le même parcours : réfs d'effets, fenêtres
    // horaires, enjeu des jets.
    for (const r of racinesDeFlow(s)) checkFlow(r.flow as Flow, r.porteur.id, r.porteur.genre);
    for (const site of sitesDeLaScene(s).conditions)
      checkCondTimes(site.condition as Condition, site.porteur.id, PORTEE_DU_LIEU[site.porteur.liste]?.([site.porteur.id]).scope ?? 'scene');
    for (const d of s.dialogues)
      for (const n of d.nodes)
        for (const c of n.choix) {
          const terme = termeRecopie(c, vocabulaire);
          if (terme) add('warn', 'dialogue', d.id, avisLibelleRecopie(d.id, c.label, terme));
        }
    const entById = new Map(s.entities.map((e) => [e.id, e] as const));
    const corpsABord = s.entities.map((e) => ({ id: e.id, crewIds: e.crewIds, station: e.station?.id, creatureId: e.vehicule?.id, upgrades: e.upgrades }));
    for (const e of s.encounters) {
      // onVictory est APPLIQUÉ À PLAT à la victoire (finishVictory → flattenFlow), pour préserver la
      // déférence transition/dialogue → « Continuer ». flattenFlow lève sur un nœud interactif → on
      // l'interdit ici (les `si` conditionnels restent permis, eux, car flattenFlow les évalue).
      if (e.onVictory && flowHasTest(e.onVictory)) add('error', 'encounter', e.id, `Rencontre « ${e.id} » : onVictory ne peut pas contenir de jet interactif (Test/Choix) — il est appliqué à plat à la victoire`);
      for (const m of e.members ?? []) {
        const membre = entById.get(m.entityId.id);
        if (!membre) add('error', 'encounter', e.id, `Rencontre « ${e.id} » → membre inexistant « ${m.entityId.id} »`);
        if (!membre) continue;
        // EMPREINTE du combattant (`noyau/monde/footprint`, la même géométrie qu'au spawn) : une Grande 2×2 posée
        // au ras d'un mur déborde sur des cases qui ne l'accueillent pas — le placement se corrige à
        // l'authoring, pas au jeu. L'ancre seule ne suffit donc pas à juger la pose. Le sol se juge sans le corps du
        // membre (`aUnCorpsSolide`) : une entité ne barre pas ses propres cases, ni le véhicule sans ponts où elle tient
        // une station (`vehiculeDeBord`).
        const n = coteDeLEmpreinte(membre, cat);
        const z = membre.z ?? 0;
        const tuiles = footprintTiles(membre.pos, n);
        const nom = membre.label ?? idDuCorps(membre) ?? membre.id;
        const dehors = tuiles.filter((t) => !within(t.x, t.y));
        if (dehors.length)
          add('warn', 'entity', membre.id, `${nom} : empreinte ${n}×${n} débordant hors de la carte — ${dehors.map((t) => `(${t.x},${t.y})`).join(' ')}.`);
        const bord = vehiculeDeBord(corpsABord, { id: membre.id, station: membre.station?.id }, cat);
        const sansLui = { ...vue, entities: vue.entities.filter((x) => x.id !== membre.id && x.id !== bord?.id) };
        const barrees = echelleDuPas ? tuiles.filter((t) => within(t.x, t.y) && !solPraticable(sansLui, t.x, t.y, z, undefined, cat)) : [];
        if (barrees.length)
          add('warn', 'entity', membre.id, `${nom} : empreinte ${n}×${n} posée sur ${barrees.length} case(s) non marchable(s) (mur, eau ou décor) — ${barrees.map((t) => `(${t.x},${t.y})`).join(' ')} à l'étage ${z}.`);
      }
    }
    for (const d of s.dialogues)
      if (!dialoguesOuverts.has(d.id))
        add('warn', 'dialogue', d.id, avisDialogueJamaisOuvert(d.id));
    // Défauts de PLAN (`noyau/planDefects`, la MÊME détection que `npm run map:check`) : l'auteur les
    // corrige dans l'éditeur, pas en ligne de commande — chaque défaut porte sa famille et l'endroit.
    for (const d of scenePlanDefects(s, cat))
      out.push({
        level: PLAN_DEFECT_FAMILIES.find((f) => f.id === d.family)!.level,
        sceneId: s.id,
        scope: 'plan',
        refId: d.at.kind === 'zone' ? d.at.zoneId : undefined,
        plan: { family: d.family, at: d.at },
        message: d.message,
      });
  }
  return out;
}
