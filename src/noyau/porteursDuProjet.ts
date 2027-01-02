/** Les porteurs du projet : leur formulaire, leur accès et la lecture de leurs champs. */
import { type EntityKind, type SceneEntity } from './monde/scene';
import { empriseSchema } from '../data/schemas/grammaire/bati';
import { LISTES_DU_TERRAIN } from '../data/schemas/grammaire/terrain';
import { dialogueSchema, encounterDefSchema, sceneEffectZoneSchema, sceneEntitySchema, sceneSchema, triggerSchema } from '../data/schemas/defs-scenes/scene';
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { mapPlaceSchema, mapRouteSchema, worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { regionSchema } from '../data/schemas/grammaire/region';
import { poseDeDecorSchema, traceDeDecorSchema, zoneDeDecorSchema } from '../data/schemas/grammaire/decor';
import { NATURE_DES_MOTIFS } from '../data/schemas/motifs';
import { ambitionSchema, clotureSchema } from '../data/schemas/grammaire/campagne';
import { origineSchema } from '../data/schemas/defs-scenes/origine';
import {
  affaireSchema,
  CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE,
  documentNarratifSchema,
  ecartSchema,
  etatNarratifSchema,
  indiceSchema,
  narratifSchema,
  presetPnjSchema,
  type NarratifBlock,
} from '../data/schemas/defs-scenes/narratif';
import { type RegistreCreable } from '../data/schemas/defs-scenes/ecritures-du-narratif';
import { etatDeclare, valeursDeclarees } from '../data/schemas/defs-scenes/formes-d-etat';
import { collectionDe, entreesDeLaPortee, porteesOuvertes } from '../data/schemas/grammaire/collection-cle';
import { libelleDeLElement } from '../data/schemas/grammaire/cle-d-espace';
import { LIBELLE_AU_LABEL } from '../data/schemas/grammaire/sourcesDeSpecs';
import { lecteurDesPoints, ouverts, pasDeDonnee } from '../data/schemas/grammaire/descente';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { declarationDeFeuilleDId, estRefEmboitee } from '../data/schemas/grammaire/ref';
import { porteeDuJugementLocal } from '../data/schemas/grammaire/lectures-d-ids';
import { choixDeLaFeuilleDId } from '../data/schemas/catalogue/choix';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeEmbarquee as trappingEntree } from '../data/schemas/defs/objets/trappings';
import { formeAuPoint, recordDuNoeud, type ChoixDuContexte, type FieldDesc } from './codex/editFields';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { auChemin, estObjet } from '../lib/objet.mjs';
import { entreesDeStades, entreesNarratives, type CleDeReferenceNarrative } from './codex/libellesNarratifs';
import { REFERENCES_NARRATIVES } from '../data/schemas/defs-scenes/registres-narratifs';
import { SOUS_REFERENCES, type CleDeSousReference } from '../data/schemas/defs-scenes/refs-narratives';
import { type Region, nomDeLaRoute } from './worldMap';
import type { Warning } from './validateScene/avis';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { desDesEtapesSchema } from '../data/schemas/grammaire/valeurs/difficulte';
import { OBJETS_DU_PROJET } from '../data/schemas/grammaire/valeurs/objets';
import { choixSousUneAdresse } from './edition/adresseDeProse';
import { champsDuFormulaire, type CheminsOfferts, type FormeDuFormulaire, type Segment } from './edition/formulaire';
import { tableTotale } from '../lib/tableTotale';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  type AccesAuDocument,
  type AccesDuPorteur,
  ACTIONS_DU_DECOR,
  type CadreDuPorteur,
  champDeLEtablissement,
  champsDeLEtat,
  champsDesElements,
  champsSauf,
  choixDeLaScene,
  choixDeLEtat,
  choixDuDecor,
  choixDuDialogue,
  choixDuPreset,
  type DocumentDuProjet,
  DOCUMENTS,
  type DonneeDuPorteur,
  EMPRISES,
  type FormulaireDuPorteur,
  type ProjetDEdition,
  retraitsDeLEtat,
  type Sel,
  type SorteDeDocument,
  type SorteDePorteur,
  type TypeDeSelParId,
  champDuBati,
} from './sceneEditLecture';
import {
  CHAMPS_DE_LA_CALE_SECHE,
  CHAMPS_DE_LA_REGION,
  CHAMPS_DE_LA_ROUTE,
  CHAMPS_POSES_DE_LA_REGION,
  champsDeLAmbition,
  champsDeLaRencontre,
  champsDeLIndice,
  champsDesCouchages,
  champsDuLieu,
  champsDuTerrainNu,
  choixDeLAmbition,
  choixDeLaRegion,
  choixDeLaRoute,
  choixDeLIndice,
  choixDuLieu,
  exclusDeLaRegion,
} from './champsDuLieu';
import { champsDuPersonnage, choixDuPersonnage, exclusDeLEntite } from './champsDuPersonnage';
import { leTitre, leLibelle, nomDuMotifPose } from './edition/nomsDesPorteurs';

