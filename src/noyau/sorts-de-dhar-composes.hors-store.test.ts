/**
 * Les mécaniques que demandent les derniers Sorts de magie noire, jouées par des Sorts de fixture : les victimes prises autour de la
 * cible, le Test par pion, les portes jumelles, la frappe à la ronde, l'acquis perdu, le Trait psychologique au choix et projeté, le
 * ciel composé, le Test avant un acte hostile en zone et au Tir rapide, et le Sort ouvert chassé par sa seule Imparfaite.
 * TOS 28 ; EDOC 103 l.34, EDOC 104 l.25 ; #7492
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { setCadence } from '../engine/cadence';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { effectivePsychTraits } from '../engine/psychology';
import { ciblePsy } from '../engine/psych/ciblage';
import type { Combatant } from '../engine/types';
import type { Banc } from './banc.testkit';
import { applyMiscast } from './combat/contrecoupDuSort';
import { openAttackCascade } from './combat/attaque';
import { buildAiInput } from './combat/vueIA';
import { avanceEtapeCascade, draineEtapes, jouerLaFrappe } from './cascade.testkit';
import { enSequence, feuilleDOps, incanterEnCombat, ouvrirLeCombatDeSorts, sortEnCombat } from './incantationEnCombat.testkit';
import { meteoDuLieu } from './meteoDuLieu';
import { deDeCombat, jouerLeTourDeLIA, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { decisionNotee } from './monde/ai';
import { poserLesSorts } from './sortDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const RIEN = enSequence();
const CALME = { id: 'calme' };
const INSTANT = { duration: { kind: 'instant' } };
const surLaCible = (...ops: object[]) => feuilleDOps('target', ...ops);
const AVEUGLE = { op: 'condition', id: { id: 'aveugle' } };

const AUTOUR = sortEnCombat('autour', { kind: 'pourChaque', who: { auChoix: { count: 2, range: 4, autourDeLaCible: true } }, faire: surLaCible(AVEUGLE) });
const ENTRAVE = sortEnCombat('entrave', surLaCible({ op: 'condition', id: { id: 'empetre' }, value: 3 }, { op: 'effetsDeclenches', sansEcheance: true, effects: [{ trigger: 'onTurnStart', on: 'soi',
  flow: { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire', parPion: { id: 'empetre' } }, reussite: surLaCible({ op: 'removeCondition', id: { id: 'empetre' }, value: 1 }), echec: RIEN } }] }));
const MARCHE = sortEnCombat('marche', surLaCible({ op: 'effetsDeclenches', sansEcheance: true, effects: [{ trigger: 'onTurnStart', on: 'soi',
  flow: surLaCible({ op: 'push', metres: { times: { of: { movement: true }, facteur: 2 } }, direction: 'auChoixAChaqueFois' }) }] }));
const PERTE_AU_TOUR = sortEnCombat('perte-au-tour', surLaCible({ op: 'effetsDeclenches', sansEcheance: true, effects: [{ trigger: 'onTurnStart', on: 'soi',
  flow: { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: RIEN, echec: surLaCible({ op: 'loseTurn' }) } }] }));
const PORTES = sortEnCombat('portes', feuilleDOps('caster', { op: 'zone', shape: 'disc', jumelle: true }), { target: { kind: 'area', span: 'diameter', metres: 4 } });
const POUSSE = sortEnCombat('pousse', surLaCible({ op: 'push', metres: 4, direction: 'O' }), INSTANT);
const SPASME = sortEnCombat('spasme', surLaCible({ op: 'grantFreeAttack', weapon: 'mainHand', when: 'immediate', aLaRonde: 1, nue: true }), INSTANT);
const VIDE = sortEnCombat('vide', surLaCible({ op: 'perdreUnAcquis', parmi: ['skill'], auHasard: true, aNu: true, ouvreALAuteur: true }), INSTANT);
const hantise = (autre: string) => ({ op: 'grantPsychTrait', auChoix: ['haine', autre].map((id) => ({ psychType: { id } })) });
const HANTE = sortEnCombat('hante', surLaCible({ op: 'aura', rangeM: 8, affects: 'tous', passive: [{ ...hantise('phobie'), envers: 'porteur' }] }));
const RAGE = sortEnCombat('rage', surLaCible({ ...hantise('frenesie'), envers: 'personneChoisie', durationRounds: 2 }), INSTANT);
const CIEL = sortEnCombat('ciel', feuilleDOps('caster', { op: 'meteoImposee', heures: 2, auChoix: ['temps', 'vent', 'visibilite'] }), { target: { kind: 'self' }, ...INSTANT });
const CHARME = sortEnCombat('charme', surLaCible({ op: 'testDAgir', tests: [{ skill: CALME, difficulty: 'intermediaire' }], contre: 'lunLAutre', echec: [{ op: 'condition', id: { id: 'surpris' } }] }));
const NAPPE = sortEnCombat('nappe', surLaCible({ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }), { target: { kind: 'area', span: 'diameter', metres: 8 }, ...INSTANT });
const OUVERT = sortEnCombat('ouvert', RIEN, { missile: true, damage: 2, ...INSTANT });
const DON = sortEnCombat('don', feuilleDOps('caster', { op: 'sortOuvert', auChoix: true }, { op: 'effetsDeclenches', effects: [{ trigger: 'onMiscast', on: 'soi', surLeSortOuvert: true,
  flow: surLaCible({ op: 'leverLEffetDurable', spell: { id: 'don' } }, { op: 'oublierLeSort', spell: { id: 'don' }, ecrits: true }) }] }), { target: { kind: 'self' }, duration: { kind: 'rounds', value: 9 } });

const DU_CHAOS = sortEnCombat('du-chaos', RIEN, { famille: 'chaos', ...INSTANT });

const SORTS = [DU_CHAOS, AUTOUR, ENTRAVE, MARCHE, PERTE_AU_TOUR, PORTES, POUSSE, SPASME, VIDE, HANTE, RAGE, CIEL, CHARME, NAPPE, OUVERT, DON];
const ouvrir = (cible: SurchargeDeCombattant = {}, autres: Combatant[] = [], lanceur: SurchargeDeCombattant = {}) => ouvrirLeCombatDeSorts(SORTS, cible, autres, { lanceur });
const temoin = (id: string, x: number, y = 6, champs: SurchargeDeCombattant = {}) => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, ...champs });
const a = (c: Combatant, etat: string) => c.conditions.some((x) => x.id === etat);
const perdues = (c: Combatant) => c.wounds.max - c.wounds.current;

describe('Autour de la cible (TOS 28 l.180)', () => {
  poserLesSorts(...SORTS);
  it('les autres victimes se prennent à portée de la cible, non du lanceur', () => {
    const { banc, acteur } = ouvrir({ pos: { x: 14, y: 6 } }, [temoin('pres', 15), temoin('duLanceur', 7)]);
    const offertes: string[] = [];
    incanterEnCombat(banc, AUTOUR, { choisir: (e) => { offertes.push(...(e.options ?? []).map((o) => o.key)); return e.options?.find((o) => o.key.includes('pres'))?.key; } });
    expect([offertes.some((k) => k.includes('duLanceur')), a(acteur('cible'), 'aveugle'), a(acteur('pres'), 'aveugle'), a(acteur('duLanceur'), 'aveugle')]).toEqual([false, true, true, false]);
  });
});

describe('Le Tour qui s’ouvre (TOS 28 l.89, l.107)', () => {
  poserLesSorts(...SORTS);
  const commeSienne = (jouer: (banc: Banc) => void, s = ENTRAVE) => {
    const { banc, acteur } = ouvrir({ camp: 'groupe' }, [temoin('autre', 1, 1)]);
    incanterEnCombat(banc, s);
    ouvrirLeTourSuivant(banc, 'lanceur', 'cible');
    jouer(banc);
    return { banc, acteur };
  };
  it('un Test par pion, chacun réussi en ôte un', () => {
    const des = [1, 99, 1];
    const { acteur } = commeSienne((banc) => draineEtapes(banc.getState, 40, (e) => (e.kind === 'testDeclenche' ? des.shift() : undefined)));
    expect([des.length, acteur('cible').conditions.find((x) => x.id === 'empetre')?.value]).toEqual([0, 1]);
  });

  it('la direction de la poussée, deux Mouvements, se choisit à chaque Tour, ou l’on reste sur place', () => {
    const jouer = (cle: string) => {
      const { acteur } = commeSienne((banc) => draineEtapes(banc.getState, 40, undefined, (e) => (e.kind === 'choixDOp' ? cle : undefined)), MARCHE);
      return acteur('cible').pos;
    };
    const [est, place] = [jouer('E'), jouer('surPlace')];
    expect([est!.x - 9, place]).toEqual([4, expect.objectContaining({ x: 9, y: 6 })]);
  });

  it('`loseTurn` posé au Test de l’ouverture prend ce Tour, non le suivant', () => {
    const { banc, acteur } = commeSienne((b) => draineEtapes(b.getState, 40, () => 99), PERTE_AU_TOUR);
    const { battle } = banc.getState();
    expect([battle!.order[battle!.turn], battle!.acted, battle!.movementUsed > 0, !!acteur('cible').loseNextAction]).toEqual(['cible', true, true, false]);
  });
});

describe('Les portes jumelles (TOS 28 l.27-33)', () => {
  poserLesSorts(...SORTS);
  it('qui est poussé dans l’une ressort par l’autre', () => {
    const { banc, acteur } = ouvrir({ pos: { x: 16, y: 6 } }, [temoin('passant', 11)]);
    incanterEnCombat(banc, PORTES);
    incanterEnCombat(banc, POUSSE, { vise: 'passant' });
    expect(acteur('passant').pos!.x).toBeGreaterThan(14);
  });

  it('l’IA marche vers la porte qui raccourcit sa route, et droit sur son adversaire sans elle', () => {
    const but = (ouvertes: boolean) => {
      const { banc, acteur } = ouvrir({ pos: { x: 16, y: 6 } }, [temoin('passant', 18, 9, { movement: 4, weapons: [{ uid: 'epee', label: 'Épée', type: 'melee', damage: { flat: 6, plusBF: false }, qualities: [] }] })]);
      incanterEnCombat(banc, PORTES);
      if (!ouvertes) banc.setState((s) => ({ battle: { ...s.battle!, zones: [] } }));
      ouvrirLeTourSuivant(banc, 'lanceur', 'passant');
      const { action } = decisionNotee(buildAiInput(acteur('passant'), banc.getState));
      const { zones = [] } = banc.getState().battle!;
      const vers = 'to' in action ? action.to : undefined;
      return { marche: !!vers, franchie: zones.some((z) => !!vers && z.tiles.some((t) => t.x === vers.x && t.y === vers.y)) };
    };
    expect([but(true), but(false)]).toEqual([{ marche: true, franchie: true }, { marche: true, franchie: false }]);
  });

  const EPEE = { weapons: [{ uid: 'epee', label: 'Épée', type: 'melee' as const, damage: { flat: 6, plusBF: false }, qualities: [] }] };
  /** Les cases x du passant, au Mouvement `movement`, d'une porte ouverte en `porte` à sa proie. */
  const parcours = (depuis: number, proie: number, movement: number, porte = 14): number[] => {
    const { banc, acteur } = ouvrir({ pos: { x: porte, y: 6 } }, [temoin('passant', depuis, 6, { movement, ...EPEE }), temoin('proie', proie, 6, { camp: 'groupe' })], { camp: 'ennemis', pos: { x: 2, y: 6 } });
    banc.setState({ scene: { ...emptyScene('large', 40, 12), metresPerTile: 2 } });
    incanterEnCombat(banc, PORTES);
    const { battle } = banc.getState();
    const reste = battle!.combatants.filter((c) => c.id !== 'cible'), ordre = reste.map((c) => c.id);
    banc.setState({ battle: { ...battle!, combatants: reste, order: ordre, baseOrder: ordre } });
    deDeCombat(50);
    setCadence('auto');
    banc.setState((s) => ({ net: { ...s.net, gmSeat: undefined } }));
    const cases = [depuis];
    while (cases.length < 6 && Math.abs(cases[cases.length - 1] - proie) > 1) {
      jouerLeTourDeLIA(banc, 'lanceur', 'passant');
      cases.push(acteur('passant').pos!.x);
    }
    return cases;
  };
  it.each([3, 4, 5])('au Mouvement %i, l’IA ne prend jamais la porte qui l’éloigne de son adversaire', (movement) => {
    const [pres, loin] = [parcours(9, 20, movement), parcours(9, 34, movement)];
    expect([pres.includes(4), loin.includes(4), loin[loin.length - 1] >= 27]).toEqual([false, false, true]);
    expect(Math.abs(pres[pres.length - 1] - 20)).toBeLessThanOrEqual(1);
  });

  it('celle qui mène à l’adversaire porte l’IA au contact', () => {
    expect(parcours(18, 1, 5)).toHaveLength(2);
  });

  it.each([[4, 18], [4, 9], [5, 18], [5, 9]])('au Mouvement %i, une porte ouverte sur l’adversaire laisse l’IA partie de %i venir au contact', (movement, depuis) => {
    const pas = parcours(depuis, 14, movement);
    expect(Math.abs(pas[pas.length - 1] - 14)).toBeLessThanOrEqual(1);
  });
});

