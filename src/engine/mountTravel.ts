/**
 * Montures en VOYAGE (EDOC 040-047) : profils, allures, endurance et séquelles, sur `src/data/montures.json` et
 * la table des Incidents de monte. Une monture du groupe est une Possession `nature: 'bete'` d'un héros dont le `creatureId`
 * figure dans `montures.json` ; la journée en selle se joue dans `src/noyau/journeeEnSelle.ts`. #617 ; #618 ; #6408
 */
import type { Combatant, LigneDeModificateur } from './types';
import { effectiveMovement, mouvementSousLaCharge, type ChargeDeTrait } from './encumbrance';
import { maxEncumbrance, totalEncumbrance } from './items/charge';
import { sizeGap, sizeVehicleEnc, tailleCourante } from './size';
import type { Possession } from './possession';
import { encDePortage, possessionLoadEnc, possessionRideable, profilDeLaBete } from './possession';
import { accepteUnCavalier } from './traits/dispatch';
import { tireLaCoque } from './shipCritical';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { interditsDesSequelles, sequellesDeLaBete, type BeteAuxSequelles } from './travelTables';
import { t, type MsgKey } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  coeurDeLaPartie,
  type Catalogue,
  entreeDe,
} from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { Id } from '../data/schemas/grammaire/ref';
import { mountProfileForCreature, type MountProfile } from './profilsDeMonture';

/** Une allure de monture. */
export type Allure = 'pas' | 'trot' | 'galop';
const ALLURE_KEY: Record<Allure, MsgKey> = { pas: 'mt.allurePas', trot: 'mt.allureTrot', galop: 'mt.allureGalop' };
/** Libellé JOUEUR d'une allure. */
export const allureLabel = (a: Allure): string => t(ALLURE_KEY[a]);
/** EDOC 043 l.5-9 */
const alluresDeVoyage = (cat: Catalogue) => garanti(entreeDe('regles', 'vitesse-de-voyage', cat)?.alluresDeVoyage, 'vitesse-de-voyage', 'allures de voyage');
/** Les km/h par point de Mouvement à l'allure `allure`. EDOC 043 l.5 */
const kmhParPoint = (allure: Allure, cat: Catalogue): number => alluresDeVoyage(cat)[allure].kmhParPoint;

/** Ce que la route lit d'une bête : son Mouvement, son Endurance, si elle trotte, et ce qu'elle porte. EDOC 041 l.99-122 */
export type ProfilDeRoute = Pick<MountProfile, 'm' | 'e' | 'trot'> & Partial<Pick<MountProfile, 'encPortee'>>;

/** Le profil de route de la bête `c` : sa ligne de `montures.json`, sinon sa fiche, qui ne trotte pas (`maison`). EDOC 041 l.99-122 */
export const profilDeRoute = (c: Pick<Combatant, 'creatureId' | 'movement' | 'characteristics'>, cat: Catalogue): ProfilDeRoute =>
  (c.creatureId ? mountProfileForCreature(c.creatureId, cat) : undefined) ?? { m: c.movement, e: c.characteristics.endurance, trot: false };

/** Bonus d'Endurance d'un profil (dizaines de E). */
export const mountBE = (p: Pick<ProfilDeRoute, 'e'>): number => Math.floor(p.e / 10);

/** Incidents de monte PERSISTANTS sur l'instance : l'id de l'incident (EDOC 043 l.22-39). */
export type MountInjury = Id<'incidentDeMonte'>;

/** Une monture du groupe : le héros propriétaire (= cavalier), la Possession `nature: 'bete'`, le profil EDOC, et le Mouvement que lui
 *  laissent ce qu'elle porte et son cavalier. EDOC 041 l.99-122 ; LDB 61 l.17 */
export interface PartyMount {
  hero: Combatant;
  possession: Possession & { nature: 'bete' };
  profile: MountProfile;
  mouvement: number;
}

/** Bêtes possédées par `h` que leur profil laisse le porter (`accepteUnCavalier`), où qu'elles soient et quel que
 *  soit leur état, dans l'ordre du registre (`possessions` = tout le registre du store, filtré par `ownerId`). */
export function betesQuiPeuventLePorter(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): (Possession & { nature: 'bete' })[] {
  return possessions.filter((p): p is Possession & { nature: 'bete' } =>
    p.ownerId === h.id && p.nature === 'bete' && encDePortage(p.corps) === undefined && accepteUnCavalier(profilDeLaBete(p, cat), h, cat));
}

