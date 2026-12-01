/**
 * #5473 — les lectures pures de la tenue et des factions (`src/engine/factions.ts`) et les Conditions de campagne
 * `tenant`, `presente` et `attitude` qui les lisent (`evalCondition`). Factions de fixture (`factionsDeTest.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { attitudeEnvers, factionsPresentes, memeTenant, tenantDe, tenantDesigne, type CarteTenue, type MondeEnLecture } from './factions';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { evalCondition, flowHasImpureOp, flowHasImpureOpOutsideTest, type ConditionCtx } from './flowCore';
import type { Condition } from '../data/schemas/grammaire/mecanique';
import type { GameOp } from './ops';
import { etablissementDeTest, lieuDeTest } from './lieuDeTest.testkit';
import { catalogueDesFactions, factionDeTest, GUILDE, LIGUE } from './factionsDeTest.testkit';

const BOURG = lieuDeTest('bourg');
const AUBERGE = etablissementDeTest('auberge');
const CONFRERIE = factionDeTest('confrerie');

const CARTE: CarteTenue = {
  places: [{
    id: BOURG,
    tenant: { faction: { id: GUILDE } },
    presences: [GUILDE],
    services: [{ id: AUBERGE, presences: [LIGUE] }],
  }],
};

const MONDE: MondeEnLecture = { worldMap: CARTE, tenants: { [cleDuNoeud({ lieu: BOURG, etablissement: AUBERGE })]: { heros: { id: 'hero-1' } } }, attitudes: {}, cat: catalogueDesFactions(), compagnieDuGroupe: 'compagnie-1' };

describe('`factionsPresentes` — les présences déclarées du nœud désigné, lui seul', () => {
  it('le lieu rend ses présences, l’établissement les siennes', () => {
    expect(factionsPresentes(MONDE, { lieu: BOURG })).toEqual([GUILDE]);
    expect(factionsPresentes(MONDE, { lieu: BOURG, etablissement: AUBERGE })).toEqual([LIGUE]);
  });

  it('un nœud absent de la carte, ou sans carte, n’a aucune présence', () => {
    expect(factionsPresentes(MONDE, { lieu: lieuDeTest('ailleurs') })).toEqual([]);
    expect(factionsPresentes({ worldMap: null }, { lieu: BOURG })).toEqual([]);
  });
});

describe('`tenantDe` — le tenant posé par l’état, sinon le tenant d’auteur du nœud, sinon personne', () => {
  it('sans tenant posé, le tenant d’auteur du lieu', () => {
    expect(tenantDe(MONDE, { lieu: BOURG })).toEqual({ faction: { id: GUILDE } });
  });

  it('le tenant posé prime sur le tenant d’auteur, et vaut pour son seul nœud', () => {
    const monde = { ...MONDE, tenants: { [cleDuNoeud({ lieu: BOURG })]: { compagnie: { id: 'compagnie-1' } } } };
    expect(tenantDe(monde, { lieu: BOURG })).toEqual({ compagnie: { id: 'compagnie-1' } });
    expect(tenantDe(MONDE, { lieu: BOURG, etablissement: AUBERGE })).toEqual({ heros: { id: 'hero-1' } });
  });

  it('personne posé (`null`) prime sur le tenant d’auteur ; un nœud sans tenant n’a personne', () => {
    expect(tenantDe({ ...MONDE, tenants: { [cleDuNoeud({ lieu: BOURG })]: null } }, { lieu: BOURG })).toBeNull();
    expect(tenantDe({ ...MONDE, tenants: {} }, { lieu: BOURG, etablissement: AUBERGE })).toBeNull();
  });
});

describe('`attitudeEnvers` — l’attitude posée, sinon la relation du catalogue, sinon neutre', () => {
  it('une relation déclarée au catalogue rend son attitude', () => {
    expect(attitudeEnvers(MONDE, GUILDE, LIGUE)).toBe('hostile');
  });

  it('une relation déclarée dans un seul sens ne vaut pas pour l’autre : neutre', () => {
    expect(attitudeEnvers(MONDE, LIGUE, GUILDE)).toBe('neutre');
  });

  it('une faction absente des relations, ou inconnue, est neutre', () => {
    expect(attitudeEnvers(MONDE, GUILDE, CONFRERIE)).toBe('neutre');
    expect(attitudeEnvers(MONDE, CONFRERIE, GUILDE)).toBe('neutre');
  });

  it('l’attitude posée en partie prime sur le catalogue, dans son seul sens', () => {
    const monde = { ...MONDE, attitudes: { [GUILDE]: { [LIGUE]: 'allie' as const } } };
    expect(attitudeEnvers(monde, GUILDE, LIGUE)).toBe('allie');
    expect(attitudeEnvers(monde, LIGUE, GUILDE)).toBe('neutre');
  });
});

describe('`memeTenant` et `tenantDesigne`', () => {
  it('deux tenants de même sorte et même id sont le même ; une autre sorte ne l’est pas', () => {
    expect(memeTenant({ faction: { id: GUILDE } }, { faction: { id: GUILDE } })).toBe(true);
    expect(memeTenant({ faction: { id: GUILDE } }, { faction: { id: LIGUE } })).toBe(false);
    expect(memeTenant({ pnj: { id: 'x' } }, { heros: { id: 'x' } })).toBe(false);
    expect(memeTenant(null, { faction: { id: GUILDE } })).toBe(false);
  });

  it('le héros d’un état de campagne posé, la compagnie du groupe ; rien sans état ni compagnie', () => {
    expect(tenantDesigne({ heros: { etat: 'elu' } }, { etats: { elu: 'hero-1' }, compagnieDuGroupe: null })).toEqual({ heros: { id: 'hero-1' } });
    expect(tenantDesigne({ heros: { etat: 'elu' } }, { etats: {}, compagnieDuGroupe: null })).toBeUndefined();
    expect(tenantDesigne({ compagnie: 'groupe' }, { compagnieDuGroupe: 'compagnie-1' })).toEqual({ compagnie: { id: 'compagnie-1' } });
    expect(tenantDesigne({ compagnie: 'groupe' }, { compagnieDuGroupe: null })).toBeUndefined();
  });
});

describe('Conditions de campagne — `evalCondition` sur la vue du monde (`ConditionCtx.monde`)', () => {
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, etats: { elu: 'hero-1' }, monde: MONDE };
  const vraie = (c: Condition) => evalCondition(c, ctx);

  it('`tenant` : le tenant du nœud désigné (`tenantDe`), d’un lieu comme d’un établissement', () => {
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: GUILDE } } })).toBe(true);
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG } }, tenant: { faction: { id: LIGUE } } })).toBe(false);
    expect(vraie({ kind: 'tenant', lieu: { lieu: { id: BOURG }, etablissement: { id: AUBERGE } }, tenant: { heros: { etat: 'elu' } } })).toBe(true);
  });

  it('`presente` : vraie pour une faction présente, fausse sinon', () => {
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE } })).toBe(true);
    expect(vraie({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: LIGUE } })).toBe(false);
  });

  it('`attitude` : la relation déclarée, neutre dans l’autre sens et envers une faction absente', () => {
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'hostile' } })).toBe(true);
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'allie' } })).toBe(false);
    expect(vraie({ kind: 'attitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'neutre' } })).toBe(true);
    expect(vraie({ kind: 'attitude', faction: { id: GUILDE }, relation: { faction: { id: CONFRERIE }, attitude: 'neutre' } })).toBe(true);
  });

  it('sans vue du monde, les trois sont fausses', () => {
    const sans: ConditionCtx = { flags: {}, gameTime: 0 };
    expect(evalCondition({ kind: 'presente', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE } }, sans)).toBe(false);
    expect(evalCondition({ kind: 'attitude', faction: { id: LIGUE }, relation: { faction: { id: GUILDE }, attitude: 'neutre' } }, sans)).toBe(false);
  });
});

describe('les ops de la tenue sont IMPURES : jamais avalées par le chemin pur (`runPureFlowLines`)', () => {
  const OPS: GameOp[] = [
    { op: 'changerDeTenant', lieu: { lieu: { id: BOURG } }, tenant: null },
    { op: 'presenceDeFaction', lieu: { lieu: { id: BOURG } }, faction: { id: GUILDE }, presente: true },
    { op: 'poserAttitude', faction: { id: GUILDE }, relation: { faction: { id: LIGUE }, attitude: 'allie' } },
  ];

  it.each(OPS)('$op : un Flow qui la porte est impur, et errant hors d’une branche de Test', (o) => {
    const flow = { kind: 'effet' as const, effet: { type: 'ops' as const, ops: [o] } };
    expect(flowHasImpureOp(flow)).toBe(true);
    expect(flowHasImpureOpOutsideTest(flow)).toBe(true);
  });
});
