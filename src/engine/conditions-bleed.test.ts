import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { raisonVerrouDe, hemorragieImmediate, retirerLEtat } from './poseDesEtats';
import { deDAgonie, lireLeDeDAgonie, loseWounds, applyZeroWounds, hasCondition, projeterLesEtats } from './conditions';
import { applyOps } from './ops';
import { applyHealWounds } from './healing';
import type { Combatant } from './types';
import { composer, bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { entreeDeFait, faitsDe, type Applique } from './faits';
import { campOf } from './relations';
import { AUX_ARMES_DE_TEST, catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { poserLesBlessures } from './characteristics';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);
const catAuxArmes = catalogueDeTest({ ...documents, regles: { 'combat-aa-blessures': 'aa' } });
/** Le dé que l'agonie de `c` lui doit, tombé sur la face `face` : la mort qu'il décide et ce qu'il applique ; `undefined` s'il n'en
 *  doit aucun. */
function agoniser(c: Combatant, face: number, catalogue: Catalogue) {
  const de = deDAgonie(c, catalogue);
  return de && lireLeDeDAgonie(c, face, de.seuil, catalogue);
}
/** Porteur à 0 PB et Inconscient (LDB 16 l.105), ou à `pb` PB conscient. */
function mk(stacks: number, pb = 0): Combatant {
  const conditions = [...(stacks ? [{ id: 'hemorragique', value: stacks }] : []), ...(pb ? [] : [{ id: 'inconscient', value: 1 }])];
  return combattantDeTest({ label: 'X', wounds: blessuresDeBase(10, pb), conditions });
}

describe('le dé d’agonie — mort par Hémorragique (LDB 16 l.105)', () => {
  it('aucun Hémorragique → pas de jet, pas de mort', () => {
    expect(deDAgonie(mk(0), cat)).toBeUndefined();
  });

  it('DOUBLE → coagulation (retire 1 pion), pas de mort (le double prime)', () => {
    const c = mk(3);
    expect(agoniser(c, 22, cat)?.mort, '22, double et ≤ 30, coagule au lieu de tuer').toBe(false);
    expect(c.conditions.find((x) => x.id === 'hemorragique')!.value).toBe(2);
  });

  it('un double sous le seuil : le fait du pion retiré', () => {
    const c = mk(2);
    expect(agoniser(c, 11, cat)).toEqual({ mort: false, applique: [
      entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'hemorragique', valeur: -1 }),
    ] });
  });

  it('Aux Armes : un double au seuil de mortalité ne coagule pas (AA 42 l.7)', () => {
    const catalogue = catalogueDeTest({ ...AUX_ARMES_DE_TEST, 'reglesOptionnelles.json': REGLES_DES_FLUX, regles: { 'combat-aa-blessures': 'aa' } });
    const c = mk(3);

    expect(agoniser(c, 22, catalogue)?.mort).toBe(true);
    expect(c.conditions.find((x) => x.id === 'hemorragique')?.value).toBe(3);
  });

  it('jet non-double ≤ 10×pions → mort', () => {
    expect(agoniser(mk(3), 15, cat)?.mort).toBe(true); // 15 ≤ 30 (3 pions)
    expect(agoniser(mk(1), 5, cat)?.mort).toBe(true); // 5 ≤ 10 (1 pion)
  });

  it('jet non-double au-dessus du seuil : le porteur survit, et rien ne change', () => {
    expect([deDAgonie(mk(3), cat)?.seuil, agoniser(mk(3), 50, cat)]).toEqual([30, { mort: false, applique: [] }]);
    expect(agoniser(mk(1), 45, cat)?.mort).toBe(false); // 45 > 10
  });

  it('porteur conscient → aucun jet', () => {
    expect(deDAgonie(mk(3, 4), cat)).toBeUndefined();
  });
});

