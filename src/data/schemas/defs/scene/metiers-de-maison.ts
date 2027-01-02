/**
 * Schéma de `metiers-de-maison.json` : le métier que dit le nom d'une maison ordinaire, son enseigne, ce qu'il tient devant sa
 * porte et ce qui meuble son dedans. L'ordre des entrées compte : un nom se lit au premier motif qui le dit, et l'entrée sans
 * motif vaut pour les autres (`metierDuNom`, `src/noyau/monde/batiment/trainsDeVie.ts`). MyEdO/game#8127
 */
import { z } from 'zod';
import { fichierEnseigneSchema } from '../../grammaire/bati';
import { document } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { ref, refs } from '../../grammaire/ref';

export const file = 'metiers-de-maison.json';
export const famille = 'entite';

/** Les drapeaux de tout motif. */
export const DRAPEAUX_DU_MOTIF = 'iu';
const seCompile = (motif: string) => { try { return !!new RegExp(motif, DRAPEAUX_DU_MOTIF); } catch { return false; } };
const motif = z.string().min(1).refine(seCompile, { error: 'Ce motif n’est pas une expression régulière valide.' });

const doc = document(
  'metiers-de-maison',
  famille,
  {
    dits: motif.optional(),
    domicile: motif.optional(),
    auLogis: z.literal(true).optional(),
    enseigne: fichierEnseigneSchema.optional(),
    devant: refs('prop', { min: 1 }).optional(),
    dedans: listeSansCle(refs('prop', { min: 1 })).optional(),
    train: ref('trainDeVie').optional(),
    dallage: z.literal(true).optional(),
  },
  {
    dits: { label: 'Motif du nom', hint: 'Expression régulière, sans égard à la casse : une maison dont le nom la contient tient ce métier, le premier de la liste qui convient ; vide, le métier de toute autre maison', texte: { regime: 'technique' } },
    domicile: { label: 'Nom de domicile', hint: 'Expression régulière, sans égard à la casse : une maison dont le nom la contient se loge, quel que soit le métier de qui y habite', texte: { regime: 'technique' } },
    auLogis: { label: 'Même au domicile', hint: 'Son nom l’emporte sur celui d’un domicile' },
    enseigne: { label: 'Enseigne', hint: 'L’image pendue à sa porte ; vide, aucune', texte: { regime: 'technique' } },
    devant: { label: 'Devant la porte', hint: 'Sa pièce maîtresse d’abord' },
    dedans: { label: 'Atelier ou boutique', hint: 'Ce qui meuble le rez-de-chaussée, dans l’ordre ; les autres pièces suivent le train de vie de la rue' },
    train: { label: 'Train de vie', hint: 'Ce qui meuble la maison entière, à la place du train de vie de sa rue' },
    dallage: { label: 'Sol dallé', hint: 'Le sol de qui travaille au feu ou à l’eau' },
  },
  {
    codex: { keys: ['metiersDeMaison'] },
    edit: { dataset: 'metiersDeMaison' },
  },
  {
    affinerEntree: (entree) => entree.refine((m) => !(m.dedans && m.train), { path: ['train'], error: 'Un métier meuble son atelier ou suit un train de vie, pas les deux.' })
      .refine((m) => !(m.dits && m.domicile), { path: ['domicile'], error: 'Seul le métier sans motif dit le nom d’un domicile.' }),
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const sansMotif = (v as { id: string; dits?: string }[]).filter((m) => m.dits === undefined).map((m) => `« ${m.id} »`);
      if (sansMotif.length !== 1) ctx.addIssue({ code: 'custom', message: `${file} : un seul métier se passe de motif, celui des maisons qu’aucun autre ne dit ; ici ${sansMotif.join(', ') || 'aucun'}.` });
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
