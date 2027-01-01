import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { faitsDe } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { sortirDeLaRencontre } from '../engine/conditions';
import { constaterDeces } from '../engine/fortune';
import { fireScheduledEffects } from './effets/effets';
import { seedBattleRng } from './battleRng';
import { jouerLesAppelsEnAttente } from './summonFlow';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { mergeCreatureProfile } from './monde/resolveursDuNarratif';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/**
 * Trait Gardien éternel (Prédateur sanglant — Bestiaire de Middenheim, #19) : « si l'élémentaire incarné
 * qui garde la Source de Ghur est tué, il se reconstitue au bout de d10 jours, à moins que son pourfendeur
 * ne prenne les précautions appropriées… ». Câblé 100% en DONNÉE via l'op IMPURE `scheduleRespawn` portée
 * par un effet `onDeath` (MIROIR de `summon`) : à la mort, le walker de combat la joue par son crochet
 * (`crochetsDInvocation`) et PROGRAMME une entrée dans `scheduledEffects` (file horloge, Lot 0) à
 * `gameTime + d10 jours` ; l'échéance, franchie par `avancerLeTemps`/`fireScheduledEffects`, RÉ-INVOQUE la
 * créature (`applySummon`) près de sa position de mort. Les « précautions » = le `cancelFlag` (un Effet de
 * scène le pose → l'entrée est consommée sans reconstitution).
 */
const GUARD_CREATURE = 'predateur-sanglant';
const CANCEL_FLAG = 'ghur-source-securisee';

const guardian = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'gardien', label: 'Prédateur sanglant', camp: 'ennemis', creatureId: GUARD_CREATURE, porteurDeFiche: { ref: GUARD_CREATURE },
  characteristics: { 'capacite-de-combat': 56, 'capacite-de-tir': 0, force: 75, endurance: 62, initiative: 45, agilite: 49, dexterite: 15, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
  wounds: blessuresDeBase(104, 0), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  traits: [{ id: 'gardien-eternel' }], weapons: [], pos: { x: 6, y: 6 }, dead: true,
  ...over,
});

