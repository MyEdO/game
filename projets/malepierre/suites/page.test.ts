// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { brouillonDeLaPartie, gesteDuRepos, totalDesBourses, toBrass, type Jeu as Partie } from '../../../src/noyau';
import type { Stockage } from '../../../src/lib/stockage';
import type { Jeu } from '../../../src/hote/elements';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { brouillonMene, garder, leverLeMembre, ouvrir, reprendre } from '../partie';
import { demarrer } from '../page';

const DATE = '2026-01-01T00:00:00.000Z';

/** Un stockage en mémoire, comme celui du navigateur. */
function stockageEnMemoire(): Stockage {
  const cles = new Map<string, string>();
  return { getItem: (k) => cles.get(k) ?? null, setItem: (k, v) => void cles.set(k, v), removeItem: (k) => void cles.delete(k) };
}

/** La page démarrée sous un conteneur du document, sur `stockage`, et ses gestes au clic. */
function page(stockage: Stockage) {
  const racine = document.createElement('main');
  document.body.replaceChildren(racine);
  demarrer(racine, stockage);
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
  /** Clique `cible`, puis exige qu'aucun refus ne s'affiche. */
  const cliquer = (cible: HTMLElement | null) => {
    expect(cible, 'élément rendu').toBeTruthy();
    cible!.click();
    expect($('.refus')?.textContent ?? null, 'un refus s’affiche').toBeNull();
  };
  const geste = (k: string) => cliquer($(`[data-geste="${k}"]`));
  /** Les éléments rendus qui jouent un jeu que vérifie `quoi`. */
  const jouant = (quoi: (jeu: Jeu) => boolean) => [...racine.querySelectorAll<HTMLElement>('.vue [data-jeu]')].filter((e) => quoi(JSON.parse(e.dataset.jeu!) as Jeu));
  /** Les fenêtres menées par leur plaque armée jusqu'à ce qu'aucune ne tienne la main. */
  const mener = () => {
    for (let n = 0; n < 40; n++) {
      const armee = $('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee');
      if (!armee) return;
      cliquer(armee);
    }
    throw new Error('une fenêtre tient toujours la main');
  };
  /** La partie telle que la page la garde : sauvegardée par son geste, puis reprise du stockage. */
  const gardee = (): Partie => {
    geste('sauvegarder');
    const o = reprendre(stockage)!;
    const etat = o.partie.etat();
    o.partie.fermer();
    return etat;
  };
  return { racine, $, cliquer, geste, jouant, mener, gardee };
}

/** Une partie de `membres` membres levés par la façade, gardée dans un stockage neuf. */
function stockageDUneBande(graine: number, membres: number): Stockage {
  const o: PartieDeLHote = ouvrir(graine);
  for (let i = 0; i < membres; i++) leverLeMembre(o, brouillonMene(brouillonDeLaPartie(graine, o.brouillons++)));
  const stockage = stockageEnMemoire();
  expect(garder(o, stockage, DATE)).toBe(true);
  o.partie.fermer();
  return stockage;
}

