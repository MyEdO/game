/**
 * Schéma de `affaires-de-ville.json` — les AFFAIRES d'une ville (MyEdO/game#7769) : ce qui en fait naître une, le temps qu'a son
 * gouvernement pour la trancher, ses issues, et celle qui vaut sans décision. Toute ville gouvernée y puise
 * (`noyau/affairesDeVille.ts`). EERC 102 ; EERC 108 l.5-39 ; EDOC 05 l.238-240
 */
import { z } from 'zod';
import { ISSUES_DE_L_AFFAIRE, issuesDAffaireSchema, naissanceDAffaireSchema } from '../../grammaire/affaire-de-ville';
import { ouvrirPortees } from '../../grammaire/collection-cle';
import { document } from '../../grammaire/document';
import { ref } from '../../grammaire/ref';

export const file = 'affaires-de-ville.json';
export const famille = 'entite';

const doc = document(
  'affaires-de-ville',
  famille,
  {
    quand: naissanceDAffaireSchema.optional(),
    delai: z.number().int().min(0),
    repos: z.number().int().min(0),
    issues: issuesDAffaireSchema,
    sinon: ref(ISSUES_DE_L_AFFAIRE),
  },
  {
    quand: { label: 'Naît quand', hint: 'Vide : elle ne vient au conseil que si un élu la propose' },
    delai: { label: 'Délai (jours)', hint: 'Le temps qu’a la ville pour la trancher' },
    repos: { label: 'Repos (jours)', hint: 'Le temps avant qu’elle ne puisse renaître' },
    issues: { label: 'Issues' },
    sinon: { label: 'Sans décision', hint: 'L’issue qui vaut quand personne ne l’emporte' },
  },
  {
    codex: { keys: ['affairesDeVille'] },
    edit: { dataset: 'affairesDeVille' },
  },
  {
    affinerEntree: (entree) => ouvrirPortees(entree.superRefine((valeur, ctx) => {
      const { issues, sinon } = valeur as unknown as { issues: z.output<typeof issuesDAffaireSchema>; sinon: { id: string } };
      if (issues.find((i) => i.id === sinon.id)?.coute !== undefined)
        ctx.addIssue({ code: 'custom', path: ['sinon'], message: 'L’issue qui vaut sans décision ne coûte rien : la ville doit toujours pouvoir la prendre.' });
    }), [ISSUES_DE_L_AFFAIRE]),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
