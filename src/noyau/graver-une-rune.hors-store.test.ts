/** Graver une rune naine en intermède, sous le catalogue du jeu : du Talent appris au coup porté, et ce qui ferme la gravure
 *  avant qu'une Activité se dépense. DPG 33 l.7-49 ; DPG 34 l.15, l.53 ; DPG 21 l.5 ; DPG 26 l.43 ; MyEdO/game#7464 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { metalOuGemmeSchema } from '../data/schemas/grammaire/valeurs/armure';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { buySkillAdvance } from '../engine/advancement';
import { competencesDeCarriere, createHero, libreDEspece } from '../engine/character';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { resolveMelee } from '../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { ficheDuPorteur } from './ficheDuPorteur';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import { outiller, pratiquer, tirerSansEffet, type Composee, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';
import { emptyScene } from './monde/sceneNeuve';

const GRAVER = 'graver-une-rune';
const GRAVURE = 'forgeage-de-runes';
const [ORDINAIRE, MAITRESSE] = ['magie-des-runes', 'magie-des-runes-maitresses'];
const [DECOUPE, TRANCHANT, RANCUNE, FER] = ['rune-de-decoupe', 'rune-de-tranchant', 'rune-de-rancune', 'rune-de-fer'];
const TUEUR = 'rune-maitresse-du-tueur';
const FEU = 'rune-de-feu';
const [ALARME, BRAVOURE] = ['rune-d-alarme', 'rune-de-bravoure'];
const [BRIS, VOL] = ['rune-maitresse-de-bris', 'rune-maitresse-de-vol'];
const TIR = 'rune-de-precision';
const [A, B] = ['A', 'B'];
const cat = catalogueDuBanc();

const objet = (id: string, qualites: QualityInstance[] = [], catalogue: Catalogue = cat): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!;
  return { ...o, qualities: [...o.qualities, ...qualites] };
};
/** Un Forgeron des runes nain, à la Compétence de gravure, outillé et logé, sans rune encore. */
function forgeron(id: string, items: ItemInstance[]): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'forgeron-des-runes', label: id, seed: 7464, careerTalent: { id: 'infatigable' } }, cat);
  const nain = {
    ...h, id, xp: 5000, careerLevel: 2, items, characteristics: { ...h.characteristics, intelligence: 40, 'force-mentale': 40, dexterite: 40 },
    skills: [...h.skills.filter((s) => s.id !== GRAVURE), { id: GRAVURE, characteristic: 'dexterite' as const, advances: 20 }],
  };
  return outiller(outiller(nain, 'outils', 'forgeron'), 'atelier', 'forgeron');
}
const connait = (h: Combatant, ...runes: string[]): Combatant => ({ ...h, talents: [...h.talents, ...runes.map((spec) => ({ talentId: [BRIS, VOL, TUEUR].includes(spec) ? MAITRESSE : ORDINAIRE, spec, times: 1 }))] });
/** `h` tenant sa Rancune ancestrale contre le Groupe `groupe`. DPG 21 l.39-49 */
const rancunier = (h: Combatant, groupe: string): Combatant => ({ ...h, talents: [...h.talents, { talentId: 'rancune-ancestrale', spec: groupe, times: 1 }] });

function intermede(party: Combatant[], catalogue: Catalogue = cat): Banc {
  const banc = ouvrirLeBanc({ catalogue, graine: 7464, desFixes: false, etat: { party, screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc, id = A) => banc.getState().party.find((h) => h.id === id)!;
const reste = (banc: Banc, id = A) => banc.getState().interlude!.perHero[id].left;
const runes = (banc: Banc, uid: string, id = A) => lui(banc, id).items!.find((i) => i.uid === uid)!.qualities.filter((q) => q.rune);
const composer = (banc: Banc, itemUid: string, id = A) => {
  banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, id);
  if ((lui(banc, id).ouvrages ?? []).length) banc.actions.fenetreChoisir('interlude', 'chantier', NOUVEAU_CHANTIER, id);
  banc.actions.fenetreChoisir('interlude', 'objet', itemUid, id);
};
/** Ce qui ferme l'objet `uid` à toute rune du héros `id`, ou à la rune `rune`, lu de sa composition. */
const fermeture = (banc: Banc, uid: string, rune: string, id = A) => {
  composer(banc, uid, id);
  return refusDuChoix(banc.getState(), 'interlude', 'objet', uid, id) ?? refusDuChoix(banc.getState(), 'interlude', 'ajouterLaQualite', rune, id);
};
const engager = (banc: Banc, itemUid: string, rune: string, c: Composee = {}, id = A) => pratiquer(banc.getState, id, GRAVER, { itemUid, qualites: [rune], ...c });
/** Une séance de `id` au DR `sl`, le défaut décliné (`oui`) ou pris (`non`). */
function seance(banc: Banc, sl: number, cle: 'oui' | 'non' = 'oui', id = A): void {
  pratiquer(banc.getState, id, GRAVER);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
  draineEtapes(banc.getState, 5, undefined, (e) => (e.kind === 'choixDeFlux' ? cle : undefined));
}
/** Les Dégâts de `a` frappant de son arme en main au jet 12. */
const degats = (a: Combatant): number => {
  const c = structuredClone(a);
  recomputeLoadout(c);
  return resolveMelee(c, combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60) }), c.weapons[0], desDe(desEnSuite([12], { ensuite: 50 })), { defense: 'aucune', location: 'corps' }, cat).damage!;
};

