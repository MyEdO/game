/**
 * LA FICHE DE HÉROS EN DONNÉE (#5704) : la part mécanique d'une fiche tranchée d'avance — espèce, parcours de carrière,
 * Caractéristiques, Compétences, Talents, possessions, sorts, Destin et Résilience —, que composent le prétiré
 * (`defs/personnages/pregens.ts`) et le personnage de scène créé façon PJ (`defs-scenes/scene.ts`, `heros`). Traduite en
 * `FicheDeHeros` par `partDeLaFiche`. EDOC 16 l.421
 */
import { z } from 'zod';
import { affinerAvecCatalogues, idDe, recordDIds, ref, refOuSpec, refs } from './ref';
import { charKeySchema } from './valeurs/profil';
import { type CountSpec } from './valeurs/incantation';
import { nommerChamps, nommerNoeud } from './meta';
import { dotationDeCatalogueSchema, dotationDeTexteSchema, talentRefSchema } from './reference';
import { structureDuDomaine } from './interne/domaine';
import { levelsForCareer } from '../catalogue/porteurs';
import { listeCle } from './collection-cle';
import { refKey } from '../../../engine/careerSlots';
import { listeSansCle } from './liste-sans-cle';
import type { DiceSpec } from '../../../engine/dice';
import type { FicheDeHeros } from '../../../engine/heroDeFiche';

const entier = (min: number) => z.number().int().min(min);
const augmentations = nommerNoeud(entier(0), { nom: 'augmentations' });
/** Une Compétence ou un Talent de la fiche s'y identifie par son id et sa spécialisation (`refKey`). */
const DESIGNATION = { nom: 'id et spécialisation', de: (r: { id: string; spec?: string }) => refKey(r.id, r.spec) };

/** Le personnage de scène compose ce nœud ; le prétiré en compose les champs à la racine de son entrée, qui n'est pas un
 *  nœud de structure (`structuresLocales.mts`). */
export const ficheDeHerosSchema = structureDuDomaine(nommerChamps(z.strictObject({
  /** `Combatant.progression`, sous lequel l'espèce se lit (`especeDeLaFiche`). #6129 */
  progression: z.literal('5e').optional(),
  species: ref('species'),
  /** Chaque carrière au Niveau atteint, la dernière actuelle (`ParcoursDeCarriere`, `engine/pnjDeCarriere.ts`). */
  carrieres: affinerAvecCatalogues(recordDIds('career', nommerNoeud(entier(1), { nom: 'niveau' })), (lire) => {
    const cat = lire.catalogueLu('careerLevel');
    return (carrieres, ctx) => {
      for (const [carriere, niveau] of Object.entries(carrieres)) {
        const declares = levelsForCareer(carriere, cat()).map((n) => n.niveau);
        if (!declares.some((n) => n === niveau))
          ctx.addIssue({ code: 'custom', path: [carriere], message: `la carrière « ${carriere} » n’a pas de niveau ${niveau} — ses niveaux : ${declares.join(', ')}.` });
      }
    };
  }),
  initiales: z.record(charKeySchema, z.number().int()),
  charAdvances: z.partialRecord(charKeySchema, entier(1)),
  skills: listeCle(refOuSpec('skill', { advances: augmentations }), DESIGNATION),
  talents: listeCle(talentRefSchema, DESIGNATION),
  trappings: listeSansCle(z.array(z.union([dotationDeCatalogueSchema, dotationDeTexteSchema]))),
  spells: refs('spell'),
  /** `Combatant.sortsParDomaine`. HEPG 35 l.27 */
  sortsParDomaine: recordDIds('domain', refs('spell', { min: 1 })).optional(),
  fate: entier(0),
  resilience: entier(0),
  /** `ReferenceDeVariante` (`engine/character.ts`), seule source de ce que la variante apporte. #6003 */
  variante: nommerChamps(z.strictObject({ facultatif: z.string(), mutation: idDe('mutation').optional() }), {
    facultatif: { label: 'Facultatif', hint: 'La clé du Facultatif offert par le profil standard de l’espèce' },
    mutation: { label: 'Mutation', hint: 'La mutation tirée pour un Trait de mutation' },
  }).optional(),
  /** `ReferenceDOption` (`engine/optionsDeCreation.ts`), seule source de ce que l'option donne et qu'aucun autre champ
   *  n'écrit. #7492 */
  options: listeCle(ref('optionDeCreation', {
    rangee: nommerNoeud(z.string().min(1), { nom: 'rangée' }),
    mutation: nommerNoeud(idDe('mutation').optional(), { nom: 'mutation' }),
  }), 'id').optional(),
}), {
  progression: { label: 'Modèle de progression', hint: '5e : espèce et progression du CRB ; absent : celles du LDB' },
  options: { label: 'Options de création', hint: 'Chaque option prise, à sa rangée et à la mutation tombée' },
  species: { label: 'Espèce', hint: 'Espèce imprimée sur la fiche' },
  carrieres: { label: 'Parcours de carrière', hint: 'Chaque carrière au Niveau atteint ; la dernière est la carrière actuelle' },
  initiales: { label: 'Caractéristiques initiales', hint: 'La ligne « Initiales » de la fiche' },
  charAdvances: { label: 'Augmentations de Caractéristiques', hint: 'La ligne « Augmentation » de la fiche' },
  skills: { label: 'Compétences', hint: 'Chaque Compétence de la fiche, à sa spécialisation, et ses Augmentations' },
  talents: { label: 'Talents', hint: 'Les Talents de la fiche, à leur nombre pris' },
  trappings: { label: 'Possessions', hint: 'Possessions, armes et armures de la fiche' },
  spells: { label: 'Sorts', hint: 'Sorts et Prières de la fiche' },
  sortsParDomaine: { label: 'Sorts par Domaine', hint: 'Le Domaine sous lequel le héros retient chaque Sort d’Arcane commun ou à plusieurs Vents' },
  fate: { label: 'Destin' },
  resilience: { label: 'Résilience' },
  variante: { label: 'Variante d’espèce', hint: 'Le Facultatif d’espèce que porte le héros (règle `facultatifs-a-la-creation`)' },
}), { raison: 'la fiche figée d’un PNJ créé façon PJ, dont le prétiré compose les champs à la racine de son entrée', ticket: 5704 });

