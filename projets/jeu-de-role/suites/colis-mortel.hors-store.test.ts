/**
 * « Colis mortel » (AU2 05) sur le paquet RÉEL : de l'averse au matin d'après, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { checkBattleOver } from '../../../src/noyau/combat/finDeCombat';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { colisMortelCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
const scene = () => p.get().scene!.id;
const drapeaux = (...f: string[]) => f.filter(p.drapeau);
const fins = () => drapeaux('cm-fin-arrete', 'cm-fin-chasse', 'cm-fin-perdue');
const presents = () => p.get().battle!.combatants.filter((c) => c.id.startsWith('cm-')).map((c) => c.id).sort();

/** Où l'on se tient pour toucher chaque chose. */
const DEVANT = {
  'cm-table-alcove': [15, 7], 'cm-bitte-2': [22, 32], 'cm-passerelle': [37, 33],
  'cm-table-de-travail': [13, 8], 'cm-couchette': [21, 6], 'cm-echelle': [4, 8], 'cm-casque': [21, 21],
} as const;
const toucher = (id: keyof typeof DEVANT): void => { const [x, y] = DEVANT[id]; p.aller(x, y); p.agir(id, 'regarder'); };

/** L'averse, et le colis dans les bras. */
function leColis(...questions: string[]): void {
  p = ouvrirLAventure(colisMortelCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  p.aller(13, 18);
  p.suivre('non', 'signer', ...questions, 'partir', 'fin');
  expect(p.drapeau('cm-colis')).toBe(true);
}
/** L'adresse, puis quelqu'un des quais. */
function trouverGele(): void {
  p.parler('cm-gustav');
  p.suivre('adresse', 'suite', 'fin');
  p.parler('cm-debardeur');
  p.suivre('demander', 'fin');
  expect(drapeaux('cm-nom', 'cm-gele-connue')).toEqual(['cm-nom', 'cm-gele-connue']);
}
const dormir = (): void => { p.parler('cm-gunther'); p.suivre('nuit', 'soir'); };
const leBateau = (): void => { p.parler('cm-gele'); p.suivre('suivre', 'suite', 'fin'); toucher('cm-passerelle'); p.repondre('descendre'); expect(scene()).toBe('cm-cales'); p.aller(10, 8); };
const lePont = (): void => { p.aller(51, 35); p.repondre('passer'); expect(scene()).toBe('cm-chapelle'); };
/** Sortir dans la ville des pendus, et la traverser. */
function traverser(place: string, quai: string): void {
  p.suivre('sortir', 'fin');
  p.aller(28, 18);
  p.repondre(place);
  if (p.get().battle) p.vaincre();
  p.aller(34, 30);
  p.repondre(quai);
  if (p.get().battle) p.vaincre();
}
/** `n` Rounds passent, sans que personne ne tombe. */
const passer = (n: number): void => { for (let i = 0; i < n; i++) { franchirLeRound(p.banc, []); lancerLeRoundDu(p.banc); } };
/** L'adversaire que vise la condition de victoire tombe à quatre Blessures. */
function mettreEnMauvaisePosture(id: string): void {
  const battle = p.get().battle!;
  p.banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === id ? { ...c, wounds: { ...c.wounds, current: 3 } } : c)) } } as never);
  checkBattleOver(p.banc.getState, p.banc.setState);
  lancerLeRoundDu(p.banc);
  expect(p.get().battle!.over?.groupe).toBe('victoire');
  p.get().fenetreFermer('victoire');
}
/** Le matin en ville, jusqu'au dernier verre. */
function leMatin(...sergent: string[]): void {
  p.repondre('partir');
  expect(scene()).toBe('cm-ville');
  p.aller(50, 30);
  p.suivre('ecouter', 'sergent', ...sergent);
}
const boire = (): void => { p.parler('cm-gunther'); p.suivre('finir', 'boire'); };

afterEach(() => { vi.restoreAllMocks(); });

describe('le colis (AU2 05 l.5 à l.60)', () => {
  it('Fritz parle, la boîte s’ouvre, l’urne regarde : trente points d’Expérience, et une alerte', () => {
    leColis('taverne', 'presser', 'sceaux', 'adresse');
    toucher('cm-table-alcove');
    p.suivre('ficelles', 'ouvrir', 'magie', 'chacal', 'suite', 'urne', 'suite', 'ranger');
    expect(drapeaux('cm-fritz-parle', 'cm-ouverte', 'cm-alerte', 'cm-brisee', 'cm-coeur')).toEqual(['cm-fritz-parle', 'cm-ouverte', 'cm-alerte', 'cm-coeur']);
    expect(p.px()[0]).toBe(30);
  });

  it.each([
    ['à la brocanteuse', () => { p.parler('cm-brocanteuse'); p.suivre('vendre'); }, ['cm-vendue', 'cm-intact']],
    ['à la rivière', () => { toucher('cm-bitte-2'); p.suivre('jeter'); }, ['cm-alerte', 'cm-noye']],
    ['au sergent', () => { toucher('cm-table-alcove'); p.suivre('ficelles', 'ouvrir', 'ranger'); p.parler('cm-sergent'); p.suivre('montrer', 'ranger', 'fin'); }, ['cm-alerte', 'cm-brisee', 'cm-mal-vus']],
  ])('on s’en défait, %s : la même nuit, les pendus descendent', (_, geste, attendus) => {
    leColis();
    geste();
    expect(p.drapeau('cm-parti')).toBe(true);
    expect(drapeaux('cm-vendue', 'cm-intact', 'cm-alerte', 'cm-brisee', 'cm-mal-vus', 'cm-noye')).toEqual(attendus);
    dormir();
    expect(p.dialogue()).toBe('cm-dehors-on-crie');
  });
});

