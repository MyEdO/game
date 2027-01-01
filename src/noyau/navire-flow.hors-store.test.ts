import { sortirDeLaRencontre } from '../engine/conditions';
import { sansReperage } from '../engine/seaPerils.testkit';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { findSeaHazard } from '../engine/seaPerils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { candidatsDuTest, catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { emptyScene, heightAt } from './monde/scene';
import type { WorldMap } from './worldMap';
import { applyEffects, runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { continueSeaDayAfterCascade, finalizePortArrivalTo, runSeaDay } from './voyageEnMer/journee';
import { devisDAmelioration, installerLAmelioration, portCareenVessel } from './voyageEnMer/chantier';
import { reparerAuPort } from './voyageEnMer/reparationAuPort';
import { quitterLeLieu } from './lieuFlow';
import { navireVise, opsDeRetourDEquipage } from './navireOps';
import { reparationMaritime } from '../engine/seaNavigation';
import { jouerLaFile, subirLesCritiques } from './critiqueDeNavire.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { attendreLEvenementDePort, tirerLEvenementDePort, vivreLEscale } from './evenementDePort.testkit';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import {
  avanceEtapeCascade,
  draineCascade,
  draineEtapes,
  membresHorsDifficulte,
  poseLeMaximum,
  poseSurDeNonTombe,
  tomberLesDes,
  type PoseDe,
} from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { acheterAuMarche, validerLeLotDeDes } from './cargaison.testkit';
import { applierDe, tableSpec } from './cascade';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { daysPerYear, MINUTES_PER_DAY } from '../engine/clock';
import {
  modDeLaJauge,
  type ModificateurDuNavire,
  scoreDHumeur,
} from '../engine/seaVoyage';
import type { Jeu } from './etat';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { livreALaTable, rangeeAuTotal, rangeesDeVoyage } from '../engine/travelTables.testkit';
import { type Flow } from '../engine/flowCore';
import { lierLesTirages, tiragesDuFlow } from '../engine/tiragesDeFlow';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant, Difficulty } from '../engine/types';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { perdreUnMembreDuBord } from './shipCrew';
import { nombreDInscrits, posteDuMembre, shipboardSouls } from './registresDuBord';
import { t } from '../i18n';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDeCompte, entreeDeSansObjet } from '../engine/journal';
import { entreeDeFait, faitDAmelioration, faitDArgent, faitsDe, nomDeSource, type FaitApplique } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from '../data/schemas/grammaire/mecanique/regimes';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { BOURSE_TRAPPING_ID } from '../engine/bourse';
import { centiemesDuButin } from './navirePris';
import { checkBattleOver } from './combat/finDeCombat';
import { isInanimate } from '../engine/structures';
import { humanizeFlow } from './codex/mots/flux';
import { currentPort, devisDAchatEnPort, devisDAvitaillement, ouvrirLePort, recruterLEquipage, rolesRecrutables, vivresAchetables } from './portFlow';
import { chargeDuNavireDeCampagne, nomDuNavire } from './carriers';
import { rationsDuVivre, type QuantitesDeVivres } from '../engine/provisions';
import { lotsDeCale, quantitesDeCale } from '../engine/caleDeTest.testkit';
import { libelleEffet } from '../data/schemas/defs-scenes/effets';
import { setVesselSchema, adjustVesselSchema } from '../data/schemas/defs-scenes/effets-du-navire';
import { capEnCombat, provenanceDesNavires } from './planDeNavire';
import { pontPrincipal } from './voyageEnMer/bord';
import { auContact, footprintN, footprintTiles } from './monde/footprint';
import { inBattleId } from './monde/combatants';
import { NAVIRE_A_PORTE, navireAPorteDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { nomDe } from '../engine/nom';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe, livreAugmente, regle } from '../data/schemas/catalogue/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import { issueDeMarge, issueDeTest } from '../engine/issueDeTest';
import { cibleBrute, evaluateTest } from '../engine/tests';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';

/** Une op de navire ne s'exprime que dans la famille mécanique de scène. #5663 */
const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;

const DE_BORD = rangeesDeVoyage('bord', catalogueDuBanc());
const D_ESCALE = rangeesDeVoyage('escale', catalogueDuBanc());

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const poserLesEvenements = (table: 'bord' | 'escale', entries: NonNullable<Parameters<typeof livreALaTable>[2]['entries']>): void =>
  banc.recomposer(catalogueDeTest(livreALaTable(get().catalogue, table, { entries })));

const carte: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

function etatFrais(): void {
  seedBattleRng(1);
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelPlan: null, pendingCascade: null, suspendedCascades: [],
    flags: {}, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] },
  });
}

const FRAIS = 'nourriture-courses-journee', PRESERVEE = 'ration-nourriture-preservee', BISCUITS = 'ration-biscuits-de-mer';
const vivres = (v: Record<string, number>) => lotsDeCale(v, get().gameTime);
const commande = (v: Record<string, number>) => v as QuantitesDeVivres;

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
    const ops = (id: string) => JSON.stringify(DE_BORD.find((e) => e.id === id)?.consequence);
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
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id, label, desc }) => ({ min, max, id, label, desc, consequence: choix })));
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
    poserLesEvenements('bord', DE_BORD.map((e) => (e.id === id ? { ...e, consequence } : e)));
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  /** Échéances d'horloge des effets actifs du héros. */
  const echeances = (h: Combatant): number[] => (h.activeEffects ?? []).flatMap((e) => (e.duration.scale === 'clock' ? [e.duration.until] : []));

  it('Ouragan : Test d’équipage d’Affaler Difficile (–20) ; raté, 3 Coups Critiques au Gréement (MDG 79 l.59)', () => {
    jour('ouragan');
    expect(etape('testDEquipage')?.label).toBe('Affaler les voiles');
    avanceEtapeCascade(get, () => 99);
    setDesFixes(true);
    expect(jouerLaFile(get, { critique: 2 })).toEqual(['critiqueDeNavire', 'critiqueDeNavire', 'critiqueDeNavire']);
    expect(get().vessel!.criticals).toHaveLength(3);
    expect(critiquesDeNavireDe(get().travelPlan!.sea!.lines), 'le relevé du jour les dit').toHaveLength(3);
  });

  it('Ouragan : chaque membre jette son Test individuel Difficile (–20), aucun DR plat sur le total (MDG 79 l.59 ; MDG 72 l.9)', () => {
    const ouragan = DE_BORD.find((e) => e.id === 'ouragan')!.consequence as Extract<Flow, { kind: 'test' }>;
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

  it('Ouragan sans équipage apte à tenter le Test : personne n’affale, les 3 Coups Critiques tombent (MDG 79 l.59 ; LDB 09 l.30)', () => {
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
      const { test } = DE_BORD.find((e) => e.id === 'ouragan')!.consequence as Extract<Flow, { kind: 'test' }>;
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
    creditBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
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

  it('Rafale de Ghyran : +2 DR pendant 1d10 jours, échéance d’horloge sur chaque héros (MDG 79 l.84)', () => {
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

describe('Ressources de bord en grammaire (#1652 lot 3 — MDG 79)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string) => DE_BORD.find((e) => e.id === id)?.consequence;
  const consequenceDeBord = (id: string, c: Flow) =>
    poserLesEvenements('bord', DE_BORD.map((e) => (e.id === id ? { ...e, consequence: c } : e)));
  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  const ration = (uid: string) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid });
  const rations = (h: Combatant): number => (h.items ?? []).filter((it) => it.trappingId === 'ration').length;

  it('la donnée porte la RAW : débris 1d100, épave 2d100 sur décision ; pénurie la moitié ; manne 1d10 jours et +2d10 Moral', () => {
    const navire = (ops: unknown[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } });
    expect(consequence('debris-marins')).toEqual({ kind: 'choix', invite: 'Repêcher les caisses', options: [{ id: 'oui', label: 'Oui', flow: navire([{ op: 'cargaison', enc: { dice: { n: 1, sides: 100 } } }]) }, { id: 'non', label: 'Non' }] });
    expect(consequence('vaisseau-fantome-figurativement')).toEqual({ kind: 'choix', invite: 'Monter à bord', options: [{ id: 'oui', label: 'Oui', flow: navire([{ op: 'cargaison', enc: { dice: { n: 2, sides: 100 } } }]) }, { id: 'non', label: 'Non' }] });
    expect(consequence('penurie-de-nourriture')).toEqual(navire([{ op: 'provisions', gateesPct: 50 }]));
    expect(consequence('manne-de-manann')).toEqual(navire([
      { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: FRAIS } },
      { op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta: { sign: 1, dice: { n: 2, sides: 10 } } },
    ]));
  });

  it.each([['debris-marins'], ['vaisseau-fantome-figurativement']])('%s : repêcher charge une cargaison tirée, à son prix de base (MDG 79 l.83, MDG 79 l.89)', (id) => {
    const c = consequence(id) as Extract<Flow, { kind: 'choix' }>;
    consequenceDeBord(id, { ...c, options: c.options.map((o, i) => (i ? o : { ...o, flow: { kind: 'effet', effet: surLeNavire([{ op: 'cargaison', enc: 37 }]) as never } })) });
    jour(id);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'choixDeFlux')).toBe(true);
    expect(get().vessel!.cargo ?? []).toHaveLength(0);
    avanceEtapeCascade(get, undefined, () => 'oui');
    draineCascade(get);
    expect(get().vessel!.cargo).toEqual([expect.objectContaining({ enc: 37, basePriceGold: expect.any(Number) })]);
    expect(get().vessel!.cargo![0].basePriceGold).toBeGreaterThan(0);
  });

  it('débris marins : renoncer ne charge rien (« Si vous les repêchez », MDG 79 l.83)', () => {
    jour('debris-marins');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.cargo ?? []).toHaveLength(0);
  });

  it('pénurie de nourriture : la moitié des provisions à bord, chaque vivre de la cale ET les rations des héros, est gâtée, arrondie par vivre (MDG 74 l.39-40)', () => {
    const [a, b, c] = get().party;
    set({
      party: [{ ...a, items: [ration('r1'), ration('r2'), ration('r3'), ration('r4')] }, { ...b, items: [ration('r5'), ration('r6'), ration('r7')] }, { ...c, items: [] }],
      vessel: { ...get().vessel!, provisions: vivres({ [FRAIS]: 41, [PRESERVEE]: 7, [BISCUITS]: 1 }) },
    });
    const debut = get().journal.length;
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [FRAIS]: 21, [PRESERVEE]: 4, [BISCUITS]: 1 });
    expect(get().party.map(rations)).toEqual([2, 2, 0]);
    const coque = get().vessel!.uid;
    const vivre = (f: FaitApplique) => (f.genre === 'possession' && 'trapping' in f.objet ? f.objet.trapping : null);
    expect(faitsDe(get().journal.slice(debut)).flatMap((f) => (f.genre === 'possession' ? [[f.cible, vivre(f), f.valeur, f.total]] : [])),
      'un fait par héros, ses rations gâtées, puis un par vivre de la cale sur la coque, son reste compté')
      .toEqual([[a.id, expect.anything(), -2, undefined], [b.id, expect.anything(), -1, undefined], [coque, FRAIS, -20, 21], [coque, PRESERVEE, -3, 4]]);
  });

  it('pénurie de nourriture sans vivres d’équipage suivis : seules les rations des héros se gâtent', () => {
    const [a, ...reste] = get().party;
    set({ party: [{ ...a, items: [ration('r1'), ration('r2')] }, ...reste] });
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(get().vessel!.provisions).toBeUndefined();
    expect(rations(get().party[0])).toBe(1);
  });

  it('manne de Manann : de quoi nourrir l’équipage N jours en vivres frais, une ration par marin et par jour (MDG 79 l.95 ; MDG 76 l.5)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 5 }) } });
    const equipage = shipboardSouls(get()).crew;
    expect(equipage).toBeGreaterThan(0);
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', jours: 3, vivre: { id: FRAIS } }])]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 5, [FRAIS]: 3 * equipage });
  });

  it('manne de Manann jouée en mer : des vivres frais entrent en cale et le Moral monte (MDG 79 l.95)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({}) } });
    jour('manne-de-manann');
    const frais = rationsDuVivre(get().vessel!.provisions ?? [], FRAIS);
    expect(frais).toBeGreaterThan(0);
    expect(faitsDe(get().journal)).toContainEqual(expect.objectContaining({
      genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: frais, total: frais,
    }));
    expect(moralDe(get().vessel).score).toBeGreaterThan(75);
  });

  it('un vivre hors de la liste de la cale est refusé au parse, op comme effet de scène (MDG 76 l.11-18)', () => {
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 2, vivre: { id: FRAIS } }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 2, vivre: { id: 'tonneau-d-eau-douce' } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', rations: 2, vivre: { id: 'ration' } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', rations: 2 }, get().catalogue).success).toBe(false);
    for (const id of ['diligence', 'navire-inconnu']) {
      const r = parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id } }, get().catalogue);
      expect(r.error?.issues).toEqual([expect.objectContaining({
        path: ['navire', 'id'], message: expect.stringContaining('catalogue des navires'),
      })]);
    }
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 10 }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'tonneau-d-eau-douce' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'biscuits-de-mre' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: 'tonneau-d-eau-douce' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'ration' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 3, vivre: { id: 'nourriture-course-journee' } }, get().catalogue).success).toBe(false);
  });

  it('un effet de navire pose un vivre ET ses rations : l’un sans l’autre est refusé et nomme le champ manquant (MDG 76 l.11-18)', () => {
    const sansVivre = parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, provisions: 40 }, get().catalogue);
    expect(sansVivre.success).toBe(false);
    expect(sansVivre.error!.issues.map((i) => i.message).join(' ')).toContain('« vivre »');
    const sansRations = parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: FRAIS } }, get().catalogue);
    expect(sansRations.success).toBe(false);
    expect(sansRations.error!.issues.map((i) => i.message).join(' ')).toContain('« provisions »');
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', provisions: 3 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS } }, get().catalogue).success).toBe(false);
  });

  it('une op `provisions` hors de sa forme est refusée au parse, et `jours` sans `vivre` nomme le champ manquant', () => {
    const sansVivre = parserSousCatalogue(opDeScene, { op: 'provisions', jours: 3 }, get().catalogue);
    expect(sansVivre.success).toBe(false);
    expect(sansVivre.error!.issues.map((i) => i.message).join(' ')).toContain('« vivre »');
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', gateesPct: 50, vivre: { id: BISCUITS } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: BISCUITS }, provisions: 'dix' }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: BISCUITS }, provisions: { [BISCUITS]: 30 } }, get().catalogue).success).toBe(false);
  });

  it('les vivres posés par setVessel/adjustVessel sont des rations entières, jamais négatives (MDG 76 l.11-18)', () => {
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 0 }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: -5 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 2.5 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: FRAIS }, provisions: -1 }, get().catalogue).success).toBe(false);
  });

  it('setVessel pose un vivre, l’op `rations` en ajoute un autre, adjustVessel pose la valeur du seul vivre nommé', () => {
    applyEffects(get, set, [
      { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 40 } as never,
      { type: 'ops', on: 'navire', ops: [{ op: 'provisions', rations: 12, vivre: { id: FRAIS } }] } as never,
    ]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 40, [FRAIS]: 12 });
    const debut = get().journal.length;
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 3 } as never]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 40, [FRAIS]: 3 });
    expect(faitsDe(get().journal.slice(debut))).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -9, total: 3 })]);
  });

  it('setVessel au lieu portuaire du groupe pose le navire à quai : l’embauche y est acceptée (MDG 79 l.50)', () => {
    set({ vessel: null, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    applyEffects(get, set, [{ type: 'setVessel', navire: { id: 'cogue' } } as never]);
    expect(get().vessel!.escale).toBe('B');
    const role = rolesRecrutables()[0]!.id;
    recruterLEquipage(get, set, role);
    expect(get().vessel!.crew).toEqual([{ role: role, count: 1 }]);
  });

  it('setVessel hors d’un lieu portuaire pose le navire hors de tout quai (MDG 79 l.50)', () => {
    set({ vessel: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }) });
    applyEffects(get, set, [{ type: 'setVessel', navire: { id: 'cogue' } } as never]);
    expect(get().vessel).not.toHaveProperty('escale');
  });

  it('la pénurie gâte chaque vivre du lot le plus vieux au plus jeune (MDG 79 l.67)', () => {
    const now = get().gameTime;
    set({ vessel: { ...get().vessel!, provisions: [{ vivre: FRAIS, entre: now, rations: 10 }, { vivre: FRAIS, entre: now - 2 * MINUTES_PER_DAY, rations: 10 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: now, rations: 10 }]);
  });

  it('adjustVessel embarque l’écart daté de maintenant, sans rajeunir le vieux frais, et retire du plus vieux au plus jeune (MDG 76 l.5)', () => {
    const now = get().gameTime, vieux = now - 2 * MINUTES_PER_DAY;
    set({ vessel: { ...get().vessel!, provisions: [{ vivre: FRAIS, entre: vieux, rations: 10 }] } });
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 15 } as never]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: vieux, rations: 10 }, { vivre: FRAIS, entre: now, rations: 5 }]);
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 4 } as never]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: now, rations: 4 }]);
  });

  it('adjustVessel sur une cale non suivie active le suivi du vivre nommé', () => {
    expect(get().vessel!.provisions).toBeUndefined();
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: PRESERVEE }, provisions: 8 } as never]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 8 });
  });

  it('manne de Manann sans vivres d’équipage suivis : le journal le dit, le Moral monte quand même', () => {
    jour('manne-de-manann');
    expect(get().vessel!.provisions).toBeUndefined();
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'provisions', suivi: 'vivres' } });
    expect(moralDe(get().vessel).score).toBeGreaterThan(75);
  });
});

