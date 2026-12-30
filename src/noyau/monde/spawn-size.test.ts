import { describe, it, expect } from 'vitest';
import { statblockToCombatant, creatureToCombatant } from './spawn';
import { entitySize } from './footprint';
import { sizeFromTraits } from '../../engine/size';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { sourceDeLaGraine } from '../rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

describe('sizeFromTraits + dérivation de Taille au spawn (LDB 85)', () => {
  it('parse le trait Taille (insensible accents/casse)', () => {
    expect(sizeFromTraits([{ id: 'taille', arg: 'Énorme' }])).toBe('enorme');
    expect(sizeFromTraits([{ id: 'arme', arg: 'Épée' }, { id: 'taille', arg: 'Grande' }])).toBe('grande');
    expect(sizeFromTraits([{ id: 'taille', arg: 'de Petite à Énorme' }])).toBe('enorme'); // plage → borne haute
    expect(sizeFromTraits([{ id: 'arme' }])).toBeNull();
  });

  // #146 : un paquet de campagne portait `arg:'Petite'`/`arg:'Monstrueuse'` (LIBELLÉ du livre, capitalisé)
  // au lieu de l'id du registre FERMÉ `sizes` (`petite`/`monstrueuse`) — `parseTraitInstance` (couture
  // d'édition, `engine/traits/dispatch.ts`) ne normalise QUE la clé du trait, jamais son `arg` (verbatim).
  // Ce test EXPOSE que `sizeFromTraits` n'en résout pas moins correctement : `parseSizeLabel` est un
  // parseur de texte tolérant (accents/casse), PAS le registre `SPEC_SOURCES.sizes` strict (par id
  // exact) que le parse oppose à l'`arg` (`refusDArgHorsRegistre`, `grammaire/reference.ts`) — un `arg` en libellé ne retombe donc PAS
  // silencieusement sur Moyenne (aucun bug de Taille en jeu), mais reste un LIBELLÉ pris pour un id à
  // migrer (dette de forme, corrigée au paquet).
  it('#146 : un arg en LIBELLÉ capitalisé (« Petite »/« Monstrueuse », la forme d’avant migration) résout quand même — pas de repli silencieux sur Moyenne', () => {
    expect(sizeFromTraits([{ id: 'taille', arg: 'Petite' }])).toBe('petite');
    expect(sizeFromTraits([{ id: 'taille', arg: 'Monstrueuse' }])).toBe('monstrueuse');
  });
  it('statblockToCombatant : Taille dérivée du trait', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Troll', char: { B: 30 }, traits: [{ id: 'taille', arg: 'Grande' }] }, 'x', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(c.size).toBe('grande');
  });
  it('statblockToCombatant : champ size explicite prioritaire sur le trait', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'X', char: {}, size: 'enorme', traits: [{ id: 'taille', arg: 'Grande' }] }, 'x', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(c.size).toBe('enorme');
  });
  it('statblockToCombatant : défaut Moyenne sans trait ni champ', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'X', char: {} }, 'x', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(c.size).toBe('moyenne');
  });
  it('Blessures : sans char.B → formule (woundsForSize), écart 0 ; avec char.B → B imprimé, écart figé', () => {
    const f = statblockToCombatant({ type: 'statblock', label: 'X', char: { force: 30, endurance: 30, 'force-mentale': 30 } }, 'x', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(f.wounds).toEqual({ current: 12, max: 12, ecart: 0 }); // 3 + 2·3 + 3 (Moyenne)
    const o = statblockToCombatant({ type: 'statblock', label: 'Y', char: { force: 30, endurance: 30, 'force-mentale': 30, B: 50 } }, 'y', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(o.wounds).toEqual({ current: 50, max: 50, ecart: 38 });
  });
});

describe('entitySize — Taille d’une entité posée (rendu éditeur/exploration)', () => {
  it('champ explicite du statbloc prioritaire', () => {
    expect(entitySize({ statblock: { type: 'statblock', label: 'X', char: {}, size: 'enorme' } }, cat)).toBe('enorme');
  });
  it('sinon dérivée des Traits du statbloc', () => {
    expect(entitySize({ statblock: { type: 'statblock', label: 'X', char: {}, traits: [{ id: 'taille', arg: 'Grande' }] } }, cat)).toBe('grande');
  });
  it('aucune info → Moyenne', () => {
    expect(entitySize({}, cat)).toBe('moyenne');
    expect(entitySize({ statblock: { type: 'statblock', label: 'X', char: {} } }, cat)).toBe('moyenne');
  });
});

