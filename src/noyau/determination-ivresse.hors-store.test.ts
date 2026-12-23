/**
 * La Détermination dépensée contre l'ivresse : les malus de la boisson suspendus jusqu'à la fin du prochain Round, l'ivresse
 * demeurant ; offerte par la donnée (`characteristics.options`). LDB 09 l.487
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../engine/characteristics';
import { alcoholFailures } from '../engine/passifsDIvresse';
import { tickDurations } from '../engine/conditions';
import { desDuTest } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { applyOps } from '../engine/ops';
import { testScene } from '../scenes/test-fixture';
import { offresDeLActif } from './actionRegistry';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';

/** Le catalogue du banc dont la Détermination n'offre que `options`. */
const offrant = (...options: string[]): Catalogue => {
  const livre = livreDe(catalogueDuBanc());
  return catalogueDeTest({ ...livre, 'characteristics.json': livre['characteristics.json']!.map((c) => (c.id === 'determination'
    ? { ...c, variants: undefined, options: options.map((id) => ({ id, label: id, source: { book: 'livre-de-base', page: 1 } })) } : c)) as never });
};

const attable = (cat: Catalogue, ivre = true) => {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const { H } = heroFaceAUnEnnemi(banc, testScene());
  H.resolve = 1;
  if (ivre) applyOps(H, [{ op: 'intoxicate' }], { rng: desDuTest, idNeuf: idsDeTest, auteurId: null, catalogue: cat, issue: issueDeMarge(-1) });
  const vif = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
  const offre = () => {
    const s = banc.getState();
    return offresDeLActif({ active: vif(), battle: s.battle!, scene: s.scene, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'determination-ivresse');
  };
  return { banc, id: H.id, vif, offre, cc: () => effectiveChar(vif(), 'capacite-de-combat', cat) };
};

describe('ignorer les modificateurs négatifs de l’ivresse (LDB 09 l.487)', () => {
  it('un Point rend la CC jusqu’à la fin du prochain Round, sans dessoûler', () => {
    const cat = offrant('ignorerLIvresse', 'retirerUnEtat');
    const { banc, id, vif, offre, cc } = attable(cat);
    const ivre = cc();
    expect(offre()).toMatchObject({ geste: { verbe: 'depenserLaDetermination', args: [id, 'ignorerLIvresse'] }, gate: { ok: true } });
    banc.actions.depenserLaDetermination(id, 'ignorerLIvresse');
    expect([cc() - ivre, vif().resolve, alcoholFailures(vif())]).toEqual([10, 0, 1]);
    expect(offre(), 'plus de malus à ignorer').toBeUndefined();
    tickDurations(vif(), cat);
    expect(cc() - ivre, 'le Round de la dépense fini').toBe(10);
    tickDurations(vif(), cat);
    expect(cc() - ivre, 'le prochain fini').toBe(0);
  });

  it('sobre, rien n’est offert et le verbe le dit', () => {
    const { banc, id, vif, offre } = attable(offrant('ignorerLIvresse'), false);
    expect(offre()).toBeUndefined();
    expect(ditParLeGeste(banc, () => banc.actions.depenserLaDetermination(id, 'ignorerLIvresse')).refus).toEqual({ motif: 'sansMalusDIvresse' });
    expect(vif().resolve).toBe(1);
  });

  it('le livre qui ne l’offre pas la ferme, ivre ou non (CRB 025 l.7-11)', () => {
    const { banc, id, vif, offre } = attable(offrant('retirerUnEtat'));
    expect(offre()).toBeUndefined();
    expect(ditParLeGeste(banc, () => banc.actions.depenserLaDetermination(id, 'ignorerLIvresse')).refus).not.toBeNull();
    expect(vif().resolve).toBe(1);
  });
});
