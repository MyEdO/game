import { brouillonDeLaRecrue, lireLaRecrue } from './heros';
import { humanizeRefus, type Combatant } from '../../../../src/noyau';
import { designationDeCompetence } from '../../../../src/noyau/progressionDuHeros';
import type { ChoixDeLaRecrue, Partie, RefDesignee } from '../../../../src/noyau';

/** Le profil d'essai d'une recrue, avant son recrutement par une compagnie. */
export function nouvelleRecrue(partie: Pick<Partie, 'leverLeTirage' | 'leverUneRecrue' | 'etat'>, graine: number, carriere: string, espece: string, identite: ChoixDeLaRecrue, utile: (ref: RefDesignee) => boolean): Combatant {
  const d = partie.leverUneRecrue(() => brouillonDeLaRecrue(partie, graine, carriere, espece, identite, utile));
  let c = lireLaRecrue(d, graine, carriere);
  const designations = identite.designations ?? [];
  for (const { ref, niveau } of designations.filter((x) => x.niveau > 1)) {
    const r = designationDeCompetence(c, niveau, ref);
    if ('refus' in r) throw new Error(`Désignation ${ref.id} (${ref.spec}) au niveau ${niveau} de ${carriere} : ${humanizeRefus(r.refus)}`);
    c = r.heros;
  }
  return c;
}
