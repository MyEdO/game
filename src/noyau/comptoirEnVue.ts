/**
 * LE COMPTOIR EN VUE (MyEdO/game#7875) — ce qu'un objet vaut pour la bande qui le regarde chez un marchand : sa sorte et son groupe,
 * qui le manie, et ce que chaque membre y gagne une fois équipé (`essaiDe`) : son score, ses Dégâts, ses Points d'Armure, sa charge.
 * Lecteur PUR.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant, ItemInstance, VehicleData, Weapon } from '../engine/types';
import type { Money } from '../engine/money';
import { armeDeMainPrincipale } from '../engine/combat';
import { attackTestOf, hasWeaponGroupSkill } from '../engine/modeDeCombat';
import { catalogEntryOf } from '../engine/articles';
import { effectiveArmourAt, forceDuPorteur } from '../engine/characteristics';
import { chargementDuVehicule } from '../engine/coque';
import { chargeLArme } from '../engine/items/munitions';
import { isShieldItem, isUnarmed } from '../engine/items/arme';
import { estUneArmureDuPorteur } from '../engine/items/dotations';
import { itemLabel } from '../engine/items/don';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { weaponFromItem } from '../engine/items/lots';
import { hydratePoste } from '../engine/items/postes';
import { mountProfileForCreature } from '../engine/profilsDeMonture';
import { contenanceDuNavire } from '../engine/navalTraits';
import { profilDArme } from '../engine/weaponStats';
import { testValue } from '../engine/skills';
import { itemCapability, objetsAuMonde } from '../engine/capabilities';
import { heroCombatMount } from '../engine/mountTravel';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AcheteurPrefere } from '../data/schemas/grammaire/offreDuMarchand';
import { memoParIdentite } from '../lib/memoParIdentite';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import type { PlayerText } from '../i18n/playerText';
import { essaiDe } from './affairesDesMorts';
import { armesDuCombattant } from './equipementDessine';
import { accordDeLObjet } from './ficheDuPorteur';
import { refusDEquiperLHomme } from './lieutenants';
import { echoppesDuLieu } from './lieuFlow';
import { destinatairesDesAchats, lignesDAchat, objetDeLArticle, porteursDeLaVisite, RAGOT_AU_MARCHE, type MerchantState, defautAvoue } from './etalDuMarchand';
import {
  sellRefusal,
} from './merchantFlow';
import { marchandeurPrevu } from './negoceDeCargaison';
import { facteurDePreference } from './preneurDeLEtal';
import { effectifDeLaCompagnie } from './compagnies';
import { testeurPrevu } from './jetDeGroupe';
import { lieuDuGroupe, placeServiceMerchantId } from './worldMap';
import { variationDuMarchandage, type SensDuPrix } from '../engine/bargain';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { nomDuMembre, nomEnVue } from './visionDuGroupe';
import type { Jeu } from './etat';
import { garanti } from '../lib/garanti';

export type SorteDObjet = 'melee' | 'distance' | 'bouclier' | 'armure' | 'munition' | 'autre';

/** Ce qu'un objet montre de lui avant tout porteur : `groupe`, son groupe d'armes ou d'armures ; `manie`, quelqu'un de la bande s'en sert. */
export interface ObjetAuComptoir { objet: ItemInstance; sorte: SorteDObjet; groupe: { id: string; nom: string } | null; manie: boolean }

/** Ce qu'une unité vendue montre d'elle (`uniteAuComptoir`). */
export type UniteAuComptoir =
  | { nature: 'engin'; piece: ItemInstance }
  | { nature: 'bete'; mouvement?: number; capacite?: number }
  | { nature: 'navire' | 'vehicule'; vehicule: VehicleData; coque: NonNullable<VehicleData['hull']>['char'] | undefined; navire: VehicleData['ship']; capacite: number | undefined };

/** Une chose que porte un membre : son nom et l'accord de son article. */
export interface ChosePortee { nom: string; accord: ReturnType<typeof accordDeLObjet> }

