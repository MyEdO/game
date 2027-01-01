/**
 * LES DRAPEAUX D'UNE COMPAGNIE (MyEdO/game#7012) : une Condition évaluée pour une compagnie (`conditionCtxDe`) lit les
 * drapeaux de cette compagnie, ceux de la partie pour la compagnie du groupe ; l'Effet `setFlag` d'un porteur pose le
 * drapeau à la compagnie de sa place (`Compagnie.flags`), à la partie pour le groupe ou sans porteur ; une route à `when`
 * drapeau ne s'ouvre au tour de campagne qu'à la compagnie qui le porte ; la sauvegarde garde les drapeaux d'une
 * compagnie et refuse leur forme fausse ; jouer une autre compagnie (`jouerLaCompagnie`) laisse à chacune ses drapeaux
 * (MyEdO/game#7122). L'Effet d'un tel porteur sur son héros le trouve à sa place (`membreParId`,
 * MyEdO/game#7060).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { avecLaPosition, compagnieParId, placeDuHeros } from './compagnies';
import { conditionCtxDe } from './bourseFlow';
import { runFlow } from './effets/effets';
import { jouerLaCompagnie } from './compositionDuGroupe';
import { evalCondition } from '../engine/conditionsDuFlux';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { premierTour } from './tourDeCampagne/reglage';
import { ordresDuSiege } from './tourDeCampagne/sieges';
import { worldSeat } from './sieges';
import { cleActionJouee } from './monde/usable';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import type { IdDeCompagnie } from './designations';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { WorldMap } from './worldMap';

const SECRET = 'secret-de-fixture';
const [A, B] = ['a', 'b'].map((id) => lieuDeTest(`drapeau-${id}`));
/** Deux lieux reliés par une route à pied que seul le drapeau `SECRET` ouvre. */
const CARTE: WorldMap = {
  id: 'carte-des-drapeaux', label: 'Carte des drapeaux',
  places: [A, B].map((id, i) => ({ id, label: `Lieu ${i}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` } })),
  routes: [{ id: 'route-secrete', a: { id: A }, b: { id: B }, km: 4, modes: ['pied'], when: { kind: 'flag', expr: SECRET }, refus: { texte: 'Fixture : route secrète.' } }],
};

/** Un banc à réserve, ses deux compagnies (`deuxCompagnies`), le héros `b1` engagé au groupe, `c1` recruté dans celle
 *  des candidats. */
function bancADeuxCompagnies(): { banc: Banc; bande: IdDeCompagnie; candidats: IdDeCompagnie } {
  const banc = ouvrirLeBanc();
  const compagnies = deuxCompagnies(banc.getState);
  banc.getState().recruterLeHeros(engage('b1'));
  banc.getState().recruterLeHeros(engage('c1'), compagnies.candidats);
  return { banc, ...compagnies };
}

/** Joue l'Effet `setFlag` du drapeau `flag` par la couture des Flows (`runFlow`), porté par le héros `heroId`. */
const poserLeDrapeau = (banc: Banc, flag: string, heroId?: string) =>
  runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'setFlag', flag, value: true } }, 'drapeau', heroId === undefined ? undefined : { heroId });

const lit = (banc: Banc, flag: string, compagnie?: IdDeCompagnie): boolean =>
  evalCondition({ kind: 'flag', expr: flag }, conditionCtxDe(banc.getState(), compagnie), banc.getState().catalogue);

