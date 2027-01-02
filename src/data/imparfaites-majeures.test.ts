import { beforeEach, describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { fateSaveOrDie } from '../engine/fortune';
import { effectiveMovement } from '../engine/encumbrance';
import { isEngagedWith } from '../engine/engagement';
import { chebyshev } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { traitsPortes } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { draineEtapes } from '../noyau/cascade.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { applyMiscast } from '../noyau/combat/contrecoupDuSort';
import { leverParLaTrahison } from '../noyau/combat/coup';
import { constaterLesMisesHorsDeCombat } from '../noyau/combat/finDeCombat';
import { depenserLaChance } from '../noyau/corruptionFlow';
import { terminerLaSeance } from '../noyau/paieDesAmbitions';
import { purgeExpiredSummons } from '../noyau/summonFlow';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { pionsRetirables } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { hasTalent } from '../engine/canauxDeMagie';
import { poserLesBlessures } from '../engine/characteristics';

const SORT = 'cauteriser';
let banc: Banc;
let lanceur: Combatant;
let compagnon: Combatant;
let adversaire: Combatant;

const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
const effets = (c: Combatant) => vif(c).activeEffects ?? [];

/** Le lanceur, son compagnon et un adversaire loin de lui, sous la table du livre ou celle de VDM. */
function poser(vdm: boolean): void {
  banc = ouvrirLeBanc();
  const livre = livreDe(banc.getState().catalogue);
  banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': vdm } }));
  const heros = (label: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, seed });
  const mage = heros('Mage', 3);
  mage.talents = [...mage.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }, { talentId: 'seconde-vue', times: 1 }];
  mage.spells = [...(mage.spells ?? []), SORT];
  banc.setState({ party: [mage, heros('Compagnon', 4)] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const { combatants } = banc.getState().battle!;
  [lanceur, compagnon] = combatants.filter((c) => c.camp === 'groupe');
  adversaire = combatants.find((c) => c.camp === 'ennemis')!;
  for (const c of combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.pos = undefined; }
  lanceur.pos = { x: 8, y: 8 };
  banc.setState({ pendingCascade: null, pendingLogQueue: [] });
  seedBattleRng(1);
}

/** Pose `c` à `cases` cases du lanceur. */
function placer(c: Combatant, cases: number): void {
  vif(c).pos = { x: 8 + cases, y: 8 };
}

/** Tire `de` sur la table des Imparfaites Majeures ; `test` : le dé de tout Test que la rangée appelle. */
function tirer(de: number, test = 99): void {
  applyMiscast(banc.getState, banc.setState, vif(lanceur), 'majeure', { sort: SORT });
  draineEtapes(banc.getState, 50, (e) => (e.table && !e.table.result ? de : e.target != null ? test : undefined));
}

const LDB = { voix: 3, essaim: 38, poupee: 43, membre: 48, vue: 53, clairvoyance: 58, levitation: 63, secousse: 73, coeur: 78, puanteur: 88, drain: 93, contre: 98 };
const VDM = { voix: 3, essaim: 33, poupee: 38, membre: 43, vue: 48, clairvoyance: 53, levitation: 58, secousse: 68, coeur: 78, puanteur: 88, drain: 93, contre: 98 };

describe.each([['LDB 46', false, LDB], ['VDM 10', true, VDM]] as const)('Imparfaites Majeures jouées — %s', (_livre, vdm, des) => {
  beforeEach(() => poser(vdm));

  it('Voix fantomatiques : qui rate son Calme dans (Force Mentale) mètres se corrompt, hors la créature sans raison. LDB 46 l.64 ; VDM 10 l.248', () => {
    const points = (c: Combatant) => vif(c).corruption ?? 0;
    vif(lanceur).characteristics['force-mentale'] = 20;
    placer(compagnon, 9);
    tirer(des.voix);
    expect([lanceur, compagnon].map(points)).toEqual([1, 1]);
    vif(compagnon).pos = { x: 19, y: 13 };
    tirer(des.voix);
    expect([lanceur, compagnon].map(points), 'à plus de 20 mètres').toEqual([2, 1]);
    placer(compagnon, 1);
    vif(compagnon).traits = [...(vif(compagnon).traits ?? []), { id: 'bestial' }];
    tirer(des.voix);
    expect([lanceur, compagnon].map(points), 'sans raison').toEqual([3, 1]);
  });

  it('Essaim : une nuée adverse au contact, qui bat en retraite. LDB 46 l.71 ; VDM 10 l.254', () => {
    const connus = new Set(banc.getState().battle!.combatants.map((c) => c.id));
    tirer(des.essaim);
    const neufs = banc.getState().battle!.combatants.filter((c) => !connus.has(c.id));
    expect(neufs.map((c) => c.camp)).toEqual(['ennemis']);
    expect(traitsPortes(neufs[0], banc.getState().catalogue).map((t) => t.id)).toContain('nuee');
    expect(chebyshev(neufs[0].pos!, { x: 8, y: 8 })).toBe(1);
    expect(isEngagedWith(vif(lanceur), vif(neufs[0]))).toBe(true);
    const { round } = banc.getState().battle!;
    expect(neufs[0].summon!.expiresAtRound! - round).toBeGreaterThanOrEqual(1);
    expect(neufs[0].summon!.expiresAtRound! - round).toBeLessThanOrEqual(10);
    purgeExpiredSummons(banc.getState, banc.setState, banc.getState().battle!, round + 10);
    expect(banc.getState().battle!.combatants.some((c) => c.id === neufs[0].id)).toBe(false);
  });

  it('Poupée de chiffon : le lanceur est projeté, blessé et À Terre. LDB 46 l.72 ; VDM 10 l.255', () => {
    tirer(des.poupee);
    expect(vif(lanceur).pos).not.toEqual({ x: 8, y: 8 });
    expect(stacks(vif(lanceur), 'a-terre')).toBe(1);
  });

  it('Membre gelé : un membre perdu, pour des heures. LDB 46 l.73 ; VDM 10 l.256', () => {
    tirer(des.membre);
    const perdus = (vif(lanceur).traumas ?? []).filter((t) => t.passagere);
    expect(perdus.length).toBeGreaterThan(0);
    banc.getState().avancerLHorloge(10 * 60);
    expect((vif(lanceur).traumas ?? []).filter((t) => t.passagere)).toEqual([]);
  });

  it('Vue assombrie : Seconde vue perdue, pour des heures. LDB 46 l.74 ; VDM 10 l.257', () => {
    expect(hasTalent(vif(lanceur), 'seconde-vue')).toBe(true);
    tirer(des.vue);
    expect(hasTalent(vif(lanceur), 'seconde-vue')).toBe(false);
    banc.getState().avancerLHorloge(10 * 60);
    expect(hasTalent(vif(lanceur), 'seconde-vue')).toBe(true);
  });

  it('Clairvoyance chaotique : 1d10 Points de Chance de plus, eux seuls corrompent, et la séance reprend le reste. LDB 46 l.75 ; VDM 10 l.258', () => {
    const depenser = (n: number) => depenserLaChance(vif(lanceur), banc.getState, banc.setState, (depense) => depense(), n);
    const corruption = () => vif(lanceur).corruption ?? 0;
    vif(lanceur).fortune = 2;
    tirer(des.clairvoyance);
    const bonus = vif(lanceur).fortune! - 2;
    expect(bonus).toBeGreaterThanOrEqual(1);
    expect(bonus).toBeLessThanOrEqual(10);
    depenser(1);
    expect(corruption()).toBe(1);
    depenser(bonus);
    expect([vif(lanceur).fortune, corruption()], 'le dernier point n’est pas du bonus').toEqual([1, bonus]);
    depenser(1);
    expect(corruption()).toBe(bonus);
  });

  it('Clairvoyance chaotique : les Points restants se perdent à la fin de la séance. LDB 46 l.75 ; VDM 10 l.258', () => {
    vif(lanceur).fortune = 0;
    tirer(des.clairvoyance);
    expect(effets(lanceur).some((e) => e.fortuneCorruptrice && e.grantedFortune === vif(lanceur).fortune)).toBe(true);
    terminerLaSeance(banc.getState, banc.setState);
    expect(vif(lanceur).fortune).toBe(vif(lanceur).fate);
    expect(effets(lanceur).some((e) => e.fortuneCorruptrice)).toBe(false);
  });

  it('Lévitation : immobile en l’air, pour des minutes, puis la chute. LDB 46 l.76 ; VDM 10 l.259', () => {
    vif(lanceur).characteristics.endurance = 1;
    tirer(des.levitation);
    expect(effectiveMovement(vif(lanceur))).toBe(0);
    const avant = vif(lanceur).wounds.current;
    banc.getState().avancerLHorloge(10);
    draineEtapes(banc.getState, 50);
    expect(effectiveMovement(vif(lanceur))).toBeGreaterThan(0);
    expect(vif(lanceur).wounds.current).toBeLessThan(avant);
  });

  it('Secousse du Chaos : qui rate son Athlétisme est À Terre. LDB 46 l.78 ; VDM 10 l.261', () => {
    placer(adversaire, 1);
    tirer(des.secousse, 1);
    expect([lanceur, adversaire].map((c) => stacks(vif(c), 'a-terre'))).toEqual([0, 0]);
    tirer(des.secousse);
    expect([lanceur, adversaire].map((c) => stacks(vif(c), 'a-terre'))).toEqual([1, 1]);
  });

  it('Cœur de traître : attaquer un allié rend toute la Chance, une fois ; un ennemi, rien. LDB 46 l.79 ; VDM 10 l.263', () => {
    const attaquer = (cible: Combatant) => { leverParLaTrahison(banc.getState, banc.setState, vif(lanceur), vif(cible)); return vif(lanceur).fortune; };
    vif(lanceur).fate = 3;
    vif(lanceur).fortune = 0;
    expect(attaquer(compagnon), 'sans la tentation').toBe(0);
    tirer(des.coeur);
    expect([attaquer(adversaire), attaquer(compagnon)]).toEqual([0, 3]);
    vif(lanceur).fortune = 1;
    expect(attaquer(compagnon)).toBe(1);
  });

  it('Cœur de traître : le Destin que perd un autre Personnage par sa faute lui en vaut un, sa Chance déjà rendue ou non. LDB 46 l.79 ; VDM 10 l.263', () => {
    /** `auteur` tue `victime`, que son Destin sauve au choix `issue`. */
    const destins = (victime: Combatant, auteur: Combatant): (number | undefined)[] => {
      vif(victime).fate = 2;
      fateSaveOrDie(vif(victime), { genre: 'effet' }, vif(auteur).id, true, [], banc.getState().catalogue);
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      if (banc.getState().pendingFateSave) banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
      return [vif(victime).fate, vif(lanceur).fate];
    };
    vif(lanceur).fate = 3;
    vif(lanceur).fortune = 0;
    expect(destins(compagnon, lanceur), 'sans la tentation').toEqual([1, 3]);
    vif(compagnon).outOfRencontre = undefined;
    tirer(des.coeur);
    leverParLaTrahison(banc.getState, banc.setState, vif(lanceur), vif(compagnon));
    expect(destins(compagnon, adversaire), 'par un autre').toEqual([1, 3]);
    vif(compagnon).outOfRencontre = undefined;
    expect(destins(compagnon, lanceur)).toEqual([1, 4]);
    vif(compagnon).outOfRencontre = undefined;
    vif(compagnon).aiControlled = true; // son Destin se dépense sans fenêtre
    expect(destins(compagnon, lanceur), 'chaque Point').toEqual([1, 5]);
  });

  it('Puanteur infernale : Perturbant, pour des heures. LDB 46 l.81 ; VDM 10 l.265', () => {
    const pue = () => traitsPortes(vif(lanceur), banc.getState().catalogue).some((t) => t.id === 'perturbant');
    expect(pue()).toBe(false);
    tirer(des.puanteur);
    expect(pue()).toBe(true);
    banc.getState().avancerLHorloge(10 * 60);
    expect(pue()).toBe(false);
  });

  it('Drain de puissance : le Talent qui lance le Sort est perdu, pour des minutes. LDB 46 l.82 ; VDM 10 l.266', () => {
    expect(hasTalent(vif(lanceur), 'magie-des-arcanes')).toBe(true);
    tirer(des.drain);
    expect(hasTalent(vif(lanceur), 'magie-des-arcanes')).toBe(false);
    banc.getState().avancerLHorloge(10);
    expect(hasTalent(vif(lanceur), 'magie-des-arcanes')).toBe(true);
  });

  it('Contre-réaction aethyrique : l’autre à portée est blessé et À Terre ; sans personne, le lanceur meurt. LDB 46 l.83 ; VDM 10 l.267', () => {
    placer(adversaire, 1);
    const avant = vif(adversaire).wounds.current;
    tirer(des.contre);
    expect(vif(adversaire).wounds.current).toBeLessThan(avant);
    expect(stacks(vif(adversaire), 'a-terre')).toBe(1);
    expect([vif(lanceur).wounds.current, !!vif(lanceur).dead]).toEqual([200, false]);
    vif(adversaire).pos = { x: 19, y: 13 };
    vif(lanceur).fate = 0;
    tirer(des.contre);
    expect(!!vif(lanceur).dead).toBe(true);
  });
});

it('Regard maudit : Aveuglé que rien ne retire, pour des heures. LDB 46 l.65', () => {
  poser(false);
  tirer(8);
  expect([stacks(vif(lanceur), 'aveugle'), pionsRetirables(vif(lanceur), 'aveugle')]).toEqual([1, 0]);
  banc.getState().avancerLHorloge(10 * 60);
  expect(stacks(vif(lanceur), 'aveugle')).toBe(0);
});

it('Oubli : le Sort lancé quitte la mémoire. VDM 10 l.262', () => {
  poser(true);
  expect(vif(lanceur).spells).toContain(SORT);
  tirer(73);
  expect(vif(lanceur).spells).not.toContain(SORT);
});
