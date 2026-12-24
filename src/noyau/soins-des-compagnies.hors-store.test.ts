/**
 * Les soins du soir d'une compagnie que personne ne tient (`soignerLesCompagnies`) : ses compagnons pansent et traitent les
 * siens avant la clôture du jour. CRB 038 l.17, l.31 ; CRB 042 l.57 ; MyEdO/game#7616
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { loseWounds, poserLEtat, stacks } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, unitesDuTrapping } from '../engine/items';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { BANDAGES } from '../engine/healing';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { IdDeCompagnie } from './designations';
import { avecLaCompagnie, placeDuHeros } from './compagnies';
import { soignerDOffice, soignerLesCompagnies } from './medicFlow';
import { tenuParUnHumain } from './sieges';
import { startCascade } from './cascade';
import { draineEtapes } from './cascade.testkit';
import { cleDeFixture } from './noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { avecSequelles, dechirureFractureFicheId } from '../engine/trauma';
import { traumaAuxDes } from '../engine/trauma.testkit';

const cat = catalogueDuJeu5e();
const MEDECIN: Partial<Combatant> = { skills: [{ id: 'guerison', advances: 60, characteristic: 'intelligence' }] };

let banc: Banc;
let ia: IdDeCompagnie;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: cat });
  const [duGroupe] = banc.getState().compagnies;
  ia = 'compagnie-ia';
  banc.setState({ compagnies: [duGroupe, { ...duGroupe, id: ia, label: 'Les Ombres', position: { lieu: lieuDeTest('pa') }, reserve: [] }] });
  banc.setState({ battle: null, gameTime: 480, lastUpkeepDay: 0 });
});
afterEach(resetCadence);

/** Un héros intact, ses `bandages` au sac, puis blessé d'une perte à ciel ouvert s'il est `blesse`. */
function heros(id: string, { bandages = 0, blesse = false, ...over }: { bandages?: number; blesse?: boolean } & Partial<Combatant> = {}): Combatant {
  const h = blesseDeTest(12, { id, label: id, kind: 'heros', progression: '5e', fate: 0, characteristics: { endurance: 20, intelligence: 39 }, ...over });
  h.items = Array.from({ length: bandages }, () => itemFromTrappingById(BANDAGES, idsDeTest, undefined, undefined, cat)!);
  if (blesse) loseWounds(h, 1, null, [], 'sans', cat);
  return h;
}
type Reserve = Jeu['compagnies'][number]['reserve'];
const loger = (reserve: Reserve) => banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, ia, (c) => ({ ...c, reserve })) }));
const deRoute = (...membres: Combatant[]) => loger(membres.map((h) => ({ heros: h, lieu: null })));
const lu = (id: string) => placeDuHeros(banc.getState(), id)!.heros;
const soigner = () => soignerLesCompagnies(banc.getState, banc.setState);

