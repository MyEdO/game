/** CRB 038 l.144+210+272-284+298. */
import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { consolidateAmputations, permanentAmputations, tickTraumaRecovery } from './evolutionDesTraumas';
import { poserLesSequelles } from './trauma';
import { partieDuBrasInutilisable, prosthesisCancels } from './bras';
import { peutTenter } from './skills';
import { drDePrise } from './sequellesDuTest';
import { sansEsquive } from './jambes';
import { effectiveMovement } from './encumbrance';
import type { Combatant, HitLocation, ItemInstance } from './types';
import { effectiveChar } from './characteristics';
import { TAILLES_DU_BANC } from './tailles.testkit';
import { poserLInventaire } from './items/pose';

const source = { book: 'livre-de-base', page: 1 };
type Fiche = NonNullable<LivreDeTest['traumas.json']>[number];
const fiche = (id: string, effetCrb: Fiche['effetCrb'], cumul?: Fiche['cumul']): Fiche => ({ id, type: 'traumas', label: id, desc: 'Témoin', amputation: true, source, effetCrb, cumul });
const livre: LivreDeTest = {
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [
    { id: 'pas-du-temoin', type: 'skills', label: 'Pas du témoin', characteristic: 'agilite', acces: 'base', source,
      movement: true, sollicitation: 'appuisIndispensables' },
    { id: 'esquive', type: 'skills', label: 'Sans appuis requis', characteristic: 'agilite', acces: 'base', source, movement: true },
  ],
  'encumbranceTiers.json': [{
    id: 'leger', type: 'encumbranceTiers', label: 'Test', source,
    tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, travelFatigue: 0, extenueSupplementaire: 0, immobile: false,
  }],
  'traumas.json': [
    fiche('doigt-ampute', { atteinte: 'doigts', seuilEscalade: 5 }, { portee: 'localisation', escalade: { atLeast: 4, versTraumaId: 'main-bras-ampute', mode: 'remplace' } }),
    { ...fiche('main-bras-ampute', { atteinte: 'main', ops: [{ op: 'maxWeaponHands', hands: 1 }] }), ops: [{ op: 'maxWeaponHands', hands: 1 }] },
    fiche('orteil-ampute', { atteinte: 'orteils' }, { portee: 'localisation' }),
    fiche('membre-inferieur-ampute', { atteinte: 'pied', ops: [{ op: 'moveScale', num: 1, den: 2 }] }),
    fiche('perte-du-temoin', { atteinte: 'dents' }, { portee: 'porteur' }),
  ],
};
const cat = composer(livre, { coeur: '5e', regles: {} });
function perdre(c: Combatant, id: string, loc: HitLocation, n = 1): void {
  poserLesSequelles(c, permanentAmputations([id], loc, n, cat), cat);
  consolidateAmputations(c, cat);
}

it('quatre doigts interdisent la main, cinq la retirent et une seule fois', () => {
  const c = combattantDeTest();
  perdre(c, 'doigt-ampute', 'brasD', 3);
  expect(drDePrise(c, { hand: 'main' })).toMatchObject([{ dr: -3, ref: { category: 'traumas', id: 'doigt-ampute' } }]);
  expect(partieDuBrasInutilisable(c, 'main')).toBeUndefined();
  perdre(c, 'doigt-ampute', 'brasD');
  expect(partieDuBrasInutilisable(c, 'main')).toBe('main');
  expect(partieDuBrasInutilisable(c, 'secondaire')).toBeUndefined();
  expect(c.traumas?.map((t) => t.traumaId)).toEqual(['doigt-ampute']);
  perdre(c, 'doigt-ampute', 'brasD');
  expect(c.traumas?.map((t) => t.traumaId)).toEqual(['main-bras-ampute']);
  expect(consolidateAmputations(c, cat)).toEqual([]);
});

it('les orteils comptent dans le pied du même côté, le deuxième pied ne retire que cinq points', () => {
  const c = combattantDeTest({ movement: 5, characteristics: { agilite: 48, 'capacite-de-combat': 35 } });
  perdre(c, 'orteil-ampute', 'jambeG', 3);
  expect(c.characteristics.agilite).toBe(45);
  perdre(c, 'membre-inferieur-ampute', 'jambeG');
  expect([effectiveMovement(c, cat), c.characteristics.agilite, sansEsquive(c)]).toEqual([3, 38, false]);
  perdre(c, 'membre-inferieur-ampute', 'jambeD');
  consolidateAmputations(c, cat);
  expect([effectiveMovement(c, cat), c.characteristics.agilite, c.characteristics['capacite-de-combat']]).toEqual([1, 33, 20]);
});

