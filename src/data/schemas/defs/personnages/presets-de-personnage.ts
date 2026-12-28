/**
 * Schéma de `presets-de-personnage.json` — les presets de personnage entier (#3086, design D1 et D6(b)),
 * patron `defs/apparence/garde-robe.ts` : des ids du jeu seulement, jamais un élément ni un fichier 3D.
 *
 * - Les axes (D3, `AXES` de `src/noyau/apparence/composition.ts`) : `race`, `gabarit`, `sex`, nœuds de la grammaire composés
 *   tels quels ; `build`, la corpulence sur le domaine de `src/lib/corpulence.ts` ; `tete`, `coiffure`, `tenue`, des lignes
 *   de la garde-robe, chacune dans sa sous-liste.
 * - `pieces` : les pièces ajoutées à celles de l'ensemble qui habille la `tenue` (D6(b)).
 * - `objets` : les objets instanciables portés hors des mains, revêtus de leurs pièces (`piecesDeLObjet` : l'ensemble qui
 *   les habille, à défaut les pièces d'armure qui couvrent leurs localisations), sinon à leur `rangement` (`trappings.json`).
 * - `rangementsObjets` : l'emplacement où le personnage range un de ses `objets`, à la place de son `rangement`
 *   (`rangerSesObjets`).
 * - `prises` : les objets instanciables tenus, par main.
 * - `apparencesObjets` : l'apparence d'un objet porté, comme `EntityAppearance.apparencesObjets`.
 * - `couleurs` : la palette du personnage, une couleur du nuancier (`materials.json`, domaine `couleur`) par emplacement
 *   de palette ; chaque surface d'un élément monté prend celle de son emplacement.
 * - `formesDeTete` : par forme de la tête (`NOMS_DES_FORMES_DE_TETE`, #4413), son poids, que l'hôte pose sur la shape key
 *   de ce nom de chaque élément monté qui la porte.
 * - `variantesPieces` : l'apparence d'une pièce portée, une de ses variantes de la garde-robe (#3446) ; absente, celle de la
 *   tenue, à défaut la pièce elle-même ; une des pièces portées, variante de cette pièce (`varierSesPieces`, `defs/apparence/garde-robe.ts`), par-dessus celle de la tenue.
 * - Rien n'est porté deux fois, ni une pièce ni un objet tenu ; un objet porté peut l'être en plusieurs exemplaires, rangés
 *   chacun à son rang du point (`refuserLesPortesDeuxFois`, #3844).
 *
 * `compositionSchema` est l'entrée sans son enveloppe, règles comprises : la composition
 * (`src/noyau/apparence/composition.ts`).
 *
 * La provenance est la `source` de l'enveloppe, exigée : `page` est le folio imprimé de l'illustration, et
 * `note` nomme l'image et les décisions d'adaptation.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { nommerChamps } from '../../grammaire/meta';
import { affinerAvecCatalogues, recordDIds, ref, refs, type LecturesDuRaffinement } from '../../grammaire/ref';
import { INSTANCIABLE_PAR_ID } from '../../grammaire/sousListes';
import { apparencesDObjetsSchema, emblemeSchema, formesDeTeteSchema, mainSchema } from '../../grammaire/valeurs/objets';
import { couleursSchema, sexeSchema } from '../../grammaire/valeurs/apparence';
import { ensembleDe, piecesDeLObjet, varianteDePiece } from '../../catalogue/garde-robe';
import type { Catalogue } from '../../catalogue/catalogue';
import { variantesPiecesSchema, varierSesPieces, type HabilleDEnsemble } from '../apparence/garde-robe';

export const file = 'presets-de-personnage.json';
export const famille = 'entite';

const champs = {
  race: ref('raceAppearance'),
  gabarit: ref('gabarit').optional(),
  sex: sexeSchema,
  build: z.number().min(0).max(1).optional(),
  tete: ref('gardeRobe', undefined, 'tete'),
  coiffure: ref('gardeRobe', undefined, 'coiffure').optional(),
  tenue: ref('gardeRobe', undefined, 'tenue').optional(),
  pieces: refs('gardeRobe', { sousListe: 'piece' }).optional(),
  objets: refs('trapping', { sousListe: INSTANCIABLE_PAR_ID }).optional(),
  rangementsObjets: recordDIds('trapping', ref('gardeRobe', undefined, 'emplacement'), INSTANCIABLE_PAR_ID).optional(),
  variantesPieces: variantesPiecesSchema.optional(),
  prises: z.partialRecord(mainSchema, ref('trapping', undefined, INSTANCIABLE_PAR_ID)).optional(),
  apparencesObjets: apparencesDObjetsSchema.optional(),
  embleme: emblemeSchema.optional(),
  couleurs: couleursSchema.optional(),
  formesDeTete: formesDeTeteSchema.optional(),
};

const metaDesChampsDuPreset = {
  embleme: { label: 'Emblème', hint: 'Emblème posé sur les surfaces qui portent un blason' },
  race: { label: 'Race de rendu', hint: 'Apparence d’espèce du personnage' },
  gabarit: { label: 'Gabarit', hint: 'Carrure du squelette ; absent, celle de la race' },
  sex: { label: 'Sexe' },
  build: { label: 'Corpulence', hint: 'De 0 à 1 ; absente, le corps neutre' },
  tete: { label: 'Tête', hint: 'Tête de la garde-robe' },
  coiffure: { label: 'Coiffure', hint: 'Coiffure de la garde-robe' },
  tenue: { label: 'Tenue', hint: 'Tenue de la garde-robe, revêtue des pièces de son ensemble' },
  pieces: { label: 'Pièces', hint: 'Pièces ajoutées à celles de l’ensemble de la tenue' },
  objets: { label: 'Objets portés', hint: 'Objets hors des mains : revêtus de leurs pièces, sinon à leur emplacement de rangement' },
  rangementsObjets: { label: 'Rangements des objets', hint: 'Emplacement où se range un objet porté ; absent, son rangement' },
  variantesPieces: { label: 'Variantes des pièces', hint: 'Apparence d’une pièce portée ; absente, celle de la tenue, à défaut la pièce elle-même' },
  prises: { label: 'Objets tenus', hint: 'Objet tenu par chaque main' },
  apparencesObjets: { label: 'Apparences des objets', hint: 'Apparence d’un objet porté ; absente, sa forme' },
  couleurs: { label: 'Couleurs', hint: 'Couleur du nuancier par emplacement de palette ; absente, celle de la race de rendu, sinon la matière du modèle' },
  formesDeTete: { label: 'Formes de la tête', hint: 'Poids de 0 à 1 par forme de la tête ; absente, 0' },
};

type Chemin = (string | number)[];

/** Les champs d'un preset que les règles lisent, au type de leur schéma. */
type ChampsDuPreset = z.infer<z.ZodObject<typeof champs>>;

