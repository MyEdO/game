import { AnimationClip, Bone, BoxGeometry, Group, Mesh, MeshStandardMaterial, NumberKeyframeTrack, PerspectiveCamera, Vector3 } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it, vi } from 'vitest';
import { poserLeBestiaire } from './bestiaire';
import { animerPrise, monterObjetTenu } from './objetTenu';
import type { BaseServie } from './immersion/contrat';
import { poseDeLaVue } from './oeil';
import { PRES_DE_L_OEIL } from './lumiere';

const etat = {
  catalogue: {
    'sizes.json': { footprintSide: { petite: 1, grande: 2 }, radiusM: { petite: 0.4, grande: 1.2 } },
    'planDeBestiaire.json': [
      { id: 'petit', corps: { id: 'bete' }, echelle: 0.8 },
      { id: 'grand', corps: { id: 'bete' }, echelle: 1.2 },
      { id: 'autre', corps: { id: 'ailé' }, echelle: 1 },
    ],
    'materials.json': [{ id: 'ocre', domain: 'couleur', couleur: '#cc8822' }],
  },
  scene: { metresPerTile: 2, dimensions: { w: 5, h: 4 }, layers: [{ z: 0 }, { z: 1, height: Array(20).fill(4) }] },
  party: [],
  battle: { combatants: [
    { id: 'a', creatureId: 'petit-profil', pos: { x: 3, y: 1, h: 2 }, species: 'petit', size: 'petite' },
    { id: 'b', creatureId: 'grand-profil', pos: { x: 1, y: 2 }, species: 'grand', size: 'grande', appearanceOverride: { couleurs: { corps: { id: 'ocre' } } } },
    { id: 'c', pos: { x: 4, y: 3 }, species: 'autre', size: 'petite' },
  ] },
} as unknown as Parameters<typeof poserLeBestiaire>[0];

const base: BaseServie = {
  modele: 'longues-pattes', fichier: 'modele.glb', porteur: { taille: 'petite', echelleDArt: 0.8 },
  clips: { repos: 'souffle' }, surfaces: [{ nom: 'plastron', palette: 'corps' }],
};

const outil = {
  fichier: 'outil.glb',
  source: { os: 'origine', position: [1, 0, 0], rotation: [0, 0, Math.PI / 2] },
} as const;
const prises = {
  main: { os: 'paume', position: [0, 2, 0], rotation: [0, Math.PI / 2, 0] },
  secondaire: { os: 'autre', position: [1, 0, 0], rotation: [0, 0, 0] },
} as const;
const equipement = { profil: 'grand-profil', objets: new Map([['main', outil]] as const) };

it('reconnaît les indicateurs Three des os et meshes chargés par une autre copie du moteur', () => {
  class Os extends Group { readonly isBone = true }
  class Piece extends Group { readonly isMesh = true }
  class Peau extends Piece { readonly isSkinnedMesh = true }
  const origine = new Os(), paume = new Os();
  origine.name = outil.source.os;
  paume.name = prises.main.os;
  origine.add(new Os().add(new Piece()), new Piece());
  const monter = () => monterObjetTenu(paume, origine, outil.source, prises.main);
  monter();
  expect(paume.children).toHaveLength(1);
  expect(paume.children[0].castShadow).toBe(true);
  origine.clear().add(new Peau());
  expect(monter).toThrow('Objet tenu non rigide');
  origine.clear().add(new Piece().add(new Os()));
  expect(monter).toThrow('Objet tenu non rigide');
});

