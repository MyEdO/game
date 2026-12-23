/** Voler à Skeggi (MyEdO/game#7651) : les Gardes y veillent, plus ou moins selon le quartier ; un voleur pris en répond
 *  sans procès, par la correction ou les chaînes de Chain Rock ; il rejoint les jakkers du sterk.
 *  Lustria 18 l.5, l.11-15 ; Lustria 21 l.61, l.91-93 ; DSLF 061 l.9-13 ; DSLF 084 l.13-33 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu } from '../../../src/noyau/campagneLivree';
import { draineCascade, poseSurDeNonTombe } from '../../../src/noyau/cascade.testkit';
import { refusDuChoix } from '../../../src/noyau/choixDeFenetre';
import { confirmerLeTestDuFlow, interludeAuLieu, pratiquer } from '../../../src/noyau/interlude.testkit';
import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { createHero } from '../../../src/engine/character';
import { etablissementDeTest, lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { applyEffects } from '../../../src/noyau/combatEffects';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { fromBrass, toBrass } from '../../../src/engine/money';
import type { GameOp } from '../../../src/engine/ops';
import { contenu } from '../skeggi';

const COMPAGNON = 'compagnon';

/** Le banc de Skeggi sans ses autres compagnies, dés fixés : un voleur, et un compagnon sous `aDeux`, riches de cent sous, en
 *  interlude au lieu `ici`. */
function voleurA(ici: string, aDeux = false): Banc {
  const catalogue = composerLeJeu(contenu.composition);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue, etat: { profilsDeCompagnie: contenu.profilsDeCompagnie as never } });
  banc.actions.fixerLeGroupe(['Voleur', ...(aDeux ? [COMPAGNON] : [])].map((label, seed) =>
    withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'voleur-5e', label, seed, careerLevel: 4 }, catalogue), progression: '5e' as const }, fromBrass(100), idsDeTest)));
  expect(poserLaCampagne(banc.getState, campagneDuJeu(contenu.campagnes[0]))).toBeNull();
  banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id === s.compagnieDuGroupe) }));
  interludeAuLieu(banc, lieuDeTest(ici), 3);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const refus = (banc: Banc, activite: string) => refusDuChoix(banc.getState(), 'interlude', 'activite', activite, lui(banc).id)?.motif ?? null;
/** Le voleur porte-t-il une Blessure critique ? */
const blesse = (banc: Banc) => !!lui(banc).criticalWounds || !!lui(banc).traumas?.length;
/** Le voleur, pris pour un délit de gravité `gravite`, répond devant les Gardes, son Test de Bagarre réussi ou manqué. */
function juger(banc: Banc, gravite: 'mineur' | 'grave', reussi = true): string {
  const id = lui(banc).id;
  const ops: GameOp[] = [{ op: 'delit', gravite, flagrant: true }, { op: 'rangeeDeTable', table: { id: 'sanction-du-guet' }, valeur: 1 }];
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: id, ops }], undefined, undefined, { heroId: id });
  if (banc.getState().pendingCascade || banc.getState().pendingTest) {
    if (gravite === 'grave') confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
    draineCascade(banc.getState);
  }
  return id;
}

describe('voler à Skeggi (MyEdO/game#7651)', () => {
  it('le vol s’ouvre dans tout quartier que les Gardes tiennent, jamais à la cité-temple', () => {
    expect(['kings-hill', 'playa', 'fermes', 'pahuax'].map((lieu) => refus(voleurA(lieu), 'cambriolage') === null)).toEqual([true, true, true, false]);
  }, 60_000);

  it('au même jet, une patrouille des Gardes est là à King’s Hill, et personne à la Playa', () => {
    const vu = (lieu: string) => {
      const banc = voleurA(lieu);
      pratiquer(banc.getState, lui(banc).id, 'cambriolage');
      confirmerLeTestDuFlow(banc, false, -1);
      draineCascade(banc.getState, 50, poseSurDeNonTombe(6));
      return [toBrass(bourseOf(lui(banc))), lui(banc).casier?.condamnations];
    };
    expect([vu('kings-hill'), vu('playa')]).toEqual([[0, 1], [100, undefined]]);
  }, 60_000);

  it('un délit Grave coûte la bourse et les chaînes de Chain Rock : un jour pour qui se bat bien, sept pour l’autre ; aucun procès', () => {
    const jours = [true, false].map((reussi) => {
      const banc = voleurA('kings-hill', true);
      const id = juger(banc, 'grave', reussi);
      const s = banc.getState();
      const d = s.detenus.find((x) => x.heros.id === id)!;
      expect([toBrass(bourseOf(d.heros)), d.lieu]).toEqual([0, { lieu: 'chain-rock', etablissement: 'chaines' }]);
      return (d.terme! - s.gameTime) / (24 * 60);
    });
    expect(jours).toEqual([1, 7]);
  }, 60_000);

  it('seul, il paie de sa bourse sans être retenu ; un délit Mineur ne lui coûte qu’une correction', () => {
    const [grave, mineur] = [voleurA('kings-hill'), voleurA('kings-hill')];
    juger(grave, 'grave');
    juger(mineur, 'mineur');
    expect([grave, mineur].map((b) => [toBrass(bourseOf(lui(b))), b.getState().detenus.length, lui(b).casier?.gravite])).toEqual([[0, 0, undefined], [100, 0, undefined]]);
    expect(blesse(mineur)).toBe(true);
  }, 60_000);

  it('à la tour d’Eriksson, il rejoint les jakkers du sterk', () => {
    const banc = voleurA('tour-d-eriksson');
    pratiquer(banc.getState, lui(banc).id, 'rejoindre-un-gang', { etablissement: cleDuNoeud({ lieu: lieuDeTest('tour-d-eriksson'), etablissement: etablissementDeTest('jakkers-du-sterk') }) });
    confirmerLeTestDuFlow(banc, true, 1);
    draineCascade(banc.getState);
    expect(banc.getState().worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.services!.find((x) => x.id === 'jakkers-du-sterk')!.membres?.map((m) => m.id)).toEqual([lui(banc).id]);
  }, 60_000);
});
