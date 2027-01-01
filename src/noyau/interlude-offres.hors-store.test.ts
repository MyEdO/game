/**
 * L'ENTRÉE D'OFFRE du catalogue d'interlude, jouée sans store (#5477 E2) : elle se prend par le cœur de l'offre
 * (`conclureLaPrise`), portée par le héros qui la pratique ; il jette lui-même le Test de son Flow, même quand un autre
 * membre du groupe le réussirait mieux, sa Difficulté se décide sur lui seul, l'issue tombe sur lui, l'Activité est
 * dépensée sur son budget. Un héros qui ne peut pas tenter la Compétence du Test est refusé, sans Activité dépensée.
 * `docs/plans/2026-12-01-lieu-unique.md` § 7.4-7.5 ; LDB 09 l.30 ; LDB 23 l.5, l.195 ; CRB 048 l.180-194, l.208-212
 */
import { relanceGratuite } from '../engine/activeFlags';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero, skillCharacteristicById } from '../engine/character';
import { drDesEffets } from '../engine/porteeDUnTest';
import { cibleDuTest, jeterLeTest } from '../engine/tests';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { battleRng } from './battleRng';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSansEffet, poseSurDeNonTombe } from './cascade.testkit';
import { confirmerLeTestDuFlow, faireConnaitreUnLieu, pratiquer, expertDeTest, chercherUnExpert } from './interlude.testkit';
import { avecLaPosition } from './compagnies';
import { runFlow } from './effets/effets';
import { activityById } from '../engine/activities';
import { walkFlow } from '../engine/flowCore';
import { testOuvert } from './testDeScene.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };

/** Un héros 5e de `careerId`, nommé `label` ; `recherche` : il a appris la Compétence avancée Recherche. */
function heros(label: string, seed: number, careerId = 'soldat-5e', recherche = false): Combatant {
  const h: Combatant = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed }), id: `h-${label}`, progression: '5e' };
  if (recherche) h.skills = [...h.skills, { id: 'recherche', characteristic: skillCharacteristicById('recherche'), advances: 5 } as Combatant['skills'][number]];
  return h;
}

/** Un héros 4e de `careerId`, nommé `label` ; `arc` : il a appris Projectiles (Arc). */
function heros4e(label: string, seed: number, careerId: string, arc = false): Combatant {
  const h: Combatant = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed }), id: `h-${label}` };
  if (arc) h.skills = [...h.skills, { id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 5 } as Combatant['skills'][number]];
  return h;
}

/** Un banc à Altdorf sur `party`, l'intermède de trois semaines ouvert et son tirage dénoué. */
function intermede(party: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party, scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }), bank: [] } });
  banc.actions.ouvrirLInterlude(3);
  draineEtapes(banc.getState, 40, poseSansEffet);
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  return banc;
}

const restantes = (banc: Banc, id: string) => banc.getState().interlude!.perHero[id].left;
/** Les textes du journal après sa ligne `n`, sans le nom de qui a pratiqué l'Activité. */
const journalDepuis = (banc: Banc, n: number) => banc.getState().journal.slice(n).map((e) => texteRedige(e.sorte === 'narration' ? { ...e, acteur: undefined } : e));
/** Le texte de la note de l'entrée `id` : le verbatim que porte la feuille `journal` de la `branche` de son premier Test, sinon de son Flow. */
const noteDe = (id: string, branche: 'reussite' | 'echec'): string => {
  const flow = activityById(id)!.flow!;
  const feuille = (f: Flow): string => (f.kind === 'effet' && f.effet.type === 'journal' ? f.effet.desc! : f.kind === 'si' ? feuille(f.alors)
    : f.kind === 'sequence' ? f.etapes.map(feuille).find(Boolean) ?? '' : '');
  let test: Extract<Flow, { kind: 'test' }> | undefined;
  walkFlow(flow, (n) => { if (n.kind === 'test') { test = n; return 'stop'; } return undefined; });
  return feuille(test?.[branche] ?? flow);
};

