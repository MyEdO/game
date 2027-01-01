/**
 * LA MÉMOIRE DES GESTES D'UN HÔTE (MyEdO/game#7765) : une partie retenue se refait au même état, en combat et hors combat,
 * à la même erreur au même geste, ids forgés par l'hôte compris, et depuis un départ neuf quand sa mémoire a tourné ; un
 * appel qui s'écarte se nomme.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE } from './combat';
import { APPELS_PAR_PAGE, partiesRetenues, retenirLesGestes, type PartieRetenue } from './memoireDesGestes';
import { entreesDuJeu, ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from './partie';
import { ouvrirLaCampagne } from './partieDeCampagne';
import { refaireLaPartie } from './signalement';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { campagneDeTest } from '../scenes/fixtures/contenuDuCommun';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { newDraft } from '../noyau/creation/tiragesDuBrouillon';
import { snapshotSave, type ResultatDeLAppel, type SaveGame } from '../noyau/index';

beforeAll(retenirLesGestes);

const lancer = (combat: boolean): PartieOuverte =>
  ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
    party: [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])],
    scene: areneDuCombat({ effectif: 2, adversaires: [{ creature: { id: 'jeune-gobelin' } }] }), projet: null, ...(combat ? { combatDirect: RENCONTRE_DE_L_ARENE } : {}),
  }), () => {});

const sansDate = ({ savedAt: _date, ...save }: SaveGame) => save;
/** La partie retenue de `o` par un aller-retour en JSON, celui d'un fichier de signalement, et l'état où elle s'arrête, `o`
 *  fermée ensuite. */
const signalee = (o: PartieAuGroupe) => {
  const retenue = JSON.parse(JSON.stringify(partiesRetenues().pop())) as PartieRetenue;
  const arrivee = sansDate(snapshotSave(o.partie.etat(), ''));
  o.partie.fermer();
  return { retenue, arrivee };
};

/** Refait la partie `retenue` et la rend avec l'état qu'elle atteint. */
const refaire = (retenue: PartieRetenue, jeu: JeuOuvert = JEU_DE_TEST) => {
  const { partie, erreur, ecart } = refaireLaPartie(retenue, jeu);
  const atteint = sansDate(snapshotSave(partie.etat(), ''));
  partie.fermer();
  return { erreur, ecart, atteint };
};

describe('MyEdO/game#7765 : la mémoire des gestes', () => {
  it('un combat joué par ses jetons se refait au même état, dés compris', () => {
    const o = lancer(true);
    jouerLeCombat(o, [o.lancement]);
    const { retenue, arrivee } = signalee(o);
    expect(retenue.appels.some((a) => a.geste === 'reprendre'), 'aucun jeton repris').toBe(true);
    expect(retenue.pilotage).toEqual({ cadence: 'auto', desFixes: false });
    const { ecart, atteint } = refaire(retenue);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
  });

  it('l’erreur qu’un geste lève se lève au même geste de la partie refaite', () => {
    const o = lancer(false);
    o.partie.poserLeGroupe({ x: 1, y: 1 });
    expect(() => o.partie.entrer({ scene: null as never })).toThrow();
    const { retenue } = signalee(o);
    const { ecart, erreur } = refaire(retenue);
    expect(ecart).toBeNull();
    expect((erreur as Error).message).toBe(retenue.appels[retenue.appels.length - 1].erreur);
  });

  it('la mémoire garde deux pages d’appels, dont le départ se rouvre', () => {
    const o = lancer(false);
    const vider = (resultat: ResultatDeLAppel): void => { for (const { id } of o.jetons.programmes(resultat)) vider(o.jetons.reprendre(id)); };
    vider(o.lancement);
    for (let n = 0; n < APPELS_PAR_PAGE * 3; n++) vider(o.partie.poserLeGroupe({ x: 1 + (n % 3), y: 1 }));
    const { retenue, arrivee } = signalee(o);
    expect(retenue.appels.length).toBeGreaterThan(APPELS_PAR_PAGE);
    expect(retenue.appels.length).toBeLessThanOrEqual(APPELS_PAR_PAGE * 2);
    const { ecart, atteint } = refaire(retenue);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
  });

  it('les ids que l’hôte forge entre deux gestes se forgent dans la partie refaite', () => {
    const o = lancer(false);
    o.partie.etat().forgerUnId('hero');
    o.partie.etat().forgerUnId('hero');
    o.partie.poserLeGroupe({ x: 1, y: 1 });
    const { retenue, arrivee } = signalee(o);
    expect(retenue.appels[retenue.appels.length - 1].forges).toBe(2);
    const { ecart, atteint } = refaire(retenue);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
  });

  it('une partie en campagne se refait sans que son départ répète le paquet que le jeu livre', () => {
    const jeu = { ...JEU_DE_TEST, campagnes: [campagneDeTest] };
    const o = ouvrirLaCampagne(campagneDeTest, jeu, entreesDuJeu(3, {}), () => {}, 0);
    o.partie.entrer({ scene: o.partie.etat().campaignDoc!.scenes[0] });
    const { retenue, arrivee } = signalee(o);
    expect(retenue.depart.campagne).toEqual({ id: campagneDeTest.id, ecarts: { campaignDoc: null, worldMap: null } });
    expect(Object.keys(retenue.depart.save.data)).not.toContain('worldMap');
    const { ecart, atteint } = refaire(retenue, jeu);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
    expect(() => refaire(retenue)).toThrow(campagneDeTest.id);
  });

  it('les levées d’une même recrue se refont en une seule entrée du journal', () => {
    const o = lancer(false);
    const { catalogue } = o.partie.etat();
    o.partie.leverUneRecrue(() => { for (const graine of [7, 8]) o.partie.leverLeBrouillon(newDraft(graine, catalogue), 'presentation'); });
    o.partie.poserLeGroupe({ x: 1, y: 1 });
    const { retenue, arrivee } = signalee(o);
    const [recrue, ensuite] = retenue.appels.slice(-2);
    expect([recrue.geste, recrue.dedans?.map((a) => a.geste), ensuite.geste]).toEqual(['leverUneRecrue', ['leverLeBrouillon', 'leverLeBrouillon'], 'poserLeGroupe']);
    const { ecart, atteint } = refaire(retenue);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
  });

  it('une recrue levée au dernier appel d’une page se refait avec elle', () => {
    const o = lancer(false);
    const lever = () => o.partie.leverUneRecrue(() => o.partie.leverLeBrouillon(newDraft(7, o.partie.etat().catalogue), 'presentation'));
    for (let n = 0; n < APPELS_PAR_PAGE; n++) lever();
    const { retenue, arrivee } = signalee(o);
    expect(retenue.appels.length).toBeGreaterThanOrEqual(APPELS_PAR_PAGE);
    const { ecart, atteint } = refaire(retenue);
    expect(ecart).toBeNull();
    expect(atteint).toEqual(arrivee);
  });

  it('un appel qui ne rend plus ce qu’il rendait est le premier écart', () => {
    const o = lancer(false);
    o.partie.poserLeGroupe({ x: 1, y: 1 });
    const { retenue } = signalee(o);
    const rang = retenue.appels.length - 1;
    retenue.appels[rang].empreinte = 'une autre';
    expect(refaire(retenue).ecart).toMatchObject({ rang, geste: 'poserLeGroupe', attendu: 'une autre' });
  });
});
