/**
 * Les objets en usage, joués par le noyau : la sentinelle qui déjoue l'embuscade, le milieu qui gêne le guetteur et le
 * tireur, la première Blessure critique écartée, et la coupe où se boit le sang frais. ADE II 21 l.498-502
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EnvironnementDeScene } from '../data/schemas/grammaire/valeurs/enums';
import { setCadence } from '../engine/cadence';
import { applyCriticalToTarget } from './combat/critique';
import { applySurprise } from './combat/protection';
import { attackEnv } from './combat/environnement';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { EntreeDuJournal } from '../engine/journal';
import { CHAR_KEYS, montantDe, type Combatant, type Weapon } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { scenario as magieDesObjets } from '../scenes/test-scenarios/magie-des-objets';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lancerLeScenario } from './lancementDeScenario';
import { draineCascade } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { critiqueAuDe } from '../engine/critical.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const objet = (id: string, champs: Pick<Objet, 'passive' | 'effects' | 'consumable' | 'dose' | 'reutilisable'>): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...champs,
});
const eau: Objet['consumable'] = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'premierEvite', quoi: 'etat', etat: { id: 'hemorragique' }, periode: 'jour' }] } };
const catalogue = catalogueAvec({
  'trappings.json': [
    objet('crane', { passive: [{ op: 'sentinelle', skill: { id: 'perception' }, value: 300, tailleMin: 'petite' }] }),
    objet('manteau', { passive: [
      { op: 'incomingAttackMod', mode: 'distance', amount: -20, environments: ['rural'] },
      { op: 'incomingTestMod', skills: [{ id: 'perception' }], amount: -20, environments: ['rural'] },
    ] }),
    objet('faux', { passive: [{ op: 'incomingTestMod', skills: [{ id: 'perception' }], amount: -30, contexte: 'document' }] }),
    objet('charme', { passive: [{ op: 'premierEvite', quoi: 'blessureCritique', periode: 'jour' }] }),
    objet('coupe', {
      effects: [{ trigger: 'onKill', on: 'victime', flow: {
        kind: 'si', condition: { kind: 'has', who: 'target', what: 'group', ref: { id: 'vivant' } },
        alors: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'effetDurable', effet: 'sang-frais', durationHours: 1 }] } },
      } }],
      consumable: { kind: 'si', condition: { kind: 'effetDurable', id: 'sang-frais' }, sinon: eau, alors: {
        kind: 'choix', invite: 'Boire le sang ?', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'sequence', etapes: [
          { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'px', amount: 100 }, { op: 'corruption', amount: 1 }] } },
          { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } },
        ] } }, { id: 'non', label: 'Non', flow: eau }],
      } },
      dose: 'jour', reutilisable: true,
    }),
  ],
});
const CARACTERISTIQUES = tableTotale(CHAR_KEYS, () => 40);
const equiper = (c: Combatant, ...ids: string[]): Combatant => {
  poserLInventaire(c, ids.map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!, uid: id, equipped: true })));
  recomputeLoadout(c, catalogue);
  return c;
};
const heros = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', fate: 0, pos: { x: 1, y: 0 }, characteristics: CARACTERISTIQUES, ...over });
const ennemi = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'e', label: 'Rôdeur', camp: 'ennemis', fate: 0, pos: { x: 6, y: 0 }, groups: ['humain'], characteristics: CARACTERISTIQUES, ...over });

function combat(h: Combatant, e: Combatant, environment?: EnvironnementDeScene, autres: Combatant[] = []): Banc {
  const order = ['h', 'e', ...autres.map((c) => c.id)];
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({
    mode: 'battle', party: [h], gameTime: 720, pendingLogQueue: [], pendingCascade: null, scene: { ...emptyScene('scene-test'), ...(environment ? { environment } : {}) },
    battle: {
      combatants: [h, e, ...autres], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState,
  });
  return banc;
}
const lu = (banc: Banc, id = 'h'): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;

describe('la sentinelle (ADE II 21 l.498)', () => {
  const embuscade = (...[objets, rodeur]: [string[], Partial<Combatant>?]) => {
    const banc = combat(equiper(heros({ characteristics: { ...CARACTERISTIQUES, initiative: 1 } }), ...objets), ennemi({ characteristics: { ...CARACTERISTIQUES, agilite: 90 }, ...rodeur }));
    setCadence('rapide');
    seedBattleRng(1);
    applySurprise(banc.getState, banc.setState, 'groupe');
    return hasCondition(lu(banc), 'surpris');
  };
  it.each([
    ['sans elle, le Groupe est surpris', [], {}, true],
    ['elle donne l’alerte', ['crane'], {}, false],
    ['une créature Minuscule passe', ['crane'], { size: 'minuscule' }, true],
    ['une créature sans vie passe', ['crane'], { groups: ['mort-vivant'] }, true],
  ] as const)('%s', (_, objets, rodeur, surpris) => {
    expect(embuscade([...objets], rodeur as Partial<Combatant>)).toBe(surpris);
  });
});

describe('le manteau, selon le milieu de la Scène (ADE II 21 l.502)', () => {
  it('le guetteur que le porteur embusque perd 20 à sa Perception en milieu rural seulement', () => {
    const cible = (milieu: EnvironnementDeScene) => {
      const banc = combat(heros(), equiper(ennemi(), 'manteau'), milieu);
      applySurprise(banc.getState, banc.setState, 'groupe');
      return banc.getState().pendingCascade!.participants[0].participants![0].target!;
    };
    expect(cible('rural') - cible('urbain')).toBe(-20);
  });
  it('le tireur perd 20 en milieu rural seulement', () => {
    const arc = { label: 'Arc', type: 'distance', range: 50, damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
    const total = (milieu: EnvironnementDeScene) => {
      const banc = combat(equiper(heros(), 'manteau'), ennemi(), milieu);
      return attackEnv(banc.getState, lu(banc, 'e'), lu(banc), arc).env.reduce((n, l) => n + montantDe(l), 0);
    };
    expect(total('rural') - total('urbain')).toBe(-20);
  });
});

it('la première Blessure critique du jour est écartée, la suivante subie (ADE II 21 l.501)', () => {
  const banc = combat(equiper(heros(), 'charme'), ennemi());
  const crit = critiqueAuDe(lu(banc), 'corps', 50, banc.getState().catalogue);
  const subir = () => {
    const journal: EntreeDuJournal[] = [];
    return { issue: applyCriticalToTarget(lu(banc), 'corps', 0, journal, banc.setState, { get: banc.getState, prerolled: crit, suppressReveal: true }), journal };
  };
  expect(subir()).toMatchObject({ issue: 'aucune', journal: [{ raison: { motif: 'critiqueEcartee', cause: 'premiereDuJour' } }] });
  expect(lu(banc).critEntriesSuffered ?? []).toHaveLength(0);
  expect(subir().issue).not.toBe('aucune');
  expect(lu(banc).critEntriesSuffered).toHaveLength(1);
});

describe('la coupe (ADE II 21 l.501)', () => {
  const monter = (enCombat: boolean, victime: Partial<Combatant> = {}): Banc => {
    const h = equiper(heros({ corruption: 0, xp: 0 }), 'coupe');
    if (!enCombat) return ouvrirLeBanc({ catalogue, etat: { party: [h], gameTime: 720 } });
    return combat(h, ennemi(victime), undefined, [ennemi({ id: 'e2', pos: { x: 9, y: 0 } })]);
  };
  const tuer = (banc: Banc) => {
    Object.assign(lu(banc, 'e'), { dead: true, misHorsDeCombatPar: 'h' });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
  };
  const boire = (banc: Banc) => ditParLeGeste(banc, () => banc.actions.utiliserLObjet('coupe')).refus;
  const etat = (banc: Banc) => { const c = lu(banc); return { xp: c.xp ?? 0, corruption: c.corruption ?? 0, aTerre: hasCondition(c, 'a-terre'), eau: !!c.activeEffects?.some((x) => x.passive?.some((o) => o.op === 'premierEvite')) }; };

  it('en combat, le sang frais d’un ennemi tué accorde ses PX et sa Corruption, et la suite se joue sur le buveur à jour', () => {
    const banc = monter(true);
    tuer(banc);
    expect(boire(banc)).toBeNull();
    draineCascade(banc.getState, 20, undefined, () => 'oui');
    expect(etat(banc)).toEqual({ xp: 100, corruption: 1, aTerre: true, eau: false });
    expect(banc.getState().party[0].xp).toBe(100);
    expect(boire(banc)).toMatchObject({ motif: 'doseDejaPrise' });
  });

  it('un ennemi sans vie n’a pas de sang frais', () => {
    const banc = monter(true, { groups: ['mort-vivant'] });
    tuer(banc);
    expect(boire(banc)).toBeNull();
    draineCascade(banc.getState, 20, undefined, () => 'oui');
    expect(etat(banc)).toEqual({ xp: 0, corruption: 0, aTerre: false, eau: true });
  });

  it('hors combat, sans sang frais, la coupe ne sert que l’eau, et reste à son porteur', () => {
    const banc = monter(false);
    expect(boire(banc)).toBeNull();
    expect(etat(banc)).toEqual({ xp: 0, corruption: 0, aTerre: false, eau: true });
    expect(lu(banc).items!.map((i) => i.uid)).toEqual(['coupe']);
  });
});

describe('le document présenté à l’interlocuteur, qui en fait le Test (ADE II 21 l.496)', () => {
  /** Présente un document au garde, le dé du garde à `de`, et rend le drapeau posé et la cible du jet. */
  const presenter = (objets: string[], de: number) => {
    const meneur = heros(), second = equiper(heros({ id: 'h2', label: 'Lise', pos: { x: 2, y: 0 } }), ...objets);
    const banc = ouvrirLeBanc({ catalogue, etat: { party: [meneur, second], gameTime: 720 } });
    const drapeau = (flag: string) => ({ kind: 'effet', effet: { type: 'setFlag', flag } }) as const;
    banc.setState({
      scene: { ...emptyScene('poste-de-garde'), entities: [{ id: 'garde', kind: 'personnage', creature: { id: 'humain' }, label: 'Garde', pos: { x: 3, y: 0 } }] },
      dialogue: { nodeId: 'n1', session: 1, speakerId: 'garde', dialogue: { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Vos papiers ?', choix: [{
        id: 'presenter', label: 'Présenter la licence',
        flow: { kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible', interlocuteur: true, contexte: 'document' }, reussite: drapeau('demasque'), echec: drapeau('passe') },
      }] }] } },
    });
    imposerLesD100(de);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'presenter');
    const { flags, journal } = banc.getState();
    return { drapeaux: Object.keys(flags), jets: journal.flatMap((entree) => (entree.sorte === 'jet' ? [[entree.camp.nom, entree.camp.cible]] : [])) };
  };
  const perception = 30;
  it.each([
    ['un document quelconque : le garde le perce à sa Perception', [], perception, 'demasque', 20],
    ['le faux, porté par le second du groupe : 30 de moins', ['faux'], perception, 'passe', -10],
  ])('%s, et son jet va au journal', (_, objets, de, drapeau, mod) => {
    expect(presenter(objets, de)).toEqual({ drapeaux: [drapeau], jets: [['Garde', perception + mod]] });
  });
});

