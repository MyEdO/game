/** Les réparations d'un véhicule possédé à sa fiche : ce qui s'y répare et comment, puis les gestes, en route et à l'atelier. EDOC 07 l.351-355 */
import { t } from '../i18n';
import { humanizeRefus, type dossierDuBien } from '../noyau';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { boutonDeGeste, entite, ligne, type Bouton, type Element } from './elements';

type Reparations = NonNullable<ReturnType<typeof dossierDuBien>>['reparer'];

/** Chaque réparation : son nom, son Test, sa durée, son prix, et son refus. */
export const avariesDuBien = (reparer: Reparations, cat: Catalogue): Element[] => (reparer?.gestes.length ? [entite('reparations', t('codex.reparations.titre'), reparer.gestes.map((x) =>
  entite('reparation/' + x.cle, x.libelle, [ligne('detail', x.detail), ...(x.refus ? [ligne('refus', humanizeRefus(x.refus, cat)!, 'alerte')] : [])])))] : []);

/** Les boutons : choisir une réparation, puis ce qu'offre l'atelier. */
export const gestesDeReparation = (reparer: Reparations, cat: Catalogue): Bouton[] => (reparer ? [
  boutonDeGeste('reparer', t('step.reparationDuVehicule'), reparer.choix.geste, humanizeRefus(reparer.choix.refus, cat)),
  ...reparer.atelier.map((x): Bouton => ({ ...boutonDeGeste('atelier/' + x.voie, x.libelle, x.geste, humanizeRefus(x.refus, cat)), detail: x.detail })),
] : []);
