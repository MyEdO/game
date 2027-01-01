import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
/**
 * BILLETS et PROVENANCES d'une route de la carte du monde (`worldMap.routes[]`, `defs-scenes/worldmap.ts`) :
 * les nœuds que les concepts du lexique des structures portent (`interne/poses.ts`, #3012). EDO 09 l.65 ; #2533.
 */
import { z } from 'zod';
import { enumNomme } from './valeurs/enums';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { bornesDuDomaine, ouReserve, palierSchema, plageSchema } from './valeurs/plages';
import { refuserSansProvenance } from './document';
import { marquerCollection, marqueDeRecord } from './collection-cle';
import { idDe, ref, refs, type PorteeLocale } from './ref';
import type { IdDeLieu, IdDeRegion } from '../../../lib/idDeLieu';

/** Les lieux de la carte, que désignent les extrémités d'une route et le départ d'un billet. */
export const LIEUX_DE_LA_CARTE: PorteeLocale<IdDeLieu> = { collection: 'places', catalogue: 'lieux de la carte' };
/** Les lieux de la carte du projet, que désigne hors de la carte l'Effet `openPort` ; le projet l'ouvre (`projetSchema`). */
export const LIEUX_DU_PROJET: PorteeLocale<IdDeLieu> = { collection: 'worldMap.places', catalogue: 'lieux de la carte' };
/** Les régions et les routes de la carte du projet, que désigne le sujet d'une carte trouvée (`sujetDeCarteSchema`). EDOC 053 l.37 */
export const REGIONS_DU_PROJET: PorteeLocale<IdDeRegion> = { collection: 'worldMap.regions', catalogue: 'régions de la carte' };
export const ROUTES_DU_PROJET = { collection: 'worldMap.routes', catalogue: 'routes de la carte' } as const satisfies PorteeLocale;
/** Ce que décrit une carte trouvée : une région ou une route de la carte du projet. EDOC 053 l.37 ; MyEdO/game#6581 */
export const sujetDeCarteSchema = z.union([
  nommerNoeud(nommerChamps(z.strictObject({ region: ref(REGIONS_DU_PROJET) }), { region: { label: 'région', texte: { regime: 'technique' } } }), { label: 'Une région' }),
  nommerNoeud(nommerChamps(z.strictObject({ route: ref(ROUTES_DU_PROJET) }), { route: { label: 'route', texte: { regime: 'technique' } } }), { label: 'Une route' }),
]);
/** Les régions de la carte, que désignent la région d'un lieu, d'une route et le parent d'une région. MyEdO/game#5490 */
export const REGIONS_DE_LA_CARTE: PorteeLocale<IdDeRegion> = { collection: 'regions', catalogue: 'régions de la carte' };
/** Les routes de la carte, que désigne la suite d'un billet. */
export const ROUTES_DE_LA_CARTE = { collection: 'routes', catalogue: 'routes de la carte' } as const satisfies PorteeLocale;

export const modesDeVoyageReservesSchema = enumNomme({ pied: 'À pied', monture: 'En selle', mer: 'En mer' });

/** Le catalogue vivant peut recevoir de nouveaux véhicules en cours de session. */
export const travelModeSchema = ouReserve(idDe('vehicle', undefined, { nue: true }), modesDeVoyageReservesSchema);

/** Mode d'un véhicule terrestre, ou remorquage d'une coque hors d'état (`reparationsDeCoqueSchema`) : ce qui le tire ou le porte,
 *  de combien à combien, et la part de son Encombrement et de sa charge qui pèse à ses porteurs ou à ses bêtes.
 *  EDOC 044 l.50-68 ; SWC 05 l.13 ; EW 19 l.139 */
export const tractionSchema = nommerChamps(
  z.strictObject({ ...plageSchema.shape, par: enumNomme({ animaux: 'Animaux', porteurs: 'Porteurs' }), part: z.number().positive().max(1) }).superRefine(bornesDuDomaine({ min: 1 })),
  { ...metaDesChamps(plageSchema, { exigees: true }), par: { label: 'tiré ou porté par' }, part: { label: 'part du poids portée ou tirée' } },
);

/** Prix d'un passage par classe du véhicule (`vehicles.json` `travel.classes[].id`), en sous par passager. */
const prixParClasseSchema = marquerCollection(z.partialRecord(z.string(), z.number().int().min(0)), marqueDeRecord());

/** `PalierDeBillet` (`engine/travel.ts`) — prix d'un billet marchandé, palier (`palierSchema`) de DR net gagné. */
export const palierDeBilletSchema = nommerChamps(z.strictObject({
  ...palierSchema.shape,
  price: prixParClasseSchema,
}).refine((p) => p.seuil >= 0, { path: ['seuil'], message: 'le DR net minimal d’un palier de billet est ≥ 0' }), { seuil: { label: "DR net minimal" }, price: { label: "prix par classe" , texte: { regime: "technique"} } });

/** Marchandage d'un billet : le vendeur (preset PNJ) et ses paliers. */
export const marchandageDeBilletSchema = nommerChamps(z.strictObject({
  presetId: z.string(),
  paliers: z.array(palierDeBilletSchema).optional(),
}), { presetId: { label: "vendeur (preset PNJ)" , texte: { regime: "technique"} }, paliers: { label: "paliers" } });

/** `RouteBillet` (`noyau/worldMap.ts`) — billet d'auteur d'un passage payant (`EDO 09 l.65`). La
 *  contiguïté de `suite` se valide à la carte (`worldMapSchema`), les classes et `depuis` à la route. */
export const routeBilletSchema = nommerChamps(z.strictObject({
  price: prixParClasseSchema,
  suite: refs(ROUTES_DE_LA_CARTE).optional(),
  depuis: ref(LIEUX_DE_LA_CARTE).optional(),
  marchandage: marchandageDeBilletSchema.optional(),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
})
  .superRefine((billet, ctx) => refuserSansProvenance(billet, ctx, 'du billet')), { price: { label: "prix par classe" , texte: { regime: "technique"} }, suite: { label: "routes suivantes couvertes" , texte: { regime: "technique"} }, depuis: { label: "lieu de départ" , texte: { regime: "technique"} }, marchandage: { label: "marchandage" }, source: { label: "source" }, maison: { label: "maison" , texte: { regime: "technique"} } });

/** Provenance d'une VALEUR d'auteur de route : `source` ou `maison`, jamais ni l'un ni l'autre. */
export const provenanceDeValeurSchema = nommerChamps(z.strictObject({
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
})
  .superRefine((p, ctx) => refuserSansProvenance(p, ctx, 'de la valeur')), { source: { label: "source" }, maison: { label: "maison" , texte: { regime: "technique"} } });

/** Provenance de chaque valeur d'auteur d'une route (`refuserSansProvenance`). */
export const provenancesDeRouteSchema = nommerChamps(z.strictObject({
  perilDie: provenanceDeValeurSchema.optional(),
  speed: provenanceDeValeurSchema.optional(),
  km: provenanceDeValeurSchema.optional(),
  etapes: provenanceDeValeurSchema.optional(),
  courant: provenanceDeValeurSchema.optional(),
}), { perilDie: { label: "dé de péril" }, speed: { label: "vitesse" }, km: { label: "kilomètres" }, etapes: { label: "étapes" }, courant: { label: "courant" } });
