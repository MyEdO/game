import {
  AnimationClip,
  AnimationMixer,
  Box3,
  Group,
  LoopOnce,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three';
import { modeleDuProfil } from '../../src/lib/variantesDeModele';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  combattantEnVue, coteDuSol, entreeDe, formeDuCombattant, METRES_PAR_PIED, pointsDuCorps, rayonDuCorps, sceneMetresPerTile,
  type Jeu, type JeuDuNoyau, type Palette,
} from '../../src/noyau/index';
import { CHAMP_DE_L_OEIL, type BaseServie, type Reglages, type Servis } from './immersion/contrat';
import { PRES_DE_L_OEIL } from './lumiere';
import { animerPrise, monterObjetTenu, reglerVisibiliteDePrise } from './objetTenu';
import { poseDeLaVue, type VueDeLOeil } from './oeil';

type VueDuBestiaire = VueDeLOeil & { comparaison?: Map<string, Vector3> };

/** Garder les dalles sous les silhouettes devant le plan proche, sans réduire le sujet dans l’image. */
function cadrer(boites: Box3[], centre: Vector3, sol: number, vue: VueDeLOeil, mpc: number, aspect: number): VueDeLOeil {
  const { rotation } = poseDeLaVue(vue, mpc, 0);
  const inverse = new Quaternion().setFromEuler(rotation).invert();
  const arriere = new Vector3(0, 0, 1).applyEuler(rotation);
  const occupation = 0.83, proche = PRES_DE_L_OEIL * 1.1;
  const pente = occupation * Math.tan((vue.champDeg ?? CHAMP_DE_L_OEIL) * Math.PI / 360);
  const coins: { z: number; rayon: number }[] = [];
  let recul = 0, reculSol = 0;
  for (const { min, max } of boites) {
    const bord = (axe: 'x' | 'z') => arriere[axe] >= 0
      ? (Math.round(max[axe] / mpc) + 0.5) * mpc
      : (Math.round(min[axe] / mpc) - 0.5) * mpc;
    const dalle = new Vector3(bord('x'), sol, bord('z'));
    reculSol = Math.max(reculSol, dalle.sub(centre).dot(arriere) + proche);
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      const p = new Vector3(x, y, z).sub(centre).applyQuaternion(inverse);
      const rayon = Math.max(Math.abs(p.x) / aspect, Math.abs(p.y));
      coins.push({ z: p.z, rayon });
      recul = Math.max(recul, p.z + Math.max(proche, rayon / pente));
    }
  }
  const oeil = arriere.multiplyScalar(Math.max(recul, reculSol)).add(centre);
  const cadre = { ...vue, case: { x: oeil.x / mpc, y: oeil.z / mpc }, oeilM: oeil.y };
  if (reculSol > recul) {
    const ouverture = Math.max(...coins.map(({ z, rayon }) => rayon / (reculSol - z)));
    cadre.champDeg = 360 / Math.PI * Math.atan(ouverture / occupation);
  }
  return cadre;
}

/** Un exemplaire ne teint jamais le matériau partagé par les autres porteurs de la base. */
function teinter(matiere: Material, base: BaseServie, palette?: Palette) {
  const surface = base.surfaces.find((s) => s.nom === matiere.name);
  const couleur = surface && palette?.[surface.palette as keyof Palette];
  if (!couleur || !(matiere instanceof MeshStandardMaterial)) return matiere;
  const copie = matiere.clone();
  copie.color.set(couleur);
  return copie;
}

/** Motif visuel de la nuée, en parts du rayon de son emprise. */
const NUEE = [
  { x: 0.02, z: 0, angle: -0.3, rayon: 0.25 },
  { x: -0.51, z: -0.36, angle: 0.5, rayon: 0.22 },
  { x: 0.06, z: -0.66, angle: -0.6, rayon: 0.26 },
  { x: 0.61, z: -0.29, angle: 1.2, rayon: 0.19 },
  { x: 0.52, z: 0.28, angle: 0.1, rayon: 0.23 },
  { x: -0.07, z: 0.61, angle: 0.7, rayon: 0.27 },
  { x: -0.64, z: 0.19, angle: -1.1, rayon: 0.24 },
];

/** Les combattants visibles de la rencontre, au centre de leur empreinte. Un corps est construit en mètres, à
 *  l'échelle de son porteur de référence. Le rapport des rayons et celui des échelles d'art s'appliquent une fois. */
