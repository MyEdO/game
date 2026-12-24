/** Les commandements d'un dieu en jeu : le prêtre averti renonce ou persiste, et son Péché tombe à l'acte accompli.
 *  LDB 40 l.25-31 ; LDB 26-35 ; MDG 11 l.72-74 ; MyEdO/game#7680 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { castCommitZone, runEnemyAI } from './combatFlow';
import { initialNet } from './etat';
import { modalOwnerOf } from './modalArbiter';
import { refusDeLIntention } from './intentionsDeSiege';
import { intentAllowedFor, withActingSeat } from './netOwnership';
import { siegeDe } from './sieges';
import { ciblePsy } from '../engine/psych/ciblage';
import { poserLElan } from '../engine/elan';
import { drFixe } from '../engine/tests.testkit';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { commandementsDe, culteDe } from '../engine/magic';
import { createHero } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import { selectionDuLieu } from './merchantFlow';
import { emptyScene } from './monde/scene';
import { fireTurnEndTriggers } from './combat/turnHooks';
import { testScene } from '../scenes/test-fixture';

const CAT = catalogueDuBanc();
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;
const beni = (dieu: string) => [{ talentId: 'beni', spec: dieu, times: 1 }] as Combatant['talents'];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, kind: 'heros', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: ARME, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, ...structuredClone(p),
  }) as Combatant;
}
const pretre = (dieu: string, p: Partial<Combatant> = {}) => combattant({ id: 'h', pos: { x: 2, y: 2 }, talents: beni(dieu), ...p });
const ennemi = (p: Partial<Combatant> = {}) => combattant({ id: 'e', kind: 'ennemi', pos: { x: 3, y: 2 }, groups: ['humain'], ...p } as never);
const INCONSCIENT = [{ id: 'inconscient', value: 1 }] as Combatant['conditions'];
const SURPRIS = [{ id: 'surpris', value: 1 }] as Combatant['conditions'];

/** `h` au tour, face à `e`, au contact s'il y touche, un second adversaire debout au loin. */
function bataille(h: Combatant, e: Combatant): void {
  const loin = ennemi({ id: 'loin', pos: { x: 2, y: 9 } });
  if (Math.abs(h.pos!.x - e.pos!.x) <= 1) engage(h, e);
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('infraction'), pendingCascade: null, gameTime: 10 * MINUTES_PER_DAY,
    battle: { combatants: [h, e, loin], order: [h.id, e.id, loin.id], baseOrder: [h.id, e.id, loin.id], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const g = () => banc.getState();
const vif = (id = 'h') => g().battle!.combatants.find((c) => c.id === id)!;
const porte = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
/** Répond `cle` à la porte ouverte, et laisse le geste se rejouer. */
function repondre(cle: 'renoncer' | 'persister'): void {
  expect(porte()?.kind).toBe('infraction');
  g().jetRegler('cascade', 'choix', cle, porte()!.id);
  g().jetValider('cascade');
  banc.avancer(1);
}
const frapper = (opts: object = {}) => g().cliquerLeCombattant('e', { confirm: true, ...opts });
/** Mène l'attaque ouverte jusqu'à son application. */
function resoudre(): void {
  banc.avancer(1);
  for (let i = 0; i < 40 && (g().pendingCascade || g().pendingAttack); i++) {
    const attaque = g().pendingAttack;
    if (attaque) { if (!attaque.result) g().jetLancer('attaque'); g().jetValider('attaque'); } else avanceEtapeCascade(g, () => 30);
    banc.avancer(1);
  }
}

describe('s’en prendre à un sans-défense (LDB 29 l.41 ; LDB 40 l.29)', () => {
  it('le prêtre est averti : le nom du dieu, le commandement et le prix, « Renoncer » par défaut', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()).toMatchObject({ kind: 'infraction', actorId: 'h', defaultChoice: 'renoncer', stakeRule: { category: 'gods', id: 'ranald' } });
    expect(porte()!.options!.map((o) => o.key)).toEqual(['renoncer', 'persister']);
    expect(porte()!.options![1].detail).toBe('Trahit Ranald (Frapper une victime sans défense) : 3 Points de Péché à l’acte accompli.');
  });

  it('il renonce : ni attaque, ni Péché, ni Action', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    repondre('renoncer');
    expect([g().pendingCascade, g().pendingAttack, vif().sinPoints ?? 0, vif().infractionsConsenties, g().battle!.acted]).toEqual([null, null, 0, undefined, false]);
  });

  it('il persiste : le Péché tombe à l’attaque résolue, une fois, même quand le coup l’achève', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    repondre('persister');
    expect(vif().sinPoints ?? 0, 'rien avant l’acte').toBe(0);
    resoudre();
    expect([vif().sinPoints, vif().infractionsConsenties?.length ?? 0]).toEqual([3, 0]);
  });

  it('un deuxième coup le même jour : ni fenêtre, ni Péché ; le lendemain, la porte se rouvre', () => {
    bataille(pretre('ranald', { actesReconnus: { 'gods/ranald/sans-defense': 10 * MINUTES_PER_DAY } }), ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()?.kind).not.toBe('infraction');
    resoudre();
    expect(vif().sinPoints ?? 0).toBe(0);
    bataille(pretre('ranald', { actesReconnus: { 'gods/ranald/sans-defense': 8 * MINUTES_PER_DAY } }), ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()?.kind).toBe('infraction');
  });
});

