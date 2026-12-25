// Le contenu du guide : les chapitres de l'Atlas et les listes du Compendium, avant leur mise en page.
import { listesDuCatalogue } from './catalogue.mjs'
import { lecteurDesDonnees } from './donnees.mjs'
import { sectionsDeLAtlas } from './fiches.mjs'
import { chapitresDe } from './page.mjs'
import { sansMaison } from './maison.mjs'
import { avecLesProfils } from './profils.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }
import VF from './vf.json' with { type: 'json' }
import SOMMAIRE from './sommaire.json' with { type: 'json' }

/** Les chapitres et les listes du guide, tirés de `brut` (`compendiumParEdition`) et des livres que lit `lecteur`. */
export function composerLeGuide(brut, lecteur) {
  const compendium = avecLesProfils(sansMaison(brut), lecteur)
  const chapitres = chapitresDe(sectionsDeLAtlas(), SOMMAIRE, lecteur, lecteurDesDonnees(compendium))
  const citees = new Set(chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r.flatMap(({ t }) => t ?? [])))))
  return { chapitres, listes: listesDuCatalogue(compendium, CATALOGUE, VF, citees) }
}
