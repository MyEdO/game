/** La relance sans dépense que garde un porteur, dans la fenêtre de son jet : son second résultat tient. TT 11 l.96, l.100, l.104 ; #7695 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { fenetreADessiner } from '../hote/gestes';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100, jeterLeD100 } from './battleRng.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { lancerLIncantation } from './combat/incantation';
import { resolveDualSecond } from './combat/resolution';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import type { BattleState } from './etatDeBataille';
import { fermeturesDuFlux, relanceGratuiteDeLaFenetre } from './verbesOuverts';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLAttaque } from './attaque.testkit';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hand: 'main' };
const SORT = sortDeTest('relance', { cn: 2, range: { kind: 'distance', value: 10, unite: 'm' }, target: { kind: 'count', n: 1 } } as never);

const CHER = sortDeTest('relance-chere', { cn: 5, range: { kind: 'distance', value: 10, unite: 'm' }, target: { kind: 'count', n: 1 } } as never);

type Flux = 'attaque' | 'defense' | 'incantation';

function lice(op: Omit<Extract<GameOp, { op: 'relanceTenue' }>, 'op'> | undefined, coeur: '4e' | '5e' = '4e') {
  const heros = combattantDeTest({
    id: 'h', label: 'Porteur', camp: 'groupe', pos: { x: 2, y: 4 }, fortune: 3, wounds: blessuresDeBase(20), characteristics: { 'capacite-de-combat': 50, agilite: 50, intelligence: 50 },
    weapons: [EPEE] as never, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }], spells: [SORT.id],
  });
  if (op) applyOps(heros, [{ op: 'relanceTenue', ...op }], { idNeuf: idsDeTest, auteurId: null });
  const cible = combattantDeTest({ id: 'c', label: 'Cible', camp: 'ennemis', pos: { x: 3, y: 4 }, wounds: blessuresDeBase(40), characteristics: { 'capacite-de-combat': 50 }, weapons: [EPEE] as never });
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles: {}, coeur }) });
  const order = ['h', 'c'];
  const battle = { combatants: [heros, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ mode: 'battle', scene: emptyScene('lice', 10, 10), battle, party: [heros], net: { ...banc.getState().net, gmSeat: 0 } });
  const g = banc.getState;
  const acteur = (id: string): Combatant => g().battle!.combatants.find((x) => x.id === id)!;
  const ouvrir: Record<Flux, () => void> = {
    attaque: () => cliquerSurLeCombattant(g, 'c', { confirm: true }),
    defense: () => { ouvrirLaDefense(g, banc.setState, acteur('c'), acteur('h'), acteur('c').weapons![0], { passe: PASSE }); },
    incantation: () => { g().incanterLeSort('h', SORT.id); cliquerSurLeCombattant(g, 'c', { confirm: true }); },
  };
  const etape = { attaque: idDeLAttaque, defense: idDeLaDefense, incantation: idDeLIncantation };
  /** Le flux de la porte et l'étape qui jouent le jet `flux`. */
  const geste = (flux: Flux): ['cascade', string] => ['cascade', etape[flux](g())];
  /** Le jet du flux tombe à `de` ; rend ce qui ferme sa relance, et si elle ne coûte rien. */
  const jeter = (flux: Flux, de: number) => {
    ouvrir[flux]();
    const [jet, pid] = geste(flux);
    g().jetLancer(jet, pid);
    g().jetImposerLeResultat(jet, de, pid);
    return { ferme: fermeturesDuFlux(g(), jet, pid).relancer, gratuite: relanceGratuiteDeLaFenetre(g()) };
  };
  return { g, banc, acteur, geste, jeter, chance: () => acteur('h').fortune };
}

