import { refuserLaRangeeInconnue } from './rangees';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { libelleDeValeur, nommerChamps, nommerNoeud, metaDesChamps, variante } from '../meta';
import { z } from 'zod';
import { tableTotale } from '../../../../lib/tableTotale';
import {
  campSchema,
  effetDurableSchema,
  ouvrageSchema,
  environnementDeSceneSchema,
  attackKindSchema,
  enumNomme,
  natureSchema,
  palierDuJetSchema,
  factureSchema,
  faitDeBatailleSchema,
} from '../valeurs/enums';
import { ecartDeStatutSchema, echelonDeStatutSchema, favorLevelSchema, statutSchema } from '../valeurs/recolte';
import { objetDonneSchema } from '../valeurs/objets';
import { armeAdverseSchema, marqueurDeGroupeSchema, hitLocationSchema } from '../valeurs/armure';
import { charKeySchema } from '../valeurs/profil';
import { sexeSchema } from '../valeurs/apparence';
import { combatFeatureSchema } from '../valeurs/combat';
import { moneySchema } from '../valeurs/monnaie';
import { ouReserve, drLuSchema } from '../valeurs/plages';
import { ruleValueSchema } from '../valeurs/variantes';
import { formuleSansTirageSchema, formulaSchema } from '../valeurs/formules';
import { graviteSchema } from '../justice';
import { refuserLePalierInconnu } from '../jauge';
import { relationDuContactSchema, serviceDuContactSchema } from '../contacts';
import { relationSchema } from '../faction';
import { refDeLieuSchema, tailleDuLieuSchema } from '../lieu';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { idDe, ref, type RefDesignee, refOuSpec, refs, type RegimeDePorteur } from '../ref';
import { raffinementDeCatalogue } from '../raffinement';
import type { PorteeLocale } from '../ref';
import { LIEUX_DU_PROJET } from '../route';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import { kindsHors, sujetsNonGarantis, CONDITIONS_RESERVEES } from './regimes';
import {
  etatDeCampagneSchema,
  valeurDEtatSchema,
  herosDeLEtatSchema,
  porteeDeCotisationSchema,
  provenanceDObjetSchema,
  metaDeLaCotisation,
  natureDObjetSchema,
  stageOutcomeSchema,
  tenantDesigneSchema,
  marqueLueSchema,
  refuserLaMarqueInconnue,
  ciblePsyExecutee,
  etatDuRivalSchema,
  rangeeDeMethodeSchema,
  controleDesMethodesDIntrigue,
  groupeDeLEffetSchema,
  META_DU_GROUPE_DE_L_EFFET,
} from './valeursDOp';
import type { ConditionReservee, RegimeDeCondition } from './regimes';
import type { RegimeDuChamp } from './typesDesOps';
import { saisonSchema } from '../valeurs/meteo';

/** La `Condition` évaluée au contexte qui ne nourrit que les kinds `admis` : l'algèbre complète, tout autre kind REFUSÉ
 *  à l'authoring (`evalCondition` le rendrait FAUX en silence), son refus dit par `refus(kinds hors de l'ensemble)`. */
export const conditionAuxKinds = <C = z.output<typeof conditionSchema>>(admis: ReadonlySet<Condition['kind']>, refus: (hors: readonly string[]) => string, base: z.ZodType<C> = conditionSchema as unknown as z.ZodType<C>) =>
  base.superRefine((cond, ctx) => {
    const hors = [...kindsHors(cond, admis)];
    if (hors.length) ctx.addIssue({ code: 'custom', message: refus(hors) });
  });

/** Condition jugée sur la seule VUE d'un acteur (`buildActorView`, cible et lanceur à la fois, comme `conditionLockCtx`) :
 *  chaque sujet que cette vue ne porte pas est refusé au parse, nommé sous `contexte`, plutôt qu'évalué FAUX en silence.
 *  `enPlus` : les sujets que le lecteur de ce contexte pose lui-même. */
export function conditionSurLaVue(contexte: string, enPlus: ReadonlySet<string> = new Set()) {
  return conditionSchema.superRefine((v, ctx) => {
    for (const kind of sujetsNonGarantis(v, enPlus)) {
      ctx.addIssue({
        code: 'custom',
        message: `${contexte} : la Condition « ${kind} » lit un état que la vue d'un acteur ne porte pas `
          + '(`buildActorView`, engine/actorView.ts — Caractéristiques, Compétences, PB, Taille, Avantage, camp, appartenances, États, '
          + 'Capacités, équipement). Réécrire la Condition sur l’acteur, ou étendre la vue AVANT la donnée.',
      });
    }
  });
}


// ============================================================================
// FLOW CORE (`src/engine/flowCore.ts`) — Condition / FlowTest / Flow / TriggeredEffect. SOURCE UNIQUE
// pour `domains`/`maneuvers`/`qualities`/`talents`/`etats`/`spells`/`traits`/`trappings`/`psychology`,
// qui redéclaraient CHACUN cette algèbre (à l'identique ou avec des libertés locales — cf. écarts
// absorbés ci-dessous, chaque dataset re-testé au parse après rewire).
// ============================================================================

export const compareOpSchema = z.enum(['>=', '<=', '==', '<', '>']);
/** ACTEUR désigné par une mécanique ; `victime` : l'autre combattant de l'événement qui déclenche l'effet
 *  (`OpsCtx.victime`). CRB 115 l.134 */
const LIBELLES_D_ACTEUR = { target: 'la cible', caster: 'le lanceur', victime: 'la victime' } as const;
export const actorRefSchema = enumNomme(LIBELLES_D_ACTEUR);

/** Cible d'une feuille `ops` nommée par une chaîne (`EffectOp.on`, `engine/flowCore.ts`) : celles d'une scène
 *  (`CIBLES_D_EFFET_DE_SCENE`, `noyau/effets/cibles.ts`), puis l'acteur du déclenché. */
export const cibleDeFeuilleSchema = enumNomme({ groupe: 'Tout le groupe', porteurs: 'Le groupe, sa compagnie et ses bêtes', morts: 'Les morts de la compagnie', captifs: 'Les siens que l’on retient captifs', heros: 'Un héros', navire: 'Le navire', membreAuHasard: 'Un membre du bord au hasard', combattants: 'Tous ceux qui se battent', combattantAuHasard: 'Un combattant au hasard, de tout camp', participants: 'Les héros qui ont participé au Test', compagnonsTemoins: 'Les compagnons qui en sont témoins', ciblesDuSort: 'La cible du Sort', target: LIBELLES_D_ACTEUR.target, caster: LIBELLES_D_ACTEUR.caster });

/** Les zones d'effet de la scène, que désignent l'objectif d'une rencontre et la Condition `lieuTenu`. MyEdO/game#5215 */
export const ZONES_DE_LA_SCENE = { collection: 'effectZones', catalogue: 'zones d’effet de la scène' } as const satisfies PorteeLocale;

/** Les relations et les camps (`src/engine/relations.ts`) que nomme la Condition `relation`. */
export const relationOrCampSchema = enumNomme({
  soi: 'soi-même',
  allie: 'allié (même camp)',
  adversaire: 'adversaire (camp ≠)',
  groupe: 'du groupe (joueur)',
  neutre: 'neutre (PNJ)',
  ennemis: 'des ennemis',
  blesse: 'blessé par l’autre dans la rencontre',
});

/** Donnée FIXE d'un acteur, comparable par la Condition `compare` (`ActorField`, `engine/flowCore`).
 *  UNE instance pour les deux côtés de la comparaison (sujet et valeur). */
export const actorFieldSchema = enumNomme({ woundsCurrent: 'PB courants', woundsMax: 'PB max', altitude: 'Hauteur au-dessus du sol (m)', size: 'Taille', cranDeTaille: 'Cran de Taille', advantage: 'Avantage', blessuresRecues: 'Blessures reçues de la touche', armureDuCorps: 'Armure portée au corps', armureDeLaTete: 'Armure portée à la tête', armureTouchee: 'Armure portée à la Localisation touchée', armureDeLObjet: 'Armure de l’objet d’où vient l’effet, à la Localisation touchée', armureDeMetal: 'Armure de métal portée', enCourse: 'En train de courir', meilleureArme: 'Dégâts de la meilleure arme', armesAPoudre: 'Armes à poudre portées', armesADistance: 'Armes à distance portées', sortsConnus: 'Sorts connus', piecesEnEtat: 'Pièces en état', allonge: 'Allonge de l’arme de mêlée : 0 Personnelle, 3 Moyenne, 4 Longue, 6 Considérable', joursSansManger: 'Jours sans manger', initiativeDeCombat: 'Initiative de combat', age: 'Âge', blessuresCritiques: 'Blessures critiques portées', destin: 'Points de Destin', mouvement: 'Mouvement', altitudeEnPieds: 'Altitude en pieds, négative sous la surface', mats: 'Mâts du navire', excesDeProfondeur: 'Pieds sous la profondeur sûre', chance: 'Points de Chance', focalisation: 'DR de Focalisation en cours', minutesDepuisCorruption: 'Minutes depuis son dernier gain de Corruption', heuresDepuisLaMort: 'Heures depuis sa mort', corruption: 'Points de Corruption', peche: 'Points de Péché', cauchemars: 'En proie aux cauchemars', echelonDeStatut: 'Échelon de Statut : 0 Bronze, 1 Argent, 2 Or' });

/** QUANTIFICATEUR sur le groupe des héros (`partyDead`/`skill`/`career`/`species`/`status`) — déclaré
 *  au module : sous le `lazy` de `conditionSchema`, ses cinq sites rendaient 1 475 nœuds jumeaux. */
export const partyWhoSchema = enumNomme({ any: 'un héros au moins', majorite: 'plus de la moitié du groupe', all: 'tout le groupe' });

/** SÉLECTEUR de héros (`PartySelector`, `engine/conditionsDuFlux.ts`) : le quantificateur, ou le héros que désigne
 *  un état de campagne de forme `heros` (`{ etat }`). */
