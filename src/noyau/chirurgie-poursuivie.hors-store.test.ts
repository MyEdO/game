import { imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { t } from '../i18n';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { avecSequelles } from '../engine/trauma';
import { dechirureFractureFicheId } from '../engine/evolutionDesTraumas';
import { traumaAuxDes } from '../engine/trauma.testkit';
import { hasCondition, inDeathCondition, projeterLesEtats } from '../engine/conditions';
import { raisonVerrouEtat, poserLEtat } from '../engine/poseDesEtats';
import { raisonDeModeDeSoin } from '../engine/healing';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { nomDe } from '../engine/nom';
import { testScene } from '../scenes/scene.testkit';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { finalizeBattle } from './combat/victoire';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { applyEffects } from './effets/effets';
import { collectionDuCatalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesSorts } from '../data/schemas/defs/magie/spells';
import type { EntreeVivante } from '../data/schemas/datasets';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

/** #5173 — la Chirurgie poursuivie à 0 Blessures : LDB 10 l.182 ; LDB 12 l.172 ; LDB 18 l.17, l.34, l.53 ; LDB 17 l.29-32 ;
 *  #5173 c.7261759180 Q1, Q2. */

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };

function heros(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [],
    fortune: 0, resilience: 0, fate: 0, traumas: [], critEntriesSuffered: [], pos: { x: 1, y: 1 }, ...p,
  } as Combatant) as Combatant;
}

const chirurgien = () => heros({ id: 'doc', label: 'Doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
/** Patient à `pb` PB, BE 3, une Fracture (Majeure) à la jambe gauche à opérer. */
const patient = (pb: number, p: Partial<Combatant> = {}) => heros({
  id: 'p', label: 'Patient', wounds: blessuresDeBase(12, pb),
  traumas: avecSequelles([], [traumaAuxDes(dechirureFractureFicheId('fracture', 'majeur', 'jambeG'), { be: 3, d10: 5 }, 'jambeG', s().catalogue)]), ...p,
});

let banc: Banc;
/** Faces des dés de la passe : le d10 des Blessures, le d100 (sévérité de la Critique, mort par Hémorragie). */
const des = { d10: 5, d100: 50 };
beforeEach(() => {
  banc = ouvrirLeBanc();
  des.d10 = 5;
  des.d100 = 50;
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 10 ? des.d10 : max === 100 ? des.d100 : min))));
});
afterEach(() => seedBattleRng(1));

const s = () => banc.getState();
/** La mort en suspens s'offre à la fin du verbe (`partie.ts`), et le joueur survit. LDB 17 l.29-31 */
const survivreAuDestin = () => {
  constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
  expect(s().pendingFateSave).toMatchObject({ source: 'immediate' });
  s().fenetreChoisir('destin', 'issue', 'survivre');
};
const lePatient = () => s().party.find((c) => c.id === 'p')!;
const leChirurgien = () => s().party.find((c) => c.id === 'doc')!;

/** Arme l'opération sur la Fracture et joue sa première passe, au jet imposé `jet` (Guérison 70), sa Critique comprise. */
function opererUnePasse(p: Combatant, jet: number, doc: Combatant = chirurgien()): void {
  banc.setState({ mode: 'exploration', battle: null, party: [doc, p], medic: null, pendingCascade: null, journal: [], gameTime: 0 });
  s().ouvrirLeMedecin('p');
  reglerLeSoin(banc, 'acte', 'chirurgie');
  passe(jet);
}

function passe(jet: number): void {
  lancerLeSoin(banc);
  imposerAuSoin(banc, jet);
  validerLeSoin(banc);
  for (const genre of ['blessuresDeChirurgie', 'deviation']) if (s().pendingCascade?.participants[s().pendingCascade!.cursor]?.kind === genre) avanceEtapeCascade(s);
}

/** L'opération reste armée sans passe posée : l'infirmerie en offre la reprise. */
function attendLaReprise(): void {
  expect(s().medic?.surgery, 'l’opération reste armée').toBeDefined();
  expect(soinTenu(s()), 'aucune passe posée, sa reprise offerte').toMatchObject({ mode: 'chirurgie', etape: undefined });
}

/** Joue l'acte immédiat `mode` au jet imposé `jet`, entre deux passes. */
function soigner(mode: 'hemorragique' | 'blessures', jet: number): void {
  reglerLeSoin(banc, 'acte', mode);
  lancerLeSoin(banc);
  imposerAuSoin(banc, jet);
  validerLeSoin(banc);
  draineCascade(s);
}

