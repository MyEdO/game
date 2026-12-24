/** La réparation d'une armure par un héros, ou son ajustement au héros qui la porte : son verdict, son geste, et l'issue de
 *  son Test étendu. LDB 63 l.66 ; ADE3 22 l.27 ; ADE3 24 l.11-24 */
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeFait, faitDObjet } from '../engine/faits';
import { itemLabel, objetTenu } from '../engine/items';
import type { EntreeDuJournal, RaisonDuRefus } from '../engine/journal';
import { diviseurDeReparation, heuresDeReparation, paARendre, remettreEnEtat, reparationParUnHeros } from '../engine/repair';
import type { Combatant, ItemInstance } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { regleActive } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { garanti } from '../lib/garanti';
import { refusDAcces } from '../engine/flowCore';
import { t } from '../i18n';
import { conditionCtxDe } from './bourseFlow';
import { candidatsDuTestEtendu, ouvrirLeTestEtenduDuGroupe } from './combatEffects';
import type { IdDObjet } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { refusDeLaisserPasserLeTemps } from './horloge';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { ecrireLesPorteurs, objetsDuPorteur, porteurDeLObjet, porteurLocalise, resolveCarrier } from './monde/carrier';
import { porteurParId } from './monde/combatants';
import { nomDuPorteur } from './objetsAuSol';
import { refuserGeste } from './refusVisible';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { refusDInventaire } from './verrousDeFiche';

type EtatDeReparation = Jeu & Partial<CatalogueDeLaPartie>;

/** La durée d'un Test de réparation. ADE3 24 l.17 */
export const MINUTES_PAR_TEST = 60;

/** L'objet `uid` et l'id de son porteur, le héros `heros` s'il en est un, `undefined` si personne ne le porte. */
export function objetPorte(s: EtatDeReparation, uid: string): { porteurId: string; heros?: Combatant; item: ItemInstance } | undefined {
  const porteurId = porteurDeLObjet(s, uid);
  const porteur = porteurId === undefined ? undefined : resolveCarrier(s, porteurId);
  const item = porteur && objetsDuPorteur(porteur).find((i) => i.uid === uid);
  return item && porteurId !== undefined ? { porteurId, ...(porteur.kind === 'heros' ? { heros: porteur.hero } : {}), item } : undefined;
}

/** Le travail d'un héros sur l'objet porté `porte` : le réparer, ou (`ajuster`) l'ajuster au héros qui le porte, `pour` ;
 *  ce qu'il demande (`reparationParUnHeros`), et son Test étendu, vers `drParPA` DR par PA à rendre (`paARendre`) ;
 *  `undefined` : aucun. ADE3 22 l.27 ; ADE3 24 l.17-24 */
function travailDeReparation(s: EtatDeReparation, { item, heros }: { item: ItemInstance; heros?: Combatant }, ajuster: boolean) {
  const cat = catalogueDu(s);
  const pour = ajuster ? heros : undefined;
  const reparation = ajuster && !pour ? undefined : reparationParUnHeros(item, cat, pour);
  if (!reparation) return undefined;
  const test: Extract<Effect, { type: 'extendedTest' }> = {
    type: 'extendedTest', skill: reparation.metier, difficulty: 'intermediaire',
    label: t(pour ? 'ajustement.titre' : 'reparation.titre', { objet: itemLabel(item, cat) }), drCible: reparation.drParPA * paARendre(item, cat, pour),
    stake: stakeRef('flux', 'reparation-d-armure', undefined, cat),
  };
  return { pour, reparation, test, ...(pour ? {} : { contexte: 'reparation' as const }) };
}

/** L'objet `uid` qu'un héros du groupe peut travailler une heure, ou son refus : l'inventaire fermé, le temps qui ne peut pas
 *  passer, un porteur hors de la compagnie du groupe. PUR. */
export function objetATravailler(s: EtatDeReparation, uid: string): NonNullable<ReturnType<typeof objetPorte>> | { refus: RaisonDuRefus } {
  const verrou = refusDInventaire(s) ?? refusDeLaisserPasserLeTemps(s, MINUTES_PAR_TEST);
  if (verrou) return { refus: verrou };
  const porte = objetPorte(s, uid);
  if (!porte) return { refus: { motif: 'objetSansPorteur' } };
  const porteur = garanti(resolveCarrier(s, porte.porteurId), porte.porteurId, 'porteur de l’objet');
  const { location } = porteurLocalise(s, porteur);
  if (location?.kind !== 'avec' || location.compagnie !== s.compagnieDuGroupe) return { refus: { motif: 'possessionAilleurs', chose: nomDuPorteur(porteur, catalogueDu(s)) } };
  return porte;
}

