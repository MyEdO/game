/**
 * LA SOLDE ET LA PART DES HOMMES DE MAIN (règle `solde-des-hommes-de-main`, MyEdO/game#7875) : la bourse d'un membre à gages n'est débitée
 * que par lui, un gain donne une demi-part à un homme de main, et le joueur n'équipe pas un homme de main. Banc du plan. CRB 101 l.17, l.22
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { applyOps } from '../engine/ops';
import { coutDUnJour } from '../engine/trainDeVie';
import type { ItemInstance } from '../engine/types';
import { offresDeLActif } from './verbesDeLaBarre';
import { mouvementDeLaBourseDuGroupe, partagerLeGain, partyMoneyTotal, payFromGroup, payerUnHerosDeLaCompagnie, refusDuMontant } from './bourseFlow';
import { SOURCE_DE_TEST } from './bourse.testkit';
import { toucherLaRancon } from './captifs';
import { jouerPourLIA } from './piloteDeCascade';
import { reglageDuChoixDeFenetre, refusDuChoixNomme } from './choixDeFenetre';
import { isFreePayChoice } from '../engine/crewMorale';
import { livrerLeButin } from './effets/butin';
import { solderLesObjectifs } from './effets/effets';
import { rejoindreLaCompagnie } from './compagnieRejointe';
import { effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { sEquiperDeSaBourse } from './delegationDuPlan';
import { ARTICLE, DECLARES, ECHOPPE, ouvrirLeBancDuPlan, type BancDuPlan } from './delegationDuPlan.testkit';
import type { BattleState } from './etatDeBataille';
import type { EtatDeJeu } from './etat';
import { coutDeLaSemaine, reglerLesGages } from './gages';
import { gestesDeLObjet } from './gestesDeLObjet';
import { capturer } from './justiceFlow';
import { estHommeDeMain, receveursDuButin, tientSaBourse } from './lieutenants';
import { objetsAReparer } from './inspectionDeLEtal';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { ecrireActeur } from './monde/combatants';
import { planDe } from './monde/planDuNiveau';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { crochetDuSol, deposerAuSol } from './objetsAuSol';
import { refusDeSupprimerSet } from './progressionDuHeros';
import { planEnVue } from './planEnVue';
import { primeEnVue } from './prime';
import { acheverLeRachat } from './prisonniers';
import { noteDAubergeCouverte, ouvrirLeRepos } from './ouvertureDuRepos';
import { restCost } from './chambresDuRepos';
import { choixDePaieOuverts } from './conseilDeBord';
import { REGLAGE } from './tourDeCampagne.testkit';
import { devisDeTroc } from './troc';

const { composition } = catalogueDuProcessus();
const [MARCHAND] = DECLARES['merchants.json'];
const ETAL = { ...DECLARES, 'merchants.json': [{ ...MARCHAND, categorie: { categories: ['trapping', 'melee'] }, curated: [ARTICLE, 'dague'] }] };
const SOUS_LA_REGLE = catalogueAvec(ETAL as never, { ...composition, regles: { ...composition.regles, 'solde-des-hommes-de-main': true } });
const SANS_LA_REGLE = catalogueAvec(ETAL as never);
const RANGS = { ...REGLAGE, lieutenants: { max: 5, niveau: 2 } } as EtatDeJeu['reglageDuTour'];

/** Le chef `a1`, et à ses gages son lieutenant `a2`, ses hommes de main `a3` et `a4`, au Bourg où l'échoppe vend l'article du plan ; chacun `sous` sous. */
function bande(sous = 1000, catalogue = SOUS_LA_REGLE): BancDuPlan {
  const lu = ouvrirLeBancDuPlan(0, false, false, catalogue);
  const { getState: g, setState } = lu.banc;
  setState({ tailleDuGroupe: 10, reglageDuTour: RANGS } as never);
  for (const id of ['a2', 'a3', 'a4']) g().recruterLeHeros(engage(id), undefined, { aGages: true });
  setState((s) => ecrireActeur(s, ['a2'], (h) => ({ ...h, careerLevel: 2 })));
  g().designerLeLieutenant('a2');
  const { planDeCarriere } = lu.heros('a1');
  setState((s) => ecrireActeur(s, ['a1', 'a2', 'a3', 'a4'], (h) => withBourseMoney({ ...h, career: 'soldat', careerLevel: 1, planDeCarriere }, fromBrass(sous), idsDeTest)));
  for (const id of ['a3', 'a4']) g().affecterAuPatron(id, 'a1');
  return lu;
}
const TOUS = ['a1', 'a2', 'a3', 'a4'];
/** Le membre `id` au rang où il se nomme (`RANGS`), et nommé. */
function nommer(lu: BancDuPlan, id: string): void {
  lu.banc.setState((s) => ecrireActeur(s, [id], (h) => ({ ...h, careerLevel: 2 })));
  lu.banc.getState().designerLeLieutenant(id);
}
const bourses = (lu: BancDuPlan) => TOUS.map(lu.bourse);
const donner = (lu: BancDuPlan, id: string, trapping: string): ItemInstance => {
  const objet = itemFromTrappingById(trapping, idsDeTest, undefined, undefined, lu.banc.getState().catalogue)!;
  lu.banc.setState((s) => ecrireActeur(s, [id], (h) => ({ ...h, items: [...h.items ?? [], objet] })));
  return objet;
};
const sEquiper = (lu: BancDuPlan, id: string) => jouerPourLIA(lu.banc.getState, id, (actions) => sEquiperDeSaBourse(actions, lu.banc.getState, id));
const semaine = (lu: BancDuPlan, id: string) => coutDUnJour(lu.heros(id), SOUS_LA_REGLE) * joursParSemaine(SOUS_LA_REGLE);
/** Le groupe achète `article` à l'échoppe, au pot, et laisse la répartition proposée. */
function acheter(lu: BancDuPlan, article: string): void {
  const { getState: g } = lu.banc;
  g().ouvrirLaBoutique(ECHOPPE);
  g().fenetreChoisir('marchand', 'ajouterAuPanier', article);
  g().fenetreChoisir('marchand', 'payer', true);
}
const possede = (lu: BancDuPlan, id: string, trapping: string) => lu.heros(id).items!.some((i) => i.trappingId === trapping);
const refus = (lu: BancDuPlan) => lu.banc.getState().refus?.raison ?? lu.banc.getState().refus;

