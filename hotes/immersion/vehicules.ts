import { AnimationClip, AnimationMixer, Matrix4 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { noeudsCachesSelon } from '../../src/lib/variantesDeModele';
import { definitionDeVehicule, type JeuDuNoyau, type RoleDAnimation } from '../../src/noyau/index';
import type { GroupeDePoses } from './immersion/poses';
import type { Servis } from './immersion/contrat';
import { lireLeReleve } from './releve';

interface VehiculePose {
  id: string;
  definition: string;
  position: { x: number; y: number; z: number };
  /** Rotation autour de +Y, en degrés depuis la proue +Z du modèle. */
  lacet: number;
  palette?: Record<string, string>;
  pose?: RoleDAnimation;
}

/** Le groupe d'une seule coque, sans pose jouée, à l'origine. */
export async function poseDUneCoque(definition: string, cat: JeuDuNoyau['catalogue'], servis: Servis): Promise<GroupeDePoses> {
  const modele = servis.vehicules.get(definitionDeVehicule(definition, cat)?.id ?? '');
  if (!modele) throw new Error(`Véhicule « ${definition} » : modèle absent.`);
  const { scene } = await new GLTFLoader().loadAsync(modele.fichier);
  return { racine: scene, surfaces: modele.surfaces, noeud: modele.modele, palette: {}, caches: noeudsCachesSelon([modele], []), poses: [new Matrix4()] };
}

/** Les poses restent dans le repère du relevé. Chaque instance conserve sa clé de véhicule. */
export async function posesDesVehicules(base: string, signal: AbortSignal, cat: JeuDuNoyau['catalogue'], servis: Servis) {
  const poses = await lireLeReleve<VehiculePose[]>(`${base}/vehicules.json`, signal);
  const chargeur = new GLTFLoader();
  const groupes = new Map<string, GroupeDePoses>();
  const modeles = new Map<string, ReturnType<GLTFLoader['loadAsync']>>();
  for (const { id, definition, position, lacet, palette = {}, pose } of poses) {
    const fiche = definitionDeVehicule(definition, cat);
    const modele = fiche && servis.vehicules.get(fiche.id);
    if (!modele) {
      if (pose !== undefined) throw new Error(`Véhicule ${id} : modèle « ${definition} » absent pour la pose « ${pose} ».`);
      continue;
    }
    const cle = JSON.stringify([definition, palette, pose]);
    let groupe = groupes.get(cle);
    if (!groupe) {
      const { fichier } = modele;
      const chargement = modeles.get(fichier) ?? modeles.set(fichier, chargeur.loadAsync(fichier)).get(fichier)!;
      const { scene, animations } = await chargement;
      signal.throwIfAborted();
      let racine = scene;
      if (pose !== undefined) {
        const nom = modele.clips?.[pose];
        const clip = nom && AnimationClip.findByName(animations, nom);
        if (!clip) throw new Error(`Véhicule ${id} : pose « ${pose} » absente du modèle « ${modele.modele} ».`);
        const copie = scene.clone();
        const mouvement = new AnimationMixer(copie);
        mouvement.clipAction(clip).play();
        mouvement.update(0);
        racine = copie.clone();
        mouvement.uncacheRoot(copie);
      }
      groupe = { racine, surfaces: modele.surfaces, noeud: modele.modele, palette, caches: noeudsCachesSelon([modele], []), poses: [], vehicules: [] };
      groupes.set(cle, groupe);
    }
    groupe.vehicules!.push({ id, definition });
    groupe.poses.push(new Matrix4().makeRotationY(lacet * Math.PI / 180).setPosition(position.x, position.y, position.z));
  }
  return [...groupes.values()];
}
