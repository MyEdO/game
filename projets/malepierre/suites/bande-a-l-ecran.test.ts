// @vitest-environment jsdom
/** Ce que la bande de Malepierre décide à l'écran, joué au clic : ses lieutenants, le plan qu'un membre suit seul, la piste d'une autre
 *  bande. MyEdO/game#7875 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../../src/engine/items';
import { mondeEnVue } from '../../../src/noyau';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import type { Stockage } from '../../../src/lib/stockage';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { AUX_ORDRES, EN_SCENE, pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { demarrer } from '../page';
import { JEU, partie } from '../partie';

const JOUEUR = { ...JEU, id: `${JEU.id}-joueur` };
const ouvrirLaPage = (stockage?: Stockage) => pageDeLaFaction({ demarrer, jeu: JEU, partie }, stockage);
type Page = ReturnType<typeof ouvrirLaPage>;

/** Une bande du clan Eshin, entrée dans la cité dès que son effectif le permet. */
function enVille(): Page {
  const p = ouvrirLaPage();
  p.choisir('clan-eshin');
  p.prendreUnChef();
  while (!p.$('[data-geste="commencer"]:enabled')) p.engager(1);
  p.clic('[data-geste="commencer"]:enabled');
  return p;
}
const presser = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
/** Mène les fenêtres et les batailles du groupe jusqu'à ce que sa scène se montre. */
function menerALaScene(p: Page): void {
  for (let n = 0; n < 200 && !p.$(AUX_ORDRES); n++) {
    if (combatOuvert()) jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
    else p.clic(['.vue .plaque.armee[data-jeu*="jetValider"]', '.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]', ...['jetValider', 'jetLancer', 'fenetreValider', '"attaquer"'].map((v) => `.vue [data-jeu*='${v}']`)]
      .map((sel) => `.joueur-de-campagne ${sel}:enabled`).find((sel) => p.$(sel))!);
  }
  expect(p.$(AUX_ORDRES), 'la scène, et les ordres à donner').not.toBeNull();
}
/** Finit la semaine sans ordre, depuis la carte. */
function finirLaSemaine(p: Page): void {
  presser('o');
  presser('Enter');
  menerALaScene(p);
}

