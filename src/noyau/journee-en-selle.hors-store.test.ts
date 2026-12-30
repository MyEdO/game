/** La journée en selle au-delà de l'endurance des bêtes, jouée à la porte. EDOC 043 l.7-39 */
import { beforeEach, describe, expect, it } from 'vitest';
import { drDuPourcentage } from '../engine/politiqueDuCoeur';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { stacks } from '../engine/pionsDEtat';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { possessionLabel, type Possession } from '../engine/possession';
import type { MountInjury } from '../engine/mountTravel';
import type { Combatant } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { t } from '../i18n';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applierDe } from './cascade';
import { deAuDR, draineCascade, draineEtapes } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { porteurParId } from './monde/combatants';
import type { CascadeStep } from './pendings/cascade';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const BETE = 'm1';
const PB = 40;
const cavalier = (): Combatant => blessuresSurLeProfil({
  id: 'h', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(PB), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4,
}) as Combatant;

/** Le Palefroi (BE 4 : 2 h au galop, 21 km/h) ou le Chien de trait dressé à la monte (BE 2 : 1 h au galop, 12 km/h). */
const monture = (creature: 'cheval-de-monte' | 'chien-de-trait', mountInjury?: MountInjury): Possession => ({
  uid: BETE, ownerId: 'h', nature: 'bete', ref: { id: creature }, location: { kind: 'avec-son-proprietaire' }, items: [], mountInjuries: mountInjury && [mountInjury],
  ...(creature === 'chien-de-trait' ? { learnedTraits: ['dresse-monture'] } : {}),
}) as Possession;

function partir(bete: Possession, km: number, allure: 'pas' | 'trot' | 'galop' = 'galop'): void {
  reglerLaPartie('voyage-allures', true);
  const scene = (id: string, label: string) => Object.assign(emptyScene('scene-test', 10, 10), { id, label });
  banc.setState({ party: [cavalier()] });
  banc.getState().chargerLeProjet({
    scenes: [scene('sa', 'Village A'), scene('sb', 'Bourg B')], entryId: 'sa', projet: null,
    worldMap: {
      id: 'carte-test', label: 'Carte',
      places: [
        { id: lieuDeTest('pa'), label: 'Village A', pos: { x: 20, y: 50 }, scene: { id: 'sa' } },
        { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 70, y: 40 }, scene: { id: 'sb' } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes: ['pied'], perilDie: 0 }],
    },
  });
  banc.setState({ possessions: [bete] });
  banc.getState().partirEnVoyage('r1', 'monture', { allure });
}

const enSelle = (): CascadeStep[] => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind.startsWith('rythmeEnSelle'));
const laBete = () => porteurParId(banc.getState(), BETE)!;
const extenues = () => stacks(laBete(), COND.extenue);
const etats = () => laBete().conditions.map((c) => c.id);
const registre = () => banc.getState().possessions.find((p) => p.uid === BETE) as Possession & { nature: 'bete' };
const incident = (id: string, levee?: true): EntreeDuJournal =>
  entreeDeDonnee({ category: 'incidentsMonture', id }, { nature: 'sequelleDeMonte', animal: possessionLabel(registre(), banc.getState().catalogue) as never, ...(levee ? { levee } : {}) });

/** L'étape `step` jouée avec son issue : ce qu'elle applique et les étapes de selle qu'elle insère. */
function jouer(step: CascadeStep, champs: Partial<CascadeStep>) {
  const jouee = Object.assign({ ...step }, champs);
  const out = applierDe(step.kind)!(banc.getState, banc.setState, jouee, banc.getState().party[0], { steps: [jouee], index: 0 });
  return { applique: out?.applique ?? [], insert: [...(out?.insert ?? [])] };
}
const tester = (step: CascadeStep, success: boolean) => jouer(step, { result: { roll: success ? 1 : 99, target: step.target!, sl: success ? 1 : -1, success } } as Partial<CascadeStep>);
const tirer = (step: CascadeStep, id: string) => jouer(step, { table: { ...step.table!, result: { id, roll: 1, die: 1, lines: [] } } } as Partial<CascadeStep>);
/** L'étape du tirage des Incidents de monte, la première heure de trop ratée. */
const ouvrirLeTirage = (bete: Possession, km = 80) => { partir(bete, km); return tester(enSelle()[0], false).insert[0]; };

