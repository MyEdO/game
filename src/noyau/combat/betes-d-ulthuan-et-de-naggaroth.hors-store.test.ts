/**
 * L'aura de gel, le sillage de feu, les vents sur le Phénix et les têtes multiples, joués en combat sur les fiches du
 * catalogue. SWC 06 l.69-109 ; TOS 15 l.251 ; CRB 115 l.154
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { composer, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLElan } from '../../engine/elan';
import { setEngaged } from '../../engine/engagement';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyOps } from '../../engine/ops';
import { skillDRBonus } from '../../engine/drDuPorteur.testkit';
import type { CriticalResolved } from '../../engine/critical';
import { combatValue } from '../../engine/modeDeCombat';
import { freeAttackWeapon } from '../../engine/combat';
import { TIME_COST } from '../../engine/timeCost';
import { attaqueNaturelle } from '../../engine/creatureAttacks';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Combatant } from '../../engine/types';
import type { TraitInstance } from '../../engine/statEntry';
import { testScene } from '../../scenes/scene.testkit';
import { groupeDeScenario } from '../../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { combatReduit, reluDans } from '../combatDeTest.testkit';
import { availableAttacks, gratuitesRestantes } from '../effetsDeManoeuvre';
import { draineCascade } from '../cascade.testkit';
import { applyCriticalToTarget } from './critique';
import { buildAiInput } from './vueIA';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './finDeCombat';
import { franchirLeTour } from './passageDuTour';
import { chooseEnemyAction } from '../monde/ai';
import { runCombatHooks } from '../combatHooks';
import { faitsDeLArmeAdverse } from '../triggeredEffects';
import { fireTriggers } from '../declenchement';
import { tirerLesVents } from './roundHooks';
import { poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';

let banc: Banc;
let H: Combatant[];
let E: Combatant[];
const g = () => banc.getState();
const pions = (c: Combatant, id: string): number => reluDans(g, c).conditions.find((x) => x.id === id)?.value ?? 0;

function ouvrir(ennemis: number, coeur?: '5e'): void {
  banc = ouvrirLeBanc({ catalogue: coeur ? composer(BIBLIOTHEQUE, { regles: SANS_DEROUTE, coeur }) : catalogueDuBanc(SANS_DEROUTE) });
  ({ H, E } = combatReduit(banc, testScene(), groupeDeScenario(idsDeTest, ['soldat', 'chasseur']), ennemis));
  for (const c of [...H, ...E]) {
    c.traits = []; c.talents = []; c.skills = [];
    c.characteristics = { ...c.characteristics, 'capacite-de-combat': 50, agilite: 30, endurance: 30 };
    poserLesBlessures(c, blessuresDeBase(100, 100, c));
    c.fate = 0;
    poserLElan(c, 1);
  }
}
/** Donne à `c` les Traits du profil `id`, tel que le catalogue du banc le compose. */
const devenir = (c: Combatant, id: string): void => {
  c.traits = structuredClone(entreeDe('creatures', id, g().catalogue)!.traits) as TraitInstance[];
  banc.setState({ battle: { ...g().battle! } });
};