describe('les drapeaux d’une compagnie', () => {
  it('le setFlag d’un porteur d’une autre compagnie pose le drapeau à sa compagnie, que lit sa seule Condition', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    poserLeDrapeau(banc, SECRET, 'c1');
    const s = banc.getState();
    expect(compagnieParId(s, candidats)?.flags).toEqual({ [SECRET]: true });
    expect(s.flags[SECRET], 'la partie ne le porte pas').toBeUndefined();
    expect(compagnieParId(s, bande)?.flags, 'la compagnie du groupe ne porte aucun drapeau').toBeUndefined();
    expect([lit(banc, SECRET, candidats), lit(banc, SECRET, bande), lit(banc, SECRET)]).toEqual([true, false, false]);
  });

  it('le groupe lit les drapeaux de la partie : posés par un engagé ou sans porteur, une autre compagnie ne les lit pas', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    poserLeDrapeau(banc, SECRET, 'b1');
    poserLeDrapeau(banc, 'sans-porteur');
    const s = banc.getState();
    expect(s.flags).toMatchObject({ [SECRET]: true, 'sans-porteur': true });
    expect(s.compagnies.every((c) => c.flags === undefined)).toBe(true);
    expect([lit(banc, SECRET, bande), lit(banc, 'sans-porteur'), lit(banc, SECRET, candidats)]).toEqual([true, true, false]);
  });

  it('un Flow lit au `si` les drapeaux de la compagnie de son porteur : ceux qu’il vient de poser', () => {
    const { banc, candidats } = bancADeuxCompagnies();
    const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
    const flow: Flow = { kind: 'sequence', etapes: [drapeau(SECRET), { kind: 'si', condition: { kind: 'flag', expr: SECRET }, alors: drapeau('alors'), sinon: drapeau('sinon') }] };
    runFlow(banc.getState, banc.setState, flow, 'drapeau', { heroId: 'c1' });
    expect(compagnieParId(banc.getState(), candidats)?.flags, 'porté par la compagnie des candidats').toEqual({ [SECRET]: true, alors: true });
    expect(banc.getState().flags).not.toHaveProperty(SECRET);
    runFlow(banc.getState, banc.setState, flow, 'drapeau', { heroId: 'b1' });
    expect(banc.getState().flags, 'porté par le groupe').toMatchObject({ [SECRET]: true, alors: true });
    expect(banc.getState().flags).not.toHaveProperty('sinon');
  });

  it('une route à when drapeau n’entre qu’à l’offre d’ordres de la compagnie qui porte le drapeau', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    banc.setState((s) => ({
      worldMap: CARTE, reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1),
      compagnies: [bande, candidats].reduce((compagnies, c) => avecLaPosition({ ...s, compagnies }, { lieu: A }, c).compagnies, s.compagnies),
    }));
    poserLeDrapeau(banc, SECRET, 'c1');
    const routes = () => Object.fromEntries(ordresDuSiege(banc.getState(), worldSeat(banc.getState()))
      .map(({ compagnie, offre }) => [compagnie, offre.flatMap((o) => (o.verbe === 'deplacer' ? [o.route] : []))]));
    expect(routes()).toEqual({ [bande]: [], [candidats]: ['route-secrete'] });
    banc.getState().ordonner(candidats, { verbe: 'deplacer', route: 'route-secrete', vers: { lieu: B }, mode: 'mer' });
    expect(banc.getState().refus?.raison, 'la route ouverte à la compagnie juge son trajet').toEqual({ motif: 'modeNonDesservi' });
    poserLeDrapeau(banc, SECRET);
    expect(routes()).toEqual({ [bande]: ['route-secrete'], [candidats]: ['route-secrete'] });
  });

  /** MUTATION : `flags` omis du `set` de `jouerLaCompagnie` (`noyau/compositionDuGroupe.ts`) — rouge. */
  it('jouer une autre compagnie, puis revenir : chacune lit ses drapeaux, chacun à un seul endroit (#7122)', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    poserLeDrapeau(banc, 'savoir-de-a', 'b1');
    poserLeDrapeau(banc, 'savoir-de-b', 'c1');
    const lus = () => [bande, candidats].map((c) => ['savoir-de-a', 'savoir-de-b'].map((flag) => lit(banc, flag, c)));
    const ranges = () => [banc.getState().flags, ...[bande, candidats].map((c) => compagnieParId(banc.getState(), c)?.flags)];
    const A_ET_B = [[true, false], [false, true]];
    expect(lus()).toEqual(A_ET_B);
    jouerLaCompagnie(banc.getState, banc.setState, candidats);
    expect(lus(), 'B jouée').toEqual(A_ET_B);
    expect(ranges()).toEqual([{ 'savoir-de-b': true }, { 'savoir-de-a': true }, undefined]);
    jouerLaCompagnie(banc.getState, banc.setState, bande);
    expect(lus(), 'A rejouée').toEqual(A_ET_B);
    expect(ranges()).toEqual([{ 'savoir-de-a': true }, undefined, { 'savoir-de-b': true }]);
  });

  /** MUTATION : `marquesDuMonde` omis de `drapeauxALaBascule` (`noyau/compagnies.ts`) — rouge. */
  it('jouer une autre compagnie : une action du monde déjà jouée le reste pour elle (MyEdO/game#5325)', () => {
    const { banc, bande, candidats } = bancADeuxCompagnies();
    const jouee = cleActionJouee('coffre', 'fouiller');
    poserLeDrapeau(banc, jouee, 'b1');
    poserLeDrapeau(banc, 'savoir-de-a', 'b1');
    jouerLaCompagnie(banc.getState, banc.setState, candidats);
    expect(banc.getState().flags).toEqual({ [jouee]: true });
    expect(compagnieParId(banc.getState(), bande)?.flags).toEqual({ [jouee]: true, 'savoir-de-a': true });
  });

  it('la sauvegarde garde les drapeaux d’une compagnie et refuse leur forme fausse', () => {
    const { banc, candidats } = bancADeuxCompagnies();
    poserLeDrapeau(banc, SECRET, 'c1');
    const save = snapshotSave(banc.getState(), '2026-12-15T00:00:00.000Z');
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(lue);
    expect(compagnieParId(chargerLaSave(lue).etat, candidats)?.flags).toEqual({ [SECRET]: true });
    const sansDrapeaux = save.data.compagnies!.map(({ flags: _flags, ...c }) => c);
    expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: sansDrapeaux } }), null), 'des compagnies sans drapeaux').not.toBeTypeOf('string');
    const fausse = save.data.compagnies!.map((c) => (c.id === candidats ? { ...c, flags: { [SECRET]: 'oui' } } : c));
    expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: fausse } }), null)).toBe('sceneInvalide');
  });
});

describe('l’Effet d’un porteur sur son héros (MyEdO/game#7060)', () => {
  it('le membre d’une autre compagnie qui porte le Flow le reçoit à sa place, le groupe n’en reçoit rien', () => {
    const { banc } = bancADeuxCompagnies();
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'inflictNightmares', heroId: 'c1' } }, 'cauchemars', { heroId: 'c1' });
    const s = banc.getState();
    expect([placeDuHeros(s, 'c1')?.ou, placeDuHeros(s, 'c1')?.heros.nightmares, placeDuHeros(s, 'b1')?.heros.nightmares ?? false]).toEqual(['reserve', true, false]);
  });
});
