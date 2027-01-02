/** Les périls, les navires hostiles, le voyage rapide et la bourse du bord. */
import { lierLesTirages, tiragesDuFlow } from '../engine/tiragesDeFlow';
import { livreALaTable, rangeesDeVoyage } from '../engine/travelTables.testkit';
import { nombreDInscrits, shipboardSouls } from './registresDuBord';
import { sortirDeLaRencontre } from '../engine/conditions';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { findSeaHazard } from '../engine/seaPerils';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { runSeaDay } from './voyageEnMer/journee';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { vivreLEscale } from './evenementDePort.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe, tomberLesDes, draineCascade } from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { scoreDHumeur } from '../engine/seaVoyage';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { type Flow } from '../engine/flowCore';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Difficulty } from '../engine/types';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDeCompte } from '../engine/journal';
import { faitsDe } from '../engine/faits';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { checkBattleOver } from './combat/finDeCombat';
import { nomDuNavire } from './carriers';
import { provenanceDesNavires } from './planDeNavire';
import { NAVIRE_A_PORTE, navireAPorteDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { nomDe } from '../engine/nom';
import { livreAugmente, regle } from '../data/schemas/catalogue/catalogue';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { idDuTest, testAvec } from './testDeScene.testkit';
import { banc, carte, etatFrais, get, poserLeBanc, poserLesEvenements, DE_BORD, set } from '../navireFlow.testkit';
import { sansReperage } from '../engine/seaPerils.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { BOURSE_TRAPPING_ID } from '../engine/bourse';
import { isInanimate } from '../engine/structures';
import { centiemesDuButin } from './navirePris';
import { poserLInventaire } from '../engine/items/pose';

poserLeBanc();

describe('Périls et navires hostiles en grammaire (#1652 lot 4 — MDG 78-81, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  /** Un jour de traversée neuf où se joue `evenement` ; la conduite du jour précédent est abandonnée. */
  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ pendingCascade: null, travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string) => DE_BORD.find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const hail = () => get().pendingCascade?.participants.find((s) => s.kind === 'merPiratesSommation');
  const journal = () => get().journal.map((e) => texteRedige(e)).join('\n');

  it('la donnée porte la RAW : tourbillons, Rocher, équipages et grands canons, Vents favorables M +1, Marsouin 1d10 jours', () => {
    expect(consequence('maelstrom')).toEqual(surLeNavire([{ op: 'perilDeMer', tourbillon: { id: 'maelstrom' } }])); // MDG 79 l.57
    expect(consequence('puissant-vortex')).toEqual(surLeNavire([{ op: 'perilDeMer', tourbillon: { id: 'puissant-vortex' } }])); // MDG 79 l.60
    expect(consequence('langskip-skaeling')).toEqual(surLeNavire([{ op: 'navireHostile', navire: { id: 'langskip' }, crew: { id: 'humain', count: 45 } }])); // MDG 79 l.62
    expect(consequence('cogue-pirate')).toEqual(surLeNavire([{ // MDG 79 l.68
      op: 'navireHostile', navire: { id: 'cogue' }, crew: { id: 'humain', count: 25 }, chef: { id: 'jaego-roth' }, grandsCanons: 6, exigence: 'fouille',
      tributLivre: { // MDG 74 l.40, valeur maison
        kind: 'si', condition: { kind: 'regle', rule: { id: 'mer-moral-deplaisir-de-manann-au-tribut' }, value: true },
        alors: surLeNavire([{ op: 'jauge', jauge: { id: 'moral-d-equipage' }, facteur: { id: 'deplaisir-de-manann' } }]),
      },
    }]));
    expect(consequence('nemesis')).toBeUndefined(); // MDG 74 l.18-19 : rencontre de scénario
    expect(consequence('vents-favorables')).toEqual(surLeNavire([{ op: 'navireMod', m: 1, jusqua: 'evenementDeBord' }])); // MDG 75 l.27
    expect(consequence('marsouin-amical')).toEqual(surLeNavire([{ op: 'navireMod', evite: ['rocher', 'bas-fonds'], jusqua: { jours: { dice: { n: 1, sides: 10 } } } }])); // MDG 79 l.92
  });

  it('Vents favorables : M +1, levé au prochain événement de bord (MDG 79 l.91)', () => {
    jour('vents-favorables');
    expect(get().vessel!.modificateurs).toEqual([expect.objectContaining({ m: 1, jusqua: 'evenementDeBord' })]);
    jour('nemesis');
    expect(get().vessel!.modificateurs ?? []).toEqual([]);
  });

  it('Marsouin amical : la Collision soudaine (Rocher) est évitée pendant 1d10 jours, puis ne l’est plus (MDG 79 l.92, MDG 79 l.71)', () => {
    banc.recomposer(sansReperage(get().catalogue));
    jour('marsouin-amical');
    const [mod] = get().vessel!.modificateurs!;
    expect(mod).toMatchObject({ evite: ['rocher', 'bas-fonds'] });
    const pose = faitsDe(get().journal).find((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'navireMod');
    if (pose?.genre !== 'effet' || !('op' in pose) || pose.op.op !== 'navireMod' || typeof pose.op.jusqua !== 'object' || typeof pose.op.jusqua.jours !== 'number') {
      throw new Error('la pose du Marsouin dit ses jours tirés');
    }
    const { jours } = pose.op.jusqua;
    expect(pose).toMatchObject({ cible: get().vessel!.uid, valeur: 1, op: { evite: ['rocher', 'bas-fonds'] } });
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    expect(mod.jusqua).toBeGreaterThan(get().gameTime);
    expect(mod.jusqua).toBeLessThanOrEqual(get().gameTime + 10 * MINUTES_PER_DAY);
    const blessures = () => get().vessel!.wounds;
    const avant = blessures();
    jour('collision-soudaine');
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'perilDeMer', peril: 'rocher', evitePar: mod.label } });
    expect(blessures()).toBe(avant);
    set({ gameTime: (mod.jusqua as number) + 1 });
    jour('collision-soudaine');
    expect(blessures()).not.toBe(avant);
  });

  it('Marsouin amical : un péril qu’il ne nomme pas (Iceberg) n’est pas évité', () => {
    banc.recomposer(sansReperage(get().catalogue));
    jour('marsouin-amical');
    poserLesEvenements('bord', DE_BORD.map((e) => (e.id === 'collision-soudaine' ? { ...e, consequence: surLeNavire([{ op: 'perilDeMer', collision: { id: 'iceberg' } }]) } : e)));
    jour('collision-soudaine');
    expect(journal()).not.toContain('évité');
    expect(get().journal.some((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur < 0
      && e.source?.libelle === findSeaHazard('iceberg', get().catalogue)!.label)).toBe(true);
  });

  it.each([['maelstrom', 'maelstrom'], ['puissant-vortex', 'puissant-vortex']])('%s : la crise d’évasion du tourbillon s’ouvre (MDG 67 l.55-78)', (evenement, tourbillon) => {
    jour(evenement);
    expect(get().travelPlan!.sea!.crisis).toMatchObject({ kind: 'tourbillon', whirlpoolId: tourbillon, progress: 0 });
  });

  it('Cogue pirate : fuir, combattre ou se soumettre, fuir par défaut (MDG 79 l.68)', () => {
    jour('cogue-pirate');
    expect(hail()?.options?.map((o) => o.key)).toEqual(['fuir', 'combattre', 'soumettre']);
    expect(hail()?.defaultChoice).toBe('fuir');
  });

  it('Langskip skaeling : aucune extorsion, fuir ou combattre (MDG 79 l.62)', () => {
    jour('langskip-skaeling');
    expect(hail()?.options?.map((o) => o.key)).toEqual(['fuir', 'combattre']);
  });

  it('C17 — navire hostile moins nombreux et moins armé : il passe son chemin, une entrée sans objet à son nom (seuil `cible-vulnerable-pct`, maison ; #7051)', () => {
    const cat = get().catalogue;
    const hostile = { op: 'navireHostile', navire: { id: NAVIRE_A_PORTE }, crew: { id: BETE_DE_FIXTURE, count: 1 } };
    const langskip = { min: -200, max: -199, id: 'langskip-de-fixture', label: 'Langskip (fixture)', desc: 'Fixture.', consequence: surLeNavire([hostile]), source: { book: 'livre-de-base', page: 1 } };
    banc.recomposer(catalogueDeTest({
      ...livreALaTable(cat, 'bord', { entries: [...rangeesDeVoyage('bord', cat), langskip] }),
      'vehicles.json': [...cat['vehicles.json'], navireAPorteDuLivreDeTest()],
      'creatures.json': [...cat['creatures.json'], ...(LIVRE_DE_LA_BETE['creatures.json'] ?? [])],
      'planDeBestiaire.json': [...cat['planDeBestiaire.json'], ...(LIVRE_DE_LA_BETE['planDeBestiaire.json'] ?? [])],

    }));
    const j0 = get().journal.length;
    jour(langskip.id);
    expect(hail()).toBeUndefined();
    expect(get().journal.slice(j0).filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: 'Langskip (fixture)', raison: { op: 'navireHostile' } }]);
  });

  it('navire hostile mieux armé en grands canons : il attaque quel que soit l’effectif (Cogue, 6 grands canons)', () => {
    banc.recomposer(catalogueDuBanc({ 'cible-vulnerable-pct': 300 }));
    jour('cogue-pirate');
    expect(hail()).toBeDefined();
  });

  it('abordage : tout l’équipage RAW est en jeu, il monte par vagues de `abordage-taille-de-vague` à mesure que le pont se dégage (MDG 79 l.68)', () => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 4 }));
    jour('cogue-pirate');
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const coque = () => get().battle!.combatants.find((c) => c.id === 'enemy-enc-abordage-0')!;
    const vague = regle('abordage-taille-de-vague', get().catalogue);
    // 25 marins, Jaego Roth compris : 24 marins, dont une première vague à bord.
    expect(coque().reserveDAbordage).toEqual({ ref: 'humain', restant: 24 - vague, vague });
    const aBord = coque().crewIds!.length;
    for (const id of coque().crewIds!) {
      const c = get().battle!.combatants.find((x) => x.id === id);
      if (c) c.dead = true;
    }
    expect(checkBattleOver(get, set)).toBe(false);
    expect(coque().crewIds!.length).toBe(aBord + vague);
    expect(coque().reserveDAbordage!.restant).toBe(24 - 2 * vague);
    expect(coque().exitReason).toBeUndefined();
    const montes = coque().crewIds!.slice(aBord);
    expect(faitsDuJournal(get().battle!.log, 'presence').map((e) => e.fait), 'chaque marin monté, une fois')
      .toEqual(montes.map((cible) => ({ genre: 'presence', cible, camp: 'ennemis', raison: 'abordage', valeur: 1 })));
    expect(get().battle!.log).toContainEqual(expect.objectContaining({ entree: entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire: { id: coque().id, nom: nomDe(coque()) }, restant: 24 - 2 * vague }) }));
    for (const id of montes) sortirDeLaRencontre(get().battle!.combatants.find((x) => x.id === id)!, 'fuite', null, [], get().catalogue);
    checkBattleOver(get, set);
    expect(coque().reserveDAbordage!.restant, 'la bande en fuite n’envoie plus de vague').toBe(24 - 2 * vague);
  });

  it.each([['mousse', 0.6], ['navigateur', 1]] as const)('abordage repoussé jusqu’au dernier marin : le navire hostile est pris et suit le groupe, à qui un bord de %s laisse %f des Bourses prises (MDG 65 l.68 ; MDG 77 l.9)', (role, part) => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 12 }));
    jour('cogue-pirate');
    set({ vessel: { ...get().vessel!, crew: [{ role, count: 3 }] } });
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const avant = toBrass(partyMoneyTotal(get));
    for (let vague = 0; vague < 4 && !get().battle!.over; vague++) {
      for (const c of get().battle!.combatants) {
        if (c.camp !== 'ennemis' || c.id === 'enemy-enc-abordage-0') continue;
        c.dead = true;
        poserLInventaire(c, [{ ...itemFromTrappingById(BOURSE_TRAPPING_ID, idsDeTest)!, money: fromBrass(100) }]);
      }
      checkBattleOver(get, set);
      draineCascade(get);
    }
    expect(get().battle!.over?.groupe).toBe('victoire');
    const vaincus = get().battle!.combatants.filter((c) => c.camp === 'ennemis' && c.dead && !c.exitReason).length;
    expect(vaincus, 'prémisse : des vaincus tombés à bord').toBeGreaterThan(0);
    const { battle, vessel, catalogue } = get(), sansCoque = { ...battle!, combatants: battle!.combatants.filter((c) => !isInanimate(c)) };
    expect([battle!, sansCoque].map((b) => centiemesDuButin({ battle: b, vessel }, ['ennemis'], catalogue)), 'sans navire pris, rien').toEqual([Math.round(100 * (1 - part)), 0]);
    expect(toBrass(partyMoneyTotal(get)) - avant).toBe(Math.round(100 * vaincus * part));
    expect(toBrass(get().pendingVictory!.gold)).toBe(Math.round(100 * vaincus * part));
    expect(get().possessions).toMatchObject([{ nature: 'navire', vehicleId: 'cogue', prise: true, ownerId: get().party[0].id, location: { kind: 'avec-son-proprietaire' } }]);
  });

  it('abordage d’un navire à ponts : chaque vague monte sur les cases libres de ses ponts (#6523)', () => {
    banc.recomposer(catalogueDuBanc({ 'abordage-taille-de-vague': 2, 'cible-vulnerable-pct': 300 }));
    const cat = get().catalogue;

    const hostile = { op: 'navireHostile', navire: { id: NAVIRE_A_PORTE }, crew: { id: BETE_DE_FIXTURE, count: 5 }, grandsCanons: 6, exigence: 'fouille' };
    const pirate = { min: -200, max: -199, id: 'pirate-a-ponts-de-fixture', label: 'Pirate à ponts de fixture', desc: 'Fixture.', consequence: surLeNavire([hostile]), source: { book: 'livre-de-base', page: 1 } };
    banc.recomposer(catalogueDeTest({
      ...livreALaTable(cat, 'bord', { entries: [...rangeesDeVoyage('bord', cat), pirate] }),
      'vehicles.json': [...cat['vehicles.json'], navireAPorteDuLivreDeTest()],
      ...livreAugmente(cat, LIVRE_DE_LA_BETE),

    }));
    jour(pirate.id);
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const coque = () => get().battle!.combatants.find((c) => c.id === 'enemy-enc-abordage-0')!;
    const surSesPonts = () => {
      const ponts = provenanceDesNavires(get().scene!, get().catalogue).cases;
      return coque().crewIds!.map((id) => get().battle!.combatants.find((c) => c.id === id)!).filter((c) => !c.dead)
        .map((c) => ponts.get(`${c.pos!.x},${c.pos!.y},${c.pos!.z ?? 0}`));
    };
    expect(surSesPonts()).toEqual(['enemy-enc-abordage-0', 'enemy-enc-abordage-0']);
    for (const id of coque().crewIds!) get().battle!.combatants.find((x) => x.id === id)!.dead = true;
    expect(checkBattleOver(get, set)).toBe(false);
    expect(surSesPonts()).toEqual(['enemy-enc-abordage-0', 'enemy-enc-abordage-0']);
  });
});

