import { ast, analyserCorpus } from '../../../../scripts/guards/lib/dialecte.mjs';
import { entreeDe, readCorpus } from '../../../../scripts/guards/lib/sourceCorpus.mjs';
/**
 * VERROU D'UNION d'`Effect` (#1466 L1a T3bis-a) — jumeau de `condition-discriminants.test.ts`.
 *
 * POURQUOI ce test existe : `effectSchema` est OBLIGÉ de s'annoter `z.ZodType<Effect>` (le `z.lazy`
 * de la récursion mutuelle avec `sceneFlowSchema` empêche l'inférence), et cette annotation est
 * SATISFAITE par une SOUS-union — un schéma qui omet trois variantes reste vert au
 * typecheck ET au test d'infer, tout en REFUSANT au runtime les 3 variantes manquantes. Un effet
 * ajouté à `effets.ts` et à l'union manuscrite, mais oublié dans la liste d'options, ne casse RIEN
 * — jusqu'à ce qu'un document authoré le pose.
 *
 * Le contrat tenu ici est une ÉGALITÉ D'ENSEMBLE, mesurée des DEUX côtés du pont :
 * — côté TYPE : les membres de l'union manuscrite `Effect` (`effets.ts`), lus à l'AST —
 *   composition mince de `z.infer<typeof xSchema>`, d'alias d'`effets.ts` qui composent un tel
 *   `z.infer` (`TestEtendu`), d'un alias importé d'une liste de schémas (`EffetDInterlude`) et de 4 corps manuscrits
 *   (`DelayedEffect`, `PetitePriere`, `SetObjective`, `EffectOp`).
 *   Le discriminant d'un membre qui compose un schéma est relu à l'AST du schéma NOMMÉ (son module
 *   de schémas), celui d'un corps manuscrit à l'AST de sa déclaration — jamais une liste recopiée,
 *   qui mourrait au premier ajout ;
 * — côté SCHÉMA : les discriminants réels des options d'`effectSchema`, par INTROSPECTION zod (le
 *   `z.lazy` est déroulé — la seule façon de voir ce que la porte accepte VRAIMENT).
 * Manquants et en-trop sont NOMMÉS dans les deux sens.
 *
 * ANGLES MORTS MESURÉS (2026-11-05) :
 * — le côté TYPE lit un membre `z.infer<typeof xSchema>` dans `effets.ts` et dans chaque module
 *   relatif dont `effets.ts` IMPORTE un nom de membre (`modulesDesSchemas`, lus à ses imports :
 *   `grammaire/mecanique/opsRecursives.ts` pour `extendedTestSchema`, #1657 ; `grammaire/campagne.ts`, #3012). Un
 *   membre qu'aucun de ces modules ne déclare sort `<symbole introuvable…>` et fait rougir le verrou.
 *   Une COLLISION de nom entre deux modules est refusée nommément ;
 * — `lit ??=` retient le PREMIER `z.literal(…)` porté par une clé `type` rencontré dans le schéma, y
 *   compris IMBRIQUÉ (un `type: z.literal(…)` d'un sous-objet du schéma serait pris pour le
 *   discriminant de l'effet). Aucun schéma de ces modules n'est dans ce cas : les `type:
 *   z.literal(…)` y sont tous à la RACINE de leur `export const`, zéro imbriqué (mesuré à l'AST
 *   2026-11-05 — 54 dans `effets.ts`, 2 dans `mecanique/`, 4 dans `campagne.ts`).
 */
import { describe, it, expect } from 'vitest';
import { dirname, resolve } from 'node:path';
import * as ts from 'typescript/ast';
import { effectSchema } from './effets';
import { defDe, enfantsDe, ouverts } from '../grammaire/descente';

const EFFETS = resolve(__dirname, 'effets.ts');
const FLOW_CORE = resolve(__dirname, '../../../engine/flowCore.ts');

const source = (f: string): ts.SourceFile => ast({ rel: f, text: entreeDe(f).text })!;

