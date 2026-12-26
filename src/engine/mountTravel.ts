/**
 * Montures en VOYAGE (EDOC 07) : profils, allures, endurance et séquelles, sur `src/data/montures.json` et
 * `incidents-monture.json`. Une monture du groupe est une Possession `nature: 'bete'` d'un héros dont le `creatureId`
 * figure dans `montures.json` ; la journée en selle se joue dans `src/noyau/journeeEnSelle.ts`. #617 ; #618 ; #6408
 */
import type { Combatant, LigneDeModificateur } from './types';
import type { Possession } from './possession';
import { encDePortage, possessionRideable, profilDeLaBete } from './possession';
import { accepteUnCavalier } from './traits/dispatch';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { interditsDesSequelles, sequellesDeLaBete } from './travelTables';
import { t, type MsgKey } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { Id } from '../data/schemas/grammaire/ref';

export type Allure = 'pas' | 'trot' | 'galop';
const ALLURE_KEY: Record<Allure, MsgKey> = { pas: 'mt.allurePas', trot: 'mt.allureTrot', galop: 'mt.allureGalop' };
/** Libellé JOUEUR d'une allure — fonction, jamais carte de phrases figée à l'évaluation du module
 *  (elle ne suivrait pas `setLocale`, dette nommée de `src/i18n/index.ts`). */
export const allureLabel = (a: Allure): string => t(ALLURE_KEY[a]);
/** EDOC 07 l.140 : km/h par point de Mouvement, selon l'allure. */
export const ALLURE_KMH_PER_M: Record<Allure, number> = { pas: 1.5, trot: 2.5, galop: 3 };

/** Une ligne de la table EDOC (M + Endurance + « trotte ou pas ») liée aux créatures possédables (Possession
 *  `nature: 'bete'`, SOCLE POSSESSIONS #617/#618). */
export type MountProfile = EntreeDuDataset<'montures'>;

const montureParCreature = memoParIdentite((cat: Catalogue) =>
  new Map<string, MountProfile>(collectionDuCatalogue('montures', cat).flatMap((p) => p.creatureIds.map((c) => [c, p] as const))),
);

export function mountProfileById(id: string, cat: Catalogue = catalogueDuProcessus()): MountProfile | undefined {
  return entreeDe('montures', id, cat);
}
export function mountProfileForCreature(creatureId: string, cat: Catalogue = catalogueDuProcessus()): MountProfile | undefined {
  return montureParCreature(cat).get(creatureId);
}
/** Bonus d'Endurance d'un profil (dizaines de E). */
export const mountBE = (p: MountProfile): number => Math.floor(p.e / 10);

/** Incidents de monte PERSISTANTS sur l'instance : l'id de l'incident (EDOC 07 l.157-174). */
export type MountInjury = Id<'incidentDeMonte'>;

/** Une monture du groupe : le héros propriétaire (= cavalier), la Possession `nature: 'bete'`, le profil EDOC. */
export interface PartyMount {
  hero: Combatant;
  possession: Possession & { nature: 'bete' };
  profile: MountProfile;
}

/** Bêtes possédées par `h` que leur profil laisse le porter (`accepteUnCavalier`), où qu'elles soient et quel que
 *  soit leur état, dans l'ordre du registre (`possessions` = tout le registre du store, filtré par `ownerId`). */
export function betesQuiPeuventLePorter(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): (Possession & { nature: 'bete' })[] {
  return possessions.filter((p): p is Possession & { nature: 'bete' } =>
    p.ownerId === h.id && p.nature === 'bete' && encDePortage(p.corps) === undefined && accepteUnCavalier(profilDeLaBete(p, cat), h, cat));
}

/** Bêtes qui peuvent porter `h` (`betesQuiPeuventLePorter`), avec lui (`avec-son-proprietaire`) et montables (`possessionRideable`). */
export function betesEnSelle(h: Combatant, possessions: Possession[], cat: Catalogue): (Possession & { nature: 'bete' })[] {
  return betesQuiPeuventLePorter(h, possessions, cat).filter((p) => p.location.kind === 'avec-son-proprietaire' && possessionRideable(p, cat));
}

/** Bêtes en selle de `h` (`betesEnSelle`) qu'il n'a pas laissées sans cavalier (`sansCavalier`, #4804). */
function betesQuiLePortent(h: Combatant, possessions: Possession[], cat: Catalogue): (Possession & { nature: 'bete' })[] {
  return betesEnSelle(h, possessions, cat).filter((p) => !p.sansCavalier);
}