describe('la relance gardée, dans la fenêtre du jet', () => {
  poserLesSorts(SORT, CHER);

  it.each([['attaque', '4e'], ['attaque', '5e'], ['defense', '4e']] as const)('%s (%s) : sans Chance, après un échec comme une réussite, et le second résultat tient', (flux, coeur) => {
    for (const de of [97, 12]) {
      const { g, geste, jeter, chance } = lice({ jets: [flux] }, coeur);
      expect(jeter(flux, de), `dé ${de}`).toEqual({ ferme: null, gratuite: true });
      g().jetRelancer(...geste(flux));
      expect([fermeturesDuFlux(g(), ...geste(flux)).relancer, chance()]).toEqual(['dejaRelance', 3]);
    }
  });

  it('l’Incantation : la relance d’une réussite seulement ; l’échec garde le prix de la Chance', () => {
    const op = { jets: ['incantation'], surReussiteSeulement: true } as const;
    const apresUneReussite = lice({ ...op, jets: [...op.jets] });
    expect(apresUneReussite.jeter('incantation', 12)).toEqual({ ferme: null, gratuite: true });
    apresUneReussite.g().jetRelancer('cascade', idDeLIncantation(apresUneReussite.g()));
    expect(fermeturesDuFlux(apresUneReussite.g(), 'cascade', idDeLIncantation(apresUneReussite.g())).relancer).toBe('dejaRelance');
    const apresUnEchec = lice({ ...op, jets: [...op.jets] });
    expect(apresUnEchec.jeter('incantation', 97)).toEqual({ ferme: null, gratuite: false });
    apresUnEchec.g().jetRelancer('cascade', idDeLIncantation(apresUnEchec.g()));
    expect(apresUnEchec.chance()).toBe(2);
  });

  it('ne sert ni un autre genre de jet, ni une autre Compétence', () => {
    expect(lice({ jets: ['defense'] }).jeter('attaque', 97).gratuite).toBe(false);
    expect(lice({ jets: ['attaque'], skills: ['esquive'] }).jeter('attaque', 97).gratuite).toBe(false);
  });

  it.each([[true, 60, 5], [true, 97, 97], [false, 60, 60]])('le lanceur que conduit le moteur (gardée : %s), au dé %i, retient %i', (garde, de, retenu) => {
    const { g, banc, acteur } = lice(undefined);
    const ia = acteur('c');
    Object.assign(ia, { spells: [CHER.id], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }], characteristics: { ...ia.characteristics, intelligence: 50 } });
    if (garde) applyOps(ia, [{ op: 'relanceTenue', jets: ['incantation'], surReussiteSeulement: true }], { idNeuf: idsDeTest, auteurId: null });
    banc.setState({ net: { ...g().net, gmSeat: undefined }, ...incantationPosee({ casterId: 'c', targetId: 'h', spellId: CHER.id, missile: false, result: null } as never) });
    imposerLesD100(de, 5);
    lancerLIncantation(g, banc.setState, jeterLeD100);
    expect(incantationEnCours(g())!.result!.roll).toBe(retenu);
  });

  /** L'ennemi porteur (`garde`) d'une relance de ses attaques, que tient une main (`tenu`) ou le moteur. */
  const assaillant = (garde: boolean, tenu = false) => {
    const l = lice(undefined);
    if (garde) applyOps(l.acteur('c'), [{ op: 'relanceTenue', jets: ['attaque'] }], { idNeuf: idsDeTest, auteurId: null });
    if (!tenu) l.banc.setState({ net: { ...l.g().net, gmSeat: undefined } });
    return { ...l, arme: l.acteur('c').weapons![0] };
  };

  it.each([[true, 5], [false, 95]])('l’attaque du moteur qui ouvre la Défense (gardée : %s) retient le dé %i', (garde, retenu) => {
    const { g, banc, acteur, arme } = assaillant(garde);
    imposerLesD100(95, 5);
    ouvrirLaDefense(g, banc.setState, acteur('c'), acteur('h'), arme, { passe: PASSE });
    expect(defenseEnCours(g())!.atk.roll).toBe(retenu);
  });

  it.each([[true, false, 5], [false, false, 95], [true, true, 95]])('la frappe de la seconde arme (gardée : %s ; tenue par une main : %s) retient le dé %i', (garde, tenu, retenu) => {
    const { g, banc, acteur, arme } = assaillant(garde, tenu);
    imposerLesD100(5);
    expect(resolveDualSecond(g, banc.setState, acteur('c'), acteur('h'), arme, 95).res.attackerRoll).toBe(retenu);
  });

  it('le bouton dit une relance sans prix', () => {
    const { g, jeter } = lice({ jets: ['attaque'] });
    jeter('attaque', 97);
    expect(fenetreADessiner(g())!.gestes.find((x) => x.verbe === 'jetRelancer')).toMatchObject({ ouvert: true });
  });
});
