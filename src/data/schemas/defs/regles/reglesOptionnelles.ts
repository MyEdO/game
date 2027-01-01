import { nommerChamps } from '../../grammaire/meta';
/** LDB 18 ; LDB 65 */
import { z } from 'zod';
import { bornesSchema, ecartDeCoPresenceDesBornes } from '../../grammaire/valeurs/plages';
import { coeurSchema, enumNomme, idDIconeSchema } from '../../grammaire/valeurs/enums';
import { ruleValueSchema } from '../../grammaire/valeurs/variantes';
import { document } from '../../grammaire/document';
import { triggeredEffectSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { estObjet } from '../../../../lib/objet.mjs';
import { ecartDeValeur, type FormeDeControle } from '../../grammaire/formeDeControle';
import { enTexte } from '../../../../lib/enTexte';

export const file = 'reglesOptionnelles.json';
export const famille = 'entite';

/** CRB 038 l.96-98 ; AA 45 l.43-45. Les variantes décrivent le réglage sans changer sa valeur stockée. */
export const VARIANT_RESOLVED_FIELDS = ['citation', 'source', 'hint', 'libelles'] as const;

/** La forme que déclare l'entrée brute `entry`, ce qui lui manque pour en déclarer une (un `mode` propose au moins
 *  deux valeurs, un `param` déclare ses bornes), ou `undefined` sans `kind` connu. */
function formeDeLEntree(entry: Readonly<Record<string, unknown>>): FormeDeControle | string | undefined {
  switch (entry.kind) {
    case 'flag':
      return { kind: 'flag' };
    case 'mode': {
      const options = Array.isArray(entry.options) ? (entry.options as unknown[]).filter((o): o is string => typeof o === 'string') : [];
      return options.length < 2 ? 'options : un choix (kind « mode ») propose au moins deux valeurs' : { kind: 'mode', options };
    }
    case 'param': {
      const { min, max } = entry;
      return typeof min === 'number' && typeof max === 'number' ? { kind: 'param', min, max } : 'min/max : un nombre (kind « param ») déclare ses bornes';
    }
  }
}

/**
 * Règle optionnelle (V9 #1318) : ses VALEURS (`default`, `action.when`) sont de sa forme (`ecartDeValeur`), celle que
 * rend `rule(id)` (`ValeurDeRegle`, `engine/policy.ts`) ; un `mode` propose au moins deux valeurs, chaque clé de ses
 * `libelles` en est une ; un `param` déclare ses bornes. Porté par le schéma au chargement (`affinerEntree`) et par
 * l'atelier du Codex avant l'enregistrement (`validateEntry`, `schemas/catalogue/atelier.ts`), en plus du contrôle typé du
 * formulaire (`RuleValueField`).
 */
export function ecartsDeLaRegle(entry: Readonly<Record<string, unknown>>): string[] {
  const forme = formeDeLEntree(entry);
  if (forme === undefined) return [];
  if (typeof forme === 'string') return [forme];
  const action = entry.action as { when?: unknown } | undefined;
  const variantes = Array.isArray(entry.variants) ? entry.variants.filter(estObjet) : [];
  const horsChoix = [entry, ...variantes].flatMap((fiche) =>
    estObjet(fiche.libelles) ? Object.keys(fiche.libelles).filter((cle) => forme.kind !== 'mode' || !forme.options.includes(cle)) : []);
  return [
    ...([['default', entry.default], ['action.when', action?.when]] as const).flatMap(([champ, v]) => {
      const ecart = v === undefined ? undefined : ecartDeValeur(forme, v);
      return ecart ? [`${champ} : ${ecart}`] : [];
    }),
    ...horsChoix.map((cle) => `libelles : « ${cle} » n'est pas un choix de la règle`),
  ];
}

const doc = document(
  'reglesOptionnelles',
  famille,
  {
    citation: z.string().min(1),
    group: z.string().min(1),
    kind: enumNomme({ flag: 'Interrupteur', param: 'Nombre', mode: 'Choix' }),
    default: ruleValueSchema,
    options: z.array(z.string()).min(2).optional(),
    libelles: z.record(z.string(), z.string().min(1)).optional(),
    ...bornesSchema.shape,
    modificateur: enumNomme({ bonus: 'Bonus', malus: 'Malus' }).optional(),
    hint: z.string().optional(),
    reprojetteEquipement: z.boolean().optional(),
    coeur: coeurSchema.optional(),
    offreBlessures: enumNomme({ supplement: 'Supplément de blessures disponible', crb: 'Blessures du livre de base 5e en vigueur' }).optional(),
    /** Joués sur chaque personnage joueur, ou sur tout combattant (`chezTous`), tant que la règle est active (`sourcesDesRegles`). GMB 23 l.23 */
    effects: z.array(triggeredEffectSchema).optional(),
    chezTous: z.literal(true).optional(),
    action: nommerChamps(z
      .strictObject({
        when: ruleValueSchema,
        label: z.string().min(1),
        icon: idDIconeSchema,
        run: z.string().min(1),
      }), {
      when: { label: 'Condition' },
      label: { label: 'Libellé' },
      icon: { label: 'Icône' },
      run: { label: 'Course' },
    })
      .optional(),
  },
  {
    citation: { label: 'Référence RAW', hint: 'Localisation la plus précise dont on dispose dans le livre cité' },
    group: { label: 'Groupe d’affichage', hint: 'Regroupement à l’écran des Règles optionnelles' },
    kind: {
      label: 'Forme du contrôle',
      hint: 'Interrupteur / paramètre chiffré / mode à choix',
    },
    default: { label: 'Valeur par défaut' },
    options: { label: 'Valeurs des choix', hint: 'Pour une règle de type mode : la valeur enregistrée de chaque choix' },
    libelles: { label: 'Libellés des choix', hint: 'Le libellé affiché de chaque choix, par sa valeur ; une Difficulté a le sien' },
    min: { label: 'Minimum réglable', hint: 'Borne basse de saisie du paramètre chiffré' },
    max: { label: 'Maximum réglable', hint: 'Borne haute de saisie du paramètre chiffré' },
    step: { label: 'Incrément de saisie' },
    modificateur: { label: 'Lecture signée', hint: 'Un nombre qui modifie un Test : un bonus se lit tel quel (+60), un malus en négatif (−30)' },
    hint: { label: 'Aide affichée', hint: 'Aide courte affichée sous le contrôle' },
    reprojetteEquipement: { label: 'Recalculer l’équipement', hint: 'Applique le réglage actif à l’équipement possédé quand la valeur de cette règle change' },
    offreBlessures: { label: 'Disponibilité selon les règles de blessures' },
    coeur: { label: 'Cœur de règles', hint: 'Le cœur de partie sous lequel la règle est offerte ; vide = sous les deux' },
    effects: { label: 'Effets déclenchés', hint: 'Sur chaque personnage joueur, tant que la règle est active' },
    chezTous: { label: 'Sur tout combattant', hint: 'Les effets déclenchés valent aussi pour qui n’est pas un personnage joueur' },
    action: { label: 'Action liée', hint: 'Proposée sous la rangée quand la condition de déclenchement est remplie' },
  },
  {
    codex: { keys: ['reglesOptionnelles'] },
    edit: { dataset: 'reglesOptionnelles' },
  },
  {
    variantes: VARIANT_RESOLVED_FIELDS,
    provenanceExclusive: true,
    // Charge par `kind` (`espace.chargeParDiscriminant`) : `effects` n'appartient qu'au `flag`, `libelles` qu'au `mode`,
    // `modificateur` et `step` qu'au `param`.
    espace: {
      discriminant: 'kind',
      chargeParDiscriminant: { flag: ['effects'], mode: ['options', 'libelles'], param: ['min', 'max', 'step', 'modificateur'] },
      requisesParDiscriminant: { flag: [], mode: ['options'], param: ['min', 'max'] },
    },
    // Le refine du nœud `bornesSchema` ne traverse pas le spread de sa shape : la co-présence des
    // deux bornes se re-branche ICI, sur la MÊME fonction partagée (`ecartDeCoPresenceDesBornes`,
    // `grammaire/valeurs/plages.ts`) — la règle n'a qu'un porteur.
    affinerEntree: (entree) =>
      entree.refine((v): v is FormeDeControle => typeof formeDeLEntree(v) === 'object', {
        error: (iss) => `reglesOptionnelles.json « ${estObjet(iss.input) ? enTexte(iss.input.id) : ''} » : ${estObjet(iss.input) ? enTexte(formeDeLEntree(iss.input)) : ''}`,
      }).superRefine((v, ctx) => {
        // La forme manquante est déjà refusée par le `refine` : seules les VALEURS d'une forme déclarée se jugent ici.
        const ecarts = typeof formeDeLEntree(v) === 'object' ? ecartsDeLaRegle(v) : [];
        for (const message of ecarts) ctx.addIssue({ code: 'custom', message: `reglesOptionnelles.json « ${String(v.id)} » : ${message}` });
        const ecart = ecartDeCoPresenceDesBornes(v as { min?: number; max?: number });
        if (!ecart) return;
        ctx.addIssue({
          code: 'custom',
          path: [ecart.borne],
          message: `reglesOptionnelles.json : ${ecart.message}`,
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
