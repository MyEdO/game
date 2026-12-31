import { describe, it, expect } from 'vitest';
import { lieuNu, memoByRef, memoByRefDeps } from './sceneMemo';
import { memoByDeps } from '../../lib/memoParIdentite';
import { emptyScene, type Scene } from './scene';
import { seatSlotsOf } from './seating';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../data/schemas/props.types';
import { LIVRE_DE_SCENE } from './sceneCatalogue.testkit';

describe('memoByRef — le contrat d’identité, tenu par le gel en développement et en test', () => {
  it('une clé mémorisée est gelée en profondeur : une écriture en place LÈVE', () => {
    const cle = { entities: [{ id: 'a', pos: { x: 1, y: 2 } }], dimensions: { w: 3, h: 1 } };
    const nombre = memoByRef((k: typeof cle) => k.entities.length);
    expect(nombre(cle)).toBe(1);
    expect(() => { cle.entities.push({ id: 'b', pos: { x: 0, y: 0 } }); }).toThrow(TypeError);
    expect(() => { cle.entities[0].pos.x = 7; }).toThrow(TypeError);
    expect(() => { (cle as { dimensions: unknown }).dimensions = { w: 9, h: 9 }; }).toThrow(TypeError);
  });

  it('memoByRefDeps gèle sa clé de la même façon', () => {
    const cle = { tiles: ['herbe'] };
    const lire = memoByRefDeps<typeof cle, string>();
    expect(lire(cle, [1], () => cle.tiles[0])).toBe('herbe');
    expect(() => { cle.tiles[0] = 'eau'; }).toThrow(TypeError);
  });

  it('une instance de classe n’est ni gelée ni parcourue', () => {
    const index = new Map<string, number>();
    const cle = { index, dejaVus: new Set<string>() };
    memoByRef((k: typeof cle) => k.index.size)(cle);
    index.set('a', 1);
    cle.dejaVus.add('a');
    expect(Object.isFrozen(index)).toBe(false);
    expect(index.get('a')).toBe(1);
  });
});

describe('memoByRef et memoByRefDeps — identités des catalogues privés', () => {
  it('memoByRef retient séparément deux catalogues de même contenu', () => {
    // Le mémo gèle sa clé. Ces deux catalogues ne portent aucun document du banc.
    const a = catalogueDeTest({});
    const b = catalogueDeTest({});
    const lire = memoByRef((cat: Catalogue) => ({ cat }));
    const va = lire(a);
    const vb = lire(b);
    expect(vb).not.toBe(va);
    expect(vb.cat).toBe(b);
    expect(lire(a)).toBe(va);
    expect(lire(b)).toBe(vb);
  });

  it('memoByRefDeps change de variante par scène quand son catalogue change', () => {
    const a = catalogueDeTest(LIVRE_DE_SCENE);
    const b = catalogueDeTest(LIVRE_DE_SCENE);
    const premiere = emptyScene('premiere', 3, 3, a);
    const seconde = emptyScene('seconde', 3, 3, a);
    const memo = memoByRefDeps<Scene, { catalogue: Catalogue }>();
    const lire = (scene: Scene, catalogue: Catalogue) => memo(scene, [catalogue], () => ({ catalogue }));
    const initial = lire(premiere, a);
    const autreScene = lire(seconde, a);
    const autreCatalogue = lire(premiere, b);
    expect(autreCatalogue).not.toBe(initial);
    expect(autreCatalogue.catalogue).toBe(b);
    expect(lire(premiere, b)).toBe(autreCatalogue);
    expect(lire(seconde, a)).toBe(autreScene);
    const retour = lire(premiere, a);
    expect(retour.catalogue).toBe(a);
    expect(lire(premiere, a)).toBe(retour);
  });
});

