import { auxDes } from '../engine/maladie.testkit';
/**
 * LA FICHE VIVANTE D'UN PNJ DE SCÈNE (#2333) : ce que la partie écrit sur lui se garde (`fichesDesPnj`) et se relit
 * partout où la partie le lit (`ficheDuPnjDeScene`) — prière, combat, taverne, temps, save.
 * LDB 40 l.25 ; LDB 41 l.17 ; LDB 09 l.260 ; NADJ 57 l.7 ; #5056 La sœur, ses sorts, la Colère et les jeux de taverne sont
 * ceux que ce fichier déclare (`pnjPriant.testkit.ts`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { applyEffects, EFFECT_HANDLERS } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { touchActors } from './combatOrParty';
import { inBattleId } from './monde/combatants';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { emptyNarratif } from './monde/campaignNarratif';
import { garderLesFichesDesPnj } from './combatPlacement';
import { enTeteDuPorteur } from './ficheDuPorteur';
import { groupeDeScenario, tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { cataloguesDApparenceDObjetDeTest } from '../engine/items-apparences-sous-catalogue.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { COLERE, PRIERE, SOEUR, blesse, poserLaPrierePnj, sansPriere } from './pnjPriant.testkit';
import { refusDeJouer } from './tavernFlow';
import { refusNePeutTenter } from '../engine/skills';
import { dataLabel } from '../data/schemas/dataLabel';
import { HEAL_SKILL } from '../engine/healing';
import { applyOps } from '../engine/ops';
import { hasCondition } from '../engine/conditions';
import { bonus } from '../engine/characteristics';
import { alcoholFailures } from '../engine/passifsDIvresse';
import { raisonDeModeDeSoin, resolveWoundsHeal } from '../engine/healing';
import { MINUTES_PER_DAY } from '../engine/clock';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { initialNet } from './etat';
import type { Combatant } from '../engine/types';
import type { TavernGame } from '../engine/tavernGame';
import type { EntreeVivante } from '../data/schemas/datasets';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { EncounterMember, Scene } from './monde/scene';
import { texteRedige } from '../hote/journal.testkit';
import { COND } from '../engine/etatsNommes';

afterEach(() => { vi.restoreAllMocks(); });

poserLaPrierePnj();

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
/** Une lutte de fixture : Test étendu de Force, 10 DR, un Exténué à chaque Bonus d'Endurance manches sans vainqueur. */
const LUTTE: EntreeVivante<TavernGame> = {
  id: 'lutte-de-fixture', type: 'tavernGames', label: 'Lutte de fixture', characteristic: 'force', mode: 'etendu', drCible: 10, drBonus: 'force', avantage: true,
  roundOps: { winner: [{ op: 'gainAdvantage', amount: 1 }], attrition: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }], attritionEvery: { charBonus: 'endurance' } },
  desc: '', source: SOURCE,
};
/** Une beuverie de fixture : Test combiné, un Test de Résistance à l'alcool à chaque échéance d'échecs. */
const BEUVERIE: EntreeVivante<TavernGame> = {
  id: 'beuverie-de-fixture', type: 'tavernGames', label: 'Beuverie de fixture', skill: { id: 'pari' }, characteristic: 'initiative', mode: 'oppose', difficulty: 'accessible',
  combined: {
    second: { characteristic: 'initiative' }, echecsParEcheance: 3, effacementsParEcheance: 2, markLoser: true, stopCondition: 'inconscient', tours: 6,
    test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire' }, ops: [{ op: 'intoxicate' }],
  },
  scoreUnit: 'marques', scoreUnitSingular: 'marque', desc: '', source: SOURCE,
};
poserLeDataset('tavernGames', (livre) => [...livre, LUTTE, BEUVERIE]);

/** Le banc, ouvert après la pose des fixtures : il compose son catalogue à l'ouverture. */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const s = () => banc.getState();

const BRUTE = sansPriere('brute');

