/** Les sélecteurs de classe de jsdom lus d'un index par racine : à chaque mutation, un attribut de style compris, jsdom relit sinon tout l'arbre pour chaque
 *  classe cherchée (`indexedCandidates`, `lib/jsdom/living/css/match/selector.js`). MyEdO/game#8108 */
import { createRequire } from 'node:module';

interface Candidats { _update(): void; _list: Noeud[] }
interface Compose { subclasses: readonly { kind: string; value: string }[] }
interface Requetes { selectorCandidates?: Pick<ParClasse, 'get' | 'set'> }
interface Noeud {
  nodeType: number; _localName?: string; firstChild: Noeud | null; nextSibling: Noeud | null; parentNode: Noeud | null;
  _ownerDocument: { compatMode: string };
  _attributesByNameMap: Map<string, { _value: string }[]>;
  _getMemoizedQueries(): Requetes;
  _invalidateCaches(): void;
  /** Le rang de la dernière mutation de l'arbre ou d'une classe sous ce nœud, et l'index qu'on en a fait. */
  mutationDesClasses?: number;
  parClasse?: ParClasse;
}

const separees = new Map<string, readonly string[]>();
/** Les classes que dit l'attribut `valeur`, chacune une fois. */
function classesDe(valeur: string): readonly string[] {
  let lues = separees.get(valeur);
  if (!lues) separees.set(valeur, (lues = [...new Set(valeur.split(/[\t\n\f\r ]+/).filter(Boolean))]));
  return lues;
}

/** Les candidats des sélecteurs cherchés sous `racine` : ceux d'une classe à l'index, refait à la première lecture qui suit une mutation de l'arbre ou d'une
 *  classe, celui de chaque dessin (`svg`) gardé tant que rien n'y change ; les autres, tels que jsdom les retient. */
class ParClasse {
  private autres = new WeakMap<Compose, Candidats>();
  private lueA = -1;
  private index = new Map<string, (Noeud | ParClasse)[]>();
  private listes = new Map<string, Noeud[]>();
  constructor(private readonly racine: Noeud) {}
  /** Oublie ce que jsdom retenait avant sa dernière mutation. */
  rouvert(): this {
    this.autres = new WeakMap();
    return this;
  }
  get(compose: Compose): Candidats | undefined {
    const classe = this.racine._ownerDocument.compatMode === 'BackCompat' ? undefined : compose.subclasses.filter((s) => s.kind === 'class').pop()?.value;
    return classe === undefined ? this.autres.get(compose) : { _update() {}, _list: this.deClasse(classe) };
  }
  set(compose: Compose, candidats: Candidats): void {
    this.autres.set(compose, candidats);
  }
  /** Les éléments de classe `classe` sous la racine, dans l'ordre de l'arbre. */
  private deClasse(classe: string): Noeud[] {
    const index = this.aJour();
    let liste = this.listes.get(classe);
    if (!liste) this.listes.set(classe, (liste = (index.get(classe) ?? []).flatMap((e) => (e instanceof ParClasse ? e.deClasse(classe) : e))));
    return liste;
  }
  private aJour(): ParClasse['index'] {
    const { racine } = this, mutation = racine.mutationDesClasses!;
    if (this.lueA === mutation) return this.index;
    const index: ParClasse['index'] = new Map();
    const porter = (classe: string, e: Noeud | ParClasse) => { (index.get(classe) ?? index.set(classe, []).get(classe)!).push(e); };
    for (let n = racine.firstChild, suivant: Noeud | null; n; n = suivant) {
      const valeur = n.nodeType === 1 && n._attributesByNameMap.get('class')?.[0]._value;
      if (valeur) for (const c of classesDe(valeur)) porter(c, n);
      const dessin = n._localName === 'svg' ? (n.parClasse ??= new ParClasse(n)) : undefined;
      if (dessin) for (const c of dessin.aJour().keys()) porter(c, dessin);
      suivant = dessin ? null : n.firstChild;
      for (let m: Noeud | null = n; !suivant && m && m !== racine; m = m.parentNode) suivant = m.nextSibling;
    }
    this.lueA = mutation;
    this.listes = new Map();
    return (this.index = index);
  }
}

const jsdom = createRequire(import.meta.url);
const noeuds = (jsdom('jsdom/lib/jsdom/living/nodes/Node-impl.js') as { implementation: { prototype: Noeud } }).implementation.prototype;
const elements = (jsdom('jsdom/lib/jsdom/living/nodes/Element-impl.js') as { implementation: { prototype: { _attributeChangeSteps(nom: string, ...reste: unknown[]): void } } }).implementation.prototype;

/** Pose l'index sur les prototypes de jsdom, qu'un processus d'essais garde d'un fichier à l'autre. */
function poserLIndex(): void {
  const { _getMemoizedQueries: requetesDe, _invalidateCaches: invalider } = noeuds, { _attributeChangeSteps: changerLAttribut } = elements;
  let mutations = 0;
  noeuds.mutationDesClasses = mutations;
  /** L'invalidation qui vient ne change ni l'arbre ni une classe. */
  let sansEffet = false;
  noeuds._getMemoizedQueries = function () {
    const requetes = requetesDe.call(this);
    requetes.selectorCandidates ??= (this.parClasse ??= new ParClasse(this)).rouvert();
    return requetes;
  };
  noeuds._invalidateCaches = function () {
    if (!sansEffet) {
      mutations += 1;
      this.mutationDesClasses = mutations;
      for (let n = this.parentNode; n; n = n.parentNode) n.mutationDesClasses = mutations;
    }
    sansEffet = false;
    invalider.call(this);
  };
  elements._attributeChangeSteps = function (nom, ...reste) {
    sansEffet = nom !== 'class';
    changerLAttribut.call(this, nom, ...reste);
  };
}
if (!('mutationDesClasses' in noeuds)) poserLIndex();
