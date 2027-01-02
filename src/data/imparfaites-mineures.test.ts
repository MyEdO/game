import { beforeEach, describe, expect, it } from 'vitest';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { createHero } from '../engine/character';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { engage } from '../engine/engagement';
import { healDifficulty } from '../engine/healing';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { draineEtapes } from '../noyau/cascade.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { applyMiscast } from '../noyau/combat/contrecoupDuSort';
import { quitterLesAires } from '../noyau/combatPlacement';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { pionsRetirables, raisonVerrouDe, releaseConditionLocks } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { hasTalent } from '../engine/canauxDeMagie';

let banc: Banc;
let lanceur: Combatant;
let adversaire: Combatant;

const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;

/** Le lanceur et un adversaire à sa portée ou loin de lui, sous la table du livre ou celle de VDM. */
function poser(vdm: boolean): void {
  banc = ouvrirLeBanc();
  const livre = livreDe(banc.getState().catalogue);
  banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': vdm } }));
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 })] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const { combatants } = banc.getState().battle!;
  lanceur = combatants.find((c) => c.camp === 'groupe')!;
  adversaire = combatants.find((c) => c.camp === 'ennemis')!;
  adversaire.characteristics.endurance = 1;
  for (const c of combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.pos = undefined; }
  lanceur.pos = { x: 2, y: 2 };
  banc.setState({ pendingCascade: null, pendingLogQueue: [] });
  seedBattleRng(1);
}

/** Pose l'adversaire au contact du lanceur. */
function approcherLAdversaire(): void {
  const battle = banc.getState().battle!;
  banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === adversaire.id ? { ...c, pos: { x: 3, y: 2 } } : c)) } });
}

/** Tire `de` sur la table des Imparfaites de `gravite`, les Mineures par défaut ; `test` : le dé de tout Test que la rangée appelle. */
function tirer(de: number, test = 99, gravite: 'mineure' | 'majeure' = 'mineure'): void {
  applyMiscast(banc.getState, banc.setState, vif(lanceur), gravite);
  draineEtapes(banc.getState, 50, (e) => (e.table && !e.table.result ? de : e.target != null ? test : undefined));
}

describe.each([['LDB 46', false, { cerumen: 18, distraction: 63, soin: 'intermediaire' }], ['VDM 10', true, { cerumen: 18, distraction: 48, soin: 'accessible' }]] as const)('Imparfaites Mineures jouées — %s', (_livre, vdm, des) => {
  beforeEach(() => poser(vdm));

  it('Cérumen : l’Assourdi tient jusqu’à ce qu’on le soigne. LDB 46 l.41 ; VDM 10 l.225', () => {
    tirer(des.cerumen);
    expect(stacks(vif(lanceur), 'assourdi')).toBe(1);
    expect(raisonVerrouDe(vif(lanceur), 'assourdi')).toBeTruthy();
    expect(healDifficulty('aideMedicale', banc.getState().catalogue, vif(lanceur))).toBe(des.soin);
    releaseConditionLocks(vif(lanceur), 'medicalAid', undefined, { parSonTest: true });
    expect(stacks(vif(lanceur), 'assourdi')).toBe(0);
  });

  it('Distraction : Surpris, seulement Engagé, et lui seul. LDB 46 l.50 ; VDM 10 l.231', () => {
    tirer(des.distraction);
    expect(stacks(vif(lanceur), 'surpris')).toBe(0);
    approcherLAdversaire();
    engage(vif(lanceur), vif(adversaire));
    tirer(des.distraction);
    expect(stacks(vif(lanceur), 'surpris')).toBe(1);
    expect(stacks(vif(adversaire), 'surpris')).toBe(0);
  });
});

describe('Imparfaites Mineures jouées — la table du livre', () => {
  beforeEach(() => poser(false));

  it('Lueur occulte : le lanceur éclaire, pour 1d10 Rounds. LDB 46 l.42', () => {
    tirer(23);
    const [lueur] = (vif(lanceur).activeEffects ?? []).filter((e) => e.light);
    expect(lueur.light!.radiusM).toBe(20);
    expect(lueur.duration.scale).toBe('rounds');
  });

  it('Drain de l’âme : l’Exténué se compte en heures. LDB 46 l.49', () => {
    tirer(58);
    const extenue = vif(lanceur).conditions.find((c) => c.id === 'extenue')!;
    const heures = (extenue.pionsLies![0].jusquA! - banc.getState().gameTime) / 60;
    expect(heures).toBeGreaterThanOrEqual(1);
    expect(heures).toBeLessThanOrEqual(10);
  });
});

describe('Imparfaites Mineures jouées — la table de Vents de Magie', () => {
  beforeEach(() => poser(true));

  it('Regard maudit : Aveuglé et ses deux Talents perdus tant que l’œil garde sa couleur. VDM 10 l.233', () => {
    vif(lanceur).talents = [...vif(lanceur).talents, { talentId: 'seconde-vue', times: 1 }];
    expect(hasTalent(vif(lanceur), 'seconde-vue')).toBe(true);
    tirer(58);
    expect(stacks(vif(lanceur), 'aveugle')).toBe(1);
    expect(pionsRetirables(vif(lanceur), 'aveugle')).toBe(0);
    expect(hasTalent(vif(lanceur), 'seconde-vue')).toBe(false);
    expect((vif(lanceur).activeEffects ?? []).map((e) => e.duration.scale)).toContain('clock');
  });

  it('Souffle glacial : qui rate sa Résistance perd 10 en Capacité de Tir, Agilité et Dextérité, jusqu’à quitter la zone. VDM 10 l.226', () => {
    const lues = (c: Combatant) => (['capacite-de-tir', 'agilite', 'dexterite'] as const).map((k) => effectiveChar(vif(c), k));
    const avant = [lanceur, adversaire].map(lues);
    tirer(23, 1);
    expect([lanceur, adversaire].map(lues), 'Test réussi, adversaire hors de l’aire').toEqual(avant);
    approcherLAdversaire();
    seedBattleRng(2);
    tirer(23);
    expect([lanceur, adversaire].map(lues)).toEqual(avant.map((c) => c.map((v) => v - 10)));
    vif(lanceur).pos = { x: 19, y: 13 };
    quitterLesAires(banc.getState, banc.setState, vif(lanceur));
    quitterLesAires(banc.getState, banc.setState, vif(adversaire));
    expect(lues(lanceur)).toEqual(avant[0]);
    expect(lues(adversaire)).toEqual(avant[1].map((v) => v - 10));
  });
});

describe.each([['LDB 46 l.68', false, 23, 'majeure'], ['VDM 10 l.238', true, 83, 'mineure']] as const)('Rébellion intestinale — %s', (_livre, vdm, de, gravite) => {
  it('l’Exténué tient jusqu’à la toilette, qui le libère sans le retirer', () => {
    poser(vdm);
    tirer(de, 99, gravite);
    expect([stacks(vif(lanceur), 'extenue'), raisonVerrouDe(vif(lanceur), 'extenue')]).toEqual([1, { motif: 'verrouParActe', acte: 'toilette' }]);
    releaseConditionLocks(vif(lanceur), 'toilette');
    expect([stacks(vif(lanceur), 'extenue'), raisonVerrouDe(vif(lanceur), 'extenue')]).toEqual([1, undefined]);
  });
});
