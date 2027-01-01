import { z } from 'zod';
import { refuserLeVivreDuNavire, controleDuVivreDeCale } from '../grammaire/mecanique/valeursDOp';
import { nommerChamps } from '../grammaire/meta';
import { ref, idDe } from '../grammaire/ref';
import { enumNomme } from '../grammaire/valeurs/enums';

/** `CrewHire` (`engine/crewMorale.ts`) — un rôle d'équipage salarié et son effectif. */
export const crewHireSchema = nommerChamps(z.strictObject({ role: idDe('crewRole', undefined, { nue: true }), count: z.number() }), { role: { label: "rôle" , texte: { regime: "technique"} }, count: { label: "nombre" } });

/** Dote le groupe d'un NAVIRE DE CAMPAGNE (`state.vessel`, `MDG 59-81`) — à poser quand le groupe
 *  reçoit/achète un bateau (don d'un patron, chantier). `navire` désigne une entrée de `vehicles.json`
 *  (facette `ship`) ; Moral et Blessures de coque INITIAUX authorés (coque neuve = pas de `blessures`).
 *  Le navire survit aux jours et aux combats (le voyage maritime et le Port en repartent). */
export const setVesselSchema = nommerChamps(z.strictObject({
  type: z.literal('setVessel'),
  navire: ref(idDe('navire', undefined, { nue: true })),
  label: z.string().optional(),
  morale: z.number().optional(),
  hullCurrent: z.number().optional(),
  hullMax: z.number().optional(),
  saboteurDR: z.number().optional(),
  waterLitres: z.number().optional(),
  vivre: ref('trapping').optional(),
  provisions: z.number().int().min(0).optional(),
  crew: z.array(crewHireSchema).optional(),
}).superRefine(refuserLeVivreDuNavire).check(controleDuVivreDeCale), { type: { label: "type"  }, navire: { label: "navire" }, label: { label: "libellé" , texte: { regime: "designation"} }, morale: { label: "moral" }, hullCurrent: { label: "coque actuelle" }, hullMax: { label: "coque maximale" }, saboteurDR: { label: "DR de sabotage" }, waterLitres: { label: "eau en litres" }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, provisions: { label: "rations (jours-homme)" }, crew: { label: "équipage" } });

/** AJUSTE le navire de campagne EXISTANT (#233) — patch des SEULS champs fournis, contrairement à
 *  `setVessel` (remplacement total : effacerait Humeur de Manann/dégâts/Moral accumulés). À poser
 *  sur un événement narratif qui touche PARTIELLEMENT le navire (ex. démasquage d'un saboteur qui
 *  remet `saboteurDR` à 0 sans réinitialiser le reste). Sans navire de campagne → no-op journalisé. */
export const adjustVesselSchema = nommerChamps(z.strictObject({
  type: z.literal('adjustVessel'),
  label: z.string().optional(),
  morale: z.number().optional(),
  hullCurrent: z.number().optional(),
  hullMax: z.number().optional(),
  saboteurDR: z.number().optional(),
  waterLitres: z.number().optional(),
  vivre: ref('trapping').optional(),
  provisions: z.number().int().min(0).optional(),
  crew: z.array(crewHireSchema).optional(),
}).refine(({ type: _type, label, crew, ...valeurs }) => !!label?.trim() || !!crew?.length || Object.values(valeurs).some((v) => v !== undefined),
  { message: 'Un ajustement du navire porte au moins un champ à ajuster.' }).superRefine(refuserLeVivreDuNavire).check(controleDuVivreDeCale), { type: { label: "type"  }, label: { label: "libellé" , texte: { regime: "designation"} }, morale: { label: "moral" }, hullCurrent: { label: "coque actuelle" }, hullMax: { label: "coque maximale" }, saboteurDR: { label: "DR de sabotage" }, waterLitres: { label: "eau en litres" }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, provisions: { label: "rations (jours-homme)" }, crew: { label: "équipage" } });

/** Le groupe n'a plus de navire de campagne : `perdu` (brûlé, vendu) avec sa cale, ou laissé à quai, au registre des
 *  possessions, d'où il se réarme (`armerLeNavire`). Dans les deux cas l'équipage engagé est débarqué. MSR 83 l.23-47 */
export const leaveVesselSchema = nommerChamps(z.strictObject({ type: z.literal('leaveVessel'), devenir: enumNomme({ perdu: 'Perdu', 'a-quai': 'À quai' }) }), { type: { label: "type"  }, devenir: { label: "devenir du navire", hint: "perdu : il ne revient pas, sa cale non plus ; à quai : il attend au lieu où l’on est" } });
