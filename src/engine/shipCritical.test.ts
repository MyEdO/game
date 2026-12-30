import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import {
  appliquerCritiqueDeNavire,
  avarieDeLaPropulsion,
  drDuCritiqueDeNavire,
  encPerduParRound,
  plafondEnVigueur,
  type ShipCriticalResolved,
  noteDuCritiqueDeNavire,
  synchroniserLesEtatsNavals,
  demandesDuCritique,
} from './shipCritical';
import { reparationDuCritique, reparerDeFortune, tientDeFortune } from './critiquesAuRegistre';
import { critiqueLu, critiquesDe, documentDeCritiques } from './shipCritical.testkit';
import { critiquesDeLaTable } from '../data/schemas/catalogue/shipCriticals';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { hydratePoste } from './items/postes';
import { applyOps } from './ops';
import { sourceDeLEtat } from './poseDesEtats';
import { stacks } from './pionsDEtat';
import { projeterLesEtats } from './conditions';
import { inanimateCombatant } from './inanimate';

const ship = () => inanimateCombatant({
  id: 'coque-du-temoin', refId: 'diligence', label: 'Coque du témoin', bodyShape: 'vehicule',
  hull: { e: 45, woundsB: 50 },
});

const catalogueDuCritique = (faces: number, suffixe: string) => catalogueDeTest({
  'critiques-de-coque.json': [documentDeCritiques('navire', 'coque', [
    { id: 'critique-du-temoin', label: `Critique ${suffixe}`, min: 1, max: faces, note: 'Critique de la coque du témoin.' },
  ], faces)],
});

it('le dé et la rangée du critique maritime suivent le catalogue reçu', () => {
  const a = catalogueDuCritique(10, 'A');
  const b = catalogueDuCritique(6, 'B');
  for (const [cat, de, suffixe] of [[a, 10, 'A'], [b, 6, 'B'], [a, 10, 'A']] as const) {
    expect(critiqueLu('navire', 'coque', de, cat).label.endsWith(` ${suffixe}`)).toBe(true);
  }
});

it.each([
  ['dirigeable-moyen', [2000, 1500, 1000, 500, 0, 0]], ['ballon-de-guerre', [6000, 4500, 3000, 1500, 0, 0]], ['gyrocoptere', [1500, 1125, 750, 375, 0, 0]],
] as const)('le plafond du %s perd un quart par Critique du ballon, jamais sous 0 (EER 014 l.103)', (creatureId, plafonds) => {
  expect(plafonds.map((_, n) => plafondEnVigueur({ creatureId, critEntriesSuffered: ['moteur-aerien', ...Array.from({ length: n }, () => 'ballon-aerien')] }))).toEqual(plafonds);
});

it('l’Enc perdu par Round compte les Critiques de la Coque, eux seuls (EER 014 l.66)', () => {
  expect([undefined, ['ballon-aerien'], ['coque-aerien'], ['coque-aerien', 'moteur-aerien', 'coque-aerien']].map((cles) => encPerduParRound(cles))).toEqual([0, 0, 1, 2]);
});

/** L'avarie des voiles sous les Critiques `cles`. */
const avarieDesVoiles = (cles: readonly string[] | undefined) => avarieDeLaPropulsion(entreeDe('propulsions', 'voile', catalogueDuProcessus())!, { critEntriesSuffered: cles && [...cles], conditions: [] });

