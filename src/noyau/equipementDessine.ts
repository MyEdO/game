/**
 * LES ARMES DESSINÉES d'un porteur, sans art (#2097, #2948) : la seule attribution des mains (`mainsDesArmes`), les armes
 * tenues et rangées d'un combattant (`armesDuCombattant`, que lit ce qu'il porte, `porteeDuCombattant`), les armes
 * qu'une entité de scène déclare (`armesDEntite`, l'éditeur), son emblème (`emblemeDe`) et la forme qu'une arme donne à
 * lire (`armeDeDessin`), keyés par ids stables.
 */
import { MAINS, type Combatant, type Weapon, type Main } from '../engine/types';
import { apparencesCandidates, apparencesObjetsDe, deciderApparencesDesArmes } from '../engine/items/apparence';
import { armesRangees, estUneVraieArme, objetsDeLInventaire, peutEtreTenu } from '../engine/items/armesDuPorteur';
import { weaponFromItem, estUnProfilAjoute } from '../engine/items/lots';
import { weaponHands, type ContexteDeManiement } from '../engine/items/maniement';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { isShieldItem } from '../engine/items/arme';
import { attackModesFor } from '../engine/combatFeatures/dispatch';
import { estDefensive } from '../engine/qualities/dispatch';
import { factionDe } from '../engine/groups';
import { priestCult } from '../engine/canauxDeMagie';
import { renderWeaponsFromTraits, traitsDevantLEquipement } from '../engine/creatureEquip';
import type { TraitInstance } from '../engine/statEntry';
import { porteurDuProfil } from './monde/spawn';
import { traitsDeLIndividu } from './monde/variantesDuProfil';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import type { EntityAppearance } from '../engine/authoringAppearance';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { maniementDeLaForme } from './animation';
import { enrolledEntityIds, type Scene, type SceneEntity } from './monde/scene';
import { emblemeDuPorteur, type EmblemeResolu } from './apparence/gardeRobe';
import { sourceDeLaGraine } from './rollSeam';

/** Clés d'objet lues par le dessin (#2097) : `FormeDArme` en dérive. */
const CLES_ARME = ['attackKind', 'hands', 'natural', 'teinte', 'subType', 'type'] as const;

/** Ce que le dessin lit d'une arme : ses clés et ses candidats résolus, dont la dernière entrée est la racine. */
export type FormeDArme = Pick<Weapon, (typeof CLES_ARME)[number]> & { candidats: readonly string[] };
/** `hands` : mains qu'occupe l'arme pour SON porteur (`weaponHands`, monté ou non). */
type ObjetDArme = FormeDArme & { bouclier: boolean; hands: 1 | 2 };
type ArmeDeDessin = ObjetDArme & { hand: Main };

/** Copie DÉTACHÉE des seules clés listées : aucune référence vivante ne survit à la projection. */
function projeter<T extends object, K extends keyof T>(src: T, cles: readonly K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of cles) if (src[k] !== undefined) out[k] = structuredClone(src[k]);
  return out;
}

/** L'arme `w` dessinée seule : ses clés, ses mains, ses candidats, et la main que lui donne `mainsDesArmes`. */
export function armeDeDessin(w: Weapon, maniement: ContexteDeManiement = {}, cat: Catalogue = catalogueDuProcessus()): ArmeDeDessin {
  const [{ hand, mains }] = mainsDesArmes([w], maniement, cat).tenues;
  return { ...projeter(w, CLES_ARME), hands: mains, candidats: apparencesCandidates(w, cat), bouclier: isShieldItem(w), hand };
}

/** Une arme de statbloc, sans latéralité propre (`hands` à son défaut), se tient à deux quand sa forme dessinée est lourde. */
const tenueParSaForme = (w: Weapon, cat: Catalogue): boolean =>
  w.trappingId === undefined && w.shape !== undefined && maniementDeLaForme(w.shape.id, cat) === 'lourde2m';

type ArmeTenue = { arme: Weapon; hand: Main; mains: 1 | 2 };

