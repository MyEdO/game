/**
 * LES ACTIVITÉS CRIMINELLES D'INTERLUDE (MyEdO/game#7628) : acheter et vendre au marché noir, miser au tripot et y laisser une
 * dette, faire monter ou descendre un Statut par la rumeur, s'établir sous une identité d'emprunt. Les entrées se lisent dans
 * la donnée par leur FORME (l'op qu'elles jouent), jamais par leur id. DSLF 040 l.9-37 ; LDB 10 l.562-568
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, confirmerLeTestDuFlow, offreALOp, pratiquer, tirerSansEffet, type Composee, activiteOuverte } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { reglageDuChoixDeFenetre, refusDuChoix } from './choixDeFenetre';
import { activiteDeLEdition } from './verdictsDInterlude/accueil';
import { coutDeLIdentite, identitesAEmprunter } from './verdictsDInterlude/contacts';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { devisDeDepot } from './verdictsDInterlude/banque';
import { objetAComposer } from './verdictsDInterlude/objetCompose';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { ACTIVITIES } from '../data';
import { collectionDuCatalogue, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { refusDeLaPrise } from '../engine/acquisitionTalents';
import { catalogueSpecs } from '../data/schemas/catalogue/ids';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { garanti } from '../lib/garanti';
import type { ActivityDef } from '../engine/equipageDEtape';
import { cleDuTalentAApprendre, learnOptionOf } from '../engine/apprentissage';
import { objetsIntrouvables, statusIncomeMax } from '../engine/activities';
import { dettesDe } from '../engine/dettes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetsAPrix, valeurDeLObjet } from '../engine/items/inventaire';
import { actorStatus, identitesDEmprunt, identitesDuTalent } from '../engine/social';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant } from '../engine/types';
import { testOuvert } from './testDeScene.testkit';
import { viseLaClasse } from './verdictsDInterlude/tirage';

const CATALOGUE = catalogueDuBanc();
const entree = (op: Parameters<typeof offreALOp>[1], forme: (a: ActivityDef) => boolean = () => true): ActivityDef => {
  const a = ACTIVITIES.find((x) => offreALOp(x, op) && forme(x) && !x.blocked);
  if (!a) throw new Error(`aucune entrée jouable à l’op ${op}`);
  return a;
};
const ACHETER = entree('giveTrapping', (a) => 'foisSonPrix' in (objetAComposer(a) ?? {}));
const VENDRE = entree('ecouler', (a) => !JSON.stringify(a.flow).includes('clientele'));
const MISER = entree('dette');
const RUMEUR = entree('statusMod', (a) => JSON.stringify(a.flow).includes('"aComposer":true'));
const EMPRUNTER = entree('identiteDEmprunt');
const [LUI, AUTRE] = ['lui', 'autre'];
const [ICI, LA_BAS] = [lieuDeTest('ici'), lieuDeTest('la-bas')];
const [REGION, AILLEURS] = ['region-de-test', 'ailleurs-de-test'];

interface Montage { catalogue?: Catalogue; carriere?: string; brass?: number; plus?: Partial<Combatant> }
/** Deux héros au lieu ICI, l'un de carrière `carriere` et de bourse `brass`, l'interlude ouvert et ses étapes jouées. */
function ouvert({ catalogue = CATALOGUE, carriere = 'voleur', brass = 100000, plus = {} }: Montage = {}): Banc {
  const de = (id: string, careerId: string) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: id, seed: 7628 }), id });
  const lui = withBourseMoney({ ...de(LUI, carriere), ...plus }, fromBrass(brass), idsDeTest);
  const banc = ouvrirLeBanc({ catalogue, graine: 7, desFixes: true, etat: { party: [lui, de(AUTRE, 'soldat')], screen: 'interlude', bank: [] } });
  const lieu = (id: typeof ICI, region: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id: region } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [REGION, AILLEURS].map((id) => ({ id, label: id, plan: { pos: { x: 0, y: 0 } } })), places: [lieu(ICI, REGION), lieu(LA_BAS, AILLEURS)] } as never,
    ...avecLaPosition(s, { lieu: ICI }),
  }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  return banc;
}
const de = (banc: Banc, id = LUI): Combatant => banc.getState().party.find((h) => h.id === id)!;
const bourse = (banc: Banc): number => toBrass(bourseOf(de(banc)));
/** LUI entreprend `def` composée de `c`, son Test réussi ou raté de `sl` DR. */
function jouer(banc: Banc, def: ActivityDef, c: Composee, reussi: boolean, sl = 0): void {
  pratiquer(banc.getState, LUI, def.id, c);
  const lAutre = toBrass(bourseOf(de(banc, AUTRE)));
  confirmerLeTestDuFlow(banc, reussi, sl);
  draineCascade(banc.getState);
  expect(toBrass(bourseOf(de(banc, AUTRE))), 'la bourse de l’autre héros').toBe(lAutre);
}
const refus = (banc: Banc, def: ActivityDef, c: Composee = {}) => {
  pratiquer(banc.getState, LUI, def.id, c);
  return refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, LUI);
};

