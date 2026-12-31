/**
 * Parseur CANONIQUE et UNIQUE des chaînes de statbloc WFRP (traits, compétences, talents…).
 *
 * Le format des données est hétérogène (héritage des livres) : un même token peut être un
 * compte en tête (« 8 Tentacules »), un bonus signé (« +7 »), un Indice/valeur de fin
 * (« Vol 100 », « Démoniaque 8+ », « Chevaucher 58 »), une parenthèse de spécialisation/type/
 * cible (« (Cheval) », « (Feu) », « (Tiléens) ») ou de portée (« (50) »). Cette fonction les
 * démêle UNE fois pour TOUT le code (combat ET Codex) — fini les regex recopiées par consommateur.
 */
import type { Difficulty, EffectSource } from './types';
import type { ChaosAlign } from './corruption';
import type { z } from 'zod';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import type { optionalEntrySchema } from '../data/schemas/defs/creatures/creatures';
import type { MatiereDArmure } from '../data/schemas/grammaire/valeurs/armure';
import { hashSeed, makeRNG } from './dice';
import { lirePlage, type ParLocalisation, type Plage } from './classementDeTrait';
import type { WeaponLoadState } from './weaponLoad';
import type { FormuleSansTirage } from './ops/formules';
import { estObjet } from '../lib/objet.mjs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Une ligne de profil décomposée : son nom de base, son compte, son bonus et son Indice. */
export interface StatEntry {
  /** Nom canonique (base), sans compte/bonus/indice/parenthèse : « Tentacules », « Arme »,
   *  « À distance », « Chevaucher », « Magie des Arcanes ». Clé de lookup registre/données. */
  name: string;
  /** Parenthèse NON numérique : spécialisation (« Cheval »), type (« Feu »), cible (« Tiléens »). */
  arg?: string;
  /** Parenthèses NON numériques suivantes, dans l'ordre : « Arme (Crocs) +10 (Infecté) » → `['Infecté']`. */
  suites?: string[];
  /** Compte en tête : « 8 Tentacules +9 » → 8 (nombre d'attaques). */
  count?: number;
  /** Bonus SIGNÉ : « Arme +7 » → 7, « Vomissement -2 » → -2 (Dégâts d'une attaque). */
  bonus?: number;
  /** Indice/valeur NON signé de fin : « Vol 100 » → 100, « Démoniaque 8+ » → 8, compétence « 58 ». */
  indice?: number;
  /** Parenthèse NUMÉRIQUE : « À distance +8 (50) » → 50 (portée en mètres). */
  range?: number;
  /** Fourchette, en fin ou en parenthèse : « Peur 1-2 » (ZI 41 l.31), « Protection (7-9) » (ZI 19 l.97). */
  plage?: Plage;
  /** Chaîne d'origine, telle qu'affichée. */
  raw: string;
}