/** Aucune chose portée deux fois : aucun objet tenu sur `prises` puis `objets`, un objet porté pouvant revenir dans
 *  `objets` en autant d'exemplaires ; aucune pièce sur l'ensemble de la tenue, les `pieces` puis les pièces de chaque
 *  exemplaire d'objet (`piecesDeLObjet`), lus sous `cat`. L'issue va à l'élément qui la porte la seconde fois. Rend les
 *  pièces portées. */
function refuserLesPortesDeuxFois(v: unknown, ctx: z.RefinementCtx, cat: Catalogue): ReadonlySet<string> {
  const e = v as Pick<ChampsDuPreset, 'tenue' | 'pieces' | 'objets' | 'prises'>;
  const pieces = new Map<string, string>();
  const tenus = new Map<string, string>();
  const deuxFois = (path: Chemin, id: string, deja: string) => ctx.addIssue({ code: 'custom', path, message: `« ${id} » est porté deux fois : déjà par ${deja}.` });
  const porter = (ids: readonly string[], path: Chemin, par: string) => {
    for (const id of ids) {
      const deja = pieces.get(id);
      if (deja === undefined) pieces.set(id, par);
      else deuxFois(path, id, deja);
    }
  };
  const ensemble = (habille: HabilleDEnsemble) => ensembleDe(habille, cat)?.pieces ?? [];
  if (e.tenue) porter(ensemble({ id: e.tenue.id, type: 'tenue' }), ['tenue'], `l’ensemble de la tenue « ${e.tenue.id} »`);
  (e.pieces ?? []).forEach((id, i) => porter([id], ['pieces', i], `pieces[${i}]`));
  const portes: [Chemin, string, string | undefined][] = [
    ...Object.entries(e.prises ?? {}).map(([main, tenu]): [Chemin, string, string] => [['prises', main], tenu.id, `la prise ${main}`]),
    ...(e.objets ?? []).map((id, i): [Chemin, string, undefined] => [['objets', i], id, undefined]),
  ];
  for (const [path, id, prise] of portes) {
    const deja = tenus.get(id);
    if (deja !== undefined) {
      deuxFois(path, id, deja);
      continue;
    }
    if (prise !== undefined) tenus.set(id, prise);
    porter(piecesDeLObjet(id, undefined, cat), path, `l’objet « ${id} »`);
  }
  return new Set(pieces.keys());
}

