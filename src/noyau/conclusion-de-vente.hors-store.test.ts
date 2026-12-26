/**
 * RENONCER À LA VENTE (#5257) : au port comme à la halle, la vente d'une cargaison se conclut ou se refuse au prix
 * proposé : sur l'étape de Marchandage jetée (« Conclure », « Refuser le marché ») avec un marchandeur, dans l'étape de
 * choix qui suit la recherche d'acheteur sans lui. Rien n'est crédité ni retiré de la cale ou du convoi sans « Conclure »
 * validé : la cadence Rapide attend le joueur (MyEdO/game#7103). MSRC 13 l.158 ; MDG 15 l.385
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { testeurDOffice } from './rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  aLaHalleDeTest, auPortDeTest, etapeCourante, marchanderEtLire, ouvrirLeMarchandageDeVente, PORT_DE_TEST,
  poserLeDeDuMarchandeur, trancherLaConclusion,
} from './cargaison.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { poserLEtat } from '../engine/conditions';
import { setRule } from '../engine/policy';
import { resetCadence, setCadence } from '../engine/cadence';
import { partyMoneyTotal } from './bourseFlow';
import { lotDeCargaison } from './carriers';
import { modalOwnerOf } from './modalArbiter';
import { ownsLocal } from './netOwnership';
import { sellOfferPct } from '../engine/landCargo';
import { offerPricePct } from '../engine/seaVoyage';
import { formatMoney, fromBrass, PA_PER_CO, toBrass } from '../engine/money';
import { t } from '../i18n';

import { garanti } from '../lib/garanti';
import type { Jeu } from './etat';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); setRule('test-bandes-auto', 'off'); });
afterEach(() => { resetCadence(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const reprendre = () => banc.reprendreLesEnAttente();

/** Un lieu de vente : sa fixture, sa fenêtre, son lot, l'Enc de ce lot encore tenu, les genres de ses étapes et la
 *  recette d'une vente à la variation `pct`. */
interface LieuDeVente {
  nom: string;
  poser: (party: Combatant[]) => void;
  fenetre: 'port' | 'marcheDeTerre';
  lotId: string;
  encTenu: (s: Jeu) => number;
  marchandage: string;
  conclusion: string;
  recette: (s: Jeu, pct: number) => number;
}

const LIEUX: LieuDeVente[] = [
  {
    nom: 'port', poser: (party) => auPortDeTest(get, set, party), fenetre: 'port', lotId: 'lot-1',
    encTenu: (s) => s.vessel?.cargo?.find((l) => l.uid === 'lot-1')?.enc ?? 0,
    marchandage: 'port-vente-marchandage', conclusion: 'port-vente-conclusion',
    recette: (_s, pct) => Math.round(20 * 10 * (offerPricePct(PORT_DE_TEST, 'bois-mer') / 100) * (1 + pct / 100)) * PA_PER_CO,
  },
  {
    nom: 'halle', poser: (party) => aLaHalleDeTest(get, set, party), fenetre: 'marcheDeTerre', lotId: 'lot-2',
    encTenu: (s) => lotDeCargaison(s, 'lot-2')?.lot.enc ?? 0,
    marchandage: 'halle-vente-marchandage', conclusion: 'halle-vente-conclusion',
    recette: (s, pct) => Math.round(20 * 10 * (sellOfferPct(s.landMarket!.market) / 100) * (1 + pct / 100) * PA_PER_CO),
  },
];

