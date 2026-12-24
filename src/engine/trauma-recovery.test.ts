import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import {
  dechirureFractureFicheId,
  tickTraumaRecovery,
  applyFractureEnd,
  treatTrauma,
  hasTreatableTrauma,
  traumaSkillPenalty,
  hasSurgeryTrauma,
  removeSurgicalTrauma,
  amputationWoundDesc,
  avecSequelles,
  plaieDAmputation,
} from './trauma';
import { traumaAvecConvalescence } from './trauma';
import { traumaAuxDes, type Convalescence } from './trauma.testkit';
import { applyOps } from './ops';
import { faitsDe, type Applique, type EtapeDeConvalescence } from './faits';
import { idsDeTest } from './idsDeTest.testkit';
import { desDuTest } from './dice.testkit';
import type { HitLocation } from './types';
import type { UpkeepDeferTest } from './types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

const tk = (k: 'dechirure' | 'fracture', sv: 'mineur' | 'majeur', loc: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }) => traumaAuxDes(dechirureFractureFicheId(k, sv, loc), convalescence, loc, cat);
import { testValue } from './skills';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const C = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'c', label: 'C', kind: 'heros', conditions: [], skills: [],
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as Combatant);


/** LA PORTE, côté test : `tickTraumaRecovery` ne roule plus le Test de fin de fracture (#1657 B3-3) —
 *  il le DIFFÈRE. `finDeFracture` INJECTE l'issue par la MÊME route que l'applier de nuit
 *  `convalescence-fracture` (`noyau/restFlow.ts` → `applyFractureEnd`). */
function porteFracture(): { specs: Parameters<UpkeepDeferTest>[0][]; defer: UpkeepDeferTest } {
  const specs: Parameters<UpkeepDeferTest>[0][] = [];
  return { specs, defer: (s) => { specs.push(s); } };
}
function finDeFracture(c: Combatant, specs: Parameters<UpkeepDeferTest>[0][], success: boolean): Applique {
  return specs.flatMap((s) => applyFractureEnd(c, success, String(s.meta!.severity), String(s.meta!.location), cat));
}

const guerie = (fiche: string, localisation: HitLocation) => ({ genre: 'sequelle', cible: 'c', camp: 'groupe', fiches: [{ fiche, unites: 1 }], localisation, valeur: -1 });
const etape = (fiche: string, localisation: HitLocation, convalescence: EtapeDeConvalescence) => ({ ...guerie(fiche, localisation), valeur: 0, convalescence });

