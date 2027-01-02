import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `skills.json`.
 */
import { z } from 'zod';
import { capaciteDObjetSchema } from '../../grammaire/valeurs/armes';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { groupesDeSpecsSchema, specsSchema, type GroupeDeSpecs } from '../../grammaire/valeurs/specs';
import { specsSourceSchema } from '../../grammaire/valeurs/sources';
import { document, exigerLesProvenances } from '../../grammaire/document';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { senseSchema } from '../../grammaire/mecanique/valeursDOp';
import { passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { ref, refs } from '../../grammaire/ref';
import { incompatibleSchema, metaDIncompatible } from '../../grammaire/reference';

export const file = 'skills.json';
export const famille = 'entite';

const doc = document(
  'skills',
  famille,
  {
    characteristic: charKeySchema,
    /** LDB 09 l.25/l.30 */
    acces: enumNomme({ base: 'Base', avancee: 'Avancée' }),
    /** DPG 21 l.5 */
    races: refs('race').optional(),
    /** DPG 32 l.17 */
    secretDuMetier: z.literal(true).optional(),
    /** VDM 20 l.18-27 */
    carrieresPrealables: refs('career', { min: 1 }).optional(),
    /** La règle optionnelle qui l'ouvre, dès leur premier niveau, à ces Carrières et à celles prises à leur place. PDT 73 l.32-43 ; #915 */
    ouverteAux: nommerChamps(z.strictObject({ gatedByRule: ref('regleOptionnelle'), carrieres: refs('career', { min: 1 }) }), {
      gatedByRule: { label: 'Règle optionnelle requise' }, carrieres: { label: 'Carrières' },
    }).optional(),
    /** PDT 73 l.11-29 */
    passive: passifsDe().optional(),
    /** VDM 20 l.18 ; valeur maison, #7842 */
    contreUnTalentAleatoire: z.number().int().min(1).optional(),
    /** VDM 19 l.59 */
    incompatible: incompatibleSchema.optional(),
    specs: specsSchema.optional(),
    groupesDeSpecs: groupesDeSpecsSchema.optional(),
    specsSource: specsSourceSchema.optional(),
    specsOpen: z.boolean().optional(),
    /** LDB 09 l.250 */
    sansSpecialisation: z.literal(true).optional(),
    /** LDB 09 l.569 */
    specsSoeursDeBase: z.boolean().optional(),
    /** LDB 09 l.310 */
    specsDeBase: z.array(z.string()).optional(),
    /** CRB 038 l.218-302 ; VDM 27 l.177. Sollicitation particulière, en plus de movement et senses. */
    sollicitation: enumNomme({
      appuis: 'Appuis au sol', appuisIndispensables: 'Évitement sur les deux appuis', priseDouble: 'Prise des deux mains',
      parole: 'Parole', menace: 'Inspiration de la peur', attrait: 'Attrait personnel',
    }).optional(),
    movement: z.boolean().optional(),
    senses: z.array(senseSchema).optional(),
    /** Caractéristique ALTERNATIVE sous règle optionnelle (`SkillData.altChar`, lu par `altCharKey`) :
     *  `gatedByRule` = la règle optionnelle, `from` = carac de base à laquelle la substitution s'applique
     *  (absente = toute carac), `chars` = la carac à utiliser PAR VALEUR de la règle (clé = valeur rendue
     *  par `rule()`, en chaîne — `"true"` pour un interrupteur ; une LISTE = la meilleure des caracs
     *  citées chez le porteur). */
    altChar: nommerChamps(z.strictObject({
      gatedByRule: ref('regleOptionnelle'),
      from: charKeySchema.optional(),
      chars: z.record(z.string(), z.union([nommerNoeud(z.lazy(() => charKeySchema), { label: 'caractéristique' }), nommerNoeud(z.array(charKeySchema), { label: 'caractéristiques au choix' })])),
    }), {
      gatedByRule: { label: 'Règle optionnelle requise' },
      from: { label: 'Caractéristique d’origine' },
      chars: { label: 'Caractéristiques' },
    }).optional(),
    /** `sansInterruption` : une attaque reçue depuis son dernier tour arrête qui le renforçait ; `enVue` : il ne le renforce qu'un
     *  adversaire en vue. LDB 09 l.306, l.491, l.554 */
    combatAdvantage: nommerChamps(z.strictObject({ cap: charKeySchema, sansInterruption: z.literal(true).optional(), enVue: z.literal(true).optional() }), {
      cap: { label: 'Plafond' }, sansInterruption: { label: 'Arrêté par une attaque reçue' }, enVue: { label: 'Renforcé face à un adversaire en vue' },
    }).nullable().optional(),
    /** `gate` : l'adversaire a Peur du porteur, celle que l'action `peurDeLAction` du porteur a causée quand elle est
     *  nommée, ou il est sensible à ses paroles (`sensibleAuCharme`) ; `enMarche` : le porteur tient `station` d'un véhicule qui
     *  se déplace ; `joueLAction` : la défense dans la Compétence joue cette action sur l'attaquant, du verdict du Test ;
     *  `leveSurEchec` : la défense perdue lève, chez tous, la Peur que cette action du porteur a causée. LDB 09 l.103-108,
     *  l.204-207, l.287 ; EDOC 047 l.5 */
    combatSubstitute: nommerChamps(z.strictObject({
      role: z.enum(['defense', 'attaque', 'lesDeux']),
      gate: enumNomme({ peur: 'A peur du porteur', sensible: 'Sensible à ses paroles', enMarche: 'Véhicule en marche' }),
      station: ref('station').optional(),
      peurDeLAction: ref('action').optional(),
      joueLAction: ref('action').optional(),
      leveSurEchec: ref('action').optional(),
    }).superRefine((s, ctx) => {
      if ((s.gate === 'enMarche') !== !!s.station)
        ctx.addIssue({ code: 'custom', path: ['station'], message: 'La station se nomme avec l’accès « enMarche », et avec lui seul.' });
    }), { role: { label: 'Rôle' }, gate: { label: 'Condition d’accès' }, station: { label: 'Station tenue', hint: 'La station du véhicule en marche qui ouvre la substitution' }, peurDeLAction: { label: 'Peur causée par l’action' }, joueLAction: { label: 'Action que joue la défense' }, leveSurEchec: { label: 'Peur levée sur un échec' } }).nullable().optional(),
    /** `capability` = une clé des capacités d'objet (`capabilities`, `schemas/defs/objets/trappings.ts`). */
    tool: nommerChamps(z.strictObject({ capability: capaciteDObjetSchema, withoutMod: z.number() }), { capability: { label: 'Capacité' }, withoutMod: { label: 'Modificateur sans outil' } }).optional(),
    /** Compétence que compte la valeur d'un combattant (`valeurDuCombattant`). MyEdO/game#6609 */
    compteALaValeur: z.literal(true).optional(),
    provenanceDeLaValeur: provenanceDeValeurSchema.optional(),
  },
  {
    characteristic: { label: 'Caractéristique', inverseCodex: { cle: 'characteristic' } },
    acces: {
      label: 'Accès',
      hint: 'De base (testable sans formation) ou Avancée : sans Augmentation, aucun Test n’est possible',
    },
    races: { label: 'Races', hint: 'Seules ces races l’apprennent ; vide : toutes' },
    secretDuMetier: { label: 'Secret du métier', hint: 'Un tuteur ne l’enseigne qu’à qui porte ou a porté une Carrière qui l’ouvre' },
    carrieresPrealables: { label: 'Carrières préalables', hint: 'Ses Augmentations ne s’achètent qu’à qui porte ou a porté une de ces Carrières, ou une Carrière prise à la place de l’une d’elles ; vide : aucune condition' },
    ouverteAux: { label: 'Ouverte par une règle optionnelle', hint: 'Ajoutée au premier niveau de ces Carrières et de celles prises à leur place' },
    passive: { label: 'Effets continus', hint: 'Présents : ce que tient qui possède la Compétence' },
    contreUnTalentAleatoire: { label: 'Points contre un Talent aléatoire', hint: 'À la création, points reçus dans la Compétence en abandonnant un Talent aléatoire tiré ; vide : aucun échange' },
    incompatible: metaDIncompatible,
    specs: { label: 'Spécialisations', hint: 'Liste fermée de spécialisations proposées' },
    groupesDeSpecs: { label: 'Groupes de spécialisations', hint: 'Ce que le livre laisse à choisir sous un seul nom : la région, la guilde' },
    specsSource: { label: 'Registre de spécialisations' },
    specsOpen: { label: 'Spécialisation ouverte' },
    sansSpecialisation: { label: 'Se tient aussi sans Spécialisation', hint: 'Compétence Groupée que tient, non Groupée, un porteur sans Spécialisation' },
    specsSoeursDeBase: {
      label: 'Autres Spécialisations de Base',
      hint: 'Posséder une Spécialisation de cette Compétence rend les autres de Base pour le porteur',
    },
    specsDeBase: { label: 'Spécialisations de Base', hint: 'Spécialisations que tout personnage possède sans Augmentation' },
    sollicitation: { label: 'Sollicitation particulière du Test' },
    movement: {
      label: 'Compétence de déplacement',
      hint: 'Classée « déplacement » : gate les Tests visés par un blocage de Mouvement',
    },
    senses: {
      label: 'Sens sollicités',
      hint: 'Sens qu’implique un Test de cette Compétence : ciblé par les pénalités restreintes à un sens (Aveuglé, Assourdi, Cécité)',
    },
    altChar: { label: 'Caractéristique alternative', hint: 'Substitution de Caractéristique sous règle optionnelle' },
    combatAdvantage: {
      label: 'Cumul d’Avantage en combat',
      hint: 'Réussir un Test de cette Compétence en combat cumule de l’Avantage, plafonné par le Bonus d’une Caractéristique',
    },
    combatSubstitute: {
      label: 'Substitution en combat',
      hint: 'Compétence substituable à une Compétence de combat : contre une cible qui craint le porteur ou sensible à ses paroles, ou à sa station d’un véhicule en marche',
    },
    tool: { label: 'Outil requis', hint: 'Capacité d’objet requise, avec pénalité si absente' },
    compteALaValeur: { label: 'Comptée dans la valeur', hint: 'Les Augmentations de la Compétence pèsent sur la valeur d’un combattant' },
    provenanceDeLaValeur: { label: 'Provenance du compte dans la valeur' },
  },
  {
    codex: { keys: ['skills'] },
    edit: { dataset: 'skills' },
  },
  /** LDB 09 l.40, l.250 */
  {
    exiges: ['desc', 'source'],
    variantes: ['descRef', 'source', 'combatSubstitute', 'combatAdvantage', 'specsDeBase'],
    espace: { marqueurs: ['specsOpen', 'sansSpecialisation'] },
    affinerEntree: (entree) => entree
      .superRefine(exigerLesProvenances([['compteALaValeur', 'provenanceDeLaValeur', 'du compte dans la valeur']]))
      .superRefine((v, ctx) => {
        const { specs, specsDeBase, groupesDeSpecs } = v as { specs?: readonly { id: string }[]; specsDeBase?: readonly string[]; groupesDeSpecs?: readonly GroupeDeSpecs[] };
        groupesDeSpecs?.forEach((g, i) => {
          if (specs?.some((s) => s.id === g.id)) ctx.addIssue({ code: 'custom', path: ['groupesDeSpecs', i, 'id'], message: `« ${g.id} » est déjà une spécialisation de la Compétence : un groupe se nomme autrement` });
          g.membres.forEach((membre, j) => {
            if (!specs?.some((s) => s.id === membre)) ctx.addIssue({ code: 'custom', path: ['groupesDeSpecs', i, 'membres', j], message: `« ${membre} » n’est pas une spécialisation de la Compétence` });
          });
        });
        specsDeBase?.forEach((spec, i) => {
          if (!specs?.some((s) => s.id === spec)) ctx.addIssue({ code: 'custom', path: ['specsDeBase', i], message: `« ${spec} » n’est pas une spécialisation de la Compétence` });
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
