/**
 * LA VIE EN GEÔLE ET LES DÉLITS DU JOUEUR (MyEdO/game#7420) : un héros détenu garde son interlude, y prend les Activités
 * ouvertes en geôle et y subit ses Événements ; il s'évade seul ou avec ceux du groupe qui se tiennent là, paie son amende de
 * sa bourse puis de celles des siens ; un délit pris en Activité est un fait du tour ; le Guet arrête la compagnie du joueur
 * qu'il bat, et reconnaît ses hors-la-loi. DSLF 085 ; DSLF 090 ; DSLF 093 ; DSLF 094 ; DSLF 095 ; DSLF 097.
 *
 * Carte (`tourDeCampagne.testkit.ts`), sortes d'établissement, tables, factions et Activités DÉCLARÉES.
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, poseSurDeNonTombe } from './cascade.testkit';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { factionDeTest } from '../engine/factionsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { engage } from './creation/engagement.testkit';
import { applyEffects } from './effets/effets';
import { avecLaPosition, estDetention, placeDuHeros } from './compagnies';
import { refusDuChoix } from './choixDeFenetre';
import { jugerLeTour } from './justiceDuTour';
import { rangeeEnGeole } from './verdictsDInterlude/tirage';
import { premierTour } from './tourDeCampagne/reglage';
import { A, B, C, CONQUERANTS, REGLAGE, carte } from './tourDeCampagne.testkit';
import { DIFFICULTES, type Difficulty } from '../engine/types';
import type { GameOp } from '../engine/ops';
import type { WorldMap } from './worldMap';
import { testOuvert } from './testDeScene.testkit';

const [POSTE, PRISON] = ['guerite-de-fixture', 'bagne-de-fixture'];
const GARDE = factionDeTest('garde-de-fixture');
const [ISSUES, NOTOIRES, ARRESTATION, PRESENCE] = ['issues-de-fixture', 'issues-notoires-de-fixture', 'arrestation-de-fixture', 'presence-de-fixture'];
const [LIBRE, OUVERTE, EVASION, AMENDE, DELIT] = ['libre-de-fixture', 'ouverte-de-fixture', 'evasion-de-fixture', 'amende-de-fixture', 'delit-de-fixture'];
const SOURCE = { book: 'livre-de-base', page: 1 };
const REFUS = 'Aucun Guet de fixture.';
const activite = (id: string, reste: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source: SOURCE, ...reste });
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: liste } });
/** Les quatre rangées d'une table d'issues de l'évasion, marquées d'un Point de Péché par complice : `n` pour chaque valeur. */
const issues = (id: string, pris: number) => ({ id, type: 'tables', kind: 'parValeur', label: id, source: SOURCE, entries: [
  { id: `${id}-evade`, min: 1, max: 1, label: 'Évadé', ops: [{ op: 'horsLaLoi' }, { op: 'liberer' }] },
  { id: `${id}-reconnu`, min: 2, max: 2, label: 'Reconnu', ops: [{ op: 'horsLaLoi' }] },
  { id: `${id}-pris`, min: 3, max: 3, label: 'Pris', ops: [{ op: 'emprisonner', geole: 'poste', terme: { jours: pris, puis: [] } }] },
  { id: `${id}-ombre`, min: 4, max: 4, label: 'Ombre', ops: [] },
] });
const CATALOGUE = catalogueAvec({
  'lieux-services.json': [
    { id: POSTE, type: 'lieux-services', label: 'Guérite', geole: 'poste' },
    { id: PRISON, type: 'lieux-services', label: 'Bagne', geole: 'prison' },
  ],
  'tables.json': [
    issues(ISSUES, 3), issues(NOTOIRES, 9),
    { id: PRESENCE, type: 'tables', kind: 'tiree', label: 'Présence', source: SOURCE, die: { n: 1, sides: 10 }, modDuLieu: 'presenceDuGuet', entries: [
      { id: 'presence-loin', min: 1, max: 1, label: 'Loin', ops: [{ op: 'money', montant: { brass: 1 } }] },
      { id: 'presence-renforcee', min: 2, max: 10, label: 'Près', ops: [{ op: 'money', montant: { brass: 10 } }] },
    ] },
    { id: ARRESTATION, type: 'tables', kind: 'parValeur', label: 'Arrestation', source: SOURCE, entries: [
      { id: 'pris-de-fixture', min: 1, max: 2, label: 'Pris', ops: [{ op: 'delit', gravite: 'grave', flagrant: true }, { op: 'emprisonner', geole: 'prison', terme: { jours: 3, puis: [] } }] },
    ] },
  ],
  'factions.json': [{ type: 'factions', id: GARDE, label: 'La garde', source: SOURCE, justice: { id: ARRESTATION } }],
  'activities.json': [
    activite(LIBRE, { temps: { activites: 1 }, flow: ops({ op: 'delit', gravite: 'mineur' }) }),
    activite(OUVERTE, { temps: { activites: 1 }, flow: ops({ op: 'money', montant: { brass: 7 } }), enGeole: {} }),
    activite(EVASION, { stake: [{ genre: 'reussite', titre: 'Réussite', effet: 'Libre.' }], stakeForm: 'descripteur', tests: [{ skill: { id: 'discretion' }, difficulty: 'intermediaire' }], resolver: 'evasion', enGeole: { seulement: true }, evasion: { table: { id: ISSUES }, tentativesMax: 3, difficultes: { mineur: 'facile', modere: 'intermediaire', grave: 'complexe', odieux: 'difficile' }, cibles: { mineur: 2, modere: 3, grave: 4, odieux: 6 } } }),
    activite(AMENDE, { endeavours: 0, resolver: 'amende', enGeole: { seulement: true } }),
    activite(DELIT, { temps: { activites: 1 }, when: { kind: 'presenceDuGuet' }, refus: { texte: REFUS }, flow: { kind: 'test', test: { skill: { id: 'intimidation' }, difficulty: 'intermediaire' },
      reussite: ops({ op: 'delit', gravite: 'modere' }), echec: ops({ op: 'delit', gravite: 'modere', flagrant: true }) } }),
  ],
} as never, { coeur: '4e', regles: {} });
const sorte = (id: string) => ({ id: idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CATALOGUE) });
const [GUERITE, BAGNE] = ['guerite', 'bagne'].map(etablissementDeTest);