it('transporte le rigide dégainé entre les prises et le laisse suivre le poignet du seul profil inspecté', async () => {
  const origine = new Bone(), paume = new Bone(), piece = new Group();
  origine.name = outil.source.os;
  paume.name = prises.main.os;
  piece.name = 'outil';
  piece.position.set(1, 1, 0);
  piece.rotation.z = Math.PI / 2;
  const bois = new MeshStandardMaterial({ name: 'plastron' });
  const detruire = vi.spyOn(bois, 'dispose');
  piece.add(new Mesh(new BoxGeometry(), bois), new Mesh(new BoxGeometry(), bois));
  const etui = new Mesh(new BoxGeometry(), bois);
  etui.userData.fourreau = true;
  origine.add(new Bone(), piece, etui);
  const scene = new Group().add(paume), objet = new Group().add(origine);
  const animations = [new AnimationClip('souffle', 1, [new NumberKeyframeTrack('paume.position[y]', [0, 1], [0, 1])])];
  const charger = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (fichier) =>
    ({ scene: fichier === outil.fichier ? objet : scene, animations }) as GLTF);
  const ensemble = new Group();
  const vie = await poserLeBestiaire(etat, new Map([['bete', { ...base, prises }]]), ensemble, () => 0, { equipement });
  expect(charger).toHaveBeenCalledTimes(2);
  expect(ensemble.children[0].children.map((o) => o.name)).toEqual(['b']);
  const monte = ensemble.getObjectByName('outil')!;
  expect(monte.parent!.name).toBe('paume');
  expect(monte.parent!.children).toHaveLength(1);
  expect(monte.position.distanceTo(new Vector3(0, 2, -1))).toBeLessThan(1e-6);
  expect(new Vector3(0, 0, 1).applyQuaternion(monte.quaternion).x).toBeCloseTo(1);
  expect(monte.children).toHaveLength(2);
  expect(monte.children.every((m) => m.castShadow && m.receiveShadow)).toBe(true);
  expect((monte.children[0] as Mesh).material).toBe(bois);
  expect(piece.parent).toBe(origine);
  expect(etui.parent).toBe(origine);
  expect(paume.children).toHaveLength(0);
  const avant = monte.getWorldPosition(new Vector3());
  vie!.avancer(0.5);
  expect(monte.getWorldPosition(new Vector3()).y - avant.y).toBeCloseTo(2.25);
  vie!.demonter();
  expect(detruire).toHaveBeenCalledOnce();
});

it('synchronise les formes de la prise au geste du porteur sans entraîner les autres copies', async () => {
  const origine = Object.assign(new Bone(), { name: outil.source.os });
  const paume = Object.assign(new Bone(), { name: prises.main.os });
  const geometrie = new BoxGeometry();
  geometrie.morphAttributes.position = [geometrie.attributes.position.clone()];
  const corde = new Mesh(geometrie), arc = new Group().add(corde);
  arc.name = 'arc';
  const objet = new Group().add(origine.add(arc)), scene = new Group().add(paume);
  const animations = [
    new AnimationClip('repos', 2, [new NumberKeyframeTrack(corde.uuid + '.morphTargetInfluences', [0, 2], [1, 0])]),
    new AnimationClip('souffle', 2, [
      new NumberKeyframeTrack(corde.uuid + '.morphTargetInfluences', [0, 2], [0, 1]),
      new NumberKeyframeTrack('arc.position[x]', [0, 2], [20, 40]),
    ]),
    new AnimationClip('fixe', 2, [new NumberKeyframeTrack('ailleurs.morphTargetInfluences', [0, 2], [0, 1])]),
  ];
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (fichier) =>
    (fichier === outil.fichier ? { scene: objet, animations } : { scene, animations: [new AnimationClip('souffle', 1, [])] }) as GLTF);
  const ensemble = new Group();
  const vie = await poserLeBestiaire(etat, new Map([['bete', { ...base, prises }]]), ensemble, () => 0, { equipement });
  const monte = ensemble.getObjectByName('arc')!;
  const copie = monterObjetTenu(paume, objet, outil.source, prises.main);
  const poids = (piece: typeof monte) => (piece.children[0] as Mesh).morphTargetInfluences;
  expect(animerPrise(copie, animations, 'absent')).toBeUndefined();
  expect(animerPrise(copie, animations, 'fixe')).toBeUndefined();
  const deformer = animerPrise(copie, animations, 'souffle')!;
  const position = copie[0].position.clone();
  for (const phase of [0, 0.5, 1, 0.25]) {
    deformer(phase);
    expect(poids(copie[0])).toEqual([phase]);
    expect(copie[0].position).toEqual(position);
    expect(poids(monte)).toEqual([0]);
  }
  vie!.avancer(0.5);
  expect(poids(monte)).toEqual([0.5]);
  expect(poids(copie[0])).toEqual([0.25]);
  expect(corde.morphTargetInfluences).toEqual([0]);
  vie!.demonter();
});