/** Les membres de l'union manuscrite `Effect` d'un fichier source. */
function membresDEffect(sf: ts.SourceFile): readonly ts.TypeNode[] {
  let membres: readonly ts.TypeNode[] = [];
  sf.forEachChild((n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === 'Effect') membres = ts.isUnionTypeNode(n.type) ? n.type.types : [n.type];
  });
  return membres;
}

/** Le schéma d'un nœud `z.infer<typeof xSchema>`, `undefined` pour un autre nœud. */
function schemaDuInfer(m: ts.Node): string | undefined {
  const arg = ts.isTypeReferenceNode(m) ? m.typeArguments?.[0] : undefined;
  return arg && ts.isTypeQueryNode(arg) && ts.isIdentifier(arg.exprName) ? arg.exprName.text : undefined;
}

/** Les alias de type déclarés dans un fichier source, par nom. */
function aliasDe(sf: ts.SourceFile): Map<string, ts.TypeNode> {
  const out = new Map<string, ts.TypeNode>();
  sf.forEachChild((n) => { if (ts.isTypeAliasDeclaration(n)) out.set(n.name.text, n.type); });
  return out;
}

/** Le module relatif d'où `sf` importe `nom`, `undefined` sans cet import. */
function moduleDe(sf: ts.SourceFile, nom: string): string | undefined {
  let module: string | undefined;
  sf.forEachChild((n) => {
    if (!ts.isImportDeclaration(n) || !ts.isStringLiteral(n.moduleSpecifier) || !n.moduleSpecifier.text.startsWith('.')) return;
    const liens = n.importClause?.namedBindings;
    if (liens && ts.isNamedImports(liens) && liens.elements.some((e) => e.name.text === nom)) module = resolve(dirname(EFFETS), `${n.moduleSpecifier.text}.ts`);
  });
  return module;
}

/** Les schémas d'un membre qui est l'alias importé d'une liste, `z.infer<(typeof LISTE)[number]>`, LISTE un tableau de noms de
 *  schémas du module importé ; `undefined` pour un autre membre. */
function listeDuMembre(sf: ts.SourceFile, m: ts.TypeNode): { module: string; schemas: string[] } | undefined {
  const module = ts.isTypeReferenceNode(m) ? moduleDe(sf, m.typeName.getText()) : undefined;
  const corps = module === undefined ? undefined : aliasDe(source(module)).get((m as ts.TypeReferenceNode).typeName.getText());
  const arg = corps && ts.isTypeReferenceNode(corps) ? corps.typeArguments?.[0] : undefined;
  const objet = arg && ts.isIndexedAccessTypeNode(arg) && ts.isParenthesizedTypeNode(arg.objectType) ? arg.objectType.type : undefined;
  if (module === undefined || !objet || !ts.isTypeQueryNode(objet)) return undefined;
  const liste = objet.exprName.getText();
  let schemas: string[] | undefined;
  source(module).forEachChild((n) => {
    if (!ts.isVariableStatement(n)) return;
    const init = n.declarationList.declarations.find((d) => d.name.getText() === liste)?.initializer;
    const tableau = init && ts.isAsExpression(init) ? init.expression : init;
    if (tableau && ts.isArrayLiteralExpression(tableau)) schemas = tableau.elements.map((e) => e.getText());
  });
  return schemas && { module, schemas };
}

/** Le schéma que compose un membre : `z.infer<typeof xSchema>`, ou l'alias de `alias` dont le corps en compose
 *  un (`TestEtendu`) ; `undefined` pour un autre membre, dont un corps manuscrit qui porte son `type` (`SetObjective`). */
function schemaDuMembre(m: ts.TypeNode, alias: ReadonlyMap<string, ts.TypeNode>): string | undefined {
  const direct = schemaDuInfer(m);
  const corps = direct === undefined && ts.isTypeReferenceNode(m) ? alias.get(m.typeName.getText()) : undefined;
  if (!corps || typeDuCorps(corps) !== null) return direct;
  let trouve: string | undefined;
  const chercher = (n: ts.Node): void => {
    trouve ??= schemaDuInfer(n);
    if (trouve === undefined) n.forEachChild(chercher);
  };
  chercher(corps);
  return trouve;
}

