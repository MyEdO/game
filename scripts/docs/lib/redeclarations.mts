/** Les schémas qui redéclarent un concept du commun : leurs littéraux, leurs clés, leur classement. */
import { analyserCorpus } from '../../guards/lib/dialecte.mjs';
import { estModule } from '../../guards/lib/importGraph.mjs';
import { estSuiteVitest } from '../../guards/lib/fichierVitest.mjs';
import { readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { parUnitesDeCode, listerArbre } from '../../guards/lib/lister.mjs';
import { REGISTRIES } from './cibles-registres.mjs';
import { defsDeDocument } from './slots-registre.mjs';
import { conceptDe } from '../../../src/data/schemas/grammaire/concepts';
import { classeDeProduit } from '../../../src/data/schemas/grammaire/produits';
import { descendre, valeursAdmises } from '../../../src/data/schemas/grammaire/descente';
import { TYPES } from '../../../src/data/schemas/grammaire/ref';
import * as ts from 'typescript/ast';
import { CONCEPTS, CONCEPT_DE_LA_POSE, CONCEPT_REFERENCE, signature } from './structures-lexique.mjs';
import { type Classement, classerValeur, CONCEPTS_STRUCTURELS, inc, statutDe } from './classement-des-valeurs.mjs';

// ---------------------------------------------------------------------------
// Redéclarations LOCALES : AST des modules de schéma des documents (`DOSSIERS_DE_DEFS`), littéraux d'objet
// passés à z.object/strictObject/looseObject dont la signature recoupe le lexique ou un schéma de la grammaire
// partagée.
// ---------------------------------------------------------------------------

/** Les fichiers de la GRAMMAIRE partagée (`src/data/schemas/grammaire/`) — un schéma commun y vit,
 *  jamais dans un def. LUS AU DOSSIER : un module de grammaire ajouté est couvert sans liste à tenir. */
const fichiersGrammaire = (root: string) =>
  listerArbre(join(root, 'src/data/schemas/grammaire'), { filtre: (f) => estModule(f) && !f.includes('.test.') });
const sourcesGrammaire = (root: string) =>
  [...analyserCorpus(fichiersGrammaire(root).map((nom) => {
    const fichier = join(root, 'src/data/schemas/grammaire', nom);
    return { rel: fichier, text: readFileSync(fichier, 'utf8') };
  }))].map(({ sourceFile }) => sourceFile!);

/**
 * Schémas COMMUNS candidats, par signature de clés (lus dans la grammaire par AST). Le schéma dont la
 * signature est celle de son littéral RACINE l'emporte sur celui qui ne la porte qu'en sous-objet
 * (un schéma écrit en racine plutôt que le même littéral niché dans un autre) — sinon le gagnant dépendrait de
 * l'ordre de lecture des fichiers de la grammaire.
 * Les littéraux s'apparient par leur FORME (`formeDuLitteral`) et par compatibilité du `kind` littéral.
 */
function schemasCommuns(grammaire: readonly ts.SourceFile[], resoudre: Resolveur) {
  type Candidat = { nom: string; kind: string | undefined };
  const parForme = new Map<string, { racines: Candidat[]; niches: Candidat[] }>();
  const visite = (node: ts.Node, sf: ts.SourceFile) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      for (const lit of litterauxZod(node.initializer, sf, resoudre)) {
        if (!lit.resolu.forme || lit.resolu.partiel) continue;
        const candidats = parForme.get(lit.resolu.forme) ?? { racines: [], niches: [] };
        (lit.champ === '' ? candidats.racines : candidats.niches).push({ nom: node.name.text, kind: lit.kindLitteral });
        parForme.set(lit.resolu.forme, candidats);
      }
    }
    node.forEachChild((n) => visite(n, sf));
  };
  for (const sf of grammaire) visite(sf, sf);
  return (lit: LitteralZod): string | undefined => {
    const candidats = parForme.get(lit.forme);
    if (!candidats) return undefined;
    const compatible = ({ kind }: Candidat) => kind === undefined || lit.kindLitteral === undefined || kind === lit.kindLitteral;
    return (candidats.racines.find(compatible) ?? candidats.niches.find(compatible))?.nom;
  };
}

/** Nom de la propriété qui PORTE ce littéral (le champ, quand il y en a un). */
const champDuLitteral = (lit: ts.Node): string => {
  for (let n: ts.Node | undefined = lit.parent; n; n = n.parent) {
    if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name))) return n.name.text;
    if (ts.isVariableDeclaration(n)) return '';
  }
  return '';
};

