/**
 * Garde-fou T0-b (#611) : toute créature qui porte une facette d'ACHAT (`purchase`) a un prix non nul,
 * des traits/optionnels tous résolvables — zéro id fantôme — et un id que le catalogue d'objets ne capte pas.
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { creatures, trappings, vehicles } from './index';
import monturesJson from './montures.json';
import { enTexte } from '../lib/enTexte';

const ACHETABLES = creatures.filter((c) => c.purchase);

/** Détecteur PUR : la garde et sa preuve par mutation portent sur la MÊME fonction. */
const idsCaptes = (ids: readonly string[], pris: readonly string[]) =>
  ids.filter((id) => new Set(pris).has(id));

describe('creatures achetables (T0-b, #611)', () => {
  it('au moins une créature porte purchase (la garde joue sur un ensemble non vide)', () => {
    expect(ACHETABLES.length).toBeGreaterThan(0);
  });

  it('aucune ne partage son id avec un trapping ou un véhicule', () => {
    // `catalogEntryOf` (engine/articles) résout un id trapping AVANT la créature, et le stock
    // jette toute ligne d'unité sans `unit` : un id partagé rend la facette purchase de la
    // créature illisible par le marché.
    const pris = [...trappings.map((t) => t.id), ...vehicles.map((v) => v.id)];
    expect(idsCaptes(ACHETABLES.map((c) => c.id), pris)).toEqual([]);
  });

  it('la garde de collision d\'id MORD sur un id capté par le catalogue d\'objets', () => {
    expect(idsCaptes(['bete-a-vendre', 'autre-bete'], ['epee', 'bete-a-vendre'])).toEqual(['bete-a-vendre']);
  });

  it('chacune porte un prix non nul', () => {
    for (const c of ACHETABLES) {
      const { price } = c.purchase!;
      expect(price.gold + price.silver + price.brass, `prix nul sur ${c.id}`).toBeGreaterThan(0);
    }
  });

  it('traits et optionnels résolvent tous à des ids réels de traits.json', () => {
    for (const c of ACHETABLES) {
      for (const t of c.traits) {
        expect(entreeDe('traits', t.id, catalogueDuProcessus()), `trait fantôme "${t.id}" sur ${c.id}`).toBeDefined();
      }
      for (const o of c.optionals) {
        if ('id' in o) {
          expect(entreeDe('traits', o.id, catalogueDuProcessus()), `optionnel fantôme "${o.id}" sur ${c.id}`).toBeDefined();
        }
      }
    }
  });

  it('aucun doublon d\'id parmi les créatures du bestiaire', () => {
    const ids = creatures.map((c) => c.id);
    const dups = [...new Set(ids.filter((i, idx) => ids.indexOf(i) !== idx))];
    expect(dups).toEqual([]);
  });
});

/** Deux entrées, un livre chacune (#673) : le chien du bestiaire
 *  (LDB 78 folio 315) et le chien de trait (EDOC 040 folio 22) sont deux profils distincts, comme
 *  `cheval` (LDB) / `cheval-de-guerre-leger` (EDOC). */
describe('chien LDB vs chien de trait EDOC (#673)', () => {
  const traitsDe = (id: string) =>
    entreeDe('creatures', id, catalogueDuProcessus())!.traits.map((t) => ('arg' in t && t.arg ? `${t.id}:${t.arg}` : 'value' in t && t.value !== undefined ? `${t.id}+${enTexte(t.value)}` : t.id));

  it('chien-de-trait porte le profil EDOC 041 l.9-14, champ par champ', () => {
    const c = entreeDe('creatures', 'chien-de-trait', catalogueDuProcessus())!;
    expect(c.char).toEqual({
      M: 4,
      'capacite-de-combat': 25,
      'capacite-de-tir': null,
      force: 20,
      endurance: 20,
      initiative: 35,
      agilite: 30,
      dexterite: null,
      intelligence: 15,
      'force-mentale': 10,
      sociabilite: 25,
      B: 7,
    });
    expect(traitsDe('chien-de-trait')).toEqual(['arme+5', 'dresse-dompte', 'dresse-trait', 'foulee', 'nerveux']);
    expect(c.optionals).toEqual([]);
    expect(c.source).toEqual({ book: 'ennemi-dans-l-ombre-compagnon', page: 22 });
    expect(c.purchase).toEqual({ price: { gold: 2, silver: 0, brass: 0 }, availability: 'rare' });
  });

  it('chien reste le profil LDB 78 folio 315, sans trait EDOC', () => {
    const c = entreeDe('creatures', 'chien', catalogueDuProcessus())!;
    expect(c.char.sociabilite).toBe(15);
    expect(c.char.B).toBe(5);
    expect(traitsDe('chien')).toEqual(['arme+5', 'bestial', 'foulee', 'nerveux', 'taille:petite', 'vision-nocturne']);
    expect(c.source).toEqual({ book: 'livre-de-base', page: 315 });
    expect(c.purchase).toEqual({ price: { gold: 2, silver: 0, brass: 0 }, availability: 'rare' });
  });

  it('la table de mouvement/charge (EDOC 041 folio 24) route vers le chien de trait, jamais le chien LDB', () => {
    const cibles = monturesJson.flatMap((e) => e.creatureIds);
    expect(cibles).toContain('chien-de-trait');
    expect(cibles).not.toContain('chien');
    expect(monturesJson.find((e) => e.id === 'chien')!.encPortee).toBe(8);
  });
});
