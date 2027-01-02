/**
 * LA PORTE DE L'IMMERSION : la scène d'une partie dessinée en 3D par three, vue à hauteur d'homme. Le monde du noyau
 * (morceaux, nappes de toit, couronnes) en maillages, ses matières texturées, ses arêtes posées par les kits
 * `arete--<famille>`, sa lumière sous le regard `immersion`, et l'œil mené sans règle. Les maisons et le mobilier
 * de la scène se dessinent par lots de bâti et instances de modèles. La marche et le survol partagent la caméra,
 * le ciel, l'horloge et la passe de dessin par `lens`, sauf sous la lumière de contrôle.
 */
import { type Jeu, type JeuDuNoyau, dayIndex, MINUTES_PER_DAY, espaceDeLaScene, fxDuLieu, meteoDuLieu } from '../../src/noyau/index';
import type { ImmersionMontee, Reglages, Servis, Ville } from './immersion/contrat';
import { respiration } from './respiration';
import { lireLeLieu } from './immersion/lieu';
import { monterLeMonde } from './immersion/monde';
import { Matrix4, Vector2, WebGLRenderer } from 'three';
import { suivreLaCadence } from './cadence';
import { type Immersion, instantDuCiel } from './immersion/vivante';
import { ajuster, demonter, dessiner, image, montrerLesProches, reglerLImage } from './immersion/image';
import { accorderLesPortes, meublerLesMaisons, ouvrirLesQuartiers, poserLesBattants } from './immersion/quartiers';
import { suivreLesNavettes } from './passeurs';
import { auSol, libreDansLaRue } from './immersion/marche';
import { adressesDevantLesSeuils } from './adresses';
import type { EtatDesPortes } from './portes';
import type { Parole } from './habitants';
import {
  ouEstLOeil,
  place,
  placerAuDepart,
  plonger,
  portesDuRez,
  poser,
  poserAdresse,
  reprendre,
  survoler,
} from './immersion/regard';
import { prechauffer } from './prechauffe';
import { imagesCompressees } from './texturesCompressees';
import { accueillirLesHabitants, attendre, converser } from './immersion/foule';
import { poserLeBestiaire } from './bestiaire';

export {
  COURBES,
  type ImmersionMontee,
  type ModeleServi,
  type PlaceDuVisiteur,
  type Reglages,
  type Servis,
  type Ville,
  type BaseServie,
} from './immersion/contrat';
export { respiration } from './respiration';
export type { VueDeLOeil } from './oeil';
export type { AdresseDeVille } from './adresses';
export type { Panorama } from './panorama';
export type { Habitant, Population, Presence, PresenceAuPoste } from './habitants';
export { gardeRobeDuModele, type Modele, modelesDesHabitants, verifierHabitant } from './habitants/corps';
export { lireLesEvenements, type EvenementDeVille, type EvenementEnVue } from './evenements';
export { lireAuReleve } from './releve';
export type { InstantDuCiel } from './atmosphere';
export { dayIndex, fxDuLieu, MINUTES_PER_DAY, type Catalogue, type MeteoDuLieu } from '../../src/noyau/index';

