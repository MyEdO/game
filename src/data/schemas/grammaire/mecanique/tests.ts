import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import {
  nommerChamps,
  nommerNoeud,
  metaDesChamps,
  variante,
} from '../meta';
import type { MetaDesChamps } from '../meta';
import { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import { proseNommee } from '../prose';
import { ptSchema } from '../../defs-scenes/communs';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { listeCle } from '../collection-cle';
import { categorieAPool, categorieDeLEntreeDeLEnjeu, DOCUMENTS_DES_POOLS, estDansLePool, trousDeLEnjeu } from '../../catalogue/enjeux';
import type { Flow, FlowTestNode } from '../../../../engine/flowCore';
import { charKeySchema } from '../valeurs/profil';
import { cibleEtendueSchema, ouReserve } from '../valeurs/plages';
import { contexteDeTestSchema, enumNomme } from '../valeurs/enums';
import { diceSpecSchema } from '../valeurs/des';
import { difficultySchema } from '../valeurs/difficulte';
import { stakeFormSchema } from '../valeurs/enjeu';
import { formuleAuDRSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { maisonSchema } from '../valeurs/source';
import { moneySchema } from '../valeurs/monnaie';
import { statutSchema } from '../valeurs/recolte';
import { refuserLaFourchette, traitInstanceSchema } from '../reference';
import { idDe, ref, refOuSpec, refs, specFermeeDe } from '../ref';
import { affinerAvecCatalogues } from '../raffinement';
import { CHAMPS_D_ECHEANCE, META_D_ECHEANCE } from '../modsDuPorteur';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR } from '../sousListes';
import {
  jetSchema,
  champsDeLAttenuation,
  champContre,
  metaDeLAttenuation,
  metaDuContre,
  refuserLesLecturesDuDR,
  porteeDeLAttenuationSchema,
  sujetDuJetSchema,
  senseSchema,
} from './valeursDOp';
import { conditionSurLaVue, conditionSchema, conditionDe } from './conditions';
import type { Condition, ConditionDans } from './conditions';

/** L'arme d'un Test, par son objet, par une Qualité qu'elle porte, ou par les deux. LDB 10 l.477 ; DPG 21 l.63 ; LRCC 21 l.39 */
export const armeDuTestSchema = nommerChamps(z.strictObject({ objet: ref('trapping').optional(), qualite: ref('quality').optional() })
  .refine((a) => a.objet !== undefined || a.qualite !== undefined, 'Nommer l’objet ou la qualité de l’arme.'), {
  objet: { label: 'Objet' }, qualite: { label: 'Qualité' },
});

/** Les champs d'une Source de revenu neuve : son id, son nom, ses Tests de gain, sans Difficulté (celle des Revenus vaut),
 *  et son Statut ; repris par les Sources des niveaux (`grammaire/etablissement.ts`). ADE3 06 l.40 */
export const champsDeSourceNeuve = {
  id: z.string().min(1),
  label: z.string().min(1),
  tests: z.lazy(() => z.array(testFixeSchema).min(1).refine((tests) => tests.every((test) => test.difficulty === undefined), { message: 'une Source ne porte pas de Difficulté : celle des Revenus vaut' })),
  statut: statutSchema,
};
/** Une Source de revenu neuve (`champsDeSourceNeuve`). ADE3 14 l.37 */
export const sourceNeuveSchema = nommerChamps(z.strictObject(champsDeSourceNeuve), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'nom', texte: { regime: 'designation' } }, tests: { label: 'Tests de gain' }, statut: { label: 'Statut' } });

/** Le Test que demande un passif : amortir un coup d'arme. VDM 69 l.50 */
const testDUnPassifSchema = nommerChamps(jetSchema.required({ difficulty: true }).superRefine((v, ctx) => {
  nommerCeQueTesteLeJet(v, ctx);
}), metaDesChamps(jetSchema, { exigees: true }));
/** Le renvoi d'un coup réduit à rien : un tir part vers un corps à ce rayon au plus. VDM 69 l.50 */
const renvoiDuCoupSchema = nommerChamps(z.strictObject({ radiusM: z.number().positive() }), { radiusM: { label: 'renvoi d’un tir, jusqu’à (m)' } });
export const attenuationSubieSchema = z.discriminatedUnion('mode', [
  variante('Annuler', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('nullify'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  variante('Dégâts en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('degats'), amount: formuleAuDRSchema, coupNulSansBlessure: z.literal(true).optional(), surLeBonusDEndurance: z.literal(true).optional(), ...champContre,
    test: testDUnPassifSchema.optional(), renvoi: renvoiDuCoupSchema.optional(),
  }).superRefine((o, ctx) => {
    if (o.amount === 0) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'un montant nul ne change rien' });
    refuserLesLecturesDuDR(ctx, 'amount', o.amount, !!o.test);
    if (o.test && o.contre?.provenance !== 'coup') ctx.addIssue({ code: 'custom', path: ['contre'], message: 'un Test n’amortit que ce que porte une arme : « provenance: coup »' });
    if (o.surLeBonusDEndurance && (o.test || o.coupNulSansBlessure)) ctx.addIssue({ code: 'custom', path: ['surLeBonusDEndurance'], message: 'le Bonus d’Endurance ne se joue pas : ni Test, ni coup nul' });
    if (o.renvoi && !o.test) ctx.addIssue({ code: 'custom', path: ['renvoi'], message: 'seul un coup amorti par un Test se renvoie' });
  }), {
    ...metaDeLAttenuation, amount: { label: 'Dégâts en moins', hint: 'Négatif : en plus' }, coupNulSansBlessure: { label: 'un coup à 0 Dégât ne blesse pas' }, surLeBonusDEndurance: { label: 'par le Bonus d’Endurance', hint: 'Toute perte que le Bonus d’Endurance réduit, et elle seule' }, ...metaDuContre,
    test: { label: 'au prix d’un Test', hint: 'Absent : d’office' }, renvoi: { label: 'un coup à 0 Dégât est renvoyé' },
  })),
  /** VDM 27 l.242 */
  variante('Le DR seul', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('drSeul'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  /** EDO 44 l.21 */
  variante('Sans le DR', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('sansDR'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  /** VDM 31 l.26 */
  variante('Sans la Blessure minimale', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('sansPlancher'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  /** LDB 48 l.260 ; CRB 071 l.153 */
  variante('Sauvegarde', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('sauvegarde'), trait: traitInstanceSchema, contre: porteeDeLAttenuationSchema,
  }).superRefine((o, ctx) => {
    refuserLaFourchette(o.trait, ctx, ['trait']);
    if (o.trait.value === undefined) ctx.addIssue({ code: 'custom', path: ['trait', 'value'], message: `Sauvegarde : le Trait « ${o.trait.id} » porte son Indice (LDB 85 l.278).` });
  }), { ...metaDeLAttenuation, trait: { label: 'Trait' }, contre: { label: 'contre ce qui blesse' } })),
  variante('Blessures en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('blessures'), dice: diceSpecSchema,
  }), { ...metaDeLAttenuation, dice: { label: 'Blessures en moins' } })),
  /** DPG 34 l.173 */
  variante('Blessures plafonnées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('plafond'), blessures: z.int().min(1),
  }), { ...metaDeLAttenuation, blessures: { label: 'Blessures au plus, à chaque fois' } })),
  variante('Blessures divisées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('diviser'), par: z.int().min(2), groupe: ref(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true }), ARG_TEMPLATE)),
  }), { ...metaDeLAttenuation, par: { label: 'Blessures divisées par' }, groupe: { label: 'infligées par' } })),
]);
/** Le Test qui perce ce qui cache un corps (ops `inapercu`, `percer`) ; `contre` : le DR d'Incantation à battre, ou le même
 *  Test joué par l'auteur ; `talent` : seul son possesseur le joue. CRB 071 l.565-571 ; LDB 48 l.623-635 ; VDM 27 l.185 */
export const testDeReperageSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  difficulty: difficultySchema,
  contre: enumNomme({ incantation: 'le Test d’Incantation', lanceur: 'le même Test du lanceur' }).optional(),
  talent: ref('talent').optional(),
}).superRefine((v, ctx) => {
  nommerCeQueTesteLeJet(v, ctx);
  designeUneVoie(v, ctx);
}), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' }, contre: { label: 'opposé à' }, talent: { label: 'réservé au Talent' } });

/** Passif : le porteur inverse les Tests que visent ses champs, sans rien consommer ; ou l'incantation d'un ennemi.
 *  LDB 12 l.42 ; CRB 024 l.50-54 ; DPG 34 l.237, l.249, l.337, l.349 */
export const inversionPassiveSchema = nommerChamps(z.strictObject({
  op: z.literal('grantReverseToken'), ...sujetDuJetSchema.shape,
  contexte: contexteDeTestSchema.optional(),
  menace: z.lazy(() => menaceSchema).optional(),
  groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  incantationAdverse: enumNomme({ contreLePorteur: 'lancée contre le porteur', enVue: 'lancée en vue du porteur' }).optional(),
}).refine((o) => !o.incantationAdverse || Object.keys(o).length === 2, { message: '`incantationAdverse` désigne à lui seul le Test inversé', path: ['incantationAdverse'] }), {
  op: { label: 'opération' }, skill: { label: 'Compétence' }, characteristic: { label: 'Caractéristique du Test' }, contexte: { label: 'contexte du Test' },
  menace: { label: 'menace résistée', texte: { regime: 'technique' } }, groupes: { label: 'envers les groupes', texte: { regime: 'technique' } }, incantationAdverse: { label: 'incantation d’un ennemi' },
});

