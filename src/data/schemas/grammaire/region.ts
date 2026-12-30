/**
 * LA RÉGION D'UNE CARTE (MyEdO/game#5490, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8) : un nœud de la carte du
 * monde au-dessus des lieux et des routes, imbriqué par `parent`.
 *
 * Structure du domaine (`structureDuDomaine`) : la carte du monde seule la compose, comme son décor (`decor.ts`), que le
 * plan d'une ville (`plan`) porte aussi.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs, specDe } from './ref';
import { contourSchema, decorSchema } from './decor';
import { idDeMotifPoseSchema } from './valeurs/motifs';
import { pointDuPlanSchema } from './valeurs/plan';
import { tenantDeFactionSchema } from './faction';
import { idDeRegionSchema } from './lieu';
import { magieDeRegionSchema } from './etatMagique';
import { LIEUX_DE_LA_CARTE, provenanceDeValeurSchema, REGIONS_DE_LA_CARTE } from './route';
import { structureDuDomaine } from './interne/domaine';
import { etendueDeRegionSchema } from './etablissement';
import { exigerLesProvenances } from './document';

const DE_LA_CARTE = { raison: 'la région de la carte du monde, que seule la carte compose', ticket: 5490 } as const;

/** Le décalage du jet de météo d'étape d'une région. EDOC 08 l.62-66 */
export const decalageMeteoSchema = z.int().refine((v) => v === 0 || (Math.abs(v) >= 10 && Math.abs(v) <= 30),
  { error: 'le décalage de météo vaut 0, ou de +10 à +30 au nord, ou de −30 à −10 au sud (EDOC 08 l.62-66).' });

/** Les valeurs de scénario d'une région, chacune avec sa provenance exigée (doctrine #1993). */
const provenancesExigees = exigerLesProvenances([
  ['decalageMeteo', 'provenanceDuDecalage', 'du décalage de météo'],
  ['milieux', 'provenanceDesMilieux', 'des milieux de la région'],
  ['valeurDesRencontres', 'provenanceDeLaValeurDesRencontres', 'de la valeur des rencontres de la région'],
  ['profilDeVoyage', 'provenanceDuProfilDeVoyage', 'du profil de voyage de la région'],
  ['savoir', 'provenanceDuSavoir', 'du Savoir de la région'],
  ['etendue', 'provenanceDeLEtendue', 'de l’étendue de la région'],
  ['terreTenue', 'provenanceDeLaTenure', 'de la tenure de la région'],
  ['magie', 'provenanceDeLaMagie', 'de la magie de la région'],
  ['maladiesALArrivee', 'provenanceDesMaladiesALArrivee', 'des maladies éprouvées à l’arrivée dans la région'],
]);

/** Le plan d'une ville : son symbole dans le cadre parent (`pos`), la carte du monde ou la région à plan qui la contient,
 *  le motif de ce symbole (`motif`, absent : celui d'une ville), et son dessin (`decor`) ; les lieux de la région posent
 *  leur `pos` dans ce plan, et son `contour` aussi. MyEdO/game#4277 MyEdO/game#7024 */
export const planDeVilleSchema = structureDuDomaine(nommerChamps(z.strictObject({
  pos: pointDuPlanSchema,
  motif: idDeMotifPoseSchema.optional(),
  decor: decorSchema.optional(),
}), { pos: { label: 'position' }, motif: { label: 'symbole' }, decor: { label: 'décor' } }), { raison: 'le plan d\'une ville de la carte du monde (`Region.plan`), que seule la carte compose', ticket: 4277 });

/** La région `depart` puis ses régions parentes dans `regions`, de la plus interne à la plus large. La marche s'arrête
 *  avant la première région déjà vue : une imbrication fautive (`fautesDImbrication`) la boucle. */
export function ligneeDeRegion<R extends { id: string; parent?: { id: string } }>(regions: readonly R[], depart: R | undefined): R[] {
  const parId = new Map(regions.map((r) => [r.id, r]));
  const lignee: R[] = [];
  for (let r = depart; r !== undefined && !lignee.some((v) => v.id === r?.id); r = r.parent && parId.get(r.parent.id)) lignee.push(r);
  return lignee;
}

/** Les villes de la région `depart` dans `regions` : les régions à plan (`Region.plan`) de sa lignée (`ligneeDeRegion`),
 *  elle comprise, de la plus proche à la plus large. MyEdO/game#4277 */
export function villesDe<R extends { id: string; parent?: { id: string }; plan?: unknown }>(regions: readonly R[], depart: R | undefined): R[] {
  return ligneeDeRegion(regions, depart).filter((r) => r.plan !== undefined);
}

/** La ville de la région `depart` dans `regions` : la plus proche de ses villes (`villesDe`) ; `undefined` hors de toute
 *  ville. MyEdO/game#4277 */
export function villeDe<R extends { id: string; parent?: { id: string }; plan?: unknown }>(regions: readonly R[], depart: R | undefined): R | undefined {
  return villesDe(regions, depart)[0];
}

/** Les villes parentes de la région `region` dans `regions` : les villes de sa région parente (`villesDe`), de la plus
 *  proche à la plus large ; la première est le cadre où se pose son symbole de ville, aucune au monde. MyEdO/game#4277 */