/** Les armes tenues, chacune à sa main, et le surplus, chacun dans l'ordre relatif de `weapons` : la seule attribution
 *  des mains. Les mains explicites passent d'abord ; une arme naturelle ou les mains nues (`estUneVraieArme`) ne
 *  réservent aucune main ; une seconde arme sans main explicite ne se tient que Défensive ou avec `deuxArmes`, l'usage
 *  de ses deux armes. */
function mainsDesArmes(weapons: readonly Weapon[], maniement: ContexteDeManiement, cat: Catalogue, deuxArmes = false): { tenues: ArmeTenue[]; surplus: Weapon[] } {
  const libres = new Set<Main>(MAINS);
  const tenues: (ArmeTenue & { position: number })[] = [];
  const surplus: { position: number; arme: Weapon }[] = [];
  /** Seul de son set, un bouclier est à la main principale ; il la cède à l'arme que son porteur a sans l'y ranger. */
  const cedeLaMain = (w: Weapon) => isShieldItem(w) && w.hand === 'main' && weapons.some((a) => a.hand === undefined && !isShieldItem(a) && estUneVraieArme(a));
  const priorites = weapons.map((w, position) => ({ w, position })).sort((a, b) => Number(a.w.hand === undefined) - Number(b.w.hand === undefined));
  for (const { w, position } of priorites) {
    const mains = tenueParSaForme(w, cat) ? 2 : weaponHands(w, maniement, cat);
    const vraie = estUneVraieArme(w);
    const hand = (cedeLaMain(w) ? undefined : w.hand) ?? (isShieldItem(w) ? 'secondaire' : !vraie || libres.has('main') ? 'main' : 'secondaire');
    if (!vraie) { tenues.push({ position, arme: w, hand, mains }); continue; }
    const seconde = hand === 'secondaire' && w.hand === undefined && !isShieldItem(w) && !estDefensive(w, cat);
    if (!libres.has(hand) || (mains === 2 && libres.size !== 2) || (seconde && !deuxArmes)) { surplus.push({ position, arme: w }); continue; }
    tenues.push({ position, arme: w, hand, mains });
    libres.delete(hand);
    if (mains === 2) libres.clear();
  }
  const parPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  return { tenues: tenues.sort(parPosition).map(({ arme, hand, mains }) => ({ arme, hand, mains })), surplus: surplus.sort(parPosition).map((s) => s.arme) };
}

/** L'emblème d'un porteur : celui de son apparence d'auteur, sinon celui de sa créature, sinon celui de la faction dont
 *  il est membre (`factionDe`), sinon le symbole de son culte (`priestCult`). MyEdO/game#5638 MyEdO/game#6427 */
export function emblemeDe(porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): EmblemeResolu | undefined {
  return emblemeDuPorteur(
    porteur.appearanceOverride?.embleme
      ?? entreeDe('creatures', porteur.creatureId, cat)?.appearance?.embleme
      ?? entreeDe('factions', factionDe(porteur), cat)?.embleme
      ?? entreeDe('gods', priestCult(porteur, cat), cat)?.embleme,
    cat,
  );
}

/** `w` est-elle l'arme de statbloc qu'une autre de `armes`, avant elle, donne déjà de l'autre portée : une même forme
 *  sans trapping, qui frappe et se lance. */
const estLaMemeArme = (w: Weapon, armes: readonly Weapon[]): boolean =>
  w.trappingId === undefined && w.shape !== undefined
  && armes.slice(0, armes.indexOf(w)).some((a) => a.trappingId === undefined && a.shape?.id === w.shape?.id && a.type !== w.type);

/** Les armes d'un combattant : tenues, chacune à sa main (`mainsDesArmes`), puis rangées (`armesRangees`, puis le
 *  surplus des mains) ; le second profil d'une arme tenue (`profilsAjoutes`) n'est pas une arme de plus,
 *  ni celle qu'un second Trait redit (`estLaMemeArme`). */