/** Porteur de 2 Hémorragique : BE 3, 3 PB, aucune armure (fixture nommée « Ilyanwe saignée »). */
function ilyanweSaignee(pb = 3): Combatant {
  return combattantDeTest({ label: 'Ilyanwe', camp: 'groupe', wounds: blessuresDeBase(18, pb), conditions: [{ id: 'hemorragique', value: 2 }] });
}

describe('Hémorragique à 0 Blessure (LDB 16 l.105)', () => {
  it('atteindre 0 par un coup → Inconscient (et À Terre)', () => {
    const c = ilyanweSaignee();
    const a: Applique = [];
    expect(loseWounds(c, 10, null, a, null, cat)).toBe(3);
    expect(faitsDe(a)).toEqual([
      { genre: 'blessures', cible: c.id, camp: 'groupe', valeur: -3 },
      { genre: 'etat', cible: c.id, camp: 'groupe', id: 'a-terre', valeur: 1 },
      { genre: 'etat', cible: c.id, camp: 'groupe', id: 'inconscient', valeur: 1 },
    ]);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
    expect(hasCondition(c, 'a-terre', cat)).toBe(true);
  });

  it('atteindre 0 par le saignement (op `wounds` des pions) → Inconscient', () => {
    const c = ilyanweSaignee(2);
    applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest });
    expect(c.wounds.current).toBe(0);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
  });

  it('coup critique déjà décompté (PB posés à 0 par le flux d\'attaque) → Inconscient à `applyZeroWounds`', () => {
    const c = ilyanweSaignee(0);
    applyZeroWounds(c, null, [], cat);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
  });

  it('sans Hémorragique, 0 PB ne fait pas perdre connaissance (LDB 18 l.15)', () => {
    const c = { ...ilyanweSaignee(), conditions: [] } as Combatant;
    loseWounds(c, 10, null, [], null, cat);
    expect(hasCondition(c, 'a-terre', cat)).toBe(true);
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
  });

  it("variante Aux Armes : le Test d'AA 42 l.5 décide, 0 PB seul ne pose pas l'Inconscient", () => {
    const c = ilyanweSaignee();
    loseWounds(c, 10, null, [], null, catAuxArmes);
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
  });

  it('journal de l\'op `wounds` : les Blessures réellement perdues, puis les États posés ; rien de plus à 0 PB', () => {
    const c = ilyanweSaignee(1);
    const sur = { cible: c.id, camp: 'groupe' } as const;
    expect(faitsDe(applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest }))).toEqual([
      { genre: 'blessures', ...sur, valeur: -1, mitigation: 'sans' },
      { genre: 'etat', ...sur, id: 'a-terre', valeur: 1 },
      { genre: 'etat', ...sur, id: 'inconscient', valeur: 1 },
    ]);
    expect(applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest })).toEqual([]);
  });
});

describe('Inconscient du saignement : verrou et jet de mort (LDB 16 l.105 ; AA 42 l.7)', () => {
  it('un soin ne réveille pas le porteur tant qu’un État Hémorragique reste', () => {
    const c = ilyanweSaignee();
    loseWounds(c, 10, null, [], null, cat);
    const sur = { cible: c.id, camp: 'groupe' } as const;
    const verrouille: Applique = [];
    applyHealWounds(c, 2, verrouille, {}, cat);
    expect(c.wounds.current).toBe(2);
    expect(hasCondition(c, 'inconscient', cat), 'verrou : Hémorragique encore porté').toBe(true);
    expect(faitsDe(verrouille)).toEqual([{ genre: 'blessures', ...sur, valeur: 2 }]);
    retirerLEtat(c, 'hemorragique', 2, cat);
    const reveil: Applique = [];
    applyHealWounds(c, 1, reveil, {}, cat);
    expect(faitsDe(reveil)).toEqual([{ genre: 'blessures', ...sur, valeur: 1 }, { genre: 'etat', ...sur, id: 'inconscient', valeur: -1 }, { genre: 'etat', ...sur, id: 'extenue', valeur: 1 }]);
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
  });

  /** Soignée à 1 PB, toujours Inconsciente sous le verrou, 2 Hémorragique. */
  function soigneeA1PB(): Combatant {
    const c = ilyanweSaignee();
    loseWounds(c, 10, null, [], null, cat);
    applyHealWounds(c, 1, [], {}, cat);
    expect(hasCondition(c, 'inconscient', cat)).toBe(true);
    return c;
  }

  it('mode ldb : soignée à 1 PB, Inconsciente et Hémorragique → jet de mort', () => {
    expect(agoniser(soigneeA1PB(), 15, cat)?.mort).toBe(true); // 15 ≤ 20 (2 pions)
  });

  it('mode aa : soignée à 1 PB, Inconsciente et Hémorragique → jet de mort', () => {
    const c = soigneeA1PB();
    expect(agoniser(c, 15, catAuxArmes)?.mort).toBe(true);
  });
});

