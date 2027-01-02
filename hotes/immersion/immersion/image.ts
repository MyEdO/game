/** L'image : son cadre, sa lumière, son dessin et son horloge. */
import { type Immersion, instantDuCiel, ombresTropVieilles, refaireLesOmbres, vieillirLesOmbres, visible } from './vivante';
import { HemisphereLight, SRGBColorSpace, Vector3 } from 'three';
import { COURBES } from './contrat';
import { lens } from '../optique';
import { compilerDansLaCible } from '../prechauffe';
import { type SourceDeLumiere, sceneSun } from '../../../src/noyau/index';
import { ENERGIE_EN_THREE } from '../atmosphere';
import { eclairer } from '../lumiere';
import { suivreLesOccultations } from '../occultation';
import { precipitations } from '../precipitations';
import { paresseux } from '../../../src/lib/paresseux';
import { allumerLesFeux, selonLeursFlammes } from '../feux';
import { brule } from '../lanternes';

/** Démonte l'immersion. */
export const demonter = (im: Immersion) => {
  if (im.demonte) return;
  im.demonte = true;
  im.vie.abort();
  im.quartiers?.arreter();
  im.habitants?.demonter();
  im.bestiaire?.demonter();
  im.rendu.setAnimationLoop(null);
  im.survol?.pilote.demonter();
  im.averses?.demonter();
  im.feux?.demonter();
  for (const flammes of im.flammes) flammes.demonter();
  im.ciel?.demonter();
  im.occultations?.demonter();
  im.taille.disconnect();
  im.oeil?.demonter();
  im.battants?.demonter();
  im.navettes?.demonter();
  im.indications.remove();
  im.rendre();
  im.toile.remove();
};
/** Les pixels de l'écran par pixel CSS qu'un appareil léger peint au plus, et ceux que tout appareil peint au moins. */
const FINESSE_LEGERE = 2, FINESSE_MOINDRE = 0.6;
const finesseDe = ({ reglages, cadence, racine: { clientWidth: l, clientHeight: h } }: Immersion) =>
  Math.max(FINESSE_MOINDRE, cadence.part * Math.min(reglages.finesse(l, h), reglages.leger ? FINESSE_LEGERE : Infinity));
