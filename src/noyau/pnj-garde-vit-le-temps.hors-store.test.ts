/**
 * LE PNJ GARDÉ VIT LE TEMPS COMME UN HÉROS (#5350) : la fiche gardée d'un PNJ de scène (`fichesDesPnj`) passe ses Tests
 * différés d'entretien (récupération de la nuit, fin de maladie) et ses Rounds écoulés hors combat (agonie, fin de
 * Round), joués d'office, où que soit sa scène ; hébergé le temps de ses étapes (`pnjsHeberges`), il revient au registre
 * sous SA scène. LDB 18 l.294 ; LDB 20 l.194 ; LDB 18 l.15 ; LDB 16 l.92. La sœur, la Fièvre et la Plaie sont celles que
 * ce fichier déclare (`pnjPriant.testkit.ts`).
 */
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { garderLesFichesDesPnj } from './combatPlacement';
import { sleepParty } from './restFlow';
import { refusDeSauvegarde, snapshotSave, exporterLaSauvegarde, lireSave, chargerLaSave } from './persistance/save';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { SOEUR, poserLaPrierePnj, sansPriere } from './pnjPriant.testkit';
import { applyOps } from '../engine/ops';
import { testValue } from '../engine/skills';
import { clampTarget, cibleDuTest } from '../engine/tests';
import { bonus, effectiveChar } from '../engine/characteristics';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { MINUTES_PER_DAY } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { initialNet, type NetState } from './etat';
import { fixtureText } from '../i18n/fixtureText';
import type { Disease } from '../engine/disease';
import type { Scene } from './monde/scene';
import { COND } from '../engine/etatsNommes';

