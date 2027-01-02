/**
 * Scénario `taverne-tiree-au-sort` (MyEdO/game#7489) : la parole de l'aubergiste tire la taverne, dont le groupe prend les
 * offres à l'écran du lieu, dont celle d'engager un client. TAV 04, 06, 10, 16 à 18, 21, 23, 24 ; LDB 75 l.5
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { rumeursDePrix } from '../rumeurs';
import { lesDesA } from '../battleRng.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { gestesDExploration } from '../gestesDExploration';
import { gestesDeLObjet } from '../gestesDeLObjet';
import { bourse } from '../interlude.testkit';
import { TEST_DE_SCENE } from '../effets/testDuFlux';
import { lancerLeScenario } from '../lancementDeScenario';
import { servicesDuLieu } from '../lieuFlow';
import { lieuEnVue } from '../lieuEnVue';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import type { CascadeStep } from '../pendings/cascade';
import { prixDuCouchage } from '../chambresDuRepos';
import { taverneEnVue } from '../tavernFlow';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { toBrass } from '../../engine/money';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/taverne-tiree-au-sort';

/** Les dés des étapes que le scénario laisse au sort. */
const DES_LAISSES = { nom: 42, ambiance: 5, boissons: 1, spectacle: 1 };
const SOLDAT = 'soldat-de-test';
const CHASSEUR = 'chasseur-de-test';

let banc: Banc;
const s = () => banc.getState();
/** Les gestes du joueur et les étapes validées à la porte des jets. */
let gestes: number;
let etapes: number;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(scenario.rules) });
  lancerLeScenario(s, banc.setState, lancementDuScenario(scenario, idsDeTest, s().catalogue));
  draineCascade(s);
  gestes = 0;
  etapes = 0;
});

/** Un geste du joueur, puis chaque étape qu'il ouvre, à la porte des jets, sous le d10 et le d100 donnés. */
function jouer(geste: () => void, d10 = 5, d100 = 5): CascadeStep[] {
  gestes++;
  let ouvertes: CascadeStep[] = [];
  lesDesA(d10, d100, () => { geste(); ouvertes = draineEtapes(s, 20, (e) => DES_LAISSES[e.meta?.opsDeCle as keyof typeof DES_LAISSES]); });
  etapes += ouvertes.length;
  return ouvertes;
}
function tirerLaTaverne(): CascadeStep[] {
  jouer(() => s().jouerAction('aubergiste', 'parler'));
  const tirage = jouer(() => s().fenetreChoisir('dialogue', 'reponse', 'demander'));
  jouer(() => s().ouvrirLeLieu());
  return tirage;
}
const taverne = () => garanti(servicesDuLieu(s())[0], 'taverne', 'établissement tiré');
const offre = (id: string) => garanti(taverne().offres.find((o) => o.id === id), id, 'offre de la taverne');
const prix = (id: string) => Number(garanti(offre(id).price, id, 'prix de l’offre').montant.brass);
const prendre = (id: string, d10?: number, d100?: number) => jouer(() => s().prendreLOffre(taverne().id, id), d10, d100);
const heros = (id: string) => garanti(s().party.find((h) => h.id === id), id, 'héros');
const objets = (id: string, trapping: string) => (heros(id).items ?? []).filter((i) => i.trappingId === trapping);

/** Paie l'offre `id`, donne `trapping` au soldat, qui le consomme ; rend ce que l'offre a coûté au groupe et les étapes de l'usage. */
function consommer(id: string, trapping: string, d10?: number, d100?: number): { paye: number; usage: CascadeStep[] } {
  const avant = bourse(banc, SOLDAT);
  prendre(id);
  jouer(() => s().fenetreChoisir('butin', 'ligne', garanti(s().pendingLoot, id, 'butin').gear[0].uid, SOLDAT));
  const [objet] = objets(SOLDAT, trapping);
  expect(gestesDeLObjet(s(), SOLDAT, objet.uid)?.utiliser, 'le joueur peut le consommer').toMatchObject({ refus: null });
  const usage = jouer(() => s().utiliserLObjet(objet.uid), d10, d100);
  expect(objets(SOLDAT, trapping)).toEqual([]);
  return { paye: avant - bourse(banc, SOLDAT), usage };
}

it('l’aubergiste, le serviteur et le videur tiennent leur profil', () => {
  expect(['aubergiste', 'serviteur', 'videur'].map((id) => ficheDuPnjDeScene(s(), id, null)?.creatureId)).toEqual(['aubergiste', 'serviteur-de-taverne', 'videur']);
});

