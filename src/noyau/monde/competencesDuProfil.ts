/** Les Compétences qu'un profil imprimé donne à son porteur : le choix du livre désigné, les avances lues sur le profil. */
import type { SkillInstance, Characteristics } from '../../engine/types';
import type { SourceDeDes } from '../../engine/dice';
import { skillCharacteristicById } from '../../engine/character';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { competencesLuesSous, poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import type { SkillRef } from '../../data/schemas/catalogue/refFormatLivre';
import type { SkillRefDesignee } from '../../data/schemas/defs-scenes/communs';
import { t } from '../../i18n';

/** Une `SkillInstance` (id + spec) depuis l'`id` STABLE (pour la Caractéristique) + valeur de Test
 *  IMPRIMÉE. Carac résolue par id (`skillCharacteristicById`, ≠ re-lookup par libellé — multilangue-safe). */
function skillInstance(skillId: string, spec: string | undefined, value: number, printedChars: Characteristics, cat: Catalogue): SkillInstance {
  const ch = skillCharacteristicById(skillId, cat);
  return { id: skillId, spec, characteristic: ch, advances: Math.max(0, value - printedChars[ch]) };
}

/**
 * DÉSIGNATION au spawn de la spécialisation qu'un statbloc laisse à choisir (`SkillRef.choix`) :
 * un dé du flux `cle` de `des` parmi les ids
 * que la donnée BORNE (`choix: [ids]`), sinon parmi le POOL de la Compétence (`poolDeSpecs`).
 * L'instance qui en sort est CONCRÈTE : aucun emplacement non désigné ne survit au spawn.
 * `LDB 09 l.40`, `LDB 09 l.44` ; AGENTS.md règle 7 (le RAW confie ce choix au MJ, il n'y a pas de MJ).
 * Pool VIDE = arrêt : il n'y a rien à désigner, et rien à inventer.
 */
function designateSpec(sk: EntreeDuDataset<'skills'>, choix: true | string[], cle: string, des: SourceDeDes, cat: Catalogue): string {
  const pool = Array.isArray(choix) && choix.length ? choix : poolDeSpecs(sk, cat);
  if (!pool.length) throw new Error(`spawn : la Compétence « ${sk.id} » n'offre aucune spécialisation à désigner (réf à choix).`);
  return des(cle).parmi(pool, t('pnj.de.specialisation', { competence: refLabel('skills', { id: sk.id }, undefined, cat) }))!;
}

/** Compétences du BESTIAIRE — refs structurées `SkillRef` (id + valeur de Test imprimée), chacune DÉSIGNÉE : un `choix`
 *  tiré (`designateSpec`), « toutes » déployée sur le pool. Réf. inconnue du catalogue ignorée (rien d'inventé). `seed` =
 *  la clé de flux du porteur dans `des` (deux projections du même pion désignent la même spécialisation). */
export function competencesDesignees(list: readonly SkillRef[] | undefined, seed: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): SkillRefDesignee[] {
  return competencesLuesSous(list ?? [], cat).flatMap((ref, i) => {
    const sk = entreeDe('skills', ref.id, cat);
    if (!sk) return [];
    if (ref.choix === 'toutes') return poolDeSpecs(sk, cat).map((spec) => ({ id: sk.id, spec, value: ref.value }));
    const spec = ref.choix != null ? designateSpec(sk, ref.choix, `${seed}:${sk.id}:${i}`, des, cat) : ref.spec;
    return [{ id: sk.id, ...(spec === undefined ? {} : { spec }), value: ref.value }];
  });
}

/** `list`, chaque Compétence au choix à la Spécialisation que `designees` lui donne, si son choix l'admet. LDB 09 l.44 */
export const specialisees = (list: readonly SkillRef[] | undefined, designees: readonly RefDesignee[] = []): readonly SkillRef[] | undefined =>
  list?.map((ref) => {
    const { choix } = ref;
    const spec = designees.find((d) => d.id === ref.id && d.spec !== undefined && (choix === true || (Array.isArray(choix) && choix.includes(d.spec))))?.spec;
    return spec === undefined ? ref : { id: ref.id, spec, value: ref.value };
  });

/** Les Compétences désignées de `list` (`competencesDesignees`), leurs avances lues sur le profil imprimé.
 *  Compétences d'un statbloc au FORMAT LIVRE (« Langue (Magick) 63 », « Focalisation 65 ») : la
 *  valeur imprimée est la valeur de TEST FINALE (présentation des statblocs de PNJ — ex. Eusapia
 *  Balacañon, MSR Compagnon p.48) → avances = valeur − Caractéristique de la Compétence (inverse
 *  de LDB 09 : Test = Caractéristique + avances). Les avances se calculent sur le profil IMPRIMÉ —
 *  un profil retouché ensuite (carac. aléatoires LDB 77 l.109, Taille) garde les mêmes avances.
 *  Entrée sans valeur chiffrée : ignorée (rien d'inventé). Réf STRUCTURÉE `SkillRef` (id stable +
 *  valeur imprimée), jamais un parsing de chaînes. */
export function skillsFromBook(list: readonly SkillRef[] | undefined, printedChars: Characteristics, seed: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): SkillInstance[] {
  return competencesDesignees(list, seed, des, cat).map((ref) => skillInstance(ref.id, ref.spec, ref.value, printedChars, cat));
}
