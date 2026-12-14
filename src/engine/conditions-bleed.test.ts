import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { raisonVerrouDe, bleedDeathRoll, loseWounds, applyZeroWounds, hasCondition, retirerLEtat, projeterLesEtats } from './conditions';
import { applyOps } from './ops';
import { applyHealWounds } from './healing';
import type { Combatant } from './types';
import { composer, bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { aucunDe, deFixe, deMax, desDuTest } from './dice.testkit';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { campDuJet } from './journal';
import { entreeDeFait, faitsDe, type Applique } from './faits';
import { nomDe } from './nom';
import { campOf } from './relations';
import { t } from '../i18n';
import { AUX_ARMES_DE_TEST, catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);
const catAuxArmes = catalogueDeTest({ ...documents, regles: { 'combat-aa-blessures': 'aa' } });
const fixed = deFixe;
/** Porteur à 0 PB et Inconscient (LDB 16 l.105), ou à `pb` PB conscient. */
function mk(stacks: number, pb = 0): Combatant {
  const conditions = [...(stacks ? [{ id: 'hemorragique', value: stacks }] : []), ...(pb ? [] : [{ id: 'inconscient', value: 1 }])];
  return combattantDeTest({ label: 'X', wounds: blessuresDeBase(10, pb), conditions });
}

describe('bleedDeathRoll — mort par Hémorragique (LDB 16 l.105)', () => {
  it('aucun Hémorragique → pas de jet, pas de mort', () => {
    expect(bleedDeathRoll(mk(0), fixed(5), cat)).toEqual({ died: false, log: [] });
  });

  it('DOUBLE → coagulation (retire 1 pion), pas de mort (le double prime)', () => {
    const c = mk(3);
    const r = bleedDeathRoll(c, fixed(22), cat); // 22 = double, et ≤ 30 → coagule au lieu de tuer
    expect(r.died).toBe(false);
    expect(c.conditions.find((x) => x.id === 'hemorragique')!.value).toBe(2);
  });

  it('un double sous le seuil : le dé de la Coagulation, puis le fait du pion retiré', () => {
    const c = mk(2);
    const r = bleedDeathRoll(c, fixed(11), cat);
    expect(r).toEqual({ died: false, log: [
      { sorte: 'de', nom: nomDe(c), libelle: t('cond.deDeCoagulation'), roll: 11, total: 11 },
      entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'hemorragique', valeur: -1 }),
    ] });
  });

  it('Aux Armes : un double au seuil de mortalité ne coagule pas (AA 07 l.7)', () => {
    const catalogue = catalogueDeTest({ ...AUX_ARMES_DE_TEST, 'reglesOptionnelles.json': REGLES_DES_FLUX, regles: { 'combat-aa-blessures': 'aa' } });
    const c = mk(3);

    expect(bleedDeathRoll(c, fixed(22), catalogue).died).toBe(true);
    expect(c.conditions.find((x) => x.id === 'hemorragique')?.value).toBe(3);
  });

  it('jet non-double ≤ 10×pions → mort', () => {
    expect(bleedDeathRoll(mk(3), fixed(15), cat).died).toBe(true); // 15 ≤ 30 (3 pions)
    expect(bleedDeathRoll(mk(1), fixed(5), cat).died).toBe(true); // 5 ≤ 10 (1 pion)
  });

  it('le dé d’agonie se lit au journal : sous le seuil il l’emporte, au-dessus le porteur survit', () => {
    const agonie = (c: Combatant, roll: number, reussi: boolean) => ({ sorte: 'jet', camp: campDuJet(nomDe(c), { libelle: t('cond.deDAgonie') }, { roll, target: 30 }), reussi, contexte: { id: 'hemorragie' } });
    const sous = mk(3);
    expect(bleedDeathRoll(sous, fixed(15), cat)).toEqual({ died: true, log: [agonie(sous, 15, true)] }); // 15 ≤ 30
    const dessus = mk(3);
    expect(bleedDeathRoll(dessus, fixed(50), cat)).toEqual({ died: false, log: [agonie(dessus, 50, false)] }); // 50 > 30
    expect(bleedDeathRoll(mk(1), fixed(45), cat).died).toBe(false); // 45 > 10
  });

  it('porteur conscient → aucun jet', () => {
    expect(bleedDeathRoll(mk(3, 4), fixed(5), cat)).toEqual({ died: false, log: [] });
  });
});