describe('Entrée d’offre — le héros qui la pratique la porte et jette son Test (LDB 23 l.195)', () => {
  it('Observer une cible : le Test de Perception est jeté par le héros qui la pratique, l’Avantage tombe sur lui, son Activité est dépensée (CRB 048 l.208-212)', () => {
    const [a, b] = [heros('A', 11), heros('B', 12)];
    const banc = intermede([a, b]);
    const [avantA, avantB] = [restantes(banc, a.id), restantes(banc, b.id)];
    pratiquer(banc.getState, b.id, 'observer-une-cible-5e', { cible: faireConnaitreUnLieu(banc) });
    expect(testOuvert(banc.getState())?.actorId, 'B teste, pas le meilleur du groupe').toBe(b.id);
    expect(testOuvert(banc.getState())?.sujet).toEqual({ skill: { id: 'perception' } });
    expect([restantes(banc, a.id), restantes(banc, b.id)]).toEqual([avantA, avantB - 1]);
    confirmerLeTestDuFlow(banc, true, 1);
    const jetons = (id: string) => (banc.getState().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.reverseToken);
    expect(jetons(b.id).map((e) => e.reverseToken)).toEqual([{ cible: { designee: { lieu: { id: 'altdorf' } }, nom: 'Altdorf' } }]);
    expect(jetons(a.id)).toEqual([]);
  });

  it('Observer une cible ratée : rien ne tombe, l’Activité reste dépensée', () => {
    const a = heros('A', 11);
    const banc = intermede([a]);
    const avant = restantes(banc, a.id);
    pratiquer(banc.getState, a.id, 'observer-une-cible-5e', { cible: faireConnaitreUnLieu(banc) });
    confirmerLeTestDuFlow(banc, false, -1);
    expect((banc.getState().party[0].activeEffects ?? []).filter((e) => e.reverseToken)).toEqual([]);
    expect(restantes(banc, a.id)).toBe(avant - 1);
  });

  it.each([
    ['réussite : la rumeur', true, 2, [noteDe('dernieres-nouvelles-5e', 'reussite')]],
    ['Échec Impressionnant : la nouvelle fausse', false, -4, [noteDe('dernieres-nouvelles-5e', 'echec')]],
    ['échec ordinaire : rien', false, -2, []],
  ] as const)('Dernières nouvelles, Test de Ragot du héros — %s (CRB 048 l.180-182)', (_cas, success, sl, notes) => {
    const a = heros('A', 11);
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'dernieres-nouvelles-5e');
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.sujet, testOuvert(banc.getState())?.difficulty])
      .toEqual([a.id, { skill: { id: 'ragot' } }, 'intermediaire']);
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, success, sl);
    const dit = journalDepuis(banc, n);
    expect(notes.every((x) => dit.includes(x)), `${dit.join(' / ')}`).toBe(true);
    expect(dit.filter((x) => [noteDe('dernieres-nouvelles-5e', 'reussite'), noteDe('dernieres-nouvelles-5e', 'echec')].includes(x))).toHaveLength(notes.length);
  });
});

describe('Recherche de savoir — la Compétence avancée du preneur (LDB 09 l.30 ; CRB 048 l.190-194)', () => {
  it('sans Recherche : refusée et dite, aucune Activité dépensée, aucun Test ouvert', () => {
    const a = heros('A', 11);
    const banc = intermede([a]);
    const avant = restantes(banc, a.id);
    const n = banc.getState().journal.length;
    pratiquer(banc.getState, a.id, 'recherche-de-savoir-5e');
    expect([journalDepuis(banc, n), banc.getState().refus?.raison]).toEqual([[], { motif: 'nonTentable', qui: 'A', quoi: { skill: { id: 'recherche' } } }]);
    expect([testOuvert(banc.getState()), restantes(banc, a.id)]).toEqual([null, avant]);
  });

  it('un autre membre a Recherche : le preneur qui ne l’a pas reste refusé', () => {
    const [a, b] = [heros('A', 11), heros('B', 12, 'soldat-5e', true)];
    const banc = intermede([a, b]);
    pratiquer(banc.getState, a.id, 'recherche-de-savoir-5e');
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('avec Recherche : Test Accessible du héros, une information sur réussite', () => {
    const a = heros('A', 11, 'soldat-5e', true);
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'recherche-de-savoir-5e');
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty]).toEqual([a.id, 'accessible']);
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, true, 1);
    expect(journalDepuis(banc, n)).toContain(noteDe('recherche-de-savoir-5e', 'reussite'));
  });
});