describe('la page du projet malepierre jouée au clic (#5205)', () => {
  it('la bande se crée par la création générique, chef puis membres à gages liés à lui ; un membre ouvre sa fiche', () => {
    const p = page(stockageEnMemoire());
    const corps = () => [...p.racine.querySelectorAll<HTMLElement>('[data-zone="creation.corps"] > [data-element]')];
    const libre = (b: HTMLElement) => !b.hasAttribute('disabled') && b.getAttribute('aria-pressed') !== 'true';
    const valeurs = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('button[data-jeu]')];
    const choix = () => corps().filter((c) => c.dataset.element === 'choix' || c.dataset.element === 'liste');
    const suivante = () => p.$('[data-zone="creation.gestes"] [data-id="suivante"]');
    const aTrancher = () => {
      const ouvert = choix().find((c) => !valeurs(c).some((b) => b.getAttribute('aria-pressed') === 'true'));
      return ouvert ? valeurs(ouvert).find(libre) ?? null : corps().find((c) => c.dataset.element === 'bouton' && libre(c)) ?? null;
    };
    for (let membre = 0; membre < 5; membre++) {
      p.cliquer(p.$('.tete [data-jeu]'));
      for (let page = 0; page < 12 && suivante(); page++) {
        for (const id of ['tirage', 'defaut', 'bourse', 'nom', 'physique']) {
          const tirage = corps().find((c) => c.dataset.element === 'bouton' && c.dataset.id === id && !c.hasAttribute('disabled'));
          if (tirage) p.cliquer(tirage);
        }
        for (let n = 0; n < 40 && suivante()!.hasAttribute('disabled'); n++) p.cliquer(aTrancher());
        p.cliquer(suivante());
      }
      p.cliquer(p.$('[data-zone="creation.gestes"] [data-id="engager"]:not([disabled])'));
    }
    const [chef, ...membres] = p.gardee().party;
    expect(membres).toHaveLength(4);
    expect([chef!.gages, chef!.patron], 'le chef, ni à gages ni lié').toEqual([undefined, undefined]);
    for (const h of membres) expect([!!h.gages, h.patron], `${h.label}, à gages et lié au chef`).toEqual([true, chef!.id]);
    expect([...p.racine.querySelectorAll('[data-zone="journal.lignes"] [data-element="ligne"]')].length, 'le journal écrit la levée').toBeGreaterThan(0);

    p.cliquer(p.$('[data-onglet="bande"]'));
    expect([...p.racine.querySelectorAll<HTMLElement>('.membre')].map((m) => m.dataset.id)).toEqual([chef!.id, ...membres.map((h) => h.id)]);
    p.cliquer(p.$(`.membre[data-id="${membres[0]!.id}"]`));
    expect(p.$('[data-zone="fiche.porteur"]')?.textContent).toContain(membres[0]!.label);
  }, 60_000);

  it('la bataille contre une bande adverse levée se rejoue, se solde et renvoie ses morts ; puis une nuit', () => {
    const stockage = stockageDUneBande(11, 5);
    const p = page(stockage);
    p.geste('recharger');
    const avant = p.gardee();
    p.geste('bataille');
    const combat = p.$('.combat')!;
    expect(combat.hidden, 'le rejeu posé').toBe(false);
    expect(combat.querySelectorAll('.pion').length, 'les deux bandes sur le plateau').toBeGreaterThanOrEqual(avant.party.length + 1);
    p.cliquer(combat.querySelector<HTMLElement>('[data-v="0"]'));
    p.cliquer(combat.querySelector<HTMLElement>('#combat-fin'));
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
    const apres = p.gardee();
    expect(apres.party.filter((h) => h.dead), 'un mort reste au groupe').toEqual([]);
    const xp = (etat: Partie, id: string) => etat.party.find((h) => h.id === id)?.xp ?? 0;
    expect(apres.party.map((h) => xp(apres, h.id) > xp(avant, h.id)), 'le solde de la bataille aux survivants').toEqual(apres.party.map(() => true));

    p.geste('dormir');
    expect(p.$('[data-zone="fenetre.gestes"]'), 'la fenêtre du repos').toBeTruthy();
    const refus = gesteDuRepos(p.gardee()).refus;
    expect(refus, 'le repos ouvert se refuse').not.toBeNull();
    expect([p.$('[data-geste="dormir"]')!.hasAttribute('disabled'), p.$('[data-geste="dormir"]')!.dataset.bulle], 'Dormir fermé avec son refus').toEqual([true, refus]);
    p.mener();
    const nuit = p.gardee();
    expect(nuit.lastNightDay, 'la nuit dormie').toBe(Math.floor(nuit.gameTime / (24 * 60)));
  }, 60_000);

  it('au bourg la bande vend, passe l’interlude jusqu’à sa clôture, se sauvegarde et se recharge égale, puis livre la bataille suivante', () => {
    const stockage = stockageDUneBande(12, 5);
    const p = page(stockage);
    p.geste('recharger');
    p.geste('bourg');
    p.cliquer(p.jouant((j) => 'suite' in j && j.suite.some((a) => a.type === 'jouerAction' && a.args[1] === 'commercer'))[0] ?? null);
    const bourse = () => toBrass(totalDesBourses(p.gardee().party));
    const avant = bourse();
    p.cliquer(p.jouant((j) => 'type' in j && j.type === 'fenetreChoisir' && j.args[1] === 'ajouterALaVente')[0] ?? null);
    p.cliquer(p.$('.vue [data-element="bouton"][data-id="vendre"]'));
    expect(bourse(), 'la vente paie la bande').toBeGreaterThan(avant);
    p.cliquer(p.jouant((j) => 'type' in j && j.type === 'fenetreFermer' && j.args[0] === 'marchand')[0] ?? null);

    p.geste('interlude');
    expect(p.gardee().interlude, 'l’interlude ouvert').not.toBeNull();
    p.mener();
    expect(p.gardee().interlude, 'l’interlude clos').toBeNull();

    p.geste('sauvegarder');
    const s = p.gardee();
    p.geste('recharger');
    const r = p.gardee();
    expect([r.party, r.compagnies, r.gameTime], 'la partie rechargée égale').toEqual([s.party, s.compagnies, s.gameTime]);

    p.geste('bataille');
    expect(p.$('.combat')!.hidden, 'la bataille suivante rejouée').toBe(false);
    p.cliquer(p.$('.combat [data-v="0"]'));
    p.cliquer(p.$('#combat-fin'));
  }, 60_000);
});
