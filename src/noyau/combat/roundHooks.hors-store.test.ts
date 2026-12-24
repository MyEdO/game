import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import {
  AUX_ARMES_DE_TEST,
  catalogueDeTest,
  REGLES_DES_FLUX,
  type LivreDeTest,
  REGLES_DE_MAGIE,
  TABLES_DE_SURINCANTATION,
} from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { runCombatHooks, type CombatHookCtx } from '../combatHooks';
import { battleRng, poserBattleRng, seedBattleRng } from '../battleRng';
import { deDeLaPartie, desEnSuite } from '../../engine/dice.testkit';
import { windsOfMagicAtCombatStart } from '../combatFlow';
import { hasCondition, COND, pendingPlusExtensions } from '../../engine/conditions';
import { engage } from '../../engine/engagement';
import type { ActiveEffect, Combatant } from '../../engine/types';
import type { BattleState } from '../etat';
import { campDuJet, type EntreeDuJournal } from '../../engine/journal';
import { faitsDe } from '../../engine/faits';
import { PROL } from '../../engine/journal.testkit';
import { nomDe } from '../../engine/nom';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from '../../engine/combattantDeTest.testkit';
import { ciblePsy } from '../../engine/psych/ciblage';
import { TABLES } from './roundHooks';
import { REGLES_D_INCANTATION } from '../../engine/catalogueIncantation.testkit';
import * as tests from '../../engine/tests';

const source = { book: 'livre-de-base', page: 168 } as const;
const idMaitrise = 'maitrise-du-temoin-de-round';
const idPsy = 'defense-du-temoin-de-round';
const idSequelle = 'sequelle-du-temoin-de-round';
const catalogueDeRound = (regles: LivreDeTest['regles'] = {}, documents: LivreDeTest = {}) => catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'combat-se-fatiguer', label: 'Se fatiguer', ref: 'LDB 16 l.97',
    group: 'Combat', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'combat-round-secondes', label: 'Durée du round', ref: 'LDB 13 l.13',
    group: 'Combat', kind: 'param', default: 5, min: 1, max: 60,
  }, {
    type: 'reglesOptionnelles', id: 'vents-tourbillonnants', label: 'Vents Tourbillonnants', ref: 'LDB 46 l.179-190',
    group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'],
  }, ...REGLES_D_INCANTATION],
  'etats.json': [{ id: 'extenue', type: 'etats', label: 'Exténué', marqueCouleur: '#779966', source }],
  'skills.json': [
    { id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source },
    { id: 'perception', type: 'skills', label: 'Perception', characteristic: 'initiative', acces: 'base', source },
  ],
  'spells.json': [{
    id: 'arme-aethyrique', type: 'spells', label: 'Arme aethyrique', family: 'arcane', ecole: 'Magie des Arcanes',
    commun: true, subType: null, cn: null, range: null, target: null, source, desc: 'Sort du témoin.',
    duration: { kind: 'rounds', value: 1, plus: true },
  }],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'regles.json': [...REGLES_DE_MAGIE, {
    id: 'superiorite-numerique', type: 'regles', label: 'Supériorité numérique', desc: '', source,
    rangees: [
      { id: 'deux-contre-un', label: 'Deux contre un', palier: 'accessible', famille: 'circonstance', seuil: 2 },
      { id: 'trois-contre-un', label: 'Trois contre un', palier: 'facile', famille: 'circonstance', seuil: 3 },
    ],
    variants: [{ when: { coeur: '5e' }, source, rangees: [
      { id: 'deux-contre-un', label: 'Surnombre', dr: 1, famille: 'circonstance', seuil: 2 },
      { id: 'encercle', label: 'Encerclé', dr: 2, famille: 'circonstance' },
    ] }],
  }],
  'talents.json': [{ id: 'seconde-vue', type: 'talents', label: 'Seconde Vue', max: 1, test: null, source }],
  'vents-tourbillonnants.json': {
    id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents privés',
    die: { n: 1, sides: 6 },
    entries: [{ id: 'vent-du-catalogue-prive', min: 1, max: 6, mod: 47, label: 'Vent privé' }],
  },
  ...documents,
  regles,
});
const catalogueDeBase = catalogueDeRound();
const fatigueActive = catalogueDeRound({ 'combat-se-fatiguer': true });