describe('Équipage recueilli et pertes au port (#1652 lot 3 — MDG 78-81, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string, table = DE_BORD) => table.find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  /** La cogue de départ (15 inscrits) moins `n` inscrits. */
  const perdus = (n: number) => set({ vessel: { ...get().vessel!, crew: n < 15 ? [{ role: 'mousse', count: 15 - n }] : [] } });
  const inscrits = () => nombreDInscrits(get().vessel!);
  /** La cale de la cogue à son plafond dur (Contenance 300 × 150 %). */
  const calePleine = () => set({ vessel: { ...get().vessel!, cargo: [{ uid: 'plein', cargoId: 'bois-mer', enc: 450, basePriceGold: 1 }] } });
  /** Lance le Test ouvert par le flux, en pose l'issue, puis le valide. */
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };

  it('Message dans une bouteille : secourir le naufragé, un marin de plus (MDG 79 l.81)', () => {
    perdus(3);
    jour('message-dans-une-bouteille');
    avanceEtapeCascade(get, undefined, () => 'oui');
    expect(inscrits()).toBe(13);
  });

  it('Message dans une bouteille : renoncer ne change rien', () => {
    perdus(3);
    jour('message-dans-une-bouteille');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(inscrits()).toBe(12);
  });

  it.each([
    { recrue: { role: { id: 'navigateur' } }, raison: { op: 'equipage', role: 'navigateur' } },
    { recrue: {}, raison: { op: 'equipage' } },
  ] as const)('un recueilli sans place à bord ni dans la cale avant son plafond dur n’embarque pas, et le journal le dit sans objet ($raison) (MDG 54 l.21, l.73-76)', ({ recrue, raison }) => {
    calePleine();
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, ...recrue, sansSolde: 'jusquAuPort' }])]);
    expect(inscrits()).toBe(15);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison }]);
  });

  it('au-delà de l’Équipage, les recueillis embarquent en surnombre jusqu’au plafond dur de la cale (MDG 54 l.21, l.73-76)', () => {
    // 3 héros et 15 inscrits occupent les 15 places et 18 Enc de cale ; 270 Enc de cargaison.
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'l', cargoId: 'bois-mer', enc: 270, basePriceGold: 1 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 3, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'mousse', count: 3 }]);
    expect(chargeDuNavireDeCampagne(get(), get().catalogue)).toBe(306);
  });

  it('recueil multiple : le registre reçoit seulement les marins qui ont pu embarquer, et le journal dit le reste sans objet (MDG 54 l.21, l.73-76)', () => {
    perdus(4); // 3 héros et 11 inscrits : une place d’Équipage, la cale à son plafond dur
    calePleine();
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 3, role: { id: 'navigateur' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel).toMatchObject({ crew: [{ role: 'mousse', count: 11 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] });
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'equipage', role: 'navigateur' } }]);
  });

  it('une perte d’équipage retire des marins à l’effectif', () => {
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: -2 }])]);
    expect(inscrits()).toBe(13);
  });

  it('une perte tirée entre deux postes : le dé du nombre, puis celui des postes, l’op suivante après eux (MDG 79 l.81, l.164 ; #7587)', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 3 }, { role: 'navigateur', count: 3 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: { times: { of: { dice: { n: 1, sides: 4 } }, facteur: -1 } } }, { op: 'equipage', delta: -1 }])]);
    expect(inscrits()).toBe(6);
    const faces = [2, 1, 4];
    expect(draineEtapes(get, 10, () => faces.shift()).map((e) => e.de?.spec)).toEqual([{ n: 1, sides: 4 }, { n: 1, sides: 6 }, { n: 1, sides: 4 }]);
    expect(get().vessel!.crew).toEqual([{ role: 'mousse', count: 2 }, { role: 'navigateur', count: 1 }]);
  });

  it('la perte des derniers marins vide les deux registres et annule la solde', () => {
    set({ vessel: { ...get().vessel!,
      crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: -3 }])]);
    expect(get().vessel).toMatchObject({ crew: [], recueillisSansSolde: [] });
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
  });

  it('un recueilli sans solde au rôle par défaut sert sans paie : la solde hebdomadaire ne bouge pas (MDG 79 l.85)', () => {
    perdus(5);
    const solde = weeklyCrewWageBrass(get().vessel!.crew);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 2, sansSolde: 'jusquAuPort' }])]);
    expect(inscrits()).toBe(12);
    expect(get().vessel!.recueillisSansSolde?.reduce((n, h) => n + h.count, 0)).toBe(2);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(solde);
  });

  it('une table d’ops de navire se tire à la portée du navire (MDG 79 l.85)', () => {
    perdus(5);
    applyEffects(get, set, [surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'equipage', delta: 2 }] }] }])]);
    tomberLesDes(get);
    expect(inscrits()).toBe(12);
  });

  it('Canot : le rescapé au rôle sert sans solde jusqu’au prochain port, puis rejoint l’équipage payé (MDG 79 l.85)', () => {
    perdus(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'navigateur' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'navigateur', count: 1 }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().vessel!.crew).toEqual([{ role: 'navigateur', count: 1 }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBeGreaterThan(0);
  });

  it('un recueilli à terme coexiste au même rôle avec un recueilli jusqu’au port : chacun garde son terme, l’accostage n’engage que le second (MDG 79 l.81, l.85)', () => {
    perdus(15);
    const jusqua = get().gameTime + daysPerYear(get().catalogue) * MINUTES_PER_DAY;
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: { ans: 1 } }])]);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 1, jusqua }, { role: 'vigie', count: 1 }]);
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel).toMatchObject({ crew: [{ role: 'vigie', count: 1 }], recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua }] });
  });

  it('au terme de son service sans solde, le recueilli rejoint l’équipage payé, et le journal le dit (MDG 79 l.81, l.85)', () => {
    perdus(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 2, role: { id: 'vigie' }, sansSolde: 3 }])]);
    get().avancerLHorloge(3 * MINUTES_PER_DAY - 1);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 2, jusqua: expect.any(Number) }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
    get().avancerLHorloge(1);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().vessel!.crew).toEqual([{ role: 'vigie', count: 2 }]);
    expect(faitsDe(get().journal)).toContainEqual(expect.objectContaining({ genre: 'equipage', raison: 'engage', valeur: 2 }));
  });

  it('la mort d’un recueilli à terme retire sa ligne, pas celle du recueilli jusqu’au port au même rôle (MDG 79 l.81, l.85)', () => {
    perdus(15);
    set({ vessel: { ...get().vessel!, recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 9 * MINUTES_PER_DAY }, { role: 'vigie', count: 2 }] } });
    const poste = posteDuMembre(get(), 0);
    expect(poste).toEqual({ role: 'vigie', registre: 'recueillisSansSolde', jusqua: 9 * MINUTES_PER_DAY });
    perdreUnMembreDuBord(get, set, poste);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 2 }]);
  });

  it('un recueilli à terme enlevé revient pour les jours qui lui restent (MDG 79 l.81, l.164)', () => {
    const avant = { recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 10 * MINUTES_PER_DAY }, { role: 'vigie', count: 1 }] };
    expect(opsDeRetourDEquipage(avant, { recueillisSansSolde: [] }, 2, 4 * MINUTES_PER_DAY, get().catalogue)).toEqual([
      { op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 6 },
      { op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 'jusquAuPort' },
    ]);
  });

  it('le codex dit le terme d’un service sans solde (MDG 79 l.81, l.85)', () => {
    const terme = (sansSolde: unknown) => humanizeFlow({ kind: 'effet', effet: surLeNavire([{ op: 'equipage', delta: 1, sansSolde }]) }, []);
    expect(terme('jusquAuPort')).toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.equipage.jusquAuPort') }));
    expect(terme({ ans: 1 })).toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.pendantJours', { n: daysPerYear(), compte: daysPerYear() }) }));
  });

  it('un recueilli racheté à 399 jours et 1 heure de son terme se lit pour 400 jours entiers (MDG 79 l.81, l.164)', () => {
    const avant = { recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 399 * MINUTES_PER_DAY + 60 }] };
    const retour = opsDeRetourDEquipage(avant, { recueillisSansSolde: [] }, 1, 0, get().catalogue);
    expect(humanizeFlow({ kind: 'effet', effet: surLeNavire(retour) }, []))
      .toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.pendantJours', { n: 400, compte: 400 }) }));
  });

  it('Passager clandestin repéré (Perception Complexe réussie) : le garder à bord l’engage (MDG 79 l.176)', () => {
    perdus(2);
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id, label, desc }) => ({ min, max, id, label, desc, consequence: consequence('passager-clandestin', D_ESCALE) })));
    vivreLEscale(get, set, carte.places[1]);
    joueLeTest(true);
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(inscrits()).toBe(14);
  });

  it('Passager clandestin non repéré : sa présence se découvre après 1d10 jours de voyage, et il rejoint l’équipage alors (MDG 79 l.176)', () => {
    perdus(2);
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id, label, desc }) => ({ min, max, id, label, desc, consequence: consequence('passager-clandestin', D_ESCALE) })));
    vivreLEscale(get, set, carte.places[1]);
    joueLeTest(false);
    tomberLesDes(get);
    expect(inscrits()).toBe(13);
    const [{ executeAt }] = get().scheduledEffects;
    const jours = (executeAt - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id, label, desc }) => ({ min, max, id, label, desc })));
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('B'), lieuDeTest('A'), carte.routes[0], { cadence: 'jourParJour' })! });
    get().avancerLHorloge(executeAt - get().gameTime - 1);
    expect(inscrits()).toBe(13);
    get().avancerLHorloge(1);
    draineCascade(get);
    expect(inscrits()).toBe(14);
    expect(get().journal.map((e) => texteRedige(e))).toContain('vous découvrez sa présence');
  });

  it('Gangs des quais : 2d10 Enc perdus au prochain déchargement, levés à l’accostage suivant (MDG 79 l.169)', () => {
    expect(consequence('gangs-des-quais', D_ESCALE)).toEqual({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'cargaison', perteAuDechargement: { dice: { n: 2, sides: 10 } } }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'cargaison', perteAuDechargement: 7 }])]);
    expect(get().vessel!.perteAuDechargement).toBe(7);
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id, label, desc }) => ({ min, max, id, label, desc })));
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel!.perteAuDechargement).toBeUndefined();
  });
});

