import { describe, it, expect, beforeEach } from 'vitest';
import { applyEffects, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { finalizePortArrivalTo, runSeaDay } from './voyageEnMer/journee';
import { portCareenVessel } from './voyageEnMer/chantier';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { attendreLEvenementDePort, tirerLEvenementDePort } from './evenementDePort.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes, membresHorsDifficulte, tomberLesDes } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { applierDe } from './cascade';
import { tableSpec } from './tableDEtape';
import { verserEnBourse } from './bourse.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { type ModificateurDuNavire, scoreDHumeur } from '../engine/seaVoyage';
import type { Jeu } from './etat';
import { fixtureText } from '../i18n/fixtureText';
import { type Flow } from '../engine/flowCore';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant, Difficulty } from '../engine/types';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe } from '../engine/moralDeTest.testkit';
import { issueDeTest } from '../engine/issueDeTest';
import { cibleBrute, evaluateTest } from '../engine/tests';
import { carte, etatFrais, get, poserLeBanc, poserLesEvenements, seaEvents, set } from '../navireFlow.testkit';

poserLeBanc();

const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } as Effect as never });

describe('runFlow — nœud `choice` (#1652 G1)', () => {
  beforeEach(etatFrais);

  const flux: Flow = {
    kind: 'sequence',
    etapes: [{ kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: drapeau('oui') }, { id: 'non', label: 'Non', flow: drapeau('non') }] }, drapeau('suite')],
  };

  it('ouvre une décision au meneur ; la suite attend la décision', () => {
    jouerFlowEntier(runFlow(get, set, flux, 'Décision'));
    const etape = get().pendingCascade?.participants[0];
    expect(etape?.kind).toBe('choixDeFlux');
    expect(etape?.actorId).toBe(get().party[0].id);
    expect(get().flags).toEqual({});
  });

  it.each([['oui', 'oui', 'non'], ['non', 'non', 'oui']])('« %s » joue sa branche, puis la suite du Flow', (cle, joue, ecarte) => {
    jouerFlowEntier(runFlow(get, set, flux, 'Décision'));
    avanceEtapeCascade(get, undefined, () => cle);
    expect(get().pendingCascade).toBeNull();
    expect(get().flags[joue]).toBe(true);
    expect(get().flags[ecarte]).toBeUndefined();
    expect(get().flags.suite).toBe(true);
  });

  it('un coût d’Avantage n’est pas offert hors combat (LDB 14 l.217) : la branche « non » se joue', () => {
    jouerFlowEntier(runFlow(get, set, { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', cout: { en: 'avantage', points: 1 }, flow: drapeau('oui') }, { id: 'non', label: 'Non', flow: drapeau('non') }] }, 'Décision'));
    expect(get().pendingCascade).toBeNull();
    expect(get().flags).toEqual({ non: true });
  });
});

describe('cible `navire` d’un EffectOp (#1652 G2 — MDG 79 l.5-46, l.63)', () => {
  beforeEach(etatFrais);

  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);

  it('l’op qui suit un Coup critique attend le dernier dé de sa file (#6389)', () => {
    applyEffects(get, set, [surLeNavire([
      { op: 'shipCritical', localisation: { id: 'coque' }, count: 2 },
      { op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta: { sign: -1, dice: { n: 0, sides: 10, plus: 3 } } },
    ])]);
    const moral = (): number => moralDe(get().vessel).score;
    const etapeAuCurseur = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
    const avantLeDe: [string, number][] = [];
    for (let etape = etapeAuCurseur(); etape; etape = etapeAuCurseur()) {
      if (etape.kind !== 'critique') avantLeDe.push([etape.kind, moral()]);
      avanceEtapeCascade(get, () => 3);
    }
    expect(avantLeDe, 'les deux dés de la coque, chacun suivi de celui de sa rangée, puis la sévérité du marin qu’ils blessent')
      .toEqual([['critiqueDeNavire', 75], ['deDuCritiqueDeNavire', 75], ['critiqueDeNavire', 75], ['deDuCritiqueDeNavire', 75], ['deviation', 75]]);
    expect(moral()).toBe(72);
    expect(get().vessel!.criticals).toHaveLength(2);
  });

  it('à quai : Blessures, Moral et Coup critique sur le navire de campagne, persistés sur `vessel`', () => {
    applyEffects(get, set, [surLeNavire([
      { op: 'wounds', amount: 5 },
      { op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta: { sign: -1, dice: { n: 0, sides: 10, plus: 3 } } },
      { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, dice: { n: 0, sides: 10, plus: 4 } } },
      { op: 'shipCritical', localisation: { id: 'coque' }, count: 1 },
    ])]);
    expect(jouerLaFile(get, { critique: 1 })).toEqual(['critiqueDeNavire']);
    const v = get().vessel!;
    expect(v.wounds!.max - v.wounds!.current).toBe(5);
    expect(moralDe(v).score).toBe(72);
    expect(scoreDHumeur(v.jauges, get().catalogue)).toBe(4);
    expect(v.criticals).toHaveLength(1);
  });

  it('en voyage : la coque de TRAJET subit, et `vessel.wounds` la suit', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])! });
    const avant = (get().travelPlan!.vehicle as Combatant).wounds.current;
    applyEffects(get, set, [surLeNavire([{ op: 'wounds', amount: 4 }])]);
    expect((get().travelPlan!.vehicle as Combatant).wounds.current).toBe(avant - 4);
    expect(get().vessel!.wounds!.current).toBe(avant - 4);
  });

  it('une table en ligne dont une rangée ne porte qu’un `delayed` d’op de navire se tire sur le navire, qui le programme (#5663)', () => {
    const manann = { op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, dice: { n: 0, sides: 10, plus: 4 } } };
    const avant = get().scheduledEffects.length;
    applyEffects(get, set, [surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'delayed', afterDays: 1, ops: [manann] }] }] }])]);
    tomberLesDes(get);
    expect(get().scheduledEffects.slice(avant).map(({ flow }) => flow)).toEqual([{ kind: 'effet', effet: expect.objectContaining({ type: 'ops', on: 'navire', ops: [manann] }) }]);
  });
});

