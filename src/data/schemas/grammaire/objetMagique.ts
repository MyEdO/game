/** CE QU'UNE CAPACITÉ MAGIQUE FAIT À SON OBJET (MyEdO/game#740). ADE II 04 l.343-396 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { mecaniqueDe, passifsDe } from './mecanique/opsRecursives';
import { REGIMES_DES_EFFETS_DECLENCHES } from './mecanique/regimes';
import { ref, refs } from './ref';
import { qualityRefSchema } from './reference';
import { charKeySchema } from './valeurs/profil';
import { critTableSchema } from './valeurs/plages';
import { diceSpecSchema } from './valeurs/des';
import { campDeLInvocationSchema, enumNomme } from './valeurs/enums';
import { trappingCategorieSchema } from './valeurs/recolte';
import { weaponRangeSpecSchema } from './valeurs/armes';

const admission = (raison: string, ticket = 740) => ({ raison, ticket });

/** ADE II 04 l.393-394 */
export const protectriceMajoreeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  value: z.number(),
  contre: enumNomme({ distance: 'Arme à distance' }).optional(),
}), {
  value: { label: 'Majoration' },
  contre: { label: 'Contre', hint: 'Vide, contre toute attaque' },
}), admission('la majoration de l’Atout Protectrice : seule la capacité d’une Qualité la déclare'));

/** ADE II 04 l.368, l.370, l.395 ; SKC 23 l.33 */
export const sauvegardeSchema = nommerChamps(z.strictObject({
  faces: z.number(),
  sens: enumNomme({ auMoins: 'au moins', auPlus: 'au plus' }),
  indice: z.number(),
  contre: enumNomme({ projectileMagique: 'Projectile magique', nonMagique: 'Coup non magique' }).optional(),
}), {
  faces: { label: 'Faces du dé' },
  sens: { label: 'Sens' },
  indice: { label: 'Indice' },
  contre: { label: 'Contre', hint: 'Vide, contre toute attaque ; d’une pièce d’armure, celle qui touche où elle est portée' },
});

/** ADE II 04 l.147 */
export const severiteDesCritiquesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  value: z.number(),
  localisations: z.array(critTableSchema).min(1),
}), {
  value: { label: 'Modificateur' },
  localisations: { label: 'Localisations' },
}), admission('ce qu’une arme ajoute au jet du Tableau des Critiques : seule la capacité d’une Qualité le déclare', 738));

/** DPG 34 l.395 */
export const baisseDIndiceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  quality: ref('quality'),
  de: z.number().int().positive(),
  jamaisAZeroAvec: ref('quality').optional(),
}), {
  quality: { label: 'Qualité indicée' },
  de: { label: 'Baisse', hint: 'À 0 ou moins, l’objet perd la Qualité' },
  jamaisAZeroAvec: { label: 'Jamais sous 1 avec', hint: 'L’objet qui a cette autre Qualité garde un Indice d’au moins 1' },
}), admission('ce qu’une Qualité retire à l’Indice d’une autre : seule la capacité d’une Qualité le déclare', 7464));

/** Ce qu'une Qualité donne à son objet, sans condition ou selon l'objet. ADE II 04 l.216, l.224, l.239, l.266-270 ; DPG 34 l.33, l.45 */
export const donsDeLaQualite = () => ({
  effects: z.array(mecaniqueDe({ 'grantPsychTrait.envers': 'admis', ...REGIMES_DES_EFFETS_DECLENCHES }).triggeredEffect).optional(),
  passive: passifsDe(mecaniqueDe({ suspensionsPassives: 'admis', 'grantTrait.sAjoute': 'admis', 'grantTalent.sAjoute': 'admis', 'aura.rayonRunique': 'admis' }).gameOp).optional(),
  confere: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
});

/** DPG 34 l.91 */
export const armeDeJetSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: ref('weaponGroup'),
  range: weaponRangeSpecSchema,
  qualities: listeSansCle(z.array(qualityRefSchema).min(1)),
  revient: z.literal(true).optional(),
}), {
  groupe: { label: 'Groupe', hint: 'Celui de l’arme lancée' },
  range: { label: 'Portée' },
  qualities: { label: 'Qualités de l’arme lancée' },
  revient: { label: 'Revient en main', hint: 'Après une touche' },
}), admission('l’arme tenue qui se lance aussi : seule la capacité d’une Qualité la déclare', 7464));

/** DPG 34 l.39 */
export const projectionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  jet: charKeySchema,
  porteeDuBonus: charKeySchema,
  qualities: listeSansCle(z.array(qualityRefSchema).min(1)),
  effects: donsDeLaQualite().effects.unwrap(),
}), {
  jet: { label: 'Caractéristique du Test' },
  porteeDuBonus: { label: 'Portée (Bonus de)' },
  qualities: { label: 'Qualités du tir' },
  effects: { label: 'Effets déclenchés' },
}), admission('le tir sans Dégâts que projette l’arme tenue : seule la capacité d’une Qualité le déclare', 7464));

/** ADE II 04 l.287 */
export const voleeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  count: diceSpecSchema,
  radiusM: z.number().positive(),
}), {
  count: { label: 'Projectiles de la volée' },
  radiusM: { label: 'Rayon (m)', hint: 'Autour de la cible principale, les cibles secondaires possibles' },
}), admission('la volée d’un projectile qui se divise : seule la capacité d’une Qualité la déclare', 739));

/** ADE II 04 l.278 */
export const recuperationDeMunitionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  chance: z.number().int().min(1).max(100),
  chanceSurSolDefavorable: z.number().int().min(1).max(100),
  solsDefavorables: refs('terrain', { min: 1 }),
}), {
  chance: { label: 'Chance (%)' },
  chanceSurSolDefavorable: { label: 'Chance sur un sol défavorable (%)' },
  solsDefavorables: { label: 'Sols défavorables' },
}), admission('la chance de retrouver intacte une munition magique qui a manqué sa cible : seule sa fiche de `regles.json` la déclare', 739));

