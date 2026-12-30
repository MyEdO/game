/** #1595 — couverture des Tables d'effets (VDM 12 l.433 « 11+ »), patron `structureCriticals.test.ts`. */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../../validate';
import tablesServi from '../../../tables.json';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { versDisque } from '../../grammaire/prose';

/** La forme DISQUE : le module servi porte la prose matérialisée de ses adresses (`prose-source-plugin`). */
const tablesJson = versDisque(tablesServi);
const clone = () => structuredClone(tablesJson);

describe('tables.json — chaque table couvre son dé depuis 1', () => {
  it('le schéma accepte le document RÉEL', () => {
    expect(validateDataset('tables.json', tablesJson, catalogueDuProcessus())).toBeNull();
  });

  it('REFUSE une rangée du milieu sans plafond dans une table ouverte en haut', () => {
    const doc = clone();
    const ouverte = doc.find((t) => t.entries.some((r: { max: number | null }) => r.max === null));
    expect(ouverte, 'aucune table ouverte — la fixture ne mesure rien').toBeDefined();
    const rangee = ouverte!.entries[2];
    rangee.max = null;
    const nom = 'id' in rangee ? `« ${rangee.id} »` : 'n° 3';
    expect(validateDataset('tables.json', doc, catalogueDuProcessus())).toMatch(new RegExp(`${ouverte!.id} : .*la rangée ${nom} n'a pas de borne haute`));
  });

  it('REFUSE une table fermée qui ne couvre pas son dé', () => {
    const doc = clone();
    const fermee = doc.find((t) => t.die?.n === 1 && t.die.sides === 10 && t.entries.every((r) => r.max !== null))!;
    fermee.entries[fermee.entries.length - 1].max = 9;
    expect(validateDataset('tables.json', doc, catalogueDuProcessus())).toMatch(new RegExp(`${fermee.id} : .*s'arrête à 9 au lieu de 10`));
  });

  it('la couverture se mesure sur l’étendue du dé : un 2d10 se couvre de 2 à 20', () => {
    const doc = clone();
    const fermee = doc.find((t) => t.die?.n === 1 && t.die.sides === 10 && t.entries.every((r) => r.max !== null))!;
    fermee.die = { n: 2, sides: 10 };
    expect(validateDataset('tables.json', doc, catalogueDuProcessus())).toMatch(new RegExp(`${fermee.id} : les rangées ne couvrent pas le 2d10 d'un seul tenant`));
  });

  it('REFUSE un dé de tirage hors NdM', () => {
    const doc = clone();
    doc[0].die = { n: 0, sides: 10 };
    expect(validateDataset('tables.json', doc, catalogueDuProcessus())).toMatch(/Dé de tirage › nombre: Trop petit/);
  });

  it('REFUSE une rangée `defavorable` hors d’une table de rencontres', () => {
    const doc = clone();
    const autre = doc.find((t) => (t as { nature?: string }).nature !== 'rencontre')!;
    Object.assign(autre.entries[0], { defavorable: 'evitable' });
    expect(validateDataset('tables.json', doc, catalogueDuProcessus())).toMatch(new RegExp(autre.id));
  });
});
