/** Le cavalier dirige l'Action de sa monture : l'attaque, à qui elle va, ce qu'elle coûte, et la Course. AA 67 l.13-15, l.29-38 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { setEngaged } from '../engine/engagement';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { spawnEnemy } from './monde/spawn';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { noteApproachMove } from './combat/tourPilote';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { refusDeCourse } from './refusDuTour';
import { actionDeLaMonturePrise, ciblesDeLaMonture, mountUp, sansTourPropre } from './mount';
import { seedBattleRng } from './battleRng';
import { sourceDeLaGraine } from './rollSeam';
import { testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const EPEE = { uid: 'ep', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const CENTRE = { x: 10, y: 10 };
const GUERRE = 'dresse-guerre', NERVEUX = 'nerveux';

let banc: Banc;
let cat: Catalogue;
let cavalier: Combatant, monture: Combatant, premier: Combatant, second: Combatant;

const relire = () => { [cavalier, monture, premier, second] = banc.getState().battle!.combatants; };

/** Le couple au contact de `premier` et de `second`, au tour du cavalier. */
function selle({ traits = [], emerite = false, camp = 'groupe' as 'groupe' | 'ennemis', loin = false, monteALOrdre = false }: { traits?: string[]; emerite?: boolean; camp?: 'groupe' | 'ennemis'; loin?: boolean; monteALOrdre?: boolean } = {}) {
  const heros = tousLesHerosDeScenario(idsDeTest);
  cavalier = camp === 'groupe' ? heros[0] : spawnEnemy({ ref: 'humain' }, 'cavalier', CENTRE, sourceDeLaGraine, undefined, cat);
  cavalier.pos = { ...CENTRE };
  cavalier.weapons = [EPEE];
  cavalier.talents = (emerite ? [{ talentId: 'cavalier-emerite', times: 1 }] : []) as never;
  cavalier.skills = [...cavalier.skills.filter((s) => s.id !== 'chevaucher'), { id: 'chevaucher', spec: 'cheval', advances: 30 }] as never;
  monture = spawnEnemy({ ref: 'destrier-cheval-de-guerre-lourd' }, 'monture', CENTRE, sourceDeLaGraine, undefined, cat);
  monture.camp = cavalier.camp;
  monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, ...traits.map((id) => ({ id }))];
  const adverses = camp === 'groupe' ? ['premier', 'second'].map((id) => spawnEnemy({ ref: 'humain' }, id, CENTRE, sourceDeLaGraine, undefined, cat)) : heros.slice(0, 2);
  [premier, second] = adverses;
  premier.pos = { x: CENTRE.x + (loin ? 9 : 2), y: CENTRE.y };
  second.pos = { x: CENTRE.x + (loin ? 9 : 2), y: CENTRE.y + 1 };
  for (const c of adverses) poserLesBlessures(c, { ...c.wounds, current: 90 });
  const combatants = [cavalier, monture, premier, second];
  const order = [cavalier.id, ...(monteALOrdre ? [monture.id] : []), premier.id, second.id];
  const scene = testScene();
  banc.setState({
    scene: { ...scene, dimensions: { w: 24, h: 24 }, layers: [{ ...scene.layers[0], tiles: Array.from({ length: 576 }, () => 'herbe') }] } as never,
    party: camp === 'groupe' ? [cavalier] : adverses,
    battle: {
      combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never,
  });
  relire();
  mountUp(cavalier, monture, [], cat);
}
const offres = () => {
  const s = banc.getState();
  return offresDeLActif({ scene: s.scene, active: cavalier, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.actionId.startsWith('diriger-la-monture'));
};
const cibles = () => ciblesDeLaMonture(banc.getState().scene, banc.getState().battle!, monture, cat).map((c) => c.id);
/** Un coup a été porté par la monture ce Round : son Action prise, puis la frappe comptée. */
const aFrappe = () => { relire(); return (monture.freeAttacksThisRound?.['diriger-la-monture'] ?? 0) === 2; };

function courir() {
  banc.getState().ouvrirLaCourse({ x: CENTRE.x - 6, y: CENTRE.y });
  draineCascade(banc.getState);
  relire();
}

describe('la monture dirigée au cœur 4e', () => {
  beforeEach(() => {
    cat = catalogueDuBanc();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  it('seule la monture dressée pour la guerre et sans Nerveux joue son propre tour. AA 67 l.29-31', () => {
    for (const [traits, sansTour] of [[[], true], [[NERVEUX], true], [[GUERRE, NERVEUX], true], [[GUERRE], false]] as const) {
      selle({ traits: [...traits] });
      expect(sansTourPropre(banc.getState().battle!.combatants, monture, cat), traits.join()).toBe(sansTour);
      expect(offres().some((o) => o.gate.ok), traits.join()).toBe(sansTour && !(traits.length === 1));
    }
  });

  it('dressée pour la guerre, elle attaque qui veut son cavalier ; sinon, l’un des ennemis à sa portée. AA 67 l.33-38', () => {
    selle({ traits: [GUERRE, NERVEUX] });
    expect(cibles()).toEqual([premier.id, second.id]);
    expect(offres().map((o) => o.args?.targetId)).toEqual([premier.id, second.id]);
    selle();
    expect(cibles()).toEqual([premier.id, second.id]);
    expect(offres().map((o) => o.args?.targetId)).toEqual([premier.id]);
  });

  it('sans dressage de guerre, elle attaque d’abord qui l’a attaquée, et Nerveuse, personne d’autre. AA 67 l.33-38', () => {
    for (const traits of [[], [NERVEUX]]) {
      selle({ traits });
      setEngaged(monture, second);
      expect(cibles(), traits.join()).toEqual([second.id]);
    }
    selle({ traits: [NERVEUX] });
    expect(cibles()).toEqual([]);
  });

  it('dressée pour la guerre, elle frappe sans Test, pour l’Action du cavalier. AA 67 l.13', () => {
    selle({ traits: [GUERRE, NERVEUX] });
    banc.getState().dirigerLaMonture(second.id);
    expect(testOuvert(banc.getState())).toBeNull();
    banc.reprendreTout();
    draineCascade(banc.getState);
    expect(aFrappe()).toBe(true);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(monture.engagedWith).toEqual([second.id]);
    expect(offres().some((o) => o.gate.ok)).toBe(false);
  });

  it.each([[1, true], [100, false]])('non dressée, un Test de Chevaucher Intermédiaire décide si elle attaque (dé %i). AA 67 l.15', (de, frappe) => {
    selle();
    deDeCombat(de);
    banc.getState().dirigerLaMonture(premier.id);
    expect(aFrappe(), 'le Test précède la frappe').toBe(false);
    draineCascade(banc.getState);
    banc.reprendreTout();
    expect(aFrappe()).toBe(frappe);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(actionDeLaMonturePrise(monture)).toBe(true);
  });

  it('le cavalier émérite la fait attaquer sans Test ni Action, une fois par Round. AA 67 l.15', () => {
    selle({ emerite: true });
    expect(offres().map((o) => o.actionId)).toEqual(['diriger-la-monture-gratuite']);
    banc.getState().dirigerLaMonture(premier.id);
    banc.reprendreTout();
    draineCascade(banc.getState);
    expect(aFrappe()).toBe(true);
    expect(banc.getState().pendingCleave?.attackerId, 'sa Taille lui ouvre un balayage (LDB 85 l.362)').toBe(monture.id);
    banc.getState().fenetreFermer('frappeMortelle');
    expect(banc.getState().battle!.acted).toBe(false);
    banc.getState().dirigerLaMonture(premier.id);
    relire();
    expect(monture.freeAttacksThisRound!['diriger-la-monture']).toBe(2);
  });

  it('elle frappe qui la craint après son Test de Calme, quand le couple s’en est approché (LDB 21 l.27)', () => {
    selle({ emerite: true });
    premier.psychState = [{ type: 'peur', sourceId: monture.id, indice: 2, calmeDR: 0 }];
    premier.characteristics['force-mentale'] = 1;
    noteApproachMove(cavalier, { x: CENTRE.x - 3, y: CENTRE.y });
    banc.getState().dirigerLaMonture(premier.id);
    banc.reprendreTout();
    const { participants, cursor } = banc.getState().pendingCascade!;
    expect(participants[cursor], 'chemin : le coup de la monture attend son dé').toMatchObject({ kind: 'jetDAttaque', actorId: monture.id });
    banc.getState().jetLancer('cascade', participants[cursor].id);
    relire();
    expect([stacks(premier, COND.brise), attaqueEnCours(banc.getState())?.result?.hit !== undefined]).toEqual([1, true]);
  });

  it('une monture hors d’état d’agir, ou Brisée, n’obéit pas', () => {
    selle({ traits: [GUERRE, NERVEUX] });
    poserLEtat(monture, COND.brise, 1, cat);
    expect(offres().some((o) => o.gate.ok)).toBe(false);
  });

  it('la Course prend l’Action de la monture, et celle du cavalier s’il n’est pas émérite. AA 67 l.15', () => {
    selle({ loin: true });
    courir();
    expect(banc.getState().battle!.acted).toBe(true);
    expect(actionDeLaMonturePrise(monture)).toBe(true);
    selle({ loin: true, emerite: true });
    courir();
    expect(cavalier.pos).not.toEqual(CENTRE);
    expect(banc.getState().battle!.acted).toBe(false);
    expect(refusDeCourse(banc.getState().scene, banc.getState().battle!, cavalier, cat)?.motif).toBe('actionDeLaMonturePrise');
  });

  it.each([[true, 'actionDeLaMonturePrise'], [false, undefined]])('la monture qui a son tour court au tour du cavalier si elle n’a pas déjà agi (agi : %s). AA 67 l.15, l.29', (agit, motif) => {
    selle({ emerite: true, traits: [GUERRE], monteALOrdre: true });
    const order = [monture.id, cavalier.id, premier.id, second.id];
    second.pos = { x: 22, y: 20 };
    poserLesBlessures(premier, { ...premier.wounds, current: 1 });
    premier.fate = 0;
    monture.characteristics['capacite-de-combat'] = 300;
    banc.setState((s) => ({ battle: { ...s.battle!, order, baseOrder: [...order] } }));
    if (agit) cliquerSurLeCombattant(banc.getState, premier.id, { confirm: true });
    else premier.pos = { x: 22, y: 21 };
    for (let i = 0; i < 20; i++) {
      banc.reprendreLesEnAttente();
      avanceEtapeCascade(banc.getState);
    }
    expect(banc.getState().battle!.acted, 'prémisse : la monture a frappé, ou non').toBe(agit);
    advanceTurn(banc.getState, banc.setState);
    relire();
    expect(banc.getState().battle!.order[banc.getState().battle!.turn]).toBe(cavalier.id);
    expect(refusDeCourse(banc.getState().scene, banc.getState().battle!, cavalier, cat)?.motif).toBe(motif);
  });

  it('la monture sans cavalier qui a agi à son tour garde cette Action prise pour qui l’enfourche ensuite. AA 67 l.13', () => {
    selle({ traits: [NERVEUX, GUERRE], monteALOrdre: true });
    cavalier.mountId = undefined;
    monture.riderId = undefined;
    monture.mountable = true;
    const order = [monture.id, cavalier.id, premier.id, second.id];
    banc.setState((s) => ({ battle: { ...s.battle!, order, baseOrder: [...order], acted: true } }));
    advanceTurn(banc.getState, banc.setState);
    relire();
    mountUp(cavalier, monture, [], cat);
    expect(offres().some((o) => o.gate.ok)).toBe(false);
  });

  it('l’adversaire émérite fait attaquer sa monture en plus de sa propre attaque', () => {
    selle({ camp: 'ennemis', emerite: true, traits: [GUERRE, NERVEUX] });
    runEnemyAI(banc.getState, banc.setState, cavalier.id);
    banc.reprendreTout();
    expect(defenseEnCours(banc.getState()), 'prémisse : le cavalier frappe d’abord').toMatchObject({ attackerId: cavalier.id });
    jouerLaDefense(banc.getState);
    banc.reprendreTout();
    expect(banc.getState().battle!.log.some((l) => JSON.stringify(l).includes('diriger-la-monture-gratuite'))).toBe(true);
  });
});

describe('la monture dirigée au cœur 5e', () => {
  beforeEach(() => {
    cat = catalogueDuJeu5e();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  it('garde son propre tour, et n’attend pas l’ordre d’attaquer. CRB 115 l.274', () => {
    selle({ traits: [NERVEUX] });
    expect(sansTourPropre(banc.getState().battle!.combatants, monture, cat)).toBe(false);
    expect(offres()).toEqual([]);
  });

  it('lancée à la Course par son cavalier émérite, elle ouvre son tour sans Action. AA 67 l.13-15', () => {
    selle({ loin: true, emerite: true, traits: [GUERRE], monteALOrdre: true });
    courir();
    expect(banc.getState().battle!.acted).toBe(false);
    ouvrirLeTourSuivant(banc, cavalier.id, monture.id);
    expect(banc.getState().battle!.order[banc.getState().battle!.turn]).toBe(monture.id);
    expect(banc.getState().battle!.acted).toBe(true);
  });
});
