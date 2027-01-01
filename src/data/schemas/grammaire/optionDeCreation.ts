/**
 * L'OPTION DE CRÉATION (MyEdO/game#7492) : la rangée que choisit qui la prend, son jet d'accès, les Augmentations de ses
 * rangées vécues (`options-de-creation.json`). DPG 19 l.95-105 ; HEPG 19 l.13-38 ; HEPG 20 l.5-30
 */
import { z } from 'zod';
import { listeSansCle } from './liste-sans-cle';
import { conditionSchema } from './mecanique/conditions';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { metaDesChamps, nommerChamps } from './meta';
import { ref } from './ref';
import { diceSpecSchema } from './valeurs/des';
import { chanceSurCentSchema, plageOuverteSchema } from './valeurs/plages';
import { opsExecutees } from './mecanique/opsExecutees';
import { executeesDe } from './mecanique/opsPorteuses';

/** Les ops que la rangée choisie octroie : `appliquerLesOpsDeNaissance`, puis `appliquerLesOptions` au héros assemblé. */
const opsDeNaissance = () => executeesDe(mecaniqueDe({ 'grantTalent.talent': 'specOuChoixFacultatifs' }).gameOp);

/** L'âge qu'exige une rangée. HEPG 20 l.19-26 ; DPG 19 l.99, l.105 */
const ageSchema = nommerChamps(z.strictObject({ ...plageOuverteSchema.shape, de: diceSpecSchema.optional() }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  de: { label: 'Âge au dé', hint: 'Absent : l’âge part de sa borne basse' },
});

/** HEPG 20 l.22, l.26 */
const reservesSchema = nommerChamps(z.strictObject({
  supplementairesAuPlus: z.number().int().min(0).optional(),
  sansSupplementaire: opsExecutees().optional(),
  plafond: z.number().int().min(0).optional(),
}), {
  supplementairesAuPlus: { label: 'Points supplémentaires au plus', hint: 'Points de l’espèce à répartir entre Destin et Résilience' },
  sansSupplementaire: { label: 'Sans Points supplémentaires', hint: 'Joué quand l’espèce n’en donne aucun' },
  plafond: { label: 'Plafond des réserves', hint: 'Destin, Chance, Résilience et Détermination à la création' },
});

/** Une branche des ops de la naissance : la première dont `when` est tenue joue, seule. DPG 19 l.99 */
const brancheSchema = nommerChamps(z.strictObject({ when: conditionSchema.optional(), ops: opsExecutees() }).superRefine((b, ctx) => {
  b.ops.forEach((op, i) => { if (op.op === 'rollMutation' && !op.table) ctx.addIssue({ code: 'custom', path: ['ops', i, 'table'], message: 'À la création, un tirage de mutation nomme sa table.' }); });
}), {
  when: { label: 'Condition' },
  ops: { label: 'Effets' },
});

/** Une rangée qu'une option offre au choix. */
export const rangeeDOptionSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  age: ageSchema.optional(),
  ops: opsDeNaissance().optional(),
  aLaCreation: listeSansCle(z.array(brancheSchema).min(1)).optional(),
  reserves: reservesSchema.optional(),
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  age: { label: 'Âge' },
  ops: { label: 'Ce que la rangée octroie', hint: 'De la seule rangée choisie, à la création comme en jeu' },
  aLaCreation: { label: 'À la création', hint: 'La première branche tenue joue ; jamais en jeu' },
  reserves: { label: 'Réserves de départ' },
});

/** HEPG 20 l.9 */
export const augmentationsDOptionSchema = nommerChamps(z.strictObject({
  choisie: z.number().int().min(1), tiree: z.number().int().min(1), parCompetence: z.number().int().min(1),
}), {
  choisie: { label: 'Carrière choisie' }, tiree: { label: 'Carrière tirée' }, parCompetence: { label: 'Au plus par Compétence' },
});

/** HEPG 19 l.13 */
export const accesDOptionSchema = nommerChamps(z.strictObject({
  chances: listeSansCle(z.array(nommerChamps(z.strictObject({ when: conditionSchema.optional(), pct: chanceSurCentSchema }), {
    when: { label: 'Condition' }, pct: { label: 'Chances (%)' },
  })).min(1)),
  libreSous: ref('regleOptionnelle').optional(),
}), {
  chances: { label: 'Chances', hint: 'La première dont la condition est tenue vaut' },
  libreSous: { label: 'Libre sous la règle', hint: 'Cette règle optionnelle active, l’option se choisit sans jet' },
});
