/**
 * Se libérer d'Empêtré s'oppose aux seules sources qui tiennent encore. LDB 16 l.66 ; CRB 042 l.77 ; ZI 13 l.51-53 ; #7629
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { difficulteDeLEtat, stacks } from '../../engine/pionsDEtat';
import { echoirPionsLies, poserLEtat, retirerLEtat, sourceDeLEtat, type ModalitesDePose } from '../../engine/poseDesEtats';
import { tickDurations } from '../../engine/conditions';
import type { Combatant } from '../../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { appliquerLaRecuperation, resolveRecoverTest } from './recover';
import { poserLesBlessures } from '../../engine/characteristics';

const COEURS: [string, () => Catalogue, number][] = [['4e', () => catalogueDuBanc(), 2], ['5e', () => catalogueDuJeu5e(), 3]];

/** Lu d'une donnée, comme l'op qui le pose : sa pose nomme son auteur. #5347 */
const EMPETRE: string = 'empetre';

/** `drPourTrois` : les DR nets qui retirent trois pions. LDB 16 l.66 ; CRB 042 l.77 */
describe.each(COEURS)('cœur %s', (_coeur, catalogue, drPourTrois) => {
  const cat = catalogue();
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });
  const fort = (id: string, force: number, hors = false): Combatant => {
    const c = combattantDeTest({ id, label: id, camp: 'ennemis', dead: hors });
    c.characteristics = { ...c.characteristics, force };
    return c;
  };
  const empetrer = (c: Combatant, auteur: string | null, n: number, pose: ModalitesDePose['pose'] = {}, duree?: ModalitesDePose['duree']) =>
    poserLEtat(c, EMPETRE, n, cat, { auteur, pose, duree });
  const affronter = (c: Combatant, ...sources: Combatant[]) => resolveRecoverTest(c, 'empetre', { combatants: [c, ...sources] }, cat)!;
  const oppose = (c: Combatant, ...sources: Combatant[]) => {
    const { opposition: o, requireSL } = affronter(c, ...sources);
    return { contre: o?.jet.porteur ?? o?.value ?? null, seuil: requireSL ?? null };
  };
  const tenter = (c: Combatant, sources: Combatant[], netSL: number, success = true) => {
    const { entrave, struggleDamage } = affronter(c, ...sources);
    appliquerLaRecuperation(banc.getState, banc.setState, c, 'empetre', { entrave, struggleDamage, success, netSL }, undefined);
  };
  const tenants = (c: Combatant) => c.conditions.flatMap((x) => (x.pionsLies ?? []).map((p) => p.entrave?.sourceId)).sort();

  it.each<[string, ModalitesDePose['duree'], (c: Combatant) => void]>([
    ['en Rounds', { roundsLeft: 1 }, (c) => { tickDurations(c, cat); }],
    ['d’horloge', { depuis: 0, minutes: 60 }, (c) => echoirPionsLies(c, 60, [], cat)],
  ])('l’Empêtré d’un Sort échu, %s : le Test oppose la seule source restante, dans les deux ordres de pose', (_cas, duree, echoir) => {
    const loup = fort('loup', 35);
    for (const sortDAbord of [true, false]) {
      const c = combattantDeTest({ id: 'p' });
      const poses = [() => empetrer(c, 'mage', 2, { escapeStrength: 60 }, duree), () => empetrer(c, 'loup', 1)];
      for (const pose of sortDAbord ? poses : poses.reverse()) pose();
      expect(oppose(c, loup)).toEqual({ contre: 60, seuil: null });
      echoir(c);
      expect([stacks(c, 'empetre', cat), oppose(c, loup), sourceDeLEtat(c, 'empetre')]).toEqual([1, { contre: 'loup', seuil: null }, 'loup']);
    }
  });

  it('un Empêtré libre à côté du Sort échu : Test simple', () => {
    const c = combattantDeTest({ id: 'p' });
    empetrer(c, null, 1);
    empetrer(c, 'mage', 1, { escapeStrength: 60 }, { roundsLeft: 1 });
    tickDurations(c, cat);
    expect([stacks(c, 'empetre', cat), oppose(c)]).toEqual([1, { contre: null, seuil: null }]);
  });

  it('deux sources vivantes : la plus forte s’oppose, ses pions partent d’abord, puis ceux de l’autre', () => {
    const [ours, loup] = [fort('ours', 70), fort('loup', 35)];
    const tenu = () => {
      const c = combattantDeTest({ id: 'p' });
      empetrer(c, 'loup', 2);
      empetrer(c, 'ours', 2);
      return c;
    };
    const c = tenu();
    expect([sourceDeLEtat(c, 'empetre'), oppose(c, ours, loup)]).toEqual(['ours', { contre: 'ours', seuil: null }]);
    tenter(c, [ours, loup], 0);
    expect(tenants(c)).toEqual(['loup', 'loup', 'ours']);
    tenter(c, [ours, loup], 0);
    expect([tenants(c), oppose(c, ours, loup)]).toEqual([['loup', 'loup'], { contre: 'loup', seuil: null }]);
    const large = tenu();
    tenter(large, [ours, loup], drPourTrois);
    expect(tenants(large)).toEqual(['loup']);
  });

  it('une source hors de combat n’oppose plus rien : l’autre s’oppose ; seule, Test simple', () => {
    const [ours, loup] = [fort('ours', 70, true), fort('loup', 35)];
    const c = combattantDeTest({ id: 'p' });
    empetrer(c, 'loup', 1);
    empetrer(c, 'ours', 1);
    expect(oppose(c, ours, loup)).toEqual({ contre: 'loup', seuil: null });
    tenter(c, [ours, loup], 0);
    expect([tenants(c), oppose(c, ours, loup)]).toEqual([['ours'], { contre: null, seuil: null }]);
  });

  it('un filet barbelé à côté d’une poigne : son seuil d’abord, l’échec ajoute un pion du filet, et l’un parti l’autre tient', () => {
    const ours = fort('ours', 70);
    const c = combattantDeTest({ id: 'p' });
    poserLesBlessures(c, blessuresDeBase(30));
    empetrer(c, 'gobelin', 1, { escapeThreshold: 3, entangleOnFail: true, struggleDamage: 9 });
    empetrer(c, 'ours', 1);
    const avant = c.wounds.current;
    expect(oppose(c, ours)).toEqual({ contre: null, seuil: 3 });
    tenter(c, [ours], 0, false);
    expect(tenants(c)).toEqual(['gobelin', 'gobelin', 'ours']);
    expect(c.conditions[0].pionsLies?.[2].entrave).toEqual(c.conditions[0].pionsLies?.[0].entrave);
    expect(c.wounds.current).toBeLessThan(avant);
    tenter(c, [ours], 0);
    tenter(c, [ours], 0);
    const { opposition, entrave, struggleDamage } = affronter(c, ours);
    expect([tenants(c), opposition?.jet.porteur, entrave, struggleDamage]).toEqual([['ours'], 'ours', { sourceId: 'ours' }, undefined]);
  });

  // LDB 16 l.70 ; CRB 042 l.105
  it('la Difficulté d’un poison part avec ses pions, la plus dure des présentes tient', () => {
    const c = combattantDeTest({ id: 'p' });
    const difficulte = () => difficulteDeLEtat(c.conditions[0], cat);
    poserLEtat(c, 'empoisonne', 1, cat, { auteur: null });
    poserLEtat(c, 'empoisonne', 1, cat, { auteur: null, pose: { difficulty: 'difficile' } });
    poserLEtat(c, 'empoisonne', 1, cat, { auteur: null, pose: { difficulty: 'tresDifficile' }, duree: { roundsLeft: 1 } });
    expect(difficulte()).toBe('tresDifficile');
    tickDurations(c, cat);
    expect(difficulte()).toBe('difficile');
    retirerLEtat(c, 'empoisonne', 1, cat);
    expect(difficulte()).toBe('difficile');
  });
});
