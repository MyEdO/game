import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { setCadence } from '../engine/cadence';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { advanceTurn } from './combat/passageDuTour';
import { toursPerdusPosesSur } from './combatLog.testkit';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { fermeturesDeLaFenetre } from './verbesOuverts';
import { initialFields } from './stateFields';
import { isOutOfAction } from '../engine/poseDesEtats';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { emptyScene } from './monde/sceneNeuve';

/** L'ordre des Tirs rapides : le niveau du Talent, camps confondus, puis l'égalité simultanée. LDB 11 l.103 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); seedBattleRng(3); });
afterEach(() => setCadence('manuel'));

const g = () => banc.getState();
const de = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const pb = (id: string) => de(id).wounds.current;
const tirsDe = (id: string) => toursPerdusPosesSur(g().battle!.log, id);
const viser = (valeur: string | null) => g().fenetreChoisir('debutDuRound', 'viser', valeur);
const ARC = (): Weapon => ({ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 30, qualities: [], loaded: true } as unknown as Weapon);

/** À la pause du Round 2, hors Bout Portant (nul ne se défend) : h1, h2, e1, e2, leur niveau de Tir rapide et leurs Blessures. */
function pause(niveaux: Partial<Record<string, number>>, blessures: Partial<Record<string, number>> = {}): void {
  const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant => {
    const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 3 });
    const times = niveaux[id];
    return Object.assign(c, { id, camp, pos, fortune: 0, fate: 0, resilience: 0, wounds: blessuresDeBase(blessures[id] ?? 200, 200, c), weapons: [ARC()], talents: times ? [{ talentId: 'tir-rapide', times }] : [] });
  };
  const [h1, h2, e1, e2] = [mk('h1', 'groupe', { x: 0, y: 0 }), mk('h2', 'groupe', { x: 0, y: 9 }), mk('e1', 'ennemis', { x: 5, y: 0 }), mk('e2', 'ennemis', { x: 5, y: 9 })];
  const battle = { combatants: [h1, h2, e1, e2], order: ['h1', 'h2', 'e1', 'e2'], turn: 3, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ ...initialFields(), party: [h1, h2], mode: 'battle', battle, scene: emptyScene('scene-test', 10, 10), net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } });
  advanceTurn(banc.getState, banc.setState);
}
const lancer = () => g().fenetreValider('debutDuRound');
/** Le tireur humain jette `d100` et valide. */
function jeter(d100: number): void {
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', d100, idDeLAttaque(g()));
  g().jetValider('cascade');
}

describe('Tir rapide : le niveau du Talent ordonne les tirs, camps confondus (LDB 11 l.103)', () => {
  it('héros ×1, ennemi ×3 : l’ennemi fait feu d’abord, puis le héros prend sa cible', () => {
    pause({ h1: 1, e1: 3 });
    viser('h1');
    expect([attaqueEnCours(g()), tirsDe('e1')], 'nul jet à la pause').toEqual([null, 0]);
    lancer();
    expect([tirsDe('e1'), tirsDe('h1'), g().preemptAiming]).toEqual([1, 0, 'h1']);
    cliquerSurLeCombattant(banc.getState, 'e1');
    jeter(96);
    expect([tirsDe('h1'), g().pendingRoundStart, g().battle!.order[g().battle!.turn]]).toEqual([1, null, 'h1']);
  });

  it('héros ×1 abattu par l’ennemi ×3 : il ne fait pas feu', () => {
    pause({ h1: 1, e1: 3 }, { h1: 0 });
    viser('h1');
    imposerLesD100(11, ...Array<number>(60).fill(99));
    lancer();
    draineCascade(g);
    expect([isOutOfAction(de('h1')), tirsDe('e1'), tirsDe('h1'), g().preemptAiming, g().battle!.tirsRapides]).toEqual([true, 1, 0, null, undefined]);
  });

  it('un héros ×3 passe devant l’ennemi ×1', () => {
    pause({ h1: 3, e1: 1 });
    viser('h1');
    lancer();
    expect([g().preemptAiming, tirsDe('e1')]).toEqual(['h1', 0]);
  });
});

