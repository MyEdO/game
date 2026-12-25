import { z } from 'zod';
import { document } from '../grammaire/document';
import { metaDesChamps } from '../grammaire/meta';
import { affinerAvecCatalogues, ref } from '../grammaire/ref';
import { consequenceDeManiementSchema } from '../grammaire/reference';
import { availabilitySchema, familleDEnginSchema, moneySchema } from '../grammaire/valeurs';
import { champsDesVues, metaDesVues, refuserLesVues } from '../grammaire/vues';
import { categorieDArmeSchema, lireLesGroupesDeSiege, profilDArmeDeCatalogueSchema } from './trappings';

export const file = 'siege-engines.json';
export const famille = 'entite';

const doc = document(
  'siege-engines',
  famille,
  {
    ...profilDArmeDeCatalogueSchema.shape,
    categorie: categorieDArmeSchema,
    subType: ref('weaponGroup'),
    weaponGroup: ref('weaponGroup').optional(),
    siegeFootprint: z.number().optional(),
    /** La famille qu'une règle lit (`removeShipPoste`). MDG 12 l.385, l.393 */
    famille: familleDEnginSchema.optional(),
    /** DPG 27 l.7 */
    malusParServant: z.literal(true).optional(),
    /** DPG 27 l.115 */
    largage: z.literal(true).optional(),
    /** DPG 27 l.117 */
    rebond: consequenceDeManiementSchema.optional(),
    enc: z.number().optional(),
    availability: availabilitySchema,
    price: moneySchema,
    /** Le dessin de l'engin entier, que l'hôte 2D pose sur le plateau. MyEdO/game#6522 */
    ...champsDesVues,
  },
  {
    ...metaDesChamps(profilDArmeDeCatalogueSchema, { exigees: true }),
    categorie: { label: 'Catégorie' },
    subType: { label: 'Sous-type', inverseCodex: true },
    weaponGroup: {
      label: 'Groupe d’armes',
      hint: 'Groupe d’armes régissant cette arme (Qualités communes, Spécialisation de Groupe)',
    },
    siegeFootprint: { label: 'Empreinte au sol' },
    famille: { label: 'Famille' },
    malusParServant: { label: 'Malus par servant manquant', hint: 'Chaque servant qui manque, ou sans la Compétence de la pièce, pèse sur le tir' },
    largage: { label: 'Largage', hint: 'La pièce tombe sous l’appareil en vol, ou là où il est passé pendant ce Round ; sa Portée se mesure en hauteur' },
    rebond: { label: 'Rebond', hint: 'La munition explose une seconde fois, au point d’une nouvelle Dispersion, l’arme ainsi modifiée' },
    enc: { label: 'Encombrement' },
    availability: { label: 'Disponibilité' },
    price: { label: 'Prix' },
    ...metaDesVues,
  },
  {
    codex: { keys: ['siegeEngines', 'massBattleWarMachines'] },
    edit: { dataset: 'siegeEngines' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const estGroupeDeSiege = lireLesGroupesDeSiege(lire);
        return (v, ctx) => {
          const { subType, qualities, siegeFootprint } = v as z.output<typeof profilDArmeDeCatalogueSchema> & { subType: { id: string }; siegeFootprint?: number };
          refuserLesVues(v as Parameters<typeof refuserLesVues>[0], siegeFootprint ?? 1, ctx);
          if (!estGroupeDeSiege(subType.id)) {
            ctx.addIssue({ code: 'custom', path: ['subType', 'id'], message: 'Un engin de siège appartient à un Groupe de siège' });
          }
          qualities.forEach((qualite, i) => {
            if ('majoration' in qualite) {
              ctx.addIssue({ code: 'custom', path: ['qualities', i, 'majoration'], message: 'Seule une munition majore la qualité d’une arme' });
            }
          });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