beforeEach(() => resetSceneRegistry());

describe('acheter au marché noir', () => {
  const objet = objetsIntrouvables(CATALOGUE)[0];

  it('réussi, l’objet introuvable au marché est remis contre trois fois son prix ; raté, rien n’est payé', () => {
    const [reussi, rate] = [ouvert(), ouvert()];
    const avant = bourse(reussi);
    jouer(reussi, ACHETER, { ouvrage: objet.id }, true);
    jouer(rate, ACHETER, { ouvrage: objet.id }, false, -1);
    const recus = (b: Banc) => (de(b).items ?? []).filter((i) => i.trappingId === objet.id).length;
    expect([recus(reussi), avant - bourse(reussi), recus(rate), avant - bourse(rate)]).toEqual([1, objet.priceBrass * 3, 0, 0]);
  });

  it('refusé sans objet choisi, ou plus cher que sa bourse', () => {
    expect(refus(ouvert(), ACHETER)).toMatchObject({ motif: 'choixAFaire' });
    const banc = ouvert({ brass: objet.priceBrass * 3 - 1 });
    pratiquer(banc.getState, LUI, ACHETER.id);
    expect(refusDuChoix(banc.getState(), 'interlude', 'ouvrage', objet.id, LUI)).toMatchObject({ motif: 'bourseInsuffisante' });
  });
});

describe('vendre au marché noir', () => {
  const dague = () => itemFromTrappingById('dague', idsDeTest, undefined, undefined, CATALOGUE)!;

  it('la moitié de la valeur, un dixième de plus tous les 2 DR ; raté, l’objet reste', () => {
    const vente = (reussi: boolean, sl: number, pourcent: number) => {
      const item = dague();
      const banc = ouvert({ carriere: 'receleur', plus: { items: [item] } });
      const [vendu, avant] = [objetsAPrix(de(banc), CATALOGUE).find((i) => i.uid === item.uid)!, bourse(banc)];
      const valeur = valeurDeLObjet(vendu, CATALOGUE);
      jouer(banc, VENDRE, { itemUid: item.uid }, reussi, sl);
      return [bourse(banc) - avant - Math.floor((valeur * pourcent) / 100), (de(banc).items ?? []).some((i) => i.uid === item.uid)];
    };
    expect([vente(true, 0, 50), vente(true, 3, 60), vente(true, 4, 70), vente(false, -2, 0)]).toEqual([[0, false], [0, false], [0, false], [0, true]]);
  });

  it('réservé au receleur et à l’entremetteur', () => {
    expect(refusDeLActivite(ouvert().getState(), LUI, VENDRE)).toMatchObject({ motif: 'accesReserve' });
  });
});

