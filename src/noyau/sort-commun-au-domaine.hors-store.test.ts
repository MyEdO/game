/** Un Sort d'Arcane commun se lance au Domaine de son lanceur, attributs compris. LDB 47 l.309 ; LDB 48 l.203, l.399 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { hasCondition } from '../engine/conditions';
import {
  castingNumberOf, castTestDRModsInconditionnels, castTestDRModsSurReussite, drDuJetDeFocalisation, evaluateCasting,
  evaluateMissile, resolveFocus, type CastResult,
} from '../engine/magic';
import type { CastingNumberMod } from '../engine/castingNumber';
import { desEnSuite } from '../engine/dice.testkit';
import { applyOps } from '../engine/ops';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { findSpellById } from '../data';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtLit } from './cascade.testkit';
import { applyCast } from './combatFlow';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.getState().ensemencerLeTirage(7);
});

const PA_DE_MAILLES = 2;
const lance: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(4), isCritical: false, isFumble: false };
const sort = (id: string) => findSpellById(id)!;

/** Un lanceur des Domaines `domaines`, face à une cible en cotte de mailles sur tout le corps. */
function duel(...domaines: string[]) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const { combatants } = banc.getState().battle!;
  const mage = combatants.find((c) => c.kind === 'heros')!;
  const [cible, ...autres] = combatants.filter((c) => c.kind === 'ennemi');
  autres.forEach((e) => { e.dead = true; });
  mage.talents = domaines.map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 }));
  mage.pos = { x: 10, y: 10 };
  cible.pos = { x: 11, y: 10 };
  cible.wounds = blessuresDeBase(40, 40, cible);
  cible.traits = [];
  cible.items = [{ ...itemFromTrappingById('cotte-de-mailles', idsDeTest)!, equipped: true }];
  recomputeLoadout(cible);
  return { mage, cible };
}

/** Le Projectile `id` par le chemin du jeu ; rend les Dégâts du Projectile et la cible après son application. */
function projeter({ mage, cible }: ReturnType<typeof duel>, id: string) {
  const touche = evaluateMissile(mage, cible, sort(id), lance);
  applyCast(banc.getState, banc.setState, mage, [cible], sort(id), touche, true);
  draineEtLit(banc.getState);
  return { degats: touche.damage!, cible: banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
}

describe('Projectile commun : l’attribut du Domaine de son lanceur', () => {
  it('Feu : la cible s’enflamme ; Métal et sans Domaine : non', () => {
    expect(hasCondition(projeter(duel('feu'), 'carreau').cible, 'en-flammes')).toBe(true);
    expect(hasCondition(projeter(duel('metal'), 'carreau').cible, 'en-flammes')).toBe(false);
    expect(hasCondition(projeter(duel(), 'carreau').cible, 'en-flammes')).toBe(false);
  });

  it('Métal : les PA de métal s’ajoutent aux Dégâts ; Feu et sans Domaine : non', () => {
    const nu = projeter(duel(), 'carreau').degats;
    expect(projeter(duel('metal'), 'carreau').degats).toBe(nu + PA_DE_MAILLES);
    expect(projeter(duel('feu'), 'carreau').degats).toBe(nu);
  });

  it('un sort propre d’un Domaine garde le sien, quel que soit celui du lanceur', () => {
    expect(hasCondition(projeter(duel('metal'), 'grands-feux-d-u-zhul').cible, 'en-flammes')).toBe(true);
    expect(projeter(duel('metal'), 'grands-feux-d-u-zhul').degats).toBe(projeter(duel(), 'grands-feux-d-u-zhul').degats);
  });
});

describe('Tests d’un sort commun : les modificateurs du Domaine de son lanceur', () => {
  const dr = (id: string, kind: 'incantation' | 'focalisation', sea: { atSea?: boolean; wind?: string }, ...domaines: string[]) => {
    const { mage } = duel(...domaines);
    mage.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    mage.items = [];
    return castTestDRModsInconditionnels(mage, kind, { spell: sort(id), sea });
  };

  it('Vent de la Lumière : -1 DR (VDM 04 l.50)', () => {
    expect([dr('carreau', 'incantation', {}, 'lumiere'), dr('carreau', 'focalisation', {}, 'lumiere')]).toEqual([-1, -1]);
    expect([dr('carreau', 'incantation', {}), dr('carreau', 'incantation', {}, 'metal')]).toEqual([0, 0]);
  });

  it('en mer : Feu et Cieux (MDG 02 l.182-184)', () => {
    expect([dr('carreau', 'focalisation', { atSea: true }, 'feu'), dr('carreau', 'focalisation', { atSea: true })]).toEqual([-1, 0]);
    expect(dr('carreau', 'incantation', { atSea: true, wind: 'violente-tempete' }, 'cieux')).toBe(1);
  });

  it('en mer, Vie : le DR de Focalisation double (MDG 02 l.186)', () => {
    const focalise = (...domaines: string[]) => drDuJetDeFocalisation(duel(...domaines).mage, sort('carreau'), { success: true, sl: 3 }, true).dr;
    expect([focalise('vie'), focalise('feu'), focalise()]).toEqual([6, 3, 3]);
  });

  it('en mer, Bête : Incantation critique sur un 0 (MDG 02 l.180)', () => {
    const critique = (...domaines: string[]) => evaluateCasting(duel(...domaines).mage, sort('carreau'), evaluateTest(20, cibleDuTest(70)), true).isCritical;
    expect([critique('bete'), critique('feu'), critique()]).toEqual([true, false, false]);
  });

  it('en mer, Bête : Focalisation critique sur un 0 (MDG 02 l.180)', () => {
    const critique = (...domaines: string[]) => {
      const { mage } = duel(...domaines);
      mage.characteristics['force-mentale'] = 60;
      mage.skills = [{ id: 'focalisation', spec: domaines[0], characteristic: 'force-mentale', advances: 10 }];
      return resolveFocus(mage, sort('carreau'), desEnSuite([20]), undefined, true).isCritical;
    };
    expect([critique('bete'), critique('feu')]).toEqual([true, false]);
  });

  it('un DR lié à un Domaine vaut pour le sort commun de ce Domaine', () => {
    const bonus = (...domaines: string[]) => {
      const { mage } = duel(...domaines);
      const avant = castTestDRModsSurReussite(mage, 'incantation', { spell: sort('carreau') });
      applyOps(mage, [{ op: 'skillDRBonus', skill: { id: 'langue', spec: 'magick' }, domaine: { id: 'feu' }, bonus: -2 }], { rng: desEnSuite([]), idNeuf: idsDeTest, auteurId: null, defaultDurationRounds: 1 });
      return castTestDRModsSurReussite(mage, 'incantation', { spell: sort('carreau') }) - avant;
    };
    expect([bonus('feu'), bonus('metal')]).toEqual([-2, 0]);
  });

  it('un NI réduit pour un Domaine l’est pour le sort commun de ce Domaine', () => {
    const reduction: CastingNumberMod = { delta: -1, scope: { domains: ['feu'] }, source: { book: 'vents-de-la-magie', page: 1 }, desc: 'Réduction de test.' };
    const ni = (...domaines: string[]) => castingNumberOf(sort('carreau'), {}, [reduction], duel(...domaines).mage);
    expect([ni('feu'), ni('metal'), ni()]).toEqual([3, 4, 4]);
  });
});