it('charge un même rigide une seule fois et le monte en deux exemplaires indépendants', async () => {
  const origine = new Bone(), paume = new Bone(), autre = new Bone();
  origine.name = outil.source.os;
  paume.name = prises.main.os;
  autre.name = prises.secondaire.os;
  const lame = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  lame.position.set(...outil.source.position);
  const scene = new Group().add(paume, autre), objet = new Group().add(origine.add(lame));
  const animations = [new AnimationClip('souffle', 1, [])];
  const charger = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (fichier) =>
    ({ scene: fichier === outil.fichier ? objet : scene, animations }) as GLTF);
  const ensemble = new Group();
  const objets = new Map([['main', outil], ['secondaire', outil]] as const);
  const vie = await poserLeBestiaire(etat, new Map([['bete', { ...base, prises }]]), ensemble, () => 0, { equipement: { ...equipement, objets } });
  expect(charger).toHaveBeenCalledTimes(2);
  const premiere = ensemble.getObjectByName(paume.name)!.children[0];
  const seconde = ensemble.getObjectByName(autre.name)!.children[0];
  expect(premiere).not.toBe(seconde);
  expect(premiere.position.toArray()).toEqual(prises.main.position);
  expect(seconde.position.toArray()).toEqual(prises.secondaire.position);
  expect(lame.parent).toBe(origine);
  vie!.demonter();

  const premiereBase = { ...base, prises, objets, prisesOccupees: { souffle: ['main'] } } as const;
  const autreBase = { ...base, prises, objets, prisesOccupees: { souffle: ['secondaire'] } } as const;
  const bases = new Map<string, BaseServie>([['bete', premiereBase], ['ailé', autreBase]]);
  const comparaison = new Group();
  const deux = await poserLeBestiaire(etat, bases, comparaison, () => 0);
  const parPorteur = comparaison.children[0].children.map((o) => [o.name, o.getObjectByName('paume')!.children.length, o.getObjectByName('autre')!.children.length]);
  expect(parPorteur).toEqual([['a', 0, 1], ['b', 0, 1], ['c', 1, 0]]);
  deux!.demonter();

  const explicite = new Group();
  const seule = await poserLeBestiaire(etat, new Map([['bete', { ...base, prises, objets }]]), explicite, () => 0, { equipement });
  expect(explicite.getObjectByName('paume')!.children).toHaveLength(1);
  expect(explicite.getObjectByName('autre')!.children).toHaveLength(0);
  seule!.demonter();
});

