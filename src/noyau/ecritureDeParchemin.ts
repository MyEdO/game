/**
 * L'ÉCRITURE d'un Sort sur un support vierge en cours de partie (`TrappingData.ecriture`) : son Test étendu, dont la réussite
 * emploie le support et donne l'écrit à achever (`ItemInstance.ebauche`), où le lancement du Sort l'inscrit (`applyCast`).
 * VDM 74 l.19-27. Et la COPIE d'un Sort dans un grimoire (`copieDeSort`), le temps passant. VDM 76 l.21, l.30-31.
 * Et le Test étendu qui ouvre un grimoire fermé, Sort par Sort ou tout entier (`fermetureDuLivre`). VDM 76 l.86-87, l.92, l.94
 */
import { copieEnSorcier, ecritureSur, minutesDeLaCopie, refusDEcrire, refusDeCopier, sortsACopier, testDeLEcriture } from '../engine/lecture';
import { fermetureDuLivre, litSortParSort, livreSansSerrure, sortsLisibles } from '../engine/grimoire';
import { testDeRegle } from '../engine/reglesChiffrees';
import { peutTenter, refusNePeutTenter, testInterdit } from '../engine/skills';
import { copieDeSort } from '../engine/politiqueDIncantation';
import { catalogueDu } from '../engine/catalogueDu';
import { itemLabel } from '../engine/items/don';
import { campOf } from '../engine/relations';
import type { Combatant, ItemInstance } from '../engine/types';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingRef, objetTenu } from '../engine/items/gabarit';
import { recevoirLesObjets } from '../engine/items/reception';
import { retirerLesUnites } from '../engine/items/inventaire';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { idDObjet } from '../data/schemas/catalogue/objets';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { Get, Set } from './flowTypes';
import { jetDuPorteurSeul } from './effets/testEtendu';
import { nomDe } from '../engine/nom';
import { touchActors } from './combatOrParty';
import { designeGaranti } from './ligneDeJet';
import { libelleDuTeste } from './rollSeam';
import { membreParId } from './compagnies';
import { ecrireLesPorteurs, porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import { refusDInventaire, refuseSi } from './verrousDeFiche';
import { cloturer } from './effets/suites';
import type { Jeu } from './etat';
import { magieDuLieu } from './magieDuLieu';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { objetATravailler } from './reparationFlow';
import type { GesteAChoix } from './gestesDeLObjet';
import type { IdDObjet, IdDeSort } from './designations';
import type { GestesDe } from './classesDesActions';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entreeDeFait } from '../engine/faits';

type Sort = EntreeDuDataset<'spells'>;

/** Pourquoi `hero` ne copie pas maintenant dans son grimoire `livre`, et, `sort` nommé, n'y copie pas ce Sort ; ou `null`. VDM 76 l.30-31 */
function refusDeLaCopie(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance, sort?: Sort, enHate?: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const objet = objetATravailler(s, livre.uid);
  return 'refus' in objet ? objet.refus
    : refusHorsDEtatDAgir(hero, cat) ?? refusDeCopier(hero, livre, garanti(copieDeSort(cat), livre.uid, 'règle de la copie'), cat, sort, enHate);
}

/** Les Sorts que `hero` peut copier dans l'objet `livre`, chacun à sa durée pleine, puis en hâte pour un sorcier, ou au Test étendu
 *  d'un profane ; `null` s'il n'en a aucun à y copier. PUR. VDM 76 l.21, l.30-31 */
