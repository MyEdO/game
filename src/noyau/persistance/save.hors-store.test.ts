/**
 * LA SAUVEGARDE au noyau (#3041), par la surface (`../index`) : l'instantané ne porte que l'état du JEU, une save
 * d'un autre format est refusée, une save chargée ouvre une partie (`creerPartie`) avec ses règles maison, et le
 * refus d'écrire se décide ici.
 */
import { sousLeBanc } from './save.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { effectiveArmourAt } from '../../engine/characteristics';
import { poserLEtat, tickDurations } from '../../engine/conditions';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { damageArmour } from '../../engine/items/usure';
import { emptyArmour } from '../../engine/items/charge';
import { estUneVraieArme, recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { hydratePoste } from '../../engine/items/postes';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { lacherLArme } from '../../engine/items/lacher';
import { applyOps } from '../../engine/ops';
import { describe, it, expect } from 'vitest';
import {
  chargerLaSave,
  creerPartie,
  estUnPointDeReprise,
  etatInitialDuJeu,
  exporterLaSauvegarde,
  lireSave,
  pointDeRepriseAGarder,
  refusDeSauvegarde,
  snapshotSave,
  type EtatDeJeu,
  type SaveGame,
} from '../index';
import { initialNet, type BattleState } from '../etat';
import { battleRng } from '../battleRng';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { avecRencontres } from '../monde/encounterAuthoring';
import { emptyScene } from '../monde/scene';
import { OPTIONAL_RULES, rule } from '../../engine/policy';
import { conditionIds, findVehicleById, type TrappingData } from '../../data/index';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { vehicleCombatant } from '../../engine/vehicle';
import { FORMAT_SAVE } from './formats.generated';
import { ciblePsy } from '../../engine/psych/ciblage';
import { garanti } from '../../lib/garanti';
import { testScene } from '../../scenes/test-fixture';
import { scenario as conditionsEtendues } from '../../scenes/test-scenarios/98-conditions-etendues';
import { composerLeJeu } from '../../hote/catalogue';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { moralDeTest } from '../../engine/moralDeTest.testkit';
import { sauverLeBanc } from './save.testkit';

const CAT = catalogueDuBanc();

/** L'état d'un hôte web : l'état du jeu, plus des clés de son interface. */
const etatDUnHote = (): EtatDeJeu & Record<string, unknown> => ({ ...etatInitialDuJeu(), camRot: 2, zoom: 1.8, reveler: true, sheetId: 'h', keyOverrides: { a: 'KeyA' } });

/** Un héros minimal, porteur d'États. */
const heros = (id: string, ...etats: string[]) => ({ id, label: id, camp: 'groupe', conditions: etats.map((e) => ({ id: e, value: 1 })) });

const ENTREES = { graine: 3, cadence: 'manuel' as const, desFixes: true, persisterLeHeros: () => {} };

describe('snapshotSave — l’état du JEU, jamais l’interface d’un hôte', () => {
  it('ses clés sont celles de l’état initial du jeu, hors ce que le jeu déclare, `campaignNarratif` et ce qu’une partie rouverte ne reprend pas ; aucune clé de l’hôte n’entre', () => {
    const save = snapshotSave({ ...etatDUnHote(), catalogue: composerLeJeu({ regles: { 'regle-x': true } }) }, '2026-10-27T00:00:00.000Z');
    const jeu = Object.keys(etatInitialDuJeu());
    const cles = Object.keys(save.data);
    expect(cles.filter((k) => !jeu.includes(k)), 'une clé de la save hors `EtatDeJeu`').toEqual([]);
    expect(jeu.filter((k) => !cles.includes(k))).toEqual(['tailleDuGroupe', 'formatDuContenu', 'successionDuPatron', 'offreLesPretires', 'richesseDeDepartDeCompagnie', 'profilsDeCompagnie', 'reglageDuTour', 'campaignNarratif', 'levee', 'recapAjourne']);
    expect(save).toMatchObject({ version: FORMAT_SAVE, savedAt: '2026-10-27T00:00:00.000Z', sceneLabel: etatInitialDuJeu().compagnies[0].label, gameTime: etatInitialDuJeu().gameTime });
    expect(save.rules).toEqual({ 'regle-x': true });
  });

  it('le mémo de pli d’une étape à table ne part pas', () => {
    const etat = { ...etatInitialDuJeu(), pendingCascade: { steps: [{ id: 's', foldMemo: { secret: 1 } }] } } as unknown as EtatDeJeu;
    expect(JSON.stringify(snapshotSave(sousLeBanc(etat), 'x').data.pendingCascade)).not.toMatch(/foldMemo/);
  });
});

describe('lireSave — format courant', () => {
  it('refuse la save de l’empreinte qui précède les événements racontés en données (#4574), relit la courante', () => {
    const courante = snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), meneurChoisi: 'b' }), '2026-11-23T06:30:00.000Z');
    expect(lireSave(exporterLaSauvegarde(courante), null)).toEqual(courante);
    expect(lireSave(exporterLaSauvegarde({ ...courante, version: 'e5850d7c5e152ce4' }), null)).toBe('autreFormat');
  });

  it('relit l’usure d’un Trait Armure temporisé et la perte d’une arme de Trait dans une rencontre', () => {
    const fiche = combattantDeTest({ id: 'heros-usure', camp: 'groupe' });
    const banc = ouvrirLeBanc({ etat: { party: [fiche] } });
    const decor = testScene();
    const scene = avecRencontres(decor, [{
      id: 'enc-porteur',
      enemies: [{
        statblock: { type: 'statblock', label: 'Porteur', char: { force: 39, endurance: 32 }, traits: [{ id: 'arme', value: 8 }, { id: 'morsure', value: 9 }] },
        pos: { x: 12, y: 10 },
      }],
    }]);
    const [encounter] = scene.encounters;
    scene.encounters.unshift(...decor.encounters);
    banc.getState().lancerLaScene(scene);
    banc.getState().lancerLeCombat(encounter.id);
    const etat = banc.getState();
    const bataille = garanti(etat.battle, encounter.id, 'rencontre ouverte');
    const adverseId = encounter.members![0].entityId.id;
    const porteur = garanti(bataille.combatants.find((c) => c.id === fiche.id), fiche.id, 'combattant');
    const adverse = garanti(bataille.combatants.find((c) => c.id === adverseId), adverseId, 'adversaire');
    const arme = garanti(adverse.weapons.find(estUneVraieArme), adverseId, 'arme de Trait');
    expect(adverse.items ?? []).toEqual([]);

    applyOps(porteur, [{ op: 'grantTrait', trait: { id: 'armure', value: 2, matiere: 'peau' }, durationRounds: 1 }], { auteurId: null,
      idNeuf: idsDeTest, source: { kind: 'trait', id: 'metamorphose' },
    });
    expect(damageArmour(porteur, 'corps')).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    lacherLArme(adverse, arme);

    const save = snapshotSave(etat, '2026-11-21T06:30:00.000Z');
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(lue);
    const relue = garanti(chargerLaSave(lue).etat.battle, encounter.id, 'rencontre relue');
    const protege = garanti(relue.combatants.find((c) => c.id === fiche.id), fiche.id, 'combattant relu');
    const desarme = garanti(relue.combatants.find((c) => c.id === adverseId), adverseId, 'adversaire relu');
    expect([effectiveArmourAt(protege, 'corps'), effectiveArmourAt(protege, 'tete')]).toEqual([1, 2]);
    recomputeLoadout(protege);
    recomputeLoadout(desarme);
    expect([effectiveArmourAt(protege, 'corps'), effectiveArmourAt(protege, 'tete')]).toEqual([1, 2]);
    expect(desarme.weapons.filter(estUneVraieArme)).toEqual([]);
    expect(desarme.weapons.filter((w) => w.natural).map((w) => w.attackKind)).toEqual(['morsure']);

    tickDurations(protege);
    expect([effectiveArmourAt(protege, 'corps'), effectiveArmourAt(protege, 'tete')]).toEqual([0, 0]);
  });

  it('refuse le format qui incluait les PA du Trait dans l’instantané d’armure', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), '2026-11-21T06:30:00.000Z');
    const fiche = combattantDeTest({ camp: 'groupe', traits: [{ id: 'armure', value: 2, matiere: 'peau' }] });
    const ancienPorteur = { ...fiche, armour: emptyArmour(2) };
    const ancienne = { ...save, version: '53cdffa19bea1f90', data: { ...save.data, party: [ancienPorteur] } };
    expect(lireSave(exporterLaSauvegarde(ancienne), null)).toBe('autreFormat');
  });

  it('relit la sauvegarde du profil Pertuisane/Fauchard avec ses données intactes', () => {
    const profil: TrappingData = {
      id: 'pertuisane-fauchard',
      label: 'Pertuisane/Fauchard',
      categorie: 'melee',
      subType: { id: 'armes-d-hast' },
      hands: 2,
      availability: 'limitee',
      shape: { id: 'pertuisane' },
      qualities: [{ id: 'defensive' }, { id: 'empaleuse' }, { id: 'taillade', value: 2 }],
      price: null,
      source: { book: 'aux-armes', page: 97 },
    };
    const arme = itemFromTrappingById(profil.id, idsDeTest, (id) => id === profil.id ? profil : undefined)!;
    expect(arme).toMatchObject({ trappingId: profil.id, shape: profil.shape, qualities: profil.qualities });
    const porteur = combattantDeTest({
      camp: 'groupe',
      items: [arme],
      details: { age: 24, yeux: [{ id: 'bleu', colonne: 'humain' }], cheveux: { label: 'Brun clair' } },
    });
    const courante = snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), party: [porteur] }), '2026-11-21T06:30:00.000Z');

    expect(lireSave(exporterLaSauvegarde(courante), null)).toEqual(courante);
  });
});

