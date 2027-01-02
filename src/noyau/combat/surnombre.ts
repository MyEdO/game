import { passiveMods } from '../../engine/trauma';
import { campOf, type Camp } from '../../engine/relations';
import type { Combatant, Weapon } from '../../engine/types';
import type { Jeu } from '../etat';
import type { Scene } from '../monde/scene';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { isEngagedWith } from '../../engine/engagement';
import { outnumberMod } from '../../engine/modificateursDAttaque';
import { ligneDeRegle } from '../../engine/reglesChiffrees';
import type { LigneDeModificateur } from '../../engine/types';
import { outnumberCountBonus } from '../../engine/combatFeatures/dispatch';
import { bouclierQuiAFrappe } from '../../engine/qualities/dispatch';
import { compteAuSurnombre, cranDeTaille, tailleCourante } from '../../engine/size';
import { abriQuiCouvre } from '../../engine/abriPlante';
import { sceneMetresPerTile } from '../../geometry/grid';
import { isInanimate } from '../../engine/structures';
import { auContact } from '../monde/footprint';
import { estUnEspaceClos } from '../monde/path';

function compteDansLeCombat(c: Combatant, cat: Catalogue): boolean {
  return !isOutOfAction(c, cat) && !isInanimate(c);
}

export interface UniteDeCombat {
  representant: Combatant;
  membres: Combatant[];
}

/** Arbitrage #4202 ; LDB 14 l.179-180. */
export function unitesDuSurnombre(combattants: readonly Combatant[], cat: Catalogue, ...acteursDuDuel: Combatant[]) {
  const parId = new Map(combattants.map((c) => [c.id, c]));
  for (const c of acteursDuDuel) parId.set(c.id, c);
  const parRepresentant = new Map<string, UniteDeCombat>();
  const parMembre = new Map<string, UniteDeCombat>();
  for (const c of parId.values()) {
    if (!compteDansLeCombat(c, cat)) continue;
    const cavalier = c.riderId ? parId.get(c.riderId) : undefined;
    const representant = cavalier ?? c;
    const unite = parRepresentant.get(representant.id) ?? { representant, membres: [] };
    unite.membres.push(c);
    parRepresentant.set(representant.id, unite);
    parMembre.set(c.id, unite);
  }
  return { unites: [...parRepresentant.values()], parMembre };
}

/** Les adversaires encore en jeu Engagés avec l'unité de l'acteur, son couple cavalier-monture compris (`unitesDuSurnombre`),
 *  chacun une fois ; leur présence est le seuil du Désengagement. LDB 15 l.43-45 ; CRB 035 l.45-51, l.57 ; arbitrage #4202 */
export function adversairesEngages({ active, battle }: { active: Combatant; battle: { readonly combatants: readonly Combatant[] } }, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const membres = unitesDuSurnombre(battle.combatants, cat, active).parMembre.get(active.id)?.membres ?? [active];
  return battle.combatants.filter((c) => membres.some((m) => isEngagedWith(m, c, cat)));
}

function unitesEngagees(a: UniteDeCombat, b: UniteDeCombat): boolean {
  return a.membres.some((c) => b.membres.some((autre) => isEngagedWith(c, autre)));
}

interface Surnombre {
  attaquants: number;
  defenseurs: number;
  mod: LigneDeModificateur;
}

/** Le compte de l'unité au Surnombre, par son plus grand membre. CRB 115 l.246-252 ; CRB 115 l.308 ; CRB 036 l.246 ;
 *  arbitrage #4202 */
const compteDeLUnite = ({ membres }: UniteDeCombat, cat: Catalogue): number =>
  Math.max(...membres.map((c) => (c.swarm ? 1 : compteAuSurnombre(tailleCourante(c), cat))));

/** Le cran de Taille de l'unité, par son plus grand membre. CRB 036 l.246 ; arbitrage #4202 */
const cranDeLUnite = ({ membres }: UniteDeCombat, cat: Catalogue): number =>
  Math.max(...membres.map((c) => cranDeTaille(tailleCourante(c), cat)));

/** LDB 13 l.171 ; LDB 14 l.108 ; LDB 10 l.761 ; CRB 036 l.191 ; CRB 021 l.137 ; CRB 115 l.246-256 ; CRB 115 l.308 ;
 *  arbitrage #4202. */
