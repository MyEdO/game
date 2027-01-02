import { catalogueDuProcessus } from './catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { miscastTableId, miscastTableRows } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import { facesDuDe } from '../engine/tables';
import { effectTableDie } from './schemas/catalogue/effectTables';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import miscastJson from './miscast.json';
import type { DescRef } from './schemas/source/decoupe/bloc';
import { normText } from './schemas/source/decoupe/unites';

interface RangeeDeContrecoup { id: string; min?: number | null; max?: number | null; label: string; source: { book: string }; descRef?: DescRef; desc?: string }
interface TableDeContrecoup { id: string; entries: RangeeDeContrecoup[]; variants?: { when: { coeur: string }; entries: RangeeDeContrecoup[] }[] }

const cataloguePour = (vdm: boolean) => {
  const livre = livreDe(catalogueDuProcessus());
  return catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': vdm } });
};

describe('Tableaux des Incantations Imparfaites — `VDM 10 l.218-267`', () => {
  it('20 rangées par table, fourchettes contiguës de 01 à 00', () => {
    const cat = cataloguePour(true);
    for (const tableId of ['miscast-mineure-vdm', 'miscast-majeure-vdm']) {
      const rows = miscastTableRows(tableId, cat);
      expect(rows).toHaveLength(20);
      expect(rows[0].min).toBe(1);
      expect(rows[rows.length - 1].max).toBe(100);
      rows.forEach((r, i) => { if (i > 0) expect(r.min).toBe(rows[i - 1].max + 1); });
    }
  });

  /** Dé posé sur 88 : la rangée 86-90 de la table Mineure VDM (« Marqué par la Magie »). */
  it('option OFF : 88 tire « Double problème » (table du Livre de base)', () => {
    expect(tirerAuDe('mineure', 88, cataloguePour(false)).tirage.rangee).toEqual({ category: 'imparfaiteRows', id: 'mineure-double-probleme' });
  });

  it('option ON : 88 tire « Marqué par la Magie »', () => {
    expect(tirerAuDe('mineure', 88, cataloguePour(true), { domaine: 'feu' }).tirage.rangee).toEqual({ category: 'imparfaiteRows', id: 'mineure-vdm-marque-par-la-magie' });
  });

  it('option ON, lanceur d’un Domaine de Couleur : la rangée tire sur la table de MARQUES de SON Vent (VDM 10 l.239)', () => {
    const cat = cataloguePour(true);
    const domains = collectionDuCatalogue('domains', cat);
    for (const [d, arcaneMark] of domains.flatMap((x) => (x.tables?.arcaneMark ? [[x, x.tables.arcaneMark] as const] : []))) {
      const ops = tirerAuDe('mineure', 88, cat, { domaine: d.id }).ops;
      expect(ops, `${d.id} : aucune op de tirage`).toContainEqual({ op: 'rollTable', table: { id: arcaneMark }, memoriser: 'marque' });
      const marques = entreeDe('effectTables', arcaneMark, cat)!;
      expect(marques.entries).toHaveLength(facesDuDe(effectTableDie(arcaneMark, cat)));
    }
  });

  it('option ON, tradition sans table de Marques : nouveau lancer sur le Tableau Majeur (`VDM 10 l.239`)', () => {
    const vdm = cataloguePour(true);
    const domains = collectionDuCatalogue('domains', vdm).map((d) => d.id === 'feu' ? { ...d, tables: undefined } : d);
    const cat = catalogueDeTest({ ...livreDe(vdm), 'domains.json': domains });
    // Dé posé sur 88 : la rangée « Marqué par la Magie » n'applique rien et prescrit le lancer Majeur.
    const relance = {
      tirage: { gravite: 'mineure', jet: 88, rangee: { category: 'imparfaiteRows', id: 'mineure-vdm-marque-par-la-magie' } },
      ops: [], targetOps: [], relance: { gravite: 'majeure' },
    };
    expect(tirerAuDe('mineure', 88, cat, { domaine: 'feu' })).toEqual(relance);
    expect(tirerAuDe('mineure', 88, cat)).toEqual(relance);
  });

  it('option ON : AUCUN Domaine sans table de Marques ne reste sans conséquence', () => {
    const cat = cataloguePour(true);
    const sansMarque = collectionDuCatalogue('domains', cat).filter((d) => !d.tables?.arcaneMark);
    expect(sansMarque.length).toBeGreaterThan(0);
    for (const d of sansMarque) {
      const { tirage, relance } = tirerAuDe('mineure', 88, cat, { domaine: d.id });
      expect(tirage.rangee.id, d.id).toBe('mineure-vdm-marque-par-la-magie');
      expect(relance, d.id).toEqual({ gravite: 'majeure' });
    }
  });
});

