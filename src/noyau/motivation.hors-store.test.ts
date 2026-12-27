/** La Motivation reconnue en jeu : l'acte de sa donnée rend la Détermination de la règle `motivation`, une fois par
 *  période et, s'il compte par lieu, dans chaque lieu. LDB 05 l.431-443 ; LDB 17 l.79-83 ; CRB 116 l.35 ; GMB 30 l.129-131 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Cadence } from '../engine/cadence';
import { echeancesFranchies, MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { lesDesA } from './battleRng.testkit';
import { evalCondition, EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { resolveMax } from '../engine/talentEffects';
import { cibleBrute, evaluateTest } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/test-fixture';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { startCascade } from './cascade';
import { draineEtapes, poseSansEffet } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { commitPlacedZone } from './combat/enchainement';
import { testFlow } from './monde/flow';
import { cleDeFixture } from './noyau.testkit';
import { jouerLActivite, jouerLIssueDuTest } from './triggeredEffects';
import { issueDeMarge } from '../engine/issueDeTest';
import { idDuTest } from './testDeScene.testkit';

const cat = catalogueDuProcessus();
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le groupe d'un seul héros, sa Détermination vide sous un maximum de 3, dans la scène de test. */
function seul(patch: Partial<Combatant>): Combatant {
  const h = Object.assign(herosDeScenario(idsDeTest, 'pretre'), { resilience: 3, resolve: 0 }, patch);
  banc.setState({ party: [h], battle: null, pendingCascade: null, scene: testScene(), gameTime: 10 * MINUTES_PER_DAY });
  return h;
}
const heros = () => banc.getState().party[0];
/** L'issue d'un Test de la Compétence `skill` du héros, réussi ou raté. */
const test = (skill: string, reussi = true): void => {
  jouerLIssueDuTest(banc.getState, heros(), { issue: issueDeMarge(reussi ? 1 : -1), de: null, jet: { porteur: heros().id, teste: { skill: { id: skill } } }, set: banc.setState });
};

describe('l’acte reconnu (LDB 17 l.81-83)', () => {
  it('le Test que l’acte exige, réussi, rend 1 Point ; un autre Test, ou le même raté, rien', () => {
    seul({ motivation: 'curieux' });
    test('ragot', false);
    test('charme');
    expect(heros().resolve).toBe(0);
    test('ragot');
    expect(heros().resolve).toBe(1);
  });

  it('« Trouver l’espoir » : l’action tentée malgré tout paie quand elle échoue (GMB 30 l.53)', () => {
    seul({ motivation: 'trouver-l-espoir' });
    test('ragot');
    expect(heros().resolve).toBe(0);
    test('ragot', false);
    expect(heros().resolve).toBe(1);
  });

  it('le Point rendu se lit au journal, sous le nom de la Motivation', () => {
    seul({ motivation: 'curieux' });
    const entrees = capterLesEntrees(banc);
    const lignes = jouerLIssueDuTest(banc.getState, heros(), { issue: issueDeMarge(1), de: null, jet: { porteur: heros().id, teste: { skill: { id: 'ragot' } } }, set: banc.setState });
    expect([...entrees, ...lignes].filter((e) => e.sorte === 'fait')).toMatchObject([
      { fait: { genre: 'reserve', champ: 'resolve', valeur: 1, total: 1 }, source: { entite: { kind: 'motivation', id: 'curieux' } } },
    ]);
  });

  it('une fois par semaine et par acte : un autre acte de la même Motivation paie, le même attend la semaine du calendrier qui suit', () => {
    const [lundi, suivant] = echeancesFranchies(0, 60 * MINUTES_PER_DAY, { semaines: 1 }, 0, cat);
    seul({ motivation: 'curieux' });
    banc.setState({ gameTime: lundi });
    test('ragot');
    test('ragot');
    expect(heros().resolve, 'le même acte').toBe(1);
    test('recherche');
    expect(heros().resolve, 'un autre acte').toBe(2);
    banc.setState({ gameTime: suivant - 1 });
    test('ragot');
    expect(heros().resolve, 'la dernière minute de la semaine').toBe(2);
    banc.setState({ gameTime: suivant });
    test('ragot');
    expect(heros().resolve, 'la semaine suivante').toBe(3);
  });

  it('« Sigmar » : la prière compte à nouveau dans un autre lieu la même semaine', () => {
    seul({ motivation: 'sigmar' });
    test('priere');
    test('priere');
    expect(heros().resolve).toBe(1);
    banc.setState({ scene: { ...testScene(), id: 'un-autre-temple' } });
    test('priere');
    expect(heros().resolve).toBe(2);
  });

  it('à son maximum, l’acte ne rend rien et ne se consomme pas', () => {
    const max = resolveMax(seul({ motivation: 'curieux' }), cat);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, resolve: max })) }));
    test('ragot');
    expect([heros().resolve, heros().actesReconnus]).toEqual([max, undefined]);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, resolve: 0 })) }));
    test('ragot');
    expect(heros().resolve).toBe(1);
  });

  it('un héros 5e n’a pas de Motivation : aucun acte ne le paie (CRB 116 l.35)', () => {
    seul({ motivation: 'curieux', progression: '5e', fate: 3, fortune: 0, fortuneDeBase: 3 });
    test('ragot');
    expect([heros().fortune, heros().actesReconnus]).toEqual([0, undefined]);
  });

  it('joué en scène : le Test résolu par sa fenêtre paie l’acte', () => {
    seul({ motivation: 'curieux' });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'ragot' } }, EMPTY_FLOW, EMPTY_FLOW), 'Rumeurs', { heroId: heros().id });
    lesDesA(1, 1, () => { banc.getState().jetLancer('cascade', idDuTest(banc.getState())); banc.getState().jetValider('cascade'); });
    expect(heros().resolve).toBe(1);
  });

  it('Se jeter dans un combat : l’ouverture du combat paie', () => {
    seul({ motivation: 'un-bon-combat' });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    expect(banc.getState().battle!.combatants.find((c) => c.id === heros().id)!.resolve).toBe(1);
  });
});