describe('creatureToCombatant — le B imprimé est celui du profil sans facultatif ; un facultatif le déplace (LDB 77 l.91-95, LDB 05 l.1000)', () => {
  // Destrier (cheval de guerre lourd) : F 50, E 50, FM 10, Taille (Grande), B 32 = (5 + 2×5 + 1) × 2 (LDB 85 l.393-401).
  const destrier = (optionals: { id: string }[] = []) =>
    creatureToCombatant(entreeDe('creatures', 'destrier-cheval-de-guerre-lourd', cat)!, 'd', sourceDeLaGraine, { x: 0, y: 0 }, { optionals }, cat);
  it('sans facultatif : le B imprimé, écart 0', () => {
    expect(destrier().wounds).toEqual({ current: 32, max: 32, ecart: 0 });
  });
  it('Endurant facultatif : + BE 5 avant la Taille, (5 + 10 + 1 + 5) × 2 = 42 (LDB 85 l.130)', () => {
    expect(destrier([{ id: 'endurant' }]).wounds).toEqual({ current: 42, max: 42, ecart: 0 });
  });
  it('Coriace facultatif : E 60 et FM 20, (5 + 12 + 2) × 2 = 38 (LDB 85 l.79)', () => {
    expect(destrier([{ id: 'coriace' }]).wounds).toEqual({ current: 38, max: 38, ecart: 0 });
  });
  it('une Taille facultative remplace la Taille imprimée, sur un profil du livre comme sur un statbloc d’éditeur (LDB 85 l.340)', () => {
    const tailles = (c: ReturnType<typeof destrier>) => [c.size, c.traits!.filter((t) => t.id === 'taille').map((t) => t.arg)];
    const edite = (optionals: object[]) => statblockToCombatant({ type: 'statblock', label: 'X', char: {}, traits: [{ id: 'taille', arg: 'Grande' }] }, 'x', sourceDeLaGraine, { x: 0, y: 0 }, undefined, { optionals } as never, cat);
    const enorme = [{ id: 'taille', arg: 'Énorme' }];
    expect([destrier(), destrier(enorme), edite([]), edite(enorme)].map(tailles)).toEqual([['grande', ['grande']], ['enorme', ['Énorme']], ['grande', ['Grande']], ['enorme', ['Énorme']]]);
  });
});

describe('Nuée au spawn : cinq fois les Blessures d’une créature type, écart du livre compris (LDB 85 l.253)', () => {
  const ne = (id: string, optionals: { id: string }[] = []) =>
    creatureToCombatant(entreeDe('creatures', id, cat)!, id, sourceDeLaGraine, { x: 0, y: 0 }, { optionals }, cat);
  it('Nuée facultative : 5 × le B imprimé de la créature type', () => {
    expect(ne('rat-geant', [{ id: 'nuee' }]).wounds.max).toBe(5 * 5);
    expect(ne('araignee-geante', [{ id: 'nuee' }]).wounds.max).toBe(5 * 2);
    expect(ne('serpent', [{ id: 'nuee' }]).wounds.max).toBe(5 * 8);
    expect(ne('snotling', [{ id: 'nuee' }]).wounds.max).toBe(5 * 7);
  });
  it('Nuée facultative imprimée au livre : Volée de rasoirs, CC 48 et B 55 (ZI 10 l.22)', () => {
    const volee = ne('macareux-a-bec-tranchant', [{ id: 'nuee' }]);
    expect(volee.characteristics['capacite-de-combat']).toBe(48);
    expect(volee.wounds.max).toBe(55);
  });
  it('Nuée facultative : +10 CC (LDB 85 l.253)', () => {
    const rat = entreeDe('creatures', 'rat-geant', cat)!;
    expect(ne('rat-geant', [{ id: 'nuee' }]).characteristics['capacite-de-combat']).toBe((rat.char['capacite-de-combat'] as number) + 10);
  });
  it('Nuée imprimée : B et CC du profil imprimé, Nuée comprise (ZI 02 l.140-142)', () => {
    const squigs = ne('nuee-de-squigs-des-cavernes');
    expect(squigs.wounds.max).toBe(60);
    expect(squigs.characteristics['capacite-de-combat']).toBe(55);
    expect(ne('volee-de-noctecorbes').wounds.max).toBe(75);
  });
  it('statbloc : `char.B` d’une Nuée est celui d’une créature type, 5 × B', () => {
    const nuee = statblockToCombatant({ label: 'Nuée de rats', size: 'petite', char: { force: 30, endurance: 25, 'force-mentale': 15, B: 5 }, traits: [{ id: 'nuee' }] } as Parameters<typeof statblockToCombatant>[0], 'n', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat);
    expect(nuee.wounds.max).toBe(25);
  });
});
