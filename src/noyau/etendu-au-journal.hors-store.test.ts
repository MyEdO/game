/**
 * Le Round d'un Test étendu au journal (#6921, lots L1 et L2 de #4574) : la recharge, la Peur, la passe de soin, la
 * dissipation, la Focalisation, l'ouvrage, le Rituel et le Test de scène disent leur cumul, leur achèvement ou leur
 * rupture par l'entrée `etendu`, à la place de la ligne qu'elle remplace. LDB 12 l.174 ; CRB 076 l.111-113 ; LDB 62 l.335 ;
 * LDB 21 l.25 ; LDB 10 l.184 ; CRB 038 l.142, l.192 ; LDB 46 l.128-136, l.160 ; VDM 02 l.145, l.777 ; LDB 23 l.78, l.102 ;
 * MDG 15 l.274-286
 */
import { describe, it, expect, afterEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, TESTE_DE_TEST } from './cascade.testkit';
import { franchirLeTour, openRoundEndCascade } from './combatFlow';
import { testScene } from '../scenes/test-fixture';
import { imposerLesD100 } from './battleRng.testkit';
import { seedBattleRng } from './battleRng';
import { desDuTest } from '../engine/dice.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { COND } from '../engine/conditions';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { jete } from '../engine/tests.testkit';
import { bibliothequeDe, composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { redigerLEntree } from '../hote/journal';
import { garanti } from '../lib/garanti';
import type { EntreeDuJournal } from '../engine/journal';
import type { BattleState } from './etat';
import type { Combatant } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { withBourseMoney } from '../engine/bourse';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { pratiquer, tirerSansEffet } from './interlude.testkit';
import { openRitualFocus, type PendingActivity } from './interludeFlow';
import { preJetDActivite } from './verdictsDInterlude';
import { activityById } from '../engine/activities';

let banc: Banc;
const g = () => banc.getState();
afterEach(() => seedBattleRng(1));

/** Le catalogue du banc sous `composition`. */
const catalogue = (composition: Composition): Catalogue => composer(bibliothequeDe(catalogueDuBanc()), composition);

/** Un banc sous `cat`, en combat : un héros face au seul ennemi resté de la rencontre de fixture. */
function combatContreUnEnnemi(cat: Catalogue): { heros: Combatant; ennemi: Combatant } {
  banc = ouvrirLeBanc({ catalogue: cat });
  seedBattleRng(42);
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const [ennemi, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
  autres.forEach((e) => (e.dead = true));
  return { heros: b.combatants.find((c) => c.kind === 'heros')!, ennemi };
}

/** Les entrées `etendu` de `entrees`. */
const etendus = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'etendu');
/** Les entrées du journal de combat depuis `l0`, sans la marque du dé posé. */
const duCombat = (l0: number): EntreeDuJournal[] => g().battle!.log.slice(l0).map(({ entree: { deFixe: _pose, ...e } }) => e as EntreeDuJournal);

describe('C1-d — chaque Round de la Peur qui tient dit son cumul, celui qui la surmonte ne dit que son fait (LDB 21 l.25)', () => {
  /** Un héros face à un ennemi qui cause la Peur d'Indice 3, déjà entamée à `calmeDR`. */
  function peur(cat: Catalogue, calmeDR: number) {
    const { heros: H, ennemi: E } = combatContreUnEnnemi(cat);
    const b = g().battle!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    for (const c of [H, E]) { c.size = 'moyenne'; c.causesPeur = undefined; c.causesTerreur = undefined; c.psychState = []; c.psychTraits = []; }
    E.size = 'grande';
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 3, calmeDR, lastTestRound: b.round - 2 }];
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id) }, pendingCascade: null });
    return { H: H.id, E: E.id };
  }
  /** La fin du Round suivant : la Peur de `id` testée au dé `de(cible)` ; rend ce que sa rangée a fait et son DR. */
  function finDeRound(id: string, de: (cible: number) => number): { entrees: EntreeDuJournal[]; dr: number } {
    banc.setState({ battle: { ...g().battle!, round: g().battle!.round + 1 } });
    openRoundEndCascade(g, banc.setState);
    g().jetLancer('cascadeEnBande', id);
    const pc = g().pendingCascade!;
    const cible = pc.participants[pc.cursor].participants!.find((p) => p.id === id)!.target!;
    g().jetImposerLeResultat('cascadeEnBande', de(cible), id);
    const posee = g().pendingCascade!;
    const rangee = posee.participants[posee.cursor].participants!.find((p) => p.id === id)!;
    g().jetValider('cascade');
    return { entrees: rangee.outcome!.map((l) => l.entree), dr: jete(rangee.result).sl };
  }
  const lu = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;

  it('Indice 3, Rounds de Calme à +1, 0 et +2 : deux entrées au cumul 1, puis le seul fait de la Peur levée', () => {
    const { H, E } = peur(catalogue({ regles: SANS_DEROUTE }), 0);
    const tient = { sorte: 'etendu', test: 'peur', porteur: nomDe(lu(H)), objet: nomDe(lu(E)), cumul: 1, cible: 3 } as const;
    const rounds = [finDeRound(H, (c) => c - 10), finDeRound(H, (c) => c), finDeRound(H, (c) => c - 20)];
    expect(rounds.map((r) => r.dr)).toEqual([1, 0, 2]);
    expect(rounds.map((r) => r.entrees)).toEqual([[tient], [tient], [expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'psychologie', cible: H, id: 'peur', valeur: -1 }) })]]);
  });

  it('cœur 5e, cumul 1, Round sous −1 DR : l’entrée dit la rupture, cumul 0 (CRB 076 l.113)', () => {
    const { H, E } = peur(catalogue({ regles: SANS_DEROUTE, coeur: '5e' }), 1);
    const { entrees, dr } = finDeRound(H, (c) => c + 21);
    expect(dr).toBeLessThan(-1);
    expect(etendus(entrees)).toEqual([{ sorte: 'etendu', test: 'peur', porteur: nomDe(lu(H)), objet: nomDe(lu(E)), cumul: 0, cible: 3, echoue: true }]);
  });
});

