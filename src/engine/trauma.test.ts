import { describe, it, expect, vi } from 'vitest';
import { faitsDe } from './faits';
import { traumaById, dechirureFractureFicheId, consolidateAmputations, applyFractureEnd } from './evolutionDesTraumas';
import {
  echelleDeMouvement,
  treatTrauma,
  hasTreatableTrauma,
  passiveTestMod,
  avecSequelles,
  type SequelleNeuve,
  skillModSum,
  prosthesisMoveRestore,
  volatilsDeCarac,
  passiveMods,
} from './trauma';
import { traumaAuxDes, type Convalescence } from './trauma.testkit';
import { effectiveChar } from './characteristics';
import { sansEsquive } from './jambes';
import { effectiveMovement } from './encumbrance';
import { defenseValue } from './modeDeCombat';
import type { Combatant, ItemInstance, Trauma, HitLocation } from './types';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import * as politique from './policy';

const source = { book: 'livre-des-temoins' };
type Fiche = NonNullable<LivreDeTest['traumas.json']>[number];
const fiche = (id: string, label: string, opt: Partial<Fiche> = {}): Fiche => ({
  id, type: 'traumas', label, desc: `Séquelle de test : ${label}.`, source, ...opt,
});
const fracture = (zone: string, severity: 'mineur' | 'majeur', ops: Fiche['ops'] = []): Fiche =>
  fiche(`fracture-${zone}-${severity === 'mineur' ? 'mineure' : 'majeure'}`, `Fracture témoin ${zone}`, { kind: 'fracture', gravite: severity, difficulteDeGuerison: severity === 'mineur' ? 'accessible' : 'intermediaire', ops });
const dechirure = (zone: string, severity: 'mineur' | 'majeur', ops: Fiche['ops'] = []): Fiche =>
  fiche(`dechirure-${zone}-${severity === 'mineur' ? 'mineure' : 'majeure'}`, `Déchirure témoin ${zone}`, { kind: 'dechirure', gravite: severity, ops });
const demiMouvement = { op: 'moveScale', num: 1, den: 2 } as const;
const passifsDuTorse = [demiMouvement, { op: 'charMod', characteristic: 'force', mod: -17 }, { op: 'charMod', characteristic: 'agilite', mod: -13 }] satisfies NonNullable<Fiche['ops']>;
const chargeNeutre = catalogueDeTest({
  'encumbranceTiers.json': [{
    id: 'charge-neutre-du-test', type: 'encumbranceTiers', label: 'Charge neutre', source,
    tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, travelFatigue: 0, extenueSupplementaire: 0, immobile: false,
  }],
});
const membreLimite = idDeFixtureSousCatalogue('trauma', 'membre-limite-du-temoin', undefined, chargeNeutre);
const visionReduite = idDeFixtureSousCatalogue('trauma', 'vision-reduite-du-temoin', undefined, chargeNeutre);
const ouieReduite = idDeFixtureSousCatalogue('trauma', 'ouie-reduite-du-temoin', undefined, chargeNeutre);
const cat = catalogueDeTest({
  ...livreDe(chargeNeutre),
  'calendarWeekdays.json': Array.from({ length: 8 }, (_, index) => ({
    id: `jour-du-temoin-${index + 1}`, type: 'calendarWeekdays', label: `Jour ${index + 1}`, source,
  })),
  'traumas.json': [
    dechirure('jambe', 'mineur', [demiMouvement, { op: 'skillMod', skill: { id: 'esquive' }, mod: -7 }]),
    dechirure('jambe', 'majeur', [demiMouvement]),
    dechirure('autre', 'mineur'),
    fracture('torse', 'mineur', passifsDuTorse),
    fracture('torse', 'majeur', passifsDuTorse),
    fracture('jambe', 'mineur', [demiMouvement, { op: 'skillMod', skill: { id: 'esquive' }, mod: -16 }]),
    fracture('bras', 'mineur'),
    fracture('tete', 'mineur'),
    fiche('fracture-mal-ressoudee-membre', 'Consolidation de test'),
    fiche('perte-locale-du-temoin', 'Perte locale du témoin', {
      cumul: { portee: 'localisation', escalade: { atLeast: 4, versTraumaId: membreLimite, mode: 'remplace' } },
    }),
    fiche(membreLimite, 'Membre limité du témoin', { ops: [{ op: 'maxWeaponHands', hands: 1 }] }),
    fiche('perte-par-paires-du-temoin', 'Pertes par paires du témoin', {
      cumul: { portee: 'porteur', parPalier: { taille: 2, ops: [{ op: 'charMod', characteristic: 'sociabilite', mod: -3 }] } },
    }),
    fiche('perte-visuelle-du-temoin', 'Atteinte visuelle unitaire du témoin', {
      cumul: { portee: 'porteur', parPalier: { taille: 1, ops: [{ op: 'testMod', characteristic: 'sociabilite', amount: -4 }] },
        escalade: { atLeast: 2, versTraumaId: visionReduite, mode: 'ajoute' } },
    }),
    fiche('perte-auditive-du-temoin', 'Atteinte auditive unitaire du témoin', {
      cumul: { portee: 'porteur', escalade: { atLeast: 2, versTraumaId: ouieReduite, mode: 'ajoute' } },
    }),
    fiche(visionReduite, 'Atteinte visuelle cumulée du témoin', { ops: [
      { op: 'testMod', characteristic: 'capacite-de-combat', amount: -11 },
      { op: 'testMod', characteristic: 'capacite-de-tir', amount: -11 },
      { op: 'skillMod', skill: { id: 'esquive' }, mod: -11 },
      { op: 'skillMod', skill: { id: 'chevaucher' }, mod: -11 },
      { op: 'skillMod', skill: { id: 'perception' }, mod: -11, sense: 'vue' },
    ] }),
    fiche(ouieReduite, 'Atteinte auditive cumulée du témoin', { ops: [
      { op: 'skillMod', skill: { id: 'perception' }, mod: -14, sense: 'ouie' },
    ] }),
  ],
});

