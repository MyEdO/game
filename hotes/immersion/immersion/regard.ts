/** Où l'œil se pose : debout au sol, en survol, ou à la verticale d'une coupe. */
import { type Immersion, refaireLesOmbres } from './vivante';
import { type Panorama, piloterLePanorama } from '../panorama';
import { type Pt, RAYON_DE_L_OEIL_M, passageDeLOeil, pleinDe } from '../../../src/noyau/index';
import { BufferAttribute, BufferGeometry, MathUtils } from 'three';
import { CHAMP_DE_L_OEIL, type PlaceDuVisiteur } from './contrat';
import { type VueDeLOeil, menerLOeil, poseDeLaVue } from '../oeil';
import { type Passage, arriveeLibre, avecBattants, enCases, hauteurSous, libreDansLaRue, marche, marcheDansLesBatiments } from './marche';
import { suivreLesEscaliers } from '../escaliers';
import { type AdresseDeVille, devantLeSeuil } from '../adresses';

/** Où se coupe la ville vue de haut (m au-dessus d'un sol) : au-dessus des têtes et des meubles, sous le linteau des portes. */
const COUPE_M = 2.1;
/** Ce que la tranche des murs cède (m) à la coupe pour rester en vue. */
const SOUS_LA_COUPE_M = 0.01;
export function survoler(im: Immersion, vue: Panorama | null) {
  if (im.demonte) return;
  if (vue) {
    if (im.survol) im.survol.pilote.poser(vue);
    else {
      const { position, rotation, fov, near } = im.camera;
      im.survol = {
        pilote: piloterLePanorama(im.camera, im.toile, vue, im.origine),
        position: position.clone(), rotation: rotation.clone(), fov, near,
      };
      refaireLesOmbres(im);
      im.oeil?.suspendre(true);
      im.habitants?.suspendre(true);
      im.indications.hidden = true;
      im.battants?.indiquer(false);
      im.navettes?.indiquer(false);
    }
    im.survol.pilote.cadrer();
  } else {
    if (!im.survol) return;
    im.survol.pilote.demonter();
    im.camera.position.copy(im.survol.position);
    im.camera.rotation.copy(im.survol.rotation);
    im.camera.fov = im.survol.fov;
    im.camera.near = im.survol.near;
    im.camera.updateProjectionMatrix();
    im.camera.updateMatrixWorld();
    im.survol = undefined;
    im.habitants?.suspendre(false);
    im.oeil?.suspendre(im.discussions > 0);
    im.indications.hidden = false;
    im.etages?.indiquer();
    im.battants?.indiquer(im.etages?.auRez());
    refaireLesOmbres(im);
  }
  im.aDessiner = true;
  im.derniere = undefined;
  im.occultations?.perimer();
}
/** La tranche des murs, des cloisons et des cheminées à la hauteur `y`, portes et passages ouverts. */
function trancher(im: Immersion, y: number) {
  const points: number[] = [], indices: number[] = [], coupes = <T extends { bas: number; haut: number }>(pleins: readonly T[], niveau = 0) => pleins.filter((c) => c.bas + niveau < y && c.haut + niveau > y);
  const niveauDe = ({ planchers }: (typeof im.plans)[number]) => planchers.flatMap((c) => (c.emprise && im.altitude?.deLEmprise(c.emprise)) || [])[0];
  const parois = im.plans.flatMap((p) => coupes(p.planchers.flatMap((c) => c.parois), niveauDe(p))).flatMap((paroi) => [...pleinDe(paroi, paroi.bas, () => true)]);
  const souches = im.conduits.flatMap((c) => coupes([c], im.altitude?.a(c.contour[0].x, c.contour[0].y)));
  for (const plein of [...parois, ...souches.map((c) => c.contour)]) {
    const i = points.length / 3;
    for (const p of plein) points.push(p.x - im.origine.x, 0, p.y - im.origine.z);
    for (let k = 2; k < plein.length; k++) indices.push(i, i + k - 1, i + k);
  }
  im.tranche.geometry.dispose();
  im.tranche.geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)).setIndex(indices);
  im.tranche.position.y = y;
  if (!im.tranche.parent) im.ensemble.add(im.tranche);
}
export function plonger(im: Immersion, centre: { x: number; y: number }, hauteurM: number, coupe: Pt) {
  const { x, y: z } = im.enReleve(centre), hauteur = (im.espace.coteDe(coupe) ?? 0) + im.altitudeA(coupe.x * im.mpc, coupe.y * im.mpc) + COUPE_M;
  if (!im.tranche.parent || im.tranche.position.y !== hauteur - SOUS_LA_COUPE_M) trancher(im, hauteur - SOUS_LA_COUPE_M);
  survoler(im, {
    id: '', nom: '', centre: [x, 0, z], a: 0, b: 0, r: hauteurM, champ: CHAMP_DE_L_OEIL, adapter: 'plan', rapport: 0, pres: 0,
    rayonMin: hauteurM, rayonMax: hauteurM, inclinaisonMin: 0,
    plan: { altitude: hauteur, limitesX: [x, x], limitesZ: [z, z] },
  });
}
function placerLaCamera(im: Immersion, vue: VueDeLOeil, hautM?: number) {
  const z = vue.etage ?? 0;
  const oeilM = im.oeilDuVisiteurM = vue.oeilM ?? im.plateau.oeilM;
  const hauteur = hauteurSous(im, oeilM);
  const { position, rotation } = poseDeLaVue(vue, im.mpc, hautM === undefined ? hauteur(vue.case.x, vue.case.y, z) ?? oeilM : hautM + oeilM);
  im.camera.position.copy(position);
  im.camera.rotation.copy(rotation);
  im.camera.fov = vue.champDeg ?? CHAMP_DE_L_OEIL;
  im.camera.updateProjectionMatrix();
  return { z, oeilM, hauteur };
}
/** Place l'œil avant la première sélection des quartiers, sans engager la marche. */
export function placerAuDepart(im: Immersion) {
  const { depart } = im.reglages;
  const vue = 'y' in depart ? { case: depart, lacet: 0, tangage: 0 } : { ...depart, case: enCases(im, depart.x, depart.z) };
  placerLaCamera(im, { nom: '', regard: 'immersion', ...vue }, 'hautM' in depart ? depart.hautM : undefined);
  return im.enReleve(vue.case);
}
export function poser(im: Immersion, vue: VueDeLOeil, hautM?: number) {
  if (im.demonte) return;
  if (im.survol) survoler(im, null);
  const { z, oeilM, hauteur } = placerLaCamera(im, vue, hautM);
  im.oeil?.demonter();
  im.navettes?.debarquer();
  const batiLibre = avecBattants(im, oeilM > im.plateau.oeilM ? () => true
    : z ? passageDeLOeil(im.scene3d, im.cat, z, oeilM, [], () => false) : (de, vers, hors) => marche(im, oeilM).auRez.passe(de, vers, hors));
  const libre: Passage = !z && oeilM <= im.plateau.oeilM
    ? (de, vers, hors) => batiLibre(de, vers, hors)
      && (im.habitants?.passageLibre(im.enReleve(de), im.enReleve(vers), im.camera.position.y - oeilM) ?? true)
    : batiLibre;
  im.etages = im.escaliers.length && !z && oeilM <= im.plateau.oeilM
    ? suivreLesEscaliers(im.indications, im.camera, im.scene3d, im.mpc, oeilM, im.escaliers, libre, im.conduits) : undefined;
  const interieur = im.plans.length && !z && oeilM <= im.plateau.oeilM ? marcheDansLesBatiments(im, oeilM) : undefined;
  im.oeil = menerLOeil(im.camera, im.toile, im.mpc, z, (x, y, niveau) => hauteur(x, y, niveau, im.camera.position.y - oeilM), libre,
    (clic) => (im.etages?.auRez() ?? true) && (!!im.battants?.actionner(clic) || (!clic && !!im.navettes?.actionner())), im.etages, interieur, im.navettes?.aBord);
  im.oeil.suspendre(im.discussions > 0);
  im.battants?.indiquer();
  im.navettes?.indiquer(!z);
  im.derniere = undefined;
  im.aDessiner = true;
  refaireLesOmbres(im);
  im.occultations?.perimer();
}
type Optique = Pick<VueDeLOeil, 'champDeg' | 'oeilM'>;
/** Où en est le visiteur, et ce qu'il regarde ; en survol, d'où il s'est envolé. */
export function ouEstLOeil(im: Immersion): PlaceDuVisiteur & Optique {
  const { position, rotation, fov } = im.survol ?? im.camera, { x, y: z } = im.enReleve({ x: position.x / im.mpc, y: position.z / im.mpc }), { radToDeg } = MathUtils;
  return { x, z, hautM: position.y - im.oeilDuVisiteurM, lacet: -radToDeg(rotation.y), tangage: radToDeg(rotation.x), champDeg: fov, oeilM: im.oeilDuVisiteurM };
}
export function place(im: Immersion): PlaceDuVisiteur | null {
  if (im.demonte || im.navettes?.aBord() || im.etages?.enVolee()) return null;
  const { x, z, hautM, lacet, tangage } = ouEstLOeil(im);
  return { x, z, hautM, lacet, tangage };
}
export function reprendre(im: Immersion, { hautM, champDeg, oeilM, ...arrivee }: PlaceDuVisiteur & Optique) {
  if (im.demonte) return;
  const ici = enCases(im, arrivee.x, arrivee.z);
  poser(im, { nom: '', regard: 'immersion', case: ici, lacet: arrivee.lacet, tangage: arrivee.tangage, champDeg, oeilM }, hautM);
  if (!im.etages?.reprendre() && !marche(im).tient(im.espace.pointA(ici, hautM))) poserAdresse(im, arrivee, undefined, { champDeg, oeilM });
}
export const portesDuRez = (im: Immersion) => im.portes.filter((p) => p.baseM === undefined);
export function poserAdresse(im: Immersion, { x, z, lacet, tangage }: AdresseDeVille['arrivee'], emprise?: string, vue?: Optique) {
  if (im.demonte) return;
  const seuil = emprise ? devantLeSeuil(portesDuRez(im), emprise, undefined, 3, (x, z) => libreDansLaRue(im, x, z)) : undefined;
  const arrivee = seuil ?? arriveeLibre(im, x, z, lacet, (u, v) =>
    libreDansLaRue(im, u, v) && !im.habitants?.occupe((p) => Math.hypot(p.x - u, p.z - v) < 4 * RAYON_DE_L_OEIL_M));
  poser(im, {
    nom: '', regard: 'immersion', case: enCases(im, arrivee.x, arrivee.z), lacet: seuil?.lacet ?? lacet, tangage,
    champDeg: vue?.champDeg, oeilM: vue?.oeilM,
  });
}
