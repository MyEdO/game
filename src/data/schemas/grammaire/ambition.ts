/**
 * LES SORTES D'AMBITION (MyEdO/game#7318) : ce qu'une Ambition d'une sorte rapporte et la place qu'elle prend
 * (`sortesDAmbition.json`), qui peut la porter, combien, et ce qu'elle fait tenir tant qu'elle court.
 * LDB 05 l.793-841 ; CRB 017 l.13-25, l.68-70 ; DPG 22 l.7, l.33, l.39-49, l.59-67
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe, mecaniqueDe, REGIMES_DES_HEROS_VISES } from './mecanique';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps } from './meta';
import { conditionCondCtxSchema } from './campagne';
import { affinerAvecCatalogues, idDe, ref, refs } from './ref';
import { lireLesCiblesPsy } from './reference';

const opsDuHerosPaye = executeesDe(mecaniqueDe(REGIMES_DES_HEROS_VISES).gameOp);

/** Combien d'Ambitions d'une sorte un porteur prend, toutes gardées : tant qu'il n'en a eu aucune (`auDepart`), puis à
 *  chaque séance (`parSeance`), et ce que chacune de plus lui coûte de Points de Chance à la séance suivante (`auDela`).
 *  DPG 22 l.33, l.39-45, l.61-63 */
const placesDAmbitionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  auDepart: z.number().int().positive(),
  parSeance: z.number().int().positive().optional(),
  auDela: z.number().int().positive().optional(),
}), {
  auDepart: { label: 'Au départ', hint: 'Combien il en prend quand il n’en a encore eu aucune' },
  parSeance: { label: 'Par séance', hint: 'Combien il en prend ensuite à chaque séance' },
  auDela: { label: 'Au-delà', hint: 'Points de Chance en moins à la séance suivante, pour chacune de plus' },
}), { raison: 'les places d’une sorte d’Ambition qui en tient plusieurs, que seul leur catalogue compose', ticket: 7318 });

/** Le Trait psychologique à Cible que tient envers la Cible de l'Ambition (`ambitionSchema`, `cible`) chaque héros qui la
 *  porte et satisfait `when`, tant qu'elle court. DPG 22 l.49, l.67 */
const traitDAmbitionSchema = structureDuDomaine(nommerChamps(affinerAvecCatalogues(z.strictObject({
  trait: ref(idDe('psychology', undefined, { nue: true })),
  when: conditionCondCtxSchema.optional(),
}), (lire) => {
  const { estCibleType } = lireLesCiblesPsy(lire);
  return ({ trait }, ctx) => {
    if (!estCibleType(trait.id)) ctx.addIssue({ code: 'custom', path: ['trait'], message: `« ${trait.id} » ne vise aucune Cible : voir ses « cibles » (psychology.json).` });
  };
}), {
  trait: { label: 'Trait psychologique' },
  when: { label: 'Pour quel héros', hint: 'Jugée sur chaque héros qui la porte ; absente, tous' },
}), { raison: 'le Trait d’une Ambition en cours, que seul le catalogue des sortes compose', ticket: 7318 });

/** Les PX d'une victoire notable (`talentDAmbitionSchema`, `victoire`). DPG 21 l.47-49 */
const victoireDAmbitionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  px: z.int().positive(),
  pxSurUneTribu: z.int().positive().optional(),
}), { px: { label: 'PX' }, pxSurUneTribu: { label: 'PX quand la Cible est une tribu ou un clan' } }), {
  raison: 'les PX d’une victoire notable, que seul le catalogue des sortes compose', ticket: 7490,
});

/** Un Talent à Cible dont chaque achat tient lieu d'Ambition de la sorte, jamais accomplie : les PX que vaut à son porteur
 *  chaque victoire notable sur sa Cible (`payerLesVictoires`), `pxSurUneTribu` quand elle est une tribu.
 *  DPG 21 l.39-49 */
const talentDAmbitionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  talent: ref('talent'),
  victoire: victoireDAmbitionSchema,
}), {
  talent: { label: 'Talent' },
  victoire: { label: 'À chaque victoire notable sur sa Cible' },
}), { raison: 'le Talent qui tient lieu d’une Ambition, que seul le catalogue des sortes compose', ticket: 7490 });

