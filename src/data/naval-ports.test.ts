/**
 * `naval-ports.json` — Index des ports de la Mer des Griffes (#217, MDG 81 l.132-195) et de Lustrie (#6499, Lustria 86 l.56-62). Catalogue
 * chargé par référence (`MapPlace.port.navalPort`, `noyau/worldMap.ts`).
 */
import { marchandisesDe } from '../engine/cargo.testkit';
import { describe, it, expect } from 'vitest';
import { navalPorts } from './index';
import { schema as navalPortsSchema } from './schemas/defs/mer/naval-ports';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';

describe('naval-ports.json — catalogue de l’Index des ports (#217)', () => {
  it('charge et porte au moins les entrées connues', () => {
    expect(navalPorts.length).toBeGreaterThan(0);
    expect(entreeDe('navalPorts', 'salzenmund', catalogueDuProcessus())).toBeTruthy();
    expect(entreeDe('navalPorts', 'erengrad', catalogueDuProcessus())).toBeTruthy();
  });

  it('ids uniques', () => {
    const ids = navalPorts.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('chaque id de production/surplus/demande résout dans la voie maritime du catalogue (cargoes.json)', () => {
    // MDG 81 l.7, l.15, l.132-195
    const cat = catalogueDuProcessus();
    const cargoIds = new Set<string>(marchandisesDe('mer', cat).map((c) => c.id));
    const columnIds = new Set<string>(collectionDuCatalogue('cargoes', cat).filter((c) => c.voie === 'mer').map((c) => c.id));
    for (const p of navalPorts) {
      for (const id of p.production ?? []) {
        expect(columnIds.has(id), `${p.id} : production id inconnu "${id}"`).toBe(true);
      }
      for (const id of Object.keys(p.surplus ?? {})) {
        expect(cargoIds.has(id), `${p.id} : surplus id inconnu "${id}"`).toBe(true);
      }
      for (const id of Object.keys(p.demande ?? {})) {
        expect(cargoIds.has(id), `${p.id} : demande id inconnu "${id}"`).toBe(true);
      }
    }
  });

  it('le dirigeant est dans une rangée de tableau du livre : entier d’un livre en VF, son nom propre d’un livre en VO (MDG 81 l.132-195 ; Lustria 86 l.56-62)', () => {
    const cat = catalogueDuProcessus();
    const plat = (s: string) => s.replace(/<br>|\s+/g, ' ').replace(/’/g, "'");
    const absents = violationsDuLecteur((lecteur) => {
      const rangees = new Map([...new Set(navalPorts.map((p) => p.source.book))].map((livre) =>
        [livre, lecteur.textes(livre).flatMap((x) => x.texte.split('\n')).filter((l) => l.startsWith('|')).map(plat)]));
      return navalPorts.flatMap(({ id, dirigeant, source: { book } }) => {
        if (!dirigeant) return [];
        const attendu = plat(entreeDe('books', book, cat)?.langue === 'VO' ? dirigeant.split(' ').slice(-2).join(' ') : dirigeant);
        return rangees.get(book)!.some((l) => l.includes(attendu)) ? [] : [`${id} : « ${attendu} » absent de ${book}`];
      });
    });
    expect(absents).toEqual([]);
  });

  it('Salzenmund : Taille 4, Richesse 4, Surplus produits-de-luxe +1, Demande armes+céréales +1 (MDG 81 l.143, folio 138)', () => {
    const salzenmund = entreeDe('navalPorts', 'salzenmund', catalogueDuProcessus())!;
    expect(salzenmund.taille).toBe(4);
    expect(salzenmund.richesse).toBe(4);
    expect(salzenmund.surplus).toEqual({ 'produits-de-luxe-mer': 1 });
    expect(salzenmund.demande).toEqual({ armes: 1, cereales: 1 });
  });

  it('Erengrad : Taille 4, Richesse 4, Surplus pièces-détachées-de-navire +1, Demande laine +1 (MDG 81 l.152, folio 138)', () => {
    const erengrad = entreeDe('navalPorts', 'erengrad', catalogueDuProcessus())!;
    expect(erengrad.taille).toBe(4);
    expect(erengrad.richesse).toBe(4);
    expect(erengrad.surplus).toEqual({ 'pieces-detachees-de-navire': 1 });
    expect(erengrad.demande).toEqual({ 'laine-mer': 1 });
  });

  it('Marienburg : Surplus pièces-détachées-de-navire +1, Demande armes/bois/métaux/produits-de-luxe +1 (MDG 81 l.138, folio 138)', () => {
    const marienburg = entreeDe('navalPorts', 'marienburg', catalogueDuProcessus())!;
    expect(marienburg.surplus).toEqual({ 'pieces-detachees-de-navire': 1 });
    expect(marienburg.demande).toEqual({ armes: 1, 'bois-mer': 1, metaux: 1, 'produits-de-luxe-mer': 1 });
  });

  it('Norden : Surplus poisson-salé +1, Demande armes +2/bois/métaux/pièces-détachées-de-navire +1 (MDG 81 l.147, folio 138)', () => {
    const norden = entreeDe('navalPorts', 'norden', catalogueDuProcessus())!;
    expect(norden.surplus).toEqual({ 'poisson-sale': 1 });
    expect(norden.demande).toEqual({ armes: 2, 'bois-mer': 1, metaux: 1, 'pieces-detachees-de-navire': 1 });
  });

  it('Kirkjugarður Langskipa : production armes/produits-de-luxe, sans surplus ni demande (MDG 81 l.158, folio 138)', () => {
    const kirkjugardur = entreeDe('navalPorts', 'kirkjugardur-langskipa', catalogueDuProcessus())!;
    expect(kirkjugardur.production).toEqual(['armes', 'produits-de-luxe-mer']);
    expect(kirkjugardur.surplus).toBeUndefined();
    expect(kirkjugardur.demande).toBeUndefined();
  });

  it('Fjirgard : production produits-de-luxe, Demande armes +1, sans surplus (MDG 81 l.163, folio 138)', () => {
    const fjirgard = entreeDe('navalPorts', 'fjirgard', catalogueDuProcessus())!;
    expect(fjirgard.production).toEqual(['produits-de-luxe-mer']);
    expect(fjirgard.surplus).toBeUndefined();
    expect(fjirgard.demande).toEqual({ armes: 1 });
  });

  it('Marienburg et Lothern : cosmopolite (MDG 81 l.37-43) ; les autres ports commerce ordinaires ne le sont pas', () => {
    expect(entreeDe('navalPorts', 'marienburg', catalogueDuProcessus())!.cosmopolite).toBe(true);
    expect(entreeDe('navalPorts', 'lothern', catalogueDuProcessus())!.cosmopolite).toBe(true);
    expect(entreeDe('navalPorts', 'altdorf-port', catalogueDuProcessus())!.cosmopolite).toBeFalsy();
  });

  it('le gazetteer de Lustrie complète Skeggi et donne les quatre autres ports du Nouveau Monde (Lustria 86 l.56-62)', () => {
    const ports = navalPorts.filter((p) => p.region === 'Lustrie');
    const lus = ports.map((p) => [p.id, p.taille, p.richesse, p.production, p.demande]);
    expect(lus).toHaveLength(5);
    expect(lus).toEqual(expect.arrayContaining([
      ['skeggi', 2, 3, ['bois-mer', 'produits-de-luxe-mer', 'commerce-mer'], { armes: 1, cereales: 1 }],
      ['citadelle-du-crepuscule', 2, 2, ['pieces-detachees-de-navire', 'commerce-mer'], { 'bois-mer': 1 }],
      ['port-reaver', 2, 2, ['produits-de-luxe-mer', 'bois-mer'], { armes: 1, 'pieces-detachees-de-navire': 1 }],
      ['swamp-town', 1, 1, ['produits-de-luxe-mer', 'bois-mer'], { cereales: 1 }],
      ['santa-magritta', 2, 2, ['bois-mer', 'commerce-mer'], { armes: 1, cereales: 1 }],
    ]));
    for (const p of ports) {
      expect(p.surplus).toBeUndefined();
      expect(p.dirigeant).toBeTruthy();
      expect([p.source, ...(p.alsoIn ?? [])]).toContainEqual(expect.objectContaining({ book: 'lustria', page: 211 }));
    }
  });

  it('le dirigeant est celui de l’Index français, dans les mots du livre (#7068)', () => {
    const BOOK = 'mer-des-griffes';
    const absents = violationsDuLecteur((lecteur) => {
      const lignes = lecteur.textes(BOOK).flatMap(({ texte }) => texte.split('\n'));
      const index = lignes.slice(lignes.findIndex((l) => l.includes('INDEX DES PORTS SUR LE POURTOUR'))).filter((l) => l.startsWith('|')).map((l) => l.split('|')[3]?.replace(/<br>/g, ' ').trim());
      const colonne = index.join(' ').replace(/\s+/g, ' ');
      return navalPorts.filter((p) => p.source.book === BOOK && !colonne.includes(p.dirigeant ?? '')).map((p) => [p.id, p.dirigeant]);
    }, { cites: [{ book: BOOK }] });
    expect(absents).toEqual([]);
  });

  it('chaque entrée cite son index, Skeggi garde son ancre dans la Mer des Griffes', () => {
    for (const p of navalPorts) {
      expect(p.source.book).toBe(p.region === 'Lustrie' && p.id !== 'skeggi' ? 'lustria' : 'mer-des-griffes');
      expect(typeof p.source.page).toBe('number');
    }
  });
});

describe('naval-ports.json — chantier naval spécialisé (#4052, MDG 56 l.37)', () => {
  it('le champ exige une citation : un simple booléen est refusé', () => {
    const { desc: _desc, ...salzenmund } = entreeDe('navalPorts', 'salzenmund', catalogueDuProcessus())!;
    expect(parserSousCatalogue(navalPortsSchema, [{ ...salzenmund, chantierNavalSpecialise: { book: 'mer-des-griffes', page: 24, note: 'MDG 16 l.53' } }], catalogueDuProcessus()).error).toBeUndefined();
    expect(parserSousCatalogue(navalPortsSchema, [{ ...salzenmund, chantierNavalSpecialise: true }], catalogueDuProcessus()).error?.issues.map((i) => i.path)).toEqual([[0, 'chantierNavalSpecialise']]);
  });
});