describe('l’aura de gel', () => {
  beforeEach(() => ouvrir(2));
  const finDuRound = (dits: EntreeDuJournal[] = []) => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: g().battle!, sink: (l: EntreeDuJournal) => { dits.push(l); } } as never);
  const expose = (c: Combatant) => (reluDans(g, c).activeEffects ?? []).filter((e) => e.effectId === 'exposition-froid').length;

  const autourDuPhenix = () => {
    devenir(H[0], 'phenix-de-givre');
    H[0].pos = { x: 10, y: 10 };
    H[1].pos = { x: 1, y: 1 };
    E[0].pos = { x: 11, y: 10 };
    E[1].pos = { x: 18, y: 18 };
    setEngaged(H[0], E[0]);
  };

  it('expose au froid qui est à son contact et rate, l’escalade montant à chaque Round', () => {
    autourDuPhenix();
    lesDesA(5, 99, () => finDuRound());
    expect([expose(E[0]), expose(E[1])]).toEqual([3, 0]);
    lesDesA(5, 99, () => finDuRound());
    expect(expose(E[0]), 'le deuxième échec frappe toutes les autres Caractéristiques').toBe(10);
    const avant = reluDans(g, E[0]).wounds.current;
    lesDesA(9, 99, () => {
      finDuRound();
      expect(g().pendingCascade?.participants.map((s) => [s.kind, s.actorId]), 'le dé passe par la porte').toEqual([['operationsDe', E[0].id]]);
      g().jetValider('cascade');
    });
    expect(reluDans(g, E[0]).wounds.current, 'le troisième échec inflige 1d10 - BE').toBe(avant - 7);
  });

  it('épargne qui réussit, et −4 DR pèsent sur l’adversaire vulnérable au froid', () => {
    autourDuPhenix();
    const dits: EntreeDuJournal[] = [];
    const dr = () => {
      dits.length = 0;
      lesDesA(5, 15, () => finDuRound(dits));
      const jet = dits.find((l) => l.sorte === 'jet');
      return [expose(E[0]), jet?.sorte === 'jet' ? jet.camp.dr : undefined];
    };
    const [sans, drSans] = dr();
    expect(sans).toBe(0);
    reluDans(g, E[0]).traits = [{ id: 'vulnerable-au-froid' }];
    expect(dr()[1]).toEqual(Number(drSans) - 4);
    reluDans(g, E[0]).traits = [];
    poserLInventaire(reluDans(g, E[0]), [{ uid: 'peau', trappingId: 'peau-de-phoque', label: 'Peau de phoque', kind: 'misc', qualities: [], equipped: true, enc: 1, capabilities: { drContreLeFroid: 1 } }] as never);
    expect(dr()[1], 'le vêtement chaud compte. MDG 76 l.45').toEqual(Number(drSans) + 1);
  });

  it('éprouve aussi son cavalier, que seule une protection magique en dispense', () => {
    devenir(E[0], 'phenix-de-givre');
    for (const h of H) h.pos = { x: 1, y: 1 };
    Object.assign(E[1], { mountId: E[0].id, pos: { ...E[0].pos! } });
    E[0].riderId = E[1].id;
    lesDesA(5, 99, () => finDuRound());
    const sans = expose(E[1]);
    expect(sans).toBeGreaterThan(0);
    applyOps(reluDans(g, E[1]), [{ op: 'weatherWard' }], { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: g().catalogue });
    lesDesA(5, 99, () => finDuRound());
    expect(expose(E[1])).toBe(sans);
  });
});

describe('le sillage de feu', () => {
  beforeEach(() => ouvrir(2));

  it.each([
    ['sans protection', 'cavalier', [], 1], ['protégé par magie', 'cavalier', [{ op: 'conditionWard', etats: ['en-flammes'] }], 0], ['à côté', 'voisin', [], 0],
  ] as const)('en fin de Round, le contact enflamme qui le monte : %s, un %s', (_cas, role, passive, attendu) => {
    devenir(H[0], 'phenix-de-flamme');
    if (role === 'cavalier') { reluDans(g, H[0]).riderId = H[1].id; reluDans(g, H[1]).mountId = H[0].id; }
    if (passive.length) reluDans(g, H[1]).activeEffects = [{ label: 'Protection', bonus: 0, duration: { scale: 'permanent' }, passive: structuredClone(passive) as never }];
    runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: g().battle!, sink: () => undefined } as never);
    expect([H[1], H[0], E[0]].map((c) => pions(c, 'en-flammes'))).toEqual([attendu, 0, 0]);
  });

  it('enflamme qui passe sous le Mouvement et rate son Esquive, jamais qui n’y est pas', () => {
    devenir(H[0], 'phenix-de-flamme');
    H[1].pos = { x: 1, y: 1 };
    H[0].pos = { x: 10, y: 10 };
    E[0].pos = { x: 12, y: 10 };
    E[1].pos = { x: 18, y: 18 };
    const pluie = () => availableAttacks(g().scene, reluDans(g, H[0]), g().battle!, g().catalogue).find((o) => o.id === 'pluie-de-braises');
    expect(pluie()?.refus).toBeDefined();
    g().cliquerLaCase({ x: 14, y: 10 });
    g().cliquerLaCase({ x: 14, y: 10 });
    expect(g().battle!.trajetDuTour?.length).toBeGreaterThan(0);
    expect(pluie()?.refus).toBeUndefined();
    lesDesA(5, 95, () => g().lancerLAttaqueDeZone('pluie-de-braises'));
    expect([pions(E[0], 'en-flammes'), pions(E[1], 'en-flammes'), pions(H[1], 'en-flammes'), g().battle!.acted]).toEqual([1, 0, 0, true]);
  });

  it('enflamme qui le frappe de son corps, pas qui le frappe d’une arme', () => {
    devenir(H[0], 'phenix-de-flamme');
    const subir = (weapon: Combatant['weapons'][number]) => {
      fireTriggers(banc.getState, H[0], 'onHitTaken', { ...faitsDeLArmeAdverse(weapon, g().catalogue), victim: E[0], weapon, set: banc.setState });
      return pions(E[0], 'en-flammes');
    };
    expect(subir({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], matiere: 'metal' })).toBe(0);
    expect(subir({ label: 'Griffes', type: 'melee', natural: true, damage: { plusBF: true, flat: 0 }, qualities: [] })).toBe(1);
  });
});

