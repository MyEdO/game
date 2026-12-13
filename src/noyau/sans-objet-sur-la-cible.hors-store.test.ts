/**
 * Les ops qui se jugent sur leur seule cible (arme tenue à enchanter, cuir à user, Trait psychologique à suspendre,
 * Compétence de la divinité) sont `opSansObjet` : l'IA ne les valorise pas sur une cible où elles n'ont rien à viser,
 * et un consommable dont l'effet n'aurait rien à changer au buveur est refusé, l'objet gardé (#6720, #4832).
 * LDB 72 l.24 ; LDB 42 l.145 ; LDB 47 l.238
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromGive } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { opValue } from './monde/aiSpellValue';
import type { GameOp } from '../engine/ops';
import { humanizeSansObjet } from './codex/humanize';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';

describe('l’IA ne valorise pas une op sans objet sur sa cible (#6720)', () => {
  /** MUTATION : retirer le `case 'damageArmour'` d'`opSansObjet` (`engine/ops.ts`) — le cuir absent vaut encore. */
  it.each<GameOp>([
    { op: 'augmentWeapon', addQualities: ['magique'] },
    { op: 'damageArmour', material: 'cuir' },
    { op: 'suppressPsych' },
    { op: 'deitySkillMod', mod: -10, pick: 'all', durationHours: 1 },
  ])('$op sur une cible où elle n’a rien à viser vaut 0', (o) => {
    const lanceur = combattantDeTest({ id: 'lanceur' });
    const cible = combattantDeTest({ id: 'cible', kind: 'ennemi' });
    expect(opValue(o, lanceur, cible, { refEnemy: null, horizon: 1, catalogue: catalogueDuBanc() })).toBe(0);
  });
});

describe('un consommable sans objet sur le buveur est refusé, l’objet gardé (#6720, #4832)', () => {
  /** MUTATION : retirer le `case 'augmentWeapon'` d'`opSansObjet` (`engine/ops.ts`) — l'huile se boit pour rien. */
  it('une huile d’arme, sans arme tenue', () => {
    const cat = catalogueDuBanc();
    const huile = objetDeCampagne({
      id: 'huile-du-narratif', label: 'Huile du narratif', categorie: 'trapping', subType: null,
      consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'augmentWeapon', addQualities: ['magique'] }] } },
    }, cat);
    const narratif = { ...emptyNarratif(), objets: [huile] };
    const objet = { ...itemFromGive({ trappingId: huile.id }, idsDeTest, undefined, objetDuNarratif(narratif, cat)), uid: 'huile-1' };
    const h = combattantDeTest({ id: 'buveur', label: 'Buveur', kind: 'heros', items: [objet] });
    const banc = ouvrirLeBanc({ etat: { party: [h], campaignNarratif: narratif } });
    const dit = ditParLeGeste(banc, () => banc.getState().utiliserLObjet('huile-1'));
    expect(dit.journal).toEqual([]);
    expect(dit.refus).toBe(t('cs.consommableSansObjet', { raison: humanizeSansObjet({ op: 'augmentWeapon' }, nomDe(h), cat), item: 'Huile du narratif' }));
    expect(banc.getState().party[0].items?.map((i) => i.uid)).toEqual(['huile-1']);
  });
});
