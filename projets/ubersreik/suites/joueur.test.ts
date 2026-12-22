// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { joueurDeCampagne } from '../../../hotes/pions/joueurDeCampagne';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { partieJoueurA, verifierLaPartieJoueur, verifierLeVoyage } from '../../../hotes/pions/joueurDeCampagne.testkit';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { newDraft, withCareer, withSpecies } from '../../../src/noyau/creation/brouillon';
import { brouillonAuxJets } from '../../../src/noyau/creation/remplir.testkit';
import { contenu } from '../contenu';
import { demarrer } from '../page';
import { partie } from '../partie';

verifierLaPartieJoueur(demarrer, 'ubersreik', 'Roche Noire');
verifierLeVoyage(demarrer, 'Roche Noire', 'Le Bastion');

describe('La fenêtre d’une compagnie de l’IA à la partie joueur', () => {
  poserLEcranDeJsdom();
  it('le dé de mutation d’une recrue de l’IA se joue à la suite du geste du joueur, dont la fiche s’ouvre (MyEdO/game#7392)', () => {
    let ouverte: PartieAuGroupe;
    const campagne = { ...partie, ouvrir: (...entrees: Parameters<typeof partie.ouvrir>) => (ouverte = partie.ouvrir(...entrees)) };
    const section = document.createElement('section');
    document.body.append(section);
    const clic = (sel: string) => section.querySelector<HTMLElement>(sel)!.click();
    const depart = campagne.ouvrir(1).partie.etat().worldMap!.places.find((l) => l.label === 'Roche Noire')!;
    ouverte!.partie.fermer();
    joueurDeCampagne(campagne, contenu, null, () => {})(section, depart.id, depart.label, () => {});
    clic('[data-jeu*="recruterLeHeros"]:enabled');
    clic('[data-geste=commencer]:enabled');
    const etat = () => ouverte.partie.etat();
    const cat = etat().catalogue;
    const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, cat), 'humains-reiklander'), 'magus-du-culte-de-tzeentch'), 'presentation', cat);
    etat().recruterLeHeros({ brouillon, id: 'mutant' }, etat().compagnies.find((c) => c.id !== etat().compagnieDuGroupe)!.id);
    expect(etat().pendingCascade?.participants.map((e) => [e.kind, e.actorId]), 'le dé de la recrue attend').toEqual([['mutationDeCarriere', 'mutant']]);
    clic('[data-jeu*="fiche"]:enabled');
    expect(etat().pendingCascade, 'jouée sans le joueur').toBeNull();
    expect(section.querySelector('[data-piece="sections-du-heros"]'), 'la fiche demandée').not.toBeNull();
    ouverte!.partie.fermer();
    section.remove();
  }, 120000);
});

describe('La promenade de la partie joueur', () => {
  poserLEcranDeJsdom();
  it('à l’écran du lieu, le groupe parti peut parcourir la ville à pied (#7142)', () => {
    const { page, clic } = partieJoueurA(demarrer, 'Roche Noire');
    expect(page.querySelector('[data-parcourir]'), 'fermée tant que le groupe se compose').toBeNull();
    clic('[data-jeu*="recruterLeHeros"]:enabled');
    clic('[data-geste=commencer]:enabled');
    expect(page.querySelector('.lieu-ouvert [data-parcourir]')).not.toBeNull();
    page.remove();
  }, 60000);
});