/** La portée commune des passifs `issueDuTest` et `deuxJets` : une Compétence, une Caractéristique, un contexte, une
 *  Condition jugée au Test. */
export const champsDePorteeDuTest = {
  skills: listeSansCle(z.array(ref('skill')).min(1)).optional(),
  characteristic: charKeySchema.optional(),
  contexte: contexteDeTestSchema.optional(),
  when: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
};

/** La capacité Chef de guerre d'un Talent, sous l'une de ses deux formes : un allié qu'il a commandé résiste à la
 *  Psychologie `resiste` par la valeur de Commandement du porteur, tant que le porteur vérifie `valideSi` (CRB 021 l.720) ;
 *  ou un allié de son camp qui le voit ajoute son Niveau au DR de son premier Test de la Caractéristique `niveauAuDR`
 *  réussi du Round, le plus haut porteur en vue seul (LDB 10 l.1081). */
export const chefDeGuerreSchema = z.discriminatedUnion('kind', [
  variante('Psychologie résistée', nommerChamps(z.strictObject({
    kind: z.literal('resiste'),
    resiste: ref('psychology'),
    valideSi: conditionSurLaVue('Chef de guerre'),
  }), {
    kind: { label: 'type' },
    resiste: { label: 'Psychologie résistée' },
    valideSi: { label: 'Porteur apte si', hint: 'Condition lue sur le porteur (cible de la Condition)' },
  })),
  variante('Niveau au DR', nommerChamps(z.strictObject({
    kind: z.literal('niveauAuDR'),
    niveauAuDR: charKeySchema,
  }), {
    kind: { label: 'type' },
    niveauAuDR: { label: 'Niveau au DR du Test de', hint: 'La Caractéristique du Test des alliés qui voient le porteur, une fois par Round' },
  })),
]);

/** La Peur qu'une règle fait subir : son Indice, plus `parDRApresLePremier` par DR au-delà du premier, absent pour une Peur
 *  sans Test étendu ; son échéance ; `maison` trace une valeur que le livre ne chiffre pas. LDB 09 l.204, l.287 ;
 *  CRB 037 l.33 */
export const peurInfligeeSchema = nommerChamps(z.strictObject({
  indice: z.number().int().min(1).optional(),
  parDRApresLePremier: z.number().int().min(0).optional(),
  jusquALaFinDuProchainTour: CHAMPS_D_ECHEANCE.jusquALaFinDuProchainTour,
  maison: maisonSchema.optional(),
}), {
  indice: { label: 'Indice de Peur' },
  parDRApresLePremier: { label: 'Indice en plus par DR après le premier' },
  jusquALaFinDuProchainTour: META_D_ECHEANCE.jusquALaFinDuProchainTour,
  maison: { label: 'Valeur maison', texte: { regime: 'technique' } },
});

/** L'ordre qu'une Compétence dicte à qui a peur de son porteur (`combatSubstitute`, rôle d'attaque), et ce que l'obéir fait.
 *  LDB 09 l.207, l.287 */
export const ordreAuxEffrayesSchema = nommerChamps(z.strictObject({
  skill: ref('skill'),
  aUnAnimal: z.literal(true).optional(),
  effet: enumNomme({ lacherLArme: 'Lâcher son arme', fuir: 'Fuir, Brisé' }),
}), {
  skill: { label: 'Compétence' },
  aUnAnimal: { label: 'À un seul animal', hint: 'La Compétence se joue à la Spécialisation qui couvre l’animal, contre sa Force Mentale' },
  effet: { label: 'Ce que fait qui obéit' },
});

/** Un groupe de Symptômes que la règle nomme pour ses remèdes, et chaque objet dont la spécialisation en désigne un : la Difficulté
 *  du Test qui l'emploie, et son prix s'il se vend. CRB 031 l.58-64 ; CRB 039 l.207-215 ; CRB 097 l.15-17 */
export const groupeDeSymptomesSchema = nommerChamps(z.strictObject({
  id: z.string(),
  symptomes: refs('symptome', { min: 1 }),
  objets: listeCle(ref('trapping', { difficulty: nommerNoeud(difficultySchema, { nom: 'difficulté' }), price: nommerNoeud(moneySchema.optional(), { nom: 'prix' }) }), 'id', { min: { taille: 1, message: 'un groupe de symptômes a au moins un objet à son Test' } }),
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  symptomes: { label: 'Symptômes soignés' },
  objets: { label: 'Objets', hint: 'Remèdes et ingrédients de ce groupe : la Difficulté du Test qui les emploie, leur prix' },
});

/** `CatalogStake` (`src/data/index.ts`) — RÉFÉRENCE d'enjeu vers un DATASET, à sa forme AUTHORÉE : la
 *  clé de la donnée seule. Un Flow authoré peut DIRE ce qu'il met en jeu sans qu'aucun texte n'entre au
 *  document (le résolveur reste la seule porte du texte). Les `values` des trous sont CALCULÉES par le
 *  flux (porte `stakeRef`), jamais saisies : elles restent au type runtime, hors du document, qui ne vise
 *  donc qu'une entrée existante et sans trou sous le catalogue jugé (`trousDeLEnjeu`). */
export const catalogStakeSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({
  key: nommerChamps(z.strictObject({
    dataset: z.enum(['nuit', 'voyage', 'meteo', 'flux', 'activite', 'combat']),
    kind: z.string(),
    entryId: z.string().optional(),
    entryCategory: z.string().optional(),
  }), { dataset: { label: "registre"  }, kind: { label: "type" , texte: { regime: "technique"} }, entryId: { label: "entrée" , texte: { regime: "technique"} }, entryCategory: { label: "catégorie d’entrée" , texte: { regime: "technique"} } }),
}), (lire) => {
  const cat = lire.catalogueLu('stakes.json', ...DOCUMENTS_DES_POOLS);
  return ({ key }, ctx) => {
    const trous = trousDeLEnjeu(key, cat());
    const cle = `${key.dataset}/${key.kind}${key.entryId ? `/${key.entryId}` : ''}`;
    if (key.entryCategory !== undefined && !categorieAPool(key.entryCategory))
      ctx.addIssue({ code: 'custom', path: ['key', 'entryCategory'], message: `la catégorie d’entrée « ${key.entryCategory} » de l’enjeu « ${cle} » n’a aucun pool` });
    if (key.entryId !== undefined && !estDansLePool(categorieDeLEntreeDeLEnjeu(key, cat()) ?? '', key.entryId, cat()))
      ctx.addIssue({ code: 'custom', path: ['key', 'entryId'], message: `« ${key.entryId} » n’est l’entrée d’aucun pool de l’enjeu « ${cle} »` });
    if (!trous) ctx.addIssue({ code: 'custom', path: ['key'], message: `aucune entrée d’enjeu « ${cle} »` });
    else if (trous.length) ctx.addIssue({ code: 'custom', path: ['key'], message: `l’entrée d’enjeu « ${cle} » a des trous que seul le moteur remplit (${trous.join(', ')}) : un document ne peut pas la viser` });
  };
}), { key: { label: "clé" } });

/** `AuthoredStake` (`src/data/index.ts`) — la phrase qu'un DOCUMENT de campagne écrit lui-même
 *  (arbitrage user 2026-08-12, #1262) : elle voyage avec le document et ne pointe aucun dataset. */
export const authoredStakeSchema = proseNommee(nommerChamps(z.strictObject({}), {}), 'stake.authored');

/** L'enjeu SAISI d'une entrée de jet : les deux formes de `StakeRef` (`src/data/index.ts`) qu'un document
 *  écrit. `DerivedStake` est calculé par le socle (`derivedStake`, #1262) et vit au seul type du runtime. */
export const stakeRefSchema = z.union([
  catalogStakeSchema,
  authoredStakeSchema,
]);

/** Le Test étendu : son jet, sa Difficulté, son libellé, le DR à atteindre et son enjeu. Forme partagée, sans refine. LDB 12 l.172-174 */
export const testEtenduSchema = nommerChamps(z.strictObject({
  ...jetSchema.shape,
  difficulty: difficultySchema,
  label: z.string(),
  ...cibleEtendueSchema.shape,
  stake: stakeRefSchema,
}), {
  ...metaDesChamps(jetSchema, { exigees: true }), characteristic: { label: 'Caractéristique', neuve: 'force' }, difficulty: { label: 'Difficulté', neuve: 'intermediaire' },
  label: { label: 'libellé', texte: { regime: 'designation' }, neuve: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }), drCible: { label: 'DR à atteindre', neuve: 10 }, stake: { label: 'enjeu', neuve: { key: { dataset: 'flux', kind: 'test-etendu' } } },
});

/** FACILITATION d'un jet par ce que porte le jeteur (Compétence, Talent) : `steps` crans plus facile,
 *  au signe d'`easeDifficulty` (`src/engine/tests.ts`). Forme partagée (`FlowTest.easierIf`, Spécial
 *  d'un jeu de taverne). */
export const facilitationSchema = nommerChamps(z
  .strictObject({
    hasSkill: refOuSpec('skill').optional(),
    hasTalent: idDe('talent').optional(),
    steps: z.number().optional(),
  }), { hasSkill: { label: "Compétence requise" }, hasTalent: { label: "Talent requis" , texte: { regime: "technique"} }, steps: { label: "Étape" } });