describe('La frappe à la ronde (TOS 28 l.73)', () => {
  poserLesSorts(...SORTS);
  it('la cible frappe chacun de ses voisins, amis compris, elle exceptée, ses dons tus jusqu’au bout', () => {
    const { banc, acteur } = ouvrir({ characteristics: { 'capacite-de-combat': 95 }, talents: [{ talentId: 'coup-puissant', times: 1 }],
      weapons: [{ uid: 'epee', label: 'Épée', type: 'melee', damage: { flat: 6, plusBF: false }, qualities: [] }] }, [temoin('ami', 10), temoin('autre', 9, 7), temoin('loin', 14)]);
    deDeCombat(11);
    incanterEnCombat(banc, SPASME, { jusqua: 'jetDAttaque' });
    const jeu = banc.getState;
    const tus = () => (acteur('cible').activeEffects ?? []).filter((e) => e.suppressedSource).length;
    const frappes: [string, number][] = [];
    for (let i = 0; i < 4 && attaqueEnCours(jeu()); i++) {
      jouerLaFrappe(jeu, 11);
      frappes.push([defenseEnCours(jeu())!.defenderId, tus()]);
      jouerLaDefense(jeu, 97);
      for (let n = 0; n < 20 && jeu().pendingCascade && !attaqueEnCours(jeu()); n++) avanceEtapeCascade(jeu);
    }
    expect([frappes, tus()]).toEqual([[['ami', 1], ['autre', 1]], 0]);
    expect(['ami', 'autre', 'loin', 'cible'].map((id) => perdues(acteur(id)) > 0)).toEqual([true, true, false, false]);
  });
});

