/** Le double raté que la fenêtre d'une Maladresse dit est celui du Test joué, jamais le jet de la touche déviée.
 *  LDB 14 l.19, l.116 ; LDB 62 l.315 ; CRB 036 l.203 ; #7853 */
import { expect, it } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { Weapon } from '../engine/types';
import { catalogueDuJeu5e, ouvrirLeBanc } from '../noyau/banc.testkit';
import { imposerLesD100 } from '../noyau/battleRng.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from '../noyau/cascade.testkit';
import { MELEE, poser } from '../noyau/combatDeTest.testkit';
import { openAttackCascade } from '../noyau/combat/attaque';
import { t } from '../i18n';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { attaqueEnCours } from '../noyau/combat/attaqueEnCours';
import { lancerLAttaque } from '../noyau/attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, uid: 'arc', qualities: [{ id: 'dangereuse' }] };

it('au 5e, la Maladresse d’un tir dévié dit le 91 du Test joué, pas le 19 de la touche', () => {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
  const { getState, setState } = banc;
  const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0]) => combattantDeTest({ id, camp: 'groupe', pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }], ...over });
  const A = mk('A', 0, { weapons: [ARC], skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 25 }] });
  const B = mk('B', 6, { camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, engagedWith: ['C'] });
  const C = mk('C', 7, { engagedWith: ['B'] });
  poser(banc, [A, B, C], A.id);
  openAttackCascade(getState, setState, { attackerId: A.id, targetId: B.id, location: null, result: null, weaponUid: ARC.uid, tirImmobile: true }, fixtureText('Attaque'), 'action/attaquer');
  imposerLesD100(19);
  lancerLAttaque(getState());
  expect(attaqueEnCours(getState()), 'prémisse : un double raté').toMatchObject({ targetId: 'B', result: { attackerRoll: 91 } });
  getState().jetValider('cascade');
  const courante = () => { const pc = getState().pendingCascade; return pc?.participants[pc.cursor]?.kind; };
  expect(getState().battle!.log, 'prémisse : dévié sur C').toContainEqual(expect.objectContaining({ kind: 'tir', targetId: 'C', entree: expect.objectContaining({ incidents: [{ genre: 'tirDevieDansLaMelee' }] }) }));
  for (let k = 0; k < 10 && courante() && courante() !== 'jetDeMaladresse'; k++) avanceEtapeCascade(getState, poseSurDeNonTombe(1));
  expect(courante(), 'prémisse').toBe('jetDeMaladresse');
  const s = getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const corps = JSON.stringify(fenetreDuCombat(s, p, fenetre, zonesDeLEcran(s, p, fenetre, null, null, []))['fenetre.corps']);
  expect(corps).toContain(t('ecran.maladresse.cause', { jet: '91' }));
  expect(corps).not.toContain(t('ecran.maladresse.cause', { jet: '19' }));
});
