/** LDB 18 l.346 ; LDB 41 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import type { Combatant } from './types';
import { itemFromTrappingById } from './items';
import {
  suffocationAuRound,
  suffocationTick,
  prepareBreathHold,
  breathHoldSeconds,
  hasWaterContainer,
  isWaterSprayTarget,
  waterSprayCandidates,
} from './suffocation';
import { inDeathCondition, hasCondition } from './conditions';
import { applyOps } from './ops';
import { desDuTest } from './dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { FaitApplique } from './faits';
import type { SourceDuFait } from './journal';
import { nomDe } from './nom';
import { t } from '../i18n';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const contenant = (id: string): NonNullable<LivreDeTest['trappings.json']>[number] => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source,
  capabilities: { waterContainer: true },
});
/** Les entrées que la suffocation lit : l'Inconscient et l'À Terre qu'elle pose, un Trait qui suffoque hors de l'eau et un qui ne le
 *  fait pas, deux contenants d'eau, la durée d'un Round. */
const sous = (regles: NonNullable<LivreDeTest['regles']> = {}): Catalogue => catalogueDeTest({
  'etats.json': [
    { id: 'inconscient', type: 'etats', label: 'Inconscient', nonCumulable: true, marqueCouleur: '#6a6a90', source },
    { id: 'a-terre', type: 'etats', label: 'À Terre', nonCumulable: true, marqueCouleur: '#b08a5a', source },
  ],
  'traits.json': [
    { id: 'trait-amphibie-de-test', type: 'traits', label: 'Amphibie', source, passive: [{ op: 'offTerrainMod', terrain: { id: 'eau' }, suffocates: true }] },
    { id: 'trait-sans-souffle-de-test', type: 'traits', label: 'Sans souffle', source, passive: [{ op: 'noBreath' }] },
    { id: 'trait-terrestre-de-test', type: 'traits', label: 'Terrestre', source },
  ],
  'trappings.json': [contenant('outre-de-test'), contenant('seau-de-test')],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'combat-round-secondes', label: 'Durée d’un Round (secondes)', ref: 'LDB 13 l.13',
    group: 'Combat', kind: 'param', default: 10, min: 1, max: 60,
  }],
  regles,
});
const cat = sous();

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', name: 'Noyé', kind: 'heros', size: 'moyenne', advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    conditions: [], skills: [], talents: [], traits: [], groups: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    movement: 4, wounds: blessuresDeBase(12, 2),
    activeEffects: [{ label: 'Ombres étrangleuses', bonus: 0, duration: { scale: 'rounds', left: 8 }, suffocates: true }],
    ...over,
  }) as unknown as Combatant;
}

describe('suffocationTick — Noyade et Suffocation (LDB 18 l.346)', () => {
  it('perd 1 PB par Round de suffocation', () => {
    const c = mk();
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(1);
  });
  it('à 0 PB : Inconscient immédiat + compte à rebours de BE Rounds', () => {
    const c = mk({ wounds: blessuresDeBase(12, 1) });
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(0);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
    expect(c.suffocationCountdown).toBe(3); // BE(30) = 3
  });
  it('après BE Rounds à 0 PB : condition de mort (canal mort-lente — Destin inclus)', () => {
    const c = mk({ wounds: blessuresDeBase(12, 1) });
    suffocationTick(c, cat); // → 0 PB, Inconscient, compteur 3
    suffocationTick(c, cat); // 2
    suffocationTick(c, cat); // 1
    expect(inDeathCondition(c, cat)).toBe(false);
    suffocationTick(c, cat); // 0 → mort
    expect(inDeathCondition(c, cat)).toBe(true);
  });
  it('BE 0 : la mort suit l’Inconscient sans Round de grâce (LDB 18 l.346, #1817)', () => {
    const c = mk(blessuresSurLeProfil({ wounds: blessuresDeBase(12, 1), characteristics: { ...mk().characteristics, endurance: 9 } }));
    suffocationTick(c, cat);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
    expect(c.suffocationCountdown).toBe(0);
    expect(inDeathCondition(c, cat)).toBe(true);
  });
  it('Bénédiction de Souffle : « ignore les règles de suffocation » — aucun effet', () => {
    const c = mk();
    c.activeEffects!.push({ label: 'Bénédiction de Souffle', bonus: 0, duration: { scale: 'rounds', left: 6 }, noBreath: true });
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(2);
  });
  it('le passif d’un Trait porte `noBreath` : aucun effet, et le décompte ouvert se referme (LDB 85 l.241 ; CRB 115 l.358)', () => {
    const c = mk({ traits: [{ id: 'trait-sans-souffle-de-test' }] });
    expect(suffocationAuRound(c, cat)).toBe(false);
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(2);
    c.suffocationCountdown = 1;
    suffocationTick(c, cat);
    expect([c.wounds.current, c.suffocationCountdown]).toEqual([2, undefined]);
  });
  it('la suffocation cesse (effet expiré) : le compte à rebours est annulé', () => {
    const c = mk({ wounds: blessuresDeBase(12, 1) });
    suffocationTick(c, cat);
    expect(c.suffocationCountdown).toBe(3);
    c.activeEffects = []; // le sort expire — l'air revient
    suffocationTick(c, cat);
    expect(c.suffocationCountdown).toBeUndefined();
    expect(inDeathCondition(c, cat)).toBe(false);
  });
});

