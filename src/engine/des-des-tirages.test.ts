/** #7587 : une op qui tire un objet, une Cible, une Mutation, une Compétence ou une jauge déclare chacun de ses dés,
 *  et se joue sur ceux qui sont tombés. */
import { describe, expect, it } from 'vitest';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { demandesDeDes, tablesDepliees } from './faitsDOp';
import { itemFromTrappingById } from './items/gabarit';
import { objetsAPrix } from './items/inventaire';
import { deitySkills } from './canauxDeMagie';
import { idsDeTest } from './idsDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { DiceSpec } from './dice';
import { cibleTiree, deDeCible } from '../data/schemas/catalogue/obsessions';
import { mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import { t } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { garanti } from '../lib/garanti';
import { DIR8_ORDER } from '../geometry/dir8';
import { opsAuxFaces } from './opsAuxDes.testkit';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const CONTEXTE = { auteurId: null, idNeuf: idsDeTest, catalogue: cat, now: 0 };
const D100 = { n: 1, sides: 100 };

/** Joue `op` sur `c`, chaque dé qu'elle demande tour à tour posé aux `faces` ; rend les dés demandés. */
function jouer(c: Combatant, op: GameOp, ...faces: number[]): DiceSpec[] {
  const demandes: DiceSpec[] = [];
  opsAuxFaces(c, [op], CONTEXTE, (spec) => garanti(faces[demandes.push(spec) - 1], op.op, 'dé de trop'));
  expect(demandes).toHaveLength(faces.length);
  return demandes;
}
const avecObjets = (...ids: string[]) => combattantDeTest({ id: 'h', camp: 'groupe', items: ids.map((id) => itemFromTrappingById(id, idsDeTest)!) });

describe('les dés d’un tirage d’op', () => {
  it('`objetPerdu` au hasard : un dé sur les objets à prix ; seul, l’objet part sans dé (CRB 047 l.69)', () => {
    const c = avecObjets('dague', 'lance', 'hallebarde');
    const [, deuxieme] = objetsAPrix(c, cat);
    expect(jouer(c, { op: 'objetPerdu', tirage: 'auHasard' }, 2)).toEqual([{ n: 1, sides: 3 }]);
    expect([c.items!.length, c.items!.includes(deuxieme)]).toEqual([2, false]);
    const seul = avecObjets('dague');
    jouer(seul, { op: 'objetPerdu', tirage: 'auHasard' });
    expect(seul.items).toEqual([]);
  });

  it('`objetPerdu` parmi les objets magiques : l’ordinaire est épargné, un seul part sans dé, aucun se dit (Lustria 53 l.73)', () => {
    const op: GameOp = { op: 'objetPerdu', tirage: 'auHasard', magiques: true };
    const magique = cat['qualities.json'].find((q) => q.capabilities?.objetMagique)!;
    const c = avecObjets('dague', 'lance', 'hallebarde');
    const [ordinaire, ...magiques] = c.items!;
    for (const o of magiques) o.qualities = [{ id: magique.id }];
    expect(jouer(c, op, 2)).toEqual([{ n: 1, sides: 2 }]);
    expect(c.items).toEqual([ordinaire, magiques[0]]);
    jouer(c, op);
    expect(c.items).toEqual([ordinaire]);
    jouer(c, op);
    expect(c.items).toEqual([ordinaire]);
    expect(applyOps(c, [op], CONTEXTE).flatMap((l) => (l.sorte === 'sansObjet' ? [l.raison] : []))).toEqual([{ op: 'objetPerdu' }]);
  });

  it('`grantTrait` à Cible tirée : le dé de la table des Cibles (EDOC 084 l.166)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const op = { op: 'grantTrait', trait: { id: 'haine' }, target: { pick: 1, table: { id: 'obsessions' } } } as GameOp;
    expect(jouer(c, op, 3)).toEqual([deDeCible('obsessions', cat)]);
    expect(c.traits?.map((x) => [x.id, x.arg])).toEqual([['haine', cibleTiree('obsessions', 3, cat)]]);
  });

  it('`rollMutation` : le d100 de sa table, puis la Cible de la mutation tirée (EDOC 084 l.166)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const rang = mutationTableRows('edoc-mental-toute', cat).find((r) => r.id === 'haine-sporadique')!;
    const demandes = jouer(c, { op: 'rollMutation', table: { id: 'edoc-mental-toute' } }, rang.min, 2);
    expect(demandes).toEqual([D100, deDeCible('obsessions', cat)]);
    expect(c.mutations?.map((m) => m.id)).toEqual(['haine-sporadique']);
    expect(c.traits?.map((x) => x.arg)).toEqual([cibleTiree('obsessions', 2, cat)]);
  });

  it('`rollMutation` sans table, d’une créature sans espèce : la nature se tire à la colonne Humain (LDB 19 l.76-81)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'ennemis', species: undefined });
    const nature = natureDeMutationDe(undefined, cat);
    expect(nature).toBe(natureDeMutationDe('humains-reiklander', cat));
    const demandes = jouer(c, { op: 'rollMutation' } as GameOp, nature.entries[0].min, 50);
    expect(demandes.length).toBeGreaterThan(1);
    expect(c.mutations).toHaveLength(1);
  });

  it('`deitySkillMod` au hasard : un dé sur les Compétences du dieu', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const associees = deitySkills('sigmar', cat);
    const ctx = { ...CONTEXTE, divinite: 'sigmar' };
    const op = { op: 'deitySkillMod', pick: 'random', mod: -10, durationDays: 1 } as GameOp;
    expect(demandesDeDes([op], c, ctx as never).map((d) => d.spec)).toEqual([{ n: 1, sides: associees.length }]);
    applyOps(c, [op], { ...ctx, des: new Map([['#0.competence', 2]]) } as never);
    expect(c.activeEffects![0].passive).toEqual([{ op: 'skillMod', skill: { id: associees[1] }, mod: -10 }]);
  });

  it('un dé qu’une somme ou un produit change ne porte pas l’unité de son champ (LDB 40 l.67)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const de = { dice: { n: 1, sides: 10 } };
    const unites = [de, { sum: [de, { sinPoints: true }] }, { times: [de, 2] }]
      .flatMap((durationDays) => demandesDeDes([{ op: 'deitySkillMod', pick: 'all', mod: -10, durationDays } as GameOp], c, { ...CONTEXTE, divinite: 'sigmar' }).map((d) => d.unite));
    expect(unites).toEqual([t('jet.unite.jours'), undefined, undefined]);
  });

  it('`push` au hasard : un dé sur les huit caps, et la poussée part au cap tombé (VDM 69 l.35)', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    const caps: unknown[] = [];
    const ctx: Omit<OpsCtx, 'des'> = { ...CONTEXTE, onPoussee: (op, metres) => { caps.push(op.direction); return { parcourus: metres, heurte: null }; } };
    const demandes: DiceSpec[] = [];
    opsAuxFaces(c, [{ op: 'push', metres: 2, direction: 'auHasard' }], ctx, (spec) => { demandes.push(spec); return 3; });
    expect(demandes).toEqual([{ n: 1, sides: DIR8_ORDER.length }]);
    expect(caps).toEqual([DIR8_ORDER[2]]);
  });

  it('`tablesDepliees` : la rangée à relancer demande son second dé, puis laisse place à celle qu’il désigne (ADE II 21 l.112)', () => {
    const table = 'particularites-et-maledictions';
    const op: GameOp = { op: 'rollTable', table: { id: table }, relance: { rangees: ['particularite-aucune'], mod: 40 } };
    const { entries } = findEffectTableById(table, cat);
    const aucune = entries.find((e) => e.id === 'particularite-aucune')!;
    const seconde = entries.find((e) => e.min <= 50 + 40 && e.max >= 50 + 40)!;
    const depliees = (des: [string, number][]) => tablesDepliees([op], { catalogue: cat }, new Map(des));
    expect(depliees([]).manque?.cle).toBe('#0.tirage0');
    expect(depliees([['#0.tirage0', aucune.min]]).manque?.cle).toBe('#0.relance0');
    expect(depliees([['#0.tirage0', aucune.min], ['#0.relance0', 50]])).toEqual({ ops: seconde.ops, rangees: [seconde] });
  });
});