describe('lireCritiqueDeNavire (MDG 70) — code générique sur critiques-de-coque.json', () => {
  it("Coque 8 → Voie d'eau 1 (Éclats 6) : op condition voie-d-eau, posée via applyOps", () => {
    const r = critiqueLu('navire', 'coque', 8);
    expect(r.critique.rangee.id).toBe('voie-d-eau-au-dessus-de-la-ligne-de-flottaison'); // réf par id, jamais le label
    expect(r.shrapnel).toBe(6);
    expect(r.ops).toEqual([{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }]);
    const c = ship();
    applyOps(c, r.ops, { auteurId: null, idNeuf: idsDeTest }); // l'appelant applique → l'État NAVAL data-driven se pose
    expect(stacks(c, 'voie-d-eau')).toBe(1);
  });

  it('Cargaison 3 → En flammes 1 ; Cargaison 10 → En flammes 3 + 1d10 Critiques de Coque', () => {
    const fire1 = critiqueLu('navire', 'cargaison', 3);
    expect(fire1.ops).toEqual([{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 1, emplacement: { id: 'cargaison' } }]);
    const c = ship();
    applyOps(c, fire1.ops, { auteurId: null, idNeuf: idsDeTest });
    expect(c.conditions.find((x) => x.id === 'en-flammes-navire')?.pionsLies?.map((p) => p.emplacement)).toEqual(['cargaison']);

    const boom = critiqueLu('navire', 'cargaison', 10);
    expect(boom.critique.rangee.id).toBe('explosion-du-depot-de-munitions');
    expect(boom.ops).toEqual([{ op: 'condition', id: { id: 'en-flammes-navire' }, value: 3, emplacement: { id: 'cargaison' } }]);
    const demandes = (engin?: string) => demandesDuCritique(boom, { ...ship(), postes: engin ? [hydratePoste({ engin: { id: engin } }, 'piece', catalogueDuProcessus())] : [] }, undefined, { idNeuf: idsDeTest, auteurId: null }).map((d) => d.spec);
    expect([demandes('canon-petit'), demandes('baliste'), demandes()], 'MDG 70 l.51 : 1d10 Critiques de Coque quand le navire a des canons').toEqual([[{ n: 1, sides: 10 }], [], []]);
  });

  it('Gréement 10 → Mât brisé, Éclats 10 (rendu pour l’équipage, pas appliqué au navire)', () => {
    const r = critiqueLu('navire', 'greement', 10);
    expect(r.critique.rangee.id).toBe('mat-brise');
    expect(r.shrapnel).toBe(10);
    expect(r.ops).toEqual([]);
    expect(noteDuCritiqueDeNavire(r.critique.rangee.id)).toContain('Éclats 10'); // l'effet verbatim est conservé
  });

  it.each([
    [2, -1, 1, -1], [3, 0, 0.5, -1], [4, -2, 1, -1],
    [7, 0, 0, 0], [9, 0, 0, 0], [10, 0, 0, 0],
  ])('gréement %i : Mouvement et DR des Tests de Voile (MDG 70 l.58-66)', (jet, mMod, facteur, dr) => {
    const cle = critiqueLu('navire', 'greement', jet).critique.rangee.id;
    expect(avarieDesVoiles([cle])).toMatchObject({ mMod, facteur, bloque: facteur === 0 });
    expect(drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: 'voile' })).toBe(dr);
    expect(drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: 'ramer' })).toBe(0);
  });

  it('la Quille déchiquetée retire 1 DR à tous les Tests de Navigation, à la voile comme aux rames (MDG 70 l.83)', () => {
    const cle = critiqueLu('navire', 'coque', 6).critique.rangee.id;
    expect(cle).toBe('quille-dechiquetee');
    expect([drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: 'voile' }), drDuCritiqueDeNavire({ critEntriesSuffered: [cle], conditions: [] }, { id: 'ramer' })]).toEqual([-1, -1]);
  });

  it('lit la note et la réparation de fortune par la rangée', () => {
    const critique = critiqueLu('navire', 'greement', 10);
    const cle = critique.critique.rangee.id;
    const improvisee = reparerDeFortune(cle);
    const note = noteDuCritiqueDeNavire(cle);
    expect(noteDuCritiqueDeNavire(improvisee)).toBe(note);
    const cat = catalogueDuProcessus();
    expect(reparationDuCritique(cle, cat)).toEqual({ essais: [{ test: { crewTestType: { id: 'entretien' }, difficulty: 'difficile' }, dr: 80 }], fortune: [{ op: 'moveScale', num: 1, den: 4 }] });
    expect(reparationDuCritique(improvisee, cat)).toBeUndefined();
    expect(avarieDesVoiles([improvisee])).toMatchObject({ bloque: false, facteur: 0.25 });
  });

  it('une voile improvisée couvre les deux Mâts brisés à 25 % et les Voiles détruites restent bloquantes', () => {
    const mat = critiqueLu('navire', 'greement', 10).critique.rangee.id;
    const voileDetruite = critiqueLu('navire', 'greement', 7).critique.rangee.id;
    const improvisee = reparerDeFortune(mat);
    expect(tientDeFortune([mat, mat], mat)).toBe(false);
    expect(avarieDesVoiles([mat, mat])).toMatchObject({ bloque: true, facteur: 0 });
    for (const mats of [[improvisee, mat], [mat, improvisee], [improvisee, improvisee]]) {
      expect(tientDeFortune(mats, mat)).toBe(true);
      expect(avarieDesVoiles(mats)).toMatchObject({ bloque: false, facteur: 0.25, facteurDeVitesse: 0.25 });
      expect(avarieDesVoiles([...mats, voileDetruite])).toMatchObject({ bloque: true, facteur: 0 });
    }
  });

  it('la voile improvisée reste en service après le retrait de l’ancien Mât brisé', () => {
    const coque = ship();
    const critique = critiqueLu('navire', 'greement', 10);
    const improvisee = reparerDeFortune(critique.critique.rangee.id);
    coque.critEntriesSuffered = [improvisee];
    appliquerCritiqueDeNavire(coque, [], critique, idsDeTest, null);
    expect(coque.critEntriesSuffered).toEqual([improvisee, improvisee]);
    coque.critEntriesSuffered = coque.critEntriesSuffered.slice(1);
    expect(tientDeFortune(coque.critEntriesSuffered, critique.critique.rangee.id)).toBe(true);
    expect(avarieDesVoiles(coque.critEntriesSuffered)).toMatchObject({ bloque: false, facteur: 0.25 });
  });

  it('la Voie d’eau d’un Critique de coque a pour source l’attaquant : MDG 70 l.13 ; #5347', () => {
    const coque = ship();
    const critique: ShipCriticalResolved = {
      critique: { localisation: 'coque', rangee: { category: 'rangeesDeCritiqueDeCoque', id: 'coque-abimee' } },
      label: 'Critique de test', shrapnel: 0,
      ops: [{ op: 'condition', id: { id: 'voie-d-eau' }, value: 1 }],
    };
    appliquerCritiqueDeNavire(coque, [], critique, idsDeTest, 'assaillant');
    expect(sourceDeLEtat(coque, 'voie-d-eau')).toBe('assaillant');
  });

  it('transmet les États du navire en préservant les autres États propres à chaque coque', () => {
    const trajet = ship();
    const combat = ship();
    projeterLesEtats(trajet, [{ id: 'voie-d-eau', value: 2 }, { id: 'a-terre', value: 1 }]);
    projeterLesEtats(combat, [{ id: 'en-flammes-navire', value: 1 }, { id: 'surpris', value: 1 }]);
    synchroniserLesEtatsNavals(combat, trajet);
    expect(combat.conditions).toEqual([{ id: 'surpris', value: 1 }, { id: 'voie-d-eau', value: 2 }]);
    expect(combat.conditions[1]).not.toBe(trajet.conditions[0]);
    expect(trajet.conditions).toEqual([{ id: 'voie-d-eau', value: 2 }, { id: 'a-terre', value: 1 }]);
  });

  it('une localisation à dé se lit au dé, une localisation sans dé rend son unique rangée (MSRC 29 l.29-51)', () => {
    expect(() => critiqueLu('navire', 'coque', null)).toThrow('dé du Critique de coque');
    expect(critiqueLu('navire-fluvial', 'coque', null).critique.rangee.id).toBe('coque-fluvial');
  });

  it('une clé mémorisée sans rangée au catalogue est une anomalie nommée', () => {
    expect(() => noteDuCritiqueDeNavire('Mât brisé')).toThrow('« Mât brisé » introuvable');
  });
});

it('une localisation sans document sur la table n’a pas de Critiques', () => {
  const cat = catalogueDuCritique(10, 'sans table');
  expect(critiquesDe('navire', 'coque', cat).document.id).toBe('navire-coque');
  expect(critiquesDeLaTable('navire', 'gouvernail', cat)).toBeUndefined();
  expect(critiquesDeLaTable('navire-fluvial', 'coque', cat)).toBeUndefined();
});