/** Le marchandeur seul du groupe, de scénario. */
const marchandeur = (): Combatant => tousLesHerosDeScenario(idsDeTest)[0];
/** Un héros inconscient : il ne peut tenter aucun Test (LDB 09 l.30), le groupe n'a pas de marchandeur. */
function inconscient(): Combatant {
  const h = tousLesHerosDeScenario(idsDeTest)[0];
  poserLEtat(h, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
  return h;
}

/** Une vente au lieu `lieu` ouverte : avec marchandeur, l'étape de Marchandage courante, sans dé ; sans, l'étape de
 *  conclusion qui suit la recherche d'acheteur. Rend l'acteur du Marchandage, la bourse et l'Enc tenu avant le geste. */
function ouvrirLaVente(lieu: LieuDeVente, avecMarchandeur: boolean): { marchandeur?: string; bourse: number; enc: number } {
  const bourse = toBrass(partyMoneyTotal(get));
  const enc = lieu.encTenu(get());
  get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
  const etape = ouvrirLeMarchandageDeVente(get, reprendre, 10, 100);
  if (!avecMarchandeur) return { bourse, enc };
  expect(etape.kind).toBe(lieu.marchandage);
  return { marchandeur: etape.actorId, bourse, enc };
}

/** Une vente au lieu `lieu` menée jusqu'à son choix : avec marchandeur, le Marchandage gagné (dé 1 contre un acheteur
 *  aux dés hauts), jeté sans être validé ; sans, l'étape de conclusion. */
function jusquAuChoix(lieu: LieuDeVente, avecMarchandeur: boolean): { marchandeur?: string; bourse: number; enc: number } {
  const ouverte = ouvrirLaVente(lieu, avecMarchandeur);
  if (avecMarchandeur) poserLeDeDuMarchandeur(get, 1);
  return ouverte;
}

/** La cascade a atteint son bilan, ou s'est close. */
const auBilan = (): boolean => { const p = get().pendingCascade; return !p || p.cursor >= p.participants.length; };

for (const lieu of LIEUX) {
  for (const avecMarchandeur of [true, false]) {
    const groupe = () => [avecMarchandeur ? marchandeur() : inconscient()];
    describe(`${lieu.nom}, ${avecMarchandeur ? 'avec' : 'sans'} marchandeur : la conclusion de la vente`, () => {
      it('au choix : « Conclure » ou « Refuser le marché », rien encaissé ni retiré', () => {
        lieu.poser(groupe());
        const { bourse, enc } = jusquAuChoix(lieu, avecMarchandeur);
        const etape = etapeCourante(get);
        expect(etape.kind).toBe(avecMarchandeur ? lieu.marchandage : lieu.conclusion);
        expect([etape.defaultChoice, etape.options?.map((o) => [o.key, o.label])]).toEqual(avecMarchandeur
          ? ['conclure', [['conclure', t('cargo.conclureLeMarche')], ['refuser', t('cargo.refuserLeMarche')]]]
          : ['conclure', [['conclure', t('cargo.conclure', { prix: formatMoney(fromBrass(lieu.recette(get(), 0))) })], ['renoncer', t('cargo.refuserLeMarche')]]]);
        expect(toBrass(partyMoneyTotal(get))).toBe(bourse);
        expect(lieu.encTenu(get())).toBe(enc);
      });

      it('« Refuser le marché » : l’étape validée sur cette option, bourse et lot inchangés, le bilan atteint', () => {
        lieu.poser(groupe());
        const { bourse, enc } = jusquAuChoix(lieu, avecMarchandeur);
        let vue: Jeu['pendingCascade'] = null;
        const desabonne = banc.subscribe((s) => { if (s.pendingCascade) vue = s.pendingCascade; });
        if (avecMarchandeur) {
          get().jetRegler('cascade', 'issue', 'refuser', etapeCourante(get).id);
          reprendre();
        } else trancherLaConclusion(get, 'renoncer');
        desabonne();
        const kind = avecMarchandeur ? lieu.marchandage : lieu.conclusion;
        const choisie = (vue as Jeu['pendingCascade'])?.participants.filter((e) => e.kind === kind).pop();
        expect(choisie?.chosen, 'l’option retenue sur l’étape').toBe(avecMarchandeur ? 'refuser' : 'renoncer');
        expect(toBrass(partyMoneyTotal(get))).toBe(bourse);
        expect(lieu.encTenu(get())).toBe(enc);
        expect(auBilan()).toBe(true);
      });

      it('« Conclure » : la bourse croît de la recette, le lot quitte son porteur', () => {
        lieu.poser(groupe());
        const { bourse } = ouvrirLaVente(lieu, avecMarchandeur);
        const pct = avecMarchandeur ? garanti(marchanderEtLire(get, reprendre, 1), lieu.nom, 'fait de prix du Marchandage') : 0;
        if (avecMarchandeur) expect(pct, 'le marchandeur l’emporte').toBeGreaterThan(0);
        else trancherLaConclusion(get, 'conclure');
        expect(toBrass(partyMoneyTotal(get)) - bourse).toBe(lieu.recette(get(), pct));
        expect(lieu.encTenu(get())).toBe(0);
        expect(auBilan()).toBe(true);
      });

      /** MUTATION : `ouvrirLEtape` au lieu d'`openSequence` dans `ouvrirLeChoixDeNegoce` (`noyau/negoceDeCargaison.ts`) — rouge. */
      it('cadence rapide : l’acheteur trouvé d’office, la conclusion attend le joueur (#7103)', () => {
        lieu.poser(groupe());
        setCadence('rapide');
        const bourse = toBrass(partyMoneyTotal(get));
        get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
        reprendre();
        expect(etapeCourante(get).kind).toBe(lieu.conclusion);
        expect([lieu.encTenu(get()), toBrass(partyMoneyTotal(get))], 'rien de vendu avant le choix').toEqual([20, bourse]);
        trancherLaConclusion(get, 'conclure');
        expect([lieu.encTenu(get()), toBrass(partyMoneyTotal(get))]).toEqual([0, bourse + lieu.recette(get(), 0)]);
      });
    });
  }

  it(`${lieu.nom}, coop : le choix sur l’étape jetée appartient au siège du marchandeur, pas au meneur`, () => {
    lieu.poser(tousLesHerosDeScenario(idsDeTest));
    const best = garanti(testeurDOffice({ membres: get().party }, { skill: { id: 'marchandage' } }, 'decideur'), lieu.nom, 'marchandeur du groupe').actor;
    const meneur = garanti(get().party.find((x) => x.id !== best.id), lieu.nom, 'meneur autre que le marchandeur');
    set({ meneurChoisi: meneur.id });
    const { marchandeur: acteur } = jusquAuChoix(lieu, true);
    expect(acteur, 'le Marchandage est joué par le marchandeur').toBe(best.id);
    set({ net: { ...get().net, mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Antoine' }, ownership: { [best.id]: 1 } } });
    expect(etapeCourante(get).kind).toBe(lieu.marchandage);
    expect(modalOwnerOf(get())).toBe(acteur);
    expect(ownsLocal({ ...get(), net: { ...get().net, mySeat: 1 } }, best.id)).toBe(true);
    expect(ownsLocal(get(), best.id), 'l’hôte ne tranche pas pour l’invité').toBe(false);
  });
}