it('une extraction : sa propre cible de DR, ses minutes par passe, ni Blessure, ni Hémorragie, ni infection à la fin, ni Blessure critique soldée (RM 31 l.33)', () => {
  const eclat = { id: 'eclat-loge-de-test', type: 'traumas', label: 'Éclat logé', desc: 'Séquelle de test.', source: { book: 'livre-de-base', page: 1 }, needsSurgery: true, extraction: { drCible: 8, minutes: 30 } };
  const { catalogue } = s();
  banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'traumas.json': [...collectionDuCatalogue('traumas', catalogue), eclat] as never }));
  const etat = () => [lePatient().wounds.current, hasCondition(lePatient(), 'hemorragique', s().catalogue), s().gameTime, lePatient().traumas?.length, lePatient().criticalWounds, lePatient().roundsAvantMortParCritiques];
  opererUnePasse(patient(12, { criticalWounds: 1, roundsAvantMortParCritiques: 2, traumas: [{ uid: 'eclat', traumaId: eclat.id, label: eclat.label, location: 'corps', needsSurgery: true }] as never }), 30);
  draineCascade(s);
  expect([s().medic?.surgery?.drCible, ...etat()]).toEqual([8, 12, false, 30, 1, 1, 2]);
  reglerLeSoin(banc, 'acte', 'chirurgie');
  passe(30);
  expect([s().medic?.surgery, s().pendingCascade, ...etat()]).toEqual([undefined, null, 12, false, 60, 0, 1, 2]);
});

describe('#5470 — entre deux passes, les actes immédiats sans perdre le cumul (LDB 09 l.260-261 ; LDB 10 l.182 ; LDB 12 l.172)', () => {
  it('l’Hémorragie arrêtée puis des Blessures rendues entre deux passes : le cumul gardé, l’opération réussie à sa reprise', () => {
    opererUnePasse(patient(12), 30);
    draineCascade(s);
    const cumul = s().medic?.surgery?.cumDR;
    expect(cumul).toBeGreaterThan(0);
    expect(lePatient().wounds.current, '1d10 de la passe, puis 1 de l’Hémorragique au Round').toBe(6);
    expect(hasCondition(lePatient(), 'hemorragique', s().catalogue)).toBe(true);
    attendLaReprise();
    soigner('hemorragique', 20);
    expect(hasCondition(lePatient(), 'hemorragique', s().catalogue), 'la Guérison retire l’Hémorragique (LDB 09 l.261)').toBe(false);
    soigner('blessures', 20);
    expect(lePatient().wounds.current, 'BI + DR, au plafond').toBe(12);
    expect(s().medic?.surgery?.cumDR, 'le cumul du Test étendu est gardé').toBe(cumul);
    reglerLeSoin(banc, 'acte', 'blessures');
    expect(soinTenu(s())?.mode, 'un seul jet de soin des Blessures par rencontre (LDB 09 l.260)').not.toBe('blessures');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    passe(30);
    draineCascade(s);
    expect(s().medic?.surgery, 'la cible atteinte clôt l’opération').toBeUndefined();
    expect(lePatient().traumas?.some((x) => x.needsSurgery), 'la Fracture opérée').toBe(false);
  });
});

describe('#5470 — une Hémorragie que seule la Chirurgie lève (LDB 18)', () => {
  it('ne s’offre pas au soin, qui dit son verrou', () => {
    const p = patient(12);
    poserLEtat(p, 'hemorragique', 1, s().catalogue, { auteur: null, pose: { unlockBy: 'surgery' } });
    const bleed = p.conditions.find((x) => x.id === 'hemorragique')!;
    expect(raisonDeModeDeSoin(p, 'hemorragique')).toEqual(raisonVerrouEtat(bleed, p, s().catalogue));
    expect(raisonDeModeDeSoin(p, 'hemorragique')).not.toBeNull();
  });
});

