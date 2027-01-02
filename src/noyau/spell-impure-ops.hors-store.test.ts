/**
 * Preuve de complétude des EFFETS « lourds » remontés de la spec engine vers le Flow ÉDITABLE
 * (`SpellData.effects`) sous forme d'ops génériques : `summon` / `zone` / `polymorph` / `lifeSteal`.
 * Deux niveaux :
 *  1. DONNÉE : chaque sort concerné porte bien l'op attendue dans son Flow (→ visible/éditable au
 *     Compendium ; aucun champ `SpellSpec.summon/polymorph/lifeSteal/persistentZone`).
 *  2. RÉSOLUTION au lancement : polymorph (métamorphose du lanceur) et lifeSteal (drain missile) sont
 *     appliqués depuis le Flow. L'invocation (`summon`) est couverte de bout en bout par
 *     `summon-flow.test.ts` ; on vérifie ici qu'elle vit dans le Flow.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { effectiveSpellOf } from './combat/surincantation';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import { spellEffectOps } from '../engine/flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import type { CastResult } from '../engine/magic';
import type { MissileResult } from '../engine/testDeMagie';
import type { Combatant } from '../engine/types';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const ok = (sl: number): CastResult => ({ cast: true, roll: 21, target: 70, sl: drFixe(sl), isCritical: false, isFumble: false });

const opOf = <O extends GameOp['op']>(id: string, op: O) =>
  spellEffectOps(findSpellById(id)!.effects).find((o): o is Extract<GameOp, { op: O }> => o.op === op);

describe('effets « lourds » présents dans le Flow éditable (données app-owned)', () => {
  it('les 7 invocations portent une op `summon` dont `creature.id` résout une fiche du bestiaire', () => {
    const summons: [string, string][] = [
      ['reanimation', 'zombie'], ['relever-les-morts', 'squelette'], ['manifestation-de-demon-mineur', 'sanguinaire-de-khorne'],
      ['destrier-d-ombre', 'cheval-de-monte'], ['menace-rampante', 'rat-geant'],
      ['hurlement-du-loup', 'loup'], ['roi-de-la-nature', 'loup'],
    ];
    for (const [id, creature] of summons) {
      const creatureId = opOf(id, 'summon')?.creature.id;
      expect(creatureId, id).toBe(creature);
      expect(entreeDe('creatures', creatureId, catalogueDuProcessus()), `${id}: la référence résout une vraie créature`).toBeTruthy();
    }
  });

  it('les 5 sorts de zone portent une op `zone`, les 2 vols de vie une op `lifeSteal`, Forme bestiale une op `polymorph`', () => {
    for (const id of ['vol-du-destin', 'grands-feux-d-u-zhul', 'mur-de-feu', 'foret-d-epines', 'sang-de-la-terre']) {
      expect(opOf(id, 'zone'), id).toBeTruthy();
    }
    for (const id of ['caresse-de-laniph', 'vol-de-vie']) {
      expect(opOf(id, 'lifeSteal'), id).toBeTruthy();
    }
    // LDB 48 l.23
    expect(opOf('forme-bestiale', 'polymorph')?.creatures.length).toBeGreaterThan(1);
  });
});

describe('résolution au lancement depuis le Flow', () => {
  it('Forme bestiale : la métamorphose (op polymorph) remplace les Caractéristiques du lanceur', () => {
    const w = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [w] as Combatant[] });
    const ours = entreeDe('creatures', 'ours', catalogueDuProcessus())!;
    expect(typeof ours.char.force).toBe('number');
    applyCast(banc.getState, banc.setState, PASSE, w, [w], effectiveSpellOf({ spellId: 'forme-bestiale', effetAuChoix: 'forme/ours' }, w)!, ok(2), false);
    const after = banc.getState().party.find((h) => h.id === w.id)!;
    // F/E/Ag/Dex atteignent la valeur de la créature (charMod différentiel auto-restitué à l'expiration).
    expect(effectiveChar(after, 'force')).toBe(ours.char.force);
    expect((after.activeEffects ?? []).some((e) => e.characteristic != null)).toBe(true);
  });

  it('Vol de vie : l’op lifeSteal (on:caster) draine une fraction des Blessures infligées', () => {
    const [w, cible] = groupeDeScenario(idsDeTest, ['sorcier', 'soldat']);
    poserLesBlessures(w, { ...w.wounds, current: w.wounds.max - 5 });
    poserLesBlessures(cible, { ...cible.wounds, current: cible.wounds.max }); // ≥ 3 PB encaissables
    banc.setState({ party: [w, cible] as Combatant[] });
    const before = w.wounds.current;
    const res: CastResult & Partial<MissileResult> = { ...ok(2), hit: true, location: 'corps', damage: 6, woundsLost: 3, defenderDefeated: false, issue: TOUCHE_DE_TEST };
    applyCast(banc.getState, banc.setState, PASSE, w, [cible], findSpellById('vol-de-vie')!, res, true);
    // Vol de vie = 1/2 arrondi au supérieur → ceil(3/2) = 2 PB drainés.
    expect(banc.getState().party.find((h) => h.id === w.id)!.wounds.current).toBe(before + 2);
  });
});
