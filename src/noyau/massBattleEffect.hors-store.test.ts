import { describe, it, expect, beforeEach } from 'vitest';
import { resolution } from '../engine/resolution.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyEffects, EFFECT_HANDLERS } from './effets/effets';
import { massBattleSpecSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { type Effect } from '../data/schemas/defs-scenes/effets';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { armyMight, armyStartMight } from './chocDeBataille';
import { nomDArmee } from './massBattleFlow';
import type { MassBattleSpec } from '../engine/massBattle';

const scenes = ['pluie-de-fleches', 'ligne-de-mire', 'motivation', 'charge', 'intrus'] as const;
const source = { book: 'archives-de-l-empire-2', page: 82 };
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'stakes.json': [{ id: 'bataille-ouverture', type: 'stakes' as const, label: 'Scènes du Round', cascade: 'combat' as const, template: 'Le dé désigne une Scène du banc.', form: 'descripteur' as const, source }],
  'activities.json': [
    ...([
      ['pluie-de-fleches', 'combat'],
      ['ligne-de-mire', 'test'],
      ['motivation', 'test'],
      ['charge', 'combat'],
      ['intrus', 'threat'],
      ['reserve', 'combat'],
      ['meneuse', 'test', ['reserve']],
    ] as const).map(([id, sceneKind, chains]) => ({
      id, sceneKind, type: 'activities' as const, label: id, icon: 'action/attaquer' as const, source,
      contexts: ['bataille-round' as const],
      ...(chains ? { stake: id, stakeForm: 'descripteur' as const, resolution: resolution({ characteristic: 'intelligence', difficulty: 'intermediaire' }, [], [{ type: 'enchainerLesScenes', scenes: chains.map((c) => idDeFixtureSousCatalogue('sceneDeBataille', c, undefined, catalogueDeTest({}))) }]) } : {}),
    })),
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

/** Effet `startMassBattle` authoré typique (armées + situations par Round + rencontres de combat). */
function battleEffect(spec: Partial<MassBattleSpec> = {}): Extract<Effect, { type: 'startMassBattle' }> {
  return {
    type: 'startMassBattle',
    battle: {
      nomDesAllies: 'Ost du Reikland', nomDesEnnemis: 'Horde de Khorne',
      puissanceAlliee: 60, puissanceEnnemie: 40, plannedRounds: 2, terrain: 'Plaine boueuse',
      scenes: [...scenes],
      situations: [['pluie-de-fleches', 'ligne-de-mire'], ['charge', 'intrus']],
      sceneEncounters: { 'pluie-de-fleches': { id: 'enc-pluie' }, charge: { id: 'enc-charge' }, intrus: { id: 'enc-intrus' } },
      situationSize: 2, modificateurAllie: 10,
      ...spec,
    },
  };
}

function apply(effects: Effect[]) {
  seedBattleRng(1234);
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })], battle: null, massBattle: null });
  applyEffects(banc.getState, banc.setState, effects);
}

describe('Effet startMassBattle — enregistrement dans le registre', () => {
  it('est exposé dans le registre d\'effets (picker + fabrique) du groupe Combat', () => {
    const h = EFFECT_HANDLERS.startMassBattle;
    expect(h).toBeTruthy();
    expect(h.group).toBe('Combat & social');
    const def = h.make(banc.getState().catalogue);
    expect(def.type).toBe('startMassBattle');
    expect(def.battle.puissanceAlliee).toBeTypeOf('number');
    expect(def.battle.puissanceEnnemie).toBeTypeOf('number');
  });
});

describe('Effet startMassBattle — sérialisation (round-trip éditeur)', () => {
  it('un effet authoré round-trippe à l\'identique via JSON', () => {
    const eff = battleEffect();
    const parsed = JSON.parse(JSON.stringify(eff));
    expect(parsed).toEqual(eff);
  });

  it('la fabrique par défaut round-trippe aussi', () => {
    const def = EFFECT_HANDLERS.startMassBattle.make(banc.getState().catalogue);
    expect(JSON.parse(JSON.stringify(def))).toEqual(def);
  });

  it('la fabrique ne recopie aucun nom d’armée : la bataille lancée porte ceux de `nomDArmee`', () => {
    const def = EFFECT_HANDLERS.startMassBattle.make(banc.getState().catalogue) as Extract<Effect, { type: 'startMassBattle' }>;
    apply([def]);
    const mb = banc.getState().massBattle!;
    expect([mb.allie.label, mb.ennemi.label]).toEqual([nomDArmee(def.battle, 'allie'), nomDArmee(def.battle, 'ennemi')]);
    expect([def.battle.nomDesAllies, def.battle.nomDesEnnemis]).toEqual([undefined, undefined]);
  });
});

