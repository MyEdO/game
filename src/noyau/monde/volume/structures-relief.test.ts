import { tableTotale } from '../../../lib/tableTotale';
import { describe, expect, it } from 'vitest';
import { wallPartDepthM, wallPartRelief, type WallPartRelief } from './structures';
import { WALL_PARTS, type WallPart } from '../../../data/schemas/structureAppearance.types';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../../../data/schemas/datasets';
import { structureAppearance } from './structures';
import { FASCIA_THICK_M, roofFasciaThickM, roofMaterial } from './matieres';
import { RELIEF_PART_KEYS, schema } from '../../../data/schemas/defs/structureAppearance';
import { parserSousCatalogue } from '../../../data/schemas/catalogue/references';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';

type StructureAppearanceDef = EntreeVivante<Catalogue['structureAppearance.json'][number]>;

const cat = catalogueDeTest({
  'structureAppearance.json': [
    { type: 'structureAppearance', id: 'plain', label: 'Mur de test', kit: 'colombage', face: '#111111', post: '#222222' },
  ],
  'materials.json': [
    { type: 'materials', id: 'couverture-du-banc', label: 'Couverture du banc', domain: 'roof' },
  ],
});

/** CALIBRAGE épinglé du relief mince (#1176) — ce test garde les VALEURS, jamais la topologie :
 *  les comptes de triangles et de paires coplanaires (`worldTris.test.ts`) sont insensibles à une
 *  profondeur (une boîte reste une boîte), et laissaient donc passer une saillie ramenée à 2 cm. Toucher
 *  une profondeur, c'est toucher ce tableau — la justification voyage dans le même diff. Le calibrage
 *  lui-même (pourquoi 0,26 m) vit au commentaire de `wallPartRelief`, avec la table des biais mesurés. */
const CALIBRAGE: Record<WallPart, WallPartRelief> = {
  face: { famille: 'matiere' },
  poteau: { famille: 'matiere' },
  couronnement: { famille: 'matiere' },
  parapet: { famille: 'matiere' },
  arase: { famille: 'matiere' },
  merlon: { famille: 'matiere' },
  jambage: { famille: 'matiere' },
  joint: { famille: 'matiere' },
  panneau: { famille: 'saillie', jutM: 0.26 },
  plinthe: { famille: 'saillie', jutM: 0.26 },
  bande: { famille: 'saillie', jutM: 0.26 },
  moulure: { famille: 'saillie', jutM: 0.28 },
  chambranle: { famille: 'saillie', jutM: 0.28 },
  vantail: { famille: 'traversant', thickM: 0.17 },
  linteau: { famille: 'traversant', thickM: 0.17 },
  seuil: { famille: 'traversant', thickM: 0.17 },
  'vantail-planche': { famille: 'traversant', thickM: 0.21 },
  poignee: { famille: 'traversant', thickM: 0.28 },
  meneau: { famille: 'traversant', thickM: 0.12 },
  'herse-barreau': { famille: 'traversant', thickM: 0.1 },
  'herse-traverse': { famille: 'traversant', thickM: 0.13 },
  gravats: { famille: 'traversant', thickM: 0.6 },
  'gravats-tas': { famille: 'traversant', thickM: 0.8 },
  vitre: { famille: 'traversant', thickM: 0 },
};

/** Épaisseur (m) d'une partie traversante du catalogue. */
function thickDe(part: WallPart): number {
  const r = wallPartRelief(part);
  expect(r.famille).toBe('traversant');
  return r.famille === 'traversant' ? r.thickM : NaN;
}

describe('RELIEF MINCE — le CALIBRAGE des profondeurs, épinglé valeur par valeur', () => {
  it('les 24 parties de mur portent EXACTEMENT les profondeurs du catalogue', () => {
    expect(WALL_PARTS.length).toBe(24);
    expect(tableTotale(WALL_PARTS, (p) => wallPartRelief(p))).toEqual(CALIBRAGE);
  });

  it('la planche de rive d’un toit suit le même calibrage que les saillies de mur', () => {
    expect(FASCIA_THICK_M).toBe(0.26);
    const juts = WALL_PARTS.map(wallPartRelief).filter((r) => r.famille === 'saillie').map((r) => r.jutM);
    expect(Math.min(...juts)).toBe(0.26);
    expect(FASCIA_THICK_M).toBeGreaterThanOrEqual(Math.min(...juts));
  });

  it('porte FERMÉE : vantail < joints de planches < bouton (le bouton traverse et saille des deux côtés)', () => {
    expect(thickDe('vantail')).toBeLessThan(thickDe('vantail-planche'));
    expect(thickDe('vantail-planche')).toBeLessThan(thickDe('poignee'));
    // Le vantail bouche l'ouverture : même épaisseur que le linteau qui la coiffe, il l'affleure.
    expect(thickDe('vantail')).toBe(thickDe('linteau'));
  });

  it('une partie de mur INCONNUE lève en se NOMMANT (jamais un TypeError au milieu de la géométrie)', () => {
    expect(() => wallPartRelief('zzz' as WallPart)).toThrowError(/partie de mur inconnue : zzz/);
    expect(() => wallPartDepthM({} as StructureAppearanceDef, 'zzz' as WallPart, 0.168)).toThrowError(/inconnue/);
  });
});

