/**
 * Attaques d'une créature DÉRIVÉES DE SES TRAITS (data, RAW — Livre de base, « Traits » p.338+).
 * Un trait d'attaque OCTROIE une/des MANŒUVRE(S) de 1ʳᵉ classe (`TraitData.grantsManeuvers` → dataset
 * `maneuvers`). `creatureAttacks` résout ces octrois par id sous le catalogue et porte sur chaque
 * `CreatureAttack` la `ManeuverDef` ENTIÈRE (résolue ENSUITE par `noyau/combatManeuvers.resolveManeuver`)
 * + l'`indice` (le `+N` de l'instance de trait). On ne modélise QUE ce que la donnée écrit ; rien d'inventé.
 *
 * Le trait `Souffle` octroie la manœuvre `souffle`, que `souffleDuType` compose avec les règles de son
 * Type (`breath-types.json`).
 */
import { libelleDesPAIgnores } from './armourBypass';
import { activeSymptoms } from './passifsDeMaladie';
import { traitsPortes } from './talentsPossedes';
import { traitLisible } from './traits/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, libelleDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { reecrireFlow } from './marcheDuFlux';
import type { TraitInstance, TraitList } from './statEntry';
import { effectiveWeaponDamage } from './weaponDamage';
import { libelleDeDifficulte, type Combatant, type Difficulty, type Weapon } from './types';

type BreathTypeData = EntreeDuDataset<'breathTypes'>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;
type TraitData = EntreeDuDataset<'traits'>;

type FluxDeManoeuvre = NonNullable<ManeuverDef['effects']>[number]['flow'];
type NoeudDOpsDeManoeuvre = Extract<FluxDeManoeuvre, { kind: 'effet' }>;
type OpDeManoeuvre = NoeudDOpsDeManoeuvre['effet']['ops'][number];

/** Type d'attaque naturelle (geste + règle distincts). Sert UNIQUEMENT à l'anim/pose/icône. */
export type AttackKind = ManeuverDef['kind'];

/** Ce qui ouvre l'attaque : l'Action, son coût en Avantage, ou une Charge (`chargeOuvre`). */
export type AttackTrigger = ManeuverDef['activation'];

/** L'état que la COMPOSITION d'une manœuvre pose sur son entrée de catalogue : les valeurs des trous de son
 *  enjeu (`stake`, `souffleDuType`) et les Traits que l'instance confère à ses touches. Aucune entrée de
 *  `maneuvers.json` ne le porte. */
export interface EtatDeComposition {
  enjeu?: Record<string, string>;
  /** Traits que confère l'attaque (`TraitPose.confere`). ZI 15 l.19 */
  confere?: TraitInstance[];
  /** Le Type de Souffle dont la fumée remplit la zone. LDB 85 l.329 */
  fumee?: { id: string };
  /** Ce que dure la fumée ; absent, le Bonus d'Endurance de l'attaquant. LDB 85 l.329 ; CRB 070 l.453 */
  roundsDeFumee?: number;
  /** La fumée fait suffoquer. CRB 070 l.453 ; CRB 115 l.48 */
  suffocation?: true;
  /** L'uid de la pièce servie d'où part la manœuvre (`attaqueDeLaPiece`). EW 19 l.7 */
  arme?: string;
}

/** Une manœuvre telle que la joue le résolveur : son entrée de catalogue, et l'état de sa composition. */
export type ManoeuvreComposee = ManeuverDef & EtatDeComposition;

/** Le déclenchement `trigger` d'une attaque est-il une Charge, et celle que `c` a faite ce tour l'ouvre-t-elle ? `null` pour un
 *  déclenchement qui n'en dépend pas. LDB 85 l.83 ; CRB 115 l.130 ; EDOC 084 l.70 */
export const chargeOuvre = (c: Pick<Combatant, 'chargedThisTurn' | 'chargeAvecAvantage'>, trigger: AttackTrigger): boolean | null =>
  (trigger === 'charge' ? !!c.chargedThisTurn : trigger === 'chargeAvecAvantage' ? !!c.chargeAvecAvantage : null);

