/** Les commandements d'un dieu en jeu : le prêtre averti renonce ou persiste, et son Péché tombe à l'acte accompli.
 *  LDB 40 l.25-31 ; LDB 26-35 ; MDG 11 l.72-74 ; MyEdO/game#7680 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { castCommitZone, runEnemyAI } from './combat/enchainement';
import { tirerLaBordeeDeLIA } from './combat/navireIA';
import { initialNet } from './etat';
import { modalOwnerOf } from './modalArbiter';
import { fenetreDuJeu } from './combatAuto';
import { choisirSansJoueur } from '../hote/rencontre';
import { refusDeLIntention } from './intentionsDeSiege';
import { decidingSeat, intentAllowedFor, withActingSeat } from './netOwnership';
import { siegeDe } from './sieges';
import { ciblePsy } from '../engine/psych/ciblage';
import { poserLElan } from '../engine/elan';
import { drFixe } from '../engine/tests.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { applyShipPostes } from './monde/shipPostes';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ensureDefaultLoadout } from '../engine/items/armesDuPorteur';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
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
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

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
  avanceEtapeCascade(g, undefined, () => cle);
  banc.avancer(1);
}
const frapper = (opts: object = {}) => g().cliquerLeCombattant('e', { confirm: true, ...opts });
/** Mène l'attaque ouverte jusqu'à son application. */
function resoudre(): void {
  banc.avancer(1);
  for (let i = 0; i < 40 && (g().pendingCascade || attaqueEnCours(g())); i++) {
    const attaque = attaqueEnCours(g());
    if (attaque) { if (!attaque.result) lancerLAttaque(g()); g().jetValider('cascade'); } else avanceEtapeCascade(g, () => 30);
    banc.avancer(1);
  }
}

const allie = (p: Partial<Combatant> = {}) => combattant({ id: 'a', pos: { x: 3, y: 3 }, groups: ['elfe'], ...p } as never);
/** Ajoute `autres` au combat de `h` contre `e`. */
const melee = (h: Combatant, e: Combatant, ...autres: Combatant[]) => {
  bataille(h, e);
  const b = g().battle!;
  banc.setState({ battle: { ...b, combatants: [...b.combatants, ...autres], order: [...b.order, ...autres.map((c) => c.id)] } as never });
};
const infractions = () => g().pendingCascade?.participants.filter((s) => s.kind === 'infraction').length ?? 0;

