/**
 * LECTEUR du registre des RÈGLES OPTIONNELLES (« règles maison ») — SOURCE UNIQUE de la valeur
 * effective d'une règle.
 *
 * Le CATALOGUE (libellé, aide, groupe, forme du contrôle, défaut, bornes, action attachée) vit en
 * DONNÉE : `src/data/reglesOptionnelles.json` (schéma `src/data/schemas/defs/regles/reglesOptionnelles.ts`,
 * éditable au Compendium). Ce module garde les TYPES et la lecture : `rule(id)` = surcharge posée hors partie (tests,
 * démarrage d'un projet) ⊕ règle du catalogue de la partie branchée ⊕ défaut de la donnée. Les règles d'une partie vivent dans son catalogue, que l'hôte
 * compose et remet (`EntreesDeLaPartie.catalogue`, `Partie.recomposer`) ; le propriétaire du jeu branche ici le lecteur
 * de ce catalogue (`brancherLeCatalogue`) et signale ses règles (`signalerLesRegles`), fossile 4 de
 * `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1. Hors partie, les règles sont les surcharges posées hors partie
 * (`setRule`, `resetRule`, `surchargerUneSaisie`, lues par `surchargesHorsPartie`), que posent les tests et le démarrage
 * d'un projet qui calcule hors partie. Module FEUILLE pur : aucune dépendance store/UI.
 *
 * Réf. : la citation de chaque règle est portée par son champ `ref` (livre + chapitre, et la ligne
 * quand le passage en porte une) ; les formes réelles sont mesurées au schéma de la donnée.
 */
