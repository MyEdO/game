/**
 * LA SUITE DE LA PARTIE : la bande d'un joueur seul anéantie, un autre héros, composé d'abord, prend sa place dans le même monde
 * (`ReglageDuTour.succession`). Il mène la compagnie qui tenait lieux, établissements et accords, ses morts et leurs affaires partis, ou en
 * fonde une neuve. Valeurs maison. MyEdO/game#7026
 */
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { Applique } from '../engine/faits';
import { constaterDeces } from '../engine/fortune';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { deLaCompagnie } from './accords';
import { laisserLeGroupe, vuDeLaBande } from './bandesDeJoueurs';
import { touchActors } from './combatOrParty';
import { avecLaCompagnie, avecLaPosition, compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { RemplacantEngage } from './creation/engagement';
import type { IdDeCompagnie } from './designations';
import { memePartie } from '../engine/accords';
import { memeTenant } from '../engine/factions';
import { solderCeQuiSEnVa } from './effets/effets';
import type { Compagnie, Jeu } from './etat';
import { quitterLeTrajet } from './finDuTrajet';
import type { Get, PatchDeFlux, Set as Ecrire } from './flowTypes';
import { rentrerAuLieu, tenantEnPersonne } from './garde';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { clesNeuves } from './partieDeLaBande';
import type { Possession } from '../engine/possession';
import { refuserGeste } from './refusVisible';
import { retirerLaCompagnie, traceDesPartis } from './tourDeCampagne/compagnies';
import { avecLeTour } from './tourDeCampagne/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { leguerLaPossession, patchDeLaMiseEnReserve, recruterLeHeros, refusDeRecruter } from './compositionDuGroupe';
import type { GestesDe } from './classesDesActions';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** La compagnie du groupe tient-elle de quoi être reprise : un lieu, un établissement ou un accord. PUR. */
const tientDeQuoiReprendre = (s: Jeu): boolean => {
  const groupe = deLaCompagnie(s.compagnieDuGroupe);
  return Object.values(s.tenants).some((x) => !!x && memeTenant(x, groupe)) || s.accords.some(({ entre }) => entre.some((p) => memePartie(p, groupe)));
};

/** Pourquoi nul ne prend la suite du groupe, en reprenant ce qu'il tenait (`reprendre`) ou non ; `null` : un autre la prend. PUR. */
export function refusDePrendreLaSuite(s: Jeu, reprendre: boolean): RaisonDuRefus | null {
  if (!s.partyWiped || !s.reglageDuTour?.succession) return { motif: 'sansSuite' };
  return reprendre && !tientDeQuoiReprendre(s) ? { motif: 'rienAReprendre' } : null;
}

/** L'état `s`, la scène et toutes ses fenêtres quittées, la table des sièges gardée. PUR. */
const horsDeToutEcran = (s: Jeu, cat: Catalogue = catalogueDuProcessus()): Jeu => ({ ...s, ...clesNeuves(s.gameTime, cat), net: s.net, screen: s.screen });

/** Ce qui change de `avant` à `apres`, qui garde ses clés réservées. PUR. */
const changeDe = (avant: Jeu, apres: Jeu): PatchDeFlux => tableTotale((Object.keys(apres) as (keyof Jeu)[]).filter((cle) => apres[cle] !== avant[cle]), (cle) => apres[cle]) as PatchDeFlux;

/** Ce que les `partis` ont posé dans un lieu que tient leur compagnie `c`, et ce qui est rangé dedans, chacun à qui il était. PUR. */
function laisseSurPlace(s: Jeu, c: Compagnie, partis: readonly Combatant[]): { possession: Possession; de: Combatant }[] {
  const surPlace = (p: Possession): boolean => {
    const { location } = p;
    if (location.kind === 'embarquee') return s.possessions.some((x) => x.uid === location.hostUid && surPlace(x));
    return location.kind === 'au-lieu' && tenantEnPersonne(s, location.ref.lieu, c);
  };
  return s.possessions.flatMap((possession) => {
    const de = partis.find((h) => h.id === possession.ownerId);
    return de && !possession.destroyed && surPlace(possession) ? [{ possession, de }] : [];
  });
}

/** La compagnie `id`, que ses `partis` quittent, garde son nom, ses autres membres et ce qu'elle tient ; sa route, ses hommes en nombre et sa
 *  mémoire finissent avec eux. */
function viderDeSesMorts(get: Get, set: Ecrire, id: IdDeCompagnie, partis: readonly Combatant[]): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie reprise');
  const ids = new Set(partis.map((h) => h.id));
  const vers = get().tourDeCampagne?.trajets[id]?.vers.lieu;
  quitterLeTrajet(get, set, { compagnie: id });
  solderCeQuiSEnVa(get, set, ids, id);
  rentrerAuLieu(get, set, { ...c, reserve: c.reserve.filter((m) => ids.has(m.heros.id)) }, vers);
  const s = get();
  set({
    ...traceDesPartis(s, partis, id),
    possessions: s.possessions.filter((p) => !ids.has(p.ownerId)),
    compagnies: avecLaCompagnie(avecLaPosition(s, null, id).compagnies, id, ({ label, reserve, position, faction, participant, solde, lieuxPerdus, travaux }) => ({
      id, label, position, reserve: reserve.filter((m) => !ids.has(m.heros.id)),
      ...(faction === undefined ? {} : { faction }), ...(participant === undefined ? {} : { participant }), ...(solde ? { solde } : {}),
      ...(lieuxPerdus ? { lieuxPerdus } : {}), ...(travaux ? { travaux } : {}),
    })),
  });
  avecLeTour(set, (tour) => ({ ...tour, ordres: Object.fromEntries(Object.entries(tour.ordres).filter(([de]) => de !== id)) }));
}