it('sous la mise à mort d’office d’un Inconscient (LDB 16 l.113), le Péché tombe avec le coup', () => {
  reglerLaPartie('combat-cible-inconsciente', 'mort-auto');
  bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
  frapper();
  repondre('persister');
  resoudre();
  expect([vif('e').dead, vif().sinPoints]).toEqual([true, 3]);
  retablirLaPartie('combat-cible-inconsciente');
});

describe('s’en prendre à qui ne se défend pas', () => {
  it('un Surpris n’est pas une menace : 2 Péchés, payés quoique le coup lui ôte sa Surprise', () => {
    bataille(pretre('verena'), ennemi({ conditions: SURPRIS }));
    frapper();
    repondre('persister');
    resoudre();
    expect(vif().sinPoints).toBe(2);
  });

  it('contre un ennemi éveillé, il est en légitime défense : aucune fenêtre', () => {
    bataille(pretre('ranald'), ennemi());
    frapper();
    expect(porte()?.kind).not.toBe('infraction');
    resoudre();
    expect([vif().sinPoints ?? 0, vif().actesReconnus]).toEqual([0, undefined]);
  });

  it('Sigmar interdit de s’en prendre à un Nain, fût-ce un ennemi éveillé (LDB 32 l.26)', () => {
    bataille(pretre('sigmar'), ennemi({ groups: ['nain'] } as never));
    frapper();
    repondre('persister');
    resoudre();
    expect(vif().sinPoints).toBe(2);
  });

  it('un héros sans dieu : aucune fenêtre', () => {
    bataille(combattant({ id: 'h', pos: { x: 2, y: 2 } }), ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()?.kind).not.toBe('infraction');
  });

  it('le prêtre excommunié, son Talent suspendu, reste averti (LDB 40 l.86)', () => {
    const h = pretre('ranald', { sinPoints: 9, suspendedTalents: ['beni'] } as never);
    expect(culteDe(h, CAT)).toBe('ranald');
    bataille(h, ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()?.kind).toBe('infraction');
  });
});