/** Trauma de déchirure/fracture posé à `location` (raccourci data-driven : id de fiche → instance). */
function tk(kind: 'dechirure' | 'fracture', severity: 'mineur' | 'majeur', location: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }): SequelleNeuve {
  return traumaAuxDes(dechirureFractureFicheId(kind, severity, location), convalescence, location, cat);
}

function c(traumas: SequelleNeuve[] | undefined): Combatant {
  return combattantDeTest({ traumas: traumas && avecSequelles([], traumas) });
}

function fullCombatant(over: Partial<Combatant> = {}): Combatant {
  return combattantDeTest({
    id: 'h', label: 'T', camp: 'groupe',
    characteristics: { force: 40, endurance: 40, agilite: 40, 'capacite-de-combat': 40 },
    wounds: blessuresDeBase(12), items: [], ...over,
  });
}

describe('Fiche de déchirure ou de fracture (LDB 18)', () => {
  it('Déchirure musculaire sur Jambe → Mouvement ÷2', () => {
    const t = tk('dechirure', 'mineur', 'jambeD');
    expect(t.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    expect(t.label).toBe('Déchirure témoin jambe (Mineure)');
    expect(t.location).toBe('jambeD');
  });
  it('Déchirure musculaire sur Bras → aucun effet modélisé (enregistré)', () => {
    const t = tk('dechirure', 'mineur', 'brasG');
    expect(t.ops?.some((o) => o.op === 'moveScale')).toBeFalsy();
    expect(t.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
  });
  it('Fracture du torse → modificateurs Force/Agilité et Mouvement ÷2', () => {
    const t = tk('fracture', 'majeur', 'corps');
    expect(t.ops).toContainEqual({ op: 'charMod', characteristic: 'force', mod: -17 });
    expect(t.ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -13 });
    expect(t.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    expect(t.label).toBe('Fracture témoin torse (Majeure)');
  });
  it('Fracture Jambe → Mouvement ÷2, pas de charPenalty', () => {
    const t = tk('fracture', 'mineur', 'jambeG');
    expect(t.ops?.some((o) => o.op === 'moveScale')).toBe(true);
    expect(t.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
  });
  it('Fracture Bras → aucun effet modélisé (latéralité non modélisée)', () => {
    const t = tk('fracture', 'mineur', 'brasD');
    expect(t.ops?.some((o) => o.op === 'moveScale')).toBeFalsy();
    expect(t.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
  });
});

describe('Prothèses — annulation de la séquelle d’amputation de jambe (LDB 73)', () => {
  const legSequela: Trauma = {
    uid: 't0', label: 'Membre inférieur amputé (jambeD)', location: 'jambeD',
    ops: [{ op: 'moveScale', num: 1, den: 2 }, { op: 'skillMod', skill: { id: 'esquive' }, mod: -20 }],
    prosthesis: [{ id: 'prothese-integrale-du-test', cancels: 'all' }, { id: 'prothese-a-paliers-du-test', cancels: 'movement' }],
  };
  const item = (trappingId: string, equipped = true): ItemInstance => ({ uid: trappingId, trappingId, label: trappingId, kind: 'misc', subType: 'protheses', qualities: [], enc: 0, equipped });

  it('sans prothèse : Mouvement ÷2 et −20 Esquive s’appliquent', () => {
    const c = fullCombatant({ traumas: [legSequela], items: [] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(0.5);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(-20);
  });
  it('jambe amputée + Cécité : les pénalités d’Esquive se SOMMENT (LDB 14 l.93, #1827)', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [legSequela, traumaById(visionReduite, 'tete', cat)]), items: [] });
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(-31);
  });
  it('Fausse jambe portée (non entraînée) : le ÷2 SURVIT — le port de base ignore seulement 1 PM (l.23), pas tout le ÷2 ; l’Esquive reste pénalisée (LDB 73)', () => {
    const c = fullCombatant({ traumas: [legSequela], items: [item('prothese-a-paliers-du-test')] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(0.5);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(-20);
  });
  it('Fausse jambe entraînée au Mouvement (100 PX, LDB 73) : lève le ÷2 ; l’Esquive reste pénalisée tant que les 200 PX ne sont pas dépensés', () => {
    const moveTrained: ItemInstance = { ...item('prothese-a-paliers-du-test'), prosthesisMoveTrained: true };
    const c = fullCombatant({ traumas: [legSequela], items: [moveTrained] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(1);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(-20);
  });
  it('Merveille d’ingénierie portée : annule TOUT (déplacement + Esquive)', () => {
    const c = fullCombatant({ traumas: [legSequela], items: [item('prothese-integrale-du-test')] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(1);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(0);
  });
  it('Fausse jambe ENTRAÎNÉE (200 PX, LDB 73) rétablit AUSSI l’Esquive', () => {
    const trained: ItemInstance = { ...item('prothese-a-paliers-du-test'), prosthesisTrained: true };
    const c = fullCombatant({ traumas: [legSequela], items: [trained] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(1);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(0); // entraînée → −20 Esquive levé
  });
  it('une prothèse du seul pied rend le pied, jamais une jambe perdue (LDB 73 l.23 ; CRB 098 l.22)', () => {
    const duPied = (partieDeJambe: 'pied' | 'jambe'): Trauma => ({ ...legSequela, partieDeJambe, prosthesis: [{ id: 'prothese-a-paliers-du-test', cancels: 'movement', partieDeJambe: 'pied' }] });
    const reduit = (t: Trauma) => echelleDeMouvement(fullCombatant({ traumas: [t], items: [{ ...item('prothese-a-paliers-du-test'), prosthesisMoveTrained: true }] }), cat).reduit;
    expect([reduit(duPied('pied')), reduit(duPied('jambe'))]).toEqual([1, 0.5]);
    const restaure = (t: Trauma) => prosthesisMoveRestore(fullCombatant({ traumas: [t], items: [item('prothese-a-paliers-du-test')] }));
    expect([restaure(duPied('pied')), restaure(duPied('jambe'))]).toEqual([1, 0]);
  });
  it('jambe perdue : plus d’Esquive, sauf prothèse maîtrisée ; pied perdu : l’Esquive reste (LDB 18 l.251-253 ; LDB 73 l.23)', () => {
    const sans = (partieDeJambe: 'pied' | 'jambe', ...items: ItemInstance[]) => sansEsquive(fullCombatant({ traumas: [{ ...legSequela, partieDeJambe }], items }));
    expect([sans('pied'), sans('jambe'), sans('jambe', { ...item('prothese-a-paliers-du-test'), prosthesisTrained: true })]).toEqual([false, true, false]);
  });
  it('prothèse perdue (retirée des items) : la pénalité revient', () => {
    const c = fullCombatant({ traumas: [legSequela], items: [item('objet-etranger-du-test')] });
    expect(echelleDeMouvement(c, cat).reduit).toBe(0.5);
  });
  it('prothèse POSSÉDÉE mais non portée (au sac) : le malus reste — il faut l’ÉQUIPER (LDB 73)', () => {
    const c = fullCombatant({ traumas: [legSequela], items: [item('prothese-a-paliers-du-test', false)] }); // equipped:false
    expect(echelleDeMouvement(c, cat).reduit).toBe(0.5);
  });

  describe('effectiveMovement — les 4 paliers de la fausse jambe (LDB 73 l.23, M=4)', () => {
    it('sans prothèse : ÷2 (M4 → 2)', () => {
      expect(effectiveMovement(fullCombatant({ traumas: [legSequela], items: [] }), cat)).toBe(2);
    });
    it('portée non entraînée : ÷2 puis +1 PM ignoré (port de base, M4 → 3)', () => {
      expect(effectiveMovement(fullCombatant({ traumas: [legSequela], items: [item('prothese-a-paliers-du-test')] }), cat)).toBe(3);
    });
    it('entraînée au Mouvement (100 PX) : ÷2 levé (M4 → 4)', () => {
      const moveTrained: ItemInstance = { ...item('prothese-a-paliers-du-test'), prosthesisMoveTrained: true };
      expect(effectiveMovement(fullCombatant({ traumas: [legSequela], items: [moveTrained] }), cat)).toBe(4);
    });
    it('entraînée à l’Esquive (200 PX) : Mouvement plein + Esquive rendue', () => {
      const trained: ItemInstance = { ...item('prothese-a-paliers-du-test'), prosthesisTrained: true };
      const c = fullCombatant({ traumas: [legSequela], items: [trained] });
      expect(effectiveMovement(c, cat)).toBe(4);
      expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(0);
    });
  });

  it('Nez doré annule le −20 Sociabilité de l’amputation du nez (charPenalty, LDB 73)', () => {
    const nez: Trauma = { uid: 't1', label: 'Nez amputé', traumaId: 'sequelle-sociale-du-temoin', location: 'tete', ops: [{ op: 'charMod', characteristic: 'sociabilite', mod: -20 }], prosthesis: [{ id: 'prothese-sociale-du-test', cancels: 'all' }] };
    expect(volatilsDeCarac(passiveMods(fullCombatant({ traumas: [nez], items: [] }), cat), 'sociabilite', cat).map((p) => p.mod)).toEqual([-20]);
    expect(volatilsDeCarac(passiveMods(fullCombatant({ traumas: [nez], items: [item('prothese-sociale-du-test')] }), cat), 'sociabilite', cat).map((p) => p.mod)).toEqual([]);
  });
});

describe('consolidateAmputations — cumul doigts (l.249) & dents (l.245) ; pénalité de combat CONTEXTUELLE à l’arme (#101)', () => {
  const finger = (loc: 'brasG' | 'brasD', count = 1): Trauma => ({ uid: 't2', label: `Doigts amputés (${loc})`, traumaId: 'perte-locale-du-temoin', location: loc, count });
  const teeth = (count: number): Trauma => ({ uid: 't3', label: 'Dents perdues', traumaId: 'perte-par-paires-du-temoin', location: 'tete', count });

  it('une perte locale et trois pertes par paires → un seul palier hors de la séquelle locale', () => {
    const c = fullCombatant({ traumas: [finger('brasD', 1), teeth(3)] });
    consolidateAmputations(c, cat);
    const f = (c.traumas ?? []).find((t) => t.traumaId === 'perte-locale-du-temoin')!;
    expect(f.count).toBe(1);
    expect(f.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
    const d = (c.traumas ?? []).find((t) => t.traumaId === 'perte-par-paires-du-temoin')!;
    expect(d.count).toBe(3);
    expect(d.ops).toContainEqual({ op: 'charMod', characteristic: 'sociabilite', mod: -3 });
  });

  it('deux pertes de doigts (même main) fusionnent en count 2, SANS charMod', () => {
    const c = fullCombatant({ traumas: [finger('brasD', 1), finger('brasD', 1)] });
    consolidateAmputations(c, cat);
    const fingers = (c.traumas ?? []).filter((t) => t.traumaId === 'perte-locale-du-temoin');
    expect(fingers).toHaveLength(1); // fusionné en un seul
    expect(fingers[0].count).toBe(2);
    expect(fingers[0].ops?.some((o) => o.op === 'charMod')).toBeFalsy();
  });

  it('4 doigts perdus → règle de la main tranchée (maxWeaponHands, SANS charMod : −20 = weapon-context)', () => {
    const c = fullCombatant({ traumas: [finger('brasD', 3), finger('brasD', 1)] });
    consolidateAmputations(c, cat);
    expect((c.traumas ?? []).some((t) => t.traumaId === 'perte-locale-du-temoin')).toBe(false); // plus de « doigts »
    const hand = (c.traumas ?? []).find((t) => t.traumaId === membreLimite)!;
    expect(hand.ops?.some((o) => o.op === 'maxWeaponHands')).toBe(true);
    expect(hand.ops?.some((o) => o.op === 'charMod')).toBeFalsy();
  });

  it('idempotent : reconsolider ne change rien', () => {
    const c = fullCombatant({ traumas: [teeth(5)] });
    consolidateAmputations(c, cat);
    const before = JSON.stringify(c.traumas);
    consolidateAmputations(c, cat);
    expect(JSON.stringify(c.traumas)).toBe(before);
  });
});

describe('consolidateAmputations — escalade `ajoute` des organes pairés (LDB 18 l.271/275)', () => {
  const eye = (): SequelleNeuve => traumaById('perte-visuelle-du-temoin', 'tete', cat);
  const ear = (): SequelleNeuve => traumaById('perte-auditive-du-temoin', 'tete', cat);
  it('une perte visuelle → modificateur seul, sans séquelle cumulée (l.271)', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [eye()]) });
    expect(consolidateAmputations(c, cat)).toHaveLength(0);
    expect((c.traumas ?? []).some((t) => t.traumaId === visionReduite)).toBe(false);
    expect((c.traumas ?? []).find((t) => t.traumaId === 'perte-visuelle-du-temoin')!.ops).toContainEqual({ op: 'testMod', amount: -4, characteristic: 'sociabilite' });
  });
  it('deux pertes visuelles → séquelle cumulée et palier doublé, sans doublon', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [eye(), eye()]) });
    consolidateAmputations(c, cat);
    const cec = (c.traumas ?? []).find((t) => t.traumaId === visionReduite)!;
    expect(cec.ops).toContainEqual({ op: 'skillMod', skill: { id: 'esquive' }, mod: -11 });
    expect(cec.ops).toContainEqual({ op: 'testMod', amount: -11, characteristic: 'capacite-de-combat' });
    expect(cec.ops).toContainEqual({ op: 'testMod', amount: -11, characteristic: 'capacite-de-tir' });
    const yeux = (c.traumas ?? []).find((t) => t.traumaId === 'perte-visuelle-du-temoin')!;
    expect(yeux.count).toBe(2);
    expect(yeux.ops).toContainEqual({ op: 'testMod', amount: -8, characteristic: 'sociabilite' });
    expect(consolidateAmputations(c, cat)).toHaveLength(0); // pas de doublon
    expect((c.traumas ?? []).filter((t) => t.traumaId === visionReduite)).toHaveLength(1);
  });
  it('deux pertes auditives → pénalité restreinte aux Tests basés sur l’ouïe', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [ear(), ear()]) });
    consolidateAmputations(c, cat);
    expect((c.traumas ?? []).find((t) => t.traumaId === ouieReduite)!.ops).toContainEqual({ op: 'skillMod', skill: { id: 'perception' }, mod: -14, sense: 'ouie' });
  });
});

