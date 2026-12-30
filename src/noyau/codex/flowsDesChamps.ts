/** Les effets que joue une entrée, à sa fiche : tout Flow, tout effet déclenché et toute op passive que portent les champs
 *  qu'on lui nomme, trouvés par leur forme et nommés par le schéma de leur dataset. */
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { isFlowNode, type Condition, type TriggeredEffect } from '../../engine/flowCore';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { enfantsDe, ouverts } from '../../data/schemas/grammaire/descente';
import { libelleDeValeur, metaDesChamps } from '../../data/schemas/grammaire/meta';
import { metaPourFichier, noeudDuChamp } from '../../data/schemas/validate';
import { type CodexSection, ETATS_DU_CODEX, type Rubrique, sectionARubriques } from './fiche';
import { estObjet } from '../../lib/objet.mjs';
import { effectsSection, passiveSection, spellFlowSection } from './describe';
import { libelleDuChamp } from './editFields';
import { humanizeCondition } from './mots/conditions';

/** Le champ `cle` tel que le nomme l'un des nœuds `noeuds`. */
const champNomme = (noeuds: readonly unknown[], cle: string) => noeuds.map((n) => metaDesChamps(n)?.[cle]).find((m) => m !== undefined);
const elementsDe = (noeuds: readonly unknown[]): unknown[] => noeuds.flatMap(enfantsDe).filter((e) => e.segment === '[]').map((e) => e.noeud);
const sousLeChamp = (noeuds: readonly unknown[], cle: string): unknown[] => noeuds.flatMap(enfantsDe).filter((e) => e.cle === cle).map((e) => e.noeud);

/** Ce qui nomme l'élément `v` d'une liste : son libellé, la valeur de son `id` au schéma, sinon la Condition qui l'ouvre. */
function nomDeLElement(noeuds: readonly unknown[], v: unknown, cat: Catalogue): string | undefined {
  if (!estObjet(v)) return undefined;
  if (typeof v.label === 'string') return v.label;
  if (typeof v.id === 'string') return sousLeChamp(noeuds, 'id').map((n) => libelleDeValeur(n, v.id as string)).find((l) => l !== v.id) ?? v.id;
  return estObjet(v.when) ? humanizeCondition(v.when as unknown as Condition, ETATS_DU_CODEX, false, cat) : undefined;
}

/** Les effets que porte `valeur`, dont les nœuds de schéma sont `noeuds`, chacun sous les noms `noms` de ce qui le porte. */
function rubriquesDe(noeuds: readonly unknown[], valeur: unknown, noms: readonly string[], cat: Catalogue): Rubrique[] {
  const rubrique = (section: CodexSection | null): Rubrique[] => [{ label: noms.join(' · '), de: [section] }];
  if (isFlowNode(valeur)) return rubrique(spellFlowSection(valeur as Flow, ETATS_DU_CODEX, undefined, cat));
  const ici = ouverts(noeuds, valeur);
  if (Array.isArray(valeur)) {
    if (valeur.every((v) => estObjet(v) && 'trigger' in v)) return rubrique(effectsSection(valeur as TriggeredEffect[], ETATS_DU_CODEX, undefined, cat));
    if (valeur.every((v) => estObjet(v) && 'op' in v)) return rubrique(passiveSection(valeur as GameOp[], undefined, cat));
    const elements = elementsDe(ici);
    return valeur.flatMap((v) => {
      const nom = nomDeLElement(ouverts(elements, v), v, cat);
      return rubriquesDe(elements, v, nom === undefined ? noms : [...noms, nom], cat);
    });
  }
  if (!estObjet(valeur)) return [];
  return Object.entries(valeur).flatMap(([cle, v]) => {
    const champ = champNomme(ici, cle);
    return rubriquesDe(sousLeChamp(ici, cle), v, champ && !champ.transparent ? [...noms, champ.label] : noms, cat);
  });
}

/** Les nœuds des rangées de la liste que porte le champ `liste` sous `noeuds`. */
const rangeesSous = (noeuds: readonly unknown[], liste: string): unknown[] => elementsDe(ouverts(sousLeChamp(ouverts(noeuds), liste)));

/** Les sections des champs `cles` de l'entrée `e`, chacune titrée du libellé de son champ : l'effet qu'il porte, ou une
 *  rubrique par effet qu'il compose. `e` est une entrée du dataset `fichier`, ou une rangée de la liste que `sous` y
 *  adresse, champ après champ. */
export function sectionsDesFlows<E extends object>(fichier: string, e: E, cles: readonly (keyof E & string)[], cat: Catalogue, sous?: readonly [champ: string, liste?: string]): (CodexSection | null)[] {
  const meta = metaPourFichier(fichier);
  const rangees = sous && (sous[1] ? rangeesSous([noeudDuChamp(fichier, sous[0])], sous[1]) : elementsDe(ouverts([noeudDuChamp(fichier, sous[0])])));
  return cles.map((cle) => {
    const valeur: unknown = e[cle];
    if (valeur === undefined || valeur === null) return null;
    const title = rangees ? champNomme(ouverts(rangees), cle)?.label ?? cle : libelleDuChamp(cle, { meta }, cat);
    return sectionARubriques(title, rubriquesDe(rangees ? sousLeChamp(ouverts(rangees), cle) : [noeudDuChamp(fichier, cle)], valeur, [], cat));
  });
}
