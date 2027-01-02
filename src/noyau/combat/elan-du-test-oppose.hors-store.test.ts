/** L'élan du Test opposé de combat, au goulot des étapes et au Test déclenché jeté sur place.
 *  LDB 13 l.125 ; LDB 14 l.206, l.217 ; AA 84 l.24 ; CRB 037 l.11, l.17 */
import { describe, expect, it } from 'vitest';
import type { Composition } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from '../combatDeTest.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { imposerLesD100 } from '../battleRng.testkit';
import { elanDe, plafondDElan, poserLElan } from '../../engine/elan';
import { faitsDe } from '../../engine/faits';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { issue } from '../../engine/tests.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { fixtureText } from '../../i18n/fixtureText';
import type { GenreDeCascade } from '../tablesPosees';
import { CONTRE_SORT_KIND } from './contreSort';
import { departagerLElan, elanDeLEtape, type CampDOppose } from './elanDeLOppose';
import { fireTriggers } from '../declenchement';
import { testScene } from '../../scenes/scene.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

const COEURS = { '4e': catalogueDuBanc, '5e': catalogueDuJeu5e };
type Coeur = keyof typeof COEURS;
const MELEE = { skill: { id: 'corps-a-corps', spec: 'base' } } as const;
const TIR = { skill: { id: 'projectiles', spec: 'arc' } } as const;
const FORCE = { characteristic: 'force' } as const;
/** Le jeteur a voulu l'opposition : c'est lui qui la déclenche. */
const INITIE = { defenderMustWin: true };
const marteau: Weapon = { label: 'Marteau de guerre', type: 'melee', damage: { plusBF: true, flat: 6 }, qualities: [{ id: 'assommante' }] };

function table(coeur: Coeur, regles: Composition['regles'] = {}): { banc: Banc; H: Combatant; E: Combatant; vif: (c: Combatant) => Combatant; faits: () => [string, number][] } {
  const banc = ouvrirLeBanc({ catalogue: COEURS[coeur]({ ...SANS_DEROUTE, ...regles }) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  for (const c of [H, E]) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); poserLElan(c, 1); c.gainedAdvThisRound = undefined; }
  const vif = (c: Combatant) => reluDans(banc.getState, c);
  const faits = () => faitsDe(banc.getState().battle!.log.map((e) => e.entree)).flatMap((f): [string, number][] => (f.genre === 'avantage' ? [[f.cible, f.valeur]] : []));
  return { banc, H, E, vif, faits };
}

describe('le verdict d’un Test opposé', () => {
  it.each<[Coeur, string, CampDOppose['teste'], CampDOppose['teste'], number, number, boolean]>([
    ['4e', 'de Force', FORCE, FORCE, 2, 0, true],
    ['4e', 'de Corps à corps', MELEE, MELEE, 2, 0, true],
    ['4e', 'contre un tir', FORCE, TIR, 1, 0, false],
    ['5e', 'de Force', FORCE, FORCE, 1, 1, false],
    ['5e', 'de Corps à corps', MELEE, MELEE, 1, 0, true],
    ['5e', 'de Corps à corps contre une Force', MELEE, FORCE, 1, 1, true],
    ['5e', 'de Force contre un Corps à corps', FORCE, MELEE, 1, 0, false],
  ])('%s, %s : l’élan du vainqueur, du vaincu, et la marque du Round', (coeur, _nom, duGagnant, duPerdant, gagnant, perdant, marque) => {
    const { banc, H, E } = table(coeur);
    departagerLElan(banc.getState, { c: H, teste: duGagnant }, { c: E, teste: duPerdant }, { success: true }, INITIE);
    expect([elanDe(H), elanDe(E), !!H.gainedAdvThisRound]).toEqual([gagnant, perdant, marque]);
  });

  it.each<Coeur>(['4e', '5e'])('%s, au plafond : le gain marque le Round sans rien ajouter (LDB 14 l.217)', (coeur) => {
    const { banc, H, E } = table(coeur);
    const plafond = Math.min(plafondDElan(H, banc.getState().catalogue), 50);
    poserLElan(H, plafond);
    departagerLElan(banc.getState, { c: H, teste: MELEE }, { c: E, teste: MELEE }, { success: true }, INITIE);
    expect(!!H.gainedAdvThisRound).toBe(true);
  });

  it('à égalité, avant le premier Round ou sans fiche en face : rien ne bouge pour l’absent', () => {
    const { banc, H, E } = table('4e');
    expect(departagerLElan(banc.getState, { c: H, teste: FORCE }, { c: E, teste: FORCE }, { success: false, statuQuo: true }, INITIE)).toEqual([]);
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, round: 1, turn: -1 } });
    expect(departagerLElan(banc.getState, { c: H, teste: FORCE }, { c: E, teste: FORCE }, { success: true }, INITIE)).toEqual([]);
    banc.setState({ battle });
    departagerLElan(banc.getState, { c: H, teste: FORCE }, { c: undefined, teste: undefined }, { success: true }, INITIE);
    expect([elanDe(H), elanDe(E)]).toEqual([2, 1]);
  });

  it.each([[true, 1], [false, 0]] as const)('Avantage de groupe : le déclencheur seul gagne (AA 84 l.24), héros déclencheur %s', (declenche, gain) => {
    const { banc, H, E } = table('4e', { 'combat-aa-avantage-groupe': true });
    const avant = banc.getState().battle!.advantagePools!.groupe!;
    departagerLElan(banc.getState, { c: H, teste: FORCE }, { c: E, teste: FORCE }, { success: true }, { defenderMustWin: declenche });
    expect(banc.getState().battle!.advantagePools!.groupe! - avant).toBe(gain);
  });
});