/** Modules où vit un schéma composé par un membre `z.infer<…>` de l'union `Effect` : `effets.ts`, et
 *  chaque module relatif dont il importe un nom de membre. */
function modulesDesSchemas(): string[] {
  const sf = source(EFFETS);
  const alias = aliasDe(sf);
  const modules = membresDEffect(sf).flatMap((m) => {
    const nom = schemaDuMembre(m, alias);
    return (nom === undefined ? listeDuMembre(sf, m)?.module : moduleDe(sf, nom)) ?? [];
  });
  return [...new Set([EFFETS, ...modules])];
}

type Module = { nom: string; texte: string };
/** Le contenu des modules de schémas, lu au corpus partagé des schémas. */
function contenusDesModules(): Module[] {
  const corpus = new Map(readCorpus(['src/data/schemas']).map((f) => [f.abs, f]));
  return modulesDesSchemas().map((abs) => {
    const f = corpus.get(abs);
    if (!f) throw new Error(`module de schémas hors du corpus de \`src/data/schemas\` : ${abs}`);
    return { nom: f.rel, texte: f.text };
  });
}

/** Texte d'un littéral de chaîne d'un nœud de TYPE (`type: 'ops'`), `null` sinon. */
const litDeType = (t: ts.TypeNode | undefined): string | null =>
  t && ts.isLiteralTypeNode(t) && ts.isStringLiteralLikeNode(t.literal) ? t.literal.text : null;

/** Discriminant `type` porté par un corps de type manuscrit (littéral, ou intersection qui en
 *  contient un — `DelayedEffect` = `{ type: 'delayedEffect'; … } & ScheduleSpec`). */
function typeDuCorps(n: ts.TypeNode | ts.InterfaceDeclaration): string | null {
  const membres: ts.NodeArray<ts.TypeElement> | ts.TypeElement[] = ts.isInterfaceDeclaration(n)
    ? n.members
    : ts.isTypeLiteralNode(n)
      ? n.members
      : [];
  for (const m of membres) if (ts.isPropertySignatureDeclaration(m) && m.name.getText() === 'type') return litDeType(m.type);
  if (!ts.isInterfaceDeclaration(n) && ts.isIntersectionTypeNode(n))
    for (const t of n.types) {
      const trouve = typeDuCorps(t);
      if (trouve) return trouve;
    }
  return null;
}

/** Discriminants des corps MANUSCRITS (`type: 'x'`) déclarés dans un fichier, par nom de type. */
function corpsManuscrits(f: string): Map<string, string | null> {
  const out = new Map<string, string | null>();
  source(f).forEachChild((n) => {
    if (ts.isTypeAliasDeclaration(n)) out.set(n.name.text, typeDuCorps(n.type));
    else if (ts.isInterfaceDeclaration(n)) out.set(n.name.text, typeDuCorps(n));
  });
  return out;
}

/** Discriminants des SCHÉMAS d'effet, lus à l'AST des modules donnés : `export const xSchema =
 *  z.strictObject({ type: z.literal('x'), … })`. Un nom porté par DEUX modules LÈVE, toujours : deux
 *  `xSchema` homonymes rendraient un discriminant au hasard de l'ordre de lecture, et l'union `Effect`
 *  n'a qu'un `typeof xSchema` par nom — la collision est la faute, pas son issue.
 *  @param modules le contenu des modules à lire, `{ nom, texte }` — injectable pour la preuve de câblage. */
