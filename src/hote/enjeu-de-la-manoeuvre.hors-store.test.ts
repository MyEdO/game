/** L'enjeu d'une manœuvre se lit au détail du jet qui la joue, à l'attaque comme à la défense. LDB 85 l.237. MyEdO/game#2617 */
import { expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { poserLElan } from '../engine/elan';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from '../noyau/banc.testkit';
import { openAttackCascade } from '../noyau/combat/attaque';
import { heroFaceAUnEnnemi } from '../noyau/combatDeTest.testkit';
import type { AttaqueDue } from '../noyau/pendings/attaque';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { testScene } from '../scenes/scene.testkit';

const ENJEU = 'Enjeu de la queue.';
const SOURCE = { book: 'LDB', page: 0 };
poserLeDataset('maneuvers', (livre) => [...livre,
  { id: 'queue-de-test', type: 'maneuvers', label: 'Queue', kind: 'caudale', activation: 'free', stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', coutEnAvantage: 0, effects: [], rendu: null, source: SOURCE, stakeForm: 'descripteur', stake: ENJEU },
] as never);
poserLeDataset('traits', (livre) => [...livre, { id: 'fauve-de-test', type: 'traits', label: 'Fauve', grantsManeuvers: [{ id: 'queue-de-test' }], source: SOURCE }] as never);

/** Le détail des jets de la fenêtre d'une attaque du héros ou de l'ennemi. */
function details(attaquant: 'héros' | 'ennemi', plus: Partial<AttaqueDue>): (string | null)[] {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  for (const c of [H, E]) { c.traits = [{ id: 'fauve-de-test', value: 5 }]; poserLElan(c, 5); }
  H.engagedWith = [E.id]; E.engagedWith = [H.id];
  banc.getState().ensemencerLeTirage(7);
  const [de, sur] = attaquant === 'héros' ? [H, E] : [E, H];
  openAttackCascade(banc.getState, banc.setState, { attackerId: de.id, targetId: sur.id, location: null, result: null, ...plus } as AttaqueDue, fixtureText('Attaque'), 'action/attaquer');
  const s = banc.getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const corps = fenetreDuCombat(s, p, fenetre, zonesDeLEcran(s, p, fenetre, null, null, []))['fenetre.corps']!;
  return corps.flatMap((e) => (e.type === 'jet' && e.id === (attaquant === 'héros' ? 'jet' : 'defense/jet') ? [e.detail] : []));
}

it.each(['héros', 'ennemi'] as const)('attaque du %s : la manœuvre dit son enjeu au détail du jet, une frappe ordinaire n’en dit rien', (attaquant) => {
  const [manoeuvre] = details(attaquant, { freeManeuverId: 'queue-de-test' }), [frappe] = details(attaquant, {});
  expect(manoeuvre?.split('\n')).toContain(ENJEU);
  expect(frappe).not.toBeNull();
  expect(frappe).not.toContain(ENJEU);
});