/** Ce qu'un membre ferait d'un objet : ce qu'il a déjà de cette sorte ; son Test avant (`null` : il n'a rien de tel en main) et après, et s'il en a la
 *  Spécialisation ; ses Dégâts et ses Points d'Armure avant et après ; `charge` : lui, l'objet et `pris` sur lui ; ses munitions restantes ; `gain` : ce que
 *  l'équiper lui apporte (`essaiDe`), ou à sa monture. */
export interface EssaiDUnMembre {
  id: string;
  nom: PlayerText;
  porte: ChosePortee | null;
  /** Sans rien en main, l'arme de son corps. */
  frappe: string | null;
  test: { valeurs: [avant: number | null, apres: number]; sait: boolean } | null;
  degats: [avant: number | null, apres: number] | null;
  armure: [avant: number, apres: number] | null;
  charge: Combatant;
  reste: number | null;
  gain: number;
}

/** L'essai de qui peut se voir offrir un article : son prix à sa Taille, ce qui l'empêche de le prendre, et combien le panier lui en tient. */
export interface EssaiDeLArticle extends EssaiDUnMembre { prix: Money | null; refus: RaisonDuRefus | null; auPanier: number }

const chose = (it: ItemInstance, cat: Catalogue): ChosePortee => ({ nom: itemLabel(it, cat), accord: accordDeLObjet(it, cat) });

export const sorteDeLObjet = (it: ItemInstance): SorteDObjet => {
  if (isShieldItem(it)) return 'bouclier';
  if (estUneArmureDuPorteur(it)) return 'armure';
  if (it.kind === 'ammo') return 'munition';
  return it.kind === 'melee' || it.kind === 'distance' ? it.kind : 'autre';
};

/** Le groupe d'armes ou d'armures de `it`. */
export function groupeDeLObjet(it: Pick<ItemInstance, 'subType'>, cat: Catalogue): ObjetAuComptoir['groupe'] {
  const groupe = entreeDe('weaponGroups', it.subType, cat);
  return groupe ? { id: groupe.id, nom: groupe.label } : null;
}

const objetsDesArticles = memoParIdentite((_cat: Catalogue) => new Map<string, ItemInstance | null>());
/** L'objet que donnerait l'article `id` à l'étal `m`, un par article ; `null` pour une bête, un véhicule ou un engin. */
function objetALEtal(m: Pick<MerchantState, 'offre' | 'stock'>, id: string, cat: Catalogue): ItemInstance | null {
  const defaut = defautAvoue(m, id);
  const retenus = objetsDesArticles(cat), cle = [id, defaut ?? '', m.offre ? jsonCanonique(m.offre) : ''].join('|');
  if (!retenus.has(cle)) retenus.set(cle, objetDeLArticle(id, () => `etal/${id}`, undefined, m.offre, cat, defaut));
  return retenus.get(cle)!;
}

const armesDe = (h: Combatant): Weapon[] => (h.weapons ?? []).filter((w) => w.uid !== undefined);
const chargeUneArme = (s: Jeu, h: Combatant, it: ItemInstance, cat: Catalogue) => {
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  return [...armesDe(h), ...objetsAuMonde(h).filter((i) => i.kind === 'distance')].find((w) => chargeLArme(resoudre, it, w, cat));
};

/** `h` se sert-il de `it` : la Spécialisation de l'arme, une arme que la munition charge, une armure qui lui va. */
function manie(s: Jeu, h: Combatant, it: ItemInstance, cat: Catalogue): boolean {
  if (it.kind === 'melee' || it.kind === 'distance') return isShieldItem(it) || hasWeaponGroupSkill(h, weaponFromItem(it, undefined, undefined, undefined, cat), it.kind, cat);
  if (it.kind === 'ammo') return chargeUneArme(s, h, it, cat) !== undefined;
  return !estUneArmureDuPorteur(it) || (essaiDe(cat)(h)(it)?.gain ?? 0) > 0;
}

