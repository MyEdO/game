/**
 * La réussite d'office des Tests d'Intelligence, de Force Mentale et de Sociabilité d'un Fabriqué (LDB 85 l.142 ;
 * CRB 115 l.70), sauf une Caractéristique que son profil imprime (CRB 106 l.183). Joués sur le catalogue du jeu, à la
 * porte des jets. MyEdO/game#7422
 */
import { sourceDeLaGraine } from './rollSeam';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { resolveCasting } from '../engine/testDeMagie';
import { peutTenter, skillBaseValue, testValue, type TestDesigne } from '../engine/skills';
import { avecSequelles } from '../engine/trauma';
import { cibleDuTest, evaluateTest, jeterLeDe, jeterLeTest, type JetDeTest } from '../engine/tests';
import { resolveOpposed } from '../engine/testOppose';
import { getTestPolicy } from '../engine/testPolicy';
import { drFixe } from '../engine/tests.testkit';
import type { CharKey, Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc, mettreLeMJ } from './banc.testkit';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { heroDuDuel, ouvrirLeCombat } from './combatDeTest.testkit';
import { resolvePresetCreature } from './monde/resolveursDuNarratif';
import { spawnEnemy, statblockDeLaCreature } from './monde/spawn';
import { type SpawnExtras } from './monde/variantesDuProfil';
import { deDeCombat, franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chancesDuJet, seuilDuJet } from './soldeDuJet';
import { rangeeOpposee } from './oppositionAuSort.testkit';
import { incantationPosee } from './incantation.testkit';

const COEURS = ['4e', '5e'] as const;
const CATALOGUES = tableTotale(COEURS, (coeur) => composerLeJeu({ coeur, regles: SANS_DEROUTE }));
const MENTALES = ['intelligence', 'force-mentale', 'sociabilite'] as const;
type Coeur = (typeof COEURS)[number];

afterEach(() => { vi.restoreAllMocks(); });

const ouvrir = (coeur: Coeur, ...fiches: Combatant[]): Banc => {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur] });
  banc.setState({ battle: null, party: fiches });
  return banc;
};
const naitre = (coeur: Coeur, ref: string, extras: SpawnExtras = {}): Combatant => spawnEnemy({ ref }, 'e', undefined, sourceDeLaGraine, extras, CATALOGUES[coeur]);

/** Le jet du Test Intermédiaire `teste` de `c` à la porte, au dé `de`. */
function jeter(coeur: Coeur, c: Combatant, teste: TestDesigne, de = 99, menace?: JetDeTest['menace']) {
  const cat = CATALOGUES[coeur];
  const policy = getTestPolicy(cat);
  return jeterLeDe({ porteur: c.id, teste, ...(menace ? { menace } : {}) }, de, cibleDuTest(testValue(c, teste, undefined, cat), 'intermediaire', 0, policy), skillBaseValue(c, teste, cat), policy, cat);
}
/** Les réussites des Tests d'Intelligence, de Force Mentale et de Sociabilité de `c`, au dé 99. */
function reussitesMentales(coeur: Coeur, c: Combatant): boolean[] {
  ouvrir(coeur, c);
  return MENTALES.map((characteristic) => jeter(coeur, c, { characteristic }).success);
}

describe('Un Fabriqué sans Caractéristique imprimée, dé 99', () => {
  it.each(['squelette', 'zombie'])('4e, %s : Int, FM, Soc et Calme réussis à DR +1, l’Endurance échoue (LDB 85 l.142)', (ref) => {
    const c = naitre('4e', ref);
    ouvrir('4e', c);
    for (const teste of [...MENTALES.map((characteristic) => ({ characteristic })), { skill: { id: 'calme' } }]) {
      const r = jeter('4e', c, teste);
      expect(r, JSON.stringify(teste)).toMatchObject({ success: true, sl: 1, isDouble: false, forcee: true });
      expect(r.dOffice).toBeUndefined();
    }
    expect(jeter('4e', c, { characteristic: 'endurance' }).success).toBe(false);
  });

  it.each(['squelette', 'zombie'])('5e, %s : Int et Soc réussis à DR +0, la Force Mentale se jette sur l’Endurance (CRB 115 l.70)', (ref) => {
    const c = naitre('5e', ref);
    ouvrir('5e', c);
    for (const characteristic of ['intelligence', 'sociabilite'] as const) expect(jeter('5e', c, { characteristic })).toMatchObject({ success: true, sl: 0 });
    const fm = jeter('5e', c, { characteristic: 'force-mentale' });
    expect(fm.success).toBe(false);
    expect(fm.base).toBe(effectiveChar(c, 'endurance', CATALOGUES['5e']));
    expect(jeter('5e', c, { characteristic: 'force-mentale' }, 5).success).toBe(true);
  });

  it('ni la Difficulté ni les modificateurs n’y changent rien', () => {
    const c = naitre('4e', 'zombie');
    ouvrir('4e', c);
    const policy = getTestPolicy(CATALOGUES['4e']);
    expect(jeterLeDe({ porteur: c.id, teste: { characteristic: 'intelligence' } }, 99, cibleDuTest(0, 'tresDifficile', -30, policy))).toMatchObject({ success: true, sl: 1 });
  });
});