describe('Tir rapide : à égalité, cibles, puis jets, puis effets (LDB 11 l.103)', () => {
  it('deux héros ×1 : les deux cibles se choisissent avant tout jet, et rien ne porte avant le second jet', () => {
    pause({ h1: 1, h2: 1 });
    viser('h1');
    viser('h2');
    lancer();
    cliquerSurLeCombattant(banc.getState, 'e1');
    expect([g().preemptAiming, attaqueEnCours(g())]).toEqual(['h2', null]);
    cliquerSurLeCombattant(banc.getState, 'e1');
    expect(attaqueEnCours(g())?.attackerId).toBe('h1');
    jeter(12);
    expect([attaqueEnCours(g())?.attackerId, pb('e1'), tirsDe('h1')], 'le premier tir retenu').toEqual(['h2', 200, 0]);
    jeter(12);
    draineCascade(g);
    expect([pb('e1') < 200, tirsDe('h1'), tirsDe('h2'), g().battle!.tirsRapides]).toEqual([true, 1, 1, undefined]);
  });

  it('la cible abattue par le premier tir du rang encaisse le second, et le Round s’ouvre', () => {
    pause({ h1: 1, h2: 1 }, { e1: 0 });
    for (const id of ['h1', 'h2']) viser(id);
    lancer();
    for (let i = 0; i < 2; i++) cliquerSurLeCombattant(banc.getState, 'e1');
    imposerLesD100(...Array<number>(60).fill(99));
    for (let i = 0; i < 2; i++) jeter(11);
    draineCascade(g);
    expect([isOutOfAction(de('e1')), tirsDe('h1'), tirsDe('h2'), g().battle!.tirsRapides, g().battle!.order[g().battle!.turn]]).toEqual([true, 1, 1, undefined, 'h1']);
  });

  it('l’ennemi ×1 mis hors de combat par son égal fait feu quand même', () => {
    pause({ h1: 1, e1: 1 }, { e1: 0 });
    viser('h1');
    lancer();
    cliquerSurLeCombattant(banc.getState, 'e1');
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', 11, idDeLAttaque(g()));
    imposerLesD100(12, ...Array<number>(60).fill(99));
    g().jetValider('cascade');
    draineCascade(g);
    expect([isOutOfAction(de('e1')), tirsDe('h1'), tirsDe('e1'), pb('h1') < 200, g().battle!.tirsRapides]).toEqual([true, 1, 1, true, undefined]);
  });

  it('le dernier adversaire abattu par son égal : son tir porte avant la fin du combat', () => {
    pause({ h1: 1, e1: 1 }, { e1: 0 });
    banc.setState({ battle: { ...g().battle!, combatants: g().battle!.combatants.filter((c) => c.id !== 'e2'), order: ['h1', 'h2', 'e1'] } });
    viser('h1');
    lancer();
    cliquerSurLeCombattant(banc.getState, 'e1');
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', 11, idDeLAttaque(g()));
    imposerLesD100(12, ...Array<number>(60).fill(99));
    g().jetValider('cascade');
    draineCascade(g);
    expect([tirsDe('e1'), pb('h1') < 200, g().battle!.over?.groupe]).toEqual([1, true, 'victoire']);
  });

  it('un effet suspendu au Destin ne relance aucun jet : le tir retenu porte au choix', () => {
    pause({ e1: 1, e2: 1 }, { h1: 0 });
    Object.assign(de('h1'), { fate: 1 });
    imposerLesD100(11, 12, ...Array<number>(60).fill(100));
    lancer();
    for (let i = 0; i < 10 && !g().pendingFateSave; i++) draineCascade(g, 1);
    expect([g().pendingFateSave?.heroId, tirsDe('e1'), tirsDe('e2'), pb('h2')], 'chemin : le premier effet suspendu').toEqual(['h1', 1, 0, 200]);
    const retenu = g().battle!.tirsRapides!.find((x) => x.id === 'e2')!.tir;
    expect(retenu).toMatchObject({ victimeId: 'h2', res: { attackerRoll: 12 } });
    g().fenetreChoisir('destin', 'issue', 'survivre');
    draineCascade(g);
    expect([tirsDe('e1'), tirsDe('e2'), pb('h2') < 200, g().battle!.tirsRapides]).toEqual([1, 1, true, undefined]);
  });
});

