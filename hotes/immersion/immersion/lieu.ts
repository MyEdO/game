/** Le lieu lu avant d'être dessiné : son bâti, ses matières et ses décors servis, son relief et ses repères. */
import {
  EYE_H,
  type Jeu,
  type JeuDuNoyau,
  type Pt,
  altitudeDeLaScene,
  aretesDeLaScene,
  contourAuNiveau,
  convexesDe,
  currentSeason,
  dansLeContour,
  decorsDuBati,
  deposerLeBati,
  estUneFosse,
  lireLeReleve,
  mobilierDOffice,
  morceauxDuBati,
  oeilsSousPlafond,
  posesDesDecors,
  preparerEmpreinteDuBati,
  preparerLesDecorsDuBati,
  preparerLesPosesDesDecors,
  reperesDuReleve,
  sceneMetresPerTile,
  sceneDuVolume as sceneSansLeBati,
  sourcesPoseesDeLaScene,
} from '../../../src/noyau/index';
import { boiteDe, indexDeBoites } from '../../../src/geometry/indexDeBoites';
import type { Reglages, Respirer, Servis } from './contrat';
import { type BufferGeometry, type Material, TextureLoader } from 'three';
import { imagesDuVolume, matiereDuVolume, reglerLaPartDuCiel, texturesDEmblemes, texturesServies } from '../matieres';
import type { LireUneImage } from '../texturesCompressees';
import { batiEnFond } from '../batiEnFond';
import { atmosphere } from '../atmosphere';
import { aretesPosees, chargerLaFlotte, decorsPoses, pauvreteDe } from './poses';
import { suivreLEncaissement } from '../encaissement';
import type { Abri } from '../lumiere';
import type { EauDuReleve } from '../eau';
import { lireAuReleve, lireLeBatiServi } from '../releve';
import { reliefDuSol } from '../relief';
import { ouvrirLeSol } from '../monde';
import { PORTEES_LEGERES_M, PORTEES_M } from '../portee';
import type { VehiculePose } from '../vehicules';

