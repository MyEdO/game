/**
 * LA FICHE DE HÉROS EN DONNÉE (#5704) : la part mécanique d'une fiche tranchée d'avance — espèce, parcours de carrière,
 * Caractéristiques, Compétences, Talents, possessions, sorts, Destin et Résilience —, que composent le prétiré
 * (`defs/pregens.ts`) et le personnage de scène créé façon PJ (`defs-scenes/scene.ts`, `heros`). Traduite en
 * `FicheDeHeros` par `partDeLaFiche`. EDOC 16 l.421
 */
import { z } from 'zod';
import { affinerAvecCatalogues, recordDIds, ref, refs } from './ref';
import { charKeySchema, type CountSpec } from './valeurs';
import { nommerChamps, nommerNoeud } from './meta';
import { dotationDeCatalogueSchema, dotationDeTexteSchema, talentRefSchema } from './reference';
import { structureDuDomaine } from './interne/domaine';
import type { DiceSpec } from '../../../engine/dice';
import type { FicheDeHeros } from '../../../engine/heroDeFiche';

const entier = (min: number) => z.number().int().min(min);
const augmentations = nommerNoeud(entier(0), { nom: 'augmentations' });

/** Augmentations par Compétence : un nombre, ou un nombre par spécialisation. */
const augmentationsDesCompetences = affinerAvecCatalogues(recordDIds('skill', z.union([nommerNoeud(z.lazy(() => augmentations), { label: 'augmentations' }), nommerNoeud(z.record(z.string().min(1), augmentations), { label: 'augmentations par spécialisation' })])), (lire) => {
  const specialisations = lire.specialisations('skill');
  return (v, ctx) => {
    for (const [id, a] of Object.entries(v)) {
      if (typeof a === 'number') continue;
      for (const spec of Object.keys(a)) {
        const refus = specialisations.refus(id, spec);
        if (refus) ctx.addIssue({ code: 'custom', path: [id, spec], message: specialisations.message(id, spec, refus, false) });
      }
    }
  };
});

/** Le personnage de scène compose ce nœud ; le prétiré en compose les champs à la racine de son entrée, qui n'est pas un
 *  nœud de structure (`structuresLocales.mts`). */
export const ficheDeHerosSchema = structureDuDomaine(nommerChamps(z.strictObject({
  species: ref('species'),
  /** Chaque carrière au Niveau atteint, la dernière actuelle (`ParcoursDeCarriere`, `engine/pnjDeCarriere.ts`). */
  carrieres: recordDIds('career', nommerNoeud(entier(1).max(4), { nom: 'niveau' })),
  initiales: z.record(charKeySchema, z.number().int()),
  charAdvances: z.partialRecord(charKeySchema, entier(1)),
  skills: augmentationsDesCompetences,
  talents: z.array(talentRefSchema),
  trappings: z.array(z.union([dotationDeCatalogueSchema, dotationDeTexteSchema])),
  spells: refs('spell'),
  fate: entier(0),
  resilience: entier(0),
}), {
  species: { label: 'Espèce', hint: 'Espèce imprimée sur la fiche' },
  carrieres: { label: 'Parcours de carrière', hint: 'Chaque carrière au Niveau atteint ; la dernière est la carrière actuelle' },
  initiales: { label: 'Caractéristiques initiales', hint: 'La ligne « Initiales » de la fiche' },
  charAdvances: { label: 'Augmentations de Caractéristiques', hint: 'La ligne « Augmentation » de la fiche' },
  skills: { label: 'Compétences', hint: 'Augmentations de chaque Compétence de la fiche' },
  talents: { label: 'Talents', hint: 'Les Talents de la fiche, à leur nombre pris' },
  trappings: { label: 'Possessions', hint: 'Possessions, armes et armures de la fiche' },
  spells: { label: 'Sorts', hint: 'Sorts et Prières de la fiche' },
  fate: { label: 'Destin' },
  resilience: { label: 'Résilience' },
}), { raison: 'la fiche figée d’un PNJ créé façon PJ, dont le prétiré compose les champs à la racine de son entrée', ticket: 5704 });

/** La fiche de héros en donnée, forme de sortie de `ficheDeHerosSchema`. */
export type FicheDeHerosEcrite = z.output<typeof ficheDeHerosSchema>;

type PossessionEcrite = FicheDeHerosEcrite['trappings'][number];

/** La dotation à quantité tirée aux dés (`count.roll`) : elle se tire à l'engagement, jamais sur la fiche. */
const estTiree = (t: PossessionEcrite): t is Extract<PossessionEcrite, { id: string }> & { count: { roll: DiceSpec } } => !!t.count && 'roll' in t.count;

/** La quantité fixe imprimée d'une possession : `count.fixed`, 1 sans `count`. */
const quantite = (count: CountSpec | undefined): number => (count && 'fixed' in count ? count.fixed : 1);

/** Ce qu'une fiche de héros porte hors de sa part mécanique : son identité. */
export type IdentiteDeLaFiche = Omit<FicheDeHeros, keyof PartDeLaFiche>;
type PartDeLaFiche = Pick<FicheDeHeros, 'speciesId' | 'parcours' | 'initiales' | 'charAdvances' | 'skills' | 'talents' | 'trappings' | 'spells' | 'fate' | 'resilience'>;

/** La part mécanique de la fiche de héros `d` (`ficheDeHerosSchema`) : ses possessions à compte fixe ou texte, sans dé
 *  (`possessionsAuxDes` porte les autres). */
export function partDeLaFiche(d: FicheDeHerosEcrite): PartDeLaFiche {
  return {
    speciesId: d.species.id,
    parcours: { carrieres: d.carrieres },
    initiales: d.initiales,
    charAdvances: d.charAdvances,
    skills: Object.entries(d.skills).flatMap(([id, a]) => (typeof a === 'number' ? [{ id, advances: a }] : Object.entries(a).map(([spec, advances]) => ({ id, spec, advances })))),
    talents: d.talents.map(({ id, spec, times }) => ({ id, ...(spec ? { spec } : {}), times: times ?? 1 })),
    trappings: d.trappings.filter((t) => !estTiree(t)).map((t) => ('text' in t ? { text: t.text, qte: quantite(t.count) } : { id: t.id, ...(t.spec ? { spec: t.spec } : {}), ...(t.qualities ? { qualities: t.qualities } : {}), qte: quantite(t.count) })),
    spells: d.spells,
    fate: d.fate,
    resilience: d.resilience,
  };
}

/** Les possessions de la fiche de héros `d` imprimées à quantité aux dés. */
export const possessionsAuxDes = (d: FicheDeHerosEcrite) => d.trappings.filter(estTiree);
