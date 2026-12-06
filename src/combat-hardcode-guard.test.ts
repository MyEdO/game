import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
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
 * marqueurs nus `isBestial`/`isUnstable` → compte par fichier confronté à `BASELINES`.
 *
 * PRIMITIVE : `scanHardcode` (`scripts/guards/lib/hardcode.mjs`, partagée avec le hook pre-commit), scan
 * LIGNE par ligne, commentaires et imports retirés.
 *
 * PÉRIMÈTRE : `PORTEE_HARDCODE` — `engine`, `noyau` et `ZONES_HOTES_ET_PROJETS` (#6056), hors suites et kits.
 *
 * ANGLES MORTS : un appel dont le 2ᵉ argument est sur une AUTRE ligne que la parenthèse ouvrante ; un
 * littéral factorisé en constante (`hasQuality(w, SALVE)`) ; un appel par un autre nom (alias d'import).
 *
 * BASELINE : `decroissant` — gelée par fichier à la mesure, cliquet dans les deux sens (un site de plus est une
 * régression, un site de moins exige d'abaisser l'entrée). Un fichier absent a une baseline 0. Tickets : Lot 8,
 * #385, #411, #413, #3059, #6056.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXCLUDED = (rel: string) => estFichierVitest(rel) || estKitDeTest(rel);

const BASELINES: Record<string, number> = {
  'src/engine/traits/dispatch.ts': 2, // isUnstable, isBestial
  'src/noyau/monde/ai.ts': 6,
  'src/noyau/combatManeuvers.ts': 1, // isBestial
  'src/engine/rest.ts': 7,
  'src/engine/combat.ts': 5,
  // `determination: { category: 'characteristics', id: 'determination' }` matche la signature textuelle
  // `id: 'determination` de `TRAIT_TALENT_RX` : une entrée de TABLE d'ids stables du Codex (#1078), pas une
  // réaction. Une SECONDE occurrence dans ce fichier échouera.
  'src/engine/ruleRefs.ts': 1,
  'src/engine/conditions.ts': 1, // AA 07 l.67
  'src/engine/exposure.ts': 1,
  'src/noyau/travelFlow.ts': 1,
  'src/noyau/restFlow.ts': 1, // AA 09 l.15
  'src/noyau/travelPostes.ts': 1,
  'src/engine/healing.ts': 2,
  // #6056 — stock révélé par le volet `hasQuality`/`qualityIndice` et par la portée hôtes et projets, GELÉ.
  'src/engine/conjuredWeapons.ts': 1,
  'src/engine/items.ts': 11,
  'src/engine/oups.ts': 2,
  'src/engine/warMachineCrew.ts': 1,
  'src/engine/weaponDamage.ts': 2,
  'src/engine/weaponGroup.ts': 1,
  'src/engine/wearPenalty.ts': 2,
  'src/engine/woundsCalc.ts': 1,
  'src/noyau/combatFlow.ts': 4,
  'src/noyau/testsDeScene.ts': 1,
  'projets/roguelite/src/noyau/soins.ts': 2,
};

/** Nombre de sites réactifs par-nom, par fichier relatif (uniquement les fichiers non-vides). */
function countsByFile(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { rel, text } of readCorpus(PORTEE_HARDCODE, { tests: true, porte: porteDeTousLesProjets })) {
    if (EXCLUDED(rel)) continue;
    const n = scanHardcode(rel, text).length;
    if (n > 0) counts[rel] = n;
  }
  return counts;
}

describe('garde-fou « tout migrer » — réactions de combat hardcodées (cliquet généralisé, Lot 8)', () => {
  it(`aucun fichier de ${PORTEE_HARDCODE.join(', ')} ne dépasse sa baseline gelée`, () => {
    const counts = countsByFile();
    const offenders: string[] = [];
    for (const [rel, n] of Object.entries(counts)) {
      const baseline = BASELINES[rel] ?? 0;
      if (n > baseline) offenders.push(`${rel} : ${n} sites réactifs par-nom (baseline gelée ${baseline})`);
    }
    expect(
      offenders,
      'Nouveau(x) hardcode(s) réactif(s) par-nom — migrer vers la DONNÉE (TriggeredEffect/passive), ' +
        `ou si migration déjà faite ABAISSER la baseline du fichier :\n${offenders.join('\n')}`,
    ).toEqual([]);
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

  it('#6056 — hasQuality/qualityIndice à id LITTÉRAL signalé, à id donnée non signalé', () => {
    expect(scanHardcode('src/x.ts', "if (hasQuality(w, 'salve', cat)) {").length).toBe(1);
    expect(scanHardcode('src/x.ts', "const n = qualityIndice(w, 'recharge', cat) ?? 0;").length).toBe(1);
    expect(scanHardcode('src/x.ts', 'if (hasQuality(w, q.id, cat)) {').length).toBe(0);
    expect(scanHardcode('src/x.ts', 'const n = qualityIndice(w, spec.qualite) ?? 0;').length).toBe(0);
  });

  it('#385 — le site data-driven réel combatEffects.ts (spec.easierIf!.hasTalent) ne remonte plus', () => {
    const src = readFileSync(join(ROOT, 'src/noyau/combatEffects.ts'), 'utf8');
    const findings = scanHardcode('src/noyau/combatEffects.ts', src);
    expect(findings.map((f) => f.detail).filter((d) => /easierIf/.test(d))).toEqual([]);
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

  it('CLIQUET : toute baseline devenue trop haute (fichier assaini) doit être ABAISSÉE', () => {
    // Sans ce resserrage, la baseline ne fond jamais : un fichier nettoyé par un lot suivant
    // resterait toléré à son ancien niveau. Ici elle devient rouge → la dette se rembourse
    // mécaniquement au fil des migrations (même patron que no-emoji-affordance.test.ts).
    const counts = countsByFile();
    const stale: string[] = [];
    for (const [rel, baseline] of Object.entries(BASELINES)) {
      const n = counts[rel] ?? 0;
      if (n < baseline) stale.push(`${rel} : baseline ${baseline}, réel ${n} — ABAISSER la baseline`);
    }
    expect(stale, 'Baseline(s) PÉRIMÉE(s) — abaisser ces entrées de BASELINES').toEqual([]);
  });
});
