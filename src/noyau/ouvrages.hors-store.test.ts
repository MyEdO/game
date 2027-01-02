/**
 * Les ouvrages d'un héros d'un interlude à l'autre (MyEdO/game#7490) : plusieurs à la fois, chacun à son Test étendu, un travail à
 * DR fixe coté par ses options et achevé selon elles, mené sur place, à plusieurs et aidé, abandonné, gardé en sauvegarde.
 * LDB 23 l.74-100 ; CRB 048 l.98-127 ; LSS 42 l.13-73
 *
 * Activités, objet, sortes d'établissement DÉCLARÉS par la suite.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolution } from '../engine/resolution.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { ouvrageDArtisanat } from '../engine/activities';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, SkillInstance } from '../engine/types';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { AxeDe } from './choixDesFenetres';
import { avecLaPosition } from './compagnies';
import { ouvrageDe, outiller, pratiquer, tirerSansEffet, type Composee, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';
import type { MapPlace } from './worldMap';

const source = sourceDuCoeur('4e');
const ARTISANAT = 'craft';
const FACONNER = 'faconner-de-fixture';
const BATIR = 'elever-de-fixture';
const REPRENDRE = 'reprendre-de-fixture';
const COPIER = 'copier-de-fixture';
const RECOMPENSE = 'recompense-de-fixture';
const STATUETTE = 'statuette-de-fixture';
const TOUR = 'tour-de-fixture';
const CARRIERE_DE_PIERRE = 'carriere-de-fixture';
const POLIE = 'polie-de-fixture';
const EPAISSE = 'epaisse-de-fixture';
const OFFERTE = 'offerte-de-fixture';
const [OUVRAGE, EPAIS] = ['ouvrage-de-fixture-7490', 'ouvrage-epais-de-fixture-7490'];

const refus = (texte: string) => ({ texte });
const sorteDeBien = (id: string, marques: string[]) => ({
  id, type: 'lieux-services', label: id, source, bienDeHeros: true, niveaux: [{ price: { montant: { brass: 0 }, payeur: 'heros' }, source }], marques: marques.map((m) => ({ id: m, label: m })),
});
const pose = (marque: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'marquer', sorte: { id: TOUR }, marque }] } });
const leve = (marque: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'demarquer', sorte: { id: TOUR }, marques: [marque] }] } });
const tient = (marque?: string) => ({ kind: 'etablissements', sortes: [TOUR], min: 1, duHeros: true, ...(marque ? { marque: { id: marque } } : {}) });
const possession = (id: string, champs: object) => ({ id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, qualities: [], price: { gold: 0, silver: 0, brass: 80 }, availability: 'commune', source, ...champs });
const activite = (id: string, ouvrage: object, champs: object = {}) => ({
  id, type: 'activities', label: id, contexts: ['interlude'], source, resolution: resolution({ skill: { id: 'resistance' }, difficulty: 'accessible' }), ouvrage: { cote: 'fixe', ...ouvrage }, ...champs,
});
const CAT = catalogueAvec({
  'qualities.json': [
    { id: POLIE, type: 'qualities', label: 'Polie', polarite: 'atout', subType: 'objet', source },
    { id: EPAISSE, type: 'qualities', label: 'Épaisse', polarite: 'atout', subType: 'objet', indice: { label: 'Indice' }, capabilities: { repetable: true }, source },
    { id: OFFERTE, type: 'qualities', label: 'Offerte', polarite: 'atout', subType: 'armure', source },
  ],
  'trappings.json': [possession(STATUETTE, { availability: null, price: null, specsSource: 'difficulties' }), possession(OUVRAGE, {}), possession(EPAIS, { qualities: [{ id: EPAISSE, value: 3 }] })],
  'lieux-services.json': [sorteDeBien(TOUR, ['basse', 'haute', 'gardee']), sorteDeBien(CARRIERE_DE_PIERRE, ['carriers'])],
  'activities.json': [
    {
      id: RECOMPENSE, type: 'activities', label: RECOMPENSE, contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 8 } }] } }, echec: { kind: 'sequence', etapes: [] } },
    },
    activite(FACONNER, {
      dr: 4, materiaux: { brass: 10 }, outillage: true, donne: { objet: { id: STATUETTE }, unites: 2 },
      options: [
        { id: 'pierre', label: 'Pierre', valeurs: [{ id: 'tendre', specialisation: 'facile' }, { id: 'dure', specialisation: 'difficile', dr: 5 }] },
        { id: 'soins', label: 'Soins', auPlus: 2, valeurs: [
          { id: 'polie', quality: { id: POLIE }, dr: 3 }, { id: 'esquisse', label: 'Esquisse', moitie: true }, { id: 'hative', label: 'Hâtive', dr: -9 },
        ] },
      ],
    }, { resolution: resolution({ skill: { id: 'metier', spec: 'forgeron' }, difficulty: 'accessible' }) }),
    activite(COPIER, { dr: 4, donne: { objet: { id: STATUETTE } }, degresDEchec: [{ aPartirDe: 1, objet: { id: OUVRAGE } }, { aPartirDe: 4, objet: { id: EPAIS } }] }),
    activite(BATIR, {
      dr: 6, surPlace: true, acheve: { kind: 'effet', effet: { type: 'batir', sorte: { id: TOUR } } },
      options: [{ id: 'taille', label: 'Taille', valeurs: [
        { id: 'basse', label: 'Basse', acheve: pose('basse') },
        { id: 'haute', label: 'Haute', dr: 4, acheve: pose('haute'), when: { kind: 'skill', id: 'metier', spec: 'ingenieur', advances: 1 }, refus: refus('Il faut un ingénieur.') },
      ] }],
      equipe: { voie: { skill: { id: 'savoir', spec: 'geologie' }, difficulty: 'facile' }, aide: { sorte: { id: CARRIERE_DE_PIERRE }, marque: 'carriers' } },
      when: { kind: 'not', of: tient() }, refus: refus('Vous tenez déjà une tour ici.'),
    }),
    activite(REPRENDRE, {
      dr: 0, surPlace: true, when: tient(), refus: refus('Vous ne tenez aucune tour ici.'),
      options: [{ id: 'gage', label: 'Ouvrage', valeurs: [
        { id: 'rehausser', label: 'Rehausser', dr: 2, acheve: { kind: 'sequence', etapes: [leve('basse'), pose('haute')] }, when: tient('basse'), refus: refus('Votre tour est déjà haute.') },
        { id: 'garder', label: 'Garder', dr: 1, acheve: pose('gardee') },
      ] }],
    }),
  ],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const [DE_LA_CARRIERE, DE_LA_TOUR] = [CARRIERE_DE_PIERRE, TOUR].map((id) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, CAT));

const CARRIERE = [{ id: etablissementDeTest('carriere'), kind: { id: DE_LA_CARRIERE }, niveau: 1, marques: [{ id: 'carriers', compte: 4 }] }];

const [ICI, LOIN] = ['ici', 'loin'].map(lieuDeTest);
const [A, B, C] = ['A', 'B', 'C'];
const su = (id: string, spec: string | undefined, characteristic: SkillInstance['characteristic'], advances = 20): SkillInstance => ({ id, ...(spec === undefined ? {} : { spec }), characteristic, advances });
const FORGERON = su('metier', 'forgeron', 'dexterite');
const INGENIEUR = su('metier', 'ingenieur', 'dexterite');
const GEOLOGUE = su('savoir', 'geologie', 'intelligence');
const heros = (id: string, ...skills: SkillInstance[]): Combatant =>
  withBourseMoney(outiller(combattantDeTest({ id, label: id, camp: 'groupe', skills })), { gold: 50, silver: 0, brass: 0 }, idsDeTest, CAT);

/** Un interlude de quatre semaines ouvert sur `party`, ses Événements sans effet, au lieu `ICI`, loin de `LOIN`. */
function monter(party: Combatant[], services: MapPlace['services'] = []): Banc {
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 7490, desFixes: true, etat: { party } });
  const lieu = (id: MapPlace['id'], champs: object = {}) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille: 4, richesse: 1, region: { id: regionDeTest(id) }, ...champs });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [ICI, LOIN].map((l) => ({ id: regionDeTest(l), label: l, plan: { pos: { x: 0, y: 0 } } })), places: [lieu(ICI, { services }), lieu(LOIN)] },
    ...avecLaPosition(s, { lieu: ICI }), screen: 'interlude',
  }));
  ouvrir(banc);
  return banc;
}
function ouvrir(banc: Banc): void {
  banc.actions.ouvrirLInterlude(4);
  tirerSansEffet(banc.getState);
}
const lui = (banc: Banc, id = A): Combatant => banc.getState().party.find((h) => h.id === id)!;
const brass = (banc: Banc, id = A): number => toBrass(bourseOf(lui(banc, id)));
const reglage = (banc: Banc, axe: AxeDe<'interlude'>, id = A) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, id).valeurs ?? []).map((v) => ({ valeur: v.valeur, refus: v.refus?.motif ?? null }));
const composer = (banc: Banc, def: string, id = A) => banc.actions.fenetreChoisir('interlude', 'activite', def, id);
const refusDEntrer = (banc: Banc, def: string) => reglage(banc, 'activite').find((v) => v.valeur === def)?.refus;
/** La séance de `id` par `def`, son Test posé au DR `dr`. */
function seance(banc: Banc, def: string, dr: number, c: Composee = {}, id = A): void {
  pratiquer(banc.getState, id, def, c);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(dr >= 0), sl: drFixe(dr) }));
  banc.actions.jetValider('cascade');
}
const suivis = (banc: Banc, id = A) => (lui(banc, id).ouvrages ?? []).map((o) => [o.activite, o.objet?.id, o.fait, o.cible]);
const tour = (banc: Banc, lieu = ICI) => banc.getState().worldMap!.places.find((p) => p.id === lieu)!.services!.filter((x) => x.kind.id === DE_LA_TOUR).map((x) => (x.marques ?? []).map((m) => m.id));

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('un travail à DR fixe (LSS 42 l.46-73)', () => {
  it.each<[string, readonly string[], number]>([
    ['sans choix, la première option du groupe imposé', [], 4],
    ['chaque option ajoute ses DR', ['pierre|dure', 'soins|polie'], 12],
    ['la moitié se prend dans l’ordre des options', ['soins|polie', 'soins|esquisse'], 4],
    ['un DR au moins', ['soins|hative'], 1],
  ])('%s', (_cas, options, dr) => {
    const banc = monter([heros(A, FORGERON)]);
    const avant = brass(banc);
    pratiquer(banc.getState, A, FACONNER, { options });
    expect([suivis(banc), avant - brass(banc)]).toEqual([[[FACONNER, undefined, 0, dr]], 10]);
    expect(activiteOuverte(banc.getState())).toMatchObject({ difficulty: 'accessible', extendedDrTarget: dr });
  });

  it('n’offre plus d’option au-delà du plus que prend son groupe, et une prise se retire', () => {
    const banc = monter([heros(A, FORGERON)]);
    composer(banc, FACONNER);
    for (const o of ['soins|polie', 'soins|esquisse']) banc.actions.fenetreChoisir('interlude', 'ajouterLOption', o, A);
    expect([reglage(banc, 'ajouterLOption').map((v) => v.valeur), reglage(banc, 'retirerLOption').map((v) => v.valeur)]).toEqual([['pierre|dure'], ['soins|polie', 'soins|esquisse']]);
    banc.actions.fenetreChoisir('interlude', 'retirerLOption', 'soins|esquisse', A);
    expect(reglage(banc, 'ajouterLOption').map((v) => v.valeur)).toEqual(['pierre|dure', 'soins|esquisse', 'soins|hative']);
  });

  it('avance d’une séance à l’autre et donne l’objet que ses options composent', () => {
    const banc = monter([heros(A, FORGERON)]);
    seance(banc, FACONNER, 5, { options: ['pierre|dure', 'soins|polie'] });
    expect(suivis(banc)).toEqual([[FACONNER, undefined, 5, 12]]);
    seance(banc, FACONNER, 7);
    expect(suivis(banc)).toEqual([]);
    expect(lui(banc).items!.filter((i) => i.trappingId === STATUETTE)).toMatchObject([{ spec: 'difficile', qty: 2, qualities: [{ id: POLIE }] }]);
  });

  it.each<[string, readonly number[], string]>([
    ['sans échec, l’objet de l’ouvrage', [2, 2], STATUETTE],
    ['au premier degré, celui de ce palier', [-1, 9], OUVRAGE],
    ['d’une séance à l’autre, ils s’ajoutent', [-3, -1, 9], EPAIS],
    ['un Test réussi n’en retire aucun', [-2, 1, 9], OUVRAGE],
  ])('les degrés d’échec changent l’objet achevé (DSLF 041 l.99) : %s', (_cas, seances, objet) => {
    const banc = monter([heros(A)]);
    for (const dr of seances) seance(banc, COPIER, dr);
    expect([suivis(banc), lui(banc).items!.flatMap((i) => (i.trappingId && [STATUETTE, OUVRAGE, EPAIS].includes(i.trappingId) ? [i.trappingId] : []))]).toEqual([[], [objet]]);
  });
});