describe('Convalescence des Blessures critiques (LDB 18)', () => {
  it('la convalescence : déchirure mineure 30−BE, majeure ×2, fracture 30+1d10 (+10 majeure) dus à la porte', () => {
    expect(tk('dechirure', 'mineur', 'jambeD', { be: 4 }).recoveryDays).toBe(26);
    expect(tk('dechirure', 'majeur', 'jambeD', { be: 4 }).recoveryDays).toBe(52);
    expect(tk('dechirure', 'mineur', 'jambeD', { be: 50 }).recoveryDays, 'plancher').toBe(1);
    expect(tk('fracture', 'mineur', 'jambeD', { be: 4, d10: 7 }).recoveryDays).toBe(37);
    expect(tk('fracture', 'majeur', 'jambeD', { be: 4, d10: 7 }).recoveryDays).toBe(47);
    const due = traumaAvecConvalescence(dechirureFractureFicheId('fracture', 'majeur', 'jambeD'), 4, 'jambeD', cat);
    expect(due).toMatchObject({ joursDus: { echeance: 'convalescence', de: { n: 1, sides: 10, plus: 40 } } });
    expect(due.recoveryDays).toBeUndefined();
  });

  it('traumaAuxDes pose recoveryDays/recoveryTotal/kind/severity depuis le BE', () => {
    const t = tk('dechirure', 'mineur', 'jambeD', { be: 4, d10: 5 });
    expect(t.recoveryDays).toBe(26);
    expect(t.recoveryTotal).toBe(26);
    expect(t.kind).toBe('dechirure');
  });

  it('tickTraumaRecovery : guérit une déchirure à 0 (retire trauma + pénalités, décrémente criticalWounds)', () => {
    const c = C({ traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 28, d10: 5 })]), criticalWounds: 1 }); // 2 jours
    tickTraumaRecovery(c, 1, () => {}, cat);
    expect(c.traumas![0].recoveryDays).toBe(1);
    const log = tickTraumaRecovery(c, 1, () => {}, cat);
    expect(c.traumas!.length).toBe(0);
    expect(c.criticalWounds).toBe(0);
    expect(faitsDe(log)).toEqual([expect.objectContaining({ genre: 'sequelle', localisation: 'jambeD', valeur: -1 })]);
  });

  it('déchirure MAJEURE de jambe : rémission partielle (−20 → −10) à la mi-durée (l.326)', () => {
    const t = tk('dechirure', 'majeur', 'jambeD', { be: 20, d10: 5 }); // total 2×(30−20)=20, mi = 10
    const c = C({ traumas: avecSequelles([], [t]) });
    const esquiveMod = (tr: typeof t) => tr.ops?.flatMap((o) => (o.op === 'skillMod' && o.skill.id === 'esquive' ? [o.mod] : []))[0];
    expect(esquiveMod(c.traumas![0])).toBe(-20);
    tickTraumaRecovery(c, 9, () => {}, cat); // reste 11 > 10 → toujours −20
    expect(esquiveMod(c.traumas![0])).toBe(-20);
    tickTraumaRecovery(c, 1, () => {}, cat); // reste 10 ≤ 10 → −10
    expect(esquiveMod(c.traumas![0])).toBe(-10);
    tickTraumaRecovery(c, 10, () => {}, cat); // reste 0 → guéri
    expect(c.traumas!.length).toBe(0);
  });

  it('tickTraumaRecovery(defer) : DIFFÈRE le Test de fin de fracture ; applyFractureEnd applique la séquelle', () => {
    const t = tk('fracture', 'mineur', 'jambeD', { be: 28, d10: 5 });
    t.recoveryDays = 1; // résolution au prochain tick
    const c = C({ traumas: avecSequelles([], [t]), criticalWounds: 1 });
    const { specs: collected, defer } = porteFracture();
    expect(faitsDe(tickTraumaRecovery(c, 1, defer, cat)), 'la fracture guérie se dit').toEqual([guerie(t.traumaId!, 'jambeD')]);
    expect(collected[0]?.test, 'LDB 18 l.202 — « Test de Résistance »').toEqual({ skill: { id: 'resistance' } });
    expect(collected[0]?.kind).toBe('convalescence-fracture'); // Test de fin DIFFÉRÉ en étape
    expect(c.traumas!.length).toBe(0); // la fracture est retirée (résolution déférée)
    expect(c.criticalWounds).toBe(0);
    // Échec à la validation → séquelle permanente ajoutée.
    const log = applyFractureEnd(c, false, String(collected[0].meta!.severity), String(collected[0].meta!.location), cat);
    expect(c.traumas!.length).toBe(1);
    expect(faitsDe(log)).toEqual([{ ...guerie('fracture-mal-ressoudee-membre', 'jambeD'), valeur: 1 }]);
  });

  it('fracture : Test de Résistance de fin RATÉ → séquelle permanente (−5 Ag) (l.300)', () => {
    const t = tk('fracture', 'mineur', 'jambeG', { be: 4, d10: 5 }); // 35 jours
    const c = C({ traumas: avecSequelles([], [t]), criticalWounds: 1 });
    const { specs, defer } = porteFracture();
    tickTraumaRecovery(c, 40, defer, cat);
    finDeFracture(c, specs, false); // issue INJECTÉE : Test de fin RATÉ
    expect(c.traumas!.length).toBe(1); // la fracture part, mais une séquelle reste
    expect(c.traumas![0].label).toMatch(/mal ressoudée/);
    expect(c.traumas![0].ops).toContainEqual({ op: 'charMod', characteristic: 'agilite', mod: -5 });
    expect(c.traumas![0].recoveryDays).toBeUndefined(); // permanente
  });

  it('fracture : Test de fin RÉUSSI → guérison propre (aucune séquelle)', () => {
    const t = tk('fracture', 'mineur', 'jambeG', { be: 4, d10: 5 });
    const c = C({ traumas: avecSequelles([], [t]) });
    const { specs, defer } = porteFracture();
    tickTraumaRecovery(c, 40, defer, cat);
    expect(finDeFracture(c, specs, true), 'issue INJECTÉE : Test de fin RÉUSSI').toEqual([]);
    expect(c.traumas!.length).toBe(0);
  });

  it('fracture « réduite » par la Guérison (treatTrauma dans la semaine) → pas de Test de fin (l.302)', () => {
    const t = tk('fracture', 'mineur', 'jambeG', { be: 4, d10: 5 }); // 35 j ; fenêtre = >28
    const c = C({ traumas: avecSequelles([], [t]) });
    expect(hasTreatableTrauma(c, cat)).toBe(true); // dans la semaine
    expect(faitsDe(treatTrauma(c, 2, undefined, cat))).toEqual([etape(t.traumaId!, 'jambeG', { etape: 'reduite' })]);
    expect(c.traumas![0].fractureSet).toBe(true);
    const { specs, defer } = porteFracture();
    tickTraumaRecovery(c, 40, defer, cat);
    expect(specs, 'fractureSet → AUCUN Test posé à la porte').toEqual([]);
    expect(c.traumas!.length).toBe(0);
  });

  it('treatTrauma : déchirure mineure raccourcie −1 j −1/DR, une fois ; majeure non accélérée (l.326)', () => {
    const mineure = C({ traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 4, d10: 5 })]) }); // 26 j
    expect(faitsDe(treatTrauma(mineure, 3, undefined, cat))).toEqual([etape('dechirure-jambe-mineure', 'jambeD', { etape: 'raccourcie', jours: 4, reste: 22 })]);
    expect(mineure.traumas![0].recoveryDays).toBe(22); // −(1+3)
    expect(hasTreatableTrauma(mineure, cat), 'une seule fois').toBe(false);

    const majeure = C({ traumas: avecSequelles([], [tk('dechirure', 'majeur', 'jambeD', { be: 4, d10: 5 })]) }); // 52 j
    const before = majeure.traumas![0].recoveryDays;
    expect(faitsDe(treatTrauma(majeure, 5, undefined, cat))).toEqual([etape('dechirure-jambe-majeure', 'jambeD', { etape: 'diagnostiquee', reste: before! })]);
    expect(majeure.traumas![0].recoveryDays).toBe(before); // pas d'accélération
  });

  it('fracture à la TÊTE mal ressoudée → séquelle de Langue permanente (l.300/309)', () => {
    const t = tk('fracture', 'majeur', 'tete', { be: 4, d10: 5 });
    const c = C({ traumas: avecSequelles([], [t]), skills: [{ id: 'langue', spec: 'reikspiel', advances: 20, characteristic: 'intelligence' } as never] });
    const { specs, defer } = porteFracture();
    tickTraumaRecovery(c, 50, defer, cat); // fin de convalescence
    finDeFracture(c, specs, false); // issue INJECTÉE : Test raté
    const seq = c.traumas![0];
    expect(seq.ops).toContainEqual({ op: 'skillMod', skill: { id: 'langue' }, mod: -10 }); // majeure
    expect(traumaSkillPenalty(c, 'langue', undefined, cat)).toBe(-10); // séquelle de Langue (par id stable)
    expect(traumaSkillPenalty(c, 'charme', undefined, cat)).toBe(0);
    // testValue intègre la séquelle : Int 30 + 20 avances − 10 = 40.
    expect(testValue(c, { skill: { id: 'langue' } }, undefined, cat)).toBe(40);
  });

  it('Chirurgie : une fracture MAJEURE exige la chirurgie ; removeSurgicalTrauma la retire (criticalWounds--)', () => {
    const fm = tk('fracture', 'majeur', 'jambeG', { be: 4, d10: 5 });
    expect(fm.needsSurgery).toBe(true);
    const fmin = tk('fracture', 'mineur', 'jambeG', { be: 4, d10: 5 });
    expect(fmin.needsSurgery).toBeUndefined(); // mineure : pas de chirurgie
    const c = C({ traumas: avecSequelles([], [fm]), criticalWounds: 1 });
    expect(hasSurgeryTrauma(c)).toBe(true);
    const log = removeSurgicalTrauma(c, c.traumas![0].uid);
    expect(c.traumas!.length).toBe(0);
    expect(c.criticalWounds).toBe(0);
    expect(faitsDe(log)).toEqual([guerie(fm.traumaId!, 'jambeG')]);
    expect(hasSurgeryTrauma(c)).toBe(false);
  });

  it('parité #365 : prose migrée en donnée (traumas.json), byte-identique à l’ancien code en dur', () => {
    // Séquelle de fracture mal ressoudée (LDB 18 l.202) — desc lue depuis la fiche.
    const membre = C({});
    applyFractureEnd(membre, false, 'mineur', 'jambeG', cat);
    expect(membre.traumas![0].desc).toBe('Sur un échec, vous subirez une pénalité permanente à tous vos Tests d’Agilité pour une blessure au Bras, à la Jambe ou au Torse.');
    const tete = C({});
    applyFractureEnd(tete, false, 'majeur', 'tete', cat);
    expect(tete.traumas![0].desc).toBe('Sur un échec, vous subirez une pénalité permanente à tous vos Tests de Langue s’il s’agit d’une blessure à la tête mal guérie.');
    // Plaie chirurgicale d'amputation (LDB 18 l.239).
    expect(amputationWoundDesc(cat)).toBe('Toutes les amputations nécessitent d’être traitées par la chirurgie, ce qui signifie qu’une Blessure ne peut pas être soignée tant que vous n’êtes pas passé entre les mains d’un chirurgien.');
  });

  it('hasTreatableTrauma : faux pour une fracture hors fenêtre d’une semaine', () => {
    const t = tk('fracture', 'mineur', 'jambeG', { be: 4, d10: 5 }); // 35 ; fenêtre >28
    const c = C({ traumas: avecSequelles([], [{ ...t, recoveryDays: 20 }]) }); // 20 ≤ 28 → fenêtre fermée
    expect(hasTreatableTrauma(c, cat)).toBe(false);
  });
});