describe('la bourse d’un homme de main (MyEdO/game#7875)', () => {
  it('les gages en décident, lieutenant compris ; aucun sans la règle, ni mort', () => {
    const lu = bande();
    const tient = () => TOUS.map((id) => tientSaBourse(lu.banc.getState(), lu.heros(id)));
    expect(tient()).toEqual([false, true, true, true]);
    lu.banc.setState((s) => ecrireActeur(s, ['a4'], (h) => ({ ...h, dead: true })));
    expect(tient()).toEqual([false, true, true, false]);
    const sans = bande(1000, SANS_LA_REGLE);
    expect(TOUS.map((id) => tientSaBourse(sans.banc.getState(), sans.heros(id)))).toEqual([false, false, false, false]);
  });

  it('la dépense commune ne la débite pas, et se refuse au-delà de la bourse du chef', () => {
    const lu = bande();
    const { getState, setState } = lu.banc;
    expect(toBrass(partyMoneyTotal(getState))).toBe(1000);
    expect(payFromGroup(getState, setState, fromBrass(1001), { motif: 'passage', source: SOURCE_DE_TEST })).toBeNull();
    payFromGroup(getState, setState, fromBrass(700), { motif: 'passage', source: SOURCE_DE_TEST });
    expect(bourses(lu)).toEqual([300, 1000, 1000, 1000]);
    const sans = bande(1000, SANS_LA_REGLE);
    expect(toBrass(partyMoneyTotal(sans.banc.getState))).toBe(4000);
  });

  it('sa solde sort du pot et y reste sortie, celle d’un lieutenant aussi', () => {
    const lu = bande();
    const { getState, setState } = lu.banc;
    for (const id of ['a2', 'a3']) payerUnHerosDeLaCompagnie(getState, setState, getState().compagnieDuGroupe, id, fromBrass(300), { motif: 'gages', source: SOURCE_DE_TEST });
    expect([bourses(lu), toBrass(partyMoneyTotal(getState))]).toEqual([[400, 1300, 1300, 1000], 400]);
  });

  it('sans la règle, la solde d’un membre à gages sort de la bourse de qui l’emploie ; les autres gens à gages ne couvrent que ce qui y manque', () => {
    const lu = bande(1000, SANS_LA_REGLE);
    const { getState, setState } = lu.banc;
    const payer = (id: string, sous: number) => payerUnHerosDeLaCompagnie(getState, setState, getState().compagnieDuGroupe, id, fromBrass(sous), { motif: 'gages', source: SOURCE_DE_TEST });
    payer('a2', 300);
    expect(bourses(lu)).toEqual([700, 1300, 1000, 1000]);
    payer('a3', 900);
    expect(bourses(lu)).toEqual([0, 1100, 1900, 1000]);
  });

  it('un gain met au pot la part du chef et celle du lieutenant, et donne une demi-part à l’homme ; sans la règle, une part', () => {
    const lu = bande(0);
    mouvementDeLaBourseDuGroupe(lu.banc.getState, lu.banc.setState, 601, SOURCE_DE_TEST);
    expect(bourses(lu)).toEqual([401, 0, 100, 100]);
    const sans = bande(0, SANS_LA_REGLE);
    mouvementDeLaBourseDuGroupe(sans.banc.getState, sans.banc.setState, 600, SOURCE_DE_TEST);
    expect(bourses(sans)).toEqual([150, 150, 150, 150]);
  });

  it('ce qu’un membre a touché pour la bande se partage, qui que ce soit', () => {
    for (const id of ['a1', 'a2', 'a3']) {
      const lu = bande(100);
      lu.banc.setState((s) => ecrireActeur(s, [id], (h) => withBourseMoney(h, fromBrass(700), idsDeTest)));
      partagerLeGain(lu.banc.getState, lu.banc.setState, id, 100);
      expect(bourses(lu)).toEqual([500, 100, 200, 200]);
    }
  });

  it('nommer puis révoquer un lieutenant ne déplace pas un sou', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    const etat = () => [g().compagnies.find((c) => c.id === g().compagnieDuGroupe)!.lieutenants ?? [], bourses(lu), toBrass(partyMoneyTotal(g))];
    g().retirerLeLieutenant('a2');
    nommer(lu, 'a3');
    expect(etat()).toEqual([['a3'], [1000, 1000, 1000, 1000], 1000]);
    g().retirerLeLieutenant('a3');
    expect(etat()).toEqual([[], [1000, 1000, 1000, 1000], 1000]);
  });

  it('renvoyé, il l’emporte, lieutenant ou non', () => {
    const lu = bande();
    for (const id of ['a4', 'a2']) lu.banc.getState().renvoyerLeHeros(id);
    expect(['a1', 'a3'].map(lu.bourse)).toEqual([1000, 1000]);
  });

  it('remplacé, il l’emporte aussi', () => {
    const lu = bande();
    const dotation = bande(0);
    for (const x of [lu, dotation]) x.banc.getState().remplacerLeHeros('a3', engage('z9'));
    expect([...['a1', 'a2', 'a4'].map(lu.bourse), lu.bourse('z9')]).toEqual([1000, 1000, 1000, dotation.bourse('z9')]);
  });

  it('le chef tombé, son lieutenant hérite, même engagé après un homme de main', () => {
    const lu = bande();
    lu.banc.getState().retirerLeLieutenant('a2');
    nommer(lu, 'a4');
    lu.banc.setState((s) => ecrireActeur(s, ['a1'], (h) => ({ ...h, dead: true })));
    lu.banc.getState().renvoyerLeHeros('a1');
    expect(['a2', 'a3', 'a4'].map(lu.bourse)).toEqual([1000, 1000, 2000]);
  });

  it('le chef en geôle, son lieutenant tient le pot ; sans lieutenant, toute la bande se cotise pour sa rançon et partage', () => {
    for (const [lieutenant, pot, apres] of [[true, 1000, [1150, 1075, 1075]], [false, 3000, [1100, 1100, 1100]]] as const) {
      const lu = bande();
      const { getState: g, setState } = lu.banc;
      if (!lieutenant) g().retirerLeLieutenant('a2');
      expect(capturer(g, setState, 'a1', undefined)).toBe(true);
      expect([toBrass(partyMoneyTotal(g)), refusDuMontant(g(), fromBrass(500))]).toEqual([pot, null]);
      mouvementDeLaBourseDuGroupe(g, setState, 300, SOURCE_DE_TEST);
      expect(['a2', 'a3', 'a4'].map(lu.bourse)).toEqual(apres);
      payFromGroup(g, setState, fromBrass(500), { motif: 'amende', source: SOURCE_DE_TEST });
      expect(['a2', 'a3', 'a4'].map(lu.bourse).reduce((a, b) => a + b)).toBe(2800);
    }
  });
});

