/** Les ops d’un conteneur et ce qu’elles renvoient. */
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import { effetDurableSchema, enumNomme } from '../valeurs/enums';
import { deDuParse } from '../valeurs/plages';
import { formulaSchema } from '../valeurs/formules';
import { ecartsDeCouverture } from '../ecarts-de-couverture';
import { marquerProduit } from '../interne/produits';
import { entreeDe } from '../../catalogue/catalogue';
import type { Catalogue } from '../../catalogue/catalogue';
import { issueDeTable } from '../../catalogue/effectTables';
import { estOpDuMonde } from '../../../../engine/famillesDOps';
import { formatDice, totalDuDe } from '../../../../engine/dice';
import type { DiceSpec } from '../../../../engine/dice';
import { facesDuDe } from '../../../../engine/tables';
import { ref } from '../ref';
import { affinerAvecCatalogues } from '../raffinement';
import { META_D_ECHEANCE, champsDuModExecute } from '../modsDuPorteur';
import { nomDOpRollTable, nombreOuPecheSchema, champDEcheanceEnPenitences, metaDEcheanceEnPenitences } from './valeursDOp';
import { refuserLaRangeeInconnue } from './rangees';
import { REGIMES_DES_HEROS_VISES, DUREE_DE_LA_SOURCE } from './regimes';
import type { Regimes } from './regimes';

/** Une op lue pour ses renvois de table : `rollTable` à table référencée, ou à rangées en ligne. */
type OpARenvois = { op: string; table?: { id: string }; entries?: readonly { ops: readonly OpARenvois[] }[] };
/** Les tables que renvoient les `rollTable` des ops `ops`, rangées en ligne comprises. */
const renvoisDesOps = (ops: readonly OpARenvois[]): string[] =>
  ops.flatMap((o) => (o.op !== 'rollTable' ? [] : o.table ? [o.table.id] : renvoisDesOps((o.entries ?? []).flatMap((r) => r.ops))));
/** Le tirage de la table `depart` ne finit-il jamais ? Une table finit quand l'une de ses rangées ne renvoie (`rollTable`)
 *  qu'à des tables qui finissent, une rangée sans renvoi comprise ; une relance sur la table même finit donc dès qu'une
 *  autre rangée s'arrête. Le tirage ne finit pas quand une table qu'il atteint ne finit pas ; une table absente, que la
 *  référence refuse, n'en décide pas. #6551 */
function neFinitPas(depart: string, cat: Catalogue): boolean {
  const atteintes = new Map<string, string[][]>();
  const pile = [depart];
  while (pile.length) {
    const id = pile.pop()!;
    if (atteintes.has(id)) continue;
    const table = entreeDe('effectTables', id, cat);
    const rangees = table ? table.entries.map((r) => renvoisDesOps(r.ops as readonly OpARenvois[])) : [[]];
    atteintes.set(id, rangees);
    pile.push(...rangees.flat());
  }
  const finissent = new Set<string>();
  for (let change = true; change;) {
    change = false;
    for (const [id, rangees] of atteintes) {
      if (!finissent.has(id) && rangees.some((renvois) => renvois.every((cible) => finissent.has(cible)))) {
        finissent.add(id);
        change = true;
      }
    }
  }
  return [...atteintes.keys()].some((id) => !finissent.has(id));
}

/** Ce que le DR du Test ajoute au dé d'un tirage : l'ampleur d'un DR négatif, ou le DR signé. RM 48 l.433 */
export const drAjouteSchema = enumNomme({ negatif: 'l’ampleur d’un DR négatif', signe: 'le DR, en plus ou en moins' });

