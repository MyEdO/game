/** Le document d’un projet : lu, prouvé ou refusé. */
import type { IconId } from '../data/schemas/icons';
import type { Scene } from './monde/scene';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { validerFormeVivante, rapportDeFautes, lieuDe, cheminLisible, type Faute, type RefusDeFormeVivante } from '../data/schemas/validate';
// `{ type: 'projet', id, label, versionContenu, scenes, worldMap?, narratif }` (paquet de campagne auto-suffisant, #765 ;
// enveloppe PLATE posée par la fabrique `document()`, #1552). Aucun numéro de forme : `projetSchema` est le contrôle de
// format (#2404).
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import type { SourceRef } from '../data/schemas/grammaire/valeurs/source';
import { versDisque } from '../data/schemas/grammaire/prose';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { type MapPlace, type PortDuDocument, portVersDepot, resolvePortRef, type WorldMap } from './worldMap';
import { normalizeScene } from './monde/sceneNeuve';

/** Identité de campagne pour la bibliothèque (#766) — PLATE à la racine du document depuis #1467
 *  L1b, posée par l'enveloppe de `document()` depuis #1552. Le trio `id`/`label`/`versionContenu`
 *  est REQUIS (#1552, commentaire 5481625275 du 2026-08-31 : « Un projet se NOMME avant d'être
 *  enregistré (Recommandé) ») ; la PROVENANCE l'est aussi, sous la forme `source` OU `maison`. */
export interface ProjectIdentite {
  /** Type du document — l'enveloppe l'écrit dans le JSON et le schéma le vérifie au parse. */
  type: 'projet';
  id: string;
  label: string;
  icon?: IconId;
  /** Numéro de CONTENU de l'auteur, jamais un numéro de forme. */
  versionContenu: number;
  desc?: string;
  auteur?: string;
  /** Folio du livre dont la campagne est tirée — exclusif de `maison`, jamais des deux absents. */
  source?: SourceRef;
  /** Raison, en clair, d'une campagne qu'aucun livre ne publie. */
  maison?: string;
}

export interface ProjectDoc extends ProjectIdentite {
  scenes: Scene[];
  worldMap?: WorldMap;
  /** Axes de forces et faiblesses déclarés par le projet (#409, ids de `src/data/axes.json`).
   *  La lecture de projets existants garde le champ facultatif. */
  activeAxes?: string[];
  /** Bloc NARRATIF embarqué (#765) : affaires, indices, presets de PNJ, objets de la campagne —
   *  référence la règle globale PAR ID, jamais réinjecté dans `src/data` (`data/schemas/defs-scenes/narratif.ts`). */
  narratif: NarratifBlock;
}

/**
 * LE constructeur du document de projet — l'unique enveloppe que l'application ÉCRIT, quelle que
 * soit la sortie : « Enregistrer » et « Exporter JSON » de l'éditeur, import d'un fichier à la
 * bibliothèque, export d'une entrée. Il vit ICI, avec `ProjectDoc` et la porte `parseProject` : ce
 * qu'on écrit et ce qu'on relit ont un seul propriétaire.
 *
 * Les générateurs de campagne des projets y DÉLÈGUENT aussi (`projectDoc`) : une
 * seule fabrique de la forme (credo.md:3-4).
 *
 * ORDRE D'ÉCRITURE : `id`, `type`, `label`, le reste de l'identité, `narratif`, `scenes`,
 * puis `worldMap` et `activeAxes` — l'ordre des paquets GÉNÉRÉS, figé à l'octet par
 * la suite des générateurs de chaque projet (#1601). Les clés optionnelles ne s'écrivent que FOURNIES :
 * un `worldMap: undefined` posé se lirait « carte effacée » au diff du document, là où son absence
 * dit « aucune carte ».
 */
export function documentDeProjet(
  identite: ProjectIdentite,
  scenes: Scene[],
  { worldMap, activeAxes, narratif }: { worldMap?: WorldMap | null } & Pick<ProjectDoc, 'activeAxes' | 'narratif'>,
): ProjectDoc {
  const { id, type, label, ...resteDeLIdentite } = identite;
  return {
    id,
    type,
    label,
    ...resteDeLIdentite,
    narratif,
    scenes,
    ...(worldMap ? { worldMap } : {}),
    ...(activeAxes ? { activeAxes } : {}),
  };
}

