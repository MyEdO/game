/**
 * `refTypee` (#2820), sur le foyer de règle `foyerDeRegleSchema` : le `type` NOMME l'espace où l'id
 * résout, parmi un vocabulaire FERMÉ ; la référence est un objet strict `{ id, type }`.
 * `chute` vit dans `regles.json` ET `spells.json`, `exposition` dans `regles.json` seul. Une valeur hors des types
 * nomme la sous-liste d'un espace (#3116).
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { declarationDeRefTypee, refTypee } from './ref';
import { idsDeLaSousListe } from '../catalogue/ids';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { countSpecSchema } from './valeurs/incantation';
import { enumNomme } from './valeurs/enums';
import { foyerDeRegleSchema } from './valeurs/enjeu';
import { nommerNoeud } from './meta';
import { classeDeProduit } from './produits';
import { conceptDe } from './concepts';
import { descendre } from './descente';
import { dotationDePossessionSchema } from './reference';
import { parserSousCatalogue } from '../catalogue/references';

/** Les messages du refus, joints — `null` si la valeur passe. */
function refus(valeur: unknown): string | null {
  const r = parserSousCatalogue(foyerDeRegleSchema, valeur, catalogueDuProcessus());
  return r.success ? null : r.error.issues.map((i) => i.message).join(' | ');
}

describe('refTypee — l’id résout dans l’espace que son type nomme', () => {
  it('un id résout dans l’espace de SON type, quel que soit l’autre espace qui le porte aussi', () => {
    expect(refus({ id: 'chute', type: 'regle' })).toBeNull();
    expect(refus({ id: 'chute', type: 'spell' })).toBeNull();
  });

  it('un id absent de l’espace de son type est refusé, en nommant ce catalogue', () => {
    expect(refus({ id: 'exposition', type: 'skill' })).toContain('absent du catalogue des compétences (skills.json)');
    expect(refus({ id: 'zzz', type: 'regle' })).toContain('absent du catalogue des règles');
  });

  it('un type inconnu ou absent est refusé, en nommant les types admis', () => {
    expect(refus({ id: 'chute', type: 'creature' })).toContain('type de référence absent ou inconnu');
    expect(refus({ id: 'chute' })).toContain('type de référence absent ou inconnu');
  });

  it('la référence est un objet FERMÉ : ni clé en trop, ni id nu', () => {
    expect(refus({ id: 'chute', type: 'regle', x: 1 })).toContain('Clé non reconnue');
    expect(refus('chute')).not.toBeNull();
  });

  it('le nœud déclare EXACTEMENT les types admis du foyer de règle', () => {
    expect(declarationDeRefTypee(foyerDeRegleSchema)?.types).toEqual([
      'regle', 'skill', 'talent', 'etat', 'quality', 'characteristic', 'spell', 'psychology', 'symptome', 'navalTrait',
    ]);
  });
});

describe('refTypee — une valeur hors des types nomme la sous-liste d’un espace (#3116)', () => {
  const habille = refTypee(enumNomme({ trapping: 'Objet', tenue: 'Tenue' }), { tenue: { type: 'gardeRobe', sousListe: 'tenue' } });
  const [tenue] = idsDeLaSousListe('gardeRobe', 'tenue', catalogueDuProcessus());
  const [piece] = idsDeLaSousListe('gardeRobe', 'piece', catalogueDuProcessus());

  it('l’id d’une branche de sous-liste résout dans cette sous-liste, et elle seule', () => {
    expect(parserSousCatalogue(habille, { id: tenue, type: 'tenue' }, catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(habille, { id: piece, type: 'tenue' }, catalogueDuProcessus());
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' | ')).toContain(`« ${piece} » est hors de la sous-liste « tenue »`);
  });

  it('le refus d’un type inconnu nomme la sous-liste de chaque valeur qui en nomme une', () => {
    const r = habille.safeParse({ id: tenue, type: 'prop' });
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join(' | ')).toContain('« tenue » (garde-robe, sous-liste « tenue »)');
  });

  it('la déclaration porte le couple (type, sous-liste) que nomme chaque valeur', () => {
    const { branches } = declarationDeRefTypee(habille)!;
    expect(branches.tenue).toMatchObject({ type: 'gardeRobe', sousListe: 'tenue' });
    expect(branches.trapping).toMatchObject({ type: 'trapping' });
    expect(branches.trapping.sousListe).toBeUndefined();
  });

  it('une valeur qui n’est ni un type ni une sous-liste nommée lève à la construction', () => {
    expect(() => refTypee(z.enum(['zzz']) as unknown as z.ZodEnum<{ skill: 'skill' }>)).toThrow(/« zzz » n'est ni un type de la grammaire/);
  });
});

describe('refTypee — `extra` compose les champs du porteur dans chaque branche (#3012)', () => {
  /** Les produits de fabrique que rencontre la descente de `noeud`, avec leur concept. */
  const produits = (noeud: unknown): string[] => {
    const vus: string[] = [];
    descendre([noeud], ({ noeud: n }) => {
      const p = classeDeProduit(n);
      if (!p) return;
      vus.push(`${p.fabrique}:${p.role}:${Object.keys(p.clesDExtra).sort().join(',')} ${conceptDe(n)}`);
      return 'elaguer';
    });
    return vus;
  };

  it('sans `extra`, la branche est un produit nu ; avec, elle porte ses clés, son concept compris', () => {
    const nue = refTypee(enumNomme({ creature: 'Créature', vehicle: 'Véhicule' }));
    expect(parserSousCatalogue(nue, { id: 'mule', type: 'creature', count: { fixed: 1 } }, catalogueDuProcessus()).success).toBe(false);
    const avec = refTypee(enumNomme({ creature: 'Créature' }), {}, { count: nommerNoeud(countSpecSchema.optional(), { nom: 'nombre' }) });
    expect(parserSousCatalogue(avec, { id: 'mule', type: 'creature', count: { fixed: 2 } }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(avec, { id: 'mule', type: 'creature', x: 1 }, catalogueDuProcessus()).success).toBe(false);
  });

  it('la dotation de possession : chaque branche est la classe `objetDeRef:refTypee:{count,label}`, posée `dotation`', () => {
    expect(declarationDeRefTypee(dotationDePossessionSchema)?.types).toEqual(['creature', 'vehicle', 'engin']);
    expect(produits(dotationDePossessionSchema)).toEqual(['objetDeRef:refTypee:count,label dotation', 'objetDeRef:refTypee:count,label dotation', 'objetDeRef:refTypee:count,label dotation']);
  });

  it('l’id résout dans le catalogue de son type : une mule n’est pas un véhicule', () => {
    expect(parserSousCatalogue(dotationDePossessionSchema, { id: 'mule', type: 'creature', label: 'Grisette' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(dotationDePossessionSchema, { id: 'mule', type: 'vehicle' }, catalogueDuProcessus()).success).toBe(false);
    expect(dotationDePossessionSchema.safeParse({ creatureId: 'mule' }).success).toBe(false);
  });

  it('un engin résout dans le catalogue des engins de siège : ni un objet de sac, ni un véhicule (#4143)', () => {
    expect(parserSousCatalogue(dotationDePossessionSchema, { id: 'canon-petit', type: 'engin' }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(dotationDePossessionSchema, { id: 'cape', type: 'engin' }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(dotationDePossessionSchema, { id: 'chariot-leger', type: 'engin' }, catalogueDuProcessus()).success).toBe(false);
  });
});