function litterauxDesSchemas(modules: readonly Module[] = contenusDesModules()): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const { fichier: { rel: fichier }, sourceFile } of analyserCorpus(modules.map(({ nom, texte }) => ({ rel: nom, text: texte })))) sourceFile!.forEachChild((n) => {
    if (!ts.isVariableStatement(n)) return;
    for (const d of n.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || !d.initializer) continue;
      let lit: string | null = null;
      const chercher = (x: ts.Node): void => {
        if (
          ts.isPropertyAssignment(x) &&
          x.name.getText() === 'type' &&
          ts.isCallExpression(x.initializer) &&
          ts.isPropertyAccessExpression(x.initializer.expression) &&
          x.initializer.expression.name.text === 'literal' &&
          ts.isStringLiteralLikeNode(x.initializer.arguments[0])
        ) {
          lit ??= (x.initializer.arguments[0] as ts.StringLiteral).text;
          return;
        }
        x.forEachChild(chercher);
      };
      chercher(d.initializer);
      if (out.has(d.name.text))
        throw new Error(`\`${d.name.text}\` est déclaré par DEUX modules de schémas (${fichier}) : un nom, un module.`);
      out.set(d.name.text, lit);
    }
  });
  return out;
}

/** Les `type` de l'union manuscrite `Effect`, lus à l'AST. Un membre non résolu sort sous une clé
 *  `<…>` PARLANTE : il ferait rougir l'égalité au lieu de disparaître en silence. */
function typesDuType(texteUnion?: string): string[] {
  const schemas = litterauxDesSchemas();
  const manuscrits = new Map([...corpsManuscrits(EFFETS), ...corpsManuscrits(FLOW_CORE)]);
  const sf = texteUnion ? ast({ rel: EFFETS, text: texteUnion })! : source(EFFETS);
  const alias = aliasDe(sf);
  // DEUX causes distinctes, deux libellés : le schéma n'existe dans aucun module de `modulesDesSchemas`, ou il y existe mais ne
  // porte aucun `type: z.literal(…)`. Les confondre enverrait chercher un discriminant manquant là où c'est le SYMBOLE qui manque.
  const discriminant = (nom: string): string => (schemas.has(nom)
    ? schemas.get(nom) ?? `<schéma sans littéral \`type\`: ${nom}>`
    : `<symbole introuvable dans les modules de schémas: ${nom}>`);
  const types: string[] = [];
  for (const m of membresDEffect(sf)) {
    if (!ts.isTypeReferenceNode(m)) {
      types.push(`<non-référence: ${m.getText().slice(0, 40)}>`);
      continue;
    }
    // `z.infer<typeof xSchema>`, nu ou sous un alias — le membre COMPOSE un schéma nommé d'un module de schémas.
    const nom = schemaDuMembre(m, alias);
    if (nom !== undefined) {
      types.push(discriminant(nom));
      continue;
    }
    const liste = listeDuMembre(sf, m);
    if (liste) {
      types.push(...liste.schemas.map(discriminant));
      continue;
    }
    const manuscrit = m.typeName.getText();
    types.push(manuscrits.get(manuscrit) ?? `<corps manuscrit introuvable: ${manuscrit}>`);
  }
  return types;
}

/** Les discriminants des options d'`effectSchema` — le `z.lazy` est déroulé pour atteindre la
 *  `discriminatedUnion` réellement servie à la porte. */
function typesDuSchema(): string[] {
  const union = ouverts([effectSchema]).find((n) => defDe(n)?.type === 'union');
  return enfantsDe(union)
    .filter((e) => e.segment.startsWith('|'))
    .map(({ noeud }) => {
      const valeurs = defDe(enfantsDe(noeud).find((e) => e.cle === 'type')?.noeud)?.values;
      if (!Array.isArray(valeurs) || valeurs.length !== 1 || typeof valeurs[0] !== 'string')
        throw new Error('Discriminant type absent ou non littéral de chaîne unique');
      return valeurs[0];
    });
}