/** Démêle une chaîne de statbloc en ses composantes canoniques. */
export function parseStatEntry(raw: string): StatEntry {
  const out: StatEntry = { name: '', raw: raw.trim() };
  let s = out.raw;

  // 1) Compte en tête (« 8 Tentacules ») — seulement si suivi d'un mot (pas « 8 » seul/valeur).
  const cm = s.match(/^(\d+)\s+(\D.*)$/);
  if (cm) {
    out.count = parseInt(cm[1], 10);
    s = cm[2];
  }

  // 2) Parenthèses de premier niveau (une parenthèse peut en contenir : « Venin (Complexe) ») : purement
  //    numérique → portée, sinon spec/type/cible, puis les suivantes. Elles PEUVENT coexister
  //    (« À distance (Arbalète) +9 (60) ») ; la 1re de chaque sorte l'emporte.
  const { groupes, reste } = parenthesesDePremierNiveau(s);
  for (const inside of groupes) {
    const plage = lirePlage(inside);
    if (/^\d+$/.test(inside)) { if (out.range == null) out.range = parseInt(inside, 10); }
    else if (plage) { if (out.plage == null) out.plage = plage; }
    else if (inside && out.arg == null) out.arg = inside;
    else if (inside) out.suites = [...(out.suites ?? []), inside];
  }
  s = reste;

  // 2b) Fourchette de fin (« Armure 1-3 ») — avant le bonus signé, qui y lirait « -3 ».
  const pf = s.match(/\s(\d+\s*-\s*\d+)\s*$/);
  const plageDeFin = pf ? lirePlage(pf[1]) : undefined;
  if (pf && plageDeFin && out.plage == null) {
    out.plage = plageDeFin;
    s = s.slice(0, pf.index).trim();
  }

  // 3) Bonus SIGNÉ (« +7 », « -2 ») n'importe où.
  const bm = s.match(/([+-]\d+)/);
  if (bm) {
    out.bonus = parseInt(bm[1], 10);
    s = s.replace(/\s*[+-]\d+\s*/, ' ').trim();
  }

  // 4) Indice/valeur NON signé en fin (« 100 », « 8+ », « 58 ») — précédé d'un espace.
  const im = s.match(/\s(\d+)\s*\+?\s*$/);
  if (im) {
    out.indice = parseInt(im[1], 10);
    s = s.replace(/\s\d+\s*\+?\s*$/, '').trim();
  }

  out.name = s.replace(/\s+/g, ' ').trim();
  return out;
}

/** Les parenthèses de PREMIER niveau d'un texte, rognées, et le texte sans elles. */
function parenthesesDePremierNiveau(texte: string): { groupes: string[]; reste: string } {
  const groupes: string[] = [];
  let reste = '';
  let profondeur = 0;
  let debut = 0;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (c === '(') {
      if (profondeur === 0) debut = i + 1;
      profondeur++;
    } else if (c === ')' && profondeur > 0) {
      profondeur--;
      if (profondeur === 0) {
        groupes.push(texte.slice(debut, i).trim());
        reste += ' ';
      }
    } else if (profondeur === 0) reste += c;
  }
  return { groupes, reste: reste.replace(/\s+/g, ' ').trim() };
}

/** Ce qui n'a plus de fourchette : la pose tirée (`PoseTiree`) et l'instance résolue (`TraitInstance`). */
interface SansFourchette {
  plage?: never;
}

/** Trait posé dont la fourchette est tirée et l'Indice évalué : ce que `resoudreTrait` résout. Une `TraitPose`
 *  n'y passe que par `traitsDuPorteur`, ou quand sa forme littérale n'a ni fourchette ni formule. */
export type PoseTiree = Omit<TraitPose, 'plage' | 'value' | 'confere'> & Pick<TraitInstance, 'talentsInclus'> & SansFourchette & { value?: number; confere?: readonly PoseTiree[] };

/**
 * Trait RÉSOLU, l'instance que le jeu lit (`Combatant.traits`) : rendu d'un Trait posé (`TraitPose`,
 * `data/schemas/grammaire/reference.ts`) par `resoudreTrait`, sans sa provenance de livre. `id` = identifiant
 * STABLE (slug du libellé canonique), indépendant de la langue — clé de lookup registre/données ; `value` =
 * numérique (Indice ou bonus signé) ; `arg` = parenthèse non-numérique ; `count` = compte en tête ; `range` = portée.
 */