describe('Test opposé, 4e : les DR se comparent (LDB 12 l.160)', () => {
  it.each([[3, 'attaquant', 2], [0, 'defenseur', 1], [1, 'attaquant', 0]] as const)('contre un DR figé de %i : %s l’emporte', (dr, vainqueur, marge) => {
    const c = naitre('4e', 'zombie');
    ouvrir('4e', c);
    const policy = getTestPolicy(CATALOGUES['4e']);
    const adverse = { ...evaluateTest(40, cibleDuTest(45, 'intermediaire', 0, policy), 45, policy), sl: drFixe(dr) };
    const o = resolveOpposed(adverse, jeter('4e', c, { characteristic: 'force-mentale' }));
    expect([o.winner, Math.abs(o.netSL)]).toEqual([vainqueur, marge]);
  });
});

describe('Une Caractéristique imprimée au profil porteur du Trait se jette', () => {
  describe.each(COEURS)('%s', (coeur) => {
    const cat = CATALOGUES[coeur];
    const naissances = (ref: string): Combatant[] => {
      const creature = entreeDe('creatures', ref, cat)!;
      const preset = resolvePresetCreature('p', () => ({ id: 'p', label: 'P', base: { id: ref } }) as never, cat)!.creature;
      return [{ ref }, { presetCreature: preset, presetId: 'p' }, { statblock: statblockDeLaCreature(creature, 's', sourceDeLaGraine, cat) }].map((p) => spawnEnemy(p, 'e', undefined, sourceDeLaGraine, {}, cat));
    };

    it('l’idole sauvage jette son Intelligence, par la créature, un preset ou un statbloc copié', () => {
      for (const c of naissances('idole-sauvage')) expect(reussitesMentales(coeur, c)).toEqual([false, coeur === '4e', true]);
    });

    it('le colosse nécrofex jette Intelligence et Force Mentale, et réussit d’office en Sociabilité', () => {
      for (const c of naissances('colosse-necrofex')) expect(reussitesMentales(coeur, c)).toEqual([false, false, true]);
    });

    it('un statbloc d’auteur Fabriqué à Int 15, FM 40, Soc 10 jette les trois', () => {
      const c = spawnEnemy({ statblock: { type: 'statblock', label: 'S', char: { intelligence: 15, 'force-mentale': 40, sociabilite: 10, endurance: 30 }, traits: [{ id: 'fabrique' }] } }, 'e', undefined, sourceDeLaGraine, {}, cat);
      expect(reussitesMentales(coeur, c)).toEqual([false, false, false]);
    });

    it.each<[string, SpawnExtras]>([
      ['seul', {}], ['avec une Mutation tirée à la naissance', { optionals: [{ id: 'mutation' }] }],
    ])('un humain sous le gabarit de statue, %s, réussit d’office', (_nom, extras) => {
      const humain = entreeDe('creatures', 'humain', cat)!;
      expect(humain.char['force-mentale']).toBeGreaterThan(0);
      for (const porteur of [{ ref: 'humain' }, { statblock: statblockDeLaCreature(humain, 's', sourceDeLaGraine, cat) }]) {
        const c = spawnEnemy({ ...porteur, gabarits: [{ id: 'statue-animee-en-pierre' as const }] }, 'e', undefined, sourceDeLaGraine, extras, cat);
        if (extras.optionals) expect(c.mutations?.length).toBeGreaterThan(0);
        expect(reussitesMentales(coeur, c)).toEqual([true, coeur === '4e', true]);
      }
    });
  });

  it('les Caractéristiques d’un Fabriqué relevées en jeu ne sont pas imprimées', () => {
    const c = naitre('4e', 'zombie');
    c.characteristics.intelligence = 30;
    expect(reussitesMentales('4e', c)).toEqual([true, true, true]);
  });
});

it('4e : une Compétence avancée non acquise reste refusée (LDB 09 l.30)', () => {
  expect(peutTenter(naitre('4e', 'zombie'), { skill: { id: 'langue', spec: 'magick' } }, CATALOGUES['4e'])).toBe(false);
});

it('5e : l’échec imposé par la langue amputée l’emporte (CRB 038 l.302)', () => {
  const cat = CATALOGUES['5e'];
  const c = naitre('5e', 'zombie');
  ouvrir('5e', c);
  expect(jeter('5e', c, { skill: { id: 'langue' } }).success).toBe(true);
  c.traumas = avecSequelles([], [{ traumaId: 'langue-amputee', location: 'tete', crb: true, atteinte: entreeDe('traumas', 'langue-amputee', cat)?.effetCrb?.atteinte, label: 'Langue amputée' }]);
  const banc = ouvrir('5e', c);
  expect(jeter('5e', c, { skill: { id: 'langue' } }, 1)).toMatchObject({ success: false, echecImpose: true });
  expect(chancesDuJet(banc.getState(), { porteur: c.id, teste: { skill: { id: 'langue' } } }, cibleDuTest(0, 'intermediaire', 0, getTestPolicy(cat)))).toBe(0);
});

