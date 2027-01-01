/** Un sommeil dure ce que dure le Sort qui le porte, et ce qui bouscule le dormeur l'éveille (LDB 47 l.275) ; un Dôme ou un Bouclier
 *  anti-flèches pose UNE zone autour de son lanceur, dont la couverture se lit au moment du coup (LDB 47 l.28, l.354, l.408). */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../../data';
import { hasCondition} from '../../engine/conditions';
import { dissipateSpell } from '../../engine/dispel';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { armeDeTest } from '../../engine/objetsDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import type { Banc } from '../banc.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesSorts, sortDeTest } from '../sortDeTest.testkit';
import { cat, finDuRound, jet, lancer, loin, lu, mage, ouvrir, pion, type Coeur } from '../sortsJoues.testkit';
import { reveillerAuContact } from './coup';
import { effrayerDuBruit } from './entreeDansLAura';
import { domeWardTraits, wardedAgainst } from './hitModifiers';
import { applyCast } from './resolutionDuSort';
import { applyAttackResult } from './toucheDuCoup';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { poserLesBlessures } from '../../engine/characteristics';
import { naitreLaTouche } from '../../engine/modeDeCombat';

const effet = (on: 'target' | 'caster', ops: GameOp[]) => ({ effects: { kind: 'effet', effet: { type: 'ops', on, ops } } }) as unknown as Partial<SpellData>;
const DUREE = { duration: { kind: 'rounds', value: { bonusOf: 'force-mentale' } } } as Partial<SpellData>;
const SOMMEIL = sortDeTest('sommeil-porte', {
  ...DUREE, range: { kind: 'touch' }, target: { kind: 'count', n: 1 },
  ...effet('target', [
    { op: 'condition', id: { id: 'inconscient' }, carried: true },
    { op: 'effetsDeclenches', effects: [{ trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'inconscient' } }] } } }] },
  ] as GameOp[]),
});
const ZONE = { ...DUREE, range: { kind: 'self' }, target: { kind: 'area', span: 'diameter', metres: { bonusOf: 'force-mentale' } } } as Partial<SpellData>;
const DOME = sortDeTest('dome-de-fixture', { ...ZONE, ...effet('caster', [{ op: 'domeWard', trait: { id: 'protection', value: 6 } }] as GameOp[]) });
const BOUCLIER = sortDeTest('bouclier-de-fixture', { ...ZONE, ...effet('caster', [{ op: 'arrowWard' }] as GameOp[]) });
poserLesSorts(SOMMEIL, DOME, BOUCLIER);

