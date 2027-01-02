/**
 * Emplacements de carrière & spécialisations.
 *
 *  - Disponibilité : Compétences LDB 07 l.76 ; Talents LDB 07 l.103.
 *  - Compétences groupées : LDB 09 l.34-44.
 *  - Talents, utilisation et Maxi : LDB 10 l.17-18 ; `grantsArcaneDomain` : LDB 46 l.180.
 *
 * Modèle maison des emplacements « (Au choix) » (LDB 07/09/10 — silence, valeur maison) :
 *  - un slot se « désigne » sur une spec concrète gratuitement (la désignation ne donne rien, elle
 *    déclare ce que le slot couvre, éventuellement un talent déjà possédé via l'espèce) ; acheter
 *    via un slot libre le désigne automatiquement ;
 *  - au sein d'une MÊME carrière, deux slots ne peuvent pas désigner le même libellé concret ;
 *  - les désignations sont PAR carrière (un changement de carrière rouvre tous les choix).
 * Cas réels en données : Érudit a « Savoir (Au choix) » aux 4 niveaux ; jokers RESTREINTS
 * « Corps à corps (Fléau ou À deux mains) » ; entrée talent « Guide fluvial ou Bonnes jambes ».
 *
 * `slotsOfLevel` construit ses `SlotOption[]` depuis l'`AdvancementRef` structuré (`slotOptionsFromRef`) ;
 * les désignations sont keyées par `refKey(id, spec)`, jamais par un libellé.
 */
import { CHAR_LABELS, type CharKey, type Combatant } from './types';
import { bonus, caracDeProfil } from './characteristics';
import { advancementLabel, refLabel, type AdvancementRef } from '../data/schemas/catalogue/libelles';
import { memoParIdentite } from '../lib/memoParIdentite';
import { entreesDeNiveau, niveauDuPorteur, niveauxProlonges, premierNiveau, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { memeSpecialisation } from '../data/schemas/grammaire/ref';
import { rangDeLEmplacement } from '../data/schemas/grammaire/avancement';
import { entreeOuverte, groupeDuChoix } from '../data/schemas/catalogue/marqueurs';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs, refLueSous, refusDeSpec, specAuCatalogue, specCatalogOf, specsBornees, specsLuesSous } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { arcaneDomainsOf, domainSpellsKnown, grimoiresPortes, sortsLisibles } from './grimoire';
import { deElide, t } from '../i18n';
import type { RaisonDuRefus } from './raisonsDuRefus';

import { horsDuCulte, interditALEspece, refusDeLaPrise, type PorteurDeTalents } from './acquisitionTalents';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { augmentationsDe } from './skills';

export {
  acquerirTalent,
  horsDuCulte,
  incompatibiliteDe,
  refusDeLaPrise,
  talentAcquisitions,
  interditALEspece,
  talentMaxReached,
  type PorteurDeTalents,
} from './acquisitionTalents';

/** Une possibilité concrète ou ouverte couverte par un slot. */
export interface SlotOption {
  /** Nom de groupe (« Sens aiguisé ») ou libellé simple (« Baratiner »). */
  label: string;
  /** Id STABLE du talent/compétence sous-jacent : apparie les entités possédées par id+spec
   *  (langue-indépendant). Absent pour un slot de tirage aléatoire (« N Talent aléatoire »). */
  optionId?: string;
  /** Spécialisation explicite (« Vue ») — absente si non groupé ou joker. */
  spec?: string;
  /** Joker : toute spec du groupe est désignable (« Au choix »). */
  wildcard: boolean;
  /** Joker RESTREINT : specs autorisées (« Fléau ou À deux mains »). */
  specOptions?: string[];
  /** Le groupe de spécialisations où choisit ce joker : ses `specOptions` en sont les membres. LDB 08 l.140 ; LDB 09 l.502 */
  groupe?: string;
  /** Joker qui couvre CHAQUE spécialisation de son pool, ou de `specOptions`, sans désignation (`choix: 'toutes'`). CRB 018 l.107 ; DPG 21 l.173 */
  toutes?: true;
}

