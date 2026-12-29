import { sizeFromProfile, sizeFromTalents, type SizeCategory } from '../../../engine/size';
import type { z } from 'zod';
import type { RefDesignee } from '../grammaire/ref';
import type { harvestRaritySchema } from '../grammaire/valeurs/recolte';
import type { moneySchema } from '../grammaire/valeurs/monnaie';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import { niveauAdapte } from './adaptations';
import { competencesEchangeables, type PorteurDEchange } from './echanges';
import { memoParIdentiteEtDeps } from '../../../lib/memoParIdentite';

/** LDB 10 l.943 */
export const tailleDuTalent = (id: string, cat: Catalogue): SizeCategory | undefined => entreeDe('talents', id, cat)?.size;

/** LDB 10 l.943 */
export function tailleDuProfil(p: {
  readonly size?: SizeCategory;
  readonly traits?: Parameters<typeof sizeFromProfile>[0];
  readonly talents?: Parameters<typeof sizeFromProfile>[1];
}, cat: Catalogue): SizeCategory {
  return p.size ?? sizeFromProfile(p.traits, p.talents, (id) => tailleDuTalent(id, cat)) ?? 'moyenne';
}

/** LDB 10 l.943, #572 */
export function speciesSize(sp: EntreeDuDataset<'species'>, cat: Catalogue): SizeCategory {
  const ids = sp.talents.filter((t): t is RefDesignee => 'id' in t && t.choix == null).map((t) => t.id);
  return sizeFromTalents(ids, (id) => tailleDuTalent(id, cat)) ?? 'moyenne';
}

type EntreeDeNiveau = EntreeDuDataset<'careerLevels'>;

/** Un Niveau à SA place : la carrière, le rang et les Caractéristiques qu'une entrée propre porte, qu'un alternatif tient du
 *  niveau qu'il remplace. */
export type NiveauDeCarriere = Omit<EntreeDeNiveau, 'carriere' | 'niveau' | 'characteristics'> & Required<Pick<EntreeDeNiveau, 'carriere' | 'niveau' | 'characteristics'>>;

const estPropre = (n: EntreeDeNiveau): n is EntreeDeNiveau & NiveauDeCarriere => n.alternatifA === undefined;

/** Les places de l'entrée `n` sous `cat` : elle-même si elle est propre, une par niveau remplacé sinon. */
export function projectionsDuNiveau(n: EntreeDeNiveau, cat: Catalogue): readonly NiveauDeCarriere[] {
  if (estPropre(n)) return [n];
  return (n.alternatifA ?? []).flatMap((id) => {
    const remplace = entreeDe('careerLevels', id, cat);
    return remplace && estPropre(remplace)
      ? [{ ...n, carriere: remplace.carriere, niveau: remplace.niveau, characteristics: n.characteristics ?? remplace.characteristics }]
      : [];
  });
}

/** Les Niveaux d'une carrière, triés par rang : ceux de sa ligne d'origine, et leurs alternatifs. */
type NiveauxDUneCarriere = { readonly origine: NiveauDeCarriere[]; readonly alternatifs: NiveauDeCarriere[] };
/** L'index des Niveaux par carrière, mémoïsé par l'identité de la collection et par celle du catalogue. */
const niveauxParCarriere = memoParIdentiteEtDeps<readonly EntreeDeNiveau[], ReadonlyMap<string, NiveauxDUneCarriere>>();

function niveauxDe(careerId: string, cat: Catalogue): NiveauxDUneCarriere | undefined {
  const collection = collectionDuCatalogue('careerLevels', cat);
  return niveauxParCarriere(collection, [cat], () => {
    const index = new Map<string, NiveauxDUneCarriere>();
    for (const n of collection.flatMap((e) => projectionsDuNiveau(e, cat)).sort((a, b) => a.niveau - b.niveau)) {
      const niveaux = index.get(n.carriere.id) ?? { origine: [], alternatifs: [] };
      index.set(n.carriere.id, niveaux);
      (estPropre(n) ? niveaux.origine : niveaux.alternatifs).push(n);
    }
    return index;
  }).get(careerId);
}

/** Les genres de `creature`, de genre en genre. */
export function genresDeLaCreature(creature: Pick<EntreeDuDataset<'creatures'>, 'genre'>, cat: Catalogue): EntreeDuDataset<'creatures'>[] {
  const genres: EntreeDuDataset<'creatures'>[] = [];
  for (let e = entreeDe('creatures', creature.genre?.id, cat); e && !genres.includes(e); e = entreeDe('creatures', e.genre?.id, cat)) genres.push(e);
  return genres;
}

/** La fiche `id` est-elle une des `creatures`, ou une créature de leur genre ? ZI 13 l.760 */
export function estUneDesCreatures(id: string | undefined, creatures: readonly string[], cat: Catalogue): boolean {
  const creature = entreeDe('creatures', id, cat);
  return !!creature && [creature, ...genresDeLaCreature(creature, cat)].some((e) => creatures.includes(e.id));
}

const AUCUN_NIVEAU: readonly NiveauDeCarriere[] = [];

/** La ligne d'ORIGINE de la carrière, triée par rang, sans ses alternatifs. LDB 05 l.572 */
export const levelsForCareer = (careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] => niveauxDe(careerId, cat)?.origine ?? AUCUN_NIVEAU;

/** Les alternatifs des niveaux de la carrière, triés par rang, chacun à la place du niveau qu'il remplace.
 *  #7492 */
export const alternatifsDe = (careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] => niveauxDe(careerId, cat)?.alternatifs ?? AUCUN_NIVEAU;

