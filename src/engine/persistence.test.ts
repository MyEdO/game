import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { isPersistentCondition, carryOverState, entreeEnRencontre, sortieDeRencontre } from './persistence';
import { finDEffet } from './conditions';
import { releaseConditionLocks } from './poseDesEtats';
import type { Applique } from './faits';
import type { Condition } from './flowCore';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { dechirureFractureFicheId } from './evolutionDesTraumas';
import { avecSequelles } from './trauma';
import { traumaAuxDes, type Convalescence } from './trauma.testkit';
import type { HitLocation } from './types';
const tk = (k: 'dechirure' | 'fracture', s: 'mineur' | 'majeur', loc: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }) => traumaAuxDes(dechirureFractureFicheId(k, s, loc), convalescence, loc, cat);
import type { Combatant } from './types';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from './idsDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

function baseCombatant(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Test', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(3), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4,
    ...over,
  }) as Combatant;
}

describe('persistence — classement RAW des États', () => {
  it('classe les États persistants (LDB 16-États ; Munition logée LDB 62 l.248 ; Carreau de Harponneur DPG 21 l.109)', () => {
    for (const id of ['hemorragique', 'empoisonne', 'en-flammes', 'extenue', 'brise', 'inconscient', 'munition-logee', 'carreau-de-harponneur', 'harpon-barbele']) {
      expect(isPersistentCondition(id, cat), id).toBe(true);
    }
  });
  it('exclut les États transitoires', () => {
    for (const n of ['surpris', 'a-terre', 'sonne', 'aveugle', 'assourdi', 'empetre']) {
      expect(isPersistentCondition(n, cat), n).toBe(false);
    }
  });
  it('un marqueur SANS entrée au catalogue est transitoire (aucun repli implicite)', () => {
    expect(entreeDe('etats', 'petrifie', cat)).toBeUndefined();
    expect(isPersistentCondition('petrifie', cat)).toBe(false);
  });
  it('PARITÉ : les États déclarés persistants dans `etats.json` sont EXACTEMENT ceux du classement RAW', () => {
    // Le catalogue brut inclut Souillé, conservé jusqu’au nettoyage (CRB 042 l.47-49), et Paniqué (EER 084 l.77-85).
    // Les États d'une coque : MDG 69 l.15, MDG 70 l.19-25, l.64, l.74, l.108 ; MSRC 29 l.29-61 ; Lustria 83 l.139-141 ; de son moteur : MDG 56 l.130-155 ; MSRC 39 l.248-257 ; de ses bêtes : TOS 24 l.11 ; d'un véhicule : EDOC 044 l.99, EDOC 047 l.34 ; d'un engin à vapeur : EW 17 l.20-36 ; EW 19 l.122, l.131.
    const declares = collectionDuCatalogue('etats', cat).filter((e) => e.persistsAfterCombat).map((e) => e.id).sort();
    expect(declares).toEqual([
      'besmirched', 'brise', 'carreau-de-harponneur', 'empoisonne', 'en-flammes', 'extenue', 'harpon-barbele', 'hemorragique', 'inconscient', 'munition-logee', 'panique',
      'en-flammes-navire', 'voie-d-eau', 'coque-percee', 'inondation', 'alourdi', 'naufrage', 'derive', 'gouvernail-brise', 'mat-fissure', 'barre-brisee', 'ancre-a-la-traine', 'ancre-prise', 'echoue', 'empetre-navire', 'hors-de-controle', 'chavire', 'reparation-temporaire', 'greement-arrache', 'rame-brisee',
      'charbon-humide', 'foyer-noye', 'moteur-a-reparer', 'moteur-a-reparer-fluvial', 'moteur-qui-broute', 'moteur-qui-broute-fluvial', 'moteur-qui-refroidit', 'pression-perdue', 'pression-qui-remonte', 'reservoir-rompu', 'reservoir-rompu-fluvial',
      'betes-perdues',
      'vehicule-endommage', 'vehicule-force',
      'acces-detruit', 'emballement', 'epave', 'fuite-de-vapeur', 'surchauffe', 'vehicule-hors-d-usage', 'vehicule-renverse',
    ].sort());
  });
});