describe('la taverne tirée', () => {
  it('l’aubergiste est à portée de voix, ne tire la taverne qu’une fois, et seules les étapes laissées au sort s’ouvrent', () => {
    expect(gestesDExploration(s()).flatMap((g) => g.gestes)).toContainEqual({ verbe: 'jouerAction', args: ['aubergiste', 'parler'] });
    expect(servicesDuLieu(s())).toEqual([]);
    expect(tirerLaTaverne().map((e) => e.meta?.opsDeCle)).toEqual(Object.keys(DES_LAISSES));
    const avant = s().worldMap;
    jouer(() => s().fenetreFermer('ecranDuLieu'));
    jouer(() => s().jouerAction('aubergiste', 'parler'));
    jouer(() => s().fenetreChoisir('dialogue', 'reponse', 'demander'));
    expect(s().worldMap).toBe(avant);
  });

  it('son enseigne est la rangée de son nom, et l’écran du lieu offre ce que ses dés promettent, sans refus', () => {
    tirerLaTaverne();
    const noms = garanti(s().catalogue['tables.json'].find((x) => x.id === 'taverne-nom'), 'taverne-nom', 'table').entries;
    expect(taverne().label).toBe(noms.find((r) => (r.min ?? 0) <= DES_LAISSES.nom && (r.max ?? Infinity) >= DES_LAISSES.nom)?.label);
    const enVue = garanti(lieuEnVue(s())?.services.find((sv) => sv.id === taverne().id), 'taverne', 'établissement en vue');
    expect(enVue.gestes.map((g) => [g.id, g.refus])).toEqual([
      'dormir', 'informations', 'boire-biere', 'manger-plat-simple', 'manger-repas-mauvais', 'jouer-dominos-argent', 'passer-la-soiree', 'attendre-d-autres-clients',
      'parler-clients-convoyeurs-de-betes', 'parler-exotique-guerisseur', 'engager-exotique-guerisseur',
    ].map((id) => [id, null]));
  });
});