export function armesDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { tenues: ArmeTenue[]; rangees: Weapon[] } {
  const maniement: ContexteDeManiement = { mounted: !!c.mountId };
  const armes = c.weapons ?? [];
  const { tenues, surplus } = mainsDesArmes(armes.filter((w) => !estUnProfilAjoute(w, armes) && !estLaMemeArme(w, armes)), maniement, cat, attackModesFor(c, cat).includes('dual-wield'));
  return { tenues, rangees: [...armesRangees(c, cat), ...surplus] };
}

/** Ce qu'une ENTITÉ de scène déclare de ses armes : apparence d'auteur (`apparencesObjets`), inventaire d'auteur
 *  (`SceneEntity.inventaire`), statbloc d'éditeur (`traits`), enrôlement. */
interface EquipementDAuteur extends Pick<EntityAppearance, 'apparencesObjets'> {
  inventaire?: SceneEntity['inventaire'];
  traits?: readonly TraitPose[];
  /** Profil du statbloc d'éditeur : référent des Indices formulés de ses `traits`. */
  char?: Partial<Record<string, number | null>>;
  /** Id du porteur (l'entité de scène) : ses fourchettes de Trait se tirent comme à son spawn. */
  porteur?: string;
  /** Membre d'une rencontre : porte les ARMES des traits de son record (parité avec `creatureToCombatant`). */
  enrolled?: boolean;
}

/** Ce que déclare une entité de la scène `scene` : son apparence d'auteur, son inventaire, son statbloc d'éditeur, son
 *  enrôlement (`enrolledEntityIds`). */
export const equipementDAuteurDe = (ent: Pick<SceneEntity, 'id' | 'appearance' | 'inventaire' | 'statblock'>, scene: Scene): EntityAppearance & EquipementDAuteur => ({
  ...ent.appearance, inventaire: ent.inventaire, traits: ent.statblock?.traits, char: ent.statblock?.char, enrolled: enrolledEntityIds(scene).has(ent.id), porteur: ent.id,
});

/** Traits du porteur d'auteur, statbloc d'éditeur sinon record, tirés pour lui comme à son spawn
 *  (`traitsDeLIndividu`), leurs Indices formulés lus sur le profil qui les porte (`porteurDuProfil`). */
function traitsDeLEntite(ref: string | undefined, opts: EquipementDAuteur, cat: Catalogue): TraitInstance[] {
  const rec = opts.traits ? undefined : entreeDe('creatures', ref, cat);
  const poses = opts.traits ?? rec?.traits ?? [];
  return traitsDeLIndividu(poses, porteurDuProfil(opts.porteur ?? ref ?? '', (opts.traits ? opts.char : rec?.char) ?? {}, cat), sourceDeLaGraine, {}, cat);
}

/** Armes du porteur d’auteur : celles de son inventaire, puis celles des traits explicites ou d’une entité enrôlée qui
 *  restent devant lui (`traitsDevantLEquipement`), comme à son spawn (`spawn.ts`). */
export function armesDEntite(
  resolveTrapping: TrappingResolver,
  ref: string | undefined,
  opts: EquipementDAuteur = {},
  cat: Catalogue = catalogueDuProcessus(),
): Weapon[] {
  const objets = objetsDeLInventaire(
    opts.inventaire ?? {}, (t) => `${opts.porteur ?? ref}-objet-${t}`, apparencesObjetsDe(opts, ref, cat), resolveTrapping, undefined, cat,
  );
  const traits = traitsDevantLEquipement(traitsDeLEntite(ref, opts, cat), objets, resolveTrapping, cat);
  const armes = [
    ...objets.filter((o) => peutEtreTenu(o, cat)).map((o) => weaponFromItem(o, undefined, undefined, undefined, cat)),
    ...renderWeaponsFromTraits(opts.traits || opts.enrolled ? traits : [], resolveTrapping, cat),
  ];
  deciderApparencesDesArmes(resolveTrapping, armes, opts, ref, objets, cat);
  return armes;
}
