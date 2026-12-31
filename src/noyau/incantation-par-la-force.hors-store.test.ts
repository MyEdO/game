/**
 * Un lanceur incante et contre sur la Caractéristique que son Trait nomme (MDG 85 l.29 ; VDM 80 l.28 ; LDB 46 l.159), plus
 * les 10 de sa Langue (Magick) au 5e (CRB 115 l.280), et
 * son jet porte celle de sa valeur ; la Bête des marais naît au profil de son cœur (LDB 79 l.15 ; CRB 106 l.183). Joués sur le
 * catalogue du jeu.
 */
import { sourceDeLaGraine } from './rollSeam';
import { describe, it, expect, beforeEach } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { desEnSuite } from '../engine/dice.testkit';
import { poserLElan } from '../engine/elan';
import { castingValue, focalisationValue, incantationArcane } from '../engine/canauxDeMagie';
import { resolveCasting } from '../engine/testDeMagie';
import { resolveFocus } from '../engine/focalisation.testkit';
import { poserLObservateurDesJets, type JetDeTest } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { tableTotale } from '../lib/tableTotale';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { passerDevant } from './piloteDeCascade';
import { ouvrirLIncantation } from './combat/incantation';
import { pousserLeContreSort } from './combat/contreSort';
import type { BattleState } from './etatDeBataille';
import { resolvePresetCreature } from './monde/resolveursDuNarratif';
import { spawnEnemy, statblockDeLaCreature } from './monde/spawn';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

const COEURS = ['4e', '5e'] as const;
const CATALOGUES = tableTotale(COEURS, (coeur) => composerLeJeu({ coeur, regles: {} }));

/** Ce que testent les jets que jette `corps`. */
function testesDe(corps: () => void): JetDeTest['teste'][] {
  const testes: JetDeTest['teste'][] = [];
  const precedent = poserLObservateurDesJets((jet) => { testes.push(jet.teste); });
  try { corps(); } finally { poserLObservateurDesJets(precedent); }
  return testes;
}

describe.each(COEURS)('Lanceurs de sorts sur la Force, %s', (coeur) => {
  const cat = CATALOGUES[coeur];

  describe.each([
    ['elementaire-de-mer', 59, 'lanceur-de-sorts-instinctif'],
    ['elementaire-incarne-du-feu', 55, 'lanceur-de-sorts-decerebre'],
  ])('%s', (creature, force, trait) => {
    const valeur = force + (coeur === '5e' ? 10 : 0);
    const naitre = () => spawnEnemy({ ref: creature }, 'e', undefined, sourceDeLaGraine, {}, cat);
    const incanter = (de: number) => resolveCasting(naitre(), entreeDe('spells', 'armure-aethyrique', cat)!, de, 'intermediaire', 0, {}, {}, {}, [], cat);

    it('son Trait est celui du livre, et sa valeur d’incantation est sa Force, +10 au 5e', () => {
      const c = naitre();
      expect(c.traits!.map((t) => t.id)).toContain(trait);
      expect(castingValue(c, incantationArcane(), cat)).toBe(valeur);
    });

    it('dé 05 : le Sort part ; dé 99 : l’incantation échoue', () => {
      expect(incanter(5)).toMatchObject({ cast: true, target: valeur });
      expect(incanter(99)).toMatchObject({ cast: false, target: valeur });
    });

    it('le jet d’incantation teste la Force', () => {
      expect(testesDe(() => incanter(5))).toEqual([{ skill: { id: 'langue', spec: 'magick' }, characteristic: 'force' }]);
    });
  });

  it('le jet de Focalisation teste la Caractéristique de sa valeur : la Force Mentale, l’Endurance du Fabriqué au 5e (LDB 46 l.131 ; CRB 115 l.70)', () => {
    const c = spawnEnemy({ ref: 'elementaire-incarne-du-feu' }, 'e', undefined, sourceDeLaGraine, {}, cat);
    c.skills.push({ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 10 });
    const attendue = coeur === '5e' ? 'endurance' : 'force-mentale';
    expect(focalisationValue(c, { id: 'focalisation', spec: 'feu' }, cat)).toBe(effectiveChar(c, attendue, cat) + 10);
    expect(testesDe(() => resolveFocus(c, entreeDe('spells', 'armure-aethyrique', cat)!, desEnSuite([5]), undefined, undefined, undefined, undefined, {}, cat)))
      .toEqual([{ skill: { id: 'focalisation', spec: 'feu' }, characteristic: attendue }]);
  });
});

