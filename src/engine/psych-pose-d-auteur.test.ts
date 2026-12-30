/**
 * La pose d'AUTEUR d'un état psychologique (op `beginPsych` d'un effet) et la pose née d'un Test : le
 * schéma refuse ce qu'aucune pose ne peut nommer, l'upsert ne garde d'une entrée que ce que la pose ne
 * redit pas (#1463, #3045). Entrées de donnée choisies par leur forme, jamais par leur nom.
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  psychBranchOps, sousPeur, isAfflictionActive, endEncounterPsych, type PsychAffliction,
} from './psychology';
import { entreeDeDonnee } from './journal';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import { opPsy } from './psych/opsPsy';
import { ciblePsy } from './psych/ciblage';
import type { Combatant } from './types';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { groups, psychologies } from '../data';
import { blessuresSurLeProfil, blessuresDeBase, profilDeTest } from './combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { issueDeMarge } from './issueDeTest';

const porteur = (psychState: PsychAffliction[] = []): Combatant => (blessuresSurLeProfil({
  id: 'h1', label: 'h1', camp: 'groupe', advantage: elanFixe(0), conditions: [], characteristics: profilDeTest(), psychState, psychTraits: [],
  groups: [], weapons: [], armour: {} as never, skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10),
}) as unknown as Combatant);

const devenant = psychologies.find((p) => !!p.becomes);
const devenue = psychologies.find((p) => p.id === devenant?.becomes?.id);
const etendue = psychologies.find((p) => p.resolution === 'etendu');
const ciblee = psychologies.find((p) => p.targets && !p.targetCauses);
const nonCiblee = psychologies.find((p) => !p.targets && !p.becomes);
const sansIndice = psychologies.find((p) => !p.targets && !p.becomes && p.resolution !== 'etendu');
const groupe = groups[0];

describe('préconditions de forme', () => {
  it('la donnée porte une entrée qui en devient une autre, une Peur étendue, un type ciblé et un non ciblé', () => {
    expect(devenant).toBeDefined();
    expect(devenue).toBeDefined();
    expect(etendue).toBeDefined();
    expect(ciblee).toBeDefined();
    expect(nonCiblee).toBeDefined();
    expect(sansIndice).toBeDefined();
    expect(groupe).toBeDefined();
  });
});

describe('schéma de la pose d’auteur (LDB 21 l.56, l.17-19)', () => {
  const parse = (op: unknown) => parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus());

  it('une Terreur nomme son Indice, et ne se pose jamais subie telle quelle', () => {
    expect(devenant!.resolution, 'prémisse : elle se joue par son Test').toBe('terreur');
    expect(parse(opPsy.pose(devenant!.id, { indice: 1 })).success).toBe(true);
    expect(parse(opPsy.pose(devenant!.id)).error?.issues.map((i) => i.path)).toEqual([['indice']]);
    expect(parse(opPsy.pose(devenant!.id, { indice: 1, active: true })).error?.issues.map((i) => i.path)).toEqual([['active']]);
    expect(parse(opPsy.pose(devenue!.id, { indice: 1 })).success).toBe(true);
  });

  it('une Cible n’est admise que sur un type ciblé, pour la pose comme pour l’octroi', () => {
    const cible = ciblePsy.groupe(groupe.id);
    expect(parse(opPsy.pose(ciblee!.id, { cible })).success).toBe(true);
    expect(parse(opPsy.octroi(ciblee!.id, cible)).success).toBe(true);
    expect(parse(opPsy.pose(nonCiblee!.id, { cible })).success).toBe(false);
    expect(parse(opPsy.octroi(nonCiblee!.id, cible)).success).toBe(false);
  });

  it('un type hors du registre des psychologies, ou une Cible hors du registre des Groupes, est refusé au parse', () => {
    expect(parse(opPsy.pose('psychologie-fantome')).success).toBe(false);
    expect(parse(opPsy.fin('psychologie-fantome')).success).toBe(false);
    expect(parse(opPsy.octroi('psychologie-fantome')).success).toBe(false);
    expect(parse(opPsy.retrait('psychologie-fantome')).success).toBe(false);
    expect(parse(opPsy.octroi(ciblee!.id, ciblePsy.groupe('groupe-fantome'))).success).toBe(false);
  });

  it('une référence à plat (id nu au lieu de `{ id }`) est refusée : un seul dialecte (#1468)', () => {
    expect(parse({ op: 'beginPsych', psychType: nonCiblee!.id }).success).toBe(false);
    expect(parse({ op: 'endPsych', psychType: nonCiblee!.id }).success).toBe(false);
    expect(parse({ op: 'removePsychTrait', psychType: nonCiblee!.id }).success).toBe(false);
    expect(parse({ ...opPsy.octroi(ciblee!.id), target: groupe.id }).success).toBe(false);
  });

  it('les champs de RÉSOLUTION ne s’écrivent pas en donnée', () => {
    expect(parse(opPsy.pose(etendue!.id, { indice: 1 })).success, 'prémisse : la pose nue est admise').toBe(true);
    for (const champ of [{ sourceId: 'x' }, { cause: { id: 'intimider' } }, { calmeDR: 1 }, { surmontee: true }, { lastTestRound: 1 }, { fromTest: true }]) {
      expect(parse({ ...opPsy.pose(etendue!.id, { indice: 1 }), ...champ }).success, JSON.stringify(champ)).toBe(false);
    }
  });

  it('une pose d’auteur d’un état à Test étendu nomme son Indice (LDB 21 l.25)', () => {
    expect(parse(opPsy.pose(etendue!.id)).success).toBe(false);
    expect(parse(opPsy.pose(sansIndice!.id)).success).toBe(true);
  });
});

describe('upsert de la pose (LDB 21 l.9, l.25, l.54-56)', () => {
  const type = () => etendue!.id;

  it('une pose d’auteur d’une Peur ou d’une Terreur ne s’écrit pas : elle part au crochet avec son auteur et sa source, l’op rend ses lignes, et sans auteur rien ne part', () => {
    const source = { kind: 'sort', id: 'sort-de-test' } as const;
    const recues: unknown[] = [];
    const ligne = entreeDeDonnee({ category: 'spells', id: source.id });
    const c = porteur();
    const poses = [opPsy.pose(type(), { indice: 2 }), opPsy.pose(devenant!.id, { indice: 3 })];
    const ctx = { idNeuf: idsDeTest, source, onFrayeur: (cible: Combatant, frayeur: object, auteurId: string, { source: recue }: { source?: object }) => { recues.push([cible, frayeur, auteurId, recue]); return [ligne]; } };
    applyOps(c, poses, { ...ctx, auteurId: null });
    expect(recues).toEqual([]);
    expect(applyOps(c, poses, { ...ctx, auteurId: 'auteur' })).toEqual([ligne, ligne]);
    expect(recues).toEqual([[c, { kind: type(), indice: 2 }, 'auteur', source], [c, { kind: devenant!.id, indice: 3 }, 'auteur', source]]);
    expect(c.psychState).toEqual([]);
  });

  it('une pose sourcée remet sous la Peur une Peur surmontée, et son Test étendu repart de zéro', () => {
    const c = porteur([{ type: type(), sourceId: 'src', indice: 2, calmeDR: 2, surmontee: true }]);
    applyOps(c, [opPsy.pose(type(), { indice: 2, sourceId: 'src' })], { auteurId: null, idNeuf: idsDeTest });
    expect(c.psychState).toHaveLength(1);
    expect(sousPeur(c.psychState![0])).toBe(true);
    expect(c.psychState![0].calmeDR).toBeUndefined();
  });

  it('une pose sourcée sur une entrée née d’un Test n’est pas bornée à la rencontre', () => {
    const c = porteur([{ type: type(), sourceId: 'src', indice: 2, fromTest: true }]);
    applyOps(c, [opPsy.pose(type(), { indice: 2, sourceId: 'src' })], { auteurId: null, idNeuf: idsDeTest });
    endEncounterPsych(c);
    expect(c.psychState).toHaveLength(1);
  });

  it('la Peur héritée, fusionnée sur une entrée née d’un Test de même source, garde la mémoire « déjà affrontée »', () => {
    const c = porteur([{ type: devenue!.id, sourceId: 'src', indice: 1, calmeDR: 0, surmontee: false, fromTest: true }]);
    applyOps(c, psychBranchOps({ kind: devenant!.id, sourceId: 'src', indice: 3 }, { success: true }), { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(1) });
    expect(c.psychState).toHaveLength(1);
    expect(c.psychState![0].fromTest).toBeUndefined();
    endEncounterPsych(c);
    expect(c.psychState, 'la Peur héritée traverse la borne de rencontre').toHaveLength(1);
  });

  it('la pose d’un Test garde sa provenance et son cumul', () => {
    const c = porteur();
    applyOps(c, psychBranchOps({ kind: type(), sourceId: 'src', indice: 3 }, { success: false, calmeDR: 1, surmontee: false }), { auteurId: null, idNeuf: idsDeTest });
    expect(c.psychState![0]).toMatchObject({ fromTest: true, calmeDR: 1, surmontee: false });
  });

  it('la Peur qu’une action de la source cause est une entrée de plus, et le Test étendu de chacune ne met à jour que la sienne (LDB 09 l.287 ; LDB 21 l.25)', () => {
    const c = porteur([{ type: type(), sourceId: 'src', indice: 2, calmeDR: 0 }]);
    applyOps(c, [opPsy.pose(type(), { indice: 1, sourceId: 'src', cause: { id: 'intimider' }, calmeDR: 0 })], { auteurId: null, idNeuf: idsDeTest });
    expect(c.psychState!.map((p) => [p.cause, p.indice])).toEqual([[undefined, 2], ['intimider', 1]]);
    applyOps(c, psychBranchOps({ kind: type(), sourceId: 'src', cause: 'intimider', indice: 1 }, { success: true, calmeDR: 1, surmontee: true, round: 1 }), { auteurId: null, idNeuf: idsDeTest });
    expect(c.psychState!.map((p) => [p.cause, !!p.surmontee])).toEqual([[undefined, false], ['intimider', true]]);
  });

  it('deux poses sans cause d’un même état et d’une même source ne font qu’une entrée, la seconde sans objet', () => {
    const c = porteur();
    applyOps(c, [opPsy.pose(sansIndice!.id)], { auteurId: null, idNeuf: idsDeTest });
    expect(opSansObjet(c, opPsy.pose(sansIndice!.id), {})).toMatchObject({ op: 'beginPsych' });
    applyOps(c, [opPsy.pose(sansIndice!.id)], { auteurId: null, idNeuf: idsDeTest });
    expect(c.psychState).toHaveLength(1);
  });

  it('une pose d’auteur d’un Trait ciblé le fait subir', () => {
    const c = porteur();
    applyOps(c, [opPsy.pose(ciblee!.id, { cible: ciblePsy.groupe(groupe.id) })], { auteurId: null, idNeuf: idsDeTest });
    expect(isAfflictionActive(c.psychState![0])).toBe(true);
  });

  it('une pose ciblée qui dit `active: false` reste un marqueur résisté', () => {
    const c = porteur();
    applyOps(c, [opPsy.pose(ciblee!.id, { cible: ciblePsy.groupe(groupe.id), active: false })], { auteurId: null, idNeuf: idsDeTest });
    expect(isAfflictionActive(c.psychState![0])).toBe(false);
  });
});
