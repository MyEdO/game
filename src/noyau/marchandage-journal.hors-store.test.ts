/**
 * Le Marchandage au journal (#4574) : sa validation écrit ce que son étape annonçait (`prixDuMarchandage`), le prix et la
 * méfiance du marchand ; un prix marchandé n'a qu'une voix, son fait. LDB 59 l.43 ; MSRC 40 l.122 ; MDG 81 l.29 ;
 * EDO 09 l.65
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { journalDepuis, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { setRule } from '../engine/policy';
import { testValue } from '../engine/skills';
import { entreeDeFait, faitDArgent, faitDeChargement, faitDePrix } from '../engine/faits';
import { findCargoById } from '../engine/cargo';
import { possessionLabel } from '../engine/possession';
import { navireVise } from './navireOps';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { fromBrass, PA_PER_CO, toBrass, toMoney } from '../engine/money';
import { redigerLEntree } from '../hote/journal';
import { dePoseDe } from '../engine/journal.testkit';
import { nomDe } from '../engine/nom';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { ouvrirMarchandage, prixDuMarchandage } from './inspectionDeLEtal';
import { drainGroup, partyMoneyTotal, payFromGroup } from './bourseFlow';
import { SOURCE_DE_TEST, verserEnBourse } from './bourse.testkit';
import { devisDAchatEnPort } from './portFlow';
import { devisDAchatDeCargaison } from './marcheTerrestre/achat';
import { vendreALaHalle } from './marcheTerrestre/vente';
import { emptyNarratif } from './monde/campaignNarratif';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import {
  acheterAuMarche,
  aLaHalleDeTest,
  auPortDeTest,
  CONVOI_DE_TEST,
  deDuMarchandeur,
  jeterLeMarchandage,
  marchander,
  marchanderChezLeMarchand,
  ouvrirLeMarchandageDeVente,
  poserLeDeDuMarchandeur,
  validerLeMarchandage,
  NAVIRE_DE_TEST,
  validerLeLotDeDes,
} from './cargaison.testkit';
import { draineCascadeDifferee } from './cascade.testkit';
import type { Combatant, SkillInstance } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); setRule('test-bandes-auto', 'off'); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const reprendre = () => { banc.reprendreLesEnAttente(); };

/** Un marchandeur sans Négociateur à `valeur` en Marchandage. */
function marchandeur(valeur = 80): Combatant {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = h.talents.filter((x) => x.id !== 'negociateur');
  h.skills = [...h.skills.filter((s) => s.id !== 'marchandage'), { id: 'marchandage', advances: 0 } as SkillInstance];
  h.skills[h.skills.length - 1].advances = valeur - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

/** Le Marchandage `mode` de l'armurier ambulant (Marchandage 45) jeté aux d100 (marchandeur, marchand) ; rend ce que
 *  son étape annonce une fois jetée, puis les entrées que sa validation écrit. */
function marchanderChezLArmurier(mode: 'achat' | 'vente', joueur: number, marchand: number, label?: string): { prevu: EntreeDuJournal[]; entrees: EntreeDuJournal[] } {
  const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
  sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, ...(label ? { label } : {}), pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  set({ party: [marchandeur()], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null } as never);
  get().ouvrirLeMarchand('pnj');
  validerLeLotDeDes(get);
  marchanderChezLeMarchand(get, mode, marchand);
  const prevu = prixDuMarchandage(get(), jeterLeMarchandage(get, joueur)).applique;
  return { prevu, entrees: validerLeMarchandage(get, reprendre).filter((e) => e.sorte === 'fait' || e.sorte === 'mefiance') };
}

describe('Marchandage chez un marchand — la validation écrit ce que son étape annonce (LDB 59 l.43)', () => {
  it('achat gagné : exactement le fait de prix annoncé, rédigé par l’hôte', () => {
    const { prevu, entrees } = marchanderChezLArmurier('achat', 70, 40);
    const H = get().party[0];
    expect(prevu).toEqual([entreeDeFait(H, faitDePrix(H, -10, 'achat'))]);
    expect(entrees).toEqual(prevu);
    expect(entrees.map((e) => redigerLEntree(e))).toEqual([`${H.label} marchande le prix d’achat : −10 %.`]);
  });

  it('vente gagnée : exactement le fait de prix annoncé, +100 % de la base de vente sans Marchandage (LDB 59 l.54)', () => {
    const { prevu, entrees } = marchanderChezLArmurier('vente', 70, 40);
    const H = get().party[0];
    expect(prevu).toEqual([entreeDeFait(H, faitDePrix(H, 100, 'vente'))]);
    expect(entrees).toEqual(prevu);
  });

  it('achat perdu sans méfiance : le prix reste plein, rien ne s’annonce ni ne s’écrit', () => {
    const { prevu, entrees } = marchanderChezLArmurier('achat', 90, 10);
    expect(prevu).toEqual([]);
    expect(entrees).toEqual([]);
  });

  it('vente perdue sans méfiance : la base de vente reste à ½ du listé, rien ne s’écrit (LDB 59 l.54)', () => {
    const { prevu, entrees } = marchanderChezLArmurier('vente', 90, 10);
    expect(prevu).toEqual([]);
    expect(entrees).toEqual([]);
    expect(get().merchant!.bargainSell).toMatchObject({ won: false });
  });
});

describe('Marchandage raté de beaucoup — le marchand se méfie (LDB 59 l.43)', () => {
  it('exactement l’entrée `mefiance` du marchand, annoncée, et le marchand ne marchande plus', () => {
    const { prevu, entrees } = marchanderChezLArmurier('achat', 100, 1);
    expect(entrees).toEqual([{ sorte: 'mefiance', marchand: 'Armurier' }]);
    expect(prevu).toEqual(entrees);
    expect(entrees.map((e) => redigerLEntree(e))).toEqual(['Armurier se méfie de vous : plus de Marchandage.']);
    expect(marchanderChezLArmurier('achat', 100, 1, 'Rolf Kessler').entrees, 'un marchand nommé à la scène l’est au journal').toEqual([{ sorte: 'mefiance', marchand: 'Rolf Kessler' }]);
    expect(get().merchant!.soured).toBe(true);
  });

  it('forme : le marchand est un texte joueur', () => {
    const entree: EntreeDuJournal = { sorte: 'mefiance', marchand: fixtureText('Armurier') };
    // @ts-expect-error -- le marchand est un texte joueur, jamais une chaîne nue
    const nue: EntreeDuJournal = { sorte: 'mefiance', marchand: 'Armurier' };
    expect([entree, nue].map((e) => e.sorte)).toEqual(['mefiance', 'mefiance']);
  });
});

/** Les faits de prix de `entrees`. */
const faitsDePrix = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait] : []));

