/** L'image : son cadre, sa lumière, son dessin et son horloge. */
import { type Immersion, instantDuCiel, visible } from './vivante';
import { HemisphereLight, InstancedMesh, SRGBColorSpace, Vector3 } from 'three';
import { COURBES } from './contrat';
import { lens } from '../optique';
import { type SourceDeLumiere, sceneSun } from '../../../src/noyau/index';
import { ENERGIE_EN_THREE } from '../atmosphere';
import { eclairer } from '../lumiere';
import { precipitations } from '../precipitations';
import { paresseux } from '../../../src/lib/paresseux';
import { allumerLesFeux, selonSesFlammes } from '../feux';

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
  im.flotte?.traverse((o) => {
    if (!(o instanceof InstancedMesh)) return;
    o.dispose();
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
  im.taille.disconnect();
  im.oeil?.demonter();
  im.battants?.demonter();
  im.navettes?.demonter();
  im.indications.remove();
  im.rendre();
  im.toile.remove();
};
export function ajuster(im: Immersion) {
  if (!visible(im)) return;
  const { clientWidth: l, clientHeight: h } = im.racine;
  im.rendu.setPixelRatio(im.reglages.finesse(l, h));
  im.rendu.setSize(l, h);
  im.camera.aspect = l / h;
  if (im.survol) im.survol.pilote.cadrer();
  else im.camera.updateProjectionMatrix();
  im.rendu.shadowMap.needsUpdate = true;
  im.aDessiner = true;
}
function elever(im: Immersion) {
  im.porteur.position.y = im.survol ? 0 : im.altitudeA(im.camera.position.x, im.camera.position.z, im.camera.position.y - im.oeilDuVisiteurM);
  im.porteur.updateMatrixWorld();
}
/** Montre de la ville ce qui se voit d'où se tient l'œil ; de haut, le dedans qu'ouvre la coupe. */
export function montrerLesProches(im: Immersion) {
  const oeil = im.camera.getWorldPosition(new Vector3()), dedansM = im.tranche.parent ? 1.5 * (oeil.y - im.tranche.position.y) : 0;
  im.quartiers?.suivre(im.survol ? im.survol.pilote.centre() : { x: oeil.x + im.origine.x, y: oeil.z + im.origine.z });
  for (const accorder of im.portees) if (accorder(oeil, dedansM)) im.rendu.shadowMap.needsUpdate = true;
  im.pre?.semer(oeil);
}
export function dessiner(im: Immersion) {
  if (!visible(im) || !im.peindre || !(im.oeil || im.survol)) return;
  im.aDessiner = false;
  elever(im);
  montrerLesProches(im);
  if (im.ciel) {
    const instant = instantDuCiel(im), { x, y, z } = im.camera.position, abri = im.abriDe({ x: x / im.mpc, y: z / im.mpc }, y);
    im.ciel.actualiser(im.camera, instant, abri, im.encaissement(x, z, y));
    im.averses?.actualiser(im.camera, instant);
    if (im.feux?.actualiser(im.camera.getWorldPosition(new Vector3()), im.camera.getWorldDirection(new Vector3()), y - im.oeilDuVisiteurM, abri !== 'ciel', im.milieu.atmosphere.night.value)) im.rendu.shadowMap.needsUpdate = true;
  }
  if (im.rendu.shadowMap.needsUpdate) im.feux?.ombrer();
  im.peindre();
}
/** La courbe et la lumière de l'image : le ciel, les averses et les feux sous le panorama, une ambiante blanche sans lui. */
export const reglerLImage = (im: Immersion) => {
  im.rendu.outputColorSpace = SRGBColorSpace;
  im.rendu.toneMapping = COURBES[im.reglages.courbe];
  im.peindre = im.reglages.controle ? () => im.rendu.render(im.scene, im.camera) : lens(im.rendu, im.scene, im.camera, im.milieu.atmosphere, im.origine);
  const soleilA = (minute: number) => sceneSun(im.scene3d, minute, im.cat);
  if (!im.panorama) im.scene.add(new HemisphereLight(0xffffff, 0xffffff, ENERGIE_EN_THREE));
  else {
    im.ciel = eclairer(im.scene, im.rendu, im.milieu.atmosphere, im.panorama, im.origine, im.eau, soleilA);
    im.averses = precipitations(im.scene, im.rendu, im.ensemble, im.milieu.atmosphere);
    const brulent = im.foyers.filter(({ genre }) => genre !== 'vapeur'), feuDe = (source: SourceDeLumiere) => {
      const { x, y, hM, couleur, energie, rayonCases } = source;
      const sol = paresseux({ cote: () => im.espace.solSous({ x, y }, hM) ?? 0 });
      return selonSesFlammes({ place: im.placeDuFeu(source), couleur, energie, porteeM: rayonCases * im.mpc, abrite: im.abriDe(source, hM) !== 'ciel', solM: () => sol.cote }, brulent);
    };
    im.feux = allumerLesFeux(im.scene, [...im.feuxDesRues, ...im.sourcesPosees].map(feuDe), im.mobilier?.feux);
    for (const m of im.refletantes) m.envMap = im.ciel.reflets;
  }
};
export const image = (im: Immersion, maintenant: number) => {
  if (!visible(im)) { im.derniere = undefined; return; }
  const dt = im.derniere === undefined ? 0 : Math.min(0.1, (maintenant - im.derniere) / 1000);
  im.derniere = maintenant;
  im.temps += dt;
  im.milieu.atmosphere.clock.value = im.temps;
  if (im.survol) {
    im.survol.pilote.avancer(dt);
    im.survol.pilote.cadrer();
  }
  if (!im.survol && im.navettes?.avancer(dt)) im.rendu.shadowMap.needsUpdate = true;
  const mouvement = im.oeil?.avancer(dt), rotation = im.battants?.avancer(dt);
  im.habitants?.avancer(dt);
  if (im.bestiaire) {
    im.bestiaire.avancer(dt);
    im.aDessiner = im.rendu.shadowMap.needsUpdate = true;
  }
  if (rotation) im.rendu.shadowMap.needsUpdate = true;
  if (!im.survol && (mouvement || rotation)) {
    im.etages?.indiquer();
    im.battants?.indiquer(im.etages?.auRez());
    im.navettes?.indiquer(im.etages?.auRez());
  }
  if (!im.aDessiner && !mouvement && !rotation && !im.fumer && !im.flammes.length && !im.survol && !im.reglages.climat && !(im.averses && im.instantFixe.fx.temps?.precip)) return;
  im.fumer?.(im.temps, im.camera.position.x, im.camera.position.z, im.milieu.atmosphere.night.value);
  for (const flammes of im.flammes) flammes.animer(im.temps, im.milieu.atmosphere.night.value, im.rendu.getDrawingBufferSize(im.tampon).y);
  dessiner(im);
};