describe('Périls et navires hostiles en grammaire (#1652 lot 4 — MDG 78-81, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  /** Un jour de traversée neuf où se joue `evenement` ; la conduite du jour précédent est abandonnée. */
  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ pendingCascade: null, travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string) => DE_BORD.find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const hail = () => get().pendingCascade?.participants.find((s) => s.kind === 'merPiratesSommation');
  const journal = () => get().journal.map((e) => texteRedige(e)).join('\n');

  it('la donnée porte la RAW : tourbillons, Rocher, équipages et grands canons, Vents favorables M +1, Marsouin 1d10 jours', () => {
    expect(consequence('maelstrom')).toEqual(surLeNavire([{ op: 'perilDeMer', tourbillon: { id: 'maelstrom' } }])); // MDG 79 l.57
    expect(consequence('puissant-vortex')).toEqual(surLeNavire([{ op: 'perilDeMer', tourbillon: { id: 'puissant-vortex' } }])); // MDG 79 l.60
    expect(consequence('langskip-skaeling')).toEqual(surLeNavire([{ op: 'navireHostile', navire: { id: 'langskip' }, crew: { id: 'humain', count: 45 } }])); // MDG 79 l.62
    expect(consequence('cogue-pirate')).toEqual(surLeNavire([{ // MDG 79 l.68
      op: 'navireHostile', navire: { id: 'cogue' }, crew: { id: 'humain', count: 25 }, chef: { id: 'jaego-roth' }, grandsCanons: 6, exigence: 'fouille',
      tributLivre: { // MDG 74 l.40, valeur maison
        kind: 'si', condition: { kind: 'regle', rule: { id: 'mer-moral-deplaisir-de-manann-au-tribut' }, value: true },
        alors: surLeNavire([{ op: 'jauge', jauge: { id: 'moral-d-equipage' }, facteur: { id: 'deplaisir-de-manann' } }]),
      },
    }]));
    expect(consequence('nemesis')).toBeUndefined(); // MDG 74 l.18-19 : rencontre de scénario
    expect(consequence('vents-favorables')).toEqual(surLeNavire([{ op: 'navireMod', m: 1, jusqua: 'evenementDeBord' }])); // MDG 75 l.27
    expect(consequence('marsouin-amical')).toEqual(surLeNavire([{ op: 'navireMod', evite: ['rocher', 'bas-fonds'], jusqua: { jours: { dice: { n: 1, sides: 10 } } } }])); // MDG 79 l.92
  });

  it('Vents favorables : M +1, levé au prochain événement de bord (MDG 79 l.91)', () => {
    jour('vents-favorables');
    expect(get().vessel!.modificateurs).toEqual([expect.objectContaining({ m: 1, jusqua: 'evenementDeBord' })]);
    jour('nemesis');
    expect(get().vessel!.modificateurs ?? []).toEqual([]);
  });

  it('Marsouin amical : la Collision soudaine (Rocher) est évitée pendant 1d10 jours, puis ne l’est plus (MDG 79 l.92, MDG 79 l.71)', () => {
    banc.recomposer(sansReperage(get().catalogue));
    jour('marsouin-amical');
    const [mod] = get().vessel!.modificateurs!;
    expect(mod).toMatchObject({ evite: ['rocher', 'bas-fonds'] });
    const pose = faitsDe(get().journal).find((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'navireMod');
    if (pose?.genre !== 'effet' || !('op' in pose) || pose.op.op !== 'navireMod' || typeof pose.op.jusqua !== 'object' || typeof pose.op.jusqua.jours !== 'number') {
      throw new Error('la pose du Marsouin dit ses jours tirés');
    }
    const { jours } = pose.op.jusqua;
    expect(pose).toMatchObject({ cible: get().vessel!.uid, valeur: 1, op: { evite: ['rocher', 'bas-fonds'] } });
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    expect(mod.jusqua).toBeGreaterThan(get().gameTime);
    expect(mod.jusqua).toBeLessThanOrEqual(get().gameTime + 10 * MINUTES_PER_DAY);
    const blessures = () => get().vessel!.wounds;
    const avant = blessures();
    jour('collision-soudaine');
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'perilDeMer', peril: 'rocher', evitePar: mod.label } });
    expect(blessures()).toBe(avant);
    set({ gameTime: (mod.jusqua as number) + 1 });
    jour('collision-soudaine');
    expect(blessures()).not.toBe(avant);
  });

  it('Marsouin amical : un péril qu’il ne nomme pas (Iceberg) n’est pas évité', () => {
    banc.recomposer(sansReperage(get().catalogue));
    jour('marsouin-amical');
    poserLesEvenements('bord', DE_BORD.map((e) => (e.id === 'collision-soudaine' ? { ...e, consequence: surLeNavire([{ op: 'perilDeMer', collision: { id: 'iceberg' } }]) } : e)));
    jour('collision-soudaine');
    expect(journal()).not.toContain('évité');
    expect(get().journal.some((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur < 0
      && e.source?.libelle === findSeaHazard('iceberg', get().catalogue)!.label)).toBe(true);
  });

  it.each([['maelstrom', 'maelstrom'], ['puissant-vortex', 'puissant-vortex']])('%s : la crise d’évasion du tourbillon s’ouvre (MDG 67 l.55-78)', (evenement, tourbillon) => {
    jour(evenement);
    expect(get().travelPlan!.sea!.crisis).toMatchObject({ kind: 'tourbillon', whirlpoolId: tourbillon, progress: 0 });
  });

  it('Cogue pirate : fuir, combattre ou se soumettre, fuir par défaut (MDG 79 l.68)', () => {
    jour('cogue-pirate');
    expect(hail()?.options?.map((o) => o.key)).toEqual(['fuir', 'combattre', 'soumettre']);
    expect(hail()?.defaultChoice).toBe('fuir');
  });

  it('Langskip skaeling : aucune extorsion, fuir ou combattre (MDG 79 l.62)', () => {
    jour('langskip-skaeling');
    expect(hail()?.options?.map((o) => o.key)).toEqual(['fuir', 'combattre']);
  });

  it('C17 — navire hostile moins nombreux et moins armé : il passe son chemin, une entrée sans objet à son nom (seuil `cible-vulnerable-pct`, maison ; #7051)', () => {
    const cat = get().catalogue;
    const hostile = { op: 'navireHostile', navire: { id: NAVIRE_A_PORTE }, crew: { id: BETE_DE_FIXTURE, count: 1 } };
    const langskip = { min: -200, max: -199, id: 'langskip-de-fixture', label: 'Langskip (fixture)', desc: 'Fixture.', consequence: surLeNavire([hostile]), source: { book: 'livre-de-base', page: 1 } };
    banc.recomposer(catalogueDeTest({
      ...livreALaTable(cat, 'bord', { entries: [...rangeesDeVoyage('bord', cat), langskip] }),
      'vehicles.json': [...cat['vehicles.json'], navireAPorteDuLivreDeTest()],
      'creatures.json': [...cat['creatures.json'], ...(LIVRE_DE_LA_BETE['creatures.json'] ?? [])],
      'planDeBestiaire.json': [...cat['planDeBestiaire.json'], ...(LIVRE_DE_LA_BETE['planDeBestiaire.json'] ?? [])],
    }));
    const j0 = get().journal.length;
    jour(langskip.id);
    expect(hail()).toBeUndefined();
    expect(get().journal.slice(j0).filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: 'Langskip (fixture)', raison: { op: 'navireHostile' } }]);
  });

  it('navire hostile mieux armé en grands canons : il attaque quel que soit l’effectif (Cogue, 6 grands canons)', () => {
    banc.recomposer(catalogueDuBanc({ 'cible-vulnerable-pct': 300 }));
    jour('cogue-pirate');
    expect(hail()).toBeDefined();
  });

  it('abordage : tout l’équipage RAW est en jeu, il monte par vagues de `abordage-taille-de-vague` à mesure que le pont se dégage (MDG 79 l.68)', () => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 4 }));
    jour('cogue-pirate');
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const coque = () => get().battle!.combatants.find((c) => c.id === 'enemy-enc-abordage-0')!;
    const vague = regle('abordage-taille-de-vague', get().catalogue);
    // 25 marins, Jaego Roth compris : 24 marins, dont une première vague à bord.
    expect(coque().reserveDAbordage).toEqual({ ref: 'humain', restant: 24 - vague, vague });
    const aBord = coque().crewIds!.length;
    for (const id of coque().crewIds!) {
      const c = get().battle!.combatants.find((x) => x.id === id);
      if (c) c.dead = true;
    }
    expect(checkBattleOver(get, set)).toBe(false);
    expect(coque().crewIds!.length).toBe(aBord + vague);
    expect(coque().reserveDAbordage!.restant).toBe(24 - 2 * vague);
    expect(coque().exitReason).toBeUndefined();
    const montes = coque().crewIds!.slice(aBord);
    expect(faitsDuJournal(get().battle!.log, 'presence').map((e) => e.fait), 'chaque marin monté, une fois')
      .toEqual(montes.map((cible) => ({ genre: 'presence', cible, camp: 'ennemis', raison: 'abordage', valeur: 1 })));
    expect(get().battle!.log).toContainEqual(expect.objectContaining({ entree: entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire: { id: coque().id, nom: nomDe(coque()) }, restant: 24 - 2 * vague }) }));
    for (const id of montes) sortirDeLaRencontre(get().battle!.combatants.find((x) => x.id === id)!, 'fuite', null, [], get().catalogue);
    checkBattleOver(get, set);
    expect(coque().reserveDAbordage!.restant, 'la bande en fuite n’envoie plus de vague').toBe(24 - 2 * vague);
  });

  it.each([['mousse', 0.6], ['navigateur', 1]] as const)('abordage repoussé jusqu’au dernier marin : le navire hostile est pris et suit le groupe, à qui un bord de %s laisse %f des Bourses prises (MDG 65 l.68 ; MDG 77 l.9)', (role, part) => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 12 }));
    jour('cogue-pirate');
    set({ vessel: { ...get().vessel!, crew: [{ role, count: 3 }] } });
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const avant = toBrass(partyMoneyTotal(get));
    for (let vague = 0; vague < 4 && !get().battle!.over; vague++) {
      for (const c of get().battle!.combatants) {
        if (c.camp !== 'ennemis' || c.id === 'enemy-enc-abordage-0') continue;
        c.dead = true;
        c.items = [{ ...itemFromTrappingById(BOURSE_TRAPPING_ID, idsDeTest)!, money: fromBrass(100) }];
      }
      checkBattleOver(get, set);
      draineCascade(get);
    }
    expect(get().battle!.over?.groupe).toBe('victoire');
    const vaincus = get().battle!.combatants.filter((c) => c.camp === 'ennemis' && c.dead && !c.exitReason).length;
    expect(vaincus, 'prémisse : des vaincus tombés à bord').toBeGreaterThan(0);
    const { battle, vessel, catalogue } = get(), sansCoque = { ...battle!, combatants: battle!.combatants.filter((c) => !isInanimate(c, catalogue)) };
    expect([battle!, sansCoque].map((b) => centiemesDuButin({ battle: b, vessel }, ['ennemis'], catalogue)), 'sans navire pris, rien').toEqual([Math.round(100 * (1 - part)), 0]);
    expect(toBrass(partyMoneyTotal(get)) - avant).toBe(Math.round(100 * vaincus * part));
    expect(toBrass(get().pendingVictory!.gold)).toBe(Math.round(100 * vaincus * part));
    expect(get().possessions).toMatchObject([{ nature: 'navire', vehicleId: 'cogue', prise: true, ownerId: get().party[0].id, location: { kind: 'avec-son-proprietaire' } }]);
  });

  it('abordage d’un navire à ponts : chaque vague monte sur les cases libres de ses ponts (#6523)', () => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 2, 'cible-vulnerable-pct': 300 }));
    const cat = get().catalogue;
    const hostile = { op: 'navireHostile', navire: { id: NAVIRE_A_PORTE }, crew: { id: BETE_DE_FIXTURE, count: 5 }, grandsCanons: 6, exigence: 'fouille' };
    const pirate = { min: -200, max: -199, id: 'pirate-a-ponts-de-fixture', label: 'Pirate à ponts de fixture', desc: 'Fixture.', consequence: surLeNavire([hostile]), source: { book: 'livre-de-base', page: 1 } };
    banc.recomposer(catalogueDeTest({
      ...livreALaTable(cat, 'bord', { entries: [...rangeesDeVoyage('bord', cat), pirate] }),
      'vehicles.json': [...cat['vehicles.json'], navireAPorteDuLivreDeTest()],
      ...livreAugmente(cat, LIVRE_DE_LA_BETE),
    }));
    jour(pirate.id);
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const coque = () => get().battle!.combatants.find((c) => c.id === 'enemy-enc-abordage-0')!;
    const surSesPonts = () => {
      const ponts = provenanceDesNavires(get().scene!, get().catalogue).cases;
      return coque().crewIds!.map((id) => get().battle!.combatants.find((c) => c.id === id)!).filter((c) => !c.dead)
        .map((c) => ponts.get(`${c.pos!.x},${c.pos!.y},${c.pos!.z ?? 0}`));
    };
    expect(surSesPonts()).toEqual(['enemy-enc-abordage-0', 'enemy-enc-abordage-0']);
    for (const id of coque().crewIds!) get().battle!.combatants.find((x) => x.id === id)!.dead = true;
    expect(checkBattleOver(get, set)).toBe(false);
    expect(surSesPonts()).toEqual(['enemy-enc-abordage-0', 'enemy-enc-abordage-0']);
  });
});