/** Monture UTILISABLE d'un héros : première bête qui le porte (`betesQuiLePortent`) au profil EDOC. */
export function heroMount(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): PartyMount | undefined {
  for (const p of betesQuiLePortent(h, possessions, cat)) {
    const profile = 'id' in p.ref ? mountProfileForCreature(p.ref.id, cat) : undefined;
    if (profile) return { hero: h, possession: p, profile };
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

/** Les bêtes-compagnons de `h` : celles qui le suivent (`betesDuHeros`), hors sa monture de combat (`heroCombatMount`), dans l'ordre du registre ; `montable` quand elle pourrait le porter (`betesEnSelle`).
 *  LDB 75 l.11 ; LDB 13 l.14 ; #4804 */
export function compagnonsDuHeros(h: Combatant, possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): { bete: Possession & { nature: 'bete' }; montable: boolean }[] {
  const monture = heroCombatMount(h, possessions, cat);
  const enSelle = new Set(betesEnSelle(h, possessions, cat).map((p) => p.uid));
  return betesDuHeros(h, possessions)
    .filter((p) => p.uid !== monture?.uid)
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

/** Allures praticables PAR LE GROUPE : le trot exige que TOUTES les bêtes trottent (l.121-130). */
export function availableAllures(mounts: PartyMount[]): Allure[] {
  if (!mounts.length) return [];
  return mounts.every((m) => m.profile.trot) ? ['pas', 'trot', 'galop'] : ['pas', 'galop'];
}

/** Allure EFFECTIVE d'une bête : la plus lente de celle du groupe et de celles que ses séquelles imposent (l.167) ; une
 *  bête qui ne trotte pas (l.121-130) reste au pas quand le groupe trotte. */
function effectiveAllure(m: PartyMount, allure: Allure, cat: Catalogue): Allure {
  const menee: Allure = allure === 'trot' && !m.profile.trot ? 'pas' : allure;
  return interditsDesSequelles(m.possession, cat).allures.reduce((a, b) => (plusVite(a, b) ? b : a), menee);
}

const plusVite = (a: Allure, b: Allure): boolean => ALLURE_KMH_PER_M[a] > ALLURE_KMH_PER_M[b];

/** Les séquelles que prend la bête forcée `m`, menée à `allure` au-delà de celle qu'une des siennes impose (`devient`). EDOC 07 l.167 */
export const sequellesPrisesAForcer = (m: PartyMount, allure: Allure, cat: Catalogue = catalogueDuProcessus()): MountInjury[] =>
  (m.possession.forcage?.ordre ? sequellesDeLaBete(m.possession, cat) : []).flatMap(({ mount }) =>
    (mount?.siForcee?.devient && mount.forcedAllure && plusVite(effectiveAllure(m, allure, cat), mount.forcedAllure) ? [mount.siForcee.devient.id] : []));

/** Vitesse du groupe en selle (km/h) : la plus LENTE des montures à l'allure choisie (EDOC 07 l.140). */
export function mountedSpeedKmh(mounts: PartyMount[], allure: Allure, cat: Catalogue = catalogueDuProcessus()): number {
  if (!mounts.length) return 0;
  return Math.min(...mounts.map((m) => m.profile.m * ALLURE_KMH_PER_M[effectiveAllure(m, allure, cat)]));
}

/** Endurance d'une allure, en heures (EDOC 07 l.142-144) : pas 12 h ; trot BE h ; galop ½ BE h. */
export function allureEnduranceHours(p: MountProfile, allure: Allure): number {
  if (allure === 'pas') return 12;
  return allure === 'trot' ? mountBE(p) : mountBE(p) / 2;
}

/** Bête Boiteuse MENÉE à pied (l.157) : plafond de km/h d'un groupe dont un héros vivant mène une bête boiteuse avec lui
 *  (`avec-son-proprietaire`). `null` si aucune. */
export function lameLedCapKmh(party: Combatant[], possessions: Possession[], cat: Catalogue = catalogueDuProcessus()): number | null {
  let cap: number | null = null;
  const heroIds = new Set(party.filter((h) => !h.dead && !h.outOfRencontre).map((h) => h.id));
  for (const p of possessions) {
    if (p.nature !== 'bete' || p.location.kind !== 'avec-son-proprietaire' || !heroIds.has(p.ownerId) || !interditsDesSequelles(p, cat).moitieDeLaMarche) continue;
    if (!('id' in p.ref)) continue;
    const profile = mountProfileForCreature(p.ref.id, cat);
    if (!profile) continue;
    const kmh = (profile.m * ALLURE_KMH_PER_M.pas) / 2;
    cap = cap == null ? kmh : Math.min(cap, kmh);
  }
  return cap;
}

/** Les heures en selle ENTAMÉES au-delà de l'endurance de `allure` pour `heures` chevauchées après `dejaFaites` le même jour.
 *  EDOC 07 l.142-146 ; #340 */
export function heuresDeSurEndurance(mount: PartyMount, heures: number, allure: Allure, dejaFaites: number, cat: Catalogue = catalogueDuProcessus()): number {
  const endurance = allureEnduranceHours(mount.profile, effectiveAllure(mount, allure, cat));
  const enTrop = (duJour: number) => Math.max(0, Math.ceil(duJour - endurance - 1e-9));
  return enTrop(dejaFaites + heures) - enTrop(dejaFaites);
}

/** Les malus que les séquelles de la bête `p` donnent aux Tests de Chevaucher, une ligne chacun, à l'échelle du cœur.
 *  EDOC 07 l.174 ; CRB 116 l.17-19 */
export function lignesDesSequelles(p: Extract<Possession, { nature: 'bete' }>, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur[] {
  return sequellesDeLaBete(p, cat).flatMap(({ id, label, mount }) => {
    const malus = mount?.ridingPenalty;
    if (!malus) return [];
    const nom = { label, famille: 'circonstance', ref: { category: 'incidentsMonture', id } } as const;
    return [POLITIQUES_DU_COEUR[coeurDeLaPartie(cat)].echelle === 'dr' ? { ...nom, dr: drDuPourcentage(malus) } : { ...nom, value: malus }];
  });
}
