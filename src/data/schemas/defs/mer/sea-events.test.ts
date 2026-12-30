/** #1595 — couverture des Événements de bord (MDG 79 l.56, l.95), du Voyage rapide (MDG 78 l.33, l.37) et des
 *  Événements d’escale (MDG 79 l.54-95, l.164), patron `structureCriticals.test.ts`. */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../../validate';
import { versDisque } from '../../grammaire/prose';
import { seaEvents } from '../../../index';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

const clone = () => versDisque(seaEvents);

describe('sea-events.json — les tables ouvertes couvrent leur jet d’un seul tenant', () => {
  it('le schéma accepte le document RÉEL', () => {
    expect(validateDataset('sea-events.json', clone(), catalogueDuProcessus())).toBeNull();
  });

  it('REFUSE un Événement de bord du milieu sans plafond', () => {
    const trouee = clone();
    const milieu = trouee.boardEvents.entries[10];
    milieu.max = null;
    expect(validateDataset('sea-events.json', trouee, catalogueDuProcessus())).toMatch(new RegExp(`boardEvents\\.entries : .*la bande « ${milieu.id} » n'a pas de borne haute`));
  });

  it('REFUSE un palier du Voyage rapide du milieu sans plancher', () => {
    const trouee = clone();
    trouee.fastVoyage.entries[2].min = null;
    expect(validateDataset('sea-events.json', trouee, catalogueDuProcessus())).toMatch(/fastVoyage\.entries : les bandes ne couvrent pas le 1d10 du Voyage rapide/);
  });

  it('REFUSE un trou dans les Événements d’escale (2d10 ± 1, MDG 79 l.50 : 1..21)', () => {
    const trouee = clone();
    const bande = trouee.portEvents.entries[3];
    bande.max = (bande.max as number) - 1;
    expect(validateDataset('sea-events.json', trouee, catalogueDuProcessus())).toMatch(/portEvents\.entries : les bandes ne couvrent pas le 2d10 de l'escale/);
  });

  it('le domaine de l’escale suit le dé de sa table : sous un d20, la table devrait partir de 0', () => {
    const autreDe = clone();
    autreDe.portEvents.die = { n: 1, sides: 20 };
    expect(validateDataset('sea-events.json', autreDe, catalogueDuProcessus())).toMatch(/portEvents\.entries : les bandes ne couvrent pas le 1d20 de l'escale.*commence à 1 au lieu de 0/);
  });

  it('REFUSE une table d’escale qui s’arrête avant 21', () => {
    const courte = clone();
    courte.portEvents.entries.pop();
    expect(validateDataset('sea-events.json', courte, catalogueDuProcessus())).toMatch(/portEvents\.entries : .*s'arrête à 20 au lieu de 21/);
  });

  it('les dés de chaque événement sont ceux de sa rangée au livre', () => {
    const doc = clone();
    const nombres = (rangee: string) => rangee.replace(/–/g, '-').match(/-?\d+/g)!.map(Number).sort((a, b) => a - b);
    for (const { id, min, max, descRef } of [...doc.boardEvents.entries, ...doc.portEvents.entries]) {
      const cellule = descRef!.parts[0];
      expect.assert(cellule.kind === 'cellule', id);
      const bornes = [min, max].filter((b) => b !== null && b !== undefined);
      expect([...new Set(bornes)], id).toEqual([...new Set(nombres(cellule.row))]);
    }
  });
});
