/** Un Rituel lié à un parchemin : son écriture, puis sa lecture. VDM 74 l.9-17, l.52-56 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { poserLInventaire } from '../engine/items/pose';
import type { ItemInstance, RituelEcrit } from '../engine/objetPossede';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { incantationEnCours } from './etapeDIncantation';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import type { Possession } from '../engine/possession';
import { actorIn } from './monde/combatants';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';
import { gesteDIncantation } from './combat/gestes/magie';
import {
  avecPresents,
  etape,
  focaliserN,
  heros,
  incanter,
  jouer,
  MANQUE,
  NI_PLEIN,
  niDuTour,
  objets,
  ouvrir,
  payer,
  REUSSI,
  RITUEL,
  rituelAuJournal,
  ROUNDS_PLEINS,
  sortDe,
  surLeTour,
} from './rituel.testkit';

/** L'écrit qui se spécialise en Sort et règle l'écriture d'un Rituel. */
const ecritDe = (b: Banc) => garanti(collectionDuCatalogue('trappings', b.getState().catalogue).find((x) => x.ecriture?.rituel), 'écrit', 'écrit où un Rituel se lie');
const ecrits = (b: Banc): ItemInstance[] => actorIn(b.getState(), heros(b).id)!.items!.filter((i) => i.trappingId === ecritDe(b).id);
const gestes = (b: Banc, uid: string) => garanti(gestesDeLObjet(b.getState(), heros(b).id, uid), uid, 'gestes');
type Incanter = Parameters<Banc['actions']['incanterLeSort']>;
const DOMAINES = ['feu', 'vie'];

/** Le sorcier de deux Domaines, son bâton de combat, et de quoi écrire ; `lettre` : il a le Talent qu'il faut. */
function scribe({ lettre = true } = {}) {
  const { banc, id } = ouvrir({ interlude: false, domaines: DOMAINES });
  const { ecriture } = ecritDe(banc), { rituel, supports, outil, talent } = ecriture!;
  const c = heros(banc);
  c.talents = [...c.talents.filter((x) => x.talentId !== talent.id), ...(lettre ? [{ talentId: talent.id, times: 1 }] : [])];
  c.skills = [...c.skills.filter((s) => s.id !== 'savoir'), { id: rituel!.test.skill.id, spec: rituel!.test.skill.spec, characteristic: 'intelligence', advances: 30 }];
  poserLInventaire(c, [...c.items!, ...[supports[0], outil].map((x) => itemFromTrappingRef(x, idsDeTest)!)]);
  return { banc, id, rituel: rituel!, feuille: objets(banc, supports[0].id)[0].uid };
}
/** Écrit le Rituel jusqu'à l'écrit à achever. */
function rediger(sort = RITUEL) {
  const ouvert = scribe(), { banc, feuille, rituel } = ouvert;
  heros(banc).spells = [...new Set([...heros(banc).spells!, sort])];
  banc.actions.ecrireLeSort(feuille, sort);
  jouerLeRound(banc, rituel.drCible);
  return ouvert;
}
/** Ouvre le Rituel sur l'écrit à achever, son second Domaine choisi, et le mène au tour. */
function commencer(b: Banc) {
  b.actions.incanterLeSort(...(gestes(b, ecrits(b)[0].uid).ecrire!.choix[0].geste.args as Incanter));
  jouer(b, DOMAINES[1]);
  payer(b);
  surLeTour(b);
}
/** Un écrit achevé du Rituel `sort`, sous les choix `rituel`, à un lecteur qui n'en sait rien. */
function lecteur(sort: string, rituel?: RituelEcrit) {
  const { banc, id } = ouvrir({ interlude: false, sorts: [], objets: [] });
  const c = heros(banc);
  c.talents = [...c.talents.filter((x) => x.talentId !== 'magie-des-arcanes'), { talentId: 'lire-ecrire', times: 1 }];
  const ecrit = { ...itemFromTrappingRef({ id: ecritDe(banc).id as never, spec: sort }, idsDeTest)!, ...(rituel ? { rituel } : {}) };
  poserLInventaire(c, [...c.items!, ecrit]);
  return { banc, id, uid: ecrit.uid };
}
function lire(b: Banc, uid: string, de = REUSSI) {
  b.actions.incanterLeSort(...(garanti(gestes(b, uid).lire!.choix[0], uid, 'lecture offerte').geste.args as Incanter));
  while (etape(b) && !incantationEnCours(b.getState())) jouer(b, etape(b)!.options!.find((o) => !o.refus)!.key);
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
  draineCascade(b.getState);
}