export const tableDeTirageReferencee = nommerChamps(affinerAvecCatalogues(z.strictObject({
  ...nomDOpRollTable,
  mod: z.number().optional(),
  drAjoute: drAjouteSchema.optional(),
  extraRollsPerStep: z.number().optional(),
  table: ref('table'),
  memoriser: enumNomme({ destinee: 'Destinée', marque: 'Marque arcanique' }).optional(),
  /** Le dé tombé se divise, arrondi au supérieur, avant le modificateur. ADE II 21 l.291 */
  diviseur: z.number().int().min(2).optional(),
  sansMunitions: z.literal(true).optional(),
  /** Les objets que donne le tirage arrivent non identifiés. ADE II 21 l.41, l.154 */
  nonIdentifie: z.literal(true).optional(),
  /** La rangée jouée sans dé, que choisit celui qui tire. VDM 19 l.28, l.30 */
  rangee: z.string().min(1).optional(),
  /** Les modificateurs de Test de la rangée `rangee` au signe contraire, à la place de ceux qu'elle a posés. VDM 19 l.22 */
  inverse: z.literal(true).optional(),
  /** VDM 75 l.190 */
  differentes: z.number().int().min(2).optional(),
  /** Un tirage tombé sur l'une des `rangees` se rejoue une fois, son modificateur augmenté de `mod`, ADE II 21 l.112 ; ou
   *  `auChoix` : qui le subit peut rejouer tout tirage une fois, le second tient, DSLF 022 l.5 */
  relance: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ rangees: z.array(z.string()).min(1), mod: z.number() }), { rangees: { label: 'rangées relancées', texte: { regime: 'technique' } }, mod: { label: 'modificateur ajouté' } }), { label: 'sur des rangées' }),
    nommerNoeud(nommerChamps(z.strictObject({ auChoix: z.literal(true) }), { auChoix: { label: 'au choix' } }), { label: 'au choix' }),
  ]).optional(),
}), (lire) => {
  const catalogue = lire.catalogueLu('table');
  return (o, ctx) => {
    const table = entreeDe('effectTables', o.table.id, catalogue());
    if (!table) return;
    if (table.kind !== 'tiree' && o.rangee === undefined) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » ne tire que d’une table au dé : une table lue par une valeur veut sa rangée (`rangee`).',
    });
    // #5650
    if (table.nature !== 'deterioration' && table.entries.some((r) => (r.consequence !== undefined && !(o.memoriser === 'marque' && r.consequence.kind === 'test')) || r.ops.some(estOpDuMonde))) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » ne joue que les opérations de ses rangées : cette table porte une op du monde ou une conséquence autre que le Test d’une Marque.',
    });
    if (neFinitPas(o.table.id, catalogue())) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » renvoie à une table dont aucune rangée n’arrête les renvois : le tirage ne finirait pas.',
    });
    if (o.memoriser === 'destinee' && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La mémorisation exige une table avec un enjeu et des rangées identifiées.',
    });
    if (o.memoriser === 'marque' && table.entries.some((r) => r.id === undefined || !r.label)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'Une Marque se retient d’une table aux rangées identifiées et nommées.',
    });
    if (o.rangee !== undefined && o.rangee !== ARG_TEMPLATE) refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
    if (o.inverse && o.rangee === undefined) ctx.addIssue({ code: 'custom', path: ['inverse'], message: '« inverse » se joue sur la rangée choisie (`rangee`).' });
    if (o.relance && 'rangees' in o.relance && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La relance exige une table avec un enjeu et des rangées identifiées.',
    });
    for (const [i, id] of (o.relance && 'rangees' in o.relance ? o.relance.rangees : []).entries()) if (!table.entries.some((r) => r.id === id)) ctx.addIssue({
      code: 'custom', path: ['relance', 'rangees', i], message: `La table « ${o.table.id} » n’a pas de rangée « ${id} ».`,
    });
  };
}), {
  op: { label: 'opération' },
  mod: { label: 'modificateur' },
  drAjoute: { label: 'DR ajouté au dé' },
  extraRollsPerStep: { label: 'jets supplémentaires par cran' },
  table: { label: 'table', texte: { regime: 'technique' } },
  memoriser: { label: 'Mémoriser le résultat' },
  diviseur: { label: 'diviseur du dé' },
  sansMunitions: { label: 'Sans les munitions' },
  nonIdentifie: { label: 'objets non identifiés' },
  differentes: { label: 'rangées différentes', hint: 'Le nombre de tirages, chacun sur une autre rangée' }, rangee: { label: 'rangée choisie', texte: { regime: 'technique' } },
  inverse: { label: 'au signe contraire' },
  relance: { label: 'relance' },
});