const combatant = (over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'x', label: 'X', kind: 'ennemi', ...over, characteristics: { endurance: 1, ...over.characteristics },
});

const ctx = (combatants: Combatant[], catalogue = catalogueDeBase, dits: EntreeDuJournal[] = []): CombatHookCtx => {
  const battle: BattleState = {
    combatants, order: combatants.map(({ id }) => id), turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  return { get: () => ({ ...banc.getState(), battle, catalogue }), set: () => {}, battle, sink: (e) => { dits.push(e); } };
};

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeBase }); });

it('joue les options du catalogue du round, indépendamment de la partie branchée', () => {
  const optionsActives = catalogueDeRound({ 'combat-se-fatiguer': true, 'vents-tourbillonnants': 'round' });
  const jouer = (catalogue: Catalogue) => {
    seedBattleRng(4);
    const c = combatant({ characteristics: { endurance: 35 }, effortRounds: 0 });
    const cadre = ctx([c], catalogue);
    runCombatHooks('onRoundEnd', cadre);
    return [c.effortRounds, cadre.battle.windsOfMagic?.mod];
  };
  expect([jouer(optionsActives), jouer(catalogueDeBase), jouer(optionsActives)]).toEqual([
    [1, 47], [0, undefined], [1, 47],
  ]);
});

describe('roundHooks — se-fatiguer (combat-se-fatiguer, LDB 16 l.97)', () => {
  it('règle OFF (défaut) : aucun effet, le compteur ne bouge pas', () => {
    const c = combatant({ effortRounds: 5 });
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(c.effortRounds).toBe(5);
    expect(hasCondition(c, COND.extenue, catalogueDeBase)).toBe(false);
  });

  it('sous le seuil (Bonus d’Endurance Rounds) : accumule sans Test ni État', () => {
    const c = combatant({ characteristics: { endurance: 35 }, effortRounds: 0 }); // BE=3 → seuil 3
    runCombatHooks('onRoundEnd', ctx([c], fatigueActive));
    expect(c.effortRounds).toBe(1);
    expect(hasCondition(c, COND.extenue, catalogueDeBase)).toBe(false);
  });

  it('au seuil, Test de Résistance raté → État Exténué, compteur remis à zéro', () => {
    seedBattleRng(4); // 1ᵉʳ d100 = 93 → Test de Résistance raté (cible ≈ Endurance basse)
    const c = combatant({ effortRounds: 0 }); // E=1 → seuil 1
    const dits: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', ctx([c], fatigueActive, dits));
    expect(hasCondition(c, COND.extenue, catalogueDeBase)).toBe(true);
    expect(c.effortRounds).toBe(0);
    expect(dits.map((e) => (e.sorte === 'jet' ? { sorte: 'jet', reussi: e.reussi } : e)), 'le jet raté, puis l’Exténué dit par son seul fait').toEqual([
      { sorte: 'jet', reussi: false },
      { sorte: 'fait', nom: nomDe(c), fait: { genre: 'etat', cible: c.id, camp: 'hostile', id: COND.extenue, valeur: 1 } },
    ]);
  });

  it('au seuil, Test de Résistance réussi (DR obtenu) → délai repoussé de DR Rounds, pas 1+DR (LDB 16 l.97)', () => {
    seedBattleRng(9); // 1ᵉʳ d100 = 20 → cible 40 (E) : réussite, DR = 2
    const c = combatant({ characteristics: { endurance: 40 }, effortRounds: 3 }); // BE=4 → seuil 4 (atteint après incrément)
    const dits: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', ctx([c], fatigueActive, dits));
    expect(hasCondition(c, COND.extenue, catalogueDeBase)).toBe(false);
    expect(c.effortRounds).toBe(2); // 4 (seuil atteint) − DR(2) — PAS 4 − (1+2) = 1
    expect(dits, 'le jet de Résistance, et rien d’autre').toEqual([
      { sorte: 'jet', camp: campDuJet(nomDe(c), { teste: { skill: { id: 'resistance' } }, difficulte: 'intermediaire' }, { roll: 20, target: 40, success: true, sl: 2 }), reussi: true },
    ]);
  });
});

