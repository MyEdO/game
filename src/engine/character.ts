/**
 * Création de personnage (héros) — Livre de base, chapitres 04/05 « Personnage ».
 *
 * Étapes implémentées :
 *  3) Attributs : Caractéristique tirée de sa base d'espèce (`rollCharacteristics`), ou saisie manuelle / répartition
 *     de 100 Points (cf. engine/creation.ts) ; 5 Augmentations gratuites réparties sur les
 *     3 Caractéristiques de carrière (l.459) ; Destin/Résilience + points supplémentaires.
 *  4) Compétences/Talents : 3 Compétences d'espèce à +5 et 3 à +3 (l.484) ; Talents d'espèce
 *     (choix « A ou B », fixes, « N Talent aléatoire » sur la table d100) ; 8 Compétences de
 *     carrière, 40 augmentations (max 10), 1 Talent de carrière — qui peut être un talent
 *     d'espèce déjà possédé → times 2 (l.535, LDB 10 l.9), dans la limite du Maxi (LDB 10).
 *  5) Possessions : équipement de classe + de carrière (la Richesse initiale est créditée au
 *     groupe par l'appelant — cf. engine/creation.richesseAuxFaces).
 *  6) Détails : âge/taille/yeux/cheveux/ambitions (cosmétique).
 *  Blessures (+ Dur à cuire), Mouvement (+ Véloce), Chance/Détermination (Chanceux/Obstiné) et
 *  « +5 Caractéristique de départ » appliqués via engine/talentEffects.
 *
 * Choix et Spécialisations en ids (`ChoixDeCreation`) ; les emplacements de carrière utilisés sont
 * DÉSIGNÉS dans `careerSlotChoices` (cf. engine/careerSlots.ts).
 */
