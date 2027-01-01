import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
/**
 * L'INTERMÈDE D'UN HÉROS 5E, sans store (#5277) : il voit les Endeavours du CRB, pas les Activités du LDB, et le héros
 * 4e l'inverse ; un supplément est offert aux deux. Income 5e rend la moitié sur un échec, sans le zéro du LDB ; le
 * d100 d'un placement le perd à son taux ou moins ; à la clôture, sous la règle `argent-a-gaspiller`, l'argent restant
 * est perdu sauf ce que le retrait apporte et le héros sans Income garde une pièce de son Échelon ; sans elle, rien n'est
 * gaspillé, sans pièce ; le héros au dernier Niveau sans Income passe le Test de gain, dont l'échec coûte un
 * Standing que l'Income suivant rend.
 * CRB 116 l.3-35 ; CRB 047 l.93 ; CRB 048 l.17-25, l.51-64, l.139-157, l.174-178 ; LDB 08 l.110 ; MyEdO/game#7129
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { avecActiviteRecomposee, capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { composerLeJeu } from '../hote/catalogue';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { avanceEtapeCascade, draineEtapes, poseSansEffet, tomberLesDes } from './cascade.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass, type Money } from '../engine/money';
import { actorStatus } from '../engine/social';
import { coutDUnJour } from '../engine/trainDeVie';
import { activityById } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import { avecActivite } from '../engine/activiteMer.testkit';
import { interludeCatalog } from './interlude/catalogue';
import { type BankDeposit } from './interlude/etat';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { pratiquer, activiteOuverte, issueDActivite, idDeLActivite, faireConnaitreUnLieu } from './interlude.testkit';
import { jouerLOpDIntermede } from './opsDIntermede';
import type { Combatant } from '../engine/types';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };
const DIX_CO: Money = { gold: 10, silver: 0, brass: 0 };

/** Un héros de `careerId` au Niveau `careerLevel` ; `progression` absente : le modèle 4e. */
const heros = (careerId: string, careerLevel: number, progression?: '5e'): Combatant =>
  withBourseMoney({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'H', seed: 5277 }), careerLevel, progression }, DIX_CO, idsDeTest);

/** Le catalogue de la partie sous la règle `argent-a-gaspiller` (CRB 044 l.25 ; MyEdO/game#7129). */
const GASPILLER = composerLeJeu({ regles: { 'argent-a-gaspiller': true } });

/** Un banc à Altdorf sur `h`, sous `catalogue` s'il est donné, `semaines` d'intermède, dé d'Événement posé, tirage
 *  dénoué ; `bank` : ses dépôts. */
function apresLeTirage(h: Combatant, bank: BankDeposit[] = [], semaines = 1, catalogue?: Catalogue): Banc {
  const banc = ouvrirLeBanc({ ...(catalogue ? { catalogue } : {}), graine: 7, desFixes: true, etat: { party: [h], scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }), bank } });
  tirer(banc, semaines);
  return banc;
}
function tirer(banc: Banc, semaines = 1): void {
  banc.actions.ouvrirLInterlude(semaines);
  draineEtapes(banc.getState, 20, poseSansEffet);
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
}

const lui = (banc: Banc) => banc.getState().party[0];
const bourse = (banc: Banc) => toBrass(bourseOf(lui(banc)));

/** L'entrée `id`, dérivée de `modele`, au livre `book`. */
const auLivre = (modele: string, id: string, book: string, over: Partial<ActivityDef> = {}): ActivityDef =>
  ({ ...structuredClone(activityById(modele)!), id, source: { book, page: 1 }, ...over }) as ActivityDef;

