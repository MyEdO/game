/** La semaine 0 de chaque bande et les niveaux de sa partie, hors de toute page : la troupe prêtée devant ses rôdeurs, qui en revient parmi
 *  les recrues, et ce que chaque niveau change. MyEdO/game#5215 */
import { afterEach, describe, expect, it } from 'vitest';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import {
  bourseDeLaCompagnie, campOf, candidatsOfferts, casesDuDeploiement, chebyshev, chefDeBande, combattantEnVue, combattantsAPlacer, effectifDeLaCompagnie, lieutenantsDe, ordresDuSiege, placeDuHeros, startOf, toBrass,
  type Combatant,
} from '../../../src/noyau';
import { enRepit } from '../../../src/noyau/tourDeCampagne/presence';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { garanti } from '../../../src/lib/garanti';
import { jusquAuBout } from '../../../src/lib/jusquAuBout';
import { bilanDeLaSemaine, semaineNeuve } from '../../../src/hote/bilanDeLaSemaine';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Jeu } from '../../../src/hote/elements';
import { reglagesDuJeu } from '../../../src/hote/jeuDeCampagne';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur, type LancementDePartie } from '../../../src/hote/joueurDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { PROFILS, REGLAGES } from '../contenu';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { JEU, partie } from '../partie';

const GUIDE = partie.guide!;
const { pretes: PRETES, ecart: ECART } = REGLAGES.semaineZero;
const ouvertes: ReturnType<typeof ouvrirLaPartieJoueur>[] = [];
afterEach(() => { for (const j of ouvertes.splice(0)) j.o.partie.fermer(); });
const ouvrir = (campagne: typeof partie, lancement: LancementDePartie) => {
  const joueur = ouvrirLaPartieJoueur(campagne, lancement);
  ouvertes.push(joueur);
  return { joueur, etat: () => joueur.o.partie.etat() };
};
/** La semaine 0 de la bande `faction`, sa troupe prêtée. */
function semaineZero(faction: Bande) {
  const { partie: campagne, troupe } = GUIDE.prologue(faction);
  const { joueur, etat } = ouvrir(campagne, { graine: 1, factions: [faction] });
  const restes = joueur.preter(troupe);
  joueur.commencer(() => {});
  return { joueur, etat, restes };
}
/** La vraie partie de la bande `faction` au `lancement`, son premier chef prêt engagé. */
function fondee(faction: Bande, lancement: { niveau?: string; pretes?: ReturnType<ReturnType<typeof semaineZero>['restes']> } = {}) {
  const { joueur, etat } = ouvrir(partie, { graine: 1, factions: [faction], ...lancement });
  const jouer = (jeu: Jeu) => {
    const poser = (coup: ReturnType<typeof jouerLeJeu>) => expect(coup.resultats.flatMap((r) => r.refus ?? [])).toEqual([]);
    poser(jouerLeJeu(joueur.o, jeu, null));
    joueur.suivre(jeu, null, poser);
  };
  const pret = garanti(joueur.fondation()['fondation.chefs'].find((e) => joueur.chef(e.id)), faction, 'chef prêt');
  jouer((pret.elements.find((e) => e.type === 'bouton') as Bouton).jeu);
  return { joueur, etat, jouer };
}

