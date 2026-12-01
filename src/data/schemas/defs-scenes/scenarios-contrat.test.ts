/**
 * Contrat des SCÈNES et CARTES CONSTRUITES par les scénarios de test (#1466 L1a T3-c, #2199).
 *
 * Le corpus de `effets.test.ts` scanne les documents JSON ; celui-ci prend l'autre moitié du réel :
 * les scènes fabriquées EN TYPESCRIPT (`arena`/`buildScene`/littéraux) par les scénarios du menu
 * Tests, et leurs cartes du monde (`worldMap`, chargée par `poserScenario` sans autre parse). Même patron de contrat : registre GÉNÉRÉ parcouru en entier, PLANCHER de corpus asserté (un
 * vert vide reste impossible ; le compte RÉEL s'imprime en diagnostic — un cardinal vivant qu'un lot
 * ÉTRANGER fait croître ne rougit pas ce fichier), zéro KO, chaque refus NOMMANT le scénario et le
 * chemin zod.
 *
 * Chemin RÉEL : `SCENARIOS` (registre `scripts/gen-registry.mjs`) est ce que `test-scenarios/index.ts`
 * trie pour le menu ; chaque entrée porte ses scènes DÉJÀ construites (`scene`, `extraScenes`) —
 * aucune reconstruction ici, on parse exactement les objets que le lancement charge.
 */
import { idsDeTest } from '../../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { SCENARIOS } from '../../../scenes/test-scenarios/_registry.generated';
import { sceneSchema } from './scene';
import { refsNarrativesPendantes } from './refs-narratives';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { worldMapSchema } from './worldmap';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { catalogueDuBanc } from '../../../noyau/banc.testkit';

const CAT = catalogueDuBanc();

/** Toutes les scènes qu'un scénario apporte au projet : la scène d'entrée + ses destinations. */
function scenesDe(s: (typeof SCENARIOS)[number]): { chemin: string; scene: unknown }[] {
  const c = s.construire(idsDeTest, CAT);
  const out = [{ chemin: `${s.id}.scene`, scene: c.scene as unknown }];
  (c.extraScenes ?? []).forEach((sc, i) => out.push({ chemin: `${s.id}.extraScenes[${i}] (${sc.id})`, scene: sc }));
  return out;
}

describe('sceneSchema — les scènes CONSTRUITES par les scénarios de test', () => {
  const scenes = SCENARIOS.flatMap(scenesDe);

  it('le contrat VOIT le corpus qu’il prétend mesurer', () => {
    expect(SCENARIOS.length, 'aucun scénario au registre').toBeGreaterThan(0);
    expect(scenes.length, 'aucune scène construite (scene + extraScenes)').toBeGreaterThanOrEqual(SCENARIOS.length);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });

  it('CHAQUE scène construite parse — le refus NOMME le scénario et le chemin', () => {
    const ko = scenes
      .map(({ chemin, scene }) => ({ chemin, r: parserSousCatalogue(sceneSchema, scene, catalogueDuProcessus()) }))
      .filter((x) => !x.r.success)
      .map((x) => `${x.chemin} — ${x.r.success ? '' : x.r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' ; ')}`);
    expect(ko, `Scène(s) de scénario que le schéma refuse :\n${ko.join('\n')}`).toEqual([]);
  });
});

/**
 * RÉFÉRENCES NARRATIVES (#679) — la FK que `projetSchema` pose sur un projet (`refsNarrativesPendantes`),
 * jouée sur chaque scénario : ses scènes, sa carte et SON narratif (vide s'il n'en porte pas), tels que
 * `poserScenario` les charge. Un Effect dont une clé de `REFERENCES_NARRATIVES` désigne une entrée
 * absente du narratif du scénario est ROUGE, nommé par le scénario et le chemin.
 */
describe('références narratives des scénarios de test — résolues à LEUR narratif', () => {
  it('aucune référence pendante — le refus NOMME le scénario et le chemin', () => {
    const ko = SCENARIOS.flatMap((s) => {
      const c = s.construire(idsDeTest, CAT);
      const doc = { scenes: [c.scene, ...(c.extraScenes ?? [])], worldMap: c.worldMap };
      return refsNarrativesPendantes(doc, c.narratif ?? emptyNarratif()).map((f) => `${s.id} — ${f.chemin.join('.')}: ${f.message}`);
    });
    expect(ko, `Référence(s) narrative(s) pendante(s) :\n${ko.join('\n')}`).toEqual([]);
  });
});

describe('worldMapSchema — les cartes CONSTRUITES par les scénarios de test', () => {
  const cartes = SCENARIOS.flatMap((s) => {
    const carte = s.construire(idsDeTest, CAT).worldMap;
    return carte ? [{ chemin: `${s.id}.worldMap`, carte: carte as unknown }] : [];
  });

  it('le contrat VOIT des cartes', () => {
    expect(cartes.length, `cartes construites : ${cartes.length}`).toBeGreaterThanOrEqual(1);
  });

  it('CHAQUE carte construite parse — le refus NOMME le scénario et le chemin', () => {
    const ko = cartes
      .map(({ chemin, carte }) => ({ chemin, r: parserSousCatalogue(worldMapSchema, carte, catalogueDuProcessus()) }))
      .filter((x) => !x.r.success)
      .map((x) => `${x.chemin} — ${x.r.success ? '' : x.r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' ; ')}`);
    expect(ko, `Carte(s) de scénario que le schéma refuse :\n${ko.join('\n')}`).toEqual([]);
  });
});
