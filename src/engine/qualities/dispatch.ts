/**
 * Dispatcher PUR des qualités d'objet : lit les `QualityInstance` STRUCTURÉES (`{id, value?, arg?}`) portées
 * par l'objet (jamais une chaîne « id value » re-parsée), résout leur donnée mécanique PAR ID, puis expose
 * des helpers que combat.ts/`items/`/`combat/` appellent au lieu de tester des chaînes en dur. Aucune
 * mutation. Accepte tout porteur de `qualities` (Weapon ou ItemInstance).
 *
 * La MÉCANIQUE de chaque qualité vit dans `qualities.json`, lue PAR ID —
 * `passive: OpPassive[]` (weaponRollMod/weaponDamageMod/armourPierce/critOnRoll/multiplieLesBlessures/confereDesQualites/testMod) pour les
 * modificateurs, `capabilities` pour les drapeaux irréductibles.
 */
import { partieDuBrasInutilisable } from '../bras';
import { brasDeLaMain, type HitLocation } from '../localisations';
import {
  effectRef,
  type Combatant,
  type EffectSource,
  type ItemInstance,
  type Weapon,
  type QualityInstance,
  type SommeilDeRune,
  type ArmourBypass,
  type ModLine,
  type LigneDeDR,
  type LigneDeSource,
} from '../types';
import type { DefenseMode } from '../modeDeCombat';
import type { QualityId } from './ids';
import type { QualityDef } from './types';
import type { TrappingTypeId } from '../../data/schemas/trappings.types';
import { tuSi, type CibleEnVue } from '../ruleRefs';
import { cibleEnVue } from '../../data/schemas/catalogue/libelles';
import { t } from '../../i18n';
import type { QualityCapabilities } from '../../data/schemas/defs/objets/qualities';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, entreeDuCoeurDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { critTableKeyFor } from '../../data/schemas/catalogue/criticals';
import { genreDArtefactDe, groupeDeLArme, objetOuvre, qualityInstance, supportRunique } from '../../data/schemas/catalogue/objets';
import type { QualityRef } from '../../data/schemas/grammaire/reference';
import type { RaisonDuRefus } from '../raisonsDuRefus';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { loadRegister, weaponLoaded } from '../weaponLoad';
import { versionDeLInstance, type SizeCategory } from '../size';
import { garanti } from '../../lib/garanti';
import { refKey } from '../careerSlots';
import { groupMatch } from '../groups';
import { viseParLePassif, type CoupPorte } from '../enversDuPassif';
import { avecLArgument, type ArgumentDInstance } from '../marcheDuFlux';
import { flowFromEffects, spellEffectOps } from '../flowCore';

type QualityData = EntreeDuDataset<'qualities'>;
type GriefDeQualite = NonNullable<QualityData['grief']>;
type EffetDeQualite = NonNullable<QualityData['effects']>[number];
type ClauseDObjet = NonNullable<QualityData['selonLObjet']>[number];

/** Tout porteur de qualités (Weapon ou ItemInstance) — seul `qualities` est requis ; `weaponGroup`/
 *  `subType` (`groupeDeLArme` = Groupe d'objet) donnent accès aux qualités de FAMILLE.
 *  `noFamilyQualities` bloque cette fusion SANS effacer `subType`/`weaponGroup` (cf. `Weapon.noFamilyQualities` —
 *  la compétence/talent lus par `subType` restent intacts pour un profil qui remplace la liste de qualités).
 *  `removedQualities`/`removedTypes` : qualités NEUTRALISÉES par une altération (op `augmentWeapon`,
 *  VDM 33 *Défaut*) — retirées APRÈS la fusion de famille ; `passive` : ops passives conférées par cette
 *  même altération, lues au MÊME point que le `passive` d'un Atout de registre (`weaponPassiveOps`). */
export type QualityCarrier = { qualities: QualityInstance[]; weaponGroup?: string | null; subType?: string | null; noFamilyQualities?: boolean;
  removedQualities?: string[]; removedTypes?: ('atout' | 'defaut')[]; defautsEmpires?: true; passive?: OpPassive[]; passifDArme?: OpPassive[]; visiereOuverte?: true;
  /** La magie de l'objet dort (`ItemInstance.magieEndormie`) : ses Qualités propres d'objet magique n'agissent pas. */
  magieEndormie?: ItemInstance['magieEndormie']
  /** Le type d'arme de l'objet : `type` d'une `Weapon`, `kind` d'un `ItemInstance`, lus par `selonLObjet`. */
  type?: string; kind?: string;
  /** La forme de l'arme, à défaut celle de sa fiche (`trappingId`), lue par `selonLObjet`. */
  shape?: Weapon['shape'];
  /** L'état de l'objet (`ItemInstance.etat`), lu par `selonLObjet`. */
  etat?: { id: string };
  /** L'id du catalogue de l'objet, dont se lit la forme d'une rune. */
  trappingId?: string };

/** Un objet qui nomme les lignes de DR de ses passifs : son libellé et son trapping de catalogue. */
type ObjetALignes = QualityCarrier & { label: string; trappingId?: string; nomTu?: string };

/** Le renvoi des lignes que nomme l'objet `w`. */
const renvoiDesLignes = (w: ObjetALignes): CibleEnVue | undefined => (w.trappingId ? cibleEnVue(tuSi(w.nomTu !== undefined, { category: 'trappings', id: w.trappingId })) : undefined);

/** Une qualité résolue présente sur un objet : sa définition de registre (libellé), son id STABLE, sa
 *  donnée mécanique (`qualities.json` → passive/capabilities/effects) et son Indice éventuel. */
export interface ResolvedQuality {
  def: QualityDef;
  /** La fiche que l'affichage montre pour elle : la sienne, ou comment l'apprendre quand le groupe l'ignore (`QualityInstance.tue`). */
  ref: CibleEnVue;
  /** id STABLE (slug) de la qualité — clé de lecture de la mécanique dans la donnée. */
  id: string;
  /** Donnée mécanique (`qualities.json`), ses passifs et ceux de ses clauses paramétrés par l'argument de l'instance (`passifsDeLInstance`) — `undefined` si la qualité n'a pas d'entrée de données. */
  data?: QualityData;
  /** Drapeaux/marqueurs de capacité : `data.capabilities` et ceux de ses clauses à cet objet (`selonLObjet`). */
  caps?: QualityCapabilities;
  /** Les ops passives que la Qualité donne à CET objet, celles de ses clauses comprises : seule lecture de ses passifs. */
  passive: OpPassive[];
  /** Les effets déclenchés que la Qualité donne à CET objet, ceux de ses clauses compris : seule lecture de ses effets. */
  effects: EffetDeQualite[];
  /** Indice porté par la référence (`QualityInstance.value`) — paramètre les effets de la qualité
   *  (`noyau/triggeredEffects::withArg`, template `$indice`) et son affichage (`qualityRefLabel`). */
  indice?: number;
  /** La référence elle-même, copie FRAÎCHE (`{id, value?, arg?}` ou majorée `{id, majoration}`) : ce que relit tout site qui
   *  affiche la qualité (`qualityRefLabel`) ou la recopie sur un autre porteur. */
  instance: QualityInstance;
}

/** La Qualité `q` en source d'un effet, tue quand le groupe l'ignore. */
export const sourceDeLaQualite = ({ id, instance: { tue } }: ResolvedQuality): EffectSource & { kind: 'qualite' } => tuSi(!!tue, { kind: 'qualite', id });

/** Les passifs `passive` d'une Qualité ou d'un objet, leurs gabarits lus sur l'instance `p` (`avecLArgument`).
 *  ADE II 21 l.118-133, l.466 */
export const passifsDeLInstance = <P extends GameOp>(passive: readonly P[], p: ArgumentDInstance): P[] =>
  spellEffectOps(avecLArgument(flowFromEffects([{ type: 'ops', ops: [...passive] }]), p)) as P[];

