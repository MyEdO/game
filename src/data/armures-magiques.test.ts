/** Les tableaux d'armures et de boucliers magiques, tirés sur l'objet en jeu. ADE II 21 l.298-394 */
import { describe, expect, it } from 'vitest';
import { effectTables, qualities } from './index';
import type { GameOp } from './schemas/grammaire/mecanique/typesDesOps';
import { capacitesDeLObjet, encDeLObjet } from '../engine/qualities/dispatch';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { qualitesDArtisanat } from './schemas/catalogue/objets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { ItemInstance } from '../engine/types';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';

type IdDeTable = NonNullable<Extract<GameOp, { op: 'rollTable' }>['table']>['id'];
const ATOUTS = 'atouts-d-armure-magique';
/** L'objet `id`, portant déjà `deja`, après le tirage de `table` sur les dés `des`. */
function tirer(table: IdDeTable, id: string, des: number[], ...deja: string[]): ItemInstance {
  const objet = { ...itemFromTrappingById(id, idsDeTest)!, qualities: deja.map((q) => ({ id: q })) };
  const c = combattantDeTest({ id: 'trouveur', camp: 'groupe', items: [objet] });
  const op: GameOp = { op: 'rollTable', table: { id: table } };
  opsAuxDes(c, [op], { auteurId: null, idNeuf: idsDeTest, objet: objet.uid }, desEnSuite(des));
  return c.items![0];
}
const poses = (table: IdDeTable, id: string, des: number[], ...deja: string[]) => tirer(table, id, des, ...deja).qualities.map((q) => q.id);
const rangee = (id: string, jet: number) => effectTables.find((t) => t.id === id)!.entries.find((r) => jet >= r.min! && jet <= r.max!)!;

describe('Atouts d’Armure magique (ADE II 21 l.356-369)', () => {
  it.each([[32, ['armure-magique']], [33, ['armure-en-gromril']], [42, ['armure-en-ithilmar']], [43, ['armure-en-gromril', 'armure-offerte']], [51, ['armure-de-soulagement']],
    [58, ['armure-sans-faille']], [65, ['armure-en-ecailles-de-dragon']], [76, ['armure-argentee-scintillante']], [88, ['armure-du-farceur']], [96, ['armure-de-resilience']], [99, ['armure-de-chance']],
  ])('%i pose %j', (jet, ids) => expect(poses(ATOUTS, 'plastron', [jet])).toEqual(ids));

  it('le cuir ne se fait ni en gromril ni en ithilmar : le dé se relance (ADE II 21 l.349)', () => {
    expect(poses(ATOUTS, 'plastron-de-cuir', [35, 40, 43, 90])).toEqual(['armure-de-resilience']);
    expect(poses(ATOUTS, 'veste-de-cuir', [33, 97])).toEqual(['armure-de-chance']);
  });
  it('légendaire : deux autres lancers, les doublons perdus, jamais gromril et ithilmar ensemble (ADE II 21 l.369)', () => {
    expect(poses(ATOUTS, 'plastron', [100, 80, 90])).toEqual(['armure-du-farceur', 'armure-de-resilience']);
    expect(poses(ATOUTS, 'plastron', [100, 80, 80])).toEqual(['armure-du-farceur']);
    expect(poses(ATOUTS, 'plastron', [100, 33, 40, 97])).toEqual(['armure-en-gromril', 'armure-de-chance']);
  });
  it('légendaire en chaîne : cinq capacités au plus (ADE II 21 l.369)', () => {
    const objet = tirer(ATOUTS, 'plastron', [100, 100, 100, 100, 100, 33, 45, 52, 59, 77, 90]);
    expect(objet.qualities.map((q) => q.id)).toEqual(['armure-en-gromril', 'armure-de-soulagement', 'armure-sans-faille', 'armure-en-ecailles-de-dragon', 'armure-du-farceur']);
    expect(capacitesDeLObjet(objet, catalogueDuProcessus())).toHaveLength(5);
  });
  it('l’armure simplement magique, qu’une autre capacité confère, ne compte pas en plus', () => {
    expect(capacitesDeLObjet({ ...itemFromTrappingById('plastron', idsDeTest)!, qualities: [{ id: 'armure-magique' }, { id: 'armure-de-chance' }] }, catalogueDuProcessus()).map((q) => q.id)).toEqual(['armure-de-chance']);
  });
});

