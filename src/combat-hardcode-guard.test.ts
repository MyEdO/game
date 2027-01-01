import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entreeDe, readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
import { porteDeTousLesProjets } from '../scripts/guards/lib/porteDesProjets.mjs';
import { PORTEE_HARDCODE, scanHardcode } from '../scripts/guards/lib/hardcode.mjs';
import { estFichierVitest, estKitDeTest } from '../scripts/guards/lib/fichierVitest.mjs';

/**
 * Garde-fou « tout migrer » — réactions codées PAR-NOM d'entité de catalogue au lieu de la DONNÉE
 * (`TriggeredEffect`/`passive`, champ déclaré sur l'entrée). Doctrine : `.claude/rules/moteur-et-flux.md`,
 * fiche `user-doctrine-maximum-data-driven`.
 *
 * QUESTION : un fichier de production de `PORTEE_HARDCODE` nomme-t-il une entité dans une réaction ? →
 * marqueurs par-nom (`hardcode.mjs`) : `hasTraitKey`/`hasTalent`/`hasQuality`/`qualityIndice` à 2ᵉ argument
 * LITTÉRAL, `hasCondition`/`stacks` à `COND.*` ou à littéral hors machinerie d'arène (`MACHINERY_RX`),
 * marqueur nu `isUnstable`, ou écrit-il une Difficulté de règle en littéral sous `src/` (`DIFFICULTE_RX`) → aucun site.
 *
 * PRIMITIVE : `scanHardcode` (`scripts/guards/lib/hardcode.mjs`, partagée avec le hook pre-commit), scan
 * LIGNE par ligne, commentaires et imports retirés.
 *
 * PÉRIMÈTRE : `PORTEE_HARDCODE` — `engine`, `noyau` et `ZONES_HOTES_ET_PROJETS` (#6056), hors suites et kits.
 *
 * ANGLES MORTS : un appel dont le 2ᵉ argument est sur une AUTRE ligne que la parenthèse ouvrante ; un
 * littéral factorisé en constante (`hasQuality(w, SALVE)`) ; un appel par un autre nom (alias d'import).
 *
 * BASELINE : aucune, zéro site. Tickets : Lot 8, #2778, #385, #411, #413, #3059, #4574, #6056.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXCLUDED = (rel: string) => estFichierVitest(rel) || estKitDeTest(rel);

/** Les sites réactifs par-nom de `PORTEE_HARDCODE`, `fichier : ligne`. */
function sitesParNom(): string[] {
  return readCorpus(PORTEE_HARDCODE, { tests: true, porte: porteDeTousLesProjets })
    .filter(({ rel }) => !EXCLUDED(rel))
    .flatMap(({ rel, text }) => scanHardcode(rel, text).map(({ line, detail }) => `${rel}:${line} ${detail}`));
}

describe('garde-fou « tout migrer » — réactions de combat hardcodées (Lot 8)', () => {
  it(`aucun fichier de ${PORTEE_HARDCODE.join(', ')} ne nomme une entité dans une réaction`, () => {
    expect(sitesParNom(), 'Réaction codée par nom : la déclarer dans la DONNÉE (TriggeredEffect, passif, capacité, champ de l’entrée)').toEqual([]);
  });

  it('#385 — arg LITTÉRAL de chaîne signalé, arg DONNÉE/variable/paramètre non signalé', () => {
    // (a) littéral => réaction par-nom en dur => signalée.
    expect(scanHardcode('src/x.ts', "if (hasTraitKey(c.traits, 'tentacules')) {").length).toBe(1);
    expect(scanHardcode('src/x.ts', "const b = hasTalent(c, 'Béni');").length).toBe(1);
    // (b) accès de propriété / variable / paramètre => data-driven => NON signalé.
    expect(scanHardcode('src/x.ts', 'if (hasTalent(c, spec.easierIf!.hasTalent)) {').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'const b = hasTraitKey(c.traits, key);').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'export function hasTalent(c: Combatant, name: string): boolean {').length).toBe(0);
    // gabarit avec interpolation = dynamique => NON littéral ; sans interpolation => littéral.
    expect(scanHardcode('src/x.ts', 'const b = hasTalent(c, `${prefix}-beni`);').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'const b = hasTalent(c, `beni`);').length).toBe(1);
  });

  it('#2778 — une Difficulté de règle en littéral signalée ; lue, par défaut ou écrite par une scène, non', () => {
    const compte = (ligne: string, fichier = 'src/x.ts') => scanHardcode(fichier, ligne).length;
    expect(compte("const st = monoStep({ actor, difficulty: 'accessible' });")).toBe(1);
    expect(compte("  difficulty: groupe ? 'difficile' : DIFFICULTE_PAR_DEFAUT,")).toBe(1);
    expect(compte("  difficulty: testDeRegle('double-journee', 'tenir', cat).difficulty,")).toBe(0);
    expect(compte("  difficulty: 'intermediaire',")).toBe(0);
    expect(compte("  difficulty: 'facile',", 'projets/x/scene.ts')).toBe(0);
  });

  it('#6056 — hasQuality/qualityIndice à id LITTÉRAL signalé, à id donnée non signalé', () => {
    expect(scanHardcode('src/x.ts', "if (hasQuality(w, 'salve', cat)) {").length).toBe(1);
    expect(scanHardcode('src/x.ts', "const n = qualityIndice(w, 'recharge', cat) ?? 0;").length).toBe(1);
    expect(scanHardcode('src/x.ts', 'if (hasQuality(w, q.id, cat)) {').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'const n = qualityIndice(w, spec.qualite) ?? 0;').length).toBe(0);
  });

  it('#385 — le site data-driven réel de `easierIf` (`causeDAllegement`) ne remonte pas', () => {
    const { rel, text } = entreeDe(join(ROOT, 'src/engine/decisionDuTest.ts'));
    expect(text).toContain('hasTalent(c, e.hasTalent!, cat)');
    expect(scanHardcode(rel, text)).toEqual([]);
  });

  it('#413 — backtick statique signalé, interpolé non signalé', () => {
    expect(scanHardcode('src/x.ts', 'if (hasCondition(c, `inconscient`)) {').length).toBe(1);
    expect(scanHardcode('src/x.ts', 'if (hasCondition(c, `${cond}`)) {').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'hasCondition(c, `etat-${x}`)').length).toBe(0);
  });

  it('#413 — arg littéral en ligne de machinerie compté ; COND.* canonique retranché', () => {
    expect(scanHardcode('src/x.ts', "const _ = stacks(c, 'inconscient');").length).toBe(1);
    expect(scanHardcode('src/x.ts', 'const before = stacks(c, COND.extenue);').length).toBe(0);
  });
});
