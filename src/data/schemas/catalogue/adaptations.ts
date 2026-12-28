/**
 * Les Niveaux de Carrière tels que les adapte l'origine d'un personnage (`races.json` › `adaptations`), chaque bloc sous sa
 * règle et pour ses espèces : un emplacement en remplace un autre à son rang, une dotation part ou change, le Standing monte,
 * le titre change. HEPG 26
 */
import { memeJsonCanonique } from '../../../lib/jsonCanonique.mjs';
import type { AdaptationDeCarriere } from '../grammaire/documentDeRace';
import { entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from './catalogue';
import type { PorteurDEchange } from './echanges';

type Niveau = Pick<EntreeDuDataset<'careerLevels'>, 'id' | 'label' | 'labelF' | 'skills' | 'talents' | 'trappings' | 'statut'>;
type Ligne = AdaptationDeCarriere['lignes'][number];

/** `refs`, chaque emplacement que vise un échange tenu par son remplaçant, ou retiré s'il n'en a pas. */
const remplacer = <T>(refs: readonly T[], echanges: readonly { de: T; par?: T | undefined }[] = []): T[] =>
  refs.flatMap((ref) => {
    const e = echanges.find(({ de }) => memeJsonCanonique(de, ref));
    return !e ? [ref] : e.par === undefined ? [] : [e.par];
  });

const adapter = <N extends Niveau>(n: N, l: Ligne): N => ({
  ...n,
  ...(l.label ? { label: l.label, labelF: l.labelF } : {}),
  skills: remplacer(n.skills, l.skills),
  talents: remplacer(n.talents, l.talents),
  trappings: remplacer(n.trappings, l.trappings),
  statut: { ...n.statut, standing: n.statut.standing + (l.standing ?? 0) },
});

/** Le Niveau `n` tel que l'adapte l'espèce du porteur `p`. */
export function niveauAdapte<N extends Niveau>(n: N, p: PorteurDEchange, cat: Catalogue): N {
  const blocs = entreeDe('races', entreeDe('species', p.species, cat)?.refChar.id, cat)?.adaptations ?? [];
  return blocs
    .filter((b) => ouvertParSaRegle(b, cat) && b.species.some((id) => id === p.species))
    .flatMap((b) => b.lignes.filter((l) => l.niveaux.some((id) => id === n.id)))
    .reduce(adapter, n);
}
