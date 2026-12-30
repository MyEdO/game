/** Écrire un Sort sur un parchemin en cours de partie : le Test étendu, l'écrit à achever, le lancement qui l'inscrit.
 *  VDM 74 l.19-27 ; MyEdO/game#741 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { fenetreDIncantation } from './fenetreDIncantation';
import { effectiveSpellOf } from './combat/surincantation';
import { gestesDeLObjet } from './gestesDeLObjet';
import { jeterAuRound, testEtendu } from './testEtendu.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const [ECRIT, VIERGE, PLUME, LIT] = ['parchemin-ecrit-de-test', 'parchemin-vierge-de-test', 'plume-de-test', 'talent-d-ecriture-de-test'];
const [CONNU, INCONNU, RITUEL] = ['projectile-connu-de-test', 'sort-inconnu-de-test', 'rituel-de-test'];
const TELLURIQUE = 'baguette-tellurique-de-test';
const [DR, MINUTES] = [5, 3];
const objet = (id: string, autre: object = {}) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], enc: 0, availability: null, price: null, source: LIVRE, ...autre,
}) as never;
const CAT = catalogueAvec({
  'talents.json': [{ id: LIT, type: 'talents', label: LIT, max: 1, desc: 'Talent de test.', source: LIVRE }] as never,
  'spells.json': [{ ...SORT_COMMUN, id: CONNU, label: CONNU, cn: 2 }, { ...SORT_COMMUN, id: INCONNU, label: INCONNU }, { ...SORT_COMMUN, id: RITUEL, label: RITUEL, isRitual: true }],
  'trappings.json': [
    objet(VIERGE), objet(PLUME),
    objet(TELLURIQUE, { categorie: 'melee', subType: { id: 'base' }, damage: { plusBF: true, flat: 1 }, enMainPrincipale: true, recharge: { heures: 24 }, passive: [{ op: 'imparfaiteMineureIgnoree' }] }),
    objet(ECRIT, {
      specsSource: 'sorts', lecture: { talent: { id: LIT }, langue: 'magick', difficulty: 'intermediaire', difficulteDesAutresLangues: 'difficile' },
      ecriture: { talent: { id: LIT }, outil: { id: PLUME }, supports: [{ id: VIERGE }], test: { skill: { id: 'savoir', spec: 'magie' }, difficulty: 'intermediaire' }, drCible: DR, minutesParTest: MINUTES },
    }),
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT, desFixes: false }); banc.getState().ensemencerLeTirage(21); });

const neuf = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!;
/** Un héros qui connaît `CONNU` et `RITUEL`, sa plume et deux feuilles vierges d'un même paquet ; ses Tests visent 90. */
function scribe({ lit = true, plume = true, savant = true } = {}): { h: Combatant; uid: string } {
  const feuilles = { ...neuf(VIERGE), qty: 2 };
  const h = combattantDeTest({
    id: 'scribe', label: 'Scribe', camp: 'groupe', spells: [CONNU, RITUEL], talents: lit ? [{ talentId: LIT, times: 1 }] : [], items: [feuilles, ...(plume ? [neuf(PLUME)] : [])],
    skills: [...(savant ? [{ id: 'savoir', spec: 'magie', characteristic: 'intelligence' as const, advances: 60 }] : []), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }],
  });
  banc.setState({ party: [h] });
  return { h, uid: feuilles.uid };
}
const items = () => banc.getState().party[0].items ?? [];
const ebauche = () => items().find((i) => i.trappingId === ECRIT);
const offre = (uid: string) => gestesDeLObjet(banc.getState(), 'scribe', uid)!.ecrire;

/** Le Test étendu, un dé par Round. */
function tester(uid: string, ...des: number[]) {
  banc.actions.ecrireLeParchemin(uid, CONNU);
  poursuivre(...des);
}
function poursuivre(...des: number[]) {
  for (const de of des) {
    jeterAuRound(banc, de);
    banc.getState().jetValider('cascade');
  }
}
/** Lance le Sort sur l'écrit à achever, au dé `de`. */
function inscrire(de: number) {
  const { choix } = offre(ebauche()!.uid)!;
  banc.actions.incanterLeSort(...(choix[0].geste.args as Parameters<typeof banc.actions.incanterLeSort>));
  jeterLIncantation(banc.getState());
  banc.getState().jetImposerLeResultat('cascade', de, idDeLIncantation(banc.getState()));
  const fenetre = fenetreDIncantation(banc.getState())!;
  if (incantationEnCours(banc.getState())!.result!.isCritical) banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
  banc.getState().jetValider('cascade');
  return fenetre;
}