describe('C1-e — la passe de soin dit son cumul, et sa rupture ferme l’opération sans redire (LDB 10 l.184 ; CRB 076 l.113)', () => {
  const soignant = (): Combatant => combattantDeTest({
    kind: 'heros', id: 'doc', label: 'Doc', characteristics: { intelligence: 40 },
    skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }],
  });
  /** Ouvre l'infirmerie de `doc` sur `patient` sous `cat`. */
  function infirmerie(cat: Catalogue, patient: Combatant): void {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, cadence: 'manuel' });
    banc.setState({ mode: 'exploration', battle: null, party: [soignant(), patient], pendingHeal: null, pendingSurgery: null, medic: null, pendingCascade: null, journal: [] });
    g().ouvrirLeMedecin(patient.id);
  }
  /** Lance l'acte `mode` et joue sa passe au dé `de(cible)`. */
  function passe(mode: 'chirurgie' | 'reeducation', de: (cible: number) => number): void {
    g().jetRegler('soins', 'mode', mode);
    g().jetLancer('soins');
    g().jetImposerLeResultat('chirurgie', de(garanti(g().pendingSurgery?.target, mode, 'cible de la passe')));
    g().jetValider('chirurgie');
  }

  it('cœur 4e, passe à −2 DR, cible 7 : l’entrée de la passe, sans le DR que la rangée montre', () => {
    const patient = combattantDeTest({ kind: 'heros', id: 'p', label: 'Patient', wounds: blessuresDeBase(24), conditions: [{ id: COND.hemorragique, value: 1, unlockBy: 'surgery' }] });
    infirmerie(catalogue({ regles: {} }), patient);
    passe('chirurgie', (c) => c + 20);
    expect(etendus(g().journal)).toEqual([{ sorte: 'etendu', test: 'chirurgie', porteur: 'Doc', objet: 'Patient', cumul: 0, cible: 7 }]);
  });

  it('cœur 5e, rééducation au cumul 0, passe ratée : la passe dit la rupture, l’opération se ferme sans `interruption`', () => {
    const patient = combattantDeTest({ kind: 'heros', id: 'p', label: 'Patient', wounds: blessuresDeBase(24), traumas: [{ uid: 'epaule', location: 'brasD', label: 'Épaule de test', drCible: 6 }] });
    infirmerie(catalogue({ regles: {}, coeur: '5e' }), patient);
    passe('reeducation', () => 98);
    expect(etendus(g().journal)).toEqual([{ sorte: 'etendu', test: 'reeducation', porteur: 'Doc', objet: 'Patient', cumul: 0, cible: 6, echoue: true }]);
    expect(g().journal.filter((e) => e.sorte === 'chirurgie')).toEqual([]);
    expect(g().medic?.surgery).toBeUndefined();
  });
});

