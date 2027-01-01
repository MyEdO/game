/**
 * Un refus de geste n'est jamais une entrée du journal, en combat comme hors combat : il se dit à l'écran (`refuserGeste`),
 * l'hôte le lève en erreur de règle (`jouerLAppel`), et le geste refusé d'un combattant que le siège ne contrôle pas
 * n'est pas dit. #6719
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { bourseOf } from '../engine/bourse';
import type { ItemInstance, Weapon } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Intention } from '../noyau/index';
import { initialNet } from '../noyau/etat';
import { type BattleState } from '../noyau/etatDeBataille';
import { attackPlan } from '../noyau/combat/resolution';
import { castRefused } from '../noyau/combat/incantation';
import { openAttackCascade } from '../noyau/combat/attaque';
import { fenetreDAttaque } from '../noyau/fenetreDAttaque';
import { hoverTargeting } from '../noyau/targeting';
import { catalogueSousLesTempsDeTest } from '../noyau/meteoDuLieu.testkit';
import { ALDO, BRUNA, etatAttable } from '../noyau/taverneAttablee.testkit';
import { armurierDuRelais } from '../noyau/marchand.testkit';
import { applyEffects } from '../noyau/effets/effets';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { Scene } from '../noyau/monde/scene';
import { composerLeJeu } from './catalogue';
import { envoyerLIntention, jouerLAppel } from './geste';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { jetonsProgrammes } from './memoireDesGestes';
import { lancerLAttaque } from '../noyau/attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

const objet = (o: Partial<ItemInstance> & Pick<ItemInstance, 'uid' | 'label'>): ItemInstance =>
  ({ kind: 'misc', qualities: [], enc: 0, equipped: false, ...o }) as ItemInstance;
/** Un héros qui porte un sac d'1 Enc de contenance et une enclume de 5 Enc. */
const porteur = () => combattantDeTest({
  id: 'h', label: 'Hilda', camp: 'groupe',
  items: [objet({ uid: 'sac', label: 'Sac', enc: 1, container: { capacity: 1 } } as Partial<ItemInstance> & Pick<ItemInstance, 'uid' | 'label'>), objet({ uid: 'enclume', label: 'Enclume', enc: 5 })],
});
const TROP_GRAND: RaisonDuRefus = { motif: 'stowTooBig', qui: nomDe(porteur()), objet: dataLabel(porteur().items![1].label) };

it('un verbe qui lève : l’erreur de validation garde l’erreur d’origine, donc l’endroit du plantage (MyEdO/game#7024)', () => {
  const origine = new Error('étape en double');
  const partie = creerPartie(etatInitialDuJeu(), ENTREES);
  onTestFinished(() => partie.fermer());
  const joue = () => envoyerLIntention({ ...partie, envoyer: () => { throw origine; } }, { type: 'jetValider', args: ['cascade'] } as Intention);
  expect(joue).toThrow(expect.objectContaining({ categorie: 'validation', cause: origine }));
});

describe('hors combat, le refus d’un geste local se dit à l’écran, hors du journal', () => {
  it('ranger un objet trop grand dans un contenant : journal et compte inchangés, le refus posé', () => {
    const banc = ouvrirLeBanc({ etat: { party: [porteur()], mode: 'exploration' } });
    const avant = banc.getState();
    banc.getState().rangerLObjet('enclume', 'sac');
    const apres = banc.getState();
    expect([apres.journal, apres.lignesAuJournal, apres.refus]).toEqual([avant.journal, avant.lignesAuJournal, { raison: TROP_GRAND, nonce: 1 }]);
  });

  it('par la porte des hôtes, le même geste lève une erreur de règle au message exact', () => {
    const partie = creerPartie({ ...etatInitialDuJeu(), party: [porteur()] } as EtatDeJeu, ENTREES);
    try {
      expect(() => jouerLAppel(partie, { type: 'rangerLObjet', args: ['enclume', 'sac'] })).toThrow(expect.objectContaining({ categorie: 'regle', message: 'Hilda : Enclume ne tient pas dans ce contenant.' }));
    } finally {
      partie.fermer();
    }
  });

  it('en cadence Rapide, un geste refusé laisse son jeton à l’appel suivant : l’automate qui l’attend repart (MyEdO/game#7875)', () => {
    const partie = creerPartie({ ...etatInitialDuJeu(), party: [porteur()] } as EtatDeJeu, { ...ENTREES, cadence: 'rapide' });
    onTestFinished(() => partie.fermer());
    const jetons = () => jetonsProgrammes(partie.relever());
    partie.relever().evenements.forEach((e) => e.type === 'programme' && partie.reprendre(e.jeton));
    expect(jetons()).toEqual([]);
    for (let refus = 0; refus < 2; refus++) expect(() => jouerLAppel(partie, { type: 'rangerLObjet', args: ['enclume', 'sac'] })).toThrow();
    const [jeton, ...autres] = jetons();
    expect([partie.reprendre(jeton).issue, autres]).toEqual(['appliquee', []]);
  });
});

