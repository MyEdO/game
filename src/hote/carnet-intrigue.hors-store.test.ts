/** L'intrigue d'un objectif aux zones du carnet : ce que l'intrigant sait, et la raison qui ferme chaque acte. HEPG 51 ; MyEdO/game#7489 */
import { expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { applyEffects } from '../noyau/effets/effets';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import type { Element, Entite } from './elements';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { emptyScene } from '../noyau/monde/sceneNeuve';

it('l’intrigue ouverte se déplie sous son objectif', () => {
  const banc = ouvrirLeBanc();
  const scene = emptyScene('cour', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'cour', narratif: { ...emptyNarratif(), presetsPnj: [{ id: 'dame', base: { id: 'humain' }, profil: { label: 'Dame Elviel' } }] }, projet: null });
  applyEffects(banc.getState, banc.setState, [{ type: 'setObjective', id: 'pacte', titre: 'Pacte', desc: 'Pacte', intrigue: { methode: { id: 'intrigue' }, target: { presetId: 'dame' }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }] } }]);
  banc.setState((s) => ({ objectives: s.objectives.map((o) => ({ ...o, intrigue: { ...o.intrigue!, connus: { 'cherche-un-ami': { precision: 'raison', contrecoup: 10 } } } })) }));
  const etat = banc.getState();
  const zones = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, []);
  const sous = (es: readonly Element[], id: string) => es.find((e): e is Entite => e.type === 'entite' && e.id === id)!;
  const intrigue = sous(sous(zones['carnet.affaires'], 'objectif/pacte').elements, 'intrigue');
  const lu = (e: Entite) => e.elements.flatMap((x) => (x.type === 'puce' ? [`${x.libelle} : ${x.valeur}`] : x.type === 'ligne' ? [x.texte] : []));
  expect(lu(intrigue)).toEqual(['Cible : Dame Elviel', 'Complexité : Mineure']);
  expect(sous(intrigue.elements, 'levier/0').nom).toBe('La cible cherche un ami');
  expect(lu(sous(intrigue.elements, 'levier/0'))).toEqual(['Tactique : Charme', 'Contrecoup : 10 %']);
  expect([lu(sous(intrigue.elements, 'acte/persuader')), lu(sous(intrigue.elements, 'acte/sonder'))]).toEqual([[], ['Aucune réponse n’est à sonder.']]);
});
