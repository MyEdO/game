/**
 * Se faire aider sur un Test sous le cœur `5e` (#6162), joué sous le jeu des tests 5e (`JEU_DE_TEST_5E`) : l'aide est UNE
 * source d'Avantage portée par la cible du meneur (`rollLine`, `cibleDe`) jusqu'à la porte des jets ; sur un Test étendu,
 * chaque aidant jette et ajoute son DR au total partagé ; au `4e`, le Soutien reste +10 par aidant. CRB 024 l.14,
 * l.50-54, l.144-148 ; CRB 076 l.115 ; LDB 12 l.187-200
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { testeurDOffice } from './rollSeam';
import { ouvrirLeBanc, catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST_5E } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { rollLine } from './ligneDeJet';
import { cibleDe, jeterLeDe } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { aidantsEligibles, soutienDe, type SupportDetail, type TestDesigne } from '../engine/skills';
import { applyOps } from '../engine/ops';
import { imposerLesD100 } from './battleRng.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { unarmedWeapon } from '../engine/items';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';

const CAT_5E = catalogueDuJeu5e();
const FORCE: TestDesigne = { characteristic: 'force' };
const AVANCEE = 'competence-avancee-6162';
const DE_BASE = 'competence-de-base-6162';
/** Une Compétence avancée et une de base, sourcées au livre de base du cœur `coeur`. */
const competences = (coeur: Coeur) => [
  { id: AVANCEE, type: 'skills', label: 'Avancée', desc: 'Compétence de test.', source: sourceDuCoeur(coeur), acces: 'avancee', characteristic: 'dexterite' },
  { id: DE_BASE, type: 'skills', label: 'De base', desc: 'Compétence de test.', source: sourceDuCoeur(coeur), acces: 'base', characteristic: 'agilite' },
] as never;
/** Le jeu des tests 5e, une Compétence avancée et une de base déclarées. */
const CAT_COMPETENCES = catalogueAvec({ 'skills.json': competences('5e') }, JEU_DE_TEST_5E.composition);
/** Le catalogue du banc au cœur 4e, les mêmes Compétences déclarées ; `augmentationExigee` remplace celle de la fiche
 *  `soutien` quand la suite la pose. */
function catalogue4e(augmentationExigee?: 'competenceAvancee'): Catalogue {
  const { regles, ...livre } = livreDe(catalogueAvec({ 'skills.json': competences('4e') }, catalogueDuBanc().composition));
  const fiches = (livre['regles.json'] ?? []).map((r) => (r.id === 'soutien' && augmentationExigee ? { ...r, augmentationExigee } : r));
  return catalogueDeTest({ ...livre, 'regles.json': fiches, regles });
}

const heros = (id: string, force: number, skills: Combatant['skills'] = []): Combatant => blessuresSurLeProfil({
  id, name: id, label: id, kind: 'heros', characteristics: { force, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 40, 'capacite-de-combat': 40, 'capacite-de-tir': 40, initiative: 40, intelligence: 40, sociabilite: 40 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], traumas: [], resilience: 0, fortune: 0, weapons: [unarmedWeapon()], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills, talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
}) as unknown as Combatant;

/** Le d100 `de` du Test de Force du meneur que la porte du Test de groupe retient dans `groupe`, Challenging (+0 SL), sa cible
 *  montée par `rollLine` et jetée par la porte des jets, le groupe posé sous le catalogue `cat`. */
function jetDuMeneur(groupe: Combatant[], de: number, cat: Catalogue = CAT_5E) {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ battle: null, party: groupe });
  const best = testeurDOffice({ membres: groupe }, FORCE, 'sansSiege', cat)!;
  const ligne = rollLine({ actor: best.actor, test: FORCE, difficulty: 'intermediaire', valeur: best.value, soutien: best.support }, cat);
  return { best, ligne, tr: jeterLeDe({ porteur: best.actor.id, teste: FORCE }, de, cibleDe(ligne), undefined, getTestPolicy(cat)) };
}

afterEach(() => { vi.restoreAllMocks(); });

/** Le Soutien de `meneur` par les aidants éligibles de `groupe` sur la Compétence `id`. LDB 12 l.195 ; CRB 024 l.146 */
const soutienDuGroupe = (groupe: Combatant[], meneur: Combatant, id: string, cat: Catalogue = CAT_COMPETENCES) =>
  soutienDe(meneur, { skill: { id } }, aidantsEligibles(groupe, meneur, { skill: { id } }, undefined, cat).map((c) => c.id), cat);

const issue = (tr: { roll: number; success: boolean; sl: number }) => ({ roll: tr.roll, success: tr.success, sl: tr.sl });

/** La cause de la source d'Avantage de l'aide : la rangée `aide` de `soutien`. CRB 024 l.144 */
const CAUSE_DE_L_AIDE = 'regles/soutien/aide';
/** Un Soutien, ses sources lues par leur cause. */
const lu = ({ avantage, ...s }: SupportDetail) => ({ ...s, ...(avantage ? { avantage: avantage.map((a) => a.cause) } : {}) });