/** Un emplacement d'acquis d'un Niveau de Carrière, avec les options qui le remplissent. */
export interface CareerSlot {
  /** Clé stable de désignation : `${niveau}:${kind}:${index}:${résumé}`, le niveau dit par son rang, un alternatif par son
   *  id, le résumé fait des ids des options (`resumeDesOptions`). */
  key: string;
  niveau: number;
  kind: 'skill' | 'talent';
  /** Libellé brut de l'entrée de carrière. */
  entry: string;
  options: SlotOption[];
  /** Le slot exige une désignation (joker, joker restreint, ou « A ou B ») ; un joker « (Toutes) » n'en exige pas. */
  needsChoice: boolean;
}

/**
 * Pool de spécialisations PROPOSÉES par une option joker sous `cat` — SOURCE UNIQUE : la liste restreinte
 * `specOptions` (« (A ou B) ») lue par `specsLuesSous`, sinon `poolDeSpecs` de la def, résolue par `optionId` + `kind`.
 * Valeurs = ids de spec. `[]` si la def ne porte aucune spec ou n'est pas au catalogue.
 */
export function wildcardSpecs(o: Pick<SlotOption, 'optionId' | 'specOptions'>, kind: 'skill' | 'talent', cat: Catalogue = catalogueDuProcessus()): string[] {
  const def = entreeDe(kind === 'skill' ? 'skills' : 'talents', o.optionId, cat);
  if (o.specOptions) return specsLuesSous(def, o.specOptions, cat);
  return def ? poolDeSpecs(def, cat) : [];
}

/**
 * Clé D'IDENTITÉ opaque (id + spec) — encodage interne des désignations (`careerSlotChoices`) et du
 * câblage UI (valeur d'un `<select>`/wiring d'un picker). JAMAIS affichée (cf. `refLabel`/`specLabel`
 * pour l'affichage) ; `id` ne contient jamais `|` → décodage sans ambiguïté par `parseRefKey`.
 * Remplace le libellé concret comme valeur stockée/comparée — fin du « label-comme-identité ».
 */
export function refKey(id: string, spec?: string): string {
  return spec ? `${id}|${spec}` : id;
}

/** Décode une clé produite par `refKey`. Ne JAMAIS l'utiliser sur un libellé d'affichage (cf. `parseStatEntry` dans `statEntry`). */
export function parseRefKey(key: string): { id: string; spec?: string } {
  const i = key.indexOf('|');
  return i < 0 ? { id: key } : { id: key.slice(0, i), spec: key.slice(i + 1) };
}

/** `AdvancementRef` STRUCTURÉ → `SlotOption[]` — lecture DIRECTE de la donnée (id→libellé via `refLabel`,
 *  jamais de re-parse de prose), lue par `refLueSous`. `label` reste un LIBELLÉ d'affichage. Un choix `connueDuMaitre`
 *  se borne aux spécialisations que porte `maitre` et à celles que tout Personnage connaît (`specsDeBase`) ; lu sans
 *  maître, à toutes celles de l'entrée. ADE3 72 l.35 ; LDB 09 l.310 */
export function slotOptionsFromRef(category: 'skills' | 'talents', a: AdvancementRef, cat: Catalogue = catalogueDuProcessus(), maitre?: Pick<Combatant, 'skills'>): SlotOption[] {
  if ('id' in a) {
    const label = refLabel(category, { id: a.id }, undefined, cat);
    const lue = refLueSous(category, a, cat);
    if (lue.choix == null) return [{ label, optionId: a.id, ...(lue.spec ? { spec: lue.spec } : {}), wildcard: false }];
    if (a.connueDuMaitre) {
      const communes = entreeDe('skills', a.id, cat)?.specsDeBase ?? [];
      const specOptions = maitre
        ? [...new Set([...maitre.skills.flatMap((s) => (s.id === a.id && s.spec ? [s.spec] : [])), ...communes])]
        : specCatalogOf(entreeDe(category, a.id, cat) ?? {}, cat);
      return [{ label, optionId: a.id, wildcard: true, specOptions }];
    }
    const bornees = specsBornees(category, a, cat);
    const groupe = groupeDuChoix(a);
    return [{ label, optionId: a.id, wildcard: true, ...(bornees ? { specOptions: bornees } : {}), ...(groupe === undefined ? {} : { groupe }), ...(lue.choix === 'toutes' ? { toutes: true as const } : {}) }];
  }
  if ('of' in a) return a.of.flatMap((x) => slotOptionsFromRef(category, x, cat, maitre));
  return [{ label: advancementLabel(category, a, cat), wildcard: false }]; // tirage aléatoire (« N Talent aléatoire »)
}

