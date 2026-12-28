/**
 * Les SPÉCIAUX d'un jeu de taverne (NADJ 16 l.82) et la référence d'un PNJ joueur à son jeu se jugent
 * AU PARSE : `schema` de `schemas/defs/lieux/tavernGames.ts`, `sceneEntitySchema` de `schemas/defs-scenes/scene.ts`.
 */
import { ELAN_NUL } from '../engine/elan';
import { describe, expect, it } from 'vitest';
import { schema } from './schemas/defs/lieux/tavernGames';
import { sceneEntitySchema } from './schemas/defs-scenes/scene';
import jeuxServis from './tavernGames.json';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { versDisque } from './schemas/grammaire/prose';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { avantageDeCampSansFiche } from '../engine/ops/formules';

const tavernGames = versDisque(jeuxServis);

const SOURCE = { book: 'nuits-agitees-et-dures-journees', page: 93, note: 'NADJ 16 l.82' };

/** Le catalogue, l'entrée `id` portant `specials` — les chemins d'issue rendus, sans le rang de l'entrée. */
function refus(id: string, specials: unknown[]): string[] {
  const rang = tavernGames.findIndex((g) => g.id === id);
  const jeux = tavernGames.map((g) => (g.id === id ? { ...structuredClone(g), specials } : g));
  const r = parserSousCatalogue(schema, jeux, catalogueDuProcessus());
  return r.success ? [] : r.error.issues.filter((i) => i.path[0] === rang).map((i) => i.path.slice(1).join('.'));
}

describe('catalogue des jeux de taverne (NADJ 16)', () => {
  it('chaque jeu a une description servie, une source et la forme de son régime', () => {
    const jeux = collectionDuCatalogue('tavernGames', catalogueDuProcessus());
    expect(jeux.length).toBeGreaterThan(0);
    for (const jeu of jeux) {
      expect(jeu.desc?.length).toBeGreaterThan(30);
      expect(jeu.source.book).toBe('nuits-agitees-et-dures-journees');
      if (jeu.pot) expect(jeu.mode).toBeUndefined();
      else expect(['oppose', 'etendu']).toContain(jeu.mode);
    }
  });

  it('chaque `roundOps.winner` est lisible par l’Avantage d’un camp sans fiche (#2333)', () => {
    for (const g of collectionDuCatalogue('tavernGames', catalogueDuProcessus())) {
      if (!g.roundOps?.winner) continue;
      expect(() => avantageDeCampSansFiche(ELAN_NUL, g.roundOps!.winner!, 10), g.id).not.toThrow();
    }
  });
});

it('le gain d’un Round de taverne refuse le dé, qu’aucune porte n’ouvrirait (#7587)', () => {
  const rang = tavernGames.findIndex((g) => g.roundOps?.winner);
  const fautes = (winner: unknown[]) => {
    const r = parserSousCatalogue(schema, tavernGames.map((g, i) => (i === rang ? { ...structuredClone(g), roundOps: { ...g.roundOps, winner } } : g)), catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.slice(1).join('.'));
  };
  expect(fautes([{ op: 'gainAdvantage', amount: 1 }])).toEqual([]);
  expect(fautes([{ op: 'gainAdvantage', amount: { dice: { n: 1, sides: 10 } } }])).toEqual(['roundOps.winner.0']);
});

describe('tavernGames › specials — NADJ 16 l.82', () => {
  it('le catalogue tel qu’il est se parse, Spécial de l’Arène compris', () => {
    expect(parserSousCatalogue(schema, tavernGames, catalogueDuProcessus()).success).toBe(true);
    expect(refus('arene', [{ effet: 'cran', hasTalent: 'tireur-d-elite', steps: 1, source: SOURCE }])).toEqual([]);
    expect(refus('arene', [{ effet: 'difficulte', hasTalent: 'tireur-d-elite', difficulty: 'facile', source: SOURCE }])).toEqual([]);
  });

  it('un Spécial sans Talent est refusé', () => {
    expect(refus('arene', [{ effet: 'cran', steps: 1, source: SOURCE }])).toEqual(['specials.0.hasTalent']);
  });

  it('un Talent hors catalogue est refusé', () => {
    expect(refus('arene', [{ effet: 'cran', hasTalent: 'talent-fantome', steps: 1, source: SOURCE }])).toEqual(['specials.0.hasTalent']);
  });

  it('chaque effet exige SON paramètre, et refuse celui de l’autre', () => {
    expect(refus('arene', [{ effet: 'cran', hasTalent: 'tireur-d-elite', source: SOURCE }])).toEqual(['specials.0.steps']);
    expect(refus('arene', [{ effet: 'cran', hasTalent: 'tireur-d-elite', steps: 1, difficulty: 'facile', source: SOURCE }])).toEqual(['specials.0.difficulty']);
    expect(refus('arene', [{ effet: 'difficulte', hasTalent: 'tireur-d-elite', steps: 1, source: SOURCE }])).toEqual(['specials.0.steps', 'specials.0.difficulty']);
  });

  it('un cran de 0 ne décale rien : refusé', () => {
    expect(refus('arene', [{ effet: 'cran', hasTalent: 'tireur-d-elite', steps: 0, source: SOURCE }])).toEqual(['specials.0.steps']);
  });

  it('un jeu qui ne se résout pas par un Test (sans `mode`) refuse tout Spécial', () => {
    expect(refus('al-zahr', [{ effet: 'cran', hasTalent: 'tireur-d-elite', steps: 1, source: SOURCE }])).toEqual(['specials']);
  });
});

describe('SceneEntity › tavernGame.id — résolu au catalogue des jeux de taverne', () => {
  const pnj = (gameId: string) => ({ id: 'j', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, tavernGame: { id: gameId } });

  it('un jeu du catalogue est admis', () => {
    expect(parserSousCatalogue(sceneEntitySchema, pnj('dominos'), catalogueDuProcessus()).success).toBe(true);
  });

  it('un id mort est refusé au parse, à son chemin', () => {
    const r = parserSousCatalogue(sceneEntitySchema, pnj('fantome'), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error!.issues.map((i) => i.path.join('.'))).toEqual(['tavernGame.id']);
  });
});
