import { describe, it, expect } from 'vitest';
import { qualities, trappings, type TrappingData } from './index';
import type { DescRef } from './schemas/grammaire/valeurs/prose';
import { paDeLaPiece } from '../engine/pieceDArmure';

const TRAPPINGS = trappings;
const byId = (id: string): TrappingData => {
  const e = TRAPPINGS.find((t) => t.id === id);
  if (!e) throw new Error(`trapping introuvable : ${id}`);
  return e;
};
const partsDe = (t: TrappingData) => t.qualities.map((q) => qualities.find((x) => x.id === q.id)?.malediction).filter((p) => p !== undefined);

describe('objets maudits : le Bienfait et le Méfait vivent dans les Qualités (VDM 78 l.3-139)', () => {
  const MAUDITS = TRAPPINGS.filter((t) => t.qualities.some((q) => q.id === 'maudit'));

  it('chacun des onze porte un Méfait et un Bienfait, hors la fibule sans Bienfait (VDM 78 l.87)', () => {
    expect(MAUDITS).toHaveLength(11);
    expect(MAUDITS.filter((t) => !partsDe(t).includes('mefait')).map((t) => t.id)).toEqual([]);
    expect(MAUDITS.filter((t) => !partsDe(t).includes('bienfait')).map((t) => t.id)).toEqual(['fibule-d-attraction-non-souhaitee']);
  });

  it('aucun ne double une Qualité d’un passif ou d’un effet en propre', () => {
    expect(MAUDITS.filter((t) => t.passive || t.onHitEffects).map((t) => t.id)).toEqual([]);
  });

  it('l’adresse maudite suit l’Indice du livre (VDM 78 l.23, VDM 78 l.52, VDM 78 l.60, VDM 78 l.70, VDM 78 l.97, VDM 78 l.117)', () => {
    expect(Object.fromEntries(MAUDITS.flatMap((t) => t.qualities.flatMap((q) => (q.id === 'adresse-maudite' ? [[t.id, q.value]] : []))))).toEqual({
      'arc-d-empathie-sanglante': 20, 'dague-voleuse-de-chance': 20, 'dechireur-de-sociabilite': 30, 'epee-de-retenue': 20,
      'fleau-d-attention-non-sollicitee': 10, 'pistolet-de-solitude-involontaire': 20,
    });
  });
});

/**
 * Contrat POSITIF, généralisé à tout le dataset : une armure qui annonce un nombre de PA dans
 * sa PROPRE `desc` doit annoncer le même nombre que son champ `pa` déclaré. Sans ce garde-fou,
 * une transcription fautive (le cas #850 : `pa: 2` contre une desc qui dit « 3 PA ») n'est
 * détectée par aucune autre garde du dataset.
 */
describe('armures — le PA annoncé dans la desc concorde avec le champ `pa` déclaré', () => {
  const PA_MENTION = /(\d+)\s*(?:Points? d['’]Armure|PA\b)/gi;

  const armures = TRAPPINGS.filter(
    (t): t is TrappingData & { pa: number; desc: string } =>
      t.categorie === 'armor' && typeof t.pa === 'number' && typeof t.desc === 'string',
  );

  // NON-VACUITÉ : les `it()` ci-dessous ne naissent que des armures dont la desc ANNONCE un PA — sans
  // ce gel, un filtre qui ne sélectionne plus rien (renommage de champ, valeur déplacée) rendrait la
  // garde VERTE et MUETTE. Population mesurée le 2026-12-24 : 16 armures pourvues d'un `pa` numérique et
  // d'une `desc`, dont 2 annoncent un PA en toutes lettres. Égalité STRICTE : tout retrait se motive ici.
  it('la population sous garde est celle mesurée (16 armures ; le filtre ne s’est pas vidé)', () => {
    expect(armures.length).toBe(16);
    expect(armures.filter((t) => [...t.desc.matchAll(new RegExp(PA_MENTION.source, 'gi'))].length > 0).map((t) => t.id))
      .toEqual(['cotte-de-mailles-de-bravoure-usurpee', 'plateloup']);
  });

  for (const t of armures) {
    const annonces = [...t.desc.matchAll(PA_MENTION)].map((m) => Number(m[1]));
    if (annonces.length === 0) continue;
    const pa = paDeLaPiece({ ...t, kind: 'armor' } as never);
    it(`${t.id} : desc annonce ${[...new Set(annonces)].join('/')} PA, la pièce en donne ${pa}`, () => {
      expect(annonces.every((n) => n === pa)).toBe(true);
    });
  }
});

describe('pierres de pouvoir — desc VERBATIM et bonus non posé (VDM 77 l.11-29)', () => {
  const PIERRES: [string, string, string][] = [
    ['saphir-veritable', 'Azyr', 'Céleste'],
    ['mortegemme', 'Shyish', 'Améthyste'],
    ['ambrespectre', 'Ghur', 'Ambre'],
    ['luminante', 'Hysh', 'Lumière'],
    ['rubis-igne', 'Aqshy', 'Flamboyant'],
    ['pierre-d-or', 'Chamon', 'Doré'],
    ['cristal-de-brume', 'Ulgu', 'Gris'],
    ['vitaellum', 'Ghyran', 'Jade'],
  ];

  it('chaque pierre adresse UN passage du livre cité (règle 5 : la prose vit au livre)', () => {
    const pierres = PIERRES.map(([id]) => byId(id) as TrappingData & { descRef?: DescRef });
    expect(pierres.filter((p) => p.descRef?.book !== p.source.book || p.descRef.parts.length !== 1).map((p) => p.id)).toEqual([]);
  });

  for (const [id, vent, college] of PIERRES) {
    it(`${id} : desc porte la table des 8 Vents (Vent ${vent} / Collège ${college})`, () => {
      const p = byId(id);
      const desc = p.desc ?? '';
      for (const [, v, c] of PIERRES) {
        expect(desc).toContain(v);
        expect(desc).toContain(c);
      }
      expect(desc).toContain(vent);
      expect(desc).toContain(college);
      expect(p.alsoIn).toBeUndefined();
    });

    it(`${id} : aucun \`consumable\` — le +3 DR ne vaut que pour « un Sort d'une couleur associée » (VDM 77 l.26)`, () => {
      const p = byId(id);
      expect(p.consumable).toBeUndefined();
      expect(p.consumableDuration).toBeUndefined();
      expect(p.passive ?? []).toEqual([]);
    });
  }
});
