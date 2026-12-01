/**
 * #5473 — une faction du catalogue se crée, se modifie et se supprime au Compendium par sa session (`compendium`) ; une
 * faction qu'une autre désigne par sa relation ne se supprime pas (régime générique des désignations du catalogue).
 * Sa fiche Codex nomme ses relations et les factions qui la nomment. Factions de fixture posées par le seam du registre (`setDataset`), remises après chaque cas.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { compendium, ouvrirLeCompendium, transactionDemandee, type GesteDuCompendium, type SessionDuCompendium } from './session';
import { resetData, setDataset } from '../../data/overrides';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../../engine/factionsDeTest.testkit';
import { codexLookupById } from './registry';

const jouer = (s: SessionDuCompendium, ...gestes: GesteDuCompendium[]): SessionDuCompendium => gestes.reduce(compendium, s);
const ouvert = (id?: string): SessionDuCompendium => ouvrirLeCompendium(null, [], id ? { categorie: 'factions', id } : undefined);

beforeEach(() => setDataset('factions', LIVRE_DES_FACTIONS['factions.json']));
afterEach(() => resetData());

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

describe('#5473 — la fiche Codex d’une faction', () => {
  it('nomme ce qu’elle pense d’autres factions, et la faction nommée la cite en référence inverse', () => {
    const lignes = (id: string) => (codexLookupById('factions', id)?.sections ?? []).flatMap((s) => s.rows);
    expect(lignes(GUILDE)).toEqual([expect.objectContaining({ t: 'ref', category: 'factions', id: LIGUE, badge: 'Hostile' })]);
    expect(lignes(LIGUE)).toEqual([expect.objectContaining({ t: 'ref', category: 'factions', id: GUILDE })]);
  });
});