/** Un niveau de la carrière donne-t-il le Talent `talentId` ? CRB 021 l.169, l.171 */
export const parcoursDonne = (careerId: string, talentId: string, cat: Catalogue = catalogueDuProcessus()): boolean =>
  entreesDeNiveau(careerId, cat).some((l) => l.talents.some((slot) => slotOptionsFromRef('talents', slot, cat).some((o) => o.optionId === talentId)));

/** Ce que les emplacements d'un Niveau de Carrière lisent : son rang, ses Compétences, ses Talents, et l'id d'un alternatif. */
export type EmplacementsDuNiveau = Pick<NiveauDeCarriere, 'niveau' | 'skills' | 'talents'> & Partial<Pick<NiveauDeCarriere, 'id' | 'alternatifA'>>;

/** Ce que la référence `ref` d'une liste de carrière donne à son emplacement, lue une fois par catalogue. */
const lecteurDEmplacement = (category: 'skills' | 'talents') => memoParIdentite((cat: Catalogue) => memoParIdentite((ref: AdvancementRef) => lireLEmplacement(category, ref, cat)));
const EMPLACEMENTS = { skills: lecteurDEmplacement('skills'), talents: lecteurDEmplacement('talents') };

function lireLEmplacement(category: 'skills' | 'talents', ref: AdvancementRef, cat: Catalogue, maitre?: Pick<Combatant, 'skills'>) {
  const options = slotOptionsFromRef(category, ref, cat, maitre); // DIRECT depuis la structure (zéro re-parse)
  const entry = advancementLabel(category, ref, cat); // libellé d'AFFICHAGE seulement (formateur)
  return { entry, options, needsChoice: options.length > 1 || options.some((o) => o.wildcard && !o.toutes) };
}

function slotsOfLevel(level: EmplacementsDuNiveau, kind: 'skill' | 'talent', cat: Catalogue, maitre?: Pick<Combatant, 'skills'>): CareerSlot[] {
  const refs = kind === 'skill' ? level.skills : level.talents;
  const category = kind === 'skill' ? 'skills' : 'talents';
  return refs.map((ref, i) => {
    const lu = maitre ? lireLEmplacement(category, ref, cat, maitre) : EMPLACEMENTS[category](cat)(ref);
    return { key: `${positionDeSlot(level, kind, i)}:${resumeDesOptions(lu.options)}`, niveau: level.niveau, kind, ...lu };
  });
}

/** Position d'un emplacement dans les listes de carrière — le préfixe de sa clé. */
function positionDeSlot(niveau: EmplacementsDuNiveau, kind: 'skill' | 'talent', i: number): string {
  return `${niveau.alternatifA ? niveau.id : niveau.niveau}:${kind}:${i}`;
}

/** Résumé d'un emplacement en ids : `refKey` de chaque option, un joker marqué `*`. */
function resumeDesOptions(options: SlotOption[]): string {
  return options.map((o) => `${refKey(o.optionId ?? '', o.spec)}${o.wildcard ? '*' : ''}`).join('+');
}

/** Slots de COMPÉTENCES disponibles au niveau `level` : cumul des niveaux ≤ courant (LDB 07 l.76), un emplacement
 *  sans désignation que couvre déjà un emplacement antérieur aux mêmes options omis ; `maitre` : le propriétaire de la
 *  bête qui les tient (`slotOptionsFromRef`). LDB 07 l.124 ; #6163 */
export function skillSlots(levels: readonly EmplacementsDuNiveau[], level: number, cat: Catalogue = catalogueDuProcessus(), maitre?: Pick<Combatant, 'skills'>): CareerSlot[] {
  const slots = levels.filter((l) => l.niveau <= level).flatMap((l) => slotsOfLevel(l, 'skill', cat, maitre));
  const resumes = slots.map((s) => resumeDesOptions(s.options));
  return slots.filter((s, i) => s.needsChoice || slots.findIndex((x, j) => !x.needsChoice && resumes[j] === resumes[i]) === i);
}