/** L'objet `id` du catalogue, hors de tout étal, sa sorte et son groupe ; `null` s'il n'est pas un objet. MyEdO/game#5215 */
export function objetDuCatalogue(id: string, cat: Catalogue): Omit<ObjetAuComptoir, 'manie'> | null {
  const objet = objetALEtal({ stock: [] }, id, cat);
  return objet && { objet, sorte: sorteDeLObjet(objet), groupe: groupeDeLObjet(objet, cat) };
}

/** L'objet `id` du catalogue est-il une munition qu'aucune arme de `h` ne charge ? */
export function munitionSansArme(s: Jeu, h: Combatant, id: string, cat: Catalogue): boolean {
  const objet = objetALEtal({ stock: [] }, id, cat);
  return objet?.kind === 'ammo' && chargeUneArme(s, h, objet, cat) === undefined;
}

/** L'article `id` de l'étal `m` (`ObjetAuComptoir`), `null` s'il n'est pas un objet. */
export function objetAuComptoir(s: Jeu, m: MerchantState, id: string, cat: Catalogue): ObjetAuComptoir | null {
  const objet = objetALEtal(m, id, cat);
  if (!objet) return null;
  return { objet, sorte: sorteDeLObjet(objet), groupe: groupeDeLObjet(objet, cat), manie: destinatairesDesAchats(s, m, cat, id).some((h) => manie(s, h, objet, cat)) };
}

/** Ce que montre d'elle, neuve, l'unité de l'article `cle` : la fiche d'un véhicule ou d'un navire et ce qu'il charge, le Mouvement et le port
 *  d'une bête adulte, la pièce d'un engin ; `null` pour ce qui n'en est pas une. PUR. */
export function uniteAuComptoir(cle: string, cat: Catalogue): UniteAuComptoir | null {
  const unite = catalogEntryOf(cle, cat)?.unit;
  if (!unite || unite.jeune) return null;
  if (unite.kind === 'engin') return { nature: 'engin', piece: hydratePoste({ engin: { id: unite.id } }, cle, cat).item };
  if (unite.kind === 'bete') {
    const monture = mountProfileForCreature(unite.id, cat);
    return { nature: 'bete', mouvement: monture?.m ?? garanti(entreeDe('creatures', unite.id, cat), unite.id, 'bête au catalogue').char.M ?? undefined, capacite: monture?.encPortee };
  }
  const vehicule = garanti(entreeDe('vehicles', unite.id, cat), unite.id, 'véhicule au catalogue');
  return {
    nature: unite.kind === 'navire' ? 'navire' : 'vehicule', vehicule, coque: vehicule.hull?.char, navire: vehicule.ship,
    capacite: vehicule.ship ? contenanceDuNavire(unite.id, undefined, cat) : chargementDuVehicule(vehicule),
  };
}