/** Porteur de 2 Hémorragique : BE 3, 3 PB, aucune armure (fixture nommée « Ilyanwe saignée »). */
function ilyanweSaignee(pb = 3): Combatant {
  return combattantDeTest({ label: 'Ilyanwe', kind: 'heros', wounds: blessuresDeBase(18, pb), conditions: [{ id: 'hemorragique', value: 2 }] });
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
    applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, rng: desDuTest });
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

  it("variante Aux Armes : le Test d'AA 07 l.5 décide, 0 PB seul ne pose pas l'Inconscient", () => {
    const c = ilyanweSaignee();
    loseWounds(c, 10, null, [], null, catAuxArmes);
    expect(hasCondition(c, 'inconscient', cat)).toBe(false);
  });

  it('journal de l\'op `wounds` : les Blessures réellement perdues, puis les États posés ; rien de plus à 0 PB', () => {
    const c = ilyanweSaignee(1);
    const sur = { cible: c.id, camp: 'groupe' } as const;
    expect(faitsDe(applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, rng: desDuTest }))).toEqual([
      { genre: 'blessures', ...sur, valeur: -1, mitigation: 'sans' },
      { genre: 'etat', ...sur, id: 'a-terre', valeur: 1 },
      { genre: 'etat', ...sur, id: 'inconscient', valeur: 1 },
    ]);
    expect(applyOps(c, [{ op: 'wounds', amount: 2 }], { auteurId: null, catalogue: cat, idNeuf: idsDeTest, rng: desDuTest })).toEqual([]);
  });
});

describe('Inconscient du saignement : verrou et jet de mort (LDB 16 l.105 ; AA 07 l.7)', () => {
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
    expect(bleedDeathRoll(soigneeA1PB(), fixed(15), cat).died).toBe(true); // 15 ≤ 20 (2 pions)
  });

  it('mode aa : soignée à 1 PB, Inconsciente et Hémorragique → jet de mort', () => {
    const c = soigneeA1PB();
    expect(bleedDeathRoll(c, fixed(15), catAuxArmes).died).toBe(true);
  });
});

describe('Hémorragie à la fin du Round (CRB 042 l.53-57)', () => {
  const crb = composer(bibliothequeDe(cat), { coeur: '5e', regles: {} });

  it.each([[3, true], [4, false]] as const)('trois pions, jet de %i', (face, mort) => {
    const c = mk(3);
    expect(bleedDeathRoll(c, fixed(face), crb).died).toBe(mort);
    expect(c.conditions.find((e) => e.id === 'hemorragique')?.value).toBe(3);
  });

  it('la face haute du d10 coagule une seule plaie, même avec neuf pions', () => {
    const c = mk(9);
    const resultat = bleedDeathRoll(c, deMax, crb);
    expect(resultat.died).toBe(false);
    expect(c.conditions.find((e) => e.id === 'hemorragique')?.value).toBe(8);
    expect(resultat.log).toEqual([
      { sorte: 'de', nom: nomDe(c), libelle: t('cond.deDeCoagulation'), roll: 10, total: 10 },
      entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: 'hemorragique', valeur: -1 }),
    ]);
  });

  it('avec des Blessures restantes, aucun jet, mais un réveil toujours interdit tant que le sang coule', () => {
    const c = mk(10);
    c.wounds.current = 1;
    expect(bleedDeathRoll(c, aucunDe, crb)).toEqual({ died: false, log: [] });
    expect(raisonVerrouDe(c, 'inconscient', crb)).toBeDefined();
    retirerLEtat(c, 'hemorragique', 10, crb);
    expect(raisonVerrouDe(c, 'inconscient', crb)).toBeUndefined();
  });

  it.each(['dixième pion', 'inconscience', 'zéro Blessure'])('le dernier fait suffit immédiatement, sans jet (%s)', (dernier) => {
    const c = mk(dernier === 'dixième pion' ? 9 : 10);
    c.fate = 0;
    if (dernier === 'inconscience') projeterLesEtats(c, c.conditions.filter((e) => e.id !== 'inconscient'));
    if (dernier === 'zéro Blessure') c.wounds.current = 1;
    const sortie: Applique = [];
    if (dernier === 'zéro Blessure') loseWounds(c, 1, 'source', sortie, null, crb);
    else sortie.push(...applyOps(c, [{ op: 'condition', id: { id: dernier === 'inconscience' ? 'inconscient' : 'hemorragique' } }],
      { catalogue: crb, auteurId: 'source', idNeuf: idsDeTest, rng: aucunDe }));
    expect(c.dead).toBe(true);
    expect(c.deces).toEqual({ genre: 'hemorragie' });
    expect(faitsDe(sortie).map((f) => f.genre)).toEqual([dernier === 'zéro Blessure' ? 'blessures' : 'etat', 'mort']);
    expect(bleedDeathRoll(c, aucunDe, crb)).toEqual({ died: false, log: [] });
  });

  it.each([10, 11])('à %i pions aucun dé, même lorsque la mort est suspendue', (n) => {
    const c = mk(n);
    expect(bleedDeathRoll(c, aucunDe, crb).died).toBe(true);
    applyOps(c, [{ op: 'deathWard' }], { catalogue: crb, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Sort de fixture', defaultDurationRounds: 3 });
    expect(bleedDeathRoll(c, aucunDe, crb).died).toBe(false);
  });
});