/** L'emplacement de la Compétence de gain du héros : celui que désigne le `gain` du premier Niveau de sa carrière. LDB 07 l.82 ; CRB 018 l.65 */
export function competenceDeGain(hero: Pick<Combatant, 'career' | 'species'>, cat: Catalogue = catalogueDuProcessus()): CareerSlot | undefined {
  const niveau = hero.career ? premierNiveau(hero.career, cat) : undefined;
  return niveau?.gain ? slotsOfLevel(niveauDuPorteur(niveau, hero, cat), 'skill', cat)[rangDeLEmplacement(niveau.skills, niveau.gain)] : undefined;
}

/** Slots de TALENTS achetables : niveau courant UNIQUEMENT (LDB 07 l.103). */
export function talentSlots(levels: readonly EmplacementsDuNiveau[], level: number, cat: Catalogue = catalogueDuProcessus()): CareerSlot[] {
  const cur = levels.find((l) => l.niveau === level);
  return cur ? slotsOfLevel(cur, 'talent', cat) : [];
}

/** TOUS les slots de talents des niveaux ≤ courant (pour l'unicité des désignations). */
export function talentSlotsUpTo(levels: readonly EmplacementsDuNiveau[], level: number, cat: Catalogue = catalogueDuProcessus()): CareerSlot[] {
  return levels.filter((l) => l.niveau <= level).flatMap((l) => slotsOfLevel(l, 'talent', cat));
}

/** Caractéristiques de carrière disponibles : cumul des niveaux ≤ courant (LDB 07 l.43). */
export function availableChars(levels: readonly Pick<NiveauDeCarriere, 'niveau' | 'characteristics'>[], level: number): CharKey[] {
  return levels.filter((l) => l.niveau <= level).flatMap((l) => l.characteristics);
}

/** Une (id, spec) concrète est-elle couverte par CE slot (désignations ignorées) ? Compare par
 *  `optionId` STABLE — jamais par libellé (i18n-safe). Un joker exige une spec : Compétence `LDB 09 l.40`, Talent `LDB 10 l.17`.
 *  La spec d'un joker doit être ADMISE par l'entrée (`refusDeSpec`, le prédicat du schéma) et, pour un
 *  joker restreint ou une entrée FERMÉE (`entreeOuverte`), appartenir au pool du joker (`wildcardSpecs`) ; le joker d'un
 *  groupe (`groupe`) d'une entrée ouverte admet aussi celle qu'aucune entrée du catalogue ne nomme. LDB 08 l.140 */
export function slotCovers(slot: CareerSlot, optionId: string, spec: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return slot.options.some((o) => {
    if (o.optionId !== optionId) return false;
    if (!o.wildcard) return memeSpecialisation(o.spec, spec);
    if (spec == null || refusDeSpec(slot.kind, optionId, spec, cat) !== null) return false;
    const libre = o.groupe === undefined ? !o.specOptions : !specAuCatalogue(slot.kind, optionId, spec, cat);
    return (libre && entreeOuverte(slot.kind, optionId, cat)) || wildcardSpecs(o, slot.kind, cat).includes(spec);
  });
}

/** Les Compétences ou Talents concrets (`refKey`) qu'un emplacement peut désigner : chaque option à id, chaque
 *  spécialisation de son pool pour un joker (`wildcardSpecs`). */
export function candidatsDuSlot(slot: CareerSlot, cat: Catalogue = catalogueDuProcessus()): string[] {
  return slot.options.flatMap((o) => (o.optionId === undefined ? [] : (o.wildcard ? wildcardSpecs(o, slot.kind, cat) : [o.spec]).map((spec) => refKey(o.optionId!, spec))));
}

/** La Compétence spécialisée que visent les Tests du Talent `t`, à la spécialisation de sa prise (`specFromInstance`) ;
 *  aucune s'il n'en vise pas. LDB 10 l.70, l.741 ; LDB 11 l.126-132 */
export function competenceDuTalent(t: RefDesignee, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const id = t.spec === undefined ? undefined : entreeDe('talents', t.id, cat)?.test?.matches.find((m) => m.specFromInstance)?.skill?.id;
  return id === undefined ? undefined : { id, spec: t.spec };
}

