/**
 * LA PRIME (MyEdO/game#7875) : ce qui manque à un membre qui tient sa bourse (`tientSaBourse`) pour l'objet qu'il veut, versé du pot de sa
 * bande à la sienne, et l'objet qu'il prend aussitôt à l'étal du lieu, ou commande à son nom, par le pilote qui joue pour lui. CRB 101 l.17
 */
import { bourseBrass } from '../engine/bourse';
import { catalogueDu } from '../engine/catalogueDu';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { nomDe } from '../engine/nom';
import { coutDUneSemaine } from '../engine/trainDeVie';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { ventesDesObjets, type VenteEnVue } from './achatsEnVue';
import { auxEtalsDuLieu, payerALEtal } from './achatsALEtal';
import { cotisationQuiPaieLeHeros, payerUnHerosDeLaCompagnie, refusDuMontant } from './bourseFlow';
import { compagnieDeLaPlace, compagnieParId, placeDuHeros } from './compagnies';
import { refusDeSuivreLePlan } from './delegationDuPlan';
import type { IdDeHerosPlace, IdDObjetDuCatalogue } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { tientSaBourse } from './lieutenants';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { refusDeLaBoutique } from './merchantFlow';
import { refuserGeste } from './refusVisible';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { jouerPourLIA } from './piloteDeCascade';
import type { GestesDe } from './classesDesActions';

type Etat = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qui manque à la bourse de `h` pour payer `prix` et garder une semaine de vie (`coutDUneSemaine`), comme il achète de lui-même (`sEquiperDeSaBourse`). PUR. */
export const manqueASaBourse = (h: Combatant, prix: Money, cat: Catalogue): Money =>
  fromBrass(Math.max(0, toBrass(prix) + coutDUneSemaine(h, cat) - bourseBrass(h)));

/** La prime qu'une bande peut verser à un de ses membres : ce qui lui manque, zéro pour ce qu'il a de quoi commander, la vente qui le sert, et ce qui la refuse. */
export interface PrimeEnVue { montant: Money; vente: VenteEnVue; refus: RaisonDuRefus | null }

/** La prime du membre `heroId` pour l'objet `objet`, là où sa compagnie se tient, `ventes` : où il se vend ; `null` : il ne tient pas sa bourse, nul ne le
 *  vend ici, la réserve de la bande le paie, ou il l'achètera seul. PUR. */
export function primeEnVue(s: Etat, heroId: string, objet: string, ventes?: readonly VenteEnVue[]): PrimeEnVue | null {
  const place = placeDuHeros(s, heroId);
  if (!place || place.ou === 'geole' || !tientSaBourse(s, place.heros)) return null;
  const id = compagnieDeLaPlace(s, place), ici = compagnieParId(s, id)?.position?.lieu;
  const vente = (ventes ?? ventesDesObjets(s, id, new Set([objet])).get(objet)!).find((v) => v.ouverte && v.lieu === ici && !v.coffre);
  if (!vente) return null;
  const montant = manqueASaBourse(place.heros, vente.prix, catalogueDu(s));
  if (!toBrass(montant) && !vente.surCommande) return null;
  return { montant, vente, refus: refusDeSuivreLePlan(s, heroId) ?? refusDeLaBoutique(s, vente.echoppe, id) ?? refusDuMontant(s, montant, cotisationQuiPaieLeHeros(s, id, heroId)) };
}

/** Les actions que `creerActionsDeLaPrime` joue. */
export interface ActionsDeLaPrime {
  /** Verse du pot de la bande au membre qui tient sa bourse ce qui lui manque pour un objet, qu'il prend aussitôt (`noyau/prime.ts`). MyEdO/game#7875 */
  verserUnePrime: (herosPlaceId: IdDeHerosPlace, objet: IdDObjetDuCatalogue) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  verserUnePrime: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDeLaPrime>;

export function creerActionsDeLaPrime(get: Get, set: SetFn) {
  return {
    verserUnePrime: (herosPlaceId: IdDeHerosPlace, objet: IdDObjetDuCatalogue) => {
      const place = placeDuHeros(get(), herosPlaceId);
      if (!place) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
      const prime = primeEnVue(get(), herosPlaceId, objet);
      if (!prime || prime.refus) return void refuserGeste(get, set, prime?.refus ?? { motif: 'achatNonOffert', qui: nomDe(place.heros) });
      const compagnie = compagnieDeLaPlace(get(), place), { montant, vente: { article } } = prime;
      if (toBrass(montant)) {
        get().ecrireAuJournal(garanti(payerUnHerosDeLaCompagnie(get, set, compagnie, herosPlaceId, montant, { motif: 'gages', source: { libelle: t('bourse.prime') } }), herosPlaceId, 'prime payée'));
      }
      let refus: RaisonDuRefus | null | undefined;
      const dit = jouerPourLIA(get, herosPlaceId, (actions) => {
        refus = auxEtalsDuLieu(actions, get, compagnie, (echoppe) => {
          if (echoppe !== prime.vente.echoppe) return undefined;
          actions.fenetreChoisir('marchand', 'destinataire', herosPlaceId);
          return payerALEtal(actions, get, [{ article, heroId: herosPlaceId }], herosPlaceId);
        });
      });
      if (refus ?? dit) refuserGeste(get, set, (refus ?? dit)!);
    },
  } satisfies FabriqueDuNoyau;
}