it('la prothèse portée rend la Sociabilité que les dents ont prise à la base, et la reprend ôtée (CRB 098 l.28)', () => {
  const c = combattantDeTest({ characteristics: { sociabilite: 40 } });
  perdre(c, 'perte-du-temoin', 'tete', 6);
  const sociabilite = () => effectiveChar(c, 'sociabilite', cat);
  expect([c.characteristics.sociabilite, sociabilite()]).toEqual([37, 37]);
  c.traumas![0].prosthesis = [{ id: 'dents-du-temoin', cancels: 'all' }];
  poserLInventaire(c, [{ uid: 'dents', trappingId: 'dents-du-temoin', label: 'Dents du témoin', equipped: true } as ItemInstance]);
  expect([c.characteristics.sociabilite, sociabilite()]).toEqual([37, 40]);
  c.items![0].equipped = false;
  expect(sociabilite()).toBe(37);
});

it('une prothèse entraînée rend l’usage du pied, jamais la CC ni l’Agilité que sa perte a prises (CRB 098 l.22 ; CRB 038 l.276)', () => {
  const c = combattantDeTest({ characteristics: { agilite: 48, 'capacite-de-combat': 35 } });
  perdre(c, 'membre-inferieur-ampute', 'jambeG');
  c.traumas![0].prosthesis = [{ id: 'jambe-du-temoin', cancels: 'movement' }];
  poserLInventaire(c, [{ uid: 'jambe', trappingId: 'jambe-du-temoin', label: 'Jambe du témoin', equipped: true, prosthesisTrained: true } as ItemInstance]);
  expect([effectiveChar(c, 'agilite', cat), effectiveChar(c, 'capacite-de-combat', cat)]).toEqual([38, 25]);
});

it('une prothèse sert un membre perdu, deux en demandent deux (CRB 098 l.22-26)', () => {
  const c = combattantDeTest();
  perdre(c, 'membre-inferieur-ampute', 'jambeG');
  perdre(c, 'membre-inferieur-ampute', 'jambeD');
  for (const t of c.traumas!) t.prosthesis = [{ id: 'jambe-du-temoin', cancels: 'movement' }];
  const jambe = (uid: string) => ({ uid, trappingId: 'jambe-du-temoin', label: 'Jambe du témoin', equipped: true, prosthesisTrained: true }) as ItemInstance;
  const servies = () => c.traumas!.map((t) => prosthesisCancels(c, t, 'movement'));
  poserLInventaire(c, [jambe('une')]);
  expect(servies()).toEqual([true, false]);
  poserLInventaire(c, [...(c.items ?? []), jambe('deux')]);
  expect(servies()).toEqual([true, true]);
});

it('à échéance le pied perdu débite la base, la jambe inutilisable interdit aussi l’Esquive', () => {
  const c = combattantDeTest({ characteristics: { agilite: 15 }, charAdvances: { agilite: 5 },
    traumas: [{ uid: 'plaie', label: 'Pied', location: 'jambeG', amputateAfterDays: 2, amputateSequel: 'membre-inferieur-ampute' }] });
  tickTraumaRecovery(c, 2, () => { throw new Error('Résistance imprévue'); }, cat);
  expect([c.characteristics.agilite, c.charAdvances?.agilite, sansEsquive(c)]).toEqual([0, 0, false]);
  c.traumas?.push({ uid: 'jambe', label: 'Jambe', location: 'jambeD', crb: true, membreInutilisable: 'jambe' });
  expect(sansEsquive(c)).toBe(true);
});

it('l’interdiction d’un Test actif suit les appuis requis par sa fiche', () => {
  const skill = { id: idDeFixtureSousCatalogue('skill', 'pas-du-temoin', undefined, cat) };
  const c = combattantDeTest();
  expect(peutTenter(c, { skill }, cat)).toBe(true);
  c.traumas = [{ uid: 'jambe', label: 'Jambe', location: 'jambeD', crb: true, membreInutilisable: 'jambe' }];
  expect(peutTenter(c, { skill }, cat)).toBe(false);
  expect(peutTenter(c, { skill: { id: 'esquive' } }, cat)).toBe(true);
});

it('ne débite que les nouvelles paires de dents', () => {
  const c = combattantDeTest({ characteristics: { sociabilite: 40 } });
  perdre(c, 'perte-du-temoin', 'tete', 3);
  perdre(c, 'perte-du-temoin', 'tete', 2);
  expect(c.characteristics.sociabilite).toBe(38);
});
