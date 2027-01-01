/** L'Enclume du Destin, son aura et ses trois runes, jouées par les gestes du noyau sur la donnée du catalogue.
 *  DPG 26 l.41-47 ; DPG 34 l.439-455 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveArmourAt } from '../engine/characteristics';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { testValue } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { buildAiInput } from './combat/vueIA';
import { previewAttack } from './combat/apercu';
import { runEnemyAI } from './combat/tourDeLIA';
import { runesAPortee } from './combat/supportDuSort';
import type { BattleState } from './etatDeBataille';
import { fenetreADessiner } from '../hote/gestes';
import { fenetreDIncantation } from './fenetreDIncantation';
import { type Scene } from './monde/scene';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { FLOWS } from './rollFlowSpecs';
import { monoStep, openSequence } from './rollSeam';
import { fixtureText } from '../i18n/fixtureText';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';

const [FOYER, SERMENT, COURROUX] = ['rune-du-foyer', 'rune-du-serment-et-de-l-acier', 'rune-du-courroux-et-de-la-ruine'];
const MAITRE = { talentId: 'magie-des-runes-maitresses', spec: 'rune-maitresse-de-gromril', times: 1 };
const objet = (id: string, reste: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...reste });
const corps = (id: string, x: number, group = 'nain', reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({
    id, camp: id.startsWith('e') ? 'ennemis' : 'groupe', pos: { x, y: 0 }, groups: [group], wounds: blessuresDeBase(30),
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 60, endurance: 30, dexterite: 50, intelligence: 40, 'force-mentale': 40 }, ...reste,
  });
  recomputeLoadout(c);
  return c;
};
const graveur = (reste: Partial<Combatant> = {}, id = 'h'): Combatant => corps(id, 0, 'nain', {
  talents: [MAITRE], skills: [{ id: 'forgeage-de-runes', characteristic: 'dexterite', advances: 40 }], items: [objet('outils-professionnels-forgeron')], ...reste,
});
/** L'Enclume est à la case 1, voisine du graveur (case 0), à 1 m la case. */
function auCombat(combatants: Combatant[], banc = ouvrirLeBanc()): Banc {
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 60, 4), metresPerTile: 1, entities: [{ id: 'enclume-1', kind: 'prop', decor: { id: 'enclume-du-destin' }, pos: { x: 1, y: 0 } } as unknown as Scene['entities'][number]] };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
const enJeu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const des = (...faces: number[]) => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 5 })));
const offertes = (banc: Banc, id = 'h') => runesAPortee(banc.getState(), enJeu(banc, id)).map((r) => r.sort);
const jouer = (banc: Banc, rune: string) => banc.jouerLaCase('frappe-de-rune', { spellId: rune, itemUid: 'enclume-1' });
/** Le graveur frappe `rune` sur l'Enclume, son Test jeté aux dés `faces`, puis tout se dénoue. */
function frapper(banc: Banc, rune: string, ...faces: number[]): Banc {
  jouer(banc, rune);
  des(...(faces.length ? faces : [10]));
  jeterLIncantation(banc.getState());
  banc.getState().jetValider('cascade');
  draineCascade(banc.getState, 30, () => 5);
  return banc;
}
/** La valeur de Force Mentale de `c` pour dissiper, dans l'aura du combat. */
const pourDissiper = (banc: Banc, id: string) => testValue(enJeu(banc, id), { characteristic: 'force-mentale', contexte: 'dissipation' } as never, undefined, banc.getState().catalogue);

describe('l’aura de l’Enclume (DPG 26 l.43)', () => {
  it('+20 aux nains à 2 m, pour dissiper seulement, dans les deux camps et sans porteur', () => {
    const banc = auCombat([corps('n2', 3), corps('n3', 4), corps('humain', 2, 'humain'), corps('e2', 0)]);
    expect(['n2', 'n3', 'humain', 'e2'].map((id) => pourDissiper(banc, id))).toEqual([60, 40, 40, 60]);
    expect(testValue(enJeu(banc, 'n2'), { characteristic: 'force-mentale' }, undefined, banc.getState().catalogue)).toBe(40);
  });
});

describe('l’objet (DPG 26 l.45-47)', () => {
  it('couvre lourdement qui se tient derrière', () => {
    const tireur = corps('h', 10, 'humain', { items: [objet('arc', { equipped: true })], skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 5 }] });
    const banc = auCombat([tireur, corps('e', 0, 'orc')]);
    expect(previewAttack(banc.getState, enJeu(banc, 'h'), enJeu(banc, 'e'), undefined, { weaponUid: 'arc' }).difficultyParts?.find((p) => p.ref?.id === 'cible-sous-couverture')?.value).toBe(-30);
  });
  it('n’est le support d’aucune forme de rune', () => {
    const cat = catalogueDuBanc();
    expect(cat['artefacts.json']!.filter((a) => JSON.stringify(a.runique ?? {}).includes('enclume-du-destin'))).toEqual([]);
  });
});