const scene = (): Scene => ({ id: 's', name: 's', dimensions: { w: 16, h: 16 }, ambiance: 'exterieur', layers: [{ z: 0, tiles: new Array(16 * 16).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene);
const battle = (cs: Combatant[]): any => ({ combatants: cs, order: cs.map((c) => c.id), baseOrder: cs.map((c) => c.id), turn: 0, round: 1, log: [], zones: [], over: false });

function harness(over: Record<string, unknown> = {}) {
  const banc = ouvrirLeBanc();
  banc.setState({ party: [], scene: scene(), flags: {}, scheduledEffects: [], gameTime: 0, ...over } as never);
  return { get: banc.getState, set: banc.setState, state: () => banc.getState() as any };
}

/** Tue le Gardien (en combat) et renvoie le harnais + l'échéance de reconstitution programmée. */
function slayAndSchedule(gameTime = 0) {
  const c = guardian();
  const h = harness({ battle: battle([c]), gameTime });
  constaterLesMisesHorsDeCombat(h.get as never, h.set as never);
  draineCascade(h.get as never);
  const se = h.state().scheduledEffects;
  return { h, se, executeAt: se[0]?.executeAt as number };
}

/** L'horloge atteint `gameTime` dans la rencontre encore disputée. */
function echoirEnRencontre(h: ReturnType<typeof harness>, gameTime: number, etat: Record<string, unknown> = {}): void {
  h.set({ battle: { ...h.state().battle, over: null }, pendingVictory: null, gameTime, ...etat });
  fireScheduledEffects(h.get as never, h.set as never);
}

describe('Trait Gardien éternel — reconstitution différée (op scheduleRespawn onDeath → file horloge)', () => {
  beforeEach(() => seedBattleRng(20260627));

  it('à la mort, PROGRAMME une reconstitution à gameTime + d10 jours (entrée scheduledEffects)', () => {
    const { h, se, executeAt } = slayAndSchedule(500);
    expect(se).toHaveLength(1);
    const days = (executeAt - 500) / MINUTES_PER_DAY;
    expect(Number.isInteger(days)).toBe(true); // un multiple exact de jours
    expect(days).toBeGreaterThanOrEqual(1);
    expect(days).toBeLessThanOrEqual(10); // d10
    expect(se[0].respawn?.summon.porteur).toEqual({ ref: GUARD_CREATURE }); // « self » → la fiche du défunt (son porteur)
    expect(se[0].cancelFlag).toBe(CANCEL_FLAG); // précautions désamorçables
    const fait = { genre: 'presence', cible: 'gardien', camp: 'ennemis', raison: 'reconstitution', valeur: 1 };
    expect(h.state().battle.log, 'la reconstitution à venir, dite').toContainEqual(expect.objectContaining({ entree: { sorte: 'differe', echeance: { jours: days }, fait, nom: 'Prédateur sanglant' } }));
  });

  it('un défunt sans porteur de fiche est REFUSÉ, nommé : aucune reconstitution programmée', () => {
    const c = guardian({ porteurDeFiche: undefined });
    const h = harness({ battle: battle([c]) });
    expect(() => { constaterLesMisesHorsDeCombat(h.get as never, h.set as never); draineCascade(h.get as never); }).toThrow(/« gardien » n'a été spawné d'aucune fiche/);
    expect(h.state().scheduledEffects).toHaveLength(0);
  });

  it('le Gardien qui FUIT n’est pas tué : aucune reconstitution (`onDeath`, pas `onSlain`) ; tué ensuite, il se reconstitue', () => {
    const c = guardian({ dead: false });
    const h = harness({ battle: battle([c]) });
    sortirDeLaRencontre(c, 'fuite', null, []);
    constaterLesMisesHorsDeCombat(h.get as never, h.set as never);
    draineCascade(h.get as never);
    expect(c.slainNotified).toBe(true);
    expect(h.state().scheduledEffects).toHaveLength(0);
    constaterDeces(c, { genre: 'coup' }, null, []);
    constaterLesMisesHorsDeCombat(h.get as never, h.set as never);
    draineCascade(h.get as never);
    expect(h.state().scheduledEffects).toHaveLength(1);
  });

  it('sans le trait → aucune reconstitution programmée à la mort', () => {
    const c = guardian({ traits: [] as never });
    const h = harness({ battle: battle([c]) });
    constaterLesMisesHorsDeCombat(h.get as never, h.set as never);
    draineCascade(h.get as never);
    expect(h.state().scheduledEffects).toHaveLength(0);
  });

  it('franchir l’échéance ré-invoque la créature (de retour en jeu), et vide la file', () => {
    const { h, executeAt } = slayAndSchedule();
    echoirEnRencontre(h, executeAt);
    const respawned = h.state().battle.combatants.filter((x: Combatant) => !x.dead && x.creatureId === GUARD_CREATURE);
    expect(respawned).toHaveLength(1);
    expect(respawned[0].id).toBe('gardien'); // à la place de son cadavre
    expect(h.state().battle.combatants).toHaveLength(1);
    expect(respawned[0].camp).toBe('ennemis'); // même camp que le défunt → hostile au groupe
    expect(faitsDe(h.state().journal), 'l’incarnation nouvelle entre, nommée par elle-même (#6867)')
      .toEqual([{ genre: 'presence', cible: respawned[0].id, camp: 'ennemis', raison: 'reconstitution', valeur: 1 }]);
    expect(h.state().scheduledEffects).toHaveLength(0);
  });

  it('avant l’échéance, rien ne se reconstitue (l’entrée reste en file)', () => {
    const { h, executeAt } = slayAndSchedule();
    echoirEnRencontre(h, executeAt - 1);
    expect(h.state().battle.combatants.filter((x: Combatant) => !x.dead).length).toBe(0);
    expect(h.state().scheduledEffects).toHaveLength(1);
  });

  it('cancelFlag posé (précautions prises) → l’échéance ne reconstitue rien, entrée consommée', () => {
    const { h, executeAt } = slayAndSchedule();
    echoirEnRencontre(h, executeAt, { flags: { [CANCEL_FLAG]: true } });
    expect(h.state().battle.combatants.filter((x: Combatant) => !x.dead).length).toBe(0);
    expect(h.state().scheduledEffects).toHaveLength(0);
  });
});

describe('Gardien éternel — reconstitué hors rencontre, il garde son lieu (Middenheim 38 p.115)', () => {
  beforeEach(() => seedBattleRng(20260627));
  const HEROS = combattantDeTest({ id: 'h', camp: 'groupe', label: 'Kurt', wounds: blessuresDeBase(20) });
  const ailleurs = (): Scene => ({ ...scene(), id: 'ailleurs' });
  /** Le Gardien tombé, la rencontre close, l'échéance franchie pendant que le groupe se tient dans `lieu`. */
  const echoirDans = (lieu: Scene, etat: Record<string, unknown> = {}) => {
    const { h, executeAt } = slayAndSchedule(500);
    h.set({ battle: null, pendingVictory: null, mode: 'exploration', party: [structuredClone(HEROS)], partyPos: { x: 2, y: 2 }, scene: lieu, enSceneDepuis: 500, gameTime: executeAt, ...etat });
    fireScheduledEffects(h.get as never, h.set as never);
    jouerLesAppelsEnAttente(h.get, h.set);
    return h;
  };
  const revenus = (h: ReturnType<typeof harness>) => (h.state().battle?.combatants ?? []).filter((c: Combatant) => c.camp === 'ennemis');

  it('le groupe resté sur place le voit revenir où il est tombé : le combat s’ouvre', () => {
    const h = echoirDans(scene());
    expect(h.state().mode).toBe('battle');
    expect(revenus(h).map((c: Combatant) => [c.creatureId, c.pos!.x, c.pos!.y])).toEqual([[GUARD_CREATURE, 6, 6]]);
    expect(faitsDe(h.state().battle.log.flatMap((l: { entree?: EntreeDuJournal }) => l.entree ?? [])).filter((f) => f.genre === 'presence')).toEqual([{ genre: 'presence', cible: revenus(h)[0].id, camp: 'ennemis', raison: 'reconstitution', valeur: 1 }]);
    expect([h.state().scheduledEffects, h.state().scene.entities, h.state().scene.encounters]).toEqual([[], [], []]);
  });

  it('le groupe parti, il l’attend dans sa scène, et l’affronte à son retour', () => {
    const h = echoirDans(ailleurs());
    expect([h.state().battle, h.state().scheduledEffects.length]).toEqual([null, 1]);
    h.set({ scene: scene() });
    jouerLesAppelsEnAttente(h.get, h.set);
    expect([revenus(h).length, h.state().scheduledEffects.length]).toEqual([1, 0]);
  });

  it('une rencontre disputée ailleurs ne le voit pas venir', () => {
    const { h, executeAt } = slayAndSchedule(500);
    echoirEnRencontre(h, executeAt, { scene: ailleurs() });
    expect(h.state().scheduledEffects).toHaveLength(1);
  });

  it('les précautions prises, rien ne revient', () => {
    const h = echoirDans(scene(), { flags: { [CANCEL_FLAG]: true } });
    expect([h.state().battle, h.state().scheduledEffects]).toEqual([null, []]);
  });
});

describe("Gardien éternel — `ref:'self'` reconstitue la FICHE du défunt, quel qu'en soit le porteur (#1882, LDB 76 l.11)", () => {
  beforeEach(() => seedBattleRng(20260627));
  /** Tue un combattant SPAWNÉ par la couture réelle, franchit l'échéance, rend l'incarnation revenue. */
  const reconstitue = (defunt: Combatant): Combatant => {
    Object.assign(defunt, { pos: { x: 6, y: 6 }, dead: true, wounds: { ...defunt.wounds, current: 0 } });
    const h = harness({ battle: battle([defunt]) });
    constaterLesMisesHorsDeCombat(h.get as never, h.set as never);
    draineCascade(h.get as never);
    const se = h.state().scheduledEffects;
    expect(se).toHaveLength(1);
    echoirEnRencontre(h, se[0].executeAt);
    const revenus = h.state().battle.combatants.filter((x: Combatant) => !x.dead);
    expect(revenus).toHaveLength(1);
    return revenus[0];
  };

  it('un preset de PNJ nommé revient avec SA fiche : son libellé et sa CC surchargée, pas la base', () => {
    const preset = mergeCreatureProfile(entreeDe('creatures', GUARD_CREATURE, catalogueDuProcessus())!, { label: 'Gardien nommé', char: { 'capacite-de-combat': 99 } });
    const defunt = spawnEnemy({ presetCreature: preset, presetId: 'gardien-nomme' }, 'gardien-nomme', { x: 6, y: 6 }, sourceDeLaGraine);
    expect(defunt.characteristics['capacite-de-combat']).toBe(99);
    const revenu = reconstitue(defunt);
    expect(revenu.label).toBe('Gardien nommé');
    expect(revenu.characteristics['capacite-de-combat']).toBe(99);
  });

  it('un statbloc d’auteur portant le Trait revient avec SON statbloc', () => {
    const defunt = spawnEnemy({ statblock: { type: 'statblock', label: 'Gardien de statbloc', char: { 'capacite-de-combat': 42, B: 20 }, traits: [{ id: 'gardien-eternel' }] } }, 'gardien-sb', { x: 6, y: 6 }, sourceDeLaGraine);
    const revenu = reconstitue(defunt);
    expect(revenu.label).toBe('Gardien de statbloc');
    expect(revenu.characteristics['capacite-de-combat']).toBe(42);
  });
});
