/**
 * LE BOUTON DIT LE REFUS DU SIÈGE QUI LE REGARDE, COMME SON CLIC (#5298). Question tenue ici : un geste du noyau que le
 * siège local ne joue pas, la route de son verbe le lui refusant (`intentAllowedFor`), s'affiche-t-il refusé avant le
 * clic, de la raison que le clic dit (`refusDeLIntention`) ? Le refus du siège passe avant celui du corps du geste.
 */
import { beforeEach, describe, it, expect } from 'vitest';
import { boutonsDuVerbe, choixOuFormulaire } from './ecran.testkit';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type Jeu } from '../noyau/index';
import { refusDeLIntention } from '../noyau/intentionsDeSiege';
import { refusDeDecisionDeGroupe } from '../noyau/netOwnership';
import { etatAttable, ALDO, BRUNA } from '../noyau/taverneAttablee.testkit';
import { bancDeLInterlude } from '../noyau/interlude.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { initialNet, type NetState } from '../noyau/etat';
import { resetSceneRegistry } from '../noyau/monde/registreDesScenes';
import { resolvePortRef, type WorldMap } from '../noyau/worldMap';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { withBourseMoney } from '../engine/bourse';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { t } from '../i18n';
import type { Appel, Bouton } from './elements';
import { composerLeJeu } from './catalogue';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { humanizeRefus } from '../noyau/codex/refus';
import { emptyScene } from '../noyau/monde/sceneNeuve';
import { poserLesTables } from '../noyau/tablesPosees';
import { tablesDuJeu } from '../noyau/tablesDuJeu';

beforeEach(() => poserLesTables(tablesDuJeu()));

const REFUSEE = t('refus.jetFerme.horsSiege');
const HORS_SIEGE = { motif: 'jetFerme', fermeture: 'horsSiege' } as const;
/** Les régimes coop : sans MJ, MJ à l'hôte, MJ invité au siège 1. */
const REGIMES = [['sans MJ', undefined], ['MJ à l’hôte', 0], ['MJ invité', 1]] as const;
const appel = (b: Bouton): Appel => b.jeu as Appel;

/** Aldo (siège 0) et Bruna (siège 2) attablés, la chemise de mailles `hb` au sac de Bruna, sous le réseau `net`. */
function attables(net: Partial<NetState>): Jeu {
  const chemise = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest)!, uid: 'hb', equipped: false };
  const base = etatAttable();
  return {
    ...base, party: [ALDO, { ...BRUNA, items: [...(BRUNA.items ?? []), chemise] }],
    net: { ...initialNet(), seatNames: { 0: 'Hôte', 1: 'MJ', 2: 'Joueuse' }, ownership: { [ALDO.id]: 0, [BRUNA.id]: 2 }, ...net },
  } as Jeu;
}
const FICHE = { fiche: { porteur: BRUNA.id, objet: 'hb' } };
/** Le bouton « Porter » et la liste « Donner » de la fiche de l'objet de Bruna, vue de `s`. */
const gestesDeLObjet = (s: Jeu) => ({ porter: boutonsDuVerbe(s, 'equiperLObjet', FICHE), donner: choixOuFormulaire(s, 'donner', FICHE) });

