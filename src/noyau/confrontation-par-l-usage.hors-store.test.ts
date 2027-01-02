/**
 * Une psychologie à Cible que l'usage d'un objet confronte, et son manque de jour en jour : le Groupe de l'objet utilisé ouvre le
 * Test de son porteur, l'échec joue les effets de l'instance pour sa seule Cible, et la restriction ne vaut que l'affliction
 * active. ADE II 08 l.166-168 ; #3257
 * Fixtures : une psychologie, son Trait, le Talent qui le confère, deux Groupes et un objet qui porte le premier.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { conditionGating } from '../engine/porteeDUnTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { poserLInventaire } from '../engine/items/pose';
import { MINUTES_PER_DAY } from '../engine/clock';
import { applyOps } from '../engine/ops';
import { ciblePsy } from '../engine/psych/ciblage';
import { parsePsychTraits } from '../engine/psych/registry';
import type { Combatant } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaCompagnie, reserveDuHeros } from './compagnies';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';

const source = { book: 'LDB', page: 0 };
const MANIE = 'manie-de-test', DU_PREMIER = 'premier-de-test', DU_SECOND = 'second-de-test', FIOLE = 'fiole-de-test';
const ops = (...o: unknown[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const ELLE = { id: '$arg' };

poserLeDataset('groups', (livre) => [...livre, ...[DU_PREMIER, DU_SECOND].map((id) => ({ id, type: 'groups', label: id, source }) as never)]);
poserLeDataset('psychologies', (livre) => [...livre, {
  id: MANIE, type: 'psychology', label: MANIE, targets: ['groupe'], resolution: 'simple', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' },
  manque: 'en-manque', gating: { action: 'none' }, marqueCouleur: '#808080', rendu: null, source,
  effects: [{ trigger: 'onEtatPsychologique', psychType: MANIE, on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: { kind: 'roundDeCombat' } }, alors: ops(
    { op: 'effetDurable', effet: 'vice-au-grand-jour', sansEcheance: true, finDeScene: true },
    { op: 'endPsych', instance: 'courante' }, { op: 'leverLEffetDurable', effet: 'en-manque', groupe: ELLE }, { op: 'effetDurable', effet: 'vice-assouvi', groupe: ELLE, durationHours: 24 }) } }],
} as never]);
poserLeDataset('traits', (livre) => [...livre, {
  id: MANIE, type: 'traits', label: MANIE, specsSource: 'ciblesPsy', capabilities: { psychType: MANIE }, rendu: null, source,
  effects: [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: { kind: 'has', who: 'target', what: 'effet', effet: 'vice-assouvi', groupe: ELLE } },
    alors: ops({ op: 'effetDurable', effet: 'en-manque', groupe: ELLE, cumul: true, sansEcheance: true, passive: [{ op: 'testMod', amount: -20, contexte: 'psych' }] }) } }],
} as never]);
poserLeDataset('talents', (livre) => [...livre, {
  id: MANIE, type: 'talents', label: MANIE, max: 1, specsSource: 'ciblesPsy', confereTrait: { id: MANIE }, source,
} as never]);
poserLeDataset('trappings', (livre) => [...livre, {
  id: FIOLE, type: 'trappings', label: FIOLE, accord: 'feminin', categorie: 'trapping', enc: 0, availability: 'commune', qualities: [], source, groupes: [DU_PREMIER],
  consumable: ops({ op: 'condition', id: { id: 'assourdi' }, value: 1 }),
} as never]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();
const porteur = (): Combatant => g().party[0];
const manques = (groupe: string) => (porteur().activeEffects ?? []).filter((e) => e.effectId === 'en-manque' && e.groupe === groupe).length;

/** Le héros aux deux manies, la première par son Trait et la seconde par son Talent, ou sans aucune ; `calme` en Force Mentale,
 *  deux fioles. */
function maniaque(calme: number, manies = true): void {
  const traits = (manies ? [{ id: MANIE, arg: DU_PREMIER }] : []) as never;
  const h = combattantDeTest({
    id: 'h', label: 'Hans', camp: 'groupe', traits, ...parsePsychTraits(traits, g().catalogue), talents: manies ? [{ talentId: MANIE, spec: DU_SECOND, times: 1 }] : [],
  });
  h.characteristics = { ...h.characteristics, 'force-mentale': calme };
  poserLInventaire(h, [1, 2].map((n) => ({ ...itemFromTrappingById(FIOLE as never, idsDeTest)!, uid: `fiole-${n}` })));
  banc.setState({ party: [h], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [], pendingCascade: null });
}
const jouerLeTest = (): void => { g().jetLancer('cascadeEnBande', 'h'); g().jetValider('cascade'); };