describe('le consentement', () => {
  it('une charge annulée après avoir persisté ne coûte rien, et la fin du tour l’efface', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT, pos: { x: 6, y: 2 } }));
    frapper({ intentionId: 'charge' });
    repondre('persister');
    banc.avancer(2000);
    expect(vif().infractionsConsenties).toEqual(['gods/ranald/sans-defense@e']);
    g().jetAnnuler('attaque');
    expect([g().pendingAttack, vif().sinPoints ?? 0]).toEqual([null, 0]);
    fireTurnEndTriggers(banc.getState, banc.setState, vif());
    expect(vif().infractionsConsenties).toBeUndefined();
  });

  it('en cadence auto, l’IA ne consent jamais : ni fenêtre, ni Péché, et son tour s’achève', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => !s.battle || !!s.battle.over || s.battle.turn !== 0 || s.battle.acted);
    banc.abandonner();
    expect(g().pendingCascade?.participants.some((s) => s.kind === 'infraction') ?? false).toBe(false);
    expect((g().battle ? vif() : g().party[0]).sinPoints ?? 0).toBe(0);
  });

  it('en cadence auto, une cible permise passe avant l’interdite, plus proche', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    bataille(pretre('sigmar'), ennemi({ groups: ['nain'], pos: { x: 4, y: 2 } } as never));
    banc.setState((s) => ({ gameTime: s.gameTime + MINUTES_PER_DAY / 2 }));
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => !s.battle || !!s.battle.over || s.battle.turn !== 0 || s.battle.acted);
    banc.abandonner();
    expect(vif().meleeThisRound ?? [], 'le Nain épargné').not.toContain('e');
    expect(vif().pos!.y, 'il va vers l’autre').toBeGreaterThan(2);
  });
});

describe('le sort', () => {
  const lancer = (sort: string, e: Combatant) => {
    bataille(pretre('ranald', { spells: [sort], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 60 }] } as never), e);
    banc.setState({ battle: { ...g().battle!, action: 'incantation', selectedSpellId: sort } as never });
    g().cliquerLeCombattant('e', { confirm: true });
  };
  it('un sort hostile sur un Inconscient passe la porte ; un sort bienfaisant jamais', () => {
    const [hostile, bienfait] = ['flechette', 'benediction-de-guerison'];
    lancer(hostile, ennemi({ conditions: INCONSCIENT }));
    expect(porte()?.kind).toBe('infraction');
    banc = ouvrirLeBanc({ catalogue: CAT });
    lancer(bienfait, ennemi({ conditions: INCONSCIENT }));
    expect(porte()?.kind).not.toBe('infraction');
  });
});

describe('l’allié et la zone', () => {
  const allie = (p: Partial<Combatant> = {}) => combattant({ id: 'a', pos: { x: 3, y: 3 }, groups: ['elfe'], ...p } as never);
  /** Ajoute `autres` au combat de `h` contre `e`. */
  const melee = (h: Combatant, e: Combatant, ...autres: Combatant[]) => {
    bataille(h, e);
    const b = g().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, ...autres], order: [...b.order, ...autres.map((c) => c.id)] } as never });
  };
  const infractions = () => g().pendingCascade?.participants.filter((s) => s.kind === 'infraction').length ?? 0;

  it('Shallya : frapper un allié éveillé n’est pas se défendre (LDB 31 l.36)', () => {
    melee(pretre('shallya', { psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }] as never }), ennemi({ pos: { x: 8, y: 2 } }), allie());
    g().cliquerLeCombattant('a', { confirm: true });
    repondre('persister');
    expect(vif().infractionsConsenties).toEqual(['gods/shallya/violence@a']);
  });

  it('un Souffle juge tous ceux qu’il atteint, en une fenêtre, et ne pèse qu’une fois (LDB 85 l.318)', () => {
    melee(pretre('shallya', { traits: [{ id: 'souffle', value: 5, arg: 'feu' }] as never }), ennemi({ pos: { x: 5, y: 2 } }),
      combattant({ id: 'n1', kind: 'pnj', pos: { x: 6, y: 2 } }), combattant({ id: 'n2', kind: 'pnj', pos: { x: 5, y: 3 } }));
    poserLElan(vif(), 2);
    g().armerLAttaque('souffle');
    frapper();
    expect([infractions(), porte()?.meta?.consentements]).toEqual([1, ['gods/shallya/violence@n1', 'gods/shallya/violence@n2']]);
    repondre('persister');
    expect(infractions()).toBe(0);
    resoudre();
    expect(vif().sinPoints).toBe(2);
  });

  it('le Hurlement atteint l’allié d’à côté : la porte le retient avant qu’il parte (LDB 85 l.170)', () => {
    melee(pretre('shallya', { traits: [{ id: 'hurlement-fantomatique' }] as never }), ennemi(), allie());
    poserLElan(vif(), 2);
    g().lancerLAttaqueDeZone('hurlement');
    expect([infractions(), vif().advantage]).toEqual([1, 2]);
    repondre('renoncer');
    expect([vif('a').wounds.current, vif().sinPoints ?? 0]).toEqual([20, 0]);
    g().lancerLAttaqueDeZone('hurlement');
    repondre('persister');
    resoudre();
    expect([vif('a').wounds.current < 20, vif().sinPoints]).toEqual([true, 2]);
  });

  it('un sort de zone sur un allié et un ennemi : une fenêtre, un Péché (LDB 47 l.28)', () => {
    melee(pretre('shallya', { spells: ['explosion'] } as never), ennemi({ pos: { x: 6, y: 5 }, conditions: SURPRIS }), allie({ pos: { x: 5, y: 5 } }));
    banc.setState({
      battle: { ...g().battle!, action: 'incantation', selectedSpellId: 'explosion' } as never,
      pendingCast: { casterId: 'h', targetId: 'h', spellId: 'explosion', missile: false, zone: { center: null, placing: true },
        result: { cast: true, roll: 11, target: 80, sl: drFixe(4), isCritical: false, isFumble: false } } as never,
    });
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 5 });
    expect([infractions(), porte()?.meta?.consentements]).toEqual([1, ['gods/shallya/violence@e', 'gods/shallya/violence@a']]);
    repondre('persister');
    resoudre();
    expect([infractions(), vif().sinPoints]).toEqual([0, 2]);
  });
});