it('les places du même meuble suivent le catalogue reçu et sont retenues à catalogue identique', () => {
  const siege: Omit<PropData, 'id'> & { id: string } = {
    type: 'props', id: 'siege-de-fixture', label: 'Siège',
    volume: { capIdentite: 'S', primitives: [] },
    seatSlots: [{ id: 'place-1', anchor: { xM: 0, yM: 0, hM: 0.45 }, facing: 'S', approach: { x: 0, y: -1 } }],
  };
  const avecPlace = catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [siege] });
  const sansPlace = catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [{ ...siege, seatSlots: [] }] });
  const scene: Scene = { ...emptyScene('places', 6, 6, avecPlace), entities: [{ id: 'siege', kind: 'prop', decor: { id: siege.id }, pos: { x: 2, y: 2 } }] };
  const places = seatSlotsOf(scene, 'siege', avecPlace);
  expect(places).toHaveLength(1);
  expect(seatSlotsOf(scene, 'siege', avecPlace)).toBe(places);
  expect(seatSlotsOf(scene, 'siege', sansPlace)).toEqual([]);
  expect(seatSlotsOf(scene, 'siege', avecPlace)).toEqual(places);
});

describe('memoByDeps — une variante, par identité de ses dépendances', () => {
  const a = { n: 1 };
  const b = { n: 2 };

  it('le même jeu rend le même objet sans rappeler le constructeur', () => {
    const memo = memoByDeps<{ somme: number }>();
    let appels = 0;
    const bati = (): { somme: number } => (appels++, { somme: a.n + b.n });
    const premier = memo([a, b], bati);
    expect(memo([a, b], bati)).toBe(premier);
    expect(appels).toBe(1);
  });

  it('un jeu qui diffère par une position, ou par sa longueur, rebâtit', () => {
    const memo = memoByDeps<object>();
    const premier = memo([a, b], () => ({}));
    const parPosition = memo([a, { n: 2 }], () => ({}));
    expect(parPosition).not.toBe(premier);
    const parLongueur = memo([a], () => ({}));
    expect(parLongueur).not.toBe(parPosition);
    expect(memo([a, undefined], () => ({}))).not.toBe(parLongueur);
  });

  it('le constructeur reçoit null la première fois, puis la variante précédente, ses dépendances et sa valeur', () => {
    const memo = memoByDeps<{ v: number }>();
    const recus: unknown[] = [];
    const premier = memo([a], (precedent) => (recus.push(precedent), { v: 1 }));
    const depsSuivantes = [b];
    memo(depsSuivantes, (precedent) => (recus.push(precedent), { v: 2 }));
    expect(recus[0]).toBeNull();
    expect(recus[1]).toEqual({ deps: [a], value: premier });
    expect((recus[1] as { value: unknown }).value).toBe(premier);
    expect((recus[1] as { deps: unknown[] }).deps[0]).toBe(a);
  });
});

describe('lieuNu — le lieu sans ses personnes', () => {
  const personnage = { kind: 'personnage', id: 'pnj', pos: { x: 1, y: 0 } } as Scene['entities'][number];
  const decor = { kind: 'prop', id: 'decor', pos: { x: 2, y: 0 } } as Scene['entities'][number];
  const depart: Scene = { ...emptyScene('lieu', 4, 1), entities: [personnage, decor] };

  it('un personnage qui part, bouge ou s’assied laisse le même lieu', () => {
    const lieu = lieuNu(depart);
    expect(lieu.entities).toEqual([decor]);
    expect(lieuNu({ ...depart, entities: [decor] })).toBe(lieu);
    expect(lieuNu({ ...depart, entities: [{ ...personnage, pos: { x: 3, y: 0 } }, decor] })).toBe(lieu);
    expect(lieuNu({ ...depart, seatAssignments: {} })).toBe(lieu);
  });

  it('un décor changé, un drapeau levé ou un sol refait font un autre lieu', () => {
    const lieu = lieuNu(depart);
    expect(lieuNu({ ...depart, entities: [personnage, { ...decor, pos: { x: 3, y: 0 } }] })).not.toBe(lieu);
    expect(lieuNu({ ...depart, entities: [personnage] })).not.toBe(lieu);
    expect(lieuNu({ ...depart, flags: { ...depart.flags, ouverte: true } })).not.toBe(lieu);
    expect(lieuNu({ ...depart, layers: [...depart.layers] })).not.toBe(lieu);
  });
});
