import { describe, expect, it } from 'vitest';
import {
  dessinDeLaTete,
  dessinDuCorps,
  emblemeDuPorteur,
  emplacementDePiece,
  estEmplacement,
  pieceOuVariante,
  pieceRacine,
  piecesDEnsemble,
} from './gardeRobe';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CorpsId, EmplacementId, HabilleDEnsemble, PieceId, TenueId } from '../../data/schemas/defs/garde-robe';

const PIECE = 'garde-robe-temoin-piece' as PieceId;
const AUTRE_PIECE = 'garde-robe-temoin-autre-piece' as PieceId;
const VARIANTE = 'garde-robe-temoin-variante';
const TENUE = 'garde-robe-temoin-tenue' as TenueId;
const EMPLACEMENT = 'garde-robe-temoin-emplacement' as EmplacementId;
const EMBLEME = 'garde-robe-temoin-embleme';
const CORPS = 'garde-robe-temoin-corps' as CorpsId;
const TETE = 'garde-robe-temoin-tete';
const TETE_NUE = 'garde-robe-temoin-tete-nue';
const DESSIN_DU_CORPS = '<svg viewBox="-50 -130 100 150"><path d="M0 0"/></svg>';
const DESSIN_DE_LA_TETE = '<svg viewBox="-20 -30 40 40"><path d="M0 0"/></svg>';

const habilleObjet = { id: TENUE, type: 'trapping' } as const satisfies HabilleDEnsemble;
const habilleTenue = { id: TENUE, type: 'tenue' } as const satisfies HabilleDEnsemble;

const lignes: NonNullable<LivreDeTest['garde-robe.json']> = [
  { type: 'garde-robe', id: TENUE, kind: 'tenue', label: 'Tenue témoin' },
  { type: 'garde-robe', id: EMPLACEMENT, kind: 'emplacement', label: 'Emplacement témoin' },
  { type: 'garde-robe', id: PIECE, kind: 'piece', label: 'Pièce témoin', categorie: 'accessoire', emplacement: { id: EMPLACEMENT } },
  { type: 'garde-robe', id: AUTRE_PIECE, kind: 'piece', label: 'Autre pièce', categorie: 'vetement' },
  { type: 'garde-robe', id: VARIANTE, kind: 'variante', label: 'Variante témoin', piece: { id: PIECE } },
  { type: 'garde-robe', id: 'garde-robe-ensemble-objet', kind: 'ensemble', label: 'Ensemble de l’objet', habille: habilleObjet, pieces: [PIECE] },
  { type: 'garde-robe', id: 'garde-robe-ensemble-tenue', kind: 'ensemble', label: 'Ensemble de la tenue', habille: habilleTenue, pieces: [AUTRE_PIECE, PIECE] },
  { type: 'garde-robe', id: EMBLEME, kind: 'embleme', label: 'Emblème témoin', svg: '<svg viewBox="0 0 1 1"></svg>' },
  { type: 'garde-robe', id: CORPS, kind: 'corps', label: 'Corps témoin', svg: DESSIN_DU_CORPS, pointDeTete: [12, -40] },
  { type: 'garde-robe', id: TETE, kind: 'tete', label: 'Tête témoin', svg: DESSIN_DE_LA_TETE },
  { type: 'garde-robe', id: TETE_NUE, kind: 'tete', label: 'Tête témoin sans dessin' },
];

const cat = catalogueDeTest({
  'garde-robe.json': lignes,
  'raceAppearance.json': [TETE, TETE_NUE].map((id) => ({ id, label: 'Race témoin', type: 'raceAppearance', gabarit: { id: 'elance' } })),
});
const vide = catalogueDeTest({});

describe('piecesDEnsemble', () => {
  it('résout les ensembles par type et id de ce qu’ils habillent', () => {
    expect(piecesDEnsemble(habilleObjet, cat)).toEqual([PIECE]);
    expect(piecesDEnsemble(habilleTenue, cat)).toEqual([AUTRE_PIECE, PIECE]);
    expect(piecesDEnsemble(habilleObjet, vide)).toEqual([]);
    expect(piecesDEnsemble(habilleObjet, cat)).toEqual([PIECE]);
    expect(piecesDEnsemble({ id: 'objet-sans-ensemble', type: 'trapping' }, cat)).toEqual([]);
  });
});

describe('les pièces et leurs variantes', () => {
  it('résout une variante à sa pièce, au libellé de la variante et à l’emplacement de la pièce', () => {
    expect(pieceRacine(VARIANTE, cat)?.id).toBe(PIECE);
    expect(pieceOuVariante(VARIANTE, cat)).toEqual({ label: 'Variante témoin', categorie: 'accessoire' });
    expect(emplacementDePiece(VARIANTE, cat)).toBe(EMPLACEMENT);
  });

  it('rend la pièce elle-même et écarte les entrées d’une autre nature', () => {
    expect(pieceRacine(PIECE, cat)?.id).toBe(PIECE);
    expect(pieceRacine(EMPLACEMENT, cat)).toBeUndefined();
    expect(pieceOuVariante('piece-inconnue', cat)).toBeUndefined();
    expect(emplacementDePiece(AUTRE_PIECE, cat)).toBeUndefined();
  });
});

describe('les emplacements et emblèmes', () => {
  it('distingue leur nature et le catalogue qui les porte', () => {
    expect(estEmplacement(EMPLACEMENT, cat)).toBe(true);
    expect(estEmplacement(EMPLACEMENT, vide)).toBe(false);
    expect(estEmplacement(PIECE, cat)).toBe(false);
    expect(emblemeDuPorteur({ id: EMBLEME }, cat)).toEqual({ id: EMBLEME });
    expect(emblemeDuPorteur({ id: EMBLEME }, vide)).toBeUndefined();
    expect(emblemeDuPorteur({ id: PIECE }, cat)).toBeUndefined();
  });
});

describe('les dessins des corps et des têtes (#6432, #6433)', () => {
  it('rend le dessin et le point de tête d’un corps, le dessin d’une tête qui en porte un', () => {
    expect(dessinDuCorps({ id: CORPS }, cat)).toEqual({ svg: DESSIN_DU_CORPS, pointDeTete: [12, -40] });
    expect(dessinDeLaTete(TETE, cat)).toEqual({ svg: DESSIN_DE_LA_TETE });
    expect(dessinDeLaTete(TETE_NUE, cat)).toBeUndefined();
    expect(dessinDeLaTete(CORPS, cat)).toBeUndefined();
  });
});
