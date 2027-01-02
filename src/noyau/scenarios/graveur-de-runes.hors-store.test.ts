/** Scénario « Entre deux aventures » : le graveur apprend Découpe, la grave en deux séances et s'en sert au combat ; les règles
 *  des runes ferment ou endorment, chacune sa phrase ; le défaut caché de la hache se révèle au premier coup.
 *  DPG 21 l.165-173 ; DPG 33 l.7-60 ; DPG 34 l.15 ; MyEdO/game#7464 */
import { expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { redigerLEntree } from '../../hote/journal';
import { garanti } from '../../lib/garanti';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/entre-deux-aventures';
import { capterLesEntrees, ditParLeGeste, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { draineEtapes } from '../cascade.testkit';
import { humanizeRefus } from '../codex/refus';
import { ficheDuPorteur } from '../ficheDuPorteur';
import { clore, pratiquer, tirerSansEffet, idDeLActivite } from '../interlude.testkit';
import { interludeEnVue } from '../interludeEnVue';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancerLAttaque } from '../attaque.testkit';

const GRAVER = 'graver-une-rune';
const [SNORRI, DURIN] = ['snorri', 'durin'];

function lancer(): Banc {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: false });
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scenario, idsDeTest, banc.getState().catalogue));
  tirerSansEffet(banc.getState);
  return banc;
}
/** L'objet du catalogue `id` que porte `heros`, tel que sa fiche le montre. */
const possession = (banc: Banc, heros: string, id: string) =>
  garanti(ficheDuPorteur(banc.getState(), heros)?.possessions.find((p) => p.renvoi?.id === id), id, 'possession');
const apprendre = (banc: Banc, rune: string) => ditParLeGeste(banc, () => banc.actions.acheterLeTalent(SNORRI, { id: 'magie-des-runes', spec: rune }));
/** La phrase qui ferme à l'écran la valeur `valeur` de l'axe `axe` du graveur, `null` d'une valeur ouverte. */
const ferme = (banc: Banc, axe: string, valeur: string): string | null => {
  const { composition } = garanti(interludeEnVue(banc.getState())?.heros.find((h) => h.id === SNORRI), SNORRI, 'interlude du héros');
  const offre = garanti(composition.find((c) => c.axe === axe)?.valeurs.find((v) => v.geste.args[2] === valeur), valeur, 'valeur offerte');
  return humanizeRefus(offre.refus, banc.getState().catalogue);
};
/** Une séance de gravure au d100 `de`, la rune gardée sans défaut. */
const seance = (banc: Banc, de: number): void => {
  pratiquer(banc.getState, SNORRI, GRAVER);
  lesDesA(1, de, () => banc.actions.jetLancer('cascade', idDeLActivite(banc.getState())));
  banc.actions.jetValider('cascade');
  draineEtapes(banc.getState, 5);
};
/** `heros` prend en main l'objet `id`. */
const prendreEnMain = (banc: Banc, heros: string, id: string): void => {
  const { loadouts } = garanti(banc.getState().party.find((h) => h.id === heros), heros, 'héros');
  banc.actions.garnirLaPanoplie(heros, loadouts![0].id, 'main', possession(banc, heros, id).uid);
};
/** Le premier Round ouvert, Durin et Snorri en main de leur hache et de leur marteau. */
const sortir = (banc: Banc): void => {
  clore(banc);
  prendreEnMain(banc, DURIN, 'hache-naine');
  prendreEnMain(banc, SNORRI, 'marteau-nain');
  banc.actions.cliquerLaCase({ x: 4, y: 4 });
  banc.actions.fenetreValider('debutDuRound');
};
/** `heros`, à son tour, charge l'orque et le touche au d100 12, le dé de défaut à `defaut` ; rend ce qu'en dit le journal. */
const frapper = (banc: Banc, heros: string, defaut = 10): string => {
  const combat = () => garanti(banc.getState().battle, 'enc-atelier', 'combat');
  for (let k = 0; combat().order[combat().turn] !== heros; k++) {
    expect(k, `le tour de ${heros} vient`).toBeLessThan(6);
    banc.actions.terminerLeTour();
    banc.reprendreTout();
  }
  const orque = garanti(combat().combatants.find((c) => c.camp === 'ennemis'), 'enc-atelier', 'orque');
  const avant = combat().log.length;
  banc.actions.armerLIntention('charge');
  banc.actions.cliquerLaCase(orque.pos!, orque.id);
  banc.reprendreTout();
  lesDesA(defaut, 12, () => {
    lancerLAttaque(banc.getState());
    banc.actions.jetValider('cascade');
    draineEtapes(banc.getState, 20);
  });
  return combat().log.slice(avant).map((l) => String(redigerLEntree(l.entree))).join('\n');
};
const degats = (dit: string): number => Number(garanti(/ : (\d+) dégâts/.exec(dit)?.[1], 'dégâts', 'coup au journal'));

