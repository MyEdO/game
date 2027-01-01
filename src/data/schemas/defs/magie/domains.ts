import { nommerChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable, type ContexteProse } from '../../grammaire/prose';
/** LDB 48. */
import { z } from 'zod';
import { couleurHexSchema, signeDeVoieSchema } from '../../grammaire/valeurs/apparence';
import { enumNomme, environnementDeSceneSchema } from '../../grammaire/valeurs/enums';
import { matiereDArmureSchema } from '../../grammaire/valeurs/armure';
import { emblemeSchema } from '../../grammaire/valeurs/objets';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { castingKindSchema } from '../../grammaire/valeurs/incantation';
import { document } from '../../grammaire/document';
import { effetDeclencheHorsSourcesSchema } from '../../grammaire/mecanique/usages';
import { flowTestSchema } from '../../grammaire/mecanique/tests';
import { composantDuDomaineSchema } from '../../grammaire/incantation';
import { presentationDuChoixSchema } from '../../grammaire/presentation';
import { idDe, ref, refOuSpec, refs } from '../../grammaire/ref';
import { contrecoupSchema, foulePorteeSchema, surincantationHorsDuSortSchema, surmenageSchema, ventsAffaiblisSchema } from '../../grammaire/sort';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

/** Clé de rôle d'une table déclarée par un Domaine (`tables`), visée par `domainTable` d'une rangée de miscast. VDM 10 l.239. */
export const cleDeTableDuDomaineSchema = enumNomme({ arcaneMark: 'Marques Arcaniques' });

export const file = 'domains.json';
export const famille = 'entite';

/** Le passage qui porte un modificateur du Vent ou son annulation : adressé au livre, ou écrit ici. */
const PROSE: ContexteProse = { type: 'domains', exigeProse: true };

/** LDB 48. */
export const missileBypassSchema = enumNomme({ metal: 'PA métalliques', nonMagic: 'PA non magiques' });

/** VDM 22-27 ; VDM 11. */
export const domainCircumstanceSchema = enumNomme({
  'feu-proche': 'Proche d’un feu',
  'volcan-actif': 'Volcan actif',
  'ville-en-flammes': 'Ville en flammes',
  charnier: 'Charnier',
  'lieu-de-massacre': 'Lieu de massacre',
  'lieu-sans-mort': 'Lieu sans mort',
  'eau-abondante': 'Eau abondante',
  'milieu-sec': 'Milieu sec',
  'mois-sommerzeit': 'Mois de Sommerzeit',
  'mois-vorgeheim': 'Mois de Vorgeheim',
  'mois-ulriczeit': 'Mois d’Ulriczeit',
  'mois-vorhexen': 'Mois de Vorhexen',
  tour: 'Au sommet d’une tour',
  'colline-elevee': 'Colline élevée',
  'sommet-de-montagne': 'Sommet de montagne',
  'en-vol': 'En vol',
  'voyage-vers-equateur': 'Voyage vers l’équateur',
  'metaux-abondants': 'Métaux abondants',
  'temps-orageux': 'Temps orageux',
  'temps-brumeux': 'Temps brumeux',
  'temps-ensoleille': 'Temps ensoleillé',
  'brise-legere': 'Brise légère',
  ville: 'Ville',
  cite: 'Cité',
  'pleine-nature': 'Pleine nature',
  'region-reculee': 'Région reculée',
  middenheim: 'Middenheim',
  'assistance-chantee': 'Assistance chantée d’un tiers',
});

/** Champs qu'une variante de `domains.json` republie (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`). CRB 070 l.71 ; CRB 071 l.9, l.143, l.219, l.295 ; CRB 072 l.9-11, l.81 */
const VARIANT_RESOLVED_FIELDS = ['castBonus', 'environmentBonus', 'casterOps', 'effects', 'windModifiers', 'composant', 'contrecoup'] as const;

