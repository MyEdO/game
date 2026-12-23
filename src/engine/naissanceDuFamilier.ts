/**
 * Naissance d'un familier animal en Personnage, une fois lié : les Caractéristiques de son espèce, ses Compétences, ses
 * Talents et ses réserves de départ, écrits sur sa Possession de nature `bete`. ADE3 68 l.5-41 ; #7465
 */
import type { Combatant, SkillInstance } from './types';
import { parseRefKey, refKey } from './careerSlots';
import {
  augmenterLaCompetence, poolDuJoker, rollCharacteristics, skillCharacteristicById, speciesSkillDefaults, variationDEspece, type QuotasDEspece,
} from './character';
import type { RNG } from './dice';
import { estNeeEnPersonnage, profilDeLaBete, type Possession } from './possession';
import { sizeFromTraits, type SizeCategory } from './size';
import { isOptionalNote } from './statEntry';
import { fortuneMax, resolveMax } from './talentEffects';
import { memeSpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { careersForSpecies } from '../data/schemas/catalogue/carrieresAleatoires';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';

type Bete = Possession & { nature: 'bete' };
type Espece = EntreeDuDataset<'species'>;
type Emplacement = Espece['skills'][number] | Espece['talents'][number];

/** Compétences de départ d'un familier animal, à +5 et à +3. ADE3 68 l.41 */
const QUOTAS_DU_FAMILIER: QuotasDEspece = { plus5: 2, plus3: 2 };
/** Talents de départ d'un familier animal. ADE3 68 l.41 */
const TALENTS_DU_FAMILIER = 2;

/** Les choix du joueur à la naissance d'un familier : ses Compétences à +5 et à +3, ses Talents, et sa Taille parmi celle
 *  de son profil et ses Tailles facultatives (absente : celle de son profil). ADE3 68 l.33-41 */
export interface ChoixDeNaissance {
  plus5: RefDesignee[];
  plus3: RefDesignee[];
  talents: RefDesignee[];
  taille?: SizeCategory;
}

/** Les choix proposés à la naissance d'un familier de l'espèce `espece` : les Compétences de sa liste à la meilleure
 *  Caractéristique moyenne d'abord (`speciesSkillDefaults`), puis les premiers Talents de sa liste (ordre maison). ADE3 68 l.41 */
export function choixParDefaut(espece: Espece, cat: Catalogue = catalogueDuProcessus()): ChoixDeNaissance {
  const moyenne = (a: Emplacement): number => {
    const base = 'id' in a ? espece.baseChar[skillCharacteristicById(a.id, cat, espece.id)] : null;
    if (base === null) return 0;
    const { des, fixe } = variationDEspece(base, '4e');
    return des * 5.5 + fixe;
  };
  const skills = [...espece.skills].sort((a, b) => moyenne(b) - moyenne(a));
  return {
    ...speciesSkillDefaults({ ...espece, skills }, undefined, QUOTAS_DU_FAMILIER, cat),
    talents: espece.talents.flatMap((t) => ('id' in t && t.choix == null ? [{ id: t.id, ...(t.spec ? { spec: t.spec } : {}) }] : [])).slice(0, TALENTS_DU_FAMILIER),
  };
}

/** Les désignations qu'offre l'emplacement `a` : lui seul, ou une par spécialisation de son pool. */
const refsDe = (quoi: 'skill' | 'talent', a: Emplacement, cat: Catalogue): RefDesignee[] =>
  !('id' in a) ? [] : a.choix == null ? [{ id: a.id, ...(a.spec ? { spec: a.spec } : {}) }] : poolDuJoker(quoi, a, cat).map((spec) => ({ id: a.id, spec }));

/** Refuse les `choisis` de `quoi` dont le nombre n'est pas `nombre`, dont l'un n'est offert par aucun emplacement
 *  d'`offerts`, ou dont deux tiennent le même emplacement. ADE3 68 l.41 */
function exigerLesChoix(quoi: 'skill' | 'talent', choisis: readonly RefDesignee[], nombre: number, offerts: readonly Emplacement[], cat: Catalogue): void {
  if (choisis.length !== nombre) throw new Error(`Naissance du familier : ${choisis.length} choix de « ${quoi} », ${nombre} attendus (ADE3 68 l.41).`);
  const tenus = choisis.map((r) => offerts.findIndex((o) => refsDe(quoi, o, cat).some((x) => x.id === r.id && memeSpecialisation(x.spec, r.spec))));
  const fautif = choisis.find((_, i) => tenus[i] < 0 || tenus.indexOf(tenus[i]) !== i);
  if (fautif) throw new Error(`Naissance du familier : « ${refKey(fautif.id, fautif.spec)} » n'est pas offert, ou l'est déjà pris (ADE3 68 l.41).`);
}

/** L'espèce de naissance de la bête `bete` et sa fiche du bestiaire. Refuse une bête qui n'en a pas. ADE3 68 l.5 */
function naissanceDe(bete: Bete, cat: Catalogue): { fiche: EntreeDuDataset<'creatures'>; espece: Espece } {
  const fiche = 'id' in bete.ref ? entreeDe('creatures', bete.ref.id, cat) : undefined;
  const espece = entreeDe('species', fiche?.especeDeNaissance?.id, cat);
  if (!fiche || !espece) throw new Error(`Naissance du familier : « ${bete.uid} » n'a pas d'espèce de naissance (ADE3 68 l.5).`);
  return { fiche, espece };
}

/** Les choix proposés à la naissance de la bête `bete` (`choixParDefaut` de son espèce). ADE3 68 l.41 */
export const choixProposes = (bete: Bete, cat: Catalogue = catalogueDuProcessus()): ChoixDeNaissance => choixParDefaut(naissanceDe(bete, cat).espece, cat);

/** Les Tailles qu'offre la fiche `fiche` à une bête de Taille `profil` : la sienne, puis ses facultatives. ADE3 68 l.33-37 */
const taillesOffertes = (fiche: EntreeDuDataset<'creatures'>, profil: SizeCategory): SizeCategory[] => [...new Set([
  profil, ...fiche.optionals.flatMap((o) => (isOptionalNote(o) ? [] : sizeFromTraits([o]) ?? [])),
])];

/** Les emplacements de la naissance, dans l'ordre où le joueur les choisit. ADE3 68 l.33-41 */
const EMPLACEMENTS = [
  ...Array<'plus5'>(QUOTAS_DU_FAMILIER.plus5).fill('plus5'), ...Array<'plus3'>(QUOTAS_DU_FAMILIER.plus3).fill('plus3'),
  ...Array<'talents'>(TALENTS_DU_FAMILIER).fill('talents'), 'taille',
] as const;

/** L'emplacement suivant de la naissance de `bete`, les `pris` déjà choisis dans l'ordre (clés `refKey`, ou Taille) : ses
 *  options, celles des emplacements tenus retirées, et celle que `choixParDefaut` propose. `null` : plus rien à choisir, une
 *  Taille unique ne se choisit pas. ADE3 68 l.33-41 */
export function emplacementDeNaissance(bete: Bete, pris: readonly string[], cat: Catalogue = catalogueDuProcessus()):
  { emplacement: (typeof EMPLACEMENTS)[number]; options: string[]; defaut: string } | null {
  const { fiche, espece } = naissanceDe(bete, cat);
  const emplacement = EMPLACEMENTS[pris.length];
  if (emplacement === undefined) return null;
  if (emplacement === 'taille') {
    const options = taillesOffertes(fiche, profilDeLaBete(bete, cat).size);
    return options.length > 1 ? { emplacement, options, defaut: options[0] } : null;
  }
  const quoi = emplacement === 'talents' ? 'talent' : 'skill';
  const cle = (r: RefDesignee) => refKey(r.id, r.spec);
  const tenus = pris.filter((_, i) => (EMPLACEMENTS[i] === 'talents') === (quoi === 'talent'));
  const options = (quoi === 'talent' ? espece.talents : espece.skills).map((a) => refsDe(quoi, a, cat).map(cle))
    .filter((cles) => !cles.some((k) => tenus.includes(k))).flat();
  const { plus5, plus3, talents } = choixParDefaut(espece, cat);
  const proposes = (quoi === 'talent' ? talents : [...plus5, ...plus3]).map(cle);
  const libre = [proposes[tenus.length], ...proposes].find((k) => options.includes(k));
  return { emplacement, options, defaut: libre ?? options[0] };
}

/** Les choix de naissance que composent les `pris` (`emplacementDeNaissance`). ADE3 68 l.33-41 */
export function choixDesEmplacements(pris: readonly string[]): ChoixDeNaissance {
  const de = (emplacement: (typeof EMPLACEMENTS)[number]) => pris.filter((_, i) => EMPLACEMENTS[i] === emplacement);
  const [taille] = de('taille');
  return {
    plus5: de('plus5').map(parseRefKey), plus3: de('plus3').map(parseRefKey), talents: de('talents').map(parseRefKey),
    ...(taille !== undefined ? { taille: taille as SizeCategory } : {}),
  };
}

/** La bête `bete` née en Personnage sous l'espèce de sa fiche (`especeDeNaissance`), aux `choix` du joueur, tirée sur
 *  `rng` : Caractéristiques figées (`charsRolled`), sans le tirage de ses Traits appris (`valeursDesTraitsAppris`) que le
 *  tableau de l'espèce remplace, Compétences, Talents, Destin, Résilience et leurs réserves pleines. Sa progression est
 *  celle de la 4e (`cleDeProgression`, `progression` absente), l'édition de sa carrière, quel que soit son maître (maison). Elle entre au
 *  Niveau 1 de la seule carrière ouverte à son espèce (`careersForSpecies`). Refuse une bête sans espèce de naissance ou
 *  déjà née, une espèce sans carrière unique, et tout choix que l'espèce n'offre pas. PURE. ADE3 68 l.5-41 ; ADE3 72 */
export function naitreEnPersonnage(bete: Bete, choix: ChoixDeNaissance, rng: RNG, cat: Catalogue = catalogueDuProcessus()): Bete {
  if (estNeeEnPersonnage(bete)) throw new Error(`Naissance du familier : « ${bete.uid} » est déjà un Personnage (ADE3 68 l.5).`);
  const { fiche, espece } = naissanceDe(bete, cat);
  exigerLesChoix('skill', [...choix.plus5, ...choix.plus3], QUOTAS_DU_FAMILIER.plus5 + QUOTAS_DU_FAMILIER.plus3, espece.skills, cat);
  if (choix.plus5.length !== QUOTAS_DU_FAMILIER.plus5) throw new Error(`Naissance du familier : ${choix.plus5.length} Compétences à +5, ${QUOTAS_DU_FAMILIER.plus5} attendues (ADE3 68 l.41).`);
  exigerLesChoix('talent', choix.talents, TALENTS_DU_FAMILIER, espece.talents, cat);
  const profil = profilDeLaBete(bete, cat);
  const size = choix.taille ?? profil.size;
  if (!taillesOffertes(fiche, profil.size).includes(size))
    throw new Error(`Naissance du familier : la Taille « ${size} » n'est pas offerte à « ${fiche.id} » (ADE3 68 l.33-37).`);

  const carrieres = careersForSpecies(espece, false, cat);
  if (carrieres.length !== 1) throw new Error(`Naissance du familier : ${carrieres.length} carrières ouvertes à « ${espece.id} », une attendue (ADE3 72).`);

  const charsRolled = rollCharacteristics(espece, rng, '4e');
  const skills: SkillInstance[] = [];
  for (const r of choix.plus5) augmenterLaCompetence(skills, r, 5, cat, espece.id);
  for (const r of choix.plus3) augmenterLaCompetence(skills, r, 3, cat, espece.id);
  const corps = {
    ...structuredClone(bete.corps),
    species: espece.id,
    size,
    followsCharacterRules: true,
    charAdvances: {},
    skills,
    talents: choix.talents.map(({ id, spec }) => ({ talentId: id, ...(spec ? { spec } : {}), times: 1 })),
    career: carrieres[0].id,
    careerLevel: 1,
    xp: 0,
    fate: espece.fate.fate,
    resilience: espece.fate.resilience,
  } satisfies Bete['corps'];
  const porteur = { ...corps, id: bete.uid, characteristics: charsRolled, conditions: [] } as unknown as Combatant;

  const valeurs = Object.entries(bete.valeursDesTraitsAppris ?? {}).filter(([id]) => !entreeDe('traits', id, cat)?.bonusDeCaracteristiqueAppris);
  const { valeursDesTraitsAppris: _tirage, ...reste } = bete;
  return {
    ...reste,
    charsRolled,
    ...(valeurs.length ? { valeursDesTraitsAppris: Object.fromEntries(valeurs) } : {}),
    corps: { ...corps, fortune: fortuneMax(porteur, cat), resolve: resolveMax(porteur, cat) },
  };
}
