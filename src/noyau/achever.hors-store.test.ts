/** Tuer un Inconscient : qui, avec quelle arme, à quel prix, et ce qu'en fait l'IA. LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.183-185 ; MyEdO/game#2660 */
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade, draineCascadeDifferee, draineEtapes } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { donnerUnTourNeuf, heroDuDuel, ouvrirLeCombat, poser } from './combatDeTest.testkit';
import { buildEncounter } from './monde/encounterAuthoring';
import type { Scene } from './monde/scene';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { COND } from '../engine/etatsNommes';
import { poserLEtat } from '../engine/poseDesEtats';
import { testScene } from '../scenes/scene.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
const g = () => banc.getState();
const vif = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const lame = (id: string): Weapon => ({ uid: `lame-${id}`, label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: [] }) as unknown as Weapon;
const combattant = (id: string, camp: 'groupe' | 'ennemis', x: number, reste: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp, characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
  weapons: [lame(id)], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0,
  pos: { x, y: 5 }, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST, important: true } : {}), ...reste,
}) as unknown as Combatant;
const inconscient = (id: string): void => {
  const c = vif(id);
  poserLesBlessures(c, { ...c.wounds, current: 0 });
  poserLEtat(c, COND.inconscient, 1, g().catalogue, { auteur: null });
};
const achevables = (): string[] => offresDeLActif({ scene: g().scene, active: vif('h'), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g() }).filter((o) => o.actionId === 'achever').map((o) => o.porteurId!);

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true }); });

/** `h` a son tour face à `v`, Inconscient à `x`, et à un adversaire debout au loin. */
function face(x: number, h: Partial<Combatant> = {}, v: Partial<Combatant> = {}): void {
  poser(banc, [combattant('h', 'groupe', 2, h), combattant('v', 'ennemis', x, v), combattant('loin', 'ennemis', 11, { pos: { x: 11, y: 11 } })], 'h');
  banc.setState({ party: [vif('h')], screen: 'campaign' });
  inconscient('v');
}
/** Un arc prêt au tir et ses flèches. */
function archer(): Partial<Combatant> {
  const c = combattant('h', 'groupe', 2, { weapons: [], skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 10 }] });
  const [arc, fleches] = ['arc', 'fleche'].map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, g().catalogue)!);
  poserLInventaire(c, [{ ...arc, equipped: true }, { ...fleches, equipped: true }]);
  c.loadouts = [{ id: 'tir', main: arc.uid }];
  c.activeLoadoutId = 'tir';
  recomputeLoadout(c, g().catalogue);
  return { items: c.items, loadouts: c.loadouts, activeLoadoutId: c.activeLoadoutId, weapons: c.weapons, skills: c.skills };
}

describe('l’offre du coup de grâce', () => {
  it.each<[string, number, Partial<Combatant>, Partial<Combatant>, string[]]>([
    ['au contact, une arme en main', 3, {}, {}, ['v']],
    ['hors de contact', 5, {}, {}, []],
    ['à mains nues', 3, { weapons: [unarmedWeapon()] }, {}, []],
    ['le figurant que la Mort subite laisse Inconscient (LDB 18 l.36, l.46)', 3, {}, { important: false }, ['v']],
    ['le mort', 3, {}, { dead: true }, []],
  ])('%s', (_nom, x, h, v, attendus) => {
    face(x, h, v);
    expect(achevables()).toEqual(attendus);
  });

  it('l’adversaire conscient, et l’allié Inconscient, ne s’achèvent pas', () => {
    poser(banc, [combattant('h', 'groupe', 2), combattant('ami', 'groupe', 1), combattant('e', 'ennemis', 3)], 'h');
    banc.setState({ party: [vif('h')], screen: 'campaign' });
    inconscient('ami');
    expect(achevables()).toEqual([]);
  });

  it('l’arc n’achève à distance que sous Aux Armes (LDB 18 l.36 ; AA 46 l.9)', () => {
    face(8, archer());
    poserLesBlessures(vif('v'), { ...vif('v').wounds, current: 5 });
    expect(achevables()).toEqual([]);
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }));
    expect(achevables()).toEqual(['v']);
    const fleches = () => vif('h').items!.reduce((n, i) => n + (i.kind === 'ammo' ? i.qty ?? 1 : 0), 0);
    const avant = fleches();
    g().achever('v');
    draineEtapes(g);
    expect([vif('v').dead, avant - fleches(), g().battle!.acted]).toEqual([true, 1, true]);
  });

  it('au CRB, il ne naît que de la défense létale (CRB 036 l.185)', () => {
    banc.recomposer(catalogueDuJeu5e());
    face(3);
    expect(achevables()).toEqual([]);
    banc.recomposer(catalogueDuJeu5e({ 'combat-cible-sans-defense-letale': true }));
    expect(achevables()).toEqual(['v']);
  });
});