/** La bête `p` est-elle à l'attelage d'une coque (`tireLaCoque`) ou d'un véhicule possédé (`atteleeA`) ? TOS 24 l.9 ; EDOC 044 l.50-68 */
const attelee = (p: Possession & { nature: 'bete' }, cat: Catalogue): boolean => p.atteleeA !== undefined || tireLaCoque({ station: p.corps?.station }, cat);

/** Bêtes qui peuvent porter `h` (`betesQuiPeuventLePorter`), avec lui (`avec-son-proprietaire`), montables (`possessionRideable`)
 *  et dételées (`attelee`). */
export function betesEnSelle(h: Combatant, possessions: Possession[], cat: Catalogue): (Possession & { nature: 'bete' })[] {
  return betesQuiPeuventLePorter(h, possessions, cat).filter((p) => p.location.kind === 'avec-son-proprietaire' && possessionRideable(p, cat) && !attelee(p, cat));
}

/** Bêtes en selle de `h` (`betesEnSelle`) qu'il n'a pas laissées sans cavalier (`sansCavalier`, #4804). */
function betesQuiLePortent(h: Combatant, possessions: Possession[], cat: Catalogue): (Possession & { nature: 'bete' })[] {
  return betesEnSelle(h, possessions, cat).filter((p) => !p.sansCavalier);
}

/** Ce que porte la `monture` au combat sous son `cavalier` : ses objets et lui, sur ce que son profil dit ; rien d'une bête sans profil,
 *  dont le livre ne dit pas le port. LDB 61 l.17 */
export function chargeEnSelle(monture: Combatant, cavalier: Combatant, cat: Catalogue): ChargeDeTrait | undefined {
  if (!monture.creatureId || !mountProfileForCreature(monture.creatureId, cat)) return undefined;
  return { enc: totalEncumbrance(monture, cat) + sizeVehicleEnc(cat)[tailleCourante(cavalier)], cap: maxEncumbrance(monture, cat) };
}

/** Monture UTILISABLE d'un héros : première bête qui le porte (`betesQuiLePortent`) au profil EDOC, et que sa charge ne cloue pas sur
 *  place (`mouvementSousLaCharge`). LDB 61 l.17, l.40 */
export function heroMount(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): PartyMount | undefined {
  for (const p of betesQuiLePortent(h, possessions, cat)) {
    const profile = 'id' in p.ref ? mountProfileForCreature(p.ref.id, cat) : undefined;
    const enc = possessionLoadEnc(p, possessions, cat) + sizeVehicleEnc(cat)[tailleCourante(h)];
    const mouvement = profile ? mouvementSousLaCharge(profile.m, { enc, cap: profile.encPortee }, cat) : 0;
    if (profile && mouvement > 0) return { hero: h, possession: p, profile, mouvement };
  }
  return undefined;
}

/** Monture de COMBAT d'un héros (LDB 14) : première bête qui le porte (`betesQuiLePortent`), sans profil EDOC
 *  requis (le `cheval` LDB n'en a pas). */
export function heroCombatMount(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): (Possession & { nature: 'bete' }) | undefined {
  return betesQuiLePortent(h, possessions, cat)[0];
}

/** Les bêtes qui suivent `h` : les siennes avec lui (`avec-son-proprietaire`) et non détruites, dans l'ordre du registre. */
export const betesDuHeros = (h: Combatant, possessions: readonly Possession[]): (Possession & { nature: 'bete' })[] =>
  possessions.filter((p): p is Possession & { nature: 'bete' } =>
    p.ownerId === h.id && p.nature === 'bete' && p.location.kind === 'avec-son-proprietaire' && !p.destroyed);

/** Les bêtes-compagnons de `h` : celles qui le suivent (`betesDuHeros`), hors sa monture de combat (`heroCombatMount`) et celles qui tirent une coque
 *  (`attelee`), dans l'ordre du registre ; `montable` quand elle pourrait le porter (`betesEnSelle`).
 *  LDB 75 l.11 ; LDB 13 l.14 ; #4804 */
export function compagnonsDuHeros(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): { bete: Possession & { nature: 'bete' }; montable: boolean }[] {
  const monture = heroCombatMount(h, possessions, cat);
  const enSelle = new Set(betesEnSelle(h, possessions, cat).map((p) => p.uid));
  return betesDuHeros(h, possessions)
    .filter((p) => p.uid !== monture?.uid && !attelee(p, cat))
    .map((bete) => ({ bete, montable: enSelle.has(bete.uid) }));
}

/** Les montures des héros VIVANTS du groupe (un héros = au plus une monture). */
export function partyMounts(party: Combatant[], possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): PartyMount[] {
  return party
    .filter((h) => !h.dead && !h.outOfRencontre)
    .map((h) => heroMount(h, possessions, cat))
    .filter((m): m is PartyMount => !!m);
}

