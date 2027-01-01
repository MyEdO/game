/** LDB 13 l.14 ; LDB 85 l.43 ; LDB 85 l.387 — #1765 ; #4011. */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { advanceTurn, resumeSuspendedAI } from './combat/passageDuTour';
import { drainerLesGratuites } from './combat/attaque';
import { ouvrirLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import type { SuiteDeCoup } from './pendings/coup';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entiteDeLaLigne } from './combatLog';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const g = () => banc.getState();

/** Une créature Énorme au contact d'un héros Moyen, Avantage 3 : le Piétinement (LDB 85 l.387) lui est
 *  ouvert. `tourDe` pose le combattant actif ; la créature frappe ensuite une gratuite d'Arme (forme de
 *  `applyTalentFreeAttack`) dont la défense se résout par `jetLancer('cascade')` puis `jetValider('cascade')` ; à son tour,
 *  son Action est prise, et sa file part par le geste du joueur à la fermeture de la fenêtre (le banc la joue).
 *  `fileEpuisee` : la file du tour déjà vidée, état que pose `aiCreatureFreeAttacks` en fin de file. */
function frappeGratuite(tourDe: 'heros' | 'creature', fileEpuisee = false) {
  const A = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
  banc.setState({ party: [A] });
  g().ensemencerLeTirage(5);
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const heros = b.combatants.find((c) => c.camp === 'groupe')!;
  const [E] = b.combatants.filter((c) => c.camp === 'ennemis');
  b.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id).forEach((e) => (e.dead = true));
  E.size = 'enorme'; poserLElan(E, 3); E.pendingFreeAttacks = fileEpuisee ? [] : undefined;
  E.pos = { x: 6, y: 10 }; heros.pos = { x: 7, y: 10 };
  poserLesBlessures(heros, blessuresDeBase(200, 200, heros));
  heros.characteristics.agilite = 1; // il pare, l'Avantage de la créature paie sa file
  E.engagedWith = [heros.id]; heros.engagedWith = [E.id];
  const agi = tourDe === 'creature';
  banc.setState({ battle: { ...b, turn: b.order.indexOf(agi ? E.id : heros.id), acted: agi } });
  const suite: SuiteDeCoup = { passe: PASSE, restitution: { prevActed: agi }, manoeuvre: { id: 'arme' }, enchainement: { mode: 'aucun' } };
  expect(ouvrirLaDefense(g, banc.setState, E, heros, E.weapons[0], suite), 'la fenêtre de la gratuite d’Arme s’ouvre').toBe(true);
  jouerLaDefense(g);
  banc.jusquA((s) => !!defenseEnCours(s));
  const creature = g().battle!.combatants.find((c) => c.id === E.id)!;
  return { herosId: heros.id, creature };
}

describe('Gratuites de créature : à son tour seulement (LDB 13 l.14, LDB 85 l.43)', () => {
  it('au tour du héros, `jetValider(\'defense\')` ne lance pas le Piétinement : file intacte, Avantage non dépensé', () => {
    const temoin = frappeGratuite('heros', true).creature.advantage;
    const { herosId, creature } = frappeGratuite('heros');
    expect(g().battle!.order[g().battle!.turn], 'le tour reste au héros').toBe(herosId);
    expect(defenseEnCours(g()), 'aucune fenêtre de Piétinement').toBeNull();
    expect(creature.pendingFreeAttacks, 'la file du tour de la créature n’est pas touchée').toBeUndefined();
    expect(creature.advantage, 'l’Avantage est celui du même coup, file épuisée').toBe(temoin);
  });

  it('au tour de la créature, `jetValider(\'defense\')` lance le Piétinement contre le héros', () => {
    const { herosId, creature } = frappeGratuite('creature');
    const pd = defenseEnCours(g());
    expect(pd?.attackerId).toBe(creature.id);
    expect(pd?.defenderId).toBe(herosId);
    expect(pd?.suite.mode === 'pilotee' ? pd.suite.pa.freeManeuverId : undefined, 'la gratuite est le Piétinement, frappe pilotée du geste').toBe('pietinement');
    expect(creature.pendingFreeAttacks, 'la file est initialisée et consommée').toEqual([]);
  });
});

describe('Gratuites de créature : une file épuisée ne repart pas dans le même tour (#4011)', () => {
  it('Souffle joué, file épuisée : la reprise de `resumeSuspendedAI` ne le redéclare pas, le tour suivant si', () => {
    const A = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [A] });
    g().ensemencerLeTirage(5);
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = g().battle!;
    const heros = b.combatants.find((c) => c.camp === 'groupe')!;
    const [E] = b.combatants.filter((c) => c.camp === 'ennemis');
    b.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id).forEach((e) => (e.dead = true));
    E.traits = [...(E.traits ?? []), { id: 'souffle', value: 14, arg: 'feu' }] as never;
    poserLElan(E, 7); E.pendingFreeAttacks = undefined;
    E.pos = { x: 6, y: 10 }; heros.pos = { x: 7, y: 10 }; heros.aiControlled = true;
    poserLesBlessures(heros, blessuresDeBase(500, 500, heros));
    E.engagedWith = [heros.id]; heros.engagedWith = [E.id];
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: true } });
    imposerLesD100(...Array(30).fill(0).flatMap(() => [5, 90]));
    const souffles = () => (g().battle?.log ?? []).filter((l) => l.entree.sorte === 'geste' && entiteDeLaLigne(l)?.kind === 'manoeuvre' && entiteDeLaLigne(l)?.id === 'souffle').length;
    const creature = () => g().battle!.combatants.find((c) => c.id === E.id)!;
    expect(drainerLesGratuites(g, creature()), 'le Souffle ne suspend pas : défenseur non tenu').toBe(false);
    const apresLaFile = { souffles: souffles(), avantage: creature().advantage };
    expect(apresLaFile.souffles, 'le Souffle du tour est déclaré').toBeGreaterThan(0);
    resumeSuspendedAI(g, banc.setState);
    expect({ souffles: souffles(), avantage: creature().advantage }, 'la reprise ne redéclare rien de la file').toEqual(apresLaFile);
    // Au tour suivant de la créature, sa file se repose : le Souffle repart.
    advanceTurn(g, banc.setState);
    banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(E.id), acted: true } });
    expect(drainerLesGratuites(g, creature()), 'le Souffle du tour suivant ne suspend pas').toBe(false);
    expect(souffles(), 'le Souffle du tour suivant est déclaré').toBeGreaterThan(apresLaFile.souffles);
  });
});
