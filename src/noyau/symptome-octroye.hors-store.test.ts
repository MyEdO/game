/**
 * Un symptôme octroyé sans maladie, joué par le noyau : ses effets déclenchés comptent parmi les sources du porteur, sa fin
 * (`aLaFin`) se joue quand l'horloge le retire, l'échec de son Test quotidien s'applique au nom de l'objet qui l'octroie,
 * il se voit à la fiche et à la marque ; un dormeur réveillé par une attaque émet `onReveilDuDormeur`. CRB 040 l.7 ;
 * CRB 039 l.195-197 ; MSRC 10 l.157 ; #7294
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { aucunDe } from '../engine/dice.testkit';
import { faitsDe } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { infectionsActives, issueDeLInfection } from '../engine/cycleDesMaladies';
import { auxDes, enJours } from '../engine/maladie.testkit';
import { activeSymptoms } from '../engine/passifsDeMaladie';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, EffectSource } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { sheetAlarms } from './alarmesDeFiche';
import { capterLesEntrees, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import { hitModifiers } from './combat/hitModifiers';
import { marquesDuCombattant } from './marquesDesEtats';
import { effectSourcesOf } from './triggeredEffects';

type Symptome = NonNullable<LivreDeTest['symptoms.json']>[number];
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];

const POISON: EffectSource = { kind: 'objet', id: 'poison-de-fixture' };
const rien = { kind: 'sequence', etapes: [] };
const etat = (id: string, value?: number) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, ...(value ? { value } : {}) }] } });
const POX = {
  id: 'pox-de-fixture', type: 'symptoms', label: 'Pox de fixture', desc: 'Symptôme de fixture.', source: sourceDuCoeur('4e'),
  effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: etat('sonne') }],
  aLaFin: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: rien, echec: { kind: 'si', condition: { kind: 'location', is: 'tete' },
    alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charDamage', characteristic: 'sociabilite', amount: 1 }] } } } },
} as unknown as Symptome;
const cat = catalogueAvec({
  'symptoms.json': [POX],
  'trappings.json': [{ id: POISON.id, type: 'trappings', label: 'Poison de fixture', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: sourceDuCoeur('4e') }],
});

let banc: Banc;
const heros = (): Combatant => banc.getState().party.find((c) => c.id === 'h')!;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe', label: 'Héros' })], gameTime: 0 });
});
const octroyer = (minutes: number) => {
  applyOps(heros(), [{ op: 'grantSymptom', symptom: { id: POX.id }, durationMinutes: minutes } as GameOp],
    { auteurId: null, idNeuf: idsDeTest, now: banc.getState().gameTime, source: POISON, label: 'Poison de fixture', catalogue: cat });
  banc.setState((s) => ({ party: [...s.party] }));
};

describe('le symptôme octroyé dans le noyau', () => {
  it('ses effets déclenchés sont une source du porteur', () => {
    octroyer(10);
    expect(effectSourcesOf(heros(), findTrappingById, undefined, cat).map((s) => s.key)).toContain(`symptom:${POX.id}`);
  });

  it('se voit à la fiche et à la marque, celle du symptôme', () => {
    octroyer(10);
    expect(sheetAlarms(heros(), undefined, cat)).toContainEqual({ key: `symptome-${POX.id}`, label: 'Pox de fixture' });
    expect(marquesDuCombattant(heros(), null, () => undefined, cat).map((m) => m.id)).toContainEqual({ kind: 'symptome', id: POX.id });
  });

  it('à l’échéance d’horloge, il part ; sa fin, due à l’objet, se joue à l’entretien et son échec frappe la Localisation inversée', () => {
    banc.setState({ lastUpkeepDay: dayIndex(0) });
    octroyer(10);
    banc.getState().avancerLeTemps(11);
    expect([activeSymptoms(heros()), heros().finsDeSymptome]).toEqual([[], [{ source: POISON, symptome: POX.id }]]);
    const sociabilite = heros().characteristics.sociabilite;
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const courante = () => garanti(banc.getState().pendingCascade, 'maladie-fin-de-symptome', 'fenêtre de l’entretien');
    while (courante().participants[courante().cursor].kind !== 'maladie-fin-de-symptome') avanceEtapeCascade(banc.getState, () => 100);
    expect(courante().participants[courante().cursor].meta).toMatchObject({ source: POISON, symptom: POX.id });
    const journal = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, () => 90);
    expect([faitsDe(journal).find((f) => f.genre === 'localisation')?.valeur, sociabilite - heros().characteristics.sociabilite]).toEqual(['tete', 1]);
  });

  it('une Infection octroyée compte parmi les Infections actives, et forme la maladie que nomme son symptôme (CRB 039 l.173-175)', () => {
    const FORMEE = { id: 'gale-de-fixture', type: 'maladies', label: 'Gale de fixture', desc: 'Maladie de fixture.', source: sourceDuCoeur('5e'), contractDifficulty: 'intermediaire', incubation: enJours(3), duration: enJours(2), symptoms: [] } as unknown as Maladie;
    const INFECTE = { id: 'infecte-de-fixture', type: 'symptoms', label: 'Infecté de fixture', desc: 'Symptôme de fixture.', source: sourceDuCoeur('5e'), capabilities: { infectionDePlaie: { id: FORMEE.id } } } as unknown as Symptome;
    const cat5 = catalogueAvec({ 'symptoms.json': [INFECTE], 'maladies.json': [FORMEE] }, catalogueDuJeu5e().composition);
    const h = combattantDeTest({ id: 'i', progression: '5e' });
    applyOps(h, [{ op: 'grantSymptom', symptom: { id: INFECTE.id }, durationHours: 2 } as GameOp],
      { auteurId: null, idNeuf: idsDeTest, now: 0, source: POISON, label: 'Poison de fixture', catalogue: cat5 });
    expect(infectionsActives(h, cat5)).toBe(1);
    issueDeLInfection(h, auxDes(aucunDe, cat5), cat5);
    expect(h.diseases?.map((d) => [d.id, d.phase, d.minutesLeft])).toEqual([[FORMEE.id, 'active', 2 * MINUTES_PER_DAY]]);
  });

  it('l’échec de son Test quotidien s’applique au nom de l’objet qui l’octroie', () => {
    octroyer(10);
    const entrees = capterLesEntrees(banc);
    banc.setState({ pendingCascade: cascadeDeTest([
      { id: 'bande-pox', kind: 'maladie-test-quotidien', label: fixtureText('Pox (Poison de fixture)'), aggregate: 'none',
        participants: [{ difficulty: 'accessible', teste: TESTE_DE_TEST, id: 'h', interactive: true, label: 'Résistance', base: 30, target: 30,
          meta: { source: POISON, symptom: POX.id, opsEchec: [{ op: 'condition', id: { id: 'sonne' } }] },
          result: { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) } }] },
    ], { title: fixtureText('Entretien'), purpose: 'night' }) });
    banc.getState().jetValider('cascade');
    expect(heros().conditions.map((e) => e.id)).toContain('sonne');
    expect(entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'sonne' ? [e.source?.entite] : []))).toContainEqual(POISON);
  });
});

describe('réveil forcé d’un dormeur', () => {
  it('l’attaque qui réveille émet `onReveilDuDormeur` : son Test raté pose trois Exténués', () => {
    banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe', label: 'Héros', conditions: [{ id: 'inconscient', value: 1, untilTime: 240 }] })] });
    const h = heros();
    applyOps(h, [{ op: 'effetsDeclenches', effects: [{ trigger: 'onReveilDuDormeur', on: 'soi', flow: {
      kind: 'test', test: { characteristic: 'endurance', skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: rien, echec: etat('extenue', 3),
    } }] } as GameOp], { auteurId: null, idNeuf: idsDeTest, now: 0, defaultUntilTime: 240, source: POISON, label: 'Poison de fixture', catalogue: cat });
    const brute = combattantDeTest({ id: 'a', camp: 'ennemis', label: 'Brute' });
    const issue = hitModifiers().find((m) => m.id === 'wake-sleeper')!.toucher({
      attacker: brute, target: h, weapon: undefined, attaque: 'melee', differe: false,
      res: { hit: true, autoKill: true } as unknown as AttackResult, etat: banc.getState(),
    });
    issue.ecrire?.({ get: banc.getState, set: banc.setState });
    const avant = h.conditions.find((e) => e.id === 'extenue')?.value ?? 0;
    avanceEtapeCascade(banc.getState, () => 100);
    expect((heros().conditions.find((e) => e.id === 'extenue')?.value ?? 0) - avant).toBe(3);
  });
});
