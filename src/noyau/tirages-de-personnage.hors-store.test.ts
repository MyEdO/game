/** Le caractère et les liens tirés sur la fiche d'un héros, et le caractère d'un PNJ tiré. GMB 36 l.154-209 ; GMI 01 l.38-64 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effectSchema } from '../data/schemas/defs-scenes/effets';
import { CARACTERE, ETAPES, LIEN, LIVRE_DU_GENERATEUR, PNJ_A_CARACTERE } from '../data/schemas/defs/generateurDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { etatInitialDuJeu, initialNet } from './etat';
import { ficheDuPorteur } from './ficheDuPorteur';
import { emptyScene } from './monde/scene';
import { creerPartie, type Partie } from './partie';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

const catalogue = (active: boolean) => catalogueAvec(
  { ...LIVRE_DU_GENERATEUR, 'generateurs.json': [CARACTERE, LIEN, PNJ_A_CARACTERE] },
  { ...catalogueDuProcessus().composition, regles: { 'tables-de-personnage': active } },
);
const CAT = catalogue(true);
const heros = (id: string) => combattantDeTest({ id, label: id.toUpperCase(), kind: 'heros' });
const banc = (cat = CAT) => ouvrirLeBanc({ catalogue: cat, etat: { party: [heros('a'), heros('b')] } });
const face = (n: number): PoseDe => () => n;
const vues = (b: ReturnType<typeof banc>, id: string) => ficheDuPorteur(b.getState(), id)?.caractere?.rangees.map(({ etape, avec, rangee }) => [etape, avec, rangee.libelle]);
const offerts = (b: ReturnType<typeof banc>, id: string) => (ficheDuPorteur(b.getState(), id)?.caractere?.tirages ?? []).filter((x) => [CARACTERE.id, `${LIEN.id}/b`].includes(x.id as never));

describe('sur la fiche d’un héros', () => {
  it('il tire son caractère, qu’il garde à la sauvegarde ; un nouveau tirage le remplace', () => {
    const b = banc();
    expect(offerts(b, 'a').map((x) => [x.libelle, x.refus])).toEqual([[`Tirer au sort : ${CARACTERE.label}`, null], [`Tirer au sort : ${LIEN.label} avec B`, null]]);
    b.actions.tirerSurLaFiche('a', CARACTERE.id);
    draineEtapes(b.getState, 5, face(1));
    chargerSurLeBanc(b, sauverLeBanc(b));
    b.recomposer(CAT);
    expect(b.getState().party[0].tirages).toEqual([{ generateur: { id: CARACTERE.id }, des: { temoin: 1 } }]);
    expect(vues(b, 'a')).toEqual([[ETAPES.temoin.label, null, 'Rangée 0']]);
    expect(offerts(b, 'a')[0].libelle).toBe(`Tirer de nouveau : ${CARACTERE.label}`);
    b.actions.tirerSurLaFiche('a', CARACTERE.id);
    draineEtapes(b.getState, 5, face(4));
    expect(vues(b, 'a')).toEqual([[ETAPES.temoin.label, null, 'Rangée 1']]);
  });

  it('le lien se lit sur les deux fiches, chacune au nom de l’autre', () => {
    const b = banc();
    b.actions.tirerSurLaFiche('a', LIEN.id, 'b');
    draineEtapes(b.getState, 5, face(3));
    expect([vues(b, 'a'), vues(b, 'b')]).toEqual([[[ETAPES.lieu.label, 'B', 'Rangée 1']], [[ETAPES.lieu.label, 'A', 'Rangée 1']]]);
  });

  it('les refus : soi-même, un inconnu, un compagnon en trop ou absent, un générateur d’une autre sortie, un combat', () => {
    const b = banc();
    const refus = (heros: string, generateur: string, avec?: string) => {
      b.setState({ refus: null });
      b.actions.tirerSurLaFiche(heros, generateur, avec);
      return [b.getState().refus?.raison, b.getState().pendingCascade];
    };
    for (const [qui, gen, avec] of [['a', LIEN.id, 'a'], ['a', LIEN.id, 'x'], ['a', LIEN.id], ['a', CARACTERE.id, 'b'], ['x', CARACTERE.id]])
      expect(refus(qui, gen, avec), `${qui} ${gen} ${avec}`).toEqual([{ motif: 'horsDesPlaces' }, null]);
    expect(refus('a', PNJ_A_CARACTERE.id)).toEqual([{ motif: 'champFerme' }, null]);
  });

  it('règle éteinte : rien ne se propose ni ne se tire, et ce qui est tiré reste', () => {
    const b = banc();
    b.actions.tirerSurLaFiche('a', CARACTERE.id);
    draineEtapes(b.getState, 5, face(1));
    b.recomposer(catalogue(false));
    expect([vues(b, 'a'), offerts(b, 'a'), ficheDuPorteur(b.getState(), 'b')?.caractere]).toEqual([[[ETAPES.temoin.label, null, 'Rangée 0']], [], undefined]);
    b.actions.tirerSurLaFiche('b', CARACTERE.id);
    expect(b.getState().refus?.raison).toEqual({ motif: 'regleEteinte', regle: { id: 'tables-de-personnage' } });
  });

  it('l’écran montre la section, le bouton et la puce qui s’ouvre', () => {
    const b = banc();
    b.setState({ screen: 'campaign', scene: { ...emptyScene('salle', 4, 4, CAT), id: 'salle' }, partyPos: { x: 1, y: 1 } });
    const section = () => zonesDeLEtat(b.getState(), { fiche: { porteur: 'a' } })['fiche.sections'].find((e) => e.id === 'section/caractere');
    expect(section()?.elements.map((e) => e.id)).toContain(`caractere/tirer/${CARACTERE.id}`);
    b.actions.tirerSurLaFiche('a', CARACTERE.id);
    draineEtapes(b.getState, 5, face(1));
    expect(section()?.elements[0]).toMatchObject({ type: 'puce', id: 'caractere/temoin/0', libelle: ETAPES.temoin.label, valeur: 'Rangée 0' });
  });
});

describe('à plusieurs', () => {
  let partie: Partie | undefined;
  afterEach(() => partie?.fermer());

  it('seul le siège du héros tire sur sa fiche', () => {
    partie = creerPartie({
      ...etatInitialDuJeu(), party: [heros('a'), heros('b')],
      net: { ...initialNet(), mode: 'hote', ownership: { a: 1, b: 2 }, seatNames: { 0: 'Hôte', 1: 'Un', 2: 'Deux' } },
    }, { ...ENTREES_DU_BANC, catalogue: CAT });
    const tirer = (siege: number) => partie!.envoyer({ type: 'tirerSurLaFiche', args: ['a', CARACTERE.id], siege }).issue;
    expect([tirer(2), tirer(1)]).toEqual(['refusee', 'appliquee']);
  });
});

describe('le PNJ tiré d’un générateur', () => {
  const des = { espece: 2, carriere: 3, lieu: 3, temoin: 4, endroit: 1 };
  const enScene = () => {
    const b = banc();
    const scene = { ...emptyScene('relais', 8, 6, CAT), entities: [
      { id: 'depart', kind: 'heroStart' as const, pos: { x: 2, y: 2 } },
      { id: 'voyageur', kind: 'personnage' as const, pos: { x: 3, y: 2 }, creature: { id: 'humain' as const }, tirage: { generateur: { id: PNJ_A_CARACTERE.id }, des } },
    ] };
    b.setState({ screen: 'campaign', scene, partyPos: { x: 2, y: 2 } });
    return b;
  };

  it('sa fiche montre à tous l’étape vue ; au meneur, aussi celles que son profil ne lit pas', () => {
    const b = enScene();
    expect(vues(b, 'voyageur')).toEqual([[ETAPES.temoin.label, null, 'Rangée 1']]);
    b.setState((s) => ({ net: { ...s.net, gmSeat: s.net.mySeat } }));
    expect(vues(b, 'voyageur')).toEqual([[ETAPES.temoin.label, null, 'Rangée 1'], [ETAPES.endroit.label, null, 'Rangée 0']]);
  });
});

describe('l’Effet `engendrer` d’une sortie « héros »', () => {
  const lire = (effet: object) => parserSousCatalogue(effectSchema, effet, CAT).success;

  it('nomme un compagnon quand le générateur lie deux héros, et lui seul', () => {
    const effet = (id: string, reste: object = {}) => ({ type: 'engendrer', generateur: { id }, ...reste });
    expect([lire(effet(LIEN.id, { avec: 'b' })), lire(effet(LIEN.id)), lire(effet(CARACTERE.id)), lire(effet(CARACTERE.id, { avec: 'b' }))]).toEqual([true, false, true, false]);
  });
});
