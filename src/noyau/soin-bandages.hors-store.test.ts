/**
 * Les Bandages dans le soin (#3059 I3) : le Test déclaré (Guérison / Dextérité), les Bandages engagés, et l'issue que
 * `jetValider('soins')` applique. LDB 74 l.41 ; LDB 09 l.260-261 ; LDB 16 l.107 ; LDB 18 l.308-311 ;
 * LDB 10 l.19, l.897-899 ; LDB 23 l.209. Valeurs de lacune (orchestrateur, 2026-11-03) : une unité s'use, la Dextérité
 * retire 1 État, Intermédiaire (+0).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { FLOWS } from './rollFlowSpecs';
import { jetsEnVue, libelleDeTest } from './jetsEnVue';
import { fenetreDuSoin } from './soin';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { applyOps } from '../engine/ops';
import { makeRNG } from '../engine/dice';
import { itemFromTrappingById, unarmedWeapon } from '../engine/items';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { garanti } from '../lib/garanti';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const bandage = (uid: string): ItemInstance => ({ ...garanti(itemFromTrappingById('bandages', idsDeTest), 'bandages', 'Bandages'), uid });
const GUERISON = [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never;

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Doc', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 35, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4, traumas: [],
    weapons: [unarmedWeapon()], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, items: [], pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

/** Un combat en cours : un adversaire loin tient la rencontre ouverte (sa fin purge `woundDressed`, `combatFlow`). */
function combat(allies: Combatant[]) {
  const combatants = [...allies, hero({ id: 'gob', label: 'Gob', kind: 'ennemi', pos: { x: 9, y: 9 } })];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', pendingHeal: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: 'soins', selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const enCombat = (id: string) => garanti(banc.getState().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const hemorragie = (id: string) => enCombat(id).conditions.find((c) => c.id === 'hemorragique')?.value ?? 0;
/** Le jet posé par le résolveur, figé au dé `roll` réussi de DR `sl`. */
function jete(roll: number, success: boolean, sl: number) {
  banc.getState().jetLancer('soins');
  const ph = garanti(banc.getState().pendingHeal, 'heal', 'soin');
  banc.setState({ pendingHeal: { ...ph, roll, success: verdictFixe(success), sl: drFixe(sl) } });
}

describe('Hémorragie et Bandage en régime CRB (038 l.23 et 042 l.57, 100 l.44)', () => {
  beforeEach(() => banc.recomposer(catalogueDuJeu5e()));

  it('le matériel du patient suffit en combat, le Bandage d’un tiers reste inaccessible', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', items: [bandage('b1')], pos: { x: 2, y: 1 } });
    combat([doc, al, hero({ id: 'tiers', items: [bandage('b2')], pos: { x: 6, y: 1 } })]);
    const g = banc.getState;
    g().ouvrirLaGuerison('al');
    expect(g().pendingHeal).toMatchObject({ mode: 'blessures', difficulty: 'intermediaire', fourniture: null });
    g().jetRegler('soins', 'fourniture', 'b2');
    expect(g().pendingHeal?.fourniture).toBeNull();
    jete(12, true, 1);
    g().jetValider('soins');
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
    expect(g().pendingHeal).toBeNull();
    banc.setState({ mode: 'exploration', battle: null, party: [doc, al, tiers], medic: null });
    g().ouvrirLeMedecin('al');
    expect(g().pendingHeal).toMatchObject({ healerId: 'doc', mode: 'blessures', fourniture: null });
    jete(12, true, 1);
    g().jetValider('soins');
    expect(g().party.find((c) => c.id === 'tiers')?.items).toHaveLength(1);
  });

  it('un soin professionnel est fourni en matériel même si tout le groupe est démuni', () => {
    const al = hero({ id: 'al' });
    banc.setState({ mode: 'exploration', battle: null, party: [al], pendingHeal: null,
      medic: { patientId: 'al', npc: { id: 'barbier', label: nomDe({ id: 'barbier', label: 'Barbier' }),
        skill: { id: 'guerison', value: 50 }, intBonus: 3, acts: [{ act: 'blessures' }] } } });
    const g = banc.getState;
    expect(g().pendingHeal?.healerId).toBe('barbier');
    expect(FLOWS.soins.fermetures(g).lancer).toBeNull();
    jete(12, true, 1);
    g().jetValider('soins');
    expect(g().party[0].wounds.current).toBe(12);
  });

  it('le matériel conditionne le premier jet mais pas la reprise d’une ancienne issue', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] });
    const al = hero({ id: 'al', pos: { x: 2, y: 1 } });
    combat([doc, al]);
    const g = banc.getState;
    g().ouvrirLaGuerison('al');
    const ph = garanti(g().pendingHeal, 'al', 'soin');
    combat([{ ...doc, items: [] }, al]);
    banc.setState({ pendingHeal: ph });
    expect(FLOWS.soins.fermetures(g)).toMatchObject({ lancer: 'nonOffert', valider: 'nonOffert' });
    banc.setState({ pendingHeal: { ...ph, roll: 12, success: verdictFixe(true), sl: drFixe(1) } });
    expect(FLOWS.soins.fermetures(g).valider).toBeNull();
    g().jetValider('soins');
    expect(enCombat('al').wounds.current).toBe(12);
  });

  const patient = () => hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 8 }], pos: { x: 2, y: 1 } });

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
    expect(banc.getState().pendingHeal?.mode).toBe(mode);
    if (engage) banc.getState().jetRegler('soins', 'fourniture', 'b1');
    jete(succes ? 10 : 80, succes, succes ? 1 : -1);
    banc.getState().jetValider('soins');
    expect(hemorragie('al')).toBe(reste);
    expect(enCombat('al').wounds.current).toBe(pb);
    expect(enCombat('doc').items).toHaveLength(engage ? 0 : 1);
  });

  it.each([
    { contexte: 'combat', succes: true },
    { contexte: 'infirmerie', succes: false },
  ])('reprise en $contexte du Test de Dextérité déjà lancé, réussite $succes (LDB 74 l.41)', ({ contexte, succes }) => {
    const doc = hero({ id: 'doc', items: [bandage('b1'), bandage('b2')], skills: GUERISON });
    const al = patient();
    al.soinRencontreUtilise = true;
    const g = banc.getState;
    if (contexte === 'combat') {
      combat([doc, al]);
      g().ouvrirLaGuerison('al');
    } else {
      banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null, pendingHeal: null });
      g().ouvrirLeMedecin('al');
    }
    const ph = garanti(g().pendingHeal, 'al', 'soin');
    const roll = succes ? 21 : 76;
    banc.setState({ pendingHeal: { ...ph, test: 'dexterite', fourniture: 'b1', skillValue: 35, target: 35,
      roll, sl: drFixe(succes ? 1 : -4), success: verdictFixe(succes) } });
    expect(FLOWS.soins.fermetures(g)).toMatchObject({ lancer: 'jetLance', valider: null });
    expect(fenetreDuSoin(g())?.test.options.find((o) => o.valeur === 'dexterite')?.libelle).toBe(libelleDeTest('dexterite'));
    expect(jetsEnVue(g()).find((j) => j.flux === 'soins')?.lignes[0]).toMatchObject({
      reference: { genre: 'caracteristique', id: 'dexterite' }, jet: { d100: roll, reussi: succes },
    });
    g().jetValider('soins');
    expect(g().pendingHeal?.roll ?? null).toBeNull();
    g().jetValider('soins');
    const groupe = g().battle?.combatants ?? g().party;
    expect(groupe.find((c) => c.id === 'doc')?.items).toHaveLength(1);
    expect(groupe.find((c) => c.id === 'al')?.conditions.find((c) => c.id === 'hemorragique')?.value).toBe(succes ? 7 : 8);
    if (contexte === 'combat') expect(g().battle?.acted).toBe(true);
    else {
      g().fenetreFermer('infirmerie');
      expect(g().medic).toBeNull();
    }
  });

  it.each(['combat', 'infirmerie'])('Bandage seul en %s, sans Guérison, sans dé ni dépense de Résilience', (contexte) => {
    const doc = hero({ id: 'doc', items: [bandage('b1')], resilience: 1 });
    const al = patient();
    if (contexte === 'combat') {
      combat([doc, al]);
      banc.getState().ouvrirLaGuerison('al');
    } else {
      banc.setState({ mode: 'exploration', battle: null, party: [doc, al], medic: null, pendingHeal: null });
      banc.getState().ouvrirLeMedecin('al');
    }
    const g = banc.getState;
    expect(g().pendingHeal).toMatchObject({ mode: 'hemorragique', fourniture: null });
    expect(FLOWS.soins.fermetures(g)).toMatchObject({ lancer: 'nonOffert', valider: 'nonOffert', forcerLaReussite: 'nonOffert' });
    g().jetValider('soins');
    expect(g().pendingHeal?.fourniture).toBeNull();
    g().jetRegler('soins', 'fourniture', 'b1');
    expect(FLOWS.soins.fermetures(g).valider).toBeNull();
    g().jetLancer('soins');
    g().jetImposerLeResultat('soins', 5);
    g().jetForcerLaReussite('soins');
    expect(g().pendingHeal?.roll).toBeNull();
    expect(fenetreDuSoin(g())?.fourniture?.choisie).toBe('b1');
    expect(jetsEnVue(g()).find((j) => j.flux === 'soins')?.lignes[0]).toMatchObject({ cible: null, reference: null });
    g().jetValider('soins');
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
      banc.getState().jetRegler('soins', 'mode', 'hemorragique');
      if (avec) banc.getState().jetRegler('soins', 'fourniture', 'b1');
      jete(10, true, 1);
      banc.getState().jetValider('soins');
      expect(hemorragie('al')).toBe(reste);
      expect(enCombat('doc').items!.length).toBe(avec ? 0 : 1);
    }
  });

  it('Dextérité sous Bandages (soigneur sans Guérison) : Test de Dextérité, 1 État retiré quel que soit le DR', () => {
    combat([hero({ id: 'doc', items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 4 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    banc.getState().jetRegler('soins', 'mode', 'hemorragique');
    const ph = banc.getState().pendingHeal!;
    expect([ph.test, ph.fourniture, ph.skillValue, ph.difficulty]).toEqual(['dexterite', 'b1', 35, 'intermediaire']);
    jete(10, true, 3);
    banc.getState().jetValider('soins');
    expect(hemorragie('al')).toBe(3);
  });

  it('Dextérité sans Bandages : non offerte (soin refusé)', () => {
    combat([hero({ id: 'doc' }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 4 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    expect(banc.getState().pendingHeal).toBeNull();
  });

  it('en Dextérité : le soin de Blessures est refusé, et les Bandages ne se retirent pas', () => {
    combat([hero({ id: 'doc', items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    banc.getState().jetRegler('soins', 'mode', 'hemorragique');
    banc.getState().jetRegler('soins', 'mode', 'blessures');
    banc.getState().jetRegler('soins', 'fourniture', null);
    expect([banc.getState().pendingHeal!.mode, banc.getState().pendingHeal!.fourniture]).toEqual(['hemorragique', 'b1']);
  });

  it('un porteur de Guérison choisit la Dextérité, seulement Bandages engagés (réglage `soins.test`)', () => {
    combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    banc.getState().jetRegler('soins', 'mode', 'hemorragique');
    banc.getState().jetRegler('soins', 'test', 'dexterite');
    expect(banc.getState().pendingHeal!.test).toBe('guerison');
    banc.getState().jetRegler('soins', 'fourniture', 'b1');
    banc.getState().jetRegler('soins', 'test', 'dexterite');
    expect([banc.getState().pendingHeal!.test, banc.getState().pendingHeal!.skillValue]).toEqual(['dexterite', 35]);
  });
});

describe('Blessures et Aide Médicale sous Bandages (LDB 09 l.260 ; LDB 18 l.311)', () => {
  it('soin de Blessures réussi : la Blessure Critique de la rencontre est pansée (`woundDressed`) seulement sous Bandages', () => {
    for (const avec of [true, false]) {
      combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), tookCriticalThisFight: true, pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      if (avec) banc.getState().jetRegler('soins', 'fourniture', 'b1');
      jete(10, true, 1);
      banc.getState().jetValider('soins');
      expect(!!enCombat('al').woundDressed).toBe(avec);
    }
  });

  it('soin de Blessures réussi sous Bandages sans Blessure Critique : rien à panser, aucun Critique à venir n’est couvert', () => {
    combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    banc.getState().jetRegler('soins', 'fourniture', 'b1');
    jete(10, true, 1);
    banc.getState().jetValider('soins');
    expect(!!enCombat('al').woundDressed).toBe(false);
  });

  // LDB 18 l.311 ; LDB 16 l.107 ; décision de l'orchestrateur (2026-11-03, #3059) : le Bandage seul est une Aide Médicale.
  it.each<[string, Partial<Combatant>, [boolean | undefined, number | undefined, number]]>([
    ['une séquelle en attente est levée, l’Hémorragique sans verrou reste', { conditions: [{ id: 'hemorragique', value: 3 }], traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never }, [false, 3, 1]],
    ['un Hémorragique verrouillé « par Aide Médicale » est retiré', { conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'medicalAid' }] }, [undefined, undefined, 1]],
    ['sans Aide Médicale attendue, l’acte se refuse et l’unité est gardée', { conditions: [{ id: 'hemorragique', value: 3 }] }, [undefined, 3, 2]],
  ])('à l’infirmerie, un Bandage sur soi-même : %s', (_cas, etat, attendu) => {
    banc.setState({ mode: 'exploration', battle: null, medic: null, pendingHeal: null, party: [hero({ id: 'doc', items: [bandage('b1'), bandage('b2')], ...etat })] });
    const g = banc.getState;
    g().ouvrirLeMedecin('doc');
    g().jetRegler('soins', 'mode', 'bandage');
    g().jetRegler('soins', 'fourniture', 'b1');
    g().jetValider('soins');
    const [doc] = g().party;
    expect([doc.traumas?.[0]?.awaitingMedicalAid, doc.conditions.find((c) => c.id === 'hemorragique')?.value, doc.items!.length]).toEqual(attendu);
    expect(doc.woundDressed).toBeUndefined();
  });

  it.each([['soi-même', 'doc'], ['un autre', 'al']])('poser un Bandage sur %s porte l’Aide Médicale, sans Test ni Compétence, d’une Action (LDB 18 l.311 ; AA 11 l.98)', (_qui, id) => {
    const blesse = { traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never };
    combat([hero({ id: 'doc', wounds: blessuresDeBase(12), items: [bandage('b1')], ...(id === 'doc' ? blesse : {}) }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12), pos: { x: 2, y: 1 }, ...(id === 'al' ? blesse : {}) })]);
    const g = banc.getState;
    g().ouvrirLaGuerison(id);
    expect(g().pendingHeal).toMatchObject({ mode: 'bandage', fourniture: null });
    g().jetRegler('soins', 'fourniture', 'b1');
    g().jetValider('soins');
    expect([enCombat(id).traumas![0].awaitingMedicalAid, enCombat('doc').items, g().battle!.acted]).toEqual([false, [], true]);
  });

  it('soin raté sous Bandages : l’unité s’use et l’Aide Médicale est reçue ; raté sans Bandages, rien', () => {
    for (const avec of [true, false]) {
      combat([hero({ id: 'doc', skills: GUERISON, items: [bandage('b1')] }), hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), traumas: [{ traumaId: 'z', awaitingMedicalAid: true }] as never, pos: { x: 2, y: 1 } })]);
      banc.getState().ouvrirLaGuerison('al');
      if (avec) banc.getState().jetRegler('soins', 'fourniture', 'b1');
      jete(90, false, -5);
      const avant = banc.getState().battle!.log.length;
      banc.getState().jetValider('soins');
      expect(enCombat('al').traumas![0].awaitingMedicalAid).toBe(!avec);
      const aides = banc.getState().battle!.log.slice(avant).map((l) => l.entree).filter((e) => e.sorte === 'fait' && e.fait.genre === 'aideMedicale');
      expect(aides.map((e) => (e.sorte === 'fait' ? e.fait.cible : null)), 'une Aide Médicale par acte (LDB 18 l.308-311)').toEqual(avec ? ['al'] : []);
      expect(enCombat('doc').items!.length).toBe(avec ? 0 : 1);
      const usees = banc.getState().battle!.log.slice(avant).flatMap(({ entree: e }) => (e.sorte === 'fait' && e.fait.genre === 'possession' ? [[e.fait.cible, e.fait.valeur, e.source]] : []));
      expect(usees, 'l’unité usée se dit chez son porteur, sous l’acte de Soin').toEqual(avec ? [['doc', -1, { entite: { kind: 'action', id: 'soins' } }]] : []);
    }
  });
});

describe('+DR des Talents « Tests : » et inversion sur le soin (LDB 10 l.19, l.897-899 ; LDB 23 l.209)', () => {
  it('Pansement de fortune en Round de combat : la Guérison réussie gagne +1 DR au jet', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    for (let seed = 1; seed < 40; seed++) {
      combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
      seedBattleRng(seed);
      banc.getState().ouvrirLaGuerison('al');
      banc.getState().jetLancer('soins');
      const ph = banc.getState().pendingHeal!;
      if (!ph.success) continue;
      expect(ph.sl).toBe(evaluateTest(ph.roll!, cibleDuTest(ph.target)).sl + 1);
      return;
    }
    throw new Error('aucune graine ne réussit le Test');
  });

  it('le dé fixé du soin garde le +1 DR de Pansement de fortune en Round de combat (même issue que le jet)', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    banc.getState().jetLancer('soins');
    banc.getState().jetImposerLeResultat('soins', 5);
    const ph = garanti(banc.getState().pendingHeal, 'heal', 'soin');
    expect([ph.roll, ph.success, ph.sl]).toEqual([5, true, evaluateTest(5, cibleDuTest(ph.target)).sl + 1]);
  });

  it('jeton « Pratiquer » Guérison : inverse le soin raté (82 → 28), +1 DR de Pansement de fortune en combat', () => {
    const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    applyOps(doc, [{ op: 'grantReverseToken', skill: { id: 'guerison' } }], { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1), label: 'Pratiquer' });
    combat([doc, hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3), pos: { x: 2, y: 1 } })]);
    banc.getState().ouvrirLaGuerison('al');
    lesDesA(1, 82, () => banc.getState().jetLancer('soins'));
    banc.getState().jetInverser('soins');
    const apres = banc.getState().pendingHeal!;
    expect([apres.roll, apres.success, apres.sl]).toEqual([28, true, evaluateTest(28, cibleDuTest(apres.target)).sl + 1]);
  });

  it('hors Round de combat : Chirurgie donne +1 DR, Pansement de fortune rien (LDB 10 l.182, l.897)', () => {
    for (const [talentId, sl] of [['chirurgie', 3], ['pansement-de-fortune', 2]] as const) {
      const doc = hero({ id: 'doc', skills: GUERISON, talents: [{ talentId, times: 1 }] as never });
      applyOps(doc, [{ op: 'grantReverseToken', skill: { id: 'guerison' } }], { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1), label: 'Pratiquer' });
      const al = hero({ id: 'al', label: 'Al', wounds: blessuresDeBase(12, 3) });
      banc.setState({
        battle: null, party: [doc, al], medic: { patientId: 'al' },
        pendingHeal: { healerId: 'doc', healerName: fixtureText('Doc'), targetId: 'al', mode: 'blessures', intBonus: 4, test: 'guerison', fourniture: null, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, target: 40, roll: null, success: verdictFixe(false), sl: drFixe(0) },
      });
      lesDesA(1, 82, () => banc.getState().jetLancer('soins'));
      banc.getState().jetInverser('soins');
      expect([talentId, banc.getState().pendingHeal!.sl]).toEqual([talentId, sl]);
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
      banc.getState().jetRegler('soins', 'mode', 'hemorragique');
      if (c.bandages) banc.getState().jetRegler('soins', 'fourniture', 'b1');
      expect(banc.getState().pendingHeal!.test).toBe(c.test);
      banc.setState({ pendingHeal: { ...banc.getState().pendingHeal!, roll: 82, target: 40, success: verdictFixe(false), sl: drFixe(-4) } });
      expect(FLOWS.soins.reverseAvailable(banc.getState), JSON.stringify(c)).toBe(c.offert);
    }
  });
});