describe('les vents sur un harmonisé à la magie', () => {
  it('changent sa Protection et ses Tests, le tirage suivant levant le précédent, sans toucher les autres', () => {
    ouvrir(1);
    devenir(H[0], 'phenix-de-flamme');
    const vents = (d10: number) => {
      lesDesA(d10, 50, () => tirerLesVents(g, banc.setState));
      const c = reluDans(g, H[0]);
      return [c.traits!.find((x) => x.id === 'protection')!.value, (c.activeEffects ?? []).reduce((n, e) => n + (e.testModDR ?? 0), 0)];
    };
    expect([1, 3, 5, 8, 10].map(vents)).toEqual([[10, -2], [9, -1], [8, 0], [8, 1], [7, 2]]);
    expect(reluDans(g, E[0]).activeEffects ?? []).toEqual([]);
  });
});

describe('les têtes multiples', () => {
  beforeEach(() => { ouvrir(1, '5e'); devenir(H[0], 'hydre'); });
  const morsure = () => attaqueNaturelle(reluDans(g, H[0]).traits!, 'morsure', g().catalogue)!;
  const tetes = () => reluDans(g, H[0]).traits!.find((t) => t.id === 'tetes-multiples')!.value;
  const perception = () => skillDRBonus(reluDans(g, H[0]), { id: 'perception' }, undefined, g().catalogue);
  const critique = (over: Partial<CriticalResolved> = {}, mortelle = false, localisation: 'tete' | 'corps' = 'tete'): CriticalResolved => ({
    critique: { localisation, rangee: { category: 'critCrbHead', id: `crb-${localisation}-01` } as never, mortelle }, label: 'Essai', ops: [], traumas: [], roll: 1, ...over,
  });
  const blesser = (c: CriticalResolved) => applyCriticalToTarget(reluDans(g, H[0]), c.critique.localisation, 0, [], banc.setState, { get: banc.getState, prerolled: c });

  it('mordent autant de fois que de têtes saines, la première morsure seule se payant', () => {
    expect(gratuitesRestantes(H[0], morsure(), g().catalogue)).toBe(5);
    const prix = () => availableAttacks(g().scene, reluDans(g, H[0]), g().battle!, g().catalogue).find((o) => o.id === 'morsure')?.cost.advantage;
    expect(prix()).toBe(1);
    H[0].freeAttacksThisTurn = { morsure: 1 };
    poserLElan(H[0], 0);
    expect([prix(), gratuitesRestantes(H[0], morsure(), g().catalogue)]).toEqual([0, 4]);
    H[0].freeAttacksThisTurn = { morsure: 5 };
    expect(prix()).toBeUndefined();
  });

  it('un Critique à la tête qui tue ou assomme coûte une tête, jusqu’à la dernière', () => {
    expect(perception()).toBe(2);
    blesser(critique({}, true));
    expect([tetes(), H[0].dead ?? false]).toEqual([4, false]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 2 }] }));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([3, 0]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] }));
    expect([tetes(), pions(H[0], 'hemorragique')]).toEqual([3, 1]);
    blesser(critique({}, true));
    blesser(critique({}, true));
    expect([tetes(), perception(), gratuitesRestantes(reluDans(g, H[0]), morsure(), g().catalogue)]).toEqual([1, 0, 1]);
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 2 }] }));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([1, 2]);
  });

  it('un Critique au corps agit sur la créature entière', () => {
    blesser(critique({ ops: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] }, false, 'corps'));
    expect([tetes(), pions(H[0], 'sonne')]).toEqual([5, 1]);
  });
});