function surnombreDuDuel(unites: readonly UniteDeCombat[], attaquant: UniteDeCombat, cible: UniteDeCombat, cat: Catalogue): Surnombre | null {
  if (campOf(attaquant.representant) === campOf(cible.representant)) return null;

  // L'attaque crée le lien de la paire évaluée ; les renforts se lisent par leurs liens déjà posés.
  const assaillants = [attaquant];
  const defenseurs = [cible];
  for (const unite of unites) {
    if (unite === attaquant || unite === cible) continue;
    if (campOf(unite.representant) === campOf(attaquant.representant) && unitesEngagees(cible, unite)) assaillants.push(unite);
    if (campOf(unite.representant) === campOf(cible.representant) && unitesEngagees(attaquant, unite)) defenseurs.push(unite);
  }
  const cranDeLaCible = cranDeLUnite(cible, cat);
  const attaquants = assaillants.reduce((effectif, unite) => effectif
    + (cranDeLUnite(unite, cat) > cranDeLaCible ? 1 : compteDeLUnite(unite, cat)) + (compteDansLeCombat(unite.representant, cat) ? outnumberCountBonus(unite.representant, 'attaque', cat) : 0), 0);
  const effectifDefense = defenseurs.reduce((effectif, unite) =>
    effectif + compteDeLUnite(unite, cat) + (compteDansLeCombat(unite.representant, cat) ? outnumberCountBonus(unite.representant, 'defense', cat) : 0), 0);
  if (attaquants < 2 * effectifDefense) return null;

  const mod = outnumberMod(Math.floor(attaquants / effectifDefense), cat);
  return mod ? { attaquants, defenseurs: effectifDefense, mod } : null;
}

/** La `cible` est-elle Encerclée : ses unités Engagées, l'unité `attaquante` comprise, atteignent le seuil maison
 *  `encercle-seuil`, ou `encercle-seuil-espace-clos` sur une case d'espace clos (`estUnEspaceClos`). Hors du cœur de ces
 *  règles (`regleActive`), jamais. CRB 036 l.195 ; arbitrage #4202 */
function encerclee(scene: Scene | null, unites: readonly UniteDeCombat[], cible: UniteDeCombat, attaquante: UniteDeCombat | undefined, cat: Catalogue): boolean {
  const seuil = regleActive('encercle-seuil', cat);
  const seuilClos = regleActive('encercle-seuil-espace-clos', cat);
  if (seuil === undefined || seuilClos === undefined) return false;
  const engagees = unites.filter((u) => u !== cible && (u === attaquante || unitesEngagees(cible, u))).length;
  const pos = cible.representant.pos;
  return engagees >= (scene && pos && estUnEspaceClos(scene, pos, cat) ? seuilClos : seuil);
}

/** La `cible` est-elle Encerclée par les unités Engagées avec elle (`encerclee`). CRB 036 l.195 ; CRB 035 l.49 */
export function estEncerclee(scene: Scene | null, combattants: readonly Combatant[], cible: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { unites, parMembre } = unitesDuSurnombre(combattants, cat, cible);
  const defensive = parMembre.get(cible.id);
  return !!defensive && encerclee(scene, unites, defensive, undefined, cat);
}

/** Supériorité numérique de l'attaque résolue ou envisagée : l'Encerclé (`encerclee`) à la place du Surnombre.
 *  LDB 13 l.171 ; LDB 14 l.108 ; CRB 036 l.167 ; DPG 26 l.34 */
export function surnombreDeLAttaque(scene: Scene | null, combattants: readonly Combatant[], attaquant: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  const { unites, parMembre } = unitesDuSurnombre(combattants, cat, attaquant, cible);
  const offensive = parMembre.get(attaquant.id);
  const defensive = parMembre.get(cible.id);
  if (!offensive || !defensive || campOf(offensive.representant) === campOf(defensive.representant) || assiseFerme(cible, cat)) return null;
  return encerclee(scene, unites, defensive, offensive, cat)
    ? ligneDeRegle('superiorite-numerique', 'encercle', undefined, cat)
    : surnombreDuDuel(unites, offensive, defensive, cat)?.mod ?? null;
}

/** `c` ne subit-il ni le Surnombre ni l'attaque de flanc ou de dos (op `assiseFerme`). DPG 26 l.34 */
export const assiseFerme = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === 'assiseFerme');