describe('Le nœud `test` sous un sujet imposé : la décision se juge sur le testeur seul (MDG 79 l.77 ; LDB 23 l.195)', () => {
  /** Ragot durci pour qui n'est pas Mendiant : décidé sur le groupe, le Mendiant B l'adoucirait pour A. */
  const DURCI: Flow = {
    kind: 'test',
    test: { skill: { id: 'ragot' }, difficulty: 'intermediaire', difficultyBy: [{ when: { kind: 'not', of: { kind: 'career', id: 'mendiant' } }, difficulty: 'difficile' }] },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'sequence', etapes: [] },
  };

  it('A (soldat) porte le Flow, B (mendiant) est au groupe : A jette le Test Difficile', () => {
    const [a, b] = [heros('A', 11, 'soldat'), heros('B', 12, 'mendiant')];
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [a, b], scene: SCENE, flags: {} } });
    runFlow(banc.getState, banc.setState, DURCI, 'Ragot', { heroId: a.id });
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty]).toEqual([a.id, 'difficile']);
  });

  it('B (mendiant) porte le Flow : il jette le Test Intermédiaire', () => {
    const [a, b] = [heros('A', 11, 'soldat'), heros('B', 12, 'mendiant')];
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [a, b], scene: SCENE, flags: {} } });
    runFlow(banc.getState, banc.setState, DURCI, 'Ragot', { heroId: b.id });
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty]).toEqual([b.id, 'intermediaire']);
  });
});

describe('Activités de Classe en offre : Test du preneur, plus dur d’un Niveau hors de sa Classe, issue sur lui (LDB 23 l.195-207 ; AA 85 l.5-141)', () => {
  it.each([
    ['Colporteur (Itinérants)', 'colporteur', 'intermediaire'],
    ['Charlatan (Roublards)', 'charlatan', 'complexe'],
  ] as const)('Dernières nouvelles, %s (carrière %s) : Test de Ragot du preneur', (_cas, carriere, difficulte) => {
    const a = heros4e('A', 11, carriere);
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'dernieres-nouvelles');
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.sujet, testOuvert(banc.getState())?.difficulty])
      .toEqual([a.id, { skill: { id: 'ragot' } }, difficulte]);
  });

  it.each([
    ['réussite : la rumeur', true, 2, [noteDe('dernieres-nouvelles', 'reussite')]],
    ['Échec Impressionnant : la nouvelle fausse', false, -4, [noteDe('dernieres-nouvelles', 'echec')]],
    ['échec ordinaire : rien', false, -3, []],
  ] as const)('Dernières nouvelles — %s (LDB 23 l.198-200)', (_cas, success, sl, notes) => {
    const a = heros4e('A', 11, 'colporteur');
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'dernieres-nouvelles');
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, success, sl);
    const dit = journalDepuis(banc, n);
    expect(dit.filter((x) => [noteDe('dernieres-nouvelles', 'reussite'), noteDe('dernieres-nouvelles', 'echec')].includes(x))).toEqual(notes);
  });

  it('Observer une cible réussie par B : le jeton d’inversion tombe sur B, pas sur A, et la note se dit', () => {
    const [a, b] = [heros4e('A', 11, 'charlatan'), heros4e('B', 12, 'charlatan')];
    const banc = intermede([a, b]);
    pratiquer(banc.getState, b.id, 'observer-une-cible', { cible: faireConnaitreUnLieu(banc) });
    expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty]).toEqual([b.id, 'intermediaire']);
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, true, 1);
    const jetons = (id: string) => (banc.getState().party.find((h) => h.id === id)!.activeEffects ?? []).filter((e) => e.reverseToken).length;
    expect([jetons(b.id), jetons(a.id)]).toEqual([1, 0]);
    expect(journalDepuis(banc, n)).toContain(noteDe('observer-une-cible', 'reussite'));
  });

  it.each([
    ['leitdorf', false], ['alcatani', false], ['fanmaris', true],
  ] as const)('%s : un Guerrier garde la Difficulté Complexe ; la réussite dit son bénéfice, l’échec rien', (id, arc) => {
    for (const [success, sl, notes] of [[true, 1, [noteDe(id, 'reussite')]], [false, -1, []]] as const) {
      const a: Combatant = { ...heros4e('A', 11, 'soldat', arc), talents: [{ talentId: 'coude-a-coude', times: 2 }] };
      const banc = intermede([a]);
      const avant = banc.getState().interlude!.perHero[a.id].left;
      pratiquer(banc.getState, a.id, id);
      expect([testOuvert(banc.getState())?.actorId, testOuvert(banc.getState())?.difficulty, banc.getState().interlude!.perHero[a.id].left]).toEqual([a.id, 'complexe', avant - 1]);
      const n = banc.getState().journal.length;
      confirmerLeTestDuFlow(banc, success, sl);
      expect(journalDepuis(banc, n).filter((x) => x === noteDe(id, 'reussite')), String(success)).toEqual(notes);
    }
  });
});

