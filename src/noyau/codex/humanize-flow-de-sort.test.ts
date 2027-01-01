import { describe, expect, it } from 'vitest';
import type { Flow } from '../../engine/flowCore';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { expectedSpellOutput } from '../monde/aiSpellValue';
import { humanizeFlow } from './mots/flux';

/** Ce que disent et valent les formes de Flow réservées à un Sort. #6231 ; LDB 49 l.72 ; PDTC 27 l.303 ; ADE II 13 l.52 */
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const blesser = ops({ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true });
const sonner = ops({ op: 'condition', id: { id: 'sonne' } });
const lu = (flow: object) => humanizeFlow(flow as Flow, []);

describe('le Codex des formes réservées à un Sort', () => {
  it('le corps répété dit son nombre de fois et ce qu’il fait', () => {
    expect(lu({ kind: 'repeter', fois: 3, faire: sonner })).toBe(`à répéter (nombre de fois : 3) : ${lu(sonner)}`);
  });

  it('l’opposition dit les DR de l’attaquant et le but', () => {
    const jet = (plus: object) => lu({ kind: 'test', test: { characteristic: 'force-mentale', opposed: { attacker: 'force-mentale', ...plus } }, reussite: sonner, echec: sonner });
    expect(jet({ drDeLAttaquant: 2, drCible: 6 })).toContain(' (DR ajoutés à l’attaquant : 2)');
    expect(jet({ drDeLAttaquant: 2, drCible: 6 })).toContain(', étendu à 6 DR');
    expect(jet({})).not.toMatch(/ajoutés|étendu/);
  });

  it('le choix dit que la cible le tranche', () => {
    expect(lu({ kind: 'choix', par: 'cible', invite: 'Résister', options: [{ id: 'oui', label: 'Oui', flow: sonner }, { id: 'non', label: 'Non', flow: blesser }] })).toMatch(/^Au choix de la cible « Résister »/);
  });

  it('les tables par Domaine du Chaos disent la formule une fois, puis chaque Domaine ; des formules différentes se disent chacune (EDOC 103 l.9-15)', () => {
    const branche = (is: string, plus: object = {}) => ({ kind: 'si', condition: { kind: 'casterChaosDomain', is }, alors: ops({ op: 'rollTable', table: { id: `allure-demoniaque-${is}` }, extraRollsPerStep: 1, ...plus }) });
    const phrase = (...etapes: object[]) => lu({ kind: 'sequence', etapes });
    expect(phrase(branche('nurgle'), branche('tzeentch'))).toBe('tire sur la table du Domaine du Chaos du lanceur (1d10, +1 jet par pas de Surincantation (Durée) choisi au lancer) pour un effet selon la fourchette : « Allure démoniaque — Nurgle (EDOC) » pour Nurgle, « Allure démoniaque — Tzeentch (EDOC) » pour Tzeentch');
    const deux = [branche('nurgle'), branche('tzeentch', { extraRollsPerStep: 2 })];
    expect(phrase(...deux)).toBe(deux.map(lu).join(' ; '));
    expect(phrase(branche('nurgle'), sonner)).toBe([branche('nurgle'), sonner].map(lu).join(' ; '));
  });

  it('la perte dit qu’elle ne vise que les objets magiques', () => {
    expect(lu(ops({ op: 'objetPerdu', tirage: 'auHasard', magiques: true }))).toContain('un de ses objets magiques');
  });
});

describe('la valeur d’un Sort pour l’IA', () => {
  it('compte chaque passage d’un corps répété', () => {
    const cat = catalogueDuProcessus();
    const [lanceur, cible] = ['a', 'b'].map((id) => combattantDeTest({ id }));
    const valeur = (effects: object) => expectedSpellOutput(lanceur, cible, { ...cat['spells.json'][0], missile: undefined, effects } as unknown as Parameters<typeof expectedSpellOutput>[2], cat);
    expect(valeur(blesser)).toBeGreaterThan(0);
    expect(valeur({ kind: 'repeter', fois: 3, faire: blesser })).toBe(3 * valeur(blesser));
  });
});