export interface TraitInstance extends SansFourchette {
  id: string;
  value?: number;
  arg?: string;
  count?: number;
  range?: number;
  /** Le trait d'arme est une attaque NATURELLE de corps (morsure/griffes/cornes…) → aucune arme tenue
   *  n'est dessinée (le membre fait foi). Flag DONNÉE, lu au spawn par `weaponFromTrait` → `Weapon.natural`.
   *  Absent = arme manufacturée (ou trait « Arme » générique SANS objet de catalogue résolu →
   *  `Weapon.sizeless`, dessiné par sa `shape`). */
  natural?: boolean;
  /** Forme racine de l'arme générique, sans objet de catalogue résolu. #5409 */
  shape?: TraitPose['shape'];
  /** Dissimulation d'INSTANCE — arbitrage `maison` (MDG 34 l.56, condition « si la Marque de Khorne
   *  est visible » sans mécanique de dissimulation nulle part ailleurs dans MDG 30-35) : champ d'instance
   *  ÉDITABLE, défaut `false` = visible. Gate `targetedTrigger` (psychology.ts) pour la RÉCIPROQUE d'un
   *  Trait psy porté PAR CAPACITÉ (`capabilities.grantGroups`) — un Trait dissimulé n'expose plus le
   *  porteur au Groupe qu'il confère. */
  hidden?: boolean;
  /** PROVENANCE de l'instance ACCORDÉE (op `grantTrait`, passif de mutation) — jamais authorée :
   *  l'entité qui a posé CETTE instance (`EffectSource`, id STABLE). C'est le registre d'instance que
   *  l'op `removeTrait` interroge pour ne retirer QUE ce que sa propre source a accordé — un même Trait
   *  porté nativement ou accordé par un tiers (Haine d'une prière, LDB 226) n'est pas touché.
   *  Absent = instance NATIVE (statbloc/authoring). */
  src?: EffectSource;
  /** Qui confère le Trait tant qu'il le confère : l'objet porté ou tenu (`ItemInstance.uid`), ou le combattant dont un
   *  passif le projette (`synchroniserLesTraitsConferes`). ADE II 21 l.480 ; LDB 48 l.593-601 */
  donneur?: string;
  /** L'Indice s'ajoute à celui que le porteur inspire déjà (`grantTrait.sAjoute`). DPG 34 l.33 */
  sAjoute?: true;
  /** Identité de l'instance qui porte un état d'équipement. #3693 */
  uid?: string;
  /** État du Trait qui tient lieu d'arme. LDB 62 l.133, l.278, l.333 */
  etatDArme?: WeaponLoadState & { damageTaken?: number; lachee?: true };
  /** AA 70 l.46 */
  parLocalisation?: ParLocalisation;
  /** LDB 63 l.19 */
  usure?: Partial<ParLocalisation>;
  /** Matière de l'armure du Trait, lue par `sourcesDArmureA` (`engine/armourBypass`). LDB 62 l.268 ; LDB 85 l.39 */
  matiere?: MatiereDArmure;
  /** Difficulté des Tests qui éliminent l'État que le Trait inflige. MDG 88 l.56 ; LDB 16 l.70 */
  difficulty?: Difficulty;
  /** Puissance dont la colonne tire les mutations du Trait. EDOC 084 l.7, l.12 ; TT 10 l.153 */
  align?: ChaosAlign;
  /** Traits conférés aux touches de ce Trait d'attaque, lus par l'arme qui en naît. ZI 15 l.19 */
  confere?: TraitInstance[];
  /** ZI 44 l.85, l.101, l.103 ; Guide de Frenchy, chap. 26, ligne 882 */
  profilDArme?: TraitPose['profilDArme'];
  /** Les Dégâts en plus des Talents que l'Indice imprimé compte déjà, posés à la naissance (`posesAuxTalentsInclus`,
   *  `noyau/monde/variantesDuProfil.ts`). LDB 85 l.35 ; MyEdO/game#7793 */
  talentsInclus?: number;
}

/**
 * Valeur d'une fourchette pour son porteur, tirée entre ses bornes incluses sur une graine stable (le porteur,
 * l'id du Trait, son rang parmi ses homonymes). LDB 76 l.45 ; LDB 77 l.107 ; ZI 41 l.31 ; ZI 19 l.97 ; #1463.
 */
export function tirerLaFourchette(plage: Plage, graine: string): number {
  return makeRNG(hashSeed(`fourchette:${graine}`)).int(plage.min, plage.max);
}