describe('du Talent au coup porté', () => {
  it('un nain apprend Découpe, la grave en deux séances sur son épée, et frappe d’un Dégât de plus (DPG 33 l.7-9 ; DPG 34 l.15)', () => {
    const epee = { ...objet('epee'), equipped: true };
    const nain = { ...forgeron(A, [epee]), pos: { x: 0, y: 0 }, loadouts: [{ id: 'main', main: epee.uid }] as Combatant['loadouts'], activeLoadoutId: 'main' };
    const banc = ouvrirLeBanc({ catalogue: cat, graine: 7464, desFixes: false, etat: { party: [nain], gameTime: 5000 } });
    banc.actions.acheterLeTalent(A, { id: ORDINAIRE, spec: DECOUPE });
    expect(lui(banc).talents).toContainEqual({ talentId: ORDINAIRE, spec: DECOUPE, times: 1 });
    const nue = degats(lui(banc));
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    const avant = reste(banc);
    engager(banc, epee.uid, DECOUPE);
    seance(banc, 6);
    expect([lui(banc).ouvrages![0].fait, runes(banc, epee.uid)]).toEqual([6, []]);
    seance(banc, 4);
    expect([lui(banc).ouvrages ?? [], runes(banc, epee.uid), avant - reste(banc)]).toEqual([[], [{ id: DECOUPE, rune: { le: banc.getState().gameTime, par: A } }], 2]);
    expect(degats(lui(banc)) - nue).toBe(1);
  });

  it('la même Activité s’offre sous les deux cœurs (4e et 5e)', () => {
    const offertes = [cat, catalogueDuJeu5e()].map((c) => {
      const epee = objet('epee', [], c);
      const banc = intermede([connait(forgeron(A, [epee]), DECOUPE)], c);
      return [refusDuChoix(banc.getState(), 'interlude', 'activite', GRAVER, A), fermeture(banc, epee.uid, DECOUPE)];
    });
    expect(offertes).toEqual([[null, null], [null, null]]);
  });
});

