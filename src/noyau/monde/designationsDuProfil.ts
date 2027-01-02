/** Les Compétences et les Talents qu'un profil imprimé donne à son porteur : le choix du livre désigné, les avances lues sur le profil. */
import type { SkillInstance, Characteristics } from '../../engine/types';
import type { SourceDeDes } from '../../engine/dice';
import { skillCharacteristicById } from '../../engine/character';
import { competenceDuTalent, raccordees } from '../../engine/careerSlots';
import type { ChoixDeSpec, RefASpecialisation, RefDesignee } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { competencesLuesSous, poolDeSpecs, specsNommees } from '../../data/schemas/catalogue/ids';
import { groupeDuChoix } from '../../data/schemas/catalogue/marqueurs';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { SkillRef, TalentDeProfil, TalentRef } from '../../data/schemas/catalogue/refFormatLivre';
import type { SkillRefDesignee } from '../../data/schemas/defs-scenes/communs';
import { t } from '../../i18n';

/** Une `SkillInstance` (id + spec) depuis l'`id` STABLE (pour la Caractéristique) + valeur de Test
 *  IMPRIMÉE. Carac résolue par id (`skillCharacteristicById`, ≠ re-lookup par libellé — multilangue-safe). */
function skillInstance(skillId: string, spec: string | undefined, value: number, printedChars: Characteristics, cat: Catalogue): SkillInstance {
  const ch = skillCharacteristicById(skillId, cat);
  return { id: skillId, spec, characteristic: ch, advances: Math.max(0, value - printedChars[ch]) };
}

/**
 * DÉSIGNATION au spawn de la spécialisation que la Compétence ou le Talent `ref` d'un statbloc laisse à choisir (`choix`) :
 * un dé du flux `cle` de `des` parmi les ids
 * que la donnée BORNE (`choix: [ids]`), sinon parmi le POOL de l'entrée (`poolDeSpecs`), que `raccord` réduit.
 * L'instance qui en sort est CONCRÈTE : aucun emplacement non désigné ne survit au spawn.
 * `LDB 09 l.40`, `LDB 09 l.44` ; AGENTS.md règle 7 (le RAW confie ce choix au MJ, il n'y a pas de MJ).
 * Pool VIDE = arrêt : il n'y a rien à désigner, et rien à inventer. Un groupe (`choix: { groupe }`), dont le lieu ou
 * l'auteur désigne le membre (`specialisees`), ne se tire pas : l'instance garde sa Compétence sans spécialisation. LDB 08 l.140
 */
function designateSpec(ds: 'skills' | 'talents', ref: { id: string; choix: Exclude<ChoixDeSpec, 'toutes'> }, cle: string, des: SourceDeDes, cat: Catalogue, raccord: (offertes: RefDesignee[]) => RefDesignee[] = (offertes) => offertes): string | undefined {
  if (groupeDuChoix(ref) !== undefined) return undefined;
  const offertes = Array.isArray(ref.choix) && ref.choix.length ? ref.choix : poolDeSpecs(entreeDe(ds, ref.id, cat)!, cat);
  if (!offertes.length) throw new Error(`spawn : « ${ref.id} » (${ds}) n'offre aucune spécialisation à désigner (réf à choix).`);
  const pool = raccord(offertes.map((spec) => ({ id: ref.id, spec }))).map((r) => r.spec!);
  return des(cle).parmi(pool, t('pnj.de.specialisation', { competence: refLabel(ds, { id: ref.id }, undefined, cat) }))!;
}

/** Compétences du BESTIAIRE — refs structurées `SkillRef` (id + valeur de Test imprimée), chacune DÉSIGNÉE : un `choix`
 *  tiré (`designateSpec`), « toutes » déployée sur le pool. Réf. inconnue du catalogue ignorée (rien d'inventé). `seed` =
 *  la clé de flux du porteur dans `des` (deux projections du même pion désignent la même spécialisation). */