describe('Négoce de cargaison — un prix marchandé n’a qu’une voix, son fait (MDG 81 l.29, l.78)', () => {
  /** MUTATION : retirer l'argent de l'achat (`decisionDAchatAuPort`, portFlow.ts). I-L6.1 (#6869) */
  it('C10-a — achat au port : le chargement embarqué, l’argent de chaque héros débité, puis le fait de prix', () => {
    const H = marchandeur(45);
    const [, autre] = tousLesHerosDeScenario(idsDeTest);
    auPortDeTest(get, set, [H, autre]);
    const j0 = get().lignesAuJournal;
    acheterAuMarche(get, 'port', NAVIRE_DE_TEST, 'bois-mer', 20);
    const de = deDuMarchandeur(marchander(get), 3);
    poserLeDeDuMarchandeur(get, de);
    get().jetValider('cascade');
    reprendre();
    draineCascadeDifferee(get, reprendre);
    const entrees = journalDepuis(get(), j0);
    const [prix] = faitsDePrix(entrees);
    expect(prix).toMatchObject({ sens: 'achat', valeur: -10 });
    const { de: avant, vers } = garanti(prix.prix, 'achat', 'prix conclu');
    const coque = garanti(navireVise(get()), NAVIRE_DE_TEST, 'navire du port de test').coque;
    const objet = { id: 'bois-mer', nom: garanti(findCargoById('bois-mer', get().catalogue), 'bois-mer', 'cargaison achetée').label };
    const source = { libelle: t('port.actionBuy') };
    expect(entrees).toEqual([
      expect.objectContaining({ sorte: 'lotDeDes' }),
      { ...dePoseDe(nomDe(H), de), deFixe: true },
      { ...entreeDeFait(coque, faitDeChargement(coque, 'cargaison', 20, 40, { objet }), source), deFixe: true },
      { ...entreeDeFait(H, faitDArgent(H, -toBrass(vers)), source), deFixe: true },
      { ...entreeDeFait(H, faitDePrix(H, -10, 'achat', { de: avant, vers })), deFixe: true },
    ]);
  });

  it('vente au port : le fait de prix, puis le chargement vendu et l’argent que le Marchandage conclut', () => {
    const H = marchandeur(45);
    auPortDeTest(get, set, [H]);
    const j0 = get().lignesAuJournal;
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    ouvrirLeMarchandageDeVente(get, reprendre, 10, 100);
    poserLeDeDuMarchandeur(get, 1);
    get().jetValider('cascade');
    reprendre();
    draineCascadeDifferee(get, reprendre);
    const entrees = journalDepuis(get(), j0);
    const [prix] = faitsDePrix(entrees);
    expect(prix).toMatchObject({ sens: 'vente', valeur: 20 });
    const { de: avant, vers } = garanti(prix.prix, 'vente', 'prix conclu');
    const coque = garanti(navireVise(get()), NAVIRE_DE_TEST, 'navire du port de test').coque;
    const objet = { id: 'bois-mer', nom: garanti(findCargoById('bois-mer', get().catalogue), 'bois-mer', 'cargaison vendue').label };
    const source = { libelle: t('port.actionSell') };
    expect(entrees).toEqual([
      { ...dePoseDe(null, 1), deFixe: true },
      expect.objectContaining({ sorte: 'lotDeDes' }),
      { ...dePoseDe(nomDe(H), 1), deFixe: true },
      { ...entreeDeFait(H, faitDePrix(H, 20, 'vente', { de: avant, vers })), deFixe: true },
      { ...entreeDeFait(coque, faitDeChargement(coque, 'cargaison', -20, 0, { objet }), source), deFixe: true },
      { ...entreeDeFait(H, faitDArgent(H, toBrass(vers)), source), deFixe: true },
    ]);
  });
});

