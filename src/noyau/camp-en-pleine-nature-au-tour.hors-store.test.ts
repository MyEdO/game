/**
 * CE QUE LE CAMP LAISSE, HORS DES ROUTES, AU TOUR DE CAMPAGNE (MyEdO/game#8014) : la compagnie qu'un joueur tient cuisine, mange cru,
 * piège, tient son journal et passe un jour de repos comme le groupe. DSLF 117 l.13 ; DSLF 118 l.55 ; DSLF 119 l.7-55
 */
import { poserLesBlessures } from '../engine/characteristics';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { prixListeDeLObjet, unitesDeLObjet } from '../engine/items/inventaire';
import { estRationCrue } from '../engine/provisions';
import type { SkillInstance } from '../engine/types';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { garanti } from '../lib/garanti';
import { XY, poserLaBibliothequeDuTour } from '../tourDeCampagneAuBanc.testkit';
import { A_L_EAU, CARTO, RIEN, enMarche, jouerLeTour, membres, trajet, type Compagnie, type Jouee } from '../pleineNatureAuTour.testkit';

poserLaBibliothequeDuTour();
beforeEach(() => { setDesFixes(true); onTestFinished(resetDesFixes); });

const [CUISINER, PIEGER, JOURNAL, CHASSER, CAMPER, RECUPERER] = ['cuisiner', 'pieger-en-pleine-nature', 'tenir-un-journal', 'chasser-en-pleine-nature', 'camper-en-pleine-nature', 'recuperer-en-pleine-nature'];
const catalogue = (c: Compagnie) => c.r.partie.etat().catalogue;
/** Les rations de la compagnie : crues, puis sûres. */
const rations = (c: Compagnie): [number, number] => {
  const toutes = membres(c).flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'ration');
  const crues = (cru: boolean) => toutes.filter((i) => estRationCrue(i, catalogue(c)) === cru).reduce((n, i) => n + unitesDeLObjet(i), 0);
  return [crues(true), crues(false)];
};
/** Les Tests de contraction que la compagnie a joués : la maladie, puis qui s'y expose. */
const expositions = (c: Compagnie) => c.jouees.flatMap((j) => (j.kind === 'contagion' ? [[j.meta.diseaseName, j.participants]] : j.kind === 'maladieDeFinDeCombat' ? [[j.meta.disease, j.participants]] : []));
/** Les États Empoisonné reçus, un par un. */
const empoisonnes = (c: Compagnie) => c.r.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'empoisonne' && (e.fait.valeur ?? 0) > 0 ? [e.fait.valeur] : []));
const offertes = (jouees: Jouee[], heros: string) => garanti(jouees.find((j) => j.id.startsWith(`activite-camp-${heros}`)), heros, 'choix du camp').options ?? [];
/** La seule rangée `rangee` de la table de la cuisine, dont le dé tombe d'office au tour. */
function seuleRangee(rangee: string): void {
  const avant = bibliothequeDeLHote();
  onTestFinished(() => { remplacerLaBibliotheque(avant); });
  const tables = avant['tables.json'] as readonly { id: string; entries: readonly { id: string }[] }[];
  remplacerLaBibliotheque({ ...avant, 'tables.json': tables.map((t) => (t.id === 'echecs-critiques-en-cuisine' ? { ...t, entries: t.entries.filter((e) => e.id === rangee).map((e) => ({ ...e, min: 1, max: 10 })) } : t)) });
}
/** Gb pêche 6 rations crues, puis prend le soir l'Activité `soir`, au dé `de`, tout autre Test à 90 ; `robustes`, nul poison ne les abat ; Ga et Gb ont chacun trois rations sûres, ou n'ont rien d'autre (`vivres`). */
const pecherPuis = (soir: string, de = 10, vivres = false, robustes = false) => {
  const c = enMarche(['naviguer', CHASSER], { objets: [{ trappingId: 'canne-a-peche' }], vivres, ecoute: true, ...(robustes ? { avancees: [{ id: 'resistance', characteristic: 'endurance', advances: 70 } as SkillInstance] } : {}) });
  jouerLeTour(c, { ga: 10, gb: 1 }, { camp: { ga: 'renoncer', gb: soir }, auCamp: { gb: de }, d100: 90 });
  return c;
};

describe('la compagnie du tour cuisine, DSLF 119 l.7-21', () => {
  it.each([
    ['cuit, le repas du soir est sans risque', CUISINER, false, [0, 4], []], ['mangé cru, il expose chacun à la Courante galopante', 'renoncer', false, [4, 0], [['courante-galopante', ['ga', 'gb']]]],
    ['le sec se mange d’abord', 'renoncer', true, [6, 4], []],
  ] as const)('%s', (_, soir, vivres, reste, tests) => {
    const c = pecherPuis(soir, 10, vivres);
    expect([rations(c), expositions(c)]).toEqual([reste, tests]);
  });

  it('manqué, une ration perdue par DR négatif, les crues d’abord', () => {
    expect(rations(pecherPuis(CUISINER, 65, true))).toEqual([3, 4]);
  });

  it.each([
    ['cuisine-gate', 44, [0, 4], [], [], undefined], ['cuisine-brule', 44, [0, 4], [], [], true], ['cuisine-intoxication', 44, [5, 4], [], [1, 1], undefined],
    ['cuisine-flux-sanglant', 99, [0, 4], ['flux-sanglant'], [], undefined], ['cuisine-courante-galopante', 99, [0, 4], ['courante-galopante'], [], undefined],
  ] as const)('à la Maladresse, %s', (rangee, de, reste, maux, poison, fumee) => {
    seuleRangee(rangee);
    const c = pecherPuis(CUISINER, de, true, poison.length > 0);
    expect([rations(c), expositions(c).map(([maladie]) => maladie), empoisonnes(c), trajet(c).evenementDu]).toEqual([reste, maux, poison, fumee]);
  });

  it('à la Maladresse, un repas infect gaspille une ration de qui manque son Test', () => {
    seuleRangee('cuisine-infect');
    const c = pecherPuis(CUISINER, 99, true);
    const testes = c.jouees.filter((j) => j.kind === 'testDeChacun');
    const manques = c.r.partie.etat().journal.filter((e) => e.sorte === 'jet' && !e.reussi).length;
    expect([testes.map((j) => j.participants), rations(c)]).toEqual([[['ga', 'gb']], [0, 4 - manques]]);
  });
});