describe('Catalogue par édition (CRB 116 l.3-35)', () => {
  const LDB = auLivre('dernieres-nouvelles', 'fx-ldb', 'livre-de-base');
  const CRB = auLivre('dernieres-nouvelles', 'fx-crb', 'core-rulebook-5e');
  const SUPPLEMENT = auLivre('dernieres-nouvelles', 'fx-supplement', 'aux-armes');
  const initial = etatInitialDuJeu();
  const offertes = (h: Combatant) => avecActivite(LDB, () => avecActivite(CRB, () => avecActivite(SUPPLEMENT, () =>
    interludeCatalog({ ...initial, ...avecLaPosition(initial, { lieu: lieuDeTest('altdorf') }) }, h).map((d) => d.id).filter((id) => id.startsWith('fx-')))));

  it('un héros 5e voit le CRB et le supplément, pas le LDB', () => {
    expect(offertes(heros('soldat-5e', 1, '5e'))).toEqual(['fx-crb', 'fx-supplement']);
  });

  it('un héros 4e voit le LDB et le supplément, pas le CRB', () => {
    expect(offertes(heros('soldat', 1))).toEqual(['fx-ldb', 'fx-supplement']);
  });

  it('le geste d’un héros 5e sur une Activité du LDB est refusé, et son verdict le dit : aucun jet, aucune Activité dépensée', () => {
    avecActivite(LDB, () => {
      const banc = apresLeTirage(heros('soldat-5e', 1, '5e'));
      expect(refusDeLActivite(banc.getState(), lui(banc).id, LDB)).toEqual({ motif: 'activiteFermee', activite: LDB.label });
      pratiquer(banc.getState, lui(banc).id, 'fx-ldb');
      expect(activiteOuverte(banc.getState())).toBeNull();
      expect(banc.getState().interlude!.perHero[lui(banc).id].left).toBe(banc.getState().interlude!.perHero[lui(banc).id].granted);
    });
  });
});

it('une Activité sous une règle optionnelle ne se propose ni ne s’ouvre sans elle (HEPG 16 l.15)', () => {
  const SOUS_REGLE = auLivre('dernieres-nouvelles', 'fx-sous-regle', 'aux-armes', { gatedByRule: { id: 'argent-a-gaspiller' } });
  const lue = (active: boolean) => avecActivite(SOUS_REGLE, () => {
    const s = apresLeTirage(heros('soldat', 1), [], 1, composerLeJeu({ regles: { 'argent-a-gaspiller': active } })).getState();
    return [interludeCatalog(s, s.party[0]).some((d) => d.id === SOUS_REGLE.id), refusDeLActivite(s, s.party[0].id, SOUS_REGLE)?.motif];
  });
  expect([lue(false), lue(true)]).toEqual([[false, 'activiteFermee'], [true, undefined]]);
});

describe('Income : un échec rend la moitié (CRB 048 l.153), là où le LDB tombe à zéro sur un Échec Stupéfiant (LDB 08 l.110)', () => {
  /** Les bandes de chaque livre, telles que leur texte les donne. */
  const gagne = (pct: number) => ({ kind: 'effet', effet: { type: 'revenus', pct } }) as const;
  const auTest = { kind: 'test', test: { aComposer: 'gain', difficulty: 'accessible' }, reussite: gagne(100) } as const;
  const INCOME = auLivre('revenus', 'fx-income', 'core-rulebook-5e', { flow: { ...auTest, echec: gagne(50) } });
  const REVENUS = auLivre('revenus', 'fx-revenus', 'livre-de-base', {
    flow: { ...auTest, echec: { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: 'stupefiant' }, alors: gagne(0), sinon: gagne(50) } },
  });

  /** Le gain d'Income de `h` sur `def`, jet posé à `success`/`sl`, tirage du gain à graine fixe. */
  function gain(def: ActivityDef, h: Combatant, success: boolean, sl: number): number {
    return avecActivite(def, () => {
      const banc = apresLeTirage(h);
      banc.actions.ensemencerLeTirage(42);
      pratiquer(banc.getState, lui(banc).id, def.id);
      banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
      banc.setState((s) => issueDActivite(s, { roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(sl) }));
      banc.actions.jetValider('cascade');
      tomberLesDes(banc.getState);
      return banc.getState().interlude!.perHero[lui(banc).id].revenueBrass ?? 0;
    });
  }

  it('5e : Échec Stupéfiant = la moitié du gain, arrondie à l’inférieur', () => {
    const plein = gain(INCOME, heros('tueur-5e', 1, '5e'), true, 1);
    expect(plein, 'témoin : un gain').toBeGreaterThan(1);
    expect(gain(INCOME, heros('tueur-5e', 1, '5e'), false, -6)).toBe(Math.floor(plein / 2));
  });

  it('4e : Échec = la moitié, Échec Stupéfiant = rien', () => {
    const plein = gain(REVENUS, heros('soldat', 1), true, 1);
    expect(plein, 'témoin : un gain').toBeGreaterThan(1);
    expect([gain(REVENUS, heros('soldat', 1), false, -5), gain(REVENUS, heros('soldat', 1), false, -6)]).toEqual([Math.floor(plein / 2), 0]);
  });
});

