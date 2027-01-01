import { nommerChamps, nommerNoeud, metaDesChamps } from '../meta';
import { z } from 'zod';
import type { MiscastSeverity } from '../../../../engine/miscast';
import { formatDice, totalDuDe } from '../../../../engine/dice';
import type { DiceSpec } from '../../../../engine/dice';
import { deDeLaTableTiree, facesDuDe } from '../../../../engine/tables';
import type { DeDeTable, PorteurDeDe } from '../../../../engine/tables';
import { refusDeSvg } from '../svg';
import { affinerAvecCatalogues, ref, refOuSpec, refs } from '../ref';
import type { TypeEntite } from '../ref';
import { collectionDuCatalogue } from '../../catalogue/catalogue';
import { ecartsDeCouverture } from '../ecarts-de-couverture';
import { enumNomme } from './enums';
import { deDeTirageSchema, diceSpecSchema } from './des';
import { difficultySchema } from './difficulte';
import { formuleAuDRSchema } from './formules';

/** Une étendue mesurée, aux bornes décimales : `plageSchema` en resserre les bornes aux entiers. */
export const etendueMesureeSchema = nommerChamps(z.strictObject({ min: z.number(), max: z.number() }), { min: { label: 'Minimum' }, max: { label: 'Maximum' } });

/**
 * FOURCHETTE d'une rangée de table de tirage — forme CANONIQUE du concept `plage`
 * (`scripts/docs/lib/structures-lexique.mts`) : deux bornes INCLUSIVES, PLATES, portées par la rangée
 * elle-même, jamais emboîtées sous un champ `range`. C'est exactement ce que lit `findTableEntry`
 * (`src/engine/tables.ts`), primitive unique du lookup par fourchette.
 *
 * La charge utile d'une rangée est INHÉRENTE à sa table (mutation tirée, Localisation touchée,
 * critique, maladie…) : elle s'ajoute par la SHAPE — `z.strictObject({ ...plageSchema.shape, … })`,
 * graphie UNIQUE de dérivation dans la grammaire (`qualityRefSchema`, `grammaire/reference.ts`), que
 * le volet `extend` de `src/data/grammaire-guard.test.ts` tient. UNE seule déclaration des deux
 * bornes pour tout le dépôt. Se compose sur un schéma de RANGÉE, jamais sur un document scellé par
 * `document()` (handle fermé). Une table dont les DEUX bornes sont toute la charge utile prend
 * `plageSchema` tel quel.
 *
 * Aucune borne de domaine n'est posée ici : les tables du dépôt tirent au d100, au 2d10 (Obsessions)
 * ou sur une expression de dé authorée (`structure-criticals.die`). La couverture EXACTE du domaine
 * se vérifie, elle, par `ecartsDeCouverture` ci-dessous.
 */
export const plageSchema = nommerChamps(z.strictObject({
  min: nommerNoeud(etendueMesureeSchema.shape.min.int(), { nom: 'Minimum' }),
  max: nommerNoeud(etendueMesureeSchema.shape.max.int(), { nom: 'Maximum' }),
}), { min: { label: "Minimum" }, max: { label: "Maximum" } });

/** Juge une plage que ne couvre aucun dé : son minimum au plus égal à son maximum, ses bornes dans le domaine `min`-`max` du
 *  porteur. */
export const bornesDuDomaine = ({ min, max }: { min?: number; max?: number }) => (plage: { min: number; max: number }, ctx: z.RefinementCtx): void => {
  for (const borne of ['min', 'max'] as const) {
    const v = plage[borne];
    if ((min !== undefined && v < min) || (max !== undefined && v > max)) ctx.addIssue({ code: 'custom', path: [borne], message: `${v} sort du domaine ${min ?? '…'} à ${max ?? '…'}.` });
  }
  if (plage.min > plage.max) ctx.addIssue({ code: 'custom', path: ['max'], message: 'le maximum est sous le minimum.' });
};

