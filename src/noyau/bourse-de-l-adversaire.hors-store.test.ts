/**
 * La bourse du vis-à-vis d'une partie de taverne (`bourseDeLAdversaire`, EDO 79 l.36-40) : elle borne la mise, suit l'issue, et
 * à sec ne joue plus ; celle d'un habitué se refait le lendemain, celle d'un PNJ reste la sienne.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bourseBrass, bourseOf } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { SOURCE_DE_TEST } from './bourse.testkit';
import { creditBourse } from './bourseFlow';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { type SceneEntity } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';
import { lireSave, snapshotSave } from './persistance/save';
import { activeSequence } from './sequenceCore';
import { taverneEnVue, type ReglageDePartie } from './tavernFlow';
import { HABITUE, type TavernPayload } from './taverne/partie';

const HUMAIN = { nature: 'profil', id: 'humain' } as const;
const NAIN = { nature: 'profil', id: 'nain' } as const;
const PNJ = { nature: 'pnj', id: 'plantule' } as const;
const RICHE = 1_000_000;

let banc: Banc;
const get = () => banc.getState();
const challenger = () => get().party[0];
const bourse = () => toBrass(bourseOf(challenger()));
const chargeUtile = () => activeSequence<TavernPayload>(get)?.chargeUtile;

/** Le groupe riche dans une salle où se tient Plantule, au multiple `fois` de l'argent du Statut ; son offre à `mise` sous. */
function enSalle(fois: number, mise?: number): void {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true, 'taverne-bourse-habitues': fois }) });
  const plantule = {
    id: 'plantule', kind: 'personnage', pos: { x: 2, y: 2 }, label: 'Plantule', creature: { id: 'humain' },
    ...(mise === undefined ? {} : { tavernGame: { id: 'dominos', stakeBrass: mise } }),
  } as SceneEntity;
  banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), scene: { ...emptyScene('salle'), entities: [plantule] } });
  creditBourse(get, banc.setState, challenger().id, { gold: 0, silver: 0, brass: RICHE }, SOURCE_DE_TEST);
}
const defier = (opponent: ReglageDePartie['opponent'], stakeBrass: number, gameId: ReglageDePartie['gameId'] = 'dominos') => get().jouerALaTaverne(challenger().id, { gameId, opponent, stakeBrass });
/** La partie ouverte jusqu'à son terme : le challenger fait `ecart` DR de plus que son vis-à-vis. */
function jouer(ecart: number): void {
  for (let i = 0; i < 200 && get().sequence; i++) avanceEtapeCascade(get, (etape, rangee) => {
    const autre = etape.participants?.find((r) => r.id === HABITUE)?.result?.sl ?? 2;
    const dr = rangee?.id === challenger().id ? autre + ecart : autre;
    return (Math.floor((rangee ?? etape).target! / 10) - dr) * 10 + 5;
  }, () => 'remise');
  expect(get().sequence, 'la partie est dénouée').toBeNull();
}
/** La mise de la partie qu'ouvre la demande `voulue`, sans borne du côté du challenger. */
function miseOuverte(opponent: ReglageDePartie['opponent'], voulue = RICHE, gameId?: ReglageDePartie['gameId']): number | undefined {
  defier(opponent, voulue, gameId);
  return chargeUtile()?.stakeBrass;
}

beforeEach(() => { enSalle(1); });

