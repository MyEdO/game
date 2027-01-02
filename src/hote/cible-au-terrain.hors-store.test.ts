/** La fenêtre dont le geste est de désigner une cible sur le terrain dit cette consigne et laisse jouer sur le plateau ; ses issues sans titre. MyEdO/game#7801 ; MyEdO/game#7026 */
import { expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { MELEE, poser } from '../noyau/combatDeTest.testkit';
import { runFlow } from '../noyau/effets/effets';
import { t } from '../i18n';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { NOM_DE_VERBE } from './verbes.generated';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreDuCombat, seJoueAuTerrain } from './fenetreDeCombat';
import { fenetreADessiner } from './gestes';
import { consigneDeLaCarte, consigneDuGesteArme, projeter } from './projection';

it('l’Enchaînement ne montre que sa consigne et le geste qui l’arrête', () => {
  const banc = ouvrirLeBanc();
  const mk = (id: string, x: number, camp: 'groupe' | 'ennemis') => combattantDeTest({ id, camp, pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }] });
  poser(banc, [mk('A', 1, 'groupe'), mk('B', 0, 'ennemis'), mk('C', 2, 'ennemis')], 'A');
  banc.setState({ pendingCleave: { attackerId: 'A', hitIds: ['B'], count: 1 } as never });
  const s = banc.getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const zones = zonesDeLEcran(s, p, fenetre, null, null, []), vue = fenetreDuCombat(s, p, fenetre, zones);
  expect(zones['fenetre.gestes'].map((g) => g.type), 'prémisse : le clic du terrain est un geste de la fenêtre').toContain('formulaire');
  expect(vue['fenetre.corps'].map((e) => e.type === 'ligne' && e.texte)).toEqual([consigneDeLaCarte(s)]);
  expect(vue['fenetre.gestes'].map((g) => 'jeu' in g && 'type' in g.jeu && g.jeu.type)).toEqual([NOM_DE_VERBE.fenetreFermer]);
  expect(seJoueAuTerrain(s, zones)).toBe(true);
});

it('une issue sans titre ne se dit un échec que si elle en est un', () => {
  const banc = ouvrirLeBanc({ etat: { party: groupeDeScenario(idsDeTest, ['soldat']) } });
  runFlow(banc.getState, banc.setState, { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire', label: 'Force' }, reussite: EMPTY_FLOW, echec: { kind: 'effet', effet: { type: 'setFlag', flag: 'rate' } } });
  const s = banc.getState(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
  const zones = zonesDeLEcran(s, p, fenetre, null, null, []);
  const enjeux = (['regle', 'reussite', 'echec', 'echecCritique'] as const).map((genre) => ({ genre, titre: '', effet: genre }));
  const aUnPoste = { ...zones, 'fenetre.corps': zones['fenetre.corps'].map((e) => (e.type === 'jet' ? { ...e, poste: { nom: 'Au bois', enjeux } } : e)) };
  const enjeu = fenetreDuCombat(s, p, fenetre, aUnPoste)['fenetre.corps'].find((e) => e.id === 'enjeu');
  expect(enjeu?.type === 'entite' && enjeu.elements.map((e) => e.type === 'puce' && e.libelle)).toEqual(['', t('ecran.jet.reussite'), t('ecran.jet.echec'), t('ecran.jet.echec')]);
});

it.each([[false, 'refus.armeARecharger'], [true, 'consigne.sansCible']] as const)('une attaque armée sans cible, arme chargée : %s, dit ce qui la retient', (loaded, cle) => {
  const banc = ouvrirLeBanc();
  const arc = { label: 'Arc', type: 'distance' as const, damage: { plusBF: false, flat: 8 }, range: 1, reload: 1, qualities: [], uid: 'arc', loaded };
  const heros = combattantDeTest({ id: 'A', label: 'Ada', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [arc] });
  poser(banc, [heros, combattantDeTest({ id: 'B', camp: 'ennemis', pos: { x: 9, y: 0 }, weapons: [MELEE] })], 'A');
  banc.setState({ localIntent: { actionId: 'attaque' } });
  expect(consigneDuGesteArme(banc.getState(), { libelle: 'Attaque' }, false)).toBe(t('consigne.phase', { phase: 'Attaque', consigne: t(cle, { qui: 'Ada', arme: 'Arc' } as never) }));
});
