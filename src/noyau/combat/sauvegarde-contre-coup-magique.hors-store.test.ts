/** Une sauvegarde de Trait que les coups magiques percent, et une autre qui les arrête. CRB 115 l.88 ; LDB 85 l.278 ; TOS 17 l.35 */
import { describe, expect, it } from 'vitest';
import { seuilsDeSauvegarde, TABLES, type HitModifier, type LectureDeTouche } from './hitModifiers';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { Weapon } from '../../engine/types';
import { composerLeJeu } from '../../hote/catalogue';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-test', page: 1 };
const catalogue = catalogueDeTest({ 'traits.json': [
  { id: 'sauf-magie', type: 'traits', label: 'Sauf magie', desc: 'Trait de la fixture.', source, indice: { label: 'Indice' }, capabilities: { wardSave: true, wardSaveUnlessKeyword: 'magic' } },
  { id: 'tout-coup', type: 'traits', label: 'Tout coup', desc: 'Trait de la fixture.', source, indice: { label: 'Indice' }, capabilities: { wardSave: true } },
  { id: 'proie', type: 'traits', label: 'Proie', desc: 'Trait de la fixture.', source, capabilities: { wardSaveLostToEngaged: ['marque-de-slaanesh'] } },
  { id: 'marque-de-slaanesh', type: 'traits', label: 'Marque', desc: 'Trait de la fixture.', source },
] });

describe('seuilsDeSauvegarde — le coup magique', () => {
  const attaquant = combattantDeTest({ id: 'a' });
  const cible = combattantDeTest({ id: 'c', traits: [{ id: 'sauf-magie', value: 8 }, { id: 'tout-coup', value: 9 }] });
  const seuils = (coupMagique: boolean) => seuilsDeSauvegarde([attaquant, cible], attaquant, cible, 'melee', null, { types: [], magique: coupMagique, provenance: 'melee' }, 'corps', catalogue).map((s) => s.indice);

  it('un coup ordinaire : les deux sauvegardes s’offrent', () => expect(seuils(false)).toEqual([8, 9]));
  it('un coup magique : seule s’offre celle qui ne l’exclut pas', () => expect(seuils(true)).toEqual([9]));
});

describe('la touche dit son coup magique', () => {
  const jeu = composerLeJeu({ regles: {}, coeur: '5e' });
  const arme = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, jeu)! as unknown as Weapon;
  const cible = combattantDeTest({ id: 'c', traits: [{ id: 'demoniaque', value: 8 }] });
  const sauvegarde: HitModifier = TABLES.modificateursDeTouche.find((m) => m.id === 'ward-saves')!;
  const seuils = (l: Pick<LectureDeTouche, 'attaque' | 'weapon'>, traits: { id: string }[] = []) => sauvegarde.toucher({
    ...l, attacker: combattantDeTest({ id: 'a', traits }), target: cible, differe: false, etat: { battle: null, scene: null, catalogue: jeu } as unknown as LectureDeTouche['etat'],
    res: { hit: true, attackerRoll: 11, netSL: 1, critical: false, advantageTo: null, defenderDefeated: false, woundsLost: 3, issue: { genre: 'manque' } } as unknown as LectureDeTouche['res'],
  }).seuils?.length ?? 0;

  it('l’arme, l’auteur ou le Projectile magique perce la sauvegarde du Démoniaque ; un coup ordinaire, non', () => {
    expect([
      seuils({ attaque: 'melee', weapon: arme('dague') }), seuils({ attaque: 'distance', weapon: arme('dague') }),
      seuils({ attaque: 'melee', weapon: arme('epee-de-peste') }), seuils({ attaque: 'melee', weapon: arme('dague') }, [{ id: 'magique' }]), seuils({ attaque: 'magique' }),
    ]).toEqual([1, 1, 0, 0, 0]);
  });
});

describe('seuilsDeSauvegarde — au contact du porteur d’un Trait redouté', () => {
  const marque = combattantDeTest({ id: 'm', traits: [{ id: 'marque-de-slaanesh' }] });
  const autre = combattantDeTest({ id: 'a' });
  const seuils = (engagedWith: string[], traits = [{ id: 'tout-coup', value: 8 }, { id: 'proie' }]) => {
    const cible = combattantDeTest({ id: 'c', traits, engagedWith });
    return seuilsDeSauvegarde([marque, autre, cible], autre, cible, 'melee', null, { types: [], magique: false, provenance: 'melee' }, 'corps', catalogue).map((s) => s.indice);
  };

  it('Engagée avec lui, la cible perd sa sauvegarde, contre tout attaquant', () => expect(seuils(['m'])).toEqual([]));
  it('Engagée avec un autre, ou sans le Trait qui le redoute, elle la garde', () => expect([seuils(['a']), seuils(['m'], [{ id: 'tout-coup', value: 8 }])]).toEqual([[8], [8]]));
});