describe('Présages divins : seul un Prêtre ou une Nonne de Manann prie (MDG 79 l.77, l.93)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const prier = (talents: Combatant['talents']): void => {
    const [h, ...reste] = get().party;
    set({ party: [{ ...h, skills: [...(h.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 20 }], talents: [...h.talents, ...talents] }, ...reste] });
  };
  const etapeDePriere = () => get().pendingCascade?.participants.find((s) => s.stake && 'key' in s.stake && s.stake.key?.kind === 'mer-priere-manann');

  it('albatros, sans Prêtre de Manann (Prière seule) : aucun Test, l’Humeur et le Moral tombent', () => {
    prier([]);
    jour('presage-divin-albatros');
    expect(etapeDePriere()).toBeUndefined();
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThan(0);
    expect(moralDe(get().vessel).score).toBeLessThan(75);
  });

  it('albatros, avec un Prêtre de Manann (Béni (Manann)) : le Test de Prière s’ouvre, rien n’est encore appliqué', () => {
    prier([{ talentId: 'beni', spec: 'manann', times: 1 }]);
    jour('presage-divin-albatros');
    expect(etapeDePriere()).toBeDefined();
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBe(0);
    expect(moralDe(get().vessel).score).toBe(75);
  });

  it('feu bleu, sans Prêtre de Manann : rien ne change', () => {
    prier([{ talentId: 'beni', spec: 'sigmar', times: 1 }]);
    jour('presage-divin-feu-bleu');
    expect(etapeDePriere()).toBeUndefined();
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBe(0);
    expect(moralDe(get().vessel).score).toBe(75);
  });

  it('la donnée porte la RAW : albatros −2d10 / −1d10, feu bleu +2d10 / +1d10, Prière Complexe', () => {
    const ops = (id: string) => JSON.stringify(seaEvents.boardEvents.entries.find((e) => e.id === id)?.consequence);
    expect(ops('presage-divin-albatros')).toContain('"difficulty":"complexe"');
    expect(ops('presage-divin-albatros')).toContain('{"op":"jauge","jauge":{"id":"humeur-de-manann"},"delta":{"sign":-1,"dice":{"n":2,"sides":10}}}');
    expect(ops('presage-divin-albatros')).toContain('{"op":"jauge","jauge":{"id":"moral-d-equipage"},"delta":{"sign":-1,"dice":{"n":1,"sides":10}}}');
    expect(ops('presage-divin-feu-bleu')).toContain('{"op":"jauge","jauge":{"id":"humeur-de-manann"},"delta":{"sign":1,"dice":{"n":2,"sides":10}}}');
    expect(ops('presage-divin-feu-bleu')).toContain('{"op":"jauge","jauge":{"id":"moral-d-equipage"},"delta":{"sign":1,"dice":{"n":1,"sides":10}}}');
  });
});