/** Chaque clé de `rangementsObjets` est un des `objets` : un objet tenu ou absent ne se range pas. */
function rangerSesObjets(v: unknown, ctx: z.RefinementCtx): void {
  const e = v as Pick<ChampsDuPreset, 'objets' | 'rangementsObjets'>;
  const portes = new Set<string>(e.objets ?? []);
  for (const id of Object.keys(e.rangementsObjets ?? {}))
    if (!portes.has(id)) ctx.addIssue({ code: 'custom', path: ['rangementsObjets', id], message: `« ${id} » se range sans être un des objets portés.` });
}

/** Les règles d'un preset, sous le catalogue de la fenêtre de parse (`catalogueLu`). */
const affiner = (lire: LecturesDuRaffinement) => {
  const cat = lire.catalogueLu('gardeRobe', 'trapping');
  return (v: unknown, ctx: z.RefinementCtx): void => {
    const portees = refuserLesPortesDeuxFois(v, ctx, cat());
    const { variantesPieces } = v as Pick<ChampsDuPreset, 'variantesPieces'>;
    for (const piece of Object.keys(variantesPieces ?? {}))
      if (!portees.has(piece)) ctx.addIssue({ code: 'custom', path: ['variantesPieces', piece], message: `« ${piece} » prend une variante sans être une des pièces portées.` });
    varierSesPieces(variantesPieces, (id) => varianteDePiece(id, cat())?.piece.id, ctx);
    rangerSesObjets(v, ctx);
  };
};

/** L'entrée sans son enveloppe (`CLES_ENVELOPPE`), règles comprises. */
const champsDeComposition = nommerChamps(z.strictObject(champs), metaDesChampsDuPreset);
export const compositionSchema = affinerAvecCatalogues(champsDeComposition, affiner);
export const coiffureEtPiecesSchema = affinerAvecCatalogues(nommerChamps(
  champsDeComposition.pick({ coiffure: true, pieces: true, variantesPieces: true }),
  { coiffure: metaDesChampsDuPreset.coiffure, pieces: metaDesChampsDuPreset.pieces, variantesPieces: metaDesChampsDuPreset.variantesPieces },
), affiner);
export const surchargesDEmblemesSchema = z.record(z.string(), emblemeSchema.nullable());

const doc = document(
  'presets-de-personnage',
  famille,
  champs,
  metaDesChampsDuPreset,
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          'presets de personnage entier des éléments 3D (art, pas règle) — aucune catégorie du Codex ne l’expose, aucun écran ne l’écrit : ils s’éditent au fichier `src/data/presets-de-personnage.json`',
      },
    },
    edit: { none: 'presets de personnage entier, édités au fichier `src/data/presets-de-personnage.json` — aucun écran ne l’écrit', dataset: 'presetsDePersonnage' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => affinerAvecCatalogues(entree, affiner),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