/** Les ÉTIQUETTES d'un littéral : ses clés `clé: z.literal(v)`, avec leur valeur. Une étiquette NOMME une variante. */
const etiquettesDuLitteral = (lit: ts.ObjectLiteralExpression, sf: ts.SourceFile) => {
  const etiquettes = new Map<string, string>();
  let kindLitteral: string | undefined;
  for (const p of lit.properties) {
    const nom = 'name' in p ? p.name : undefined;
    if (ts.isSpreadAssignment(p) || (nom && ts.isComputedPropertyName(nom))) {
      kindLitteral = undefined;
      continue;
    }
    if (!nom || !(ts.isIdentifier(nom) || ts.isStringLiteral(nom))) continue;
    if (nom.text === 'kind') kindLitteral = undefined;
    if (!ts.isPropertyAssignment(p)) continue;
    const v = p.initializer;
    if (!ts.isCallExpression(v) || !ts.isPropertyAccessExpression(v.expression) || v.expression.name.text !== 'literal') continue;
    const arg = v.arguments[0];
    if (!arg) continue;
    const texte = ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg) ? arg.text : undefined;
    etiquettes.set(nom.text, texte ?? arg.getText(sf));
    if (nom.text === 'kind') kindLitteral = texte;
  }
  return { etiquettes, kindLitteral };
};

/**
 * FORME d'un littéral, clé d'appariement aux schémas communs : sa signature, sauf quand TOUTES ses
 * clés sont des étiquettes — la forme est alors l'étiquette avec sa valeur (`kind=always`,
 * `poste=true`). Deux branches d'unions sans autre clé que leur discriminant ne se confondent pas ; un
 * même littéral retapé, si.
 */
const formeDuLitteral = (cles: readonly string[], etiquettes: ReadonlyMap<string, string>): string =>
  cles.length && cles.every((k) => etiquettes.has(k))
    ? [...cles].sort().map((k) => `${k}=${etiquettes.get(k)}`).join(',')
    : signature(cles);

/** Une déclaration `const` de tête : son initialiseur et son fichier. */
type Declaration = { init: ts.Expression; sf: ts.SourceFile };
/** Résout un identifiant LU dans `sf` : une `const` de tête de `sf` d'abord, sinon un nom UNIQUE de la grammaire. */
type Resolveur = (nom: string, sf: ts.SourceFile) => Declaration | undefined;

const constsDeTete = (sf: ts.SourceFile): Map<string, Declaration> => {
  const out = new Map<string, Declaration>();
  for (const st of sf.statements)
    if (ts.isVariableStatement(st))
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) out.set(d.name.text, { init: d.initializer, sf });
  return out;
};

/** Le résolveur des spreads, adossé aux fichiers de la grammaire : un nom déclaré dans deux modules n'y résout pas. */
function resolveurDe(grammaire: readonly ts.SourceFile[]): Resolveur {
  const parNom = new Map<string, Declaration | null>();
  for (const sf of grammaire) for (const [nom, d] of constsDeTete(sf)) parNom.set(nom, parNom.has(nom) ? null : d);
  const locales = new WeakMap<ts.SourceFile, Map<string, Declaration>>();
  return (nom, sf) => {
    const ici = locales.get(sf) ?? constsDeTete(sf);
    locales.set(sf, ici);
    return ici.get(nom) ?? parNom.get(nom) ?? undefined;
  };
}

const estFabriqueDObjet = (n: ts.Node): n is ts.CallExpression =>
  ts.isCallExpression(n) &&
  ts.isPropertyAccessExpression(n.expression) &&
  ['object', 'strictObject', 'looseObject'].includes(n.expression.name.text) &&
  n.arguments.length > 0 &&
  ts.isObjectLiteralExpression(n.arguments[0]);

/** Les clés d'un littéral, ses SPREADS résolus (`...X.shape` d'un schéma, `...X` d'un objet de shapes), récursivement.
 *  `partiel` : un spread que le scan ne sait pas résoudre — les clés rendues sont alors un sous-ensemble. */
function clesDuLitteral(lit: ts.ObjectLiteralExpression, sf: ts.SourceFile, resoudre: Resolveur, vus: ReadonlySet<ts.Node> = new Set()): { cles: string[]; partiel: boolean } {
  const cles: string[] = [];
  let partiel = false;
  const dedans = new Set([...vus, lit]);
  for (const p of lit.properties) {
    if (!ts.isSpreadAssignment(p)) {
      if ('name' in p && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) cles.push(p.name.text);
      continue;
    }
    const e = p.expression;
    const schema = ts.isPropertyAccessExpression(e) && e.name.text === 'shape' && ts.isIdentifier(e.expression) ? e.expression.text : undefined;
    const nom = schema ?? (ts.isIdentifier(e) ? e.text : undefined);
    const d = nom === undefined ? undefined : resoudre(nom, sf);
    const r = d && (schema === undefined ? objetDeShapes(d, resoudre, dedans) : clesDuSchema(d, resoudre, dedans));
    if (!r) { partiel = true; continue; }
    cles.push(...r.cles);
    partiel ||= r.partiel;
  }
  return { cles, partiel };
}