describe('Voyage rapide en grammaire (#1652 lot 5 — MDG 78 l.33-37, l.48-50)', () => {
  beforeEach(etatFrais);

  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  const opsDu = (id: string): GameOp[] => {
    const c = rangeesDeVoyage('rapide', catalogueDuBanc()).find((p) => p.id === id)!.consequence;
    return c ? (c as Extract<Flow, { kind: 'effet' }>).effet.ops as GameOp[] : [];
  };
  const partDesBlessures = (tranche: number, num: number) => ({ parTranche: tranche, of: num === 1 ? { blessuresMax: true } : { times: { of: { blessuresMax: true }, facteur: num } } });
  const pertes = (equipage: number, cargaison: number, coque: ReturnType<typeof partDesBlessures>, critiques: number) => [
    { op: 'equipage', perdusPct: equipage },
    { op: 'cargaison', perduePct: cargaison },
    { op: 'wounds', amount: coque, ignoreTB: true, ignoreAP: true },
    { op: 'shipCritical', localisation: 'aleatoire', count: critiques, equipageEpargne: true },
  ];

  it('la donnée porte la RAW : équipage, cargaison, Blessures et Critiques de chaque palier, l’équipage épargné par les Critiques', () => {
    expect(opsDu('desastreux')).toEqual(pertes(50, 75, partDesBlessures(4, 3), 3));
    expect(opsDu('ereintant')).toEqual(pertes(20, 50, partDesBlessures(2, 1), 2));
    expect(opsDu('difficile')).toEqual(pertes(10, 25, partDesBlessures(4, 1), 1));
    expect(opsDu('sans-encombre')).toEqual([{ op: 'cargaison', perduePct: 10 }]);
    expect(rangeesDeVoyage('rapide', catalogueDuBanc()).find((p) => p.id === 'parfait')!.consequence).toBeUndefined();
  });

  it('`equipage.perdusPct` : la part des PNJ à bord, arrondie', () => {
    expect(shipboardSouls(get()).crew).toBe(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', perdusPct: 20 }])]);
    expect(nombreDInscrits(get().vessel!)).toBe(12);
  });

  it('`cargaison.perduePct` : la part de l’Encombrement de la cale, répartie au fil des lots', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'a', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }, { uid: 'b', cargoId: 'bois-mer', enc: 20, basePriceGold: 1 }] } });
    const debut = get().journal.length;
    applyEffects(get, set, [surLeNavire([{ op: 'cargaison', perduePct: 25 }])]);
    expect(get().vessel!.cargo!.reduce((s, l) => s + l.enc, 0)).toBe(90);
    expect(faitsDe(get().journal.slice(debut))).toEqual([expect.objectContaining({
      genre: 'chargement', contenu: 'cargaison', cible: get().vessel!.uid, objet: expect.objectContaining({ id: 'bois-mer' }), valeur: -30, total: 90,
    })]);
  });

  it('`{blessuresMax}` : les Blessures maximales de la coque visée, 75 % arrondis à l’inférieur', () => {
    set({ vessel: { ...get().vessel!, wounds: { current: 50, max: 50 } } });
    applyEffects(get, set, [surLeNavire([{ op: 'wounds', amount: partDesBlessures(4, 3) }])]);
    expect(get().vessel!.wounds!.current).toBe(50 - 37);
  });

  it('`shipCritical.equipageEpargne` : le Critique tombe sans Dégâts à l’équipage exposé (MDG 78 l.48-50)', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])!, party: get().party.map((h, i) => (i === 0 ? { ...h, station: 'pont' } : h)) });
    expect(critiqueLu('navire', 'coque', 3).crewHit, 'prémisse : « Coque dégradée » frappe le pont').toBeDefined();
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'coque' }], equipageEpargne: true }, { critique: 3 });
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.criticals).toHaveLength(1);
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'coque' }] }, { critique: 3 });
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, 'le pont passe son Test').toBe('testDeclencheEnBande');
  });
});

describe('Bourse du groupe et valeurs liées (#1652 lot 6, MyEdO/game#5489 — MDG 79 l.164-166)', () => {
  beforeEach(etatFrais);

  const enSous = () => toBrass(partyMoneyTotal(get));
  const finance = (co: number) => creditBourse(get, set, get().party[0].id, { gold: co, silver: 0, brass: 0 });
  const surLeGroupe = (ops: unknown[]): Effect => ({ type: 'ops', on: 'groupe', ops } as never);
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const RIEN: Flow = { kind: 'sequence', etapes: [] };
  const prixAuGroupe = (brass: unknown) => ({ montant: { brass }, payeur: 'groupe' }) as Extract<Flow, { kind: 'choix' }>['options'][number]['price'];
  const test = (skill: string, difficulty: Difficulty, reussite: Flow, echec: Flow): Flow =>
    ({ kind: 'test', test: { skill: { id: skill }, difficulty }, reussite, echec } as never);
  const perdUnD10: Flow = surLeNavire([{ op: 'equipage', delta: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: -1 } } }]);
  const rendLesEnleves: Flow = surLeNavire([{ op: 'equipage', delta: { tire: 'enleves' } }]);
  /** Des marins enlevés (2d10, liés), à racheter (2d10 × 240 sc) ou libérer en douce. */
  const ENLEVEMENT: Flow = { kind: 'sequence', etapes: [
    surLeNavire([{ op: 'equipage', delta: { times: { of: { tire: 'enleves', de: { dice: { n: 2, sides: 10 } } }, facteur: -1 } } }]),
    { kind: 'choix', invite: 'Tenter de récupérer l’équipage enlevé', options: [{ id: 'oui', label: 'Oui', flow: test('ragot', 'intermediaire', { kind: 'choix', invite: 'Payer la rançon', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'rancon', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } }), flow: rendLesEnleves }, { id: 'non', label: 'Non', flow: { kind: 'choix', invite: 'Les libérer en douce', options: [{ id: 'oui', label: 'Oui', flow: test('discretion', 'complexe', rendLesEnleves, perdUnD10) }, { id: 'non', label: 'Non' }] } }] }, perdUnD10) }, { id: 'non', label: 'Non' }] },
  ] };
  /** Une bénédiction à 1d10 CO plus la Taille du navire en pistoles, sinon l'Humeur de Manann −4d10. */
  const BENEDICTION: Flow = { kind: 'choix', invite: 'Payer la bénédiction', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'benediction', de: { sum: [{ times: { of: { dice: { n: 1, sides: 10 } }, facteur: 240 } }, { times: { of: { tailleDuNavire: true }, facteur: 12 } }] } }), flow: RIEN }, { id: 'non', label: 'Non', flow: surLeNavire([{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: -1, dice: { n: 4, sides: 10 } } }]) }] };
  /** Des droits à 10 % de la valeur de la cargaison, sans tirage, sinon la cale saisie. */
  const DROITS: Flow = { kind: 'choix', invite: 'Payer les droits de douane', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ parTranche: 10, of: { valeurCargaison: true } }), flow: RIEN }, { id: 'non', label: 'Non', flow: surLeNavire([{ op: 'cargaison', perduePct: 100 }]) }] };
  /** Un pot-de-vin de 2d10 CO, offert à la Subornation réussie, sinon les droits. */
  const CONTROLE: Flow = test('subornation', 'difficile', { kind: 'choix', invite: 'Verser le pot-de-vin', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'potDeVin', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } }), flow: RIEN }, { id: 'non', label: 'Non', flow: DROITS }] }, DROITS);
  /** Accoste avec la seule rangée d'escale `consequence`, liée aux marins `liaisonEquipage`. */
  const escale = (consequence: Flow, liaisonEquipage?: string) => {
    poserLesEvenements('escale', [{ min: 1, max: 21, id: 'escale', label: 'Escale', desc: 'Escale.', source: { book: 'mer-des-griffes', page: 133 }, consequence, ...(liaisonEquipage ? { liaisonEquipage } : {}) }]);
    vivreLEscale(get, set, carte.places[1]);
  };
  const choixOuvert = () => get().pendingCascade?.participants.find((s) => s.kind === 'choixDeFlux' && s.chosen == null);
  const tranche = (invite: string, oui: boolean) => {
    expect(choixOuvert()?.label).toBe(invite);
    avanceEtapeCascade(get, undefined, () => (oui ? 'oui' : 'non'));
  };
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };
  /** Pose, dans l'ordre, les dés des valeurs liées que l'escale a ouverts à la porte (`valeurLieeDe`). */
  const valeurs = (...poses: number[]) =>
    expect(poses.map((v) => avanceEtapeCascade(get, poseSurDeNonTombe(v)))).toEqual(poses.map(() => 'valeurLieeDe'));
  const cale = (enc: number, basePriceGold: number) => set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc, basePriceGold }] } });
  const encEnCale = () => (get().vessel!.cargo ?? []).reduce((s, l) => s + l.enc, 0);

  it('une valeur liée se tire UNE fois : sa définition et ses relectures valent le même nombre', () => {
    const flow: Flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'n', de: { dice: { n: 2, sides: 10 } } } }] } as never },
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'n' } }] } as never },
    ] };
    let tirages = 0;
    expect(JSON.stringify(lierLesTirages(flow, () => { tirages++; return 7; }))).toBe(JSON.stringify({ kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: 7 }] } },
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: 7 }] } },
    ] }));
    expect(tirages).toBe(1);
    expect(() => tiragesDuFlow({ a: { tire: 'n', de: 1 }, b: { tire: 'n', de: 2 } })).toThrow(/deux fois/);
    expect(() => lierLesTirages({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'x' } }] } } as never, () => 0)).toThrow(/sans définition/);
  });

  it('`money.groupe` débite puis crédite la bourse du GROUPE, et le journal dit le mouvement', () => {
    const heros = get().party.map((h) => h.id);
    const mouvements = () => faitsDe(get().journal).flatMap((f) =>
      f.genre === 'argent' ? [{ cible: f.cible, valeur: f.valeur }] : []);
    finance(10);
    applyEffects(get, set, [surLeGroupe([{ op: 'money', montant: { brass: -480 }, groupe: true }])]);
    expect(enSous()).toBe(10 * 240 - 480);
    expect(mouvements()).toEqual([{ cible: heros[0], valeur: -480 }]);
    applyEffects(get, set, [surLeGroupe([{ op: 'money', montant: { brass: 240 }, groupe: true }])]);
    expect(enSous()).toBe(9 * 240);
    expect(mouvements()).toEqual([
      { cible: heros[0], valeur: -480 },
      ...heros.map((cible) => ({ cible, valeur: 80 })),
    ]);
  });

  it('`money.groupe` est inerte dans `applyOps` (la bourse du groupe se résout à la feuille d’Effet)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'money', montant: { brass: 240 }, groupe: true }], { idNeuf: idsDeTest } as never).map((e) => texteRedige(e))).toEqual([]);
  });

  it('un prix lié à la Taille du navire : payer débite 1d10 CO + 25 pistoles (cogue de 25 m, MDG 54 l.55), la branche « non » ne se joue pas', () => {
    finance(12);
    escale(BENEDICTION);
    valeurs(3);
    expect(choixOuvert()!.options!.map((o) => o.label)).toEqual([`Oui (${formatMoney(fromBrass(3 * 240 + 25 * 12))})`, 'Non']);
    tranche('Payer la bénédiction', true);
    expect([12 * 240 - enSous(), scoreDHumeur(get().vessel!.jauges, get().catalogue)]).toEqual([3 * 240 + 25 * 12, 0]);
  });

  it('refuser le prix joue la branche « non », la bourse reste', () => {
    finance(12);
    escale(BENEDICTION);
    valeurs(3);
    tranche('Payer la bénédiction', false);
    tomberLesDes(get);
    expect(enSous()).toBe(12 * 240);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThanOrEqual(-4);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeGreaterThanOrEqual(-40);
  });

  it('une bourse sous le prix (2 CO < 1 CO + 25 pistoles) n’offre pas de payer : la branche « non » se joue', () => {
    finance(2);
    escale(BENEDICTION);
    valeurs(1);
    expect(choixOuvert()).toBeUndefined();
    tomberLesDes(get);
    expect(enSous()).toBe(2 * 240);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThan(0);
  });

  it('la rançon payée ramène les MÊMES marins enlevés', () => {
    finance(30);
    const crew = [{ role: 'mousse', count: 14 }, { role: 'timonier', count: 1 }];
    set({ vessel: { ...get().vessel!, crew } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5);
    expect(avanceEtapeCascade(get), 'le dé des postes').toBe('effetDe');
    expect(nombreDInscrits(get().vessel!), 'les enlevés partent avant tout choix').toBe(15 - 5);
    expect(choixOuvert()).toBeUndefined();
    valeurs(4);
    set({ pendingCascade: JSON.parse(JSON.stringify(get().pendingCascade)) });
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Payer la rançon', true);
    expect([...get().vessel!.crew!].sort((a, b) => a.role.localeCompare(b.role))).toEqual(crew);
    expect(30 * 240 - enSous()).toBe(4 * 240);
  });

  it('une liaison inconnue est refusée avant de retirer l’équipage', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 10 }] } });
    const avant = get().vessel!;
    expect(() => escale(ENLEVEMENT, 'enlevés-introuvables')).toThrow(/enlevés-introuvables/);
    expect(get().vessel).toMatchObject({ crew: avant.crew });
    expect(get().pendingCascade).toBeNull();
  });

  /** 1d10 inscrits de plus perdus, bornés aux inscrits. */
  const unD10DePlus = (avant: number) => {
    tomberLesDes(get);
    const apres = nombreDInscrits(get().vessel!);
    expect(avant, 'prémisse : la cogue garde des marins à perdre').toBeGreaterThan(0);
    expect(apres).toBeLessThanOrEqual(avant - 1);
    expect(apres).toBeGreaterThanOrEqual(Math.max(0, avant - 10));
  };

  it('la rançon refusée, la Discrétion réussie les libère tous', () => {
    finance(30);
    const crew = [{ role: 'mousse', count: 1 }, { role: 'timonier', count: 1 }];
    set({ vessel: { ...get().vessel!, crew } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    expect(get().vessel!.crew).toEqual([]);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Payer la rançon', false);
    tranche('Les libérer en douce', true);
    joueLeTest(true);
    expect([nombreDInscrits(get().vessel!), enSous()]).toEqual([2, 30 * 240]);
    expect([...get().vessel!.crew!].sort((a, b) => a.role.localeCompare(b.role))).toEqual(crew);
  });

  it('la rançon hors de portée de la bourse offre d’emblée la branche « non », dont la Discrétion échouée coûte 1d10 marins de plus', () => {
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    const avant = nombreDInscrits(get().vessel!);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Les libérer en douce', true);
    joueLeTest(false);
    unD10DePlus(avant);
  });

  it('le Ragot échoué coûte 1d10 marins de plus', () => {
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    const avant = nombreDInscrits(get().vessel!);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(false);
    unD10DePlus(avant);
  });

  it('renoncer ne coûte que les enlevés', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 15 }] } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    tranche('Tenter de récupérer l’équipage enlevé', false);
    expect(nombreDInscrits(get().vessel!)).toBe(10);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe((15 - 5) * weeklyCrewWageBrass([{ role: 'mousse', count: 1 }]));
    expect(get().pendingCascade).toBeNull();
  });

  it('un prix sans tirage sur la valeur de la cargaison : 10 % de la cale, sans dé (MDG 79 l.166, MDG 81 l.128)', () => {
    finance(50);
    cale(10, 10); // 10 Enc à 10 CO l’Enc : 100 CO
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    expect(choixOuvert()!.options!.map((o) => o.label)).toEqual([`Oui (${formatMoney(fromBrass(10 * 240))})`, 'Non']);
    tranche('Payer les droits de douane', true);
    expect([enSous(), encEnCale()]).toEqual([(50 - 10) * 240, 10]);
  });

  it('refuser les droits, ou ne pas pouvoir les payer, fait saisir la cargaison', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    tranche('Payer les droits de douane', false);
    expect([encEnCale(), enSous()]).toEqual([0, 50 * 240]);

    etatFrais();
    finance(5);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    expect(choixOuvert()).toBeUndefined();
    expect(encEnCale()).toBe(0);
  });

  it('la Subornation réussie offre un pot-de-vin de 2d10 CO (posés à 2), la cargaison reste', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(true);
    tranche('Verser le pot-de-vin', true);
    expect([50 * 240 - enSous(), encEnCale()]).toEqual([2 * 240, 10]);
  });

  it('le pot-de-vin refusé, ou hors de portée de la bourse, laisse les droits', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(true);
    tranche('Verser le pot-de-vin', false);
    tranche('Payer les droits de douane', true);
    expect(enSous()).toBe((50 - 10) * 240);

    etatFrais();
    finance(12);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(15);
    joueLeTest(true);
    tranche('Payer les droits de douane', true);
    expect([enSous(), encEnCale()]).toEqual([(12 - 10) * 240, 10]);
  });
});

