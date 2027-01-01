/**
 * Les tables du jeu se rassemblent une fois, mais une table tirable dérivée d'une donnée éditable se
 * relit à chaque tirage (#1692, #2889 D10) : le conteneur est figé, jamais la donnée qu'il interroge.
 */
import { DATASET_FICHIER_DERIVE } from '../data/schemas/exposition-derivee';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { datasetArray, DATASET_KEYS, OBJECT_DATASET_KEYS, setDataset, setObjectDataset } from '../data/overrides';
import { makeRNG } from '../engine/dice';
import { rollTableStep } from './tableDEtape';
import { tablesDuJeu } from './tablesDuJeu';
import { tablesPosees } from './tablesPosees';

/** Réécrit chaque dataset à l'identique par son seam d'édition, la partie du banc recomposée sur lui
 *  (`recomposerSurLaBase`) : le contenu ne change pas, la version si. Rend le rang des `familles` dont la réécriture
 *  d'un dataset a fait relire les tables. */
function famillesRelues(familles: readonly (() => ReadonlyMap<string, unknown>)[]): ReadonlySet<number> {
  const relues = new Set<number>();
  const reecritures = [
    ...DATASET_KEYS.map((cle) => () => setDataset(cle, [...datasetArray(cle)] as never)),
    ...OBJECT_DATASET_KEYS.map((cle) => () => setObjectDataset(cle, Reflect.get(catalogueDuProcessus(), DATASET_FICHIER_DERIVE[cle]))),
  ];
  for (const reecrire of reecritures) {
    if (relues.size === familles.length) break;
    const avant = familles.map((lire) => lire());
    reecrire();
    banc.recomposerSurLaBase();
    familles.forEach((lire, rang) => { if (lire() !== avant[rang]) relues.add(rang); });
  }
  return relues;
}

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('tablesDuJeu — une donnée tirable éditée se relit au tirage suivant', () => {
  it('chaque famille de tables tirables relit au moins un dataset après son édition', () => {
    const familles = tablesDuJeu().famillesTirables.map((famille) => () => famille(banc.getState().catalogue));
    expect(familles.length, 'des familles sont déclarées').toBeGreaterThan(0);
    const relues = famillesRelues(familles);
    const figees = familles.flatMap((lire, rang) => (relues.has(rang) ? [] : [`famille n°${rang} (${[...lire().keys()].slice(0, 2).join(', ')})`]));
    expect(figees, 'une famille qui ne relit aucun dataset sert la donnée d’avant l’édition').toEqual([]);
  });

  it('chaque table tirable vient d’une seule famille : leur ordre ne décide de rien', () => {
    const ids = tablesDuJeu().famillesTirables.flatMap((famille) => [...famille(banc.getState().catalogue).keys()]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('fourchettes d’une table de rencontre éditées après le rassemblement : le même dé tire la ligne éditée, puis la livrée une fois restaurée', () => {
    expect(tablesPosees(), 'les tables posées sont celles du jeu, déjà rassemblées').toBe(tablesDuJeu());
    const { catalogue } = banc.getState();
    const tables = catalogue['tables.json']!;
    const document = garanti(tables.filter((t) => t.kind === 'tiree').find((t) => t.nature === 'rencontre' && t.die.n === 1), 'tables.json', 'table de rencontre');
    const faces = document.die.sides;
    const livrees = document.entries;
    const rangeeA = (jet: number, rangees: typeof livrees) => rangees.find((r) => jet >= (r.min ?? 0) && jet <= (r.max ?? 0))?.id;
    const tirer = () => rollTableStep({ tableId: document.id }, makeRNG(7));
    const avant = tirer();
    expect(avant.id, 'le tirage de référence lit la donnée livrée').toBe(rangeeA(avant.roll, livrees));

    // L'édition du Codex RENVERSE les fourchettes du dé : la face tirée désigne une autre rangée.
    const renversees = livrees.map((r) => ({ ...r, min: faces + 1 - (r.max ?? 0), max: faces + 1 - (r.min ?? 0) })).reverse();
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'tables.json': tables.map((t) => (t === document ? { ...document, entries: renversees } : t)),
    }));
    const edite = tirer();
    expect(edite.roll, 'même graine, même dé').toBe(avant.roll);
    expect(edite.id, 'la ligne tirée est celle que la donnée éditée met sur cette face').toBe(rangeeA(faces + 1 - avant.roll, livrees));

    banc.recomposer(catalogue);
    expect(tirer(), 'restaurée, la donnée livrée revient au même tirage').toEqual(avant);
  });
});

describe('tablesDuJeu — les tables assemblées sont gelées', () => {
  it('ni le conteneur ni aucune table ne se mute en place', () => {
    const tables = tablesDuJeu();
    expect(() => { (tables as { appliers: unknown }).appliers = {}; }, 'le conteneur').toThrow(TypeError);
    const mutables = Object.entries(tables)
      .filter(([, table]) => typeof table === 'object' && table !== null)
      .filter(([cle, table]) => {
        try {
          if (Array.isArray(table)) table.push(undefined);
          else (table as Record<string, unknown>)['sonde-mutation-en-place'] = undefined;
          return true;
        } catch (e) {
          expect(e, cle).toBeInstanceOf(TypeError);
          return false;
        }
      })
      .map(([cle]) => cle);
    expect(mutables, 'une table mutée en place changerait le jeu de tous les tests suivants').toEqual([]);
  });
});