const membres = (soeur: Omit<EncounterMember, 'entityId'>): EncounterMember[] => [{ entityId: { id: 'soeur' }, ...soeur }, { entityId: { id: 'brute' } }];

/** La scène de la sœur : deux rencontres où elle est alliée puis adverse. */
function sceneDeLaSoeur(id = 'chez-la-soeur'): Scene {
  const sc = testScene();
  return {
    ...sc, id,
    entities: [sc.entities.find((e) => e.kind === 'heroStart')!, SOEUR, BRUTE],
    encounters: [{ id: 'enc-allie', members: membres({ camp: 'groupe' }) }, { id: 'enc-adverse', members: membres({}) }],
  };
}
const AILLEURS: Scene = { ...testScene(), id: 'ailleurs', entities: testScene().entities.filter((e) => e.kind === 'heroStart'), encounters: [] };

/** Le groupe du soldat blessé entre dans la scène de la sœur, sans MJ. */
function monte(): void {
  banc.setState({ party: [blesse(groupeDeScenario(idsDeTest, ['soldat'])[0])], battle: null, pendingCascade: null, journal: [], net: { ...initialNet() } });
  s().lancerLaScene(sceneDeLaSoeur());
}

const soeur = (): Combatant => ficheDuPnjDeScene(s(), 'soeur', null)!;

it('lit l’objet privé du PNJ sous le catalogue fourni à chaque lecture', () => {
  const id = 'objet-prive-du-pnj';
  const socle = catalogueDuBanc();
  const cataloguePour = (label: string) => catalogueDeTest({
    ...livreDe(socle),
    'trappings.json': [...socle['trappings.json'], objetDeCampagne({ id, label, categorie: 'trapping', subType: { id: 'vetements-et-accessoires' } }, socle)],
  });
  const a = cataloguePour('Sceau privé du catalogue A');
  const b = cataloguePour('Sceau privé du catalogue B');
  const scene = sceneDeLaSoeur();
  const etat = {
    ...s(),
    campaignNarratif: emptyNarratif(),
    scene: {
      ...scene,
      entities: scene.entities.map((e) => e.id === SOEUR.id ? { ...e, inventaire: { [id]: true as const } } : e),
    },
  };
  const registre = structuredClone(etat.fichesDesPnj);
  const libelle = (catalogue: ReturnType<typeof cataloguePour>) =>
    ficheDuPnjDeScene({ ...etat, catalogue }, 'soeur', null)?.items?.find((item) => item.trappingId === id)?.label;

  expect([libelle(a), libelle(b), libelle(a)]).toEqual([
    'Sceau privé du catalogue A',
    'Sceau privé du catalogue B',
    'Sceau privé du catalogue A',
  ]);
  expect(etat.fichesDesPnj).toEqual(registre);
});


it('admet l’apparence privée de l’objet du PNJ sous le catalogue fourni', () => {
  const { a, b, attendu, objet, variante } =
    cataloguesDApparenceDObjetDeTest((apparences, trappings) => catalogueDeTest({
      'apparences.json': apparences,
      'trappings.json': trappings,
    }));
  const idDApparence = jugerSousCatalogue(a, () => idDe('apparence').parse(variante));
  const scene = sceneDeLaSoeur();
  const etat = {
    ...s(),
    campaignNarratif: emptyNarratif(),
    scene: {
      ...scene,
      entities: scene.entities.map((e) => e.id === SOEUR.id
        ? {
            ...e,
            inventaire: { [objet]: true as const },
            appearance: { ...e.appearance, apparencesObjets: { [objet]: { id: idDApparence } } },
          }
        : e),
    },
  };
  const lireObjet = (catalogue: typeof a) =>
    ficheDuPnjDeScene({ ...etat, catalogue }, SOEUR.id, null)?.items?.find((item) => item.trappingId === objet);
  const registre = structuredClone(etat.fichesDesPnj);

  expect(lireObjet(a)).toMatchObject(attendu);
  const objetSousB = lireObjet(b);
  expect(objetSousB).toMatchObject({ trappingId: objet });
  expect(objetSousB?.apparence).not.toBe(variante);
  expect(lireObjet(a)).toMatchObject(attendu);
  expect(etat.fichesDesPnj).toEqual(registre);
});