describe('s’en prendre à un sans-défense (LDB 29 l.41 ; LDB 40 l.29)', () => {
  it('le prêtre est averti : le nom du dieu, le commandement et le prix, « Renoncer » par défaut', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    expect(porte()).toMatchObject({ kind: 'infraction', actorId: 'h', defaultChoice: 'renoncer', stakeRule: { category: 'gods', id: 'ranald' } });
    expect(porte()!.options!.map((o) => o.key)).toEqual(['renoncer', 'persister']);
    expect(porte()!.options![1].detail).toBe('Infraction (Ranald) : Frapper une victime sans défense. 3 Points de Péché à l’acte accompli.');
  });

  it('il renonce : ni attaque, ni Péché, ni Action', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    repondre('renoncer');
    expect([g().pendingCascade, attaqueEnCours(g()), vif().sinPoints ?? 0, vif().infractionsConsenties, g().battle!.acted]).toEqual([null, null, 0, undefined, false]);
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

it('le clic d’attaque sur un allié que rien ne pousse à frapper dit pourquoi il ne fait rien', () => {
  bataille(pretre('taal'), combattant({ id: 'e', pos: { x: 3, y: 2 } }));
  frapper();
  expect(g().refus?.raison).toEqual({ motif: 'cibleDeSonCamp', qui: 'e' });
  expect([attaqueEnCours(g()), porte(), g().battle!.acted]).toEqual([null, undefined, false]);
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
    g().jetAnnuler('cascade');
    expect([attaqueEnCours(g()), vif().sinPoints ?? 0]).toEqual([null, 0]);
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
    g().lancerLAttaqueDeZone('hurlement-fantomatique');
    expect([infractions(), vif().advantage]).toEqual([1, 2]);
    repondre('renoncer');
    expect([vif('a').wounds.current, vif().sinPoints ?? 0]).toEqual([20, 0]);
    g().lancerLAttaqueDeZone('hurlement-fantomatique');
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

describe('ceux que le geste atteint (LDB 40 l.29-31)', () => {
  const TIREUR = { ...CARS, 'capacite-de-tir': 60 };
  const arme = (...qualities: object[]) => [{ label: 'Tromblon', type: 'distance', range: 60, damage: { flat: 6, plusBF: false }, qualities, uid: 'b' }] as never;
  const neutre = (p: Partial<Combatant> = {}) => combattant({ id: 'n', kind: 'pnj', pos: { x: 9, y: 3 }, ...p });
  const consentis = () => porte()?.meta?.consentements;
  const violence = (...ids: string[]) => ids.map((id) => `gods/shallya/violence@${id}`);
  const des = (de: number) => poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 100 ? de : min))));
  const rngAvant = battleRng();
  afterEach(() => poserBattleRng(rngAvant));

  it.each([['Explosion', { id: 'a-explosion', value: 5 }], ['Tir de zone', { id: 'tir-de-zone', value: 2 }]])('%s : l’allié et le neutre près de l’ennemi visé passent la porte, une fois', (_nom, qualite) => {
    const alentour = [allie({ pos: { x: 9, y: 2 } }), neutre({ pos: { x: 9, y: 3 } })];
    melee(pretre('shallya', { weapons: arme(qualite), characteristics: TIREUR }), ennemi({ pos: { x: 8, y: 2 } }), ...alentour);
    des(12);
    frapper();
    expect([infractions(), consentis()]).toEqual([1, violence('a', 'n')]);
    repondre('renoncer');
    expect([attaqueEnCours(g()), vif().sinPoints ?? 0]).toEqual([null, 0]);
    frapper();
    repondre('persister');
    resoudre();
    expect([vif('a').wounds.current < 20, vif().sinPoints]).toEqual([true, 2]);
  });

  it('« Dans le tas » : tous ceux du tas passent la porte (LDB 14 l.106)', () => {
    const tas = ['n1', 'n2', 'n3'].map((id, i) => ennemi({ id, pos: { x: 8 + i, y: 3 }, conditions: i ? [] : SURPRIS }));
    melee(pretre('shallya', { weapons: arme(), characteristics: TIREUR }), ennemi({ pos: { x: 8, y: 2 } }), ...tas);
    g().basculerLaPosture('dansLeTas');
    frapper();
    expect([infractions(), consentis()]).toEqual([1, violence('n1')]);
  });

  it('l’arme changée dans la fenêtre d’attaque : le jet juge ceux qu’elle atteint', () => {
    const armes = [...arme() as Combatant['weapons'], ...(arme({ id: 'a-explosion', value: 5 }) as Combatant['weapons']).map((w) => ({ ...w, uid: 'bombe' }))];
    melee(pretre('shallya', { weapons: armes, characteristics: TIREUR }), ennemi({ pos: { x: 8, y: 2 } }), neutre());
    des(12);
    frapper();
    expect([infractions(), !!attaqueEnCours(g())]).toEqual([0, true]);
    g().jetRegler('cascade', 'arme', 'bombe', idDeLAttaque(g()));
    lancerLAttaque(g());
    expect([attaqueEnCours(g())!.result, consentis()]).toEqual([null, violence('n')]);
    repondre('persister');
    expect(attaqueEnCours(g())!.result).toBeTruthy();
  });

  /** Le mortier que sert `h`, prêtre de Shallya, prêt à viser une case à dix cases de là. */
  function auMortier(): void {
    const mortier = hydratePoste({ engin: { id: 'mortier' }, crewIds: ['h'] } as never, idsDeTest('it'));
    const h = pretre('shallya', { pos: { x: 0, y: 0 }, weapons: [], characteristics: { ...CARS, 'capacite-de-tir': 90 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }], items: [itemFromTrappingById('bombe-de-mortier', idsDeTest, undefined, undefined, CAT)!] } as never);
    const tous = [combattant({ id: 'affut', kind: 'ennemi', pos: { x: 0, y: 1 }, weapons: [], postes: [mortier] } as never), h,
      ennemi({ pos: { x: 9, y: 0 } }), allie({ pos: { x: 11, y: 0 }, wounds: blessuresDeBase(60) } as never)];
    applyShipPostes(tous);
    const order = tous.map((c) => c.id);
    banc.setState({
      mode: 'battle', party: [h], scene: emptyScene('siege', 40, 40), gameTime: 10 * MINUTES_PER_DAY, pendingCascade: null,
      battle: { combatants: tous, order, baseOrder: order, turn: 1, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], crewActed: {}, zones: [], over: null } as never,
    });
    des(12);
    g().armerLAttaque('poste');
  }

  it('le pilonnage d’une case : renoncer garde le placeur, persister pèse l’allié sous la bombe (AA 10 l.169)', () => {
    auMortier();
    g().poserLePointDImpact({ x: 10, y: 0 });
    expect([infractions(), consentis()]).toEqual([1, violence('a')]);
    repondre('renoncer');
    expect([!!g().pendingSiegeAim, attaqueEnCours(g())]).toEqual([true, null]);
    g().poserLePointDImpact({ x: 10, y: 0 });
    repondre('persister');
    expect([g().pendingSiegeAim, attaqueEnCours(g())?.center]).toEqual([null, { x: 10, y: 0 }]);
    resoudre();
    expect([vif('a').wounds.current < 60, vif().sinPoints]).toEqual([true, 2]);
  });

  /** L'incantation réussie de `sort` par `h`, prêtre de Shallya, contre `e` et `autres`. */
  function incantation(sort: string, pc: object, e: Combatant, ...autres: Combatant[]): void {
    melee(pretre('shallya', { spells: [sort] } as never), e, ...autres);
    banc.setState({
      battle: { ...g().battle!, action: 'incantation', selectedSpellId: sort } as never,
      pendingCast: { casterId: 'h', targetId: 'h', spellId: sort, missile: false, result: { cast: true, roll: 19, target: 80, sl: drFixe(6), isCritical: false, isFumble: false }, ...pc } as never,
    });
  }

  it('la zone que la Surincantation agrandit autour du lanceur : le neutre qu’elle gagne passe la porte avant tout effet (LDB 47 l.28-31)', () => {
    const lancer = (overcast: object) => {
      incantation('tremblement', { overcast, zone: { center: null, placing: true } }, ennemi({ pos: { x: 9, y: 9 } }), neutre({ pos: { x: 5, y: 2 } }));
      castCommitZone(banc.getState, banc.setState, { x: 2, y: 2 });
    };
    lancer({});
    expect(infractions()).toBe(0);
    banc = ouvrirLeBanc({ catalogue: CAT });
    lancer({ zone: 1 });
    expect([infractions(), consentis(), vif('n').wounds.current]).toEqual([1, violence('n'), 20]);
  });

  it('la cible que la Surincantation ajoute passe la porte à la conclusion', () => {
    incantation('flechette', { targetId: 'e', missile: true, overcast: { cibles: 1 }, extraTargetIds: ['n'] }, ennemi({ pos: { x: 5, y: 2 } }), neutre({ pos: { x: 6, y: 3 } }));
    g().jetValider('incantation');
    expect([infractions(), consentis(), vif('e').wounds.current]).toEqual([1, violence('n'), 20]);
    repondre('persister');
    resoudre();
    expect(vif().sinPoints).toBe(2);
  });

  it.each([['renoncer', ['e', 'e'], 0], ['persister', ['e', 'e2', 'e'], 2]] as const)('la volée : chaque cible désignée passe la porte ; %s', (cle, tirs, peche) => {
    const cat = catalogueAvec({ 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never, { regles: SANS_DEROUTE });
    banc = ouvrirLeBanc({ catalogue: cat });
    const volee = arme({ id: 'volee-fx' });
    melee(pretre('shallya', { weapons: volee, characteristics: TIREUR }), ennemi({ pos: { x: 6, y: 2 }, wounds: blessuresDeBase(90) }), ennemi({ id: 'e2', pos: { x: 6, y: 3 }, conditions: SURPRIS, wounds: blessuresDeBase(90) }));
    poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 10 ? 3 : max === 100 ? 12 : min))));
    const partis = () => g().battle!.log.filter((l) => l.kind === 'tir').map((l) => l.targetId);
    frapper();
    lancerLAttaque(g());
    g().jetValider('cascade');
    let vues = 0;
    draineEtapes(g, 60, undefined, (etape) => {
      if (etape.kind === 'infraction') { vues += 1; return cle; }
      return etape.kind === 'cibleDeLaVolee' ? (vues ? 'e' : 'e2') : undefined;
    });
    expect([vues, partis(), vif().sinPoints ?? 0]).toEqual([1, tirs, peche]);
  });

  it('un tir dévié sur l’allié en mêlée n’est voulu de personne : aucun Péché ; il vaut celui de sa visée (LDB 14 l.116)', () => {
    const tirer = (visee: Partial<Combatant>) => {
      banc = ouvrirLeBanc({ catalogue: CAT });
      melee(pretre('shallya', { weapons: arme(), characteristics: TIREUR }), ennemi({ pos: { x: 8, y: 2 }, ...visee }), allie({ pos: { x: 9, y: 2 } }));
      engage(vif('e'), vif('a'));
      des(55);
      frapper();
      const averti = infractions();
      if (averti) repondre('persister');
      resoudre();
      return [averti, vif('a').wounds.current < 20, vif('e').wounds.current, vif().sinPoints ?? 0];
    };
    expect(tirer({})).toEqual([0, true, 20, 0]);
    expect(tirer({ conditions: SURPRIS })).toEqual([1, true, 20, 2]);
  });

  /** Le navire dont `h`, prêtre de Shallya, sert le canon, face à `e` surpris. */
  function batterie(conditions = SURPRIS): void {
    const canon = { side: 'tribord', item: { uid: 'canon', label: 'Canon moyen', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [{ id: 'recharge', value: 6 }] }, crewIds: ['h'] };
    const navire = combattant({ id: 'ship', kind: 'pnj', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['h'], postes: [canon], pos: { x: 5, y: 5 }, weapons: [] } as never);
    const h = pretre('shallya', { pos: { x: 5, y: 5 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }] } as never);
    melee(h, ennemi({ pos: { x: 9, y: 5 }, conditions }), navire);
    applyShipPostes(g().battle!.combatants, CAT);
    banc.setState({ facing: { ship: 'N' }, pendingShipBattery: null });
  }

  it('l’IA de coque ne lâche pas la bordée d’un servant que son dieu retient (MDG 14 l.128 ; LDB 40 l.25-31)', () => {
    const tirer = (conditions: Combatant['conditions']) => {
      batterie(conditions);
      return [tirerLaBordeeDeLIA(banc.getState, banc.setState, vif('ship'), vif('ship'), 'e'), vif('ship').postes![0].loaded ?? true, vif().sinPoints ?? 0];
    };
    expect([tirer([]), tirer(SURPRIS)]).toEqual([[true, false, 0], [false, true, 0]]);
  });

  it('la bordée du joueur : renoncer garde la pièce chargée ; persister pèse une fois, les tirs partis (MDG 14 l.128)', () => {
    batterie();
    const charge = () => vif('ship').postes![0].loaded ?? true;
    for (const cle of ['renoncer', 'persister'] as const) {
      g().ouvrirLaBordee('ship', 'e');
      expect([infractions(), g().pendingShipBattery, charge()]).toEqual([1, null, true]);
      repondre(cle);
      expect([!!g().pendingShipBattery, vif().sinPoints ?? 0]).toEqual([cle === 'persister', 0]);
    }
    for (const { id, result } of g().pendingShipBattery!.participants) if (!result) g().jetLancer('tirDeBatterie', id);
    g().jetValider('tirDeBatterie');
    resoudre();
    expect([charge(), vif().sinPoints, vif().infractionsConsenties?.length ?? 0, g().pendingShipBattery, g().pendingCascade]).toEqual([false, 2, 0, null, null]);
  });

  it('la bordée d’un servant de deux pièces : celle qu’il ne tient pas passe la porte avec son tir (LDB 40 l.25-31 ; DPG 29 l.40)', () => {
    batterie([]);
    const navire = vif('ship');
    const [canon] = navire.postes!;
    navire.postes = [canon, { ...structuredClone(canon), item: { ...structuredClone(canon.item), uid: 'canon-2' } }];
    applyShipPostes(g().battle!.combatants, CAT);
    g().ouvrirLaBordee('ship', 'e');
    expect([infractions(), consentis()]).toEqual([1, ['gods/shallya/armes']]);
  });

  it('en coop, la bordée se rejoue sous le siège du tireur (MDG 14 l.39)', () => {
    batterie();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { h: 1 }, seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
    withActingSeat(1, () => g().ouvrirLaBordee('ship', 'e'));
    expect([infractions(), g().pendingShipBattery, siegeDe(g(), modalOwnerOf(g())!)]).toEqual([1, null, 1]);
    withActingSeat(1, () => { g().jetRegler('cascade', 'choix', 'persister', porte()!.id); g().jetValider('cascade'); });
    const { ouvrirLaBordee } = g();
    let siege: number | undefined;
    banc.setState({ ouvrirLaBordee: (...args) => { siege = decidingSeat(g()); ouvrirLaBordee(...args); } });
    banc.avancer(1);
    expect([g().pendingShipBattery?.shipId, siege]).toEqual(['ship', 1]);
  });
});