/** Surnombre subi dans un Engagement existant. LDB 14 l.108 */
export function surnombreSubi(combattants: readonly Combatant[], cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Surnombre | null {
  const { unites, parMembre } = unitesDuSurnombre(combattants, cat, cible);
  const defensive = parMembre.get(cible.id);
  if (!defensive || assiseFerme(cible, cat)) return null;
  let surnombre: Surnombre | null = null;
  for (const adversaire of unites) {
    if (!unitesEngagees(defensive, adversaire)) continue;
    const courant = surnombreDuDuel(unites, adversaire, defensive, cat);
    if (courant && (!surnombre || courant.attaquants > surnombre.attaquants)) surnombre = courant;
  }
  return surnombre;
}

/** Les combattants posés et au contact de la cible. ZI 44 l.53 ; arbitrage #4202. */
export function auContactParmi(scene: Scene | null, combattants: readonly Combatant[], cible: Combatant, camp: Camp, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return combattants.filter((c) => campOf(c) === camp && !c.riderId && compteDansLeCombat(c, cat) && c.pos && auContact(scene, c, cible, cat));
}

/** Les alliés (même `campOf`) posés au contact de `c`, lui exclu. */
export function alliesAuContactParmi(scene: Scene | null, combattants: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return auContactParmi(scene, combattants, c, campOf(c), cat).filter((a) => a.id !== c.id);
}

/** Le décompte d'`auContactParmi`. */
export function effectifAuContactParmi(scene: Scene | null, combattants: readonly Combatant[], cible: Combatant, camp: Camp, cat: Catalogue = catalogueDuProcessus()): number {
  return auContactParmi(scene, combattants, cible, camp, cat).length;
}

/** Le bouclier du binôme de `c` et son porteur (ZI 44 l.53) : celui que tient un allié au contact (`auContactParmi`)
 *  quand `c` tient une arme dont c'est le `bouclierDEquipe`, ou celui que `c` tient au contact d'un allié qui tient une
 *  telle arme. `undefined` hors binôme. */
function binomeAuBouclier(scene: Scene | null, combattants: readonly Combatant[], c: Combatant, cat: Catalogue): { arme: Weapon; porteur: Combatant } | undefined {
  if (!compteDansLeCombat(c, cat) || !c.pos) return undefined;
  const allies = alliesAuContactParmi(scene, combattants, c, cat);
  for (const arme of c.weapons) {
    const id = arme.bouclierDEquipe?.id;
    const porteur = id ? allies.find((a) => a.weapons.some((w) => w.trappingId === id)) : undefined;
    if (porteur) return { arme: porteur.weapons.find((w) => w.trappingId === id)!, porteur };
  }
  const tenu = c.weapons.find((b) => b.trappingId && allies.some((a) => a.weapons.some((w) => w.bouclierDEquipe?.id === b.trappingId)));
  return tenu && { arme: tenu, porteur: c };
}

/** Le bouclier du binôme de `c` (`binomeAuBouclier`) : le lien qui refuse Course et Fuite et que la fuite lâche. */
export function bouclierDuBinome(scene: Scene | null, combattants: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  return binomeAuBouclier(scene, combattants, c, cat)?.arme;
}

/** Le bouclier du binôme qui couvre `c` en défense (`bouclierQuiCompte`, `rangedDefenseModes`) : `bouclierDuBinome`, sauf
 *  si son porteur vient d'en frapper (`bouclierQuiAFrappe`). CRB 087 l.40 */
export function bouclierDuBinomeEnDefense(scene: Scene | null, combattants: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const b = binomeAuBouclier(scene, combattants, c, cat);
  return b && !bouclierQuiAFrappe(b.porteur, b.arme) ? b.arme : undefined;
}

/** Le bouclier que `c` ne tient pas et qui couvre sa défense contre `arme` d'`attaquant` : celui qu'il a planté (`abriQuiCouvre`), sinon
 *  celui de son binôme (`bouclierDuBinomeEnDefense`). AA 52 l.15 ; ZI 44 l.53 */
export function bouclierQuiCouvre(scene: Scene | null, combattants: readonly Combatant[], c: Combatant, attaquant: Combatant, arme: Pick<Weapon, 'type'>, cat: Catalogue): Weapon | undefined {
  return abriQuiCouvre(c, attaquant, arme.type, sceneMetresPerTile(scene), cat) ?? bouclierDuBinomeEnDefense(scene, combattants, c, cat);
}

/** `bouclierQuiCouvre` parmi les combattants de la bataille en cours. */
export function bouclierQuiCouvreEnJeu(s: Pick<Jeu, 'scene' | 'battle'>, c: Combatant, attaquant: Combatant, arme: Pick<Weapon, 'type'>, cat: Catalogue): Weapon | undefined {
  return s.battle ? bouclierQuiCouvre(s.scene, s.battle.combatants, c, attaquant, arme, cat) : undefined;
}