/** Rangée d'une table tirée qui désigne une entrée du catalogue `type`, sa spécialisation si la table la fixe, à sa
 *  fourchette `plageSchema`. */
export const rangeeDeTable = <T extends TypeEntite>(type: T) =>
  refOuSpec(type, plageSchema.shape);

/** Fourchette du sous-tirage d'une rangée, au dé du sous-tirage de sa table. ADE II 18 l.36 */
export const plageDeSousTirageSchema = nommerChamps(z.strictObject({ ...plageSchema.shape }), metaDesChamps(plageSchema, { exigees: true }));

/** Rangée d'une table de Mutations : la Mutation tirée, et la table qu'elle fait tirer à son tour. LDB 19 l.83 ; EDOC 084 l.12-88 */
export const rangeeDeMutationSchema = ref('mutation', {
  ...plageSchema.shape,
  sousTable: nommerNoeud(ref('mutationTable').optional(), { nom: 'sous-table tirée' }),
});

/** JOUR DU CALENDRIER impérial hors intercalaire : index 0-based du mois (`calendarMonths`) et jour 1-based
 *  (`DateDuCalendrier`, `engine/clock.ts`), jugé au parse sous le catalogue : le mois et son jour existent. Composé tel
 *  quel par l'ouverture d'une saison (`weather.json`) et par l'échéance d'horloge (`scheduleShape.atDate`). EDO 84 l.24-39 */
export const jourDuCalendrierSchema = nommerChamps(
  affinerAvecCatalogues(z.strictObject({ mois: z.int().min(0), jour: z.int().min(1) }), (lire) => {
    const cat = lire.catalogueLu('calendarMonths.json');
    return (j, ctx) => {
      const mois = collectionDuCatalogue('calendarMonths', cat());
      if (j.mois >= mois.length) {
        ctx.addIssue({ code: 'custom', path: ['mois'], message: `le mois d'index ${j.mois} n'est pas au calendrier (${mois.length} mois, index 0 à ${mois.length - 1}).` });
      } else if (j.jour > mois[j.mois].jours) {
        ctx.addIssue({ code: 'custom', path: ['jour'], message: `le jour ${j.jour} n'est pas un jour de ${mois[j.mois].label} (${mois[j.mois].jours} jours).` });
      }
    };
  }),
  { mois: { label: 'mois' }, jour: { label: 'jour' } },
);

/** Un jour du calendrier (`jourDuCalendrierSchema`). */
export type JourDuCalendrier = z.output<typeof jourDuCalendrierSchema>;

/**
 * FOURCHETTE À BORNE EXTRÊME OUVERTE — même concept `plage`, une seule divergence : la DERNIÈRE bande
 * n'a pas de plafond, ou la PREMIÈRE pas de plancher, et JSON n'a pas d'Infinity (`max: null`,
 * `min: null` ; c'est le lookup qui ouvre, `tableOuverte`, `src/engine/tables.ts`). Les deux champs
 * de `plageSchema` et leurs métadonnées (`metaDesChamps`), rendus nullables. Les bandes ouvertes de la
 * donnée sont NOMMÉES, une par document, par `src/data/plage-bornes-contrat.test.ts` (volet E). La
 * couverture d'une suite de telles bandes se vérifie par `ecartsDeCouverture(…, 'ouverte')` ci-dessous.
 */
export const plageOuverteSchema = nommerChamps(z.strictObject({ min: plageSchema.shape.min.nullable(), max: plageSchema.shape.max.nullable() }), metaDesChamps(plageSchema, { exigees: true }));

/** Les DR qu'une issue couvre, bornes comprises ; absente, la bande est ouverte de ce côté. */
export const bandeDeDR = { drMin: z.number().int().optional(), drMax: z.number().int().optional() };

/** Une chance ou une part sur cent, entière. */
export const chanceSurCentSchema = z.number().int().min(1).max(100);