describe('les offres de la taverne', () => {
  beforeEach(() => { tirerLaTaverne(); });

  it('la bière se paie et se boit sous son Test de Résistance à l’alcool', () => {
    const { paye, usage } = consommer('boire-biere', 'biere-pinte');
    expect(paye).toBe(prix('boire-biere'));
    expect(usage.map((e) => [e.kind, e.actorId])).toEqual([[TEST_DE_SCENE, SOLDAT]]);
  });

  it.each([[1, ['operationsDe', 'maladieDeFinDeCombat']], [2, ['operationsDe']]])('le repas douteux se paie, et son d10 à %i ouvre %j', (d10, attendu) => {
    const { paye, usage } = consommer('manger-repas-mauvais', 'repas-mauvais', d10, 5);
    expect(paye).toBe(prix('manger-repas-mauvais'));
    expect(usage.map((e) => e.kind)).toEqual(attendu);
    expect(heros(SOLDAT).hunger?.coveredDay, 'mauvais, il nourrit').toBe(true);
  });

  it('le plat simple se paie, se mange sans jet et couvre la journée ; un second ne se mange pas pour rien', () => {
    const { paye, usage } = consommer('manger-plat-simple', 'plat-simple');
    expect([paye, usage]).toEqual([prix('manger-plat-simple'), []]);
    expect(heros(SOLDAT).hunger).toEqual({ days: 0, tests: 0, failures: 0, coveredDay: true });
    prendre('manger-plat-simple');
    jouer(() => s().fenetreChoisir('butin', 'ligne', garanti(s().pendingLoot, 'manger-plat-simple', 'butin').gear[0].uid, SOLDAT));
    const [plat] = objets(SOLDAT, 'plat-simple');
    expect(gestesDeLObjet(s(), SOLDAT, plat.uid)?.utiliser?.refus).toMatchObject({ motif: 'consommableSansObjet', sansObjet: { op: 'nourrir', cause: 'journeeCouverte' } });
  });

  it('les dominos s’ouvrent seuls à la table, et la partie contre un habitué se conclut', () => {
    prendre('jouer-dominos-argent');
    const tables = garanti(taverneEnVue(s(), s().catalogue), 'dominos', 'table').tables;
    expect(tables.map((x) => x.id)).toEqual(['dominos']);
    const adversaire = garanti(tables[0].joueurs.find((j) => j.id === SOLDAT)?.options[0], SOLDAT, 'adversaire');
    jouer(() => s().jouerALaTaverne(SOLDAT, { gameId: 'dominos', opponent: adversaire.valeur }));
    expect(s().tavernGames?.result).toMatchObject({ jeu: { id: 'dominos' }, joueur: { id: SOLDAT } });
  });

  it.each([[5, 1], [100, 0]])('les convoyeurs se questionnent à leur Difficulté : au d100 %i, %i rumeur du bourg voisin', (d100, rumeurs) => {
    const ragot = prendre('parler-clients-convoyeurs-de-betes', 5, d100);
    expect(offre('parler-clients-convoyeurs-de-betes').flow).toMatchObject({ effet: { difficulty: ragot[0].difficulty } });
    expect(ragot[0].difficulty).toBe('accessible');
    expect(rumeursDePrix(s()).map((r) => r.placeId)).toEqual(Array(rumeurs).fill('bourg-voisin'));
  });

  it('le guérisseur s’engage aux gages que montre son offre et quitte la taverne ; attendre quatre heures fait venir d’autres clients', () => {
    const [groupe, avant, enseigne] = [s().party.map((h) => h.id), bourse(banc, SOLDAT) + bourse(banc, CHASSEUR), taverne().label];
    const montre = lieuEnVue(s())!.services[0].gestes.find((g) => g.id === 'engager-exotique-guerisseur')?.engage?.gages;
    expect(new Set(prendre('engager-exotique-guerisseur').map((e) => e.kind)), 'les dés de sa richesse, eux seuls').toEqual(new Set(['dotationDeLEngage']));
    const guerisseur = garanti(s().party.find((h) => !groupe.includes(h.id)), 'guérisseur', 'engagé');
    expect([guerisseur.camp, guerisseur.gages !== undefined]).toEqual(['groupe', true]);
    expect(avant - bourse(banc, SOLDAT) - bourse(banc, CHASSEUR)).toBe(montre);
    const deLaRangee = () => taverne().offres.filter((o) => o.id.endsWith('-exotique-guerisseur')).map((o) => o.id);
    expect(deLaRangee()).toEqual([]);
    const heure = s().gameTime;
    const tirees = prendre('attendre-d-autres-clients');
    expect([s().gameTime - heure, taverne().label]).toEqual([240, enseigne]);
    expect(tirees.map((e) => e.meta?.opsDeCle)).toEqual(expect.arrayContaining(['premiers-clients', 'seconds-clients']));
  });

  it('la nuit passe au prix du lit et du repas ; qui a soupé n’a pas faim, qui s’en passe jeûne un jour', () => {
    const avant = { heure: s().gameTime, bourse: bourse(banc, SOLDAT) + bourse(banc, CHASSEUR) };
    prendre('dormir');
    const nuit = garanti(s().pendingRest, 'nuit', 'repos');
    const cout = (id: string) => toBrass(prixDuCouchage(garanti(nuit.couchages.find((c) => c.id === id), id, 'couchage'), nuit.quality, 1, s().catalogue));
    const du = 2 * cout('commune') + cout('repas');
    for (const id of [SOLDAT, CHASSEUR]) jouer(() => s().fenetreChoisir('repos', 'couchage', 'commune', id));
    jouer(() => s().fenetreChoisir('repos', 'pitance', 'rien', SOLDAT));
    jouer(() => s().fenetreValider('repos'), 5, 50);
    expect([s().pendingRest, s().gameTime > avant.heure]).toEqual([null, true]);
    expect(avant.bourse - bourse(banc, SOLDAT) - bourse(banc, CHASSEUR)).toBe(du);
    expect([heros(CHASSEUR).hunger?.days ?? 0, heros(SOLDAT).hunger?.days ?? 0]).toEqual([0, 1]);
    expect(objets(CHASSEUR, 'ration'), 'la ration du sac reste').toHaveLength(1);
  });
});

it('anti-grind : tout le chemin nominal tient en quinze gestes et neuf étapes', () => {
  tirerLaTaverne();
  consommer('boire-biere', 'biere-pinte');
  consommer('manger-repas-mauvais', 'repas-mauvais');
  prendre('jouer-dominos-argent');
  jouer(() => s().jouerALaTaverne(SOLDAT, { gameId: 'dominos', opponent: garanti(taverneEnVue(s(), s().catalogue)?.tables[0].joueurs[0].options[0], SOLDAT, 'adversaire').valeur }));
  jouer(() => s().fenetreFermer('jeuxDeTaverne'));
  prendre('parler-clients-convoyeurs-de-betes');
  const soir = s().gameTime;
  prendre('dormir');
  jouer(() => s().fenetreValider('repos'));
  expect(s().gameTime).toBeGreaterThan(soir);
  expect([gestes, etapes]).toEqual([15, 9]);
});