describe('#5173 — une passe de Chirurgie poursuivie à 0 Blessures', () => {
  it('passe manquée à 3 PB, 5 Blessures : Critique à la plaie opérée −20 sous le BE, un Round joué, l’opération armée attend sa reprise sur le patient Inconscient', () => {
    opererUnePasse(patient(3), 85);
    const p = lePatient();
    expect(p.wounds.current).toBe(0);
    expect(p.criticalWounds, 'l’excédent de 2 donne une Blessure critique (LDB 18 l.17)').toBe(1);
    expect(p.critEntriesSuffered, 'jambe, 50 − 20 = 30 : Perte d’équilibre (LDB 18 l.17 ; #5173 c.7261759180 Q2)').toEqual(['perte-d-equilibre']);
    expect(hasCondition(p, 'inconscient', s().catalogue), 'à 0 avec Hémorragique (LDB 16 l.105)').toBe(true);
    expect(s().gameTime, 'le Round attend le Test que la Critique impose (LDB 18 l.167)').toBe(0);
    draineCascade(s);
    expect(s().gameTime, 'un Round s’écoule après la passe (LDB 12 l.172)').toBe(TIME_COST.combatRound);
    expect(s().journal, 'le Round joue l’Hémorragique').toContainEqual({ sorte: 'de', nom: nomDe(p), libelle: t('step.agonie', { seuil: 10 }), roll: 50, total: 50 });
    expect(s().medic?.surgery?.cumDR).toBe(0);
    attendLaReprise();
  });

  it('la passe qui atteint la cible réussit même à 0 PB : la Critique de l’excédent, le Round, puis la Blessure réparée et le Test d’infection', () => {
    banc.recomposer(catalogueDuBanc({ 'chirurgie-dr-cible': 5 }));
    opererUnePasse(patient(3), 1);
    const plaie = 'plaie-1';
    expect(lePatient().traumas!.map((x) => x.uid)).toContain(plaie);
    expect(lePatient().criticalWounds).toBe(1);
    expect(draineCascade(s), 'le Test de la Critique, puis celui d’infection (LDB 10 l.182)').toContain('maladieDeFinDeCombat');
    expect(s().gameTime).toBe(TIME_COST.combatRound);
    expect(lePatient().traumas!.map((x) => x.uid), 'la Blessure opérée est réparée').not.toContain(plaie);
    expect(s().medic?.surgery).toBeUndefined();
  });

  it('une Critique létale sans Destin tue le patient : l’opération se ferme', () => {
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1), 85);
    expect(lePatient().dead).toBe(true);
    expect(s().medic?.surgery).toBeUndefined();
    expect(soinTenu(s())).toBeNull();
    // Le texte de cette interruption est vérifié dans hote/journal-chirurgie.test.ts.
    expect(s().journal).toContainEqual({ sorte: 'chirurgie', phase: 'interruption', soignant: nomDe(leChirurgien()) });
  });

  it('un chirurgien Inconscient pendant la passe ferme l’opération', () => {
    const doc = chirurgien();
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient(12)], medic: null, pendingCascade: null, journal: [] });
    s().ouvrirLeMedecin('p');
    reglerLeSoin(banc, 'acte', 'chirurgie');
    lancerLeSoin(banc);
    imposerAuSoin(banc, 85);
    projeterLesEtats(leChirurgien(), [...leChirurgien().conditions, { id: 'inconscient', value: 1 }]);
    validerLeSoin(banc);
    expect(avanceEtapeCascade(s)).toBe('blessuresDeChirurgie');
    expect(s().medic?.surgery).toBeUndefined();
    expect(soinTenu(s())).toBeNull();
  });

  it('une Critique létale ouvre le Destin ; « Comment ça a pu rater ? » rend le patient d’avant la passe, puis joue le Round, l’opération armée attend sa reprise', () => {
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1, { fate: 1 }), 85);
    expect(s().pendingFateSave?.heroId).toBe('p');
    expect(s().gameTime, 'la passe s’arrête au Destin').toBe(0);
    s().fenetreChoisir('destin', 'issue', 'eviter');
    expect(avanceEtapeCascade(s)).toBe('critique');
    const p = lePatient();
    expect(p.fate).toBe(0);
    expect(p.wounds.current).toBe(1);
    expect(p.criticalWounds ?? 0).toBe(0);
    expect(hasCondition(p, 'hemorragique', s().catalogue)).toBe(false);
    expect(s().gameTime).toBe(TIME_COST.combatRound);
    attendLaReprise();
  });

  it('« Comment ça a pu rater ? » sur la passe qui atteint la cible : la reprise clôt l’opération (Blessure réparée, Test d’infection)', () => {
    banc.recomposer(catalogueDuBanc({ 'chirurgie-dr-cible': 5 }));
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1, { fate: 1 }), 1);
    const plaie = lePatient().traumas![0].uid;
    expect(s().pendingFateSave?.heroId).toBe('p');
    s().fenetreChoisir('destin', 'issue', 'eviter');
    avanceEtapeCascade(s); // l’étape du critique évité, qui tient la suite de la passe
    expect(lePatient().traumas!.map((x) => x.uid)).not.toContain(plaie);
    expect(s().medic?.surgery).toBeUndefined();
    const sequences = [s().pendingCascade, ...s().suspendedCascades];
    expect(sequences.some((c) => c?.participants.some((x) => x.kind === 'maladieDeFinDeCombat' && x.actorId === 'p'))).toBe(true);
  });

  it('« Meurs un autre jour » ferme l’opération, et le patient survit au Round suivant avec le même Destin', () => {
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1, { fate: 2 }), 85);
    s().fenetreChoisir('destin', 'issue', 'survivre');
    expect(s().medic?.surgery).toBeUndefined();
    expect(soinTenu(s())).toBeNull();
    draineCascade(s);
    s().fenetreFermer('infirmerie');
    des.d100 = 50;
    const t0 = s().gameTime;
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(s().gameTime).toBe(t0 + TIME_COST.combatRound);
    const p = lePatient();
    expect(p.dead).toBeFalsy();
    expect(p.fate).toBe(1);
  });
});