describe('Effet startMassBattle — appliqué par applyEffects', () => {
  beforeEach(() => apply([battleEffect()]));

  it('lance la bataille avec les armées, Puissances et Rounds authorés', () => {
    const s = banc.getState();
    expect(s.screen).toBe('massBattle');
    const mb = s.massBattle!;
    expect(mb.allie.label).toBe('Ost du Reikland');
    expect(mb.ennemi.label).toBe('Horde de Khorne');
    // L'armée = un Combattant inanimé à Blessures : PB courantes = Puissance, PB max = Puissance de départ.
    expect(armyMight(mb.allie)).toBe(60);
    expect(armyStartMight(mb.allie)).toBe(60);
    expect(armyMight(mb.ennemi)).toBe(40);
    expect(mb.plannedRounds).toBe(2);
    expect(mb.modificateurAllie).toBe(10);          // Modif. permanent (Planification) authoré
    expect(mb.situationSize).toBe(2);
  });

  it('transmet le catalogue, les situations par Round et les rencontres des Scènes de combat', () => {
    const mb = banc.getState().massBattle!;
    expect(mb.pool).toEqual(['pluie-de-fleches', 'ligne-de-mire', 'motivation', 'charge', 'intrus']);
    expect(mb.situations).toEqual([['pluie-de-fleches', 'ligne-de-mire'], ['charge', 'intrus']]);
    expect(mb.sceneEncounters).toEqual({ 'pluie-de-fleches': { id: 'enc-pluie' }, charge: { id: 'enc-charge' }, intrus: { id: 'enc-intrus' } });
  });

  it('l\'édition d\'une situation compose EXACTEMENT la liste de Scènes présentées au Round', () => {
    banc.getState().engagerLaBataille();
    const mb = banc.getState().massBattle!;
    expect(mb.situation).toEqual(['pluie-de-fleches', 'ligne-de-mire']);
  });
});

describe('Effet startMassBattle — sans liste de scènes ni situations', () => {
  it('offre les Scènes du catalogue, celles de combat à leur rencontre désignée, et tire une situation de « situationSize »', () => {
    apply([battleEffect({ scenes: undefined, situations: undefined, situationSize: 3 })]);
    const mb = banc.getState().massBattle!;
    expect(mb.pool).toEqual([...scenes]);
    expect(mb.situations).toBeUndefined();
    banc.getState().engagerLaBataille();
    expect(banc.getState().massBattle!.situation, 'le dé des Scènes n’est pas joué').toEqual([]);
    avanceEtapeCascade(banc.getState, () => scenes.indexOf('charge') + 1);
    expect(banc.getState().massBattle!.situation).toEqual(['charge', 'intrus', 'pluie-de-fleches']);
  });
});

describe('Effet startMassBattle — une Scène de combat sans rencontre désignée est refusée au chargement (#6861)', () => {
  const fautes = (spec: Partial<MassBattleSpec>): string[] => {
    const r = parserSousCatalogue(massBattleSpecSchema, battleEffect(spec).battle, catalogue);
    return r.success ? [] : r.error.issues.map(({ path, message }) => `${path.join('.')} ${message}`);
  };
  const refusee = (chemin: string, id: string) => expect.stringMatching(new RegExp(`^${chemin} La Scène de combat « ${id} »`));

  it('offerte au groupe ou au Round, et désignée : admise', () => {
    expect(fautes({})).toEqual([]);
    expect(fautes({ scenes: undefined, situations: undefined, sceneEncounters: undefined })).toEqual([]);
  });

  it('offerte sans rencontre, ou imposée par l’issue d’une Scène offerte', () => {
    expect(fautes({ scenes: ['motivation', 'reserve'] })).toEqual([refusee('scenes', 'reserve')]);
    expect(fautes({ situations: [['motivation'], ['reserve']] })).toEqual([refusee('situations.1', 'reserve')]);
    expect(fautes({ scenes: ['meneuse'] })).toEqual([refusee('scenes', 'reserve')]);
  });
});