/** `refs` où chaque Compétence ou Talent à spécialisation ne garde que celles que `voulues` désigne par `competence`,
 *  quand elle en désigne une. MyEdO/game#7945 */
export function raccordees(refs: readonly RefDesignee[], competence: (r: RefDesignee) => RefDesignee | undefined, voulues: readonly RefDesignee[]): RefDesignee[] {
  const voulue = (r: RefDesignee): boolean => {
    const c = competence(r);
    return c !== undefined && voulues.some((v) => v.id === c.id && memeSpecialisation(v.spec, c.spec));
  };
  const raccord = new Set(refs.filter(voulue).map((r) => r.id));
  return refs.filter((r) => !raccord.has(r.id) || voulue(r));
}

/** Un Talent tiré par `prendre` parmi les emplacements `slots` d'un Niveau et les Talents `ajoutes` aux carrières : une
 *  liste (un emplacement, ou les ajouts) qui en offre un que `porteur` peut prendre
 *  (`refusDeLaPrise`), puis l'un de ceux-là, raccord avec les Compétences `designees`, celles qu'il tient et celles
 *  que visent ses Talents (`raccordees`) ; un Talent de lanceur qu'il n'a pas passe avant tout autre. LDB 06 l.219 ; LDB 07 l.124 ;
 *  EDO 79 l.15 ; MyEdO/game#7945 */
export function talentTire(porteur: PorteurDeTalents, slots: CareerSlot[], ajoutes: readonly RefDesignee[], designees: readonly RefDesignee[], prendre: <T>(liste: readonly T[]) => T | undefined, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const visee = (r: RefDesignee) => competenceDuTalent(r, cat);
  const tenues = [...designees, ...(porteur.skills ?? []), ...(porteur.talents ?? []).flatMap((x) => visee({ id: x.talentId, spec: x.spec }) ?? [])];
  const offerts = [...slots.map((s) => candidatsDuSlot(s, cat).map(parseRefKey)), [...ajoutes]]
    .map((l) => raccordees(l.filter((r) => !refusDeLaPrise(porteur, r, cat)), visee, tenues)).filter((l) => l.length);
  const magiques = offerts.flat().filter((r) => entreeDe('talents', r.id, cat)?.combat?.castingKind && !porteur.talents?.some((x) => x.talentId === r.id));
  return prendre(magiques.length ? magiques : prendre(offerts) ?? []);
}

/** Désignations d'un héros pour une carrière : slotKey → clé d'identité `refKey(id, spec)`
 *  (OPAQUE — jamais un libellé concret ; l'affichage se fait via `refLabel`/`specLabel`) : les siennes
 *  (`designationsPropres`), et celles des Compétences que la carrière prolongée lui laisse (`niveauxProlonges`). */
export function designationsFor(hero: Combatant, career: string, cat: Catalogue = catalogueDuProcessus()): Record<string, string> {
  const propres = designationsPropres(hero, career, cat);
  const prolonge = entreeDe('careers', career, cat)?.prolonge?.id;
  if (!prolonge) return propres;
  const prolonges = new Set(skillSlots(niveauxProlonges(hero, career, cat), Infinity, cat).map((s) => s.key));
  return { ...Object.fromEntries(Object.entries(designationsFor(hero, prolonge, cat)).filter(([slotKey]) => prolonges.has(slotKey))), ...propres };
}

/** Les désignations persistées sous la carrière `career` elle-même. Celle que son emplacement ne couvre pas (`slotCovers`)
 *  n'est pas lue : l'emplacement redevient à désigner. */
function designationsPropres(hero: Combatant, career: string, cat: Catalogue): Record<string, string> {
  const stored = hero.careerSlotChoices?.[career] ?? {};
  const levels = entreesDeNiveau(career, cat).map((n) => niveauDuPorteur(n, hero, cat));
  const slots = new Map([...skillSlots([...niveauxProlonges(hero, career, cat), ...levels], Infinity, cat), ...talentSlotsUpTo(levels, Infinity, cat)].map((s) => [s.key, s]));
  return Object.fromEntries(Object.entries(stored).filter(([slotKey, key]) => {
    const slot = slots.get(slotKey);
    if (!slot) return true;
    const { id, spec } = parseRefKey(key);
    return slotCovers(slot, id, spec, cat);
  }));
}

