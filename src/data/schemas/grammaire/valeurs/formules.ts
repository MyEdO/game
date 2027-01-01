import { nommerChamps, nommerNoeud } from '../meta';
import type { Formula, FormuleAuDR, FormuleLiee, FormuleSansTirage } from '../../../../engine/ops/formules';
import { texteDeLaFaute } from '../../../../engine/fauteDeDonnee';
import { refusDuTermeDeBareme } from '../../../../engine/modeleDeProgression';
import type { PosteDeRecompense } from '../../../../engine/modeleDeProgression';
import { z } from 'zod';
import { ref, idDe } from '../ref';
import { descendre } from '../descente';
import { marquerProduit } from '../interne/produits';
import { charKeySchema, sizeCategorySchema } from './profil';
import { enumNomme } from './enums';
import { diceSpecSchema, desAuDRSchema } from './des';

/** Feuille de référence du terme `{rule}`, instanciée UNE fois : `formulaSchema` est un `z.lazy` que
 *  chaque composition ré-évalue — une fabrique appelée DANS le `lazy` poserait une marque par instance
 *  (58 mesurées), là où le site de référence est UN. */
const refRegleOptionnelle = idDe('regleOptionnelle');

/** Termes de jet de la grammaire (`TermeDeJet`, `src/engine/ops/formules.ts`) : leur valeur ne se connaît qu'AU jet. */
export const TERMES_DE_JET = ['dice', 'rolled', 'dr', 'tire', 'surLaCible'] as const;

/** Premier terme de jet que retient `vise` (tous, par défaut) dans une formule (imbrications `sum[]`, `times.of`,
 *  `times.facteur`, `minimum.of`, `parTranche.of`), ou `null`. PURE. */
export const termeDeJet = (f: unknown, vise: (terme: (typeof TERMES_DE_JET)[number], valeur: unknown) => boolean = () => true): string | null => {
  if (f == null || typeof f !== 'object') return null;
  const o = f as Record<string, unknown>;
  const direct = TERMES_DE_JET.find((t) => t in o && vise(t, o[t]));
  if (direct) return direct;
  if (Array.isArray(o.sum)) for (const terme of o.sum) { const trouve = termeDeJet(terme, vise); if (trouve) return trouve; }
  const times = o.times as { of?: unknown; facteur?: unknown } | undefined;
  if (times && typeof times === 'object') return termeDeJet(times.of, vise) ?? termeDeJet(times.facteur, vise);
  return 'minimum' in o || 'parTranche' in o ? termeDeJet(o.of, vise) : null;
};

/** Le refus d'une quantité lue avant tout jet qui porte un terme de jet, ou `undefined` si `f` n'en
 *  porte aucun. */
export const messageDeTermeDeJet = (f: unknown): string | undefined => {
  const terme = termeDeJet(f);
  return terme ? `le terme \`{${terme}}\` est tiré au jet, or cette quantité se lit avant tout jet (portée, cibles, zone, bonus de DR, modificateur de Test affiché). Emploie un littéral, une caractéristique ou un \`{rule}\` éditable.` : undefined;
};

/** Le terme « bonus de caractéristique » de la grammaire d'une quantité, que composent aussi les champs
 *  qui n'admettent que lui (`max` d'un Talent). */
export const termeBonusDe = nommerChamps(z.strictObject({ bonusOf: charKeySchema }), { bonusOf: { label: "bonus de caractéristique" } });
/** Le Maxi d'un Talent pris une fois par spécialisation ; `sum` borne ses prises, toutes spécialisations comprises, à la
 *  somme de ses Bonus. CRB 021 l.13 ; LDB 10 l.568 ; DPG 21 l.49, l.147-173 ;
 *  MDG 39 l.34-36 */
export const maxiParSpecialisation = nommerChamps(z.strictObject({ parSpecialisation: z.literal(1), sum: z.array(termeBonusDe).min(1).optional() }), { parSpecialisation: { label: 'Prises par spécialisation' }, sum: { label: 'somme' } });
/** Le Maxi d'un Talent « Nombre de Sorts disponibles dans le Domaine de Magie du Chaos choisi » (`LDB 10 l.701`). */
export const maxiSortsDuDomaine = nommerNoeud(z.literal('sortsDuDomaine'), { label: 'Sorts du Domaine' });

