/**
 * FORME UNIQUE D'UNE NOTION (#1463), mesurée sur le SCHÉMA : une notion n'a qu'une forme quand chaque valeur commune à
 * deux structures y est la MÊME feuille. Une structure est un nœud objet d'un document authoré (`schemasNommes`), hors
 * racine, entrée et enveloppe (`CLES_ENVELOPPE`). Trois écarts, sans stock :
 *   nonValidant   un nœud `unknown`, `any` ou `custom`, qui ne dit aucune forme ;
 *   jumelles      deux structures de mêmes clés et de même forme, dont une clé commune n'est pas la même feuille ;
 *   homonymes     deux structures sous un même nom de champ, dont les feuilles communes divergent en majorité.
 *
 * MÊME FEUILLE (`identites`) : le même nœud, ses enveloppes ouvertes, ou celui dont il resserre les bornes ; la même
 * déclaration d'id (`FeuilleDId`), la même classe de produit (`classeDeProduit`), les mêmes valeurs littérales ; une union
 * vaut aussi son unique branche non littérale. Ne se comparent pas : deux valeurs qui portent chacune un objet, mesurées à leur propre nœud ; deux
 * alternatives d'une même position ; deux variantes que sépare un littéral.
 *
 * ANGLES MORTS : la charge d'une op (`OP_DEFS`) ; deux structures sans clé commune ; sous deux noms de champ, des clés ou des
 * formes qui ne sont pas toutes les mêmes ; sous un même nom, une seule clé commune, ou la moitié au moins des feuilles
 * communes partagées.
 */
import { SCHEMA_DEFS } from '../../../src/data/schemas/_registry.generated';
import { SCHEMA_DEFS_SCENES } from '../../../src/data/schemas/_registry-scenes.generated';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { defDe, enfantsDe, valeursAdmises } from '../../../src/data/schemas/grammaire/descente';
import { CLES_ENVELOPPE } from '../../../src/data/schemas/grammaire/document';
import { OP_DEFS } from '../../../src/data/schemas/grammaire/mecanique/opsRecursives';
import { classeDeProduit } from '../../../src/data/schemas/grammaire/produits';
import { declarationDeFeuilleDId } from '../../../src/data/schemas/grammaire/ref';
import { cheminDEnveloppe, schemasNommes } from './cheminsDeSchema.mts';

/** Un écart à la forme unique : sa nature, ses sites (`‹document› :: ‹chemin›`) et les clés qui divergent. */
export type EcartDeForme = {
  readonly nature: 'nonValidant' | 'jumelles' | 'homonymes';
  readonly sites: readonly string[];
  readonly cles: readonly string[];
};

const NON_VALIDANTS: ReadonlySet<string> = new Set(['unknown', 'any', 'custom']);
const ENVELOPPES: ReadonlySet<string> = new Set(['optional', 'nullable', 'default', 'nonoptional', 'lazy', 'pipe', 'readonly', 'prefault']);
const DE_L_ENVELOPPE: ReadonlySet<string> = new Set(CLES_ENVELOPPE);

const typeDe = (n: unknown): string | undefined => defDe(n)?.type;

/** `noeud` ouvert de ses enveloppes et de ses listes, jusqu'à un produit, une feuille d'id ou une valeur ; `liste` dit
 *  qu'une liste a été ouverte. */
function ouvert(noeud: unknown): { readonly noeud: unknown; readonly liste: boolean } {
  let liste = false;
  for (let n = noeud; ; ) {
    const type = typeDe(n) ?? '';
    if (classeDeProduit(n) || declarationDeFeuilleDId(n) || !(ENVELOPPES.has(type) || type === 'array')) return { noeud: n, liste };
    liste ||= type === 'array';
    n = enfantsDe(n)[0].noeud;
  }
}

/** L'identité d'un nœud : la classe de son produit, sinon lui-même. */
const identiteDe = (n: unknown): unknown => {
  const p = classeDeProduit(n);
  return p ? `${p.fabrique}:${p.role}:${JSON.stringify(p.clesDExtra)}` : n;
};