describe('lireSave — reprise ou refus', () => {
  it('l’élan des camps sans fiche d’une partie de taverne passe par la porte au chargement', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    const lue = { ...save, data: { ...save.data, sequence: { definition: 'tavern', chargeUtile: { advantage: { joueur: -3, adversaire: 2 } } } } } as never;
    const { etat } = chargerLaSave(lue);
    expect((etat.sequence!.chargeUtile as { advantage?: unknown }).advantage).toEqual({ joueur: 0, adversaire: 2 });
  });

  it('resérialise deux couleurs d’yeux dans leur ordre et garde une rangée répétée', () => {
    const hautElfe = combattantDeTest({
      id: 'haut-elfe',
      camp: 'groupe',
      details: { yeux: [{ id: 'bleu', colonne: 'haut-elfe' }, { id: 'noir', colonne: 'haut-elfe' }] },
    });
    const elfeSylvain = combattantDeTest({
      id: 'elfe-sylvain',
      camp: 'groupe',
      details: { yeux: [{ id: 'gris-pale', colonne: 'elfe-sylvain' }, { id: 'gris-pale', colonne: 'elfe-sylvain' }] },
    });
    const save = snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), party: [hautElfe, elfeSylvain] }), '2026-11-21T06:30:00.000Z');
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    expect(etat.party.map((h) => h.details?.yeux)).toEqual([hautElfe.details?.yeux, elfeSylvain.details?.yeux]);
  });

  it('une save écrite par `snapshotSave` se relit telle quelle ; d’un autre format, refusée', () => {
    const save = JSON.parse(JSON.stringify(snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x'))) as SaveGame;
    expect(lireSave(JSON.stringify(save), null)).toEqual(save);
    expect(lireSave(JSON.stringify({ ...save, version: 'autre-format' }), null)).toBe('autreFormat');
  });

  it('reprend la coque de voyage dans son milieu et refuse le format antérieur au regroupement', () => {
    const base = etatInitialDuJeu();
    const vehicleId = 'barge-fluviale';
    const vessel = { vehicleId, uid: 'barge-du-groupe', jauges: moralDeTest() };
    const vehicle = vehicleCombatant(findVehicleById(vehicleId)!, vessel.uid, 'maritime')!;
    const travelPlan: NonNullable<EtatDeJeu['travelPlan']> = {
      routeId: 'traversee', fromPlaceId: lieuDeTest('a'), toPlaceId: lieuDeTest('b'), km: 25, kmDone: 0, mode: 'mer',
      hoursPerDay: 6, diseasesAtStart: [], interrupted: false, vehicle,
    };
    const courante = snapshotSave(sousLeBanc({ ...base, vessel, travelPlan }), 'x');
    const relue = lireSave(exporterLaSauvegarde(courante), null);
    if (typeof relue === 'string') throw new Error(relue);
    expect(chargerLaSave(relue).etat.travelPlan?.vehicle).toMatchObject({ creatureId: vehicleId, voie: 'maritime' });

    const ancienne = snapshotSave(sousLeBanc({ ...base, vessel: { ...vessel, vehicleId: 'barge' } }), 'x');
    for (const version of ['75cda557adb5237f', 'a198864262579dc1']) {
      expect(lireSave(exporterLaSauvegarde({ ...ancienne, version }), null), `format ${version}`).toBe('autreFormat');
    }
  });

  it('refuse le format qui persistait les semaines de sept jours et les anciennes Cartes marines (#2404)', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), '2026-11-20T00:00:00.000Z');
    expect(lireSave(exporterLaSauvegarde({ ...save, version: '188b93914cd22280' }), null)).toBe('autreFormat');
  });

  it('refuse le format dont la coque de voyage portait un milieu naval, non une voie du catalogue (#7491)', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), '2026-12-22T00:00:00.000Z');
    expect(lireSave(exporterLaSauvegarde({ ...save, version: '5225d22ac6d611f6' }), null)).toBe('autreFormat');
  });

  it('la lecture rend la save exportée, ou la cause du refus', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), '2026-10-27T00:00:00.000Z');
    expect(lireSave(exporterLaSauvegarde(save), null)).toEqual(save);
    expect(lireSave('{pas du json', null)).toBe('illisible');
    expect(lireSave(JSON.stringify({ ...save, version: 'autre-format' }), null)).toBe('autreFormat');
  });
});

