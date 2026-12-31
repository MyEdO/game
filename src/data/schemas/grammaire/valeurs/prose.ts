import { nommerChamps } from '../meta';
import { z } from 'zod';
import { idDe } from '../ref';
import { marquerProduit, produitDe } from '../interne/produits';
import { MAX_FRAGMENTS, estGraphieDeChapitre } from '../../source/decoupe';
import { fragmentBlocsSchema } from './source';

/**
 * FRAGMENT DE CELLULE : une case de table, adressée par clé de LIGNE × nom de COLONNE (`colonnesDe`, `decoupe.ts`), jamais
 * par le rang d'une colonne à en-tête, qu'une ré-extraction déplacerait. `row`/`col` sont des CHAÎNES : la clé de ligne d'une
 * table de d100 (`01-10`) n'est pas un nombre. `table` : `TableDeSection.cle` (`decoupe.ts`).
 */
export const fragmentCelluleSchema = nommerChamps(z.strictObject({
  kind: z.literal('cellule'),
  sec: z.string(),
  secOcc: z.number().int().min(1),
  row: z.string().min(1),
  col: z.string().min(1),
  table: z.string().regex(/#\d+$/).optional(),
  sum: z.string().regex(/^[0-9a-f]{16}$/),
}), { kind: { label: "type" }, sec: { label: "section", texte: { regime: 'technique', usage: 'ancre de la section du livre' } }, secOcc: { label: "occurrence de section" }, row: { label: "ligne", texte: { regime: 'technique', usage: 'clé de ligne de la table' } }, col: { label: "colonne", texte: { regime: 'technique', usage: 'en-tête de colonne de la table, son rang (#2) sans en-tête imprimé' } }, table: { label: "table", texte: { regime: 'technique', usage: 'clé de la table dans sa section' } }, sum: { label: "empreinte", texte: { regime: 'technique', usage: 'empreinte du texte adressé' } } }, { label: 'Cellule de table' });

/**
 * Nombre de fragments qu'une adresse doit porter pour ADRESSER quelque chose. En dessous, il n'y a
 * pas d'adresse : il y a un livre choisi, et un passage encore à désigner. SEUIL UNIQUE — le schéma
 * `descRefSchema` le pose (`.min`), et `adresseUnPassage` le lit : l'écran et le disque tranchent pareil.
 */
export const MIN_FRAGMENTS = 1;

/**
 * L'adresse portée par une entrée DÉSIGNE-t-elle effectivement un passage ? C'est la définition
 * d'une adresse COMPLÈTE côté écran : en cours de composition (`{ book, ch: '', parts: [] }`, ce que
 * `DescRefField` rend dès le choix du livre), l'adresse ne résout rien — la prose appartient encore à
 * l'auteur. Accepte de l'`unknown` : l'appelant édite des objets de donnée non typés (`estDerive`,
 * `src/noyau/codex/editFields.ts`).
 */
export function adresseUnPassage(ref: unknown): boolean {
  const parts = (ref as { parts?: unknown } | null | undefined)?.parts;
  return Array.isArray(parts) && parts.length >= MIN_FRAGMENTS;
}

/** Genres de fragment d'une adresse : le `kind` de `fragmentBlocsSchema` et de `fragmentCelluleSchema`. */
export const GENRES_DE_FRAGMENT = [fragmentBlocsSchema.shape.kind.value, fragmentCelluleSchema.shape.kind.value] as const;
/** Un genre de fragment. */
export type GenreDeFragment = (typeof GENRES_DE_FRAGMENT)[number];

/**
 * ADRESSE DE PROSE (#1389, épique #1388 §2.2) — ce qu'une entrée porte À LA PLACE de la prose
 * recopiée du livre : le livre, le chapitre, et jusqu'à `MAX_FRAGMENTS` fragments d'un même chapitre.
 *
 * Les verrous sont STRUCTURELS : un seul chapitre par construction (`ch` est à la racine), au plus
 * `MAX_FRAGMENTS` fragments (un montage plus long n'est plus une citation mais une réécriture), et
 * chaque fragment porte son empreinte `sum` — sans elle, une ré-extraction du livre changerait le texte
 * rendu en silence. Les verrous de COHÉRENCE (exclusivité avec `desc`, résolubilité du livre,
 * accord avec `source`) vivent dans `grammaire/prose.ts`, avec le champ qui les porte.
 *
 * PARAMÈTRE `fragmentsAdmis` : les genres de fragment que les adresses d'un document admettent (défaut :
 * tous, `GENRES_DE_FRAGMENT`). Un document le déclare par `options.fragmentsAdmis` (`document.ts`).
 */
export function descRefSchemaDe(fragmentsAdmis: readonly GenreDeFragment[] = GENRES_DE_FRAGMENT) {
  return marquerProduit(nommerChamps(z
    .strictObject({
      book: idDe('book', undefined, { nue: true }),
      /** Numéro de chapitre dans la GRAPHIE de son fichier d'extraction (`07`, `21`, `105`), jugée par
       *  le prédicat de sa maison (`estGraphieDeChapitre`, `src/data/schemas/source/decoupe.ts`) : des
       *  chiffres, deux au minimum, et un numéro de chapitre — `00` désigne l'index. La largeur JUSTE
       *  pour le livre se juge contre le disque, là où le livre est connu
       *  (`src/data/prose-resolution.test.ts`, volet F). */
      ch: z.string().refine(estGraphieDeChapitre, {
        message: 'adresse de prose : `ch` est la graphie d’un numéro de CHAPITRE — des chiffres, deux au minimum, et pas `00` (l’index n’est pas un chapitre).',
      }),
      parts: z.array(z.discriminatedUnion('kind', [fragmentBlocsSchema, fragmentCelluleSchema])).min(MIN_FRAGMENTS).max(MAX_FRAGMENTS),
    })
    .superRefine((v, ctx) => {
      v.parts.forEach((p, i) => {
        if (!fragmentsAdmis.includes(p.kind)) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'kind'],
            message: `adresse de prose : fragment \`${p.kind}\` non admis par ce document (admis : ${fragmentsAdmis.join(', ')}).`,
          });
        }
        if (p.kind !== 'blocs') return;
        if ((p.finSec == null) !== (p.finSecOcc == null)) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, p.finSec == null ? 'finSec' : 'finSecOcc'],
            message: 'adresse de prose : `finSec` et `finSecOcc` désignent ensemble la section de fin — l’un ne va pas sans l’autre.',
          });
        } else if (p.finSec === p.sec && p.finSecOcc === p.secOcc) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'finSec'],
            message: 'adresse de prose : la section de fin est celle du départ — elle ne s’écrit pas (forme canonique unique).',
          });
        } else if (p.finSec == null && p.b1 < p.b0) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'b1'],
            message: `adresse de prose : bornes inversées (\`b1\` ${p.b1} < \`b0\` ${p.b0}) — un fragment de blocs est une suite contiguë.`,
          });
        }
      });
    }), { book: { label: "livre", texte: { regime: 'technique', usage: 'id du livre de l’adresse de prose' } }, ch: { label: "chapitre", texte: { regime: 'technique', usage: 'adresse du chapitre extrait' } }, parts: { label: "parties" } }), 'descRefSchemaDe', 'descRef');
}

/** L'adresse de prose qui admet tous les genres de fragment (`descRefSchemaDe`). */
export const descRefSchema = descRefSchemaDe();

/** Vue TS de `descRefSchema` — la MÊME forme que `DescRef` du parseur (`src/data/schemas/source/decoupe.ts`). */
export type DescRef = z.infer<typeof descRefSchema>;

/** Le nœud `noeud` est-il une adresse de prose (`descRefSchemaDe`), quels que soient les genres de fragment qu'il admet ? */
export const estAdresseDeProse = (noeud: unknown): boolean => produitDe(noeud)?.fabrique === 'descRefSchemaDe';
