/**
 * VERROU des règles optionnelles pendant un combat (#564, #1049) — garde d'INGÉNIERIE : elle ne dit
 * rien des règles du jeu, elle empêche des états applicatifs incohérents.
 *
 * Le moteur lit la règle EN DIRECT : muter une entrée alors qu'une bataille est en cours rétroagit
 * sur un état déjà construit à l'ouverture. Cas mesuré (#564) : activer « Avantage de groupe » en plein
 * combat faisait naître la réserve de camp À ZÉRO au premier `poolsOf`, et `mirrorPools` écrasait
 * l'Avantage individuel de TOUS les combattants. La porte vit au point d'ÉCRITURE joueur
 * (`noyau/reglesMaison`, consulté par `hote/reglesMaison`), pas dans l'UI, et vaut pour la CLASSE entière (aucun id nommé).
 */
import { poserLElan } from '../engine/elan';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { reglesMaisonMutables } from './reglesMaison';
import { reglerUneRegleMaison, remettreUneRegleMaison } from '../hote/reglesMaison';
import { resetRule, OPTIONAL_RULES } from '../engine/policy';
import { resolveRoundBoundary } from './combat/passageDuTour';
import { createHero } from '../engine/character';
import { findTrappingById } from '../data';
import { itemFromTrappingById, itemFromTrappingRef } from '../engine/items/gabarit';
import { loadedAmmo, loadWeapon, weaponWithAmmo } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc, partieDuBanc } from './banc.testkit';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
});

const verrou = () => reglesMaisonMutables(banc.getState());

function startFixtureCombat() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  seedBattleRng(777);
  banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
  return banc.getState().battle!;
}

describe('Règles optionnelles — verrouillées tant qu’un combat est en cours', () => {
  beforeEach(() => {
    banc.abandonner();
    banc.setState({ battle: null, pendingCascade: null, pendingRoundStart: null });
    for (const r of OPTIONAL_RULES) resetRule(r.id);
  });
  afterEach(() => {
    banc.abandonner();
    banc.setState({ battle: null });
    for (const r of OPTIONAL_RULES) resetRule(r.id);
  });

  it('le verrou vaut pour TOUTE la classe, SANS exception : aucune entrée du registre n’est mutable en combat', () => {
    startFixtureCombat();
    const mutables = OPTIONAL_RULES.filter(() => verrou().mutable).map((r) => r.id);
    expect(mutables).toEqual([]);
  });

  it('en combat, le verrou DIT sa raison', () => {
    startFixtureCombat();
    expect(verrou()).toEqual({ mutable: false, reason: { motif: 'reglesVerrouilleesEnCombat' } });
  });

  it('combat ouvert le combat fini : la porte se rouvre', () => {
    const battle = startFixtureCombat();
    banc.setState({ battle: { ...battle, over: { groupe: 'victoire' } } });
    expect(verrou().mutable).toBe(true);
  });

  it('#564 — activer « Avantage de groupe » en plein combat ne détruit plus l’Avantage accumulé', () => {
    const battle = startFixtureCombat();
    expect(battle.advantagePools).toBeUndefined(); // combat ouvert sous le modèle du Livre de base
    const hero = battle.combatants.find((c) => c.camp === 'groupe')!;
    const foe = battle.combatants.find((c) => c.camp === 'ennemis')!;
    poserLElan(hero, 4);
    poserLElan(foe, 2);
    expect(reglerUneRegleMaison(null, {}, partieDuBanc(banc), 'combat-aa-avantage-groupe', true)).toBeNull(); // le joueur bascule au menu système, en plein combat
    resolveRoundBoundary(banc.getState, banc.setState);
    const after = banc.getState().battle!;
    expect(after.advantagePools).toBeUndefined(); // aucune réserve née à zéro
    expect(after.combatants.find((c) => c.id === hero.id)!.advantage).toBe(3); // décroissance LDB 14 l.217, pas un écrasement
    expect(after.combatants.find((c) => c.id === foe.id)!.advantage).toBe(1);
  });
});

/** Contre-preuve : la MÊME bascule, écrite directement dans le catalogue de la partie (chemin que la porte ferme au
 *  joueur), détruit bien l'Avantage — c'est le bug que le verrou rend inatteignable. */
