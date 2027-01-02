import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { auxDes } from '../engine/maladie.testkit';
import { hasCondition } from '../engine/conditions';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { setConditionGainedHook, stacks } from '../engine/pionsDEtat';
import { faitsDe } from '../engine/faits';
import { resolveSoinDEtat } from '../engine/healing';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { miscastRowSource } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resolveCritique } from '../engine/critical';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CascadeStep } from './pendings/cascade';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { capterLesEntrees, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc, type EntreesDuBanc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { initialNet } from './etat';
import { modalOwnerOf } from './modalArbiter';
import { seatOwns } from './sieges';
import { applyCriticalToTarget } from './combat/critique';
import { garderLesFichesDesPnj } from './combatPlacement';
import { battleRng } from './battleRng';
import { sourcesDEtats } from './triggeredEffects';
import { FIN, estUneFinDEffet } from '../engine/journal.testkit';
import { idDuTest, testOuvert as testDeSceneOuvert } from './testDeScene.testkit';

function espionneEffets(c: Combatant, effets: unknown[]): { lectures: number } {
  const sonde = { lectures: 0 };
  let valeur = effets;
  Object.defineProperty(c, 'activeEffects', {
    configurable: true,
    get() { sonde.lectures += 1; return valeur; },
    set(v) { valeur = v; },
  });
  return sonde;
}

function mk(opts: { id?: string; current?: number; conditions?: Combatant['conditions']; fate?: number; advantage?: number; endurance?: number } = {}): Combatant {
  return combattantDeTest({
    id: opts.id ?? 'h1', label: opts.id ?? 'Héroïne', camp: 'groupe',
    characteristics: opts.endurance === undefined ? undefined : { endurance: opts.endurance },
    wounds: blessuresDeBase(10, opts.current ?? 10),
    advantage: elanFixe(opts.advantage ?? 0),
    conditions: opts.conditions ?? [],
    fate: opts.fate ?? 0,
  });
}

function decor(party: Combatant[], options: EntreesDuBanc = {}): Banc {
  return ouvrirLeBanc({ graine: 1, desFixes: true, ...options, etat: { ...options.etat, party } });
}

const avancer = (banc: Banc, rounds = 1) => banc.getState().avancerLeTemps(rounds * TIME_COST.combatRound);
const jouer = (banc: Banc, de: number) => avanceEtapeCascade(banc.getState, () => de);
const porteur = (banc: Banc, c: Combatant) => banc.getState().party.find((x) => x.id === c.id)!;

function testOuvert(banc: Banc, c: Combatant, skill: string) {
  const sequence = banc.getState().pendingCascade;
  expect(sequence, 'le Test doit s’ouvrir après le geste d’horloge').toBeTruthy();
  const etape = sequence!.participants[sequence!.cursor];
  expect(etape).toMatchObject({ kind: 'testDeclenche', actorId: c.id, teste: { skill: { id: skill } } });
  expect(etape.result, 'le dé appartient encore au joueur').toBeFalsy();
  return etape;
}

describe('Entretien des États à l’horloge (LDB 13 l.45-47)', () => {
  it('Empoisonné : perd un PB et tout Avantage avant le Test, puis reprend chaque Round après validation', () => {
    const c = mk({ current: 8, advantage: 2, conditions: [{ id: 'empoisonne', value: 1 }] });
    const banc = decor([c]);
    avancer(banc, 3);
    for (const blessures of [7, 6, 5]) {
      testOuvert(banc, c, 'resistance');
      expect(porteur(banc, c).wounds.current).toBe(blessures);
      expect(porteur(banc, c).advantage).toBe(0);
      jouer(banc, 98);
    }
    expect(stacks(porteur(banc, c), 'empoisonne')).toBe(1);
  });

  it('Empoisonné : le Test prend la difficulté du poison et DR 1 retire deux pions avant de donner Exténué (LDB 16 l.70-78)', () => {
    const c = mk({ current: 8, endurance: 65, conditions: [{ id: 'empoisonne', value: 2, pionsLies: [{ rang: 1, difficulty: 'difficile' }, { rang: 2, difficulty: 'difficile' }] }] });
    const banc = decor([c]);
    avancer(banc);
    expect(porteur(banc, c).wounds.current).toBe(6);
    expect(testOuvert(banc, c, 'resistance')).toMatchObject({ difficulty: 'difficile', target: 25 });
    jouer(banc, 15);
    expect(stacks(porteur(banc, c), 'empoisonne')).toBe(0);
    expect(stacks(porteur(banc, c), 'extenue')).toBe(1);
  });

  it('un membre d’une compagnie que personne ne mène : les dés de la Blessure critique que son poison lui vaut tombent d’office, et le temps va à son terme (CRB 037 l.45 ; MyEdO/game#6612)', () => {
    const blesses = Array.from({ length: 12 }, (_, graine) => {
      const membre = mk({ id: 'membre', current: 1, endurance: 20, conditions: [{ id: 'empoisonne', value: 3 }] });
      const banc = ouvrirLeBanc({ graine: graine + 1, catalogue: catalogueDuJeu5e() });
      banc.setState({ party: [mk({ id: 'meneur' })] });
      const { candidats } = deuxCompagnies(banc.getState);
      banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === candidats ? { ...c, position: { lieu: lieuDeTest('ici') }, reserve: [{ heros: membre, lieu: null }] } : c)) }));
      const debut = banc.getState().gameTime;
      avancer(banc, 30);
      expect([banc.getState().pendingCascade, banc.getState().gameTime - debut], `graine ${graine + 1}`).toEqual([null, 30 * TIME_COST.combatRound]);
      return banc.getState().compagnies.find((c) => c.id === candidats)!.reserve[0].heros;
    });
    expect(blesses.some((h) => h.traumas?.some((sequelle) => sequelle.recoveryDays)), 'prémisse : une séquelle à échéance tirée').toBe(true);
  });

  it('Inconscient et Empoisonné : le Test de récupération est porté par le héros (LDB 16 l.76)', () => {
    const c = mk({ current: 8, conditions: [{ id: 'empoisonne', value: 1 }, { id: 'inconscient', value: 1 }] });
    const banc = decor([c]);
    avancer(banc);
    testOuvert(banc, c, 'resistance');
    jouer(banc, 5);
    expect(hasCondition(porteur(banc, c), 'empoisonne')).toBe(false);
    expect(hasCondition(porteur(banc, c), 'extenue')).toBe(true);
  });

  it.each([['échoué : il meurt', 98, true], ['réussi : il vit', 5, false]] as const)(
    'Inconscient et Empoisonné au cœur 4e : au bout de son Bonus d’Endurance en Rounds, un Test de Résistance à la Difficulté du poison, %s (LDB 16 l.74)', (_issue, de, meurt) => {
      const c = mk({ endurance: 35, conditions: [{ id: 'inconscient', value: 1 }] });
      poserLEtat(c, 'empoisonne', 1, catalogueDuBanc(), { auteur: null, pose: { difficulty: 'accessible' } });
      const banc = decor([c]);
      const testsDuRound = () => draineEtapes(banc.getState, 1, () => 98).length;
      avancer(banc);
      expect(testsDuRound()).toBe(1);
      expect(banc.getState().pendingCascade).toBeNull();
      avancer(banc);
      expect(testsDuRound()).toBe(1);
      expect(banc.getState().pendingCascade).toBeNull();
      avancer(banc);
      expect(testsDuRound()).toBe(1);
      expect(testOuvert(banc, c, 'resistance')).toMatchObject({ difficulty: 'accessible' });
      expect(porteur(banc, c).dead).toBeFalsy();
      jouer(banc, de);
      expect(!!porteur(banc, c).dead).toBe(meurt);
      expect(banc.getState().pendingCascade).toBeNull();
    });

  it('Empoisonné sans être Inconscient : aucun Test de mort au Round de son Bonus d’Endurance (LDB 16 l.74)', () => {
    const c = mk({ endurance: 35 });
    poserLEtat(c, 'empoisonne', 1, catalogueDuBanc(), { auteur: null });
    const banc = decor([c]);
    for (let round = 1; round <= 3; round++) {
      avancer(banc);
      testOuvert(banc, c, 'resistance');
      jouer(banc, 98);
      expect(banc.getState().pendingCascade).toBeNull();
    }
    expect(porteur(banc, c).dead).toBeFalsy();
  });

  it('Épaule luxée : le Sonné d’Aide Médicale n’ouvre aucun Test à l’horloge (LDB 18 l.120)', () => {
    const c = mk({ endurance: 90 });
    const banc = decor([c]);
    const get = banc.getState;
    const h = porteur(banc, c);
    const prerolled = resolveCritique('ldb', h, 'brasG', { forcedRoll: 77 });
    expect(prerolled.critique.rangee.id).toBe('epaule-luxee');
    applyCriticalToTarget(h, 'brasG', 0, [], banc.setState, { get, prerolled, suppressReveal: true });
    get().jetLancer('cascade', idDuTest(get()));
    get().jetImposerLeResultat('cascade', 1, idDuTest(get()));
    expect(testDeSceneOuvert(get())?.success).toBe(true);
    get().jetValider('cascade');

    const debut = get().gameTime;
    avancer(banc, 480);

    expect(get().gameTime).toBe(debut + 480 * TIME_COST.combatRound);
    expect(testDeSceneOuvert(get())).toBeNull();
    expect(get().pendingCascade).toBeNull();
    expect(porteur(banc, c).conditions).toContainEqual(expect.objectContaining({ id: 'sonne', value: 1, unlockBy: 'medicalAid' }));
    expect(sourcesDEtats(porteur(banc, c), get().catalogue).some((s) => s.key === 'cond:sonne'), 'le Sonné verrouillé n’offre aucun effet de fin de Round : son porteur ne retient pas les Rounds (MyEdO/game#7043)').toBe(false);
  });

  it('Brisé isolé : hors de vue sans dissimulation, Calme est Intermédiaire et vide Brisé avant Exténué (LDB 16 l.54-58)', () => {
    const c = mk({ conditions: [{ id: 'brise', value: 1 }] });
    const banc = decor([c]);
    avancer(banc);
    expect(testOuvert(banc, c, 'calme').difficulty).toBe('intermediaire');
    jouer(banc, 5);
    expect(stacks(porteur(banc, c), 'brise')).toBe(0);
    expect(stacks(porteur(banc, c), 'extenue')).toBe(1);
  });

  it('reprend après sérialisation, dans l’ordre des États et des porteurs, avant le Round suivant', () => {
    const a = mk({ id: 'Alma', current: 8, conditions: [{ id: 'empoisonne', value: 1 }, { id: 'brise', value: 1 }] });
    const b = mk({ id: 'Bruna', conditions: [{ id: 'brise', value: 1 }] });
    const banc = decor([a, b]);
    avancer(banc, 2);

    testOuvert(banc, a, 'resistance');
    expect(porteur(banc, a).wounds.current).toBe(7);
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(banc.getState().pendingCascade)) });
    jouer(banc, 98);
    expect(testOuvert(banc, a, 'calme').label).toBe('Récupération du Brisé');
    expect(porteur(banc, a).wounds.current).toBe(7);
    jouer(banc, 5);
    testOuvert(banc, b, 'calme');
    expect(stacks(porteur(banc, a), 'brise')).toBe(0);
    expect(stacks(porteur(banc, b), 'brise')).toBe(1);
    jouer(banc, 5);
    testOuvert(banc, a, 'resistance');
    expect(porteur(banc, a).wounds.current).toBe(6);
    expect(stacks(porteur(banc, b), 'brise')).toBe(0);
    jouer(banc, 5);
    expect(stacks(porteur(banc, a), 'empoisonne')).toBe(0);
    expect(porteur(banc, a).wounds.current).toBe(6);
  });

  it('le siège qui tient le héros reçoit la fenêtre d’entretien', () => {
    const c = mk({ conditions: [{ id: 'brise', value: 1 }] });
    const net = { ...initialNet(), mode: 'hote' as const, mySeat: 0, ownership: { [c.id]: 1 }, slots: [0, 1, 0, 0] };
    const banc = decor([c], { etat: { net } });
    avancer(banc);
    testOuvert(banc, c, 'calme');
    expect(modalOwnerOf(banc.getState())).toBe(c.id);
    expect(seatOwns(banc.getState(), 0, c.id)).toBe(false);
    expect(seatOwns(banc.getState(), 1, c.id)).toBe(true);
  });

  it('le changement de jour attend la résolution du Round et ne se rejoue pas', () => {
    const c = mk({ conditions: [{ id: 'empoisonne', value: 1 }] });
    const minuteAvant = MINUTES_PER_DAY - TIME_COST.combatRound;
    const banc = decor([c], { etat: { gameTime: minuteAvant, lastUpkeepDay: dayIndex(minuteAvant) } });
    avancer(banc);
    testOuvert(banc, c, 'resistance');
    expect(banc.getState().lastUpkeepDay).toBe(dayIndex(minuteAvant));
    jouer(banc, 5);
    expect(banc.getState().lastUpkeepDay).toBe(dayIndex(minuteAvant) + 1);
    draineEtapes(banc.getState, 10, () => 5);
    expect(banc.getState().lastUpkeepDay).toBe(dayIndex(minuteAvant) + 1);
  });

  it('sans État périodique ni 0 PB, le héros garde ses Blessures', () => {
    const c = mk({ current: 8 });
    const banc = decor([c]);
    avancer(banc, 10);
    expect(porteur(banc, c).wounds.current).toBe(8);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('Immunité (Feu) dispense de la boucle de dégâts périodiques (LDB 85 l.174)', () => {
    const immunise = () => Object.assign(mk({ id: 'Immune', conditions: [{ id: 'en-flammes', value: 1 }] }), { traits: [{ id: 'immunite', arg: 'feu' }] });
    const auRound = immunise();
    const sondeAuRound = espionneEffets(auRound, []);
    avancer(decor([auRound]), 2);
    const immune = immunise();
    const sonde = espionneEffets(immune, []);
    const banc = decor([immune]);
    avancer(banc, 480);
    expect(porteur(banc, immune).wounds.current).toBe(10);
    expect(sonde.lectures, 'aucune lecture par Round écoulé').toBe(sondeAuRound.lectures);

    const brule = mk({ id: 'Brûlé', conditions: [{ id: 'en-flammes', value: 1 }] });
    const sondeBrule = espionneEffets(brule, []);
    banc.setState({ party: [brule] });
    avancer(banc, 3);
    draineEtapes(banc.getState);
    expect(sondeBrule.lectures).toBeGreaterThan(sonde.lectures);
    expect(porteur(banc, brule).wounds.current).toBeLessThan(10);
  });

  it('la présence d’un Test d’État ne déclenche pas la dissipation d’un autre État sur un héros sans péril', () => {
    const c = mk({ conditions: [{ id: 'brise', value: 2 }, { id: 'aveugle', value: 1 }] });
    const banc = decor([c]);
    avancer(banc);
    testOuvert(banc, c, 'calme');
    jouer(banc, 5);
    expect(stacks(porteur(banc, c), 'aveugle')).toBe(1);
    expect(porteur(banc, c).wounds.current).toBe(10);
  });

  it('un effet en attente de prolongation reçoit son offre au premier Round écoulé, qui attend la réponse (LDB 47 l.309)', () => {
    const gele = { label: 'Bénédiction', bonus: 10, characteristic: 'capacite-de-combat', duration: { scale: 'rounds', left: 0 }, sourceSpellId: 'benediction-de-fixture', awaitingExtension: true } as const;
    const c = mk({ current: 8 });
    c.activeEffects = [{ ...gele }];
    const banc = decor([c]);
    const t0 = banc.getState().gameTime;
    avancer(banc, 480);
    const sequence = banc.getState().pendingCascade!;
    expect(sequence.participants[sequence.cursor]).toMatchObject({ kind: 'sortProlongeChoix', actorId: c.id });
    avanceEtapeCascade(banc.getState, undefined, () => 'non');
    expect(banc.getState().gameTime).toBe(t0 + 480 * TIME_COST.combatRound);
    expect(porteur(banc, c).activeEffects).toEqual([]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('un effet de 6 Rounds expire à l’horloge sans dissiper un Aveuglé sans rapport', () => {
    const c = mk({ conditions: [{ id: 'aveugle', value: 2 }] });
    c.activeEffects = [{ label: 'Bénédiction', bonus: 10, characteristic: 'capacite-de-combat', duration: { scale: 'rounds', left: 6 } }];
    const banc = decor([c]);
    avancer(banc, 6);
    expect(porteur(banc, c).activeEffects).toHaveLength(0);
    expect(banc.getState().journal.filter(estUneFinDEffet)).toEqual([FIN(c, 'Bénédiction')]);
    expect(stacks(porteur(banc, c), 'aveugle')).toBe(2);
  });

  it('tombe à 0 PB par poison, puis progresse vers l’Inconscience (LDB 18 l.15)', () => {
    const c = mk({ current: 2, conditions: [{ id: 'empoisonne', value: 1 }] });
    const banc = decor([c]);
    avancer(banc, 5);
    draineEtapes(banc.getState, 12, () => 98);
    expect(porteur(banc, c).wounds.current).toBe(0);
    expect(hasCondition(porteur(banc, c), 'a-terre')).toBe(true);
  });

  it('à 0 PB, l’Inconscient du seuil tombe une fois : une ligne, une réaction en 30 Rounds (LDB 18 l.15 ; LDB 16 l.115)', () => {
    const c = mk({ current: 0, endurance: 30 });
    const banc = decor([c]);
    const journal = capterLesEntrees(banc);
    const reactions: string[] = [];
    const precedent = setConditionGainedHook((porteurDeLEtat, id, faits) => {
      if (id === 'inconscient') reactions.push(porteurDeLEtat.id);
      precedent?.(porteurDeLEtat, id, faits);
    });
    try {
      avancer(banc, 30);
    } finally {
      setConditionGainedHook(precedent);
    }
    expect(faitsDe(journal).filter((f) => f.genre === 'etat' && f.id === 'inconscient')).toEqual([expect.objectContaining({ cible: c.id, valeur: 1 })]);
    expect(reactions).toEqual([c.id]);
    expect(stacks(porteur(banc, c), 'inconscient')).toBe(1);
  });

  it.each([1, 0])('hémorragie mortelle : à %s Point de Destin, la mort attend le choix du joueur, ou frappe (LDB 17 l.29)', (fate) => {
    const c = mk({ current: 3, conditions: [{ id: 'hemorragique', value: 3 }], fate });
    const banc = decor([c]);
    avancer(banc);
    jouer(banc, 1);
    const apres = porteur(banc, c);
    expect([Boolean(apres.dead), apres.mortEnSuspens?.cause.genre, apres.fate]).toEqual(fate ? [false, 'hemorragie', 1] : [true, undefined, 0]);
  });

  it('des Premiers Secours retirent Hémorragique, évitant la mort (LDB 09 l.261 ; LDB 16 l.107-109)', () => {
    const c = mk({ current: 3, conditions: [{ id: 'hemorragique', value: 3 }] });
    resolveSoinDEtat(c, 'hemorragique', 2, true, { test: 'guerison', bandages: false }, catalogueDuProcessus(), 0, auxDes(battleRng()), 0);
    const banc = decor([c], { graine: 7 });
    avancer(banc);
    expect(porteur(banc, c).dead).toBeFalsy();
    expect(porteur(banc, c).fate).toBe(0);
  });
});

/** Les porteurs d'un rejeu, et sa minute de départ (`gameTime`), le départ de la campagne par défaut. */
type PorteursDuRejeu = { party: Combatant[]; gardees?: Combatant[]; gameTime?: number };

/** #6400 : `minutes` d'un pas, puis minute par minute, chacune sur un banc neuf de même graine, chaque Test d'entretien
 *  réussi au d100 de 10. Rend, pour chaque rejeu, ce qui doit être égal (`egal` : porteurs du groupe et fiches gardées,
 *  journal capté, étapes drainées, réactions aux États, graine, heure) et le pas de chaque réaction (`pasDesReactions`). */
function deuxRejeux(catalogue: Catalogue, porteurs: (cat: Catalogue) => PorteursDuRejeu, minutes: number, de: (e: CascadeStep) => number) {
  const rejouer = (pas: number[]) => {
    const { party, gardees, gameTime } = porteurs(catalogue);
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true, catalogue, etat: { party, ...(gameTime === undefined ? {} : { gameTime }) } });
    if (gardees) garderLesFichesDesPnj(banc.getState, banc.setState, gardees, 'ailleurs');
    const journal = capterLesEntrees(banc);
    const etapes: string[] = [];
    const reactions: string[] = [];
    const pasDesReactions: number[] = [];
    let n = 0;
    const precedent = setConditionGainedHook((c, id, faits) => {
      reactions.push(`${c.id}:${id}`);
      pasDesReactions.push(n);
      precedent?.(c, id, faits);
    });
    try {
      for (const m of pas) {
        n += m;
        banc.getState().avancerLeTemps(m * TIME_COST.combatRound);
        etapes.push(...draineEtapes(banc.getState, 50, de).map((e) => e.kind));
      }
    } finally {
      setConditionGainedHook(precedent);
    }
    const s = banc.getState();
    const egal = structuredClone({ party: s.party, fichesDesPnj: s.fichesDesPnj, pnjsHeberges: s.pnjsHeberges, journal, etapes, reactions, graine: battleRng().graine(), gameTime: s.gameTime });
    return { egal, pasDesReactions };
  };
  return { dUnPas: rejouer([minutes]), parMinute: rejouer(Array.from({ length: minutes }, () => 1)) };
}

const aZero = (id = 'h1', endurance = 30) => mk({ id, current: 0, endurance });
const avec = (c: Combatant, changer: (c: Combatant) => void) => { changer(c); return c; };
const effetEnRounds = (left: number): ActiveEffect => ({ label: 'Bénédiction', bonus: 10, characteristic: 'capacite-de-combat', duration: { scale: 'rounds', left } });
const inconscientPorte = (id = 'h1') => mk({ id, current: 0, endurance: 30, conditions: [{ id: 'inconscient', value: 1 }] });

describe.each([
  ['ldb', () => catalogueDuBanc()],
  ['aa', () => catalogueDuBanc({ 'combat-aa-blessures': 'aa' })],
  ['crb', () => catalogueDuJeu5e()],
] as const)('#6400 — N minutes d’un pas valent N pas d’une minute (%s)', (regime, catalogueDuRegime) => {
  const oracle = (porteurs: (cat: Catalogue) => PorteursDuRejeu, minutes: number, de: (e: CascadeStep) => number = () => 10) => {
    const { dUnPas, parMinute } = deuxRejeux(catalogueDuRegime(), porteurs, minutes, de);
    expect(dUnPas.egal).toEqual(parMinute.egal);
    return { ...dUnPas.egal, pasDesReactions: parMinute.pasDesReactions };
  };
  const inconscients = (r: ReturnType<typeof oracle>) => faitsDe(r.journal).filter((f) => f.genre === 'etat' && f.id === 'inconscient');
  const jets = (r: ReturnType<typeof oracle>) => r.journal.filter((e) => e.sorte === 'jet');

  it.runIf(regime !== 'crb')('muet, la fenêtre franchit deux seuils : chaque État tombe à son Round, une ligne chacun (LDB 18 l.15)', () => {
    const r = oracle(() => ({ party: [aZero('be3', 30), aZero('be2', 20)] }), 10);
    expect(inconscients(r).map((f) => f.cible)).toEqual(['be2', 'be3']);
    expect(r.pasDesReactions).toEqual([3, 4]);
  });

  it.runIf(regime !== 'crb')('Inconscient durable porté avant le seuil : une réaction, au Round du franchissement seul (LDB 18 l.15 ; LDB 16 l.115)', () => {
    const r = oracle(() => ({ party: [inconscientPorte()] }), 8);
    expect(r.reactions).toEqual(['h1:inconscient']);
    expect(r.pasDesReactions).toEqual([4]);
  });

  it.runIf(regime !== 'crb')('la limite sous le compte, rien de porté : une pose au Round suivant, puis aucune (LDB 18 l.15)', () => {
    const r = oracle(() => ({ party: [avec(aZero(), (c) => { c.roundsAtZero = 5; })] }), 10);
    expect(inconscients(r)).toHaveLength(1);
    expect(r.pasDesReactions).toEqual([1]);
  });

  it('muet, État déjà porté, les 1 439 Rounds d’une journée, minuit non franchi (LDB 16 l.115 ; CRB 038 l.9)', () => {
    const r = oracle((cat) => ({ party: [inconscientPorte()], gameTime: dayIndex(campaignStart(cat)) * MINUTES_PER_DAY }), MINUTES_PER_DAY - 1);
    expect(stacks(r.party[0], 'inconscient')).toBe(1);
  });

  it('Hémorragique à 0 Blessure : rien n’est sauté, les dés tombent aux mêmes Rounds (LDB 16 l.105 ; AA 42 l.5-7 ; CRB 042 l.53-55)', () => {
    const r = oracle(() => ({ party: [mk({ current: 0, endurance: 30, fate: 3, conditions: [{ id: 'hemorragique', value: 1 }] }), mk({ id: 'debout' })] }), 10, (e) => (e.kind === 'agonie' ? 98 : 10));
    expect(jets(r).length + r.etapes.length).toBeGreaterThan(1);
  });

  it('critiques au-delà de la limite : la mort au même Round (LDB 18 l.34 ; CRB 038 l.92)', () => {
    const r = oracle((cat) => ({ party: [avec(mk({ current: regime === 'crb' ? 5 : 0, endurance: 30 }), (c) => {
      c.criticalWounds = 4;
      if (regime === 'crb') poserLEtat(c, 'inconscient', 1, cat, { auteur: 'source', pose: { causeDInconscience: 'attaque' } });
    })] }), 10);
    expect(r.party[0].dead).toBe(true);
  });

  it.runIf(regime === 'crb')('suffocation en cours (CRB 037 l.51)', () => {
    const r = oracle(() => ({ party: [avec(aZero(), (c) => {
      c.activeEffects = [{ label: 'Noyade', bonus: 0, duration: { scale: 'clock', until: Number.MAX_SAFE_INTEGER }, suffocates: true }];
    })] }), 10);
    expect(r.party[0].dead).toBe(true);
  });

  it.runIf(regime !== 'aa')('une durée en Rounds échoit dans la fenêtre (LDB 47 l.309)', () => {
    const r = oracle(() => ({ party: [avec(aZero(), (c) => { c.activeEffects = [effetEnRounds(6)]; })] }), 20);
    expect(r.party[0].activeEffects).toEqual([]);
  });

  it.runIf(regime !== 'aa')('une échéance d’horloge posée par un Round tombe dans la fenêtre, avant le seuil d’un autre porteur', () => {
    const r = oracle(() => ({ party: [aZero('be5', 50), avec(inconscientPorte(), (c) => {
      c.roundsAtZero = 10;
      c.activeEffects = [{ label: 'Chute', bonus: 0, duration: { scale: 'rounds', left: 2 }, opsPerRound: [{ op: 'condition', id: { id: 'a-terre' }, value: 1, durationMinutes: 1 }] }];
    })] }), 20);
    expect(r.party[1].activeEffects).toEqual([]);
    expect(hasCondition(r.party[1], 'a-terre')).toBe(false);
  });

  it('deux effets d’horloge finissent loin dans une journée, chacun à sa minute (LDB 46 l.96 ; CRB 070 l.27)', () => {
    const debut = dayIndex(campaignStart(catalogueDuRegime())) * MINUTES_PER_DAY;
    const quiFinit = (id: string, apres: number) => avec(inconscientPorte(id), (c) => {
      c.activeEffects = [{ label: 'Témoin', bonus: 0, duration: { scale: 'clock', until: debut + apres } }];
    });
    const r = oracle(() => ({ party: [quiFinit('tard', 900), quiFinit('tot', 431)], gameTime: debut }), 1000);
    expect(r.party.map((c) => c.activeEffects)).toEqual([[], []]);
    expect(faitsDe(r.journal).filter((f) => f.genre === 'effet').map((f) => f.cible)).toEqual(['tot', 'tard']);
  });

  it.runIf(regime !== 'aa')('deux porteurs, l’un muet, l’autre parle au Round 6 : même ordre des lignes', () => {
    const r = oracle(() => ({ party: [inconscientPorte('muet'), avec(aZero('parle', 50), (c) => { c.activeEffects = [effetEnRounds(6)]; })] }), 20);
    expect(r.party[1].activeEffects).toEqual([]);
  });

  it.runIf(regime !== 'aa')('un PNJ gardé à 0 Blessure, hébergé puis libéré (#5350)', () => {
    const pnj = combattantDeTest({ id: 'pnj', label: 'PNJ', camp: 'neutre', characteristics: { endurance: 30 }, wounds: blessuresDeBase(10, 0) });
    const r = oracle(() => ({ party: [], gardees: [structuredClone(pnj)] }), 20);
    expect(r.pnjsHeberges).toEqual([]);
    expect(r.fichesDesPnj.map((g) => g.fiche.roundsAtZero)).toEqual([regime === 'crb' ? undefined : 20]);
  });
});

describe.each(['4e', '5e'] as const)('l’État que seule la Prière lève, au cœur %s (LDB 40 l.59, l.69 ; CRB 065 l.46, l.56)', (coeur) => {
  /** Un prêtre sous la rangée de Colère atteinte au dé naturel `de` et à `peche` Points de Péché, ses ops posées comme au tirage. */
  function frappe(de: number, peche = 0) {
    const c = mk();
    c.skills = [{ id: 'priere', characteristic: 'sociabilite', advances: 30 }] as never;
    c.characteristics.sociabilite = 30;
    const banc = decor([c], coeur === '5e' ? { catalogue: catalogueDuJeu5e() } : {});
    const { catalogue, forgerUnId, gameTime } = banc.getState();
    const { tirage, ops } = tirerAuDe('colere', de, catalogue, { peche });
    const poser = (o: GameOp[]) => applyOps(porteur(banc, c), o, { idNeuf: forgerUnId, auteurId: null, source: miscastRowSource(tirage.rangee.id), now: gameTime, catalogue });
    poser(ops);
    const etat = (id: string) => porteur(banc, c).conditions.find((x) => x.id === id);
    const pions = (id: string) => stacks(porteur(banc, c), id);
    const prier = (difficulty: string, ecart: 'echec' | 'justeReussi') => {
      const e = testOuvert(banc, c, 'priere');
      expect(e.difficulty).toBe(difficulty);
      jouer(banc, ecart === 'echec' ? 96 : 60);
    };
    return { banc, c, rangee: tirage.rangee.id, etat, pions, prier, poser };
  }

  it('Frappé de cécité : 1 + DR Aveuglé par Prière réussie, l’À Terre ordinaire reste libre, l’effet cesse à zéro', () => {
    const { banc, c, rangee, etat, pions, prier } = frappe(46, 2); // 46 + 2 × 10
    expect(rangee).toBe('colere-frappe-de-cecite');
    expect(etat('aveugle')).toMatchObject({ value: 3, unlockBy: 'priere' });
    expect(etat('a-terre')?.unlockBy).toBeUndefined();
    avancer(banc, 5);
    prier('intermediaire', 'echec');
    expect(pions('aveugle')).toBe(3);
    prier('intermediaire', 'justeReussi'); // 0 DR
    expect(pions('aveugle')).toBe(2);
    prier('intermediaire', 'justeReussi');
    expect(pions('aveugle')).toBe(1);
    prier('intermediaire', 'justeReussi');
    expect(pions('aveugle')).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
    expect((porteur(banc, c).activeEffects ?? []).filter((e) => e.effectId === 'cecite-divine')).toEqual([]);
  });

  it('Prouvez votre dévotion : l’À Terre tient jusqu’à une Prière réussie, puis l’effet cesse', () => {
    const { banc, c, rangee, etat, pions, prier, poser } = frappe(16);
    expect(rangee).toBe('colere-prouvez-votre-devotion');
    poser([{ op: 'condition', id: { id: 'a-terre' }, value: 1 }]);
    expect(etat('a-terre'), 'un À Terre ordinaire ne lève pas le verrou').toMatchObject({ value: 1, unlockBy: 'priere' });
    poser([{ op: 'removeCondition', id: { id: 'a-terre' } }]);
    expect(pions('a-terre')).toBe(1);
    avancer(banc, 3);
    prier('accessible', 'echec');
    expect(pions('a-terre')).toBe(1);
    prier('accessible', 'justeReussi');
    expect(pions('a-terre')).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
    expect((porteur(banc, c).activeEffects ?? []).filter((e) => e.effectId === 'devotion-a-prouver')).toEqual([]);
  });

  it.each([[16, 'a-terre', 'devotion-a-prouver'], [46, 'aveugle', 'cecite-divine']] as const)('au dé %i, l’État %s ôté sans Prière : l’effet cesse sans Test', (de, id, effet) => {
    const { banc, c, pions } = frappe(de, de === 46 ? 2 : 0);
    const portes = () => (porteur(banc, c).activeEffects ?? []).filter((e) => e.effectId === effet).length;
    expect([pions(id) > 0, portes()]).toEqual([true, 1]);
    retirerLEtat(porteur(banc, c), id, 'tous', banc.getState().catalogue, undefined, 'verrouCompris');
    expect([pions(id), portes()]).toEqual([0, 1]);
    avancer(banc);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(portes()).toBe(0);
  });

  it('Prière interdite : aucun Test n’est demandé, l’État demeure ; l’interdiction finie, il se demande', () => {
    const { banc, pions, prier, poser } = frappe(16);
    poser([{ op: 'castPenalty', skill: { id: 'priere' }, blocked: true, rounds: 3 }]);
    avancer(banc, 2);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(pions('a-terre')).toBe(1);
    avancer(banc, 2);
    prier('accessible', 'justeReussi');
    expect(pions('a-terre')).toBe(0);
  });
});

it('à 0 Blessure, la Prière réussie lève le verrou du dieu, pas l’À Terre du corps (LDB 18 l.15 ; LDB 40 l.59)', () => {
  const c = mk({ current: 0 });
  c.skills = [{ id: 'priere', characteristic: 'sociabilite', advances: 30 }] as never;
  c.characteristics.sociabilite = 30;
  const banc = decor([c]);
  const { catalogue, forgerUnId, gameTime } = banc.getState();
  applyOps(porteur(banc, c), tirerAuDe('colere', 16, catalogue).ops, { idNeuf: forgerUnId, auteurId: null, source: miscastRowSource('colere-prouvez-votre-devotion'), now: gameTime, catalogue });
  avancer(banc);
  testOuvert(banc, c, 'priere');
  jouer(banc, 5);
  const etat = porteur(banc, c).conditions.find((x) => x.id === 'a-terre');
  expect(etat).toMatchObject({ value: 1 });
  expect(etat?.unlockBy).toBeUndefined();
  expect((porteur(banc, c).activeEffects ?? []).some((e) => e.effectId === 'devotion-a-prouver')).toBe(false);
});