it('5e : Résistance (Magie) ne se dépense pas sur un Test réussi d’office, et emporte toujours un Test d’Endurance (CRB 021 l.514)', () => {
  const c = combattantDeTest({ id: 'p', camp: 'neutre', traits: [{ id: 'fabrique' }], talents: [{ talentId: 'resistance', spec: 'magie', times: 1 }] });
  const banc = ouvrir('5e', c);
  const usages = () => banc.getState().party[0].usagesDeSeance;
  const soc = jeter('5e', c, { characteristic: 'sociabilite' }, 99, 'magie');
  expect([soc.success, soc.dOffice, usages()]).toEqual([true, undefined, undefined]);
  expect(jeter('5e', c, { characteristic: 'endurance' }, 99, 'magie')).toMatchObject({ success: true, dOffice: true });
  expect(usages()).toEqual({ 'resistance|magie': 1 });
});

describe.each(COEURS)('Ce qu’annonce le jet, %s', (coeur) => {
  const cat = CATALOGUES[coeur];
  const cible = cibleDuTest(0, 'intermediaire', 0, getTestPolicy(cat));

  it('chances 100 %, seuil 100 ; un Test d’Endurance garde les siens', () => {
    const c = naitre(coeur, 'zombie');
    const s = ouvrir(coeur, c).getState();
    const annonce = (characteristic: CharKey) => { const jet = { porteur: c.id, teste: { characteristic } }; return [chancesDuJet(s, jet, cible), seuilDuJet(s, jet, cible)]; };
    expect(annonce('intelligence')).toEqual([1, 100]);
    const [chances, seuil] = annonce('endurance');
    expect(chances).toBeLessThan(0.2);
    expect(seuil).toBeLessThan(20);
  });

  it('le d100 qui suit un Test réussi d’office est celui qui suivrait un Test jeté', () => {
    const suite = (traits: Combatant['traits']) => {
      const c = combattantDeTest({ id: 'p', camp: 'neutre', traits });
      ouvrir(coeur, c).getState().ensemencerLeTirage(7);
      const premier = jeterLeTest({ porteur: c.id, teste: { characteristic: 'intelligence' } }, cible, battleRng(), undefined, undefined, cat);
      return { forcee: premier.forcee, suivant: battleRng().int(1, 100) };
    };
    const [fabrique, autre] = [suite([{ id: 'fabrique' }]), suite([])];
    expect([fabrique.forcee, autre.forcee]).toEqual([true, undefined]);
    expect(fabrique.suivant).toBe(autre.suivant);
  });
});

it('4e : une incantation figée à DR +3 l’emporte de 2 sur un Fabriqué, qui ne résiste pas (LDB 12 l.160)', () => {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] });
  ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  const zombie = { ...spawnEnemy({ ref: 'zombie' }, E.id, { x: 12, y: 10 }, sourceDeLaGraine, {}, CATALOGUES['4e']) };
  H.pos = { x: 10, y: 10 };
  banc.setState({
    battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? zombie : c.camp === 'ennemis' ? { ...c, dead: true } : c)) },
    ...incantationPosee({ casterId: H.id, targetId: E.id, spellId: 'chair-de-pierre', missile: false,
      result: { cast: true, roll: 40, target: 70, base: 70, sl: drFixe(3), isCritical: false, isFumble: false } } as never),
  });
  mettreLeMJ(banc);
  imposerLesD100(99);
  banc.getState().jetValider('cascade');
  banc.getState().jetLancer('cascadeEnBande', E.id);
  expect(rangeeOpposee(banc.getState(), E.id).result).toMatchObject({ success: false, sl: 1, forcee: true });
});

it.each(COEURS)('%s : l’élémentaire de mer jette son incantation, sur la Force (MDG 85 l.29)', (coeur) => {
  const cat = CATALOGUES[coeur];
  const c = naitre(coeur, 'elementaire-de-mer');
  ouvrir(coeur, c);
  const incanter = (de: number) => resolveCasting(c, entreeDe('spells', 'armure-aethyrique', cat)!, de, 'intermediaire', 0, {}, {}, {}, [], cat);
  expect([incanter(5).cast, incanter(99).cast]).toEqual([true, false]);
});

describe('La Bête des marais seule, au début du Round (LDB 85 l.335 ; CRB 106 l.183)', () => {
  it.each([['4e', 99, false], ['5e', 99, true], ['5e', 40, false]] as const)('%s, dé %i : son tour est perdu, %s', (coeur, de, perdu) => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur] });
    banc.getState().ensemencerLeTirage(11);
    ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
    const b = banc.getState().battle!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    const bete = spawnEnemy({ ref: 'bete-des-marais' }, E.id, { x: 18, y: 4 }, sourceDeLaGraine, {}, CATALOGUES[coeur]);
    banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? bete : c.camp === 'ennemis' ? { ...c, dead: true } : { ...c, pos: { x: 4, y: 14 } })) } });
    deDeCombat(de);
    franchirLeRound(banc, [E.id]);
    lancerLeRoundDu(banc);
    const { battle } = banc.getState();
    expect([battle!.order[battle!.turn], battle!.acted]).toEqual([E.id, perdu]);
  });
});