/** Le groupe en combat, à l'Action de son sorcier. */
function auCombat(b: Banc): void {
  const { id } = heros(b);
  b.actions.lancerLeCombat('enc-mutants');
  b.actions.fenetreValider('debutDuRound');
  b.abandonner();
  const battle = b.getState().battle!;
  b.setState({ battle: { ...battle, turn: battle.order.indexOf(id), acted: false } });
}

describe('lier un Rituel à un parchemin (VDM 74 l.52-56)', () => {
  it('s’offre à qui le connaît, au Test étendu de sa Compétence ; refusé et dit sans le Talent', () => {
    const { banc, feuille, rituel } = scribe();
    const choix = () => gestes(banc, feuille).ecrire!.choix.find((x) => x.cible.id === RITUEL)!;
    expect([gestes(banc, feuille).ecrire!.refus, choix().refus]).toEqual([null, null]);
    banc.actions.ecrireLeSort(feuille, RITUEL);
    expect(testEtendu(banc.getState())).toMatchObject({ drCible: rituel.drCible, teste: { skill: rituel.test.skill } });
    const sans = scribe({ lettre: false });
    expect(gestes(sans.banc, sans.feuille).ecrire!.refus).toMatchObject({ motif: 'talentManquant' });
    sans.banc.actions.ecrireLeSort(sans.feuille, RITUEL);
    expect(testEtendu(sans.banc.getState())).toBeNull();
  });

  it('se lance à NI doublé, composants et sacrifice payés ; réussi, il est inscrit sans effet, avec ses choix', () => {
    const { banc } = rediger();
    expect(ecrits(banc)).toMatchObject([{ spec: RITUEL, ebauche: true }]);
    commencer(banc);
    expect([niDuTour(banc), objets(banc, 'baton-de-combat').length, heros(banc).fortune]).toEqual([2 * NI_PLEIN, 0, 1]);
    focaliserN(banc, 2 * ROUNDS_PLEINS);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante')).toEqual([]);
    const [ecrit] = ecrits(banc);
    expect([ecrit.ebauche, ecrit.rituel, rituelAuJournal(banc)]).toEqual([undefined, { domaine: DOMAINES[1] }, 0]);
    expect(itemLabel(ecrit)).not.toBe(itemLabel({ ...ecrit, rituel: undefined }));
    const avant = heros(banc).fortune;
    lire(banc, ecrit.uid);
    expect([objets(banc, 'baton-enchante').map((i) => i.spec), ecrits(banc), heros(banc).fortune]).toEqual([[DOMAINES[1]], [], avant]);
  });

  it.each(['l’Incantation manquée', 'le renoncement', 'l’écrit perdu en route'])('%s détruit l’écrit et fait échouer le Rituel, une fois', (cas) => {
    const { banc } = rediger();
    commencer(banc);
    if (cas === 'l’écrit perdu en route') poserLInventaire(heros(banc), heros(banc).items!.filter((i) => i.uid !== ecrits(banc)[0].uid));
    if (cas === 'l’Incantation manquée') incanter(banc, MANQUE);
    else jouer(banc, cas === 'le renoncement' ? 'renoncer' : 'focaliser');
    draineCascade(banc.getState);
    expect([ecrits(banc), rituelAuJournal(banc), etape(banc)]).toEqual([[], 1, undefined]);
  });

  it('le réceptacle du familier se choisit parmi les autres objets, jamais l’écrit lui-même', () => {
    const { banc, id } = rediger('creer-un-familier');
    const { uid } = ecrits(banc)[0];
    banc.actions.incanterLeSort(...(gestes(banc, uid).ecrire!.choix[0].geste.args as Incanter));
    while (etape(banc) && etape(banc)!.kind !== 'receptacleDuRituel') jouer(banc, etape(banc)!.options!.find((o) => !o.refus)!.key);
    const offerts = etape(banc)!.options!.map((o) => o.key);
    expect([offerts.length > 1, offerts.includes(uid), actorIn(banc.getState(), id)!.items!.some((i) => i.uid === uid)]).toEqual([true, false, true]);
  });

  it('en combat, il ne s’y inscrit pas', () => {
    const { banc } = rediger();
    auCombat(banc);
    expect(gestes(banc, ecrits(banc)[0].uid).ecrire!.refus).not.toBeNull();
  });
});

