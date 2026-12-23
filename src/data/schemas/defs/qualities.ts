import { INDICE_TEMPLATE, litLIndiceDeLInstance } from '../../../engine/indiceDeLInstance';
import { nommerChamps } from '../grammaire/meta';
/** LDB 62-63 ; AA ; MDG */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { passifsDe, triggeredEffectSchema } from '../grammaire/mecanique';
import { contreSchema } from '../grammaire/reference';
import { enumNomme, pointageDeLArmeSchema, sangleDeBouclierSchema } from '../grammaire/valeurs';
import { affinerAvecCatalogues, refs } from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';


export const file = 'qualities.json';
export const famille = 'entite';
export const VARIANT_RESOLVED_FIELDS = ['source', 'descRef', 'subType', 'capabilities', 'passive', 'effects'] as const;

/** LDB 60, LDB 62–63 */
export const qualityCapabilitiesSchema = nommerChamps(z.strictObject({
  /** Rapide : pré-emption d'initiative, −10 à la parade adverse non Rapide. */
  fastStrike: z.boolean().optional(),
  /** Lente : frappe en dernier. */
  slowStrike: z.boolean().optional(),
  /** Dangereuse : Maladresse sur tout Test raté incluant un 9. */
  fumbleOn9: z.boolean().optional(),
  /** Chiffres de Maladresse (dizaines OU unités). AA 08 l.542 */
  fumbleDigits: z.array(z.number()).optional(),
  /** Perturbante : repousse au lieu de blesser. */
  pushback: z.boolean().optional(),
  /** Piège-lame : ce qui suit le choix de piéger une lame sur un Critique défensif. LDB 62 l.280 ; CRB 086 l.270-272 */
  piegeALame: enumNomme({ opposeDeForce: 'Test opposé de Force', arrachement: 'lame arrachée sans Test' }).optional(),
  /** CRB 086 l.246 */
  parade: z.boolean().optional(),
  /** Taille : endommage l'armure ou le bouclier frappé. */
  damagesArmour: z.boolean().optional(),
  /** Poudre noire / Explosion : Incident de Tir et terreur (Nerveux). */
  firearm: z.boolean().optional(),
  /** Pistolet : tir au contact. */
  canFireWhileEngaged: z.boolean().optional(),
  /** CRB 086 l.254 */
  sansModificateurDePorteeAuContact: z.boolean().optional(),
  /** LSS 32 l.43 */
  sansPenaliteDePortee: z.boolean().optional(),
  /** DPG 25 l.64 ; DPG 27 l.58 ; ADE I 08 l.99 */
  incidentDeTir: enumNomme({ doublePair: 'un double pair', doubleZero: '00 seulement', chaqueTir: 'chaque tir, réussi ou non', auLoin: 'toute Maladresse au-delà de la Portée moyenne' }).optional(),
  /** DPG 24 l.19 */
  explosionDeSalve: z.boolean().optional(),
  /** DPG 27 l.133 */
  pointage: pointageDeLArmeSchema.optional(),
  /** DPG 27 l.54 */
  sansObservateur: z.number().int().optional(),
  /** CRB 086 l.304 */
  critiqueAuPlusBas: z.boolean().optional(),
  /** À Répétition : chargeur (Indice). */
  magazine: z.boolean().optional(),
  /** Salve : chargeur (Indice), pénalité de chaque tir suivant du Round. */
  salvo: z.number().optional(),
  /** Tir de zone : nuage de projectiles (Indice). */
  areaFire: z.boolean().optional(),
  /** À Explosion : l'Indice chiffre le rayon ou le diamètre de l'aire autour du point visé. LDB 62 l.254 ; CRB 086 l.212 */
  explosion: enumNomme({ radius: 'rayon', diameter: 'diamètre' }).optional(),
  /** CRB 086 l.212 */
  sansOpposition: z.boolean().optional(),
  /** Arme d'équipe : sous-effectif (Indice), pénalité par Défaut redoublé. */
  crewedTeam: z.number().optional(),
  /** Protectrice : Indice PA en opposant. */
  parryAP: z.boolean().optional(),
  /** CRB 087 l.32-40 */
  paDeBouclier: z.boolean().optional(),
  /** CRB 087 l.38 */
  sangle: sangleDeBouclierSchema.optional(),
  /** LDB 62 l.240 ; CRB 086 l.218-220 ; CRB 087 l.34 */
  bonusDOpposition: z.boolean().optional(),
  /** LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
  penalitesDePort: enumNomme({ reduitesDUnNiveau: 'réduites d’un niveau', doublees: 'doublées' }).optional(),
  /** Léger −1 / Volumineux +1 Encombrement. LDB 60 */
  encDelta: z.number().optional(),
  /** LDB 60 l.62 ; CRB 084 l.39 */
  encPorteeUn: z.boolean().optional(),
  /** HEPG 09 l.74 */
  encTransporteMin: z.number().int().min(0).optional(),
  /** HEPG 09 l.76, l.89 */
  facteurDePrix: z.number().positive().optional(),
  /** HEPG 09 l.80-85 */
  resisteAuxDegats: refs('damageType', { min: 1 }).optional(),
  /** LDB 60 l.62 ; LDB 61 l.38-39 */
  fatigueDuVoyageDoublee: z.boolean().optional(),
  /** Flexible : superposition sous une couche non Flexible. LDB 63 */
  layerable: z.boolean().optional(),
  /** LDB 63 l.86 */
  apIgnoredOnEven: z.boolean().optional(),
  /** CRB 087 l.48 ; CRB 036 l.19 */
  apIgnoredOnEvenLocation: z.boolean().optional(),
  /** LDB 63 l.86 */
  apIgnoredOnCrit: z.boolean().optional(),
  /** Points faibles : PA ignorés sur Critique Empaleuse. */
  apIgnoredOnImpaleCrit: z.boolean().optional(),
  /** Siège : double les Dégâts aux structures, outrepasse Résistant/Impénétrable. ADE II 8 */
  siege: z.boolean().optional(),
  /** Bélier : la pièce n'endommage QUE les portes, lu par `engine/structures`. ADE II 8 l.249 */
  ram: z.boolean().optional(),
  /** Incassable : insensible aux dégâts et à la destruction. */
  unbreakable: z.boolean().optional(),
  /** Attaques magiques, lues par `isMagicWeapon`. LRCC 21 l.19 ; LDB 85 l.134 */
  magic: z.boolean().optional(),
  /** Objet magique, lu par `estQualiteMagique` ; ses attaques sont magiques. ADE II 04 l.214 ; VDM 12 l.788 */
  objetMagique: z.boolean().optional(),
  /** LDB 60 l.26 ; LDB 60 l.30 */
  repetable: z.boolean().optional(),
  /** Retirée quand on Retient ses coups. AA 07 l.61 */
  withheldOnRestraint: z.boolean().optional(),
  /** Préséance : cette qualité l'emporte sur les `beats` présentes (Imprécise > Précise, Lente > Rapide). */
  beats: refs('quality').optional(),
}), {
  fastStrike: { label: 'Frappe rapide' },
  slowStrike: { label: 'Frappe lente' },
  fumbleOn9: { label: 'Maladresse sur un 9' },
  fumbleDigits: { label: 'Chiffres de maladresse' },
  pushback: { label: 'Repousse' },
  piegeALame: { label: 'Piège-lame', hint: 'Ce que fait le choix de piéger la lame : un Test opposé de Force, ou l’arracher sans Test' },
  parade: { label: 'Parade', hint: 'Arme de parade du combat à deux armes' },
  damagesArmour: { label: 'Dommages à l’armure' },
  firearm: { label: 'Arme à feu' },
  canFireWhileEngaged: { label: 'Tir au contact' },
  sansModificateurDePorteeAuContact: { label: 'Sans modificateur de portée au contact', hint: 'Au contact de la cible, le tir n’emploie pas le modificateur de sa bande de portée' },
  sansPenaliteDePortee: { label: 'Sans pénalité de portée', hint: 'Le tir ne subit pas la pénalité de sa bande de portée' },
  incidentDeTir: { label: 'Incident de Tir sur', hint: 'Les jets qui causent un Incident de Tir, à la place de ceux du Tableau des Oups !' },
  pointage: { label: 'Pointage', hint: 'Le Test qui pointe l’arme avant chaque tir : raté, il pénalise le tir' },
  explosionDeSalve: { label: 'Explosion de toute la Salve', hint: 'Sous une table de l’Incident de Tir, un Incident sur 00 inflige autant de touches que la Salve restante, une au moins' },
  sansObservateur: { label: 'Modificateur sans observateur', hint: 'Ce que perd le tir quand aucun allié hors des servants ne voit la cible' },
  critiqueAuPlusBas: { label: 'Critique au plus bas', hint: 'La Blessure critique infligée par l’arme se tire deux fois, le résultat le plus bas gardé' },
  magazine: { label: 'Chargeur' },
  salvo: { label: 'Salve', hint: 'Pénalité de chaque tir suivant du Round' },
  areaFire: { label: 'Tir de zone' },
  explosion: { label: 'Explosion', hint: 'Ce que l’Indice chiffre de l’aire : son rayon ou son diamètre' },
  sansOpposition: { label: 'Sans opposition', hint: 'L’attaque de l’arme n’offre aucun mode de défense' },
  crewedTeam: { label: 'Équipe de servants', hint: 'Pénalité par Défaut redoublé du sous-effectif' },
  parryAP: { label: 'Armure de parade' },
  sangle: { label: 'Port sanglé du bouclier' },
  paDeBouclier: { label: 'Bouclier', hint: 'L’Indice compte en PA, +1 DR en opposant, une seule fois' },
  bonusDOpposition: { label: '+1 DR en opposant', hint: 'Arme tenue : +1 DR au Test de Corps à corps qui oppose une attaque, une seule fois' },
  penalitesDePort: { label: 'Pénalités de port de l’armure' },
  encDelta: { label: 'Variation d’Encombrement' },
  encPorteeUn: { label: 'Encombrement 1 même portée' },
  encTransporteMin: { label: 'Encombrement transporté minimal', hint: 'Encombrement au moins compté quand la pièce n’est pas portée' },
  facteurDePrix: { label: 'Facteur de prix', hint: 'Multiplie le prix de l’objet, en plus de ses Atouts et Défauts de Fabrication' },
  resisteAuxDegats: { label: 'Résiste aux Dégâts de type', hint: 'Contre ces Types, la pièce n’est jamais ignorée, ses PA sont doublés et l’État de ce Type n’est pas infligé à la Localisation couverte' },
  fatigueDuVoyageDoublee: { label: 'Fatigue du voyage doublée', hint: 'Portée, la pièce double les États Exténué de la Fatigue du voyage due à l’Encombrement' },
  layerable: { label: 'Superposable' },
  apIgnoredOnEven: { label: 'Armure ignorée sur un résultat pair' },
  apIgnoredOnEvenLocation: { label: 'Armure ignorée sur une Localisation paire', hint: 'Le numéro de Localisation, jet pour toucher inversé, est pair' },
  apIgnoredOnCrit: { label: 'Armure ignorée sur un Coup Critique' },
  apIgnoredOnImpaleCrit: { label: 'Armure ignorée sur un critique d’empalement' },
  siege: { label: 'Siège' },
  ram: { label: 'Éperonnage' },
  unbreakable: { label: 'Incassable' },
  magic: { label: 'Attaques magiques' },
  objetMagique: { label: 'Objet magique' },
  repetable: { label: 'Peut être pris plusieurs fois' },
  withheldOnRestraint: { label: 'Neutralisé pendant la retenue' },
  beats: { label: 'Qualités supplantées' },
});