poserLaPrierePnj();

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
/** La Fièvre de fixture : une maladie dont la fin de Durée se joue par un Test. */
const FIEVRE = {
  id: 'fievre-de-fixture', type: 'maladies', label: 'Fièvre de fixture', desc: '', contractDifficulty: 'facile',
  incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [{ symptom: 'persistant', difficulty: 'facile' }], source: SOURCE,
} as const;
/** La Plaie de fixture : un État qui fait perdre 1 Blessure à chaque fin de Round. */
const PLAIE = {
  id: 'plaie-de-fixture', type: 'etats', label: 'Plaie de fixture', desc: '', source: SOURCE, persistsAfterCombat: true, icon: 'etat/empoisonne',
  effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } } }],
} as const;
poserLeDataset('maladies', (livre) => [...livre, FIEVRE as never]);
poserLeDataset('etats', (livre) => [...livre, PLAIE as never]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

const CHEZ_LA_SOEUR = 'chez-la-soeur';
const depart = () => testScene().entities.find((e) => e.kind === 'heroStart')!;
/** La scène de la sœur, et sa rencontre sans elle. */
const sceneDeLaSoeur = (): Scene => ({ ...testScene(), id: CHEZ_LA_SOEUR, entities: [depart(), SOEUR, sansPriere('brute')], encounters: [{ id: 'enc-brute', members: [{ entityId: { id: 'brute' } }] }] });
const AILLEURS: Scene = { ...testScene(), id: 'ailleurs', entities: [depart()], encounters: [] };
const AVEC_MJ: Partial<NetState> = { mode: 'hote', mySeat: 0, gmSeat: 0 };

const s = () => banc.getState();

/** Le groupe du soldat entre dans la scène de la sœur. */
function monte(net: Partial<NetState> = {}): void {
  banc.setState({ party: [groupeDeScenario(idsDeTest, ['soldat'])[0]], battle: null, pendingCascade: null, journal: [], net: { ...initialNet(), ...net } });
  s().lancerLaScene(sceneDeLaSoeur());
}
const soeur = (): Combatant => ficheDuPnjDeScene(s(), 'soeur', null)!;
/** La fiche gardée de la sœur sous sa scène, lue au registre. */
const auRegistre = (): Combatant | undefined => s().fichesDesPnj.find((g) => g.sceneId === CHEZ_LA_SOEUR && g.fiche.id === 'soeur')?.fiche;
/** La sœur, changée par `changer`, gardée au registre. */
function garder(changer: (c: Combatant) => void): void {
  const fiche = soeur();
  changer(fiche);
  garderLesFichesDesPnj(banc.getState, banc.setState, [fiche]);
}
const blesser = (n: number) => (c: Combatant): void => { applyOps(c, [{ op: 'wounds', amount: n, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: s().forgerUnId }); };
/** La Fièvre en fin de Durée dans l'heure. */
const fievreFinissante = (c: Combatant): void => { c.diseases = [{ id: FIEVRE.id, symptoms: [...FIEVRE.symptoms], phase: 'active', minutesLeft: 60, durationMinutes: MINUTES_PER_DAY, persistDifficulty: 'facile' } satisfies Disease]; };
/** La cible du Test de récupération de `c` : Résistance Accessible (+20). LDB 18 l.294 */
const cibleDeRecuperation = (c: Combatant): number => clampTarget(cibleDuTest(testValue(c, { skill: { id: 'resistance' } }) + modificateurDeDifficulte('accessible', '4e'))).target;
const be = (c: Combatant): number => bonus(effectiveChar(c, 'endurance'));

describe('la nuit de la sœur gardée blessée : son Test de récupération, une fois', () => {
  it('nuit d’office : l’étape à son nom se joue d’office ; à 0 DR, sa fiche gagne BE une fois, sans journée de repos (LDB 18 l.294)', () => {
    monte();
    garder(blesser(11));
    const avant = soeur();
    imposerLesD100(cibleDeRecuperation(avant));
    sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
    draineCascade(s);
    expect(soeur().wounds.current).toBe(avant.wounds.current + be(avant));
    expect(faitsDe(s().journal)).toContainEqual({ genre: 'blessures', cible: avant.id, camp: campOf(avant), valeur: be(avant) });
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('nuit interactive : la même étape, et la sœur revient au registre à la clôture', () => {
    monte();
    garder(blesser(11));
    const avant = soeur();
    s().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    s().fenetreValider('repos');
    expect(s().pnjsHeberges.map((h) => h.fiche.id)).toEqual(['soeur']);
    draineCascade(s, 50, () => cibleDeRecuperation(avant));
    expect(soeur().wounds.current).toBe(avant.wounds.current + be(avant));
    expect(s().pnjsHeberges).toEqual([]);
  });
});

describe('la maladie de la sœur gardée guérit par son Test de fin', () => {
  it('le jour franchi ouvre l’étape de fin de Durée ; réussie, la Fièvre quitte sa fiche gardée (LDB 20 l.194)', () => {
    monte();
    garder(fievreFinissante);
    imposerLesD100(1);
    s().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(s, 50, () => 1);
    expect(auRegistre()?.diseases).toEqual([]);
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('la sœur d’une AUTRE scène : même voie, son issue s’écrit sous SA scène', () => {
    monte();
    garder(fievreFinissante);
    s().entrerDansLaScene(AILLEURS);
    imposerLesD100(1);
    s().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(s, 50, () => 1);
    expect(s().fichesDesPnj.map((g) => [g.sceneId, g.fiche.id, g.fiche.diseases ?? []])).toEqual([[CHEZ_LA_SOEUR, 'soeur', []]]);
    expect(s().pnjsHeberges).toEqual([]);
  });
});

describe('les Rounds écoulés de la sœur gardée', () => {
  it('à 0 Blessure, deux pas de temps séparés : ses Rounds à 0 s’accumulent et elle tombe Inconsciente comme un héros (LDB 18 l.15)', () => {
    monte();
    garder(blesser(99));
    const rounds = be(soeur()) - 1;
    s().avancerLeTemps(rounds * TIME_COST.combatRound);
    expect(soeur().roundsAtZero).toBe(rounds);
    expect(hasCondition(soeur(), COND.inconscient)).toBe(false);
    s().avancerLeTemps(2 * TIME_COST.combatRound);
    expect(soeur().roundsAtZero).toBe(rounds + 2);
    expect(hasCondition(soeur(), COND.inconscient)).toBe(true);
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('morte d’Hémorragie loin de sa scène, la sœur la quitte : au retour, ni entité ni fiche gardée (LDB 16 l.105 ; LDB 17 l.29)', () => {
    monte();
    garder((c) => {
      blesser(99)(c);
      c.fate = 0;
      applyOps(c, [{ op: 'condition', id: { id: COND.hemorragique }, value: 9 }, { op: 'condition', id: { id: COND.inconscient }, value: 1 }], { auteurId: null, idNeuf: s().forgerUnId });
    });
    s().entrerDansLaScene(AILLEURS);
    imposerLesD100(13);
    s().avancerLeTemps(TIME_COST.combatRound);
    expect(s().fichesDesPnj).toEqual([]);
    s().quitterLaScene(CHEZ_LA_SOEUR);
    expect(s().scene?.entities.map((e) => e.id)).toEqual([depart().id, 'brute']);
    expect(ficheDuPnjDeScene(s(), 'soeur', null)).toBeUndefined();
  });

  it('un État à effet de fin de Round s’applique à chaque Round écoulé', () => {
    monte();
    garder((c) => { projeterLesEtats(c, [...c.conditions, { id: PLAIE.id, value: 1 } as never]); });
    const avant = soeur().wounds.current;
    s().avancerLeTemps(3 * TIME_COST.combatRound);
    expect(soeur().wounds.current).toBe(avant - 3);
    expect(s().pnjsHeberges).toEqual([]);
  });
});

describe('l’hébergement et ses sorties', () => {
  it('sous bataille, rien n’est hébergé : la sœur hors de la bataille ne joue pas son Test, ses Blessures attendent (LDB 18 l.294)', () => {
    monte();
    garder(blesser(11));
    const avant = soeur();
    s().lancerLeCombat('enc-brute', undefined, { noSurprise: true });
    banc.abandonner();
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(s().pnjsHeberges).toEqual([]);
    expect(auRegistre()?.wounds.current).toBe(avant.wounds.current);
  });

  it('avec MJ, l’étape attend son siège : ce que le temps et la partie écrivent sur l’hébergée la suit au registre (LDB 72 l.18)', () => {
    monte(AVEC_MJ);
    garder((c) => {
      blesser(11)(c);
      applyOps(c, [{ op: 'condition', id: { id: 'a-terre' }, value: 1, durationHours: 25 }], { idNeuf: s().forgerUnId, now: s().gameTime } as never);
    });
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(s().pnjsHeberges.map((h) => [h.sceneId, h.fiche.id])).toEqual([[CHEZ_LA_SOEUR, 'soeur']]);
    expect(hasCondition(soeur(), COND.aTerre)).toBe(true);
    s().avancerLHorloge(120);
    expect(hasCondition(soeur(), COND.aTerre)).toBe(false);
    garder((c) => { c.sinPoints = 2; });
    expect(soeur().sinPoints, 'l’écriture d’une fiche hébergée va à l’hébergée').toBe(2);
    draineCascade(s, 50, () => 50);
    expect(s().pnjsHeberges).toEqual([]);
    expect(hasCondition(auRegistre()!, COND.aTerre)).toBe(false);
    expect(auRegistre()?.sinPoints).toBe(2);
  });

  it('avec MJ, entre deux étapes de la sœur, sa fiche se lit sur l’hébergée : la Fièvre guérie d’abord, la récupération ensuite (LDB 20 l.194 ; LDB 18 l.294)', () => {
    monte(AVEC_MJ);
    garder((c) => { blesser(11)(c); fievreFinissante(c); });
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(s().pendingCascade?.participants.map((st) => st.kind)).toEqual(['maladie-persistance']);
    avanceEtapeCascade(s, () => 1);
    expect(soeur().diseases).toEqual([]);
    expect(s().pendingCascade?.participants.map((st) => st.kind), 'le bilan du jour, puis sa récupération').toEqual(['round', 'recuperation']);
    expect(s().pnjsHeberges.map((h) => h.fiche.id)).toEqual(['soeur']);
    draineCascade(s, 50, () => 1);
    expect(auRegistre()?.diseases).toEqual([]);
  });

  it('la sauvegarde pendant l’étape de la sœur s’écrit, sa fiche courante comprise (#5350)', () => {
    monte(AVEC_MJ);
    garder((c) => {
      blesser(11)(c);
      c.traumas = [{ uid: 'd', label: 'Déchirure de fixture', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 5, recoveryTotal: 5 }];
      c.criticalWounds = 1;
    });
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(s().pnjsHeberges.map((h) => h.fiche.id)).toEqual(['soeur']);
    expect(refusDeSauvegarde(s())).toBeNull();
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), 'x')), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat } = chargerLaSave(lue);
    expect(ficheDuPnjDeScene(etat, 'soeur', null)?.traumas?.map((x) => x.recoveryDays)).toEqual([4]);
  });
});
