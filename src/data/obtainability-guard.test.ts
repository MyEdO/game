import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { computeObtainability } from '../../scripts/data/lib/obtainabilityGraph';
import { lignesDeTest } from './carriereDeTest.testkit';
import { poserLeDataset } from './datasetDeTest.testkit';
import { idDeFixture } from './idDeFixture.testkit';

/**
 * Obtenabilité réelle (#321, #326) : chaque Talent et chaque Sort a un chemin d'obtention en jeu (carrière, espèce,
 * statblock, gabarit, table aléatoire, op `grantTalent`, scène `learnSpell`, Talent de lanceur ;
 * `scripts/data/lib/obtainabilityGraph.ts`). Les références que le livre ferme aux personnages portent `codexOnly` :
 * - `sang-neuf` (ADE I 34 l.61-69) : Talent réservé au lignage Éonir
 *   Harioth (« si un Joueur souhaite relever le défi, il peut… ajouter à son Personnage Harioth un
 *   Talent spécial »/« traitée avec condescendance par les Éonirs des autres lignages ») — l'espèce
 *   Éonir n'est PAS jouable dans `species.json` (0 entrée). Contenu de référence, `codexOnly:true`.
 * - `benediction-de-tzeentch`/`disciple-du-changement`/`double-vie` (EDOC 085-106 « La Main pourpre »
 *   l.81-101) : « Les Talents suivants sont parfois accordés aux cultistes de Tzeentch, mais ne sont
 *   pas accessibles à d'autres personnes dans des circonstances normales » (l.83) — RAW lui-même les
 *   déclare hors progression PJ standard. `codexOnly:true`.
 * - `empreint-de-la-magie` (EDOC 101 « Influence Maléfique de Tzeentch » l.248-258) : octroyé comme
 *   effet d'Incantation imparfaite dans une zone influencée par Tzeentch — mécanique de scène de
 *   campagne (« Main pourpre ») non authorée dans `src/scenes/`. `codexOnly:true`.
 * - `magie-du-chaos` (LDB 10 l.699-707 ; carrière concrète EDOC 095 l.7 « Magus du Culte de
 *   Tzeentch — destinée uniquement aux PNJ … utilisée par les PJ avec la permission du MJ ») : AUCUNE
 *   carrière/mutation de nos livres ne l'accorde à un PJ (vérifié `careerLevels.json`/mutations table
 *   Physique+Mentale EDOC 084 — aucune entrée « Magie du Chaos », seule « Fuite aethyrique » octroie
 *   le Talent DISTINCT `sorcier`). `codexOnly:true` — cascade sur les 10 Sorts `famille:'chaos'` orphelins
 *   (`allure-demoniaque`, `aspect-sublime`, `decharge-de-corruption`, `dechirer-l-aethyr`,
 *   `esclave-des-tenebres`, `explosion-de-corruption`, `obsession`, `odieux-messager`,
 *   `pouvoir-du-chaos`, `flot-de-corruption`) + `consentement` : exemptés via le même flag
 *   (`obtainabilityGraph.ts` exclut la famille `chaos` de `spellNever` quand `magie-du-chaos` est
 *   `codexOnly`), pas un silence par-sort.
 * - `talent-aleatoire` (LDB 06 l.168) : entrée MÉTA de la table de tirage, `codexOnly:true`.
 */
const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('chemins d’obtention d’un niveau alternatif', () => {
  const { etude, autre, variante, livre } = lignesDeTest();
  const talent = idDeFixture('talent', 'talent-de-variante');
  poserLeDataset('careerLevels', (vivants) => [...vivants, ...livre['careerLevels.json'].map((n) => (n.id === variante ? { ...n, talents: [{ id: talent }] } : n))]);

  it('le Talent s’obtient au rang remplacé de chaque carrière', () => {
    expect([...computeObtainability(ROOT, []).talentSources.get(talent)!]).toEqual([`carriere:${etude}#2`, `carriere:${autre}#2`]);
  });
});

describe('garde-fou obtenabilité réelle (talents/sorts jamais obtenables)', () => {
  it('chaque Talent a un chemin d’obtention', () => {
    expect(computeObtainability(ROOT).talentNever.map((t) => t.id), 'câbler une source (carrière, espèce, créature, gabarit, mutation, étoile, scène), ou documenter la référence codex-seulement et poser `codexOnly`').toEqual([]);
  });

  it('chaque Sort a un chemin d’obtention', () => {
    expect(computeObtainability(ROOT).spellNever.map((v) => v.id), 'câbler un Talent de lanceur, un Domaine, un Culte ou une scène').toEqual([]);
  });
});