export function offreDeLaCopie(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance): GesteAChoix<Sort> | null {
  const cat = catalogueDu(s);
  const copie = copieDeSort(cat);
  const sorts = copie ? sortsACopier(hero, livre, () => magieDuLieu(s, hero), cat) : [];
  if (!copie || !sorts.length) return null;
  const sorcier = copieEnSorcier(hero, cat);
  return {
    refus: refusDeLaCopie(s, hero, livre),
    choix: sorts.flatMap((sort) => (sorcier ? [false, true] : [false]).map((enHate) => ({
      cible: sort,
      libelle: t(!sorcier ? 'copieDeSort.profane' : enHate ? 'copieDeSort.enHate' : 'copieDeSort.pleine', { sort: dataLabel(sort.label), n: minutesDeLaCopie(copie, sort) / 60, dr: copie.profane.drParNi * (sort.cn ?? 0) }),
      geste: { verbe: 'ecrireLeSort' as const, args: [livre.uid, sort.id, ...(enHate ? [true] : [])] },
      refus: refusDeLaCopie(s, hero, livre, sort, enHate),
    }))),
  };
}

/** Le Test étendu par lequel `hero` ouvre `livre`, et s'il n'en ouvre qu'un Sort (`sortParSort`) ; sans la Compétence d'une serrure
 *  simple, le seul essai de sa voie `ou` (`seul`), une fois par livre ; `undefined` d'un livre ouvert. VDM 76 l.86-87, l.92, l.94 ; LDB 09 l.166-176 */
function ouvertureDuLivre(hero: Combatant, livre: ItemInstance, cat: Catalogue) {
  const fermeture = fermetureDuLivre(livre, cat);
  if (!fermeture) return undefined;
  if (!('serrure' in fermeture)) return { test: fermeture.test, drCible: fermeture.drParSort, minutesParRound: fermeture.minutesParTest, sortParSort: true, seul: false };
  const { skill: ref, difficulty, drCible, ou } = testDeRegle('serrures', fermeture.serrure, cat);
  const skill = garanti(ref, fermeture.serrure, 'Compétence de la serrure');
  if (ou && !livre.serrureTentee && !peutTenter(hero, { skill }, cat) && !testInterdit(hero, skill, cat)) return { test: { ...designeGaranti(ou[0], fermeture.serrure), difficulty: garanti(ou[0].difficulty, fermeture.serrure, 'Difficulté du seul essai') }, drCible: 0, minutesParRound: undefined, sortParSort: false, seul: true };
  return { test: { skill, difficulty }, drCible: garanti(drCible, fermeture.serrure, 'DR de la serrure'), minutesParRound: undefined, sortParSort: false, seul: false };
}

/** Pourquoi `hero` n'ouvre pas maintenant son grimoire `livre` au Test `test` ; ou `null`. VDM 76 l.86-87, l.92, l.94 */
function refusDeDechiffrer(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance, { test }: NonNullable<ReturnType<typeof ouvertureDuLivre>>): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const objet = objetATravailler(s, livre.uid);
  return 'refus' in objet ? objet.refus : refusHorsDEtatDAgir(hero, cat) ?? (peutTenter(hero, test, cat) ? null : refusNePeutTenter(hero, test));
}

/** Ce qui reste fermé du grimoire `livre` de `hero`, au Test étendu qui l'ouvre : chacun de ses Sorts, ou le livre entier (`cible` nulle) sous
 *  serrure, qu'il soit écrit ou non ; `null` sans rien de fermé. PUR. VDM 76 l.86-87, l.92, l.94 */
export function offreDuDechiffrement(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance): GesteAChoix<Sort | null> | null {
  const cat = catalogueDu(s);
  const ouverture = livre.destroyed ? undefined : ouvertureDuLivre(hero, livre, cat);
  if (!ouverture) return null;
  const { drCible: dr, minutesParRound, test, sortParSort, seul } = ouverture;
  const lisibles = sortsLisibles(livre, cat);
  const competence = libelleDuTeste(test, cat);
  const fermes = sortParSort ? (livre.sortsEcrits ?? []).flatMap((id) => (lisibles.includes(id) ? [] : entreeDe('spells', id, cat) ?? [])) : [null];
  if (!fermes.length) return null;
  return {
    refus: refusDeDechiffrer(s, hero, livre, ouverture),
    choix: fermes.map((sort) => ({
      cible: sort,
      libelle: sort ? t('dechiffrement.sort', { sort: dataLabel(sort.label), dr, n: (minutesParRound ?? 0) / 60, competence }) : seul ? t('dechiffrement.serrureUnEssai', { competence }) : t('dechiffrement.serrure', { dr, competence }),
      geste: { verbe: 'ecrireLeSort' as const, args: [livre.uid, sort && sort.id] },
    })),
  };
}

