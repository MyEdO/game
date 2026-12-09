import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { candidatsDuTest, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { runFlow } from './combatEffects';
import { creerPartie, etatInitialDuJeu, EVT, previsualiserLeTest } from './index';
import { emptyScene } from './monde/scene';
import { makeRNG } from '../engine/dice';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { rollStep } from './rollSeam';
import { modificateurDeDifficulte, type Combatant, type ModLine, type Difficulty } from '../engine/types';
import { clampTarget, cibleDuTest } from '../engine/tests';
import { testStatePenalty } from '../engine/conditions';
import { battleRng, seedBattleRng } from './battleRng';
import { RULE_REF } from '../engine/ruleRefs';
import { ligneDe, lignesDe } from '../engine/modLine.testkit';
import type { TravelPlan } from './travelFlow';
import { ciblePsy } from '../engine/psych/ciblage';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { composerLeJeu } from '../hote/catalogue';

/**
 * PARITÉ de la cible d'un Test de scène : le calcul HISTORIQUE d'`openSkillTest`
 * (`value + modificateurDeDifficulte(difficulty, '4e') + météo`, borné par `clampTarget`) et le MONTEUR
 * canonique (`rollStep`, `rollSeam.ts`) rendent la MÊME cible ET le MÊME écrêtage — sur les quatre
 * régimes que ce site fait vivre : acteur sain, acteur à États + Soutien + malus social FONDUS,
 * allègement de Difficulté (`easierIf`), météo maritime SUR la cible. Le 5ᵉ cas exerce l'écrêtage.
 *
 * L'oracle est la formule HISTORIQUE, écrite ici à la main : elle survit à la migration du site et
 * refuse toute dérive de la cible. Le second volet exerce le monteur avec les canaux du contrat
 * (`valeur` fondue + `soutien` + `dansLaValeur` + `surLaCible`) — sa garde d'exactitude (`exact`,
 * THROW en DEV) juge au passage que la valeur d'`openSkillTest` se RECONSTRUIT depuis le Niveau de
 * Compétence nu, ce qu'aucune mesure n'avait établi. Les fiches du Codex que citent les lignes sociales se jouent en
 * `src/noyau/codex/lignes-sociales-fiches.hors-store.test.ts`.
 */

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = {
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30,
  agilite: 40, dexterite: 40, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
};

function hero(id: string, over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, name: id, label: id, kind: 'heros',
    characteristics: { ...CHARS },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
    skills: [], talents: [], items: [], psychState: [], engagedWith: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant;
}

const seaPlan = (precip: 'legeres' | 'abondantes' | 'tres-abondantes'): TravelPlan => ({
  routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'mer', hoursPerDay: 8, km: 100, kmDone: 0,
  sea: {
    heading: 'ouest', windFrom: 'ouest', daysAtSea: 0, step: 'meteo', lines: [], milesToday: 0,
    weather: { precipitations: precip, temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' },
  },
} as unknown as TravelPlan);

/** La cible HISTORIQUE, telle que le site la calculait avant le monteur (oracle de la parité). */
function cibleHistorique(value: number, difficulty: Difficulty, meteo = 0): { target: number; clamped?: number } {
  return clampTarget(cibleDuTest(value + modificateurDeDifficulte(difficulty, '4e') + meteo));
}

/** Les deux montages d'une même situation, comparés champ à champ (cible ET écrêtage). */
function memeCible(vieux: { target: number; clamped?: number }, monteur: { target: number; clamped?: number }): void {
  expect([vieux.target, vieux.clamped]).toEqual([monteur.target, monteur.clamped]);
}

describe('openSkillTest × monteur canonique — la cible est BIT-IDENTIQUE (#1153 L2’)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {} });
  });

  it('(a) acteur SAIN, Difficulté Intermédiaire : ancien calcul === rollStep', () => {
    const h = hero('h1', { skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }] } as Partial<Combatant>);
    banc.setState({ party: [h] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    expect(pt.skillValue).toBe(45); // Ag 40 + 5 avances, rien d'autre
    const vieux = cibleHistorique(pt.skillValue, 'intermediaire');
    const monteur = rollStep({ actor: h, test: { skill: { id: 'athletisme' } }, difficulty: 'intermediaire', valeur: pt.skillValue });
    memeCible(vieux, monteur);
    expect([pt.target, pt.clamped]).toEqual([monteur.target, monteur.clamped]);
  });

  it('(b) acteur à ÉTATS + Soutien + malus social FONDUS : le split du monteur reconstruit la valeur', () => {
    const h1 = hero('h1', {
      characteristics: { ...CHARS, sociabilite: 60 },
      skills: [{ id: 'charme', characteristic: 'sociabilite', advances: 10 }],
      conditions: [{ id: 'extenue', value: 2 }],
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }],
    } as unknown as Partial<Combatant>);
    const h2 = hero('h2', {
      characteristics: { ...CHARS, sociabilite: 20 },
      skills: [{ id: 'charme', characteristic: 'sociabilite', advances: 1 }],
    } as unknown as Partial<Combatant>);
    banc.setState({ party: [h1, h2] });
    // Le fixture EXERCE bien les trois postes (sinon la parité ne mesurerait rien).
    expect(testStatePenalty(h1, 'charme')).toBeLessThan(0);
    runFlow(banc.getState, banc.setState, testFlow(
      { skill: { id: 'charme' }, difficulty: 'difficile', vsGroups: ['elfe'], requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW,
    ));
    const pt = banc.getState().pendingTest!;
    expect(pt.actorId).toBe('h1');
    expect(pt.psychMod).toBe(-20); // Animosité « contenue » (LDB 21)
    expect(pt.target).toBe(20); // Soc 60 +10 avances −20 Exténué −20 Animosité +10 Soutien −20 Difficile
    expect(pt.support?.bonus).toBe(10); // Soutien de h2 (LDB 12)
    const vieux = cibleHistorique(pt.skillValue, 'difficile');
    const monteur = rollStep({
      actor: h1, test: { skill: { id: 'charme' } }, difficulty: 'difficile',
      valeur: pt.skillValue, soutien: pt.support,
      dansLaValeur: [{ label: 'Animosité', value: pt.psychMod!, famille: 'jet' }] as ModLine[],
    });
    memeCible(vieux, monteur);
    expect([pt.target, pt.clamped]).toEqual([monteur.target, monteur.clamped]);
  });

  it('(c) allègement `easierIf` + malus social : la Difficulté ALLÉGÉE est celle des deux calculs', () => {
    const h1 = hero('h1', {
      characteristics: { ...CHARS, sociabilite: 50 },
      skills: [
        { id: 'marchandage', characteristic: 'sociabilite', advances: 8 },
        { id: 'commerage', characteristic: 'sociabilite', advances: 2 },
      ],
      psychTraits: [{ type: 'prejuge', cible: ciblePsy.groupe('nain') }],
    } as unknown as Partial<Combatant>);
    banc.setState({ party: [h1] });
    runFlow(banc.getState, banc.setState, testFlow(
      {
        skill: { id: 'marchandage' }, difficulty: 'difficile', vsGroups: ['nain'], requireSL: 0,
        easierIf: { hasSkill: { id: 'commerage' }, steps: 1 },
      }, EMPTY_FLOW, EMPTY_FLOW,
    ));
    const pt = banc.getState().pendingTest!;
    expect(pt.easedBy).toBeTruthy();
    expect(pt.difficulty).not.toBe('difficile'); // allégée d'un cran
    expect(pt.psychMod).toBe(-10); // Préjugé (LDB 21)
    expect(pt.target).toBe(38); // Soc 50 +8 avances −10 Préjugé −10 Complexe (allégée d'un cran)
    const vieux = cibleHistorique(pt.skillValue, pt.difficulty as Difficulty);
    const monteur = rollStep({
      actor: h1, test: { skill: { id: 'marchandage' } }, difficulty: pt.difficulty,
      valeur: pt.skillValue,
      dansLaValeur: [{ label: 'Préjugé', value: pt.psychMod!, famille: 'jet' }] as ModLine[],
    });
    memeCible(vieux, monteur);
    expect([pt.target, pt.clamped]).toEqual([monteur.target, monteur.clamped]);
  });

  it('(d) météo maritime : le mod reste SUR LA CIBLE, hors de la valeur', () => {
    const h = hero('h1', { skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 0 }] } as Partial<Combatant>);
    banc.setState({ party: [h], travelPlan: seaPlan('abondantes') });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    const meteo = lignesDe(pt.mods, RULE_REF['meteo-maritime']);
    expect(meteo.map((m) => m.value)).toEqual([-20]);
    expect(pt.skillValue).toBe(40); // la météo n'entre PAS dans la valeur
    const vieux = cibleHistorique(pt.skillValue, 'intermediaire', -20);
    const monteur = rollStep({
      actor: h, test: { skill: { id: 'athletisme' } }, difficulty: 'intermediaire', valeur: pt.skillValue,
      surLaCible: meteo as ModLine[],
    });
    memeCible(vieux, monteur);
    expect([pt.target, pt.clamped]).toEqual([monteur.target, monteur.clamped]);
  });

  it('l’aperçu et le jet naturel partagent la cible soutenue sous les Précipitations et la graine', () => {
    const meneur = hero('meneur', { pos: { x: 0, y: 0 }, skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }] });
    const soutien = hero('soutien', { pos: { x: 0, y: 1 }, skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 1 }] });
    const noeud = {
      kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW,
    } as const;
    const scene = emptyScene('pont', 4, 4);
    scene.entities.push({
      id: 'pont', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Pont',
      usable: { actions: [{ id: 'avancer', label: 'Avancer', flow: noeud }] },
    } as never);
    const graine = Array.from({ length: 100 }, (_, i) => i + 1).find((g) => {
      const de = makeRNG(g).int(1, 100);
      return de > 35 && de <= 55;
    })!;
    const jouer = (avecApercu: boolean) => {
      const partie = creerPartie({
        ...etatInitialDuJeu(), screen: 'campaign', party: [meneur, soutien], scene, travelPlan: seaPlan('abondantes'),
      }, { graine, catalogue: composerLeJeu({ regles: {} }), cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} });
      try {
        const etat = partie.etat();
        const apercu = avecApercu ? previsualiserLeTest(etat, meneur.id, noeud) : undefined;
        if (avecApercu) {
          const seul = previsualiserLeTest({ ...etat, party: [etat.party[0]] }, meneur.id, noeud);
          expect(seul).toMatchObject({ ligne: { target: 25 }, chances: 0.25 });
          expect(apercu).toMatchObject({ ligne: { base: 45, target: 35, difficulty: 'intermediaire' }, chances: 0.35 });
        }
        partie.envoyer({ type: 'jouerAction', args: ['pont', 'avancer'] });
        const pending = partie.etat().pendingTest!;
        if (apercu) expect(apercu.ligne).toEqual({ base: pending.base, target: pending.target, mods: pending.mods, clamped: pending.clamped, difficulty: pending.difficulty });
        const lance = partie.envoyer({ type: 'jetLancer', args: ['test'] });
        const valide = partie.envoyer({ type: 'jetValider', args: ['test'] });
        return [...lance.evenements, ...valide.evenements].flatMap((e) => e.type === 'emis' && e.evt === EVT.TEST_JETE ? [e.payload] : []);
      } finally {
        partie.fermer();
      }
    };
    const avec = jouer(true);
    expect(avec).toMatchObject([{ porteur: meneur.id, issue: { roll: makeRNG(graine).int(1, 100), cible: 35, reussi: false } }]);
    expect(avec).toEqual(jouer(false));
  });

  it('(e) ÉCRÊTAGE : la cible franchit le plafond — le `clamped` voyage à l’identique', () => {
    const h = hero('h1', {
      characteristics: { ...CHARS, agilite: 80 },
      skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 15 }],
    } as unknown as Partial<Combatant>);
    banc.setState({ party: [h] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'tresFacile', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    const vieux = cibleHistorique(pt.skillValue, 'tresFacile');
    expect(vieux.clamped).toBeLessThan(0); // le fixture DÉPASSE bien le plafond
    const monteur = rollStep({ actor: h, test: { skill: { id: 'athletisme' } }, difficulty: 'tresFacile', valeur: pt.skillValue });
    memeCible(vieux, monteur);
    expect([pt.target, pt.clamped]).toEqual([monteur.target, monteur.clamped]);
  });

  it('la garde d’exactitude du monteur est ACTIVE ici : une part annoncée mais NON fondue est refusée', () => {
    const h = hero('h1', { skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }] } as Partial<Combatant>);
    // Sans ce cas, les parités ci-dessus prouveraient la cible mais pas la RECONSTRUCTION : un `exact`
    // faux passerait inaperçu si la garde ne mordait pas dans cet environnement.
    expect(() => rollStep({
      actor: h, test: { skill: { id: 'athletisme' } }, difficulty: 'intermediaire', valeur: 45,
      dansLaValeur: [{ label: 'jamais fondu', value: -20, famille: 'jet' }] as ModLine[],
    })).toThrow(/ne se reconstruit pas/);
  });
});

