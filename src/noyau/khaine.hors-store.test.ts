/**
 * Le rituel de Khaine pris au lieu de culte, et l'état d'Aeskhaine. HEPG 49 l.23, l.45
 */
import { describe, expect, it } from 'vitest';
import type { Banc } from './banc.testkit';
import { ouvrirLeCombat } from './combatDeTest.testkit';
import { lieuEnVue } from './lieuEnVue';
import { aLEffetDurable, auLieuDeCulte, CULTE, toutJouer, traitsEnvers } from './cultes.testkit';
import { createHero } from '../engine/character';
import { effectiveChar } from '../engine/characteristics';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { sortieDeRencontre } from '../engine/persistence';
import { isFrenzyCapable } from '../engine/psychology';
import { varierLaReserve } from '../engine/talentEffects';
import { testScene } from '../scenes/test-fixture';

const RITUEL = 'priere-rituelle-a-khaine';

const heros = (speciesId: string, label = 'H') => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label, seed: 1 });

const auCulte = (...especes: string[]): Banc => auLieuDeCulte('culte-de-khaine', especes.map((e) => {
  const h = heros(e, e);
  h.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 10 });
  return h;
}));
/** Le rituel pris par tout Elfe, ses Tests de Prière et de Calme réussis ou ratés. */
function prier(banc: Banc, priere: boolean, calme: boolean): void {
  banc.getState().prendreLOffre(CULTE, RITUEL);
  toutJouer(banc, ({ skill }) => (skill === 'priere' ? priere : calme));
}
const lui = (banc: Banc) => banc.getState().battle?.combatants.find((c) => c.kind === 'heros') ?? banc.getState().party[0];
const enCombat = (banc: Banc) => ouvrirLeCombat(banc, testScene(), banc.getState().party, 'enc-mutants');

describe('Le rituel de Khaine', () => {
  it('se ferme à un groupe sans Elfe', () => {
    const refus = (espece: string) => lieuEnVue(auCulte(espece).getState())!.services.find((s) => s.id === CULTE)!.gestes[0].refus;
    expect([refus('hauts-elfes-nagarythe'), refus('humains-reiklander') !== null]).toEqual([null, true]);
  });

  it('chaque Elfe du groupe décide pour lui et passe ses Tests ; l’humain n’y est jamais convié', () => {
    const banc = auCulte('humains-reiklander', 'hauts-elfes', 'elfes-sylvains');
    const [humain, haut, sylvain] = banc.getState().party.map((h) => h.id);
    banc.getState().prendreLOffre(CULTE, RITUEL);
    const { questions, tests } = toutJouer(banc, ({ id }) => id !== sylvain);
    expect(questions).toEqual([haut, sylvain]);
    expect(tests).toEqual([[haut, 'priere'], [haut, 'calme'], [sylvain, 'priere'], [sylvain, 'calme']]);
    const etat = (id: string) => { const h = banc.getState().party.find((x) => x.id === id)!; return [aLEffetDurable(h, 'ferveur-rituelle'), isFrenzyCapable(h)]; };
    expect([humain, haut, sylvain].map(etat)).toEqual([[false, false], [true, false], [false, true]]);
  });

  it('l’Elfe qui décline ne passe aucun Test', () => {
    const banc = auCulte('hauts-elfes', 'elfes-sylvains', 'humains-reiklander');
    const [haut, sylvain] = banc.getState().party.map((h) => h.id);
    banc.getState().prendreLOffre(CULTE, RITUEL);
    expect(toutJouer(banc, () => true, (id) => (id === haut ? 'non' : 'oui')).tests).toEqual([[sylvain, 'priere'], [sylvain, 'calme']]);
  });

  it('Prière réussie : une Détermination et un Avantage à chaque combat, la Détermination non dépensée reprise à sa fin', () => {
    const banc = auCulte('hauts-elfes');
    const avant = lui(banc).resolve!;
    prier(banc, true, true);
    expect([lui(banc).resolve, isFrenzyCapable(lui(banc))]).toEqual([avant, false]);
    enCombat(banc);
    expect([lui(banc).resolve, lui(banc).advantage]).toEqual([avant + 1, 1]);
    const issue = () => sortieDeRencontre(banc.getState().party[0], lui(banc), []).resolve;
    expect(issue()).toBe(avant);
    varierLaReserve(lui(banc), 'determination', -1);
    expect([lui(banc).resolve, issue()]).toEqual([avant, avant]);
  });

  it('Prière ratée et Calme raté : aucun don, la Frénésie quand même', () => {
    const banc = auCulte('hauts-elfes');
    const avant = lui(banc).resolve!;
    prier(banc, false, false);
    expect(isFrenzyCapable(lui(banc))).toBe(true);
    enCombat(banc);
    expect([lui(banc).resolve, lui(banc).advantage]).toEqual([avant, 0]);
  });

  it.each([[true, []], [false, ['cultiste']]] as const)('la Frénésie qui l’emporte demande un Test de Calme, une fois par entrée (réussi : %s)', (reussi, haines) => {
    const banc = auCulte('hauts-elfes');
    prier(banc, true, false);
    enCombat(banc);
    toutJouer(banc, () => true);
    const entrer = (reste: object = {}) => {
      applyOps(lui(banc), [{ op: 'beginPsych', type: { id: 'frenesie' }, ...reste }], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), catalogue: banc.getState().catalogue });
      return toutJouer(banc, () => reussi).tests.map(([, skill]) => skill);
    };
    expect([entrer(), entrer({ lastTestRound: 1 })]).toEqual([['calme'], []]);
    expect(traitsEnvers(lui(banc), 'haine')).toEqual(haines);
  });
});

describe('Aeskhaine', () => {
  it('donne la Frénésie et −20 en Intelligence, Force Mentale et Sociabilité', () => {
    const h = heros('hauts-elfes');
    const lues = () => (['intelligence', 'force-mentale', 'sociabilite', 'force'] as const).map((k) => effectiveChar(h, k));
    const avant = lues();
    expect(isFrenzyCapable(h)).toBe(false);
    applyOps(h, [{ op: 'grantTrait', trait: { id: 'aeskhaine' } }], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1) });
    expect(isFrenzyCapable(h)).toBe(true);
    expect(lues().map((v, i) => v - avant[i])).toEqual([-20, -20, -20, 0]);
  });
});
