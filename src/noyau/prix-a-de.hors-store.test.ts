/**
 * Le prix d'un nœud `choix` qui DÉFINIT sa valeur liée (`{ tire, de }`, MyEdO/game#5489) : son dé passe par la porte des
 * dés de monde au départ du Flow (`lierLesTirages`), le choix s'offre au montant tiré, se refuse quand ses payeurs ne le
 * couvrent pas (la branche « non » se joue), et le « oui » le débite par `payerLePrix`. MDG 79 l.164
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { MAIN_RENDUE, jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import type { Flow } from '../engine/flowCore';
import type { Jeu } from './etat';

const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } as never });
const INVITE = 'Payer la rançon';
/** `choix` à prix lié 2d10 × 240 sc, payé par le groupe ; « oui » pose `X`, « non » pose `Y`. */
const FLOW: Flow = { kind: 'choix', invite: INVITE, options: [{ id: 'oui', label: 'Oui', price: { montant: { brass: { tire: 'rancon', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } } }, payeur: 'groupe' }, flow: drapeau('X') }, { id: 'non', label: 'Non', flow: drapeau('Y') }] };
/** Le prix au dé posé à 7. */
const PRIX = 7 * 240;

const bourseDans = (s: Jeu, id: string): number => toBrass(bourseOf(garanti(placeDuHeros(s, id), id, 'héros placé').heros));

/** Le groupe `a`, `b`, aux bourses `bourses` (en sous), le Flow lancé. */
function lance(bourses: { a: number; b: number }): { banc: Banc; retour: ReturnType<typeof runFlow>; bourses: () => [number, number] } {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 2 } });
  banc.getState().creerLaCompagnie('Escale');
  banc.getState().recruterLeHeros(engage('a'));
  banc.getState().recruterLeHeros(engage('b'));
  banc.setState((s) => ecrireActeur(s, ['a', 'b'], (h) => withBourseMoney(h, fromBrass(bourses[h.id as 'a' | 'b']), idsDeTest)));
  const get = () => banc.getState();
  const retour = runFlow(get, (e) => banc.setState(e), FLOW, 'Escale');
  jouerFlowEntier(retour);
  return { banc, retour, bourses: () => [bourseDans(get(), 'a'), bourseDans(get(), 'b')] };
}

const etapes = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).map((s) => ({
  kind: s.kind, worldOwner: s.worldOwner, spec: s.de?.spec, label: s.label, options: s.options?.map((o) => [o.key, o.label]), chosen: s.chosen,
}));
const poserLeDe = (banc: Banc, valeur: number) => avanceEtapeCascade(() => banc.getState(), poseSurDeNonTombe(valeur));
const flags = (banc: Banc) => ({ X: banc.getState().flags.X, Y: banc.getState().flags.Y });

describe('le prix lié d’un `choix` (MyEdO/game#5489)', () => {
  it('(a) le dé du prix s’ouvre à la porte, au monde, avant tout choix ; rien n’est débité', () => {
    const { banc, retour, bourses } = lance({ a: 5000, b: 0 });
    expect(retour).toBe(MAIN_RENDUE);
    expect(etapes(banc)).toEqual([{ kind: 'valeurLieeDe', worldOwner: true, spec: { n: 2, sides: 10 }, label: 'Escale — valeur tirée', options: undefined, chosen: undefined }]);
    expect(bourses()).toEqual([5000, 0]);
  });

  it('(b) le dé posé à 7, le choix s’offre au montant tiré', () => {
    const { banc } = lance({ a: 5000, b: 0 });
    poserLeDe(banc, 7);
    expect(etapes(banc).filter((e) => e.kind === 'choixDeFlux')).toEqual([{ kind: 'choixDeFlux', worldOwner: undefined, spec: undefined, label: INVITE, options: [['oui', `Oui (${formatMoney(fromBrass(PRIX))})`], ['non', 'Non']], chosen: undefined }]);
  });

  it('(c) « oui » débite le montant tiré et joue sa branche', () => {
    const { banc, bourses } = lance({ a: 5000, b: 0 });
    poserLeDe(banc, 7);
    avanceEtapeCascade(() => banc.getState(), undefined, () => 'oui');
    expect([bourses(), flags(banc)]).toEqual([[5000 - PRIX, 0], { X: true, Y: undefined }]);
  });

  it('(d) une bourse d’un sou sous le prix : aucun choix, la branche « non » se joue', () => {
    const { banc, bourses } = lance({ a: PRIX - 1, b: 0 });
    expect([poserLeDe(banc, 7), banc.getState().pendingCascade, bourses(), flags(banc)]).toEqual(['valeurLieeDe', null, [PRIX - 1, 0], { X: undefined, Y: true }]);
  });

  it.each([
    [{ a: 1000, b: 1000 }, [1000 - PRIX / 2, 1000 - PRIX / 2]],
    [{ a: 500, b: 1500 }, [0, 2000 - PRIX]],
  ] as const)('(e) payé par le groupe, bourses %o : chacun sa part, l’autre couvre ce qu’il ne peut pas payer', (avant, apres) => {
    const { banc, bourses } = lance(avant);
    poserLeDe(banc, 7);
    avanceEtapeCascade(() => banc.getState(), undefined, () => 'oui');
    expect([bourses(), flags(banc)]).toEqual([apres, { X: true, Y: undefined }]);
  });
});
