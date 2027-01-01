import { describe, it, expect } from 'vitest';
import { appliquerLaRecuperation, resolveRecoverTest } from './recover';
import type { Combatant } from '../../engine/types';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { daterLesDurees, retirerLEtat } from '../../engine/poseDesEtats';
import { faitsDe } from '../../engine/faits';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../banc.testkit';
import type { Get } from '../flowTypes';

const mk = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({ id: 'c', name: 'C', camp: 'ennemis', conditions: [], skills: [], characteristics: { force: 40, agilite: 35 } as never,
     wounds: blessuresDeBase(10), ...over }) as unknown as Combatant);

const source = { book: 'livre-de-base', page: 167 } as const;
const etat = { type: 'etats', source, marqueCouleur: '#779966' } as const;
const catalogue = catalogueDeTest({
  'skills.json': [{ id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', source }],
  'etats.json': [
    { ...etat, id: 'sonne', label: 'Sonné' },
    { ...etat, id: 'en-flammes', label: 'En flammes', recover: {
      skill: { id: 'athletisme' }, stake: 'Éteindre les flammes.', form: 'descripteur',
    } },
    { ...etat, id: 'empetre', label: 'Empêtré', recover: {
      characteristic: 'force', opposedBy: 'source', stake: 'Se libérer.', form: 'descripteur',
    } },
  ],
});

describe('resolveRecoverTest (LDB 16 l.66/84) — données EtatData.recover', () => {
  it('En flammes : Test d’Athlétisme SIMPLE (l.84)', () => {
    const c = mk({ conditions: [{ id: 'en-flammes', value: 1 }] });
    const r = resolveRecoverTest(c, 'en-flammes', undefined, catalogue)!;
    expect(r.opposition).toBeUndefined();
    expect(r.teste).toEqual({ skill: { id: 'athletisme' } });
    expect(r.difficulty).toBe('intermediaire');
  });

  it('Empêtré + escapeStrength FIGÉE : Test OPPOSÉ de Force contre cette valeur (priorité, même source absente)', () => {
    const c = mk({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 55, sourceId: 'ghost' } }] }] });
    const r = resolveRecoverTest(c, 'empetre', undefined, catalogue)!;
    expect(r.opposition).toBeDefined();
    expect(r.opposition?.value).toBe(55);
    expect(r.teste).toEqual({ characteristic: 'force' });
  });

  it('Empêtré + source VIVANTE (sans escapeStrength) : opposé contre la Force de la source', () => {
    const c = mk({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 's' } }] }] });
    const src = mk({ id: 's', label: 'Toile', characteristics: { force: 62 } as never });
    const r = resolveRecoverTest(c, 'empetre', { combatants: [c, src] }, catalogue)!;
    expect(r.opposition).toEqual({ label: 'Toile', difficulty: 'intermediaire', jet: { porteur: 's', teste: { characteristic: 'force' } } });
  });

  it('Empêtré sans source ni escapeStrength : Test SIMPLE (pas d’opposition)', () => {
    const c = mk({ conditions: [{ id: 'empetre', value: 1 }] });
    const r = resolveRecoverTest(c, 'empetre', undefined, catalogue)!;
    expect(r.opposition).toBeUndefined();
    expect(r.teste).toEqual({ characteristic: 'force' });
  });

  it('État sans `recover` (Sonné) : non récupérable par Action → null', () => {
    const c = mk({ conditions: [{ id: 'sonne', value: 1 }] });
    expect(resolveRecoverTest(c, 'sonne', undefined, catalogue)).toBeNull();
  });

  it('Empêtré (ZI 13 l.51) + escapeThreshold FIGÉ : Test NON opposé, DR ≥ Indice exigé', () => {
    const c = mk({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, sourceId: 'gobelin' } }] }] });
    const r = resolveRecoverTest(c, 'empetre', undefined, catalogue)!;
    expect(r.opposition).toBeUndefined();
    expect(r.opposition?.value).toBeUndefined();
    expect(r.requireSL).toBe(3);
    expect(r.teste).toEqual({ characteristic: 'force' });
    expect(r.difficulty).toBe('intermediaire');
  });

  it('escapeThreshold prioritaire sur escapeStrength si les deux sont posées (mutuellement exclusifs en donnée)', () => {
    const c = mk({ conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeThreshold: 3, escapeStrength: 55 } }] }] });
    const r = resolveRecoverTest(c, 'empetre', undefined, catalogue)!;
    expect(r.requireSL).toBe(3);
    expect(r.opposition).toBeUndefined();
  });
});

it('lit la récupération et son opposition dans le catalogue privé du même acteur', () => {
  const id = 'entrave-du-temoin';
  const entrave = { ...etat, id, label: 'Entrave du témoin' };
  const livre: LivreDeTest = {
    'skills.json': [{
      id: 'athletisme', type: 'skills', label: 'Athlétisme du témoin', characteristic: 'force', acces: 'base', source,
    }],
  };
  const avec = catalogueDeTest({
    ...livre,
    'etats.json': [{
      ...entrave, recover: {
        skill: { id: 'athletisme' }, difficulty: 'facile', opposedBy: 'source', opposedDifficulty: 'difficile',
        stake: 'Se libérer de l’entrave.', form: 'descripteur',
      },
    }],
  });
  const sans = catalogueDeTest({ ...livre, 'etats.json': [entrave] });
  const acteur = mk({ conditions: [{ id, value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 's' } }] }] });
  const sourceVivante = mk({ id: 's', label: 'Toile', characteristics: { force: 62 } as never });
  const bataille = { combatants: [acteur, sourceVivante] };
  const premier = resolveRecoverTest(acteur, id, bataille, avec);
  expect(premier).toMatchObject({
    teste: { skill: { id: 'athletisme' } }, difficulty: 'facile',
    opposition: { label: 'Toile', difficulty: 'difficile', jet: { porteur: 's', teste: { characteristic: 'force' } } },
  });
  expect(resolveRecoverTest(acteur, id, bataille, sans)).toBeNull();
  expect(resolveRecoverTest(acteur, id, bataille, avec)).toEqual(premier);
});

