/** Les options de Surincantation à la fiche du Codex d'un Sort et d'un Talent, et l'inverse État vers ses porteurs. LDB 47 l.17 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { surincantationSection } from './describe';
import { codexLookupById } from './registry';
import { reverseGroups } from './relations';

const source = { book: 'livre-de-base', page: 1 };
const etat = (id: string, label: string) => ({ id, type: 'etats', label, source, marqueCouleur: '#808080' });
const poser = (id: string) => ({ op: 'condition', id: { id }, value: 1 });
const effet = (id: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [poser(id)] } });
const groupes = (option: object) => [
  { when: { kind: 'compare', subject: { who: 'caster', etat: 'aveugle' }, op: '>=', value: 1 }, price: [poser('extenue')], echelle: true,
    options: [{ id: 'a', label: 'Éblouir', dr: 3, remplace: true, effects: effet('sonne'), ...option }] },
];
const GROUPES = groupes({ valeursDuSort: { range: { kind: 'touch' }, damage: 4 } });
const sort = { id: 'sort-a-option', type: 'spells', famille: 'arcane', ecole: 'sort', subType: null, cn: 0, label: 'Sort', source, range: null, target: null, duration: null, missile: true, damage: 1, desc: 'Prose.' };
const talent = { id: 'pacte', type: 'talents', label: 'Pacte', max: null, test: null, source, surincantation: { domain: { id: 'feu' }, groupes: groupes({}) } };
const livre = {
  'etats.json': [etat('aveugle', 'Aveugle'), etat('extenue', 'Exténué'), etat('sonne', 'Sonné')],
  'spells.json': [{ ...sort, surincantation: GROUPES }], 'talents.json': [talent],
} as unknown as LivreDeTest;
const cat = catalogueDeTest(livre);

describe('options de Surincantation au Codex', () => {
  it('la section dit la condition, le prix, l’échelle, puis chaque option : coût en DR, valeurs changées, effets', () => {
    const section = surincantationSection(GROUPES as never, [], cat)!;
    expect(section.rows).toEqual([
      { t: 'sub', label: expect.stringMatching(/^Si .*Aveugle/) },
      { t: 'kv', k: 'Prix', v: expect.stringContaining('Exténué') },
      { t: 'text', text: expect.any(String) },
      { t: 'kv', k: 'Éblouir (+3 DR)', v: expect.stringMatching(/^remplace.* ; Portée : Contact ; Dégâts : 4 ; .*Sonné/) },
    ]);
    expect(surincantationSection(undefined, [], cat)).toBeNull();
  });

  it('une option « chaque » se dit pour chaque +N DR, avec son maximum et ce qu’elle ajoute', () => {
    const rangees = (option: object) => surincantationSection([{ options: [{ id: 'a', label: 'Élargir', dr: 2, chaque: true, ...option }] }] as never, [], cat)!.rows;
    expect(rangees({ ajoute: { zone: { bonusOf: 'sociabilite' }, targets: 1, duration: 2 } }))
      .toEqual([{ t: 'kv', k: 'Élargir (pour chaque +2 DR)', v: 'Zone d’Effet : +le Bonus de Sociabilité m ; Cibles : +1 ; Durée : +2' }]);
    expect(rangees({ max: 3, effects: effet('sonne') })).toEqual([{ t: 'kv', k: 'Élargir (pour chaque +2 DR, 3 au plus)', v: expect.stringContaining('Sonné') }]);
  });

  it.each([['spells', sort.id], ['talents', talent.id]])('la fiche (%s) porte la section', (categorie, id) => {
    const titre = surincantationSection(GROUPES as never, [], cat)!.title;
    expect(codexLookupById(categorie, id, livre as never, cat)?.sections?.map((x) => x.title)).toContain(titre);
  });

  it('un État nomme le Sort et le Talent dont une option ou le prix le pose', () => {
    for (const id of ['extenue', 'sonne']) {
      expect(reverseGroups('etats', id, livre as never, cat).flatMap((g) => g.referrers.map((r) => `${r.category}:${r.id}`)).sort()).toEqual(['spells:sort-a-option', 'talents:pacte']);
    }
  });
});
