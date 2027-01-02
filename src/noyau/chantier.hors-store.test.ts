/**
 * Chantier naval jugé par le NOYAU (#3059, lot port) : les gestes `reparerLeNavire` et `carenerLeNavire`
 * débitent le devis `devisDeChantier` et en disent le refus. MDG 69 l.7 ; MDG 62 l.40-49 ;
 * MDG 56 l.3-170 ; MDG 81 l.13 ; MDG 56 l.37.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { imposerLesD100 } from './battleRng.testkit';
import { reparationMaritime } from '../engine/seaNavigation';
import { testValue } from '../engine/skills';
import { MINUTES_PER_DAY } from '../engine/clock';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie, type EtatDeJeu, type Intention, type Partie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { toBrass, toMoney, add as moneyAdd, fromBrass, type Money } from '../engine/money';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { partyMoneyTotal } from './bourseFlow';
import type { CampaignVessel } from './etat';
import { ameliorationsAuChantier, devisDeChantier, devisDAmelioration } from './voyageEnMer/chantier';
import { reparationTemporaireTient } from './voyageEnMer/reparationTemporaire';
import { voyageShip } from './voyageEnMer/coque';
import { resolvePortRef } from './worldMap';
import { refusAQuai, rolesRecrutables } from './portFlow';
import { plafondDePlanque } from './seaActivities';
import { installCost, piecesDeLaReparation, prixDesCritiquesAuChantier } from '../engine/shipBuild';
import { aRemplacer, heuresDeReparation } from '../engine/critiquesAuRegistre';
import { rangeesDeCritiqueDeCoque } from '../data/schemas/catalogue/shipCriticals';
import { encDeLaCapacite } from '../engine/items/usure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { type CargoLot } from '../engine/cargo';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import {
  capterLesEntrees,
  catalogueDuBanc,
  ouvrirLeBanc,
  refusAuSiegeDuMonde,
  type Banc,
  ditParLAppel,
} from './banc.testkit';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { avanceEtapeCascade, draineCascade, inexplique, poseSurDeNonTombe, soutienDe, tomberLesDes } from './cascade.testkit';
import type { Combatant } from '../engine/types';
import { refusDeDecisionDeGroupe } from './netOwnership';
import { t } from '../i18n';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { avecLaPosition } from './compagnies';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import { validerLeLotDeDes } from './cargaison.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const catalogueDuChantier = catalogueDuBanc();
const COGUE = entreeDe('vehicles', 'cogue', catalogueDuChantier)!;
const ports = catalogueDuChantier['naval-ports.json'];
const PORT_A_CHANTIER = ports.find((port) => port.chantierNavalSpecialise)!.id;
const PORT_SANS_CHANTIER = ports.find((port) => !port.chantierNavalSpecialise)!.id;
const navire = (patch: Partial<CampaignVessel> = {}): CampaignVessel =>
  ({ uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), ...patch }) as CampaignVessel;

/** Partie à quai : un héros à la bourse `bourse` au lieu `A`, le navire `vessel` à quai à ce lieu (`escale`). */
function aQuai(vessel: CampaignVessel, bourse: Money, mode: 'local' | 'invite' = 'local', etat: Partial<EtatDeJeu> = {}): Partie {
  const entrees: EntreesDeLaPartie = { graine: 2, catalogue: catalogueDuChantier, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  return creerPartie(etatAQuai(vessel, bourse, mode, etat), entrees);
}

/** L'état d'une partie à quai (`aQuai`). */
function etatAQuai(vessel: CampaignVessel, bourse: Money, mode: 'local' | 'invite', etat: Partial<EtatDeJeu>): EtatDeJeu {
  return {
    ...etatInitialDuJeu(),
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 1).map((h) => withBourseMoney(h, bourse, idsDeTest)),
    scene: { ...emptyScene('port', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    gameTime: 8 * 60,
    worldMap: { id: 'm', label: 'Mer', places: [{ id: lieuDeTest('A'), label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'port' } }], routes: [] },
    ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }),
    vessel: { escale: lieuDeTest('A'), ...vessel },
    net: { ...etatInitialDuJeu().net, mode, mySeat: mode === 'invite' ? 1 : 0 },
    ...etat,
  };
}

/** Le groupe au lieu-port `A` (scène `port`) du catalogue `ref` (`MapPlace.port.navalPort`). */
const auPort = (ref: string): Partial<EtatDeJeu> => ({
  worldMap: { id: 'm', label: 'Mer', places: [{ id: lieuDeTest('A'), label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'port' }, port: resolvePortRef({ navalPort: { id: ref } }) }], routes: [] },
  ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }),
});

const bourseDuGroupe = (p: Partie) => toBrass(p.etat().party.reduce((s, h) => moneyAdd(s, bourseOf(h)), fromBrass(0)));
const B = COGUE.hull!.char.B;