describe('L’acquis perdu (TOS 28 l.115-117)', () => {
  poserLesSorts(...SORTS);
  it('la Compétence tombe à sa Caractéristique, le lanceur joueur pouvant l’acheter, un autre la recevant', () => {
    const jouer = (camp: 'groupe' | 'ennemis') => {
      const { banc, acteur } = ouvrir({ camp: camp === 'groupe' ? 'ennemis' : 'groupe', skills: [{ id: 'escalade', characteristic: 'force', advances: 12 }] }, [], { camp, ...(camp === 'ennemis' ? { porteurDeFiche: { ref: 'humain' } } : {}) });
      incanterEnCombat(banc, VIDE);
      const avances = (id: string) => acteur(id).skills.find((s) => s.id === 'escalade')?.advances ?? 0;
      return [avances('cible'), avances('lanceur'), (acteur('lanceur').activeEffects ?? []).flatMap((e) => e.passive ?? []).map((o) => o.op)];
    };
    expect([jouer('groupe'), jouer('ennemis')]).toEqual([[0, 0, ['grantCareerSkill']], [0, 12, []]]);
  });
});

describe('Les Sorts du Chaos (EDOC 103 l.32-34)', () => {
  poserLesSorts(...SORTS);
  it('sous leur option, un double prend au lanceur une Augmentation de son choix', () => {
    const jouer = (option: boolean) => {
      const { composition } = catalogueDuProcessus();
      const { banc, acteur } = ouvrirLeCombatDeSorts(SORTS, {}, [], { catalogue: catalogueAvec({}, { ...composition, regles: { ...composition.regles, 'sorts-du-chaos': option } }) });
      incanterEnCombat(banc, DU_CHAOS, { de: 99, choisir: (e) => (e.kind === 'choixDOp' ? e.options?.find((o) => o.key.includes('priere'))?.key : undefined) });
      return acteur('lanceur').skills.map((s) => s.advances);
    };
    expect([jouer(true), jouer(false)]).toEqual([[35, 34], [35, 35]]);
  });
});