it('remplace les armes pendant le geste et libère seulement la pierre au lâcher, à chaque boucle et en pose figée', async () => {
  const scene = new Group().add(new Mesh(new BoxGeometry()), ...Object.values(prises).map(({ os }) => Object.assign(new Bone(), { name: os })));
  const animations = ['souffle', 'jet', 'boire'].map((nom) => new AnimationClip(nom, 2, []));
  const pierre = { ...outil, fichier: 'pierre.glb', fin: 0.52 }, fiole = { ...outil, fichier: 'fiole.glb' };
  const sources = new Map([outil, pierre, fiole].map(({ fichier }) => {
    const piece = new Mesh(new BoxGeometry());
    piece.name = fichier;
    if (fichier === pierre.fichier) piece.position.z = 100;
    return [fichier, new Group().add(Object.assign(new Bone(), { name: outil.source.os }).add(piece))];
  }));
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (fichier) =>
    ({ scene: sources.get(fichier) ?? scene, animations }) as GLTF);
  const corps: BaseServie = {
    ...base, prises, clips: { repos: 'souffle', tir: 'jet', repas: 'boire' },
    objets: new Map([['main', outil], ['secondaire', outil]]),
    prisesOccupees: { jet: ['main', 'secondaire'], boire: ['main'] },
    objetsDeGeste: new Map([
      ['jet', new Map<keyof typeof prises, typeof pierre | typeof fiole>([['main', pierre], ['secondaire', fiole]])],
      ['boire', new Map([['main', fiole]] as const)],
    ]),
  };
  const bases = new Map([['bete', corps]]), ensemble = new Group();
  await expect(poserLeBestiaire(etat, bases, ensemble, () => 0, { role: 'tir', equipement, phase: 1 })).rejects.toThrow('Prise main occupée');
  const poser = (role: 'tir' | 'repas' | 'repos', phase?: number) => poserLeBestiaire(etat, bases, ensemble, () => 0, { role, phase });
  const mains = () => Object.values(prises).map(({ os }) => ensemble.getObjectByName(os)!.children.filter((o) => o.visible).map((o) => o.name));
  const vue = { nom: 'face', regard: 'immersion' as const, case: { x: 0, y: 0 }, lacet: 0, tangage: 0, champDeg: 25 };
  const jet = (await poser('tir'))!;
  expect(mains()).toEqual([[pierre.fichier], [fiole.fichier]]);
  const avant = jet.cadrerLeBestiaire('petit-profil', [vue], 1);
  jet.avancer(1);
  expect(mains()).toEqual([[pierre.fichier], [fiole.fichier]]);
  jet.avancer(0.04);
  expect(mains()).toEqual([[], [fiole.fichier]]);
  expect(sources.get(pierre.fichier)!.getObjectByName(pierre.fichier)!.visible).toBe(true);
  const apres = jet.cadrerLeBestiaire('petit-profil', [vue], 1);
  expect(apres).not.toEqual(avant);
  jet.avancer(1);
  expect(mains()).toEqual([[pierre.fichier], [fiole.fichier]]);
  jet.demonter();
  const fige = (await poser('tir', 0.52))!;
  fige.avancer(1);
  expect(mains()).toEqual([[], [fiole.fichier]]);
  expect(fige.cadrerLeBestiaire('petit-profil', [vue], 1)).toEqual(apres);
  fige.demonter();
  const boire = (await poser('repas', 1))!;
  expect(mains()).toEqual([[fiole.fichier], [outil.fichier]]);
  boire.demonter();
  const repos = (await poser('repos'))!;
  expect(mains()).toEqual([[outil.fichier], [outil.fichier]]);
  repos.demonter();
});

it('refuse la nuée, la main occupée ou absente et l’os de prise introuvable', async () => {
  servirLeCorps();
  const poser = (corps: BaseServie, swarm = false, prise: keyof typeof prises = 'main') => {
    const combatants = [{ ...etat.battle!.combatants[1], swarm }];
    const objets = new Map([[prise, outil]]);
    return poserLeBestiaire({ ...etat, battle: { ...etat.battle!, combatants } }, new Map([['bete', corps]]), new Group(), () => 0, { equipement: { ...equipement, objets } });
  };
  await expect(poser(base, true)).rejects.toThrow('hors nuée');
  await expect(poser(base)).rejects.toThrow('Prise main absente');
  await expect(poser({ ...base, prises, prisesOccupees: { souffle: ['main'] } })).rejects.toThrow('Prise main occupée');
  await expect(poser(base, false, 'secondaire')).rejects.toThrow('Prise secondaire absente');
  await expect(poser({ ...base, prises, prisesOccupees: { souffle: ['secondaire'] } }, false, 'secondaire')).rejects.toThrow('Prise secondaire occupée');
  await expect(poser({ ...base, prises, prisesOccupees: { souffle: ['main'] } }, false, 'secondaire')).rejects.toThrow('Os de prise absent');
  await expect(poser({ ...base, prises })).rejects.toThrow('Os de prise absent');
});

function servirLeCorps() {
  const matiere = new MeshStandardMaterial({ name: 'plastron' });
  const scene = new Group().add(new Mesh(new BoxGeometry(), matiere));
  const animations = [
    new AnimationClip('souffle', 1, [new NumberKeyframeTrack('.position[y]', [0, 0.5, 1], [0, 0.1, 0])]),
    new AnimationClip('chute', 1, [new NumberKeyframeTrack('.position[y]', [0, 1], [0, -1])]),
  ];
  return vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue({ scene, animations } as GLTF);
}