/** Pourquoi un héros du groupe ne répare pas maintenant l'objet `uid`, ou (`ajuster`) ne l'ajuste pas au héros qui le porte :
 *  l'objet hors de portée du travail (`objetATravailler`), rien qu'un héros y répare ou y ajuste, personne qui en ait le Métier, puis ses
 *  outils et son atelier ; `null` : il se travaille. Verdict UNIQUE du verbe et de son offre. LDB 63 l.66 ; ADE3 22 l.27 ; PUR. */
export function refusDeReparerParLeMetier(s: EtatDeReparation, uid: string, ajuster = false): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const porte = objetATravailler(s, uid);
  if ('refus' in porte) return porte.refus;
  const travail = travailDeReparation(s, porte, ajuster);
  if (!travail) return { motif: ajuster ? 'inajustable' : 'irreparable', objet: dataLabel(itemLabel(porte.item, cat)) };
  const groupe = candidatsDuTestEtendu(s, travail.test, travail.contexte);
  return 'refus' in groupe ? groupe.refus : refusDAcces(travail.reparation, conditionCtxDe(s));
}

/** Rend `pa` PA à l'objet `uid` chez son porteur, ou les gagne sur son ajustement au héros `pour`, l'ouvrage du héros
 *  `artisanId` ; l'entrée de journal qui le dit. */
function rendreLesPA(get: Get, set: Set, uid: string, artisanId: string, pa: number, pour?: Combatant): EntreeDuJournal[] {
  const s = get();
  const porte = objetPorte(s, uid);
  if (!porte || pa <= 0) return [];
  const artisan = garanti(porteurParId(s, artisanId), artisanId, 'héros qui répare');
  set(ecrireLesPorteurs(s, { [porte.porteurId]: (items) => {
    remettreEnEtat(garanti(items.find((i) => i.uid === uid), uid, 'objet réparé'), s.catalogue, pa, pour);
    return items;
  } }, s.catalogue));
  const objet = objetTenu(porte.item);
  if (!pour) return [entreeDeFait(artisan, faitDObjet(artisan, objet, 'reparee', pa))];
  const reste = paARendre(porte.item, s.catalogue, pour) - pa;
  return [entreeDeFait(artisan, faitDObjet(artisan, objet, 'ajustee', pa, reste > 0 ? { reste } : pour.id === artisan.id ? {} : { pour: nomDe(pour) }))];
}

export function creerActionsDeReparation(get: Get, set: Set) {
  return {
    reparerParLeMetier: (uid: IdDObjet, ajuster = false) => {
      const s = get();
      const refus = refusDeReparerParLeMetier(s, uid, ajuster);
      if (refus) return void refuserGeste(get, set, refus);
      const cat = s.catalogue;
      const porte = garanti(objetPorte(s, uid), uid, 'objet réparé');
      const { pour, test, contexte, reparation: { drParPA } } = garanti(travailDeReparation(s, porte, ajuster), uid, 'travail de l’armure');
      if (regleActive('armures-ade3', cat)) {
        ouvrirLeTestEtenduDuGroupe(get, test, { ...(contexte ? { contexte } : {}), minutesParRound: MINUTES_PAR_TEST, outcome: { kind: 'reparationDArmure', meta: { itemUid: uid, drParPA, ajuster } } });
        return;
      }
      const groupe = candidatsDuTestEtendu(s, test, contexte);
      if ('refus' in groupe) return;
      const artisan = garanti(porteurParId(s, groupe.propose.id), groupe.propose.id, 'héros qui répare');
      get().ecrireAuJournal(rendreLesPA(get, set, uid, artisan.id, paARendre(porte.item, cat, pour), pour));
      get().avancerLeTemps(heuresDeReparation(porte.item, drParPA, cat, pour) * MINUTES_PAR_TEST / (contexte ? diviseurDeReparation(artisan, test.skill, cat) : 1));
    },
  } satisfies FabriqueDuNoyau;
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['reparationDArmure'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu: {
    /** ADE3 22 l.27 ; ADE3 24 l.17-24 */
    reparationDArmure: (get, set, p, total) => {
      const { itemUid, drParPA, ajuster } = p.outcome?.meta ?? {};
      const uid = String(itemUid);
      const porte = objetPorte(get(), uid);
      const travail = porte && travailDeReparation(get(), porte, ajuster === true);
      if (!travail) return;
      return { applique: rendreLesPA(get, set, uid, p.actorId, Math.min(paARendre(porte.item, get().catalogue, travail.pour), Math.floor(total / Number(drParPA))), travail.pour) };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;
