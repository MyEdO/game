/**
 * Les Niveaux de Carrière tels que les adapte l'origine d'un personnage (`races.json` › `adaptations`), chaque bloc sous sa
 * règle et pour ses espèces : un emplacement en remplace un autre à son rang, une dotation part ou change, le Standing monte,
 * le titre change, une spécialisation tient lieu d'une autre. HEPG 26 ; Lustria 67 l.89-119
 */
import { memeJsonCanonique } from '../../../lib/jsonCanonique.mjs';
import type { AdaptationDeCarriere } from '../grammaire/documentDeRace';
import { entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from './catalogue';
import type { PorteurDEchange } from './echanges';

type Niveau = Pick<EntreeDuDataset<'careerLevels'>, 'id' | 'niveau' | 'label' | 'labelF' | 'skills' | 'talents' | 'trappings' | 'statut'>;
type Ligne = AdaptationDeCarriere['lignes'][number];

/** `refs`, chaque emplacement que vise un échange tenu par son remplaçant, ou retiré s'il n'en a pas. */
const remplacer = <T>(refs: readonly T[], echanges: readonly { de: T; par?: T | undefined }[] = []): T[] =>
  refs.flatMap((ref) => {
    const e = echanges.find(({ de }) => memeJsonCanonique(de, ref));
    return !e ? [ref] : e.par === undefined ? [] : [e.par];
  });

type Emplacement = Niveau['skills'][number];

/** L'emplacement `s`, chaque spécialisation que vise `echanges` tenue par sa remplaçante ; une liste réduite à une seule la fixe. */
function respecialiser(s: Emplacement, echanges: NonNullable<Ligne['specialisations']>): Emplacement {
  if (!('id' in s)) return 'of' in s ? { ...s, of: s.of.map((o) => respecialiser(o, echanges)) } as Emplacement : s;
  const siens = echanges.filter((e) => e.par.id === s.id);
  const lue = (spec: string): string => siens.find((e) => e.de.some((d) => d.spec === spec))?.par.spec ?? spec;
  if (!siens.length) return s;
  if (s.spec !== undefined) return { ...s, spec: lue(s.spec) };
  if (!Array.isArray(s.choix)) return s;
  const [premiere, ...autres] = new Set(s.choix.map(lue));
  return (autres.length ? { ...s, choix: [premiere, ...autres] } : { id: s.id, spec: premiere }) as Emplacement;
}

/** `skills` sans l'emplacement fixe que redit un autre avant lui. */
const sansRedite = (skills: readonly Emplacement[]): Emplacement[] =>
  skills.filter((s, i) => !('spec' in s) || s.spec === undefined || !skills.slice(0, i).some((t) => memeJsonCanonique(s, t)));

/** Les Compétences du Niveau `n` : remplacées à leur rang, respécialisées, puis celles qu'ajoute son premier Niveau. */
function competencesAdaptees(n: Niveau, l: Ligne): Niveau['skills'] {
  const remplacees = remplacer(n.skills, l.skills);
  const lues = l.specialisations ? sansRedite(remplacees.map((s) => respecialiser(s, l.specialisations!))) : remplacees;
  const offre = (id: string): boolean => lues.some((s) => 'id' in s && s.id === id);
  const ajoutees = n.niveau === 1 ? (l.auPremierNiveau ?? []).filter((a) => !lues.some((s) => memeJsonCanonique(s, a)) && !('id' in a && 'choix' in a && offre(a.id))) : [];
  return ajoutees.length ? [...lues, ...ajoutees] : lues;
}

const adapter = <N extends Niveau>(n: N, l: Ligne): N => ({
  ...n,
  ...(l.label ? { label: l.label, labelF: l.labelF } : {}),
  skills: competencesAdaptees(n, l),
  talents: remplacer(n.talents, l.talents),
  trappings: remplacer(n.trappings, l.trappings),
  statut: { ...n.statut, standing: n.statut.standing + (l.standing ?? 0) },
});

/** Le Niveau `n` tel que l'adapte l'espèce du porteur `p`. */
export function niveauAdapte<N extends Niveau>(n: N, p: PorteurDEchange, cat: Catalogue): N {
  const blocs = entreeDe('races', entreeDe('species', p.species, cat)?.refChar.id, cat)?.adaptations ?? [];
  return blocs
    .filter((b) => ouvertParSaRegle(b, cat) && b.species.some((id) => id === p.species))
    .flatMap((b) => b.lignes.filter((l) => l.niveaux?.some((id) => id === n.id) ?? true))
    .reduce(adapter, n);
}