describe('qui porte le pot se paie dessus', () => {
  it('ce qu’un porteur du pot paie seul se prend sur sa bourse, puis sur le reste du pot ; un membre à gages ne paie que de la sienne', () => {
    const lu = bande();
    const { getState: g, setState } = lu.banc;
    g().recruterLeHeros(engage('a5'));
    setState((s) => ecrireActeur(s, ['a5'], (h) => withBourseMoney(h, fromBrass(1000), idsDeTest)));
    expect([['a1', 1500], ['a5', 1500], ['a1', 2001], ['a3', 1000], ['a3', 1001]].map(([heros, sous]) => refusDuMontant(g(), fromBrass(sous as number), { heros: heros as string }) === null))
      .toEqual([true, true, false, true, false]);
    payFromGroup(g, setState, fromBrass(1500), { motif: 'amende', source: SOURCE_DE_TEST }, { heros: 'a5' });
    expect(['a1', 'a2', 'a3', 'a4', 'a5'].map(lu.bourse)).toEqual([500, 1000, 1000, 1000, 0]);
  });

  it('sans la règle, chacun ne paie que de sa bourse', () => {
    const { banc } = bande(1000, SANS_LA_REGLE);
    expect(refusDuMontant(banc.getState(), fromBrass(1001), { heros: 'a1' })).not.toBeNull();
  });

  /** Neuf jours passent sur les gages d'une bande dont le chef est en geôle ; ses membres, leurs bourses et ce que dit le journal. */
  function payer(lu: BancDuPlan) {
    const { getState: g, setState } = lu.banc;
    capturer(g, setState, 'a1', undefined);
    const dits = reglerLesGages(g, setState, dayIndex(g().gameTime) + 9);
    const restent = effectifDeLaCompagnie(g(), g().compagnieDuGroupe).map((h) => h.id);
    const faits = dits.flatMap(({ entree }) => (entree.sorte === 'fait' ? [entree.fait] : []));
    return { restent, bourses: restent.map(lu.bourse), faits };
  }

  it('la semaine annoncée au joueur est ce que le pot perd : les gages d’un membre stupide y restent', () => {
    const lu = bande(24000);
    const { getState, setState } = lu.banc;
    setState({ reglageDuTour: { ...RANGS, giteEtCouvert: 'payes' } } as never);
    setState((s) => ecrireActeur(s, 'a4', (h) => ({ ...h, traits: [{ id: 'stupide' }] as never })));
    const pot = () => toBrass(partyMoneyTotal(getState)), avant = pot();
    const repas = TOUS.reduce((n, id) => n + semaine(lu, id), 0), annoncee = toBrass(coutDeLaSemaine(getState())!);
    reglerLesGages(getState, setState, dayIndex(getState().gameTime) + joursParSemaine(SOUS_LA_REGLE));
    expect(lu.bourse('a4'), 'ses gages').toBeGreaterThan(24000);
    expect(annoncee).toBe(repas + avant - pot());
  });

  it('le chef captif, son seul lieutenant paie les hommes du pot, et ses gages sans qu’un sou bouge', () => {
    const lu = bande(24000);
    const { restent, bourses: apres, faits } = payer(lu);
    const [a2, a3, a4] = ['a2', 'a3', 'a4'].map((id) => faits.flatMap((f) => (f.genre === 'gages' && f.cible === id ? [f.valeur] : []))[0]);
    expect(Math.min(a2, a3, a4)).toBeGreaterThan(0);
    expect([restent, apres]).toEqual([['a2', 'a3', 'a4'], [24000 - a3 - a4, 24000 + a3, 24000 + a4]]);
    expect(faits.filter((f) => f.genre === 'gages').map((f) => [f.cible, 'depart' in f && f.depart !== undefined])).toEqual([['a2', false], ['a3', false], ['a4', false]]);
    expect(faits.filter((f) => f.genre === 'argent' && f.cible === 'a2').map((f) => f.valeur)).toEqual([-a3, -a4]);
    expect(reglerLesGages(lu.banc.getState, lu.banc.setState, dayIndex(lu.banc.getState().gameTime) + 9)).toEqual([]);
  });

  it('le chef tombé et nul nommé, l’homme de main qui porte le pot paie l’avance d’une recrue de sa bourse', () => {
    const lu = bande(24000);
    const { getState: g, setState } = lu.banc;
    for (const id of ['a1', 'a2', 'a4']) {
      setState((s) => ecrireActeur(s, [id], (h) => ({ ...h, dead: true })));
      g().renvoyerLeHeros(id);
    }
    const avant = lu.bourse('a3');
    g().recruterLeHeros(engage('a5'), undefined, { aGages: true });
    expect(g().party.map((h) => h.id)).toEqual(['a3', 'a5']);
    expect(lu.bourse('a3')).toBeLessThan(avant);
    expect(tientSaBourse(g(), lu.heros('a5'))).toBe(true);
  });

  it('un second lieutenant sans le sou ne le fait pas partir avec le pot', () => {
    const lu = bande(24000);
    const { setState } = lu.banc;
    setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, lieutenants: ['a2', 'a3'] } : c)) }));
    setState((s) => ecrireActeur(s, ['a3'], (h) => withBourseMoney({ ...h, patron: undefined }, fromBrass(0), idsDeTest)));
    expect(payer(lu).restent).toEqual(['a2', 'a3', 'a4']);
  });

  it('un membre stupide, dont la solde reste au pot, ne part pas du pot vide', () => {
    const lu = bande(0);
    lu.banc.setState((s) => ecrireActeur(s, 'a4', (h) => ({ ...h, traits: [{ id: 'stupide' }] as never })));
    expect(payer(lu).restent).toEqual(['a2', 'a4']);
  });

  it('un homme de main impayé part toujours, le pot vide', () => {
    const lu = bande(24000);
    lu.banc.setState((s) => ecrireActeur(s, ['a2'], (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
    expect(payer(lu).restent).toEqual(['a2']);
  });

  it('sans la règle, chacun se paie des autres', () => {
    const { restent, bourses: apres } = payer(bande(24000, SANS_LA_REGLE));
    expect([restent, apres.reduce((a, b) => a + b)]).toEqual([['a2', 'a3', 'a4'], 72000]);
  });
});

describe('ce que la bande peut payer est ce que le pot porte', () => {
  /** La bande au chef sans le sou, ses gagés riches. */
  function sansLeSou(catalogue = SOUS_LA_REGLE): BancDuPlan {
    const lu = bande(24000, catalogue);
    lu.banc.setState((s) => ecrireActeur(s, ['a1'], (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
    return lu;
  }

  it('l’auberge ne se couvre pas des bourses des gagés, et la nuit proposée ne coûte rien', () => {
    const nuit = (lu: BancDuPlan) => {
      const { getState: g, setState } = lu.banc;
      ouvrirLeRepos(g, setState, { places: { auberge: true }, lieu: { nom: 'Auberge' } } as never);
      const proposee = toBrass(restCost(g().pendingRest!, g().party, g().catalogue));
      setState((s) => ({ pendingRest: { ...s.pendingRest!, perHero: tableTotale(TOUS, () => ({ lodging: 'commune' as const, food: 'repas' as const })) } }));
      return [proposee > 0, noteDAubergeCouverte(g(), g().catalogue)];
    };
    expect(nuit(sansLeSou())).toEqual([false, false]);
    expect(nuit(sansLeSou(SANS_LA_REGLE))).toEqual([true, true]);
  });

  it('ni la paie de l’équipage, ni le chantier naval', () => {
    const offre = (lu: BancDuPlan) => {
      const { getState: g, setState } = lu.banc;
      const cogue = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), escale: lieuDeTest('bourg'), fouling: { niveau: 2, lastTestDay: 0 } };
      setState({ vessel: cogue, pendingCouncil: { phase: 'choix', wageBrass: 240, today: joursParSemaine(g().catalogue) } } as never);
      const payants = choixDePaieOuverts(g()).filter((id) => !isFreePayChoice(id, g().catalogue)).length;
      setState({ pendingCouncil: null });
      g().installerLAmelioration('ancre');
      const amelioration = (refus(lu) as { motif?: string } | null)?.motif;
      setState({ pendingCascade: null });
      g().carenerLeNavire();
      return [payants > 0, amelioration, g().vessel!.fouling!.niveau];
    };
    expect(offre(sansLeSou())).toEqual([false, 'bourseInsuffisante', 2]);
    expect(offre(sansLeSou(SANS_LA_REGLE))).toEqual([true, undefined, 0]);
  });
});

describe('ce que touche la bande', () => {
  const contrat = (lu: BancDuPlan) => {
    const { getState: g, setState } = lu.banc;
    setState({ objectives: [{ id: 'livraison', titre: 'La livraison', texte: 'Livrer.', montantAuSolde: 600, porteur: { compagnie: g().compagnieDuGroupe } }] });
    solderLesObjectifs(g, setState, g().objectives);
  };
  const rancon = ({ banc: { getState: g, setState } }: BancDuPlan) => toucherLaRancon(g, setState, { lieu: g().compagnies[0].position!.lieu, gardien: g().compagnieDuGroupe }, 600);
  const rachatRendu = ({ banc: { getState: g, setState } }: BancDuPlan) => acheverLeRachat(g, setState, g().compagnieDuGroupe, { captif: 'disparu', sort: 'rachat', montant: 600 });

  const GAINS = [['la paie d’un contrat', contrat], ['une rançon', rancon]] as const;

  it.each(GAINS)('%s se partage', (_nom, gain) => {
    const lu = bande(0);
    gain(lu);
    expect(bourses(lu)).toEqual([400, 0, 100, 100]);
  });

  it('une rançon payée pour un captif disparu revient au pot', () => {
    const lu = bande(0);
    lu.banc.setState((s) => ({ party: [...s.party].reverse() }));
    rachatRendu(lu);
    expect(bourses(lu)).toEqual([600, 0, 0, 0]);
  });

  it.each([...GAINS, ['une rançon rendue', rachatRendu] as const])('sans la règle, %s va entière au premier debout', (_nom, gain) => {
    for (const [mort, attendu] of [[false, [600, 0, 0, 0]], [true, [0, 600, 0, 0]]] as const) {
      const sans = bande(0, SANS_LA_REGLE);
      if (mort) sans.banc.setState((s) => ecrireActeur(s, ['a1'], (h) => ({ ...h, dead: true })));
      gain(sans);
      expect(bourses(sans)).toEqual(attendu);
    }
  });

  it('la recette d’un étal que tient une autre bande se partage entre les siens ; sans la règle, un seul la touche', () => {
    const recette = (catalogue = SOUS_LA_REGLE) => {
      const lu = bande(1000, catalogue);
      const { getState: g, setState } = lu.banc;
      const autre = g().compagnies.find((c) => c.id !== g().compagnieDuGroupe && c.reserve.some((m) => m.heros.id === 'b1'))!;
      g().recruterLeHeros(engage('b2'), autre.id, { aGages: true });
      g().retirerLeLieutenant('b2');
      setState((s) => ecrireActeur(s, ['b1', 'b2'], (h) => withBourseMoney(h, fromBrass(0), idsDeTest)));
      setState((s) => ({ tenants: { ...s.tenants, [cleDuNoeud({ lieu: autre.position!.lieu, etablissement: ECHOPPE })]: { compagnie: { id: autre.id } } } }));
      acheter(lu, ARTICLE);
      return ['b1', 'b2'].map(lu.bourse);
    };
    const [chef, homme] = recette();
    const [seul, rien] = recette(SANS_LA_REGLE);
    expect([homme > 0, homme, chef + homme, rien]).toEqual([true, Math.floor((seul * 0.5) / 1.5), seul, 0]);
  });
});

describe('un membre à gages s’équipe seul', () => {
  it('homme ou lieutenant, il achète l’objet de son plan de sa bourse, et le porte ; aucune autre bourse n’y est pour rien', () => {
    for (const id of ['a3', 'a2']) {
      const lu = bande();
      sEquiper(lu, id);
      const reste = lu.bourse(id);
      expect([bourses(lu), reste < 1000, lu.unites(id)]).toEqual([TOUS.map((autre) => (autre === id ? reste : 1000)), true, 1]);
      expect(lu.banc.getState().merchant).toBeNull();
      sEquiper(lu, id);
      expect([lu.unites(id), lu.bourse(id)]).toEqual([1, reste]);
    }
  });

  it('il garde une semaine de vie : un sou de moins, il attend', () => {
    const temoin = bande();
    sEquiper(temoin, 'a3');
    const prix = 1000 - temoin.bourse('a3');
    for (const [enPlus, unites] of [[-1, 0], [0, 1]] as const) {
      const lu = bande();
      const sous = prix + semaine(lu, 'a3') + enPlus;
      lu.banc.setState((s) => ecrireActeur(s, ['a3'], (h) => withBourseMoney(h, fromBrass(sous), idsDeTest)));
      sEquiper(lu, 'a3');
      expect([lu.unites('a3'), toBrass(bourseOf(lu.heros('a3')))]).toEqual([unites, unites ? semaine(lu, 'a3') : sous]);
    }
  });

  it('son équipement de niveau acheté, il prend celui des niveaux suivants que l’étal vend et que sa bourse permet', () => {
    const [cuir, maille] = ['plastron-de-cuir', 'cotte-de-mailles'];
    const catalogue = catalogueAvec({
      ...ETAL,
      'plans-de-carriere.json': DECLARES['plans-de-carriere.json'].map((p) => ({ ...p, equipement: { 1: [{ id: cuir }], 3: [{ id: maille }] } })),
      'merchants.json': [{ ...MARCHAND, categorie: { categories: ['armor'] }, curated: [cuir, maille] }],
    } as never, SOUS_LA_REGLE.composition);
    const armures = (sous: number) => {
      const lu = bande(sous, catalogue);
      sEquiper(lu, 'a3');
      return [cuir, maille].map((id) => lu.heros('a3').items!.some((i) => i.trappingId === id && i.equipped));
    };
    expect([armures(240 * 20), armures(240 * 2)]).toEqual([[true, true], [true, false]]);
  });

  it('un homme de main vend à son profit l’arme de trop qui l’encombre ; celle que son plan attend plus tard, la légère et la corde restent ; un lieutenant ne vend rien', () => {
    const attendue = catalogueAvec({ ...ETAL, 'plans-de-carriere.json': DECLARES['plans-de-carriere.json'].map((p) => ({ ...p, equipement: { 1: [{ id: ARTICLE }], 3: [{ id: 'hallebarde' }] } })) } as never, SOUS_LA_REGLE.composition);
    const garde = (id: string, sac: readonly string[], catalogue = SOUS_LA_REGLE) => {
      const lu = bande(0, catalogue);
      const objets = sac.map((x) => donner(lu, id, x));
      sEquiper(lu, id);
      return { reste: objets.filter((o) => lu.heros(id).items!.some((i) => i.uid === o.uid)).map((o) => o.trappingId).sort(), bourses: bourses(lu).map((sous) => sous > 0), ouvert: lu.banc.getState().merchant };
    };
    const [seul, rien] = [[false, false, true, false], [false, false, false, false]];
    expect(garde('a3', ['hallebarde', 'hallebarde', 'dague', 'corde'])).toEqual({ reste: ['corde', 'dague', 'hallebarde'], bourses: seul, ouvert: null });
    expect(garde('a2', ['hallebarde', 'hallebarde', 'dague', 'corde'])).toEqual({ reste: ['corde', 'dague', 'hallebarde', 'hallebarde'], bourses: rien, ouvert: null });
    expect(garde('a3', ['grande-hache', 'hallebarde']).reste).toHaveLength(1);
    expect(garde('a3', ['grande-hache', 'hallebarde'], attendue).reste).toContain('hallebarde');
  });

  it('hors d’un étal, rien', () => {
    const lu = ouvrirLeBancDuPlan(0, true, false, SOUS_LA_REGLE);
    sEquiper(lu, 'a1');
    expect([lu.unites('a1'), lu.bourse('a1')]).toEqual([0, 24_000]);
  });

  it('son plan suivi par le joueur n’achète rien pour lui, et le dit ; celui du chef, si', () => {
    const lu = bande();
    for (const id of ['a1', 'a2', 'a3']) lu.banc.getState().suivreLePlanDuHeros(id);
    expect([TOUS.map(lu.unites), ['a2', 'a3'].map(lu.bourse)]).toEqual([[1, 0, 0, 0], [1000, 1000]]);
    for (const id of ['a2', 'a3']) expect(planEnVue(lu.banc.getState(), id)!.objets[0].refus).toMatchObject({ genre: 'etal', refus: { motif: 'acheteDeSaSolde' } });
  });

  it('le joueur ne puise pas dans sa bourse à l’étal', () => {
    const lu = bande();
    lu.banc.getState().ouvrirLaBoutique(ECHOPPE);
    const payeurs = reglageDuChoixDeFenetre(lu.banc.getState(), 'marchand', 'payeur').valeurs!.map((v) => v.valeur);
    expect(payeurs).toEqual([null, 'a1']);
  });

  it('le pot paie la réparation du lieutenant ; le bien d’un homme de main ne se répare pas pour lui', () => {
    const lu = bande();
    const { getState: g, setState } = lu.banc;
    const dagues = ['a2', 'a3'].map((id) => donner(lu, id, 'dague'));
    setState((s) => ecrireActeur(s, ['a2', 'a3'], (h) => ({ ...h, items: h.items!.map((i) => (dagues.some((d) => d.uid === i.uid) ? { ...i, damageTaken: 1 } : i)) })));
    g().ouvrirLaBoutique(ECHOPPE);
    const travaux = objetsAReparer(g(), g().merchant!, objetDuNarratif(g().campaignNarratif, g().catalogue), g().catalogue).filter((x) => dagues.some((d) => d.uid === x.item.uid));
    expect(travaux.map((x) => [x.hero.id, x.refus?.motif])).toEqual([['a2', undefined], ['a3', 'bienDeLHomme']]);
    g().fenetreChoisir('marchand', 'reparer', travaux[0].cle);
    expect([lu.bourse('a1') < 1000, lu.bourse('a2')]).toEqual([true, 1000]);
  });
});

describe('ce que possède qui s’équipe seul', () => {
  const PLAN_D_ARCHER = catalogueAvec({
    ...ETAL,
    'plans-de-carriere.json': DECLARES['plans-de-carriere.json'].map((p) => ({ ...p, equipement: { 1: [{ id: 'dague' }, { id: 'arc' }, { id: 'fleche' }] } })),
    'merchants.json': [{ ...MARCHAND, categorie: { categories: ['trapping', 'melee', 'distance', 'ammunition'] }, curated: [ARTICLE, 'dague', 'arc', 'fleche'] }],
  } as never, SOUS_LA_REGLE.composition);
  /** `id` sans arme ni armure, ses panoplies vides. */
  const denuder = (lu: BancDuPlan, id: string) => lu.banc.setState((s) => ecrireActeur(s, [id], (h) => ({
    ...h, weapons: [], loadouts: h.loadouts!.map(({ id: panoplie }) => ({ id: panoplie })), items: h.items!.filter((i) => i.trappingId === 'bourse'),
  })));
  const enMain = (lu: BancDuPlan, id: string) => lu.heros(id).weapons.flatMap((w) => w.trappingId ?? []);
  const fleches = (lu: BancDuPlan) => lu.heros('a3').items!.filter((i) => i.trappingId === 'fleche').map((i) => i.qty ?? 1);

  it('désarmé, il reprend de son sac l’arme et l’armure qu’il a, sans rien acheter', () => {
    const lu = bande(0);
    denuder(lu, 'a3');
    donner(lu, 'a3', 'dague');
    donner(lu, 'a3', 'veste-de-cuir');
    expect(enMain(lu, 'a3')).not.toContain('dague');
    sEquiper(lu, 'a3');
    expect(enMain(lu, 'a3')).toContain('dague');
    expect(lu.heros('a3').items!.find((i) => i.trappingId === 'veste-de-cuir')!.equipped).toBe(true);
    const tenu = lu.heros('a3');
    sEquiper(lu, 'a3');
    expect(lu.heros('a3')).toEqual(tenu);
  });

  it('le joueur ne supprime pas ses panoplies ; l’offre le dit', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    g().creerLaPanoplie('a1');
    lu.banc.setState((s) => ecrireActeur(s, ['a2', 'a3'], (h) => ({ ...h, loadouts: [{ id: 'x' }, { id: 'y' }], activeLoadoutId: 'x' })));
    const verdict = (id: string) => refusDeSupprimerSet(g(), lu.heros(id), lu.heros(id).loadouts![1].id);
    expect([verdict('a1'), verdict('a2'), verdict('a3')]).toMatchObject([null, null, { motif: 'hommeDeMainSEquipe' }]);
    g().supprimerLaPanoplie('a3', 'y');
    expect([refus(lu), lu.heros('a3').loadouts!.length]).toMatchObject([{ motif: 'hommeDeMainSEquipe' }, 2]);
  });

  it('sous un lot plein de munitions, il en rachète un ; un lot plein, rien', () => {
    const lu = bande(24000, PLAN_D_ARCHER);
    sEquiper(lu, 'a3');
    const [lot] = fleches(lu);
    expect(lot).toBeGreaterThan(1);
    sEquiper(lu, 'a3');
    expect(fleches(lu)).toEqual([lot]);
    lu.banc.setState((s) => ecrireActeur(s, ['a3'], (h) => ({ ...h, items: h.items!.map((i) => (i.trappingId === 'fleche' ? { ...i, qty: lot - 1 } : i)) })));
    for (let i = 0; i < 2; i++) {
      sEquiper(lu, 'a3');
      expect(fleches(lu).reduce((a, b) => a + b)).toBe(2 * lot - 1);
    }
  });

  it('sans plan de carrière, le joueur l’équipe ; son bien reste à lui', () => {
    const lu = bande();
    const { getState: g, setState } = lu.banc;
    setState((s) => ecrireActeur(s, ['a3'], (h) => ({ ...h, career: 'herboriste', planDeCarriere: undefined })));
    expect(planDe(lu.heros('a3'), g().catalogue)).toBeUndefined();
    denuder(lu, 'a3');
    const dague = donner(lu, 'a1', 'dague'), veste = donner(lu, 'a3', 'veste-de-cuir');
    g().transmettreLObjet(dague.uid, 'a3');
    g().equiperLObjet(veste.uid, true);
    expect(refus(lu) ?? null).toBeNull();
    g().garnirLaPanoplie('a3', lu.heros('a3').loadouts![0].id, 'main', dague.uid);
    expect(refus(lu) ?? null).toBeNull();
    expect([enMain(lu, 'a3').includes('dague'), lu.heros('a3').items!.find((i) => i.uid === veste.uid)!.equipped]).toEqual([true, true]);
    g().transmettreLObjet(dague.uid, 'a1');
    expect(refus(lu)).toMatchObject({ motif: 'bienDeLHomme' });
  });

  it('loué à une autre compagnie, le chef garde la main sur sa bourse et son équipement', () => {
    const lu = bande();
    const { getState: g, setState } = lu.banc;
    for (const id of ['a2', 'a3', 'a4']) g().renvoyerLeHeros(id);
    const autre = g().compagnies.find((c) => c.id !== g().compagnieDuGroupe)!;
    const dague = donner(lu, 'a1', 'dague');
    rejoindreLaCompagnie(g, setState, autre.id);
    setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === autre.id ? { ...c, lieutenants: [] } : c)) }));
    const chef = lu.heros('a1');
    expect([chef.gages?.detacheDe !== undefined, tientSaBourse(g(), chef), estHommeDeMain(g(), chef)]).toEqual([true, false, false]);
    g().garnirLaPanoplie('a1', chef.loadouts![0].id, 'main', dague.uid);
    expect([refus(lu) ?? null, enMain(lu, 'a1').includes('dague')]).toEqual([null, true]);
  });
});