describe('Consulter un expert (LDB 23 l.108-124) : l’expert trouvé par le preneur, consulté librement ensuite', () => {
  const consulter = 'consulter-un-expert';
  const lui = (banc: Banc, id: string) => banc.getState().party.find((h) => h.id === id)!;

  it.each([true, false])('Test secret réussi (%s) ou non : B connaît l’expert tiré et a la Relance experte de Savoir, sans fenêtre de Test ; A rien', (reussi) => {
    const [a, b] = [heros4e('A', 11, 'soldat'), heros4e('B', 12, 'soldat')];
    const banc = intermede([a, b]);
    const avant = restantes(banc, b.id);
    expect(chercherUnExpert(banc, b.id, consulter, reussi)).not.toContain('test');
    expect([lui(banc, b.id).expertConnu?.carriere.id, (relanceGratuite(lui(banc, b.id), 'savoir', true, undefined) !== undefined), restantes(banc, b.id)]).toEqual(['herboriste', true, avant - 1]);
    expect([lui(banc, a.id).expertConnu, (relanceGratuite(lui(banc, a.id), 'savoir', true, undefined) !== undefined)]).toEqual([undefined, false]);
  });

  it('expert déjà connu : sans Test ni Activité, la relance (LDB 23 l.124)', () => {
    const a: Combatant = { ...heros4e('A', 11, 'soldat'), expertConnu: expertDeTest() };
    const banc = intermede([a]);
    const avant = restantes(banc, a.id);
    pratiquer(banc.getState, a.id, consulter);
    expect([testOuvert(banc.getState()), restantes(banc, a.id), (relanceGratuite(lui(banc, a.id), 'savoir', true, undefined) !== undefined)]).toEqual([null, avant, true]);
  });
});

describe('Maladresse : la branche d’échec d’un Test la lit comme son DR (LDB 12 l.127 ; VDM 75 l.280)', () => {
  /** Un Test d'Athlétisme dont l'échec tire le Tableau des Catastrophes de brassage sur Maladresse, aggravé des DR négatifs. */
  const BRASSAGE: Flow = {
    kind: 'test',
    test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: {
      kind: 'si', condition: { kind: 'maladresse' },
      alors: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'tirageCommun', table: { id: 'vdm-catastrophes-de-brassage' }, target: 'heros', drAjoute: 'negatif' }] } },
      sinon: { kind: 'effet', effet: { type: 'journal', desc: 'Le procédé n’a pas fonctionné.' } },
    },
  };

  /** Joue `BRASSAGE` porté par A, échoué à −3 DR sur le d100 `roll` ; rend les tables tirées (id, modificateur) et le journal. */
  function echoue(roll: number) {
    const a = heros('A', 11);
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [a], scene: SCENE, flags: {} } });
    runFlow(banc.getState, banc.setState, BRASSAGE, 'Brassage', { heroId: a.id });
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, false, -3, roll);
    const etapes = draineEtapes(banc.getState, 40);
    return { tables: etapes.flatMap((e) => (e.table ? [[e.table.tableId, e.table.mod]] : [])), dit: journalDepuis(banc, n) };
  }

  /** MUTATION : ne plus passer `isFumble(lance, pt.success)` à la branche (`testsDeScene.ts`) — le double raté prend
   *  la branche d'échec simple et la table n'est plus tirée. */
  it('double raté (88) : Maladresse, la table tombe à la porte, aggravée des 3 degrés d’échec', () => {
    const { tables, dit } = echoue(88);
    expect(tables).toEqual([['vdm-catastrophes-de-brassage', 3]]);
    expect(dit).not.toContain('Le procédé n’a pas fonctionné.');
  });

  it('échec simple (87) : la branche « sinon », aucune table', () => {
    const { tables, dit } = echoue(87);
    expect(tables).toEqual([]);
    expect(dit).toContain('Le procédé n’a pas fonctionné.');
  });

  it('l’Effet `journal` dit sa prose par une entrée `narration`, telle quelle (#4574)', () => {
    const a = heros('A', 11);
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [a], scene: SCENE, flags: {} } });
    const n = banc.getState().journal.length;
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'journal', desc: 'Le procédé n’a pas fonctionné.' } }, 'Brassage', { heroId: a.id });
    expect(banc.getState().journal.slice(n)).toEqual([{ sorte: 'narration', texte: 'Le procédé n’a pas fonctionné.' }]);
  });
});