/** Franchit UN Round par le chemin de fin de tour du jeu. */
function franchirUnRound(): void {
  const round = g().battle!.round;
  for (let tours = 0; g().battle!.round === round; tours++) {
    if (tours > 50) throw new Error(`le Round ${round} ne se franchit pas`);
    franchirLeTour(g, banc.setState);
  }
  banc.setState({ pendingCascade: null, pendingRoundStart: null });
}

describe('C1-f — la dissipation dit son cumul vers le NI, son achèvement avant les fins d’effet, sa rupture (LDB 46 l.160)', () => {
  const EXTENUE: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: COND.extenue } }] } };
  /** Un héros qui dissipe le Sort de fixture de NI 3 qu'un ennemi a posé sur lui-même, sous `cat`. */
  function dissipation(cat: Catalogue) {
    const { heros, ennemi } = combatContreUnEnnemi(cat);
    heros.skills = [...heros.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }];
    const sort = { spellId: 'sort-de-la-fixture-6921', ni: 3, casterId: ennemi.id, label: 'Sort de la fixture' };
    applyOps(ennemi, [{ op: 'atExpiry', flow: EXTENUE }], { auteurId: null, label: sort.label, rng: desDuTest, idNeuf: idsDeTest, defaultDurationRounds: 9, sourceSpell: sort });
    let rounds = 0;
    /** Un Round de dissipation au DR `dr` du dé, le Round précédent franchi ; rend les entrées du journal de combat qu'il écrit. */
    const round = (dr: number): EntreeDuJournal[] => {
      if (rounds++) franchirUnRound();
      const avant = g().battle!;
      banc.setState({ battle: { ...avant, turn: avant.order.indexOf(heros.id), acted: false } as BattleState });
      const l0 = g().battle!.log.length;
      g().dissiperLeSort(heros.id, sort.spellId, sort.casterId);
      avanceEtapeCascade(g, (e, r) => garanti((r ?? e).target, e.id, 'cible de la dissipation') - 10 * dr - (dr < 0 ? 1 : 0));
      return duCombat(l0);
    };
    return { sort, round };
  }

  it('NI 3 : Round à DR 2, puis à DR 1, l’atteint suivi de la fin d’effet', () => {
    const { sort, round } = dissipation(catalogue({ regles: {} }));
    const commun = { sorte: 'etendu', test: 'dissipation', objet: sort.label, cible: 3 } as const;
    expect(etendus(round(2))).toEqual([{ ...commun, cumul: 2 }]);
    const second = round(1);
    const i = second.findIndex((e) => e.sorte === 'etendu');
    expect(second[i]).toEqual({ ...commun, cumul: 3 });
    expect(second[i + 1]).toMatchObject({ sorte: 'fait', fait: { genre: 'etat', id: COND.extenue } });
  });

  it('cœur 5e, cumul 1, Round sous −1 DR : l’entrée dit la rupture, cumul 0 (CRB 076 l.113)', () => {
    const { sort, round } = dissipation(catalogue({ regles: {}, coeur: '5e' }));
    const commun = { sorte: 'etendu', test: 'dissipation', objet: sort.label, cible: 3 } as const;
    expect(etendus(round(1))).toEqual([{ ...commun, cumul: 1 }]);
    expect(etendus(round(-2))).toEqual([{ ...commun, cumul: 0, echoue: true }]);
  });
});

