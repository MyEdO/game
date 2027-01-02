/**
 * Les Bandages dans le soin (#3059 I3) : le Test déclaré (Guérison / Dextérité), les Bandages engagés, et l'issue que
 * sa validation applique. LDB 74 l.41 ; LDB 09 l.260-261 ; LDB 16 l.107 ; LDB 18 l.306-309 ;
 * LDB 10 l.19, l.893-895 ; LDB 23 l.207. Valeurs de lacune (orchestrateur, 2026-11-03) : une unité s'use, la Dextérité
 * retire 1 État, Intermédiaire (+0).
 */
import { etapeDuSoinDe, forcerLeSoin, imposerAuSoin, lancerLeSoin, poserLIssue, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { bus, EVT, type ChargesDuBus } from './bus';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { FLOWS } from './rollFlowSpecs';
import { jetsEnVue, libelleDeTest } from './jetsEnVue';
import { fenetreDuSoin } from './soin';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { applyOps } from '../engine/ops';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { besoinDuMode } from '../engine/healing';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { garanti } from '../lib/garanti';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
/** Ceux sur qui flotte un échec. */
let echecs: (string | undefined)[] = [];
const noter = ({ kind, to }: ChargesDuBus[typeof EVT.ANIM_FLOAT]) => { if (kind === 'rate') echecs.push(to); };
beforeEach(() => { echecs = []; bus.on(EVT.ANIM_FLOAT, noter); });
afterEach(() => bus.off(EVT.ANIM_FLOAT, noter));

const bandage = (uid: string): ItemInstance => ({ ...garanti(itemFromTrappingById('bandages', idsDeTest), 'bandages', 'Bandages'), uid });
const GUERISON = [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never;

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 35, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4, traumas: [],
    weapons: [unarmedWeapon()], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, items: [], pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

/** Un combat en cours : un adversaire loin tient la rencontre ouverte (sa fin purge `woundDressed`, `combat/`). */
function combat(allies: Combatant[]) {
  const combatants = [...allies, hero({ id: 'gob', label: 'Gob', camp: 'ennemis', pos: { x: 9, y: 9 } })];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const enCombat = (id: string) => garanti(banc.getState().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const hemorragie = (id: string) => enCombat(id).conditions.find((c) => c.id === 'hemorragique')?.value ?? 0;
const patient = () => hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 8 }], pos: { x: 2, y: 1 } });
/** Le jet posé par le résolveur, figé au dé `roll` réussi de DR `sl`. */
function jete(roll: number, success: boolean, sl: number) {
  lancerLeSoin(banc);
  poserLIssue(banc, { roll, success: verdictFixe(success), sl: drFixe(sl) });
}