describe('#5173 — Destin et mort lente hors combat (LDB 17 l.31 ; LDB 18 l.34)', () => {
  it('« Meurs un autre jour » hors bataille sort le héros de la mort lente : le Round suivant ne le tue pas', () => {
    const p = heros({ id: 'p', label: 'Patient', fate: 2, wounds: blessuresDeBase(12, 0), criticalWounds: 5, conditions: [{ id: 'inconscient', value: 1 }] });
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [], pendingFateSave: { heroId: 'p', source: 'hit', cause: { genre: 'coup' }, avantLeCoup: structuredClone(p) } });
    s().fenetreChoisir('destin', 'issue', 'survivre');
    expect(lePatient().fate).toBe(1);
    expect(inDeathCondition(lePatient(), s().catalogue)).toBe(false);
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(lePatient().dead).toBeFalsy();
    expect(lePatient().fate).toBe(1);
  });

  it('Inconscient à 0 PB, Blessures critiques au-delà du BE : le Round écoulé le tue', () => {
    const p = heros({ id: 'p', label: 'Mourant', wounds: blessuresDeBase(12, 0), criticalWounds: 4, conditions: [{ id: 'inconscient', value: 1 }] });
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [] });
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(lePatient().dead).toBe(true);
    expect(faitsDe(s().journal).filter((f) => f.genre === 'mort'), 'EXACTEMENT une mort, par l\'agonie').toEqual([{ genre: 'mort', cible: 'p', camp: 'groupe', cause: 'agonie', valeur: -1 }]);
  });

  it('… sauvé par un Point de Destin : 1 PB, Destin −1', () => {
    const p = heros({ id: 'p', label: 'Mourant', fate: 1, wounds: blessuresDeBase(12, 0), criticalWounds: 4, conditions: [{ id: 'inconscient', value: 1 }] });
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [] });
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect([lePatient().dead ?? false, lePatient().fate]).toEqual([false, 1]);
    survivreAuDestin();
    expect(lePatient().dead).toBeFalsy();
    expect(lePatient().fate).toBe(0);
    expect(lePatient().wounds.current).toBe(1);
  });
});