describe('Hémorragie à la fin du Round (CRB 042 l.53-57)', () => {
  const crb = composer(bibliothequeDe(cat), { coeur: '5e', regles: {} });

  it.each([[3, true], [4, false]] as const)('trois pions, jet de %i', (face, mort) => {
    const c = mk(3);
    expect(agoniser(c, face, crb)?.mort).toBe(mort);
    expect(c.conditions.find((e) => e.id === 'hemorragique')?.value).toBe(3);
  });

  it('la face haute du d10 coagule une seule plaie, même avec neuf pions', () => {
    const c = mk(9);
    const resultat = agoniser(c, 10, crb);
    expect(c.conditions.find((e) => e.id === 'hemorragique')?.value).toBe(8);
    expect(resultat).toEqual({ mort: false, applique: [
      entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'hemorragique', valeur: -1 }),
    ] });
  });

  it('avec des Blessures restantes, aucun jet, mais un réveil toujours interdit tant que le sang coule', () => {
    const c = mk(10);
    poserLesBlessures(c, { ...c.wounds, current: 1 });
    expect(deDAgonie(c, crb)).toBeUndefined();
    expect(raisonVerrouDe(c, 'inconscient', crb)).toBeDefined();
    retirerLEtat(c, 'hemorragique', 10, crb);
    expect(raisonVerrouDe(c, 'inconscient', crb)).toBeUndefined();
  });

  it.each(['dixième pion', 'inconscience', 'zéro Blessure'])('le dernier fait suffit immédiatement, sans jet (%s)', (dernier) => {
    const c = mk(dernier === 'dixième pion' ? 9 : 10);
    c.fate = 0;
    if (dernier === 'inconscience') projeterLesEtats(c, c.conditions.filter((e) => e.id !== 'inconscient'));
    if (dernier === 'zéro Blessure') poserLesBlessures(c, { ...c.wounds, current: 1 });
    const sortie: Applique = [];
    if (dernier === 'zéro Blessure') loseWounds(c, 1, 'source', sortie, null, crb);
    else sortie.push(...applyOps(c, [{ op: 'condition', id: { id: dernier === 'inconscience' ? 'inconscient' : 'hemorragique' } }],
      { catalogue: crb, auteurId: 'source', idNeuf: idsDeTest }));
    expect(c.dead).toBe(true);
    expect(c.deces).toEqual({ genre: 'hemorragie' });
    expect(faitsDe(sortie).map((f) => f.genre)).toEqual([dernier === 'zéro Blessure' ? 'blessures' : 'etat', 'mort']);
    expect(deDAgonie(c, crb)).toBeUndefined();
  });

  it.each([10, 11])('à %i pions aucun dé, même lorsque la mort est suspendue', (n) => {
    const c = mk(n);
    expect([hemorragieImmediate(c, crb), deDAgonie(c, crb)]).toEqual([true, undefined]);
    applyOps(c, [{ op: 'deathWard' }], { catalogue: crb, auteurId: null, idNeuf: idsDeTest, label: 'Sort de fixture', defaultDurationRounds: 3 });
    expect([hemorragieImmediate(c, crb), deDAgonie(c, crb)]).toEqual([false, undefined]);
  });
});
