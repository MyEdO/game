/** MDG 15 l.403-417 ; MSRC 13 l.69-78 */
import { describe, it, expect } from 'vitest';
import { rollSeasonalCargo, tableDesCargaisons } from '../engine/cargo';
import { auxDes, deFixe, deSelonLaPlage } from '../engine/dice.testkit';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { schema } from './schemas/defs/commerce/cargaisons-aleatoires';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

type Document = { voie: string; saison: string; entries: { id: string; min: number; max: number }[] };

function refus(saboter: (docs: Document[]) => void): string[] {
  const cat = catalogueDuProcessus();
  const docs = structuredClone(collectionDuCatalogue('cargaisonsAleatoires', cat));
  saboter(docs);
  const r = parserSousCatalogue(schema, docs, cat);
  return r.success ? [] : r.error.issues.map((i) => i.message);
}

const colonne = (docs: Document[], voie: string, saison: string) => docs.find((d) => d.voie === voie && d.saison === saison)!;

describe('cargaisons-aleatoires.json — les refus MORDENT et NOMMENT', () => {
  it('les tables du catalogue livré passent', () => {
    expect(refus(() => {})).toEqual([]);
  });

  it('un TROU dans une colonne est refusé en nommant le document et la rangée', () => {
    for (const voie of ['mer', 'terre']) {
      const messages = refus((docs) => {
        colonne(docs, voie, 'hiver').entries[0].min = 3;
      });
      expect(messages.length, `${voie} : un trou ouvert dans la colonne hiver n’a levé AUCUN refus.`).toBe(1);
      expect(messages[0]).toMatch(new RegExp(`cargaisons-aleatoires\\.json › cargaisons-${voie}-hiver : les rangées ne couvrent pas le 1d100 d'un seul tenant`));
    }
  });

  it('une rangée qui désigne une cargaison de l’AUTRE voie est refusée', () => {
    const messages = refus((docs) => {
      colonne(docs, 'mer', 'ete').entries[0].id = 'vivres';
    });
    expect(messages).toEqual([expect.stringMatching(/cargaisons-mer-ete : la rangée 1-9 \(vivres\) — « vivres » est hors de la sous-liste « mer »/)]);
  });

  it('une rangée qui désigne un MARQUEUR de colonne Production/Produits est refusée', () => {
    const messages = refus((docs) => {
      colonne(docs, 'terre', 'automne').entries[0].id = 'commerce-terre';
    });
    expect(messages).toEqual([expect.stringMatching(/cargaisons-terre-automne : la rangée 1-35 \(commerce-terre\) — « commerce-terre » ne porte aucun prix/)]);
  });

  it('une colonne tirée par DEUX documents est refusée', () => {
    const messages = refus((docs) => {
      colonne(docs, 'mer', 'automne').saison = 'printemps';
    });
    expect(messages.some((m) => /la colonne mer › printemps est déjà tirée par « cargaisons-mer-printemps »/.test(m)), messages.join('\n')).toBe(true);
  });
});

describe('cargaisons-aleatoires.json — tirage des colonnes du corpus', () => {
  it('chaque borne de chaque rangée rend sa cargaison', () => {
    const cat = catalogueDuProcessus();
    const tables = collectionDuCatalogue('cargaisonsAleatoires', cat);
    expect(tables.length).toBeGreaterThan(0);
    for (const table of tables) {
      const { voie, saison } = table;
      expect(tableDesCargaisons(voie, saison, cat).id).toBe(table.id);
      for (const rangée of table.entries) {
        expect(rollSeasonalCargo(voie, saison, auxDes(deFixe(rangée.min)), cat).id, `${table.id} › ${rangée.min}`).toBe(rangée.id);
        expect(rollSeasonalCargo(voie, saison, auxDes(deFixe(rangée.max)), cat).id, `${table.id} › ${rangée.max}`).toBe(rangée.id);
      }
    }
  });

  it('la plage du dé de chaque document finit sur sa face la plus haute', () => {
    const cat = catalogueDuProcessus();
    for (const table of collectionDuCatalogue('cargaisonsAleatoires', cat)) {
      const hautes: number[] = [];
      const rng = deSelonLaPlage((_min, max) => (hautes.push(max), max));
      rollSeasonalCargo(table.voie, table.saison, auxDes(rng), cat);
      expect(hautes, table.id).toEqual([facesDuDe(deDeLaTableTiree(table))]);
    }
  });
});