/** Le premier niveau de la ligne d'origine de la carrière. */
export const premierNiveau = (careerId: string, cat: Catalogue): NiveauDeCarriere | undefined => levelsForCareer(careerId, cat)[0];

/** Toutes les entrées de Niveau de la carrière, par rang, celle d'origine avant ses alternatifs. */
export const entreesDeNiveau = (careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] =>
  [...levelsForCareer(careerId, cat), ...alternatifsDe(careerId, cat)].sort((a, b) => a.niveau - b.niveau);

/** L'entrée d'id `id` au rang `rang` de la carrière, alternatifs compris ; sans `id`, celle de la ligne d'origine. */
export const niveauVise = (careerId: string, rang: number, id: string | undefined, cat: Catalogue): NiveauDeCarriere | undefined =>
  entreesDeNiveau(careerId, cat).find((l) => l.niveau === rang && (id === undefined || l.id === id));

/** Les entrées de Niveau qu'un personnage a prises (`Combatant.niveauxPris`). */
export type PorteurDeNiveaux = PorteurDEchange & { readonly niveauxPris?: Readonly<Record<string, readonly string[]>> };

/** Le Niveau `n` tel que l'offre l'origine du porteur `p` : adapté à son espèce (`niveauAdapte`), puis ses Compétences d'armes
 *  échangeables (`competencesEchangeables`). */
export function niveauDuPorteur(n: NiveauDeCarriere, p: PorteurDEchange, cat: Catalogue): NiveauDeCarriere {
  const adapte = niveauAdapte(n, p, cat);
  const skills = competencesEchangeables(adapte.skills, p, cat);
  return skills === adapte.skills ? adapte : { ...adapte, skills: [...skills] };
}

/** La ligne du héros dans la carrière, triée par rang, chaque Niveau tel que sa race l'offre (`niveauDuPorteur`) : la ligne
 *  d'origine, un rang aux entrées prises (`niveauxPris`) tenu par elles, la dernière prise en tête. #7492 */
export function ligneDuHeros(hero: PorteurDeNiveaux, careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] {
  const origine = levelsForCareer(careerId, cat);
  const pris = hero.niveauxPris?.[careerId];
  if (!pris) return origine.map((n) => niveauDuPorteur(n, hero, cat));
  const tenus = entreesDeNiveau(careerId, cat).filter((l) => pris.includes(l.id)).sort((a, b) => pris.indexOf(b.id) - pris.indexOf(a.id));
  return [...tenus, ...origine.filter((l) => !tenus.some((x) => x.niveau === l.niveau))].sort((a, b) => a.niveau - b.niveau).map((n) => niveauDuPorteur(n, hero, cat));
}

/** Les Niveaux de la carrière que `careerId` prolonge, sous son premier niveau, dans la ligne du héros, et ceux qu'elle prolonge
 *  elle-même : leurs Compétences restent de carrière. #7492 */
export function niveauxProlonges(hero: PorteurDeNiveaux, careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] {
  const prolonge = entreeDe('careers', careerId, cat)?.prolonge?.id;
  const premier = premierNiveau(careerId, cat)?.niveau;
  if (!prolonge || premier === undefined) return AUCUN_NIVEAU;
  return [...niveauxProlonges(hero, prolonge, cat), ...ligneDuHeros(hero, prolonge, cat).filter((l) => l.niveau < premier)];
}

/** Les Niveaux dont les Compétences sont de carrière pour le héros : les prolongés, puis sa ligne. */
export const niveauxDeCompetence = (hero: PorteurDeNiveaux, careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] =>
  [...niveauxProlonges(hero, careerId, cat), ...ligneDuHeros(hero, careerId, cat)];

export function isNamed(c: Pick<EntreeDuDataset<'creatures'>, 'named'>): boolean {
  return c.named === true;
}

/** Ce que `rareteDeLaCreature` lit d'un profil. */
type ProfilARecolter = Pick<EntreeDuDataset<'creatures'>, 'genre' | 'named' | 'harvest' | 'sansRecolte' | 'grantGroups' | 'followsCharacterRules'>;

/** La rareté de récolte de `creature` : la sienne, sinon celle du plus proche de ses genres qui en dit une, « Unique » pour
 *  un individu nommé ; `null` quand elle, ou ce genre, ne se récolte pas ; `undefined` quand rien ne le dit.
 *  ZI 13 l.286, l.317-383 ; MyEdO/game#738 */
export function rareteDeLaCreature(creature: ProfilARecolter, cat: Catalogue): z.infer<typeof harvestRaritySchema> | null | undefined {
  if (creature.harvest) return creature.harvest.rarity;
  for (const e of [creature, ...genresDeLaCreature(creature, cat)]) {
    if (e.harvest) return isNamed(creature) ? 'unique' : e.harvest.rarity;
    if (e.sansRecolte || e.followsCharacterRules || e.grantGroups?.some((g) => entreeDe('groups', g, cat)?.sansRecolte)) return null;
  }
  return undefined;
}

/** Le coût de la pitance de `creature` par semaine : la sienne, sinon celle du plus proche de ses genres qui en dit une.
 *  AA 09 l.167 */
export const pitanceDeLaCreature = (creature: Pick<EntreeDuDataset<'creatures'>, 'genre' | 'pitance'>, cat: Catalogue): z.infer<typeof moneySchema> | undefined =>
  (creature.pitance ?? genresDeLaCreature(creature, cat).find((e) => e.pitance)?.pitance)?.parSemaine;

/** LDB 77 l.7 */
export const profilsStandardDe = (especes: readonly Pick<EntreeDuDataset<'species'>, 'profilStandard'>[]): string[] =>
  [...new Set(especes.flatMap((s) => (s.profilStandard ? [s.profilStandard.id] : [])))];
