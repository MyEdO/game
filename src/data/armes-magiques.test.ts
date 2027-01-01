/** Les tableaux d'armes et de munitions magiques et de l'histoire d'une arme, tirés sur l'objet en jeu. ADE II 21 l.187-285 */
import { describe, expect, it } from 'vitest';
import { effectTables, qualities } from './index';
import type { GameOp } from './schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { ItemInstance } from '../engine/types';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';

type IdDeTable = NonNullable<Extract<GameOp, { op: 'rollTable' }>['table']>['id'];
const ATOUTS = 'atouts-d-arme-magique';
/** Les objets du trouveur de `id` après le tirage de `table` sur les dés `des` : l'objet en jeu, puis les neufs. */
function tirer(table: IdDeTable, id: string, des: number[]): readonly ItemInstance[] {
  const objet = { ...itemFromTrappingById(id, idsDeTest)!, qualities: [] };
  const c = combattantDeTest({ id: 'trouveur', camp: 'groupe', items: [objet] });
  opsAuxDes(c, [{ op: 'rollTable', table: { id: table } }], { auteurId: null, idNeuf: idsDeTest, objet: objet.uid }, desEnSuite(des));
  return c.items!;
}
const poses = (table: IdDeTable, id: string, des: number[]) => tirer(table, id, des)[0].qualities.map((q) => q.id);
const instances = (table: IdDeTable, des: number[]) => tirer(table, 'arme-simple', des)[0].qualities;
const rangees = (id: string) => effectTables.find((t) => t.id === id)!.entries;

describe('Atouts d’armes magiques (ADE II 21 l.218-249)', () => {
  it.each([[19, ['magique']], [20, ['dissimulee-dans-l-ombre']], [39, ['taillee-dans-la-rage']], [66, ['d-habilite-et-de-ruse']], [87, ['du-bord-le-plus-tranchant']], [98, ['d-apparence-evolutive']], [99, ['lame-du-givre']]])(
    '%i pose %j', (jet, ids) => expect(poses(ATOUTS, 'arme-simple', [jet])).toEqual(ids));

  it('de fléau : la créature affectée se tire, et deux fléaux de deux créatures se gardent (ADE II 21 l.243, ADE II 21 l.249)', () => {
    expect(instances(ATOUTS, [88, 42])).toEqual([{ id: 'de-fleau', arg: 'demon' }]);
    expect(instances(ATOUTS, [100, 90, 25, 89, 100, 88, 25]).map((q) => q.arg)).toEqual(['orcs', 'jabberslythes']);
  });

  it('légendaire : deux autres lancers, les doublons perdus (ADE II 21 l.249)', () => {
    expect(poses(ATOUTS, 'arme-simple', [100, 22, 50])).toEqual(['dissimulee-dans-l-ombre', 'de-colere-implacable']);
    expect(poses(ATOUTS, 'arme-simple', [100, 22, 22])).toEqual(['dissimulee-dans-l-ombre']);
  });
  it('légendaire en chaîne : cinq capacités au plus (ADE II 21 l.249)', () => {
    expect(poses(ATOUTS, 'arme-simple', [100, 100, 100, 100, 100, 21, 25, 29, 33, 37, 41])).toHaveLength(5);
  });

  it.each([['arc', 'fleche'], ['arbalete', 'carreau']])('givre sur %s : 1d10 munitions neuves le portent, pas l’arme (ADE II 21 l.248)', (arme, munition) => {
    const [tenue, ...neufs] = tirer(ATOUTS, arme, [99, 7]);
    expect(tenue.qualities).toEqual([]);
    expect(neufs.map((i) => [i.trappingId, i.qty, i.qualities.some((q) => q.id === 'lame-du-givre')])).toEqual([[munition, 7, true]]);
  });
  it('givre sur une arme de jet, qu’aucune munition ne charge : l’arme le porte', () => {
    expect(poses(ATOUTS, 'hache-de-lancer', [99])).toEqual(['lame-du-givre']);
  });
  it('givre tiré d’une arme légendaire à distance : ignoré (ADE II 21 l.248)', () => {
    const [arc, ...neufs] = tirer(ATOUTS, 'arc', [100, 99, 50]);
    expect([arc.qualities.map((q) => q.id), neufs]).toEqual([['de-colere-implacable'], []]);
    expect(poses(ATOUTS, 'arme-simple', [100, 99, 50])).toEqual(['lame-du-givre', 'de-colere-implacable']);
  });
});