/** Ouvre le Test étendu par lequel `hero` rend lisible le Sort `sort` de son grimoire `livre`, ou, nul, en ouvre la serrure.
 *  VDM 76 l.86-87, l.92, l.94 */
function dechiffrerLeSort(get: Get, set: Set, hero: Combatant, livre: ItemInstance, sort: Sort | null): void {
  const s = get();
  const cat = s.catalogue;
  const ouverture = garanti(ouvertureDuLivre(hero, livre, cat), livre.uid, 'Test du grimoire fermé');
  if (refuseSi(get, set, (etat) => refusDeDechiffrer(etat, hero, livre, ouverture))) return;
  const stake = livre.trappingId ? derivedStake({ kind: 'objet', id: livre.trappingId }, cat) : undefined;
  s.ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, ouverture.test, cat), label: sort ? t('dechiffrement.titre', { sort: dataLabel(sort.label), objet: itemLabel(livre, cat) }) : t('dechiffrement.ouvrir', { objet: itemLabel(livre, cat) }),
    drCible: ouverture.drCible, minutesParRound: ouverture.minutesParRound, ...(ouverture.seul ? { tentativesMax: 1 } : {}),
    outcome: { kind: 'dechiffrementDeSort', meta: { heroId: hero.id, uid: livre.uid, ...(ouverture.seul ? { seul: true } : {}), ...(sort ? { spellId: sort.id } : {}) } },
    ...(stake ? { stake } : {}),
  });
}

/** Écrit, `copie`, le Sort `sort` dans le grimoire `uid` du héros `heroId`, et laisse passer `minutes`. VDM 76 l.30-31 */
function finirLaCopie(get: Get, set: Set, { heroId, uid, sort }: { heroId: string; uid: string; sort: Sort }, minutes: number, copie: boolean): void {
  const cat = get().catalogue;
  const hero = garanti(membreParId(get(), heroId), heroId, 'héros du grimoire');
  const livre = hero.items?.find((i) => i.uid === uid && !i.destroyed);
  if (copie && !livre) get().ecrireAuJournal(entreeDeConsequencePerdue({ entite: { kind: 'sort', id: sort.id } }, 'cible'));
  else if (copie && livre) {
    set(ecrireLesPorteurs(get(), { [heroId]: (items) => items.map((i) => (i.uid === uid ? { ...i, sortsEcrits: [...(i.sortsEcrits ?? []), sort.id], ...(litSortParSort(i, cat) ? { sortsDechiffres: [...(i.sortsDechiffres ?? []), sort.id] } : {}) } : i)) }, cat));
    get().ecrireAuJournal(entreeDeFait(hero, { genre: 'designation', cible: heroId, camp: campOf(hero), valeur: 0, designe: { quoi: 'copie', objet: objetTenu(livre), sort: { id: sort.id } } }));
  }
  cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes }]);
}

/** Copie le Sort `spellId` dans le grimoire `livre` de `hero` : aussitôt pour un sorcier, `enHate` sur un seul Test, au Test étendu pour
 *  un profane. VDM 76 l.30-31 */