/** SOURCE UNIQUE des ops PASSIVES d'ARME à consulter : celles des qualités présentes (`resolveQualities`),
 *  celles conférées par une ALTÉRATION de l'arme (`Weapon.passive`, op `augmentWeapon.passive` — VDM 28-33
 *  *Défaut*) et celles de l'arme de catalogue (`Weapon.passifDArme`, ZI 44 l.61). Tout lecteur de passif
 *  d'arme passe ICI. Celles qui visent une cible (`envers`) n'y sont que sur un `coup` porté à elle. */
export function weaponPassiveOps(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus(), coup: CoupPorte = HORS_DU_COUP): GameOp[] {
  if (!w) return [];
  return [...resolveQualities(w, cat).flatMap((r) => r.passive), ...(w.passive ?? []), ...(w.passifDArme ?? [])].filter((op) => joueSurLeCoup(op, coup, cat));
}

/** Les Qualités que gagne l'arme `w` de `attaquant` sur ce coup : par ses propres passifs, et par `recus`, ceux du porteur.
 *  EER 010 l.539 ; DPG 21 l.91 */
export const qualitesGagnees = (w: QualityCarrier & Pick<Weapon, 'type'>, recus: readonly { op: OpPassive }[], coup: CoupPorte, cat: Catalogue): QualityRef[] =>
  [...weaponPassiveOps(w, cat, coup), ...recus.map(({ op }) => op).filter((op) => joueSurLeCoup(op, coup, cat))]
    .flatMap((op) => (op.op === 'confereDesQualites' && (op.genre ?? w.type) === w.type ? op.qualities : []));

/** Les PA que l'arme `w` ignore en plus quand elle a déjà les Qualités que les passifs `recus` lui donnent sur ce coup.
 *  DPG 21 l.91 */
export const armureIgnoreeEnPlus = (w: QualityCarrier & Pick<Weapon, 'type'>, recus: readonly { op: OpPassive }[], coup: CoupPorte, cat: Catalogue): OpPassive[] =>
  recus.flatMap(({ op }) => (op.op === 'confereDesQualites' && op.armureSiDeja !== undefined && (op.genre ?? w.type) === w.type && joueSurLeCoup(op, coup, cat)
    && op.qualities.every((q) => hasQuality(w, q.id, cat)) ? [{ op: 'armourPierce', amount: 0, bypass: op.armureSiDeja }] : []));

/** Aucun coup n'est porté : aucun passif qui vise une cible ne joue. */
const HORS_DU_COUP: CoupPorte = { attaquant: undefined, cible: null };

const joueSurLeCoup = (op: GameOp, coup: CoupPorte, cat: Catalogue): boolean =>
  (op.op !== 'weaponRollMod' && op.op !== 'weaponDamageMod' && op.op !== 'multiplieLesBlessures' && op.op !== 'confereDesQualites') || viseParLePassif(op, coup, cat);

/** La magie de l'objet `it` dort-elle, tout entière (`magieEndormie`) ou par une de ses runes (`QualityInstance.rune`) ?
 *  ADE II 21 l.159-172 ; DPG 33 l.37, l.43 */
export const uneMagieDort = (it: Pick<QualityCarrier, 'magieEndormie' | 'qualities'>): boolean =>
  it.magieEndormie !== undefined || !!it.qualities?.some((q) => q.rune?.dort);

/** Les Qualités propres de `w` qui agissent : toutes, hors une rune qui dort et celles d'objet magique quand sa magie dort.
 *  ADE II 21 l.159-172 ; DPG 33 l.37, l.43 */
const propresEveillees = (w: QualityCarrier, cat: Catalogue): QualityInstance[] =>
  (uneMagieDort(w) ? w.qualities.filter((q) => !q.rune?.dort && (w.magieEndormie === undefined || !entreeDe('qualities', q.id, cat)?.capabilities?.objetMagique)) : w.qualities ?? []);

/** L'instance `q`, éveillée. */
const reveillee = (q: QualityInstance): QualityInstance => (q.rune?.dort ? { ...q, rune: { ...q.rune, dort: undefined } } : q);

/** La magie de la fiche de l'objet `it` dort-elle : un artefact du catalogue, sa magie endormie ? ADE II 21 l.25-36, l.159-172 */
export const magieDeFicheEndormie = (it: Pick<ItemInstance, 'artefact' | 'magieEndormie'>): boolean =>
  it.artefact !== undefined && it.magieEndormie !== undefined;

/** Ce qui endort la magie de l'objet `it`, si le groupe le connaît : ce qui l'endort tout entière, sinon le sommeil d'une de ses runes. */
export function raisonDuSommeil({ identified, magieEndormie: cause, qualities }: Pick<ItemInstance, 'identified' | 'magieEndormie' | 'qualities'>): NonNullable<ItemInstance['magieEndormie']> | SommeilDeRune | null {
  if (cause === undefined) return qualities.find((q) => q.rune?.dort && !q.tue)?.rune?.dort ?? null;
  const sienne = cause.category === 'qualities' ? qualities.find((q) => q.id === cause.id) : undefined;
  return (sienne ? sienne.tue : identified === false) ? null : cause;
}

/** Les griefs que valent à son porteur les Qualités de l'objet `it`, sa magie endormie comprise : aucun de celles qu'une
 *  Qualité `sauf` de l'objet délie. ADE II 21 l.160, l.359, l.361 */
export const griefsDeLObjet = (it: Pick<ItemInstance, 'qualities'>, cat: Catalogue): GriefDeQualite[] =>
  it.qualities.flatMap((q) => {
    const grief = entreeDe('qualities', q.id, cat)?.grief;
    return grief && !grief.sauf?.some((s) => it.qualities.some((autre) => autre.id === s)) ? [grief] : [];
  });

/** Les ops passives que la fiche de l'objet `it` donne à son porteur ; aucune d'un artefact dont la magie dort. */
export const passifsDeLaFiche = (it: Pick<ItemInstance, 'artefact' | 'magieEndormie' | 'passive'>): readonly OpPassive[] =>
  (magieDeFicheEndormie(it) ? [] : it.passive ?? []);

/** Les Qualités de l'arme `w` et celles qui dorment en l'objet `source` dont elle se projette : ce qu'elle est. */
export const qualitesDeLArmeEtDeSonObjet = (w: QualityCarrier, source: QualityCarrier | undefined, cat: Catalogue): ResolvedQuality[] => {
  if (!source || !uneMagieDort(source)) return resolveQualities(w, cat);
  const eveillees = new Set(propresEveillees(source, cat));
  return resolveQualities({ ...w, qualities: [...w.qualities, ...source.qualities.filter((q) => !eveillees.has(q)).map(reveillee)] }, cat);
};

/** L'objet `it` tel que l'arme qu'il devient le lit : sans la magie qui y dort, ses Qualités d'objet magique et, pour un
 *  artefact, les effets d'arme de sa fiche. ADE II 21 l.159-172, l.212 */
export function sansMagieEndormie<T extends Pick<ItemInstance, 'artefact' | 'magieEndormie' | 'onHitEffects' | 'passifDArme' | 'qualities'>>(it: T, cat: Catalogue): T {
  if (!uneMagieDort(it)) return it;
  return { ...it, qualities: propresEveillees(it, cat), ...(magieDeFicheEndormie(it) ? { onHitEffects: undefined, passifDArme: undefined } : {}) };
}

/** Les Qualités que l'objet `w` A, que sa magie dorme ou non : ce qu'il est, là où `resolveQualities` dit ce qui agit. */
export const qualitesDeLObjet = (w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] =>
  resolveQualities(w && uneMagieDort(w) ? { ...w, magieEndormie: undefined, qualities: w.qualities.map(reveillee) } : w, cat);

/** Qualités qui agissent sur l'objet, propres, de famille, gagnées visière ouverte et conférées (`confere`), chacune une fois par argument (`refKey`) sauf
 *  `repetable`, avec sa définition du catalogue si elle existe, dépliées selon l'objet (`selonLObjet`). LDB 60 l.26 ;
 *  LDB 62 l.300, l.321 ; ADE3 25 l.34 ; ADE II 21 l.214, l.222, l.341, l.363 ; DPG 33 l.19 */
