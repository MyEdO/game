/**
 * QUI PREND LA SUITE DU GROUPE ANÉANTI (MyEdO/game#7026) : les pages du départ se rouvrent sur une partie d'essai que rien ne garde, où le
 * joueur choisit qui vient et d'où ; son héros entre alors dans le monde laissé.
 */
import { garanti } from '../../../src/lib/garanti';
import { etatDeDepart, etatDuJoueur, remplacer, type Seance } from './seance';
import { poserLeCoup } from './tour';

/** Laisse le groupe anéanti et rouvre le départ, pour qui reprend ce que sa compagnie tenait (`reprendre`) ou n'en reprend rien. */
export function composerLaSuite(seance: Seance, reprendre: boolean): void {
  const laissee = { ...seance, balade: undefined, semaine: null, carte: null, modele: null };
  remplacer(seance, { ...etatDeDepart(seance, seance.joueur.essaiDeLaSuite(), seance.retour, seance.sortie), heritage: { laissee, reprendre, brouillon: null } });
}

/** Rend le groupe anéanti à la page, la partie d'essai fermée. */
export function renoncerALaSuite(seance: Seance): void {
  const { laissee } = garanti(seance.heritage, 'heritage', 'suite qui se compose');
  seance.o.partie.fermer();
  remplacer(seance, laissee);
}

/** Le héros que tient la scène du départ entre dans le monde laissé, à l'origine `origine`. */
export function entrerALaSuite(seance: Seance, origine: string): void {
  const { laissee: { joueur, depart }, reprendre, brouillon } = garanti(seance.heritage, 'heritage', 'suite qui se compose');
  const coup = joueur.prendreLaSuite(garanti(brouillon, origine, 'héros de la suite'), reprendre);
  seance.o.partie.fermer();
  remplacer(seance, etatDuJoueur(seance, joueur, { depart }, seance.retour, seance.sortie));
  poserLeCoup(seance, coup);
  joueur.commencer((c) => poserLeCoup(seance, c), origine, true);
}