/** Ce que déclare le formulaire d'une entrée de chaque registre créable du narratif (`RegistreCreable`) : son schéma,
 *  ses champs, chacun hors de son identifiant, que le renommage propage (`renommeAuProjet`), et les choix de son
 *  contexte ; d'un indice, ses champs (`champsDeLIndice`) aux choix de son contexte (`choixDeLIndice`) ; d'un PNJ, les
 *  choix du sien (`choixDuPreset`) ; d'un état, ses champs (`champsDeLEtat`), ses retraits déclarés (`retraitsDeLEtat`)
 *  et les choix de son contexte (`choixDeLEtat`) ; d'un objet, ses champs hors aussi de son enveloppe de catalogue
 *  (`type`, que pose son corps neuf). */
const FORMULAIRES_DES_REGISTRES: { readonly [R in RegistreCreable]: Pick<FormulaireDuPorteur<DonneeDuPorteur[R]>, 'schema' | 'champs' | 'retraits' | 'choix' | 'nom'> } = {
  affaires: { schema: affaireSchema, nom: leTitre, champs: () => champsSauf(affaireSchema, ['id']) },
  indices: { schema: indiceSchema, nom: leTitre, champs: champsDeLIndice, choix: choixDeLIndice },
  presetsPnj: { schema: presetPnjSchema, nom: (preset, { catalogue }) => preset.profil?.label ?? entreeDe('creatures', preset.base?.id, catalogue)?.label, champs: () => champsSauf(presetPnjSchema, ['id']), choix: choixDuPreset },
  documents: { schema: documentNarratifSchema, nom: leTitre, champs: () => champsSauf(documentNarratifSchema, ['id']) },
  etats: { schema: etatNarratifSchema, nom: leLibelle, champs: champsDeLEtat, retraits: retraitsDeLEtat, choix: choixDeLEtat },
  ambitions: { schema: ambitionSchema, nom: leTitre, champs: champsDeLAmbition, choix: choixDeLAmbition },
  origines: { schema: origineSchema, champs: () => champsSauf(origineSchema, ['id']) },
  clotures: { schema: clotureSchema, nom: leTitre, champs: () => champsSauf(clotureSchema, ['id']) },
  objets: {
    schema: trappingEntree,
    nom: leLibelle,
    champs: () => champsSauf(trappingEntree, ['id', 'type', ...CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE]),
  },
};

/** Le formulaire d'une entrée de chaque registre créable du narratif (`FORMULAIRES_DES_REGISTRES`) : dans la collection
 *  du narratif sous la clé du registre, sélectionnée sous elle, désignée par la portée `narratif`, listé à la zone
 *  Logique. */
const formulairesDesRegistres = tableTotale<RegistreCreable, unknown>(Object.keys(FORMULAIRES_DES_REGISTRES) as RegistreCreable[],
  (registre) => ({ acces: { document: 'narratif', collection: registre }, sel: registre, portee: 'narratif', logique: true, ...FORMULAIRES_DES_REGISTRES[registre] })) as { readonly [R in RegistreCreable]: Omit<FormulaireDuPorteur<DonneeDuPorteur[R]>, 'acces'> & { acces: AccesAuDocument<'narratif', DonneeDuPorteur[R]> } };

/** Le formulaire d'une entité, par son type : d'un personnage, ses champs (`champsDuPersonnage`), aux choix de son
 *  contexte (`choixDuPersonnage`) ; d'un décor, son biais, son échelle, sa surélévation, ses verrous, l'établissement qu'il affiche et ses actions authorées (`ACTIONS_DU_DECOR`), aux choix de son contexte
 *  (`choixDuDecor`), son assise s'écrivant à ses places ; d'un départ de héros, aucun champ. */
const FORMULAIRE_DU_TYPE: { readonly [K in EntityKind]: Omit<FormulaireDuPorteur<SceneEntity>, 'acces' | 'sel' | 'schema' | 'exclus'> } = {
  personnage: { champs: champsDuPersonnage, choix: choixDuPersonnage },
  prop: { champs: (ent, cadre) => [['biaisDeg'], ['echelle'], ['sureleveM'], ['verrous'], ...champDeLEtablissement(ent, cadre), ...champDuBati(ent, cadre), ACTIONS_DU_DECOR], choix: choixDuDecor },
  heroStart: { champs: () => [] },
};

/** Les choix que le narratif `narratif` pose à ses récits de rangée, chaque rangée de table (`rangeesNommees`) sans autre
 *  récit, par son nom : la liste absente et le rang qui suit le dernier, un récit neuf à ce nom ; d'un récit, sa rangée ;
 *  `undefined` d'un autre chemin. MyEdO/game#7827 */