describe('C1-g, C1-j — la Focalisation dit son cumul, et son critique par son issue (LDB 46 l.128-136 ; VDM 02 l.145)', () => {
  const DOME = {
    id: 'dome-de-la-fixture-6921', type: 'spells', label: 'Dôme', family: 'arcane', ecole: 'Magie des Arcanes', subType: null,
    cn: 7, range: 'Vous', target: 'Vous', duration: '1 Round', desc: 'Sort de test.', source: { book: 'livre-de-base', page: 1 },
  } as const;
  /** Ilyanwe la Voilée, qui focalise le Dôme de fixture sous `regles`, hors combat. */
  function ilyanwe(regles: Composition['regles']): Combatant {
    const bib = bibliothequeDe(catalogueDuBanc());
    banc = ouvrirLeBanc({ catalogue: composer({ ...bib, 'spells.json': [...(bib['spells.json'] as readonly unknown[]), DOME] as never }, { regles }) });
    g().ensemencerLeTirage(21);
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Ilyanwe la Voilée', seed: 707, careerTalent: { id: 'magie-mineure' }, talentsRolled: false });
    w.spells = [DOME.id];
    w.skills.push({ id: 'focalisation', characteristic: 'force-mentale', advances: 8 } as never);
    w.characteristics['force-mentale'] = 35;
    banc.setState({ party: [w], battle: null, pendingCascade: null });
    return w;
  }
  /** Le Round de Focalisation du Dôme par `w`, les d100 à venir posés par `des(cible)` ; rend les entrées qu'il écrit. */
  function focaliser(w: Combatant, des: (cible: number) => number[]): EntreeDuJournal[] {
    const j0 = g().journal.length;
    g().focaliserLeSort(w.id, DOME.id);
    const etape = garanti(g().pendingCascade?.participants.find((e) => e.kind === 'focalisation'), w.id, 'étape de Focalisation');
    imposerLesD100(...des(garanti(etape.target, w.id, 'cible de la Focalisation')));
    avanceEtapeCascade(g);
    while (g().pendingCascade) avanceEtapeCascade(g);
    return g().journal.slice(j0).map(({ deFixe: _pose, ...e }) => e as EntreeDuJournal);
  }

  it('C1-g — NI 7, Round réussi à DR 4 : la réussite, puis le cumul à la place de la ligne', () => {
    const w = ilyanwe({});
    const entrees = focaliser(w, (c) => [c - 31]);
    expect(entrees.slice(0, 2)).toEqual([
      { sorte: 'focalisation', lanceur: 'Ilyanwe la Voilée', sort: { id: DOME.id }, issue: { id: 'reussie', dr: 4 } },
      { sorte: 'etendu', test: 'focalisation', porteur: 'Ilyanwe la Voilée', objet: 'Dôme', cumul: 4, cible: 7 },
    ]);
  });

  it('C1-j — cœur LDB, double réussi : l’issue critique `lancable`, la phrase validée mot pour mot, puis l’atteint', () => {
    const w = ilyanwe({});
    const entrees = focaliser(w, () => [11]);
    const issue = entrees[0];
    expect(issue).toMatchObject({ sorte: 'focalisation', issue: { id: 'reussie', critique: 'lancable' } });
    expect(redigerLEntree(issue)).toBe('Ilyanwe la Voilée — Focalisation CRITIQUE : Dôme est lançable au prochain Round (NI 0) !');
    expect(etendus(entrees)).toEqual([{ sorte: 'etendu', test: 'focalisation', porteur: 'Ilyanwe la Voilée', objet: 'Dôme', cumul: 7, cible: 7 }]);
    expect(entrees.map((e) => e.sorte), 'le contrecoup se dit à son étape, après le cumul').toEqual(['focalisation', 'etendu', 'fiasco']);
  });

  it('C1-j — sous `magie-vdm-incantation`, double réussi : l’issue critique `bonus`, le cumul DR + BFM sous la cible', () => {
    const w = ilyanwe({ 'magie-vdm-incantation': true });
    const entrees = focaliser(w, () => [11]);
    const issue = garanti(entrees.find((e) => e.sorte === 'focalisation'), w.id, 'issue de la Focalisation');
    expect(issue).toMatchObject({ issue: { id: 'reussie', critique: 'bonus' } });
    const dr = issue.sorte === 'focalisation' && issue.issue.id === 'reussie' ? issue.issue.dr : NaN;
    expect(etendus(entrees)).toEqual([{ sorte: 'etendu', test: 'focalisation', porteur: 'Ilyanwe la Voilée', objet: 'Dôme', cumul: dr + 3, cible: 7 }]);
    expect(dr + 3).toBeLessThan(7);
  });
});

/** Un banc d'interlude ouvert sous `regles` et `coeur`, la donnée de fixture `fixtures` posée au catalogue, et son héros
 *  nain artisan, du modèle de progression du cœur, Métier (forgeron) et Focalisation appris, 10 CO en bourse et trois
 *  Activités. */
