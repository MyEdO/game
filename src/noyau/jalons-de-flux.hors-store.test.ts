/**
 * Les JALONS DE FLUX (#7051) : la phase qu'un flux ouvre, titre ou clôt, au journal en données (`JalonDeFlux`), à la
 * place exacte de la ligne qu'il remplace, l'évènement de combat gardant son `kind` ; seul l'hôte le rédige
 * (`texteDuJalon`, `src/hote/recitDuJalon.ts`). Chaque contrat se pose par la couture que le jeu appelle.
 */
import { buildNightCascade } from './restFlow.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitDEtat } from '../engine/journal.testkit';
import { entreeDeGeste, entreeDeJalon, type EntreeDuJournal, type JalonDeFlux } from '../engine/journal';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { avecRencontres } from './monde/encounterAuthoring';
import { poser } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { checkBattleOver } from './combat/finDeCombat';
import { finishCombatEnd } from './combat/victoire';
import { ouvrirLInterlude } from './interlude/ouverture';
import { sleepParty } from './restFlow';
import { initialNet } from './etat';
import type { CombatEvent } from './combatLog';
import type { Combatant, Weapon } from '../engine/types';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { emptyScene } from './monde/sceneNeuve';

const PRIVATION = 'voyage-privation-de-sommeil';
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'reglesOptionnelles.json': LIVRE['reglesOptionnelles.json']!.map((r) => (r.id === PRIVATION ? { ...r, default: true } : r)),
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const J = (jalon: JalonDeFlux): EntreeDuJournal => entreeDeJalon(jalon);
const EV = (kind: CombatEvent['kind'], entree: EntreeDuJournal) => ({ kind, entree });
const heros = (id = 'h', label = 'H'): Combatant => combattantDeTest({ id, label, camp: 'groupe' });
const ennemi = (id = 'e'): Combatant => combattantDeTest({ id, label: 'E', camp: 'ennemis', pos: { x: 3, y: 1 } });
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
    expect({ over: b.over, dernier: b.log[b.log.length - 1] }).toEqual({ over: { groupe: 'victoire', ennemis: 'defaite' }, dernier: EV('information', J({ flux: 'combat', moment: 'cloture', issue: 'victoire' })) });
    expect(banc.getState().journal[0], 'le bilan reste au journal de la partie (MyEdO/game#7558)').toEqual(
      J({ flux: 'combat', moment: 'bilan', issue: 'victoire', adversaires: [{ nom: 'E', nombre: 1 }], morts: [], horsDeCombat: [] }));
  });

  it.each([
    ['checkBattleOver', checkBattleOver],
    ['finishCombatEnd', (get: typeof banc.getState, set: typeof banc.setState) => finishCombatEnd(get, set, { groupe: 'defaite', ennemis: 'victoire' })],
  ] as const)('C4 — tous les héros hors de combat, `%s` pose la défaite avec son jalon', (_site, clore) => {
    const h = heros(), e = ennemi();
    poser(banc, [{ ...h, dead: true }, e], e.id);
    clore(banc.getState, banc.setState);
    const b = banc.getState().battle!;
    expect({ over: b.over, dernier: b.log[b.log.length - 1] }).toEqual({ over: { groupe: 'defaite', ennemis: 'victoire' }, dernier: EV('information', J({ flux: 'combat', moment: 'cloture', issue: 'defaite' })) });
    expect(banc.getState().journal[0], 'le bilan reste au journal de la partie (MyEdO/game#7558)').toMatchObject(
      { sorte: 'jalon', jalon: { flux: 'combat', moment: 'bilan', issue: 'defaite', adversaires: [{ nom: 'E', nombre: 1 }] } });
  });

  it('C3 — l’issue posée pendant qu’un dé imposé est ouvert passe par le puits du journal : son jalon porte la provenance du dé fixé (#7051)', () => {
    const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
    const h = { ...heros(), pos: { x: 2, y: 1 }, weapons: [epee] }, e = ennemi();
    poser(banc, [h, e], h.id);
    banc.setState({ party: [h], ...attaquePosee({ attackerId: h.id, targetId: e.id, location: null, result: null }) });
    lancerLAttaque(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState()));
    finishCombatEnd(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const b = banc.getState().battle!;
    expect({ over: b.over, dernier: b.log[b.log.length - 1] }).toEqual({
      over: { groupe: 'victoire', ennemis: 'defaite' }, dernier: EV('information', { ...J({ flux: 'combat', moment: 'cloture', issue: 'victoire' }), deFixe: true }),
    });
  });

  it('C5 — la pause demandée puis retirée est le geste `demanderLaPause` sans acteur, `information`', () => {
    const h = heros(), e = ennemi();
    poser(banc, [h, e], h.id);
    banc.setState({ net: { ...initialNet(), mode: 'hote' } });
    const avant = banc.getState().battle!.log.length;
    banc.getState().leverLaMain(true);
    banc.getState().leverLaMain(false);
    expect(banc.getState().battle!.log.slice(avant)).toEqual([
      EV('information', entreeDeGeste(null, { verbe: 'demanderLaPause', levee: true })),
      EV('information', entreeDeGeste(null, { verbe: 'demanderLaPause', levee: false })),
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
    const pending = { places: { auberge: true }, quality: 'normale', jours: 1, phase: 'setup', perHero: { h: { lodging: 'chambre-1', food: 'repas' } } } as never;
    buildNightCascade(banc.getState, banc.setState, pending, { fedDaily: 'offert' });
    expect(jalons(entrees)).toEqual([J({ flux: 'repos', moment: 'ouverture', jours: 1 })]);
  });

  it('C7 — le repos de trois jours s’ouvre sur son jalon', () => {
    banc.setState({ party: [heros()] });
    const entrees = capterLesEntrees(banc);
    sleepParty(banc.getState, banc.setState, 3, { fedDaily: 'offert' });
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
      .toEqual([{ sorte: 'fait', fait: faitDEtat(h.id, 'extenue', 2), nom: 'H', source: { entite: { kind: 'regleOptionnelle', id: PRIVATION } } }]);
  });
});
