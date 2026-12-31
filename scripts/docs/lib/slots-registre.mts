// VOLET SLOTS du doc `docs/structures-donnees.md` (#1466 L1a, volet A) — le côté DÉCLARÉ des
// références, croisé au côté OBSERVÉ du scan. Lib PURE : consommée par le générateur
// `scripts/docs/build-structures.mts`, l'inventaire de dette (`scripts/guards/lib/inventaireDeDette.mts`) et les gardes
// de `src/data/` (`slots-contrat`, `refs-migrated`…).
//
// Le DÉCLARÉ est ce que le PARSE valide : chaque document est parsé par son schéma réel
// au PARSE DE MESURE (`reperesDuParse`, `src/data/schemas/grammaire/ref.ts`), et chaque case
// `(porteur, clé)` dont la valeur est validée par `idDe`, ou par l'objet qui ouvre sa portée locale
// (`ouvrirPortees`), est un SLOT, avec sa cible.
//
// MANDAT et ANGLES MORTS de ce volet : SOURCES UNIQUES `MANDAT_SLOTS` / `ANGLES_MORTS_SLOTS`
// (`scripts/docs/lib/structures-lexique.mts`) — ils ne se reformulent nulle part.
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
import { nomDeDocument, RACINE_DES_PAQUETS, type OccurrenceDeReference, type ReferencesParPorteur } from './structures-scan.mjs';
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import { parUnitesDeCode } from '../../guards/lib/lister.mjs';
import { dossierDesProjetsLivres, lireLaComposition, listerProjetsLivres } from '../../guards/lib/projetsLivres.mjs';

/** La composition de chaque projet livré (`lireLaComposition`), keyé par le nom de document de son paquet. */
const COMPOSITIONS = new Map(listerProjetsLivres().map((rel) =>
  [path.basename(rel), lireLaComposition(path.join(dossierDesProjetsLivres(), rel))] as const));

/** Le catalogue sous lequel le document `file` se juge : la base et, pour un paquet livré, la composition de son projet.
 *  MyEdO/game#5215 */
const catalogueDuDocument = (file: string): Catalogue => catalogueDeLaComposition(COMPOSITIONS.get(file) ?? BASE_SEULE);
const BASE_SEULE: CompositionDuProjet = {};
const catalogueDeLaComposition = memoParIdentite((composition: CompositionDuProjet): Catalogue => composerSansJuger(BIBLIOTHEQUE, { regles: {}, ...composition }));

/**
 * Les defs des DEUX racines, keyées comme le scan key ses documents : par BASENAME. Les defs de
 * `src/scenes` déclarent un CHEMIN RELATIF (`<x>/<x>-projet.json`) là où `listerDocuments` rend
 * un basename — sans cette normalisation la jointure déclaré × observé serait VIDE sur les scènes.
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
 * Un SLOT : une case `(porteur, clé)` d'un document du scan dont la valeur est validée au parse de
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

/** Ce que la jointure lit du scan : les documents PARSÉS et les occurrences keyées par leur case. */
export type ScanDesReferences = {
  brutParNom: ReadonlyMap<string, unknown>;
  referencesParPorteur: ReferencesParPorteur;
  occurrencesDeReference: readonly OccurrenceDeReference[];
};

/** Tous les slots des documents du scan, parsés par leur def (`defsDeDocument`). */
export function slotsDuParse(scan: Pick<ScanDesReferences, 'brutParNom'>, defs: readonly SchemaDef[] = defsDeDocument()): Slot[] {
  return defs.filter((d) => scan.brutParNom.has(d.file)).flatMap((d) => slotsDuDocument(d.file, d.schema, scan.brutParNom.get(d.file)));
}

/**
 * Les NŒUDS D'OP que le parse de mesure atteint (`mesureDuParse › ops`, sous `catalogueDuDocument`) dans les documents du scan,
 * par IDENTITÉ d'objet : un nœud `GameOp` du corpus absent de cet ensemble n'est validé par aucun
 * schéma — ses références échappent au parse.
 */
