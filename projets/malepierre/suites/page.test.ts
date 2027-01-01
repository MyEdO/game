// @vitest-environment jsdom
/** La page de Malepierre jouée au clic : le choix de la faction, son chef et ses recrues, l'entrée dans la cité, la garde
 *  de la partie, et le monde que l'on y joue ou que l'on y observe. MyEdO/game#5215 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campaignStart, entreeDe, MINUTES_PER_DAY, type Jeu as Partie } from '../../../src/noyau';
import { changer, neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { tenantDe } from '../../../src/engine/factions';
import { t } from '../../../src/i18n';
import type { Stockage } from '../../../src/lib/stockage';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { entreeDeLAccueil } from '../../../hotes/pions/accueil.testkit';
import { vecue } from '../../../hotes/pions/guide';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { combatOuvert } from '../../../hotes/pions/combatALEcran';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { AUX_ORDRES, avancer, EN_SCENE, menerALaScene, pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { choisirLeTheme } from '../../../hotes/pions/page';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { REGLAGES } from '../contenu';
import { garanti } from '../../../src/lib/garanti';
import { demarrer } from '../page';
import { JEU, partie } from '../partie';
import { IA_EN_LIGNE } from './bandes.testkit';

const MORDHEIM = 'bande-de-mordheim';
const CATALOGUE = composerLeJeu(COMPOSITION);
const ouvrirLaPage = (stockage?: Stockage, graine?: () => number, semaineZero?: 'due') => pageDeLaFaction({ demarrer, jeu: JEU, partie }, stockage, graine, semaineZero);
type Page = ReturnType<typeof ouvrirLaPage>;

/** Ce que l'ouverture pose au monde : les Effets à venir, leur échéance, et la date de la partie. */
const ouvertureDe = (s: Partie) => ({ gameTime: s.gameTime, minuteries: s.scheduledEffects });
/** La bande de la faction `faction`, trois membres, son chef compris, entrée dans la cité. */
function enVille(faction: Bande = MORDHEIM): Page {
  const p = ouvrirLaPage();
  p.choisir(faction);
  p.prendreUnChef();
  p.engager(2);
  p.clic('[data-geste="commencer"]:enabled');
  return p;
}
/** La bande de la faction `faction` en ville, sa partie quittée puis reprise dans un monde réduit (`neGarderQue`), la porte Sud à prendre, la garde de la
 *  Fosse à ses `gardiens` premiers membres. */