function choixDesRecits(narratif: NarratifBlock, chemin: readonly Segment[], { catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const recits = narratif.recits ?? [];
  const [cle, rang, champ, ...reste] = chemin;
  if (cle !== 'recits' || reste.length || (champ !== undefined && champ !== 'rangee')) return undefined;
  const neuf = champ === undefined;
  if (neuf && (rang === undefined ? narratif.recits !== undefined : rang !== recits.length)) return undefined;
  return rangeesNommees(catalogue)
    .filter(({ rangee }) => !recits.some((r, i) => r.rangee === rangee.id && (neuf || i !== rang)))
    .map(({ rangee }) => {
      const libelle = rangee.label ?? rangee.id;
      const recit = { rangee: rangee.id, prose: libelle };
      return { valeur: !neuf ? rangee.id : rang === undefined ? [recit] : recit, libelle, refus: null };
    });
}

/** Les formulaires tirés du schéma, par sorte de porteur (`FormulaireDuPorteur`). D'une zone d'effet, son Test de
 *  traversée, ses effets à la traversée et à chaque Round, son rendu tant qu'elle dure (#3834), et le sens, le Test et la
 *  réussite de sa barrière (`barriere`) ; d'un déclencheur, le
 *  camp qui le déclenche en combat, sa condition d'entrée et son flux ; d'une entité, celui de son type (`FORMULAIRE_DU_TYPE`) ; d'un dialogue, son nœud de
 *  départ, ses nœuds et les entrées qu'il couvre, aux choix de son contexte (`choixDuDialogue`) ; d'une rencontre, ses
 *  circonstances, sa fin et les entrées qu'elle couvre, et de ses membres leur seule monture (`CHAMPS_DE_LA_RENCONTRE`) ;
 *  de la scène, porteur singulier de son document, son message de départ, son état magique, l'origine de son plan relevé, ses quais, ses pontons et ses bâtiments habités, les champs de ses emprises bâties (`champsDesElements`), aux choix de son contexte
 *  (`choixDeLaScene`), et les champs de ses couchages d'auberge déclarés
 *  (`champsDesCouchages`), le couchage s'ajoutant et se retirant par son écrivain (`PatchDeScene.repos.couchage`) ; d'un lieu, ses champs (`champsDuLieu`), aux
 *  choix de son contexte (`choixDuLieu`) ; d'une route, les siens (`CHAMPS_DE_LA_ROUTE`), aux choix de son contexte
 *  (`choixDeLaRoute`) ; d'une pose, d'une zone et d'un tracé de chaque décor de la carte, le sien et celui du plan de chaque ville, porteurs que le plan désigne et que la zone Logique liste, leur motif et leur
 *  lieu, la densité d'une zone semée, le milieu d'une zone et la largeur d'un tracé ; d'une région, les siens (`CHAMPS_DE_LA_REGION`) et, à plan, le motif de son symbole et le terrain nu de son décor (`champsDuTerrainNu`), aux
 *  choix de son contexte (`choixDeLaRegion`), son contour retiré par son retrait déclaré ; de la carte, porteur singulier de son document, son libellé, ses réglages, son échelle, son lieu de départ et le terrain nu de son décor ; de ses
 *  réglages, porteur singulier de leur document, ses axes actifs ; d'une entrée de chaque registre créable du narratif,
 *  le sien (`formulairesDesRegistres`) ; d'un écart, son motif, son entrée se changeant par le renommage ; du narratif,
 *  porteur singulier de son document, son ouverture. Chacun déclare la portée des avertissements qui le
 *  désignent ; ceux de la carte, la portée `worldMap` ; ceux du narratif, la portée `narratif`. */
export const FORMULAIRES: { readonly [S in SorteDePorteur]: FormulaireDuPorteur<DonneeDuPorteur[S]> } = {
  zone: { acces: { document: 'scene', collection: 'effectZones' }, sel: 'effectZone', schema: sceneEffectZoneSchema, champs: (zone) => [['crossTest'], ['onCross'], ...(zone.onCross ? [['franchit']] : []), ['perRound'], ...(zone.perRound ? [['roundTest'], ['etat']] : []), ['rendu'], ['who'], ['auCombat'], ...(zone.barriere ? [['barriere', 'deuxSens'], ['barriere', 'test'], ['barriere', 'reussite'], ['barriere', 'echec']] : [])] },
  declencheur: { acces: { document: 'scene', collection: 'triggers' }, sel: 'trigger', schema: triggerSchema, portee: 'trigger', logique: true, champs: () => [['camp'], ['when'], ['flow']] },
  entite: {
    acces: { document: 'scene', collection: 'entities' },
    sel: 'entity',
    portee: 'entity',
    schema: sceneEntitySchema,
    champs: (ent, cadre) => FORMULAIRE_DU_TYPE[ent.kind].champs(ent, cadre),
    choix: (ent, chemin, cadre) => FORMULAIRE_DU_TYPE[ent.kind].choix?.(ent, chemin, cadre),
    exclus: exclusDeLEntite,
  },
  dialogue: { acces: { document: 'scene', collection: 'dialogues' }, sel: 'dialogue', schema: dialogueSchema, portee: 'dialogue', logique: true, champs: () => [['start'], ['reprises'], ['nodes'], ['couvre']], choix: choixDuDialogue },
  rencontre: { acces: { document: 'scene', collection: 'encounters' }, sel: 'encounter', schema: encounterDefSchema, portee: 'encounter', logique: true, champs: champsDeLaRencontre },
  scene: { acces: { document: 'scene' }, schema: sceneSchema, champs: (scene) => [['startMessage'], ['magie'], ['milieux'], ['provenanceDesMilieux'], ['origineDuReleve'], ['fleuve'], ['quais'], ['pontons'], ...LISTES_DU_TERRAIN.map((liste) => [liste]), ['batiments'], ...champsDesElements(EMPRISES, empriseSchema, scene.emprises ?? []), ...champsDesCouchages(['rest'], scene.rest?.couchages)], choix: choixDeLaScene },
  lieu: {
    acces: { document: 'carte', collection: 'places' }, sel: 'place', schema: mapPlaceSchema, portee: 'worldMap', logique: true, nom: leLibelle, champs: champsDuLieu, choix: choixDuLieu,
    exclus: (chemin, valeur) => (chemin.length === 1 && chemin[0] === 'amarrage' && (valeur === undefined || valeur === 'simple') ? CHAMPS_DE_LA_CALE_SECHE.map((champ) => [champ]) : []),
  },
  route: { acces: { document: 'carte', collection: 'routes' }, sel: 'route', schema: mapRouteSchema, portee: 'worldMap', logique: true, nom: (route, { projet }) => nomDeLaRoute(projet.worldMap, route), champs: () => CHAMPS_DE_LA_ROUTE, choix: choixDeLaRoute, retraits: (route) => (route.points ? [['points']] : []) },
  pose: { acces: { document: 'carte', collection: ['decor.poses', 'regions.plan.decor.poses'] }, sel: 'pose', schema: poseDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: () => [['motif'], ['lieu']] },
  etendue: { acces: { document: 'carte', collection: ['decor.zones', 'regions.plan.decor.zones'] }, sel: 'etendue', schema: zoneDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: (zone) => [['motif'], ...(NATURE_DES_MOTIFS[zone.motif] === 'seme' ? [['densite']] : []), ['milieu'], ['provenanceDuMilieu'], ['lieu']] },
  trace: { acces: { document: 'carte', collection: ['decor.traces', 'regions.plan.decor.traces'] }, sel: 'trace', schema: traceDeDecorSchema, portee: 'worldMap', logique: true, nom: nomDuMotifPose, champs: () => [['motif'], ['largeur'], ['lieu']] },
  region: {
    acces: { document: 'carte', collection: 'regions' }, sel: 'region', schema: regionSchema, portee: 'worldMap', logique: true, nom: leLibelle, choix: choixDeLaRegion,
    champs: (region) => [...CHAMPS_DE_LA_REGION, ...(region.plan ? [[...(['plan'] as const satisfies readonly (keyof Region)[]), 'motif']] : []), ...(region.plan?.decor ? champsDuTerrainNu('plan', 'decor') : [])],
    retraits: (region) => CHAMPS_POSES_DE_LA_REGION.filter((champ) => region[champ]).map((champ) => [champ]),
    exclus: exclusDeLaRegion,
  },
  carte: { acces: { document: 'carte' }, schema: worldMapSchema, portee: 'worldMap', champs: (carte) => [['label'], ['params'], ['echelle'], ['depart'], ['enceinteBatie'], ...(carte.decor ? champsDuTerrainNu('decor') : [])] },
  ...formulairesDesRegistres as { readonly [R in RegistreCreable]: FormulaireDuPorteur<DonneeDuPorteur[R]> },
  ecart: { acces: { document: 'narratif', collection: 'ecartes' }, sel: 'ecart', schema: ecartSchema, portee: 'narratif', logique: true, champs: () => [['motif']] },
  narratif: { acces: { document: 'narratif' }, schema: narratifSchema, portee: 'narratif', champs: () => [['ouverture'], ['recits']], choix: choixDesRecits },
};

/** Le porteur de formulaire que la sélection `sel` désigne, le document `document` ouvert où la scène d'identifiant
 *  `sceneId` est montrée (`FORMULAIRES`, `sel`) : sa sorte et son identifiant, celui de la sélection ; sans sélection,
 *  le porteur singulier de ce document (`AccesDuPorteur`), sous son identifiant (`DocumentDuProjet.id`) ; `undefined`
 *  sans lui. */
export function porteurDeLaSel(sel: Sel, document: SorteDeDocument, sceneId: string): { sorte: SorteDePorteur; id: string } | undefined {
  const sortes = Object.keys(FORMULAIRES) as SorteDePorteur[];
  if (sel) {
    const sorte = sortes.find((k) => FORMULAIRES[k].sel === sel.type);
    return sorte && { sorte, id: (sel as Extract<Sel, { type: TypeDeSelParId }>).id };
  }
  const singulier = sortes.find((k) => accesDe(k).document === document && accesDe(k).collection === undefined);
  return singulier && { sorte: singulier, id: DOCUMENTS[document].id(sceneId) };
}

/** La sélection qui désigne le porteur de sorte `sorte` d'identifiant `id` (`FORMULAIRES`, `sel`) : aucune, du porteur
 *  qui n'en déclare pas. */
export function selDuPorteur(sorte: SorteDePorteur, id: string): Sel {
  const type = FORMULAIRES[sorte].sel;
  return type ? { type, id } : null;
}

/** Le porteur de formulaire que désigne un avertissement de portée `scope` et d'élément `refId` (`Warning`), dans le
 *  projet `projet` où la scène `sceneId` est montrée : parmi les sortes qui déclarent cette portée (`FORMULAIRES`,
 *  `portee`), celle dont un porteur du projet porte cet identifiant ; sans élément, le porteur singulier de son
 *  document ; `undefined` sans lui. #3606 */
export function porteurDeLaPortee(scope: Warning['scope'], refId: string | undefined, projet: ProjetDEdition, sceneId: string): { sorte: SorteDePorteur; id: string } | undefined {
  const sortes = (Object.keys(FORMULAIRES) as SorteDePorteur[]).filter((k) => FORMULAIRES[k].portee === scope);
  const sorte = sortes.find((k) => (refId === undefined
    ? accesDe(k).collection === undefined && DOCUMENTS[accesDe(k).document].lire(projet, sceneId) !== undefined
    : accesDe(k).collection !== undefined && porteurDuProjet(accesDe(k), projet, sceneId, refId) !== undefined));
  return sorte && { sorte, id: refId ?? DOCUMENTS[accesDe(sorte).document].id(sceneId) };
}

/** Où vit le porteur de sorte `sorte` (`FORMULAIRES`). */
export const accesDe = <S extends SorteDePorteur>(sorte: S): AccesDuPorteur<DonneeDuPorteur[S]> => (FORMULAIRES[sorte] as FormulaireDuPorteur<DonneeDuPorteur[S]>).acces;

/** Ce que l'accès d'un porteur dit de son document `doc` : ses porteurs, chacun avec son chemin depuis le document,
 *  et l'identifiant d'un porteur, là où la scène `sceneId` est montrée. */
interface LectureDeLAcces {
  document: DocumentDuProjet<unknown>;
  porteurs: (doc: unknown) => readonly { donnee: unknown; chemin: Segment[] }[];
  id: (porteur: unknown, sceneId: string) => string | undefined;
}

/** Les lectures déjà faites, par accès. */
const LECTURES = new WeakMap<object, LectureDeLAcces>();

/** L'objet ou la liste `doc` dont la valeur au chemin `chemin` devient `valeur`, chaque objet et chaque liste traversés
 *  copiés ; au chemin vide, `valeur`. */
const avecAuChemin = (doc: unknown, [pas, ...reste]: readonly Segment[], valeur: unknown): unknown =>
  pas === undefined ? valeur
    : Array.isArray(doc) ? doc.map((e, rang) => (rang === pas ? avecAuChemin(e, reste, valeur) : e))
      : { ...(doc as object), [pas]: avecAuChemin((doc as Record<string, unknown>)[pas], reste, valeur) };

/** Les valeurs de `doc` au chemin de clés `cles`, chacune avec son chemin depuis `doc` : chaque liste rencontrée,
 *  traversée ou au bout, rend chacun de ses éléments à son rang ; une clé absente n'en rend aucune. */
const auxCles = (doc: unknown, cles: readonly string[]): { donnee: unknown; chemin: Segment[] }[] =>
  cles.reduce<{ donnee: unknown; chemin: Segment[] }[]>((points, cle) => points.flatMap(({ donnee, chemin }) => {
    const valeur = auChemin(donnee, [cle]);
    if (valeur === undefined) return [];
    return Array.isArray(valeur) ? valeur.map((e, rang) => ({ donnee: e, chemin: [...chemin, cle, rang] })) : [{ donnee: valeur, chemin: [...chemin, cle] }];
  }), [{ donnee: doc, chemin: [] }]);

/** La lecture de l'accès `acces`, seule à le lire : dans chacune de ses collections, à son chemin pointé (`auxCles`),
 *  absente lue vide, chaque porteur à son chemin, identifié par la clé que le schéma de son document déclare à ses
 *  collections (`listeCle`, `collectionDe`), une liste traversée lue en son élément ; sans collection, le document
 *  seul, identifié par lui (`DocumentDuProjet.id`). #3606 MyEdO/game#4277 */
function lectureDe(acces: AccesDuPorteur<unknown>): LectureDeLAcces {
  const deja = LECTURES.get(acces);
  if (deja) return deja;
  const document = DOCUMENTS[acces.document] as unknown as DocumentDuProjet<unknown>;
  const chemins = acces.collection === undefined ? undefined : [acces.collection].flat().map((c) => (c as string).split('.'));
  const noeudsDe = (cles: readonly string[]) => cles.reduce<readonly unknown[]>((noeuds, cle, k) => {
    const pas = ouverts(pasDeDonnee(noeuds, cle));
    const rangs = k < cles.length - 1 ? pasDeDonnee(pas, 0) : [];
    return rangs.length ? ouverts(rangs) : pas;
  }, [document.schema]);
  const marque = chemins?.flatMap(noeudsDe).map(collectionDe).find((m) => m !== undefined);
  const lecture: LectureDeLAcces = chemins === undefined
    ? { document, porteurs: (doc) => [{ donnee: doc, chemin: [] }], id: (_doc, sceneId) => document.id(sceneId) }
    : {
      document,
      porteurs: (doc) => chemins.flatMap((cles) => auxCles(doc, cles)),
      id: (porteur) => (marque?.forme === 'liste' ? marque.de(porteur) : undefined),
    };
  LECTURES.set(acces, lecture);
  return lecture;
}

/** Les porteurs d'accès `acces` du projet `projet` où la scène `sceneId` est montrée (`lectureDe`) ; aucun si leur
 *  document est absent du projet. */
export function porteursDuProjet<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string): readonly D[] {
  const { document, porteurs } = lectureDe(acces as unknown as AccesDuPorteur<unknown>);
  const doc = document.lire(projet, sceneId);
  return (doc === undefined ? [] : porteurs(doc).map((p) => p.donnee)) as readonly D[];
}

