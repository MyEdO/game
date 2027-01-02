/** LES VALEURS LIÉES D'UN FLOW : leurs définitions, leur liaison aux dés tirés, et les passages d'un corps répété. MDG 79 l.164 ; #6231 */
import { reecrireFlow } from './marcheDuFlux';
import type { ArbreDeFlow, FormesDeFlow } from '../data/schemas/grammaire/mecanique/fabrique';
import { t } from '../i18n';
import type { Formula } from './ops/formules';
import { type Flow, isFlowNode } from './flowCore';

/** `v` est-il un nœud `quantite`, dont `tire` nomme la valeur choisie ? */
const estUneQuantite = (v: object): v is Extract<Flow, { kind: 'quantite' }> => 'kind' in v && v.kind === 'quantite' && isFlowNode(v);

/** Le corps d'un nœud `repeter`, qui tire ses valeurs liées à chaque passage (`passagesDuFlow`) ; `undefined` ailleurs. */
const corpsRepete = (o: unknown): unknown => (isFlowNode(o) && o.kind === 'repeter' ? o.faire : undefined);

/** Les valeurs LIÉES d'un Flow (`TermeLie`, `engine/ops/formules.ts`) : leurs définitions `{tire, de}` par nom, et les
 *  noms relus `{tire}` sans définition, et ceux que le meneur seul lit (`auMJ`) ; un nœud `quantite` définit son nom dans son `puis`, lié quand le Flow l'atteint. Une
 *  définition en double lève ; celles du corps d'un `repeter` sont à ses passages. PUR. */
export function tiragesDuFlow(flow: unknown): { definitions: Map<string, Formula>; nonLies: string[]; auMJ: ReadonlySet<string> } {
  const definitions = new Map<string, Formula>();
  const auMJ = new Set<string>();
  const lus = new Set<string>();
  const desPassages = new Set<string>();
  const enDouble = (nom: string): never => { throw new Error(`#1652 — valeur liée « ${nom} » définie deux fois dans le même Flow.`); };
  const visiter = (v: unknown, choisies: readonly string[]): void => {
    if (Array.isArray(v)) { v.forEach((x) => visiter(x, choisies)); return; }
    if (!v || typeof v !== 'object') return;
    if (estUneQuantite(v)) {
      if (choisies.includes(v.tire)) enDouble(v.tire);
      [v.min, v.max, v.defaut].forEach((x) => visiter(x, choisies));
      visiter(v.puis, [...choisies, v.tire]);
      return;
    }
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string') {
      if (o.de === undefined) { if (!choisies.includes(o.tire)) lus.add(o.tire); return; }
      if (definitions.has(o.tire) || choisies.includes(o.tire)) enDouble(o.tire);
      definitions.set(o.tire, o.de as Formula);
      if (o.auMJ) auMJ.add(o.tire);
      return;
    }
    const corps = corpsRepete(o);
    if (corps !== undefined) {
      const passage = tiragesDuFlow(corps);
      passage.nonLies.forEach((n) => lus.add(n));
      passage.definitions.forEach((_de, n) => desPassages.add(n));
      return;
    }
    Object.values(o).forEach((x) => visiter(x, choisies));
  };
  visiter(flow, []);
  for (const n of desPassages) if (definitions.has(n)) throw new Error(`#1652 — valeur liée « ${n} » définie deux fois dans le même Flow.`);
  return { definitions, nonLies: [...lus].filter((n) => !definitions.has(n)), auMJ };
}

/** LIE les valeurs tirées d'un Flow : chaque définition `{tire, de}` vaut `valeurDe(de, nom, auMJ)`, demandée UNE fois et
 *  dans l'ordre du document, puis chaque `{tire}` (définition ou relecture) devient sa valeur.
 *  Un Flow sans valeur liée ressort tel quel ; une relecture sans définition lève. Immuable. MDG 79 l.164 */
export function lierLesTirages<F>(flow: F, valeurDe: (de: Formula, nom: string, auMJ: boolean) => Formula): F {
  const { definitions, nonLies, auMJ } = tiragesDuFlow(flow);
  if (nonLies.length) throw new Error(`#1652 — valeurs liées relues sans définition dans le Flow : ${nonLies.join(', ')}.`);
  if (!definitions.size) return flow;
  const valeurs = new Map([...definitions].map(([nom, de]) => [nom, valeurDe(de, nom, auMJ.has(nom))]));
  const lier = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(lier);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string' && !estUneQuantite(v)) {
      const valeur = valeurs.get(o.tire);
      return typeof valeur === 'number' ? valeur * (typeof o.facteur === 'number' ? o.facteur : 1) : valeur ?? v;
    }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, lier(x)]));
  };
  return lier(flow) as F;
}

/** Les passages d'un nœud `repeter`, au plus : ceux qu'il écrit en nombre comme ceux que sa formule rend. #6231 */
export const PASSAGES_AU_PLUS = 20;

type AModificateurs = { modificateurs?: readonly { mod: Formula; parPassage?: true }[] };
/** Le Test `test` au passage `rang` : chaque modificateur `parPassage` compté autant de fois. PDT 73 l.21 */
function auPassage<T>(test: T, rang: number): T {
  const { modificateurs } = test as AModificateurs;
  if (!modificateurs?.some((m) => m.parPassage)) return test;
  return { ...test, modificateurs: modificateurs.map(({ parPassage, ...m }) => (parPassage ? { ...m, mod: { times: { of: m.mod, facteur: rang } } } : m)) };
}

/** Les `fois` passages du nœud `repeter`, en Flows ordinaires joués l'un après l'autre : chacun tire ses valeurs liées sous
 *  un nom à lui, l'invite de ses choix dit son rang, et le modificateur `parPassage` de ses Tests compte ce rang. PURE. #6231 ; PDT 73 l.21 */
export function passagesDuFlow<E, T, C, D, N extends FormesDeFlow>({ faire }: { faire: ArbreDeFlow<E, T, C, D, N> }, fois: number): ArbreDeFlow<E, T, C, D, N>[] {
  const total = Math.min(PASSAGES_AU_PLUS, Math.max(0, Math.trunc(fois)));
  const { definitions } = tiragesDuFlow(faire);
  return Array.from({ length: total }, (_, i) => {
    const renommer = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(renommer);
      if (!v || typeof v !== 'object') return v;
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === 'tire' && typeof x === 'string' && definitions.has(x) ? `${x}#${i + 1}` : renommer(x)]));
    };
    const passage = renommer(faire) as ArbreDeFlow<E, T, C, D, N>;
    return total === 1 ? passage : reecrireFlow(passage, (n) => (n.kind === 'choix' ? { ...n, invite: t('flow.passage', { invite: (n as unknown as { invite: string }).invite, n: i + 1, total }) }
      : n.kind === 'test' ? { ...n, test: auPassage((n as unknown as { test: T }).test, i + 1) } : n));
  });
}
