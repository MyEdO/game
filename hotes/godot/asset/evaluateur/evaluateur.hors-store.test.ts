// L'évaluateur d'une base 3D et de ses éléments (#2972) : chargement sans DOM, manifeste de base, gabarit, échantillonnage, gardes.
import { describe, expect, it } from 'vitest';
import {
  AnimationClip,
  Bone,
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Matrix4,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { ecrireGlb, lireConteneur, lireGlb } from '../glb.ts';
import { chargerScene } from './chargement.ts';
import { peauDeLaTenue } from './corps.ts';
import { COUCHES, type Couche } from '../couches.ts';
import { echantillonner, instants, poseDeRepos } from './echantillonnage.ts';
import { etendreLaPortee, evaluer } from './evaluer.ts';
import { appliquerGabarit, poserFormes } from './gabarit.ts';
import { nomDeCleDuGabarit, poidsDuGabarit, poseDuGabarit, sensCuitsDuGabarit } from '../gabarit.ts';
import { FACTEURS_NEUTRES } from '../facteursDuGabarit.ts';
import { CORPULENCE, FEMININ } from '../silhouettes.ts';
import { validerManifesteDeBase, type CodeDEcartDeBase } from '../manifesteDeBase.ts';
import { gardeBudget, trianglesDe } from './gardes/budget.ts';
import { gardeEchelleDuRigide, rigidesTenus } from './gardes/echelleDuRigide.ts';
import { gardeEnroulement } from './gardes/enroulement.ts';
import { gardeTranchantDuRigide, TOLERANCE_TRANCHANT_M } from './gardes/tranchantDuRigide.ts';
import { aretesDe, ETIREMENT_EN_CLIP, gardeEtirement, gardeEtirementAuRepos, mesurerEtirement } from './gardes/etirement.ts';
import { libellesDesMeshes } from './ecart.ts';
import { deLaPortee } from './temoin.ts';
import { gardePiedsAuSol, plusBas, SOL_TOLERANCE_M } from './gardes/piedsAuSol.ts';
import { gardePistesDEchelle } from './gardes/pistesDEchelle.ts';
import { gardePoids, INFLUENCES_MAX } from './gardes/poids.ts';
import { etenduesDesSegments, gardeSegments } from './gardes/segments.ts';
import { jouet } from '../../../../scripts/personnage-3d/base/gabarit.testkit.ts';
import { BORNES } from '../gabarit.testkit.ts';
import { preparerGabarit } from '../../../../scripts/personnage-3d/base/gabarit.ts';
import { ATTACHE, TABLE, glbFabrique, manifesteDe, osLibres } from './glbFabrique.testkit.ts';
import { clip, cylindre, gabaritEtAppuis, sceneDuJouet } from './evaluateur.testkit.ts';

describe('repos posé A·P (#3104)', () => {
  it.each(['repos', 'propre à chaque os'] as const)('reconstruit H5 par les clés cuites et les binds compensés, bind %s', (bind) => {
    for (const etat of [{ legs: 0.62, arms: 1.6, head: 1.9 }, { legs: 1.3, arms: 1.4, head: 1.2 },
      { legs: BORNES.legs.min }, { legs: BORNES.legs.max, arms: 1.6, head: 1.9 }, {}, { legs: 0.8 },
      { legs: 1.3, arms: 1.4, head: 1.2, sl: 1.15 }, { legs: 0.62, arms: 1.6, head: 1.9, sl: 0.85 }]) {
      const c = jouet();
      if (bind === 'propre à chaque os') c.squelette.boneInverses = c.squelette.bones.map((b, i) =>
        b.matrixWorld.clone().multiply(new Matrix4().makeRotationZ(0.1 * i).setPosition(0.01 * i, 0, 0)).invert());
      const facteurs = { ...FACTEURS_NEUTRES, ...etat }, h5 = preparerGabarit(c);
      const poidsSil = { feminin: 0.4, carrure_moins: 0.8, carrure_plus: 1, corpulence: 0.55 };
      const cles = sensCuitsDuGabarit(BORNES).flatMap(({ cle, sens }) => [h5.cuire(cle, sens), ...c.silhouettes.map((s) => h5.cuire(cle, sens, s))]);
      const repos = c.positions.map((p, i) => c.silhouettes.reduce((v, s) => v.addScaledVector(s.deltas[i], poidsSil[s.nom as keyof typeof poidsSil]), p.clone()));
      const direct = h5.resoudre(facteurs, repos);
      const peau = c.squelette.bones.map((b, i) => b.matrixWorld.clone().multiply(c.squelette.boneInverses[i]));
      const avant = c.squelette.bones[0].matrixWorld.clone();
      const { scene, mesh, manifeste } = sceneDuJouet(c, [...c.silhouettes, ...cles]);
      appliquerGabarit(scene, facteurs, manifeste, poidsSil);
      poserFormes(scene, { ...poidsSil, ...poidsDuGabarit(facteurs, BORNES, poidsSil) });
      scene.updateMatrixWorld(true);
      const a = c.squelette.bones[0].matrixWorld.clone().multiply(avant.invert());
      const max = Math.max(...direct.map((p, i) => {
        const reference = c.poids[i].reduce((v, [b, w]) => v.addScaledVector(p.clone().applyMatrix4(peau[b]), w), new Vector3()).applyMatrix4(a);
        return mesh.getVertexPosition(i, new Vector3()).distanceTo(reference);
      }));
      expect(max, `repos posé A·P, bind ${bind}, état ${JSON.stringify(etat)}, écart max ${max} m`).toBeLessThanOrEqual(1e-6);
    }
  });
});

describe('gardeSegments (#3097)', () => {
  it('un segment dont l’os n’a pas d’os enfant suit S_b sur ses trois axes, comme les segments à enfant', () => {
    const c = jouet();
    expect(c.squelette.bones.find((b) => b.name === 'Head')?.children.some((n) => (n as Bone).isBone)).toBe(false);
    const facteurs = { ...FACTEURS_NEUTRES, legs: 0.62, arms: 1.6, head: 1.9 };
    const pose = poseDuGabarit({ gabarit: c.table }, facteurs, {});
    const os = Object.keys(pose.echellesDesOs);
    for (const nom of os) {
      const b = c.squelette.bones.findIndex((o) => o.name === nom), monde = c.squelette.bones[b].matrixWorld;
      for (const colonne of [0, 1, 2]) for (const d of [-0.03, 0.05]) {
        c.positions.push(c.squelette.bones[b].getWorldPosition(new Vector3()).addScaledVector(new Vector3().setFromMatrixColumn(monde, colonne).normalize(), d));
        c.poids.push([[b, 1]]);
      }
    }
    const h5 = preparerGabarit(c);
    const { scene, mesh, manifeste } = sceneDuJouet(c, sensCuitsDuGabarit(BORNES).map(({ cle, sens }) => h5.cuire(cle, sens)));
    const sansGabarit = etenduesDesSegments(poseDeRepos(scene, [mesh]), [mesh], os);
    poserFormes(scene, poidsDuGabarit(facteurs, BORNES, {}));
    appliquerGabarit(scene, facteurs, manifeste, {});
    const { mesures, ecarts } = gardeSegments(sansGabarit, etenduesDesSegments(poseDeRepos(scene, [mesh]), [mesh], os), pose);
    expect(ecarts).toEqual([]);
    expect(mesures.segments.map((s) => [s.os, s.attendu, s.rapport.map((r) => +(r ?? 0).toFixed(6))])).toEqual([
      ['thigh', [1, 0.62, 1], [1, 0.62, 1]], ['calf', [1, 0.62, 1], [1, 0.62, 1]],
      ['upperarm', [1, 1.6, 1], [1, 1.6, 1]], ['lowerarm', [1, 1.6, 1], [1, 1.6, 1]], ['Head', [1.9, 1.9, 1.9], [1.9, 1.9, 1.9]]]);
  });

  it('ROUGE : une tête étirée en Y seulement, un axe sans étendue mesurable', () => {
    const { mesures, ecarts } = gardeSegments(
      new Map([['tete', [0.2, 0.2, 0.2]], ['cuisse', [0.1, 0.4, 0]]] as const),
      new Map([['tete', [0.2, 0.38, 0.2]], ['cuisse', [0.1, 0.2, 0]]] as const),
      { echellesDesOs: { tete: [1.9, 1.9, 1.9], cuisse: [1, 0.5, 1] } });
    expect(mesures.ecartALEchelle).toBeCloseTo(0.9 / 1.9, 9);
    expect(ecarts.map((e) => [e.code, e.detail.split(' ')[0]])).toEqual([
      ['segment-hors-echelle', 'tete.x'], ['segment-hors-echelle', 'tete.z'], ['segment-indetectable', 'aucune']]);
    expect(ecarts[2].valeur).toBe('cuisse.z');
  });
});

const OS_DU_CYLINDRE = new Set(['racine', 'haut']);

/** Un libellé de test, distinct du nom three du mesh. */
const libelle = (m: Mesh): string => `«${m.name}»`;

describe('peauDeLaTenue (#3842)', () => {
  const nomme = (name: string) => Object.assign(new Mesh(), { name });
  const [tete, cou] = [nomme('tete'), nomme('cou')];
  const zones = new Map([[tete, 'tete'], [cou, 'cou']]);
  const zone = (m: Mesh) => zones.get(m);
  const rang = (couche: Couche) => COUCHES.indexOf(couche);

  it('les pièces de la couche peau qui couvrent une zone remplacent le corps de cette zone ; ni la barbe ni la robe ne changent la peau', () => {
    const [teteMontee, barbe, robe] = [nomme('tete montée'), nomme('barbe'), nomme('robe')];
    const pieces = [
      { rang: rang('peau'), couvre: ['tete'], meshes: [teteMontee] },
      { rang: rang('peau'), couvre: [], meshes: [barbe] },
      { rang: rang('tenue'), couvre: ['cou'], meshes: [robe] },
    ];
    expect(peauDeLaTenue([tete, cou], pieces, zone).map((m) => m.name)).toEqual(['cou', 'tete montée']);
  });

  it('sans pièce de la couche peau, la peau est le corps', () => {
    const corps = [tete, cou];
    const peau = peauDeLaTenue(corps, [{ rang: rang('tenue'), couvre: ['cou'], meshes: [nomme('robe')] }], zone);
    expect(peau).toHaveLength(2);
    corps.forEach((m, i) => expect(peau[i]).toBe(m));
  });
});

describe('gardePoids', () => {
  it('VERT : poids à 4 influences, somme à 1, os de la base, jumeaux de couture identiques', () => {
    const { mesh } = cylindre();
    expect(gardePoids({ meshes: [mesh], osDeLaBase: OS_DU_CYLINDRE, libelle })).toEqual([]);
  });

  it('ROUGE : somme ≠ 1, somme nulle, os hors de la base, jumeaux divergents', () => {
    const { mesh } = cylindre();
    const poids = mesh.geometry.attributes.skinWeight;
    const p = mesh.geometry.attributes.position;
    const jumeau = Array.from({ length: p.count }, (_, j) => j).find((j) => j > 0 && Math.hypot(p.getX(j) - p.getX(0), p.getY(j) - p.getY(0), p.getZ(j) - p.getZ(0)) < 1e-9);
    expect(jumeau).toBeDefined();
    poids.setXYZW(jumeau ?? 0, 0.5, 0.5, 0, 0);
    poids.setXYZW(1, 0.3, 0.3, 0, 0);
    poids.setXYZW(2, 0, 0, 0, 0);
    const ecarts = gardePoids({ meshes: [mesh], osDeLaBase: new Set(['racine']), libelle });
    expect(ecarts.map((e) => e.code).sort()).toEqual(['jumeaux-divergents', 'os-hors-base', 'somme', 'somme-nulle']);
    expect(new Set(ecarts.map((e) => e.mesh))).toEqual(new Set(['«Corps»']));
  });

  it('ROUGE : un jeu JOINTS_1 du binaire est au-delà de 4 influences, sur la seule primitive qui le porte', async () => {
    const scene = await chargerScene(glbFabrique({ jeuEtendu: true, primitives: 2 }));
    const ecarts = gardePoids({ meshes: scene.skinnes, osDeLaBase: new Set(['racine']), libelle: libellesDesMeshes([scene]) });
    expect(ecarts.map((e) => [e.code, e.mesh, e.valeur, e.seuil])).toEqual([['influences-au-dela-de-4', 'base/Corps#0', 'JOINTS_1, WEIGHTS_1', INFLUENCES_MAX]]);
  });
});

describe('gardeEnroulement', () => {
  it('VERT : un cylindre aux normales sortantes', () => {
    expect(gardeEnroulement([cylindre().mesh], libelle)).toEqual([]);
  });

  it('ROUGE : un triangle à l’enroulement inversé', () => {
    const { mesh } = cylindre();
    const index = mesh.geometry.index as BufferAttribute;
    const [a, b] = [index.getX(0), index.getX(1)];
    index.setX(0, b);
    index.setX(1, a);
    expect(gardeEnroulement([mesh], libelle).map((e) => [e.code, e.mesh, e.valeur])).toEqual([['triangle-retourne', '«Corps»', 1]]);
  });
});

describe('gardeBudget', () => {
  it('VERT au plafond, ROUGE au-delà', () => {
    const { mesh } = cylindre();
    const total = trianglesDe(mesh);
    expect(gardeBudget([mesh], libelle, total)).toEqual([]);
    expect(gardeBudget([mesh], libelle, total - 1).map((e) => [e.code, e.valeur, e.detail])).toEqual([['plafond-assemble', total, `${total} triangles («Corps» ${total})`]]);
  });
});

/** Une scène des os `noms`, que les pistes d'un clip fait main nomment. */
const sceneDesOs = (...noms: readonly string[]): Group => new Group().add(...noms.map((name) => Object.assign(new Bone(), { name })));

describe('gardePistesDEchelle', () => {
  it('VERT : rotations, échelle à 1, position de la racine et d’un os à position animée', () => {
    const clips = [new AnimationClip('Marche', 1, [
      new VectorKeyframeTrack('haut.scale', [0, 1], [1, 1, 1, 1, 1, 1]),
      new VectorKeyframeTrack('racine.position', [0, 1], [0, 0, 0, 0, 0, 1]),
      new VectorKeyframeTrack('pelvis.position', [0, 1], [0, 1, 0, 0, 0.9, 0]),
    ])];
    expect(gardePistesDEchelle(sceneDesOs('haut', 'racine', 'pelvis'), clips, 'racine', ['pelvis'])).toEqual([]);
  });

  it('ROUGE : la position d’un os que la liste des os à position animée ne nomme pas', () => {
    const clips = [clip('Marche', 'pelvis.position', [0, 1, 0], [0, 0.9, 0])];
    expect(gardePistesDEchelle(sceneDesOs('pelvis'), clips, 'racine', []).map((e) => [e.code, e.detail])).toEqual([['position-animee', 'pelvis.position animée ; valeur : son amplitude en m']]);
  });

  it('ROUGE : une échelle animée et une position d’os animée', () => {
    const clips = [clip('Frappe', 'haut.scale', [1, 1, 1], [1.2, 1.2, 1.2]), clip('Tend', 'haut.position', [0, 0.5, 0], [0, 0.6, 0])];
    const ecarts = gardePistesDEchelle(sceneDesOs('haut'), clips, 'racine', []);
    expect(ecarts.map((e) => [e.code, e.clip])).toEqual([['echelle-animee', 'Frappe'], ['position-animee', 'Tend']]);
    expect(ecarts[1].valeur).toBeCloseTo(0.1, 6);
  });
});

describe('échantillonnage et gardePiedsAuSol', () => {
  it('les instants sont la grille de 0 à la durée au pas donné et les clés de toutes les pistes, sans doublon', () => {
    const c = new AnimationClip('Pas', 1, [
      new VectorKeyframeTrack('racine.position', [0, 0.25, 1], [0, 0, 0, 0, 0, 0, 0, 0, 0]),
      new VectorKeyframeTrack('haut.position', [0, Math.fround(0.3), Math.fround(0.7)], [0, 0.5, 0, 0, 0.5, 0, 0, 0.5, 0]),
    ]);
    expect(instants(c, 0.1).map((t) => +t.toFixed(6))).toEqual([0, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
  });

  it('ROUGE : un clip qui ne plonge sous le sol qu’à une clé entre deux pas', () => {
    const { scene, mesh } = cylindre();
    const plongeon = new AnimationClip('Plongeon', 1, [
      new VectorKeyframeTrack('racine.position', [0, 0.2, 0.25, 0.3, 1], [0, 0, 0, 0, 0, 0, 0, -0.1, 0, 0, 0, 0, 0, 0, 0]),
    ]);
    const niveaux = [...echantillonner(scene, [mesh], [plongeon], 0.5)].map((e) => ({ clip: e.clip, t: e.t, plusBas: plusBas(e.positions, [mesh]) }));
    const ecarts = gardePiedsAuSol(niveaux);
    expect(ecarts.map((e) => [e.code, e.clip, e.t])).toEqual([['sous-le-sol', 'Plongeon', 0.25]]);
    expect(ecarts[0].valeur).toBeCloseTo(-0.1, 5);
  });

  it('deux meshes du même nom gardent chacun leurs positions', () => {
    const a = cylindre(), b = cylindre();
    b.scene.position.y = -1;
    a.scene.add(b.scene);
    const repos = poseDeRepos(a.scene, [a.mesh, b.mesh]);
    expect(repos.positions.size).toBe(2);
    expect(plusBas(repos.positions, [a.mesh, b.mesh])).toBeCloseTo(-1, 6);
  });

  it('VERT : un clip immobile garde le corps au sol ; ROUGE : un clip qui l’enfonce, la pose de repos rendue ensuite', () => {
    const { scene, mesh } = cylindre();
    const repos = poseDeRepos(scene, [mesh]).positions.get(mesh);
    const clips = [clip('Repos', 'racine.position', [0, 0, 0], [0, 0, 0]), clip('Plonge', 'racine.position', [0, 0, 0], [0, -0.1, 0])];
    const niveaux = [...echantillonner(scene, [mesh], clips, 0.5)].map((e) => ({ clip: e.clip, t: e.t, plusBas: plusBas(e.positions, [mesh]) }));
    expect(niveaux.map((n) => [n.clip, n.t])).toEqual([['Repos', 0], ['Repos', 0.5], ['Repos', 1], ['Plonge', 0], ['Plonge', 0.5], ['Plonge', 1]]);
    const ecarts = gardePiedsAuSol(niveaux);
    expect(ecarts.map((e) => [e.code, e.clip, e.t])).toEqual([['sous-le-sol', 'Plonge', 1]]);
    expect(ecarts[0].valeur).toBeCloseTo(-0.1, 5);
    expect(poseDeRepos(scene, [mesh]).positions.get(mesh)).toEqual(repos);
  });

  it('ROUGE : un clip au sol qui décolle', () => {
    const niveaux = [{ clip: 'Marche', t: 0, plusBas: 0 }, { clip: 'Marche', t: 0.5, plusBas: 2 * SOL_TOLERANCE_M }];
    expect(gardePiedsAuSol(niveaux)).toEqual([]);
    expect(gardePiedsAuSol(niveaux, new Set(['Marche'])).map((e) => [e.code, e.t])).toEqual([['au-dessus-du-sol', 0.5]]);
  });
});

describe('gardeEtirement', () => {
  const mesurer = (c: AnimationClip) => {
    const { scene, mesh } = cylindre();
    const repos = poseDeRepos(scene, [mesh]);
    const aretes = new Map([[mesh, aretesDe(mesh)]]);
    return gardeEtirement([...echantillonner(scene, [mesh], [c], 1)].map((e) => mesurerEtirement(aretes, repos, e)), libelle);
  };

  it('agrège par mesh : deux meshes au même libellé ont chacun leur écart, au repos comme en clip', () => {
    const a = cylindre(), b = cylindre();
    a.scene.add(b.scene);
    const meshes = [a.mesh, b.mesh];
    const aretes = new Map(meshes.map((m) => [m, aretesDe(m)]));
    const repos = poseDeRepos(a.scene, meshes);
    for (const c of [a, b]) c.haut.scale.setScalar(10);
    const gonfle = poseDeRepos(a.scene, meshes);
    const auRepos = gardeEtirementAuRepos(aretes, () => 'même', repos, gonfle);
    expect(auRepos.map((e) => [e.code, e.mesh])).toEqual([['arete-repos-enflee', 'même'], ['arete-repos-enflee', 'même']]);
    expect(auRepos[0].detail).toBe(gardeEtirementAuRepos(new Map([[a.mesh, aretes.get(a.mesh) as Uint32Array]]), () => 'même', repos, gonfle)[0].detail);
    const enClip = gardeEtirement([mesurerEtirement(aretes, repos, { clip: 'Gonfle', t: 0, ...gonfle })], () => 'même');
    expect(enClip.map((e) => [e.code, e.mesh])).toEqual([['arete-etiree', 'même'], ['arete-etiree', 'même']]);
  });

  it('VERT : un clip qui déplace le corps sans le déformer', () => {
    expect(mesurer(clip('Glisse', 'racine.position', [0, 0, 0], [0.3, 0, 0]))).toEqual([]);
  });

  it('ROUGE : un os qui étire, un os qui écrase', () => {
    expect(mesurer(clip('Gonfle', 'haut.scale', [1, 1, 1], [10, 10, 10])).map((e) => [e.code, e.seuil])).toEqual([['arete-etiree', ETIREMENT_EN_CLIP[1]]]);
    expect(mesurer(clip('Ecrase', 'haut.scale', [1, 1, 1], [0.001, 0.001, 0.001])).map((e) => [e.code, e.seuil])).toEqual([['arete-ecrasee', ETIREMENT_EN_CLIP[0]]]);
  });
});

describe('gardeEchelleDuRigide', () => {
  const tenu = (echelle: number) => {
    const { scene, haut, racine } = cylindre();
    haut.add(Object.assign(new Mesh(new CylinderGeometry(), new MeshBasicMaterial()), { name: 'Epee' }));
    racine.add(Object.assign(new Mesh(new CylinderGeometry(), new MeshBasicMaterial()), { name: 'Bouclier' }));
    haut.scale.setScalar(echelle);
    racine.scale.setScalar(echelle);
    return gardeEchelleDuRigide(rigidesTenus(scene, new Set(['haut'])), libelle);
  };

  it('VERT : le rigide sous la prise garde l’échelle 1', () => {
    expect(tenu(1)).toEqual([]);
  });

  it('ROUGE : le rigide sous la prise hérite d’une échelle ; un rigide hors prise n’est pas mesuré', () => {
    expect(tenu(1.5).map((e) => [e.code, e.mesh])).toEqual([['echelle-du-rigide', '«Epee»']]);
  });
});

describe('gardeTranchantDuRigide', () => {
  const tenue = (rotation: readonly [number, number, number], armes?: (lame: Mesh) => ReadonlySet<Mesh>) => {
    const { scene, haut, racine } = cylindre();
    const lame = Object.assign(new Mesh(new BoxGeometry(0.3, 1, 0.01), new MeshBasicMaterial()), { name: 'Lame' });
    haut.add(lame);
    haut.add(Object.assign(new Mesh(new CylinderGeometry(0.02, 0.02, 1), new MeshBasicMaterial()), { name: 'Manche' }));
    racine.add(Object.assign(new Mesh(new BoxGeometry(0.5, 0.5, 0.01), new MeshBasicMaterial()), { name: 'Bouclier' }));
    return gardeTranchantDuRigide(scene, { os: 'haut', position: [0.1, 0, 0], rotation }, libelle, armes?.(lame));
  };

  it('VERT : la lame s’étend sur le Z de la prise, le manche rond passe ; un rigide hors de la prise n’est pas mesuré', () => {
    expect(tenue([0, Math.PI / 2, 0])).toEqual([]);
  });

  it('ROUGE : la lame s’étend sur le X de la prise, l’axe de la paume', () => {
    expect(tenue([0, 0, 0]).map((e) => [e.code, e.mesh, e.seuil])).toEqual([['tranchant-vers-la-paume', '«Lame»', TOLERANCE_TRANCHANT_M]]);
    expect(tenue([0, 0, 0], (lame) => new Set([lame])).map((e) => e.mesh)).toEqual(['«Lame»']);
  });

  it('VERT : un rigide qui n’est pas une arme (un sac plat sous la prise) n’a pas de tranchant', () => {
    expect(tenue([0, 0, 0], () => new Set())).toEqual([]);
  });
});

describe('chargerScene et lireGlb', () => {
  it('charge sans DOM un GLB qui embarque une image', async () => {
    const octets = glbFabrique({ image: true, clips: { Repos: [0, 0] } });
    expect(lireGlb(octets).images).toBe(1);
    const charge = await chargerScene(octets);
    expect(charge.meshes.map((m) => m.name)).toEqual(['Corps']);
    expect(charge.skinnes).toHaveLength(1);
    expect(charge.squelette?.bones.map((b) => b.name)).toEqual(['racine']);
    expect(charge.clips.map((c) => c.name)).toEqual(['Repos']);
    expect([...charge.origines].map(([m, o]) => [m, o.objet, o.noeud, o.primitive])).toEqual([[charge.meshes[0], charge.meshes[0], 'Corps', 0]]);
  });

  it('lit les zones et les shape keys', () => {
    const contenu = lireGlb(glbFabrique({ jeuEtendu: true }));
    expect(contenu.zones).toEqual(new Map([['torse', ['Corps']]]));
    expect(contenu.formes).toEqual(new Set(['feminin']));
  });
});

describe('libellesDesMeshes (#3229)', () => {
  it('un nœud glTF à deux primitives, instancié par deux nœuds : quatre meshes, quatre libellés', async () => {
    const scene = await chargerScene(glbFabrique({ primitives: 2, instances: ['Bis'] }));
    expect(new Set(scene.meshes.map((m) => m.name)).size).toBe(2);
    expect(scene.meshes.map(libellesDesMeshes([scene]))).toEqual(['base/Corps#0', 'base/Corps#1', 'base/Bis#0', 'base/Bis#1']);
  });

  it('des noms glTF distincts que three.js confond gardent leur nom glTF', async () => {
    const scene = await chargerScene(glbFabrique({ nom: 'a b', instances: ['a_b', 'a_b_1'] }));
    expect(scene.meshes.map((m) => m.name)).toEqual(['a_b', 'a_b_1', 'a_b_1']);
    expect(scene.meshes.map(libellesDesMeshes([scene]))).toEqual(['base/a b#0', 'base/a_b#0', 'base/a_b_1#0']);
  });

  it('le même GLB en base et en élément : chaque mesh sous son fichier ; un mesh hors des scènes est refusé', async () => {
    const octets = glbFabrique();
    const [base, element] = [await chargerScene(octets), await chargerScene(octets)];
    const libelle = libellesDesMeshes([base, element]);
    expect([...base.meshes, ...element.meshes].map(libelle)).toEqual(['base/Corps#0', 'élément 1/Corps#0']);
    expect(() => libelle(cylindre().mesh)).toThrow('hors des scènes évaluées');
  });

  it('evaluer compte chaque mesh d’un nœud instancié à plusieurs primitives, sous son libellé', async () => {
    const fiche = await evaluer({ base: glbFabrique({ primitives: 2, instances: ['Bis'], clips: { Repos: [0, 0] } }), pas: 0.5, plafond: 1 });
    const libelles = ['base/Corps#0', 'base/Corps#1', 'base/Bis#0', 'base/Bis#1'];
    expect(fiche.mesures.triangles.parMesh).toEqual(libelles.map((mesh) => ({ mesh, triangles: 1 })));
    expect(fiche.mesures.corps).toEqual(libelles);
    expect(fiche.ecarts.find((e) => e.garde === 'budget')?.detail).toBe(`4 triangles (${libelles.map((l) => `${l} 1`).join(', ')})`);
  });

  it('le plafond assemblé ne compte que la base visible : la zone que couvre un élément sort du compte (#3743)', async () => {
    const octets = glbFabrique({ clips: { Repos: [0, 0] } });
    const budget = async (couches: Parameters<typeof evaluer>[0]['couches']) =>
      (await evaluer({ base: octets, elements: [octets], couches, pas: 0.5, plafond: 1 })).ecarts.filter((e) => e.garde === 'budget').map((e) => e.valeur);
    expect(await budget([null])).toEqual([2]);
    expect(await budget([{ couche: 'tenue', couvre: ['torse'] }])).toEqual([]);
  });

  it('sous portée, la fiche liste les meshes de ses éléments et ne rend que les écarts complets qui en nomment un (#4814)', async () => {
    const octets = glbFabrique({ clips: { Repos: [0, 0] } });
    const entree = { base: octets, elements: [octets, octets], pas: 0.5, plafond: 1 };
    const [complete, sous] = [await evaluer(entree), await evaluer({ ...entree, portee: [1] })];
    expect(complete.portee).toBeUndefined();
    expect(sous.portee).toEqual(['élément 2/Corps#0']);
    expect(sous.ecarts).toEqual(complete.ecarts.filter((e) => deLaPortee(e, new Set(sous.portee))));
    expect(sous.ecarts.map((e) => e.garde)).toEqual(['budget']);
    expect(complete.ecarts.length).toBeGreaterThan(sous.ecarts.length);
  });

  it('la portée gagne la couche qui suit une pièce de la portée, puis celle qui suit ce suiveur ; jamais le corps (#4814)', () => {
    const [corps, cape, chemise, gilet, ceinture] = [null, 0, 1, 2, 3].map((element) => ({ element }));
    const retenues = new Map([[gilet, [chemise]], [corps, [chemise, cape]], [chemise, [cape]], [ceinture, []], [cape, []]]);
    expect(etendreLaPortee([0], retenues)).toEqual(new Set([0, 1, 2]));
    expect(etendreLaPortee([1], retenues)).toEqual(new Set([1, 2]));
    expect(etendreLaPortee([3], retenues)).toEqual(new Set([3]));
  });
});

describe('les os sous leur nom glTF (#3233)', () => {
  const OS = ['a:b', 'handslot.l'];
  const octets = glbFabrique({ pelvis: true, os: OS, clips: { Leve: [0, 1] } });

  it('un os chargé porte son nom glTF, que réécrit GLTFLoader ; le clip le mène encore', async () => {
    expect([...lireGlb(octets).os]).toEqual(OS);
    const scene = await chargerScene(octets);
    expect(scene.squelette?.bones.map((b) => b.name)).toEqual(OS);
    const [debut, fin] = [...echantillonner(scene.scene, scene.meshes, scene.clips, 1)];
    expect([...fin.os.keys()]).toEqual(OS);
    expect((fin.os.get('handslot.l')?.elements[13] ?? 0) - (debut.os.get('handslot.l')?.elements[13] ?? 0)).toBeCloseTo(1, 6);
    expect(() => appliquerGabarit(scene.scene, FACTEURS_NEUTRES, gabaritEtAppuis({ ...TABLE, legs: ['a:b'], racine: 'a:b' }, ['a:b']), {})).not.toThrow();
  });

  it('les gardes nomment l’os par son nom glTF', async () => {
    const fiche = await evaluer({ base: octets, pas: 1 });
    expect(fiche.ecarts.filter((e) => e.garde === 'poids' || e.garde === 'pistesDEchelle').map((e) => [e.code, e.detail]))
      .toEqual([['position-animee', 'handslot.l.position animée ; valeur : son amplitude en m']]);
  });
});

describe('validerManifesteDeBase', () => {
  const octets = glbFabrique({ clips: { Repos: [0, 0] } });
  const attache = ATTACHE;
  const valide = () => manifesteDe(octets);
  it.each([
    ['absent', undefined, [['forme', 'appuis.plusBas']]],
    ['vide', [], [['forme', 'appuis.plusBas']]],
    ['position', [{ position: [0, Infinity, 0], os: [{ nom: 'racine', poids: 1 }], deltas: {} }], [['forme', 'appuis.plusBas.0.position']]],
    ['os', [{ position: [0, 0, 0], os: [{ nom: 'fantome', poids: 1 }], deltas: {} }], [['os-inconnu', 'appuis.plusBas.0.os.0.nom']]],
    ['poids', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 0.5 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os']]],
    ['delta', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1 }], deltas: { feminin: [0, NaN, 0] } }], [['forme', 'appuis.plusBas.0.deltas.feminin']]],
    ['clé', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1 }], deltas: { inconnue: [0, 0, 0] } }], [['forme', 'appuis.plusBas.0.deltas.inconnue']]],
    ['champ', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1 }], deltas: {}, indice: 1 }], [['forme', 'appuis.plusBas.0.indice']]],
    ['os non liste', [{ position: [0, 0, 0], os: {}, deltas: {} }], [['forme', 'appuis.plusBas.0.os'], ['forme', 'appuis.plusBas.0.os']]],
    ['os vide', [{ position: [0, 0, 0], os: [], deltas: {} }], [['forme', 'appuis.plusBas.0.os'], ['forme', 'appuis.plusBas.0.os']]],
    ['plus de quatre influences', [{ position: [0, 0, 0], os: Array.from({ length: 5 }, (_, i) => ({ nom: `os${i}`, poids: 0.2 })), deltas: {} }], [['forme', 'appuis.plusBas.0.os']]],
    ['champ inconnu influence', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1, inconnu: true }], deltas: {} }], [['forme', 'appuis.plusBas.0.os.0.inconnu']]],
    ['nom vide', [{ position: [0, 0, 0], os: [{ nom: '', poids: 1 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os.0.nom']]],
    ['nom non chaîne', [{ position: [0, 0, 0], os: [{ nom: 3, poids: 1 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os.0.nom']]],
    ['poids nul', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 0 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os.0.poids'], ['forme', 'appuis.plusBas.0.os']]],
    ['poids négatif', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: -1 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os.0.poids'], ['forme', 'appuis.plusBas.0.os']]],
    ['os en double', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 0.5 }, { nom: 'racine', poids: 0.5 }], deltas: {} }], [['forme', 'appuis.plusBas.0.os']]],
    ['deltas non objet', [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1 }], deltas: [] }], [['forme', 'appuis.plusBas.0.deltas']]],
    ['candidat non objet', [null], [['forme', 'appuis.plusBas.0'], ['forme', 'appuis.plusBas.0.os'], ['forme', 'appuis.plusBas.0.os'], ['forme', 'appuis.plusBas.0.deltas'], ['forme', 'appuis.plusBas.0.position']]],
  ])('refuse appuis.plusBas %s par son code et son chemin exacts', (_nom, plusBas, attendus) => {
    const m = valide(), v = validerManifesteDeBase({ ...m, appuis: { ...m.appuis, plusBas } }, octets);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.ecarts.map(({ code, ou }) => [code, ou])).toEqual(attendus);
  });
  it.each([
    ['une silhouette non déclarée', { [CORPULENCE]: { racine: [0, 0, 0] } }, [['forme', 'gabarit.osDesSilhouettes.corpulence']]],
    ['un os inconnu', { [FEMININ]: { fantome: [0, 0, 0] } }, [['os-inconnu', 'gabarit.osDesSilhouettes.feminin.fantome']]],
    ['un triplet non fini', { [FEMININ]: { racine: [0, Infinity, 0] } }, [['forme', 'gabarit.osDesSilhouettes.feminin.racine']]],
    ['un triplet incomplet', { [FEMININ]: { racine: [0, 0] } }, [['forme', 'gabarit.osDesSilhouettes.feminin.racine']]],
    ['une valide', { [FEMININ]: { racine: [0.01, 0, -0.02] } }, []],
  ])('schéma 7 : `gabarit.osDesSilhouettes` avec %s', (_cas, osDesSilhouettes, attendus) => {
    const m = valide(), v = validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, osDesSilhouettes } }, octets);
    expect(v.ok ? [] : v.ecarts.map(({ code, ou }) => [code, ou])).toEqual(attendus);
  });
  it.each([
    ['exigé avec `corpulence`', [FEMININ, CORPULENCE], undefined, [['forme', 'reliefDeCorpulence']]],
    ['refusé sans `corpulence`', [FEMININ], 0.5, [['forme', 'reliefDeCorpulence']]],
    ['refusé hors de [0, 1]', [FEMININ, CORPULENCE], 1.5, [['forme', 'reliefDeCorpulence']]],
    ['accepté avec `corpulence`', [FEMININ, CORPULENCE], 0.4, []],
    ['absent sans `corpulence`', [FEMININ], undefined, []],
  ] as const)('schéma 7 : `reliefDeCorpulence` %s', (_cas, silhouettes, relief, attendus) => {
    const base = glbFabrique({ bande: { [FEMININ]: new Array<number>(9).fill(0), [CORPULENCE]: new Array<number>(9).fill(0) }, clips: { Repos: [0, 0] } });
    const v = validerManifesteDeBase({ ...manifesteDe(base, ['racine', 'pelvis']), silhouettes, ...(relief === undefined ? {} : { reliefDeCorpulence: relief }) }, base);
    expect(v.ok ? [] : v.ecarts.map(({ code, ou }) => [code, ou])).toEqual(attendus);
  });
  it('refuse une base de version 3 par version-inconnue au champ schema', () => {
    const v = validerManifesteDeBase({ ...valide(), schema: 3 }, octets);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.ecarts.map(({ code, ou }) => [code, ou])).toEqual([['version-inconnue', 'schema']]);
  });
  it('refuse le delta d’une forme présente dans le GLB hors silhouettes et gabarit', () => {
    const base = glbFabrique({ bande: { feminin: new Array<number>(9).fill(0), expression: new Array<number>(9).fill(0) }, clips: { Repos: [0, 0] } });
    const m = manifesteDe(base, ['racine', 'pelvis']);
    const v = validerManifesteDeBase({ ...m, appuis: { ...m.appuis, plusBas: [{ position: [0, 0, 0], os: [{ nom: 'racine', poids: 1 }], deltas: { expression: [0, 0, 0] } }] } }, base);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.ecarts.map(({ code, ou }) => [code, ou])).toEqual([['forme', 'appuis.plusBas.0.deltas.expression']]);
  });
  const codes = (brut: unknown): CodeDEcartDeBase[] => {
    const verdict = validerManifesteDeBase(brut, octets);
    return verdict.ok ? [] : verdict.ecarts.map((e) => e.code);
  };

  it('accepte un corps sans prises ni table de gabarit, au porteur sans gabarit, que l’évaluateur juge sans facteurs (#2991)', async () => {
    const { prises: _prises, gabarit: _gabarit, ...corps } = valide();
    const m = { ...corps, silhouettes: [], porteur: { espece: 'loup', taille: 'moyenne', echelleDArt: 0.82 } };
    expect(validerManifesteDeBase(m, octets)).toEqual({ ok: true, manifeste: m });
    expect((await evaluer({ base: octets, manifeste: m, pas: 1 })).ecarts.filter((e) => e.garde === 'manifeste')).toEqual([]);
    await expect(evaluer({ base: octets, manifeste: m, facteurs: { legs: 1.2 } })).rejects.toThrow('des facteurs de gabarit sans table de gabarit');
  });

  it('accepte des surfaces qui nomment un matériau du GLB et son emplacement de palette ; sans `surfaces`, aucune', () => {
    const m = { ...valide(), surfaces: [{ nom: 'peau', palette: 'peau' }] };
    expect(validerManifesteDeBase(m, octets)).toEqual({ ok: true, manifeste: m });
    expect(validerManifesteDeBase(valide(), octets)).toEqual({ ok: true, manifeste: valide() });
  });

  describe('parSexe (#3188) : le matériau d’un sexe est, sur chaque primitive de la surface, sa variante `KHR_materials_variants` du nom du sexe', () => {
    /** Le GLB de `glbFabrique` à deux primitives `peau`, plus le matériau `peau_f`, variante `variante` des primitives
     *  de rang `portees`. */
    const avecVariante = (portees: readonly number[], variante = 'F') => {
      const { json: lu, bin } = lireConteneur(glbFabrique({ clips: { Repos: [0, 0] }, primitives: 2 }));
      const json = lu as { meshes: { primitives: Record<string, unknown>[] }[]; materials: { name: string }[]; [cle: string]: unknown };
      json.materials.push({ name: 'peau_f' });
      json.extensions = { KHR_materials_variants: { variants: [{ name: variante }] } };
      json.extensionsUsed = ['KHR_materials_variants'];
      portees.forEach((j) => { json.meshes[0].primitives[j].extensions = { KHR_materials_variants: { mappings: [{ material: 1, variants: [0] }] } }; });
      return ecrireGlb(json, bin);
    };
    const parSexe = (octets: Uint8Array, surface: Record<string, unknown>) => {
      const v = validerManifesteDeBase({ ...manifesteDe(octets), surfaces: [surface] }, octets);
      return v.ok ? [] : v.ecarts.map(({ code, ou }) => [code, ou]);
    };
    it('accepte la variante portée par chaque primitive ; `lireGlb` la lit', () => {
      const octets = avecVariante([0, 1]);
      expect(lireGlb(octets).variantes).toEqual(new Map([['peau', new Map([['F', 'peau_f']])]]));
      expect(parSexe(octets, { nom: 'peau', palette: 'peau', parSexe: { F: 'peau_f' } })).toEqual([]);
    });
    it.each<[string, Uint8Array, Record<string, unknown>, string[][]]>([
      ['une primitive sans la variante', avecVariante([0]), { nom: 'peau', palette: 'peau', parSexe: { F: 'peau_f' } }, [['surface-absente', 'surfaces.0.parSexe.F']]],
      ['une variante d’un autre nom', avecVariante([0, 1], 'M'), { nom: 'peau', palette: 'peau', parSexe: { F: 'peau_f' } }, [['surface-absente', 'surfaces.0.parSexe.F']]],
      ['un autre matériau', avecVariante([0, 1]), { nom: 'peau', palette: 'peau', parSexe: { F: 'peau' } }, [['surface-absente', 'surfaces.0.parSexe.F']]],
      ['un sexe inconnu', avecVariante([0, 1]), { nom: 'peau', palette: 'peau', parSexe: { X: 'peau_f' } }, [['forme', 'surfaces.0.parSexe']]],
      ['un nom vide', avecVariante([0, 1]), { nom: 'peau', palette: 'peau', parSexe: { F: '' } }, [['forme', 'surfaces.0.parSexe']]],
      ['une table vide', avecVariante([0, 1]), { nom: 'peau', palette: 'peau', parSexe: {} }, [['forme', 'surfaces.0.parSexe']]],
    ])('refuse %s', (_cas, octets, surface, attendus) => expect(parSexe(octets, surface)).toEqual(attendus));
  });

  it('accepte une enveloppe avec un demi-domaine neutre', () => {
    const m = valide();
    const bornes = { legs: { min: 0.7, max: 1.3 }, arms: { min: 1, max: 1.5 }, head: { min: 1, max: 2 } };
    expect(validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, bornes } }, octets).ok).toBe(true);
  });

  it('omet exactement les sens non cuits, y compris leurs clés croisées', () => {
    const poids = poidsDuGabarit({ ...FACTEURS_NEUTRES, arms: 1.2, head: 1.4 }, { legs: { min: 0.7, max: 1.3 }, arms: { min: 1, max: 1.5 }, head: { min: 1, max: 2 } }, { feminin: 0.5 });
    expect(Object.keys(poids)).toEqual([
      'gabarit_legs_moins', 'gabarit_legs_moins_feminin', 'gabarit_legs_plus', 'gabarit_legs_plus_feminin',
      'gabarit_arms_plus', 'gabarit_arms_plus_feminin', 'gabarit_head_plus', 'gabarit_head_plus_feminin',
    ]);
    expect(Object.values(poids).every(Number.isFinite)).toBe(true);
  });

  it.each([
    ['arms', 0.9, { min: 1, max: 1.5 }],
    ['head', 0.8, { min: 1, max: 2 }],
    ['legs', 1.1, { min: 0.7, max: 1 }],
  ] as const)('refuse %s=%s du côté sans clé', (cle, facteur, plage) => {
    const bornes = { ...TABLE.bornes, [cle]: plage };
    expect(() => poidsDuGabarit({ ...FACTEURS_NEUTRES, [cle]: facteur }, bornes, {}))
      .toThrow(`gabarit.${cle} : facteur ${facteur} refusé pour les bornes [${plage.min}, ${plage.max}]`);
  });

  it('extrapole un sens cuit sans plafonner son poids', () => {
    const poids = poidsDuGabarit({ ...FACTEURS_NEUTRES, arms: 2.5 }, { ...TABLE.bornes, arms: { min: 1, max: 1.5 } }, { feminin: 0.5 });
    expect(poids.gabarit_arms_plus).toBe(3);
    expect(poids.gabarit_arms_plus_feminin).toBe(1.5);
  });

  it.each([
    [{ legs: TABLE.bornes.legs, arms: TABLE.bornes.arms }, 'gabarit.bornes.head', 'objet attendu'],
    [{ ...TABLE.bornes, st: { min: 0.5, max: 2 } }, 'gabarit.bornes.st', 'champ inconnu'],
  ])('refuse une clé absente ou supplémentaire une seule fois (%j)', (bornes, ou, detail) => {
    const m = valide();
    const verdict = validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, bornes } }, octets);
    expect(verdict).toEqual({ ok: false, ecarts: [{ code: 'forme', ou, detail }] });
  });

  it.each([
    { min: 0.7, max: Infinity }, { min: -Infinity, max: 1.3 },
    { min: Number.NaN, max: 1.3 }, { min: 0.7, max: Number.NaN },
    { min: -Infinity, max: Infinity },
  ])('refuse une plage non finie avec un seul écart (%j)', (plage) => {
    const m = valide();
    const bornes = { ...TABLE.bornes, legs: plage };
    expect(validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, bornes } }, octets)).toEqual({
      ok: false, ecarts: [{ code: 'forme', ou: 'gabarit.bornes.legs', detail: 'min et max : nombres finis attendus' }],
    });
  });

  it.each([
    undefined, {},
    { legs: { min: 0, max: 1.3 }, arms: TABLE.bornes.arms, head: TABLE.bornes.head },
    { legs: { min: 1.1, max: 1.3 }, arms: TABLE.bornes.arms, head: TABLE.bornes.head },
    { legs: { min: 0.7, max: 0.9 }, arms: TABLE.bornes.arms, head: TABLE.bornes.head },
    { legs: { min: 0.7, max: Infinity }, arms: TABLE.bornes.arms, head: TABLE.bornes.head },
    { legs: { min: '0.7', max: 1.3 }, arms: TABLE.bornes.arms, head: TABLE.bornes.head },
    { ...TABLE.bornes, arms: { min: 1.2, max: 1.5 } },
    { ...TABLE.bornes, head: { min: 0.7, max: 0.9 } },
  ])('refuse des bornes de gabarit absentes ou invalides (%j)', (bornes) => {
    const m = valide();
    const verdict = validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, bornes } }, octets);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.ecarts.some((e) => e.ou.startsWith('gabarit.bornes'))).toBe(true);
  });

  it('accepte le manifeste qui décrit le GLB', () => {
    expect(validerManifesteDeBase(valide(), octets).ok).toBe(true);
  });

  it('refuse une forme indépendante comme silhouette même présente dans le GLB', () => {
    const nom = 'expression';
    const base = glbFabrique({ bande: { [FEMININ]: new Array<number>(9).fill(0), [nom]: new Array<number>(9).fill(0) }, clips: { Repos: [0, 0] } });
    const manifeste = { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: [FEMININ, nom] };
    expect(validerManifesteDeBase(manifeste, base)).toEqual({
      ok: false, ecarts: [{ code: 'silhouette-inconnue', ou: 'silhouettes', detail: `${nom} n’est pas une silhouette du gabarit` }],
    });
  });

  it.each([undefined, FEMININ])('refuse une clé de gabarit comme silhouette (%s), même présente dans le GLB', (silhouette) => {
    const nom = nomDeCleDuGabarit('legs', 'moins', silhouette);
    const base = glbFabrique({ bande: { [FEMININ]: new Array<number>(9).fill(0), [nom]: new Array<number>(9).fill(0) }, clips: { Repos: [0, 0] } });
    const manifeste = { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: [FEMININ, nom] };
    expect(validerManifesteDeBase(manifeste, base)).toEqual({
      ok: false, ecarts: [{ code: 'forme', ou: 'silhouettes', detail: `${nom} est une clé de gabarit, pas une silhouette` }],
    });
    expect(validerManifesteDeBase({ ...manifeste, silhouettes: [FEMININ] }, base).ok).toBe(true);
  });

  it.each([['legs', 'arms'], ['legs', 'head'], ['arms', 'head']] as const)('refuse un os sous %s et %s en nommant les deux clés', (a, b) => {
    const m = valide();
    const gabarit = { ...m.gabarit, [a]: ['racine'], [b]: ['racine'] };
    expect(validerManifesteDeBase({ ...m, gabarit }, octets)).toEqual({
      ok: false, ecarts: [{ code: 'forme', ou: `gabarit.${b}`, detail: `racine figure sous ${a} et ${b}` }],
    });
    expect(validerManifesteDeBase({ ...m, gabarit: { ...m.gabarit, [a]: ['racine'] } }, octets).ok).toBe(true);
  });

  it('refuse un os sous les trois clés en nommant les deux conflits successifs', () => {
    const m = valide();
    const gabarit = { ...m.gabarit, legs: ['racine'], arms: ['racine'], head: ['racine'] };
    expect(validerManifesteDeBase({ ...m, gabarit }, octets)).toEqual({
      ok: false, ecarts: [
        { code: 'forme', ou: 'gabarit.arms', detail: 'racine figure sous legs et arms' },
        { code: 'forme', ou: 'gabarit.head', detail: 'racine figure sous arms et head' },
      ],
    });
  });

  it.each(['legs', 'arms', 'head'] as const)('accepte un doublon sous la seule clé %s', (cle) => {
    const m = valide();
    const gabarit = { ...m.gabarit, [cle]: ['racine', 'racine'] };
    expect(validerManifesteDeBase({ ...m, gabarit }, octets)).toEqual({ ok: true, manifeste: { ...m, gabarit } });
  });

  it.each<[CodeDEcartDeBase, (m: ReturnType<typeof valide>) => unknown]>([
    ['forme', (m) => ({ ...m, base: 3 })],
    ['version-inconnue', (m) => ({ ...m, schema: 2 })],
    ['os-inconnu', (m) => ({ ...m, os: ['racine', 'fantome'], bornesArticulaires: osLibres(['racine', 'fantome']) })],
    ['chaine-sur-os-absent', (m) => ({ ...m, chaines: { jambe: ['fantome'] } })],
    ['zone-sans-mesh', (m) => ({ ...m, zones: ['torse', 'bras'] })],
    ['emplacement-sur-os-absent', (m) => ({ ...m, emplacements: { dos: { ...attache, os: 'fantome' } } })],
    ['prise-absente', (m) => ({ ...m, prises: { main: m.prises.main } })],
    ['silhouette-absente', (m) => ({ ...m, silhouettes: [CORPULENCE], reliefDeCorpulence: 0.5 })],
    ['glb-different', (m) => ({ ...m, glb: { ...m.glb, octets: m.glb.octets + 1 } })],
    ['palette-inconnue', (m) => ({ ...m, surfaces: [{ nom: 'peau', palette: 'or' }] })],
    ['surface-absente', (m) => ({ ...m, surfaces: [{ nom: 'cuir', palette: 'cuir' }] })],
    ['forme', (m) => ({ ...m, surfaces: [{ nom: 'peau', palette: 'peau', blason: true }] })],
    ['forme', (m) => ({ ...m, surfaces: [{ nom: 'peau', palette: 'peau', matiere: 'prop--os' }] })],
  ])('refuse par le code %s', (code, alterer) => {
    expect(codes(alterer(valide()))).toEqual([code]);
  });

  it.each<[string, CodeDEcartDeBase, (m: ReturnType<typeof valide>) => unknown]>([
    ['porteur absent', 'forme', ({ porteur: _, ...m }) => m],
    ['espèce vide', 'forme', (m) => ({ ...m, porteur: { ...m.porteur, espece: '' } })],
    ['gabarit absent', 'forme', (m) => ({ ...m, porteur: { ...m.porteur, gabarit: undefined } })],
    ['gabarit de porteur sans table de gabarit', 'forme', ({ gabarit: _, ...m }) => m],
    ['taille non chaîne', 'forme', (m) => ({ ...m, porteur: { ...m.porteur, taille: 3 } })],
    ['échelle d’art nulle', 'forme', (m) => ({ ...m, porteur: { ...m.porteur, echelleDArt: 0 } })],
    ['échelle d’art infinie', 'forme', (m) => ({ ...m, porteur: { ...m.porteur, echelleDArt: Infinity } })],
    ['appuis absents', 'forme', ({ appuis: _, ...m }) => m],
    ['aucun pied', 'forme', (m) => ({ ...m, appuis: { ...m.appuis, pieds: [] } })],
    ['pied hors des os', 'os-inconnu', (m) => ({ ...m, appuis: { ...m.appuis, pieds: ['fantome'] } })],
    ['vitesse au sol négative', 'forme', (m) => ({ ...m, appuis: { ...m.appuis, vitesseAuSol: -1.4 } })],
    ['vitesse au sol nulle', 'forme', (m) => ({ ...m, appuis: { ...m.appuis, vitesseAuSol: 0 } })],
    ['vitesse au sol infinie', 'forme', (m) => ({ ...m, appuis: { ...m.appuis, vitesseAuSol: Infinity } })],
    ['vitesse au sol non numérique', 'forme', (m) => ({ ...m, appuis: { ...m.appuis, vitesseAuSol: '1.4' } })],
    ['vitesse au sol absente', 'forme', ({ appuis: { vitesseAuSol: _, ...appuis }, ...m }) => ({ ...m, appuis })],
    ['table de clips absente', 'forme', ({ clips: _, ...m }) => m],
    ['table de clips non objet', 'forme', (m) => ({ ...m, clips: 'Repos' })],
    ['clip du rôle marche absent', 'forme', (m) => ({ ...m, clips: { repos: m.clips.marche } })],
    ['clip du rôle marche non chaîne', 'forme', (m) => ({ ...m, clips: { marche: 1 } })],
    ['os à position animée absents', 'forme', ({ osAPositionAnimee: _, ...m }) => m],
    ['os à position animée hors des os', 'os-inconnu', (m) => ({ ...m, osAPositionAnimee: ['fantome'] })],
  ])('refuse %s par le code %s', (_cas, code, alterer) => {
    expect(new Set(codes(alterer(valide())))).toEqual(new Set([code]));
  });
});