export const partySelectorSchema = z.union([
  variante('Quantificateur du groupe', partyWhoSchema),
  herosDeLEtatSchema,
]);

/** Ce que le voyage a abîmé d'un bateau, testé par la Condition `bateau` : sa coque sous son maximum, ou une avarie. Lustria 83 l.96 */
export const abimeDuBateauSchema = enumNomme({ coque: 'à la coque abîmée', avaries: 'avec une avarie' });

/** Cause d'effarouchement testée par la Condition `startleCause` (Nerveux, `LDB 85 l.197`). */
export const startleCauseSchema = enumNomme({ noise: 'Bruits forts', magic: 'Magie' });

/** Nature de l'appartenance testée par la Condition `has`. */
export const hasWhatSchema = enumNomme({ group: 'le Groupe', talent: 'le Talent', trait: 'le Trait', psych: 'l’état psy', immunity: 'l’Immunité', skill: 'la Compétence', possession: 'l’objet possédé', arme: 'l’arme tenue', objet: 'l’effet de l’objet', effet: 'l’effet durable', sequelle: 'la séquelle', maladie: 'la maladie', sort: 'le Sort connu' });

/** Le `what` d'une branche de la Condition `has`, NOMMÉ par `hasWhatSchema`. */
const whatDeHas = <W extends z.output<typeof hasWhatSchema>>(what: W) =>
  enumNomme(tableTotale([what], (cle) => libelleDeValeur(hasWhatSchema, cle)));

const sujetDeHas = { kind: z.literal('has'), who: actorRefSchema };
const metaDeHas = { kind: { label: 'type' }, who: { label: 'acteur' }, what: { label: 'objet' }, ref: { label: 'référence' } };

/** Les variantes de `has` que le régime du Talent ne change pas. */
const variantesDeHas = {
  group: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('group'), ref: ref(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true })) }), metaDeHas), 'hasConditionDe', 'has.group'),
  trait: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('trait'), ref: ref('trait') }), metaDeHas), 'hasConditionDe', 'has.trait'),
  psych: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('psych'), ref: ref('psychology') }), metaDeHas), 'hasConditionDe', 'has.psych'),
  immunity: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('immunity'), ref: ref('damageType') }), metaDeHas), 'hasConditionDe', 'has.immunity'),
  arme: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('arme'), ref: ref('trapping') }), metaDeHas), 'hasConditionDe', 'has.arme'),
  /** La Spécialisation nommée, sinon une au moins, possédée (`ActorView.possede`). ADE II 21 l.162 ; EW 18 l.9 */
  skill: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('skill'), ref: refOuSpec('skill') }), metaDeHas), 'hasConditionDe', 'has.skill'),
  /** Un objet possédé, porté ou rangé (`ActorView.possessions`). HEPG 40 l.5 ; VDM 78 l.62 */
  possession: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('possession'), ref: ref('trapping'), porte: z.literal(true).optional() }), { ...metaDeHas, porte: { label: 'porté ou tenu' } }), 'hasConditionDe', 'has.possession'),
  objet: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('objet'), ref: ref('trapping') }), metaDeHas), 'hasConditionDe', 'has.objet'),
  sort: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('sort'), ref: ref('spell') }), metaDeHas), 'hasConditionDe', 'has.sort'),
  /** Une séquelle durable de l'acteur (`ActorView.sequelles`). HEPG 45 l.55 */
  sequelle: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('sequelle'), ref: ref('trauma') }), metaDeHas), 'hasConditionDe', 'has.sequelle'),
  /** Une maladie que l'acteur porte (`ActorView.maladies`). VDM 75 l.431 */
  maladie: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('maladie'), ref: ref('maladie') }), metaDeHas), 'hasConditionDe', 'has.maladie'),
  /** Un effet durable qui agit sur l'acteur (`ActorView.effetsDurables`), celui qui désigne `surLeSort`, `localisation` ou `groupe`, ou que l'auteur a posé (`parLAuteur`), quand ils sont dits.
   *  HEPG 45 l.55 ; HEPG 47 l.59 ; CRB 072 l.114-120 ; ADE II 08 l.168 ; AA 84 l.34 */
  effet: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('effet'), effet: effetDurableSchema, surLeSort: ref('spell').optional(), localisation: hitLocationSchema.optional(), groupe: groupeDeLEffetSchema.optional(), parLAuteur: z.literal(true).optional() }), { kind: metaDeHas.kind, who: metaDeHas.who, what: metaDeHas.what, effet: { label: 'effet durable' }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, localisation: { label: 'Localisation que l’effet désigne' }, groupe: META_DU_GROUPE_DE_L_EFFET, parLAuteur: { label: 'posé par l’auteur' } }), 'hasConditionDe', 'has.effet'),
};

/** Condition `has` : `what` désigne le catalogue de sa référence ; `regimeDuTalent`, si celle d'un Talent admet l'argument de l'option
 *  englobante (`choix`, rempli par `avecLArgument`). VDM 69 l.237 */
const hasConditionDe = (regimeDuTalent: RegimeDePorteur) => z.discriminatedUnion('what', [
  variantesDeHas.group,
  marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('talent'), ref: refOuSpec<'talent', Record<never, never>>('talent', undefined, regimeDuTalent === 'specSeule' ? 'specSeule' : 'question') }), metaDeHas), 'hasConditionDe', 'has.talent'),
  variantesDeHas.trait,
  variantesDeHas.psych,
  variantesDeHas.immunity,
  variantesDeHas.arme,
  variantesDeHas.skill,
  variantesDeHas.possession,
  variantesDeHas.objet,
  variantesDeHas.sort,
  variantesDeHas.sequelle,
  variantesDeHas.maladie,
  variantesDeHas.effet,
]);
export const hasConditionSchema = hasConditionDe('specSeule');

const charRefSchema = nommerChamps(z.strictObject({ who: actorRefSchema, characteristic: charKeySchema, bonus: z.boolean().optional() }), { who: { label: "acteur"  }, characteristic: { label: "caractéristique" }, bonus: { label: "bonus" } });
/** L'État dont une comparaison lit les pions, ou ceux dont elle lit la somme, tous sous une liste vide. LDB 43 l.42 ; PDTC 27 l.91 */
const etatsComptesSchema = z.union([variante('Un État', idDe('etat')), variante('Plusieurs États', listeSansCle(z.array(idDe('etat'))))]);
const compareSubjectSchema = z.union([
  nommerChamps(z.strictObject({ who: actorRefSchema, field: actorFieldSchema }), { who: { label: "acteur"  }, field: { label: "champ"  } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, etat: etatsComptesSchema }), { who: { label: "acteur"  }, etat: { label: "condition" , hint: "Plusieurs : leur somme ; liste vide : tous les États", texte: { regime: "technique"} } }),
  charRefSchema,
  nommerChamps(z.strictObject({ who: actorRefSchema, skill: ref('skill') }), { who: { label: "acteur" }, skill: { label: "compétence" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, dosesDuJour: ref('trapping') }), { who: { label: "acteur" }, dosesDuJour: { label: "doses prises ce jour" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, ecart: ecartDeStatutSchema }), { who: { label: "acteur" }, ecart: { label: "écart de Statut avec l’autre acteur", hint: "En Échelons, de −2 à 2 ; en Statut, qui est au-dessus : 1, 0 ou −1" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, ecartAvecLeLieu: z.literal('echelon') }), { who: { label: "acteur" }, ecartAvecLeLieu: { label: "écart d’Échelon avec l’établissement où se tient le groupe" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, jauge: ref('jauge') }), { who: { label: "acteur" }, jauge: { label: "score de la jauge", hint: "D’un navire : celle du bord où il se tient" } }),
  variante('Dé tiré', nommerChamps(z.strictObject({ tire: z.string().min(1), de: z.lazy(() => formulaSchema).optional(), auMJ: z.literal(true).optional() }), { tire: { label: 'valeur liée', texte: { regime: 'technique' } }, de: { label: 'tirage', hint: 'Absent : le tirage que le même enchaînement a défini sous ce nom' }, auMJ: { label: 'lu du meneur seul', hint: 'Le dé tombe sans fenêtre ni annonce aux joueurs' } })),
  nommerNoeud(z.number(), { label: 'nombre' }),
]);
/** La valeur d'une Caractéristique (ou de son Bonus) d'un acteur, à son `facteur`. */
const valeurDeCaracteristiqueSchema = nommerChamps(z.strictObject({ who: actorRefSchema, characteristic: charKeySchema, bonus: z.boolean().optional(), facteur: z.number().optional() }), { who: { label: "acteur"  }, characteristic: { label: "caractéristique" }, bonus: { label: "bonus" }, facteur: { label: "facteur" } });
/** `CompareSubject & { facteur?: number }` (`engine/conditionsDuFlux.ts`) : l'UNION des branches de `CompareSubject`, chacune
 *  portant son `facteur`, car un `z.intersection` d'une union de `strictObject` refuse les clés propres à chaque branche. */
const compareValueSchema = z.union([
  nommerNoeud(z.number(), { label: 'nombre' }),
  nommerChamps(z.strictObject({
    who: actorRefSchema,
    field: actorFieldSchema,
    facteur: z.number().optional(),
  }), { who: { label: "acteur"  }, field: { label: "champ"  }, facteur: { label: "facteur" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, etat: etatsComptesSchema, facteur: z.number().optional() }), { who: { label: "acteur"  }, etat: { label: "condition" , hint: "Plusieurs : leur somme ; liste vide : tous les États", texte: { regime: "technique"} }, facteur: { label: "facteur" } }),
  valeurDeCaracteristiqueSchema,
  variante('Valeur liée', nommerChamps(z.strictObject({ tire: z.string().min(1), facteur: z.number().optional() }), { tire: { label: "valeur liée", texte: { regime: "technique" } }, facteur: { label: "facteur" } })),
]);

