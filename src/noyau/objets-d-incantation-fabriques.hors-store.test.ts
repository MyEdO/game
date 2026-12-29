/** Fabriquer un parchemin, une baguette, un bâton ou un anneau par l'Artisanat d'interlude : son coût, le Sort qu'il porte, qui le
 *  lie, la créature qu'il vise, et l'objet qui naît. ADE II 04 l.31-34, l.92-104, l.400, l.465-468 ; VDM 12 l.71-73 ;
 *  MyEdO/game#741 #742 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { COUTS_DE_L_INTERLUDE, refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { outiller, pratiquer, tirerSansEffet, type Composee, ouvrageDe, approcherLesOuvrages } from './interlude.testkit';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const [PARCHEMIN, BAGUETTE, BATON] = ['parchemin-de-test', 'baguette-de-test', 'baton-de-test'];
const [AU_SORT_CONNU, AU_SORT_INCONNU, CONTRE_UN_GROUPE] = ['anneau-au-sort-connu', 'anneau-au-sort-inconnu', 'anneau-contre-un-groupe'];
const [CONNU, INCONNU, RITUEL] = ['sort-connu-de-test', 'sort-inconnu-de-test', 'rituel-de-test'];
const genre = (id: string, autre: object) => ({ id, type: 'artefacts', label: id, accord: 'masculin', nomInconnu: id, source: LIVRE, availability: 'commune', ...autre }) as never;
const objet = (id: string, autre: object) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], enc: 0, availability: null, price: null, source: LIVRE, ...autre,
}) as never;
const CAT = catalogueAvec({
  'artefacts.json': [genre('genre-a-sort', { cout: { base: 'ni', facteur: 10 } }), genre('genre-sans-sort', { cout: { base: 'ni', facteur: 7, ni: 3 } }), genre('genre-au-prix', {})],
  'trappings.json': [
    objet(PARCHEMIN, { artefact: { id: 'genre-a-sort' }, specsSource: 'sorts' }), objet(BAGUETTE, { artefact: { id: 'genre-sans-sort' } }),
    objet(BATON, { artefact: { id: 'genre-au-prix' }, price: { gold: 8, silver: 0, brass: 0 } }),
    objet(AU_SORT_CONNU, { artefact: { id: 'genre-sans-sort' }, lecture: { sansTest: true, spell: { id: CONNU } } }),
    objet(AU_SORT_INCONNU, { artefact: { id: 'genre-sans-sort' }, lecture: { sansTest: true, spell: { id: INCONNU } } }),
    objet(CONTRE_UN_GROUPE, { artefact: { id: 'genre-sans-sort' }, specsSource: 'groupesDAppartenance' }),
  ],
  'spells.json': [{ ...SORT_COMMUN, id: CONNU, label: CONNU, cn: 6 }, { ...SORT_COMMUN, id: INCONNU, label: INCONNU, cn: 2 }, { ...SORT_COMMUN, id: RITUEL, label: RITUEL, cn: 4, isRitual: true }],
});
const ARTISANAT = 'craft';

function createur(id: string, { savant = true, artisan = true } = {}): Combatant {
  const nu = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 741 }), { gold: 50, silver: 0, brass: 0 }, idsDeTest);
  const h = artisan ? outiller(nu) : nu;
  const avances = (char: 'intelligence' | 'dexterite') => 129 - h.characteristics[char];
  return {
    ...h, id, activeEffects: [], spells: savant ? [CONNU, RITUEL] : [],
    skills: [
      ...h.skills.filter((s) => s.id !== 'metier' && s.id !== 'savoir'),
      ...(savant ? [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence' as const, advances: avances('intelligence') }] : []),
      ...(artisan ? [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite' as const, advances: avances('dexterite') }] : []),
    ],
    talents: savant ? [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] : [],
  };
}

function interludeDe(...party: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ graine: 741, desFixes: false, catalogue: CAT, etat: { party, screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const heros = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const composer = (banc: Banc, axe: 'activite' | 'ouvrage' | 'associe' | 'sort' | 'groupe', valeur: string) => banc.actions.fenetreChoisir('interlude', axe, valeur, 'A');
const sorts = (banc: Banc) => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'sort', 'A').valeurs!.map((v) => v.valeur);
const cout = (banc: Banc, ouvrage: string) => COUTS_DE_L_INTERLUDE.ouvrage!(banc.getState(), 'A').get(ouvrage);
const conclure = (banc: Banc) => refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, 'A');
/** Engage `c` et rend ce qu'il a coûté, en couronnes. */
function engager(banc: Banc, c: Composee): number {
  const avant = toBrass(bourseOf(heros(banc, 'A')));
  pratiquer(banc.getState, 'A', ARTISANAT, c);
  return (avant - toBrass(bourseOf(heros(banc, 'A')))) / 240;
}

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('un parchemin', () => {
  it('attend son Sort pour avoir un prix : dix couronnes par NI, le quart en matériaux', () => {
    const banc = interludeDe(createur('A'));
    composer(banc, 'activite', ARTISANAT);
    expect([cout(banc, PARCHEMIN), sorts(banc)]).toEqual([undefined, []]);
    composer(banc, 'ouvrage', PARCHEMIN);
    expect(conclure(banc)).toEqual({ motif: 'choixAFaire', choix: 'sort' });
    composer(banc, 'sort', CONNU);
    expect([cout(banc, PARCHEMIN), conclure(banc)]).toEqual([{ prix: fromBrass((6 * 10 * 240) / 4) }, null]);
  });

  it('ne lie qu’un Sort que son créateur connaît, jamais un Rituel', () => {
    const banc = interludeDe(createur('A'));
    composer(banc, 'activite', ARTISANAT);
    composer(banc, 'ouvrage', PARCHEMIN);
    expect(sorts(banc)).toContain(CONNU);
    expect(sorts(banc)).not.toContain(INCONNU);
    expect(sorts(banc)).not.toContain(RITUEL);
  });

  it('à deux, le Sort est celui que connaît le sorcier associé', () => {
    const banc = interludeDe(createur('A', { savant: false }), createur('B', { artisan: false }));
    composer(banc, 'activite', ARTISANAT);
    composer(banc, 'ouvrage', PARCHEMIN);
    expect(sorts(banc)).toEqual([]);
    composer(banc, 'associe', 'B');
    expect(sorts(banc)).toContain(CONNU);
  });

  it('se crée en 20 DR au Savoir et au Métier, et naît avec son Sort', () => {
    const banc = interludeDe(createur('A'));
    expect(engager(banc, { ouvrage: PARCHEMIN, spellId: CONNU })).toBe(15);
    expect(ouvrageDe(heros(banc, 'A'))).toMatchObject({ objet: { id: PARCHEMIN, spec: CONNU, difficulty: 'accessible' }, cible: 20 });
    approcherLesOuvrages(banc);
    pratiquer(banc.getState, 'A', ARTISANAT);
    const suite = [11, 11, 71, 91];
    expect(draineCascade(banc.getState, 50, () => suite.shift())).toEqual(['seanceDArtefact', 'seanceDArtefact', 'produitFini', 'produitFini']);
    expect(ouvrageDe(heros(banc, 'A'))).toBeUndefined();
    expect(heros(banc, 'A').items!.filter((i) => i.trappingId === PARCHEMIN).map((i) => i.spec)).toEqual([CONNU]);
  });
});

