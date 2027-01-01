/**
 * #1957 — l'Indice et la Portée d'un Trait (`LDB 85 l.94, l.209) vivent en `value` / `range`, jamais en
 * `arg`, dès que la def du Trait les DÉCLARE (marqueurs `indice` / `range`, `defs/creatures/traits.ts`).
 * Garde : `refusDArgDeTrait` (`schemas/grammaire/reference.ts`), portée par `traitInstanceSchema` (Trait
 * posé au statbloc comme `grantTrait.trait`).
 */
import { tirerLaFourchette } from '../engine/statEntry.testkit';
import { describe, it, expect } from 'vitest';
import { creatures } from './index';
import { wardSaves } from '../engine/traits/dispatch';
import { traitsDuPorteur } from '../engine/statEntry';
import { porteurDuProfil } from '../noyau/monde/spawn';
import { traitInstanceSchema, refusDArgDeTrait } from './schemas/grammaire/reference';
import { marqueurDeLaForme } from './schemas/catalogue/marqueurs';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { gameOpSchema } from './schemas/grammaire/mecanique/declarationsRecursives';
import { parserSousCatalogue } from './schemas/catalogue/references';

describe('Démoniaque (Indice) — la sauvegarde de chaque démon de la donnée', () => {
  it('wardSaves rend l’Indice de chaque démon de creatures.json', () => {
    const demons = creatures.filter((c) => c.traits.some((t) => t.id === 'demoniaque'));
    const sansSauvegarde = demons.filter((c) => wardSaves({ traits: traitsDuPorteur(c.traits, porteurDuProfil(c.id, c.char), tirerLaFourchette) }).length === 0).map((c) => c.id);
    expect(sansSauvegarde).toEqual([]);
    expect(demons).not.toHaveLength(0);
    for (const c of demons) {
      const indice = c.traits.find((t) => t.id === 'demoniaque')!.value;
      expect(wardSaves({ traits: traitsDuPorteur(c.traits, porteurDuProfil(c.id, c.char), tirerLaFourchette) }), c.id).toContain(indice);
    }
  });
});

describe('instance de Trait — un Indice ou une Portée déclarés ne vivent pas en `arg`', () => {
  it('refuse `{ id: "demoniaque", arg: "8+" }` en nommant le Trait, la valeur et le champ', () => {
    const r = parserSousCatalogue(traitInstanceSchema, { id: 'demoniaque', arg: '8+' }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['arg', 'Trait « demoniaque » : « 8+ » est un Indice — il s\'écrit en « value » (nombre), jamais en « arg ».'],
    ]);
  });

  it('refuse `{ id: "langue-prehensile", arg: "6 mètres" }` en nommant le champ `range`', () => {
    const r = parserSousCatalogue(traitInstanceSchema, { id: 'langue-prehensile', value: 6, arg: '6 mètres' }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['arg', 'Trait « langue-prehensile » : « 6 mètres » est une Portée — il s\'écrit en « range » (nombre), jamais en « arg ».'],
    ]);
  });

  it('accepte la forme corrigée `value` / `range`', () => {
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'demoniaque', value: 8 }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'langue-prehensile', value: 6, range: 6 }, catalogueDuProcessus()).success).toBe(true);
  });

  it('un Trait qui ne déclare ni Indice ni Portée garde son `arg`', () => {
    expect(refusDArgDeTrait('perturbant', '8+', (id, arg) => marqueurDeLaForme('trait', id, arg, catalogueDuProcessus()))).toBeNull();
  });

  it('le Trait octroyé par `grantTrait` passe par les mêmes refus', () => {
    const r = parserSousCatalogue(gameOpSchema, { op: 'grantTrait', trait: { id: 'demoniaque', arg: '8+' } }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['trait.arg', 'GameOp « grantTrait » : Trait « demoniaque » : « 8+ » est un Indice — il s\'écrit en « value » (nombre), jamais en « arg ».'],
    ]);
  });
});