describe('roundHooks — Durée « + » PNJ (LDB 47 l.311, #543) : arbitrage — l’IA prolonge SYSTÉMATIQUEMENT, résolu INLINE', () => {
  const plusEffect = (): ActiveEffect => ({ label: 'Arme aethyrique', bonus: 0, duration: { scale: 'rounds', left: 1 }, sourceSpellId: 'arme-aethyrique' });

  it('Test de Force Mentale réussi (FM haute) → +1 Round, aucune offre laissée en attente', () => {
    seedBattleRng(5); // graine donnant un jet bas
    const c = combatant({ activeEffects: [plusEffect()], characteristics: { endurance: 1, 'force-mentale': 95 } });
    const dits: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', ctx([c], catalogueDeBase, dits));
    expect(dits.map((e) => (e.sorte === 'jet' ? [e.sorte, e.camp.sujet, e.reussi] : [e.sorte])), 'le jet de Force Mentale, puis la prolongation').toEqual([
      ['jet', { teste: { characteristic: 'force-mentale' }, difficulte: 'intermediaire' }, true], ['fait'],
    ]);
    expect(dits[1]).toEqual(PROL(c, 'Arme aethyrique'));
    expect(pendingPlusExtensions(c)).toHaveLength(0); // résolu, plus d'offre en attente
    expect(c.activeEffects).toHaveLength(1);
    expect(c.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 1 });
  });

  it('Test de Force Mentale raté (FM basse) → expiration NORMALE (retrait effectif)', () => {
    seedBattleRng(1); // graine donnant un jet élevé
    const c = combatant({ activeEffects: [plusEffect()], characteristics: { endurance: 1, 'force-mentale': 5 } });
    runCombatHooks('onRoundEnd', ctx([c]));
    expect(c.activeEffects ?? []).toHaveLength(0);
  });

  it('un sort à DEUX effets gelés : UN seul Test de Force Mentale, qui vaut pour les deux', () => {
    const tirageApres = (effets: ActiveEffect[]) => {
      seedBattleRng(5);
      const c = combatant({ activeEffects: effets, characteristics: { endurance: 1, 'force-mentale': 95 } });
      runCombatHooks('onRoundEnd', ctx([c]));
      return { c, suivant: battleRng().int(1, 100) };
    };
    const seul = tirageApres([plusEffect()]);
    const deux = tirageApres([plusEffect(), plusEffect()]);
    expect(deux.suivant, 'deux effets du même sort consomment le tirage d’UN Test').toBe(seul.suivant);
    expect(pendingPlusExtensions(deux.c)).toEqual([]);
    expect(deux.c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 1 }, { scale: 'rounds', left: 1 }]);
  });
});

