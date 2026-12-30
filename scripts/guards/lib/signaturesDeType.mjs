/** Les signatures d'un type TypeScript : ses branches, ses natures scalaires, ses littéraux. */
import { ElementFlags, SymbolFlags, TypeFlags } from 'typescript/sync';
import { membresDe } from './tsProgram.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';

export function flatten(type, acc = []) {
  if (!type) return acc;
  if (!type.isUnionType() && !type.isIntersectionType()) {
    acc.push(type);
    return acc;
  }
  for (const m of membresDe(type)) flatten(m, acc);
  return acc;
}

export const typeDuChamp = (checker, p) => (p.declarations?.length
  ? checker.getTypeOfSymbolAtLocation(p, p.declarations[0].resolve())
  : checker.getTypeOfSymbol(p));

export const sansValeur = (t) => !!(t.flags & (TypeFlags.Undefined | TypeFlags.Never));
export const estLitteral = (t) => t.isStringLiteralType() || t.isNumberLiteralType() || t.isBooleanLiteralType();
export const estObjetType = (t) => !!(t.flags & (TypeFlags.Object | TypeFlags.Intersection));
export const indexTexte = (checker, t) => checker.getIndexInfosOfType(t).find((i) => i.keyType.flags & (TypeFlags.StringLike | TypeFlags.NumberLike));
const scalaireType = (t) => !!(t.flags & (TypeFlags.StringLike | TypeFlags.NumberLike | TypeFlags.BooleanLike | TypeFlags.Null));

/** Les positions d'un tuple ont chacune leur type. Une liste ordinaire et le reste d'un tuple sont homogènes. */
export function positionsDeListe(checker, type) {
  if (!type.isObjectType()) return [];
  if (checker.isArrayType(type)) return checker.getTypeArguments(type).map((t) => ['[]', t]);
  if (!checker.isTupleType(type)) return [];
  const args = checker.getTypeArguments(type);
  const repos = type.getTarget().elementFlags.findIndex((f) => f & ElementFlags.Variable);
  return args.map((t, rang) => {
    if (rang === repos) return ['[]', t];
    const position = repos >= 0 && rang > repos ? rang - args.length : rang;
    return ['[' + position + ']', t];
  });
}

export function positionsScalaires(checker, type) {
  const out = new Set();
  const vus = new Set();
  const descendre = (t, chemin) => {
    if (vus.has(t)) return;
    vus.add(t);
    for (const forme of flatten(t)) {
      const liste = positionsDeListe(checker, forme);
      const record = !liste.length && estObjetType(forme) ? indexTexte(checker, forme) : undefined;
      for (const [position, entree] of record ? [['{}', record.valueType]] : liste) {
        const ici = chemin + position;
        if (flatten(entree).some(scalaireType)) out.add(ici);
        descendre(entree, ici);
      }
    }
    vus.delete(t);
  };
  descendre(type, '');
  return out;
}

const nonVides = new WeakMap();
export const branchesSansVide = (type) => nonVides.get(type) ?? nonVides.set(type,
  membresDe(type).filter((b) => !(b.flags & (TypeFlags.Undefined | TypeFlags.Null)))).get(type);

const signaturesDUnion = new WeakMap();
const SANS_SIGNATURES = { parType: new Map() };
const naturesScalaires = new WeakMap();
const ABSENT = { nom: 'absent', optionnel: true, natures: [] };
export const jetonLitteral = (v) => '=' + JSON.stringify(v);

/** Les valeurs scalaires dont le type suffit à distinguer une variante. */
export function naturesDuType(type) {
  if (naturesScalaires.has(type)) return naturesScalaires.get(type);
  const membres = flatten(type).filter((t) => !sansValeur(t));
  const jetons = membres.map((t) => {
    if (estLitteral(t)) return jetonLitteral(t.value);
    if (t.flags & TypeFlags.StringLike) return 'string';
    if (t.flags & TypeFlags.NumberLike) return 'number';
    if (t.flags & TypeFlags.BooleanLike) return 'boolean';
    if (t.flags & TypeFlags.Null) return jetonLitteral(null);
    return undefined;
  });
  const natures = jetons.includes(undefined) ? undefined : [...new Set(jetons)].sort();
  naturesScalaires.set(type, natures);
  return natures;
}

function contrainteDuChamp(checker, prop, index) {
  if (!prop && !index) return ABSENT;
  const t = prop ? typeDuChamp(checker, prop) : index.valueType;
  if (sansValeur(t)) return ABSENT;
  const optionnel = !prop || !!(prop.flags & SymbolFlags.Optional);
  const natures = naturesDuType(t);
  const nom = natures?.map((n) => n.startsWith('=') ? n.slice(1) : n).join('|') || 'présent';
  return { nom: optionnel ? nom + '?' : nom, optionnel, natures };
}

