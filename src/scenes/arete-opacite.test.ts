/**
 * OPACITÉ D'ARÊTE — contrat POSITIF de `areteOcculte` (#1680 ligne 15-B).
 *
 * Aucune Structure n'est dite transparente ni opaque par le canon (LDB 14 l.86, LDB 85 l.329) : le dépôt
 * lit l'opacité d'une arête sur un champ DÉCLARÉ (`occulte` de `structures.json`), et jamais sur une
 * hauteur de rendu ou une apparence. La raison de chaque `occulte: false` vit dans le `maison` de sa
 * ligne de donnée, pas ici.
 *
 * Ce banc verrouille les trois choses qu'une régression casserait sans bruit : QUI voit à travers
 * (liste nominative), que le PASSAGE n'a pas bougé pour autant, et que les DEUX lecteurs de l'opacité
 * (combat et vision) rendent le même verdict sur la même arête.
 *
 * Hors des Structures, laissent voir : la croisée sans volets (#1712) et une arête d'escalade seule à ciel ouvert (#6523, #4106).
 */
import { describe, it, expect } from 'vitest';
import { wallBetween, wallIsOpen, setStructureDown, type Scene, type WallSeg } from '../noyau/monde/scene';
import { areteOcculte, wallOnSight } from '../noyau/monde/vueDesAretes';
import { setDoorOpen } from '../noyau/monde/gestesDePorte';
import { buildOpaque } from '../noyau/monde/lineOfSight';
import { METRES_PER_LEVEL } from '../noyau/monde/relief';
import { schema as schemaStructures } from '../data/schemas/defs/combat/structures';
import { refsInLine } from '../../scripts/guards/lib/rawRefIntegrity.mjs';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CAT = catalogueDuBanc();
const structures = collectionDuCatalogue('structures', CAT);

/** Scène 3×3 avec UNE arête `E` en (0,1) — l'arête qui sépare (0,1) de (1,1). */
const sceneAvec = (seg: Partial<WallSeg>): Scene => {
  const s = emptyScene('scene-test', 3, 3);
  return { ...s, walls: [{ x: 0, y: 1, side: 'E', ...seg } as WallSeg] };
};
const ARETE = (s: Scene): WallSeg => s.walls![0];

/** Les Structures déclarées non occultantes : la clôture et la herse (#1680), le muret (#4105, 2026-11-13), le plat-bord
 *  (#6523). */
const TRANSPARENTES = ['cloture-en-clayonnage', 'herse', 'mur-en-pierres-seches', 'plat-bord'];

describe('areteOcculte — la liste de CE QUI LAISSE VOIR est nominative et sourcée', () => {
  it('exactement les Structures de `TRANSPARENTES` sont déclarées non occultantes, et chacune porte son `maison`', () => {
    const transparentes = structures.filter((s) => s.occulte === false).map((s) => s.id).sort();
    // Verrou NOMINATIF : un ajout futur passe par CE test, jamais par un `occulte: false` discret.
    expect(transparentes).toEqual(TRANSPARENTES);
    // Contrat du schéma (`schemas/defs/combat/structures.ts`) : `occulte: false` ne cite aucun folio, il porte
    // son `maison`, qui NOMME le passage dont la décision est tirée. Le passage se reconnaît à la
    // graphie des réfs RAW du dépôt — `refsInLine`, seul lecteur TYPÉ (`.d.mts`) consommable depuis `src`, dérivé de `scripts/raw/_lib.mjs` :
    // aucun sigle de livre ni numéro de chapitre n'est écrit ici, sans quoi le banc verrouillerait une
    // attribution au lieu d'un contrat.
    for (const s of structures.filter((s) => s.occulte === false))
      expect(
        [...refsInLine(s.maison ?? '')].map((r) => r.ref),
        `${s.id} : \`occulte: false\` dont le \`maison\` ne nomme aucun passage en graphie de réf RAW`,
      ).not.toHaveLength(0);
  });

  it('toutes les AUTRES Structures occultent — aucune n’est muette par omission de lecture', () => {
    const occultantes = structures.filter((s) => s.occulte !== false);
    expect(occultantes.length).toBe(structures.length - TRANSPARENTES.length);
    for (const s of occultantes) expect(areteOcculte(emptyScene('scene-test', 1, 1), { x: 0, y: 0, side: 'E', structure: s.id } as WallSeg)).toBe(true);
  });
});

