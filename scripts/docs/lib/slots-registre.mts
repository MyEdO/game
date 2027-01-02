/** Les cases des documents de donnée que leur parse valide comme références (les SLOTS), et les ops qu'il y atteint.
 *  Chaque document est parsé par son schéma au parse de mesure (`reperesDuParse`, `mesureDuParse`,
 *  `src/data/schemas/grammaire/ref.ts`), sous son catalogue. MyEdO/game#1466 */
import path from 'node:path';
import { SCHEMA_DEFS } from '../../../src/data/schemas/_registry.generated';
import { SCHEMA_DEFS_SCENES } from '../../../src/data/schemas/_registry-scenes.generated';
import { projetDoc } from '../../../src/data/schemas/defs-scenes/projet';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { estFeuilleDId, mesureDuParse, reperesDuParse, type CibleDeReference } from '../../../src/data/schemas/grammaire/ref';
import { jugerSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { BIBLIOTHEQUE } from '../../../src/data/_racines-vivantes.generated';
import { composerSansJuger, type CompositionDuProjet } from '../../../src/data/schemas/catalogue/composition';
import type { Catalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { defDe, descendre, enfantsDe, declarationDEnfants } from '../../../src/data/schemas/grammaire/descente';
import { OP_DEFS } from '../../../src/data/schemas/grammaire/mecanique/opsRecursives';
import { nomDeDocument, RACINE_DES_PAQUETS } from './documents-de-donnee.mjs';
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import { estObjet } from '../../../src/lib/objet.mjs';
import { parUnitesDeCode } from '../../guards/lib/lister.mjs';
import { dossierDesProjetsLivres, lireLaComposition, listerProjetsLivres } from '../../guards/lib/projetsLivres.mjs';

/** La composition de chaque projet livré (`lireLaComposition`), keyé par le nom de document de son paquet. */
export const COMPOSITIONS = new Map(listerProjetsLivres().map((rel) =>
  [path.basename(rel), lireLaComposition(path.join(dossierDesProjetsLivres(), rel))] as const));

/** Le catalogue sous lequel le document `file` se juge : la base et, pour un paquet livré, la composition de son projet.
 *  MyEdO/game#5215 */
export const catalogueDuDocument = (file: string): Catalogue => catalogueDeLaComposition(COMPOSITIONS.get(file) ?? BASE_SEULE);
const BASE_SEULE: CompositionDuProjet = {};
const catalogueDeLaComposition = memoParIdentite((composition: CompositionDuProjet): Catalogue => composerSansJuger(BIBLIOTHEQUE, { regles: {}, ...composition }));

/**
 * Les defs des deux racines, sous le nom que `listerDocuments` donne à leur document (`nomDeDocument`).
 * Un paquet mesuré (`paquets`, chemins de `listerDocuments`) que le registre ne déclare pas est un
 * document de projet (`projetDoc`) : un projet livre ses paquets sans def au registre du commun (#4936).
 */
export function defsDeDocument(paquets: readonly string[] = []): SchemaDef[] {
  const registre = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES].map((d) => ({ ...d, file: nomDeDocument(d.file) }));
  const declares = new Set(registre.map((d) => d.file));
  const projets = paquets.map(nomDeDocument).filter((file) => !declares.has(file)).map((file) => ({
    file,
    root: RACINE_DES_PAQUETS,
    schema: projetDoc.schema,
    famille: projetDoc.famille,
    meta: projetDoc.meta,
    exposition: projetDoc.exposition,
  }));
  return [...registre, ...projets];
}

/**
 * Un SLOT : une case `(porteur, clé)` d'un document dont la valeur est validée au parse de
 * mesure, par `idDe` ou par l'objet qui ouvre sa portée locale, avec sa cible. `path` : son path de DONNÉE, indices normalisés en `[]` ; une
 * référence portée par une CLÉ de record s'y écrit `{}` (la case est alors `(record, clé)`).
 */
export type Slot = {
  readonly dataset: string;
  readonly path: string;
  readonly type: CibleDeReference;
  readonly porteur: object;
  readonly cle: string | number;
  readonly parCle: boolean;
};

/** Path de DONNÉE écrit en POSITION de schéma, que le registre des slots regroupe : un rang s'écrit
 *  `[]`, et la clé de record qui porte la référence `{}` (`parCle`) — `[].effects.steps[].test.skill`,
 *  `hauteurs{}`. */
function pathNormalise(path: readonly PropertyKey[], parCle: boolean): string {
  const segments = path.map((k, i) => (parCle && i === path.length - 1 ? '{}' : typeof k === 'number' ? '[]' : `.${String(k)}`));
  return segments.join('').replace(/^\./, '');
}

/** Le nœud du document au path d'un repère, et son porteur (le nœud qui le contient). */
function auPath(dataset: string, document: unknown, path: readonly PropertyKey[]): { porteur: unknown; noeud: unknown } {
  let porteur: unknown = null;
  let noeud: unknown = document;
  for (const k of path) {
    if (noeud === null || typeof noeud !== 'object')
      throw new Error(`slots : le repère « ${path.map(String).join('.')} » de ${dataset} ne descend pas dans le document parsé.`);
    porteur = noeud;
    noeud = (noeud as Record<PropertyKey, unknown>)[k];
  }
  return { porteur, noeud };
}

/** Les slots d'UN document : chaque repère de son parse de mesure sous son catalogue (`catalogueDuDocument`), rendu en case du
 *  document. */
function slotsDuDocument(dataset: string, schema: SchemaDef['schema'], document: unknown): Slot[] {
  return jugerSousCatalogue(catalogueDuDocument(dataset), () => reperesDuParse(schema, document)).map((r) => {
    const { porteur, noeud } = auPath(dataset, document, r.path);
    if (porteur === null || typeof porteur !== 'object' || (!r.parCle && typeof noeud !== 'string'))
      throw new Error(`slots : le repère « ${r.path.map(String).join('.')} » de ${dataset} ne tombe sur aucune chaîne du document parsé.`);
    const cle = r.path[r.path.length - 1] as string | number;
    return { dataset, path: pathNormalise(r.path, r.parCle), type: r.type, porteur, cle, parCle: r.parCle };
  });
}

/** Le contenu des documents, par nom (`lireDocuments`). */
type Bruts = ReadonlyMap<string, unknown>;

/** Tous les slots des documents, parsés par leur def (`defsDeDocument`). */
export function slotsDuParse(brutParNom: Bruts, defs: readonly SchemaDef[] = defsDeDocument()): Slot[] {
  return defs.filter((d) => brutParNom.has(d.file)).flatMap((d) => slotsDuDocument(d.file, d.schema, brutParNom.get(d.file)));
}

/**
 * Les NŒUDS D'OP que le parse de mesure atteint (`mesureDuParse › ops`, sous `catalogueDuDocument`) dans les documents, chacun à son lieu.
 */
export function opsDuParse(brutParNom: Bruts, defs: readonly SchemaDef[] = defsDeDocument()): { dataset: string; path: string; op: Record<string, unknown> }[] {
  return defs.filter((d) => brutParNom.has(d.file)).flatMap(({ file, schema }) => {
    const document = brutParNom.get(file);
    return jugerSousCatalogue(catalogueDuDocument(file), () => mesureDuParse(schema, document)).ops.map((path) => {
      const { noeud } = auPath(file, document, path);
      if (!estObjet(noeud)) throw new Error(`ops : le repère « ${path.map(String).join('.')} » de ${file} ne tombe sur aucun objet du document parsé.`);
      return { dataset: file, path: pathNormalise(path, false), op: noeud };
    });
  });
}

/**
 * CHAMPS D'OP À SLOT, lus STATIQUEMENT sur `OP_DEFS` : pour chaque op (chaque membre objet d'une union
 * comprise), chaque champ dont le sous-arbre porte une feuille `idDe`. Une op IMBRIQUÉE (`z.lazy` vers
 * `gameOpSchema`) n'y compte pas : chaque op a son entrée ici.
 * Chaque champ est identifié par sa clé `op.champ`.
 */
export function champsDOpASlot(opDefs: Readonly<Record<string, unknown>> = OP_DEFS): Set<string> {
  const out = new Set<string>();
  for (const [op, schema] of Object.entries(opDefs)) {
    const membres = defDe(schema)?.type === 'union' ? enfantsDe(schema).map((e) => e.noeud) : [schema];
    for (const membre of membres) {
      for (const champ of enfantsDe(membre)) {
        if (champ.cle === undefined || champ.cle === 'op') continue;
        let aFeuille = false;
        descendre([champ.noeud], ({ noeud }) => {
          if (declarationDEnfants(noeud)?.nature === 'payloads-op') return 'elaguer';
          if (estFeuilleDId(noeud)) aFeuille = true;
        });
        if (aFeuille) out.add(`${op}.${champ.cle}`);
      }
    }
  }
  return new Set([...out].sort(parUnitesDeCode));
}

/** Une ligne du registre des slots : un (document, path, type) et ses valeurs. */
export type LigneDeSlots = { dataset: string; path: string; type: CibleDeReference; valeurs: number };

/** Le registre des slots, une ligne par (document, path de slot, type), triée. */
export function registreDesSlots(slots: readonly Slot[]): LigneDeSlots[] {
  const lignes = new Map<string, LigneDeSlots>();
  for (const { dataset, path, type } of slots) {
    const k = [dataset, path, type].join('\u0000');
    const ligne = lignes.get(k) ?? { dataset, path, type, valeurs: 0 };
    ligne.valeurs += 1;
    lignes.set(k, ligne);
  }
  return [...lignes].sort(([a], [b]) => parUnitesDeCode(a, b)).map(([, l]) => l);
}
