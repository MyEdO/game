/** LDB 18 l.71, l.74 ; AA 46 l.29. */
import { describe, it, expect, vi } from 'vitest';
import { resolveCritique } from './critical';
import { lancerDuTableau } from './critical.testkit';
import { fireCritTriggers, poserLesSequelles } from './trauma';
import { stampCriticalEscalation } from './evolutionDesTraumas';
import { spellOps, type FlowTestNode } from './flowCore';
import { faitsDe } from './faits';
import { applyOps } from './ops';
import type { Combatant, Trauma } from './types';
import { critiqueDoc, type CritDoc, type CritEntry, type CritEscalation } from '../data/schemas/catalogue/criticals';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { deFixe } from './dice.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import * as politique from './policy';

const source = { book: 'livre-des-temoins' };
const base = catalogueDeTest({
  'stakes.json': [{
    id: 'critique-ligne-test', type: 'stakes', cascade: 'combat', label: 'Conséquence clinique du témoin',
    template: 'Résoudre le Critique déclaré par la rangée.', form: 'descripteur', entryFromSource: true, source,
  }],
  'traumas.json': [
    { id: 'trouble-du-temoin', type: 'traumas', label: 'Trouble simple', desc: 'Première séquelle de test.', source },
    { id: 'recidive-du-temoin', type: 'traumas', label: 'Trouble durable', desc: 'Séquelle de récidive du test.', source },
    { id: 'recidive-ambiante-du-temoin', type: 'traumas', label: 'Trouble ambiant', desc: 'Séquelle du catalogue ambiant du test.', source },
  ],
  'etats.json': [
    { id: 'extenue', type: 'etats', label: 'Fatigue du témoin', marqueCouleur: '#405060', source },
    { id: 'inconscient', type: 'etats', label: 'Malaise du témoin', marqueCouleur: '#605040', source },
  ],
});
const trouble = idDeFixtureSousCatalogue('trauma', 'trouble-du-temoin', undefined, base);
const recidive = idDeFixtureSousCatalogue('trauma', 'recidive-du-temoin', undefined, base);
const recidiveAmbiante = idDeFixtureSousCatalogue('trauma', 'recidive-ambiante-du-temoin', undefined, base);
const testSuivant = {
  kind: 'test', test: { difficulty: 'intermediaire' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }], on: 'target' } },
} satisfies FlowTestNode;
const declencheur = 'critique-avec-declencheur';
const apres = 'critique-sans-clause';
const recurrent = 'critique-recurrent-du-temoin';
const armement = { label: 'Test différé du témoin', localisation: 'tete', whileCondition: 'extenue', test: testSuivant } satisfies NonNullable<CritEscalation['onNextCritWhileCondition']>;

function clinique(edition: CritDoc['jeu'], repetition?: typeof recidive): CritDoc {
  const sansClause = { label: 'Rangée simple', desc: 'Rangée du test.', source };
  const entries: CritEntry[] = [
    { ...sansClause, id: edition === 'ldb' ? apres : `${apres}-aa`, min: 1, max: 2 },
    { ...sansClause, id: edition === 'ldb' ? recurrent : `${recurrent}-aa`, min: 3, max: 4, ops: [{ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }],
      traumas: [trouble], ...(repetition ? { escalation: { onRepeat: { traumas: [repetition] } } } : {}) },
    { ...sansClause, id: edition === 'ldb' ? declencheur : `${declencheur}-aa`, min: 5, max: edition === 'ldb' ? 6 : null,
      ...(edition === 'ldb' ? { escalation: { onNextCritWhileCondition: armement } } : {}) },
  ];
  return { id: `criticals-${edition}-tete`, type: 'criticals', jeu: edition, localisation: 'tete', label: 'Table clinique du témoin', source, die: { n: 1, sides: 6 }, entries };
}