describe('Le Trait psychologique au choix (TOS 28 l.133-136)', () => {
  poserLesSorts(...SORTS);
  const choisir = (cle: string) => (e: { kind: string }) => (e.kind === 'choixDOp' ? cle : undefined);
  it('projeté par une aura, il vise qui la porte, et part avec elle', () => {
    const { banc, acteur } = ouvrir({}, [temoin('pres', 10), temoin('loin', 20)]);
    incanterEnCombat(banc, HANTE, { choisir: choisir('phobie/') });
    const { catalogue } = banc.getState();
    const portes = (id: string) => effectivePsychTraits(acteur(id), catalogue).map((t) => [t.type, t.cible]);
    expect([portes('pres'), portes('loin'), portes('cible')]).toEqual([[['phobie', ciblePsy.individu('cible')]], [], []]);
    acteur('pres').psychState = [{ type: 'phobie', cible: ciblePsy.individu('cible'), active: true }] as never;
    acteur('pres').pos = { x: 25, y: 6 };
    banc.setState((s) => ({ battle: { ...s.battle! } }));
    expect([portes('pres'), acteur('pres').psychState?.[0]?.active]).toEqual([[], false]);
  });

  it('accordé, il dure ses Rounds ; un Trait sans Cible part sans elle', () => {
    const { banc, acteur } = ouvrir({}, [temoin('pres', 10)]);
    incanterEnCombat(banc, RAGE, { choisir: choisir('frenesie/') });
    const pose = acteur('cible').activeEffects!.find((e) => e.grantedPsychTrait)!;
    expect([pose.grantedPsychTrait!.type, pose.grantedPsychTrait!.cible, pose.duration]).toEqual(['frenesie', undefined, expect.objectContaining({ scale: 'rounds', left: 2 })]);
  });
});

