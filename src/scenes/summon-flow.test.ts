import { projeterLesEtats } from '../engine/conditions';
import { describe, it, expect } from 'vitest';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { applySummon, purgeExpiredSummons } from '../noyau/summonFlow';
import type { BattleState } from '../noyau/etat';
import type { Get, Set as SetFn } from '../noyau/flowTypes';
import { emptyScene, type Scene } from '../noyau/monde/scene';
import { TOUTES_LES_OPS } from '../data/schemas/grammaire/toutesLesOps.testkit';
import { atteignables, cheminsVersLeCatalogue } from './partage.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { spellOps } from '../engine/flowCore';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { bibliothequeDe, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_EMPREINTES } from '../noyau/monde/sceneRulesCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE, terrainDeTest } from '../noyau/monde/sceneCatalogue.testkit';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';

const sol = 'sol-de-l-invocation';
const passage = 'passage-de-l-invocation';
const idSort = 'sort-de-l-invocation';
const source = { book: 'livre-de-base', page: 257 };
const vide = catalogueDeTest({});
const idTrait = idDeFixtureSousCatalogue('trait', 'presage-de-l-invocation', undefined, vide);
const creatureDeFixture = (id: string) => idDeFixtureSousCatalogue('creature', id, undefined, vide);
const zombie = creatureDeFixture('zombie-du-banc');
const demon = creatureDeFixture('demon-du-banc');
const loup = creatureDeFixture('loup-du-banc');
const squelette = creatureDeFixture('squelette-du-banc');
const cataloguePrive = (
  { empreinte = 1, ouvert = true, psychologie = 'peur' }: { empreinte?: number; ouvert?: boolean; psychologie?: 'peur' | 'terreur' } = {},
) => catalogueDeTest({
  ...LIVRE_DES_EMPREINTES,
  ...LIVRE_DU_PERSONNAGE,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'creatures.json': [zombie, demon, loup, squelette].map((id) => ({
    ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id, label: id,
  })),
  'terrains.json': [
    ...LIVRE_DES_EMPREINTES['terrains.json'],
    terrainDeTest(sol),
    terrainDeTest(passage, { walkable: ouvert }),
  ],
  'sizes.json': {
    ...LIVRE_DES_EMPREINTES['sizes.json'],
    footprintSide: { ...LIVRE_DES_EMPREINTES['sizes.json'].footprintSide, grande: empreinte },
  },
  'trappings.json': [{
    id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
    availability: null, qualities: [], price: null, unarmed: true, damage: { plusBF: true, flat: 0 }, source,
  }],
  'traits.json': [{
    id: idTrait, type: 'traits', label: 'Présage du banc', desc: 'Présage de la créature invoquée.', source,
    indice: { label: 'Indice' },
    capabilities: { psychType: idDeFixtureSousCatalogue('psychology', psychologie, undefined, vide) },
  }],
  'spells.json': [{
    id: idSort, type: 'spells', label: 'Invocation du banc', family: 'arcane', ecole: 'Magie des Arcanes',
    subType: null, cn: null, range: null, target: null, duration: { kind: 'rounds', value: 2 },
    desc: 'Invoque deux créatures du banc.', source,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{
      op: 'summon', creature: { id: squelette }, count: 2, addTraits: [{ id: idTrait, value: 2 }],
    }] } },
  }],
});
const catalogue = cataloguePrive();

const caster = (over: SurchargeDeCombattant = {}) => combattantDeTest({
  id: 'necro', label: 'Nécromancien', kind: 'heros', wounds: blessuresDeBase(20), pos: { x: 5, y: 5 },
  ...over, characteristics: { intelligence: 40, 'force-mentale': 40, ...over.characteristics },
});

function scene(catalogue: Catalogue, w = 14, h = 14): Scene {
  return { ...emptyScene('scene-d-invocation', w, h, catalogue), layers: [{ z: 0, tiles: Array<string>(w * h).fill(sol) }] };
}