describe('Négoce de cargaison à la halle — la vente rend ses biens, puis son argent (MSRC 40 l.128-154)', () => {
  /** MUTATION : créditer sans allocation, aucun argent (`decisionDeVenteALaHalle`, marcheTerrestre/vente.ts). I-L6.1 (#6869) */
  it('C10-b — vente à la halle : le chargement sorti du convoi, puis l’argent de chaque héros crédité par tête', () => {
    const H = marchandeur(45);
    const [, autre] = tousLesHerosDeScenario(idsDeTest);
    aLaHalleDeTest(get, set, [H, autre]);
    const j0 = get().lignesAuJournal;
    vendreALaHalle(get, set, 'lot-2');
    ouvrirLeMarchandageDeVente(get, reprendre, 10, 100);
    poserLeDeDuMarchandeur(get, 1);
    get().jetValider('cascade');
    reprendre();
    draineCascadeDifferee(get, reprendre);
    const entrees = journalDepuis(get(), j0).filter((e) => e.sorte === 'fait' && e.fait.genre !== 'prix');
    const [prix] = faitsDePrix(journalDepuis(get(), j0));
    const vers = toBrass(garanti(prix.prix, 'vente', 'prix conclu').vers);
    const cat = get().catalogue;
    const convoi = garanti(get().possessions.find((p) => p.uid === CONVOI_DE_TEST), CONVOI_DE_TEST, 'convoi de la halle');
    const objet = { id: 'vin-eau-de-vie', nom: garanti(findCargoById('vin-eau-de-vie', cat), 'vin-eau-de-vie', 'cargaison vendue').label };
    const source = { libelle: t('port.actionSell') };
    expect(entrees).toEqual([
      { ...entreeDeFait(H, faitDeChargement(H, 'cargaison', -20, 0, { objet, porteur: { id: CONVOI_DE_TEST, nom: possessionLabel(convoi, cat) } }), source), deFixe: true },
      { ...entreeDeFait(H, faitDArgent(H, vers - Math.floor(vers / 2)), source), deFixe: true },
      { ...entreeDeFait(autre, faitDArgent(autre, Math.floor(vers / 2)), source), deFixe: true },
    ]);
  });
});

/** Les deux marchés de cargaison de test : la pose du groupe, l'achat et son prix plein, en sous de cuivre. */
const MARCHES = [
  {
    nom: 'port', poser: (h: Combatant) => auPortDeTest(get, set, [h]),
    acheter: () => acheterAuMarche(get, 'port', NAVIRE_DE_TEST, 'bois-mer', 20),
    plein: () => toBrass(toMoney({ gold: devisDAchatEnPort(get(), NAVIRE_DE_TEST, 'bois-mer', 20).estimationGold })),
  },
  {
    nom: 'halle', poser: (h: Combatant) => aLaHalleDeTest(get, set, [h]),
    acheter: () => acheterAuMarche(get, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10),
    plein: () => toBrass(fromBrass(devisDAchatDeCargaison(get(), CONVOI_DE_TEST, 'vin-eau-de-vie', 10).estimationGold * PA_PER_CO)),
  },
] as const;