/** Une sorte d'Ambition sous un cœur de règles : qui peut la porter (`when`, jugée au contexte du porteur), les sortes dont
 *  une Ambition en cours l'empêche, et réciproquement (`exclusiveDe`), combien il en prend (`places` ; absent, une,
 *  qu'une autre remplace), ce qu'elle fait tenir tant qu'elle court (`tantQuElleCourt`), la sorte dont elle prend la place (`aLaPlaceDe`), ce que chaque héros
 *  payé reçoit à la séance où elle avance (`auProgres`) et quand elle s'accomplit (`auSolde`), si le héros peut
 *  prendre sa retraite à la place (`retraite`), ce que chacune encore en cours à sa mort retient de la part de PX due au prochain
 *  héros de son joueur (`retenueAuDeces`), les Talents dont chaque achat y compte pour une (`talents`), si elle passe alors à
 *  ce prochain héros, parent du mort (`repriseParUnParent`), si, au carnet de tous ceux qui peuvent la porter, elle paie aussi
 *  les autres quand le premier l'accomplit (`commune`), et si l'accomplie garde sa place jusqu'à la fin de la séance (`suivanteALaSeance`). Celle qui prend la place d'une autre en suit les exclusions et
 *  les places, moins ce que ses propres `places` en limitent au départ.
 *  LDB 05 l.795-800, l.837-842 ; CRB 017 l.23-25, l.68-70 ; DPG 22 l.7, l.33, l.59, l.67, l.73 ; DPG 21 l.39-49 */
export const ambitionDUnCoeurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema.optional(),
  exclusiveDe: refs('sorteDAmbition', { min: 1 }).optional(),
  places: placesDAmbitionSchema.optional(),
  tantQuElleCourt: traitDAmbitionSchema.optional(),
  aLaPlaceDe: ref('sorteDAmbition').optional(),
  auProgres: opsDuHerosPaye.optional(),
  auSolde: opsDuHerosPaye,
  retraite: z.literal(true).optional(),
  retenueAuDeces: z.int().nonnegative().optional(),
  suivanteALaSeance: z.literal(true).optional(),
  commune: z.literal(true).optional(),
  repriseParUnParent: z.literal(true).optional(),
  talents: listeSansCle(z.array(talentDAmbitionSchema).min(1)).optional(),
}).superRefine((s, ctx) => {
  if (!s.aLaPlaceDe) return;
  const deLaPlace = (path: string[]) => ctx.addIssue({ code: 'custom', path, message: 'Se déclare sur la sorte dont elle prend la place.' });
  if (s.exclusiveDe) deLaPlace(['exclusiveDe']);
  if (s.places?.parSeance !== undefined) deLaPlace(['places', 'parSeance']);
  if (s.places?.auDela !== undefined) deLaPlace(['places', 'auDela']);
}), {
  when: { label: 'Qui peut la porter', hint: 'Jugée sur le héros, ou sur le groupe ; absente, tous' },
  exclusiveDe: { label: 'Jamais avec', hint: 'Tant que l’une court, son porteur ne prend pas l’autre' },
  places: { label: 'Plusieurs à la fois', hint: 'Combien son porteur en prend ; absent, une seule, qu’une autre remplace' },
  tantQuElleCourt: { label: 'Tant qu’elle court' },
  aLaPlaceDe: { label: 'À la place de', hint: 'La sorte d’Ambition dont elle prend la place ; absente, elle a la sienne' },
  auProgres: { label: 'À la séance où elle avance', hint: 'Ce que reçoit chaque héros payé' },
  auSolde: { label: 'Une fois accomplie', hint: 'Ce que reçoit chaque héros payé' },
  retraite: { label: 'Ou la retraite', hint: 'Accomplie, le héros peut quitter le jeu au lieu d’être payé : la moitié de ses PX gagnés passe au prochain de son joueur' },
  retenueAuDeces: { label: 'Retenue à la mort', hint: 'La moitié des PX d’un héros mort passe au prochain de son joueur, moins ce nombre pour chacune encore en cours' },
  commune: { label: 'Commune, elle paie les autres', hint: 'Au carnet de tous les héros de la compagnie qui peuvent la porter, elle paie aussi ceux qui ne le peuvent pas, une fois, quand le premier l’accomplit' },
  repriseParUnParent: { label: 'Reprise par un parent', hint: 'En cours à la mort de son porteur, elle passe au prochain héros de son joueur s’il est son parent' },
  talents: { label: 'Talents qui en tiennent lieu', hint: 'Chaque achat de l’un d’eux compte pour une de plus, en cours à la mort de son porteur' },
  suivanteALaSeance: { label: 'La suivante à la fin de la séance', hint: 'Accomplie, elle garde sa place jusqu’à la fin de la séance' },
}), { raison: 'ce que vaut une sorte d’Ambition sous un cœur de règles, que seul leur catalogue compose', ticket: 7318 });