export function resolveQualities(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): ResolvedQuality[] {
  if (!w) return [];
  const own = propresEveillees(w, cat);
  const propres = new Set(own.map((q) => refKey(q.id, q.arg)));
  const groupe = groupeDeLArme(w, cat);
  const familyQualities = w.noFamilyQualities ? [] : (entreeDe('weaponGroups', groupe, cat)?.qualities ?? []);
  const merged = [...own, ...familyQualities.filter((q) => !propres.has(refKey(q.id, q.arg))).map(qualityInstance)];
  if (!merged.length) return [];
  if (w.visiereOuverte) {
    const gagnees = merged.flatMap((q) => entreeDe('qualities', q.id, cat)?.capabilities?.visiere?.qualities ?? []);
    merged.push(...gagnees.filter((id) => !merged.some((q) => q.id === id)).map((id) => qualityInstance({ id })));
  }
  // VDM 28-33 ; ZI 44 l.85, l.101
  const removedIds = w.removedQualities?.length ? new Set(w.removedQualities) : undefined;
  const removedTypes = w.removedTypes?.length ? new Set(w.removedTypes) : undefined;
  const out: (ResolvedQuality & { clauses: ClauseDObjet[] })[] = [];
  const lues = new Set<string>();
  const retenir = (q: QualityInstance): void => {
    const data = ficheDeLInstance(q, cat);
    if (removedIds?.has(q.id) || (data?.polarite != null && removedTypes?.has(data.polarite))) return;
    const cle = refKey(q.id, q.arg);
    if (lues.has(cle) && !data?.capabilities?.repetable) return; // LDB 60 l.26 ; ADE II 21 l.214
    const clauses = clausesALObjet(data, w, cat, lues.has(cle) ? 0 : exemplairesDe(q, merged), q.arg);
    lues.add(cle);
    const caps = clauses.reduce<QualityCapabilities | undefined>((m, c) => (c.capabilities ? { ...m, ...c.capabilities } : m), data?.capabilities);
    const passive = [...(data?.passive ?? []), ...clauses.flatMap((c) => c.passive ?? [])];
    const effects = [...(data?.effects ?? []), ...clauses.flatMap((c) => c.effects ?? [])];
    const { tue } = q;
    out.push({ def: { key: tue ? t('ref.inconnue') : data?.label ?? q.id }, ref: cibleEnVue(tuSi(!!tue, { category: 'qualities', id: q.id })), id: q.id, data, caps, passive, effects, indice: q.value, instance: { ...q }, clauses });
  };
  merged.forEach(retenir);
  for (const q of out.flatMap((r) => qualitesConferees(r.data, r.clauses).map((c) => (r.instance.tue ? { ...c, tue: r.instance.tue } : c)))) if (!lues.has(refKey(q.id, q.arg))) retenir(q); // ADE II 21 l.214
  const ecartees = new Set<string>(out.flatMap((r) => [...(r.caps?.beats ?? []), ...r.clauses.flatMap((c) => c.remove ?? [])]));
  return indicesBaisses(out.filter((r) => !ecartees.has(r.id)).map(({ clauses: _clauses, ...r }) => r));
}

/** Les Qualités `qualites` d'un objet, l'Indice de chacune baissé par les autres (`baisseDIndice`), sans celle qu'il quitte. DPG 34 l.395 */
function indicesBaisses(qualites: ResolvedQuality[]): ResolvedQuality[] {
  const baisses = qualites.flatMap((r) => r.caps?.baisseDIndice ?? []);
  if (!baisses.length) return qualites;
  return qualites.flatMap((r) => {
    const siennes = baisses.filter((b) => b.quality.id === r.id);
    if (!siennes.length || r.indice === undefined) return [r];
    const plancher = siennes.some((b) => b.jamaisAZeroAvec && qualites.some((q) => q.id === b.jamaisAZeroAvec!.id)) ? 1 : 0;
    const indice = Math.min(r.indice, Math.max(r.indice - siennes.reduce((n, b) => n + b.de, 0), plancher));
    return indice > 0 ? [{ ...r, indice }] : [];
  });
}

/** La fiche de l'instance `q`, ses passifs et ceux de ses clauses paramétrés par son argument et son Indice. ADE II 21 l.118-133 ;
 *  RM 05 l.235-237 */
function ficheDeLInstance(q: QualityInstance, cat: Catalogue): QualityData | undefined {
  const fiche = entreeDe('qualities', q.id, cat);
  if (!fiche || (q.arg === undefined && q.value === undefined)) return fiche;
  const parametrer = <D extends { passive?: OpPassive[] }>(d: D): D => (d.passive ? { ...d, passive: passifsDeLInstance(d.passive, { arg: q.arg, valeur: q.value }) } : d);
  return { ...parametrer(fiche), ...(fiche.selonLObjet ? { selonLObjet: fiche.selonLObjet.map(parametrer) } : {}) };
}

/** Le nombre d'exemplaires de `q` parmi les Qualités `qualites` d'un objet. DPG 33 l.19 */
const exemplairesDe = (q: QualityInstance, qualites: readonly QualityInstance[]): number =>
  qualites.filter((x) => refKey(x.id, x.arg) === refKey(q.id, q.arg)).length;

/** Les Qualités qu'une Qualité `q` donne à son objet, d'elle-même et par ses `clauses`. ADE II 21 l.214, l.222, l.363 */
const qualitesConferees = (q: QualityData | undefined, clauses: readonly ClauseDObjet[]): QualityInstance[] =>
  [...(q?.confere ?? []), ...clauses.flatMap((c) => c.confere ?? [])].map(qualityInstance);

/** La catégorie de catalogue de chaque genre d'instance (`ItemKind`), l'inverse de `kindOf`. */
const CATEGORIES: Readonly<Record<ItemInstance['kind'], TrappingTypeId>> = { melee: 'melee', distance: 'distance', armor: 'armor', ammo: 'ammunition', misc: 'trapping' };

/** Les clauses de `q`, d'argument `arg`, que l'objet `w` remplit, à son `exemplaires`-ième exemplaire ; 0, celui d'un exemplaire déjà lu. */
function clausesALObjet(q: QualityData | undefined, w: QualityCarrier, cat: Catalogue, exemplaires: number, arg?: string): ClauseDObjet[] {
  if (!q?.selonLObjet) return [];
  const genre = w.kind ?? w.type;
  const type = genre && CATEGORIES[genre as ItemInstance['kind']];
  const groupe = groupeDeLArme(w, cat);
  const forme = w.shape?.id ?? entreeDe('trappings', w.trappingId, cat)?.shape?.id;
  return q.selonLObjet.filter((c) => (c.exemplaires === undefined || exemplaires >= c.exemplaires) && (c.exemplairesMax === undefined || exemplaires <= c.exemplairesMax) && (c.type === undefined || c.type === type) && (c.groupes === undefined || c.groupes.some((g) => g === groupe))
    && (c.formes === undefined || c.formes.some((f) => f === forme)) && (c.etat === undefined || c.etat.id === w.etat?.id) && (c.domain === undefined || c.domain.id === arg));
}

/** Ce qui empêche l'objet `w` de recevoir la Qualité `id`, ou `null` : son Groupe l'exclut, ou une de ses Qualités, ou les
 *  règles des runes (`refusDeLaRune`). ADE II 21 l.349, l.369 ; DPG 33 l.17-43 */
export function qualiteRefusee(w: QualityCarrier, id: string, cat: Catalogue): RaisonDuRefus | null {
  const data = entreeDe('qualities', id, cat);
  const { groupesExclus = [], exclut = [] } = data ?? {};
  const groupe = groupeDeLArme(w, cat);
  if (groupesExclus.some((g) => g === groupe) || (exclut.length > 0 && qualitesDeLObjet(w, cat).some((r) => exclut.some((e) => e === r.id)))) return { motif: 'qualiteInadmise', qualite: { id } };
  return data?.rune ? refusDeLaRune(w, data, cat) : null;
}