const priere = () => ({ type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'soeur' } }, spell: { id: PRIERE.id }, target: { kind: 'entite', entityId: { id: s().party[0].id } } }) as const;
const prier = (): void => { applyEffects(banc.getState, banc.setState, [priere()]); };
const journal = (): string => s().journal.map((l) => texteRedige(l)).join('\n');
const etats = (c: Combatant): string[] => c.conditions.map((x) => x.id);

describe('la prière de la sœur se garde sur sa fiche', () => {
  it('deux Prières sur la même cible : +1 Péché, lu par la troisième ; la scène quittée remet la répétition (LDB 41 l.17 ; LDB 40 l.36 ; #5056)', () => {
    monte();
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints ?? 0).toBe(0);
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints).toBe(1);
    // Le dé des unités (1) ne dépasse pas le Péché (1) : la Colère des dieux.
    imposerLesD100(41, 50);
    prier();
    expect(journal()).toContain(COLERE.avertissement);
    s().entrerDansLaScene(AILLEURS);
    s().quitterLaScene('chez-la-soeur');
    expect(soeur().prieresDeRencontre).toEqual({});
    imposerLesD100(44);
    prier();
    expect(soeur().sinPoints, 'une Prière sur une cible neuve de la scène ne pèche pas').toBe(1);
  });

  it('la Colère qui la laisse Sonnée : l’État lui reste après l’incantation, ses Rounds écoulés le lèvent, et le repos du jour l’Exténué qui suit (LDB 40 l.46 ; LDB 16 l.127, l.129 ; LDB 16 l.92 ; #5350)', () => {
    monte();
    imposerLesD100(99, 3, 99);
    prier();
    expect(etats(soeur())).toEqual(['sonne']);
    expect(enTeteDuPorteur(s(), 'soeur')?.etats.map((e) => e.id)).toEqual(['sonne']);
    s().avancerLeTemps(MINUTES_PER_DAY);
    expect(etats(soeur())).toEqual([]);
  });

  it('un déplacement de l’entité déplace sa fiche gardée', () => {
    monte();
    imposerLesD100(44);
    prier();
    applyEffects(banc.getState, banc.setState, [{ type: 'moveEntity', id: { id: 'soeur' }, to: { x: 5, y: 5 } } as never]);
    expect(soeur().pos).toEqual({ x: 5, y: 5 });
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['soeur']);
  });
});

describe('la prêtresse que sa Colère laisse Inconsciente', () => {
  /** La Colère de 30 Blessures, puis l'échec à −4 DR : Inconsciente à 0 Blessure. */
  function chatiee(): void {
    monte();
    imposerLesD100(99, 84, ...Array<number>(30).fill(99));
    prier();
    expect(journal()).toContain(COLERE.chatiment);
  }

  it('Inconsciente à 0 Blessure, elle reste en scène et au registre ; une nuit plus tard, ses Blessures la réveillent (LDB 40 l.72 ; LDB 18 l.15)', () => {
    chatiee();
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', 'soeur', 'brute']);
    expect(soeur().wounds.current).toBe(0);
    expect(etats(soeur())).toContain('inconscient');
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['soeur']);
    imposerLesD100(1);
    s().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(s, 50, () => 1);
    expect(soeur().wounds.current).toBeGreaterThan(0);
    expect(etats(soeur())).not.toContain('inconscient');
  });

  it('Inconsciente, elle ne prie pas, ne soigne pas et ne s’attable pas (LDB 09 l.30)', () => {
    banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true }));
    chatiee();
    expect(EFFECT_HANDLERS.castSpell.refusDOuverture!(priere(), s())).toEqual(refusNePeutTenter(soeur(), { action: dataLabel(PRIERE.label) }));
    const soin: Extract<Effect, { type: 'medicalAid' }> = { type: 'medicalAid', acts: [{ act: 'blessures', montant: { brass: 60 } }], entityId: { id: 'soeur' } };
    expect(EFFECT_HANDLERS.medicalAid.refusDOuverture!(soin, s())).toEqual(refusNePeutTenter(soeur(), { skill: { id: HEAL_SKILL } }));
    expect(refusDeJouer(s(), s().party[0].id, { gameId: LUTTE.id, opponent: { nature: 'pnj', id: 'soeur' } }, s().catalogue)).toEqual(refusNePeutTenter(soeur(), { action: dataLabel(LUTTE.label) }));
  });
});