describe('ce qui ferme la gravure, avant qu’une Activité se dépense', () => {
  it('Règle de Trois : la quatrième rune, une gravure en cours d’un autre graveur comprise (DPG 33 l.17)', () => {
    const epee = objet('epee', [{ id: DECOUPE }, { id: DECOUPE }]);
    const banc = intermede([connait(forgeron(A, [epee]), DECOUPE), connait(forgeron(B, []), TRANCHANT)]);
    expect(fermeture(banc, epee.uid, DECOUPE)).toBeNull();
    banc.actions.transmettreLObjet(epee.uid, B);
    engager(banc, epee.uid, TRANCHANT, {}, B);
    banc.actions.transmettreLObjet(epee.uid, A);
    expect(fermeture(banc, epee.uid, DECOUPE)).toEqual({ motif: 'runesAuMaximum', max: 3 });
    engager(banc, epee.uid, DECOUPE);
    expect([lui(banc).ouvrages ?? [], reste(banc)]).toEqual([[], 3]);
  });

  it('une seule rune maîtresse, celle que grave un autre graveur comprise ; une rune ordinaire s’y ajoute (DPG 33 l.43)', () => {
    const epee = objet('epee');
    const banc = intermede([connait(forgeron(A, [epee]), BRIS, DECOUPE), connait(forgeron(B, []), VOL)]);
    banc.actions.transmettreLObjet(epee.uid, B);
    engager(banc, epee.uid, VOL, {}, B);
    banc.actions.transmettreLObjet(epee.uid, A);
    expect([fermeture(banc, epee.uid, BRIS), fermeture(banc, epee.uid, DECOUPE)]).toEqual([{ motif: 'runesMajeuresAuMaximum', max: 1 }, null]);
  });

  it('Règle de Forme : une rune d’armure ne marque ni l’épée ni la cuirasse d’un autre métal (DPG 33 l.29-33)', () => {
    const [epee, plastron, gromril] = [objet('epee'), objet('plastron'), objet('plastron-en-gromril')];
    const banc = intermede([connait(forgeron(A, [epee, plastron, gromril]), DECOUPE, FER)]);
    banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, A);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'objet', A).valeurs!.map((v) => v.valeur)).toEqual([epee.uid, gromril.uid]);
    expect([fermeture(banc, epee.uid, FER), fermeture(banc, gromril.uid, FER)]).toEqual([{ motif: 'runeHorsForme', qualite: { id: FER } }, null]);
  });

  it('un objet d’une autre magie se refuse ; la matière gromril et un objet déjà runique se gravent', () => {
    const [magique, runique, gromril] = [objet('epee', [{ id: 'magique' }]), objet('epee', [{ id: TRANCHANT }]), objet('plastron-en-gromril', [{ id: 'armure-en-gromril' }])];
    const banc = intermede([connait(forgeron(A, [magique, runique, gromril]), DECOUPE, FER)]);
    expect([fermeture(banc, magique.uid, DECOUPE), fermeture(banc, runique.uid, DECOUPE), fermeture(banc, gromril.uid, FER)]).toEqual([{ motif: 'dejaMagique' }, null, null]);
  });

  it('l’objet rendu magique entre deux séances arrête la gravure sans dépenser d’Activité', () => {
    const epee = objet('epee');
    const banc = intermede([connait(forgeron(A, [epee]), DECOUPE)]);
    engager(banc, epee.uid, DECOUPE);
    seance(banc, 4);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.uid === epee.uid ? { ...i, qualities: [{ id: 'magique' }] } : i)) })) }));
    pratiquer(banc.getState, A, GRAVER);
    expect([refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A), activiteOuverte(banc.getState()), reste(banc), lui(banc).ouvrages![0].fait]).toEqual([{ motif: 'dejaMagique' }, null, 2, 4]);
  });
});

describe('le Test de gravure', () => {
  const lignes = (banc: Banc) => activiteOuverte(banc.getState())!.mods.filter((m) => m.famille === 'circonstance').map((m) => [m.ref?.id, m.value]);
  const test = (id: string, catalogue: Catalogue = cat, sac: string[] = []) => {
    const arme = objet(id, [], catalogue);
    const banc = intermede([connait(forgeron(A, [arme, ...sac.map((x) => objet(x, [], catalogue))]), DECOUPE)], catalogue);
    engager(banc, arme.uid, DECOUPE);
    pratiquer(banc.getState, A, GRAVER);
    return lignes(banc);
  };
  it('un support voisin de la forme se grave à −20, dit par l’aperçu ; un support de la forme sans malus (DPG 33 l.33)', () => {
    expect([test('hallebarde'), test('epee')]).toEqual([[['rune-d-arme', -20]], []]);
  });

  it('l’objet qui aide l’ouvrage de cette Compétence donne son bonus, le meilleur seul (DPG 26 l.43)', () => {
    const livre = livreDe(cat);
    const enclume = (id: string, competence: string, valeur: number) => ({ ...livre['trappings.json']!.find((t) => t.id === 'tonneau')!, id, label: id, modsDOuvrage: [{ skill: { id: competence }, value: valeur }] });
    const avec = catalogueDeTest({ ...livre, 'trappings.json': [...livre['trappings.json']!, enclume('petite-enclume', GRAVURE, 10), enclume('grande-enclume', GRAVURE, 20), enclume('four', 'metier', 30)] } as never); // ids de fixture hors de l'index des ids
    expect([test('epee', avec, ['petite-enclume', 'grande-enclume']), test('epee', avec, ['four'])]).toEqual([[['grande-enclume', 20]], []]);
  });
});