describe('Escale : l’événement de port se tire à l’accostage et survient à son heure (MDG 79 l.50, #7080)', () => {
  beforeEach(etatFrais);

  /** Chaque rangée de port ouvre le même choix. */
  const accoster = () => {
    const choix: Flow = { kind: 'choix', invite: 'Payer', options: [{ id: 'oui', label: 'Oui', flow: drapeau('paye') }, { id: 'non', label: 'Non' }] };
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id, label, desc, source }) => ({ min, max, id, label, desc, source, consequence: choix })));
    finalizePortArrivalTo(get, set, carte.places[1], true);
  };

  it('le groupe arrive au port, les 2d10 heures tirées ; l’événement survient à leur terme, pas une minute avant', () => {
    accoster();
    expect(draineEtapes(get, 200, (e) => (e.table ? 10 : 7)).map((e) => [e.kind, e.table ? tableSpec(e.table, get().catalogue) : e.de?.spec])).toEqual([
      ['mer-evenement-de-port', { n: 2, sides: 10 }], ['mer-evenement-de-port-duree', { n: 2, sides: 10 }],
    ]);
    expect(positionDuGroupe(get())?.lieu).toBe('B');
    expect(get().scheduledEffects).toEqual([{ executeAt: get().gameTime + 7 * 60, evenementDePort: { id: 'pas-d-evenement', placeId: 'B', relache: true } }]);
    get().avancerLeTemps(7 * 60 - 1);
    expect(get().pendingCascade).toBeNull();
    get().avancerLeTemps(1);
    expect(get().pendingCascade?.participants[0].kind).toBe('choixDeFlux');
    avanceEtapeCascade(get, undefined, () => 'oui');
    expect(get().flags.paye).toBe(true);
    expect(get().scheduledEffects).toEqual([]);
  });

  it('le navire reparti avant l’heure : l’événement de cette escale est sans objet', () => {
    accoster();
    tirerLEvenementDePort(get);
    const { escale: _quittee, ...enMer } = get().vessel!;
    set({ vessel: enMer });
    attendreLEvenementDePort(get);
    expect([get().pendingCascade, get().scheduledEffects]).toEqual([null, []]);
  });
});