interface Montage { sansGuet?: boolean; notoire?: boolean; ici?: typeof A }
/** Une guérite en B, un bagne en C, dont la table des issues est celle d'une prison notoire sous `notoire` ; le Guet compté partout, sauf `sansGuet`. */
const carteAGeoles = ({ sansGuet, notoire }: Montage): WorldMap => {
  const c = carte();
  const services: Record<string, object[]> = {
    [B]: [{ id: GUERITE, kind: sorte(POSTE), label: 'Guérite' }], [C]: [{ id: BAGNE, kind: sorte(PRISON), label: 'Bagne', ...(notoire ? { evasion: { id: NOTOIRES } } : {}) }],
  };
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => ({ ...p, ...(sansGuet ? {} : { presenceDuGuet: 0 }), ...(services[p.id] ? { services: services[p.id] } : {}) })) } as never;
};

const heros = (id: string) => withBourseMoney(combattantDeTest({ id, label: id, kind: 'heros' }), fromBrass(100), idsDeTest);
/** Joue les ops `liste` sur le héros `heroId`, qui les porte. */
const jouer = (banc: Banc, heroId: string, ...liste: GameOp[]) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId, ops: liste }], undefined, undefined, { heroId });
const enPrison = (geole: 'poste' | 'prison' = 'prison'): GameOp => ({ op: 'emprisonner', geole, terme: { jours: 30, puis: [] } });

/** Le groupe g1, g2 et g3 au lieu `ici`, chacun à cent sous ; `avant` se joue, puis l'interlude s'ouvre, ses Événements tirés sans effet. */
function monter(m: Montage = {}, avant: (banc: Banc) => void = () => {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: ['g1', 'g2', 'g3'].map(heros), worldMap: carteAGeoles(m) } });
  banc.setState((s) => avecLaPosition(s, { lieu: m.ici ?? C }));
  avant(banc);
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
const refus = (banc: Banc, qui: string, id: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', id, qui);
const place = (banc: Banc, id: string) => placeDuHeros(banc.getState(), id)?.ou;
const herosDe = (banc: Banc, id: string) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;
const prises = (banc: Banc, id: string) => banc.getState().interlude?.perHero[id]?.activitesPrises ?? [];
const detenuG1 = (...avant: GameOp[]) => (banc: Banc) => void jouer(banc, 'g1', ...avant, enPrison());

/** Joue le Round courant du Test étendu par le héros `qui`, à `dr` DR. */
function round(banc: Banc, dr: number, qui?: string): void {
  if (qui) banc.setState((s) => ({ pendingExtendedTest: { ...s.pendingExtendedTest!, actorId: qui } }));
  const p = garanti(banc.getState().pendingExtendedTest, 'evasion', 'Test étendu ouvert');
  const courant = p.rounds[p.rounds.length - 1];
  banc.setState({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...courant, result: { target: 50, roll: dr < 0 ? 95 : 10, sl: drFixe(dr), success: verdictFixe(dr >= 0) } }] } });
  banc.actions.jetValider('testEtendu');
  if (!banc.getState().pendingExtendedTest) draineCascade(banc.getState);
}