describe('Les soins du soir d’une compagnie que personne ne tient (MyEdO/game#7616)', () => {
  it('un compagnon sans Guérison pose un Bandage de la compagnie sur une plaie ouverte, une unité usée ; sans Bandage, elle reste ouverte', () => {
    deRoute(heros('a', { blesse: true }), heros('b', { bandages: 2 }));
    expect(lu('a').plaieOuverte).toBe(true);
    soigner();
    expect([lu('a').plaieOuverte, unitesDuTrapping([lu('b')], BANDAGES)]).toEqual([undefined, 1]);
    deRoute(heros('a', { blesse: true }), heros('b'));
    soigner();
    expect(lu('a').plaieOuverte).toBe(true);
  });

  it('le compagnon qui a la Guérison traite l’Infection d’une plaie, son jet au journal', () => {
    deRoute(heros('a', { infectionsDePlaie: 1 }), heros('b', { bandages: 1, ...MEDECIN }));
    for (let soir = 0; soir < 20 && lu('a').infectionsDePlaie; soir++) soigner();
    expect(lu('a').infectionsDePlaie ?? 0).toBe(0);
    expect(banc.getState().journal.some((l) => l.sorte === 'jet' && 'teste' in l.camp.sujet && l.camp.nom === 'b')).toBe(true);
  });

  it('un compagnon logé ailleurs ne soigne pas, ni la compagnie le héros que son joueur tient', () => {
    const lieu = { noeud: { lieu: lieuDeTest('pa'), etablissement: etablissementDeTest('auberge') }, depuis: 0 };
    loger([{ heros: heros('a', { blesse: true }), lieu: null }, { heros: heros('b', { bandages: 1 }), lieu }]);
    banc.setState({ party: [heros('g', { blesse: true, bandages: 1 })] });
    soigner();
    expect([lu('a').plaieOuverte, lu('g').plaieOuverte]).toEqual([true, true]);
  });

  it('le héros d’un joueur, détaché aux gages de la compagnie, est soigné par elle, de ses Bandages à lui ou à elle ; elle n’use jamais les siens pour un autre', () => {
    const detache = (over: Parameters<typeof heros>[1]) => {
      const { compagnieDuGroupe } = banc.getState();
      return heros('d', { ...over, gages: { payeeJusqua: 0, detacheDe: compagnieDuGroupe } });
    };
    const unSoir = (siens: number, aLaTroupe: number) => {
      deRoute(detache({ blesse: true, bandages: siens }), heros('b', { bandages: aLaTroupe }));
      expect(tenuParUnHumain(banc.getState(), 'd')).toBe(true);
      soigner();
      return [lu('d').plaieOuverte, unitesDuTrapping([lu('d')], BANDAGES), unitesDuTrapping([lu('b')], BANDAGES)];
    };
    expect([unSoir(1, 0), unSoir(0, 1), unSoir(0, 0)]).toEqual([[undefined, 0, 0], [undefined, 0, 0], [true, 0, 0]]);
    deRoute(detache({ bandages: 1 }), heros('b', { blesse: true }));
    soigner();
    expect([lu('b').plaieOuverte, unitesDuTrapping([lu('d')], BANDAGES)]).toEqual([true, 1]);
  });

  it('le jour qui passe soigne avant sa clôture : aucun Test d’infection sous un Bandage', () => {
    deRoute(heros('a', { blesse: true }), heros('b', { bandages: 1 }));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect([lu('a').infectionsDePlaie ?? 0, unitesDuTrapping([lu('b')], BANDAGES)]).toEqual([0, 0]);
  });

  it('un soin manqué dont le d10 attend son tour ne se retente pas, et sa plaie guérie entre-temps ne lui doit que le d10 (CRB 038 l.19)', () => {
    const blesser = () => deRoute(heros('a', { traumas: avecSequelles([], [traumaAuxDes(dechirureFractureFicheId('dechirure', 'mineur', 'brasG'), { be: 4, d10: 5 }, 'brasG', cat)]) }), heros('b', { skills: [{ id: 'guerison', advances: 1, characteristic: 'intelligence' }] }));
    banc.setState({ pendingCascade: null });
    startCascade(banc.getState, banc.setState, { title: 'Veillée', purpose: 'sequence', steps: [{ id: 'veillee', kind: cleDeFixture('veillee'), label: fixtureText('Veillée') }] });
    const enAttente = () => banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'maladresseDeSoin').length;
    const jets = () => banc.getState().journal.filter((l) => l.sorte === 'jet').length;
    for (let soir = 0; soir < 200 && !enAttente(); soir++) { blesser(); soigner(); }
    expect(enAttente(), 'prémisse : un soin manqué dont le d10 attend').toBe(1);
    const lances = jets();
    soigner();
    expect([enAttente(), jets()]).toEqual([1, lances]);
    const avant = lu('a').wounds.current;
    deRoute({ ...lu('a'), traumas: [] }, lu('b'));
    draineEtapes(banc.getState);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(lu('a').wounds.current).toBeLessThan(avant);
  });

  it('une Hémorragie se panse d’autant de Bandages qu’elle a de pions, sans Test (CRB 042 l.57)', () => {
    const saigne = heros('a');
    poserLEtat(saigne, 'hemorragique', 3, cat, { auteur: null });
    deRoute(saigne, heros('b', { bandages: 5 }));
    soigner();
    expect([stacks(lu('a'), 'hemorragique', cat), unitesDuTrapping([lu('b')], BANDAGES)]).toEqual([0, 2]);
  });

  it.each(['manuel', 'rapide', 'auto'] as const)('en cadence %s, le soir ne dépense ni les Bandages ni le soin d’un héros que tient son joueur', (cadence) => {
    setCadence(cadence);
    banc.setState({ party: [heros('j', { blesse: true, bandages: 3 }), heros('k', MEDECIN)] });
    const avant = structuredClone(lu('j'));
    soigner();
    expect(lu('j')).toEqual(avant);
  });

  it('le soin d’office d’un compagnon use le Bandage d’un compagnon, jamais celui du joueur', () => {
    const saigne = () => { const h = heros('a', { aiControlled: true }); poserLEtat(h, 'hemorragique', 1, cat, { auteur: null }); return h; };
    const stocks = (compagnon: number) => {
      banc.setState({ party: [heros('j', { bandages: 2 }), saigne(), heros('b', { aiControlled: true, bandages: compagnon })] });
      soignerDOffice(banc.getState, banc.setState, lu('a'), []);
      return [unitesDuTrapping([lu('j')], BANDAGES), unitesDuTrapping([lu('b')], BANDAGES), stacks(lu('a'), 'hemorragique', cat)];
    };
    expect([stocks(2), stocks(0)]).toEqual([[2, 1, 0], [2, 0, 1]]);
  });
});