describe('Hémorragie et Bandage en régime CRB (CRB 038 l.23 et CRB 042 l.57, CRB 100 l.44)', () => {
  beforeEach(() => banc.recomposer(catalogueDuJeu5e()));

  it('le matériel du patient suffit en combat, le Bandage d’un tiers reste inaccessible', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', items: [bandage('b1')], pos: { x: 2, y: 1 } });
    combat([doc, al, hero({ id: 'tiers', items: [bandage('b2')], pos: { x: 6, y: 1 } })]);
    const g = banc.getState;
    g().ouvrirLaGuerison('al');
    expect(soinTenu(g())).toMatchObject({ mode: 'blessures', difficulty: 'intermediaire', fourniture: null });
    reglerLeSoin(banc, 'fourniture', 'b2');
    expect(soinTenu(g())?.fourniture).toBeNull();
    jete(12, true, 1);
    validerLeSoin(banc);
    expect(enCombat('al').wounds.current).toBe(12);
    expect(enCombat('al').items).toHaveLength(1);
  });

  it('les fournitures du groupe ne donnent accès au soin qu’à l’infirmerie', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', pos: { x: 2, y: 1 } });
    const tiers = hero({ id: 'tiers', pos: { x: 6, y: 1 }, items: [bandage('b1')] });
    combat([doc, al, tiers]);
    const g = banc.getState;
    g().ouvrirLaGuerison('al');
    expect(soinTenu(g())).toBeNull();
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al, tiers], medic: null });
    g().ouvrirLeMedecin('al');
    expect(soinTenu(g())).toMatchObject({ healerId: 'doc', mode: 'blessures', fourniture: null });
    jete(12, true, 1);
    validerLeSoin(banc);
    expect(g().party.find((c) => c.id === 'tiers')?.items).toHaveLength(1);
  });

  it('un soin professionnel est fourni en matériel même si tout le groupe est démuni', () => {
    const al = hero({ id: 'al' });
    banc.setState({ mode: 'exploration', battle: null, party: [al],
      medic: { patientId: 'al', npc: { id: 'barbier', label: nomDe({ id: 'barbier', label: 'Barbier' }),
        skill: { id: 'guerison', value: 50 }, intBonus: 3, acts: [{ act: 'blessures' }] } } });
    const g = banc.getState;
    expect(soinTenu(g())?.healerId).toBe('barbier');
    etapeDuSoinDe(banc);
    expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id).lancer).toBeNull();
    jete(12, true, 1);
    validerLeSoin(banc);
    expect(g().party[0].wounds.current).toBe(12);
  });

  it.each([
    { mode: 'hemorragique', succes: true, engage: true, reste: 2, pb: 10 },
    { mode: 'hemorragique', succes: true, engage: false, reste: 3, pb: 10 },
    { mode: 'hemorragique', succes: false, engage: true, reste: 7, pb: 10 },
    { mode: 'blessures', succes: true, engage: true, reste: 5, pb: 12 },
    { mode: 'blessures', succes: false, engage: true, reste: 7, pb: 10 },
  ] as const)('$mode, réussite $succes, Bandage engagé $engage', ({ mode, succes, engage, reste, pb }) => {
    const al = patient();
    al.soinRencontreUtilise = mode === 'hemorragique';
    combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), al]);
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())?.mode).toBe(mode);
    if (engage) reglerLeSoin(banc, 'fourniture', 'b1');
    jete(succes ? 10 : 80, succes, succes ? 1 : -1);
    validerLeSoin(banc);
    /** Le geste nomme le blessé ; manqué, il se voit sur le soigneur. #7981 */
    expect(banc.getState().battle!.log.some((e) => e.actorId === 'doc' && e.targetId === 'al' && e.entite?.id === 'soins')).toBe(true);
    expect(echecs).toEqual(succes ? [] : ['doc']);
    expect(hemorragie('al')).toBe(reste);
    expect(enCombat('al').wounds.current).toBe(pb);
    expect(enCombat('doc').items).toHaveLength(engage ? 0 : 1);
  });

  it.each(['combat', 'infirmerie'])('Bandage seul en %s, sans Guérison, sans dé ni dépense de Résilience', (contexte) => {
    const doc = hero({ id: 'doc', items: [bandage('b1')], resilience: 1 });
    const al = patient();
    if (contexte === 'combat') {
      combat([doc, al]);
      banc.getState().ouvrirLaGuerison('al');
    } else {
      banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
      banc.getState().ouvrirLeMedecin('al');
    }
    const g = banc.getState;
    expect(soinTenu(g())).toMatchObject({ mode: 'hemorragique', fourniture: contexte === 'combat' ? 'b1' : null });
    expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id)).toMatchObject({ lancer: 'nonOffert', valider: contexte === 'combat' ? null : 'choixDu', forcerLaReussite: 'nonOffert' });
    if (contexte === 'infirmerie') {
      validerLeSoin(banc);
      expect(soinTenu(g())?.fourniture).toBeNull();
      reglerLeSoin(banc, 'fourniture', 'b1');
    }
    expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id).valider).toBeNull();
    lancerLeSoin(banc);
    imposerAuSoin(banc, 5);
    forcerLeSoin(banc);
    expect(soinTenu(g())?.roll).toBeNull();
    expect(fenetreDuSoin(g())?.fourniture?.choisie).toBe('b1');
    expect(jetsEnVue(g()).flatMap((j) => j.lignes)).toEqual([]);
    validerLeSoin(banc);
    const groupe = g().battle?.combatants ?? g().party;
    const soigne = groupe.find((c) => c.id === 'al')!;
    expect(soigne.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(7);
    expect(soigne.soinRencontreUtilise).toBeFalsy();
    expect(groupe.find((c) => c.id === 'doc')).toMatchObject({ items: [], resilience: 1 });
    if (contexte === 'combat') expect(g().battle?.acted).toBe(true);
    else expect(g().medic).not.toBeNull();
  });
});