/** Refuse les rangées en ligne qui ne couvrent pas d'un seul tenant leur dé, décalé de `mod` ; les DR négatifs ajoutés
 *  (`drAjoute`) et le Péché portent la dernière au-delà de ses faces. */
export const exigerLaCouvertureDuDe = ({ die, mod: modifie = 0, drAjoute, entries }: { die: DiceSpec; mod?: z.output<typeof nombreOuPecheSchema>; drAjoute?: z.infer<typeof drAjouteSchema>; entries: { min: number; max: number }[] }, ctx: z.RefinementCtx): void => {
  const de = deDuParse({ die });
  if (!de) return;
  const mod = typeof modifie === 'number' ? modifie : 0;
  const faces = facesDuDe(de) + mod;
  const ecarts = ecartsDeCouverture(entries, totalDuDe(de, de.n) + mod, drAjoute === 'negatif' || typeof modifie !== 'number' ? Math.max(faces, ...entries.map((r) => r.max)) : faces, (r) => `la rangée ${r.min}–${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le ${formatDice(die)} d'un seul tenant : ${ecarts.join(' ; ')}.` });
};

/** L'op `effetsDeclenches`, ses effets déclenchés `declenche`. */
export const effetsDeclenchesDe = <D,>(declenche: z.ZodType<D>) => marquerProduit(nommerChamps(z.strictObject({ op: z.literal('effetsDeclenches'), effects: z.array(declenche).min(1), effet: effetDurableSchema.optional(), commeLEffet: effetDurableSchema.optional(), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), degatsParRound: z.number().int().min(1).optional(), ...champDEcheanceEnPenitences, ...champsDuModExecute })
  .refine((o) => [o.durationRounds, o.durationHours, o.jusquALaFinDuTourDuPorteur, o.sansEcheance, o.penitences, o.pourLaProchaineAventure].filter((e) => e !== undefined).length <= 1, { path: ['sansEcheance'], message: 'Des effets déclenchés portent une seule échéance.' }), { op: { label: "opération" }, effects: { label: "effets déclenchés" }, effet: { label: "effet durable" }, commeLEffet: { label: "au Sort et à l’échéance de" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, sansEcheance: { label: "jusqu’à ce qu’on les lève" }, degatsParRound: { label: "Dégâts de plus à chaque Round écoulé" }, ...metaDEcheanceEnPenitences, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }), 'declarationsDOpsRecursives', 'effetsDeclenches');

export declare const PASSIFS_D_OP: unique symbol;
export declare const FLOW_D_OP: unique symbol;
export declare const FLOW_DE_SCENE_D_OP: unique symbol;
declare const LIEN_DES_HEROS_VISES: unique symbol;
export type LienDesHerosVises = typeof LIEN_DES_HEROS_VISES;
declare const LIEN_DU_NAVIRE: unique symbol;
export type LienDuNavire = typeof LIEN_DU_NAVIRE;
export declare const DECLENCHE_D_OP: unique symbol;
export declare const DECLENCHE_D_UN_EFFET_ACTIF: unique symbol;

/** Les régimes d'une op différée : sa durée y est celle de la source (`refusSansDuree`). MSRC 10 l.113 */
export const REGIMES_D_UNE_DIFFEREE = { ...REGIMES_DES_HEROS_VISES, [DUREE_DE_LA_SOURCE]: 'admis' } as const satisfies Regimes;
export const REGIMES_D_UNE_DIFFEREE_DU_NAVIRE = { ...REGIMES_D_UNE_DIFFEREE, opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis' } as const satisfies Regimes;