describe('Nœuds hors combat (#1652 lot 7 — MDG 79 l.65, l.69, l.75-77, l.93)', () => {
  beforeEach(etatFrais);
  afterEach(() => { vi.restoreAllMocks(); });

  const sansMarins = () => set({ vessel: { ...get().vessel!, crew: [] } });
  const consequence = (id: string): Flow => DE_BORD.find((e) => e.id === id)!.consequence!;
  const bandeDeContraction = () => get().pendingCascade?.participants.find((s) => s.kind === 'maladieDeFinDeCombat');
  const jour = (evenement: string): void => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  };

  it('Présage : le Test de Prière revient au Béni (Manann), même moins doué qu’un autre héros (MDG 79 l.77, l.93)', () => {
    const [h0, h1, ...reste] = get().party;
    set({ party: [
      { ...h0, skills: [...(h0.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 5 }], talents: [...h0.talents, { talentId: 'beni', spec: 'manann', times: 1 }] },
      { ...h1, skills: [...(h1.skills ?? []), { id: 'priere', characteristic: 'sociabilite', advances: 40 }] },
      ...reste,
    ] });
    jour('presage-divin-albatros');
    expect(testOuvert(get())?.actorId).toBe(h0.id);
    expect(candidatsDuTest(get()).map((c) => c.id)).toEqual([]);
  });

  it('la donnée réserve la Prière des deux Présages au Béni (Manann)', () => {
    for (const id of ['presage-divin-albatros', 'presage-divin-feu-bleu']) {
      expect(JSON.stringify(consequence(id))).toContain('"when":{"kind":"talent","id":"beni","spec":"manann"}');
    }
  });

  it('une exposition HORS combat ouvre tout de suite la bande de Contraction, et consomme le marqueur (LDB 20)', () => {
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: 'peste-noire' } }] } as never }, 'Puces'));
    const bande = bandeDeContraction();
    expect(bande?.meta).toEqual({ entry: 'contagion', disease: 'peste-noire' });
    expect(bande?.participants?.map((p) => [p.id, p.difficulty])).toEqual(get().party.map((h) => [h.id, 'accessible']));
    expect(get().party.every((h) => !h.diseaseExposure?.length)).toBe(true);
  });

  it('`membreAuHasard` : la feuille touche UN héros quand l’équipage PNJ est vide', () => {
    sansMarins();
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'membreAuHasard', ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] } as never }, 'Rats'));
    tomberLesDes(get);
    expect(bandeDeContraction()?.participants).toHaveLength(1);
  });

  const bandeDeLEquipage = () => get().pendingCascade?.participants.find((s) => s.kind === 'maladieDeLEquipage');
  const maladiesDeLEquipage = () => (get().vessel!.porteurDeLEquipage?.diseases ?? []).map((d) => d.id);
  /** Le membre du bord désigné par la plus haute face, le dernier inscrit s'il y en a, puis la table posée sur `face`. */
  const dernierPuis = (face: number): PoseDe => (e) => (e.kind === 'effetDe' && e.meta?.opsDeCle === 'membre' ? poseLeMaximum(e) : poseSurDeNonTombe(face)(e));
  const feuilleAuHasard = (ops: GameOp[], face: number, sl?: number) => {
    jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'ops', on: 'membreAuHasard', ops } as never }, 'Rats', undefined, sl === undefined ? undefined : issueDeMarge(sl)));
    tomberLesDes(get, dernierPuis(face));
  };
  /** La table de l'Infestation de rats géants : 30 % d'exposition à la fièvre du rongeur. MDG 79 l.65 */
  const fievreA30: GameOp = { op: 'rollTable', die: { n: 1, sides: 100 }, entries: [
    { min: 1, max: 30, ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] }, { min: 31, max: 100, ops: [] },
  ] };
  /** Le dé 1d10 + |DR négatif| (`drAjoute`) : 6 et plus expose. MSRC 55 l.27 */
  const parLeDRNegatif: GameOp = { op: 'rollTable', die: { n: 1, sides: 10 }, drAjoute: 'negatif', entries: [
    { min: 1, max: 5, ops: [] }, { min: 6, max: 99, ops: [{ op: 'exposeDisease', disease: { id: 'fievre-du-rongeur' } }] },
  ] };

  it('un marin tiré, dé 1-30 : la bande de l’équipage seul ; son échec lui donne la fièvre du rongeur (MDG 79 l.65)', () => {
    feuilleAuHasard([fievreA30], 30);
    const bande = bandeDeLEquipage();
    expect(bande?.meta).toEqual({ disease: 'fievre-du-rongeur' });
    expect(bande?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
    draineCascade(get, 20, (_e, rangee) => (rangee ? 100 : undefined));
    expect(maladiesDeLEquipage()).toEqual(['fievre-du-rongeur']);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('un marin tiré, dé 1-30 : sa réussite le laisse sain (MDG 79 l.65)', () => {
    feuilleAuHasard([fievreA30], 30);
    expect(bandeDeLEquipage()?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
    draineCascade(get, 20, (_e, rangee) => (rangee ? 1 : undefined));
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('un marin tiré, dé 31-100 : ni bande ni ligne « marin » (MDG 79 l.65)', () => {
    const avant = get().journal.length;
    feuilleAuHasard([fievreA30], 31);
    expect(get().pendingCascade).toBeNull();
    expect(get().journal.slice(avant).map((e) => e.sorte), 'ses deux dés, rien d’autre').toEqual(['dePose', 'dePose']);
  });

  it('aucune âme à bord : ni bande ni ligne « marin »', () => {
    set({ party: [] });
    sansMarins();
    const avant = get().journal.length;
    feuilleAuHasard([fievreA30], 30);
    expect(get().pendingCascade).toBeNull();
    expect(get().journal.map((e) => texteRedige(e)).slice(avant)).toEqual([]);
  });

  it('une table à `drAjoute` se lit pareil sur un héros et sur l’équipage (MSRC 55 l.27)', () => {
    set({ party: get().party.slice(0, 1) });
    sansMarins();
    feuilleAuHasard([parLeDRNegatif], 10, -5);
    expect(bandeDeContraction()?.participants?.map((p) => p.id)).toEqual([get().party[0].id]);
    etatFrais();
    set({ party: [] });
    feuilleAuHasard([parLeDRNegatif], 10, -5);
    expect(bandeDeLEquipage()?.participants?.map((p) => p.id)).toEqual([WORLD_STEP_OWNER]);
  });

  it('un marin tiré, `contractDisease` : l’équipage porte la maladie sans bande (`contractDisease`, #4448)', () => {
    applyEffects(get, set, [{ type: 'ops', on: 'membreAuHasard', ops: [{ op: 'contractDisease', disease: { id: 'fievre-du-rongeur' } }] } as never]);
    avanceEtapeCascade(get, poseLeMaximum);
    expect(maladiesDeLEquipage()).toEqual(['fievre-du-rongeur']);
    expect(get().pendingCascade!.participants.slice(1).map((e) => [e.kind, e.worldOwner]), 'son incubation se tire, sans Test').toEqual([['temps-de-maladie', true]]);
  });

  it('un marin tiré, `contractDisease` aux temps et à la contraction de l’op, comme un héros', () => {
    const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'days' as const });
    const fievre = { op: 'contractDisease' as const, disease: { id: 'fievre-du-rongeur' as const } };
    feuilleAuHasard([{ ...fievre, contraction: false }], 100);
    expect(maladiesDeLEquipage()).toEqual([]);
    feuilleAuHasard([{ ...fievre, incubation: jours(2), duration: jours(1) }], 100);
    expect(get().vessel!.porteurDeLEquipage!.diseases!.map((d) => [d.id, d.phase, d.minutesLeft, d.durationMinutes])).toEqual([['fievre-du-rongeur', 'incubation', 2 * MINUTES_PER_DAY, MINUTES_PER_DAY]]);
  });

  it('`maladie-mode` désactivée : l’équipage tiré n’est pas exposé (LDB 20 l.35)', () => {
    reglerLaPartie('maladie-mode', 'off');
    feuilleAuHasard([fievreA30], 30);
    expect(get().pendingCascade).toBeNull();
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('en bataille : la maladie tirée sur l’équipage se refuse, l’équipage reste sain', () => {
    const { vessel } = get();
    heroFaceAUnEnnemi(banc, testScene());
    set({ vessel });
    expect(get().battle).toBeTruthy();
    expect(() => feuilleAuHasard([fievreA30], 30)).toThrow(t('eff.maladieDeLEquipageEnCombat'));
    expect(maladiesDeLEquipage()).toEqual([]);
  });

  it('la bataille reportée, son issue encore à l’écran : la maladie de l’équipage se joue (MyEdO/game#4879)', () => {
    const { vessel } = get();
    heroFaceAUnEnnemi(banc, testScene());
    set({ vessel, battle: { ...get().battle!, over: { groupe: 'victoire' } } });
    expect(() => feuilleAuHasard([fievreA30], 30)).not.toThrow();
    expect(bandeDeLEquipage()).toBeDefined();
  });

  it('Infestations : la donnée porte la RAW (Complexe 25 DR / 3d10 Enc / 30 % ; Intermédiaire 10 DR / 1d10 Enc / 15 %)', () => {
    const geants = JSON.stringify(consequence('infestation-de-rats-geants'));
    expect(geants).toContain('"test":{"crewTestType":"extermination-nuisibles","difficulty":"complexe"},"drCible":25');
    expect(geants).toContain('{"op":"cargaison","perdueEnc":{"dice":{"n":3,"sides":10}}}');
    expect(geants).toContain('{"min":1,"max":30,"ops":[{"op":"exposeDisease","disease":{"id":"fievre-du-rongeur"}}]}');
    const rats = JSON.stringify(consequence('infestation-de-rats'));
    expect(rats).toContain('"test":{"crewTestType":"extermination-nuisibles","difficulty":"intermediaire"},"drCible":10');
    expect(rats).toContain('{"op":"cargaison","perdueEnc":{"dice":{"n":1,"sides":10}}}');
    expect(rats).toContain('{"min":1,"max":15,"ops":[{"op":"exposeDisease","disease":{"id":"fievre-du-rongeur"}}]}');
  });

  it('Extermination : chaque étape cumule ses DR jusqu’au total, et l’infestation tombe (MDG 73 l.43-49)', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    expect(get().vessel!.infestation?.drCible).toBe(10);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])! });
    const appliquer = (sl: number) => applierDe('equipage-extermination')!(get, set, { id: 'equipage-extermination', kind: 'equipage-extermination', label: fixtureText('extermination'), extendedDrTarget: get().vessel!.infestation!.drCible, result: { roll: 0, target: 0, sl, success: sl >= 0 } } as never, undefined, { steps: [], index: 0 });
    appliquer(6);
    expect(get().vessel!.infestation?.progres).toBe(6);
    appliquer(4);
    expect(get().vessel!.infestation).toBeUndefined();
  });

  it('nuit en mer : le Flow de nuit de l’infestation se joue', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc: 50, basePriceGold: 1 }] } });
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])! });
    continueSeaDayAfterCascade(get, set);
    tomberLesDes(get);
    expect((get().vessel!.cargo ?? []).reduce((n, l) => n + l.enc, 0)).toBeLessThan(50);
  });

  it('Infestation : chaque nuit, la cale perd 1d10 Enc', () => {
    jouerFlowEntier(runFlow(get, set, consequence('infestation-de-rats'), 'Infestation de rats'));
    const nuit = get().vessel!.infestation!.chaqueNuit;
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc: 50, basePriceGold: 1 }] } });
    jouerFlowEntier(runFlow(get, set, nuit, 'Infestation de rats'));
    tomberLesDes(get);
    const perdus = 50 - get().vessel!.cargo!.reduce((s, l) => s + l.enc, 0);
    expect(perdus).toBeGreaterThanOrEqual(1);
    expect(perdus).toBeLessThanOrEqual(10);
  });

  it('Vaisseau de pestiférés : l’abordage rapporte caisses, rations, eau et CO ; seul le volontaire est exposé (MDG 79 l.75)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({}), waterLitres: 0 } });
    const bourse0 = toBrass(partyMoneyTotal(get));
    jouerFlowEntier(runFlow(get, set, consequence('vaisseau-de-pestiferes'), 'Vaisseau de pestiférés'));
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    const v = get().vessel!;
    const caisses = (v.cargo ?? []).reduce((s, l) => s + l.enc, 0);
    expect(caisses).toBeGreaterThanOrEqual(2);
    expect(caisses).toBeLessThanOrEqual(20);
    expect(Object.keys(quantitesDeCale(v.provisions))).toEqual([BISCUITS]);
    expect(quantitesDeCale(v.provisions)[BISCUITS]).toBeGreaterThanOrEqual(1);
    expect(quantitesDeCale(v.provisions)[BISCUITS]).toBeLessThanOrEqual(100);
    expect(v.waterLitres! % 145).toBe(0);
    expect(v.waterLitres! / 145).toBeGreaterThanOrEqual(2);
    expect(v.waterLitres! / 145).toBeLessThanOrEqual(20);
    const co = (toBrass(partyMoneyTotal(get)) - bourse0) / 240;
    expect(Number.isInteger(co)).toBe(true);
    expect(co).toBeGreaterThanOrEqual(3);
    expect(co).toBeLessThanOrEqual(30);
    const [volontaire] = get().party;
    for (const h of get().party) {
      const etape = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      expect(etape.kind).toBe('volontaireDeFlux');
      expect(etape.actorId).toBe(h.id);
      expect(etape.defaultChoice).toBe('non');
      avanceEtapeCascade(get, undefined, () => (h.id === volontaire.id ? 'oui' : 'non'));
    }
    expect(get().pendingCascade!.participants.filter((s) => s.kind === 'maladieDeFinDeCombat').flatMap((s) => s.participants!.map((p) => p.id))).toEqual([volontaire.id]);
  });

  it('Vaisseau de pestiférés : sans abordage, rien ne change', () => {
    jouerFlowEntier(runFlow(get, set, consequence('vaisseau-de-pestiferes'), 'Vaisseau de pestiférés'));
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.cargo ?? []).toEqual([]);
    expect(get().pendingCascade).toBeNull();
  });
});

