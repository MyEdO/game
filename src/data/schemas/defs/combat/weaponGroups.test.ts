/**
 * #3076 — la présentation d'un Groupe vit sur son entrée de `weaponGroups.json` : la charge de chaque `kind`
 * est exigée ou refusée au parse (`refusDeCharge`), `couche` et `seuil` (palier de PA) sont uniques parmi les Groupes
 * d'armure, un seuil 0 est exigé, et la teinte d'un Groupe d'armure est une teinte d'objet (#3456).
 */
import { describe, expect, it } from 'vitest';
import { schema } from './weaponGroups';
import weaponGroupsJson from '../../../weaponGroups.json';
import { weaponGroups } from '../../../index';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';

type Entree = { id: string; kind: string; [k: string]: unknown };
const avec = (...entrees: Entree[]): Entree[] => [...structuredClone(weaponGroupsJson), ...entrees];
const refus = (doc: unknown): string => {
  const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};
const SOURCE = { book: 'livre-de-base', page: 300 };
const ARMURE: Entree = { id: 'armure-de-fixture', type: 'weaponGroups', label: 'Armure de fixture', kind: 'armour', matiere: 'leather', couche: 90, source: SOURCE };
const ARME: Entree = { id: 'armes-de-fixture', type: 'weaponGroups', label: 'Armes de fixture', kind: 'weapon', combat: 'melee', source: SOURCE };

describe('weaponGroups.json — présentation portée par la donnée (#3076)', () => {
  it('le document réel parse', () => {
    expect(parserSousCatalogue(schema, weaponGroupsJson, catalogueDuProcessus()).success).toBe(true);
  });

  it('un Groupe AJOUTÉ avec sa charge parse', () => {
    expect(parserSousCatalogue(schema, avec(ARMURE, ARME), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec({ ...ARME, id: 'mains-nues-de-fixture', poudre: true }), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec({ ...ARMURE, seuil: 90 }), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec({ ...ARMURE, teinte: { id: 'aethyrique' } }), catalogueDuProcessus()).success).toBe(true);
  });

  it('un Groupe de rang de port souple parse sans `matiere` (ADE3 25 l.56)', () => {
    const { matiere: _retire, ...sans } = ARMURE;
    expect(parserSousCatalogue(schema, avec({ ...sans, rangDePort: 'souple' } as Entree), catalogueDuProcessus()).success).toBe(true);
  });

  it('la teinte d’un Groupe d’armure est une teinte d’objet de `materials.json` (#3456)', () => {
    refus(avec({ ...ARMURE, teinte: { id: 'acier' } }));
    refus(avec({ ...ARMURE, teinte: { id: 'inconnue' } }));
  });

  it.each([
    ['matiere', ARMURE, /« armure-de-fixture » \(kind « armour »\) exige « matiere »/],
    ['couche', ARMURE, /« armure-de-fixture » \(kind « armour »\) exige « couche »/],
  ])('un Groupe sans `%s` est refusé, nommément', (cle, entree, motif) => {
    const { [cle]: _retire, ...sans } = entree;
    expect(refus(avec(sans as Entree))).toMatch(motif);
  });

  it.each([
    ['couche', { ...ARME, couche: 90 }, 'armour'],
    ['seuil', { ...ARME, seuil: 90 }, 'armour'],
    ['matiere', { ...ARME, matiere: 'metal' }, 'armour'],
    ['teinte', { ...ARME, teinte: { id: 'aethyrique' } }, 'armour'],
    ['combat', { ...ARMURE, combat: 'melee' }, 'weapon'],
    ['poudre', { ...ARMURE, poudre: true }, 'weapon, ammo'],
  ])('`%s` hors de son `kind` est refusé', (cle, entree, porteurs) => {
    expect(refus(avec(entree))).toContain(`« ${cle} » n’appartient qu’au(x) cas kind « ${porteurs} »`);
  });

  it('une `couche` ou un `seuil` déjà porté par un autre Groupe d’armure est refusé', () => {
    const autre = { ...ARMURE, id: 'autre-armure-de-fixture', couche: 91 };
    expect(refus(avec(ARMURE, { ...autre, couche: 90 }))).toMatch(/« autre-armure-de-fixture » et « armure-de-fixture » portent le même couche 90/);
    expect(refus(avec({ ...ARMURE, seuil: 90 }, { ...autre, seuil: 90 }))).toMatch(/« autre-armure-de-fixture » et « armure-de-fixture » portent le même seuil 90/);
  });

  it('un palier de PA négatif est refusé', () => {
    expect(refus(avec({ ...ARMURE, seuil: -1 }))).toContain('le palier de PA d’un Groupe d’armure est ≥ 0');
  });

  it('sans Groupe d’armure au seuil 0, le document est refusé', () => {
    const doc = structuredClone(weaponGroups).map((g) => (g.seuil === 0 ? { ...g, seuil: 1 } : g));
    expect(refus(doc)).toMatch(/aucun Groupe d’armure au seuil 0/);
  });

});

