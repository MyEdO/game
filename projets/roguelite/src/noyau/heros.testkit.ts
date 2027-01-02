import { brouillonDeLaRecrue, lireLaRecrue, type Identite } from './heros';
import { humanizeRefus, type Combatant } from '../../../../src/noyau';
import { designationDeCompetence } from '../../../../src/noyau/progressionDuHeros';
import type { Partie, RefDesignee } from '../../../../src/noyau';

/** Le profil d'essai d'une recrue, avant son recrutement par une compagnie. */
export function nouvelleRecrue(partie: Pick<Partie, 'leverLeTirage' | 'leverUneRecrue' | 'etat'>, graine: number, carriere: string, espece: string, identite: Identite, utile: (ref: RefDesignee) => boolean): Combatant {
  const d = partie.leverUneRecrue(() => brouillonDeLaRecrue(partie, graine, carriere, espece, identite, utile));
  let c = lireLaRecrue(d, graine, carriere);
  const designations = identite.designations ?? [];
  for (const { id, spec, niveau } of designations.filter((x) => x.niveau > 1)) {
    const r = designationDeCompetence(c, niveau, { id, spec });
    if ('refus' in r) throw new Error(`Désignation ${id} (${spec}) au niveau ${niveau} de ${carriere} : ${humanizeRefus(r.refus)}`);
    c = r.heros;
  }
  return c;
}