/** Les nœuds dont `noeud` resserre les bornes (`.int()`, `.min()`…). */
function resserres(noeud: unknown): readonly unknown[] {
  const parent = (noeud as { readonly _zod: { readonly parent?: unknown } })._zod.parent;
  return parent === undefined ? [] : [parent, ...resserres(parent)];
}

/** Ce qu'est la feuille `valeur` : deux valeurs sont la même feuille quand elles partagent une identité. */
function identites(valeur: unknown): readonly unknown[] {
  const { noeud } = ouvert(valeur);
  const feuille = declarationDeFeuilleDId(noeud);
  if (feuille) return [`id:${JSON.stringify(feuille)}`];
  const type = typeDe(noeud);
  if (type === 'literal') return [`littéral:${JSON.stringify(defDe(noeud)!.values)}`];
  if (type !== 'union' || classeDeProduit(noeud)) return [identiteDe(noeud), ...resserres(noeud)];
  const branches = enfantsDe(noeud).filter((e) => typeDe(ouvert(e.noeud).noeud) !== 'literal');
  return [noeud, ...(branches.length === 1 ? identites(branches[0].noeud) : [])];
}
const memeFeuille = (a: unknown, b: unknown): boolean => {
  const deB = identites(b);
  return identites(a).some((x) => deB.includes(x));
};

/** La profondeur où s'arrête la lecture d'une forme (`formeDe`, `porteUnObjet`). */
const PROFONDEUR = 4;

/** La FORME d'une valeur : son type zod et celui de ses enfants, sans leur identité. */
function formeDe(valeur: unknown, profondeur = 0): string {
  const { noeud, liste } = ouvert(valeur);
  const type = typeDe(noeud) ?? '';
  const enfants = (): string[] => enfantsDe(noeud).filter((e) => e.segment !== '.*').map((e) => `${type === 'object' ? e.segment : ''}:${formeDe(e.noeud, profondeur + 1)}`).sort();
  const forme = classeDeProduit(noeud) ? String(identiteDe(noeud))
    : type === 'enum' || type === 'literal' ? `${type}${JSON.stringify(defDe(noeud)!.entries ?? defDe(noeud)!.values)}`
    : profondeur < PROFONDEUR && ['object', 'record', 'union'].includes(type) ? `${type}(${[...new Set(enfants())].join()})`
    : type;
  return liste ? `[${forme}]` : forme;
}

/** La valeur porte-t-elle un objet ou un record, que la mesure compare à son propre nœud ? */
function porteUnObjet(valeur: unknown, profondeur = 0): boolean {
  const { noeud } = ouvert(valeur);
  return ['object', 'record'].includes(typeDe(noeud) ?? '')
    || (profondeur <= PROFONDEUR && enfantsDe(noeud).some((e) => porteUnObjet(e.noeud, profondeur + 1)));
}

/** Les noms de branche d'un chemin (`nomDeBranche`, `cheminsDeSchema.mts`) : sans eux, deux alternatives ont la même position. */
const BRANCHES = /\|(?:\{[^{}]*\}|<[^<>]*>|[A-Za-z]+=[^.[{]*)/g;

/** Une structure : ses sites, ses positions, les noms de champ qui la portent, ses clés de valeur unique et les autres. */
type Structure = {
  readonly sites: string[];
  readonly positions: Set<string>;
  noms: ReadonlySet<string>;
  readonly etiquettes: ReadonlyMap<string, unknown>;
  readonly valeurs: ReadonlyMap<string, unknown>;
};

const AUCUN_NOM: ReadonlySet<string> = new Set();

function structureDe(noeud: object): Structure {
  const admises = valeursAdmises(noeud);
  const seule = (cle: string): boolean => admises[cle]?.size === 1;
  const champs = enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [[e.cle, e.noeud] as const]));
  return {
    sites: [], positions: new Set(), noms: AUCUN_NOM,
    etiquettes: new Map(champs.filter(([cle]) => seule(cle)).map(([cle]) => [cle, [...admises[cle]!][0]])),
    valeurs: new Map(champs.filter(([cle]) => !seule(cle) && !DE_L_ENVELOPPE.has(cle))),
  };
}