describe('le tripot', () => {
  const MISE = 100;
  it('réussi, la mise et autant par DR ; raté, la mise perdue et autant par DR à la maison', () => {
    const solde = (reussi: boolean, sl: number) => {
      const banc = ouvert();
      const avant = bourse(banc);
      jouer(banc, MISER, { montant: MISE }, reussi, sl);
      return [bourse(banc) - avant, dettesDe(de(banc))];
    };
    expect([solde(true, 0), solde(true, 3), solde(false, 0), solde(false, -3)]).toEqual([[0, 0], [300, 0], [-100, 0], [-400, 0]]);
  });

  it('ce que la bourse ne couvre pas reste dû, et se réclame à la clôture', () => {
    const banc = ouvert({ brass: 150 });
    jouer(banc, MISER, { montant: MISE }, false, -3);
    expect([bourse(banc), dettesDe(de(banc))]).toEqual([0, 250]);
    const [dette] = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).dettes;
    expect(dette).toMatchObject({ heroId: LUI, due: 250 });
    clore(banc);
    expect([dettesDe(de(banc)), dette.payee >= 0 && dette.payee <= 250]).toEqual([250 - dette.payee, true]);
  });

  it('la mise va d’un sou à toute la bourse', () => {
    const banc = ouvert({ brass: 150 });
    pratiquer(banc.getState, LUI, MISER.id);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'montant', LUI)).toMatchObject({ bornes: { min: 1, max: 150 } });
    expect(refusDuChoix(banc.getState(), 'interlude', 'montant', 151, LUI)).not.toBeNull();
  });

  it('refusé après un dépôt ou un retrait de placement de l’interlude, permis après une planque récupérée', () => {
    const apres = (geste: (banc: Banc) => void) => {
      const banc = ouvert();
      banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [LUI]: { ...s.interlude!.perHero[LUI], left: 2 } } } }));
      banc.setState({ bank: (['investir', 'planque'] as const).map((kind) => ({ uid: kind, heroId: LUI, kind, brass: 100, rate: 0 })) });
      geste(banc);
      draineCascade(banc.getState);
      return refusDeLActivite(banc.getState(), LUI, MISER)?.motif ?? null;
    };
    expect([
      apres((b) => b.actions.deposerALaBanque(LUI, 'planque', 100)),
      apres((b) => b.actions.retirerDeLaBanque('investir')),
      apres((b) => b.actions.retirerDeLaBanque('planque')),
    ]).toEqual(['apresLaBanque', 'apresLaBanque', null]);
  });

  it('rien à verser à la clôture : la dette reste entière, sans mouvement d’argent', () => {
    const banc = ouvert({ brass: 100 });
    jouer(banc, MISER, { montant: MISE }, false, -3);
    clore(banc);
    expect(dettesDe(de(banc))).toBe(300);
    expect(banc.getState().journal.filter((l) => JSON.stringify(l).includes('"genre":"argent"') && JSON.stringify(l).includes('"valeur":0'))).toEqual([]);
  });
});

describe('la campagne de rumeurs', () => {
  /** L'écart de Standing de l'AUTRE héros une fois l'interlude clos, et si LUI passe pour un colporteur. */
  const rumeur = (sens: 'relever' | 'rabaisser', reussi: boolean, sl: number) => {
    const banc = ouvert();
    jouer(banc, RUMEUR, { vise: AUTRE as never, sens }, reussi, sl);
    clore(banc);
    const somme = (h: Combatant) => (h.activeEffects ?? []).flatMap((e) => e.passive ?? []).reduce((n, o) => n + (o.op === 'statusMod' && typeof o.amount === 'number' ? o.amount : 0), 0);
    return [somme(de(banc, AUTRE)), somme(de(banc)), (de(banc).activeEffects ?? []).length > 0];
  };

  it('réussie, un Standing dans le sens voulu ; ratée, l’inverse par tranche de 2 DR ; à −4 DR, une réputation de colporteur', () => {
    expect([rumeur('relever', true, 0), rumeur('rabaisser', true, 5), rumeur('relever', false, -1), rumeur('rabaisser', false, -2), rumeur('relever', false, -4)])
      .toEqual([[1, 0, false], [-1, 0, false], [0, 0, false], [1, 0, false], [-2, 0, true]]);
  });

  it('le héros visé, puis le sens, se choisissent', () => {
    expect([refus(ouvert(), RUMEUR), refus(ouvert(), RUMEUR, { vise: AUTRE as never })]).toEqual([{ motif: 'choixAFaire', choix: 'vise' }, { motif: 'choixAFaire', choix: 'sens' }]);
  });
});

