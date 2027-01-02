/**
 * LES CONTACTS DU GROUPE (MyEdO/game#7420, plan `docs/plans/2026-12-22-guet-justice-prisons-contacts.md`) : les ops des
 * Contacts (famille `contacts`) sur ceux de chaque héros (`Combatant.contacts`, `engine/contacts.ts`),
 * et ce que coûte d'en établir un. DSLF 050 ; DSLF 052 ; DSLF 053
 */
import { lieuxParDistance } from './mesureDesRoutes';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { ContexteDuMonde } from './opsDuMonde';
import type { OpDeFamille } from '../engine/famillesDOps';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import type { IdDeLieu } from '../lib/idDeLieu';
import { contactAuxCrans, contactPresent, memeContact, relationDuJet, serviceDuJet, trimestreEchu, type Contact, type RefDeContact } from '../engine/contacts';
import { presenceDuGuet } from '../engine/effectifs';
import { memeVille, type MondeEnLecture } from '../engine/factions';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { valeurAuxDes } from '../engine/formule';
import { MINUTES_PER_DAY } from '../engine/clock';
import { cocherLesContacts } from '../engine/casesDeCarriere';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { conditionCtxDe } from './bourseFlow';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import { lieuDuHeros } from './justiceFlow';
import { ecrireActeur } from './monde/combatants';
import { nomDuLieu } from './worldMap';

/** Les Contacts des `sortes` que le héros `hero` a dans la ville du lieu `lieu`, présents ou non. */
export const contactsEnVille = (monde: Pick<MondeEnLecture, 'villeDuLieu'>, hero: Pick<Combatant, 'contacts'>, sortes: readonly string[], lieu: IdDeLieu): Contact[] =>
  (hero.contacts ?? []).filter((c) => sortes.includes(c.sorte) && memeVille(monde, c.lieu, lieu));

/** Écrit les Contacts du héros `heroId` par `f`. SEUL écrivain des Contacts. */
const ecrireLesContacts = (get: Get, set: SetFn, heroId: string, f: (contacts: readonly Contact[]) => Contact[]): void =>
  set(ecrireActeur(get(), heroId, (h) => {
    const { contacts, ...sans } = h;
    const neufs = f(contacts ?? []);
    return neufs.length ? { ...sans, contacts: neufs } : sans;
  }));

/** Écrit le seul Contact `ref` du héros `heroId` par `f`. */
export const ecrireLeContact = (get: Get, set: SetFn, heroId: string, ref: RefDeContact, f: (c: Contact) => Contact): void =>
  ecrireLesContacts(get, set, heroId, (contacts) => contacts.map((c) => (memeContact(c, ref) ? f(c) : c)));

/** Le héros placé `heroId`, le lieu où il se tient et la vue du monde de sa compagnie. */
function situation(s: Jeu & CatalogueDeLaPartie, heroId: string): { hero: Combatant; monde: MondeEnLecture; lieu?: IdDeLieu } | undefined {
  const place = placeDuHeros(s, heroId);
  if (!place || place.heros.dead) return undefined;
  return { hero: place.heros, monde: garanti(conditionCtxDe(s, compagnieDeLaPlace(s, place)).monde, heroId, 'vue du monde'), lieu: lieuDuHeros(s, heroId)?.lieu };
}

/** L'entrée du journal qui dit ce qu'il advient du Contact `c` de `hero`. */
const entreeDuContact = (s: Pick<Jeu, 'worldMap'>, hero: Combatant, c: Contact, fait: Extract<Parameters<typeof entreeDeDonnee>[1], { nature: 'contact' }>['fait']): EntreeDuJournal =>
  entreeDeDonnee({ category: 'contacts', id: c.sorte }, { nature: 'contact', fait, nom: nomDe(hero), lieu: nomDuLieu(s.worldMap, c.lieu), service: c.service, relation: c.relation });

/** Établit pour `heroId` un Contact de chaque sorte de `sortes` là où il se tient, ses deux qualités tirées (`serviceDuJet`,
 *  `relationDuJet`) ; celui qu'il a déjà en ville est retrouvé s'il s'en était absenté, sinon leur relation se resserre d'un
 *  cran. Rend les entrées du journal, ou le dé qui manque. DSLF 052 l.7-9 */