describe('persistence — carryOverState', () => {
  it('un véhicule endommagé que l’on a forcé garde son délai (EDOC 044 l.99)', () => {
    const c = baseCombatant({ conditions: [{ id: 'vehicule-endommage', value: 1 }, { id: 'vehicule-force', value: 1, roundsLeft: 3 }, { id: 'vehicule-incontrolable', value: 1, roundsLeft: 3 }] });
    expect(carryOverState(c, [], cat).conditions).toEqual([{ id: 'vehicule-endommage', value: 1 }, { id: 'vehicule-force', value: 1, roundsLeft: 3 }]);
  });
  it('conserve Blessures, critiques, mort et les États persistants ; jette le transitoire', () => {
    const c = baseCombatant({
      wounds: blessuresDeBase(12, 4),
      conditions: [{ id: 'hemorragique', value: 2 }, { id: 'surpris', value: 1 }, { id: 'extenue', value: 1 }],
      criticalWounds: 1, roundsAtZero: 0, dead: false, outOfRencontre: false,
    });
    const s = carryOverState(c, [], cat);
    expect(s.wounds!.current).toBe(4);
    expect(s.criticalWounds).toBe(1);
    expect(s.conditions!.find((x) => x.id === 'hemorragique')?.value).toBe(2);
    expect(s.conditions!.some((x) => x.id === 'extenue')).toBe(true);
    expect(s.conditions!.some((x) => x.id === 'surpris')).toBe(false);
  });
  it('purge les effets bornés à la rencontre et ceux comptés en Turns, et garde l’effet d’un sort à durée en Rounds (LDB 10 l.362 ; CRB 021 l.63 ; CRB 021 l.199)', () => {
    const c = baseCombatant({ activeEffects: [] });
    const poser = (ops: GameOp[], defaultDurationRounds?: number) => applyOps(c, ops, { catalogue: cat, auteurId: 'x', idNeuf: idsDeTest, defaultDurationRounds });
    poser([{ op: 'effetDurable', effet: 'distrait', durationRounds: 2, finDeRencontre: true }]);
    poser([{ op: 'effetDurable', effet: 'battue', jusquALaFinDuProchainTour: true }]);
    poser([{ op: 'ap', amount: 1, jusquALaFinDuProchainTour: true }]);
    poser([{ op: 'ap', amount: 2 }], 3);
    expect(c.activeEffects!.map((e) => e.duration.scale), 'prémisse : quatre effets posés').toEqual(['rounds', 'tours', 'tours', 'rounds']);
    expect(carryOverState(c, [], cat).activeEffects?.map((e) => [e.apAll, e.duration])).toEqual([[2, { scale: 'rounds', left: 3 }]]);
  });
  it('un effet lié à une aire du champ de bataille finit avec la rencontre (LDB 46 l.122 ; HEPG 46 l.243)', () => {
    const c = baseCombatant({ activeEffects: [] });
    const aire = { x: 3, y: 3, altitude: 0, rayon: 2 };
    applyOps(c, [{ op: 'effetDurable', effet: 'brumes-tournoyantes', dansLAire: true }, { op: 'effetDurable', effet: 'distrait' }], { catalogue: cat, auteurId: 'x', idNeuf: idsDeTest, defaultDurationRounds: 4, aire });
    expect(c.activeEffects!.map((e) => !!e.aire), 'prémisse : un seul des deux tient à l’aire').toEqual([true, false]);
    expect(carryOverState(c, [], cat).activeEffects?.map((e) => e.effectId)).toEqual(['distrait']);
  });
  it('dit la fin des effets que la fin de la rencontre retire (CRB 021 l.63 ; #6994)', () => {
    const c = baseCombatant({ activeEffects: [] });
    applyOps(c, [{ op: 'ap', amount: 1, jusquALaFinDuProchainTour: true }], { catalogue: cat, auteurId: 'x', idNeuf: idsDeTest, label: 'Garde' });
    applyOps(c, [{ op: 'ap', amount: 2 }], { catalogue: cat, auteurId: 'x', idNeuf: idsDeTest, label: 'Armure de sort', defaultDurationRounds: 3 });
    const a: Applique = [];
    carryOverState(c, a, cat);
    expect(a).toEqual([finDEffet(c, { label: 'Garde' })]);
  });
  it('reporte la mort ; l’éjection de la RENCONTRE n’en fait pas partie (LDB 17 l.31/l.35)', () => {
    expect(carryOverState(baseCombatant({ dead: true }), [], cat).dead).toBe(true);
    expect(carryOverState(baseCombatant({ summon: { byId: 'mage', label: 'Sort', spellId: 'sort', expiresAtTime: 60 } }), [], cat).summon, 'son lien au Sort').toMatchObject({ byId: 'mage', expiresAtTime: 60 });
    expect('outOfRencontre' in carryOverState(baseCombatant({ outOfRencontre: true }), [], cat)).toBe(false);
  });
  it('ne partage pas les références de conditions (copie défensive)', () => {
    const c = baseCombatant({ conditions: [{ id: 'hemorragique', value: 1 }] });
    const s = carryOverState(c, [], cat);
    expect(s.conditions).toEqual(c.conditions);
    expect(s.conditions![0]).not.toBe(c.conditions[0]);
  });
  it('reporte soinRencontreUtilise (limite 1 soin/rencontre survit au combat)', () => {
    expect(carryOverState(baseCombatant({ soinRencontreUtilise: true }), [], cat).soinRencontreUtilise).toBe(true);
    expect(carryOverState(baseCombatant({}), [], cat).soinRencontreUtilise).toBeUndefined();
  });
  it('persiste la munition Empaleuse logée combat → hors-combat (LDB 62 l.248, #473)', () => {
    const c = baseCombatant({
      conditions: [{ id: 'munition-logee', value: 2 }, { id: 'surpris', value: 1 }],
    });
    const s = carryOverState(c, [], cat);
    expect(s.conditions!.find((x) => x.id === 'munition-logee')?.value).toBe(2);
  });
  it('persiste les traumatismes', () => {
    const c = baseCombatant({ traumas: avecSequelles([], [tk('fracture', 'mineur', 'jambeG')]) });
    const s = carryOverState(c, [], cat);
    expect(s.traumas!.length).toBe(1);
    expect(s.traumas![0].ops?.some((o) => o.op === 'moveScale')).toBe(true);
  });
});