/** Ce qui empêche l'objet `w` de recevoir la rune `q` : un support d'une autre forme, la magie d'un objet sans rune hors de
 *  celle de sa seule matière, ou le nombre de ses runes et de ses runes maîtresses (fiche `runes-naines-regles`).
 *  DPG 33 l.17, l.29-33, l.43 */
function refusDeLaRune(w: QualityCarrier, q: QualityData, cat: Catalogue): RaisonDuRefus | null {
  const objet = objetOuvre(w, cat);
  if (objet && !q.artefacts?.some((genre) => supportRunique(genre, objet, cat))) return { motif: 'runeHorsForme', qualite: { id: q.id } };
  const { parObjet, majeuresParObjet } = garanti(entreeDe('regles', 'runes-naines-regles', cat)?.runesNaines, 'runes-naines-regles', 'nombre de runes d’un objet');
  const runes = w.qualities.flatMap(({ id }) => entreeDe('qualities', id, cat)?.rune ?? []);
  if (!runes.length && capacitesDeLObjet(w, cat).some(({ id }) => !entreeDe('qualities', id, cat)?.capabilities?.matiereSeule)) return { motif: 'dejaMagique' };
  if (runes.length >= parObjet) return { motif: 'runesAuMaximum', max: parObjet };
  return q.rune?.majeure && runes.filter((r) => r.majeure).length >= majeuresParObjet ? { motif: 'runesMajeuresAuMaximum', max: majeuresParObjet } : null;
}

/** La Qualité `q` compte-t-elle parmi les capacités magiques d'un artefact ? ADE II 21 l.214 ; VDM 78 l.13 */
const estCapacite = (q: QualityData | undefined): boolean => !!q?.capabilities?.objetMagique && !q.malediction;

/** Les capacités magiques de `w` : ses Qualités propres d'objet magique qu'aucune autre des siennes ne confère.
 *  ADE II 21 l.214, l.249, l.369 */
export function capacitesDeLObjet(w: QualityCarrier, cat: Catalogue): QualityInstance[] {
  const propres = w.qualities ?? [];
  const conferees = new Set(propres.flatMap((q) => { const data = entreeDe('qualities', q.id, cat); return qualitesConferees(data, clausesALObjet(data, w, cat, exemplairesDe(q, propres), q.arg)).map((x) => refKey(x.id, x.arg)); }));
  return propres.filter((q) => estCapacite(entreeDe('qualities', q.id, cat)) && !conferees.has(refKey(q.id, q.arg)));
}

/** Ce qui empêche `w` de recevoir encore la Qualité `q`, ou `null` : il la refuse (`qualiteRefusee`), il l'a déjà sans qu'elle
 *  se répète, ou elle ferait dépasser le nombre de ses capacités magiques (fiche `creation-d-artefact`).
 *  ADE II 21 l.214, l.249, l.349, l.369 */
export function qualiteSuperflue(w: QualityCarrier, q: QualityInstance, cat: Catalogue): RaisonDuRefus | null {
  const capacites = entreeDe('qualities', q.id, cat)?.capabilities;
  const refus = qualiteRefusee(w, q.id, cat);
  if (refus) return refus;
  if (!capacites?.repetable && qualitesDeLObjet(w, cat).some((r) => refKey(r.id, r.instance.arg) === refKey(q.id, q.arg))) return { motif: 'qualiteDejaLa', qualite: { id: q.id } };
  if (!estCapacite(entreeDe('qualities', q.id, cat))) return null;
  const { capacitesMax } = garanti(entreeDe('regles', 'creation-d-artefact', cat)?.creationDArtefact, 'creation-d-artefact', 'création d’un artefact');
  return capacitesDeLObjet({ ...w, qualities: [...w.qualities, q] }, cat).length > capacitesMax ? { motif: 'capacitesAuMaximum', max: capacitesMax } : null;
}

/** La Qualité `q` va-t-elle à l'objet `it` : de son genre d'artefact, avec un contenu qui y joue, et que rien n'y refuse
 *  (`qualiteSuperflue`) ? VDM 78 l.11-139 ; ADE II 21 l.25-36 */
export function vaALObjet(it: ItemInstance, q: QualityInstance, cat: Catalogue): boolean {
  const fiche = entreeDe('qualities', q.id, cat);
  const genre = genreDArtefactDe({ categorie: CATEGORIES[it.kind], shield: entreeDe('trappings', it.trappingId, cat)?.shield, artefact: it.artefact }, cat)?.id;
  if (!fiche || (fiche.artefacts && !fiche.artefacts.some((a) => a === genre))) return false;
  const joue = !fiche.selonLObjet || !!fiche.effects?.length || !!fiche.passive?.length || !!fiche.confere?.length || clausesALObjet(fiche, it, cat, 1).length > 0;
  return joue && qualiteSuperflue(it, q, cat) === null;
}

/** La Qualité `id` de l'objet `w` en source d'un effet. */
export const sourceDeSaQualite = (w: QualityCarrier | undefined, id: string, cat: Catalogue): EffectSource & { kind: 'qualite' } =>
  resolveQualities(w, cat).filter((q) => q.id === id).map(sourceDeLaQualite)[0] ?? { kind: 'qualite', id };

/** L'objet possède-t-il la qualité d'`id` STABLE (`QualityId`) ? Compare par id (≠ littéral FR). */
export function hasQuality(w: QualityCarrier | undefined, id: QualityId, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.id === id);
}

/** Indice de la qualité d'`id` sur l'objet (ex. Solide/Recharge → N), ou undefined si absente/sans Indice. */
export function qualityIndice(w: QualityCarrier | undefined, id: QualityId, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  return resolveQualities(w, cat).find((r) => r.id === id)?.indice;
}