/** Ce que `h`, qui emporte déjà `pris`, ferait de `it`. */
export function essaiDUnMembre(s: Jeu, h: Combatant, it: ItemInstance, pris: readonly ItemInstance[], cat: Catalogue): EssaiDUnMembre {
  const sorte = sorteDeLObjet(it), essai = essaiDe(cat)(h)(it), apres = essai?.apres ?? h;
  const arme = it.kind === 'melee' || it.kind === 'distance' ? armesDe(apres).find((w) => w.uid === it.uid) ?? weaponFromItem(it, undefined, undefined, undefined, cat) : null;
  const degatsDe = (c: Combatant, w: Weapon) => profilDArme(w, forceDuPorteur(c, cat), cat).degats?.total ?? null;
  const objetDe = (uid: string | undefined) => h.items?.find((i) => i.uid === uid);
  const tenue = arme && armesDuCombattant(h, cat).tenues.map((x) => x.arme).find((w) => w.type === arme.type && objetDe(w.uid) && isShieldItem(objetDe(w.uid)!) === (sorte === 'bouclier'));
  const chargee = it.kind === 'ammo' ? chargeUneArme(s, h, it, cat) : undefined;
  const surLui = estUneArmureDuPorteur(it) && it.locs && (h.items ?? []).find((i) => i.equipped && i.kind === 'armor' && i.locs?.some((l) => it.locs!.includes(l)));
  const porte = tenue ? objetDe(tenue.uid) : chargee ? objetDe(chargee.uid) : surLui;
  const pa = (c: Combatant) => Math.max(...it.locs!.map((l) => effectiveArmourAt(c, l, cat)));
  const enMain = tenue ?? (sorte === 'melee' ? armeDeMainPrincipale(h, cat) : undefined);
  const testDe = (c: Combatant, w: Weapon) => testValue(c, attackTestOf(c, w, w.type, { cat }), undefined, cat);
  const degats = arme && sorte !== 'bouclier' ? degatsDe(apres, arme) : null;
  return {
    id: h.id, nom: nomDuMembre(s, h), porte: porte ? chose(porte, cat) : null,
    test: arme ? { valeurs: [enMain ? testDe(h, enMain) : null, testDe(apres, arme)], sait: hasWeaponGroupSkill(apres, arme, arme.type, cat) } : null,
    frappe: !porte && enMain && !isUnarmed(enMain) ? enMain.label : null,
    degats: degats === null ? null : [enMain ? degatsDe(h, enMain) : null, degats],
    armure: estUneArmureDuPorteur(it) && it.locs?.length ? [pa(h), essai ? pa(apres) : pa(h)] : null,
    charge: essai && essai.gain > 0 ? { ...essai.apres, items: [...(essai.apres.items ?? []), ...pris] } : { ...h, items: [...(h.items ?? []), ...pris, { ...it, equipped: false }] },
    reste: it.kind === 'ammo' ? (h.items ?? []).filter((i) => i.trappingId === it.trappingId).reduce((n, i) => n + unitesDeLObjet(i), 0) : null,
    gain: essai?.gain ?? (itemCapability(it, 'armureDeMonture') && heroCombatMount(h, s.possessions, cat) ? 1 : 0),
  };
}

/** Ce que chaque membre que l'achat peut nommer (`destinatairesDesAchats`) ferait de l'article `id`, au prix et au refus de sa ligne. */
export function essaisDeLArticle(s: Jeu, m: MerchantState, id: string, cat: Catalogue): EssaiDeLArticle[] {
  const objet = objetALEtal(m, id, cat);
  return !objet ? [] : destinatairesDesAchats(s, m, cat, id).map((h) => {
    const ligne = lignesDAchat(s, { ...m, destinataire: h.id }, cat, id).find((l) => l.id === id);
    const pris = m.cart.flatMap((c) => (c.commande ? [] : (c.pour ?? []).filter((x) => x === h.id).flatMap(() => objetALEtal(m, c.id, cat) ?? [])));
    return {
      ...essaiDUnMembre(s, h, objet, pris, cat), prix: ligne?.prix ?? null, refus: ligne ? ligne.refus : refusDEquiperLHomme(s, h, [objet]),
      auPanier: m.cart.find((c) => c.id === id)?.pour?.filter((x) => x === h.id).length ?? 0,
    };
  });
}

/** Ce que chaque autre membre qui y gagne ferait de `it`, que porte `porteur`. */
export const essaisDuBien = (s: Jeu, m: MerchantState, porteur: string, it: ItemInstance, cat: Catalogue): EssaiDUnMembre[] =>
  destinatairesDesAchats(s, m, cat).filter((h) => h.id !== porteur).map((h) => essaiDUnMembre(s, h, it, [], cat)).filter((e) => e.gain > 0 && e.test?.sait !== false);