export async function poserLeBestiaire(
  etat: Jeu & Pick<JeuDuNoyau, 'catalogue'>, bases: Servis['corps'], ensemble: Group, altitudeA: (x: number, z: number, h?: number) => number,
  instant?: Reglages['instantDuBestiaire'],
) {
  if (instant?.phase !== undefined && !(instant.phase >= 0 && instant.phase <= 1)) throw new Error('Phase du bestiaire attendue entre 0 et 1.');
  if (!etat.battle || !bases.size) return;
  const { scene, catalogue } = etat, mpc = sceneMetresPerTile(scene);
  const chargeur = new GLTFLoader();
  const equipement = instant?.equipement;
  const poses = etat.battle.combatants.flatMap((c) => {
    if (!c.pos || (c.outOfRencontre && !c.dead) || !combattantEnVue(etat, c)) return [];
    if (equipement && c.creatureId !== equipement.profil) return [];
    const forme = formeDuCombattant(c, catalogue);
    if (!forme) return [];
    const id = forme.corps?.id, palette = forme.corps?.palette;
    // Un assemblage propre au profil garde son porteur de référence et ses clips.
    const profil = c.creatureId;
    const tetes = id && entreeDe('creatures', profil, catalogue)?.traits.find((t) => t.id === 'tetes-multiples')?.value;
    const anatomie = id && profil && typeof tetes === 'number' && Number.isInteger(tetes) && tetes > 0
      ? bases.get(modeleDuProfil(id, profil, tetes)) : undefined;
    const portrait = profil ? bases.get(modeleDuProfil(id ?? 'habitant', profil)) : undefined;
    const base = anatomie ?? portrait ?? (id ? bases.get(id) : undefined);
    if (!base) return [];
    const { porteur } = base;
    const points = pointsDuCorps(scene, c, c.pos, catalogue);
    const x = (points[0].x + points[points.length - 1].x) * mpc / 2;
    const z = (points[0].y + points[points.length - 1].y) * mpc / 2;
    const h = c.pos.h ?? coteDuSol(scene!, c.pos, catalogue);
    const hauteur = (xM: number, zM: number) => h + altitudeA(xM, zM, h) + (c.altitude ?? 0) * METRES_PAR_PIED;
    const rayon = rayonDuCorps(c, mpc, catalogue);
    const echelle = forme.echelle / porteur.echelleDArt * rayon / rayonDuCorps({ size: porteur.taille }, mpc, catalogue);
    const role = c.dead ? 'mort' : 'repos';
    const nom = instant?.role !== undefined ? Object.entries(base.clips ?? {}).find(([r]) => r === instant.role)?.[1] : base.clips?.[role];
    const objets = [...(equipement?.objets ?? base.objets ?? [])].filter(([prise]) => {
      if (!nom || !base.prisesOccupees?.[nom]?.includes(prise)) return true;
      if (equipement) throw new Error(`Prise ${prise} occupée pendant le geste : ${nom}`);
      return false;
    });
    if (nom) objets.push(...(base.objetsDeGeste?.get(nom) ?? []));
    return [{ id: c.id, profil, role, nom, objets, base, palette, x, z, hauteur, echelle, nuee: c.swarm && rayon }];
  });
  if (equipement && (poses.length !== 1 || poses[0].nuee)) throw new Error('Un objet tenu demande un seul porteur hors nuée.');
  if (!poses.length) return;
  const fichiers = new Set(poses.map((p) => p.base.fichier));
  for (const { objets } of poses) for (const [, objet] of objets) fichiers.add(objet.fichier);
  const sources = new Map(await Promise.all([...fichiers].map(async (fichier) => [fichier, await chargeur.loadAsync(fichier)] as const)));
  const groupe = new Group();
  const mouvements = poses.flatMap(({ id, profil, role, nom, objets, base, palette, x, z, hauteur, echelle, nuee }) => {
    const source = sources.get(base.fichier)!;
    const clip = nom ? AnimationClip.findByName(source.animations, nom) : null;
    if (!clip) throw new Error(`Corps « ${base.modele} » : animation « ${instant?.role ?? role} » absente.`);
    const exemplaire = clone(source.scene);
    exemplaire.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.material = Array.isArray(o.material)
        ? o.material.map((m: Material) => teinter(m, base, palette))
        : teinter(o.material, base, palette);
    });
    const pose = new Group();
    pose.name = id;
    pose.userData.profil = profil;
    pose.position.set(x, hauteur(x, z), z);
    groupe.add(pose);
    const animer = (corps: typeof exemplaire, phase: number) => {
      const prises = objets.map(([prise, objet]) => {
        const cible = base.prises?.[prise];
        if (!cible?.os) throw new Error(`Prise ${prise} absente du porteur : ${base.modele}`);
        const modele = sources.get(objet.fichier)!;
        const pieces = monterObjetTenu(corps, modele.scene, objet.source, cible);
        return { pieces, fin: objet.fin, deformer: animerPrise(pieces, modele.animations, clip.name) };
      });
      const mouvement = new AnimationMixer(corps);
      const action = mouvement.clipAction(clip).play();
      const mort = (instant?.role ?? role) === 'mort';
      action.paused = instant?.phase !== undefined;
      if (action.paused || mort) action.setLoop(LoopOnce, 1).clampWhenFinished = true;
      const depart = mort ? Number(instant?.role === undefined) : phase;
      action.time = (instant?.phase ?? depart) * clip.duration;
      const avancer = (dt: number) => {
        mouvement.update(dt);
        const progression = instant?.phase ?? action.time / clip.duration;
        for (const { pieces, fin, deformer } of prises) {
          reglerVisibiliteDePrise(pieces, progression, fin);
          deformer?.(progression);
        }
      };
      avancer(0);
      return { mouvement, avancer };
    };
    if (!nuee) {
      pose.scale.setScalar(echelle);
      pose.add(exemplaire);
      return [animer(exemplaire, 0)];
    }
    const { min, max } = new Box3().setFromObject(exemplaire, true);
    const rayonDuModele = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
    const exemplaires = NUEE.map((_, i) => i ? clone(exemplaire) : exemplaire);
    return NUEE.map((place, i) => {
      const corps = exemplaires[i];
      const point = new Group().add(corps);
      const dx = place.x * nuee, dz = place.z * nuee;
      point.position.set(dx, hauteur(x + dx, z + dz) - pose.position.y, dz);
      point.rotation.y = place.angle;
      point.scale.setScalar(Math.min(echelle, place.rayon * nuee / rayonDuModele));
      pose.add(point);
      return animer(corps, i / NUEE.length);
    });
  });
  ensemble.add(groupe);
  const origines = groupe.children.map((pose) => pose.position.clone());
  return {
    cadrerLeBestiaire(profil: string, vues: VueDeLOeil[], aspect: number, comparer?: string) {
      const sujets = (comparer === undefined ? [profil] : [profil, comparer]).map((id) => {
        const i = poses.findIndex((p) => p.profil === id);
        const pose = groupe.children[i];
        if (!pose) throw new Error(`Aucun corps visible pour le profil « ${id} ».`);
        pose.updateWorldMatrix(true, true);
        const boite = new Box3(), point = new Vector3();
        pose.traverseVisible((o) => {
          if (!(o instanceof Mesh)) return;
          for (let j = 0; j < o.geometry.attributes.position.count; j++) {
            boite.expandByPoint(o.getVertexPosition(j, point).applyMatrix4(o.matrixWorld));
          }
        });
        boite.translate(origines[i].clone().sub(pose.position));
        return { id: poses[i].id, origine: origines[i], boite, centre: boite.getCenter(new Vector3()) };
      });
      const [a, b] = sujets;
      if (!b) return vues.map((vue) => cadrer([a.boite], a.centre, a.origine.y, vue, mpc, aspect));
      const milieu = a.centre.clone().lerp(b.centre, 0.5);
      const sol = Math.min(a.origine.y, b.origine.y);
      return vues.map((vue): VueDuBestiaire => {
        const droite = new Vector3(1, 0, 0).applyEuler(poseDeLaVue(vue, mpc, 0).rotation);
        const axe = new Vector3(Math.abs(droite.x), 0, Math.abs(droite.z));
        const largeurs = sujets.map(({ boite }) => boite.getSize(new Vector3()).dot(axe));
        const marge = (largeurs[0] + largeurs[1]) * 0.05;
        const comparaison = new Map<string, Vector3>();
        const boites = sujets.map(({ id, origine, centre, boite }, i) => {
          const delta = milieu.clone().sub(centre).addScaledVector(droite, (i ? 1 : -1) * (largeurs[1 - i] / 2 + marge));
          delta.y = sol - origine.y;
          comparaison.set(id, origine.clone().add(delta));
          return boite.clone().translate(delta);
        });
        const cible = milieu.clone();
        cible.y = (Math.min(...boites.map((b) => b.min.y)) + Math.max(...boites.map((b) => b.max.y))) / 2;
        return { ...cadrer(boites, cible, sol, vue, mpc, aspect), comparaison };
      });
    },
    placer(vue: VueDuBestiaire) {
      groupe.children.forEach((pose, i) => pose.position.copy(vue.comparaison?.get(poses[i].id) ?? origines[i]));
    },
    avancer(dt: number) {
      for (const { avancer } of mouvements) avancer(dt);
    },
    demonter() {
      ensemble.remove(groupe);
      for (const { mouvement } of mouvements) mouvement.uncacheRoot(mouvement.getRoot());
      const ressources = new Set<{ dispose(): void }>();
      groupe.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        if (o instanceof SkinnedMesh) ressources.add(o.skeleton);
        ressources.add(o.geometry);
        for (const m of [o.material].flat()) {
          ressources.add(m);
          for (const contenu of Object.values(m)) if (contenu instanceof Texture) ressources.add(contenu);
        }
      });
      for (const ressource of ressources) ressource.dispose();
    },
  };
}
