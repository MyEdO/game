import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { describe, it, expect } from 'vitest';
import { applySummon, purgeExpiredSummons } from '../noyau/summonFlow';
import type { Combatant } from '../engine/types';
import type { Scene } from '../noyau/monde/scene';
import { TOUTES_LES_OPS } from '../data/schemas/grammaire/toutesLesOps.testkit';
import { atteignables, cheminsVersLeCatalogue } from './partage.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { texteDe } from '../engine/journal.testkit';

const CAT = catalogueDuBanc();

/**
 * Moteur d'invocation (SpellSpec.summon) : la créature entre en combat dans le camp du lanceur,
 * insérée dans l'initiative, marquée `Combatant.summon` ; elle se dissipe à l'expiration de durée
 * ou si le lanceur (pour les minions liés) tombe.
 */
const caster = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'necro', label: 'Nécromancien', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    pos: { x: 5, y: 5 }, ...over,
  }) as Combatant);

const scene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 14, h: 14 }, ambiance: 'exterieur', layers: [{ z: 0, tiles: new Array(14 * 14).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene);

/** Scène à 2 couches (sol z0 + chemin de ronde z1), les deux praticables — pour les cas z-aware (#802). */
const sceneWithRampart = (): Scene =>
  ({
    id: 's', name: 's', dimensions: { w: 14, h: 14 }, ambiance: 'exterieur',
    layers: [
      { z: 0, tiles: new Array(14 * 14).fill('herbe') },
      { z: 1, tiles: new Array(14 * 14).fill('pierre') },
    ],
    entities: [], dialogues: [], triggers: [], encounters: [],
  } as unknown as Scene);

const battle = (combatants: Combatant[], round = 1): any => {
  const order = combatants.map((c) => c.id);
  // En début de combat réel, `order` et `baseOrder` partagent la MÊME référence (régression : une
  // insertion d'invocation ne doit pas frapper le tableau deux fois).
  return { combatants, order, baseOrder: order, turn: 0, round, log: [], zones: [], over: false };
};

function harness(_c: Combatant, b: any, sc: Scene = scene()) {
  let state: any = { battle: b, scene: sc };
  return { get: () => state, set: (p: any) => { state = { ...state, ...p }; }, state: () => state };
}

describe('applySummon', () => {
  it('Réanimation : invoque BFM + DR créatures alliées, placées et insérées dans l’ordre', () => {
    const c = caster(); // BFM = 4
    const h = harness(c, battle([c]));
    const lines = applySummon(h.get, h.set, c, { creature: { id: 'zombie' }, count: { bonusOf: 'force-mentale' }, countPerSL: { every: 1, amount: 1 }, allyOfCaster: true, despawnIfCasterDown: true }, { rng: desDuTest, sl: 2, rounds: null, label: 'Réanimation' });
    const summons = h.state().battle.combatants.filter((x: Combatant) => x.summon);
    expect(summons.length).toBe(4 + 2); // BFM(4) + DR(2)
    expect(summons.every((s: Combatant) => s.kind === 'heros')).toBe(true); // camp du lanceur héros
    expect(summons.every((s: Combatant) => s.summon!.byId === 'necro' && s.summon!.despawnIfSummonerDown)).toBe(true);
    expect(h.state().battle.order).toContain(summons[0].id); // dans l'initiative
    const order = h.state().battle.order;
    expect(new Set(order).size).toBe(order.length); // AUCUN doublon (order ≠ baseOrder dédoublés)
    expect(h.state().battle.baseOrder).not.toBe(h.state().battle.order); // dédoublés à l'insertion
    expect(lines.map((e) => texteDe(e)).join(' ')).toMatch(/invoque 6/);
  });

  it('summon hostile : camp opposé au lanceur', () => {
    const c = caster();
    const h = harness(c, battle([c]));
    applySummon(h.get, h.set, c, { creature: { id: 'sanguinaire-de-khorne' }, count: 1, allyOfCaster: false }, { rng: desDuTest, rounds: 3, label: 'Déchirer l’Aethyr' });
    const s = h.state().battle.combatants.find((x: Combatant) => x.summon);
    expect(s.kind).toBe('ennemi'); // hostile à un lanceur héros
  });

  // Unicité RAW (LDB 46/40) : l'invocation porte l'IDENTITÉ du sort source (`summon.spellId`) → l'IA sait
  // qu'une invocation de CE sort est déjà vivante et ne la relance pas. Le death-spawn/trait ne passe PAS
  // de `spellId` (pas un sort) → reste `undefined`.
  it('opts.spellId → marque summon.spellId (Unicité) ; sans → undefined', () => {
    const c1 = caster();
    const h1 = harness(c1, battle([c1]));
    applySummon(h1.get, h1.set, c1, { creature: { id: 'loup' }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup', spellId: 'hurlement-du-loup' });
    const withId = h1.state().battle.combatants.find((x: Combatant) => x.summon);
    expect(withId.summon.spellId).toBe('hurlement-du-loup');

    const c2 = caster();
    const h2 = harness(c2, battle([c2]));
    applySummon(h2.get, h2.set, c2, { creature: { id: 'loup' }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' });
    const noId = h2.state().battle.combatants.find((x: Combatant) => x.summon);
    expect(noId.summon.spellId).toBeUndefined();
  });

  it('lanceur posé sur un chemin de ronde (z1) → invoque SUR z1, pas au sol (#802)', () => {
    const c = caster({ pos: { x: 5, y: 5, z: 1 } });
    const h = harness(c, battle([c]), sceneWithRampart());
    applySummon(h.get, h.set, c, { creature: { id: 'loup' }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' });
    const s = h.state().battle.combatants.find((x: Combatant) => x.summon);
    expect(s.pos.z).toBe(1);
  });
});

describe('purgeExpiredSummons', () => {
  it('dissipe à l’expiration de durée (round ≥ expiresAtRound)', () => {
    const c = caster();
    const h = harness(c, battle([c], 1));
    applySummon(h.get, h.set, c, { creature: { id: 'loup' }, count: 1, allyOfCaster: true }, { rng: desDuTest, rounds: 2, label: 'Hurlement du loup' }); // expiresAtRound = 1 + 2 = 3
    const b = h.state().battle;
    expect(purgeExpiredSummons(b, 2)).toHaveLength(0); // pas encore
    const loup = b.combatants.find((x: Combatant) => x.summon)!;
    const gone = purgeExpiredSummons(b, 3); // round 3 ≥ 3 → dissipe
    expect(faitsDe(gone), 'LDB 46 l.93 : EXACTEMENT sa sortie de la rencontre, sans ligne').toEqual([{ genre: 'retrait', cible: loup.id, camp: campOf(loup), raison: 'finDInvocation', valeur: -1 }]);
    expect(gone.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(b.combatants.some((x: Combatant) => x.summon)).toBe(false);
    expect(b.order.length).toBe(1); // retiré de l'ordre
  });

  it('minion lié : s’effondre si le lanceur tombe (despawnIfSummonerDown)', () => {
    const c = caster();
    const h = harness(c, battle([c], 1));
    applySummon(h.get, h.set, c, { creature: { id: 'squelette' }, count: 2, allyOfCaster: true, despawnIfCasterDown: true }, { rng: desDuTest, rounds: null, label: 'Relever les morts' });
    const b = h.state().battle;
    expect(purgeExpiredSummons(b, 5)).toHaveLength(0); // lanceur debout, pas d'expiration de durée
    c.conditions = [{ id: 'inconscient', value: 1 }]; // le sorcier tombe
    const squelettes = b.combatants.filter((x: Combatant) => x.summon);
    const gone = purgeExpiredSummons(b, 5); // les 2 squelettes s'effondrent
    expect(faitsDe(gone)).toEqual(squelettes.map((x: Combatant) => ({ genre: 'retrait', cible: x.id, camp: campOf(x), raison: 'finDInvocation', valeur: -1 })));
    expect(gone.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(b.combatants.filter((x: Combatant) => x.summon)).toHaveLength(0);
    expect(b.order.some((id: string) => squelettes.some((x: Combatant) => x.id === id))).toBe(false);
  });
});

/** PAYLOAD STRICT de l'op (#1882) — la créature invoquée se nomme par un id du bestiaire, tenu AU PARSE :
 *  une op `summon` sans créature n'atteint jamais le spawn. */
describe('summon — la créature est un id du bestiaire, tenu au parse (#1882)', () => {
  it('accepte un id de `creatures.json`, refuse la créature vide ou inconnue en la NOMMANT', () => {
    const ok = parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'summon', creature: { id: 'squelette' }, count: 1, countPerSL: { every: 1, amount: 1 }, allyOfCaster: true }, CAT);
    expect(ok.success, JSON.stringify(ok.error?.issues)).toBe(true);
    for (const id of ['', 'goule-imaginaire']) {
      const ko = parserSousCatalogue(TOUTES_LES_OPS.gameOp, { op: 'summon', creature: { id }, count: 1 }, CAT);
      expect(ko.success, id).toBe(false);
      expect(JSON.stringify(ko.error?.issues)).toContain(`« ${id} »`);
    }
  });
});

describe('invocation à traits surchargés : aucun objet du catalogue partagé (#2097)', () => {
  const invocations = [...atteignables(collectionDuCatalogue('spells', CAT), 'sorts')]
    .filter(([o]) => (o as { op?: string }).op === 'summon' && Array.isArray((o as { addTraits?: unknown }).addTraits))
    .map(([o, chemin]) => ({ op: o as Parameters<typeof applySummon>[3], chemin }));

  it('le catalogue porte des invocations à `addTraits`', () => {
    expect(invocations.length).toBeGreaterThan(0);
  });

  it('la créature invoquée n’atteint aucun objet du catalogue par identité', () => {
    const fautes = invocations.flatMap(({ op, chemin }) => {
      const c = caster();
      const h = harness(c, battle([c]));
      applySummon(h.get, h.set, c, op, { rng: desDuTest, rounds: null });
      return h.state().battle.combatants.filter((x: Combatant) => x.summon)
        .flatMap((x: Combatant) => cheminsVersLeCatalogue(x, `${chemin} → ${x.id}`));
    });
    expect(fautes).toEqual([]);
  });
});