describe('lire un Rituel sur un parchemin (VDM 74 l.9-17)', () => {
  it('lu, il laisse au lecteur sa Focalisation d’un autre Sort', () => {
    const { banc, uid } = lecteur(RITUEL, { domaine: 'feu' });
    const focus = { spell: 'eclair', dr: 3 };
    Object.assign(heros(banc), { focus });
    lire(banc, uid);
    expect([ecrits(banc), heros(banc).focus]).toEqual([[], focus]);
  });

  it('manqué, rien ne se passe : l’écrit se relit', () => {
    const { banc, uid } = lecteur(RITUEL, { domaine: 'feu' });
    lire(banc, uid, MANQUE);
    expect([ecrits(banc).length, rituelAuJournal(banc), objets(banc, 'baton-enchante')]).toEqual([1, 0, []]);
    expect(gestes(banc, uid).lire!.refus).toBeNull();
  });

  it('sans choix inscrit, le lecteur qui n’est pas sorcier choisit parmi tous les Domaines du Rituel', () => {
    const { banc, uid } = lecteur(RITUEL);
    banc.actions.incanterLeSort(...(gestes(banc, uid).lire!.choix[0].geste.args as Incanter));
    expect(etape(banc)!.options!.map((o) => o.key)).toEqual([...sortDe(banc, RITUEL).ritual!.domains!, 'renoncer']);
  });

  it.each([[Infinity, null], [1, 'rituelSansCreature']])('le NI inscrit (%s) borne la créature présente que le Rituel lie', (cn, motif) => {
    const LIER = 'lier-une-bete-monstrueuse';
    const { banc, uid, id } = lecteur(LIER, { cn });
    avecPresents(banc, ['griffon', 2]);
    expect(gesteDIncantation(banc.getState(), id, LIER, id, uid)!.refus?.motif ?? null).toBe(motif);
    expect(gestes(banc, uid).lire!.refus?.motif ?? null).toBe(motif);
  });

  it('le Rituel qui vise une bête dit que nulle n’est là, ou ce qui lui refuse la sienne ; en harmonie, il la lie', () => {
    const { banc, uid, id } = lecteur('lien-spirituel');
    const avec = (jours: number, appris: string[] = []) => banc.setState({ possessions: [{ uid: 'pos-chat', nature: 'bete', ownerId: id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chat-doue' }, learnedTraits: ['dresse-dompte', ...appris], harmonie: { avec: id as never, jours } }] });
    const refus = () => gestes(banc, uid).lire!.refus?.motif;
    expect(refus()).toBe('rituelSansBete');
    avec(0);
    expect(refus()).toBe('rituelBeteSansTrait');
    avec(0, ['dresse-magie']);
    expect(refus()).toBe('rituelBeteSansHarmonie');
    avec(30, ['dresse-magie']);
    expect(refus()).toBeUndefined();
    lire(banc, uid);
    expect([ecrits(banc), (banc.getState().possessions[0] as Possession & { nature: 'bete' }).learnedTraits]).toEqual([[], ['dresse-dompte', 'dresse-magie', 'familier-lie']]);
  });
});

const RITUELS = collectionDuCatalogue('spells', catalogueDuBanc()).filter((s) => s.isRitual).map((s) => s.id);
/** Ce qui refuse à la lecture, dans un pré vide, les Rituels qu'il ne peut recevoir : leur lieu, leur créature, leur bête ou leur objet manque. */
const REFUS_DU_PRE = ['conditionDeLancement', 'rituelSansCreature', 'rituelNoFormula', 'sansObjetVise', 'rituelSansBete'];
describe.each([false, true])('chaque Rituel, lu en combat : %s', (enCombat) => {
  it.each(RITUELS)('%s : il se lance et l’écrit est détruit, ou la raison du refus est dite', (sort) => {
    const { banc, uid, id } = lecteur(sort);
    if (enCombat) auCombat(banc);
    const geste = gesteDIncantation(banc.getState(), id, sort, id, uid)!;
    if (geste.refus) return expect(REFUS_DU_PRE).toContain(geste.refus.motif);
    lire(banc, uid);
    expect([ecrits(banc), banc.getState().refus, rituelAuJournal(banc)]).toEqual([[], null, 0]);
  });
});
