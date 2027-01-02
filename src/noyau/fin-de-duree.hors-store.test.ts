/**
 * Fin de durée (#6043) : l'op `atExpiry` pose un effet actif de la durée du contexte, dont le Flow se joue quand il
 * s'achève — frontière de Round franchie par le vrai chemin (`franchirLeTour`, `avancerLeTemps` hors combat), purge
 * d'horloge (`avancerLeTemps`) ou Dissipation (`dissiperLeSort`) —, à la cadence de jet : étape de cascade pour un héros,
 * inline pour un PNJ ; son journal suit la ligne de fin d'effet. LDB 71 l.20 ; VDM 51 l.90 ; LDB 46 l.163
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseLeMaximum, tomberLesDes } from './cascade.testkit';
import { garanti } from '../lib/garanti';
import { purgeClockEffects } from './entretien/horloge';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { EntreeDuJournal } from '../engine/journal';
import { FIN, estUneFinDEffet } from '../engine/journal.testkit';
import type { BattleState } from './etatDeBataille';
import { franchirLeTour, openRoundEndCascade } from './combat/passageDuTour';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { applyOps } from '../engine/ops';
import type { OpsCtx } from '../engine/ops/contexte';
import { stacks } from '../engine/pionsDEtat';
import { testScene } from '../scenes/scene.testkit';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';
import { testOuvert } from './testDeScene.testkit';
import { incantationPosee } from './incantation.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(42);
});

const EXTENUE: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: COND.extenue } }] } };
const TEST_DE_FIN: Flow = {
  kind: 'test',
  test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', exceptGroups: ['peau-verte'], stake: { authored: 'Ce que la fin de durée met en jeu.' } },
  reussite: { kind: 'sequence', etapes: [] },
  echec: EXTENUE,
};
const PERTE_PUIS_TEST: Flow = {
  kind: 'sequence',
  etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }] } }, TEST_DE_FIN],
};

/** Pose sur `c`, par l'op `atExpiry`, un effet de la durée de `duree` portant `flow`. */
function poserLaFin(c: Combatant, flow: Flow, duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>): void {
  applyOps(c, [{ op: 'atExpiry', flow }], { auteurId: null, label: 'Fin de durée', idNeuf: idsDeTest, ...duree });
}

function ouvrirLeCombat(): { heros: Combatant; ennemi: Combatant } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [h] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const [ennemi, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((e) => (e.dead = true));
  return { heros: b.combatants.find((c) => c.camp === 'groupe')!, ennemi };
}

/** Franchit UN Round par le chemin de fin de tour du jeu. */
function franchirUnRound(): void {
  const round = banc.getState().battle!.round;
  for (let tours = 0; banc.getState().battle!.round === round; tours++) {
    if (tours > 50) throw new Error(`le Round ${round} ne se franchit pas`);
    franchirLeTour(banc.getState, banc.setState);
  }
  banc.setState({ pendingCascade: null, pendingRoundStart: null });
}

const etapesDe = (id: string) => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'testDeclenche' && s.actorId === id);

describe('fin de durée en Rounds — jouée au N-ième franchissement, pas avant', () => {
  it('PNJ : rien après 1 Round, l’effet de fin au 3e franchissement, inline', () => {
    const { ennemi } = ouvrirLeCombat();
    poserLaFin(ennemi, EXTENUE, { defaultDurationRounds: 3 });
    const avant = stacks(ennemi, COND.extenue);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant + 1);
  });

  it('héros : le Test de fin passe par la cascade de fin de Round, jamais inline', () => {
    const { heros } = ouvrirLeCombat();
    poserLaFin(heros, TEST_DE_FIN, { defaultDurationRounds: 1 });
    const round = banc.getState().battle!.round;
    while (banc.getState().battle!.round === round) franchirLeTour(banc.getState, banc.setState);
    expect(etapesDe(heros.id)).toHaveLength(1);
    expect(heros.activeEffects?.some((e) => e.flowAtExpiry)).toBe(false);
  });
});