export function competencesDesignees(list: readonly SkillRef[] | undefined, seed: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): SkillRefDesignee[] {
  return competencesLuesSous(list ?? [], cat).flatMap((ref, i) => {
    const sk = entreeDe('skills', ref.id, cat);
    if (!sk) return [];
    if (ref.choix === 'toutes') return poolDeSpecs(sk, cat).map((spec) => ({ id: sk.id, spec, value: ref.value }));
    const spec = ref.choix != null ? designateSpec('skills', { id: sk.id, choix: ref.choix }, `${seed}:${sk.id}:${i}`, des, cat) : ref.spec;
    return [{ id: sk.id, ...(spec === undefined ? {} : { spec }), value: ref.value }];
  });
}

/** Les Talents `list` d'un profil imprimé, chacun DÉSIGNÉ comme une Compétence (`competencesDesignees`) : un `choix` tiré
 *  parmi les spécialisations dont la Compétence des Tests du Talent (`competenceDuTalent`) est l'une des Compétences
 *  désignées `competences` du porteur, s'il en est (« Maître artisan » au métier qu'il exerce). Talent hors du catalogue
 *  écarté. LDB 09 l.40 ; #1621 */
export function talentsDesignes(list: readonly TalentDeProfil[], competences: readonly RefDesignee[], seed: string, des: SourceDeDes, cat: Catalogue): TalentRef[] {
  return list.flatMap(({ choix, ...ref }, i): TalentRef[] => {
    const def = entreeDe('talents', ref.id, cat);
    if (choix === undefined || !def) return [ref];
    if (choix === 'toutes') return poolDeSpecs(def, cat).map((spec) => ({ ...ref, spec }));
    const spec = designateSpec('talents', { id: ref.id, choix }, `${seed}:talent:${ref.id}:${i}`, des, cat, (offertes) => raccordees(offertes, (r) => competenceDuTalent(r, cat), competences));
    return [spec === undefined ? ref : { ...ref, spec }];
  });
}

/** `list`, chaque Compétence ou Talent au choix à la Spécialisation que `designees` lui donne, si son choix l'admet. LDB 09 l.44 */
export const specialisees = <T extends RefASpecialisation>(dataset: 'skills' | 'talents', list: readonly T[] | undefined, designees: readonly RefDesignee[], cat: Catalogue): readonly T[] | undefined =>
  list?.map((ref) => {
    const { choix, ...reste } = ref;
    const spec = designees.find((d) => d.id === ref.id && d.spec !== undefined && (choix === true || specsNommees(dataset, ref, cat)?.includes(d.spec)))?.spec;
    return spec === undefined ? ref : { ...reste, spec } as T;
  });

/** Les Compétences désignées de `list` (`competencesDesignees`), leurs avances lues sur le profil imprimé.
 *  Compétences d'un statbloc au FORMAT LIVRE (« Langue (Magick) 63 », « Focalisation 65 ») : la
 *  valeur imprimée est la valeur de TEST FINALE (présentation des statblocs de PNJ — ex. Eusapia
 *  Balacañon, MSR Compagnon p.48) → avances = valeur − Caractéristique de la Compétence (inverse
 *  de LDB 09 : Test = Caractéristique + avances). Les avances se calculent sur le profil IMPRIMÉ —
 *  un profil retouché ensuite (carac. aléatoires LDB 77 l.107, Taille) garde les mêmes avances.
 *  Entrée sans valeur chiffrée : ignorée (rien d'inventé). Réf STRUCTURÉE `SkillRef` (id stable +
 *  valeur imprimée), jamais un parsing de chaînes. */
export function skillsFromBook(list: readonly SkillRef[] | undefined, printedChars: Characteristics, seed: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): SkillInstance[] {
  return competencesDesignees(list, seed, des, cat).map((ref) => skillInstance(ref.id, ref.spec, ref.value, printedChars, cat));
}
