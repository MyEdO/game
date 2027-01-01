/** CRB 042 l.53-55 ; AA 42 l.5 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer } from '../../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../../engine/combattantDeTest.testkit';
import { hasCondition, projeterLesEtats } from '../../engine/conditions';
import { FIN } from '../../engine/journal.testkit';
import { nomDe } from '../../engine/nom';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from '../banc.testkit';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { applyOps } from '../../engine/ops';
import { faitsDe } from '../../engine/faits';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { advanceTurn } from './passageDuTour';
import { etatDeTourNeuf } from './tour';
import { checkBattleOver } from './finDeCombat';
import { deDeCombat } from '../ouvertureDuTour.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { emptyScene } from '../monde/sceneNeuve';

const source = { book: 'core-rulebook-5e', page: 185 };
const etat = { type: 'etats', marqueCouleur: '#779966', source } as const;
const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const documents = {
  ...base,
  'etats.json': [
    { ...etat, id: 'hemorragique', label: 'Saignement de test', perStack: true, effects: [{
      trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true, jusquAZero: true }] },
      },
    }] },
    { ...etat, id: 'autre-perte', label: 'Autre perte de test', effects: [{
      trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] },
      },
    }] },
    { ...etat, id: 'munition-logee', label: 'Munition du test' },
    { ...etat, id: 'inconscient', label: 'Inconscient de test', nonCumulable: true },
  ],
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance de test', characteristic: 'endurance', acces: 'base', source }],
  'stakes.json': ['combat-crb-hemorragie', 'combat-crb-agonie', 'combat-agonie', 'combat-aa-hemorragie'].map((id) => ({
    id, type: 'stakes' as const, label: id, cascade: 'combat' as const, template: 'Résister au saignement.', form: 'descripteur' as const, source,
  })),
} satisfies LivreDeTest;

function duel(pb: number, choix: { aa?: boolean; deux?: boolean; ennemi?: boolean; inconscient?: boolean; autrePerte?: boolean } = {}) {
  const catalogue = composer(documents, { coeur: '5e', regles: {
    ...SANS_DEROUTE, 'combat-mort-subite': 'off', ...(choix.aa ? { 'combat-aa-blessures': 'aa' } : {}),
  } });
  const { getState, setState } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const saigne = () => [{ id: 'hemorragique', value: 2, sourceId: 'source' }];
  const h = blesseDeTest(pb, {
    id: 'h', camp: 'groupe', pos: { x: 2, y: 2 }, fate: 1, conditions: choix.ennemi ? [] : saigne(),
  });
  if (choix.inconscient) projeterLesEtats(h, [...h.conditions, { id: 'inconscient', value: 1 }, ...(choix.autrePerte ? [{ id: 'autre-perte', value: 1 }] : [])]);
  const autre = combattantDeTest({ id: 'autre', camp: 'groupe', pos: { x: 4, y: 3 } });
  if (choix.deux) { poserLesBlessures(autre, { ...autre.wounds, current: 0 }); projeterLesEtats(autre, saigne()); }
  const e = blesseDeTest(choix.ennemi ? pb : 10, {
    id: 'e', camp: 'ennemis', pos: { x: 7, y: 7 }, porteurDeFiche: FICHE_DE_TEST, conditions: choix.ennemi ? saigne() : [],
  });
  const order = [e.id, h.id, autre.id];
  setState({
    party: [h, autre], mode: 'battle', scene: emptyScene('perte-de-sang'),
    battle: { ...etatDeTourNeuf(), combatants: [h, autre, e], order, baseOrder: [...order], turn: choix.inconscient ? 2 : 1, round: 1, log: [], over: null },
  });
  const bataille = () => getState().battle!;
  const actif = (id: string) => bataille().combatants.find((c) => c.id === id)!;
  const avancer = () => advanceTurn(getState, setState);
  const tests = () => getState().pendingCascade?.participants.filter((s) => s.kind === 'hemorragieInconscient') ?? [];
  return { getState, setState, avancer, bataille, actif, tests, catalogue };
}

describe('Résister au saignement (CRB 042 l.53-55)', () => {
  it('les pertes du Round amènent à zéro, les deux héros jettent avant la reprise unique du Round', () => {
    const { avancer, bataille, tests, getState, actif, catalogue } = duel(2, { deux: true });
    avancer();
    expect([bataille().order[bataille().turn], tests().length]).toEqual(['autre', 0]);
    avancer();
    expect([bataille().round, actif('h').wounds.current]).toEqual([1, 0]);
    expect(tests().map((s) => [s.actorId, s.result, s.target, s.stake])).toMatchObject(
      ['h', 'autre'].map((id) => [id, null, 30, { key: { dataset: 'combat', kind: 'combat-crb-hemorragie' } }]),
    );
    expect(avanceEtapeCascade(getState, () => 10)).toBe('hemorragieInconscient');
    expect(bataille().round).toBe(1);
    expect(draineCascade(getState, 20, () => 10).filter((k) => k === 'hemorragieInconscient')).toHaveLength(1);
    expect(bataille().round).toBe(2);
    expect(bataille().log.filter((e) => e.kind === 'round')).toHaveLength(1);
    expect(['h', 'autre'].map((id) => hasCondition(actif(id), 'inconscient', catalogue))).toEqual([false, false]);
  });

  it('à zéro dès son Tour, le héros ne jette qu’en fin de Round, puis un échec expose au d10 du même Round', () => {
    const { avancer, bataille, tests, getState, actif } = duel(0);
    avancer();
    expect([bataille().order[bataille().turn], tests().length]).toEqual(['autre', 0]);
    avancer();
    expect(tests()).toHaveLength(1);
    expect(getState().pendingFateSave).toBeNull();
    deDeCombat(1);
    avanceEtapeCascade(getState, () => 95);
    if (getState().pendingCascade?.repriseDuRound) avanceEtapeCascade(getState);
    expect(bataille().round).toBe(2);
    expect(actif('h').misHorsDeCombatPar).toBe('source');
    expect(getState().pendingFateSave).toMatchObject({ heroId: 'h', cause: { genre: 'hemorragie' } });
  });

  it('sans pilote, le jet de Résistance est résolu et journalisé une seule fois', () => {
    const { avancer, bataille, tests, actif, catalogue } = duel(0, { ennemi: true });
    deDeCombat(10);
    avancer();
    avancer();
    expect([bataille().round, tests().length, hasCondition(actif('e'), 'inconscient', catalogue)]).toEqual([2, 0, false]);
    expect(bataille().log.filter((e) => e.actorId === 'e' && e.entree.sorte === 'jet')).toMatchObject([
      { kind: 'information', entree: { reussi: true, camp: { sujet: { teste: { skill: { id: 'resistance' } }, difficulte: 'intermediaire' } } } },
    ]);
  });

  it('tant qu’il reste des Blessures après la perte des deux pions, aucun Test ne retient la fin du Round', () => {
    const { avancer, bataille, tests, actif } = duel(3);
    avancer();
    avancer();
    expect([actif('h').wounds.current, bataille().round, tests().length]).toEqual([1, 2, 0]);
  });

  it.each([{ aa: false }, { aa: true }])('Inconscient à PB positifs, Aux Armes $aa : la fin du Round prend la perte de chacun de ses États (AA 42 l.5)', ({ aa }) => {
    const { avancer, actif, tests, getState } = duel(4, { aa, inconscient: true, autrePerte: true });
    deDeCombat(30);
    avancer();
    expect([actif('h').wounds.current, tests().length, getState().pendingFateSave]).toEqual([1, 0, null]);
    expect(actif('h').conditions.find((e) => e.id === 'hemorragique')?.value).toBe(2);
  });

  it('dix pions puis zéro à la fin du Round laissent le choix de Destin avant le retrait', () => {
    const { avancer, actif, getState } = duel(2, { inconscient: true });
    projeterLesEtats(actif('h'), actif('h').conditions.map((e) => (e.id === 'hemorragique' ? { ...e, value: 10 } : e)));
    avancer();
    expect(getState().pendingFateSave).toMatchObject({ heroId: 'h', source: 'slow', cause: { genre: 'hemorragie' } });
    expect(actif('h').fate).toBe(1);
    getState().fenetreChoisir('destin', 'issue', 'survivre');
    expect([actif('h').fate, actif('h').exitReason, getState().pendingFateSave]).toEqual([0, 'destin', null]);
  });

  it.each([0, 1])('le dixième pion est inscrit avant le choix immédiat, même suivi d’un soin de %i PB', (soin) => {
    const { actif, getState, setState, catalogue, bataille } = duel(0, { inconscient: true });
    const h = actif('h');
    projeterLesEtats(h, h.conditions.map((e) => (e.id === 'hemorragique' ? { ...e, value: 9 } : e)));
    const journal = applyOps(h, [{ op: 'condition', id: { id: 'hemorragique' } }],
      { catalogue, auteurId: 'source', idNeuf: idsDeTest, round: 1 });
    expect(faitsDe(journal)).toMatchObject([{ genre: 'etat', valeur: 1, id: 'hemorragique' }]);
    if (soin) {
      applyOps(h, [{ op: 'heal', amount: soin }], { catalogue, auteurId: 'source', idNeuf: idsDeTest, round: 1 });
      expect([h.wounds.current, h.conditions.find((e) => e.id === 'hemorragique')?.value]).toEqual([1, 9]);
    }
    expect(checkBattleOver(getState, setState)).toBe(true);
    expect(getState().pendingFateSave).toMatchObject({ heroId: 'h', source: 'immediate', cause: { genre: 'hemorragie' } });
    expect(actif('h').fate).toBe(1);
    getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(actif('h').mortEnSuspens).toBeUndefined();
    expect([actif('h').fate, actif('h').dead, bataille().round]).toEqual([1, true, 1]);
  });

  it('un seul sauvetage quand le délai et le d10 sont mortels au même Round (CRB 038 l.92, CRB 042 l.55)', () => {
    const { avancer, actif, getState } = duel(2, { inconscient: true });
    actif('h').roundsAvantMortParCritiques = 1;
    deDeCombat(2);
    avancer();
    draineCascade(getState);
    expect(getState().pendingFateSave).toMatchObject({ heroId: 'h', cause: { genre: 'agonie' } });
    getState().fenetreChoisir('destin', 'issue', 'survivre');
    const h = actif('h');
    expect(getState().pendingFateSave).toBeNull();
    expect([h.fate, !!h.dead, h.roundsAvantMortParCritiques]).toEqual([0, false, undefined]);
    expect(h.conditions.some((e) => e.id === 'hemorragique' || e.id === 'extenue')).toBe(false);
  });

  it.each([2, 10])('déjà Inconscient, le héros atteint zéro et subit le d10 du même Round sur un résultat de %i', (de) => {
    const { avancer, actif, tests, getState } = duel(2, { inconscient: true });
    deDeCombat(de);
    avancer();
    draineCascade(getState);
    expect([actif('h').wounds.current, tests().length]).toEqual([0, 0]);
    if (de === 2) {
      expect(getState().pendingFateSave).toMatchObject({ heroId: 'h', cause: { genre: 'hemorragie' } });
    } else {
      expect(getState().pendingFateSave).toBeNull();
      expect(actif('h').conditions.find((e) => e.id === 'hemorragique')?.value).toBe(1);
    }
  });

  it('Aux Armes garde le Test à la fin du Tour du porteur et ne le répète pas à la fin du Round', () => {
    const { avancer, bataille, tests, getState } = duel(0, { aa: true });
    avancer();
    expect(tests()).toMatchObject([{ actorId: 'h', stake: { key: { kind: 'combat-aa-hemorragie' } } }]);
    draineCascade(getState, 20, () => 10);
    expect([bataille().round, bataille().order[bataille().turn]]).toEqual([1, 'autre']);
    avancer();
    expect([bataille().round, tests().length]).toEqual([2, 0]);
  });
});

describe('l’Hémorragie qui emporte au dixième pion se dit par le seul fait de mort (CRB 042 l.55 ; ISS 14 l.31 ; #6952)', () => {
  it('sous une Mort suspendue d’un Round, le dixième pion attend la frontière : la fin de l’effet, puis la mort', () => {
    const { avancer, actif, bataille, catalogue } = duel(0, { inconscient: true });
    const h = actif('h');
    h.fate = 0;
    applyOps(h, [{ op: 'deathWard' }], { catalogue, auteurId: null, idNeuf: idsDeTest, round: 1, label: 'Mort suspendue (fixture)', defaultDurationRounds: 1 });
    projeterLesEtats(h, h.conditions.map((e) => (e.id === 'hemorragique' ? { ...e, value: 9 } : e)));
    applyOps(h, [{ op: 'condition', id: { id: 'hemorragique' } }], { catalogue, auteurId: 'source', idNeuf: idsDeTest, round: 1 });
    expect([h.dead, h.conditions.find((e) => e.id === 'hemorragique')?.value], 'prémisse : vivant au dixième pion').toEqual([undefined, 10]);
    const depuis = bataille().log.length;
    avancer();
    expect(bataille().log.slice(depuis).filter((e) => e.actorId === 'h').map((e) => e.entree)).toEqual([
      FIN(h, 'Mort suspendue (fixture)'),
      { sorte: 'fait', fait: { genre: 'mort', cible: 'h', camp: 'groupe', cause: 'hemorragie', valeur: -1 }, nom: nomDe(h) },
    ]);
  });
});
