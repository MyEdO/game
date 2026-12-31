/** Le lieu lu avant d'être dessiné : son bâti, ses matières et ses décors servis, son relief et ses repères. */
import {
  EYE_H,
  type Jeu,
  type JeuDuNoyau,
  type Pt,
  type ReleveServi,
  altitudeDeLaScene,
  aretesDeLaScene,
  contourAuNiveau,
  convexesDe,
  currentSeason,
  dansLeContour,
  decorsDuBati,
  deposerLeBati,
  empreinteDuBati,
  estUneFosse,
  lireLeReleve,
  mobilierDOffice,
  morceauxDuBati,
  oeilsSousPlafond,
  posesDesDecors,
  reperesDuReleve,
  sceneMetresPerTile,
  sceneDuVolume as sceneSansLeBati,
  sourcesPoseesDeLaScene,
} from '../../../src/noyau/index';
import type { Reglages, Respirer, Servis, Ville } from './contrat';
import { type BufferGeometry, type Material, TextureLoader } from 'three';
import { imagesDuVolume, matiereDuVolume, mettreAuDedans, texturesDEmblemes, texturesServies } from '../matieres';
import type { LireUneImage } from '../texturesCompressees';
import { batiEnFond } from '../batiEnFond';
import { atmosphere } from '../atmosphere';
import { aretesPosees, chargerLaFlotte, decorsPoses, pauvreteDe } from './poses';
import { suivreLEncaissement } from '../encaissement';
import type { Abri } from '../lumiere';
import type { EauDuReleve } from '../eau';
import { deplier } from '../depliage';
import { reliefDuSol } from '../relief';
import { ouvrirLeSol } from '../monde';
import { PORTEES_LEGERES_M, PORTEES_M } from '../portee';
import type { VehiculePose } from '../vehicules';

/** Le fichier `adresse` du relevé, déplié s'il est `compresse` ; aucun s'il n'est pas servi. */
async function lireAuReleve<T>(adresse: string, signal?: AbortSignal, compresse = false): Promise<T | undefined> {
  const r = await fetch(adresse, { signal, cache: 'no-cache' });
  if (r.status === 404) return undefined;
  if (!r.ok) throw new Error(`Relevé inaccessible (${r.status}) : ${adresse}`);
  return (compresse ? deplier(r) : r).json();
}

