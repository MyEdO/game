import { z } from 'zod';
import { document } from '../../grammaire/document';
import { metaDesChamps } from '../../grammaire/meta';
import { ref } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { consequenceDeManiementSchema } from '../../grammaire/reference';
import { availabilitySchema, familleDEnginSchema } from '../../grammaire/valeurs/enums';
import { moneySchema } from '../../grammaire/valeurs/monnaie';
import { champsDesVues, metaDesVues, refuserLesVues } from '../../grammaire/vues';
import { categorieDArmeSchema } from '../../grammaire/valeurs/recolte';
import {
  affinerLesAtoutsAuChoix,
  lireLesGroupesDeSiege,
  profilDArmeDeCatalogueSchema,
} from '../objets/trappings';

export const file = 'siege-engines.json';
export const famille = 'entite';

/** Champs qu'une variante d'engin redéclare. TOS 19 l.34 ; CCF 16 l.7 */
export const VARIANT_RESOLVED_FIELDS = ['source', 'alsoIn', 'descRef', 'range', 'damage', 'qualities', 'qualitesAuChoix', 'degatsSansAtout', 'availability', 'price', 'munitions', 'maison'] as const;

type ProfilDEngin = z.output<typeof profilDArmeDeCatalogueSchema>;

const doc = document(
  'siege-engines',
  famille,
  {
    ...profilDArmeDeCatalogueSchema.shape,
    categorie: categorieDArmeSchema,
    subType: ref('weaponGroup'),
    weaponGroup: ref('weaponGroup').optional(),
    siegeFootprint: z.number().optional(),
    /** La famille qu'une règle lit (`removeShipPoste`). MDG 57 l.21, l.29 */
    famille: familleDEnginSchema.optional(),
    /** EW 19 l.66 */
    manoeuvre: ref('maneuver').optional(),
    /** DPG 27 l.7 */
    malusParServant: z.literal(true).optional(),
    /** DPG 27 l.115 */
    largage: z.literal(true).optional(),
    /** DPG 30 l.115 */
    sousLEau: z.literal(true).optional(),
    /** DPG 27 l.117 */
    rebond: consequenceDeManiementSchema.optional(),
    /** EW 19 l.19 */
    surSonVehicule: z.literal(true).optional(),
    enc: z.number().optional(),
    /** AA 76 l.22-25 ; #1595 */
    carcasse: ref('vehicle'),
    /** TOS 19 l.46 */
    degatsSansAtout: z.number().int().optional(),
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
    manoeuvre: { label: 'Manœuvre', hint: 'La manœuvre que l’arme joue à la place d’un tir ordinaire ; ses Dégâts en sont l’Indice' },
    malusParServant: { label: 'Malus par servant manquant', hint: 'Chaque servant qui manque, ou sans la Compétence de la pièce, pèse sur le tir' },
    largage: { label: 'Largage', hint: 'La pièce tombe sous l’appareil en vol, ou là où il est passé pendant ce Round ; sa Portée se mesure en hauteur' },
    sousLEau: { label: 'Tire sous l’eau', hint: 'La pièce tire d’un véhicule en plongée, et atteint ce qui est en plongée' },
    rebond: { label: 'Rebond', hint: 'La munition explose une seconde fois, au point d’une nouvelle Dispersion, l’arme ainsi modifiée' },
    surSonVehicule: { label: 'Ne sert que sur son véhicule', hint: 'La pièce ne se vend pas seule, et ne se monte sur aucun navire' },
    enc: { label: 'Encombrement' },
    carcasse: { label: 'Carcasse', hint: 'Règle maison : posée au sol, la pièce a l’Endurance et les Blessures de ce véhicule ; à 0, elle est détruite et ne sert plus' },
    degatsSansAtout: { label: 'Dégâts sans Atout au choix', hint: 'Dégâts que gagne le coup qui ne prend aucun des Atouts au choix' },
    availability: { label: 'Disponibilité' },
    price: { label: 'Prix' },
    ...metaDesVues,
  },
  {
    codex: { keys: ['siegeEngines'] },
    edit: { dataset: 'siegeEngines' },
  },
  {
    variantes: VARIANT_RESOLVED_FIELDS,
    exiges: ['source'],
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const estGroupeDeSiege = lireLesGroupesDeSiege(lire);
        return (v, ctx) => {
          const { id, subType, qualities, qualitesAuChoix, degatsSansAtout, siegeFootprint, variants } = v as ProfilDEngin & { id: string; subType: { id: string }; siegeFootprint?: number; degatsSansAtout?: number; variants?: readonly Partial<ProfilDEngin & { degatsSansAtout: number }>[] };
          affinerLesAtoutsAuChoix(id, { qualities, qualitesAuChoix, degatsSansAtout }, ctx);
          variants?.forEach((variante, i) => affinerLesAtoutsAuChoix(id, {
            qualities: variante.qualities ?? qualities, qualitesAuChoix: variante.qualitesAuChoix ?? qualitesAuChoix, degatsSansAtout: variante.degatsSansAtout ?? degatsSansAtout,
          }, ctx, ['variants', i]));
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
export const cles = doc.cles;