/** Lit la scène de `etat` : son relevé ou son bâti calculé, ses matières, ses kits, ses décors et son relief. */
export async function lireLeLieu(etat: Jeu & Pick<JeuDuNoyau, 'catalogue'>, servis: Servis, reglages: Reglages, base: string | undefined, image: LireUneImage, respirer: Respirer, avancer: (part: number) => void, signal: AbortSignal) {
  const scene3d = etat.scene!;
  const cat = etat.catalogue;
  const sceneDuVolume = sceneSansLeBati(scene3d);
  const mpc = sceneMetresPerTile(scene3d), saison = currentSeason(etat.gameTime, cat);
  const plateau = { oeilM: EYE_H, oeilsSousPlafond: oeilsSousPlafond(sceneDuVolume, cat) };
  const chargeur = new TextureLoader();
  const lire = texturesServies(image, servis.textures);
  const releve = base ?? servis.releve;
  let partDuBati = 0, partDesDecors = 0;
  const avancerLeBati = (part: number) => {
    partDuBati = Math.max(partDuBati, part);
    avancer((partDuBati + partDesDecors) / 2);
  };
  const avancerLesDecors = (part: number) => {
    partDesDecors = part;
    avancer((partDuBati + partDesDecors) / 2);
  };
  /** Le bâti de la scène : relevé, il est tout entier là sans ses `dessins`, qui se lisent autour de l'œil ; sinon il se calcule. */
  async function lireLeBati() {
    for (const traites of preparerLesDecorsDuBati(scene3d, cat)) if (traites % 32 === 0) await respirer();
    const decorsDuSol = decorsDuBati(scene3d, cat), morceaux = morceauxDuBati(scene3d, decorsDuSol);
    await respirer();
    const servi = releve && !reglages.apercu ? await lireLeBatiServi(`${releve}/bati.bin`, signal, respirer) : undefined;
    await respirer();
    const calcul = servi && preparerEmpreinteDuBati(scene3d, decorsDuSol);
    if (calcul) for (const _ of calcul.preparer()) await respirer();
    const empreinte = calcul?.lire();
    await respirer();
    if (servi && servi.empreinte === empreinte) {
      const batiment = lireLeReleve(servi);
      await respirer();
      if (!servi.dessins?.length) return { batiment, dessins: undefined, empreinte };
      const siennesDe = morceaux.map(([{ emprises = [] }, , , voisines]) => emprises.filter((e) => !voisines?.has(e.id)));
      return { batiment, dessins: { fichiers: servi.dessins, siennesDe }, empreinte };
    }
    return { batiment: await batiEnFond(morceaux, avancerLeBati, signal), dessins: undefined, empreinte: undefined };
  }
  const rez = (scene3d.emprises ?? []).map((e) => contourAuNiveau(e, 0, mpc));

  const toits = indexDeBoites(rez.map((contour) => [boiteDe(contour), contour] as const), 16 / mpc);
  const { enScene, enReleve } = reperesDuReleve(scene3d);
  const depart = 'y' in reglages.depart ? reglages.depart : enScene({ x: reglages.depart.x, y: reglages.depart.z });
  const caves = (scene3d.batiments ?? []).flatMap((b) => (b.pieces ?? []).filter((p) => p.niveau < 0 && !p.dehors).map((p) => p.contour.map(({ x, z }) => enScene({ x, y: z }))));
  /** Le point `p` de la scène, en cases, est-il dans une maison ? */
  const sousUnToit = (p: Pt) => toits(p, p, (contour) => dansLeContour(p, contour));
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
      reglerLaPartDuCiel(m, milieu.atmosphere, dedans);
      return m;
    })).get(cle)!;
  };
  await respirer();
  const sourcesPosees = sourcesPoseesDeLaScene(scene3d, cat);
  await respirer();
  async function lireLesDecors() {
    for (const _ of preparerLesPosesDesDecors(sceneDuVolume, cat, scene3d.emprises)) await respirer();
    return decorsPoses(posesDesDecors(sceneDuVolume, cat, scene3d.emprises), cat, saison, mpc, servis, abriDe, sourcesPosees, pauvreteDe(scene3d.emprises ?? [], mpc), { depart, respirer, signal, avancer: avancerLesDecors });
  }
  const [{ batiment, dessins, empreinte }, aretes, { decors, decorsServis }, eauDuReleve, flotte, panorama] = await Promise.all([
    lireLeBati().then((bati) => { signal.throwIfAborted(); avancerLeBati(1); return bati; }),
    aretesPosees(aretesDeLaScene(sceneDuVolume, cat), mpc, servis),
    lireLesDecors(),
    releve ? lireAuReleve<EauDuReleve>(`${releve}/eau.json`, signal) : undefined,
    releve ? lireAuReleve<VehiculePose[]>(`${releve}/vehicules.json`, signal).then((poses) => poses && chargerLaFlotte(poses, signal, cat, servis, lire)) : undefined,
    reglages.controle ? undefined : chargeur.loadAsync(`${servis.textures}/sky.png`),
  ]);
  await respirer();
  const { portes, plans } = batiment;
  deposerLeBati(scene3d, cat, batiment);
  const altitude = altitudeDeLaScene(scene3d, portes);
  const eau = eauDuReleve && scene3d.fleuve && { ...eauDuReleve, fleuve: scene3d.fleuve };
  const { origine } = milieu;
  /** L'altitude (m) où se dessine ce qui se tient au point `x`, `z` de la scène, en mètres, `h` au-dessus de la rue. */
  const altitudeA = (x: number, z: number, h?: number) => altitude?.a(x + origine.x, z + origine.z, h) ?? 0;
  async function preparerLeSol() {
    const relief = altitude && await reliefDuSol(altitude, origine, respirer);
    if (relief) {
      milieu.atmosphere.carteDuSol.value = relief.carte;
      milieu.atmosphere.cadreDuSol.value = relief.cadre;
    }
    const surLesCaves = plans.filter((p) => p.planchers.some((c) => c.niveau < 0)).flatMap((p) => p.planchers.filter((c) => c.niveau === 0)
      .flatMap((c) => c.trous).concat(p.planchers.filter(estUneFosse).flatMap((c) => convexesDe(c.contour)))).map((trou) => trou.map(({ x, y }) => ({ x: x - origine.x, y: y - origine.z })));
    /** Un sol à plat, percé au-dessus des caves et levé sur les courbes de niveau. */
    return async (geometrie: BufferGeometry) => {
      const perce = ouvrirLeSol(geometrie, surLesCaves);
      return relief ? relief.epouser(perce, respirer) : perce;
    };
  }
  await respirer();
  const poserLeSol = await preparerLeSol();
  await respirer();
  const { lots, cheminees, feux, escaliers, conduits } = batiment, maisonsDOffice = mobilierDOffice(scene3d, batiment, cat);
  return {
    lieu: {
      porteesM: reglages.leger ? PORTEES_LEGERES_M : PORTEES_M, scene3d, cat, saison, mpc, plateau, lire, releve, sousUnToit, abriDe, encaissement, milieu, matieres, matiere, sourcesPosees, dessins, portes, escaliers, conduits, plans, maisonsDOffice,
      empreinte, panorama, altitude, eau, origine, altitudeA, enScene, enReleve,
    },
    apports: { sceneDuVolume, poserLeSol, flotte, lots, cheminees, feux, aretes, decors, decorsServis },
  };
}
type LieuLu = Awaited<ReturnType<typeof lireLeLieu>>;
export type Lieu = LieuLu['lieu'];
/** Ce qui ne sert qu'à monter le monde : l'immersion jouée ne le retient pas. */
export type Apports = LieuLu['apports'];
