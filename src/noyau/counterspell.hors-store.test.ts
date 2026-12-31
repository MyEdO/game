import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { castSpell } from './combat/incantation';
import { resolveRoundBoundary, advanceTurn } from './combat/passageDuTour';
import { counterspellCandidates, contreSortAttendu } from './combat/contreSort';
import { createHero } from '../engine/character';
import { acquerirTalent } from '../engine/careerSlots';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreesDuContreSort, reluDans } from './combatDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Joue l'incantation en cours jusqu'à son application : chaque « Valider » d'hôte, chaque étape du Contre-sort que
 *  la séquence tient au curseur (`declaration` : le choix des déclarants tenus). */
function jouerLIncantation(declaration = 'passer'): void {
  for (let k = 0; k < 12 && incantationEnCours(banc.getState()); k++) {
    avanceEtapeCascade(banc.getState, undefined, () => declaration);
  }
}

/** Dissipation / Contre-sort (LDB 46 l.159) : Test opposé de Langue (Magick) contre une
 *  incantation — IA (ennemi → héros) et action joueur (héros → ennemi), un seul par Round. */
describe('Contre-sort (Dissipation, LDB 46 l.159)', () => {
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
    // L'ennemi devient une lanceuse façon Eusapia : Langue (Magick) 63 (Int 48 + 15), Carreau connu.
    E.characteristics.intelligence = 48; E.characteristics['force-mentale'] = 53;
    E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
    E.spells = ['carreau'];
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 12, y: 10 }; // à 2 cases : dans les FM mètres de chacun
    banc.setState({ battle: { ...b } });
    return { H: reluDans(banc.getState, H), E: reluDans(banc.getState, E) };
  }

  it.each([1, 3, 7])('un refus d’incanter n’a pas de Test à contrer : ni Contre-sort, ni effet, le journal dit le refus (graine %i ; LDB 09 l.17)', (graine) => {
    banc.getState().ensemencerLeTirage(graine);
    const { H, E } = setup();
    H.skills = H.skills.filter((sk) => sk.id !== 'langue');
    H.spells = ['tendre-l-oreille'];
    castSpell(banc.getState, banc.setState, H, E, 'tendre-l-oreille', null);
    jeterLIncantation(banc.getState());
    for (let k = 0; k < 4 && incantationEnCours(banc.getState()); k++) banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState()), 'aucun effet d’Incantation Critique en attente').toBeNull();
    expect(entreesDuContreSort(banc.getState, H.id), 'aucun Contre-sort').toEqual([]);
    expect(reluDans(banc.getState, E).dispelledThisRound, 'l’essai du Round reste entier').toBeFalsy();
    const journal = banc.getState().battle!.log.map((e) => e.entree);
    expect(journal.filter((e) => e.sorte === 'fait'), 'aucun effet appliqué').toEqual([]);
    expect(journal.filter((e) => e.sorte === 'incantation')).toEqual([
      expect.objectContaining({ issue: { genre: 'nonMaitrisee', competence: { skill: { id: 'langue', spec: 'magick' } } } }),
    ]);
  });

  it('candidats : lanceur du camp opposé, ciblé ou point vu à ≤ FM mètres ; un seul essai par Round', () => {
    const { H, E } = setup();
    expect(counterspellCandidates(banc.getState().battle, banc.getState().scene, (c) => voileDuLieu(banc.getState(), c), H, E, banc.getState().catalogue).map((c) => c.id)).toContain(E.id);
    E.dispelledThisRound = true; // essai consommé
    expect(counterspellCandidates(banc.getState().battle, banc.getState().scene, (c) => voileDuLieu(banc.getState(), c), H, E, banc.getState().catalogue)).toHaveLength(0);
    E.dispelledThisRound = undefined;
    E.skills = []; // plus lanceuse (ni Compétence ni Trait)
    expect(counterspellCandidates(banc.getState().battle, banc.getState().scene, (c) => voileDuLieu(banc.getState(), c), H, E, banc.getState().catalogue)).toHaveLength(0);
  });

  it('IA : l’ennemie contre le Sort du héros au « Valider » de son incantation, un essai par Round', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.isCritical, 'prémisse : aucun choix de Critique dû').toBe(false);
    expect(entreesDuContreSort(banc.getState, H.id), 'rien au jet : le Contre-sort suit les déclarations').toEqual([]);
    jouerLIncantation();
    expect(entreesDuContreSort(banc.getState, H.id).map((e) => e.actorId)).toEqual([E.id]);
    expect(reluDans(banc.getState, E).dispelledThisRound).toBe(true);
    // 2e incantation du même Round : l'essai est consommé, plus de candidat.
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    jeterLIncantation(banc.getState());
    expect(contreSortAttendu(banc.getState(), incantationEnCours(banc.getState())!), 'l’essai du Round est consommé').toEqual([]);
  });

  it.each([
    { graine: 1, dissipe: true },
    { graine: 3, dissipe: false },
  ])('UNE entrée de Contre-sort au journal de combat, du contre-lanceur vers le lanceur (graine $graine, dissipé : $dissipe)', ({ graine, dissipe }) => {
    banc.getState().ensemencerLeTirage(graine);
    const { H, E } = setup();
    H.spells = ['tendre-l-oreille']; // sans Projectile : la ligne du Sort va au journal à sa résolution
    castSpell(banc.getState, banc.setState, H, E, 'tendre-l-oreille', null);
    jeterLIncantation(banc.getState());
    let dispelled: boolean | undefined;
    const stop = banc.subscribe((s) => { dispelled ??= incantationEnCours(s)?.result?.dispelled; });
    try { jouerLIncantation(); } finally { stop(); }
    expect(!!dispelled, 'le dé de la graine').toBe(dissipe);
    draineCascade(banc.getState);
    const journal = banc.getState().battle!.log;
    const [entree, ...autres] = entreesDuContreSort(banc.getState, H.id);
    expect(autres).toEqual([]);
    expect(entree).toMatchObject({ kind: 'sort', actorId: E.id, targetId: H.id });
    expect(entree.entree).toMatchObject({ sorte: 'jet', reussi: dissipe, contexte: { id: 'contreSort' } });
    expect(journal.filter((e) => e.entree.sorte === 'jet' && e.entree.contexte?.id === 'contreSort'), 'aucune autre entrée ne la recopie').toHaveLength(1);
    expect(journal.filter((e) => e.entree.sorte === 'incantation'), 'le Sort se dit une fois, sauf dissipé').toHaveLength(dissipe ? 0 : 1);
  });

  it('c’est le JET qui appelle le Contre-sort, pas l’aboutissement du Sort (LDB 46 l.159)', () => {
    const { H, E } = setup();
    const open = (cast: boolean) => contreSortAttendu(banc.getState(), { casterId: E.id, targetId: H.id, spellId: 'carreau', missile: true,
      result: { cast, roll: 20, target: 145, sl: drFixe(12), isCritical: false, isFumble: false } });
    // « vous pouvez opposer le Test d'Incantation » : l'objet du Test opposé est le JET, et « le Sort
    // utilise le DR du Test opposé pour déterminer si l'incantation a réussi » — la réussite est
    // POSTÉRIEURE au Contre-sort. Le DR obtenu par le lanceur ne conditionne donc pas la fenêtre.
    expect(open(true).map((c) => c.id)).toContain(H.id);
    expect(open(false).map((c) => c.id), 'un DR insuffisant n’est pas un verrou').toContain(H.id);
  });

  it('IA : le Sort ennemi SUSPEND le tour ; résoudre la réaction rend la main', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    poserLesBlessures(H, blessuresDeBase(99, 99, H)); // survit au Carreau : le sujet est la suspension
    banc.setState({
      battle: { ...banc.getState().battle!, order: [H.id, E.id], turn: 0, action: null, movementUsed: 0, movedPreAction: false, acted: false },
      pendingRoundStart: null,
    });
    advanceTurn(banc.getState, banc.setState); // H finit → E actif → IA : Carreau pré-roulé (aucun « Lancer »)
    banc.avancer(5000);
    let st = banc.getState();
    expect(incantationEnCours(st)?.casterId).toBe(E.id); // incantation ennemie figée → tour suspendu sur le lanceur
    expect(st.battle!.order[st.battle!.turn]).toBe(E.id);
    expect(st.battle!.round).toBe(1);
    // Le « Valider » de la table cède la main au Contre-sort dû : le héros tenu déclare qu'il passe, puis l'hôte qui
    // reprend applique ; la main passe.
    jouerLIncantation('passer');
    banc.avancer(2000);
    // Une Maladresse de l'IA déclare son étape à table comme partout (#1426) : la main ne repasse
    // qu'une fois la séquence de conséquence jouée (le socle a déjà tiré ce que nul siège ne tient).
    draineCascade(banc.getState);
    banc.avancer(2000);
    st = banc.getState();
    expect(incantationEnCours(st)).toBeNull();
    expect(st.battle!.round).toBe(2); // frontière franchie : la main est bien passée
  });

  it('frontière de Round : l’essai de Contre-sort se réarme (LDB 46 : « chaque Round »)', () => {
    const { E } = setup();
    E.dispelledThisRound = true;
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.dispelledThisRound).toBeUndefined();
  });

  it('une Prière ne se dissipe pas (LDB 46 : « Si un SORT vous cible »)', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H } = setup();
    const hero = banc.getState().battle!.combatants.find((c) => c.id === H.id)! as Combatant;
    hero.skills = [...hero.skills, { id: 'priere', characteristic: 'sociabilite', advances: 5 }];
    acquerirTalent(hero, { id: 'beni', spec: 'shallya' }); // LDB 10 l.109
    hero.spells = ['benediction-de-guerison'];
    castSpell(banc.getState, banc.setState, hero, hero, 'benediction-de-guerison', null);
    jeterLIncantation(banc.getState());
    expect(contreSortAttendu(banc.getState(), incantationEnCours(banc.getState())!), 'une Prière ne se dissipe pas').toEqual([]);
  });
});