/** Le groupe peut-il voyager en selle ? (chaque héros vivant a une monture utilisable). */
export function partyFullyMounted(party: Combatant[], possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): boolean {
  const alive = party.filter((h) => !h.dead && !h.outOfRencontre);
  return alive.length > 0 && alive.every((h) => !!heroMount(h, possessions, cat));
}

/** Ce que pèse sur la bête `p` celui de `gens` qu'elle porte, à sa Taille, quand tous vont en selle. LDB 61 l.17 */
export function poidsDuCavalier(p: Possession, gens: Combatant[], possessions: Possession[], cat: Catalogue): number {
  const monte = partyFullyMounted(gens, possessions, cat) ? partyMounts(gens, possessions, cat).find((m) => m.possession.uid === p.uid) : undefined;
  return monte ? sizeVehicleEnc(cat)[tailleCourante(monte.hero)] : 0;
}

/** Allures praticables par des bêtes de profil `profils` : le trot exige que TOUTES trottent (EDOC 041 l.113-122). */
export function availableAllures(profils: readonly Pick<ProfilDeRoute, 'trot'>[]): Allure[] {
  if (!profils.length) return [];
  return profils.every((p) => p.trot) ? ['pas', 'trot', 'galop'] : ['pas', 'galop'];
}

/** Ce que l'allure d'une bête lit d'elle : son profil de route et ses séquelles. */
interface BeteALAllure<P = Pick<ProfilDeRoute, 'trot'>> { profile: P; possession?: BeteAuxSequelles }

/** Allure EFFECTIVE d'une bête, en selle ou attelée : la plus lente de celle du groupe et de celles que ses séquelles
 *  imposent (EDOC 043 l.32) ; une bête qui ne trotte pas (EDOC 041 l.113-122) reste au pas quand le groupe trotte. */
function effectiveAllure({ profile, possession = {} }: BeteALAllure, allure: Allure, cat: Catalogue): Allure {
  const menee: Allure = allure === 'trot' && !profile.trot ? 'pas' : allure;
  return interditsDesSequelles(possession, cat).allures.reduce((a, b) => (plusVite(a, b, cat) ? b : a), menee);
}

const plusVite = (a: Allure, b: Allure, cat: Catalogue): boolean => kmhParPoint(a, cat) > kmhParPoint(b, cat);

/** Les séquelles que prend la bête forcée `m`, menée à `allure` au-delà de celle qu'une des siennes impose (`devient`). EDOC 043 l.32 */
export const sequellesPrisesAForcer = (m: Required<BeteALAllure>, allure: Allure, cat: Catalogue = catalogueDuProcessus()): MountInjury[] =>
  (m.possession.forcage?.ordre ? sequellesDeLaBete(m.possession, cat) : []).flatMap(({ mount }) =>
    (mount?.siForcee?.devient && mount.forcedAllure && plusVite(effectiveAllure(m, allure, cat), mount.forcedAllure, cat) ? [mount.siForcee.devient.id] : []));

/** Vitesse du groupe en selle (km/h) : la plus LENTE des montures à l'allure choisie, sous sa charge. EDOC 043 l.5 ; LDB 61 l.17 */
export function mountedSpeedKmh(mounts: PartyMount[], allure: Allure, cat: Catalogue = catalogueDuProcessus()): number {
  if (!mounts.length) return 0;
  return Math.min(...mounts.map((m) => m.mouvement * kmhParPoint(effectiveAllure(m, allure, cat), cat)));
}

/** Une bête à l'attelage : son corps, son profil de route, ses séquelles de route, et sa `charge` de trait ; sans elle, la sienne
 *  propre (`effectiveMovement`). SWC 05 l.13 */
export interface BeteDeTrait { bete: Combatant; profile: ProfilDeRoute; possession?: BeteAuxSequelles; charge?: ChargeDeTrait }

/** L'attelage `betes`, chacune sous ce qu'elle porte (`portee`) et sa part de ce qu'il tire : la `part` du poids du
 *  véhicule, de son chargement et de ses `gens`, chacun selon sa Taille, partagée entre elles. SWC 05 l.11-13 ; EDOC 044 l.68 */
