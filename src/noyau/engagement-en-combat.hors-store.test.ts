import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { attackPlan } from './combat/resolution';
import { autoCleave, resumeCleaveChain } from './combat/suiteDuCoup';
import { doAttack } from './combat/porterLeCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { buildAiInput } from './combat/vueIA';
import { etatDeTourNeuf } from './combat/tour';
import { mobileDuTour } from './combat/deplacement';
import { mountUp } from './mount';
import { selectedAttackOption } from './combatManeuvers';
import { refusDAttaque } from './targetingModes';
import { createHero } from '../engine/character';
import { poserLEtat } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { disengageFrom, engage, isEngaged } from '../engine/engagement';
import { testScene } from '../scenes/scene.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant } from '../engine/types';
import { reluDans } from './combatDeTest.testkit';
import { chooseEnemyAction } from './monde/ai';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weapon } from '../engine/types';
import { draineCascade } from './cascade.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Un combat enc-mutants à `n` héros, l'ordre piloté par le test ; `vivants` ennemis en jeu, les autres morts. */
function combat(n: number, vivants = 1): { heros: Combatant[]; ennemi: Combatant; ennemis: Combatant[] } {
  const party = Array.from({ length: n }, (_, i) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i + 1 }));
  banc.setState({ party });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const battle = banc.getState().battle!;
  const ennemis = battle.combatants.filter((c) => c.camp === 'ennemis');
  for (const e of ennemis.slice(vivants)) e.dead = true;
  return { heros: battle.combatants.filter((c) => c.camp === 'groupe'), ennemi: ennemis[0], ennemis: ennemis.slice(0, vivants) };
}

const aSonTour = (c: Combatant) => {
  const battle = banc.getState().battle!;
  banc.setState({ battle: { ...battle, ...etatDeTourNeuf(), turn: battle.order.indexOf(c.id) } });
};

describe('Engagement lu contre le combat (LDB 13 l.169-171, #5029)', () => {
  it('un adversaire mis hors de combat hors du coup d’arme (Inconscient d’un État) ne retient plus le héros', () => {
    const get = banc.getState;
    const { heros: [h], ennemi } = combat(1);
    h.pos = { x: 10, y: 10 };
    ennemi.pos = { x: 11, y: 10 };
    engage(h, ennemi);
    aSonTour(h);
    expect(mobileDuTour(get(), get().battle!)).toMatchObject({ refus: 'engage' });
    poserLEtat(reluDans(get, ennemi), 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    expect(reluDans(get, h).engagedWith).toEqual([ennemi.id]);
    expect(mobileDuTour(get(), get().battle!)).not.toHaveProperty('refus');
  });
});

describe('L’IA Engagée ne quitte le contact que par une voie du Désengagement (LDB 15 l.45-49, #5030)', () => {
  it('cloué sans Avantage supérieur ; libre de partir avec l’Avantage à sacrifier, ou plus grand que tous ses Engagés', () => {
    const get = banc.getState;
    const { heros: [h], ennemi } = combat(1);
    h.pos = { x: 10, y: 10 };
    ennemi.pos = { x: 11, y: 10 };
    ennemi.size = 'moyenne';
    h.size = 'moyenne';
    engage(h, ennemi);
    poserLElan(h, 1);
    poserLElan(ennemi, 1);
    expect(buildAiInput(reluDans(get, ennemi), get).movement).toBe(0); // LDB 15 l.49
    poserLElan(reluDans(get, ennemi), 2);
    expect(buildAiInput(reluDans(get, ennemi), get).movement).toBeGreaterThan(0); // LDB 15 l.47
    poserLElan(reluDans(get, ennemi), 0);
    reluDans(get, ennemi).size = 'grande';
    expect(buildAiInput(reluDans(get, ennemi), get).movement).toBeGreaterThan(0); // LDB 85 l.373-374
  });

  it('Engagé avec un allié seul (pulsion) : cloué, et son tir refusé comme celui de tout Engagé', () => {
    const get = banc.getState;
    const { heros: [h], ennemis: [e, allie] } = combat(1, 2);
    h.pos = { x: 4, y: 10 };
    e.pos = { x: 10, y: 10 };
    allie.pos = { x: 11, y: 10 };
    e.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 30, qualities: [] }];
    for (const c of [e, allie]) { poserLElan(c, 0); c.size = 'moyenne'; }
    engage(e, allie);
    aSonTour(e);
    const input = buildAiInput(reluDans(get, e), get);
    expect(input.movement).toBe(0); // LDB 15 l.49
    expect(chooseEnemyAction(input).kind).not.toBe('tir');
  });
});