function enVilleReduite(faction: Bande = MORDHEIM, gardiens?: number): Page {
  const { stockage } = enVille(faction), duGroupe = { ...JEU, id: `${JEU.id}-joueur` };
  const o = partie.recharger(lireLaSauvegarde(stockage, duGroupe, AUTO_SLOT)!);
  neGarderQue(o.partie, { factions: [faction], ...IA_EN_LIGNE });
  changer(o.partie, ({ tenants }) => ({ tenants: { ...tenants, 'porte-sud': null } }));
  changer(o.partie, ({ compagnies }) => ({ compagnies: compagnies.map((c) => (c.position?.lieu === IA_EN_LIGNE.garde ? { ...c, reserve: c.reserve.slice(0, gardiens) } : c)) }));
  ecrireLaSauvegarde(stockage, duGroupe, AUTO_SLOT, partie.sauver(o, '2026-01-01T00:00:00.000Z'));
  o.partie.fermer();
  return ouvrirLaPage(stockage);
}
/** Le lieu où la scène montre le groupe. */
const lieuEnScene = (p: Page) => p.$(`${EN_SCENE} .gs-lieu h1`)?.textContent;
const presser = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('la page de Malepierre jouée au clic (MyEdO/game#5215)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('l’écran titre offre de jouer, sans monde à observer ; « Jouer » présente les huit factions, chacune à son départ, ses espèces et son effectif', () => {
    const racine = document.createElement('main');
    document.body.replaceChildren(racine);
    demarrer(racine, stockageEnMemoire(), () => 1);
    expect(['jouer', 'observer'].map((id) => entreeDeLAccueil(racine, id)?.disabled)).toEqual([false, undefined]);
    const p = ouvrirLaPage();
    const ecus = p.tous('.gs-rang-d-ecus button:enabled');
    expect(ecus.map((b) => b.dataset.regarde!.slice('faction/'.length)).sort()).toEqual([...IDS_DES_BANDES].sort());
    for (const [i, id] of ecus.map((b) => b.dataset.regarde!.slice('faction/'.length)).entries()) {
      p.regarder(id);
      const f = entreeDe('factions', id, CATALOGUE)!, dite = p.$('.gs-faction')!.textContent!;
      for (const texte of [f.label, `${f.effectifMax} membres`]) expect(dite, id).toContain(texte);
      expect(p.$('.gs-presentation > p')!.textContent, `la présentation de ${id}`).not.toBe('');
      expect([p.tous('.gs-bande-debout > span').length > 0, p.tous('.gs-rang-d-ecus button').map((b) => b.getAttribute('aria-pressed')).indexOf('true')], id).toEqual([true, i]);
      expect(p.$('.gs-faction > .gs-appel')!.dataset.id).toBe(`choisir/${id}`);
    }
    expect(p.$('[data-geste="commencer"]'), 'rien ne commence sans faction').toBeNull();
  }, 60_000);

  it('elle s’ouvre sous le thème « Malepierre » ; celui que le joueur a gardé l’emporte (MyEdO/game#7875)', () => {
    const pose = () => { ouvrirLaPage(); return document.documentElement.dataset.themeDuKit; };
    try {
      expect(pose()).toBe('malepierre');
      choisirLeTheme('clair');
      expect(pose()).toBe('clair');
    } finally {
      localStorage.clear();
    }
  }, 60_000);

  it('la ville s’ouvre dès le chef engagé', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    const entrer = () => p.$('[data-id="commencer"]')!;
    const fermee = () => entrer().getAttribute('aria-disabled') === 'true';
    expect([p.gardee()!.party.length, fermee()]).toEqual([1, false]);
    p.cliquer(entrer());
    expect(lieuEnScene(p)).toBe('Essen');
    const [chef, ...suivants] = p.gardee()!.party;
    expect([chef!.gages, chef!.patron, ...suivants.map((h) => [!!h.gages, h.patron])], 'le chef, puis deux lieutenants à ses gages')
      .toEqual([undefined, undefined, ...suivants.map(() => [true, undefined])]);
  }, 60_000);

  it('quittée avant tout membre, la page ne garde rien ; à deux membres, « Continuer » rouvre la fondation ; en ville, la cité', () => {
    const stockage = stockageEnMemoire();
    const p = ouvrirLaPage(stockage);
    p.choisir(MORDHEIM);
    expect(stockage.getItem(p.cle), 'aucun membre, aucune sauvegarde').toBeNull();
    p.prendreUnChef();
    p.engager(1);
    const relue = ouvrirLaPage(stockage);
    expect([relue.$('.gs-fondation [data-id="commencer"]') !== null, relue.gardee()!.party.length], 'la fondation rouverte').toEqual([true, 2]);
    relue.engager(1);
    relue.clic('[data-geste="commencer"]:enabled');
    const enCite = ouvrirLaPage(stockage);
    expect([enCite.$('[data-geste="commencer"]'), lieuEnScene(enCite)], 'la cité rouverte').toEqual([null, 'Essen']);
  }, 60_000);

  it('le chef se crée pas à pas : ni gages ni patron, sa première recrue, lieutenant à ses gages', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.clic('.joueur-de-campagne .gs-fondation [data-id="creation"]');
    menerLaCreation(p.racine, p.cliquer, () => p.gardee()!, () => {
      for (let n = 0; n < 40; n++) {
        const armee = p.$('.gs-fenetre .gs-appel');
        if (!armee) return;
        p.cliquer(armee);
      }
    });
    const nom = p.gardee()!.party[0]!.label;
    p.clic('.gs-fondation .gs-modes [data-regarde^="membre/"]');
    expect(p.$('.gs-fondation .gs-compagnon > b')!.textContent).toBe(nom);
    p.clic('.gs-fondation .gs-modes [data-regarde=""]');
    p.engager(1, 'champion-mercenaire');
    const [chef, membre] = p.gardee()!.party;
    expect([chef!.gages, chef!.patron, !!membre!.gages, membre!.patron]).toEqual([undefined, undefined, true, undefined]);
  }, 120_000);

  it('jouée ou observée, la campagne s’ouvre aux mêmes minuteries et à la même date', () => {
    const jouee = ouvertureDe(enVille().gardee()!);
    const observee = partie.ouvrir(1);
    partie.jouerLOuverture(observee);
    const s = observee.partie.etat();
    observee.partie.fermer();
    expect(jouee.minuteries.length).toBeGreaterThan(0);
    expect(jouee.minuteries.map((m) => m.executeAt)).toEqual(s.scheduledEffects.map((m) => m.executeAt));
    const debut = campaignStart() + REGLAGES.ouverture.jour * MINUTES_PER_DAY;
    expect([jouee.gameTime, s.gameTime]).toEqual([debut, debut]);
  }, 60_000);

  describe('la graine d’une partie', () => {
    let suivante: number;
    const ouvrir = () => { const p = ouvrirLaPage(stockageEnMemoire(), () => suivante++); p.choisir(MORDHEIM); return p; };
    const graineDe = (p: Page) => { p.prendreUnChef(); return p.gardee()!.suiteDesBrouillons.graine; };

    it('deux parties neuves en ont deux', () => {
      suivante = 1;
      expect([graineDe(ouvrir()), graineDe(ouvrir())]).toEqual([1, 2]);
    }, 60_000);

    /** La faction de la bande que garde la page `p`, son chef pris. */
    const fondee = (p: Page) => { p.prendreUnChef(); const s = p.gardee()!; return [s.compagnies.find((c) => c.id === s.compagnieDuGroupe)!.faction, s.suiteDesBrouillons.graine]; };
    const titre = (p: Page) => p.$('.gs-fondation .gs-devise')!.textContent;

    it('une faction choisie, puis une autre : la bande se fonde au départ de la seconde, sur la même graine ; un membre engagé, le choix se refuse', () => {
      suivante = 1;
      const p = ouvrir();
      expect(titre(p)).toBe(entreeDe('factions', MORDHEIM, CATALOGUE)!.label);
      p.clic('[data-geste="factions"]');
      p.choisir('clan-eshin');
      expect(titre(p)).toBe(entreeDe('factions', 'clan-eshin', CATALOGUE)!.label);
      expect(fondee(p)).toEqual(['clan-eshin', 1]);
      expect(p.$('[data-geste="factions"]'), 'un membre engagé, la faction est prise').toBeNull();
    }, 60_000);

    it('un autre cœur choisi, la bande se fonde sur la même graine', () => {
      suivante = 1;
      const p = ouvrir();
      const coeur = () => p.$('.gs-faction .gs-regles [aria-pressed="true"]')!.textContent;
      p.clic('[data-geste="factions"]');
      const avant = coeur();
      p.clic('.gs-faction .gs-regles [aria-pressed="false"]');
      expect(coeur()).not.toBe(avant);
      p.choisir(MORDHEIM);
      expect(fondee(p)).toEqual([MORDHEIM, 1]);
    }, 60_000);
  });

  it('au camp, la page de la bande donne à un membre la tête et son rang au départ de la bataille, gardés (MyEdO/game#7160)', () => {
    const p = enVille();
    const [chef, second] = p.gardee()!.party.map((h) => h.id);
    const MENER = '.gs-compagnie [data-jeu*="designerLeMeneur"]';
    const place = () => [p.$(MENER) !== null, ...['devant', 'derriere'].map((r) => p.$(`.gs-compagnie [data-id="rang/${r}"]`)?.getAttribute('aria-pressed'))];
    const choisir = (id: string) => p.clic(`.gs-compagnie [data-membre-en-scene="${id}"]`);
    p.clic(`${EN_SCENE} [data-ouvrir="compagnie"]`);
    choisir(chef);
    expect(place(), 'le chef mène, au premier rang').toEqual([false, 'true', 'false']);
    choisir(second);
    expect(place(), 'un autre peut prendre sa place').toEqual([true, 'true', 'false']);
    p.clic(MENER);
    p.clic('.gs-compagnie [data-id="rang/derriere"]');
    expect(place()).toEqual([false, 'false', 'true']);
    const garde = p.gardee()!;
    expect([garde.meneurChoisi, garde.party[1].rangDeCombat]).toEqual([second, 'derriere']);
  }, 60_000);

  it('à Essen, la bande aborde Hedda, engage une recrue, choisit son quartier sur la carte, le prend, rentre la même semaine, et y passe recruter (MyEdO/game#7875)', () => {
    const p = enVilleReduite();
    const orateur = () => p.$(`${EN_SCENE} .gs-conversation h2`)?.textContent;
    const reponse = (id: string) => `${EN_SCENE} .gs-conversation [data-reponse^="${id}"]:not([aria-disabled])`;
    expect([lieuEnScene(p), p.$('.lieu-ouvert'), p.$(`${EN_SCENE} .gs-but`)?.textContent]).toEqual(['Essen', null, 'Lever une bande qui tienne une rue']);
    const depart = p.gardee()!.partyPos;
    p.clic('.gs-nom[data-id="hedda"]');
    expect(orateur()).toBe('Hedda l’Ardoise');
    expect(p.gardee()!.partyPos, 'la bande a marché jusqu’à elle').not.toEqual(depart);
    p.clic(reponse('sujet/recrues'));
    p.engager(1);
    expect(p.gardee()!.party, 'la recrue à ses gages').toHaveLength(4);
    expect(p.$('.gs-fondation [data-id^="engager/"]'), 'les autres restent devant la bande').not.toBeNull();
    p.clic('[data-geste="recrues-vues"]');
    p.clic(reponse('laisser'));
    expect([orateur(), lieuEnScene(p)], 'la scène rendue').toEqual([undefined, 'Essen']);
    presser('Enter');
    const offerts = () => p.tous('.gs-quartier.offert').map((e) => e.dataset.quartier!).sort();
    expect([p.$('.gs-quartier.camp')!.dataset.quartier, p.$('.gs-cite .gs-lieu h1')!.textContent], 'la cité, vue du camp').toEqual(['bourg', t('ecran.cite.semaine', { n: 1 })]);
    expect(offerts().length).toBeGreaterThan(0);
    expect(p.tous('[data-tour]:enabled'), 'aucun geste ne finit la semaine sans ordre').toEqual([]);
    p.clic('.gs-quartier[data-quartier="porte-sud"]');
    expect(p.$('.gs-cite > .gs-panneau h2')!.textContent).toBe('La porte Sud');
    expect(p.tous('.gs-cite > .gs-panneau .gs-lignes > li').map((e) => e.textContent!.replace(/\s+/g, ' ').trim()), 'ce que le quartier ouvre, et rapporte').toEqual(expect.arrayContaining(['Recrues à engager', '2 couronnes']));
    presser('Enter');
    const entrer = '[data-moment-lu][data-entrer]';
    for (let n = 0; n < 200 && !p.$(entrer); n++) avancer(p);
    expect(p.$(entrer)!.textContent, 'la prise offre un geste : entrer').toContain(t('ecran.moment.suite.entrer'));
    p.clic(entrer);
    expect([lieuEnScene(p), p.$(`${EN_SCENE} [data-interlude]`)], 'elle y entre, son bilan l’attend').toEqual(['La porte Sud', null]);
    Object.assign(p.$('.gs-pose')!, { tabIndex: -1 }).focus();
    presser('Enter');
    menerALaScene(p);
    expect([lieuEnScene(p), p.gardee()!.tourDeCampagne!.numero, tenantDe(p.gardee()!, { lieu: 'porte-sud' as never })], 'un clic joue la semaine : le quartier est pris, la bande est rentrée').toEqual(['Essen', 2, { faction: { id: MORDHEIM } }]);
    expect(p.$(`${EN_SCENE} [data-quartier="bourg"]`)!.dataset.bulle, 'au camp, ceux qui l’attendent chez elle').toMatch(/atten/);
    p.clic(`${EN_SCENE} [data-quartier="bourg"]`);
    p.clic('.gs-cite [data-id="passer/porte-sud"]');
    expect([lieuEnScene(p), p.gardee()!.scene!.id, p.gardee()!.tourDeCampagne!.numero], 'elle passe chez elle sans y perdre la semaine').toEqual(['La porte Sud', 'quartier-porte-sud', 2]);
    p.clic('.gs-nom[data-id="ulla"]');
    p.clic(reponse('recruter'));
    expect(p.$('.gs-fondation [data-id^="engager/"]'), 'ce que le quartier ouvre à qui le tient').not.toBeNull();
    p.clic('[data-geste="recrues-vues"]');
    p.clic(reponse('laisser'));
    // L'écran redessiné tient le focus lui-même.
    Object.assign(p.$('.gs-pose')!, { tabIndex: -1 }).focus();
    presser('Enter');
    expect([lieuEnScene(p), p.gardee()!.scene!.id], 'le geste qui ramène au camp').toEqual(['Essen', 'bourg']);
  }, 180_000);

  it('le clan Eshin ouvre sa partie dans son terrier, y engage un rat, y parle à qui panse ; sa rue, qui n’offre rien de plus, ne s’y montre pas (MyEdO/game#7875)', () => {
    const p = enVille('clan-eshin');
    const orateur = () => p.$(`${EN_SCENE} .gs-conversation h2`)?.textContent;
    const reponse = (id: string) => `${EN_SCENE} [data-reponse^="${id}"]:not([aria-disabled])`;
    expect(p.gardee()!.scene!.id).toBe('camp-clan-eshin');
    expect(p.tous('.grande-scene .gs-nom').map((e) => e.dataset.id).sort()).toEqual(['grith', 'kratch', 'nikkit', 'skitch', 'snikt']);
    expect(Object.fromEntries(p.tous('.grande-scene .gs-nom').map((e) => [e.dataset.id, e.querySelector('small')?.textContent ?? null])), 'le métier de chacun, pris à ce qu’il offre').toEqual({
      kratch: 'Recruteur', grith: 'Forgeron', skitch: 'Marchande', snikt: 'Guérisseur', nikkit: null,
    });
    expect(p.$(EN_SCENE)!.textContent, 'le premier pas se fait au camp').toContain('Lever des rats pour le clan');
    expect(p.$(EN_SCENE)!.textContent, 'les repas sont payés, pas portés').not.toContain('vivre');
    p.clic('.gs-nom[data-id="kratch"]');
    expect(orateur()).toBe('Kratch l’Œil Blanc');
    p.clic(reponse('sujet/recrues'));
    p.engager(1);
    expect(p.gardee()!.party).toHaveLength(4);
    p.clic('[data-geste="recrues-vues"]');
    p.clic(reponse('laisser'));
    p.clic('.gs-nom[data-id="snikt"]');
    expect(orateur()).toBe('Snikt le Recouseur');
    p.clic(reponse('adieu'));
    p.clic('.gs-nom[data-id="grith"]');
    p.clic(`${EN_SCENE} button[data-jeu*="prendreLOffre"]`);
    const mode = () => p.$('.gs-comptoir .gs-modes [aria-pressed="true"]')?.textContent;
    expect([p.$('.gs-comptoir h1')?.textContent, mode()]).toEqual(['La forge du terrier', 'Acheter']);
    p.cliquer(p.tous('.gs-comptoir .gs-modes button').find((b) => b.textContent === 'Vendre') ?? null);
    expect(mode(), 'la page que le joueur regarde').toBe('Vendre');
    p.clic('.gs-comptoir .gs-outils button');
    expect(p.$('.gs-comptoir')).toBeNull();
    p.clic(reponse('laisser'));
    expect(p.$('.gs-sortie'), 'ce qui se fait au camp y est tout entier').toBeNull();
  }, 120_000);

  it('du cloître du Roc on sort à l’hospice, que lui seul tient, et l’on y rentre par sa porte (MyEdO/game#7875)', () => {
    const p = enVille('soeurs-de-sigmar');
    expect(p.gardee()!.scene!.id).toBe('camp-soeurs-de-sigmar');
    p.clic('.gs-sortie[data-partir="roc"]');
    expect(p.gardee()!.scene!.id).toBe('quartier-roc');
    expect(p.tous(`${EN_SCENE} [data-offre^="service/"]`), 'ce que le cloître tient ne se répète pas dans la rue').toEqual([]);
    p.clic('.gs-sortie.porte');
    expect(p.gardee()!.scene!.id, 'la porte du cloître').toBe('camp-soeurs-de-sigmar');
  }, 120_000);

  it('un membre se renvoie à son panneau, qui le nomme ; le chef renvoyé, un autre se choisit et la faction se rouvre', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    p.engager(2);
    p.clic('.gs-fondation .gs-modes [data-regarde^="membre/"]');
    const membres = () => p.tous('.gs-fondation .gs-compagnon[data-regarde^="membre/"]'), noms = () => membres().map((m) => m.querySelector('b')!.textContent!);
    const avant = noms();
    expect(avant).toHaveLength(3);
    const renvoyer = (rang: number) => {
      p.cliquer(membres()[rang]!);
      const dit = p.$('.gs-fondation .gs-panneau h2')!.textContent;
      p.clic('.gs-fondation [data-id^="renvoyer/"]');
      return dit;
    };
    expect(renvoyer(1), 'le panneau nomme qui part').toBe(avant[1]);
    expect(noms()).toEqual([avant[0], avant[2]]);
    renvoyer(1);
    renvoyer(0);
    expect([membres().length, p.tous('.gs-fondation [data-id^="recruter/chef-pret/"]').length]).toEqual([0, 1]);
    p.clic('[data-geste="factions"]');
    expect(p.$('.gs-faction [data-id^="choisir/"]:not([aria-disabled="true"])')).not.toBeNull();
  }, 60_000);

  it('Échap remonte d’un écran, du chef aux factions, des factions au titre ; une recrue engagée laisse le clavier à la suivante', () => {
    const p = ouvrirLaPage();
    const echap = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    p.choisir('clan-eshin');
    p.prendreUnChef();
    p.$('.gs-fondation [data-id^="engager/"]:not([aria-disabled="true"])')!.focus();
    (document.activeElement as HTMLElement).click();
    expect(document.activeElement?.matches('.gs-fondation [data-id^="engager/"]'), 'le clavier reste aux recrues').toBe(true);
    p.racine.remove();
    const autre = ouvrirLaPage(stockageEnMemoire());
    autre.choisir(MORDHEIM);
    echap();
    expect(autre.$('.gs-rang-d-ecus')).not.toBeNull();
    echap();
    expect([autre.$('.joueur-de-campagne'), entreeDeLAccueil(autre.racine, 'jouer')?.disabled]).toEqual([null, false]);
  }, 60_000);

  /** Le niveau que tient l'écran où il se choisit, `null` ailleurs. */
  const niveauTenu = (p: Page) => p.$('[data-niveau][aria-pressed="true"]')?.dataset.niveau ?? null;
  /** Combien des recrues offertes ont déjà combattu pour la bande. */
  const servis = (p: Page) => p.tous(cibleDuGuide('a-servi')).length;
  /** Ce que montre la bulle `id` du guide. */
  const cibleDuGuide = (id: string) => garanti(REGLAGES.guide.bulles.find((b) => b.id === id), id, 'bulle du guide').cible;

  it('la semaine 0 se joue une fois : sa bataille, son bilan, puis le niveau conseillé et la bande qui se fonde, ses prêtés parmi les recrues ; rien n’en est gardé (MyEdO/game#5215)', () => {
    const stockage = stockageEnMemoire(), p = ouvrirLaPage(stockage, undefined, 'due');
    p.choisir(MORDHEIM);
    expect([p.tous('.gs-membre').length, niveauTenu(p)], 'trois hommes devant la carte').toEqual([3, null]);
    p.clic('.gs-cite [data-id="sortir"]:not([aria-disabled="true"])');
    for (let n = 0; n < 60 && !niveauTenu(p); n++) {
      if (combatOuvert()) jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
      else avancer(p);
    }
    expect(niveauTenu(p), 'le niveau conseillé').not.toBeNull();
    expect(stockage.getItem(p.cle), 'la semaine 0 ne se garde pas').toBeNull();
    p.clic('[data-geste="jouer-au-niveau"]');
    p.prendreUnChef();
    expect(servis(p), 'ceux qui en reviennent se présentent').toBeGreaterThan(0);
    expect(p.gardee()!.tourDeCampagne!.numero).toBe(1);
    const autre = ouvrirLaPage();
    autre.choisir('clan-eshin');
    autre.prendreUnChef();
    expect(servis(autre), 'vécue, elle ne se rejoue pas d’office').toBe(0);
  }, 120_000);

  it('la semaine 0 se passe d’un geste, se rejoue du choix du niveau, et rend les factions (MyEdO/game#5215)', async () => {
    const p = ouvrirLaPage(stockageEnMemoire(), undefined, 'due');
    const passer = async () => { await vi.advanceTimersByTimeAsync(300); document.querySelector<HTMLElement>('.gs-guide:not([hidden]) [data-guide="passer"]')!.click(); };
    p.choisir(MORDHEIM);
    await passer();
    expect(niveauTenu(p)).toBe('aventure');
    p.clic('[data-geste="semaine-zero"]');
    expect([p.tous('.gs-membre').length, niveauTenu(p)], 'rejouée').toEqual([3, null]);
    await passer();
    p.clic('[data-geste="factions"]');
    expect(p.$('.gs-rang-d-ecus')).not.toBeNull();
  }, 60_000);

  it('en plein combat de la semaine 0, passer le guide se confirme : continuer garde le combat, quitter l’abandonne (MyEdO/game#5215)', async () => {
    const p = ouvrirLaPage(stockageEnMemoire(), undefined, 'due');
    p.choisir(MORDHEIM);
    p.clic('.gs-cite [data-id="sortir"]:not([aria-disabled="true"])');
    for (let n = 0; n < 60 && !combatOuvert(); n++) avancer(p);
    expect(combatOuvert()).toBe(true);
    const presser = async (geste: string) => { await vi.advanceTimersByTimeAsync(300); document.querySelector<HTMLElement>(`.gs-guide:not([hidden]) [data-guide="${geste}"]`)!.click(); await vi.advanceTimersByTimeAsync(300); };
    await presser('passer');
    await presser('rester');
    await presser('passer');
    expect([combatOuvert(), niveauTenu(p)]).toEqual([true, null]);
    await presser('passer');
    expect([combatOuvert(), niveauTenu(p)]).toEqual([false, 'aventure']);
  }, 60_000);

  it('le tutoriel s’éteint aux options ou d’une bulle : ni semaine 0 ni aide ; rallumé, tout se redit (MyEdO/game#5215)', async () => {
    const stockage = stockageEnMemoire(), regler = (oui: boolean) => {
      const racine = document.createElement('main');
      document.body.replaceChildren(racine);
      demarrer(racine, stockage, () => 1);
      racine.querySelector<HTMLElement>('.gs-accueil [data-id="reglages"]')!.click();
      racine.querySelector<HTMLElement>(`[data-id="preference/tutoriel/${oui}"]`)!.click();
    };
    const lancer = async () => {
      const p = ouvrirLaPage(stockage, undefined, vecue.lire() === 'due' ? 'due' : undefined);
      p.choisir(MORDHEIM);
      await vi.advanceTimersByTimeAsync(300);
      return [p.$('.gs-cite') !== null, document.querySelector('.gs-guide:not([hidden])') !== null, p.$('.gs-fondation') !== null];
    };
    vecue.choisir('due');
    regler(false);
    expect(await lancer(), 'éteint : droit à la fondation').toEqual([false, false, true]);
    regler(true);
    expect(await lancer(), 'rallumé : la semaine 0').toEqual([true, true, false]);
    vecue.choisir('faite');
    regler(false);
    regler(true);
    expect(vecue.lire(), 'déjà vécue, elle revient').toBe('due');
  }, 60_000);

  it.each(['perdue', 'anéantis'] as const)('la semaine 0 %s rend la main au choix du niveau, la Découverte conseillée (MyEdO/game#5215)', (fin) => {
    const guide = partie.guide!, prologue = guide.prologue.bind(guide);
    let ouverte: ReturnType<typeof partie.ouvrir>;
    const espion = vi.spyOn(guide, 'prologue').mockImplementation((faction) => {
      const zero = prologue(faction);
      return { ...zero, partie: { ...zero.partie, ouvrir: (...entrees) => (ouverte = zero.partie.ouvrir(...entrees)) } };
    });
    try {
      const p = ouvrirLaPage(stockageEnMemoire(), undefined, 'due');
      p.choisir(MORDHEIM);
      if (fin === 'anéantis') changer(ouverte!.partie, { partyWiped: true });
      else changer(ouverte!.partie, ({ party }) => ({ party: party.map((h) => ({ ...h, fate: 0, wounds: { ...h.wounds, current: 1 }, characteristics: { ...h.characteristics, 'capacite-de-combat': 1, agilite: 1 }, items: [] })) }));
      p.clic('.gs-cite [data-id="sortir"]:not([aria-disabled="true"])');
      for (let n = 0; n < 60 && !niveauTenu(p); n++) {
        if (combatOuvert()) jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
        else avancer(p);
      }
      expect(niveauTenu(p)).toBe('decouverte');
    } finally {
      espion.mockRestore();
    }
  }, 120_000);

  it('le niveau se change au menu, la partie reprise telle quelle (MyEdO/game#5215)', () => {
    const p = enVille(), avant = p.gardee()!;
    presser('Escape');
    p.clic('[data-geste="niveau"]');
    expect([niveauTenu(p), p.$('.gs-niveaux')!.textContent!.includes('Bourse')], 'sans la bourse de départ, déjà donnée').toEqual(['aventure', false]);
    p.clic('[data-niveau="decouverte"]');
    p.clic('[data-geste="jouer-au-niveau"]');
    const apres = p.gardee()!;
    expect(apres.party.map((h) => h.id)).toEqual(avant.party.map((h) => h.id));
    expect([avant, apres].map((s) => s.reglageDuTour!.lieutenants?.destin)).toEqual([undefined, 1]);
  }, 60_000);

  it('la bande sort dans un quartier gardé : la bataille s’ouvre, se joue au clic, et rend son issue au monde, dont le tour se clôt', () => {
    const p = enVilleReduite('clan-eshin', 2);
    p.clic(AUX_ORDRES);
    p.clic('.gs-quartier[data-quartier="fosse"]');
    p.clic('.gs-cite [data-id="sortir"]');
    for (let n = 0; n < 100 && !combatOuvert(); n++) avancer(p);
    expect(combatOuvert(), 'la bataille ouverte').toBe(true);
    jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
    menerALaScene(p);
    const s = p.gardee()!;
    expect([s.tourDeCampagne!.numero, s.tourDeCampagne!.rencontres]).toEqual([2, []]);
    expect(s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'issue' && 'lieu' in fait && fait.lieu.id === 'fosse' ? [fait.vainqueurs !== null] : [])), 'l’issue de la bataille au journal du tour').toEqual([true]);
  }, 240_000);
});
