import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { castSpell } from './combat/incantation';
import { tickCombatAuto } from './combatAuto';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { reluDans } from './combatDeTest.testkit';
import { draineEtapes } from './cascade.testkit';
import { oppositionEnCours, rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { drFixe } from '../engine/tests.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** #1030 — la cadence Auto résout sans clic ce qui répond à une incantation, le Contre-sort et l'opposition de sa cible ; à la main,
 *  chacun attend son siège. */
const NET0 = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };

/** Sorcier + `n` ennemis (`magick` = contre-lanceurs), siège MJ posé, aucune incantation en cours. */
function setup(spells: string[], n = 1, magick = true) {
  const hero = createHero({ idNeuf: idsDeTest,
    speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W',
    careerTalent: { id: 'magie-mineure' }, seed: 707,
  });
  hero.spells = spells;
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(n).forEach((e) => (e.dead = true));
  const cibles = enemies.slice(0, n);
  cibles.forEach((E, i) => {
    E.characteristics.intelligence = 48; E.characteristics['force-mentale'] = 53;
    if (magick) { E.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }]; E.spells = ['carreau']; }
    E.pos = { x: 12 + i, y: 10 };
    E.dispelledThisRound = undefined;
  });
  H.pos = { x: 10, y: 10 };
  poserLesBlessures(H, blessuresDeBase(99, 99, H));
  banc.setState({
    battle: { ...b }, pendingCascade: null,
    net: { ...banc.getState().net, ...NET0, gmSeat: 0 } as Jeu['net'],
  });
  return { H: reluDans(banc.getState, H), cibles: cibles.map((c) => reluDans(banc.getState, c)) };
}

describe('#1030 — Contre-sort : politique d’auto-résolution de la cadence AUTO', () => {
  /** Le héros incante sur le 1ᵉʳ ennemi, candidat au Contre-sort tenu par le siège MJ. */
  function openWindow(H: Combatant, target: Combatant) {
    castSpell(banc.getState, banc.setState, H, target, 'flechette', null);
    jeterLIncantation(banc.getState());
  }

  it('a — Auto-combat + siège MJ : le Contre-sort du candidat tenu se joue sans clic, la chaîne va au bout', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    const declarations: [string | undefined, string][] = [];
    const stop = banc.subscribe((etat) => {
      const decl = etat.pendingCascade?.participants.find((st) => st.kind === 'declaration-de-contre-sort' && st.chosen);
      if (decl && !declarations.length) declarations.push([decl.actorId, decl.chosen!]);
    });

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    stop();

    const s = banc.getState();
    expect(declarations, 'candidat tenu, pas témoin : sa déclaration a pris son défaut sans clic').toEqual([[cibles[0].id, 'solo']]);
    expect(incantationEnCours(s), 'l’incantation est appliquée, plus rien à cliquer').toBeNull();
    expect(s.pendingCascade, 'la situation d’incantation est refermée').toBeNull();
    expect(cibles[0].dispelledThisRound, 'le contre-lanceur a bien contré (essai consommé, LDB 46 l.159)').toBe(true);
  });

  it('b — cadence MANUELLE : la déclaration du candidat attend le MJ', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, cibles } = setup(['flechette']); // cadence manuelle (défaut)
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    banc.getState().jetValider('cascade');

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);

    const s = banc.getState();
    const p = s.pendingCascade!;
    expect(p.participants[p.cursor], 'personne n’a déclaré à la place du MJ').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: cibles[0].id });
    expect(cibles[0].dispelledThisRound).toBeFalsy();
    expect(incantationEnCours(s), 'l’incantation reste figée').toBeTruthy();
  });

  it('c — le drive ne re-tire plus à vide : plus aucun beat en vol une fois la chaîne close', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    seedBattleRng(11);
    openWindow(H, cibles[0]);
    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    expect(banc.enAttente(), 'la boucle de drive s’est ARRÊTÉE (elle re-tirait à vide sans fin)').toBe(0);
  });

  /** POSSESSION (#1005) : le pilote d'un siège en Auto-combat ne tranche pas l'étape d'un candidat qu'un autre siège tient. */
  it('e — Auto-combat au siège 0, candidat tenu par le siège MJ 1 : sa déclaration attend son siège', () => {
    banc.getState().ensemencerLeTirage(3);
    setCadence('auto');
    const { H, cibles } = setup(['flechette']);
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: 1, ownership: {} } as Jeu['net'] });
    seedBattleRng(11);
    openWindow(H, cibles[0]);

    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);

    const s = banc.getState();
    const p = s.pendingCascade!;
    expect(p.participants[p.cursor], 'la déclaration du MJ tient le curseur, non tranchée').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: cibles[0].id });
    expect(p.participants[p.cursor].chosen).toBeUndefined();
    expect(cibles[0].dispelledThisRound, 'son essai du Round n’est pas engagé à sa place').toBeFalsy();
    expect(incantationEnCours(s), 'le Sort ne s’applique pas par-dessus').toBeTruthy();
  });
});

describe('#1030 — l’opposition d’une cible que tient le siège MJ, selon la cadence', () => {
  /** L'incantation opposée du héros sur l'ennemi, validée sous la cadence courante, que le pilote mène. */
  const opposer = () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, cibles: [E] } = setup(['fauche-demon'], 1, false);
    seedBattleRng(11);
    validerLeSortOppose(banc, H.id, E.id, { cast: true, roll: 30, target: 70, sl: drFixe(4), isCritical: false, isFumble: false });
    let jetee = false;
    const fin = banc.subscribe((s) => { jetee ||= !!oppositionEnCours(s)?.participants?.[0].result; });
    tickCombatAuto(banc.getState, banc.setState);
    banc.avancer(5000);
    fin();
    return { E: E.id, jetee };
  };

  it('en Auto-combat, elle se jette et le Sort s’applique sans clic', () => {
    setCadence('auto');
    expect([opposer().jetee, banc.getState().pendingCascade, banc.enAttente()]).toEqual([true, null, 0]);
  });

  it('à la main, sa rangée attend le MJ', () => {
    const { E } = opposer();
    expect(rangeeOpposee(banc.getState(), E).result).toBeNull();
  });
});