function copierLeSort(get: Get, set: Set, hero: Combatant, livre: ItemInstance, spellId: string, enHate: boolean): void {
  const s = get();
  const cat = s.catalogue;
  const copie = copieDeSort(cat);
  const sort = sortsACopier(hero, livre, () => magieDuLieu(s, hero), cat).find((x) => x.id === spellId);
  if (!copie || refuseSi(get, set, (etat) => (sort ? refusDeLaCopie(etat, hero, livre, sort, enHate) : { motif: 'spellUnknown', qui: nomDe(hero), sort: { id: spellId } })) || !sort) return;
  const sorcier = copieEnSorcier(hero, cat);
  if (sorcier && !enHate) return finirLaCopie(get, set, { heroId: hero.id, uid: livre.uid, sort }, minutesDeLaCopie(copie, sort), true);
  const stake = livre.trappingId ? derivedStake({ kind: 'objet', id: livre.trappingId }, cat) : undefined;
  s.ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, sorcier ? copie.enHate.test : copie.profane.test, cat),
    label: t('copieDeSort.titre', { sort: dataLabel(sort.label), objet: itemLabel(livre, cat) }),
    ...(sorcier ? { drCible: 0, tentativesMax: 1 } : { drCible: copie.profane.drParNi * (sort.cn ?? 0) }),
    outcome: { kind: 'copieDeSort', meta: { heroId: hero.id, uid: livre.uid, spellId, enHate: sorcier } },
    ...(stake ? { stake } : {}),
  });
}

/** Ouvre le Test étendu par lequel le porteur du support vierge `uid` y écrit le Sort `spellId`, ou le copie dans ce grimoire
 *  (`copierLeSort`), ou l'y rend lisible s'il y est encore fermé (`dechiffrerLeSort`) ; nul, il ouvre la serrure du livre.
 *  VDM 74 l.23-26, l.52-55 ; VDM 76 l.30-31, l.86-87, l.92, l.94 */
function ecrireLeSort(get: Get, set: Set, uid: string, spellId: string | null, enHate: boolean): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du support')), uid, 'héros du support');
  const support = garanti(hero.items?.find((i) => i.uid === uid), uid, 'support');
  const vierge = ecritureSur(support, cat);
  const ferme = offreDuDechiffrement(get(), hero, support)?.choix.find(({ cible }) => (cible && cible.id) === spellId);
  if (ferme) return dechiffrerLeSort(get, set, hero, support, ferme.cible);
  if (spellId === null) return;
  if (!vierge) return copierLeSort(get, set, hero, support, spellId, enHate);
  if (refuseSi(get, set, () => refusDEcrire(hero, vierge.ecriture, spellId, cat))) return;
  const { ecrit, ecriture } = vierge;
  const { test, drCible } = garanti(testDeLEcriture(ecriture, garanti(entreeDe('spells', spellId, cat), spellId, 'Sort à écrire')), spellId, 'Test de l’écriture');
  const stake = derivedStake({ kind: 'objet', id: ecrit.id }, cat);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, test, cat), label: refLabel('trappings', { id: ecrit.id, spec: spellId }, undefined, cat), drCible, minutesParRound: ecriture.minutesParTest,
    outcome: { kind: 'ecritureDeParchemin', meta: { heroId: hero.id, uid, spellId, ecrit: ecrit.id } },
    ...(stake ? { stake } : {}),
  });
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['ecritureDeParchemin', 'copieDeSort', 'dechiffrementDeSort'] as const;

