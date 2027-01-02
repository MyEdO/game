import type { Combatant, ItemInstance, ArmourPoints } from '../types';
import { caracDeProfil } from '../characteristics';
import { lectureDuProfil } from '../formule';
import { traitEncumbranceFactor } from '../combatFeatures/dispatch';
import { talentFormule } from '../combatFeatures/talents';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { EssaiDArmure } from '../../data/schemas/grammaire/valeurs/armure';
import { effectiveSize, possessionASaTaille } from '../size';
import { encDeLObjet, estMagique, qualiteACapacite } from '../qualities/dispatch';
import { itemCapability } from '../capabilities';
import { armureAuDouble, traitCapability } from '../traits/dispatch';
import type { TraitsDesignes } from '../statEntry';
import type { GabaritDObjet } from './gabarit';
import { isWearable } from './port';
import { mountProfileForCreature } from '../profilsDeMonture';

/** Ce que porte `c` sans peine ; une bête de bât ou de selle, ce que dit son profil. LDB 61 l.5, l.17 · LDB 10 l.269 · ADE II 12 l.106 · CRB 021 l.644, l.660 */
export function maxEncumbrance(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const bat = c.creatureId && mountProfileForCreature(c.creatureId, cat)?.encPortee;
  if (bat) return bat;
  const factor = traitEncumbranceFactor(c, cat);
  const profil = lectureDuProfil((k) => caracDeProfil(c, k, cat));
  return (profil.bonusDe('force') + profil.bonusDe('endurance')) * factor + talentFormule(c, 'encumbranceBonus', cat, profil);
}

/** La table d'essayage de l'armure `it` (`weaponGroups.essayage`), hors barde ; sans la règle `armure-recuperee`, aucune.
 *  ADE3 22 l.11-19 */
export function tableDEssayage(it: GabaritDObjet, cat: Catalogue): string | undefined {
  if (it.kind !== 'armor' || itemCapability(it, 'armureDeMonture') || !regleActive('armure-recuperee', cat)) return undefined;
  return entreeDe('weaponGroups', it.subType, cat)?.essayage?.id;
}

/** Comment l'armure `it` va au héros `porteur`, `undefined` tant qu'il doit l'essayer : une armure faite pour lui, ou dont
 *  la Taille de naissance joue sa propre pénalité (`possessionASaTaille`), lui va ; faite pour quelqu'un d'une autre
 *  Taille, elle ne lui va pas. ADE3 22 l.11-33 ; ADE II 12 l.108 */
export function essaiPour(it: GabaritDObjet, porteur: Pick<Combatant, 'id' | 'size'>, cat: Catalogue): EssaiDArmure | undefined {
  const { mesures } = it;
  if (!mesures || mesures.pour?.id === porteur.id || !tableDEssayage(it, cat) || !possessionASaTaille(it.sizeFor, porteur.size)) return 'bien';
  if (mesures.pour && mesures.pour.taille !== effectiveSize(porteur.size)) return 'non';
  return mesures.essais[porteur.id];
}

/** L'objet `it` quand il quitte `pour`, à défaut un porteur inconnu : son armure reste faite pour le premier qu'elle a quitté
 *  (`ItemInstance.mesures`), l'ouvrage de son ajustement perdu. Sans ouvrage, même référence hors de la règle (`tableDEssayage`).
 *  ADE3 22 l.11, l.27 */
export function quitterSonPorteur(it: ItemInstance, pour: Pick<Combatant, 'id' | 'size'> | undefined, cat: Catalogue): ItemInstance {
  if (it.mesures?.ouvrage !== undefined) {
    const { ouvrage: _, ...mesures } = it.mesures;
    return { ...it, mesures };
  }
  if (it.mesures || !tableDEssayage(it, cat)) return it;
  return { ...it, mesures: { ...(pour ? { pour: { id: pour.id, taille: effectiveSize(pour.size) } } : {}), essais: {} } };
}

/** Qui porte des objets : son id, sa Taille et ses Traits. */
type PorteurDeCharge = Pick<Combatant, 'id' | 'size'> & { traits?: TraitsDesignes };

/** L'Encombrement des objets `items` de `porteur`, ou sans personne qui les porte (gabarits, possession sans corps).
 *  LDB 60 l.18, l.62 · LDB 61 l.21, l.29 · LDB 64 l.5 · ADE II 12 l.106 · CRB 084 l.39 · HEPG 09 l.72 · #616 */
export function itemsEncumbrance(items: readonly GabaritDObjet[], cat: Catalogue = catalogueDuProcessus(), porteur: PorteurDeCharge | undefined = undefined): number {
  return items.reduce((s, i) => s + encombrementPorte(i, porteur, cat), 0);
}

/** Ce que l'objet `i` compte dans l'Encombrement de son porteur, ses pièces comprises ; l'armure mal ajustée à `porteur`
 *  (`essaiPour`), en entier même portée ; le double de son poids, portée par qui cette matière pèse double (`armureAuDouble`) ; le double chez qui tout objet
 *  pèse double (`encombrementDouble`), sauf magique ou de son propre départ (`possessionDeDepart`). ADE3 22 l.27 ; VDM 83 l.142 ; Lustria 67 l.127 */
export function encombrementPorte(i: GabaritDObjet, porteur: PorteurDeCharge | undefined, cat: Catalogue): number {
  if (i.inside || i.horsDuMonde) return 0; // VDM 51 l.246
  if (!!i.equipped && i.subType === 'protheses') return 0; // LDB 73
  const enc = encDeLObjet(i, cat);
  const enTenue = !!i.equipped && isWearable(i, cat);
  const worn = enTenue && !(porteur && essaiPour(i, porteur, cat) === 'mal');
  const eff = enTenue && armureAuDouble(porteur?.traits, i.subType, cat) ? 2 * enc : worn ? (qualiteACapacite(i, 'encPorteeUn', cat) ? 1 : enc - 1) : Math.max(enc, qualiteACapacite(i, 'encTransporteMin', cat)?.qualite.caps?.encTransporteMin ?? 0);
  const moneyEnc = i.money ? Math.floor((i.money.gold + i.money.silver + i.money.brass) / 200) : 0;
  const double = traitCapability(porteur, 'encombrementDouble', cat) && i.possessionDeDepart !== porteur?.id && !estMagique(i, cat);
  return (Math.max(0, eff) + moneyEnc) * (double ? 2 : 1);
}

/** Encombrement transporté par le héros `c` (`encombrementPorte`). #616 */
export function totalEncumbrance(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return itemsEncumbrance(c.items ?? [], cat, c);
}

/** Armure vide : PA uniforme `ap` sur toutes les localisations (0 par défaut). */
export function emptyArmour(ap = 0): ArmourPoints {
  return { tete: ap, brasG: ap, brasD: ap, corps: ap, jambeG: ap, jambeD: ap };
}