describe('la foi et la Motivation du même prêtre (LDB 17 l.81-83 ; LDB 40 l.25-31)', () => {
  const pecher = (): void => {
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, infractionsConsenties: ['gods/shallya/oisivete'] })) }));
    jouerLActivite(banc.getState, banc.setState, heros(), 'tripot');
  };
  const PRETRE: Partial<Combatant> = { motivation: 'curieux', talents: [{ talentId: 'beni', spec: 'shallya', times: 1 }], sinPoints: 0 };

  it('un Péché du jour n’oublie pas l’acte payé dans la semaine : chaque clé garde sa période', () => {
    const [lundi] = echeancesFranchies(0, 60 * MINUTES_PER_DAY, { semaines: 1 }, 0, cat);
    seul(PRETRE);
    banc.setState({ gameTime: lundi });
    test('ragot');
    banc.setState({ gameTime: lundi + 2 * MINUTES_PER_DAY });
    pecher();
    test('ragot');
    expect([heros().sinPoints, heros().resolve]).toEqual([1, 1]);
  });

  it('sa Détermination à son maximum n’empêche pas le Péché', () => {
    seul(PRETRE);
    heros().resolve = resolveMax(heros(), cat);
    pecher();
    expect(heros().sinPoints).toBe(1);
  });
});

