/**
 * RÉUNIR DES HERBES À REMÈDE : l'Activité offre la cueillette, et l'achat au seul prix de la saison en cours ; la cueillette est un
 * Test étendu dont la cible suit la saison. L'un et l'autre donnent les herbes du symptôme choisi à la composition.
 * Activité, objet, symptômes et règle de fixture. CRB 031 l.33-35, l.41-46
 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { withBourseMoney } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass } from '../engine/money';
import { currentSeason, type Season } from '../engine/saisons';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { bourse, pratiquer, tirerSansEffet } from './interlude.testkit';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';

const vide = catalogueDeTest({});
const source = { book: 'core-rulebook-5e', page: 153 } as const;
const FIEVRE = idDeFixtureSousCatalogue('symptome', 'fievre-du-pre', undefined, vide);
const NAUSEE = idDeFixtureSousCatalogue('symptome', 'nausee-du-pre', undefined, vide);
const HERBES = idDeFixtureSousCatalogue('trapping', 'herbes-du-pre', undefined, vide);
const ACTIVITE = 'herbes-de-fixture';
type Regle = NonNullable<LivreDeTest['regles.json']>[number];
type Activite = NonNullable<LivreDeTest['activities.json']>[number];

const DON: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'giveTrapping', objet: { id: HERBES } }] } };
const cueillir = (drCible: number): Flow => ({ kind: 'effet', effet: {
  type: 'extendedTest', label: 'Cueillir', skill: { id: 'savoir', spec: 'herbes' }, difficulty: 'accessible', drCible, reussite: [{ op: 'giveTrapping', objet: { id: HERBES } }],
} });
const acheter = (saison: Season, brass: number) => ({ id: saison, label: saison, when: { kind: 'saison' as const, parmi: [saison] }, price: { montant: { brass }, payeur: 'heros' as const }, flow: DON });
const FLOW = {
  kind: 'choix', invite: 'Comment ?', options: [
    acheter('hiver', 100), acheter('ete', 25),
    { id: 'cueillir', label: 'Cueillir', flow: { kind: 'si', condition: { kind: 'saison', parmi: ['hiver'] }, alors: cueillir(20), sinon: cueillir(5) } },
  ],
} as Flow;

const CAT: Catalogue = (() => {
  const livre = livreDe(catalogueDuJeu5e());
  const regle = {
    id: 'remedes-du-commerce', type: 'regles', label: 'Remèdes', desc: 'Remèdes de fixture.', source,
    groupesDeSymptomes: [{ id: 'groupe', symptomes: [FIEVRE, NAUSEE], objets: [{ id: HERBES, difficulty: 'complexe' }] }],
  } as Regle;
  return catalogueDeTest({
    ...livre,
    'regles.json': [...(livre['regles.json'] ?? []).filter((r) => r.id !== regle.id), regle],
    'symptoms.json': [...(livre['symptoms.json'] ?? []), { type: 'symptoms', id: FIEVRE, label: 'Fièvre du pré', source }, { type: 'symptoms', id: NAUSEE, label: 'Nausée du pré', source }],
    'trappings.json': [...(livre['trappings.json'] ?? []), {
      id: HERBES, type: 'trappings', label: 'Herbes du pré', accord: 'femininPluriel', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, specsSource: 'remedes',
    }],
    'activities.json': [...(livre['activities.json'] ?? []), { type: 'activities', id: ACTIVITE, label: 'Herbes', contexts: ['interlude'], source, temps: { activites: 1 }, flow: FLOW } as Activite],
  });
})();

/** Le premier jour de `saison` à compter de l'origine du calendrier. */
const jourDe = (saison: Season): number => Array.from({ length: 400 }, (_, j) => j * MINUTES_PER_DAY).find((m) => currentSeason(m, CAT) === saison)!;

function interludeEn(saison: Season): Banc {
  const h = withBourseMoney(combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', progression: '5e', items: [], skills: [{ id: 'savoir', spec: 'herbes', characteristic: 'intelligence', advances: 10 }] }), fromBrass(200), idsDeTest);
  const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [h], screen: 'interlude', gameTime: jourDe(saison) } });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
const etape = (banc: Banc) => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]!; };
const trancher = (banc: Banc, option: string): void => {
  banc.getState().jetRegler('cascade', 'choix', option, etape(banc).id);
  banc.getState().jetValider('cascade');
};
const recus = (banc: Banc) => (banc.getState().party[0].items ?? []).filter((i) => i.trappingId === HERBES).map((i) => i.spec);

describe('Réunir des herbes à remède (CRB 031 l.33-46)', () => {
  it('la composition choisit le symptôme, nommé, parmi ceux des groupes ; sans lui, la pratique se refuse', () => {
    const banc = interludeEn('ete');
    banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, 'h');
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ouvrage', 'h').valeurs?.map((v) => [v.valeur, v.libelle, v.refus]))
      .toEqual([[FIEVRE, 'Fièvre du pré', null], [NAUSEE, 'Nausée du pré', null]]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, 'h')).toMatchObject({ motif: 'specialisationDOuvrageAChoisir' });
  });

  it.each([['ete', 25, 5], ['hiver', 100, 20]] as const)('en saison « %s » : l’achat coûte %i sous, la cueillette demande %i DR', (saison, prix, dr) => {
    const achat = interludeEn(saison);
    pratiquer(achat.getState, 'h', ACTIVITE, { ouvrage: FIEVRE });
    expect(etape(achat).options?.map((o) => o.key)).toEqual([saison, 'cueillir']);
    trancher(achat, saison);
    expect([recus(achat), bourse(achat, 'h')]).toEqual([[FIEVRE], 200 - prix]);

    const cueillette = interludeEn(saison);
    pratiquer(cueillette.getState, 'h', ACTIVITE, { ouvrage: NAUSEE });
    trancher(cueillette, 'cueillir');
    expect(testEtendu(cueillette.getState())).toMatchObject({ drCible: dr });
    jouerLeRound(cueillette, dr - 1);
    expect(recus(cueillette)).toEqual([]);
    jouerLeRound(cueillette, 1);
    expect([recus(cueillette), bourse(cueillette, 'h')]).toEqual([[NAUSEE], 200]);
  });
});
