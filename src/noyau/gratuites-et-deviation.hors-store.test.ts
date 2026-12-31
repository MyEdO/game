/**
 * Les gratuites d'un tour survivent à une étape de Blessure critique (#1595 7d, #1858) : LDB 63 l.30 ;
 * LDB 16 l.139 ; LDB 85 l.41-43.
 */
import { projeterLesEtats } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { avanceEtapeCascade, type ChoisitCle, tirerLesLocalisations } from './cascade.testkit';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { reluDans } from './combatDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const LIEUX = LOCALISATIONS_DE_COUP;
const harnois = (): ItemInstance =>
  ({ uid: 'harnois', name: 'Harnois', kind: 'armor', equipped: true, pa: 3, locs: [...LIEUX], qualities: [] } as unknown as ItemInstance);

function monte() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  H.pos = { x: 10, y: 10 }; H.size = 'moyenne';
  poserLesBlessures(H, blessuresDeBase(60, 60, H));
  poserLInventaire(H, [harnois()]);
  H.armour = { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 };
  projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
  E.pos = { x: 11, y: 10 }; E.size = 'enorme';
  E.characteristics['capacite-de-combat'] = 85; E.characteristics.force = 45;
  E.traits = [{ id: 'morsure', value: 14 }] as Combatant['traits'];
  poserLElan(E, 4);
  // L'Action de la créature est jouée : ses gratuites suivent l'attaque principale.
  banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: true } });
  return { H: reluDans(banc.getState, H), E: reluDans(banc.getState, E) };
}

const voie = (cle: 'devier' | 'subir'): ChoisitCle => (etape) => (etape.kind === 'deviation' ? cle : undefined);
const etapesDeDeviation = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'deviation');
/** Le héros joue chaque fenêtre COMME LE JOUEUR : sa défense (Lancer → Appliquer), sinon l'étape de la séquence. */
function jouerJusquAuBout(cle: 'devier' | 'subir'): void {
  for (let i = 0; i < 200 && banc.getState().pendingCascade; i++) {
    if (defenseEnCours(banc.getState())) jouerLaDefense(banc.getState); else avanceEtapeCascade(banc.getState, undefined, voie(cle));
  }
}

describe('Gratuites de créature et Déviation (LDB 63 l.30, #1858)', () => {
  for (const cle of ['devier', 'subir'] as const) {
    it(`Morsure critique sur un héros tenu SURPRIS (${cle}) : Piétinement attend l'étape, puis part une fois au même tour`, () => {
      banc.getState().ensemencerLeTirage(41); // la Morsure porte un Critique : la file garde Piétinement
      const { H, E } = monte();
      const tour = { round: banc.getState().battle!.round, turn: banc.getState().battle!.turn };
      expect(aiCreatureFreeAttacks(banc.getState, E), 'la Morsure, frappe pilotée du geste, suspend le tour').toBe(true);
      banc.jusquA(() => banc.getState().pendingCascade?.participants.some((s) => s.kind === 'localisationDuCoup') ?? false);
      tirerLesLocalisations(banc.getState);
      expect(etapesDeDeviation(), 'une étape de Blessure critique est ouverte').toHaveLength(1);
      expect(reluDans(banc.getState, E).pendingFreeAttacks, 'Piétinement reste en tête de file pendant l’étape').toEqual(['pietinement']);
      expect(reluDans(banc.getState, E).freeAttacksThisTurn?.pietinement ?? 0, 'Piétinement ne part pas par-dessus l’étape').toBe(0);

      jouerJusquAuBout(cle);

      const b = banc.getState().battle!;
      expect(b.combatants.find((c) => c.id === H.id)!.conditions.some((c) => c.id === 'surpris'), 'la tentative achevée a ôté Surpris (LDB 16 l.139)').toBe(false);
      expect({ round: b.round, turn: b.turn }, 'toujours le tour de la créature').toEqual(tour);
      const e = b.combatants.find((c) => c.id === E.id)!;
      expect(e.freeAttacksThisTurn?.pietinement, 'Piétinement est parti une fois').toBe(1);
      expect(e.pendingFreeAttacks, 'la file du tour est épuisée : rien ne repart dans ce tour').toEqual([]);
    });
  }
});