describe('#5298 — la fiche de l’objet d’un joueur : ses gestes refusés aux autres sièges, avant le clic', () => {
  it.each(REGIMES)('%s : au siège de Bruna, « Porter » et « Donner » se jouent ; à l’hôte et au siège 1, refusés comme le clic', (_r, gmSeat) => {
    const solo = gestesDeLObjet(attables({}));
    const chezBruna = gestesDeLObjet(attables({ mode: 'invite', mySeat: 2, gmSeat }));
    expect(chezBruna.porter.map((b) => b.refus), 'Porter, sans refus de siège').toEqual(solo.porter.map((b) => b.refus));
    expect(chezBruna.donner, 'Donner, sans refus de siège').toEqual(solo.donner);
    expect(solo.donner?.type === 'liste' && solo.donner.valeurs.length, 'témoin : Bruna peut donner à Aldo').toBeGreaterThan(0);

    const hote = attables({ mode: 'hote', mySeat: 0, gmSeat });
    const chezLHote = gestesDeLObjet(hote);
    expect(chezLHote.porter.map((b) => [b.refus, refusDeLIntention(hote, appel(b))]), 'Porter : le refus du clic').toEqual([[REFUSEE, HORS_SIEGE]]);
    const donner = chezLHote.donner;
    expect(donner?.type === 'liste' && [donner.refus, ...donner.valeurs.map((v) => [v.refus, refusDeLIntention(hote, appel(v))])], 'Donner : la liste et chaque valeur')
      .toEqual([REFUSEE, ...(solo.donner?.type === 'liste' ? solo.donner.valeurs : []).map(() => [REFUSEE, HORS_SIEGE])]);

    const auSiege1 = gestesDeLObjet(attables({ mode: 'invite', mySeat: 1, gmSeat }));
    expect([...auSiege1.porter.map((b) => b.refus), auSiege1.donner?.refus]).toEqual([REFUSEE, REFUSEE]);
  });

  it('solo : aucun refus de siège', () => {
    const { porter, donner } = gestesDeLObjet(attables({}));
    expect([...porter.map((b) => b.refus), donner?.refus]).toEqual([null, null]);
  });
});

describe('#5298 — le dépôt d’un héros à la banque (formulaire) : refusé au siège qui ne le possède pas', () => {
  it('chez l’hôte, le formulaire du héros du siège 2 dit le refus du clic ; au siège 2, il s’ouvre', () => {
    const { banc, id } = bancDeLInterlude();
    const avec = (net: Partial<NetState>): Jeu => ({ ...banc.getState(), net: { ...banc.getState().net, seatNames: { 0: 'Hôte', 2: 'Joueuse' }, ownership: { [id]: 2 }, ...net } });
    const hote = avec({ mode: 'hote', mySeat: 0 });
    const depot = choixOuFormulaire(hote, `depot/${id}`);
    expect([depot?.refus, refusDeLIntention(hote, { type: 'deposerALaBanque', args: [id, 'planque', 120] })]).toEqual([REFUSEE, HORS_SIEGE]);
    expect(choixOuFormulaire(avec({ mode: 'invite', mySeat: 2 }), `depot/${id}`)?.refus).toBeNull();
  });

  it('le héros sans Activité restante : au siège 2, le dépôt et la Commande disent ce refus ; chez l’hôte, le refus du siège passe avant', () => {
    const { banc, id } = bancDeLInterlude();
    const s = banc.getState();
    const interlude = { ...s.interlude!, perHero: { ...s.interlude!.perHero, [id]: { ...s.interlude!.perHero[id], left: 0 } } };
    const avec = (net: Partial<NetState>): Jeu => ({ ...s, interlude, net: { ...s.net, seatNames: { 0: 'Hôte', 2: 'Joueuse' }, ownership: { [id]: 2 }, ...net } });
    const refusDuCorps = (j: Jeu) => [choixOuFormulaire(j, `depot/${id}`)?.refus, choixOuFormulaire(j, 'order')?.refus];
    const sansActivite = t('refus.noActivityLeft', { qui: 'Forgeron' });
    expect(refusDuCorps(avec({ mode: 'invite', mySeat: 2 })), 'au siège 2 : le refus du corps').toEqual([sansActivite, sansActivite]);
    expect(refusDuCorps(avec({ mode: 'hote', mySeat: 0 })), 'chez l’hôte : le refus du siège').toEqual([REFUSEE, REFUSEE]);
  });
});

/** Le lieu « Dietershafen » : son port et son auberge. */
const LIEU: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{ id: lieuDeTest('bourg'), label: 'Dietershafen', pos: { x: 0, y: 0 }, scene: { id: 'place' }, port: resolvePortRef({ navalPort: { id: 'dietershafen' } }), services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, label: 'Auberge' }] }],
};