describe('la Motivation ruineuse (GMB 30 l.129-131)', () => {
  /** Le héros à la Motivation ruineuse « Débauche », sa Détermination à `resolve`, gagne un pari. */
  const suivre = (resolve: number, active: boolean, cadence: Cadence = 'manuel') => {
    banc = ouvrirLeBanc({ cadence, catalogue: catalogueDuBanc({ 'motivations-ruineuses': active }) });
    seul({ motivation: 'debauche', resolve, corruption: 0 });
    test('pari');
  };
  const choisir = (choix: 'oui' | 'non') => draineEtapes(banc.getState, 5, poseSansEffet, () => choix);

  it('l’acte offre un Point de plus contre un Point de Corruption ; le joueur accepte ou non', () => {
    suivre(0, true);
    expect(heros().resolve, 'le Point de l’acte ne se paie pas').toBe(1);
    expect(choisir('oui').map((e) => e.kind)).toEqual(['choixDeclenche']);
    expect([heros().resolve, heros().corruption]).toEqual([2, 1]);
    suivre(0, true);
    choisir('non');
    expect([heros().resolve, heros().corruption]).toEqual([1, 0]);
  });

  it('règle éteinte, ou réserve que l’acte remplit : aucun échange', () => {
    for (const [resolve, active] of [[0, false], [2, true]] as const) {
      suivre(resolve, active);
      expect([banc.getState().pendingCascade, heros().resolve, heros().corruption]).toEqual([null, resolve + 1, 0]);
    }
  });

  it('en cadence automatique, personne ne prend la Corruption pour le joueur', () => {
    suivre(0, true, 'auto');
    expect([banc.getState().pendingCascade, heros().resolve, heros().corruption]).toEqual([null, 1, 0]);
  });

  /** Le combat ouvert par un héros à la Motivation « Un bon combat » : sa Détermination et sa Corruption, et les choix offerts. */
  const ouvrirLeCombat = (cadence: Cadence) => {
    banc = ouvrirLeBanc({ cadence, catalogue: catalogueDuBanc({ 'motivations-ruineuses': true }) });
    seul({ motivation: 'un-bon-combat', corruption: 0 });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    const offerts = draineEtapes(banc.getState, 40, poseSansEffet, () => 'oui').filter((e) => e.kind === 'choixDeclenche').length;
    const { resolve, corruption } = banc.getState().battle!.combatants.find((c) => c.id === heros().id)!;
    return { offerts, resolve, corruption, enVol: banc.getState().pendingCascade };
  };

  it('en combat, l’échange s’offre à l’ouverture et le combat reprend, en cadence rapide aussi ; en cadence automatique, il n’est pas pris', () => {
    for (const cadence of ['manuel', 'rapide'] as const) expect(ouvrirLeCombat(cadence), cadence).toEqual({ offerts: 1, resolve: 2, corruption: 1, enVol: null });
    expect(ouvrirLeCombat('auto')).toMatchObject({ offerts: 0, resolve: 1, corruption: 0 });
  });
});