export const TABLES = {
  issuesDeTestEtendu: {
    /** Sans effet quand le support a quitté le héros pendant son Test. VDM 74 l.26 */
    ecritureDeParchemin: (get, set, p, done) => {
      const cat = get().catalogue;
      const { kind, meta } = garanti(p.outcome, 'ecritureDeParchemin', 'issue de l’écriture');
      const heroId = garanti(meta?.heroId, kind, 'héros qui écrit'), uid = garanti(meta?.uid, kind, 'support'), spec = garanti(meta?.spellId, kind, 'Sort écrit'), ecrit = garanti(meta?.ecrit, kind, 'objet écrit');
      if (!done) return;
      const hero = garanti(membreParId(get(), heroId), heroId, 'héros du support');
      const source = { entite: { kind: 'objet', id: ecrit } } as const;
      if (!hero.items?.some((i) => i.uid === uid)) return { applique: [entreeDeConsequencePerdue(source, 'cible')] };
      const applique: EntreeDuJournal[] = [];
      retirerLesUnites(hero, { [uid]: 1 }, applique, source, cat);
      const objet = garanti(itemFromTrappingRef({ id: garanti(idDObjet(ecrit, cat), ecrit, 'objet écrit'), spec }, get().forgerUnId, undefined, contexteDeNaissanceDObjet(hero, cat), cat), ecrit, 'écrit à achever');
      recevoirLesObjets(hero, [{ ...objet, ebauche: true }], applique, source, cat);
      set(touchActors(get()));
      return { applique };
    },
    /** Atteint, le Sort s'écrit et le temps passe ; manqué en hâte, le temps passe seul. VDM 76 l.30-31 */
    copieDeSort: (get, set, { outcome, dr }, atteint) => {
      const cat = get().catalogue;
      const [heroId, uid, spellId] = (['heroId', 'uid', 'spellId'] as const).map((k) => String(outcome?.meta?.[k]));
      const enHate = outcome?.meta?.enHate === true;
      if (!atteint && !enHate) return;
      const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort copié');
      finirLaCopie(get, set, { heroId, uid, sort }, minutesDeLaCopie(garanti(copieDeSort(cat), spellId, 'règle de la copie'), sort, atteint && enHate ? dr : 0), atteint);
    },
    /** Atteint, le Sort, ou sans lui tout le livre, s'ouvre pour de bon ; manqué, le seul essai d'une serrure ne se reprend pas ; perdu quand le livre a quitté le héros. VDM 76 l.86-87, l.92, l.94 ; LDB 09 l.168 */
    dechiffrementDeSort: (get, set, { outcome }, atteint) => {
      const cat = get().catalogue;
      const [heroId, uid] = (['heroId', 'uid'] as const).map((k) => String(outcome?.meta?.[k]));
      const spellId = outcome?.meta?.spellId;
      if (!atteint && !outcome?.meta?.seul) return;
      if (!membreParId(get(), heroId)?.items?.some((i) => i.uid === uid && !i.destroyed)) return { applique: [entreeDeConsequencePerdue({ entite: spellId === undefined ? { kind: 'regle', id: 'serrures' } : { kind: 'sort', id: String(spellId) } }, 'cible')] };
      const ouvert = (i: ItemInstance): ItemInstance => (!atteint ? { ...i, serrureTentee: true } : spellId === undefined ? livreSansSerrure(i, cat) : { ...i, sortsDechiffres: [...(i.sortsDechiffres ?? []), String(spellId)] });
      set(ecrireLesPorteurs(get(), { [heroId]: (items) => items.map((i) => (i.uid === uid ? ouvert(i) : i)) }, cat));
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

/** Les actions que `creerActionsDeLEcriture` joue. */
export interface ActionsDeLEcriture {
  /** Écrit le Sort `spellId` sur le support vierge `uid` d'un héros : ouvre son Test étendu, dont la réussite en fait un
   *  écrit à achever par le lancement du Sort (`incanterLeSort`). VDM 74 l.19-27. Ou le copie dans son grimoire `uid`, le temps
   *  passant : sans Test pour un lanceur d'Arcane, `enHate` sur un Test qui l'abrège, au Test étendu pour un autre. VDM 76 l.30-31.
   *  Ou y rend lisible, au Test étendu du livre, un Sort encore fermé. VDM 76 l.92, l.94 */
  ecrireLeSort: (uid: IdDObjet, spellId: IdDeSort | null, enHate?: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ecrireLeSort: { classe: 'invité', qui: 'porteurDeLObjet' },
} as const satisfies GestesDe<ActionsDeLEcriture>;

export const creerActionsDeLEcriture = (get: Get, set: Set) => ({
  ecrireLeSort: (uid, spellId, enHate = false) => ecrireLeSort(get, set, uid, spellId, enHate),
}) satisfies FabriqueDuNoyau;