describe('l’étape opposée, selon son genre et qui la déclenche', () => {
  const jet = (success: boolean) => ({ roll: success ? 5 : 95, target: 40, ...issue(success ? 4 : -5, success), isDouble: false });
  /** L'élan que porte une étape `kind` de Force que H remporte ou perd contre E, et ce qu'en gardent les deux et la réserve des alliés. */
  const jouee = (coeur: Coeur, kind: GenreDeCascade, gagne: boolean, meta: { defenderMustWin?: true; sansElan?: true } = {}, groupe = false) => {
    const { banc, H, E } = table(coeur, groupe ? { 'combat-aa-avantage-groupe': true } : {});
    const { sansElan, ...opposed } = meta, avant = { ...banc.getState().battle!.advantagePools };
    elanDeLEtape(banc.getState, {
      kind, actorId: H.id, teste: FORCE, result: jet(gagne),
      meta: { opposed: { aT: jet(false), attackerId: E.id, attackerName: fixtureText(E.label), test: FORCE, ...opposed }, ...(sansElan ? { freeAttack: { targetId: H.id, cap: 1, key: 'k', sansElan } } : {}) },
    });
    const { groupe: allies = 0, ennemis: adversaires = 0 } = banc.getState().battle!.advantagePools ?? {};
    return groupe ? [allies - (avant.groupe ?? 0), adversaires - (avant.ennemis ?? 0)] : [elanDe(H), elanDe(E)];
  };

  it.each<[Coeur, boolean, number[]]>([['4e', true, [2, 0]], ['4e', false, [0, 2]], ['5e', true, [1, 1]], ['5e', false, [1, 1]]])('%s, remportée %s : les deux camps', (coeur, gagne, elans) => {
    for (const kind of ['distraire', 'liberation', 'intimider', 'contactDuSort', 'defenseDeManoeuvre', 'testDeclenche', CONTRE_SORT_KIND] as const) expect(jouee(coeur, kind, gagne), kind).toEqual(elans);
  });

  it.each<[GenreDeCascade, { defenderMustWin?: true }, number[], number[]]>([
    ['testDeclenche', {}, [0, 0], [0, 1]],
    ['testDeclenche', { defenderMustWin: true }, [1, 0], [0, 0]],
    ['defenseDeManoeuvre', {}, [0, 0], [0, 1]],
    ['contactDuSort', {}, [0, 0], [0, 1]],
    ['distraire', { defenderMustWin: true }, [1, 0], [0, 0]],
    [CONTRE_SORT_KIND, {}, [1, 0], [0, 0]],
  ])('en Avantage de groupe, %s %o : le déclencheur seul gagne (AA 84 l.24)', (kind, meta, remportee, perdue) => {
    expect([jouee('4e', kind, true, meta, true), jouee('4e', kind, false, meta, true)]).toEqual([remportee, perdue]);
  });

  it('l’engin qui éperonne ne gagne ni ne perd rien, sa victime si (EW 18 l.37)', () => {
    expect([jouee('4e', 'testDeclenche', true, { sansElan: true }), jouee('4e', 'testDeclenche', false, { sansElan: true })]).toEqual([[2, 1], [0, 1]]);
  });

  it('l’attaque d’Avantage et l’Esquive d’un coup règlent la leur', () => {
    for (const kind of ['coupDAvantage', 'esquiveDuJet'] as const) expect(jouee('4e', kind, true), kind).toEqual([1, 1]);
  });
});

describe('le Test déclenché opposé', () => {
  it('la victime du joueur : l’étape validée donne et ôte l’Avantage, et le journal le dit', () => {
    const { banc, H, E, vif, faits } = table('4e');
    imposerLesD100(99, 1); // la Force de E figée, puis la Résistance de H
    fireTriggers(banc.getState, E, 'onHit', { victim: H, weapon: marteau, location: 'tete', set: banc.setState });
    expect(faits(), 'rien avant le dé').toEqual([]);
    avanceEtapeCascade(banc.getState);
    expect([elanDe(vif(H)), elanDe(vif(E)), !!vif(H).gainedAdvThisRound]).toEqual([2, 0, true]);
    expect(faits()).toEqual([[H.id, 1], [E.id, -1]]);
  });

  it('le déclencheur du joueur jette dans sa fenêtre : le même élan', () => {
    const { banc, H, E, vif, faits } = table('4e');
    imposerLesD100(1, 99); // la Force de H, puis la Résistance de E
    fireTriggers(banc.getState, H, 'onHit', { victim: E, weapon: marteau, location: 'tete', set: banc.setState });
    expect(faits(), 'rien avant le dé').toEqual([]);
    avanceEtapeCascade(banc.getState);
    expect([elanDe(vif(H)), elanDe(vif(E)), !!vif(H).gainedAdvThisRound]).toEqual([2, 0, true]);
  });
});