describe('fin de durée d’horloge — jouée à la purge, perte puis Test', () => {
  function heros(over: Partial<Combatant> = {}): Combatant {
    const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), ...over } as Combatant;
    banc.setState({ party: [h], gameTime: 8 * 60 });
    poserLaFin(h, PERTE_PUIS_TEST, { defaultUntilTime: 8 * 60 + 10 });
    return h;
  }
  const lu = (id: string) => banc.getState().party.find((c) => c.id === id)!;

  it('avant l’échéance rien ; à l’échéance, −3 PB et le Test de Résistance en cascade', () => {
    const h = heros();
    const pb = h.wounds.current;
    banc.getState().avancerLeTemps(5);
    expect(lu(h.id).wounds.current).toBe(pb);
    expect(etapesDe(h.id)).toHaveLength(0);
    banc.getState().avancerLeTemps(6);
    expect(lu(h.id).wounds.current).toBe(pb - 3);
    expect(etapesDe(h.id)).toHaveLength(1);
  });

  it('un peau-verte perd ses PB sans tester', () => {
    const h = heros({ groups: ['peau-verte'] });
    const pb = h.wounds.current;
    banc.getState().avancerLeTemps(11);
    expect(lu(h.id).wounds.current).toBe(pb - 3);
    expect(etapesDe(h.id)).toHaveLength(0);
  });
});

/** La fin d'effet dans `entrees`, et l'entrée qui la suit. */
function finEtSuite(entrees: readonly EntreeDuJournal[]): { fin: EntreeDuJournal | undefined; suite: EntreeDuJournal | undefined } {
  const index = entrees.findIndex(estUneFinDEffet);
  return { fin: entrees[index], suite: index < 0 ? undefined : entrees[index + 1] };
}
const estExtenue = (e: EntreeDuJournal | undefined) => e?.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === COND.extenue && e.fait.valeur > 0;

describe('fin de durée — son journal suit le fait de fin d’effet, la file différée vidée', () => {
  it('purge d’horloge : le fait de l’État juste après la fin de l’effet', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [h], gameTime: 8 * 60 });
    poserLaFin(h, EXTENUE, { defaultUntilTime: 8 * 60 + 10 });
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(11);
    const { fin, suite } = finEtSuite(entrees);
    expect(fin).toEqual(FIN(h, 'Fin de durée'));
    expect(estExtenue(suite)).toBe(true);
    expect(banc.getState().pendingLogQueue).toEqual([]);
  });

  it('Rounds hors combat : rien après 2 Rounds, la fin au 3e, juste après la fin de l’effet', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [h], gameTime: 8 * 60 });
    poserLaFin(h, EXTENUE, { defaultDurationRounds: 3 });
    const avant = stacks(h, COND.extenue);
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(2);
    expect(stacks(banc.getState().party[0], COND.extenue)).toBe(avant);
    banc.getState().avancerLeTemps(1);
    expect(stacks(banc.getState().party[0], COND.extenue)).toBe(avant + 1);
    const { fin, suite } = finEtSuite(entrees);
    expect(fin).toEqual(FIN(h, 'Fin de durée'));
    expect(estExtenue(suite)).toBe(true);
    expect(banc.getState().pendingLogQueue).toEqual([]);
  });
});