function battle(combatants: BattleState['combatants'], round = 1): BattleState {
  const order = combatants.map(({ id }) => id);
  return {
    combatants, order, baseOrder: order, turn: 0, round, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], zones: [], over: null,
  };
}

function harness(b: BattleState, cat = catalogue, sc = scene(cat)) {
  let state = { battle: b, scene: sc, catalogue: cat };
  const get: Get = () => state as ReturnType<Get>;
  const set: SetFn = (patch) => {
    const ecrit = typeof patch === 'function' ? patch(get()) : patch;
    if (ecrit.battle) state = { ...state, battle: ecrit.battle };
  };
  return { get, set, state: () => state };
}

const opDuSort = (cat: Catalogue) => {
  const sort = garanti(entreeDe('spells', idSort, cat), idSort, 'sort du banc');
  return garanti(spellOps(sort.effects, 'caster').find((op) => op.op === 'summon'), idSort, 'op d’invocation du banc');
};

describe('applySummon', () => {
  it('Réanimation : invoque BFM + DR créatures alliées, placées et insérées dans l’ordre', () => {
    const c = caster(); // BFM = 4
    const h = harness(battle([c]));
    const lines = applySummon(h.get, h.set, c, { creature: { id: zombie }, count: { bonusOf: 'force-mentale' }, countPerSL: { every: 1, amount: 1 }, allyOfCaster: true, despawnIfCasterDown: true }, { rng: desDuTest, sl: 2, rounds: null, label: 'Réanimation', spellId: idSort });
    const summons = h.state().battle.combatants.filter((x) => x.summon);
    expect(summons.length).toBe(4 + 2); // BFM(4) + DR(2)
    expect(summons.every((s) => s.kind === 'heros')).toBe(true); // camp du lanceur héros
    expect(summons.every((s) => s.summon!.byId === 'necro' && s.summon!.despawnIfSummonerDown)).toBe(true);
    expect(h.state().battle.order).toContain(summons[0].id); // dans l'initiative
    const order = h.state().battle.order;
    expect(new Set(order).size).toBe(order.length); // AUCUN doublon (order ≠ baseOrder dédoublés)
    expect(h.state().battle.baseOrder).not.toBe(h.state().battle.order); // dédoublés à l'insertion
    const source = { entite: { kind: 'sort', id: idSort }, libelle: 'Réanimation' };
    expect(lines).toEqual(summons.map((s) => ({ sorte: 'fait', fait: { genre: 'presence', cible: s.id, camp: 'groupe', raison: 'invocation', valeur: 1 }, nom: nomDe(s), source })));
  });

  it('hors rencontre, rien n’est posé et l’entrée le dit (#6387)', () => {
    const c = caster();
    const h = harness(battle([c]));
    const horsRencontre: Get = () => ({ ...h.get(), battle: null });
    expect(applySummon(horsRencontre, h.set, c, { creature: { id: zombie }, count: 2 }, { rng: desDuTest }))
      .toEqual([{ sorte: 'sansObjet', nom: nomDe(c), raison: { motif: 'invocationHorsRencontre' } }]);
    expect(h.state().battle.combatants).toEqual([c]);
  });

  it('un nombre tombé à zéro n’amène personne, et le dit', () => {
    const c = caster();
    const h = harness(battle([c]));
    const lines = applySummon(h.get, h.set, c, { creature: { id: zombie }, count: -2, allyOfCaster: true }, { rng: desDuTest, rounds: 3, label: 'Renforts' });
    expect([h.state().battle.combatants.length, lines]).toEqual([1, [{ sorte: 'sansObjet', nom: expect.any(String), raison: { motif: 'invocationSansRenfort', invoque: expect.any(String) } }]]);
  });

  it('summon hostile : camp opposé au lanceur', () => {
    const c = caster();
    const h = harness(battle([c]));
    applySummon(h.get, h.set, c, { creature: { id: demon }, count: 1, allyOfCaster: false }, { rng: desDuTest, rounds: 3, label: 'Déchirer l’Aethyr' });
    const s = h.state().battle.combatants.find((x) => x.summon);
    expect(s?.kind).toBe('ennemi'); // hostile à un lanceur héros
  });

  // Unicité RAW (LDB 46/40) : l'invocation porte l'IDENTITÉ du sort source (`summon.spellId`) → l'IA sait
  // qu'une invocation de CE sort est déjà vivante et ne la relance pas. Le death-spawn/trait ne passe PAS
  // de `spellId` (pas un sort) → reste `undefined`.
  it('opts.spellId → marque summon.spellId (Unicité) ; sans → undefined', () => {
    const c1 = caster();
    const h1 = harness(battle([c1]));
    applySummon(h1.get, h1.set, c1, { creature: { id: loup }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup', spellId: 'hurlement-du-loup' });
    const withId = h1.state().battle.combatants.find((x) => x.summon);
    expect(withId?.summon?.spellId).toBe('hurlement-du-loup');

    const c2 = caster();
    const h2 = harness(battle([c2]));
    applySummon(h2.get, h2.set, c2, { creature: { id: loup }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' });
    const noId = h2.state().battle.combatants.find((x) => x.summon);
    expect(noId?.summon).toMatchObject({ byId: c2.id });
    expect(noId?.summon?.spellId).toBeUndefined();
  });

  it('lanceur posé sur un chemin de ronde (z1) → invoque SUR z1, pas au sol (#802)', () => {
    const c = caster({ pos: { x: 5, y: 5, z: 1 } });
    const h = harness(battle([c]), catalogue, { ...scene(catalogue), layers: [
      { z: 0, tiles: Array<string>(196).fill(sol) },
      { z: 1, tiles: Array<string>(196).fill(passage) },
    ] });
    applySummon(h.get, h.set, c, { creature: { id: loup }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' });
    const s = h.state().battle.combatants.find((x) => x.summon);
    expect(s?.pos?.z).toBe(1);
  });
});

describe('purgeExpiredSummons', () => {
  it('dissipe à l’expiration de durée (round ≥ expiresAtRound)', () => {
    const c = caster();
    const h = harness(battle([c]));
    applySummon(h.get, h.set, c, { creature: { id: loup }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' }); // expiresAtRound = 1 + 2 = 3
    const b = h.state().battle;
    expect(purgeExpiredSummons(h.get, h.set, b, 2)).toHaveLength(0); // pas encore
    const invoque = garanti(b.combatants.find((x) => x.summon), loup, 'loup invoqué');
    const gone = purgeExpiredSummons(h.get, h.set, b, 3); // round 3 ≥ 3 → dissipe
    expect(faitsDe(gone), 'LDB 46 l.93 : EXACTEMENT sa sortie de la rencontre, sans ligne').toEqual([{ genre: 'presence', cible: invoque.id, camp: campOf(invoque), raison: 'finDInvocation', valeur: -1 }]);
    expect(gone.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(b.combatants.some((x) => x.summon)).toBe(false);
    expect(b.order).toEqual([c.id]);
    expect(b.baseOrder).toEqual([c.id]);
  });

  it('minion lié : s’effondre si le lanceur tombe (despawnIfSummonerDown)', () => {
    const c = caster();
    const h = harness(battle([c]));
    applySummon(h.get, h.set, c, { creature: { id: squelette }, count: 2, allyOfCaster: true, despawnIfCasterDown: true }, { rng: desDuTest, rounds: null, label: 'Relever les morts' });
    const b = h.state().battle;
    expect(purgeExpiredSummons(h.get, h.set, b, 5)).toHaveLength(0); // lanceur debout, pas d'expiration de durée
    projeterLesEtats(c, [{ id: 'inconscient', value: 1 }]); // le sorcier tombe
    const squelettes = b.combatants.filter((x) => x.summon);
    expect(squelettes).toHaveLength(2);
    const gone = purgeExpiredSummons(h.get, h.set, b, 5); // les 2 squelettes s'effondrent
    expect(faitsDe(gone)).toEqual(squelettes.map((x) => ({ genre: 'presence', cible: x.id, camp: campOf(x), raison: 'finDInvocation', valeur: -1 })));
    expect(gone.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(b.combatants.filter((x) => x.summon)).toHaveLength(0);
    expect(b.order).toEqual([c.id]);
    expect(b.baseOrder).toEqual([c.id]);
  });
});

/** PAYLOAD STRICT de l'op (#1882) — la créature invoquée se nomme par un id du bestiaire, tenu AU PARSE :
 *  une op `summon` sans créature n'atteint jamais le spawn. */
describe('summon — la créature est un id du bestiaire, tenu au parse (#1882)', () => {
  it('accepte un id de `creatures.json`, refuse la créature vide ou inconnue en la NOMMANT', () => {
    const ok = parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'summon', creature: { id: squelette }, count: 1, countPerSL: { every: 1, amount: 1 }, allyOfCaster: true }, catalogue);
    expect(ok.success, JSON.stringify(ok.error?.issues)).toBe(true);
    for (const id of ['', 'goule-imaginaire']) {
      const ko = parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'summon', creature: { id }, count: 1 }, catalogue);
      expect(ko.success, id).toBe(false);
      expect(JSON.stringify(ko.error?.issues)).toContain(`« ${id} »`);
    }
  });
});

describe('invocation à traits surchargés', () => {
  // #2097
  it('ne partage aucun objet de donnée avec les créatures invoquées', () => {
    const op = opDuSort(catalogue);
    const c = caster();
    const h = harness(battle([c]));
    applySummon(h.get, h.set, c, op, { rng: desDuTest, rounds: null });
    const invoques = h.state().battle.combatants.filter(({ summon }) => summon);
    expect(invoques).toHaveLength(2);
    for (const invoque of invoques) {
      expect(invoque.traits).toContainEqual({ id: idTrait, value: 2 });
    }

    const sources = atteignables(catalogue, 'catalogue');
    atteignables(bibliothequeDe(catalogue), 'documents', sources);
    atteignables(op, 'op', sources);
    for (const invoque of invoques) {
      const partages = [...atteignables(invoque, invoque.id)].filter(([objet]) => sources.has(objet));
      expect(partages.map(([, chemin]) => chemin), 'sort et documents privés').toEqual([]);
      expect(cheminsVersLeCatalogue(invoque, invoque.id), 'documents et registres ambiants').toEqual([]);
    }
  });

  it('dérive le Trait octroyé de la fiche du catalogue courant', () => {
    const terreur = cataloguePrive({ psychologie: 'terreur' });
    const jouer = (cat: Catalogue) => {
      const c = caster();
      const h = harness(battle([c]), cat);
      applySummon(h.get, h.set, c, opDuSort(cat), { rng: desDuTest });
      return h.state().battle.combatants.filter(({ summon }) => summon)
        .map(({ causesPeur, causesTerreur }) => [causesPeur, causesTerreur]);
    };
    expect([catalogue, terreur, catalogue].map(jouer)).toEqual([
      [[2, undefined], [2, undefined]], [[undefined, 2], [undefined, 2]], [[2, undefined], [2, undefined]],
    ]);
  });
});

describe('placement sous le catalogue courant', () => {
  it.each([
    { lecture: 'la praticabilité', variante: cataloguePrive({ ouvert: false }) },
    { lecture: 'l’empreinte', variante: cataloguePrive({ empreinte: 2 }) },
  ])('place la créature dans le passage selon le catalogue pour $lecture', ({ variante }) => {
    const jouer = (cat: Catalogue) => {
      const c = caster({ pos: { x: 0, y: 0 } });
      const sc = { ...scene(cat, 2, 1), layers: [{ z: 0, tiles: [sol, passage] }] };
      const h = harness(battle([c]), cat, sc);
      applySummon(h.get, h.set, c, { creature: { id: loup }, count: 1, size: 'grande' }, { rng: desDuTest });
      return h.state().battle.combatants.filter(({ summon }) => summon).map(({ pos }) => pos);
    };
    expect([catalogue, variante, catalogue].map(jouer)).toEqual([[{ x: 1, y: 0 }], [], [{ x: 1, y: 0 }]]);
  });
});
