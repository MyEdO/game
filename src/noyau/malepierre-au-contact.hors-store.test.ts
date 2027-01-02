/** Prendre de la malepierre expose au contact, une fois, outre son exposition au fil des jours. LDB 19 l.37, l.51 ; CRB 043 l.21, l.28, l.35 */
import { beforeEach, describe, expect, it } from 'vitest';
import { triggeredEffectSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { momentLabel } from './codex/triggerLabels';
import { corruptionsDues } from './corruptionDue.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const porter = (...ids: string[]) => banc.setState({ battle: null, pendingCascade: null, party: [combattantDeTest({
  id: 'h', camp: 'groupe', items: ids.map((id, i) => ({ ...objetDeTest(id), uid: `eclat-${i}` })),
})] });
/** Les degrés d'exposition dus après `minutes` de plus, puis réglés. */
const dus = (minutes: number) => {
  banc.getState().avancerLHorloge(minutes);
  const niveaux = corruptionsDues(banc.getState()).map((d) => d.niveau);
  banc.setState({ pendingCascade: null });
  return niveaux;
};

describe('la malepierre prise en main', () => {
  it.each([['malepierre-brute', 'moderee'], ['malepierre-raffinee', 'mineure']])('%s expose au contact, %s, une seule fois', (id, niveau) => {
    porter(id);
    expect([dus(1), dus(1), dus(600)]).toEqual([[niveau], [], []]);
  });
  it('deux éclats pris ensemble, un seul Test au pire degré ; le second pris plus tard a le sien', () => {
    porter('malepierre-raffinee', 'malepierre-brute');
    expect(dus(1)).toEqual(['moderee']);
    porter('malepierre-raffinee');
    expect([dus(1), (banc.setState({ party: banc.getState().party.map((h) => ({ ...h, items: [...h.items!, { ...objetDeTest('malepierre-brute'), uid: 'eclat-9' }] })) }), dus(1))]).toEqual([['mineure'], ['moderee']]);
  });
  it('reposée puis reprise, elle expose de nouveau', () => {
    porter('malepierre-raffinee');
    expect(dus(1)).toEqual(['mineure']);
    porter();
    expect(dus(60)).toEqual([]);
    porter('malepierre-raffinee');
    expect(dus(1)).toEqual(['mineure']);
  });
  it('« une seule fois » ne se compte qu’en minutes', () => {
    const effet = (tousLes: unknown) => ({ trigger: 'onHorloge', tousLes, uneFois: true, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } } });
    const chemins = (tousLes: unknown) => { const r = jugerSousCatalogue(catalogueDuProcessus(), () => triggeredEffectSchema.safeParse(effet(tousLes))); return r.success ? [] : r.error.issues.map((i) => i.path.join('.')); };
    expect([chemins({ minutes: 1 }), chemins({ semaines: 1 })]).toEqual([[], ['uneFois']]);
    expect(momentLabel(effet({ minutes: 1 }) as never)).toBe('Une seule fois, après 1 minute');
  });
});