describe('plusieurs ouvrages à la fois (LDB 23 l.100)', () => {
  it('chacun avance seul, et le choix dit lequel poursuivre', () => {
    const banc = monter([heros(A, FORGERON)]);
    pratiquer(banc.getState, A, ARTISANAT, { ouvrage: OUVRAGE });
    const [premier] = lui(banc).ouvrages!;
    pratiquer(banc.getState, A, ARTISANAT, { chantier: NOUVEAU_CHANTIER, ouvrage: OUVRAGE });
    const [, second] = lui(banc).ouvrages!;
    seance(banc, FACONNER, 2);
    seance(banc, ARTISANAT, 3, { chantier: premier.uid });
    expect(lui(banc).ouvrages!.map((o) => [o.uid === premier.uid ? 1 : o.uid === second.uid ? 2 : 3, o.fait])).toEqual([[1, 3], [2, 0], [3, 2]]);
  });

  it('un Atout répétable se prend plusieurs fois et monte l’Indice de l’objet, un autre une seule (LDB 60 l.30-32)', () => {
    const banc = monter([heros(A, FORGERON)]);
    composer(banc, ARTISANAT);
    banc.actions.fenetreChoisir('interlude', 'ouvrage', OUVRAGE, A);
    for (const q of [EPAISSE, EPAISSE, POLIE]) banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', q, A);
    const offertes = reglage(banc, 'ajouterLaQualite').map((v) => v.valeur);
    expect([EPAISSE, POLIE, OFFERTE].map((q) => offertes.includes(q))).toEqual([true, false, false]);
    banc.actions.fenetreChoisir('interlude', 'retirerLaQualite', POLIE, A);
    banc.actions.fenetreChoisir('interlude', 'pratiquer', true, A);
    const { cible } = ouvrageDe(lui(banc))!;
    expect(cible).toBe(ouvrageDArtisanat(entreeDe('trappings', OUVRAGE, CAT)!, { atouts: [EPAISSE, EPAISSE], defauts: [] }, undefined, CAT)!.dr);
    seance(banc, ARTISANAT, cible);
    expect(lui(banc).items!.find((i) => i.trappingId === OUVRAGE)!.qualities).toEqual([{ id: EPAISSE, value: 2 }]);
  });

  it('monte de ses prises l’Indice que l’objet porte déjà', () => {
    const banc = monter([heros(A, FORGERON)]);
    pratiquer(banc.getState, A, ARTISANAT, { ouvrage: EPAIS, qualites: [EPAISSE, EPAISSE] });
    seance(banc, ARTISANAT, ouvrageDe(lui(banc))!.cible);
    expect(lui(banc).items!.find((i) => i.trappingId === EPAIS)!.qualities).toEqual([{ id: EPAISSE, value: 5 }]);
  });

  it('un ouvrage abandonné disparaît sans rendre ses matériaux, et le journal le dit', () => {
    const banc = monter([heros(A, FORGERON)]);
    seance(banc, FACONNER, 2);
    pratiquer(banc.getState, A, ARTISANAT, { ouvrage: OUVRAGE });
    const [travail, objet] = lui(banc).ouvrages!;
    const avant = brass(banc);
    const ecrites = capterLesEntrees(banc);
    composer(banc, ARTISANAT);
    expect(reglage(banc, 'abandonner').map((v) => v.valeur)).toEqual([objet.uid]);
    banc.actions.fenetreChoisir('interlude', 'abandonner', objet.uid, A);
    composer(banc, FACONNER);
    banc.actions.fenetreChoisir('interlude', 'abandonner', travail.uid, A);
    expect([suivis(banc), avant - brass(banc)]).toEqual([[], 0]);
    expect(faitsDe(ecrites).filter((f) => f.genre === 'ouvrage')).toMatchObject([
      { etape: 'abandonne', ouvrage: { id: OUVRAGE } }, { etape: 'abandonne', activite: { id: FACONNER } },
    ]);
  });

  it('un ouvrage ne s’abandonne pas pendant son Test', () => {
    const banc = monter([heros(A, FORGERON)]);
    pratiquer(banc.getState, A, FACONNER);
    expect(reglage(banc, 'abandonner').map((v) => v.refus)).toEqual(['deEnAttente']);
    banc.actions.jetAnnuler('cascade');
    expect(reglage(banc, 'abandonner').map((v) => v.refus)).toEqual([null]);
  });

  it('celui qui attend s’abandonne pendant le Test d’un autre', () => {
    const banc = monter([heros(A, FORGERON)]);
    pratiquer(banc.getState, A, ARTISANAT, { ouvrage: OUVRAGE });
    pratiquer(banc.getState, A, ARTISANAT, { chantier: NOUVEAU_CHANTIER, ouvrage: OUVRAGE });
    const [premier, second] = lui(banc).ouvrages!;
    pratiquer(banc.getState, A, ARTISANAT, { chantier: premier.uid });
    expect(activiteOuverte(banc.getState())?.chantier?.uid).toBe(premier.uid);
    expect(reglage(banc, 'abandonner')).toEqual([{ valeur: premier.uid, refus: 'deEnAttente' }, { valeur: second.uid, refus: null }]);
    banc.actions.fenetreChoisir('interlude', 'abandonner', second.uid, A);
    expect(lui(banc).ouvrages!.map((o) => o.uid)).toEqual([premier.uid]);
  });

  it('ils se retrouvent après l’interlude et une sauvegarde', () => {
    const banc = monter([heros(A, FORGERON)]);
    seance(banc, FACONNER, 2, { options: ['soins|polie'] });
    pratiquer(banc.getState, A, ARTISANAT, { ouvrage: OUVRAGE });
    const { ouvrages } = lui(banc);
    banc.actions.fenetreValider('interlude');
    expect(lui(banc).ouvrages).toEqual(ouvrages);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, CAT);
    if (typeof lue === 'string') throw new Error(lue);
    expect(chargerLaSave(lue, CAT).etat.party.find((h) => h.id === A)!.ouvrages).toEqual(ouvrages);
  });
});

