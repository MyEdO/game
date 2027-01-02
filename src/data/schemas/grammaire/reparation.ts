/** Les réparations : l'artisan d'un établissement qui rafistole un véhicule (`lieux-services.json`), et celle d'un objet abîmé par un héros, que portent un Groupe d'armure (`weaponGroups.json`) et la règle des armes
 *  (`regles.json`). LDB 62 l.133 ; LDB 63 l.64 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21.
 *  Celle d'une Structure (`regles.json`). AA 77 l.38-41.
 *  L'Amélioration qu'il pose à un véhicule (`naval-traits.json`). EW 20 */
import { z } from 'zod';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { sujetDuJetSchema } from './mecanique/valeursDOp';
import { metaDesChamps, nommerChamps } from './meta';
import { refOuSpec } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { tirageSchema } from './valeurs/des';
import { maisonSchema } from './valeurs/source';

/** L'atelier que demande un objet qui a subi plus de `auDela` points de Dégâts. LDB 62 l.133 ; CRB 031 l.17 */
const atelierAuDelaSchema = nommerChamps(z.strictObject({
  auDela: z.number().int().min(1),
  ...champsDAcces,
}).superRefine((r, ctx) => refuserLAccesMuet(r, ctx, 'une réparation')), {
  auDela: { label: 'Au-delà de (points de Dégâts)' },
  ...META_DE_L_ACCES,
});

/** Ce que demande à un héros la réparation : son Métier, le DR de travail par point de Dégâts, la Difficulté de son Test étendu
 *  et ses minutes par Test, absentes si le livre n'en imprime aucun, l'accès aux outils et à l'atelier (`champsDAcces`), et l'atelier
 *  qu'un objet plus abîmé demande en plus. LDB 62 l.133 ; LDB 63 l.64 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21 */
export const reparationParUnHerosSchema = nommerChamps(z.strictObject({
  metier: refOuSpec('skill'),
  drParPoint: z.number().int().min(1),
  difficulty: difficultySchema.optional(),
  minutes: z.number().int().min(1).optional(),
  ...champsDAcces,
  atelier: atelierAuDelaSchema.optional(),
  maison: maisonSchema.optional(),
}).superRefine((r, ctx) => {
  refuserLAccesMuet(r, ctx, 'une réparation');
  if ((r.difficulty === undefined) !== (r.minutes === undefined)) ctx.addIssue({ code: 'custom', path: ['minutes'], message: 'Une réparation par un Test dit sa Difficulté et ses minutes par Test ; sans Test, ni l’une ni les autres.' });
}), {
  metier: { label: 'Métier' },
  drParPoint: { label: 'DR de travail par point de Dégâts' },
  difficulty: { label: 'Difficulté du Test étendu', hint: 'Présente : la réparation est un Test étendu ; vide : elle ne prend que ses heures' },
  minutes: { label: 'Minutes par Test' },
  ...META_DE_L_ACCES,
  atelier: { label: 'Atelier exigé', hint: 'Ce qu’il faut en plus des outils à un objet plus abîmé' },
  maison: { label: 'arbitrage maison' },
});

/** Le Test étendu par lequel le groupe pose lui-même une Amélioration, un jour par Test, et ce que lui coûtent les pièces. LDB 12 l.170-185 ; EW 20 */
export const poseParLeGroupeSchema = nommerChamps(z.strictObject({
  metier: refOuSpec('skill'),
  difficulty: difficultySchema,
  dr: z.number().int().positive(),
  price: z.number().positive(),
  /** EW 19 l.143 */
  partout: z.literal(true).optional(),
  maison: maisonSchema,
}), {
  metier: { label: 'Métier' },
  difficulty: { label: 'Difficulté' },
  dr: { label: 'DR à atteindre' },
  price: { label: 'Prix des pièces (CO)' },
  partout: { label: 'Hors d’une ville aussi', hint: 'Le groupe y a ses outils de Métier' },
  maison: { label: 'Arbitrage maison' },
});

/** Réparer une Structure par le Métier de sa matière (`structures.json › metier`) : au calme, un Test, puis des heures de travail ; dans le
 *  feu du combat, un Test étendu. AA 77 l.38-41 */
export const travauxSurStructureSchema = nommerChamps(z.strictObject({
  auCalme: nommerChamps(z.strictObject({ difficulty: difficultySchema, heures: tirageSchema, blessures: tirageSchema }), {
    difficulty: { label: 'Difficulté du Test' }, heures: { label: 'heures de travail' }, blessures: { label: 'Blessures rendues' },
  }),
  auCombat: nommerChamps(z.strictObject({ difficulty: difficultySchema, dr: z.number().int().positive(), blessures: tirageSchema }), {
    difficulty: { label: 'Difficulté du Test étendu' }, dr: { label: 'DR à atteindre' }, blessures: { label: 'Blessures rendues' },
  }),
}), { auCalme: { label: 'au calme' }, auCombat: { label: 'dans le feu du combat' } });

/** Qui rafistole un véhicule dans un établissement : son Métier, sa valeur, et son prix en couronnes par heure de travail. EDOC 047 l.46 */
export const rafistoleurSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  artisan: z.number().int().min(1).max(99),
  tarif: z.number().int().positive(),
}), {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }),
  artisan: { label: 'compétence de l’artisan' },
  tarif: { label: 'Couronnes d’or par heure', hint: 'Payées si le Test réussit' },
});
