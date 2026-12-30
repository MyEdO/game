
import type { OptionsAtelier } from './atelierEmprises/contrat';
import { gabarit } from './atelierEmprises/gabarit';
import { type Atelier, atelierOuvert, secteurDuBatiment, tenter } from './atelierEmprises/atelier';
import { estDInterieur, monterLInterieur, optionsDesDecors } from './atelierInterieur';
import { SANS_SECTEUR, batimentsDe, emprisesDe, idDeDecorLibre } from './atelierEmprises/ville';
import { ecrireLeBatiment, ecrireLesDecors } from './atelierEmprises/ecriture';
import { basculer, lister, menu } from './atelierEmprises/menu';
import { tenirLOuvrage } from './signalement';
import { esc } from '../kit/kit';
import {
  brancherLaPage,
  brancherLaVue,
  brancherLePointeur,
  brancherLePortail,
  brancherLeTerrain,
  brancherLeToit,
  brancherLesFacades,
  brancherLesFortifications,
  brancherLesOutils,
} from './atelierEmprises/branchements';
import { cadrer, chargerImage } from './atelierEmprises/vue';

/** Monte l'Atelier du bâti dans `racine`. */
export function monterAtelierEmprises(racine: HTMLElement, options: OptionsAtelier): void {
  racine.innerHTML = gabarit(options.trace, options.fond);
  const cadre = racine.querySelector<HTMLElement>('.atelier-emprises')!;
  const ouvert = atelierOuvert(cadre, options);
  const atelier: Atelier = Object.assign(ouvert, {
    interieur: monterLInterieur({
      cadre, repere: options.repere, catalogue: options.catalogue, trace: options.trace, formulaire: options.formulaire, dessins: ouvert.dessinsDuFormulaire,
      emprises: () => emprisesDe(ouvert.etat), batiments: () => batimentsDe(ouvert.etat), ecrire: (b, suite) => ecrireLeBatiment(atelier, b, suite), tenter: (action) => tenter(atelier, action),
      secteur: (b) => secteurDuBatiment(atelier, b) ?? SANS_SECTEUR, ecrireLesDecors: (b, decors) => ecrireLesDecors(atelier, b, decors),
      idDeDecorLibre: (maison, prop, pris) => idDeDecorLibre(ouvert.etat, maison, prop, pris),
      rafraichir: () => basculer(atelier, estDInterieur(atelier.mode) && !atelier.interieur.actif() ? 'choisir' : atelier.mode),
    }),
  });
  tenirLOuvrage(() => options.ouvrage(atelier.etat));
  atelier.decorAPlanter.innerHTML = optionsDesDecors(options.catalogue);
  atelier.disposition.innerHTML = Object.entries(options.trace.DISPOSITIONS).map(([id, nom]) => `<option value="${id}">${nom}</option>`).join('');
  atelier.terrain.innerHTML = atelier.terrains.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  atelier.bouton('original').hidden = !options.fond.url;
  for (const brancher of [
    brancherLesFortifications, brancherLesOutils, brancherLePortail, brancherLesFacades, brancherLeToit, brancherLeTerrain, brancherLaVue, brancherLePointeur,
    brancherLaPage,
  ]) brancher(atelier);
  if (options.fond.url) chargerImage(atelier, options.fond.url, true);
  lister(atelier);
  menu(atelier);
  cadrer(atelier);
}
