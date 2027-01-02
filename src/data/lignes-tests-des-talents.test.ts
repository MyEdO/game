/**
 * Un Test que la donnée jette porte le contexte que vise la ligne « Tests » d'un Talent, à la Compétence qu'elle nomme.
 * LDB 10 l.19, l.409, l.457, l.536, l.595, l.747 ; LDB 11 l.23, l.124, l.204 ; CRB 021 l.414
 */
import { describe, expect, it } from 'vitest';
import { composer } from './schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { matchApplies, type SujetDeLaLigneTests } from '../engine/talentsPossedes';
import type { ContexteDeTest } from '../engine/types';

type TestDeDonnee = SujetDeLaLigneTests & { ou?: SujetDeLaLigneTests[] };
/** Chaque sujet de Test que porte `noeud`, ses voies au choix comprises, au contexte du Test. */
function sujetsDe(noeud: unknown): SujetDeLaLigneTests[] {
  if (!noeud || typeof noeud !== 'object') return [];
  const { test } = noeud as { test?: TestDeDonnee | null };
  const siens = test?.contexte ? [test, ...(test.ou ?? [])].map(({ skill, characteristic }) => ({ skill, characteristic, contexte: test.contexte })) : [];
  return [...siens, ...Object.values(noeud).flatMap(sujetsDe)] as SujetDeLaLigneTests[];
}
const SUJETS = Object.entries(BIBLIOTHEQUE).flatMap(([fichier, contenu]) => (fichier === 'talents.json' ? [] : sujetsDe(contenu)));

const POSES: [ContexteDeTest, talent: string, coeur: '4e' | '5e'][] = [
  ['piege', 'trappeur', '4e'], ['piegeDExpedition', 'trappeur', '4e'], ['poudreNoire', 'inebranlable', '4e'], ['voyageurs', 'sociable', '4e'], ['questionFluviale', 'guide-fluvial', '4e'],
  ['particularitesLocales', 'voyageur-aguerri', '4e'], ['plaidoirie', 'ergoteur', '4e'], ['plaidoirieEnPublic', 'ferveur-ardente', '4e'], ['plaidoirie', 'grand-orateur', '5e'], ['deguisement', 'maitre-en-deguisement', '4e'],
];
describe('les Tests de la donnée et les lignes « Tests » se rencontrent', () => {
  it.each(POSES)('« %s », %s au %s', (contexte, talentId, coeur) => {
    const cat = composer(BIBLIOTHEQUE, { regles: {}, coeur });
    const talent = cat['talents.json'].find((t: { id: string }) => t.id === talentId)!;
    const vises = SUJETS.filter((q) => q.contexte === contexte
      && talent.test?.matches.some((m: Parameters<typeof matchApplies>[0]) => matchApplies(m, combattantDeTest({}), { id: talentId }, q, () => false, cat)));
    expect(vises.length).toBeGreaterThan(0);
  });
});
