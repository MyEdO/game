import { describe, expect, it } from 'vitest';
import {
  dessinDeLArme,
  dessinDeLaPiece,
  dessinDuBouclier,
  dessinDuCorps,
  emblemeDuPorteur,
  emplacementDePiece,
  estEmplacement,
  pieceOuVariante,
  pieceRacine,
  piecesDEnsemble,
} from './gardeRobe';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CorpsId, EmplacementId, HabilleDEnsemble, PieceId, TenueId } from '../../data/schemas/defs/apparence/garde-robe';

const PIECE = 'garde-robe-temoin-piece' as PieceId;
const AUTRE_PIECE = 'garde-robe-temoin-autre-piece' as PieceId;
const VARIANTE = 'garde-robe-temoin-variante';
const TENUE = 'garde-robe-temoin-tenue' as TenueId;
const EMPLACEMENT = 'garde-robe-temoin-emplacement' as EmplacementId;
const EMBLEME = 'garde-robe-temoin-embleme';
const CORPS = 'garde-robe-temoin-corps' as CorpsId;
const DESSIN_DU_CORPS = '<svg viewBox="-50 -130 100 150"><path d="M0 0"/></svg>';
const COIFFE = 'garde-robe-temoin-coiffe' as PieceId;
const DESSIN_DE_LA_COIFFE = '<svg viewBox="-20 -30 40 60"><path d="M0 -5"/></svg>';
const DESSIN_DE_LA_VARIANTE = '<svg viewBox="-20 -30 40 60"><path d="M0 -12"/></svg>';

const TUNIQUE = 'garde-robe-temoin-tunique' as PieceId;
const COUPE_VOUTEE = { dessins: { torse: '<svg viewBox="-50 -130 100 150"><path d="M1 -30"/></svg>' } };
const COUPE_BRUTE = { dessins: { jambes: '<svg viewBox="-50 -130 100 150"><path d="M2 -20"/></svg>' }, points: { embleme: { x: 0, y: -40 } }, tailleDeLEmbleme: 6 };

const habilleObjet = { id: TENUE, type: 'trapping' } as const satisfies HabilleDEnsemble;
const habilleTenue = { id: TENUE, type: 'tenue' } as const satisfies HabilleDEnsemble;

const lignes: NonNullable<LivreDeTest['garde-robe.json']> = [
  { type: 'garde-robe', id: TENUE, kind: 'tenue', label: 'Tenue témoin' },
  { type: 'garde-robe', id: EMPLACEMENT, kind: 'emplacement', label: 'Emplacement témoin' },
  { type: 'garde-robe', id: PIECE, kind: 'piece', label: 'Pièce témoin', categorie: 'accessoire', rang: 10, emplacement: { id: EMPLACEMENT } },
  { type: 'garde-robe', id: AUTRE_PIECE, kind: 'piece', label: 'Autre pièce', categorie: 'vetement', rang: 10 },
  { type: 'garde-robe', id: VARIANTE, kind: 'variante', label: 'Variante témoin', piece: { id: PIECE } },
  { type: 'garde-robe', id: 'garde-robe-ensemble-objet', kind: 'ensemble', label: 'Ensemble de l’objet', habille: habilleObjet, pieces: [PIECE] },
  { type: 'garde-robe', id: 'garde-robe-ensemble-tenue', kind: 'ensemble', label: 'Ensemble de la tenue', habille: habilleTenue, pieces: [AUTRE_PIECE, PIECE] },
  { type: 'garde-robe', id: EMBLEME, kind: 'embleme', label: 'Emblème témoin', svg: '<svg viewBox="0 0 1 1"></svg>' },
  { type: 'garde-robe', id: COIFFE, kind: 'piece', label: 'Coiffe témoin', categorie: 'vetement', rang: 20, dessins: { tete: DESSIN_DE_LA_COIFFE }, sommet: -6, points: { cimier: { x: 2, y: -3 } } },
  { type: 'garde-robe', id: 'garde-robe-temoin-coiffe-nue', kind: 'variante', label: 'Coiffe nue', piece: { id: COIFFE } },
  { type: 'garde-robe', id: 'garde-robe-temoin-coiffe-a-cimier', kind: 'variante', label: 'Coiffe à cimier', piece: { id: COIFFE }, dessins: { tete: DESSIN_DE_LA_VARIANTE }, sommet: -14, points: { cimier: { x: 0, y: -13 } } },
  { type: 'garde-robe', id: 'garde-robe-temoin-coiffe-sans-cimier', kind: 'variante', label: 'Coiffe sans cimier', piece: { id: COIFFE }, dessins: { tete: DESSIN_DE_LA_VARIANTE }, sommet: -14 },
  { type: 'garde-robe', id: TUNIQUE, kind: 'piece', label: 'Tunique témoin', categorie: 'vetement', rang: 20, dessins: { torse: DESSIN_DU_CORPS }, allures: { voute: COUPE_VOUTEE } },
  { type: 'garde-robe', id: 'garde-robe-temoin-tunique-unie', kind: 'variante', label: 'Tunique unie', piece: { id: TUNIQUE } },
  { type: 'garde-robe', id: 'garde-robe-temoin-tunique-brodee', kind: 'variante', label: 'Tunique brodée', piece: { id: TUNIQUE }, dessins: { torse: DESSIN_DU_CORPS }, allures: { brute: COUPE_BRUTE } },
  { type: 'garde-robe', id: CORPS, kind: 'corps', label: 'Corps témoin', svg: DESSIN_DU_CORPS, pointDeTete: { x: 12, y: -40 }, sommet: -90 },
];