describe('Combat en mer à issue (#1652 lot 8 — MDG 79 l.56, l.58, l.66)', () => {
  beforeEach(etatFrais);

  const consequence = (id: string) => DE_BORD.find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const d = (n: number, sides: number) => ({ dice: { n, sides } });
  /** En mer, sur la route `r1` : la coque de campagne porte le pont. */
  const enMer = () => set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })! });
  const ennemis = () => get().battle!.combatants.filter((c) => c.camp === 'ennemis');
  const aDemi = (c: Combatant) => { c.wounds = { ...c.wounds, current: Math.floor(c.wounds.max / 2) }; };
  const retraits = () => faitsDuJournal(get().battle!.log, 'presence');

  it('la donnée porte la RAW : Triton et son issue au 1d10, les monstres du livre repoussés à la moitié de leurs Blessures', () => {
    const combat = (id: string, nombre = 1, extra: object = {}) => ({ op: 'combatEnMer', adversaire: { id, count: nombre, ...extra }, repousseAPct: 50 });
    expect(consequence('triton')).toEqual(surLeNavire([{ // MDG 79 l.56
      op: 'combatEnMer', adversaire: { id: 'triton', count: 1 },
      victoire: surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [
        { min: 1, max: 5, ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: 1, ...d(2, 10) } }] },
        { min: 6, max: 10, ops: [{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: -1, ...d(2, 10) } }] },
      ] }]),
    }]));
    expect(consequence('puissant-monstre-marin')).toEqual(surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [ // MDG 79 l.58
      { min: 1, max: 3, ops: [combat('hydre-d-os')] },
      { min: 4, max: 5, ops: [combat('sangsue-des-abysses')] },
      { min: 6, max: 9, ops: [combat('gargantuan')] },
      { min: 10, max: 10, ops: [combat('leviathan-noir')] },
    ] }]));
    expect(consequence('monstre-marin')).toEqual(surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [ // MDG 74 l.35-38
      { min: 1, max: 3, ops: [combat('kharibde')] },
      { min: 4, max: 5, ops: [combat('anguille-macheprise', 1, { optionals: [{ id: 'nuee' }] })] },
      { min: 6, max: 9, ops: [combat('syrene-bleue', 3)] },
      { min: 10, max: 10, ops: [combat('wyrm-des-mers')] },
    ] }]));
  });

  it('Triton : le combat s’ouvre sur le pont, la traversée s’interrompt (MDG 79 l.56)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'triton' } } });
    runSeaDay(get, set);
    expect(ennemis().map((c) => c.creatureId)).toEqual(['triton']);
    expect(get().battle!.victoryCondition).toBeUndefined();
    expect(get().travelPlan!.interrupted).toBe(true);
  });

  it('la scène de combat générée contient le pont entier de la caraque, le groupe sur son pont principal et Triton dans l’eau à le toucher (#3994, #3835, #5155)', () => {
    set((etat) => ({ vessel: { ...etat.vessel!, vehicleId: 'caraque' } }));
    enMer();
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    const etat = get();
    const scene = etat.scene!;
    const coque = etat.battle!.combatants.find((c) => c.creatureId === 'caraque')!;
    const triton = ennemis()[0];
    expect(capEnCombat(etat, coque.id)).toBe('E');
    const { flottaison, cases } = provenanceDesNavires(scene);
    expect(flottaison.size).toBe(90);
    const rangs = [...flottaison.keys()].map((c) => c.split(',').map(Number));
    expect(rangs.every(([x, y]) => x > 0 && y > 0 && x < scene.dimensions.w - 1 && y < scene.dimensions.h - 1)).toBe(true);
    const pont = new Set(pontPrincipal(scene, coque.id, etat.catalogue).map((c) => `${c.x},${c.y},${c.z}`));
    for (const h of etat.party) { const { x, y, z } = inBattleId(etat.battle, h.id)!.pos!; expect(pont.has(`${x},${y},${z ?? 0}`), nomDe(h)).toBe(true); }
    expect(footprintTiles(triton.pos!, footprintN(triton)).some((c) => cases.has(`${c.x},${c.y},0`)), 'Triton hors de la coque').toBe(false);
    expect([...pont].some((c) => { const [x, y, z] = c.split(',').map(Number); return auContact(scene, triton, { ...inBattleId(etat.battle, etat.party[0].id)!, pos: { x, y, z, h: heightAt(scene, x, y, z) } }); })).toBe(true);
  });

  it('Triton vaincu : 1d10, l’Humeur de Manann gagne ou perd 2d10 (MDG 79 l.56)', () => {
    enMer();
    const avant = scoreDHumeur(get().vessel?.jauges, get().catalogue);
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    draineEtapes(get);
    for (const c of ennemis()) c.dead = true;
    expect(checkBattleOver(get, set)).toBe(true);
    draineCascade(get);
    expect(get().battle!.over?.groupe).toBe('victoire');
    const apres = scoreDHumeur(get().vessel!.jauges, get().catalogue);
    const ecart = Math.abs(apres - avant);
    expect(ecart).toBeGreaterThanOrEqual(2);
    expect(ecart).toBeLessThanOrEqual(20);
    expect(faitsDe(get().journal).filter((f) => f.genre === 'jauge')).toEqual([expect.objectContaining({ jauge: { id: 'humeur-de-manann', nom: 'Humeur de Manann' }, valeur: apres - avant, total: apres })]);
  });

  it('Triton non vaincu (défaite) : les personnes du groupe à terre, la coque à flot, l’Humeur ne bouge pas', () => {
    enMer();
    const avant = scoreDHumeur(get().vessel?.jauges, get().catalogue);
    jouerFlowEntier(runFlow(get, set, consequence('triton')!, 'Triton !'));
    expect(get().battle!.combatants.some((x) => x.camp === 'groupe' && isInanimate(x)), 'prémisse : la coque du groupe').toBe(true);
    const tomber = () => { for (const c of get().battle!.combatants.filter((x) => x.camp === 'groupe' && !isInanimate(x))) c.dead = true; };
    tomber();
    while (!checkBattleOver(get, set)) tomber();
    expect(get().battle!.over?.groupe).toBe('defaite');
    expect(scoreDHumeur(get().vessel?.jauges, get().catalogue)).toBe(avant);
  });

  it('3 syrènes bleues : chacune est repoussée à la moitié de ses Blessures, la victoire vient quand aucune ne reste (MDG 79 l.66)', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'syrene-bleue', count: 3 }, repousseAPct: 50 }]), 'Monstre marin'));
    draineEtapes(get);
    const [a, b, c] = ennemis();
    expect([a, b, c].map((x) => x.creatureId)).toEqual(['syrene-bleue', 'syrene-bleue', 'syrene-bleue']);
    aDemi(a);
    expect(checkBattleOver(get, set)).toBe(false);
    expect(a.outOfRencontre).toBe(true);
    expect(a.exitReason).toBe('repousse');
    expect(b.outOfRencontre).toBeFalsy();
    expect(retraits()).toEqual([{ kind: 'detail', fait: { genre: 'presence', cible: a.id, camp: 'ennemis', raison: 'repousse', valeur: -1 } }]);
    aDemi(b);
    c.dead = true;
    expect(checkBattleOver(get, set)).toBe(true);
    draineCascade(get);
    expect(get().battle!.over?.groupe).toBe('victoire');
  });

  it('une créature au-dessus de la moitié de ses Blessures reste au combat', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 }, repousseAPct: 50 }]), 'Monstre marin'));
    const [k] = ennemis();
    k.wounds = { ...k.wounds, current: Math.floor(k.wounds.max / 2) + 1 };
    expect(checkBattleOver(get, set)).toBe(false);
    expect(k.outOfRencontre).toBeFalsy();
  });

  it('nuée d’anguilles mâcheprises : le Trait facultatif Nuée est posé (MDG 79 l.66 ; MDG 84 l.31)', () => {
    enMer();
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'anguille-macheprise', count: 1, optionals: [{ id: 'nuee' }] } }]), 'Monstre marin'));
    const [anguille] = ennemis();
    expect(anguille.traits?.some((x) => x.id === 'nuee')).toBe(true);
  });

  it('sans navire de campagne en mer, aucun combat ne s’ouvre et la conséquence perdue se dit, navire absent', () => {
    jouerFlowEntier(runFlow(get, set, surLeNavire([{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 } }]), 'Monstre marin'));
    expect(get().battle).toBeNull();
    expect(get().journal).toContainEqual({ sorte: 'consequencePerdue', source: { libelle: 'Monstre marin' }, absent: 'navire' });
  });

  /** MUTATION : inverser `absent` (`adjustVessel`, `effets/`) — l'entrée attendue manque. */
  it('un ajustement du navire sans navire de campagne : la conséquence perdue se dit, navire absent (#4574)', () => {
    set({ vessel: null, journal: [] });
    applyEffects(get, set, [{ type: 'adjustVessel', morale: 5 }]);
    expect(get().journal).toEqual([{ sorte: 'consequencePerdue', source: { libelle: libelleEffet('adjustVessel') }, absent: 'navire' }]);
  });

  it('la fiche Codex dit le combat, le repli et la suite de la victoire', () => {
    const triton = humanizeFlow(consequence('triton')!, []);
    expect(triton).toContain(t('codex.op.combatEnMer', { nombre: 1, adversaire: 'Triton' }));
    expect(triton).toContain(t('codex.op.combatEnMer.victoire', { victoire: '' }).trim());
    const monstre = humanizeFlow(consequence('monstre-marin')!, []);
    expect(monstre).toContain(t('codex.op.combatEnMer.repousse', { pct: 50, compte: 1 }));
    expect(monstre).toContain('Nuée');
  });

  it('`combatEnMer` est inerte dans `applyOps` (op de navire)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'combatEnMer', adversaire: { id: 'kharibde', count: 1 } }], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
  });
});