/** La rangée n'a aucune borne : aucun dé ne la tire, une référence la nomme. SWC 05 l.95, l.171-174 */
export const seulementNommee = ({ min, max }: { min: number | null; max: number | null }): boolean => min === null && max === null;

/**
 * PALIER d'une table à SEUILS — forme CANONIQUE du concept `palier`
 * (`scripts/docs/lib/structures-lexique.mts`) : un seul nombre, le `seuil` à partir duquel la rangée
 * vaut ; l'ordre total des seuils fait les bandes, et la rangée retenue est celle du plus haut seuil
 * atteint. C'est exactement ce que lit `findTierEntry` (`src/engine/tables.ts`), primitive unique de ce
 * lookup. Ni `plageSchema` ni `plageOuverteSchema` : aucune borne haute n'est écrite.
 *
 * La charge utile d'un palier s'ajoute par la SHAPE — `z.strictObject({ ...palierSchema.shape, … })`,
 * comme une fourchette. Un seuil est un ENTIER (DR, minute du jour, effectif) ; la borne de son domaine
 * appartient à la table qui le compose.
 */
export const palierSchema = nommerChamps(z.strictObject({ seuil: z.number().int() }), { seuil: { label: 'Seuil', hint: 'Valeur à partir de laquelle le palier s’applique' } });

/** Ce qui met l'Intégrité en jeu. LSS 38 l.110-118 ; LSS 35 l.65 */
export const acteDeRisqueSchema = enumNomme({
  attaque: 'Attaque à l’arme',
  sortDeZone: 'Sort ou Miracle de zone qui inflige des Dégâts',
  maladresse: 'Maladresse d’une attaque',
  course: 'Course',
  renversement: 'Mise À Terre subie',
  traversee: 'Traversée maladroite',
  secousse: 'Secousse mineure',
  seisme: 'Tremblement de terre',
});
export type ActeDeRisque = z.output<typeof acteDeRisqueSchema>;

/**
 * CIBLE d'un Test ÉTENDU (`LDB 12 l.174`) : le nom UNIQUE de sa cible de DR en donnée. Elle s'ajoute à son
 * porteur par la SHAPE, à côté du `test` (`flowTestSchema`) quand la donnée nomme le sujet, à côté de la
 * seule Difficulté quand le code le fixe.
 */
export const cibleEtendueSchema = nommerChamps(z.strictObject({ drCible: z.number() }), { drCible: { label: 'DR à atteindre' } });
export type CibleEtendue = z.infer<typeof cibleEtendueSchema>;

/**
 * BORNES DE DOMAINE d'un RÉGLAGE chiffré — concept `bornes` du lexique
 * (`scripts/docs/lib/structures-lexique.mts`), DISTINCT de `plage` : aucune rangée n'est tirée ici,
 * rien ne traverse `findTableEntry` ; ce sont les bornes de SAISIE d'un paramètre éditable, qui
 * vivent avec sa valeur par défaut ou son pas. Les deux bornes sont OPTIONNELLES (un réglage peut
 * n'en porter aucune), mais jamais SEULES : le domaine d'une saisie a deux côtés — d'où le refine de
 * co-présence, partagé par `ecartDeCoPresenceDesBornes` avec les sites qui composent la shape
 * (le spread ne transporte pas un refine). Mesuré 2026-09-01 : 23/23 entrées `kind:'param'` de
 * `reglesOptionnelles.json` portent les deux.
 *
 * CE NŒUD N'EST CONSOMMÉ COMME SCHÉMA PAR AUCUN SITE : il est la DÉCLARATION du concept (sa shape et
 * son invariant, là où le lexique les nomme), et la composition passe par `...bornesSchema.shape` +
 * `ecartDeCoPresenceDesBornes` — c'est le PORTEUR réel (`defs/regles/reglesOptionnelles.ts`) que les gates
 * mesurent, jamais ce nœud seul.
 */