/** L'écart entre `a` et `b`, `undefined` quand ce sont deux notions ou une seule forme. */
function ecartEntre(a: Structure, b: Structure): EcartDeForme | undefined {
  const communes = [...a.valeurs.keys()].filter((cle) => b.valeurs.has(cle));
  if (!communes.length || [...a.positions].some((p) => b.positions.has(p))) return undefined;
  if ([...a.etiquettes].some(([cle, v]) => b.etiquettes.has(cle) && b.etiquettes.get(cle) !== v)) return undefined;
  const homonymes = [...a.noms].some((nom) => b.noms.has(nom));
  if (communes.length < 2 && !homonymes) return undefined;
  const partagees = communes.filter((cle) => memeFeuille(a.valeurs.get(cle), b.valeurs.get(cle)));
  const cles = communes.filter((cle) => !partagees.includes(cle) && !(porteUnObjet(a.valeurs.get(cle)) && porteUnObjet(b.valeurs.get(cle))));
  if (!cles.length) return undefined;
  const memesCles = communes.length === a.valeurs.size && communes.length === b.valeurs.size;
  const sites = [a.sites[0], b.sites[0]];
  if (memesCles && communes.every((cle) => formeDe(a.valeurs.get(cle)) === formeDe(b.valeurs.get(cle)))) return { nature: 'jumelles', sites, cles };
  return homonymes && communes.length >= 2 && cles.length > partagees.length ? { nature: 'homonymes', sites, cles } : undefined;
}

/** Les structures que porte `valeur` sans autre nom de champ : ses enveloppes, listes, unions et records ouverts. */
const structuresPortees = (valeur: unknown, vus = new Set<unknown>()): readonly unknown[] => {
  if (vus.has(valeur)) return [];
  vus.add(valeur);
  return typeDe(valeur) === 'object' ? [valeur] : enfantsDe(valeur).filter((e) => e.cle === undefined).flatMap((e) => structuresPortees(e.noeud, vus));
};

/** Les écarts à la forme unique des documents de `defs`. PURE sur les defs : aucune donnée n'est lue. */
export function ecartsDeForme(defs: readonly SchemaDef[] = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES]): EcartDeForme[] {
  const ecarts: EcartDeForme[] = [];
  const structures = new Map<unknown, Structure>();
  const noms = new Map<unknown, Set<string>>();
  for (const { fichier, famille, chemins } of schemasNommes(defs)) {
    const entree = cheminDEnveloppe(famille);
    for (const [noeud, { path }] of chemins) {
      const site = `${fichier} :: ${path}`;
      for (const { cle, noeud: valeur } of typeDe(noeud) === 'object' ? enfantsDe(noeud) : [])
        for (const portee of cle === undefined ? [] : structuresPortees(valeur))
          noms.set(identiteDe(portee), (noms.get(identiteDe(portee)) ?? new Set()).add(cle!));
      if (NON_VALIDANTS.has(typeDe(noeud)!)) ecarts.push({ nature: 'nonValidant', sites: [site], cles: [] });
      const champDEnveloppe = /^\.([A-Za-z]+)(?:\[\])?$/.exec(path.slice(entree.length))?.[1];
      if (typeDe(noeud) !== 'object' || path === '' || path === entree || (champDEnveloppe && DE_L_ENVELOPPE.has(champDEnveloppe))) continue;
      const structure = structures.get(identiteDe(noeud)) ?? structureDe(noeud);
      structure.sites.push(site);
      structure.positions.add(`${fichier} :: ${path.replace(BRANCHES, '')}`);
      structures.set(identiteDe(noeud), structure);
    }
  }
  for (const [identite, structure] of structures) structure.noms = noms.get(identite) ?? AUCUN_NOM;
  const mesurees = [...structures.values()].filter((s) => s.valeurs.size && !(String(s.etiquettes.get('op')) in OP_DEFS));
  mesurees.forEach((a, i) => mesurees.slice(i + 1).forEach((b) => ecarts.push(...[ecartEntre(a, b)].filter((e) => e !== undefined))));
  return ecarts;
}
