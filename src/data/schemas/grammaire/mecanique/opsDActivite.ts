/** Les déclarations des ops d'une Activité, sur la route ou à l'intermède, que compose `declarationsDOps.ts`. DSLF 119 l.9-19 ; CRB 046 l.13 */
import { z } from 'zod';
import { nommerChamps } from '../meta';
import { refs } from '../ref';
import { perSLSchema } from '../valeurs/plages';

/** L'op `vivresGates` : sans borne, toutes les rations des voyageurs, et leur trajet se gâte ; bornée, elle ne perd que ces
 *  rations, sans gâter le trajet : `count` et une part par DR (`parDR`), les crues (`estRationCrue`) d'abord, ou toutes les crues
 *  (`toutLeCru`). Lustria 83 l.119 ; DSLF 119 l.9-19 */
export const opVivresGatesSchema = nommerChamps(z.strictObject({
  op: z.literal('vivresGates'), count: z.number().int().min(1).optional(), parDR: perSLSchema.optional(), toutLeCru: z.literal(true).optional(),
}).refine((o) => !o.toutLeCru || (o.count === undefined && o.parDR === undefined), { path: ['toutLeCru'], message: 'vivresGates : tout le cru, ou un nombre de rations.' }), {
  op: { label: "opération" }, count: { label: "rations perdues", hint: "Absentes, comme la part par DR et le cru : toutes, et la Faim se teste à chaque Étape" },
  parDR: { label: "rations perdues par DR" }, toutLeCru: { label: "tout le cru, et lui seul" },
});

/** L'op `modificateurDActivite` : sans `activites`, toute Activité ; `pctDuTuteur` sans `skills` ni `talents`, tout tuteur ; `pctDuCout`, la
 *  dépense de la Réputation (`coutDeReputation`). CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ;
 *  MyEdO/game#7489 */
export const opModificateurDActiviteSchema = nommerChamps(z.strictObject({
  op: z.literal('modificateurDActivite'),
  activites: refs('activity', { min: 1 }).optional(),
  mod: z.number().int().optional(),
  dr: z.number().int().optional(),
  pctDuTuteur: z.number().int().optional(),
  pctDuCout: z.number().int().optional(),
  skills: refs('skill', { min: 1 }).optional(),
  talents: refs('talent', { min: 1 }).optional(),
  classes: refs('classe', { min: 1 }).optional(),
  /** CRB 046 l.21 : l'Activité ne demande pas l'expert qu'elle exige (`ActivityDef.expert`). */
  sansExpert: z.literal(true).optional(),
  /** L'Activité se prend sans sa Classe : ni refus (`classGate`), ni Difficulté qu'elle durcit. DSLF 060 l.37 */
  sansMalusDeClasse: z.literal(true).optional(),
  /** Un maître accueille l'artisan à son atelier (`atelierAccessible`). DPG 33 l.7 */
  atelierOffert: z.literal(true).optional(),
  /** Consommé par la première Activité prise qu'il touche. DSLF 060 l.37, l.39 */
  once: z.literal(true).optional(),
  groupe: z.literal(true).optional(),
}).refine((v) => v.mod !== undefined || v.dr !== undefined || v.pctDuTuteur !== undefined || v.pctDuCout !== undefined || v.sansExpert !== undefined || v.sansMalusDeClasse !== undefined || v.atelierOffert !== undefined, { message: 'modificateurDActivite VIDE : nommer « mod » (au Test), « dr » (DR du Test), « pctDuTuteur » (prix du tuteur), « pctDuCout » (dépense de la Réputation), « sansExpert » (expert non exigé), « sansMalusDeClasse » (Classe non exigée) ou « atelierOffert » (atelier d’un maître).' }),
{ op: { label: "opération" }, activites: { label: "Activités visées", hint: "Absentes : toute Activité", texte: { regime: "technique" } }, mod: { label: "modificateur des Tests" }, dr: { label: "DR ajoutés aux Tests" }, pctDuTuteur: { label: "variation du prix du tuteur (%)" }, pctDuCout: { label: "variation de la dépense de Réputation (%)" }, sansExpert: { label: "sans l’expert exigé" }, sansMalusDeClasse: { label: "sans la Classe exigée" }, atelierOffert: { label: "à l’atelier d’un maître" }, once: { label: "une seule fois" }, skills: { label: "Compétences du tuteur", texte: { regime: "technique" } }, talents: { label: "Talents du tuteur", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } });
