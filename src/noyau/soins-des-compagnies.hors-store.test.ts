/**
 * Les soins du soir d'une compagnie que personne ne tient (`soignerLesCompagnies`) : ses compagnons pansent et traitent les
 * siens avant la clôture du jour. CRB 038 l.17, l.31 ; CRB 042 l.57 ; MyEdO/game#7616
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { loseWounds } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, unitesDuTrapping } from '../engine/items';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { BANDAGES } from '../engine/healing';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { IdDeCompagnie } from './designations';
import { avecLaCompagnie, placeDuHeros } from './compagnies';
import { soignerLesCompagnies } from './medicFlow';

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

  it('le jour qui passe soigne avant sa clôture : aucun Test d’infection sous un Bandage', () => {
    deRoute(heros('a', { blesse: true }), heros('b', { bandages: 1 }));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect([lu('a').infectionsDePlaie ?? 0, unitesDuTrapping([lu('b')], BANDAGES)]).toEqual([0, 0]);
  });
});