/** Le libellé de chaque poste du barème de récompense. LDB 51 l.234, l.242-249 ; CRB 076 l.129-138 ; LDB 06 l.477-523 ;
 *  CRB 017 l.23-25 */
export const posteDeRecompenseSchema = enumNomme({
  'seance/insuffisante': 'Séance, Performance insuffisante', 'seance/bonne': 'Séance, bonne Performance', 'seance/exceptionnelle': 'Séance, Performance exceptionnelle',
  'finDAventure/insuffisante': "Fin d'aventure, Performance insuffisante", 'finDAventure/bonne': "Fin d'aventure, bonne Performance", 'finDAventure/exceptionnelle': "Fin d'aventure, Performance exceptionnelle",
  'finDeCampagne/insuffisante': 'Fin de campagne, Performance insuffisante', 'finDeCampagne/bonne': 'Fin de campagne, bonne Performance', 'finDeCampagne/exceptionnelle': 'Fin de campagne, Performance exceptionnelle',
  bonus: 'Bonus', survie: 'Survivre à la séance', pnjSauve: 'Sauver un PNJ important', information: 'Trouver une information importante',
  antagoniste: 'Vaincre un antagoniste notable', objectifMineur: 'Atteindre un objectif mineur', objectifPrincipal: "Atteindre l'objectif principal de l'aventure",
  serieDAventures: "Achever une série d'aventures liées",
  'ambition/courte': 'Ambition à court terme accomplie', 'ambition/longue': 'Ambition à long terme accomplie',
  'ambition/progres': 'Progrès réel vers son Ambition', 'ambition/accomplie': 'Ambition accomplie',
} satisfies Record<PosteDeRecompense, string>);

/** Le terme « poste du barème », jugé par `refusDuTermeDeBareme`. */
export const termeDeBaremeSchema = nommerChamps(z.strictObject({ bareme: posteDeRecompenseSchema, value: z.number().optional() }).superRefine((t, ctx) => {
  const refus = refusDuTermeDeBareme(t);
  if (refus) ctx.addIssue({ code: 'custom', path: ['value'], message: texteDeLaFaute(refus) });
}), { bareme: { label: 'poste du barème' }, value: { label: 'valeur choisie' } });

/** Le dialecte d'une quantité : sans aucun terme de jet (`sansTirage`), sans terme de jet ni terme lu sur un acteur ou
 *  un contexte d'application (`sansActeur`), sans terme de jet hormis le DR (`auDR`), sans tirage hormis la valeur liée qui le porte (`lie`), ou la grammaire
 *  entière (`tirage`). */
type DialecteDeFormule = 'sansTirage' | 'sansActeur' | 'auDR' | 'lie' | 'tirage';

/** Les options de la grammaire d'une quantité, dans l'ordre du sélecteur ; `soi` est le schéma
 *  récursif, `dialecte` dit les termes de jet admis. */
