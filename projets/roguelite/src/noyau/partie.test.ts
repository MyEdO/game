import { describe, expect, it } from 'vitest';
import { JEU_DU_ROGUELITE, poserLesReglesDuRoguelite } from './partie';
import { ouvrirLeBancDesRegles } from '../../recette/noyau.testkit';
import { nouvellePartie, type PartieDuRoguelite } from '../jeu';
import { entreeDe } from '../../../../src/noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';

describe('les règles optionnelles du roguelite', () => {
  it('une partie ouverte par ouvrirEnAuto joue sous les règles de la composition du roguelite posées au démarrage, dont l’incantation VDM', () => {
    poserLesReglesDuRoguelite();
    const partie = ouvrirLeBancDesRegles();
    expect(JEU_DU_ROGUELITE.composition.regles).toMatchObject({ 'magie-vdm-incantation': true });
    expect(partie.etat().catalogue.composition.regles).toEqual(JEU_DU_ROGUELITE.composition.regles);
    partie.fermer();
  });

  it('un écart posé vaut pour la partie qui s’ouvre ensuite', () => {
    poserLesReglesDuRoguelite({ 'magie-vdm-incantation': false });
    const partie = ouvrirLeBancDesRegles();
    expect(partie.etat().catalogue.composition.regles).toMatchObject({ 'magie-vdm-incantation': false, 'creation-5e': true });
    partie.fermer();
    poserLesReglesDuRoguelite();
  });
});

describe('la composition du roguelite', () => {
  const { nains, halflings } = JEU_DU_ROGUELITE.composition.modifications.species;

  it('rend un seul catalogue aux bancs et à la partie ; un écart de règle en compose un autre, qui garde ses modifications', () => {
    poserLesReglesDuRoguelite();
    const a = ouvrirLeBancDesRegles();
    const b = ouvrirLeBancDesRegles();
    const e = nouvellePartie(3);
    expect(b.etat().catalogue).toBe(a.etat().catalogue);
    expect(e.etat.catalogue).toBe(a.etat().catalogue);
    poserLesReglesDuRoguelite({ 'magie-vdm-incantation': false });
    const ecart = ouvrirLeBancDesRegles();
    expect(ecart.etat().catalogue).not.toBe(a.etat().catalogue);
    expect(entreeDe('species', 'nains', ecart.etat().catalogue)?.label).toBe(nains.label);
    for (const p of [a, b, ecart]) p.fermer();
    poserLesReglesDuRoguelite();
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