describe('#3059 — chantier naval : un seul devis pour l’écran et le geste', () => {
  it('réparation : le débit est le devis, la coque est restaurée', () => {
    const { getState: get } = ouvrirLeBanc({
      graine: 2, catalogue: catalogueDuChantier, cadence: 'manuel',
      etat: etatAQuai(navire({ wounds: { current: B - 4, max: B } }), { gold: 100, silver: 0, brass: 0 }, 'local', {}),
    });
    const devis = devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue);
    expect(devis.refusReparation).toBeNull();
    expect(devis.missing).toBe(4);
    expect(devis.reparationGold, '1 CO par Blessure restaurée, coque non lissée (MDG 69 l.7)').toBe(4);
    const avant = toBrass(partyMoneyTotal(get));
    get().reparerLeNavire();
    draineCascade(get);
    expect(avant - toBrass(partyMoneyTotal(get))).toBe(toBrass(toMoney({ gold: devis.reparationGold })));
    expect(get().vessel!.wounds).toEqual({ current: B, max: B });
  });

  it('bourse vide : le devis refuse la réparation et le carénage, le geste dit le même refus', () => {
    const vide = { gold: 0, silver: 0, brass: 0 };
    const partie = aQuai(navire({ wounds: { current: B - 4, max: B }, fouling: { niveau: 2, lastTestDay: 0 } }), vide);
    try {
      const devis = devisDeChantier(partie.etat().vessel!, null, partie.etat().party, partie.etat().party, partie.etat().catalogue);
      // MDG 69 l.7 : 1 CO par Blessure → 4 CO. MDG 62 l.42-49 : Salissures niveau 2 → 10 % du coût de base
      // de la cogue (300 CO) → 30 CO.
      expect(devis.refusReparation).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 4 }) });
      expect(devis.refusCarenage).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 30 }) });
      expect(ditParLAppel(partie, partie.envoyer({ type: 'reparerLeNavire', args: [] }))).toEqual({ journal: [], refus: devis.refusReparation });
      expect(ditParLAppel(partie, partie.envoyer({ type: 'carenerLeNavire', args: [] }))).toEqual({ journal: [], refus: devis.refusCarenage });
      expect(partie.etat().vessel!.wounds!.current).toBe(B - 4);
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — Amélioration et entrée au port : le geste applique le verdict de l’écran', () => {
  const trait = catalogueDuChantier['naval-traits.json'].find((tr) => tr.kind === 'amelioration' && tr.install && (installCost(tr.install, COGUE.ship!.longueurM, 1, catalogueDuChantier).gold ?? 0) > 0)!;
  const gold = installCost(trait.install!, COGUE.ship!.longueurM, 1).gold!;

  it('bourse suffisante : la pose débite le devis et porte l’Amélioration', () => {
    const bourse = { gold: gold + 10, silver: 0, brass: 0 };
    const partie = aQuai(navire(), bourse);
    try {
      expect(devisDAmelioration(partie.etat().vessel, trait.id, 1, partie.etat().party, null, undefined, partie.etat().catalogue)).toMatchObject({ gold, refus: null });
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'installerLAmelioration', args: [trait.id, 1] });
      expect(avant - bourseDuGroupe(partie)).toBe(toBrass(toMoney({ gold })));
      expect(partie.etat().vessel!.upgrades?.map((u) => u.id)).toContain(trait.id);
    } finally {
      partie.fermer();
    }
  });

  // MSRC 39 l.61-63 ; MSRC 32 l.23, l.27
  it.each([
    ['barque-fluviale', 8, 5],
    ['bateau-de-patrouille', 60, 55],
  ] as const)('Bouteur sur %s : le chantier propose et débite le tarif de ce type', (vehicleId, gold, enc) => {
    const bourse = { gold: 100, silver: 0, brass: 0 };
    const partie = aQuai(navire({ vehicleId }), bourse, 'local', auPort(PORT_A_CHANTIER));
    try {
      const devis = ameliorationsAuChantier(partie.etat().vessel!, partie.etat().party, null, PORT_A_CHANTIER, partie.etat().catalogue)
        .find(({ traitId }) => traitId === 'bouteur');
      expect(devis).toMatchObject({ gold, enc, refus: null });
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'installerLAmelioration', args: ['bouteur', 1] });
      expect(avant - bourseDuGroupe(partie)).toBe(toBrass(toMoney({ gold })));
      expect(partie.etat().vessel!.upgrades).toContainEqual({ id: 'bouteur' });
    } finally {
      partie.fermer();
    }
  });

  it('bourse vide : refus du devis, dit par le geste, rien de posé', () => {
    const vide = { gold: 0, silver: 0, brass: 0 };
    const partie = aQuai(navire(), vide);
    try {
      const refus = devisDAmelioration(partie.etat().vessel, trait.id, 1, partie.etat().party, null, undefined, partie.etat().catalogue).refus;
      expect(refus).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold }) });
      partie.envoyer({ type: 'installerLAmelioration', args: [trait.id, 1] });
      expect(partie.etat().refus?.raison).toEqual(refus);
      expect(partie.etat().vessel!.upgrades ?? []).toEqual([]);
    } finally {
      partie.fermer();
    }
  });

  it('sans navire de campagne : entrer au port est refusé, et le geste le dit', () => {
    const entrees: EntreesDeLaPartie = { graine: 2, catalogue: catalogueDuChantier, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
    const partie = creerPartie({
      ...etatInitialDuJeu(),
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 1),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      worldMap: { id: 'm', label: 'Mer', places: [{ id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' }, port: { taille: 4, richesse: 4, production: ['commerce-mer'] } as never }], routes: [] },
      ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }),
      vessel: null,
    }, entrees);
    try {
      expect(refusAQuai(partie.etat())).toEqual({ motif: 'sansNavire' });
      partie.envoyer({ type: 'ouvrirLePort', args: [] });
      expect(partie.etat().port).toBeNull();
      expect(partie.etat().refus?.raison).toEqual({ motif: 'sansNavire' });
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — siège invité : les dépenses du chantier sont au siège du monde', () => {
  it('réparation, carénage, Amélioration et embauche envoyés se refusent au siège qui ne tient pas le monde, rien de débité ni posé ; l’écran dit le même refus', () => {
    const trait = catalogueDuChantier['naval-traits.json'].find((tr) => tr.kind === 'amelioration' && tr.install && (installCost(tr.install, COGUE.ship!.longueurM, 1, catalogueDuChantier).gold ?? 0) > 0)!;
    const partie = aQuai(navire({ wounds: { current: B - 4, max: B }, fouling: { niveau: 2, lastTestDay: 0 } }), { gold: 10000, silver: 0, brass: 0 }, 'invite');
    try {
      const avant = bourseDuGroupe(partie);
      const dits = ([
        { type: 'reparerLeNavire', args: [] },
        { type: 'carenerLeNavire', args: [] },
        { type: 'installerLAmelioration', args: [trait.id, 1] },
        { type: 'recruterLEquipage', args: ['timonier', 1] },
      ] satisfies Intention[]).map((intention) => ditParLAppel(partie, partie.envoyer(intention)));
      const v = partie.etat().vessel!;
      expect(bourseDuGroupe(partie)).toBe(avant);
      expect(v.wounds!.current).toBe(B - 4);
      expect(v.fouling!.niveau).toBe(2);
      expect(v.upgrades ?? []).toEqual([]);
      expect(v.crew ?? []).toEqual([]);
      const refus = refusAuSiegeDuMonde(partie.etat());
      expect(dits).toEqual(Array(4).fill({ journal: [], refus }));
      expect(refusDeDecisionDeGroupe(partie.etat()), 'le refus que lit l’écran').toEqual(refus);
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — siège invité : vente, bradage et Conseil disent le refus de groupe', () => {
  it('vente et bradage au port, paie du Conseil : refusés, rien ne bouge', () => {
    const lot = { uid: 'lot-2', cargoId: 'bois-mer', enc: 10, basePriceGold: 10 };
    const port = { taille: 4, richesse: 4, production: [] as string[] } as never;
    const partie = aQuai(navire({ cargo: [lot] }), { gold: 500, silver: 0, brass: 0 }, 'invite', {
      port: { placeId: lieuDeTest('P'), label: 'Port', port, offers: [] },
      pendingCouncil: { today: 7, wageBrass: 240, phase: 'choix' },
    });
    try {
      const avant = bourseDuGroupe(partie);
      const dits = ([
        { type: 'fenetreChoisir', args: ['port', 'vendre', 'lot-2'] },
        { type: 'fenetreChoisir', args: ['port', 'jeter', 'lot-2'] },
        { type: 'fenetreChoisir', args: ['conseil', 'paie', 'paie-reguliere'] },
      ] satisfies Intention[]).map((intention) => ditParLAppel(partie, partie.envoyer(intention)));
      const s = partie.etat();
      expect(s.vessel!.cargo).toEqual([lot]);
      expect(bourseDuGroupe(partie)).toBe(avant);
      expect(s.pendingCouncil?.phase).toBe('choix');
      expect(dits, 'vente, bradage et paie').toEqual(Array(3).fill({ journal: [], refus: refusAuSiegeDuMonde(s) }));
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — bradage au port : refusé sans « commerce » ni Demande pour le lot (MDG 81 l.92)', () => {
  it('siège local, port sans « commerce » ni Demande : le geste dit le refus, la cale et la bourse restent', () => {
    const lot = { uid: 'lot-3', cargoId: 'bois-mer', enc: 10, basePriceGold: 10 };
    const port = { taille: 4, richesse: 4, production: [] as string[] } as never;
    const partie = aQuai(navire({ cargo: [lot] }), { gold: 500, silver: 0, brass: 0 }, 'local', {
      port: { placeId: lieuDeTest('P'), label: 'Port', port, offers: [] },
    });
    try {
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'fenetreChoisir', args: ['port', 'jeter', 'lot-3'] });
      expect(partie.etat().vessel!.cargo).toEqual([lot]);
      expect(bourseDuGroupe(partie)).toBe(avant);
      expect(partie.etat().refus?.raison).toEqual({ motif: 'dumpRefused', cargaison: { id: 'bois-mer' } });
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — escale : embauche et débarquement jugés au noyau', () => {
  it('débarquer un rôle absent : refus nommé, rien ne bouge', () => {
    const partie = aQuai(navire(), { gold: 0, silver: 0, brass: 0 });
    try {
      partie.envoyer({ type: 'renvoyerLEquipage', args: ['timonier', 1] });
      expect(partie.etat().vessel!.crew ?? []).toEqual([]);
      expect(partie.etat().refus?.raison).toEqual({ motif: 'aucunABord', role: { id: 'timonier' } });
    } finally {
      partie.fermer();
    }
  });

  it('embaucher un rôle sans barème : refus nommé, aucun poste créé', () => {
    const partie = aQuai(navire(), { gold: 0, silver: 0, brass: 0 });
    try {
      partie.envoyer({ type: 'recruterLEquipage', args: ['role-inexistant', 1] });
      expect(partie.etat().vessel!.crew ?? []).toEqual([]);
      expect(partie.etat().refus?.raison).toEqual({ motif: 'roleSansSolde', role: { id: 'role-inexistant' } });
    } finally {
      partie.fermer();
    }
  });
});

describe('#3059 — Activités en mer : valider la semaine est une décision du siège du monde (MDG 80 l.3-43)', () => {
  it('siège invité : `fenetreValider(\'seaActivities\')` refusé en tête, aucune cascade ouverte, bourses intactes', () => {
    const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h) => withBourseMoney(h, { gold: 100, silver: 0, brass: 0 }, idsDeTest));
    const partie = creerPartie({
      ...etatInitialDuJeu(),
      party: heros,
      scene: { ...emptyScene('mer', 2, 2), label: 'Mer', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      gameTime: 8 * 60,
      vessel: navire(),
      net: { ...etatInitialDuJeu().net, mode: 'invite', mySeat: 1 },
      pendingSeaActivities: { picks: { [heros[0].id]: { activityId: 'commerce-opportunite', investGold: 10 }, [heros[1].id]: { activityId: 'cartographie', stashGold: 5 } }, day: { kmFrom: 0, kmTo: 0, hours: 0, lines: [] } } as never,
    }, { graine: 5, catalogue: catalogueDuChantier, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} });
    try {
      const fenetres = () => Object.entries(partie.etat()).filter(([k, v]) => k.startsWith('pending') && v).map(([k]) => k);
      const avant = fenetres();
      partie.envoyer({ type: 'fenetreValider', args: ['activitesEnMer'] });
      const s = partie.etat();
      expect(fenetres()).toEqual(avant);
      expect(s.pendingSeaActivities?.opportunityQueue, 'aucune Activité résolue').toBeUndefined();
      expect(s.party.map((h) => toBrass(bourseOf(h)))).toEqual([24000, 24000]); // 100 CO × 240 sous
      expect(s.refus?.raison).toEqual(refusAuSiegeDuMonde(s));
    } finally {
      partie.fermer();
    }
  });

  it('plafond de planque : la bourse du héros (7 CO)', () => {
    const hero = withBourseMoney(tousLesHerosDeScenario(idsDeTest)[0], { gold: 7, silver: 0, brass: 0 }, idsDeTest);
    expect(plafondDePlanque({ ...etatInitialDuJeu(), party: [hero] }, hero)).toBe(7);
  });
});

describe('#1652 — la pose d’une Amélioration fait passer sa durée (MDG 56 l.37 ; MDG 56 l.97)', () => {
  afterEach(() => vi.restoreAllMocks());
  const riche = { gold: 100000, silver: 0, brass: 0 };

  /** Pose `traitId` sur un navire `vehicleId` à quai, le dé des travaux tombé sur `face` ; rend le devis et les jours passés. */
  function poser(vehicleId: string, traitId: string, face = 1) {
    const partie = aQuai(navire({ vehicleId }), riche, 'local', auPort(PORT_A_CHANTIER));
    try {
      const devis = devisDAmelioration(partie.etat().vessel, traitId, 1, partie.etat().party, null, PORT_A_CHANTIER, partie.etat().catalogue);
      const avant = partie.etat().gameTime;
      partie.envoyer({ type: 'installerLAmelioration', args: [traitId, 1] });
      tomberLesDes(partie.etat, poseSurDeNonTombe(face));
      expect(partie.etat().vessel!.upgrades?.map((u) => u.id)).toEqual([traitId]);
      return { duree: devis.duree, jours: (partie.etat().gameTime - avant) / MINUTES_PER_DAY };
    } finally {
      partie.fermer();
    }
  }

  it.each([
    ['blindage-fer', 'cogue', 16], ['blindage-fer', 'caravelle-tileenne', 32],
    ['lissage', 'cogue', 8], ['lissage', 'caravelle-tileenne', 16],
  ] as const)('%s sur %s : le devis dit %i jours, et ils passent', (traitId, vehicleId, jours) => {
    expect(poser(vehicleId, traitId)).toEqual({ duree: jours, jours });
  });

  it('Amélioration sans durée au livre (Ancre) : 1d10 jours, maison (`reparation.joursDePose`)', () => {
    expect(entreeDe('navalTraits', 'ancre', catalogueDuChantier)!.install!.jours).toBeUndefined();
    expect(poser('cogue', 'ancre', 4)).toEqual({ duree: reparationMaritime(catalogueDuBanc()).joursDePose, jours: 4 });
    expect(poser('cogue', 'ancre', 9).jours).toBe(9);
  });
});

describe('#4052 — le Blindage ne s’installe que sur un chantier naval spécialisé (MDG 56 l.37)', () => {
  const riche = { gold: 100000, silver: 0, brass: 0 };
  const SANS = PORT_SANS_CHANTIER, AVEC = PORT_A_CHANTIER;
  const auChantier = (portRef: string, traitId: string) => ameliorationsAuChantier(navire(), [withBourseMoney(tousLesHerosDeScenario(idsDeTest)[0], riche, idsDeTest)], null, portRef, catalogueDuBanc()).find((d) => d.traitId === traitId);

  it.each(['blindage-fer', 'blindage-bronze'])('%s : refusé avec sa cause dans un port sans chantier, le geste le dit, rien de posé ni débité', (traitId) => {
    const refus = { motif: 'upgradeNeedsShipyard', amelioration: { id: traitId } };
    expect(auChantier(SANS, traitId)?.refus).toEqual(refus);
    const partie = aQuai(navire(), riche, 'local', auPort(SANS));
    try {
      const avant = bourseDuGroupe(partie);
      partie.envoyer({ type: 'installerLAmelioration', args: [traitId, 1] });
      expect(partie.etat().refus?.raison).toEqual(refus);
      expect(partie.etat().vessel!.upgrades ?? []).toEqual([]);
      expect(bourseDuGroupe(partie)).toBe(avant);
    } finally {
      partie.fermer();
    }
  });

  it.each(['blindage-fer', 'blindage-bronze'])('%s : proposé et posé dans un port à chantier naval spécialisé', (traitId) => {
    expect(auChantier(AVEC, traitId)?.refus).toBeNull();
    const partie = aQuai(navire(), riche, 'local', auPort(AVEC));
    try {
      partie.envoyer({ type: 'installerLAmelioration', args: [traitId, 1] });
      expect(partie.etat().vessel!.upgrades?.map((u) => u.id)).toEqual([traitId]);
    } finally {
      partie.fermer();
    }
  });

  it.each([SANS, AVEC])('Lissage, sans exigence de chantier, reste proposé à %s', (portRef) => {
    expect(auChantier(portRef, 'lissage')?.refus).toBeNull();
  });
});

describe('#4214 — un geste à quai porte sur le navire à quai au lieu du groupe (`refusAQuai`)', () => {
  const riche = { gold: 100000, silver: 0, brass: 0 };
  /** Le groupe à Dietershafen (`D`, chantier naval spécialisé, MDG 16 l.53), le navire à quai à `escale`. */
  const groupeADietershafen = (escale: string, vessel: Partial<CampaignVessel> = {}) => aQuai(navire({ escale: lieuDeTest(escale), ...vessel }), riche, 'local', {
    worldMap: {
      id: 'm', label: 'Mer', routes: [], places: [
        { id: lieuDeTest('S'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'salzenmund' }, port: resolvePortRef({ navalPort: { id: 'salzenmund' } }) },
        { id: lieuDeTest('D'), label: 'Dietershafen', pos: { x: 1, y: 0 }, scene: { id: 'port' }, port: resolvePortRef({ navalPort: { id: 'dietershafen' } }) },
      ],
    },
    ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('D') }),
  });
  const navireAbime = { wounds: { current: B - 4, max: B }, fouling: { niveau: 2, lastTestDay: 0 }, waterLitres: 0 };
  const role = rolesRecrutables()[0].id;
  const gestes = [
    ['installerLAmelioration', ['blindage-fer', 1]], ['reparerLeNavire', []], ['carenerLeNavire', []],
    ['ouvrirLePort', []], ['recruterLEquipage', [role, 1]], ['avitaillerLeNavire', [{}, 1]],
  ] as const;

  it.each(gestes)('groupe à Dietershafen, navire à Salzenmund : %s refusé avec sa cause, rien de payé ni posé', (type, args) => {
    const partie = groupeADietershafen('S', navireAbime);
    try {
      const avant = { bourse: bourseDuGroupe(partie), vessel: partie.etat().vessel };
      partie.envoyer({ type, args: [...args] } as never);
      expect(partie.etat().refus?.raison).toEqual({ motif: 'pasAQuai' });
      expect(bourseDuGroupe(partie)).toBe(avant.bourse);
      expect(partie.etat().vessel).toEqual(avant.vessel);
      expect(partie.etat().port).toBeNull();
    } finally {
      partie.fermer();
    }
  });

  it.each(gestes)('groupe et navire à Dietershafen : %s accepté', (type, args) => {
    const partie = groupeADietershafen('D', navireAbime);
    try {
      const avant = partie.etat().vessel;
      partie.envoyer({ type, args: [...args] } as never);
      expect(partie.etat().refus).toBeNull();
      if (type === 'ouvrirLePort') { validerLeLotDeDes(partie.etat); expect(partie.etat().port?.placeId).toBe('D'); }
      else if (type === 'reparerLeNavire') expect(partie.etat().pendingCascade?.participants[0].kind).toBe('mer-reparation-au-port');
      else expect(partie.etat().vessel).not.toEqual(avant);
    } finally {
      partie.fermer();
    }
  });
});

describe('#4239 — le groupe répare lui-même la coque au chantier (MDG 69 l.5-7 ; MDG 80 l.43, MDG 81 l.110 ; MDG 56 l.99)', () => {
  const bourse = { gold: 0, silver: 0, brass: 0 };
  const CONSTRUCTEUR = 'constructeur-de-navires';
  const CHARPENTIER = 'charpentier';
  const PIECES = 'pieces-detachees-de-navire';
  let n = 0;
  const idNeuf = () => `p4239-${n++}`;

  /** Le héros de scénario `i`, ses seuls Métiers de réparation `metiers` (spec → avances), portant `pieces` Enc de pièces détachées. */
  function reparateur(metiers: Record<string, number>, pieces: number, i = 0): Combatant {
    const h = structuredClone(tousLesHerosDeScenario(idsDeTest)[i]);
    h.skills = [
      ...h.skills.filter((s) => s.id !== 'metier'),
      ...Object.entries(metiers).map(([spec, advances]) => ({ id: 'metier', spec, characteristic: 'dexterite' as const, advances })),
    ];
    poserLInventaire(h, [...(h.items ?? []), ...Array.from({ length: pieces }, () => itemFromTrappingById(PIECES, idNeuf)!)]);
    return h;
  }
  /** Un lot de cale de `enc` Enc de la marchandise `cargoId`. */
  const lot = (cargoId: string, enc: number): CargoLot => ({ uid: idNeuf(), cargoId, enc, basePriceGold: 7 });
  const CRITIQUE_SUBI = 'cordages-rompus';
  const ENDOMMAGE = navire({ wounds: { current: B - 8, max: B }, criticals: [CRITIQUE_SUBI], conditions: [{ id: 'reparation-temporaire', value: 1 }] });
  /** Banc du noyau à quai : le groupe `party`, le navire `vessel` à quai au lieu `A`. */
  const bancDe = (party: Combatant[], vessel: CampaignVessel = ENDOMMAGE, etat: Partial<EtatDeJeu> = {}) =>
    ouvrirLeBanc({ graine: 2, cadence: 'manuel', etat: etatAQuai(vessel, bourse, 'local', { party, ...etat }) });
  type Get = Banc['getState'];
  const piecesDe = (get: Get) => encDeLaCapacite(get().party, 'shipParts');
  const enCale = (get: Get) => (get().vessel!.cargo ?? []).filter((l) => l.cargoId === PIECES).reduce((s, l) => s + l.enc, 0);
  const etape = (get: Get) => get().pendingCascade!.participants[0];
  const puces = (get: Get) => (etape(get).mods ?? []).filter((m) => m.ref && 'id' in m.ref && m.ref.id === 'reparer-les-navires');
  const refus = (get: Get) => devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparationParLeGroupe;
  /** Ouvre le geste et joue le Test au d100 `d100`, puis ses dés d'issue `d10` (×10 pour `imposerLesD100`), jusqu'à la
   *  clôture de la séquence ; rend les `kind` joués. */
  function jouer(get: Get, d100: number, ...d10: number[]): string[] {
    get().reparerParLeGroupe();
    imposerLesD100(d100, ...d10.map((d) => d * 10));
    return draineCascade(get, 10);
  }

  it.each([
    ['Constructeur seul', { [CONSTRUCTEUR]: 10 }, CONSTRUCTEUR],
    ['Charpentier seul', { [CHARPENTIER]: 10 }, CHARPENTIER],
    ['Charpentier 5 au-dessus du Constructeur : le Constructeur, sans malus, a la meilleure cible', { [CONSTRUCTEUR]: 10, [CHARPENTIER]: 15 }, CONSTRUCTEUR],
    ['Charpentier 15 au-dessus du Constructeur : le Charpentier, malus compris', { [CONSTRUCTEUR]: 10, [CHARPENTIER]: 25 }, CHARPENTIER],
  ])('réparateur — %s', (_cas, metiers, spec) => {
    const { getState: get } = bancDe([reparateur(metiers, 10)]);
    expect(refus(get)).toBeNull();
    get().reparerParLeGroupe();
    expect(etape(get).teste?.skill?.spec).toBe(spec);
    expect(puces(get).map((m) => m.value), 'MDG 69 l.5 : –10 sur tous les jets').toEqual(spec === CHARPENTIER ? [reparationMaritime(get().catalogue).charpentierMalus] : []);
  });

  it('le malus du Charpentier entre UNE fois dans la cible, et l’étape l’explique', () => {
    const party = [reparateur({ [CHARPENTIER]: 15 }, 10)];
    const { getState: get } = bancDe(party);
    const valeur = testValue(party[0], { skill: { id: 'metier', spec: CHARPENTIER } }, undefined, get().catalogue);
    get().reparerParLeGroupe();
    expect(etape(get).target, 'MDG 69 l.5').toBe(valeur + reparationMaritime(get().catalogue).charpentierMalus);
    expect(inexplique(etape(get))).toBe(0);
  });

  it('l’équipage répare au chantier par son Test d’Entretien, à −2 DR, sans constructeur ni charpentier dans le groupe (MDG 73 l.61-67)', () => {
    const { getState: get } = bancDe([reparateur({}, 10)], { ...ENDOMMAGE, crew: [{ role: 'mousse', count: 30 }, { role: 'timonier', count: 1 }, { role: 'navigateur', count: 1 }] });
    expect(refus(get)).toEqual({ motif: 'sansReparateurEnMer' });
    get().reparerAvecLEquipage();
    expect([etape(get).kind, etape(get).meta?.crewTestType]).toEqual(['mer-reparation-du-groupe', 'entretien']);
    expect((etape(get).meta?.aggregateDRMods ?? []).map((l) => l.dr)).toEqual([reparationMaritime(get().catalogue).entretienCrewTestDR]);
    imposerLesD100(...etape(get).participants!.map(() => 1), 50, 30);
    expect(draineCascade(get, 10)).toEqual(['mer-reparation-du-groupe', 'mer-reparation-du-groupe-blessures', 'mer-reparation-du-groupe-duree']);
    expect(get().vessel!.wounds).toEqual({ current: B - 3, max: B });
    expect(piecesDe(get), 'MDG 80 l.43').toBeLessThan(10);
  });

  it.each([
    ['nul n’est apte à bord', (h: Combatant) => ({ ...h, dead: true }), 10, 'entretienSansEquipage'],
    ['pas de pièces détachées', (h: Combatant) => h, 0, 'sansPiecesDetachees'],
  ] as const)('l’équipage ne répare pas : %s', (_cas, etat, pieces, motif) => {
    const { getState: get } = bancDe([etat(reparateur({}, pieces))]);
    expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparationParLEquipage).toMatchObject({ motif });
    get().reparerAvecLEquipage();
    expect(get().pendingCascade).toBeNull();
  });

  it('un second héros au même Métier soutient le réparateur (LDB 12)', () => {
    const party = [reparateur({ [CONSTRUCTEUR]: 10 }, 10, 0), reparateur({ [CONSTRUCTEUR]: 5 }, 0, 1)];
    const { getState: get } = bancDe(party);
    get().reparerParLeGroupe();
    expect(etape(get).support?.count).toBe(1);
    expect(soutienDe(etape(get))).toBe(etape(get).support!.bonus);
    expect(soutienDe(etape(get))).toBeGreaterThan(0);
  });

  it('retenir la voie du Charpentier là où le Constructeur est proposé : le Charpentier, seul à la tenter, jette son Test, son malus et sa cible (LDB 12 l.195 ; MDG 69 l.5)', () => {
    const constructeur = reparateur({ [CONSTRUCTEUR]: 30 }, 10, 0), charpentier = reparateur({ [CHARPENTIER]: 20 }, 0, 1);
    const { getState: get } = bancDe([constructeur, charpentier]);
    get().reparerParLeGroupe();
    expect([etape(get).actorId, etape(get).teste?.skill?.spec, etape(get).voie, Object.keys(etape(get).voies ?? {})])
      .toEqual([constructeur.id, CONSTRUCTEUR, `metier|${CONSTRUCTEUR}`, [`metier|${CONSTRUCTEUR}`, `metier|${CHARPENTIER}`]]);
    get().jetRegler('cascade', 'voie', `metier|${CHARPENTIER}`, etape(get).id);
    expect([etape(get).actorId, etape(get).teste?.skill?.spec, etape(get).voie]).toEqual([charpentier.id, CHARPENTIER, `metier|${CHARPENTIER}`]);
    expect(puces(get).map((m) => m.value)).toEqual([reparationMaritime(get().catalogue).charpentierMalus]);
    expect(etape(get).target).toBe(testValue(charpentier, { skill: { id: 'metier', spec: CHARPENTIER } }, undefined, get().catalogue) + reparationMaritime(get().catalogue).charpentierMalus);
    expect(inexplique(etape(get))).toBe(0);
  });

  it('personne ne sait réparer : refus nommé, aucun jet', () => {
    const { getState: get } = bancDe([reparateur({}, 10)]);
    expect(refus(get)).toEqual({ motif: 'sansReparateurEnMer' });
    get().reparerParLeGroupe();
    expect(get().pendingCascade).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'sansReparateurEnMer' });
  });

  it('sans navire de campagne, réparer (au constructeur, par le groupe) et caréner : le même refus', () => {
    const banc = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], navire(), { vessel: null });
    const { getState: get } = banc;
    for (const geste of [get().reparerLeNavire, get().reparerParLeGroupe, get().carenerLeNavire]) {
      banc.setState({ refus: null });
      geste();
      expect(get().refus?.raison).toEqual({ motif: 'sansNavire' });
    }
  });

  it('bateau fluvial à quai : le carénage, geste maritime, se refuse', () => {
    const { getState: get } = bancDe([reparateur({}, 0)], navire({ vehicleId: 'barge-fluviale' }));
    get().carenerLeNavire();
    expect(get().refus?.raison).toEqual({ motif: 'gesteMaritimeIndisponible' });
  });

  it('hors quai : refus du quai', () => {
    const h = reparateur({ [CONSTRUCTEUR]: 10 }, 10);
    const { getState: get } = bancDe([h], navire({ escale: lieuDeTest('B'), wounds: { current: B - 8, max: B } }));
    expect(devisDeChantier(get().vessel!, refusAQuai(get()), get().party, get().party, get().catalogue).refusReparationParLeGroupe).toEqual({ motif: 'pasAQuai' });
    get().reparerParLeGroupe();
    expect(get().pendingCascade).toBeNull();
  });

  it('coque pleine portant un Critique : le constructeur passe, le refus du groupe ne dit pas la coque intacte', () => {
    const d = devisDeChantier(navire({ wounds: { current: B, max: B }, criticals: [CRITIQUE_SUBI] }), null, [reparateur({ [CONSTRUCTEUR]: 10 }, 10)], [withBourseMoney(reparateur({}, 0), toMoney({ gold: 1000 }), idsDeTest)], catalogueDuBanc());
    expect(d.refusReparation).toBeNull();
    expect(d.refusReparationParLeGroupe).toEqual({ motif: 'aucuneBlessureARestaurer' });
  });

  it('le constructeur répare un Critique en ses heures et à ses matériaux, et laisse ce qui se remplace (MDG 70 l.41, l.110 ; MDG 80 l.43)', () => {
    const cat = catalogueDuBanc();
    const emporte = garanti(rangeesDeCritiqueDeCoque(cat).find(({ rangee }) => aRemplacer(rangee.id, cat)), 'remplacer', 'Critique qui se remplace').rangee.id;
    const long = garanti(rangeesDeCritiqueDeCoque(cat).find(({ rangee }) => !aRemplacer(rangee.id, cat) && heuresDeReparation(rangee.id, cat) > 1), 'long', 'Critique de plusieurs heures').rangee.id;
    const { getState: get } = bancDe([withBourseMoney(reparateur({}, 0), toMoney({ gold: 1000 }), idsDeTest)], navire({ wounds: { current: B, max: B }, criticals: [long, emporte] }));
    const devis = devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue);
    expect([devis.critiques, devis.reparationGold]).toEqual([[long], prixDesCritiquesAuChantier(1, COGUE.ship!.longueurM, cat)]);
    const [avant, bourse] = [get().gameTime, toBrass(partyMoneyTotal(get))];
    get().reparerLeNavire();
    expect(get().vessel!.criticals).toEqual([emporte]);
    expect(get().gameTime - avant).toBe(60 * heuresDeReparation(long, cat));
    expect(bourse - toBrass(partyMoneyTotal(get))).toBe(toBrass(toMoney({ gold: devis.reparationGold })));
    expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparation).toEqual({ motif: 'hullIntact' });
  });

  it('sans pièces détachées, ni en cale ni sur les héros : refus nommé, aucun jet', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 0)], { ...ENDOMMAGE, cargo: [lot(PIECES, 1)] });
    expect(refus(get)).toEqual({ motif: 'sansPiecesDetachees', enc: piecesDeLaReparation(1, 1, get().catalogue) });
    get().reparerParLeGroupe();
    expect(get().pendingCascade).toBeNull();
  });

  it('deux envois avant résolution : deux Tests à des ids distincts, joués l’un après l’autre', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], navire({ wounds: { current: B - 20, max: B } }));
    get().reparerParLeGroupe();
    get().reparerParLeGroupe();
    const ids = get().pendingCascade!.participants.map((s) => s.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    imposerLesD100(1, 60, 30, 1, 40, 20);
    const issue = ['mer-reparation-du-groupe', 'mer-reparation-du-groupe-blessures', 'mer-reparation-du-groupe-duree'];
    expect(draineCascade(get, 10)).toEqual([...issue, ...issue]);
    expect(get().vessel!.wounds!.current).toBe(B - 20 + 6 + 4);
  });

  it('réussite : +1d10 Blessures persistées, Critiques intacts, marqueur levé, 1d10 h, 2 Enc par tranche de 5', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)]);
    const avant = get().gameTime;
    jouer(get, 1, 6, 3);
    expect(get().vessel!.wounds).toEqual({ current: B - 2, max: B });
    expect(get().vessel!.criticals).toEqual([CRITIQUE_SUBI]);
    expect(reparationTemporaireTient(get().vessel!)).toBe(false);
    expect(get().gameTime - avant).toBe(3 * 60);
    expect(piecesDe(get), '6 Blessures = 2 tranches = 4 Enc').toBe(10 - 4);
  });

  it('coque pleine sous le seul marqueur temporaire : la réussite lève « Réparation temporaire » (−1), sans dé de Blessures ni pièce dépensée (MDG 69 l.15)', () => {
    const banc = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 0)], navire({ wounds: { current: B, max: B }, conditions: [{ id: 'reparation-temporaire', value: 1 }] }));
    const { getState: get } = banc;
    const journal = capterLesEntrees(banc);
    expect(refus(get)).toBeNull();
    get().reparerParLeGroupe();
    const cle = { dataset: 'voyage', kind: 'mer-reparation-du-groupe-permanente' } as const;
    expect(etape(get).stake).toHaveProperty('key', cle);
    expect(texteDeLEnjeu(cle, get().catalogue)?.texte).toBeTruthy();
    imposerLesD100(1, 30);
    expect(draineCascade(get, 10)).toEqual(['mer-reparation-du-groupe', 'mer-reparation-du-groupe-duree']);
    // C17 (#7079) — MUTATION : rétablir la ligne des heures (`voyageEnMer/`, applier `mer-reparation-du-groupe-duree`).
    expect(journal, 'le marqueur levé, rien d’autre : les heures sont au dé de leur étape').toEqual([{
      sorte: 'fait', nom: nomDe(garanti(voyageShip(get), 'navire-1', 'navire').hull), source: { libelle: t('sv.reparationDuGroupe') },
      fait: { genre: 'etat', cible: get().vessel!.uid, camp: 'groupe', id: 'reparation-temporaire', valeur: -1, tous: true },
    }]);
    expect(reparationTemporaireTient(get().vessel!)).toBe(false);
    expect(get().vessel!.wounds).toEqual({ current: B, max: B });
  });

  it('réussite plafonnée par les Blessures manquantes', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], navire({ wounds: { current: B - 3, max: B } }));
    jouer(get, 1, 9, 1);
    expect(get().vessel!.wounds).toEqual({ current: B, max: B });
    expect(piecesDe(get)).toBe(10 - 2);
  });

  it('coque lissée : +50 % de pièces (MDG 56 l.99), Lissage conservé', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], navire({ wounds: { current: B - 8, max: B }, upgrades: [{ id: 'lissage' } as never] }));
    expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).facteur).toBe(1.5);
    jouer(get, 1, 6, 3);
    expect(get().vessel!.wounds!.current).toBe(B - 2);
    expect(piecesDe(get), '2 tranches × 2 Enc × 1,5 = 6 Enc').toBe(10 - 6);
    expect(get().vessel!.upgrades?.map((u) => u.id)).toEqual(['lissage']);
  });

  it('plafond du stock : 2 Enc ne paient qu’une tranche de 5 Blessures', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 2)]);
    jouer(get, 1, 8, 2);
    expect(get().vessel!.wounds!.current).toBe(B - 8 + 5);
    expect(piecesDe(get)).toBe(0);
  });

  it('pièces en cale seule (MDG 81 l.110) : le geste passe et la cale paie', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 0)], { ...ENDOMMAGE, cargo: [lot(PIECES, 20)] });
    expect(refus(get)).toBeNull();
    jouer(get, 1, 6, 3);
    expect(get().vessel!.wounds!.current).toBe(B - 2);
    expect(enCale(get), '6 Blessures = 4 Enc').toBe(20 - 4);
  });

  it('pièces en cale et sur les héros : la cale d’abord, puis les héros', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], { ...ENDOMMAGE, cargo: [lot(PIECES, 2), lot('bois-mer', 5)] });
    jouer(get, 1, 6, 3);
    expect(get().vessel!.wounds!.current).toBe(B - 2);
    expect(enCale(get)).toBe(0);
    expect(get().vessel!.cargo!.map((l) => l.cargoId), 'les autres marchandises restent').toEqual(['bois-mer']);
    expect(piecesDe(get)).toBe(10 - 2);
  });

  it('pièces portées par un autre héros que le réparateur : elles paient, prises sur lui', () => {
    const party = [reparateur({ [CONSTRUCTEUR]: 5 }, 0, 0), reparateur({ [CHARPENTIER]: 15 }, 3, 1)];
    const { getState: get } = bancDe(party);
    expect(refus(get)).toBeNull();
    jouer(get, 1, 6, 2);
    expect(get().vessel!.wounds!.current, '3 Enc paient une tranche de 5').toBe(B - 8 + 5);
    expect(get().party.map((h) => encDeLaCapacite([h], 'shipParts'))).toEqual([0, 1]);
  });

  it('cale vide, pièces portées : le journal dit le fait de possession du porteur, puis les Blessures rendues à la coque (MDG 80 l.43)', () => {
    const banc = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 2)], navire({ wounds: { current: B - 3, max: B } }));
    const piece = garanti(banc.getState().party[0].items?.find((i) => i.trappingId === PIECES), PIECES, 'pièce portée');
    const journal = capterLesEntrees(banc);
    jouer(banc.getState, 1, 3, 1);
    const porteur = banc.getState().party[0];
    const i = journal.findIndex((e) => e.sorte === 'fait');
    expect(journal.slice(i, i + 2)).toEqual([
      entreeDeFait(porteur, faitDePossession(porteur, objetPossede(piece), -2), { libelle: t('sv.reparationDuGroupeBlessures') }),
      expect.objectContaining({ sorte: 'fait', source: { libelle: t('sv.reparationDuGroupeBlessures') }, fait: expect.objectContaining({ genre: 'blessures', camp: 'groupe', valeur: 3 }) }),
    ]);
  });

  it('le navire appareille pendant la cascade : l’issue n’écrit rien hors quai', () => {
    const mer = {
      id: 'm', label: 'Mer',
      places: [{ id: 'A', label: 'Port', pos: { x: 0, y: 0 }, scene: { id: 'port' } }, { id: 'B', label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } }],
      routes: [{ id: 'r1', a: { id: 'A' }, b: { id: 'B' }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
    } as EtatDeJeu['worldMap'];
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)], ENDOMMAGE, { worldMap: mer });
    get().reparerParLeGroupe();
    get().partirEnVoyage('r1', 'mer');
    expect(get().vessel!.escale).toBeUndefined();
    imposerLesD100(1, 60, 30);
    expect(avanceEtapeCascade(get)).toBe('mer-reparation-du-groupe');
    expect(get().pendingCascade?.participants.filter((s) => s.kind.startsWith('mer-reparation-du-groupe-')) ?? [], 'aucun dé d’issue hors quai').toEqual([]);
    expect(get().vessel!.wounds).toEqual({ current: B - 8, max: B });
    expect(reparationTemporaireTient(get().vessel!)).toBe(true);
    expect(piecesDe(get)).toBe(10);
  });

  it('échec : 1d10 heures (maison), coque, marqueur et pièces intacts', () => {
    const { getState: get } = bancDe([reparateur({ [CONSTRUCTEUR]: 10 }, 10)]);
    const avant = get().gameTime;
    jouer(get, 100, 4);
    expect(get().vessel!.wounds).toEqual({ current: B - 8, max: B });
    expect(reparationTemporaireTient(get().vessel!)).toBe(true);
    expect(get().gameTime - avant).toBe(4 * 60);
    expect(piecesDe(get)).toBe(10);
  });
});