describe('Hémorragie sous Bandages (LDB 09 l.261 ; LDB 74 l.41)', () => {
  it('Guérison réussie DR 1 sur 4 États : 1 restant avec Bandages, 2 sans', () => {
    for (const [avec, reste] of [[true, 1], [false, 2]] as const) {
      combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 4 }], pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      reglerLeSoin(banc, 'acte', 'hemorragique');
      if (avec) reglerLeSoin(banc, 'fourniture', 'b1');
      jete(10, true, 1);
      validerLeSoin(banc);
      expect(hemorragie('al')).toBe(reste);
      expect(enCombat('doc').items!.length).toBe(avec ? 0 : 1);
    }
  });

  it('Dextérité sous Bandages (soigneur sans Guérison) : Test de Dextérité, 1 État retiré quel que soit le DR', () => {
    combat([hero({ id: 'doc', items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 4 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    const ph = soinTenu(banc.getState())!;
    expect([ph.test, ph.fourniture, ph.skillValue, ph.difficulty]).toEqual(['dexterite', 'b1', 35, 'intermediaire']);
    jete(10, true, 3);
    validerLeSoin(banc);
    expect(hemorragie('al')).toBe(3);
  });

  it.each([
    { contexte: 'combat', succes: true },
    { contexte: 'infirmerie', succes: false },
  ])('en $contexte, le Test de Dextérité, réussite $succes (LDB 74 l.41)', ({ contexte, succes }) => {
    const doc = hero({ id: 'doc', items: [bandage('b1'), bandage('b2')], skills: GUERISON });
    const al = patient();
    const g = banc.getState;
    if (contexte === 'combat') {
      combat([doc, al]);
      g().ouvrirLaGuerison('al');
    } else {
      banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null });
      g().ouvrirLeMedecin('al');
    }
    reglerLeSoin(banc, 'acte', 'hemorragique');
    reglerLeSoin(banc, 'fourniture', 'b1');
    reglerLeSoin(banc, 'test', 'dexterite');
    expect(fenetreDuSoin(g())?.test?.options.find((o) => o.valeur === 'dexterite')?.libelle).toBe(libelleDeTest('dexterite'));
    const roll = succes ? 21 : 76;
    jete(roll, succes, succes ? 1 : -4);
    expect(FLOWS.cascade.fermetures(g, etapeDuSoinDe(banc).id)).toMatchObject({ lancer: 'jetLance', valider: null });
    expect(jetsEnVue(g()).find((j) => j.flux === 'cascade')?.lignes[0]).toMatchObject({
      reference: { genre: 'caracteristique', id: 'dexterite' }, jet: { d100: roll, reussi: succes },
    });
    validerLeSoin(banc);
    expect(soinTenu(g())?.roll ?? null).toBeNull();
    const groupe = g().battle?.combatants ?? g().party;
    expect(groupe.find((c) => c.id === 'doc')?.items).toHaveLength(1);
    expect(groupe.find((c) => c.id === 'al')?.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(succes ? 7 : 8);
    if (contexte === 'combat') expect(g().battle?.acted).toBe(true);
    else {
      g().fenetreFermer('infirmerie');
      expect(g().medic).toBeNull();
    }
  });

  it('Dextérité sans Bandages : non offerte (soin refusé)', () => {
    combat([hero({ id: 'doc' }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 4 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    expect(soinTenu(banc.getState())).toBeNull();
  });

  it('en Dextérité : le soin de Blessures est refusé, et les Bandages ne se retirent pas', () => {
    combat([hero({ id: 'doc', items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    reglerLeSoin(banc, 'acte', 'blessures');
    reglerLeSoin(banc, 'fourniture', null);
    expect([soinTenu(banc.getState())!.mode, soinTenu(banc.getState())!.fourniture]).toEqual(['hemorragique', 'b1']);
  });

  it('un porteur de Guérison choisit la Dextérité, seulement Bandages engagés (réglage `cascade.test`)', () => {
    combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    reglerLeSoin(banc, 'test', 'dexterite');
    expect(soinTenu(banc.getState())!.test).toBe('guerison');
    reglerLeSoin(banc, 'fourniture', 'b1');
    reglerLeSoin(banc, 'test', 'dexterite');
    expect([soinTenu(banc.getState())!.test, soinTenu(banc.getState())!.skillValue]).toEqual(['dexterite', 35]);
  });
});

describe('Blessures et Aide Médicale sous Bandages (LDB 09 l.260 ; LDB 18 l.309)', () => {
  it('soin de Blessures réussi : la Blessure Critique de la rencontre est pansée (`woundDressed`) seulement sous Bandages', () => {
    for (const avec of [true, false]) {
      combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), tookCriticalThisFight: true, pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      if (avec) reglerLeSoin(banc, 'fourniture', 'b1');
      jete(10, true, 1);
      validerLeSoin(banc);
      expect(!!enCombat('al').woundDressed).toBe(avec);
    }
  });

  it('soin de Blessures réussi sous Bandages sans Blessure Critique : rien à panser, aucun Critique à venir n’est couvert', () => {
    combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'fourniture', 'b1');
    jete(10, true, 1);
    validerLeSoin(banc);
    expect(!!enCombat('al').woundDressed).toBe(false);
  });

  // LDB 18 l.309 ; LDB 16 l.107 ; décision de l'orchestrateur (2026-11-03, #3059) : le Bandage seul est une Aide Médicale.
  it.each<[string, Partial<Combatant>, [boolean | undefined, number | undefined, number]]>([
    ['une séquelle en attente est levée, l’Hémorragique sans verrou reste', { conditions: [{ id: 'hemorragique', value: 3 }], traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never }, [false, 3, 1]],
    ['un Hémorragique verrouillé « par Aide Médicale » est retiré', { conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'medicalAid' }] }, [undefined, undefined, 1]],
  ])('à l’infirmerie, un Bandage sur soi-même : %s', (_cas, etat, attendu) => {
    banc.setState({ mode: 'exploration', battle: null, medic: null, party: [hero({ id: 'doc', items: [bandage('b1'), bandage('b2')], ...etat })] });
    const g = banc.getState;
    g().ouvrirLeMedecin('doc');
    reglerLeSoin(banc, 'acte', 'bandage');
    reglerLeSoin(banc, 'fourniture', 'b1');
    validerLeSoin(banc);
    const [doc] = g().party;
    expect([doc.traumas?.[0]?.awaitingMedicalAid, doc.conditions.find((c) => c.id === 'hemorragique')?.value, doc.items!.length]).toEqual(attendu);
    expect(doc.woundDressed).toBeUndefined();
  });

  it('à l’infirmerie, un Bandage sans Aide Médicale attendue : l’acte se refuse', () => {
    banc.setState({ mode: 'exploration', battle: null, medic: { patientId: 'doc' }, party: [hero({ id: 'doc', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 3 }] })] });
    reglerLeSoin(banc, 'acte', 'bandage');
    expect(banc.getState().refus).not.toBeNull();
    expect(banc.getState().medic?.acte).toBeUndefined();
  });

  it.each([['soi-même', 'doc'], ['un autre', 'al']])('poser un Bandage sur %s porte l’Aide Médicale, sans Test ni Compétence, d’une Action (LDB 18 l.309 ; AA 84 l.95)', (_qui, id) => {
    const blesse = { traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never };
    combat([hero({ id: 'doc', wounds: blessuresDeBase(12), items: [bandage('b1')], ...(id === 'doc' ? blesse : {}) }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12), pos: { x: 2, y: 1 }, ...(id === 'al' ? blesse : {}) })]);
    const g = banc.getState;
    g().ouvrirLaGuerison(id);
    expect(soinTenu(g())).toMatchObject({ mode: 'bandage', fourniture: 'b1' });
    validerLeSoin(banc);
    expect([enCombat(id).traumas![0].awaitingMedicalAid, enCombat('doc').items, g().battle!.acted]).toEqual([false, [], true]);
  });

  it.each([
    ['le Bandage seul', 'bandage', 'b1', null, 1, 0],
    ['un soin de Blessures réussi sous Bandages', 'blessures', 'b1', true, 1, 0],
    ['l’Aide Médicale ratée', 'aideMedicale', null, false, 1, 1],
    ['l’Aide Médicale réussie', 'aideMedicale', null, true, 0, 0],
  ] as const)('%s : un verrou qui dicte son Test ne cède qu’à ce Test, les autres à tout (LDB 46 l.41 ; VDM 10 l.225)', (_nom, acte, fourniture, reussi, oreille, sonne) => {
    const conditions = [{ id: 'assourdi', value: 1, pionsLies: [{ rang: 1, unlockBy: 'medicalAid', difficulty: 'accessible' }] }, { id: 'sonne', value: 1, unlockBy: 'medicalAid' }] as never;
    combat([hero({ id: 'doc', skills: reussi === null ? [] : GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), conditions, pos: { x: 2, y: 1 } })]);
    const g = banc.getState;
    g().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', acte);
    reglerLeSoin(banc, 'fourniture', fourniture);
    expect(soinTenu(g())).toMatchObject({ mode: acte, fourniture });
    if (reussi !== null) jete(reussi ? 11 : 90, reussi, reussi ? 2 : -3);
    validerLeSoin(banc);
    const reste = (id: string) => enCombat('al').conditions.find((c) => c.id === id)?.value ?? 0;
    expect([reste('assourdi'), reste('sonne')]).toEqual([oreille, sonne]);
  });

  it('un verrou qui dicte son Test ne fait pas offrir le Bandage seul', () => {
    const conditions = [{ id: 'assourdi', value: 1, pionsLies: [{ rang: 1, unlockBy: 'medicalAid', difficulty: 'accessible' }] }] as never;
    const sourd = hero({ id: 'al', wounds: blessuresDeBase(12), conditions });
    expect([besoinDuMode(sourd, 'bandage'), besoinDuMode(sourd, 'aideMedicale')]).toEqual([false, true]);
  });

  it('soin raté sous Bandages : l’unité s’use et l’Aide Médicale est reçue ; raté sans Bandages, rien', () => {
    for (const avec of [true, false]) {
      combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never, pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      if (avec) reglerLeSoin(banc, 'fourniture', 'b1');
      jete(90, false, -5);
      const avant = banc.getState().battle!.log.length;
      validerLeSoin(banc);
      expect(enCombat('al').traumas![0].awaitingMedicalAid).toBe(!avec);
      const aides = banc.getState().battle!.log.slice(avant).map((l) => l.entree).filter((e) => e.sorte === 'fait' && e.fait.genre === 'aideMedicale');
      expect(aides.map((e) => (e.sorte === 'fait' ? e.fait.cible : null)), 'une Aide Médicale par acte (LDB 18 l.306-309)').toEqual(avec ? ['al'] : []);
      expect(enCombat('doc').items!.length).toBe(avec ? 0 : 1);
      const usees = banc.getState().battle!.log.slice(avant).flatMap(({ entree: e }) => (e.sorte === 'fait' && e.fait.genre === 'possession' ? [[e.fait.cible, e.fait.valeur, e.source]] : []));
      expect(usees, 'l’unité usée se dit chez son porteur, sous l’acte de Soin').toEqual(avec ? [['doc', -1, { entite: { kind: 'action', id: 'soins' } }]] : []);
    }
  });
});