describe('frapper une rune du Destin (DPG 34 l.441-443)', () => {
  it('qui sait une rune majeure les frappe toutes les trois, à portée de main de l’Enclume', () => {
    expect(offertes(auCombat([graveur()]))).toEqual([FOYER, SERMENT, COURROUX]);
    expect(offertes(auCombat([graveur({ talents: [{ talentId: 'magie-des-runes', spec: 'rune-de-fer', times: 1 }] })]))).toEqual([]);
    expect(offertes(auCombat([graveur({ pos: { x: 3, y: 0 } })]))).toEqual([]);
  });
  it('sans outils de forgeron, le geste est refusé et le dit', () => {
    const banc = auCombat([graveur({ items: [objet('outils-professionnels-charpentier')] })]);
    expect(ditParLeGeste(banc, () => jouer(banc, FOYER)).refus).toMatchObject({ motif: 'sansOutils', metier: { spec: 'forgeron' } });
    expect(incantationEnCours(banc.getState())).toBeNull();
  });
  it('un Test Difficile de Forgeage de runes, qui prend l’Action ; raté, rien ne vient', () => {
    const banc = auCombat([graveur(), corps('n', 2)]);
    jouer(banc, FOYER);
    expect(fenetreDIncantation(banc.getState())!.ligne).toMatchObject({ base: 50 + 40, difficulty: 'difficile', target: 70 });
    des(71);
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.cast).toBe(false);
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState, 30, () => 5);
    expect([banc.getState().battle!.acted, enJeu(banc, 'n').activeEffects ?? []]).toEqual([true, []]);
  });
  it('ni Surincantation, ni Incantation Critique, ni Imparfaite', () => {
    const jete = (de: number) => {
      const banc = auCombat([graveur()]);
      jouer(banc, FOYER);
      des(de);
      jeterLIncantation(banc.getState());
      const f = fenetreDIncantation(banc.getState())!;
      banc.getState().jetValider('cascade');
      return { critique: !!incantationEnCours(banc.getState()), surincantation: f.surincantation ?? null, suites: draineCascade(banc.getState, 30, () => 5), dits: banc.getState().battle!.log.filter((l) => l.entree.sorte === 'sansObjet').length };
    };
    expect([jete(11), jete(99)]).toEqual([{ critique: false, surincantation: null, suites: [], dits: 0 }, { critique: false, surincantation: null, suites: [], dits: 0 }]);
  });
});