describe('Voyage rapide en grammaire (#1652 lot 5 — MDG 78 l.33-37, l.48-50)', () => {
  beforeEach(etatFrais);

  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  const opsDu = (id: string): GameOp[] => {
    const c = rangeesDeVoyage('rapide', catalogueDuBanc()).find((p) => p.id === id)!.consequence;
    return c ? (c as Extract<Flow, { kind: 'effet' }>).effet.ops as GameOp[] : [];
  };
  const partDesBlessures = (tranche: number, num: number) => ({ parTranche: tranche, of: num === 1 ? { blessuresMax: true } : { times: { of: { blessuresMax: true }, facteur: num } } });
  const pertes = (equipage: number, cargaison: number, coque: ReturnType<typeof partDesBlessures>, critiques: number) => [
    { op: 'equipage', perdusPct: equipage },
    { op: 'cargaison', perduePct: cargaison },
    { op: 'wounds', amount: coque, ignoreTB: true, ignoreAP: true },
    { op: 'shipCritical', localisation: 'aleatoire', count: critiques, equipageEpargne: true },
  ];

  it('la donnée porte la RAW : équipage, cargaison, Blessures et Critiques de chaque palier, l’équipage épargné par les Critiques', () => {
    expect(opsDu('desastreux')).toEqual(pertes(50, 75, partDesBlessures(4, 3), 3));
    expect(opsDu('ereintant')).toEqual(pertes(20, 50, partDesBlessures(2, 1), 2));
    expect(opsDu('difficile')).toEqual(pertes(10, 25, partDesBlessures(4, 1), 1));
    expect(opsDu('sans-encombre')).toEqual([{ op: 'cargaison', perduePct: 10 }]);
    expect(rangeesDeVoyage('rapide', catalogueDuBanc()).find((p) => p.id === 'parfait')!.consequence).toBeUndefined();
  });

  it('`equipage.perdusPct` : la part des PNJ à bord, arrondie', () => {
    expect(shipboardSouls(get()).crew).toBe(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', perdusPct: 20 }])]);
    expect(nombreDInscrits(get().vessel!)).toBe(12);
  });

  it('`cargaison.perduePct` : la part de l’Encombrement de la cale, répartie au fil des lots', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'a', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }, { uid: 'b', cargoId: 'bois-mer', enc: 20, basePriceGold: 1 }] } });
    const debut = get().journal.length;
    applyEffects(get, set, [surLeNavire([{ op: 'cargaison', perduePct: 25 }])]);
    expect(get().vessel!.cargo!.reduce((s, l) => s + l.enc, 0)).toBe(90);
    expect(faitsDe(get().journal.slice(debut))).toEqual([expect.objectContaining({
      genre: 'chargement', contenu: 'cargaison', cible: get().vessel!.uid, objet: expect.objectContaining({ id: 'bois-mer' }), valeur: -30, total: 90,
    })]);
  });

  it('`{blessuresMax}` : les Blessures maximales de la coque visée, 75 % arrondis à l’inférieur', () => {
    set({ vessel: { ...get().vessel!, wounds: { current: 50, max: 50 } } });
    applyEffects(get, set, [surLeNavire([{ op: 'wounds', amount: partDesBlessures(4, 3) }])]);
    expect(get().vessel!.wounds!.current).toBe(50 - 37);
  });

  it('`shipCritical.equipageEpargne` : le Critique tombe sans Dégâts à l’équipage exposé (MDG 78 l.48-50)', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0])!, party: get().party.map((h, i) => (i === 0 ? { ...h, station: 'pont' } : h)) });
    expect(critiqueLu('navire', 'coque', 3).crewHit, 'prémisse : « Coque dégradée » frappe le pont').toBeDefined();
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'coque' }], equipageEpargne: true }, { critique: 3 });
    expect(get().pendingCascade).toBeNull();
    expect(get().vessel!.criticals).toHaveLength(1);
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'coque' }] }, { critique: 3 });
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, 'le pont passe son Test').toBe('testDeclencheEnBande');
  });
});