/** Ce qu'une sortie d'État demande, hors son Test. EDOC 043 l.45-47 */
export const exigenceDeSortieSchema = enumNomme({ sourceALArret: 'Celui qui le retient à l’arrêt', lameAPortee: 'Une lame à portée de main' });
export const META_DE_L_EXIGENCE = { label: 'demande', hint: 'Ce qu’il faut pour tenter le Test ; absent : rien' };

/** L'autre Test qui retire un État entier, au choix de qui le porte. EDOC 043 l.47 */
export const autreSortieSchema = nommerChamps(z.strictObject({
  ...jetSchema.shape, stake: z.string(), form: stakeFormSchema, exige: exigenceDeSortieSchema.optional(),
}), {
  ...metaDesChamps(jetSchema, { exigees: true }), stake: { label: 'enjeu', texte: { regime: 'designation' } }, form: { label: 'forme' }, exige: META_DE_L_EXIGENCE,
});

/** Tag `menace` d'un Test : une spécialisation de l'entrée `resistance` de `talents.json`
 *  (`MenaceId`, `engine/menace.ts`). */
export const menaceSchema = specFermeeDe('talent', 'resistance');

/** Les champs d'un Test VISÉ : ce qu'il teste, son contexte, sa menace. `sauf` : toute spécialisation sauf celle nommée.
 *  CRB 021 l.105, l.366, l.612 */
export const champsDuTestVise = {
  ...sujetDuJetSchema.shape,
  sauf: z.literal(true).optional(),
  contexte: contexteDeTestSchema.optional(),
  menace: menaceSchema.optional(),
};
export const META_DU_TEST_VISE = {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }),
  sauf: { label: 'Exclure la spécialisation' },
  contexte: { label: 'Contexte' },
  menace: { label: 'Menace' },
};
export type TestVise = z.output<z.ZodObject<typeof champsDuTestVise>>;
/** Un Test visé nomme sa Compétence, sa Caractéristique ou sa menace, celle de l'instance comprise (`menaceDeLInstance`),
 *  et `sauf` exclut une spécialisation nommée. */
export function controlerLeTestVise({ skill, characteristic, menace, sauf }: TestVise, ctx: z.RefinementCtx, designeAutrement?: boolean): void {
  if (skill === undefined && characteristic === undefined && menace === undefined && !designeAutrement)
    ctx.addIssue({ code: 'custom', path: [], message: 'Nommer le Test : sa Compétence, sa Caractéristique ou sa menace.' });
  if (sauf && skill?.spec === undefined)
    ctx.addIssue({ code: 'custom', path: ['sauf'], message: 'Choisir la spécialisation à exclure.' });
}

