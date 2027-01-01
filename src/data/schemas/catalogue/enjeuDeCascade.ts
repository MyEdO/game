import type { z } from 'zod';
import type { CibleEnVue } from '../../../engine/ruleRefs';
import { effectRef, type EffectSource } from '../../../engine/types';
import type { IdsParEspace } from '../_ids.generated';
import type { authoredStakeSchema } from '../grammaire/mecanique/tests';
import type { Catalogue } from './catalogue';
import {
  categorieDeLEntreeDeLEnjeu, enjeuParle, estDansLePool, interpolerLEnjeu, texteDeLEnjeu, type StakeDataset, type StakeKey,
} from './enjeux';
import { cibleEnVue, entreeDuCodex, libelleDeLaCible } from './libelles';
import { cibleCodex } from './references';

/** Coordonnée de l'enjeu et valeurs calculées par l'étape. */
export interface CatalogStake {
  key: StakeKey;
  values?: Record<string, string | number>;
}

/** Le genre d'enjeu de la famille `D` : l'id d'une entrée de `stakes.json` de cette cascade, ou celui de l'entité que
 *  nomme une famille sans entrée d'enjeu à elle (météo, État, Activité). */
export type GenreDEnjeu<D extends StakeDataset> = `stakes.json?cascade=${D}` extends keyof IdsParEspace ? IdsParEspace[`stakes.json?cascade=${D}`] : string;

type OptionsDEnjeu = Pick<StakeKey, 'entryId' | 'entryCategory'> & Pick<CatalogStake, 'values'>;

/** Construit l'enjeu d'une étape après validation de sa clé dans le catalogue. */
export function stakeRef<D extends StakeDataset>(
  dataset: D, kind: GenreDEnjeu<D>, opts: OptionsDEnjeu | undefined, cat: Catalogue,
): CatalogStake & { key: { dataset: D } } {
  if (!texteDeLEnjeu({ dataset, kind }, cat)) {
    throw new Error(`stakeRef('${dataset}/${kind}') : aucune entrée d'enjeu — une surface qui LANCE dit ce qu'elle met en jeu`);
  }
  return {
    key: {
      dataset, kind,
      ...(opts?.entryId ? { entryId: opts.entryId } : {}),
      ...(opts?.entryCategory ? { entryCategory: opts.entryCategory } : {}),
    },
    ...(opts?.values ? { values: opts.values } : {}),
  };
}

export function combatStakeRef(
  id: IdsParEspace['stakes.json?cascade=combat'], opts: OptionsDEnjeu | undefined, cat: Catalogue,
): CatalogStake {
  return stakeRef('combat', id, opts, cat);
}

/** L'enjeu d'agir malgré un effet de source `source`, dont la fiche dit la règle. LDB 71 l.35 */
export function enjeuDAgirMalgre(source: EffectSource | undefined, cat: Catalogue): CatalogStake {
  const fiche = cibleEnVue(effectRef({ source }));
  return combatStakeRef('agir-malgre-effet', fiche && { entryId: fiche.id, entryCategory: fiche.category }, cat);
}

/** Un Enjeu dérivé garde l'identité de l'entité qui exige le Test. */
export interface DerivedStake {
  from: EffectSource;
}

/** Le nom et la fiche que montre le porteur d'un Enjeu, sous le catalogue de la partie ; `undefined` sans fiche. */
export function porteurDEnjeu(from: EffectSource, cat: Catalogue): { fiche: CibleEnVue; label: string } | undefined {
  const cible = effectRef({ source: from });
  return cible && entreeDuCodex(cible.category, cible.id, cat) && { fiche: cibleEnVue(cible), label: libelleDeLaCible(cible, cat) };
}

/** Un enjeu dérivé parle quand son porteur existe dans le catalogue qui juge le jet. */
export function enjeuParleSousCatalogue(stake: Parameters<typeof enjeuParle>[0] | DerivedStake, cat: Catalogue): boolean {
  return stake && 'from' in stake ? !!porteurDEnjeu(stake.from, cat) : enjeuParle(stake);
}

/** L'Enjeu dérivé de l'entité `from`, que porte une fiche sous `cat`. */
export function derivedStake(from: EffectSource, cat: Catalogue): DerivedStake {
  if (!porteurDEnjeu(from, cat)) throw new Error(`derivedStake('${from.kind}/${from.id}') : aucune fiche — une surface qui LANCE dit ce qu'elle met en jeu`);
  return { from: { kind: from.kind, id: from.id, ...(from.tue ? { tue: true } : {}) } };
}