describe('l’équipement de la bande ne va pas aux hommes de main', () => {
  it('une arme ne se donne ni à lui, ni de lui à un autre ; une ration, si', () => {
    const lu = bande();
    const s = lu.banc.getState;
    const [epee, sienne, ration] = [donner(lu, 'a1', 'dague'), donner(lu, 'a3', 'dague'), donner(lu, 'a1', 'ration')];
    s().transmettreLObjet(epee.uid, 'a3');
    expect(refus(lu)).toMatchObject({ motif: 'hommeDeMainSEquipe' });
    s().transmettreLObjet(sienne.uid, 'a1');
    expect(refus(lu)).toMatchObject({ motif: 'bienDeLHomme' });
    const porte = (id: string, uid: string) => lu.heros(id).items!.some((i) => i.uid === uid);
    expect([porte('a1', epee.uid), porte('a3', sienne.uid)]).toEqual([true, true]);
    s().transmettreLObjet(epee.uid, 'a2');
    s().transmettreLObjet(ration.uid, 'a3');
    expect([porte('a2', epee.uid), porte('a3', ration.uid)]).toEqual([true, true]);
    const gestes = gestesDeLObjet(s(), 'a3', sienne.uid)!;
    expect([gestes.donner?.refus, gestes.poser?.refus]).toMatchObject([{ motif: 'bienDeLHomme' }, { motif: 'bienDeLHomme' }]);
    const { choix } = gestesDeLObjet(s(), 'a2', epee.uid)!.donner!;
    expect(choix.map((c) => (c as { refus?: { motif: string } | null }).refus?.motif)).toEqual([undefined, 'hommeDeMainSEquipe', 'hommeDeMainSEquipe']);
  });

  it('ni ne se fait porter par le joueur, ni mettre en main', () => {
    const lu = bande();
    const { id } = lu.heros('a3').loadouts![0];
    lu.banc.getState().garnirLaPanoplie('a3', id, 'main', null);
    expect(refus(lu)).toMatchObject({ motif: 'hommeDeMainSEquipe' });
    const armure = donner(lu, 'a3', 'veste-de-cuir');
    lu.banc.getState().equiperLObjet(armure.uid, true);
    expect([refus(lu), lu.heros('a3').items!.find((i) => i.uid === armure.uid)!.equipped]).toMatchObject([{ motif: 'hommeDeMainSEquipe' }, false]);
    expect(gestesDeLObjet(lu.banc.getState(), 'a3', armure.uid)!.porter!.refus).toMatchObject({ motif: 'hommeDeMainSEquipe' });
  });

  it.each([['un plan', {}], ['aucun plan', { career: 'herboriste', planDeCarriere: undefined }]])('une ligne de butin se refuse à l’homme de main que guide %s, et celle qu’on lui destine va au pot', (_quoi, carriere) => {
    const lu = bande();
    lu.banc.setState((s) => ecrireActeur(s, ['a3', 'a4'], (h) => ({ ...h, ...carriere })));
    const ligne = (uid: string) => ({ uid, label: 'Dague', effect: { type: 'giveTrapping', objet: { id: 'dague' } } }) as never;
    lu.banc.setState({ pendingLoot: { title: 'Butin', gear: [ligne('l1')] } } as never);
    const verdict = (id: string) => refusDuChoixNomme(lu.banc.getState(), 'butin', 'ligne', 'l1', id as never);
    expect(TOUS.map((id) => verdict(id)?.motif)).toEqual([undefined, undefined, 'hommeDeMainSEquipe', 'hommeDeMainSEquipe']);
    const dagues = (id: string) => lu.heros(id).items!.filter((i) => i.trappingId === 'dague').length;
    const avant = TOUS.map(dagues);
    livrerLeButin(lu.banc.getState, lu.banc.setState, [ligne('l2')], { l2: 'a3' });
    expect(TOUS.map(dagues)).toEqual([avant[0] + 1, ...avant.slice(1)]);
  });

  it('un butin se répartit entre le chef et ses lieutenants ; sans l’un ni l’autre à la bataille, il va au chef, jamais à l’homme de main', () => {
    const lu = bande();
    const s = lu.banc.getState(), tous = TOUS.map(lu.heros);
    const recoivent = (ids: readonly string[]) => receveursDuButin(s, tous.filter((h) => ids.includes(h.id)), tous).map((h) => h.id);
    expect([recoivent(TOUS), recoivent(['a3', 'a4'])]).toEqual([['a1', 'a2'], ['a1']]);
  });

  it('un sac garni d’une arme ne passe ni à lui, ni de lui à un autre', () => {
    for (const [de, vers, motif] of [['a1', 'a3', 'hommeDeMainSEquipe'], ['a3', 'a1', 'bienDeLHomme']] as const) {
      const lu = bande();
      const [sac, dague] = [donner(lu, de, 'sac-a-dos'), donner(lu, de, 'dague')];
      lu.banc.setState((s) => ecrireActeur(s, [de], (h) => ({ ...h, items: h.items!.map((i) => (i.uid === dague.uid ? { ...i, inside: sac.uid } : i)) })));
      lu.banc.getState().transmettreLObjet(sac.uid, vers);
      expect([refus(lu), lu.heros(de).items!.some((i) => i.uid === dague.uid)]).toMatchObject([{ motif }, true]);
    }
  });

  it('une arme posée au sol ne se ramasse pas par lui ; sans receveur nommé, un autre la prend', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    const dague = donner(lu, 'a1', 'dague');
    g().poserLObjet(dague.uid);
    const [sol] = Object.keys(g().objetsAuSol);
    g().ramasserLObjet(sol, dague.uid, 'a3');
    expect([refus(lu), Object.keys(g().objetsAuSol)]).toMatchObject([{ motif: 'hommeDeMainSEquipe' }, [sol]]);
    lu.banc.setState((s) => ({ party: [...s.party].reverse() }));
    g().ramasserLObjet(sol, dague.uid);
    expect(TOUS.filter((id) => lu.heros(id).items!.some((i) => i.uid === dague.uid))).toEqual(['a2']);
  });

  /** `id` seul au combat, au tour de jouer. */
  function auCombat(lu: BancDuPlan, id: string): void {
    const battle: BattleState = {
      combatants: [{ ...structuredClone(lu.heros(id)), pos: { x: 0, y: 0 } }], order: [id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    lu.banc.setState({ mode: 'battle', battle });
  }

  it('en combat non plus, il ne lâche pas son arme pour un autre', () => {
    const lu = bande();
    const dague = donner(lu, 'a3', 'dague');
    auCombat(lu, 'a3');
    lu.banc.getState().poserLObjet(dague.uid);
    expect([refus(lu), lu.banc.getState().objetsAuSol]).toMatchObject([{ motif: 'bienDeLHomme' }, {}]);
  });

  /** Les offres de ramassage de l'actif : l'objet visé et la raison qui ferme l'offre. */
  const ramassages = (lu: BancDuPlan) => {
    const s = lu.banc.getState();
    return offresDeLActif({ active: s.battle!.combatants[0], battle: s.battle!, scene: s.scene, gameTime: s.gameTime, state: s, catalogue: s.catalogue })
      .filter((o) => o.actionId === 'ramassage').map((o) => [o.args, o.gate.reason?.motif ?? null] as const);
  };

  it('en combat, il ne ramasse pas l’arme d’un autre, au sol ou d’un décor ; l’offre et le verbe le disent ; un lieutenant, si', () => {
    for (const [id, motif] of [['a3', 'hommeDeMainSEquipe'], ['a2', null]] as const) {
      const lu = bande();
      const { getState: g, setState } = lu.banc;
      deposerAuSol(g, setState, [itemFromTrappingById('dague', idsDeTest, undefined, undefined, g().catalogue)!], { x: 0, y: 0 });
      const don = (objet: string) => ({ id: objet, flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: objet } } } });
      setState((s) => ({ scene: { ...s.scene!, entities: [...s.scene!.entities, { id: 'ratelier', kind: 'prop', pos: { x: 1, y: 0 }, usable: { actions: [don('dague'), don('ration')] } }] } }) as never);
      auCombat(lu, id);
      const offres = ramassages(lu);
      expect(offres.map(([, ferme]) => ferme)).toEqual([motif, motif, null]);
      const [{ entityId, pickKey }] = offres[0];
      g().ramasserLObjet(entityId!, pickKey!);
      expect([(refus(lu) as { motif?: string } | null)?.motif ?? null, g().objetsAuSol[entityId!] !== undefined]).toEqual([motif, motif !== null]);
    }
  });

  it('en combat, il reprend l’arme qu’il a lui-même lâchée', () => {
    const lu = bande();
    const { getState: g, setState } = lu.banc;
    auCombat(lu, 'a3');
    const [homme] = g().battle!.combatants;
    const dague = garanti(homme.weapons.find((w) => w.trappingId === 'dague'), 'dague', 'arme tenue');
    const uid = garanti(dague.uid, 'dague', 'objet de l’arme tenue');
    applyOps(homme, [{ op: 'disarm' }], { armeVisee: dague, idNeuf: g().forgerUnId, auteurId: null, catalogue: g().catalogue, ...crochetDuSol(g, setState) });
    const [sol] = Object.keys(g().objetsAuSol);
    expect([g().objetsAuSol[sol][0].uid, ramassages(lu)]).toEqual([uid, [[{ entityId: sol, pickKey: uid }, null]]]);
    g().ramasserLObjet(sol, uid);
    const repris = g().battle!.combatants[0].items!.find((i) => i.uid === uid);
    expect([refus(lu) ?? null, repris !== undefined, repris?.lachePar, g().objetsAuSol]).toEqual([null, true, undefined, {}]);
  });

  it('l’arme achetée au pot ne se range pas chez lui, et va d’elle-même à qui peut la recevoir', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    lu.banc.setState((s) => ({ party: [...s.party].reverse() }));
    acheter(lu, 'dague');
    const [ligne] = g().merchant!.pendingDistribution!;
    expect(ligne.heroId).toBe('a2');
    expect(refusDuChoixNomme(g(), 'marchand', 'repartition', ligne.uid, 'a3')?.motif).toBe('hommeDeMainSEquipe');
    g().fenetreValider('marchand');
    expect(['a3', 'a4'].map((id) => lu.heros(id).items!.some((i) => i.uid === ligne.uid))).toEqual([false, false]);
    expect(possede(lu, 'a2', 'dague')).toBe(true);
  });

  it('le lieutenant révoqué entre l’achat et la répartition n’en garde pas l’arme', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    lu.banc.setState((s) => ({ party: [...s.party].reverse() }));
    acheter(lu, 'dague');
    g().retirerLeLieutenant('a2');
    const compte = (id: string) => lu.heros(id).items!.filter((i) => i.trappingId === 'dague').length;
    const avant = TOUS.map(compte);
    g().fenetreValider('marchand');
    expect(TOUS.map(compte)).toEqual([avant[0] + 1, ...avant.slice(1)]);
  });

  it('il ne troque rien contre une arme ; un article ordinaire, si', () => {
    const lu = bande();
    const { getState: g } = lu.banc;
    donner(lu, 'a3', 'ration');
    donner(lu, 'a1', 'ration');
    g().ouvrirLaBoutique(ECHOPPE);
    const verdict = (giveHeroId: string, getStockId: string) =>
      devisDeTroc(g().merchant!, g(), { giveHeroId, giveArticle: 'ration', getStockId }, objetDuNarratif(g().campaignNarratif, g().catalogue), g().catalogue).refus?.motif;
    expect(verdict('a3', 'dague')).toBe('hommeDeMainSEquipe');
    for (const [id, article] of [['a1', 'dague'], ['a3', ARTICLE]]) expect(verdict(id, article)).not.toBe('hommeDeMainSEquipe');
  });
});

