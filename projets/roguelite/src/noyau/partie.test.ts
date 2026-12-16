import { describe, expect, it } from 'vitest';
import { JEU_DU_ROGUELITE } from './partie';
import { ouvrirLeBancDesRegles } from '../../recette/noyau.testkit';
import { nouvellePartie, type PartieDuRoguelite } from '../jeu';
import { coeurDeLaPartie, entreeDe } from '../../../../src/noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';

describe('le cœur de règles d’une partie neuve du roguelite', () => {
  it('s’ouvre sous le cœur que le joueur choisit, celui de la composition sans choix (5e) ; le combat jetable suit le catalogue qu’on lui donne', () => {
    expect(JEU_DU_ROGUELITE.composition.coeur).toBe('5e');
    for (const [choix, attendu] of [[undefined, '5e'], ['4e', '4e'], ['5e', '5e']] as const) {
      const e = nouvellePartie(3, choix);
      expect(coeurDeLaPartie(e.etat.catalogue), String(choix)).toBe(attendu);
      const banc = ouvrirLeBancDesRegles(e.etat.catalogue);
      expect(banc.etat().catalogue, String(choix)).toBe(e.etat.catalogue);
      banc.fermer();
      e.session.partie.fermer();
    }
  });

  it('refuse un cœur que le schéma ne connaît pas', () => {
    expect(() => nouvellePartie(3, '6e' as never)).toThrow(/cœur de règles non conforme/);
  });
});

describe('la composition du roguelite', () => {
  const { nains, halflings } = JEU_DU_ROGUELITE.composition.modifications.species;

  it('joue sous ses règles optionnelles, dont l’incantation VDM ; un écart de règle compose un autre catalogue, qui garde ses modifications', () => {
    const cat = composerLeJeu(JEU_DU_ROGUELITE.composition);
    expect(cat.composition.regles).toMatchObject({ 'magie-vdm-incantation': true });
    const ecart = composerLeJeu({ ...JEU_DU_ROGUELITE.composition, regles: { ...JEU_DU_ROGUELITE.composition.regles, 'magie-vdm-incantation': false } });
    expect(ecart).not.toBe(cat);
    const banc = ouvrirLeBancDesRegles(ecart);
    expect(banc.etat().catalogue.composition.regles).toMatchObject({ 'magie-vdm-incantation': false });
    expect(entreeDe('species', 'nains', banc.etat().catalogue)?.label).toBe(nains.label);
    banc.fermer();
  });

  it('présente l’espèce d’un héros sous le libellé de la composition de sa partie, et la suit quand elle change', () => {
    const avecUnHalfling = (graine: number): PartieDuRoguelite => (nouvellePartie(graine).roster.some((h) => h.c.species === 'halflings') || graine > 40 ? nouvellePartie(graine) : avecUnHalfling(graine + 1));
    const e = avecUnHalfling(3);
    const halfling = e.roster.find((h) => h.c.species === 'halflings')!;
    expect(halfling.espece).toBe(halflings.label);
    e.session.partie.recomposer(composerLeJeu({ ...e.etat.catalogue.composition, modifications: { species: { halflings: { label: 'Halfling du Moot' } } } }));
    expect(e.heros(halfling.c.id)!.espece).toBe('Halfling du Moot');
  });
});