type EtatVu = Jeu & Pick<JeuDuNoyau, 'catalogue'>;
/** Monte une fois l'immersion, une fois tout chargé et l'ombre calculée sur le monde entier. `couper` : l'appareil a repris sa carte graphique. */
async function monter(racine: HTMLElement, etat: EtatVu, servis: Servis, reglages: Reglages, ville: Ville | undefined, avancer: (part: number) => void, couper: () => void, visite: AbortSignal) {
  visite.throwIfAborted();
  const document = racine.ownerDocument, toile = document.createElement('canvas'), vie = new AbortController();
  const signal = AbortSignal.any([visite, vie.signal]), respirer = respiration(signal);
  toile.addEventListener('webglcontextlost', () => { couper(); vie.abort(); }, { once: true, signal: vie.signal });
  const rendu = new WebGLRenderer({ canvas: toile, antialias: reglages.controle }), images = imagesCompressees(rendu, servis.compressees, reglages.leger);
  // Lire l'état d'un programme attend sa liaison : la carte graphique ne les lierait plus de front.
  rendu.debug.checkShaderErrors = reglages.controle;
  const rendre = () => { vie.abort(); images.oublier(); rendu.dispose(); rendu.forceContextLoss(); };
  let pourcentage = 0;
  const montage = (part: number) => {
    const atteint = Math.floor(part * 100);
    if (signal.aborted || atteint <= pourcentage) return;
    pourcentage = atteint;
    avancer(part);
  };
  const { lieu, monde } = await (async () => {
    await respirer();
    const { lieu, apports } = await lireLeLieu(etat, servis, reglages, ville?.base, images.lire, respirer, (part) => montage(0.2 * part), signal);
    signal.throwIfAborted();
    await respirer();
    const monde = await monterLeMonde(lieu, apports, servis, ville, respirer, rendu, (part) => montage(0.2 + 0.15 * part), signal);
    signal.throwIfAborted();
    return { lieu, monde };
  })().catch((erreur: unknown) => {
    rendre();
    throw erreur;
  });
  const { scene3d, cat, dessins, portes } = lieu, { scene, camera, ensemble } = monde;
  const im: Immersion = {
    ...lieu, ...monde, racine, reglages, ville, toile, rendu, rendre, respirer, vie, indications: document.createElement('div'),
    taille: new ResizeObserver(() => ajuster(im)), tampon: new Vector2(), jouee: scene3d, espace: espaceDeLaScene(scene3d, cat),
    instantFixe: { jour: dayIndex(etat.gameTime), minute: etat.gameTime % MINUTES_PER_DAY, fx: fxDuLieu(meteoDuLieu(etat), cat) },
    demonte: false, discussions: 0, enParole: false, aDessiner: true, temps: 0, cadence: suivreLaCadence(), regardVu: new Matrix4(), oeilDuVisiteurM: lieu.plateau.oeilM, oeil: null, battants: null,
  };
  try {
    const depart = placerAuDepart(im);
    im.bestiaire = await poserLeBestiaire(etat, servis.corps, ensemble, im.altitudeA, reglages.instantDuBestiaire);
    await poserLesBattants(im);
    signal.throwIfAborted();
    signal.addEventListener('abort', () => demonter(im), { once: true });
    racine.append(toile, im.indications);
    if (dessins) await ouvrirLesQuartiers(im, depart, dessins, (part) => montage(0.35 + 0.35 * part));
    else {
      await im.battants?.monter(portes);
      montage(0.7);
    }
    signal.throwIfAborted();
    if (lieu.maisonsDOffice.length) meublerLesMaisons(im, servis);
    im.navettes = suivreLesNavettes(racine, camera, [...monde.barques?.navettes ?? [], ...monde.ascenseurs.navettes], ({ x, y, z }) => auSol(im, x / im.mpc, z / im.mpc, 0, y) ?? y + im.plateau.oeilM, im.plateau.oeilM);
    await respirer();
    const seuils = adressesDevantLesSeuils(ville?.adresses ?? [], portesDuRez(im), (x, z) => libreDansLaRue(im, x, z));
    await respirer();
    const optique = reglerLImage(im);
    montrerLesProches(im);
    im.ciel?.actualiser(camera, instantDuCiel(im));
    const compiler = (arret: AbortSignal, progression: (part: number) => void) => prechauffer(rendu, scene, ensemble, respirer, progression, arret, optique);
    const progres = (part: number) => avancer(0.7 + 0.3 * part);
    if (ville && ville.population?.habitants.length !== 0) {
      const echec = new AbortController(), arret = AbortSignal.any([signal, echec.signal]);
      const programmes = compiler(arret, (part) => { if (part < 1) progres(part); });
      const regard = (async () => {
        for (const traites of im.espace.preparerLeRegard()) if (traites % 32 === 0) {
          await respirer();
          arret.throwIfAborted();
        }
      })();
      try {
        await Promise.all([programmes, regard]);
      } catch (erreur) {
        echec.abort(erreur);
        await Promise.allSettled([programmes, regard]);
        throw erreur;
      }
      arret.throwIfAborted();
      avancer(1);
    } else await compiler(signal, progres);
    signal.throwIfAborted();
    im.quartiers?.reprendre();
    im.taille.observe(racine);
    ajuster(im);
    if (ville) accueillirLesHabitants(im, ville, seuils);
    rendu.setAnimationLoop((maintenant) => image(im, maintenant));
    return { im, adresses: seuils.adresses };
  } catch (erreur) {
    demonter(im);
    throw erreur;
  }
}

/** Ce que tient au moins (s) une immersion remontée que l'appareil peut porter. */
const TENUE_S = 60;
/** Monte dans `racine` l'immersion de la scène de `etat`, ses textures et ses kits lus de `servis`, sous `reglages`. Quand l'appareil
 *  reprend sa carte graphique, elle se remonte légère, l'œil, les portes et ce qui suspend la marche où ils étaient. MyEdO/game#7374 */