describe('la suffocation se dit par ses faits de privation d’air, et sa perte par le fait de Blessures sous sa source (LDB 18 l.344-346 ; #6952)', () => {
  it('Round de 10 s, 20 s de souffle, 3 PB : le souffle qui reste, l’air qui manque, puis la perte', () => {
    const c = mk({ wounds: blessuresDeBase(12, 3), breathHoldSeconds: 20 });
    const H = { cible: c.id, camp: 'groupe' } as const;
    const E = (fait: FaitApplique, source?: SourceDuFait) => ({ sorte: 'fait', fait, nom: nomDe(c), ...(source ? { source } : {}) });
    expect([suffocationTick(c, cat), suffocationTick(c, cat), suffocationTick(c, cat)]).toEqual([
      [E({ genre: 'privation', ...H, besoin: 'air', valeur: 0, souffle: 10 })],
      [E({ genre: 'privation', ...H, besoin: 'air', valeur: 1 })],
      [E({ genre: 'blessures', ...H, valeur: -1, mitigation: 'sans' }, { libelle: t('suff.libelle') })],
    ]);
  });
});

describe('Rétention de souffle (LDB 18 l.346) : BE×10 s avant suffocation si préparé', () => {
  it('BE×10 secondes de souffle (BE 3 → 30 s)', () => {
    expect(breathHoldSeconds(mk(), cat)).toBe(30);
  });
  it('privé d’air BRUTALEMENT (non préparé) : suffocation immédiate (perte de PB dès le 1ᵉʳ Round)', () => {
    const c = mk(); // pas de prepareBreathHold → suffoque tout de suite
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(1);
  });
  it('préparé : aucune Blessure perdue tant que le souffle dure (30 s = 3 Rounds de 10 s)', () => {
    const c = mk();
    prepareBreathHold(c, cat); // 30 s
    suffocationTick(c, cat); // 20 s
    suffocationTick(c, cat); // 10 s
    suffocationTick(c, cat); // 0 s
    expect(c.wounds.current).toBe(2); // aucune Blessure perdue pendant l'apnée
    expect(c.breathHoldSeconds).toBe(0);
    suffocationTick(c, cat); // plus d'air → suffocation
    expect(c.wounds.current).toBe(1);
  });
  it('l’air revient avant épuisement du souffle : le crédit d’apnée est purgé', () => {
    const c = mk();
    prepareBreathHold(c, cat);
    suffocationTick(c, cat);
    c.activeEffects = []; // remonte à la surface
    suffocationTick(c, cat);
    expect(c.breathHoldSeconds).toBeUndefined();
  });
  it('règle `combat-round-secondes` réglée (LDB 13 l.13 — MJ décide) : décompte selon le réglage', () => {
    const rounds5 = sous({ 'combat-round-secondes': 5 });
    const c = mk();
    prepareBreathHold(c, rounds5); // 30 s
    suffocationTick(c, rounds5); // 25 s (5 s/Round au lieu de 10)
    expect(c.breathHoldSeconds).toBe(25);
  });
});

