/** Le gabarit d’une base et les candidats du corps entier. */
import { describe, expect, it } from 'vitest';
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Skeleton,
  SkinnedMesh,
  Matrix4,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { chargerScene } from './chargement.ts';
import { echantillonner, instants, poseDeRepos } from './echantillonnage.ts';
import { evaluer } from './evaluer.ts';
import {
  appliquerGabarit,
  bindsAuGabarit,
  enfantsDuGabarit,
  jambesDuGabarit,
  poserEnfantsDuGabarit,
  poserFormes,
  poserLeGabarit,
  reposerGabarit,
} from './gabarit.ts';
import { nomDeCleDuGabarit, poidsDeCarrure, poidsDeSilhouettes, poidsDuGabarit, poseDuGabarit } from '../gabarit.ts';
import { FACTEURS_NEUTRES } from '../facteursDuGabarit.ts';
import { CARRURE_MOINS, CARRURE_PLUS, CORPULENCE, FEMININ } from '../silhouettes.ts';
import { type CandidatDAppui, type TableDeGabarit } from '../manifesteDeBase.ts';
import { plusBas } from './gardes/piedsAuSol.ts';
import { jouet } from '../../../../scripts/personnage-3d/base/gabarit.testkit.ts';
import { hauteurDesCandidats, peauxDesCandidats } from './candidatsDAppui.ts';
import { grilleDesAppuis } from './grilleDesAppuis.ts';
import { TABLE, formesAvecGabarit, glbFabrique, manifesteDe } from './glbFabrique.testkit.ts';
import { cylindre, gabaritEtAppuis, sceneDuJouet } from './evaluateur.testkit.ts';

