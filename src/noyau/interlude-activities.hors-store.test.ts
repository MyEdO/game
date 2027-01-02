/**
 * Activités d'interlude (LDB 23) : Revenus (LDB 08 l.105-120), Artisanat (Test étendu, matériaux
 * ¼ prix, achèvement → objet avec qualités), Opérations bancaires (invest/planque), blocages
 * d'événements par Classe.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe, tomberLesDes } from './cascade.testkit';
import { createHero } from '../engine/character';
import { CHAR_KEYS, type Combatant } from '../engine/types';
import { toBrass, fromBrass, priceToMoney, PA_PER_CO } from '../engine/money';
import { nomDe } from '../engine/nom';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { findTrappingById } from '../data';
import { setDesFixes } from '../engine/fixedDie';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import { testScene } from '../scenes/scene.testkit';
import { t } from '../i18n';
import { outiller, pratiquer, expertDeTest, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { depenserDesActivites, jouerLOpDIntermede } from './opsDIntermede';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { entreeDeCompte, type EntreeDuJournal } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { testOuvert } from './testDeScene.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
// (les tests Apprentissage/commande utilisent les actions du noyau et les données réelles)

describe('Activités d’interlude (LDB 23)', () => {
  beforeEach(() => {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [a] });
    banc.getState().lancerLaScene(testScene());
    verserEnBourse(banc.getState, banc.setState, banc.getState().party[0].id, fromBrass(2000));
    banc.getState().ensemencerLeTirage(13);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
  });

  /** Des Caractéristiques qui gardent la cible d'un Test au-dessus de 1 sous ses malus. */
  const loinDuPlancher = (h: Combatant) => { for (const k of CHAR_KEYS) h.characteristics[k] = 80; };
  function hero() { return banc.getState().party[0]; }
  function st() { return banc.getState().interlude!.perHero[hero().id]; }

  it('Revenus : modale → jet → Appliquer crédite revenueBrass (crédit DIFFÉRÉ, LDB 23 l.189) et consomme l’Activité', () => {
    // RAW : « Sur un succès, vous gagnez l'argent indiqué » (LDB 08 l.110) ; l'argent « vous est
    // seulement remis une fois que vous avez disposé de l'argent de votre dernière aventure »
    // (LDB 23 l.189) → jamais dans `money`, seulement `revenueBrass`. Revenus maintient le Statut (l.191).
    // Neutralise un éventuel blocage d'événement pour CE test (on teste le flux, pas l'événement).
    const itl = banc.getState().interlude!;
    itl.perHero[hero().id] = { ...st(), modificateurs: undefined, left: 2 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    const moneyBefore = toBrass(partyMoneyTotal(banc.getState));
    pratiquer(banc.getState, hero().id, 'revenus');
    const pa = activiteOuverte(banc.getState());
    expect(pa?.activityId).toBe('revenus');
    expect(pa?.difficulty).toBe('accessible'); // « Test Spectaculaire Accessible (+20) » (LDB 08 l.110) — Spectaculaire = Test à DR ordinaire (LDB 12 l.172), PAS étendu
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    // Force un succès propre (déterminisme du gain testé côté moteur).
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState); // le dé du gain
    expect(activiteOuverte(banc.getState())).toBeNull();
    const after = st();
    expect(after.didRevenus).toBe(true);
    expect(after.left).toBe(1);
    expect(after.revenueBrass).toBeGreaterThan(0);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(moneyBefore); // crédit DIFFÉRÉ : la bourse n'a pas bougé
  });

  it('Revenus bloqués par l’événement (classe ou *) : la modale ne s’ouvre pas', () => {
    jouerLOpDIntermede(banc.getState, banc.setState, { op: 'revenusInterdits' }, [hero().id]);
    pratiquer(banc.getState, hero().id, 'revenus');
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'incomeBlocked', qui: nomDe(hero()) });
  });

  it('dépense par le groupe au-delà de ses Activités : refusée avec le compte, aucun budget touché (CRB 047 l.85)', () => {
    const { interlude } = banc.getState();
    const total = Object.values(interlude!.perHero).reduce((n, h) => n + h.left, 0);
    expect(jouerLOpDIntermede(banc.getState, banc.setState, { op: 'activitesDuGroupe', n: total + 1 }, [hero().id]))
      .toEqual([{ sorte: 'refus', raison: { motif: 'activitesDuGroupeManquantes', total, n: total + 1 } }]);
    expect(banc.getState().interlude).toBe(interlude);
  });

  it('dépense des Activités : N retirées en une écriture avec le patch, un budget insuffisant crie (LDB 23 l.5)', () => {
    const itl = banc.getState().interlude!;
    banc.setState({ interlude: { ...itl, perHero: { ...itl.perHero, [hero().id]: { ...st(), left: 2 } } } });
    depenserDesActivites(banc.getState, banc.setState, hero().id, 2, { didRevenus: true });
    expect(st()).toMatchObject({ left: 0, didRevenus: true });
    expect(() => depenserDesActivites(banc.getState, banc.setState, hero().id)).toThrow(/insuffisant/);
    expect(st().left).toBe(0);
  });

  it('Artisanat : engager paie ¼ du prix (LDB 23 l.74) ; le Test étendu cumule ; l’achèvement crée l’objet qualifié', () => {
    // RAW l.74 : « les matières premières […] coûteront un quart du prix de l'équipement, et devront
    // être achetées avant le début de l'Activité » ; l.76 : « Test étendu de Métier » ; l.100 : « Chaque
    // Activité […] vous permet d'effectuer un lancer pour votre Test étendu ».
    const h = hero();
    h.skills.push({ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 10 });
    outiller(h);
    const itl0 = banc.getState().interlude!;
    itl0.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl0, modificateurs: undefined } });
    const quarter = Math.max(1, Math.floor(toBrass(priceToMoney(findTrappingById('dague')!.price)) / 4));
    const before = toBrass(partyMoneyTotal(banc.getState));
    pratiquer(banc.getState, h.id, 'craft', { ouvrage: 'dague', qualites: ['solide'] });
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before - quarter);
    expect(hero().ouvrages?.map((o) => o.objet?.id)).toEqual(['dague']);
    pratiquer(banc.getState, h.id, 'craft');
    expect(activiteOuverte(banc.getState())?.activityId).toBe('craft');
    expect(activiteOuverte(banc.getState())?.extendedDrTarget).toBeGreaterThan(0); // Test étendu : cible de DR peuplée
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(activiteOuverte(s)!.extendedDrTarget!) }));
    const debut = banc.getState().journal.length;
    banc.getState().jetValider('cascade');
    expect(banc.getState().journal.slice(debut).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'possession' ? [[e.fait.cible, e.fait.valeur, e.fait.objet, e.source]] : [])),
      'l’ouvrage achevé dit +1 de l’objet créé, sous l’Artisanat').toEqual([[h.id, 1, { trapping: 'dague', nom: findTrappingById('dague')!.label }, { entite: { kind: 'activite', id: 'craft' } }]]);
    const after = st();
    expect(hero().ouvrages).toBeUndefined();
    expect(after.left).toBe(2);
    const made = hero().items?.find((i) => i.label === 'Dague' && (i.qualities ?? []).some((q) => q.id === 'solide'));
    expect(made).toBeTruthy();
  });

  it('Banque : invest interdit à l’échelon Bronze ; la planque débite et consomme l’Activité', () => {
    const itl = banc.getState().interlude!;
    itl.perHero[hero().id] = { ...st(), modificateurs: undefined, left: 2 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    hero().career = 'Agitateur'; // Pamphlétaire (niv.1) = Bronze 1 → invest refusé
    hero().careerLevel = 1;
    banc.getState().deposerALaBanque(hero().id, 'investir', 120);
    expect(banc.getState().bank).toHaveLength(0);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'bankTierKo', qui: nomDe(hero()) });
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().deposerALaBanque(hero().id, 'planque', 120);
    expect(banc.getState().bank).toHaveLength(1);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before - 120);
    expect(st().left).toBe(1);
  });

  it('Banque, placement (LDB 23 l.166) : sans Indice choisi, un d10 de monde le tire et le dépôt se constitue à sa chute ; choisi, aucun dé ; refusé, ni dé ni débit', () => {
    const itl = banc.getState().interlude!;
    itl.perHero[hero().id] = { ...st(), modificateurs: undefined, left: 6 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    const bourse = () => toBrass(partyMoneyTotal(banc.getState));
    const avant = bourse();
    const src = { libelle: t('if.deBancaireTitre') };

    banc.getState().deposerALaBanque(hero().id, 'investir', 120);
    expect(banc.getState().pendingCascade?.participants.map((p) => [p.kind, p.worldOwner, p.de?.spec]), 'un seul d10, de monde').toEqual([['interetBancaire', true, { n: 1, sides: 10 }]]);
    expect([banc.getState().bank, bourse(), st().left], 'rien ne se débite ni ne se dépose avant sa chute').toEqual([[], avant, 6]);
    const debut = banc.getState().journal.length;
    draineCascade(banc.getState, 10, poseSurDeNonTombe(7));
    const [depot] = banc.getState().bank;
    expect(banc.getState().bank, 'le placement à l’Indice tombé').toEqual([{ uid: depot.uid, heroId: hero().id, kind: 'investir', brass: 120, rate: 7 }]);
    expect([bourse(), st().left], 'débité une fois, une Activité').toEqual([avant - 120, 5]);
    expect(banc.getState().journal.slice(debut).filter((e) => e.sorte === 'fait'), 'le débit puis le dépôt, son Indice').toEqual([
      { ...entreeDeFait(hero(), faitDArgent(hero(), -120), src), deFixe: true },
      { ...entreeDeFait(hero(), { genre: 'depot', cible: hero().id, camp: 'groupe', depot: 'investir', indice: 7, montant: 120, valeur: 1 }, src), deFixe: true },
    ]);

    banc.getState().deposerALaBanque(hero().id, 'investir', 120, 3);
    expect([banc.getState().pendingCascade, banc.getState().bank.map((d) => d.rate)], 'l’Indice choisi : aucun dé').toEqual([null, [7, 3]]);

    const refuse = (indice: number | undefined, raison: RaisonDuRefus) => {
      const solde = bourse();
      banc.getState().deposerALaBanque(hero().id, 'investir', 120, indice as never);
      expect([banc.getState().pendingCascade, banc.getState().bank.length, bourse(), banc.getState().refus?.raison], `refus ${raison.motif} : ni dé ni débit`).toEqual([null, 2, solde, raison]);
    };
    refuse(11, { motif: 'bankIndiceHorsBornes', indice: 11 });
    hero().career = 'Agitateur';
    hero().careerLevel = 1;
    refuse(undefined, { motif: 'bankTierKo', qui: nomDe(hero()) });
    expect(st().left).toBe(4);
  });

  it('Apprentissage particulier (LDB 23 l.64-70) : échec = PX et argent perdus « en vain » + acharnement +10 ; succès = Talent acquis', () => {
    // RAW l.66 : « dépensant en vain des PX et de l'argent » ; l.70 : « Tentez un Test Difficile (-20)
    // […] Sur un succès, vous avez appris le Talent. Sinon […] gagnez un modificateur de +10 pour
    // chaque tentative ratée ». Prix du tuteur (l.70) : « 2D10 pistoles d'argent par 100PX ».
    const h = hero();
    h.xp = 300;
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    verserEnBourse(banc.getState, banc.setState, h.id, fromBrass(5000));
    const moneyBefore = toBrass(partyMoneyTotal(banc.getState));
    pratiquer(banc.getState, h.id, 'learn', { talentId: 'chanceux', tuteur: 5 }); // id STABLE du Talent
    const pa = activiteOuverte(banc.getState())!;
    expect(pa.activityId).toBe('learn');
    expect(pa.difficulty).toBe('difficile'); // « Test Difficile (-20) »
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    // Échec forcé : PX/argent dépensés en vain, +10 cumulé.
    banc.setState((s) => issueDActivite(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-2) }));
    banc.getState().jetValider('cascade');
    expect(hero().xp).toBe(200);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(moneyBefore - 5 * 12); // tuteur payé MÊME sur échec
    expect(hero().echecsDApprentissage?.['chanceux']).toBe(1); // clé = id stable
    expect(banc.getState().journal.filter((e) => e.sorte === 'compte')).toEqual([
      entreeDeCompte({ flux: 'interlude', quoi: 'apprentissageRate', par: { id: h.id, nom: nomDe(h) }, talent: { id: 'chanceux' }, bonus: 10 }),
    ]);
    expect(hero().talents.some((t) => t.talentId === 'chanceux')).toBe(false);
    // Seconde tentative : succès → Talent acquis ; l'acharnement est un modificateur du Test (LDB 23 l.70).
    pratiquer(banc.getState, h.id, 'learn', { talentId: 'chanceux', tuteur: 5 });
    const reprise = activiteOuverte(banc.getState())!;
    expect([reprise.target, reprise.mods?.filter((m) => m.label === 'Acharnement').map((m) => m.value)]).toEqual([pa.target + 10, [10]]);
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(1) }));
    banc.getState().jetValider('cascade');
    expect(hero().talents.some((t) => t.talentId === 'chanceux')).toBe(true);
    expect(hero().xp).toBe(100);
  });

  it('Apprentissage particulier : le Test se jette sur la valeur de Test, États compris (LDB 16 l.125)', () => {
    const h = hero();
    h.xp = 300;
    loinDuPlancher(h);
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    verserEnBourse(banc.getState, banc.setState, h.id, fromBrass(5000));
    pratiquer(banc.getState, h.id, 'learn', { talentId: 'chanceux', tuteur: 5 });
    const sansEtat = activiteOuverte(banc.getState())!.target;
    banc.setState({ pendingCascade: null });
    projeterLesEtats(hero(), [{ id: 'sonne', value: 3 }]);
    pratiquer(banc.getState, h.id, 'learn', { talentId: 'chanceux', tuteur: 5 });
    expect(activiteOuverte(banc.getState())!.target, 'Sonné ×3 : −30').toBe(sansEtat - 30);
  });

  it('Recherche de savoir sans Savoir avancé : Intelligence Complexe, sur la valeur de Test, États compris (LDB 16 l.125)', () => {
    const h = hero();
    h.skills = h.skills.filter((k) => k.id !== 'savoir');
    loinDuPlancher(h);
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    pratiquer(banc.getState, h.id, 'recherche-de-savoir');
    const pa = activiteOuverte(banc.getState())!;
    expect(pa.difficulty, 'Complexe, un cran plus dur hors Classe Lettres (`difficultyBy` de son Test)').toBe('difficile');
    const sansEtat = activiteOuverte(banc.getState())!.target;
    banc.setState({ pendingCascade: null });
    projeterLesEtats(hero(), [{ id: 'sonne', value: 3 }]);
    pratiquer(banc.getState, h.id, 'recherche-de-savoir');
    expect(activiteOuverte(banc.getState())!.target, 'Sonné ×3 : −30').toBe(sansEtat - 30);
  });

  it('Passer commande : objet du stock ordinaire refusé ; Exotique payé maintenant, livré à l’interlude SUIVANT', () => {
    const h = hero();
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    verserEnBourse(banc.getState, banc.setState, h.id, fromBrass(999999));
    hero().expertConnu = expertDeTest(); // LDB 23 l.182
    banc.getState().commanderLObjet(h.id, 'dague'); // Commune → refus
    expect(banc.getState().pendingOrders).toHaveLength(0);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'orderInShops', objet: findTrappingById('dague')!.label, disponibilite: 'commune' });
    const exotic = findTrappingById('long-fusil-d-hochland'); // l'exemple du LDB (Exotique)
    if (!exotic || exotic.availability !== 'exotique') return; // garde : données absentes → couvert par le refus ci-dessus
    banc.getState().commanderLObjet(h.id, exotic.id);
    expect(banc.getState().pendingOrders).toEqual([{ genre: 'commande', heroId: h.id, articleId: exotic.id }]);
    expect(st().left).toBe(2);
    // Clôture + nouvel interlude : la commande est livrée.
    banc.getState().fenetreValider('interlude');
    banc.getState().ouvrirLInterlude(1);
    draineCascade(banc.getState); // les dés d'Événement sont des étapes de séquence : elle se joue avant les Activités
    expect(hero().items?.some((i) => i.label === exotic.label)).toBe(true);
    expect(banc.getState().pendingOrders).toHaveLength(0);
  });

  /** VDM 73 l.5 : le bâton enchanté « nécessite l'Activité Passer commande et coûte 15 CO », sans
   *  porter de Disponibilité — le chemin d'EXÉCUTION doit l'accepter, pas seulement le catalogue.
   *  Contre-épreuve hors commerce (sans prix) sur le même chemin. */
  it('Passer commande : bâton enchanté (sans Disponibilité, 15 CO) accepté ; hors commerce refusé', () => {
    const h = hero();
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 3 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    verserEnBourse(banc.getState, banc.setState, h.id, fromBrass(999999));
    hero().expertConnu = expertDeTest(); // LDB 23 l.182
    const before = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().commanderLObjet(h.id, 'baton-enchante|feu');
    expect(banc.getState().pendingOrders).toEqual([{ genre: 'commande', heroId: h.id, articleId: 'baton-enchante|feu' }]);
    expect(before - toBrass(partyMoneyTotal(banc.getState))).toBe(15 * PA_PER_CO);
    expect(st().left).toBe(2);
    for (const id of ['baton-enchante', 'licence-de-guilde', 'arme-improvisee', 'mains-nues']) {
      banc.getState().commanderLObjet(h.id, id);
      expect(banc.getState().pendingOrders, `${id} ne doit pas se commander`).toHaveLength(1);
    }
    expect(st().left).toBe(2); // aucun refus n'a consommé d'Activité
  });

  it('Banque : le d100 du retrait d’une planque passe par la porte ; au-dessus de 10 les fonds reviennent APRÈS le gaspillage, à 10 ou moins ils sont perdus (LDB 23 l.168-170 ; CRB 048 l.64)', () => {
    for (const [de, rendu] of [[11, 240], [10, 0]] as const) {
      const itl = banc.getState().interlude!;
      itl.perHero[hero().id] = { ...st(), modificateurs: undefined, left: 2, retraitsBrass: 0 };
      banc.setState({ interlude: { ...itl }, bank: [{ uid: 'depot-1', heroId: hero().id, kind: 'planque', brass: 240, rate: 0 }] });
      const before = toBrass(partyMoneyTotal(banc.getState));
      banc.getState().retirerDeLaBanque('depot-1');
      expect(banc.getState().pendingCascade?.participants.map((p) => [p.kind, p.target]), 'le dé est une étape de la porte').toEqual([['deBancaire', 10]]);
      const debut = banc.getState().journal.length;
      draineCascade(banc.getState, 10, () => de);
      expect(banc.getState().bank).toHaveLength(0);
      expect(toBrass(partyMoneyTotal(banc.getState)), 'la bourse ne bouge pas pendant l’interlude').toBe(before);
      expect(st().retraitsBrass, `d100 = ${de}`).toBe(rendu);
      const planque = { genre: 'depot', cible: hero().id, camp: 'groupe', depot: 'planque', montant: 240 } as const;
      const src = { libelle: t('if.deBancaireTitre') };
      const consequence: EntreeDuJournal[] = rendu
        ? [{ ...entreeDeFait(hero(), { ...planque, valeur: 0 }, src), deFixe: true }, { sorte: 'differe', echeance: 'cloture', fait: faitDArgent(hero(), rendu), nom: nomDe(hero()), deFixe: true }]
        : [{ ...entreeDeFait(hero(), { ...planque, valeur: -1 }, src), deFixe: true }];
      expect(banc.getState().journal.slice(debut).filter((e) => e.sorte === 'fait' || e.sorte === 'differe'), `d100 = ${de} : le fait dit la conséquence, la rangée dit le dé`).toEqual(consequence);
    }
  });

  // Correction coordinateur (2b) : seam `onOwnTestFailed` du chemin JOUEUR HORS combat (Activité d'interlude).
  it('Crampes abdominales : rater une Activité d’interlude → État Sonné (MSRC 56 l.9, cas RAW cardinal)', () => {
    const h = hero();
    h.diseases = [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }];
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 2 }; // neutralise un éventuel blocage d'événement
    banc.setState({ interlude: { ...itl, modificateurs: undefined }, party: [...banc.getState().party] });
    pratiquer(banc.getState, h.id, 'revenus');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    // Force un échec « normal ou pire » (DR ≤ −2) → palier 1 des Crampes = Sonné.
    banc.setState((s) => issueDActivite(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-2) }));
    banc.getState().jetValider('cascade');
    const after = banc.getState().party.find((c) => c.id === h.id)!;
    expect(after.conditions.some((c) => c.id === 'sonne')).toBe(true);
  });

  it('Crampes DR ≤ −4 : le sous-Test de FM (palier 2) d’un HÉROS s’ouvre dans la fenêtre du gain, pas inline', () => {
    const h = hero();
    h.characteristics['force-mentale'] = 40;
    h.diseases = [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }];
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 2 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined }, party: [...banc.getState().party], pendingCascade: null });
    pratiquer(banc.getState, h.id, 'revenus');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-4) }));
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);
    const p = banc.getState().pendingCascade!;
    // Le FM attend son dé derrière celui du gain, issue tue (garde de ré-entrance).
    expect(p.participants[p.cursor]).toMatchObject({ kind: 'testDeclenche', actorId: h.id, teste: { characteristic: 'force-mentale' }, result: null, meta: { issueTue: true } });
    const h2 = banc.getState().party.find((c) => c.id === h.id)!;
    expect(h2.conditions.some((c) => c.id === 'sonne')).toBe(true); // palier 1 (Sonné) inline
    expect(h2.conditions.some((c) => c.id === 'a-terre')).toBe(false); // palier 2 DIFFÉRÉ en modale (pas encore résolu)
  });

  it('Crampes et Mâchoires rejouent les gains légitimes dans la cascade de l’Activité', () => {
    setDesFixes(true);
    const h = hero();
    h.characteristics.endurance = 50;
    h.characteristics['force-mentale'] = 80;
    h.talents = [{ talentId: 'machoires-d-acier', times: 1 }];
    h.diseases = [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }];
    const itl = banc.getState().interlude!;
    itl.perHero[h.id] = { ...st(), modificateurs: undefined, left: 2 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined } });
    const get = banc.getState;
    const etape = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];

    pratiquer(get, h.id, 'revenus');
    get().jetLancer('cascade', idDeLActivite(get()));
    const cible = activiteOuverte(get())!.target;
    get().jetImposerLeResultat('cascade', (Math.floor(cible / 10) + 4) * 10 + 1, idDeLActivite(get()));
    expect(activiteOuverte(get())!.sl).toBe(-4);
    get().jetValider('cascade');
    expect(stacks(hero(), 'sonne')).toBe(1);
    tomberLesDes(get);
    expect(etape()).toMatchObject({ kind: 'choixDeclenche', actorId: h.id });
    expect(testOuvert(get())).toBeNull();
    get().jetRegler('cascade', 'choix', 'oui', etape().id);
    get().jetValider('cascade');

    const machoires = etape();
    expect(machoires).toMatchObject({ kind: 'testDeclenche', rollLabel: 'Résistance' });
    get().jetLancer('cascade', machoires.id);
    get().jetImposerLeResultat('cascade', (Math.floor(machoires.target! / 10) + 2) * 10 + 1, machoires.id);
    expect(etape().result?.sl).toBe(-2);
    get().jetValider('cascade');
    expect(stacks(hero(), 'sonne')).toBe(2);
    expect(etape()).toMatchObject({ kind: 'choixDeclenche', actorId: h.id });
    get().jetRegler('cascade', 'choix', 'non', etape().id);
    get().jetValider('cascade');

    const crampes = etape();
    expect(crampes).toMatchObject({ kind: 'testDeclenche', rollLabel: 'Force Mentale', meta: { issueTue: true } });
    get().jetLancer('cascade', crampes.id);
    get().jetImposerLeResultat('cascade', 1, crampes.id);
    get().jetValider('cascade');
    expect(stacks(hero(), 'sonne')).toBe(2);
    expect(stacks(hero(), 'a-terre')).toBe(0);
    expect(get().pendingLogQueue).toEqual([]);
  });
});

