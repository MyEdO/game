/**
 * LA PORTE DE L'IMMERSION : la scène d'une partie dessinée en 3D par three, vue à hauteur d'homme. Le monde du noyau
 * (morceaux, nappes de toit, couronnes) en maillages, ses matières texturées, ses arêtes posées par les kits
 * `arete--<famille>`, sa lumière sous le regard `immersion`, et l'œil mené sans règle. Les maisons et le mobilier
 * de la scène se dessinent par lots de bâti et instances de modèles. La marche et le survol partagent la caméra,
 * le ciel, l'horloge et la passe de dessin par `lens`, sauf sous la lumière de contrôle.
 */
import { type Jeu, type JeuDuNoyau, MINUTES_PER_DAY, espaceDeLaScene, fxDuLieu, meteoDuLieu } from '../../src/noyau/index';
import type { ImmersionMontee, Reglages, Servis, Ville } from './immersion/contrat';
import { respiration } from './respiration';
import { lireLeLieu } from './immersion/lieu';
import { monterLeMonde } from './immersion/monde';
import { Vector2, WebGLRenderer } from 'three';
import { type Immersion, instantDuCiel } from './immersion/vivante';
import { ajuster, demonter, dessiner, image, montrerLesProches, reglerLImage } from './immersion/image';
import { accorderLesPortes, meublerLesMaisons, ouvrirLesQuartiers, poserLesBattants } from './immersion/quartiers';
import { suivreLesNavettes } from './passeurs';
import { auSol, libreDansLaRue } from './immersion/marche';
import { adressesDevantLesSeuils } from './adresses';
import { place, plonger, portesDuRez, poser, poserAdresse, reprendre, survoler } from './immersion/regard';
import { prechauffer } from './prechauffe';
import { imagesCompressees } from './texturesCompressees';
import { accueillirLesHabitants, attendre, converser } from './immersion/foule';

export { COURBES, type ImmersionMontee, type ModeleServi, type PlaceDuVisiteur, type Reglages, type Servis, type Ville } from './immersion/contrat';
export { respiration } from './respiration';
export type { VueDeLOeil } from './oeil';
export type { AdresseDeVille } from './adresses';
export type { Panorama } from './panorama';
export type { Habitant, Modele, Presence, PresenceAuPoste } from './habitants';
export { gardeRobeDuModele, modelesDesHabitants, verifierHabitant } from './habitants';
export { auxHeuresDe, lireLesEvenements, type EvenementDeVille, type EvenementEnVue } from './evenements';
export { lireAuReleve } from './releve';
export type { InstantDuCiel } from './atmosphere';
export { fxDuLieu, MINUTES_PER_DAY, type Catalogue, type MeteoDuLieu } from '../../src/noyau/index';

/** Monte dans `racine` l'immersion de la scène de `etat`, ses textures et ses kits lus de `servis`, sous `reglages` ;
 *  rendue une fois tout chargé, l'ombre calculée sur le monde entier. */
export async function monterLImmersion(racine: HTMLElement, etat: Jeu & Pick<JeuDuNoyau, 'catalogue'>, servis: Servis, reglages: Reglages, ville?: Ville, avancer: (part: number) => void = () => {}): Promise<ImmersionMontee> {
  ville?.signal.throwIfAborted();
  const respirer = respiration(ville?.signal);
  const document = racine.ownerDocument, toile = document.createElement('canvas');
  const rendu = new WebGLRenderer({ canvas: toile, antialias: reglages.controle }), images = imagesCompressees(rendu, servis.compressees);
  const rendre = () => { images.oublier(); rendu.dispose(); rendu.forceContextLoss(); };
  const { lieu, monde } = await (async () => {
    const { lieu, apports } = await lireLeLieu(etat, servis, reglages, ville, images.lire, respirer, avancer);
    const monde = await monterLeMonde(lieu, apports, servis, ville, respirer, rendu);
    ville?.signal.throwIfAborted();
    return { lieu, monde };
  })().catch((erreur: unknown) => {
    rendre();
    throw erreur;
  });
  const { scene3d, cat, dessins, portes } = lieu, { scene, camera, ensemble } = monde;
  const im: Immersion = {
    ...lieu, ...monde, racine, reglages, ville, toile, rendu, rendre, respirer, vie: new AbortController(), indications: document.createElement('div'),
    taille: new ResizeObserver(() => ajuster(im)), tampon: new Vector2(), jouee: scene3d, espace: espaceDeLaScene(scene3d, cat),
    instantFixe: { minute: etat.gameTime % MINUTES_PER_DAY, fx: fxDuLieu(meteoDuLieu(etat), cat) },
    demonte: false, discussions: 0, enParole: false, aDessiner: true, temps: 0, oeilDuVisiteurM: lieu.plateau.oeilM, oeil: null, battants: null,
  };
  try {
    await poserLesBattants(im);
    ville?.signal.throwIfAborted();
    ville?.signal.addEventListener('abort', () => demonter(im), { once: true, signal: im.vie.signal });
    racine.append(toile, im.indications);
    if (dessins) await ouvrirLesQuartiers(im, dessins, avancer);
    else await im.battants?.monter(portes);
    if (lieu.maisonsDOffice.length) meublerLesMaisons(im, servis);
    reglerLImage(im);
    im.navettes = suivreLesNavettes(racine, camera, [...monde.barques?.navettes ?? [], ...monde.ascenseurs.navettes], ({ x, y, z }) => auSol(im, x / im.mpc, z / im.mpc, 0, y) ?? y + im.plateau.oeilM, im.plateau.oeilM);
    await respirer();
    const seuils = adressesDevantLesSeuils(ville?.adresses ?? [], portesDuRez(im), (x, z) => libreDansLaRue(im, x, z));
    await respirer();
    im.ciel?.actualiser(camera, instantDuCiel(im));
    montrerLesProches(im);
    await prechauffer(rendu, scene, ensemble, respirer, (part) => avancer(0.7 + 0.3 * part));
    im.taille.observe(racine);
    ajuster(im);
    if (ville) accueillirLesHabitants(im, ville, seuils);
    rendu.setAnimationLoop((maintenant) => image(im, maintenant));
    return {
      rendu, scene, camera, adresses: seuils.adresses, dessiner: () => dessiner(im), poser: (vue) => poser(im, vue), place: () => place(im), reprendre: (ici) => reprendre(im, ici),
      poserAdresse: (arrivee, emprise, vue) => poserAdresse(im, arrivee, emprise, vue), survoler: (vue) => survoler(im, vue),
      plonger: (centre, hauteurM, coupe) => plonger(im, centre, hauteurM, coupe), accorderLesPortes: (portes) => accorderLesPortes(im, portes), demonter: () => demonter(im),
      habitants: () => im.habitants?.presences() ?? [], evenements: () => im.habitants?.evenements() ?? [], attendre: (pause) => attendre(im, pause), converser: (parole) => converser(im, parole), pousser: (droite, avant) => im.oeil?.pousser(droite, avant),
    };
  } catch (erreur) {
    demonter(im);
    throw erreur;
  }
}