describe('ce qu’une Amélioration change au navire (MDG 56 l.43, l.89)', () => {
  const source = { book: 'livre-de-coque', page: 1 };
  const pose = { install: { installation: { bands: [{ maxLengthM: null, value: 5 }] } } };
  const amelioration = (id: string, champs: object) => ({ id, type: 'naval-traits', label: id, kind: 'amelioration', desc: 'Fixture.', source, ...champs });
  const CAT = catalogueAvec({ 'naval-traits.json': [
    amelioration('figure-de-test', { moral: 1, ...pose }),
    amelioration('fer-de-test', { rouille: true, passive: [{ op: 'ap', localisation: 'corps', amount: 2 }], ...pose }),
  ] } as never);
  const aLEscale = (vessel: CampaignVessel) =>
    ouvrirLeBanc({ graine: 2, catalogue: CAT, cadence: 'manuel', etat: etatAQuai(vessel, { gold: 900, silver: 0, brass: 0 }, 'local', {}) });
  const moral = (b: Banc) => moralDe(b.getState().vessel).score;

  it('sa pose ajoute son Moral une seule fois', () => {
    const banc = aLEscale(navire());
    const avant = moral(banc);
    banc.actions.installerLAmelioration('figure-de-test', 1);
    draineCascade(banc.getState);
    expect(moral(banc)).toBe(avant + 1);
    banc.actions.installerLAmelioration('figure-de-test', 1);
    draineCascade(banc.getState);
    expect(moral(banc)).toBe(avant + 1);
  });

  it('le Blindage du navire compte sur sa coque, se perd quand elle est Salie, et le carénage le rend', () => {
    const pa = (b: Banc) => garanti(voyageShip(b.getState), 'navire-1', 'navire').hull.armour.corps;
    const upgrades = [{ id: 'fer-de-test' }];
    expect(pa(aLEscale(navire({ upgrades })))).toBe(2);
    const sale = aLEscale(navire({ upgrades, fouling: { niveau: 1, lastTestDay: 0 } }));
    expect(pa(sale)).toBe(0);
    sale.actions.carenerLeNavire();
    draineCascade(sale.getState);
    expect(pa(sale)).toBe(2);
  });
});