/** ENJEU AUTHORÉ par un DOCUMENT DE CONTENU (Flow d'une scène/campagne), la sortie d'`authoredStakeSchema` —
 *  arbitrage user 2026-08-12 (#1262) : « l'enjeu d'un Flow authoré s'AUTHORE DANS LA SCÈNE — champ stake dans
 *  l'éditeur de Flow, comme le reste du contenu de campagne ». Son enjeu voyage avec le document (JSON
 *  portable), il ne pointe aucun dataset app-owned.
 *
 *  RÉSERVÉ au contenu : `src/noyau`/`src/engine` n'en écrivent aucun (`murs/jet-declare`). Aucun foyer de règle : le
 *  document ne renvoie à aucune fiche Codex. */
export type AuthoredStake = z.output<typeof authoredStakeSchema>;

/** ENJEU d'une entrée de jet (étape de cascade, pending, `FlowTest`) : réf de dataset, texte authoré
 *  par le document, OU dérivé de l'entité porteuse. Les trois passent par la MÊME porte de résolution
 *  (`resolveStake`) — une surface n'en connaît toujours qu'une. */
export type StakeRef = CatalogStake | AuthoredStake | DerivedStake;

/** ENJEU RÉSOLU rendu par la surface : le texte de la donnée (trous remplis) + la fiche de règle
 *  DÉRIVÉE de la même entrée — le producteur ne nomme ni l'un ni l'autre.
 *  `text` ABSENT = l'entrée ne porte pas de gabarit (son issue se lit en chips d'ops, #1117) : la
 *  surface ne rend PAS de phrase, le foyer de règle reste servi. */
export interface ResolvedStake {
  text?: string;
  rule?: { category: string; id: string };
}

/** Fiche de l'ENTRÉE jouée par un `kind` — TABLE DES PORTES vers le foyer de la règle (`categorieDeLEntreeDeLEnjeu`).
 *  (a) DÉCLARATIVE : l'enjeu `kind` de `stakes.json` déclare `entryCategory`, la même à chaque tirage — porte par
 *      défaut, elle PRIME sur les suivantes.
 *  (b) DYNAMIQUE BORNÉE : le producteur fournit `key.entryCategory`, valide seulement si la catégorie
 *      a un pool (`categorieAPool`) — pour un `kind` jouant sur N catégories connues au tirage
 *      (les Critiques par localisation).
 *  (c) PAR LA SOURCE : le dataset pose `entryFromSource: true` (schéma `defs/regles/stakes.ts`),
 *      qui déclare que la catégorie ne se connaît qu'au RUNTIME — le producteur la tire de
 *      `ActiveEffect.source` (`CATEGORY_BY_SOURCE_KIND`) et la verse par la porte (b) ; le kind
 *      `agir-malgre-effet` en vit (un même gate est exigé par un objet, un Talent, une maladie…).
 *      CRITÈRE : `entryFromSource` ne se déclare que si la catégorie est irréductiblement dynamique
 *      (le même `kind` sert N natures de source) — si une déclaration statique peut la dire, c'est
 *      (a) ou (b).
 *  Une catégorie déclarée sans pool est refusée au parse de `stakes.json` (`schemas/defs/regles/stakes.ts`).
 *  `undefined` si la clé ne nomme pas d'entrée, si le `kind` n'a pas de catégorie d'entrées, ou si l'id est inconnu
 *  (repli DÉCLARÉ sur la fiche du `kind`). */
function entryRule(key: StakeKey, cat: Catalogue): { category: string; id: string } | undefined {
  const category = key.entryId === undefined ? undefined : categorieDeLEntreeDeLEnjeu(key, cat);
  return category !== undefined && estDansLePool(category, key.entryId!, cat) ? { category, id: key.entryId! } : undefined;
}