/**
 * TRANSPORT de la ligne montée : ce que le monteur a ÉMIS (base nue, lignes nommées avec leur famille
 * et leur fiche) arrive TEL QUEL sur le pending, pour tous les candidats — c'est la seule façon que
 * l'écran ait la MÊME ligne que la cible. Sans ces cas, l'éclatement par source resterait invisible.
 */
describe('la LIGNE MONTÉE voyage jusqu’au pending (#1153 L2’ R4)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingTest: null, pendingCascade: null, travelPlan: null, scene: null, flags: {} });
  });

  const noble = (id: string, over: Partial<Combatant> = {}): Combatant => hero(id, {
    characteristics: { ...CHARS, sociabilite: 45 },
    skills: [{ id: 'charme', characteristic: 'sociabilite', advances: 5 }],
    career: 'noble', careerLevel: 1,
    ...over,
  } as unknown as Partial<Combatant>);

  it('mod de STATUT : la ligne émise porte SA fiche, et base + Σ mods + Difficulté === cible', () => {
    const h = noble('h1');
    banc.setState({ party: [h] });
    runFlow(banc.getState, banc.setState, testFlow(
      { skill: { id: 'charme' }, difficulty: 'intermediaire', vsStatus: { tier: 'bronze', standing: 1 }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW,
    ));
    const pt = banc.getState().pendingTest!;
    const statut = ligneDe(pt.mods, RULE_REF.statut)!;
    expect(statut.value).toBe(10);
    expect(pt.psychMod).toBeUndefined();
    expect(pt.base! + pt.mods!.reduce((s, m) => s + m.value, 0) + modificateurDeDifficulte(pt.difficulty, '4e')).toBe(pt.target);
  });

  it('sous l’option « Réaction au Statut », la ligne DIT l’inversion (label et valeur de la même source)', () => {
    banc.recomposer(catalogueDeTest(livreDe(catalogueDuBanc({ 'social-reaction-au-statut': true }))));
    const h = noble('h1');
    banc.setState({ party: [h] });
    seedBattleRng(1);
    const int = vi.spyOn(battleRng(), 'int').mockReturnValue(9);
    try {
      runFlow(banc.getState, banc.setState, testFlow(
        { skill: { id: 'charme' }, difficulty: 'intermediaire', vsStatus: { tier: 'bronze', standing: 1 }, requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW,
      ));
      const pt = banc.getState().pendingTest!;
      expect(int.mock.calls).toEqual([[1, 10]]);
      expect(ligneDe(pt.mods, RULE_REF.statut)).toMatchObject({ label: 'Statut (Or>Bronze) −10', value: -10 });
      expect(pt).toMatchObject({ base: 50, target: 40 });
      expect(pt.psychMod).toBeUndefined();
    } finally {
      int.mockRestore();
    }
  });

  it('la Détermination garde le Statut et l’immunité suit le testeur', () => {
    const h = noble('h1', {
      psychTraits: [{ type: 'prejuge', cible: ciblePsy.groupe('elfe') }],
      resolve: 2,
    });
    const autre = noble('h2', { characteristics: { ...CHARS, sociabilite: 30 } });
    banc.setState({ party: [h, autre] });
    runFlow(banc.getState, banc.setState, testFlow({
      skill: { id: 'charme' },
      difficulty: 'intermediaire',
      vsStatus: { tier: 'bronze', standing: 1 },
      vsGroups: ['elfe'],
      noSupport: true,
    }, EMPTY_FLOW, EMPTY_FLOW));
    const avant = banc.getState().pendingTest!;
    expect(avant).toMatchObject({ base: 50, skillValue: 50, target: 50, psychMod: -10 });
    expect(ligneDe(avant.mods, RULE_REF.statut)?.value).toBe(10);
    expect(avant.mods?.filter((mod) => mod.ref?.category === 'psychologies')).toHaveLength(1);

    banc.getState().depenserLaDetermination(h.id, 'immuniserALaPsychologie');
    const apres = banc.getState().pendingTest!;
    expect(apres).toMatchObject({ base: 50, skillValue: 60, target: 60, psychMod: 0 });
    expect(apres.mods).toEqual([ligneDe(avant.mods, RULE_REF.statut)]);

    banc.getState().jetRegler('test', 'testeur', autre.id);
    expect(banc.getState().pendingTest).toMatchObject({ actorId: autre.id, target: 45 });
    banc.getState().jetRegler('test', 'testeur', h.id);
    expect(banc.getState().pendingTest).toMatchObject({
      actorId: h.id, skillValue: 60, target: 60, psychMod: 0, mods: apres.mods,
    });
  });

  it('MULTI-candidats : chaque candidat porte SA ligne, et réglage `test.testeur` la fait suivre', () => {
    const h1 = hero('h1', {
      characteristics: { ...CHARS, agilite: 55 },
      skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }],
      conditions: [{ id: 'extenue', value: 1 }],
    } as unknown as Partial<Combatant>);
    const h2 = hero('h2', {
      characteristics: { ...CHARS, agilite: 40 },
      skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 2 }],
    } as unknown as Partial<Combatant>);
    banc.setState({ party: [h1, h2] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'athletisme' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    const candidats = candidatsDuTest(banc.getState());
    expect(candidats).toHaveLength(2);
    const c1 = candidats.find((c) => c.id === 'h1')!;
    const c2 = candidats.find((c) => c.id === 'h2')!;
    expect(c1.base).toBe(60); // Ag 55 + 5 avances, NU (l'État est une ligne)
    expect(c1.mods!.map((m) => [m.ref, m.value])).toEqual([[RULE_REF.soutien, 10], [{ category: 'etats', id: 'extenue' }, -10]]);
    expect(c2.mods, 'h1, plus fort, ne soutient pas h2 (LDB 12 l.189)').toBeUndefined();
    expect(pt.actorId).toBe('h1');
    expect(pt.mods).toEqual(c1.mods);
    banc.getState().jetRegler('test', 'testeur', 'h2');
    const apres = banc.getState().pendingTest!;
    expect([apres.base, apres.mods]).toEqual([c2.base, c2.mods]);
  });
});
