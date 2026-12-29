/**
 * LES SORTES D'AMBITION (MyEdO/game#7318) : ce qu'une Ambition d'une sorte rapporte et la place qu'elle prend
 * (`sortesDAmbition.json`), qui peut la porter, combien, et ce qu'elle fait tenir tant qu'elle court.
 * LDB 06 l.475-523 ; CRB 017 l.13-25, l.68-70 ; DPG 22 l.7, l.33, l.39-49, l.59-67
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe, mecaniqueDe } from './mecanique/opsRecursives';
import { REGIMES_DES_HEROS_VISES } from './mecanique/regimes';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps } from './meta';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { cibleDeRef, varianteAdmise, varianteDe, type CiblePsy } from '../../../engine/psych/ciblage';
import type { Condition } from '../../../engine/flowCore';
import { conditionCondCtxSchema, type exempleDAmbitionSchema } from './campagne';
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

/** Le Trait que tient chaque héros qui porte l'Ambition et satisfait `when`, tant qu'elle court : un Trait psychologique,
 *  envers la Cible de l'Ambition (`ambitionSchema`, `cible`), ou un Trait sans Cible. DPG 22 l.49, l.67 ; HEPG 17 l.7-21 */
const traitDAmbitionSchema = structureDuDomaine(nommerChamps(affinerAvecCatalogues(z.strictObject({
  trait: ref(idDe('trait', undefined, { nue: true })),
  when: conditionCondCtxSchema.optional(),
}), (lire) => {
  const { estCibleType } = lireLesCiblesPsy(lire);
  const cat = lire.catalogueLu('psychology');
  return ({ trait }, ctx) => {
    if (entreeDe('psychologies', trait.id, cat()) && !estCibleType(trait.id)) ctx.addIssue({ code: 'custom', path: ['trait'], message: `« ${trait.id} » ne vise aucune Cible : voir ses « targets » (psychology.json).` });
  };
}), {
  trait: { label: 'Trait' },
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
 *  qu'une autre remplace), ce qu'elle fait tenir tant qu'elle court (`tantQuElleCourt`), la sorte dont elle prend la place (`aLaPlaceDe`), celle dont une Ambition offerte se
 *  prend aussi comme elle (`deLaSorte`), si aucune autre ne la remplace tant qu'elle court (`tenace`), ce que chaque héros
 *  payé reçoit à la séance où elle avance (`auProgres`) et quand elle s'accomplit (`auSolde`), si le héros peut
 *  prendre sa retraite à la place (`retraite`), ce que chacune encore en cours à sa mort retient de la part de PX due au prochain
 *  héros de son joueur (`retenueAuDeces`), les Talents dont chaque achat y compte pour une (`talents`), si elle passe alors à
 *  ce prochain héros, parent du mort (`repriseParUnParent`), si, au carnet de tous ceux qui peuvent la porter, elle paie aussi
 *  les autres quand le premier l'accomplit (`commune`), et si l'accomplie garde sa place jusqu'à la fin de la séance (`suivanteALaSeance`). Celle qui prend la place d'une autre en suit les exclusions et
 *  les places, moins ce que ses propres `places` en limitent au départ.
 *  LDB 06 l.477-482, l.519-524 ; CRB 017 l.23-25, l.68-70 ; DPG 22 l.7, l.33, l.59, l.67, l.73 ; DPG 21 l.39-49 ; HEPG 17 l.11, l.46 */
export const ambitionDUnCoeurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionCondCtxSchema.optional(),
  exclusiveDe: refs('sorteDAmbition', { min: 1 }).optional(),
  places: placesDAmbitionSchema.optional(),
  tantQuElleCourt: traitDAmbitionSchema.optional(),
  aLaPlaceDe: ref('sorteDAmbition').optional(),
  deLaSorte: ref('sorteDAmbition').optional(),
  tenace: z.literal(true).optional(),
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
  deLaSorte: { label: 'Prise dans la sorte', hint: 'Une Ambition offerte de cette sorte se prend aussi comme celle-ci' },
  tenace: { label: 'Tenace', hint: 'Tant qu’elle court, aucune autre ne la remplace' },
  auProgres: { label: 'À la séance où elle avance', hint: 'Ce que reçoit chaque héros payé' },
  auSolde: { label: 'Une fois accomplie', hint: 'Ce que reçoit chaque héros payé' },
  retraite: { label: 'Ou la retraite', hint: 'Accomplie, le héros peut quitter le jeu au lieu d’être payé : la moitié de ses PX gagnés passe au prochain de son joueur' },
  retenueAuDeces: { label: 'Retenue à la mort', hint: 'La moitié des PX d’un héros mort passe au prochain de son joueur, moins ce nombre pour chacune encore en cours' },
  commune: { label: 'Commune, elle paie les autres', hint: 'Au carnet de tous les héros de la compagnie qui peuvent la porter, elle paie aussi ceux qui ne le peuvent pas, une fois, quand le premier l’accomplit' },
  repriseParUnParent: { label: 'Reprise par un parent', hint: 'En cours à la mort de son porteur, elle passe au prochain héros de son joueur s’il est son parent' },
  talents: { label: 'Talents qui en tiennent lieu', hint: 'Chaque achat de l’un d’eux compte pour une de plus, en cours à la mort de son porteur' },
  suivanteALaSeance: { label: 'La suivante à la fin de la séance', hint: 'Accomplie, elle garde sa place jusqu’à la fin de la séance' },
}), { raison: 'ce que vaut une sorte d’Ambition sous un cœur de règles, que seul leur catalogue compose', ticket: 7318 });