const cat = catalogueDeTest({ 'garde-robe.json': lignes });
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

describe('le dessin d’un corps (#6433)', () => {
  it('rend le dessin, le point de tête et le sommet d’un corps', () => {
    expect(dessinDuCorps({ id: CORPS }, cat)).toEqual({ svg: DESSIN_DU_CORPS, pointDeTete: { x: 12, y: -40 }, sommet: -90 });
  });
});

describe('le dessin d’une pièce ou de sa variante (#6455)', () => {
  it('prend les points de la variante qui en porte, ceux de sa pièce sous une variante sans dessin, aucun sous une variante dessinée qui n’en porte pas', () => {
    expect(dessinDeLaPiece({ id: COIFFE }, cat)).toEqual({ rang: 20, dessins: { tete: DESSIN_DE_LA_COIFFE }, sommet: -6, points: { cimier: { x: 2, y: -3 } } });
    expect(dessinDeLaPiece({ id: 'garde-robe-temoin-coiffe-nue' }, cat)).toEqual({ rang: 20, dessins: { tete: DESSIN_DE_LA_COIFFE }, sommet: -6, points: { cimier: { x: 2, y: -3 } } });
    expect(dessinDeLaPiece({ id: 'garde-robe-temoin-coiffe-a-cimier' }, cat)).toEqual({ rang: 20, dessins: { tete: DESSIN_DE_LA_VARIANTE }, sommet: -14, points: { cimier: { x: 0, y: -13 } } });
    expect(dessinDeLaPiece({ id: 'garde-robe-temoin-coiffe-sans-cimier' }, cat)).toEqual({ rang: 20, dessins: { tete: DESSIN_DE_LA_VARIANTE }, sommet: -14 });
  });
});

describe('les coupes d’une pièce par allure (#6485)', () => {
  it('portent celles de la variante qui a des dessins, sinon celles de sa pièce', () => {
    expect(dessinDeLaPiece({ id: TUNIQUE }, cat)).toEqual({ rang: 20, dessins: { torse: DESSIN_DU_CORPS }, allures: { voute: COUPE_VOUTEE } });
    expect(dessinDeLaPiece({ id: 'garde-robe-temoin-tunique-unie' }, cat)).toEqual({ rang: 20, dessins: { torse: DESSIN_DU_CORPS }, allures: { voute: COUPE_VOUTEE } });
    expect(dessinDeLaPiece({ id: 'garde-robe-temoin-tunique-brodee' }, cat)).toEqual({ rang: 20, dessins: { torse: DESSIN_DU_CORPS }, allures: { brute: COUPE_BRUTE } });
  });
});