/** Condition `skill` : sa Compétence et sa spécialisation résolvent au catalogue (`refOuSpec`). */
const conditionDeCompetenceSchema = refOuSpec('skill', {
  kind: nommerNoeud(z.literal('skill'), { nom: 'type' }),
  advances: nommerNoeud(z.number().optional(), { nom: 'augmentations' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
  /** Celle du pays que traverse le trajet en cours (`MondeEnLecture.savoirs`). DSLF 118 l.35 */
  duTrajet: nommerNoeud(z.literal(true).optional(), { nom: 'du pays du trajet en cours' }),
});

/** `{ kind: 'talent' }` — un héros du groupe porte le Talent (Béni (Manann) : MDG 79 l.77). */
const conditionDeTalentSchema = refOuSpec('talent', {
  kind: nommerNoeud(z.literal('talent'), { nom: 'type' }),
  /** AA 85 l.42 ; HEPG 45 l.71 */
  rang: nommerNoeud(z.number().int().min(2).optional(), { nom: 'rang au moins' }),
  /** VDM 12 l.181 */
  count: nommerNoeud(z.number().int().min(1).optional(), { nom: 'membres valides au moins, sans le lanceur' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
  portee: nommerNoeud(porteeDeCotisationSchema.optional(), { nom: 'Cotisation de la compagnie' }),
});

/** Conditions de groupe dont l'atelier peut construire un brouillon avant le choix d'une entrée. */
const conditionDeCarriereSchema = ref(idDe('career', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('career'), { nom: 'type' }),
  /** HEPG 35 l.41 */
  acheve: nommerNoeud(z.number().int().min(1).optional(), { nom: 'rang achevé' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'species' }` — un héros du groupe est de l'Espèce (`conditionsDuFlux.ts`, `evalCondition`). */
const conditionDEspeceSchema = ref(idDe('species', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('species'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'race' }` — un héros du groupe est d'une Espèce de cette race (`species.refChar`). DPG 22 l.7, l.59 */
const conditionDeRaceSchema = ref(idDe('race', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('race'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'sexe' }` — un héros du groupe est de ce sexe (`sexeDuPorteur`). PDT 53 l.30 ; PDT 55 l.30 ; PDT 64 l.36 */
const conditionDeSexeSchema = marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sexe'), sex: sexeSchema, who: partySelectorSchema.optional() }), { kind: { label: 'type' }, sex: { label: 'sexe' }, who: { label: 'acteur' } }), 'conditionDe', 'condition.sexe');

/** `{ kind: 'motivation' }` — un héros du groupe a cette Motivation. LDB 17 l.81 */
const conditionDeMotivationSchema = ref(idDe('motivation', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('motivation'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'classeDeCarriere' }` — un héros du groupe est de l'une des Classes `classes` (`classesDeCarriere`) : celle de
 *  sa carrière courante, ou, `depuis: 'toujours'`, de l'une de ses carrières. LDB 23 l.195 ; AA 85 l.5 */
const conditionDeClasseSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('classeDeCarriere'),
  classes: refs('classe', { min: 1 }),
  depuis: enumNomme({ toujours: 'l’une de ses carrières, passées comprises' }).optional(),
}), { kind: { label: 'type' }, classes: { label: 'classes', texte: { regime: 'technique' } }, depuis: { label: 'depuis' } }), 'conditionDe', 'condition.classeDeCarriere');

export const capaciteDeCombatSchema = z.lazy(() => {
  const combat = combatFeatureSchema.unwrap();
  const champs = metaDesChamps(combat, { exigees: true });
  const capacites = (Object.keys(champs) as (keyof typeof champs)[])
    .filter((cle) => combat.shape[cle].safeParse(true).success);
  return enumNomme(tableTotale(capacites, (cle) => champs[cle].label));
});

/** EDOC 100 l.9, EDOC 102 l.5, EDOC 103 l.3-5 */
export const domaineDuChaosSchema = enumNomme({
  nurgle: 'Nurgle',
  slaanesh: 'Slaanesh',
  tzeentch: 'Tzeentch',
  'chaos-indivisible': 'Chaos Indivisible',
});

/**
 * Forme de la Condition réservée : même validation d’entrée dans les deux régimes, puis seul le
 * régime de Psychologie ou de Sort admet la condition. LDB 21 l.19, l.39, l.48 ; PDTC 27 l.63.
 */
export const conditionCibleEnVueSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('cibleEnVue'),
  hostiles: z.literal(true).optional(),
}), { kind: { label: 'type' }, hostiles: { label: 'hostiles seulement' } }, { typeNomme: 'ConditionCibleEnVue' }), 'conditionDe', 'condition.cibleEnVue');
export type ConditionCibleEnVue = z.output<typeof conditionCibleEnVueSchema>;

/** Condition réservée `allieAuContact` : un allié au contact du porteur vérifie `tel`, évaluée avec cet allié pour
 *  `target`. Seuls les `effects` de Trait l'admettent, aux déclencheurs du relevé de Round. LDB 85 l.335 */
export const conditionAllieAuContactSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('allieAuContact'),
  // Le renvoi récursif de l'algèbre (`LienRecursif`, refermé par `ConditionDans`) : `tel` est une Condition fermée.
  tel: z.lazy((): z.ZodType => conditionSchema) as unknown as z.ZodType<LienRecursif>,
}), { kind: { label: 'type' }, tel: { label: 'tel que' } }, { typeNomme: 'ConditionAllieAuContact' }), 'conditionDe', 'condition.allieAuContact');
export type ConditionAllieAuContact = Extract<Condition, { kind: 'allieAuContact' }>;

/** Condition réservée `unAdversaire` : un adversaire du porteur vérifie `tel`, évaluée avec cet adversaire pour `target`. Seul
 *  le choix d'une doctrine de l'IA l'admet. MyEdO/game#5607 */
export const conditionUnAdversaireSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('unAdversaire'),
  // Le renvoi récursif de l'algèbre, comme `allieAuContact`.
  tel: z.lazy((): z.ZodType => conditionSchema) as unknown as z.ZodType<LienRecursif>,
}), { kind: { label: 'type' }, tel: { label: 'tel que' } }, { typeNomme: 'ConditionUnAdversaire' }), 'conditionDe', 'condition.unAdversaire');
export type ConditionUnAdversaire = Extract<Condition, { kind: 'unAdversaire' }>;

/** Un créneau de la journée : depuis une heure, jusqu'à une autre, chacune facultative, et les mois où il court
 *  (`dansLeCreneau`, `engine/clock.ts`). */
export const creneauHoraireSchema = () => marquerProduit(nommerChamps(z.strictObject({
  afterHour: z.number().optional(),
  afterMinute: z.number().optional(),
  beforeHour: z.number().optional(),
  beforeMinute: z.number().optional(),
  mois: refs('mois', { min: 1 }).optional(),
}), { mois: { label: "en ces mois", texte: { regime: 'technique' } }, afterHour: { label: "après cette heure" }, afterMinute: { label: "après cette minute" }, beforeHour: { label: "avant cette heure" }, beforeMinute: { label: "avant cette minute" } }), 'creneauHoraireSchema', 'creneau');
/** Condition `astreVisible` : l'astre, ou celui de l'argument de la Qualité, est dans le ciel et le porteur en plein air. ADE II 21 l.167 */
export const conditionAstreVisibleSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('astreVisible'),
  astre: ref(ouReserve(idDe('astre', undefined, { nue: true }), ARG_TEMPLATE)),
}), { kind: { label: 'type' }, astre: { label: 'astre' } }, { typeNomme: 'ConditionAstreVisible' }), 'conditionDe', 'condition.astreVisible');
export type ConditionAstreVisible = z.output<typeof conditionAstreVisibleSchema>;

/** Condition réservée `respectDesExigences` : le porteur respecte les exigences du dieu depuis `jours` jours. ADE II 21 l.159 */
export const conditionRespectDesExigencesSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('respectDesExigences'),
  dieu: ref(ouReserve(idDe('god', undefined, { nue: true }), ARG_TEMPLATE)),
  jours: z.number().int().positive(),
}), { kind: { label: 'type' }, dieu: { label: 'dieu' }, jours: { label: 'jours consécutifs' } }, { typeNomme: 'ConditionRespectDesExigences' }), 'conditionDe', 'condition.respectDesExigences');
export type ConditionRespectDesExigences = z.output<typeof conditionRespectDesExigencesSchema>;

/** Les lieux que la Condition `agglomeration` écarte, une seule feuille pour toutes ses algèbres. */
const lieuxExclusSchema = refs(LIEUX_DU_PROJET).min(1);