describe('Événements laissés au MJ et marché du port (#1652 lot 9 — MDG 79, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  const deuxPorts: WorldMap = {
    ...carte,
    places: [
      { ...carte.places[0], port: { taille: 2, richesse: 2, production: ['poisson-sale'] } },
      { ...carte.places[1], port: { taille: 3, richesse: 3, production: ['bois-mer', 'commerce-mer'], surplus: { vin: 1 } } },
    ],
  };
  const deBord = (id: string) => DE_BORD.find((e) => e.id === id)!;
  const dEscale = (id: string) => D_ESCALE.find((e) => e.id === id)!;
  /** La table de port du livre, chaque rangée sous la conséquence de l'évènement `id` (aucune sous `null`). */
  const poserLaTableDePort = (id: string | null) => {
    const c = id ? dEscale(id).consequence : undefined;
    poserLesEvenements('escale', D_ESCALE.map(({ min, max, id: rangee, label, desc }) => ({ min, max, id: rangee, label, desc, ...(c ? { consequence: c } : {}) })));
  };
  /** Accoste à Erengrad, le groupe parti de son lieu (`quitterLeLieu`), avec la seule rangée `id` à l'escale. */
  const escale = (id: string | null) => {
    poserLaTableDePort(id);
    set(quitterLeLieu(get()));
    vivreLEscale(get, set, deuxPorts.places[1]);
  };
  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };
  const profil = () => currentPort(get)!.port;
  const ici = (id: string) => deuxPorts.places.find((p) => p.id === id)!;
  beforeEach(() => set({ worldMap: deuxPorts }));

  it('aucune rangée ne porte plus de genre ni de paramètres', () => {
    for (const e of [...DE_BORD, ...D_ESCALE]) expect(Object.keys(e), e.id).not.toContain('kind');
    for (const e of [...DE_BORD, ...D_ESCALE]) expect(Object.keys(e), e.id).not.toContain('params');
  });

  it('Culte de la personnalité : l’allégeance du zélote se tire au d10 et se raconte (MDG 79 l.64)', () => {
    for (const graine of [1, 2, 3]) {
      seedBattleRng(graine);
      set({ journal: [] });
      jour('culte-de-la-personnalite');
      draineCascade(get);
      const j = get().journal.map((e) => texteRedige(e)).join('\n');
      expect(['millénarisme', 'contrebande', 'Stromfels', 'Tzeentch'].some((mot) => j.includes(mot)), j).toBe(true);
    }
  });

  it('Culte de la personnalité : le nombre d’initiés rassemblés se tire au second d10 et s’annonce (MDG 79 l.64)', () => {
    for (const graine of [1, 2, 3]) {
      seedBattleRng(graine);
      set({ journal: [] });
      jour('culte-de-la-personnalite');
      draineCascade(get);
      const annonces = get().journal.flatMap((e) => (e.sorte === 'narration' && e.nombre !== undefined ? [e] : []));
      expect(annonces.map((e) => e.texte), get().journal.map((e) => texteRedige(e)).join('\n')).toEqual(["combien d'initiés sensibles à ses paroles il a rassemblés"]);
      expect(annonces[0].nombre).toBeGreaterThanOrEqual(1);
      expect(annonces[0].nombre).toBeLessThanOrEqual(10);
    }
  });

  it.each([['la-tache-noire', D_ESCALE]] as const)(
    '%s se raconte sans conséquence (omission dite au raw.manifest)', (id, table) => {
      expect(table.find((e) => e.id === id)!.consequence).toBeUndefined();
    });

  /** C3 (#7079) — MUTATIONS : rétablir la ligne du tirage avant la fiche, désigner l'évènement sous une autre catégorie que
   *  `effectTableRows`, ou sous un autre évènement que celui tiré (voyageEnMer/escale.ts, `jouerLEvenementDePort`). */
  it.each([1, 9])('l’évènement de port tiré (d10 à %i) ouvre l’escale par sa fiche, sa prose lue au Codex (#4574)', (d10) => {
    poserLaTableDePort(null);
    const { catalogue, vessel } = get();
    const tire = rangeeAuTotal('escale', 2 * d10 + modDeLaJauge('escale', vessel?.jauges, catalogue), catalogue);
    finalizePortArrivalTo(get, set, deuxPorts.places[1], true);
    tirerLEvenementDePort(get, 2 * d10);
    const n = get().journal.length;
    attendreLEvenementDePort(get);
    expect(get().journal.slice(n)[0], 'l’escale s’ouvre sur la fiche de l’évènement tiré').toEqual({ sorte: 'donnee', cible: { category: 'effectTableRows', id: tire }, detail: { nature: 'prose' } });
  });

  it('Offre de mission : accepter le colis le destine à un autre port, et 200 CO tombent à la bourse du groupe à l’accostage là-bas, pas ailleurs (MDG 79 l.179)', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'oui');
    expect(get().vessel!.commissions).toEqual([{ label: expect.any(String), placeId: 'A', brass: 200 * 240 }]);
    expect(faitsDe(get().journal).filter((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'commission')).toEqual([expect.objectContaining({
      cible: get().vessel!.uid, valeur: 1, op: expect.objectContaining({ montant: { brass: 200 * 240 } }), lieu: { id: 'A', nom: deuxPorts.places[0].label },
    })]);
    const avant = toBrass(partyMoneyTotal(get));
    escale(null);
    expect(toBrass(partyMoneyTotal(get))).toBe(avant);
    expect(get().vessel!.commissions).toHaveLength(1);
    finalizePortArrivalTo(get, set, deuxPorts.places[0], true);
    expect(toBrass(partyMoneyTotal(get))).toBe(avant + 200 * 240);
    expect(get().vessel!.commissions).toBeUndefined();
  });

  /** MUTATION : livrer la commission sans son port (`accosterLeNavire`, voyageEnMer/escale.ts). I-L6.1 (#6869) */
  it('C10-d — la commission livrée se lève sur la coque avec son port, puis l’argent de chaque héros crédité par tête (MDG 79 l.179)', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'oui');
    const [{ label }] = get().vessel!.commissions!;
    escale(null);
    const n = get().journal.length;
    finalizePortArrivalTo(get, set, deuxPorts.places[0], true);
    const coque = navireVise(get())!.coque;
    const source = { libelle: fixtureText(label) };
    const part = (200 * 240) / 3;
    expect(get().journal.slice(n).filter((e) => e.sorte === 'fait' && (e.fait.genre === 'effet' || e.fait.genre === 'argent'))).toEqual([
      entreeDeFait(coque, { genre: 'effet', cible: coque.id, camp: 'groupe', op: { op: 'commission', montant: { brass: 200 * 240 } }, valeur: -1, lieu: { id: 'A', nom: deuxPorts.places[0].label } }, source),
      ...get().party.map((h) => entreeDeFait(h, faitDArgent(h, part), source)),
    ]);
  });

  it('Offre de mission : refuser le colis ne pose aucune commission', () => {
    escale('offre-de-mission');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.commissions).toBeUndefined();
  });

  /** La réparation au port de `manquantes` Blessures sur 50, dés posés par `poser` : ses étapes jouées et son solde. */
  const reparer = (manquantes: number, poser: PoseDe) => {
    set({ vessel: { ...get().vessel!, wounds: { current: 50 - manquantes, max: 50 } } });
    creditBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
    const avant = { bourse: toBrass(partyMoneyTotal(get)), temps: get().gameTime, journal: get().journal.length };
    reparerAuPort(get, set);
    const etapes = draineEtapes(get, 40, poser).filter((st) => st.kind.startsWith(TEST));
    return { etapes, paye: avant.bourse - toBrass(partyMoneyTotal(get)), duree: get().gameTime - avant.temps, entrees: get().journal.slice(avant.journal) };
  };
  const travaux = (entrees: Jeu['journal']) => entrees.flatMap((e) => (e.sorte === 'compte' ? [e.compte] : []));
  const [TEST, BLESSURES, DUREE] = ['mer-reparation-au-port', 'mer-reparation-au-port-blessures', 'mer-reparation-au-port-duree'];

  it('Réparation au port : le constructeur local teste à `constructeurLocal` jusqu’à la coque pleine, un Test raté ne restaure rien ; les heures de tous ses Tests se tirent à la fin (MDG 69 l.7)', () => {
    escale(null);
    const jets = [99, 1, 1];
    const { etapes, paye, duree, entrees } = reparer(12, (st) => (st.kind === TEST ? jets.shift() : st.kind === BLESSURES ? 6 : 17));
    expect(etapes.map((st) => st.kind)).toEqual([TEST, TEST, BLESSURES, TEST, BLESSURES, DUREE]);
    expect(etapes.every((st) => st.worldOwner), 'tout tombe au monde : aucun héros ne jette').toBe(true);
    expect(new Set(etapes.map((st) => st.id)).size, 'chaque étape a son adresse').toBe(6);
    expect(etapes.filter((st) => st.kind === TEST).map((st) => st.target)).toEqual(Array(3).fill(reparationMaritime(get().catalogue).constructeurLocal));
    const { testHours: { dice } } = reparationMaritime(get().catalogue);
    expect(etapes[5].de?.spec, 'trois Tests').toEqual({ ...dice, n: 3 * dice.n });
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    expect(paye).toBe(toBrass({ gold: 12 * reparationMaritime(get().catalogue).portCostGoldPerWound, silver: 0, brass: 0 }));
    expect(duree).toBe(17 * 60);
    expect(travaux(entrees), 'la fenêtre a montré le dé des heures').toEqual([]);
    expect(entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'blessures')).toMatchObject([{ fait: { valeur: 12 }, source: { libelle: t('codex.fiche.reparationsAuPort') } }]);
  });

  it('Réparation au port : elle ne s’ouvre pas deux fois', () => {
    escale(null);
    set({ vessel: { ...get().vessel!, wounds: { current: 40, max: 50 } } });
    creditBourse(get, set, get().party[0].id, { gold: 100, silver: 0, brass: 0 });
    reparerAuPort(get, set);
    reparerAuPort(get, set);
    expect(get().pendingCascade!.participants).toHaveLength(1);
    expect(get().refus?.raison).toEqual({ motif: 'reparationEnCours' });
  });

  it('Constructeur de navires itinérant : la réparation de l’escale se teste à Constructeur de navires 68 et prend 1d10 jours ; il part à l’appareillage (MDG 79 l.173)', () => {
    escale('constructeur-de-navires-itinerant');
    expect(get().vessel!.constructeurDEscale).toEqual({ value: 68, duration: { dice: { n: 1, sides: 10 } } });
    const { etapes, duree, entrees } = reparer(6, (st) => (st.kind === TEST ? 1 : 6));
    expect(etapes.map((st) => [st.kind, st.target])).toEqual([[TEST, 68], [BLESSURES, undefined]]);
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    expect([duree % MINUTES_PER_DAY, duree >= MINUTES_PER_DAY, duree <= 10 * MINUTES_PER_DAY]).toEqual([0, true, true]);
    expect(travaux(entrees), 'des jours qu’aucune fenêtre n’a montrés').toEqual([{ flux: 'voyage', quoi: 'travaux', minutes: duree }]);
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    expect(get().vessel!.constructeurDEscale).toBeUndefined();
  });

  it('Constructeur de navires itinérant : chaque Amélioration qu’il pose tire ses 1d10 jours, même le Blindage, au port à chantier naval spécialisé (MDG 63 l.92 ; MDG 56 l.37)', () => {
    escale('constructeur-de-navires-itinerant');
    set({ worldMap: { ...deuxPorts, places: deuxPorts.places.map((p, i) => (i === 1 ? { ...p, port: { ...p.port!, navalPort: { id: get().catalogue['naval-ports.json'].find((p) => p.chantierNavalSpecialise)!.id } } } : p)) } });
    creditBourse(get, set, get().party[0].id, { gold: 100000, silver: 0, brass: 0 });
    const poser = (traitId: string, face: number) => {
      const avant = get().gameTime;
      installerLAmelioration(get, set, traitId);
      draineEtapes(get, 200, poseSurDeNonTombe(face));
      return { jours: (get().gameTime - avant) / MINUTES_PER_DAY };
    };
    expect(poser('blindage-fer', 3)).toEqual({ jours: 3 });
    expect(poser('ancre', 7)).toEqual({ jours: 7 });
  });

  /** MUTATION : désigner l'Amélioration dans `traits` (`installerLAmelioration`, voyageEnMer/chantier.ts). I-L6.2 (#6869) */
  it('C10-c — l’Amélioration installée se désigne dans `navalTraits`, puis l’argent de chaque héros débité (MDG 56 l.5)', () => {
    escale(null);
    const [payeur] = get().party;
    creditBourse(get, set, payeur.id, { gold: 100000, silver: 0, brass: 0 });
    const cat = get().catalogue;
    const devis = devisDAmelioration(get().vessel, 'ancre', 1, get().party, null, undefined, cat);
    const avant = get().gameTime;
    const dit = get().journal.length;
    installerLAmelioration(get, set, 'ancre');
    tomberLesDes(get);
    const applique = get().journal.slice(dit).filter((e) => e.sorte !== 'fait' || e.fait.genre !== 'etat');
    const coque = navireVise(get())!.coque;
    const [amelioration] = faitsDe(applique).flatMap((f) => (f.genre === 'amelioration' ? [f.amelioration] : []));
    expect(applique).toEqual([
      entreeDeFait(coque, faitDAmelioration(coque, { id: 'ancre', nom: garanti(entreeDe('navalTraits', 'ancre', cat), 'ancre', 'Amélioration').label }, 1)),
      entreeDeFait(payeur, faitDArgent(payeur, -toBrass({ gold: garanti(devis.gold, 'ancre', 'prix de l’ancre'), silver: 0, brass: 0 })), { libelle: fixtureText(amelioration.nom) }),
      entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes: get().gameTime - avant }),
    ]);
    expect(get().gameTime).toBeGreaterThan(avant);
    expect(entreeDe('navalTraits', amelioration.id, cat)?.label).toBe(amelioration.nom);
  });

  /** À quai à Erengrad avec la seule rangée `id` à l'escale, cale suivie (10 rations-jour, 100 L), 10 CO de plus. */
  const aQuai = (id: string | null) => {
    escale(id);
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 10 }), waterLitres: 100 } });
    creditBourse(get, set, get().party[0].id, { gold: 10, silver: 0, brass: 0 });
  };
  const cale = () => ({ provisions: quantitesDeCale(get().vessel!.provisions), eau: get().vessel!.waterLitres, bourse: toBrass(partyMoneyTotal(get)) });
  const RATION_PRESERVEE = 2 * 12, RATION_BISCUITS = 12, TONNEAU = 8 * 12 + 6;

  it('Avitaillement à quai : biscuits et préservée au prix du catalogue, tonneaux à 8/6, chaque vivre à sa part de la cale (MDG 76 l.9, l.14-18)', () => {
    aQuai(null);
    const avant = cale();
    get().avitaillerLeNavire(commande({ [BISCUITS]: 3, [PRESERVEE]: 5 }), 2);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 15, [BISCUITS]: 3 },
      eau: avant.eau! + 2 * 145,
      bourse: avant.bourse - (3 * RATION_BISCUITS + 5 * RATION_PRESERVEE + 2 * TONNEAU),
    });
  });

  it.each([
    ['ostland', 2],
    ['nordland', 1],
  ] as const)('avitaille à Erengrad, en Ostland, avec une mauvaise récolte en %s', (region, facteur) => {
    aQuai('bonne-peche');
    const [salzenmund, erengrad] = get().worldMap!.places;
    set({
      worldMap: {
        ...get().worldMap!,
        regions: [{ id: regionDeTest('nordland'), label: 'Nordland' }, { id: regionDeTest('ostland'), label: 'Ostland' }],
        places: [{ ...salzenmund, region: { id: regionDeTest('nordland') } }, { ...erengrad, region: { id: regionDeTest('ostland') } }],
      },
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: regionDeTest(region), prixDesAlimentsPct: 100 }],
    });
    const quantites = commande({ [FRAIS]: 4, [PRESERVEE]: 1, [BISCUITS]: 2 });
    const devis = devisDAvitaillement(get(), quantites, 1);
    const total = (4 * 3 + RATION_PRESERVEE + 2 * RATION_BISCUITS) * facteur + TONNEAU;
    expect(devis.refus).toBeNull();
    expect(toBrass(devis.tonneau)).toBe(TONNEAU);
    expect(toBrass(devis.total)).toBe(total);
    expect(devis.vivres.find((v) => v.id === FRAIS)?.prix).toEqual(fromBrass(3 * facteur));
    expect(devis.vivres.find((v) => v.id === PRESERVEE)?.prix).toEqual(fromBrass(RATION_PRESERVEE * facteur));

    const avant = cale();
    const n = get().journal.length;
    get().avitaillerLeNavire(quantites, 1);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 11, [FRAIS]: 4, [BISCUITS]: 2 },
      eau: avant.eau! + 145,
      bourse: avant.bourse - total,
    });
    const dits = get().journal.slice(n);
    const argent = dits.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'argent');
    expect(dits.slice(0, argent).every((e) => e.sorte === 'fait' && (e.fait.genre === 'possession' || e.fait.genre === 'chargement')), 'les biens, puis l’argent').toBe(true);
    expect(dits.slice(argent).reduce((somme, e) => somme + (e.sorte === 'fait' && e.fait.genre === 'argent' ? e.fait.valeur : 0), 0)).toBe(-total);
  });

  it('à quai en région inconnue les vivres payants sont refusés, les vivres gratuits et l’eau restent accessibles', () => {
    aQuai(null);
    set({ journal: [], modificateursDuMarcheDIntermede: [
      { source: 'mauvaise-recolte', region: regionDeTest('ostland'), prixDesAlimentsPct: 100 },
    ] });
    const avant = cale();
    const raison = { motif: 'prixDesAlimentsRegionInconnue' };
    const achat = commande({ [PRESERVEE]: 1 });
    expect(devisDAvitaillement({ ...get(), ...avecLaPosition(get(), null) }, achat, 0).refus).toEqual({ motif: 'pasAQuai' });
    expect(devisDAvitaillement(get(), achat, -1).refus).toEqual({ motif: 'avitaillementVide' });
    expect(devisDAvitaillement(get(), commande({ [FRAIS]: 1 }), 0).refus)
      .toEqual({ motif: 'vivreHorsVente', vivre: { id: FRAIS } });
    expect(devisDAvitaillement(get(), achat, 0).refus).toEqual(raison);
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(achat, 0))).toEqual({ journal: [], refus: raison });
    expect(cale()).toEqual(avant);

    expect(devisDAvitaillement(get(), commande({}), 1).refus).toBeNull();
    get().avitaillerLeNavire(commande({}), 1);
    expect(cale()).toEqual({ ...avant, eau: avant.eau! + 145, bourse: avant.bourse - TONNEAU });

    set({ vessel: { ...get().vessel!, rationsDEscale: 0 } });
    const gratuits = commande({ [FRAIS]: 2 });
    expect(devisDAvitaillement(get(), gratuits, 0)).toMatchObject({ total: fromBrass(0), refus: null });
    get().avitaillerLeNavire(gratuits, 0);
    expect(cale()).toEqual({
      provisions: { [PRESERVEE]: 10, [FRAIS]: 2 }, eau: avant.eau! + 145, bourse: avant.bourse - TONNEAU,
    });
  });

  it('Avitaillement à quai : les vivres achetables sont ceux qui tiennent en mer, le frais n’en est pas (MDG 76 l.5)', () => {
    aQuai(null);
    expect(vivresAchetables(get().vessel!, 1, get().catalogue)).toEqual([
      { id: 'ration-soupe-chou-fermente', prix: { gold: 0, silver: 3, brass: 0 } },
      { id: PRESERVEE, prix: { gold: 0, silver: 2, brass: 0 } },
      { id: BISCUITS, prix: { gold: 0, silver: 1, brass: 0 } },
    ]);
    set({ journal: [] });
    const avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [FRAIS]: 4 }), 0))).toEqual({ journal: [], refus: { motif: 'vivreHorsVente', vivre: { id: FRAIS } } });
    expect(cale()).toEqual(avant);
  });

  it('Avitaillement hors quai : refus nommé, rien ne change', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 10 }), waterLitres: 100 }, journal: [] });
    const avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [PRESERVEE]: 5 }), 2))).toEqual({ journal: [], refus: { motif: 'pasAQuai' } });
    expect(cale()).toEqual(avant);
  });

  it('Avitaillement à bourse courte : refus nommé, rien ne change', () => {
    aQuai(null);
    set({ journal: [] });
    const avant = cale();
    const rations = Math.floor(avant.bourse / RATION_PRESERVEE) + 1;
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [PRESERVEE]: rations }), 0))).toEqual({ journal: [], refus: { motif: 'bourseInsuffisante', cout: fromBrass(rations * RATION_PRESERVEE) } });
    expect(cale()).toEqual(avant);
  });

  it('Bonne pêche : le frais s’achète à 3 sous de cuivre la ration-jour à l’escale, plus après l’appareillage ; la préservée garde son prix (MDG 79 l.180)', () => {
    aQuai('bonne-peche');
    let avant = cale();
    get().avitaillerLeNavire(commande({ [FRAIS]: 4, [PRESERVEE]: 1 }), 0);
    expect(cale()).toEqual({ ...avant, provisions: { [PRESERVEE]: 11, [FRAIS]: 4 }, bourse: avant.bourse - 4 * 3 - RATION_PRESERVEE });
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    set({ travelPlan: null });
    escale(null);
    set({ journal: [] });
    avant = cale();
    expect(ditParLeGeste(banc, () => get().avitaillerLeNavire(commande({ [FRAIS]: 4 }), 0))).toEqual({ journal: [], refus: { motif: 'vivreHorsVente', vivre: { id: FRAIS } } });
    expect(cale()).toEqual(avant);
  });

  it('l’accostage met le navire à quai, l’appareillage l’en retire', () => {
    escale(null);
    expect(get().vessel!.escale).toBe('B');
    set(avecLaPosition(get(), { lieu: lieuDeTest('B') }));
    get().partirEnVoyage('r1', 'mer');
    expect(get().vessel!.escale).toBeUndefined();
  });

  it('Pénuries : au port de l’escale, la Production manque et le Surplus passe en Production, jusqu’au départ du navire (MDG 79 l.171)', () => {
    escale('penuries');
    expect(positionDuGroupe(get())?.lieu).toBe('B');
    expect(profil().production).toEqual(['commerce-mer', 'vin']);
    expect(profil().surplus).toEqual({});
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'penurie', port: { id: ici('B').id, nom: dataLabel(ici('B').label) } })]);
    get().partirEnVoyage('r1', 'mer');
    expect(get().alterationsDuMarche).toEqual([]);
  });

  it('Saturation de produits : la Production passe en Surplus à +1, le Surplus double (MDG 79 l.181)', () => {
    escale('saturation-de-produits');
    expect(profil().production).toEqual(['commerce-mer']);
    expect(profil().surplus).toEqual({ 'bois-mer': 1, vin: 2 });
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'saturation', port: { id: ici('B').id, nom: dataLabel(ici('B').label) } })]);
  });

  it('Pénuries : l’étal du port n’offre plus la Production, la cargaison de commerce comprise (MDG 79 l.171, MDG 81 l.15)', () => {
    escale('penuries');
    for (const graine of [1, 2, 3, 4, 5]) {
      seedBattleRng(graine);
      ouvrirLePort(get, set);
      validerLeLotDeDes(get);
      for (const o of get().port!.offers) expect(o.cargoId, `graine ${graine}`).toBe('vin');
    }
  });

  it('Trop beau pour être vrai : le client offre jusqu’à 500 Enc à −50 %, le lot embarqué garde son prix de base (MDG 79 l.174)', () => {
    expect(dEscale('trop-beau-pour-etre-vrai').consequence).toEqual({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'marcheDuPort', offre: { enc: 500, remisePct: 50 } }] } });
    escale('trop-beau-pour-etre-vrai');
    draineCascade(get);
    const [alteration] = get().alterationsDuMarche;
    expect(alteration).toMatchObject({ placeId: 'B', jusqua: 'escale', offre: { enc: 500, remisePct: 50 } });
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'offre', cargaison: { category: 'cargoes', id: alteration.offre!.cargoId }, enc: 500, remisePct: 50 })]);
    ouvrirLePort(get, set);
    validerLeLotDeDes(get);
    const offre = get().port!.offers.find((o) => o.remisePct === 50)!;
    expect(offre).toMatchObject({ cargoId: alteration.offre!.cargoId, enc: 500 });
    const devis = devisDAchatEnPort(get(), get().vessel!.uid, offre.cargoId, 10);
    expect(devis.estimationGold).toBe(Math.round(10 * offre.basePrice / 2));
  });

  it('Trop beau : le lot acheté s’épuise dans l’offre, l’étal rouvert ne le remet pas', () => {
    creditBourse(get, set, get().party[0].id, { gold: 5000, silver: 0, brass: 0 });
    escale('trop-beau-pour-etre-vrai');
    draineCascade(get);
    ouvrirLePort(get, set);
    validerLeLotDeDes(get);
    const offre = get().port!.offers.find((o) => o.remisePct === 50)!;
    expect(acheterAuMarche(get, 'port', get().vessel!.uid, offre.cargoId, 10)).toBeNull();
    draineCascade(get);
    const lot = get().vessel!.cargo!.find((l) => l.cargoId === offre.cargoId)!;
    expect(lot.basePriceGold).toBe(offre.basePrice);
    expect(get().alterationsDuMarche[0].offre!.enc).toBe(500 - lot.enc);
  });

  it('Trop beau : le lot épuisé rend à l’étal l’offre ordinaire de la même cargaison', () => {
    escale(null);
    set({ alterationsDuMarche: [{ placeId: lieuDeTest('B'), jusqua: 'escale', offre: { cargoId: 'bois-mer', enc: 0, remisePct: 50 } }] });
    const bois = [1, 2, 3, 4, 5].map((graine) => {
      seedBattleRng(graine);
      ouvrirLePort(get, set);
      validerLeLotDeDes(get);
      return get().port!.offers.find((o) => o.cargoId === 'bois-mer');
    }).filter((o) => o !== undefined);
    expect(bois.length).toBeGreaterThan(0);
    for (const o of bois) expect(o.remisePct).toBeUndefined();
  });

  it('Rumeurs commerciales : Ragot réussi, la Demande d’une cargaison croît de 2 dans l’autre port pour 10+2d10 jours (MDG 79 l.177)', () => {
    escale('rumeurs-commerciales');
    joueLeTest(true);
    tomberLesDes(get);
    const [a] = get().alterationsDuMarche;
    expect(a.placeId).toBe('A');
    expect(a.demande!.delta).toBe(2);
    const jours = ((a.jusqua as number) - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(12);
    expect(jours).toBeLessThanOrEqual(30);
    expect(get().journal.filter((e) => e.sorte === 'compte')).toEqual([entreeDeCompte({ flux: 'marche', quoi: 'demande', cargaison: { category: 'cargoes', id: a.demande!.cargoId }, port: { id: ici('A').id, nom: dataLabel(ici('A').label) }, delta: 2, jours })]);
    set(avecLaPosition(get(), { lieu: lieuDeTest('A') }));
    expect(profil().demande?.[a.demande!.cargoId]).toBe(2);
    set({ gameTime: a.jusqua as number });
    expect(profil().demande?.[a.demande!.cargoId]).toBeUndefined();
  });

  it('Rumeurs commerciales sur une carte au seul port de l’escale : nulle Demande ne change, et le journal le dit', () => {
    escale(null);
    set({ worldMap: { ...deuxPorts, places: [deuxPorts.places[1]], routes: [] }, journal: [] });
    applyEffects(get, set, [{ type: 'ops', ops: [{ op: 'marcheDuPort', demande: 2, jours: 3 }] } as never]);
    expect([get().alterationsDuMarche, get().journal]).toEqual([[], [entreeDeSansObjet(dataLabel(nomDeSource(undefined)), { op: 'marcheDuPort', cause: 'sansAutrePort' })]]);
  });

  it('Rumeurs commerciales : Ragot raté, rien ne change', () => {
    escale('rumeurs-commerciales');
    joueLeTest(false);
    expect(get().alterationsDuMarche).toEqual([]);
  });

  it('Autres voyageurs : le laisser approcher apporte une rumeur et signale les périls pendant 1d10 jours (MDG 79 l.82)', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(get().alterationsDuMarche[0]?.demande?.delta).toBe(2);
    const [mod] = get().vessel!.modificateurs!;
    expect(mod.evite).toEqual(['iceberg', 'debris-marins', 'rocher', 'bas-fonds']);
    const jours = ((mod.jusqua as number) - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(0);
    expect(jours).toBeLessThanOrEqual(10);
  });

  it('Autres voyageurs : les dangers signalés font éviter la Collision soudaine qui suit', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    set({ journal: [], pendingCascade: null });
    jour('collision-soudaine');
    draineCascade(get);
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'perilDeMer', peril: 'rocher', evitePar: deBord('autres-voyageurs').label } });
  });

  it('un `navireMod` qui évite un péril jusqu’au prochain événement de bord est refusé à la donnée', () => {
    expect(parserSousCatalogue(opDeScene, { op: 'navireMod', evite: ['rocher'], jusqua: 'evenementDeBord' }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'navireMod', evite: ['rocher'], jusqua: { jours: 3 } }, get().catalogue).success).toBe(true);
  });

  it('Autres voyageurs : le tenir à distance ne change rien', () => {
    jour('autres-voyageurs');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().alterationsDuMarche).toEqual([]);
    expect(get().vessel!.modificateurs ?? []).toEqual([]);
  });

  it('Île inconnue : accoster remplit les tonneaux et la cale, et les bancs de sable menacent sur 1-2 (MDG 79 l.88)', () => {
    expect(deBord('ile-inconnue').consequence).toEqual({ kind: 'choix', invite: 'Accoster sur l’île', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [
        { op: 'provisions', eauTonneaux: { dice: { n: 2, sides: 10 } } },
        { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: FRAIS } },
        { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 2, ops: [{ op: 'perilDeMer', collision: { id: 'bas-fonds' } }] }, { min: 3, max: 10, ops: [] }] },
      ] } } }, { id: 'non', label: 'Non' }] });
    set({ vessel: { ...get().vessel!, waterLitres: 0, provisions: vivres({}) } });
    jour('ile-inconnue');
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(get().vessel!.waterLitres).toBeGreaterThanOrEqual(2 * 145);
    expect(quantitesDeCale(get().vessel!.provisions)[FRAIS]).toBeGreaterThan(0);
  });

  it('`marcheDuPort` est inerte dans `applyOps` (op du monde)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'marcheDuPort', colonnes: 'penurie' }], { auteurId: null, idNeuf: idsDeTest }).map((e) => texteRedige(e))).toEqual([]);
  });

  it('hors escale, les colonnes ne changent nulle part et le journal le dit', () => {
    applyEffects(get, set, [{ type: 'ops', ops: [{ op: 'marcheDuPort', colonnes: 'saturation' }] } as never]);
    expect(get().alterationsDuMarche).toEqual([]);
    expect(get().journal).toEqual([entreeDeSansObjet(dataLabel(nomDeSource(undefined)), { op: 'marcheDuPort', cause: 'horsPort' })]);
  });

  it('la fiche Codex dit chaque altération', () => {
    expect(humanizeFlow(dEscale('penuries').consequence!, [])).toContain(t('codex.op.marcheDuPort.penurie'));
    expect(humanizeFlow(dEscale('trop-beau-pour-etre-vrai').consequence!, [])).toContain(t('codex.op.marcheDuPort.offre', { enc: '500', pct: 50 }));
    expect(humanizeFlow(dEscale('rumeurs-commerciales').consequence!, [])).toContain('Demande +2');
  });
});
