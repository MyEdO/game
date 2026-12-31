import { nommerChamps } from '../../grammaire/meta';
/**
 * Schéma de `merchants.json` — archétypes de marchand (#2, migré du CODE en donnée éditable,
 * doctrine « aucun archétype en dur »). Reflet FIDÈLE de `MerchantArchetypeDef`
 * (`src/data/schemas/merchants.types.ts`).
 */
import { z } from 'zod';
import { marqueDeListe, marquerCollection } from '../../grammaire/collection-cle';
import {
  exclusSchema,
  qualitesMinimalesSchema,
  raretesSchema,
  tarifsSchema,
  acheteurSchema,
  uniteAchetableSchema,
} from '../../grammaire/offreDuMarchand';
import { affinerAvecCatalogues, ref, refs } from '../../grammaire/ref';
import { INSTANCIABLE_PAR_ID } from '../../grammaire/sousListes';
import { document } from '../../grammaire/document';
import { trappingCategorieSchema } from '../../grammaire/valeurs/recolte';

export const file = 'merchants.json';
export const famille = 'entite';

/** Invariants d'ingénierie des prix et du réassort d'un marchand, partagés par sa surcharge de scène
 *  (`defs-scenes/scene.ts`) : un taux de rachat est une part du prix listé, une majoration le multiplie
 *  (`merchantFlow`), un réassort compte des jours entiers. */
export const tauxDeRachatSchema = z.number().min(0).max(1);
export const majorationDAchatSchema = z.number().positive();
export const joursDeReassortSchema = z.number().int().min(0);

/** LDB 68 l.48 */
const licencesDeGuilde = affinerAvecCatalogues(z.array(ref('trapping')), (lire) => {
  const catalogue = lire.catalogue('trapping');
  const estIdentifiee = catalogue.porteLeMarqueur('licenceDeGuilde');
  return (licences, ctx) => {
    const connus = catalogue.ids();
    licences.forEach(({ id }, index) => {
      if (connus.has(id) && !estIdentifiee(id))
        ctx.addIssue({ code: 'custom', path: [index, 'id'], message: `« ${id} » ne désigne pas une licence de Guilde identifiée.` });
    });
  };
});
export const licencesDeGuildeSchema = marquerCollection(licencesDeGuilde, marqueDeListe<{ id: string }>('id'));

/** Familles d'objets : catégories et groupes, chacun absent sans filtre. */
const famillesDObjetsSchema = nommerChamps(z.strictObject({
  /** CATÉGORIES de catalogue (`TrappingData.categorie`), valeurs ⊆ le vocabulaire de `trappings.json`. */
  categories: z.array(trappingCategorieSchema).optional(),
  /** Groupes d'objet (`TrappingData.subType`), axe DISTINCT des catégories. */
  subTypes: refs('weaponGroup').optional(),
}), { categories: { label: 'catégories' }, subTypes: { label: 'groupes d’objets' } });

const doc = document(
  'merchants',
  famille,
  {
    categorie: famillesDObjetsSchema,
    resaleRate: tauxDeRachatSchema,
    buyMarkup: majorationDAchatSchema.optional(),
    qualitesMinimales: qualitesMinimalesSchema.optional(),
    tarifs: tarifsSchema.optional(),
    exclus: exclusSchema.optional(),
    acheteur: acheteurSchema.optional(),
    bargainSkill: z.number(),
    restockDays: joursDeReassortSchema.optional(),
    licencesDeGuilde: licencesDeGuildeSchema.optional(),
    /** Sélection d'objets proposés d'office — ids de la sous-liste `INSTANCIABLE_PAR_ID`
     *  (`grammaire/sousListes.ts`) ; `curated` ignore la Disponibilité. */
    curated: refs('trapping', { sousListe: INSTANCIABLE_PAR_ID }).optional(),
    rayon: refs('trapping', { sousListe: INSTANCIABLE_PAR_ID }).optional(),
    raretes: raretesSchema.optional(),
    unitKinds: z.array(uniteAchetableSchema).optional(),
    betes: refs('creature', { min: 1 }).optional(),
  },
  {
    categorie: { label: 'Familles vendues', hint: 'Filtre le catalogue vendu par type/sous-type de possession' },
    resaleRate: { label: 'Taux de rachat', hint: 'Part du prix listé payée sur un Marchandage de vente gagné' },
    buyMarkup: { label: 'Majoration d’achat', hint: 'Multiplicateur du prix listé à l’achat (1 = prix normal)' },
    qualitesMinimales: { label: 'Qualités minimales', hint: 'Atouts de Fabrication que porte au moins tout objet vendu : ils entrent au prix, jamais à la Disponibilité' },
    tarifs: { label: 'Tarifs propres', hint: 'Prix et Disponibilité de ce marchand, à la place de ceux de la fiche' },
    exclus: { label: 'Objets exclus', hint: 'Possessions que ce marchand ne vend jamais' },
    acheteur: { label: 'Ce qu’il recherche', hint: 'Les métiers dont il paie les prises plus cher que le premier venu' },
    bargainSkill: { label: 'Valeur de Marchandage', hint: 'Valeur opposée au Test de Marchandage du client' },
    restockDays: { label: 'Délai de réassort', hint: 'Jours écoulés avant que le stock ne soit re-tiré' },
    licencesDeGuilde: { label: 'Licences de Guilde appropriées', hint: 'Licences dont les contacts peuvent renseigner le client sur les articles de ce négoce' },
    curated: { label: 'Objets garantis', hint: 'Possessions toujours en stock chez ce marchand, Disponibilité ignorée' },
    rayon: { label: 'Rayon', hint: 'Les seuls objets vendus, toujours en stock, à la place du catalogue par famille' },
    raretes: { label: 'Raretés', hint: 'Tirées à chaque réassort en plus du rayon, un seul exemplaire de chacune, jamais sur commande' },
    unitKinds: {
      label: 'Catégories d’unités vendues',
      hint: 'Types d’unités (bêtes, véhicules terrestres, navires que le lieu reçoit, engins de siège) proposées à l’achat et reprises',
    },
    betes: { label: 'Bêtes vendues', hint: 'Les seules bêtes proposées à l’achat, une de chacune à chaque réassort ; absent : toutes, tirées' },
  },
  {
    codex: {
      exempt: {
        kind: 'dette',
        raison:
          'exposition Codex des archétypes de marchand DUE, non faite — lot UI séparé : le document ne se lit aujourd’hui qu’à l’étal',
        ticket: '#747',
      },
    },
    edit: { none: 'aucune catégorie du Codex ne l’édite — le stock se règle en Scène, l’archétype reste app-owned', dataset: 'merchants' },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