describe('Tableaux des Incantations Imparfaites de la 5e — `CRB 070 l.161-209`', () => {
  const auCoeur = (coeur: Coeur, vdm = false) => catalogueDeTest({ ...livreDe(cataloguePour(vdm)), coeur });

  it('20 rangées par table, contiguës, ouvertes sous 05 et au-delà de 96', () => {
    for (const tableId of ['miscast-mineure-crb', 'miscast-majeure-crb']) {
      const rows = miscastTableRows(tableId, auCoeur('5e'));
      expect(rows.map((r) => [r.min, r.max]), tableId).toEqual(Array.from({ length: 20 }, (_, i) => [i ? i * 5 + 1 : -Infinity, i < 19 ? i * 5 + 5 : Infinity]));
    }
  });

  it('le cœur de la partie choisit la table, l’option de Vents de Magie ne vaut qu’à la 4e', () => {
    const lues = (coeur: Coeur, vdm: boolean) => (['mineure', 'majeure', 'colere'] as const).map((g) => miscastTableId(g, auCoeur(coeur, vdm)));
    expect(lues('4e', false)).toEqual(['miscast-mineure', 'miscast-majeure', 'miscast-colere']);
    expect(lues('4e', true)).toEqual(['miscast-mineure-vdm', 'miscast-majeure-vdm', 'miscast-colere']);
    for (const vdm of [false, true]) expect(lues('5e', vdm)).toEqual(['miscast-mineure-crb', 'miscast-majeure-crb', 'miscast-colere']);
  });
});

describe('la prose des rangées de contrecoup', () => {
  const rangees = (miscastJson as unknown as TableDeContrecoup[]).flatMap(({ id: table, entries, variants }) =>
    [{ entries, coeur: '4e' }, ...(variants ?? []).map((v) => ({ entries: v.entries, coeur: v.when.coeur }))].flatMap((jeu) => jeu.entries.map((e) => ({ table, coeur: jeu.coeur, ...e }))));

  it('chaque rangée adresse la cellule de SA plage, au livre qu’elle cite', () => {
    const sansProse = rangees.filter((r) => !r.descRef).map((r) => `${r.table}/${r.id} (${r.coeur})`);
    expect(sansProse).toEqual([]);
    const ailleurs = rangees.filter(({ min, max, source, descRef }) => {
      const [f] = descRef!.parts;
      const debut = f.kind === 'cellule' && /^\d+/.exec(f.row)?.[0];
      return descRef!.parts.length !== 1 || descRef!.book !== source.book || !debut || Number(debut) !== (min ?? max);
    });
    expect(ailleurs.map((r) => `${r.table}/${r.id}`)).toEqual([]);
  });

  it('la prose des tables françaises s’ouvre par le libellé de la rangée', () => {
    const francaises = rangees.filter((r) => entreeDe('books', r.source.book, catalogueDuProcessus())?.langue === 'VF');
    expect(francaises.length).toBeGreaterThan(0);
    const autres = francaises.filter((r) => !normText(r.desc ?? '').startsWith(normText(r.label)));
    expect(autres.map((r) => r.id)).toEqual([]);
  });
});