describe('#5693 — « Meurs un autre jour » sort du danger : LDB 17 l.31 ; LDB 16 l.105, l.109 ; arbitrage #5693 c.7392169795', () => {
  const saigne = () => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Saigne', seed: 3 }, s().catalogue);
  const aLAgonie = (c: Combatant) => {
    c.fate = 5;
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    projeterLesEtats(c, [{ id: COND.hemorragique, value: 3 }, { id: COND.inconscient, value: 1 }]);
  };
  const etatDe = (c: Combatant) => ({ dead: !!c.dead, fate: c.fate, hemo: hasCondition(c, COND.hemorragique, s().catalogue), extenue: hasCondition(c, COND.extenue, s().catalogue), w: c.wounds.current });

  it('hors combat : un seul Point de Destin, Hémorragique retirés, Exténué gagné, ≥ 1 Blessure, plus aucun jet de mort', () => {
    const H = saigne();
    aLAgonie(H);
    banc.setState({ mode: 'exploration', battle: null, party: [H], pendingCascade: null, journal: [] });
    seedBattleRng(15);
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, s().gameTime + 60);
    survivreAuDestin();
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, s().gameTime + 60);
    const apres = s().party.find((c) => c.id === H.id)!;
    expect(etatDe(apres)).toMatchObject({ dead: false, fate: 4, hemo: false, extenue: true });
    expect(apres.wounds.current).toBeGreaterThanOrEqual(1);
    expect(hasCondition(apres, COND.inconscient, s().catalogue)).toBe(true);
    expect(apres.outOfRencontre).toBeFalsy();
    expect(faitsDe(s().journal)).toEqual([
      { genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fate', valeur: -1, total: 4 },
      { genre: 'etat', cible: H.id, camp: 'groupe', id: COND.hemorragique, valeur: -3, tous: true },
      { genre: 'etat', cible: H.id, camp: 'groupe', id: COND.extenue, valeur: 1 },
      { genre: 'blessures', cible: H.id, camp: 'groupe', valeur: 1 },
    ]);
  });

  it('Hémorragie interne (LDB 18 l.152) : le pion verrouillé par la Chirurgie part aussi, un seul Point de Destin, Exténué une fois', () => {
    const H = saigne();
    aLAgonie(H);
    projeterLesEtats(H, [{ id: COND.hemorragique, value: 1, unlockBy: 'surgery' }, { id: COND.inconscient, value: 1 }]);
    banc.setState({ mode: 'exploration', battle: null, party: [H], pendingCascade: null, journal: [] });
    seedBattleRng(15);
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, s().gameTime + 60);
    survivreAuDestin();
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, s().gameTime + 60);
    const apres = s().party.find((c) => c.id === H.id)!;
    expect(etatDe(apres)).toMatchObject({ dead: false, fate: 4, hemo: false, extenue: true });
    expect(apres.conditions.map((x) => [x.id, x.value]).sort()).toEqual([[COND.extenue, 1], [COND.inconscient, 1]]);
  });

  it('en bataille puis au groupe : sorti de la rencontre sans Hémorragique, ≥ 1 Blessure, l’entretien ne rouvre aucun jet de mort', () => {
    banc.setState({ party: [saigne()] });
    s().lancerLaScene(testScene());
    seedBattleRng(1);
    s().lancerLeCombat('enc-mutants');
    draineEtapes(s);
    s().fenetreValider('debutDuRound');
    banc.abandonner();
    const W = s().battle!.combatants.find((c) => c.label === 'Saigne')!;
    aLAgonie(W);
    banc.setState({ pendingFateSave: { heroId: W.id, source: 'slow', cause: { genre: 'hemorragie' } } });
    s().fenetreChoisir('destin', 'issue', 'survivre');
    expect(W).toMatchObject({ outOfRencontre: true, exitReason: 'destin', fate: 4 });
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null, journal: [] });
    const auGroupe = () => s().party.find((c) => c.label === 'Saigne')!;
    expect(etatDe(auGroupe())).toMatchObject({ dead: false, fate: 4, hemo: false });
    expect(auGroupe().wounds.current).toBeGreaterThanOrEqual(1);
    seedBattleRng(15);
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, s().gameTime + 60);
    expect(etatDe(auGroupe())).toMatchObject({ dead: false, fate: 4, hemo: false });
    expect(s().journal.map((e) => texteRedige(e)).filter((l) => l.includes(nomDe(auGroupe())))).toEqual([]);
  });

  describe('en bataille, l’op `kill` d’un sort (`ctxDuLancer`)', () => {
    const sort: EntreeVivante<EntreeDuDataset<'spells'>> = {
      id: 'sort-qui-tue-de-test', type: 'spells', label: 'Sort qui tue de test', famille: 'arcane', ecole: 'Magie des Arcanes', subType: null,
      cn: 4, range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' },
      desc: 'Sort de test.', source: { book: 'livre-de-base', page: 1 },
      effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'kill' }] } },
    };

    it('vivant, un Point de Destin, sorti de la rencontre', () => {
      const catalogue = s().catalogue;
      banc.recomposer(catalogueDeTest({
        ...livreDe(catalogue),
        [fichierDesSorts]: [...collectionDuCatalogue('spells', catalogue), sort],
      }));
      banc.setState({ party: [saigne()] });
      s().lancerLaScene(testScene());
      seedBattleRng(1);
      s().lancerLeCombat('enc-mutants');
      draineEtapes(s);
      s().fenetreValider('debutDuRound');
      banc.abandonner();
      const W = s().battle!.combatants.find((c) => c.label === 'Saigne')!;
      const E = s().battle!.combatants.find((c) => c.camp === 'ennemis')!;
      W.fate = 3;
      applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: E.id } }, spell: { id: sort.id }, target: { kind: 'entite', entityId: { id: W.id } }, mode: 'forcerLaReussite' }]);
      survivreAuDestin();
      const apres = s().battle!.combatants.find((c) => c.id === W.id)!;
      expect(apres.dead).toBeFalsy();
      expect(apres).toMatchObject({ fate: 2, outOfRencontre: true, exitReason: 'destin' });
    });
  });
});