/** L'identifiant du porteur `porteur` d'accès `acces`, là où la scène `sceneId` est montrée (`lectureDe`). */
export const idDuPorteur = <D>(acces: AccesDuPorteur<D>, porteur: D, sceneId: string): string =>
  lectureDe(acces as unknown as AccesDuPorteur<unknown>).id(porteur, sceneId)!;

/** Le porteur d'accès `acces` et d'identifiant `id` du projet `projet` où la scène `sceneId` est montrée, et son chemin
 *  depuis son document (`lectureDe`) ; `undefined` sans lui. */
export function porteurDuProjet<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string, id: string): { donnee: D; chemin: Segment[] } | undefined {
  const lecture = lectureDe(acces as unknown as AccesDuPorteur<unknown>);
  const doc = lecture.document.lire(projet, sceneId);
  return (doc === undefined ? undefined : lecture.porteurs(doc).find((p) => lecture.id(p.donnee, sceneId) === id)) as { donnee: D; chemin: Segment[] } | undefined;
}

/** Le projet `projet`, où la scène `sceneId` est montrée, dont le porteur d'accès `acces` qui porte l'identifiant de
 *  `avant` devient `apres`, à son chemin dans son document (`porteurDuProjet`, `DOCUMENTS`, `ecrire`). */
export function projetAvecLePorteur<D>(acces: AccesDuPorteur<D>, projet: ProjetDEdition, sceneId: string, avant: D, apres: D): ProjetDEdition {
  const { document, id } = lectureDe(acces as unknown as AccesDuPorteur<unknown>);
  const { chemin } = porteurDuProjet(acces, projet, sceneId, id(avant, sceneId)!)!;
  return document.ecrire(projet, sceneId, avecAuChemin(document.lire(projet, sceneId), chemin, apres));
}