describe('Le ciel composé (TOS 28 l.164)', () => {
  poserLesSorts(...SORTS);
  it('à terre, le lanceur choisit le temps et la visibilité, rendus à l’échéance', () => {
    const { banc } = ouvrir();
    const vues: string[] = [];
    const cles: Record<string, string> = { temps: 'neige', visibilite: 'brouillard' };
    incanterEnCombat(banc, CIEL, { choisir: (e) => {
      if (e.kind !== 'choixDOp') return undefined;
      const cle = Object.values(cles).find((k) => e.options?.some((o) => o.key === k));
      vues.push(String(cle));
      return cle;
    } });
    expect([vues, meteoDuLieu(banc.getState())]).toEqual([['neige', 'brouillard'], { temps: 'neige', subi: { temps: 'neige' }, visibilite: 'brouillard', visibiliteM: 45 }]);
    const { compagnieDuGroupe, ...ailleurs } = banc.getState();
    expect([meteoDuLieu(banc.getState(), 'autre'), meteoDuLieu({ ...ailleurs, compagnieDuGroupe: 'autre' }, compagnieDuGroupe)]).toEqual([{}, expect.objectContaining({ temps: 'neige' })]);
    banc.getState().avancerLHorloge(121);
    expect([meteoDuLieu(banc.getState()), banc.getState().meteosDuCiel]).toEqual([{}, []]);
  });

  it('une save qui le garde se relit ; un axe inconnu, ou absent du jour de mer gardé, la refuse', () => {
    const { banc } = ouvrir();
    const save = snapshotSave(banc.getState(), '2026-12-25T00:00:00Z');
    const lue = (avant: object) => typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, meteosDuCiel: [{ compagnie: 'c', label: 'x', jusqua: 9, meteo: { temps: { id: 'neige' } }, avant }] } }), null, banc.getState().catalogue) !== 'string';
    const jour = { precipitations: 'legeres', temperature: 'froide', visibilite: 'brouillard', vent: 'brise-fraiche' };
    const { vent: _vent, ...sansVent } = jour;
    expect([lue(jour), lue({ ...jour, vent: 'inconnu' }), lue(sansVent), lue({ ...jour, lune: 'pleine' })]).toEqual([true, false, false, false]);
  });
});