it('au scénario de test, le décret du chasseur retire 30 au Test du péager, et rien une fois hors d’usage (ADE II 21 l.496)', () => {
  const cible = (enUsage: boolean): number => {
    setCadence('rapide');
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(magieDesObjets, idsDeTest, banc.getState().catalogue));
    draineCascade(banc.getState);
    const decret = banc.getState().party.flatMap((h) => h.items ?? []).find((i) => i.trappingId === 'decret-du-cinquieme-domaine')!;
    if (!enUsage) banc.actions.equiperLObjet(decret.uid, false);
    const { dialogues } = banc.getState().scene!;
    banc.setState({ dialogue: { nodeId: 'papiers', session: 1, speakerId: 'peager', dialogue: structuredClone(dialogues!.find((d) => d.id === 'dlg-peager')!) } });
    imposerLesD100(50);
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'presenter');
    return banc.getState().journal.flatMap((e) => (e.sorte === 'jet' ? [e.camp.cible!] : []))[0];
  };
  expect(cible(false) - cible(true)).toBe(30);
});

it('un objet à passif sans emplacement se met en usage et le quitte par le geste', () => {
  const h = equiper(heros(), 'crane');
  const banc = ouvrirLeBanc({ catalogue, etat: { party: [h], gameTime: 720 } });
  banc.actions.equiperLObjet('crane', false);
  expect(lu(banc).items![0].equipped).toBe(false);
  banc.actions.equiperLObjet('crane', true);
  expect(lu(banc).items![0].equipped).toBe(true);
});