describe('un engin possédé se grave là où il est (DPG 33 l.7, l.29-33)', () => {
  /** Un graveur et son engin `id`, l'intermède ouvert, `epee` au sac. */
  const servant = (id: string) => {
    const epee = objet('epee');
    const banc = ouvrirLeBanc({ catalogue: cat, graine: 7464, desFixes: false, etat: { party: [connait(forgeron(A, [epee]), TIR, DECOUPE), forgeron(B, [])], screen: 'interlude' } });
    const uid = banc.actions.ajouterLaPossession({ nature: 'engin', trappingId: id, ownerId: A, location: { kind: 'avec-son-proprietaire' }, items: [] });
    banc.actions.ouvrirLInterlude(3);
    tirerSansEffet(banc.getState);
    const engin = () => garanti(banc.getState().possessions.flatMap((p) => (p.uid === uid && p.nature === 'engin' ? [p.exemplaire] : []))[0], id, 'engin possédé');
    return { banc, epee, engin, sac: structuredClone(lui(banc).items) };
  };
  const gravees = (i: ItemInstance) => i.qualities.filter((q) => q.rune);

  it('il s’offre au graveur, aux seules runes d’ingénierie ; la rune se pose sur lui, à la séance qui l’achève, sauvegarde comprise', () => {
    const { banc, epee, engin, sac } = servant('canon-petit');
    banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, A);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'objet', A).valeurs!.map((v) => v.valeur)).toEqual([epee.uid, engin().uid]);
    expect([fermeture(banc, engin().uid, TIR), fermeture(banc, engin().uid, DECOUPE), fermeture(banc, epee.uid, TIR)]).toEqual([null, { motif: 'runeHorsForme', qualite: { id: DECOUPE } }, { motif: 'runeHorsForme', qualite: { id: TIR } }]);
    engager(banc, engin().uid, TIR);
    expect(lui(banc).ouvrages).toMatchObject([{ fait: 0, rune: { id: TIR, objet: { type: 'engin', id: 'canon-petit', uid: engin().uid } } }]);
    seance(banc, 1);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect([lui(banc).ouvrages![0].fait, gravees(engin())]).toEqual([1, []]);
    seance(banc, lui(banc).ouvrages![0].cible - 1);
    expect([lui(banc).ouvrages ?? [], gravees(engin()), lui(banc).items]).toEqual([[], [{ id: TIR, rune: { le: banc.getState().gameTime, par: A } }], sac]);
  });

  it('le support voisin se grave à −20', () => {
    const { banc, engin } = servant('canon-a-flammes-nain-ade2');
    engager(banc, engin().uid, TIR);
    pratiquer(banc.getState, A, GRAVER);
    expect(activiteOuverte(banc.getState())!.mods.flatMap((m) => (m.ref?.id === 'rune-d-ingenierie' ? [m.value] : []))).toEqual([-20]);
  });

  it('cédé à un allié, la gravure s’achève sur lui ; perdu, la séance se refuse sans dépenser d’Activité', () => {
    const { banc, engin } = servant('canon-petit');
    engager(banc, engin().uid, TIR);
    seance(banc, 2);
    const parc = banc.getState().possessions;
    banc.setState({ possessions: [] });
    pratiquer(banc.getState, A, GRAVER);
    expect([refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A), activiteOuverte(banc.getState()), reste(banc), lui(banc).ouvrages![0].fait]).toEqual([{ motif: 'objetSansPorteur' }, null, 2, 2]);
    banc.setState({ possessions: parc.map((p) => ({ ...p, ownerId: B })) });
    seance(banc, lui(banc).ouvrages![0].cible - 2);
    expect([lui(banc).ouvrages ?? [], gravees(engin()).map((q) => q.id)]).toEqual([[], [TIR]]);
  });
});