/** Les seules propriétés qui permettent de distinguer les branches objets de l'union. */
export function signaturesDe(checker, branches) {
  const memorisees = signaturesDUnion.get(branches);
  if (memorisees !== undefined) return memorisees;
  const objets = branches.filter((t) => estObjetType(t) && !positionsDeListe(checker, t).length);
  if (objets.length < 2) {
    signaturesDUnion.set(branches, SANS_SIGNATURES);
    return SANS_SIGNATURES;
  }
  const proprietes = objets.map((t) => new Map(checker.getPropertiesOfType(t).map((p) => [p.name, p])));
  const indexes = objets.map((t) => indexTexte(checker, t));
  const noms = new Set(proprietes.flatMap((ps) => [...ps.keys()]));
  const discriminants = [];
  for (const nom of noms) {
    const contraintes = proprietes.map((ps, i) => contrainteDuChamp(checker, ps.get(nom), indexes[i]));
    if (new Set(contraintes.map((c) => c.nom)).size > 1) discriminants.push([nom, contraintes]);
  }
  // Un discriminant littéral commun nomme la branche sans y encoder les autres champs.
  const litteraux = discriminants.filter(([, cs]) => cs.some((c) => c.natures?.some((n) => n.startsWith('='))));
  const presences = discriminants.filter(([, cs]) => cs.includes(ABSENT) && cs.some((c) => !c.optionnel));
  const nomment = litteraux.length ? litteraux : presences.length ? presences : discriminants;
  const parType = new Map(objets.map((type, i) => [type, {
    tests: discriminants.map(([nom, cs]) => [nom, cs[i]]),
    nom: nomment.length ? '<' + nomment.map(([nom, cs]) => nom + '=' + cs[i].nom).join(',') + '>' : '',
  }]));
  // Un littéral requis dans chaque branche objet permet d'écarter les autres branches avant leurs tests.
  const commun = litteraux.find(([, contraintes]) => contraintes.every((c) =>
    !c.optionnel && c.natures?.length === 1 && c.natures[0].startsWith('=')));
  const parValeur = new Map();
  if (commun) {
    const [, contraintes] = commun;
    for (const [i, type] of objets.entries()) {
      const jeton = contraintes[i].natures[0];
      if (!parValeur.has(jeton)) parValeur.set(jeton, []);
      parValeur.get(jeton).push(type);
    }
  }
  const signatures = { parType, ...(commun ? { index: { cle: commun[0], parValeur } } : {}) };
  signaturesDUnion.set(branches, signatures);
  return signatures;
}

export function qualifierBranche(checker, branches, type) {
  return signaturesDe(checker, branches).parType.get(type)?.nom ?? '';
}

export function convientAuScalaire(natures, valeur) {
  if (natures === undefined) return true;
  if (valeur !== null && (estObjet(valeur) || Array.isArray(valeur))) return false;
  return natures.includes(typeof valeur) || natures.includes(jetonLitteral(valeur));
}

export const branchesOuType = (type) => type.isUnionType() ? membresDe(type) : [type];

/** Les branches du type cible compatibles avec un porteur source. */
export function branchesDeLaSource(checker, type, source) {
  if (!type.isUnionType()) return [type];
  if (source.isUnionType()) {
    return [...new Set(membresDe(source).flatMap((t) => branchesDeLaSource(checker, type, t)))];
  }
  const compatibles = [];
  const { parType } = signaturesDe(checker, membresDe(type));
  for (const [t, { tests }] of parType) {
    if (tests.every(([nom, contrainte]) => {
      const prop = checker.getPropertyOfType(source, nom);
      if (!prop || (prop.flags & SymbolFlags.Optional)) return true;
      const valeur = naturesDuType(typeDuChamp(checker, prop));
      if (valeur?.length === 0) return contrainte.optionnel;
      if (contrainte === ABSENT) return false;
      if (!valeur || !contrainte.natures) return true;
      return valeur.some((n) => contrainte.natures.includes(n) ||
        (n.startsWith('=') && contrainte.natures.includes(typeof JSON.parse(n.slice(1)))) ||
        contrainte.natures.some((c) => c.startsWith('=') && n === typeof JSON.parse(c.slice(1))));
    })) compatibles.push(t);
  }
  const objets = membresDe(type).filter(estObjetType);
  const candidats = parType.size ? compatibles : objets;
  // Une écriture partielle ne possède pas forcément tous les champs requis.
  const assignees = candidats.filter((t) => checker.isTypeAssignableTo(source, t));
  return assignees.length ? assignees : candidats;
}

export function idsCommuns(ensembles) {
  const [premier, ...autres] = ensembles;
  return new Set(premier ? [...premier].filter((id) => autres.every((ids) => ids.has(id))) : []);
}