/** Les branches de Condition composent leurs opérandes et un renvoi vers la même algèbre. */
function branchesDeCondition<R>(renvoi: z.ZodType<R>, admises: readonly ConditionReservee[], regimeDuTalent: RegimeDePorteur) {
  const reservee = <T extends z.ZodType>(kind: ConditionReservee, branche: T) => {
    if (admises.includes(kind)) return branche;
    // Hors de sa famille, la branche ne déclare que son `kind` : ses champs n'y sont ni lus ni offerts.
    return marquerProduit(nommerChamps(z.object({ kind: z.literal(kind) }), { kind: { label: 'type' } }), 'conditionDe', `condition.${kind}`).transform((_v, ctx) => {
      ctx.addIssue({ code: 'custom', message: `Condition « ${kind} » : réservée à la famille qui l'admet (régime « condition.${kind} », src/data/schemas/grammaire/mecanique/) ; elle serait FAUSSE en silence ici.` });
      return z.NEVER;
    });
  };
  return z.discriminatedUnion('kind', [
    variante('Toujours', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('always') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.always')),
    variante('Drapeaux', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('flag'), expr: z.string().min(1, 'Condition « flag » : le drapeau (`expr`) est vide — nommez le drapeau posé par l’Effet `setFlag`, ou retirez la Condition.').regex(/^\s*!?[^\s,!&|()]+(\s*,\s*!?[^\s,!&|()]+)*\s*$/, 'Condition « flag » : `expr` nomme des drapeaux séparés par des virgules, `!` devant un drapeau absent ; un « ou » s’écrit d’une Condition `any`.') }), { kind: { label: "type"  }, expr: { label: "expression" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.flag')),
    variante('Créneau horaire', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('time'),
      window: creneauHoraireSchema(),
    }), { kind: { label: "type"  }, window: { label: "créneau horaire" } }), 'conditionDe', 'condition.time')),
    // EDOC 053 l.37 ; MDG 80 l.27 ; EDOC 103 l.102, EDOC 104 l.102
    variante('Possède un objet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('hasItem'), objet: objetDonneSchema.optional(), count: z.number().optional(), portee: porteeDeCotisationSchema.optional(), duTrajet: z.literal(true).optional(), facture: factureSchema.optional(), natureDObjet: natureDObjetSchema.optional(), provenance: provenanceDObjetSchema.optional() }).refine((c) => !!c.objet || !!c.provenance, { path: ['objet'], message: 'Condition « hasItem » : l’objet possédé, ou la provenance de n’importe quel objet.' }), { kind: { label: "type"  }, objet: { label: "objet", hint: "Absent : tout objet de cette provenance" }, count: { label: "nombre" }, ...metaDeLaCotisation, duTrajet: { label: "dont le sujet est le trajet en cours" }, facture: { label: "facture", hint: "Absente : toute facture" }, natureDObjet: { label: "nature", hint: "Absente : toute nature" }, provenance: { label: "pris au corps", hint: "Le lanceur doit tenir un exemplaire venu de la cible" } }), 'conditionDe', 'condition.hasItem')),
    variante('Bourse ≥', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('money'),
      portee: porteeDeCotisationSchema.optional(),
      atLeast: marquerProduit(nommerChamps(moneySchema.partial(), metaDesChamps(moneySchema, { exigees: true })), 'conditionDe', 'condition.money.atLeast'),
    }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, ...metaDeLaCotisation }), 'conditionDe', 'condition.money')),
    // CRB 047 l.85 ; LDB 22 l.12
    variante('Activités du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('activitesDuGroupe'), atLeast: z.number().int().positive(), who: partySelectorSchema.optional() }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, who: { label: "acteur"  } }), 'conditionDe', 'condition.activitesDuGroupe')),
    variante('Héros mort', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('partyDead'), who: partySelectorSchema }), { kind: { label: "type"  }, who: { label: "acteur"  } }), 'conditionDe', 'condition.partyDead')),
    variante('État de campagne', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etat'), etat: etatDeCampagneSchema, value: valeurDEtatSchema.optional() }), { kind: { label: "type"  }, etat: { label: "état de campagne" , texte: { regime: "technique"} }, value: { label: "valeur" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.etat')),
    variante('Compétence du groupe', conditionDeCompetenceSchema),
    variante('Talent du groupe', conditionDeTalentSchema),
    // MyEdO/game#7492
    variante('Sorts connus du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sorts'), spells: refs('spell', { min: 1 }).optional(), domain: ref('domain').optional(), hors: refs('spell', { min: 1 }).optional(), min: z.number().int().min(1), who: partySelectorSchema.optional() })
      .refine((c) => c.hors === undefined || c.domain !== undefined, { path: ['hors'], message: 'Condition « sorts » : `hors` écarte des sorts d’un Domaine : nommez `domain`.' })
      .refine((c) => (c.spells === undefined) !== (c.domain === undefined), { message: 'Condition « sorts » : `spells` (une liste) ou `domain` (ceux d’un Domaine), exactement l’un des deux.' })
      .refine((c) => c.spells === undefined || c.min <= new Set(c.spells).size, { path: ['min'], message: 'Condition « sorts » : `min` dépasse le nombre de sorts listés — baissez-le, ou listez d’autres sorts.' }), { kind: { label: "type" }, spells: { label: "sorts", texte: { regime: "technique" } }, domain: { label: "d’un Domaine" }, hors: { label: "hors ces sorts", texte: { regime: "technique" } }, min: { label: "minimum" }, who: { label: "acteur" } }), 'conditionDe', 'condition.sorts')),
    variante('Carrière du groupe', conditionDeCarriereSchema),
    variante('Espèce du groupe', conditionDEspeceSchema),
    variante('Race du groupe', conditionDeRaceSchema),
    variante('Sexe du groupe', conditionDeSexeSchema),
    variante('Motivation du groupe', conditionDeMotivationSchema),
    variante('Classe de carrière', conditionDeClasseSchema),
    variante('Expert connu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('expertConnu'), trompeur: z.literal(true).optional() }), { kind: { label: "type"  }, trompeur: { label: 'beau parleur' } }), 'conditionDe', 'condition.expertConnu')),
    // DSLF 084 l.37-41 ; DSLF 085 l.11
    variante('Casier', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('casier'), gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional(), condamne: z.literal(true).optional() })
      .refine((c) => Object.keys(c).length > 1, { message: 'Condition « casier » : nommez ce qui s’y lit.' }), { kind: { label: "type" }, gravite: { label: "répond d’un délit au moins" }, flagrant: { label: "commis au grand jour" }, contrebande: { label: "de contrebande seule" }, condamne: { label: "déjà condamné" } }), 'conditionDe', 'condition.casier')),
    // DSLF 052 ; DSLF 053
    variante('Contact', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('contact'), sortes: refs('contact', { min: 1 }).optional(), enJeu: z.literal(true).optional(), service: serviceDuContactSchema.optional(), relation: relationDuContactSchema.optional(), partout: z.literal(true).optional() })
      .refine((c) => (c.sortes === undefined) === (c.enJeu === true), { message: 'Condition « contact » : `sortes`, ou `enJeu`, exactement l’un des deux.' }), { kind: { label: "type" }, sortes: { label: "sortes", texte: { regime: "technique" } }, enJeu: { label: "celui dont l’évolution se joue" }, service: { label: "de service au moins" }, relation: { label: "de relation au moins" }, partout: { label: "où qu’il soit, même absent" } }), 'conditionDe', 'condition.contact')),
    // DSLF 066 l.27-35
    variante('Soutien d’un établissement', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('soutien'), contacts: refs('contact', { min: 1 }).optional(), avocat: z.literal(true).optional() })
      .refine((c) => (c.contacts === undefined) === (c.avocat === true), { message: 'Condition « soutien » : `contacts`, ou `avocat`, exactement l’un des deux.' }), { kind: { label: "type" }, contacts: { label: "qui présente un Contact des sortes", texte: { regime: "technique" } }, avocat: { label: "qui fournit un avocat pour son délit" } }), 'conditionDe', 'condition.soutien')),
    variante('Sous un effet durable', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('effetDurable'), id: effetDurableSchema.optional(), surLeSort: ref('spell').optional(), spell: ref('spell').optional(), who: enumNomme({ interlocuteur: 'l’interlocuteur du dialogue' }).optional() })
      .refine((c) => (c.id === undefined) !== (c.spell === undefined), { message: 'Condition « effetDurable » : `id`, ou `spell`, exactement l’un des deux.' })
      .refine((c) => c.surLeSort === undefined || c.id !== undefined, { path: ['surLeSort'], message: 'Condition « effetDurable » : `surLeSort` précise `id`.' }), { kind: { label: "type"  }, id: { label: "effet durable" }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, spell: { label: "d’un Sort ou d’une Prière", texte: { regime: "technique" } }, who: { label: "porté par", hint: "Vide : un membre du groupe" } }), 'conditionDe', 'condition.effetDurable')),
    variante('Statut du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('status'), atLeast: statutSchema, who: partySelectorSchema.optional(), carriere: enumNomme({ entree: 'au Statut d’entrée de sa carrière' }).optional() }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, who: { label: "acteur"  }, carriere: { label: "Statut lu" } }), 'conditionDe', 'condition.status')),
    variante('Valeur du porteur (comparaison)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('compare'), subject: compareSubjectSchema, op: compareOpSchema, value: compareValueSchema }).superRefine((o, ctx) => {
      // La Taille de deux acteurs se compare en cran, jamais en catégorie absolue. LDB 85 l.342-354 ; CRB 115 l.206-216
      const champDe = (c: object | number): unknown => (typeof c === 'object' && 'field' in c ? c.field : undefined);
      const valeur = champDe(o.value);
      if (valeur === 'size') ctx.addIssue({ code: 'custom', path: ['value', 'field'], message: 'compare : la Taille d’un autre acteur se lit en « cranDeTaille », des deux côtés.' });
      if ((champDe(o.subject) === 'cranDeTaille') !== (valeur === 'cranDeTaille')) ctx.addIssue({ code: 'custom', path: ['value'], message: 'compare : « cranDeTaille » se compare au « cranDeTaille » d’un autre acteur, jamais à un littéral ni à un autre champ.' });
      if (typeof o.subject === 'object' && ('ecart' in o.subject || 'ecartAvecLeLieu' in o.subject) && typeof o.value !== 'number') ctx.addIssue({ code: 'custom', path: ['value'], message: 'compare : un écart de Statut se compare à un nombre.' });
    }), { kind: { label: "type"  }, subject: { label: "sujet" }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.compare')),
    variante('Marge (DR)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('slThreshold'), op: compareOpSchema, value: z.union([nommerNoeud(z.number(), { label: 'nombre' }), valeurDeCaracteristiqueSchema, variante('Palier', palierDuJetSchema)]), de: drLuSchema.optional() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" }, de: { label: "DR lu" } }), 'conditionDe', 'condition.slThreshold')),
    // CRB 024 l.41-45
    variante('Réussite du Test', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('testReussi'), critique: z.literal(true).optional() }), { kind: { label: "type" }, critique: { label: "Critique, sur un double" } }), 'conditionDe', 'condition.testReussi')),
    variante('Maladresse du Test', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('maladresse') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.maladresse')),
    // VDM 49 l.29
    variante('Le Test est un double', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('double') }), { kind: { label: "type" } }), 'conditionDe', 'condition.double')),
    // Lustria 85 l.29, l.33
    variante('Le dé du Test', reservee('deDuTest', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('deDuTest'), value: z.number().int().min(1).max(100) }), { kind: { label: "type" }, value: { label: "résultat du d100" } }), 'conditionDe', 'condition.deDuTest'))),
    // ADE II 29 l.99, l.108, l.116
    variante('Fait de la Scène de bataille', reservee('faitDeBataille', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('faitDeBataille'), fait: faitDeBatailleSchema }), { kind: { label: "type" }, fait: { label: "fait" } }), 'conditionDe', 'condition.faitDeBataille'))),
    variante('Incantation Critique', reservee('incantationCritique', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('incantationCritique') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.incantationCritique'))),
    // ADE3 64 l.21
    variante('Cibles atteintes par le Sort', reservee('touches', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('touches'), op: compareOpSchema, value: z.number().int().min(0) }), { kind: { label: "type" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.touches'))),
    variante('Localisation touchée', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('location'), is: hitLocationSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.location')),
    variante('Type d’attaque', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('attackKind'), is: attackKindSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.attackKind')),
    variante('Type des Dégâts', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('typeDesDegats'), is: ref('damageType') }), { kind: { label: "type"  }, is: { label: "Type de Dégâts"  } }), 'conditionDe', 'condition.typeDesDegats')),
    variante('Arme adverse', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('armeAdverse'), is: armeAdverseSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.armeAdverse')),
    variante('Arme du Groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('armeDuGroupe'), marqueur: marqueurDeGroupeSchema.optional(), groupe: ref('weaponGroup').optional() })
      .refine((c) => (c.marqueur === undefined) !== (c.groupe === undefined), { message: 'Condition « armeDuGroupe » : `marqueur`, ou `groupe`, exactement l’un des deux.' }), { kind: { label: "type"  }, marqueur: { label: "Groupes marqués"  }, groupe: { label: "Groupe" } }), 'conditionDe', 'condition.armeDuGroupe')),
    variante('Cause d’effarouchement', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('startleCause'), is: startleCauseSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.startleCause')),
    variante('Blessures infligées', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('woundsDealt'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.woundsDealt')),
    variante('Écart d’Avantage (engagés)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engagedAdvantageGap'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.engagedAdvantageGap')),
    variante('Avance d’Avantage (sur tous les engagés)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engagedAdvantageLead'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.engagedAdvantageLead')),
    variante('Ennemi en Ligne de Vue', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('foeInLoS') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.foeInLoS')),
    variante('Caché de l’ennemi (hors de vue)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('hiddenFromFoes') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.hiddenFromFoes')),
    // ADE II 21 l.365 ; VDM 51 l.284-296
    variante('Éclairage de la case', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('eclairage'), who: actorRefSchema, objet: z.string().min(1).optional(), est: listeSansCle(z.array(enumNomme({ plein: 'la pleine lumière', penombre: 'la pénombre', noir: 'le noir' })).min(1)) }), { kind: { label: "type" }, who: { label: "acteur" }, objet: { label: 'l’objet posé, à la place de l’acteur', texte: { regime: 'technique' } }, est: { label: "éclairages" } }), 'conditionDe', 'condition.eclairage')),
    // LDB 48 l.776-783
    variante('Terrain sous le corps', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('terrain'), who: actorRefSchema, est: refs('terrain', { min: 1 }) }), { kind: { label: "type" }, who: { label: "acteur" }, est: { label: "terrains", texte: { regime: "technique" } } }), 'conditionDe', 'condition.terrain')),
    // LDB 43 l.115
    variante('En plein air', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('pleinAir') }), { kind: { label: "type" } }), 'conditionDe', 'condition.pleinAir')),
    // CRB 031 l.41-46
    variante('Saison du calendrier', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('saison'), parmi: z.array(saisonSchema).min(1) }), { kind: { label: "type" }, parmi: { label: "saisons" } }), 'conditionDe', 'condition.saison')),
    // VDM 49 l.22
    variante('Dans la brume, le brouillard, la fumée ou une vapeur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('dansLaBrume') }), { kind: { label: "type" } }), 'conditionDe', 'condition.dansLaBrume')),
    // LDB 19 l.155 ; EDOC 084 l.174-176
    variante('Seul', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('seul') }), { kind: { label: "type" } }), 'conditionDe', 'condition.seul')),
    // MDG 50 l.55
    variante('Le navire calcule l’Humeur de Manann', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('calculDHumeur') }), { kind: { label: "type" } }), 'conditionDe', 'condition.calculDHumeur')),
    // VDM 97 l.101-105 ; VDM 75 l.40
    variante('Milieu du site', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('milieu'), est: refs('milieu', { min: 1 }) }), { kind: { label: "type" }, est: { label: "milieux", texte: { regime: "technique" } } }), 'conditionDe', 'condition.milieu')),
    // HEPG 47 l.228 ; Lustria 53 l.136 ; VDM 12 l.284
    variante('Phénomène de la magie du lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('phenomene'), est: refs('phenomeneArcanique', { min: 1 }).optional(), saturation: refs('palierDeSaturation', { min: 1 }).optional(), kmALaRonde: formuleSansTirageSchema.optional(), /** LSS 55 l.56 */ enJeu: z.literal(true).optional() })
      .refine((c) => !!c.est || !!c.saturation, { path: ['est'], message: 'Condition « phenomene » : un phénomène (« est »), un palier de Saturation (« saturation »), ou les deux, dont un suffit.' })
      .refine((c) => !c.kmALaRonde || !!c.est, { path: ['kmALaRonde'], message: '« kmALaRonde » cherche un phénomène alentour : écrire « est ».' })
      .refine((c) => !c.enJeu || (!!c.est && c.kmALaRonde === undefined), { path: ['enJeu'], message: '« enJeu » lit les phénomènes que le jeu a posés au lieu même : écrire « est », sans « kmALaRonde ».' }), { enJeu: { label: "posé en cours de partie", hint: "Vide : tout phénomène du lieu" }, saturation: { label: "paliers de Saturation", hint: "Avec des phénomènes, l’un ou l’autre suffit", texte: { regime: "technique" } }, kind: { label: "type" }, kmALaRonde: { label: "à la ronde (km)", hint: "Vide : au lieu même", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, est: { label: "phénomènes", texte: { regime: "technique" } } }), 'conditionDe', 'condition.phenomene')),
    // LDB 48 l.333-363 ; LDB 42 l.157-163 ; VDM 63 l.164
    variante('Regarde dans la direction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('regarde'), vers: enumNomme({ caster: LIBELLES_D_ACTEUR.caster, point: 'le point visé', feu: 'un feu qui brûle', decor: 'un décor' }), /** EDOC 084 l.173 */ decors: refs('prop', { min: 1 }).optional(), feuMaxM: z.number().positive().optional(), /** VDM 63 l.63 ; VDM 45 l.64 */ auContact: z.literal(true).optional(), who: enumNomme({ adversaire: 'un adversaire du lanceur' }).optional() })
      .refine((c) => c.feuMaxM === undefined || c.vers === 'feu', { path: ['feuMaxM'], message: '« feuMaxM » borne un feu : écrire « vers: feu ».' })
      .refine((c) => (c.vers === 'decor') === (c.decors !== undefined) && (c.vers !== 'decor' || (c.auContact && !c.who)), { path: ['decors'], message: '« decors » nomme les décors à portée de main : écrire « vers: decor » et « auContact ».' })
      .refine((c) => !c.auContact || (c.vers !== 'point' && c.feuMaxM === undefined && !c.who), { path: ['auContact'], message: '« auContact » se dit d’un décor, d’un feu du décor ou du lanceur : écrire « vers: decor », « vers: feu » ou « vers: caster », sans « feuMaxM » ni « who ».' }), { auContact: { label: "à portée de main", hint: "Un décor, un feu du décor ou le lanceur, où qu’il se tourne" }, decors: { label: 'décors', texte: { regime: 'technique' } }, who: { label: "qui regarde", hint: "Vide : la cible" }, feuMaxM: { label: "largeur de la flamme au plus (m)", hint: "Vide : tous les feux" }, kind: { label: "type" }, vers: { label: "regardé" } }), 'conditionDe', 'condition.regarde')),
    variante('En espace clos', reservee('enEspaceClos', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('enEspaceClos') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.enEspaceClos'))),
    variante('Engagé avec un ennemi', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engaged'), auDebutDuTour: z.literal(true).optional(), allie: z.literal(true).optional(), parAuMoins: z.number().int().min(2).optional() }).refine((c) => [c.auDebutDuTour, c.allie, c.parAuMoins].filter((x) => x !== undefined).length <= 1, { path: ['auDebutDuTour'], message: 'L’Engagement se juge au début de son Tour, chez un allié ou au nombre des adversaires, un seul des trois.' }), { kind: { label: "type"  }, auDebutDuTour: { label: 'au début de son Tour', hint: 'Lu par la seule ouverture d’une manœuvre' }, allie: { label: 'un allié', hint: 'Un autre de son camp l’est, et non lui' }, parAuMoins: { label: 'par au moins', hint: 'Le nombre d’adversaires qui l’Engagent' } }), 'conditionDe', 'condition.engaged')),
    variante('A bougé ou agi ce tour', reservee('aBougeOuAgi', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('aBougeOuAgi') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.aBougeOuAgi'))),
    variante('Le Momentum en jeu à la pose de l’État', reservee('elanEnJeu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('elanEnJeu') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.elanEnJeu'))),
    // Sans `etat` : l'événement est causé par ce sort, de ce lanceur ; avec : la cible porte un pion de l'État dû à lui. EDOC 104 l.52
    variante('Par ce Sort', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('parCeSort'), etat: ref('etat').optional() }), { kind: { label: "type"  }, etat: { label: "État dû au sort" } }), 'conditionDe', 'condition.parCeSort')),
    variante('Astre visible, en plein air', conditionAstreVisibleSchema),
    // CRB 071 l.507 ; CRB 074 l.11, l.39
    variante('Le Sort en jeu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sortEnJeu'), est: enumNomme({ durable: 'À durée', protecteur: 'De protection', piege: 'Piégé dans le grimoire où il se lit' }) }), { kind: { label: "type" }, est: { label: "nature" } }), 'conditionDe', 'condition.sortEnJeu')),
    // ADE II 21 l.161
    variante('Objet identifié par un porteur qui parle', reservee('objetIdentifie', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('objetIdentifie') }), { kind: { label: "type" } }), 'conditionDe', 'condition.objetIdentifie'))),
    variante('Exigences d’un dieu respectées', reservee('respectDesExigences', conditionRespectDesExigencesSchema)),
    // EDOC 052 l.5, l.43
    variante('Étape de voyage en saison froide', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etapeEnSaisonFroide') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.etapeEnSaisonFroide')),
    // Lustria 83 l.60, l.72 ; LSS 36 l.21
    variante('Issue d’une Activité de l’Étape', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('issueDEtape'), issue: stageOutcomeSchema }), { kind: { label: "type" }, issue: { label: "issue obtenue" } }), 'conditionDe', 'condition.issueDEtape')),
    // EDOC 054 l.51
    variante('Dernière Étape du voyage', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('derniereEtape') }), { kind: { label: "type" } }), 'conditionDe', 'condition.derniereEtape')),
    // EDOC 054 l.49
    variante('Activité tentée à l’Étape', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('activiteDEtape'), activite: ref('activity') }), { kind: { label: "type" }, activite: { label: "Activité" } }), 'conditionDe', 'condition.activiteDEtape')),
    variante('Hors de son terrain', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('horsDeSonTerrain') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.horsDeSonTerrain')),
    // Définie par la règle `legitime-defense`. LDB 14 l.100 ; LDB 40 l.25-31
    variante('En légitime défense', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('legitimeDefense') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.legitimeDefense')),
    variante('Allié au contact', reservee('allieAuContact', conditionAllieAuContactSchema)),
    variante('Un adversaire', reservee('unAdversaire', conditionUnAdversaireSchema)),
    variante('Test d’une action', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('testDAction'), action: ref('action') }), { kind: { label: "type" }, action: { label: "action" } }), 'conditionDe', 'condition.testDAction')),
    // `gibier` : la bête visée, `null` au petit gibier ; `milieux` : ceux du site du Test. LDB 10 l.860, l.911 ; DSLF 118 l.17 ; DSLF 121 l.13-15
    variante('Test d’une Activité', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('testDActivite'), activite: ref('activity').optional(), gibier: ref('trapping').nullable().optional(), milieux: refs('milieu', { min: 1 }).optional(), /** DSLF 116 l.13 */ jumelee: z.literal(true).optional() }).refine((c) => (c.activite === undefined) === !!c.jumelee && (!c.jumelee || (c.gibier === undefined && c.milieux === undefined)), { path: ['activite'], message: 'Condition « testDActivite » : l’Activité nommée, ou toute Activité menée de front avec une autre (`jumelee`), l’une des deux.' }), { kind: { label: "type" }, activite: { label: "Activité" }, gibier: { label: "gibier visé" }, milieux: { label: "terrain, l’un d’eux", texte: { regime: "technique" } }, jumelee: { label: "menée de front avec une autre" } }), 'conditionDe', 'condition.testDActivite')),
    variante('Pendant un Round de combat', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('roundDeCombat') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.roundDeCombat')),
    // MyEdO/game#5275
    variante('Force d’un camp au combat', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('forceDuCamp'), camp: campSchema, atOrBelowPercent: z.number().int().min(0).max(100) }), { kind: { label: "type" }, camp: { label: "camp" }, atOrBelowPercent: { label: "part encore au combat, au plus, en pour cent" } }), 'conditionDe', 'condition.forceDuCamp')),
    // MyEdO/game#5210
    variante('Zone tenue par un camp', reservee('lieuTenu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('lieuTenu'), camp: campSchema, zone: ref(ZONES_DE_LA_SCENE), rounds: z.number().int().min(1) }), { kind: { label: "type" }, camp: { label: "camp" }, zone: { label: "zone", texte: { regime: "technique" } }, rounds: { label: "Rounds de suite" } }), 'conditionDe', 'condition.lieuTenu'))),
    // `connues` : le porteur tient le Savoir d'une région de son lieu ou de sa route. CRB 021 l.452, l.530, l.732
    variante('Sur les eaux', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('surLesEaux'), voie: ref('voieDeDeplacement').optional(), connues: z.literal(true).optional() }), { kind: { label: "type" }, voie: { label: "voie", hint: "Absente : toutes les eaux" }, connues: { label: "connues du porteur", hint: "Il a le Savoir de la région" } }), 'conditionDe', 'condition.surLesEaux')),
    // MyEdO/game#5215
    variante('Distance à l’allié le plus proche', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('nearestAlly'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.nearestAlly')),
    variante('Distance à l’ennemi le plus proche', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('nearestFoe'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.nearestFoe')),
    variante('Capacité de combat', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('capability'), who: actorRefSchema, id: capaciteDeCombatSchema, op: compareOpSchema.optional(), value: z.number().optional() }), { kind: { label: "type"  }, who: { label: "acteur"  }, id: { label: "capacité" }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.capability')),
    variante('Camp / relation', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('relation'), who: actorRefSchema, is: relationOrCampSchema }), { kind: { label: "type"  }, who: { label: "acteur"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.relation')),
    variante('Possède (Groupe, Talent, Trait…) ou subit', regimeDuTalent === 'specSeule' ? hasConditionSchema : hasConditionDe(regimeDuTalent)),
    variante('Domaine du Chaos du lanceur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('casterChaosDomain'), is: domaineDuChaosSchema }), { kind: { label: "type"  }, is: { label: "domaine" } }), 'conditionDe', 'condition.casterChaosDomain')),
    /** VDM 73 l.13 */
    variante('Domaine de l’objet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('domaineDeLObjet'), parmi: refs('domain', { min: 1 }) }), { kind: { label: "type" }, parmi: { label: "domaines", texte: { regime: "technique" } } }), 'conditionDe', 'condition.domaineDeLObjet')),
    // VDM 11 l.37
    variante('Qualité de l’objet visé', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('objetVise'), est: refs('quality', { min: 1 }) }), { kind: { label: "type" }, est: { label: "qualités", texte: { regime: "technique" } } }), 'conditionDe', 'condition.objetVise')),
    variante('Atteinte VISIBLE (apparence)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('visiblePassive'), who: actorRefSchema }), { kind: { label: "type"  }, who: { label: "acteur"  } }), 'conditionDe', 'condition.visiblePassive')),
    /** AA 77 l.5 ; VDM 27 l.11 */
    variante('Est un ouvrage de guerre', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ouvrage'), who: actorRefSchema, sortes: z.array(ouvrageSchema).min(1) }), { kind: { label: "type"  }, who: { label: "acteur"  }, sortes: { label: "sortes" } }), 'conditionDe', 'condition.ouvrage')),
    variante('Est un NAVIRE', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('navire'), who: actorRefSchema, voiles: z.literal(true).optional() }), { kind: { label: "type"  }, who: { label: "acteur"  }, voiles: { label: "à voiles" } }), 'conditionDe', 'condition.navire')),
    variante('Est un personnage joueur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('personnageJoueur'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.personnageJoueur')),
    // CRB 115 l.136, l.308 ; LDB 85 l.179
    variante('Immunisé à la Psychologie', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('immunitePsychologique'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.immunitePsychologique')),
    // LDB 85 l.53-59, l.106, l.142, l.329-335
    variante('Est d’une nature', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('nature'), who: actorRefSchema, est: natureSchema }), { kind: { label: "type" }, who: { label: "acteur" }, est: { label: "nature" } }), 'conditionDe', 'condition.nature')),
    // LDB 48 l.391
    variante('Est profane', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('profane'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.profane')),
    variante('L’interlocuteur est de l’un des Groupes, ou celui que le Sort vise', reservee('interlocuteur', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('interlocuteur'), groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
      /** La cible du Sort, dont l'id se fige à la pose (`figerLaCible`, `engine/ops/passifs.ts`). VDM 51 l.310 */
      cibleDuSort: z.union([variante('La cible du Sort', z.literal(true)), variante('Son id', z.string())]).optional(),
      /** L'Échelon de son Statut (`vsStatus`). VDM 67 l.25 */
      echelon: echelonDeStatutSchema.optional(),
    }).superRefine((c, ctx) => {
      if ([c.groupes, c.cibleDuSort, c.echelon].filter((x) => x !== undefined).length !== 1) ctx.addIssue({ code: 'custom', path: ['groupes'], message: 'interlocuteur : exactement l’un de `groupes`, `cibleDuSort` et `echelon`.' });
    }), { kind: { label: "type" }, echelon: { label: "d’Échelon" }, groupes: { label: "groupes", texte: { regime: "technique" } }, cibleDuSort: { label: "celui que le Sort vise", texte: { regime: "technique" } } }), 'conditionDe', 'condition.interlocuteur'))),
    variante('Écart de Statut avec l’interlocuteur', reservee('ecartAvecLInterlocuteur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ecartAvecLInterlocuteur'), ecart: ecartDeStatutSchema, op: compareOpSchema, value: z.number().int() }), { kind: { label: "type" }, ecart: { label: "écart du testeur", hint: "En Échelons, de −2 à 2 ; en Statut, qui est au-dessus : 1, 0 ou −1" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.ecartAvecLInterlocuteur'))),
    variante('Cible de l’affliction ou du Sort en vue', reservee('cibleEnVue', conditionCibleEnVueSchema)),
    variante('Environnement de la scène', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('environnement'), est: environnementDeSceneSchema }), { kind: { label: "type" }, est: { label: "environnement" } }), 'conditionDe', 'condition.environnement')),
    variante('Tenant d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('tenant'), lieu: refDeLieuSchema.optional(), tenant: tenantDesigneSchema.nullable() }), { kind: { label: "type" }, lieu: { label: "lieu" }, tenant: { label: "tenant" } }), 'conditionDe', 'condition.tenant')),
    // Lustria 86 l.98, l.100 ; Lustria 87 l.139
    variante('Le groupe dirige un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('dirigeant'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.dirigeant')),
    variante('Faction présente en un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('presente'), lieu: refDeLieuSchema, faction: ref('faction') }), { kind: { label: "type" }, lieu: { label: "lieu" }, faction: { label: "faction" } }), 'conditionDe', 'condition.presente')),
    variante('Attitude d’une faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('attitude'), faction: ref('faction'), relation: relationSchema }), { kind: { label: "type" }, faction: { label: "faction" }, relation: { label: "relation" } }), 'conditionDe', 'condition.attitude')),
    variante('Position de la compagnie du groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('position'), lieu: refDeLieuSchema }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.position')),
    // Lustria 86 l.30, l.64, l.74, l.98 ; DSLF 059 l.5, l.29 ; DSLF 060 ; DSLF 061 l.11 ; DSLF 099 l.43
    variante('Établissements bâtis d’un lieu ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etablissements'), lieu: refDeLieuSchema.optional(), sortes: refs('serviceDeLieu', { min: 1 }), min: z.number().int().min(1), enFonction: z.literal(true).optional(), duGroupe: z.literal(true).optional(), duHeros: z.literal(true).optional(), partout: z.literal(true).optional(), deSonDieu: z.literal(true).optional(), adhesion: enumNomme({ aRejoindre: 'que le héros peut rejoindre', enDette: 'dont le héros doit le quota', membre: 'dont le héros est, sans quota dû' }).optional(), niveau: z.number().int().min(1).optional(), pour: ref('activity').optional(), marque: marqueLueSchema.optional() }).superRefine((v, ctx) => {
      if (v.duHeros && v.adhesion) ctx.addIssue({ code: 'custom', path: ['adhesion'], message: '`duHeros` et `adhesion` choisissent chacun les établissements comptés : l’un ou l’autre.' });
      if (v.partout && !v.duHeros) ctx.addIssue({ code: 'custom', path: ['partout'], message: '`partout` étend `duHeros` à toute la carte.' });
      if (v.pour && v.niveau === undefined) ctx.addIssue({ code: 'custom', path: ['pour'], message: '`pour` nomme l’Activité pour laquelle `niveau` se lit.' });
    }).check(raffinementDeCatalogue((lire) => {
      const cat = lire.catalogueLu('serviceDeLieu');
      return (v, ctx) => { if (v.marque) refuserLaMarqueInconnue(v.sortes, v.marque.id, cat(), ctx, ['marque', 'id']); };
    })), { kind: { label: "type" }, lieu: { label: "lieu" }, sortes: { label: "sortes", texte: { regime: "technique" } }, min: { label: "minimum" }, enFonction: { label: "en fonction seulement" }, duGroupe: { label: "tenus par le groupe" }, duHeros: { label: "tenus par le héros, dans toute la ville du lieu" }, partout: { label: "tenus où que ce soit" }, deSonDieu: { label: "consacrés au dieu du héros" }, adhesion: { label: "dans toute la ville du lieu, ceux" }, niveau: { label: "de ce niveau au moins" }, pour: { label: "niveau lu pour l’Activité", texte: { regime: "technique" } }, marque: { label: "qui portent la marque" } }), 'conditionDe', 'condition.etablissements')),
    // Lustria 86 l.5, l.64
    variante('Croissance d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('croissance'), lieu: refDeLieuSchema.optional(), croissance: ref('croissance'), palier: z.string().min(1).optional() }), { kind: { label: "type" }, lieu: { label: "lieu" }, croissance: { label: "croissance" }, palier: { label: "palier" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.croissance')),
    // Lustria 86 l.30, l.68, l.78, l.86, l.94
    variante('Ravitaillement d’un lieu ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ravitaillement'), lieu: refDeLieuSchema.optional(), min: z.number().int() }), { kind: { label: "type" }, lieu: { label: "lieu" }, min: { label: "minimum" } }), 'conditionDe', 'condition.ravitaillement')),
    // Lustria 86 l.40
    variante('Encombrement libre à flot au lieu du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('contenanceAFlot'), min: z.number().int().min(1) }), { kind: { label: "type" }, min: { label: "minimum" } }), 'conditionDe', 'condition.contenanceAFlot')),
    // EERC 109 ; MyEdO/game#7486
    variante('Palier d’une jauge de campagne', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('jaugeDeCampagne'), jauge: ref('jauge', undefined, 'campagne'), paliers: listeSansCle(z.array(z.string().min(1)).min(1)) }).check(raffinementDeCatalogue((lire) => {
      const cat = lire.catalogueLu('jauge');
      return ({ jauge, paliers }, ctx) => refuserLePalierInconnu(jauge.id, paliers, cat(), ctx, ['paliers']);
    })), { kind: { label: "type" }, jauge: { label: "jauge" }, paliers: { label: "paliers", texte: { regime: "technique" } } }), 'conditionDe', 'condition.jaugeDeCampagne')),
    // LSS 41 l.9, l.13, l.53
    variante('Pendant un interlude', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('interlude'), rangee: z.string().min(1).optional() }).check(raffinementDeCatalogue((lire) => {
      const cat = lire.catalogueLu('table');
      return (v, ctx) => { if (v.rangee !== undefined) refuserLaRangeeInconnue(v.rangee, cat(), ctx); };
    })), { kind: { label: "type" }, rangee: { label: "Événement tiré par un héros", texte: { regime: "technique" } } }), 'conditionDe', 'condition.interlude')),
    // Lustria 86 l.38
    variante('Mécène d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('mecene'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.mecene')),
    // EDOC 050 l.7 ; MyEdO/game#6498
    variante('Mouvement du groupe en route', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('mouvementDuGroupe'), op: compareOpSchema, value: z.number() }), { kind: { label: "type" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.mouvementDuGroupe')),
    // EDOC 050 l.7 ; MyEdO/game#6498
    variante('Groupe en route tout en selle', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('groupeEnSelle') }), { kind: { label: "type" } }), 'conditionDe', 'condition.groupeEnSelle')),
    // Lustria 83 l.15-16, l.96, l.131-146
    variante('Bateau de la compagnie', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('bateau'), possede: z.literal(true).optional(), voile: z.literal(true).optional(), abime: abimeDuBateauSchema.optional(),
    }), { kind: { label: "type" }, possede: { label: "à elle" }, voile: { label: "à voile" }, abime: { label: "abîmé" } }), 'conditionDe', 'condition.bateau')),
    // Lustria 83 l.56
    variante('Suivi d’une bête à un Trait', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('beteAuTrait'), trait: ref('trait') }), { kind: { label: "type" }, trait: { label: "Trait de la bête" } }), 'conditionDe', 'condition.beteAuTrait')),
    // DPG 22 l.53
    variante('Adversaire abattu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('abattu'), target: ciblePsyExecutee, min: z.number().int().min(2).optional() }).refine((c) => c.min === undefined || 'id' in c.target, { path: ['min'], message: 'Condition « abattu » : `min` compte les membres d’un Groupe.' }), { kind: { label: "type" }, target: { label: "cible" }, min: { label: "au moins, dans le même combat" } }), 'conditionDe', 'condition.abattu')),
    // Lustria 87 l.83
    variante('Faveur due par le groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('faveurDue'), niveaux: z.array(favorLevelSchema).min(1), auHeros: z.literal(true).optional(), continent: z.literal(true).optional() }), { kind: { label: "type" }, niveaux: { label: "niveaux" }, auHeros: { label: "due au héros" }, continent: { label: "sur le continent du lieu" } }), 'conditionDe', 'condition.faveurDue')),
    // ADE3 09 l.5, l.11, l.79
    variante('Le héros gère une Entreprise', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('gereUneEntreprise'), niveau: z.number().int().min(2).optional(), developpee: z.literal(true).optional(), sorte: ref('serviceDeLieu').optional(), investi: z.number().int().min(1).optional(), marque: marqueLueSchema.optional(), gagnant: z.string().min(1).optional(), employes: z.literal(true).optional(), rival: etatDuRivalSchema.optional() }), { kind: { label: "type" }, niveau: { label: "de niveau au moins" }, developpee: { label: "déjà développée" }, sorte: { label: "de la sorte" }, investi: { label: "où il a versé au moins (sous de cuivre)" }, marque: { label: "sous la marque" }, gagnant: { label: "après des Revenus par la Source", texte: { regime: "technique" } }, employes: { label: "qui a des employés" }, rival: { label: "son concurrent en ville" } }), 'conditionDe', 'condition.gereUneEntreprise')),
    // LDB 40 l.50, l.95
    variante('Le héros a une pénitence à faire', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('penitenceAFaire') }), { kind: { label: "type" } }), 'conditionDe', 'condition.penitenceAFaire')),
    // HEPG 51
    variante('Intrigue ouverte', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('intrigue'), objectif: z.string().min(1).optional(), acte: rangeeDeMethodeSchema.optional(), adhesion: rangeeDeMethodeSchema.optional(), complexite: rangeeDeMethodeSchema.optional(),
    }).check(controleDesMethodesDIntrigue), {
      kind: { label: 'type' }, objectif: { label: 'objectif', texte: { regime: 'technique' } }, acte: { label: 'acte permis' }, adhesion: { label: 'adhésion au moins' }, complexite: { label: 'complexité au moins' },
    }), 'conditionDe', 'condition.intrigue')),
    // LDB 23 l.52-54 ; ADE3 11 l.29
    variante('Le héros doit un devoir cet intermède', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('devoirDIntermede') }), { kind: { label: "type" } }), 'conditionDe', 'condition.devoirDIntermede')),
    // DPG 33 l.49
    variante('L’ouvrage du héros est inachevé et sans défaut', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ouvrageSansDefaut') }), { kind: { label: "type" } }), 'conditionDe', 'condition.ouvrageSansDefaut')),
    variante('La potion se brasse sans laboratoire', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('brassageSansAtelier') }), { kind: { label: "type" } }), 'conditionDe', 'condition.brassageSansAtelier')),
    // Lustria 87 l.75
    variante('Blocus d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('blocus'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.blocus')),
    // ADE3 17 l.49-53
    variante('En terre tenue', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('terreTenue'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.terreTenue')),
    // DSLF 084 l.13-22
    variante('Le Guet veille au lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('presenceDuGuet'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.presenceDuGuet')),
    // Salzenmund 69 l.35-46 ; Salzenmund 71 l.49 ; MyEdO/game#7473
    variante('Le groupe transporte une cargaison illicite', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('lotsIllicites'), nature: ref('natureDeContrebande').optional(), couverts: z.literal(true).optional() }), { kind: { label: "type" }, nature: { label: "de cette nature ou pire" }, couverts: { label: "cachée sous autant de marchandises licites" } }), 'conditionDe', 'condition.lotsIllicites')),
    // VDM 67 l.21
    variante('Un lieu habité', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('agglomeration'), lieu: refDeLieuSchema.optional(), tailleMin: tailleDuLieuSchema.optional(), saufLieux: lieuxExclusSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" }, tailleMin: { label: "de Taille au moins" }, saufLieux: { label: "sauf ces lieux", texte: { regime: "technique" } } }), 'conditionDe', 'condition.agglomeration')),
    // Lustria 87 l.15
    variante('La ruine d’un lieu est annoncée', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ruineAnnoncee'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.ruineAnnoncee')),
    // Lustria 87 l.91
    variante('La jungle avance sur un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('jungle'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.jungle')),
    // Lustria 84 l.29 ; Lustria 85 l.23 ; MyEdO/game#7115
    variante('Un objet grevé au profit d’une faction est détenu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('grief'), lese: ref('faction'), detenu: z.literal(true).optional() }), { kind: { label: "type" }, lese: { label: "faction lésée" }, detenu: { label: "par la compagnie" } }), 'conditionDe', 'condition.grief')),
    // `faction` nulle : elle n'en a aucune. MyEdO/game#5215 ; MyEdO/game#8124
    variante('La compagnie est de la faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('factionDuGroupe'), faction: ref('faction').nullable() }), { kind: { label: "type" }, faction: { label: "faction" } }), 'conditionDe', 'condition.factionDuGroupe')),
    // `faction` absente : celle de la compagnie du groupe. MyEdO/game#7430 ; MyEdO/game#5325
    variante('Lieux tenus par une faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('lieuxTenus'), faction: ref('faction').optional(), min: z.number().int().min(1).optional(), enTete: z.literal(true).optional() }).refine((c) => (c.min === undefined) !== (c.enTete === undefined), { message: 'lieuxTenus : exactement l’un de `min` et `enTete`.' }), { kind: { label: "type" }, faction: { label: "faction" }, min: { label: "minimum" }, enTete: { label: "en tête des factions" } }), 'conditionDe', 'condition.lieuxTenus')),
    // `faction` absente : celle de la compagnie du groupe ; `rivales` : toutes les autres. MyEdO/game#7430 ; MyEdO/game#5325
    variante('Membres vivants d’une faction ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('membresVivants'), faction: ref('faction').optional(), rivales: z.literal(true).optional(), min: z.number().int().min(1) }).refine((c) => c.faction === undefined || c.rivales === undefined, { message: 'membresVivants : `faction` ou `rivales`, pas les deux.' }), { kind: { label: "type" }, faction: { label: "faction" }, rivales: { label: "des autres factions" }, min: { label: "minimum" } }), 'conditionDe', 'condition.membresVivants')),
    // `faction` absente : la compagnie évaluée. MyEdO/game#5215
    variante('Réserve d’une faction ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('coffre'), objet: ref('trapping'), faction: ref('faction').optional(), min: z.number().int().min(1) }), { kind: { label: "type" }, objet: { label: "objet" }, faction: { label: "faction" }, min: { label: "minimum" } }), 'conditionDe', 'condition.coffre')),
    variante('Valeur d’une règle optionnelle', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('regle'), rule: ref('regleOptionnelle'), value: ruleValueSchema }), { kind: { label: "type" }, rule: { label: "règle" }, value: { label: "valeur", texte: { regime: "technique" } } }), 'conditionDe', 'condition.regle')),
    variante('TOUS (ET)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('all'), of: listeSansCle(z.array(renvoi)) }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.all')),
    variante('AU MOINS UN (OU)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('any'), of: listeSansCle(z.array(renvoi)) }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.any')),
    variante('NON', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('not'), of: renvoi }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.not')),
  ]);
}