describe('Gele et son hôte (AU2 05 l.64 à l.163)', () => {
  it('la confiance de Gele, le mensonge de Leidtragende, et une barque', () => {
    leColis();
    trouverGele();
    p.parler('cm-gele');
    p.suivre('colis', 'peur', 'douceur', 'fin');
    leBateau();
    p.suivre('qui', 'retour', 'gele', 'retour', 'sortir');
    expect(scene()).toBe('cm-ville');
    p.parler('cm-gele');
    p.suivre('mensonge', 'fin');
    expect(drapeaux('cm-confiee', 'cm-mensonge', 'cm-barque', 'cm-chapelle-connue')).toHaveLength(4);
  });

  it('des frais de port : elle paie, et n’avertit personne', () => {
    leColis();
    trouverGele();
    p.parler('cm-gele');
    p.suivre('colis', 'vendre', 'couronnes', 'fin');
    expect(drapeaux('cm-chantage', 'cm-parti', 'cm-intact', 'cm-chapelle-connue')).toEqual(['cm-chantage', 'cm-parti', 'cm-intact']);
  });

  it('l’épée tirée sous le pont : Rojas recule, Leidtragende s’en va, et laisse ses affaires', () => {
    leColis();
    trouverGele();
    leBateau();
    p.suivre('armes', 'nom', 'combattre');
    mettreEnMauvaisePosture('cm-rojas-a-bord');
    p.repondre('fin');
    expect(drapeaux('cm-rule-parti', 'cm-rojas-vaincu', 'cm-rojas-nomme')).toEqual(['cm-rule-parti', 'cm-rojas-nomme']);
    toucher('cm-table-de-travail');
    p.suivre('titre', 'bruler');
    toucher('cm-couchette');
    p.suivre('prendre', 'bocaux', 'main');
    expect(drapeaux('cm-liber', 'cm-sacoches', 'cm-onyx')).toHaveLength(3);
  });
});

describe('la nuit (AU2 05 l.95 à l.107, l.165 à l.251)', () => {
  it('Hugo prévenu : la veillée, l’ordre mal dit, Leidtragende arrêté, Gele gardée', () => {
    leColis('taverne', 'presser', 'sceaux');
    trouverGele();
    p.parler('cm-gele');
    p.suivre('colis', 'donner', 'fin');
    lePont();
    p.aller(18, 21);
    p.parler('cm-hugo');
    p.suivre('cranes', 'retour', 'prevenir', 'partir', 'sangles', 'attendre', 'ouvrir');
    expect(presents()).toHaveLength(11);
    p.vaincre();
    p.suivre('rojas', 'cote', 'combattre');
    expect(presents()).toEqual(['cm-garde-dedans-1', 'cm-garde-dedans-2', 'cm-garde-dedans-3', 'cm-hugo-arme', 'cm-rule-au-rituel']);
    p.vaincre();
    p.suivre('rojas', 'hugo', 'moitie');
    leMatin('heros');
    toucher('cm-passerelle');
    p.suivre('gele', 'taire');
    p.aller(6, 9);
    toucher('cm-table-de-travail');
    p.suivre('titre', 'eau');
    toucher('cm-echelle');
    p.repondre('monter');
    boire();
    expect(fins()).toEqual(['cm-fin-arrete']);
    expect(drapeaux('cm-gele-sauve', 'cm-galleran-leve', 'cm-mort')).toEqual(['cm-gele-sauve', 'cm-mort']);
  });

  it('la boîte brisée : Rojas, le mot de Gele, les pendus, et le champion levé au quatrième round', () => {
    leColis();
    toucher('cm-table-alcove');
    p.suivre('ficelles', 'briser', 'urne', 'ranger');
    dormir();
    p.suivre('parler', 'nom', 'refuser');
    mettreEnMauvaisePosture('cm-rojas');
    p.repondre('fin');
    expect(p.dialogue()).toBe('cm-le-mot');
    p.repondre('fin');
    dormir();
    traverser('charger', 'defendre');
    lePont();
    p.aller(18, 13);
    p.repondre('combattre');
    p.vaincre();
    p.repondre('combattre');
    expect(presents()).toContain('cm-rojas-au-rituel');
    expect(presents()).not.toContain('cm-galleran');
    passer(4);
    expect(presents()).toContain('cm-galleran');
    mettreEnMauvaisePosture('cm-rule-au-rituel');
    p.suivre('hugo', 'toit');
    leMatin('heros');
    boire();
    expect(fins()).toEqual(['cm-fin-chasse']);
  });

  it('la boîte rendue intacte : la porte de côté, le champion déjà debout, et le bûcher pour Gele', () => {
    leColis();
    dormir();
    p.repondre('dormir', 99);
    dormir();
    p.suivre('parler', 'donner', 'fin');
    expect(drapeaux('cm-reves', 'cm-intact')).toHaveLength(2);
    dormir();
    traverser('soldats', 'laisser');
    lePont();
    p.aller(18, 13);
    p.repondre('cote');
    p.repondre('combattre');
    expect(presents()).toContain('cm-galleran');
    p.vaincre();
    p.suivre('hugo', 'moitie');
    leMatin('heros');
    boire();
    expect(fins()).toEqual(['cm-fin-arrete']);
  });

  it('le banc contre la porte : au matin, il manque un bateau', () => {
    leColis();
    p.parler('cm-brocanteuse');
    p.repondre('vendre');
    dormir();
    p.suivre('rester', 'attendre');
    expect(fins()).toEqual(['cm-fin-perdue']);
  });
});
