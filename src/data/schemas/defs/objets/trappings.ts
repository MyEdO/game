import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';
import { metaDesChamps, nommerChamps, nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `trappings.json` — vocabulaire UNIFIÉ des objets (armes/armures/munitions/possessions/
 * consommables/véhicules-marqueur).
 */
import { z } from 'zod';
import { avantagesDuModeleSchema } from '../../grammaire/casque';
import { lassitudeDuVivreSchema } from '../../grammaire/maladie';
import { entreeDe } from '../../catalogue/catalogue';
import { document } from '../../grammaire/document';
import { listeCle, restreindreSousPortee } from '../../grammaire/collection-cle';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import {
  ammoRangeModSchema,
  itemCapabilitiesSchema,
  munitionOrdinaireSchema,
  reachSchema,
  weaponDamageSpecSchema,
  weaponRangeSpecSchema,
} from '../../grammaire/valeurs/armes';
import { availabilitySchema, rechargeSchema, preparationSchema, type PreparationId } from '../../grammaire/valeurs/enums';
import { consumableDurationSchema, periodeDeDoseSchema } from '../../grammaire/valeurs/durees';
import { contenantSchema, entrainementDeProtheseSchema, OBJETS_DU_PROJET } from '../../grammaire/valeurs/objets';
import { issueDUsureSchema, matiereDObjetSchema, metalOuGemmeSchema } from '../../grammaire/valeurs/armure';
import { diceSpecSchema } from '../../grammaire/valeurs/des';
import { moneySchema } from '../../grammaire/valeurs/monnaie';
import { saisonSchema } from '../../grammaire/valeurs/meteo';
import { sizeCategorySchema } from '../../grammaire/valeurs/profil';
import { specsSourceDObjetSchema } from '../../grammaire/valeurs/sources';
import { trappingCategorieSchema } from '../../grammaire/valeurs/recolte';
import { RANGEES_DE_REGLE } from '../../../../engine/ruleRefs';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { flowHasFreeAttack } from '../../../../engine/marcheDuFlux';
import { flowHasTest, litLArgumentDeLInstance, type Flow } from '../../../../engine/flowCore';
import { qualiteACapacite } from '../../../../engine/qualities/dispatch';
import { estObjet } from '../../../../lib/objet.mjs';
import { effetsDArmeDe } from '../../grammaire/mecanique/familles';
import {
  flowDeConsommableSchema,
  preparationDObjetSchema,
  contenuDuGrimoireSchema,
  ecritureDeSortSchema,
  refractionDObjetSchema,
  lectureDeSortSchema,
} from '../../grammaire/mecanique/usages';
import { mecaniqueDe, passifsDe, triggeredEffectSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { portesSansDuree, REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import {
  consequenceDeManiementSchema,
  contreSchema,
  manieAussiSchema,
  penaliteDePortSchema,
  qualiteDObjetRefSchema,
  type QualiteDObjetRef,
  gibierSchema,
  valeurDeReventeSchema,
  CHAMPS_DE_L_ARME,
  CHAMPS_DE_LA_FACTURE,
  META_DE_L_ARME,
  META_DE_LA_FACTURE,
} from '../../grammaire/reference';
import { idDe, ref, refs } from '../../grammaire/ref';
import { affinerAvecCatalogues, type LecturesDuRaffinement } from '../../grammaire/raffinement';
import { catalogueDeLaFenetre, dansLaSousListe } from '../../grammaire/lectures-d-ids';
import {
  clienteleSchema,
  fabricationSchema,
  modDOuvrageSchema,
} from '../../grammaire/fabrication';
import { ratesPropresSchema } from '../../grammaire/incidentDeTir';
import { extinctionSchema } from '../../grammaire/localisation';
import { acheteursPreferesSchema } from '../../grammaire/offreDuMarchand';
import { outillageSchema } from '../../grammaire/outillage';
import { DECLARABLE_PAR_UN_PORTEUR, INSTANCIABLE_PAR_ID, RACINE_D_APPARENCE } from '../../grammaire/sousListes';
import { armeDeriveeSchema } from '../../grammaire/armeDerivee';

export const file = 'trappings.json';
export const famille = 'entite';
export const VARIANT_RESOLVED_FIELDS = ['source', 'alsoIn', 'descRef', 'qualities', 'availability', 'damage', 'price', 'reach', 'manieAussi', 'qualitesAuChoix', 'dose', 'consumableDuration', 'consumable', 'preparation', 'preparations', 'enc', 'range', 'ammoRangeMod', 'hands', 'subType', 'categorie', 'pa', 'penalitesDePort', 'reglesIgnorees', 'onHitEffects', 'remplace', 'maison', 'passive', 'prosthesisTraining', 'derivedWeapon', 'capabilities', 'effects', 'incidentDeTir', 'reserveeA', 'munitions', 'munitionOrdinaire'] as const;

export const apparenceDObjetSchema = nommerChamps(z.strictObject({
  shape: ref('apparence', undefined, RACINE_D_APPARENCE).optional(),
  formChoices: refs('apparence', { sousListe: RACINE_D_APPARENCE }).optional(),
}), {
  shape: { label: 'Forme racine', hint: 'Forme par défaut de l’objet, fixée sur l’instance à sa naissance' },
  formChoices: { label: 'Formes proposées', hint: 'Formes racines parmi lesquelles l’apparence de l’objet peut être choisie' },
});

type Categorie = z.infer<typeof trappingCategorieSchema>;


const chargeParDiscriminant = {
  melee: ['qualitesAuChoix'],
  distance: ['qualitesAuChoix'],
  ammunition: [],
  armor: [],
  trapping: [],
} as const satisfies Record<Categorie, readonly string[]>;

export const lireLesGroupesDeSiege = (lire: LecturesDuRaffinement) =>
  lire.catalogue('weaponGroup').porteLeMarqueur('siege');

const effetsAToucheDeCampagne = effetsDArmeDe(triggeredEffectSchema, (objet) => {
  if (!estObjet(objet)) return {};
  const genre = objet.categorie;
  const subType = estObjet(objet.subType) && typeof objet.subType.id === 'string' ? objet.subType.id : undefined;
  const qualities = Array.isArray(objet.qualities)
    ? objet.qualities.flatMap((q: unknown) => estObjet(q) && typeof q.id === 'string' ? [{ id: q.id }] : [])
    : [];
  if ((genre !== 'melee' && genre !== 'distance') || !dansLaSousListe(INSTANCIABLE_PAR_ID, objet) || qualiteACapacite({ subType, qualities }, 'posteServi', catalogueDeLaFenetre()))
    return { refus: 'Une référence locale à la touche exige une arme de campagne maniable sans poste.' };
  return { genre };
});

/** #2967 */
const refusDeLObjetHorsInventaire = (objet: unknown): string | undefined =>
  estObjet(objet) && !dansLaSousListe(INSTANCIABLE_PAR_ID, objet) ? 'Le porteur de ce flux doit être un objet possédable.' : undefined;

/** #2967 */
const effetsDObjetPorte = restreindreSousPortee(z.array(triggeredEffectSchema), OBJETS_DU_PROJET, (branche, site) => {
  const refus = refusDeLObjetHorsInventaire(branche.parent?.valeur);
  if (refus) return refus;
  const rang = site.chemin[branche.chemin.length];
  const effet = Array.isArray(branche.valeur) && typeof rang === 'number' ? branche.valeur[rang] : undefined;
  if (!estObjet(effet)) return;
  const resultat = mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).flow.safeParse(effet.flow);
  if (!resultat.success) return;
  const flow = resultat.data;
  // Joué par `resolveFreeAttacks`, qui offre l'effet facultatif, aux seuls déclencheurs que la grammaire admet.
  if (flowHasFreeAttack(flow)) return;
  const { trigger, optional } = effet;
  const avecFenetre = flowHasTest(flow);
  if (trigger === 'onWake') {
    if (optional === true || avecFenetre)
      return 'Une référence d’objet de campagne au réveil exige un flux exécutable sans fenêtre.';
    return;
  }
  if (optional === true && !avecFenetre)
    return 'Ce déclencheur n’ouvre pas de choix pour un effet facultatif sans fenêtre.';
});

/** #2967 */
const effetDeConsommation = restreindreSousPortee(z.lazy(() => flowDeConsommableSchema), OBJETS_DU_PROJET, (branche) =>
  refusDeLObjetHorsInventaire(branche.parent?.valeur));

/** Le dé que tire chaque attaque de l'arme, et la valeur sous laquelle ou à laquelle elle s'épuise. ZI 48 l.29 */
const epuisementDArmeSchema = nommerChamps(z.strictObject({ dice: diceSpecSchema, auPlus: z.number().int().positive() }), {
  dice: { label: 'dé' }, auPlus: { label: 'au plus' },
});

export const profilDArmeDeCatalogueSchema = nommerChamps(z.strictObject({
  ...CHAMPS_DE_L_ARME,
  /** #3771 */
  rendu: ref('rendu').optional(),
  /** ADE II 29 l.142-144. */
  minRangeBand: z.enum(RANGEES_DE_REGLE['portee-d-une-arme']).optional(),
  /** LRCC 21 l.255 */
  minRangeM: z.number().positive().optional(),
  /** LRCC 21 l.185 */
  munitionOrdinaire: munitionOrdinaireSchema.optional(),
  perteSansEquipe: consequenceDeManiementSchema.optional(),
  onHitEffects: z.array(triggeredEffectSchema).optional(),
  /** AA 62 l.50, AA 64 l.5 ; AA 78 l.17, l.61-84 ; MDG 57 l.45-59 ; ADE II 12 l.67 */
  munitions: refs('trapping', { sousListe: 'ammunition' }).optional(),
  reach: reachSchema.nullable().optional(),
  range: weaponRangeSpecSchema.nullable().optional(),
  damage: weaponDamageSpecSchema.nullable().optional(),
  qualities: listeSansCle(z.array(qualiteDObjetRefSchema)),
  /** AA 48 l.55-65 ; Lustria 38 l.13 */
  qualitesAuChoix: z.array(idDe('quality')).min(1).optional(),
  /** DPG 25 l.56, l.62 */
  removedQualities: refs('quality', { min: 1 }).optional(),
}), {
  ...META_DE_L_ARME,
  rendu: { label: 'Rendu du coup', hint: 'Rendu visuel et sonore de l’arme à la place de celui de son Groupe' },
  minRangeBand: { label: 'Portée minimale de tir', hint: 'Bande sous laquelle l’arme ne peut pas tirer' },
  minRangeM: { label: 'Portée minimale de tir (m)', hint: 'Distance en mètres sous laquelle l’arme ne peut pas tirer' },
  munitionOrdinaire: { label: 'Munition ordinaire', hint: 'Portée et Dégâts de l’arme quand sa munition n’a pas l’Atout nommé' },
  perteSansEquipe: {
    label: 'Perte sans équipe',
    hint: 'Qualités que l’arme perd quand son tireur n’a ni servant ni allié adjacent',
  },
  onHitEffects: { label: 'Effets à la touche', hint: 'Effets déclenchés au moment où l’arme touche sa cible' },
  munitions: {
    label: 'Munitions',
    inverseCodex: true,
    hint: 'Seules munitions que charge cette arme, la représentative en tête ; vide : celles de sa famille qu’aucune arme ne nomme',
  },
  reach: { label: 'Allonge', hint: 'Porté par les armes de mêlée ; absent des objets sans profil d’arme' },
  range: { label: 'Portée', hint: 'Mètres fixes, ou Bonus de Force × multiplicateur (armes de jet)' },
  damage: { label: 'Dégâts' },
  qualities: { label: 'Qualités' },
  qualitesAuChoix: { label: 'Atouts au choix', hint: 'Qualités du profil qui s’excluent. La première s’applique en l’absence de choix.' },
  removedQualities: { label: 'Qualités de famille retirées', hint: 'Qualités du Groupe que l’objet n’a pas ; d’une munition, celles que perd l’arme qui la tire' },
});

/** MSRC 39 l.177 */
const critiqueDeCoqueSchema = nommerNoeud(nommerChamps(z.strictObject({
  localisation: ref('localisationDeCoque'),
  dr: z.number().int().positive(),
}), {
  localisation: { label: 'Emplacement', hint: 'Où la coque prend le Coup Critique' },
  dr: { label: 'DR', hint: 'Le DR que le Test du tireur doit atteindre' },
}), { nom: 'critique de coque' });

type QualitesDuProfil = {
  qualities: readonly QualiteDObjetRef[];
  qualitesAuChoix?: readonly string[];
  degatsSansAtout?: number;
};

type EntreeDePossessionAAffiner = QualitesDuProfil & {
  id: string;
  categorie: Categorie;
  subType: { id: string } | null;
  sousLaFlottaison?: unknown;
  critiqueDeCoque?: unknown;
  incidentDeTir?: unknown;
  shape?: { id: string };
  gatedByRule?: { id: string };
  atoutsPayants?: readonly string[];
  qualitesHorsArme?: readonly unknown[];
  traverse?: true;
  avantagesDuModele?: { usure?: { table: { id: string } } };
  specsSource?: string;
  remplace?: readonly string[];
  gibier?: unknown;
  milieux?: unknown;
  consumable?: Flow | { id: string };
  consumableDuration?: unknown;
  preparation?: PreparationId;
  preparations?: readonly { id: PreparationId; consumable?: unknown; consumableDuration?: unknown }[];
  lecture?: { spell?: unknown; spells?: readonly unknown[] };
  ecriture?: object;
  variants?: readonly (Partial<QualitesDuProfil> & Partial<Pick<EntreeDePossessionAAffiner, 'categorie' | 'subType' | 'remplace' | 'consumable' | 'consumableDuration' | 'preparation' | 'preparations' | 'incidentDeTir'>>)[];
};

/** Les Atouts au choix du profil `id` figurent parmi ses Qualités, chacun une fois. AA 48 l.55-65 */
export function affinerLesAtoutsAuChoix(id: string, { qualities, qualitesAuChoix, degatsSansAtout }: QualitesDuProfil, ctx: z.RefinementCtx, chemin: (string | number)[] = []): void {
  const imprimees = new Set<string>(qualities.map((q) => q.id));
  const vues = new Set<string>();
  if (degatsSansAtout === undefined ? qualitesAuChoix?.length === 1 : !qualitesAuChoix)
    ctx.addIssue({ code: 'custom', path: [...chemin, 'qualitesAuChoix'], message: `${id} : un choix veut deux Atouts, ou un Atout et les Dégâts du coup sans lui` });
  for (const [i, choix] of (qualitesAuChoix ?? []).entries()) {
    if (!imprimees.has(choix)) {
      ctx.addIssue({ code: 'custom', path: [...chemin, 'qualitesAuChoix', i], message: `${id} : l’Atout au choix « ${choix} » doit figurer parmi les Qualités de ce profil` });
    }
    if (vues.has(choix)) {
      ctx.addIssue({ code: 'custom', path: [...chemin, 'qualitesAuChoix', i], message: `${id} : l’Atout au choix « ${choix} » est répété` });
    }
    vues.add(choix);
  }
}

function affinerLesQualites(
  { id, categorie, atoutsPayants, qualitesHorsArme, traverse }: EntreeDePossessionAAffiner,
  { qualities, qualitesAuChoix }: QualitesDuProfil,
  ctx: z.RefinementCtx,
  chemin: (string | number)[] = [],
): void {
  if (categorie !== 'ammunition') {
    qualities.forEach((q, i) => {
      if ('majoration' in q) ctx.addIssue({ code: 'custom', path: [...chemin, 'qualities', i, 'majoration'], message: `${id} : seule une munition majore une qualité de l'arme (« +${q.majoration} »)` });
    });
  }
  if (categorie !== 'ammunition' && (atoutsPayants || qualitesHorsArme)) {
    ctx.addIssue({ code: 'custom', path: [...chemin, atoutsPayants ? 'atoutsPayants' : 'qualitesHorsArme'], message: `${id} : seule une munition porte des Atouts payants ou des Qualités hors de ses armes` });
  }
  if (categorie !== 'ammunition' && traverse) ctx.addIssue({ code: 'custom', path: [...chemin, 'traverse'], message: `${id} : seule une munition traverse une file` });
  atoutsPayants?.forEach((payant, i) => {
    if (!qualities.some((q) => q.id === payant)) ctx.addIssue({ code: 'custom', path: [...chemin, 'atoutsPayants', i], message: `${id} : l’Atout payant « ${payant} » doit figurer parmi les Qualités de ce profil` });
  });
  if (qualitesAuChoix === undefined) return;
  const charge: readonly string[] = chargeParDiscriminant[categorie];
  if (chemin.length && !charge.includes('qualitesAuChoix')) {
    ctx.addIssue({ code: 'custom', path: [...chemin, 'qualitesAuChoix'], message: `${id} : seuls les profils d'arme portent des Atouts au choix` });
  }
  affinerLesAtoutsAuChoix(id, { qualities, qualitesAuChoix }, ctx, chemin);
}

const doc = document(
  'trappings',
  famille,
  {
    ...profilDArmeDeCatalogueSchema.shape,
    /** Effets DÉCLENCHÉS « à la touche » portés en DONNÉE (`TriggeredEffect[]`, MÊME vocabulaire que les
     *  enchantements d'arme et les traits) : Canon à flammes nain — « 2 + DR États En flammes à chaque cible
     *  affectée » (ADE II 29 l.161). Propagé Trapping → ItemInstance → Weapon (`onHitEffects`), dispatché
     *  par `fireTriggers('onHit')` sur la cible primaire ET les cibles de la zone d'Explosion. */
    onHitEffects: effetsAToucheDeCampagne.optional(),
    /** ADE I 41 l.82 */
    atoutsPayants: z.array(idDe('quality')).min(1).optional(),
    /** ADE I 41 l.99 */
    qualitesHorsArme: listeSansCle(z.array(qualiteDObjetRefSchema).min(1)).optional(),
    /** EW 19 l.58 */
    traverse: z.literal(true).optional(),
    /** Taille TYPÉE du paquet de munitions (« 12 flèches », LDB 290) — jamais lue dans le libellé. */
    packSize: z.number().optional(),
    /** CATÉGORIE de catalogue — vocabulaire FERMÉ de `trappingCategorieSchema`, obligatoire sur toute
     *  entrée. ≠ `Weapon.type` du moteur (`src/engine/types.ts`, `'melee' | 'distance'`, persisté) et
     *  ≠ `ItemInstance.kind` : le pont est `kindOf()` (`src/engine/items/gabarit.ts`), une TRADUCTION. */
    categorie: trappingCategorieSchema,
    /** Groupe d'objet (`WeaponGroupData`) : Groupe d'arme (Base/Escrime…), famille de munition
     *  (Arc/Poudre noire…), type d'armure (Plate/Mailles…) ou catégorie d'inventaire. */
    subType: ref('weaponGroup').nullable(),
    /** ZI 44 l.53 */
    bouclierDEquipe: ref('trapping').optional(),
    /** LDB 62 l.28 */
    unarmed: z.literal(true).optional(),
    /** LDB 62 l.31 ; LDB 62 l.133 */
    improvised: z.literal(true).optional(),
    /** LDB 62 l.33-35 ; AA 52 l.3 ; ZI 49 l.49 ; AA 57 l.23 ; ADE II 12 l.16 */
    shield: z.literal(true).optional(),
    ...CHAMPS_DE_LA_FACTURE,
    /** LDB 62 l.125, l.276 */
    formesALame: refs('apparence', { sousListe: RACINE_D_APPARENCE, min: 1 }).optional(),
    /** LDB 48 l.134 ; LRCC 23 l.245 ; AA 51 l.13, l.21, l.45, AA 55 l.7, l.13, AA 56 l.9, AA 59 l.15 */
    matiere: matiereDObjetSchema.optional(),
    /** DPG 34 l.289 */
    metauxEtGemmes: listeSansCle(z.array(metalOuGemmeSchema).min(1)).optional(),
    /** ISS 10 l.33 */
    enMetal: ref('trapping').optional(),
    /** LRCC 21 l.51 ; LRCC 21 l.97-105 ; #4202 */
    effects: effetsDObjetPorte.optional(),
    /** ZI 44 l.59 */
    passifDArme: passifsDe(undefined, OBJETS_DU_PROJET).optional(),
    ...apparenceDObjetSchema.shape,
    /** #3086 D6(c), #3116 */
    rangement: ref('gardeRobe', undefined, 'emplacement').optional(),
    /** Arme INHABITUELLE (ACE 93 l.17 « Entraînement avec une arme inhabituelle ») : exige la
     *  maîtrise (`Combatant.masteredWeapons`) pour être maniée avec la Compétence du Groupe. Flag
     *  d'AUTEUR (artefacts uniques : « le couteau de lancer de Harald L'Infâme »). */
    requiresMastery: z.boolean().optional(),
    /** AA 53 l.9 ; AA 53 l.11 ; AA 57 l.46 ; AA 59 l.7 */
    manieAussi: manieAussiSchema.optional(),
    /** EER 010 l.579 ; EER 093 l.33 */
    contre: contreSchema.optional(),
    /** LDB 62 l.101 ; CRB 086 l.198 */
    reglesIgnorees: refs('regle', { min: 1 }).optional(),
    editionExclusive: z.literal(true).optional(),
    /** LDB 73 l.19/23 */
    prosthesisTraining: z.array(entrainementDeProtheseSchema).optional(),
    /** LDB 61 l.5 */
    enc: z.union([z.number(), z.literal('ND'), z.literal('Variable')]).nullable().optional(),
    /** ADE II 12 l.104-108 */
    sizeFor: sizeCategorySchema.optional(),
    /** Arbitrage #4110 (2026-11-16) */
    reserveeA: ref('groupe', undefined, DECLARABLE_PAR_UN_PORTEUR).optional(),
    /** #3045 Q4 ; EDOC 084 l.119-141 */
    groupes: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** LDB 62 l.28 ; LDB 68 l.11 ; LDB 69 l.9 ; LDB 59 l.15 ; LDB 62 l.31 ; LDB 45 l.99-105 ; MDG 48 l.109 */
    availability: z.union([availabilitySchema, z.literal('ND')]).nullable(),
    /** MUNITION : modificateur STRUCTURÉ de la Portée de l'arme de tir (`AmmoRangeMod` : `{facteur}` fraction /
     *  `{add}` mètres ±). Appliqué en combat (`porteeDeTir`) à l'arme qui tire cette munition. « Comme
     *  l'arme » = absent/null (Portée de l'arme inchangée). Sorti de `reach` (qui n'est qu'une Allonge mêlée). */
    ammoRangeMod: ammoRangeModSchema.nullable().optional(),
    /** DPG 30 l.151 */
    sousLaFlottaison: ref('localisationDeCoque').optional(),
    /** MSRC 39 l.177 */
    critiqueDeCoque: critiqueDeCoqueSchema.optional(),
    /** DPG 30 l.159-167 */
    incidentDeTir: ratesPropresSchema.nullable().optional(),
    /** LRCC 21 l.288 */
    chargeurTire: diceSpecSchema.optional(),
    localisation: z.string().nullable().optional(),
    pa: z.number().nullable().optional(),
    penalitesDePort: z.array(penaliteDePortSchema).optional(),
    /** CRB 031 l.72-83 */
    consumable: z.union([nommerNoeud(effetDeConsommation, { label: 'effets propres' }), nommerNoeud(ref('trapping'), { label: 'ceux d’un objet du catalogue' })]).optional(),
    consumableDuration: consumableDurationSchema.optional(),
    /** LDB 72 l.22-30 ; #4839 */
    dose: periodeDeDoseSchema.optional(),
    preparation: preparationSchema.optional(),
    preparations: listeCle(preparationDObjetSchema, 'id').optional(),
    /** LDB 67 l.13 ; MSR 53 l.19 */
    reutilisable: z.literal(true).optional(),
    /** CRB 038 l.17, l.23, l.27 */
    fournitureDeSoin: z.literal(true).optional(),
    /** HEPG 09 l.150 */
    doses: z.number().int().min(2).optional(),
    /** ZI 47 l.147 */
    dosesParUsage: z.number().int().min(2).optional(),
    /** TOS 21 l.23 */
    permanentAuNiemeUsage: z.number().int().min(1).optional(),
    /** DPG 26 l.31 */
    payeDuMouvement: z.literal(true).optional(),
    /** CRB 031 l.50 */
    minutesDUsage: z.number().int().positive().optional(),
    /** CRB 031 l.50, l.54 */
    joursDeGarde: z.number().int().positive().optional(),
    /** ADE II 21 l.463-466 */
    recharge: rechargeSchema.optional(),
    /** ADE II 21 l.440 */
    enMainPrincipale: z.literal(true).optional(),
    /** LDB 67 l.13 ; CRB 091 l.9 */
    roundsDeTraitement: z.number().int().min(2).optional(),
    /** Contenant (LDB 64) : capacité de rangement (« Contenu », en Enc). Sacs/sacoches/sac à dos. */
    container: contenantSchema.optional(),
    /** LDB 64 ; CRB 088 l.25-41 */
    litres: z.number().positive().optional(),
    /** VDM 10 l.165 */
    niPerGram: z.number().optional(),
    /** VDM 10 l.163-165 */
    niConsumedPerDR: z.number().optional(),
    /** LDB 62 l.28 ; LDB 68 l.11 ; LDB 45 l.99-105 ; MDG 48 l.109 ; MDG 80 l.27 */
    price: z.union([moneySchema, nommerNoeud(z.literal('ND'), { label: 'non disponible' })]).nullable(),
    /** LDB 73 l.19 ; AA 62 l.11, l.40 ; CRB 086 l.64 */
    derivedWeapon: z.union([nommerNoeud(armeDeriveeSchema, { label: 'profil propre' }), nommerNoeud(ref('trapping'), { label: 'arme du catalogue' })]).optional(),
    capabilities: itemCapabilitiesSchema.optional(),
    /** Modificateurs PASSIFS continus de l'objet (OpPassive[], MÊME vocabulaire que traits/qualités/sorts) —
     *  appliqués tant que l'objet est PORTÉ ou TENU (collecteur `passiveMods`). Ex. Bésicles → `skillMod`
     *  +20 Langue/Perception (LDB 67). */
    passive: passifsDe(undefined, OBJETS_DU_PROJET).optional(),
    /** LDB 66 l.12-14 */
    service: z.boolean().optional(),
    /** CRB 046 l.57, l.89 ; LDB 22 l.56, l.64 */
    aliment: z.literal(true).optional(),
    /** LDB 47 l.228 ; CRB 070 l.335 */
    liquide: z.literal(true).optional(),
    /** SYL 16 l.72 */
    lassitude: lassitudeDuVivreSchema.optional(),
    /** ZI 48 l.29 */
    epuisement: epuisementDArmeSchema.optional(),
    /** LDB 68 l.25, l.48 */
    licenceDeGuilde: z.literal(true).optional(),
    /** ADE II 21 l.34-36 */
    artefact: ref('artefact').optional(),
    /** Le Domaine dont l'objet tire son énergie (`contrecoup.etranger`). TT 11 l.114-120 */
    energie: ref('domain').optional(),
    /** Ce que subit qui échoue à l'étudier, en plus de l'énergie étrangère (`subirLEnergieEtudiee`). VDM 56 l.40 */
    etudeManquee: opsExecutees().optional(),
    /** HEPG 45 l.169 */
    ingredientDArtefact: z.number().int().positive().optional(),
    /** LDB 63 l.93-101 ; #4208 */
    gatedByRule: ref('regleOptionnelle').optional(),
    /** ADE3 27 l.5-34 */
    avantagesDuModele: avantagesDuModeleSchema.optional(),
    /** LDB 63 l.95 ; #4208 */
    remplace: refs('weaponGroup', { sousListe: 'armour' }).optional(),
    /** HEPG 09 l.17-21 */
    horsCommerce: z.literal(true).optional(),
    /** Lustria 85 l.7, l.15-21 */
    valeurDeRevente: valeurDeReventeSchema.optional(),
    acheteursPreferes: acheteursPreferesSchema.optional(),
    /** VDM 21 l.60-84 */
    clientele: clienteleSchema.optional(),
    /** Lustria 85 l.23-51 */
    consequences: refs('regle', { min: 1 }).optional(),
    /** VDM 75 l.40 ; MSRC 07 l.5, l.17-38 ; DSLF 124 l.30-39 */
    milieux: refs('milieu', { min: 1 }).optional(),
    /** VDM 75 l.441, l.471 */
    saturations: refs('palierDeSaturation', { min: 1 }).optional(),
    gibier: gibierSchema.optional(),
    /** MSRC 07 l.5, l.17-38 */
    saisons: z.array(saisonSchema).min(1).optional(),
    /** VDM 75 l.42 */
    difficulteDesIngredients: z.int().multipleOf(10).optional(),
    /** VDM 75 l.255 ; LDB 69 l.5-30 */
    specsSource: specsSourceDObjetSchema.optional(),
    /** ADE II 21 l.418-420 ; VDM 74 l.11-15 */
    lecture: lectureDeSortSchema.optional(),
    ecriture: ecritureDeSortSchema.optional(),
    /** Lustria 27 l.41 */
    sortsEcrits: refs('spell', { min: 1 }).optional(),
    /** VDM 76 l.21, l.54, l.76 */
    contenuDuGrimoire: contenuDuGrimoireSchema.optional(),
    /** VDM 21 l.154-166 */
    refraction: z.array(refractionDObjetSchema).min(1, 'un prisme a au moins un usage').optional(),
    /** LDB 23 l.74 ; LDB 69 l.5-30 ; CRB 093 l.5-34 */
    outillage: outillageSchema.optional(),
    /** DPG 26 l.43 */
    modsDOuvrage: z.array(modDOuvrageSchema).optional(),
    fabrication: fabricationSchema.optional(),
    /** EER 014 l.79 */
    extinction: extinctionSchema.optional(),
  },
  {
    ...metaDesChamps(profilDArmeDeCatalogueSchema, { exigees: true }),
    atoutsPayants: { label: 'Atouts payants', hint: 'Qualités de la munition que le tireur choisit avant son Test et paie d’une munition de plus par cible touchée' },
    qualitesHorsArme: { label: 'Qualités hors de ses armes', hint: 'Ce que la munition donne à une arme de sa famille qui ne la nomme pas ; présent, une telle arme la charge, sur choix seulement' },
    rangement: { label: 'Rangement', hint: 'Emplacement du corps où l’objet porté se range hors des mains' },
    traverse: { label: 'Traverse une file', hint: 'Sous la règle optionnelle « Un boulet traverse une file », la munition frappe qui se tient derrière sa cible' },
    packSize: { label: 'Taille du lot', hint: 'Nombre d’unités vendues ensemble' },
    categorie: {
      label: 'Catégorie',
      hint: 'Catégorie de catalogue : arme de mêlée, arme à distance, munition, armure ou possession',
    },
    subType: { label: 'Sous-type', inverseCodex: true, hint: 'Sous-catégorie au sein de la catégorie' },
    bouclierDEquipe: {
      label: 'Bouclier d’équipe',
      hint: 'Bouclier que tient l’allié au contact du tireur : Protectrice de ce bouclier aux deux, ni Course ni Fuite',
    },
    unarmed: {
      label: 'Est « Mains nues »',
      hint: 'Marque l’entrée « Mains nues » du catalogue — seule lue pour écarter les poings des armes tenues',
    },
    improvised: { label: 'Est l’arme improvisée', hint: 'Marque l’entrée « Arme improvisée » du catalogue' },
    shield: { label: 'Est un bouclier', hint: 'Marque une entrée de bouclier du catalogue — seule lue pour reconnaître un bouclier' },
    ...META_DE_LA_FACTURE,
    formesALame: { label: 'Formes à lame (maison)', hint: 'Celles des formes proposées qui portent une lame' },
    matiere: {
      label: 'Matière (maison)',
      hint: 'Approximation maison, sauf là où la description de l’objet la donne : ce dont il est fait — vide : non métallique',
    },
    metauxEtGemmes: { label: 'Métaux et gemmes', hint: 'Ceux qu’il contient, que cherche une rune naine ; vide : l’objet de métal est d’acier' },
    enMetal: { label: 'Version métallique', hint: 'L’objet de métal dont il a la forme, et dont il prend le profil quand un sort le change en métal' },
    effects: { label: 'Effets déclenchés', hint: 'Effets déclenchés tant que l’objet est porté ou tenu' },
    passifDArme: { label: 'Effets passifs de l’arme', hint: 'Effets continus de l’arme elle-même lors de ses attaques, distincts de ceux du porteur' },
    ...metaDesChamps(apparenceDObjetSchema, { exigees: true }),
    requiresMastery: {
      label: 'Maîtrise requise',
      hint: 'Arme inhabituelle : sans maîtrise acquise, le Test se fait sur la Caractéristique brute',
    },
    manieAussi: {
      label: 'Aussi maniée en',
      hint: 'Par Groupe d’arme dont la Spécialisation manie aussi l’arme : ses Atouts et Défauts, son DR, ses Dégâts, ses mains, à pied seulement',
    },
    contre: { label: 'Contre un Groupe', hint: 'Atouts et Dégâts de l’arme quand sa cible appartient à l’un des Groupes visés' },
    reglesIgnorees: { label: 'Règles ignorées', hint: 'Règles chiffrées dont les lignes ne s’appliquent pas à l’arme' },
    editionExclusive: { label: 'Propre à son édition', hint: 'Seule l’édition du livre source offre cet objet.' },
    prosthesisTraining: {
      label: 'Paliers d’entraînement (prothèse)',
      hint: 'Paliers d’achat qui réduisent ou lèvent la pénalité de la prothèse, dans l’ordre',
    },
    enc: { label: 'Encombrement' },
    sizeFor: {
      label: 'Taille prévue',
      hint: 'Taille pour laquelle l’objet est fait (ex. massue ogre) ; vide : une possession ordinaire, qui naît à la Taille de son porteur',
    },
    reserveeA: { label: 'Réservée à', hint: 'Groupe seul à qui une arme au choix de carrière l’offre' },
    groupes: { label: 'Groupes de l’objet', hint: 'Groupes perçus lorsque l’objet est porté ou tenu en vue' },
    availability: { label: 'Disponibilité' },
    ammoRangeMod: {
      label: 'Modificateur de portée (munition)',
      hint: 'Fraction, ou mètres ajoutés ou retranchés à la Portée de l’arme',
    },
    sousLaFlottaison: { label: 'Frappe sous la flottaison', hint: 'La munition de siège n’atteint que ce qui est dans l’eau, et touche une coque à cette Localisation sans la tirer' },
    critiqueDeCoque: { label: 'Critique de coque', hint: 'Le Coup Critique d’office qu’un tir de la munition fait à une coque, dès un DR ; vide : aucun' },
    incidentDeTir: { label: 'Ratés propres', hint: 'Remplacent l’Incident de Tir du cœur ; ceux de la munition passent avant ceux de l’arme ; vide dans une variante : ceux du cœur' },
    chargeurTire: { label: 'Chargeur tiré', hint: 'Les tirs que contient la munition se jettent au premier tir qui suit la recharge, à la place de l’Indice d’À répétition' },
    localisation: { label: 'Localisation protégée', hint: 'Zone du corps couverte par l’armure' },
    pa: { label: 'Points d’armure' },
    penalitesDePort: { label: 'Pénalités de port', hint: 'Pénalités propres à la pièce portée, en plus de celles de son type d’armure' },
    consumable: { label: 'Effets à la consommation', hint: 'Effets déclenchés à l’usage de l’objet (potion, remède…) : les siens, ou ceux d’un autre objet' },
    consumableDuration: {
      label: 'Durée de l’effet consommé',
      hint: 'Durée (minutes/heures/jours) de l’effet une fois l’objet consommé',
    },
    dose: { label: 'Dose', hint: 'Période au cours de laquelle un même buveur ne prend qu’une dose de l’objet, ou compte des doses de sa journée' },
    preparation: { label: 'Préparation par défaut', hint: 'La forme sous laquelle l’objet s’emploie d’ordinaire' },
    preparations: { label: 'Autres préparations', hint: 'Les autres formes sous lesquelles l’objet s’emploie, chacune avec ses effets, sa durée et sa Dose' },
    payeDuMouvement: { label: 'Payé du Mouvement', hint: 'L’usage prend tout le Mouvement du Tour : en combat seulement, avant d’avoir bougé' },
    fournitureDeSoin: { label: 'Fourniture de soin', hint: 'De quoi panser une plaie ou extirper un mal : sans une d’elles à portée, le Test de soin se refuse' },
    minutesDUsage: { label: 'Durée de l’usage (minutes)', hint: 'Le temps que prend l’usage : hors combat seulement, l’horloge avance d’autant' },
    joursDeGarde: { label: 'Jours de garde', hint: 'Les jours où l’objet reste bon depuis qu’il est fait ; passé ce terme, il ne s’emploie plus' },
    reutilisable: { label: 'Réutilisable', hint: 'L’usage ne consomme pas l’objet : il reste à son porteur (outil, nécessaire)' },
    doses: { label: 'Doses', hint: 'Les usages que contient une unité : elle s’épuise à la dernière' },
    dosesParUsage: { label: 'Doses par usage', hint: 'Les doses que prend l’usage par défaut ; une par défaut' },
    permanentAuNiemeUsage: { label: 'Permanent au n-ième usage', hint: 'À partir de cet usage par le même personnage, les effets de l’usage par défaut ne passent plus' },
    enMainPrincipale: { label: 'Tenu en main principale', hint: 'L’objet n’agit que tenu en main principale' },
    recharge: { label: 'Recharge', hint: 'Usages de l’objet par période, comptés sur chaque exemplaire : l’usage ne le consomme pas' },
    roundsDeTraitement: { label: 'Durée du traitement (Rounds)', hint: 'Le Test de soin se joue au dernier de ces Rounds, chacun coûtant l’Action du soigneur ; absent : un Round' },
    container: { label: 'Capacité de contenant', hint: 'Quantité que l’objet peut ranger' },
    litres: { label: 'Contenance en litres', hint: 'Ce que l’objet tient de liquide' },
    niPerGram: {
      label: 'NI par gramme',
      hint: 'Niveau d’Incantation qu’un gramme de la matière apporte à un Test d’Incantation/Focalisation (malepierre)',
    },
    niConsumedPerDR: { label: 'NI consommé par DR', hint: 'Réserve de NI consommée par point de DR bonus accordé' },
    price: {
      label: 'Prix',
      hint: 'Montant en or / argent / cuivre ; « ND » = hors du commerce ordinaire ; vide = le livre n’imprime rien',
    },
    derivedWeapon: {
      label: 'Arme dérivée',
      hint: 'L’arme que l’objet est aussi : celle d’une prothèse portée, ou celle de mêlée d’une arme à distance tenue',
    },
    capabilities: { label: 'Capacités mécaniques (liste fermée)' },
    passive: { label: 'Effets passifs' },
    service: {
      label: 'Objet-service',
      hint: 'Marque un tarif de service (chambre, écurie…), pas un objet possédable',
    },
    aliment: { label: 'Aliment vendu au marché' },
    liquide: { label: 'Liquide', hint: 'Une boisson, une potion, un poison ou une huile : ce que vise un sort sur un liquide' },
    lassitude: { label: 'Lassitude', hint: 'Mangé seul trop de jours de suite, ce vivre peut rendre malade' },
    epuisement: { label: 'Épuisement à l’usage', hint: 'Le dé jeté en secret après chaque attaque : dès qu’il échoit, l’arme perd ses effets à la touche et se brise à l’attaque suivante' },
    licenceDeGuilde: {
      label: 'Licence de Guilde identifiée',
      hint: 'Licence dont la Guilde émettrice est identifiée',
    },
    energie: { label: 'Domaine de son énergie', hint: 'Ce que risque qui la manie sans être des siens' },
    artefact: { label: 'Genre d’artefact magique', inverseCodex: true, hint: 'Présent : l’objet est magique de naissance, de ce genre' },
    etudeManquee: { label: 'Étude manquée', hint: 'Ce que subit qui échoue à tester l’objet magique' },
    ingredientDArtefact: { label: 'Ingrédient d’artefact', hint: 'Les crans dont une unité allège le Savoir (Magie) d’une séance d’artefact' },
    gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : l’objet n’est en vente que si cette règle optionnelle est active' },
    horsCommerce: { label: 'Jamais en vente', hint: 'Ni en stock, ni sur commande : seul le stock garanti d’un marchand le tient. Son artisanat suit sa Disponibilité' },
    clientele: { label: 'Clientèle', hint: 'À qui l’artisan le vend à son prix, une fois l’acheteur trouvé' },
    valeurDeRevente: { label: 'Valeur de revente', hint: 'Le prix est le montant que paie le premier acheteur avant Marchandage' },
    acheteursPreferes: { label: 'Acheteurs préférés', hint: 'Ceux qui le paient plusieurs fois sa valeur' },
    consequences: { label: 'Conséquences du pillage', hint: 'Les règles que déclenche la prise de l’objet sur un site fouillé' },
    saturations: { label: 'Saturation du lieu', hint: 'Les paliers de Saturation où se récoltent les ingrédients de la potion' },
    milieux: { label: 'Emplacement', inverseCodex: true, hint: 'Les milieux où pousse l’herbe, où se récoltent les ingrédients de la potion, ou où vit le gibier' },
    gibier: { label: 'Gibier', hint: 'L’animal qu’un chasseur peut viser et dépecer' },
    saisons: { label: 'Saisons', hint: 'Les saisons où l’herbe se récolte ; hors saison, sa Disponibilité baisse d’un cran' },
    difficulteDesIngredients: { label: 'Difficulté des ingrédients', hint: 'Le modificateur du Test de Savoir (Herbes) qui réunit les ingrédients d’une cuvée' },
    specsSource: { label: 'Registre de spécialisations', hint: 'Les entrées que désigne la spécialisation de l’objet' },
    avantagesDuModele: { label: 'Avantages du modèle', hint: 'Ce que ce modèle de casque apporte à qui le porte, visière fermée' },
    sortsEcrits: { label: 'Sorts du livre', hint: 'Ceux que contient tout exemplaire de ce grimoire' },
    contenuDuGrimoire: { label: 'Contenu du grimoire', hint: 'Le fonds et le nombre des Sorts que contient chaque exemplaire, tirés à sa naissance' },
    lecture: { label: 'Lecture du Sort', hint: 'Le Test qui lance le Sort que l’objet porte, ou aucun ; le Sort lancé détruit l’objet, ou dépense sa recharge' },
    refraction: { label: 'Prisme de pouvoir', hint: 'Ses usages, une fois posé au lieu : chacun un Test étendu' },
    ecriture: { label: 'Écriture en cours de partie', hint: 'Le Test étendu qui prépare l’objet ; lancer ensuite son Sort l’y inscrit' },
    outillage: { label: 'Outillage', hint: 'Les outils ou l’atelier qu’exige la fabrication d’un ouvrage, et les Métiers qu’ils servent' },
    extinction: { label: 'Éteint un feu de coque', hint: 'Le Test qui l’emploie à bord, ce qu’il ôte à l’intensité et ses usages, comptés sur réussite' },
    modsDOuvrage: { label: 'Modificateurs des ouvrages', hint: 'Ce que l’objet, au sac de l’artisan ou posé dans la scène, ajoute aux Tests étendus de ses ouvrages ; le meilleur seul compte' },
    fabrication: { label: 'Fabrication', hint: 'Ce que l’objet demande à qui le fait : composant essentiel, Métiers, DR, objet ordinaire' },
    remplace: {
      label: 'Types d’armure remplacés',
      hint: 'Quand sa règle est active, cette armure remplace en vente les pièces de ces types',
    },
  },
  {
    codex: { keys: ['trappings'] },
    edit: { dataset: 'trappings' },
  },
  // `categorie` : univers des sources `weaponsMelee`/`weaponsRanged` (`grammaire/sourcesDeSpecs.ts`).
  // `service` : marqueur de la sous-liste `INSTANCIABLE_PAR_ID` (`grammaire/sousListes.ts`) ; `difficulteDesIngredients` : univers de la source `potions`.
  {
    exiges: ['source', 'accord'],
    variantes: VARIANT_RESOLVED_FIELDS,
    espace: {
      discriminant: ['categorie', 'subType'],
      champDeCharge: 'categorie',
      chargeParDiscriminant,
      requisesParDiscriminant: { melee: [], distance: [] },
      marqueurs: ['service', 'licenceDeGuilde', 'difficulteDesIngredients'],
    },
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const estGroupeDeSiege = lireLesGroupesDeSiege(lire);
        const { refusDeLEntree } = lire.catalogue('weaponGroup');
        const cat = lire.catalogueLu('table', 'trapping');
        return (v, ctx) => {
          const e = v as EntreeDePossessionAAffiner;
          const formes = [{ categorie: e.categorie, subType: e.subType, chemin: [] as (string | number)[] }, ...(e.variants ?? []).flatMap((variante, i) =>
            variante.categorie === undefined && variante.subType === undefined ? [] : [{
              categorie: variante.categorie ?? e.categorie,
              subType: variante.subType !== undefined ? variante.subType : e.subType,
              chemin: ['variants', i],
            }])];
          for (const { categorie, subType, chemin } of formes) {
            if (subType && estGroupeDeSiege(subType.id)) {
              ctx.addIssue({ code: 'custom', path: [...chemin, 'subType', 'id'], message: `${e.id} : un engin de siège a son propre catalogue` });
            }
            if (categorie !== 'armor') continue;
            const refus = subType === null ? 'aucun type d’armure' : refusDeLEntree('armour', subType);
            if (refus !== null) ctx.addIssue({ code: 'custom', path: [...chemin, 'subType'], message: `${e.id} : une armure porte un type d'armure — ${refus}` });
          }
          const effetsDesignes = ({ consumable }: Pick<EntreeDePossessionAAffiner, 'consumable'>) =>
            (consumable && 'id' in consumable ? entreeDe('trappings', consumable.id, cat())?.consumable : undefined);
          if (!e.specsSource && litLArgumentDeLInstance([v, ...[e, ...(e.variants ?? [])].map(effetsDesignes)]))
            ctx.addIssue({ code: 'custom', path: ['specsSource'], message: `${e.id} : un effet lit la spécialisation de l’exemplaire (${ARG_TEMPLATE}) ; l’objet déclare sa « specsSource ».` });
          // Le TYPE est la matière ; la SILHOUETTE est sa forme, racine du catalogue des apparences (#2948).
          if (e.shape === undefined && formes.some(({ categorie }) => categorie === 'armor'))
            ctx.addIssue({ code: 'custom', path: ['shape'], message: `${e.id} : une armure porte sa forme (\`shape\`, racine de apparences.json)` });
          const lecture = e.lecture;
          if (lecture?.spell && lecture.spells)
            ctx.addIssue({ code: 'custom', path: ['lecture', 'spells'], message: `${e.id} : l'objet lance un Sort (\`spell\`) ou l'un des siens (\`spells\`), jamais les deux` });
          if (lecture && ('famille' in lecture || lecture.spell || lecture.spells ? e.specsSource !== undefined : e.specsSource !== 'sorts'))
            ctx.addIssue({ code: 'custom', path: ['lecture'], message: `${e.id} : l'objet qui lance un Sort le tient de sa fiche (\`lecture.spell\`, \`lecture.spells\`) ou de sa spécialisation (\`specsSource\` « sorts »), jamais des deux` });
          if (e.ecriture && !e.lecture)
            ctx.addIssue({ code: 'custom', path: ['ecriture'], message: `${e.id} : un objet s’écrit quand il se lit (\`lecture\`)` });
          for (const champ of ['sousLaFlottaison', 'critiqueDeCoque'] as const) if (e[champ] !== undefined && e.categorie !== 'ammunition')
            ctx.addIssue({ code: 'custom', path: [champ], message: `${e.id} : seule une munition porte ce champ` });
          if ([e, ...(e.variants ?? [])].some((v) => v.incidentDeTir) && e.categorie !== 'ammunition' && e.categorie !== 'distance')
            ctx.addIssue({ code: 'custom', path: ['incidentDeTir'], message: `${e.id} : seule une arme à distance ou une munition porte ce champ` });
          affinerLesQualites(e, e, ctx);
          e.variants?.forEach((variante, i) => affinerLesQualites({ ...e, categorie: variante.categorie ?? e.categorie }, {
            qualities: variante.qualities ?? e.qualities,
            qualitesAuChoix: variante.qualitesAuChoix ?? e.qualitesAuChoix,
          }, ctx, ['variants', i]));
          // ADE3 27 l.21-28
          const usure = entreeDe('effectTables', e.avantagesDuModele?.usure?.table.id, cat());
          if (usure?.entries.some((r) => !issueDUsureSchema.safeParse(r.id).success))
            ctx.addIssue({ code: 'custom', path: ['avantagesDuModele', 'usure'], message: `${e.id} : une rangée de « ${usure.id} » n’est pas une issue d’usure (${issueDUsureSchema.options.join(', ')})` });
          if (e.gibier && (!e.milieux || e.consumable))
            ctx.addIssue({ code: 'custom', path: ['gibier'], message: `${e.id} : un gibier vit dans un milieu (\`milieux\`), et son seul usage est son dépeçage (sans \`consumable\`)` });
          // #6723
          for (const [forme, chemin] of [[e, []], ...(e.variants ?? []).map((variante, i) => [{ ...e, ...variante }, ['variants', i]] as const)] as const) {
            const designes = effetsDesignes(forme);
            if (forme.consumable && 'id' in forme.consumable && !(designes && 'kind' in designes))
              ctx.addIssue({ code: 'custom', path: [...chemin, 'consumable'], message: `${e.id} : l’objet désigné porte lui-même ses effets` });
            for (const usage of [forme, ...(forme.preparations ?? [])]) if (usage.consumable && usage.consumableDuration === undefined)
              for (const message of portesSansDuree(usage === forme ? designes ?? usage.consumable : usage.consumable)) ctx.addIssue({ code: 'custom', path: [...chemin, 'consumable'], message: `${e.id} : ${message}` });
            if (forme.preparations && (!forme.preparation || forme.preparations.some((p) => p.id === forme.preparation || (p.consumable && !forme.consumable))))
              ctx.addIssue({ code: 'custom', path: ['preparations'], message: `${e.id} : d'autres préparations exigent la première (\`preparation\`), que la liste ne répète pas, et un usage par défaut (\`consumable\`) quand l’une a le sien` });
          }
          const remplaceHorsDArmure = (r: unknown, categorie: string | undefined) => r !== undefined && (e.gatedByRule === undefined || categorie !== 'armor');
          if (remplaceHorsDArmure(e.remplace, e.categorie) || e.variants?.some((v) => remplaceHorsDArmure(v.remplace, v.categorie ?? e.categorie)))
            ctx.addIssue({ code: 'custom', path: ['remplace'], message: `${e.id} : seule une armure gardée par une règle optionnelle (\`gatedByRule\`) remplace des types d'armure` });
        };
      }),
  },
);

export const schema = doc.schema;
/** @internal */
export const entree = doc.entree;
/** L’entrée scellée d’une possession dans les portées de son projet. */
export const entreeEmbarquee = doc.entreeEmbarquee;
export const meta = doc.meta;

export const exposition = doc.exposition;