/**
 * #1318 V8c₃ — FUITE D'ID à l'écran : la LOCALISATION d'impact est rendue par son LIBELLÉ.
 *
 * Treize lignes de ce module interpolaient `${t.location}` — l'ID de `HitLocation` (`jambeG`, `tete`) —
 * là où le joueur lit du français. Le journal disait « la déchirure (jambeG) », « Fracture mal
 * ressoudée (tete) ». Ces tests portent sur les SITES RÉELS (le journal rendu par les fonctions de
 * production) : débrancher `locationLabel` au site les rougit, ce qu'un oracle de catalogue ne ferait
 * pas — il refait l'appel lui-même.
 */

describe('#1318 V8c₃ — aucune ligne de séquelle ne rend un ID de Localisation', () => {
  /** Tous les ids de `HitLocation`, tels qu'ils fuiraient dans une phrase. */
  const IDS = /\b(tete|brasG|brasD|jambeG|jambeD)\b/;

  it('tickTraumaRecovery : la rémission d’une déchirure majeure de jambe, à mi-durée', () => {
    const t = tk('dechirure', 'majeur', 'jambeG', { be: 4, d10: 5 });
    const c = C({ traumas: avecSequelles([], [{ ...t, recoveryDays: (t.recoveryTotal ?? 52) / 2 + 1 }]) });
    expect(faitsDe(tickTraumaRecovery(c, 2, () => {}, cat))).toEqual([etape(t.traumaId!, 'jambeG', { etape: 'remission' })]);
  });

  it('applyFractureEnd : la séquelle permanente porte un LIBELLÉ de Localisation, pas son id', () => {
    const c = C({ traumas: [] });
    applyFractureEnd(c, false, 'majeur', 'brasG', cat);
    const label = c.traumas![0].label;
    expect(label).toBe('Fracture mal ressoudée (Bras gauche)');
    expect(IDS.test(label), `id de Localisation en libellé de séquelle : « ${label} »`).toBe(false);
  });
});