describe('un travail mené sur place, à plusieurs (LSS 42 l.13-44)', () => {
  it('bâtit là où il a commencé, selon ses options, et ne s’y recommence pas', () => {
    const banc = monter([heros(A, INGENIEUR)]);
    seance(banc, BATIR, 4, { options: ['taille|haute'] });
    expect(suivis(banc)).toEqual([[BATIR, undefined, 4, 10]]);
    banc.setState((s) => avecLaPosition(s, { lieu: LOIN }));
    composer(banc, BATIR);
    expect(reglage(banc, 'chantier')).toEqual([]);
    banc.setState((s) => avecLaPosition(s, { lieu: ICI }));
    composer(banc, BATIR);
    expect(reglage(banc, 'chantier').map((v) => v.valeur)).toEqual([ouvrageDe(lui(banc))!.uid]);
    seance(banc, BATIR, 6);
    expect([suivis(banc), tour(banc)]).toEqual([[], [['haute']]]);
    expect(refusDEntrer(banc, BATIR)).toBe('accesReserve');
  });

  it('une option réservée se refuse, sa raison dite', () => {
    const banc = monter([heros(A)]);
    composer(banc, BATIR);
    expect(reglage(banc, 'ajouterLOption')).toEqual([{ valeur: 'taille|haute', refus: 'accesReserve' }]);
  });

  it('un second héros le poursuit ; un seul, le même, tient le Test de l’équipe', () => {
    const banc = monter([heros(A), heros(B, GEOLOGUE), heros(C, GEOLOGUE)]);
    seance(banc, BATIR, 1);
    const voies = (id: string) => { pratiquer(banc.getState, id, BATIR); return activiteOuverte(banc.getState())!.teste?.skill?.id; };
    expect(voies(B)).toBe('savoir');
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 1, success: verdictFixe(true), sl: drFixe(2) }));
    banc.actions.jetValider('cascade');
    expect([suivis(banc), suivis(banc, B)]).toEqual([[[BATIR, undefined, 3, 6]], []]);
    expect([ouvrageDe(lui(banc))!.equipiers, ouvrageDe(lui(banc))!.specialiste, voies(C)]).toEqual([[A, B], B, 'resistance']);
  });

  it('les gens d’un héros l’avancent d’un DR chacun à la clôture, une séance faite', () => {
    const banc = monter([heros(A)], CARRIERE as MapPlace['services']);
    banc.setState({ tenants: { [cleDuNoeud({ lieu: ICI, etablissement: etablissementDeTest('carriere') })]: { heros: { id: A } } } });
    seance(banc, BATIR, 1);
    banc.actions.fenetreValider('interlude');
    expect(suivis(banc)).toEqual([[BATIR, undefined, 5, 6]]);
    ouvrir(banc);
    banc.actions.fenetreValider('interlude');
    expect(suivis(banc), 'sans séance, nul ne l’avance').toEqual([[BATIR, undefined, 5, 6]]);
  });

  it('chacun de ces gens ne sert qu’un ouvrage', () => {
    const banc = monter([heros(A), heros(B)], CARRIERE as MapPlace['services']);
    banc.setState({ tenants: { [cleDuNoeud({ lieu: ICI, etablissement: etablissementDeTest('carriere') })]: { heros: { id: A } } } });
    seance(banc, BATIR, 3);
    seance(banc, BATIR, 1, { chantier: NOUVEAU_CHANTIER }, B);
    banc.actions.fenetreValider('interlude');
    expect([suivis(banc), suivis(banc, B), tour(banc)]).toEqual([[], [[BATIR, undefined, 2, 6]], [['basse']]]);
  });

  it('le Test de l’équipe se libère quand son tenant quitte le groupe', () => {
    const banc = monter([heros(A), heros(B, GEOLOGUE), heros(C, GEOLOGUE)]);
    seance(banc, BATIR, 1);
    seance(banc, BATIR, 1, {}, B);
    banc.setState((s) => ({ party: s.party.filter((h) => h.id !== B) }));
    pratiquer(banc.getState, C, BATIR);
    expect(activiteOuverte(banc.getState())!.teste?.skill?.id).toBe('savoir');
  });

  it('une autre Activité reprend ce qu’il a bâti', () => {
    const banc = monter([heros(A)]);
    expect(refusDEntrer(banc, REPRENDRE)).toBe('accesReserve');
    seance(banc, BATIR, 6);
    seance(banc, REPRENDRE, 2);
    expect(tour(banc)).toEqual([['haute']]);
    composer(banc, REPRENDRE);
    expect(reglage(banc, 'ajouterLOption')).toEqual([{ valeur: 'gage|rehausser', refus: 'accesReserve' }]);
  });
});

describe('l’issue d’une Activité', () => {
  it.each([['réussie', 2, 8], ['ratée', -2, 0]])('%s, elle se joue une fois', (_issue, dr, gain) => {
    const banc = monter([heros(A, su('resistance', undefined, 'endurance'))]);
    const avant = brass(banc);
    seance(banc, RECOMPENSE, dr);
    expect(brass(banc) - avant).toBe(gain);
  });
});
