import { ast, analyserCorpus } from '../../scripts/guards/lib/dialecte.mjs';
/**
 * GARDE « une feuille de boucle a un CONSOMMATEUR » (#1318 V6) : une feuille de résolution que nulle boucle ne lit est un no-op
 * silencieux, que la donnée porte et que personne ne joue.
 *
 * MESURE : occurrences du LITTÉRAL de chaîne (nœuds `StringLiteral` de l'AST — jamais un commentaire
 * ni de la prose) dans les sources de `src/`, hors fichiers de DÉFINITION et d'affichage, et hors tests.
 *
 * ANGLE DÉCLARÉ : la mesure ne relie pas le littéral à son TYPE — un homonyme d'un autre vocabulaire
 * compte comme consommation. La garde est donc un DÉTECTEUR DE PLANCHER :
 * elle ne peut pas manquer un vrai zéro, elle peut être trop indulgente. C'est le sens utile ici.
 */
import { describe, it, expect } from 'vitest';
import * as ts from 'typescript/ast';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { feuilleDeBoucleSchema, type FeuilleDeBoucle } from './schemas/grammaire/resolutionDActivite';

type Feuille = FeuilleDeBoucle['type'];
const FEUILLES = feuilleDeBoucleSchema.options.map((o) => o.shape.type.value);

/** Fichiers qui DÉFINISSENT le vocabulaire ou le disent au Codex (l'y citer n'est pas le consommer). */
const DEFINITION_FILES = new Set([
  'src/data/schemas/grammaire/resolutionDActivite.ts',
  'src/data/schemas/defs/regles/activities.ts',
  'src/noyau/codex/mots/feuilleDeBoucle.ts',
]);

/** Mot HORS vocabulaire, forgé au runtime pour les fixtures de MORSURE — jamais un membre réel, dont
 *  le zéro consommateur serait un vrai défaut. */
const MOT_FORGE = 'feuilleQuiNExistePas' as Feuille;

/** Littéraux de chaîne d'un source (nœuds AST — ni commentaires, ni prose de gabarit). */
export function stringLiteralsOf(relPath: string, contenu: string, sf = ast({ rel: relPath, text: contenu })!): Set<string> {
  const found = new Set<string>();
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) found.add(n.text);
    n.forEachChild(visit);
  };
  sf.forEachChild(visit);
  return found;
}

/** Consommateurs (chemins relatifs) de chaque feuille, hors définitions et hors tests. */
export function consommateursParFeuille(
  files: { rel: string; contenu: string }[],
  feuilles: readonly Feuille[],
): Map<Feuille, string[]> {
  const out = new Map<Feuille, string[]>(feuilles.map((r) => [r, []]));
  for (const { fichier: { rel, text }, sourceFile } of analyserCorpus(files.filter((f) => !DEFINITION_FILES.has(f.rel)).map(({ rel, contenu }) => ({ rel, text: contenu })))) {
    const lits = stringLiteralsOf(rel, text, sourceFile!);
    for (const r of feuilles) if (lits.has(r)) out.get(r)!.push(rel);
  }
  return out;
}

let consumersMemo: Map<Feuille, string[]> | undefined;
function consommateursReels(): Map<Feuille, string[]> {
  return (consumersMemo ??= consommateursParFeuille(
    readCorpus(['src']).map(({ rel, text }) => ({ rel, contenu: text })),
    FEUILLES,
  ));
}

describe('garde — une feuille de boucle a un CONSOMMATEUR (#1318 V6)', () => {
  it('chaque feuille est lue par au moins un consommateur de production — SANS exception', { timeout: 60_000 }, () => {
    const consumers = consommateursReels();
    expect(consumers.size, 'le balayage n’a pas couvert tout le vocabulaire').toBe(FEUILLES.length);
    const mesure = FEUILLES.map((r) => `${r} : ${(consumers.get(r) ?? []).length}`);
    const orphelins = FEUILLES
      .filter((r) => (consumers.get(r) ?? []).length === 0);
    expect(
      orphelins,
      'Feuille(s) SANS consommateur — un membre du vocabulaire que personne ne lit est un no-op\n' +
        'silencieux : la faire lire à sa boucle, ou la retirer de la grammaire ET de la donnée.\n' +
        'Consommateurs mesurés :\n' + mesure.join('\n'),
    ).toEqual([]);
  });

  it('MORSURE : le détecteur voit une feuille absente, et ne s’émeut pas d’une présente (fixture)', () => {
    const fixture = [
      { rel: 'src/noyau/fauxFlow.ts', contenu: "export const f = (d: Def) => travailDeMer(d)?.type === 'cartographierLaMer' ? 1 : 0;" },
      { rel: 'src/data/schemas/grammaire/resolutionDActivite.ts', contenu: `export const X = ['cartographierLaMer', '${MOT_FORGE}'];` }, // définition : ignorée
    ];
    const consumers = consommateursParFeuille(fixture, ['cartographierLaMer', MOT_FORGE]);
    expect(consumers.get('cartographierLaMer')).toEqual(['src/noyau/fauxFlow.ts']);
    expect(consumers.get(MOT_FORGE)).toEqual([]);
  });

  it('MORSURE : un littéral de COMMENTAIRE ne compte pas comme consommation', () => {
    const fixture = [{ rel: 'src/noyau/fauxFlow.ts', contenu: `// mentionne '${MOT_FORGE}' en prose\nexport const f = 1;` }];
    expect(consommateursParFeuille(fixture, [MOT_FORGE]).get(MOT_FORGE)).toEqual([]);
  });
});