describe('le PNJ qui sort d’un combat garde sa fiche', () => {
  function combat(id: string): void {
    seedBattleRng(777);
    s().lancerLeCombat(id, undefined, { noSurprise: true });
    banc.abandonner();
  }
  const cbt = (id: string): Combatant => inBattleId(s().battle, id)!;
  const frapper = (id: string, ops: Parameters<typeof applyOps>[1]): void => {
    applyOps(cbt(id), ops, { auteurId: null, idNeuf: s().forgerUnId });
    banc.setState(touchActors(s()));
  };
  const fin = (): void => finalizeBattle(banc.getState, banc.setState);

  it('blessée au combat, elle garde ses Blessures à la fiche affichée et au combat suivant', () => {
    monte();
    combat('enc-adverse');
    const max = cbt('soeur').wounds.max;
    frapper('soeur', [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }]);
    fin();
    expect(soeur().wounds.current).toBe(max - 4);
    expect(enTeteDuPorteur(s(), 'soeur')?.blessures).toEqual([max - 4, max]);
    combat('enc-adverse');
    expect(cbt('soeur').wounds.current).toBe(max - 4);
  });

  it('tombée, elle quitte la scène et le registre', () => {
    monte();
    combat('enc-adverse');
    frapper('soeur', [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }]);
    fin();
    combat('enc-adverse');
    frapper('soeur', [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }]);
    fin();
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', 'brute']);
    expect(s().fichesDesPnj.map((g) => g.fiche.id), 'la brute, debout, garde la sienne').toEqual(['brute']);
  });

  it('en fuite quand la rencontre s’achève, elle quitte la scène et le registre (VDM 69 l.31)', () => {
    monte();
    combat('enc-adverse');
    frapper('brute', [{ op: 'effetDurable', effet: 'bete-en-fuite' }]);
    fin();
    expect(s().scene!.entities.map((e) => e.id)).toEqual(['start', 'soeur']);
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['soeur']);
  });

  it('alliée à la première rencontre, adverse à la seconde : son camp suit la déclaration du membre', () => {
    monte();
    combat('enc-allie');
    expect(cbt('soeur').camp).toBe('groupe');
    frapper('soeur', [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]);
    fin();
    combat('enc-adverse');
    expect(cbt('soeur').camp).toBe('ennemis');
  });
});

describe('l’adversaire de taverne garde sa fiche', () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true })); });

  it('Lutte : l’Exténué de l’attrition touche la sœur et lui reste (NADJ 57 l.7)', () => {
    const [a] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ party: [a], battle: null, pendingCascade: null, journal: [] });
    s().lancerLaScene(sceneDeLaSoeur());
    s().jouerALaTaverne(a.id, { gameId: LUTTE.id, opponent: { nature: 'pnj', id: 'soeur' } });
    const be = bonus(soeur().characteristics.endurance);
    // Aucun camp n'approche des 10 DR : chaque manche passe sans vainqueur.
    for (let manche = 1; manche <= be; manche++) avanceEtapeCascade(s, () => 95);
    expect(hasCondition(soeur(), COND.extenue)).toBe(true);
  });

  it('Beuverie : la sœur qui rate son Test de Résistance à l’alcool reste ivre hors de la partie (NADJ 61 l.9 ; LDB 09 l.483)', () => {
    const [a] = tousLesHerosDeScenario(idsDeTest) as Combatant[];
    banc.setState({ party: [a], battle: null, pendingCascade: null, journal: [] });
    s().lancerLaScene(sceneDeLaSoeur());
    imposerLesD100(...Array<number>(40).fill(99));
    s().jouerALaTaverne(a.id, { gameId: BEUVERIE.id, opponent: { nature: 'pnj', id: 'soeur' } });
    const seq = s().sequence!;
    const combined = { echecs: { joueur: 0, adversaire: 2 }, effacements: { joueur: 0, adversaire: 0 }, tour: 1 };
    banc.setState({ sequence: { ...seq, chargeUtile: { ...(seq.chargeUtile as object), combined } } as typeof seq });
    s().jetLancer('cascadeEnBande', a.id);
    s().jetValider('cascade');
    expect(alcoholFailures(soeur())).toBe(1);
  });
});