describe('Vents Tourbillonnants : le jet de Seconde vue de chaque combattant, un seul corps aux deux grains (LDB 46 l.179-190)', () => {
  const voyant = (id: string, initiative: number): Combatant => combatant({
    id, label: id.toUpperCase(), kind: 'heros', characteristics: { initiative },
    talents: [{ talentId: 'seconde-vue', times: 1 }], skills: [{ id: 'perception', characteristic: 'initiative', advances: 0 }],
  });
  const jet = (c: Combatant, roll: number, target: number, sl: number) => ({
    sorte: 'jet', camp: campDuJet(nomDe(c), { teste: { skill: { id: 'perception' } }, difficulte: 'facile' }, { roll, target, success: sl >= 0, sl }),
    reussi: sl >= 0, contexte: { id: 'secondeVue' },
  });
  /** Le d6 des Vents à 3, puis les d100 de Perception à 10 et 90. */
  const des = () => poserBattleRng(deDeLaPartie(desEnSuite([3, 10, 90], { ensuite: 50 })));
  afterEach(() => seedBattleRng(1));

  /** MUTATIONS : `c.kind !== 'heros' ||` remis au filtre de `tirerLesVents` ; `connusDe.add` ôté — rouge à chacune. */
  it('un ennemi porteur du Talent fait son Test, et perçoit les Vents pour son seul camp (LDB 46 l.181)', () => {
    poserBattleRng(deDeLaPartie(desEnSuite([3, 99, 10], { ensuite: 50 })));
    const cadre = ctx([voyant('a', 10), { ...voyant('e', 50), kind: 'ennemi' }], catalogueDeRound({ 'vents-tourbillonnants': 'scene' }));
    windsOfMagicAtCombatStart(cadre.get, cadre.set);
    expect(cadre.battle.windsOfMagic?.connusDe).toEqual(['hostile']);
  });

  it('à l’ouverture : EXACTEMENT un jet par héros, réussi ou raté, et la force révélée ; le crochet de Round rend la même suite', () => {
    des();
    const [a, b] = [voyant('a', 50), voyant('b', 10)];
    const catalogue = catalogueDeRound({ 'vents-tourbillonnants': 'scene' });
    banc.setState({ battle: ctx([a, b]).battle });
    windsOfMagicAtCombatStart(() => ({ ...banc.getState(), catalogue }), banc.setState);
    const attendus = [jet(a, 10, 90, 8), jet(b, 90, 50, -4)];
    const ouvert = banc.getState().battle!;
    expect([ouvert.log.map((l) => l.entree), ouvert.windsOfMagic?.connusDe]).toEqual([attendus, ['groupe']]);

    des();
    const dits: EntreeDuJournal[] = [];
    const round = ctx([voyant('a', 50), voyant('b', 10)], catalogueDeRound({ 'vents-tourbillonnants': 'round' }), dits);
    runCombatHooks('onRoundEnd', round);
    expect([dits.filter((e) => e.sorte === 'jet'), round.battle.windsOfMagic?.connusDe]).toEqual([attendus, ['groupe']]);
  });

  it('chaque camp ne les connaît que par ses propres voyants', () => {
    des();
    const adversaire = ctx([{ ...voyant('a', 50), kind: 'ennemi' }, voyant('b', 10)], catalogueDeRound({ 'vents-tourbillonnants': 'scene' }));
    windsOfMagicAtCombatStart(adversaire.get, adversaire.set);
    expect(adversaire.battle.windsOfMagic?.connusDe).toEqual(['hostile']);
  });
});

describe('roundHooks — Surnombre (LDB 14 l.110, LDB 10 l.765)', () => {
  it('le Surnombre retire 1 Avantage : un fait à la source de sa règle, avec son reste', () => {
    const cible = combatant({ id: 'c', label: 'Cible', kind: 'heros', advantage: elanFixe(2)});
    const adversaires = [combatant({ id: 'e0' }), combatant({ id: 'e1' })];
    for (const e of adversaires) engage(cible, e);
    const recu: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', { ...ctx([cible, ...adversaires]), sink: (e) => { recu.push(e); } });
    const pertes = recu.filter((e) => e.sorte === 'fait' && e.fait.genre === 'avantage');
    expect(pertes).toEqual([{
      sorte: 'fait', fait: { genre: 'avantage', unite: 'avantage', cible: 'c', camp: 'groupe', valeur: -1, total: 1 }, nom: 'Cible',
      source: { entite: { kind: 'regle', id: 'superiorite-numerique' } },
    }]);
  });

  it('compte le défenseur pour deux si son Talent privé le déclare', () => {
    const sansMaitrise = catalogueDeBase;
    const avecMaitrise = catalogueDeRound({}, {
      'talents.json': [{
        id: idMaitrise, type: 'talents', label: 'Maîtrise du témoin', max: 1, test: null,
        source, combat: { outnumberCount: ['defense'] },
      }],
    });
    const avantageRestant = (catalogue: Catalogue, nombre: number) => {
      const cible = combatant({ id: 'c', kind: 'heros', advantage: elanFixe(2), talents: [{ talentId: idMaitrise, times: 1 }] });
      const adversaires = Array.from({ length: nombre }, (_, index) => combatant({ id: `e${index}` }));
      for (const e of adversaires) engage(cible, e);
      runCombatHooks('onRoundEnd', ctx([cible, ...adversaires], catalogue));
      return cible.advantage;
    };
    expect([avantageRestant(avecMaitrise, 3), avantageRestant(sansMaitrise, 3),
      avantageRestant(avecMaitrise, 3), avantageRestant(avecMaitrise, 4)]).toEqual([2, 1, 2, 1]);
  });
});