it('charge le corps une fois, pose ses seuls porteurs à leur échelle et laisse chacun respirer dans sa palette', async () => {
  const charger = servirLeCorps(), ensemble = new Group();
  const vie = await poserLeBestiaire(etat, new Map([['bete', base]]), ensemble, () => 3);
  expect(charger).toHaveBeenCalledExactlyOnceWith(base.fichier);
  const [a, b] = ensemble.children[0].children;
  expect(ensemble.children[0].children.map((o) => o.name)).toEqual(['a', 'b']);
  expect(a.position.toArray()).toEqual([6, 5, 2]);
  expect(b.position.toArray()).toEqual([3, 3, 5]);
  expect(a.scale.x).toBe(1);
  expect(b.scale.x).toBeCloseTo(4.5);
  const couleur = (o: typeof a) => (o.children[0].children[0] as Mesh<BoxGeometry, MeshStandardMaterial>).material.color.getHexString();
  expect([couleur(a), couleur(b)]).toEqual(['ffffff', 'cc8822']);
  vie!.avancer(0.5);
  expect(a.children[0].position.y).toBeCloseTo(0.1);
  expect(b.children[0].position.y).toBeCloseTo(0.1);
  vie!.demonter();
  expect(ensemble.children).toEqual([]);
});

it('cadre le profil demandé à sa taille réelle, sans couper les coins au plan proche', async () => {
  servirLeCorps();
  const ensemble = new Group();
  const vie = await poserLeBestiaire(etat, new Map([['bete', base]]), ensemble, () => 0);
  const vue = { nom: 'profil', regard: 'immersion' as const, case: { x: 0, y: 0 }, lacet: 315, tangage: -20, champDeg: 28 };
  for (const [id, profil, taille] of [['a', 'petit-profil', 0.01], ['b', 'grand-profil', 4.5]] as const) {
    const corps = ensemble.getObjectByName(id)!;
    corps.scale.setScalar(taille);
    const [cadre] = vie!.cadrerLeBestiaire(profil, [vue], 0.75);
    const { position, rotation } = poseDeLaVue(cadre, 2, cadre.oeilM!);
    const camera = new PerspectiveCamera(cadre.champDeg, 0.75, PRES_DE_L_OEIL, 100);
    camera.position.copy(position);
    camera.rotation.copy(rotation);
    camera.updateMatrixWorld();
    expect(position.y).toBeGreaterThan(corps.position.y);
    if (id === 'a') {
      for (const x of [5, 7]) for (const z of [1, 3]) {
        expect(new Vector3(x, 2, z).project(camera).z).toBeGreaterThan(-1);
      }
      expect(camera.fov).toBeLessThan(vue.champDeg);
    } else expect(camera.fov).toBe(vue.champDeg);
    const bornes = [-taille / 2, taille / 2];
    let occupation = 0;
    for (const x of bornes) for (const y of bornes) for (const z of bornes) {
      const point = new Vector3(x, y, z).add(corps.position).project(camera);
      expect(Math.max(...point.toArray().map(Math.abs))).toBeLessThan(1);
      occupation = Math.max(occupation, Math.abs(point.x), Math.abs(point.y));
    }
    expect(occupation).toBeCloseTo(0.83, 6);
  }
  vie!.demonter();
});

it('additionne le plancher, le relief et le vol en mètres, y compris sous chaque membre de la nuée', async () => {
  servirLeCorps();
  const ensemble = new Group();
  const combatants = etat.battle!.combatants.slice(0, 2).map((c, i) => ({
    ...c, pos: { x: 1, y: 1, z: 1 }, altitude: 10, swarm: i === 1,
  }));
  const vie = await poserLeBestiaire({ ...etat, battle: { ...etat.battle!, combatants } }, new Map([['bete', base]]), ensemble, (x) => x / 2);
  const [seul, nuee] = ensemble.children[0].children;
  expect(seul.position.y).toBeCloseTo(4 + 1 + 3.048);
  for (const { position } of nuee.children) {
    expect(nuee.position.y + position.y).toBeCloseTo(4 + (nuee.position.x + position.x) / 2 + 3.048);
  }
  vie!.demonter();
});