import reglesOptionnellesJson from '../data/reglesOptionnelles.json';
import { datasetDe, type EntreeDe } from '../data/schemas/datasets';
import type * as reglesOptionnellesDef from '../data/schemas/defs/regles/reglesOptionnelles';
import { valeurConforme } from '../data/schemas/grammaire/formeDeControle';
import { bumperLesRegles, memoParVersion } from '../data/versionDataset';
import type { IdsParEspace, ValeurDeRegle } from '../data/schemas/_ids.generated';
import { composer, coeurDeLaPartie, entreeDe, regle as regleDuCatalogue, regleOffertePour, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import type { RaisonDuRefus } from './raisonsDuRefus';

/** Id d'une règle optionnelle : l'espace `reglesOptionnelles.json` de `IdsParEspace` — un id retiré du dataset ne compile plus. */
export type RegleOptionnelleId = IdsParEspace['reglesOptionnelles.json'];

/** Une règle optionnelle du registre, au type de son schéma (`data/schemas/defs/regles/reglesOptionnelles.ts`) et à la forme
 *  de son contrôle, que ce schéma refuse incomplète (`ecartsDeLaRegle`). L'ACTION attachée (`action`) est rendue
 *  sous sa rangée quand la règle vaut `when` ; son `run` nomme l'action du store, que le moteur n'appelle jamais : la
 *  vue la résout génériquement sur le store (`HouseRulesModal`). */
export type OptionalRule = EntreeDe<typeof reglesOptionnellesDef>;

/** Valeur d'une règle optionnelle SANS sa règle — surcharges stockées, persistées ou saisies, que `valeurConforme`
 *  juge contre leur règle. La valeur d'UNE règle est `ValeurDeRegle[id]`. */
export type RuleValue = OptionalRule['default'];

/**
 * LE registre, LU de la donnée. Ajouter une règle optionnelle = ajouter une entrée à
 * `src/data/reglesOptionnelles.json` (et un SEUL point de lecture dans son module métier via
 * `rule(id)`). Les règles de Test pilotent `testPolicy.getTestPolicy()`. La MÊME référence de
 * tableau que le module JSON (singleton ESM) : une édition au Compendium (`setDataset`, splice en
 * place) est vue en direct par le moteur.
 */
export const OPTIONAL_RULES = datasetDe<typeof reglesOptionnellesDef>(reglesOptionnellesJson);

// Le registre de l’hôte reste disponible même sous un livre partiel.
const catalogueDesRegles = memoParVersion('reglesOptionnelles', () =>
  composer({ 'reglesOptionnelles.json': OPTIONAL_RULES }, { regles: {} }),
);
function regleParId(id: string): OptionalRule | undefined {
  const cat = catalogueBranche();
  return (cat && entreeDe('reglesOptionnelles', id, cat)) ?? entreeDe('reglesOptionnelles', id, catalogueDesRegles());
}
const overrides = new Map<string, RuleValue>();
/** Le lecteur du catalogue de la partie branchée, `null` hors partie. */
let lireLeCatalogue: (() => Catalogue) | null = null;
/** Les dernières règles signalées (`signalerLesRegles`), `null` après une écriture des surcharges (`surchargesChangees`). */
let reglesSignalees: Readonly<Record<string, unknown>> | null = {};

/** Branche le lecteur `lire` du catalogue de la partie branchée, ou le retire (`null`) : écrit par le seul propriétaire
 *  du jeu (`noyau/proprietaireDuJeu.ts`). */
export function brancherLeCatalogue(lire: (() => Catalogue) | null): void {
  lireLeCatalogue = lire;
}

/** Le catalogue de la partie branchée, `null` hors partie. */
export function catalogueBranche(): Catalogue | null {
  return lireLeCatalogue?.() ?? null;
}

/** Ce que rend `lire`, joué sous le catalogue `cat` à la place de celui de la partie branchée, qui revient ensuite. */
export function lireSousLeCatalogue<T>(cat: Catalogue, lire: () => T): T {
  const avant = lireLeCatalogue;
  lireLeCatalogue = () => cat;
  try {
    return lire();
  } finally {
    lireLeCatalogue = avant;
  }
}

/** Signale les règles `regles` du catalogue branché : les mémos clés sur les règles se recalculent (`bumperLesRegles`)
 *  si elles diffèrent des dernières signalées. */
export function signalerLesRegles(regles: Readonly<Record<string, unknown>>): void {
  if (reglesSignalees && memesRegles(regles, reglesSignalees)) return;
  reglesSignalees = regles;
  bumperLesRegles();
}

/** Définition d'une règle (métadonnée pour l'auto-rendu du panneau). */
export function ruleDef(id: string): OptionalRule | undefined {
  return regleParId(id);
}

/** La règle `id` du registre ; un id hors du registre LÈVE (#1463 LD.1, #2995). */
function regleExigee(id: string): OptionalRule {
  const regle = regleParId(id);
  if (!regle) throw new Error(t('refus.regleOptionnelleInconnue', { id }));
  return regle;
}

/** Valeur EFFECTIVE d'une règle, au type de SA règle (`ValeurDeRegle`) : surcharge posée hors partie (tests, démarrage
 *  d'un projet) si présente, sinon sa valeur sous le catalogue branché (`regle`), sinon son défaut. Toute surcharge passe
 *  `valeurConforme` (`setRule`), tout défaut le schéma de la donnée. Une règle non offerte sous le cœur de la partie
 *  branchée LÈVE, surcharge comprise. #6162 */
export function rule<I extends RegleOptionnelleId>(id: I): ValeurDeRegle[I];
export function rule(id: RegleOptionnelleId): RuleValue {
  const regle = regleExigee(id);
  const cat = catalogueBranche();
  const coeur = coeurDeLaPartie(cat);
  if (!regleOffertePour(regle, coeur)) throw new Error(t('houseRules.refus.horsCoeur', { id, coeur }));
  if (overrides.has(id)) return overrides.get(id)!;
  return cat ? regleDuCatalogue(id, cat) : regle.default;
}

/** Surcharge posée hors partie, au type de SA règle (`ValeurDeRegle`). */
export function setRule<I extends RegleOptionnelleId>(id: I, value: ValeurDeRegle[I]): void {
  surcharger(id, value);
}

/** Surcharge d'une valeur SAISIE hors du code, posée hors partie (démarrage d'un projet, test), que seul le runtime juge
 *  contre sa règle. */
export function surchargerUneSaisie(id: RegleOptionnelleId, value: RuleValue): void {
  surcharger(id, value);
}

/** Écriture et lecture jugent par le même verdict (`refusDeSurcharge`) : un id hors du registre ou une valeur non
 *  conforme LÈVE (#1463 LD.1). */
function surcharger(id: RegleOptionnelleId, value: RuleValue): void {
  const refus = refusDeSurcharge(id, value);
  if (refus) throw new Error(JSON.stringify(refus));
  overrides.set(id, value);
  surchargesChangees();
}

/** Retire la surcharge de la règle `id`. */
export function resetRule(id: RegleOptionnelleId): void {
  regleExigee(id);
  if (overrides.delete(id)) surchargesChangees();
}

/** Les surcharges posées hors partie, en instantané. */
export function surchargesHorsPartie(): Readonly<Record<string, RuleValue>> {
  return Object.fromEntries(overrides);
}

/** Retire toutes les surcharges. */
export function effacerLesSurcharges(): void {
  if (!overrides.size) return;
  overrides.clear();
  surchargesChangees();
}

/** Les mémos clés sur les règles se recalculent, et le prochain signal aussi : ils ont lu les surcharges écrites. */
function surchargesChangees(): void {
  reglesSignalees = null;
  bumperLesRegles();
}

/** Un jeu de règles typé par id du registre, chaque valeur au type de SA règle (scénario, entrées d'une partie). */
export type JeuDeRegles = { readonly [I in RegleOptionnelleId]?: ValeurDeRegle[I] };

/** Deux jeux de règles maison portent-ils les mêmes valeurs ? */
export const memesRegles = (a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([id, v]) => b[id] === v);

/** Pourquoi la surcharge `v` de la règle `id` ne se pose pas — un id hors du registre, ou une valeur non conforme à
 *  sa règle (`valeurConforme`) —, `undefined` si elle se pose. SEUL juge d'une surcharge : écriture (`setRule`) et
 *  documents persistés (`refusDesSurcharges`). */
function refusDeSurcharge(id: string, v: unknown): RaisonDuRefus | undefined {
  const regle = regleParId(id);
  if (!regle) return { motif: 'regleOptionnelleInconnue', id };
  return valeurConforme(regle, v) ? undefined : { motif: 'valeurNonConforme', id, valeur: JSON.stringify(v) };
}

/** Une surcharge refusée : l'id qu'elle nomme et la raison du refus. */
export interface RefusDeSurcharge {
  id: string;
  raison: RaisonDuRefus;
}

/** Les surcharges refusées d'un jeu venu d'HORS du corpus (sauvegarde, `localStorage`, en-tête d'une partie de
 *  l'hôte texte), dans l'ordre du jeu ; `[]` = le jeu se charge entier. */
export function refusDesSurcharges(o: Readonly<Record<string, unknown>>): RefusDeSurcharge[] {
  return Object.entries(o).flatMap(([id, v]) => {
    const raison = refusDeSurcharge(id, v);
    return raison ? [{ id, raison }] : [];
  });
}