describe('chaque Test joué dit son issue une fois, à sa clôture', () => {
  it('le Test étendu : un Round réussi paie à sa validation, l’abandon qui suit ne reprend rien, le Round suivant ne repaie pas le premier (LDB 12 l.174)', () => {
    seul({ motivation: 'rebelle' });
    const g = banc.getState;
    g().ouvrirLeTestEtendu({ actorId: heros().id, label: 'Serrure', skillLabel: 'Crochetage', skill: { id: 'crochetage' }, target: 70, drCible: 15 });
    const reussirLeRound = (reussi: boolean): void => {
      const p = g().pendingExtendedTest!;
      banc.setState({ pendingExtendedTest: { ...p, rounds: p.rounds.map((r) => (r.result ? r : { ...r, result: { target: 70, roll: reussi ? 11 : 80, sl: drFixe(reussi ? 6 : -1), success: verdictFixe(reussi) } })) } });
      g().jetValider('testEtendu');
    };
    reussirLeRound(true);
    expect([heros().resolve, g().pendingExtendedTest?.rounds.length]).toEqual([1, 2]);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, actesReconnus: undefined })) }));
    reussirLeRound(false);
    expect(heros().resolve, 'le Round raté ne rejoue pas l’issue du premier').toBe(1);
    g().jetAnnuler('testEtendu');
    expect([heros().resolve, g().pendingExtendedTest]).toEqual([1, null]);
  });

  it('le Test combiné n’est réussi que si ses deux lectures le sont (LDB 12 l.206)', () => {
    const jouer = (cibleDePerception: number): number | undefined => {
      const h = seul({ motivation: 'plus-maline-que-les-autorites' });
      startCascade(banc.getState, banc.setState, { title: 'Repérage', icon: 'navigation/des', purpose: 'test', steps: [{
        id: 'reperage', kind: cleDeFixture('sonde-muette'), actorId: h.id, icon: 'navigation/des', label: fixtureText('Repérage'), teste: { skill: { id: 'discretion' } }, base: 70, target: 70, difficulty: 'intermediaire', rollLabel: 'Discrétion',
        second: { label: 'Perception', teste: { skill: { id: 'perception' } }, base: cibleDePerception, target: cibleDePerception, difficulty: 'intermediaire' },
        result: { roll: 52, target: 70, sl: drFixe(2), success: verdictFixe(true), secondeLecture: evaluateTest(52, cibleBrute({ roll: 52, target: cibleDePerception })) },
      }] });
      banc.getState().jetValider('cascade');
      return heros().resolve;
    };
    expect([jouer(30), jouer(60)]).toEqual([0, 1]);
  });

  /** L'incantation du sort `spellId` par le héros, son jet posé : ce qui lit ensuite sa Détermination. */
  const incanter = (metier: Parameters<typeof herosDeScenario>[1], motivation: string, spellId: string, reussi: boolean, zone: boolean): (() => number | undefined) => {
    const c = Object.assign(herosDeScenario(idsDeTest, metier), { resilience: 3, resolve: 0, motivation, pos: { x: 5, y: 5, z: 0 }, spells: [spellId] });
    const ennemi = { ...blessuresSurLeProfil(herosDeScenario(idsDeTest, 'soldat')), id: 'ennemi', kind: 'ennemi' as const, pos: { x: 40, y: 40, z: 0 }, wounds: blessuresDeBase(40), advantage: elanFixe(0) };
    banc.setState({
      scene: undefined, party: [], gameTime: 10 * MINUTES_PER_DAY,
      battle: { combatants: [c, ennemi], order: [c.id, ennemi.id], baseOrder: [c.id, ennemi.id], turn: 0, round: 1, action: 'incantation', selectedSpellId: spellId, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [] },
      pendingCast: { casterId: c.id, targetId: c.id, spellId, missile: false, result: { cast: reussi, roll: reussi ? 11 : 97, target: 60, sl: drFixe(reussi ? 4 : -3), isCritical: false, isFumble: false }, ...(zone ? { zone: { center: null } } : {}) },
    } as unknown as Parameters<typeof banc.setState>[0]);
    return () => banc.getState().battle!.combatants.find((x) => x.id === c.id)!.resolve;
  };

  it('la zone d’effet posée au clic : l’issue se joue à la pose', () => {
    const resolve = incanter('pretre', 'sigmar', 'comete-a-deux-queues', true, true);
    banc.getState().jetValider('incantation');
    expect([resolve(), !!banc.getState().pendingCast], 'la fenêtre attend la pose').toEqual([0, true]);
    commitPlacedZone(banc.getState, banc.setState, { x: 12, y: 5, z: 0 });
    expect([resolve(), banc.getState().pendingCast]).toEqual([1, null]);
  });

  it('un sort raté ne paie pas l’acte de lancer un sort', () => {
    const jouer = (reussi: boolean): number | undefined => {
      const resolve = incanter('sorcier', 'montrer-l-utilite-de-la-magie', 'flechette', reussi, false);
      banc.getState().jetValider('incantation');
      return resolve();
    };
    expect([jouer(false), jouer(true)]).toEqual([0, 1]);
  });
});

describe('la donnée', () => {
  it('chaque Motivation a de quoi être reconnue, et chaque prétiré une Motivation du catalogue', () => {
    for (const m of collectionDuCatalogue('motivations', cat)) expect(m.reconnue.length, m.id).toBeGreaterThan(0);
    for (const p of collectionDuCatalogue('pregens', cat)) expect(entreeDe('motivations', p.motivation, cat), p.id).toBeDefined();
  });

  it('la Condition `motivation` lit celle de chaque membre', () => {
    const h = seul({ motivation: 'curieux' });
    const ctx = { party: [h] } as unknown as Parameters<typeof evalCondition>[1];
    expect([evalCondition({ kind: 'motivation', id: 'curieux' }, ctx), evalCondition({ kind: 'motivation', id: 'sigmar' }, ctx)]).toEqual([true, false]);
  });
});

describe('le choix du joueur', () => {
  it('ecrireLHistorique : un id du catalogue ; un id inconnu ou un héros 5e se refuse', () => {
    seul({ motivation: undefined });
    banc.getState().ecrireLHistorique(heros().id, { motivation: 'rebelle' });
    expect(heros().motivation).toBe('rebelle');
    banc.getState().ecrireLHistorique(heros().id, { motivation: 'Foi' });
    expect([heros().motivation, banc.getState().refus?.raison]).toEqual(['rebelle', { motif: 'champFerme' }]);
    banc.setState((s) => ({ refus: null, party: s.party.map((h) => ({ ...h, progression: '5e' as const })) }));
    banc.getState().ecrireLHistorique(heros().id, { motivation: 'curieux' });
    expect(banc.getState().refus?.raison).toEqual({ motif: 'champFerme' });
  });
});
