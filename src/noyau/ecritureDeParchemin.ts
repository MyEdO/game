/**
 * L'ÉCRITURE d'un Sort sur un support vierge en cours de partie (`TrappingData.ecriture`) : son Test étendu, dont la réussite
 * emploie le support et donne l'écrit à achever (`ItemInstance.ebauche`), où le lancement du Sort l'inscrit (`applyCast`).
 * VDM 74 l.19-27
 */
import { ecritureSur, refusDEcrire } from '../engine/lecture';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { recevoirLesObjets } from '../engine/items/reception';
import { retirerLesUnites } from '../engine/items/inventaire';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { garanti } from '../lib/garanti';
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
import type { IdDObjet, IdDeSort } from './designations';
import type { GestesDe } from './classesDesActions';

/** Ouvre le Test étendu par lequel le porteur du support vierge `uid` y écrit le Sort `spellId`. VDM 74 l.23-26 */
function ecrireLeParchemin(get: Get, set: Set, uid: string, spellId: string): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du support')), uid, 'héros du support');
  const vierge = ecritureSur(garanti(hero.items?.find((i) => i.uid === uid), uid, 'support'), cat);
  if (!vierge || refuseSi(get, set, () => refusDEcrire(hero, vierge.ecriture, spellId, cat))) return;
  const { ecrit, ecriture: { test, drCible, minutesParTest } } = vierge;
  const stake = derivedStake({ kind: 'objet', id: ecrit.id }, cat);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, test, cat), label: refLabel('trappings', { id: ecrit.id, spec: spellId }, undefined, cat), drCible, minutesParRound: minutesParTest,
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
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

/** Les actions que `creerActionsDeLEcriture` joue. */
export interface ActionsDeLEcriture {
  /** Écrit le Sort `spellId` sur le support vierge `uid` d'un héros : ouvre son Test étendu, dont la réussite en fait un
   *  écrit à achever par le lancement du Sort (`incanterLeSort`). VDM 74 l.19-27 */
  ecrireLeParchemin: (uid: IdDObjet, spellId: IdDeSort) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ecrireLeParchemin: { classe: 'invité', qui: 'porteurDeLObjet' },
} as const satisfies GestesDe<ActionsDeLEcriture>;

export const creerActionsDeLEcriture = (get: Get, set: Set) => ({
  ecrireLeParchemin: (uid, spellId) => ecrireLeParchemin(get, set, uid, spellId),
}) satisfies FabriqueDuNoyau;