describe('écrire sur un support vierge', () => {
  it('offre chaque Sort qu’il connaît, un Rituel excepté', () => {
    const { uid } = scribe();
    expect(offre(uid)).toMatchObject({ refus: null, choix: [{ geste: { verbe: 'ecrireLeParchemin', args: [uid, CONNU] } }] });
    expect(offre(items()[1].uid), 'une plume ne s’écrit pas').toBeNull();
  });
  it.each<[string, Parameters<typeof scribe>[0], RaisonDuRefus['motif']]>([
    ['sans savoir écrire', { lit: false }, 'talentManquant'], ['sans plume', { plume: false }, 'outilManquant'], ['sans Savoir (Magie)', { savant: false }, 'nonTentable'],
  ])('%s, refusé et dit', (_cas, profil, motif) => {
    const { uid } = scribe(profil);
    expect(offre(uid)!.refus).toMatchObject({ motif });
    banc.actions.ecrireLeParchemin(uid, CONNU);
    expect(testEtendu(banc.getState())).toBeNull();
  });
  it('Inconscient, refusé et dit (LDB 16 l.113)', () => {
    const { h, uid } = scribe();
    banc.setState({ party: [{ ...h, conditions: [{ id: 'inconscient', value: 1 }] }] });
    expect(offre(uid)!.refus).toMatchObject({ motif: 'nonTentable' });
    banc.actions.ecrireLeParchemin(uid, CONNU);
    expect(testEtendu(banc.getState())).toBeNull();
  });
  it('le support donné pendant le Test, rien ne s’écrit', () => {
    const { uid } = scribe();
    banc.setState({ party: [...banc.getState().party, combattantDeTest({ id: 'ami', camp: 'groupe' })] });
    tester(uid, 65);
    banc.actions.transmettreLObjet(uid, 'ami');
    poursuivre(65);
    expect([ebauche(), banc.getState().party[1].items!.find((i) => i.uid === uid)?.qty]).toEqual([undefined, 2]);
  });
  it('un Sort ignoré n’ouvre rien', () => {
    const { uid } = scribe();
    banc.actions.ecrireLeParchemin(uid, INCONNU);
    expect(testEtendu(banc.getState())).toBeNull();
  });
  it('au DR atteint, emploie une feuille, prend le temps de ses Tests et donne l’écrit à achever, que nul ne lit', () => {
    const { uid } = scribe();
    const avant = banc.getState().gameTime;
    tester(uid, 65, 65);
    expect(testEtendu(banc.getState())).toBeNull();
    expect(banc.getState().gameTime - avant).toBe(2 * MINUTES);
    expect(items().find((i) => i.uid === uid)?.qty).toBe(1);
    expect(ebauche()).toMatchObject({ spec: CONNU, ebauche: true });
    expect(gestesDeLObjet(banc.getState(), 'scribe', ebauche()!.uid)!.lire).toBeNull();
    expect(itemLabel(ebauche()!, CAT)).not.toBe(itemLabel({ ...ebauche()!, ebauche: undefined }, CAT));
  });
});

describe('lancer le Sort sur l’écrit à achever (VDM 74 l.27)', () => {
  beforeEach(() => { tester(scribe().uid, 65, 65); });
  it('réussi, l’inscrit sans le lancer, Projectile compris', () => {
    const { uid } = ebauche()!;
    const fenetre = inscrire(42);
    expect(fenetre.ni).toBe(2);
    expect(ebauche()).toMatchObject({ uid, spec: CONNU });
    expect(ebauche()!.ebauche).toBeUndefined();
    expect(gestesDeLObjet(banc.getState(), 'scribe', uid)!.lire).not.toBeNull();
    expect(banc.getState().party[0].wounds.current).toBe(banc.getState().party[0].wounds.max);
  });
  it('lu au grimoire, au double de son NI, sans effet ni cible', () => {
    expect(effectiveSpellOf({ spellId: CONNU, support: { uid: 'ecrit', grimoire: true, inscription: true } }, undefined, CAT)).toMatchObject({ cn: 4, inscription: 'ecrit', effects: undefined, missile: undefined, target: { kind: 'self' } });
  });
  it.each([['raté', 98], ['sous une Incantation Imparfaite, même réussi', 44]])('%s, le détruit', (_cas, de) => {
    inscrire(de);
    expect(ebauche()).toBeUndefined();
  });
  it.each<[string, string, boolean]>([['ignorée, l’inscrit', 'ignorer', false], ['subie, le détruit', 'subir', true]])('sous une Imparfaite que sa baguette offre d’ignorer : %s', (_cas, choix, detruit) => {
    const h = banc.getState().party[0];
    poserLInventaire(h, [...h.items!, { ...neuf(TELLURIQUE), uid: TELLURIQUE }]);
    h.loadouts = [{ main: TELLURIQUE }] as unknown as Combatant['loadouts'];
    recomputeLoadout(h, CAT);
    inscrire(44);
    expect(ebauche(), 'à décider').toMatchObject({ ebauche: true });
    draineCascade(banc.getState, 9, undefined, () => choix);
    expect([ebauche() === undefined, ebauche()?.ebauche]).toEqual([detruit, undefined]);
  });
  it('sous une Imparfaite qu’un composant absorbe, l’inscrit (LDB 46 l.114)', () => {
    poserLInventaire(banc.getState().party[0], [...items(), objetDeTest('composant-d-incantation', { uid: 'composant', sortLie: CONNU })]);
    inscrire(44);
    expect(items().some((i) => i.uid === 'composant')).toBe(false);
    expect([ebauche()?.spec, ebauche()?.ebauche]).toEqual([CONNU, undefined]);
  });
  it('n’offre ni Surincantation, ni Blessure Critique à infliger', () => {
    const fenetre = inscrire(6);
    expect([fenetre.surincantation, fenetre.crans]).toEqual([null, []]);
    tester(scribe().uid, 65, 65);
    const { critique } = inscrire(44);
    expect(critique!.options.find((o) => o.valeur === 'critique')!.refus).toEqual({ motif: 'sortSansDegats' });
  });
});
