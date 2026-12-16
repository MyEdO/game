/**
 * Les JALONS DE FLUX (#7051) : la phase qu'un flux ouvre, titre ou clôt, au journal en données (`JalonDeFlux`), à la
 * place exacte de la ligne qu'il remplace, l'évènement de combat gardant son `kind` ; seul l'hôte le rédige
 * (`texteDuJalon`, `src/hote/journal.ts`). Chaque contrat se pose par la couture que le jeu appelle, sur le catalogue
 * du banc où la règle de privation de sommeil prend un libellé de fixture.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitDEtat } from '../engine/journal.testkit';
import { entreeDeJalon, type EntreeDuJournal, type JalonDeFlux } from '../engine/journal';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { emptyScene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import { poser } from './combatDeTest.testkit';
import { advanceTurn, checkBattleOver, finishCombatEnd } from './combatFlow';
import { ouvrirLInterlude } from './interludeFlow';
import { buildNightCascade, sleepParty } from './restFlow';
import { initialNet } from './etat';
import type { CombatEvent } from './combatLog';
import type { Combatant } from '../engine/types';

const PRIVATION = 'voyage-privation-de-sommeil';
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'reglesOptionnelles.json': LIVRE['reglesOptionnelles.json']!.map((r) => (r.id === PRIVATION ? { ...r, label: 'Privation (fixture)', default: true } : r)),
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const J = (jalon: JalonDeFlux): EntreeDuJournal => entreeDeJalon(jalon);
const EV = (kind: CombatEvent['kind'], entree: EntreeDuJournal) => ({ kind, entree });
const heros = (id = 'h', label = 'H'): Combatant => combattantDeTest({ id, label, kind: 'heros' });
const ennemi = (id = 'e'): Combatant => combattantDeTest({ id, label: 'E', kind: 'ennemi', pos: { x: 3, y: 1 } });
const jalons = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');

describe('combat : le jalon garde le `kind` de son évènement (sites 1 à 6)', () => {
  it('C1 — l’ouverture du combat est le premier évènement, `round`', () => {
    banc.setState({ party: [heros()], screen: 'campaign' });
    banc.getState().lancerLaScene(avecRencontres(emptyScene('scene-jalon', 8, 8, CAT), [{
      id: 'enc-jalon', enemies: [{ statblock: { type: 'statblock', label: 'Figurant', char: {} }, pos: { x: 5, y: 5 } }],
    }]));
    banc.getState().lancerLeCombat('enc-jalon');
    expect(banc.getState().battle!.log[0]).toEqual(EV('round', J({ flux: 'combat', moment: 'ouverture' })));
  });

  it('C2 — le franchissement de Round s’ouvre sur l’en-tête du Round suivant, `round`', () => {
    const h = heros(), e = ennemi();
    poser(banc, [h, e], e.id);
    const avant = banc.getState().battle!.log.length;
    advanceTurn(banc.getState, banc.setState);
    expect(banc.getState().battle!.log[avant]).toEqual(EV('round', J({ flux: 'combat', moment: 'round', round: 2 })));
  });

  it('C3 — le dernier ennemi tombé, la victoire est posée avec son jalon, `information`', () => {
    const h = heros(), e = ennemi();
    poser(banc, [h, { ...e, dead: true }], h.id);
    checkBattleOver(banc.getState, banc.setState);
    const b = banc.getState().battle!;
    expect({ over: b.over, dernier: b.log[b.log.length - 1] }).toEqual({ over: 'victoire', dernier: EV('information', J({ flux: 'combat', moment: 'cloture', issue: 'victoire' })) });
  });

  it.each([
    ['checkBattleOver', checkBattleOver],
    ['finishCombatEnd', finishCombatEnd],
  ] as const)('C4 — tous les héros hors de combat, `%s` pose la défaite avec son jalon', (_site, clore) => {
    const h = heros(), e = ennemi();
    poser(banc, [{ ...h, dead: true }, e], e.id);
    clore(banc.getState, banc.setState);
    const b = banc.getState().battle!;
    expect({ over: b.over, dernier: b.log[b.log.length - 1] }).toEqual({ over: 'defaite', dernier: EV('information', J({ flux: 'combat', moment: 'cloture', issue: 'defaite' })) });
  });

  it('C5 — la pause demandée puis retirée, `information`', () => {
    const h = heros(), e = ennemi();
    poser(banc, [h, e], h.id);
    banc.setState({ net: { ...initialNet(), mode: 'hote' } });
    const avant = banc.getState().battle!.log.length;
    banc.getState().leverLaMain(true);
    banc.getState().leverLaMain(false);
    expect(banc.getState().battle!.log.slice(avant)).toEqual([
      EV('information', J({ flux: 'combat', moment: 'pause', demandee: true })),
      EV('information', J({ flux: 'combat', moment: 'pause', demandee: false })),
    ]);
  });
});

describe('interlude et repos (sites 7 à 9)', () => {
  it('C6 — l’interlude s’ouvre sur son jalon, en semaines entières', () => {
    banc.setState({ party: [heros()] });
    const entrees = capterLesEntrees(banc);
    ouvrirLInterlude(banc.getState, banc.setState, 2.7);
    expect(entrees[0]).toEqual(J({ flux: 'interlude', moment: 'ouverture', semaines: 2 }));
  });

  it('C7 — la nuit réglée s’ouvre sur le jalon d’un jour de repos', () => {
    const party = [heros()];
    banc.setState({ party });
    const entrees = capterLesEntrees(banc);
    const pending = { places: { auberge: true }, quality: 'normale', days: 1, phase: 'setup', perHero: { h: { lodging: 'chambre-1', food: 'repas' } } } as never;
    buildNightCascade(banc.getState, banc.setState, pending, { fedDaily: true });
    expect(jalons(entrees)).toEqual([J({ flux: 'repos', moment: 'ouverture', jours: 1 })]);
  });

  it('C7 — le repos de trois jours s’ouvre sur son jalon', () => {
    banc.setState({ party: [heros()] });
    const entrees = capterLesEntrees(banc);
    sleepParty(banc.getState, banc.setState, 3, { fedDaily: true });
    expect(jalons(entrees)).toEqual([J({ flux: 'repos', moment: 'ouverture', jours: 3 })]);
  });
});

describe('privation de sommeil (site 40)', () => {
  it('C19 — le fait d’Exténué porte sa source, sans en-tête de prose', () => {
    const h = heros();
    const debut = campaignStart(CAT);
    banc.setState({ party: [h], gameTime: debut, lastNightDay: dayIndex(debut), lastUpkeepDay: dayIndex(debut) });
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.cible === h.id))
      .toEqual([{ sorte: 'fait', fait: faitDEtat(h.id, 'extenue', 2), nom: 'H', source: { libelle: 'Privation (fixture)' } }]);
  });
});