/** Une attaque de créature, telle que son porteur peut la jouer. */
export interface CreatureAttack {
  /** Clé de l'attaque parmi celles du porteur (`clesDesAttaques`) : l'id de sa manœuvre, distingué par le
   *  rang quand deux Traits octroient la même (deux Souffles de Types différents). LDB 85 l.322 */
  cle: string;
  traitUid?: string;
  kind: AttackKind;
  /** Libellé canonique du trait (« Morsure +10 », « Attaque caudale +9 »…). */
  label: string;
  /** Indice de Dégâts (« +N », BF inclus) si présent, sinon 0 — lu de l'INSTANCE du trait. */
  bonus: number;
  /** L'Indice `bonus` inclut déjà le BF du porteur (`TraitData.bfInclus`), lu par `freeAttackWeapon`. */
  bfInclus?: true;
  /** `TraitInstance.talentsInclus`, lu par `freeAttackWeapon`. */
  talentsInclus?: number;
  /** Alias explicite de `bonus` pour la résolution de Dégâts (`{indiceOf}`) — l'Indice de la manœuvre. */
  indice: number;
  /** Comment l'attaque se déclenche (dérivé de `def.activation`). */
  trigger: AttackTrigger;
  /** Coût en Avantage de l'Attaque gratuite (dérivé de `def.coutEnAvantage`). */
  avantage: number;
  /** Caractéristique du jet d'attaquant (capacite-de-combat mêlée / capacite-de-tir distance·zone) ;
   *  absent = pas de jet d'attaquant (Hurlement : chaque cible teste sa Résistance). */
  stat?: ManeuverDef['stat'];
  /** Gestion de l'Avantage dépensé : `fixe` (défaut) / `variable` (Regard) / `tout` (Hurlement). */
  modeDAvantage?: ManeuverDef['modeDAvantage'];
  /** Attaque de ZONE (Souffle/Vomi) — dérivé de `def.ciblage === 'zone'`. */
  aoe?: boolean;
  /** Attaque magique (Souffle, Étreinte glaciale). */
  magic?: boolean;
  /** Une Attaque gratuite PAR tentacule (le résolveur n'en dépend pas ; l'IA boucle dessus). */
  perTentacle?: boolean;
  /** Nombre porté EN TÊTE du trait (« 8 Tentacules +9 » → 8). */
  count?: number;
  /** Les Atouts et Défauts que l'instance donne à l'attaque (`profilDArme.qualites`). ZI 30 l.11 ; SWC 06 l.19 */
  qualites?: NonNullable<TraitInstance['profilDArme']>['qualities'];
  /** La valeur de Test que l'instance imprime pour l'attaque (`profilDArme.valeur`). TOS 15 l.57, l.157-159 */
  valeur?: number;
  /** Aspect/Type entre parenthèses (Souffle : Feu/Froid/… ; affiché au feed). */
  type?: string;
  /** Les ajustements d'arme de l'instance du Trait (`TraitPose.profilDArme`), lus par `freeAttackWeapon`. LDB 85 l.9 */
  profilDArme?: TraitInstance['profilDArme'];
  /** La MANŒUVRE de 1ʳᵉ classe résolue (profil + effets AUTHORÉS) — source de TOUTE la résolution. */
  def: ManoeuvreComposee;
}

/** Les Types dont un Type de Souffle applique les règles : ceux qu'il nomme, puis lui-même. EDOC 100 l.12 ; LDB 51 l.17 */
const typesAppliques = (t: BreathTypeData, cat: Catalogue): BreathTypeData[] =>
  [...(t.types ?? []).flatMap((r) => entreeDe('breathTypes', r.id, cat) ?? []), t];

/** Ce que la règle d'un Type fait aux cibles touchées. La Difficulté du Trait est celle des États posés.
 *  LDB 85 l.324-328 ; MDG 88 l.56 ; LDB 16 l.70 */
function opsDeLaRegle(r: BreathTypeData, difficulte: Difficulty | undefined): OpDeManoeuvre[] {
  const value = r.trancheDeBlessures ? { value: { minimum: 1, of: { parTranche: r.trancheDeBlessures, of: { woundsDealt: true as const } } } } : {};
  return [
    ...(r.etat ? [{ op: 'condition' as const, id: { id: r.etat }, ...value, ...(difficulte ? { difficulty: difficulte } : {}) }] : []),
    ...(r.endommageLEquipement ? [{ op: 'damageWornGear' as const }] : []),
  ];
}