/** Vue TS du document PROUVÉ par `projetSchema`. Le type se dérive par `DatasetDe`/`EntreeDe`
 *  (`data/schemas/datasets.ts`) ; la vue `ProjectDoc` reste parce qu'aucun sens d'assignation ne tient entre
 *  elle et le dérivé (`layers` optionnel au schéma, requis dans `Scene` ; `effectZones` divergent). */
type CarteDuDocument = Omit<WorldMap, 'places'> & {
  places: (Omit<MapPlace, 'port'> & { port?: PortDuDocument })[];
};

type ProjetProuve = Omit<ProjectDoc, 'worldMap'> & { worldMap?: CarteDuDocument };

/** Étape de la porte qui a refusé : document d'un autre format ou mal formé (`projetSchema`), prose
 *  adressée non matérialisée (la FORME DISQUE d'un projet livré, `proseNonMaterialisee`), ou entrée de
 *  bibliothèque (`campagneDeLEntree`, #1627). */
export type CauseDeRefus = 'schema' | 'prose-non-materialisee' | 'entree';

/** LE terme d'un projet, puis d'une scène, que la porte refuse : sans numéro de version, un document
 *  d'un autre format et un document fautif se refusent par le MÊME schéma (#2404). Sujet du rapport de
 *  la porte, et dit par chaque écran qui montre un refus. */
export const PROJET_AUTRE_FORMAT = 'Projet d’un autre format, ou mal formé';
export const SCENE_AUTRE_FORMAT = 'Scène d’un autre format, ou mal formée';

/** Refus de la porte `parseProject`, MESURÉ : la cause et les fautes (chemin + message), à charge de
 *  l'appelant de les dire à sa surface. Le `message` reste le rapport TECHNIQUE de la porte. Patron :
 *  `EntreeEnSceneNonAtteinte` (`entreeEnScene.ts`). */
export class ProjetRefuse extends Error {
  readonly cause: CauseDeRefus;
  readonly fautes: readonly Faute[];

  constructor(cause: CauseDeRefus, fautes: readonly Faute[], message: string) {
    super(message);
    this.name = 'ProjetRefuse';
    this.cause = cause;
    this.fautes = fautes;
  }
}

/** Toute erreur qui n'est pas un refus de la porte remonte telle quelle : SOURCE UNIQUE du
 *  traducteur de `ProjetRefuse` (`refusDeLaPorteDuProjet`). */
export function exigerUnRefus(err: unknown): asserts err is ProjetRefuse {
  if (!(err instanceof ProjetRefuse)) throw err;
}

/** Refus hors schéma : une seule faute, rapportée `Projet invalide : <faute>.` */
export function refusDeForme(cause: CauseDeRefus, chemin: readonly (string | number)[], faute: string, cat: Catalogue = catalogueDuProcessus()): ProjetRefuse {
  return new ProjetRefuse(cause, [{ chemin, lieu: lieuDe(projetSchema, undefined, chemin, cat), message: faute, code: cause }], `Projet invalide : ${faute}.`);
}

/** Une scène persistée HORS de son projet (filet de crash de l'éditeur, `editorAutosave.ts`), PROUVÉE
 *  par la porte de `parseProject` (`validerFormeVivante`, sur `sceneSchema`), puis `normalizeScene`. Les
 *  FK intra-document de `projetSchema` (`entity.presetId` → `narratif.presetsPnj`, références narratives
 *  des Effects) restent à la porte du projet : une scène seule n'a pas de narratif. Ce qui suit la porte
 *  est une faute du jeu, et se propage. */
export function parseSceneDeProjet(scene: unknown, cat: Catalogue = catalogueDuProcessus()): Scene {
  const refus = validerFormeVivante(sceneSchema, scene, cat);
  if (refus) throw refusDeFormeVivante('Scène', refus);
  return normalizeScene(scene as Scene, cat);
}

