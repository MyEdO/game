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
import { poseDeLaVue, type VueDeLOeil } from './oeil';

/** Recul minimal pour garder les huit coins de la boîte du profil dans la vue, avec une marge de cadrage. */
function cadrer(boite: Box3, vue: VueDeLOeil, mpc: number, aspect: number): VueDeLOeil {
  const centre = boite.getCenter(new Vector3());
  const { rotation } = poseDeLaVue(vue, mpc, 0);
  const inverse = new Quaternion().setFromEuler(rotation).invert();
  const pente = 0.83 * Math.tan((vue.champDeg ?? CHAMP_DE_L_OEIL) * Math.PI / 360);
  const { min, max } = boite;
  let recul = 0;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const p = new Vector3(x, y, z).sub(centre).applyQuaternion(inverse);
    recul = Math.max(recul, p.z + Math.max(PRES_DE_L_OEIL * 1.1, Math.abs(p.x) / (pente * aspect), Math.abs(p.y) / pente));
  }
  const oeil = new Vector3(0, 0, recul).applyEuler(rotation).add(centre);
  return { ...vue, case: { x: oeil.x / mpc, y: oeil.z / mpc }, oeilM: oeil.y };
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
  const chargements = new Map<string, ReturnType<GLTFLoader['loadAsync']>>();
  const poses = etat.battle.combatants.flatMap((c) => {
    if (!c.pos || (c.outOfRencontre && !c.dead) || !combattantEnVue(etat, c)) return [];
    const forme = formeDuCombattant(c, catalogue);
    if (!forme?.corps) return [];
    const { id, palette } = forme.corps;
    // Un assemblage propre au profil garde son porteur de référence et ses clips.
    const profil = c.creatureId;
    const tetes = entreeDe('creatures', profil, catalogue)?.traits.find((t) => t.id === 'tetes-multiples')?.value;
    const anatomie = profil && typeof tetes === 'number' && Number.isInteger(tetes) && tetes > 0
      ? bases.get(modeleDuProfil(id, profil, tetes)) : undefined;
    const base = anatomie ?? (profil ? bases.get(modeleDuProfil(id, profil)) : undefined) ?? bases.get(id);
    if (!base) return [];
    const { fichier, porteur } = base;
    if (!chargements.has(fichier)) chargements.set(fichier, chargeur.loadAsync(fichier));
    const points = pointsDuCorps(scene, c, c.pos, catalogue);
    const x = (points[0].x + points[points.length - 1].x) * mpc / 2;
    const z = (points[0].y + points[points.length - 1].y) * mpc / 2;
    const h = c.pos.h ?? coteDuSol(scene!, c.pos, catalogue);
    const hauteur = (xM: number, zM: number) => h + altitudeA(xM, zM, h) + (c.altitude ?? 0) * METRES_PAR_PIED;
    const rayon = rayonDuCorps(c, mpc, catalogue);
    const echelle = forme.echelle / porteur.echelleDArt * rayon / rayonDuCorps({ size: porteur.taille }, mpc, catalogue);
    return [{ id: c.id, profil: c.creatureId, role: c.dead ? 'mort' as const : 'repos' as const, base, palette, x, z, hauteur, echelle, nuee: c.swarm && rayon }];
  });
  if (!poses.length) return;
  const sources = new Map(await Promise.all([...chargements].map(async ([fichier, lire]) => [fichier, await lire] as const)));
  const groupe = new Group();
  const mouvements = poses.flatMap(({ id, role, base, palette, x, z, hauteur, echelle, nuee }) => {
    const source = sources.get(base.fichier)!;
    const nom = instant ? Object.entries(base.clips ?? {}).find(([r]) => r === instant.role)?.[1] : base.clips?.[role];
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
    pose.position.set(x, hauteur(x, z), z);
    groupe.add(pose);
    const animer = (corps: typeof exemplaire, phase: number) => {
      const mouvement = new AnimationMixer(corps);
      const action = mouvement.clipAction(clip).play();
      const mort = (instant?.role ?? role) === 'mort';
      action.paused = instant?.phase !== undefined;
      if (action.paused || mort) action.setLoop(LoopOnce, 1).clampWhenFinished = true;
      const depart = mort ? Number(!instant) : phase;
      action.time = (instant?.phase ?? depart) * clip.duration;
      mouvement.update(0);
      return mouvement;
    };
    if (!nuee) {
      pose.scale.setScalar(echelle);
      pose.add(exemplaire);
      return [animer(exemplaire, 0)];
    }
    const { min, max } = new Box3().setFromObject(exemplaire, true);
    const rayonDuModele = Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z));
    return NUEE.map((place, i) => {
      const corps = i ? clone(exemplaire) : exemplaire;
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
  return {
    cadrerLeBestiaire(profil: string, vues: VueDeLOeil[], aspect: number, comparer?: string) {
      const boite = new Box3();
      for (const id of comparer === undefined ? [profil] : [profil, comparer]) {
        const pose = groupe.children[poses.findIndex((p) => p.profil === id)];
        if (!pose) throw new Error(`Aucun corps visible pour le profil « ${id} ».`);
        pose.updateWorldMatrix(true, true);
        boite.expandByObject(pose, true);
      }
      return vues.map((vue) => cadrer(boite, vue, mpc, aspect));
    },
    avancer(dt: number) {
      for (const mouvement of mouvements) mouvement.update(dt);
    },
    demonter() {
      ensemble.remove(groupe);
      for (const mouvement of mouvements) mouvement.uncacheRoot(mouvement.getRoot());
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
