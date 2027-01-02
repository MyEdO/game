/** Ce que les Vents de magie trouvent au lieu du lanceur, et le chant d'un assistant. VDM 23 l.25-33 ; VDM 35 l.21-23 ; VDM 41 l.31 ;
 *  VDM 47 l.23 ; VDM 53 l.23 ; VDM 59 l.27 ; VDM 65 l.23-25 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { fromDate } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { castTestDRModsInconditionnels } from '../engine/magic';
import type { Combatant } from '../engine/types';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { noterLaMagieDuTour } from './combat/tourPilote';
import { avecLaPosition } from './compagnies';
import type { EtatDeJeu } from './etat';
import { magieDuLieu } from './magieDuLieu';
import { emptyScene, type Scene } from './monde/scene';
import { gestesAuGreDe } from './visee';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();
const mois = (id: string) => collectionDuCatalogue('calendarMonths', g().catalogue).findIndex((m) => m.id === id);
/** Midi, ou minuit, le 3 du mois `id`, sans circonstance propre par défaut. */
const le = (id = 'jahrdrung', heure = 12) => fromDate({ annee: 2512, mois: mois(id), jour: 3, heure, minute: 0 }, g().catalogue);
const mage = (id: string, domaine: string): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', characteristics: { intelligence: 60, 'force-mentale': 60 },
  skills: [{ id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 10 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }],
});

/** Les circonstances où se tient un lanceur seul, dans la scène `scene`, sous `etat`. */
function ou(scene: Partial<Scene>, etat: Partial<EtatDeJeu> = {}): string[] {
  banc.setState({ party: [mage('m', 'feu')], scene: { ...emptyScene('s', 30, 30), ...scene }, enSceneDepuis: 0, partyPos: { x: 5, y: 5 }, gameTime: le(), ...etat } as Partial<EtatDeJeu>);
  return [...(magieDuLieu(g(), g().party[0]).circonstances ?? [])];
}

describe('ce que le monde donne aux Vents', () => {
  it('une scène ordinaire ne donne rien', () => expect(ou({})).toEqual([]));

  it.each([['sommerzeit', ['mois-sommerzeit']], ['vorgeheim', ['mois-vorgeheim']], ['ulriczeit', ['mois-ulriczeit']], ['vorhexen', ['mois-vorhexen']], ['brauzeit', []]])('le mois de %s (VDM 35 l.23)', (id, attendu) =>
    expect(ou({}, { gameTime: le(id) })).toEqual(attendu));

  it('le ciel : orage, brume, soleil de jour seulement, brise (VDM 47 l.23)', () => {
    const ciel = (meteo: object, gameTime = le()) => ou({ meteo } as Partial<Scene>, { gameTime });
    expect(ciel({ temps: { id: 'pluie-diluvienne' } })).toEqual(['temps-orageux']);
    expect(ciel({ visibilite: { id: 'brouillard' } })).toEqual(['temps-brumeux']);
    expect(ciel({ vent: { id: 'legere-brise' } })).toEqual(['brise-legere']);
    expect([ciel({ temps: { id: 'beau' } }), ciel({ temps: { id: 'beau' } }, le('jahrdrung', 0))]).toEqual([['temps-ensoleille'], []]);
  });

  it('le milieu, l’étendue sauvage, et ce que la scène a en propre (VDM 41 l.31 ; VDM 53 l.23 ; VDM 65 l.23)', () => {
    expect(ou({ milieux: ['riviere'] } as Partial<Scene>)).toEqual(['eau-abondante']);
    expect(ou({ milieux: ['cimetiere'] } as Partial<Scene>)).toEqual(['charnier']);
    expect(ou({ environment: 'sauvage' })).toEqual(['pleine-nature']);
    expect(ou({ magie: { circonstances: ['tour'] } })).toEqual(['tour']);
  });

  it('la Taille du lieu fait la ville ou la cité, et son port l’eau ; un décor sauvage n’est pas la ville (VDM 65 l.23)', () => {
    const LIEU = lieuDeTest('bourg');
    const au = (lieu: object, scene: Partial<Scene> = {}) => {
      banc.setState({ worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: LIEU, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 's' }, ...lieu }] } } as unknown as Partial<EtatDeJeu>);
      banc.setState(avecLaPosition(g(), { lieu: LIEU }));
      return ou(scene);
    };
    expect([au({ taille: 2 }), au({ taille: 3 }), au({ taille: 4 })]).toEqual([[], ['ville'], ['cite']]);
    expect(au({ taille: 2, port: {} }), 'un port').toEqual(['eau-abondante']);
    expect(au({ taille: 4 }, { environment: 'sauvage' })).toEqual(['pleine-nature']);
  });

  it('un grand feu du décor à portée de sa lumière, ni une torche, ni un feu éteint ou lointain (VDM 59 l.27)', () => {
    const avec = (id: string, x: number, extra: object = {}) => ou({ entities: [{ id: 'feu', kind: 'prop', label: 'Feu', pos: { x, y: 5 }, decor: { id } }], ...extra } as unknown as Partial<Scene>);
    expect([avec('feu-camp', 7), avec('torche-plantee', 7), avec('feu-camp', 28)]).toEqual([['feu-proche'], [], []]);
  });
});

