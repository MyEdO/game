/**
 * Le coup encaissé hors bataille (#3892) : le flux EXISTANT `applyAttackResult`, `battle` nul, l'assaillant passé
 * par valeur (ni en bataille, ni au groupe). `.claude/rules/moteur-et-flux.md:13`.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { draineCascade } from './cascade.testkit';
import { heroDuDuel } from './combatDeTest.testkit';
import { catalogueDeCibleInconsciente, frapper, frapperEnPrevoyant, horsBataille } from './coupHorsBataille.testkit';
import { critiquesDe } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { catalogueDuBanc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { blesseDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { coupApplique } from '../engine/toucheResolue';
import { hasCondition } from '../engine/conditions';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { t as tr } from '../i18n';
import { nomDe } from '../engine/nom';
import { texteRedige } from '../hote/journal.testkit';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { porteurParId } from './monde/combatants';
import { poserLesBlessures } from '../engine/characteristics';

/** Une entrée du journal telle que l'hôte la rédige. */

afterEach(() => {
  vi.restoreAllMocks();
});

describe('coup encaissé hors bataille, assaillant par valeur (#3892)', () => {
  it('touche simple : Blessures retirées, la ligne du coup au journal, le groupe renouvelé (`touchActors`)', () => {
    const { banc, H, E } = horsBataille(testScene());
    const avant = H.wounds.current;
    const groupe = banc.getState().party;
    const res = frapper(banc, E, H, [23, 95]);
    expect(res.hit && !!res.woundsLost).toBe(true);
    expect(H.wounds.current).toBe(avant - res.woundsLost!);
    expect(banc.getState().journal).toContainEqual(coupApplique(res));
    expect(banc.getState().party).not.toBe(groupe);
  });

  it('Critique sur un double réussi malgré l’échange perdu : LDB 13 l.183 ; LDB 14 l.3', () => {
    const { banc, H, E } = horsBataille(testScene());
    const res = frapper(banc, E, H, [22, 12]);
    draineCascade(banc.getState);
    expect(res.hit).toBe(false);
    expect(res.attackerDetail).toMatchObject({ roll: 22, success: true });
    expect(H.criticalWounds).toBe(1);
  });

  it('Critique létal du double, Destin > 0 : `pendingFateSave` désigne l’assaillant par valeur', () => {
    const { banc, H, E } = horsBataille(testScene());
    expect(H.fate ?? 0).toBeGreaterThan(0);
    frapper(banc, E, H, [22, 12, 1, 100]);
    draineCascade(banc.getState);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: H.id, source: 'hit', cause: { genre: 'coup', assaillantId: E.id } });
    expect(H.dead).toBeFalsy();
  });

  it.each([['ldb', undefined], ['ldb', true], ['aa', undefined], ['aa', true]] as const)('Mort subite, sous %s, d’un figurant frappé par le héros, qui en meurt : %s (LDB 18 l.46 ; AA 45 l.43)', (blessures, meurtSubitement) => {
    const { banc, H } = horsBataille(testScene());
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': blessures }));
    const figurant = blesseDeTest(3, { id: 'figurant', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, label: 'Figurant', meurtSubitement });
    const res = frapper(banc, H, figurant, [23, 95]);
    expect(res.woundsLost!).toBeGreaterThan(3);
    expect([isOutOfAction(figurant, banc.getState().catalogue), !!figurant.dead]).toEqual([true, !!meurtSubitement]);
  });

  it('perte de Surpris après la première tentative de toucher : LDB 16 l.139', () => {
    const { banc, H, E } = horsBataille(testScene());
    poserLEtat(H, 'surpris', 1, catalogueDuProcessus());
    frapper(banc, E, H, [23, 95]);
    expect(hasCondition(H, 'surpris')).toBe(false);
  });

  it('mort-auto d’un héros Inconscient, Destin > 0 : `pendingFateSave` posé, rien ne lève : LDB 16 l.113', () => {
    const { banc, H, E } = horsBataille(testScene(), catalogueDeCibleInconsciente('mort-auto'));
    poserLEtat(H, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    const res = frapper(banc, E, H, [23]);
    expect(res.autoKill).toBe(true);
    expect(banc.getState().pendingFateSave).toMatchObject({ heroId: H.id, cause: { genre: 'coup', assaillantId: E.id } });
  });

  it('mort-auto d’un héros Inconscient sans Destin : mort, constatée par le balayage du verbe : LDB 16 l.113 ; #5347', () => {
    const { banc, H, E } = horsBataille(testScene(), catalogueDeCibleInconsciente('mort-auto'));
    H.fate = 0;
    poserLEtat(H, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [23]);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    const h = porteurParId(banc.getState(), H.id)!;
    expect({ dead: h.dead, slainNotified: h.slainNotified, mortNotifiee: h.mortNotifiee }).toEqual({ dead: true, slainNotified: true, mortNotifiee: true });
    expect(banc.getState().pendingFateSave).toBeNull();
  });

  it('Martyr : le prêtre du groupe encaisse à la place de la cible : LDB 43 l.107', () => {
    const { banc, H, E } = horsBataille(testScene());
    const pretre = heroDuDuel();
    pretre.id = 'pretre';
    pretre.label = 'Prêtre';
    banc.setState({ party: [H, pretre] });
    H.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: pretre.id, ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
    const hAvant = H.wounds.current;
    const pAvant = pretre.wounds.current;
    const { res, prevu } = frapperEnPrevoyant(banc, E, H, [23, 95]);
    expect(res.hit).toBe(true);
    expect(H.wounds.current).toBe(hAvant);
    const encaisse = pAvant - pretre.wounds.current;
    expect(encaisse).toBeGreaterThan(0);
    const appliques = faitsDe(banc.getState().journal).filter((f) => f.genre === 'blessures' && f.cible === pretre.id);
    expect(appliques, 'la perte réelle du prêtre, une fois').toEqual([{ genre: 'blessures', cible: pretre.id, camp: 'groupe', valeur: -encaisse }]);
    expect(prevu.filter((f) => f.genre === 'blessures' && f.cible === pretre.id), 'le tiers prévu au jet est le fait appliqué').toEqual(appliques);
    const coup = banc.getState().journal.find((e) => e.sorte === 'coup')!;
    expect(texteRedige(coup)).toContain(tr('cf.martyrEncaisse', { priest: nomDe(pretre), name: nomDe(H) }));
    expect(texteRedige(coup), 'la ligne du coup ne dit pas la perte, son fait la dit').not.toMatch(/\d+ PB/);
  });
});