export function attelageCharge(betes: readonly (Omit<BeteDeTrait, 'charge'> & { portee: number })[], tire: { enc: number; chargement: number; gens: readonly Combatant[]; part: number }, cat: Catalogue): BeteDeTrait[] {
  const poids = sizeVehicleEnc(cat);
  const total = tire.gens.reduce((n, g) => n + poids[tailleCourante(g)], tire.enc + tire.chargement);
  return betes.map(({ portee, ...b }) => ({ ...b, charge: { enc: portee + (total * tire.part) / betes.length, cap: b.profile.encPortee ?? maxEncumbrance(b.bete, cat) } }));
}

/** Le Mouvement de l'attelage `betes` : celui de sa bête la plus lente, sous sa charge ; 0 sans bête. EDOC 043 l.5 ; SWC 05 l.95 */
export const mouvementDeLAttelage = (betes: readonly BeteDeTrait[], cat: Catalogue): number =>
  (betes.length ? Math.min(...betes.map((b) => effectiveMovement(b.bete, cat, b.charge))) : 0);

/** Vitesse de l'attelage `betes` (km/h) à l'allure choisie, celle de sa bête la plus lente. EDOC 043 l.5, EDOC 044 l.48 */
export const vitesseDeLAttelage = (betes: readonly BeteDeTrait[], allure: Allure, cat: Catalogue): number =>
  (betes.length ? Math.min(...betes.map((b) => effectiveMovement(b.bete, cat, b.charge) * kmhParPoint(effectiveAllure(b, allure, cat), cat))) : 0);

/** La bête `p` est-elle trop petite pour l'attelage : sous la Taille Moyenne, sans ligne à `montures.json` (`maison`) ?
 *  EDOC 041 l.99-122 */
export const tropPetitePourTirer = (p: Possession & { nature: 'bete' }, cat: Catalogue): boolean =>
  sizeGap(profilDeLaBete(p, cat).size, undefined, cat) < 0 && !('id' in p.ref && mountProfileForCreature(p.ref.id, cat));

/** Endurance d'une allure, en heures. EDOC 043 l.7-9 */
export function allureEnduranceHours(p: Pick<ProfilDeRoute, 'e'>, allure: Allure, cat: Catalogue): number {
  const { heures, parBonus } = alluresDeVoyage(cat)[allure];
  return heures + parBonus * mountBE(p);
}

/** Bête Boiteuse MENÉE à pied (EDOC 043 l.22) : plafond de km/h d'un groupe dont un héros vivant mène une bête boiteuse avec lui
 *  (`avec-son-proprietaire`). `null` si aucune. */
export function lameLedCapKmh(party: Combatant[], possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): number | null {
  let cap: number | null = null;
  const heroIds = new Set(party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => h.id));
  for (const p of possessions) {
    if (p.nature !== 'bete' || p.location.kind !== 'avec-son-proprietaire' || !heroIds.has(p.ownerId) || !interditsDesSequelles(p, cat).moitieDeLaMarche) continue;
    if (!('id' in p.ref)) continue;
    const profile = mountProfileForCreature(p.ref.id, cat);
    if (!profile) continue;
    const kmh = (profile.m * kmhParPoint('pas', cat)) / 2;
    cap = cap == null ? kmh : Math.min(cap, kmh);
  }
  return cap;
}

/** Les heures ENTAMÉES au-delà de l'endurance de `allure`, d'une bête en selle ou attelée, pour `heures` de route après `dejaFaites` le même jour.
 *  EDOC 043 l.7-11 ; #340 */
export function heuresDeSurEndurance(mount: BeteALAllure<ProfilDeRoute>, heures: number, allure: Allure, dejaFaites: number, cat: Catalogue = catalogueDuProcessus()): number {
  const endurance = allureEnduranceHours(mount.profile, effectiveAllure(mount, allure, cat), cat);
  const enTrop = (duJour: number) => Math.max(0, Math.ceil(duJour - endurance - 1e-9));
  return enTrop(dejaFaites + heures) - enTrop(dejaFaites);
}

/** Les malus que les séquelles de la bête `p` donnent aux Tests de Chevaucher, une ligne chacun, à l'échelle du cœur.
 *  EDOC 043 l.39 ; CRB 116 l.17-19 */
export function lignesDesSequelles(p: Extract<Possession, { nature: 'bete' }>, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur[] {
  return sequellesDeLaBete(p, cat).flatMap(({ id, label, mount }) => {
    const malus = mount?.ridingPenalty;
    if (!malus) return [];
    const nom = { label, famille: 'circonstance', ref: { category: 'effectTableRows', id } } as const;
    return [POLITIQUES_DU_COEUR[coeurDeLaPartie(cat)].echelle === 'dr' ? { ...nom, dr: drDuPourcentage(malus) } : { ...nom, value: malus }];
  });
}
