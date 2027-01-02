/**
 * MÉCANIQUE de la grammaire de document (#1466 L1a) — l'algèbre exécutable portée en donnée :
 * `GameOp`, `Condition`, `FlowTest`, `EffectOp`, `Flow`, `TriggeredEffect`, et les entrées de
 * table qui embarquent des ops (voyage, critiques de coque). Le registre `OP_DEFS` type le payload
 * op par op et porte la sortie TypeScript.
 */
import { nommerChamps, metaDesChamps } from '../meta';
import { z } from 'zod';
import { cibleEtendueSchema } from '../valeurs/plages';
import {
  testDeSceneSansVoiesSchema,
  nommerCeQueTesteLeJet,
  decisionDuTestSchema,
  stakeRefSchema,
  champsDuDRAjoute,
  metaDuDRAjoute,
  champsDeSituation,
  metaDeSituation,
} from './tests';
import { jetSchema } from './valeursDOp';
import { REGIMES_DU_CONTRECOUP } from './familles';
import type { GameOpAuteur } from './typesDesOps';
import { DE_SCENE, FERMEE, gameOpSchema, mecaniqueDe, passifsDe } from './declarationsRecursives';
import { opsExecutees } from './opsExecutees';
import { executeesDe } from './opsPorteuses';

/** Ce que retient le bord d'une zone de scène : qui veut entrer, et sous `deuxSens` qui veut sortir. LDB 48 l.385-391 */
export const barriereDeSceneSchema = nommerChamps(z.strictObject({
  deuxSens: z.literal(true).optional(),
  test: z.lazy(() => testDeSceneSansVoiesSchema).optional(),
  reussite: z.lazy(() => opsExecutees()).optional(),
  echec: z.lazy(() => opsExecutees()).optional(),
}).refine((b) => (b.reussite === undefined && b.echec === undefined) || b.test !== undefined, { path: ['test'], message: '« reussite » et « echec » sont les branches du Test de la barrière : écrire « test ».' }), {
  deuxSens: { label: "retient aussi qui veut sortir" }, test: { label: "Test pour la franchir", hint: "Vide : infranchissable" }, reussite: { label: "si le Test réussit" }, echec: { label: "si le Test échoue", hint: "Il n’est pas passé" },
});

/** LDB 12 l.172-174. L’effet compose le jet et `decisionDuTestSchema`. Le drapeau ouvre la suite à la réussite ; `reussite` :
 *  le porteur du Flow est seul à le jeter, et ses ops se jouent sur lui à la réussite. HEPG 47 l.59 */
export const extendedTestSchema = nommerChamps(z.strictObject({
  type: z.literal('extendedTest'),
  ...jetSchema.shape,
  ...decisionDuTestSchema.shape,
  label: z.string(),
  ...cibleEtendueSchema.shape,
  flag: z.string().optional(),
  /** ENJEU du Test (#1117) — l'enjeu d'un document (`stakeRefSchema`), résolu par `resolveStake` et
   *  affiché par la modale du Round. Authorable par site ; à défaut, l'applier pose celui du Test étendu. */
  stake: stakeRefSchema.optional(),
  ...champsDeSituation,
  ...champsDuDRAjoute,
  reussite: executeesDe(z.lazy((): z.ZodType<GameOpAuteur> => gameOpSchema)).optional(),
}).refine((e) => !e.flag || !e.reussite, { path: ['reussite'], message: 'le drapeau est au groupe, `reussite` au porteur : l’un ou l’autre' }).superRefine(nommerCeQueTesteLeJet), { reussite: { label: 'à la réussite' }, ...metaDeSituation, ...metaDuDRAjoute, type: { label: "type"  }, ...metaDesChamps(jetSchema, { exigees: true }), ...metaDesChamps(decisionDuTestSchema, { exigees: true }), label: { label: "libellé" , texte: { regime: "designation"} }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), flag: { label: "drapeau" , texte: { regime: "technique"} }, stake: { label: "enjeu" } });
export const OP_DEFS: Readonly<Record<string, z.ZodType<unknown>>> = FERMEE.opDefs;

/** Le passif d'un symptôme ou d'une Qualité : il admet la suspension de Talents sans durée (régime `suspensionsPassives`).
 *  CRB 039 l.187 ; ZI 49 l.45 */
export const passifQuiSuspend = () => passifsDe(mecaniqueDe({ suspensionsPassives: 'admis' }).gameOp);
/** Liste d'ops EXÉCUTÉE au dialecte du Péché (régime `formule: 'peche'`), portée par une rangée de `miscast.json`. LDB 40 l.46 */
export const opsAuPecheSchema = executeesDe(mecaniqueDe({ formule: 'peche', ...REGIMES_DU_CONTRECOUP }).gameOp);
/** Une op de rangée de contrecoup, le Péché lié (`lierLesOps`, `engine/miscast.ts`). */
export const opDeContrecoupSchema = mecaniqueDe(REGIMES_DU_CONTRECOUP).gameOp;
/** La feuille `ops` de scène : les GameOp ciblées, ops du monde, de navire et attaques subies comprises. #5650 #5663 */
export const effectOpDeSceneSchema = DE_SCENE.effectOp;