describe('la semaine 0 (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it.each(IDS_DES_BANDES)('%s : trois hommes prêtés, seuls au monde avec deux rôdeurs sans bande, à la semaine 0', (faction) => {
    const { etat } = semaineZero(faction);
    const s = etat(), autres = s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && effectifDeLaCompagnie(s, c.id).length);
    expect([s.party.length, s.tourDeCampagne!.numero, s.worldMap!.places.length]).toEqual([PRETES, 0, 2]);
    expect(autres.map((c) => [effectifDeLaCompagnie(s, c.id).length, IDS_DES_BANDES.some((id) => id === c.faction)])).toEqual([[2, false]]);
    expect(s.party.filter((h) => h.dead)).toEqual([]);
  });

  it('un prêté qui en revient se présente lui-même, sans prime ; le mort n’est plus candidat', () => {
    const faction = 'bande-de-mordheim', { restes, etat } = semaineZero(faction);
    const [mort, ...vifs] = etat().party;
    mort.dead = true;
    Object.assign(vifs[0], { xp: 25, xpGagnes: 300, charAdvances: { ...vifs[0].charAdvances, force: 15 }, wounds: { ...vifs[0].wounds, current: 1 } });
    const pretes = restes();
    expect(pretes.map((p) => p.engagement === null)).toEqual([true, false, false]);
    const sans = fondee(faction), avec = fondee(faction, { pretes });
    const candidats = ({ etat: lu }: typeof sans) => candidatsOfferts(lu()).map((o) => garanti(placeDuHeros(lu(), o.id), o.id, 'candidat').heros);
    const servis = candidats(avec).filter((h) => h.gages);
    expect(servis.map((h) => h.label).sort()).toEqual(vifs.map((h) => h.label).sort());
    const { wounds, ...revenu } = garanti(servis.find((h) => h.label === vifs[0].label), vifs[0].label, 'prêté revenu');
    expect([revenu.xp, revenu.xpGagnes, revenu.charAdvances!.force, wounds.current], 'ce qu’il a appris lui reste, reposé').toEqual([25, 300, 15, wounds.max]);
    expect(candidats(avec).filter((h) => !h.gages).length, 'le mort ne laisse personne').toBe(candidats(sans).length);
    // Sa semaine seule se paie : la même recrue inconnue en demande davantage.
    const prix = (p: typeof sans, h: Combatant) => {
      const avant = toBrass(bourseDeLaCompagnie(p.etat(), p.etat().compagnieDuGroupe));
      p.jouer(garanti(candidatsOfferts(p.etat()).find((o) => o.id === h.id), h.label, 'offre').engagement);
      return avant - toBrass(bourseDeLaCompagnie(p.etat(), p.etat().compagnieDuGroupe));
    };
    const [servi] = servis, inconnu = garanti(candidats(sans).find((h) => h.career === servi.career), servi.label, 'recrue du même métier');
    expect(prix(avec, servi)).toBeLessThan(prix(sans, inconnu));
  });

  it('la mort d’un prêté ne verse aux comptes la bourse d’aucun des autres', () => {
    const s = semaineZero('bande-de-mordheim').etat(), { depart } = semaineNeuve(s);
    const comptes = bilanDeLaSemaine({ ...s, party: s.party.map((h, i) => (i ? h : { ...h, dead: true })) }, { entrees: [], depart }).comptes;
    expect([toBrass(comptes.reste), comptes.lignes]).toEqual([depart, []]);
  });

  it('Hedda conseille l’Aventure à qui rentre au complet, la Découverte à qui perd un homme ou le quartier', () => {
    const conseil = (pris: boolean, morts: number) => GUIDE.conseiller({ pris, morts }).niveau;
    expect([conseil(true, 0), conseil(true, 1), conseil(false, 0), conseil(false, PRETES)]).toEqual(['aventure', 'decouverte', 'decouverte', 'decouverte']);
    expect(GUIDE.conseiller({ pris: false, morts: PRETES }).dit).toContain('Personne');
    expect(GUIDE.conseiller(null).niveau).toBe('aventure');
  });
});

describe('le premier combat de la semaine 0 (MyEdO/game#5215)', () => {
  sousLaCadence('manuel');

  it.each(IDS_DES_BANDES)('%s : les deux forçats partent à l’écart des réglages, en vue, hors du contact où que le joueur place les siens', (faction) => {
    const { joueur, etat } = semaineZero(faction);
    const { compagnie, offre } = ordresDuSiege(etat(), 0)[0], sortie = garanti(offre.find((x) => x.verbe === 'sortir'), faction, 'sortie au quartier');
    jouerLeJeu(joueur.o, { type: 'ordonner', args: [compagnie, sortie] }, null);
    jusquAuBout(joueur.tourSuivant(null));
    joueur.sansDecision(null);
    const affaire = joueur.affaire(null);
    if (!affaire || !('joueurs' in affaire)) throw new Error(`${faction} : aucune rencontre au quartier`);
    const { derivee } = affaire;
    ouvertes.push({ ...joueur, o: derivee });
    jouerLesGestesAttendus(derivee, [], { choisir: choisirSansJoueur }, (s) => (s.pendingRoundStart ? true : null));
    const s = derivee.partie.etat(), scene = s.scene!;
    const forcats = s.battle!.combatants.filter((c) => campOf(c) === 'ennemis');
    expect(chebyshev(startOf(scene)!, scene.entryPoints!.adverse)).toBe(ECART);
    expect(forcats.map((c) => combattantEnVue(s, c))).toEqual([true, true]);
    const places = combattantsAPlacer(s).flatMap((id) => casesDuDeploiement(s, id));
    expect(places).not.toEqual([]);
    expect(Math.min(...places.flatMap((p) => forcats.map((c) => chebyshev(p, c.pos!))))).toBeGreaterThanOrEqual(4);
  });
});

describe('les réglages du jeu (`reglages.json`, MyEdO/game#5215)', () => {
  it.each([
    ['un conseil vers un niveau absent', { guide: { ...REGLAGES.guide, conseils: { ...REGLAGES.guide.conseils, passee: { niveau: 'facile', dit: '…' } } } }, 'facile'],
    ['une semaine 0 au scénario absent', { semaineZero: { ...REGLAGES.semaineZero, scenario: 'joute' } }, 'joute'],
    ['un objet de scénario absent du catalogue', { tour: { ...REGLAGES.tour, scenarios: [{ ...REGLAGES.tour.scenarios![0], objets: { objet: 'graal', ou: 'sol', count: [1, 1] } }] } }, 'graal'],
  ] as const)('refusent %s, en le nommant', (_, change, nomme) => {
    expect(() => reglagesDuJeu({ ...REGLAGES, ...change }, 'reglages.json', COMPOSITION)).toThrow(nomme);
  });
});