/** La décision authorée du Test de flux et du Test étendu, lue par `resoudreFlowTest`. */
export const decisionDuTestSchema = nommerChamps(z.strictObject({
  easierIf: facilitationSchema.optional(),
  /** MDG 79 l.77, l.93 */
  when: conditionSchema.optional(),
  /** La première ligne dont la Condition est vraie fixe la Difficulté (`difficulty`), ou la décale de `crans` depuis la
   *  déclarée, au signe d'`easeDifficulty` (négatif : plus dure). LDB 16 l.54 ; LDB 23 l.195 */
  difficultyBy: z.array(z.union([
    nommerChamps(z.strictObject({ when: conditionSchema, difficulty: difficultySchema }), { when: { label: "condition" }, difficulty: { label: "difficulté"  } }),
    nommerChamps(z.strictObject({ when: conditionSchema, crans: z.number().int().refine((n) => n !== 0, 'un décalage de zéro cran ne change rien.') }), { when: { label: "condition" }, crans: { label: "crans de Difficulté" } }),
  ])).optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
  exceptGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
}), { easierIf: { label: "facilité conditionnelle" }, when: { label: "condition d’accès" }, difficultyBy: { label: "difficultés conditionnelles" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, exceptGroups: { label: "groupes exclus" , texte: { regime: "technique"} } });

type ConditionAuteur = z.output<typeof conditionSchema>;
type AvecConditionDuMoteur<V> = V extends ConditionAuteur ? Condition
  : V extends (infer Ligne extends { when: ConditionAuteur })[] ? { [K in keyof Ligne]: AvecConditionDuMoteur<Ligne[K]> }[]
  : V;
type DecisionDuMoteur<S> = { [K in keyof S]: AvecConditionDuMoteur<S[K]> };

/** Le Test que lit le moteur, avec tous ses régimes de Condition : la cible de `src/decision-du-test-guard.test.ts`. */
export type JetDecidable = z.output<typeof jetSchema> & DecisionDuMoteur<z.output<typeof decisionDuTestSchema>>;

/** MODIFICATEUR DE SITUATION d'un Test de flux : une quantité AFFICHÉE avant le jet, donc sans terme de jet
 *  (`formuleSansTirageSchema`), éventuellement gatée par une `Condition` jugée sur le jeteur. Lu par `testValue`. LDB 12 l.137 */
const champsDuModificateur = { mod: formuleSansTirageSchema, label: z.string().min(1) };
const metaDuModificateur = { when: { label: "condition" }, mod: { label: "modificateur", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, label: { label: "nom", texte: { regime: "designation" } } } as const;
const modificateurSchema = nommerChamps(z.strictObject({ when: conditionSchema.optional(), ...champsDuModificateur }), metaDuModificateur);
/** La Condition jugée au montage d'un Test, qui peut lire son interlocuteur. LDB 08 l.57-83 */
export type ConditionDuTest = ConditionDans<'interlocuteur' | 'ecartAvecLInterlocuteur'>;
export const conditionDuTestSchema: z.ZodType<ConditionDuTest> = conditionDe({ 'condition.interlocuteur': 'admis', 'condition.ecartAvecLInterlocuteur': 'admis' });
const modificateurDuTestSchema = nommerChamps(z.strictObject({
  when: conditionDuTestSchema.optional(),
  ...champsDuModificateur,
  /** Compté autant de fois que le rang du passage du nœud `repeter` qui joue le Test (`passagesDuFlow`). PDT 73 l.21 */
  parPassage: z.literal(true).optional(),
}), { ...metaDuModificateur, parPassage: { label: 'cumulé à chaque passage' } });

/** Test OPPOSÉ d'un Test de donnée, au combat : l'adversaire est celui qui déclenche le Test. LDB 62 l.233 */
const champsDeLOpposition = {
  attacker: charKeySchema,
  attackerSkill: refOuSpec('skill').optional(),
  attackerLabel: z.string().optional(),
  /** LDB 62 l.233, l.278 ; LDB 12 l.160 */
  defenderMustWin: z.boolean().optional(),
  /** La valeur contre laquelle le Test s'oppose, au lieu de celle de la fiche de l'attaquant (`ligneDeLOpposition`). TT 11 l.224 */
  value: z.number().int().positive().optional(),
  /** Le contexte du Test de l'attaquant. DPG 21 l.55 */
  attackerContexte: contexteDeTestSchema.optional(),
};
const metaDeLOpposition: MetaDesChamps<typeof champsDeLOpposition> = { attackerContexte: { label: "contexte du Test de l’attaquant" }, attacker: { label: "attaquant"  }, attackerSkill: { label: "Compétence de l’attaquant" , texte: { regime: "technique"} }, attackerLabel: { label: "nom de l’attaquant" , texte: { regime: "technique"} }, defenderMustWin: { label: "le défenseur doit l’emporter" }, value: { label: "valeur de l’attaquant", hint: "Absente : celle de sa fiche" } };
/** Qui s'oppose au jeteur, au combat, à la place de l'auteur du Flow : le meilleur de ses adversaires encore debout. CRB 027 l.31 */
const champsDeQuiSOppose = { face: enumNomme({ adversaires: 'Le meilleur de ses adversaires' }).optional() };
const metaDeQuiSOppose: MetaDesChamps<typeof champsDeQuiSOppose> = { face: { label: "face à", hint: "Vide : l’auteur de l’effet" } };
const opposeSchema = nommerChamps(z.strictObject({ ...champsDeLOpposition, ...champsDeQuiSOppose }), { ...metaDeLOpposition, ...metaDeQuiSOppose });

/** Test OPPOSÉ d'un Sort : `drDeLAttaquant`, les DR que l'attaquant ajoute au sien ; `drCible`, le total de DR nets qu'un camp
 *  doit atteindre, l'opposition rejouée Round après Round ; `auMJ` : seul le siège MJ en lit les dés et les DR. LDB 49 l.72 ; LDB 12 l.160-174 ; PDTC 27 l.303 ; LDB 43 l.299 */
const opposeDeSortSchema = nommerChamps(z.strictObject({
  ...champsDeLOpposition,
  ...champsDeQuiSOppose,
  drDeLAttaquant: formuleAuDRSchema.optional(),
  drBonusDeLAttaquant: enumNomme({ choc: 'ceux du choc des Améliorations de son véhicule' }).optional(),
  auMJ: z.literal(true).optional(),
  ...cibleEtendueSchema.partial().shape,
}).superRefine(({ drCible }, ctx) => {
  if (drCible !== undefined && (!Number.isInteger(drCible) || drCible < 1)) ctx.addIssue({ code: 'custom', path: ['drCible'], message: 'le DR à atteindre d’un Test opposé étendu est un entier d’au moins 1.' });
}), { ...metaDeLOpposition, ...metaDeQuiSOppose, drDeLAttaquant: { label: "DR ajoutés à l’attaquant", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, drBonusDeLAttaquant: { label: "DR ajoutés au jet gardé de l’auteur" }, auMJ: { label: 'lu du seul MJ', hint: 'Les joueurs n’apprennent que l’issue' }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }) });

/** Test OPPOSÉ hors combat : `adversaire`, la créature dont la fiche jette pour l'autre camp, sous ses `modificateurs`.
 *  DSLF 060 */
const opposeHorsCombatSchema = nommerChamps(z.strictObject({
  ...champsDeLOpposition,
  adversaire: ref('creature'),
  modificateurs: z.array(modificateurSchema).min(1).optional(),
}), { ...metaDeLOpposition, adversaire: { label: "adversaire, hors combat" }, modificateurs: { label: "modificateurs de l’adversaire" }});
/** L'opposition d'un Test, au combat ou hors de lui. */
export type Opposition = z.output<typeof opposeSchema> & Partial<z.output<typeof opposeHorsCombatSchema>> & Partial<z.output<typeof opposeDeSortSchema>>;

/** Les champs d'un Test de donnée qui précèdent sa décision. */
const champsDuTestAvantLaDecision = {
  ...jetSchema.shape,
  /** LDB 18 */
  sense: senseSchema.optional(),
  /** MDG 79 l.59 */
  crewTestType: idDe('crewTestType').optional(),
  drRequis: z.number().optional(),
  label: z.string().optional(),
  tool: z.string().optional(),
  /** LDB 21 */
  vsGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  /** LDB 08 */
  vsStatus: statutSchema.optional(),
  /** LDB 08 l.46/50. */
  avisSurLeStatut: enumNomme({ favorable: 'Favorable', hostile: 'Hostile' }).optional(),
};

/** Les champs d'un Test de donnée qui suivent sa décision. */
const champsDuTestApresLaDecision = {
  /** SOUTIEN (LDB 12 l.197) — TRI-ÉTAT authoré : absent = défaut de la VOIE qui ouvre le Test (scène/
   *  dialogue : soutenable ; effet déclenché / consommable : non soutenable) ; `true` = jamais
   *  soutenable ; `false` = soutenable malgré la voie (Test de soin d'un nécessaire). */
  noSupport: z.boolean().optional(),
  /** Tag MENACE du talent « Résistance (Menace) » (LDB 10 l.1012-1016). */
  menace: menaceSchema.optional(),
  /** Le contexte du Test, qui borne un `testMod`. CRB 021 l.612 ; ADE II 21 l.481 */
  contexte: contexteDeTestSchema.optional(),
};

const metaDuTestAvantLaDecision: MetaDesChamps<typeof champsDuTestAvantLaDecision> = { ...metaDesChamps(jetSchema, { exigees: true }), sense: { label: "sens"  }, crewTestType: { label: "Test d’équipage" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, drRequis: { label: "DR requis" }, label: { label: "libellé" , texte: { regime: "designation"} }, tool: { label: "outil" , texte: { regime: "technique"} }, vsGroups: { label: "contre les groupes" , texte: { regime: "technique"} }, vsStatus: { label: "contre le statut" }, avisSurLeStatut: { label: "avis de l’interlocuteur sur le Statut" } };
const metaDuTestApresLaDecision: MetaDesChamps<typeof champsDuTestApresLaDecision> = { noSupport: { label: "sans assistance" }, menace: { label: "menace" , texte: { regime: "technique"} }, contexte: { label: "contexte du Test" } };

/** UN JET NOMME CE QU'IL TESTE (#1657 B3-3). Sans `skill` ni `characteristic`, la porte n'a rien à
 *  calculer : `testValue` rend 0 et le jet devient un auto-échec SILENCIEUX, sur une cible qui n'est
 *  la valeur de personne. Les deux peuvent coexister — une Compétence jouée sur une autre
 *  Caractéristique que la sienne (Venin : Résistance sur Endurance, `LDB 20`) est une forme RAW. */
export function nommerCeQueTesteLeJet(v: { stake?: unknown; skill?: unknown; characteristic?: unknown; crewTestType?: unknown; aComposer?: unknown; ou?: unknown }, ctx: z.RefinementCtx): void {
  if (v.aComposer !== undefined) {
    if (v.crewTestType || v.skill || v.characteristic) ctx.addIssue({ code: 'custom', path: ['aComposer'], message: 'Test à composer : la composition de l’Activité nomme ses voies ; retirer `skill`, `characteristic` et `crewTestType`.' });
    if (v.ou && v.aComposer !== 'savoirs') ctx.addIssue({ code: 'custom', path: ['ou'], message: 'Test à composer : seuls les Savoirs avancés prennent les voies de `ou`, faute d’en compter un.' });
    return;
  }
  if (v.crewTestType) {
    if (!v.stake) {
      ctx.addIssue({ code: 'custom', path: ['stake'], message: 'Test d’équipage SANS enjeu : le Test nomme ce qu’il met en jeu (`stake`).' });
    }
    if (!v.skill && !v.characteristic) return;
    ctx.addIssue({
      code: 'custom',
      path: ['crewTestType'],
      message: 'Test d’équipage EXCLUSIF : `crewTestType` (l’équipage le joue par ses rôles) OU `skill`/`characteristic`, jamais les deux.',
    });
    return;
  }
  if (v.skill || v.characteristic) return;
  ctx.addIssue({
    code: 'custom',
    path: ['skill'],
    message: 'jet SANS compétence ni caractéristique : la porte le jouerait sur une valeur de 0 '
      + '(auto-échec muet). Nommer `skill` (id de compétence), `characteristic`, ou `crewTestType`.',
  });
}

/** Le Test de DONNÉE, la forme UNIQUE du jet en donnée, avec l'ENJEU (#1117) qu'un document peut lui écrire, ce que le
 *  Test NON FIXE `ajoute` : sa décision (`decisionDuTestSchema`), ou rien (`testFixeSchema`) ; et son `opposition`, au
 *  combat (`opposeSchema`) ou hors de lui (`opposeHorsCombatSchema`). */
function testDeDonnee<E extends z.ZodType, A extends z.core.$ZodShape, O extends z.ZodType>(enjeu: E, ajoute: A, metaDeLAjout: MetaDesChamps<A>, opposition: O) {
  return marquerProduit(nommerChamps(
    z.strictObject({ stake: enjeu.optional(), ...champsDuTestAvantLaDecision, ...ajoute, ...champsDuTestApresLaDecision, opposed: opposition.optional() }).superRefine((v, ctx) => {
      nommerCeQueTesteLeJet(v, ctx);
      borneLesVoies(v, ctx);
      combineDeuxLectures(v, ctx);
      jetteParLInterlocuteur(v, ctx);
      jetteParUnTiers(v, ctx);
      regardeALaVue(v, ctx);
      borneLeTestDeChacun(v, ctx);
      seTireEnSecret(v, ctx);
      tranchePlutotQueSeuil(v, ctx);
      jetteSansOpposition(v, ctx);
      decritSonInterlocuteur(v, ctx);
    }),
    { stake: { label: "enjeu" }, ...metaDuTestAvantLaDecision, ...metaDeLAjout, ...metaDuTestApresLaDecision, opposed: { label: "opposition" } },
  ), 'testDeDonnee', 'test');
}

/** Les modificateurs de situation que portent le Test de flux et le Test de scène. */
export const champsDeSituation = {
  modificateurs: z.array(modificateurDuTestSchema).min(1).optional(),
  /** Le jeteur se défend du danger, il n'entreprend pas : nulle garde devant lui (`gardesDuTest.entrepris`). VDM 75 l.211 */
  subi: z.literal(true).optional(),
};
export const metaDeSituation: MetaDesChamps<typeof champsDeSituation> = { modificateurs: { label: "modificateurs de situation" }, subi: { label: "subi", hint: "Le héros se défend d’un danger ; vide : il l’entreprend" } };

/** Un sujet qui nomme sa Compétence OU sa Caractéristique, jamais les deux : la voie que le jeteur prend se désigne
 *  sans perte (`TestDesigne`, `engine/skills.ts`). */
export function designeUneVoie(v: { skill?: unknown; characteristic?: unknown }, ctx: z.RefinementCtx): void {
  if (v.skill && v.characteristic) ctx.addIssue({ code: 'custom', path: ['characteristic'], message: 'Test « de X ou de Y » : chaque voie nomme sa Compétence OU sa Caractéristique, jamais les deux.' });
}

/** Une voie d'un Test « de X ou de Y » : ce que toute voie nomme. */
function nommeSaVoie(v: { skill?: unknown; characteristic?: unknown }, ctx: z.RefinementCtx): void {
  nommerCeQueTesteLeJet(v, ctx);
  designeUneVoie(v, ctx);
}

/** Une voie d'un Test au choix (`testAuChoixSchema`) : un sujet, à sa Difficulté propre ou, sans elle, à celle du Test. */
export const voieAuChoixSchema = nommerChamps(z.strictObject(jetSchema.shape).superRefine(nommeSaVoie), metaDesChamps(jetSchema, { exigees: true }));
const voiesAuChoix = { ou: z.array(voieAuChoixSchema).min(1).optional() };

/** Un sujet au choix, à la Difficulté que son porteur fixe. HEPG 51 l.81-99 */
export const sujetAuChoixSchema = nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, ...voiesAuChoix })
  .superRefine((v, ctx) => (v.ou ? nommeSaVoie : nommerCeQueTesteLeJet)(v, ctx)), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), ou: { label: 'ou un Test de' } });

/** Un Test au choix : son sujet à sa Difficulté, puis ses autres voies (`ou`), que déplie `voiesDuTestAuChoix` (`engine/voiesDuTest.ts`).
 *  LDB 12 l.195 ; LDB 23 l.207 ; AA 85 l.48 */
