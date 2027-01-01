/** Ce que le bord fait à la jauge du Moral d'équipage. MDG 74 l.3-48 */
import { z } from 'zod';
import { entreeDe } from '../../catalogue/catalogue';
import { document } from '../../grammaire/document';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { refuserLeFacteurInconnu } from '../../grammaire/jauge';
import { circonstanceSchema, encadrementSchema, paieSchema } from '../../grammaire/moralDuBord';
import { ref } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';

export const file = 'crew-morale.json';
export const famille = 'config';

const doc = document(
  'crew-morale',
  famille,
  {
    jauge: ref('jauge', undefined, 'navire'),
    paies: listeSansCle(z.array(paieSchema)),
    circonstances: listeSansCle(z.array(circonstanceSchema)),
    encadrement: encadrementSchema,
  },
  {
    jauge: { label: 'Jauge du Moral', hint: 'La jauge de navire à recalcul périodique que ces paies et ces constats déplacent' },
    paies: { label: 'Paies', hint: 'Les choix de paie du Conseil de bord : leur facteur, et ce qu’ils coûtent en multiple de la solde régulière' },
    circonstances: { label: 'Constats du bord', hint: 'Ce que le jeu constate à bord, et le facteur que chaque constat note' },
    encadrement: { label: 'Officiers', hint: 'Ce que le nombre des officiers, rapporté à l’équipage, fait au Moral' },
  },
  {
    codex: { keys: ['crewMorale'] },
    edit: { object: 'unique' },
  },
  {
    affinerEntree: (entree) => affinerAvecCatalogues(entree, (lire) => {
      const cat = lire.catalogueLu('jauge');
      return (v, ctx) => {
        const { jauge, paies, circonstances, encadrement: { paliers } } = v as {
          jauge: { id: string }; paies: { facteur: { id: string } }[]; circonstances: { facteur: { id: string } }[];
          encadrement: { paliers: { min: number | null; max: number | null; facteur?: { id: string } }[] };
        };
        const portee = entreeDe('jauges', jauge.id, cat());
        if (portee && !portee.cadence) ctx.addIssue({ code: 'custom', path: ['jauge', 'id'], message: `« ${portee.label} » n’a pas de recalcul périodique.` });
        paies.forEach((p, i) => refuserLeFacteurInconnu(jauge.id, p.facteur.id, cat(), ctx, ['paies', i, 'facteur', 'id']));
        circonstances.forEach((c, i) => refuserLeFacteurInconnu(jauge.id, c.facteur.id, cat(), ctx, ['circonstances', i, 'facteur', 'id']));
        paliers.forEach((p, i) => {
          if (p.facteur) refuserLeFacteurInconnu(jauge.id, p.facteur.id, cat(), ctx, ['encadrement', 'paliers', i, 'facteur', 'id']);
        });
        const ecarts = ecartsDeCouverture(paliers, 'ouverte', 'ouverte', (p) => `le palier de ${p.min ?? '…'} à ${p.max ?? '…'}`);
        if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['encadrement', 'paliers'], message: `Paliers d’officiers : ${ecarts.join(' ; ')}.` });
      };
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
