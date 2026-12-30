/**
 * L'ÉCRITURE d'un Sort sur un support vierge en cours de partie (`TrappingData.ecriture`) : son Test étendu, dont la réussite
 * emploie le support et donne l'écrit à achever (`ItemInstance.ebauche`), où le lancement du Sort l'inscrit (`applyCast`).
 * VDM 74 l.19-27
 */
import { ecritureSur, refusDEcrire } from '../engine/lecture';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { recevoirLObjet } from '../engine/items/reception';
import { retirerLesUnites, unitesDeLObjet } from '../engine/items/inventaire';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idDObjet } from '../data/schemas/catalogue/objets';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { Get, Set } from './flowTypes';
import { jetDuPorteurSeul } from './effets/testEtendu';
import { touchActors } from './combatOrParty';
import { membreParId } from './compagnies';
import { porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import { refusDInventaire, refuseSi } from './verrousDeFiche';

/** Ouvre le Test étendu par lequel le porteur du support vierge `uid` y écrit le Sort `spellId`. VDM 74 l.23-26 */
function ecrireLeParchemin(get: Get, set: Set, uid: string, spellId: string): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du support')), uid, 'héros du support');
  const vierge = ecritureSur(garanti(hero.items?.find((i) => i.uid === uid), uid, 'support'), cat);
  if (!vierge || refuseSi(get, set, () => refusDEcrire(hero, vierge.ecriture, spellId, cat))) return;
  const { ecrit, ecriture: { test, drCible } } = vierge;
  const stake = derivedStake({ kind: 'objet', id: ecrit.id }, cat);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, test, cat), label: refLabel('trappings', { id: ecrit.id, spec: spellId }, undefined, cat), drCible,
    outcome: { kind: 'ecritureDeParchemin', meta: { heroId: hero.id, uid, spellId, ecrit: ecrit.id } },
    ...(stake ? { stake } : {}),
  });
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['ecritureDeParchemin'] as const;

export const TABLES = {
  issuesDeTestEtendu: {
    /** Sans effet quand le support a quitté le héros pendant son Test. VDM 74 l.26 */
    ecritureDeParchemin: (get, set, p, done) => {
      const cat = get().catalogue;
      const { kind, meta } = garanti(p.outcome, 'ecritureDeParchemin', 'issue de l’écriture');
      const heroId = garanti(meta?.heroId, kind, 'héros qui écrit'), uid = garanti(meta?.uid, kind, 'support'), spec = garanti(meta?.spellId, kind, 'Sort écrit'), ecrit = garanti(meta?.ecrit, kind, 'objet écrit');
      get().avancerLeTemps(p.round * garanti(entreeDe('trappings', ecrit, cat)?.ecriture, ecrit, 'écriture').minutesParTest);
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
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

export const creerActionsDeLEcriture = (get: Get, set: Set) => ({
  ecrireLeParchemin: (uid, spellId) => ecrireLeParchemin(get, set, uid, spellId),
}) satisfies FabriqueDuNoyau;