describe('Banking : le d100 du retrait d’un placement, par la porte des jets (CRB 048 l.59)', () => {
  /** Un Soldat 5e de Niveau 2 (Argent) qui retire son placement de 10 CO au taux 6 sur le d100 `de`. */
  function retrait(de: number): Banc {
    const h = heros('soldat-5e', 2, '5e');
    const banc = apresLeTirage(h, [{ uid: 'placement', heroId: h.id, kind: 'investir', brass: 2400, rate: 6 }], 1, GASPILLER);
    banc.actions.retirerDeLaBanque('placement');
    expect(banc.getState().pendingCascade?.participants.map((p) => [p.kind, p.target]), 'le d100 est une étape de la porte').toEqual([['deBancaire', 6]]);
    avanceEtapeCascade(banc.getState, () => de);
    return banc;
  }

  it('6 : le placement est perdu', () => {
    const banc = retrait(6);
    expect([banc.getState().bank, banc.getState().interlude!.perHero[lui(banc).id].retraitsBrass ?? 0]).toEqual([[], 0]);
  });

  it('7 : la mise et ses intérêts (10 CO à 6 % = 12 s, CRB 048 l.66), gardés au-delà du gaspillage (règle `argent-a-gaspiller`)', () => {
    const banc = retrait(7);
    expect(banc.getState().interlude!.perHero[lui(banc).id].retraitsBrass).toBe(2400 + 144);
    banc.actions.fenetreValider('interlude');
    expect(bourse(banc), 'Money to Burn : les 10 CO de la bourse partent, le retrait reste, plus la pièce d’Argent sans Income').toBe(2544 + 12);
  });
});

describe('Clôture sous la règle `argent-a-gaspiller` : Money to Burn et Hardly Working (CRB 047 l.93, CRB 048 l.174-178)', () => {
  it('5e sans Income : la bourse part, une pièce de son Échelon reste (1 s pour l’Argent)', () => {
    const banc = apresLeTirage(heros('soldat-5e', 2, '5e'), [], 1, GASPILLER);
    expect(devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).revenus).toEqual([{ heroId: lui(banc).id, brass: 12 }]);
    banc.actions.fenetreValider('interlude');
    expect(bourse(banc)).toBe(12);
  });

  it('5e sans Income, Échelon de Bronze : 1 sou', () => {
    const banc = apresLeTirage(heros('tueur-5e', 1, '5e'), [], 1, GASPILLER);
    banc.actions.fenetreValider('interlude');
    expect(bourse(banc)).toBe(1);
  });

  it('4e sans Revenus : rien ne reste', () => {
    const banc = apresLeTirage(heros('soldat', 2), [], 1, GASPILLER);
    banc.actions.fenetreValider('interlude');
    expect(bourse(banc)).toBe(0);
  });
});

describe('Clôture sans la règle `argent-a-gaspiller` : ni Money to Burn ni sa pièce restante (CRB 048 l.176 ; MyEdO/game#7129)', () => {
  it('5e sans Income : la bourse ne paie que le repos de clôture, au coût d’un jour du Statut (LDB 57 l.36), aucune pièce créditée', () => {
    const banc = apresLeTirage(heros('soldat-5e', 2, '5e'));
    const avant = bourse(banc);
    const devis = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    expect([devis.gaspille, devis.revenus]).toEqual([0, []]);
    banc.actions.fenetreValider('interlude');
    expect([avant, bourse(banc)]).toEqual([toBrass(DIX_CO), toBrass(DIX_CO) - devis.jours * coutDUnJour(lui(banc), banc.getState().catalogue)]);
  });
});

