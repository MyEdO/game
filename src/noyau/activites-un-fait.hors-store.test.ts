/**
 * Le budget d'Activités de la période, des données (#7083) : la rangée d'intermède qui en ôte une est, au dénouement de
 * groupe, le fait `activites` du héros sous le libellé de la rangée ; le devoir elfique, le fait `activites` posé une fois,
 * à l'ouverture de l'intermède, sous l'entité que la donnée lui donne.
 * LDB 22 l.52 ; LDB 23 l.52-54 ; CRB 048 l.35
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDeFait } from '../engine/faits';
import { MODELES_DE_PROGRESSION } from '../engine/modeleDeProgression';
import { nomDe } from '../engine/nom';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { CHAR_KEYS, type Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { dataLabel } from '../data/schemas/dataLabel';
import { draineCascade } from './cascade.testkit';
import { redigerLEntree } from '../hote/journal';

/** Une espèce de fixture du groupe `elfe`, et une rangée d'intermède de fixture qui ôte une Activité, dans une table qui
 *  remplace toujours celle du héros. */
const ELFES = 'elfes-de-fixture-7083';
const FESTIVITES = 'festivites-de-fixture-7083';
const LIBELLE_DE_LA_RANGEE = 'Festivités de fixture';
const VIDE = 'rangee-vide-de-fixture-7083';
const especes = [{
  id: ELFES, type: 'species', label: 'Elfes de fixture', source: sourceDuCoeur('4e'), refChar: { id: 'haut-elfe' }, refCareer: { id: 'haut-elfe' },
  movement: 5, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: ['elfe'], baseChar: tableTotale(CHAR_KEYS, () => 30),
}];
const table = (id: string, entree: { id: string; label: string; ops: unknown[] }, remplacees: string[]) => ({
  id, type: 'tables', kind: 'tiree', label: `Table ${id}`, source: sourceDuCoeur('4e'), die: { n: 1, sides: 1 },
  stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
  remplace: { tables: remplacees, when: { kind: 'always' } },
  entries: [{ ...entree, min: 1, max: 1 }],
});
const TABLES_DU_HEROS = ['tableau-des-evenements', 'evenements-de-personnage'];
const CATALOGUE_FESTIF = catalogueAvec({
  'species.json': especes,
  'tables.json': [table('table-festive-de-fixture-7083', { id: FESTIVITES, label: LIBELLE_DE_LA_RANGEE, ops: [{ op: 'activitesDIntermede', delta: -1 }] }, TABLES_DU_HEROS)],
} as never);
const CATALOGUE_VIDE = catalogueAvec({
  'species.json': especes,
  'tables.json': [table('table-vide-de-fixture-7083', { id: VIDE, label: 'Rangée vide de fixture', ops: [] }, TABLES_DU_HEROS)],
} as never);

/** L'entité que le modèle de progression nomme pour le devoir elfique. */
const DEVOIR = { entite: MODELES_DE_PROGRESSION['4e'].intermede.devoirElfique.source };
const DEVOIR_5E = { entite: MODELES_DE_PROGRESSION['5e'].intermede.devoirElfique.source };
const sur = (h: Combatant) => ({ cible: h.id, camp: 'groupe' } as const);
const duBudget = (journal: readonly EntreeDuJournal[]) => journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'activites');

describe('une rangée d’intermède qui ôte une Activité : le fait du budget, sous le libellé de la rangée (LDB 22 l.52)', () => {
  /** MUTATION : `valeur: m.delta` remplacé par `valeur: -m.delta` dans `entreesDesPertes` (`noyau/interlude/evenement.ts`) — rouge ;
   *  `n: avecSigne(f.valeur)` remplacé par `n: f.valeur` au genre `activites` de `texteDuFait` (`hote/journal.ts`) — rouge. */
  it('un humain d’une semaine : la rangée du héros, puis −1 Activité sous la rangée', () => {
    const h0 = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe' });
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_FESTIF, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(1);
    const journal = capterLesEntrees(banc);
    draineCascade(banc.getState);
    const h = banc.getState().party[0];
    expect(journal).toEqual([
      entreeDeDonnee({ category: 'effectTableRows', id: FESTIVITES }, { nature: 'evenementDuHeros', nom: nomDe(h), heros: h.id }),
      entreeDeFait(h, { genre: 'activites', ...sur(h), valeur: -1 }, { libelle: dataLabel(LIBELLE_DE_LA_RANGEE) }),
    ]);
    expect(redigerLEntree(journal[1]!), 'la phrase de l’hôte').toBe('Hardi : Activités −1 (Festivités de fixture).');
  });
});

describe('le devoir elfique : le fait du budget, une fois, à l’ouverture (LDB 23 l.52-54 ; CRB 048 l.35)', () => {
  /** MUTATION : `valeur: -1` du devoir remplacé par `valeur: 1` dans `ouvrirLInterlude` (`noyau/interlude/ouverture.ts`) — rouge. */
  it('un elfe au LDB, trois semaines : −1 Activité sous la règle optionnelle, à l’ouverture', () => {
    const h0 = combattantDeTest({ id: 'h1', label: 'Elrin', camp: 'groupe', species: ELFES });
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_VIDE, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
    const ouverture = capterLesEntrees(banc);
    banc.actions.ouvrirLInterlude(3);
    const h = banc.getState().party[0];
    expect(duBudget(ouverture)).toEqual([
      entreeDeFait(h, { genre: 'activites', ...sur(h), valeur: -1 }, DEVOIR),
    ]);
  });

  /** MUTATION : la retenue du devoir réservée à un `sousRegle` posé dans `budgetDActivites`
   *  (`noyau/interlude/budget.ts`) — rouge. */
  it('un elfe au CRB, une semaine : −1 Activité sous le devoir elfique, à l’ouverture, sans la règle des trois semaines', () => {
    const h0 = combattantDeTest({ id: 'h1', label: 'Elrin', camp: 'groupe', species: ELFES, progression: '5e' });
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_VIDE, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
    const ouverture = capterLesEntrees(banc);
    banc.actions.ouvrirLInterlude(1);
    const h = banc.getState().party[0];
    expect(duBudget(ouverture)).toEqual([entreeDeFait(h, { genre: 'activites', ...sur(h), valeur: -1 }, DEVOIR_5E)]);
    expect(DEVOIR_5E).not.toEqual(DEVOIR);
  });

  /** MUTATION : la ligne du devoir rendue au dénouement d'événement du héros (`finishInterludeEvent`,
   *  `noyau/interlude/suites.ts`) — rouge. */
  it('l’événement d’un elfe : la rangée du héros et la bourse intacte, EXACTEMENT', () => {
    const h0 = combattantDeTest({ id: 'h1', label: 'Elrin', camp: 'groupe', species: ELFES });
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_VIDE, graine: 7, desFixes: false, etat: { party: [h0], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(3);
    const journal = capterLesEntrees(banc);
    draineCascade(banc.getState);
    expect(journal).toEqual([
      entreeDeDonnee({ category: 'effectTableRows', id: VIDE }, { nature: 'evenementDuHeros', nom: nomDe(h0), heros: h0.id }),
      expect.objectContaining({ sorte: 'sansObjet', raison: { motif: 'bourseIntacte' } }),
    ]);
  });
});
