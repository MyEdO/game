import { nommerChamps } from '../../grammaire/meta';
/**
 * Familles du stock marchand dans l'ordre d'affichage de l'étal (`marchandEnVue.ts`).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { uniteAchetableSchema } from '../../grammaire/offreDuMarchand';
import { trappingCategorieSchema } from '../../grammaire/valeurs/recolte';
import { pluriel } from '../../../../i18n';

export const file = 'merchantFamilies.json';
export const famille = 'entite';

const doc = document(
  'merchantFamilies',
  famille,
  {
    /** Le nom de la famille sur l'onglet de l'étal, quand le sien y est trop long. */
    nomCourt: z.string().optional(),
    match: nommerChamps(z.strictObject({
      /** CATÉGORIE de catalogue classée par cette famille (`TrappingData.categorie`). */
      categorie: trappingCategorieSchema.optional(),
      shield: z.boolean().optional(),
      unites: z.array(uniteAchetableSchema).min(1).optional(),
    }), {
      categorie: { label: 'catégorie' },
      shield: { label: 'bouclier' },
      unites: { label: 'unités' },
    }),
  },
  {
    nomCourt: { label: 'Nom sur l’onglet', texte: { regime: 'designation' } },
    match: { label: 'Critère de rattachement', hint: 'Condition qui range un objet dans cette famille de présentation' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          "classement des articles dans l'étal marchand par famille — vocabulaire d'application.",
      },
    },
    edit: { none: 'aucune catégorie Codex ne l’expose, donc aucun formulaire d’atelier ne l’édite' },
  },
  // `familleDeLArticle` (`src/noyau/marchandEnVue.ts`).
  {
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const familles = v as { id: string; match: { categorie?: string; shield?: boolean; unites?: string[] } }[];
        const replis = familles.filter((f) => !f.match.categorie && !f.match.shield && !f.match.unites).map((f) => f.id);
        if (replis.length !== 1)
          ctx.addIssue({ code: 'custom', path: [], message: `merchantFamilies.json : EXACTEMENT UNE famille de repli (\`match\` vide) — ${replis.length} mesurée${pluriel(replis.length)}${replis.length ? ` : ${replis.join(', ')}` : ''}.` });
        const boucliers = familles.filter((f) => f.match.shield).map((f) => f.id);
        if (boucliers.length > 1)
          ctx.addIssue({ code: 'custom', path: [], message: `merchantFamilies.json : AU PLUS UNE famille \`match.shield\` — ${boucliers.length} mesurées : ${boucliers.join(', ')}.` });
        const uneSeuleFamille = (nom: string, valeurs: (m: (typeof familles)[number]['match']) => readonly string[]) => {
          const porteurs = new Map<string, string[]>();
          for (const f of familles) for (const x of valeurs(f.match)) porteurs.set(x, [...(porteurs.get(x) ?? []), f.id]);
          for (const [x, ids] of porteurs)
            if (ids.length > 1) ctx.addIssue({ code: 'custom', path: [], message: `merchantFamilies.json : ${nom} « ${x} » est classée par ${ids.length} familles (${ids.join(', ')}) — une seule famille chacune.` });
        };
        uneSeuleFamille('la catégorie', (m) => (m.categorie ? [m.categorie] : []));
        uneSeuleFamille('l’unité', (m) => m.unites ?? []);
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
