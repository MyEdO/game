/** Les habitants de la ville visitée. */
import { type Immersion, instantDuCiel } from './vivante';
import type { Ville } from './contrat';
import type { adressesDevantLesSeuils } from '../adresses';
import { carreDeLaDistanceAuSegment, MINUTES_PER_DAY } from '../../../src/noyau/index';
import { arriveeLibre, auSol, battantsLibres, enCases, libreDansLaRue, libreEnMetres, marche } from './marche';
import { Group } from 'three';
import { installerLesHabitants, type Parole } from '../habitants';

/** Le plus long chemin qu'un habitant prenne : `facteur` fois la ligne droite, et `jeuM` mètres. */
export const DETOUR = { facteur: 2, jeuM: 40 };
const pauseDuDialogue = (im: Immersion, pause: boolean) => {
  im.discussions = Math.max(0, im.discussions + (pause ? 1 : -1));
  im.oeil?.suspendre(!!im.survol || im.discussions > 0);
};
/** Le visiteur lit autre chose que la rue : ni pas, ni geste, ni parole. */
export function attendre(im: Immersion, pause: boolean) {
  pauseDuDialogue(im, pause);
  im.habitants?.suspendre(pause || !!im.survol);
}
/** Le visiteur s'arrête pour écouter `parole` ; `null` lui rend la rue. */
export function converser(im: Immersion, parole: Parole | null) {
  if (im.enParole !== !!parole) pauseDuDialogue(im, !!parole);
  im.enParole = !!parole;
  im.habitants?.tenir(parole);
}
/** Installe la foule de la ville, de qui l'œil s'écarte. */
export function accueillirLesHabitants(im: Immersion, ville: Ville, { adresses, acces }: ReturnType<typeof adressesDevantLesSeuils>) {
  const seuils = new Set(acces.map(({ id }) => id));
  let dite = NaN, depuis = 0;
  /** La minute de la rue : celle du ciel, où les pas s'écoulent au temps du visiteur tant qu'une partie la tient. */
  function minute() {
    const { jour, minute } = instantDuCiel(im), absolue = jour * MINUTES_PER_DAY + minute;
    if (absolue !== dite) [dite, depuis] = [absolue, im.temps];
    return absolue + (im.temps - depuis) / 60;
  }
  function hauteur(x: number, z: number, depuis?: number) {
    const p = enCases(im, x, z);
    const niveau = auSol(im, p.x, p.y, 0, depuis);
    return niveau === null ? null : niveau - im.plateau.oeilM;
  }
  const foule = new Group();
  im.scene.add(foule);
  const enVille = (p: { x: number; z: number }) => ({ ...enCases(im, p.x, p.z), z: 0 });
  /** Voit-on de `de` à `vers`, à `hauteurM` du sol ? */
  function vueDegagee(de: { x: number; z: number; solM?: number }, vers: { x: number; z: number; solM?: number }, hauteurM: number) {
    const cote = (p: { x: number; z: number; solM?: number }) => (hauteur(p.x, p.z, p.solM) ?? 0) + hauteurM;
    return !im.espace.regard({ ...enVille(de), h: cote(de) }, { ...enVille(vers), cotes: [cote(vers)] }).blocked;
  }
  void installerLesHabitants(im.racine, im.camera, foule, ville.base, im.vie.signal, {
    cat: im.cat, origine: im.origine, adresses, population: ville.population, empreinte: im.empreinte, minute, auPoste: ville.auPoste, ecarts: ville.ecarts, aborder: ville.aborder, sOffre: ville.sOffre,
    libre: (x, z) => libreEnMetres(im, x, z), arriveeLibre: (x, z) => arriveeLibre(im, x, z), seuils,
    stationnement: (x, z) => {
      const point = { x, y: z };
      return acces.every(({ de, vers }) => carreDeLaDistanceAuSegment(point, de, vers) >= 0.95 ** 2)
        && libreDansLaRue(im, x, z) && (im.battants?.horsDebattement(x, z) ?? true);
    },
    sol: (x, z, depuis) => hauteur(x, z, depuis) ?? 0, altitude: (x, z) => im.altitude?.a(x, z) ?? 0,
    passe: (de, vers) => marche(im).trajet(enVille(de), enVille(vers))?.z === 0 && battantsLibres(im, enVille(vers)),
    *chemin(de, vers) {
      const budget = DETOUR.facteur * Math.hypot(vers.x - de.x, vers.z - de.z) + DETOUR.jeuM;
      const trouve = yield* marche(im).cheminsDepuis(enVille(de), { budget }).chercher(enVille(vers));
      return trouve?.points.slice(1).map((p) => { const { x, y } = im.enReleve(p); return { x, z: y }; }) ?? [];
    },
    vueDegagee, cachent: im.cellules.cachent,
  }).then((population) => {
    if (im.demonte) { population.demonter(); return; }
    im.habitants = population;
    im.habitants.suspendre(!!im.survol);
  }).catch((erreur: unknown) => {
    if (!im.demonte) console.warn('Habitants indisponibles.', erreur);
  });
}
