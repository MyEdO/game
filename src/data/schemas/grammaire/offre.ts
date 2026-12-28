/**
 * L'OFFRE : ce qu'un porteur offre au groupe, jouée par un Flow (`flow`), au temps `temps` (absent :
 * `TIME_COST.search`, `engine/timeCost.ts`), au prix `price`, sous l'accès réservé `when`/`refus` (`champsDAcces`). L'action
 * authorée d'une entité de scène (`actionAuthoreeSchema`, `defs-scenes/scene.ts`), l'offre d'un établissement de la carte
 * (`placeServiceSchema.offres`, `defs-scenes/worldmap.ts`) et celle d'un type d'établissement du catalogue
 * (`lieux-services.json`, `defs/lieux/lieux-services.ts`) ont cette forme. `docs/plans/2026-12-01-lieu-unique.md` § 7.4
 */
import { porteUneCibleADesigner } from './cibleDesignee';
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from './meta';
import { prixSchema } from './mecanique/valeursDOp';
import { champsDAcces, champsDAccesDuPorteur, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { sceneFlowSchema } from '../defs-scenes/effets';
import { estUneCle } from '../../../i18n';
import { listeCle, ouvrirPortees } from './collection-cle';
import { PORTEES_DE_LA_SCENE } from '../defs-scenes/communs';
import { effetDurableSchema, enumNomme } from './valeurs/enums';
import { formuleSansTirageSchema } from './valeurs/formules';
import { walkFlow } from '../../../engine/flowCore';
import { structureDuDomaine } from './interne/domaine';

/** Le temps d'une offre : les minutes d'horloge qu'elle avance, une formule lue avant tout jet (`{ rule }` compris).
 *  `docs/plans/2026-12-01-lieu-unique.md` § 7.4 */
const tempsDeLOffreSchema = nommerChamps(z.strictObject({ minutes: formuleSansTirageSchema }), { minutes: { label: 'minutes' } });

/** Le temps d'une entrée d'offre d'interlude (`defs/regles/activities.ts`) : les Activités qu'elle coûte, une formule lue avant
 *  tout jet (`coutDeLActivite`), jamais l'horloge. LDB 23 l.5 */
export const tempsDActiviteSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ activites: formuleSansTirageSchema }), { activites: { label: 'Activités' } }),
  { raison: 'le temps d’une Activité d’interlude, compté en Activités : seule l’entrée d’offre du catalogue des Activités le déclare', ticket: 5477 },
);

/** Le temps d'une entrée d'offre d'interlude (`tempsDActiviteSchema`). */
export type TempsDActivite = z.output<typeof tempsDActiviteSchema>;

/** Le prix et l'accès réservé de l'offre, que composent l'offre et l'entrée d'offre d'interlude (`defs/regles/activities.ts`). */
export const champsDuPrixEtDeLAcces = { price: prixSchema.optional(), ...champsDAcces };

/** Le catalogue i18n nomme-t-il l'offre d'identifiant `id` (clé `usable.<id>`) ? */
export const actionNommeeAuCatalogue = (id: string): boolean => estUneCle(`usable.${id}`);

/** `id` : identité STABLE et non vide, unique chez son porteur (`listeCle`) ; `label` : surcharge d'AFFICHAGE, absent le
 *  libellé vient du catalogue i18n à la clé `usable.<id>`, refusé quand le catalogue n'a pas cette clé (#4834). */
export const offreSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().optional(),
  flow: sceneFlowSchema,
  temps: tempsDeLOffreSchema.optional(),
  ...champsDuPrixEtDeLAcces,
}).superRefine((offre, ctx) => {
  const nommee = offre.label !== undefined || actionNommeeAuCatalogue(offre.id);
  if (!nommee)
    ctx.addIssue({ code: 'custom', path: ['label'], message: 'libellé requis : aucun libellé du catalogue ne nomme cet identifiant d’action.' });
  refuserLAccesMuet(offre, ctx, 'une offre');
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, flow: { label: "enchaînement", transparent: true }, temps: { label: "temps" }, price: { label: "prix" }, ...META_DE_L_ACCES });

/** Une offre jugée sur le seul héros qui la prend (`champsDAccesDuPorteur`). */
const offreDUnHerosSchema = nommerChamps(offreSchema.safeExtend({ when: champsDAccesDuPorteur.when }), metaDesChamps(offreSchema, { exigees: true }));

/** Les offres d'une entrée du catalogue (Talent, phénomène), que prend un héros, une par `id` ; hors de toute scène, leurs
 *  portées s'ouvrent VIDES (`ouvrirPortees`). HEPG 45 l.55, l.69 ; HEPG 44 l.195 */
export const offresDuCatalogueSchema = listeCle(nommerChamps(ouvrirPortees(offreDUnHerosSchema, PORTEES_DE_LA_SCENE, 'vide'), metaDesChamps(offreDUnHerosSchema, { exigees: true })), 'id');