/** Le formulaire tiré du schéma du porteur de sorte `sorte` (`FORMULAIRES`) : le nœud où s'écrit sa donnée `donnee`, à
 *  travers les unions de son schéma (`formeAuPoint`), les champs que sa donnée offre dans le cadre `cadre`, et ses
 *  retraits déclarés, aucun s'il n'en déclare pas. */
export function formeDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): FormeDuFormulaire {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return { noeud: formeAuPoint(formulaire.schema, donnee, cadre.catalogue)?.noeud, champs: formulaire.champs(donnee, cadre), retraits: retraitsDuPorteur(sorte, donnee) };
}

/** Le nom du porteur de sorte `sorte` et de donnée `donnee` (`FormulaireDuPorteur.nom`), `undefined` quand rien d'autre
 *  que son identifiant ne le nomme. #5671 */
export function nomDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): string | undefined {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return formulaire.nom?.(donnee, cadre) || undefined;
}

/** Les retraits déclarés du porteur de sorte `sorte`, de donnée `donnee` (`FormulaireDuPorteur.retraits`) ; aucun s'il
 *  n'en déclare pas. */
export function retraitsDuPorteur<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S]): CheminsOfferts {
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  return formulaire.retraits?.(donnee) ?? [];
}

/** Les chemins de la donnée du porteur de sorte `sorte` qu'exclut l'écriture de `valeur` au chemin `chemin`
 *  (`FormulaireDuPorteur.exclus`) ; aucun s'il n'en déclare pas. */