describe('gabarit', () => {
  it('les binds compensent le déplacement des enfants, `sl` met la peau à l’échelle', () => {
    const hauteur = (facteurs: typeof FACTEURS_NEUTRES) => {
      const { scene, mesh } = cylindre();
      appliquerGabarit(scene, facteurs, gabaritEtAppuis(TABLE), {});
      return Math.max(...(poseDeRepos(scene, [mesh]).positions.get(mesh) ?? []).filter((_, i) => i % 3 === 1));
    };
    expect(hauteur(FACTEURS_NEUTRES)).toBeCloseTo(1, 5);
    expect(hauteur({ ...FACTEURS_NEUTRES, legs: 2 })).toBeCloseTo(1, 5);
    expect(hauteur({ ...FACTEURS_NEUTRES, sl: 2 })).toBeCloseTo(2, 5);
  });

  /** Sous une armature à l'échelle 2 et décalée de 0,1 m : racine, hanche à 0,5 m tournée vers le bas, sous elle le genou
   *  gauche à 0,25 m et son pied à 0,25 m sous lui, le pied droit à 0,45 m. */
  const jambes = () => {
    const armature = new Group();
    armature.scale.setScalar(2);
    armature.position.y = 0.1;
    const racine = Object.assign(new Bone(), { name: 'racine' });
    const hanche = Object.assign(new Bone(), { name: 'hanche' });
    hanche.position.y = 0.5;
    hanche.rotation.z = Math.PI;
    const genouG = Object.assign(new Bone(), { name: 'genouG' });
    genouG.position.y = 0.25;
    const piedG = Object.assign(new Bone(), { name: 'piedG' });
    piedG.position.y = 0.25;
    genouG.add(piedG);
    const piedD = Object.assign(new Bone(), { name: 'piedD' });
    piedD.position.y = 0.45;
    hanche.add(genouG, piedD);
    racine.add(hanche);
    armature.add(racine);
    return { scene: new Group().add(armature), racine };
  };
  const GABARIT_DES_JAMBES = gabaritEtAppuis({ ...TABLE, legs: ['hanche', 'genouG'] }, ['piedG', 'piedD']);

  it('R2 ramène le candidat le plus bas à sl fois sa hauteur sans gabarit', () => {
    const piedLePlusBas = (facteurs: typeof FACTEURS_NEUTRES) => {
      const { scene } = jambes();
      return hauteurDesCandidats(scene, appliquerGabarit(scene, facteurs, GABARIT_DES_JAMBES, {}).candidats.courante);
    };
    const neutre = piedLePlusBas(FACTEURS_NEUTRES);
    expect(neutre).toBeCloseTo(0.1, 6);
    for (const legs of [0.7, 1.3]) expect(Math.abs(piedLePlusBas({ ...FACTEURS_NEUTRES, legs }) - neutre)).toBeLessThan(1e-6);
    expect(Math.abs(piedLePlusBas({ ...FACTEURS_NEUTRES, sl: 1.2, legs: 0.7 }) - 1.2 * neutre)).toBeLessThan(1e-6);
  });

  it('R2 compose les candidats avec la pose animée sans cumul, y compris sl', () => {
    const pli = Math.PI / 3;
    const marche = new AnimationClip('Marche', 1, [
      new VectorKeyframeTrack('racine.position', [0, 1], [0, 0, 0, 0.3, -0.05, 0]),
      new VectorKeyframeTrack('racine.scale', [0, 1], [1, 1, 1, 1.1, 1.1, 1.1]),
      new QuaternionKeyframeTrack('genouG.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, Math.sin(pli / 2), Math.cos(pli / 2)]),
    ]);
    const piedsParInstant = (scene: Group, gabarit: Parameters<typeof echantillonner>[4]) => {
      const pieds: [number, number][] = [];
      const reference = gabarit?.candidats ?? peauxDesCandidats(scene, GABARIT_DES_JAMBES.appuis.plusBas);
      for (const e of echantillonner(scene, [], [marche], 0.25, gabarit)) {
        if (gabarit) expect(gabarit.racine.scale.toArray()).toEqual([0, 1, 2].map(() => expect.closeTo((1 + 0.1 * e.t) * gabarit.echelle, 6)));
        pieds.push([e.t, hauteurDesCandidats(scene, reference.courante)]);
      }
      return pieds;
    };
    const sansGabarit = piedsParInstant(jambes().scene, null);
    expect(sansGabarit.map(([t]) => t)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(new Set(sansGabarit.map(([, y]) => y.toFixed(6))).size).toBeGreaterThan(2);
    for (const facteurs of [{ ...FACTEURS_NEUTRES, legs: 0.7 }, { ...FACTEURS_NEUTRES, sl: 0.7, legs: 0.7 }, { ...FACTEURS_NEUTRES, legs: 1.3 }]) {
      const { scene } = jambes();
      const avecGabarit = piedsParInstant(scene, appliquerGabarit(scene, facteurs, GABARIT_DES_JAMBES, {}));
      expect(avecGabarit.map(([t]) => t)).toEqual(sansGabarit.map(([t]) => t));
      avecGabarit.forEach(([t, y], i) => expect(Math.abs(y - facteurs.sl * sansGabarit[i][1]), `t=${t}`).toBeLessThan(1e-6));
    }
  });

  it('après un clip de rotation seule, toute la pose de repos au gabarit est rendue à la fin et à l’abandon', () => {
    const pli = Math.PI / 3;
    const clip = new AnimationClip('Plie', 1, [
      new QuaternionKeyframeTrack('genouG.quaternion', [0, 1], [0, 0, 0, 1, Math.sin(pli / 2), 0, 0, Math.cos(pli / 2)]),
    ]);
    for (const sortie of ['consommation complète', 'abandon par return()']) {
      const { scene } = jambes();
      const gabarit = appliquerGabarit(scene, { ...FACTEURS_NEUTRES, sl: 0.7, legs: 1.3 }, GABARIT_DES_JAMBES, {});
      const repos = poseDeRepos(scene, []).os;
      const echantillons = echantillonner(scene, [], [clip], 0.25, gabarit);
      if (sortie === 'consommation complète') expect([...echantillons]).toHaveLength(5);
      else {
        echantillons.next();
        echantillons.next();
        echantillons.return(undefined);
      }
      const apres = poseDeRepos(scene, []).os;
      expect([...apres.keys()], sortie).toEqual([...repos.keys()]);
      const ecart = Math.max(...[...repos].flatMap(([nom, matrice]) => matrice.elements.map((valeur, i) =>
        Math.abs(valeur - (apres.get(nom)?.elements[i] ?? Infinity)))));
      expect.soft(ecart, sortie).toBeLessThan(1e-9);
    }
  });

  it('refuse de reposer un gabarit sans candidat avant de jouer ou de modifier la pose', () => {
    const { scene } = jambes();
    const gabarit = appliquerGabarit(scene, FACTEURS_NEUTRES, GABARIT_DES_JAMBES, {});
    const avant = poseDeRepos(scene, []).os;
    let joue = false;
    expect(() => reposerGabarit({ ...gabarit, candidats: { ...gabarit.candidats, courante: new SkinnedMesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute([], 3))) } }, () => { joue = true; }))
      .toThrow('reposerGabarit : candidats vides');
    expect(joue).toBe(false);
    expect(poseDeRepos(scene, []).os).toEqual(avant);
  });

  it('`st` pose une seule shape key de carrure, bornée à 1', () => {
    expect(poidsDeCarrure(0.9, TABLE.st)).toEqual({ [CARRURE_MOINS]: expect.closeTo(0.5, 9), [CARRURE_PLUS]: 0 });
    expect(poidsDeCarrure(1.5, TABLE.st)).toEqual({ [CARRURE_MOINS]: 0, [CARRURE_PLUS]: 1 });
    const { mesh } = cylindre();
    const forme = new Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 3), 3);
    forme.name = CARRURE_PLUS;
    mesh.geometry.morphAttributes.position = [forme];
    mesh.updateMorphTargets();
    poserFormes(mesh, poidsDeCarrure(1.1, TABLE.st));
    expect(mesh.morphTargetInfluences?.[0]).toBeCloseTo(0.5, 9);
  });

  it('`poseDuGabarit` : chaque os porte son facteur et son échelle locale, la racine et la vitesse au sol portent `sl`, les pieds sont `appuis.pieds`, les jambes `legs`, les clips plantés les marches, les déplacements la somme pondérée des silhouettes', () => {
    const osDesSilhouettes = {
      [FEMININ]: { bassin: [0.1, 0, 0], cou: [0, 0.2, 0] },
      [CORPULENCE]: { bassin: [0, 0.3, 0], cuisse: [1, 1, 1] },
      [CARRURE_MOINS]: { bras: [1, 0, 0] },
    } as const;
    const table = { ...TABLE, legs: ['cuisse', 'bassin'], arms: ['bras'], head: ['cou'], osDesSilhouettes };
    const clips = { clips: { marche: 'Marche', repos: 'Repos' }, clipsDeuxMains: { lourde2m: { marche: 'Marche_Lourde', repos: 'Repos_Lourd' }, hampe: { repos: 'Repos_Hampe' } } };
    const silhouettes = { [FEMININ]: 0.5, [CORPULENCE]: 0.25, [CARRURE_MOINS]: 0, [CARRURE_PLUS]: 1 };
    expect(poseDuGabarit({ ...gabaritEtAppuis(table, ['piedG', 'piedD']), ...clips }, { sl: 0.74, st: 1.25, legs: 0.62, arms: 1.3, head: 0.9 }, silhouettes)).toEqual({
      racine: { os: 'racine', echelle: 0.74 },
      enfantsDe: { cuisse: 0.62, bassin: 0.62, bras: 1.3, cou: 0.9 },
      echellesDesOs: { cuisse: [1, 0.62, 1], bassin: [1, 0.62, 1], bras: [1, 1.3, 1], cou: [0.9, 0.9, 0.9] },
      pieds: ['piedG', 'piedD'],
      jambes: ['cuisse', 'bassin'],
      clipsPlantes: ['Marche', 'Marche_Lourde'],
      echelleDeVitesse: 0.74,
      deplacementsDesOs: { bassin: [0.05, 0.075, 0], cou: [0, 0.1, 0], cuisse: [0.25, 0.25, 0.25] },
    });
    expect(poseDuGabarit({ gabarit: table }, FACTEURS_NEUTRES, { [CARRURE_MOINS]: 1, [FEMININ]: 0 }).deplacementsDesOs).toEqual({ bras: [1, 0, 0] });
    expect(poseDuGabarit({ gabarit: table }, FACTEURS_NEUTRES, {}).clipsPlantes).toEqual([]);
  });

  /** Racine au sol, bassin à 1 m, et par côté une cuisse de 0,45 m, un mollet de 0,45 m et un pied de 0,08 m vers
   *  l'avant ; `Marche` balance les cuisses, plie les genoux et fait monter et descendre le bassin. */
  const deuxJambes = () => {
    const os = (name: string, parent: Bone | Group, x: number, y: number, z = 0) => {
      const b = Object.assign(new Bone(), { name });
      b.position.set(x, y, z);
      parent.add(b);
      return b;
    };
    const scene = new Group();
    const racine = os('racine', scene, 0, 0);
    const bassin = os('bassin', racine, 0, 1);
    for (const [cote, x] of [['G', 0.1], ['D', -0.1]] as const) {
      const cuisse = os(`cuisse${cote}`, bassin, x, 0);
      cuisse.rotation.z = Math.PI;
      const mollet = os(`mollet${cote}`, cuisse, 0, 0.45);
      const pied = os(`pied${cote}`, mollet, 0, 0.45);
      pied.rotation.x = Math.PI / 2;
      os(`orteil${cote}`, pied, 0, 0.08);
    }
    scene.updateMatrixWorld(true);
    return { scene, racine };
  };
  const quaternion = (axe: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axe, angle).toArray();
  const X = new Vector3(1, 0, 0);
  /** La cuisse tournée vers le bas (son repos), puis balancée de `angle` autour de x. */
  const cuisse = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI).multiply(new Quaternion().setFromAxisAngle(X, angle)).toArray();
  const MARCHE = new AnimationClip('Marche', 1, [
    new VectorKeyframeTrack('bassin.position', [0, 0.5, 1], [0, 0.97, 0, 0, 1, 0, 0, 0.97, 0]),
    new QuaternionKeyframeTrack('cuisseG.quaternion', [0, 0.5, 1], [...cuisse(0.35), ...cuisse(-0.3), ...cuisse(0.35)]),
    new QuaternionKeyframeTrack('molletG.quaternion', [0, 0.5, 1], [...quaternion(X, -0.1), ...quaternion(X, -0.6), ...quaternion(X, -0.1)]),
    new QuaternionKeyframeTrack('cuisseD.quaternion', [0, 0.5, 1], [...cuisse(-0.3), ...cuisse(0.35), ...cuisse(-0.3)]),
    new QuaternionKeyframeTrack('molletD.quaternion', [0, 0.5, 1], [...quaternion(X, -0.6), ...quaternion(X, -0.1), ...quaternion(X, -0.6)]),
  ]);
  const GABARIT_DES_DEUX_JAMBES = {
    ...gabaritEtAppuis({ ...TABLE, legs: ['cuisseG', 'molletG', 'cuisseD', 'molletD'], bornes: { ...TABLE.bornes, legs: { min: 0.6, max: 1.2 } } }, ['piedG', 'piedD']),
    clips: { marche: 'Marche' },
  };
  /** Par instant de `MARCHE` (pas 0,125 s), les matrices monde des os de `deuxJambes` jouée sans gabarit, puis posée
   *  par `poserLeGabarit` sous `facteurs`, jambes pliées si `plante`. */
  const posesDuGabarit = (facteurs: typeof FACTEURS_NEUTRES, plante: boolean) => {
    const { scene, racine } = deuxJambes();
    const pose = poseDuGabarit(GABARIT_DES_DEUX_JAMBES, facteurs, {});
    const trouver = (nom: string) => scene.getObjectByName(nom) as Bone;
    const [enfants, jambes] = [enfantsDuGabarit(pose, trouver), jambesDuGabarit(pose, trouver)];
    const mixer = new AnimationMixer(scene);
    mixer.clipAction(MARCHE).play();
    return instants(MARCHE, 0.125).map((t) => {
      racine.scale.setScalar(1);
      racine.position.set(0, 0, 0);
      for (const [enfant] of enfants) enfant.position.y = 0.45;
      mixer.setTime(t);
      scene.updateMatrixWorld(true);
      const neutre = new Map<string, Matrix4>();
      scene.traverse((n) => { if ((n as Bone).isBone) neutre.set(n.name, n.matrixWorld.clone()); });
      poserLeGabarit(racine, pose.racine.echelle, enfants, plante ? jambes : [], new Vector3(0, 1, 0));
      const posee = new Map<string, Matrix4>();
      scene.traverse((n) => { if ((n as Bone).isBone) posee.set(n.name, n.matrixWorld.clone()); });
      return { neutre, posee };
    });
  };
  const ecartDeMatrices = (a: Matrix4, b: Matrix4) => Math.max(...a.elements.map((v, i) => Math.abs(v - b.elements[i])));
  const echelle = (sl: number, m: Matrix4) => new Matrix4().makeScale(sl, sl, sl).multiply(m);
  const extension = (os: ReadonlyMap<string, Matrix4>, cote: string) => {
    const [h, k, a] = [`cuisse${cote}`, `mollet${cote}`, `pied${cote}`].map((nom) => new Vector3().setFromMatrixPosition(os.get(nom)!));
    return a.distanceTo(h) / (k.distanceTo(h) + a.distanceTo(k));
  };

  it('`poserLeGabarit` plié : chaque pied et ses descendants gardent la matrice monde du clip sans gabarit multipliée par `sl`', () => {
    for (const facteurs of [{ ...FACTEURS_NEUTRES, legs: 0.6 }, { ...FACTEURS_NEUTRES, legs: 1.2 }, { ...FACTEURS_NEUTRES, sl: 0.8, legs: 0.6 }]) {
      posesDuGabarit(facteurs, true).forEach(({ neutre, posee }, t) => {
        for (const pied of ['piedG', 'piedD', 'orteilG', 'orteilD']) {
          expect(ecartDeMatrices(posee.get(pied)!, echelle(facteurs.sl, neutre.get(pied)!)), `${pied} legs=${facteurs.legs} sl=${facteurs.sl} t=${t}`).toBeLessThan(1e-6);
        }
      });
    }
  });

  it('`poserLeGabarit` plié : une jambe garde l’extension du clip sans gabarit, l’autre ne la dépasse pas', () => {
    for (const legs of [0.6, 1.2]) {
      posesDuGabarit({ ...FACTEURS_NEUTRES, legs }, true).forEach(({ neutre, posee }, t) => {
        const ecarts = ['G', 'D'].map((cote) => extension(posee, cote) - extension(neutre, cote));
        expect(Math.max(...ecarts), `legs=${legs} t=${t}`).toBeCloseTo(0, 6);
      });
    }
  });

  it('`poserLeGabarit` : aux jambes neutres le plié rend la pose du clip ; sans jambes, il ne plie rien', () => {
    posesDuGabarit({ ...FACTEURS_NEUTRES, sl: 0.8 }, true).forEach(({ neutre, posee }, t) => {
      for (const [nom, matrice] of posee) expect(ecartDeMatrices(matrice, echelle(0.8, neutre.get(nom)!)), `${nom} t=${t}`).toBeLessThan(1e-6);
    });
    posesDuGabarit({ ...FACTEURS_NEUTRES, legs: 0.6 }, false).forEach(({ neutre, posee }, t) => {
      for (const cote of ['G', 'D']) expect(extension(posee, cote), `t=${t}`).toBeCloseTo(extension(neutre, cote), 9);
      expect(ecartDeMatrices(posee.get('racine')!, neutre.get('racine')!), `t=${t}`).toBe(0);
    });
  });

  it('`echantillonner` plie les jambes sur les seuls clips plantés', () => {
    const ecartsAuSol = (clip: AnimationClip) => {
      const neutre = [...echantillonner(deuxJambes().scene, [], [clip], 0.25, null)].map((e) => e.os);
      const gabarit = appliquerGabarit(deuxJambes().scene, { ...FACTEURS_NEUTRES, legs: 0.6 }, GABARIT_DES_DEUX_JAMBES, {});
      return [...echantillonner(gabarit.scene, [], [clip], 0.25, gabarit)].map((e, t) => Math.max(...['piedG', 'piedD'].map((pied) => {
        const [a, b] = [e.os, neutre[t]].map((os) => new Vector3().setFromMatrixPosition(os.get(pied)!));
        return Math.hypot(a.x - b.x, a.z - b.z);
      })));
    };
    for (const ecart of ecartsAuSol(MARCHE)) expect(ecart).toBeLessThan(1e-6);
    expect(Math.max(...ecartsAuSol(new AnimationClip('Libre', 1, MARCHE.tracks)))).toBeGreaterThan(0.01);
  });

  it('clip planté : sous un déplacement latéral des cuisses, chaque pied finit à sa visée translatée du déplacement de son os', () => {
    const ecart = 0.04;
    const manifeste = { ...GABARIT_DES_DEUX_JAMBES, gabarit: { ...GABARIT_DES_DEUX_JAMBES.gabarit, osDesSilhouettes: { [FEMININ]: { cuisseG: [ecart, 0, 0], cuisseD: [-ecart, 0, 0] } } } } as const;
    const neutre = [...echantillonner(deuxJambes().scene, [], [MARCHE], 0.25, null)].map((e) => e.os);
    for (const legs of [0.6, 1]) {
      const gabarit = appliquerGabarit(deuxJambes().scene, { ...FACTEURS_NEUTRES, legs }, manifeste, { [FEMININ]: 1 });
      [...echantillonner(gabarit.scene, [], [MARCHE], 0.25, gabarit)].forEach((e, t) => {
        for (const [pied, dx] of [['piedG', ecart], ['piedD', -ecart]] as const) {
          const [a, b] = [e.os, neutre[t]].map((os) => new Vector3().setFromMatrixPosition(os.get(pied)!));
          expect(Math.hypot(a.x - b.x - dx, a.z - b.z), `${pied} legs=${legs} t=${t}`).toBeLessThan(1e-6);
        }
      });
    }
  });

  /** Le jouet `jouet()` posé sous `facteurs` et les silhouettes `poidsSil`, ses os déplacés de `osDesSilhouettes`. */
  const jouetPose = (osDesSilhouettes: TableDeGabarit['osDesSilhouettes'], facteurs: typeof FACTEURS_NEUTRES, poidsSil: Readonly<Record<string, number>>) => {
    const c = jouet();
    const { scene, mesh, manifeste } = sceneDuJouet(c, c.silhouettes);
    const gabarit = appliquerGabarit(scene, facteurs, { ...manifeste, gabarit: { ...c.table, osDesSilhouettes } }, poidsSil);
    poserFormes(scene, poidsSil);
    scene.updateMatrixWorld(true);
    return { c, scene, mesh, gabarit };
  };
  const DEPLACES = { [FEMININ]: { thigh: [0.03, -0.02, 0.01], calf: [0, 0.04, -0.02] }, [CORPULENCE]: { upperarm: [-0.05, 0.01, 0.02] } } as const;

  it('repos posé : avec des os déplacés et `legs`, `arms` non neutres, la peau au repos vaut celle des os non déplacés (bind + clés)', () => {
    const facteurs = { ...FACTEURS_NEUTRES, legs: 0.62, arms: 1.6 }, poidsSil = { [FEMININ]: 0.7, [CORPULENCE]: 1 };
    const peau = ({ mesh }: ReturnType<typeof jouetPose>) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new Vector3()));
    const [deplaces, nuls] = [jouetPose(DEPLACES, facteurs, poidsSil), jouetPose({}, facteurs, poidsSil)];
    const os = (p: ReturnType<typeof jouetPose>, nom: string) => (p.scene.getObjectByName(nom) as Bone).position;
    for (const nom of ['thigh', 'calf', 'upperarm']) expect(os(deplaces, nom).distanceTo(os(nuls, nom)), nom).toBeGreaterThan(0.01);
    const [a, b] = [peau(deplaces), peau(nuls)];
    expect(Math.max(...a.map((v, i) => v.distanceTo(b[i])))).toBeLessThan(1e-6);
  });

  it('pas de cumul : deux `reposerGabarit` de suite laissent les os déplacés où un seul les met', () => {
    const { gabarit } = jouetPose(DEPLACES, { ...FACTEURS_NEUTRES, legs: 0.62, arms: 1.6 }, { [FEMININ]: 1, [CORPULENCE]: 1 });
    const positions = () => gabarit.enfants.map(([b]) => b.position.clone());
    reposerGabarit(gabarit, () => {});
    const une = positions();
    reposerGabarit(gabarit, () => {});
    reposerGabarit(gabarit, () => {});
    expect(gabarit.enfants.map(([b]) => b.name)).toEqual(expect.arrayContaining(['thigh', 'calf', 'upperarm']));
    positions().forEach((p, i) => expect(p.distanceTo(une[i]), gabarit.enfants[i][0].name).toBeLessThan(1e-12));
  });

  it('`poidsDuGabarit` : noms uniques, neutre nul, demi-domaines asymétriques, extrapolation et produits des silhouettes', () => {
    const bornes = { legs: { min: 0.4, max: 1.8 }, arms: { min: 0.6, max: 1.6 }, head: { min: 0.5, max: 1.9 } };
    const silhouettes = poidsDeSilhouettes({ sex: 'F', build: 0.75, st: 0.9 }, TABLE);
    const neutre = poidsDuGabarit(FACTEURS_NEUTRES, bornes, silhouettes);
    const noms = ['legs', 'arms', 'head'].flatMap((cle) => ['moins', 'plus'].flatMap((sens) =>
      [`gabarit_${cle}_${sens}`, ...Object.keys(silhouettes).map((s) => `gabarit_${cle}_${sens}_${s}`)]));
    expect(Object.keys(neutre)).toEqual(noms);
    expect(Object.values(neutre)).toEqual(noms.map(() => 0));
    expect(nomDeCleDuGabarit('head', 'plus', 'carrure_moins')).toBe('gabarit_head_plus_carrure_moins');
    for (const [facteurs, valeurs] of [
      [{ ...FACTEURS_NEUTRES, legs: 0.7, arms: 1.3, head: 1.45 }, [0.5, 0, 0, 0.5, 0, 0.5]],
      [{ ...FACTEURS_NEUTRES, legs: 1.8, arms: 0.6, head: 0.5 }, [0, 1, 1, 0, 1, 0]],
      [{ ...FACTEURS_NEUTRES, legs: 2.6, arms: 0.2, head: 2.8 }, [0, 2, 2, 0, 0, 2]],
    ] as const) {
      const poids = poidsDuGabarit(facteurs, bornes, silhouettes);
      let i = 0;
      for (const cle of ['legs', 'arms', 'head'] as const) for (const sens of ['moins', 'plus'] as const) {
        const attendu = valeurs[i++];
        expect(poids[nomDeCleDuGabarit(cle, sens)]).toBeCloseTo(attendu, 12);
        for (const [s, w] of Object.entries(silhouettes)) expect(poids[nomDeCleDuGabarit(cle, sens, s)]).toBeCloseTo(w * attendu, 12);
      }
      expect(Object.values(poids).every((p) => p >= 0)).toBe(true);
    }
    expect(() => poidsDuGabarit(FACTEURS_NEUTRES, { ...bornes, head: { min: 1.1, max: 2 } }, silhouettes)).toThrow('gabarit.head');
  });

  it('`poserEnfantsDuGabarit` multiplie le Y local seul', () => {
    const enfant = new Bone();
    enfant.position.set(2, 3, 4);
    enfant.rotation.set(0.2, 0.3, 0.4);
    enfant.scale.set(1.1, 1.2, 1.3);
    const rotation = enfant.quaternion.clone();
    const echelle = enfant.scale.clone();
    poserEnfantsDuGabarit([[enfant, 0.62, [0, 0, 0]]]);
    expect(enfant.position.toArray()).toEqual([2, 3 * 0.62, 4]);
    expect(enfant.quaternion.toArray()).toEqual(rotation.toArray());
    expect(enfant.scale).toEqual(echelle);
  });

  it.each([false, true])('`bindsAuGabarit` : peau conservée hors sl/R2, binds non repos=%s, scène et binds originaux rendus', (bindNonRepos) => {
    const { scene, mesh, racine, haut } = cylindre();
    const bout = Object.assign(new Bone(), { name: 'bout' });
    haut.add(bout);
    bout.position.set(0.08, 0.3, -0.1);
    haut.rotation.set(0.3, -0.2, 0.4);
    racine.rotation.set(0.1, 0.5, -0.2);
    scene.position.set(3, 0.4, -2);
    scene.rotation.set(0.2, 0.7, -0.1);
    const autre = Object.assign(new Bone(), { name: 'autre' });
    racine.add(autre);
    autre.position.set(-0.2, 0.4, 0.1);
    scene.updateMatrixWorld(true);
    const squelette = new Skeleton([racine, haut, bout, autre]);
    if (bindNonRepos) squelette.boneInverses.forEach((m, i) => m.premultiply(new Matrix4().makeRotationX(0.07 * (i + 1))));
    mesh.bind(squelette, mesh.matrixWorld);
    const indices = mesh.geometry.attributes.skinIndex;
    for (let i = 0; i < indices.count; i++) if (i % 3 === 0) { indices.setX(i, 2); indices.setY(i, 3); }
    const references = Array.from({ length: indices.count }, (_, i) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
    const inverseOriginal = squelette.boneInverses.map((m) => m.clone());
    const etat = squelette.bones.map((b) => ({ position: b.position.clone(), locale: b.matrix.clone(), monde: b.matrixWorld.clone() }));
    const pose = poseDuGabarit(gabaritEtAppuis({ ...TABLE, legs: ['haut'], arms: ['racine'] }), { ...FACTEURS_NEUTRES, sl: 0.8, legs: 0.62, arms: 1.6 }, {});
    const binds = bindsAuGabarit(squelette, pose);
    expect(binds).toHaveLength(squelette.bones.length);
    squelette.bones.forEach((b, i) => {
      expect(b.position).toEqual(etat[i].position);
      expect(b.matrix).toEqual(etat[i].locale);
      expect(b.matrixWorld).toEqual(etat[i].monde);
      expect(squelette.boneInverses[i]).toEqual(inverseOriginal[i]);
    });
    binds[0].elements.forEach((n, i) => expect(n).toBeCloseTo(inverseOriginal[0].elements[i], 12));
    haut.position.y *= 1.6;
    autre.position.y *= 1.6;
    bout.position.y *= 0.62;
    scene.updateMatrixWorld(true);
    const mondeSansSl = racine.matrixWorld.clone();
    squelette.boneInverses = binds;
    racine.scale.multiplyScalar(0.8);
    racine.position.y += 0.05;
    scene.updateMatrixWorld(true);
    const similitude = racine.matrixWorld.clone().multiply(mondeSansSl.invert());
    const ecart = Math.max(...references.map((v, i) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld).distanceTo(v.clone().applyMatrix4(similitude))));
    expect(ecart).toBeLessThan(1e-6);
  });

  it('compense les binds d’un skin partiel dont le parent déformé est présent dans la hiérarchie', () => {
    const { scene, mesh, racine, haut } = cylindre();
    const element = mesh.clone();
    element.name = 'ElementPartiel';
    element.geometry = mesh.geometry.clone();
    const indices = element.geometry.attributes.skinIndex;
    const poids = element.geometry.attributes.skinWeight;
    for (let i = 0; i < indices.count; i++) { indices.setXYZW(i, 0, 0, 0, 0); poids.setXYZW(i, 1, 0, 0, 0); }
    scene.add(element);
    element.bind(new Skeleton([haut], [mesh.skeleton.boneInverses[1].clone()]), mesh.bindMatrix);
    const pose = poseDuGabarit(gabaritEtAppuis(TABLE), { ...FACTEURS_NEUTRES, legs: 1.4 }, {});
    const binds = bindsAuGabarit(element.skeleton, pose);
    expect(binds[0].elements[13]).toBeCloseTo(-0.7, 9);
    expect(element.skeleton.bones).toEqual([haut]);
    expect(haut.parent).toBe(racine);
    const avant = poseDeRepos(scene, [element]).positions.get(element);
    appliquerGabarit(scene, { ...FACTEURS_NEUTRES, legs: 1.4 }, gabaritEtAppuis(TABLE), {});
    expect(element.skeleton.boneInverses).toEqual(binds);
    const apres = poseDeRepos(scene, [element]).positions.get(element);
    expect(apres).toBeDefined();
    apres?.forEach((v, i) => expect(v).toBeCloseTo(avant?.[i] ?? Infinity, 6));
  });

  it('`poidsDeSilhouettes` : la carrure de `st`, `feminin` du sexe, `corpulence` nulle jusqu’au build neutre puis linéaire jusqu’à 1', () => {
    expect(poidsDeSilhouettes({ sex: 'F', build: 0.75, st: 0.9 }, TABLE)).toEqual({
      [CARRURE_MOINS]: expect.closeTo(0.5, 9), [CARRURE_PLUS]: 0, [FEMININ]: 1, [CORPULENCE]: expect.closeTo(0.5, 9),
    });
    expect(poidsDeSilhouettes({ sex: 'M', build: 0.2, st: 1 }, TABLE)).toEqual({ [CARRURE_MOINS]: 0, [CARRURE_PLUS]: 0, [FEMININ]: 0, [CORPULENCE]: 0 });
    expect(poidsDeSilhouettes({ sex: 'M', build: 1, st: 1 }, TABLE)[CORPULENCE]).toBe(1);
  });
});