describe('la journée en selle au-delà de l’endurance (EDOC 043 l.7-11)', () => {
  it('dans l’endurance de l’allure : ni État ni Test', () => {
    partir(monture('cheval-de-monte'), 40);
    expect(enSelle()).toEqual([]);
    expect(extenues()).toBe(0);
  });

  it('la première heure de trop : un État Exténué, puis le Test de Résistance Intermédiaire de la bête', () => {
    partir(monture('cheval-de-monte'), 80);
    expect(extenues()).toBe(1);
    expect(enSelle()).toEqual([expect.objectContaining({ kind: 'rythmeEnSelle', actorId: BETE, difficulty: 'intermediaire', meta: { beteLiee: BETE, hours: 1 } })]);
  });

  it('chaque heure de trop a son État et son Test, la dernière clôt la chaîne', () => {
    partir(monture('cheval-de-monte'), 80);
    const { insert: [seconde, ...reste] } = tester(enSelle()[0], true);
    expect(reste).toEqual([]);
    expect(seconde).toMatchObject({ kind: 'rythmeEnSelle', actorId: BETE, meta: { hours: 0 } });
    expect(extenues()).toBe(2);
    expect(tester(seconde, true)).toEqual({ applique: [], insert: [] });
    expect(extenues()).toBe(2);
  });

  it('l’échec : un nouvel État Exténué et un tirage des Incidents de monte, à la main du cavalier', () => {
    partir(monture('cheval-de-monte'), 80);
    const { insert } = tester(enSelle()[0], false);
    expect(extenues()).toBe(2);
    expect(insert).toEqual([expect.objectContaining({ kind: 'rythmeEnSelleIncident', actorId: 'h', table: { tableId: 'incidents-monte' } })]);
  });

  it('plus d’États Exténué que le BE : la bête s’effondre, et son dernier Test ne porte aucun modificateur', () => {
    partir(monture('chien-de-trait'), 36);
    const tirage = tester(enSelle()[0], false).insert[0];
    const [seconde] = tester(tirer(tirage, 'perte-d-un-fer').insert[0], true).insert;
    expect(extenues()).toBe(3);
    const { insert: [dernier, ...reste] } = tester(seconde, true);
    expect(reste).toEqual([]);
    expect(etats()).toEqual([COND.extenue, COND.sonne, COND.aTerre]);
    expect(dernier).toMatchObject({ kind: 'rythmeEnSelleEpuisement', actorId: BETE, base: 20, target: 20 });
    expect(dernier.mods ?? []).toEqual([]);
    expect(tester(dernier, true)).toEqual({ applique: [], insert: [] });
    expect(registre().destroyed).toBeFalsy();
    const mort = tester(dernier, false).applique;
    expect(registre().destroyed).toBe(true);
    expect(mort).toEqual([expect.objectContaining({ sorte: 'fait', source: expect.objectContaining({ libelle: t('tf.mortDEpuisement') }) })]);
  });
});

