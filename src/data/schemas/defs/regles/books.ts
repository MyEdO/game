/**
 * Schéma de `books.json` — SOURCE UNIQUE des acronymes de livres (ref #585) :
 * `abbr` est l'UNIQUE champ d'acronyme (affichage Compendium ET Atlas RAW), sans doublon `abr`.
 * `id` = relation id-pure vers `source.book` (migration `21aa4881`). `dir` = chemin d'extraction
 * `Source/…` des livres couverts par l'Atlas RAW ; absent des autres. `BOOKS` de
 * `scripts/raw/_lib.mjs` DÉRIVE de `books.json` (filtre les entrées `dir`, ORDRE DU FICHIER), sans
 * liste en dur à synchroniser. `language`/`folder` sont typés nullable par l'interface mais
 * toujours renseignés (string) sur toutes les entrées observées ; `desc` est le seul champ
 * réellement null.
 *
 * `desc` (clé d'ENVELOPPE) porte ici un HTML de présentation (bibliographie) — hors du périmètre
 * `<Prose>` : ce n'est pas un texte de règle copié/collé verbatim d'un livre, mais une notice
 * éditoriale du dataset lui-même.
 *
 * SANS PROVENANCE : `books` est inscrit à `SANS_LIVRE_DEFINITIF` — un livre ne se cite pas lui-même.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { coeurSchema, enumNomme } from '../../grammaire/valeurs/enums';
import { cle } from '../../source/renvoi';

/**
 * TENEUR d'un livre : ce que ses chapitres NON couverts par une fiche contiennent réellement.
 * Absente = livre de RÈGLES (tout chapitre non couvert est un candidat trou). Lue par
 * `scripts/raw/_lib.mjs#teneurDe` — `coverage.mjs` en dérive sa ventilation sans nommer un livre.
 */
export const teneurSchema = enumNomme(
  { scenario: 'Campagne pure', mixte: 'Compagnon mixte' },
  {
    scenario: 'Aucune règle propre : une section vide y est du bruit de campagne',
    mixte: 'Chapitres de scénario ET de règles : une section vide peut cacher une règle',
  },
);

export const file = 'books.json';
export const famille = 'entite';

const doc = document(
  'books',
  famille,
  {
    abbr: z.string().min(1),
    /** Chemin d'extraction `Source/…` — présent sur les livres couverts par l'Atlas RAW. */
    dir: z.string().nullable().optional(),
    /** Nom du fichier PDF officiel du livre sous `Source/` — résolu dans l'arbre principal par
     *  `scripts/raw/_lib.mjs#pdfDe`, seule construction d'un chemin de PDF de livre (#1739). */
    pdf: z.string().endsWith('.pdf').nullable().optional(),
    language: z.string().nullable(),
    /** Corps de règles dont ce livre est le CŒUR (`coeurSchema`), absent d'un supplément : `scripts/raw/_lib.mjs#coeurDe`
     *  le lit par `abbr` et `reconcile.mjs` en dérive son régime sans une ligne par livre. `nullable` comme ses voisins
     *  éditables de ce def (`dir`, `pdf`) : l'atelier du Compendium émet `null` quand on VIDE un champ, et retirer un
     *  cœur est un geste d'auteur. */
    coeur: coeurSchema.nullable().optional(),
    /** Teneur des chapitres non couverts par une fiche — absente = livre de RÈGLES. */
    teneur: teneurSchema.nullable().optional(),
    /** Niveau de heading qui porte les SUJETS de ce livre ; absent = 2 (`niveauDeSectionDe`). */
    niveauDeSection: z.number().int().min(2).max(6).nullable().optional(),
    /** Titres et sigles sous lesquels un livre VO cite ce livre, relevés au corpus : `titresCitesPar`
     *  (`src/data/schemas/source/renvoi.ts`) en tire le livre visé par un « page N ». Un titre désigne UN livre. */
    titresCites: z.array(z.string().min(1)).min(1).nullable().optional(),
    folder: z.string().nullable(),
    /** Livre sans folio imprimé (livre d'un projet de jeu) : ses réfs de source n'ont pas de `page` (`sourceRefSchema`). */
    sansFolio: z.literal(true).optional(),
  },
  {
    abbr: { label: 'Acronyme', hint: 'Acronyme d’affichage du livre (Compendium et Atlas RAW)' },
    dir: { label: 'Dossier d’extraction (Atlas)', hint: 'Chemin `Source/…` du livre, pour les livres couverts par l’Atlas RAW' },
    pdf: { label: 'PDF du livre', hint: 'Nom du fichier PDF officiel sous `Source/`, extension comprise ; vide = aucun PDF déclaré' },
    language: { label: 'Langue', hint: 'Langue de l’édition (VF/VO)' },
    coeur: { label: 'Cœur de règles', hint: 'Corps de règles dont ce livre est le cœur ; vide pour un supplément' },
    teneur: { label: 'Teneur', hint: 'Ce que contiennent les chapitres non couverts par une fiche ; vide = livre de règles' },
    niveauDeSection: { label: 'Niveau de section', hint: 'Niveau de heading qui porte les sujets de ce livre (2 à 6) ; vide = 2' },
    titresCites: { label: 'Titres cités', hint: 'Titres et sigles sous lesquels un livre anglais cite ce livre ; un titre ne désigne qu’un livre' },
    folder: { label: 'Rayon de classement', hint: 'Catégorie de rangement du livre (Livre de Règle, Cadre de campagne…) — le RAYON de bibliothèque, jamais la teneur' },
    sansFolio: { label: 'Sans folio', hint: 'Livre sans folio imprimé : ses sources se citent sans page' },
  },
  {
    codex: { keys: ['books'] },
    edit: { dataset: 'books' },
  },
  {
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const porteurs = new Map<string, string>();
        for (const b of v as { id: string; titresCites?: string[] | null }[]) {
          for (const titre of b.titresCites ?? []) {
            const autre = porteurs.get(cle(titre));
            if (autre !== undefined && autre !== b.id) {
              ctx.addIssue({ code: 'custom', path: [], message: `books.json : le titre cité « ${titre} » désigne deux livres, « ${autre} » et « ${b.id} ».` });
            }
            porteurs.set(cle(titre), b.id);
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