/** Le héros `heros` prend la suite du groupe anéanti, à la tête de sa compagnie (`reprendre`) ou d'une neuve, hors de la carte : l'hôte le mène à son
 *  départ. Rien n'est joué s'il se refuse. */
function prendreLaSuite(get: Get, set: Ecrire, heros: RemplacantEngage, reprendre: boolean): void {
  const refus = refusDePrendreLaSuite(get(), reprendre) ?? refusDeRecruter({ ...get(), ...horsDeToutEcran(get(), get().catalogue), party: [] }, heros);
  if (refus) {
    refuserGeste(get, set, refus);
    return;
  }
  const { catalogue } = get();
  get().denouerLeVol('defaite');
  const deces: Applique = [];
  for (const h of get().party) if (!h.damned) constaterDeces(h, { genre: 'agonie' }, null, deces, catalogue);
  set(touchActors(get()));
  if (deces.length) get().ecrireAuJournal(deces);
  const { compagnieDuGroupe: ancienne, party } = get();
  const engages = new Set(party.map((h) => h.id));
  laisserLeGroupe(get, set);
  const quittee = garanti(compagnieParId(get(), ancienne), ancienne, 'compagnie anéantie');
  const partis = effectifDeLaCompagnie(get(), ancienne).filter((h) => h.dead || engages.has(h.id));
  const legs = reprendre ? laisseSurPlace(get(), quittee, partis) : [];
  let menee = ancienne;
  if (reprendre) viderDeSesMorts(get, set, ancienne, partis);
  else {
    menee = get().forgerUnId('compagnie');
    const { participant } = quittee;
    set((s: Jeu) => ({ compagnies: [...s.compagnies, { id: menee, label: t('compagnie.duGroupe'), reserve: [], position: null, ...(participant === undefined ? {} : { participant }) }] }));
    retirerLaCompagnie(get, set, ancienne, partis.length < quittee.reserve.length ? 'oubliee' : 'videe');
  }
  set((s: Jeu) => {
    const vue = vuDeLaBande(horsDeToutEcran(s, catalogue), menee, catalogue);
    return changeDe(s, { ...vue, ...patchDeLaMiseEnReserve(vue, vue.party.map((h) => h.id)), finsTenues: {}, finsAtteintes: {} });
  });
  recruterLeHeros(get, set, heros);
  const { party: [heritier] } = get();
  if (legs.length) set((s: Jeu) => ({ possessions: [...s.possessions, ...legs.flatMap(({ possession, de }) => leguerLaPossession(possession, de, heritier.id, catalogue) ?? [])] }));
}

/** Les actions que `creerActionsDeLaSuite` joue. */
export interface ActionsDeLaSuite {
  /** Un autre héros prend la suite du groupe anéanti, en reprenant ce que sa compagnie tenait (`reprendre`) ou de rien (`refusDePrendreLaSuite`). MyEdO/game#7026 */
  prendreLaSuite: (heros: RemplacantEngage, reprendre: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  prendreLaSuite: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDeLaSuite>;

export function creerActionsDeLaSuite(get: Get, set: Ecrire) {
  return {
    prendreLaSuite: (heros, reprendre) => prendreLaSuite(get, set, heros, reprendre),
  } satisfies FabriqueDuNoyau;
}
