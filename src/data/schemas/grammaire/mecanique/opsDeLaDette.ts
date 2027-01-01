import { z } from 'zod';
import { nommerChamps } from '../meta';
import { refusDeLaDetteSchema } from '../valeurs/enums';
import { formulaSchema } from '../valeurs/formules';
import { favorLevelSchema } from '../valeurs/recolte';

/** Les ops de ce que l'on doit, celle d'un héros comme celle de son Entreprise : la dette, le prêt, leurs intérêts et leur
 *  créancier. ADE3 07 l.13-29 ; DSLF 040 l.19 */
export const DECLARATIONS_DE_LA_DETTE = {
  /** `dette` — la cible doit `montant` sous de cuivre : sa bourse en paie ce qu'elle peut, le reste lui est réclamé à la
   *  clôture de chaque intermède (`ActiveEffect.dette`, `devisDeCloture`). `pret` : elle emprunte ce montant à `creancier`, qui
   *  le lui verse, et lui doit `interet` sous de cuivre à chaque échéance (`ActiveEffect.pret`) ; déjà endettée, son prêt
   *  s'accroît, au même créancier. DSLF 040 l.19 ; ADE3 07 l.13-29 */
  dette: nommerChamps(z.strictObject({
    op: z.literal('dette'), montant: formulaSchema,
    pret: nommerChamps(z.strictObject({ creancier: z.string().min(1), interet: z.number().int().min(1) }), { creancier: { label: 'créancier', texte: { regime: 'designation' } }, interet: { label: 'intérêt de chaque échéance (sous de cuivre)' } }).optional(),
  }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 240 }, pret: { label: 'prêté par' } }),
  /** Le héros visé rembourse `montant` sous de cuivre de la dette de son Entreprise, que la composition de l'Activité pose
   *  (`flowDeLActivite`) et que sa prise a payé : la dette diminuée, effacée soldée, le remboursement investi
   *  (`entrepriseRemboursee`) ; `pret` : son prêt, d'un montant que le prix a payé (`ActiveEffect.pret`). ADE3 07 l.15 ; ADE3 12 l.19 */
  rembourser: nommerChamps(z.strictObject({ op: z.literal('rembourser'), montant: z.number().int().min(1).optional(), pret: z.literal(true).optional() })
    .refine((o) => !o.pret || o.montant !== undefined, { path: ['montant'], message: 'rembourser : un prêt se rembourse d’un montant dit.' }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)" }, pret: { label: 'son prêt' } }),
  /** Ops de l'ENTREPRISE (`OPS_DE_L_ENTREPRISE`, `engine/famillesDOps.ts`) : jouées sur l'Entreprise de chaque héros visé
   *  (`entrepriseDuHeros`), ou, `pret`, sur le prêt du héros (`ActiveEffect.pret`). L'intérêt suivant de sa dette multiplié par
   *  `facteur` jusqu'au premier payé. ADE3 07 l.27 */
  interetMajore: nommerChamps(z.strictObject({ op: z.literal('interetMajore'), facteur: z.number().int().min(2), pret: z.literal(true).optional() }), { op: { label: "opération" }, facteur: { label: "facteur" }, pret: { label: 'de son prêt' } }),
  /** Le héros visé refuse à son créancier le prochain intérêt de son `pret` (`interet`), ou renie le prêt (`dette`) : l'échéance
   *  suivante est manquée (`Creance.refus`). ADE3 07 l.23, l.29 */
  refuserLePret: nommerChamps(z.strictObject({ op: z.literal('refuserLePret'), refus: refusDeLaDetteSchema }), { op: { label: "opération" }, refus: { label: 'refuse' } }),
  /** L'Entreprise saisie par son créancier : son établissement retiré, sa dette éteinte avec elle. ADE3 07 l.29 */
  entrepriseSaisie: nommerChamps(z.strictObject({ op: z.literal('entrepriseSaisie') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `niveau` due au créancier de la dette de l'Entreprise, ou du `pret` du héros (`accorderLaFaveur`). ADE3 07 l.27-29 */
  faveurAuCreancier: nommerChamps(z.strictObject({ op: z.literal('faveurAuCreancier'), niveau: favorLevelSchema, pret: z.literal(true).optional() }), { op: { label: "opération" }, niveau: { label: "niveau" }, pret: { label: 'de son prêt' } }),
  /** L'intérêt de sa dette multiplié par `facteur` tant qu'elle court (`DetteDEntreprise.facteur`). ADE3 09 l.23 */
  interetMultiplie: nommerChamps(z.strictObject({ op: z.literal('interetMultiplie'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** La dette réduite de `pct` pour cent, soldée à zéro (`entrepriseDesendettee`). ADE3 09 l.79, l.95 */
  detteReduite: nommerChamps(z.strictObject({ op: z.literal('detteReduite'), pct: z.number().int().min(1).max(100) }), { op: { label: "opération" }, pct: { label: "part de la dette (%)" } }),
};