export function exclusDuPorteur(sorte: SorteDePorteur, chemin: readonly Segment[], valeur: unknown): CheminsOfferts {
  return FORMULAIRES[sorte].exclus?.(chemin, valeur) ?? [];
}

/** La clé qui identifie l'élément `element` de la liste de nœud `noeud` (`listeCle`, `collectionDe`) ; `undefined` d'une
 *  liste sans clé. */
export function cleDeLElement(noeud: unknown, element: unknown): string | undefined {
  const marque = collectionDe(noeud);
  return marque?.forme === 'liste' ? marque.de(element) : undefined;
}

/** La clé `cle` est-elle une référence narrative (`REFERENCES_NARRATIVES`) ? */
const estReferenceNarrative = (cle: Segment | undefined): cle is CleDeReferenceNarrative =>
  typeof cle === 'string' && Object.prototype.hasOwnProperty.call(REFERENCES_NARRATIVES, cle);

/** La clé `cle` est-elle une sous-référence narrative (`SOUS_REFERENCES`) ? */
const estSousReference = (cle: Segment | undefined): cle is CleDeSousReference =>
  typeof cle === 'string' && Object.prototype.hasOwnProperty.call(SOUS_REFERENCES, cle);

/** Le registre de la référence parente d'une sous-référence. */
type RegistreDeSousReference = (typeof REFERENCES_NARRATIVES)[(typeof SOUS_REFERENCES)[CleDeSousReference]];

/** Les sous-entrées de l'entrée `id` de chaque registre qu'une sous-référence désigne, dans le narratif `narratif` : les
 *  stades d'un indice (`entreesDeStades`), les valeurs déclarées d'un état (`valeursDeclarees`). */
const SOUS_ENTREES_DESIGNEES: { readonly [R in RegistreDeSousReference]: (narratif: NarratifBlock, id: string) => readonly { id: string; label: string }[] } = {
  indices: entreesDeStades,
  etats: (narratif, id) => valeursDeclarees(etatDeclare(narratif.etats, id)),
};

