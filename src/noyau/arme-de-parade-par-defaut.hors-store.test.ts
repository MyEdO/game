/**
 * L'arme de la Parade non déclarée : l'arme de mêlée tenue qui pare le mieux, les Mains nues sans elle ; la fenêtre n'offre
 * aucune arme à distance. LDB 13 l.123 ; LDB 62 l.28, l.149 ; #6033 ; #2755
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { defaultParryWeapon } from '../engine/modeDeCombat';
import { isUnarmed } from '../engine/items/arme';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { MELEE, poser } from './combatDeTest.testkit';
import { openAttackCascade } from './combat/attaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 50, hand: 'main', uid: 'arc', qualities: [] };
const EPEE: Weapon = { ...MELEE, uid: 'epee', hand: 'main' };
const DAGUE: Weapon = { ...MELEE, label: 'Dague', uid: 'dague', hand: 'secondaire' };

/** `camp` frappé au contact, armé de `weapons` ; l'attaque de l'adversaire est ouverte et jetée. */
function frapper(camp: 'groupe' | 'ennemis', weapons: Weapon[], skills: Combatant['skills'] = []) {
  const banc = ouvrirLeBanc();
  const adverse = camp === 'groupe' ? 'ennemis' : 'groupe';
  const frappeur = combattantDeTest({ id: 'frappeur', camp: adverse, porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 0 }, weapons: [{ ...EPEE, uid: 'lame' }] });
  const defenseur: Combatant = combattantDeTest({
    id: 'defenseur', camp, porteurDeFiche: FICHE_DE_TEST, pos: { x: 0, y: 0 }, weapons, skills, wounds: blessuresDeBase(60), characteristics: { 'capacite-de-combat': 60, agilite: 5 },
  });
  poser(banc, [frappeur, defenseur], frappeur.id);
  imposerLesD100(20, 40);
  openAttackCascade(banc.getState, banc.setState, { attackerId: frappeur.id, targetId: defenseur.id, location: null, result: null, weaponUid: 'lame' }, fixtureText('Attaque'), 'action/attaquer');
  if (adverse === 'groupe') lancerLAttaque(banc.getState());
  return banc;
}

describe('arme de parade par défaut', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('un défenseur conduit par la machine, l’arc en première arme, pare de son épée', () => {
    const res = attaqueEnCours(frapper('ennemis', [ARC, EPEE]).getState())!.result!;
    expect(res.defenderDetail?.mode, 'prémisse : il pare').toBe('parade');
    expect(res.parryWeapon?.uid).toBe('epee');
  });

  it('il pare de sa meilleure arme quel que soit son rang, et l’issue la nomme (#2755)', () => {
    const lame: Weapon = { ...EPEE, subType: 'base' };
    const targe: Weapon = { ...MELEE, label: 'Targe', uid: 'targe', subType: 'parade', shield: true, hand: 'secondaire' };
    const adresse = [{ id: 'corps-a-corps', spec: 'parade', advances: 20 }] as Combatant['skills'];
    for (const armes of [[lame, targe], [targe, lame]]) {
      const res = attaqueEnCours(frapper('ennemis', armes, adresse).getState())!.result!;
      expect(res.parryWeapon?.uid).toBe('targe');
      expect(res.defenderDetail?.label).toBe('Parade (Targe)');
    }
  });

  it('la main secondaire et les DR de l’arme comptent dans la comparaison (LDB 62 l.149)', () => {
    const gauche: Weapon = { ...EPEE, uid: 'gauche', hand: 'secondaire' };
    const lourde: Weapon = { ...EPEE, uid: 'lourde', qualities: [{ id: 'desequilibree' }] };
    expect(defaultParryWeapon(combattantDeTest({ weapons: [gauche, EPEE] })).uid).toBe('epee');
    expect(defaultParryWeapon(combattantDeTest({ weapons: [lourde, EPEE] })).uid).toBe('epee');
  });

  it('les Mains nues ne parent qu’en dernier recours', () => {
    const poings: Weapon = { ...MELEE, label: 'Poings', uid: 'poings', unarmed: true, subType: 'bagarre' };
    const c = combattantDeTest({ weapons: [poings, { ...EPEE, subType: 'base' }], skills: [{ id: 'corps-a-corps', spec: 'bagarre', advances: 30 }] as Combatant['skills'] });
    expect(defaultParryWeapon(c).uid).toBe('epee');
  });

  it('sans arme de mêlée, il pare à Mains nues', () => {
    const res = attaqueEnCours(frapper('ennemis', [ARC]).getState())!.result!;
    expect(res.defenderDetail?.mode, 'prémisse : il pare').toBe('parade');
    expect(isUnarmed(res.parryWeapon!)).toBe(true);
  });

  it('l’arme tenue que le défenseur déclare reste la sienne', () => {
    const c = combattantDeTest({ weapons: [ARC, EPEE, DAGUE] });
    expect(defaultParryWeapon(c, undefined, 'dague').uid).toBe('dague');
    expect(defaultParryWeapon(c, undefined, 'absente').uid).toBe('epee');
  });

  it('la fenêtre de défense offre les seules armes de mêlée, la première choisie', () => {
    const banc = frapper('groupe', [ARC, EPEE, DAGUE]);
    banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
    const { armeDeParade, parade } = fenetreDeDefense(banc.getState())!;
    expect(armeDeParade?.options.map((o) => o.valeur)).toEqual(['epee', 'dague']);
    expect(armeDeParade?.choisie).toBe('epee');
    expect(parade.uid).toBe('epee');
  });

  it('la Maladresse d’une Esquive porte sur l’arme principale tenue, fût-elle à distance (LDB 14 l.13)', () => {
    const banc = frapper('groupe', [ARC, EPEE]);
    banc.getState().jetRegler('cascade', 'reaction', 'esquive', idDeLaDefense(banc.getState()));
    imposerLesD100(99);
    jouerLaDefense(banc.getState);
    const reprises = banc.getState().pendingCascade?.participants.flatMap((e) => (e.casse?.reprise.mode === 'oups' ? [e.casse.reprise.weapon.uid] : []));
    expect(reprises).toEqual(['arc']);
  });
});