describe('le chant d’un assistant (VDM 23 l.29)', () => {
  const HYSH = { id: 'x', domain: { id: 'lumiere' } } as Parameters<typeof castTestDRModsInconditionnels>[2]['spell'];
  const dr = (id: string): number => {
    const c = g().party.find((x) => x.id === id)!;
    return castTestDRModsInconditionnels(c, 'focalisation', { spell: HYSH, env: magieDuLieu(g(), c) }, g().catalogue);
  };
  const groupe = (...party: Combatant[]) => { ou({}); banc.setState({ party }); };
  const gestes = (c: Combatant) => gestesAuGreDe(g(), c, g().catalogue).filter((x) => x.ref.category === 'domains').map((x) => x.id);
  const chanter = (de: number) => {
    imposerLesD100(de);
    ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('acolyte', 'domains/lumiere'));
    draineCascade(banc.getState, 10);
  };

  it('s’offre à qui a la Focalisation du Domaine, auprès d’un autre qui la pratique', () => {
    groupe(mage('hierophante', 'lumiere'), mage('acolyte', 'lumiere'), mage('flamboyant', 'feu'));
    expect(g().party.map(gestes)).toEqual([['domains/lumiere'], ['domains/lumiere'], []]);
    groupe(mage('hierophante', 'lumiere'), mage('flamboyant', 'feu'));
    expect(g().party.map(gestes)).toEqual([[], []]);
  });

  it('réussi, il annule la pénalité du sorcier et pas la sienne ; raté, rien', () => {
    groupe(mage('hierophante', 'lumiere'), mage('acolyte', 'lumiere'));
    expect(dr('hierophante')).toBe(-1);
    chanter(100);
    expect(dr('hierophante'), 'chant raté').toBe(-1);
    chanter(20);
    expect([dr('hierophante'), dr('acolyte')]).toEqual([0, -1]);
  });

  it('cesse quand il fait de la magie, et se tait avec sa voix', () => {
    groupe(mage('hierophante', 'lumiere'), mage('acolyte', 'lumiere'));
    chanter(20);
    const [hierophante, acolyte] = g().party;
    banc.setState({ party: [hierophante, { ...acolyte, activeEffects: [...(acolyte.activeEffects ?? []), { label: 'Bâillon', bonus: 0, duration: { scale: 'permanent' }, sansVoix: true }] }] });
    expect(dr('hierophante'), 'sans voix').toBe(-1);
    banc.setState({ party: [hierophante, acolyte] });
    expect(dr('hierophante')).toBe(0);
    noterLaMagieDuTour(banc.getState, banc.setState, g().party[1]);
    expect(dr('hierophante'), 'il a fait de la magie').toBe(-1);
  });
});