it('les Atouts que la fiche donne à la Morsure arment l’Attaque gratuite', () => {
  ouvrir(1);
  devenir(H[0], 'lion-de-guerre-de-chrace');
  expect(freeAttackWeapon(attaqueNaturelle(H[0].traits!, 'morsure', g().catalogue)!).qualities.map((q) => q.id)).toEqual(['rapide', 'perforante']);
});

describe('la valeur de Test qu’une fiche imprime pour une attaque (TOS 15 l.57, l.157-159)', () => {
  it('se lit à l’attaque seule, sous les effets qui pèsent sur la Capacité de Combat', () => {
    ouvrir(1, '5e');
    devenir(H[0], 'kharibde');
    const valeur = (cle: string) => combatValue(H[0], 'melee', freeAttackWeapon(attaqueNaturelle(H[0].traits!, cle, g().catalogue)!), g().catalogue);
    H[0].characteristics['capacite-de-combat'] = 55;
    expect([valeur('morsure'), valeur('caudale'), combatValue(H[0], 'melee', undefined, g().catalogue)]).toEqual([45, 65, 55]);
    applyOps(H[0], [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }], { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: g().catalogue, defaultDurationRounds: 3 });
    expect([valeur('morsure'), valeur('caudale')]).toEqual([35, 55]);
    devenir(H[0], 'pegase-noir');
    expect(freeAttackWeapon(attaqueNaturelle(H[0].traits!, 'cornes', g().catalogue)!).valeurDeTest).toBe(35);
  });
});

it('la Foulée de l’hydre aide Athlétisme et Discrétion sur ses terrains (TOS 15 l.241)', () => {
  ouvrir(1, '5e');
  devenir(H[0], 'hydre');
  const dr = (id: string, milieux: string[]) => skillDRBonus(H[0], { id }, { milieux: () => milieux }, g().catalogue);
  expect([dr('athletisme', ['montagne']), dr('discretion', ['marais']), dr('athletisme', ['foret'])]).toEqual([1, 1, 0]);
});

