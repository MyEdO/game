/** Les tableaux d'armes et de munitions magiques, tirés sur l'objet en jeu. ADE II 04 l.189-287 */
import { describe, expect, it } from 'vitest';
import { effectTables, qualities } from './index';
import { applyOps, type GameOp } from '../engine/ops';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import type { ItemInstance } from '../engine/types';

type IdDeTable = NonNullable<Extract<GameOp, { op: 'rollTable' }>['table']>['id'];
const ATOUTS = 'atouts-d-arme-magique';
/** Les objets du trouveur de `id` après le tirage de `table` sur les dés `des` : l'objet en jeu, puis les neufs. */
function tirer(table: IdDeTable, id: string, des: number[]): ItemInstance[] {
  const objet = { ...itemFromTrappingById(id, idsDeTest)!, qualities: [] };
  const c = combattantDeTest({ id: 'trouveur', kind: 'heros', items: [objet] });
  applyOps(c, [{ op: 'rollTable', table: { id: table } }], { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite(des), objet: objet.uid });
  return c.items!;
}
const poses = (table: IdDeTable, id: string, des: number[]) => tirer(table, id, des)[0].qualities.map((q) => q.id);
const rangees = (id: string) => effectTables.find((t) => t.id === id)!.entries;

describe('Atouts d’armes magiques (ADE II 04 l.220-251)', () => {
  it.each([[19, ['magique']], [20, ['dissimulee-dans-l-ombre']], [39, ['taillee-dans-la-rage']], [66, ['d-habilite-et-de-ruse']], [87, ['du-bord-le-plus-tranchant']], [98, ['d-apparence-evolutive']], [99, ['lame-du-givre']]])(
    '%i pose %j', (jet, ids) => expect(poses(ATOUTS, 'arme-simple', [jet])).toEqual(ids));

  it('légendaire : deux autres lancers, les doublons perdus (l.251)', () => {
    expect(poses(ATOUTS, 'arme-simple', [100, 22, 50])).toEqual(['dissimulee-dans-l-ombre', 'de-colere-implacable']);
    expect(poses(ATOUTS, 'arme-simple', [100, 22, 22])).toEqual(['dissimulee-dans-l-ombre']);
  });
  it('légendaire en chaîne : cinq capacités au plus (l.251)', () => {
    expect(poses(ATOUTS, 'arme-simple', [100, 100, 100, 100, 100, 21, 25, 29, 33, 37, 41])).toHaveLength(5);
  });

  it.each([['arc', 'fleche'], ['arbalete', 'carreau']])('givre sur %s : 1d10 munitions neuves le portent, pas l’arme (l.250)', (arme, munition) => {
    const [tenue, ...neufs] = tirer(ATOUTS, arme, [99, 7]);
    expect(tenue.qualities).toEqual([]);
    expect(neufs.map((i) => [i.trappingId, i.qty, i.qualities.some((q) => q.id === 'lame-du-givre')])).toEqual([[munition, 7, true]]);
  });
  it('givre sur une arme de jet, qu’aucune munition ne charge : l’arme le porte', () => {
    expect(poses(ATOUTS, 'hache-de-lancer', [99])).toEqual(['lame-du-givre']);
  });
  it('givre tiré d’une arme légendaire à distance : ignoré (l.250)', () => {
    const [arc, ...neufs] = tirer(ATOUTS, 'arc', [100, 99, 50]);
    expect([arc.qualities.map((q) => q.id), neufs]).toEqual([['de-colere-implacable'], []]);
    expect(poses(ATOUTS, 'arme-simple', [100, 99, 50])).toEqual(['lame-du-givre', 'de-colere-implacable']);
  });
});

describe('Atouts des munitions magiques (ADE II 04 l.284-287)', () => {
  it.each([[54, 'fleche-magique'], [55, 'fleche-de-puissance'], [91, 'fleche-de-vol-infaillible'], [92, 'fleches-de-grele-funeste']])('%i pose %s', (jet, id) =>
    expect(poses('atouts-de-munition-magique', 'fleche', [jet])).toEqual([id]));
});

describe('le type d’arme (ADE II 04 l.189-203 ; Archives of the Empire II 06 l.204-212)', () => {
  it.each([[50, 'arme-simple'], [51, 'dague'], [65, 'rapiere'], [66, 'hallebarde'], [72, 'lance'], [75, 'epee-batarde'], [78, 'grande-hache'], [83, 'marteau-de-guerre'], [85, 'zweihander'], [90, 'hache-de-lancer'], [98, 'arc'], [100, 'arbalete']])('%i donne %s', (jet, id) =>
    expect(rangees('armes-magiques').find((r) => jet >= r.min! && jet <= r.max!)!.ops).toEqual([{ op: 'giveTrapping', objet: { id } }]));
});

it('chaque capacité magique d’arme ou de munition est posée par une rangée', () => {
  const posees = new Set(effectTables.flatMap((t) => t.entries.flatMap((r) => r.ops.flatMap((o) => (o.op === 'poserDesQualites' ? (o.qualites ?? []).map((q) => q.id) : [])))));
  expect(qualities.filter((q) => q.artefacts?.some((a) => a === 'arme' || a === 'fleche') && !posees.has(q.id)).map((q) => q.id)).toEqual([]);
});
