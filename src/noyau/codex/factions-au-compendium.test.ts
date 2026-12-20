/**
 * #5473 — une faction du catalogue se crée, se modifie et se supprime au Compendium par sa session (`compendium`) ; une
 * faction qu'une autre désigne par sa relation ne se supprime pas (régime générique des désignations du catalogue).
 * Sa fiche Codex nomme ses relations et les factions qui la nomment. Les factions de la fixture sont celles du catalogue
 * remis à la session (`bibliothequeAvecLesFactions`) : la session ne lit que lui.
 */
import { describe, expect, it } from 'vitest';
import { compendium, ouvrirLeCompendium, paireDuCompendium, transactionDemandee, type GesteDuCompendium, type SessionDuCompendium } from './session';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../../engine/factionsDeTest.testkit';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { composer, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { codexLookupById } from './registry';

const jouer = (s: SessionDuCompendium, ...gestes: GesteDuCompendium[]): SessionDuCompendium => gestes.reduce(compendium, s);
const ouvert = (id?: string, cat: Catalogue = bibliothequeAvecLesFactions()): SessionDuCompendium => ouvrirLeCompendium(null, [], id ? { categorie: 'factions', id } : undefined, cat, null);

describe('#5473 — les factions au Compendium', () => {
  it('créer une faction : identifiée, libellée, sourcée, elle s’enregistre', () => {
    const s = jouer(ouvert(), { geste: 'categorie', categorie: 'factions' }, { geste: 'creer' }, { geste: 'identifier', id: 'confrerie' },
      { geste: 'valeur', chemin: ['label'], valeur: 'La confrérie' },
      { geste: 'valeur', chemin: ['source'], valeur: { book: 'livre-de-base', page: 1 } },
      { geste: 'enregistrer' });
    expect(s.refus).toBeNull();
    expect(transactionDemandee(s)).toMatchObject({ sorte: 'enregistrer', categorie: 'factions', index: -1, entree: { id: 'confrerie', label: 'La confrérie' } });
  });

  it('modifier la relation d’une faction s’enregistre à son rang', () => {
    const s = jouer(ouvert(GUILDE), { geste: 'modifier' }, { geste: 'valeur', chemin: ['relations', 0, 'attitude'], valeur: 'allie' }, { geste: 'enregistrer' });
    expect(s.refus).toBeNull();
    expect(transactionDemandee(s)).toMatchObject({ sorte: 'enregistrer', categorie: 'factions', index: 0, entree: { relations: [{ faction: { id: LIGUE }, attitude: 'allie' }] } });
  });

  it('supprimer : refusé pour une faction qu’une autre désigne, décrit sinon', () => {
    expect(jouer(ouvert(LIGUE), { geste: 'modifier' }, { geste: 'supprimer' }).refus).toMatch(/^D’autres données désignent cette entrée, elle ne se supprime pas : .*factions\.json › /);
    expect(transactionDemandee(jouer(ouvert(GUILDE), { geste: 'modifier' }, { geste: 'supprimer' }))).toEqual({ sorte: 'supprimer', categorie: 'factions', index: 0 });
  });
});

describe('#5081 — la session lit le catalogue qu’on lui remet', () => {
  it('une faction présente sous un catalogue et absente sous l’autre s’ouvre sous le premier seul', () => {
    expect(ouvert(GUILDE).refus).toBeNull();
    expect(ouvert(GUILDE, composer(BIBLIOTHEQUE, { regles: {} })).refus).not.toBeNull();
  });
});

describe('#5473 — la fiche Codex d’une faction', () => {
  it('nomme ce qu’elle pense d’autres factions, et la faction nommée la cite en référence inverse', () => {
    const lignes = (id: string) => (codexLookupById('factions', id, ...paireDuCompendium(ouvert()))?.sections ?? []).flatMap((s) => s.rows);
    expect(lignes(GUILDE)).toEqual([expect.objectContaining({ t: 'ref', category: 'factions', id: LIGUE, badge: 'Hostile' })]);
    expect(lignes(LIGUE)).toEqual([expect.objectContaining({ t: 'ref', category: 'factions', id: GUILDE })]);
  });
});
