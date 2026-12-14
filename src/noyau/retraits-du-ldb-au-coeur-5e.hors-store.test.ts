/**
 * Ce que le cœur 5e retire du LDB : agir en premier pour un Point de Chance, l'immunité de Psychologie et les
 * modificateurs de Critique payés en Détermination, « Je te renie ! », la fenêtre de conscience authorée et le refus
 * `'none'` d'un État porté. Chaque contrat a son témoin au cœur 4e. #6166 ; #1816 ; LDB 17 l.25, l.59-61, l.67 ;
 * LDB 20 l.170, l.188 ; CRB 025 l.7-11 ; CRB 042 l.33, l.137
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, catalogueDuBanc } from './banc.testkit';
import { canActFirst } from './turnEconomy';
import { gainCorruption } from './corruptionFlow';
import { draineCascade } from './cascade.testkit';
import { refusDeDetermination, raisonRefusDetermination, fenetreDetermination, syncDerivedConditions, derivedStacks } from '../engine/conditions';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { desDuTest } from '../engine/dice.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { t } from '../i18n';
import type { BattleState } from './etat';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';

const COEURS: readonly [Coeur, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', () => catalogueDuJeu5e()]];

describe('agir en premier pour un Point de Chance (LDB 17 l.25)', () => {
  const duel = (h: Combatant, e: Combatant): BattleState => ({ combatants: [h, e], order: [e.id, h.id], round: 2 }) as unknown as BattleState;
  it.each([['4e', true], ['5e', false]] as const)('au cœur %s, la Chance seule l’offre : %s', (coeur, offert) => {
    const h = combattantDeTest({ id: 'H', kind: 'heros', fortune: 1 });
    const e = combattantDeTest({ id: 'E', kind: 'ennemi' });
    expect(canActFirst(h, duel(h, e), coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc())).toBe(offert);
  });
});

describe('la Détermination sans État : immunité de Psychologie, modificateurs de Critique (LDB 17 l.59-60)', () => {
  it.each(COEURS)('au cœur %s', (coeur, cat) => {
    const h = combattantDeTest({ id: 'H', kind: 'heros', resolve: 2, fortune: 2 });
    expect(refusDeDetermination(h, undefined, cat())).toBe(coeur === '5e' ? t('houseRules.refus.horsCoeur', { id: 'determination', coeur: '5e' }) : undefined);
  });
});

describe('« Je te renie ! » (LDB 17 l.67)', () => {
  it.each(COEURS)('au cœur %s, un seuil raté', (coeur, catalogue) => {
    const cat = catalogue();
    const banc = ouvrirLeBanc();
    const a = combattantDeTest({ id: 'a', kind: 'heros', species: 'humains-reiklander', corruption: 5, resilience: 1 });
    a.characteristics.endurance = 1;
    a.characteristics['force-mentale'] = 1;
    banc.setState({ catalogue: cat, battle: null, party: [a], journal: [], pendingCorruption: null, pendingRenounce: null, corruptionQueue: [] });
    banc.getState().ensemencerLeTirage(13);
    gainCorruption(banc.getState, banc.setState, a, 1);
    banc.getState().jetLancer('corruption');
    banc.setState({ pendingCorruption: { ...banc.getState().pendingCorruption!, roll: 99, target: 5, sl: drFixe(-9), success: verdictFixe(false) } });
    banc.getState().jetValider('corruption');
    draineCascade(banc.getState);
    const lu = banc.getState().party.find((h) => h.id === a.id)!;
    expect({ renier: !!banc.getState().pendingRenounce, mutations: lu.mutations?.length ?? 0 })
      .toEqual(coeur === '5e' ? { renier: false, mutations: 1 } : { renier: true, mutations: 0 });
  });
});

describe('le retrait payé d’un État porté (LDB 17 l.61 ; CRB 025 l.11 ; CRB 042 l.137)', () => {
  /** Un porteur d'un effet de fixture dont le passif pose un État sous la fenêtre `fenetre`, au cœur `coeur`. */
  const porteur = (coeur: Coeur, fenetre: 'none' | { scale: 'clock'; minutes: number }) => {
    const cat = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc();
    const c = combattantDeTest({ id: 'P', kind: 'heros', resolve: 2, fortune: 2, activeEffects: [{
      label: 'Porteur', bonus: 0, duration: { scale: 'permanent' }, sourceSpellId: 'sort-de-fixture',
      passive: [{ op: 'condition', id: { id: 'extenue' }, resolveWindow: fenetre }],
    }] } as Partial<Combatant>);
    syncDerivedConditions(c, cat);
    expect(derivedStacks(c, 'extenue', cat), 'l’effet de fixture ne porte pas son État').toBe(1);
    return { c, cat };
  };

  it.each(COEURS)('au cœur %s, la fenêtre `none` refuse au 4e seul, et le 5e rend l’État en fin de Round', (coeur) => {
    const { c, cat } = porteur(coeur, 'none');
    expect({ refus: !!raisonRefusDetermination(c, 'extenue', cat), fenetre: fenetreDetermination(c, 'extenue', 0, desDuTest, cat) })
      .toEqual(coeur === '5e' ? { refus: false, fenetre: { scale: 'rounds', left: 1 } } : { refus: true, fenetre: undefined });
  });

  it.each(COEURS)('au cœur %s, la fenêtre authorée en minutes ne vaut qu’au 4e', (coeur) => {
    const { c, cat } = porteur(coeur, { scale: 'clock', minutes: 5 });
    expect(fenetreDetermination(c, 'extenue', 100, desDuTest, cat))
      .toEqual(coeur === '5e' ? { scale: 'rounds', left: 1 } : { scale: 'clock', until: 105 });
  });
});