describe('Engagé, on ne frappe au Corps à corps que ses Engagés (LDB 13 l.90, l.114, #5865)', () => {
  it('la porte du geste refuse la mêlée sur un autre adversaire au contact, l’ouvre sur l’Engagé, et sur l’autre une fois désengagé', () => {
    const get = banc.getState;
    const { heros: [h], ennemis: [e1, e2] } = combat(1, 2);
    h.pos = { x: 10, y: 10 };
    e1.pos = { x: 11, y: 10 };
    e2.pos = { x: 10, y: 11 };
    engage(h, e1);
    aSonTour(h);
    const refus = (cible: Combatant) => {
      const heros = reluDans(get, h);
      const option = selectedAttackOption(get().scene, heros, get().battle!)!;
      return refusDAttaque(get, heros, reluDans(get, cible), option, attackPlan(get, heros, reluDans(get, cible)), { approche: false });
    };
    expect(refus(e2)).toMatchObject({ reason: 'engaged' });
    expect(refus(e1)).toBeNull();
    disengageFrom(reluDans(get, h), reluDans(get, e1));
    expect(refus(e2)).toBeNull();
  });

  it('plus grand que tous ses Engagés, il frappe un autre adversaire au contact sans se Désengager (LDB 85 l.373-374)', () => {
    const get = banc.getState;
    const { heros: [h], ennemis: [e1, e2] } = combat(1, 2);
    h.pos = { x: 10, y: 10 };
    e1.pos = { x: 11, y: 10 };
    e2.pos = { x: 10, y: 11 };
    for (const e of [e1, e2]) e.size = 'moyenne';
    engage(h, e1);
    aSonTour(h);
    const refus = () => {
      const heros = reluDans(get, h);
      return refusDAttaque(get, heros, reluDans(get, e2), selectedAttackOption(get().scene, heros, get().battle!)!, attackPlan(get, heros, reluDans(get, e2)), { approche: false });
    };
    reluDans(get, h).size = 'moyenne';
    expect(refus()).toMatchObject({ reason: 'engaged' });
    reluDans(get, h).size = 'grande';
    expect(refus()).toBeNull();
  });

  it('l’IA Engagée frappe son Engagé, pas l’adversaire qu’elle préfère et qui la touche aussi', () => {
    const get = banc.getState;
    const { heros: [h1, h2], ennemi } = combat(2);
    ennemi.pos = { x: 10, y: 10 };
    h1.pos = { x: 11, y: 10 };
    h2.pos = { x: 10, y: 11 };
    for (const c of [ennemi, h1, h2]) { c.size = 'moyenne'; poserLElan(c, 0); }
    aSonTour(ennemi);
    const choix = chooseEnemyAction(buildAiInput(reluDans(get, ennemi), get));
    expect(choix.kind).toBe('melee');
    const prefere = 'targetId' in choix ? choix.targetId : '';
    const autre = [h1, h2].find((h) => h.id !== prefere)!;
    engage(reluDans(get, ennemi), reluDans(get, autre));
    expect(chooseEnemyAction(buildAiInput(reluDans(get, ennemi), get))).toMatchObject({ kind: 'melee', targetId: autre.id });
  });
});