describe('Burdens of Power : au dernier Niveau sans Income, le Test de gain (CRB 048 l.17-25)', () => {
  /** Tueur 5e de Niveau 4 (Bronze 2), clôture sans Income, Test de gain posé à `de`. */
  function cloture(banc: Banc, de: number): void {
    expect(devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).testsDeGain, 'le devis annonce le Test').toEqual([lui(banc).id]);
    banc.actions.fenetreValider('interlude');
    expect(banc.getState().pendingCascade?.participants.map((p) => p.kind), 'le Test est une étape de la porte').toEqual(['chargesDuPouvoir']);
    avanceEtapeCascade(banc.getState, () => de);
  }

  it('réussi : aucun Standing perdu, aucun gain, la seule pièce de Hardly Working (règle `argent-a-gaspiller`)', () => {
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'), [], 1, GASPILLER);
    cloture(banc, 1);
    expect([actorStatus(lui(banc)), lui(banc).careerLevel, bourse(banc)]).toEqual([{ tier: 'bronze', standing: 2 }, 4, 1]);
  });

  it('raté : Standing −1 pour de bon ; raté encore, à 0, le Niveau descend', () => {
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'));
    cloture(banc, 100);
    expect([actorStatus(lui(banc)), lui(banc).careerLevel]).toEqual([{ tier: 'bronze', standing: 1 }, 4]);
    tirer(banc);
    cloture(banc, 100);
    expect(lui(banc).careerLevel).toBe(3);
  });

  /** MUTATION : `entrepris` ôté de `chargesDuPouvoir` (`interlude/cloture.ts`) : rouge. */
  it.each([[1, 2], [98, 1]])('aux Vapeurs, un Calme au dé %i précède le Test réussi : Standing %i (VDM 75 l.211)', (calme, standing) => {
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'));
    applyOps(lui(banc), [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    cloture(banc, 1);
    avanceEtapeCascade(banc.getState, () => calme);
    expect(actorStatus(lui(banc))).toEqual({ tier: 'bronze', standing });
  });

  it('les devoirs du rang levés (op `devoirsDuPouvoirLeves`) : aucun Test de gain à la clôture (Lustria 86 l.100)', () => {
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'));
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'devoirsDuPouvoirLeves' }, [lui(banc).id]);
    expect(devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).testsDeGain).toEqual([]);
  });

  it('là où le jeu ferme les Revenus : aucun Test de gain à la clôture (MyEdO/game#7875)', () => {
    const catalogue = composerLeJeu({ regles: {}, modifications: { activities: { 'revenus-5e': { contexts: [] } } } });
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'), [], 1, catalogue);
    expect(devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).testsDeGain).toEqual([]);
  });

  it('l’Income d’après rend le Standing perdu, jusqu’au maximum du Niveau', () => {
    const INCOME = auLivre('revenus', 'fx-income', 'core-rulebook-5e');
    const banc = apresLeTirage(heros('tueur-5e', 4, '5e'));
    cloture(banc, 100);
    avecActiviteRecomposee(banc, INCOME, () => {
      for (let i = 0; i < 2; i++) {
        tirer(banc);
        pratiquer(banc.getState, lui(banc).id, 'fx-income');
        banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
        banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(1) }));
        banc.actions.jetValider('cascade');
        tomberLesDes(banc.getState);
        expect(actorStatus(lui(banc)), `Income ${i + 1}`).toEqual({ tier: 'bronze', standing: 2 });
        banc.actions.fenetreValider('interlude');
      }
    });
  });
});

describe('Raise Reputation, sans Test : le gain maximal d’Income dépensé, Standing +1 pour l’aventure suivante (CRB 048 l.184-188)', () => {
  it('Tueur 5e de Niveau 1 (Bronze 2) : 2 × 20 sous dépensés, aucun jet, une Activité ; Bronze 3 après la clôture', () => {
    const REPUTATION = auLivre('reputation-5e', 'fx-reputation', 'core-rulebook-5e');
    avecActivite(REPUTATION, () => {
      const banc = apresLeTirage(heros('tueur-5e', 1, '5e'));
      const { granted } = banc.getState().interlude!.perHero[lui(banc).id];
      pratiquer(banc.getState, lui(banc).id, 'fx-reputation');
      expect([activiteOuverte(banc.getState()), bourse(banc), banc.getState().interlude!.perHero[lui(banc).id].left]).toEqual([null, 2400 - 40, granted - 1]);
      banc.actions.fenetreValider('interlude');
      expect(actorStatus(lui(banc))).toEqual({ tier: 'bronze', standing: 3 });
    });
  });
});

describe('Raise Reputation, sans Test : la dépense dite par son fait d’argent, à la source de l’Activité (CRB 048 l.188)', () => {
  it('le journal du geste reçoit EXACTEMENT le fait d’argent du coût et la prise de l’offre, le Standing attend la clôture', () => {
    const REPUTATION = auLivre('reputation-5e', 'fx-reputation', 'core-rulebook-5e');
    avecActivite(REPUTATION, () => {
      const banc = apresLeTirage(heros('tueur-5e', 1, '5e'));
      const journal = capterLesEntrees(banc);
      pratiquer(banc.getState, lui(banc).id, 'fx-reputation');
      expect(journal).toEqual([
        entreeDeFait(lui(banc), faitDArgent(lui(banc), -40), { entite: { kind: 'activite', id: 'fx-reputation' } }),
        { sorte: 'geste', acteur: { id: lui(banc).id, nom: nomDe(lui(banc)) }, geste: { verbe: 'accepterLOffre', offre: REPUTATION.label } },
      ]);
      expect(banc.getState().interlude!.perHero[lui(banc).id].closeOps?.flatMap((lot) => lot.ops)).toEqual([{ op: 'statusMod', amount: 1, pourLaProchaineAventure: 'pendant' }]);
    });
  });
});