describe('candidats du corps entier', () => {
  it('refuse de poser le gabarit sans candidat d’appui', () => {
    expect(() => appliquerGabarit(cylindre().scene, FACTEURS_NEUTRES, { gabarit: TABLE }, {})).toThrow('appuis.plusBas non vide attendu');
  });

  it('reconstitue à zéro les deltas omis dans la peau des candidats', () => {
    const { scene, mesh } = cylindre();
    const count = mesh.geometry.attributes.position.count;
    mesh.geometry.morphTargetsRelative = true;
    mesh.geometry.morphAttributes.position = [
      Object.assign(new Float32BufferAttribute(new Float32Array(count * 3), 3), { name: 'nulle' }),
      Object.assign(new Float32BufferAttribute(Array.from({ length: count }, (_, i) => [i === 0 ? 0.1 : 0, 0, 0]).flat(), 3), { name: FEMININ }),
    ];
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences?.splice(0, 2, 1, 1);
    const copies: CandidatDAppui[] = [
      { position: [0, 1, 0.1] as const, os: [{ nom: 'haut', poids: 1 }], deltas: { [FEMININ]: [0.1, 0, 0] as const } },
      { position: [0.1 * Math.sin(Math.PI / 3), 1, 0.1 * Math.cos(Math.PI / 3)] as const, os: [{ nom: 'haut', poids: 1 }], deltas: {} },
    ];
    const peaux = peauxDesCandidats(scene, copies, mesh.skeleton);
    peaux.synchroniser();
    for (const i of [0, 1]) expect(peaux.courante.getVertexPosition(i, new Vector3()).distanceTo(mesh.getVertexPosition(i, new Vector3()))).toBeLessThan(1e-6);
  });

  it('R2 ramène le candidat non-pied le plus bas au niveau sans gabarit', async () => {
    const cle = nomDeCleDuGabarit('arms', 'plus');
    const formes = formesAvecGabarit({ feminin: new Array<number>(9).fill(0) }, { [cle]: [0, 0, 0, 0, 0, 0, 0, -3, 0] });
    const base = glbFabrique({ bande: formes, clips: { Descend: [0, -0.2] } });
    const m = { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: ['feminin'] };
    const grille = grilleDesAppuis(m);
    for (const cle of ['legs', 'arms', 'head'] as const) expect(new Set(grille.map((e) => e.facteurs[cle]))).toEqual(new Set([m.gabarit.bornes[cle].min, 1, m.gabarit.bornes[cle].max]));
    const b = await chargerScene(base);
    const candidats: CandidatDAppui[] = [
      { position: [0, 0, 0] as const, os: [{ nom: 'racine', poids: 1 }], deltas: {} },
      { position: [1, 0, 0] as const, os: [{ nom: 'racine', poids: 1 }], deltas: {} },
      { position: [0, 1, 0] as const, os: [{ nom: 'pelvis', poids: 1 }], deltas: { [cle]: [0, -3, 0] as const } },
    ];
    const facteurs = { ...FACTEURS_NEUTRES, arms: TABLE.bornes.arms.max, sl: 0.7 };
    poserFormes(b.scene, { feminin: 0, ...poidsDuGabarit(facteurs, TABLE.bornes, { feminin: 0 }) });
    const g = appliquerGabarit(b.scene, facteurs, { ...m, appuis: { ...m.appuis, plusBas: candidats } }, {});
    const sans = await chargerScene(base);
    const reference = [...echantillonner(sans.scene, sans.meshes, sans.clips, 0.5)];
    const poses = [...echantillonner(b.scene, b.meshes, b.clips, 0.5, g)];
    const corpsDe = (s: typeof b) => s.meshes.filter((m) => m.name === 'Corps');
    poses.forEach((p, i) => expect(Math.abs(plusBas(p.positions, corpsDe(b)) - facteurs.sl * plusBas(reference[i].positions, corpsDe(sans)))).toBeLessThan(1e-6));
    const complet = await evaluer({ base, manifeste: { ...m, appuis: { ...m.appuis, plusBas: candidats } }, facteurs, pas: 0.5 });
    expect(complet.ecarts.filter((e) => e.garde === 'piedsAuSol')).toEqual([]);
    const incomplet = await evaluer({ base, manifeste: m, facteurs, pas: 0.5 });
    expect(incomplet.ecarts.some((e) => e.garde === 'piedsAuSol' && e.code === 'sous-le-sol')).toBe(true);
  });

  it('les binds propres à un élément monté ne changent pas les candidats de la base', () => {
    const { scene, mesh } = cylindre();
    const candidats: CandidatDAppui[] = [{ position: [0, 1, 0.1] as const, os: [{ nom: 'haut', poids: 1 }], deltas: {} }];
    const avant = hauteurDesCandidats(scene, peauxDesCandidats(scene, candidats, mesh.skeleton).courante);
    const element = new SkinnedMesh(mesh.geometry.clone());
    const inverses = mesh.skeleton.boneInverses.map((m) => m.clone().multiply(new Matrix4().makeTranslation(0, -3, 0)));
    element.bind(new Skeleton(mesh.skeleton.bones, inverses), new Matrix4());
    scene.add(element);
    expect(() => peauxDesCandidats(scene, candidats)).toThrow(/binds ambigus/);
    expect(hauteurDesCandidats(scene, peauxDesCandidats(scene, candidats, mesh.skeleton).courante)).toBe(avant);
  });
});