/** Une offre (`offreSchema`). */
export type Offre = z.output<typeof offreSchema>;

/** Le montant qu'un Marchandage module doit être un littéral : le prix d'un achat (`negoce: 'achat'`), chaque `money` du
 *  Flow d'une vente (`negoce: 'vente'`). Lustria 86 l.40 ; LDB 59 l.43 */
function refuserLeNegoceNonLitteral(offre: z.output<typeof offreSchema> & { negoce?: 'achat' | 'vente' }, ctx: z.RefinementCtx): void {
  if (offre.negoce === 'achat' && typeof offre.price?.montant.brass !== 'number')
    ctx.addIssue({ code: 'custom', path: ['price'], message: 'un achat marchandé porte un prix au montant littéral.' });
  if (offre.negoce !== 'vente') return;
  walkFlow(offre.flow, (n) => {
    if (n.kind !== 'effet' || n.effet.type !== 'ops' || n.effet.ops.every((op) => op.op !== 'money' || typeof op.montant.brass === 'number')) return undefined;
    ctx.addIssue({ code: 'custom', path: ['flow'], message: 'une vente marchandée crédite des montants littéraux.' });
    return 'stop';
  });
}

/** Une offre d'établissement ne pose pas d'Ambition : elle se fixe au carnet (`fixerLAmbition`), un indice la révèle
 *  (`indiceSchema.ambitionId`). MyEdO/game#7312 */
function refuserLAmbitionDansLOffre(offre: z.output<typeof offreSchema>, ctx: z.RefinementCtx): void {
  walkFlow(offre.flow, (n) => {
    if (n.kind !== 'effet' || n.effet.type !== 'poserAmbition') return undefined;
    ctx.addIssue({ code: 'custom', path: ['flow'], message: 'une offre ne pose pas d’Ambition : elle la révèle par un indice.' });
    return 'stop';
  });
}

/** L'offre d'un établissement de la carte ou de son type au catalogue : une offre (`offreSchema`), le sens de son
 *  Marchandage (`negoce`), qui module le prix de l'achat ou le gain de la vente à la prise, si elle prend le tour de la
 *  compagnie (`prendLeTour`, `occuperLeTour`) au lieu de minutes d'horloge (`temps`), et l'offre `exclusif` dont un
 *  seul porteur tient à la fois les objectifs que pose son Flow (`refusDeLOffreDuService`). Lustria 86 l.40 ; LDB 59 l.43 ;
 *  MyEdO/game#7017 ; MyEdO/game#7467 */
export const offreDEtablissementSchema = nommerChamps(offreSchema.safeExtend({
  negoce: enumNomme({ achat: 'Achat', vente: 'Vente' }).optional(),
  exclusif: z.literal(true).optional(),
  prendLeTour: z.literal(true).optional(),
  /** Une offre par cible (`offresParCible`, `noyau/cibleDesignee.ts`) contre qui un héros du groupe porte l'effet durable `effet`, que lui seul prend, ou,
   *  sous `autres`, par cible de ces natures au lieu, hors celles de l'effet. LDB 23 l.244-248 ; CRB 048 l.133-137 */
  parCible: nommerChamps(z.strictObject({ effet: effetDurableSchema, autres: z.array(enumNomme({ personne: 'Une personne', faction: 'Une faction' })).min(1).optional() }), { effet: { label: 'effet durable porté' }, autres: { label: 'autres cibles du lieu' } }).optional(),
}).superRefine((offre, ctx) => {
  if ((offre.parCible !== undefined) !== porteUneCibleADesigner(offre.flow)) ctx.addIssue({ code: 'custom', path: ['parCible'], message: 'une offre « à désigner » se décline par cible, et elle seule.' });
  if (offre.prendLeTour && offre.temps) ctx.addIssue({ code: 'custom', path: ['temps'], message: 'une offre qui prend le tour de la compagnie n’avance pas l’horloge.' });
}).superRefine(refuserLeNegoceNonLitteral).superRefine(refuserLAmbitionDansLOffre), {
  ...metaDesChamps(offreSchema, { exigees: true }), negoce: { label: 'marchandage' }, exclusif: { label: 'exclusif' }, prendLeTour: { label: 'prend le tour' }, parCible: { label: 'une par cible' },
});

/** Une offre d'établissement (`offreDEtablissementSchema`). */
export type OffreDEtablissement = z.output<typeof offreDEtablissementSchema>;

/** Les offres d'un établissement de la carte ou de son type au catalogue, une par `id`. Hors de toute scène, chacune en
 *  ouvre les portées VIDES (`ouvrirPortees`, source `'vide'`) : aucune référence locale d'une scène n'y résout. */
export const offresDEtablissementSchema = listeCle(nommerChamps(ouvrirPortees(offreDEtablissementSchema, PORTEES_DE_LA_SCENE, 'vide'), metaDesChamps(offreDEtablissementSchema, { exigees: true })), 'id');