describe('Clôture sous la règle `argent-a-gaspiller` : le gaspillage et les Revenus dits par le fait d’argent de chaque héros, à leur source (LDB 23 l.15, l.189)', () => {
  it('120 sous gaspillés par h1, 50 sous de Revenus pour h2 : le journal reçoit EXACTEMENT ces deux faits d’argent', () => {
    const h1 = { ...heros('soldat', 1), id: 'h1' };
    const h2 = { ...withBourseMoney(heros('soldat', 1), { gold: 0, silver: 0, brass: 0 }, idsDeTest), id: 'h2', label: 'H2' };
    const banc = ouvrirLeBanc({ catalogue: GASPILLER, graine: 7, desFixes: true, etat: { party: [h1, h2], scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }), bank: [] } });
    tirer(banc);
    banc.setState((s) => ({
      party: s.party.map((h) => withBourseMoney(h, h.id === 'h1' ? { gold: 0, silver: 10, brass: 0 } : { gold: 0, silver: 0, brass: 0 }, idsDeTest)),
      interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, h1: { ...s.interlude!.perHero.h1, revenueBrass: 0, didRevenus: true }, h2: { ...s.interlude!.perHero.h2, revenueBrass: 50, didRevenus: true } } },
    }));
    const journal = capterLesEntrees(banc);
    banc.actions.fenetreValider('interlude');
    const [p1, p2] = banc.getState().party;
    expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'argent')).toEqual([
      entreeDeFait(p1, faitDArgent(p1, -120), { libelle: t('if.gaspillage') }),
      entreeDeFait(p2, faitDArgent(p2, 50), { entite: { kind: 'activite', id: 'revenus' } }),
    ]);
  });
});

describe('Foment Dissent : deux Endeavours, et un Income pour l’Agitator (CRB 048 l.131)', () => {
  const DISSENSION = auLivre('semer-dissension-5e', 'fx-dissension', 'core-rulebook-5e');
  /** Le repérage de `h` sur deux semaines (deux Endeavours, CRB 048 l.5), jet posé à `success`. */
  function reperage(h: Combatant, success: boolean): Banc {
    const banc = apresLeTirage(h, [], 2);
    pratiquer(banc.getState, lui(banc).id, 'fx-dissension', { cible: faireConnaitreUnLieu(banc) });
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: success ? 10 : 99, success: verdictFixe(success), sl: drFixe(success ? 1 : -2) }));
    banc.actions.jetValider('cascade');
    return banc;
  }

  it('le repérage dépense deux Activités', () => {
    avecActivite(DISSENSION, () => {
      const banc = reperage(heros('soldat-5e', 1, '5e'), true);
      const st = banc.getState().interlude!.perHero[lui(banc).id];
      expect(st.granted - st.left).toBe(2);
    });
  });

  it('une seule Activité restante : le repérage est refusé', () => {
    avecActivite(DISSENSION, () => {
      const banc = apresLeTirage(heros('soldat-5e', 1, '5e'), [], 2);
      const id = lui(banc).id;
      banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [id]: { ...s.interlude!.perHero[id], left: 1 } } } }));
      pratiquer(banc.getState, id, 'fx-dissension', { cible: faireConnaitreUnLieu(banc) });
      expect([activiteOuverte(banc.getState()), banc.getState().interlude!.perHero[id].left]).toEqual([null, 1]);
    });
  });

  it('repérage raté : l’Agitator touche un Income, le Soldat rien', () => {
    avecActivite(DISSENSION, () => {
      const revenus = (careerId: string) => { const banc = reperage(heros(careerId, 1, '5e'), false); return !!banc.getState().interlude!.perHero[lui(banc).id].didRevenus; };
      expect([revenus('agitateur-5e'), revenus('soldat-5e')]).toEqual([true, false]);
    });
  });
});
