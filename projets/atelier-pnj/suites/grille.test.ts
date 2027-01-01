/** La grille d'un PNJ créé façon PJ, porteur d'un Talent à +5 : son profil sans ses Augmentations, le Talent aux
 *  modificateurs, le total joué. MyEdO/game#1701 */
import { ficheDeHerosDuPretire } from '../../../src/data/schemas/catalogue/valeursNeuves';
import { expect, it } from 'vitest';
import type { SceneEntity } from '../../../src/noyau';
import { CHAR_KEYS } from '../../../src/noyau';
import { apportsDesTalents } from '../../../src/engine/talentsPossedes';
import { grilleDuPersonnage } from '../atelier';
import { cat, POS } from './page.testkit';

const apportsDe = (talents: readonly { id: string; times?: number }[]) => apportsDesTalents(talents.map((t) => ({ talentId: t.id, times: t.times ?? 1 })), cat).caracteristiques;
const fiches = cat['pregens.json'].map((p) => ficheDeHerosDuPretire(p)).filter((f) => Object.keys(apportsDe(f.talents)).length);

it('un PNJ façon PJ : Profil + Augm. + Modif. = Total, l’Augm. sans le Talent', () => {
  expect(fiches.length).toBeGreaterThan(0);
  for (const heros of fiches) {
    const grille = grilleDuPersonnage({ id: 'pnj-0', kind: 'personnage', pos: POS, heros } as SceneEntity)!.caracteristiques;
    const apports = apportsDe(heros.talents);
    expect(grille.map((x) => [x.cle, x.profil, x.augm])).toEqual(CHAR_KEYS.map((k) => [k, heros.initiales[k] - (apports[k] ?? 0), heros.charAdvances[k] ?? 0]));
    for (const x of grille) expect(x.profil + x.augm + x.modif).toBe(x.total);
  }
});