function etablir(get: Get, set: SetFn, heroId: string, sortes: readonly string[], des: ContexteDuMonde['des']): EntreeDuJournal[] | DemandeDe {
  const ou = situation(get(), heroId);
  if (!ou?.lieu) return [];
  const { hero, monde, lieu } = ou;
  const neufs: Contact[] = [];
  for (const [i, sorte] of sortes.entries()) {
    const [connu] = contactsEnVille(monde, hero, [sorte], lieu);
    if (connu) {
      const { absentJusqua: _, ...present } = connu;
      neufs.push(contactPresent(connu, get().gameTime) ? contactAuxCrans(connu, { relation: 1 }) : { ...present, suiviJusqua: get().gameTime });
      continue;
    }
    const jets: number[] = [];
    for (const axe of ['service', 'relation'] as const) {
      const cle = cleDeDe(0, `${axe}.${i}`);
      const jet = des?.get(cle);
      if (jet === undefined) return { cle, spec: { n: 1, sides: 10 }, libelle: t(`op.etablirUnContact.${axe}`) };
      jets.push(jet);
    }
    neufs.push({ sorte, lieu, service: serviceDuJet(jets[0], catalogueDu(get())), relation: relationDuJet(jets[1], catalogueDu(get())), suiviJusqua: get().gameTime });
  }
  ecrireLesContacts(get, set, heroId, (contacts) => [...contacts.filter((c) => !neufs.some((n) => memeContact(n, c))), ...neufs]);
  set(ecrireActeur(get(), heroId, (h) => {
    const coche = structuredClone(h);
    for (const sorte of sortes) cocherLesContacts(coche, sorte, catalogueDu(get()));
    return coche;
  }));
  return neufs.map((c) => entreeDuContact(get(), hero, c, 'etabli'));
}

/** Le lieu où s'établit le Contact `c` de `hero` qui quitte sa ville : le plus proche par les routes où le Guet veille
 *  (`presenceDuGuet`), hors de sa ville et de celles où `hero` en a un de sa sorte ; `undefined` : aucun.
 *  DSLF 053 l.27 */
const autreVille = (s: Jeu & CatalogueDeLaPartie, monde: MondeEnLecture, hero: Pick<Combatant, 'contacts'>, c: RefDeContact): IdDeLieu | undefined =>
  s.worldMap ? lieuxParDistance(s.worldMap, c.lieu).find((id) => s.worldMap?.places.some((p) => p.id === id && presenceDuGuet(p, s.catalogue) !== undefined) && !contactsEnVille(monde, hero, [c.sorte], id).length) : undefined;

/** Donne au héros `heroId` les Contacts que ses mentions nomment (`MentionDuPorteur.contact`), chacun une fois : le premier
 *  d'une sorte là où il se tient, chaque autre dans la ville gardée la plus proche où il n'en a pas (`autreVille`), ou leur
 *  relation resserrée d'un cran faute de ville ; service et relation au rang du milieu. Hors de tout lieu, ils
 *  attendent la pose suivante. CRB 018 l.77 ; DSLF 041 l.57 ; DSLF 052 l.7-16 ; valeur maison */
export function poserLesContactsDeDepart(get: Get, set: SetFn, heroId: string): void {
  const s = get();
  const ou = situation(s, heroId);
  const sortes = (ou?.hero.mentions ?? []).flatMap((m) => (m.contact ? Array<string>(m.nombre).fill(m.contact.id) : []));
  if (!ou?.lieu || !sortes.length) return;
  const { hero, monde, lieu } = ou;
  const contacts = [...(hero.contacts ?? [])];
  for (const sorte of sortes) {
    const neuf = (la: IdDeLieu): Contact => ({ sorte, lieu: la, service: 'correct', relation: 'moyenne', suiviJusqua: s.gameTime });
    const i = contacts.findIndex((c) => c.sorte === sorte && memeVille(monde, c.lieu, lieu));
    const ailleurs = i < 0 ? lieu : autreVille(s, monde, { contacts }, { sorte, lieu });
    if (ailleurs === undefined) contacts[i] = contactAuxCrans(contacts[i], { relation: 1 });
    else contacts.push(neuf(ailleurs));
  }
  set(ecrireActeur(s, heroId, (h) => ({ ...h, contacts, mentions: h.mentions?.map(({ contact: _, ...m }) => m) })));
}

/** Le Contact de `hero` que vise l'op `contactEvolue` `o` : celui dont l'évolution se joue (`InterludeState.contactEnJeu`),
 *  ou, à `auHasard`, l'un des siens, au dé qui les départage ; ce dé s'il manque, `undefined` sans Contact.
 *  DSLF 053 l.9 ; LDB 22 l.20, l.79 */