describe('Négoce de cargaison — l’achat refusé faute de bourse dit le prix que le Marchandage a fait (MSRC 40 l.122 ; MDG 81 l.29)', () => {
  for (const marche of MARCHES) {
    it(`${marche.nom} : Marchandage perdu, la bourse un écu sous le prix plein — exactement un fait de prix, +10 % à l’achat`, () => {
      marche.poser(marchandeur(45));
      payFromGroup(get, set, fromBrass(toBrass(partyMoneyTotal(get)) - (marche.plein() - PA_PER_CO)), { motif: 'perte', source: SOURCE_DE_TEST });
      const j0 = get().lignesAuJournal;
      marche.acheter();
      poserLeDeDuMarchandeur(get, 100);
      get().jetValider('cascade');
      reprendre();
      draineCascadeDifferee(get, reprendre);
      expect(faitsDePrix(journalDepuis(get(), j0))).toEqual([expect.objectContaining({ sens: 'achat', valeur: 10 })]);
    });
  }
});

/** Le groupe `groupe` posé au lieu A d'une carte A–B dont la route `r` se fait en diligence à billet (48 sous à
 *  l'extérieur, 96 à l'intérieur). */
function auDepartDuBillet(groupe: Combatant[]): void {
  const depart = emptyScene('depart-billet', 6, 6);
  const arrivee = emptyScene('arrivee-billet', 6, 6);
  const carte: WorldMap = {
    id: 'carte-billet', label: 'Carte', params: { perilDie: 0 },
    places: [{ id: lieuDeTest('A'), label: 'A', pos: { x: 0, y: 0 }, scene: { id: depart.id } }, { id: lieuDeTest('B'), label: 'B', pos: { x: 5, y: 5 }, scene: { id: arrivee.id } }],
    routes: [{ id: 'r', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 100, modes: ['diligence'], billets: { diligence: { price: { exterieur: 48, interieur: 96 }, depuis: { id: lieuDeTest('A') }, maison: 'test' } } }],
  };
  get().fixerLeGroupe(groupe);
  const identite = { type: 'projet', id: 'billet', label: 'Billet', versionContenu: 1, maison: 'Banc du billet.' } as const;
  const projet = parseProject(documentDeProjet(identite, [depart, arrivee], { worldMap: carte, narratif: emptyNarratif() }));
  get().chargerLeProjet({ scenes: projet.scenes, entryId: depart.id, worldMap: projet.worldMap, projet });
}

describe('Billet marchandé — son prix n’a qu’une voix, le paiement du passage (EDO 09 l.65)', () => {
  it('la validation n’écrit aucun prix ; le départ paie le billet marchandé, dit une fois', () => {
    const H = marchandeur();
    auDepartDuBillet([H]);
    verserEnBourse(get, set, H.id, { gold: 50, silver: 0, brass: 0 });
    lesDesA(1, 95, () => ouvrirMarchandage(get, set, { kind: 'billet', compagnie: get().compagnieDuGroupe, routeId: 'r', vehicule: 'diligence', depuis: lieuDeTest('A'), titre: fixtureText('Billet') }, { label: fixtureText('Vendeur'), valeur: 45 }, get().party));
    expect(validerLeMarchandage(get, reprendre, 5).filter((e) => e.sorte === 'fait' || e.sorte === 'mefiance')).toEqual([]);
    const j0 = get().lignesAuJournal;
    const avant = toBrass(partyMoneyTotal(get));
    get().partirEnVoyage('r', 'diligence');
    const paye = avant - toBrass(partyMoneyTotal(get));
    expect(paye, 'billet plein de 48 sous marchandé').toBeLessThan(48);
    expect(journalDepuis(get(), j0).map((e) => redigerLEntree(e))).toEqual([
      redigerLEntree(entreeDeFait(H, faitDArgent(H, -paye), { libelle: t('tour.journal.passage') })),
      redigerLEntree(entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'B' }, distance: { valeur: 100, unite: 'km' }, moyen: { mode: 'diligence' } })),
    ]);
  });
});

describe('Passage payé — un fait d’argent par part débitée, à la source du passage (LDB 51 l.178)', () => {
  it('deux héros, le premier ne couvre pas le billet : le journal du départ dit EXACTEMENT chaque part, puis le départ', () => {
    const [A, B] = tousLesHerosDeScenario(idsDeTest);
    auDepartDuBillet([A, B]);
    drainGroup(get, set, partyMoneyTotal(get), SOURCE_DE_TEST);
    verserEnBourse(get, set, A.id, fromBrass(10));
    verserEnBourse(get, set, B.id, { gold: 1, silver: 0, brass: 0 });
    const j0 = get().lignesAuJournal;
    get().partirEnVoyage('r', 'diligence');
    const source = { libelle: t('tour.journal.passage') };
    expect(journalDepuis(get(), j0)).toEqual([
      entreeDeFait(A, faitDArgent(A, -10), source),
      entreeDeFait(B, faitDArgent(B, -86), source),
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'B' }, distance: { valeur: 100, unite: 'km' }, moyen: { mode: 'diligence' } }),
    ]);
  });
});