describe('la renaissance du phénix (SWC 06 l.85)', () => {
  const mourir = (c: Combatant, d10: number, d100: number) => lesDesA(d10, d100, () => {
    const mort = reluDans(g, c);
    mort.dead = true;
    poserLesBlessures(mort, { ...mort.wounds, current: 0 });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    draineCascade(banc.getState);
  });
  const revenants = () => g().battle!.combatants.filter((c) => c.id === E[0].id && !c.dead);
  const phenix = (adversaires: number) => {
    ouvrir(adversaires);
    devenir(E[0], 'phenix-de-flamme');
    E[0].porteurDeFiche = { ref: 'phenix-de-flamme' };
    E[0].skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 50 - E[0].characteristics.intelligence }];
  };

  it('au DR 2 de l’incantation, revient après 2d10 Rounds avec 1d10 Blessures et 1d10 par DR, et peut renaître encore', () => {
    phenix(2);
    mourir(E[0], 3, 25);
    const [du] = g().battle!.reconstitutions!;
    expect(du.executeAt - g().gameTime).toBe(6 * TIME_COST.combatRound);
    expect(du.respawn?.summon.blessures).toBe(3 * (1 + 3));
    g().avancerLeTemps(5 * TIME_COST.combatRound);
    expect(revenants()).toEqual([]);
    g().avancerLeTemps(TIME_COST.combatRound);
    const [revenu] = revenants();
    expect([revenu.wounds.current, revenu.camp, revenu.traits!.some((t) => t.id === 'renaissance-du-phenix')]).toEqual([12, 'ennemis', true]);
    mourir(revenu, 3, 25);
    expect(g().battle!.reconstitutions).toHaveLength(1);
  });

  it('dernier adversaire, il tient la rencontre ouverte jusqu’à sa renaissance', () => {
    phenix(1);
    mourir(E[0], 3, 25);
    expect([checkBattleOver(banc.getState, banc.setState), g().battle!.over]).toEqual([false, null]);
    g().avancerLeTemps(6 * TIME_COST.combatRound);
    expect([revenants().length, checkBattleOver(banc.getState, banc.setState)]).toEqual([1, false]);
    mourir(revenants()[0], 3, 45);
    expect([checkBattleOver(banc.getState, banc.setState), g().battle!.over?.groupe]).toEqual([true, 'victoire']);
  });

  it('un brasier brûle à sa place jusque-là et met En flammes qui s’y tient', () => {
    phenix(1);
    const place = { ...E[0].pos! };
    mourir(E[0], 3, 25);
    const [feu] = g().battle!.zones!;
    expect(feu).toMatchObject({ duration: { scale: 'rounds', left: 6 }, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } }, perRound: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } } });
    expect(feu.tiles.some((c) => c.x === place.x && c.y === place.y)).toBe(true);
  });

  it('le brasier s’éteint quand il renaît, sans l’enflammer', () => {
    phenix(1);
    mourir(E[0], 1, 25);
    for (let round = 0; round < 2; round++) {
      g().battle!.turn = g().battle!.order.length - 1;
      lesDesA(5, 50, () => { franchirLeTour(banc.getState, banc.setState); draineCascade(banc.getState); });
    }
    const [revenu] = revenants();
    expect([g().battle!.zones, revenu.conditions, revenu.wounds.current]).toEqual([[], [], 4]);
  });

  it('la rencontre gagnée avant l’échéance, il renaît à sa clôture, à sa place d’origine', () => {
    phenix(2);
    E[0].camp = 'groupe';
    const [maitre] = H;
    banc.setState({ possessions: [{ uid: E[0].id, ownerId: maitre.id, nature: 'bete', ref: { id: 'phenix-de-flamme' }, location: { kind: 'avec-son-proprietaire' }, items: [] }] });
    mourir(E[0], 3, 25);
    expect(revenants()).toEqual([]);
    mourir(E[1], 3, 95);
    lesDesA(5, 5, () => { checkBattleOver(banc.getState, banc.setState); draineCascade(banc.getState); });
    const [bete] = g().possessions;
    expect([g().battle!.over?.groupe, bete.uid, bete.nature === 'bete' && bete.blessures, 'destroyed' in bete]).toEqual(['victoire', E[0].id, 12, false]);
  });

  it('sa renaissance ne sort pas de la rencontre', () => {
    phenix(1);
    mourir(E[0], 3, 25);
    expect(g().scheduledEffects).toEqual([]);
  });

  it('sous le DR 2, il périt', () => {
    phenix(2);
    mourir(E[0], 3, 45);
    expect([g().battle!.reconstitutions ?? [], g().battle!.zones ?? []]).toEqual([[], []]);
  });
});

describe('l’IA et la pluie de braises (SWC 06 l.83)', () => {
  it('survole les adversaires alignés, puis répand ses braises sur eux', () => {
    ouvrir(1);
    devenir(E[0], 'phenix-de-flamme');
    H[1].pos = { x: 14, y: 10 };
    E[0].pos = { x: 10, y: 10 };
    H[0].pos = { x: 13, y: 10 };
    banc.setState({ battle: { ...g().battle! } });
    const decision = () => chooseEnemyAction(buildAiInput(reluDans(g, E[0]), g));
    const survol = decision();
    expect(survol.kind).toBe('survol');
    banc.setState({ battle: { ...g().battle!, trajetDuTour: [{ x: 13, y: 10 }, { x: 14, y: 10 }] } });
    expect(decision()).toEqual({ kind: 'attaqueDeZone', attaqueId: 'pluie-de-braises' });
  });
});