function interlude(fixtures: Partial<Record<'trappings.json' | 'spells.json', readonly unknown[]>>, coeur?: '5e'): Combatant {
  const bib = bibliothequeDe(catalogueDuBanc());
  const livre = Object.fromEntries(Object.entries(fixtures).map(([f, entrees]) => [f, [...(bib[f as keyof typeof bib] as readonly unknown[]), ...entrees]]));
  const cat = composer({ ...bib, ...livre } as never, { regles: {}, ...(coeur ? { coeur } : {}) });
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'artisan', label: 'Forgeron', seed: 1602, ...(coeur ? { progression: coeur } : {}) }), { gold: 10, silver: 0, brass: 0 }, idsDeTest);
  h.skills.push({ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 }, { id: 'focalisation', characteristic: 'force-mentale', advances: 10 });
  banc = ouvrirLeBanc({ catalogue: cat, graine: 7, desFixes: false, etat: { party: [h], screen: 'interlude' } });
  g().ouvrirLInterlude(1);
  tirerSansEffet(g);
  const itl = g().interlude!;
  banc.setState({ interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [h.id]: { ...itl.perHero[h.id], modificateurs: undefined, left: 3 } } } });
  return g().party[0];
}

/** Lance l'Activité en attente, pose son Round à `dr` DR, réussi si `dr >= 0`, puis l'applique ; rend les entrées qu'il écrit. */
function roundDActivite(dr: number): EntreeDuJournal[] {
  g().jetLancer('activite');
  banc.setState({ pendingActivity: { ...g().pendingActivity!, roll: dr >= 0 ? 1 : 99, success: verdictFixe(dr >= 0), sl: drFixe(dr) } });
  const j0 = g().journal.length;
  g().jetValider('activite');
  return g().journal.slice(j0).map(({ deFixe: _pose, ...e }) => e as EntreeDuJournal);
}

describe('C2-a — l’ouvrage dit son cumul, sa remise par son seul fait, sa rupture (LDB 23 l.78, l.102 ; CRB 076 l.113)', () => {
  /** L'ouvrage de fixture, au livre du cœur qui l'offre (`offertASonEdition`). */
  const ouvrageDuLivre = (book: string) => ({
    id: 'ouvrage-de-la-fixture-6921', type: 'trappings', label: 'Ouvrage de test', categorie: 'trapping', subType: null,
    availability: 'commune', qualities: [], price: { gold: 0, silver: 0, brass: 8 }, source: { book, page: 1 },
  } as const);
  const OUVRAGE = ouvrageDuLivre('livre-de-base');
  const ouvrage = (h: Combatant) => ({ sorte: 'etendu', test: 'ouvrage', porteur: nomDe(h), objet: OUVRAGE.label, cible: 5 }) as const;

  it('cible 5 : Round à DR 3, le cumul ; Round à DR 2, le seul fait de l’objet remis', () => {
    const h = interlude({ 'trappings.json': [OUVRAGE] });
    pratiquer(g, h.id, 'craft', { ouvrage: OUVRAGE.id });
    pratiquer(g, h.id, 'craft');
    expect(etendus(roundDActivite(3))).toEqual([{ ...ouvrage(h), cumul: 3 }]);
    pratiquer(g, h.id, 'craft');
    const remise = roundDActivite(2);
    expect(etendus(remise)).toEqual([]);
    expect(remise.filter((e) => e.sorte === 'fait')).toEqual([expect.objectContaining({ fait: expect.objectContaining({ genre: 'possession', cible: h.id, valeur: 1 }) })]);
  });

  it('cœur 5e, cumul 1, Round à −2 : l’entrée dit la rupture, cumul 0 (CRB 048 l.98-127)', () => {
    const h = interlude({ 'trappings.json': [ouvrageDuLivre('core-rulebook-5e')] }, '5e');
    pratiquer(g, h.id, 'craft-5e', { ouvrage: OUVRAGE.id });
    pratiquer(g, h.id, 'craft-5e');
    expect(etendus(roundDActivite(1))).toEqual([{ ...ouvrage(h), cumul: 1 }]);
    pratiquer(g, h.id, 'craft-5e');
    expect(etendus(roundDActivite(-2))).toEqual([{ ...ouvrage(h), cumul: 0, echoue: true }]);
  });
});