describe('lireSave — la porte des scènes (`parseSceneDeProjet`)', () => {
  /** Le texte d'une save dont la scène courante ET le paquet portent la scène du scénario « Conditions étendues »,
   *  dont un choix de dialogue est gardé par `{ kind: 'status', atLeast: { tier: 'argent', standing: 1 } }`. */
  const texteDeSave = (): string => {
    const scene = conditionsEtendues.construire(idsDeTest, CAT).scene;
    const campaignDoc = { scenes: [scene], narratif: { presetsPnj: [] }, startSceneId: scene.id, projet: null };
    return exporterLaSauvegarde(snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), scene, campaignDoc } as unknown as EtatDeJeu), 'x'));
  };

  it('une save dont les scènes passent la porte se relit', () => {
    expect(typeof lireSave(texteDeSave(), null), 'la save est refusée').toBe('object');
  });

  it('un Statut illisible dans une scène (Échelon écrit en libellé, pas en id) : refus `sceneInvalide`', () => {
    const brut = texteDeSave();
    expect(brut, 'témoin : la Condition de Statut est dans la save').toContain('"tier": "argent"');
    expect(lireSave(brut.split('"tier": "argent"').join('"tier": "Argent"'), null)).toBe('sceneInvalide');
  });
});

describe('chargerLaSave — l’état de jeu à ouvrir, ses règles, ses retraits', () => {
  it('ouvre une partie sur l’état chargé, écran campagne, session réseau neuve, règles maison posées', () => {
    const r = OPTIONAL_RULES.find((x) => x.kind === 'flag')!;
    const avant = { ...etatInitialDuJeu(), flags: { 'quete-x': true }, gameTime: 12345, net: { ...initialNet(), mode: 'hote' as const, roomCode: 'ABCDEF' } };
    const ouverte = creerPartie(avant, { ...ENTREES, catalogue: composerLeJeu({ regles: { [r.id]: !r.default } }) });
    const save = JSON.parse(JSON.stringify(snapshotSave(ouverte.etat(), 'x'))) as SaveGame;
    ouverte.fermer();
    expect(save.rules[r.id], 'la save porte les règles de la partie').toBe(!r.default);
    const { etat, regles, retraits } = chargerLaSave(save);
    expect(retraits).toBeNull();
    expect([etat.screen, etat.flags, etat.gameTime]).toEqual(['campaign', { 'quete-x': true }, 12345]);
    expect(etat.net, 'la session est celle de l’hôte qui charge').toEqual(initialNet());
    const partie = creerPartie(etat, { ...ENTREES, catalogue: composerLeJeu({ regles }) });
    try {
      expect(partie.etat().flags).toEqual({ 'quete-x': true });
      expect(rule(r.id)).toBe(!r.default);
    } finally {
      partie.fermer();
    }
  });

  it('la partie rechargée reprend la suite de ses tirages : la même qu’une partie jouée d’un trait (#5304)', () => {
    const entrees = { ...ENTREES, catalogue: composerLeJeu({ regles: {} }) };
    const tirerUnDe = (partie: ReturnType<typeof creerPartie>): number => {
      partie.etat();
      return battleRng().int(1, 100);
    };
    const tirer = (partie: ReturnType<typeof creerPartie>, n: number): number[] =>
      Array.from({ length: n }, () => tirerUnDe(partie));
    const dUnTrait = creerPartie(etatInitialDuJeu(), entrees);
    const attendue = tirer(dUnTrait, 20);
    const interrompue = creerPartie(etatInitialDuJeu(), entrees);
    const avant = Array.from({ length: 8 }, () => {
      tirerUnDe(dUnTrait);
      return tirerUnDe(interrompue);
    });
    dUnTrait.fermer();
    const texte = exporterLaSauvegarde(snapshotSave(interrompue.etat(), 'x'));
    interrompue.fermer();
    const lue = lireSave(texte, null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat, regles, graine } = chargerLaSave(lue);
    const reprise = creerPartie(etat, { ...entrees, graine, catalogue: composerLeJeu({ regles }) });
    try {
      expect([...avant, ...tirer(reprise, 12)]).toEqual(attendue);
    } finally {
      reprise.fermer();
    }
  });

  it('une save dont l’état du tirage n’est pas une graine (entier de 0 à 2³²−1) est refusée', () => {
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    expect(typeof lireSave(JSON.stringify(save), null), 'témoin : la save telle qu’écrite se lit').toBe('object');
    for (const tirage of [1.5, -1, 2 ** 32, '7', null]) expect(lireSave(JSON.stringify({ ...save, tirage }), null), String(tirage)).toBe('autreFormat');
  });

  it('élague les règles et les États hors du registre, et les nomme', () => {
    const connu = conditionIds()[0];
    const save = { ...snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x'), rules: { 'regle-hors-registre': true } } as SaveGame;
    save.data = { ...save.data, party: [heros('h', connu, 'etat-hors-registre')] as unknown as SaveGame['data']['party'] };
    const { etat, regles, retraits } = chargerLaSave(save);
    expect(regles).toEqual({});
    expect(etat.party[0].conditions.map((c) => c.id)).toEqual([connu]);
    expect(retraits).toEqual({ regles: ['regle-hors-registre'], etats: ['etat-hors-registre'], groupes: [], entrees: {}, profils: [] });
  });

  it('retire ENTIER le Trait psychologique dont la Cible est hors de `groups.json`, la nomme, garde le reste (LDB 21 l.17-21)', () => {
    const connu = conditionIds()[0];
    const animosite = { type: 'animosite', cible: ciblePsy.groupe('skaven') };
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    const h = { ...heros('h', connu), psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('groupe-hors-registre') }, animosite, { type: 'frenesie' }] };
    save.data = { ...save.data, party: [h] as unknown as SaveGame['data']['party'] };
    const { etat, retraits } = chargerLaSave(save);
    expect(etat.party[0].psychTraits).toEqual([animosite, { type: 'frenesie' }]);
    expect(etat.party[0].conditions.map((c) => c.id)).toEqual([connu]);
    expect(retraits).toEqual({ regles: [], etats: [], groupes: ['groupe-hors-registre'], entrees: {}, profils: [] });
    const intacte = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    intacte.data = { ...intacte.data, party: [{ ...heros('h', connu), psychTraits: [animosite] }] as unknown as SaveGame['data']['party'] };
    expect(chargerLaSave(intacte).retraits, 'une Cible connue ne retire rien').toBeNull();
  });

  it('retire de chaque liste du héros et de ses objets ce qui nomme une entrée hors du catalogue, le nomme, garde le reste (#3065)', () => {
    const cat = catalogueDuProcessus();
    const arme = (id: string) => ({ label: 'Arme', qualities: [{ id: 'devastatrice' }, { id }] });
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    save.data = {
      ...save.data,
      party: [{
        ...heros('h'), skills: [{ id: 'calme' }, { id: 'competence-disparue' }], talents: [{ talentId: 'beni' }, { talentId: 'talent-disparu' }], spells: ['sort-disparu'],
        diseases: [{ id: 'maladie-disparue' }], mutations: [{ id: 'mutation-disparue' }], traits: [{ id: 'trait-disparu' }], liveTraits: [{ id: 'trait-disparu' }],
        psychTraits: [{ type: 'psychologie-disparue' }], weapons: [arme('qualite-de-l-arme')], items: [arme('qualite-de-l-objet')],
      }] as unknown as SaveGame['data']['party'],
    };
    const { etat, retraits } = chargerLaSave(save, cat);
    const [h] = etat.party;
    expect([h.skills.map((x) => x.id), h.talents.map((x) => x.talentId), h.spells, h.diseases, h.mutations, h.traits, h.liveTraits, h.psychTraits]).toEqual([['calme'], ['beni'], [], [], [], [], [], []]);
    expect([h.weapons[0].qualities, h.items![0].qualities]).toEqual([[{ id: 'devastatrice' }], [{ id: 'devastatrice' }]]);
    expect(retraits?.entrees).toEqual({
      skills: ['competence-disparue'], talents: ['talent-disparu'], spells: ['sort-disparu'], maladies: ['maladie-disparue'], mutations: ['mutation-disparue'],
      traits: ['trait-disparu'], psychologies: ['psychologie-disparue'], qualities: ['qualite-de-l-arme', 'qualite-de-l-objet'],
    });
  });

  it('retire le plan de carrière hors du catalogue de la partie et le nomme, garde un plan connu', () => {
    const connu = collectionDuCatalogue('plansDeCarriere', catalogueDuProcessus())[0].id;
    const save = snapshotSave(sousLeBanc(etatInitialDuJeu()), 'x');
    save.data = { ...save.data, party: [{ ...heros('h'), planDeCarriere: 'plan-hors-catalogue' }, { ...heros('k'), planDeCarriere: connu }] as unknown as SaveGame['data']['party'] };
    const { etat, retraits } = chargerLaSave(save);
    expect(etat.party.map((h) => h.planDeCarriere)).toEqual([undefined, connu]);
    expect('planDeCarriere' in etat.party[0]).toBe(false);
    expect(retraits).toEqual({ regles: [], etats: [], groupes: [], entrees: { plansDeCarriere: ['plan-hors-catalogue'] }, profils: [] });
  });

  it('les Terreurs subies d’un héros traversent l’écriture et la relecture de la save (ADE II 31 l.5)', () => {
    const terreursSubies = [{ brise: 2, groupes: ['skaven'] }, { brise: 1, groupes: [] }];
    const save = snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), party: [{ ...heros('h'), terreursSubies }] as unknown as EtatDeJeu['party'] }), 'x');
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    expect(chargerLaSave(lue).etat.party[0].terreursSubies).toEqual(terreursSubies);
  });

  it('une assise d’un héros absent du groupe est élaguée ; une scène sans assise n’en gagne pas le champ', () => {
    const sans = emptyScene('scene-sans-assise', 4, 4);
    expect('seatAssignments' in chargerLaSave(snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), scene: sans }), 'x')).etat.scene!).toBe(false);
    const avec = { ...emptyScene('scene-assise', 4, 4), seatAssignments: { 'table-absente': { 'place-1': { kind: 'groupe' as const, rang: 0 } } } };
    expect(chargerLaSave(snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), scene: avec }), 'x')).etat.scene!.seatAssignments).toEqual({});
  });

  it('re-dérive la couche narrative du paquet de campagne', () => {
    const narratif = { chapitres: [] } as unknown as NonNullable<EtatDeJeu['campaignNarratif']>;
    const campaignDoc = { scenes: [emptyScene('scene-du-paquet', 4, 4)], narratif, startSceneId: 'scene-du-paquet', projet: null };
    expect(chargerLaSave(snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), campaignDoc }), 'x')).etat.campaignNarratif).toEqual(narratif);
  });

  it('la partie ouverte ne partage rien avec la save : reprise deux fois, elle rend deux fois le même état', () => {
    const save = snapshotSave(sousLeBanc({ ...etatInitialDuJeu(), party: [combattantDeTest({ id: 'h1', camp: 'groupe', label: 'Un' })] }), 'x');
    poserLEtat(chargerLaSave(save).etat.party[0], 'extenue', 1, catalogueDuBanc());
    expect(chargerLaSave(save).etat.party[0].conditions).toEqual([]);
  });
});