describe('l’Enclume du Destin aide la gravure', () => {
  const mods = (poser: (banc: Banc) => void, sac = false) => {
    const [epee, enclume] = [objet('epee'), objet('enclume-du-destin')];
    const banc = intermede([connait(forgeron(A, [epee, ...(sac ? [enclume] : [])]), DECOUPE)]);
    poser(banc);
    engager(banc, epee.uid, DECOUPE);
    pratiquer(banc.getState, A, GRAVER);
    return activiteOuverte(banc.getState())!.mods.filter((m) => m.ref?.id === 'enclume-du-destin').map((m) => m.value);
  };
  const decoree = (id: string, decor: string): Scene => ({ ...emptyScene(id, 6, 4), entities: [{ id: 'decor-1', kind: 'prop', decor: { id: decor }, pos: { x: 1, y: 0 } } as unknown as Scene['entities'][number]] });
  const posee = (banc: Banc) => banc.setState({ scene: decoree('forge', 'enclume-du-destin') });
  /** Le groupe au karak, dont la scène montre `decor`, sa scène jouée étant `jouee` ; une Enclume au sol du décor `decor-1`. */
  const auKarak = (decor: string, jouee: string) => (banc: Banc) => {
    registerScene(decoree('karak', decor), cat);
    banc.setState((s) => ({
      worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: 'karak', label: 'Karak', pos: { x: 0, y: 0 }, scene: { id: 'karak' } }] } as never,
      ...avecLaPosition(s, { lieu: lieuDeTest('karak') }), scene: decoree(jouee, 'bourse'),
      ...(decor === 'bourse' ? { objetsAuSol: { 'decor-1': [objet('enclume-du-destin')] } } : {}),
    }));
  };
  afterEach(resetSceneRegistry);
  it('au sac ou posée dans la scène du groupe, +20 ; absente, rien (DPG 26 l.43)', () => {
    expect([mods(() => {}, true), mods(posee), mods(() => {})]).toEqual([[20], [20], []]);
  });
  it('posée dans la scène du lieu où se tient le graveur, +20, la scène jouée étant une autre ; au sol, dans la seule scène jouée (DPG 26 l.43)', () => {
    expect([mods(auKarak('enclume-du-destin', 'marche')), mods(auKarak('tonneau', 'marche')), mods(auKarak('bourse', 'marche')), mods(auKarak('bourse', 'karak'))]).toEqual([[20], [], [], [20]]);
  });
});

describe('ce que l’instance garde', () => {
  it('Rancune demande sa cible et la porte ; Découpe ne demande rien (DPG 34 l.53)', () => {
    const epee = objet('epee');
    const banc = intermede([rancunier(connait(forgeron(A, [epee]), DECOUPE, RANCUNE), 'peau-verte')]);
    const cibles = () => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'groupe', A).valeurs ?? [];
    composer(banc, epee.uid);
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', DECOUPE, A);
    expect([cibles(), refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)]).toEqual([[], null]);
    banc.actions.fenetreChoisir('interlude', 'retirerLaQualite', DECOUPE, A);
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', RANCUNE, A);
    expect(cibles().map((v) => [v.valeur, v.libelle])).toEqual([['peau-verte', refLabel('groups', { id: 'peau-verte' }, undefined, cat)]]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'groupe' });
    engager(banc, epee.uid, RANCUNE, { groupId: 'peau-verte' as Composee['groupId'] });
    seance(banc, 10);
    expect(runes(banc, epee.uid)).toEqual([{ id: RANCUNE, arg: 'peau-verte', rune: { le: banc.getState().gameTime, par: A } }]);
  });

  it('Découverte demande son métal ou sa gemme, nommé, et le porte (DPG 34 l.289)', () => {
    const DECOUVERTE = 'rune-de-decouverte';
    const relique = objet('relique');
    const banc = intermede([connait(forgeron(A, [relique]), DECOUVERTE)]);
    composer(banc, relique.uid);
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', DECOUVERTE, A);
    const offertes = (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'groupe', A).valeurs ?? []).map((v) => [v.valeur, v.libelle]);
    expect(offertes).toEqual(expect.arrayContaining([['or', 'Or'], ['gromril', 'Gromril'], ['diamant', 'Diamant']]));
    expect(offertes).toHaveLength(metalOuGemmeSchema.options.length);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A)).toEqual({ motif: 'choixAFaire', choix: 'groupe' });
    engager(banc, relique.uid, DECOUVERTE, { groupId: 'or' as Composee['groupId'] });
    for (let i = 0; i < 3 && !runes(banc, relique.uid).length; i++) seance(banc, 10);
    expect(runes(banc, relique.uid)).toEqual([{ id: DECOUVERTE, arg: 'or', rune: { le: banc.getState().gameTime, par: A } }]);
  });

  it('la cible choisie s’en va avec la rune retirée qui la demandait : la Rune de Feu gravée ensuite n’en porte pas (DPG 34 l.39, l.53)', () => {
    const epee = objet('epee');
    const banc = intermede([rancunier(connait(forgeron(A, [epee]), FEU, RANCUNE), 'peau-verte')]);
    const offertes = () => reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'ajouterLaQualite', A).valeurs!.map((v) => v.valeur);
    composer(banc, epee.uid);
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', RANCUNE, A);
    expect(offertes(), 'une seule rune au brouillon').toEqual([]);
    banc.actions.fenetreChoisir('interlude', 'groupe', 'peau-verte', A);
    banc.actions.fenetreChoisir('interlude', 'retirerLaQualite', RANCUNE, A);
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', FEU, A);
    banc.actions.fenetreChoisir('interlude', 'pratiquer', true, A);
    seance(banc, 40);
    expect(runes(banc, epee.uid)).toEqual([{ id: FEU, rune: { le: banc.getState().gameTime, par: A } }]);
  });

  it('sans Rancune de sang, Rancune se refuse avec sa raison ; la Rune du Tueur vise tout Groupe (DPG 34 l.53, l.103)', () => {
    const epee = objet('epee');
    const banc = intermede([connait(forgeron(A, [epee]), RANCUNE, TUEUR)]);
    expect(fermeture(banc, epee.uid, RANCUNE)).toEqual({ motif: 'sansRancuneDeSang', qui: nomDe(lui(banc)), qualite: { id: RANCUNE } });
    expect(fermeture(banc, epee.uid, TUEUR)).toBeNull();
    banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', TUEUR, A);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'groupe', A).valeurs!.map((v) => v.valeur)).toContain('peau-verte');
  });

  it('le défaut volontaire donne 5 DR une seule fois, et la rune le garde caché dans la sauvegarde et chez un autre porteur (DPG 33 l.49)', () => {
    const epee = objet('epee');
    const banc = intermede([connait(forgeron(A, [epee]), DECOUPE), forgeron(B, [])]);
    engager(banc, epee.uid, DECOUPE);
    seance(banc, 2, 'non');
    expect(lui(banc).ouvrages![0]).toMatchObject({ fait: 7, rune: { defaut: true } });
    seance(banc, 3, 'non');
    const posee = [{ id: DECOUPE, rune: { le: banc.getState().gameTime, defaut: 'latent', par: A } }];
    expect(runes(banc, epee.uid)).toEqual(posee);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.actions.transmettreLObjet(epee.uid, B);
    expect(runes(banc, epee.uid, B)).toEqual(posee);
    const vue = ficheDuPorteur(banc.getState(), B)!.possessions.find((p) => p.uid === epee.uid)!;
    expect(vue.runes).toEqual([{ libelle: 'Rune de découpe', renvoi: expect.anything(), le: banc.getState().gameTime, defaut: null }]);
  });

  it('la phrase d’une Alarme se dicte à la gravure et demeure ; aucune autre rune n’en demande (DPG 34 l.271)', () => {
    const relique = objet('relique', [], cat);
    const banc = intermede([connait(forgeron(A, [relique]), ALARME, BRAVOURE)]);
    const texte = (rune: string) => { composer(banc, relique.uid); banc.actions.fenetreChoisir('interlude', 'ajouterLaQualite', rune, A); const { texteLibre } = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'phrase', A); banc.actions.fenetreChoisir('interlude', 'retirerLaQualite', rune, A); return !!texteLibre; };
    expect([texte(ALARME), texte(BRAVOURE)]).toEqual([true, false]);
    engager(banc, relique.uid, ALARME, { phrase: '  Aux armes ! ' });
    seance(banc, 8);
    expect(runes(banc, relique.uid)).toEqual([{ id: ALARME, rune: { le: banc.getState().gameTime, par: A, phrase: 'Aux armes !' } }]);
  });
});