describe('l’interlude d’un détenu', () => {
  it('il y prend part, borné aux Activités ouvertes en geôle ; le libre n’a pas celles des détenus', () => {
    const banc = monter({}, detenuG1());
    expect(Object.keys(banc.getState().interlude!.perHero).sort()).toEqual(['g1', 'g2', 'g3']);
    expect([refus(banc, 'g1', LIBRE), refus(banc, 'g1', OUVERTE), refus(banc, 'g2', LIBRE), refus(banc, 'g2', EVASION)])
      .toMatchObject([{ motif: 'choixFerme' }, null, null, { motif: 'choixFerme' }]);
    pratiquer(banc.getState, 'g1', OUVERTE);
    expect([toBrass(bourseOf(herosDe(banc, 'g1'))), prises(banc, 'g1')]).toEqual([107, [OUVERTE]]);
  });

  it('un Événement ne lui laisse que ses modificateurs d’Activité, ce que dit la geôle, ou tout quand il se joue comme dehors', () => {
    const modificateur = { op: 'modificateurDActivite', activites: [LIBRE], coutDActivite: { delta: 1 } };
    const sou = { op: 'money', montant: { brass: 1 } };
    const rangee = (enGeole?: object) => rangeeEnGeole({ id: 'r', label: 'R', ops: [modificateur, sou], consequence: ops(sou), ...(enGeole ? { enGeole } : {}) } as never);
    expect(rangee()).toEqual({ id: 'r', label: 'R', ops: [modificateur] });
    expect(rangee({ ops: [sou, sou] }).ops).toEqual([modificateur, sou, sou]);
    expect(rangee({ commeDehors: true })).toMatchObject({ ops: [modificateur, sou], consequence: ops(sou) });
  });
});