describe('la prime d’un membre à gages', () => {
  const vue = (lu: BancDuPlan, id: string) => primeEnVue(lu.banc.getState(), id, ARTICLE);
  const enBourse = (lu: BancDuPlan, id: string, sous: number) => lu.banc.setState((s) => ecrireActeur(s, [id], (h) => withBourseMoney(h, fromBrass(sous), idsDeTest)));

  it('ce qui lui manque, une semaine de vie gardée, sort du pot ; il achète et porte l’objet, et garde sa semaine', () => {
    const lu = bande();
    enBourse(lu, 'a3', 5);
    const prime = vue(lu, 'a3')!, montant = toBrass(prime.montant), prix = toBrass(prime.vente.prix);
    expect([montant, prime.refus]).toEqual([prix + semaine(lu, 'a3') - 5, null]);
    lu.banc.getState().verserUnePrime('a3', ARTICLE);
    expect([bourses(lu), lu.unites('a3'), lu.banc.getState().merchant]).toEqual([[1000 - montant, 1000, semaine(lu, 'a3'), 1000], 1, null]);
  });

  it('nulle pour qui paie seul, pour le chef, et pour ce que l’étal ne vend pas : le verbe la refuse, rien ne bouge', () => {
    const lu = bande();
    enBourse(lu, 'a3', 0);
    expect([vue(lu, 'a4'), vue(lu, 'a1'), primeEnVue(lu.banc.getState(), 'a3', 'plastron-de-cuir')]).toEqual([null, null, null]);
    lu.banc.getState().verserUnePrime('a4', ARTICLE);
    expect([refus(lu), bourses(lu), TOUS.map(lu.unites)]).toMatchObject([{ motif: 'achatNonOffert' }, [1000, 1000, 0, 1000], [0, 0, 0, 0]]);
  });

  it('refusée quand le pot ne la couvre pas', () => {
    const lu = bande();
    for (const id of ['a1', 'a3']) enBourse(lu, id, 0);
    expect(vue(lu, 'a3')!.refus).toMatchObject({ motif: 'bourseInsuffisante' });
    lu.banc.getState().verserUnePrime('a3', ARTICLE);
    expect([bourses(lu), lu.unites('a3')]).toEqual([[0, 1000, 0, 1000], 0]);
  });
});