function contactVise(s: Jeu, hero: Combatant, o: Extract<OpDeFamille<'contacts'>, { op: 'contactEvolue' }>, des: ContexteDuMonde['des']): Contact | DemandeDe | undefined {
  const contacts = hero.contacts ?? [];
  if (!o.auHasard) {
    const ref = s.interlude?.contactEnJeu;
    return ref && contacts.find((c) => memeContact(c, ref));
  }
  if (contacts.length < 2) return contacts[0];
  const cle = cleDeDe(0, 'lequel');
  const jet = des?.get(cle);
  return jet === undefined ? { cle, spec: { n: 1, sides: contacts.length }, libelle: t('op.contactEvolue.lequel') } : contacts[jet - 1];
}

/** L'op `contactEvolue` `o` sur le Contact de `heroId` qu'elle vise (`contactVise`) ; rien sans lui. Rend ses entrées du
 *  journal, ou le dé qui manque. DSLF 053 l.11-29 */
function evoluer(get: Get, set: SetFn, heroId: string, o: Extract<OpDeFamille<'contacts'>, { op: 'contactEvolue' }>, des: ContexteDuMonde['des']): EntreeDuJournal[] | DemandeDe {
  const s = get();
  const ou = situation(s, heroId);
  const contact = ou && contactVise(s, ou.hero, o, des);
  if (!ou || !contact) return [];
  if ('cle' in contact) return contact;
  const { hero, monde } = ou;
  const lieu = o.depart === 'ailleurs' ? autreVille(s, monde, hero, contact) : undefined;
  if (o.depart && lieu === undefined) {
    ecrireLesContacts(get, set, heroId, (contacts) => contacts.filter((c) => !memeContact(c, contact)));
    return [entreeDuContact(s, hero, contact, o.depart === 'mort' ? 'mort' : 'perdu')];
  }
  let manque: DemandeDe | undefined;
  const jours = o.absence === undefined ? undefined : valeurAuxDes(o.absence, hero, (spec, rang) => {
    const cle = cleDeDe(rang, 'absence');
    const jet = des?.get(cle);
    if (jet === undefined) manque ??= { cle, spec, libelle: t('op.contactEvolue.absence') };
    return jet ?? 0;
  }, catalogueDu(s));
  if (manque) return manque;
  const retour = jours === undefined ? undefined : s.gameTime + jours * MINUTES_PER_DAY;
  const change: Contact = {
    ...contactAuxCrans(contact, o), ...(lieu === undefined ? {} : { lieu }), ...(retour === undefined ? {} : { absentJusqua: retour, suiviJusqua: retour }),
  };
  ecrireLeContact(get, set, heroId, contact, () => change);
  if (lieu !== undefined && s.interlude?.contactEnJeu && memeContact(contact, s.interlude.contactEnJeu)) {
    set({ interlude: { ...s.interlude, contactEnJeu: { sorte: change.sorte, lieu }, contactsTires: [...s.interlude.contactsTires ?? [], cleDuContact(heroId, change)] } });
  }
  return [entreeDuContact(s, hero, change, lieu !== undefined ? 'parti' : retour !== undefined ? 'absent' : 'change')];
}

/** Joue l'op des Contacts `o` sur le héros `heroId`, et rend ses entrées du journal, ou le dé qui lui manque. */
export const jouerLOpDesContacts = (get: Get, set: SetFn, o: OpDeFamille<'contacts'>, heroId: string, ctx: ContexteDuMonde): EntreeDuJournal[] | DemandeDe =>
  (o.op === 'etablirUnContact' ? etablir(get, set, heroId, o.sortes, ctx.des) : evoluer(get, set, heroId, o, ctx.des));

/** Les Contacts du héros `hero` dont l'évolution reste à tirer cet interlude : présents, et pas encore tirés
 *  (`InterludeState.contactsTires`), ou un trimestre échu depuis (`trimestreEchu`). DSLF 053 l.9 */
export const contactsATirer = (s: Pick<Jeu, 'interlude' | 'gameTime'> & CatalogueDeLaPartie, hero: Combatant): Contact[] =>
  (hero.contacts ?? []).filter((c) => contactPresent(c, s.gameTime) && (!s.interlude?.contactsTires?.includes(cleDuContact(hero.id, c)) || trimestreEchu(c, s.gameTime, s.catalogue)));

/** La clé du Contact `c` du héros `heroId`. */
export const cleDuContact = (heroId: string, c: RefDeContact): string => `${heroId}/${c.sorte}/${c.lieu}`;

/** Ce que déclare la sorte du Contact `c`. */
export const sorteDuContact = (s: Partial<CatalogueDeLaPartie>, c: Pick<RefDeContact, 'sorte'>) => garanti(entreeDe('contacts', c.sorte, catalogueDu(s)), c.sorte, 'sorte de Contact');