declare const LIEN_RECURSIF: unique symbol;
export type LienRecursif = typeof LIEN_RECURSIF;

type FormesDeCondition = z.output<ReturnType<typeof branchesDeCondition<LienRecursif>>>;
/** `T` : le régime du Talent de `has`, dont la référence ne porte `choix` qu'à un porteur d'emplacement. */
type ChampDeCondition<V, A extends ConditionReservee, T extends RegimeDePorteur> =
  V extends LienRecursif ? ConditionDans<A, T> : V extends LienRecursif[] ? ConditionDans<A, T>[]
    : 'choix' extends keyof V ? ('specOuChoixFacultatifs' extends T ? V : RefDesignee) : V;
type FermerCondition<S, A extends ConditionReservee, T extends RegimeDePorteur> = { [K in keyof S]: ChampDeCondition<S[K], A, T> };
export type ConditionDans<A extends ConditionReservee, T extends RegimeDePorteur = 'specSeule'> = FermerCondition<
  Exclude<FormesDeCondition, { kind: Exclude<ConditionReservee, A> }>, A, T
>;

/** La sortie de la grammaire de Condition, tous régimes admis par le moteur. */
export type Condition = ConditionDans<ConditionReservee, RegimeDePorteur>;

/** La Condition `c` n'est vraie que pendant un interlude : `interlude`, ou un `all` dont un membre l'exige. */
export const exigeLInterlude = (c: Condition): boolean => c.kind === 'interlude' || (c.kind === 'all' && c.of.some(exigeLInterlude));

