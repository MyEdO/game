/**
 * `competenceEnCarriere` lit un ajout de Compétence à `choix` comme `talentsAjoutesALaCarriere` lit un
 * ajout de Talent : l'ajout se DÉPLIE sur son pool. LDB 10 l.741 ; EDOC 104 l.133.
 * Aucune donnée réelle ne porte un `grantCareerSkill` à `choix` en liste : l'op d'Artiste est remplacée
 * au seam (`setDataset`) le temps du test, instantané restitué en `afterEach`.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { competenceEnCarriere } from './talentEffects';
import { datasetArray, setDataset } from '../data/overrides';
import { combattantDeTest } from './combattantDeTest.testkit';

const TALENTS_LIVRES = [...datasetArray('talents')];

beforeEach(() => {
  setDataset(
    'talents',
    TALENTS_LIVRES.map((t) =>
      t.id === 'artiste' ? { ...t, passive: [{ op: 'grantCareerSkill', skill: { id: 'art', choix: ['dessin', 'redaction'] } }] } : t,
    ),
  );
});
afterEach(() => {
  setDataset('talents', TALENTS_LIVRES);
});

const heros = combattantDeTest({ id: 'h', camp: 'groupe', skills: [], talents: [{ talentId: 'artiste', times: 1 }] });

describe('ajout de Compétence à `choix` en liste — dépliage sur la liste', () => {
  it('admet chaque spécialisation de la liste', () => {
    expect(competenceEnCarriere(heros, [], {}, 'art', 'dessin').statut).toBe('ajout');
    expect(competenceEnCarriere(heros, [], {}, 'art', 'redaction').statut).toBe('ajout');
  });
  it('refuse une spécialisation du pool de la Compétence absente de la liste', () => {
    expect(competenceEnCarriere(heros, [], {}, 'art', 'boucherie').statut).toBeNull();
  });
});