describe('C2-b — chaque Round du Rituel dit son cumul, l’achèvement compris (VDM 02 l.777 ; CRB 076 l.113)', () => {
  const RITUEL = {
    id: 'rituel-de-la-fixture-6921', type: 'spells', label: 'Rituel de test', ecole: 'Rituel', subType: null, cn: 8, range: null,
    target: null, duration: null, desc: 'Sort de test.', effects: { kind: 'sequence', etapes: [] }, source: { book: 'vents-de-la-magie', page: 1 },
    family: 'arcane', isRitual: true,
    ritual: { type: 'N’importe quel Domaine', domains: [], xp: 0, components: 'Aucun.', conditions: 'Aucune.', sacrifices: 'Aucun.', consequences: 'Aucune.' },
  } as const;
  const rituel = (h: Combatant) => ({ sorte: 'etendu', test: 'rituel', porteur: nomDe(h), objet: RITUEL.label, cible: 4 }) as const;
  /** Ouvre le Round de Rituel de `h` (`openRitualFocus`) : l'Activité est `blocked` au catalogue (#879), son attente se
   *  monte comme `openCatalogActivity` la monterait. */
  function ouvrirLeRituel(h: Combatant): void {
    const r = garanti(openRitualFocus(g, banc.setState, h, RITUEL.id), h.id, 'Rituel engagé');
    const focus = garanti(preJetDActivite(g(), h.id, garanti(activityById('accomplir-un-rituel'), h.id, 'Activité du Rituel')), h.id, 'pré-jet du Rituel');
    banc.setState({
      pendingActivity: {
        teste: TESTE_DE_TEST, heroId: h.id, kind: 'catalog', activityId: 'accomplir-un-rituel', skillLabel: 'Focalisation',
        skillValue: focus.value, difficulty: focus.difficulty, ligne: focus.ligne, roll: null, target: 0, sl: 0, success: false, ...r,
      } as PendingActivity,
    });
  }
  /** Un héros qui connaît le Rituel de fixture de NI 8, sous `coeur`. */
  function ritualiste(coeur?: '5e'): Combatant {
    const h = interlude({ 'spells.json': [RITUEL] }, coeur);
    h.spells = [RITUEL.id];
    return h;
  }

  it('cible 4 : Round à DR 2, puis à DR 2, l’atteint', () => {
    const h = ritualiste();
    ouvrirLeRituel(h);
    expect(etendus(roundDActivite(2))).toEqual([{ ...rituel(h), cumul: 2 }]);
    ouvrirLeRituel(h);
    expect(etendus(roundDActivite(2))).toEqual([{ ...rituel(h), cumul: 4 }]);
    expect(g().party[0].ritual).toBeUndefined();
  });

  it('cœur 5e, cumul 1, Round à −2 : l’entrée dit la rupture, cumul 0', () => {
    const h = ritualiste('5e');
    ouvrirLeRituel(h);
    expect(etendus(roundDActivite(1))).toEqual([{ ...rituel(h), cumul: 1 }]);
    ouvrirLeRituel(h);
    expect(etendus(roundDActivite(-2))).toEqual([{ ...rituel(h), cumul: 0, echoue: true }]);
  });
});

describe('C2-c — le Test de scène dit chaque Round, puis son atteint ou sa rupture avant son issue (LDB 12 l.174 ; MDG 15 l.274-286)', () => {
  it('`tentativesMax` 2, cible 6, Rounds à DR 2 puis DR 1 : le cumul, la rupture, puis l’issue de domaine', () => {
    banc = ouvrirLeBanc();
    const h = combattantDeTest({ kind: 'heros', id: 'brawn', label: 'Brawn', characteristics: { force: 40 } });
    banc.setState({ party: [h], battle: null, pendingExtendedTest: null, journal: [] });
    g().ouvrirLeTestEtendu({
      actorId: h.id, label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 50, drCible: 6, tentativesMax: 2,
      outcome: { kind: 'merActiviteOpportunite', meta: { heroId: h.id, investBrass: 0 } },
    });
    /** Pose le Round courant à `dr` DR réussi, puis le valide. */
    const round = (dr: number): void => {
      const p = g().pendingExtendedTest!;
      const courant = p.rounds[p.rounds.length - 1];
      banc.setState({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...courant, result: { target: 50, roll: 10, sl: drFixe(dr), success: verdictFixe(true) } }] } });
      g().jetValider('testEtendu');
    };
    round(2);
    round(1);
    const scene = { sorte: 'etendu', test: 'scene', objet: 'Forcer', cible: 6 } as const;
    expect(g().journal.map(({ deFixe: _pose, ...e }) => e)).toEqual([{ ...scene, cumul: 2 }, { ...scene, cumul: 3, echoue: true }, expect.objectContaining({ sorte: 'ligne' })]);
    expect(g().pendingExtendedTest).toBeNull();
  });
});
