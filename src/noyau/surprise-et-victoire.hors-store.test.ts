/**
 * Deux gains d'Avantage du Livre de base, par la porte unique de l'élan : attaquer un ennemi Surpris (LDB 14 l.202 ; AA 84 l.21),
 * mettre hors de combat un PNJ important ou la némésis du groupe (LDB 14 l.205 ; AA 84 l.23). #7974
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, MELEE, reluDans } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { lancerLAttaque } from './attaque.testkit';
import { draineCascade } from './cascade.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { previewAttack } from './combat/apercu';
import { applyIncomingAdvantage } from './combat/arme';
import { openAttackCascade } from './combat/attaque';
import { checkBattleOver } from './combat/finDeCombat';
import { hitProbability } from './monde/chanceDeToucher';
import { valeurDeLaVictoire } from './monde/valeurDUneManoeuvre';
import { mirrorPools } from '../engine/advantagePool';
import { poserLEtat } from '../engine/poseDesEtats';
import { elanDe } from '../engine/elan';
import { faitsDe } from '../engine/faits';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { COND } from '../engine/etatsNommes';

const OPTION = 'combat-aa-avantage-groupe';
const ARC = { label: 'Arc', type: 'distance', range: 60, damage: { plusBF: false, flat: 4 }, qualities: [], uid: 'arc' } as unknown as Weapon;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
afterEach(() => { vi.restoreAllMocks(); retablirLaPartie(OPTION); });
const g = () => banc.getState();
const vif = (c: Combatant) => reluDans(g, c);

/** H et E au contact, un second adversaire debout pour que le combat dure ; en Avantage de groupe, réserves vides. */
function duel(enGroupe = false): { H: Combatant; E: Combatant } {
  if (enGroupe) reglerLaPartie(OPTION, true);
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  for (const c of [H, E]) Object.assign(vif(c), { wounds: { ...vif(c).wounds, current: 30, max: 30 }, conditions: [], traits: [], weapons: [{ ...MELEE, uid: `lame-${c.id}` }] });
  const battle = g().battle!;
  const tiers = { ...structuredClone(vif(E)), id: 'tiers', dead: false, pos: { x: 18, y: 18 }, engagedWith: [] };
  const combatants = [...battle.combatants, tiers];
  const pools = enGroupe ? { groupe: 0, ennemis: 0 } : undefined;
  if (pools) mirrorPools(pools, combatants);
  banc.setState({ battle: { ...battle, combatants, order: [...battle.order, tiers.id], ...(pools ? { advantagePools: pools } : {}) } });
  return { H: vif(H), E: vif(E) };
}
const surprendre = (c: Combatant) => poserLEtat(c, COND.surpris, 1, g().catalogue);

describe('Surprise (LDB 14 l.202 ; AA 84 l.21)', () => {
  it.each([['à la lame', MELEE], ['à l’arc', ARC]])('attaquer %s un ennemi Surpris donne +1, au héros comme à l’adversaire ; sur un autre, rien', (_cas, arme) => {
    const { H, E } = duel();
    for (const [attaquant, cible] of [[H, E], [E, H]]) {
      applyIncomingAdvantage(g, banc.setState, attaquant, cible, arme);
      expect(elanDe(attaquant)).toBe(0);
      surprendre(cible);
      applyIncomingAdvantage(g, banc.setState, attaquant, cible, arme);
      expect([elanDe(attaquant), attaquant.gainedAdvThisRound]).toEqual([1, true]);
    }
  });

  it('l’attaque du joueur : le gain vaut +10 dès ce jet, l’aperçu l’a annoncé', () => {
    const { H, E } = duel();
    surprendre(E);
    const annonce = previewAttack(g, H, E).target;
    const sansLui = previewAttack(g, H, { ...E, conditions: [] }).target;
    expect(annonce).toBe(sansLui + 30); // +20 de l'État (LDB 16 l.135), +10 de l'Avantage (LDB 14 l.213)
    imposerLesD100(5, 95);
    openAttackCascade(g, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(g());
    expect([elanDe(vif(H)), attaqueEnCours(g())?.result?.attackerDetail?.target]).toEqual([1, annonce]);
  });

  it('en Avantage de groupe, le gain va à la réserve et ne pèse pas sur le jet', () => {
    const { H, E } = duel(true);
    surprendre(E);
    expect(previewAttack(g, H, E).target).toBe(previewAttack(g, H, { ...E, conditions: [] }).target + 20);
    applyIncomingAdvantage(g, banc.setState, H, E, MELEE);
    expect(g().battle!.advantagePools).toEqual({ groupe: 1, ennemis: 0 });
  });

  it('l’IA compte le gain dans sa chance de toucher', () => {
    const { H, E } = duel();
    const chance = () => hitProbability(E, H, E.weapons[0], { kind: 'melee' }, g().catalogue);
    const avant = chance();
    surprendre(H);
    expect(chance() - avant).toBeCloseTo(0.3);
  });
});

describe('Victoire (LDB 14 l.205 ; AA 84 l.23)', () => {
  const RANGS = [['un figurant', {}, 0], ['un PNJ important', { important: true }, 1], ['la némésis du groupe', { important: true, nemesis: true }, 2]] as const;
  const gains = (c: Combatant) => faitsDe(g().battle!.log.map((e) => e.entree)).flatMap((f) => (f.genre === 'avantage' && f.cible === c.id ? [f.valeur] : []));
  const abattre = (c: Combatant, par: Combatant | null) => {
    poserLEtat(c, COND.inconscient, 1, g().catalogue, { auteur: par?.id ?? null });
    checkBattleOver(g, banc.setState);
    draineCascade(g, 20);
  };

  it.each(RANGS)('mettre hors de combat %s', (_cas, rang, gain) => {
    const { H, E } = duel();
    Object.assign(E, rang);
    abattre(E, H);
    expect([elanDe(vif(H)), gains(H)]).toEqual([gain, gain ? [gain] : []]);
  });

  it.each(RANGS)('en Avantage de groupe, la réserve du vainqueur reçoit le gain : %s', (_cas, rang, gain) => {
    const { H, E } = duel(true);
    Object.assign(E, rang);
    abattre(E, H);
    expect(g().battle!.advantagePools).toEqual({ groupe: gain, ennemis: 0 });
  });

  it('sans vainqueur, personne ne gagne ; achever un PNJ important déjà hors de combat ne donne rien', () => {
    const { H, E } = duel();
    E.important = true;
    abattre(E, null);
    const tombe = vif(E);
    tombe.dead = true;
    tombe.deces = { genre: 'coup', assaillantId: H.id };
    checkBattleOver(g, banc.setState);
    expect([elanDe(vif(H)), gains(H)]).toEqual([0, []]);
  });

  it.each([['chacun son Avantage', false], ['Avantage de groupe', true]])('l’IA y tient plus qu’à un figurant : %s', (_cas, enGroupe) => {
    const { H, E } = duel(enGroupe);
    const [figurant, important, nemesis] = RANGS.map(([, rang]) => valeurDeLaVictoire(E, { ...H, ...rang }, g().catalogue));
    expect(figurant).toBe(0);
    expect(important).toBeGreaterThan(0);
    expect(nemesis).toBeGreaterThan(important);
  });
});