type RegimesDeCondition = Readonly<Partial<Record<RegimeDeCondition, 'admis'>>> & { readonly 'grantTalent.talent'?: RegimeDePorteur };

type ConditionsAdmises<R extends RegimesDeCondition> = {
  [K in ConditionReservee]: 'admis' extends RegimeDuChamp<R, `condition.${K}`> ? K : never
}[ConditionReservee];

/** Les algèbres `Condition` construites, par Conditions réservées admises et régime du Talent de `has`. */
const ALGEBRES_DE_CONDITION = new Map<string, z.ZodType<Condition>>();

/** Une Condition réservée hors du régime de la famille est refusée nommément ; le Talent de `has` y admet `choix` comme celui de `grantTalent`. */
export function conditionDe<R extends RegimesDeCondition>(regimes: R): z.ZodType<ConditionDans<ConditionsAdmises<R>, 'specOuChoixFacultatifs' extends RegimeDuChamp<R, 'grantTalent.talent'> ? 'specOuChoixFacultatifs' : 'specSeule'>>;
export function conditionDe(regimes: RegimesDeCondition): z.ZodType<Condition> {
  const admises = CONDITIONS_RESERVEES.filter((k) => regimes[`condition.${k}`] === 'admis');
  const regimeDuTalent = regimes['grantTalent.talent'] ?? 'specSeule';
  const cle = [...admises, regimeDuTalent].join(',');
  const deja = ALGEBRES_DE_CONDITION.get(cle);
  if (deja) return deja;
  // Le renvoi de `conditionAllieAuContactSchema` est le `LienRecursif`, que `ConditionDans` referme en `Condition`.
  // Les branches se bâtissent une fois : un schéma dérivé (`superRefine` de `conditionCondCtxSchema`) partage ses nœuds.
  let branches: z.ZodType | undefined;
  const condition = z.lazy(() => (branches ??= branchesDeCondition(condition, admises, regimeDuTalent))) as unknown as z.ZodType<Condition>;
  ALGEBRES_DE_CONDITION.set(cle, condition);
  return condition;
}