/** L'entrée d'enjeu de la clé : son texte (`texteDeLEnjeu`) et le foyer de sa règle. */
function stakeEntry(key: StakeKey, cat: Catalogue): { text?: string; rule?: { category: string; id: string } } | undefined {
  const lu = texteDeLEnjeu(key, cat);
  if (!lu) return undefined;
  const text = lu.texte !== undefined ? { text: lu.texte } : {};
  // MÉTÉO : la condition `key.kind` est le foyer de la règle.
  if (key.dataset === 'meteo') return { ...text, rule: { category: 'weatherConditions', id: key.kind } };
  // RÉCUPÉRATION d'un État : l'État `key.kind` est le foyer de la règle.
  if (key.dataset === 'etat') return { ...text, rule: { category: 'etats', id: key.kind } };
  if (key.dataset === 'activite') {
    // ACTIVITÉS : le FOYER par DÉFAUT est l'Activité ELLE-MÊME (catégorie Codex `activities`, où vit sa `desc`
    // verbatim) — une fiche `regles.json` doublon serait le péché de l'amendement A. Une entrée peut NOMMER un autre
    // foyer (`rule`) quand la règle vit ailleurs (Augure → la table des Symboles).
    return { ...text, rule: lu.foyer ? cibleCodex(lu.foyer) : { category: 'activities', id: key.kind } };
  }
  // CASCADES (`stakes.json`) : la fiche de l'ENTRÉE jouée PRIME sur celle du `kind` (une étape « Blessé » renvoie au
  // symptôme Blessé, pas à l'intro du chapitre des maladies ; la maladie contractée, la manœuvre subie, la chanson
  // chantée) ; à défaut, le foyer que l'entrée déclare. Entrée SANS gabarit : le foyer voyage seul.
  const rule = entryRule(key, cat) ?? (lu.foyer ? cibleCodex(lu.foyer) : undefined);
  return { ...text, ...(rule ? { rule } : {}) };
}

/** RÉSOLVEUR UNIQUE d'enjeu (#1117) — la seule porte qui transforme une `StakeRef` en texte affichable.
 *  FAIL-CLOSED aux DEUX bouts : une clé sans entrée JETTE (une surface qui demande son enjeu et n'en
 *  reçoit AUCUN en silence, c'est l'étape muette qu'on a supprimée), et un trou sans valeur JETTE
 *  aussi (un « {driftKm} » affiché tel quel serait un texte cassé rendu au joueur).
 *  Une entrée SANS gabarit rend un enjeu sans `text` : ce n'est pas un silence — son issue est dite
 *  par les chips d'ops du jet, et son foyer de règle reste rendu.
 *  ENJEU AUTHORÉ (`AuthoredStake`, Flow d'un document de scène) : le document EST la source, il n'y a
 *  ni entrée à chercher ni trou à remplir — le texte sort tel qu'authoré, sans foyer de règle.
 *  ENJEU DÉRIVÉ (`DerivedStake`) : l'entité porteuse EST ce qui se joue — son LIBELLÉ est résolu ICI
 *  (l'étape ne porte que des ids) et sa fiche est le foyer de règle. La porte reste UNIQUE : la
 *  surface ne connaît toujours que `resolveStake`. */
export function resolveStake(ref: StakeRef, cat: Catalogue): ResolvedStake {
  if ('from' in ref) {
    const found = porteurDEnjeu(ref.from, cat);
    if (!found) throw new Error(`resolveStake(dérivé '${ref.from.kind}/${ref.from.id}') : entité porteuse introuvable — une surface qui LANCE dit ce qu'elle met en jeu`);
    return { text: `Ce qui se joue : ${found.label}.`, rule: regleDeLEnjeu(ref, cat) };
  }
  if ('authored' in ref) {
    if (!enjeuParle(ref)) throw new Error('resolveStake(authoré) : enjeu vide — un Flow qui LANCE dit ce qu\'il met en jeu');
    return { text: ref.authored };
  }
  const entry = stakeEntry(ref.key, cat);
  if (!entry) {
    throw new Error(`resolveStake('${ref.key.dataset}/${ref.key.kind}') : aucune entrée d'enjeu — une surface qui LANCE dit ce qu'elle met en jeu`);
  }
  const text = interpolerLEnjeu(ref, entry.text);
  return { ...(text ? { text } : {}), ...(entry.rule ? { rule: entry.rule } : {}) };
}

/** La fiche de règle de l'enjeu `ref`, sans son texte : le foyer de l'entrée d'un dataset, la fiche de l'entité porteuse
 *  d'un enjeu dérivé ; aucune pour un enjeu authoré. Celle que `resolveStake` sert. */
export function regleDeLEnjeu(ref: StakeRef, cat: Catalogue): ResolvedStake['rule'] {
  if ('authored' in ref) return undefined;
  if (!('from' in ref)) return stakeEntry(ref.key, cat)?.rule;
  const found = porteurDEnjeu(ref.from, cat);
  return found?.fiche;
}
