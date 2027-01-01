/**
 * LES ARMES DESSINÉES d'un porteur, sans art (#2097, #2948) : les armes tenues, chacune à sa main (`mainsDesArmes`), et rangées d'un
 * combattant (`armesDuCombattant`, que lit ce qu'il porte, `porteeDuCombattant`), les armes
 * qu'une entité de scène déclare (`armesDEntite`, l'éditeur) et son emblème (`emblemeDe`),
 * keyés par ids stables.
 */
import { type Combatant, type Weapon} from '../engine/types';
import { apparencesObjetsDe, deciderApparencesDesArmes } from '../engine/items/apparence';
import { armesRangees, objetsDeLInventaire, peutEtreTenu, mainsDesArmes, type ArmeTenue } from '../engine/items/armesDuPorteur';
import { weaponFromItem, estUnProfilAjoute } from '../engine/items/lots';
import { type ContexteDeManiement} from '../engine/items/maniement';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { attackModesFor } from '../engine/combatFeatures/dispatch';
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
import { enrolledEntityIds, type Scene, type SceneEntity } from './monde/scene';
import { emblemeDuPorteur, type EmblemeResolu } from './apparence/gardeRobe';
import { sourceDeLaGraine } from './rollSeam';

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
