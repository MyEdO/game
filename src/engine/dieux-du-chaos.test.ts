/** Ce que les dieux du Chaos ouvrent à leurs sorciers, et ce qu'il en coûte de quitter un dieu ou un Vent. LDB 10 l.623, l.697, l.703-705 ; EDOC 102 l.5 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { dieuxDeLaMagieDuChaos } from '../data/schemas/catalogue/ids';
import { catalogueDuBanc, catalogueDuJeu5e } from '../noyau/banc.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { talentMaxById } from './acquisitionTalents';
import { casterTalents, sortDeLEdition, talentOuvre } from './grimoire';

const EDITIONS = [['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]] as const;

describe.each(EDITIONS)('la Magie du Chaos, en %s', (_, cat) => {
  const dieux = dieuxDeLaMagieDuChaos(cat);
  const sorts = collectionDuCatalogue('spells', cat).filter((s) => s.famille === 'chaos' && sortDeLEdition(s, cat));
  const ouverts = (spec: string) => {
    const c = combattantDeTest({ id: 'c', talents: [{ talentId: 'magie-du-chaos', spec, times: 1 }] });
    const [talent] = casterTalents(c, cat);
    return sorts.filter((s) => talentOuvre(talent, s, cat)).map((s) => s.id);
  };

  it('un Sort du Chaos qui nomme son dieu dans son titre de liste est de ce dieu, et de lui seul', () => {
    const nommes = sorts.filter((s) => s.subType && dieux.some((d) => s.subType === d.label));
    expect(nommes.length).toBeGreaterThan(0);
    for (const s of nommes) expect(dieux.filter((d) => d.chaosSpells?.includes(s.id)).map((d) => d.label), s.id).toEqual([s.subType]);
  });

  it('le Chaos Indivisible n’ouvre aucun Sort d’un dieu, seulement les Arcanes et les Arcanes du Chaos', () => {
    const indivisible = dieux.filter((d) => d.arcanesDuChaos);
    expect(indivisible.map((d) => d.id)).toEqual(['chaos-indivisible']);
    const siens = ouverts('chaos-indivisible');
    const desDieux = dieux.flatMap((d) => d.chaosSpells ?? []);
    expect(siens.filter((id) => desDieux.includes(id))).toEqual([]);
    const communs = sorts.filter((s) => !desDieux.includes(s.id)).map((s) => s.id);
    expect(communs.length).toBeGreaterThan(0);
    expect(siens).toEqual(expect.arrayContaining(communs));
    expect(ouverts('slaanesh')).toEqual(expect.arrayContaining(siens));
  });

  it('le Maxi vaut le nombre de Sorts du dieu, ou, du Chaos Indivisible, celui des Arcanes du Chaos', () => {
    const c = combattantDeTest({ id: 'c' });
    const max = (spec: string) => talentMaxById(c, 'magie-du-chaos', spec, cat);
    if (entreeDe('talents', 'magie-du-chaos', cat)?.max !== 'sortsDuDomaine') return;
    const compte = (ids: readonly string[]) => sorts.filter((s) => ids.includes(s.id)).length;
    for (const d of dieux.filter((x) => x.chaosSpells?.length)) expect(max(d.id), d.id).toBe(compte(d.chaosSpells!));
    const desDieux = dieux.flatMap((d) => d.chaosSpells ?? []);
    expect(max('chaos-indivisible')).toBe(sorts.filter((s) => !desDieux.includes(s.id)).length);
  });

  it('un Domaine et un dieu se quittent à 100 PX ; seul le dieu délaissé se venge', () => {
    const rachat = (id: string) => { const t = entreeDe('talents', id, cat); return [t?.rachat, t?.colereAuRachat === true]; };
    expect([rachat('magie-des-arcanes'), rachat('invocation')]).toEqual([[100, false], [100, true]]);
  });
});