describe('#5298 — un service du lieu, décision de groupe : refusé au siège qui ne tient pas le monde', () => {
  /** L'écran du lieu, sans navire de campagne, vu sous le réseau `net` d'une table au MJ invité 1. */
  function lieu(net: Partial<NetState>): Jeu {
    resetSceneRegistry();
    const banc = ouvrirLeBanc();
    const place = emptyScene('place', 6, 6);
    place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: LIEU, projet: null });
    banc.getState().ouvrirLeLieu();
    return { ...banc.getState(), net: { ...initialNet(), gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'MJ' }, ...net } };
  }

  it('chez l’hôte : l’auberge et le port disent le refus de groupe du clic, avant le refus du port (pas de navire)', () => {
    const hote = lieu({ mode: 'hote', mySeat: 0 });
    const groupe = refusDeDecisionDeGroupe(hote);
    expect(groupe).toEqual({ motif: 'decideParUnAutreSiege', siege: 'MJ' });
    const dit = humanizeRefus(groupe!);
    expect(boutonsDuVerbe(hote, 'prendreLOffre').map((b) => [b.jeu, b.refus, refusDeLIntention(hote, appel(b))])).toEqual([
      [{ type: 'prendreLOffre', args: ['port', 'entrer'] }, dit, groupe],
      [{ type: 'prendreLOffre', args: ['port', 'acheter'] }, dit, groupe],
      [{ type: 'prendreLOffre', args: ['auberge', 'dormir'] }, dit, groupe],
      [{ type: 'prendreLOffre', args: ['auberge', 'informations'] }, dit, groupe],
    ]);
  });

  it('au MJ invité, qui tient le monde : l’auberge s’ouvre, le port dit son propre refus', () => {
    const mj = lieu({ mode: 'invite', mySeat: 1 });
    expect(boutonsDuVerbe(mj, 'prendreLOffre').map((b) => [...appel(b).args, b.refus])).toEqual([
      ['port', 'entrer', humanizeRefus({ motif: 'sansNavire' })], ['port', 'acheter', null], ['auberge', 'dormir', null], ['auberge', 'informations', null],
    ]);
  });
});

describe('#5298 — l’échoppe (#3059) : « Ajouter au panier » au siège du monde', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 4, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };

  /** L'échoppe d'un armurier ouverte pour deux héros (sièges 0 et 1), vue sous le réseau `net`. */
  function echoppe(net: Partial<NetState>): Jeu {
    const { career, careerLevel } = statutLePlusHaut();
    const scene = { ...emptyScene('marche', 4, 4), id: 'marche' };
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', buyMarkup: 1.5 } } as never);
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h) => withBourseMoney({ ...h, career, careerLevel }, { gold: 50, silver: 0, brass: 0 }, idsDeTest));
    const p = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: heros, scene }, ENTREES);
    try {
      p.envoyer({ type: 'jouerAction', args: ['pnj', 'commercer'] });
      const s = p.etat();
      return { ...s, net: { ...s.net, seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { [heros[0].id]: 0, [heros[1].id]: 1 }, ...net } };
    } finally {
      p.fermer();
      poserLesTables(tablesDuJeu());
    }
  }
  const ajouts = (s: Jeu) => boutonsDuVerbe(s, 'fenetreChoisir').filter((b) => appel(b).args[1] === 'ajouterAuPanier');

  it('chez l’hôte, siège du monde : chaque ajout se joue ; au siège invité qui ne tient pas le monde, refusé de la décision de groupe', () => {
    const hote = ajouts(echoppe({ mode: 'hote', mySeat: 0 }));
    expect(hote.length, 'témoin : l’étal offre des articles').toBeGreaterThan(0);
    expect(hote.map((b) => b.refus), 'sans refus de siège').toEqual(ajouts(echoppe({})).map((b) => b.refus));
    const invite = echoppe({ mode: 'invite', mySeat: 1 });
    expect([...new Set(ajouts(invite).map((b) => b.refus))]).toEqual([t('refus.decideParUnAutreSiege', { siege: 'Hôte' })]);
  });
});
