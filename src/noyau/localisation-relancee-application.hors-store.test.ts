import { hitLocationByShape } from '../engine/localisationDuCoup';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { createHero } from '../engine/character';
import { critTableRows, critTableKeyFor } from '../engine/critical';
import { makeRNG } from '../engine/dice';
import { findTableEntry } from '../engine/tables';
import { testScene } from '../scenes/scene.testkit';
import { LOCALISATIONS_DE_COUP, type Combatant, type HitLocation, type Weapon } from '../engine/types';
import { deDeLaLocalisation } from '../engine/critical.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { critiquesDe } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** T7 — le verdict de relance naît au jet, son d100 tombe à la porte des jets à l'application, une fois. LDB 18 l.53, l.55 ; #1595 c.6226467544. */

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

function arene() {
  banc.getState().ensemencerLeTirage(7);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 7 });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined } });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
  poserLesBlessures(cible, blessuresDeBase(20, 20, cible));
  cible.important = true;
  return { H, cible };
}

const critiqueA = (loc: HitLocation) => critiquesDe(banc.getState().battle!.log.map((l) => l.entree)).some((c) => c.localisation === loc);

describe('T7 — la nouvelle Localisation se tire à la porte des jets, une fois, avant le tableau', () => {
  const frappe = (H: Combatant, cible: Combatant) =>
    rederivePassiveAttack(H, cible, epee, { roll: 44, target: 90, success: true, sl: 0, isDouble: true } as never, 'melee', {});

  it('le jet ne tire aucun dé ; l’application tire la Localisation, puis le tableau, et rien d’autre', () => {
    const graine = 11;
    const temoin = makeRNG(graine);
    const lieu = hitLocationByShape(temoin.int(1, 100), 'humanoide');
    const deTable = temoin.int(1, 100);
    const { H, cible } = arene();
    seedBattleRng(graine);
    const res = frappe(H, cible);
    expect(res.critLocation, 'le verdict naît au jet, le lieu reste à tirer').toBe('aTirer');
    const des = vi.spyOn(battleRng(), 'int');

    applyAttackResult(banc.getState, banc.setState, H, cible, epee, res, { suite: { passe: PASSE } });
    draineCascade(banc.getState);

    const apres = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
    const rangee = findTableEntry(critTableRows('ldb', critTableKeyFor(lieu)), deTable).id;
    expect(apres.critEntriesSuffered, 'le second d100 est celui du tableau de ce lieu').toEqual([rangee]);
    expect(critiqueA(lieu)).toBe(true);
    expect(des.mock.calls.filter(([, max]) => max === 100), 'un d100 pour le lieu, un pour le tableau').toHaveLength(2);
  });

  it('chaque valeur posée au d100 de l’étape décide du lieu du Critique', () => {
    for (const lieu of LOCALISATIONS_DE_COUP) {
      const { H, cible } = arene();
      applyAttackResult(banc.getState, banc.setState, H, cible, epee, frappe(H, cible), { suite: { passe: PASSE } });
      const genres = draineCascade(banc.getState, 200, (e) => (e.kind === 'localisationDuCoup' ? deDeLaLocalisation(lieu) : 1));
      expect(genres.filter((k) => k === 'localisationDuCoup'), lieu).toHaveLength(1);
      expect(critiqueA(lieu), lieu).toBe(true);
    }
  });
});