/** `...X` : `X` est un littéral d'objet de shapes. */
const objetDeShapes = (d: Declaration, resoudre: Resolveur, vus: ReadonlySet<ts.Node>) =>
  ts.isObjectLiteralExpression(d.init) && !vus.has(d.init) ? clesDuLitteral(d.init, d.sf, resoudre, vus) : undefined;

/** `...X.shape` : `X` est un schéma d'objet, au littéral RACINE UNIQUE (`z.object|strictObject|looseObject`). */
function clesDuSchema(d: Declaration, resoudre: Resolveur, vus: ReadonlySet<ts.Node>) {
  const racines: ts.ObjectLiteralExpression[] = [];
  const visite = (n: ts.Node) => {
    if (estFabriqueDObjet(n) && champDuLitteral(n) === '') racines.push(n.arguments[0] as ts.ObjectLiteralExpression);
    n.forEachChild(visite);
  };
  visite(d.init);
  return racines.length === 1 && !vus.has(racines[0]!) ? clesDuLitteral(racines[0]!, d.sf, resoudre, vus) : undefined;
}

/**
 * Un littéral d'objet zod LU. `cles`/`forme` : ses clés PROPRES, seules à apparier et classer un littéral de def —
 * une clé venue d'un spread est COMPOSÉE, jamais re-tapée. `resolu` : ses clés, spreads résolus (`clesDuLitteral`),
 * signature d'un schéma COMMUN de la grammaire ; `partiel` quand un spread n'a pas pu l'être.
 */
type LitteralZod = {
  ligne: number;
  champ: string;
  cles: string[];
  aSpread: boolean;
  forme: string;
  etiquettes: ReadonlyMap<string, string>;
  kindLitteral: string | undefined;
  resolu: { cles: string[]; partiel: boolean; forme: string };
};

/**
 * Tous les littéraux d'objet argument d'un `z.object|strictObject|looseObject` sous `node`, PLUS
 * l'argument `champs` (3ᵉ) de la fabrique `document()` (#1467) — même plan de forme, sans fabrique
 * zod autour. Sans cette porte, l'adoption de la fabrique par un def FAISAIT DISPARAÎTRE ses
 * redéclarations du relevé : une perte de COUVERTURE que le cliquet décroissant lisait comme un
 * solde (des bornes min/max toujours déclarées, donnée inchangée).
 * Les deux graphies de `champs` sont admises : littéral INLINE et const NOMMÉE référencée.
 */
function litterauxZod(node: ts.Node, sf: ts.SourceFile, resoudre: Resolveur) {
  const out: Array<LitteralZod> = [];
  const constsObjet = new Map<string, ts.ObjectLiteralExpression>();
  const releve = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      constsObjet.set(n.name.text, n.initializer);
    }
    n.forEachChild(releve);
  };
  releve(node);
  const pousse = (lit: ts.ObjectLiteralExpression, champ: string) => {
    const cles = lit.properties.flatMap((p) => ('name' in p && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? [p.name.text] : []));
    const resolu = clesDuLitteral(lit, sf, resoudre);
    const { etiquettes, kindLitteral } = etiquettesDuLitteral(lit, sf);
    out.push({
      ligne: sf.getLineAndCharacterOfPosition(lit.getStart(sf)).line + 1,
      champ,
      cles,
      aSpread: lit.properties.some(ts.isSpreadAssignment),
      forme: formeDuLitteral(cles, etiquettes),
      etiquettes,
      kindLitteral,
      resolu: { ...resolu, forme: formeDuLitteral(resolu.cles, etiquettes) },
    });
  };
  const visite = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'document') {
      const arg = n.arguments[2];
      const lit =
        arg && ts.isObjectLiteralExpression(arg) ? arg : arg && ts.isIdentifier(arg) ? constsObjet.get(arg.text) : undefined;
      if (lit) pousse(lit, champDuLitteral(n));
    }
    if (estFabriqueDObjet(n)) pousse(n.arguments[0] as ts.ObjectLiteralExpression, champDuLitteral(n));
    n.forEachChild(visite);
  };
  visite(node);
  return out;
}