// #5900
describe('une durée d’horloge court de l’heure de la partie, quel que soit l’effet qui la pose', () => {
  const MIDI = 12 * 60;
  const UNE_HEURE: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'sociabilite', mod: -10, durationHours: 1 }] } };
  const TEST: Extract<Flow, { kind: 'test' }> = { ...TEST_DE_FIN as Extract<Flow, { kind: 'test' }>, reussite: UNE_HEURE, echec: UNE_HEURE };

  it.each<{ cas: string; poser: (b: ReturnType<typeof ouvrirLeCombat>) => Combatant }>([
    { cas: 'le Test de fin de Round d’un héros, répondu à sa fenêtre', poser: ({ heros }) => {
      applyOps(heros, [{ op: 'effetsDeclenches', effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: TEST }] }], { auteurId: null, label: 'Mal du banc', idNeuf: idsDeTest, defaultDurationRounds: 3 });
      openRoundEndCascade(banc.getState, banc.setState);
      expect(etapesDe(heros.id)).toHaveLength(1);
      avanceEtapeCascade(banc.getState);
      return heros;
    } },
    { cas: 'le Flow de fin d’un effet, sous une Condition d’heure', poser: ({ ennemi }) => {
      poserLaFin(ennemi, { kind: 'si', condition: { kind: 'time', window: { afterHour: 12 } }, alors: UNE_HEURE }, { defaultDurationRounds: 1 });
      franchirUnRound();
      return ennemi;
    } },
  ])('$cas', ({ poser }) => {
    const combat = ouvrirLeCombat();
    banc.setState({ gameTime: MIDI });
    const porteur = poser(combat);
    const vif = () => banc.getState().battle!.combatants.find((c) => c.id === porteur.id)!;
    const poses = () => (vif().activeEffects ?? []).filter((e) => e.duration.scale === 'clock');
    const { gameTime } = banc.getState();
    expect(poses().map((e) => e.duration)).toEqual([{ scale: 'clock', until: gameTime + 60 }]);
    purgeClockEffects(banc.getState, banc.setState);
    expect(poses(), 'elle tient après une maintenance').toHaveLength(1);
    banc.setState({ gameTime: gameTime + 60 });
    purgeClockEffects(banc.getState, banc.setState);
    expect(poses(), 'elle finit à terme').toHaveLength(0);
  });
});

describe('fin de durée — un héros en bataille la vit une fois, sur sa copie de bataille', () => {
  it('purge d’horloge en combat : une fin, un État, sur la copie vivante', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    poserLaFin(h, EXTENUE, { defaultUntilTime: 8 * 60 + 10 });
    banc.setState({ party: [h], gameTime: 8 * 60 });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const copie = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    const avant = stacks(copie, COND.extenue);
    banc.setState({ gameTime: 8 * 60 + 11 });
    const lignes = purgeClockEffects(banc.getState, banc.setState);
    expect(lignes.map(({ entree }) => entree).filter(estUneFinDEffet)).toEqual([FIN(h, 'Fin de durée')]);
    expect(stacks(copie, COND.extenue)).toBe(avant + 1);
  });
});

describe('fin de durée — un sort dissipé s’achève et joue sa fin (LDB 46 l.163 ; VDM 51 l.280)', () => {
  it('Dissiper le sort : l’effet part, sa fin se joue juste après l’entrée de Dissipation atteinte', () => {
    const { heros, ennemi } = ouvrirLeCombat();
    heros.skills = [...heros.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }];
    const sort = { spellId: 'sort-de-la-fixture-6043', ni: 1, casterId: ennemi.id, label: 'Sort de la fixture' };
    applyOps(ennemi, [{ op: 'atExpiry', flow: EXTENUE }], { auteurId: null, label: sort.label, idNeuf: idsDeTest, defaultDurationRounds: 9, sourceSpell: sort });
    const avant = stacks(ennemi, COND.extenue);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(heros.id), acted: false } as BattleState });
    banc.getState().dissiperLeSort(heros.id, sort.spellId, sort.casterId);
    avanceEtapeCascade(banc.getState, (e) => garanti(e.target, e.id, 'cible') - 10);
    expect(ennemi.activeEffects?.some((e) => e.flowAtExpiry)).toBe(false);
    expect(stacks(ennemi, COND.extenue)).toBe(avant + 1);
    const log = banc.getState().battle!.log.map((e) => e.entree);
    const index = log.findIndex((e) => e.sorte === 'etendu' && e.test === 'dissipation');
    expect(log[index]).toMatchObject({ sorte: 'etendu', test: 'dissipation', objet: sort.label, cible: sort.ni });
    expect(estExtenue(log[index + 1])).toBe(true);
  });
});