export function villesParentesDe<R extends { id: string; parent?: { id: string }; plan?: unknown }>(regions: readonly R[], region: R | undefined): R[] {
  return villesDe(regions, regions.find((r) => r.id === region?.parent?.id));
}

/** `Region` — un nœud de la carte au-dessus des lieux, imbriqué par `parent` (province, domaine, fief). EDOC 05 l.23,
 *  l.38, l.67, l.73 ; Ubersreik 06 l.9 ; MyEdO/game#5490 */
export const regionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: idDeRegionSchema,
  label: z.string().min(1),
  parent: ref(REGIONS_DE_LA_CARTE).optional(),
  tenant: tenantDeFactionSchema.optional(),
  /** Le lieu dont le tenant, en jeu, tient la région. MyEdO/game#7563 */
  chefLieu: ref(LIEUX_DE_LA_CARTE).optional(),
  presences: refs('faction').optional(),
  decalageMeteo: decalageMeteoSchema.optional(),
  provenanceDuDecalage: provenanceDeValeurSchema.optional(),
  /** MDG 13 l.166 */
  merChaude: z.literal(true).optional(),
  /** Lustria 88 l.9 */
  nouveauMonde: z.literal(true).optional(),
  /** Les maladies que le voyageur y éprouve en arrivant. Lustria 79 l.111, l.126 ; MyEdO/game#7441 */
  maladiesALArrivee: refs('maladie', { min: 1 }).optional(),
  provenanceDesMaladiesALArrivee: provenanceDeValeurSchema.optional(),
  /** VDM 12 l.147 ; MSRC 04 l.17 */
  milieux: refs('milieu', { min: 1 }).optional(),
  provenanceDesMilieux: provenanceDeValeurSchema.optional(),
  /** La valeur, en PX, de ce qu'on y rencontre au hasard (`dangersDeLaRoute`) : valeur d'adaptation, jamais celle du
   *  groupe. MyEdO/game#7502 */
  valeurDesRencontres: z.int().min(1).optional(),
  provenanceDeLaValeurDesRencontres: provenanceDeValeurSchema.optional(),
  /** EDOC 08 l.25 ; Lustria 83 l.15 ; MyEdO/game#6498 */
  profilDeVoyage: ref('profilDeVoyage').optional(),
  provenanceDuProfilDeVoyage: provenanceDeValeurSchema.optional(),
  /** La spécialisation de Savoir en rapport avec la région, comme Savoir (Reikland). EDOC 08 l.27 */
  savoir: specDe('skill', 'savoir').optional(),
  provenanceDuSavoir: provenanceDeValeurSchema.optional(),
  /** Le territoire où elle compte. ADE3 10 l.21, l.27 */
  etendue: etendueDeRegionSchema.optional(),
  provenanceDeLEtendue: provenanceDeValeurSchema.optional(),
  /** VDM 14 l.19-24 ; MyEdO/game#5492 */
  magie: magieDeRegionSchema.optional(),
  provenanceDeLaMagie: provenanceDeValeurSchema.optional(),
  /** La terre y est tenue par des lignées nobles. ADE3 17 l.49-53 */
  terreTenue: z.literal(true).optional(),
  provenanceDeLaTenure: provenanceDeValeurSchema.optional(),
  /** La zone de la région sur la carte, tracée par l'auteur ; sans elle, la zone de ses lieux. */
  contour: contourSchema.optional(),
  plan: planDeVilleSchema.optional(),
}).superRefine(provenancesExigees).superRefine((r, ctx) => {
  if (r.tenant && r.chefLieu) ctx.addIssue({ code: 'custom', path: ['tenant'], message: 'une région à chef-lieu est à qui tient ce lieu : elle ne déclare pas de tenant.' });
}), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, parent: { label: 'région parente', texte: { regime: 'technique' } }, tenant: { label: 'tenant' }, chefLieu: { label: 'chef-lieu' }, presences: { label: 'factions présentes', texte: { regime: 'technique' } }, decalageMeteo: { label: 'décalage de météo' }, provenanceDuDecalage: { label: 'provenance du décalage' }, merChaude: { label: 'mer chaude' }, nouveauMonde: { label: 'Nouveau Monde' }, maladiesALArrivee: { label: 'maladies éprouvées à l’arrivée' }, provenanceDesMaladiesALArrivee: { label: 'provenance des maladies éprouvées à l’arrivée' }, milieux: { label: 'milieux' }, provenanceDesMilieux: { label: 'provenance des milieux' }, valeurDesRencontres: { label: 'valeur des rencontres au hasard' }, provenanceDeLaValeurDesRencontres: { label: 'provenance de la valeur des rencontres' }, profilDeVoyage: { label: 'profil de voyage' }, provenanceDuProfilDeVoyage: { label: 'provenance du profil de voyage' }, savoir: { label: 'Savoir de la région' }, provenanceDuSavoir: { label: 'provenance du Savoir' }, etendue: { label: 'étendue' }, provenanceDeLEtendue: { label: 'provenance de l’étendue' }, magie: { label: 'magie de la région' }, provenanceDeLaMagie: { label: 'provenance de la magie de la région' }, terreTenue: { label: 'terre tenue par la noblesse' }, provenanceDeLaTenure: { label: 'provenance de la tenure' }, contour: { label: 'contour' }, plan: { label: 'plan de la ville' } }), DE_LA_CARTE);