describe('en cadence Rapide (LDB 40 l.29-31)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'rapide' }); });

  it('le joueur qui frappe est averti et choisit', () => {
    bataille(pretre('ranald'), ennemi({ conditions: INCONSCIENT }));
    frapper();
    repondre('renoncer');
    expect([g().battle!.acted, vif().sinPoints ?? 0]).toEqual([false, 0]);
    frapper();
    repondre('persister');
    resoudre();
    expect(vif().sinPoints).toBe(3);
  });

  it('le joueur qui revêt l’armure est averti et choisit', () => {
    const armure = itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, CAT)!;
    banc.setState({ party: [Object.assign(herosDeScenario(idsDeTest, 'pretre'), { talents: beni('taal'), items: [armure], loadouts: [], sinPoints: 0 })], battle: null, pendingCascade: null, scene: testScene() });
    g().equiperLObjet(armure.uid, true);
    repondre('persister');
    expect([!!g().party[0].items![0].equipped, g().party[0].sinPoints]).toEqual([true, 1]);
  });
});

it('sans joueur, en cadence Auto, l’infraction se renonce : la fenêtre se ferme, l’arme reste au sac (LDB 40 l.25-31)', () => {
  banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
  const epee = itemFromTrappingById('epee', idsDeTest, undefined, undefined, CAT)!;
  const h = Object.assign(herosDeScenario(idsDeTest, 'pretre'), { talents: beni('shallya'), items: [epee], loadouts: [{ id: 's', label: 'S' }], activeLoadoutId: 's', sinPoints: 0 });
  banc.setState({ party: [h] as never, battle: null, pendingCascade: null, scene: testScene() });
  g().garnirLaPanoplie(h.id, 's', 'main', epee.uid);
  expect([porte()?.kind, porte()?.defaultChoice]).toEqual(['infraction', undefined]);
  for (let n = 0; n < 4 && g().pendingCascade; n++) {
    const { type, args } = choisirSansJoueur(fenetreDuJeu(g())!, g())!;
    (g()[type as 'jetValider'] as (...a: unknown[]) => void)(...args);
  }
  expect([g().pendingCascade, g().party[0].loadouts![0].main, g().party[0].sinPoints]).toEqual([null, undefined, 0]);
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

  it('l’épée qu’un compagnon donne au prêtre de Shallya reste au sac, sans porte ni Péché', () => {
    const h = aLaFiche('shallya', ['baton-de-combat']);
    const epee = itemFromTrappingById('epee', idsDeTest, undefined, undefined, CAT)!;
    const donneur = Object.assign(herosDeScenario(idsDeTest, 'soldat'), { items: [epee] });
    ensureDefaultLoadout(h, CAT);
    banc.setState({ party: [h, donneur] });
    g().transmettreLObjet(epee.uid, h.id);
    expect([heros().items!.some((i) => i.uid === epee.uid), heros().loadouts!.some((l) => [l.main, l.secondaire].includes(epee.uid)), g().pendingCascade, heros().sinPoints]).toEqual([true, false, null, 0]);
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