describe('echelleDeMouvement', () => {
  it('vrai si un trauma réduit le Mouvement', () => {
    expect(echelleDeMouvement(c([tk('fracture', 'mineur', 'jambeG')]), cat).reduit).toBe(0.5);
    expect(echelleDeMouvement(c([tk('fracture', 'mineur', 'brasD')]), cat).reduit).toBe(1);
    expect(echelleDeMouvement(c(undefined), cat).reduit).toBe(1);
  });
});

describe('traumas — câblage moteur', () => {
  function esquive(c: Combatant): number {
    const lecteur = vi.spyOn(politique, 'catalogueBranche').mockReturnValue(chargeNeutre);
    try {
      return defenseValue(c, 'esquive', undefined, undefined, cat);
    } finally {
      lecteur.mockRestore();
    }
  }

  it('la fracture du torse applique ses deux pénalités à la Caractéristique', () => {
    const cc = fullCombatant({ traumas: avecSequelles([], [tk('fracture', 'mineur', 'corps')]) });
    expect(effectiveChar(cc, 'force', cat)).toBe(23);
    expect(effectiveChar(cc, 'agilite', cat)).toBe(27);
    expect(effectiveChar(cc, 'capacite-de-combat', cat)).toBe(40); // non touché
  });
  it('Trauma de jambe réduit le Mouvement effectif de moitié', () => {
    const cc = fullCombatant({ traumas: avecSequelles([], [tk('fracture', 'mineur', 'jambeG')]) });
    expect(effectiveMovement(cc, cat)).toBe(2); // floor(4/2)
  });
  it('Sans trauma de mouvement, Mouvement inchangé', () => {
    const cc = fullCombatant({ traumas: avecSequelles([], [tk('fracture', 'mineur', 'brasD')]) });
    expect(effectiveMovement(cc, cat)).toBe(4);
  });
  it('la fracture de jambe applique sa propre pénalité d’Esquive (LDB 18 l.283)', () => {
    const sain = fullCombatant();
    expect(esquive(sain)).toBe(40); // Ag 40, pas de pénalité
    const blesse = fullCombatant({ traumas: avecSequelles([], [tk('fracture', 'mineur', 'jambeG')]) });
    expect(esquive(blesse)).toBe(24);
  });
  it('la déchirure mineure de jambe applique une autre pénalité d’Esquive', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD')]) });
    expect(esquive(c)).toBe(33);
  });
});

