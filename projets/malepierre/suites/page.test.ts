// @vitest-environment jsdom
/** La page de Malepierre jouée au clic : le choix de la faction, son chef et ses recrues, l'entrée dans la cité, la garde
 *  de la partie, et le monde que l'on y joue ou que l'on y observe. MyEdO/game#5215 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entreeDe, type Jeu as Partie } from '../../../src/noyau';
import { neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { tenantDe } from '../../../src/engine/factions';
import { t } from '../../../src/i18n';
import type { Stockage } from '../../../src/lib/stockage';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { entreeDeLAccueil } from '../../../hotes/pions/accueil.testkit';
import { menerLaCreation } from '../../../hotes/pions/creation.testkit';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { AUX_ORDRES, EN_SCENE, pageDeLaFaction } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { choisirLeTheme } from '../../../hotes/pions/page';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { OUVERTURE } from '../contenu';
import { demarrer } from '../page';
import { JEU, partie } from '../partie';
import { IA_EN_LIGNE } from './bandes.testkit';

const MORDHEIM = 'bande-de-mordheim';
const CATALOGUE = composerLeJeu(COMPOSITION);
const ouvrirLaPage = (stockage?: Stockage, graine?: () => number) => pageDeLaFaction({ demarrer, jeu: JEU, partie }, stockage, graine);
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
/** La bande de la faction `faction` en ville, sa partie quittée puis reprise dans un monde réduit (`neGarderQue`). */
function enVilleReduite(faction: Bande = MORDHEIM): Page {
  const { stockage } = enVille(faction), duGroupe = { ...JEU, id: `${JEU.id}-joueur` };
  const o = partie.recharger(lireLaSauvegarde(stockage, duGroupe, AUTO_SLOT)!);
  neGarderQue(o.partie, { factions: [faction], ...IA_EN_LIGNE });
  ecrireLaSauvegarde(stockage, duGroupe, AUTO_SLOT, partie.sauver(o, '2026-01-01T00:00:00.000Z'));
  o.partie.fermer();
  return ouvrirLaPage(stockage);
}
/** Presse la plaque armée de la fenêtre que la page montre au groupe ; devant une bande qu'il croise, il l'attaque ; il lit sa fouille. */
const avancer = (p: Page): void => p.clic(['.vue .plaque.armee[data-jeu*="jetValider"]', '.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]', ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]`), '.vue [data-jeu*=\'"attaquer"\']', '.vue .gs-fenetre footer [data-jeu]', '[data-fouille-lue]']
  .map((sel) => `.joueur-de-campagne ${sel}:enabled`).find((sel) => p.$(sel))!);
/** Mène les fenêtres du groupe, et la bataille qu'on lui livre, jusqu'à ce que sa scène se montre. */
function menerALaScene(p: Page): void {
  for (let n = 0; n < 200 && !p.$(AUX_ORDRES); n++) {
    if (combatOuvert()) jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
    else if (p.$(`${EN_SCENE} [data-bilan-lu]`)) p.clic(`${EN_SCENE} [data-bilan-lu]`);
    else avancer(p);
  }
  expect(p.$(AUX_ORDRES), 'la scène, et les ordres à donner').not.toBeNull();
}
/** Le lieu où la scène montre le groupe. */
const lieuEnScene = (p: Page) => p.$(`${EN_SCENE} .gs-lieu h1`)?.textContent;
const presser = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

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
    const ecus = p.tous('.rang-des-ecus button:enabled');
    expect(ecus.map((b) => b.dataset.id!.slice('faction/'.length)).sort()).toEqual([...IDS_DES_BANDES].sort());
    for (const [i, id] of ecus.map((b) => b.dataset.id!.slice('faction/'.length)).entries()) {
      p.regarder(id);
      const f = entreeDe('factions', id, CATALOGUE)!, dite = p.$('.presentation')!.textContent!;
      for (const texte of [f.label, `${f.effectifMax} membres`]) expect(dite, id).toContain(texte);
      expect(p.$('.presentation .mot')!.textContent, `la présentation de ${id}`).not.toBe('');
      expect([p.tous('.figures .fig').length > 0, p.tous('.rang-des-ecus button').map((b) => b.getAttribute('aria-pressed')).indexOf('true')], id).toEqual([true, i]);
      expect(p.$('.fonder button')!.dataset.id).toBe(`choisir/${id}`);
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

  it('une faction choisie, puis une autre : la bande se fonde au départ de la seconde ; un membre engagé, le choix se refuse', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    const titre = () => p.$('.tete-de-bande [role="heading"]')!.textContent;
    expect(titre()).toBe(entreeDe('factions', MORDHEIM, CATALOGUE)!.label);
    p.clic('[data-geste="factions"]');
    p.choisir('clan-eshin');
    expect(titre()).toBe(entreeDe('factions', 'clan-eshin', CATALOGUE)!.label);
    p.prendreUnChef();
    const s = p.gardee()!;
    expect(s.compagnies.find((c) => c.id === s.compagnieDuGroupe)!.faction).toBe('clan-eshin');
    expect(p.$('[data-geste="factions"]'), 'un membre engagé, la faction est prise').toBeNull();
  }, 60_000);

  it('la ville se refuse à deux membres et s’ouvre à trois', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    p.engager(1);
    const entrer = () => p.$('[data-geste="commencer"]') as HTMLButtonElement;
    expect([p.gardee()!.party.length, entrer().disabled], 'deux').toEqual([2, true]);
    p.engager(1);
    expect([p.gardee()!.party.length, entrer().disabled], 'trois').toEqual([3, false]);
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
    expect([relue.$('[data-geste="commencer"]:disabled') !== null, relue.gardee()!.party.length], 'la fondation rouverte').toEqual([true, 2]);
    relue.engager(1);
    relue.clic('[data-geste="commencer"]:enabled');
    const enCite = ouvrirLaPage(stockage);
    expect([enCite.$('[data-geste="commencer"]'), lieuEnScene(enCite)], 'la cité rouverte').toEqual([null, 'Essen']);
  }, 60_000);

  it('le chef se crée pas à pas : ni gages ni patron, sa première recrue, lieutenant à ses gages', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.clic('.joueur-de-campagne .chefs [data-id="creation"]');
    menerLaCreation(p.racine, p.cliquer, () => p.gardee()!, () => {
      for (let n = 0; n < 40; n++) {
        const armee = p.$('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee');
        if (!armee) return;
        p.cliquer(armee);
      }
    });
    const nom = p.gardee()!.party[0]!.label;
    expect(p.$('.membre.chef .nom-du-membre')!.textContent).toBe(nom);
    p.engager(1);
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
    expect([jouee.gameTime, s.gameTime]).toEqual([OUVERTURE.date, OUVERTURE.date]);
  }, 60_000);

  it('deux parties neuves ont deux graines ; changer de cœur ou de faction garde la sienne', () => {
    let suivante = 7;
    const graine = () => suivante++;
    const graineDe = (p: Page) => { p.prendreUnChef(); return p.gardee()!.suiteDesBrouillons.graine; };
    const ouvrir = () => { const p = ouvrirLaPage(stockageEnMemoire(), graine); p.choisir(MORDHEIM); return p; };
    expect([graineDe(ouvrir()), graineDe(ouvrir())]).toEqual([7, 8]);
    const p = ouvrir();
    p.clic('[data-geste="factions"]');
    p.clic('.joueur-de-campagne [data-primitive="choixDesRegles"] .plaque:not(.armee)');
    p.choisir('peaux-vertes');
    expect(graineDe(p)).toBe(9);
  }, 60_000);

  it('en ville, la fiche d’un membre lui donne la tête de la bande et son rang au départ de la bataille, gardés (MyEdO/game#7160)', () => {
    const p = enVille();
    const [chef, second] = p.gardee()!.party.map((h) => h.id);
    const presse = (id: string) => p.$(`.joueur-de-campagne [data-id="${id}"]`)?.getAttribute('aria-pressed');
    const ouvrirLaFiche = (id: string) => {
      p.clic(`${EN_SCENE} .gs-membre[data-jeu*="${id}"]`);
      p.clic(`${EN_SCENE} [data-onglet-de-fiche="progression"]`);
    };
    ouvrirLaFiche(chef);
    expect([presse('mener'), presse('rang/devant'), presse('rang/derriere')], 'le chef mène, au premier rang').toEqual(['true', 'true', 'false']);
    p.clic('.joueur-de-campagne [data-id="fermer"]');
    ouvrirLaFiche(second);
    expect(presse('mener')).toBe('false');
    p.clic('.joueur-de-campagne [data-id="mener"]');
    p.clic('.joueur-de-campagne [data-id="rang/derriere"]');
    expect([presse('mener'), presse('rang/devant'), presse('rang/derriere')]).toEqual(['true', 'false', 'true']);
    const garde = p.gardee()!;
    expect([garde.meneurChoisi, garde.party[1].rangDeCombat]).toEqual([second, 'derriere']);
  }, 60_000);

  it('à Essen, la bande aborde Hedda, engage une recrue, choisit son quartier sur la carte, le prend, rentre la même semaine, et y passe recruter (MyEdO/game#7875)', () => {
    const p = enVilleReduite();
    const orateur = () => p.$(`${EN_SCENE} .gs-conversation h2`)?.textContent;
    const reponse = (id: string) => `${EN_SCENE} .gs-conversation [data-reponse^="${id}"]:not([aria-disabled])`;
    expect([lieuEnScene(p), p.$('.lieu-ouvert'), p.$(`${EN_SCENE} .gs-ambition`)?.textContent]).toEqual(['Essen', null, 'Faire fortune dans les ruines']);
    const depart = p.gardee()!.partyPos;
    p.clic('.gs-nom[data-id="hedda"]');
    expect(orateur()).toBe('Hedda la Borgne');
    expect(p.gardee()!.partyPos, 'la bande a marché jusqu’à elle').not.toEqual(depart);
    p.clic(reponse('sujet/recrues'));
    p.clic(reponse('engager/'));
    expect(p.gardee()!.party, 'la recrue à ses gages').toHaveLength(4);
    expect(p.$(reponse('engager/')), 'les autres restent devant la bande').not.toBeNull();
    p.clic(reponse('sujet/revenir'));
    p.clic(reponse('laisser'));
    expect([orateur(), lieuEnScene(p)], 'la scène rendue').toEqual([undefined, 'Essen']);
    presser('Enter');
    const offerts = () => p.tous('.gs-quartier.offert').map((e) => e.dataset.quartier!).sort();
    expect([p.$('.gs-quartier.camp')!.dataset.quartier, p.$('.gs-cite .gs-lieu h1')!.textContent], 'la cité, vue du camp').toEqual(['bourg', t('ecran.cite.semaine', { n: 1 })]);
    expect(offerts().length).toBeGreaterThan(0);
    expect(p.tous('[data-tour]:enabled'), 'aucun geste ne finit la semaine sans ordre').toEqual([]);
    p.clic('.gs-quartier[data-quartier="porte-sud"]');
    const panneau = () => p.$('.gs-cite > .gs-panneau')!.textContent!;
    expect(panneau(), 'ce que le quartier rapporte et ouvre').toMatch(/^La porte Sud.*2 couronnes.*le corps de garde/s);
    presser('Enter');
    menerALaScene(p);
    expect([lieuEnScene(p), p.gardee()!.tourDeCampagne!.numero, tenantDe(p.gardee()!, { lieu: 'porte-sud' as never })], 'un clic joue la semaine : le quartier est pris, la bande est rentrée').toEqual(['Essen', 2, { faction: { id: MORDHEIM } }]);
    p.clic(`${EN_SCENE} [data-quartier="bourg"]`);
    p.clic('.gs-cite [data-id="passer/porte-sud"]');
    expect([lieuEnScene(p), p.gardee()!.scene!.id, p.gardee()!.tourDeCampagne!.numero], 'elle passe chez elle sans y perdre la semaine').toEqual(['La porte Sud', 'quartier-porte-sud', 2]);
    p.clic(`${EN_SCENE} [data-offre="service/recruteur"]`);
    expect(p.$(reponse('engager/')) ?? p.$(reponse('recru')), 'ce que le quartier ouvre à qui le tient').not.toBeNull();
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
      kratch: 'Recruteur', grith: 'Forgeron', skitch: 'Marchande de vivres', snikt: 'Guérisseur', nikkit: null,
    });
    expect(p.$(EN_SCENE)!.textContent, 'le premier pas se fait au camp').toContain('Lever des rats pour le clan');
    expect(p.$(EN_SCENE)!.textContent, 'les repas sont payés, pas portés').not.toContain('vivre');
    p.clic('.gs-nom[data-id="kratch"]');
    expect(orateur()).toBe('Kratch l’Œil Blanc');
    p.clic(reponse('sujet/recrues'));
    p.clic(reponse('engager/'));
    expect(p.gardee()!.party).toHaveLength(4);
    p.clic(reponse('sujet/revenir'));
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

  it('un membre se renvoie par sa plaque, qui le nomme ; le chef renvoyé, un autre se choisit et la faction se rouvre', () => {
    const p = ouvrirLaPage();
    p.choisir(MORDHEIM);
    p.prendreUnChef();
    p.engager(2);
    const noms = () => p.tous('.membre .nom-du-membre').map((b) => b.textContent!);
    const avant = noms();
    expect(avant).toHaveLength(3);
    const parti = p.tous('.membre:not(.chef)')[0]!;
    const nom = parti.querySelector('.nom-du-membre')!.textContent!;
    expect(parti.textContent, 'son métier et ses gages').toMatch(/·.*la semaine/);
    const renvoyer = parti.querySelector<HTMLElement>('[data-id^="renvoyer/"]')!;
    expect(renvoyer.getAttribute('aria-label')).toBe(`Renvoyer ${nom}`);
    p.cliquer(renvoyer);
    expect(noms().sort()).toEqual(avant.filter((n) => n !== nom).sort());
    p.cliquer(p.$('.membre:not(.chef) [data-id^="renvoyer/"]'));
    p.cliquer(p.$('.membre.chef [data-id^="renvoyer/"]'));
    expect([p.tous('.membre').length, p.tous('.chefs [data-id^="recruter/chef-pret/"]').length > 0]).toEqual([0, true]);
    p.clic('[data-geste="factions"]');
    expect(p.$('.fonder [data-id^="choisir/"]:enabled')).not.toBeNull();
  }, 60_000);

  it('Échap remonte d’un écran, du chef aux factions, des factions au titre ; une recrue engagée laisse le clavier à la suivante', () => {
    const p = ouvrirLaPage();
    const echap = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    p.choisir('clan-eshin');
    p.prendreUnChef();
    p.$('.recrue:enabled')!.focus();
    (document.activeElement as HTMLElement).click();
    expect(document.activeElement?.classList.contains('recrue'), 'le clavier reste aux recrues').toBe(true);
    const autre = ouvrirLaPage(stockageEnMemoire());
    autre.choisir(MORDHEIM);
    echap();
    expect(autre.$('.rang-des-ecus')).not.toBeNull();
    echap();
    expect([autre.$('.joueur-de-campagne'), entreeDeLAccueil(autre.racine, 'jouer')?.disabled]).toEqual([null, false]);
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

  it('la bande sort dans un quartier gardé : la bataille s’ouvre, se joue au clic, et rend son issue au monde, dont le tour se clôt', () => {
    const p = enVilleReduite('clan-eshin');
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