describe('refusDeSauvegarde — l’hôte hors combat seul écrit la save', () => {
  it('en combat : `combat` ; le groupe anéanti : `aneanti` ; chez un invité, quel que soit son siège : `invite` ; sinon rien', () => {
    const net = initialNet();
    const invite = { ...net, mode: 'invite' as const, mySeat: 2 };
    const calme = { battle: null, massBattle: null, serieSubie: null, partyWiped: false };
    expect(refusDeSauvegarde({ ...calme, battle: {} as BattleState, net })).toBe('combat');
    expect(refusDeSauvegarde({ ...calme, battle: {} as BattleState, net: invite })).toBe('combat');
    expect(refusDeSauvegarde({ ...calme, massBattle: {} as EtatDeJeu['massBattle'], net }), 'la bataille de masse, que la save ne porte pas (MyEdO/game#7672)').toBe('combat');
    expect(refusDeSauvegarde({ ...calme, net: invite })).toBe('invite');
    expect(refusDeSauvegarde({ ...calme, partyWiped: true, net }), 'MyEdO/game#7404').toBe('aneanti');
    expect(refusDeSauvegarde({ ...calme, net })).toBeNull();
  });
});

describe('le point de reprise — l’arrivée dans une autre scène d’une campagne', () => {
  it('l’arrivée du groupe dans une autre scène le pose ; l’entrée dans la première scène, un autre événement ou un appel programmé, non', () => {
    expect(estUnPointDeReprise({ type: 'emis', evt: 'arrivee_en_scene', payload: { sceneId: 'bourg', neuve: false } })).toBe(true);
    expect(estUnPointDeReprise({ type: 'emis', evt: 'arrivee_en_scene', payload: { sceneId: 'bourg', neuve: true } })).toBe(false);
    expect(estUnPointDeReprise({ type: 'emis', evt: 'scene_dirty', payload: undefined })).toBe(false);
    expect(estUnPointDeReprise({ type: 'marqueGagnee', porteur: 'h', marque: { kind: 'etat', id: 'a-terre' }, perte: null })).toBe(false);
  });

  it('il se garde pour une campagne lancée, hors combat et au siège de l’hôte ; jamais pour un scénario de test', () => {
    const campagne = { scenes: [], narratif: { chapitres: [] } as unknown as NonNullable<EtatDeJeu['campaignNarratif']>, startSceneId: 's', projet: { id: 'campagne' } };
    const calme = { battle: null, massBattle: null, serieSubie: null, partyWiped: false, net: initialNet() };
    expect(pointDeRepriseAGarder({ ...calme, campaignDoc: campagne })).toBe(true);
    expect(pointDeRepriseAGarder({ ...calme, net: { ...calme.net, mode: 'invite', mySeat: 1 }, campaignDoc: campagne }), 'un invité').toBe(false);
    expect(pointDeRepriseAGarder({ ...calme, battle: {} as BattleState, campaignDoc: campagne }), 'en combat').toBe(false);
    expect(pointDeRepriseAGarder({ ...calme, partyWiped: true, campaignDoc: campagne }), 'le groupe anéanti').toBe(false);
    expect(pointDeRepriseAGarder({ ...calme, campaignDoc: { ...campagne, projet: null } }), 'un scénario de test').toBe(false);
    expect(pointDeRepriseAGarder({ ...calme, campaignDoc: null }), 'aucun paquet').toBe(false);
  });
});

it('un engin, une munition ou un nombre inconnus aux pièces du navire refusent la save (MDG 57 l.45-59)', () => {
  const lue = (trappingId: string, munition: object = {}) => {
    const vessel = { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() };
    const { item, ammo } = hydratePoste({ engin: { id: 'canon-moyen' }, munitions: { 'boulet-et-poudre': 3 } }, 'navire-1-canon-moyen-0');
    const banc = ouvrirLeBanc({ etat: { vessel: { ...vessel, pieces: [{ item: { ...item, trappingId }, ammo: ammo!.map((m) => ({ ...m, ...munition })) }] } as never } });
    const save = lireSave(sauverLeBanc(banc), null, banc.getState().catalogue);
    return typeof save === 'string' ? save : save.data.vessel!.pieces!.length;
  };
  expect([lue('canon-moyen'), lue('inconnu'), ...[{ trappingId: 'inconnu' }, { qty: 0 }, { qty: 1.5 }].map((m) => lue('canon-moyen', m))]).toEqual([1, ...Array(4).fill('sceneInvalide')]);
});