/** Les PA que l'arme `w` retire à plat (`armourPierce.amount`, Perforante 1). LDB 62 l.268 */
export const reductionDArmure = (w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number =>
  weaponPassiveOps(w, cat).reduce((n, op) => (op.op === 'armourPierce' ? n + op.amount : n), 0);

/** Bypass d'armure déclarés par les qualités PRÉSENTES sur l'objet (Perforante `bypass:'nonMetal'`,
 *  LDB 62 l.268) — lu via `weaponPassiveOps` (altérations d'arme comprises). Un objet peut cumuler plusieurs
 *  bypass (qualité + `Weapon.bypass` d'enchantement) : chacun est appliqué au reliquat, cf. `woundsCalc`. */
export function qualityArmourBypasses(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): ArmourBypass[] {
  return weaponPassiveOps(w, cat)
    .filter((op): op is Extract<GameOp, { op: 'armourPierce' }> => op.op === 'armourPierce' && op.bypass != null)
    .map((op) => op.bypass!);
}

/** Les modificateurs que l'objet `w` donne au jet que retient `joue`, une ligne par Qualité, ses exemplaires sommés, puis celle de
 *  l'objet pour ses propres passifs. */
function lignesDeJetDeLObjet(w: ObjetALignes, joue: (op: Extract<GameOp, { op: 'weaponRollMod' }>) => boolean, cat: Catalogue): ModLine[] {
  const ligne = (label: string, ref: ModLine['ref'], ops: readonly GameOp[]): ModLine[] => {
    const value = ops.reduce((n, op) => (op.op === 'weaponRollMod' && joue(op) ? n + modAuJet(op) : n), 0);
    return value ? [{ label, famille: 'jet', value, ref }] : [];
  };
  const qualites = resolveQualities(w, cat);
  return [
    ...[...new Set(qualites.map((r) => r.id))].flatMap((id) => {
      const siennes = qualites.filter((r) => r.id === id);
      return ligne(siennes[0].def.key, siennes[0].ref, siennes.flatMap((r) => r.passive));
    }),
    ...ligne(w.label, renvoiDesLignes(w), [...(w.passive ?? []), ...(w.passifDArme ?? [])]),
  ];
}

/** Les modificateurs au jet d'attaque que l'arme `w` donne sur le coup `coup`. LDB 62 l.290 ; DPG 34 l.53, l.71 */
export const lignesDAttaqueDeLObjet = (w: ObjetALignes, coup: CoupPorte, cat: Catalogue = catalogueDuProcessus()): ModLine[] =>
  lignesDeJetDeLObjet(w, (op) => op.phase === 'attaque' && joueSurLeCoup(op, coup, cat), cat);

/** Les modificateurs au jet de parade que l'arme `w` donne à son porteur (phase `paradeDuDefenseur`), une ligne par Qualité.
 *  VDM 78 l.23, l.60 */
export const lignesDeParadeDeLObjet = (w: ObjetALignes, cat: Catalogue): ModLine[] => lignesDeJetDeLObjet(w, (op) => op.phase === 'paradeDuDefenseur', cat);

/** Les modificateurs au Test de recharge que donne l'objet `w`, l'arme ou la munition qu'elle charge. AA 64 l.15 */
export const lignesDeRechargeDeLObjet = (w: ObjetALignes, cat: Catalogue): ModLine[] =>
  lignesDeJetDeLObjet(w, (op) => op.phase === 'rechargement' && joueSurLeCoup(op, HORS_DU_COUP, cat), cat);

/** Une qualité de l'arme déclenche-t-elle un Critique pour ce jet ? (Empaleuse `critOnRoll` multiple de 10). */
export function qualityCritTriggered(w: QualityCarrier | undefined, roll: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  for (const op of weaponPassiveOps(w, cat)) if (op.op === 'critOnRoll' && !op.subi && roll % op.mod === op.equals) return true;
  return false;
}

type RollPhase = Extract<GameOp, { op: 'weaponRollMod' }>['phase'];
/** Le modificateur au jet d'un `weaponRollMod`, son Indice déjà substitué (`opAvecLArgument`). */
function modAuJet({ flatMod = 0 }: Extract<GameOp, { op: 'weaponRollMod' }>): number {
  if (typeof flatMod === 'string') throw new Error('`weaponRollMod.flatMod` : Indice non substitué.');
  return flatMod;
}
/** Somme des modificateurs de valeur des `weaponRollMod` d'une PHASE de jet de combat sur les qualités présentes. */
function rollModSum(w: QualityCarrier | undefined, phase: RollPhase, cat: Catalogue): number {
  let n = 0;
  for (const op of weaponPassiveOps(w, cat)) if (op.op === 'weaponRollMod' && op.phase === phase) n += modAuJet(op);
  return n;
}

/** Les lignes de DR des `weaponRollMod` d'une PHASE de jet de combat, hors de tout coup précis. */
const lignesDeLaPhase = (w: ObjetALignes | undefined, phase: RollPhase, cat: Catalogue): LigneDeDR[] =>
  (w ? lignesDeDRDeLObjet(w, (op) => op.phase === phase && joueSurLeCoup(op, HORS_DU_COUP, cat), cat) : []);

/** Les sources d'Avantage des passifs qui inversent le jet de `phase` de l'arme `w` sur le coup `coup`, une par Qualité.
 *  ADE II 21 l.246 ; DPG 34 l.103 ; LSS 05 l.61 ; LSS 10 l.55 ; LSS 25 l.37 */
export function inversionsDeLArme(w: QualityCarrier | undefined, phase: RollPhase, coup: CoupPorte, cat: Catalogue): LigneDeSource[] {
  return resolveQualities(w, cat).filter((r) => r.passive.some((op) => op.op === 'weaponRollMod' && !!op.inversion && op.phase === phase && joueSurLeCoup(op, coup, cat)))
    .map((r) => ({ label: r.def.key, famille: 'jet', ref: r.ref, sens: 'avantage', cause: `qualities/${r.id}` }));
}

/** Les lignes de DR de la PARADE (Test opposé) : passifs de parade de l'arme du défenseur (Déséquilibrée −1) et de
 *  l'arme de l'attaquant (À Enroulement −1). */
export function parryDRAdjust(
  defenderWeapon: ObjetALignes | undefined,
  attackerWeapon: ObjetALignes | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  return [...lignesDeLaPhase(defenderWeapon, 'paradeDuDefenseur', cat), ...lignesDeLaPhase(attackerWeapon, 'paradeAdverse', cat)];
}

/** Les lignes de DR du Test d'ATTAQUE avec l'arme. La phase `attack` s'applique que le Test soit réussi ou raté
 *  (Imprécise -1, LDB 62 l.321) ; la phase `attaqueReussie` n'entre QUE sur un Test réussi (Pointue +1,
 *  LDB 62 l.286) — d'où `success`. Inclut le sous-effectif d'une Arme d'équipe d'Indice ≥ 3 (Imprécise,
 *  Aux Armes p.124). */
export function attackDRAdjust(w: ObjetALignes | undefined, success: boolean, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  return [
    ...lignesDeLaPhase(w, 'attaque', cat), ...(success ? lignesDeLaPhase(w, 'attaqueReussie', cat) : []),
    ...(w && crewedTeamIndice(w, cat) >= 3 ? lignesDeLaPhase({ label: w.label, qualities: [{ id: 'imprecise' }] }, 'attaque', cat) : []),
  ];
}

/** Le modificateur d'Initiative de combat des `weaponRollMod` de phase `initiative` de l'arme `w`. CRB 086 l.224 */
export function initiativeAdjust(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return rollModSum(w, 'initiative', cat);
}

/** Ce que l'arme `w` ajoute à la Caractéristique d'Initiative en combat. ADE II 21 l.222 */
export function ajoutALInitiativeEnCombat(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return rollModSum(w, 'caracteristiqueDInitiative', cat);
}

/** Les lignes de DR de TOUT Test de défense (Parade ET Esquive) contre l'arme de l'attaquant (Lente +1, LDB 62 l.329 ; empirée, VDM 33 l.96). */
export function vsDefenseDRAdjust(attackerWeapon: ObjetALignes | undefined, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!attackerWeapon) return [];
  const empirees = attackerWeapon.defautsEmpires ? resolveQualities(attackerWeapon, cat).filter((r) => r.caps?.slowStrike).map(({ id }) => ({ id })) : [];
  return [attackerWeapon, { label: attackerWeapon.label, qualities: empirees }].flatMap((w) => lignesDeLaPhase(w, 'defenseAdverse', cat));
}

/** L'arme peut-elle tirer au Combat rapproché (Atout Pistolet) ? */
export function canFireWhileEngaged(w: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!w && w.type === 'distance' && resolveQualities(w, cat).some((r) => r.caps?.canFireWhileEngaged);
}

/** Un Test de Corps à corps raté avec l'arme `w` compte-t-il comme réussi à 0 DR ? DPG 34 l.109 */
export const compteLEchecReussi = (w: QualityCarrier | undefined, cat: Catalogue): boolean =>
  weaponPassiveOps(w, cat).some((op) => op.op === 'weaponRollMod' && !!op.reussiteANul);

/** L'objet est-il insensible aux dégâts/destruction (Incassable) ? (remplace les regex /incassable/i). */
export function isUnbreakable(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.caps?.unbreakable);
}

/** Les lignes de DR des passifs `weaponRollMod` que `retient` garde parmi les sources de `weaponPassiveOps` de l'objet `w`,
 *  chacune nommée par sa qualité, sinon par l'objet. */
function lignesDeDRDeLObjet(w: ObjetALignes, retient: (op: Extract<GameOp, { op: 'weaponRollMod' }>) => boolean, cat: Catalogue): LigneDeDR[] {
  const ligne = (op: GameOp, label: string, ref: LigneDeDR['ref']): LigneDeDR[] =>
    (op.op === 'weaponRollMod' && op.drMod && retient(op) ? [{ label, famille: 'jet', dr: op.drMod, ref }] : []);
  const objet = renvoiDesLignes(w);
  return [
    ...resolveQualities(w, cat).flatMap((r) => r.passive.flatMap((op) => ligne(op, r.def.key, r.ref))),
    ...[...(w.passive ?? []), ...(w.passifDArme ?? [])].flatMap((op) => ligne(op, w.label, objet)),
  ];
}