const doc = document(
  'domains',
  famille,
  {

    ventDeMagie: z.string().optional(),
    /** LDB 49 l.5-7 ; LDB 50 l.43 ; LRCC 23 l.283, l.415 ; ADE II 16 l.25 ; CRB 070 l.99 ; CRB 072 l.81 */
    focalisation: refs('domain', { min: 1 }).optional(),
    /** HEPG 38 l.9 */
    plafondDeFocalisation: refs('domain', { min: 1 }).optional(),
    /** HEPG 38 l.7 */
    ventsAffaiblis: ventsAffaiblisSchema.optional(),
    /** HEPG 39 l.7 */
    sansComposant: z.literal(true).optional(),
    /** HEPG 39 l.11-15 ; HEPG 41 l.21 */
    surmenage: surmenageSchema.optional(),
    /** LDB 46 l.153-155 ; HEPG 41 l.11 */
    armureIgnoree: z.array(matiereDArmureSchema).min(1).optional(),
    /** #3771 */
    couleur: couleurHexSchema.optional(),
    signe: signeDeVoieSchema.optional(),
    /** Le signe du Domaine sur son écu. MyEdO/game#6587 */
    embleme: emblemeSchema.optional(),
    /** Ce que montre l'écran où un joueur le choisit (`presentationDuChoix`, `src/hote/presentation.ts`). MyEdO/game#6587 */
    presentation: presentationDuChoixSchema.optional(),
    /** #7946 */
    foundry: z.string().min(1).optional(),
    /** #3771 */
    rendu: ref('rendu').optional(),

    /** LDB 47 l.505 */
    arcane: ref('breathType').optional(),
    /** ADE II 13 l.20. */
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
    /** VDM 10 l.192 ; LDB 50. */
    dark: z.boolean().optional(),
    /** VDM 73 l.9-13 */
    famille: castingKindSchema.optional(),
    /** LRCC 23 l.105 ; VDM 98 l.39. MyEdO/game#5868 */
    extraSpells: refs('spell', { min: 1 }).optional(),
    /** LDB 50 l.9 ; EDOC 105 l.28 */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** VDM 82 l.23-30 */
    familiers: refs('creature', { min: 1 }).optional(),
    /** VDM 83 l.25-27, l.102-126 */
    empreinte: ref('talent').optional(),
    /** VDM 10 l.239. */
    tables: z.partialRecord(cleDeTableDuDomaineSchema, idDe('table', 'tiree')).optional(),

    effects: z.array(effetDeclencheHorsSourcesSchema).optional(),

    missile: nommerChamps(z.strictObject({ bypass: missileBypassSchema, bonusFromBypass: z.boolean().optional() }), { bypass: { label: 'armure ignorée' }, bonusFromBypass: { label: 'bonus tiré de l’armure ignorée' } }).optional(),
    /** Ops appliquées AU LANCEUR après une incantation réussie. */
    casterOps: opsExecutees().optional(),

    /** LDB 48 l.201 ; TT 11 l.21-22 */
    castBonus: foulePorteeSchema.optional(),
    /** TT 11 l.17 */
    sortsSansDomaine: z.literal(true).optional(),
    /** TT 11 l.124 */
    surincantation: surincantationHorsDuSortSchema.optional(),

    /** LDB 48 l.686 ; CRB 070 l.71, l.95-109 */
    environmentBonus: nommerChamps(z.strictObject({
      environments: z.array(environnementDeSceneSchema),
      mod: z.number().optional(),
      donne: enumNomme({ avantage: 'Avantage' }).optional(),
      tests: z.array(enumNomme({ incantation: 'Incantation', focalisation: 'Focalisation' })).min(1).optional(),
    }), {
      environments: { label: 'environnements' },
      mod: { label: 'modificateur' },
      donne: { label: 'don' },
      tests: { label: 'Tests', hint: 'Absent : l’Incantation et la Focalisation' },
    }).superRefine((b, ctx) => {
      if ((b.mod === undefined) === (b.donne === undefined)) ctx.addIssue({ code: 'custom', path: ['donne'], message: 'Le lieu d’un Vent donne un modificateur OU un Avantage, exactement l’un des deux.' });
      if (b.mod !== undefined && !b.environments.length) ctx.addIssue({ code: 'custom', path: ['environments'], message: 'Un modificateur de lieu nomme au moins un environnement.' });
      if (b.donne !== undefined && b.tests?.join() !== 'focalisation') ctx.addIssue({ code: 'custom', path: ['tests'], message: 'L’Avantage d’un lieu vaut au seul Test de Focalisation (CRB 070 l.71).' });
    }).optional(),
    /** LDB 49 l.5 ; CRB 072 l.9-11, l.81 */
    composant: composantDuDomaineSchema.optional(),
    /** EDOC 100 l.3-7 ; LDB 49 l.5 ; TOS 27 l.11-13 */
    contrecoup: contrecoupSchema.optional(),
    /** MDG 11 l.7-15. */
    seaModifier: nommerChamps(z.strictObject({

      focalisationDR: z.number().optional(),

      focalisationDrDoubled: z.boolean().optional(),

      focusCritMiscastMajeure: z.boolean().optional(),

      incantationStormDR: z.number().optional(),
      incantationCalmDR: z.number().optional(),

      critFumbleOnTens: z.boolean().optional(),
    }), {
      focalisationDR: { label: 'DR de Focalisation' },
      focalisationDrDoubled: { label: 'DR de Focalisation doublés' },
      focusCritMiscastMajeure: { label: 'Incantation imparfaite majeure sur critique de Focalisation' },
      incantationStormDR: { label: 'DR d’Incantation pendant une tempête' },
      incantationCalmDR: { label: 'DR d’Incantation par temps calme' },
      critFumbleOnTens: { label: 'critiques et maladresses sur les dizaines' },
    }).optional(),
    /** VDM 23 l.25-33 ; VDM 29 l.21-27 ; VDM 35 l.19-23 ; VDM 41 l.25-31 ; VDM 47 l.19-23 ; VDM 53 l.19-23 ; VDM 59 l.23-27 ; VDM 65 l.19-25. */
    windModifiers: z.array(nommerChamps(proseAdressable(z.strictObject({
      /** Tests portés par le modificateur. */
      tests: z.array(enumNomme({ incantation: 'Incantation', focalisation: 'Focalisation', 'seconde-vue': 'Seconde Vue' })).min(1),
      /** Delta de DR appliqué au Test. */
      dr: z.number(),
      /** Circonstances dont UNE suffit à déclencher le modificateur, signées par l'appelant.
       *  ABSENT = permanent. */
      when: z.array(domainCircumstanceSchema).min(1).optional(),

      cancelledBy: nommerChamps(proseAdressable(z.strictObject({
        circumstance: domainCircumstanceSchema,
        requiresSkill: refOuSpec('skill').optional(),
        test: flowTestSchema,
        sustained: z.boolean().optional(),
        source: sourceRefSchema,
      }), PROSE), {
        circumstance: { label: 'circonstance' },
        requiresSkill: { label: 'Compétence requise' },
        test: { label: 'Test' },
        sustained: { label: 'maintenu' },
        source: { label: 'source' },
        ...META_PROSE,
      }).optional(),
      source: sourceRefSchema,
    }), PROSE), {
      tests: { label: 'Tests' },
      dr: { label: 'DR' },
      when: { label: 'condition' },
      cancelledBy: { label: 'annulation' },
      source: { label: 'source' },
      ...META_PROSE,
    })).optional(),
  },
  {
    ventDeMagie: { label: 'Vent de magie', hint: 'Couleur associée (Aqshy, Ghyran…), extraite du texte' },
    focalisation: { label: 'Focalisations', hint: 'Les Spécialisations de Focalisation qui canalisent le Domaine, l’une d’elles suffit ; vide : la sienne' },
    plafondDeFocalisation: { label: 'Vents réunis', hint: 'La Focalisation du Domaine n’y dépasse jamais les Améliorations de la plus faible de celles-ci, et les remplace pour qui n’a qu’elle' },
    ventsAffaiblis: { label: 'Vents réunis affaiblis', hint: 'DR retirés à la Focalisation du Domaine selon le nombre de ses Vents réunis en malus, ajoutés selon celui des Vents en bonus' },
    sansComposant: { label: 'Sans composant', hint: 'Aucun composant ne protège l’incantation des Sorts du Domaine' },
    surmenage: { label: 'Surmenage magique', hint: 'Ce qu’une Surincantation excessive fait risquer au lanceur' },
    armureIgnoree: { label: 'Matières d’armure sans malus', hint: 'Les matières d’armure qui ne pénalisent pas l’Incantation et la Focalisation des Sorts du Domaine' },
    foundry: { label: 'Clé Foundry', hint: 'Clé que lui donne le système « wfrp4e » de Foundry VTT ; vide : il ne le connaît pas' },
    signe: { label: 'Signe', hint: 'Icône et teinte au portrait de qui suit cette voie' },
    embleme: { label: 'Emblème', hint: 'Le signe du Domaine, emblème de la garde-robe' },
    presentation: { label: 'Présentation au choix', hint: 'Ce que montre l’écran où le joueur le choisit : sa gravure, son propos, ses figures' },
    couleur: { label: 'Teinte des effets', hint: 'Teinte `#rrggbb` des effets visuels d’un Sort du Domaine, à la place de celle de son rendu' },
    rendu: { label: 'Rendu des Sorts', hint: 'Rendu visuel et sonore d’un Sort du Domaine (`rendus.json`), à défaut celui des Sorts des Vents' },
    arcane: { label: 'Magie des Arcanes : Type de Souffle', hint: 'Domaine ouvert via le Talent Magie des Arcanes ; Type du sort Souffle (LDB 47 l.505)' },
    onlyGroups: { label: 'Groupes autorisés' },
    dark: { label: 'Domaine sombre', hint: 'Nécromancie/Démonologie' },
    famille: { label: 'Famille d’incantation', hint: 'Famille dont les Sorts, sans Domaine propre, relèvent de ce Domaine pour les bâtons, les parchemins et la Focalisation' },
    extraSpells: { label: 'Sorts supplémentaires', hint: 'Sorts sans Domaine propre que le Talent Magie des Arcanes de ce Domaine ouvre', inverseCodex: { detail: 'Sort supplémentaire' } },
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes du porteur d’un Talent ou d’un Trait qui nomme ce Domaine' },
    familiers: { label: 'Familiers créables', hint: 'Fiches de familier qu’un lanceur du Domaine peut créer ; absentes : aucune', inverseCodex: true },
    empreinte: { label: 'Talent d’empreinte', hint: 'Talent « Empreint de (Vent) » que reçoit un familier créé sous le Domaine ; absent : aucun', inverseCodex: true },
    tables: { label: 'Tables associées', hint: 'Tables de tables.json déclarées par le Domaine, par clé de rôle' },
    effects: { label: 'Effets déclenchés', hint: 'Effets à la touche d’un Sort du Domaine' },
    missile: {
      label: 'Projectile magique du Domaine',
      hint: 'Les Sorts à Dégâts du Domaine ignorent les PA d’une matière — et peuvent en tirer un bonus de Dégâts',
    },
    casterOps: { label: 'Effets appliqués au lanceur', hint: 'Ops appliquées au lanceur après une incantation réussie' },
    castBonus: { label: 'Foule autour du lanceur', hint: 'Ce que les Tests de magie tirent de qui se tient à portée' },
    sortsSansDomaine: { label: 'Régit les Sorts sans Domaine', hint: 'Sa foule, son contrecoup et ses options valent aussi pour les Sorts sans Domaine de qui le pratique' },
    surincantation: { label: 'Options de Surincantation', hint: 'Offertes à tout Sort lancé dans le Domaine' },
    environmentBonus: {
      label: 'Bonus de lieu',
      hint: 'Ce que gagne l’Incantation ou la Focalisation là où le Vent se rassemble : un environnement de Scène, ou ses Vents prépondérants',
    },
    composant: { label: 'Composant du Domaine', hint: 'Ce que le composant d’un Sort du Domaine a de propre' },
    contrecoup: { label: 'Contrecoup', hint: 'Ce que canaliser ce Vent, ou lancer dans ce Domaine, fait risquer au lanceur' },
    seaModifier: {
      label: 'Modificateurs en mer',
      hint: 'Vents de Magie en mer (Focalisation, Incantation, Critique/Maladresse)',
    },
    windModifiers: { label: 'Modificateurs du Vent', hint: 'Modificateurs de DR propres au Vent, hors mer' },
  },
  {
    codex: { keys: ['domains'] },
    edit: { dataset: 'domains' },
  },
  // `ventDeMagie`, `arcane`, `plafondDeFocalisation` : pools des sources `winds`/`arcaneDomains` (`grammaire/sourcesDeSpecs.ts`).
  { espace: { marqueurs: ['ventDeMagie', 'arcane', 'plafondDeFocalisation'] }, variantes: VARIANT_RESOLVED_FIELDS, nullables: ['castBonus', 'environmentBonus'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

