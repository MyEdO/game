import { maladieAuxDes } from '../engine/maladie.testkit';
/**
 * Un objet RÉUTILISABLE ne se consomme pas à l'usage (#6280) : le geste `utiliserLObjet` joue son effet et l'objet reste
 * à son porteur ; refusé sans objet, il reste aussi. Un outil qui soigne une maladie ne retire que celle qu'il vise.
 * LDB 67 l.13 ; MSR 53 l.19 ; LDB 13 l.106
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

type ObjetDuBanc = Extract<NonNullable<LivreDeTest['trappings.json']>[number], { categorie: 'trapping' }>;
type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const base = livreDe(catalogueDuBanc());
const vide = catalogueDeTest({});
const poux = idDeFixtureSousCatalogue('maladie', 'poux-fixture', undefined, vide);
const autre = idDeFixtureSousCatalogue('maladie', 'autre-fixture', undefined, vide);
const maladie = (id: string): MaladieDuBanc => ({
  id, type: 'maladies', label: id, source, contractDifficulty: 'accessible',
  incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: 'jusquAuTraitement', symptoms: [],
});
const objet = (id: string, champs: Pick<ObjetDuBanc, 'consumable' | 'reutilisable'>): ObjetDuBanc => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...champs,
});
const catalogue = catalogueDeTest({
  ...base,
  'maladies.json': [...(base['maladies.json'] ?? []), maladie(poux), maladie(autre)],
  'trappings.json': [
    ...(base['trappings.json'] ?? []),
    objet('potion-du-banc', {
      consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'cureDisease', disease: { id: poux } }] } },
    }),
    objet('outil-du-banc', {
      reutilisable: true,
      consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'cureDisease', disease: { id: poux } }] } },
    }),
    objet('trousse-du-banc', {
      reutilisable: true,
      consumable: {
        kind: 'test', test: { skill: { id: 'resistance' }, label: 'Trousse du banc' },
        reussite: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'removeCondition', id: { id: 'extenue' }, all: true }] } },
        echec: { kind: 'sequence', etapes: [] },
      },
    }),
  ],
});

/** Un banc dont le héros porte l'objet `trappingId` (uid `objet`), sa fiche ajustée par `fiche`. */
function avecLObjet(trappingId: string, fiche: (h: Combatant) => void = () => {}): Banc {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe' });
  poserLInventaire(h, [{ ...itemFromTrappingById(trappingId, idsDeTest, undefined, undefined, catalogue)!, uid: 'objet' }]);
  fiche(h);
  return ouvrirLeBanc({ catalogue, etat: { party: [h] } });
}
const heros = (banc: Banc) => banc.getState().party[0];
const garde = (banc: Banc) => heros(banc).items?.some((i) => i.uid === 'objet');
const porte = (...ids: string[]) => (h: Combatant) => {
  h.diseases = ids.map((id) => maladieAuxDes(id, desDuTest, { incubation: 'instant' }, catalogue)!);
};

describe('L’usage d’un objet dit sa conséquence sur les biens (LDB 13 l.106)', () => {
  it('la potion consommée : l’évènement du geste porte EXACTEMENT sa perte, sous l’action d’usage', () => {
    const banc = avecLObjet('potion-du-banc', porte(poux));
    const journal = capterLesEntrees(banc);
    const potion = heros(banc).items![0];
    banc.actions.utiliserLObjet('objet');
    expect(garde(banc), 'la potion est bue').toBe(false);
    expect(journal, 'le geste dit la perte, puis la potion sa guérison, sourcée à la potion (LDB 20 l.13)').toEqual([
      entreeDeFait(heros(banc), faitDePossession(heros(banc), objetPossede(potion), -1), { entite: { kind: 'action', id: 'usage-objet' } }),
      entreeDeFait(heros(banc), { genre: 'maladie', cible: 'h', camp: 'groupe', id: poux, issue: 'guerie', valeur: -1 }, { entite: { kind: 'objet', id: 'potion-du-banc' }, libelle: fixtureText('potion-du-banc') }),
    ]);
  });

  it('l’outil réutilisable : le geste seul, aucun bien perdu', () => {
    const banc = avecLObjet('outil-du-banc', porte(poux));
    const journal = capterLesEntrees(banc);
    banc.actions.utiliserLObjet('objet');
    expect(journal[0]).toEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'utiliser', objet: { id: 'outil-du-banc', nom: 'outil-du-banc' } } });
  });
});

describe('Objet réutilisable — l’usage ne le consomme pas', () => {
  it('l’outil guérit la maladie qu’il vise, et reste', () => {
    const banc = avecLObjet('outil-du-banc', porte(autre, poux));
    banc.actions.utiliserLObjet('objet');
    expect((heros(banc).diseases ?? []).map((d) => d.id)).toEqual([autre]);
    expect(garde(banc), 'l’outil reste').toBe(true);
  });

  it('sans la maladie visée, l’usage est refusé et l’outil reste', () => {
    const banc = avecLObjet('outil-du-banc', porte(autre));
    banc.actions.utiliserLObjet('objet');
    expect((heros(banc).diseases ?? []).map((d) => d.id)).toEqual([autre]);
    expect(garde(banc), 'l’outil reste').toBe(true);
  });

  it('la trousse à Test reste après usage', () => {
    const banc = avecLObjet('trousse-du-banc', (h) => poserLEtat(h, 'extenue', 1, catalogueDuProcessus()));
    const avant = banc.getState().journal.length;
    banc.actions.utiliserLObjet('objet');
    expect(banc.getState().journal.slice(avant)).toContainEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'utiliser', objet: { id: 'trousse-du-banc', nom: 'trousse-du-banc' } } });
    expect(garde(banc), 'la trousse reste').toBe(true);
  });
});