it('le graveur apprend Découpe, la grave en deux séances, la prend en main et frappe d’un Dégât de plus ; le défaut de la hache se révèle au premier coup, à une aventure', () => {
  const banc = lancer();
  expect(apprendre(banc, 'rune-de-decoupe').refus).toBeNull();
  const marteau = possession(banc, SNORRI, 'marteau-nain');
  const entrees = capterLesEntrees(banc);
  pratiquer(banc.getState, SNORRI, GRAVER, { itemUid: marteau.uid, qualites: ['rune-de-decoupe'] });
  seance(banc, 35);
  expect(entrees.map((e) => redigerLEntree(e)).join('\n')).toContain('Snorri (graveur de runes) installe son ouvrage : Marteau nain, Rune de découpe (10 DR à atteindre, Forgeage de runes).');
  expect(possession(banc, SNORRI, 'marteau-nain').runes.map((r) => r.libelle)).toEqual(['Rune de Tranchant']);
  seance(banc, 35);
  expect(possession(banc, SNORRI, 'marteau-nain')).toMatchObject({ dort: null, runes: [{ libelle: 'Rune de Tranchant' }, { libelle: 'Rune de découpe', defaut: null }] });
  expect(entrees.map((e) => redigerLEntree(e)).join('\n')).toContain('Snorri (graveur de runes) dote Marteau nain de : Rune de découpe (Graver une rune).');
  sortir(banc);

  expect(possession(banc, DURIN, 'hache-naine').runes, 'le défaut caché se tait').toMatchObject([{ defaut: null }]);
  expect(frapper(banc, DURIN, 5)).toContain('Défaut de rune (5), Rune de Tranchant sur Hache naine : elle s’éteindra à la fin de l’aventure.');
  expect(possession(banc, DURIN, 'hache-naine').runes).toMatchObject([{ libelle: 'Rune de Tranchant', defaut: 'ephemere' }]);

  const grave = degats(frapper(banc, SNORRI));
  const sansGravure = lancer();
  sortir(sansGravure);
  frapper(sansGravure, DURIN, 5);
  expect(grave - degats(frapper(sansGravure, SNORRI))).toBe(1);
});

it.each<[string, (banc: Banc) => void, string]>([
  ['le Talent et sa rune', (b) => b.actions.acheterLeTalent(SNORRI, { id: 'magie-des-runes', spec: 'rune-de-decoupe' }), 'Magie des runes (Rune de découpe)'],
  ['la Compétence et sa spécialité', (b) => b.actions.acheterLaCompetence(SNORRI, { id: 'savoir', spec: 'runes' }), 'Savoir (Runes)'],
  ['la Caractéristique', (b) => b.actions.acheterLaCaracteristique(SNORRI, 'dexterite'), 'Dextérité'],
])('la dépense de PX nomme %s', (_, acheter, nom) => {
  const banc = lancer();
  const entrees = capterLesEntrees(banc);
  acheter(banc);
  expect(entrees.map((e) => redigerLEntree(e))).toContainEqual(expect.stringMatching(/^Snorri \(graveur de runes\) dépense \d+ PX /));
  expect(entrees.map((e) => redigerLEntree(e)).join('\n')).toContain(` PX (${nom}).`);
});

it('trois règles ferment la gravure, l’Orgueil endort la rune : chacune dit sa raison (DPG 33 l.17, l.29-33, l.37, l.43)', () => {
  const banc = lancer();
  const uid = (id: string) => possession(banc, SNORRI, id).uid;
  const refus = (axe: 'objet' | 'ajouterLaQualite', valeur: string) => {
    const affiche = ferme(banc, axe, valeur);
    expect(humanizeRefus(ditParLeGeste(banc, () => banc.actions.fenetreChoisir('interlude', axe, valeur, SNORRI)).refus), 'le geste rend la raison affichée').toBe(affiche);
    return affiche;
  };
  expect(possession(banc, SNORRI, 'marteau-nain').dort).toEqual({ cause: 'Règle de l’Orgueil : Hache naine (Durin (forgeron)) porte les mêmes runes, gravées plus tôt.' });

  apprendre(banc, 'rune-de-decoupe');
  banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, SNORRI);
  expect(refus('objet', uid('hache-naine'))).toBe('Un objet ne tient pas plus de 3 runes, gravures en cours comprises.');
  banc.actions.fenetreChoisir('interlude', 'objet', uid('hache-a-barbe'), SNORRI);
  expect(refus('ajouterLaQualite', 'rune-maitresse-de-bris')).toBe('Rune maîtresse : 1 au plus par objet, gravures en cours comprises.');
  banc.actions.fenetreChoisir('interlude', 'objet', uid('marteau-nain'), SNORRI);
  expect(refus('ajouterLaQualite', 'rune-de-pierre')).toBe('« Rune de Pierre » ne se grave pas sur un tel objet : ni sa forme ni sa matière ne l’admettent.');
  expect(ferme(banc, 'ajouterLaQualite', 'rune-maitresse-de-bris')).toBeNull();
});