describe('areteOcculte — les défauts OCCULTENT, seul un arbitrage déclaré laisse voir', () => {
  it.each([
    ['sans structure (mur nu d’authoring)', {}, true],
    ['structure inconnue du dataset', { structure: 'structure-qui-n-existe-pas' }, true],
    ['mur d’habitation (aucun champ `occulte`)', { structure: 'mur-a-ossature-en-bois' }, true],
    ['clôture en clayonnage (`occulte: false`)', { structure: 'cloture-en-clayonnage' }, false],
    ['herse (`occulte: false`)', { structure: 'herse' }, false],
    ['mur en pierres sèches (`occulte: false`)', { structure: 'mur-en-pierres-seches' }, false],
    ['une échelle seule à ciel ouvert (`climb.kind` `ladder`, la falaise se voit par le relief)', { climb: { kind: 'ladder' } }, false],
    ['une paroi à ciel ouvert (`climb.kind` `surface`) : un mur qu’on gravit', { climb: { kind: 'surface' } }, true],
  ])('%s → occulte = %s', (_nom, seg, attendu) => {
    const s = sceneAvec(seg as Partial<WallSeg>);
    expect(areteOcculte(s, ARETE(s))).toBe(attendu);
  });

  it('une arête d’escalade seule SOUS UN PLANCHER (échelle de trappe sous un pont) occulte : seule l’escalade à ciel ouvert laisse voir (#4106)', () => {
    const s = sceneAvec({ climb: { kind: 'ladder' } });
    const sous = { ...s, layers: [...s.layers, { z: 1, tiles: s.layers[0].tiles, height: s.layers[0].tiles.map(() => METRES_PER_LEVEL) }] };
    expect(areteOcculte(sous, ARETE(sous))).toBe(true);
  });

  it('une PORTE FERMÉE occulte ; OUVERTE elle laisse voir (les deux modes d’ouverture restent ceux de `wallIsOpen`)', () => {
    // `closed: true` est REQUIS : une porte authorée sans lui est OUVERTE par défaut (`doorIsOpen`,
    // scene.ts) — la fermeture est l'état explicite, pas l'inverse.
    const fermee = sceneAvec({ door: true, closed: true });
    expect(areteOcculte(fermee, ARETE(fermee))).toBe(true);
    const ouverte = setDoorOpen(fermee, 0, 1, 'E', 0, true);
    expect(wallIsOpen(ouverte, ARETE(ouverte))).toBe(true);
    expect(areteOcculte(ouverte, ARETE(ouverte))).toBe(false);
  });

  it('une structure ABATTUE laisse voir, même si elle occultait debout', () => {
    const debout = sceneAvec({ structure: 'mur-a-ossature-en-bois' });
    expect(areteOcculte(debout, ARETE(debout))).toBe(true);
    const abattue = setStructureDown(debout, 0, 1, 'E', 0, true);
    expect(areteOcculte(abattue, ARETE(abattue))).toBe(false);
  });
});

describe('OPACITÉ ≠ FRANCHISSABILITÉ — on voit à travers une herse, on ne la traverse pas', () => {
  it.each(TRANSPARENTES)('%s : non occultante ET infranchissable', (structure) => {
    const s = sceneAvec({ structure });
    expect(areteOcculte(s, ARETE(s))).toBe(false);
    // `wallBetween` ne lit PAS l'opacité : l'arête tient, donc elle barre le pas.
    expect(wallBetween(s, 0, 1, 1, 1, 0)).toBe(true);
  });

  it('ABATTUE, la même arête cesse AUSSI de barrer le passage (le seul cas où les deux tombent ensemble)', () => {
    const s = sceneAvec({ structure: 'cloture-en-clayonnage' });
    const bas = setStructureDown(s, 0, 1, 'E', 0, true);
    expect(wallBetween(bas, 0, 1, 1, 1, 0)).toBe(false);
  });
});

describe('PARITÉ des deux lecteurs — combat et vision ne divergent jamais sur une arête', () => {
  it.each([
    ['mur-a-ossature-en-bois', true],
    ['cloture-en-clayonnage', false],
    ['herse', false],
    ['mur-en-pierres-seches', false],
  ])('%s : `wallOnSight` (défaut) et le Set d’opacité de la vision disent la même chose', (structure, bloque) => {
    const s = sceneAvec({ structure });
    // Lecteur 1 — défaut d'`edgeBlocks` de `wallOnSight` (combat), sur le couple de cases que l'arête sépare.
    expect(wallOnSight(s, { x: 0, y: 1 }, { x: 1, y: 1 }, 0)).toBe(bloque);
    // Lecteur 2 — Set d'arêtes précalculé de `buildOpaque` (vision/brouillard), MÊME arête.
    expect(buildOpaque(s).walls.has('0,1,E,0')).toBe(bloque);
  });
});

/**
 * VERROU DE SAISIE — un état, une seule graphie. « Occultante » s'écrit par l'ABSENCE du champ ; il n'y
 * a pas de second mot pour le dire. `occulte: false` est le seul écrivable, et il ne part jamais sans
 * la raison qui le porte.
 */
describe('structures.json — le schéma n’accepte qu’une graphie par état d’opacité', () => {
  const base = {
    id: 'x-banc', type: 'structures', label: 'X', kind: 'mur',
    char: { BE: 1, B: 1 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, source: { book: 'aux-armes', page: 119 },
    // `size` est EXIGÉE de toute entrée (AA 77 l.7) et exige à son tour son `maison` : le banc
    // d'opacité porte les deux pour n'éprouver QUE la graphie d'`occulte`.
    size: 'grande', maison: 'banc — Taille et raison hors sujet ici',
  };
  const { maison: _raison, ...sansMaison } = base;
  const parse = (e: unknown) => parserSousCatalogue(schemaStructures, [e], CAT);
  const refus = (e: unknown) => JSON.stringify(parse(e).error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`));

  it('l’absence du champ est l’état occultant, et elle est ACCEPTÉE telle quelle', () => {
    expect(parse(base).success).toBe(true);
  });

  it('`occulte: true` est REFUSÉ — ce serait une deuxième façon d’écrire l’absence', () => {
    expect(parse({ ...base, occulte: true, maison: 'raison' }).success).toBe(false);
    expect(refus({ ...base, occulte: true, maison: 'raison' })).toContain('occulte');
  });

  it('`occulte: false` sans `maison` est REFUSÉ, nominativement', () => {
    expect(parse({ ...sansMaison, occulte: false }).success).toBe(false);
    expect(refus({ ...sansMaison, occulte: false })).toContain('x-banc');
    expect(refus({ ...sansMaison, occulte: false })).toContain('`occulte: false` sans `maison`');
  });

  it('`occulte: false` AVEC son `maison` passe', () => {
    expect(parse({ ...base, occulte: false, maison: 'AA 76 l.56 — enclos d’animaux' }).success).toBe(true);
  });
});