describe('les niveaux de difficulté (MyEdO/game#5215)', () => {
  sousLaCadence('auto');
  const fondees = new Map<string, ReturnType<ReturnType<typeof fondee>['etat']>>();
  /** L'état de la même bande fondée au `niveau`, ouverte une fois pour tous les essais qui le lisent. */
  const fondeeAu = (niveau: string) => fondees.get(niveau) ?? fondees.set(niveau, fondee('bande-de-mordheim', { niveau }).etat()).get(niveau)!;

  it('ceux que Hedda offre sont ceux du jeu ; la Découverte tait l’élite des rivaux, la Cité maudite les grossit et réduit la bourse', () => {
    expect(GUIDE.niveaux.map((n) => n.id)).toEqual(Object.keys(JEU.niveaux!));
    const effectifs = (niveau: string) => IDS_DES_BANDES.map((id) => fondeeAu(niveau).profilsDeCompagnie[id].recrues.length);
    const [facile, normal, dur] = GUIDE.niveaux.map((n) => effectifs(n.id));
    expect(normal).toEqual(IDS_DES_BANDES.map((id) => PROFILS[id].recrues.length));
    expect(IDS_DES_BANDES.filter((_, i) => !(facile[i] < normal[i] && normal[i] <= dur[i]))).toEqual([]);
    expect(dur.reduce((a, b) => a + b)).toBeGreaterThan(normal.reduce((a, b) => a + b));
    const bourse = (niveau: string) => { const s = fondeeAu(niveau); return toBrass(bourseDeLaCompagnie(s, s.compagnieDuGroupe)) / toBrass({ gold: 1, silver: 0, brass: 0 }); };
    const resteDuChef = GUIDE.niveaux.map((n, i) => bourse(n.id) - [100, 100, 75][i]);
    expect(resteDuChef.filter((r) => r < 0 || r >= 2)).toEqual([]);
  });

  it('à la Découverte, un gradé garde un Point de Destin, un homme de main non ; la partie rouverte tient son niveau, ou celui qu’on lui donne', () => {
    const { joueur, etat, jouer } = fondee('bande-de-mordheim', { niveau: 'decouverte' });
    for (const metier of ['champion-mercenaire', 'champion-mercenaire', 'homme-d-armes']) jouer(candidatsOfferts(etat()).find((c) => idDuMetier(placeDuHeros(etat(), c.id)!.heros, etat().catalogue) === metier)!.engagement);
    const ruiner = (p: typeof joueur.o.partie) => changer(p, ({ party }) => ({ party: party.map((h) => ({ ...h, fate: 0 })) }));
    const destins = (s: ReturnType<typeof etat>) => {
      const grades = [chefDeBande(s, s.compagnieDuGroupe)!, ...lieutenantsDe(s, s.compagnieDuGroupe)].map((h) => h.id);
      return s.party.map((h) => [grades.includes(h.id), h.fate ?? 0]);
    };
    ruiner(joueur.o.partie);
    expect(destins(etat())).toEqual([[true, 1], [true, 1], [true, 1], [false, 0]]);
    const reprise = partie.sauver(joueur.o, '2026-01-01T00:00:00.000Z');
    const reglage = (lancement: LancementDePartie) => ouvrir(partie, lancement).etat().reglageDuTour!;
    expect(reglage({ reprise }).lieutenants?.destin).toBe(1);
    expect(reglage({ reprise, niveau: 'aventure' }).lieutenants).toEqual(REGLAGES.tour.lieutenants);
  });

  it('à la Découverte, le lieu où se tient la bande est en répit trois semaines ; à l’Aventure, deux ; à la Cité maudite, jamais', () => {
    /** Le lieu où se tient la bande est-il en répit à chacune des semaines `numeros` du `niveau` ? */
    const enPaix = (niveau: string, ...numeros: number[]) => {
      const s = fondeeAu(niveau), { lieu } = s.compagnies.find((c) => c.id === s.compagnieDuGroupe)!.position!;
      return numeros.map((numero) => enRepit({ ...s, tourDeCampagne: { ...s.tourDeCampagne!, numero } }, lieu));
    };
    expect([enPaix('decouverte', 1, 3, 4), enPaix('aventure', 2, 3), enPaix('cite-maudite', 1)]).toEqual([[true, true, false], [true, false], [false]]);
  });
});
