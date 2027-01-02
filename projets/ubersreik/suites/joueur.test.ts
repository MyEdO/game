// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { joueurDeCampagne } from '../../../hotes/pions/joueurDeCampagne';
import { pageDeCampagne } from '../../../hotes/pions/pageDeCampagne';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import {
  EN_SCENE,
  partieJoueurA,
  recruterUnPretire,
  verifierLaPartieJoueur,
  verifierLEcranTitre,
  verifierLeVoyage,
} from '../../../hotes/pions/joueurDeCampagne.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { flowFromEffects } from '../../../src/noyau/index';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { newDraft, withCareer, withSpecies } from '../../../src/noyau/creation/tiragesDuBrouillon';
import { brouillonAuxJets } from '../../../src/noyau/creation/remplir.testkit';
import { contenu } from '../contenu';
import { demarrer } from '../page';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { partie } from '../partie';
import { enPetit, guerreOuverte } from './guerreOuverte.testkit';

beforeAll(() => history.replaceState(null, '', '?jeu'));
afterAll(() => history.replaceState(null, '', location.pathname));

verifierLaPartieJoueur({ demarrer, partie }, 'ubersreik', 'Roche Noire');
verifierLEcranTitre({ demarrer, partie }, 'La Marktplatz');

describe('La ville en guerre ouverte', () => {
  let paix: () => void;
  beforeAll(() => { paix = guerreOuverte(); });
  afterAll(() => paix());
  const page = pageDeCampagne({ partie: enPetit, joueur: contenu, titre: 'Ubersreik', depart: 'marktplatz', adresse: import.meta.url, enScene: {} });
  verifierLeVoyage({ demarrer: page, partie: enPetit }, 'Le Bastion', 'Wurfel');
});

describe('La fenêtre d’une compagnie de l’IA à la partie joueur', () => {
  poserLEcranDeJsdom();
  it('le dé de mutation d’une recrue de l’IA se joue à la suite du geste du joueur, dont la fiche s’ouvre (MyEdO/game#7392)', () => {
    let ouverte: PartieAuGroupe;
    const campagne = { ...partie, ouvrir: (...entrees: Parameters<typeof partie.ouvrir>) => (ouverte = ouvrirAuDepartRetenu(partie)(...entrees)) };
    const section = document.createElement('section');
    document.body.append(section);
    const clic = (sel: string) => section.querySelector<HTMLElement>(sel)!.click();
    const depart = campagne.ouvrir(1).partie.etat().worldMap!.places.find((l) => l.label === 'Roche Noire')!;
    ouverte!.partie.fermer();
    joueurDeCampagne(campagne, contenu, null, () => {}, () => 1, [], VIE_DE_LA_PAGE).depuisLaCarte(section, depart.id, depart.label, () => {});
    recruterUnPretire(section);
    clic('[data-geste=commencer]:enabled');
    const etat = () => ouverte.partie.etat();
    const cat = etat().catalogue;
    const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, cat), 'humains-reiklander'), 'magus-du-culte-de-tzeentch'), 'presentation', cat);
    etat().recruterLeHeros({ brouillon, id: 'mutant' }, etat().compagnies.find((c) => c.id !== etat().compagnieDuGroupe)!.id);
    expect(etat().pendingCascade?.participants.map((e) => [e.kind, e.actorId]), 'le dé de la recrue attend').toEqual([['mutationDeCarriere', 'mutant']]);
    clic('[data-jeu*="fiche"]:enabled');
    expect(etat().pendingCascade, 'jouée sans le joueur').toBeNull();
    expect(section.querySelector('.gs-fiche'), 'la fiche demandée').not.toBeNull();
    ouverte!.partie.fermer();
    section.remove();
  }, 120000);
});

describe('La promenade de la partie joueur', () => {
  poserLEcranDeJsdom();
  it('à l’écran du lieu, le groupe parti peut parcourir la ville à pied (#7142)', () => {
    const { page, clic } = partieJoueurA({ demarrer, partie }, 'Roche Noire');
    expect(page.querySelector('[data-parcourir]'), 'fermée tant que le groupe se compose').toBeNull();
    recruterUnPretire(page);
    clic('[data-geste=commencer]:enabled');
    expect(page.querySelector(`${EN_SCENE} [data-parcourir]`)).not.toBeNull();
    page.remove();
  }, 60000);
});