it('tient les silhouettes de la nuée dans son emprise et décale leur respiration', async () => {
  const charger = servirLeCorps(), ensemble = new Group();
  const combatants = [{ ...etat.battle!.combatants[0], swarm: true }];
  const vie = await poserLeBestiaire({ ...etat, battle: { ...etat.battle!, combatants } }, new Map([['bete', base]]), ensemble, () => 0);
  expect(charger).toHaveBeenCalledOnce();
  const betes = ensemble.getObjectByName('a')!.children;
  expect(betes.length).toBeGreaterThan(1);
  for (const { position, scale } of betes) {
    expect(Math.hypot(position.x, position.z) + scale.x * Math.SQRT1_2).toBeLessThanOrEqual(0.4);
  }
  const poses = () => betes.map((b) => b.children[0].position.y);
  const avant = poses();
  expect(new Set(avant).size).toBeGreaterThan(1);
  vie!.avancer(0.1);
  expect(poses()).not.toEqual(avant);
  vie!.demonter();
});

it('ne demande pas le corps d’un adversaire hors de vue du groupe', async () => {
  const charger = servirLeCorps(), ensemble = new Group();
  const combatants = [{ ...etat.battle!.combatants[0], camp: 'ennemis' as const }];
  const partie = { ...etat, scene: null, party: etat.battle!.combatants.slice(1), battle: { ...etat.battle!, combatants } };
  await poserLeBestiaire(partie, new Map([['bete', base]]), ensemble, () => 0);
  expect(charger).not.toHaveBeenCalled();
  expect(ensemble.children).toEqual([]);
});

it('un clip annoncé absent du fichier interdit le montage de la rencontre', async () => {
  servirLeCorps();
  const ensemble = new Group();
  await expect(poserLeBestiaire(etat, new Map([['bete', { ...base, clips: { repos: 'absent' } }]]), ensemble, () => 0))
    .rejects.toThrow('longues-pattes');
  expect(ensemble.children).toEqual([]);
});

it('choisit les têtes de la fiche avant le portrait et le corps, sans suivre les blessures', async () => {
  const charger = servirLeCorps();
  const profil = 'petit-profil', cle = 'bete--profil--petit-profil';
  const sujet = { ...etat.battle!.combatants[0], traits: [{ id: 'tetes-multiples' as const, value: 3 }] };
  const battle = { ...etat.battle!, combatants: [sujet] };
  const bases = new Map([
    ['bete', base], [cle, { ...base, fichier: 'portrait.glb' }],
    [cle + '--tetes-3', { ...base, fichier: 'trois.glb' }], [cle + '--tetes-5', { ...base, fichier: 'cinq.glb' }],
  ]);
  async function chargerAvec(tetes: number | undefined, attendu: string) {
    const traits = tetes === undefined ? [] : [{ id: 'tetes-multiples', value: tetes }];
    const catalogue = { ...etat.catalogue, 'creatures.json': [{ id: profil, traits }] } as unknown as typeof etat.catalogue;
    charger.mockClear();
    const vie = await poserLeBestiaire({ ...etat, catalogue, battle }, bases, new Group(), () => 0);
    expect(charger).toHaveBeenCalledExactlyOnceWith(attendu);
    vie!.demonter();
  }
  await chargerAvec(5, 'cinq.glb');
  await chargerAvec(undefined, 'portrait.glb');
  await chargerAvec(7, 'portrait.glb');
  bases.delete(cle);
  await chargerAvec(7, base.fichier);
});