describe('les trois runes (DPG 34 l.445-455)', () => {
  /** Le nain `id` joue un Test de Calme au dé `de`, et le compte autrement si le jeu l'offre. */
  const calme = (banc: Banc, id: string, de: number, choisir = true) => {
    des(de);
    const step = monoStep({ id: 'calme', kind: 'maladieDeFinDeCombat', actor: enJeu(banc, id), menace: undefined, label: fixtureText('Calme'), rollLabel: fixtureText('Calme'), ligne: { test: { skill: { id: 'calme' } } }, stake: { key: { dataset: 'flux', kind: 'battement-test' } }, difficulty: 'intermediaire' } as never, banc.getState().catalogue)!;
    openSequence(banc.getState, banc.setState, { title: fixtureText('Calme'), purpose: 'combat', steps: [step] } as never);
    banc.getState().jetLancer('cascade', 'calme');
    const offert = FLOWS.cascade.reverseAvailable(banc.getState, 'calme');
    expect(fenetreADessiner(banc.getState())!.gestes.filter((x) => x.verbe === 'jetInverser').map((x) => x.libelle)).toEqual([offert ? 'Compter 01' : 'Inverser']);
    if (offert && choisir) banc.getState().jetInverser('cascade', 'calme');
    const { roll } = banc.getState().pendingCascade!.participants[0].result as { roll: number };
    banc.setState({ pendingCascade: null });
    return { offert, roll };
  };
  it.each([['4e', undefined], ['5e', catalogueDuJeu5e]] as const)('Foyer : les nains à 25 m de l’Enclume peuvent compter 01 à chaque Test de Calme (%s)', (_c, catalogue) => {
    const banc = frapper(auCombat([graveur(), corps('n25', 26), corps('n26', 27), corps('humain', 2, 'humain')], catalogue && ouvrirLeBanc({ catalogue: catalogue() })), FOYER);
    expect(calme(banc, 'n25', 87)).toEqual({ offert: true, roll: 1 });
    expect(calme(banc, 'n25', 88), 'sans charge').toEqual({ offert: true, roll: 1 });
    expect(calme(banc, 'n25', 71, false), 'au choix, et aucun Avantage').toEqual({ offert: true, roll: 71 });
    expect([calme(banc, 'n26', 87).roll, calme(banc, 'humain', 87).roll]).toEqual([87, 87]);
  });
  it('Serment et Acier : 2 PA à l’armure portée, rien sur un lieu nu, jusqu’à la fin du Round suivant', () => {
    const arme = (id: string, x: number, group = 'nain') => corps(id, x, group, { items: [objet('plastron', { uid: `p-${id}`, equipped: true })] });
    const banc = auCombat([graveur(), corps('e', 50, 'orc'), arme('n', 2), arme('humain', 3, 'humain')]);
    const pa = (id: string) => (['corps', 'tete'] as const).map((l) => effectiveArmourAt(enJeu(banc, id), l, banc.getState().catalogue));
    const avant = [pa('n'), pa('humain')];
    frapper(banc, SERMENT);
    expect([pa('n'), pa('humain')]).toEqual([[avant[0][0] + 2, avant[0][1]], avant[1]]);
    franchirLeRound(banc, []);
    lancerLeRoundDu(banc);
    expect([banc.getState().battle!.round, pa('n')]).toEqual([2, [avant[0][0] + 2, avant[0][1]]]);
    franchirLeRound(banc, []);
    lancerLeRoundDu(banc);
    expect([banc.getState().battle!.round, pa('n')]).toEqual([3, avant[0]]);
  });
  it('Courroux et Ruine : 12 Dégâts aux ennemis à 25 m, moins le Bonus d’Endurance et l’armure', () => {
    const vetu = corps('e2', 6, 'orc', { items: [objet('plastron', { equipped: true })] });
    const banc = frapper(auCombat([graveur(), corps('n', 2), corps('e25', 26, 'orc'), corps('e26', 27, 'orc'), vetu]), COURROUX, 10, ...Array.from({ length: 8 }, () => 50));
    const pa = effectiveArmourAt(vetu, 'corps', banc.getState().catalogue);
    expect(pa).toBeGreaterThan(0);
    expect(['h', 'n', 'e25', 'e26', 'e2'].map((id) => 30 - enJeu(banc, id).wounds.current)).toEqual([0, 0, 12 - 3, 0, 12 - 3 - pa]);
  });
});

describe('une rune se dissipe comme un Sort (DPG 34 l.443)', () => {
  const sorcier = (x = 4) => corps('e', x, 'humain', { skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 50 }] });
  it('à la pose, par le Contre-sort du sorcier adverse', () => {
    const banc = auCombat([graveur(), corps('n', 2), sorcier()]);
    frapper(banc, FOYER, 65, 5);
    expect(enJeu(banc, 'n').activeEffects ?? []).toEqual([]);
  });
  it('en place, par le Test étendu de dissipation, au premier DR', () => {
    const banc = auCombat([graveur(), corps('n', 2), corps('mage', 3, 'humain', { skills: sorcier().skills }), corps('e', 50, 'orc')]);
    frapper(banc, FOYER);
    const tient = () => (enJeu(banc, 'n').activeEffects ?? []).some((e) => e.spell?.spellId === FOYER);
    expect(tient()).toBe(true);
    banc.setState({ battle: { ...banc.getState().battle!, turn: 2, acted: false } });
    des(5);
    banc.jouerLaCase('dissipation-sort', { spellId: FOYER, casterId: 'h' });
    draineCascade(banc.getState, 30, () => 5);
    expect(tient()).toBe(false);
  });
});

describe('l’IA à l’Enclume', () => {
  it('frappe la rune qui blesse ses ennemis, sans compter ses alliés parmi les touchés', () => {
    const banc = auCombat([graveur({}, 'e'), corps('e2', 2), corps('h1', 8, 'humain'), corps('h2', 9, 'humain')]);
    expect(buildAiInput(enJeu(banc, 'e'), banc.getState).spells.map((s) => s.id)).toEqual([FOYER, SERMENT, COURROUX]);
    des(10, ...Array.from({ length: 8 }, () => 50));
    runEnemyAI(banc.getState, banc.setState, 'e');
    for (let i = 0; i < 20 && enJeu(banc, 'h1').wounds.current === 30; i++) { banc.jusquALaProchaine(); draineCascade(banc.getState, 30, () => 5); }
    expect(['e2', 'h1', 'h2'].map((id) => 30 - enJeu(banc, id).wounds.current)).toEqual([0, 9, 9]);
  });
});