type LitteralDef = { def: string } & LitteralZod;

/** Les dossiers des modules de schéma des documents : ceux des registres de `SchemaDef` (`REGISTRIES`,
 *  `cibles-registres.mjs`), jamais une liste écrite ici. */
export const DOSSIERS_DE_DEFS: readonly string[] = REGISTRIES.filter((r) => r.type === 'SchemaDef').map((r) => r.dir);

/** Tous les littéraux d'objet zod des modules de `DOSSIERS_DE_DEFS`, avec leur `def:ligne`, leur champ et
 *  leurs clés. Le `def` est le BASENAME du module : deux modules homonymes de deux dossiers qui portent un littéral LÈVENT. */
function litterauxDefs(root: string, resoudre: Resolveur = resolveurDe(sourcesGrammaire(root))): LitteralDef[] {
  const out: LitteralDef[] = [];
  const dossierDu = new Map<string, string>();
  for (const dossier of DOSSIERS_DE_DEFS) {
    const dir = join(root, dossier);
    const modules = listerArbre(dir, { absent: 'vide', filtre: (f) => estModule(f) && !estSuiteVitest(f) });
    for (const { fichier, sourceFile: sf } of analyserCorpus(modules.map((f) => ({ rel: join(dir, f), text: readFileSync(join(dir, f), 'utf8') })))) {
      const f = basename(fichier.rel);
      const litteraux = sf ? litterauxZod(sf, sf, resoudre) : [];
      if (!litteraux.length) continue;
      const dossierDuModule = relative(root, dirname(fichier.rel));
      const deja = dossierDu.get(f);
      if (deja !== undefined) throw new Error(`redéclarations : le module « ${f} » vit dans ${deja} ET dans ${dossierDuModule}, la clé \`def\` les confondrait.`);
      dossierDu.set(f, dossierDuModule);
      for (const lit of litteraux) out.push({ def: f, ...lit });
    }
  }
  return out;
}

/**
 * Empreinte d'un concept dans les defs par critère SUPERSET de clés — indépendante du classement
 * ordonné : un littéral qui porte à la fois `min`/`max` et `book` compte dans les deux.
 */
export function empreintesDefs(root: string) {
  const lits = litterauxDefs(root);
  return CONCEPTS.filter((c) => c.noyau?.length).map((c) => {
    const hits = lits.filter((l) => c.noyau!.filter((k) => l.cles.includes(k)).length >= (c.noyauMin ?? c.noyau!.length));
    return {
      concept: c.id,
      noyau: c.noyau!.join(','),
      noyauMin: c.noyauMin ?? c.noyau!.length,
      litteraux: hits.length,
      defs: [...new Set(hits.map((h) => h.def))].sort(),
      /** Site NOMINATIF de chaque littéral : `def:ligne`, champ porteur, clés PRÉSENTES du noyau. */
      sites: hits
        .map((h) => ({
          site: `${h.def}:${h.ligne}`,
          champ: h.champ,
          cles: c.noyau!.filter((k) => h.cles.includes(k)),
        }))
        .sort((a, b) => parUnitesDeCode(a.site, b.site)),
    };
  });
}

export type Redeclaration = {
  def: string;
  ligne: number;
  champ: string;
  signature: string;
  concept: string;
  statut: string;
  commun: string;
};

/**
 * Classement d'un LITTÉRAL de schéma : aucune donnée à résoudre ici, donc une valeur par son noyau,
 * une référence par sa GRAPHIE exacte au lexique — jamais par projection (un schéma déclare ses
 * clés, il n'a pas de charge utile à replier).
 */
const classerLitteral = (sig: string, cles: readonly string[], champ: string): Classement | null => {
  // Un littéral de schéma n'a ni dataset porteur ni pose : seuls le noyau et les entrées NUES du
  // lexique lui répondent.
  const valeur = classerValeur(sig, cles, { dataset: '', champ, candidats: CONCEPTS_STRUCTURELS.map((c) => c.id) });
  if (valeur) return valeur;
  const hit = CONCEPT_REFERENCE.signatures.find((s) => s.sig === sig);
  return hit ? statutDe(CONCEPT_REFERENCE, sig) : null;
};

