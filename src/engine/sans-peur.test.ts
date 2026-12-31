/**
 * Sans Peur (Ennemi) — LDB 10 l.1047 : « Avec un seul Test de Calme Accessible (+20), vous pouvez
 * IGNORER les effets … de Peur ou de Terreur de l'ennemi spécifié ». Ce n'est PAS une immunité
 * automatique (l'ancien comportement). On vérifie ici la mécanique RAW au niveau moteur :
 *  - le Test passe à Accessible (+20) ;
 *  - pour la PEUR (normalement Test ÉTENDU, LDB 21 l.27), UNE réussite l'ignore d'emblée (surmontée) ;
 *  - pour la TERREUR, une réussite rend surmontée la Peur héritée (LDB 21 l.56) ;
 *  - un échec laisse le porteur sujet (la source RESTE détectée par fearSourceFor).
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { pasDePeur, fearSourceFor, sansPeurVs, psychBranchOps, sousPeur, sansPeurLabel, psychTest, sourceCombattant } from './psychology';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import type { Combatant } from './types';
import { deFixe } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase, profilDeTest } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { opsAuxDes } from './opsAuxDes.testkit';

const groupeRedoute = 'fauves-du-test';
const talentBrave = 'bravoure-du-test';
const libelleBrave = 'Bravoure chez les fauves';
const cat = catalogueDeTest({
  ...livre,
  'reglesOptionnelles.json': [
    ...livre['reglesOptionnelles.json'],
    { type: 'reglesOptionnelles', id: 'test-etendu-dr-minimum', label: 'Minimum de DR du test',
      citation: 'LDB 12 l.185', group: 'Tests', kind: 'flag', default: false, coeur: '4e' },
  ],
  'groups.json': [{ type: 'groups', id: groupeRedoute, label: 'Fauves du test' }],
  'talents.json': [{
    type: 'talents', id: talentBrave, label: libelleBrave, max: 1, test: null,
    source: { book: 'livre-de-base', page: 141 }, specsSource: 'groupesDAppartenance', combat: { fearImmune: true },
  }],
});
const rngOf = deFixe;
const mk = (o: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', label: 'c', camp: 'ennemis', advantage: elanFixe(0), conditions: [],
  characteristics: profilDeTest({ 'force-mentale': 35 }), psychState: [], psychTraits: [], groups: [],
  weapons: [], armour: {} as never, skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10), ...o,
}) as Combatant);

describe('Sans Peur (Ennemi) — Test de Calme Accessible (+20), un seul Test (LDB 10 l.1047)', () => {
  it('le Test allégé a une seule source, `psychTest(kind, sansPeur)` : Accessible (+20) pour la Peur et la Terreur', () => {
    for (const kind of ['peur', 'terreur'] as const) {
      expect(psychTest(kind, true, cat).difficulty).toBe('accessible');
      expect(psychTest(kind, false, cat)).toEqual(psychTest(kind, undefined, cat));
      expect(psychTest(kind, false, cat).difficulty).toBe('intermediaire');
    }
  });

  it('PEUR : une seule réussite IGNORE la Peur d’emblée (surmontée), même Indice élevé', () => {
    const normal = pasDePeur(0, { success: true, sl: 0, isDouble: false }, 5, false, cat);
    expect(normal.surmontee).toBe(false); // DR cumulé < Indice
    const sansPeur = pasDePeur(0, { success: true, sl: 0, isDouble: false }, 5, true, cat);
    expect(sansPeur.surmontee).toBe(true);
    expect(sansPeur.calmeDR).toBeGreaterThanOrEqual(5);
  });

  it('PEUR : un échec laisse le porteur sujet (pas de progression, non surmontée)', () => {
    expect(pasDePeur(0, { success: false, sl: -2, isDouble: false }, 3, true, cat)).toEqual({ calmeDR: 0, surmontee: false, echoue: false });
  });

  it('TERREUR : réussite → la Peur héritée naît surmontée ; échec → Brisé + Peur subie (LDB 21 l.56)', () => {
    const ok = mk({ id: 'h', camp: 'groupe' });
    opsAuxDes(ok, psychBranchOps({ kind: 'terreur', sourceId: 'o', indice: 2 }, { success: true, sansPeur: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(1) }, rngOf(50));
    expect(ok.conditions).toEqual([]);
    expect(sousPeur(ok.psychState!.find((p) => p.type === 'peur')!)).toBe(false);
    const ko = mk({ id: 'h', camp: 'groupe' });
    opsAuxDes(ko, psychBranchOps({ kind: 'terreur', sourceId: 'o', indice: 2 }, { success: false, sansPeur: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(-1) }, rngOf(50));
    expect(ko.conditions.find((k) => k.id === 'brise')?.value).toBe(3);
    expect(sousPeur(ko.psychState!.find((p) => p.type === 'peur')!)).toBe(true);
  });

  it('TERREUR : la Peur héritée garde son PLEIN Indice ; sans le Talent, la réussite n’exempte que de la Terreur', () => {
    const heros = mk({ id: 'h', camp: 'groupe' });
    opsAuxDes(heros, psychBranchOps({ kind: 'terreur', sourceId: 'o', indice: 2 }, { success: true, sansPeur: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, rngOf(50));
    expect(heros.psychState!.find((p) => p.type === 'peur' && p.sourceId === 'o')!.indice).toBe(2);
    const sansTalent = mk({ id: 'h2', camp: 'groupe' });
    opsAuxDes(sansTalent, psychBranchOps({ kind: 'terreur', sourceId: 'o', indice: 2 }, { success: true }, cat), { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, rngOf(50));
    expect(sousPeur(sansTalent.psychState!.find((p) => p.type === 'peur')!)).toBe(true);
  });

  it('Sans Peur RÉUSSI ignore la Peur d’un seul Test ; RATÉ, le Test étendu reprend (LDB 10 l.1047 ; LDB 21 l.25)', () => {
    expect(pasDePeur(0, { success: true, sl: 1, isDouble: false }, 3, true, cat)).toEqual({ calmeDR: 3, surmontee: true, echoue: false });
    expect(pasDePeur(0, { success: false, sl: -2, isDouble: false }, 3, true, cat)).toEqual({ calmeDR: 0, surmontee: false, echoue: false });
    expect(pasDePeur(0, { success: false, sl: -2, isDouble: false }, 0, true, cat), 'une Peur 0 : le Test étendu la surmonte').toEqual({ calmeDR: 0, surmontee: true, echoue: false });
  });

  it('le nom du Talent est son LIBELLÉ de donnée, jamais écrit en dur', () => {
    expect(sansPeurLabel(cat)).toBe(libelleBrave);
  });

  it('fearSourceFor ne supprime PLUS la source pour un porteur de Sans Peur (plus d’immunité auto)', () => {
    const fauve = mk({ id: 'o', causesPeur: 2, groups: [groupeRedoute] });
    const brave = mk({ talents: [{ talentId: talentBrave, spec: groupeRedoute, times: 1 }] });
    expect(sansPeurVs(brave, sourceCombattant(fauve), cat)).toBe(true);
    expect(fearSourceFor(brave, sourceCombattant(fauve), undefined, cat)?.kind).toBe('peur'); // détectée → le porteur la TESTE (+20)
  });

  it('une spécialisation `@id` vise l’individu de cet id, et nul autre de son Groupe (AA 40 l.33)', () => {
    const fauve = mk({ id: 'o', causesPeur: 2, groups: [groupeRedoute] });
    const autre = mk({ id: 'autre', causesPeur: 2, groups: [groupeRedoute] });
    const brave = mk({ talents: [{ talentId: talentBrave, spec: '@o', times: 1 }] });
    expect(sansPeurVs(brave, sourceCombattant(fauve), cat)).toBe(true);
    expect(sansPeurVs(brave, sourceCombattant(autre), cat)).toBe(false);
  });
});
