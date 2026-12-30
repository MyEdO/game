/** Les réparations : l'artisan d'un établissement qui rafistole un véhicule (`lieux-services.json`), et celle d'un objet abîmé par un héros, que portent un Groupe d'armure (`weaponGroups.json`) et la règle des armes
 *  (`regles.json`). LDB 62 l.135 ; LDB 63 l.66 ; ADE3 24 l.11-24 ; CRB 031 l.17, l.21.
 *  Celle d'une Structure (`regles.json`). AA 10 l.131-134.
 *  L'Amélioration qu'il pose à un véhicule (`naval-traits.json`). EW 20 */
import { z } from 'zod';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { structureDuDomaine } from './interne/domaine';
import { sujetDuJetSchema } from './mecanique/valeursDOp';
import { metaDesChamps, nommerChamps } from './meta';
import { refOuSpec } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { tirageSchema } from './valeurs/des';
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

/** Le Test étendu par lequel le groupe pose lui-même une Amélioration, un jour par Test, et ce que lui coûtent les pièces. LDB 12 l.170-185 ; EW 20 */
export const poseParLeGroupeSchema = structureDuDomaine(nommerChamps(z.strictObject({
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
}), { raison: 'la pose d’une Amélioration de véhicule par le groupe', ticket: 7491 });

/** Réparer une Structure par le Métier de sa matière (`structures.json › metier`) : au calme, un Test, puis des heures de travail ; dans le
 *  feu du combat, un Test étendu. AA 10 l.131-134 */
export const travauxSurStructureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  auCalme: structureDuDomaine(nommerChamps(z.strictObject({ difficulty: difficultySchema, heures: tirageSchema, blessures: tirageSchema }), {
    difficulty: { label: 'Difficulté du Test' }, heures: { label: 'heures de travail' }, blessures: { label: 'Blessures rendues' },
  }), { raison: 'la réparation d’une Structure au calme', ticket: 1595 }),
  auCombat: structureDuDomaine(nommerChamps(z.strictObject({ difficulty: difficultySchema, dr: z.number().int().positive(), blessures: tirageSchema }), {
    difficulty: { label: 'Difficulté du Test étendu' }, dr: { label: 'DR à atteindre' }, blessures: { label: 'Blessures rendues' },
  }), { raison: 'la réparation d’une Structure dans le feu du combat', ticket: 1595 }),
}), { auCalme: { label: 'au calme' }, auCombat: { label: 'dans le feu du combat' } }), { raison: 'la réparation d’une Structure', ticket: 1595 });

/** Qui rafistole un véhicule dans un établissement : son Métier, sa valeur, et son prix en couronnes par heure de travail. EDOC 07 l.355 */
export const rafistoleurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  artisan: z.number().int().min(1).max(99),
  tarif: z.number().int().positive(),
}), {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }),
  artisan: { label: 'compétence de l’artisan' },
  tarif: { label: 'Couronnes d’or par heure', hint: 'Payées si le Test réussit' },
}), { raison: 'l’artisan d’un établissement qui rafistole un véhicule', ticket: 7491 });
