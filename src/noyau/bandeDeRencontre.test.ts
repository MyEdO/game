/** Les dangers d'une route : les agresseurs de ses milieux et des routes, sous la valeur de sa région ; et la scène où une
 *  bande tient la place de l'adversaire. MyEdO/game#7502 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { groupsFor } from '../engine/groups';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { candidatsDesMilieux, dangersDeLaRoute, entreeDeLaBande, placeDeLAdversaire, sceneAuxAdversaires } from './bandeDeRencontre';
import { type Scene } from './monde/scene';
import { validateScene } from './validateScene';
import type { MapRoute, WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
type Region = NonNullable<WorldMap['regions']>[number];
const valeur = (v: number) => ({ valeurDesRencontres: v, provenanceDeLaValeurDesRencontres: { maison: 'fixture' } });
const plateau: Scene = { ...emptyScene('scene-test', 24, 16), id: 'plateau', label: 'Le plateau', entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] };
/** Une route du fief, dans la province : les champs de l'un et de l'autre. */
const carte = (province: Partial<Region>, fief: Partial<Region> = {}, route: Pick<MapRoute, 'ambush' | 'voie'> = {}): WorldMap => ({
  id: 'c', label: 'c',
  places: [{ id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'plateau' } }, { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'plateau' } }],
  regions: [{ id: regionDeTest('province'), label: 'Province', milieux: ['foret-temperee'], ...province }, { id: regionDeTest('fief'), label: 'Fief', parent: { id: regionDeTest('province') }, ...fief }],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], region: { id: regionDeTest('fief') }, ...route }],
});
const dangers = (c: WorldMap) => dangersDeLaRoute(c, { id: 'r1' }, cat);

describe('les dangers d’une route', () => {
  it('la valeur se lit à la région la plus interne qui en déclare une, et rien sans elle', () => {
    expect(dangers(carte({}))).toBeUndefined();
    expect(dangers(carte(valeur(3000)))?.valeur).toBe(3000);
    expect(dangers(carte(valeur(3000), valeur(1200)))?.valeur).toBe(1200);
  });

  it('aucun agresseur ne vaut plus que la région, ni n’est une bête domestique ou un patrouilleur', () => {
    const { candidats } = dangers(carte(valeur(3000)))!;
    const tous = candidatsDesMilieux(['foret-temperee', 'route'], cat);
    expect(candidats.length).toBeGreaterThan(0);
    expect(candidats.length).toBeLessThan(tous.length);
    for (const c of candidats) {
      const groupes = groupsFor({ creature: entreeDe('creatures', c.profil, cat) }, cat);
      expect(c.valeur, c.profil).toBeLessThanOrEqual(3000);
      expect(groupes, c.profil).not.toContain('animaux-domestiques');
      expect(groupes, c.profil).not.toContain('patrouilleurs-routiers');
    }
  });
});

describe('la scène aux adversaires', () => {
  it('chacun tient sa case près de la place, dans une copie : la scène reçue reste vierge', () => {
    const place = placeDeLAdversaire(plateau, plateau.encounters[0])!;
    const scene = sceneAuxAdversaires(plateau, place, [{ id: 'rencontre', adversaires: [{ id: 'brigand', count: 3 }] }, { id: 'seconde', adversaires: [{ id: 'jeune-brigand', count: 2 }] }], cat);
    const poses = scene.entities.filter((e) => e.kind === 'personnage').map((e) => `${e.pos.x},${e.pos.y}`);
    expect(new Set(poses).size).toBe(5);
    expect(scene.encounters.map((e) => [e.id, e.members?.length])).toEqual([['rencontre', 3], ['seconde', 2]]);
    expect(plateau.entities.filter((e) => e.kind === 'personnage')).toEqual([]);
  });
});

describe('l’entrée d’une bande (MyEdO/game#6595)', () => {
  it('est la place attendue la plus proche ; une scène qui n’en attend aucune n’en a pas', () => {
    const deux: Scene = { ...plateau, entryPoints: { ...plateau.entryPoints, porte: { x: 2, y: 2 } }, encounters: [...plateau.encounters, { id: 'a-la-porte', adversaire: { id: 'porte' } }] };
    expect(entreeDeLaBande(deux, { x: 3, y: 4 })?.rencontre.id).toBe('a-la-porte');
    expect(entreeDeLaBande(deux, { x: 15, y: 4 })?.rencontre.id).toBe('rencontre');
    expect(entreeDeLaBande({ ...plateau, encounters: [] }, { x: 0, y: 0 })).toBeUndefined();
  });
});

describe('la validation d’une région qui dit la valeur de ses rencontres', () => {
  const embuscade = { ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' } };
  const fautes = (c: WorldMap) => validateScene([plateau], c).filter((w) => w.refId === 'r1').map((w) => w.level);
  it('refuse une route de terre sans embuscade, et une embuscade que rien ne peuple', () => {
    expect(fautes(carte(valeur(3000)))).toEqual(['error']);
    expect(fautes(carte(valeur(1), {}, embuscade))).toEqual(['error']);
    expect(fautes(carte(valeur(3000), {}, embuscade))).toEqual([]);
  });
  it('admet en mer une rencontre qui attend un adversaire (MyEdO/game#8024) ; une rencontre qui nomme ses participants n’en attend aucun', () => {
    expect(fautes(carte({}, {}, { ...embuscade, voie: { id: 'maritime' } }))).toEqual([]);
    const nommee = { adversaire: { id: 'adverse' }, members: [{ entityId: { id: 'pnj' } }] };
    expect(placeDeLAdversaire(plateau, nommee)).toBeUndefined();
  });
  it('ne demande rien à une route dont la région n’en dit aucune', () => {
    expect(fautes(carte({}))).toEqual([]);
  });
});