/**
 * #1874 C0 — le FM de palier 2 des Crampes (MSRC 53-56) jusqu'à SA CONSÉQUENCE, par le VRAI déclencheur
 * (Activité d'interlude ratée), avec QUATRE héros dont le malade n'est PAS le premier du groupe : la
 * branche d'échec pose À Terre sur le MALADE, et sur lui seul. La donnée n'est pas touchée — sa feuille
 * ne déclare pas de `on`, c'est la REPRISE qui sait sur qui la branche d'un Test SUBI tombe.
 */
describe('#1874 C0 — Crampes abdominales hors combat : À Terre sur le MALADE, pas sur le groupe', () => {
  beforeEach(() => {
    const party = [1, 2, 3, 4].map((i) => ({
      ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i }),
      id: `h${i}`,
    }));
    banc.setState({ party });
    banc.getState().lancerLaScene(testScene());
    banc.getState().ensemencerLeTirage(13);
    banc.getState().ouvrirLInterlude(3);
    draineCascade(banc.getState);
  });

  it('T6 — le malade est le 3ᵉ du groupe : lui seul tombe À Terre', () => {
    const malade = banc.getState().party[2];
    expect(malade.id, 'le sujet ne doit JAMAIS être `party[0]`').toBe('h3');
    malade.diseases = [{ id: 'colique-de-test', phase: 'active', symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 }];
    const itl = banc.getState().interlude!;
    // Période sans Événement : un Événement de groupe tiré par un camarade vaudrait aussi pour le malade.
    for (const id of Object.keys(itl.perHero)) itl.perHero[id] = { ...itl.perHero[id], modificateurs: undefined };
    itl.perHero[malade.id] = { ...itl.perHero[malade.id], left: 2 };
    banc.setState({ interlude: { ...itl, modificateurs: undefined }, party: [...banc.getState().party] });

    pratiquer(banc.getState, malade.id, 'revenus');
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    // Échec « désastreux » (DR ≤ −4) → palier 1 inline (Sonné) + palier 2 à sa suite dans la fenêtre du gain (Force Mentale).
    banc.setState((s) => issueDActivite(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-4) }));
    banc.getState().jetValider('cascade');
    tomberLesDes(banc.getState);

    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor], 'le FM de palier 2 se jette chez le malade').toMatchObject({ kind: 'testDeclenche', actorId: 'h3' });
    const autresAvant = JSON.stringify(banc.getState().party.filter((c) => c.id !== 'h3'));
    avanceEtapeCascade(banc.getState, () => 99);

    const apres = banc.getState().party;
    expect(apres.find((c) => c.id === 'h3')!.conditions.some((c) => c.id === 'a-terre'), 'À Terre sur le malade').toBe(true);
    expect(JSON.stringify(apres.filter((c) => c.id !== 'h3')), 'un camarade est tombé à la place du malade').toBe(autresAvant);
  });
});
