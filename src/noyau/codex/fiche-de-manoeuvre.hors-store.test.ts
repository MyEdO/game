/**
 * La fiche de Codex d'une manœuvre dit son prix, son seuil et ses suites, sous l'édition de la partie ; le Talent vendu par
 * une liste (op `ouvrirDesTalents`) renvoie à qui le vend. Fixtures déclarées au seam des datasets. #7491
 */
import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { composer } from '../../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { codexLookupById } from './registry';

const SOURCE = { book: 'livre-de-base', page: 0 };
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const etat = (id: string) => ({ op: 'condition', id: { id } });
const manoeuvre = (id: string, plus: object) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'action', coutEnAvantage: 1, ciblage: 'melee', effects: [], rendu: null, source: SOURCE, ...plus,
});
const FIGURE = {
  kind: 'test', test: { characteristic: 'capacite-de-combat', jeteur: 'auteur', requireSL: 2 },
  reussite: ops(etat('empoisonne')),
  echec: { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -6 }, alors: ops(etat('aveugle')) },
};
const talent = (id: string, plus: object = {}) => ({ id, type: 'talents', label: id, max: 1, test: null, source: SOURCE, ...plus });

poserLeDataset('maneuvers', (livre) => [...livre,
  manoeuvre('figure-de-test', { effects: [{ trigger: 'onHit', on: 'victime', flow: FIGURE }] }),
  manoeuvre('ordinaire-de-test', { difficulty: 'intermediaire', ouverte: { kind: 'all', of: [{ kind: 'has', who: 'caster', what: 'arme', ref: { id: 'dague' } }, { kind: 'not', of: { kind: 'engaged' } }] } }),
] as never);
poserLeDataset('talents', (livre) => [...livre,
  talent('maitre-de-test', { passive: [{ op: 'ouvrirDesTalents', talents: [{ id: 'danse-de-test' }, { id: 'pas-de-test' }], pxParConnu: 100, inclus: 1 }] }),
  talent('danse-de-test'), talent('pas-de-test'),
] as never);

const fiche = (categorie: string, id: string, coeur: '4e' | '5e' = '4e') =>
  codexLookupById(categorie, id, BIBLIOTHEQUE, composer(BIBLIOTHEQUE, { regles: {}, coeur }))!;
const faits = (id: string, coeur?: '5e') => Object.fromEntries(fiche('maneuvers', id, coeur).meta!.map((f) => [f.label, f.value]));

describe('la fiche d’une manœuvre', () => {
  it('le Vomissement suit l’édition : Facile en zone à la 4e ; à la 5e, son ouverture, le Mouvement et douze heures', () => {
    const [quatre, cinq] = [faits('vomissement'), faits('vomissement', '5e')];
    expect([quatre.Ouverture, quatre.Mouvement, quatre['Délai (heures)'], quatre['Zone d’effet'], quatre['Difficulté']]).toEqual([undefined, undefined, undefined, '2 m', 'Facile (+40)']);
    expect([cinq.Ouverture, cinq.Mouvement, cinq['Délai (heures)'], cinq['Zone d’effet'], cinq.Portée])
      .toEqual(['le porteur a commencé son tour Engagé', 'Tout le Mouvement du tour', '12', undefined, '2 m']);
  });

  it('tait la Difficulté par défaut, et dit une ouverture composée, l’Engagement nié compris', () => {
    const f = faits('ordinaire-de-test');
    expect(f['Difficulté']).toBeUndefined();
    expect(f.Ouverture).toMatch(/^le porteur .* et n’a pas commencé son tour Engagé$/);
  });

  it('chaque fait qu’une manœuvre du livre porte se nomme en français', () => {
    expect(faits('pietinement')).toMatchObject({ Dégâts: '+BF+0', 'Groupe d’armes': 'Bagarre', 'Écart de Taille minimal': '1' });
    expect(faits('hurlement-fantomatique')).toMatchObject({ Portée: 'Initiative m', 'Cibles vivantes': 'oui', 'Mode de coût': 'Tout l’Avantage' });
  });

  it('dit qui jette le Test, le DR exigé, la réussite et l’échec large', () => {
    const textes = JSON.stringify(fiche('maneuvers', 'figure-de-test').sections);
    expect(textes).toMatch(/Jet de Capacité de Combat de l’auteur à 2 DR ou plus : en cas de réussite, [^;]*Empoisonné.* ; en cas d'échec, [Ss]i la marge [^,]*6 DR, [^;]*Aveuglé/);
    expect(textes).toMatch(/jet Capacité de Combat de l’auteur à 2 DR ou plus →/);
  });
});

it('chaque Talent d’une liste vendue renvoie au Talent qui la vend', () => {
  for (const id of ['danse-de-test', 'pas-de-test']) expect(JSON.stringify(fiche('talents', id).sections)).toContain('"maitre-de-test"');
});
