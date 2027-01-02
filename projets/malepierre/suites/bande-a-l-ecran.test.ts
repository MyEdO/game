// @vitest-environment jsdom
/** Ce que la bande de Malepierre décide à l'écran, joué au clic : ses lieutenants, le plan qu'un membre suit seul, la piste d'une autre
 *  bande. MyEdO/game#7875 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { mondeEnVue, campEnVue, type SaveGame } from '../../../src/noyau';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import type { Stockage } from '../../../src/lib/stockage';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { AUX_ORDRES, EN_SCENE, menerALaScene, pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { poserLInventaire } from '../../../src/engine/items/pose';
import { RESUMEE } from './resumee.testkit';

const JOUEUR = { ...RESUMEE.jeu, id: `${RESUMEE.jeu.id}-joueur` };
const ouvrirLaPage = (stockage?: Stockage) => pageDeLaFaction(RESUMEE, stockage);
type Page = ReturnType<typeof ouvrirLaPage>;

/** Ce que garde la page de chaque bande fondée par un essai (`enVille`), par faction et métier. */
const fondees = new Map<string, [string, string][]>();
/** Une bande de la faction `faction`, trois membres, son chef compris, aux recrues du métier `metier`, entrée dans la cité : fondée une fois, sa partie reprise ensuite. */
function enVille(faction = 'clan-eshin', metier = 'coureur-d-egouts'): Page {
  const cle = `${faction}/${metier}`, gardee = fondees.get(cle), stockage = stockageEnMemoire();
  for (const [k, v] of gardee ?? []) stockage.setItem(k, v);
  const p = ouvrirLaPage(stockage);
  if (gardee) return p;
  p.choisir(faction);
  p.prendreUnChef();
  p.engager(2, metier);
  p.clic('[data-geste="commencer"]:enabled');
  fondees.set(cle, [...stockage.contenu]);
  return p;
}
/** Les membres gardés à chaque autre bande : la bataille de la semaine tient en quelques rounds. */
const MEMBRES = 3;
const presser = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
/** La partie de `p` rouverte, sa sauvegarde changée par `changer`. */
function retouchee(p: Page, changer: (save: SaveGame) => void): Page {
  const save = lireLaSauvegarde(p.stockage, JOUEUR, AUTO_SLOT)!, stockage = stockageEnMemoire();
  changer(save);
  ecrireLaSauvegarde(stockage, JOUEUR, AUTO_SLOT, save);
  return ouvrirLaPage(stockage);
}