/** Les PA que les règles `regles` ignorent ensemble : toute l'armure dès que l'une l'ignore. LDB 85 l.326-328 ; CRB 115 l.45 */
const paIgnores = (regles: readonly BreathTypeData[]): BreathTypeData['bypass'] =>
  regles.find((r) => r.bypass === 'all')?.bypass ?? regles.find((r) => r.bypass !== undefined)?.bypass;

/** Les PA ignorés, en clair, dans l'enjeu du Souffle. */
function enjeuDesPA(bypass: BreathTypeData['bypass']): string {
  if (bypass === undefined) return '';
  return bypass === 'all' ? t('souffle.enjeu.pa') : t('souffle.enjeu.paDe', { pa: libelleDesPAIgnores(bypass) });
}

/** Ce que les règles du Type font au défenseur, en clair : le trou `regleDuType` de l'enjeu du Souffle.
 *  LDB 85 l.322-329 ; MDG 88 l.56 */
function regleDuType(regles: BreathTypeData[], difficulte: Difficulty | undefined, cat: Catalogue): string {
  const suites = regles.flatMap((r) => [
    ...(r.etat ? [t('souffle.enjeu.etat', { etat: libelleDe('etats', r.etat, cat) })
      + (r.trancheDeBlessures ? t('souffle.enjeu.parTranche', { n: r.trancheDeBlessures }) : '')
      + (difficulte ? t('souffle.enjeu.difficulte', { difficulte: libelleDeDifficulte(difficulte, coeurDeLaPartie(cat)) }) : '')] : []),
    ...(r.endommageLEquipement ? [t('souffle.enjeu.equipement')] : []),
    ...(r.fumee ? [t('souffle.enjeu.fumee')] : []),
  ]);
  return enjeuDesPA(paIgnores(regles))
    + (suites.length ? t('souffle.enjeu.puis', { suites: suites.join(t('souffle.enjeu.et')) }) : '');
}

/** Une tranche de la feuille des Dégâts : ses ops, les effets qui les suivent, et le Type de Dégâts auquel une Immunité
 *  les annule. */
interface Tranche { ops: OpDeManoeuvre[]; effects?: FluxDeManoeuvre; typeDeDegats?: BreathTypeData['typeDeDegats'] }

/** LDB 85 l.174 */
const sansImmunite = (typeDeDegats: NonNullable<Tranche['typeDeDegats']>): Extract<FluxDeManoeuvre, { kind: 'si' }>['condition'] => ({ kind: 'not', of: { kind: 'has', who: 'target', what: 'immunity', ref: typeDeDegats } });

/** Les étapes en une seule, en séquence quand il y en a plusieurs. */
const enSequence = (etapes: FluxDeManoeuvre[]): FluxDeManoeuvre => (etapes.length === 1 ? etapes[0] : { kind: 'sequence', etapes });

/** La feuille `feuille` des Dégâts suivie des règles du Type : chaque tranche sous la porte d'Immunité de son
 *  Type de Dégâts, les tranches voisines d'un même Type dans une seule feuille, dans l'ordre (les règles
 *  lisent les Blessures subies, `woundsDealt`), les effets d'une tranche après ses ops. Les Dégâts d'un Type
 *  composé n'ont pas de Type. LDB 85 l.174, l.326-328 ; EDOC 100 l.12 ; VDM 61 l.25 ; LDB 51 l.17 */