describe('le coup de grâce', () => {
  it('tue sans jet, prend l’Action, et le journal nomme les deux', () => {
    face(3);
    g().achever('v');
    draineEtapes(g);
    expect([vif('v').dead, vif('v').deces, g().battle!.acted]).toMatchObject([true, { genre: 'coup', assaillantId: 'h' }, true]);
    const log = g().battle!.log.map((e) => JSON.stringify(e.entree));
    expect(log.some((l) => l.includes('"achever"') && l.includes('"id":"h"') && l.includes('"id":"v"'))).toBe(true);
    expect(log.some((l) => l.includes('"sorte":"jet"'))).toBe(false);
  });

  it('un héros à qui il reste du Destin le dépense à la porte (LDB 18 l.40)', () => {
    poser(banc, [combattant('e', 'ennemis', 3), combattant('h', 'groupe', 2, { fate: 1 }), combattant('ami', 'groupe', 1)], 'e');
    banc.setState({ party: [vif('h'), vif('ami')] });
    inconscient('h');
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'ia-acheve': 'toujours' }));
    runEnemyAI(g, banc.setState, 'e');
    expect(g().pendingFateSave?.heroId).toBe('h');
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([vif('h').dead ?? false, vif('h').fate]).toEqual([false, 0]);
  });

  it('le prêtre que son dieu avertit y renonce, ou persiste et le paie', () => {
    const pretre = { talents: [{ talentId: 'beni', spec: 'shallya', times: 1 }] } as Partial<Combatant>;
    face(3, pretre);
    g().achever('v');
    expect([g().pendingCascade?.participants.map((e) => e.kind), vif('v').dead ?? false]).toEqual([['infraction'], false]);
    draineCascadeDifferee(g, () => banc.jusquALaProchaine(), 20, undefined, (e) => (e.kind === 'infraction' ? 'renoncer' : undefined));
    expect([vif('v').dead ?? false, g().battle!.acted, vif('h').sinPoints ?? 0]).toEqual([false, false, 0]);
    g().achever('v');
    draineCascadeDifferee(g, () => banc.jusquALaProchaine(), 20, undefined, (e) => (e.kind === 'infraction' ? 'persister' : undefined));
    expect([vif('v').dead, (vif('h').sinPoints ?? 0) > 0]).toEqual([true, true]);
  });
});

describe('l’IA et la règle `ia-acheve`', () => {
  type Mode = 'jamais' | 'ignore-tant-que-debout' | 'toujours';
  /** `e` a son tour au contact de `h` Inconscient ; `debout` : au contact aussi, `ami` debout. */
  function tour(mode: Mode, debout: boolean): boolean {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'ia-acheve': mode }));
    poser(banc, [combattant('e', 'ennemis', 3), combattant('h', 'groupe', 2, { fate: 0 }), combattant('ami', 'groupe', 4, debout ? {} : { pos: { x: 11, y: 11 }, movement: 0 })], 'e');
    banc.setState({ party: [vif('h'), vif('ami')] });
    inconscient('h');
    if (debout) engage(vif('e'), vif('ami')); else vif('e').movement = 0;
    deDeCombat(50);
    runEnemyAI(g, banc.setState, 'e');
    return !!vif('h').dead;
  }
  it.each<[Mode, boolean, boolean]>([
    ['ignore-tant-que-debout', true, false], ['ignore-tant-que-debout', false, true],
    ['jamais', true, false], ['jamais', false, false],
    ['toujours', true, true], ['toujours', false, true],
  ])('%s, un adversaire debout à frapper : %s, achève : %s', (mode, debout, acheve) => {
    expect(tour(mode, debout)).toBe(acheve);
  });

  it.each([[true, true], [false, false]])('l’IA d’un allié devant un ennemi Inconscient, important : %s, l’achève : %s ; la Mort subite a déjà sorti le figurant (LDB 18 l.46)', (important, acheve) => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'ia-acheve': 'toujours' }));
    poser(banc, [combattant('garde', 'groupe', 2, { movement: 0, aiControlled: true }), combattant('v', 'ennemis', 3, { important }), combattant('loin', 'ennemis', 11, { pos: { x: 11, y: 11 } })], 'garde');
    inconscient('v');
    deDeCombat(50);
    runEnemyAI(g, banc.setState, 'garde');
    expect(!!vif('v').dead).toBe(acheve);
  });

  /** Le héros seul tombe Inconscient au contact d'un ennemi, à la fin de son tour ; `renfort` : un allié attendu au Round 9. */
  function dernierDebout(renfort: boolean): string {
    const base = testScene();
    const garde = buildEncounter({ id: 'garde', enemies: [{ creature: { id: 'mutant' }, pos: { x: 8, y: 3 }, camp: 'groupe' } as never] });
    const scene: Scene = {
      ...base, entities: [...base.entities, ...garde.entities],
      encounters: [{ ...base.encounters[0], ...(renfort ? { auRound: [{ round: 9, flow: { kind: 'effet', effet: { type: 'startCombat', encounter: { id: 'garde' } } } }] } : {}) }, garde.encounter],
    };
    const h = heroDuDuel();
    ouvrirLeCombat(banc, scene, [h], 'enc-mutants');
    const b = g().battle!;
    const e = b.combatants.find((c) => c.camp === 'ennemis')!;
    vif(h.id).pos = { x: 10, y: 10 };
    vif(h.id).fate = 0;
    e.pos = { x: 11, y: 10 };
    e.weapons = [lame('e')];
    b.order = [h.id, e.id];
    b.combatants = b.combatants.filter((c) => c.id === h.id || c.id === e.id);
    donnerUnTourNeuf(banc, h.id);
    inconscient(h.id);
    advanceTurn(g, banc.setState);
    banc.jusquA((s) => !!s.battle?.over || !!s.battle?.combatants.find((c) => c.id === h.id)?.dead, 40);
    draineCascade(g);
    return h.id;
  }
  it('le dernier du groupe tombé, la défaite passe avant l’Action de l’IA', () => {
    const h = dernierDebout(false);
    expect([g().battle?.over?.groupe, !!g().battle?.combatants.find((c) => c.id === h)?.dead]).toEqual(['defaite', false]);
  });
  it('un renfort attendu tient le combat ouvert : l’IA l’achève', () => {
    const h = dernierDebout(true);
    expect(vif(h).dead).toBe(true);
  });
});