/**
 * Les ÉTIQUETTES qu'admettent les nœuds POSÉS de chaque concept : tout nœud des schémas du registre
 * (`defsDeDocument`) qui porte une pose (`conceptDe`, par identité ou par classe de produit) y verse ses
 * valeurs admises par clé (`valeursAdmises`), sous le concept du lexique de sa pose (`CONCEPT_DE_LA_POSE`) ; un
 * produit `objetDeRef/refTypee` y verse aussi tout `type` que sa fabrique admet (`TYPES`, `refTypee`,
 * `grammaire/ref.ts`). Un concept absent de la carte n'a aucune pose.
 */
function etiquettesDesPoses(): Map<string, Map<string, Set<string>>> {
  const out = new Map<string, Map<string, Set<string>>>();
  descendre(defsDeDocument().map((d) => d.schema), ({ noeud }) => {
    const pose = conceptDe(noeud);
    if (pose === undefined) return;
    const parCle = out.get(CONCEPT_DE_LA_POSE[pose]) ?? new Map<string, Set<string>>();
    const produit = classeDeProduit(noeud);
    const parFabrique = produit?.fabrique === 'objetDeRef' && produit.role === 'refTypee' ? { type: Object.keys(TYPES) } : {};
    for (const [cle, valeurs] of [...Object.entries(valeursAdmises(noeud)), ...Object.entries(parFabrique)])
      for (const v of valeurs) parCle.set(cle, (parCle.get(cle) ?? new Set<string>()).add(String(v)));
    out.set(CONCEPT_DE_LA_POSE[pose], parCle);
  });
  return out;
}

/**
 * Un littéral CLASSÉ appartient-il à son concept ? Une ÉTIQUETTE (`clé: z.literal(v)`) nomme une variante : un
 * concept POSÉ n'admet le littéral que si chacune de ses étiquettes est admise par un de ses nœuds posés
 * (`etiquettesDesPoses`). Un concept SANS pose n'a pour nœuds que des littéraux : il n'est REdéclaré que s'il est
 * déclaré plus d'une fois (`declarations`, grammaire et defs réunies) — un littéral unique est sa définition.
 */
const admisAuConcept = (
  classe: Classement,
  etiquettes: ReadonlyMap<string, string>,
  admises: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
  declarations: ReadonlyMap<string, number>,
): boolean => {
  const parCle = admises.get(classe.concept);
  return parCle ? [...etiquettes].every(([k, v]) => parCle.get(k)?.has(v) ?? false) : (declarations.get(classe.concept) ?? 0) > 1;
};

/** Redéclarations locales dans les modules de `DOSSIERS_DE_DEFS` (un seul walk des defs). */
export function scannerRedeclarations(root: string): {
  redeclarations: Redeclaration[];
  totalLitteraux: number;
  /** Littéraux de def à spread (vus sur leurs seules clés propres) et littéraux de grammaire PARTIELS (exclus des communs). */
  angleMortDesSpreads: { defsASpread: number; grammairePartiels: number };
} {
  const grammaire = sourcesGrammaire(root);
  const resoudre = resolveurDe(grammaire);
  const communPour = schemasCommuns(grammaire, resoudre);
  const lits = litterauxDefs(root, resoudre);
  const litsGrammaire = grammaire.flatMap((sf) => litterauxZod(sf, sf, resoudre));
  const admises = etiquettesDesPoses();
  const classer = (l: { cles: string[]; champ: string }): Classement | null => {
    const sig = signature(l.cles);
    return sig ? classerLitteral(sig, l.cles, l.champ) : null;
  };
  const classements = lits.map(classer);
  const declarations = new Map<string, number>();
  const declarationsDeGrammaire = litsGrammaire.filter((l) => !l.resolu.partiel).map((l) => classer({ cles: l.resolu.cles, champ: l.champ }));
  for (const c of [...declarationsDeGrammaire, ...classements])
    if (c && !admises.has(c.concept)) inc(declarations, c.concept);
  const out: Redeclaration[] = [];
  lits.forEach((lit, i) => {
    const sig = signature(lit.cles);
    if (!sig) return;
    const classe = classements[i];
    const cl = classe && admisAuConcept(classe, lit.etiquettes, admises, declarations) ? classe : null;
    const commun = communPour(lit);
    if (!cl && !commun) return;
    out.push({
      def: lit.def,
      ligne: lit.ligne,
      champ: lit.champ,
      signature: cl?.signature ?? sig,
      concept: cl?.concept ?? '',
      statut: cl?.statut ?? 'hors lexique',
      commun: commun ?? '',
    });
  });
  return {
    redeclarations: out,
    totalLitteraux: lits.length,
    angleMortDesSpreads: { defsASpread: lits.filter((l) => l.aSpread).length, grammairePartiels: litsGrammaire.filter((l) => l.resolu.partiel).length },
  };
}
