/**
 * L'ÉCRITURE d'un Sort sur un support vierge en cours de partie (`TrappingData.ecriture`) : son Test étendu, dont la réussite
 * emploie le support et donne l'écrit à achever (`ItemInstance.ebauche`), où le lancement du Sort l'inscrit (`applyCast`).
 * VDM 74 l.19-27. Et la COPIE d'un Sort dans un grimoire (`copieDeSort`), le temps passant. VDM 76 l.21, l.30-31.
 * Et le Test étendu qui ouvre un Sort d'un grimoire fermé (`fermetureDuLivre`). VDM 76 l.92, l.94
 */
import { copieEnSorcier, ecritureSur, minutesDeLaCopie, refusDEcrire, refusDeCopier, sortsACopier } from '../engine/lecture';
import { fermetureDuLivre, sortsLisibles } from '../engine/grimoire';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import { copieDeSort } from '../engine/politiqueDIncantation';
import { catalogueDu } from '../engine/catalogueDu';
import { itemLabel } from '../engine/items/don';
import { campOf } from '../engine/relations';
import type { Combatant, ItemInstance } from '../engine/types';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingRef, objetTenu } from '../engine/items/gabarit';
import { recevoirLObjet } from '../engine/items/reception';
import { retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { entreeDeConsequencePerdue, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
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
import { membreParId } from './compagnies';
import { ecrireLesPorteurs, porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import { refusDInventaire, refuseSi } from './verrousDeFiche';
import { cloturer } from './effets/suites';
import type { Jeu } from './etat';
import { magieDuLieu } from './magieDuLieu';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { objetATravailler } from './reparationFlow';
import type { GesteAChoix } from './gestesDeLObjet';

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

/** Pourquoi `hero` n'ouvre pas maintenant un Sort de son grimoire `livre`, fermé par `fermeture` ; ou `null`. VDM 76 l.92, l.94 */
function refusDeDechiffrer(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance, { test: { skill } }: NonNullable<ReturnType<typeof fermetureDuLivre>>): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const objet = objetATravailler(s, livre.uid);
  return 'refus' in objet ? objet.refus : refusHorsDEtatDAgir(hero, cat) ?? (peutTenter(hero, { skill }, cat) ? null : refusNePeutTenter(hero, { skill }));
}

/** Les Sorts encore fermés du grimoire `livre` de `hero`, chacun au Test étendu qui l'ouvre ; `null` sans aucun. PUR. VDM 76 l.92, l.94 */
export function offreDuDechiffrement(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, livre: ItemInstance): GesteAChoix<Sort> | null {
  const cat = catalogueDu(s);
  const fermeture = livre.destroyed ? undefined : fermetureDuLivre(livre, cat);
  const lisibles = sortsLisibles(livre, cat);
  const sorts = fermeture ? (livre.sortsEcrits ?? []).flatMap((id) => (lisibles.includes(id) ? [] : entreeDe('spells', id, cat) ?? [])) : [];
  if (!fermeture || !sorts.length) return null;
  return {
    refus: refusDeDechiffrer(s, hero, livre, fermeture),
    choix: sorts.map((sort) => ({
      cible: sort,
      libelle: t('dechiffrement.sort', { sort: dataLabel(sort.label), dr: fermeture.drParSort, n: fermeture.minutesParTest / 60, competence: refLabel('skills', fermeture.test.skill, undefined, cat) }),
      geste: { verbe: 'ecrireLeSort' as const, args: [livre.uid, sort.id] },
    })),
  };
}

/** Ouvre le Test étendu par lequel `hero` rend lisible le Sort `sort` de son grimoire `livre`. VDM 76 l.92, l.94 */
function dechiffrerLeSort(get: Get, set: Set, hero: Combatant, livre: ItemInstance, sort: Sort): void {
  const s = get();
  const cat = s.catalogue;
  const fermeture = garanti(fermetureDuLivre(livre, cat), livre.uid, 'Test du grimoire fermé');
  if (refuseSi(get, set, (etat) => refusDeDechiffrer(etat, hero, livre, fermeture))) return;
  const stake = livre.trappingId ? derivedStake({ kind: 'objet', id: livre.trappingId }, cat) : undefined;
  s.ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, fermeture.test, cat), label: t('dechiffrement.titre', { sort: dataLabel(sort.label), objet: itemLabel(livre, cat) }),
    drCible: fermeture.drParSort, minutesParRound: fermeture.minutesParTest,
    outcome: { kind: 'dechiffrementDeSort', meta: { heroId: hero.id, uid: livre.uid, spellId: sort.id } },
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
    set(ecrireLesPorteurs(get(), { [heroId]: (items) => items.map((i) => (i.uid === uid ? { ...i, sortsEcrits: [...(i.sortsEcrits ?? []), sort.id], ...(fermetureDuLivre(i, cat) ? { sortsDechiffres: [...(i.sortsDechiffres ?? []), sort.id] } : {}) } : i)) }, cat));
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
 *  (`copierLeSort`), ou l'y rend lisible s'il y est encore fermé (`dechiffrerLeSort`). VDM 74 l.23-26 ; VDM 76 l.30-31, l.92, l.94 */
function ecrireLeSort(get: Get, set: Set, uid: string, spellId: string, enHate: boolean): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du support')), uid, 'héros du support');
  const support = garanti(hero.items?.find((i) => i.uid === uid), uid, 'support');
  const vierge = ecritureSur(support, cat);
  const ferme = offreDuDechiffrement(get(), hero, support)?.choix.find(({ cible }) => cible.id === spellId)?.cible;
  if (ferme) return dechiffrerLeSort(get, set, hero, support, ferme);
  if (!vierge) return copierLeSort(get, set, hero, support, spellId, enHate);
  if (refuseSi(get, set, () => refusDEcrire(hero, vierge.ecriture, spellId, cat))) return;
  const { ecrit, ecriture: { test, drCible, minutesParTest } } = vierge;
  const stake = derivedStake({ kind: 'objet', id: ecrit.id }, cat);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, test, cat), label: refLabel('trappings', { id: ecrit.id, spec: spellId }, undefined, cat), drCible, minutesParRound: minutesParTest,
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
      const [heroId, uid, spec, ecrit] = (['heroId', 'uid', 'spellId', 'ecrit'] as const).map((k) => String(p.outcome?.meta?.[k]));
      if (!done) return;
      const hero = garanti(membreParId(get(), heroId), heroId, 'héros du support');
      const source = { entite: { kind: 'objet', id: ecrit } } as const;
      if (!hero.items?.some((i) => i.uid === uid)) return { applique: [entreeDeConsequencePerdue(source, 'cible')] };
      const applique: EntreeDuJournal[] = [];
      retirerLesUnites(hero, { [uid]: 1 }, applique, source, cat);
      const objet = garanti(itemFromTrappingRef({ id: garanti(idDObjet(ecrit, cat), ecrit, 'objet écrit'), spec }, get().forgerUnId, undefined, contexteDeNaissanceDObjet(hero, cat), cat), ecrit, 'écrit à achever');
      recevoirLObjet(hero, { ...objet, ebauche: true }, cat);
      applique.push(entreeDeFait(hero, faitDePossession(hero, objetPossede(objet), unitesDeLObjet(objet)), source));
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
    /** Atteint, le Sort s'ouvre pour de bon ; perdu quand le livre a quitté le héros. VDM 76 l.92, l.94 */
    dechiffrementDeSort: (get, set, { outcome }, atteint) => {
      const cat = get().catalogue;
      const [heroId, uid, spellId] = (['heroId', 'uid', 'spellId'] as const).map((k) => String(outcome?.meta?.[k]));
      if (!atteint) return;
      if (!membreParId(get(), heroId)?.items?.some((i) => i.uid === uid && !i.destroyed)) return { applique: [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: spellId } }, 'cible')] };
      set(ecrireLesPorteurs(get(), { [heroId]: (items) => items.map((i) => (i.uid === uid ? { ...i, sortsDechiffres: [...(i.sortsDechiffres ?? []), spellId] } : i)) }, cat));
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

export const creerActionsDeLEcriture = (get: Get, set: Set) => ({
  ecrireLeSort: (uid, spellId, enHate = false) => ecrireLeSort(get, set, uid, spellId, enHate),
}) satisfies FabriqueDuNoyau;