// LDB 18 l.345-346
it('décompte le souffle selon la durée du round du Get', () => {
  const roundsDeTrois = catalogueDeRound({ 'combat-round-secondes': 3 });
  const roundsDeSept = catalogueDeRound({ 'combat-round-secondes': 7 });
  const jouer = (catalogue: Catalogue) => {
    const c = combatant({ breathHoldSeconds: 30, activeEffects: [{
      label: 'Privation d’air', bonus: 0, duration: { scale: 'rounds', left: 2 }, suffocates: true,
    }] });
    runCombatHooks('onRoundEnd', ctx([c], catalogue));
    return c.breathHoldSeconds;
  };
  expect([jouer(roundsDeTrois), jouer(roundsDeSept), jouer(roundsDeTrois)]).toEqual([27, 23, 27]);
});

// LDB 21 l.75
it('maintient ou retire l’affliction privée de sa source morte selon le catalogue du round', () => {
  const avecAffliction = catalogueDeRound({}, {
    'psychology.json': [{
      id: idPsy, type: 'psychology', label: 'Défense du témoin', marqueCouleur: '#779966', rendu: null,
      source, cibles: ['individu'], triggerOn: 'threatened', immuneWhileActive: ['peur'],
    }],
  });
  const jouer = (catalogue: Catalogue) => {
    const mort = combatant({ id: 'mort', dead: true });
    const c = combatant({ psychState: [{
      type: idPsy, active: true, sourceId: mort.id, cible: ciblePsy.individu(mort.id),
    }] });
    runCombatHooks('onRoundEnd', ctx([c, mort], catalogue));
    return c.psychState?.map(({ type, active }) => ({ type, active }));
  };
  const eteinte = [{ type: idPsy, active: false }];
  expect([jouer(avecAffliction), jouer(catalogueDeBase), jouer(avecAffliction)]).toEqual([eteinte, [], eteinte]);
});

// AA 07 l.127
it('aggrave la séquelle à partir de la fiche du catalogue du round', () => {
  const sous = (label: string) => catalogueDeRound({}, {
    'traumas.json': [{ id: idSequelle, type: 'traumas', label, desc: 'Séquelle du témoin.', source }],
  });
  const a = sous('Séquelle privée A');
  const b = sous('Séquelle privée B');
  const jouer = (catalogue: Catalogue) => {
    const c = combatant({ traumas: [{
      uid: 'plaie-du-temoin', location: 'brasD', label: 'Plaie du témoin',
      awaitingMedicalAid: true, perRound: { versTraumaId: idSequelle },
    }] });
    const recu: EntreeDuJournal[] = [];
    runCombatHooks('onRoundEnd', { ...ctx([c], catalogue), sink: (e) => { recu.push(e); } });
    return { sequelles: c.traumas?.map(({ label }) => label), faits: recu.map((e) => (e.sorte === 'fait' && e.fait.genre === 'sequelle' ? e.fait.fiches : e.sorte)) };
  };
  const attendu = (label: string) => ({
    sequelles: ['Plaie du témoin', label], faits: [[{ fiche: idSequelle, unites: 1 }]],
  });
  expect([jouer(a), jouer(b), jouer(a)]).toEqual([
    attendu('Séquelle privée A'), attendu('Séquelle privée B'), attendu('Séquelle privée A'),
  ]);
});