export const testAuChoixSchema = nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, difficulty: difficultySchema, ...voiesAuChoix }).superRefine(nommeSaVoie), {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' }, ou: { label: 'ou un Test de' },
});
export type TestAuChoix = z.output<typeof testAuChoixSchema>;

/** Le Savoir du lieu : la Compétence nue du sujet se spécialise par les régions où l'on se tient. LDB 08 l.140 ; EDOC 050 l.9 */
const duLieuSchema = z.literal(true);
const LIBELLE_DU_LIEU = 'Savoir du lieu où l’on se tient';
/** Un sujet `duLieu` est une Compétence nue : sans spécialisation, sans Caractéristique. */
function exigeUneCompetenceNue(v: { skill?: unknown; characteristic?: unknown; duLieu?: unknown }, ctx: z.RefinementCtx): void {
  if (v.duLieu && (v.skill === undefined || (v.skill as { spec?: string }).spec !== undefined || v.characteristic !== undefined))
    ctx.addIssue({ code: 'custom', path: ['duLieu'], message: '`duLieu` : le sujet est une Compétence nue (`skill` sans `spec`, sans `characteristic`), que le lieu spécialise.' });
}

/** Le Test au choix que le même jet confronte aussi à `combine`, à toute voie. ADE II 28 l.19 ; LDB 12 l.202-206 */
export const testCombinableSchema = nommerNoeud(nommerChamps(testAuChoixSchema.safeExtend({ combine: voieAuChoixSchema.optional() }), {
  ...metaDesChamps(testAuChoixSchema, { exigees: true }),
  combine: { label: 'Test combiné', hint: 'Le second Test que le même jet confronte ; réussi seulement si les deux cibles sont atteintes' },
}), { label: 'Au choix de ses voies' });

/** Une voie d'un Test « de X ou de Y », jouée à la décision du Test : un sujet, à sa Difficulté propre ou, sans elle, à celle
 *  du Test, ou (`duLieu`) une Compétence nue que le Test déplie en une voie par Savoir des régions où l'on se tient
 *  (`MondeEnLecture.savoirs`). LDB 08 l.140 ; EDOC 050 l.9, EDOC 053 l.37 ; CRB 040 l.5 ; Lustria 83 l.117 */
export const voieDuTestSchema = nommerChamps(z.strictObject({
  ...jetSchema.shape,
  duLieu: duLieuSchema.optional(),
}).superRefine((v, ctx) => {
  nommeSaVoie(v, ctx);
  exigeUneCompetenceNue(v, ctx);
}), { ...metaDesChamps(jetSchema, { exigees: true }), duLieu: { label: LIBELLE_DU_LIEU } });

/** Le Savoir du lieu (`duLieu`), et les voies au choix, des Tests de flux du monde et de scène, du Test d'un consommable et du Test de scène : le Test se jette sur l'une, que les joueurs
 *  retiennent (réglage `voie`), la plus sûre présélectionnée (`candidatsDuTest`). EDOC 050 l.9 ;
 *  ZI 46 l.62 ; LDB 12 l.195 */
const champsDesVoies = { duLieu: duLieuSchema.optional(), ou: z.array(voieDuTestSchema).min(1).optional() };
const metaDesVoies: MetaDesChamps<typeof champsDesVoies> = { duLieu: { label: LIBELLE_DU_LIEU }, ou: { label: 'ou un Test de' } };

/** Les champs qu'un Test à voies (`ou`, `duLieu`) exclut : chacun fixe ce que tous jettent, ou ce qui s'y oppose. */
const CHAMPS_SANS_VOIES = ['crewTestType', 'vsStatus', 'vsGroups', 'opposed'] as const;

/** Le Test à voies (`ou`, `duLieu`) : sans aucun champ de `CHAMPS_SANS_VOIES`, son sujet désigné comme une voie. */
function borneLesVoies(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  exigeUneCompetenceNue(v, ctx);
  if (v.ou === undefined && v.duLieu === undefined) return;
  for (const champ of CHAMPS_SANS_VOIES)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test à voies : \`ou\` et \`duLieu\` excluent \`${champ}\`.` });
  designeUneVoie(v, ctx);
}

/** La seconde Compétence d'un Test combiné, lue au même dé, à sa Difficulté ou à celle du Test. LDB 12 l.202-208 */
const champsDuTestCombine = { combined: voieAuChoixSchema.optional() };
const metaDuTestCombine: MetaDesChamps<typeof champsDuTestCombine> = { combined: { label: 'combiné avec', hint: 'Un seul jet, lu aussi sur cette Compétence' } };

/** Les champs qu'un Test combiné exclut : chacun désigne d'autres jeteurs, d'autres voies, ou un dé qui ne se lit qu'une fois. */
const CHAMPS_SANS_COMBINE = ['chacun', 'crewTestType', 'ou', 'secret', 'interlocuteur', 'aComposer'] as const;
function combineDeuxLectures(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.combined === undefined) return;
  for (const champ of CHAMPS_SANS_COMBINE)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test combiné : \`combined\` exclut \`${champ}\`.` });
}

/** Le DR requis (`drRequis`) : celui d'un Test simple, jamais d'un Test opposé (`opposed`), que la comparaison des DR
 *  tranche. LDB 12 l.160 ; ZI 13 l.51 */
function tranchePlutotQueSeuil(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.opposed !== undefined && v.drRequis !== undefined) ctx.addIssue({ code: 'custom', path: ['drRequis'], message: '`drRequis` : un Test opposé se tranche par la comparaison des DR (`opposed`), jamais par un DR requis.' });
  if (v.contre !== undefined && (v.opposed !== undefined || v.drRequis !== undefined)) ctx.addIssue({ code: 'custom', path: ['contre'], message: '`contre` : l’Incantation fixe le DR à battre ; retirer `opposed` et `drRequis`.' });
}

/** Le jeteur (`jeteur`) : celui d'un Test simple, jamais d'un Test opposé, que le visé jette contre son auteur ; lui seul
 *  compte une valeur que le livre lui prête (`value`). #7491 ; TT 11 l.248 */
function jetteSansOpposition(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.value !== undefined && v.jeteur === undefined) ctx.addIssue({ code: 'custom', path: ['value'], message: '`value` : celle que compte l’auteur qui jette le Test (`jeteur`).' });
  if (v.opposed !== undefined && v.jeteur !== undefined) ctx.addIssue({ code: 'custom', path: ['jeteur'], message: '`jeteur` : un Test opposé se jette par le visé contre l’auteur (`opposed`), jamais par l’auteur seul.' });
}

/** Les champs qu'exclut le Test que jette l'interlocuteur du dialogue : chacun désigne un autre jeteur, ou lui laisse un choix. */
const CHAMPS_SANS_INTERLOCUTEUR = ['crewTestType', 'testeur', 'ou', 'opposed'] as const;
const CHAMPS_SANS_TIERS = [...CHAMPS_SANS_INTERLOCUTEUR, 'interlocuteur', 'chacun', 'combined', 'secret', 'aComposer'] as const;

/** Le Test de l'interlocuteur (`interlocuteur`) : sans aucun champ de `CHAMPS_SANS_INTERLOCUTEUR`. ADE II 21 l.496 */
function jetteParLInterlocuteur(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.interlocuteur === undefined) return;
  for (const champ of CHAMPS_SANS_INTERLOCUTEUR)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test de l’interlocuteur : \`interlocuteur\` exclut \`${champ}\`.` });
}

const champsDuTestDuTiers = { tiers: ref('creature').optional() };
const metaDuTestDuTiers: MetaDesChamps<typeof champsDuTestDuTiers> = { tiers: { label: 'jeté par', hint: 'Cette créature fait le Test à la place des héros' } };

/** Le Test d'une créature hors dialogue (`tiers`) : sans aucun champ de `CHAMPS_SANS_TIERS`. DSLF 041 l.91 */
function jetteParUnTiers(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.tiers === undefined) return;
  for (const champ of CHAMPS_SANS_TIERS)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test d’une créature : \`tiers\` exclut \`${champ}\`.` });
}

/** Les champs du Test que lisent les Conditions d'interlocuteur de `v`, chacun avec la sienne ; la cible du Sort est l'adversaire du Test. */
function champsDeLInterlocuteur(v: unknown): readonly (readonly [kind: string, champ: 'vsGroups' | 'vsStatus'])[] {
  if (Array.isArray(v)) return v.flatMap(champsDeLInterlocuteur);
  if (!v || typeof v !== 'object') return [];
  const { kind, groupes, echelon } = v as { kind?: unknown; groupes?: unknown; echelon?: unknown };
  if (kind === 'ecartAvecLInterlocuteur') return [[kind, 'vsStatus']];
  if (kind === 'interlocuteur') return [...(groupes ? [[kind, 'vsGroups'] as const] : []), ...(echelon ? [[kind, 'vsStatus'] as const] : [])];
  return Object.values(v).flatMap(champsDeLInterlocuteur);
}

/** Un modificateur qui se juge sur l'interlocuteur : le Test en déclare les Groupes ou le Statut. LDB 08 l.57-83 ; VDM 67 l.25 */
function decritSonInterlocuteur(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (!Array.isArray(v.modificateurs)) return;
  for (const [i, m] of v.modificateurs.entries())
    for (const [kind, champ] of champsDeLInterlocuteur(m))
      if (v[champ] === undefined) ctx.addIssue({ code: 'custom', path: ['modificateurs', i, 'when'], message: `Condition « ${kind} » : le Test ne déclare pas \`${champ}\`, elle serait FAUSSE en silence.` });
}