describe('une baguette, un bâton', () => {
  it('sans Sort, au NI de son genre ; ou à son propre prix', () => {
    expect(engager(interludeDe(createur('A')), { ouvrage: BAGUETTE })).toBe((3 * 7) / 4);
    expect(engager(interludeDe(createur('A')), { ouvrage: BATON })).toBe(8 / 4);
  });

  it.each([BAGUETTE, BATON])('%s est un artefact par sa fiche : sans Savoir (Magie), un artisan seul est refusé', (ouvrage) => {
    const banc = interludeDe(createur('A', { savant: false }));
    composer(banc, 'activite', ARTISANAT);
    composer(banc, 'ouvrage', ouvrage);
    expect(conclure(banc)).toMatchObject({ motif: 'noSavoirMagie' });
  });
});

describe('un anneau', () => {
  it('au Sort de sa fiche, coûte le NI de ce Sort, que son créateur connaît', () => {
    expect(engager(interludeDe(createur('A')), { ouvrage: AU_SORT_CONNU })).toBe((6 * 7) / 4);
    const banc = interludeDe(createur('A'));
    composer(banc, 'activite', ARTISANAT);
    expect(refusDuChoix(banc.getState(), 'interlude', 'ouvrage', AU_SORT_INCONNU, 'A')).toMatchObject({ motif: 'spellUnknown', sort: { id: INCONNU } });
  });

  it('qui vise une créature la demande à son créateur, et naît avec elle', () => {
    const banc = interludeDe(createur('A'));
    composer(banc, 'activite', ARTISANAT);
    composer(banc, 'ouvrage', CONTRE_UN_GROUPE);
    expect(conclure(banc)).toEqual({ motif: 'choixAFaire', choix: 'groupe' });
    const [groupe] = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'groupe', 'A').valeurs!.map((v) => v.valeur as string);
    expect(engager(banc, { ouvrage: CONTRE_UN_GROUPE, groupId: groupe })).toBe((3 * 7) / 4);
    expect(ouvrageDe(heros(banc, 'A'))).toMatchObject({ objet: { id: CONTRE_UN_GROUPE, spec: groupe } });
  });
});
