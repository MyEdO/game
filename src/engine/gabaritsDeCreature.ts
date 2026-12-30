/**
 * GABARITS DE CRÉATURE (MyEdO/game#6005) : le dépliage des gabarits qu'applique une entité (`SceneEntity.combat.gabarits`)
 * dans les canaux de l'auteur au spawn (`SpawnExtras`) — Augmentations de Caractéristiques, Compétences, Talents, Traits
 * retirés (note « swap »), dotations (inventaire d'auteur), quotas de sorts (`QuotasDeSorts`). Chaque emplacement à choix
 * se désigne par `choix` ; un emplacement non désigné est une faute (`refusDesGabarits`), jamais un défaut silencieux.
 * Options prises, Traits ajoutés, Mouvement et sorts connus : MyEdO/game#6016.
 * CRB 113 ; TT 03 l.365-487 ; TT 10 l.95-227
 */
import type { CharKey, Characteristics } from './types';
import { skillCharacteristicById } from './character';
import { t } from '../i18n';
import type { QuotasDeSorts } from './sortsDuPnj';
import type { HungerState } from './provisions';
import {
  emplacementsDeDotation,
  emplacementTranche,
  resolveTrappingChoices,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type PorteurDArme,
} from './trappingChoices';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs, specsLuesSous } from '../data/schemas/catalogue/ids';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { memeSpecialisation, refCouvre } from '../data/schemas/grammaire/ref';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { matiereDArmureSchema } from '../data/schemas/grammaire/valeurs/armure';
import type { SkillRef, TalentRef } from '../data/schemas/catalogue/refFormatLivre';
import type { ChoixDeGabarit, GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import type { InventaireDAuteur, ObjetsLibres } from '../data/schemas/defs-scenes/scene';
import { SIZE_ORDER } from './size';
import { nomDuCorps } from './nom';
import { traitLisible } from './traits/dispatch';
import { domaineOuvertAuxGroupes, groupsFor } from './groups';
import { tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import { designationDuTrait, type OptionalSwap } from './statEntry';
import { CLES_DE_VALEUR_DU_TRAIT, type TraitPose } from '../data/schemas/grammaire/reference';

type Gabarit = EntreeDuDataset<'creatureTemplates'>;
/** Une désignation concrète : un id, et sa spécialisation. */
type Designation = { id: string; spec?: string };
/** Un emplacement d'avancement d'un gabarit : désignation, spécialisation au choix, ou « n parmi ». */
type Emplacement = { id: string; spec?: string; choix?: true | string[] | 'toutes'; times?: number } | { pick: number; of: readonly Emplacement[] };

/** Les spécialisations que l'emplacement `e` admet, lues sous le cœur de la partie (`specsLuesSous`), `undefined` s'il
 *  n'en vise aucune ; un Domaine laissé au choix, aux seuls membres de `groupes` qui le pratiquent
 *  (`domaineOuvertAuxGroupes`). TT 03 l.465 ; TT 11 l.25-57 */
function specsAdmises(e: { id: string; spec?: string; choix?: true | string[] | 'toutes' }, ds: 'skills' | 'talents', cat: Catalogue, groupes?: readonly string[]): readonly (string | undefined)[] {
  const entree = entreeDe(ds, e.id, cat);
  if (e.choix === undefined) return specsLuesSous(entree, [e.spec], cat);
  const specs = Array.isArray(e.choix) ? specsLuesSous(entree, e.choix, cat) : entree ? poolDeSpecs(entree, cat) : [];
  return groupes && (entree?.specsSource === 'arcaneDomains' || entree?.specsSource === 'winds') ? specs.filter((s) => domaineOuvertAuxGroupes(s, groupes, cat)) : specs;
}

/** `a` et `b` désignent-elles la même instance (`memeSpecialisation`) ? */
const meme = (a: Designation, b: Designation): boolean => a.id === b.id && memeSpecialisation(a.spec, b.spec);

/** Les désignations concrètes de l'emplacement `e` d'un porteur des Groupes `groupes` sous les choix `retenus`, ou la faute qui le laisse ouvert. */
function designer(e: Emplacement, retenus: readonly Designation[], ds: 'skills' | 'talents', cat: Catalogue, groupes?: readonly string[]): { designations: (Designation & { times?: number })[] } | { faute: string } {
  if ('pick' in e) {
    const options = e.of.flatMap((o) => ('pick' in o ? [] : [o]));
    const pris = retenus.filter((r) => options.some((o) => o.id === r.id && specsAdmises(o, ds, cat, groupes).some((spec) => memeSpecialisation(spec, r.spec))));
    if (pris.length !== e.pick || pris.some((r, i) => pris.findIndex((x) => meme(x, r)) !== i)) return { faute: t('gabarits.refus.parmi', { n: e.pick, options: options.map((o) => (o.spec ? `${o.id} (${o.spec})` : o.id)).join(', '), retenus: pris.length }) };
    return { designations: pris.map((r) => ({ ...r, ...(options.find((o) => o.id === r.id)?.times ? { times: options.find((o) => o.id === r.id)!.times } : {}) })) };
  }
  if (e.choix === 'toutes') return { designations: specsAdmises(e, ds, cat, groupes).map((spec) => ({ id: e.id, spec })) };
  if (e.choix === undefined) {
    const [spec] = specsAdmises(e, ds, cat);
    return { designations: [{ id: e.id, ...(spec ? { spec } : {}), ...(e.times ? { times: e.times } : {}) }] };
  }
  const admises = specsAdmises(e, ds, cat, groupes);
  const r = retenus.find((x) => x.id === e.id && admises.includes(x.spec));
  return r ? { designations: [{ id: r.id, spec: r.spec, ...(e.times ? { times: e.times } : {}) }] } : { faute: t('gabarits.refus.specialisation', { id: e.id, specs: admises.join(', ') }) };
}

/** Les options du gabarit `def` que l'auteur prend (`choix.options`), dans l'ordre du gabarit. TT 03 l.425, l.443 */
const optionsPrises = (gabarit: Gabarit, g: GabaritApplique) => (gabarit.options ?? []).filter((o) => g.choix?.options?.includes(o.id));

/** Les montures que donnent les options prises des gabarits `gabarits`, chacune avec l'id du gabarit qui la donne.
 *  TT 03 l.343 */
const lesMontures = (gabarits: readonly GabaritApplique[], cat: Catalogue) => gabarits.flatMap((g) => {
  const gabarit = entreeDe('creatureTemplates', g.id, cat);
  return gabarit ? optionsPrises(gabarit, g).flatMap((o) => (o.monture === undefined ? [] : [{ gabarit: g.id, monture: o.monture.id }])) : [];
});

/** Les Talents du gabarit `def` appliqué par `g` : les siens, puis ceux de ses options prises. TT 11 l.57 ; TOS 17 l.107-119 */
const talentsDe = (gabarit: Gabarit, g: GabaritApplique) => [...gabarit.talents ?? [], ...optionsPrises(gabarit, g).flatMap((o) => o.talents ?? [])];

/** Les groupes de Compétences du gabarit `def` appliqué par `g` : les siens, puis ceux de ses options prises. */
const competencesDe = (gabarit: Gabarit, g: GabaritApplique) => [...gabarit.skills ?? [], ...optionsPrises(gabarit, g).flatMap((o) => o.skills ?? [])];

/** Les Traits que pose le gabarit `def` appliqué par `g` : les siens, puis ceux de ses options prises. TNP 06 l.17 */
const traitsPosesPar = (gabarit: Gabarit, g: GabaritApplique): TraitPose[] => [...gabarit.ajouteTraits ?? [], ...optionsPrises(gabarit, g).flatMap((o) => o.ajouteTraits ?? [])];

/** Le nom de l'option `o` d'un gabarit : sa monture, ses objets, ses Traits, ses Compétences à leur bonus, puis ses Talents. TT 03 l.425, l.443, l.537-565 ;
 *  MyEdO/game#6016 */
export function libelleDeLOption(o: NonNullable<Gabarit['options']>[number], cat: Catalogue): string {
  const bete = entreeDe('creatures', o.monture?.id, cat);
  const monture = o.monture === undefined ? [] : [bete ? nomDuCorps(bete) : o.monture.id];
  const objets = (o.dotations ?? []).flatMap((d) => ('id' in d && typeof d.id === 'string' ? [entreeDe('trappings', d.id, cat)?.label ?? d.id] : []));
  const traits = (o.ajouteTraits ?? []).map((x) => `${traitLisible(x, undefined, cat)}${x.matiere ? ` (${libelleDeValeur(matiereDArmureSchema, x.matiere)})` : ''}`);
  const competences = (o.skills ?? []).flatMap(({ plus, emplacements }) => emplacements.flatMap((e) =>
    ('id' in e ? [`${refLabel('skills', { id: e.id, spec: e.spec }, undefined, cat)} +${plus}`] : [])));
  const talents = (o.talents ?? []).flatMap((x) => ('id' in x ? [refLabel('talents', x, undefined, cat)] : []));
  return [...monture, ...objets, ...traits, ...competences, ...talents].join(', ');
}

/** Le gabarit `id` du catalogue ; lève s'il en est absent. */
const gabaritDe = (id: string, cat: Catalogue): Gabarit => {
  const def = entreeDe('creatureTemplates', id, cat);
  if (!def) throw new Error(`gabarit de créature « ${id} » hors du catalogue (#6005)`);
  return def;
};

/** Un choix ouvert d'un gabarit : la Compétence (`skills`) ou le Talent (`talents`) que l'auteur retient, au rang
 *  `rang` de sa liste de désignations (`ChoixDeGabarit`), parmi `options`. */
export interface ChoixOuvertDeGabarit { sorte: 'skills' | 'talents'; rang: number; options: Designation[] }

/** Les choix ouverts des emplacements `emplacements` de la sorte `sorte` : un par emplacement à spécialisation au choix,
 *  `pick` pour un « n parmi ». */
function choixOuverts(emplacements: readonly Emplacement[], sorte: ChoixOuvertDeGabarit['sorte'], cat: Catalogue, groupes?: readonly string[]): ChoixOuvertDeGabarit[] {
  const designations = (o: Exclude<Emplacement, { pick: number }>): Designation[] =>
    specsAdmises(o, sorte, cat, groupes).map((spec) => ({ id: o.id, ...(spec ? { spec } : {}) }));
  return emplacements.flatMap((e) => {
    if ('pick' in e) {
      const options = e.of.flatMap((o) => ('pick' in o ? [] : designations(o))).filter((d, i, toutes) => toutes.findIndex((x) => meme(x, d)) === i);
      return Array.from({ length: e.pick }, () => options);
    }
    return e.choix === undefined || e.choix === 'toutes' ? [] : [designations(e)];
  }).map((options, rang) => ({ sorte, rang, options }));
}

/** Les choix ouverts du gabarit `id` pour un porteur des Groupes `groupes`, tous sans eux : ses Compétences, puis ses
 *  Talents (`choixOuverts`). */
export function choixOuvertsDuGabarit(id: string, cat: Catalogue, groupes?: readonly string[]): ChoixOuvertDeGabarit[] {
  const def = gabaritDe(id, cat);
  return [
    ...choixOuverts((def.skills ?? []).flatMap((c) => c.emplacements) as Emplacement[], 'skills', cat, groupes),
    ...choixOuverts((def.talents ?? []) as Emplacement[], 'talents', cat, groupes),
  ];
}

/** Les choix du gabarit `id` pour le porteur `porteur`, chacun à sa première option : la k-ième d'un « n parmi » au
 *  k-ième rang, chaque emplacement de dotation à sa première valeur (`valeursDeLEmplacement`) qui le tranche
 *  (`emplacementTranche`) : une branche sans arme à la taille du porteur passe. ADE II 2 l.651 ; MyEdO/game#6016 */
export function choixParDefautDuGabarit(id: string, porteur: PorteurDArme, cat: Catalogue): ChoixDeGabarit {
  const ouverts = choixOuvertsDuGabarit(id, cat, porteur.groups);
  const premieres = (sorte: ChoixOuvertDeGabarit['sorte']) => {
    const deLaSorte = ouverts.filter((o) => o.sorte === sorte);
    return deLaSorte.flatMap((o, i) => o.options[deLaSorte.slice(0, i).filter((p) => p.options === o.options).length] ?? o.options.slice(0, 1));
  };
  const competences = premieres('skills');
  const talents = premieres('talents');
  const dotations: ChoixDeDotation = {};
  const emplacements = emplacementsDeDotation(gabaritDe(id, cat).dotations ?? [], cat);
  for (const e of emplacements) {
    const v = valeursDeLEmplacement(e, porteur, cat)[0];
    if (v !== undefined) dotations[e.adresse] = v;
  }
  for (const e of emplacements.filter((x) => x.chemin.length === 1 && !emplacementTranche(x, dotations, cat))) {
    const v = valeursDeLEmplacement(e, porteur, cat).find((x) => emplacementTranche(e, { ...dotations, [e.adresse]: x }, cat));
    if (v !== undefined) dotations[e.adresse] = v;
  }
  return { ...(competences.length ? { skills: competences } : {}), ...(talents.length ? { talents } : {}), ...(Object.keys(dotations).length ? { dotations } : {}) };
}

/** La créature `id` porte-t-elle, imprimé ou facultatif, l'un des Traits de `admet`, à une Taille d'au plus la sienne ?
 *  TNP 12 l.7 */
function admise(admet: NonNullable<Gabarit['admet']>, id: string, cat: Catalogue): boolean {
  const creature = entreeDe('creatures', id, cat);
  if (!creature) return true;
  const portes = [...creature.traits, ...creature.optionals.filter((o): o is Extract<typeof o, { id: string }> => 'id' in o)];
  return portes.some((x) => admet.traits.some((a) => a === x.id)) && SIZE_ORDER[tailleDuProfil(creature, cat)] <= SIZE_ORDER[admet.tailleMax];
}

/** Les fautes des gabarits `gabarits` appliqués à la créature `creature` (absente : un statbloc) : un emplacement de
 *  Compétence, de Talent ou de dotation sans désignation, une créature que le gabarit exclut (TT 03 l.110, l.220, l.276, l.324) ou
 *  qu'il n'admet pas (TT 10 l.97 ; TNP 12 l.7), deux gabarits d'un groupe exclusif, un gabarit sans celui qu'il requiert
 *  avant lui (TT 10 l.111), une option inconnue, répétée ou sans celle qu'elle requiert (TT 03 l.425, l.443), une option qui n'admet pas
 *  la créature (TT 03 l.537-565) ou qui redonne un Talent du gabarit (TT 11 l.57), un Domaine que son peuple ne pratique pas
 *  (TT 11 l.25-57), une seconde monture (TT 03 l.343). */
export function refusDesGabarits(gabarits: readonly GabaritApplique[], creature: string | undefined, cat: Catalogue): string[] {
  const fiche = entreeDe('creatures', creature, cat);
  const groupes = fiche && groupsFor({ creature: fiche }, cat);
  return gabarits.flatMap((g, rang) => {
    const gabarit = entreeDe('creatureTemplates', g.id, cat);
    if (!gabarit) return [];
    const fautes: string[] = [];
    if (creature !== undefined && gabarit.exclut?.some((x) => x === creature)) fautes.push(t('gabarits.refus.exclu', { gabarit: g.id, creature }));
    if (creature !== undefined && gabarit.seulement && !gabarit.seulement.some((x) => x === creature)) fautes.push(t('gabarits.refus.seulement', { gabarit: g.id, creatures: gabarit.seulement.join(', ') }));
    if (creature !== undefined && gabarit.admet && !admise(gabarit.admet, creature, cat)) fautes.push(t('gabarits.refus.admet', { gabarit: g.id, creature, traits: gabarit.admet.traits.join(', '), taille: gabarit.admet.tailleMax }));
    const autre = gabarit.exclusif === undefined ? undefined : gabarits.slice(0, rang).find((x) => entreeDe('creatureTemplates', x.id, cat)?.exclusif === gabarit.exclusif);
    if (autre) fautes.push(t('gabarits.refus.exclusif', { gabarit: g.id, autre: autre.id, exclusif: gabarit.exclusif! }));
    if (gabarit.requiert !== undefined && !gabarits.slice(0, rang).some((x) => x.id === gabarit.requiert?.id)) fautes.push(t('gabarits.refus.requiert', { gabarit: g.id, requis: gabarit.requiert.id }));
    const prises = g.choix?.options ?? [];
    for (const [i, id] of prises.entries()) {
      const option = gabarit.options?.find((o) => o.id === id);
      if (!option || prises.indexOf(id) !== i) fautes.push(t('gabarits.refus.option', { gabarit: g.id, option: id }));
      else if (option.requiert !== undefined && !prises.includes(option.requiert.id)) fautes.push(t('gabarits.refus.optionRequise', { gabarit: g.id, option: id, requise: option.requiert.id }));
      if (option && creature !== undefined && option.pour && !option.pour.some((x) => x === creature)) fautes.push(t('gabarits.refus.optionPour', { gabarit: g.id, option: id, creatures: option.pour.join(', ') }));
    }
    const montures = lesMontures(gabarits.slice(0, rang + 1), cat);
    if (montures.length > 1 && montures[montures.length - 1].gabarit === g.id) fautes.push(t('gabarits.refus.montures', { gabarit: g.id, montures: montures.map((m) => m.monture).join(', ') }));
    for (const e of competencesDe(gabarit, g).flatMap((c) => c.emplacements)) {
      const d = designer(e as Emplacement, g.choix?.skills ?? [], 'skills', cat, groupes);
      if ('faute' in d) fautes.push(t('gabarits.refus.competence', { gabarit: g.id, faute: d.faute }));
    }
    const dejaDonnes: Designation[] = [];
    for (const e of talentsDe(gabarit, g)) {
      const d = designer(e as Emplacement, g.choix?.talents ?? [], 'talents', cat, groupes);
      if ('faute' in d) fautes.push(t('gabarits.refus.talent', { gabarit: g.id, faute: d.faute }));
      else for (const x of d.designations) {
        if (dejaDonnes.some((y) => meme(x, y))) fautes.push(t('gabarits.refus.talentDeuxFois', { gabarit: g.id, talent: refLabel('talents', x, undefined, cat) }));
        dejaDonnes.push(x);
      }
    }
    const choix = (g.choix?.dotations ?? {}) as ChoixDeDotation;
    for (const e of emplacementsDeDotation(gabarit.dotations ?? [], cat)) {
      if (e.chemin.length === 1 && !emplacementTranche(e, choix, cat)) fautes.push(t('gabarits.refus.dotation', { gabarit: g.id, adresse: e.adresse }));
    }
    return fautes;
  });
}

/** Ce que les gabarits ajoutent au profil d'un individu : ses Augmentations, ses Caractéristiques fixées, son Mouvement, ses Compétences (valeur de
 *  Test sur `base`), ses Talents, ses notes « swap » de Traits retirés, ses Traits ajoutés (le dernier gabarit qui pose
 *  un même Trait, `memePose`, l'emporte). */
export interface DepliageDuProfil {
  charAdvances: Partial<Record<CharKey, number>>;
  /** EERC 027 l.17 */
  caracteristiquesFixees: Partial<Record<CharKey, number>>;
  /** TNP 12 l.7 ; TNP 14 l.5 */
  traitsAMoitie: string[];
  /** WBM 14 l.5 */
  traitsRemplaces: string[];
  mouvement: number;
  skills: SkillRef[];
  talents: TalentRef[];
  optionals: OptionalSwap[];
  traits: TraitPose[];
}

/** `a` et `b` posent-elles le même Trait ? Une Immunité (Type) par sa désignation (`designationDuTrait`), tout autre Trait
 *  par son id. LDB 85 l.174 */
export const memePose = (a: TraitPose, b: TraitPose, cat: Catalogue): boolean =>
  a.id === b.id && (!entreeDe('traits', a.id, cat)?.capabilities?.damageImmunityByArg || designationDuTrait(a) === designationDuTrait(b));

/** Le Trait `imprime` que la pose d'un gabarit `pose` complète : les champs que `pose` porte l'emportent, ceux qu'elle
 *  tait restent ceux d'`imprime` ; une valeur posée, sous l'une de ses clés, remplace toute la valeur imprimée, sauf un
 *  Indice imprimé supérieur. TT 10 l.117-227 ; TNP 13 l.13 ; EERC 027 l.19 ; MyEdO/game#6109 */
export function completerLaPose<T extends TraitPose>(imprime: T, pose: TraitPose): T | TraitPose {
  const garde: Partial<TraitPose> = { ...imprime };
  if (CLES_DE_VALEUR_DU_TRAIT.some((k) => pose[k] !== undefined)) for (const k of CLES_DE_VALEUR_DU_TRAIT) delete garde[k];
  const indice = typeof imprime.value === 'number' && typeof pose.value === 'number' ? { value: Math.max(imprime.value, pose.value) } : {};
  return { ...garde, ...pose, ...indice };
}

/** Le dépliage des gabarits `gabarits` sur le profil `base` (celui où se lisent les avances des Compétences d'auteur),
 *  dont la créature imprime les Compétences `livre` (valeur de Test sur `baseDuLivre`) et les Talents `talentsDuLivre`,
 *  et l'auteur les Compétences `auteur`. Une Compétence reçoit max(ses avances, le bonus), un Talent max(son rang, celui du
 *  gabarit) ; plusieurs gabarits se cumulent. Lève sur un emplacement non désigné (`refusDesGabarits`). CRB 113 l.25 ;
 *  TT 03 l.345-359 ; CRB 114 l.37 */
export function deplierLeProfil(
  gabarits: readonly GabaritApplique[],
  { livre, talentsDuLivre, baseDuLivre, base, auteur }: { livre: readonly SkillRef[]; talentsDuLivre: readonly TalentRef[]; baseDuLivre: Characteristics; base: Characteristics; auteur: readonly SkillRef[] },
  cat: Catalogue,
): DepliageDuProfil {
  const fautes = refusDesGabarits(gabarits, undefined, cat);
  if (fautes.length) throw new Error(`gabarits de créature : ${fautes.join(' ; ')} (#6005)`);
  const charAdvances: Partial<Record<CharKey, number>> = {};
  const caracteristiquesFixees: Partial<Record<CharKey, number>> = {};
  const traitsAMoitie: string[] = [];
  const traitsRemplaces: string[] = [];
  const skills: SkillRef[] = [...auteur];
  const talents: TalentRef[] = [];
  const optionals: OptionalSwap[] = [];
  const traits: TraitPose[] = [];
  let mouvement = 0;
  // [maison] MyEdO/game#6005 : max(avances de la créature, bonus) — CRB 114 l.37 et TT 03 l.345-359 ne départagent pas « max » de « remplace ».
  const avances = (d: Designation): number => {
    const ch = skillCharacteristicById(d.id, cat);
    const dAuteur = skills.find((s) => meme(s, d));
    if (dAuteur) return dAuteur.value - base[ch];
    const duLivre = livre.find((s) => meme(s, d)) ?? livre.find((s) => refCouvre(s, d));
    return duLivre ? duLivre.value - baseDuLivre[ch] : 0;
  };
  for (const g of gabarits) {
    const def = gabaritDe(g.id, cat);
    for (const [k, n] of Object.entries(def.characteristics)) charAdvances[k as CharKey] = (charAdvances[k as CharKey] ?? 0) + n!;
    Object.assign(caracteristiquesFixees, def.caracteristiquesFixees);
    for (const k of def.moitie?.characteristics ?? []) charAdvances[k] = (charAdvances[k] ?? 0) + Math.floor(baseDuLivre[k] / 2) - baseDuLivre[k];
    traitsAMoitie.push(...def.moitie?.traits ?? []);
    mouvement += def.movement ?? 0;
    for (const { plus, emplacements } of competencesDe(def, g)) {
      for (const e of emplacements) {
        const d = designer(e as Emplacement, g.choix?.skills ?? [], 'skills', cat);
        if ('faute' in d) continue;
        for (const x of d.designations) {
          const value = base[skillCharacteristicById(x.id, cat)] + Math.max(avances(x), plus);
          const i = skills.findIndex((s) => meme(s, x));
          const ref: SkillRef = { id: x.id, ...(x.spec ? { spec: x.spec } : {}), value };
          if (i >= 0) skills[i] = ref;
          else skills.push(ref);
        }
      }
    }
    for (const e of talentsDe(def, g)) {
      const d = designer(e as Emplacement, g.choix?.talents ?? [], 'talents', cat);
      if ('faute' in d) continue;
      for (const x of d.designations) {
        const i = talents.findIndex((t) => meme(t, x));
        const times = Math.max(x.times ?? 1, i >= 0 ? talents[i].times ?? 1 : 1, talentsDuLivre.find((t) => meme(t, x))?.times ?? 1);
        const ref: TalentRef = { id: x.id, ...(x.spec ? { spec: x.spec } : {}), ...(times > 1 ? { times } : {}) };
        if (i >= 0) talents[i] = ref;
        else talents.push(ref);
      }
    }
    const poses = traitsPosesPar(def, g);
    const reposes = (id: string) => poses.some((p) => p.id === id);
    const retires = (def.retireTraits ?? []).filter((id) => !reposes(id));
    traitsRemplaces.push(...(def.retireTraits ?? []).filter(reposes));
    if (retires.length) optionals.push({ note: 'swap', label: def.label, remove: retires, grant: [] });
    for (const pose of poses) {
      const i = traits.findIndex((x) => memePose(x, pose, cat));
      if (i >= 0) traits[i] = completerLaPose(traits[i], pose);
      else traits.push(pose);
    }
  }
  return { charAdvances, caracteristiquesFixees, traitsAMoitie, traitsRemplaces, mouvement, skills, talents, optionals, traits };
}

/** Ce que les dotations des gabarits `gabarits` et de leurs options prises ajoutent à l'inventaire d'auteur `inventaire`
 *  (chaque objet porté, à son nombre ; un objet que l'auteur tient déjà garde son entrée) et aux objets hors catalogue.
 *  TT 03 l.341 */
export function deplierLesDotations(gabarits: readonly GabaritApplique[], inventaire: InventaireDAuteur, cat: Catalogue): { inventaire: InventaireDAuteur; objetsLibres: ObjetsLibres } {
  const out: Record<string, InventaireDAuteur[string]> = { ...inventaire };
  const libres: ObjetsLibres = [];
  for (const g of gabarits) {
    const def = gabaritDe(g.id, cat);
    const dotations = [...def.dotations ?? [], ...optionsPrises(def, g).flatMap((o) => o.dotations ?? [])];
    for (const { ref } of resolveTrappingChoices(dotations, (g.choix?.dotations ?? {}) as ChoixDeDotation, cat)) {
      if ('texte' in ref) libres.push(ref);
      else if ('id' in ref && !('type' in ref) && !(ref.id in out)) {
        const nombre = ref.count && 'fixed' in ref.count ? ref.count.fixed : 1;
        out[ref.id] = nombre > 1 ? { porte: true, count: nombre } : true;
      }
    }
  }
  return { inventaire: out, objetsLibres: libres };
}

/** Les quotas de sorts des gabarits `gabarits` : ceux du dernier qui en fixe, et les sorts par Domaine de ses options
 *  prises. CRB 113 l.119 ; TT 03 l.465, l.483 ; TT 11 l.57 */
export function quotasDesGabarits(gabarits: readonly GabaritApplique[] | undefined, cat: Catalogue): QuotasDeSorts | undefined {
  return (gabarits ?? []).reduce<QuotasDeSorts | undefined>((q, g) => {
    const def = gabaritDe(g.id, cat);
    const enPlus = optionsPrises(def, g).flatMap((o) => o.parDomaine ?? []);
    return def.spells ? { ...def.spells, ...(enPlus.length ? { parDomaine: [...def.spells.parDomaine ?? [], ...enPlus] } : {}) } : q;
  }, undefined);
}

/** Les sorts que les gabarits `gabarits` donnent à la créature, sans doublon : sa liste de sorts imprimée. TT 10 l.227 */
export function sortsConnusDesGabarits(gabarits: readonly GabaritApplique[] | undefined, cat: Catalogue): string[] {
  return [...new Set((gabarits ?? []).flatMap((g) => gabaritDe(g.id, cat).sortsConnus ?? []))];
}

/** La faim où les gabarits `gabarits` mettent la créature, la plus longue ; `undefined` sans l'un d'eux. TT 10 l.195 */
export function faimDesGabarits(gabarits: readonly GabaritApplique[] | undefined, cat: Catalogue): HungerState | undefined {
  const days = Math.max(0, ...(gabarits ?? []).map((g) => gabaritDe(g.id, cat).joursSansManger ?? 0));
  return days ? { days, tests: 0, failures: 0 } : undefined;
}

/** Les gabarits `gabarits` sans `id`, ni ceux qui le requièrent (`requiert`). TT 10 l.111, l.195 */
export function sansLeGabarit(gabarits: readonly GabaritApplique[], id: string, cat: Catalogue): GabaritApplique[] {
  const restent = gabarits.filter((g) => g.id !== id);
  return restent.reduce((r, g) => (gabaritDe(g.id, cat).requiert?.id === id ? sansLeGabarit(r, g.id, cat) : r), restent);
}