describe('persistence — un État dont le verrou tient sort de la rencontre (LDB 18 l.15, l.53)', () => {
  const sansHemorragie: Condition = { kind: 'compare', subject: { who: 'target', etat: 'hemorragique' }, op: '==', value: 0 };
  const sortie = (c: Combatant) => carryOverState(c, [], cat).conditions!.map((x) => x.id);
  const entree = (c: Combatant) => entreeEnRencontre(c, [], cat).conditions.map((x) => x.id);
  const auxDeuxCoutures = (c: Combatant, id: string, garde: boolean) => {
    expect(sortie(c).includes(id), `retour : ${id}`).toBe(garde);
    expect(entree(c).includes(id), `entrée : ${id}`).toBe(garde);
  };

  it('À Terre à 0 Blessure tient (LDB 18 l.15)', () => {
    auxDeuxCoutures(baseCombatant({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'a-terre', value: 1 }] }), 'a-terre', true);
  });
  it('À Terre à 3 Blessures tombe (LDB 16 l.39)', () => {
    auxDeuxCoutures(baseCombatant({ wounds: blessuresDeBase(12, 3), conditions: [{ id: 'a-terre', value: 1 }] }), 'a-terre', false);
  });
  it('Sonné jusqu’à l’Aide médicale tient, puis tombe une fois l’Aide reçue (LDB 18 l.120)', () => {
    const c = baseCombatant({ conditions: [{ id: 'sonne', value: 1, unlockBy: 'medicalAid' }] });
    auxDeuxCoutures(c, 'sonne', true);
    releaseConditionLocks(c, 'medicalAid', cat);
    auxDeuxCoutures(c, 'sonne', false);
  });
  it('Aveuglé jusqu’à l’Aide médicale tient (LDB 18 l.70)', () => {
    auxDeuxCoutures(baseCombatant({ conditions: [{ id: 'aveugle', value: 1, unlockBy: 'medicalAid' }] }), 'aveugle', true);
  });
  it('Aveuglé tant qu’un Hémorragique reste tient ; sans Hémorragique, il tombe (LDB 18 l.68)', () => {
    const aveugle = { id: 'aveugle', value: 1, lockedUntil: sansHemorragie };
    auxDeuxCoutures(baseCombatant({ conditions: [{ id: 'hemorragique', value: 2 }, { ...aveugle }] }), 'aveugle', true);
    auxDeuxCoutures(baseCombatant({ conditions: [{ ...aveugle }] }), 'aveugle', false);
  });
  it('Inconscient jusqu’à la fin de la rencontre tombe malgré son verrou d’acte (LDB 18 l.53)', () => {
    auxDeuxCoutures(baseCombatant({ conditions: [{ id: 'inconscient', value: 1, finDeRencontre: true }] }), 'inconscient', false);
  });
});

describe('persistence — le camp est un état de la rencontre (#5252, D3 de #5199)', () => {
  it('un héros entré en camp ennemi en sort héros, ses Blessures reportées', () => {
    const h = baseCombatant();
    const adverse: Combatant = { ...entreeEnRencontre(h, [], cat), camp: 'ennemis', wounds: blessuresDeBase(12, 5) };
    const sorti = sortieDeRencontre(h, adverse, [], cat);
    expect([sorti.camp, sorti.wounds.current]).toEqual(['groupe', 5]);
  });
});

it('conserve le même état à l’entrée et au retour selon le catalogue de la rencontre', () => {
  const etat = entreeDe('etats', 'hemorragique', cat)!;
  const avec = catalogueDeTest({ 'etats.json': [{ ...etat, persistsAfterCombat: true }] });
  const sans = catalogueDeTest({ 'etats.json': [{ ...etat, persistsAfterCombat: false }] });
  const avant = baseCombatant();
  const enRencontre = baseCombatant({ conditions: [{ id: etat.id, value: 2 }] });
  for (const [catalogue, conserve] of [[avec, true], [sans, false], [avec, true]] as const) {
    expect(entreeEnRencontre(enRencontre, [], catalogue).conditions.some((e) => e.id === etat.id)).toBe(conserve);
    expect(sortieDeRencontre(avant, enRencontre, [], catalogue).conditions.some((e) => e.id === etat.id)).toBe(conserve);
  }
  expect(enRencontre.conditions).toEqual([{ id: etat.id, value: 2 }]);
});