/** Les lignes de DR d'un Test raté utilisant l'objet `w` (LDB 60 l.22, l.58) : ses passifs de phase `testRate` ; aucune si
 *  le Test est réussi. */
export function lignesDuTestRateALObjet(w: ObjetALignes | undefined, success: boolean, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  return success || !w ? [] : lignesDeDRDeLObjet(w, (op) => op.phase === 'testRate', cat);
}

/** Les lignes de DR de tout Test fait avec l'objet `w` : ses passifs de phase `toutTest` dont la `presence` se vérifie devant les
 *  `presents`, les Groupes de chaque autre personne présente. ADE II 21 l.168 */
export function lignesDuTestALObjet(w: ObjetALignes | undefined, presents: () => readonly (readonly string[])[], cat: Catalogue): LigneDeDR[] {
  if (!w) return [];
  const seulHors = (hors: readonly string[]) => presents().every((groupes) => hors.some((g) => groupMatch(g, groupes, cat)));
  return lignesDeDRDeLObjet(w, (op) => op.phase === 'toutTest' && (!op.presence || seulHors(op.presence.hors) === op.presence.seul), cat);
}

/** Indice d'équipage requis d'une Arme d'équipe (la valeur de la qualité `crewedTeam`), 0 si l'arme n'en a
 *  pas. PUR. Quand l'équipage RÉEL est modélisé (poste servi), `crewedFireWeapon` bake les Défauts effectifs
 *  et RETIRE la qualité → ces helpers ne voient plus d'Indice ici (déficit déjà appliqué). À défaut d'équipage
 *  modélisé (héros qui sert seul une pièce), l'Indice subsiste et l'arme est traitée comme maniée en solo. */
export function crewedTeamIndice(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return resolveQualities(w, cat).find((r) => r.caps?.crewedTeam !== undefined)?.indice ?? 0;
}

/** Pénalité par Défaut redoublé de la qualité d'Arme d'équipe de `w` (MDG 58 l.25) ; `undefined` sans elle. */
export function crewedTeamRedoublePenalty(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): QualityCapabilities['crewedTeam'] {
  return resolveQualities(w, cat).find((r) => r.caps?.crewedTeam !== undefined)?.caps?.crewedTeam;
}

/** LDB 62 l.333 ; AA 79 l.11-16 ; VDM 33 l.96 */
export function reloadDRTarget(w: (QualityCarrier & { reload?: number }) | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return (w?.reload ?? 0) * (crewedTeamIndice(w, cat) >= 2 ? 2 : 1) * (w?.defautsEmpires ? 2 : 1);
}

/** Ce que perd la PARADE contre l'arme de l'attaquant : −10 contre une arme Rapide si l'arme de parade ne l'est pas, ou ce
 *  que ses propres passifs en retirent, le plus fort des deux. LDB 62 l.300 ; DPG 34 l.115 */
export function rapideParryMod(
  attackerWeapon: QualityCarrier | undefined,
  parryWeapon: QualityCarrier | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const rapide = (w: QualityCarrier | undefined): boolean => resolveQualities(w, cat).some((r) => r.caps?.fastStrike);
  return Math.min(rapide(attackerWeapon) && !rapide(parryWeapon) ? -10 : 0, rollModSum(attackerWeapon, 'paradeAdverse', cat));
}

/** Les lignes de DR que gagnent ceux qui se défendent contre `attaquant` ralenti. CRB 070 l.448 */
export const drContreLeRalenti = (attaquant: Pick<Combatant, 'activeEffects'>): LigneDeDR[] =>
  (attaquant.activeEffects ?? []).flatMap((e) => (e.frappeEnDernier?.drAdverse ? [{ label: e.label, famille: 'circonstance', dr: e.frappeEnDernier.drAdverse, ref: cibleEnVue(effectRef(e)) }] : []));

/** `c` frappe-t-il en dernier dans le Round : une arme Lente active, ou un effet qui le ralentit. LDB 62 l.329 ; CRB 070 l.448 */
export function strikesLast(c: { weapons?: QualityCarrier[]; activeEffects?: Combatant['activeEffects'] }, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!c.activeEffects?.some((e) => e.frappeEnDernier) || (c.weapons ?? []).some((w) => resolveQualities(w, cat).some((r) => r.caps?.slowStrike));
}

/** Rapide (LDB 62 l.296-298) : le porteur peut attaquer hors de l'ordre d'Initiative (pré-emption gratuite). */
export function canStrikeFirst(weapons: QualityCarrier[] | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (weapons ?? []).some((w) => resolveQualities(w, cat).some((r) => r.caps?.fastStrike));
}

/** Dangereuse (LDB 62 l.313) : ce jet RATÉ avec cette arme inclut-il un chiffre de Maladresse
 *  (dizaines ou unités) ? Une Arme d'équipe d'Indice ≥ 4 maniée en sous-effectif devient Dangereuse
 *  (Aux Armes p.124) — seuil {9}. La Poudre imprégnée d'Aqshy (AA 64 l.29) élargit le seuil à {8,9}
 *  via `fumbleDigits` ; le seuil effectif est l'UNION des digits de toutes les qualités résolues. */
export function dangerousNine(w: QualityCarrier | undefined, roll: number, success: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  const digits = new Set<number>();
  for (const r of resolveQualities(w, cat)) {
    if (r.caps?.fumbleOn9) digits.add(9);
    for (const d of r.caps?.fumbleDigits ?? []) digits.add(d);
  }
  if (crewedTeamIndice(w, cat) >= 4 && !w?.removedQualities?.includes('dangereuse')) digits.add(9);
  if (w?.defautsEmpires && digits.size) digits.add(8); // VDM 33 l.96
  if (success || digits.size === 0) return false;
  return digits.has(roll % 10) || digits.has(Math.floor(roll / 10) % 10);
}

/** Chargeur (Indice) avant rechargement complet : À répétition (LDB 62 l.227/229) ou Salve (Aux Armes
 *  p.126) — l'arme tire Indice fois avant d'exiger un rechargement. undefined si l'arme n'en a pas. */
export function magazineSize(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const r = resolveQualities(w, cat).find((x) => x.caps?.magazine || x.caps?.salvo);
  return r ? r.indice ?? 1 : undefined;
}

/** Indice d'À répétition de `w`, undefined sans la qualité. CRB 086 l.296 ; LDB 62 l.227 */
function indiceDeRepetition(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const r = resolveQualities(w, cat).find((x) => x.caps?.magazine);
  return r ? r.indice ?? 1 : undefined;
}

/** Les coups restants au chargeur (`indiceDeRepetition`) de `arme` chargée de `porteur`, 0 sans la qualité ou vide.
 *  CRB 086 l.296 ; LDB 62 l.227 */
export function coupsRestants(porteur: Combatant, arme: Weapon, cat: Catalogue = catalogueDuProcessus()): number {
  return indiceDeRepetition(arme, cat) != null && weaponLoaded(porteur, arme) ? loadRegister(porteur, arme).chambered ?? 0 : 0;
}

/** La première qualité de `w` à capacité `cap`, et son Indice (1 sans Indice). */
export function qualiteACapacite(
  w: QualityCarrier | undefined, cap: keyof QualityCapabilities, cat: Catalogue,
): { qualite: ResolvedQuality; indice: number } | undefined {
  const qualite = resolveQualities(w, cat).find((x) => x.caps?.[cap]);
  return qualite && { qualite, indice: qualite.indice ?? 1 };
}

/** Le total de DR du Test étendu qui recharge `w` (`aRecharger`), 0 pour une arme sans recharge. LDB 62 l.333 ; CRB 086 l.294-296 */
export const indiceDeRecharge = (w: QualityCarrier | undefined, cat: Catalogue): number => qualiteACapacite(w, 'aRecharger', cat)?.indice ?? 0;