/** La valeur d'une fourchette du Trait `trait` pour la graine d'une pose : `tirerLaFourchette`, un jet, ou un refus. */
type Fourchette = (plage: Plage, graine: string, trait: string) => number;

/** Le porteur des Traits que `traitsDuPorteur` résout : son id (graine des fourchettes) et la lecture de
 *  ses Indices formulés sur leur référent (`indiceSurLeProfil`, `engine/formule.ts`). */
export interface PorteurDeTraits {
  id: string;
  indice: (f: FormuleSansTirage) => number;
}

/** Les poses résolues pour `porteur` : fourchette rendue par `fourchette` sur la graine `graine:id#rang`, Indice formulé
 *  évalué, Traits conférés résolus à leur tour sous la graine de l'attaque qui les confère. */
function poserPour(poses: readonly (TraitPose & Pick<TraitInstance, 'talentsInclus'>)[], porteur: PorteurDeTraits, fourchette: Fourchette, graine: string, dejaPortes: TraitsDesignes): PoseTiree[] {
  const rangs = new Map<string, number>();
  for (const t of dejaPortes) rangs.set(t.id, (rangs.get(t.id) ?? 0) + 1);
  return poses.map(({ plage, value, confere, ...pose }) => {
    const rang = rangs.get(pose.id) ?? 0;
    rangs.set(pose.id, rang + 1);
    const ici = `${graine}:${pose.id}#${rang}`;
    const indice = plage ? fourchette(plage, ici, pose.id) : value === undefined ? undefined : porteur.indice(value);
    return {
      ...pose,
      ...(indice === undefined ? {} : { value: indice }),
      ...(confere ? { confere: poserPour(confere, porteur, fourchette, ici, []) } : {}),
    };
  });
}

/**
 * L'entrée d'un Trait posé (`TraitPose`) de profil vers l'instance de jeu, un Trait accordé passant par `traitsSansTirage` : chaque fourchette est rendue par
 * `fourchette` pour le porteur, chaque Indice formulé lu sur son référent, puis la pose est résolue. `dejaPortes` = les Traits
 * que le porteur a déjà : le rang d'un homonyme part d'eux.
 */
export function traitsDuPorteur(poses: readonly TraitPose[], porteur: PorteurDeTraits, fourchette: Fourchette, dejaPortes: TraitsDesignes = []): TraitInstance[] {
  return poserPour(poses, porteur, fourchette, porteur.id, dejaPortes).map((pose) => resoudreTrait(pose));
}

/** Les Traits posés `poses` tels que `porteur`, qui a déjà `dejaPortes`, les reçoit sans dé de la provenance `src` : une
 *  fourchette y est refusée, comme au schéma (`refuserLaFourchette`). ADE II 21 l.480 */
export function traitsSansTirage(poses: readonly TraitPose[], porteur: PorteurDeTraits, cat: Catalogue, { src, dejaPortes = [] }: { src?: EffectSource; dejaPortes?: TraitsDesignes } = {}): TraitInstance[] {
  return poserPour(poses, porteur, (_plage, ici) => {
    throw new Error(`« ${ici} » : la fourchette d'un Trait accordé se tire.`);
  }, porteur.id, dejaPortes).map((pose) => resoudreTrait(pose, { src }, cat));
}

/**
 * Résolution d'une pose tirée en instance de jeu : la provenance de livre (`source`, `alsoIn`, `maison`)
 * reste à la donnée, aux Traits conférés comme au Trait ; `src` est la provenance d'un Trait ACCORDÉ ; un Indice absent
 * prend le défaut de la def sous `cat` (`indice.defaut`). MDG 82 l.9-13
 */