const optionsDeFormule = (soi: z.ZodType<unknown>, dialecte: DialecteDeFormule): z.ZodType<unknown>[] => {
  /** Les termes `termes`, lus sur un acteur ou un contexte d'application : aucun dans le dialecte `sansActeur`. */
  const deLActeur = (...termes: z.ZodType<unknown>[]) => (dialecte === 'sansActeur' ? [] : termes);
  return [
    nommerNoeud(z.number(), { label: 'nombre' }),
    ...deLActeur(
      termeBonusDe,
      marquerProduit(nommerChamps(z.strictObject({ charOf: charKeySchema }), { charOf: { label: "valeur de caractéristique" } }), 'optionsDeFormule', 'charOf'),
    ),
    ...(dialecte === 'tirage' ? [
      marquerProduit(nommerChamps(z.strictObject({ dice: z.union([nommerNoeud(diceSpecSchema, { label: 'nombre fixe' }), nommerNoeud(desAuDRSchema, { label: 'un par DR' })]) }), { dice: { label: "dés" } }), 'optionsDeFormule', 'dice'),
      marquerProduit(nommerChamps(z.strictObject({ rolled: z.literal(true) }), { rolled: { label: "résultat du jet" } }), 'optionsDeFormule', 'rolled'),
    ] : []),
    ...deLActeur(
      marquerProduit(nommerChamps(z.strictObject({ indiceOf: z.literal(true) }), { indiceOf: { label: "valeur de l’indice" } }), 'optionsDeFormule', 'indiceOf'),
      marquerProduit(nommerChamps(z.strictObject({ stacks: z.literal('self') }), { stacks: { label: "cumuls" } }), 'optionsDeFormule', 'stacks'),
      marquerProduit(nommerChamps(z.strictObject({ engagedAdvantageGap: z.literal(true) }), { engagedAdvantageGap: { label: "écart d’Avantage au contact" } }), 'optionsDeFormule', 'engagedAdvantageGap'),
      marquerProduit(nommerChamps(z.strictObject({ woundsDealt: z.literal(true) }), { woundsDealt: { label: "Blessures infligées" } }), 'optionsDeFormule', 'woundsDealt'),
      // EDOC 047 l.38.
      marquerProduit(nommerChamps(z.strictObject({ degatsDuCoup: z.literal(true) }), { degatsDuCoup: { label: "Dégâts du coup" } }), 'optionsDeFormule', 'degatsDuCoup'),
      // VDM 76 l.76.
      marquerProduit(nommerChamps(z.strictObject({ niDuSort: z.literal(true) }), { niDuSort: { label: "NI du Sort" } }), 'optionsDeFormule', 'niDuSort'),
      // MDG 78 l.33.
      marquerProduit(nommerChamps(z.strictObject({ blessuresMax: z.literal(true) }), { blessuresMax: { label: "Blessures maximales" } }), 'optionsDeFormule', 'blessuresMax'),
      // AA 77 l.35.
      marquerProduit(nommerChamps(z.strictObject({ blessuresRestantes: z.literal(true) }), { blessuresRestantes: { label: "Blessures restantes" } }), 'optionsDeFormule', 'blessuresRestantes'),
      // #5347.
      marquerProduit(nommerChamps(z.strictObject({ misHorsDeCombat: z.literal(true), victime: z.string().min(1).optional() }), { misHorsDeCombat: { label: "mis hors de combat" }, victime: { label: "combattant", texte: { regime: "technique" } } }), 'optionsDeFormule', 'misHorsDeCombat'),
      // MDG 79 l.165.
      marquerProduit(nommerChamps(z.strictObject({ tailleDuNavire: z.literal(true) }), { tailleDuNavire: { label: "Taille du navire" } }), 'optionsDeFormule', 'tailleDuNavire'),
      // MDG 79 l.166 ; Salzenmund 69 l.46.
      marquerProduit(nommerChamps(z.strictObject({ valeurCargaison: z.union([z.literal(true), z.literal('illicite')]) }), { valeurCargaison: { label: "valeur de la cargaison" } }), 'optionsDeFormule', 'valeurCargaison'),
      // LDB 51 l.232-249 ; CRB 076 l.127-138.
      marquerProduit(termeDeBaremeSchema, 'optionsDeFormule', 'bareme'),
    ),
    // LDB 09 l.97 ; LRCC 23 l.197.
    ...(dialecte === 'tirage' ? [marquerProduit(nommerChamps(z.strictObject({ dr: z.union([z.literal(true), z.literal('incantation'), z.literal('option'), z.literal('auteur')]) }), { dr: { label: "DR" } }), 'optionsDeFormule', 'dr')] : []),
    ...(dialecte === 'auDR' ? [marquerProduit(nommerChamps(z.strictObject({ dr: z.union([z.literal(true), z.literal('incantation')]) }), { dr: { label: "DR" } }), 'optionsDeFormule', 'dr')] : []),
    // MDG 79 l.164.
    ...(dialecte !== 'tirage' && dialecte !== 'lie' ? [] : [marquerProduit(nommerChamps(z.strictObject({ tire: z.string().min(1), de: dialecte === 'lie' ? formulaSchema : soi.optional() }), { tire: { label: "valeur liée", texte: { regime: "technique" } }, de: { label: "tirage" } }), 'optionsDeFormule', 'tire')]),
    // #6215 ; ISS 09 l.49.
    ...(dialecte === 'tirage' ? [marquerProduit(nommerChamps(z.strictObject({ surLaCible: soi }), { surLaCible: { label: "sur la cible" } }), 'optionsDeFormule', 'surLaCible')] : []),
    ...deLActeur(
      // ISS 09 l.49 ; AU2 05 l.205.
      marquerProduit(nommerChamps(z.strictObject({ corruption: z.literal(true) }), { corruption: { label: "Corruption" } }), 'optionsDeFormule', 'corruption'),
      // HEPG 47 l.212.
      marquerProduit(nommerChamps(z.strictObject({ mutations: z.literal(true) }), { mutations: { label: "nombre de mutations" } }), 'optionsDeFormule', 'mutations'),
      // Lustria 53 l.73.
      marquerProduit(nommerChamps(z.strictObject({ paPortes: z.literal(true) }), { paPortes: { label: "PA portés" } }), 'optionsDeFormule', 'paPortes'),
      // CRB 021 l.592.
      marquerProduit(nommerChamps(z.strictObject({ paDuBouclier: z.literal(true) }), { paDuBouclier: { label: "PA du bouclier tenu" } }), 'optionsDeFormule', 'paDuBouclier'),
      // MDG 53 l.72.
      marquerProduit(nommerChamps(z.strictObject({ etat: idDe('etat') }), { etat: { label: "pions d’un État", texte: { regime: "technique" } } }), 'optionsDeFormule', 'etat'),
      // MSRC 10 l.77.
      marquerProduit(nommerChamps(z.strictObject({ dosesDuJour: ref('trapping') }), { dosesDuJour: { label: "doses prises ce jour" } }), 'optionsDeFormule', 'dosesDuJour'),
      // HEPG 30.
      marquerProduit(nommerChamps(z.strictObject({ movement: z.literal(true) }), { movement: { label: "Mouvement" } }), 'optionsDeFormule', 'movement'),
      // Lustria 83 l.114.
      marquerProduit(nommerChamps(z.strictObject({ cransSousLaTaille: sizeCategorySchema }), { cransSousLaTaille: { label: "crans sous la Taille" } }), 'optionsDeFormule', 'cransSousLaTaille'),
      // LSS 41 l.41.
      marquerProduit(nommerChamps(z.strictObject({ standing: z.literal(true) }), { standing: { label: "Standing" } }), 'optionsDeFormule', 'standing'),
      // CRB 070 l.527 ; CRB 067 l.366.
      marquerProduit(nommerChamps(z.strictObject({ skillOf: ref('skill') }), { skillOf: { label: "valeur de Compétence" } }), 'optionsDeFormule', 'skillOf'),
      // DPG 21 l.55, l.79.
      marquerProduit(nommerChamps(z.strictObject({ niveauDuTalent: ref('talent') }), { niveauDuTalent: { label: "niveau du Talent" } }), 'optionsDeFormule', 'niveauDuTalent'),
      // LDB 23 l.116.
      marquerProduit(nommerChamps(z.strictObject({ tailleDuLieu: z.literal(true) }), { tailleDuLieu: { label: "Taille du lieu" } }), 'optionsDeFormule', 'tailleDuLieu'),
      // EW 18 l.7-9.
      marquerProduit(nommerChamps(z.strictObject({ reserve: enumNomme({ score: 'son score', marge: 'ce qui la sépare de son maximum' }) }), { reserve: { label: "réserve de son véhicule" } }), 'optionsDeFormule', 'reserve'),
      // DSLF 024 l.43.
      marquerProduit(nommerChamps(z.strictObject({ presents: marquerProduit(nommerChamps(z.strictObject({ radiusM: soi }), { radiusM: { label: "rayon (m)" } }), 'optionsDeFormule', 'presents.radiusM') }), { presents: { label: "personnes présentes" } }), 'optionsDeFormule', 'presents'),
      // DSLF 040 l.17.
      marquerProduit(nommerChamps(z.strictObject({ mise: z.literal(true) }), { mise: { label: "mise" } }), 'optionsDeFormule', 'mise'),
    ),
    marquerProduit(nommerChamps(z.strictObject({ rule: refRegleOptionnelle }), { rule: { label: "règle" } }), 'optionsDeFormule', 'rule'),
    marquerProduit(nommerChamps(z.strictObject({ sum: z.array(soi) }), { sum: { label: "somme" } }), 'optionsDeFormule', 'sum'),
    // VDM 28-33.
    marquerProduit(nommerChamps(z.strictObject({ times: marquerProduit(nommerChamps(z.strictObject({ of: soi, facteur: soi }), { of: { label: "contenu" }, facteur: { label: "facteur" } }), 'optionsDeFormule', 'times.of') }), { times: { label: "multiplicateur" } }), 'optionsDeFormule', 'times'),
    // AA 46 l.45 ; LDB 18 l.110.
    marquerProduit(nommerChamps(z.strictObject({ minimum: z.number().int().nonnegative(), of: soi }), { minimum: { label: "minimum" }, of: { label: "contenu" } }), 'optionsDeFormule', 'minimum'),
    // LDB 85 l.324.
    marquerProduit(nommerChamps(z.strictObject({ parTranche: z.number().int().positive(), of: soi }), { parTranche: { label: "tranche" }, of: { label: "contenu" } }), 'optionsDeFormule', 'parTranche'),
  ];
};

