/**
 * LE TEST DE MARCHANDAGE FACULTATIF ET LA MOITIÉ DU LOT AU CHOIX (#5264) : au port comme à la halle, le marchandeur
 * marchande ou achète au prix plein, marchande, conclut au prix proposé ou refuse la vente ; après un acheteur introuvable,
 * le meneur propose la moitié du lot ou renonce. L'opposition du marchand est figée à l'ouverture, avant le choix ; la
 * cadence Rapide laisse le choix au joueur et joue le Test choisi, l'Auto tranche au défaut (MyEdO/game#7103). MSRC 40 l.122, l.140, l.152 ; MDG 81 l.29, l.55, l.78
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { marchandeurDuGroupe } from './negoceDeCargaison';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  acheterAuMarche, aLaHalleDeTest, auPortDeTest, CONVOI_DE_TEST, etapeCourante, marchander, PORT_DE_TEST, poserLeDeDuMarchandeur, prixEnVue,
  NAVIRE_DE_TEST, trancher, trouverLAcheteur,
} from './cargaison.testkit';
import { lesDesA } from './battleRng.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { setRule } from '../engine/policy';
import { resetCadence, setCadence } from '../engine/cadence';
import { partyMoneyTotal, payFromGroup } from './bourseFlow';
import { SOURCE_DE_TEST } from './bourse.testkit';
import { lotDeCargaison, partyCarriers } from './carriers';
import { modalOwnerOf } from './modalArbiter';
import { willAutoResolve } from './combatAuto';
import { devisDAchatEnPort } from './portFlow';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { sellOfferPct } from '../engine/landCargo';
import { offerPricePct } from '../engine/seaVoyage';
import { fromBrass, PA_PER_CO, toBrass, toMoney } from '../engine/money';

import { meneurDuMonde } from './monde/combatants';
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

/** Un lieu de négoce : sa fixture, sa fenêtre, ses genres d'étape, son lot à vendre et l'Enc qui en reste, la recette
 *  d'une vente au Marchandage `pct`, l'achat de test (offre, porteur, Enc, prix plein en sous de cuivre, Enc chargé), sa
 *  ligne « sans marchander » à la vente, et le profil qui fait rater le 1ᵉʳ dé d'acheteur à 99. */
interface Lieu {
  nom: string;
  poser: (party: Combatant[]) => void;
  fenetre: 'port' | 'marcheDeTerre';
  achatChoix: string;
  achatMarchandage: string;
  venteMarchandage: string;
  conclusion: string;
  moitie: string;
  acheteur: string;
  lotId: string;
  encTenu: (s: Jeu) => number;
  recette: (s: Jeu, pct: number) => number;
  achat: { offre: string; porteur: string; enc: number };
  prixPlein: (s: Jeu) => number;
  charge: (s: Jeu) => number;
  acheteurRare: () => void;
}

const LIEUX: Lieu[] = [
  {
    nom: 'port', poser: (party) => auPortDeTest(get, set, party), fenetre: 'port',
    achatChoix: 'port-achat-choix', achatMarchandage: 'port-achat-marchandage', venteMarchandage: 'port-vente-marchandage',
    conclusion: 'port-vente-conclusion', moitie: 'port-vente-moitie', acheteur: 'acheteurAuPort', lotId: 'lot-1',
    encTenu: (s) => s.vessel?.cargo?.find((l) => l.uid === 'lot-1')?.enc ?? 0,
    recette: (_s, pct) => Math.round(20 * 10 * (offerPricePct(PORT_DE_TEST, 'bois-mer') / 100) * (1 + pct / 100)) * PA_PER_CO,
    achat: { offre: 'bois-mer', porteur: NAVIRE_DE_TEST, enc: 20 },
    prixPlein: (s) => toBrass(toMoney({ gold: devisDAchatEnPort(s, NAVIRE_DE_TEST, 'bois-mer', 20).estimationGold })),
    charge: (s) => (s.vessel?.cargo ?? []).filter((l) => l.uid !== 'lot-1').reduce((n, l) => n + l.enc, 0),
    acheteurRare: () => set({ port: { ...get().port!, port: { ...structuredClone(PORT_DE_TEST), taille: 5 } } }),
  },
  {
    nom: 'halle', poser: (party) => aLaHalleDeTest(get, set, party), fenetre: 'marcheDeTerre',
    achatChoix: 'halle-achat-choix', achatMarchandage: 'halle-achat-marchandage', venteMarchandage: 'halle-vente-marchandage',
    conclusion: 'halle-vente-conclusion', moitie: 'halle-vente-moitie', acheteur: 'acheteurATerre', lotId: 'lot-2',
    encTenu: (s) => lotDeCargaison(s, 'lot-2')?.lot.enc ?? 0,
    recette: (s, pct) => Math.round(20 * 10 * (sellOfferPct(s.landMarket!.market) / 100) * (1 + pct / 100) * PA_PER_CO),
    achat: { offre: 'vin-eau-de-vie', porteur: CONVOI_DE_TEST, enc: 10 },
    prixPlein: (s) => toBrass(fromBrass(devisDAchatDeCargaison(s, CONVOI_DE_TEST, 'vin-eau-de-vie', 10).estimationGold * PA_PER_CO)),
    charge: (s) => (partyCarriers(s, catalogueDuProcessus()).find((c) => c.id === CONVOI_DE_TEST)?.cargo ?? []).filter((l) => l.uid !== 'lot-2').reduce((n, l) => n + l.enc, 0),
    acheteurRare: () => set({ landMarket: { ...get().landMarket!, market: { ...get().landMarket!.market, taille: 4 } } }),
  },
];

