/**
 * Câblage RÉEL du pas de Surincantation « Durée » jusqu'à `rollTable.extraRollsPerStep`
 * (EDOC 103 l.9-15), pour la feuille `on:'target'` NON-missile (son site `runCastFlow`
 * dans `applyCast`, `src/noyau/combat/resolutionDuSort.ts`). Passe par le VRAI flux de commit
 * (réglage `incantation.surincantationDuree` + `jetValider('incantation')`, comme la modale) — AUCUN `extras`/`ctx` forgé à la main : si
 * le site d'appel omet `overcastDurationSteps`, ce test doit ÉCHOUER.
 *
 * Le jet sur le Tableau est DÉCLINABLE (EDOC 103 l.15 « vous POUVEZ ») — le réglage `incantation.jetsDeTable` borne le
 * nombre de jets sans jamais raccourcir la prolongation de durée (couplage ASYMÉTRIQUE).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { CastResult } from '../engine/magic';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { projeter } from '../hote/projection';
import { pendingPlusExtensions, resolvePlusExtension, tickDurations } from '../engine/conditions';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { battleRng } from './battleRng';
import { draineEtapes, poseSurDeNonTombe, tomberLesDes } from './cascade.testkit';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { composerLeJeu } from '../hote/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

let banc: Banc;
describe('Câblage — pas de Surincantation Durée → rollTable.extraRollsPerStep (feuille on:target, non-missile)', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); });

  it('2 pas alloués (modale, réglage `incantation.surincantationDuree`) → 3 octrois sur le Tableau ET durée ×3, « à la fois » (EDOC 103 l.15)', () => {
    const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
    W.talents = [...(W.talents ?? []), { talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
    W.spells = ['allure-demoniaque'];
    W.characteristics.sociabilite = 40; // Bonus 4 → durée de base non nulle, la prolongation ×3 est mesurable
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.getState().ensemencerLeTirage(7);
    const b = banc.getState().battle!;
    const heroC = b.combatants.find((c) => c.label === 'W')!;
    const turn = b.order.indexOf(heroC.id);
    banc.setState({ battle: { ...b, turn, action: 'incantation', selectedSpellId: 'allure-demoniaque', acted: false } });
    cliquerSurLeCombattant(banc.getState, heroC.id); // cible = soi (spell.target.kind === 'self')
    expect(incantationEnCours(banc.getState())).not.toBeNull();
    // Résultat de Test FIGÉ (préconditions du scénario, PAS le câblage sous test) : DR 12 → budget
    // de Surincantation = floor((12 − NI 8) / 2) = 2 pas, alloués ci-dessous via la VRAIE action de
    // modale `jetRegler('cascade', 'surincantationDuree', …)` (jamais un `result`/`extras` composé pour l'occasion).
    reglerLIncantation(banc.setState, { result: { cast: true, roll: 20, target: 90, sl: 12, isCritical: false, isFumble: false } as CastResult });
    banc.getState().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast).toEqual({ range: 0, zone: 0, duration: 2, targets: 0, damage: 0, option: 0 });
    banc.getState().jetValider('cascade'); // « Appliquer » — VRAI applyCast → runCastFlow (site sous test)
    tomberLesDes(banc.getState);
    const heroAfter = banc.getState().battle?.combatants.find((c) => c.id === heroC.id) ?? banc.getState().party.find((h) => h.id === heroC.id)!;
    const octrois = (heroAfter.activeEffects ?? []).filter((e) => e.grantedTrait || e.grantedMutation);
    expect(octrois).toHaveLength(3); // 1 + 2 pas de Durée — PAS 1 (preuve du câblage)
    // « À la fois » (EDOC 103 l.15) : le MÊME pas prolonge aussi la durée (×(1+2)=×3), portée par
    // CHAQUE ActiveEffect posé par ce lancement.
    for (const e of octrois) expect(e.duration).toEqual({ scale: 'rounds', left: 12 }); // (Bonus Soc. 4) × 3
  });

  const setup = () => {
    const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
    W.talents = [...(W.talents ?? []), { talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
    W.spells = ['allure-demoniaque'];
    W.characteristics.sociabilite = 40;
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.getState().ensemencerLeTirage(7);
    const b = banc.getState().battle!;
    const heroC = b.combatants.find((c) => c.label === 'W')!;
    const turn = b.order.indexOf(heroC.id);
    banc.setState({ battle: { ...b, turn, action: 'incantation', selectedSpellId: 'allure-demoniaque', acted: false } });
    cliquerSurLeCombattant(banc.getState, heroC.id);
    reglerLIncantation(banc.setState, { result: { cast: true, roll: 20, target: 90, sl: 12, isCritical: false, isFumble: false } as CastResult });
    banc.getState().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(banc.getState()));
    return heroC.id;
  };

  it('2 pas alloués, 1 jet CHOISI (réglage `incantation.jetsDeTable`) → 2 octrois ET durée toujours ×3 (déclinable, EDOC 103 l.15)', () => {
    const heroId = setup();
    banc.getState().jetRegler('cascade', 'jetsDeTable', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.chosenTableRolls).toBe(1);
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    const heroAfter = banc.getState().battle?.combatants.find((c) => c.id === heroId) ?? banc.getState().party.find((h) => h.id === heroId)!;
    const octrois = (heroAfter.activeEffects ?? []).filter((e) => e.grantedTrait || e.grantedMutation);
    expect(octrois).toHaveLength(2); // 1 + 1 jet choisi — PAS 3
    for (const e of octrois) expect(e.duration).toEqual({ scale: 'rounds', left: 12 }); // durée ×3 malgré le jet décliné
  });

  it('2 pas alloués, 0 jet CHOISI → 1 octroi ET durée toujours ×3', () => {
    const heroId = setup();
    banc.getState().jetRegler('cascade', 'jetsDeTable', 0, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.chosenTableRolls).toBe(0);
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    const heroAfter = banc.getState().battle?.combatants.find((c) => c.id === heroId) ?? banc.getState().party.find((h) => h.id === heroId)!;
    const octrois = (heroAfter.activeEffects ?? []).filter((e) => e.grantedTrait || e.grantedMutation);
    expect(octrois).toHaveLength(1);
    for (const e of octrois) expect(e.duration).toEqual({ scale: 'rounds', left: 12 });
  });
});

describe('Allure démoniaque de Tzeentch — EDOC 100 l.20, EDOC 103 l.15', () => {
  const SORT = 'allure-demoniaque';
  const SORT_DE_FEU = 'couronne-de-flammes';
  const SORT_DE_VIE = 'ecorce';
  const ORIGINE = { kind: 'sort', id: SORT };

  function lancerAllure() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
    h.talents = [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }];
    h.spells = [SORT];
    h.characteristics.intelligence = 90;
    h.characteristics.sociabilite = 40;
    h.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 5 }];
    const banc = ouvrirLeBanc({
      desFixes: true,
      catalogue: composerLeJeu({ regles: { 'magie-vdm-incantation': false } }),
      etat: { party: [h] },
    });
    const jeu = banc.getState;
    const porteur = () => jeu().party[0];
    const etape = () => {
      const sequence = jeu().pendingCascade;
      return sequence?.participants[sequence.cursor];
    };
    jeu().incanterLeSort(h.id, SORT_DE_FEU, h.id);
    expect(incantationEnCours(jeu()), 'le Domaine ne précède pas le choix').toBeNull();
    jeu().incanterLeSort(h.id, SORT, h.id);
    jeterLIncantation(jeu());
    jeu().jetImposerLeResultat('cascade', 7, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.result).toMatchObject({ roll: 7, cast: true });
    return { banc, jeu, porteur, etape };
  }

  it('fait choisir le Domaine avant tout octroi, puis ouvre ses sorts jusqu’à l’expiration', () => {
    const { banc, jeu, porteur, etape } = lancerAllure();
    jeu().jetValider('cascade');
    tomberLesDes(jeu, poseSurDeNonTombe(10));
    jeu().ensemencerLeTirage(4);
    const prochain = battleRng().int(1, 100);
    jeu().ensemencerLeTirage(4);
    const choix = etape()!;
    const domaines = choix.options?.map(({ key }) => key);
    expect(choix).toMatchObject({ kind: 'choixDOp', actorId: porteur().id, meta: { opsDeCtx: { gele: { rolled: 10 } } } });
    expect(domaines).toEqual(expect.arrayContaining(['feu', 'vie', 'nurgle', 'slaanesh', 'tzeentch']));
    expect(domaines).not.toEqual(expect.arrayContaining(['gueule']));
    expect(domaines).not.toEqual(expect.arrayContaining(['indivisible']));
    expect(porteur().traits?.some((trait) => trait.id === 'lanceur-de-sorts')).toBeFalsy();
    expect(sortsDisponibles(porteur())).toEqual([SORT]);
    const projection = projeter(jeu(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    expect(projection.fenetre?.etape).toEqual({ id: choix.id, genre: 'choixDOp', interaction: 'choix', choix: domaines });

    const json = exporterLaSauvegarde(snapshotSave(jeu(), '2026-11-21T00:00:00.000Z'));
    const lue = lireSave(json, null);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState(chargerLaSave(lue).etat);
    jeu().jetRegler('cascade', 'choix', 'Feu', choix.id);
    expect(etape()?.chosen).toBeUndefined();
    jeu().jetRegler('cascade', 'choix', 'feu', choix.id);
    expect(etape()?.chosen).toBe('feu');
    expect(porteur().traits?.some((trait) => trait.id === 'lanceur-de-sorts')).toBeFalsy();
    jeu().jetValider('cascade');
    draineEtapes(jeu);

    const effet = porteur().activeEffects?.find((e) => e.grantedTrait?.id === 'lanceur-de-sorts');
    if (!effet) throw new Error('Le Domaine choisi doit produire un effet qui accorde le Trait.');
    expect(effet).toMatchObject({ grantedTrait: { id: 'lanceur-de-sorts', arg: 'feu', src: ORIGINE }, duration: { scale: 'rounds', left: 4 } });
    expect(porteur().spells).toEqual([SORT]);
    expect(sortsDisponibles(porteur())).toContain(SORT_DE_FEU);
    expect(sortsDisponibles(porteur())).not.toContain(SORT_DE_VIE);
    expect(battleRng().int(1, 100), 'choisir le Domaine ne retire aucun dé').toBe(prochain);
    jeu().incanterLeSort(porteur().id, SORT_DE_FEU, porteur().id);
    expect(incantationEnCours(jeu())?.spellId).toBe(SORT_DE_FEU);
    jeu().jetAnnuler('cascade');
    for (let round = 0; round < 4; round++) tickDurations(porteur());
    expect(effet.awaitingExtension).toBe(true);
    resolvePlusExtension(porteur(), pendingPlusExtensions(porteur()).find((o) => o.effets.includes(effet))!, false);
    expect(sortsDisponibles(porteur())).toEqual([SORT]);
    jeu().incanterLeSort(porteur().id, SORT_DE_FEU, porteur().id);
    expect(incantationEnCours(jeu())).toBeNull();
  });

  it('deux rangées 10 font deux choix distincts sans relancer le Tableau', () => {
    const { banc, jeu, porteur, etape } = lancerAllure();
    const pending = incantationEnCours(jeu())!;
    reglerLIncantation(banc.setState, { result: { ...pending.result!, sl: drFixe(10) } });
    jeu().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(jeu()));
    jeu().jetValider('cascade');
    tomberLesDes(jeu, poseSurDeNonTombe(10));
    const premier = etape()!;
    jeu().jetRegler('cascade', 'choix', 'feu', premier.id);
    jeu().jetValider('cascade');
    tomberLesDes(jeu, () => { throw new Error('le Tableau ne se relance pas'); });
    const second = etape()!;
    expect(second.kind).toBe('choixDOp');
    expect(second.id).not.toBe(premier.id);
    expect(second.chosen).toBeUndefined();
    jeu().jetRegler('cascade', 'choix', 'mort', second.id);
    jeu().jetValider('cascade');
    const accordes = (porteur().activeEffects ?? []).filter((e) => e.grantedTrait?.id === 'lanceur-de-sorts');
    expect(accordes.map((e) => e.grantedTrait!.arg)).toEqual(['feu', 'mort']);
    expect(accordes.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 8 }, { scale: 'rounds', left: 8 }]);
  });
});
