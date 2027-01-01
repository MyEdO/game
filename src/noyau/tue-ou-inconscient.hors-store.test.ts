/** La Frappe Mortelle ne s'ouvre que sur un tué. LDB 14 l.9 ; LDB 18 l.30, l.46 ; LDB 17 l.29 ; MyEdO/game#2919 */
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { bus, EVT } from './bus';
import { draineCascade } from './cascade.testkit';
import { maybeHeroCleave } from './combat/attaque';
import { finalizeHeroDeath, instantaneAvantLeCoup } from './combat/critique';
import { autoCleave, resumeCleaveChain } from './combat/suiteDuCoup';
import { poser } from './combatDeTest.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { COND } from '../engine/etatsNommes';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  reglerLaPartie('combat-frappe-mortelle', true);
});
const g = () => banc.getState();
const vif = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const TOUCHE = { hit: true, cleave: false } as AttackResult;
const RETENU = { hit: true, cleave: false, retenu: true } as AttackResult;
const PRISE = { x: 11, y: 10 }, DEPART = { x: 10, y: 10 };

const combattant = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, reste: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp, characteristics: CARS, wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
  weapons: [{ uid: `lame-${id}`, label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, pos, ...reste,
}) as unknown as Combatant;

type Chute = 'mort' | 'inconscient';
/** `frappeur` vient de coucher `victime`, dont la voisine reste à portée de la case qu'elle libère. */
function coucher(camp: 'groupe' | 'ennemis', chute: Chute, victime: Partial<Combatant> = {}): void {
  const autre = camp === 'groupe' ? 'ennemis' : 'groupe';
  poser(banc, [combattant('frappeur', camp, DEPART), combattant('victime', autre, PRISE, victime), combattant('voisine', autre, { x: 12, y: 10 })], 'frappeur');
  banc.setState({ party: g().battle!.combatants.filter((c) => c.camp === 'groupe') });
  const v = vif('victime');
  poserLesBlessures(v, { ...v.wounds, current: 0 });
  if (chute === 'mort') v.dead = true; else poserLEtat(v, COND.inconscient, 1, g().catalogue, { auteur: 'frappeur' });
  projeterLesEtats(vif('voisine'), [{ id: 'surpris', value: 1 }]);
}
const FIGURANT = { porteurDeFiche: FICHE_DE_TEST };
const IMPORTANT = { porteurDeFiche: FICHE_DE_TEST, important: true };

/** Les cibles que l'automate `frappeur` frappe à la suite de `res`, et sa case. */
function suiteDeLIA(res: AttackResult, jouer = () => autoCleave(g, banc.setState, vif('frappeur'), vif('victime'), res)): [string[], Combatant['pos']] {
  const frappes: string[] = [];
  const off = bus.on(EVT.ANIM_ATTACK, (e: { to: string }) => frappes.push(e.to));
  try { jouer(); draineCascade(g); } finally { off?.(); }
  return [frappes, vif('frappeur').pos];
}

describe('la Frappe Mortelle de l’IA', () => {
  it.each<[string, Chute, AttackResult, boolean]>([
    ['le héros mort l’ouvre', 'mort', TOUCHE, true],
    ['le héros Inconscient ne l’ouvre pas', 'inconscient', TOUCHE, false],
  ])('%s', (_nom, chute, res, ouvre) => {
    coucher('ennemis', chute);
    const [frappes, pos] = suiteDeLIA(res);
    expect([frappes, pos]).toMatchObject(ouvre ? [['voisine'], PRISE] : [[], DEPART]);
  });

  it('le maillon que l’Inconscient reçoit arrête la chaîne ; celui qui tue la poursuit', () => {
    for (const [chute, suivantes, pos] of [['inconscient', [], DEPART], ['mort', ['voisine'], PRISE]] as const) {
      coucher('ennemis', chute);
      const maillon = { hitIds: ['victime'], n: 0, bcc: 4, fm: true };
      expect(suiteDeLIA(TOUCHE, () => resumeCleaveChain(g, banc.setState, vif('frappeur'), vif('victime'), maillon, TOUCHE))).toMatchObject([suivantes, pos]);
    }
  });

  it('le héros que son Destin fait survivre n’est pas tué', () => {
    coucher('ennemis', 'inconscient', { fate: 1 });
    const v = vif('victime');
    const avant = instantaneAvantLeCoup(v);
    finalizeHeroDeath(g, banc.setState, v, avant, [], vif('frappeur'));
    expect(g().pendingFateSave?.heroId).toBe('victime');
    g().fenetreChoisir('destin', 'issue', 'survivre');
    expect([vif('victime').dead ?? false, isOutOfAction(vif('victime'), g().catalogue)]).toEqual([false, true]);
    expect(suiteDeLIA(TOUCHE)).toMatchObject([[], DEPART]);
  });

  it('le balayage de Taille part d’une touche, mais ne prend la case que d’un tué (LDB 85 l.362)', () => {
    const taille = { hit: true, cleave: true } as AttackResult;
    coucher('ennemis', 'inconscient');
    vif('voisine').pos = { x: 10, y: 11 };
    expect(suiteDeLIA(taille)).toMatchObject([['voisine'], DEPART]);
  });
});

describe('la Frappe Mortelle du héros', () => {
  it.each<[string, Chute, Partial<Combatant>, AttackResult, boolean]>([
    ['l’adversaire mort l’ouvre', 'mort', IMPORTANT, TOUCHE, true],
    ['le figurant que la Mort subite sort l’ouvre', 'inconscient', FIGURANT, TOUCHE, true],
    ['le même, sous un coup retenu, ne l’ouvre pas', 'inconscient', FIGURANT, RETENU, false],
    ['l’adversaire important Inconscient ne l’ouvre pas', 'inconscient', IMPORTANT, TOUCHE, false],
  ])('%s', (_nom, chute, victime, res, ouvre) => {
    coucher('groupe', chute, victime);
    maybeHeroCleave(g, banc.setState, vif('frappeur'), vif('victime'), res, false);
    expect([g().pendingCleave?.hitIds, vif('frappeur').pos]).toMatchObject(ouvre ? [['victime'], PRISE] : [undefined, DEPART]);
  });

  it('l’enchaînement s’arrête sur l’Inconscient, se poursuit sur le tué', () => {
    for (const [chute, poursuit] of [['inconscient', false], ['mort', true]] as const) {
      coucher('groupe', chute, IMPORTANT);
      banc.setState({ pendingCleave: { attackerId: 'frappeur', count: 0, hitIds: [], fm: true } as never });
      maybeHeroCleave(g, banc.setState, vif('frappeur'), vif('victime'), TOUCHE, true);
      expect([!!g().pendingCleave, vif('frappeur').pos]).toMatchObject([poursuit, poursuit ? PRISE : DEPART]);
    }
  });
});