describe('skillModSum — Surdité restreinte aux Tests auditifs (LDB 18 : "Tests de Perception basés sur l’ouïe")', () => {
  const deaf = (): Combatant => fullCombatant({ traumas: avecSequelles([], [traumaById(ouieReduite, 'tete', cat)]) });

  it('sens inconnu : la pénalité s’applique par défaut', () => {
    expect(skillModSum(deaf(), { id: 'perception' }, undefined, cat)).toBe(-14);
  });
  it('Test de Perception basé sur l’OUÏE : pénalisé', () => {
    expect(skillModSum(deaf(), { id: 'perception' }, 'ouie', cat)).toBe(-14);
  });
  it('Test de Perception basé sur la VUE : exempté — le RAW ne vise QUE les Tests basés sur l’ouïe', () => {
    expect(skillModSum(deaf(), { id: 'perception' }, 'vue', cat)).toBe(0);
  });
  it('pénalité sur les Tests d’Arme, d’Esquive, de Chevaucher et de Perception par la vue, sans toucher la Caractéristique (LDB 18 l.271)', () => {
    const c = fullCombatant({ traumas: avecSequelles([], [traumaById(visionReduite, 'tete', cat)]) });
    expect(volatilsDeCarac(passiveMods(c, cat), 'capacite-de-combat', cat).map((p) => p.mod)).toEqual([]);
    expect(passiveTestMod(c, 'capacite-de-combat', {}, cat)).toBe(-11);
    expect(passiveTestMod(c, 'capacite-de-tir', {}, cat)).toBe(-11);
    expect(skillModSum(c, { id: 'esquive' }, undefined, cat)).toBe(-11);
    expect(skillModSum(c, { id: 'chevaucher' }, undefined, cat)).toBe(-11);
    expect(skillModSum(c, { id: 'perception' }, 'vue', cat)).toBe(-11);
    expect(skillModSum(c, { id: 'perception' }, 'ouie', cat)).toBe(0);
  });
});

