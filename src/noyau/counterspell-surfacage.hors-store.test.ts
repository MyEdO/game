import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { castSpell, ouvrirLIncantation } from './combat/incantation';
import { counterspellCandidates } from './combat/contreSort';
import { intentAllowedFor, influencesLocally, canFixDie } from './netOwnership';
import { seedBattleRng } from './battleRng';
import { setDesFixes } from '../engine/fixedDie';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { entreesDuContreSort, reluDans } from './combatDeTest.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { drFixe } from '../engine/tests.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/**
 * #1028 — Contre-sort (Dissipation, LDB 46 l.159) : le surfaçage suit la POSSESSION, jamais le `kind`
 * (doctrine #989 `defenseSurfaced`/`jetSurfaced`, #1005 `seatInfluences`). Un contre-lanceur ENNEMI
 * conduit par le siège MJ déclare et prend SA rangée dans la bande du Contre-sort (choix, influences, dé fixé) au lieu
 * d'être roulé en silence ; sans siège MJ, il est déclaré d'office et sa rangée naît témoin, au même dé (différentielle).
 */
const NET0 = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };

/** Héros sorcier (Langue (Magick)) + ennemie contre-lanceuse façon Eusapia, à portée l'un de l'autre. */
function setup() {
  const hero = createHero({ idNeuf: idsDeTest,
    speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W',
    careerTalent: { id: 'magie-mineure' }, seed: 707,
  });
  hero.spells = ['flechette'];
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  E.characteristics.intelligence = 48; E.characteristics['force-mentale'] = 53;
  E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
  E.spells = ['carreau'];
  H.pos = { x: 10, y: 10 };
  E.pos = { x: 12, y: 10 };
  banc.setState({ battle: { ...b }, net: { ...banc.getState().net, ...NET0 } });
  return { H: reluDans(banc.getState, H), E: reluDans(banc.getState, E) };
}

/** Incantation FIGÉE du héros (réussie, non critique), son étape-hôte au curseur : le Contre-sort a seulement un jet
 *  à trancher — aucun aléa de l'incantation n'entre dans la différentielle. */
function freezeHeroCast(H: Combatant, E: Combatant) {
  banc.setState({
    pendingCascade: null,
  } as unknown as Partial<Jeu>);
  ouvrirLIncantation(banc.getState, banc.setState, H, {
      casterId: H.id, targetId: E.id, spellId: 'flechette', missile: true,
      result: { cast: true, roll: 30, target: 60, sl: drFixe(3), isCritical: false, isFumble: false },
    });
  E.dispelledThisRound = undefined;
}

/** L'étape au curseur de la séquence. */
const auCurseur = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };

const net = (over: Partial<Jeu['net']>) =>
  banc.setState({ net: { ...banc.getState().net, ...NET0, ...over } as Jeu['net'] });