/** AA 42-46 */
describe('coup encaissé hors bataille sous `combat-aa-blessures: aa` (#3892)', () => {
  it('le coup qui fait tomber à 0 inflige la Blessure critique : AA 45 l.15', () => {
    const { banc, H, E } = horsBataille(testScene());
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    const res = frapper(banc, E, H, [23, 95, 50, 50]);
    expect(res.woundsLost!).toBeGreaterThanOrEqual(1);
    draineCascade(banc.getState);
    expect(H.criticalWounds).toBe(1);
  });

  it('un double qui fait aussi tomber à 0 n’inflige qu’une Blessure critique : AA 45 l.21', () => {
    const { banc, H, E } = horsBataille(testScene());
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    const res = frapper(banc, E, H, [22, 95, 32, 50, 50, 50]);
    expect(res.hit && res.woundsLost! >= 1).toBe(true);
    draineCascade(banc.getState);
    expect(critiquesDe(banc.getState().journal).map((c) => c.localisation)).toEqual(['brasD']);
    expect(H.criticalWounds).toBe(1);
  });

  it('cible déjà à 0 Blessure : la Localisation se relance (1d100), sans inverser le jet : AA 45 l.5, l.31', () => {
    const { banc, H, E } = horsBataille(testScene());
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    const res = frapper(banc, E, H, [23, 95, 5, 50, 50]);
    expect(res.hit).toBe(true);
    draineCascade(banc.getState);
    expect(critiquesDe(banc.getState().journal).map((c) => c.localisation)).toEqual(['tete']);
    expect(H.criticalWounds).toBe(1);
  });
});