describe('Atouts de bouclier (ADE II 21 l.385-394)', () => {
  it.each([[45, 'bouclier-magique'], [56, 'bouclier-en-ithilmar'], [68, 'bouclier-en-gromril'], [75, 'bouclier-de-ptolos'], [88, 'bouclier-de-sort'], [100, 'bouclier-enchante']])(
    '%i pose %s', (jet, id) => expect(poses('atouts-de-bouclier-magique', 'bouclier', [jet])).toEqual([id]));
});

describe('les pièces, l’espèce et la taille (ADE II 21 l.304-335, l.376-381)', () => {
  const donnes = (table: string, jet: number) => rangee(table, jet).ops.map((o) => (o.op === 'giveTrapping' ? o.objet?.id : o.op));
  it.each([[3, ['chausses-de-mailles']], [35, ['cotte-de-mailles', 'chausses-de-mailles', 'coiffe-de-mailles']], [53, ['veste-de-cuir', 'jambieres-en-cuir', 'calotte-de-cuir', 'plastron-de-cuir']],
    [70, ['plastron']], [100, ['plastron', 'brassards', 'jambieres-d-acier', 'heaume']]])('pièce %i : %j', (jet, ids) => expect(donnes('armures-magiques', jet)).toEqual(ids));
  it.each([[64, 'bouclier'], [89, 'bouclier-grand'], [90, 'bouclier-targe']])('bouclier %i : %s', (jet, id) => expect(donnes('boucliers-magiques', jet)).toEqual([id]));
  it('faite pour un halfling ou pour quelqu’un de petit, elle est de Taille Petite', () => {
    expect(tirer('especes-d-armure-magique', 'plastron', [10]).sizeFor).toBe('petite');
    expect(tirer('tailles-d-armure-magique', 'plastron', [3]).sizeFor).toBe('petite');
    expect(tirer('especes-d-armure-magique', 'plastron', [8]).sizeFor).toBeUndefined();
  });
  it('faite pour quelqu’un de grand, elle coûte 1 Encombrement de plus', () => {
    expect(encDeLObjet(tirer('tailles-d-armure-magique', 'plastron', [8]))).toBe(encDeLObjet(itemFromTrappingById('plastron', idsDeTest)!) + 1);
  });
  it('l’Artisanat ne vise aucune des Qualités que ces tableaux posent', () => {
    const posees = [ATOUTS, 'atouts-de-bouclier-magique'].flatMap((id) => effectTables.find((t) => t.id === id)!.entries.flatMap((r) => r.ops.flatMap((o) => (o.op === 'poserDesQualites' ? (o.qualities ?? []).map((q) => q.id) : []))));
    const { atouts, defauts } = qualitesDArtisanat(catalogueDuProcessus());
    expect(posees).toContain('armure-offerte');
    expect(posees.filter((q) => [...atouts, ...defauts].some((x) => x === q))).toEqual([]);
  });
  it('chaque capacité magique d’armure ou de bouclier est posée par une rangée', () => {
    const posees = new Set(effectTables.flatMap((t) => t.entries.flatMap((r) => r.ops.flatMap((o) => (o.op === 'poserDesQualites' ? (o.qualities ?? []).map((q) => q.id) : [])))));
    expect(qualities.filter((q) => !q.malediction && q.artefacts?.some((a) => a === 'armure' || a === 'bouclier') && !posees.has(q.id)).map((q) => q.id)).toEqual([]);
  });
});