export function opsDuParse(scan: Pick<ScanDesReferences, 'brutParNom'>, defs: readonly SchemaDef[] = defsDeDocument()): Set<object> {
  const atteintes = new Set<object>();
  for (const d of defs) {
    if (!scan.brutParNom.has(d.file)) continue;
    const document = scan.brutParNom.get(d.file);
    for (const path of jugerSousCatalogue(catalogueDuDocument(d.file), () => mesureDuParse(d.schema, document)).ops) {
      const { noeud } = auPath(d.file, document, path);
      if (noeud === null || typeof noeud !== 'object')
        throw new Error(`ops : le repère « ${path.map(String).join('.')} » de ${d.file} ne tombe sur aucun objet du document parsé.`);
      atteintes.add(noeud);
    }
  }
  return atteintes;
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

const cleDeCouple = (c: { dataset: string; champ: string }) => `${c.dataset} | ${c.champ}`;

/** Les CASES `(porteur, clé)` inscrites par le scan qui sont des slots. */
function casesTouchees(scan: ScanDesReferences, slots: readonly Slot[]): Map<object, Set<string | number>> {
  const touchees = new Map<object, Set<string | number>>();
  for (const s of slots) {
    if (!scan.referencesParPorteur.get(s.porteur)?.has(s.cle)) continue;
    if (!touchees.has(s.porteur)) touchees.set(s.porteur, new Set());
    touchees.get(s.porteur)!.add(s.cle);
  }
  return touchees;
}

/**
 * Les occurrences de référence OBSERVÉES que des slots TOUCHENT : celles dont une case au moins est un
 * slot. Toucher n'est pas atteindre : une occurrence n'est ATTEINTE que si TOUTES ses cases le sont
 * (`couplesDeReference`).
 */
export function occurrencesTouchees(scan: ScanDesReferences, slots: readonly Slot[]): Set<OccurrenceDeReference> {
  const touchees = new Set<OccurrenceDeReference>();
  for (const [porteur, cles] of casesTouchees(scan, slots))
    for (const k of cles) touchees.add(scan.referencesParPorteur.get(porteur)!.get(k)!);
  return touchees;
}

/** Une ligne du registre des slots (doc §6.1) : un (document, path, type), ses valeurs et les couples qu'elles touchent. */
export type LigneDeSlots = { dataset: string; path: string; type: CibleDeReference; valeurs: number; couples: string[] };

/** Le REGISTRE des slots, une ligne par (document, path de slot, type), triée. */
export function registreDesSlots(scan: ScanDesReferences, slots: readonly Slot[]): LigneDeSlots[] {
  const groupes = new Map<string, Slot[]>();
  for (const s of slots) {
    const k = `${s.dataset}\u0000${s.path}\u0000${s.type}`;
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k)!.push(s);
  }
  return [...groupes.values()]
    .map((g) => ({
      dataset: g[0].dataset,
      path: g[0].path,
      type: g[0].type,
      valeurs: g.length,
      couples: [...new Set([...occurrencesTouchees(scan, g)].map(cleDeCouple))].sort(parUnitesDeCode),
    }))
    .sort((a, b) => parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.path, b.path) || parUnitesDeCode(a.type, b.type));
}

/** Un couple `(dataset, champ)` de la strate `Référence` : ses occurrences OBSERVÉES, et celles que le déclaré ATTEINT. */
export type CoupleDeReference = { dataset: string; champ: string; occurrences: number; atteintes: number };

/**
 * Les occurrences de référence à CASE (une occurrence sans case n'a rien qu'un slot puisse valider) et, parmi elles,
 * celles qui ne sont pas ATTEINTES : une de leurs cases n'est pas un slot.
 */
export function occurrencesNonAtteintes(
  scan: ScanDesReferences,
  slots: readonly Slot[],
): { avecCase: Set<OccurrenceDeReference>; manquees: Set<OccurrenceDeReference> } {
  const touchees = casesTouchees(scan, slots);
  const avecCase = new Set<OccurrenceDeReference>();
  const manquees = new Set<OccurrenceDeReference>();
  for (const [porteur, cases] of scan.referencesParPorteur)
    for (const [k, o] of cases) {
      avecCase.add(o);
      if (!touchees.get(porteur)?.has(k)) manquees.add(o);
    }
  return { avecCase, manquees };
}

/**
 * Tous les couples observés, avec le compte de leurs occurrences à CASE et la part ATTEINTE : une occurrence l'est
 * quand chacune de ses cases est un slot (`occurrencesNonAtteintes`).
 */
export function couplesDeReference(scan: ScanDesReferences, slots: readonly Slot[]): CoupleDeReference[] {
  const { avecCase, manquees } = occurrencesNonAtteintes(scan, slots);
  const couples = new Map<string, CoupleDeReference>();
  for (const o of scan.occurrencesDeReference) {
    if (!avecCase.has(o)) continue;
    const cle = cleDeCouple(o);
    if (!couples.has(cle)) couples.set(cle, { dataset: o.dataset, champ: o.champ, occurrences: 0, atteintes: 0 });
    const c = couples.get(cle)!;
    c.occurrences += 1;
    if (!manquees.has(o)) c.atteintes += 1;
  }
  return [...couples.values()].sort((a, b) => parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.champ, b.champ));
}

/**
 * COUVERTURE : les couples porteurs de références OBSERVÉES (strate `Référence` du scan) dont une
 * occurrence au moins n'est pas ATTEINTE (une de ses cases n'est pas un slot). C'est la dette d'ADOPTION du registre — elle se
 * solde concept par concept en L2/L3, jamais en retirant une ligne seule. La collection d'inventaire
 * `CASES_DE_REFERENCE` (`scripts/guards/lib/inventaireDeDette.mts`) en lit la facette « déclaration » sur la même
 * mesure (`occurrencesNonAtteintes`) ; ce que la mesure ne voit pas est dit à `ANGLES_MORTS_SLOTS`.
 */
export function champsSansSlot(scan: ScanDesReferences, slots: readonly Slot[]): CoupleDeReference[] {
  return couplesDeReference(scan, slots).filter((c) => c.atteintes < c.occurrences);
}

/** Les couples dont TOUTES les occurrences observées sont ATTEINTES — la JOINTURE. */
export function champsJoints(scan: ScanDesReferences, slots: readonly Slot[]): string[] {
  return couplesDeReference(scan, slots)
    .filter((c) => c.atteintes === c.occurrences)
    .map(cleDeCouple)
    .sort();
}
