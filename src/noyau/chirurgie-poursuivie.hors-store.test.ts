import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { t } from '../i18n';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { avecSequelles, dechirureFractureFicheId, traumaById } from '../engine/trauma';
import { addCondition, hasCondition, inDeathCondition, raisonVerrouEtat } from '../engine/conditions';
import { raisonDeModeDeSoin } from '../engine/healing';
import { setRule, resetRule } from '../engine/policy';
import { TIME_COST } from '../engine/timeCost';
import { ligneDeTexte } from '../engine/journal';
import type { Combatant } from '../engine/types';

/** #5173 — la Chirurgie poursuivie à 0 Blessures : LDB 10 l.184 ; LDB 12 l.172 ; LDB 18 l.17, l.34, l.53 ; LDB 17 l.29-32 ;
 *  #5173 c.7261759180 Q1, Q2. */

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };

function heros(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    kind: 'heros', characteristics: CHARS, wounds: blessuresDeBase(12), advantage: 0, conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [],
    fortune: 0, resilience: 0, fate: 0, traumas: [], critEntriesSuffered: [], pos: { x: 1, y: 1 }, ...p,
  } as Combatant) as Combatant;
}

const chirurgien = () => heros({ id: 'doc', label: 'Doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }], talents: [{ talentId: 'chirurgie', times: 1 }] });
/** Patient à `pb` PB, BE 3, une Fracture (Majeure) à la jambe gauche à opérer. */
const patient = (pb: number, p: Partial<Combatant> = {}) => heros({
  id: 'p', label: 'Patient', wounds: blessuresDeBase(12, pb),
  traumas: avecSequelles([], [traumaById(dechirureFractureFicheId('fracture', 'majeur', 'jambeG'), { be: 3, d10: 5 }, 'jambeG')]), ...p,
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
afterEach(() => { seedBattleRng(1); resetRule('chirurgie-dr-cible'); });

const s = () => banc.getState();
const lePatient = () => s().party.find((c) => c.id === 'p')!;
const leChirurgien = () => s().party.find((c) => c.id === 'doc')!;

/** Arme l'opération sur la Fracture et joue sa première passe, au jet imposé `jet` (Guérison 70). */
function opererUnePasse(p: Combatant, jet: number, doc: Combatant = chirurgien()): void {
  banc.setState({ mode: 'exploration', battle: null, party: [doc, p], pendingHeal: null, pendingSurgery: null, medic: null, pendingCascade: null, journal: [], gameTime: 0 });
  s().ouvrirLeMedecin('p');
  s().jetRegler('soins', 'mode', 'chirurgie');
  s().jetLancer('soins');
  passe(jet);
}

function passe(jet: number): void {
  s().jetLancer('chirurgie');
  s().jetImposerLeResultat('chirurgie', jet);
  s().jetValider('chirurgie');
}

/** L'opération reste armée sans passe posée : le brouillon de l'infirmerie en offre la reprise. */
function attendLaReprise(): void {
  expect(s().medic?.surgery, 'l’opération reste armée').toBeDefined();
  expect(s().pendingSurgery, 'aucune passe posée entre deux passes').toBeNull();
  expect(s().pendingHeal?.mode, 'le brouillon offre la reprise de l’opération').toBe('chirurgie');
}

/** Joue l'acte immédiat `mode` au jet imposé `jet`, entre deux passes. */
function soigner(mode: 'hemorragie' | 'blessures', jet: number): void {
  s().jetRegler('soins', 'mode', mode);
  s().jetLancer('soins');
  s().jetImposerLeResultat('soins', jet);
  s().jetValider('soins');
  draineCascade(s);
}

describe('#5470 — entre deux passes, les actes immédiats sans perdre le cumul (LDB 09 l.258-259 ; LDB 10 l.184 ; LDB 12 l.172)', () => {
  it('l’Hémorragie arrêtée puis des Blessures rendues entre deux passes : le cumul gardé, l’opération réussie à sa reprise', () => {
    opererUnePasse(patient(12), 30);
    draineCascade(s);
    const cumul = s().medic?.surgery?.cumDR;
    expect(cumul).toBeGreaterThan(0);
    expect(lePatient().wounds.current, '1d10 de la passe, puis 1 de l’Hémorragique au Round').toBe(6);
    expect(hasCondition(lePatient(), 'hemorragique')).toBe(true);
    attendLaReprise();
    soigner('hemorragie', 20);
    expect(hasCondition(lePatient(), 'hemorragique'), 'la Guérison retire l’Hémorragique (LDB 09 l.259)').toBe(false);
    soigner('blessures', 20);
    expect(lePatient().wounds.current, 'BI + DR, au plafond').toBe(12);
    expect(s().medic?.surgery?.cumDR, 'le cumul du Test étendu est gardé').toBe(cumul);
    s().jetRegler('soins', 'mode', 'blessures');
    expect(s().pendingHeal?.mode, 'un seul jet de soin des Blessures par rencontre (LDB 09 l.258)').not.toBe('blessures');
    s().jetRegler('soins', 'mode', 'chirurgie');
    s().jetLancer('soins');
    passe(30);
    draineCascade(s);
    expect(s().medic?.surgery, 'la cible atteinte clôt l’opération').toBeUndefined();
    expect(lePatient().traumas?.some((x) => x.needsSurgery), 'la Fracture opérée').toBe(false);
  });
});

describe('#5470 — une Hémorragie que seule la Chirurgie lève (LDB 18)', () => {
  it('ne s’offre pas au soin, qui dit son verrou', () => {
    const p = patient(12);
    addCondition(p, 'hemorragique');
    const bleed = p.conditions.find((x) => x.id === 'hemorragique')!;
    bleed.unlockBy = 'surgery';
    expect(raisonDeModeDeSoin(p, 'hemorragie')).toBe(raisonVerrouEtat(bleed, p));
    expect(raisonDeModeDeSoin(p, 'hemorragie')).not.toBeNull();
  });
});

describe('#5173 — une passe de Chirurgie poursuivie à 0 Blessures', () => {
  it('passe manquée à 3 PB, 5 Blessures : Critique à la plaie opérée −20 sous le BE, un Round joué, l’opération armée attend sa reprise sur le patient Inconscient', () => {
    opererUnePasse(patient(3), 85);
    const p = lePatient();
    expect(p.wounds.current).toBe(0);
    expect(p.criticalWounds, 'l’excédent de 2 donne une Blessure critique (LDB 18 l.17)').toBe(1);
    expect(p.critEntriesSuffered, 'jambe, 50 − 20 = 30 : Perte d’équilibre (LDB 18 l.17 ; #5173 c.7261759180 Q2)').toEqual(['perte-d-equilibre']);
    expect(hasCondition(p, 'inconscient'), 'à 0 avec Hémorragique (LDB 16 l.105)').toBe(true);
    expect(s().gameTime, 'le Round attend le Test que la Critique impose (LDB 18 l.164)').toBe(0);
    draineCascade(s);
    expect(s().gameTime, 'un Round s’écoule après la passe (LDB 12 l.172)').toBe(TIME_COST.combatRound);
    expect(s().journal, 'le Round joue l’Hémorragique').toContainEqual(ligneDeTexte(t('cond.bleedSurvive', { name: 'Patient', roll: 50, threshold: 10 })));
    expect(s().medic?.surgery?.cumDR).toBe(0);
    attendLaReprise();
  });

  it('la passe qui atteint la cible réussit même à 0 PB : la Critique de l’excédent, le Round, puis la Blessure réparée et le Test d’infection', () => {
    setRule('chirurgie-dr-cible', 5);
    opererUnePasse(patient(3), 1);
    const plaie = 'plaie-1';
    expect(lePatient().traumas!.map((x) => x.uid)).toContain(plaie);
    expect(lePatient().criticalWounds).toBe(1);
    expect(draineCascade(s), 'le Test de la Critique, puis celui d’infection (LDB 10 l.184)').toContain('maladieDeFinDeCombat');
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
    expect(s().pendingSurgery).toBeNull();
    expect(s().journal).toContainEqual(ligneDeTexte(t('medic.interrupted', { healer: 'Doc' })));
  });

  it('un chirurgien Inconscient pendant la passe ferme l’opération', () => {
    const doc = chirurgien();
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient(12)], pendingHeal: null, pendingSurgery: null, medic: null, pendingCascade: null, journal: [] });
    s().ouvrirLeMedecin('p');
    s().jetRegler('soins', 'mode', 'chirurgie');
    s().jetLancer('soins');
    s().jetLancer('chirurgie');
    s().jetImposerLeResultat('chirurgie', 85);
    leChirurgien().conditions.push({ id: 'inconscient', value: 1 });
    s().jetValider('chirurgie');
    expect(s().medic?.surgery).toBeUndefined();
    expect(s().pendingSurgery).toBeNull();
  });

  it('une Critique létale ouvre le Destin ; « Comment ça a pu rater ? » rend le patient d’avant la passe, puis joue le Round, l’opération armée attend sa reprise', () => {
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1, { fate: 1 }), 85);
    expect(s().pendingFateSave?.heroId).toBe('p');
    expect(s().gameTime, 'la passe s’arrête au Destin').toBe(0);
    s().fenetreChoisir('destin', 'issue', 'eviter');
    const p = lePatient();
    expect(p.fate).toBe(0);
    expect(p.wounds.current).toBe(1);
    expect(p.criticalWounds ?? 0).toBe(0);
    expect(hasCondition(p, 'hemorragique')).toBe(false);
    expect(s().gameTime).toBe(TIME_COST.combatRound);
    attendLaReprise();
  });

  it('« Comment ça a pu rater ? » sur la passe qui atteint la cible : la reprise clôt l’opération (Blessure réparée, Test d’infection)', () => {
    setRule('chirurgie-dr-cible', 5);
    des.d10 = 10;
    des.d100 = 100;
    opererUnePasse(patient(1, { fate: 1 }), 1);
    const plaie = lePatient().traumas![0].uid;
    expect(s().pendingFateSave?.heroId).toBe('p');
    s().fenetreChoisir('destin', 'issue', 'eviter');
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
    expect(s().pendingSurgery).toBeNull();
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
    expect(inDeathCondition(lePatient())).toBe(false);
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(lePatient().dead).toBeFalsy();
    expect(lePatient().fate).toBe(1);
  });

  it('Inconscient à 0 PB, Blessures critiques au-delà du BE : le Round écoulé le tue', () => {
    const p = heros({ id: 'p', label: 'Mourant', wounds: blessuresDeBase(12, 0), criticalWounds: 4, conditions: [{ id: 'inconscient', value: 1 }] });
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [] });
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(lePatient().dead).toBe(true);
    expect(s().journal).toContainEqual(ligneDeTexte(t('upkeep.succumb', { name: 'Mourant' })));
  });

  it('… sauvé par un Point de Destin : 1 PB, Destin −1', () => {
    const p = heros({ id: 'p', label: 'Mourant', fate: 1, wounds: blessuresDeBase(12, 0), criticalWounds: 4, conditions: [{ id: 'inconscient', value: 1 }] });
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [] });
    s().laisserPasserLeTemps(TIME_COST.combatRound);
    expect(lePatient().dead).toBeFalsy();
    expect(lePatient().fate).toBe(0);
    expect(lePatient().wounds.current).toBe(1);
  });
});