/** Un combat sur la scène de test, l'ennemi à trois cases : `h` héros du siège local à l'arbalète, `e` ennemi de l'IA ; les armes
 *  à distance bannies de la rencontre, ou, sous `blizzard`, permises sous un temps qui les rend inutiles (EDOC 052 l.80). */
function combat({ blizzard = false }: { blizzard?: boolean } = {}) {
  const arbalete: Weapon = { label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], uid: 'arb' } as unknown as Weapon;
  const h = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [arbalete] });
  const e = combattantDeTest({ id: 'e', label: 'Gobelin', camp: 'ennemis', pos: { x: 3, y: 0 } });
  const battle = {
    combatants: [h, e], order: [h.id, e.id], baseOrder: [h.id, e.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, banRanged: !blizzard,
  } as unknown as BattleState;
  const scene: Scene = blizzard ? { ...testScene(), meteo: { temps: { id: 'blizzard' } } } : testScene();
  const banc = ouvrirLeBanc({ etat: { party: [h], battle, mode: 'battle', scene, net: initialNet() } });
  if (blizzard) banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
  return { banc, h, e, arbalete };
}

describe('en combat, le refus se dit au siège qui contrôle l’acteur, à lui seul', () => {
  it('attaquant contrôlé localement, le tir que la rencontre interdit au jet : le refus posé, journal et `battle.log` inchangés', () => {
    const { banc, h, e, arbalete } = combat();
    openAttackCascade(banc.getState, banc.setState, { attackerId: h.id, targetId: e.id, location: null, result: null, weaponUid: 'arb' }, fixtureText('Attaque'), 'action/attaquer');
    const avant = banc.getState();
    lancerLAttaque(banc.getState());
    const apres = banc.getState();
    expect([apres.refus?.raison, apres.journal, apres.battle!.log]).toEqual([{ motif: 'armesADistanceBannies', arme: dataLabel(arbalete.label) }, avant.journal, avant.battle!.log]);
  });

  it('sous un temps qui rend le tir inutile, le refus le dit, au plan d’attaque comme au jet (É6, EDOC 052 l.80)', () => {
    const { banc, h, e, arbalete } = combat({ blizzard: true });
    const raison = { motif: 'tirEmpecheParLeTemps', arme: dataLabel(arbalete.label) };
    const plan = attackPlan(banc.getState, h, e);
    openAttackCascade(banc.getState, banc.setState, { attackerId: h.id, targetId: e.id, location: null, result: null, weaponUid: 'arb' }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(banc.getState());
    expect([plan, banc.getState().refus?.raison]).toEqual([{ kind: 'bloque', reason: raison }, raison]);
  });

  it('sous ce temps, la fenêtre d’attaque et le survol disent le temps, pas la Ligne de Vue (É6, EDOC 052 l.80)', () => {
    const { banc, h, e, arbalete } = combat({ blizzard: true });
    const survol = hoverTargeting(banc.getState, h, e);
    openAttackCascade(banc.getState, banc.setState, { attackerId: h.id, targetId: e.id, location: null, result: null, weaponUid: 'arb' }, fixtureText('Attaque'), 'action/attaquer');
    expect([survol, fenetreDAttaque(banc.getState())?.bloque]).toEqual([{ kind: 'invalid', reason: 'tirEmpecheParLeTemps' }, { motif: 'tirEmpecheParLeTemps', arme: dataLabel(arbalete.label) }]);
  });

  it('lanceur de l’IA, non contrôlé : son incantation refusée n’est pas dite ; celle du héros l’est', () => {
    const { banc, h, e } = combat();
    const avant = banc.getState();
    castRefused(banc.getState, banc.setState, e, { motif: 'sortAbsent', id: 'sort-absent' });
    expect([banc.getState().refus, banc.getState().battle!.log, banc.getState().journal]).toEqual([null, avant.battle!.log, avant.journal]);
    castRefused(banc.getState, banc.setState, h, { motif: 'sortAbsent', id: 'sort-absent' });
    expect([banc.getState().refus, banc.getState().battle!.log, banc.getState().journal])
      .toEqual([{ raison: { motif: 'sortAbsent', id: 'sort-absent' }, nonce: 1 }, avant.battle!.log, avant.journal]);
  });
});

describe('l’intention d’un siège qui ne joue pas le héros se refuse au siège, jamais au journal', () => {
  /** Aldo au siège 0 (l'hôte, local), Bruna au siège 2 ; la dague de Bruna. */
  const DAGUE = objet({ uid: 'dague-de-bruna', label: 'Dague', kind: 'melee' });
  const partieDeLHote = () => creerPartie({
    ...etatAttable(),
    party: [ALDO, { ...BRUNA, items: [DAGUE] }],
    net: { ...initialNet(), mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Meneuse', 2: 'Joueur' }, roomCode: 'ABCDEF', ownership: { [ALDO.id]: 0, [BRUNA.id]: 2 }, slots: [0, 2, 0, 0] },
  }, ENTREES);

  it.each([[1, 'un siège invité'], [0, 'le siège local']])('équiper l’objet de Bruna au siège %i (%s) : `refusee`, le refus rendu, le journal inchangé', (siege) => {
    const partie = partieDeLHote();
    try {
      const avant = partie.etat();
      const appel = partie.envoyer({ type: 'equiperLObjet', args: [DAGUE.uid, true], siege } as unknown as Intention);
      expect([appel.issue, appel.refus, partie.etat().journal, partie.etat().lignesAuJournal])
        .toEqual(['refusee', { motif: 'jetFerme', fermeture: 'horsSiege' }, avant.journal, avant.lignesAuJournal]);
    } finally {
      partie.fermer();
    }
  });
});

describe('la vente d’un panier dont une ligne est refusée ne dit au journal que la vente', () => {
  it('la lame se vend, la relique hors commerce reste : le journal reçoit les seuls faits de la vente', () => {
    const cat = catalogueDuBanc();
    const lame = objetDeCampagne({ id: 'lame-du-relais', label: 'Lame du relais', availability: 'commune', price: fromBrass(480) }, cat);
    const relique = objetDeCampagne({ ...lame, id: 'relique-du-relais', label: 'Relique du relais', availability: null }, cat);
    const hero = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [] });
    const { get, set, ouvrir } = armurierDuRelais(hero, { ...emptyNarratif(), objets: [lame, relique] });
    applyEffects(get, set, [lame, relique].map(({ id }) => ({ type: 'giveTrapping', objet: { id }, heroId: hero.id })));
    ouvrir();
    const uid = (id: string) => get().party[0].items!.find((it) => it.trappingId === id)!.uid;
    set({ merchant: { ...get().merchant!, sellCart: [lame, relique].map(({ id }) => ({ uid: uid(id), heroId: hero.id })) } });
    const bourse = toBrass(bourseOf(get().party[0]));
    const avant = get().journal.length;
    get().fenetreChoisir('marchand', 'vendre', true);
    expect([toBrass(bourseOf(get().party[0])) - bourse, get().journal.slice(avant).map((e) => e.sorte)]).toEqual([120, ['fait', 'fait']]);
  });
});