describe('Le Test avant un acte hostile (TOS 28 l.13)', () => {
  poserLesSorts(...SORTS);
  it('la zone qui couvre l’auteur le fait jeter ; raté, elle l’épargne, non ses voisins', () => {
    const jouer = (de: number) => {
      const { banc, acteur } = ouvrir({}, [temoin('voisin', 10)]);
      incanterEnCombat(banc, CHARME);
      const vues = incanterEnCombat(banc, NAPPE, { poser: (e) => (e.kind === 'protection' ? de : undefined) }).map((e) => e.kind);
      return [vues.filter((k) => k === 'protection').length, perdues(acteur('cible')), perdues(acteur('voisin')), a(acteur('lanceur'), 'surpris')];
    };
    expect([jouer(1), jouer(99)]).toEqual([[1, 2, 2, false], [1, 0, 2, true]]);
  });

  it('le Tir rapide ne s’ouvre qu’une fois le Test réussi', () => {
    const jouer = (de: number) => {
      const { banc } = ouvrir({}, [], { weapons: [{ uid: 'arc', label: 'Arc', type: 'distance', damage: { flat: 4, plusBF: false }, range: 60, qualities: [] }] });
      incanterEnCombat(banc, CHARME);
      openAttackCascade(banc.getState, banc.setState, { attackerId: 'lanceur', targetId: 'cible', location: null, result: null, interrupt: true, tirImmobile: true, weaponUid: 'arc' }, fixtureText('Tir rapide'), 'action/tirer');
      const vue = avanceEtapeCascade(banc.getState, () => de);
      banc.jusquA((e) => !!attaqueEnCours(e), 5);
      return [vue, !!attaqueEnCours(banc.getState())];
    };
    expect([jouer(1), jouer(99)]).toEqual([['protection', true], ['protection', false]]);
  });
});

describe('Le Sort ouvert chassé (EDOC 104 l.25)', () => {
  poserLesSorts(...SORTS);
  it('par la seule Imparfaite du Sort reçu, qui efface celui qui l’ouvrait', () => {
    const jouer = (sort: string) => {
      const ecrit = (id: string) => ({ ...itemFromTrappingById('parchemin-de-sort', idsDeTest)!, uid: id, spec: id });
      const { banc, acteur } = ouvrir({}, [], { items: [ecrit(DON.id), ecrit(OUVERT.id)] });
      incanterEnCombat(banc, DON, { choisir: (e) => (e.kind === 'choixDOp' ? OUVERT.id : undefined) });
      applyMiscast(banc.getState, banc.setState, acteur('lanceur'), 'mineure', { sort });
      return [!!acteur('lanceur').activeEffects?.some((e) => e.sortOuvert), acteur('lanceur').spells!.includes(DON.id), acteur('lanceur').items!.map((i) => i.uid)];
    };
    expect([jouer(CHARME.id), jouer(OUVERT.id)]).toEqual([[true, true, [DON.id, OUVERT.id]], [false, false, [OUVERT.id]]]);
  });
});