export function resoudreTrait(pose: PoseTiree, { src }: { src?: EffectSource } = {}, cat: Catalogue = catalogueDuProcessus()): TraitInstance {
  const { source: _source, alsoIn: _alsoIn, maison: _maison, confere, ...jeu } = pose;
  const defaut = jeu.value === undefined && !jeu.parLocalisation ? entreeDe('traits', jeu.id, cat)?.indice?.defaut : undefined;
  return {
    ...jeu,
    ...(defaut === undefined ? {} : { value: defaut }), // MDG 82 l.11
    ...(confere ? { confere: confere.map((c) => resoudreTrait(c, {}, cat)) } : {}),
    ...(src ? { src } : {}),
  };
}

/**
 * Liste de traits portée par une créature/combattant : `TraitInstance[]` STRUCTURÉS (id + valeur/arg),
 * jamais de chaîne. Le parsing label→`TraitInstance` n'a lieu QU'À l'authoring (saisie éditeur de
 * `SceneEntity.traits`, résolue au spawn) et à la migration de données — plus jamais au runtime.
 */
export type TraitList = TraitInstance[];

/** Traits lus par leur seule DÉSIGNATION (id et Aspect), posés ou résolus : ces lecteurs n'en lisent
 *  jamais la valeur, qu'une fourchette laisse à la résolution. */
export type TraitsDesignes = readonly Pick<TraitInstance, 'id' | 'arg'>[];

/** Élément de la liste `optionals` (LDB 76, `optionalEntrySchema`, `data/schemas/defs/creatures/creatures.ts`) : Trait
 *  facultatif posé, ou NOTE composée discriminée par `note` — joker « tous les Traits » (Mutant, LDB 83 l.91) ou
 *  « swap » (Grand Loup ZI 08 l.33, Griffon ZI), dont le `label` est le texte source verbatim. */
export type OptionalEntry = z.output<typeof optionalEntrySchema>;
/** La note composée d'`optionals`, jamais un Trait posé. */
export type OptionalNote = Extract<OptionalEntry, { note: string }>;
/** La note « swap » : les Traits qu'elle retire, ce qu'elle octroie, la Taille et les Blessures qu'elle impose. */
export type OptionalSwap = Extract<OptionalNote, { note: 'swap' }>;

/** Une entrée d'`optionals` est-elle une NOTE composée (vs un Trait posé ordinaire) ? */
export const isOptionalNote = (e: OptionalEntry): e is OptionalNote => 'note' in e;

/** La clé d'un Trait posé : son id, son argument, sa valeur et sa fourchette. #5962 ; #6006 */
export const cleDuTrait = (t: unknown): string | undefined =>
  estObjet(t) && typeof t.id === 'string' ? JSON.stringify([t.id, t.arg ?? null, t.value ?? null, t.plage ?? null]) : undefined;

/** La désignation d'un Trait : son id et son argument. */
export const designationDuTrait = (t: unknown): string | undefined =>
  estObjet(t) && typeof t.id === 'string' ? JSON.stringify([t.id, t.arg ?? null]) : undefined;

/** Les Facultatifs d'`optionals` posables sur qui porte déjà `portes` : ni note, ni Trait qu'il porte à l'identique
 *  (`cleDuTrait`). Une pose à fourchette ou à formule, dont la valeur tirée ne se retrouve pas, est portée dès que son id
 *  et son argument le sont. LDB 76 l.44-45 ; #6006 */
export const facultatifsOfferts = (optionals: readonly OptionalEntry[], portes: readonly unknown[]): Exclude<OptionalEntry, OptionalNote>[] => {
  const deja = new Set(portes.map(cleDuTrait));
  const designes = new Set(portes.map(designationDuTrait));
  return optionals.filter((o): o is Exclude<OptionalEntry, OptionalNote> => !isOptionalNote(o)
    && !(o.plage !== undefined || (o.value !== undefined && typeof o.value !== 'number') ? designes.has(designationDuTrait(o)) : deja.has(cleDuTrait(o))));
};

/** Nom canonique seul (raccourci pour les lookups Codex/registre). */
export const statName = (raw: string): string => parseStatEntry(raw).name;