it.each([[7, true], [8, false]] as const)('une fracture de %i jours peut encore être réduite : %s (LDB 18 l.202)', (ecoules, ouverte) => {
  const fracture = { ...tk('fracture', 'mineur', 'jambeD'), recoveryTotal: 35, recoveryDays: 35 - ecoules };
  const patient = c([fracture]);
  expect(hasTreatableTrauma(patient, cat)).toBe(ouverte);
});

describe('treatTrauma — rôle d’INFORMATION de la Guérison sur la déchirure MAJEURE (LDB 18)', () => {
  function tornMajor(recoveryDays = 40): SequelleNeuve {
    return { ...tk('dechirure', 'majeur', 'jambeD'), recoveryDays, recoveryTotal: recoveryDays };
  }
  it('ne raccourcit PAS la convalescence (aucune accélération), mais diagnostique le délai restant', () => {
    const cc = fullCombatant({ traumas: avecSequelles([], [tornMajor(40)]) });
    const log = treatTrauma(cc, 3, true, cat);
    const t = cc.traumas![0];
    expect(t.recoveryDays).toBe(40); // inchangé : la Guérison n'accélère rien sur une déchirure majeure
    expect(t.healAccelerated).toBe(true); // le jet est tout de même consommé (une seule fois, LDB 18 l.229)
    expect(faitsDe(log)).toMatchObject([{ genre: 'sequelle', localisation: 'jambeD', valeur: 0, convalescence: { etape: 'diagnostiquee', reste: 40 } }]);
  });
  it('le jet ÉCHOUÉ consomme aussi le jet unique, sans diagnostic', () => {
    const cc = fullCombatant({ traumas: avecSequelles([], [tornMajor(40)]) });
    expect(faitsDe(treatTrauma(cc, 0, false, cat))).toMatchObject([{ valeur: 0, convalescence: { etape: 'soinManque' } }]);
    expect(cc.traumas![0].healAccelerated).toBe(true);
    expect(cc.traumas![0].recoveryDays).toBe(40);
  });
});

describe('Trauma.uid — dérivé des séquelles du porteur, jamais d’un compteur de module (#3369)', () => {
  const portees = (): Trauma[] => [1, 2, 3].map((n) => ({ ...tk('dechirure', 'mineur', 'brasD'), uid: `trauma-${n}` }));

  it('une partie chargée qui porte trauma-1..3 : la séquelle neuve reçoit trauma-4, aucune collision', () => {
    const heros = fullCombatant({ traumas: portees() });
    applyFractureEnd(heros, false, 'mineur', 'brasG', cat);
    expect(heros.traumas!.map((t) => t.uid)).toEqual(['trauma-1', 'trauma-2', 'trauma-3', 'trauma-4']);
  });

  it('plusieurs séquelles posées d’un coup : uids consécutifs après le plus grand porté, rang indifférent', () => {
    const [a, b] = portees();
    expect(avecSequelles([{ ...b, uid: 'trauma-7' }, a], [tk('fracture', 'mineur', 'tete'), tk('fracture', 'majeur', 'corps')]).map((t) => t.uid))
      .toEqual(['trauma-7', 'trauma-1', 'trauma-8', 'trauma-9']);
  });
});
