/**
 * Les désignations de l'atelier du Codex se mesurent sous le catalogue que l'atelier juge (#5070, #5081) : un paquet qui
 * désigne une créature présente au seul catalogue passé, ou au livre de son projet, la désigne, et sa mesure lève sans elle.
 */
import { describe, expect, it } from 'vitest';
import { designations } from './schemas/catalogue/atelier';
import { reperesDuParse } from './schemas/grammaire/ref';
import { projetSchema } from './schemas/defs-scenes/projet';
import { versDisque } from './schemas/grammaire/prose';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { bibliothequeDe, composer, type Catalogue } from './schemas/catalogue/catalogue';
import { auChemin } from '../lib/objet.mjs';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { jugerSousCatalogue } from './schemas/catalogue/references';

const CREATURE = 'creature-de-la-fixture-designations';

const ENTREE = {
  id: CREATURE, type: 'creatures', label: 'Créature de la fixture', source: { book: 'livre-de-base', page: 1 }, titre: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, sansRecolte: 'Créature de banc.',
};

/** Le catalogue du processus, augmenté de la créature de la fixture. */
const avecLaCreature = (): Catalogue => {
  const cat = catalogueDuProcessus();
  const bib = bibliothequeDe(cat);
  return composer({ ...bib, 'creatures.json': [...(bib['creatures.json'] as readonly unknown[]), ENTREE] }, cat.composition);
};

/** Le paquet de test, sa première référence de créature reposée sur la créature de la fixture. */
function paquetQuiDesigneLaFixture() {
  const repere = jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(projetSchema, versDisque(paquetDeTest))).find((r) => r.type === 'creature' && !r.parCle)!;
  const projet = structuredClone(paquetDeTest) as unknown as Record<string, unknown>;
  const parent = auChemin(projet, repere.path.slice(0, -1)) as Record<string | number, unknown>;
  parent[repere.path[repere.path.length - 1] as string | number] = CREATURE;
  return { fichier: 'paquet-de-fixture.json', projet };
}

describe('atelier du Codex — désignations sous le catalogue jugé', () => {
  it('la créature du seul catalogue passé est désignée sous lui', () => {
    expect(designations('creatures', CREATURE, [paquetQuiDesigneLaFixture()], avecLaCreature()).some((d) => d.startsWith('paquet-de-fixture.json › '))).toBe(true);
  });

  it('la créature du livre d’un projet y est désignée, sous un catalogue sans elle', () => {
    const paquet = { ...paquetQuiDesigneLaFixture(), composition: { livre: { 'creatures.json': [ENTREE] } } };
    expect(designations('creatures', CREATURE, [paquet], catalogueDuProcessus()).some((d) => d.startsWith('paquet-de-fixture.json › '))).toBe(true);
  });

  it('sous un catalogue sans elle, la mesure du paquet lève', () => {
    expect(() => designations('creatures', CREATURE, [paquetQuiDesigneLaFixture()], catalogueDuProcessus())).toThrow(/parse de mesure/);
  });
});
