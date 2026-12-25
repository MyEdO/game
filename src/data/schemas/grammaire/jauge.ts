/** Le facteur d'une jauge (`jauges.json`, `src/engine/jauges.ts`), sa désignation, et la jauge que lisent les tables de mer. */
import { z } from 'zod';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import {
  raffinementDeCatalogue,
  ref,
  idDe,
} from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { effetSigneSchema, enumNomme, sourceRefSchema } from './valeurs';

export const facteurDeJaugeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  effect: effetSigneSchema,
  groupe: z.string().min(1).optional(),
  /** SWC 03 l.418 */
  aBord: structureDuDomaine(nommerChamps(z.strictObject({ groupe: ref(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true })), min: z.number().int().min(1) }), {
    groupe: { label: 'Groupe' },
    min: { label: 'Effectif minimal' },
  }), { raison: 'un groupe compté à bord : seul un facteur de jauge le demande', ticket: 7494 }).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  effect: { label: 'Effet' },
  groupe: { label: 'Groupe non cumulatif', texte: { regime: 'technique' } },
  aBord: { label: 'Compté tant qu’il y a, à bord' },
  source: { label: 'Source' },
}), { raison: 'ce qui déplace une jauge : seul le catalogue des jauges (`jauges.json`) déclare des facteurs', ticket: 7488 });

/** Ce que la partie constate à un lieu chaque période d'une jauge de lieu (`noyau/humeurDesLieux.ts`). EERC 103 l.13 ; EERC 108 l.5-39 */
export const constatDuLieuSchema = enumNomme({
  corvee: 'La milice est aux travaux',
  sansCorvee: 'La milice n’est pas aux travaux',
  guetAuComplet: 'Le Guet est au complet',
  guetDegarni: 'Le Guet n’est pas au complet',
  indemnise: 'Les habitants sont indemnisés',
  impotHaut: 'L’impôt est haut',
  impotBas: 'L’impôt est bas',
  ruesLaissees: 'Les rues ne sont plus entretenues',
});

export type ConstatDuLieu = z.output<typeof constatDuLieuSchema>;

/** Un constat fait à un lieu et le facteur qu'il suscite. EERC 108 l.5-39 */
export const circonstanceDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  fait: constatDuLieuSchema,
  facteur: ref(z.string().min(1)),
}), { fait: { label: 'Constat' }, facteur: { label: 'Facteur', texte: { regime: 'technique' } } }), {
  raison: 'ce qu’un lieu fait à une jauge : seul le catalogue des jauges (`jauges.json`) le dit', ticket: 7672,
});

/** Un facteur désigné, l'un de ceux d'une jauge : le formulaire d'une op `jauge` les offre au point (`noeudDuChampAuPoint`). */
export const facteurDeLaJaugeSchema = ref(z.string().min(1));

/** Refuse à `path` un `facteur` que la jauge `jauge` ne porte pas sous `cat` ; une jauge inconnue est refusée par sa référence. */
export function refuserLeFacteurInconnu(jauge: string, facteur: string, cat: Catalogue, ctx: z.RefinementCtx, path: (string | number)[]): void {
  const portee = entreeDe('jauges', jauge, cat);
  if (portee && !portee.facteurs.some((f) => f.id === facteur)) ctx.addIssue({ code: 'custom', path, message: `« ${facteur} » n’est pas un facteur de la jauge « ${portee.label} ».` });
}

/** Le facteur d'une jauge de lieu, que note un fait du lieu. EERC 103 l.41 */
export const facteurDuneJaugeDeLieuSchema = nommerChamps(z.strictObject({
  jauge: ref('jauge', undefined, 'lieu'),
  facteur: facteurDeLaJaugeSchema,
}).check(raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('jauge');
  return ({ jauge, facteur }, ctx) => refuserLeFacteurInconnu(jauge.id, facteur.id, cat(), ctx, ['facteur', 'id']);
})), { jauge: { label: 'Jauge du lieu' }, facteur: { label: 'Facteur', texte: { regime: 'technique' } } });

/** MDG 15 l.28, l.89, l.129 */
export const humeurLueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jauge: ref('jauge', undefined, 'navire'),
  modDePort: z.number(),
  source: sourceRefSchema,
}), {
  jauge: { label: 'Jauge lue' },
  modDePort: { label: 'Modificateur d’événement au port' },
  source: { label: 'Source' },
}), { raison: 'la jauge que lisent ensemble les trois tables de mer : seul `sea-events.json` les porte', ticket: 7488 });