describe('un sommeil porté par son Sort (LDB 47 l.275)', () => {
  const endormir = (plus: Partial<Combatant> = {}, coeur: Coeur = '4e') => {
    const b = ouvrir(coeur, [mage(), pion('d', 'ennemis', 6, plus), loin()]);
    lancer(b, SOMMEIL.id, { sur: ['d'] });
    return b;
  };
  const dort = (b: Banc) => hasCondition(lu(b, 'd'), 'inconscient', cat(b));
  const rounds = (b: Banc, n: number) => { for (let i = 0; i < n; i++) finDuRound(b, { de: 99 }); return dort(b); };
  const toucher = (b: Banc) => applyAttackResult(b.getState, b.setState, lu(b, 'mage'), lu(b, 'd'), armeDeTest('dague'), naitreLaTouche({
    attackerRoll: 30, netSL: 0, location: 'corps', damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'), { suite: { passe: PASSE } });

  it('dure le (Bonus de Force Mentale) du lanceur, et la Surincantation de Durée l’allonge', () => {
    const simple = endormir();
    expect([rounds(simple, 3), rounds(simple, 1)]).toEqual([true, false]);
    const allonge = ouvrir('4e', [mage(), pion('d', 'ennemis', 6), loin()]);
    applyCast(allonge.getState, allonge.setState, PASSE, lu(allonge, 'mage'), [lu(allonge, 'd')], SOMMEIL as SpellData, jet(2), false, undefined, { durationMult: 2, overcastDurationSteps: 1 });
    expect([rounds(allonge, 7), rounds(allonge, 1)]).toEqual([true, false]);
  });
  it('la Dissipation l’ôte', () => {
    const b = endormir();
    dissipateSpell([lu(b, 'd')], SOMMEIL.id, 'mage', [], cat(b));
    expect(dort(b)).toBe(false);
  });
  it.each([
    ['une Touche sans perte de Blessures', toucher],
    ['qui le déplace ou le bouscule', (b: Banc) => reveillerAuContact(b.getState, b.setState, lu(b, 'd'))],
    ['un bruit fort', (b: Banc) => effrayerDuBruit(b.getState, b.setState, lu(b, 'mage'), () => {})],
  ] as const)('%s l’éveille', (_nom, deranger) => {
    const b = endormir();
    expect(dort(b)).toBe(true);
    deranger(b);
    expect([dort(b), lu(b, 'd').wounds.current]).toEqual([false, 60]);
  });
  it('l’Inconscient des Blessures ne cède à rien de cela, même sous le Sort (LDB 16 l.113)', () => {
    const b = endormir();
    poserLesBlessures(lu(b, 'd'), { ...lu(b, 'd').wounds, current: 0 });
    poserLEtat(lu(b, 'd'), 'inconscient', 1, cat(b), { auteur: null });
    reveillerAuContact(b.getState, b.setState, lu(b, 'd'));
    toucher(b);
    dissipateSpell([lu(b, 'd')], SOMMEIL.id, 'mage', [], cat(b));
    expect(dort(b)).toBe(true);
  });
  it('au cœur 5e, le sommeil d’un Sort engage la mort par Critiques, et sa fin attend celle du saignement (CRB 038 l.92 ; CRB 042 l.55)', () => {
    const b = endormir({ criticalWounds: 4 }, '5e');
    expect(lu(b, 'd').roundsAvantMortParCritiques).toBe(3);
    lu(b, 'd').criticalWounds = 0;
    poserLEtat(lu(b, 'd'), 'hemorragique', 1, cat(b), { auteur: null });
    expect(rounds(b, 5)).toBe(true);
    retirerLEtat(lu(b, 'd'), 'hemorragique', 1, cat(b));
    expect(dort(b)).toBe(false);
  });
});

describe('une garde de zone : une par lancer, autour du lanceur (LDB 47 l.28, l.354, l.408)', () => {
  const FLECHE = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, qualities: [], organicProjectile: true } as unknown as Weapon;
  /** Le mage en 5, cases de 1 m, Bonus de Force Mentale 4 : la zone va de 3 à 7. */
  const sous = (id: string, pas = 0) => {
    const b = ouvrir('4e', [mage(), pion('ami', 'groupe', 3), pion('tard', 'groupe', 14), pion('dedans', 'ennemis', 7), loin()]);
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'mage'), lu(b, 'ami'), lu(b, 'dedans')], (id === DOME.id ? DOME : BOUCLIER) as SpellData, jet(2), false, undefined, { overcastZoneSteps: pas });
    const couvert = (qui: string, tireur: string): boolean => {
      const { battle, scene } = b.getState();
      const args = [battle!.combatants, lu(b, tireur), lu(b, qui)] as const;
      return id === DOME.id ? domeWardTraits(...args, scene).length > 0 : wardedAgainst(...args, FLECHE, scene, cat(b));
    };
    return { b, couvert };
  };
  it.each([['Dôme', DOME.id], ['Bouclier anti-flèches', BOUCLIER.id]])('%s : couvre du dehors, jamais d’un tireur dans la zone, fût-il loin du couvert', (_nom, id) => {
    const { b, couvert } = sous(id);
    expect([couvert('ami', 'loin'), couvert('ami', 'dedans')]).toEqual([true, false]);
    expect(b.getState().battle!.combatants.flatMap((c) => (c.activeEffects?.some((e) => e.domeWard ?? e.arrowWard) ? [c.id] : []))).toEqual(['mage']);
  });
  it.each([['Dôme', DOME.id], ['Bouclier anti-flèches', BOUCLIER.id]])('%s : qui entre après le lancer est couvert, qui en sort ne l’est plus', (_nom, id) => {
    const { b, couvert } = sous(id);
    expect(couvert('tard', 'loin')).toBe(false);
    lu(b, 'tard').pos = { x: 6, y: 5 };
    lu(b, 'ami').pos = { x: 1, y: 5 };
    expect([couvert('tard', 'loin'), couvert('ami', 'loin')]).toEqual([true, false]);
  });
  it.each([['Dôme', DOME.id], ['Bouclier anti-flèches', BOUCLIER.id]])('%s : la Surincantation de Zone l’agrandit', (_nom, id) => {
    const enBord = (pas: number) => { const { b, couvert } = sous(id, pas); lu(b, 'tard').pos = { x: 9, y: 5 }; return couvert('tard', 'loin'); };
    expect([enBord(0), enBord(1)]).toEqual([false, true]);
  });
});