describe('Créature marine hors de l’eau — pont offTerrain→suffocation (MDG 16 l.19, #477)', () => {
  const marine = (over: Partial<Combatant> = {}): Combatant => mk(blessuresSurLeProfil({
    kind: 'ennemi',
    traits: [{ id: 'trait-amphibie-de-test' }],
    activeEffects: [],
    offTerrain: true,
    wounds: blessuresDeBase(12, 2),
    ...over,
  }) as unknown as Partial<Combatant>);

  it('hors de l’eau, sans contre-mesure : entre dans le cycle de suffocation (−1 PB)', () => {
    const c = marine();
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(1);
  });

  it('replacée dans l’eau (offTerrain retombe) : aucune suffocation', () => {
    const c = marine({ offTerrain: false });
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(2);
  });

  it('contre-mesure « aspergée d’eau » active (wateredThisRound) : le Round est immunisé puis se consomme', () => {
    const c = marine({ wateredThisRound: true } as unknown as Partial<Combatant>);
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(2); // aspergée ce Round : pas de suffocation
    expect(c.wateredThisRound).toBeUndefined(); // consommée — « régulièrement » = à reposer
    suffocationTick(c, cat); // pas reposée au Round suivant → suffoque
    expect(c.wounds.current).toBe(1);
  });

  it('créature NON marine hors de l’eau (`c.offTerrain`) : aucune suffocation', () => {
    const c = marine({ traits: [{ id: 'trait-terrestre-de-test' }] } as unknown as Partial<Combatant>);
    suffocationTick(c, cat);
    expect(c.wounds.current).toBe(2);
  });

  describe('« Asperger d’eau » (#497) — hasWaterContainer / isWaterSprayTarget / waterSprayCandidates', () => {
    it('hasWaterContainer : vrai avec une Outre à eau/un Seau dans le sac, faux sans', () => {
      const item = (trappingId: string) => itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, cat)!;
      expect(hasWaterContainer(mk({ items: [item('outre-de-test')] }))).toBe(true);
      expect(hasWaterContainer(mk({ items: [] }))).toBe(false);
      expect(hasWaterContainer(mk({ items: [item('seau-de-test')] }))).toBe(true);
    });

    it('isWaterSprayTarget : MÊME prédicat que la suffocation (offTerrainSuffocates)', () => {
      expect(isWaterSprayTarget(marine(), cat)).toBe(true);
      expect(isWaterSprayTarget(marine({ offTerrain: false }), cat)).toBe(false);
      expect(isWaterSprayTarget(marine({ traits: [{ id: 'trait-terrestre-de-test' }] } as unknown as Partial<Combatant>), cat)).toBe(false);
    });

    it('waterSprayCandidates : créature marine hors de l’eau, jamais soi-même', () => {
      const aspergeur = mk({ id: 'a' } as unknown as Partial<Combatant>);
      const horsDeLEau = marine({ id: 'm1' } as unknown as Partial<Combatant>);
      const dansLeau = marine({ id: 'm3', offTerrain: false } as unknown as Partial<Combatant>);
      const candidats = waterSprayCandidates(aspergeur, [aspergeur, horsDeLEau, dansLeau], cat);
      expect(candidats.map((c) => c.id)).toEqual(['m1']);
    });
  });
});

describe('op suffocate', () => {
  it('pose l’effet porteur à la durée du sort', () => {
    const c = mk({ activeEffects: [] });
    applyOps(c, [{ op: 'suffocate' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Ombres étrangleuses', defaultDurationRounds: 4, catalogue: cat });
    expect(c.activeEffects?.find((e) => e.suffocates)?.duration).toEqual({ scale: "rounds", left: 4 });
  });
});