it('charge uniquement le portrait de l’habitant demandé et le cadre à phase fixe avec un autre profil de sa race', async () => {
  const charger = servirLeCorps(), ensemble = new Group();
  const catalogue = { ...etat.catalogue, 'planDeBestiaire.json': [
    { id: 'petit', race: { id: 'commune' }, echelle: 0.8 },
    { id: 'grand', race: { id: 'commune' }, echelle: 1.2 },
  ] } as unknown as typeof etat.catalogue;
  const [a, b, c] = etat.battle!.combatants;
  const combatants = [a, b, { ...a, id: 'sans-profil', creatureId: undefined }, { ...c, creatureId: 'sans-plan' }];
  const partie = { ...etat, catalogue, battle: { ...etat.battle!, combatants } };
  const bases = new Map<string, BaseServie>([
    ['humanoide', base], ['habitant', base], ['commune', base], ['habitant--profil--sans-plan', base],
  ]);
  expect(await poserLeBestiaire(partie, bases, ensemble, () => 0)).toBeUndefined();
  expect(charger).not.toHaveBeenCalled();
  const grand = { ...base, fichier: 'grand.glb', porteur: { taille: 'grande' as const, echelleDArt: 1.2 } };
  bases.set('habitant--profil--grand-profil', grand);
  const seul = await poserLeBestiaire(partie, bases, ensemble, () => 0, { role: 'repos', phase: 0.25 });
  expect(charger).toHaveBeenCalledExactlyOnceWith(grand.fichier);
  expect(ensemble.children[0].children.map(o => o.name)).toEqual(['b']);
  const portrait = ensemble.getObjectByName('b')!.children[0];
  expect((portrait.children[0] as Mesh<BoxGeometry, MeshStandardMaterial>).material.color.getHexString()).toBe('ffffff');
  expect(portrait.position.y).toBeCloseTo(0.05);
  seul!.avancer(0.25);
  expect(portrait.position.y).toBeCloseTo(0.05);
  seul!.demonter();

  bases.set('habitant--profil--petit-profil', { ...base, fichier: 'petit.glb' });
  const paire = await poserLeBestiaire(partie, bases, ensemble, () => 0);
  expect(ensemble.children[0].children.map(o => [o.name, o.scale.x])).toEqual([['a', 1], ['b', 1]]);
  const vue = { nom: 'face', regard: 'immersion' as const, case: { x: 0, y: 0 }, lacet: 0, tangage: 0, champDeg: 25 };
  const [cadre] = paire!.cadrerLeBestiaire('petit-profil', [vue], 1, 'grand-profil');
  paire!.placer(cadre);
  const [petitPose, grandPose] = ensemble.children[0].children;
  expect(petitPose.position.y).toBe(grandPose.position.y);
  expect(petitPose.position.distanceTo(grandPose.position)).toBeGreaterThan(1);
  paire!.demonter();
});

it('cadre deux porteurs d’une anatomie en chargeant la version du profil à sa propre échelle', async () => {
  const charger = servirLeCorps(), ensemble = new Group();
  const propre = { ...base, fichier: 'grand.glb', porteur: { taille: 'grande' as const, echelleDArt: 1.2 } };
  const vie = await poserLeBestiaire(etat, new Map([['bete', base], ['bete--profil--grand-profil', propre]]), ensemble, () => 0);
  expect(charger).toHaveBeenCalledTimes(2);
  expect(charger).toHaveBeenCalledWith(base.fichier);
  expect(charger).toHaveBeenCalledWith(propre.fichier);
  const [a, b] = ensemble.children[0].children;
  expect([a.scale.x, b.scale.x]).toEqual([1, 1]);
  const vue = { nom: 'face', regard: 'immersion' as const, case: { x: 0, y: 0 }, lacet: 0, tangage: 0, champDeg: 25 };
  const [cadre] = vie!.cadrerLeBestiaire('petit-profil', [vue], 1, 'grand-profil');
  expect(cadre.case.x * 2).toBeCloseTo((a.position.x + b.position.x) / 2);
  expect(() => vie!.cadrerLeBestiaire('petit-profil', [vue], 1, 'sans-corps')).toThrow('sans-corps');
  vie!.demonter();
});

