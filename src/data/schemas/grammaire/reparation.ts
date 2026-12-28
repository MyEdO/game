/** La réparation d'un objet abîmé par un héros, que portent un Groupe d'armure (`weaponGroups.json`) et la règle des armes
 *  (`regles.json`). LDB 62 l.135 ; LDB 63 l.66 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21 */
import { z } from 'zod';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { nommerChamps } from './meta';
import { refOuSpec } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { maisonSchema } from './valeurs/source';

/** L'atelier que demande un objet qui a subi plus de `auDela` points de Dégâts. LDB 62 l.135 ; CRB 031 l.17 */
const atelierAuDelaSchema = nommerChamps(z.strictObject({
  auDela: z.number().int().min(1),
  ...champsDAcces,
}).superRefine((r, ctx) => refuserLAccesMuet(r, ctx, 'une réparation')), {
  auDela: { label: 'Au-delà de (points de Dégâts)' },
  ...META_DE_L_ACCES,
});

/** Ce que demande à un héros la réparation : son Métier, le DR de travail par point de Dégâts, la Difficulté de son Test étendu
 *  d'une heure par Test, absente si le livre n'en imprime aucun, l'accès aux outils et à l'atelier (`champsDAcces`), et l'atelier
 *  qu'un objet plus abîmé demande en plus. LDB 62 l.135 ; LDB 63 l.66 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21 */
export const reparationParUnHerosSchema = nommerChamps(z.strictObject({
  metier: refOuSpec('skill'),
  drParPoint: z.number().int().min(1),
  difficulty: difficultySchema.optional(),
  ...champsDAcces,
  atelier: atelierAuDelaSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((r, ctx) => refuserLAccesMuet(r, ctx, 'une réparation')), {
  metier: { label: 'Métier' },
  drParPoint: { label: 'DR de travail par point de Dégâts' },
  difficulty: { label: 'Difficulté du Test étendu', hint: 'Présente : la réparation est un Test étendu, une heure par Test ; vide : elle ne prend que ses heures' },
  ...META_DE_L_ACCES,
  atelier: { label: 'Atelier exigé', hint: 'Ce qu’il faut en plus des outils à un objet plus abîmé' },
  maison: { label: 'arbitrage maison' },
});