/** Ce que l'arme `w`, ses Qualités et ses altérations, ajoute au jet du Tableau des Critiques de la Blessure critique
 *  qu'elle inflige à `lieu` (`severiteDesCritiques`). ADE II 21 l.147 ; HEPG 30 l.45 */
export const severiteDesCritiquesDe = (w: (QualityCarrier & Pick<Weapon, 'severiteDesCritiques'>) | undefined, lieu: HitLocation, cat: Catalogue): number =>
  resolveQualities(w, cat).reduce((n, { caps }) => n + (caps?.severiteDesCritiques?.localisations.includes(critTableKeyFor(lieu)) ? caps.severiteDesCritiques.value : 0), w?.severiteDesCritiques ?? 0);

/** Indice de Protectrice de `w` contre `attaque`, majorations comprises (`protectriceMajoree`), 0 si la qualité `cap` est
 *  absente. LDB 62 l.294 ; CRB 087 l.32-40 ; ADE II 21 l.391-392 */
function indiceDeProtectrice(w: QualityCarrier | undefined, cap: 'parryAP' | 'paDeBouclier', attaque: Weapon['type'], cat: Catalogue): number {
  const qualites = resolveQualities(w, cat);
  const base = qualites.find((r) => r.caps?.[cap]);
  return base ? qualites.reduce((n, { caps }) => {
    const m = caps?.protectriceMajoree;
    return m && (m.contre === undefined || m.contre === attaque) ? n + m.value : n;
  }, base.indice ?? 1) : 0;
}

/** Protectrice (Indice) : PA conférés à TOUTES les localisations quand on OPPOSE l'attaque avec
 *  cette arme (LDB 62 l.294), ou au plus haut du bouclier du binôme (`bouclierDuBinome`, ZI 44 l.55). `undefined` si la
 *  qualité est absente des deux. */
export function protectriceQuiCompte(
  parryWeapon: Weapon | undefined, bouclierDuBinome: Weapon | undefined, attaque: Weapon['type'], cat: Catalogue = catalogueDuProcessus(),
): ObjetQuiProtege | undefined {
  return meilleureProtection([parryWeapon, bouclierDuBinome], 'parryAP', attaque, cat);
}

/** Ce qu'un objet tenu ajoute aux PA contre un coup : son Indice, aux `localisations` qu'il couvre (absentes : toutes). */
export interface ObjetQuiProtege {
  arme: Weapon | ItemInstance;
  pa: number;
  localisations?: HitLocation[];
}

/** Le premier des `objets` au plus haut Indice de la capacité `cap` contre `attaque`. */
const meilleureProtection = (
  objets: readonly (Weapon | undefined)[], cap: 'parryAP' | 'paDeBouclier', attaque: Weapon['type'], cat: Catalogue,
): ObjetQuiProtege | undefined =>
  objets.reduce<ObjetQuiProtege | undefined>((m, arme) => {
    const pa = indiceDeProtectrice(arme, cap, attaque, cat);
    return arme && pa > (m?.pa ?? 0) ? { arme, pa } : m;
  }, undefined);

/** `w` est le bouclier dont `c` a frappé (`Combatant.bouclierAFrappe`). CRB 087 l.40 */
export const bouclierQuiAFrappe = (c: Pick<Combatant, 'bouclierAFrappe'>, w: Pick<Weapon, 'uid'>): boolean =>
  c.bouclierAFrappe !== undefined && w.uid === c.bouclierAFrappe;

/** Ce que la fiche en vigueur d'une arme pèse de plus que celle du cœur, dont naît l'objet (`fichePourLeGabarit`). LRCC 21 l.263 ; DPG 25 l.11 */
function ecartDEncombrement(id: string | undefined, cat: Catalogue): number {
  const [duCoeur, enVigueur] = [entreeDuCoeurDe('trappings', id, cat), entreeDe('trappings', id, cat)];
  if (!duCoeur || !enVigueur || duCoeur.categorie === 'armor') return 0;
  return typeof duCoeur.enc === 'number' && typeof enVigueur.enc === 'number' ? enVigueur.enc - duCoeur.enc : 0;
}

/** L'Encombrement de l'objet `i` : celui de sa fiche à sa Taille (`versionDeLInstance`), puis son artisanat. SEULE somme de
 *  l'Encombrement d'un objet, jamais sous 0. LDB 60 l.18, l.62 ; ADE II 12 l.106 ; ADE II 21 l.345, l.390 ; CRB 087 l.56 */
export function encDeLObjet(i: QualityCarrier & { enc?: number; trappingId?: string; sizeFor?: SizeCategory }, cat: Catalogue = catalogueDuProcessus()): number {
  const enc = (i.enc || 0) + ecartDEncombrement(i.trappingId, cat);
  return Math.max(0, (versionDeLInstance(i, cat)?.enc(enc) ?? enc) + craftEncDelta(i, cat));
}

/** LDB 60 l.18, l.62 */
export function craftEncDelta(c: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return resolveQualities(c, cat).reduce((s, r) => s + (r.caps?.encDelta ?? 0), 0);
}

type PorteurDeBouclier = Pick<Combatant, 'weapons' | 'bouclierAFrappe' | 'items'>;
type Bouclier = QualityCarrier & Pick<ItemInstance, 'shield'>;

/** CRB 087 l.38 */
const sangleDe = (objet: Bouclier, cat: Catalogue) =>
  objet.shield ? qualiteACapacite(objet, 'paDeBouclier', cat)?.qualite.caps?.sangle : undefined;

/** Le bouclier porte-t-il une sangle ? */
export const peutSeSangler = (objet: Bouclier, cat: Catalogue): boolean => !!sangleDe(objet, cat);

/** CRB 087 l.38 */
export const bouclierSangle = (c: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance | undefined =>
  c.items?.find((i) => i.equipped && !i.inside && !i.destroyed && peutSeSangler(i, cat));

/** La main secondaire avec une targe sanglée. CRB 086 l.74 ; CRB 087 l.38, l.63 */
export function secondaireAvecSangle(bouclier: ItemInstance, objet: ItemInstance, cat: Catalogue): boolean {
  const sangle = sangleDe(bouclier, cat);
  return !!sangle && bouclier.shape?.id === sangle.targe.id && encDeLObjet(objet, cat) <= 0;
}

/** `armesDuSet` a déjà résolu les mains par `weaponHands` pour ce porteur. CRB 087 l.38 */
export function maniementAvecSangle(c: Pick<Combatant, 'weapons' | 'items'>, bouclier: ItemInstance, cat: Catalogue): boolean {
  const sangle = sangleDe(bouclier, cat);
  if (!sangle || partieDuBrasInutilisable(c, 'secondaire') === 'bras') return false; // CRB 038 l.260+280
  return c.weapons.every((w) => {
    if (!w.hand || w.uid === bouclier.uid) return true;
    if (w.hands === 2) return groupeDeLArme(w, cat) === sangle.groupe.id;
    if (w.hand === 'main') return true;
    const autre = c.items?.find((i) => i.uid === w.uid);
    return !!autre && secondaireAvecSangle(bouclier, autre, cat);
  });
}

/** Un seul bouclier, le meilleur indice contre `attaque`, à égalité celui qui couvre tout le corps. CRB 087 l.34-40 ; ZI 44 l.55 */
export function bouclierQuiCompte(
  c: PorteurDeBouclier, bouclierDuBinome: Weapon | undefined, attaque: Weapon['type'], cat: Catalogue = catalogueDuProcessus(),
): ObjetQuiProtege | undefined {
  const tenu = meilleureProtection([...c.weapons.filter((w) => !bouclierQuiAFrappe(c, w)), bouclierDuBinome], 'paDeBouclier', attaque, cat);
  const arme = bouclierSangle(c, cat);
  if (!arme || bouclierQuiAFrappe(c, arme) || !maniementAvecSangle(c, arme, cat)) return tenu;
  const pa = indiceDeProtectrice(arme, 'paDeBouclier', attaque, cat);
  return pa > (tenu?.pa ?? 0) ? { arme, pa, localisations: ['tete', 'corps', brasDeLaMain('secondaire')] } : tenu;
}

/** `c` sans aucun de ses boucliers : ni objet Protecteur tenu, ni targe sanglée. HEPG 42 l.69 */
export const sansBouclier = (c: PorteurDeBouclier, cat: Catalogue): PorteurDeBouclier => ({
  weapons: c.weapons.filter((w) => !qualiteACapacite(w, 'parryAP', cat) && !qualiteACapacite(w, 'paDeBouclier', cat)),
});

/** `w` est une arme Défensive : une de ses qualités porte la capacité `bonusDOpposition`. LDB 62 l.238 ; CRB 086 l.218 */
export function estDefensive(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.caps?.bonusDOpposition);
}

