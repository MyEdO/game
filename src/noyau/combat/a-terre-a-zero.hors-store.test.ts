/** #5053 ; #6166 — LDB 17 l.61 ; LDB 18 l.15 ; CRB 025 l.7-11 ; CRB 038 l.9 ; CRB 042 l.33, l.111 ; CRB 116 l.35 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer } from '../../data/schemas/catalogue/catalogue';
import { depense, reserve } from '../../data/catalogueAvec.testkit';
import { livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema as etats } from '../../data/schemas/defs/combat/etats';
import { champsDeVariante } from '../../data/schemas/grammaire/variantes.testkit';
import { tableTotale } from '../../lib/tableTotale';
import { blesseDeTest } from '../../engine/combattantDeTest.testkit';
import { raisonVerrouDe } from '../../engine/poseDesEtats';
import { nomDe } from '../../engine/nom';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { ConditionLocks } from '../../engine/types';
import { actionGate } from '../actionRegistry';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { gesteDeDetermination } from './determination';
import { COND } from '../../engine/etatsNommes';
import { emptyScene } from '../monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 1 };
const raison = 'Verrou de la fixture';
const releve = 'relevement-de-test';
const etat = {
  id: COND.aTerre, type: 'etats', label: 'Au sol', desc: 'État du test.', marqueCouleur: '#ffffff', source, nonCumulable: true,
  variants: [{
    ...tableTotale(champsDeVariante(etats).filter((k) => !['desc', 'descRef', 'source', 'alsoIn', 'maison'].includes(k)), () => null),
    when: { coeur: '4e' }, source, nonCumulable: true, lockedReason: raison, resolveHeals: 1,
    lockedUntil: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 },
  }],
};

/** Le retrait d'un État par la Détermination au cœur 4e, par la Fortune verrou compris au 5e. */
const DETERMINATION = reserve('determination', [depense('retirerUnEtat', '4e')], [depense('retirerUnEtat', '5e', { verrouCompris: true })]);

function auSol(coeur: Coeur, verrou: ConditionLocks = {}) {
  const banque = catalogueDuBanc();
  const catalogue = composer({
    ...bibliothequeDe(banque),
    'characteristics.json': (livreDe(banque)['characteristics.json'] ?? []).map((e) => (e.id === 'determination' ? DETERMINATION : e)),
    'etats.json': [etat, ...['munition-logee', COND.inconscient, COND.hemorragique].map((id) => ({
      id, type: 'etats', label: id, desc: 'État du test.', marqueCouleur: '#ffffff', source,
    }))],
    'actions.json': [{
      id: releve, type: 'actions', label: 'Se relever', surface: 'situation', run: 'seRelever', coutAction: 'mouvement',
      gate: ['mouvement-intact', 'etat-porte', 'remede-atteignable'], rule: { type: 'etat', id: etat.id }, rendu: null,
    }],
  }, { coeur, regles: {} });
  const banc = ouvrirLeBanc({ catalogue });
  const h = blesseDeTest(0, {
    camp: 'groupe', id: 'h', progression: coeur === '5e' ? '5e' : undefined,
    resolve: 1, fortune: 1, conditions: [{ id: etat.id, value: 1, ...verrou }],
  });
  banc.setState({ mode: 'battle', scene: emptyScene('scene-test'), battle: {
    combatants: [h], order: [h.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } });
  const porteur = () => banc.getState().battle!.combatants[0];
  const { battle, scene, gameTime } = banc.getState();
  const lever = actionGate(releve, { battle: battle!, scene, gameTime, active: porteur(), catalogue });
  const depense = gesteDeDetermination(banc.getState(), h.id, 'retirerUnEtat', etat.id);
  const retirer = () => banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', etat.id);
  return { banc, porteur, lever, depense, retirer, catalogue };
}

describe('À Terre à zéro Blessure', () => {
  it('le schéma admet le verrou et le soin de la variante, sans soin nul', () => {
    const cat = catalogueDuBanc();
    expect(parserSousCatalogue(etats, [etat], cat).success).toBe(true);
    expect(parserSousCatalogue(etats, [{ ...etat, variants: [{ ...etat.variants[0], resolveHeals: 0 }] }], cat).success).toBe(false);
  });

  it.each(['4e', '5e'] as const)('le verrou de type et le geste de relèvement suivent le cœur %s', (coeur) => {
    const { banc, porteur, lever, catalogue } = auSol(coeur);
    expect(raisonVerrouDe(porteur(), etat.id, catalogue)).toEqual(coeur === '4e' ? { motif: 'verrouDeLEtat', etat: { id: etat.id } } : undefined);
    expect(lever.ok).toBe(coeur === '5e');
    banc.getState().seRelever();
    expect(porteur().conditions.length).toBe(coeur === '4e' ? 1 : 0);
    expect(porteur().wounds.current).toBe(0);
    if (coeur === '5e') {
      const relevement = { kind: 'action', id: 'relevement' } as const;
      expect(banc.getState().battle!.log.slice(-1)[0], 'le relèvement dit l’État retiré par son fait').toEqual({
        kind: 'deplacement', actorId: porteur().id, targetId: undefined, entite: relevement,
        entree: { sorte: 'fait', nom: nomDe(porteur()), source: { entite: relevement }, fait: { genre: 'etat', cible: porteur().id, camp: 'groupe', id: COND.aTerre, valeur: -1 } },
      });
    }
  });

  it.each(['4e', '5e'] as const)('le retrait offert consomme la bonne réserve et rend le soin du cœur %s', (coeur) => {
    const { porteur, depense, retirer } = auSol(coeur);
    expect(depense?.refus).toBeNull();
    retirer();
    expect(porteur().conditions).toEqual([]);
    const { wounds, resolve, fortune } = porteur();
    expect([wounds.current, resolve, fortune]).toEqual(coeur === '4e' ? [1, 0, 1] : [0, 1, 0]);
  });

  it.each<[string, ConditionLocks]>([
    ['acte de soin', { unlockBy: 'surgery' }],
    ['prédicat', { lockedUntil: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 } }],
  ])('5e, le verrou individuel du Critique (%s) interdit le relèvement, la Fortune retire l’État verrou compris', (_, verrou) => {
    const { banc, porteur, lever, depense, retirer } = auSol('5e', verrou);
    expect(lever.ok).toBe(false);
    expect(depense?.refus).toBeNull();
    banc.getState().seRelever();
    expect(porteur().conditions.length).toBe(1);
    retirer();
    expect([porteur().conditions.length, porteur().wounds.current, porteur().fortune]).toEqual([0, 0, 0]);
  });
});
