/**
 * Le rituel de Khaine pris au lieu de culte, et l'état d'Aeskhaine. HEPG 49 l.23, l.45
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { ouvrirLeCombat } from './combatDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { confirmerLeTestDuFlow } from './interlude.testkit';
import { lieuEnVue } from './lieuEnVue';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { createHero } from '../engine/character';
import { effectiveChar } from '../engine/characteristics';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { applyOps } from '../engine/ops';
import { sortieDeRencontre } from '../engine/persistence';
import { isFrenzyCapable } from '../engine/psychology';
import { varierLaReserve } from '../engine/talentEffects';
import { testScene } from '../scenes/test-fixture';

const CULTE = etablissementDeTest('culte');
const RITUEL = 'priere-rituelle-a-khaine';

const heros = (speciesId: string) => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label: 'H', seed: 1 });

function auCulte(speciesId: string): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc();
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  const h = heros(speciesId);
  h.skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 10 });
  banc.getState().fixerLeGroupe([h]);
  banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', projet: null, worldMap: {
    id: 'carte', label: 'Carte', routes: [],
    places: [{ id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [{ id: CULTE, kind: { id: 'culte-de-khaine' } }] }],
  } });
  banc.getState().ouvrirLeLieu();
  return banc;
}
/** Le rituel pris, ses Tests de Prière et de Calme réussis ou ratés. */
function prier(banc: Banc, priere: boolean, calme: boolean): void {
  banc.getState().prendreLOffre(CULTE, RITUEL);
  for (const reussi of [priere, calme]) confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
  draineCascade(banc.getState);
}
const lui = (banc: Banc) => banc.getState().battle?.combatants.find((c) => c.kind === 'heros') ?? banc.getState().party[0];
const enCombat = (banc: Banc) => ouvrirLeCombat(banc, testScene(), banc.getState().party, 'enc-mutants');

describe('Le rituel de Khaine', () => {
  it('se ferme à un groupe sans Elfe', () => {
    const refus = (espece: string) => lieuEnVue(auCulte(espece).getState())!.services.find((s) => s.id === CULTE)!.gestes[0].refus;
    expect([refus('hauts-elfes-nagarythe'), refus('humains-reiklander') !== null]).toEqual([null, true]);
  });

  it('Prière réussie : une Détermination et un Avantage à chaque combat, la Détermination non dépensée reprise à sa fin', () => {
    const banc = auCulte('hauts-elfes');
    const avant = lui(banc).resolve!;
    prier(banc, true, true);
    expect([lui(banc).resolve, isFrenzyCapable(lui(banc))]).toEqual([avant, false]);
    enCombat(banc);
    expect([lui(banc).resolve, lui(banc).advantage]).toEqual([avant + 1, 1]);
    const issue = () => sortieDeRencontre(banc.getState().party[0], lui(banc), []).resolve;
    expect(issue()).toBe(avant);
    varierLaReserve(lui(banc), 'determination', -1);
    expect([lui(banc).resolve, issue()]).toEqual([avant, avant]);
  });

  it('Prière ratée et Calme raté : aucun don, la Frénésie quand même', () => {
    const banc = auCulte('hauts-elfes');
    const avant = lui(banc).resolve!;
    prier(banc, false, false);
    expect(isFrenzyCapable(lui(banc))).toBe(true);
    enCombat(banc);
    expect([lui(banc).resolve, lui(banc).advantage]).toEqual([avant, 0]);
  });
});

describe('Aeskhaine', () => {
  it('donne la Frénésie et −20 en Intelligence, Force Mentale et Sociabilité', () => {
    const h = heros('hauts-elfes');
    const lues = () => (['intelligence', 'force-mentale', 'sociabilite', 'force'] as const).map((k) => effectiveChar(h, k));
    const avant = lues();
    expect(isFrenzyCapable(h)).toBe(false);
    applyOps(h, [{ op: 'grantTrait', trait: { id: 'aeskhaine' } }], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1) });
    expect(isFrenzyCapable(h)).toBe(true);
    expect(lues().map((v, i) => v - avant[i])).toEqual([-20, -20, -20, 0]);
  });
});