describe('la mise ne dépasse pas ce qu’a sur lui le vis-à-vis', () => {
  it.each([HUMAIN, PNJ])('%o : plafonnée à sa bourse, qui suit le multiple du réglage', (adversaire) => {
    const simple = miseOuverte(adversaire)!;
    expect(simple).toBeGreaterThan(0);
    expect(simple).toBeLessThan(RICHE);
    enSalle(3);
    expect(miseOuverte(adversaire)).toBe(simple * 3);
  });

  it('un multiple nul ne la borne pas', () => {
    enSalle(0);
    expect(miseOuverte(HUMAIN)).toBe(RICHE);
    jouer(1);
    expect(get().boursesDesHabitues).toEqual({});
  });

  it('un PNJ qui propose sa partie tient vingt de ses mises', () => {
    enSalle(1, 1000);
    expect(miseOuverte(PNJ)).toBe(20_000);
  });

  it('un compagnon n’a que sa propre bourse', () => {
    const autre = get().party[1];
    defier({ nature: 'heros', id: autre.id }, RICHE);
    expect(chargeUtile()?.bourseAdverse).toBeUndefined();
    expect(chargeUtile()?.stakeBrass).toBe(toBrass(bourseOf(autre)));
  });

  it('la table montre ce plafond à l’option de chaque adversaire', () => {
    enSalle(1, 1000);
    applyEffects(get, banc.setState, [{ type: 'openTavernGames' }]);
    const options = taverneEnVue(get(), get().catalogue)!.tables.find((t) => t.id === 'dominos')!.joueurs[0].options;
    expect(options.find((o) => o.valeur.id === 'plantule')!.plafond).toBe(20_000);
    expect(options.find((o) => o.valeur.nature === 'heros')!.plafond).toBe(bourse());
  });
});

describe('l’issue passe d’une bourse à l’autre', () => {
  it('l’habitué battu paie de sa bourse ; à sec, il ne mise plus, mais joue pour le plaisir', () => {
    const avant = bourse(), sous = miseOuverte(HUMAIN)!;
    jouer(1);
    expect(bourse()).toBe(avant + sous);
    expect(Object.values(get().boursesDesHabitues)).toEqual([expect.objectContaining({ sous: 0 })]);
    expect(miseOuverte(HUMAIN, 1)).toBeUndefined();
    expect(miseOuverte(HUMAIN, 0)).toBe(0);
  });

  it('la partie sauvegardée après elle se relit', () => {
    miseOuverte(HUMAIN);
    jouer(1);
    const lue = lireSave(JSON.stringify(snapshotSave({ ...get(), tavernGames: null }, '2027-01-02T00:00:00.000Z')), null, get().catalogue);
    expect(typeof lue === 'string' ? lue : Object.values(lue.data.boursesDesHabitues ?? {})).toEqual([expect.objectContaining({ sous: 0 })]);
  });

  it('l’habitué vainqueur empoche la mise, et peut miser plus', () => {
    const sous = miseOuverte(HUMAIN)!;
    jouer(-1);
    expect(miseOuverte(HUMAIN)).toBe(2 * sous);
  });

  it('le lendemain, un autre habitué vient avec une autre bourse ; ce qu’a perdu un PNJ ne lui revient pas', () => {
    const habitue = miseOuverte(HUMAIN)!;
    jouer(1);
    miseOuverte(NAIN);
    jouer(1);
    expect(Object.keys(get().boursesDesHabitues)).toHaveLength(2);
    miseOuverte(PNJ);
    jouer(1);
    banc.setState((s) => ({ gameTime: s.gameTime + MINUTES_PER_DAY }));
    expect(miseOuverte(HUMAIN)).toBeGreaterThan(0);
    expect(habitue).toBeGreaterThan(0);
    jouer(1);
    expect(Object.keys(get().boursesDesHabitues), 'la bourse de la veille s’oublie').toHaveLength(1);
    expect(miseOuverte(PNJ, 1)).toBeUndefined();
  });

  it('au pot, le vis-à-vis à court se couche à la remise, les bourses au compte juste (NADJ 68 l.7)', () => {
    const avant = bourse(), sous = miseOuverte(HUMAIN, undefined, 'imperatrice-ecarlate')!;
    jouer(0);
    expect(get().journal.flatMap((e) => (e.sorte === 'geste' && e.geste.verbe === 'abandonnerLaManche' ? [e.acteur?.id] : []))).toEqual([expect.stringContaining(HABITUE)]);
    expect(bourse() - avant).toBe(sous);
    expect(Object.values(get().boursesDesHabitues)).toEqual([expect.objectContaining({ sous: 0 })]);
  });

  it('la fiche gardée du PNJ porte sa bourse', () => {
    const sous = miseOuverte(PNJ, 1);
    expect(sous).toBe(1);
    const tenue = chargeUtile()!.bourseAdverse!.sous;
    jouer(1);
    expect(bourseBrass(garanti(get().fichesDesPnj.find(({ fiche }) => fiche.id === 'plantule'), 'plantule', 'fiche gardée').fiche)).toBe(tenue - 1);
  });
});