describe('les décisions de la bande à l’écran (MyEdO/game#7875)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('la fiche d’un membre dit son rang, le nomme lieutenant et le lui retire, ou dit pourquoi elle ne le peut ; la page de la bande le dit aussi', () => {
    const p = enVille();
    const [chef, second] = p.gardee()!.party.map((h) => h.id);
    const rangDe = (id: string) => {
      p.clic(`${EN_SCENE} .gs-membre[data-jeu*="${id}"]`);
      p.clic(`${EN_SCENE} [data-onglet-de-fiche="progression"]`);
      const geste = p.$(`${EN_SCENE} [data-id="lieutenant"]`);
      return { rang: p.$(`${EN_SCENE} h1 .gs-insigne`)?.classList[1] ?? null, geste: geste?.querySelector('b')!.textContent ?? null, refus: geste?.getAttribute('aria-disabled') === 'true' ? geste.querySelector('small')!.textContent : null };
    };
    const fermer = () => p.clic(`${EN_SCENE} [data-id="fermer"]`);
    expect(rangDe(chef)).toEqual({ rang: 'chef', geste: null, refus: null });
    fermer();
    expect(rangDe(second)).toEqual({ rang: 'lieutenant', geste: 'Retirer son rang', refus: null });
    p.clic('.joueur-de-campagne [data-id="lieutenant"]');
    expect(p.gardee()!.party[1].patron, 'de nouveau à son chef').toBe(chef);
    fermer();
    expect(rangDe(second)).toEqual({ rang: null, geste: 'Nommer lieutenant', refus: null });
    p.clic('.joueur-de-campagne [data-id="lieutenant"]');
    expect(p.gardee()!.party[1].patron).toBeUndefined();
    fermer();
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    const insignes = (ou: string) => p.tous(`${EN_SCENE} ${ou}`).slice(0, 3).map((e) => e.querySelector('.gs-insigne')?.classList[1]);
    expect(insignes('.gs-compagnon'), 'debout, chacun à son insigne').toEqual(['chef', 'lieutenant', 'lieutenant']);
    expect(p.tous(`${EN_SCENE} [data-nommer]`), 'cinq lieutenants au plus, deux nommés').toHaveLength(3);
    p.clic(`${EN_SCENE} [data-geste="scene"]`);
    expect(insignes('.gs-membre'), 'au pied de la scène aussi').toEqual(['chef', 'lieutenant', 'lieutenant']);
    rangDe(second);
    p.clic('.joueur-de-campagne [data-id="lieutenant"]');
    fermer();
    finirLaSemaine(p);
    expect(rangDe(second), 'la fondation passée').toEqual({ rang: null, geste: 'Nommer lieutenant', refus: expect.stringContaining('pas survécu à assez de batailles') });
  }, 120_000);

  it('la fiche en scène : toute la bande en tête, l’onglet qui tient d’un membre à l’autre, l’arme ouverte et son Test ; un geste à choix se déroule sur place', () => {
    const p = enVille();
    p.clic(`${EN_SCENE} .gs-membre`);
    const nom = () => p.$('.gs-fiche h1')!.textContent;
    const lu = () => p.tous('.gs-file > button').findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    const onglet = () => p.$('.gs-fiche .gs-onglets > .tenu')!.textContent;
    expect([p.tous('.gs-file > button').length, lu(), onglet()]).toEqual([p.gardee()!.party.length, 0, 'Combat']);
    const [score, ...parts] = p.tous('.gs-fiche .gs-corps > .gs-scores > span').map((e) => Number.parseInt(e.textContent!.replace('−', '-'), 10)).reverse();
    expect([p.$('.gs-fiche .gs-tuile[aria-pressed="true"] > span + span')!.textContent, parts.reduce((a, b) => a + b, 0)], 'le Test de l’arme, part après part').toEqual([`${score}Test`, score]);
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

  it('la page de la bande : ce que vaut et porte celui que l’on choisit, où il se tient au départ d’une bataille ; il se renvoie en deux temps, et sa fiche y ramène', () => {
    const p = enVille();
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    const second = p.gardee()!.party[1].id;
    p.clic(`.gs-compagnie [data-membre-en-scene="${second}"]`);
    p.clic('.gs-compagnie [data-id="rang/derriere"]');
    expect([p.$('.gs-compagnie h1')!.textContent, p.gardee()!.party[1].rangDeCombat, p.tous('.gs-compagnie .gs-panneau .gs-scores > span').length]).toEqual(['Le clan Eshin', 'derriere', 6]);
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
  const chargee = (p: Page, sac: Record<string, number>): Page => {
    const save = lireLaSauvegarde(p.stockage, JOUEUR, AUTO_SLOT)!;
    const [chef] = save.data.party;
    chef.items = [...chef.items ?? [], ...Object.entries(sac).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: `${id}-${i}` })))];
    const stockage = stockageEnMemoire();
    ecrireLaSauvegarde(stockage, JOUEUR, AUTO_SLOT, save);
    return ouvrirLaPage(stockage);
  };
  const sac = (p: Page, k = 0) => (p.gardee()!.party[k].items ?? []).map((i) => i.trappingId);
  const combien = (p: Page, id: string, k = 0) => sac(p, k).filter((x) => x === id).length;

  it('trop chargé : le départ refusé mène à qui déborde, la bande se répartit la charge d’un geste et le dit', () => {
    const p = chargee(enVille(), { marchandises: 60 });
    const chef = p.gardee()!.party[0];
    presser('o');
    const versLaBande = '.carte-du-tour [data-alleger]';
    for (const lieu of p.tous('.carte-du-tour .lieux .lieu[data-lieu] .prise')) {
      if (!p.$(versLaBande)) lieu.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    expect(p.$(versLaBande)?.textContent, 'le geste de la carte, à la place du départ fermé').toBe(`Alléger ${chef.label}`);
    p.clic(versLaBande);
    expect([p.$('.gs-compagnie .gs-panneau h2')?.textContent, p.$('.gs-compagnie .gs-panneau .gs-mesure.passee small')?.textContent], 'son sac, et ce qu’il lui coûte').toEqual([chef.label, expect.stringContaining('Ne peut plus avancer')]);
    const mesures = () => p.tous('.gs-compagnie .gs-compagnon .gs-mesure.passee').length;
    expect(mesures()).toBe(1);
    p.clic('.gs-compagnie [data-jeu*="repartirLaCharge"]');
    expect(combien(p, 'marchandises')).toBeLessThan(60);
    expect(p.$('.gs-compagnie .gs-dit')?.textContent).toMatch(/objets changent de sac/);
  }, 120_000);

  it('des objets identiques tiennent sur une ligne : on en donne un, quelques-uns ou tous, sans perdre sa page ; le suivant du sac se choisit alors', () => {
    const p = chargee(enVille(), { epee: 4, marchandises: 2 });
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

  it('à la fiche d’un membre, à côté de « Suivre le plan », le réglage qui le lui laisse suivre seul', () => {
    const p = ouvrirLaPage();
    p.choisir('bande-de-mordheim');
    p.prendreUnChef();
    p.clic('.membre.chef .nom-du-membre');
    p.clic('.joueur-de-campagne [data-k="section/parcours"]');
    const plaques = () => p.tous('.joueur-de-campagne .gestes-du-parcours button').map((b) => b.textContent!.replace(/\u00a0/g, ' ')).filter((x) => x.includes('plan'));
    const regler = () => p.clic('.joueur-de-campagne .gestes-du-parcours [data-jeu*="fixerLaProgression"]:enabled');
    expect([p.gardee()!.party[0].suitSonPlan, plaques()]).toEqual([undefined, ['Suivre le plan', 'Suit son plan seul : non']]);
    regler();
    expect([p.gardee()!.party[0].suitSonPlan, plaques()[1]]).toEqual([true, 'Suit son plan seul : oui']);
    regler();
    expect([p.gardee()!.party[0].suitSonPlan, plaques()[1]]).toEqual([false, 'Suit son plan seul : non']);
  }, 60_000);

  it('sur la carte, le panneau d’une bande en vue met la bande du groupe sur sa piste ; l’ordre donné se montre, et se retire du même geste', () => {
    const p = enVille();
    const suivie = () => mondeEnVue(p.gardee()!)!.compagnies.find((c) => c.piste);
    for (let n = 0; n < 6 && !suivie(); n++) {
      finirLaSemaine(p);
    }
    const proie = suivie()!;
    expect(proie.piste).toMatchObject({ refus: null, donne: false });
    const { groupe, tour } = (({ compagnieDuGroupe, tourDeCampagne }) => ({ groupe: compagnieDuGroupe, tour: tourDeCampagne!.numero }))(p.gardee()!);
    const surSaPiste = (page: Page) => {
      presser('o');
      page.$(`.carte-du-tour [data-compagnie="${proie.id}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return page.$('.carte-du-tour .fiche-de-la-carte [data-jeu*="ordonner"]');
    };
    const save = p.stockage.getItem(p.cle)!;
    const geste = surSaPiste(p);
    expect(geste?.textContent).toBe('Suivre sa piste');
    p.cliquer(geste);
    menerALaScene(p);
    const s = p.gardee()!;
    expect(s.tourDeCampagne!.numero, 'l’ordre donné finit la semaine').toBe(tour + 1);
    expect(s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'piste' ? [[fait.compagnie.id, fait.suivie.id]] : []))).toEqual([[groupe, proie.id]]);

    const stockage = stockageEnMemoire();
    stockage.setItem(p.cle, save);
    const o = partie.recharger(lireLaSauvegarde(stockage, JOUEUR, AUTO_SLOT)!);
    o.partie.envoyer({ type: proie.piste!.geste.verbe, args: proie.piste!.geste.args } as never);
    ecrireLaSauvegarde(stockage, JOUEUR, AUTO_SLOT, partie.sauver(o, '2026-01-01T00:00:00.000Z'));
    o.partie.fermer();
    const relue = ouvrirLaPage(stockage);
    const donne = surSaPiste(relue);
    expect([donne?.textContent, relue.$('.carte-du-tour .cartouche .etiquette')?.textContent]).toEqual(['Ne plus suivre sa piste', `Suivre sa piste · ${proie.nom}`]);
    relue.cliquer(donne);
    expect([relue.gardee()!.tourDeCampagne!.numero, relue.gardee()!.tourDeCampagne!.ordres[groupe], relue.$('.carte-du-tour .fiche-de-la-carte [data-jeu*="ordonner"]')?.textContent])
      .toEqual([tour, { verbe: 'tenir' }, 'Suivre sa piste']);
  }, 240_000);
});