describe('qui reçoit le choix', () => {
  it('le compagnon prêtre que tient le joueur est averti comme un héros', () => {
    bataille(pretre('ranald', { patron: 'maitre', porteurDeFiche: FICHE_DE_TEST } as never), ennemi({ conditions: INCONSCIENT }));
    banc.setState((s) => ({ party: [combattant({ id: 'maitre' }), ...s.party] }));
    frapper();
    repondre('persister');
    resoudre();
    expect(vif().sinPoints).toBe(3);
  });

  it('en coop, seul le siège qui tient le prêtre reçoit le choix', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { h: 1 }, seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
    withActingSeat(1, () => frapper());
    expect([porte()?.kind, siegeDe(g(), modalOwnerOf(g())!)]).toEqual(['infraction', 1]);
    const choix = { type: 'jetRegler', args: ['cascade', 'choix', 'persister', porte()!.id] };
    expect(refusDeLIntention(g(), choix), 'l’hôte ne choisit pas pour lui').toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
    expect([intentAllowedFor(g(), 0, choix.type, choix.args), intentAllowedFor(g(), 1, choix.type, choix.args)]).toEqual([false, true]);
  });
});

describe('hors combat', () => {
  /** Le prêtre de `dieu` seul dans le groupe, `ids` dans ses affaires. */
  function aLaFiche(dieu: string, ids: string[], p: Partial<Combatant> = {}): Combatant {
    const items = ids.map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!);
    const h = Object.assign(herosDeScenario(idsDeTest, 'pretre'), { talents: beni(dieu), items, loadouts: [], sinPoints: 0, ...p });
    banc.setState({ party: [h], battle: null, pendingCascade: null, scene: testScene(), gameTime: 10 * MINUTES_PER_DAY });
    return h;
  }
  const heros = () => g().party[0];
  const armure = () => heros().items!.find((i) => i.subType === 'plate' || i.subType === 'mailles')!;

  it('Taal : porter une armure de métal, 1 Péché une fois portée ; renoncer la laisse au sac', () => {
    aLaFiche('taal', ['chemise-de-mailles']);
    g().equiperLObjet(armure().uid, true);
    repondre('renoncer');
    expect([!!armure().equipped, heros().sinPoints]).toEqual([false, 0]);
    g().equiperLObjet(armure().uid, true);
    repondre('persister');
    expect([!!armure().equipped, heros().sinPoints, heros().infractionsConsenties]).toEqual([true, 1, undefined]);
  });

  it('Shallya : prendre une épée en main, 2 Péchés ; un bâton, rien', () => {
    const h = aLaFiche('shallya', ['epee', 'baton-de-combat'], { loadouts: [{ id: 's', label: 'S' }], activeLoadoutId: 's' } as never);
    const [epee, baton] = h.items!;
    g().garnirLaPanoplie(h.id, 's', 'main', baton.uid);
    expect([g().pendingCascade, heros().loadouts![0].main, heros().sinPoints]).toEqual([null, baton.uid, 0]);
    g().garnirLaPanoplie(h.id, 's', 'main', epee.uid);
    repondre('persister');
    expect([heros().loadouts![0].main, heros().sinPoints]).toEqual([epee.uid, 2]);
  });

  const auNiveauDeForce = () => {
    const carriere = CAT['careerLevels.json'].find((n) => n.level === 1 && n.characteristics?.some((c) => c === 'force') && n.characteristics.length > 1)!;
    aLaFiche('stromfels', [], { career: carriere.career!.id, careerLevel: 1, xp: 1000, charAdvances: {} } as never);
    return carriere.characteristics!.find((c) => c !== 'force')!;
  };

  it('Stromfels : augmenter une autre Caractéristique avant la Force, 1 Péché ; la Force, rien (MDG 11 l.72-74)', () => {
    const autre = auNiveauDeForce();
    g().acheterLaCaracteristique(heros().id, 'force');
    expect([g().pendingCascade, heros().sinPoints]).toEqual([null, 0]);
    g().acheterLaCaracteristique(heros().id, autre);
    repondre('persister');
    expect(heros().sinPoints).toBe(1);
  });

  it('le plan délégué n’augmente pas la Caractéristique que le dieu interdit', () => {
    const autre = auNiveauDeForce();
    const achete = selectionDuLieu(g(), heros().id);
    expect([achete({ genre: 'carac', id: autre }), achete({ genre: 'carac', id: 'force' })]).toEqual([false, true]);
  });
});