/** La ligne de DR du Test qui oppose une attaque, en mode `mode`, vide sans bonus : le meilleur seul, de `bonusDOpposition` d'une arme tenue
 *  qui pare ou du bouclier sanglé, et du bouclier qui compte (`bouclierQuiCompte`) en Parade ou en Esquive. LDB 62 l.238 ; CRB 086 l.218-220 ;
 *  CRB 087 l.34 ; ADE II 21 l.394 */
export function bonusDOpposition(
  defenseur: PorteurDeBouclier, mode: DefenseMode, bouclierDuBinome: Weapon | undefined, attaque: Weapon['type'], cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  const bouclier = mode === 'parade' || mode === 'esquive' ? bouclierQuiCompte(defenseur, bouclierDuBinome, attaque, cat)?.arme : undefined;
  const pareurs = mode === 'parade' ? [...defenseur.weapons, ...(bouclier && bouclier !== bouclierDuBinome ? [bouclier] : [])] : [];
  const bonus: LigneDeDR[] = [
    ...pareurs.flatMap((w) => resolveQualities(w, cat).map((r) => ({ label: r.def.key, famille: 'jet' as const, dr: r.caps?.bonusDOpposition ?? 0, ref: r.ref }))),
    ...(bouclier ? resolveQualities(bouclier, cat).map((r) => ({ label: bouclier.label, famille: 'jet' as const, dr: r.caps?.drDuBouclier ?? 0, ref: renvoiDesLignes(bouclier) })) : []),
  ];
  return bonus.reduce<LigneDeDR[]>((meilleur, l) => (l.dr > (meilleur[0]?.dr ?? 0) ? [l] : meilleur), []);
}

/** `w` oppose le Corps à corps à TOUT tir, armes sans opposition comprises (op `parerLesTirs`). HEPG 30 l.51 */
export const pareToutTir = (w: QualityCarrier | undefined, cat: Catalogue): boolean => weaponPassiveOps(w, cat).some((op) => op.op === 'parerLesTirs');

/** `w` permet d'OPPOSER les projectiles tirés en Ligne de Vue : Protectrice ≥ 2, ou `pareToutTir`. LDB 62 l.294 ; HEPG 30 l.51 */
export function pareLesTirs(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return pareToutTir(w, cat) || indiceDeProtectrice(w, 'parryAP', 'distance', cat) >= 2;
}

/** L'arme de `weapons` qui pare les tirs (`pareLesTirs`), ou undefined. */
export function rangedOpposeWeapon(weapons: Weapon[] | undefined, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  return (weapons ?? []).find((w) => pareToutTir(w, cat)) ?? (weapons ?? []).find((w) => pareLesTirs(w, cat));
}

/** Perturbante (LDB 62 l.270-272) : l'arme peut repousser au lieu de blesser. */
export function canPushback(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.caps?.pushback);
}

/** Ce que fait le choix de piéger une lame que l'arme offre sur un Critique défensif, sinon undefined. LDB 62 l.276 ;
 *  CRB 086 l.270 */
export function hasBladeTrap(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): QualityCapabilities['piegeALame'] {
  return resolveQualities(w, cat).find((r) => r.caps?.piegeALame)?.caps?.piegeALame;
}

/** Objet ou attaque MAGIQUE : une qualité `capabilities.magic` ou `capabilities.objetMagique`. LRCC 21 l.19 ; ADE II 21 l.212 ; VDM 78 l.13 */
export function estMagique(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.caps?.magic || r.caps?.objetMagique);
}

/** L'objet `w` est-il un objet magique (`objetMagique`) ? ADE II 21 l.212, l.347 */
export function estUnObjetMagique(w: QualityCarrier | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return resolveQualities(w, cat).some((r) => r.caps?.objetMagique);
}

/** Ce que les Qualités lisent d'un coup pour en régler les Dégâts. */
export interface DamageStepCtx {
  /** DR-pour-dégâts de base (DR du Test d'attaque, Atouts de DR compris). */
  effDR: number;
  /** Dé des unités du jet de toucher (LDB 62 l.242/264). */
  units: number;
  /** L'attaquant a Chargé ce Tour (gating Épuisante, LDB 62 l.317). */
  charged?: boolean;
  /** Le coup porté, que jugent les Dégâts qui visent une cible (`envers`). DPG 34 l.53, l.59 */
  coup?: CoupPorte;
}
/** Les Dégâts d'un coup, une fois ses Qualités jouées. */
export interface DamageStep {
  /** DR-dégâts effectif (Dévastatrice : max(DR, unités)). */
  dmgDR: number;
  /** Bonus de Dégâts : dé des unités (Percutante) et Dégâts fixes (`flat`). */
  bonus: number;
}

/** Ajustement de Dégâts dû aux qualités (ops PASSIVES `weaponDamageMod`) : Dévastatrice (DR = max(DR, dé
 *  des unités)), Percutante (+ dé des unités) ; **annulés** si une qualité Inoffensive est présente ; `sansDR` retire
 *  le DR, les unités de Dévastatrice restent. `extra` =
 *  qualités conférées hors arme (ex. par la Taille, LDB 85 l.360). Épuisante (`chargeGated`, LDB 62 l.317) :
 *  les Atouts de Dégâts DE L'ARME ne valent qu'en Charge (`ctx.charged`) — pas ceux conférés par la Taille. Pur. */
export function qualityDamageStep(
  w: QualityCarrier | undefined,
  ctx: DamageStepCtx,
  extra: string[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): DamageStep {
  const coup = ctx.coup ?? HORS_DU_COUP;
  // Ops `weaponDamageMod` de l'ARME (id → passif). Épuisante : hors Charge, on retire les Atouts de Dégâts
  // de l'arme (maxUnits / plusUnits) — pas ceux conférés par la Taille (`extra`).
  const tiring = resolveQualities(w, cat).some((r) => r.passive.some((op) => op.op === 'weaponDamageMod' && op.chargeGated)) && !ctx.charged;
  const armOps: Extract<GameOp, { op: 'weaponDamageMod' }>[] = [];
  for (const op of weaponPassiveOps(w, cat, coup))
    if (op.op === 'weaponDamageMod' && !(tiring && (op.mode === 'maxUnits' || op.plusUnits))) armOps.push(op);
  // Qualités conférées hors arme (Taille → Percutante, etc.) : non gatées par Épuisante. `extra` = ids stables.
  const extraOps: Extract<GameOp, { op: 'weaponDamageMod' }>[] = [];
  for (const id of extra)
    for (const op of entreeDe('qualities', id, cat)?.passive ?? []) if (op.op === 'weaponDamageMod' && joueSurLeCoup(op, coup, cat)) extraOps.push(op);
  const ops = [...armOps, ...extraOps];
  const effDR = ops.some((op) => op.sansDR) ? 0 : ctx.effDR; // CRB 086 l.212
  const flat = ops.reduce((n, op) => n + (op.flat ?? 0), 0);
  if (ops.some((op) => op.negateAtouts)) return { dmgDR: effDR, bonus: flat };
  const dmgDR = ops.some((op) => op.mode === 'maxUnits') ? Math.max(effDR, ctx.units) : effDR;
  const bonus = flat + (ops.some((op) => op.plusUnits) ? ctx.units : 0);
  return { dmgDR, bonus };
}