it('4e, un Avantage : l’Élémentaire de mer lance son Tourbillon sur un dé bas (LDB 46 l.126-128)', () => {
  const cat = CATALOGUES['4e'];
  const c = spawnEnemy({ ref: 'elementaire-de-mer' }, 'e', undefined, sourceDeLaGraine, {}, cat);
  poserLElan(c, 1);
  expect(resolveCasting(c, entreeDe('spells', 'tourbillon', cat)!, 5, 'intermediaire', 0, {}, {}, {}, [], cat)).toMatchObject({ cast: true, target: 69 });
});

describe('Contre-sort de l’Élémentaire de mer (LDB 46 l.159)', () => {
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] }); });

  /** L'incantation figée d'un héros (dé 50 sur 50, DR 0) que l'Élémentaire contre d'un dé `de`. */
  function contrer(de: number): { dissipe: boolean; teste: JetDeTest['teste'][] } {
    const g = () => banc.getState();
    const mage: Combatant = combattantDeTest({ id: 'mage', label: 'mage', camp: 'groupe', characteristics: { intelligence: 50, 'force-mentale': 40 },
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 0 }] });
    const mer = spawnEnemy({ ref: 'elementaire-de-mer' }, 'mer', undefined, sourceDeLaGraine, {}, CATALOGUES['4e']);
    const ids = ['mage', 'mer'];
    const battle = { combatants: [mage, mer], order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
    banc.setState({ party: [mage], battle, mode: 'battle', scene: testScene(), pendingCascade: null, });
    ouvrirLIncantation(g, banc.setState, mage, { casterId: 'mage', targetId: 'mer', spellId: 'flechette', missile: false, result: null });
    reglerLIncantation(banc.setState, { result: { cast: true, roll: 50, target: 50, sl: drFixe(0), isCritical: false, isFumble: false } });
    imposerLesD100(de);
    const teste = testesDe(() => {
      passerDevant(g, banc.setState, () => pousserLeContreSort(g, banc.setState, [mer]));
      for (let n = 0; n < 6 && incantationEnCours(g()) && g().pendingCascade?.participants[g().pendingCascade!.cursor]?.kind === 'contre-sort'; n++) avanceEtapeCascade(g);
    });
    return { dissipe: !!incantationEnCours(g())?.result?.dispelled, teste };
  }

  it('dé 30 : le Sort est dissipé, et le jet teste la Force', () => {
    const r = contrer(30);
    expect(r.teste).toEqual([{ skill: { id: 'langue', spec: 'magick' }, characteristic: 'force' }]);
    expect(r.dissipe).toBe(true);
  });

  it('dé 99 : le Sort tient', () => {
    expect(contrer(99)).toMatchObject({ dissipe: false, teste: [{ characteristic: 'force' }] });
  });
});

describe('La Bête des marais, par cœur', () => {
  const IMPRIME = { '4e': 0, '5e': 10 } as const; // LDB 79 l.15 ; CRB 106 l.183

  it.each(COEURS)('%s : Intelligence imprimée à toute naissance', (coeur) => {
    const cat = CATALOGUES[coeur];
    const creature = entreeDe('creatures', 'bete-des-marais', cat)!;
    const preset = resolvePresetCreature('p', () => ({ id: 'p', label: 'P', base: { id: 'bete-des-marais' } }) as never, cat)!.creature;
    const naissances = [{ ref: 'bete-des-marais' }, { presetCreature: preset, presetId: 'p' }, { statblock: statblockDeLaCreature(creature, 's', sourceDeLaGraine, cat) }];
    expect(naissances.map((p) => effectiveChar(spawnEnemy(p, 'e', undefined, sourceDeLaGraine, {}, cat), 'intelligence', cat))).toEqual(naissances.map(() => IMPRIME[coeur]));
  });

  it('5e : seule l’Intelligence diffère du profil 4e', () => {
    const [quatre, cinq] = COEURS.map((coeur) => entreeDe('creatures', 'bete-des-marais', CATALOGUES[coeur])!.char);
    expect(cinq).toEqual({ ...quatre, intelligence: 10 });
  });
});

it('le Treekin enserre et n’est pas un Fabriqué', () => {
  const traits = entreeDe('creatures', 'treekin', CATALOGUES['4e'])!.traits.map((t) => t.id);
  expect(traits).toContain('constricteur');
  expect(traits).not.toContain('fabrique');
});
