/**
 * JAUGES nommées (`jauges.json`) : l'état d'une jauge sur son porteur, et ce qui le déplace. PUR.
 */
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { tirerSigne, type RNG } from './dice';

export type Jauge = EntreeDuDataset<'jauges'>;
export type FacteurDeJauge = Jauge['facteurs'][number];

/** Une jauge sur son porteur : son score, et l'effet obtenu de chaque facteur déjà compté, par id, d'une jauge `uneFois`. */
export interface EtatDeJauge {
  score: number;
  appliques?: Record<string, number>;
}

/** Les jauges d'un porteur, par id ; une jauge absente vaut sa base. */
export type JaugesPortees = Record<string, EtatDeJauge>;

/** La jauge `id` du catalogue ; lève hors de lui. */
export const jaugeDuCatalogue = (id: string, cat: Catalogue): Jauge => garanti(entreeDe('jauges', id, cat), id, 'jauge');

/** L'état de `jauge` parmi les jauges `portees`. */
export const etatDeLaJauge = (portees: JaugesPortees | undefined, jauge: Jauge): EtatDeJauge => portees?.[jauge.id] ?? { score: jauge.base };

/** Ce que rend le compte d'un facteur : l'état d'après et sa variation, ou pourquoi il reste sans objet, l'état d'après compris. */
export type CompteDuFacteur = { etat: EtatDeJauge } & ({ delta: number } | { sansObjet: 'dejaCompte' | 'depasse' });

/** Compte le facteur `facteur` de `jauge` sur `etat`, son effet tiré par `rng`. MDG 15 l.85 */
export function compterLeFacteur(etat: EtatDeJauge, jauge: Jauge, facteur: FacteurDeJauge, rng: RNG): CompteDuFacteur {
  if (!jauge.uneFois) {
    const delta = tirerSigne(facteur.effect, rng);
    return { etat: { ...etat, score: etat.score + delta }, delta };
  }
  const deja = etat.appliques ?? {};
  if (deja[facteur.id] !== undefined) return { etat, sansObjet: 'dejaCompte' };
  const obtenu = tirerSigne(facteur.effect, rng);
  const duGroupe = facteur.groupe === undefined ? []
    : jauge.facteurs.flatMap((f) => (f.groupe === facteur.groupe && deja[f.id] !== undefined ? [deja[f.id]] : []));
  const delta = duGroupe.length ? Math.max(0, obtenu - Math.max(...duGroupe)) : obtenu;
  const apres = { score: etat.score + delta, appliques: { ...deja, [facteur.id]: obtenu } };
  return duGroupe.length && !delta ? { etat: apres, sansObjet: 'depasse' } : { etat: apres, delta };
}