describe('#564 — le bug, sans la porte (écriture directe du catalogue de la partie)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null, pendingRoundStart: null });
    for (const r of OPTIONAL_RULES) resetRule(r.id);
  });
  afterEach(() => {
    banc.abandonner();
    banc.setState({ battle: null });
    for (const r of OPTIONAL_RULES) resetRule(r.id);
  });

  it('réserve née à zéro → l’Avantage de tous les combattants est écrasé', () => {
    const battle = startFixtureCombat();
    const hero = battle.combatants.find((c) => c.camp === 'groupe')!;
    poserLElan(hero, 4);
    reglerLaPartie('combat-aa-avantage-groupe', true); // contourne la porte de l’hôte
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().battle!.combatants.find((c) => c.id === hero.id)!.advantage).toBe(0);
  });

  it('la domination de fin de Round se dit au journal de combat (AA 84 l.43 ; #6839)', () => {
    const battle = startFixtureCombat();
    reglerLaPartie('combat-aa-avantage-groupe', true);
    battle.combatants.filter((c) => c.camp === 'groupe').slice(1).forEach((c) => { c.outOfRencontre = true; });
    battle.combatants.push({ ...structuredClone(battle.combatants.find((c) => c.camp === 'ennemis')!), id: 'renfort' });
    battle.advantagePools = { groupe: 2, ennemis: 1 };
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'compte')).toEqual([
      { sorte: 'compte', compte: { flux: 'combat', quoi: 'domination', camp: { camp: 'ennemis' }, faible: { camp: 'groupe' }, pris: true, reserve: 2, reste: 1 } },
    ]);
  });
});

/** AA 04 l.7, l.11 ; AA 48 l.55, AA 59 l.40, AA 62 l.35 ; LDB 62 l.97, l.114, l.121 */
const ARMEMENT_AA = 'combat-aa-armement';

describe('L’armement du groupe suit l’option Aux Armes', () => {
  afterEach(() => resetRule(ARMEMENT_AA));

  it('reprojette le Tromblon déjà porté et la Flèche elfique sans toucher au chargement ni aux qualités attachées', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const tromblon = itemFromTrappingRef({ id: 'tromblon', qualities: [{ id: 'a-poudre-noire' }, { id: 'precise' }] }, idsDeTest)!;
    const poudre = itemFromTrappingById('petites-munitions-et-poudre', idsDeTest)!;
    const fleche = itemFromTrappingById('fleche-elfique', idsDeTest)!;
    const arc = weaponFromItem(itemFromTrappingById('arc', idsDeTest)!);
    poserLInventaire(hero, [tromblon, poudre, fleche]);
    hero.loadouts = undefined;
    recomputeLoadout(hero);
    loadWeapon(findTrappingById, hero, hero.weapons[0]);
    banc.getState().fixerLeGroupe([hero]);
    const porteur = () => banc.getState().party[0];
    const tir = () => weaponWithAmmo(porteur().weapons[0], loadedAmmo(findTrappingById, porteur(), porteur().weapons[0])!);
    const ajout = { id: 'a-poudre-noire' };
    expect(tir().qualities).toContainEqual({ id: 'a-explosion', value: 4 });
    expect(tir().qualities.filter((q) => q.id === ajout.id)).toEqual([ajout, ajout]);
    expect(weaponWithAmmo(arc, fleche).qualities).toContainEqual({ id: 'precise' });

    const reglees = reglerUneRegleMaison(null, {}, partieDuBanc(banc), ARMEMENT_AA, true);
    expect(reglees).toEqual({ [ARMEMENT_AA]: true });
    expect(porteur().items).toBe(hero.items);
    expect(loadedAmmo(findTrappingById, porteur(), porteur().weapons[0])).toBe(poudre);
    expect(tir().qualities).toEqual(expect.arrayContaining([{ id: 'tir-de-zone', value: 3 }, { id: 'a-explosion', value: 1 }, { id: 'precise' }]));
    expect(tir().qualities.filter((q) => q.id === ajout.id)).toEqual([ajout]);
    expect(weaponWithAmmo(arc, fleche).qualities.map((q) => q.id)).toEqual(expect.arrayContaining(['pointue', 'empaleuse', 'perforante']));
    expect(weaponWithAmmo(arc, fleche).qualities).not.toContainEqual({ id: 'precise' });
    expect(itemFromTrappingById('fleche-elfique', idsDeTest, findTrappingById)!.qualities).toContainEqual({ id: 'precise' });
    expect(fleche.qualities).toContainEqual({ id: 'precise' });

    expect(remettreUneRegleMaison(null, reglees!, partieDuBanc(banc), ARMEMENT_AA)).toEqual({});
    expect(tir().qualities).toContainEqual({ id: 'a-explosion', value: 4 });
    expect(tir().qualities.filter((q) => q.id === ajout.id)).toEqual([ajout, ajout]);
    expect(weaponWithAmmo(arc, fleche).qualities).toContainEqual({ id: 'precise' });
  });
});