describe('#1028 — Contre-sort : la POSSESSION décide du surfaçage, jamais le kind', () => {
  it('A — siège MJ posé : le contre-lanceur ENNEMI d’un Sort de héros prend une rangée INTERACTIVE (plus de jet volé)', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    net({ gmSeat: 0 });
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    jeterLIncantation(banc.getState());
    banc.getState().jetValider('cascade');
    expect(auCurseur(), 'le MJ déclare au lieu d’un chant d’office').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: E.id });
    expect(E.dispelledThisRound, 'l’essai du Round n’est pas engagé sans déclaration').toBeFalsy();
    banc.getState().jetRegler('cascade', 'choix', 'solo', auCurseur().id);
    banc.getState().jetValider('cascade');
    const rangees = auCurseur().participants!;
    expect(rangees.map((p) => p.id)).toEqual([E.id]);
    expect(rangees[0].interactive, 'rangée du MJ : influences, dé fixé').toBe(true);
    expect(rangees[0].result, 'rien n’est roulé avant que le MJ ne le décide').toBeNull();
  });

  it('B — la rangée ennemie appartient au SEUL siège MJ (intent + affichage + dé fixé)', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    net({ mode: 'hote', mySeat: 2, gmSeat: 2, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } as Partial<Jeu['net']>);
    freezeHeroCast(H, E);
    banc.getState().jetValider('cascade');
    banc.getState().jetRegler('cascade', 'choix', 'solo', auCurseur().id);
    banc.getState().jetValider('cascade');
    expect(auCurseur().participants![0].id).toBe(E.id);
    const s = banc.getState();
    for (const verb of ['jetLancer', 'jetForcerLaReussite', 'jetPactiser']) {
      expect(intentAllowedFor(s, 2, verb, ['cascadeEnBande', E.id]), `${verb} — siège MJ`).toBe(true);
      expect(intentAllowedFor(s, 0, verb, ['cascadeEnBande', E.id]), `${verb} — hôte non MJ`).toBe(false);
      expect(intentAllowedFor(s, 1, verb, ['cascadeEnBande', E.id]), `${verb} — joueur : ce n’est pas son jet`).toBe(false);
    }
    expect(influencesLocally(s, E.id), 'siège local = MJ → la rangée est influençable').toBe(true);
    setDesFixes(true);
    expect(canFixDie(banc.getState(), E.id), 'dé fixé offert au MJ sur SA rangée').toBe(true);
    net({ mode: 'hote', mySeat: 1, gmSeat: 2, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } as Partial<Jeu['net']>);
    expect(influencesLocally(banc.getState(), E.id), 'siège local = joueur → rangée en lecture').toBe(false);
    expect(canFixDie(banc.getState(), E.id)).toBe(false);
  });

  it('C — SOLO (aucun siège MJ) : l’ennemie déclarée d’office jette au MÊME dé que la rangée du MJ (différentielle seedée)', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    // (1) SOLO : déclarée d'office, sa rangée naît roulée contre le jet figé.
    freezeHeroCast(H, E);
    seedBattleRng(11);
    banc.getState().jetValider('cascade');
    expect(auCurseur().participants!.map((p) => [p.id, p.interactive])).toEqual([[E.id, false]]);
    banc.getState().jetValider('cascade');
    const inline = incantationEnCours(banc.getState())!.result;
    expect(entreesDuContreSort(banc.getState, H.id).map((e) => e.actorId), 'le Contre-sort a bien été joué').toEqual([E.id]);
    expect(E.dispelledThisRound).toBe(true);
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState()), 'l’hôte qui reprend applique').toBeNull();

    // (2) MÊME jet, siège MJ : sa déclaration (« Contrer seul », le défaut posé d'office en solo), puis sa rangée jouée.
    // À dés égaux, l'issue écrite sur l'étape est la MÊME — la tenue ne change QUE qui lance le dé.
    freezeHeroCast(H, E);
    net({ gmSeat: 0 });
    banc.getState().jetValider('cascade');
    banc.getState().jetRegler('cascade', 'choix', 'solo', auCurseur().id);
    seedBattleRng(11);
    banc.getState().jetValider('cascade');
    banc.getState().jetLancer('cascadeEnBande', E.id);
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState())!.result).toEqual(inline);
  });

  it('D — Sort ENNEMI (IA) : chaque contre-lanceur héros garde SA rangée, à SON siège', () => {
    banc.getState().ensemencerLeTirage(3);
    const w2 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W2', careerTalent: { id: 'magie-mineure' }, seed: 101 });
    w2.spells = ['flechette'];
    const { H, E } = setup();
    const b = banc.getState().battle!;
    const h2 = combattantDeTest({ ...w2, id: 'h2', pos: { x: 10, y: 11 }, camp: 'groupe' });
    banc.setState({ battle: { ...b, combatants: [...b.combatants, h2], order: [...b.order, h2.id] } });
    net({ mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { [h2.id]: 1 }, slots: [0, 1, 0, 0] } as Partial<Jeu['net']>);
    expect(counterspellCandidates(banc.getState().battle, banc.getState().scene, (c) => voileDuLieu(banc.getState(), c), E, H, banc.getState().catalogue).map((c) => c.id))
      .toEqual(expect.arrayContaining([H.id, h2.id]));
    castSpell(banc.getState, banc.setState, E, H, 'carreau', null); // lanceur IA : jet figé, « Valider » à la table
    banc.getState().jetValider('cascade');
    const declarants: (string | undefined)[] = [];
    for (let k = 0; k < 2 && auCurseur().kind === 'declaration-de-contre-sort'; k++) {
      declarants.push(auCurseur().actorId);
      avanceEtapeCascade(banc.getState, undefined, () => 'solo');
    }
    expect(declarants, 'chaque héros déclare').toEqual(expect.arrayContaining([H.id, h2.id]));
    const rangees = auCurseur().participants!;
    expect(rangees.map((p) => p.id)).toEqual(expect.arrayContaining([H.id, h2.id]));
    expect(rangees.every((p) => p.interactive), 'deux héros joués → deux rangées interactives').toBe(true);
    const s = banc.getState();
    expect(intentAllowedFor(s, 0, 'jetLancer', ['cascadeEnBande', H.id]), 'rangée du héros de l’hôte').toBe(true);
    expect(intentAllowedFor(s, 1, 'jetLancer', ['cascadeEnBande', H.id]), 'un siège ne joue pas la rangée d’un autre').toBe(false);
    expect(intentAllowedFor(s, 1, 'jetLancer', ['cascadeEnBande', h2.id]), 'rangée du héros du siège 1').toBe(true);
    expect(intentAllowedFor(s, 0, 'jetLancer', ['cascadeEnBande', h2.id])).toBe(false);
  });
});