describe('le tirage des Incidents de monte (EDOC 043 l.13-39)', () => {
  it('Sangle cassée : la bête la garde, son cavalier teste Chevaucher Complexe', () => {
    const tirage = ouvrirLeTirage(monture('cheval-de-monte'));
    const { applique, insert } = tirer(tirage, 'sangle-cassee');
    expect(applique).toEqual([incident('sangle-cassee')]);
    expect(registre().mountInjuries).toEqual(['sangle-cassee']);
    expect(insert).toEqual([expect.objectContaining({ kind: 'rythmeEnSelleChute', actorId: 'h', difficulty: 'complexe', meta: { beteLiee: BETE, hours: 1, chuteMetres: 2 } })]);
    expect(insert[0].mods ?? []).toEqual([]);
  });

  it('la Sangle déjà cassée pèse −20 sur le Test de Chevaucher suivant (EDOC 043 l.39)', () => {
    const { insert: [chute] } = tirer(ouvrirLeTirage(monture('cheval-de-monte', 'sangle-cassee')), 'perte-d-un-fer');
    expect(chute.mods).toEqual([expect.objectContaining({ value: -20, ref: { category: 'incidentsMonture', id: 'sangle-cassee' } })]);
  });

  it('au cœur 5e, le même malus passe au DR (CRB 116 l.17-19)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const { insert: [chute] } = tirer(ouvrirLeTirage(monture('cheval-de-monte', 'sangle-cassee')), 'perte-d-un-fer');
    expect(JSON.stringify(chute)).toContain(`"dr":${drDuPourcentage(-20)}`);
    expect((chute.mods ?? []).some((m) => m.value === -20)).toBe(false);
  });

  it('le cavalier qui se tient en selle poursuit la journée ; celui qui rate tombe de 2 mètres', () => {
    const chute = tirer(ouvrirLeTirage(monture('cheval-de-monte')), 'sangle-cassee').insert[0];
    const avant = banc.getState().pendingCascade!.participants.length;
    expect(tester(chute, true).insert).toEqual([expect.objectContaining({ kind: 'rythmeEnSelle', meta: { beteLiee: BETE, hours: 0 } })]);
    expect(banc.getState().pendingCascade!.participants).toHaveLength(avant);
    tester(chute, false);
    expect(banc.getState().pendingCascade!.participants.length, 'les Dégâts de la chute se jouent').toBeGreaterThan(avant);
  });

  it('les Dégâts de la chute se jouent avant l’heure de route suivante', () => {
    partir(monture('cheval-de-monte'), 80);
    const blessures: number[] = [];
    draineEtapes(banc.getState, 80, (e, rangee) => {
      if (e.kind === 'rythmeEnSelle') blessures.push(banc.getState().party[0].wounds.current);
      return e.table || e.de ? 1 : deAuDR(rangee ?? e, -2);
    });
    expect(blessures).toHaveLength(2);
    expect([blessures[0], blessures[1] < PB]).toEqual([PB, true]);
  });

  it('Boiteux : la bête ne porte plus personne, sa journée s’arrête', () => {
    expect(tirer(ouvrirLeTirage(monture('cheval-de-monte')), 'boiteux')).toEqual({ applique: [incident('boiteux')], insert: [] });
    expect(registre()).toMatchObject({ mountInjuries: ['boiteux'] });
    expect(registre().destroyed).toBeFalsy();
  });

  it('Patte brisée : la bête est abandonnée sur la route', () => {
    const { applique, insert } = tirer(ouvrirLeTirage(monture('cheval-de-monte')), 'patte-brisee');
    expect(insert).toEqual([]);
    expect(applique[0]).toEqual(incident('patte-brisee'));
    expect(applique[1]).toMatchObject({ sorte: 'fait', source: { libelle: t('tf.abandonSurLaRoute') } });
    expect(registre().destroyed).toBe(true);
  });
});

describe('le pied dans l’étrier, en route (EDOC 043 l.41-47)', () => {
  /** Les États du cavalier que le journal dit, dans l'ordre. */
  const dits = () => banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.cible === 'h' ? [`${e.fait.id} ${e.fait.valeur}`] : []));
  it.each([
    [-6, -1, ['a-terre 1', 'pied-dans-l-etrier 1', 'traine-au-sol 1', 'empetre 1', 'traine-au-sol -1', 'empetre -1', 'pied-dans-l-etrier -1']],
    [-6, 1, ['a-terre 1']],
    [-2, -1, ['a-terre 1']],
  ])('la selle quittée à %i DR, l’Esquive à %i : un Round traîné, dit en entier, puis le pied dégagé', (selle, esquive, etatsDits) => {
    partir(monture('cheval-de-monte'), 60);
    draineEtapes(banc.getState, 80, (e, rangee) => (e.table || e.de ? 1 : deAuDR(rangee ?? e, e.kind === 'rythmeEnSelleChute' ? selle : e.kind === 'testDeclenche' ? esquive : -1)));
    expect(dits()).toEqual(etatsDits);
    expect(banc.getState().party[0].conditions.map((c) => c.id)).toEqual(['a-terre']);
  });
});

describe('la chaîne jouée de bout en bout', () => {
  it('sous plusieurs graines, le trajet au galop se joue sans rester pris, et la bête perd son Exténué à la nuit', () => {
    for (let graine = 1; graine <= 12; graine++) {
      seedBattleRng(graine);
      partir(monture('chien-de-trait'), 60);
      draineCascade(banc.getState);
      expect(enSelle().filter((s) => !s.result && !s.table?.result), `graine ${graine}`).toEqual([]);
    }
  });

  it('l’étape remet en état la bête menée, et le dit', () => {
    partir(monture('cheval-de-monte', 'perte-d-un-fer'), 12, 'pas');
    expect(registre().mountInjuries).toEqual([]);
    expect(banc.getState().journal).toContainEqual(incident('perte-d-un-fer', true));
  });
});