/** Les choix de la sous-référence au chemin `chemin` de la donnée `donnee`, sous la clé `cle` : quand sa référence
 *  parente, sa clé sœur (`SOUS_REFERENCES`), désigne une entrée, chacune de ses sous-entrées (`SOUS_ENTREES_DESIGNEES`) ;
 *  `undefined` sans elle, où la clé n'est pas une sous-référence. */
function choixDeLaSousReference(donnee: unknown, chemin: readonly Segment[], cle: CleDeSousReference, narratif: NarratifBlock): readonly ChoixDuContexte[] | undefined {
  const parente = SOUS_REFERENCES[cle];
  const porteur = auChemin(donnee, chemin.slice(0, -1));
  const id = estObjet(porteur) ? porteur[parente] : undefined;
  return typeof id === 'string' ? SOUS_ENTREES_DESIGNEES[REFERENCES_NARRATIVES[parente]](narratif, id).map((e) => ({ valeur: e.id, libelle: e.label, refus: null })) : undefined;
}

/** Les clés des dés d'étapes au chemin `chemin` de la donnée `donnee`, aux nœuds `noeuds` (`desDesEtapesSchema`) : chaque
 *  étape du générateur que désigne leur porteur, sous son libellé ; `undefined` ailleurs. MyEdO/game#7489 */
function choixDesEtapes(noeuds: readonly unknown[], donnee: unknown, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const porteur = auChemin(donnee, chemin.slice(0, -1));
  if (!estObjet(porteur) || !porteur.generateur || !ouverts(noeuds).includes(desDesEtapesSchema)) return undefined;
  return entreeDe('generateurs', (porteur.generateur as { id: string }).id, cat)?.etapes.map((e) => ({ valeur: e.id, libelle: e.label, refus: null }));
}

/** Un objet qui ouvre des portées locales (`ouvrirPortees`), avec son nœud : son schéma et sa valeur. */
type Ouvreur = readonly [unknown, unknown];

/** Les objets qui ouvrent des portées locales aux feuilles du porteur `porteur` du cadre `cadre` : lui-même, sa scène,
 *  la carte du monde de son projet et son projet. */
const ouvreursDuCadre = (porteur: Ouvreur, { scene, projet }: CadreDuPorteur): readonly Ouvreur[] => [porteur, [sceneSchema, scene], [worldMapSchema, projet.worldMap], [projetSchema, projet]];

/** Chaque entrée qu'admet la portée que déclare une feuille parmi `noeuds` (`porteeDuJugementLocal` : `ref(portee)`, ou
 *  `idDe(type, sousListe, { portee })`), résolue par le parse (`entreesDeLaPortee`) sur le premier des `ouvreurs` qui
 *  l'ouvre : son id, et son libellé, lu comme celui d'une entrée du catalogue (`LIBELLE_AU_LABEL`), sinon son id ;
 *  `undefined` sans une telle feuille, ou si aucun ne l'ouvre. */
function entreesDeLaFeuilleLocale(
  noeuds: readonly unknown[], ouvreurs: readonly Ouvreur[], ouvreursInterieursDesObjets: readonly Ouvreur[],
): readonly { id: string; libelle: string }[] | undefined {
  const portee = noeuds.map((n) => porteeDuJugementLocal(n)).find((p) => p !== undefined);
  if (portee === undefined) return undefined;
  const prioritaires = portee === OBJETS_DU_PROJET ? [...ouvreursInterieursDesObjets, ...ouvreurs] : ouvreurs;
  const entrees = prioritaires.map(([ouvreur, valeur]) => entreesDeLaPortee(ouvreur, valeur, portee)).find((e) => e !== undefined);
  return entrees && [...entrees].map(([id, e]) => ({ id, libelle: (estObjet(e) ? libelleDeLElement(e, LIBELLE_AU_LABEL.champs) : undefined) ?? id }));
}

/** Les choix du catalogue d'une feuille `idDe(type, sousListe, { portee })` parmi `noeuds` (`choixDeLaFeuilleDId`), qu'une
 *  référence ouverte offre avant ceux de sa portée ; aucun pour `ref(portee)`. */
const choixDuCatalogueOuvert = (noeuds: readonly unknown[], cat: Catalogue): ChoixDuContexte[] =>
  noeuds.map(declarationDeFeuilleDId).flatMap((d) => (d?.portee ? choixDeLaFeuilleDId(d, cat).map((e) => ({ valeur: e.id, libelle: e.label, refus: null })) : []));

/** Les choix d'une référence LOCALE aux nœuds `noeuds`, parmi les portées des `ouvreurs`, chacun sous le libellé de son
 *  entrée (`entreesDeLaFeuilleLocale`) : d'une feuille locale, chaque id que sa portée admet, après ceux de son catalogue
 *  si elle est ouverte (`choixDuCatalogueOuvert`), un record y contribuant le nœud de sa clé (`recordDuNoeud`), dont
 *  les choix sont les clés qu'il offre (`FieldDesc.contexte`) ; d'une référence `{ id }` dont l'identifiant en est une,
 *  chacun posé entier ; `undefined` sinon. */
