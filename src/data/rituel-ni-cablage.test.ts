/**
 * CÂBLAGE de la nature RITUEL (`VDM 12 l.5` / `l.19-35`) jusqu'aux modificateurs de NI.
 *
 * Un Rituel est un Sort ; il ne s'en distingue que par un TAG (`SpellData.isRitual`), lu pour
 * composer le `CastingNumberSubject.kind` que les portées `kinds:['sort'|'rituel']` départagent.
 * Deux modificateurs curés en dépendent :
 *  - grimoire — `niDuGrimoire` de la règle `incantation`, `VDM 76 l.22-23` ;
 *  - complexe Cairnapan — `arcane-phenomena.json`, `VDM 93 l.27`.
 *
 * Le piège que ce test ferme : le tag vivait dans l'interface TS SANS exister au `strictObject` du
 * schéma, donc aucune donnée ne pouvait le porter et les deux portées `rituel` étaient MORTES. La
 * chaîne se prouve donc du SCHÉMA (la donnée valide) jusqu'au NI (la portée mord).
 */
import { describe, it, expect } from 'vitest';
import { schema as spellsSchema } from './schemas/defs/magie/spells';
import { spells } from './index';
import { castingNumberOf } from '../engine/magic';
import { effectiveCastingNumber, type CastingNumberMod } from '../engine/castingNumber';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { versDisque } from './schemas/grammaire/prose';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const { phenomena: arcanePhenomena } = catalogueDuProcessus()['arcane-phenomena.json'];

/** Entrée de sort RÉELLE (Caresse de Laniph), re-taguée Rituel — même forme que la donnée committée. */
const asRituel = () => {
  // le tag n'est pas un champ résolu de variante : on éprouve l'entrée de base
  const { variants: _variants, ...base } = versDisque(spells.find((s) => s.id === 'caresse-de-laniph'))!;
  return { ...base, id: 'rituel-temoin', isRitual: true };
};

describe('schéma — `isRitual` est un champ ADMIS de `spells.json`', () => {
  it('une entrée portant `isRitual: true` valide', () => {
    const parsed = parserSousCatalogue(spellsSchema, [asRituel()], catalogueDuProcessus());
    expect(parsed.error?.message ?? 'ok').toBe('ok');
    expect(parsed.success).toBe(true);
  });

  it('le champ reste BOOLÉEN et le `strictObject` refuse toujours un voisin inventé', () => {
    const mauvaisType = { ...asRituel(), isRitual: 'oui' };
    expect(parserSousCatalogue(spellsSchema, [mauvaisType], catalogueDuProcessus()).success).toBe(false);
    const inconnu = { ...asRituel(), estUnRituel: true };
    expect(parserSousCatalogue(spellsSchema, [inconnu], catalogueDuProcessus()).success).toBe(false);
  });
});

describe('NI — une portée `kinds:[\'rituel\']` MORD sur une entrée taguée', () => {
  const sort = () => ({ ...asRituel(), isRitual: false });

  it('grimoire (`VDM 76 l.22-23`) : ×2 pour un Sort, ×4 pour un Rituel', () => {
    const base = asRituel().cn as number;
    const auGrimoire = politiqueDIncantation('niDuGrimoire', catalogueDuProcessus());
    expect(castingNumberOf(sort(), {}, auGrimoire)).toBe(base * 2);
    expect(castingNumberOf(asRituel(), {}, auGrimoire)).toBe(base * 4);
  });

  it('complexe Cairnapan (`VDM 93 l.27`) : le NI des Rituels de Ghyran est divisé, celui des Sorts NON', () => {
    const site = arcanePhenomena.find((p) => p.id === 'complexe-cairnapan')!;
    const mods = site.niMods as CastingNumberMod[];
    expect(mods.some((m) => m.scope?.kinds?.includes('rituel'))).toBe(true);
    const rituelGhyran = { id: 'r', domain: 'vie', kind: 'rituel' as const };
    const sortGhyran = { id: 's', domain: 'vie', kind: 'sort' as const };
    expect(effectiveCastingNumber(9, rituelGhyran, mods)).toBe(4);
    expect(effectiveCastingNumber(9, sortGhyran, mods)).toBe(9);
  });
});
