/**
 * Schéma de `trains-de-vie.json` : ce qui meuble une maison que personne n'a décrite, pièce par pièce, et comment ses niveaux se
 * coupent en pièces (`trainDOffice`, `decoupeDOffice`, `src/noyau/monde/batiment/trainsDeVie.ts`) ; les genres de maison qui le
 * suivent, et ce qu'un logis y tient devant sa porte (`src/noyau/edition/habillageDesMaisons.ts`). MyEdO/game#8127
 */
import { z } from 'zod';
import { genreDeMaisonSchema } from '../../grammaire/bati';
import { listeCle } from '../../grammaire/collection-cle';
import { document } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { libelleDeValeur, nommerChamps } from '../../grammaire/meta';
import { ref, refs } from '../../grammaire/ref';

export const file = 'trains-de-vie.json';
export const famille = 'entite';

const part = z.number().min(0).max(1);

/** Un besoin d'une pièce. */
const besoinSchema = nommerChamps(z.strictObject({
  choix: refs('prop', { min: 1 }),
  auSol: z.literal(true).optional(),
  autour: z.number().int().min(1).optional(),
  une: z.literal(true).optional(),
}), {
  choix: { label: 'Décor', hint: 'Tiré parmi eux' },
  auSol: { label: 'N’importe où', hint: 'Et de tout cap ; sinon, contre un mur' },
  autour: { label: 'Autour du précédent', hint: 'Combien s’en posent au bord du dernier meuble, tournés vers lui' },
  une: { label: 'Une fois par pièce', hint: 'Si grande soit-elle' },
});
const besoinsSchema = listeSansCle(z.array(besoinSchema).min(1));

const doc = document(
  'trains-de-vie',
  famille,
  {
    part: z.number().positive().max(1),
    parTeteM2: z.number().positive().optional(),
    foyerM2: z.number().positive().optional(),
    genres: listeCle(nommerChamps(z.strictObject({ genre: genreDeMaisonSchema, devant: refs('prop', { min: 1 }).optional(), paire: ref('prop').optional() })
      .refine((g) => g.devant || !g.paire, { path: ['paire'], error: 'Un logis qui ne tient rien devant sa porte ne l’encadre pas.' }), {
      genre: { label: 'Genre de maison' },
      devant: { label: 'Devant un logis', hint: 'Vide : l’habillage laisse ces maisons telles quelles' },
      paire: { label: 'De part et d’autre de la porte' },
    }), 'genre').optional(),
    decoupe: nommerChamps(z.strictObject({ aire: z.number().positive(), relevees: part, planches: part, sansPorte: part }), {
      aire: { label: 'Aire d’une pièce (m²)', hint: 'Celle où elle tend' },
      relevees: { label: 'Planchers relevés', hint: 'La part des pièces, de 0 à 1' },
      planches: { label: 'Cloisons de planches', hint: 'La part des cloisons, de 0 à 1' },
      sansPorte: { label: 'Baies sans porte', hint: 'La part des baies, de 0 à 1' },
    }),
    besoins: nommerChamps(z.strictObject({ rez: besoinsSchema, arriere: besoinsSchema.optional(), etage: besoinsSchema, comble: besoinsSchema }), {
      rez: { label: 'Rez-de-chaussée' },
      arriere: { label: 'Arrière du rez-de-chaussée', hint: 'Là où la rue n’entre pas ; vide, comme le rez-de-chaussée' },
      etage: { label: 'Étages' },
      comble: { label: 'Comble' },
    }),
  },
  {
    part: { label: 'Part meublée', hint: 'La part du sol d’une pièce que ses meubles couvrent au plus, de 0 à 1' },
    parTeteM2: { label: 'Sol d’une personne (m²)', hint: 'Combien y vivent s’en déduit ; vide, nul n’y habite' },
    foyerM2: { label: 'Sol d’un foyer (m²)', hint: 'Une maison à étages qui en tient deux se partage ; vide, elle est à un seul' },
    genres: { label: 'Genres de maison', hint: 'Les maisons qui le suivent, sauf métier contraire' },
    decoupe: { label: 'Découpe en pièces' },
    besoins: { label: 'Meubles', hint: 'Dans l’ordre où ils se posent' },
  },
  {
    codex: { keys: ['trainsDeVie'] },
    edit: { dataset: 'trainsDeVie' },
  },
  {
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const suivis = (v as { genres?: { genre: string }[] }[]).flatMap((t) => t.genres ?? []).map((g) => g.genre);
      const fautifs = genreDeMaisonSchema.options.filter((g) => suivis.filter((s) => s === g).length !== 1);
      if (fautifs.length) ctx.addIssue({ code: 'custom', message: `${file} : chaque genre de maison suit un train de vie, et un seul ; à revoir : ${fautifs.map((g) => libelleDeValeur(genreDeMaisonSchema, g)).join(', ')}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