/** Références (`refKey`) tenues par des emplacements d'une carrière : désignations et entrées
 *  explicites ; un emplacement tiré sans `optionId` n'en tient aucune (LDB 06 l.219). */
export function takenRefs(slots: CareerSlot[], designations: Record<string, string>): Set<string> {
  const taken = new Set<string>(Object.values(designations));
  for (const s of slots) {
    if (!s.needsChoice) {
      const o = s.options[0];
      if (o.optionId) taken.add(refKey(o.optionId, o.spec));
    }
  }
  return taken;
}

/** Références tenues par les AUTRES emplacements du niveau de `slot` (`takenRefs`) : le pool libre
 *  d'un joker en est privé (LDB 06 l.219 ; LDB 08 l.140). */
export function prisParLesAutres(slot: CareerSlot, allSlots: CareerSlot[], designations: Record<string, string>): Set<string> {
  const autres = allSlots.filter((s) => s.niveau === slot.niveau && s.key !== slot.key);
  const cles = new Set(autres.map((s) => s.key));
  return takenRefs(autres, Object.fromEntries(Object.entries(designations).filter(([k]) => cles.has(k))));
}

/** Ce qui fait d'un acquis un acquis de Carrière, `null` hors Carrière. */
export type InCareerStatus = 'explicit' | 'designated' | 'free' | null;

/**
 * Statut in-carrière d'un libellé concret vis-à-vis d'un ensemble de slots :
 *  - 'explicit'   : une entrée sans choix le couvre exactement ;
 *  - 'designated' : un slot à choix lui est désigné ;
 *  - 'free'       : un slot à choix NON désigné peut le couvrir (l'achat désignera) et le
 *                   libellé n'est pas déjà pris par un autre slot de son niveau (`prisParLesAutres`) ;
 *  - null         : hors carrière.
 */
export function inCareerStatus(
  slots: CareerSlot[],
  designations: Record<string, string>,
  optionId: string,
  spec: string | undefined = undefined,
  allSlotsForUniqueness: CareerSlot[] = slots,
  cat: Catalogue = catalogueDuProcessus(),
): InCareerStatus {
  const key = refKey(optionId, spec);
  for (const s of slots) {
    if (!s.needsChoice && slotCovers(s, optionId, spec, cat)) return 'explicit';
  }
  for (const s of slots) {
    if (s.needsChoice && designations[s.key] === key) return 'designated';
  }
  return freeSlotFor(slots, designations, optionId, spec, allSlotsForUniqueness, cat) ? 'free' : null;
}

/** Motif pour lequel (optionId, spec) n'entre dans aucun emplacement : `absent` (aucune option de
 *  cet id), `sansSpec` (seuls des jokers le portent, sans spécialisation), `nonCouvert` (sinon). */
export type RefusDEmplacement = 'absent' | 'sansSpec' | 'nonCouvert';

/** `inCareerStatus`, ou le motif de son `null` — une seule lecture pour qui construit (`createHero`)
 *  et qui valide avant de construire (créateur). */
export function statutOuRefus(
  slots: CareerSlot[],
  designations: Record<string, string>,
  optionId: string,
  spec: string | undefined = undefined,
  allSlotsForUniqueness: CareerSlot[] = slots,
  cat: Catalogue = catalogueDuProcessus(),
): Exclude<InCareerStatus, null> | RefusDEmplacement {
  const status = inCareerStatus(slots, designations, optionId, spec, allSlotsForUniqueness, cat);
  if (status) return status;
  const options = slots.flatMap((s) => s.options).filter((o) => o.optionId === optionId);
  if (!options.length) return 'absent';
  if (spec == null && options.every((o) => o.wildcard)) return 'sansSpec';
  return 'nonCouvert';
}

/** Premier slot à choix non désigné pouvant couvrir (optionId, spec), qu'aucun autre slot de son
 *  niveau ne tient (`prisParLesAutres`) — pour l'auto-désignation. */