/** Les cases regardées (`regarde`) : celles d'un Test à la vue (`sense: 'vue'`). CRB 024 l.31 */
function regardeALaVue(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.regarde !== undefined && v.sense !== 'vue') ctx.addIssue({ code: 'custom', path: ['regarde'], message: '`regarde` : les cases regardées sont celles d’un Test à la vue (`sense: \'vue\'`).' });
}

/** Les DR que le jeteur ajoute à son Test, opposé ou non, chacun sous sa Condition. LDB 62 l.278 ; CRB 086 l.272 ; DSLF 060 ; TOS 29 */
export const champsDuDRAjoute = {
  drAjoutes: z.array(nommerChamps(z.strictObject({ when: conditionDuTestSchema.optional(), dr: z.number().int(), label: z.string().min(1).optional() }), { when: { label: 'condition' }, dr: { label: 'DR' }, label: { label: 'nom', texte: { regime: 'designation' } } })).min(1).optional(),
};
export const metaDuDRAjoute: MetaDesChamps<typeof champsDuDRAjoute> = { drAjoutes: { label: "DR ajoutés" } };

/** Ce que le Test de flux ajoute au Test de donnée : sa décision (`decisionDuTestSchema`), que `resoudreFlowTest` lit
 *  seule, ses modificateurs de situation, et les marqueurs `argDifficulty` (LDB 85 l.423-425) et `argGroup`, le Groupe qui
 *  le tente (ADE II 21 l.265, l.268), que `avecLArgument` (`engine/marcheDuFlux.ts`) remplace AVANT elle. */
const ajoutDuTestDeFlux = {
  ...decisionDuTestSchema.shape, ...champsDeSituation, argDifficulty: z.boolean().optional(), argGroup: z.literal(true).optional(),
  ...champsDuDRAjoute,
  /** Les doses de sa `menace` que le Test résiste, une seule sans lui, que `resoudreFlowTest` compte au dosage de la Taille du
   *  sujet (`dosageDe`, `engine/size.ts`). CRB 040 l.11 */
  doses: z.number().int().min(1).optional(),
};
const metaDeLAjoutDuTestDeFlux: MetaDesChamps<typeof ajoutDuTestDeFlux> = { ...metaDesChamps(decisionDuTestSchema, { exigees: true }), ...metaDeSituation, argDifficulty: { label: "difficulté de l’argument" }, argGroup: { label: "Groupe de l’argument" }, ...metaDuDRAjoute, doses: { label: "doses" } };

/** Le Test opposé au jet d'Incantation du Sort qui l'impose, déjà tiré : le DR qu'il faut battre (`contreLIncantation`,
 *  `engine/marcheDuFlux.ts`). CRB 071 l.527, l.535 */
const ajoutDuTestDeSort = { ...ajoutDuTestDeFlux, contre: enumNomme({ incantation: 'le Test d’Incantation' }).optional() };
const metaDeLAjoutDuTestDeSort: MetaDesChamps<typeof ajoutDuTestDeSort> = { ...metaDeLAjoutDuTestDeFlux, contre: { label: 'opposé à' } };

/** Le Test de flux. */
export const flowTestSchema = testDeDonnee(stakeRefSchema, ajoutDuTestDeSort, metaDeLAjoutDuTestDeSort, opposeSchema);

/** Le Test de flux de la famille du monde (`REGIMES_DU_MONDE`), que `jouerLaRangee` joue par `runFlow`, une fois par héros
 *  visé, sur ses voies au choix (`champsDesVoies`), ou par une créature (`tiers`). DSLF 041 l.91 ; DSLF 060 l.51 ; DSLF 088 l.11 */
export const flowTestDuMondeSchema = testDeDonnee(
  stakeRefSchema, { ...ajoutDuTestDeFlux, ...champsDesVoies, ...champsDuTestDuTiers }, { ...metaDeLAjoutDuTestDeFlux, ...metaDesVoies, ...metaDuTestDuTiers }, opposeHorsCombatSchema,
);

/** Le Test de flux à voies au choix (régime `voiesDuTest`). CRB 040 l.5 */
export const flowTestAVoiesSchema = testDeDonnee(
  stakeRefSchema, { ...ajoutDuTestDeFlux, ...champsDesVoies }, { ...metaDeLAjoutDuTestDeFlux, ...metaDesVoies }, opposeSchema,
);

/** Le Test de flux que son auteur, la monture de la cible ou les gens à son bord peuvent jeter pour elle (régime `jeteurDuTest`) ; `deImpose` : le dé
 *  qu'il n'a pas à jeter sous sa Condition ; `parPion` : il se refait pour chacun des pions de cet État que la cible porte.
 *  CRB 071 l.408 ; VDM 39 l.162 ; SWC 05 l.125 ; TOS 28 l.107 ; MDG 21 l.39 ; #7491 */
export const flowTestAJeteurSchema = testDeDonnee(
  stakeRefSchema,
  {
    ...ajoutDuTestDeSort, jeteur: enumNomme({ auteur: 'l’auteur du sort ou de la manœuvre' }).optional(), parLaMonture: z.literal(true).optional(), parLeBord: z.literal(true).optional(),
    value: z.number().int().positive().optional(), parPion: ref('etat').optional(),
    deImpose: nommerChamps(z.strictObject({ when: conditionSchema, de: z.literal(100) }), { when: { label: 'condition' }, de: { label: 'dé' } }).optional(),
    ...champsDesVoies,
  },
  {
    ...metaDeLAjoutDuTestDeSort, value: { label: 'valeur du jeteur', hint: 'Celle qu’il compte au moins ; absente : la sienne' },
    parPion: { label: 'refait pour chaque pion de l’État' }, parLaMonture: { label: 'ou par la monture', hint: 'La cible montée peut faire jeter sa monture à sa place ; ses branches jouent sur la cible' },
    parLeBord: { label: 'jeté par quelqu’un à bord', hint: 'Le véhicule visé fait jeter l’un de ceux qui sont à son bord ; ses branches jouent sur lui' },
    jeteur: { label: 'jeté par', hint: 'Vide : la cible jette le Test ; ses branches jouent toujours sur la cible' },
    deImpose: { label: 'dé imposé', hint: 'Sous la condition, le Test vaut ce dé, sans jet ni relance' }, ...metaDesVoies,
  }, opposeDeSortSchema,
);

/** Le Test que chaque héros fait (`chacun`), et qui il tranche : tous réussissent, un seul suffit, chacun pour soi, sa
 *  branche portée par lui, tous encore, la branche jouée au DR du nombre de réussites, l'échec porté par le premier qui échoue, ou le seul
 *  qui a le moins de chances le fait pour tous. EDOC 054 l.48 ;
 *  Lustria 83 l.114-127 ; LSS 35 l.77 ; DSLF 114 l.73 ; EDO, page 103 */
const chacunSchema = enumNomme({ tous: 'réussi si tous réussissent', unSuffit: 'réussi si un seul réussit', pourSoi: 'chacun pour soi', compter: 'réussi si tous réussissent, la suite au nombre de réussites', premierEchec: 'réussi si tous réussissent, l’échec au premier qui échoue', lePlusFaible: 'fait pour tous par le moins doué' });
const champsDuTestDeChacun = { chacun: chacunSchema.optional() };
const metaDuTestDeChacun: MetaDesChamps<typeof champsDuTestDeChacun> = { chacun: { label: 'chaque héros fait le Test' } };
/** Les champs qu'un Test que chaque héros fait (`chacun`) exclut : le jeteur choisi et ce que lui seul regarde. */
function borneLeTestDeChacun(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.chacun === undefined) return;
  for (const champ of ['testeur', 'regarde'])
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test que chaque héros fait : \`chacun\` exclut \`${champ}\`.` });
}

/** Le Test SECRET : tiré par le noyau sans fenêtre, sans influence et sans événement, une ligne « jet caché » au journal
 *  (`jouerLeTestSecret`, `noyau/effets/testDuFlux.ts`). LDB 23 l.116 ; CRB 048 l.90 */
const champsDuTestSecret = { secret: z.literal(true).optional() };
const metaDuTestSecret: MetaDesChamps<typeof champsDuTestSecret> = { secret: { label: 'jet caché', hint: 'Le jeu tire le Test sans rien montrer du dé ni de l’issue' } };
/** Les champs qu'un Test secret exclut : ce qui demande un choix, un autre jeteur ou un dé de plus. */
const CHAMPS_SANS_SECRET = ['chacun', 'ou', 'opposed', 'crewTestType', 'vsStatus'] as const;
function seTireEnSecret(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.secret === undefined) return;
  for (const champ of CHAMPS_SANS_SECRET)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test secret : \`secret\` exclut \`${champ}\`.` });
}

/** Le Test de flux de la famille que `runFlow` joue (`REGIMES_DE_SCENE`) : `chacun`, chaque héros vivant admis par sa
 *  `when` fait le Test (étape à participants), sur sa meilleure voie ; `tiers`, une créature le fait à leur place.
 *  EDOC 054 l.48 ; Lustria 83 l.117 ; DSLF 041 l.91 */
export const flowTestDeSceneSchema = testDeDonnee(
  stakeRefSchema,
  { ...ajoutDuTestDeFlux, ...champsDuTestDeChacun, ...champsDesVoies, ...champsDuTestCombine, ...champsDuTestDuTiers },
  { ...metaDeLAjoutDuTestDeFlux, ...metaDuTestDeChacun, ...metaDesVoies, ...metaDuTestCombine, ...metaDuTestDuTiers }, opposeHorsCombatSchema,
);