describe('+DR des Talents « Tests : » et inversion sur le soin (LDB 10 l.19, l.893-895 ; LDB 23 l.207)', () => {
  it('Pansement de fortune en Round de combat : la Guérison réussie gagne +1 DR au jet', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    for (let seed = 1; seed < 40; seed++) {
      combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
      seedBattleRng(seed);
      banc.getState().ouvrirLaGuerison('al');
      lancerLeSoin(banc);
      const ph = soinTenu(banc.getState())!;
      if (!ph.success) continue;
      expect(ph.sl).toBe(evaluateTest(ph.roll!, cibleDuTest(ph.target!)).sl + 1);
      return;
    }
    throw new Error('aucune graine ne réussit le Test');
  });

  it('le dé fixé du soin garde le +1 DR de Pansement de fortune en Round de combat (même issue que le jet)', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    lancerLeSoin(banc);
    imposerAuSoin(banc, 5);
    const ph = garanti(soinTenu(banc.getState()), 'heal', 'soin');
    expect([ph.roll, ph.success, ph.sl]).toEqual([5, true, evaluateTest(5, cibleDuTest(ph.target!)).sl + 1]);
  });

  it('jeton « Pratiquer » Guérison : inverse le soin raté (82 → 28), +1 DR de Pansement de fortune en combat', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    applyOps(doc, [{ op: 'grantReverseToken', skill: { id: 'guerison' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Pratiquer' });
    combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    lesDesA(1, 82, () => lancerLeSoin(banc));
    banc.getState().jetInverser('cascade', etapeDuSoinDe(banc).id);
    const apres = soinTenu(banc.getState())!;
    expect([apres.roll, apres.success, apres.sl]).toEqual([28, true, evaluateTest(28, cibleDuTest(apres.target!)).sl + 1]);
  });

  it('hors Round de combat : Chirurgie donne +1 DR, Pansement de fortune rien (LDB 10 l.180, l.893)', () => {
    for (const [talentId, sl] of [['chirurgie', 6], ['pansement-de-fortune', 5]] as const) {
      const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId, times: 1 }] as never });
      applyOps(doc, [{ op: 'grantReverseToken', skill: { id: 'guerison' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Pratiquer' });
      const al = hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3) });
      banc.setState({
        battle: null, party: [doc, al], medic: { patientId: 'al' }, pendingCascade: null,
      });
      lesDesA(1, 82, () => lancerLeSoin(banc));
      banc.getState().jetInverser('cascade', etapeDuSoinDe(banc).id);
      expect([talentId, soinTenu(banc.getState())!.sl]).toEqual([talentId, sl]);
    }
  });

  it('Pansement de fortune (inversion) : offert sur une Guérison ratée sous Bandages, ni sans, ni en Dextérité', () => {
    const talents = [{ talentId: 'pansement-de-fortune', times: 1 }] as never;
    const cas = [
      { skills: GUERISON, bandages: true, test: 'guerison', offert: true },
      { skills: GUERISON, bandages: false, test: 'guerison', offert: false },
      { skills: [], bandages: true, test: 'dexterite', offert: false },
    ] as const;
    for (const c of cas) {
      combat([hero({ id: 'doc', skills: c.skills as never, talents, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      reglerLeSoin(banc, 'acte', 'hemorragique');
      if (c.bandages) reglerLeSoin(banc, 'fourniture', 'b1');
      expect(soinTenu(banc.getState())!.test).toBe(c.test);
      poserLIssue(banc, { roll: 82, target: 40, success: verdictFixe(false), sl: drFixe(-4) });
      expect(FLOWS.cascade.reverseAvailable(banc.getState, etapeDuSoinDe(banc).id), JSON.stringify(c)).toBe(c.offert);
    }
  });
});

describe('Coop : seul le siège du porteur engage ses Bandages (`user-arbitrage-coop-inventaire-par-proprietaire-bg3`)', () => {
  const net = (ownership: Record<string, number>) => ({ ...initialNet(), mode: 'hote' as const, mySeat: 0, ownership, slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } });
  const paire = () => {
    const { id } = etapeDuSoinDe(banc);
    return [intentAllowedFor(banc.getState(), 2, 'jetRegler', ['cascade', 'fourniture', 'b1', id]), intentAllowedFor(banc.getState(), 1, 'jetRegler', ['cascade', 'fourniture', 'b1', id])];
  };

  it('combat : les Bandages du patient (siège 2) — siège 2 accepté, siège du soigneur (1) refusé', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    combat([doc, al]);
    banc.getState().ouvrirLaGuerison('al');
    reglerLeSoin(banc, 'acte', 'hemorragique');
    banc.setState({ net: net({ doc: 1, al: 2 }) as never });
    expect(paire()).toEqual([true, false]);
  });

  it('infirmerie, soigneur héros : siège du patient (2) accepté, siège du soigneur (1) refusé', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }] });
    banc.setState({ party: [doc, al], medic: { patientId: 'al' }, net: net({ doc: 1, al: 2 }) as never });
    expect(paire()).toEqual([true, false]);
  });

  it('infirmerie, soigneur PNJ : siège du patient (2) accepté, hôte (0) refusé', () => {
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }] });
    banc.setState({
      party: [al], net: net({ al: 2 }) as never,
      medic: { patientId: 'al', npc: { id: 'medecin', label: nomDe({ id: 'medecin', label: 'Médecin' }), skill: { id: 'guerison', value: 50 }, intBonus: 4, acts: [{ act: 'hemorragique' }] } },
    });
    const { id } = etapeDuSoinDe(banc);
    expect([intentAllowedFor(banc.getState(), 2, 'jetRegler', ['cascade', 'fourniture', 'b1', id]), intentAllowedFor(banc.getState(), 0, 'jetRegler', ['cascade', 'fourniture', 'b1', id])]).toEqual([true, false]);
  });
});
