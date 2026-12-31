/** Le groupe d'une campagne en promenade dans sa ville, joué à sa partie joueur : seule la ville en 3D est doublée. MyEdO/game#7254 */
import { ouvrirAuDepartRetenu } from '../../src/hote/departsRetenus.testkit';
import type { PartieAuGroupe } from '../../src/hote/partie';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import type { JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import type { AdresseDeVille } from '../immersion/immersion';
import type { Visite } from './immersion';
import { joueurDeCampagne } from './joueurDeCampagne';
import { EN_SCENE, recruterUnPretire } from './joueurDeCampagne.testkit';
import { VIE_DE_LA_PAGE } from './page';

export const PLACE = { x: 700, z: 700, hautM: 3.4, lacet: 90, tangage: 0 };

/** Le groupe d'une recrue de `jeu` au lieu `label` de sa ville, dont `visites` tient les promenades ; la partie que garde `stockage`, reprise s'il en a une. */
export function promenerLeGroupe(jeu: PartieDeCampagne, contenu: JeuQuiRelitSesSauvegardes, visites: ReadonlyMap<string, Visite>, label: string, stockage = stockageEnMemoire()) {
  let ouverte: PartieAuGroupe;
  const campagne = {
    ...jeu, ouvrir: (...entrees: Parameters<PartieDeCampagne['ouvrir']>) => (ouverte = ouvrirAuDepartRetenu(jeu)(...entrees)),
    recharger: (...entrees: Parameters<PartieDeCampagne['recharger']>) => (ouverte = jeu.recharger(...entrees)),
  };
  const section = document.createElement('section');
  document.body.append(section);
  const $ = (sel: string) => section.querySelector<HTMLElement>(sel);
  const villes: { visite: Visite; pause: boolean; fermee: boolean; dits: string[]; quitter: () => void }[] = [];
  const depart = campagne.ouvrir(1).partie.etat().worldMap!.places.find((l) => l.label === label)!;
  ouverte!.partie.fermer();
  joueurDeCampagne(campagne, contenu, stockage, () => {}, () => 1, [], VIE_DE_LA_PAGE, undefined, {
    destination: (lieu) => visites.get(lieu),
    ouvrir(visite, retour) {
      const ville = { visite, pause: false, fermee: false, dits: [] as string[], quitter: () => { ville.fermee = true; visite.groupe!.noter({ place: PLACE }); retour(); } };
      villes.push(ville);
      return { suspendre: (pause) => { ville.pause = pause; }, annoncer: (dit) => { ville.dits.push(dit); }, fermer: ville.quitter };
    },
  }).depuisLaCarte(section, depart.id, depart.label, () => {});
  if ($('[data-reprendre]')) $('[data-reprendre]')!.click();
  else {
    recruterUnPretire(section);
    $('[data-geste=commencer]:enabled')!.click();
  }
  $(`${EN_SCENE} [data-parcourir]`)!.click();
  /** Referme la fenêtre que la dernière réponse a posée devant la rue : l'objet reçu à ranger, l'imprimé à lire. */
  const refermer = () => $('.vue [data-jeu*="fenetreFermer"]:enabled')!.click();
  return { section, $, stockage, villes, refermer, etat: () => ouverte!.partie.etat(), fermer: () => { ouverte!.partie.fermer(); section.remove(); } };
}

/** L'adresse de la ville où se tient l'établissement `service` du quartier `lieu`. */
export const adresse = (lieu: string, service: string) => ({ id: service, nom: service, lieu, service }) as unknown as AdresseDeVille;