function feuilleTypee(feuille: NoeudDOpsDeManoeuvre, tranches: Tranche[]): FluxDeManoeuvre {
  const fusion = tranches.filter((tr) => tr.ops.length || tr.effects).reduce<Tranche[]>((acc, tr) => {
    const der = acc[acc.length - 1];
    if (der && !der.effects && der.typeDeDegats?.id === tr.typeDeDegats?.id) acc[acc.length - 1] = { ...tr, ops: [...der.ops, ...tr.ops] };
    else acc.push({ ...tr, ops: [...tr.ops] });
    return acc;
  }, []);
  return enSequence(fusion.map(({ ops: nues, effects, typeDeDegats }): FluxDeManoeuvre => {
    const ops = typeDeDegats ? nues.map((o) => (o.op === 'wounds' ? { ...o, typeDeDegats } : o)) : nues;
    const f = enSequence([...(ops.length ? [{ ...feuille, effet: { ...feuille.effet, ops } }] : []), ...(effects ? [effects] : [])]);
    return typeDeDegats ? { kind: 'si', condition: sansImmunite(typeDeDegats), alors: f } : f;
  }));
}

/** La manœuvre `base` composée avec les règles, les effets et le rendu de son Type de Souffle ; sans Type, la manœuvre
 *  seule. Les règles suivent les Dégâts dans leur liste d'ops : elles lisent les Blessures subies (`woundsDealt`).
 *  Sous un Type à `testDesDegats`, Dégâts et règles ouvrent la branche d'échec de ce Test, que suivent les effets du Type.
 *  LDB 85 l.320-329 ; EDOC 100 l.12 ; LDB 51 l.17 ; TT 10 l.169 ; EERC 024 l.33 */