describe('l’évasion', () => {
  it('du bagne, à la Difficulté et au total de la gravité, en tant de Rounds ; au poste, un seul Test', () => {
    const cible = (d: Difficulty) => heros('g1').characteristics.agilite + DIFFICULTES[d].valeur;
    for (const [gravite, difficulty, drCible] of [['mineur', 'facile', 2], ['odieux', 'difficile', 6]] as const) {
      const banc = monter({}, detenuG1({ op: 'delit', gravite }));
      pratiquer(banc.getState, 'g1', EVASION);
      expect(banc.getState().pendingExtendedTest).toMatchObject({ actorId: 'g1', target: cible(difficulty), drCible, tentativesMax: 3 });
    }
    const auPoste = monter({}, (b) => void jouer(b, 'g1', { op: 'delit', gravite: 'odieux' }, enPrison('poste')));
    pratiquer(auPoste.getState, 'g1', EVASION);
    expect(auPoste.getState().pendingExtendedTest).toMatchObject({ target: cible('intermediaire'), drCible: 0, tentativesMax: 1 });
  });

  it('réussie, il retrouve le groupe, hors la loi au lieu du bagne ; ses compagnons n’y perdent rien', () => {
    const banc = monter({}, detenuG1());
    pratiquer(banc.getState, 'g1', EVASION);
    round(banc, 2);
    expect([place(banc, 'g1'), herosDe(banc, 'g1').casier?.horsLaLoi, prises(banc, 'g1')]).toEqual(['groupe', [C], [EVASION]]);
    expect(['g2', 'g3'].map((id) => [prises(banc, id), herosDe(banc, id).casier])).toEqual([[[], undefined], [[], undefined]]);
  });

  it('un complice y dépense son Activité ; un Round raté, il est reconnu, sinon il reste dans l’ombre', () => {
    for (const [rate, casier] of [[false, undefined], [true, [C]]] as const) {
      const banc = monter({}, detenuG1());
      pratiquer(banc.getState, 'g1', EVASION);
      if (rate) round(banc, -1, 'g2');
      round(banc, 3, 'g2');
      expect([place(banc, 'g1'), prises(banc, 'g2'), herosDe(banc, 'g2').casier?.horsLaLoi, prises(banc, 'g3')]).toEqual(['groupe', [EVASION], casier, []]);
    }
  });

  it('manquée, le détenu reste ; ses complices sont pris d’un Échec impressionnant, ou de tout échec dans une prison notoire', () => {
    const jours = (banc: Banc) => banc.getState().detenus.filter(estDetention).map((d) => [d.heros.id, d.geole]);
    const manquer = (m: Montage, pire: number) => {
      const banc = monter(m, detenuG1());
      pratiquer(banc.getState, 'g1', EVASION);
      for (const dr of [pire, -1, -1]) round(banc, dr, 'g2');
      return jours(banc);
    };
    expect(manquer({}, -1)).toEqual([['g1', 'prison']]);
    expect(manquer({}, -5)).toEqual([['g1', 'prison'], ['g2', 'poste']]);
    expect(manquer({ notoire: true }, -1)).toEqual([['g1', 'prison'], ['g2', 'poste']]);
  });

  it('au poste, la réussite du seul Test décide : raté, il reste en cellule ; réussi, même à +0 DR, il sort', () => {
    for (const [dr, ou] of [[-1, 'geole'], [0, 'groupe'], [2, 'groupe']] as const) {
      const banc = monter({ ici: B }, (b) => void jouer(b, 'g1', { op: 'delit', gravite: 'mineur' }, enPrison('poste')));
      pratiquer(banc.getState, 'g1', EVASION);
      round(banc, dr);
      expect([place(banc, 'g1'), banc.getState().pendingExtendedTest, prises(banc, 'g1')], String(dr)).toEqual([ou, null, [EVASION]]);
    }
  });

  it('un compagnon la mène quand le détenu n’a plus d’Activité, et la paie seul ; sans Activité à personne, elle se refuse', () => {
    const sansActivite = (banc: Banc, ...ids: string[]) => banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: Object.fromEntries(Object.entries(s.interlude!.perHero).map(([id, h]) => [id, ids.includes(id) ? { ...h, left: 0 } : h])) } }));
    const banc = monter({}, detenuG1());
    sansActivite(banc, 'g1', 'g3');
    pratiquer(banc.getState, 'g1', EVASION);
    expect(banc.getState().pendingExtendedTest?.actorId).toBe('g2');
    round(banc, 5);
    expect([place(banc, 'g1'), prises(banc, 'g1'), prises(banc, 'g2'), prises(banc, 'g3')]).toEqual(['groupe', [], [EVASION], []]);
    const seul = monter({}, detenuG1());
    sansActivite(seul, 'g1', 'g2', 'g3');
    expect(refus(seul, 'g1', EVASION)).not.toBeNull();
  });

  it('changer d’équipe garde les Rounds joués et leur compte', () => {
    const banc = monter({}, detenuG1());
    pratiquer(banc.getState, 'g1', EVASION);
    round(banc, -5);
    banc.getState().jetRegler('testEtendu', 'participants', ['g2']);
    const { rounds, actorId } = banc.getState().pendingExtendedTest!;
    expect([actorId, rounds.map((r) => r.result?.sl ?? null)]).toEqual(['g2', [-5, null]]);
  });

  it('ailleurs que le groupe, nul ne l’aide', () => {
    const candidats = (ici: typeof A) => {
      const banc = monter({ ici }, detenuG1());
      pratiquer(banc.getState, 'g1', EVASION);
      const p = garanti(banc.getState().pendingCascade, EVASION, 'cascade de l’évasion');
      return (p.participants[p.cursor].candidats ?? []).map((c) => c.id).sort();
    };
    expect(candidats(A)).not.toContain('g2');
    expect(candidats(C)).toEqual(expect.arrayContaining(['g2', 'g3']));
  });
});

describe('le Guet renforcé (`renforcerLeGuet`)', () => {
  it('ajoute un à sa présence là où le groupe se tient, jusqu’à l’ouverture de l’interlude suivant', () => {
    const vu = (renforce: boolean) => {
      const banc = monter({});
      if (renforce) jouer(banc, 'g1', { op: 'renforcerLeGuet' });
      jouer(banc, 'g1', { op: 'tirageCommun', table: { id: PRESENCE }, cible: 'heros' } as never);
      draineCascade(banc.getState, 50, poseSurDeNonTombe(1));
      return [toBrass(bourseOf(herosDe(banc, 'g1'))), Object.keys(banc.getState().guetRenforce)];
    };
    expect(vu(false)).toEqual([101, []]);
    expect(vu(true)).toEqual([110, [C]]);
    const banc = monter({}, (b) => void jouer(b, 'g1', { op: 'renforcerLeGuet' }));
    expect(banc.getState().guetRenforce).toEqual({});
  });
});