import { ELAN_NUL } from './elan';
import { RNG, rollDice, fluxDerive, tirerUn, type DiceSpec } from './dice';
import { findTableEntry } from './tables';
import { garanti } from '../lib/garanti';
import { ecrireLesGrimoires } from './grimoire';
import { domainesRetenus, retenirLeSort } from './grimoire';
import { armuresSousLesRegles, recomputeLoadout, ensureDefaultLoadout } from './items/armesDuPorteur';
import { choisirApparenceDObjet } from './items/apparence';
import { contexteDeNaissanceDObjet, trappingDuCoeurDuCatalogue } from './items/naissance';
import { emptyArmour } from './items/charge';
import { rapprocherDesMutations } from './items/usure';
import { resoudreLesDotations } from './items/dotations';
import { attachMutation, tablesDeCiblesDe } from './corruption';
import { doterLePorteur } from './bourse';
import { groupsFor } from './groups';
import { leDieuReprouveLePort } from './magic';
import { choixDeSorts, sortsRetenus } from './sortsDuPnj';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PriseDOption } from './optionsDeCreation';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, SkillInstance, TalentInstance, HeroDetails, type ItemInstance } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { mutationById } from '../data/schemas/catalogue/mutations';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import { mutationsAtSpawn } from './traits/dispatch';
import { tableDeTalents } from '../data/schemas/catalogue/creation';
import { poolDeSpecs, refLueSous, specsBornees, type RefBornee } from '../data/schemas/catalogue/ids';
import type { AdvancementRef } from '../data/schemas/catalogue/libelles';
import { dotationsEchangeables } from '../data/schemas/catalogue/echanges';
import type { TirageDeTalents } from '../data/schemas/grammaire/avancement';
import { ligneDuHeros, tailleDuTalent, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { especeDApparence } from './authoringAppearance';
import type { RefDesignee, RefASpecialisation } from '../data/schemas/grammaire/ref';
import {
  refKey,
  skillSlots,
  talentSlots,
  availableChars,
  candidatsDuSlot,
  parseRefKey,
  talentTire,
  type CareerSlot,
  designateSlot,
  freeSlotFor,
  statutOuRefus,
  designationsFor,
  wildcardSpecs,
  prisParLesAutres,
  acquerirTalent,
  interditALEspece,
  type PorteurDeTalents,
} from './careerSlots';
import { dotationsDuHeros, resolveTrappingChoices, type ChoixDeDotation } from './trappingChoices';
import { adresseDeCreation, type AdresseDeCreation } from './adresseDeCreation';
import { appliquerAcquisitions, fortuneMax, resolveMax, careerSkillAdditions } from './talentEffects';
import { appliquerLesOpsDeNaissance } from './creation';
import { sizeFromTalents, sizeFromTraits, type SizeCategory } from './size';
import { skillCharKeyById } from './skills';
import { cleDuTrait, facultatifsOfferts, traitsDuPorteur } from './statEntry';
import { indiceSurLeProfil } from './formule';
import { memeSpecialisation, refCouvre } from '../data/schemas/grammaire/ref';
import { CAREER_SKILLS_ADVANCED, competencesExigees, seuilsDAchevement, slotRef, tientUnTalentDuNiveau } from './advancement';
import type { FabriqueDId } from './fabriqueDId';
import { blessuresPosees, caracDeProfil } from './characteristics';
import { cleDeProgression, modeleDe, type CleDeProgression, type EspeceDuModele } from './modeleDeProgression';
import { variationAleatoire, variationTiree, type VariationDeCaracteristique } from './statblock';
import { cocherLaDotationDeRang } from './casesDeCarriere';
import { parsePsychTraits } from './psych/registry';

type SpeciesData = EntreeDuDataset<'species'>;

/** Caractéristique d'une Compétence (skills.json) par `id` STABLE — LDB 09 : valeur de Test =
 *  Caractéristique + avances. (≠ re-lookup par libellé — multilangue-safe.) L'espèce `espece` (id de `species.json`) la
 *  remplace par celle qu'elle déclare (`caracteristiquesDesCompetences`). ADE3 68 l.89-94 */
export function skillCharacteristicById(id: string, cat: Catalogue = catalogueDuProcessus(), espece?: string): CharKey {
  return skillCharKeyById(id, cat, espece) ?? 'dexterite'; // CharKey stable portée par la donnée (repli prudent)
}

/** `adv` Augmentations à la Compétence `ref` de `skills` : l'instance de même (id, spec) les gagne, sinon une instance
 *  neuve les porte, sur la Caractéristique que lui donne l'espèce `espece` (`skillCharacteristicById`). LDB 09 l.42 */
export function augmenterLaCompetence(skills: SkillInstance[], { id, spec }: RefDesignee, adv: number, cat: Catalogue = catalogueDuProcessus(), espece?: string): void {
  const existing = skills.find((s) => s.id === id && memeSpecialisation(s.spec, spec));
  if (existing) existing.advances += adv;
  else skills.push({ id, spec, characteristic: skillCharacteristicById(id, cat, espece), advances: adv });
}

/** « Répartissez 40 Points d'Augmentations entre vos huit Compétences de départ » (LDB 06 l.219). */
export const CAREER_SKILL_ADVANCES = 40;
/** « sans dépasser plus de 10 Points alloués à une seule Compétence à ce stade » (LDB 06 l.219). */
export const MAX_ADV_PER_SKILL = 10;
/** « Vous pouvez sélectionner 3 Compétences auxquelles ajouter 5 Augmentations à chacune » (LDB 06 l.168). */
export const SPECIES_SKILLS_PLUS5 = 3;
/** « …et 3 Compétences auxquelles ajouter 3 Augmentations à chacune » (LDB 06 l.168). */
export const SPECIES_SKILLS_PLUS3 = 3;

/** Étapes aléatoires de la création, chacune son flux (`fluxDeCreation`). */
export type EtapeDeFlux = 'niveaux' | 'specialisations' | 'competences-espece' | 'caracteristiques' | 'talents' | 'possessions';

/** Le flux figé d'une étape de création, dérivé de la graine racine `seed` (`fluxDerive`). */
export function fluxDeCreation(seed: number, etape: EtapeDeFlux, ...suite: readonly (string | number)[]): RNG {
  return fluxDerive(seed, etape, ...suite);
}

/** Clé de comparaison d'une option de Talent d'espèce. */
export function cleDOption(option: AdvancementRef): string {
  if ('id' in option) return refKey(option.id, option.spec);
  if ('table' in option) return `tirage:${option.table.id}:${option.pick}`;
  return option.of.map(cleDOption).join(' ou ');
}

/** L'option de chaque emplacement des Talents d'espèce, à son rang dans l'espèce : l'entrée elle-même, ou l'option
 *  choisie d'une entrée « A ou B » ; `undefined` tant qu'aucune option de `of` n'est choisie. LDB 06 l.168 */
export function optionsDesTalentsDEspece(sp: SpeciesData, choix: ChoixDeCreation['speciesTalentChoices']): (AdvancementRef | undefined)[] {
  return sp.talents.map((ref, i) => {
    if (!('of' in ref)) return ref;
    const choisie = choix?.[adresseDeCreation.especeTalent(i)];
    return choisie == null ? undefined : ref.of.find((option) => cleDOption(option) === cleDOption(choisie));
  });
}

/** L'option d'une entrée « A ou B » `of` des Talents d'espèce sans choix : tirée au dé sur le flux de son adresse. LDB 06 l.168 */
function optionTiree(of: readonly AdvancementRef[], adresse: AdresseDeCreation, seed: number): AdvancementRef {
  return tirerUn(of, fluxDeCreation(seed, 'talents', adresse))!;
}

/**
 * Les CHOIX de création d'un héros, en ids — la forme commune du brouillon du créateur (`CreatorDraft`) et des
 * options de `createHero`.
 */
export interface ChoixDeCreation {
  /** Graine RACINE de la création : chaque étape aléatoire en dérive son flux (`fluxDeCreation`). */
  seed: number;
  /** Talent de carrière ; peut être un talent d'espèce déjà possédé (LDB 06 l.219, LDB 10 l.9). Absent : tiré au dé
   *  parmi ceux du Niveau 1 dont le Maxi n'est pas atteint (`talentTire`), aucun pour `heroDesChoix`. */
  careerTalent?: RefDesignee;
  /** Spécialisation choisie (id) par ADRESSE d'emplacement (`adresseDeCreation`). */
  specChoices?: Record<AdresseDeCreation, string>;
  /** Option retenue, une option de `of`, par adresse d'une entrée « A ou B » des Talents d'espèce ; comparée par
   *  `cleDOption` ; absente : l'entrée ne donne rien (`resolveSpeciesTalentsDetail`), `createHero` la tire au dé (`optionTiree`). */
  speciesTalentChoices?: Record<AdresseDeCreation, AdvancementRef>;
  /** Spécialisation (id) d'un Talent aléatoire tiré, par adresse de tirage (`adresseDeCreation.especeTirage`). */
  randomSpecPicks?: Record<AdresseDeCreation, string>;
  /** Répartition des 40 Augmentations de carrière (LDB 06 l.219), par Compétence : `refKey(id, spec)`
   *  (`cleDeCompetence`). Défaut : `repartitionDeCarriere`. */
  skillAdvances?: Record<string, number>;
  /** Compétences d'espèce recevant +5/+3 (LDB 06 l.168). Défaut : 3 premières / 3 suivantes. */
  speciesSkillAdvances?: { plus5: RefDesignee[]; plus3: RefDesignee[] };
  /** Choix des emplacements de dotation par adresse (`emplacementsDeDotation`). */
  trappingChoices?: ChoixDeDotation;
  /** Sorts et Prières que ses Talents lui donnent au choix (ids de `spells.json`), sous le quota de chaque liste
   *  (`choixDeSorts`). LDB 10 l.711 ; ADE3 53 l.13 */
  sortsChoisis?: string[];
}

/** Le Talent de la Taille que pose `pose`, quand son Trait se spécialise en Taille (`specsSource`) : celui dont la donnée
 *  porte cette `size`. LDB 85 l.342 ; #6003 */
export function talentDeLaTaille(pose: TraitPose, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  if (entreeDe('traits', pose.id, cat)?.specsSource !== 'sizes') return undefined;
  return collectionDuCatalogue('talents', cat).find((t) => t.size === pose.arg)?.id;
}

/** La pose `pose` s'offre-t-elle à la création d'un héros : son Trait n'est pas `horsDeLaCreation`, et une Taille a son
 *  Talent (`talentDeLaTaille`) ? #6003 */
function offerteALaCreation(pose: TraitPose, cat: Catalogue): boolean {
  const trait = entreeDe('traits', pose.id, cat);
  return !!trait && !trait.horsDeLaCreation && (trait.specsSource !== 'sizes' || talentDeLaTaille(pose, cat) !== undefined);
}

/** Les Facultatifs de l'espèce `sp` sous son modèle (`EspeceDuModele.facultatifs`) posables sur ses Traits d'espèce
 *  (`facultatifsOfferts`) qui s'offrent à la création (`offerteALaCreation`) ; aucun quand l'espèce n'offre pas ses
 *  variantes (`offreSesVariantes`) ou que la règle `facultatifs-a-la-creation` n'est pas active. LDB 76 l.45 ;
 *  LDB 77 l.109 ; CRB 102 l.13 ; #6003 */
export function variantesDeLEspece(sp: EspeceDuModele, cat: Catalogue = catalogueDuProcessus()): TraitPose[] {
  if (!sp.offreSesVariantes || !regle('facultatifs-a-la-creation', cat)) return [];
  return facultatifsOfferts(sp.facultatifs, sp.traits ?? []).filter((p) => offerteALaCreation(p, cat));
}

/** La variante d'espèce d'un héros, par référence : la clé (`cleDuTrait`) du Facultatif offert, et l'id de la mutation
 *  tirée pour un Trait de mutation. #6003 */
export interface ReferenceDeVariante {
  facultatif: string;
  mutation?: string;
}

/** La pose de la variante `ref` pour l'espèce `sp` : la variante offerte (`variantesDeLEspece`) de sa clé, sa mutation tirée
 *  en argument ; `undefined` hors offre, pour un Trait de mutation sans mutation, ou pour une mutation sur un Facultatif
 *  qui n'en porte pas. LDB 85 l.245 ; #6003 ; #6048 */
export function poseDeLaVariante(sp: EspeceDuModele, ref: ReferenceDeVariante, cat: Catalogue = catalogueDuProcessus()): TraitPose | undefined {
  const pose = variantesDeLEspece(sp, cat).find((o) => cleDuTrait(o) === ref.facultatif);
  if (!pose) return undefined;
  if (!entreeDe('traits', pose.id, cat)?.capabilities?.mutationAtSpawn) return ref.mutation === undefined ? pose : undefined;
  return ref.mutation ? { ...pose, arg: ref.mutation } : undefined;
}

/** Clé d'allocation d'une Compétence de carrière : l'identité de la Compétence désignée, `refKey(id,
 *  spec)` ; un joker non désigné se keye par son id seul. */
export function cleDeCompetence(r: RefDesignee): string {
  return refKey(r.id, r.spec);
}

/** Pool de spécialisations (ids) d'un emplacement joker. */
export function poolDuJoker(kind: 'skill' | 'talent', ref: RefBornee, cat: Catalogue = catalogueDuProcessus()): string[] {
  return wildcardSpecs({ optionId: ref.id, specOptions: specsBornees(kind === 'skill' ? 'skills' : 'talents', ref, cat) }, kind, cat);
}

/** Rang retenu parmi `n` candidats : `proposition` (le 1er, que le créateur propose au joueur) ou `auDe` (tiré). */
type Prendre = (n: number) => number;
const proposition: Prendre = () => 0;
const auDe = (rng: RNG): Prendre => (n) => rng.int(0, n - 1);

/** Désignation d'un emplacement : sa spécialisation fixe lue par `refLueSous`, la spécialisation `choisie`, sinon
 *  (joker) celle que `prendre` retient parmi les spécialisations du pool qui satisfont `libre` ; un pool dont aucune
 *  spécialisation n'est libre est refusé. */
export function designer(kind: 'skill' | 'talent', ref: RefASpecialisation, choisie: string | undefined = undefined, libre: (spec: string) => boolean = () => true, prendre: Prendre = proposition, cat: Catalogue = catalogueDuProcessus()): RefDesignee {
  if (ref.choix == null) {
    const { spec } = refLueSous(kind === 'skill' ? 'skills' : 'talents', ref, cat);
    return spec ? { id: ref.id, spec } : { id: ref.id };
  }
  if (choisie) return { id: ref.id, spec: choisie };
  const pool = poolDuJoker(kind, ref, cat);
  if (!pool.length) return { id: ref.id };
  const libres = pool.filter(libre);
  const spec = libres.length ? libres[prendre(libres.length)] : undefined;
  if (!spec) throw new Error(`« ${ref.id} (Au choix) » : chaque spécialisation de son pool est déjà tenue par un autre emplacement.`);
  return { id: ref.id, spec };
}

/** Un emplacement de Compétence de carrière de départ : le Niveau 1 ou un ajout de Talent (LDB 10). */
export interface CompetenceDeCarriere {
  adresse: AdresseDeCreation;
  ref: RefASpecialisation;
  /** La Compétence désignée — `null` pour un joker sans spécialisation choisie. */
  designee: RefDesignee | null;
  /** `cleDeCompetence` de la désignée (id seul pour un joker non désigné). */
  cle: string;
  /** Ajout d'un Talent (`grantCareerSkill`) — hors des 40 Augmentations (LDB 06 l.219). */
  ajout: boolean;
  /** Spécialisation que les AUTRES emplacements du Niveau ne tiennent pas (`prisParLesAutres`). */
  libre: (spec: string) => boolean;
}

/** Les Compétences de carrière de départ (LDB 06 l.219) : un emplacement par entrée du Niveau 1 ouverte à l'espèce de `hero` (`interditALEspece`), puis les
 *  ajouts des Talents (LDB 10 l.70, l.741, l.887 ; LDB 11 l.206) qu'aucune entrée ne tient déjà (`cle`). */
export function competencesDeCarriere(level: NiveauDeCarriere | undefined, hero: Combatant, specChoices: Record<AdresseDeCreation, string> = {}, cat: Catalogue = catalogueDuProcessus()): CompetenceDeCarriere[] {
  const out: CompetenceDeCarriere[] = [];
  const refs = level?.skills ?? [];
  const slots = level ? skillSlots([level], level.niveau, cat) : [];
  const designations = Object.fromEntries(refs.flatMap((ref, i) => {
    const choisie = specChoices[adresseDeCreation.carriereCompetence(i)];
    return 'id' in ref && ref.choix != null && choisie ? [[slots[i].key, refKey(ref.id, choisie)]] : [];
  }));
  const designerA = (adresse: AdresseDeCreation, ref: RefASpecialisation, ajout: boolean, libre: (spec: string) => boolean): CompetenceDeCarriere => {
    const choisie = specChoices[adresse];
    const designee = ref.choix == null || choisie ? designer('skill', ref, choisie, undefined, undefined, cat) : null;
    return { adresse, ref, designee, cle: designee ? cleDeCompetence(designee) : ref.id, ajout, libre: (spec) => libre(spec) && !interditALEspece(hero, 'skill', { id: ref.id, spec }, cat) };
  };
  refs.forEach((ref, i) => {
    if (!('id' in ref) || interditALEspece(hero, 'skill', ref, cat)) return;
    const pris = prisParLesAutres(slots[i], slots, designations);
    out.push(designerA(adresseDeCreation.carriereCompetence(i), ref, false, (spec) => !pris.has(refKey(ref.id, spec))));
  });
  for (const add of careerSkillAdditions(hero, cat)) {
    const c = designerA(adresseDeCreation.ajout(add.id), add, true, () => true);
    if (!out.some((o) => o.cle === c.cle)) out.push(c);
  }
  return out;
}

/** Spécialisation libre pour le joker `ref` de la liste d'espèce (LDB 06 l.168) : ni une entrée fixe de
 *  la liste, ni interdite à l'espèce (`interditALEspece`), ni l'une des `autres` Compétences retenues (celle du joker lui-même exclue par l'appelant). */
export function libreDEspece(sp: SpeciesData, ref: RefASpecialisation, autres: RefDesignee[] = [], cat: Catalogue = catalogueDuProcessus()): (spec: string) => boolean {
  const pris = new Set(sp.skills.flatMap((a) => ('id' in a && a.choix == null ? [refKey(a.id, a.spec)] : [])));
  for (const r of autres) if (r.spec != null) pris.add(refKey(r.id, r.spec));
  return (spec) => !pris.has(refKey(ref.id, spec)) && !interditALEspece({ species: sp.id }, 'skill', { id: ref.id, spec }, cat);
}

/** Barème des Augmentations de carrière de la création : points à répartir, plafond par Compétence, pas d'une
 *  Augmentation. LDB 06 l.219 ; CRB 015 l.12, l.29 */
export interface BaremeDeCarriere { quota: number; plafond: number; pas: number }
/** LDB 06 l.219 */
export const BAREME_DE_CARRIERE_LDB: BaremeDeCarriere = { quota: CAREER_SKILL_ADVANCES, plafond: MAX_ADV_PER_SKILL, pas: 1 };

/** Répartition par défaut des Augmentations de carrière (LDB 06 l.219 ; AA 10 l.30 ; VDM 14 l.37) : le `quota` du
 *  barème également réparti, par `pas`, sur les `CAREER_SKILLS_ADVANCED` premiers emplacements du Niveau, le reste aux
 *  premiers, `plafond` au plus. Clé : `cle`. */
export function repartitionDeCarriere(entrees: readonly CompetenceDeCarriere[], { quota, plafond, pas }: BaremeDeCarriere = BAREME_DE_CARRIERE_LDB): Record<string, number> {
  const dotees = entrees.filter((c) => !c.ajout).slice(0, CAREER_SKILLS_ADVANCED);
  if (!dotees.length) return {};
  const unites = quota / pas;
  const maxi = Math.floor(plafond / pas);
  const base = Math.min(maxi, Math.floor(unites / dotees.length));
  let reste = unites - base * dotees.length;
  return Object.fromEntries(dotees.map((c) => {
    const extra = reste > 0 && base < maxi ? 1 : 0;
    reste -= extra;
    return [c.cle, (base + extra) * pas];
  }));
}

/** Nombre de Compétences d'espèce retenues à +5 et à +3. LDB 06 l.168 ; CRB 008 l.59 */
export interface QuotasDEspece { plus5: number; plus3: number }
/** LDB 06 l.168 */
export const QUOTAS_D_ESPECE_LDB: QuotasDEspece = { plus5: SPECIES_SKILLS_PLUS5, plus3: SPECIES_SKILLS_PLUS3 };

/** Compétences d'espèce retenues à +5/+3 (LDB 06 l.168) : six de la liste et leurs spécialisations, que `prendre`
 *  retient ; par défaut les 3 premières / 3 suivantes, que le créateur propose au joueur. */
export function speciesSkillDefaults(sp: SpeciesData, prendre: Prendre = proposition, quotas: QuotasDEspece = QUOTAS_D_ESPECE_LDB, cat: Catalogue = catalogueDuProcessus()): { plus5: RefDesignee[]; plus3: RefDesignee[] } {
  const reste = sp.skills.filter((a): a is Extract<typeof a, { id: string }> => 'id' in a);
  const designees: RefDesignee[] = [];
  while (designees.length < quotas.plus5 + quotas.plus3 && reste.length) {
    const [a] = reste.splice(prendre(reste.length), 1);
    designees.push(designer('skill', a, undefined, libreDEspece(sp, a, designees, cat), prendre, cat));
  }
  return { plus5: designees.slice(0, quotas.plus5), plus3: designees.slice(quotas.plus5) };
}

/** Un Talent d'espèce résolu. `acquis` : son utilisation est choisie, ou il n'en a aucune à choisir ; sinon `ref` va sans
 *  spécialisation. `tirage` pour un Talent tiré (LDB 06 l.168) : son adresse (`adresseDeCreation.especeTirage`), sa table et
 *  son dé, son rang de relance effectif et le jet qui l'a tiré, `doublon` si sa rangée est déjà possédée par les Talents
 *  résolus avant lui (à la spécialisation que la table fixe, CRB 021 l.13, l.514 ; sinon toutes utilisations confondues,
 *  LDB 10 l.17), et les utilisations au choix (vide quand la table fixe la spécialisation, CRB 006 l.35, l.39). */
export interface TalentDEspece {
  ref: RefDesignee;
  acquis: boolean;
  tirage?: { adresse: AdresseDeCreation; table: TirageDeTalents['table']; de: DiceSpec; rang: number; jet: number; doublon: boolean; utilisations: string[] };
}

/** Un tirage de Talent d'espèce à faire : son adresse, son rang et sa table. */
export interface TirageDeTalentAFaire { adresse: AdresseDeCreation; rang: number; table: TirageDeTalents['table'] }

/** Ce que reçoit le parcours des Talents d'espèce : `jetTombe`, le jet tombé à une adresse et un rang (absent : tirage à
 *  faire) ; `relanceImposee`, un doublon se relance d'office (CRB 006 l.29) ; `utilisationParDefaut`, l'utilisation que
 *  personne n'a choisie, prise parmi les `libres` (absente : le Talent n'est pas acquis). */
interface SourceDesTalentsDEspece {
  jetTombe: (adresse: AdresseDeCreation, rang: number, de: DiceSpec) => number | undefined;
  relanceImposee?: boolean;
  utilisationParDefaut?: (adresse: AdresseDeCreation, libres: readonly string[]) => string | undefined;
}

/**
 * SEUL parcours des Talents d'espèce (LDB 06 l.168), sans dé : une entrée « A ou B » (`pick`) → l'option retenue
 * (`speciesTalentChoices`, par adresse ; absente : aucun Talent ; hors de ses options : refusée) ; un Talent fixe tel
 * quel ; `{pick, table}` → tirages sur la table désignée, y compris comme option d'un choix, chacun au jet tombé de
 * `source`. Le rang `r` d'un tirage ne compte que si le rang `r - 1` est un doublon ; une relance imposée ne l'est que si
 * la table porte une rangée non possédée. L'utilisation d'un Talent tiré se lit à `randomSpecPicks`, celle d'un octroi au
 * choix à `specChoices`. `aTirer` : les tirages dont le jet manque, dans l'ordre du parcours.
 */
export function resolveSpeciesTalentsDetail(
  sp: SpeciesData,
  choix: Pick<ChoixDeCreation, 'speciesTalentChoices' | 'specChoices' | 'randomSpecPicks'>,
  source: SourceDesTalentsDEspece,
  cat: Catalogue = catalogueDuProcessus(),
): { talents: TalentDEspece[]; aTirer: TirageDeTalentAFaire[] } {
  const talents: TalentDEspece[] = [];
  const aTirer: TirageDeTalentAFaire[] = [];
  /** La rangée est possédée : son Talent, à sa spécialisation quand la table la fixe. CRB 006 l.29 */
  const possede = (rangee: RefDesignee) => talents.some((x) => refCouvre(rangee, x.ref));
  /** Le Talent `id` à l'utilisation `choisie`, sinon à celle par défaut parmi les non possédées, sinon parmi toutes. */
  const aLUtilisation = (id: string, adresse: AdresseDeCreation, utilisations: readonly string[], choisie: string | undefined): Pick<TalentDEspece, 'ref' | 'acquis'> => {
    if (!utilisations.length) return { ref: { id }, acquis: true };
    const libres = utilisations.filter((u) => !talents.some((x) => x.ref.id === id && x.ref.spec === u));
    const spec = choisie || source.utilisationParDefaut?.(adresse, libres.length ? libres : utilisations);
    return spec ? { ref: { id, spec }, acquis: true } : { ref: { id }, acquis: false };
  };
  const auTirage = (table: TirageDeTalents['table'], adresse: AdresseDeCreation) => {
    const { die: de, entries } = tableDeTalents(table, cat);
    const relancable = !!source.relanceImposee && entries.some((e) => !possede(e));
    for (let rang = 0; ; rang++) {
      const jet = source.jetTombe(adresse, rang, de);
      if (jet === undefined) return void aTirer.push({ adresse, rang, table });
      const rangee = findTableEntry(entries, jet);
      const doublon = possede(rangee);
      if (doublon && (relancable || source.jetTombe(adresse, rang + 1, de) !== undefined)) continue;
      const utilisations = rangee.spec ? [] : poolDeSpecs(garanti(entreeDe('talents', rangee.id, cat), rangee.id, 'Talent'), cat);
      const choisie = choix.randomSpecPicks?.[adresse];
      const resolu = rangee.spec ? { ref: { id: rangee.id, spec: rangee.spec }, acquis: true } : aLUtilisation(rangee.id, adresse, utilisations, choisie && utilisations.includes(choisie) ? choisie : undefined);
      return void talents.push({ ...resolu, tirage: { adresse, table, de, rang, jet, doublon, utilisations } });
    }
  };
  optionsDesTalentsDEspece(sp, choix.speciesTalentChoices).forEach((option, i) => {
    const adresse = adresseDeCreation.especeTalent(i);
    const demandee = choix.speciesTalentChoices?.[adresse];
    if (demandee != null && option == null) throw new Error(`Talent d'espèce « ${cleDOption(demandee)} » : hors des options de « ${cleDOption(sp.talents[i])} » (LDB 06 l.168).`);
    if (option == null) return;
    if ('table' in option) for (let j = 0; j < option.pick; j++) auTirage(option.table, adresseDeCreation.especeTirage(i, j));
    else if ('id' in option) talents.push(option.choix == null ? { ref: designer('talent', option, undefined, undefined, undefined, cat), acquis: true } : aLUtilisation(option.id, adresse, poolDuJoker('talent', option, cat), choix.specChoices?.[adresse]));
  });
  return { talents, aTirer };
}

export interface CreateHeroOptions extends ChoixDeCreation {
  /** La variante d'espèce du héros, déjà tirée (`poseDeLaVariante`). LDB 76 l.45 ; #6003 */
  variante?: ReferenceDeVariante;
  /** `id` STABLE de l'espèce (`SpeciesData.id`) — ≠ libellé. */
  speciesId: string;
  /** `id` STABLE de la carrière (`CareerData.id`) — ≠ libellé. */
  careerId: string;
  label: string;
  /** Caractéristiques saisies manuellement (sinon `rollCharacteristics`). */
  manualChars?: Partial<Characteristics>;
  /** Signe astral choisi (ADE II) — `id` STABLE (≠ libellé) ; son `effet` (charMod / grantTalent) est
   *  appliqué aux attributs de départ via appliquerLesOpsDeNaissance. Absent = pas de signe. */
  starId?: string;
  /** Les 5 Augmentations gratuites réparties sur les 3 Caractéristiques de carrière
   * (LDB 06 l.143). Défaut : 2/2/1 sur les 3 Caractéristiques du Niveau 1. */
  charAdvancesAlloc?: Partial<Record<CharKey, number>>;
  /** Répartition des points supplémentaires Destin/Résilience. */
  fateSplit?: { fate: number; resilience: number };
  /** Espèce jouée sous le modèle de la création (`especeDuModele`), en place de celle de `speciesId` ; la variante
   *  (`variante`) se lit à ses Facultatifs. */
  espece?: EspeceDuModele;
  /** Réserves de départ, en place de celles de l'espèce et de `fateSplit`. */
  reserves?: ReservesDeDepart;
  /** Modèle de progression du héros (`Combatant.progression`). */
  progression?: Combatant['progression'];
  /** Langues d'espèce, chacune à ses `points`. CRB 008 l.55 */
  langues?: readonly { ref: RefDesignee; points: number }[];
  /** Les options de création prises, dont les Talents et les Caractéristiques s'octroient avant les Compétences ; le reste
   *  se pose au héros assemblé (`appliquerLesOptions`). */
  options?: readonly PriseDOption[];
  /** Les points donnés à une Compétence désignée : ceux des Carrières vécues avant celle du héros, ceux d'un Talent tiré abandonné.
   *  HEPG 20 l.9 ; VDM 20 l.18 */
  augmentationsDonnees?: readonly { ref: RefDesignee; n: number }[];
  /** Dotations du Niveau suivant acquises à la création, par rang dans la liste du Niveau, chacune cochée. CRB 013 l.11-15 */
  dotationsDuNiveauSuivant?: readonly number[];
  /** PX bonus gagnés pendant la création (choix aléatoires acceptés, LDB 04/05). */
  xpBonus?: number;
  details?: HeroDetails;
  motivation?: Combatant['motivation'];
  /** Apparence du héros sans son espèce de rendu, dérivée ici de `speciesId` (`especeDApparence`). Absente = aucune. */
  apparence?: Omit<NonNullable<Combatant['appearance']>, 'species'>;
  /** Niveau de carrière de la recrue : chaque Niveau en dessous est achevé par achats (`acheverLeNiveau`). Absent : 1. */
  careerLevel?: number;
  /** Id du héros ; absent = un id neuf de `idNeuf`. */
  id?: string;
  /** Forge l'id du héros sans `id` et les uids de ses objets (`doterLePorteur`). #2907 */
  idNeuf: FabriqueDId;
}

/** Base de la colonne Humain du Tableau des Attributs. LDB 06 l.35-53 */
export const BASE_HUMAINE = 20;

/** Base d'espèce d'une Caractéristique : sa colonne du Tableau des Attributs, ou la part fixe de la variation que
 *  l'espèce imprime ; `null` : l'espèce n'a pas cette Caractéristique. LDB 06 l.35-53 ; LDB 77 l.107 ; ADE3 68 l.14-31 */
export function baseDEspece(sp: Pick<SpeciesData, 'baseChar'>, k: CharKey): number | null {
  const base = sp.baseChar[k];
  return typeof base === 'object' && base !== null ? base.fixe : base;
}

/** Les Caractéristiques que l'espèce `sp` a (`baseDEspece` non nulle), dans l'ordre de `CHAR_KEYS`. LDB 77 l.107 */
export const caracteristiquesDeLEspece = (sp: Pick<SpeciesData, 'baseChar'>): CharKey[] => CHAR_KEYS.filter((k) => baseDEspece(sp, k) !== null);

/** La variation de la Caractéristique d'espèce de base `base` sous l'édition `edition` : celle du profil que la base
 *  retranche de 10 (`variationAleatoire`). Une variation que l'espèce imprime vaut pour toute édition. LDB 06 l.21 ;
 *  LDB 77 l.107, l.109 ; CRB 014 l.5 ; CRB 102 l.19 ; ADE3 68 l.14-31 */
export function variationDEspece(base: number | VariationDeCaracteristique, edition: CleDeProgression): VariationDeCaracteristique {
  return typeof base === 'object' ? base : variationAleatoire(base + 10, edition);
}

/** Les Caractéristiques de l'espèce `sp` tirées sous l'édition `edition` (`variationDEspece`), `lancer`
 *  rendant le total du dé de chacune ; une Caractéristique inexistante vaut 0, sans jet. LDB 06 l.21 ; LDB 77 l.107 */
export function rollCharacteristics(sp: SpeciesData, lancer: (de: DiceSpec, k: CharKey) => number, edition: CleDeProgression): Characteristics {
  const chars = {} as Characteristics;
  for (const k of CHAR_KEYS) {
    const base = sp.baseChar[k];
    if (base === null) { chars[k] = 0; continue; }
    chars[k] = variationTiree(variationDEspece(base, edition), (de) => lancer(de, k));
  }
  return chars;
}

/** Une Compétence d'espèce désignée sans spécialisation alors que son emplacement est un joker reçoit une
 *  spécialisation libre de cet emplacement que `prendre` retient, les `autres` retenues exclues (`libreDEspece`) ; sans
 *  `prendre`, `null`. */
function completerCompetenceDEspece(sp: SpeciesData, r: RefDesignee, autres: RefDesignee[], prendre: Prendre | undefined, cat: Catalogue): RefDesignee | null {
  if (r.spec != null) return r;
  const slot = sp.skills.find((a): a is Extract<typeof a, { id: string }> => 'id' in a && a.id === r.id && a.choix != null);
  if (!slot) return r;
  return prendre ? designer('skill', slot, undefined, libreDEspece(sp, slot, autres, cat), prendre, cat) : null;
}

/** Le flux du tirage `quoi` du Niveau `niveau` d'une recrue sans choix. */
const fluxDuNiveau = (seed: number, niveau: number, quoi: string): RNG => fluxDeCreation(seed, 'niveaux', niveau, quoi);

/** Désigne l'emplacement du Niveau `niveau` que tient le Talent de carrière `ref` de `hero`, ou refuse un Talent qu'aucun
 *  emplacement libre du Niveau ne couvre. LDB 06 l.219 ; LDB 10 l.17 */
function designerLeTalentDeCarriere(hero: Combatant, careerId: string, levels: readonly NiveauDeCarriere[], niveau: number, { id: talentId, spec }: RefDesignee, cat: Catalogue): void {
  const tSlots = talentSlots(levels, niveau, cat);
  const all = [...skillSlots(levels, niveau, cat), ...tSlots];
  const designations = designationsFor(hero, careerId, cat);
  const refus = (cause: string) => new Error(`Talent de carrière « ${refKey(talentId, spec)} » : ${cause}`);
  switch (statutOuRefus(tSlots, designations, talentId, spec, all, cat)) {
    case 'free': designateSlot(hero, careerId, freeSlotFor(tSlots, designations, talentId, spec, all, cat)!, talentId, spec, all, cat); break;
    case 'explicit': case 'designated': break;
    case 'absent': throw refus(`absent du Niveau ${niveau} de « ${careerId} » (LDB 06 l.219).`);
    case 'sansSpec': throw refus(`l'emplacement « (Au choix) » du Niveau ${niveau} de « ${careerId} » exige une spécialisation (LDB 10 l.17).`);
    case 'nonCouvert': throw refus(`aucun emplacement libre du Niveau ${niveau} de « ${careerId} » ne couvre cette spécialisation.`);
  }
}

/** L'emplacement à choix non désigné `slot` de `hero` désigné d'un candidat (`candidatsDuSlot`) qu'aucun autre
 *  emplacement de son Niveau ne tient, tiré sur `rng` ; sans candidat libre : `undefined`. LDB 07 l.76 */
function designerLeJoker(hero: Combatant, careerId: string, slot: CareerSlot, slots: CareerSlot[], rng: RNG, cat: Catalogue): RefDesignee | undefined {
  const pris = prisParLesAutres(slot, slots, designationsFor(hero, careerId, cat));
  const cle = tirerUn(candidatsDuSlot(slot, cat).filter((k) => !pris.has(k)), rng);
  if (!cle) return undefined;
  const ref = parseRefKey(cle);
  designateSlot(hero, careerId, slot, ref.id, ref.spec, slots, cat);
  return ref;
}

/** Le Niveau `entree` de la carrière `careerId` de `hero` achevé par achats (LDB 07 l.124) : chaque Caractéristique de
 *  carrière disponible, puis des Compétences de carrière, portées à leur seuil (`seuilsDAchevement`),
 *  les plus augmentées d'abord, jusqu'au nombre exigé (`competencesExigees` ; un emplacement à choix non désigné est désigné au dé,
 *  `designerLeJoker`) ; faute d'en tenir un, un Talent du Niveau tiré au dé (`talentTire`). Chaque tirage prend son flux
 *  de la graine `seed` (`fluxDuNiveau`). Mute `hero`. */
function acheverLeNiveau(hero: Combatant, sp: Pick<SpeciesData, 'baseChar'>, careerId: string, levels: readonly NiveauDeCarriere[], entree: NiveauDeCarriere, seed: number, cat: Catalogue): void {
  const niveau = entree.niveau;
  const seuils = seuilsDAchevement(entree);
  const caracs = caracteristiquesDeLEspece(sp);
  for (const k of new Set(availableChars(levels, niveau).filter((k) => caracs.includes(k)))) {
    const manque = seuils.caracteristiques - (hero.charAdvances?.[k] ?? 0);
    if (manque <= 0) continue;
    hero.charAdvances = { ...hero.charAdvances, [k]: seuils.caracteristiques };
    hero.characteristics[k] += manque;
  }
  const slots = skillSlots(levels, niveau, cat);
  const avances = (r: RefDesignee | null) => (r ? hero.skills.find((s) => s.id === r.id && memeSpecialisation(s.spec, r.spec))?.advances ?? 0 : 0);
  const designations = designationsFor(hero, careerId, cat);
  const parAvances = [...slots].sort((a, b) => avances(slotRef(b, designations)) - avances(slotRef(a, designations)));
  const exigees = competencesExigees(hero, slots, cat);
  let tenues = 0;
  for (const slot of parAvances) {
    if (tenues >= exigees) break;
    const ref = slotRef(slot, designationsFor(hero, careerId, cat)) ?? designerLeJoker(hero, careerId, slot, slots, fluxDuNiveau(seed, niveau, slot.key), cat);
    if (!ref) continue;
    augmenterLaCompetence(hero.skills, ref, Math.max(0, seuils.competences - avances(ref)), cat, hero.species);
    tenues++;
  }
  if (tientUnTalentDuNiveau(hero, talentSlots(levels, niveau, cat), designationsFor(hero, careerId, cat), cat)) return;
  const flux = fluxDuNiveau(seed, niveau, 'talent');
  const talent = talentTire(hero, talentSlots(levels, niveau, cat), [], [], (liste) => tirerUn(liste, flux), cat);
  if (!talent || !acquerirTalent(hero, talent, cat)) throw new Error(`Niveau ${niveau} de « ${careerId} » : aucun Talent du Niveau n'est acquérable (LDB 07 l.124 ; LDB 10 l.18).`);
  designerLeTalentDeCarriere(hero, careerId, levels, niveau, talent, cat);
}

/** Les choix d'un héros, ses Talents d'espèce, sa variante et ses dotations RÉSOLUS : l'entrée de `heroDesChoix`. */
type ChoixDuHeros = Omit<CreateHeroOptions,
  'speciesId' | 'espece' | 'variante' | 'manualChars' | 'careerLevel' | 'trappingChoices'
  | 'seed' | 'speciesTalentChoices' | 'randomSpecPicks'> & {
  espece: SpeciesData;
  /** Les valeurs de départ, sans les Augmentations de `charAdvancesAlloc`. */
  characteristics: Characteristics;
  speciesTalents: readonly RefDesignee[];
  /** La pose de la variante d'espèce (`poseDeLaVariante`). #6003 */
  variante?: TraitPose;
  dotations: ReturnType<typeof resoudreLesDotations>;
  /** Les choix dont viennent `dotations`, que le héros garde (`Combatant.choixDeDotation`). */
  choixDeDotation?: ChoixDeDotation;
};

/** Ce que le bâtisseur prend quand un choix manque, et les Niveaux qu'il fait franchir : la part de `createHero`. */
interface SourceDeChoix {
  prendre: (etape: EtapeDeFlux, ...suite: readonly (string | number)[]) => Prendre;
  talentDeCarriere: (acquis: Parameters<typeof talentTire>[0]) => RefDesignee | undefined;
  niveau: number;
  /** Achève les Niveaux sous `niveau` de `hero`, qu'elle mute. */
  franchir: (hero: Combatant) => void;
}

/** Le héros de la graine `opts.seed` : chaque choix absent est tiré au dé sur le flux de son étape (`fluxDeCreation`), puis
 *  `batirLeHeros` l'assemble. */
export function createHero(opts: CreateHeroOptions, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const { speciesId, manualChars, careerLevel: niveau = 1, trappingChoices, randomSpecPicks: _utilisations, ...choix } = opts;
  const espece = opts.espece ?? entreeDe('species', speciesId, cat);
  if (!espece) throw new Error(`Espèce inconnue : ${speciesId}`);
  const levels = ligneDuHeros({ species: speciesId }, opts.careerId, cat);

  // Tirées sous l'édition du héros (rang 0 : sans relance, LDB 06 l.25), ou saisies.
  const fluxDesCaracteristiques = fluxDeCreation(opts.seed, 'caracteristiques', 0);
  const characteristics = rollCharacteristics(espece, (de) => rollDice(de, fluxDesCaracteristiques), cleDeProgression(opts));
  if (manualChars) for (const k of CHAR_KEYS) if (manualChars[k] != null) characteristics[k] = manualChars[k]!;

  const speciesTalentChoices = { ...opts.speciesTalentChoices };
  espece.talents.forEach((ref, i) => {
    const adresse = adresseDeCreation.especeTalent(i);
    if ('of' in ref) speciesTalentChoices[adresse] ??= optionTiree(ref.of, adresse, opts.seed);
  });
  // Un tirage gardé, sans relance : son jet, puis son utilisation, au flux de son adresse. LDB 06 l.168
  const fluxDuTirage = new Map<AdresseDeCreation, RNG>();
  const { talents: speciesTalents } = resolveSpeciesTalentsDetail(espece, { ...opts, speciesTalentChoices }, {
    jetTombe: (adresse, rang, de) => {
      if (rang > 0) return undefined;
      const flux = fluxDeCreation(opts.seed, 'talents', adresse, rang);
      fluxDuTirage.set(adresse, flux);
      return rollDice(de, flux);
    },
    utilisationParDefaut: (adresse, libres) => tirerUn(libres, fluxDuTirage.get(adresse) ?? fluxDeCreation(opts.seed, 'specialisations', adresse)),
  }, cat);

  const suivant = levels.find((l) => l.niveau === niveau + 1)?.trappings ?? [];
  const enSus = (opts.dotationsDuNiveauSuivant ?? []).map((i) => garanti(suivant[i], i, `dotation du Niveau ${niveau + 1} de « ${opts.careerId} »`));
  const refs = resolveTrappingChoices([...dotationsDuHeros({ species: speciesId }, opts.careerId, niveau, cat), ...dotationsEchangeables(enSus, { species: speciesId }, cat)], trappingChoices ?? {}, cat).map(({ ref }) => ref);
  const fluxDesPossessions = fluxDeCreation(opts.seed, 'possessions');

  const hero = batirLeHeros({
    ...choix,
    espece,
    characteristics,
    speciesTalents: speciesTalents.map((x) => x.ref),
    variante: opts.variante && garanti(poseDeLaVariante(garanti(opts.espece, speciesId, 'espèce du modèle'), opts.variante, cat), opts.variante.facultatif, 'variante offerte'),
    dotations: resoudreLesDotations(refs, (de) => rollDice(de, fluxDesPossessions)),
    choixDeDotation: trappingChoices,
  }, {
    prendre: (etape, ...suite) => auDe(fluxDeCreation(opts.seed, etape, ...suite)),
    talentDeCarriere: (acquis) => {
      const flux = fluxDuNiveau(opts.seed, 1, 'talent');
      return talentTire(acquis, talentSlots(levels, 1, cat), [], [], (liste) => tirerUn(liste, flux), cat);
    },
    niveau,
    // LDB 07 l.124, l.137
    franchir: (hero) => { for (const l of levels.filter((x) => x.niveau < niveau)) acheverLeNiveau(hero, espece, opts.careerId, levels, l, opts.seed, cat); },
  }, cat);
  ecrireLesGrimoires(hero, cat);
  return hero;
}

/** Les octrois de naissance d'un héros : son signe astral `starId`, puis la rangée choisie de chaque option prise, chacun ses
 *  ops et l'adresse de leurs emplacements. ADE II 18 l.11 ; HEPG 19 l.23 */
export const octroisDeNaissance = (starId: string | undefined, options: readonly PriseDOption[], cat: Catalogue): { ops: readonly GameOp[]; adresse: (k: number) => AdresseDeCreation }[] => [
  { ops: entreeDe('stars', starId, cat)?.ops ?? [], adresse: adresseDeCreation.signe },
  ...options.map(({ option, rangee }) => ({ ops: rangee.ops ?? [], adresse: (k: number) => adresseDeCreation.option(option.id, k) })),
];

/** Les Traits que donne la rangée choisie des options `prises`, que l'assemblage pose au héros (`appliquerLesOptions`) et que ses choix
 *  de naissance lisent déjà. Lustria 62 l.13-33 */
export const traitsDesOptions = (prises: readonly PriseDOption[]): NonNullable<Combatant['traits']> =>
  prises.flatMap(({ rangee }) => (rangee.ops ?? []).flatMap((op) => (op.op === 'grantTrait' ? [{ id: op.trait.id }] : [])));

/** Le héros de Niveau 1 des seuls choix posés `choix`, sans aucun dé : un choix absent reste vide. #7158 ; #6127 */
export function heroDesChoix(choix: ChoixDuHeros, cat: Catalogue = catalogueDuProcessus()): Combatant {
  return batirLeHeros(choix, undefined, cat);
}

/** Le héros des choix `opts`, un choix absent pris à `source`, vide sans elle. SEUL assemblage de `createHero` et de
 *  `heroDesChoix`. */
function batirLeHeros(opts: ChoixDuHeros, source: SourceDeChoix | undefined, cat: Catalogue): Combatant {
  const sp = structuredClone(opts.espece); // #2097
  const levels = ligneDuHeros({ species: sp.id }, opts.careerId, cat);
  const level = levels.find((l) => l.niveau === 1);
  const specChoices = opts.specChoices ?? {};
  const niveau = source?.niveau ?? 1;
  if (!entreeDe('careers', opts.careerId, cat)) throw new Error(`Carrière inconnue : ${opts.careerId}`);
  for (const n of [1, niveau]) if (!levels.some((l) => l.niveau === n)) throw new Error(`Niveau ${n} absent de la carrière « ${opts.careerId} » (LDB 07 l.137).`);
  const chars = { ...opts.characteristics };

  // 3b) 5 Augmentations gratuites sur les 3 Caractéristiques de carrière (LDB 06 l.143).
  const caracs = caracteristiquesDeLEspece(sp);
  const careerCharKeys: CharKey[] = (level?.characteristics ?? []).filter((k) => caracs.includes(k));
  const alloc: Partial<Record<CharKey, number>> = opts.charAdvancesAlloc ?? autoCharAlloc(careerCharKeys);
  const charAdvances: Partial<Record<CharKey, number>> = {};
  for (const [k, n] of Object.entries(alloc) as [CharKey, number][]) {
    if (!n) continue;
    if (!caracs.includes(k)) throw new Error(`Augmentation de « ${k} » : l'espèce « ${sp.id} » n'a pas cette Caractéristique (LDB 77 l.107).`);
    charAdvances[k] = n;
    chars[k] += n; // l'Augmentation s'ajoute à la valeur initiale (LDB 06 l.147)
  }

  // 4a) Talents : Talents d'espèce + 1 Talent de carrière (LDB 06 l.219, LDB 10 l.9, Maxi respecté).
  const acquis: PorteurDeTalents = { characteristics: chars, species: sp.id, talents: [] };
  const addTalentRef = (ref: RefDesignee) => {
    acquerirTalent(acquis, ref, cat);
  };
  for (const t of opts.speciesTalents) addTalentRef(t);

  const chosenTalent = opts.careerTalent ?? source?.talentDeCarriere(acquis);
  if (chosenTalent) addTalentRef(chosenTalent);

  // Signe astral (ADE II 18), options de création (HEPG 19, HEPG 20) : effet appliqué AUX ATTRIBUTS DE DÉPART (±carac) + Talents octroyés,
  // AVANT heroSoFar (careerSkillAdditions voit un « Maître artisan » du signe) et avant les effets
  // d'acquisition des Talents.
  for (const { ops, adresse: adresseDe } of octroisDeNaissance(opts.starId, opts.options ?? [], cat)) appliquerLesOpsDeNaissance(ops, chars, caracs, (ref, k) => {
    const adresse = adresseDe(k);
    if (!source && ref.choix != null && !specChoices[adresse]) return; // ADE II 18 l.26 ; LDB 09 l.40 ; LDB 10 l.17
    addTalentRef(designer('talent', ref, specChoices[adresse], undefined, source?.prendre('specialisations', adresse), cat));
  });

  const talents: TalentInstance[] = acquis.talents ?? [];

  // 4b) Compétences de carrière : 40 Augmentations (`repartitionDeCarriere` par défaut), UNE part par
  // Compétence (LDB 06 l.219) ; un ajout de Talent est acquis sans Augmentation.
  const skills: SkillInstance[] = [];
  const heroSoFar: Combatant = { characteristics: chars, charAdvances, species: sp.id, talents, skills, traits: traitsDesOptions(opts.options ?? []) } as Combatant;
  const addSkill = (ref: RefDesignee, adv: number) => augmenterLaCompetence(skills, ref, adv, cat, sp.id);
  const carriere = competencesDeCarriere(level, heroSoFar, specChoices, cat);
  const allouees: { adresse: AdresseDeCreation; designee: RefDesignee }[] = [];
  const parDefaut = new Set<string>();
  const repartition = opts.skillAdvances ?? repartitionDeCarriere(carriere);
  for (const c of carriere) {
    const adv = c.ajout ? 0 : repartition[c.cle] ?? 0;
    const designee = c.designee ?? (source && designer('skill', c.ref, undefined, (s) => c.libre(s) && !parDefaut.has(refKey(c.ref.id, s)), source.prendre('specialisations', c.adresse), cat));
    if (!designee) continue;
    if (!c.designee) parDefaut.add(refKey(designee.id, designee.spec));
    addSkill(designee, adv);
    if (adv > 0) allouees.push({ adresse: c.adresse, designee });
  }

  // 4c) Compétences d'espèce (LDB 06 l.168) : 3 à +5, 3 à +3 ; cumul si même (id, spec) qu'une
  // Compétence de carrière, Compétence séparée sinon.
  const espece = opts.speciesSkillAdvances ?? (source ? speciesSkillDefaults(sp, source.prendre('competences-espece'), sp.naissance, cat) : { plus5: [], plus3: [] });
  const retenues = [...espece.plus5, ...espece.plus3];
  const tenues = new Set<string>();
  retenues.forEach((r, i) => {
    const designee = completerCompetenceDEspece(sp, r, retenues.filter((_, j) => j !== i), source?.prendre('competences-espece', i), cat);
    if (!designee) return;
    retenues[i] = designee;
    const cle = refKey(designee.id, designee.spec);
    if (tenues.has(cle)) throw new Error(`Compétence d'espèce « ${cle} » : déjà retenue par un autre emplacement de la liste de « ${sp.id} » (LDB 06 l.168).`);
    tenues.add(cle);
    addSkill(designee, i < espece.plus5.length ? 5 : 3);
  });
  for (const { ref, points } of opts.langues ?? []) addSkill(ref, points);
  for (const { ref, n } of opts.augmentationsDonnees ?? []) addSkill(ref, n);

  const id = opts.id ?? opts.idNeuf('hero');

  // Destin / Résilience
  const split = opts.fateSplit ?? autoFateSplit(sp.fate.extra);
  const reserves = opts.reserves ?? { fate: sp.fate.fate + split.fate, resilience: sp.fate.resilience + split.resilience };

  // Désignations des emplacements de carrière utilisés à la création (cf. careerSlots) :
  // compétences « (Au choix) » ayant reçu des augmentations + talent de carrière à choix.
  const sSlots = skillSlots(levels, 1, cat);
  const slotsDuNiveau = sSlots.filter((s) => s.niveau === 1);
  for (const { adresse, designee } of allouees) {
    const i = (level?.skills ?? []).findIndex((_, j) => adresseDeCreation.carriereCompetence(j) === adresse);
    const slot = slotsDuNiveau[i];
    if (!slot?.needsChoice) continue;
    const designation = designateSlot(heroSoFar, opts.careerId, slot, designee.id, designee.spec, sSlots, cat);
    if (!designation.ok) throw new Error(`Compétence de carrière « ${refKey(designee.id, designee.spec)} » : ${designation.reason.motif} (LDB 06 l.219).`);
  }
  if (chosenTalent) designerLeTalentDeCarriere(heroSoFar, opts.careerId, levels, 1, chosenTalent, cat);

  source?.franchir(heroSoFar);

  // LDB 10 l.711 ; ADE3 53 l.13 ; LRCC 23 l.37
  const sortsChoisis = opts.sortsChoisis ?? [];
  const ouverts = choixDeSorts(heroSoFar, [], cat).flatMap((l) => l.offerts);
  const horsListes = sortsChoisis.filter((id) => !ouverts.includes(id));
  if (horsListes.length) throw new Error(`Sorts choisis « ${horsListes.join(', ')} » : hors des listes que les Talents du héros ouvrent (LDB 10 l.711 ; LRCC 23 l.37).`);

  // 5) Possessions de Classe et de carrière (LDB 06 l.236, l.256), nées à la Taille du héros (ADE II 12 l.106 ; #4091).
  const porteur = { species: sp.id, career: opts.careerId, size: tailleDuHeros(sp, heroSoFar.talents ?? [], opts.variante, cat), talents: heroSoFar.talents };
  const { items, mentions } = doterLePorteur(opts.dotations, opts.idNeuf, contexteDeNaissanceDObjet(porteur, cat), undefined, cat);
  for (const item of items) {
    const forme = opts.apparence?.apparencesObjets?.[item.trappingId ?? ''];
    if (forme) choisirApparenceDObjet(item, forme.id, trappingDuCoeurDuCatalogue(cat), cat);
  }

  const hero = assemblerLeHeros({
    espece: sp,
    progression: opts.progression,
    career: opts.careerId,
    careerLevel: niveau,
    careerHistory: { [opts.careerId]: niveau },
    id,
    label: opts.label,
    characteristics: chars,
    charAdvances: heroSoFar.charAdvances ?? {},
    talents: heroSoFar.talents,
    skills,
    items,
    mentions,
    careerSlotChoices: heroSoFar.careerSlotChoices,
    choixDeDotation: opts.choixDeDotation,
    reserves,
    spells: sortsRetenus(heroSoFar, sortsChoisis, cat),
    // Les 5 Augmentations gratuites de la création (LDB 06 l.143) sont comptées dans charAdvances ; les PX
    // bonus des choix aléatoires (LDB 04/05) restent à dépenser.
    xp: opts.xpBonus ?? 0,
    details: opts.details,
    motivation: opts.motivation,
    apparence: opts.apparence,
    variante: opts.variante,
  }, cat);
  for (const i of opts.dotationsDuNiveauSuivant ?? []) cocherLaDotationDeRang(hero, i, cat);
  return hero;
}

/** Les réserves de départ d'un héros, par champ du héros. LDB 06 l.110 ; CRB 006 l.27 */
export interface ReservesDeDepart { fate: number; resilience?: number; fortuneDeBase?: number }

/** Un héros aux valeurs DÉJÀ résolues — ni tirage ni choix par adresse : l'entrée d'`assemblerLeHeros`. */
export interface HerosResolu {
  espece: SpeciesData;
  progression?: Combatant['progression'];
  /** Carrière actuelle, son Niveau, et le parcours qui la contient (`Combatant.careerHistory`). */
  career: string;
  careerLevel: number;
  careerHistory: Record<string, number>;
  id: string;
  label: string;
  /** Valeurs stockées : Augmentations comprises, sans les `charMod` des Talents (passifs). LDB 06 l.147 */
  characteristics: Characteristics;
  charAdvances: Partial<Record<CharKey, number>>;
  talents: TalentInstance[];
  skills: SkillInstance[];
  items: ItemInstance[];
  mentions?: Combatant['mentions'];
  careerSlotChoices?: Combatant['careerSlotChoices'];
  choixDeDotation?: Combatant['choixDeDotation'];
  reserves: ReservesDeDepart;
  /** Sorts appris en plus des Bénédictions qu'octroient les Talents (`appliquerAcquisitions`). */
  spells: readonly string[];
  /** Les Domaines sous lesquels il retient ses sorts (`Combatant.sortsParDomaine`). HEPG 35 l.27 */
  sortsParDomaine?: Combatant['sortsParDomaine'];
  xp: number;
  details?: HeroDetails;
  motivation?: Combatant['motivation'];
  apparence?: CreateHeroOptions['apparence'];
  /** Le Facultatif d'espèce du héros, déjà tiré (une Mutation porte son id). #6003 */
  variante?: TraitPose;
}

/** La Taille d'un héros de l'espèce `espece`, aux Talents `talents` et à la variante d'espèce `variante` : celle du premier Talent qui
 *  en porte une (`sizeFromTalents`), le Talent de la variante compris (`talentDeLaTaille`), sinon celle du Trait de l'espèce, sinon Moyenne. SEULE lecture, pour la
 *  dotation de la création comme pour l'assemblage. LDB 85 l.344-354 ; Lustria 67 l.45 ; #572 ; #6003 */
export function tailleDuHeros(espece: Pick<EspeceDuModele, 'traits'>, talents: readonly { talentId: string }[], variante: TraitPose | undefined, cat: Catalogue): SizeCategory {
  const deLaVariante = variante && talentDeLaTaille(variante, cat);
  return sizeFromTalents([...talents.map((t) => t.talentId), ...(deLaVariante ? [deLaVariante] : [])], (id) => tailleDuTalent(id, cat)) ?? sizeFromTraits(espece.traits) ?? 'moyenne';
}

/** Le héros des valeurs résolues `r`, sans aucun tirage : Traits d'espèce, Taille, Blessures, effets d'acquisition des
 *  Talents, Chance et Détermination, sorts, armures d'une pièce (`armuresSousLesRegles`), loadout. Une fourchette ou une Cible
 *  de mutation à tirer est refusée. #6127 */
export function assemblerLeHeros(r: HerosResolu, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const sp = r.espece;
  // Trait RACIAL de l'espèce (#572) — Ogre `{id:'ogre'}` (encombrance/consommation ×2, ADE II 12 l.106) : résolu et posé sur `Combatant.traits` (MÊME résolution
  // que le spawn de créature bestiaire, #513).
  const porteurDeTraits = { id: r.id, indice: indiceSurLeProfil((k) => caracDeProfil({ characteristics: r.characteristics, talents: r.talents }, k, cat), cat) };
  const refusDuDe = (): never => { throw new Error(`Héros « ${r.id} » : une fourchette ou une Cible de mutation resterait à tirer.`); };
  const speciesTraits = traitsDuPorteur(sp.traits ?? [], porteurDeTraits, refusDuDe);

  // La variante d'espèce : une Taille devient son Talent, tout autre Facultatif un Trait porté en direct, comme les
  // ajoutés du spawn (`liveTraits`). #6003
  const taille = r.variante && talentDeLaTaille(r.variante, cat);
  const variante = r.variante && !taille ? traitsDuPorteur([r.variante], porteurDeTraits, refusDuDe, speciesTraits) : [];
  const acquis: PorteurDeTalents = { characteristics: r.characteristics, species: sp.id, talents: r.talents };
  if (taille && !acquerirTalent(acquis, { id: taille }, cat)) throw new Error(`Variante « ${taille} » : Talent au-delà de son Maxi (LDB 10 l.18).`);
  const talents = acquis.talents ?? [];
  const traits = [...speciesTraits, ...variante];

  const size = tailleDuHeros(sp, talents, undefined, cat);

  const { fate: _destin, ...horsDestin } = r.reserves;
  const sansBlessures: Omit<Combatant, 'wounds'> = {
    id: r.id,
    label: r.label,
    camp: 'groupe',
    species: sp.id,
    career: r.career,
    groups: groupsFor({ speciesId: sp.id }, cat), // Groupes déclarés par l'espèce ; carrière, classe, culte et Traits lus en direct (`groupesDe`). LDB 21
    size,
    characteristics: r.characteristics,
    advantage: ELAN_NUL,
    conditions: [],
    weapons: [],
    armour: emptyArmour(),
    items: armuresSousLesRegles(r.items, cat),
    ...(r.mentions ? { mentions: r.mentions } : {}),
    skills: r.skills,
    talents,
    traits: traits.length ? traits : undefined,
    ...parsePsychTraits(traits, cat), // LDB 85
    ...(variante.length ? { liveTraits: variante } : {}),
    movement: sp.movement,
    fate: r.reserves.fate,
    fortune: 0,
    ...horsDestin,
    [modeleDe(r).reserves.determination]: 0,
    ...(r.progression ? { progression: r.progression } : {}),
    motivation: r.motivation,
    details: r.details,
    xp: r.xp,
    charAdvances: r.charAdvances,
    careerLevel: r.careerLevel,
    careerHistory: r.careerHistory,
    ...(r.careerSlotChoices ? { careerSlotChoices: r.careerSlotChoices } : {}),
    ...(r.choixDeDotation && Object.keys(r.choixDeDotation).length ? { choixDeDotation: r.choixDeDotation } : {}),
    ...(r.apparence ? { appearance: { ...r.apparence, species: especeDApparence(sp.id) } } : {}),
  };

  // Blessures du profil (LDB 06 l.682), effets d'acquisition des Talents (`appliquerAcquisitions`), puis
  // Chance et Détermination.
  const hero: Combatant = { ...sansBlessures, wounds: blessuresPosees(sansBlessures, undefined, undefined, cat) };
  appliquerAcquisitions(hero, cat);
  hero.fortune = fortuneMax(hero, cat);
  hero[modeleDe(hero).reserves.determination] = resolveMax(hero, cat);

  // Sorts appris, après les Bénédictions déjà octroyées par `applyTalentAcquisition`.
  for (const id of r.spells) {
    const sort = garanti(entreeDe('spells', id, cat), id, 'sort du héros');
    const sous = domainesRetenus(r, id);
    for (const domaine of sous.length ? sous : [undefined]) retenirLeSort(hero, sort, domaine, cat);
  }

  // LDB 40 l.25-31
  const permis: Combatant = { ...hero, items: hero.items?.filter((i) => !leDieuReprouveLePort(hero, i, cat)) };
  ensureDefaultLoadout(permis, cat);
  Object.assign(hero, { loadouts: permis.loadouts, activeLoadoutId: permis.activeLoadoutId });
  recomputeLoadout(hero, cat); // dérive weapons/armure/encombrement
  // LDB 85 l.245 ; #6003
  const idDeMutation = mutationsAtSpawn(variante, cat)[0]?.mutationId;
  if (idDeMutation) {
    const mutation = garanti(mutationById(idDeMutation, cat), idDeMutation, 'mutation de la variante');
    rapprocherDesMutations(hero, () => attachMutation(hero, mutation, tablesDeCiblesDe(mutation).map(refusDuDe), cat), null, cat);
  }
  return hero;
}

/** Répartition automatique des 5 Augmentations gratuites (2/2/1) sur les Caractéristiques de
 *  carrière — utilisée quand l'appelant ne fournit pas de répartition. */
function autoCharAlloc(careerChars: CharKey[]): Partial<Record<CharKey, number>> {
  const out: Partial<Record<CharKey, number>> = {};
  const parts = [2, 2, 1];
  careerChars.slice(0, 3).forEach((k, i) => {
    out[k] = parts[i] ?? 0;
  });
  return out;
}

function autoFateSplit(extra: number): { fate: number; resilience: number } {
  const fate = Math.ceil(extra / 2);
  return { fate, resilience: extra - fate };
}