describe('l’usage d’un objet confronte à ses Groupes la psychologie de qui s’en sert (ADE II 08 l.168)', () => {
  it('le Test s’ouvre après l’usage, pour la seule Cible de l’objet', () => {
    maniaque(90);
    g().utiliserLObjet('fiole-1');
    expect(g().pendingCascade?.participants.map((e) => e.psychologieDeRencontre)).toEqual([expect.objectContaining({ kind: MANIE, cible: ciblePsy.groupe(DU_PREMIER) })]);
  });

  it('sans la psychologie, aucun Test', () => {
    maniaque(90, false);
    g().utiliserLObjet('fiole-1');
    expect(g().pendingCascade).toBeNull();
  });

  it('chaque usage confronte à neuf, le Test précédent réussi (« Chaque fois que vous êtes confronté à la Cible »)', () => {
    maniaque(90);
    g().utiliserLObjet('fiole-1');
    jouerLeTest();
    expect(porteur().psychState).toEqual([expect.objectContaining({ type: MANIE, active: false })]);
    g().utiliserLObjet('fiole-2');
    expect(g().pendingCascade?.participants.map((e) => e.psychologieDeRencontre)).toEqual([expect.objectContaining({ kind: MANIE, cible: ciblePsy.groupe(DU_PREMIER) })]);
  });

  it('chaque jour complet ajoute un cumul par Cible ; l’abandon lève celui de sa seule Cible et suspend son décompte 24 heures', () => {
    maniaque(1);
    g().avancerLHorloge(3 * MINUTES_PER_DAY);
    expect([manques(DU_PREMIER), manques(DU_SECOND)]).toEqual([3, 3]);
    g().utiliserLObjet('fiole-1');
    jouerLeTest();
    expect([manques(DU_PREMIER), manques(DU_SECOND)]).toEqual([0, 3]);
    g().avancerLHorloge(MINUTES_PER_DAY);
    expect([manques(DU_PREMIER), manques(DU_SECOND)]).toEqual([0, 4]);
    g().avancerLHorloge(MINUTES_PER_DAY);
    expect([manques(DU_PREMIER), manques(DU_SECOND)]).toEqual([1, 5]);
  });
});

describe('un héros en réserve va de lui-même à la Cible qui lui manque (ADE II 08 l.168 ; MyEdO/game#8136)', () => {
  const enReserve = () => reserveDuHeros(g(), 'r')!.membre.heros;
  const effets = (id: string) => (enReserve().activeEffects ?? []).filter((e) => e.effectId === id).length;
  /** Le maniaque au groupe, et son pareil en réserve, d'une compagnie de l'IA ou du groupe (`auGroupe`). */
  function avecUnAbsent(auGroupe = false): void {
    maniaque(1);
    const reserve = [{ heros: { ...structuredClone(porteur()), id: 'r', label: 'Otto' }, lieu: null }];
    banc.setState((s) => ({ profilsDeCompagnie: { absents: { effectif: 1, recrues: [], periode: 365 * MINUTES_PER_DAY } as never }, compagnies: auGroupe ? avecLaCompagnie(s.compagnies, s.compagnieDuGroupe, (c) => ({ ...c, reserve }))
      : [...s.compagnies, { id: 'ia', label: 'Autre', reserve, position: { lieu: lieuDeTest('ailleurs') }, pilotage: { profil: 'absents' as never, dernierTour: 0 } }] }));
  }

  it.each([['il s’y abandonne : le manque est levé et nul témoin n’en est gardé', 90, [0, 2, 0]], ['il y résiste : le manque demeure', 3, [6, 0, 0]]])('l’entretien lui fait jouer son Test sans fenêtre ; %s', (_, face, attendus) => {
    avecUnAbsent();
    lesDesA(5, face, () => g().laisserPasserLeTemps(3 * MINUTES_PER_DAY));
    expect([effets('en-manque'), effets('vice-assouvi'), effets('vice-au-grand-jour')]).toEqual(attendus);
    expect(manques(DU_PREMIER)).toBe(3);
    expect(g().pendingCascade?.participants.some((e) => e.psychologieDeRencontre) ?? false).toBe(false);
  });

  it('qui a résisté affronte son manque de nouveau le lendemain', () => {
    avecUnAbsent();
    const jour = (face: number) => { banc.setState({ pendingCascade: null }); lesDesA(5, face, () => g().laisserPasserLeTemps(MINUTES_PER_DAY)); return effets('en-manque'); };
    expect([jour(3), jour(3), jour(90)]).toEqual([2, 4, 0]);
  });

  it('en réserve du groupe, son Test s’ouvre à son joueur', () => {
    avecUnAbsent(true);
    g().laisserPasserLeTemps(MINUTES_PER_DAY);
    expect(g().pendingCascade?.participants.filter((e) => e.psychologieDeRencontre).map((e) => e.actorId)).toEqual(['r', 'r']);
  });
});

describe('la restriction d’une affliction ciblée ne vaut qu’active (LDB 21 l.9)', () => {
  it.each([[true, true], [false, false]])('active %s : l’Action perdue %s', (active, perdue) => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    const cat = g().catalogue;
    applyOps(H, [{ op: 'beginPsych', psychType: { id: MANIE }, target: { id: DU_PREMIER }, active } as never], { catalogue: cat } as never);
    expect(!!conditionGating(reluDans(g, H), cat).noAction).toBe(perdue);
  });
});