/** Lit la scène de `etat` : son relevé ou son bâti calculé, ses matières, ses kits, ses décors et son relief. */
export async function lireLeLieu(etat: Jeu & Pick<JeuDuNoyau, 'catalogue'>, servis: Servis, reglages: Reglages, ville: Ville | undefined, image: LireUneImage, respirer: Respirer, avancer: (part: number) => void) {
  const scene3d = etat.scene!;
  const cat = etat.catalogue;
  const sceneDuVolume = sceneSansLeBati(scene3d);
  const mpc = sceneMetresPerTile(scene3d), saison = currentSeason(etat.gameTime, cat);
  const plateau = { oeilM: EYE_H, oeilsSousPlafond: oeilsSousPlafond(sceneDuVolume, cat) };
  const chargeur = new TextureLoader();
  const lire = texturesServies(image, servis.textures);
  const releve = ville?.base ?? servis.releve;
  const decorsDuSol = decorsDuBati(scene3d, cat), morceaux = morceauxDuBati(scene3d, decorsDuSol);
  /** Le bâti de la scène : relevé, il est tout entier là sans ses `dessins`, qui se lisent autour de l'œil ; sinon il se calcule. */
  async function lireLeBati() {
    const servi = releve && !reglages.apercu ? await lireAuReleve<ReleveServi>(`${releve}/bati.bin`, ville?.signal, true) : undefined;
    if (servi?.empreinte === empreinteDuBati(scene3d, decorsDuSol)) return { batiment: lireLeReleve(servi), dessins: servi.dessins };
    return { batiment: await batiEnFond(morceaux, (part) => avancer(0.7 * part), ville?.signal), dessins: undefined };
  }
  const rez = (scene3d.emprises ?? []).map((e) => contourAuNiveau(e, 0, mpc));

  const cadres = rez.map((contour) => {
    const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  });
  const { enScene, enReleve } = reperesDuReleve(scene3d);
  const caves = (scene3d.batiments ?? []).flatMap((b) => (b.pieces ?? []).filter((p) => p.niveau < 0 && !p.dehors).map((p) => p.contour.map(({ x, z }) => enScene({ x, y: z }))));
  /** Le point `p` de la scène, en cases, est-il dans une maison ? */
  const sousUnToit = (p: Pt) => cadres.some((c, i) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1 && dansLeContour(p, rez[i]));
  /** Ce qui couvre le point `p` de la scène, en cases, à `hM` mètres de la rue : la terre d'une cave, qui court aussi hors des maisons, ou un toit. */
  const abriDe = (p: Pt, hM: number): Abri => hM < 0 && caves.some((c) => dansLeContour(p, c)) ? 'terre' : sousUnToit(p) ? 'toit' : 'ciel';

  const milieu = {
    atmosphere: atmosphere(),
    lireReleve: releve ? texturesServies(image, releve) : undefined,
    emblemes: texturesDEmblemes(chargeur, cat),
    origine: scene3d.origineDuReleve ?? { x: 0, z: 0 },
    contours: rez.map((contour) => contour.map((p) => ({ x: p.x * mpc, z: p.y * mpc }))),
  };
  const encaissement = suivreLEncaissement((scene3d.emprises ?? []).map((e, i) => ({ contour: milieu.contours[i], hautM: e.batisseur && 'h' in e.batisseur ? e.batisseur.h : 0 })));
  const matieres = new Map<string, Promise<Material>>();
  /** La matière `nom` du bâti, au dehors ou au dedans d'une maison. */
  const matiere = (nom: string, dedans = false) => {
    const cle = dedans ? `${nom}|dedans` : nom;
    return matieres.get(cle) ?? matieres.set(cle, matiereDuVolume(nom, imagesDuVolume(nom, servis.fichiers), lire, milieu).then((m) => {
      if (dedans) mettreAuDedans(m, milieu.atmosphere);
      return m;
    })).get(cle)!;
  };
  const sourcesPosees = sourcesPoseesDeLaScene(scene3d, cat);
  const [{ batiment, dessins }, aretes, { decors, decorsServis }, eauDuReleve, flotte, panorama] = await Promise.all([
    lireLeBati(),
    aretesPosees(aretesDeLaScene(sceneDuVolume, cat), mpc, servis),
    decorsPoses(posesDesDecors(sceneDuVolume, cat, scene3d.emprises), cat, saison, mpc, servis, abriDe, sourcesPosees, pauvreteDe(scene3d.emprises ?? [], mpc)),
    releve ? lireAuReleve<EauDuReleve>(`${releve}/eau.json`, ville?.signal) : undefined,
    releve ? lireAuReleve<VehiculePose[]>(`${releve}/vehicules.json`, ville?.signal).then((poses) => poses && chargerLaFlotte(poses, ville?.signal, cat, servis, lire)) : undefined,
    reglages.controle ? undefined : chargeur.loadAsync(`${servis.textures}/sky.png`),
  ]);
  await respirer();
  const { portes, plans } = batiment;
  deposerLeBati(scene3d, cat, batiment);
  const altitude = altitudeDeLaScene(scene3d, portes);
  const eau = eauDuReleve && scene3d.fleuve && { ...eauDuReleve, fleuve: scene3d.fleuve };
  const { origine } = milieu;
  const relief = altitude && reliefDuSol(altitude, origine);
  if (relief) {
    milieu.atmosphere.carteDuSol.value = relief.carte;
    milieu.atmosphere.cadreDuSol.value = relief.cadre;
  }
  /** L'altitude (m) où se dessine ce qui se tient au point `x`, `z` de la scène, en mètres, `h` au-dessus de la rue. */
  const altitudeA = (x: number, z: number, h?: number) => altitude?.a(x + origine.x, z + origine.z, h) ?? 0;
  /** Un sol à plat, percé au-dessus des caves et levé sur les courbes de niveau. */
  const poserLeSol = (geometrie: BufferGeometry) => {
    const perce = ouvrirLeSol(geometrie, surLesCaves);
    return relief ? relief.epouser(perce) : perce;
  };
  const surLesCaves = plans.filter((p) => p.planchers.some((c) => c.niveau < 0)).flatMap((p) => p.planchers.filter((c) => c.niveau === 0)
    .flatMap((c) => c.trous).concat(p.planchers.filter(estUneFosse).flatMap((c) => convexesDe(c.contour)))).map((trou) => trou.map(({ x, y }) => ({ x: x - origine.x, y: y - origine.z })));
  const { lots, cheminees, feux, escaliers, conduits } = batiment, maisonsDOffice = mobilierDOffice(scene3d, batiment, cat);
  return {
    lieu: {
      porteesM: reglages.leger ? PORTEES_LEGERES_M : PORTEES_M, scene3d, cat, saison, sceneDuVolume, mpc, plateau, lire, releve, morceaux, sousUnToit, abriDe, encaissement, milieu, matieres, matiere, sourcesPosees, dessins, portes, escaliers, conduits, plans, maisonsDOffice,
      flotte, panorama, altitude, eau, origine, altitudeA, poserLeSol, enScene, enReleve,
    },
    apports: { lots, cheminees, feux, aretes, decors, decorsServis },
  };
}
type LieuLu = Awaited<ReturnType<typeof lireLeLieu>>;
export type Lieu = LieuLu['lieu'];
/** Ce qui ne sert qu'à monter le monde : l'immersion jouée ne le retient pas. */
export type Apports = LieuLu['apports'];