describe('RELIEF ÉDITABLE — la surcharge par apparence (et par matériau de toit) MORD', () => {
  const wallM = 0.168;
  const plain = structureAppearance('plain', cat);

  it('`relief.jut` remplace la saillie par défaut d’une partie POSÉE (épaisseur = mur + 2 × saillie)', () => {
    expect(wallPartDepthM(plain, 'moulure', wallM)).toBeCloseTo(wallM + 2 * 0.28, 12);
    const surchargee: StructureAppearanceDef = { ...plain, relief: { jut: { moulure: 0.05 } } };
    expect(wallPartDepthM(surchargee, 'moulure', wallM)).toBeCloseTo(wallM + 2 * 0.05, 12);
    // …et SEULE la partie surchargée bouge : les voisines gardent le défaut du catalogue.
    expect(wallPartDepthM(surchargee, 'panneau', wallM)).toBeCloseTo(wallM + 2 * 0.26, 12);
  });

  it('`relief.thick` remplace l’épaisseur d’une partie TRAVERSANTE', () => {
    expect(wallPartDepthM(plain, 'gravats', wallM)).toBeCloseTo(0.6, 12);
    const surchargee: StructureAppearanceDef = { ...plain, relief: { thick: { gravats: 1.4 } } };
    expect(wallPartDepthM(surchargee, 'gravats', wallM)).toBeCloseTo(1.4, 12);
    expect(wallPartDepthM(surchargee, 'gravats-tas', wallM)).toBeCloseTo(0.8, 12);
  });


  it('`fasciaThickM` d’un matériau de toit remplace l’épaisseur par défaut de la planche de rive', () => {
    const tuile = roofMaterial('couverture-du-banc', cat);
    expect(tuile.fasciaThickM).toBeUndefined();
    expect(roofFasciaThickM(tuile)).toBe(FASCIA_THICK_M);
    expect(roofFasciaThickM({ ...tuile, fasciaThickM: 0.42 })).toBe(0.42);
  });
});

describe('SCHÉMA de `structureAppearance.json` — les clés de relief sont CONTRAINTES', () => {
  /** Une entrée minimale valide, sur laquelle greffer le `relief` à éprouver. */
  const entree = (relief?: unknown) => [
    { id: 'x', type: 'structureAppearance', label: 'X', kit: 'colombage', face: '#111', post: '#222', ...(relief ? { relief } : {}) },
  ];

  it('les clés de `relief` sont EXACTEMENT les parties non-`matiere` — le schéma ne promet rien d’inerte', () => {
    const surchargeables = WALL_PARTS.filter((p) => wallPartRelief(p).famille !== 'matiere');
    expect([...RELIEF_PART_KEYS]).toEqual([...surchargeables]);
    expect(RELIEF_PART_KEYS.length).toBe(16);
    // Une partie de la famille `matiere` authorée en surcharge échoue au CHARGEMENT : `wallPartDepthM`
    // rend l'épaisseur du MUR pour ces parties-là, la surcharge n'agirait sur rien.
    for (const inerte of WALL_PARTS.filter((p) => wallPartRelief(p).famille === 'matiere')) {
      expect([inerte, parserSousCatalogue(schema, entree({ jut: { [inerte]: 0.3 } }), cat).success]).toEqual([inerte, false]);
      expect([inerte, parserSousCatalogue(schema, entree({ thick: { [inerte]: 0.3 } }), cat).success]).toEqual([inerte, false]);
    }
  });

  it('la forme réelle `{ jut, thick }` par partie passe', () => {
    expect(parserSousCatalogue(schema, entree({ jut: { moulure: 0.3 }, thick: { vantail: 0.2 } }), cat).success).toBe(true);
    expect(parserSousCatalogue(schema, entree({}), cat).success).toBe(true);
    expect(parserSousCatalogue(schema, entree(), cat).success).toBe(true);
  });

  it('une clé de partie FAUTIVE échoue au chargement (elle n’est plus ignorée en silence)', () => {
    expect(parserSousCatalogue(schema, entree({ jut: { mouluree: 0.3 } }), cat).success).toBe(false);
    expect(parserSousCatalogue(schema, entree({ thick: { zzz: 0.3 } }), cat).success).toBe(false);
    expect(parserSousCatalogue(schema, entree({ juts: { moulure: 0.3 } }), cat).success).toBe(false);
    expect(parserSousCatalogue(schema, entree({ jut: { moulure: 'gros' } }), cat).success).toBe(false);
  });
});