export function freeSlotFor(
  slots: CareerSlot[],
  designations: Record<string, string>,
  optionId: string,
  spec: string | undefined = undefined,
  allSlots: CareerSlot[] = slots,
  cat: Catalogue = catalogueDuProcessus(),
): CareerSlot | undefined {
  const key = refKey(optionId, spec);
  return slots.find((s) => s.needsChoice && !designations[s.key] && slotCovers(s, optionId, spec, cat) && !prisParLesAutres(s, allSlots, designations).has(key));
}

/**
 * Désigne un slot sur une (id, spec) concrète (mute le héros). Gratuit — déclare seulement ce que
 * le slot couvre. Refuse : (id, spec) non couverte par le slot, interdite à l'espèce du héros
 * (`interditALEspece`) ou à son culte (`horsDuCulte`), ou déjà prise par un autre slot de son niveau (`prisParLesAutres`). La désignation stockée est la clé OPAQUE
 * `refKey(optionId, spec)` — jamais un libellé concret (i18n-safe).
 */
export function designateSlot(
  hero: Combatant,
  career: string,
  slot: CareerSlot,
  optionId: string,
  spec: string | undefined,
  allSlots: CareerSlot[],
  cat: Catalogue = catalogueDuProcessus(),
): { ok: true } | { ok: false; reason: RaisonDuRefus } {
  if (!slotCovers(slot, optionId, spec, cat)) return { ok: false, reason: { motif: 'notCovered' } };
  if (interditALEspece(hero, slot.kind, { id: optionId, ...(spec ? { spec } : {}) }, cat)) return { ok: false, reason: { motif: 'interditALEspece' } };
  if (slot.kind === 'talent' && horsDuCulte(hero, { id: optionId, spec }, cat)) return { ok: false, reason: { motif: 'horsDuCulte' } };
  const key = refKey(optionId, spec);
  const designations = designationsFor(hero, career, cat);
  if (designations[slot.key] && designations[slot.key] !== key) {
    return { ok: false, reason: { motif: 'alreadyDesignated' } };
  }
  if (prisParLesAutres(slot, allSlots, designations).has(key)) {
    return { ok: false, reason: { motif: 'takenByOther' } };
  }
  hero.careerSlotChoices = {
    ...(hero.careerSlotChoices ?? {}),
    [career]: { ...designationsPropres(hero, career, cat), [slot.key]: key },
  };
  return { ok: true };
}

/** Affichage FR du Maxi d'un talent (Compendium), DÉRIVÉ de la donnée structurée, jamais stocké en chaîne. */
export function talentMaxLabel(max: EntreeDuDataset<'talents'>['max']): string {
  if (max == null) return t('slot.maxNone');
  if (typeof max === 'number') return String(max);
  if (max === 'sortsDuDomaine') return t('slot.maxSortsDuDomaine');
  const somme = (termes: readonly { bonusOf: CharKey }[]) => termes.map(({ bonusOf }) => t('slot.maxBonusOf', { char: deElide(CHAR_LABELS[bonusOf]) })).join(' + ');
  if (!('parSpecialisation' in max)) return somme([max]);
  return [...(max.sum ? [somme(max.sum)] : []), t('slot.maxParSpecialisation', { n: max.parSpecialisation })].join(', ');
}

/** `VDM 10 l.190-192` (texte identique `LDB 46 l.180`). Voir `arcaneDomainCap`/`arcaneDomainGate`. */
export interface ArcaneDomains { normal: string[]; dark: string[] }

/** Domaines déjà TENUS par le héros — spec de tout Talent dont l'entrée déclare `grantsArcaneDomain`
 *  —, séparés Domaine(s) sombre(s) (`DomainData.dark`) / non sombres. */
export function heldArcaneDomains(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): ArcaneDomains {
  const out: ArcaneDomains = { normal: [], dark: [] };
  for (const t of hero.talents) {
    // « Tenir un Domaine » se lit sur l'entrée du Talent, jamais sur son id. Champ DÉDIÉ (et non le
    // `specsSource` du pool) : `LDB 46 l.180` plafonne l'APPRENTISSAGE de Domaines par ce Talent — un
    // futur Talent qui NOMMERAIT un Domaine sans en octroyer la pratique ne doit pas peser au plafond.
    if (!entreeDe('talents', t.talentId, cat)?.grantsArcaneDomain || !t.spec) continue;
    (entreeDe('domains', t.spec, cat)?.dark ? out.dark : out.normal).push(t.spec);
  }
  return out;
}

