/**
 * UNE ACTIVITÉ À `income` SOUS STATUT COMPTÉ (Entertaining, MyEdO/game#5480 lot E-b) : ouverte par l'établissement que
 * nomme son `when`, elle se teste sur SES Compétences, gagne les Revenus au Statut compté quand il passe celui du héros,
 * à son propre Statut sinon, et ne vaut pas les Revenus pour le rang. Lustria 88 l.43-52 ; LDB 23 l.191
 */
import { describe, expect, it } from 'vitest';
import { colon, colonieDeBanc, SALLE, SPECTACLE, REFUS_DE_LA_SALLE } from './colonie-lustrienne.testkit';
import { tomberLesDes } from './cascade.testkit';
import { pratiquer, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { refusDeLaComposition, brouillonDe } from './verdictsDInterlude/composition';
import type { Banc } from './banc.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';

/** Pratique le spectacle pour `id`, son jet tombé à 05 (réussite), et rend son état d'interlude. */
function jouer(banc: Banc, id: string) {
  pratiquer(banc.getState, id, SPECTACLE);
  banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
  const test = activiteOuverte(banc.getState())?.rollLabel;
  banc.getState().jetImposerLeResultat('cascade', 5, idDeLActivite(banc.getState()));
  banc.getState().jetValider('cascade');
  tomberLesDes(banc.getState);
  return { test, st: banc.getState().interlude!.perHero[id] };
}

describe('Divertir les colons (Lustria 88 l.43-52)', () => {
  it('se refuse sans l’établissement que nomme son accès, et s’ouvre avec lui', () => {
    const sans = colonieDeBanc({ interlude: true });
    const avec = colonieDeBanc({ sortes: [SALLE], interlude: true });
    const refus = (banc: Banc) => refusDeLaComposition(banc.getState(), 'colon', brouillonDe(undefined, SPECTACLE));
    expect([refus(sans), refus(avec)]).toEqual([{ motif: 'accesReserve', texte: REFUS_DE_LA_SALLE }, null]);
  });

  it('se teste sur la Compétence de l’Activité, et gagne au Statut compté quand il passe celui du héros', () => {
    const banc = colonieDeBanc({ sortes: [SALLE], interlude: true });
    const { test, st } = jouer(banc, 'colon');
    expect(test).toBe(refLabel('skills', { id: 'divertissement' }, undefined, banc.getState().catalogue));
    // Bronze 1 : 2 à 20 sous ; Argent 3 : 3d10 pistoles, 36 à 360 sous.
    expect(st.revenueBrass).toBeGreaterThanOrEqual(36);
    expect(st.revenueBrass).toBeLessThanOrEqual(360);
  });

  it('garde le Statut du héros quand il passe le Statut compté : Or 1, une couronne', () => {
    const banc = colonieDeBanc({ sortes: [SALLE], party: [colon('notable', 50, 2)], interlude: true });
    expect(jouer(banc, 'notable').st.revenueBrass).toBe(240);
  });

  it('ne vaut pas les Revenus pour le rang : ni rang maintenu, ni Activité consommée au-delà de la sienne', () => {
    const banc = colonieDeBanc({ sortes: [SALLE], interlude: true });
    const avant = banc.getState().interlude!.perHero.colon.left;
    const { st } = jouer(banc, 'colon');
    expect([st.didRevenus, st.left]).toEqual([undefined, avant - 1]);
  });
});