export type QualityCapabilities = z.output<typeof qualityCapabilitiesSchema>;

const doc = document(
  'qualities',
  famille,
  {
    /** LDB 60 l.9/l.40 ; LDB 62 l.217/l.309 ; LDB 63 l.68/l.80 */
    polarite: z.enum(['atout', 'defaut']),
    /** Id de `qualitySubtypes.json` ; `null` = aucun sous-type. */
    subType: z.enum(['arme', 'armure', 'objet']).nullable(),
    effects: z.array(triggeredEffectSchema).optional(),
    passive: passifsDe().optional(),
    capabilities: qualityCapabilitiesSchema.optional(),
    /** EER 010 l.539 */
    contre: contreSchema.optional(),
    /** LDB 60 l.28 ; AA 08 l.87 ; LDB 62 l.66 */
    indice: nommerChamps(z.strictObject({ label: z.string(), unite: z.string().optional() }), { label: { label: 'Libellé' }, unite: { label: 'Unité' } }).optional(),
    /** LDB 60 l.24 ; LDB 60 l.52 — marqueur de la sous-liste lue par `defs/apparences.ts`. */
    aspect: z.literal(true).optional(),
  },
  {
    polarite: { label: 'Polarité', hint: 'Atout ou Défaut' },
    subType: { label: 'Sous-type', hint: 'Arme, armure ou objet' },
    effects: { label: 'Effets déclenchés' },
    passive: { label: 'Effets passifs' },
    capabilities: { label: 'Capacités mécaniques (liste fermée)' },
    contre: { label: 'Contre un Groupe', hint: 'Atouts et Dégâts de l’arme quand sa cible appartient à l’un des Groupes visés' },
    indice: {
      label: 'Qualité indicée',
      hint: 'Descripteur : la Qualité est notée (valeur sur l’instance), avec son libellé affiché',
    },
    aspect: { label: 'Qualité d’aspect', hint: 'La Qualité se voit sur l’objet : une apparence peut naître d’elle' },
  },
  {
    codex: { keys: ['qualities'] },
    edit: { dataset: 'qualities' },
  },
  {
    exiges: ['desc', 'source'], variantes: VARIANT_RESOLVED_FIELDS, espace: { marqueurs: ['aspect'] },
    // MyEdO/game#6968
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const cat = lire.catalogueLu('book');
        return (v, ctx) => {
          const variants = (v as { variants?: readonly { when?: { coeur?: string } }[] }).variants;
          if (!v.indice && litLIndiceDeLInstance([v.effects, variants]))
            ctx.addIssue({ code: 'custom', path: ['indice'], message: `Qualité « ${v.id} » : un effet lit l’Indice de l’instance (${INDICE_TEMPLATE}) ; la Qualité déclare son « indice ».` });
          // Clément, #1816, 2026-09-18 : « Le livre v5 remplace le LDB v4 si on choisi cette édition. »
          if (entreeDe('books', (v.source as { book: string }).book, cat())?.coeur === '4e' && !variants?.some((x) => x.when?.coeur === '5e'))
            ctx.addIssue({ code: 'custom', path: ['variants'], message: `Qualité « ${v.id} » du cœur 4e : sa variante du cœur 5e dit sa forme au CRB.` });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
export const cles = doc.cles;