it.each([[1, 4.5], [0.08, 0.12]])('sépare les deux silhouettes de %s et %s m à même profondeur et retrouve les positions du portrait seul', async (petit, grand) => {
  servirLeCorps();
  const ensemble = new Group();
  const vie = (await poserLeBestiaire(etat, new Map([['bete', base]]), ensemble, () => 0))!;
  const corps = ensemble.children[0].children;
  corps[0].scale.setScalar(petit);
  corps[1].scale.setScalar(grand);
  const positions = () => corps.map((o) => o.position.toArray());
  const depart = positions();
  const vues = [0, 90, 315].map((lacet) => ({
    nom: String(lacet), regard: 'immersion' as const, case: { x: 0, y: 0 }, lacet, tangage: -15, champDeg: 28,
  }));
  const cadres = vie.cadrerLeBestiaire('petit-profil', vues, 1, 'grand-profil');
  expect(positions()).toEqual(depart);
  for (const cadre of [...cadres, cadres[0]]) {
    vie.placer(cadre);
    const { position, rotation } = poseDeLaVue(cadre, 2, cadre.oeilM!);
    const camera = new PerspectiveCamera(cadre.champDeg, 1, PRES_DE_L_OEIL, 100);
    camera.position.copy(position);
    camera.rotation.copy(rotation);
    camera.updateMatrixWorld();
    const [a, b] = corps;
    expect(a.position.y).toBe(b.position.y);
    const profondeur = (p: Vector3) => p.clone().applyMatrix4(camera.matrixWorldInverse).z;
    expect(profondeur(a.position)).toBeCloseTo(profondeur(b.position));
    const bords: number[][] = [[], []];
    let occupation = 0;
    for (const [i, objet] of corps.entries()) {
      const rayon = objet.scale.x / 2;
      const limites = (v: number) => [2 * Math.round((v - rayon) / 2) - 1, 2 * Math.round((v + rayon) / 2) + 1];
      for (const x of limites(objet.position.x)) for (const z of limites(objet.position.z)) {
        expect(profondeur(new Vector3(x, objet.position.y, z))).toBeLessThan(-PRES_DE_L_OEIL);
      }
      for (const x of [-rayon, rayon]) for (const y of [-rayon, rayon]) for (const z of [-rayon, rayon]) {
        const point = new Vector3(x, y, z).add(objet.position).project(camera);
        expect(Math.max(...point.toArray().map(Math.abs))).toBeLessThan(1);
        occupation = Math.max(occupation, Math.abs(point.x), Math.abs(point.y));
        bords[i].push(point.x);
      }
    }
    expect(Math.max(...bords[0])).toBeLessThan(Math.min(...bords[1]));
    expect(occupation).toBeCloseTo(0.83, 6);
  }
  const [solo] = vie.cadrerLeBestiaire('petit-profil', vues, 1);
  vie.placer(solo);
  expect(positions()).toEqual(depart);
  vie.demonter();
});

it.each([
  ['marche en boucle', { role: 'marche' }, 0, 0.05, 0.05],
  ['début de marche figé', { role: 'marche', phase: 0 }, 0, 0, 0],
  ['mort jouée une fois', { role: 'mort' }, 0, -0.25, -1],
  ['fin de mort figée', { role: 'mort', phase: 1 }, -1, -1, -1],
  ['combattant déjà mort', undefined, -1, -1, -1],
] as const)('lit le geste du bestiaire selon la phase demandée (%s)', async (_, instant, debut, quart, suite) => {
  servirLeCorps();
  const ensemble = new Group();
  const bases = new Map([['bete', { ...base, clips: { marche: 'souffle', mort: 'chute' } }]]);
  const combatants = [{ ...etat.battle!.combatants[0], dead: true }];
  const vie = await poserLeBestiaire({ ...etat, battle: { ...etat.battle!, combatants } }, bases, ensemble, () => 0, instant);
  const corps = ensemble.getObjectByName('a')!.children[0];
  expect(corps.position.y).toBeCloseTo(debut);
  vie!.avancer(0.25);
  expect(corps.position.y).toBeCloseTo(quart);
  vie!.avancer(1);
  expect(corps.position.y).toBeCloseTo(suite);
  vie!.demonter();
});

it('inspecte un geste à phase constante dans toutes les vues du bestiaire', async () => {
  servirLeCorps();
  const ensemble = new Group();
  const bases = new Map([['bete', { ...base, clips: { melee: 'souffle' } }]]);
  const vie = await poserLeBestiaire(etat, bases, ensemble, () => 0, { role: 'melee', phase: 0.25 });
  const a = ensemble.children[0].children[0].children[0];
  expect(a.position.y).toBeCloseTo(0.05);
  vie!.avancer(0.17);
  expect(a.position.y).toBeCloseTo(0.05);
  vie!.demonter();
  await expect(poserLeBestiaire(etat, bases, ensemble, () => 0, { role: 'tir', phase: 1 })).rejects.toThrow('tir');
  await expect(poserLeBestiaire(etat, bases, ensemble, () => 0, { role: 'melee', phase: NaN })).rejects.toThrow('Phase');
});