describe('Le verrou de l’Engagement aux deux cœurs, l’Allonge au 5e (LDB 13 l.114 ; CRB 036 l.5 ; CRB 086 l.42-43)', () => {
  const PIQUE: Weapon = { uid: 'pique', label: 'Pique', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hand: 'main', hands: 2, reach: 'Très longue' } as Weapon;
  const mk = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number) =>
    combattantDeTest({ id, label: id, camp, pos: { x, y }, weapons: [PIQUE], characteristics: { 'capacite-de-combat': 40 }, size: 'moyenne' });
  /** Une scène à 2 m la case, `combattants` posés, le tour au premier. */
  function arene(cat: Catalogue, combattants: Combatant[]) {
    const b = ouvrirLeBanc({ catalogue: cat });
    const ordre = combattants.map((c) => c.id);
    b.setState({ scene: { ...emptyScene('s', 16, 12, cat), metresPerTile: 2 }, party: combattants.filter((c) => c.camp === 'groupe'), battle: {
      combatants: combattants, order: ordre, baseOrder: ordre, turn: 0, round: 1, log: [], over: null, ...etatDeTourNeuf(),
    } as never });
    return b;
  }
  /** `a` (Pique, Allonge 2 cases) Engagé avec `b` au contact ; `c` à 2 cases ; `d` à 3 cases : le refus du geste de `a`. */
  function porte(cat: Catalogue) {
    const [a, b, c, d] = [mk('a', 'groupe', 6, 6), mk('b', 'ennemis', 7, 6), mk('c', 'ennemis', 6, 8), mk('d', 'ennemis', 6, 9)];
    engage(a, b);
    const { getState: get } = arene(cat, [a, b, c, d]);
    return (cible: Combatant) => {
      const heros = reluDans(get, a);
      return refusDAttaque(get, heros, reluDans(get, cible), selectedAttackOption(get().scene, heros, get().battle!)!, attackPlan(get, heros, reluDans(get, cible)), { approche: false });
    };
  }
  /** Décision isolée de l'ennemi `e` sous `cat`, au contact de `h1` et `h2`, Engagé avec celui qu'il ne préfère pas : sa
   *  cible, et celle qu'il préfère. */
  function choixDeLIA(cat: Catalogue) {
    const [e, h1, h2] = [mk('e', 'ennemis', 10, 10), mk('h1', 'groupe', 11, 10), mk('h2', 'groupe', 10, 11)];
    const scene = { ...emptyScene('s', 16, 12, cat), metresPerTile: 2 };
    const decider = () => chooseEnemyAction({ catalogue: cat, enemy: e, heroes: [h1, h2], combatants: [e, h1, h2], scene,
      env: { blocked: new Set(['11,10', '10,11']) }, movement: 0, manoeuvresSurSoiOffertes: [], spells: [] });
    const libre = decider();
    const prefere = 'targetId' in libre ? libre.targetId : '';
    engage(e, prefere === 'h1' ? h2 : h1);
    const choix = decider();
    return { prefere, cible: 'targetId' in choix ? choix.targetId : '' };
  }
  /** La monture `m` menée par `r`, Engagée avec `h1`, au contact de `h1` et de `h2`, nommé le premier : la cible de sa frappe. */
  function cibleDeLaMonture(cat: Catalogue) {
    const [m, r, h2, h1] = [mk('m', 'ennemis', 10, 10), mk('r', 'ennemis', 10, 10), mk('h2', 'groupe', 10, 11), mk('h1', 'groupe', 11, 10)];
    mountUp(r, m, []);
    engage(m, h1);
    m.traits = [{ id: 'bestial' }]; // sans langage, elle ne dicte rien à qui la craint. LDB 85 l.57
    for (const h of [h1, h2]) h.psychState = [{ type: 'peur', sourceId: 'm', indice: 1 }] as never; // déjà intimidés : la frappe est le meilleur geste
    const b = arene(cat, [m, r, h2, h1]);
    runEnemyAI(b.getState, b.setState, 'm');
    const geste = b.getState().battle!.tourEnCours?.suite?.geste;
    return geste && 'cibleId' in geste ? geste.cibleId : undefined;
  }

  it('au 4e, Engagé avec b, la porte du geste refuse c à portée d’Allonge, et la monture menée frappe son Engagée', () => {
    const refus = porte(catalogueDuBanc(SANS_DEROUTE));
    expect(refus(mk('b', 'ennemis', 0, 0))).toBeNull();
    expect(refus(mk('c', 'ennemis', 0, 0))).toMatchObject({ reason: 'engaged' });
    expect(cibleDeLaMonture(catalogueDuBanc(SANS_DEROUTE))).toBe('h1');
  });

  it('au 5e, c à portée d’Allonge est ouverte malgré l’Engagement, d hors d’Allonge refusée, et la monture menée frappe l’autre', () => {
    const refus = porte(catalogueDuJeu5e());
    expect(refus(mk('b', 'ennemis', 0, 0))).toBeNull();
    expect(refus(mk('c', 'ennemis', 0, 0))).toBeNull();
    expect(refus(mk('d', 'ennemis', 0, 0))).toMatchObject({ reason: 'engaged' }); // CRB 035 l.45
    expect(cibleDeLaMonture(catalogueDuJeu5e())).toBe('h2');
  });

  it('la décision isolée de l’IA lit le cœur de son catalogue : son Engagé au 4e, sa préférée au 5e', () => {
    const en4e = choixDeLIA(catalogueDuBanc(SANS_DEROUTE));
    expect(en4e.prefere).not.toBe('');
    expect(en4e.cible).not.toBe(en4e.prefere);
    const en5e = choixDeLIA(catalogueDuJeu5e());
    expect(en5e.cible).toBe(en5e.prefere);
  });
});

