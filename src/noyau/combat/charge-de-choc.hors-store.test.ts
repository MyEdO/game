/** La Charge de la Cavalerie de choc, sous les deux cœurs. AA 68 l.20-27 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { testScene } from '../../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../../scenes/test-scenarios/_heros';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import type { SizeCategory } from '../../engine/size';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stacks } from '../../engine/pionsDEtat';
import { poserLEtat } from '../../engine/poseDesEtats';
import { bonus, bonusDeForce, effectiveChar, poserLesBlessures } from '../../engine/characteristics';
import { echelleDe } from '../../geometry/grid';
import { cleDeTour } from '../etatDeBataille';
import { armerLaSuite } from './tourDeLIA';
import { attackPlan } from './resolution';
import { budgetDeCharge } from './deplacement';
import { ouvrirLaChargeDeChoc } from './chargeDeChoc';
import { spawnEnemy } from '../monde/spawn';
import { mountUp } from '../mount';
import { seedBattleRng } from '../battleRng';
import { avanceEtapeCascade, type ChoisitCle, type PoseDe } from '../cascade.testkit';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import { bus, EVT, type ChargeDeDeplacement } from '../bus';
import type { CascadeStep } from '../pendings/cascade';
import { sourceDeLaGraine } from '../rollSeam';
import { jouerLaDefense } from '../defenseReactive.testkit';
import { defenseEnCours } from './oppositionDuCoup';
import { attaqueEnCours } from './attaqueEnCours';
import { COND } from '../../engine/etatsNommes';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const DEPART = { x: 4, y: 8 };

describe.each(COEURS)('La Charge de la Cavalerie de choc, au cœur %s', (coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  let deplacements: ChargeDeDeplacement[];
  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
    deplacements = [];
    return bus.on(EVT.ANIM_MOVE, (p) => void deplacements.push(p));
  });

  const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

  /** Un cavalier à son tour en `DEPART`, un couloir de deux cases vers `cible`, et les corps `passage` posés dedans. */
  function charge({ choc = true, passage = [{ id: 'a', x: 7, y: 8 }], cible = { x: 11, y: 8 }, taille = 'moyenne', agi = [], destin = 0 }: {
    choc?: boolean; passage?: { id: string; x: number; y: number; taille?: SizeCategory; camp?: Combatant['camp'] }[]; cible?: { x: number; y: number }; taille?: SizeCategory; agi?: string[]; destin?: number;
  } = {}) {
    const cavalier = tousLesHerosDeScenario(idsDeTest)[0];
    cavalier.pos = { ...DEPART };
    cavalier.weapons = [EPEE];
    cavalier.talents = [];
    cavalier.fate = destin;
    const monture = spawnEnemy({ ref: 'destrier-cheval-de-guerre-lourd' }, 'monture', DEPART, sourceDeLaGraine, undefined, cat);
    monture.camp = 'groupe';
    monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, { id: 'dresse-guerre' }, ...(choc ? [{ id: 'dresse-cavalerie-de-choc' }] : [])];
    const pieton = (id: string, p: { x: number; y: number }, size: SizeCategory, camp: Combatant['camp'] = 'ennemis') => {
      const c = spawnEnemy({ ref: 'humain' }, id, { x: p.x, y: p.y }, sourceDeLaGraine, undefined, cat);
      c.camp = camp;
      c.size = size;
      c.traits = [{ id: 'taille', arg: size }];
      c.weapons = [];
      c.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
      return c;
    };
    const corps = passage.map((p) => pieton(p.id, p, p.taille ?? 'moyenne', p.camp));
    const visee = pieton('cible', cible, taille);
    const combatants = [cavalier, monture, ...corps, visee];
    const order = [...agi, cavalier.id, ...combatants.filter((c) => c !== cavalier && c !== monture && !agi.includes(c.id)).map((c) => c.id)];
    const scene = testScene();
    const { w } = scene.dimensions;
    scene.layers[0].tiles = scene.layers[0].tiles.map((t, i) => { const y = Math.floor(i / w); return y === 8 || y === 9 ? t : 'mur'; }) as never;
    banc.setState({
      scene, party: [cavalier],
      battle: {
        combatants, order, baseOrder: [...order], turn: agi.length, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
    mountUp(vif(cavalier.id), vif('monture'), [], cat);
    deplacements = [];
    return cavalier.id;
  }
  const cliquer = () => { cliquerSurLeCombattant(banc.getState, 'cible', { confirm: true, intentionId: 'charge' }); };
  const jouer = (choisir?: ChoisitCle, poser?: PoseDe): CascadeStep[] => {
    const vues: CascadeStep[] = [];
    for (let i = 0; i < 60; i++) {
      banc.reprendreLesEnAttente();
      const { pendingCascade: p } = banc.getState();
      const attaque = attaqueEnCours(banc.getState());
      if (attaque?.targetId === 'cible' || attaque?.fromCharge) break;
      if (defenseEnCours(banc.getState())) { jouerLaDefense(banc.getState); continue; }
      const cur = p?.participants[p.cursor];
      if (!cur) continue;
      vues.push(cur);
      avanceEtapeCascade(banc.getState, poser, choisir);
    }
    return vues;
  };

  /** Les étapes jouées jusqu'à la frappe du cavalier, et la frappe. */
  const charger = (choisir?: ChoisitCle, poser?: PoseDe) => {
    cliquer();
    const etapes = jouer(choisir, poser);
    return { etapes, frappe: attaqueEnCours(banc.getState()) };
  };
  const pertes = (id: string) => vif(id).wounds.max - vif(id).wounds.current;
  const troncons = () => deplacements.filter((d) => d.id === 'monture').map((d) => d.path[d.path.length - 1].x);
  const rate = (id: string) => { vif(id).characteristics.agilite = -100; };
  const esquive = (id: string) => { vif(id).characteristics.agilite = 300; };
  /** Le couple, ses Mouvements réglés pour que sa Charge porte à `cases` cases. */
  const porter = (id: string, cases: number) => {
    for (let m = 1; m < 20; m++) {
      vif('monture').movement = m;
      if (budgetDeCharge(banc.getState().battle!, vif(id), null, echelleDe(banc.getState().scene), cat) >= cases) return budgetDeCharge(banc.getState().battle!, vif(id), null, echelleDe(banc.getState().scene), cat);
    }
    throw new Error('aucun Mouvement ne porte si loin');
  };

  it('la créature qui rate son Esquive subit 4 + Bonus de Force de la monture, et la Charge frappe sa cible (AA 68 l.23)', () => {
    const id = charge();
    rate('a');
    const { frappe } = charger();
    expect(pertes('a')).toBe(4 + bonusDeForce(vif('monture'), cat) - bonus(effectiveChar(vif('a'), 'endurance', cat)));
    expect(frappe).toMatchObject({ attackerId: id, targetId: 'cible', fromCharge: true });
    expect(vif(id)).toMatchObject({ pos: { x: 9, y: 8 }, chargedThisTurn: true });
    expect(vif('monture').pos).toMatchObject({ x: 9, y: 8 });
  });

  it.each<[string, string, [number, boolean, number]]>([['héros', 'renoncer', [1, false, 0]], ['héros', 'persister', [1, true, 2]], ['machine', '', [0, false, 0]]])('renverser une protégée est l’acte du cavalier : %s, %s (LDB 40 l.25-31)', (qui, choix, attendu) => {
    const id = charge();
    vif(id).talents = [{ talentId: 'beni', spec: 'sigmar', times: 1 }] as never;
    vif('a').groups = ['nain'];
    rate('a');
    const portes = (etapes: CascadeStep[]) => etapes.filter((e) => e.kind === 'infraction').length;
    if (qui === 'machine') {
      const { battle, party } = banc.getState();
      for (const c of battle!.combatants) c.camp = c.camp === 'groupe' ? 'ennemis' : 'groupe';
      banc.setState({ party: battle!.combatants.filter((c) => c.camp === 'groupe' && !party.includes(c)) });
      expect(ouvrirLaChargeDeChoc(banc.getState, banc.setState, vif(id), vif('cible'), Array.from({ length: 6 }, (_, i) => ({ x: 4 + i, y: 8 })), {} as never)).toBe(true);
    } else cliquer();
    const etapes = jouer((e) => (e.kind === 'infraction' ? choix : e.kind === 'chargeDeChoc' ? 'renverser' : undefined));
    expect([portes(etapes), pertes('a') > 0, vif(id).sinPoints ?? 0]).toEqual(attendu);
    if (qui === 'héros') expect([attaqueEnCours(banc.getState())?.targetId, vif(id).pos]).toMatchObject(['cible', { x: 9, y: 8 }]);
  });

  it('qui craint la monture teste son Calme au départ de la Charge, avant d’être renversé ou frappé (LDB 21 l.27 ; CRB 041 l.23-25)', () => {
    charge();
    esquive('a');
    for (const id of ['a', 'cible']) {
      vif(id).psychState = [{ type: 'peur', sourceId: 'monture', indice: 2, calmeDR: 0 }];
      vif(id).characteristics['force-mentale'] = 1;
    }
    cliquer();
    expect(['a', 'cible'].map((id) => stacks(vif(id), COND.brise)), 'aucun corps n’a encore bougé').toEqual(coeur === '4e' ? [1, 1] : [0, 0]);
    expect(troncons()).toEqual([]);
    expect(jouer().filter((e) => e.kind === 'testDeclencheEnBande')).toEqual([]);
  });

  it('l’Esquive est Intermédiaire et, réussie, épargne les Dégâts sans ralentir (l.86)', () => {
    const id = charge();
    esquive('a');
    charger();
    expect(pertes('a')).toBe(0);
    expect(JSON.stringify(banc.getState().battle!.log)).toContain('"difficulte":"intermediaire","precision":{"entite":{"kind":"regle","id":"cavalerie-de-choc"}');
    expect(vif(id).pos).toMatchObject({ x: 9, y: 8 });
  });

  it('chaque créature du passage est renversée une fois, dans l’ordre (l.86)', () => {
    charge({ passage: [{ id: 'a', x: 7, y: 8 }, { id: 'b', x: 9, y: 9 }], cible: { x: 13, y: 8 } });
    porter(banc.getState().party[0].id, 9);
    rate('a');
    rate('b');
    const { frappe } = charger();
    expect([pertes('a') > 0, pertes('b') > 0]).toEqual([true, true]);
    expect(troncons()).toEqual([5, 7, 11]);
    expect(frappe).toMatchObject({ targetId: 'cible' });
  });

  it('la créature blessée retire 2 mètres au Mouvement : la Charge s’arrête avant sa cible, l’Action dépensée (l.88 ; LDB 15 l.35)', () => {
    const id = charge({ cible: { x: 20, y: 8 } });
    const portee = porter(id, 5);
    vif('cible').pos = { x: DEPART.x + portee + 2, y: 8 };
    rate('a');
    const { frappe } = charger();
    expect(frappe).toBeNull();
    expect(vif(id)).toMatchObject({ pos: { x: DEPART.x + portee - 1 }, chargedThisTurn: true });
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().battle!.movementUsed).toBeGreaterThan(0);
  });

  it('l’Esquive ratée ralentit même quand l’armure absorbe tous les Dégâts (AA 68 l.23-25)', () => {
    const id = charge({ cible: { x: 20, y: 8 } });
    const portee = porter(id, 5);
    vif('cible').pos = { x: DEPART.x + portee + 2, y: 8 };
    rate('a');
    vif('a').armour = { tete: 30, brasG: 30, brasD: 30, corps: 30, jambeG: 30, jambeD: 30 };
    vif('a').characteristics.endurance = 300;
    expect(charger().frappe).toBeNull();
    expect(pertes('a')).toBe(0);
    expect(vif(id).pos).toMatchObject({ x: DEPART.x + portee - 1 });
  });

  it('l’Esquive réussie laisse la même Charge atteindre sa cible', () => {
    const id = charge({ cible: { x: 20, y: 8 } });
    vif('cible').pos = { x: DEPART.x + porter(id, 5) + 2, y: 8 };
    esquive('a');
    expect(charger().frappe).toMatchObject({ targetId: 'cible' });
  });

  it('arrêtée, elle se résout contre une créature à l’Allonge, au choix du joueur s’il y en a plusieurs (AA 68 l.25)', () => {
    const monter = (deux: boolean) => {
      const id = charge({ cible: { x: 20, y: 8 }, passage: [{ id: 'a', x: 7, y: 8 }, { id: 'b', x: 20, y: 9 }, ...(deux ? [{ id: 'c', x: 21, y: 9 }] : [])] });
      const portee = porter(id, 6);
      vif('cible').pos = { x: DEPART.x + portee + 2, y: 8 };
      vif('b').pos = { x: DEPART.x + portee + 1, y: 9 };
      if (deux) vif('c').pos = { x: DEPART.x + portee + 1, y: 8 };
      rate('a');
    };
    monter(false);
    expect(charger().frappe).toMatchObject({ targetId: 'b', fromCharge: true });
    banc.setState({ pendingCascade: null });
    monter(true);
    const { etapes, frappe } = charger((e) => (e.kind === 'cibleDeLaCharge' ? 'c' : undefined));
    expect(etapes.find((e) => e.kind === 'cibleDeLaCharge')?.options?.map((o) => o.key)).toEqual(['b', 'c']);
    expect(frappe).toMatchObject({ targetId: 'c' });
    const cavalier = banc.getState().party[0].id;
    expect([...vif(cavalier).engagedWith!].sort(), 'toutes les créatures à l’Allonge').toEqual(['b', 'c']);
  });

  it('« Les écarter » passe sans Test ni ralentissement', () => {
    charge();
    rate('a');
    const { etapes, frappe } = charger((e) => (e.kind === 'chargeDeChoc' ? 'ecarter' : undefined));
    expect(etapes.map((e) => e.kind)).toEqual(['chargeDeChoc']);
    expect([pertes('a'), frappe?.targetId]).toEqual([0, 'cible']);
  });

  it.each([
    ['la monture n’a pas le Trait', { choc: false }],
    ['personne n’est sur le passage', { passage: [] }],
    ['la créature est un allié', { passage: [{ id: 'a', x: 7, y: 8, camp: 'groupe' as const }] }],
  ])('Charge ordinaire quand %s', (_n, o) => {
    charge(o);
    expect(charger().etapes).toEqual([]);
    expect(attaqueEnCours(banc.getState())).toMatchObject({ targetId: 'cible', fromCharge: true });
    expect(attaqueEnCours(banc.getState())).toBeTruthy();
  });

  it('une créature de la Taille de la monture arrête sa progression (AA 68 l.25)', () => {
    const id = charge({ passage: [{ id: 'a', x: 7, y: 8, taille: 'grande' }] });
    const plan = attackPlan(banc.getState, vif(id), vif('cible'));
    expect(plan.kind).toBe('bloque');
    expect(attackPlan(banc.getState, vif(id), vif('a')).kind).not.toBe('bloque');
  });

  it('l’IA qui mène un tel couple renverse et frappe au bout, puis son tour s’achève', () => {
    const id = charge({ passage: [{ id: 'a', x: 7, y: 8, camp: 'groupe' }] });
    for (const c of [vif(id), vif('monture')]) c.camp = 'ennemis';
    vif('cible').camp = 'groupe';
    vif('a').aiControlled = true;
    vif('cible').aiControlled = true;
    rate('a');
    banc.setState({ party: [] });
    banc.getState().battle!.tourEnCours = { cle: cleDeTour(banc.getState().battle!, id), decide: true, armements: 0 };
    armerLaSuite(banc.getState, banc.setState, vif(id), { kind: 'frappe', cibleId: 'cible', charge: true }, 0);
    for (let i = 0; i < 40 && banc.getState().battle!.turn === 0; i++) {
      banc.reprendreLesEnAttente();
      if (banc.getState().pendingCascade) avanceEtapeCascade(banc.getState);
    }
    expect(banc.getState().battle!.turn).not.toBe(0);
    expect(vif(id).pos!.x).toBeGreaterThanOrEqual(9);
    expect(pertes('a')).toBeGreaterThan(0);
    expect(JSON.stringify(banc.getState().battle!.log)).toContain('"sorte":"coup"');
  });

  describe('la créature armée qui n’a pas agi peut frapper au lieu d’esquiver (AA 68 l.27)', () => {
    const armer = (id: string, cc: number) => { vif(id).weapons = [{ ...EPEE, uid: `epee-${id}` }]; vif(id).characteristics['capacite-de-combat'] = cc; };
    const attaques = (id: string) => vif(id).freeAttacksThisRound?.['cavalerie-de-choc'] ?? 0;

    it('l’IA frappe quand son arme vaut mieux que son Esquive, puis subit les Dégâts, son Action gardée', () => {
      charge();
      rate('a');
      armer('a', 60);
      const { frappe } = charger();
      expect(attaques('a')).toBe(1);
      expect(pertes('a')).toBeGreaterThan(0);
      expect(frappe).toMatchObject({ targetId: 'cible' });
    });

    it('la Charge attend le Destin que la riposte ouvre avant ses Dégâts (CRB 025 l.25)', () => {
      charge({ destin: 1 });
      rate('a');
      armer('a', 60);
      charger();
      expect(banc.getState().pendingFateSave?.source ?? null).toBe(coeur === '5e' ? 'avantLesDegats' : null);
      if (coeur === '4e') return;
      expect(pertes('a')).toBe(0);
      banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
      jouer();
      expect(pertes('a')).toBeGreaterThan(0);
    });

    it.each([
      ['son Esquive vaut mieux', {}, () => { esquive('a'); armer('a', 60); }],
      ['elle a déjà agi ce Round', { agi: ['a'] }, () => { rate('a'); armer('a', 60); }],
      ['elle n’a rien en main', {}, () => rate('a')],
      ['elle ne peut agir', {}, () => { rate('a'); armer('a', 60); poserLEtat(vif('a'), 'surpris', 1, cat); }],
    ] as const)('elle esquive quand %s', (_n, o, regler) => {
      charge({ ...o, agi: [...('agi' in o ? o.agi : [])] });
      regler();
      charger();
      expect(attaques('a')).toBe(0);
    });

    it('la Charge s’arrête si l’attaque met la monture hors de combat, sans blesser la créature', () => {
      const id = charge();
      rate('a');
      armer('a', 300);
      poserLesBlessures(vif('monture'), { ...vif('monture').wounds, current: 1 });
      vif('monture').armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
      vif('monture').characteristics['capacite-de-combat'] = -100;
      const { frappe } = charger();
      expect(pertes('a')).toBe(0);
      expect(frappe).toBeNull();
      expect(vif(id).pos!.x).toBeLessThan(7);
    });

    it('le joueur chargé choisit d’esquiver, de frapper la monture ou de frapper le cavalier', () => {
      const id = charge({ passage: [{ id: 'a', x: 7, y: 8, camp: 'groupe' }] });
      for (const c of [vif(id), vif('monture')]) c.camp = 'ennemis';
      vif('cible').camp = 'groupe';
      armer('a', 60);
      const plan = attackPlan(banc.getState, vif(id), vif('cible'));
      if (plan.kind !== 'charge') throw new Error(plan.kind);
      expect(ouvrirLaChargeDeChoc(banc.getState, banc.setState, vif(id), vif('cible'), plan.path, {})).toBe(true);
      banc.reprendreLesEnAttente();
      const choix = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'reponseALaCharge')!;
      expect(choix.options!.map((o) => o.key)).toEqual(['esquiver', 'monture', id]);
      expect(choix).toMatchObject({ actorId: 'a', defaultChoice: 'esquiver' });
      jouer((e) => (e.kind === 'reponseALaCharge' ? id : undefined));
      expect(attaques('a')).toBe(1);
    });
  });
});