/** `Formula` (`src/engine/ops/formules.ts`) — quantité résolue à l'application (littéral/dés/bonus/Indice/
 *  jet-associé/pions/écart d'Avantage/Blessures infligées/Blessures maximales/mis hors de combat/Taille du navire/valeur de la
 *  cargaison/valeur liée/somme/facteur/borne basse/tranches). Resserré ici sur `CharKey`
 *  (fidèle à `src/engine/ops/formules.ts`), sans risque pour les datasets (vérifié au parse). */
export const formulaSchema: z.ZodType<Formula> = z.lazy(() => z.union(optionsDeFormule(formulaSchema, 'tirage') as [z.ZodType<Formula>, ...z.ZodType<Formula>[]]));

/** `FormuleSansTirage` (`src/engine/ops/formules.ts`, #2817) — quantité LUE AVANT tout jet (portée, cibles, zone
 *  d'un Sort, bonus de DR, modificateur de Test affiché) : la grammaire de `formulaSchema` sans ses
 *  termes de jet, refusés nominativement. */
export const formuleSansTirageSchema: z.ZodType<FormuleSansTirage> = z.lazy(() => z.union(
  optionsDeFormule(formuleSansTirageSchema, 'sansTirage') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => messageDeTermeDeJet(iss.input) },
)) as z.ZodType<FormuleSansTirage>;