export const bornesSchema = nommerChamps(z
  .strictObject({ min: z.number().optional(), max: z.number().optional(), step: z.number().optional() })
  .superRefine((v, ctx) => {
    const ecart = ecartDeCoPresenceDesBornes(v);
    if (ecart) ctx.addIssue({ code: 'custom', path: [ecart.borne], message: ecart.message });
  }), { min: { label: "minimum" }, max: { label: "maximum" }, step: { label: "pas" } });

/**
 * Co-présence des deux bornes d'un RÉGLAGE : rend l'écart (vide = conforme), à verser dans le refus
 * NOMINATIF de la def appelante — même patron qu'`ecartsDeCouverture`, et même raison : un site qui
 * compose `...bornesSchema.shape` perd le refine du nœud, la règle ne doit pas pour autant se
 * ré-écrire chez lui.
 */
export function ecartDeCoPresenceDesBornes(v: {
  min?: number | null;
  max?: number | null;
}): { borne: 'min' | 'max'; message: string } | null {
  const aMin = v.min != null;
  const aMax = v.max != null;
  if (aMin === aMax) return null;
  const borne = aMin ? 'max' : 'min';
  return {
    borne,
    message: `bornes de réglage : la borne ${borne === 'min' ? 'basse' : 'haute'} manque — le domaine d'une saisie a DEUX côtés, une borne seule laisse l'autre à l'infini sans que rien ne le dise.`,
  };
}

/** Le dé de `table` (`deDeLaTableTiree`) pour un raffinement de dataset, `null` hors NdM : un raffinement court sur un
 *  dé que son champ (`deDeTirageSchema`) refuse déjà, nominativement. */
export const deDuParse = (table: PorteurDeDe): DeDeTable | null => (deDeTirageSchema.safeParse(table.die).success ? deDeLaTableTiree(table) : null);

/**
 * COUVERTURE DU DÉ d'une table tirée : ses fourchettes couvrent le dé que porte la table
 * (`deDeLaTableTiree`, `src/engine/tables.ts`) d'un seul tenant, de son plus petit total à son plus
 * grand (`facesDuDe`), ouverte en haut quand une fourchette l'est (`max: null`) ; aucun écart hors NdM (`deDuParse`).
 */
export function ecartsDuDeDeLaTable<F extends { min?: number | null; max?: number | null }>(
  table: PorteurDeDe,
  fourchettes: readonly F[],
  nom: (f: F) => string,
): string[] {
  const de = deDuParse(table);
  if (!de) return [];
  return ecartsDeCouverture(fourchettes, totalDuDe(de, de.n), fourchettes.some((f) => f.max === null) ? 'ouverte' : facesDuDe(de), nom);
}

/** Un document d'un fichier de tables tirées : son dé et ses rangées. */
type TableTiree = { readonly id: string; readonly die: DiceSpec; readonly entries: readonly { min?: number | null; max?: number | null }[] };

/** Le refus nominatif d'un document `t` dont les rangées ne couvrent pas le dé, posé sur `chemin`. */
function refuserLaCouverture<T extends TableTiree>(
  fichier: string, t: T, nom: (r: T['entries'][number], t: T) => string, ctx: z.RefinementCtx, chemin: (string | number)[],
): void {
  const ecarts = ecartsDuDeDeLaTable(t, t.entries, (r) => nom(r, t));
  if (ecarts.length) {
    ctx.addIssue({ code: 'custom', path: chemin, message: `${fichier} › ${t.id} : les rangées ne couvrent pas le ${formatDice(t.die)} d'un seul tenant — ${ecarts.join(' ; ')}.` });
  }
}

/**
 * L'`affinerDataset` d'un fichier de tables tirées : chaque document que `tiree` retient couvre son dé
 * (`ecartsDuDeDeLaTable`), refusé nominativement sur ses `entries`, ses rangées nommées par `nom`.
 */