describe('Atouts des munitions magiques (ADE II 21 l.282-285)', () => {
  it.each([[54, 'fleche-magique'], [55, 'fleche-de-puissance'], [91, 'fleche-de-vol-infaillible'], [92, 'fleches-de-grele-funeste']])('%i pose %s', (jet, id) =>
    expect(poses('atouts-de-munition-magique', 'fleche', [jet])).toEqual([id]));
});

describe('L’histoire des armes magiques (ADE II 21 l.261-271)', () => {
  const HISTOIRES = 'histoires-d-arme-magique';
  it.each<[string, number[], object[]]>([
    ['aucune importance', [17], []],
    ['usée', [18, 3], [{ id: 'peu-fiable' }]],
    ['de main de maître', [37, 4], [{ id: 'solide', value: 1 }]],
    ['brandie par un tyran', [38], [{ id: 'brandie-par-un-tyran' }]],
    ['hérétique', [51, 2], [{ id: 'heretique', arg: 'ulricain' }]],
    ['ensorcelée, source de Corruption', [52, 1], [{ id: 'source-de-corruption-mineure' }]],
    ['ensorcelée, crainte', [56, 6], [{ id: 'ensorcelee' }]],
    ['prête au combat', [57], [{ id: 'prete-au-combat' }]],
    ['tristement célèbre, les dragons', [74, 3], [{ id: 'tristement-celebre', arg: 'dragons' }]],
    ['tristement célèbre, les fidèles de Nurgle', [80, 6, 2], [{ id: 'tristement-celebre', arg: 'fideles-mortels-de-nurgle' }]],
    ['héritage', [89], [{ id: 'heritage' }]],
    ['recherchée', [96], [{ id: 'recherchee' }]],
    ['chargée d’histoire', [97, 38, 100, 81, 90], [{ id: 'brandie-par-un-tyran' }, { id: 'heritage' }, { id: 'recherchee' }]],
  ])('%s', (_nom, des, attendues) => expect(instances(HISTOIRES, des)).toEqual(attendues));

  it('ensorcelée, 2 à 5 : une Particularité, tirée à +40 (ADE II 21 l.266)', () => {
    const tiree = (d100: number) => tirer(HISTOIRES, 'arme-simple', [54, 3, d100, 1])[0].qualities;
    expect(tiree(1)).toEqual(tirer('particularites-et-maledictions', 'arme-simple', [41, 1])[0].qualities);
    expect(tiree(1)).not.toEqual([]);
  });
});

describe('le type d’arme (ADE II 21 l.187-200)', () => {
  it.each([[50, 'arme-simple'], [51, 'dague'], [65, 'rapiere'], [66, 'hallebarde'], [72, 'lance'], [75, 'epee-batarde'], [78, 'grande-hache'], [83, 'marteau-de-guerre'], [85, 'zweihander'], [90, 'hache-de-lancer'], [98, 'arc'], [100, 'arbalete']])('%i donne %s', (jet, id) =>
    expect(rangees('armes-magiques').find((r) => jet >= r.min! && jet <= r.max!)!.ops).toEqual([{ op: 'giveTrapping', objet: { id } }]));
});

it('chaque capacité magique d’arme ou de munition est posée par une rangée', () => {
  const posees = new Set(effectTables.flatMap((t) => t.entries.flatMap((r) => r.ops.flatMap((o) => (o.op === 'poserDesQualites' ? (o.qualities ?? []).map((q) => q.id) : [])))));
  expect(qualities.filter((q) => !q.malediction && q.artefacts?.some((a) => a === 'arme' || a === 'fleche') && !posees.has(q.id)).map((q) => q.id)).toEqual([]);
});