/** `FormuleAuDR` (`src/engine/ops/formules.ts`) : quantité lue une fois le Test joué, la grammaire sans tirage plus le DR. */
export const formuleAuDRSchema: z.ZodType<FormuleAuDR> = z.lazy(() => z.union(
  optionsDeFormule(formuleAuDRSchema, 'auDR') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => {
    const terme = termeDeJet(iss.input, (t) => t !== 'dr');
    return terme ? `le terme \`{${terme}}\` est tiré au jet, or cette quantité se lit sans dé, une fois le Test joué. Emploie un littéral, une caractéristique, le DR ou un \`{rule}\` éditable.` : undefined;
  } },
)) as z.ZodType<FormuleAuDR>;

/** Quantité SANS ACTEUR : lue hors de tout porteur et de tout contexte d'application (un modificateur d'Étapes du
 *  profil de voyage), la grammaire réduite au nombre, à la règle (`{rule}`) et à leurs compositions ; évaluée par
 *  `valeurSansActeur` (`src/engine/formule.ts`). MyEdO/game#6498 */
export const formuleSansActeurSchema: z.ZodType<FormuleSansTirage> = z.lazy(() => z.union(
  optionsDeFormule(formuleSansActeurSchema, 'sansActeur') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: () => 'quantité sans acteur : un nombre, une règle (`{rule}`) ou leurs compositions (somme, facteur, minimum, tranches), aucun terme lu sur un acteur ni sur un jet.' },
)) as z.ZodType<FormuleSansTirage>;