// LDB 16 l.66, l.84
it('retire les pions de l’État privé et applique la sortie déclarée dans le catalogue du Get', () => {
  const id = 'entrave-de-recuperation-du-temoin';
  const suite = 'trace-de-recuperation-du-temoin';
  const entrave = { ...etat, id, label: 'Entrave du témoin' };
  const trace = { ...etat, id: suite, label: 'Trace du témoin' };
  const sansSortie = catalogueDeTest({ 'reglesOptionnelles.json': REGLES_DES_FLUX, 'etats.json': [entrave] });
  const avecSortie = catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'etats.json': [{ ...entrave, aLaSortie: [{ op: 'condition', id: { id: suite } }] }, trace],
  });
  let courant = sansSortie;
  const get: Get = () => ({ catalogue: courant, forgerUnId: idsDeTest }) as ReturnType<Get>;
  const jouer = () => {
    const porteur = combattantDeTest({ id: 'c', camp: 'groupe', conditions: [{ id, value: 2 }] });
    const faits = faitsDe(appliquerLaRecuperation(get, () => {}, porteur, id, { success: true, netSL: 1 }, { kind: 'action', id: 'liberation' }));
    return { pions: porteur.conditions.map(({ id, value }) => ({ id, value })), faits };
  };
  const retrait = { genre: 'etat', cible: 'c', camp: 'groupe', id, valeur: -2 };
  const premier = jouer();
  expect(premier).toEqual({ pions: [], faits: [retrait] });

  courant = avecSortie;
  expect(jouer()).toEqual({
    pions: [{ id: suite, value: 1 }],
    faits: [retrait, { genre: 'etat', cible: 'c', camp: 'groupe', id: suite, valeur: 1 }],
  });

  courant = sansSortie;
  expect(jouer()).toEqual(premier);
});

describe('ce qui suit un État que son Test lève (`recover.ensuite`, MDG 56 l.135-154 ; LDB 16 l.58, l.84)', () => {
  const [id, suite, emportee, suivant] = ['etat-sorti-du-temoin', 'trace-de-la-sortie', 'etat-emporte-du-temoin', 'suite-du-test'];
  const catalogue = catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'etats.json': [
      {
        ...etat, id, label: 'Sorti',
        aLaSortie: [{ op: 'condition', id: { id: suite }, value: 1 }, { op: 'removeCondition', id: { id: emportee }, all: true }],
        recover: { skill: { id: 'athletisme' }, stake: 'Test de test.', form: 'descripteur', ensuite: [{ op: 'condition', id: { id: suivant }, value: 1, valueParDR: { every: 1, amount: 1 } }] },
      },
      { ...etat, id: suite, label: 'Trace' }, { ...etat, id: emportee, label: 'Emporté' }, { ...etat, id: suivant, label: 'Suivant' },
    ],
  });
  const porteur = (value: number) => combattantDeTest({ id: 'c', camp: 'groupe', conditions: [{ id, value }, { id: emportee, value: 3 }] });
  const portes = (c: Combatant) => c.conditions.map(({ id: e, value }) => [e, value]);

  it('le Test qui le lève joue sa sortie, puis ses suites au DR du Test', () => {
    const [banc, c] = [ouvrirLeBanc({ catalogue }), porteur(2)];
    appliquerLaRecuperation(banc.getState, banc.setState, c, id, { success: true, netSL: 3 }, { kind: 'action', id: 'liberation' });
    expect(portes(c)).toEqual([[suite, 1], [suivant, 4]]);
  });

  it('la suite de sortie à durée d’horloge se date à la prochaine avance d’horloge', () => {
    const datee = catalogueDeTest({
      'reglesOptionnelles.json': REGLES_DES_FLUX,
      'etats.json': [{ ...etat, id, label: 'Sorti', aLaSortie: [{ op: 'condition', id: { id: suite }, durationMinutes: 5 }] }, { ...etat, id: suite, label: 'Trace' }],
    });
    const [banc, c] = [ouvrirLeBanc({ catalogue: datee, etat: { gameTime: 100 } }), porteur(1)];
    appliquerLaRecuperation(banc.getState, banc.setState, c, id, { success: true, netSL: 0 }, { kind: 'action', id: 'liberation' });
    expect(c.conditions).toContainEqual({ id: suite, value: 1, pionsLies: [{ rang: 1, minutesADater: 5 }] });
    daterLesDurees(c, 100);
    expect(c.conditions).toContainEqual({ id: suite, value: 1, pionsLies: [{ rang: 1, jusquA: 105 }] });
  });

  it('un Test qui n’en ôte qu’une part ne joue ni l’une ni les autres', () => {
    const [banc, c] = [ouvrirLeBanc({ catalogue }), porteur(9)];
    appliquerLaRecuperation(banc.getState, banc.setState, c, id, { success: true, netSL: 3 }, { kind: 'action', id: 'liberation' });
    expect(portes(c)).toEqual([[id, 5], [emportee, 3]]);
  });

  it('retiré autrement, il ne joue que sa sortie', () => {
    const c = porteur(2);
    retirerLEtat(c, id, 'tous', catalogue);
    expect(portes(c)).toEqual([[suite, 1]]);
  });
});