it('le Savoir (Runes) ne s’apprend que d’un nain, le Savoir (Histoire) de tous (DPG 21 l.5)', () => {
  const achat = (species: string, spec: string) => buySkillAdvance(combattantDeTest({ id: A, species, xp: 5000, skills: [{ id: 'savoir', spec, characteristic: 'intelligence', advances: 0 }] }), { id: 'savoir', spec }, true, 0, cat).ok;
  const [nain, humain] = ['nains', 'humains-reiklander'].map((e) => ['runes', 'histoire'].map((spec) => achat(e, spec)));
  expect([nain, humain]).toEqual([[true, true], [false, true]]);
  const [reiklander, desNains] = ['humains-reiklander', 'nains'].map((e) => libreDEspece(entreeDe('species', e, catalogueDuProcessus())!, { id: 'savoir', choix: true }, [], cat)('runes'));
  expect([reiklander, desNains], 'au choix d’espèce').toEqual([false, true]);
  const deCarriere = (species: string) => competencesDeCarriere(levelsForCareer('erudit', cat)[0], combattantDeTest({ id: A, species }), {}, cat).filter((c) => c.ref.id === 'savoir').map((c) => c.libre('runes'));
  expect([deCarriere('humains-reiklander').every((x) => !x), deCarriere('nains').some((x) => x)], 'au choix de carrière').toEqual([true, true]);
});
