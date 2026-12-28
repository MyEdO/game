/**
 * EMPLACEMENT D'AVANCEMENT (L2 #1548, commit 4) — la composition, par les fabriques de `ref.ts`, du
 * champ `skills`/`talents` d'un Niveau de Carrière (`careerLevels.json`) et d'une espèce
 * (`species.json`). C'est un ESPACE DE CHOIX, pas une instance résolue : le joueur y désigne une
 * Compétence/un Talent concret à la création ou à l'avancement.
 *
 * Trois formes, toutes de la grammaire :
 *  - `refOuSpec(type, undefined, 'specOuChoixFacultatifs')` — `{ id }` (aucune spécialisation visée), `{ id, spec }` (spécialisation
 *    précisée), `{ id, choix: true }` (choix libre dans le pool), `{ id, choix: [ids] }` (choix
 *    borné), `{ id, choix: 'toutes' }` (chaque spécialisation du pool, CRB 018 l.107) ;
 *  - `pick(type, [tirage])` — « n parmi » (`{ pick, of: [...] }`), dont une branche peut être un
 *    tirage ;
 *  - `tirageSurTable(ref(…))` — `{ pick, table }`, pour les Talents d'espèce.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { chaosAlignSchema, mutationKindSchema } from './valeurs/enums';
import {
  idDe,
  memeSpecialisation,
  pick,
  ref,
  refOuSpec,
  refs,
  tirageSurTable,
  unionDeFormes,
  type Id,
  type RefASpecialisation,
  type TypeEntite,
  specRef,
} from './ref';

/** LDB 05 l.484, l.514-531 */
const tirage = tirageSurTable(ref(idDe('talentsAleatoires', undefined, { nue: true })));
export type TirageDeTalents = z.output<typeof tirage>;

/** Emplacement d'avancement de `type`. `connueDuMaitre` : son choix libre se borne aux spécialisations que connaît le
 *  maître du porteur. `formes` : chacune des spécialisations se borne aux runes de ces formes. ADE3 72 l.35 ;
 *  DPG 21 l.147-173 */
export function avancement<T extends TypeEntite>(type: T, options: readonly z.ZodType<TirageDeTalents>[] = []) {
  const reference: z.ZodType<Pick<RefASpecialisation & { connueDuMaitre?: true; formes?: Id<'artefact'>[] }, keyof RefASpecialisation | 'connueDuMaitre' | 'formes'>> = refOuSpec(type, {
    connueDuMaitre: nommerNoeud(z.literal(true).optional(), { nom: 'connue du maître' }),
    formes: nommerNoeud(refs('artefact', { min: 1 }).optional(), { nom: 'formes de rune' }),
  }, 'specOuChoixFacultatifs')
    .refine((r) => !r.formes || r.choix === 'toutes', { path: ['formes'], error: '`formes` exige `choix: "toutes"` : il borne ces spécialisations aux runes des formes nommées.' })
    .refine((r) => !r.connueDuMaitre || r.choix === true, { path: ['connueDuMaitre'], error: '`connueDuMaitre` exige `choix: true` : il borne un choix libre aux spécialisations que connaît le maître.' });
  return unionDeFormes([reference, pick(type, options), ...options]);
}

/** LDB 05 l.484, l.514-531 */
export const talentDEspece = avancement('talent', [tirage]);

/** Un emplacement d'avancement de `type`, à la sortie du parse (`avancement`). */
export type Avancement<T extends TypeEntite> = z.output<ReturnType<typeof avancement<T>>>;

/** Rang, dans `emplacements`, de la référence qui désigne le même emplacement que `cible` (id, spécialisation et choix
 *  égaux) ; -1 si aucune. */
export function rangDeLEmplacement(emplacements: readonly object[], cible: RefASpecialisation): number {
  return emplacements.findIndex((e) => {
    const r = e as RefASpecialisation;
    return r.id === cible.id && memeSpecialisation(r.spec, cible.spec) && JSON.stringify(r.choix) === JSON.stringify(cible.choix);
  });
}

/** EDOC 13 l.143 */
export const mutationALEntreeDeNiveauSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ chance: z.number().int().min(1).max(100), colonnes: z.partialRecord(mutationKindSchema, chaosAlignSchema).optional() }),
  { chance: { label: 'Chance (%)' }, colonnes: { label: 'Colonne du Tableau des mutations, par nature' } },
), { raison: 'le risque de mutation d’une carrière à l’entrée de ses Niveaux, que seule la carrière déclare', ticket: 6002 });

/** Les seuls Sorts qu'une carrière laisse apprendre d'un Talent. CRB 071 l.289 */
export const talentBorneSchema = structureDuDomaine(nommerChamps(z.strictObject({
  talent: specRef('talent'),
  spells: refs('spell', { min: 1 }),
}), {
  talent: { label: 'Talent' },
  spells: { label: 'Sorts', hint: 'Les seuls Sorts que le Talent ouvre' },
}), { raison: 'les Sorts dont une carrière borne un Talent, que seule la carrière déclare', ticket: 7376 });