/** Ce que le jugement d'une Ambition lit de sa sorte (`sortesDAmbition.json`). */
export interface SorteLue {
  coeurs: Partial<Record<string, z.output<typeof ambitionDUnCoeurSchema>>>;
  exemples?: readonly AmbitionLue[];
}
type AmbitionLue = Pick<z.output<typeof exempleDAmbitionSchema>, 'id' | 'target' | 'heritiers' | 'etapes'>;

/** Les Cibles dont `c` attend qu'elles soient abattues (`abattu`), hors de toute négation. DPG 22 l.53 */
const ciblesAbattues = (c: Condition): CiblePsy[] => (c.kind === 'abattu' ? [cibleDeRef(c.target)] : c.kind === 'all' || c.kind === 'any' ? c.of.flatMap(ciblesAbattues) : []);

/** Refuse, à son `chemin`, chaque Ambition de `jugees` sans étape, dont l'id ou celui d'une étape est déjà pris par une autre,
 *  `autres` comprises (la clé de leur objectif, MyEdO/game#7019), ou à Cible (`heritiers` compris) que le Trait psychologique de
 *  sa sorte n'attend pas, ou qu'aucune étape ne reconnaît abattue. DPG 22 l.53 */
export function refuserLesAmbitionsFautives(
  jugees: readonly { ambition: AmbitionLue; sorte: SorteLue | undefined; chemin: readonly (string | number)[] }[],
  autres: readonly AmbitionLue[], cat: Catalogue, ctx: z.RefinementCtx,
): void {
  const ids = new Set(autres.map((a) => a.id));
  const ambitionDeLEtape = new Map(autres.flatMap((a) => a.etapes.map((e) => [e.id, a.id] as const)));
  for (const { ambition, sorte, chemin } of jugees) {
    const faute = (path: readonly (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path: [...chemin, ...path], message });
    if (ids.has(ambition.id)) faute(['id'], `l'id « ${ambition.id} » est déjà celui d'une autre Ambition.`);
    ids.add(ambition.id);
    if (!ambition.etapes.length) faute(['etapes'], 'aucune étape : une Ambition en porte au moins une.');
    const traits = Object.values(sorte?.coeurs ?? {}).flatMap((c) => c?.tantQuElleCourt?.trait.id ?? []).filter((id) => entreeDe('psychologies', id, cat));
    const { target: cible, heritiers = [] } = ambition;
    const nonVisee = (c: NonNullable<typeof cible>) => traits.some((trait) => !varianteAdmise(trait, varianteDe(cibleDeRef(c)), cat));
    const NON_VISEE = 'Le Trait de sa sorte ne vise pas cette sorte de Cible : voir ses « targets » (psychology.json).';
    if (heritiers.length && !cible) faute(['heritiers'], 'Un héritier succède à une Cible : elle manque.');
    if (cible && !traits.length) faute(['target'], 'Cible sans effet : sa sorte ne fait tenir aucun Trait à Cible.');
    if (cible && nonVisee(cible)) faute(['target'], NON_VISEE);
    const abattues = new Set(ambition.etapes.flatMap((e) => (e.when ? ciblesAbattues(e.when) : [])));
    heritiers.forEach((h, j) => {
      if (nonVisee(h.target)) faute(['heritiers', j, 'target'], NON_VISEE);
      if (cible && abattues.has(cibleDeRef(cible)) && !abattues.has(cibleDeRef(h.target))) faute(['heritiers', j, 'target'], 'Aucune étape ne se franchit quand cet héritier est abattu, alors qu’une le fait pour la Cible.');
    });
    ambition.etapes.forEach((etape, j) => {
      const autre = ambitionDeLEtape.get(etape.id);
      if (autre !== undefined && autre !== ambition.id) faute(['etapes', j, 'id'], `l'id d'étape « ${etape.id} » est déjà celui d'une étape de l'Ambition « ${autre} ».`);
      ambitionDeLEtape.set(etape.id, ambition.id);
    });
  }
}