describe('le dessin d’une arme et d’un bouclier (#6442)', () => {
  const armeEn = (trait: string) => `<svg viewBox="-40 -90 80 135"><path d="${trait}"/></svg>`;
  const [COMMUN, UNE_MAIN, FOURREAU, BRUTALE, UMBO] = ['M0 0V-40', 'M0 0V-20', 'M0 0V-38', 'M0 0V-30', 'M0 0h2'].map(armeEn) as [string, string, string, string, string];
  const garde = catalogueDeTest({
    'garde-robe.json': [
      { type: 'garde-robe', id: 'dessin-d-arme', kind: 'arme', label: 'Arme témoin', port: 'lame', longueur: 40, svg: COMMUN, svgAUneMain: UNE_MAIN, svgAuFourreau: FOURREAU, factures: { brutale: { svg: BRUTALE } } },
      { type: 'garde-robe', id: 'dessin-de-bouclier', kind: 'bouclier', label: 'Bouclier témoin', svg: COMMUN, umbo: UMBO, points: { embleme: { x: 0, y: 0 } }, tailleDeLEmbleme: 12 },
    ],
    'apparences.json': [
      { type: 'apparences', id: 'forme-d-arme', label: 'Forme d’arme', dessin: { id: 'dessin-d-arme', type: 'arme' } },
      { type: 'apparences', id: 'forme-de-bouclier', label: 'Forme de bouclier', dessin: { id: 'dessin-de-bouclier', type: 'bouclier' } },
      { type: 'apparences', id: 'forme-sans-dessin', label: 'Forme sans dessin' },
    ],
  });
  const [ARME, BOUCLIER] = [{ id: 'forme-d-arme' }, { id: 'forme-de-bouclier' }];

  it('rend l’arme en main et rangée, au dessin des mains qui la tiennent et à la facture de sa race', () => {
    const tenue = { port: 'lame', longueur: 40 };
    expect(dessinDeLArme(ARME, {}, garde)).toEqual({ ...tenue, svg: COMMUN, rangee: FOURREAU });
    expect(dessinDeLArme(ARME, { mains: 1 }, garde)).toEqual({ ...tenue, svg: UNE_MAIN, rangee: FOURREAU });
    expect(dessinDeLArme(ARME, { mains: 2 }, garde)).toEqual({ ...tenue, svg: COMMUN, rangee: FOURREAU });
    expect(dessinDeLArme(ARME, { facture: 'brutale' }, garde)).toEqual({ ...tenue, svg: BRUTALE, rangee: BRUTALE });
    expect(dessinDeLArme(ARME, { facture: 'rongee' }, garde)).toEqual({ ...tenue, svg: COMMUN, rangee: FOURREAU });
  });

  it('rend le bouclier, son umbo et la place de son emblème', () => {
    expect(dessinDuBouclier(BOUCLIER, garde)).toEqual({ svg: COMMUN, umbo: UMBO, points: { embleme: { x: 0, y: 0 } }, tailleDeLEmbleme: 12 });
  });

  it('une variante sans dessin montre celui de sa forme ; une forme n’a que le dessin de sa nature', () => {
    expect(dessinDeLArme({ id: 'forme-sans-dessin', racine: ARME.id }, {}, garde)).toEqual(dessinDeLArme(ARME, {}, garde));
    expect(dessinDeLArme(BOUCLIER, {}, garde)).toBeUndefined();
    expect(dessinDuBouclier(ARME, garde)).toBeUndefined();
    expect(dessinDeLArme({ id: 'forme-sans-dessin' }, {}, garde)).toBeUndefined();
  });
});