describe('l’identité d’emprunt', () => {
  /** L'identité la plus chère que LUI puisse prendre. */
  const huppee = (banc: Banc) => identitesAEmprunter(CATALOGUE).map((n) => ({ id: n.id, cout: coutDeLIdentite(de(banc), n.id, CATALOGUE) })).reduce((a, b) => (b.cout > a.cout ? b : a));
  const TALENT = garanti(collectionDuCatalogue('talents', CATALOGUE).find((x) => x.specsSource === 'careers'), 'careers', 'Talent d’identité').id;
  const statut = (banc: Banc, region: string) => identitesDEmprunt(de(banc), region as never, CATALOGUE);

  it('coûte le maximum de ses Revenus par Standing gravi, et prête son Statut dans la seule région où elle s’établit', () => {
    const banc = ouvert();
    const avant = bourse(banc);
    const sien = actorStatus(de(banc), CATALOGUE);
    jouer(banc, EMPRUNTER, { identite: huppee(banc).id }, true);
    const paye = avant - bourse(banc);
    expect([paye > 0, paye % toBrass(statusIncomeMax(sien.tier, sien.standing))]).toEqual([true, 0]);
    expect(statut(banc, REGION)).toEqual([]);
    clore(banc);
    expect([statut(banc, REGION).length, statut(banc, AILLEURS).length]).toEqual([1, 0]);
  });

  it('à qui tient le Talent en propre, chaque Carrière choisie prête son Statut partout, à son Niveau', () => {
    const [carriere] = catalogueSpecs('talent', TALENT, CATALOGUE);
    const h = { ...de(ouvert()), careerLevel: 2, talents: [{ talentId: TALENT, spec: carriere, times: 1 }] };
    const attendu = levelsForCareer(carriere, CATALOGUE).find((l) => l.niveau === 2)!.statut;
    expect([identitesDEmprunt(h, [], CATALOGUE), identitesDEmprunt({ ...h, talents: [] }, [], CATALOGUE)]).toEqual([[attendu], []]);
  });

  it('la couverture de sa Carrière prête son Statut partout, et sa Classe aux Événements tant qu’il ne fréquente pas les criminels (DSLF 039 l.29, l.39)', () => {
    const couvert = garanti(collectionDuCatalogue('careers', CATALOGUE).find((c) => c.couverture), 'couverture', 'carrière');
    const { statut: honnete, class: classe, sauf } = couvert.couverture!;
    const h = { ...de(ouvert({ carriere: couvert.id })), talents: [] };
    const vus = (qui: Combatant) => [couvert.class.id, classe.id].map((id) => viseLaClasse({ classes: [id] }, qui, CATALOGUE));
    expect(identitesDEmprunt(h, [], CATALOGUE)).toEqual([honnete]);
    expect([vus(h), ...sauf.map((t) => vus({ ...h, talents: [{ talentId: t.id, spec: t.spec, times: 1 }] }))]).toEqual([[false, true], ...sauf.map(() => [true, false])]);
  });

  it('établie, elle vaut dans les sous-régions de la sienne', () => {
    const banc = ouvert();
    jouer(banc, EMPRUNTER, { identite: huppee(banc).id }, true);
    clore(banc);
    expect([identitesDEmprunt(de(banc), ['bois-de-test', REGION] as never, CATALOGUE).length, identitesDEmprunt(de(banc), ['bois-de-test'] as never, CATALOGUE).length]).toEqual([1, 0]);
  });

  it('un second Niveau du Talent désigne une autre Carrière, jamais la même', () => {
    const [une, autre] = catalogueSpecs('talent', TALENT, CATALOGUE);
    const h = { ...de(ouvert()), talents: [{ talentId: TALENT, spec: une, times: 1 }] };
    h.characteristics = { ...h.characteristics, intelligence: 45 };
    expect([(refusDeLaPrise(h, { id: TALENT, spec: une }, CATALOGUE)?.motif ?? null), (refusDeLaPrise(h, { id: TALENT, spec: autre }, CATALOGUE)?.motif ?? null)]).toEqual(['talentMax', null]);
    const portant = collectionDuCatalogue('careerLevels', CATALOGUE).flatMap((n) => n.talents).filter((x) => 'id' in x && x.id === TALENT);
    expect(portant.length).toBeGreaterThan(0);
    expect(portant.every((x) => 'choix' in x && x.choix === 'toutes')).toBe(true);
  });

  it('s’apprend hors carrière pour la Carrière choisie', () => {
    const banc = ouvert({ carriere: 'soldat' });
    const [spec] = catalogueSpecs('talent', TALENT, CATALOGUE);
    const cle = cleDuTalentAApprendre({ id: TALENT, spec });
    expect(learnOptionOf(de(banc), cle, CATALOGUE)).toMatchObject({ id: TALENT, spec });
    expect(learnOptionOf(de(banc), TALENT, CATALOGUE)).toBeUndefined();
  });

  it('en 5e, le Talent vaut à la banque et aux Revenus : Test Intermédiaire, au Statut prêté ; en 4e, non', () => {
    const essai = (coeur: '4e' | '5e') => {
      const catalogue = composer(livreDe(CATALOGUE), { coeur, regles: {} });
      const riche = catalogueSpecs('talent', TALENT, catalogue).find((c) => levelsForCareer(c, catalogue)[0].statut.tier === 'or')!;
      const banc = ouvert({ catalogue, plus: { progression: coeur === '5e' ? coeur : undefined, careerLevel: 1, talents: [{ talentId: TALENT, spec: riche, times: 1 }] } });
      const [identite] = identitesDuTalent(de(banc), catalogue);
      const revenus = activiteDeLEdition(de(banc), 'revenus', catalogue);
      const investir = devisDeDepot(banc.getState(), LUI, 'investir', 100).refus?.motif;
      pratiquer(banc.getState, LUI, revenus.id, coeur === '5e' ? { identite: identite.id } : {});
      const pa = activiteOuverte(banc.getState())!;
      return { bronze: investir === 'bankTierKo', difficulte: pa.difficulty, identite: pa.identite === identite.id };
    };
    expect(essai('4e')).toEqual({ bronze: true, difficulte: 'accessible', identite: false });
    expect(essai('5e')).toEqual({ bronze: false, difficulte: 'intermediaire', identite: true });
  });

  it('au Test social, le Statut prêté compte quand il vaut mieux que le sien', () => {
    const valeur = (spec?: string) => {
      const banc = ouvert({ plus: { talents: spec === undefined ? [] : [{ talentId: TALENT, spec, times: 1 }] } });
      banc.setState((s) => ({ party: s.party.slice(0, 1), interlude: null }));
      runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'charme' }, difficulty: 'intermediaire', vsStatus: { tier: 'argent', standing: 5 } }, EMPTY_FLOW, EMPTY_FLOW));
      return testOuvert(banc.getState())!.skillValue;
    };
    const statutDe = (c: string) => levelsForCareer(c, CATALOGUE)[0].statut;
    const offertes = catalogueSpecs('talent', TALENT, CATALOGUE);
    const [riche, pauvre] = [offertes.find((c) => statutDe(c).tier === 'or')!, offertes.find((c) => statutDe(c).tier === 'bronze' && statutDe(c).standing === 0)!];
    expect(valeur(riche)).toBeGreaterThan(valeur());
    expect(valeur(pauvre)).toBe(valeur());
  });

  it('ratée, elle n’existe pas ; sans identité choisie, refusée', () => {
    const banc = ouvert();
    jouer(banc, EMPRUNTER, { identite: huppee(banc).id }, false, -1);
    clore(banc);
    expect(statut(banc, REGION)).toEqual([]);
    expect(refus(ouvert(), EMPRUNTER)).toEqual({ motif: 'choixAFaire', choix: 'identite' });
  });
});