/** La séquelle guérie se dit par le fait de sa pose, signé −1 : la fiche que la pose a nommée, sa Localisation. LDB 18 l.222 ;
 *  LDB 43 l.97 */
describe('séquelle guérie : le fait `sequelle` −1 de la fiche posée', () => {
  it('`cureCriticalWound` à 2 sur deux Blessures critiques et une amputation : deux guérisons, l’amputation reste', () => {
    const dechirure = tk('dechirure', 'mineur', 'brasG');
    const fracture = tk('fracture', 'majeur', 'jambeD');
    const c = C({ traumas: avecSequelles([], [dechirure, plaieDAmputation('brasD', cat), fracture]), criticalWounds: 3 });
    const a = applyOps(c, [{ op: 'cureCriticalWound', count: 2 }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: cat });
    expect(faitsDe(a)).toEqual([guerie(dechirure.traumaId!, 'brasG'), guerie(fracture.traumaId!, 'jambeD')]);
    expect(c.traumas!.map((t) => t.traumaId)).toEqual(['amputation-plaie']);
  });

  it('la convalescence à son terme : le même fait', () => {
    const dechirure = tk('dechirure', 'mineur', 'brasG', { be: 50, d10: 5 });
    const c = C({ traumas: avecSequelles([], [dechirure]), criticalWounds: 1 });
    expect(faitsDe(tickTraumaRecovery(c, 1, () => {}, cat))).toEqual([guerie(dechirure.traumaId!, 'brasG')]);
  });
});