/** Le Test FIXE : sans aucun champ de décision, sa Difficulté est celle qu'il déclare. La forme du Test d'un
 *  porteur qui la fixe (`porteurDeTestFixe`, `noeudTestFixe`). */
export const testFixeSchema = testDeDonnee(stakeRefSchema, {}, {}, opposeSchema);

/** Le Test FIXE d'une règle, à voies au choix (`champsDesVoies`). CRB 032 l.21 */
export const testFixeAVoiesSchema = testDeDonnee(stakeRefSchema, champsDesVoies, metaDesVoies, opposeSchema);

const metaDuTestFixe = metaDesChamps(testFixeSchema, { exigees: true });

/** Test fixe d'équipage dont la cadence pose l'enjeu : son type déclare ses heures par Test (MDG 73 l.45). */
export const testFixeDEquipageSchema = nommerChamps(z.strictObject({
  crewTestType: idDe('crewTestType', 'heuresParTest'),
  difficulty: testFixeSchema.shape.difficulty.unwrap(),
}), {
  crewTestType: metaDuTestFixe.crewTestType,
  difficulty: metaDuTestFixe.difficulty,
});

/** Le Test fixe d'une Caractéristique nue, à Difficulté déclarée. LDB 18 l.112 ; CRB 086 l.272 */
export const testDeCaracteristiqueSchema = nommerChamps(z.strictObject({
  characteristic: testFixeSchema.shape.characteristic.unwrap(),
  difficulty: testFixeSchema.shape.difficulty.unwrap(),
}), {
  characteristic: metaDuTestFixe.characteristic,
  difficulty: metaDuTestFixe.difficulty,
});

/** Ce que le Test d'un document de scène ajoute au Test de donnée : sa décision, ses modificateurs de situation et le
 *  héros choisi. */
const ajoutDuTestDeScene = { ...decisionDuTestSchema.shape, ...champsDeSituation, ...champsDuDRAjoute, testeur: z.string().min(1).optional() };
const metaDeLAjoutDuTestDeScene: MetaDesChamps<typeof ajoutDuTestDeScene> = { ...metaDesChamps(decisionDuTestSchema, { exigees: true }), ...metaDeSituation, ...metaDuDRAjoute, testeur: { label: 'Héros choisi', texte: { regime: 'technique' } } };

/** Le Test d'un document de SCÈNE sans voies au choix : celui que le combat joue (`crossTest` d'une zone d'effet), qui
 *  ne lit pas `ou` (`resolveFlowTest`). */
export const testDeSceneSansVoiesSchema = testDeDonnee(authoredStakeSchema, ajoutDuTestDeScene, metaDeLAjoutDuTestDeScene, opposeSchema);

/** Ce que teste un Test d'Activité que sa composition nomme (`voiesDuTest`) : la Compétence de gain, la Caractéristique du Talent à
 *  apprendre, les Savoirs avancés du héros (sans aucun, les voies de `ou`), l'arme à maîtriser, le Métier de l'armure à réparer, le Dressage de la bête.
 *  LDB 08 l.110 ; LDB 23 l.64-70, l.128, l.218-232 ; ACE 93 l.21 ; ADE3 24 l.26-30 */
const sujetAComposerSchema = enumNomme({
  gain: 'Compétence de gain', talent: 'Caractéristique du Talent', savoirs: 'Savoirs avancés', arme: 'Arme à maîtriser', reparation: 'Métier de l’armure', dressage: 'Dressage de la bête',
});
export type SujetAComposer = z.output<typeof sujetAComposerSchema>;

/** Le Test d'un document de SCÈNE : son enjeu est la phrase que le document écrit (`authoredStakeSchema`,
 *  arbitrage user 2026-08-12, #1262), jamais une clé du catalogue du moteur ; ses voies au choix (`champsDesVoies`) ; les
 *  cases qu'il examine à la vue (`regarde`), dont l'éclairage pour chaque testeur pose ses sources ; ou l'interlocuteur du
 *  dialogue, ou une créature hors de lui (`tiers`), qui le jette à la place des héros ; son opposition nomme la
 *  créature qui jette pour l'autre camp (`opposeHorsCombatSchema`). CRB 024 l.31 ; ADE II 21 l.496 ; DSLF 041 l.91 */
export const testDeSceneSchema = testDeDonnee(
  authoredStakeSchema,
  { ...ajoutDuTestDeScene, ...champsDuTestDeChacun, ...champsDesVoies, ...champsDuTestCombine, ...champsDuTestSecret, regarde: z.array(ptSchema).min(1).optional(), interlocuteur: z.literal(true).optional(), ...champsDuTestDuTiers, aComposer: sujetAComposerSchema.optional() },
  { ...metaDeLAjoutDuTestDeScene, ...metaDuTestDeChacun, ...metaDesVoies, ...metaDuTestCombine, ...metaDuTestSecret, aComposer: { label: 'sujet à composer', hint: 'Présent : la composition de l’Activité d’interlude nomme ce que teste le jet' }, regarde: { label: 'cases regardées' }, interlocuteur: { label: 'jeté par l’interlocuteur', hint: 'Le personnage du dialogue fait le Test ; un objet du groupe peut le lui rendre plus dur' }, ...metaDuTestDuTiers },
  opposeHorsCombatSchema,
);


/** Champ que le Test de donnée (`testDeDonnee`) laisse FACULTATIF et qu'un porteur peut exiger. */
type ChampExigibleDuTest = 'skill' | 'difficulty';

/** RESSERREMENT, au PORTEUR, du Test qu'il compose par identité sous sa clé `test` : les `champs` que le
 *  nœud partagé laisse facultatifs y sont exigés. */
function exigerDuTest(...champs: readonly ChampExigibleDuTest[]) {
  return (porteur: object, ctx: z.RefinementCtx): void => {
    const test: unknown = Reflect.get(porteur, 'test');
    if (typeof test !== 'object' || test === null) return;
    for (const champ of champs)
      if (Reflect.get(test, champ) === undefined)
        ctx.addIssue({ code: 'custom', path: ['test', champ], message: `Test : \`${champ}\` exigée.` });
  };
}

/** Le `porteur` dont le Test FIXE (`testFixeSchema`) exige les `champs` (`exigerDuTest`), sa sortie resserrée d'autant
 *  (`JetFixe`, `engine/flowCore.ts`) : le prédicat ne se joue que sur un porteur sans faute. Le porteur est un nœud qui
 *  compose `testFixeSchema` sous `test`, facultatif s'il le déclare tel, ou l'entrée d'un document (`affinerEntree`) dont le schéma le compose. */
export function porteurDeTestFixe<S extends z.ZodType<object>, const K extends ChampExigibleDuTest>(porteur: S, ...champs: readonly K[]) {
  type Sortie = z.output<S>;
  type Exige = Required<Pick<z.output<typeof testFixeSchema>, K>>;
  const fixe = porteur.superRefine(exigerDuTest(...champs)).refine(
    (v: Sortie): v is Sortie & (Sortie extends { test: unknown } ? { test: Exige } : { test?: Exige }) => {
      const test: unknown = Reflect.get(v, 'test');
      return test === undefined || estObjet(test) && champs.every((c) => test[c] !== undefined);
    },
    { when: (p) => p.issues.length === 0 },
  );
  return declarerTestFixe(fixe, champs);
}

/** Ce qu'un porteur de Test fixe (`porteurDeTestFixe`) déclare : le nœud du Test qu'il compose (`testFixeSchema`), et
 *  le nœud de chacun des champs de ce Test qu'il exige. */
export interface TestFixe {
  readonly test: unknown;
  readonly exiges: readonly unknown[];
}

/** Les porteurs construits par `porteurDeTestFixe`, avec leur déclaration. */
const TESTS_FIXES = new WeakMap<object, TestFixe>();

/** Déclare `porteur`, dont le Test exige les `champs`, et le rend. */
function declarerTestFixe<N extends z.ZodType>(porteur: N, champs: readonly ChampExigibleDuTest[]): N {
  TESTS_FIXES.set(porteur, { test: testFixeSchema, exiges: champs.map((c) => testFixeSchema.shape[c]) });
  return porteur;
}

/** La déclaration (`TestFixe`) d'un porteur construit par `porteurDeTestFixe`, `undefined` si le nœud n'en est pas un. */
export const declarationDeTestFixe = (noeud: unknown): TestFixe | undefined =>
  typeof noeud === 'object' && noeud !== null ? TESTS_FIXES.get(noeud) : undefined;

/** Ce qui déplace un vortex à son Tableau de mouvements (`deplacementDuVortex`) : sa distance et son Test de trajectoire ; sans Test,
 *  il part toujours vers le cap choisi. VDM 10 l.78-82 ; LRCC 23 l.171 */
export const deplacementDuVortexSchema = marquerProduit(nommerChamps(porteurDeTestFixe(z.strictObject({ distance: diceSpecSchema, test: testFixeSchema.optional() }), 'difficulty'), {
  distance: { label: 'distance de chaque déplacement (m)' }, test: { label: 'Test de trajectoire' },
}), 'deplacementDuVortexSchema', 'deplacement');