describe('`effectSchema` — verrou d\'union : les discriminants du SCHÉMA == ceux du TYPE', () => {
  const typesType = typesDuType();
  const typesSchema = typesDuSchema();
  const duType = new Set(typesType);
  const duSchema = new Set(typesSchema);

  it('les deux extractions VOIENT leur union (une lecture muette rendrait l\'égalité vacueuse)', () => {
    expect(typesType.length).toBeGreaterThan(50);
    expect(typesSchema.length).toBeGreaterThan(50);
    expect(
      typesType.filter((k) => k.startsWith('<')),
      `Membre(s) d'\`Effect\` dont le discriminant n'a pas été résolu :\n${typesType.filter((k) => k.startsWith('<')).join('\n')}`,
    ).toEqual([]);
    expect(typesSchema.length, 'discriminant DUPLIQUÉ dans les options du schéma.').toBe(duSchema.size);
    expect(typesType.length, 'membre DUPLIQUÉ dans l\'union manuscrite `Effect`.').toBe(duType.size);
  });

  it('AUCUNE variante du type ne MANQUE au schéma — la porte refuserait un effet que le moteur exécute', () => {
    const manquants = [...duType].filter((k) => !duSchema.has(k));
    expect(manquants, `Variante(s) d'\`Effect\` absente(s) des options d'\`effectSchema\` (refusées au runtime) :\n${manquants.join('\n')}`).toEqual([]);
  });

  it('AUCUNE variante EN TROP au schéma — la porte accepterait un effet que le moteur ne sait pas exécuter', () => {
    const enTrop = [...duSchema].filter((k) => !duType.has(k));
    expect(enTrop, `Option(s) d'\`effectSchema\` sans membre correspondant dans \`Effect\` :\n${enTrop.join('\n')}`).toEqual([]);
  });

  it('deux modules qui déclarent le MÊME `xSchema` lèvent NOMMÉMENT (preuve de câblage de la garde de collision)', () => {
    const homonyme = "export const revealClueSchema = z.strictObject({ type: z.literal('revealClue'), indiceId: z.string() });";
    // Le jouet REJOUE la lecture réelle : les vrais modules de schémas PLUS un module qui redéclare l'un
    // de leurs symboles. Sans la garde, la seconde lecture écraserait la première en silence.
    const jouet = [
      ...contenusDesModules(),
      { nom: 'src/data/schemas/grammaire/jouet.ts', texte: ["import { z } from 'zod';", homonyme, ''].join('\n') },
    ];
    expect(() => litterauxDesSchemas(jouet)).toThrowError(/revealClueSchema.*DEUX modules de schémas/s);
    expect(() => litterauxDesSchemas(), 'les modules RÉELS ne doivent porter aucun homonyme.').not.toThrow();
  });

  it('un membre dont le SCHÉMA n’est plus résolu sort NOMMÉ, jamais en silence (preuve de câblage)', () => {
    const brut = entreeDe(EFFETS).text;
    // La sonde vise un membre de l'UNION `Effect` : la mutation porte sur le SEUL bloc de l'union, jamais
    // sur une autre occurrence du même `z.infer` dans le module.
    const bloc = /export type Effect =[\s\S]*?;\n/.exec(brut);
    expect(bloc, 'union `Effect` introuvable dans `effets.ts` : la sonde ne mesure plus rien.').not.toBeNull();
    const premier = /z\.infer<typeof (\w+)>/.exec(bloc![0]);
    expect(premier, 'aucun membre `z.infer<typeof …>` dans `Effect` : la sonde ne mesure plus rien.').not.toBeNull();

    const nom = premier![1];
    const mute = brut.replace(bloc![0], bloc![0].replace(`z.infer<typeof ${nom}>`, `z.infer<typeof ${nom}Ailleurs>`));
    expect(mute, 'la mutation n’a rien changé — la sonde serait vacueuse.').not.toBe(brut);

    // Un symbole de schéma qui disparaît ne doit PAS s'évaporer de l'union (le verrou deviendrait
    // vert en mesurant une union amputée) : il sort sous sa clé `<…>` et fait rougir l'égalité.
    expect(typesDuType(mute).filter((k) => k.startsWith('<'))).toEqual([
      `<symbole introuvable dans les modules de schémas: ${nom}Ailleurs>`,
    ]);
  });
});