describe('elle piège, DSLF 119 l.45-49', () => {
  const PIEGEAGE = [{ id: 'piegeage', characteristic: 'dexterite', advances: 10 } as SkillInstance];
  it.each([['réussi', 10, 3, false], ['critique, le double', 11, 6, false], ['manqué', 65, 0, false], ['à la Maladresse, un prédateur vient', 99, 0, true]] as const)('%s', (_, de, prises, bete) => {
    const c = enMarche(['naviguer', A_L_EAU], { objets: [{ trappingId: 'piege-a-animaux' }], avancees: PIEGEAGE });
    jouerLeTour(c, {}, { camp: { ga: 'renoncer', gb: PIEGER }, auCamp: { gb: de } });
    expect([rations(c)[0], c.r.partie.etat().journal.some((e) => JSON.stringify(e).includes('"chasse-'))]).toEqual([prises, bete]);
  });
});

describe('elle tient un journal, DSLF 119 l.23-27', () => {
  it.each([['bien écrit', 1, 144, ['raffine']], ['manqué', 90, 72, ['bacle']]] as const)('%s, un seul Test par trajet, rendu à la dernière Étape', (_, de, prix, qualites) => {
    const c = enMarche(['naviguer', A_L_EAU], { talents: ['lire-ecrire'], km: 64 });
    const journal = () => membres(c).flatMap((h) => h.items ?? []).find((i) => i.trappingId === 'journal');
    const premier = jouerLeTour(c, { ga: 20 }, { camp: { ga: 'renoncer', gb: JOURNAL }, auCamp: { gb: de } });
    expect([offertes(premier, 'gb').includes(JOURNAL), journal(), trajet(c).auteurs]).toEqual([true, undefined, { [JOURNAL]: 'gb' }]);
    const second = jouerLeTour(c, { ga: 20 }, { camp: RIEN });
    expect(second.flatMap((j) => j.options ?? [])).not.toContain(JOURNAL);
    const ecrit = garanti(journal(), 'journal', 'journal du trajet');
    expect([ecrit.spec, prixListeDeLObjet(ecrit, undefined, catalogue(c)), ecrit.qualities.map((q) => q.id)]).toEqual([XY, prix, qualites]);
  });
});

describe('sa nuit au camp et son jour de repos, DSLF 118 l.55 ; DSLF 119 l.33-41', () => {
  it('nul second Test du camp après une Activité, il demeure hors d’un tel trajet', () => {
    const camps = [true, false].map((actif) => {
      const c = enMarche(['naviguer', A_L_EAU], { actif });
      jouerLeTour(c, {}, { camp: { ga: 'renoncer', gb: CAMPER } });
      jouerLeTour(c, {}, { camp: RIEN });
      return c.r.partie.etat().journal.some((e) => JSON.stringify(e).includes('"libelle":"Camp"'));
    });
    expect(camps).toEqual([false, true]);
  });

  it.each([[10, 'intermediaire'], [11, 'accessible'], [65, 'complexe']] as const)('la seconde nuit au camp, monté à %i, garde sa Difficulté', (de, difficulte) => {
    const c = enMarche(['naviguer', A_L_EAU]);
    jouerLeTour(c, {}, { camp: { ga: RECUPERER, gb: 'renoncer' } });
    for (const h of membres(c)) poserLesBlessures(h, { ...h.wounds, current: h.wounds.current - 6 });
    const nuit = jouerLeTour(c, {}, { camp: { ga: 'renoncer', gb: CAMPER }, auCamp: { gb: de } }).filter((j) => j.kind === 'recuperation');
    expect(nuit.flatMap((j) => j.difficultes)).toEqual([difficulte, difficulte]);
  });

  it('la carte de la veille guide encore l’Étape qui suit un jour de repos, elle seule', () => {
    const carte = (camp: Record<string, string>, enRoute: number) => {
      const c = enMarche(['naviguer', CARTO]);
      jouerLeTour(c, { ga: 10, gb: enRoute }, { camp });
      return [2, 3].map(() => { jouerLeTour(c, { ga: 10, gb: 65 }, { camp: RIEN }); return trajet(c).stage!.results.find((x) => x.activityId === 'naviguer')!.sl; });
    };
    const repos = { ga: 'renoncer', gb: RECUPERER };
    const [avec, sans] = [carte(repos, 1), carte(repos, 65)];
    expect(avec.map((dr, i) => dr - sans[i])).toEqual([1, 0]);
  });
});