/** AA 08 l.194 ; LDB 62 l.188-192 ; CRB 086 l.110 ; CRB 086 l.118 */
describe('weaponGroups.json — un Groupe d’arme manié aussi par la Spécialisation d’un autre Groupe d’arme', () => {
  it.each(['base', 'arc'])('le Groupe d’arme « %s » parse', (groupe) => {
    expect(parserSousCatalogue(schema, avec({ ...ARME, manieAussi: { [groupe]: {} } }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each([
    ['inventé', 'base-de-fantaisie', /« base-de-fantaisie » est hors de la sous-liste « weapon »/],
    ['d’armure', 'mailles', /« mailles » est hors de la sous-liste « weapon »/],
  ])('un Groupe %s est refusé, nommément', (_cas, groupe, motif) => {
    expect(refus(avec({ ...ARME, manieAussi: { [groupe]: {} } }))).toMatch(motif);
  });

  it('`manieAussi` hors d’un Groupe d’arme est refusé', () => {
    expect(refus(avec({ ...ARMURE, manieAussi: { base: {} } }))).toContain('« manieAussi » n’appartient qu’au(x) cas kind « weapon »');
  });
});

/** CRB 020 l.169 ; CRB 086 l.73-78 ; #6163 */
describe('weaponGroups.json — un Groupe d’arme lu comme un autre Groupe du même registre de combat', () => {
  const CIBLE: Entree = { ...ARME, id: 'cible-de-fixture' };
  const TIR: Entree = { ...ARME, id: 'tir-de-fixture', combat: 'distance' };
  const au5e = (id: string) => ({ variants: [{ when: { coeur: '5e' }, source: SOURCE, luComme: { id } }] });
  const sous = catalogueDeTest({ ...livreDe(catalogueDuProcessus()), 'weaponGroups.json': avec(CIBLE, TIR) as unknown as LivreDeTest['weaponGroups.json'] });
  const parse = (entree: Entree) => parserSousCatalogue(schema, avec(CIBLE, TIR, entree), sous);

  it('un Groupe d’arme lu comme un autre Groupe de son registre parse, en variante ou à la racine', () => {
    expect(parse({ ...ARME, ...au5e(CIBLE.id) }).success).toBe(true);
    expect(parse({ ...ARME, luComme: { id: CIBLE.id } }).success).toBe(true);
  });

  it.each([
    ['variante lue comme elle-même', { ...ARME, ...au5e(ARME.id) }, '« armes-de-fixture » se lit comme « armes-de-fixture » — un autre Groupe, du même registre de combat'],
    ['variante lue sous un autre registre', { ...ARME, ...au5e(TIR.id) }, '« armes-de-fixture » se lit comme « tir-de-fixture » — un autre Groupe, du même registre de combat'],
    ['racine lue comme elle-même', { ...ARME, luComme: { id: ARME.id } }, '« armes-de-fixture » se lit comme « armes-de-fixture » — un autre Groupe, du même registre de combat'],
    ['racine lue sous un autre registre', { ...ARME, luComme: { id: TIR.id } }, '« armes-de-fixture » se lit comme « tir-de-fixture » — un autre Groupe, du même registre de combat'],
    ['variante de lecture d’un Groupe d’armure', { ...ARMURE, ...au5e(CIBLE.id) }, 'seul un Groupe d’arme peut porter une variante de Qualités, de maniement ou de lecture'],
  ])('%s : refusée, nommément', (_cas, entree, motif) => {
    const r = parse(entree as Entree);
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toContain(motif);
  });
});