export function couvertureDuDeParDocument<T extends TableTiree>(
  fichier: string,
  nom: (r: T['entries'][number], t: T) => string,
  tiree: (t: T) => boolean = () => true,
): (dataset: z.ZodType<unknown>) => z.ZodType<unknown> {
  return (dataset) =>
    dataset.superRefine((v, ctx) => {
      for (const [i, t] of (v as T[]).entries()) {
        if (tiree(t)) refuserLaCouverture(fichier, t, nom, ctx, [i, 'entries']);
      }
    });
}

/** L'`affinerDataset` d'un fichier qui EST une table tirée (famille `config`) : même refus que
 *  `couvertureDuDeParDocument`, sur ses `entries`. */
export function couvertureDuDeDuDocument<T extends TableTiree>(
  fichier: string,
  nom: (r: T['entries'][number], t: T) => string,
): (dataset: z.ZodType<unknown>) => z.ZodType<unknown> {
  return (dataset) => dataset.superRefine((v, ctx) => refuserLaCouverture(fichier, v as T, nom, ctx, ['entries']));
}

/**
 * FEUILLE ou VALEUR RÉSERVÉE — un champ qui admet, en plus de sa feuille, un littéral (ou la liste d'un
 * registre) que le moteur lit à part : gabarit d'instance substitué par `avecLArgument` (`engine/indiceDeLInstance ›
 * INDICE_TEMPLATE`, `ARG_TEMPLATE`), mot réservé interprété à l'application (`engine/flowCore › SELF_REF`) ou
 * marqueur narratif (`engine/marqueursNarratifs › NARRATIVE_MARKERS`). La réserve est une branche `z.literal`, ou un
 * `enumNomme` quand chaque valeur réservée a son libellé, du MÊME nœud : le parse de mesure n'y pose aucun repère.
 * Une valeur ni feuille ni réservée est refusée par le message de la FEUILLE (celui d'`idDe` nomme
 * l'id absent et son dataset), jamais par l'« Entrée invalide » générique d'une union.
 */
export function ouReserve<F extends z.ZodType, const R extends string>(feuille: F, reserve: R | readonly R[]): z.ZodUnion<readonly [F, z.ZodLiteral<R>]>;
export function ouReserve<F extends z.ZodType, E extends z.ZodEnum<Readonly<Record<string, string>>>>(feuille: F, reserve: E): z.ZodUnion<readonly [F, E]>;
export function ouReserve(feuille: z.ZodType, reserve: string | readonly string[] | z.ZodEnum) {
  const reservee = typeof reserve === 'string' ? z.literal([reserve]) : '_zod' in reserve ? reserve : z.literal(reserve);
  return z.union([feuille, reservee], {
    error: (iss) => {
      const branches = (iss as { errors?: readonly (readonly { message: string }[])[] }).errors;
      return branches?.[0]?.[0]?.message;
    },
  });
}

/** Une tuile de motif : un document SVG nu au repère `motif` (`refusDeSvg`), carré à raccord sans couture, que l'hôte 2D
 *  pose sur une case, un flanc ou un pan de toit (`terrains.json`, `materials.json`). */
export const tuileDeMotifSchema = z.string().superRefine((svg, ctx) => {
  const refus = refusDeSvg(svg, 'motif');
  if (refus) ctx.addIssue({ code: 'custom', message: `la tuile ${refus}` });
});

/** La famille de Localisation d'un tableau des Blessures critiques. LDB 76 l.21 */
export const critTableSchema = enumNomme({ tete: 'Tête', bras: 'Bras', corps: 'Corps', jambe: 'Jambe' });