function refusDeFormeVivante(sujet: 'Projet' | 'Scène', { cause, fautes }: RefusDeFormeVivante): ProjetRefuse {
  if (cause === 'schema') return new ProjetRefuse(cause, fautes, rapportDeFautes(sujet === 'Projet' ? PROJET_AUTRE_FORMAT : SCENE_AUTRE_FORMAT, fautes));
  return new ProjetRefuse(cause, fautes, `${sujet} invalide : ${fautes.map((f) => cheminLisible(f.lieu)).join(', ')} — ${fautes[0].message}`);
}

/** Parse un document de projet. `validerFormeVivante` (`projetSchema` sur la forme disque, puis la
 *  complétude de la prose sur le reçu, #2001) est le SEUL contrôle de forme (#2404) : un document d'un
 *  autre format, ou fautif, est REFUSÉ (`ProjetRefuse`, cause `schema`, rapport zod), jamais migré ; une
 *  prose adressée sans son texte (la forme disque d'un projet livré : un lecteur Node passe par
 *  `lireProjetLivre`) l'est sous la cause `prose-non-materialisee`. `projetSchema` porte la FORME et les
 *  sémantiques du seam — FK `activeAxes` → `axes.json`, FK `worldMap.places[].port.navalPort` →
 *  `naval-ports.json`, invariants du bloc narratif, FK intra-document `entity.presetId` →
 *  `narratif.presetsPnj`, invariant d'identité —, validé AVANT `resolvePortRef` et `normalizeScene`.
 *  Chaque scène ressort passée par `normalizeScene` (`scene.ts`), au SEUL point d'entrée. La porte
 *  juge chaque id sous `cat`. Elle n'altère JAMAIS ce qu'on lui passe. Ce qui suit la porte travaille sur un document PROUVÉ : une
 *  exception y est une faute du jeu, pas de l'auteur, et se propage. Inverse : `projetVersDepot`. */
export function parseProject(data: unknown, cat: Catalogue = catalogueDuProcessus()): ProjectDoc {
  const refus = validerFormeVivante(projetSchema, data, cat);
  if (refus) throw refusDeFormeVivante('Projet', refus);
  // La porte VIENT de prouver la forme : le document se relit donc sous sa VUE TS, en une conversion
  // (`ProjetProuve`, ci-dessus) plutôt que par un aller-retour `unknown`. Les champs d'identité sortent
  // du RESTE, typés : rien de ce que le document porte en plus ne peut s'y glisser muet.
  const doc = data as ProjetProuve;

  // Carte et lieux NEUFS : les ports se résolvent sur la copie, jamais sur le document reçu.
  const { scenes, worldMap: carteRecue, activeAxes, narratif, ...identite } = doc;
  const worldMap = carteRecue && {
    ...carteRecue,
    places: carteRecue.places.map((p) => {
      const { port, ...lieu } = p;
      return port ? { ...p, port: resolvePortRef(port, cat) } : lieu;
    }),
  };
  return { ...identite, scenes: scenes.map((scene) => normalizeScene(scene, cat)), worldMap, activeAxes, narratif };
}

/**
 * FORME DÉPÔT d'un document de projet — le fichier que l'on commite sous `src/scenes/` : inverse de
 * TOUTES les matérialisations du chargement, la prose adressée (`versDisque`) et les ports par
 * référence (`portVersDepot`). Fonction PURE, elle rend une copie.
 */
export function projetVersDepot<T extends { worldMap?: WorldMap }>(doc: T, cat: Catalogue = catalogueDuProcessus()): Omit<T, 'worldMap'> & { worldMap?: CarteDuDocument } {
  const disque = versDisque(doc);
  const carte = disque.worldMap;
  if (!carte) return disque;
  return { ...disque, worldMap: { ...carte, places: carte.places.map((p) => (p.port ? { ...p, port: portVersDepot(p.port, cat) } : p)) } };
}

/** Le TEXTE du fichier commité d'un document de projet : sa forme dépôt (`projetVersDepot`), au format du dépôt. */
export function texteDuDepot<T extends { worldMap?: WorldMap }>(doc: T, cat: Catalogue = catalogueDuProcessus()): string {
  return `${JSON.stringify(projetVersDepot(doc, cat), null, 1)}\n`;
}