export async function monterLImmersion(racine: HTMLElement, etat: EtatVu, servis: Servis, reglages: Reglages, ville?: Ville, avancer: (part: number) => void = () => {}, hote?: AbortSignal): Promise<ImmersionMontee> {
  const fin = new AbortController(), visite = hote ? AbortSignal.any([hote, fin.signal]) : fin.signal;
  const document = racine.ownerDocument, avis = document.createElement('p');
  Object.assign(avis.style, {
    position: 'absolute', zIndex: '3', top: '40%', left: '50%', transform: 'translateX(-50%)', margin: '0', padding: '8px 14px',
    width: 'max-content', maxWidth: '90%', textAlign: 'center', background: 'var(--chene-nuit)', color: 'var(--ivoire)',
  });
  let coupee = false, prete = false, remontee = false, attentes = 0, parole: Parole | null = null, portes: EtatDesPortes | undefined, regard: ((im: Immersion) => void) | undefined;
  async function ouvrir(leger = reglages.leger, depart = reglages.depart) {
    coupee = prete = false;
    const montee = await monter(racine, etat, servis, { ...reglages, leger, depart }, ville, avancer, () => { coupee = true; if (prete) void remonter(); }, visite);
    prete = true;
    return montee;
  }
  const premiere = await ouvrir().catch((erreur: unknown) => {
    if (!coupee || visite.aborted) throw erreur;
    return ouvrir(true);
  });
  let { im } = premiere;
  function dire(role: 'status' | 'alert', texte: string) {
    avis.setAttribute('role', role);
    avis.textContent = texte;
    racine.append(avis);
  }
  async function remonter(): Promise<void> {
    const debout = im.oeil && ouEstLOeil(im), tenait = !remontee || im.temps > TENUE_S;
    remontee = true;
    if (!im.survol) regard = undefined;
    demonter(im);
    if (!tenait) return dire('alert', 'Cet appareil n’a pas assez de mémoire graphique pour garder la ville ouverte. Rechargez la page pour réessayer.');
    dire('status', 'La carte graphique s’est interrompue. La ville se redessine…');
    try {
      if (document.hidden) await new Promise((paraitre) => { document.addEventListener('visibilitychange', paraitre, { once: true, signal: visite }); });
      if (visite.aborted) return;
      ({ im } = await ouvrir(true, debout ?? undefined));
      if (visite.aborted) return demonter(im);
      if (portes) accorderLesPortes(im, portes);
      if (debout) reprendre(im, debout);
      regard?.(im);
      for (let i = 0; i < attentes; i++) attendre(im, true);
      if (parole) converser(im, parole);
      avis.remove();
      if (coupee) await remonter();
    } catch (erreur) {
      if (visite.aborted) return;
      console.error('L’immersion ne s’est pas remontée.', erreur);
      dire('alert', 'La ville n’a pas pu se redessiner. Rechargez la page pour réessayer.');
    }
  }
  if (coupee) void remonter();
  const mener = (geste: (im: Immersion) => void) => { regard = geste; geste(im); };
  return {
    get rendu() { return im.rendu; }, get scene() { return im.scene; }, get camera() { return im.camera; },
    get cadrerLeBestiaire() { return im.bestiaire?.cadrerLeBestiaire; },
    adresses: premiere.adresses, dessiner: () => dessiner(im), poser: (vue) => mener((im) => poser(im, vue)),
    poserAdresse: (arrivee, emprise, vue) => mener((im) => poserAdresse(im, arrivee, emprise, vue)), survoler: (vue) => mener((im) => survoler(im, vue)),
    plonger: (centre, hauteurM, coupe) => mener((im) => plonger(im, centre, hauteurM, coupe)),
    place: () => place(im), reprendre: (ici) => mener((im) => reprendre(im, ici)),
    habitants: () => im.habitants?.presences() ?? [], habitant: (id) => im.habitants?.presence(id), evenements: () => im.habitants?.evenements() ?? [],
    attendre: (pause) => { attentes = Math.max(0, attentes + (pause ? 1 : -1)); attendre(im, pause); },
    converser: (suivante) => { parole = suivante; converser(im, suivante); },
    pousser: (droite, avant) => im.oeil?.pousser(droite, avant),
    accorderLesPortes: (suivantes) => { portes = suivantes; accorderLesPortes(im, suivantes); },
    demonter: () => { fin.abort(); avis.remove(); demonter(im); },
  };
}
