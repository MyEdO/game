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

/** Ce que la partie constate à un lieu chaque période d'une jauge de lieu (`noyau/humeurDesLieux.ts`), et d'un chef, d'un poste ou d'une compagnie (`noyau/viesDesChefs.ts`).
 *  EERC 103 l.13 ; EERC 108 l.5-39 ; AA 04 l.32 ; MyEdO/game#7711 */
export const constatDeJaugeSchema = enumNomme({
  corvee: 'La milice est aux travaux',
  sansCorvee: 'La milice n’est pas aux travaux',
  guetAuComplet: 'Le Guet est au complet',
  guetDegarni: 'Le Guet n’est pas au complet',
  indemnise: 'Les habitants sont indemnisés',
  impotHaut: 'L’impôt est haut',
  impotBas: 'L’impôt est bas',
  ruesLaissees: 'Les rues ne sont plus entretenues',
  pille: 'Le lieu est pillé',
  refugies: 'Des réfugiés engorgent le lieu',
  bataille: 'On s’est battu au lieu',
  assiege: 'Un siège ferme les routes du lieu',
  detrousse: 'On a détroussé des voyageurs sur une route du lieu',
  enPaix: 'La guerre n’a pas touché le lieu',
  garde: 'La guerre n’a pas touché le lieu, et nul homme ne manque à sa garde',
  victoire: 'Ses hommes ont vaincu',
  defaite: 'Ses hommes sont battus',
  abandonne: 'Ses hommes sont battus sans que nul des siens ne les secoure',
  sansGages: 'Lui et ses hommes ne sont pas payés',
  soldatsAuxTravaux: 'Ses soldats sont aux travaux',
  placeManquee: 'Une place vacante du lieu va à un autre',
  camaradeReleve: 'Un autre chef du lieu est relevé',
  promu: 'Il est promu',
  laisseCaptif: 'Les siens le laissent captif',
  rachete: 'Les siens le rachètent',
  ecoute: 'Une parole le gagne',
  malEcoute: 'Une parole le fâche',
  present: 'Il reçoit un présent',
  sansGrief: 'Rien ne lui déplaît',
  vaincuEnsemble: 'La compagnie a vaincu à ses côtés',
  combattu: 'La compagnie l’a combattu',
  relache: 'La compagnie l’a relâché sans rançon',
  hommesCombattus: 'Elle a combattu ses hommes',
  lieuPris: 'Elle lui a pris un lieu',
  aCede: 'Elle l’a fait céder en ville',
  combatCommun: 'Elles ont vaincu ensemble',
  captifsRendus: 'Elle lui a rendu des prisonniers sans rançon',
  chefPerdu: 'Elle lui a pris un chef',
  cadeau: 'Elle lui a fait un présent',
  duRegle: 'Elle a tenu ce qu’elle lui devait',
  duManque: 'Elle ne lui a pas versé son dû',
  parjure: 'Elle a trahi un accord avec une autre',
  rancuneOubliee: 'Rien ne ravive un grief',
  amitieRefroidie: 'Rien n’entretient une amitié',
});
export type ConstatDeJauge = z.output<typeof constatDeJaugeSchema>;

/** Les constats faits à un lieu. */
const DU_LIEU = ['corvee', 'sansCorvee', 'guetAuComplet', 'guetDegarni', 'indemnise', 'impotHaut', 'impotBas', 'ruesLaissees', 'pille', 'refugies', 'bataille', 'assiege', 'detrousse', 'enPaix', 'garde'] as const satisfies readonly ConstatDeJauge[];
export type ConstatDuLieu = (typeof DU_LIEU)[number];
/** Les constats qu'une faction fait d'une autre (`noyau/ententes.ts`). MyEdO/game#7194 */
const DE_RELATION = ['hommesCombattus', 'lieuPris', 'aCede', 'combatCommun', 'captifsRendus', 'chefPerdu', 'cadeau', 'duRegle', 'duManque', 'parjure', 'rancuneOubliee', 'amitieRefroidie'] as const satisfies readonly ConstatDeJauge[];
export type ConstatDeRelation = (typeof DE_RELATION)[number];
export type ConstatDuChef = Exclude<ConstatDeJauge, ConstatDuLieu | ConstatDeRelation>;
/** De qui se fait le constat `fait` : d'un lieu, d'une relation entre factions, ou d'un chef. */
export const sujetDuConstat = (fait: ConstatDeJauge): 'lieu' | 'relation' | 'chef' =>
  ((DU_LIEU as readonly ConstatDeJauge[]).includes(fait) ? 'lieu' : (DE_RELATION as readonly ConstatDeJauge[]).includes(fait) ? 'relation' : 'chef');

/** Le caractère d'un chef : ce qui l'attache à qui il sert (`noyau/chefs.ts`). DSLF 100 l.9-11 ; MyEdO/game#7711 */
export const caractereDeChefSchema = enumNomme({ devoir: 'Par devoir', ambition: 'Par ambition', interet: 'Par intérêt', orgueil: 'Par orgueil' });
export type CaractereDeChef = z.output<typeof caractereDeChefSchema>;

/** Un constat fait à un lieu ou d'un chef, et le facteur qu'il suscite ; `caractere` : chez les seuls chefs de ce caractère. EERC 108 l.5-39 ; MyEdO/game#7711 */
export const circonstanceDeJaugeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  fait: constatDeJaugeSchema,
  caractere: caractereDeChefSchema.optional(),
  facteur: ref(z.string().min(1)),
}), { fait: { label: 'Constat' }, caractere: { label: 'Caractère', hint: 'Présent : le constat ne vaut que pour un chef de ce caractère' }, facteur: { label: 'Facteur', texte: { regime: 'technique' } } }), {
  raison: 'ce qu’un lieu ou un chef fait à une jauge : seul le catalogue des jauges (`jauges.json`) le dit', ticket: 7672,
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