export function souffleDuType(
  base: ManeuverDef,
  typeId: string | undefined,
  difficulte: Difficulty | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ManoeuvreComposee {
  const type = entreeDe('breathTypes', typeId, cat);
  const regles = type ? typesAppliques(type, cat) : [];
  const bypass = paIgnores(regles);
  const eprouve = regles.find((r) => r.testDesDegats);
  const fumeux = regles.find((r) => r.fumee);
  const sousTest = (degats: FluxDeManoeuvre): FluxDeManoeuvre => (eprouve?.testDesDegats
    ? enSequence([
      { ...eprouve.testDesDegats, echec: enSequence([degats, eprouve.testDesDegats.echec]) },
      ...(eprouve.effects ? [eprouve.effects] : []),
    ])
    : degats);
  const effets = (base.effects ?? []).map((e) => ({ ...e, flow: reecrireFlow(e.flow, (n) => (n.kind === 'effet' && n.effet.ops.some((o) => o.op === 'wounds')
    ? sousTest(feuilleTypee({ ...n, effet: n.effet }, [
      { ops: n.effet.ops.map((o) => (o.op === 'wounds' ? { ...o, ...(bypass === 'all' ? { ignoreAP: true } : bypass ? { bypassArmour: bypass } : {}), ...(type?.typeDeDegats ? { typeDeDegats: type.typeDeDegats } : {}) } : o)), typeDeDegats: type?.typeDeDegats },
      ...regles.map((r) => ({ ops: opsDeLaRegle(r, difficulte), effects: r === eprouve ? undefined : r.effects, typeDeDegats: r.typeDeDegats })),
    ]))
    : n)) }));
  return {
    ...base,
    label: type ? `${base.label} (${type.label})` : base.label,
    effects: effets,
    ...(fumeux ? { fumee: { id: fumeux.id } } : {}),
    ...(regles.some((r) => r.suffocation) ? { suffocation: true as const } : {}),
    ...(type ? { rendu: type.rendu } : {}),
    enjeu: { regleDuType: regleDuType(regles, difficulte, cat) },
  };
}

/** La manœuvre que l'instance tire d'un octroi : composée avec son Type quand le Trait prend un Type de
 *  Souffle pour argument, avec la Portée en mètres que l'instance porte entre parenthèses, et avec les Traits que
 *  l'instance confère. LDB 85 l.322 ; LDB 85 l.213 ; ZI 15 l.19 */
function manoeuvreDeLInstance(id: string, inst: TraitInstance, trait: TraitData, cat: Catalogue): ManoeuvreComposee | undefined {
  const def = entreeDe('maneuvers', id, cat);
  if (!def) return undefined;
  const typee = trait.specsSource === 'breathTypes' ? souffleDuType(def, inst.arg, inst.difficulty, cat) : def;
  const portee = trait.range && inst.range != null ? { ...typee, range: { plus: inst.range } } : typee;
  return inst.confere?.length ? { ...portee, confere: inst.confere } : portee;
}

/** Attaques naturelles d'une créature à partir de ses traits : chaque trait d'attaque OCTROIE sa/ses
 *  manœuvre(s) (`grantsManeuvers`) ; on résout chaque octroi en `CreatureAttack` portant la `ManeuverDef`
 *  + l'Indice/compte/type lus de l'INSTANCE. Le libellé est reconstruit par `traitLisible`. Ajouter une
 *  attaque naturelle = un dataset `maneuvers` + un `grantsManeuvers` dans `traits.json` (jamais une table). */
export function creatureAttacks(traits: TraitList, cat: Catalogue = catalogueDuProcessus()): CreatureAttack[] {
  const out: CreatureAttack[] = [];
  for (const inst of traits) {
    const trait = entreeDe('traits', inst.id, cat);
    if (!trait) continue;
    for (const g of trait.grantsManeuvers ?? []) {
      const def = manoeuvreDeLInstance(g.id, inst, trait, cat);
      if (!def || def.ecartDeTailleMin != null || def.ciblage === 'soi' || def.surLAttaque) continue;
      const indice = inst.value ?? 0;
      out.push({
        cle: def.id, kind: def.kind, label: traitLisible(inst, undefined, cat), bonus: indice, indice, type: inst.arg, def,
        trigger: def.activation, avantage: def.coutEnAvantage,
        ...(inst.uid != null ? { traitUid: inst.uid } : {}),
        ...(def.stat ? { stat: def.stat } : {}), ...(def.modeDAvantage ? { modeDAvantage: def.modeDAvantage } : {}),
        ...(inst.count != null ? { count: inst.count } : {}),
        ...(def.ciblage === 'zone' ? { aoe: true } : {}), ...(def.magic ? { magic: true } : {}),
        ...(def.kind === 'tentacules' ? { perTentacle: true } : {}),
        ...(inst.profilDArme?.qualities ? { qualites: inst.profilDArme.qualities } : {}),
        ...(inst.profilDArme?.value !== undefined ? { valeur: inst.profilDArme.value } : {}),
        ...(inst.value != null && trait.bfInclus ? { bfInclus: true as const } : {}),
        ...(inst.talentsInclus ? { talentsInclus: inst.talentsInclus } : {}),
        ...(inst.profilDArme ? { profilDArme: inst.profilDArme } : {}),
      });
    }
  }
  return clesDesAttaques(out);
}

/** Les attaques, chacune sous sa clé : l'id de sa manœuvre, suffixé de son rang parmi celles qui partagent
 *  cet id. LDB 85 l.322 */
function clesDesAttaques(attaques: CreatureAttack[]): CreatureAttack[] {
  const rangs = new Map<string, number>();
  return attaques.map((a) => {
    const rang = rangs.get(a.def.id) ?? 0;
    rangs.set(a.def.id, rang + 1);
    return rang ? { ...a, cle: `${a.def.id}~${rang + 1}` } : a;
  });
}

/** L'attaque que lance la pièce que sert `servant`, quand sa fiche porte une manœuvre : ses Dégâts en sont l'Indice. EW 19 l.66 */
function attaqueDeLaPiece(servant: Pick<Combatant, 'weapons' | 'mannedPoste'>, cat: Catalogue): CreatureAttack | undefined {
  const piece = servant.weapons.find((w) => w.uid !== undefined && w.uid === servant.mannedPoste?.item.uid);
  const def = piece && entreeDe('maneuvers', entreeDe('siegeEngines', piece.trappingId, cat)?.manoeuvre?.id, cat);
  if (!piece || !def) return undefined;
  const indice = effectiveWeaponDamage(piece, { bf: 0, passif: 0 }, cat);
  return { ...attaqueSansTrait({ ...def, arme: piece.uid }), cle: CLE_DE_LA_PIECE, bonus: indice, indice };
}

/** La clé de l'attaque de la pièce servie, celle de son offre (`availableAttacks`). */
const CLE_DE_LA_PIECE = 'poste';

/** L'attaque de clé `cle` parmi celles que les Traits octroient, ou celle de la pièce que sert `servant`. */
export const attaqueDeCle = (traits: TraitList, cle: string, cat: Catalogue = catalogueDuProcessus(), servant?: Pick<Combatant, 'weapons' | 'mannedPoste'>): CreatureAttack | undefined =>
  (cle === CLE_DE_LA_PIECE ? servant && attaqueDeLaPiece(servant, cat) : creatureAttacks(traits, cat).find((a) => a.cle === cle));

/** L'Avantage que débite `def` sur `elan` dépensable : tout en mode `tout`, son prix sinon. LDB 85 l.170, l.282 */
export const prixSurLElan = (def: Pick<ManeuverDef, 'coutEnAvantage' | 'modeDAvantage'>, elan: number): number =>
  (def.modeDAvantage === 'tout' ? elan : def.coutEnAvantage);

/** Attaque d'une manœuvre qu'aucun trait ne porte : aucune instance n'en module l'Indice. LDB 85 l.387 ; LDB 85 l.344 */
function attaqueSansTrait(def: ManoeuvreComposee): CreatureAttack {
  return {
    cle: def.id, kind: def.kind, label: def.label, bonus: 0, indice: 0, def, trigger: def.activation, avantage: def.coutEnAvantage,
    ...(def.stat ? { stat: def.stat } : {}), ...(def.modeDAvantage ? { modeDAvantage: def.modeDAvantage } : {}),
  };
}

/** LISTE UNIQUE des attaques naturelles d'un combattant : celles de ses traits (`creatureAttacks`), puis
 *  chaque manœuvre d'écart de Taille, une fois par DÉFINITION — tout combattant y a droit, héros compris.
 *  Lue par la barre d'attaques, la file de l'IA, le coût, l'arme et les effets d'une gratuite. LDB 85 l.387 */
export function attaquesNaturelles(traits: TraitList, cat: Catalogue = catalogueDuProcessus()): CreatureAttack[] {
  return [...creatureAttacks(traits, cat), ...collectionDuCatalogue('maneuvers', cat).filter((d) => d.ecartDeTailleMin != null).map(attaqueSansTrait)];
}

/** L'attaque naturelle de la manœuvre `maneuverId` dans la liste unique (`attaquesNaturelles`). */
export const attaqueNaturelle = (traits: TraitList, maneuverId: string, cat: Catalogue = catalogueDuProcessus()): CreatureAttack | undefined =>
  attaquesNaturelles(traits, cat).find((a) => a.def.id === maneuverId);

/** LDB 85 l.405 ; #1765 */
export function armeDesTentacules(c: Pick<Combatant, 'weapons'>, a: CreatureAttack): Weapon | undefined {
  if (a.kind !== 'tentacules' || (a.traitUid == null && a.bfInclus)) return undefined;
  return c.weapons.find((w) => w.natural && w.attackKind === a.kind && w.source?.kind === 'trait'
    && (a.traitUid != null ? w.uid === a.traitUid : 'plusBF' in w.damage && w.damage.plusBF));
}

// ---------------------------------------------------------------------------
// Capacités SUR SOI (ciblage:'soi') — transformation/mue/auto-buff octroyées par un trait
// ---------------------------------------------------------------------------

/** Manœuvres SUR SOI (`ciblage:'soi'`) octroyées par les Traits portés et les symptômes actifs de `c` (Métamorphose
 *  humain↔hybride de l'Enfant d'Ulric ; FOH 48 l.23), chacune une fois. SÉPARÉ de `creatureAttacks` (orienté attaque : une
 *  manœuvre par trait). PUR. */
export function selfManeuversOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): ManeuverDef[] {
  const octrois = [
    ...traitsPortes(c, cat).flatMap((tr) => entreeDe('traits', tr.id, cat)?.grantsManeuvers ?? []),
    ...activeSymptoms(c).flatMap((s) => entreeDe('symptoms', s.inst.symptom, cat)?.grantsManeuvers ?? []),
  ];
  return [...new Set(octrois.map((r) => r.id))].flatMap((id) => entreeDe('maneuvers', id, cat) ?? []).filter((def) => def.ciblage === 'soi');
}