/** Le marchandeur seul du groupe, de scénario. */
const marchandeur = (): Combatant => tousLesHerosDeScenario(idsDeTest)[0];
const bourse = (): number => toBrass(partyMoneyTotal(get));
const cles = (): string[] | undefined => etapeCourante(get).options?.map((o) => o.key);
/** La cascade a atteint son bilan, ou s'est close. */
const auBilan = (): boolean => { const p = get().pendingCascade; return !p || p.cursor >= p.participants.length; };
/** Le groupe entier, son meneur choisi distinct du marchandeur du groupe ; rend les deux. */
function meneurDistinct(lieu: Lieu): { best: Combatant; meneur: Combatant } {
  lieu.poser(tousLesHerosDeScenario(idsDeTest));
  const best = garanti(marchandeurDuGroupe(get().party, get().catalogue), lieu.nom, 'marchandeur du groupe');
  const meneur = garanti(get().party.find((x) => x.id !== best.id), lieu.nom, 'meneur autre que le marchandeur');
  set({ meneurChoisi: meneur.id });
  return { best, meneur };
}

for (const lieu of LIEUX) {
  describe(`${lieu.nom}, vente avec marchandeur : la conclusion au prix proposé propose le Marchandage`, () => {
    /** Le lot mis en vente, l'acheteur trouvé : l'étape de conclusion avant tout Marchandage. */
    const jusquALOffre = () => { lieu.poser([marchandeur()]); get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId); return garanti(trouverLAcheteur(get, reprendre, 1, 10, 100), lieu.nom, 'conclusion de la vente'); };

    it('l’étape porte « Conclure », « Marchander », son défaut, et « Refuser le marché », au marchandeur', () => {
      const offre = jusquALOffre();
      expect(offre.kind).toBe(lieu.conclusion);
      expect(cles()).toEqual(['conclure', 'marchander', 'renoncer']);
      expect(offre.defaultChoice).toBe('marchander');
      expect(offre.actorId).toBe(marchandeur().id);
    });

    it('« Conclure » encaisse au prix proposé, sans fait de prix', () => {
      jusquALOffre();
      const avant = bourse();
      get().jetRegler('cascade', 'choix', 'conclure', etapeCourante(get).id);
      expect(prixEnVue(get), 'aucun fait de prix').toEqual([]);
      get().jetValider('cascade');
      expect(bourse() - avant).toBe(lieu.recette(get(), 0));
      expect(lieu.encTenu(get())).toBe(0);
      expect(auBilan()).toBe(true);
    });

    it('« Refuser le marché » ne bouge ni la bourse ni le lot', () => {
      jusquALOffre();
      const avant = bourse();
      trancher(get, 'renoncer');
      expect(bourse()).toBe(avant);
      expect(lieu.encTenu(get())).toBe(20);
      expect(auBilan()).toBe(true);
    });

    it('« Marchander » : le Test du marchandeur contre le jet du marchand figé avant le choix, ses issues « Conclure », son défaut, et « Refuser le marché »', () => {
      const offre = jusquALOffre();
      const test = marchander(get);
      expect(test.kind).toBe(lieu.venteMarchandage);
      expect(test.actorId).toBe(offre.actorId);
      expect(test.meta?.opposed?.aT).toEqual(offre.meta?.opposed?.aT);
      expect([cles(), test.defaultChoice]).toEqual([['conclure', 'refuser'], 'conclure']);
    });

    it('« Conclure » après le dé vend au prix marchandé, dans la même fenêtre', () => {
      jusquALOffre();
      marchander(get);
      const avant = bourse();
      poserLeDeDuMarchandeur(get, 1);
      get().jetValider('cascade');
      reprendre();
      expect(lieu.encTenu(get())).toBe(0);
      const pct = get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait.valeur] : []));
      expect(pct).toHaveLength(1);
      expect(bourse() - avant).toBe(lieu.recette(get(), pct[0]));
      expect(auBilan()).toBe(true);
    });

    it('« Refuser le marché » après le dé renonce à la vente : ni la bourse ni le lot ne bougent (MSRC 40 l.152 ; MDG 81 l.78)', () => {
      jusquALOffre();
      const test = marchander(get);
      const avant = bourse();
      poserLeDeDuMarchandeur(get, 1);
      get().jetRegler('cascade', 'issue', 'refuser', test.id);
      reprendre();
      expect(bourse()).toBe(avant);
      expect(lieu.encTenu(get())).toBe(20);
      expect(auBilan()).toBe(true);
    });

    it('« Annuler » avant le dé rend la conclusion au prix proposé, sans Marchandage', () => {
      jusquALOffre();
      marchander(get);
      get().jetAnnuler('cascade');
      reprendre();
      const conclusion = etapeCourante(get);
      expect([conclusion.kind, cles(), conclusion.actorId]).toEqual([lieu.conclusion, ['conclure', 'renoncer'], marchandeur().id]);
      const avant = bourse();
      trancher(get, 'conclure');
      expect(bourse() - avant).toBe(lieu.recette(get(), 0));
    });
  });

  describe(`${lieu.nom}, achat avec marchandeur : marchander ou acheter au prix plein`, () => {
    const acheter = () => { expect(acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc)).toBeNull(); return etapeCourante(get); };
    const ouvrirLAchat = () => { lieu.poser([marchandeur()]); return acheter(); };

    it('l’étape porte « Marchander », son défaut, et « Acheter », au marchandeur ; rien n’est payé ni chargé', () => {
      lieu.poser([marchandeur()]);
      const avant = bourse();
      const choix = acheter();
      expect(choix.kind).toBe(lieu.achatChoix);
      expect(cles()).toEqual(['marchander', 'acheter']);
      expect(choix.defaultChoice).toBe('marchander');
      expect(choix.actorId).toBe(marchandeur().id);
      expect(bourse()).toBe(avant);
      expect(lieu.charge(get())).toBe(0);
    });

    it('« Acheter » paie le prix plein et charge le lot', () => {
      lieu.poser([marchandeur()]);
      const plein = lieu.prixPlein(get());
      const avant = bourse();
      acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
      trancher(get, 'acheter');
      expect(avant - bourse()).toBe(plein);
      expect(lieu.charge(get())).toBe(lieu.achat.enc);
      expect(auBilan()).toBe(true);
    });

    it('« Marchander » : le Test contre le jet du marchand figé avant le choix, puis l’achat au prix marchandé', () => {
      const choix = ouvrirLAchat();
      const test = marchander(get);
      expect(test.kind).toBe(lieu.achatMarchandage);
      expect(test.meta?.opposed?.aT).toEqual(choix.meta?.opposed?.aT);
      poserLeDeDuMarchandeur(get, 1);
      get().jetValider('cascade');
      reprendre();
      expect(lieu.charge(get())).toBe(lieu.achat.enc);
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'prix')).toHaveLength(1);
    });

    it('« Refuser le marché » après le dé n’achète rien', () => {
      ouvrirLAchat();
      const test = marchander(get);
      const avant = bourse();
      poserLeDeDuMarchandeur(get, 1);
      get().jetRegler('cascade', 'issue', 'refuser', test.id);
      reprendre();
      expect([avant - bourse(), lieu.charge(get())]).toEqual([0, 0]);
      expect(auBilan()).toBe(true);
    });

    it('« Refuser le marché » consomme la tentative : l’achat rouvert se conclut au prix marchandé, sans remarchander (CRB 028 l.182)', () => {
      ouvrirLAchat();
      const plein = lieu.prixPlein(get());
      const test = marchander(get);
      poserLeDeDuMarchandeur(get, 1);
      get().jetRegler('cascade', 'issue', 'refuser', test.id);
      reprendre();
      const avant = bourse();
      expect(acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc)).toBeNull();
      reprendre();
      expect([get().pendingCascade, lieu.charge(get())]).toEqual([null, lieu.achat.enc]);
      expect(avant - bourse(), 'le prix marchandé, sous le prix plein').toBeLessThan(plein);
    });

    it('après « Refuser le marché », le devis dit le prix que l’achat rouvert paie (CRB 028 l.182)', () => {
      ouvrirLAchat();
      const plein = lieu.prixPlein(get());
      const test = marchander(get);
      poserLeDeDuMarchandeur(get, 1);
      get().jetRegler('cascade', 'issue', 'refuser', test.id);
      reprendre();
      const devis = lieu.prixPlein(get());
      const avant = bourse();
      acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
      reprendre();
      expect([devis < plein, avant - bourse()]).toEqual([true, devis]);
    });

    it('« Annuler » avant le dé n’achète rien et clôt la fenêtre', () => {
      ouvrirLAchat();
      marchander(get);
      const avant = bourse();
      get().jetAnnuler('cascade');
      reprendre();
      expect([avant - bourse(), lieu.charge(get())]).toEqual([0, 0]);
      expect(auBilan()).toBe(true);
    });

    it('une bourse entre le plancher et le prix plein marchande d’office : le Test, sans choix', () => {
      lieu.poser([marchandeur()]);
      const plein = lieu.prixPlein(get());
      payFromGroup(get, set, fromBrass(bourse() - (plein - PA_PER_CO)), { motif: 'perte', source: SOURCE_DE_TEST });
      expect(bourse(), 'un écu sous le prix plein').toBe(plein - PA_PER_CO);
      acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
      expect(etapeCourante(get).kind).toBe(lieu.achatMarchandage);
    });
  });

  describe(`${lieu.nom}, acheteur introuvable : le meneur propose la moitié du lot ou renonce`, () => {
    const jusquAuChoix = () => {
      const { meneur } = meneurDistinct(lieu);
      lieu.acheteurRare();
      get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
      trouverLAcheteur(get, reprendre, 99, 10, 100);
      return meneur;
    };

    it('le 1ᵉʳ échec ouvre SEUL le choix « Proposer la moitié », son défaut, ou « Renoncer », au meneur', () => {
      const meneur = jusquAuChoix();
      const p = garanti(get().pendingCascade, lieu.nom, 'choix de la moitié');
      expect(p.participants.map((e) => e.kind), 'ouvert seul, jamais dans la fenêtre du dé de monde').toEqual([lieu.moitie]);
      expect(cles()).toEqual(['moitie', 'renoncer']);
      expect(etapeCourante(get).defaultChoice).toBe('moitie');
      expect(etapeCourante(get).actorId).toBe(meneur.id);
      expect(modalOwnerOf(get())).toBe(meneur.id);
    });

    it('« Renoncer » : aucun 2ᵉ dé, le lot intact', () => {
      jusquAuChoix();
      trancher(get, 'renoncer');
      expect(get().pendingCascade).toBeNull();
      expect(lieu.encTenu(get())).toBe(20);
    });

    it('« Proposer la moitié » : la 2ᵉ recherche sur la moitié du lot', () => {
      jusquAuChoix();
      trancher(get, 'moitie');
      reprendre();
      const step = etapeCourante(get);
      expect(step.kind).toBe(lieu.acheteur);
      expect(step.meta?.sellEnc).toBe(10);
      expect(step.meta?.attempt).toBe(2);
    });
  });

  const attendu = () => [auBilan() ? null : etapeCourante(get).kind, willAutoResolve(get()), lieu.charge(get()), lieu.encTenu(get())];
  const marchandages = () => get().journal.flatMap((e) => (e.sorte === 'opposition' && 'teste' in e.defenseur.sujet && e.defenseur.sujet.teste.skill?.id === 'marchandage' ? [e.attaquant.nom] : []));
  const derouler = () => banc.jusquA((s) => !s.pendingCascade);

  /** MUTATION : `ouvrirLEtape` au lieu d'`openSequence` dans `ouvrirLeChoixDeNegoce` (`noyau/negoceDeCargaison.ts`) — rouge. */
  it(`${lieu.nom}, cadence rapide : le choix d’achat et celui de vente attendent le joueur, le Marchandage choisi se joue d’office (#7103)`, () => {
    lieu.poser([marchandeur()]);
    setCadence('rapide');
    acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
    reprendre();
    expect(attendu(), 'l’achat attend').toEqual([lieu.achatChoix, false, 0, 20]);
    trancher(get, 'marchander');
    derouler();
    expect(attendu(), 'le Marchandage joué, le lot chargé').toEqual([null, false, lieu.achat.enc, 20]);
    get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
    reprendre();
    expect(attendu(), 'l’acheteur trouvé d’office, la vente attend').toEqual([lieu.conclusion, false, lieu.achat.enc, 20]);
    trancher(get, 'marchander');
    banc.jusquA((s) => !s.pendingCascade || etapeCourante(get).kind === lieu.conclusion);
    if (get().pendingCascade) trancher(get, 'conclure');
    expect(attendu(), 'le lot vendu').toEqual([null, false, lieu.achat.enc, 0]);
    expect(marchandages(), 'contre le marchand à l’achat, contre l’acheteur à la vente').toEqual([t('cargo.leMarchand'), t('cargo.lAcheteur')]);
  });

  /** MUTATION : la même — rouge. */
  it(`${lieu.nom}, cadence rapide : l’acheteur introuvable, la moitié du lot attend le joueur (#7103)`, () => {
    lieu.poser([marchandeur()]);
    lieu.acheteurRare();
    setCadence('rapide');
    lesDesA(10, 99, () => { get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId); reprendre(); });
    expect(attendu()).toEqual([lieu.moitie, false, 0, 20]);
    trancher(get, 'renoncer');
    expect(attendu(), 'le lot intact').toEqual([null, false, 0, 20]);
  });

  it(`${lieu.nom}, cadence auto : l’achat et la vente se concluent d’office au défaut de leur choix, le Marchandage joué ; leur bilan reste au joueur`, () => {
    lieu.poser([marchandeur()]);
    setCadence('auto');
    /** Les genres joués d’office, leur choix, puis le bilan fermé par le joueur. */
    const conclue = () => {
      reprendre();
      derouler();
      expect(auBilan()).toBe(true);
      const jouees = get().pendingCascade?.participants.map((e) => [e.kind, e.chosen, !!e.result]);
      get().fenetreFermer('cascade');
      return jouees;
    };
    acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
    expect(conclue()).toEqual([[lieu.achatChoix, 'marchander', false], [lieu.achatMarchandage, 'conclure', true]]);
    get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
    expect(conclue()?.slice(0, 2)).toEqual([[lieu.conclusion, 'marchander', false], [lieu.venteMarchandage, 'conclure', true]]);
    expect(attendu(), 'le lot chargé, l’autre vendu').toEqual([null, false, lieu.achat.enc, 0]);
  });

  it(`${lieu.nom}, coop : les choix d’achat et de vente, et le Test qu’ils insèrent, appartiennent au marchandeur, pas au meneur`, () => {
    const { best, meneur } = meneurDistinct(lieu);
    expect(meneurDuMonde(get())?.id).toBe(meneur.id);
    acheterAuMarche(get, lieu.fenetre, lieu.achat.porteur, lieu.achat.offre, lieu.achat.enc);
    expect(etapeCourante(get).kind).toBe(lieu.achatChoix);
    expect(modalOwnerOf(get())).toBe(best.id);
    expect(marchander(get).actorId, 'le Test d’achat inséré : le porteur du choix').toBe(best.id);
    poserLeDeDuMarchandeur(get, 1);
    get().jetValider('cascade');
    reprendre();
    get().fenetreChoisir(lieu.fenetre, 'vendre', lieu.lotId);
    trouverLAcheteur(get, reprendre, 1, 10, 100);
    expect(etapeCourante(get).kind).toBe(lieu.conclusion);
    expect(modalOwnerOf(get())).toBe(best.id);
    expect(marchander(get).actorId, 'le Test de vente inséré : le porteur du choix').toBe(best.id);
  });
}

it('port, avec Ragot préalable : l’acheteur introuvable ne propose pas la moitié du lot (MDG 81 l.55, l.61-67)', () => {
  auPortDeTest(get, set, [marchandeur()]);
  set({ port: { ...get().port!, port: { ...structuredClone(PORT_DE_TEST), taille: 5, production: ['bois-mer'] } } });
  get().fenetreChoisir('port', 'vendre', 'lot-1');
  expect(etapeCourante(get).kind).toBe('port-vente-ragot');
  poserLeDeDuMarchandeur(get, 1);
  get().jetValider('cascade');
  reprendre();
  expect(etapeCourante(get).kind).toBe('acheteurAuPort');
  trouverLAcheteur(get, reprendre, 99, 10, 100);
  expect(get().pendingCascade, 'aucun choix de moitié').toBeNull();
  expect(get().vessel?.cargo?.find((l) => l.uid === 'lot-1')?.enc).toBe(20);
});