/** L'algèbre `Condition` de la famille FERMÉE : aucune Condition réservée. */
export const conditionSchema: z.ZodType<ConditionDans<never>> = conditionDe({});

/** La Condition d'une rencontre : la victoire et la fuite d'un camp (`EncounterDef.camps`), un évènement de Round (`EncounterDef.auRound`). MyEdO/game#5210 */
export const conditionDeRencontreSchema = conditionDe({ 'condition.lieuTenu': 'admis' });

/** La Condition sous laquelle la magie d'un objet s'éveille (`qualities.json`, `magieSi`), jugée sur l'objet et son porteur
 *  par `synchroniserLaMagieDesObjets`. ADE II 21 l.159-167 */
export const conditionDeMagieSchema = conditionAuxKinds(new Set<Condition['kind']>(['astreVisible', 'objetIdentifie', 'respectDesExigences', 'time', 'always', 'all', 'any', 'not']),
  (hors) => `magie d'un objet : la Condition « ${hors.join(' », « ')} » lit un état que le jugement de l'objet ne porte pas (\`etatDeLaMagie\`, src/engine/magieDesObjets.ts).`,
  conditionDe({ 'condition.objetIdentifie': 'admis', 'condition.respectDesExigences': 'admis' }));

/** La Condition sous laquelle un objet lance son Sort sans Test (`lecture.condition`), jugée sur son porteur (`lectureDe`). Salzenmund 56 l.69-71 */
export const conditionDeLectureSchema = conditionDe({ 'condition.objetIdentifie': 'admis', 'condition.respectDesExigences': 'admis' });