/** L'enseigne de l'échoppe `m` et le lieu où elle se tient : le nom de son établissement, sinon celui de qui la tient. */
export function enseigneDuComptoir(s: Jeu, m: MerchantState): { nom: string; lieu: string | null } {
  const ici = lieuDuGroupe(s, m.compagnie);
  const echoppe = ici && echoppesDuLieu(s, m.compagnie).find((x) => placeServiceMerchantId({ lieu: ici.id, etablissement: x.id }) === m.entityId);
  return { nom: echoppe?.label ?? nomEnVue(s, m.entityId) ?? '', lieu: ici?.label ?? null };
}

/** Qui jette un Test pour la bande : son nom et la valeur de son Test. */
export interface MeilleurAuTest { nom: PlayerText; valeur: number }
const meilleurAuTest = (s: Jeu, membres: readonly Combatant[], t: { id: string; value: number } | null): MeilleurAuTest | null =>
  t && { nom: nomDuMembre(s, garanti(membres.find((h) => h.id === t.id), t.id, 'membre qui teste')), valeur: t.value };

/** Qui marchande au mieux à l'échoppe `m`, et ce que change au prix un Marchandage gagné dans le sens `sens`, au moins et au plus. LDB 59 l.43, l.54 */
export function marchandeurAuComptoir(s: Jeu, m: MerchantState, sens: SensDuPrix, cat: Catalogue): (MeilleurAuTest & { gain: [auMoins: number, auPlus: number] }) | null {
  const membres = porteursDeLaVisite(s, m);
  const qui = meilleurAuTest(s, membres, marchandeurPrevu(membres, cat));
  const gain = (drNet: number) => Math.abs(variationDuMarchandage({ won: true, drNet, negotiator: false }, sens, cat));
  return qui && { ...qui, gain: [gain(0), gain(Infinity)] };
}

/** Qui cherche au mieux ce qui manque à l'étal. LDB 59 l.50 */
export const chercheurAuComptoir = (s: Jeu, cat: Catalogue): MeilleurAuTest | null => meilleurAuTest(s, s.party, testeurPrevu({ membres: s.party }, RAGOT_AU_MARCHE, cat));

/** Combien de fois sa valeur l'échoppe `m` paie l'objet `it` (`facteurDePreference`), et les métiers qui le paieraient davantage. Lustria 85 l.7 */
export function preferencesDuBien(s: Jeu, m: MerchantState, it: ItemInstance, cat: Catalogue): { ici: number; ailleurs: AcheteurPrefere[] } {
  const t = ficheDObjetPorte(it, objetDuNarratif(s.campaignNarratif, cat));
  const ici = facteurDePreference(s, m, t, cat);
  return { ici, ailleurs: (t?.acheteursPreferes ?? []).filter((p) => p.facteur > ici) };
}

/** Ce que la bande porte à l'échoppe `m` : chaque objet dont l'échoppe parlerait, hors la bourse, son porteur, et s'il lui est de trop — une arme, un bouclier ou une armure
 *  que ses panoplies et son corps laissent au sac, ou une prise à revendre. */
export function biensALaVente(s: Jeu, m: MerchantState, cat: Catalogue): { porteur: Combatant; objet: ItemInstance; surSoi: boolean; deTrop: boolean }[] {
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  return effectifDeLaCompagnie(s, m.compagnie).flatMap((h) => (h.items ?? []).filter((it) => !it.money).flatMap((it) => {
    const refus = sellRefusal(it, resoudre, { s, m }, cat);
    if (refus && (refus.motif === 'bienDeLHomme' || refus.motif === 'objetIncessible' || refus.motif === 'preneurSansInteret')) return [];
    const surSoi = !!it.equipped || !!h.loadouts?.some((l) => l.main === it.uid || l.secondaire === it.uid);
    const sorte = sorteDeLObjet(it);
    return [{ porteur: h, objet: it, surSoi, deTrop: !surSoi && !refus && ((sorte !== 'munition' && sorte !== 'autre') || !!entreeDe('trappings', it.trappingId, cat)?.valeurDeRevente) }];
  }));
}