describe('Navire et climat en grammaire (#1652 lot 2 — MDG 78-81)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const etape = (kind: string) => get().pendingCascade?.participants.find((s) => s.kind === kind);
  const ilYA = (jours: number) => get().gameTime + jours * MINUTES_PER_DAY;
  /** Remplace la `consequence` de la rangée de bord `id` (une durée constante rend l'échéance lisible). */
  const consequenceDeBord = (id: string, consequence: Flow) =>
    poserLesEvenements('boardEvents', seaEvents.boardEvents.entries.map((e) => (e.id === id ? { ...e, consequence } : e)));
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  /** Échéances d'horloge des effets actifs du héros. */
  const echeances = (h: Combatant): number[] => (h.activeEffects ?? []).flatMap((e) => (e.duration.scale === 'clock' ? [e.duration.until] : []));

  it('Ouragan : Test d’équipage d’Affaler Difficile (–20) ; raté, 3 Coups Critiques au Gréement (MDG 79 l.65-66)', () => {
    jour('ouragan');
    expect(etape('testDEquipage')?.label).toBe('Affaler les voiles');
    avanceEtapeCascade(get, () => 99);
    setDesFixes(true);
    expect(jouerLaFile(get, { critique: 2 })).toEqual(['critiqueDeNavire', 'critiqueDeNavire', 'critiqueDeNavire']);
    expect(get().vessel!.criticals).toHaveLength(3);
    expect(critiquesDeNavireDe(get().travelPlan!.sea!.lines), 'le relevé du jour les dit').toHaveLength(3);
  });

  it('Ouragan : chaque membre jette son Test individuel Difficile (–20), aucun DR plat sur le total (MDG 79 l.65 ; MDG 72 l.9)', () => {
    const ouragan = seaEvents.boardEvents.entries.find((e) => e.id === 'ouragan')!.consequence as Extract<Flow, { kind: 'test' }>;
    expect(ouragan.test).toMatchObject({ crewTestType: 'affaler', difficulty: 'difficile' });
    const testDEquipage = (difficulty: Difficulty) => {
      etatFrais();
      consequenceDeBord('ouragan', { ...ouragan, test: { ...ouragan.test, difficulty } } as Flow);
      jour('ouragan');
      return etape('testDEquipage')!;
    };
    const intermediaire = testDEquipage('intermediaire');
    const difficile = testDEquipage('difficile');
    expect(membresHorsDifficulte(difficile, 'difficile')).toEqual([]);
    expect(difficile.meta?.aggregateFlatDR).toBe(intermediaire.meta?.aggregateFlatDR);
  });

  it('Ouragan : l’équipage affale à temps, aucun Coup Critique (MDG 74 l.14-15)', () => {
    jour('ouragan');
    avanceEtapeCascade(get, () => 1);
    expect(get().vessel!.criticals ?? []).toHaveLength(0);
  });

  it('Ouragan sans équipage apte à tenter le Test : personne n’affale, les 3 Coups Critiques tombent (MDG 79 l.65-66 ; LDB 09 l.30)', () => {
    set({ party: get().party.map((h) => ({ ...h, outOfRencontre: true })) });
    jour('ouragan');
    expect(etape('testDEquipage')).toBeUndefined();
    expect(get().vessel!.criticals).toHaveLength(3);
  });

  describe('la branche d’un Test d’équipage lit l’issue de ce Test (#6204 ; MDG 72 l.9)', () => {
    const si = (condition: object, flag: string): Flow => ({ kind: 'si', condition, alors: drapeau(flag) }) as Flow;
    const lit = (nom: string): Flow => ({ kind: 'sequence', etapes: [
      drapeau(nom), si({ kind: 'maladresse' }, `${nom}-maladresse`), si({ kind: 'slThreshold', op: '<=', value: -4 }, `${nom}-dr`),
    ] });
    /** Joue le Test d'équipage de l'Ouragan puis `lit('suite')` sous un parent maladroit à DR −4, chaque marin au dé `de` ;
     *  rend les drapeaux levés. */
    function sousUnParentMaladroit(de: number, echec: Flow = lit('echec')): string[] {
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: plan });
      const { test } = seaEvents.boardEvents.entries.find((e) => e.id === 'ouragan')!.consequence as Extract<Flow, { kind: 'test' }>;
      const parent = issueDeTest(evaluateTest(66, cibleBrute({ roll: 66, target: 20 })), { requis: 0 }, get().catalogue);
      runFlow(get, set, { kind: 'sequence', etapes: [{ kind: 'test', test, reussite: lit('reussite'), echec }, lit('suite')] }, 'Parent', undefined, parent);
      while (get().pendingCascade) avanceEtapeCascade(get, () => de, () => 'oui');
      return Object.keys(get().flags).sort();
    }
    const SUITE = ['suite', 'suite-dr', 'suite-maladresse'];

    it('réussi, ou raté de loin sur des doubles : son total, jamais une Maladresse ; la suite garde le parent', () => {
      expect(sousUnParentMaladroit(1)).toEqual(['reussite', ...SUITE]);
      etatFrais();
      expect(sousUnParentMaladroit(99)).toEqual(['echec', 'echec-dr', ...SUITE]);
    });

    it('sans marin apte : échec à DR 0, sans Maladresse ; la suite garde le parent, même derrière un choix de la branche', () => {
      set({ party: get().party.map((h) => ({ ...h, outOfRencontre: true })) });
      expect(sousUnParentMaladroit(1)).toEqual(['echec', ...SUITE]);
      set({ flags: {} });
      expect(sousUnParentMaladroit(1, { kind: 'choix', invite: 'Tenir', options: [{ id: 'oui', label: 'Oui', flow: lit('echec') }, { id: 'non', label: 'Non' }] })).toEqual(['echec', ...SUITE]);
    });
  });

  it('Crabes boxeurs : M −1 et Man −1 DR jusqu’au carénage (MDG 79 l.72)', () => {
    jour('infestation-de-crabes-boxeurs');
    expect(get().vessel!.modificateurs).toEqual([expect.objectContaining({ m: -1, manDR: -1, jusqua: 'carenage' })]);
  });

  it('un modificateur `navireMod` du navire abaisse le M du jour à la Progression', () => {
    const progression = (modificateurs: ModificateurDuNavire[]): number | undefined => {
      etatFrais();
      set({ vessel: { ...get().vessel!, modificateurs } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])!;
      // Légère brise, vent arrière : aucun pourcentage de vent, le M du jour est le M de base.
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, vent: 'legere-brise' }, windFrom: 'ouest' } } });
      applierDe('equipage-progression')!(get, set, { id: 'p', kind: 'equipage-progression', label: fixtureText('Progression'), result: { roll: 0, target: 0, sl: drFixe(2), success: verdictFixe(true) } }, undefined, { steps: [], index: 0 });
      return get().travelPlan!.sea!.effMToday;
    };
    const sans = progression([]);
    expect(progression([{ label: 'Crabes', m: -1, jusqua: 'carenage' }])).toBe(sans! - 1);
    expect(progression([{ label: 'Détour', m: -2, jusqua: get().gameTime - 1 }])).toBe(sans);
  });

  it('le carénage lève les modificateurs « jusqu’au carénage », pas les autres (MDG 79 l.72)', () => {
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A'), modificateurs: [{ label: 'Crabes', m: -1, manDR: -1, jusqua: 'carenage' }, { label: 'Détour', m: -2, jusqua: ilYA(1) }] } });
    verserEnBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
    portCareenVessel(get, set);
    expect(get().vessel!.modificateurs).toEqual([expect.objectContaining({ label: 'Détour' })]);
  });

  it.each([
    ['oui', (v: NonNullable<Jeu['vessel']>, t0: number) => expect(v.modificateurs).toEqual([expect.objectContaining({ m: -2, jusqua: t0 + MINUTES_PER_DAY })])],
    ['non', (v: NonNullable<Jeu['vessel']>) => { expect(v.modificateurs ?? []).toEqual([]); expect(moralDe(v).score).toBeLessThan(75); }],
  ])('Vaisseau fantôme (littéralement), « %s » : changer de cap (M −2 un jour) ou perdre 2d10 Moral (MDG 74 l.56-57)', (cle, verifie) => {
    jour('vaisseau-fantome-litteralement');
    expect(etape('choixDeFlux')).toBeDefined();
    const t0 = get().gameTime;
    avanceEtapeCascade(get, undefined, () => cle);
    tomberLesDes(get);
    verifie(get().vessel!, t0);
  });

  it('Calme plat : la météo imposée tient au lendemain, puis expire (MDG 79 l.73)', () => {
    consequenceDeBord('calme-plat', surLeNavire([{ op: 'meteoImposee', jours: 3, meteo: { vent: { id: 'calme-plat' } } }]));
    jour('calme-plat');
    expect(get().vessel!.meteosImposees).toEqual([expect.objectContaining({ jusqua: ilYA(3), meteo: { vent: { id: 'calme-plat' } } })]);
    draineCascade(get);
    set({ pendingRest: null });
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.weather!.vent).toBe('calme-plat');
  });

  it('Rafale de Ghyran : +2 DR pendant 1d10 jours, échéance d’horloge sur chaque héros (MDG 75 l.10-11)', () => {
    const t0 = get().gameTime;
    jour('rafale-de-ghyran');
    for (const h of get().party) {
      const fins = echeances(h);
      expect(fins).toHaveLength(3);
      expect(new Set(fins).size).toBe(1);
      const jours = (fins[0] - t0) / MINUTES_PER_DAY;
      expect(Number.isInteger(jours) && jours >= 1 && jours <= 10).toBe(true);
    }
  });

  it('Chance du navigateur : seul le Capitaine gagne Chanceux, pour 1d10 jours (MDG 75 l.32-33)', () => {
    const [a, b, c] = get().party;
    set({ party: [a, { ...b, shipRole: 'capitaine' }, c] });
    const talentsAvant = get().party.map((h) => h.talents);
    jour('chance-du-navigateur');
    const chanceux = get().party.map((h) => (h.activeEffects ?? []).some((e) => e.grantedTalent?.talentId === 'chanceux' && e.duration.scale === 'clock'));
    expect(chanceux).toEqual([false, true, false]);
    expect(get().party.map((h) => h.talents)).toEqual(talentsAvant);
  });

  it('Chance du navigateur sans Capitaine : personne ne la reçoit, la feuille reste sans objet pour ce rôle', () => {
    jour('chance-du-navigateur');
    expect(get().party.some((h) => (h.activeEffects ?? []).some((e) => e.grantedTalent?.talentId === 'chanceux'))).toBe(false);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: expect.any(String), raison: { motif: 'roleSansTitulaire', role: 'capitaine' } }]);
  });
});