/** Le refus d'un prix lié : une valeur liée sans son tirage `de`, sinon un terme de jet hors d'elle. */
const messageDuPrixLie = (f: unknown): string | undefined =>
  f && typeof f === 'object' && 'tire' in f && !('de' in f)
    ? `la valeur liée \`{tire: "${String((f as { tire: unknown }).tire)}"}\` d'un prix se définit ici : donne-lui son tirage \`de\`.`
    : messageDeTermeDeJet(f);

/** `FormuleLiee` (`src/engine/ops/formules.ts`) — le prix d'un nœud `choix` : la grammaire sans tirage, plus la valeur liée
 *  qu'il DÉFINIT (`{tire, de}`), tirée à la porte au départ du Flow (`lierLesTirages`). MDG 79 l.164-166 */
export const formuleLieeSchema: z.ZodType<FormuleLiee> = z.lazy(() => z.union(
  optionsDeFormule(formuleLieeSchema, 'lie') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => messageDuPrixLie(iss.input) },
)) as z.ZodType<FormuleLiee>;

/** Une `FormuleLiee`, ou la relecture `{tire}` d'une valeur que son Flow définit ailleurs (`tiragesDuFlow`). MDG 79 l.164-166 */
export const formuleLieeOuRelueSchema: z.ZodType<FormuleLiee> = z.union([
  nommerNoeud(formuleLieeSchema, { label: 'quantité' }),
  nommerNoeud(nommerChamps(z.strictObject({ tire: z.string().min(1) }), { tire: { label: 'valeur liée relue', texte: { regime: 'technique' } } }), { label: 'valeur relue' }),
]);

/** La grammaire d'une quantité (`formulaSchema`), nommée « formule » en variante d'une union qui l'admet à côté
 *  d'autres formes ; `formulaSchema` garde son nom. */
export const formuleNommee = nommerNoeud(z.lazy(() => formulaSchema), { label: 'formule' });

/** Terme « (Points de Péché) » du porteur du jet — `LDB 40 l.58/62/65/66/70/72`. Lié à
 *  l'EXPANSION d'une rangée de Colère des dieux (`engine/miscast.ts::lierLesOps`), jamais à
 *  l'application de l'op : le Péché est expié AVANT `applyOps` (`noyau/combat/`). */
export const sinPointsSchema = nommerChamps(z.strictObject({ sinPoints: z.literal(true) }), { sinPoints: { label: "Points de Péché" } });

/** `Formula` du dialecte de la Colère des dieux : leur SOMME — la seule composition que le livre imprime
 *  (« 1d10 + (Points de Péché) ») —, une formule GÉNÉRALE, ou le terme de Péché. La somme d'abord : une somme se lit
 *  à la variante qui admet le terme de Péché (`varianteCourante`), jamais à la somme de la formule générale. */
export const formulaSinSchema = z.union([
  nommerChamps(z.strictObject({ sum: z.array(z.union([formuleNommee, sinPointsSchema])) }), { sum: { label: "somme" } }),
  formuleNommee,
  sinPointsSchema,
]);
export type FormuleAuPeche = z.output<typeof formulaSinSchema>;

const PORTE_LE_PECHE = new WeakMap<object, boolean>();

/** Le nœud porte-t-il, à une profondeur quelconque, le terme de Péché (`sinPointsSchema`) ? C'est le
 *  DIALECTE d'un champ de `Formula` lu sur son schéma — un site d'édition le dérive du nœud de son
 *  champ, jamais d'une déclaration à la main. Descente unique `descendre` (`grammaire/descente.ts`) ;
 *  `formulaSchema` n'est pas redescendu, il ne porte pas le terme. */
export function admetLePeche(noeud: unknown): boolean {
  if (!noeud || typeof noeud !== 'object') return false;
  const connu = PORTE_LE_PECHE.get(noeud);
  if (connu !== undefined) return connu;
  let porte = false;
  descendre([noeud], ({ noeud: n }) => {
    if (n === formulaSchema) return 'elaguer';
    if (n !== sinPointsSchema) return;
    porte = true;
    return 'arreter';
  });
  PORTE_LE_PECHE.set(noeud, porte);
  return porte;
}
