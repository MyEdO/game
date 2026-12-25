/** Schéma de `tables-de-coque.json` — où un coup porte sur une coque, et ce qui vaut pour tous ses Critiques :
 *  MDG 13 l.571-584, l.656-668, l.678-688 ; MSRC 07 l.48-74. */
import type { z } from 'zod';
import { critiqueSurBlessuresSchema } from '../grammaire/critiqueSurBlessures';
import { document } from '../grammaire/document';
import { executeesDe, refuserLesDes } from '../grammaire/mecanique';
import { ecartsDeCouverture, enumNomme } from '../grammaire/valeurs';
import { affinerAvecCatalogues, ref } from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';
import { tablesDeChuteSchema, tirageDeCoqueSchema } from '../grammaire/localisation';

export const file = 'tables-de-coque.json';
export const famille = 'entite';

const doc = document(
  'tables-de-coque',
  famille,
  {
    tirage: tirageDeCoqueSchema.optional(),
    /** MDG 13 l.584, l.702 ; MSRC 07 l.70, l.101 */
    parDefaut: ref('localisationDeCoque').optional(),
    /** MDG 13 l.656 ; MSRC 07 l.74 ; EDOC 07 l.334 */
    critiqueAZero: enumNomme({ toutCoup: 'Tout coup à 0 Blessure', depassement: 'Le coup qui dépasse les Blessures restantes' }),
    /** EW 19 l.124 */
    critiqueSurBlessures: critiqueSurBlessuresSchema.optional(),
    /** EW 19 l.122 */
    etatAZero: ref('etat').optional(),
    /** MDG 13 l.664-668 */
    shrapnelHit: executeesDe().optional(),
    /** MDG 13 l.678-688 */
    tablesDeChute: tablesDeChuteSchema.optional(),
  },
  {
    tirage: { label: 'Tirage de la localisation', hint: 'Où porte un coup, au dé à cent faces, selon la propulsion du véhicule ou en une seule colonne ; vide : aucun coup ne se localise' },
    parDefaut: { label: 'Localisation par défaut', hint: 'Celle qui encaisse le coup à l’équipage quand aucun marin n’est exposé, et le Critique que rien ne localise' },
    critiqueAZero: { label: 'Critique à 0 Blessure', hint: 'Le coup qui cause une Blessure critique sur une coque à bout de Blessures' },
    critiqueSurBlessures: { label: 'Critique selon les Blessures', hint: 'Les Blessures d’une seule attaque qui causent ou permettent un Critique ; vide : tout Critique compte, aucune perte n’en cause' },
    etatAZero: { label: 'État à 0 Blessure', hint: 'L’État que prend la coque réduite à 0 Blessure : plus de marche, plus de tir, plus de réserve ni de Critique ; vide : aucun' },
    shrapnelHit: { label: 'Éclats', hint: 'Effets posés sur les occupants touchés par les éclats' },
    tablesDeChute: { label: 'Tables de hauteur de chute', hint: 'Hauteur dont tombe un membre d’équipage, par Taille de bateau et par présence à bord' },
  },
  {
    codex: { keys: ['tablesDeCoque'] },
    edit: { dataset: 'tablesDeCoque' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => affinerAvecCatalogues(entree.superRefine((v, ctx) => {
      const { id, tirage, parDefaut, shrapnelHit } = v as { id: string; tirage?: z.output<typeof tirageDeCoqueSchema>; parDefaut?: { id: string }; shrapnelHit?: unknown[] };
      refuserLesDes(shrapnelHit, ctx, 'shrapnelHit');
      if (!tirage) return;
      if (!parDefaut) ctx.addIssue({ code: 'custom', path: ['parDefaut'], message: `${id} : un tirage sans localisation par défaut` });
      const ecarts = ecartsDeCouverture<{ min: number; max: number }>(tirage.entries, 1, 100, (r) => `la rangée ${r.min}-${r.max}`);
      if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['tirage', 'entries'], message: `${file} › ${id} : les rangées ne couvrent pas le d100 d'un seul tenant — ${ecarts.join(' ; ')}.` });
    }), (lire) => {
      const cat = lire.catalogueLu('localisationDeCoque');
      return (v, ctx) => {
        const { id, parDefaut } = v as { id: string; parDefaut?: { id: string } };
        if (entreeDe('localisationsDeCoque', parDefaut?.id, cat())?.frappeEquipage) ctx.addIssue({ code: 'custom', path: ['parDefaut'], message: `${id} : la localisation par défaut frappe l’équipage` });
      };
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
