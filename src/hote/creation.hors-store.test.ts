/**
 * LA CRÉATION COMPOSÉE PAR L'HÔTE (#4574) : le noyau publie chaque rubrique en données (`rubriquesDeLaPage`), l'hôte
 * en compose les libellés, les résultats et les valeurs (`zonesDeLaCreation`).
 */
import { describe, expect, it } from 'vitest';
import { zonesDeLaCreation } from './creation';
import { etatInitialDuJeu, type PageDeCreation } from '../noyau/index';
import {
  newDraft,
  rollDraftCareer,
  rollDraftChars,
  rollDraftSpecies,
  rollDraftWealth,
  tirerLaVariante,
  withCareer,
  withCareerTalent,
  withSpecies,
  xpTotal,
  type CreatorDraft,
} from '../noyau/creation/brouillon';
import type { Bouton, Choix, Element, Jet, Puce } from './elements';

const corps = (d: CreatorDraft, page: PageDeCreation): Element[] => zonesDeLaCreation(etatInitialDuJeu(), { brouillon: d, page })['creation.corps'];
const de = <T extends Element>(d: CreatorDraft, page: PageDeCreation, id: string): T => {
  const e = corps(d, page).find((x) => x.id === id);
  if (!e) throw new Error(`aucun élément ${id} : ${corps(d, page).map((x) => x.id).join(', ')}`);
  return e as T;
};
const humain = (graine = 1) => withSpecies(newDraft(graine), 'humains-reiklander');
const soldat = (graine = 7) => withCareer(humain(graine), 'soldat');

describe('l’hôte compose la création depuis ses données', () => {
  it('un tirage dit son dé et ses PX, son jet tombé le résultat, et la page son gain signé', () => {
    expect(de<Bouton>(newDraft(1), 'species', 'tirage').libelle).toBe('Race au 1d100 (+20 PX)');
    const tire = rollDraftSpecies(newDraft(1));
    const jet = de<Jet>(tire, 'species', 'tirage');
    expect([jet.libelle, jet.resultat]).toEqual(['Race au 1d100', String(tire.speciesRoll!.roll)]);
    expect(de<Puce>(tire, 'species', 'px')).toMatchObject({ libelle: 'PX de création', valeur: '+20 PX' });
    expect(de<Bouton>(humain(), 'skills.talents', 'tirage').libelle).toBe('Tirer 3 Talents au 1d100');
  });

  it('la relance de carrière : deux jets de plus pour leurs PX, puis « Relancer » sans gain', () => {
    const un = rollDraftCareer(humain());
    expect(de<Bouton>(humain(), 'career', 'tirage').libelle).toBe('Carrière au 1d100 (+50 PX)');
    expect(de<Bouton>(un, 'career', 'relance').libelle).toBe('Deux jets de plus (+25 PX)');
    const trois = rollDraftCareer(un);
    expect(de<Bouton>(trois, 'career', 'relance').libelle).toBe('Relancer');
    expect(de<Jet>(trois, 'career', 'tirage').resultat).toBe(trois.careerRolls.map((r) => r.roll).join(' · '));
  });

  it('le résultat d’un jet de carrière dit son second lancer', () => {
    for (let graine = 1; graine < 5000; graine++) {
      const d = rollDraftCareer(humain(graine));
      if (d.careerRolls[0].id !== 'soldat') continue;
      expect(de<Bouton>(d, 'career', 'variante/0').libelle).toBe('Second lancer : Soldat');
      const second = tirerLaVariante(d, 0);
      const [r] = second.careerRolls;
      expect(de<Jet>(second, 'career', 'tirage').resultat).toBe(`${r.roll} → ${r.second!.roll}`);
      return;
    }
    throw new Error('aucune graine');
  });

  it('la bourse : son montant écrit, ses faces au détail', () => {
    const bourse = de<Jet>(rollDraftWealth(soldat()), 'trappings', 'bourse');
    expect([bourse.libelle, bourse.resultat, bourse.detail]).toEqual(['Bourse', '8/–', '8']);
  });

  it('les options : la méthode et son gain, le palier signé, le compteur nu', () => {
    const libelles = (d: CreatorDraft, page: PageDeCreation, id: string) => de<Choix>(d, page, id).valeurs.map((b) => b.libelle);
    expect(libelles(soldat(), 'chars', 'methode')).toEqual(['Garder les jets (+50 PX)', 'Réassigner les jets (+25 PX)', 'Répartir 100 points']);
    expect(libelles(soldat(), 'skills.race', 'palier/0')).toEqual(['0', '+3', '+5']);
    expect(de<Choix>(soldat(), 'skills.race', 'palier/0').libelle).toBe('Calme');
    const augmentation = corps(soldat(), 'chars').find((e): e is Choix => e.id.startsWith('augmentation/'))!;
    expect(augmentation.valeurs.map((b) => b.libelle)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(augmentation.libelle).toMatch(/^Augmenter /);
    expect(de<Choix>(soldat(), 'chars', 'destin').libelle).toBe('Destin');
    const sorcier = withCareerTalent(withCareer(humain(7), 'sorcier'), { id: 'magie-mineure' });
    expect(de<Choix>(sorcier, 'skills.talents', 'sorts').libelle).toBe('Magie mineure (2 sorts)');
  });

  it('le gain de PX d’une page est signé, le total de la présentation un nombre nu', () => {
    const d = rollDraftChars(soldat());
    expect(de<Puce>(d, 'chars', 'px').valeur).toMatch(/^\+\d+ PX$/);
    expect(de<Puce>(d, 'presentation', 'px')).toMatchObject({ libelle: 'PX de création', valeur: String(xpTotal(d)) });
    expect(de<Puce>(d, 'presentation', 'carac/force')).toMatchObject({ libelle: 'F', detail: 'Force' });
  });
});