describe('le registre et le temps', () => {
  it('un État daté expire à l’avance de l’horloge ; la guérison du jour agit sur la fiche gardée (LDB 72 l.18 ; LDB 18 l.294)', () => {
    monte();
    const fiche = soeur();
    applyOps(fiche, [{ op: 'condition', id: { id: 'a-terre' }, value: 1, durationHours: 1 }, { op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }], { idNeuf: s().forgerUnId, now: s().gameTime } as never);
    garderLesFichesDesPnj(banc.getState, banc.setState, [fiche]);
    expect(etats(soeur())).toContain('a-terre');
    s().avancerLHorloge(120);
    expect(etats(soeur())).not.toContain('a-terre');
    const avant = soeur().wounds.current;
    imposerLesD100(1);
    s().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(s, 50, () => 1);
    expect(soeur().wounds.current).toBeGreaterThan(avant);
  });

  it('deux jours franchis décomptent la convalescence de la fiche gardée comme celle du héros (LDB 18 l.220)', () => {
    monte();
    const dechirure = { uid: 'd', label: 'Déchirure de fixture', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 5, recoveryTotal: 5 } as const;
    const fiche = { ...soeur(), traumas: [{ ...dechirure }], criticalWounds: 1 };
    garderLesFichesDesPnj(banc.getState, banc.setState, [fiche]);
    banc.setState({ party: [{ ...s().party[0], traumas: [{ ...dechirure }], criticalWounds: 1 }] });
    s().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(s().party[0].traumas?.map((t) => t.recoveryDays)).toEqual([3]);
    expect(soeur().traumas?.map((t) => t.recoveryDays)).toEqual([3]);
  });

  it('save puis chargement : le registre revient, élagué de ce que le registre courant ne connaît plus', () => {
    monte();
    imposerLesD100(99, 3, 99);
    prier();
    const save = JSON.parse(exporterLaSauvegarde(snapshotSave(s(), 'x')));
    save.data.fichesDesPnj[0].fiche.conditions.push({ id: 'etat-hors-registre', value: 1 });
    const lue = lireSave(JSON.stringify(save), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat, retraits } = chargerLaSave(lue);
    expect(etat.fichesDesPnj.map((g) => [g.sceneId, g.fiche.id, etats(g.fiche)])).toEqual([['chez-la-soeur', 'soeur', ['sonne']]]);
    expect(retraits?.etats).toEqual(['etat-hors-registre']);
  });

  it('un héros soigné hors combat se soigne de nouveau une fois la scène quittée (LDB 09 l.260)', () => {
    monte();
    const hero = structuredClone(s().party[0]);
    applyOps(hero, [{ op: 'wounds', amount: 6, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: s().forgerUnId });
    resolveWoundsHeal(hero, 3, 1, true, auxDes(battleRng()), 0, { test: { skill: { id: 'guerison' } }, bandages: false } as never);
    banc.setState({ party: [hero] });
    expect(raisonDeModeDeSoin(s().party[0], 'blessures')).not.toBeNull();
    s().entrerDansLaScene(AILLEURS);
    expect(raisonDeModeDeSoin(s().party[0], 'blessures')).toBeNull();
  });
});
