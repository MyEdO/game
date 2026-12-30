/** CRB 038 l.13, #6164 c.7655114408. La borne, le porteur et le reliquat de temps. */
import { poserInconscientDeSaignement, projeterLesEtats } from '../engine/conditions';
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { dawnMinute, MINUTES_PER_DAY } from '../engine/clock';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { applyHealWounds } from '../engine/healing';
import { feedFromMeal } from '../engine/provisions';
import { applyRecoveryDay, needsRecoveryRoll } from '../engine/rest';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { openCombatEndCascade } from './combat/finDeCombat';
import { openRestNight } from './ouvertureDuRepos';
import { sleepParty } from './restFlow';
import { type PendingRest } from './chambresDuRepos';
import { jetsDeCompetence } from '../engine/journal.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const cat = catalogueDuJeu5e();
const { regles: _regles, ...livre } = livreDe(cat);
const aa = composer(livre, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
const aube = dawnMinute(cat);
const minuit = MINUTES_PER_DAY;
const blesse = () => blesseDeTest(1, { id: 'h', camp: 'groupe', progression: '5e', fate: 0 });
const nuit: PendingRest = {
  places: { maison: true }, lieu: { nom: fixtureText('Maison') }, couchages: [],
  quality: 'normale', jours: 1, phase: 'setup', perHero: { h: { lodging: 'maison', food: 'maison' } },
};
function banc(depart: number, catalogue = cat) {
  const h = blesse();
  feedFromMeal(h);
  const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  set({ party: [h], battle: null, gameTime: depart, lastUpkeepDay: 0, lastNightDay: 0 });
  return { get, set };
}

describe('Résistance en fin de journée', () => {
  it.each([[true, 0, 5], [true, 1, 8], [false, 0, 0], [false, 1, 3], [false, 2, 6]] as const)(
    'succès %s, %i journée(s) de repos donnent %i PB sans effacer les États de sommeil', (success, journeesDeRepos, gain) => {
      const h = blesse();
      projeterLesEtats(h, [{ id: 'extenue', value: 1 }, { id: 'a-terre', value: 1 }]);
      applyRecoveryDay(h, { success, sl: success ? 2 : -1 }, [], cat, { blessuresARecuperer: 10, journeesDeRepos });
      expect(h.wounds.current).toBe(1 + gain);
      expect(h.conditions.map((c) => c.id)).toEqual(['extenue', 'a-terre']);
    },
  );

  it('la nuit réveille l’Inconscient sans cause, pas celui d’un saignement qui dure (CRB 042 l.135, l.55)', () => {
    const endormi = blesse();
    projeterLesEtats(endormi, [{ id: 'inconscient', value: 1 }]);
    applyRecoveryDay(endormi, null, [], cat);
    expect(endormi.conditions.map((c) => c.id)).toEqual([]);
    const saigne = blesse();
    projeterLesEtats(saigne, [{ id: 'hemorragique', value: 1 }]);
    poserInconscientDeSaignement(saigne, null, cat);
    applyRecoveryDay(saigne, null, [], cat);
    expect(saigne.conditions.map((c) => c.id).sort()).toEqual(['hemorragique', 'inconscient']);
  });

  it('un saignement CRB cède au seul PB regagné, le régime AA exige un autre soin', () => {
    const h = blesse();
    projeterLesEtats(h, [{ id: 'hemorragique', value: 2 }]);
    expect(needsRecoveryRoll(h, cat)).toBe(true);
    expect(needsRecoveryRoll(h, aa)).toBe(false);
    applyRecoveryDay(h, { success: true, sl: 2 }, [], cat, { blessuresARecuperer: 1, journeesDeRepos: 0 });
    expect(h.wounds.current).toBe(2);
    expect(h.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(1);
  });

  it.each(['laisserPasserLeTemps', 'avancerLeTemps'] as const)('sans maladies, %s attend le jet avant de rendre les heures restantes', (verbe) => {
    const { get, set } = banc(480, composer(livre, { coeur: '5e', regles: { 'maladie-mode': 'off' } }));
    get()[verbe](minuit);
    expect(get().gameTime).toBe(minuit);
    set({ pendingCascade: structuredClone(get().pendingCascade) });
    const jets = draineEtapes(get, 40, () => 1);
    expect(jets.filter((e) => e.kind === 'recuperation').map((e) => e.meta?.day)).toEqual([1]);
    expect(get().party[0].wounds.current).toBeGreaterThan(1);
    expect(get().gameTime).toBe(minuit + 480);
  });

  it.each([aube, aube + 1])('nuit réglée depuis %i, seul un repos depuis l’aube ajoute le BE sur échec', (debut) => {
    const { get, set } = banc(debut, aa);
    openRestNight(get, set, nuit, 1);
    expect(get().gameTime).toBe(minuit);
    set({ pendingCascade: structuredClone(get().pendingCascade) });
    const jets = draineEtapes(get, 40, () => 100);
    expect(jets.filter((e) => e.kind === 'recuperation')).toHaveLength(1);
    expect(get().party[0].wounds.current).toBe(debut === aube ? 4 : 1);
    expect(get().gameTime).toBe(minuit + aube);
  });

  it('le sommeil d’office entre minuit et l’aube ne donne rien de plus', () => {
    const { get, set } = banc(1);
    sleepParty(get, set, 1, { fedDaily: 'offert' });
    expect(jetsDeCompetence('resistance', get().journal)).toHaveLength(0);
    expect(get().party[0].wounds.current).toBe(1);
    expect(get().gameTime).toBe(aube);
  });

  it('une nuit réglée après minuit ne donne pas de seconde récupération à l’aube', () => {
    const { get, set } = banc(minuit - 1);
    get().avancerLeTemps(1);
    expect(draineEtapes(get, 20, () => 100).filter((e) => e.kind === 'recuperation')).toHaveLength(1);
    openRestNight(get, set, nuit, 1);
    expect(draineEtapes(get, 20, () => 100).filter((e) => e.kind === 'recuperation')).toHaveLength(0);
    expect(get().party[0].wounds.current).toBe(1);
    expect(get().gameTime).toBe(minuit + aube);
  });

  it('les nuits réglées consécutives attendent la validation du jour précédent', () => {
    const { get, set } = banc(aube);
    openRestNight(get, set, { ...nuit, jours: 2 }, 2);
    expect(get().gameTime).toBe(minuit);
    const jets = draineEtapes(get, 40, () => 100);
    expect(jets.filter((e) => e.kind === 'recuperation').map((e) => e.meta?.day)).toEqual([1, 2]);
    expect(get().party[0].wounds.current).toBe(7);
    expect(get().gameTime).toBe(2 * minuit + aube);
  });

  it('la récupération d’office s’arrête au plafond avant le prochain jour', () => {
    const { get, set } = banc(aube);
    poserLesBlessures(get().party[0], { ...get().party[0].wounds, current: get().party[0].wounds.max - 1 });
    lesDesA(5, 1, () => {
      sleepParty(get, set, 2, { fedDaily: 'offert' });
      expect(draineEtapes(get, 40).map((e) => e.kind)).toEqual(['recuperation']);
    });
    expect(get().party[0].wounds.current).toBe(get().party[0].wounds.max);
    expect(get().gameTime).toBe(2 * minuit + aube);
  });

  it('nuit d’office en deux jours, le Test suit les seules clôtures utiles', () => {
    const { get, set } = banc(aube);
    lesDesA(5, 100, () => {
      sleepParty(get, set, 2, { fedDaily: 'offert' });
      expect(draineEtapes(get, 40).filter((e) => e.kind === 'recuperation')).toHaveLength(2);
    });
    expect(get().gameTime).toBe(2 * minuit + aube);
    expect(get().party[0].wounds.current).toBe(7);
  });

  it('résout les plaies du second porteur avant les deux récupérations et applique le plafond à jour', () => {
    const { get, set } = banc(minuit - 1);
    const autre = { ...blesse(), id: 'p', plaieOuverte: true };
    poserLesBlessures(autre, { ...autre.wounds, current: autre.wounds.max - 1 });
    feedFromMeal(autre);
    set({ party: [...get().party, autre] });
    get().avancerLeTemps(1);
    const jets = draineEtapes(get, 20, (e) => e.kind === 'plaie-ouverte' ? 100 : 1);
    expect(jets.map((e) => e.kind)).toEqual(['round', 'plaie-ouverte', 'recuperation']);
    expect(jets[2].participants?.map((row) => row.id)).toEqual(['h', 'p']);
    expect(get().party[1].wounds.current).toBe(autre.wounds.max - 1);
  });

  it('distingue la journée travaillée du repos malgré le couvert d’interlude', () => {
    const { get, set } = banc(aube);
    lesDesA(5, 100, () => { sleepParty(get, set, 1, { fedDaily: 'offert', travail: true }); draineEtapes(get, 40); });
    expect(get().party[0].wounds.current).toBe(1);
    expect(get().gameTime).toBe(minuit + aube);
  });

  it('les privations après le repas et le poison à zéro empêchent le jet', () => {
    const { get, set } = banc(minuit - 0.5); // Pas de Round de poison entre le constat et minuit.
    const affame = blesse();
    const empoisonne = blesseDeTest(0, { id: 'p', camp: 'groupe', progression: '5e', conditions: [{ id: 'empoisonne', value: 1 }] });
    feedFromMeal(empoisonne);
    expect(needsRecoveryRoll(empoisonne, cat)).toBe(false);
    set({ party: [affame, empoisonne] });
    get().avancerLeTemps(0.5);
    expect(get().party[0].hunger?.days).toBe(1);
    expect(get().party[1].wounds.current).toBe(0);
    expect(draineEtapes(get, 20, () => 1).filter((e) => e.kind === 'recuperation').flatMap((e) => e.participants?.map((row) => row.id))).toEqual([]);
  });

  it('la nuit suspendue par un effet à minuit reprend jusqu’à l’aube une seule fois', () => {
    const { get, set } = banc(aube);
    const suite = { kind: 'effet', effet: { type: 'setFlag', flag: 'fait' } } as const;
    applyEffects(get, set, [{ type: 'delayedEffect', afterMinutes: minuit - aube,
      flow: { kind: 'test', test: { characteristic: 'endurance' }, reussite: suite, echec: suite } }]);
    openRestNight(get, set, nuit, 1);
    expect(get().gameTime).toBe(minuit);
    set({ pendingCascade: structuredClone(get().pendingCascade) });
    expect(draineEtapes(get, 30, () => 100).map((e) => e.kind)).toEqual(['testDeScene', 'recuperation']);
    expect(get().gameTime).toBe(minuit + aube);
    expect(get().party[0].wounds.current).toBe(4);
    expect(get().flags.fait).toBe(true);
  });

  it('le PNJ gardé en dehors de la rencontre conserve sa fiche entre vérification de la plaie et soin', () => {
    const { get, set } = banc(minuit - 1, composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': false } }));
    const fiche = blesseDeTest(1, { id: 'p', camp: 'neutre', plaieOuverte: true });
    const combattant = structuredClone(get().party[0]);
    set({ fichesDesPnj: [{ sceneId: 'ailleurs', fiche }],
      battle: { combatants: [combattant], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    lesDesA(5, 1, () => {
      get().avancerLeTemps(1);
      expect(get().deferredUpkeepQueue.map((e) => e.kind)).toEqual(['plaie-ouverte', 'recuperation']);
      openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
      draineEtapes(get, 40, () => 1);
    });
    expect(get().pnjsHeberges).toHaveLength(0);
    expect(get().fichesDesPnj.find((p) => p.fiche.id === 'p')?.fiche.wounds.current).toBeGreaterThan(1);
  });

  it('le PNJ hébergé et le réserviste nourri conservent chacun leur solde, le réserviste affamé ne récupère pas', () => {
    const catalogue = composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': false } });
    const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
    const h = blesse();
    poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
    feedFromMeal(h);
    const reserve = [{ ...blesse(), id: 'repas' }, { ...blesse(), id: 'faim' }];
    feedFromMeal(reserve[0]);
    const fiche = blesseDeTest(1, { id: 'p', camp: 'neutre' });
    poserLesBlessures(fiche, { ...fiche.wounds, current: fiche.wounds.max - 1 });
    poserLesBlessures(reserve[0], { ...reserve[0].wounds, current: reserve[0].wounds.max - 2 });
    set({ party: [h], gameTime: minuit - 1, lastUpkeepDay: 0, lastNightDay: 0,
      compagnies: [{ ...get().compagnies[0], reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
      fichesDesPnj: [{ sceneId: 'ailleurs', fiche }],
      battle: { combatants: [structuredClone(h)], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    lesDesA(5, 1, () => {
      get().avancerLeTemps(1);
      expect(get().deferredUpkeepQueue.filter((e) => e.kind === 'recuperation').flatMap((e) => e.participants?.map((row) => row.id))).toEqual(['repas', 'p']);
      for (const patient of [get().pnjsHeberges[0].fiche, get().compagnies[0].reserve[0].heros]) {
        expect(applyHealWounds(patient, 1, [], {}, catalogue)).toBe(1);
        poserLesBlessures(patient, { ...patient.wounds, current: patient.wounds.current - 3 });
      }
      openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
      draineEtapes(get, 40, () => 1);
    });
    expect(get().fichesDesPnj.find((p) => p.fiche.id === 'p')?.fiche.wounds.current).toBe(fiche.wounds.max - 3);
    const [repas, faim] = get().compagnies[0].reserve;
    expect(repas.heros.wounds.current).toBe(repas.heros.wounds.max - 3);
    expect(faim.heros.hunger?.days).toBe(1);
    expect(faim.heros.wounds.current).toBe(1);
  });

  it('le héros piloté hors de la file garde la main sur son jet de fin de rencontre', () => {
    const { get, set } = banc(minuit - 1, composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': false } }));
    const present = { ...blesse(), id: 'autre' };
    poserLesBlessures(present, { ...present.wounds, current: present.wounds.max });
    feedFromMeal(present);
    set({ party: [...get().party, present],
      battle: { combatants: [structuredClone(present)], order: [present.id], turn: 0, round: 1, log: [], over: null } as never });
    get().avancerLeTemps(1);
    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    expect(get().pendingCascade?.participants.find((e) => e.kind === 'recuperation')?.participants?.map((r) => r.id)).toEqual(['h']);
    expect(draineEtapes(get, 40, () => 1).filter((e) => e.kind === 'recuperation')).toHaveLength(1);
    expect(get().party[0].wounds.current).toBeGreaterThan(1);
  });

  it('le manque de sommeil à minuit frappe la fiche en jeu et survit à la sortie', () => {
    const { get, set } = banc(minuit - 1, composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': true } }));
    const combattant = structuredClone(get().party[0]);
    set({ battle: { combatants: [combattant], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    get().avancerLeTemps(1);
    expect(combattant.conditions).toContainEqual(expect.objectContaining({ id: 'extenue', value: 1 }));
    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    draineEtapes(get, 40, () => 1);
    expect(get().party[0].conditions).toContainEqual(expect.objectContaining({ id: 'extenue', value: 1 }));
  });

  it('une bête hors de la file de combat, soignée par son maître engagé (AA 66 l.9), ne perd pas le soin au report', () => {
    const { get, set } = banc(minuit - 1, composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': false } }));
    get().party[0].skills = [{ id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 }];
    const combattant = structuredClone(get().party[0]);
    set({ possessions: [{ uid: 'pos-bete', nature: 'bete', ownerId: combattant.id, label: 'Marguerite', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'mule' }, blessures: 1 }],
      battle: { combatants: [combattant], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    lesDesA(5, 1, () => {
      get().avancerLeTemps(1);
      expect(get().deferredUpkeepQueue.find((e) => e.kind === 'recuperation')?.participants?.map((row) => row.id)).toEqual(['h', 'pos-bete']);
      openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
      draineEtapes(get, 40, () => 1);
    });
    const possession = get().possessions[0];
    expect(possession.nature === 'bete' && possession.blessures).toBeGreaterThan(1);
  });

  it('deux minuits reportés en régime AA ne permettent pas de récupérer deux fois les mêmes pertes', () => {
    const catalogue = composer(livre, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa', 'voyage-privation-de-sommeil': false } });
    const { get, set } = banc(minuit - 1, catalogue);
    const combattant = structuredClone(get().party[0]);
    poserLesBlessures(combattant, { ...combattant.wounds, current: combattant.wounds.max - 2 });
    set({ battle: { combatants: [combattant], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    get().avancerLeTemps(1);
    poserLesBlessures(combattant, { ...combattant.wounds, current: combattant.wounds.current - 1 });
    feedFromMeal(combattant);
    set({ gameTime: 2 * minuit - 1 });
    get().avancerLeTemps(1);
    expect(applyHealWounds(combattant, 1, [], {}, catalogue)).toBe(1);
    poserLesBlessures(combattant, { ...combattant.wounds, current: combattant.wounds.current - 3 });
    set({ battle: structuredClone(get().battle), deferredUpkeepQueue: structuredClone(get().deferredUpkeepQueue) });
    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    expect(draineEtapes(get, 40, () => 1).filter((e) => e.kind === 'recuperation').map((e) => e.meta?.day)).toEqual([1, 2]);
    expect(get().party[0].wounds.current).toBe(combattant.wounds.max - 3);
    expect(get().party[0].recuperationsEnAttente).toBeUndefined();
  });

  it.each([[1, 0], [1, 1], [2, 1], [2, 7]])('en combat, manque de %i PB à minuit, soin de %i puis 3 nouvelles pertes', (manque, soin) => {
    const { get, set } = banc(minuit - 1, composer(livre, { coeur: '5e', regles: { 'voyage-privation-de-sommeil': false } }));
    const combattant = structuredClone(get().party[0]);
    poserLesBlessures(get().party[0], { ...get().party[0].wounds, current: combattant.wounds.max });
    poserLesBlessures(combattant, { ...combattant.wounds, current: combattant.wounds.max - manque });
    set({ battle: { combatants: [combattant], order: ['h'], turn: 0, round: 1, log: [], over: null } as never });
    get().avancerLeTemps(1);
    expect(get().deferredUpkeepQueue.map((e) => e.kind)).toContain('recuperation');
    expect(get().pendingCascade).toBeNull();
    if (soin) expect(applyHealWounds(combattant, soin, [], {}, cat)).toBe(Math.min(soin, manque));
    poserLesBlessures(combattant, { ...combattant.wounds, current: combattant.wounds.current - 3 });
    openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
    expect(get().deferredUpkeepQueue).toHaveLength(0);
    expect(draineEtapes(get, 40, () => 1).filter((e) => e.kind === 'recuperation')).toHaveLength(1);
    expect(get().party[0].wounds.current).toBe(combattant.wounds.max - 3);
    expect(get().party[0].recuperationsEnAttente).toBeUndefined();
  });
});