describe('Coop : seul le siège du porteur engage ses Bandages (`user-arbitrage-coop-inventaire-par-proprietaire-bg3`)', () => {
  const net = (ownership: Record<string, number>) => ({ ...initialNet(), mode: 'hote' as const, mySeat: 0, ownership, slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } });
  const ph = (healerId: string) => ({ healerId, healerName: fixtureText('S'), targetId: 'al', mode: 'hemorragique' as const, intBonus: 4, test: 'guerison' as const, fourniture: null, skillValue: 50, difficulty: 'intermediaire' as const, ligne: { base: 50, mods: [], target: 50, difficulty: 'intermediaire' as const }, target: 50, roll: null, success: verdictFixe(false), sl: drFixe(0) });
  const paire = () => [intentAllowedFor(banc.getState(), 2, 'jetRegler', ['soins', 'fourniture', 'b1']), intentAllowedFor(banc.getState(), 1, 'jetRegler', ['soins', 'fourniture', 'b1'])];

  it('combat : les Bandages du patient (siège 2) — siège 2 accepté, siège du soigneur (1) refusé', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }], pos: { x: 2, y: 1 } });
    combat([doc, al]);
    banc.setState({ pendingHeal: ph('doc'), net: net({ doc: 1, al: 2 }) as never });
    expect(paire()).toEqual([true, false]);
  });

  it('infirmerie, soigneur héros : siège du patient (2) accepté, siège du soigneur (1) refusé', () => {
    const doc = hero({ id: 'doc', skills: GUERISON });
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }] });
    banc.setState({ party: [doc, al], medic: { patientId: 'al' }, pendingHeal: ph('doc'), net: net({ doc: 1, al: 2 }) as never });
    expect(paire()).toEqual([true, false]);
  });

  it('infirmerie, soigneur PNJ : siège du patient (2) accepté, hôte (0) refusé', () => {
    const al = hero({ id: 'al', label: 'Al', items: [bandage('b1')], conditions: [{ id: 'hemorragique', value: 2 }] });
    banc.setState({
      party: [al], net: net({ al: 2 }) as never, pendingHeal: ph('pnj-soigneur'),
      medic: { patientId: 'al', npc: { id: 'medecin', label: nomDe({ id: 'medecin', label: 'Médecin' }), skill: { id: 'guerison', value: 50 }, intBonus: 4, acts: [{ act: 'hemorragique' }] } },
    });
    expect([intentAllowedFor(banc.getState(), 2, 'jetRegler', ['soins', 'fourniture', 'b1']), intentAllowedFor(banc.getState(), 0, 'jetRegler', ['soins', 'fourniture', 'b1'])]).toEqual([true, false]);
  });
});
