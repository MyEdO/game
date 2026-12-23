/** Ce que le bord fait à la jauge du Moral d'équipage. MDG 14 l.133-179 */
import { z } from 'zod';
import { entreeDe } from '../catalogue/catalogue';
import { document } from '../grammaire/document';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { refuserLAutrePorteur, refuserLeFacteurInconnu } from '../grammaire/jauge';
import { circonstanceSchema, paieSchema } from '../grammaire/moralDuBord';
import { affinerAvecCatalogues, ref } from '../grammaire/ref';

export const file = 'crew-morale.json';
export const famille = 'config';

const doc = document(
  'crew-morale',
  famille,
  {
    jauge: ref('jauge'),
    paies: listeSansCle(z.array(paieSchema)),
    circonstances: listeSansCle(z.array(circonstanceSchema)),
  },
  {
    jauge: { label: 'Jauge du Moral', hint: 'La jauge de navire à recalcul périodique que ces paies et ces constats déplacent' },
    paies: { label: 'Paies', hint: 'Les choix de paie du Conseil de bord : leur facteur, et ce qu’ils coûtent en multiple de la solde régulière' },
    circonstances: { label: 'Constats du bord', hint: 'Ce que le jeu constate à bord, et le facteur que chaque constat note' },
  },
  {
    codex: { keys: ['crewMorale'] },
    edit: { object: 'unique' },
  },
  {
    affinerEntree: (entree) => affinerAvecCatalogues(entree, (lire) => {
      const cat = lire.catalogueLu('jauge');
      return (v, ctx) => {
        const { jauge, paies, circonstances } = v as { jauge: { id: string }; paies: { facteur: { id: string } }[]; circonstances: { facteur: { id: string } }[] };
        const portee = entreeDe('jauges', jauge.id, cat());
        refuserLAutrePorteur(jauge.id, 'navire', cat(), ctx, ['jauge', 'id']);
        if (portee && !portee.cadence) ctx.addIssue({ code: 'custom', path: ['jauge', 'id'], message: `« ${portee.label} » n’a pas de recalcul périodique.` });
        paies.forEach((p, i) => refuserLeFacteurInconnu(jauge.id, p.facteur.id, cat(), ctx, ['paies', i, 'facteur', 'id']));
        circonstances.forEach((c, i) => refuserLeFacteurInconnu(jauge.id, c.facteur.id, cat(), ctx, ['circonstances', i, 'facteur', 'id']));
      };
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
