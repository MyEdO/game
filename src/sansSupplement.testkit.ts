/**
 * UNE CAMPAGNE SANS AUCUN SUPPLÉMENT (#4919, #5372) : tous les livres au choix écartés, elle s'ouvre, joue son ouverture et son tour, si elle en a un, se
 * sauve et se rouvre sans un livre de plus, avec les gens qu'elle déclare.
 */
import { expect } from 'vitest';
import { exporterLaSauvegarde, lireSave } from './noyau/persistance/save';
import { effectifDeLaCompagnie } from './noyau/compagnies';
import { livresAuChoix } from './noyau/livresAuChoix';
import { drainerCeQuiArrete } from './tourAuSiege.testkit';
import { composerLeJeu } from './hote/catalogue';
import type { PartieDeCampagne } from './hote/partieDeCampagne';

/** Joue `campagne` tous ses livres au choix écartés, et compare ses compagnies de départ à celles de la partie qui les propose tous.
 *  `tour` : si son premier tour se joue. */
export function jouerSansSupplement(campagne: PartieDeCampagne, { tour = true } = {}): void {
  const livresEcartes = livresAuChoix(composerLeJeu(campagne.contenu.composition)).map(({ livre }) => livre.id);
  const compagnies = (o: ReturnType<PartieDeCampagne['ouvrir']>) => o.partie.etat().compagnies.map((c) => [c.label, effectifDeLaCompagnie(o.partie.etat(), c.id).map((h) => h.career).sort()]);
  const entiere = campagne.ouvrir(1), attendues = compagnies(entiere);
  entiere.partie.fermer();
  const o = campagne.ouvrir(1, { livresEcartes });
  try {
    expect(compagnies(o), 'les compagnies que la campagne déclare').toEqual(attendues);
    campagne.jouerLOuverture(o);
    if (tour && o.partie.etat().tourDeCampagne) drainerCeQuiArrete(o, () => campagne.jouerLeTour(o));
    const lue = lireSave(exporterLaSauvegarde(campagne.sauver(o, '2026-12-31T00:00:00.000Z')), campagne.contenu.formatDuContenu, o.partie.etat().catalogue);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rouverte = campagne.recharger(lue);
    expect(rouverte.partie.etat().catalogue.composition.livresEcartes, 'les livres écartés, gardés par la sauvegarde').toEqual(livresEcartes);
    expect(compagnies(rouverte)).toEqual(compagnies(o));
    rouverte.partie.fermer();
  } finally {
    o.partie.fermer();
  }
}