// LDB 46 l.179-190
it('passe au Test de Seconde Vue le catalogue du crochet des Vents', () => {
  const catalogue = catalogueDeRound({ 'vents-tourbillonnants': 'round' });
  const heros = combatant({ id: 'h', kind: 'heros', characteristics: { initiative: 95 }, talents: [{ talentId: 'seconde-vue', times: 1 }] });
  const espion = vi.spyOn(tests, 'rollTest');
  seedBattleRng(4);
  const cadre = ctx([heros], catalogue);
  try {
    TABLES.crochetsDeCombat.find(({ id }) => id === 'winds-of-magic-round')!.run(cadre);
    expect(espion).toHaveBeenCalledOnce();
    expect(espion.mock.calls[0][6]).toBe(catalogue);
    expect(cadre.battle.windsOfMagic).toMatchObject({ mod: 47, connusDe: ['groupe'] });
  } finally {
    espion.mockRestore();
  }
});

// AA 07 l.65 ; LDB 46 l.93
it('dissipe au round suivant selon la Mort Subite du catalogue de la bataille', () => {
  const sansMortSubite = catalogueDeRound({ 'combat-aa-blessures': 'aa', 'combat-mort-subite': 'off' }, AUX_ARMES_DE_TEST);
  const avecMortSubite = catalogueDeRound({ 'combat-aa-blessures': 'aa', 'combat-mort-subite': 'tous' }, AUX_ARMES_DE_TEST);
  const purge = TABLES.crochetsDeCombat.find(({ id }) => id === 'purge-expired-summons')!;
  const jouer = (catalogue: Catalogue) => {
    const lanceur = combatant({ id: 'lanceur', porteurDeFiche: FICHE_DE_TEST, wounds: blessuresDeBase(12, 0) });
    const liee = combatant({ id: 'liee', porteurDeFiche: FICHE_DE_TEST, summon: { byId: lanceur.id, despawnIfSummonerDown: true } });
    const echue = combatant({
      id: 'echue', porteurDeFiche: FICHE_DE_TEST, wounds: blessuresDeBase(12, 0), misHorsDeCombatPar: 'blessant',
      summon: { byId: lanceur.id, expiresAtRound: 2 },
    });
    const recu: EntreeDuJournal[] = [];
    const cadre = ctx([lanceur, liee, echue], catalogue);
    cadre.battle.baseOrder = [...cadre.battle.order];
    purge.run({ ...cadre, sink: (e) => { recu.push(e); } });
    expect(cadre.battle.round).toBe(1);
    return {
      combattants: cadre.battle.combatants.map(({ id }) => id),
      ordre: cadre.battle.order,
      ordreDeBase: cadre.battle.baseOrder,
      retraits: faitsDe(recu),
      attribution: echue.misHorsDeCombatPar,
    };
  };
  const retrait = (cible: string) => ({ genre: 'presence', cible, camp: 'hostile', raison: 'finDInvocation', valeur: -1 });
  const maintenue = {
    combattants: ['lanceur', 'liee'], ordre: ['lanceur', 'liee'], ordreDeBase: ['lanceur', 'liee'],
    retraits: [retrait('echue')], attribution: null,
  };
  expect([jouer(sansMortSubite), jouer(avecMortSubite), jouer(sansMortSubite)]).toEqual([
    maintenue, {
      combattants: ['lanceur'], ordre: ['lanceur'], ordreDeBase: ['lanceur'],
      retraits: [retrait('liee'), retrait('echue')], attribution: 'blessant',
    }, maintenue,
  ]);
});
