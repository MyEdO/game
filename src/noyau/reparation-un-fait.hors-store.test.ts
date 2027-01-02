/**
 * La réparation, un fait (#4574, #6952) : réparer un objet chez l'artisan dit la dépense par le fait `argent` du
 * porteur, puis l'objet remis en état par le fait `objet` `reparee`. LDB 62 l.133 ; LDB 63 l.62
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MOIS_DE_FIXTURE, saisonsDuCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { nomDe } from '../engine/nom';
import { verserEnBourse } from './bourse.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import type { ItemInstance } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 1 };
const catalogue = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'reglesOptionnelles.json': [...LIVRE_DE_SCENE['reglesOptionnelles.json'],
    { type: 'reglesOptionnelles', id: 'marche-fonds-part', label: 'Fonds du marchand', maison: 'Règle de fixture.', group: 'Commerce', kind: 'number', default: 0 } as never,
    { type: 'reglesOptionnelles', id: 'conserver-les-apparences', label: 'Conserver les apparences', citation: 'LDB 08 l.93-101', group: 'Social', kind: 'flag', default: false }],
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: 'bourse', type: 'trappings', label: 'Bourse de fixture', accord: 'feminin', categorie: 'trapping', subType: null, availability: null, price: null, qualities: [], source,
  }, {
    id: 'lame-de-fixture', type: 'trappings', label: 'Lame de fixture', accord: 'feminin', categorie: 'melee', subType: null, availability: 'commune',
    qualities: [], price: { gold: 0, silver: 0, brass: 1200 }, source, damage: { plusBF: true, flat: 4 },
  }],
  'calendarMonths.json': MOIS_DE_FIXTURE,
  'weather.json': { id: 'weather', type: 'weather', label: 'Météo de fixture', physicalTestChars: [], conditions: [], temperatures: [], precipitations: [], visibilites: [], vents: [],
    saisons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, temps: { id: 'beau' } }]) },
  'merchants.json': [{ id: 'artisan-de-fixture', type: 'merchants', label: 'Artisan de fixture', categorie: { categories: ['melee'] }, resaleRate: 0.5, bargainSkill: 45 }],
});

describe('marchand.reparer dit la dépense et l’objet remis en état par leurs faits (LDB 62 l.133)', () => {
  it('lame au prix de fixture de 1200 sous, 1 Dégât : argent −120 sous, puis objet réparé', () => {
    const banc = ouvrirLeBanc({ catalogue });
    const lame = { uid: 'l1', trappingId: 'lame-de-fixture', label: fixtureText('Lame de fixture'), kind: 'melee', damage: { plusBF: true, flat: 4 },
      damageTaken: 1, qualities: [], enc: 1, equipped: false } as ItemInstance;
    const h = combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', conditions: [], advantage: elanFixe(0), wounds: blessuresDeBase(12), items: [lame] });
    const scene = emptyScene('echoppe-de-fixture', 4, 4);
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'artisan-de-fixture' }, settlement: 'ville', guild: false, marketMode: 'sans-disponibilite', tenirComptes: false } });
    banc.setState({ party: [h], scene });
    verserEnBourse(banc.getState, banc.setState, 'h1', { gold: 5, silver: 0, brass: 0 });
    banc.getState().ouvrirLeMarchand('pnj');
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('marchand', 'reparer', 'l1');
    const H = { cible: 'h1', camp: 'groupe' } as const;
    expect(entrees).toEqual([
      { sorte: 'fait', fait: { genre: 'argent', ...H, valeur: -120 }, nom: nomDe(h), source: { libelle: t('mf.reparation') } },
      { sorte: 'fait', fait: { genre: 'objet', ...H, objet: { id: 'lame-de-fixture', nom: 'Lame de fixture' }, issue: 'reparee', valeur: 1 }, nom: nomDe(h) },
    ]);
  });
});