describe('se faire aider au 5e (CRB 024 l.144-148)', () => {
  it('Brokk (Strength 53), aidé par Salundra, inverse 61 en 16 : réussite +4 (l.148)', () => {
    const { best, ligne, tr } = jetDuMeneur([heros('brokk', 53), heros('salundra', 40)], 61);
    expect(best.actor.id).toBe('brokk');
    expect(best.value, 'l’aide ne touche pas la valeur').toBe(53);
    expect(ligne.sources?.map((s) => [s.cause, s.sens])).toEqual([[CAUSE_DE_L_AIDE, 'avantage']]);
    expect(issue(tr)).toEqual({ roll: 16, success: true, sl: 4 });
  });

  it('deux aidants ne font qu’une source d’Avantage : pas de +1 SL', () => {
    const { best, tr } = jetDuMeneur([heros('brokk', 53), heros('salundra', 40), heros('gunnar', 35)], 61);
    expect(best.support.ids).toEqual(['salundra', 'gunnar']);
    expect(issue(tr)).toEqual({ roll: 16, success: true, sl: 4 });
  });

  it('un Désavantage annule l’Avantage d’aide : 61 reste 61, échec −1 (l.50)', () => {
    const brokk = heros('brokk', 53);
    applyOps(brokk, [{ op: 'grantReverseToken', characteristic: 'force', sens: 'desavantage', illimite: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Désavantage' });
    expect(issue(jetDuMeneur([brokk, heros('salundra', 20)], 61).tr)).toEqual({ roll: 61, success: false, sl: -1 });
  });

  it('un Test de Compétence avancée refuse l’aidant sans Advance (l.146)', () => {
    const meneur = heros('meneur', 40, [{ id: AVANCEE, characteristic: 'dexterite', advances: 10 }]);
    expect(soutienDuGroupe([meneur, heros('aidant', 40)], meneur, AVANCEE)).toEqual({ count: 0, bonus: 0, ids: [] });
    expect(lu(soutienDuGroupe([meneur, heros('aidant', 40, [{ id: AVANCEE, characteristic: 'dexterite', advances: 1 }])], meneur, AVANCEE)))
      .toEqual({ count: 1, bonus: 0, ids: ['aidant'], avantage: [CAUSE_DE_L_AIDE] });
  });

  it('un Test de Compétence de base accepte l’aidant sans Advance', () => {
    const meneur = heros('meneur', 40, [{ id: DE_BASE, characteristic: 'agilite', advances: 10 }]);
    expect(lu(soutienDuGroupe([meneur, heros('aidant', 40)], meneur, DE_BASE)))
      .toEqual({ count: 1, bonus: 0, ids: ['aidant'], avantage: [CAUSE_DE_L_AIDE] });
  });
});

describe('Test étendu aidé au 5e (CRB 076 l.115)', () => {
  it('le meneur et son aidant jettent chacun, leurs DR s’ajoutent au total partagé, sans Avantage d’aide', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    banc.setState({ battle: null, party: [heros('brokk', 53), heros('salundra', 40)] });
    banc.getState().ouvrirLeTestEtendu({ actorId: 'brokk', label: 'Forcer', skillLabel: 'Force', characteristic: 'force', target: 53, drCible: 10, aidants: [{ id: 'salundra', target: 40 }] });
    expect(banc.getState().pendingExtendedTest!.rounds.map((r) => r.aidant ?? 'meneur')).toEqual(['meneur', 'salundra']);
    imposerLesD100(52);
    banc.getState().jetLancer('testEtendu', 'round-1');
    imposerLesD100(12);
    banc.getState().jetLancer('testEtendu', 'round-1-salundra');
    const [meneur, aidant] = banc.getState().pendingExtendedTest!.rounds;
    expect([meneur.result?.roll, meneur.result?.sl], 'aucun Avantage d’aide : 52 n’est pas inversé en 25').toEqual([52, 0]);
    expect([aidant.result?.roll, aidant.result?.sl]).toEqual([12, 3]);
    banc.getState().jetValider('testEtendu');
    const p = banc.getState().pendingExtendedTest!;
    expect(p.total, '+1 (au moins +1, l.111) puis +3').toBe(4);
    expect(p.rounds.map((r) => r.id)).toEqual(['round-1', 'round-1-salundra', 'round-2', 'round-2-salundra']);
  });
});

describe('au 4e, le Soutien reste +10 par aidant (LDB 12 l.187-200)', () => {
  it('Brokk soutenu par Salundra teste 63, sans aide portée par la cible', () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const { best, ligne, tr } = jetDuMeneur([heros('brokk', 53), heros('salundra', 40)], 61, cat);
    expect([best.value, best.support]).toEqual([63, { count: 1, bonus: 10, ids: ['salundra'] }]);
    expect(ligne.sources).toBeUndefined();
    expect(issue(tr)).toEqual({ roll: 61, success: true, sl: 0 });
  });

  it('un Test de Compétence de base refuse l’aidant sans Augmentation (LDB 12 l.195)', () => {
    const meneur = heros('meneur', 40, [{ id: DE_BASE, characteristic: 'agilite', advances: 10 }]);
    expect(soutienDuGroupe([meneur, heros('aidant', 40)], meneur, DE_BASE, catalogue4e())).toEqual({ count: 0, bonus: 0, ids: [] });
  });

  /** La fiche `soutien` décide, pas le cœur : sous le cœur 4e, `augmentationExigee` à `competenceAvancee` admet l'aidant. */
  it('au cœur 4e, la fiche qui n’exige l’Augmentation que pour une Compétence avancée accepte l’aidant sans Augmentation', () => {
    const meneur = heros('meneur', 40, [{ id: DE_BASE, characteristic: 'agilite', advances: 10 }]);
    expect(soutienDuGroupe([meneur, heros('aidant', 40)], meneur, DE_BASE, catalogue4e('competenceAvancee'))).toEqual({ count: 1, bonus: 10, ids: ['aidant'] });
  });
});