describe('Bourse du groupe et valeurs liées (#1652 lot 6, MyEdO/game#5489 — MDG 79 l.164-166)', () => {
  beforeEach(etatFrais);

  const enSous = () => toBrass(partyMoneyTotal(get));
  const finance = (co: number) => verserEnBourse(get, set, get().party[0].id, { gold: co, silver: 0, brass: 0 });
  const surLeGroupe = (ops: unknown[]): Effect => ({ type: 'ops', on: 'groupe', ops } as never);
  const surLeNavire = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } as never });
  const RIEN: Flow = { kind: 'sequence', etapes: [] };
  const prixAuGroupe = (brass: unknown) => ({ montant: { brass }, payeur: 'groupe' }) as Extract<Flow, { kind: 'choix' }>['options'][number]['price'];
  const test = (skill: string, difficulty: Difficulty, reussite: Flow, echec: Flow): Flow =>
    ({ kind: 'test', test: { skill: { id: skill }, difficulty }, reussite, echec } as never);
  const perdUnD10: Flow = surLeNavire([{ op: 'equipage', delta: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: -1 } } }]);
  const rendLesEnleves: Flow = surLeNavire([{ op: 'equipage', delta: { tire: 'enleves' } }]);
  /** Des marins enlevés (2d10, liés), à racheter (2d10 × 240 sc) ou libérer en douce. */
  const ENLEVEMENT: Flow = { kind: 'sequence', etapes: [
    surLeNavire([{ op: 'equipage', delta: { times: { of: { tire: 'enleves', de: { dice: { n: 2, sides: 10 } } }, facteur: -1 } } }]),
    { kind: 'choix', invite: 'Tenter de récupérer l’équipage enlevé', options: [{ id: 'oui', label: 'Oui', flow: test('ragot', 'intermediaire', { kind: 'choix', invite: 'Payer la rançon', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'rancon', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } }), flow: rendLesEnleves }, { id: 'non', label: 'Non', flow: { kind: 'choix', invite: 'Les libérer en douce', options: [{ id: 'oui', label: 'Oui', flow: test('discretion', 'complexe', rendLesEnleves, perdUnD10) }, { id: 'non', label: 'Non' }] } }] }, perdUnD10) }, { id: 'non', label: 'Non' }] },
  ] };
  /** Une bénédiction à 1d10 CO plus la Taille du navire en pistoles, sinon l'Humeur de Manann −4d10. */
  const BENEDICTION: Flow = { kind: 'choix', invite: 'Payer la bénédiction', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'benediction', de: { sum: [{ times: { of: { dice: { n: 1, sides: 10 } }, facteur: 240 } }, { times: { of: { tailleDuNavire: true }, facteur: 12 } }] } }), flow: RIEN }, { id: 'non', label: 'Non', flow: surLeNavire([{ op: 'jauge', jauge: { id: 'humeur-de-manann' }, delta: { sign: -1, dice: { n: 4, sides: 10 } } }]) }] };
  /** Des droits à 10 % de la valeur de la cargaison, sans tirage, sinon la cale saisie. */
  const DROITS: Flow = { kind: 'choix', invite: 'Payer les droits de douane', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ parTranche: 10, of: { valeurCargaison: true } }), flow: RIEN }, { id: 'non', label: 'Non', flow: surLeNavire([{ op: 'cargaison', perduePct: 100 }]) }] };
  /** Un pot-de-vin de 2d10 CO, offert à la Subornation réussie, sinon les droits. */
  const CONTROLE: Flow = test('subornation', 'difficile', { kind: 'choix', invite: 'Verser le pot-de-vin', options: [{ id: 'oui', label: 'Oui', price: prixAuGroupe({ tire: 'potDeVin', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } }), flow: RIEN }, { id: 'non', label: 'Non', flow: DROITS }] }, DROITS);
  /** Accoste avec la seule rangée d'escale `consequence`, liée aux marins `liaisonEquipage`. */
  const escale = (consequence: Flow, liaisonEquipage?: string) => {
    poserLesEvenements('escale', [{ min: 1, max: 21, id: 'escale', label: 'Escale', desc: 'Escale.', source: { book: 'mer-des-griffes', page: 133 }, consequence, ...(liaisonEquipage ? { liaisonEquipage } : {}) }]);
    vivreLEscale(get, set, carte.places[1]);
  };
  const choixOuvert = () => get().pendingCascade?.participants.find((s) => s.kind === 'choixDeFlux' && s.chosen == null);
  const tranche = (invite: string, oui: boolean) => {
    expect(choixOuvert()?.label).toBe(invite);
    avanceEtapeCascade(get, undefined, () => (oui ? 'oui' : 'non'));
  };
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };
  /** Pose, dans l'ordre, les dés des valeurs liées que l'escale a ouverts à la porte (`valeurLieeDe`). */
  const valeurs = (...poses: number[]) =>
    expect(poses.map((v) => avanceEtapeCascade(get, poseSurDeNonTombe(v)))).toEqual(poses.map(() => 'valeurLieeDe'));
  const cale = (enc: number, basePriceGold: number) => set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot', cargoId: 'bois-mer', enc, basePriceGold }] } });
  const encEnCale = () => (get().vessel!.cargo ?? []).reduce((s, l) => s + l.enc, 0);

  it('une valeur liée se tire UNE fois : sa définition et ses relectures valent le même nombre', () => {
    const flow: Flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'n', de: { dice: { n: 2, sides: 10 } } } }] } as never },
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'n' } }] } as never },
    ] };
    let tirages = 0;
    expect(JSON.stringify(lierLesTirages(flow, () => { tirages++; return 7; }))).toBe(JSON.stringify({ kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: 7 }] } },
      { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: 7 }] } },
    ] }));
    expect(tirages).toBe(1);
    expect(() => tiragesDuFlow({ a: { tire: 'n', de: 1 }, b: { tire: 'n', de: 2 } })).toThrow(/deux fois/);
    expect(() => lierLesTirages({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'equipage', delta: { tire: 'x' } }] } } as never, () => 0)).toThrow(/sans définition/);
  });

  it('`money.groupe` débite puis crédite la bourse du GROUPE, et le journal dit le mouvement', () => {
    const heros = get().party.map((h) => h.id);
    const mouvements = () => faitsDe(get().journal).flatMap((f) =>
      f.genre === 'argent' ? [{ cible: f.cible, valeur: f.valeur }] : []);
    finance(10);
    applyEffects(get, set, [surLeGroupe([{ op: 'money', montant: { brass: -480 }, groupe: true }])]);
    expect(enSous()).toBe(10 * 240 - 480);
    expect(mouvements()).toEqual([{ cible: heros[0], valeur: -480 }]);
    applyEffects(get, set, [surLeGroupe([{ op: 'money', montant: { brass: 240 }, groupe: true }])]);
    expect(enSous()).toBe(9 * 240);
    expect(mouvements()).toEqual([
      { cible: heros[0], valeur: -480 },
      ...heros.map((cible) => ({ cible, valeur: 80 })),
    ]);
  });

  it('`money.groupe` est inerte dans `applyOps` (la bourse du groupe se résout à la feuille d’Effet)', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'money', montant: { brass: 240 }, groupe: true }], { idNeuf: idsDeTest } as never).map((e) => texteRedige(e))).toEqual([]);
  });

  it('un prix lié à la Taille du navire : payer débite 1d10 CO + 25 pistoles (cogue de 25 m, MDG 54 l.55), la branche « non » ne se joue pas', () => {
    finance(12);
    escale(BENEDICTION);
    valeurs(3);
    expect(choixOuvert()!.options!.map((o) => o.label)).toEqual([`Oui (${formatMoney(fromBrass(3 * 240 + 25 * 12))})`, 'Non']);
    tranche('Payer la bénédiction', true);
    expect([12 * 240 - enSous(), scoreDHumeur(get().vessel!.jauges, get().catalogue)]).toEqual([3 * 240 + 25 * 12, 0]);
  });

  it('refuser le prix joue la branche « non », la bourse reste', () => {
    finance(12);
    escale(BENEDICTION);
    valeurs(3);
    tranche('Payer la bénédiction', false);
    tomberLesDes(get);
    expect(enSous()).toBe(12 * 240);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThanOrEqual(-4);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeGreaterThanOrEqual(-40);
  });

  it('une bourse sous le prix (2 CO < 1 CO + 25 pistoles) n’offre pas de payer : la branche « non » se joue', () => {
    finance(2);
    escale(BENEDICTION);
    valeurs(1);
    expect(choixOuvert()).toBeUndefined();
    tomberLesDes(get);
    expect(enSous()).toBe(2 * 240);
    expect(scoreDHumeur(get().vessel!.jauges, get().catalogue)).toBeLessThan(0);
  });

  it('la rançon payée ramène les MÊMES marins enlevés', () => {
    finance(30);
    const crew = [{ role: 'mousse', count: 14 }, { role: 'timonier', count: 1 }];
    set({ vessel: { ...get().vessel!, crew } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5);
    expect(avanceEtapeCascade(get), 'le dé des postes').toBe('effetDe');
    expect(nombreDInscrits(get().vessel!), 'les enlevés partent avant tout choix').toBe(15 - 5);
    expect(choixOuvert()).toBeUndefined();
    valeurs(4);
    set({ pendingCascade: JSON.parse(JSON.stringify(get().pendingCascade)) });
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Payer la rançon', true);
    expect([...get().vessel!.crew!].sort((a, b) => a.role.localeCompare(b.role))).toEqual(crew);
    expect(30 * 240 - enSous()).toBe(4 * 240);
  });

  it('une liaison inconnue est refusée avant de retirer l’équipage', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 10 }] } });
    const avant = get().vessel!;
    expect(() => escale(ENLEVEMENT, 'enlevés-introuvables')).toThrow(/enlevés-introuvables/);
    expect(get().vessel).toMatchObject({ crew: avant.crew });
    expect(get().pendingCascade).toBeNull();
  });

  /** 1d10 inscrits de plus perdus, bornés aux inscrits. */
  const unD10DePlus = (avant: number) => {
    tomberLesDes(get);
    const apres = nombreDInscrits(get().vessel!);
    expect(avant, 'prémisse : la cogue garde des marins à perdre').toBeGreaterThan(0);
    expect(apres).toBeLessThanOrEqual(avant - 1);
    expect(apres).toBeGreaterThanOrEqual(Math.max(0, avant - 10));
  };

  it('la rançon refusée, la Discrétion réussie les libère tous', () => {
    finance(30);
    const crew = [{ role: 'mousse', count: 1 }, { role: 'timonier', count: 1 }];
    set({ vessel: { ...get().vessel!, crew } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    expect(get().vessel!.crew).toEqual([]);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Payer la rançon', false);
    tranche('Les libérer en douce', true);
    joueLeTest(true);
    expect([nombreDInscrits(get().vessel!), enSous()]).toEqual([2, 30 * 240]);
    expect([...get().vessel!.crew!].sort((a, b) => a.role.localeCompare(b.role))).toEqual(crew);
  });

  it('la rançon hors de portée de la bourse offre d’emblée la branche « non », dont la Discrétion échouée coûte 1d10 marins de plus', () => {
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    const avant = nombreDInscrits(get().vessel!);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(true);
    tranche('Les libérer en douce', true);
    joueLeTest(false);
    unD10DePlus(avant);
  });

  it('le Ragot échoué coûte 1d10 marins de plus', () => {
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    const avant = nombreDInscrits(get().vessel!);
    tranche('Tenter de récupérer l’équipage enlevé', true);
    joueLeTest(false);
    unD10DePlus(avant);
  });

  it('renoncer ne coûte que les enlevés', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 15 }] } });
    escale(ENLEVEMENT, 'enleves');
    valeurs(5, 4);
    tranche('Tenter de récupérer l’équipage enlevé', false);
    expect(nombreDInscrits(get().vessel!)).toBe(10);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe((15 - 5) * weeklyCrewWageBrass([{ role: 'mousse', count: 1 }]));
    expect(get().pendingCascade).toBeNull();
  });

  it('un prix sans tirage sur la valeur de la cargaison : 10 % de la cale, sans dé (MDG 79 l.166, MDG 81 l.128)', () => {
    finance(50);
    cale(10, 10); // 10 Enc à 10 CO l’Enc : 100 CO
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    expect(choixOuvert()!.options!.map((o) => o.label)).toEqual([`Oui (${formatMoney(fromBrass(10 * 240))})`, 'Non']);
    tranche('Payer les droits de douane', true);
    expect([enSous(), encEnCale()]).toEqual([(50 - 10) * 240, 10]);
  });

  it('refuser les droits, ou ne pas pouvoir les payer, fait saisir la cargaison', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    tranche('Payer les droits de douane', false);
    expect([encEnCale(), enSous()]).toEqual([0, 50 * 240]);

    etatFrais();
    finance(5);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(false);
    expect(choixOuvert()).toBeUndefined();
    expect(encEnCale()).toBe(0);
  });

  it('la Subornation réussie offre un pot-de-vin de 2d10 CO (posés à 2), la cargaison reste', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(true);
    tranche('Verser le pot-de-vin', true);
    expect([50 * 240 - enSous(), encEnCale()]).toEqual([2 * 240, 10]);
  });

  it('le pot-de-vin refusé, ou hors de portée de la bourse, laisse les droits', () => {
    finance(50);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(2);
    joueLeTest(true);
    tranche('Verser le pot-de-vin', false);
    tranche('Payer les droits de douane', true);
    expect(enSous()).toBe((50 - 10) * 240);

    etatFrais();
    finance(12);
    cale(10, 10);
    escale(CONTROLE);
    valeurs(15);
    joueLeTest(true);
    tranche('Payer les droits de douane', true);
    expect([enSous(), encEnCale()]).toEqual([(12 - 10) * 240, 10]);
  });
});