describe('Tir rapide : la déclaration et le renoncement', () => {
  it('le tireur rétracté ne vise pas ; le renoncement au rang ne coûte rien', () => {
    pause({ h1: 1, h2: 1 });
    for (const id of ['h1', 'h2', 'h1']) viser(id);
    lancer();
    expect(g().preemptAiming).toBe('h2');
    expect(fermeturesDeLaFenetre(g()).get('fenetreValider@debutDuRound')).toBe('actionEngagee');
    viser(null);
    expect([tirsDe('h1'), tirsDe('h2'), g().preemptAiming, g().pendingRoundStart, g().battle!.order[g().battle!.turn], g().battle!.acted]).toEqual([0, 0, null, null, 'h1', false]);
  });

  it('en Auto-combat, le pilote déclare, vise et tire pour les héros', () => {
    pause({ h1: 2, e1: 1 });
    setCadence('auto');
    lancer();
    banc.avancer(3000);
    draineCascade(g);
    expect([tirsDe('h1'), tirsDe('e1'), g().preemptAiming, g().battle!.tirsRapides]).toEqual([1, 1, null, undefined]);
  });

  it('la visée armée d’un tireur passé à l’Auto-combat revient au pilote', () => {
    pause({ h1: 1 });
    viser('h1');
    lancer();
    expect(g().preemptAiming).toBe('h1');
    setCadence('auto');
    g().reprendreLaCadence();
    banc.avancer(3000);
    expect([tirsDe('h1'), g().preemptAiming, g().pendingRoundStart]).toEqual([1, null, null]);
  });
});

describe('Tir rapide : une étape avant le jet retient le tir, elle ne le perd pas', () => {
  /** À la visée de h1 sur e1, dont l'étape d'avant le jet est ouverte. */
  const auRang = (h1: Partial<Combatant>, e1: Partial<Combatant> = {}): void => {
    pause({ h1: 1 });
    Object.assign(de('h1'), structuredClone(h1));
    Object.assign(de('e1'), structuredClone(e1));
    viser('h1');
    lancer();
    cliquerSurLeCombattant(banc.getState, 'e1');
  };
  const PRETRE: Partial<Combatant> = { talents: [{ talentId: 'tir-rapide', times: 1 }, { talentId: 'beni', spec: 'verena', times: 1 }] as Combatant['talents'] };
  const SANS_DEFENSE: Partial<Combatant> = { conditions: [{ id: 'surpris', value: 1 }] as Combatant['conditions'] };
  const repondre = (cle: string) => { expect(avanceEtapeCascade(g, undefined, () => cle)).toBe('infraction'); banc.avancer(1); };

  it('le prêtre averti persiste : son tir se joue avant le premier tour (LDB 40 l.25-31)', () => {
    auRang(PRETRE, SANS_DEFENSE);
    repondre('persister');
    expect([attaqueEnCours(g())?.attackerId, g().battle!.turn, tirsDe('h1')]).toEqual(['h1', -1, 0]);
    jeter(12);
    draineCascade(g);
    banc.avancer(1);
    expect([tirsDe('h1'), g().battle!.tirsRapides, g().battle!.order[g().battle!.turn]]).toEqual([1, undefined, 'h1']);
  });

  it('il renonce : rien n’est payé, et le Round s’ouvre', () => {
    auRang(PRETRE, SANS_DEFENSE);
    repondre('renoncer');
    expect([attaqueEnCours(g()), tirsDe('h1'), g().battle!.tirsRapides, g().battle!.turn >= 0]).toEqual([null, 0, undefined, true]);
  });

  it.each([[5, 1], [95, 0]])('main ensanglantée jetée à %i : tirs payés %i (AA 46 l.49)', (d100, payes) => {
    auRang({ handGates: [{ main: 'main', tantQue: 'hemorragique' }], conditions: [{ id: 'hemorragique', value: 2 }] } as never);
    expect(avanceEtapeCascade(g, () => d100)).toBe('mainEnsanglantee');
    banc.avancer(1);
    if (payes) {
      expect([attaqueEnCours(g())?.attackerId, g().battle!.turn]).toEqual(['h1', -1]);
      jeter(12);
      draineCascade(g);
      banc.avancer(1);
    }
    expect([attaqueEnCours(g()), tirsDe('h1'), g().battle!.tirsRapides]).toEqual([null, payes, undefined]);
  });

  it('la cible qui quitte le combat entre deux effets du rang : le second tir se paie', () => {
    pause({ e1: 1, e2: 1 }, { h1: 0 });
    Object.assign(de('h1'), { fate: 1 });
    imposerLesD100(11, 12, ...Array<number>(60).fill(100));
    lancer();
    for (let i = 0; i < 10 && !g().pendingFateSave; i++) draineCascade(g, 1);
    expect([g().pendingFateSave?.heroId, g().battle!.tirsRapides!.find((x) => x.id === 'e2')!.cible], 'chemin : le second effet attend').toEqual(['h1', 'h2']);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.filter((c) => c.id !== 'h2'), order: s.battle!.order.filter((id) => id !== 'h2') }, party: s.party.filter((c) => c.id !== 'h2') }));
    g().fenetreChoisir('destin', 'issue', 'survivre');
    draineCascade(g);
    expect([tirsDe('e1'), tirsDe('e2')]).toEqual([1, 1]);
  });
});
