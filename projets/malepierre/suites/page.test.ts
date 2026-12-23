// @vitest-environment jsdom
/** La page de Malepierre jouée au clic : le choix de la faction, son chef et ses recrues, l'entrée dans la cité, la garde
 *  de la partie, et le monde que l'on y joue ou que l'on y observe. MyEdO/game#5215 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entreeDe, type Jeu as Partie } from '../../../src/noyau';
import type { Stockage } from '../../../src/lib/stockage';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { t } from '../../../src/i18n';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { entreeDeLAccueil } from '../../../hotes/pions/accueil.testkit';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { OUVERTURE } from '../contenu';
import { demarrer } from '../page';
import { JEU, partie } from '../partie';

const MORDHEIM = 'bande-de-mordheim';
const CATALOGUE = composerLeJeu(COMPOSITION);
const ouvrirLaPage = (stockage?: Stockage, graine?: () => number) => pageDeLaFaction({ demarrer, jeu: JEU, partie }, stockage, graine);
type Page = ReturnType<typeof ouvrirLaPage>;

/** Ce que l'ouverture pose au monde : les Effets à venir, leur échéance, et la date de la partie. */
const ouvertureDe = (s: Partie) => ({ gameTime: s.gameTime, minuteries: s.scheduledEffects });
/** La bande de la faction `faction`, cinq membres, son chef compris, entrée dans la cité. */
function enVille(faction: Bande = MORDHEIM): Page {
  const p = ouvrirLaPage();
  p.choisir(faction);
  p.prendreUnChef();
  p.engager(4);
  p.clic('[data-geste="commencer"]:enabled');
  return p;
}
/** Presse la plaque armée de la fenêtre que la page montre au groupe. */
const avancer = (p: Page): void => p.clic(['.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]', ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]`)]
  .map((sel) => `.joueur-de-campagne ${sel}:enabled`).find((sel) => p.$(sel))!);
/** Mène les fenêtres du groupe jusqu'à ce que « Tour suivant » se presse. */
function menerAuTourSuivant(p: Page): void {
  for (let n = 0; n < 200 && !p.$('.joueur-de-campagne [data-tour]:enabled'); n++) avancer(p);
  expect(p.$('.joueur-de-campagne [data-tour]:enabled'), 'le tour suivant s’offre').not.toBeNull();
}

describe('la page de Malepierre jouée au clic (MyEdO/game#5215)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('l’écran titre offre de jouer et d’observer ; « Jouer » présente les huit factions, chacune à son départ, ses espèces et son effectif', () => {
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockageEnMemoire(), () => 1);
    expect(['jouer', 'observer'].map((id) => entreeDeLAccueil(racine, id)?.disabled)).toEqual([false, false]);
    const p = ouvrirLaPage();
    expect(p.tous('[data-id^="choisir/"]:enabled').map((b) => b.dataset.id!.slice('choisir/'.length)).sort()).toEqual([...IDS_DES_BANDES].sort());
    const carte = p.$(`[data-id="faction/${MORDHEIM}"]`)!.textContent!;
    for (const texte of ['Essen', 'Halfling', `${entreeDe('factions', MORDHEIM, CATALOGUE)!.effectifMax}`]) expect(carte).toContain(texte);
    expect((p.$('[data-geste="commencer"]') as HTMLButtonElement).disabled, 'rien ne commence sans faction').toBe(true);
  }, 60_000);

  it('une faction choisie, puis une autre : la bande se fonde au départ de la seconde ; un membre engagé, le choix se refuse', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    const depart = () => p.$('[data-geste="commencer"]')!.textContent;
    const premier = depart();
    p.clic('[data-factions]');
    p.choisir('clan-eshin');
    expect(depart()).not.toBe(premier);
    p.prendreUnChef();
    const s = p.gardee()!;
    expect(s.compagnies.find((c) => c.id === s.compagnieDuGroupe)!.faction).toBe('clan-eshin');
    expect(p.$('[data-factions]'), 'un membre engagé, la faction est prise').toBeNull();
    const regles = p.tous('.joueur-de-campagne [data-primitive="choixDesRegles"] .plaque') as HTMLButtonElement[];
    expect(regles.map((b) => [b.disabled, b.dataset.bulle])).toEqual(regles.map(() => [true, t('ecran.groupe.coeur.refus.groupe')]));
    expect(regles.length).toBeGreaterThan(0);
  }, 60_000);

  it('la ville se refuse à quatre membres et s’ouvre à cinq', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    p.engager(3);
    const entrer = () => p.$('[data-geste="commencer"]') as HTMLButtonElement;
    expect([p.gardee()!.party.length, entrer().disabled], 'quatre').toEqual([4, true]);
    p.engager(1);
    expect([p.gardee()!.party.length, entrer().disabled], 'cinq').toEqual([5, false]);
    p.cliquer(entrer());
    expect(p.$('.joueur-de-campagne .lieu-ouvert .de-titre')?.textContent).toContain('Essen');
    const [chef, ...suivants] = p.gardee()!.party;
    expect([chef!.gages, chef!.patron, ...suivants.map((h) => [!!h.gages, h.patron])], 'le chef, puis quatre recrues à ses gages')
      .toEqual([undefined, undefined, ...suivants.map(() => [true, chef!.id])]);
  }, 60_000);

  it('quittée avant tout membre, la page ne garde rien ; à quatre membres, « Continuer » rouvre la fondation ; en ville, la cité', () => {
    const stockage = stockageEnMemoire();
    const p = ouvrirLaPage(stockage);
    p.choisir(MORDHEIM);
    expect(stockage.getItem(p.cle), 'aucun membre, aucune sauvegarde').toBeNull();
    p.prendreUnChef();
    p.engager(3);
    const relue = ouvrirLaPage(stockage);
    expect([relue.$('[data-geste="commencer"]:disabled') !== null, relue.gardee()!.party.length], 'la fondation rouverte').toEqual([true, 4]);
    relue.engager(1);
    relue.clic('[data-geste="commencer"]:enabled');
    const enCite = ouvrirLaPage(stockage);
    expect([enCite.$('[data-geste="commencer"]'), enCite.$('.joueur-de-campagne [data-tour]:enabled') !== null], 'la cité rouverte').toEqual([null, true]);
  }, 60_000);

  it('un membre se crée pas à pas dans la bande : à gages, lié au chef', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    p.clic('.joueur-de-campagne [data-id="creation"]');
    menerLaCreation(p.racine, p.cliquer, () => p.gardee()!, () => {
      for (let n = 0; n < 40; n++) {
        const armee = p.$('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee');
        if (!armee) return;
        p.cliquer(armee);
      }
    });
    const [chef, membre] = p.gardee()!.party;
    expect([!!membre!.gages, membre!.patron]).toEqual([true, chef!.id]);
  }, 120_000);

  it('jouée ou observée, la campagne s’ouvre aux mêmes minuteries et à la même date', () => {
    const jouee = ouvertureDe(enVille().gardee()!);
    const observee = partie.ouvrir(1);
    partie.jouerLOuverture(observee);
    const s = observee.partie.etat();
    observee.partie.fermer();
    expect(jouee.minuteries.length).toBeGreaterThan(0);
    expect(jouee.minuteries.map((m) => m.executeAt)).toEqual(s.scheduledEffects.map((m) => m.executeAt));
    expect([jouee.gameTime, s.gameTime]).toEqual([OUVERTURE.date, OUVERTURE.date]);
  }, 60_000);

  it('deux parties neuves ont deux graines ; changer de cœur ou de faction garde la sienne', () => {
    let suivante = 7;
    const graine = () => suivante++;
    const graineDe = (p: Page) => { p.prendreUnChef(); return p.gardee()!.suiteDesBrouillons.graine; };
    const ouvrir = () => { const p = ouvrirLaPage(stockageEnMemoire(), graine); p.choisir(MORDHEIM); return p; };
    expect([graineDe(ouvrir()), graineDe(ouvrir())]).toEqual([7, 8]);
    const p = ouvrir();
    p.clic('.joueur-de-campagne [data-primitive="choixDesRegles"] .plaque:not(.armee)');
    p.clic('[data-factions]');
    p.choisir('peaux-vertes');
    expect(graineDe(p)).toBe(9);
  }, 60_000);

  it('l’observation du monde reste offerte et s’ouvre sur la cité au tour 1', () => {
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockageEnMemoire(), () => 1);
    entreeDeLAccueil(racine, 'observer')!.click();
    expect(racine.querySelector('.monde .cartouche .etiquette')?.textContent).toBe('Tour 1');
    racine.querySelector<HTMLElement>('[data-panneau=lieux]')!.click();
    racine.querySelector<HTMLElement>('[data-resultats] .ligne-de-liste button')!.click();
    expect(racine.querySelector('[data-jouer-ici]'), 'le départ se choisit à la faction').toBeNull();
  }, 60_000);

  it('la bande marche sur un quartier gardé : la bataille s’ouvre, se joue au clic, et rend son issue au monde, dont le tour se clôt', () => {
    const p = enVille('clan-eshin');
    p.cliquer(p.tous('.joueur-de-campagne .lieu-ouvert [data-id^="trajet/"]').find((e) => e.textContent!.includes('La Fosse'))!.querySelector<HTMLElement>('button:enabled'));
    p.clic('.joueur-de-campagne [data-tour]');
    for (let n = 0; n < 100 && !combatOuvert(); n++) avancer(p);
    expect(combatOuvert(), 'la bataille ouverte').toBe(true);
    jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
    menerAuTourSuivant(p);
    const s = p.gardee()!;
    expect([s.tourDeCampagne!.numero, s.tourDeCampagne!.rencontres]).toEqual([2, []]);
    expect(s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'issue' && 'lieu' in fait && fait.lieu.id === 'fosse' ? [fait.vainqueurs !== null] : [])), 'l’issue de la bataille au journal du tour').toEqual([true]);
  }, 240_000);
});