export function choixDeLaReferenceLocale(
  noeuds: readonly unknown[], ouvreurs: readonly Ouvreur[], ouvreursInterieursDesObjets: readonly Ouvreur[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): readonly ChoixDuContexte[] | undefined {
  const feuilles = noeuds.map((n) => recordDuNoeud(n)?.cle ?? n);
  const entrees = entreesDeLaFeuilleLocale(feuilles, ouvreurs, ouvreursInterieursDesObjets);
  if (entrees) return [...choixDuCatalogueOuvert(feuilles, cat), ...entrees.map(({ id, libelle }) => ({ valeur: id, libelle, refus: null }))];
  const ids = ouverts(pasDeDonnee(noeuds.filter(estRefEmboitee), 'id'));
  const emboites = entreesDeLaFeuilleLocale(ids, ouvreurs, ouvreursInterieursDesObjets);
  return emboites && [
    ...choixDuCatalogueOuvert(ids, cat).map((c) => ({ ...c, valeur: { id: c.valeur } })),
    ...emboites.map(({ id, libelle }) => ({ valeur: { id }, libelle, refus: null })),
  ];
}

/** Le lecteur des points de la donnée objet `donnee` sous le schéma `schema` (`lecteurDesPoints`), retenu par l'identité
 *  de la donnée : les champs d'un même formulaire lisent leurs chemins dans le même arbre. */
const lecteursRetenus = memoParIdentiteEtDeps<object, ReturnType<typeof lecteurDesPoints>>();
const lecteurDuPorteur = (schema: unknown, donnee: unknown): ReturnType<typeof lecteurDesPoints> =>
  estObjet(donnee) || Array.isArray(donnee) ? lecteursRetenus(donnee, [schema], () => lecteurDesPoints(schema, donnee)) : lecteurDesPoints(schema, donnee);

/** Les choix que le contexte du porteur de sorte `sorte`, de donnée `donnee`, pose au chemin `chemin` de sa donnée, dans
 *  leur ordre, dans le cadre `cadre` : sous une adresse de prose, ceux de son `Source/` (`choixSousUneAdresse`) ; d'une
 *  référence narrative, chaque entrée du registre que son narratif désigne (`entreesNarratives`), hors d'une référence
 *  au catalogue sous la même clé (`estRefEmboitee`, `declarationDeFeuilleDId`) ; d'une
 *  sous-référence, chaque sous-entrée de l'entrée que désigne sa référence parente (`choixDeLaSousReference`) ; des dés
 *  d'un générateur, chacune de ses étapes (`choixDesEtapes`) ; d'une référence locale, chaque élément que sa portée
 *  admet, ouverte par le porteur, sa scène ou son projet (`choixDeLaReferenceLocale`, `ouvreursDuCadre`), restreints à ceux de son porteur s'il en pose (`FORMULAIRES`) ;
 *  sinon ceux de son porteur ; `undefined` : ceux du nœud. */
export function choixDuChamp<S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const cle = chemin[chemin.length - 1];
  const formulaire: FormulaireDuPorteur<DonneeDuPorteur[S]> = FORMULAIRES[sorte];
  const lire = lecteurDuPorteur(formulaire.schema, donnee);
  const deLAdresse = choixSousUneAdresse(lire, chemin, cadre.source);
  if (deLAdresse) return deLAdresse;
  const { noeuds } = lire(chemin);
  if (estReferenceNarrative(cle) && !noeuds.some((n) => estRefEmboitee(n) || declarationDeFeuilleDId(n) !== undefined)) return entreesNarratives(cadre.projet.narratif, cle, cadre.catalogue).map((e) => ({ valeur: e.id, libelle: e.label, refus: null }));
  const sous = estSousReference(cle) ? choixDeLaSousReference(donnee, chemin, cle, cadre.projet.narratif) : undefined;
  if (sous) return sous;
  const ouvreursInterieursDesObjets: Ouvreur[] = [];
  for (let rang = 0; rang < chemin.length; rang++) {
    const { noeuds: ancetres, valeur } = lire(chemin.slice(0, rang));
    for (const n of ancetres) if (porteesOuvertes(n).includes(OBJETS_DU_PROJET)) ouvreursInterieursDesObjets.push([n, valeur]);
  }
  const etapes = choixDesEtapes(noeuds, donnee, chemin, cadre.catalogue);
  if (etapes) return etapes;
  const locaux = choixDeLaReferenceLocale(noeuds, ouvreursDuCadre([formulaire.schema, donnee], cadre), ouvreursInterieursDesObjets.reverse(), cadre.catalogue);
  const duPorteur = formulaire.choix?.(donnee, chemin, cadre);
  return locaux && duPorteur ? duPorteur.filter((c) => locaux.some((l) => memeJsonCanonique(l.valeur, c.valeur))) : locaux ?? duPorteur;
}

/** Le formulaire du porteur de sorte `sorte`, de donnée `donnee`, dans le cadre `cadre` (`champsDuFormulaire`) : sur
 *  sa forme (`formeDuPorteur`), aux choix de son contexte (`choixDuChamp`), sur le `Source/` et sous le catalogue du
 *  cadre. */
export const formulaireDe = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur): FieldDesc[] =>
  champsDuFormulaire(formeDuPorteur(sorte, donnee, cadre), donnee, (chemin) => choixDuChamp(sorte, donnee, chemin, cadre), cadre.source, cadre.catalogue);