describe('Frappe Mortelle de Taille : une chaîne par Tour, nouée de touche en touche (LDB 14 l.9 ; LDB 85 l.362, #5031)', () => {
  /** Un Énorme au contact de trois héros Surpris (sans défense), CC haute. */
  function geant() {
    const { heros, ennemi } = combat(3);
    ennemi.size = 'enorme';
    ennemi.characteristics['capacite-de-combat'] = 80;
    ennemi.characteristics.force = 45;
    ennemi.pos = { x: 10, y: 10 };
    ennemi.weapons = [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }];
    heros.forEach((h, i) => {
      h.pos = [{ x: 9, y: 10 }, { x: 12, y: 10 }, { x: 10, y: 9 }][i];
      projeterLesEtats(h, [{ id: 'surpris', value: 1 }]);
      poserLesBlessures(h, blessuresDeBase(60, 60, h));
      h.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    });
    aSonTour(ennemi);
    return { heros, ennemi };
  }

  it('un maillon raté ne noue pas le suivant ; un maillon qui touche, si', () => {
    const get = banc.getState;
    get().ensemencerLeTirage(2);
    const { heros: [h1, h2, h3], ennemi } = geant();
    const chaine = { hitIds: [h1.id, h2.id], n: 1, bcc: 8, fm: false };
    resumeCleaveChain(get, banc.setState, reluDans(get, ennemi), reluDans(get, h2), chaine, { hit: false });
    draineCascade(get);
    expect(reluDans(get, h3).wounds.current).toBe(60);
    const avant = get().battle!.log.length;
    resumeCleaveChain(get, banc.setState, reluDans(get, ennemi), reluDans(get, h2), chaine, { hit: true });
    draineCascade(get);
    expect(get().battle!.log.slice(avant).some((l) => l.kind === 'attaque' && l.targetId === h3.id)).toBe(true);
  });

  it('la touche d’une autre attaque du même Tour (Piétinement) n’ouvre pas de seconde chaîne ; le Tour suivant, si', () => {
    const get = banc.getState;
    get().ensemencerLeTirage(2);
    const { heros: [h1, h2, h3], ennemi } = geant();
    for (const h of [h2, h3]) h.pos = { x: 20, y: 20 }; // aucune cible de balayage à la première touche
    doAttack(get, banc.setState, PASSE, reluDans(get, ennemi), reluDans(get, h1));
    draineCascade(get);
    expect(get().battle!.balayagesDuTour).toEqual([ennemi.id]);
    reluDans(get, h2).pos = { x: 12, y: 10 };
    const touche = { hit: true, cleave: true } as AttackResult;
    expect(autoCleave(get, banc.setState, reluDans(get, ennemi), reluDans(get, h1), touche)).toBe(false);
    draineCascade(get);
    expect(reluDans(get, h2).wounds.current).toBe(60);
    aSonTour(ennemi);
    autoCleave(get, banc.setState, reluDans(get, ennemi), reluDans(get, h1), touche);
    draineCascade(get);
    expect(reluDans(get, h2).wounds.current).toBeLessThan(60);
    expect(isEngaged(reluDans(get, ennemi), get().battle!.combatants)).toBe(true);
  });

  it('la chaîne du Tour est celle de son attaquant : un second Grand balaie dans le même Tour', () => {
    const get = banc.getState;
    get().ensemencerLeTirage(2);
    const { heros: [h1, h2, h3, h4], ennemis: [g1, g2] } = combat(4, 2);
    for (const g of [g1, g2]) {
      g.size = 'enorme';
      g.characteristics['capacite-de-combat'] = 80;
      g.characteristics.force = 45;
      g.weapons = [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }];
    }
    g1.pos = { x: 10, y: 10 };
    g2.pos = { x: 20, y: 10 };
    [h1, h2, h3, h4].forEach((h, i) => {
      h.pos = [{ x: 9, y: 10 }, { x: 11, y: 10 }, { x: 21, y: 10 }, { x: 19, y: 10 }][i];
      projeterLesEtats(h, [{ id: 'surpris', value: 1 }]);
      poserLesBlessures(h, blessuresDeBase(60, 60, h));
      h.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    });
    aSonTour(g1);
    const touche = { hit: true, cleave: true } as AttackResult;
    autoCleave(get, banc.setState, reluDans(get, g1), reluDans(get, h1), touche);
    draineCascade(get);
    const avant = get().battle!.log.length;
    autoCleave(get, banc.setState, reluDans(get, g2), reluDans(get, h3), touche);
    draineCascade(get);
    expect(get().battle!.balayagesDuTour).toEqual([g1.id, g2.id]);
    expect(get().battle!.log.slice(avant).some((l) => l.kind === 'attaque' && l.actorId === g2.id && l.targetId === h4.id)).toBe(true);
  });
});