export function ajuster(im: Immersion) {
  if (!visible(im)) return;
  const { clientWidth: l, clientHeight: h } = im.racine;
  im.rendu.setPixelRatio(finesseDe(im));
  im.rendu.setSize(l, h);
  im.camera.aspect = l / h;
  if (im.survol) im.survol.pilote.cadrer();
  else im.camera.updateProjectionMatrix();
  refaireLesOmbres(im);
  im.aDessiner = true;
}
function elever(im: Immersion) {
  im.porteur.position.y = im.survol ? 0 : im.altitudeA(im.camera.position.x, im.camera.position.z, im.camera.position.y - im.oeilDuVisiteurM);
  im.porteur.updateMatrixWorld();
}
/** Montre de la ville ce qui se voit d'où se tient l'œil ; de haut, le dedans qu'ouvre la coupe. */
export function montrerLesProches(im: Immersion) {
  elever(im);
  const oeil = im.camera.getWorldPosition(new Vector3()), dedansM = im.tranche.parent ? 1.5 * (oeil.y - im.tranche.position.y) : 0;
  im.quartiers?.suivre(im.survol ? im.survol.pilote.centre() : { x: oeil.x + im.origine.x, y: oeil.z + im.origine.z }, dedansM);
  im.mobilier?.suivre(oeil, dedansM);
  for (const accorder of im.portees) if (accorder(oeil, dedansM)) vieillirLesOmbres(im);
  im.pre?.semer(oeil);
}
export function dessiner(im: Immersion) {
  if (!visible(im) || !im.peindre || !(im.oeil || im.survol)) return;
  im.aDessiner = false;
  montrerLesProches(im);
  if (ombresTropVieilles(im)) refaireLesOmbres(im);
  if (im.ciel) {
    const instant = instantDuCiel(im), { x, y, z } = im.camera.position, abri = im.abriDe({ x: x / im.mpc, y: z / im.mpc }, y);
    im.ciel.actualiser(im.camera, instant, abri, im.encaissement(x, z, y));
    im.averses?.actualiser(im.camera, instant);
    if (im.feux?.actualiser(im.camera.getWorldPosition(new Vector3()), im.camera.getWorldDirection(new Vector3()), y - im.oeilDuVisiteurM, abri !== 'ciel', im.milieu.atmosphere.night.value)) im.rendu.shadowMap.needsUpdate = true;
  }
  if (im.ombresVieillies !== undefined && im.rendu.shadowMap.needsUpdate) refaireLesOmbres(im);
  im.peindre();
}
/** La courbe et la lumière de l'image : le ciel, les averses et les feux sous le panorama, une ambiante blanche sans lui. */
export const reglerLImage = (im: Immersion) => {
  im.rendu.outputColorSpace = SRGBColorSpace;
  im.rendu.toneMapping = COURBES[im.reglages.courbe];
  im.occultations = suivreLesOccultations(im.rendu, im.scene, im.camera, im.cellules);
  const soleilA = (minute: number) => sceneSun(im.scene3d, minute, im.cat);
  if (!im.panorama) im.scene.add(new HemisphereLight(0xffffff, 0xffffff, ENERGIE_EN_THREE));
  else {
    im.ciel = eclairer(im.scene, im.rendu, im.milieu.atmosphere, im.panorama, im.origine, im.eau, soleilA, im.cellules, im.reglages.leger);
    im.averses = precipitations(im.scene, im.rendu, im.ensemble, im.milieu.atmosphere);
    const vif = selonLeursFlammes(im.foyers.filter(({ genre }) => genre !== 'vapeur')), feuDe = (source: SourceDeLumiere) => {
      const { x, y, hM, couleur, energie, rayonCases } = source;
      const sol = paresseux({ cote: () => im.espace.solSous({ x, y }, hM) ?? 0 }), place = im.placeDuFeu(source), abrite = im.abriDe(source, hM) !== 'ciel';
      return vif({ place, couleur, energie, porteeM: rayonCases * im.mpc, abrite, solM: () => sol.cote, ...(!abrite && { brule: () => brule(im.milieu.atmosphere.lanternes.value, place) }) });
    };
    im.feux = allumerLesFeux(im.scene, [...im.feuxDesRues, ...im.sourcesPosees].map(feuDe), im.mobilier?.feux);
    for (const m of im.refletantes) m.envMap = im.ciel.reflets;
  }
  const optique = im.reglages.controle ? undefined : lens(im.rendu, im.scene, im.camera, im.milieu.atmosphere, im.origine);
  im.peindre = optique?.peindre ?? (() => im.rendu.render(im.scene, im.camera));
  im.compiler = (objet) => compilerDansLaCible(im.rendu, optique?.rt ?? null, objet, im.camera, im.scene, im.vie.signal);
  return optique?.programmes;
};
export const image = (im: Immersion, maintenant: number) => {
  if (!visible(im)) { im.derniere = undefined; return; }
  const ecart = im.derniere === undefined ? 0 : (maintenant - im.derniere) / 1000, dt = Math.min(0.1, ecart);
  im.derniere = maintenant;
  im.temps += dt;
  im.milieu.atmosphere.clock.value = im.temps;
  if (im.survol) {
    im.survol.pilote.avancer(dt);
    im.survol.pilote.cadrer();
  }
  if (!im.survol && im.navettes?.avancer(dt)) refaireLesOmbres(im);
  const mouvement = im.oeil?.avancer(dt), rotation = im.battants?.avancer(dt);
  im.habitants?.avancer(dt);
  if (im.bestiaire) {
    im.bestiaire.avancer(dt);
    refaireLesOmbres(im);
    im.aDessiner = true;
  }
  if (!im.regardVu.equals(im.camera.matrix)) {
    im.regardVu.copy(im.camera.matrix);
    if (im.cadence.noter(ecart)) { im.rendu.setPixelRatio(finesseDe(im)); im.aDessiner = true; }
  }
  if (rotation) refaireLesOmbres(im);
  if (!im.survol && (mouvement || rotation)) {
    im.etages?.indiquer();
    im.battants?.indiquer(im.etages?.auRez());
    im.navettes?.indiquer(im.etages?.auRez());
  }
  if (!im.aDessiner && !ombresTropVieilles(im) && !mouvement && !rotation && !im.fumer && !im.flammes.length && !im.survol && !im.reglages.climat && !(im.averses && im.instantFixe.fx.temps?.precip)) return;
  im.fumer?.(im.temps, im.camera.position.x, im.camera.position.z, im.milieu.atmosphere.night.value);
  for (const flammes of im.flammes) flammes.animer(im.temps, im.milieu.atmosphere.night.value, im.rendu.getDrawingBufferSize(im.tampon).y);
  dessiner(im);
};