/** Le DR qu'une échelle ou un palier lit ; absent : celui du Test courant. LRCC 23 l.235 ; LDB 47 l.17 ; LDB 42 l.13 */
const DRS_DU_LANCER = { incantation: "du Test d'Incantation", option: 'alloué à l’option du Sort' } as const;
export const drLuSchema = enumNomme(DRS_DU_LANCER);
/** Le DR qu'une échelle `PerSL` peut lire : ceux du lancer, et celui du Test de l'auteur. #7491 */
const drLuDeLEchelleSchema = enumNomme({ ...DRS_DU_LANCER, auteur: "du Test de l'auteur" });
/** `PerSL` (`src/engine/ops/formules.ts`) — échelle « par +N DR » d'un payload d'op. */
export const perSLSchema = nommerChamps(z.strictObject({ every: z.number().min(1), amount: z.number(), enCasDEchec: z.boolean().optional(), de: drLuDeLEchelleSchema.optional(), /** CRB 042 l.43, l.105 ; CRB 041 l.43 */ apresLePremier: z.literal(true).optional(), /** VDM 51 l.136 ; VDM 63 l.149 */ max: z.number().positive().optional() }), { every: { label: "intervalle" }, amount: { label: "quantité" }, enCasDEchec: { label: "en cas d’échec" }, de: { label: "DR lu" }, apresLePremier: { label: "au-delà du premier DR" }, max: { label: "ajout au plus" } });

/** Marqueur « + » de fin de Durée : le Test qui prolonge d'un Round, celui de Force Mentale ou celui qu'il nomme. LDB 47 l.309 ; LRCC 23 l.107 ; ADE3 56 l.21 */
const plusDeDuree = {
  schema: z.union([
    nommerNoeud(z.literal(true), { label: 'par un Test de Force Mentale' }),
    nommerChamps(z.strictObject({ skill: ref('skill'), difficulty: difficultySchema }), { skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' } }, { label: 'par un autre Test' }),
  ]).optional(),
  libelle: { label: 'Ajout' },
};
/** La Portée, la Cible ou la Durée d'un Sort que son texte seul dit. */
export const valeurSpecialeDeSortSchema = nommerChamps(z.strictObject({
  kind: z.literal('special'), texte: z.string(),
  /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.49 */
  surUnObjet: z.literal(true).optional(),
}), { kind: { label: 'Type' }, texte: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' });

/** Durée d'un Sort (`SpellDuration` en dérive, `engine/spellDuration.ts`). `de` : `value` par point du dé, tombé une fois
 *  par lancer. VDM 33 l.72 */
export const spellDurationSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('instant') }), { kind: { label: 'Type' } }, { label: 'Instantané' }),
  nommerChamps(z.strictObject({ kind: z.literal('rounds'), value: z.lazy(() => formuleAuDRSchema), plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, plus: plusDeDuree.libelle }, { label: 'Rounds' }),
  nommerChamps(z.strictObject({ kind: z.literal('clock'), value: z.lazy(() => formuleAuDRSchema), de: z.lazy(() => diceSpecSchema).optional(), unite: enumNomme({ minutes: 'minutes', hours: 'heures', days: 'jours', weeks: 'semaines', months: 'mois', years: 'ans' }), plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, de: { label: 'Dé de la durée' }, unite: { label: 'Unité' }, plus: plusDeDuree.libelle }, { label: 'Durée chiffrée' }),
  nommerChamps(z.strictObject({ kind: z.literal('untilDawn') }), { kind: { label: 'Type' } }, { label: "Jusqu'au lever du soleil" }),
  /** VDM 69 l.208-210 */
  nommerChamps(z.strictObject({ kind: z.literal('prochaineFete'), fetes: refs('jourIntercalaire', { min: 1 }) }), { kind: { label: 'Type' }, fetes: { label: 'Jours intercalaires, le premier venu' } }, { label: 'Jusqu’à la prochaine fête' }),
  valeurSpecialeDeSortSchema,
]);

/** La gravité d'un tirage. LDB 46 l.34, l.60 ; LDB 40 l.54 ; ADE II 21 l.162, l.448 ; TOS 27 l.19 ; VDM 76 l.36 */
export const graviteDuTirageSchema = enumNomme({ mineure: 'mineure', majeure: 'majeure', colere: 'Colère des dieux', complication: 'Complication magique', grimoire: 'Grimoire' } satisfies Record<MiscastSeverity, string>);