describe('Le groupe tombé hors combat, à la partie joueur', () => {
  poserLEcranDeJsdom();
  const cle = 'wfrp4.save.ubersreik-joueur.auto';

  /** Le groupe d'une recrue à Roche Noire, sauvé, puis frappé des `ops`, le Point de Destin d'un mort en suspens dépensé, son premier tour joué. */
  function tourDuGroupeFrappe(ops: GameOp[]) {
    let ouverte: PartieAuGroupe;
    const campagne = { ...partie, ouvrir: (...entrees: Parameters<typeof partie.ouvrir>) => (ouverte = ouvrirAuDepartRetenu(partie)(...entrees)) };
    const stockage = stockageEnMemoire();
    const section = document.createElement('section');
    document.body.append(section);
    const $ = (sel: string) => section.querySelector<HTMLElement>(sel);
    const depart = campagne.ouvrir(1).partie.etat().worldMap!.places.find((l) => l.label === 'Roche Noire')!;
    ouverte!.partie.fermer();
    const retour = vi.fn();
    joueurDeCampagne(campagne, contenu, stockage, () => {}, () => 1, [], VIE_DE_LA_PAGE).depuisLaCarte(section, depart.id, depart.label, retour);
    recruterUnPretire(section);
    $('[data-geste=commencer]:enabled')!.click();
    const avant = stockage.getItem(cle);
    expect(avant, 'témoin : le groupe sauvé').toBeTruthy();
    // Hors de l'écran du lieu, qui tient la main.
    ouverte!.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
    ouverte!.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops }]) });
    ouverte!.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    $('[data-tour]:enabled')!.click();
    const survivre = $('.vue [data-id*="survivre"]:enabled');
    if (survivre) {
      survivre.click();
      $('[data-tour]:enabled')!.click();
    }
    for (let i = 0; i < 20 && ouverte!.partie.etat().pendingCascade; i++) ($('.vue [data-jeu*="jetValider"]:enabled') ?? $('.vue [data-jeu*="jetLancer"]:enabled'))!.click();
    return { section, $, stockage, retour, avant, etat: () => ouverte!.partie.etat() };
  }

  it('mort, la bannière « Le groupe a péri » tient la page ; « Retour au menu » quitte la partie joueur, dont la sauvegarde reste celle d’avant la mort (MyEdO/game#7404)', () => {
    const { section, $, stockage, retour, avant, etat } = tourDuGroupeFrappe([{ op: 'gainResource', resource: 'fate', amount: -10 }, { op: 'kill' }]);
    expect(etat().partyWiped, 'témoin : le groupe anéanti').toBe(true);
    const banniere = $('.vue [data-jeu*="aneantissement"]:enabled');
    expect(banniere?.textContent).toContain('Retour au menu');
    expect(section.querySelector('.vue')!.textContent).toContain('Le groupe a péri');
    expect(retour).not.toHaveBeenCalled();
    banniere!.click();
    expect(retour, 'la partie joueur quittée').toHaveBeenCalledTimes(1);
    expect(stockage.getItem(cle), 'la sauvegarde d’avant la mort').toBe(avant);
    section.remove();
  }, 120000);

  it('sauvé par son Destin, il se réveille à l’aube et le tour suivant s’offre (LDB 17 l.31 ; MyEdO/game#7743)', () => {
    const { section, $, etat } = tourDuGroupeFrappe([{ op: 'kill' }]);
    expect([etat().partyWiped, etat().tourDeCampagne!.numero, etat().party.map((h) => h.conditions.some((c) => c.id === 'inconscient'))]).toEqual([false, 2, [false]]);
    $('[data-bilan-lu]')!.click();
    expect($(`${EN_SCENE} [data-tour]`)).not.toBeNull();
    section.remove();
  }, 120000);
});