describe('l’amende du héros du joueur', () => {
  const aLAmende = (brass: number) => monter({}, (b) => void jouer(b, 'g1', { op: 'emprisonner', geole: 'prison', terme: { amende: { brass } } }));

  it('se paie sans prendre d’Activité, de sa bourse, puis de celles des siens, et le libère', () => {
    const banc = aLAmende(150);
    expect(refus(banc, 'g1', AMENDE)).toBeNull();
    pratiquer(banc.getState, 'g1', AMENDE);
    expect(place(banc, 'g1')).toBe('groupe');
    expect(['g1', 'g2', 'g3'].map((id) => toBrass(bourseOf(herosDe(banc, id))))).toEqual([0, 50, 100]);
  });

  it('refusée sans amende, ou quand toutes leurs bourses n’y suffisent pas', () => {
    expect(refus(monter({}, detenuG1()), 'g1', AMENDE)).toMatchObject({ motif: 'sansAmende' });
    expect(refus(aLAmende(301), 'g1', AMENDE)).toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(301) });
  });
});

describe('les délits du joueur', () => {
  it('pris en Activité là où le Guet veille, il est au casier et parmi les faits du tour, sous le nom de l’Activité', () => {
    const banc = monter({}, (b) => b.setState((s) => ({ tourDeCampagne: premierTour(s.gameTime, 7420) })));
    const entrees = capterLesEntrees(banc);
    pratiquer(banc.getState, 'g1', DELIT);
    confirmerLeTestDuFlow(banc, false, -1);
    expect(herosDe(banc, 'g1').casier).toEqual({ gravite: 'modere', flagrant: true });
    expect(entrees.flatMap((e) => (e.sorte === 'tour' ? [e.fait] : []))).toMatchObject([{ genre: 'delit', acte: { id: DELIT, nom: DELIT }, lieu: { id: C }, auteur: { id: banc.getState().compagnieDuGroupe } }]);
    expect(refus(monter({ sansGuet: true }), 'g1', DELIT)).toEqual({ motif: 'accesReserve', texte: REFUS });
  });
});

describe('la justice du tour sur la compagnie du joueur', () => {
  /** Le groupe en C au premier tour, la garde au même lieu. */
  const auTour = () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'auto', etat: { party: ['g1', 'g2'].map(heros), tailleDuGroupe: 4, worldMap: carteAGeoles({}), profilsDeCompagnie: { garde: CONQUERANTS }, reglageDuTour: REGLAGE } });
    banc.setState((s) => ({ ...avecLaPosition(s, { lieu: C }), tourDeCampagne: premierTour(s.gameTime, 7420) }));
    banc.getState().creerLaCompagnie('garde', 'garde');
    const { id: garde } = banc.getState().compagnies[banc.getState().compagnies.length - 1];
    banc.getState().recruterLeHeros(engage('p1'), garde);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === garde ? { ...c, faction: GARDE, position: { lieu: C } } : c)) }));
    return { banc, garde };
  };

  it('le Guet arrête les vaincus du joueur qu’il a battus, le dernier du groupe compris (MyEdO/game#7658)', () => {
    const { banc, garde } = auTour();
    const camp = (id: string) => ({ id, nom: id });
    const groupe = camp(banc.getState().compagnieDuGroupe);
    banc.setState({ faitsDuTour: [
      { rang: 0, fait: { genre: 'rencontre', numero: 1, camps: [[groupe], [camp(garde)]], lieu: { id: C, nom: C } } },
      { rang: 1, fait: { genre: 'issue', numero: 1, origine: 0, vainqueurs: [camp(garde)] } },
    ] as never });
    jugerLeTour(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([banc.getState().detenus.map((d) => d.heros.id), banc.getState().party.map((h) => h.id)]).toEqual([['g1', 'g2'], []]);
  });

  it('son hors-la-loi joue sa Discrétion là où il l’est, pas ailleurs', () => {
    for (const [ou, ouvert] of [[C, true], [A, false]] as const) {
      const { banc } = auTour();
      banc.setState((s) => ({ party: s.party.map((h) => (h.id === 'g1' ? { ...h, casier: { horsLaLoi: [ou] } } : h)) }));
      const entrees = capterLesEntrees(banc);
      jugerLeTour(banc.getState, banc.setState);
      const enCours = [banc.getState().pendingCascade, testOuvert(banc.getState())].some((p) => p) || entrees.length > 0;
      expect(enCours, ou).toBe(ouvert);
    }
  });
});