describe('Augure : le Tableau d’Augure par le DR du Test du preneur, les symboles tirés à la porte (VDM 19 l.17-34)', () => {
  /** Toutes les lignes de journal que le Flow d'Augure peut écrire. */
  const lignesDAugure = (() => {
    const out: string[] = [];
    walkFlow(activityById('augure')!.flow!, (n) => { if (n.kind === 'effet' && n.effet.type === 'journal') out.push(n.effet.desc!); return undefined; });
    return out;
  })();

  /** MUTATION : inverser l'opérateur `>=` de la première bande de réussite en `<=` (`activities.json › augure`) —
   *  les réussites à +6 et +4 ne tirent plus deux symboles. */
  it.each([
    [true, 6, 0, 2], [true, 4, 2, 0], [true, 2, 0, 1], [true, 0, 1, 0],
    [false, -1, 0, 0], [false, -2, 1, 0], [false, -4, 2, 0], [false, -6, 3, 0],
  ] as const)('réussite %s à %s DR : %s symbole(s) tiré(s), %s choisi(s), et une seule ligne du Tableau', (success, sl, n, choisis) => {
    const a = heros4e('A', 11, 'soldat');
    a.skills = [...a.skills, { id: 'augure', characteristic: 'intelligence', advances: 5 } as Combatant['skills'][number]];
    const banc = intermede([a]);
    const avant = restantes(banc, a.id);
    pratiquer(banc.getState, a.id, 'augure');
    expect(testOuvert(banc.getState())?.actorId).toBe(a.id);
    const j = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, success, sl);
    const etapes = draineEtapes(banc.getState, 40);
    expect(etapes.flatMap((e) => (e.table ? [e.table.tableId] : []))).toEqual(Array(n).fill(success ? 'vdm-symboles-augure' : 'vdm-symboles-augure-inverses'));
    expect(etapes.filter((e) => e.options?.some((o) => o.key.startsWith('symbole/')))).toHaveLength(choisis);
    expect(journalDepuis(banc, j).filter((l) => lignesDAugure.includes(l))).toHaveLength(1);
    expect(restantes(banc, a.id)).toBe(avant - 1);
  });

  it.each([[true, 'augure-la-tour', ['subornation', 'discretion'], 1], [false, 'augure-la-tour-inverse', ['perception'], -1]] as const)('le symbole tiré deux fois (réussite : %s) ne tient qu’une fois, « %s », et vaut une fois par Compétence %j, à %i DR ; Destin éclairci le lit (VDM 19 l.17-24 ; VDM 45 l.64)', (success, effet, competences, dr) => {
    const a = heros4e('A', 11, 'soldat');
    a.skills = [...a.skills, { id: 'augure', characteristic: 'intelligence', advances: 5 } as Combatant['skills'][number]];
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'augure');
    confirmerLeTestDuFlow(banc, success, success ? 4 : -4);
    draineEtapes(banc.getState, 40, poseSurDeNonTombe(4));
    const sien = () => banc.getState().party.find((c) => c.id === a.id)!;
    const symboles = () => (sien().activeEffects ?? []).flatMap((e) => (e.effectId?.startsWith('augure-') ? [e.effectId] : []));
    const lus = () => {
      const n = banc.getState().journal.length;
      runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: a.id, ops: [{ op: 'reveler', quoi: 'personne', champs: ['presages'] }] } }, 'Destin éclairci', { heroId: a.id });
      return banc.getState().journal.slice(n).flatMap((e) => ('revele' in e && (e.revele as { quoi: string }).quoi === 'presages' ? [(e.revele as unknown as { effets: string[] }).effets] : []));
    };
    const jeter = (id: string) => jeterLeTest({ porteur: a.id, teste: { skill: { id } } }, cibleDuTest(50 as never, 'intermediaire'), battleRng()).sl;
    const portes = (id: string) => sommeDesModificateursDR(drDesEffets(sien(), { skill: { id } }, banc.getState().catalogue));
    expect([symboles(), lus()]).toEqual([[effet], [[effet]]]);
    for (const [i, id] of competences.entries()) {
      expect(portes(id)).toBe(dr);
      jeter('athletisme');
      jeter(id);
      expect([portes(id), symboles()]).toEqual([0, i === competences.length - 1 ? [] : [effet]]);
    }
    expect(lus()).toEqual([[]]);
  });

  it('à +6, deux symboles se choisissent, jamais deux fois le même, celui qui sert le plus d’abord ; chacun vaut +1 DR, ou −1 au choix (VDM 19 l.17-28)', () => {
    const a = heros4e('A', 11, 'soldat');
    a.skills = [...a.skills, { id: 'augure', characteristic: 'intelligence', advances: 5 } as Combatant['skills'][number]];
    const banc = intermede([a]);
    const sien = () => banc.getState().party.find((c) => c.id === a.id)!;
    const portes = (id: string) => sommeDesModificateursDR(drDesEffets(sien(), { skill: { id } }, banc.getState().catalogue));
    pratiquer(banc.getState, a.id, 'augure');
    confirmerLeTestDuFlow(banc, true, 6);
    const offres: { cles: string[]; defaut?: string }[] = [];
    const veut = ['symbole/la-tour', 'symbole/verena', 'contraire/la-tour', 'garder'];
    draineEtapes(banc.getState, 40, undefined, (e) => {
      if (!e.options?.length) return undefined;
      offres.push({ cles: e.options.map((o) => o.key), defaut: e.defaultChoice });
      return veut[offres.length - 1];
    });
    expect(offres.map((o) => o.cles.length)).toEqual([10, 9, 3, 2]);
    expect(offres[1].cles).not.toContain('symbole/la-tour');
    expect(offres.map((o) => o.defaut)).toEqual([offres[0].cles[0], offres[1].cles[0], 'garder', 'garder']);
    expect([portes('subornation'), portes('discretion')]).toEqual([-1, -1]);
    expect((sien().activeEffects ?? []).flatMap((e) => (e.effectId?.startsWith('augure-') ? [e.effectId] : [])).sort()).toEqual(['augure-la-tour', 'augure-verena']);
  });

  it('Blitzbeil ne porte que la Spécialisation qu’il nomme : l’Escrime ne lui prend rien, le Corps à corps (Base) l’éteint (VDM 19 l.22, l.34)', () => {
    const a = heros4e('A', 11, 'soldat');
    a.skills = [...a.skills, { id: 'augure', characteristic: 'intelligence', advances: 5 } as Combatant['skills'][number]];
    const banc = intermede([a]);
    pratiquer(banc.getState, a.id, 'augure');
    confirmerLeTestDuFlow(banc, true, 4);
    draineEtapes(banc.getState, 40, poseSurDeNonTombe(8));
    const porte = (spec: string) => sommeDesModificateursDR(drDesEffets(banc.getState().party.find((c) => c.id === a.id)!, { skill: { id: 'corps-a-corps', spec } }, banc.getState().catalogue));
    const jeter = (spec: string) => jeterLeTest({ porteur: a.id, teste: { skill: { id: 'corps-a-corps', spec } } }, cibleDuTest(50 as never, 'intermediaire'), battleRng());
    expect([porte('escrime'), porte('base')]).toEqual([0, 1]);
    jeter('escrime');
    expect(porte('base')).toBe(1);
    jeter('base');
    expect(porte('base')).toBe(0);
  });
});