const cat = catalogueDeTest({ ...livreDe(base), 'criticals.json': [clinique('ldb', recidive), clinique('aa', recidive)] });
const C = (over: Partial<Combatant> = {}) => combattantDeTest({ camp: 'groupe', wounds: blessuresDeBase(10), ...over });
const hasCondOp = (ops: ReturnType<typeof spellOps>, id: string) =>
  ops.some((o) => o.op === 'condition' && o.id.id === id);

/** LDB 18 l.71 ; AA 46 l.29. */
describe('occurrence d’une rangée de Critique', () => {
  it('première occurrence → la séquelle de base et l’id de la rangée', () => {
    const crit = resolveCritique('ldb', C(), 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', deFixe(4), cat) }, cat);
    expect(crit.critique.rangee.id).toBe(recurrent);
    expect(crit.traumas.map((t) => t.traumaId)).toEqual([trouble]);
  });

  it('une récidive remplace la séquelle de base et conserve l’opération immédiate', () => {
    const c = C({ critEntriesSuffered: [recurrent] });
    const crit = resolveCritique('ldb', c, 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', deFixe(4), cat) }, cat);
    expect(crit.traumas.map((t) => t.traumaId)).toEqual([recidive]);
    expect(hasCondOp(crit.ops, 'assourdi')).toBe(false);
    expect(crit.ops).toContainEqual({ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true });
  });

  it('le second jeu de Critiques lit aussi sa clause de récidive', () => {
    const premiere = resolveCritique('aa', C(), 'tete', { forcedRoll: lancerDuTableau('aa', 'tete', deFixe(3), cat) }, cat);
    const seconde = resolveCritique('aa', C({ critEntriesSuffered: [`${recurrent}-aa`] }), 'tete', { forcedRoll: lancerDuTableau('aa', 'tete', deFixe(3), cat) }, cat);
    expect(premiere.critique.rangee.id).toBe(`${recurrent}-aa`);
    expect(premiere.traumas.map((t) => t.traumaId)).toEqual([trouble]);
    expect(seconde.traumas.map((t) => t.traumaId)).toEqual([recidive]);
  });

  it('le même Critique récidivant lit la clause et pose la séquelle du catalogue reçu', () => {
    const b = catalogueDeTest({ ...livreDe(base), 'criticals.json': [clinique('ldb')] });
    const c = catalogueDeTest({ ...livreDe(base), 'criticals.json': [clinique('ldb', recidiveAmbiante)] });
    const essais = [cat, b, cat].map((catalogue) => ({ catalogue, porteur: C({ critEntriesSuffered: [recurrent] }) }));
    const lecteurInitial = politique.catalogueBranche;
    const lireC = vi.spyOn(politique, 'catalogueBranche').mockReturnValue(c);
    try {
      const cas = essais.map(({ catalogue, porteur }) => {
        const critique = resolveCritique('ldb', porteur, 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', deFixe(4), catalogue) }, catalogue);
        applyOps(porteur, critique.ops, { catalogue, auteurId: null, idNeuf: idsDeTest });
        const faits = faitsDe(poserLesSequelles(porteur, critique.traumas, catalogue));
        return { rangee: critique.critique.rangee.id, pb: porteur.wounds.current,
          sequelles: porteur.traumas?.map((t) => t.traumaId), faits };
      });
      expect(cas).toMatchObject([recidive, trouble, recidive].map((fiche) => ({
        rangee: recurrent, pb: 8, sequelles: [fiche], faits: [{ genre: 'sequelle', fiches: [{ fiche, unites: 1 }], localisation: 'tete' }],
      })));
      expect(lireC).not.toHaveBeenCalled();
    } finally {
      lireC.mockRestore();
    }
    expect(politique.catalogueBranche).toBe(lecteurInitial);
  });
});

/** LDB 18 l.74. */
describe('Test différé armé par une rangée de Critique', () => {
  it('résoudre la rangée avec la clause arme le Test différé à la tête', () => {
    const crit = resolveCritique('ldb', C(), 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', deFixe(5), cat) }, cat);
    expect(crit.critique.rangee.id).toBe(declencheur);
    const trig = crit.traumas.find((t) => t.critTrigger)?.critTrigger;
    expect(trig).toMatchObject({ location: 'tete', whileCondition: 'extenue', test: { test: { difficulty: 'intermediaire' } } });
    expect(hasCondOp(spellOps(trig?.test.echec, 'target'), 'inconscient')).toBe(true);
  });

  it('la rangée sans cette clause dans le second jeu n’arme aucun Test', () => {
    const crit = resolveCritique('aa', C(), 'tete', { forcedRoll: lancerDuTableau('aa', 'tete', deFixe(5), cat) }, cat);
    expect(crit.critique.rangee.id).toBe(`${declencheur}-aa`);
    expect(crit.traumas.some((t) => t.critTrigger)).toBe(false);
  });

  const armed = (): Trauma => ({
    uid: 't1', label: 'Trauma du témoin', location: 'tete',
    critTrigger: { location: 'tete', whileCondition: 'extenue', test: testSuivant },
  });
  const extenue = { id: 'extenue', value: 1 } as const;

  it('le Critique à la tête pendant l’État retourne le Test et sa branche d’échec', () => {
    const c = C({ traumas: [armed()], conditions: [extenue] });
    const noeuds = fireCritTriggers(c, 'tete');
    expect(noeuds).toHaveLength(1);
    expect(noeuds[0].test.difficulty).toBe('intermediaire');
    expect(hasCondOp(spellOps(noeuds[0].echec, 'target'), 'inconscient')).toBe(true);
    expect(spellOps(noeuds[0].reussite, 'target')).toEqual([]);
  });

  it('sans l’État requis → aucun Test différé', () => {
    expect(fireCritTriggers(C({ traumas: [armed()] }), 'tete')).toEqual([]);
  });

  it('Critique à une autre Localisation → aucun Test différé', () => {
    expect(fireCritTriggers(C({ traumas: [armed()], conditions: [extenue] }), 'corps')).toEqual([]);
  });

  it('deux déclencheurs identiques produisent un seul Test', () => {
    expect(fireCritTriggers(C({ traumas: [armed(), { ...armed(), uid: 't2' }], conditions: [extenue] }), 'tete')).toHaveLength(1);
  });

  it('le Critique suivant rend le Test différé et ne joue aucune de ses branches', () => {
    const c = C({ traumas: [armed()], conditions: [extenue] });
    const crit = resolveCritique('ldb', c, 'tete', { forcedRoll: lancerDuTableau('ldb', 'tete', deFixe(2), cat) }, cat);
    expect(crit.critique.rangee.id).toBe(apres);
    const noeud = crit.testFlow;
    if (noeud?.kind !== 'test') throw new Error('Test différé attendu');
    expect(noeud.test.difficulty).toBe('intermediaire');
    expect(hasCondOp(spellOps(noeud.echec, 'target'), 'inconscient')).toBe(true);
    expect(hasCondOp(crit.ops, 'inconscient')).toBe(false);
  });

  describe('armement sans doublon', () => {
    const esc = critiqueDoc('ldb', 'tete', cat).entries.find((e) => e.id === declencheur)?.escalation;
    it('un déclencheur équivalent empêche le nouvel armement', () => {
      const traumas: Trauma[] = [];
      stampCriticalEscalation(traumas, esc, 'tete', C(), [armed()], undefined, cat);
      expect(traumas.some((t) => t.critTrigger)).toBe(false);
    });
    it('sans déclencheur équivalent, le Test est armé', () => {
      const traumas: Trauma[] = [];
      stampCriticalEscalation(traumas, esc, 'tete', C(), [], undefined, cat);
      expect(traumas.some((t) => t.critTrigger?.whileCondition === 'extenue')).toBe(true);
    });
  });
});