describe('les décisions de la bande à l’écran (MyEdO/game#7875)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('la page de la bande dit le rang de chacun, rend à son chef le lieutenant qu’il a engagé et le renomme ; au chef, elle n’offre ni l’un ni l’autre ; à qui n’en a pas encore le rang, elle dit ce qu’il lui faut', () => {
    const p = enVille('clan-eshin', 'coureur-nocturne');
    const [chef, second] = p.gardee()!.party.map((h) => h.id);
    const RETIRER = '.gs-compagnie [data-jeu*="retirerLeLieutenant"]', NOMMER = '.gs-compagnie [data-jeu*="designerLeLieutenant"]';
    const rangDe = (page: Page, id: string) => {
      const carte = `.gs-compagnie [data-membre-en-scene="${id}"]`;
      page.clic(carte);
      return { rang: page.$(`${carte} .gs-insigne`)?.classList[1] ?? null, gestes: [RETIRER, NOMMER].map((sel) => page.$(sel) !== null) };
    };
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    expect(rangDe(p, chef)).toEqual({ rang: 'chef', gestes: [false, false] });
    expect(rangDe(p, second), 'nommé d’office').toEqual({ rang: 'lieutenant', gestes: [true, false] });
    p.clic(RETIRER);
    expect(p.gardee()!.party[1].patron, 'de nouveau à son chef').toBe(chef);
    expect(rangDe(p, second)).toEqual({ rang: 'nommable', gestes: [false, true] });
    p.clic(NOMMER);
    expect(rangDe(p, second)).toEqual({ rang: 'lieutenant', gestes: [true, false] });
    presser('Escape');
    const sansRang = enVille();
    sansRang.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    expect(rangDe(sansRang, sansRang.gardee()!.party[1].id)).toEqual({ rang: null, gestes: [false, false] });
    const ferme = sansRang.tous('.gs-compagnie button').find((b) => b.textContent!.includes('Nommer lieutenant'))!;
    expect([ferme.getAttribute('aria-disabled'), ferme.dataset.bulle]).toEqual(['true', expect.stringContaining('doit atteindre le rang 2')]);
  }, 120_000);

  it('la fiche en scène : toute la bande en tête, l’onglet qui tient d’un membre à l’autre, l’arme ouverte et son Test ; un geste à choix se déroule sur place', () => {
    const p = enVille();
    p.clic(`${EN_SCENE} .gs-membre`);
    const nom = () => p.$('.gs-fiche h1')!.textContent;
    const lu = () => p.tous('.gs-file > button').findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    const onglet = () => p.$('.gs-fiche .gs-onglets > .tenu')!.textContent;
    expect([p.tous('.gs-file > button').length, lu(), onglet()]).toEqual([p.gardee()!.party.length, 0, 'Combat']);
    const faits = p.tous('.gs-fiche .gs-corps .gs-choses.serrees > .gs-chose').map((e) => [e.querySelector('b')!.textContent, Number.parseInt(e.querySelector('em')?.textContent?.replace('−', '-') ?? '', 10)] as const);
    const [[test, score], ...suite] = faits;
    const parts = suite.slice(0, suite.findIndex(([nom]) => nom === 'Dégâts'));
    expect([p.$('.gs-fiche .gs-tuile[aria-pressed="true"] > span + span')!.textContent, parts.reduce((a, [, n]) => a + n, 0)], 'le Test de l’arme, puis ses parts').toEqual([`${score}${test}`, score]);
    const aDroite = () => [p.$('.gs-fiche .gs-a-droite')!.classList.contains('d-office'), !!p.$('.gs-fiche .gs-replier')];
    expect(aDroite(), 'ouverte d’office, repliée au téléphone').toEqual([true, false]);
    p.clic('.gs-fiche .gs-tuile[aria-pressed="true"]');
    expect(aDroite(), 'pressée, elle se ferme').toEqual([false, true]);
    p.clic('.gs-fiche .gs-replier');
    expect(aDroite()).toEqual([true, false]);
    p.clic('.gs-fiche [data-onglet-de-fiche="possessions"]');
    p.clic('.gs-fiche [data-id="donner"]');
    expect(p.tous('.gs-fiche .gs-corps [data-id^="donner/"]').length, 'à qui donner, un membre par ligne').toBeGreaterThan(1);
    const premier = nom();
    presser('q');
    expect([lu(), onglet()], 'le suivant, au même onglet').toEqual([1, 'Possessions']);
    p.clic('.gs-fiche .gs-file > button:last-child');
    presser('q');
    expect([lu(), nom()], 'après le dernier, le chef').toEqual([0, premier]);
    presser('Escape');
    expect(p.$('.gs-fiche')).toBeNull();
  }, 120_000);

  it('Progression mène au rang suivant d’un seul tenant : ses PX et sa bourse en tête, ce qu’ils apprennent étape par étape, puis ce qui s’achète, au quartier qui le vend', () => {
    const p = retouchee(enVille('bande-de-mordheim', 'coureur-de-ruines'), ({ data }) => { data.party[1].xp = 150; });
    p.clic(`${EN_SCENE} [data-membre-en-scene="${p.gardee()!.party[1].id}"], ${EN_SCENE} .gs-membre:nth-of-type(2)`);
    p.clic('.gs-fiche [data-onglet-de-fiche="progression"]');
    const etapes = () => p.tous('.gs-fiche .en-chemin .gs-chose');
    const n = etapes().length;
    const achats = () => p.tous('.gs-fiche .gs-achats .gs-chose');
    expect([n > 2, etapes().some((e) => e.classList.contains('pale')), !!p.$('.gs-px-et-modes .gs-bourse'), achats().length > 0]).toEqual([true, true, true, true]);
    p.clic('.gs-fiche .gs-a-droite .gs-appel');
    expect([etapes().length, p.gardee()!.party[1].xp! < 150], 'l’étape prise s’en va, ses PX dépensés').toEqual([n - 1, true]);
    p.clic('.gs-px-et-modes [data-id="tout"]');
    expect([etapes().length, p.tous('.gs-fiche .gs-corps button').length > n], 'toute la liste à la place').toEqual([0, true]);
    p.clic('.gs-px-et-modes [data-id="tout"]');
    p.clic('.gs-fiche .gs-achats .gs-chose');
    expect([achats()[0].classList.contains('vu'), !!p.$('.gs-fiche .gs-a-droite .gs-ventes')], 'l’achat ouvert dit où il se trouve').toEqual([true, true]);
  }, 120_000);

  it('« Leurs besoins » : chaque chose sous le lieu qui la vend, avec qui la veut', () => {
    const p = enVille('bande-de-mordheim', 'coureur-de-ruines');
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    p.clic('.gs-compagnie [data-besoins="tous"]');
    const choses = () => p.tous('.gs-besoins .gs-chose[data-besoins]');
    expect([choses().length > 0, p.tous('.gs-besoins .voulus h3').length > 0, choses().every((x) => x.querySelector('.gs-visages'))]).toEqual([true, true, true]);
    const derniere = choses()[choses().length - 1].dataset.besoins!;
    p.clic(`.gs-besoins .gs-chose[data-besoins="${derniere}"]`);
    expect(p.$('.gs-besoins .gs-chose.vu')?.dataset.besoins).toBe(derniere);
    p.clic('.gs-besoins [data-besoins=""]');
    expect([p.$('.gs-besoins'), !!p.$('.gs-compagnie')], 'de retour à la bande').toEqual([null, true]);
  }, 120_000);

  it('la page de la bande : ce que vaut et porte celui que l’on choisit, où il se tient au départ d’une bataille ; il se renvoie en deux temps, et sa fiche y ramène', () => {
    const p = enVille();
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    const second = p.gardee()!.party[1].id;
    p.clic(`.gs-compagnie [data-membre-en-scene="${second}"]`);
    p.clic('.gs-compagnie [data-id="rang/derriere"]');
    expect([p.$('.gs-compagnie h1')!.textContent, p.gardee()!.party[1].rangDeCombat, p.tous('.gs-compagnie .gs-panneau .gs-scores > span > small').map((e) => e.textContent)]).toEqual(['Le clan Eshin', 'derriere', ['Mêlée', 'Tir', 'Esquive', 'Calme']]);
    const renvoi = '.gs-compagnie .gs-corps [data-jeu*="renvoyerLeHeros"]';
    expect(p.$(renvoi)).toBeNull();
    presser('r');
    p.clic(renvoi);
    expect(p.gardee()!.party.map((h) => h.id)).not.toContain(second);
    expect(p.$(renvoi), 'le suivant n’est pas à confirmer').toBeNull();
    presser('i');
    expect(p.$('.gs-fiche'), 'sa fiche').not.toBeNull();
    presser('Escape');
    presser('d');
    expect(p.$('.gs-fiche .gs-onglets > .tenu')?.textContent, 'de retour à la bande, donner ouvre ce qu’il possède').toBe('Possessions');
  }, 120_000);

  /** La bande `p` reprise, `sac` au sac de son premier membre. */
  const chargee = (p: Page, sac: Record<string, number>): Page => retouchee(p, ({ data: { party: [chef] } }) => {
    poserLInventaire(chef, [...chef.items ?? [], ...Object.entries(sac).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: `${id}-${i}` })))]);
  });
  const sac = (p: Page, k = 0) => (p.gardee()!.party[k].items ?? []).map((i) => i.trappingId);
  const combien = (p: Page, id: string, k = 0) => sac(p, k).filter((x) => x === id).length;

  it('trop chargé : le départ refusé mène à qui déborde, la bande se répartit la charge d’un geste et le dit', () => {
    const p = chargee(enVille(), { marchandises: 60 });
    const chef = p.gardee()!.party[0];
    p.clic(AUX_ORDRES);
    const sortir = p.$('.gs-cite [data-id="sortir"]')!;
    expect([sortir.getAttribute('aria-disabled'), sortir.querySelector('small')!.textContent], 'la carte s’ouvre sur un départ fermé, qui dit pourquoi').toEqual(['true', expect.stringContaining(chef.label)]);
    expect(p.$('.gs-cite [data-alleger][data-entree] span')?.textContent, 'le geste d’Entrée à sa place').toBe(`Alléger ${chef.label}`);
    presser('Enter');
    expect([p.$('.gs-compagnie .gs-panneau h2')?.textContent, p.$('.gs-compagnie .gs-panneau .gs-mesure.passee small')?.textContent], 'son sac, et ce qu’il lui coûte').toEqual([chef.label, expect.stringContaining('Ne peut plus avancer')]);
    const mesures = () => p.tous('.gs-compagnie .gs-compagnon .gs-mesure.passee').length;
    expect(mesures()).toBe(1);
    p.clic('.gs-compagnie [data-jeu*="repartirLaCharge"]');
    expect(combien(p, 'marchandises')).toBeLessThan(60);
    expect(p.$('.gs-compagnie .gs-dit')?.textContent).toMatch(/objets changent de sac/);
  }, 120_000);

  it('des objets identiques tiennent sur une ligne : on en donne un, quelques-uns ou tous, sans perdre sa page ; le suivant du sac se choisit alors', () => {
    const p = chargee(enVille('clan-eshin', 'coureur-nocturne'), { epee: 4, marchandises: 2 });
    const [, second] = p.gardee()!.party;
    p.clic(`${EN_SCENE} .gs-membre`);
    p.clic('.gs-fiche [data-onglet-de-fiche="possessions"]');
    p.clic('.gs-fiche [data-id="possession/epee-0"]');
    const titre = () => p.$('.gs-fiche .gs-panneau h2')!.textContent;
    const nombres = () => p.tous('.gs-fiche [data-id^="combien/"]').map((b) => [b.textContent, b.getAttribute('aria-pressed') === 'true']);
    const avant = combien(p, 'epee', 1);
    expect(nombres()).toEqual([['Un', true], ['2', false], ['3', false], ['Tout', false]]);
    p.clic('.gs-fiche [data-id="donner"]');
    const aLui = `.gs-fiche .gs-corps [data-id^="donner/"][data-jeu*="${second.id}"]`;
    p.clic(aLui);
    expect([combien(p, 'epee'), combien(p, 'epee', 1) - avant, titre(), p.$('.gs-fiche .gs-onglets > .tenu')!.textContent], 'un seul part, la même ligne reste ouverte').toEqual([3, 1, 'Épée', 'Possessions']);
    p.clic('.gs-fiche [data-id="combien/2"]');
    p.clic(aLui);
    expect([combien(p, 'epee'), nombres()], 'deux d’un coup').toEqual([1, []]);
    p.clic(aLui);
    expect(combien(p, 'epee')).toBe(0);
    expect([p.$('.gs-fiche h1')!.textContent, p.$('.gs-fiche .gs-tuile[aria-pressed="true"]')?.dataset.id, p.$(aLui) !== null], 'le suivant de son sac, le don toujours ouvert')
      .toEqual([p.gardee()!.party[0].label, 'possession/marchandises-0', true]);
    p.clic('.gs-fiche [data-id="combien/2"]');
    p.clic('.gs-fiche .gs-panneau footer [data-id="poser"]');
    expect(combien(p, 'marchandises'), 'tous au sol').toBe(0);
  }, 120_000);

  it('poser tout le butin se confirme une fois, sa valeur dite, et laisse ce qu’il porte, tient et mange', () => {
    const p = chargee(enVille(), { epee: 2, marchandises: 3, ration: 1 });
    const portes = p.gardee()!.party[0].items!.filter((i) => i.equipped).map((i) => i.uid);
    p.clic(`${EN_SCENE} .gs-membre`);
    p.clic('.gs-fiche [data-onglet-de-fiche="possessions"]');
    const poser = '.gs-fiche .gs-a-confirmer [data-id="poser-le-butin/tout"]';
    expect(p.$(poser)).toBeNull();
    presser('t');
    expect([p.$(`${poser} b`)!.textContent, p.$(`${poser} small`)!.textContent]).toEqual([expect.stringMatching(/^Poser \d+ objets$/), expect.stringMatching(/^Ils valent .*\d/)]);
    p.clic(poser);
    expect([combien(p, 'marchandises'), combien(p, 'ration') > 0, p.$('.gs-a-confirmer')]).toEqual([0, true, null]);
    expect(p.gardee()!.party[0].items!.map((i) => i.uid)).toEqual(expect.arrayContaining(portes));
  }, 120_000);

  it('au camp, « Prisonniers » s’ouvre dès qu’on en garde, montre le captif et son sort, et rend le camp (MyEdO/game#5215)', () => {
    const vide = enVille(), PLAQUE = `${EN_SCENE} [data-domaine="garder"]`, PAGE = `${EN_SCENE}.gs-domaine`;
    expect(vide.$(PLAQUE)).toBeNull();
    let captif = '';
    const p = retouchee(vide, ({ data }) => {
      const { compagnieDuGroupe: gardien, compagnies } = data;
      const rivale = compagnies.find((c) => c.faction === 'repurgateurs')!;
      const { heros } = [...rivale.reserve].pop()!;
      data.compagnies = compagnies.map((c) => (c === rivale ? { ...c, reserve: c.reserve.slice(0, -1) } : c));
      const { lieu } = compagnies.find((c) => c.id === gardien)!.position!;
      captif = heros.label;
      data.detenus = [{ heros, compagnie: rivale.id, lieu: { lieu }, geole: 'poste', gravite: 'mineur', depuis: data.gameTime, captif: { gardien } }];
    });
    p.clic(PLAQUE);
    expect(p.$(PAGE)?.textContent).toContain(captif);
    p.clic(`${EN_SCENE} [data-commerce-voie*="liberation"]`);
    p.clic(`${EN_SCENE} [data-jeu*="liberation"]:not([aria-disabled])`);
    expect(p.gardee()!.detenus).toEqual([]);
    expect([p.$(PAGE), p.$(PLAQUE)], 'le dernier captif parti, le camp revient').toEqual([null, null]);
    expect(p.$(`${EN_SCENE} [data-ouvrir="compagnie"]`)).not.toBeNull();
  }, 120_000);

  it('à la page de la semaine, le réglage qui laisse un membre suivre seul son plan', () => {
    const p = enVille('bande-de-mordheim', 'coureur-de-ruines');
    presser('r');
    const plan = () => p.$(`${EN_SCENE} [data-semaine-plan]`)!;
    const lu = () => [p.gardee()!.party[0].suitSonPlan, plan().textContent];
    expect(lu()).toEqual([undefined, expect.stringContaining('Suivre son plan')]);
    p.clic(`${EN_SCENE} [data-semaine-plan]`);
    expect(lu()).toEqual([true, expect.stringContaining('Ne plus suivre son plan')]);
    p.clic(`${EN_SCENE} [data-semaine-plan]`);
    expect(lu()).toEqual([false, expect.stringContaining('Suivre son plan')]);
  }, 60_000);

  it('sur la cité, le lieu où se voit une bande offre de la suivre : l’ordre joue la semaine, et la bande rentre (MyEdO/game#7875)', () => {
    const camp = enVille('bande-de-mordheim', 'coureur-de-ruines'), voisin = campEnVue(camp.gardee()!)!.lieux.find((l) => l.gestes.some((g) => g.ordre === 'sortir' && g.refus === null))!.id;
    const p = retouchee(camp, ({ data }) => { data.compagnies = data.compagnies.map((c) => ({ ...c, reserve: c.reserve.slice(0, MEMBRES), ...(c.faction === 'repurgateurs' ? { position: { lieu: voisin } } : {}) })); });
    const proie = mondeEnVue(p.gardee()!)!.compagnies.find((c) => c.faction?.id === 'repurgateurs')!;
    expect(proie.piste).toMatchObject({ refus: null });
    const { compagnieDuGroupe: groupe, tourDeCampagne } = p.gardee()!;
    p.clic(AUX_ORDRES);
    p.clic(`.gs-quartier[data-quartier="${(proie.ou as { lieu: string }).lieu}"]`);
    p.clic(`.gs-cite [data-id="suivre/${proie.id}"]`);
    menerALaScene(p);
    const s = p.gardee()!;
    expect(s.tourDeCampagne!.numero, 'l’ordre donné finit la semaine').toBe(tourDeCampagne!.numero + 1);
    expect(s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'piste' ? [[fait.compagnie.id, fait.suivie.id]] : []))).toEqual([[groupe, proie.id]]);
    const moi = s.compagnies.find((c) => c.id === groupe)!;
    expect(moi.position?.lieu, 'rentrée').toBe(moi.camp);
  }, 240_000);
});