/** La fiche de héros en donnée, forme de sortie de `ficheDeHerosSchema`. */
export type FicheDeHerosEcrite = z.output<typeof ficheDeHerosSchema>;

type PossessionEcrite = FicheDeHerosEcrite['trappings'][number];

/** La dotation à quantité tirée aux dés (`count.roll`) : elle se tire à l'engagement, jamais sur la fiche. */
const estTiree = (t: PossessionEcrite): t is Extract<PossessionEcrite, { id: string }> & { count: { roll: DiceSpec } } => !!t.count && 'roll' in t.count;

/** La quantité fixe imprimée d'une possession : `count.fixed`, 1 sans `count`. */
export const quantiteImprimee = (count: CountSpec | undefined): number => (count && 'fixed' in count ? count.fixed : 1);

/** Ce qu'une fiche de héros porte hors de sa part mécanique : son identité. */
export type IdentiteDeLaFiche = Omit<FicheDeHeros, keyof PartDeLaFiche>;
type PartDeLaFiche = Pick<FicheDeHeros, 'progression' | 'speciesId' | 'parcours' | 'initiales' | 'charAdvances' | 'skills' | 'talents' | 'trappings' | 'spells' | 'sortsParDomaine' | 'fate' | 'resilience' | 'variante' | 'options'>;

/** La part mécanique de la fiche de héros `d` (`ficheDeHerosSchema`) : ses possessions à compte fixe ou texte, sans dé
 *  (`possessionsAuxDes` porte les autres). */
export function partDeLaFiche(d: FicheDeHerosEcrite): PartDeLaFiche {
  return {
    ...(d.progression ? { progression: d.progression } : {}),
    speciesId: d.species.id,
    parcours: { carrieres: d.carrieres },
    initiales: d.initiales,
    charAdvances: d.charAdvances,
    skills: d.skills,
    talents: d.talents.map((t) => ({ ...t, times: t.times ?? 1 })),
    trappings: d.trappings.filter((t) => !estTiree(t)).map((t) => ('texte' in t ? { texte: t.texte, qte: quantiteImprimee(t.count) } : { id: t.id, ...(t.spec ? { spec: t.spec } : {}), ...(t.qualities ? { qualities: t.qualities } : {}), qte: quantiteImprimee(t.count) })),
    spells: d.spells,
    ...(d.sortsParDomaine ? { sortsParDomaine: d.sortsParDomaine } : {}),
    fate: d.fate,
    resilience: d.resilience,
    ...(d.variante ? { variante: d.variante } : {}),
    ...(d.options ? { options: d.options } : {}),
  };
}

/** Les possessions de la fiche de héros `d` imprimées à quantité aux dés. */
export const possessionsAuxDes = (d: FicheDeHerosEcrite) => d.trappings.filter(estTiree);