it('l’Activité que le dieu réprouve : renoncer ne la prend pas, persister vaut son Péché une fois accomplie (LDB 31 l.38)', () => {
  const lui = { ...withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'voleur', label: 'Lui', seed: 7628 }), fromBrass(100000), idsDeTest), id: 'lui', talents: beni('shallya') };
  const b = ouvrirLeBanc({ catalogue: CAT, graine: 7, desFixes: true, etat: { party: [lui], screen: 'interlude', bank: [] } });
  b.actions.ouvrirLInterlude(1);
  tirerSansEffet(b.getState);
  const [heros, prises] = [() => b.getState().party[0], () => b.getState().interlude!.perHero.lui.activitesPrises ?? []];
  const repond = (cle: string) => {
    const p = b.getState().pendingCascade!;
    expect(p.participants[p.cursor].kind).toBe('infraction');
    b.getState().jetRegler('cascade', 'choix', cle, p.participants[p.cursor].id);
    b.getState().jetValider('cascade');
    b.avancer(1);
  };
  pratiquer(b.getState, 'lui', 'tripot', { montant: 240 });
  repond('renoncer');
  expect([heros().sinPoints ?? 0, prises()]).toEqual([0, []]);
  b.getState().fenetreChoisir('interlude', 'pratiquer', true, 'lui');
  repond('persister');
  expect([heros().sinPoints, prises(), heros().infractionsConsenties?.length ?? 0]).toEqual([1, ['tripot'], 0]);
});

it('au cœur 5e, Ulric n’écarte plus que la poudre (CRB 060 l.41)', () => {
  const groupes = (cat: typeof CAT) => commandementsDe('ulric', cat).find((k) => k.id === 'armes-indignes')!.objets!;
  expect(groupes(CAT).groupes).toContain('arbalete');
  expect(groupes(catalogueDuJeu5e())).toEqual({ groupes: ['poudre-noire'] });
});