/** Plafond de Domaines NON sombres — Bonus de la Caractéristique du lanceur (elfe) désignée par
 *  `SpeciesData.arcaneDomainsBonusOf`, 1 pour les autres espèces (`LDB 46 l.180`, repris `VDM 10 l.190`). */
export function arcaneDomainCap(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const bonusOf = entreeDe('species', hero.species, cat)?.arcaneDomainsBonusOf;
  return bonusOf ? Math.max(1, bonus(caracDeProfil(hero, bonusOf, cat))) : 1;
}

/** Le barème du Talent qui octroie un Domaine (`grantsArcaneDomain`) : ce qu'il exige du suivant, sauf seuils de la carrière suivie. LDB 46 l.180 ; CRB 021 l.35 ;
 *  CRB 070 l.159 */
const baremeDuDomaine = (cat: Catalogue) =>
  collectionDuCatalogue('talents', cat).find((t) => t.grantsArcaneDomain)?.combat?.apprentissage;

/** Quelqu'un de `groupe` connaît-il le Domaine `domaine`, ou porte-t-il un grimoire où se lit un de ses Sorts ? LDB 46 l.180 */
const enseigneLeDomaine = (groupe: readonly Combatant[], domaine: string, cat: Catalogue): boolean =>
  groupe.some((c) => heldArcaneDomains(c, cat).dark.includes(domaine) || grimoiresPortes(c).some((livre) => sortsLisibles(livre, cat).some((id) => {
    const sort = entreeDe('spells', id, cat);
    return sort !== undefined && arcaneDomainsOf(sort, cat)?.includes(domaine);
  })));

/** Achat d'un NOUVEAU Domaine (spec d'un Talent `grantsArcaneDomain`) : autorisé/refusé avec raison
 *  LISIBLE (`LDB 46 l.180`, repris `VDM 10 l.190-192`). `domainId` déjà possédé → toujours autorisé
 *  (relève de `refusDeLaPrise`, pas de ce gate). `groupe` : ceux qui peuvent le lui enseigner ou lui prêter un livre (`enseigneLeDomaine`). */
export function arcaneDomainGate(hero: Combatant, domainId: string, cat: Catalogue = catalogueDuProcessus(), groupe: readonly Combatant[] = [hero]): { ok: true } | { ok: false; reason: RaisonDuRefus } {
  const held = heldArcaneDomains(hero, cat);
  const bareme = baremeDuDomaine(cat);
  if (held.normal.includes(domainId) || held.dark.includes(domainId)) return { ok: true };
  if (entreeDe('domains', domainId, cat)?.dark) {
    if (held.dark.length > 0) return { ok: false, reason: { motif: 'darkOnlyOne' } };
    if (held.normal.length === 0 && !bareme?.domaineSombreSeul) return { ok: false, reason: { motif: 'darkNeedsNormal' } };
    if (bareme?.domaineSombreEnseigne && !enseigneLeDomaine(groupe, domainId, cat)) return { ok: false, reason: { motif: 'darkNeedsTeacher' } };
    return { ok: true };
  }
  const cap = arcaneDomainCap(hero, cat);
  if (held.normal.length >= cap) return { ok: false, reason: { motif: 'domainCap', cap } };
  const seuils = entreeDe('careers', hero.career, cat)?.seuilsDesDomaines ?? bareme?.domaineSuivant;
  if (held.normal.length > 0 && seuils) {
    const prev = held.normal[held.normal.length - 1];
    const advances = augmentationsDe(hero, { id: 'focalisation', spec: prev }, cat);
    const known = domainSpellsKnown(hero, prev, cat, held.normal.slice(0, -1)); // HEPG 35 l.25
    const { spells: sorts, augmentations = 0 } = seuils;
    if (advances < augmentations || known < sorts) {
      return { ok: false, reason: { motif: 'prevDomain', domain: { id: prev }, advances, known, sorts, augmentations } };
    }
  }
  return { ok: true };
}