describe('fin de durée — un sort réel, lancé, joue sa fin à l’expiration de sa durée (VDM 51 l.90)', () => {
  it('Danse du désespoir : la cible qui échoue reçoit Exténué au terme des (BFM) Rounds du lanceur, pas avant', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); // le lanceur, resté seul, ne fuit pas
    const { heros, ennemi } = ouvrirLeCombat();
    banc.setState({ ...incantationPosee({ casterId: ennemi.id, targetId: heros.id, spellId: 'danse-du-desespoir', missile: false, result: { cast: true, roll: 10, target: 60, sl: drFixe(1), isCritical: false, isFumble: false } }) });
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState, 20, () => 100);
    const cible = () => banc.getState().battle!.combatants.find((c) => c.id === heros.id)!;
    const porteur = cible().activeEffects?.find((e) => e.flowAtExpiry);
    const rounds = Math.floor(ennemi.characteristics['force-mentale'] / 10);
    expect(porteur?.duration).toEqual({ scale: 'rounds', left: rounds });
    const avant = stacks(cible(), COND.extenue);
    for (let r = 1; r < rounds; r++) franchirUnRound();
    expect(stacks(cible(), COND.extenue)).toBe(avant);
    franchirUnRound();
    expect(stacks(cible(), COND.extenue)).toBe(avant + 1);
  });
});

describe('bonnet de fou, consommé par le joueur (LDB 71 l.20)', () => {
  function macher(over: Partial<Combatant> = {}): string {
    const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), ...over } as Combatant;
    const bonnet = itemFromTrappingById('bonnet-de-fou', idsDeTest)!;
    poserLInventaire(h, [...(h.items ?? []), bonnet]);
    banc.setState({ party: [h], gameTime: 8 * 60 });
    banc.getState().utiliserLObjet(bonnet.uid);
    tomberLesDes(banc.getState, poseLeMaximum);
    return h.id;
  }
  const lu = (id: string) => banc.getState().party.find((c) => c.id === id)!;
  const perte = (e: EntreeDuJournal) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur === -3;

  it('aucun Test à la consommation ; à la dissipation la perte de PB, puis le Test ; l’échec donne une Infection mineure', () => {
    const id = macher();
    expect(etapesDe(id)).toHaveLength(0);
    expect(testOuvert(banc.getState())).toBeNull();
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(21);
    expect(entrees.some(perte)).toBe(false);
    avanceEtapeCascade(banc.getState, () => 3);
    expect(entrees.some(perte)).toBe(true);
    expect(etapesDe(id)).toHaveLength(1);
    expect(lu(id).diseases ?? []).toEqual([]);
    draineEtapes(banc.getState, 20, () => 100);
    expect((lu(id).diseases ?? []).map((d) => d.id)).toEqual(['infection-mineure']);
  });

  it('un homme qu’aucun siège ne tient perd ses PB d’office, puis la suite se joue : rien n’attend', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'IA', seed: 1 });
    banc.setState({
      gameTime: 8 * 60,
      compagnies: [...banc.getState().compagnies, { id: 'c-ia', label: 'Rivale', reserve: [{ heros: h, lieu: { lieu: 'campement' } }], position: null, pilotage: { profil: 'explorateurs', dernierTour: 0 } }],
    } as never);
    const pose: Flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10 } }, ignoreTB: true, ignoreAP: true }] } }, EXTENUE] };
    poserLaFin(h, pose, { defaultUntilTime: 8 * 60 + 10 });
    const pb = h.wounds.current;
    banc.setState({ gameTime: 8 * 60 + 21 });
    purgeClockEffects(banc.getState, banc.setState);
    const apres = banc.getState().compagnies.find((c) => c.id === 'c-ia')!.reserve[0].heros;
    expect(banc.getState().pendingCascade).toBeNull();
    expect(apres.wounds.current).toBeLessThan(pb);
    expect(stacks(apres, COND.extenue)).toBe(1);
  });

  it('un peau-verte perd ses PB sans tester', () => {
    const id = macher({ groups: ['peau-verte'] });
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(21);
    avanceEtapeCascade(banc.getState, () => 3);
    expect(entrees.some(perte)).toBe(true);
    expect(etapesDe(id)).toHaveLength(0);
  });
});