export const LIBELLES_DES_DONS = {
  effects: { label: 'Effets déclenchés' },
  passive: { label: 'Effets passifs', inverseCodex: { operations: { grantTalent: 'talent' } } },
  confere: { label: 'Qualités conférées', inverseCodex: { detail: 'Conférée' }, hint: 'Les Atouts et Défauts que cette Qualité donne à l’objet' },
} as const;

/** Ce qu'une Qualité, dont les capacités ont la forme `capacites`, ajoute ou retire à l'objet de ce type, d'un de ces Groupes, ou
 *  qui en a au moins `exemplaires` et au plus `exemplairesMax` : la clause joue une fois par objet, non par exemplaire. ADE II 04 l.224, l.228, l.233, l.343,
 *  l.365 ; DPG 33 l.19 ; DPG 34 l.225 */
export const clauseDObjetDe = <C,>(capacites: z.ZodType<C>) => structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
  /** Celui de l'instance (`ItemInstance.kind`) ; `trapping` : VDM 12 l.802-808 */
  type: trappingCategorieSchema.optional(),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  exemplaires: z.number().int().positive().optional(),
  exemplairesMax: z.number().int().positive().optional(),
  /** VDM 12 l.744-745 */
  etat: ref('etatDObjet').optional(),
  /** Celui de l'argument de l'instance. VDM 12 l.744 */
  domaine: ref('domain').optional(),
  capabilities: capacites.optional(),
  ...donsDeLaQualite(),
  remove: refs('quality', { min: 1 }).optional(),
}).refine((c) => c.type !== undefined || c.groupes !== undefined || c.exemplaires !== undefined || c.etat !== undefined, { message: 'Une clause nomme le type, les Groupes ou l’état de son objet, ou les exemplaires qu’elle demande.' })
  .refine((c) => c.exemplairesMax === undefined || (c.exemplaires !== undefined && c.exemplaires <= c.exemplairesMax), { path: ['exemplairesMax'], message: 'Une clause bornée en exemplaires nomme aussi son minimum, qui ne la dépasse pas.' }), {
  type: { label: 'Type d’objet' },
  groupes: { label: 'Groupes de l’objet' },
  exemplaires: { label: 'Exemplaires au moins', hint: 'La clause joue une seule fois, dès que l’objet a ce nombre d’exemplaires de la Qualité' },
  exemplairesMax: { label: 'Exemplaires au plus', hint: 'Au-delà de ce nombre d’exemplaires, la clause ne joue plus' },
  etat: { label: 'État de l’objet' },
  domaine: { label: 'Domaine de la Qualité' },
  capabilities: { label: 'Capacités mécaniques' },
  ...LIBELLES_DES_DONS,
  remove: { label: 'Qualités retirées' },
}), 'clauseDObjetDe', 'clause', { capabilities: capacites }), admission('ce qu’une Qualité donne selon son objet : seule `qualities.json` le déclare'));

/** D'où une Qualité agit encore sur son porteur, l'objet ni porté ni tenu : au fourreau, ou où qu'il soit sur lui. ADE II 04 l.171, l.212 */
export const porteeDeLaQualiteSchema = enumNomme({ fourreau: 'Même au fourreau', sac: 'Même au sac' });

/** Ce que l'objet prend chaque matin à son porteur pour que sa magie persiste. ADE II 04 l.172 */
export const entretienDObjetSchema = structureDuDomaine(nommerChamps(z.strictObject({
  blessures: z.number().int().positive(),
  reprise: z.number().int().positive(),
}), {
  blessures: { label: 'Blessures par matin' },
  reprise: { label: 'Blessures pour réactiver', hint: 'Ce qu’il en coûte le matin où l’objet dormait, la veille non servie' },
}), { raison: 'l’entretien quotidien d’un objet : seule une Qualité le déclare', ticket: 738 });

/** Le grief qu'un peuple garde contre qui porte l'objet : `visite`, la table (`tables.json`) dont la première rangée se joue
 *  à chaque interlude de ce porteur ; `sauf`, les Qualités de l'objet qui l'en délient. ADE II 04 l.160, l.361, l.363 */
export const griefDeQualiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  peuple: ref('groupe'),
  visite: ref('table', undefined, 'parValeur'),
  sauf: refs('quality', { min: 1 }).optional(),
}), {
  peuple: { label: 'Peuple lésé' },
  visite: { label: 'Visite', hint: 'La table dont la première rangée se joue à l’ouverture de chaque interlude' },
  sauf: { label: 'Sauf avec', hint: 'Un objet qui a l’une de ces Qualités n’est pas réclamé' },
}), admission('le grief d’un peuple contre le porteur d’un objet : seule une Qualité le déclare', 738));

/** Ce que fait l'esprit libéré loin de qui l'a lié : le camp qu'il prend, ou son retour dans l'Aethyr. VDM 02 l.456 ; VDM 12 l.746 */
const issueDeLEspritSchema = enumNomme({ lanceur: 'il obéit', adverse: 'il attaque', disparait: 'il disparaît' });

/** Ce que fait l'esprit d'un objet brisé. VDM 12 l.746 */
export const espritLibereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  auLieur: campDeLInvocationSchema,
  sinon: listeSansCle(z.array(issueDeLEspritSchema).min(1)),
}), {
  auLieur: { label: 'Son camp, près de qui l’a lié' }, sinon: { label: 'Sinon, une issue au hasard' },
}), { raison: 'ce que fait l’esprit d’un objet brisé : seule la libération d’une Qualité le déclare', ticket: 6925 });