/** Options de `noeudTest` — ce qu'un document RESSERRE sur le nœud partagé, jamais un spread. */
export interface OptionsNoeudTest {
  /**
   * `flowTestSchema.difficulty` est OPTIONNELLE — un Flow peut porter un Test dont la Difficulté est
   * fixée ailleurs (`difficultyBy`, opposition). Un document dont TOUTES les rangées la portent le
   * DÉCLARE ici, et le contrat se resserre pour lui seul : `criticals.json` (39 nœuds sur 39 avec
   * `difficulty`) — sans ce resserrement, l'adoption du nœud partagé aurait relâché en SILENCE
   * l'exigence que portait le schéma propre des Blessures critiques.
   */
  readonly difficulteRequise?: boolean;
  /**
   * Le porteur ne SERT que la branche `echec` — une branche `reussite` peuplée, jamais jouée, serait AUTHORABLE SANS
   * EFFET, donc menteuse : le contrat la REFUSE. Il lit cette branche :
   *  - `plat` : par extraction PLATE de ses ops (`spellOps`, `engine/flowCore.ts`) — c'est le régime du cycle de
   *    maladie : l'applier de repos (`bandeDeNuit`, applier `maladie-test-quotidien`, `noyau/restFlow.ts`) rend une
   *    liste VIDE sur une réussite, et `symptomOnTick` (`engine/disease.ts`) ne lit que `echec`. Une branche `echec` à
   *    embranchement (`si`/`test`/`choix`), dont `spellOps` APLATIRAIT les ops — promises quelle que soit l'issue —, est
   *    refusée ;
   *  - `conditionnel` : par `flattenFlow` au contexte du jet (la Localisation des dés inversés, applier
   *    `maladie-fin-de-symptome`), qui évalue les `si` et lève sur un `test` ou un `choix` : seuls ceux-ci sont refusés.
   */
  readonly echecSeulServi?: 'plat' | 'conditionnel';
}

/**
 * Un Flow est-il une branche que son porteur lit (`OptionsNoeudTest.echecSeulServi`) ? — `plat` : que des
 * `sequence`/`effet`, aucun embranchement dont `spellOps` (extraction plate) promettrait les ops des deux côtés ;
 * `conditionnel` : des `si` en plus, que `flattenFlow` évalue. Rend le `kind` fautif, ou `null`.
 */
function kindDEmbranchement(flow: Flow<unknown, unknown, unknown>, lecture: 'plat' | 'conditionnel'): string | null {
  if (flow.kind === 'sequence') {
    for (const e of flow.etapes) {
      const k = kindDEmbranchement(e, lecture);
      if (k) return k;
    }
    return null;
  }
  if (flow.kind === 'si' && lecture === 'conditionnel') return kindDEmbranchement(flow.alors, lecture) ?? (flow.sinon ? kindDEmbranchement(flow.sinon, lecture) : null);
  return flow.kind === 'effet' ? null : flow.kind;
}

const refusDuNoeudInteractif = (embranchement: string): string =>
  'nœud interactif (« ' + embranchement + ' ») : ce Flow est lu par flattenFlow, sans store, '
  + 'qui lève sur un Test ou un choix. Il ne porte que des « si », « sequence » et « effet ».';

/** Le Flow `flow` que son porteur lit par `flattenFlow`, au contexte d'un Test qu'il ne porte pas : un nœud interactif est
 *  refusé (`kindDEmbranchement`). */
export const luSansStore = <F extends z.ZodType>(flow: F) => flow.superRefine((v, ctx) => {
  const embranchement = kindDEmbranchement(v as Flow<unknown, unknown, unknown>, 'conditionnel');
  if (embranchement) ctx.addIssue({ code: 'custom', message: refusDuNoeudInteractif(embranchement) });
});

/**
 * NŒUD `test` d'un Flow (`Flow<E>`, `engine/flowCore.ts`) — jet ALÉATOIRE interactif dont l'issue
 * choisit la branche `reussite` ou `echec`. Le nœud ne dépend PAS du type de la feuille `effet` de ses
 * branches : seul le schéma de BRANCHE change (`arbreDeFlow`, composé par `flowSchema` mécanique et
 * `sceneFlowSchema`, `defs-scenes/effets.ts`). La fabrique le déclare donc une seule fois, paramétré
 * par sa branche — `test` est toujours `flowTestSchema`, la forme UNIQUE du jet en donnée.
 */
export function noeudTest<B extends z.ZodType>(branche: B, options: OptionsNoeudTest = {}) {
  return noeudDeTest(flowTestSchema, branche, options);
}

/** NŒUD `test` dont le PORTEUR décide la Difficulté (`difficultyBySeverity` du cycle de maladie, lu par
 *  `engine/disease.ts`) : son Test est FIXE (`porteurDeTestFixe`), `difficulty` exigée. */
export function noeudTestFixe<B extends z.ZodType>(branche: B, options: Pick<OptionsNoeudTest, 'echecSeulServi'> = {}) {
  return porteurDeTestFixe(noeudDeTest(testFixeSchema, branche, options), 'difficulty');
}

export const PARTICIPANTS_HORS_DU_TEST = 'cible « participants » hors de la branche d’un Test : elle vise les héros qui ont participé au Test dont elle est la réussite ou l’échec (pas un Test d’équipage ni un Test que chaque héros fait).';


/** Les branches d'un Test combiné dont une seule lecture réussit, celle du Test ou l'autre (`combined`) ; absente, l'échec. LDB 12 l.206 */
const branchesPartielles = <B extends z.ZodType>(branche: B) => ({ premiereSeule: branche.optional(), secondeSeule: branche.optional() });
const META_DES_BRANCHES_PARTIELLES = {
  premiereSeule: { label: 'première Compétence seule réussie', hint: 'D’un Test combiné ; absente : l’échec', texte: { regime: 'technique', usage: 'branche de Flow paramétrée par son schéma' } },
  secondeSeule: { label: 'seconde Compétence seule réussie', hint: 'D’un Test combiné ; absente : l’échec', texte: { regime: 'technique', usage: 'branche de Flow paramétrée par son schéma' } },
} as const;

/** Une branche partielle est celle d'un Test combiné (`combined`). LDB 12 l.206 */
function partageSesBranches(v: object, ctx: z.RefinementCtx): void {
  const { test, ...branches } = v as { test: { combined?: unknown } } & Record<string, unknown>;
  if (test.combined !== undefined) return;
  for (const cle of Object.keys(META_DES_BRANCHES_PARTIELLES))
    if (branches[cle] !== undefined) ctx.addIssue({ code: 'custom', path: [cle], message: `branche « ${cle} » hors d’un Test combiné : le Test ne déclare pas \`combined\`.` });
}

/** Le nœud `test` de `noeudTest`, sur le Test `test` : de flux, fixe, ou de scène ; ses branches partielles, là où le Test se combine. */
export function noeudDeTest<T extends z.ZodType, B extends z.ZodType>(test: T, branche: B, options: OptionsNoeudTest) {
  // Les champs n'existent qu'au schéma dont le Test se combine ; la sortie du nœud est la plus large.
  const seCombine = test instanceof z.ZodObject && 'combined' in test.shape;
  const partielles = (seCombine ? branchesPartielles(branche) : {}) as ReturnType<typeof branchesPartielles<B>>;
  const metaDesPartielles = (seCombine ? META_DES_BRANCHES_PARTIELLES : {}) as typeof META_DES_BRANCHES_PARTIELLES;
  const marque = marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('test'), test, reussite: branche, echec: branche, ...partielles }).superRefine(partageSesBranches), { kind: { label: "type"  }, test: { label: "Test", texte: { regime: "technique", usage: "Test paramétré par son schéma" } }, reussite: { label: "réussite" , texte: { regime: "technique",usage: "branche de Flow paramétrée par son schéma"} }, echec: { label: "échec" , texte: { regime: "technique",usage: "branche de Flow paramétrée par son schéma"} }, ...metaDesPartielles }), 'noeudTest', 'test');
  const noeud = options.difficulteRequise ? marque.superRefine(exigerDuTest('difficulty')) : marque;
  if (!options.echecSeulServi) return noeud;
  return noeud.superRefine((valeur, ctx) => {
    // La branche est GÉNÉRIQUE (`B extends z.ZodType`) : la sortie d'un objet zod sur un `B` générique est un
    // type mappé DIFFÉRÉ, que TS ne réduit pas à sa contrainte ; seule la FORME du nœud de Flow est inspectée —
    // celle que `flowCore.ts` déclare pour tout `Flow<E, T, C>`.
    const v = valeur as FlowTestNode<unknown, unknown, unknown>;
    if (v.reussite.kind !== 'sequence' || v.reussite.etapes.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['reussite' satisfies keyof FlowTestNode<unknown, unknown, unknown>],
        message:
          'ce nœud ne SERT que sa branche d’ÉCHEC : une branche « reussite » peuplée ne serait jamais jouée. '
          + 'Elle s’écrit vide : {kind:"sequence",etapes:[]}.',
      });
    }
    const lecture = options.echecSeulServi;
    const embranchement = lecture && kindDEmbranchement(v.echec, lecture);
    if (embranchement) {
      ctx.addIssue({
        code: 'custom',
        path: ['echec' satisfies keyof FlowTestNode<unknown, unknown, unknown>],
        message: lecture === 'plat'
          ? 'branche d’ÉCHEC à EMBRANCHEMENT (« ' + embranchement + ' ») : ce nœud est lu par extraction PLATE '
            + '(spellOps), qui appliquerait les ops des DEUX côtés. La branche d’échec ne porte que des feuilles « effet ».'
          : 'branche d’ÉCHEC à ' + refusDuNoeudInteractif(embranchement),
      });
    }
  });
}
