/**
 * L'ALLIÉ QUI DISPARAÎT (op `alliePerdu`, MyEdO/game#7441) : devant les prédateurs à l'affût, le joueur laisse un allié PNJ, avec sa
 * bourse et ses biens ; sans allié l'option se refuse, à plusieurs il désigne. Lustria 83 l.116
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type ChoisitCle } from './cascade.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { engage } from './creation/engagement.testkit';
import { placeDuHeros } from './compagnies';
import { verserEnBourse } from './bourse.testkit';
import { jouerLesClotures } from './effets/suites';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { garanti } from '../lib/garanti';

const ALLIE = 'perdre-un-allie';

/** La conséquence de l'échec de la rangée du livre. */
function lEchec() {
  const consequence = garanti(findEffectTableById('rencontres-de-jungle', catalogueDuProcessus())?.entries.find((r) => r.id === 'predateurs-a-l-affut'), 'predateurs-a-l-affut', 'rangée').consequence;
  if (consequence?.kind !== 'test') throw new Error('la rangée ne pose pas de Test');
  return garanti(consequence.echec, 'predateurs-a-l-affut', 'échec');
}

function partie(...ids: string[]) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 6 } });
  const { candidats } = deuxCompagnies(banc.getState);
  for (const id of ids) banc.getState().recruterLeHeros(engage(id));
  return { banc, candidats };
}

/** `valet` devient l'Homme de main de `patron`. */
const embaucher = (banc: Banc, valet: string, patron: string) => banc.getState().affecterAuPatron(valet, patron);

/** `decideur` rate son Test et répond par `choisir` à ce qui s'ouvre ; rend les étapes offertes. */
function bondir(banc: Banc, decideur: string, choisir: ChoisitCle) {
  draineEtapes(banc.getState);
  jouerLesClotures(banc.getState, banc.setState, [{ verbe: 'reprendreFlow', flow: lEchec(), label: 'Prédateurs', porteur: { heroId: decideur } }]);
  return draineEtapes(banc.getState, 50, undefined, choisir);
}
const parGenre = (choix: Record<string, string>): ChoisitCle => (e) => choix[e.kind];
const lOption = (etapes: ReturnType<typeof bondir>, cle = ALLIE) => garanti(etapes.find((e) => e.kind === 'choixDeFlux')?.options?.find((o) => o.key === cle), cle, 'option');

describe('devant les prédateurs, un allié', () => {
  it('disparaît au choix du joueur, avec sa bourse et ses biens', () => {
    const { banc } = partie('a', 'b');
    embaucher(banc, 'b', 'a');
    verserEnBourse(banc.getState, banc.setState, 'b', fromBrass(500));
    const avant = toBrass(bourseOf(placeDuHeros(banc.getState(), 'a')!.heros));
    const blessures = placeDuHeros(banc.getState(), 'a')!.heros.wounds.current;
    const etapes = bondir(banc, 'a', parGenre({ choixDeFlux: ALLIE }));
    expect(lOption(etapes).refus).toBeUndefined();
    expect(placeDuHeros(banc.getState(), 'b')).toBeUndefined();
    const a = placeDuHeros(banc.getState(), 'a')!.heros;
    expect(toBrass(bourseOf(a))).toBe(avant);
    expect(a.wounds.current).toBe(blessures);
    expect(JSON.stringify(banc.getState().journal)).toContain('"alliePerdu"');
  });

  it('se refuse à qui n’en a pas, et au salarié seul avec son patron', () => {
    const { banc } = partie('a', 'b');
    expect(lOption(bondir(banc, 'a', parGenre({ choixDeFlux: 'encaisser' }))).refus).toEqual({ motif: 'sansAllie' });
    verserEnBourse(banc.getState, banc.setState, 'a', fromBrass(5000));
    banc.getState().recruterLeHeros(engage('m'), undefined, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')?.heros.gages).toBeDefined();
    expect(lOption(bondir(banc, 'm', parGenre({ choixDeFlux: 'encaisser' }))).refus).toEqual({ motif: 'sansAllie' });
    expect(lOption(bondir(banc, 'a', parGenre({ choixDeFlux: 'encaisser' }))).refus).toBeUndefined();
  });

  it('se tient auprès de lui : celui d’une autre compagnie ne compte pas', () => {
    const { banc, candidats } = partie('a');
    banc.getState().recruterLeHeros(engage('r'), candidats);
    verserEnBourse(banc.getState, banc.setState, 'r', fromBrass(5000));
    banc.getState().recruterLeHeros(engage('m'), candidats, { aGages: true });
    expect(placeDuHeros(banc.getState(), 'm')?.heros.gages).toBeDefined();
    expect(lOption(bondir(banc, 'a', parGenre({ choixDeFlux: 'encaisser' }))).refus).toEqual({ motif: 'sansAllie' });
  });

  it('à deux, le joueur désigne celui qui disparaît', () => {
    const { banc } = partie('a', 'b', 'c');
    embaucher(banc, 'b', 'a');
    embaucher(banc, 'c', 'a');
    const etapes = bondir(banc, 'a', parGenre({ choixDeFlux: ALLIE, allieADesigner: 'c' }));
    expect(etapes.map((e) => e.kind)).toEqual(['choixDeFlux', 'allieADesigner']);
    expect(etapes[1].options?.map((o) => o.key)).toEqual(['b', 'c']);
    expect(banc.getState().party.map((h) => h.id)).toEqual(['a', 'b']);
  });
});
