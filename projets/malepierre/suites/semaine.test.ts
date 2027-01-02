// @vitest-environment jsdom
/** La semaine de la bande jouée au clic à la page de Malepierre : la page préremplie, ce que l'on y change, la semaine qui passe d'un
 *  trait, et son bilan. MyEdO/game#7875 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/combatALEcran';
import { jouerAuClic } from '../../../hotes/pions/ecranDeCombat.testkit';
import { AUX_ORDRES, EN_SCENE, pageDeLaFaction, REVENIR } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { BOURSE_TRAPPING_ID } from '../../../src/engine/bourse';
import { bourseDeLaCompagnie, toBrass, type Jeu as Partie } from '../../../src/noyau';
import type { Apercu } from '../../../src/hote/elements';
import { bourseDeLaBande } from '../../../src/hote/enScene';
import type { Bande } from '../livre';
import { prendre } from './bandes.testkit';
import { RESUMEE } from './resumee.testkit';

const { jeu: JEU, partie } = RESUMEE;
type Page = ReturnType<typeof enBande>;
/** La bande de la faction `faction`, entrée dans la cité avec `hommes` recrues, les moins chères d'abord ou du seul métier `metier`. */
function enBande(faction: Bande, hommes: number, metier?: string, stockage = stockageEnMemoire()) {
  const p = pageDeLaFaction(RESUMEE, stockage);
  p.choisir(faction);
  p.prendreUnChef();
  p.engager(hommes, metier);
  p.clic('[data-geste="commencer"]:enabled');
  return p;
}
/** La bande de trois de la faction `faction`, qui tient le quartier `quartier`, et les francs-tireurs `francs`, sa partie reprise la bourse à ce que rend `reste` de ce que sa semaine coûte, en sous. */
function sansLeSou(faction: Bande, francs: readonly string[], reste: (cout: number) => number, quartier?: string): Page {
  const stockage = stockageEnMemoire(), duGroupe = { ...JEU, id: `${JEU.id}-joueur` };
  enBande(faction, 2, undefined, stockage);
  const o = partie.recharger(lireLaSauvegarde(stockage, duGroupe, AUTO_SLOT)!), etat = () => o.partie.etat();
  const emplir = (sous: number) => changer(o.partie, ({ party }) => ({ party: party.map((h, i) => ({ ...h, items: h.items!.map((x) => (x.trappingId === BOURSE_TRAPPING_ID ? { ...x, money: { gold: 0, silver: 0, brass: i ? 0 : sous } } : x)) })) }));
  if (quartier) prendre(o, quartier, faction);
  emplir(100_000);
  for (const ref of francs) etat().recruterLeHeros({ fiche: { ref } } as never, etat().compagnieDuGroupe, { aGages: true });
  expect(etat().party, 'prémisse : les francs-tireurs engagés').toHaveLength(3 + francs.length);
  emplir(reste(coutDe(bourseDeLaBande(etat()).fin!.comptes)));
  ecrireLaSauvegarde(stockage, duGroupe, AUTO_SLOT, partie.sauver(o, '2026-01-01T00:00:00.000Z'));
  o.partie.fermer();
  return pageDeLaFaction(RESUMEE, stockage);
}
const dans = (sel: string) => `${EN_SCENE} ${sel}`;
const presser = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
const missions = (p: Page) => p.tous(dans(':is(.gs-mission, .gs-groupe > b)')).map((e) => e.textContent);
const bourse = (s: Partie) => toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe));
/** La somme que montrent les pièces de `texte`, en sous. */
const sousDuTexte = (texte: string): number => {
  return [[/(\d+) couronne/, 240], [/(\d+) pistole/, 12], [/(\d+) sou/, 1]].reduce((m, [mot, sous]) => m + Number((mot as RegExp).exec(texte)?.[1] ?? 0) * (sous as number), 0);
};
/** Ce que la semaine coûte selon les comptes `comptes` de la bourse, en sous. */
const coutDe = ({ lignes }: Apercu): number => lignes!.filter((l) => l.valeur.startsWith('−')).reduce((n, { valeur }) => n + sousDuTexte(valeur), 0);
/** Les comptes du bilan : ce que la bourse tenait, ses mouvements, ce qu'il en reste, en sous. */
const comptes = (p: Page) => p.tous(dans('.gs-comptes tr')).map((tr) => ({ nom: tr.querySelector('th')!.textContent!, sous: (tr.classList.contains('depense') ? -1 : 1) * sousDuTexte(tr.querySelector('td')!.textContent!) }));
/** Joue ce qui demande le joueur jusqu'au bilan, toute bande croisée laissée passer ; rend ce que ces fenêtres ont montré. */
function jusquAuBilan(p: Page): string[] {
  const vues: string[] = [];
  for (let n = 0; n < 200 && !p.$(dans('[data-bilan-lu]')); n++) {
    if (combatOuvert()) { jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert()); continue; }
    if (p.$(dans('[data-fouille-lue]'))) { p.clic(dans('[data-fouille-lue]')); continue; }
    if (p.$(dans('[data-moment-lu]'))) { vues.push(p.$(dans('.gs-panneau h2'))!.textContent!); p.clic(dans('[data-moment-lu]')); continue; }
    if (p.$(dans(REVENIR))) { p.clic(dans(REVENIR)); continue; }
    vues.push(p.$('.joueur-de-campagne .vue')!.textContent!.trim());
    p.clic(['.vue .plaque.armee[data-jeu*="jetValider"]', '.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]', '.vue [data-jeu*="laisserPasser"]', ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]`)]
      .map((sel) => `.joueur-de-campagne ${sel}:enabled`).find((sel) => p.$(sel))!);
  }
  return vues;
}

describe('la semaine de la bande (MyEdO/game#7875)', () => {
  poserLEcranDeJsdom();
  sousLaCadence('auto');
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('« R » ouvre la page préremplie : un ordre se donne au groupe, ou à un seul homme, qui en sort ; celle de sa faction dit ce qu’elle rapporte ; Échap rend la scène, rien joué', () => {
    const p = enBande('bande-de-mordheim', 4);
    const avant = p.gardee()!;
    presser('r');
    expect(p.$(dans('h1'))?.textContent).toBe('Une semaine à Essen');
    expect(missions(p).length, 'chaque meneur et chaque groupe à sa mission').toBeGreaterThan(0);
    expect(p.tous(dans('.gs-appel')).map((b) => [b.textContent, b.getAttribute('aria-disabled')]), 'un seul grand bouton, qui passe la semaine').toEqual([['EntréePasser la semaine', null]]);
    const groupes = () => p.tous(dans('.gs-groupe'));
    const mission = (nom: string) => p.tous(dans('.gs-panneau .gs-corps button.gs-ligne')).find((b) => b.querySelector('b')!.textContent === nom)!;
    expect(groupes(), 'les hommes de main ensemble').toHaveLength(1);
    p.cliquer(groupes()[0]);
    const combien = groupes()[0].querySelectorAll('.gs-rond').length;
    expect(combien).toBeGreaterThan(1);
    p.clic(dans('[data-semaine-volet="seul"]'));
    p.clic(dans('.gs-panneau [data-semaine-membres]'));
    expect(mission('Escorter un marchand').textContent! + (mission('Escorter un marchand').dataset.bulle ?? ''), 'l’occupation de sa faction dit ce qu’elle rapporte').toContain('2d10 pistoles');
    p.cliquer(mission('Dernières nouvelles'));
    expect(groupes().map((g) => g.querySelectorAll('.gs-rond').length).sort(), 'il quitte le groupe').toEqual([1, combien - 1]);
    expect(p.$(dans('.gs-panneau .tenu b'))?.textContent).toBe('Dernières nouvelles');
    expect(p.tous(dans('.gs-appel')).map((b) => b.getAttribute('aria-disabled')), 'la semaine se passe').toEqual([null]);
    presser('Escape');
    expect(p.$(AUX_ORDRES), 'la scène rendue').not.toBeNull();
    const apres = p.gardee()!;
    expect([apres.gameTime, apres.interlude, bourse(apres), apres.lignesAuJournal]).toEqual([avant.gameTime, avant.interlude, bourse(avant), avant.lignesAuJournal]);
  }, 120_000);

  it('Entrée passe la semaine d’un trait, puis le bilan dit l’occupation de chacun, et ses comptes tombent juste ; une semaine de sortie mène au même bilan', () => {
    const p = enBande('culte-des-possedes', 3);
    const avant = p.gardee()!;
    presser('r');
    expect(missions(p), 'nul sans mission').not.toContain('Se reposer');
    const fosse = p.tous(dans('.gs-panneau .gs-corps button.gs-ligne')).find((b) => b.querySelector('b')!.textContent === 'Pèlerinage à la Fosse')!;
    expect([fosse.getAttribute('aria-disabled'), fosse.dataset.bulle], 'sans éclat, le pèlerinage dit ce qu’il attend').toEqual(['true', 'L’Ombre n’attend que le Magister ou un mutant, et trois éclats de pierre magique.']);
    const annonce = coutDe(JSON.parse(p.$(dans('.gs-bourse'))!.dataset.apercu!));
    presser('Enter');
    const vues = jusquAuBilan(p);
    expect(vues.filter((x) => /Entretien|Événement|Activité/.test(x)), 'nulle fenêtre d’entretien, d’événement ni d’Activité').toEqual([]);
    expect(p.$(dans('h1'))?.textContent).toBe('La semaine a passé');
    const lignes = comptes(p), [lundi, ...suite] = lignes, reste = suite.pop()!;
    expect([lundi, reste.nom]).toEqual([{ nom: 'En bourse lundi', sous: bourse(avant) }, 'Il vous reste']);
    expect(suite.some((l) => l.nom.startsWith('Gages d')), 'nuls gages sans franc-tireur').toBe(false);
    expect(-suite.filter((l) => l.nom === 'Repas et coucher').reduce((n, l) => n + l.sous, 0), 'ce que la page annonçait').toBe(annonce);
    expect(suite.reduce((n, l) => n + l.sous, lundi.sous)).toBe(reste.sous);
    expect(p.tous(dans('.gs-vecu :is(.gs-essai, .gs-ligne)')).length, 'ce que chacun a vécu').toBeGreaterThan(0);
    p.clic(dans('[data-bilan-lu]'));
    expect(p.$(AUX_ORDRES)).not.toBeNull();
    const apres = p.gardee()!;
    expect([apres.tourDeCampagne!.numero, bourse(apres)], 'un tour, sa bourse').toEqual([avant.tourDeCampagne!.numero + 1, reste.sous]);
    presser('c');
    p.clic('.gs-quartier.offert:not(.sien, .garde)');
    presser('Enter');
    jusquAuBilan(p);
    const [lundi2, ...suite2] = comptes(p), reste2 = suite2.pop()!;
    expect([lundi2.sous, suite2.reduce((n, l) => n + l.sous, lundi2.sous), p.gardee()!.tourDeCampagne!.numero]).toEqual([reste.sous, reste2.sous, avant.tourDeCampagne!.numero + 2]);
    p.clic(dans('[data-bilan-lu]'));
  }, 240_000);

  it('le franc-tireur que la bourse ne paie pas s’annonce avant la semaine, hors du compte des prêts, et le bilan dit son départ, puis ce que son quartier rapporte', () => {
    const p = sansLeSou('bande-de-mordheim', ['mage-a-louer', 'gladiateur-a-louer'], () => 0, 'quartier-nain');
    presser('r');
    const annonces = p.tous(dans('.gs-pret p')).map((e) => e.textContent!);
    const noms = /^(.+) quitte(?:nt)? la bande cette semaine\.$/.exec(annonces.find((x) => /la bande cette semaine/.test(x)) ?? '')?.[1];
    expect([noms?.split(/, | et /).length, annonces.some((x) => x.startsWith('Il manque ')), annonces.some((x) => x.includes('se battre'))], 'les deux francs-tireurs partent, nul autre').toEqual([2, true, false]);
    presser('Enter');
    jusquAuBilan(p);
    expect(p.tous(dans('.gs-suivi li')).map((e) => e.textContent!).filter((x) => x.includes('impayé')).length).toBe(noms!.split(/, | et /).length);
    expect(comptes(p).find((l) => l.nom === 'Le Quartier Nain')?.sous).toBeGreaterThan(0);
  }, 120_000);

  it('un seul franc-tireur s’en va impayé : les prêts se comptent parmi ceux qui restent', () => {
    sansLeSou('bande-de-mordheim', ['mage-a-louer', 'gladiateur-a-louer'], (cout) => cout / 2);
    presser('r');
    const annonces = [...document.querySelectorAll(dans('.gs-pret p'))].map((e) => e.textContent);
    expect(annonces, 'prémisse : l’un part').toContainEqual(expect.stringMatching(/ quitte la bande cette semaine\.$/));
    expect(annonces.filter((x) => x?.includes('se battre')), 'tous le sont : rien à dire').toEqual([]);
  }, 120_000);
});
