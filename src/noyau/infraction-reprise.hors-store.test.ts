/** Le Test de Conscience au milieu d'une séquence : l'Action perdue, le geste averti. LDB 41 l.76 ; LDB 40 l.25-31 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, SANS_DEROUTE } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castCommitZone } from './combat/lancement';
import { crochetDePoussee } from './combat/poussee';
import { applyCast } from './combat/resolutionDuSort';
import { armerLaSuite, runEnemyAI } from './combat/tourDeLIA';
import { jouerLApresCoup } from './combat/apresLeCoup';
import { drainerLesGratuites } from './combat/attaque';
import { poursuivreLesFrappes } from './combat/gratuites';
import { applyOups } from './combat/oups';
import { castZoneSpell } from './combat/incantation';
import { tirerLaBordeeDeLIA } from './combat/navireIA';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { actionDePlusOfferte, actionPrise } from './endTurnGuard';
import { faitsDuSort } from './infraction';
import type { CascadeStep } from './pendings/cascade';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { choixDuLancement } from '../engine/spellRange';
import { catalogueDesVents, DOMAINE_A, SORT_A } from '../engine/ventsDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { cleDuConsentement } from '../engine/actesReconnus';
import { fermerLesGestes, infractionsDuGeste } from '../engine/magic';
import { focaliserJusquA } from './sortDeTest.testkit';
import { nomDe } from '../engine/nom';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';
import {
  ARC,
  arme,
  AVERTI,
  banc,
  bataille,
  camps,
  CARS,
  CAS,
  CAT,
  champ,
  cible,
  combattant,
  combien,
  DE_LA_MACHINE,
  enFile,
  g,
  glacis,
  jetsDeConscience,
  kinds,
  loin,
  mener,
  poserLeBanc,
  refus,
  reste,
  rouvrirSous,
  SUITE,
  talent,
  type Tenu,
  tenuPar,
  terme,
  TOUCHE,
  VIDE,
  vif,
} from './infraction.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBanc();

describe('l’Action perdue et le geste averti reprennent le Test de Conscience à sa place (LDB 41 l.76 ; LDB 40 l.25-31)', () => {
  describe('l’Action qu’un Test raté coûte ne revient pas avant le tour suivant (LDB 41 l.76)', () => {
    /** Remet `h` à son tour, son Action libre. */
    const aSonTour = () => banc.setState({ battle: { ...g().battle!, turn: 0, acted: false } });
    /** L'Action de `h` : celle du tour en cours, celle de son prochain tour. */
    const action = () => [g().battle!.acted, vif().loseNextAction?.cause];
    /** L'Action de `h` après son Test au dé `de`, à son tour : perdue, ou rendue par la suite du coup. */
    const attendue = (protege: boolean, de: number) => [protege && de === 95, undefined];
    /** Passe les tours jusqu'au suivant de rang `rang` ; l'Action y est-elle prise dès l'ouverture ? */
    function auTourSuivant(rang = 0): boolean {
      for (let i = 0; i < 12 && (i === 0 || g().battle!.turn !== rang); i++) {
        if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
        else advanceTurn(banc.getState, banc.setState);
      }
      expect(g().battle!.turn).toBe(rang);
      return g().battle!.acted;
    }

    it.each([['à son tour, celle de ce tour', 0, [true, undefined], [false, false]], ['hors de son tour, celle du suivant', 1, [false, 'perdue'], [true, false]]] as const)('%s', (_nom, turn, aussitot, ensuite) => {
      const n = cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never });
      champ(false, 95, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, n);
      engage(vif(), vif('nain'));
      banc.setState({ battle: { ...g().battle!, turn, acted: false } });
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([terme(95, { choixDeclenche: 'avantage' }), action()]).toEqual([1, aussitot]);
      vif('nain').loseNextAction = vif('nain').loseNextMovement = undefined;
      expect([auTourSuivant(), auTourSuivant()]).toEqual(ensuite);
    });

    it.each([[95, [true, false, true]], [5, [false, true, false]]] as const)('aucune Action de plus après l’échec : dé %s (ADE II 21 l.236)', (de, attendu) => {
      const salee = { ...qualiteDeFixture('salee-fx', {}), subType: 'arme', passive: [{ op: 'actionSupplementaire', round: 1 }] };
      rouvrirSous(catalogueAvec({ 'qualities.json': [salee] } as never, { regles: SANS_DEROUTE }));
      const lame = { uid: 'epee', label: 'Épée', kind: 'melee', subType: 'base', hands: 1, enc: 1, damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'salee-fx' }] };
      champ(false, de, { weapons: [], items: [lame], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's' } as never, cible(false, true));
      recomputeLoadout(vif(), g().catalogue);
      engage(vif(), vif('nain'));
      aSonTour();
      g().cliquerLeCombattant('nain', { confirm: true });
      mener({}, de, () => !!attaqueEnCours(g()));
      const apresLeTest = g().battle!.acted;
      if (attaqueEnCours(g())) g().jetAnnuler('cascade');
      banc.setState({ battle: { ...g().battle!, acted: true } });
      const offerte = actionDePlusOfferte(vif(), g().battle!, g().catalogue);
      g().prendreLActionDePlus();
      expect([apresLeTest, offerte, g().battle!.acted]).toEqual(attendu);
    });

    it('une arme à Salve encore chargée ne la rend pas (AA 79 l.36)', () => {
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      champ(false, 95, { weapons: [arme('epee'), batterie], talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never }), cible(false, false, { id: 'humain', pos: { x: 8, y: 6 } }));
      const tirer = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('humain'), vif().weapons[1], { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); return g().battle!.acted; };
      engage(vif(), vif('nain'));
      aSonTour();
      const avant = tirer();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([avant, terme(95, { choixDeclenche: 'avantage' }), tirer()]).toEqual([false, 1, true]);
    });

    describe('l’Action prise rompt la Focalisation, la seule perte non (VDM 10 l.139)', () => {
      const AU_CONTACT = { conditions: [{ id: 'surpris', value: 1 }] as never };
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      const frapper = (id: string, suite: object) => applyAttackResult(banc.getState, banc.setState, vif(), vif(id), vif().weapons[0], TOUCHE, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, ...suite } });
      const gratuite = (suite: object) => { frapper('nain', { ...suite, gratuitesALaTouche: true }); return terme(95, { choixDeclenche: 'avantage' }); };
      const balayer = (prevActed: boolean) => {
        applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], { ...TOUCHE, cleave: true } as never, { suite: { passe: PASSE, restitution: { prevActed }, enchainement: { mode: 'balayage', wasChain: false } } });
        g().frapperEnBalayage('nain');
        const tests = terme(95);
        g().fenetreFermer('frappeMortelle');
        return tests;
      };
      const salve = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), batterie, { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); };

      it.each<[string, () => number, number]>([
        ['rien de fait, puis une gratuite ratée : elle tient', () => gratuite({ restitution: { prevActed: false } }), 0],
        ['une attaque, puis sa gratuite ratée : rompue', () => gratuite({}), 1],
        ['une attaque, sa gratuite ratée, puis un tir à Salve : rompue', () => { const tests = gratuite({}); salve(); return tests; }, 1],
        ['un Test de Focalisation, puis une gratuite ratée : elle tient', () => { focaliserJusquA(g, 'h', SORT_A.id, 3); return gratuite({ restitution: { prevActed: true } }); }, 0],
        ['l’échec au milieu d’une chaîne gratuite : elle tient', () => balayer(false), 0],
        ['une attaque, puis l’échec au milieu d’une chaîne gratuite : rompue', () => { frapper('touche', {}); return balayer(true); }, 1],
      ])('%s', (_nom, jouer, interruptions) => {
        rouvrirSous(catalogueDesVents(catalogueAvec({} as never, { regles: SANS_DEROUTE }), { 'magie-vdm-incantation': true }));
        champ(false, 95, {
          talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3), spells: [SORT_A.id], focus: { spell: SORT_A.id, dr: 2 }, weapons: [arme('epee'), batterie],
          skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 }] as never,
        }, cible(false, true, AU_CONTACT), combattant({ id: 'touche', camp: 'ennemis', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) }));
        for (const id of ['nain', 'touche']) engage(vif(), vif(id));
        aSonTour();
        expect([jouer(), g().battle!.acted, !!vif().focus]).toEqual([1, true, true]);
        advanceTurn(banc.getState, banc.setState);
        expect((g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'testDeclenche' && e.actorId === 'h')).toHaveLength(interruptions);
      });
    });

    describe('le servant d’une pièce, sans tour propre (MDG 72 l.32, l.48)', () => {
      const canon = { side: 'tribord', item: { uid: 'canon', label: 'Canon moyen', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [{ id: 'recharge', value: 6 }] }, crewIds: ['h'] };
      const bordee = () => tirerLaBordeeDeLIA(banc.getState, banc.setState, vif('ship'), vif('ship'), 'nain');
      beforeEach(() => {
        const navire = combattant({ id: 'ship', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['h'], postes: [canon], pos: { x: 5, y: 5 }, weapons: [], wounds: blessuresDeBase(900) } as never);
        bataille(navire, tenuPar('sigmar', 'garde', { camp: 'neutre', pos: { x: 5, y: 5 }, shipRole: 'artilleur', skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }] }), cible(false, true, { pos: { x: 9, y: 5 }, weapons: [], movement: 0, wounds: blessuresDeBase(900) }), combattant({ id: 'pj', pos: { x: 1, y: 30 } }));
        banc.setState({ facing: { ship: 'N' }, battle: { ...g().battle!, order: ['ship', 'nain', 'pj'], baseOrder: ['ship', 'nain', 'pj'], turn: 0 } });
        deDeCombat(95);
      });

      it('l’échec coûte son Action du Round sur sa coque, rien de plus', () => {
        expect([bordee(), g().battle!.crewActed, vif().loseNextAction, g().battle!.acted, jetsDeConscience(), refus()]).toEqual([false, { ship: ['h'] }, undefined, false, 1, []]);
      });

      it('le geste refusé se lit au journal, sans nouveau Test, et rien à l’écran (LDB 41 l.76)', () => {
        bordee();
        expect([bordee(), jetsDeConscience(), g().refus ?? null, refus()]).toEqual([false, 1, null, [{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' }, jusqua: 'tour' }]]);
      });

      it('le dieu du servant prêtre retient la bordée ordonnée : le refus se lit au journal, sans Test (LDB 40 l.25-31)', () => {
        const { talents, activeEffects } = tenuPar('sigmar', 'pretre');
        Object.assign(vif(), { talents, activeEffects });
        expect([bordee(), jetsDeConscience(), g().refus ?? null, refus()]).toEqual([false, 0, null, [{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' } }]]);
      });

      it('le refus tombe à la fin du tour de sa coque : au Round suivant, un nouveau Test décide', () => {
        bordee();
        expect(vif().infractionsConsenties).toHaveLength(1);
        advanceTurn(banc.getState, banc.setState);
        expect([g().battle!.order[g().battle!.turn], vif().infractionsConsenties ?? []]).toEqual(['nain', []]);
        auTourSuivant();
        deDeCombat(5);
        expect([g().battle!.round, bordee(), jetsDeConscience(), refus()]).toEqual([2, true, 2, []]);
      });
    });

    it.each([['en tête du Round', ['h', 'nain', 'allie']], ['dans le Round', ['allie', 'h', 'nain']]] as const)('le refus tombe à la fin du tour sauté d’un combattant hors de combat, %s', (_nom, ordre) => {
      champ(false, 95, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never }), combattant({ id: 'allie', pos: { x: 30, y: 30 } }));
      const rang = ordre.indexOf('nain');
      banc.setState({ battle: { ...g().battle!, order: [...ordre], baseOrder: [...ordre], turn: rang } });
      engage(vif(), vif('nain'));
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      terme(95, { choixDeclenche: 'avantage' });
      const pendant = vif().infractionsConsenties?.length;
      vif('nain').loseNextAction = undefined;
      poserLEtat(vif(), 'inconscient', 1, g().catalogue, { auteur: null });
      auTourSuivant(rang);
      expect([pendant, g().battle!.round, vif().infractionsConsenties ?? []]).toEqual([1, 2, []]);
    });

    describe('l’Action de plus, et la Focalisation que les Actions du tour rompent (VDM 10 l.139 ; ADE II 21 l.236)', () => {
      const lame = { uid: 'epee', label: 'Épée', kind: 'melee', subType: 'base', hands: 1, enc: 1, damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'de-sel-et-de-saumure' }] };
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      const offerte = () => actionDePlusOfferte(vif(), g().battle!, g().catalogue);
      /** `h`, une réserve de Focalisation en cours, à qui l'épée offre une Action de plus ; le tour est au nain. */
      beforeEach(() => {
        rouvrirSous(catalogueDesVents(catalogueAvec({} as never, { regles: SANS_DEROUTE }), { 'magie-vdm-incantation': true }));
        const h = combattant({ id: 'h', pos: { x: 2, y: 2 }, weapons: [], items: [lame], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's', spells: [SORT_A.id], focus: { spell: SORT_A.id, dr: 2 }, skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 }] } as never);
        recomputeLoadout(h, g().catalogue);
        bataille(cible(false, true), h);
        engage(vif(), vif('nain'));
      });
      const attaquer = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); };
      const focaliser = () => { focaliserJusquA(g, 'h', SORT_A.id, (vif().focus?.dr ?? 0) + 1); };
      const dePlus = () => { expect(offerte()).toBe(true); g().prendreLActionDePlus(); };
      /** L'Interruption que coûte la fin du tour de `h`. */
      const interruptions = () => { advanceTurn(banc.getState, banc.setState); return (g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'testDeclenche' && e.actorId === 'h').length; };

      it.each<[string, (() => void)[], number]>([
        ['attaquer, l’Action de plus laissée', [attaquer], 1],
        ['attaquer, l’Action de plus prise et non dépensée', [attaquer, dePlus], 1],
        ['attaquer, puis focaliser', [attaquer, dePlus, focaliser], 1],
        ['focaliser, puis attaquer', [focaliser, dePlus, attaquer], 1],
        ['focaliser, l’Action de plus prise et non dépensée', [focaliser, dePlus], 0],
        ['focaliser deux fois', [focaliser, dePlus, focaliser], 0],
        ['attaquer sans réserve, puis commencer à focaliser', [() => { vif().focus = undefined; }, attaquer, dePlus, focaliser], 0],
      ])('%s : interruptions', (_nom, gestes, attendu) => {
        advanceTurn(banc.getState, banc.setState);
        for (const geste of gestes) geste();
        expect([!!vif().focus, interruptions()]).toEqual([true, attendu]);
      });

      describe('perdue hors de son tour, une seule : celle de plus reste offerte (LDB 14 l.28)', () => {
        /** `h` ouvre son tour après un Oups qui lui a coûté sa prochaine Action. */
        beforeEach(() => {
          applyOups(banc.getState, banc.setState, vif(), vif().weapons[0], { tableau: 'oups', jetDuTest: 99 } as never, new Map([['tirage', 75]]));
          expect(vif().loseNextAction?.cause).toBe('perdue');
          advanceTurn(banc.getState, banc.setState);
        });

        it('prise, elle se joue ; il n’y en a pas d’autre', () => {
          const ouverture = [g().battle!.acted, offerte()];
          g().prendreLActionDePlus();
          const prise = [g().battle!.acted, offerte()];
          banc.setState({ battle: { ...g().battle!, acted: true } });
          expect([ouverture, prise, offerte()]).toEqual([[true, true], [false, false], false]);
        });

        it('un tir à Salve ne rend pas l’Action perdue (AA 79 l.36)', () => {
          applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), batterie, { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
          expect(g().battle!.acted).toBe(true);
        });

        it.each<[string, (() => void)[], number]>([['laissée, la Focalisation tient', [], 0], ['prise pour focaliser, elle tient', [dePlus, focaliser], 0], ['prise pour attaquer, elle rompt', [dePlus, attaquer], 1]])('%s', (_nom, gestes, attendu) => {
          for (const geste of gestes) geste();
          expect([!!vif().focus, interruptions()]).toEqual([true, attendu]);
        });
      });
    });

    it.each(CAS)('l’attaque gratuite de talent : %o', ({ ia, protege, de }) => {
      champ(ia, de, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(ia, protege, { conditions: [{ id: 'surpris', value: 1 }] as never }), loin());
      engage(vif(), vif('nain'));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([terme(de, { choixDeclenche: 'avantage' }), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('la volée : %o', ({ ia, protege, de }) => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { count: { n: 1, sides: 10 }, radiusM: 1.5 } } }] } as never;
      rouvrirSous(catalogueAvec(livre, { regles: SANS_DEROUTE }));
      champ(ia, de, { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }, cible(ia, protege, { pos: { x: 6, y: 2 } }), loin());
      aSonTour();
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
      expect([terme(de), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(DE_LA_MACHINE)('la 2ᵉ frappe des deux armes : %o', ({ ia, protege, de }) => {
      const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
      champ(ia, de, { weapons: lames, talents: [talent('maniement-de-deux-armes')] as never }, cible(ia, protege));
      engage(vif(), vif('nain'));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o' } } });
      expect([terme(de), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('l’arme que le coup fait lâcher : %o', ({ ia, protege, de }) => {
      const lame = { ...itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!, uid: 'lame' };
      const n = cible(ia, false, { weapons: [], items: [lame], loadouts: [{ id: 'n', main: 'lame' }], activeLoadoutId: 'n' } as never);
      const h = tenuPar(protege ? 'shallya' : 'sigmar', 'garde', { camp: camps(ia).h, weapons: [], items: [], loadouts: [{ id: 'h' }], activeLoadoutId: 'h', advantage: elanFixe(3), talents: [talent('desarmer')] } as never);
      for (const c of [h, n]) recomputeLoadout(c, CAT);
      engage(h, n);
      bataille(h, n, loin());
      deDeCombat(de);
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: unarmedWeapon(), res: { ...TOUCHE, suiteDuMode: 'desarmement' }, depuis: 'reaction', suite: SUITE });
      expect([terme(de, { saisieEnLAir: 'saisir' }), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('le balayage d’une gratuite : %o', ({ ia, protege, de }) => {
      const n = cible(ia, protege);
      const touche = combattant({ id: 'touche', camp: camps(ia).autre, pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      champ(ia, de, {}, n, touche);
      for (const c of ['nain', 'touche']) engage(vif(), vif(c));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], { ...TOUCHE, cleave: true } as never, { suite: { ...SUITE, enchainement: { mode: 'balayage', wasChain: false } } });
      if (!ia) {
        expect([g().pendingCleave?.restitution, actionPrise(g().battle!, g().pendingCleave)]).toEqual([{ prevActed: false }, false]);
        g().frapperEnBalayage('nain');
      }
      const tests = terme(de);
      expect(actionPrise(g().battle!, g().pendingCleave), 'la console, chaîne ouverte ou fermée').toBe(protege && de === 95);
      if (g().pendingCleave) g().fenetreFermer('frappeMortelle');
      expect([tests, action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });
  });

  it.each(DE_LA_MACHINE)('l’attaque déclarée, la main ensanglantée : le tour s’achève : %o', ({ protege, de }) => {
    const [h, n] = [tenuPar('sigmar', 'garde', { camp: 'ennemis', handGates: [{ main: 'main', tantQue: 'hemorragique' }], conditions: [{ id: 'hemorragique', value: 1 }] } as never), cible(true, protege)];
    engage(h, n);
    bataille(h, n);
    glacis();
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    for (let i = 0; i < 5 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!defenseEnCours(s) || !!s.pendingCascade || s.battle?.turn !== 0); terme(de); }
    expect([g().battle!.turn, reste()]).toEqual([1, VIDE]);
  });

  describe('le geste du joueur, averti avant tout dé et tout coût (LDB 40 l.25-31)', () => {
    const autre = (p: Partial<Combatant> = {}) => combattant({ id: 'autre', camp: 'ennemis', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90), ...p });
    const lames = (id: string) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id });
    /** Ce que le geste coûte ou fait. */
    const etat = () => {
      const { acted, movementUsed, loadoutSwapped, log } = g().battle!;
      const { advantage, fortune, freeAttacksThisTurn, freeAttacksThisRound, sinPoints, activeLoadoutId } = vif();
      return structuredClone({ acted, movementUsed, loadoutSwapped, jets: log.filter(({ entree }) => entree.sorte === 'jet').length, advantage, fortune, freeAttacksThisTurn, freeAttacksThisRound, sinPoints, activeLoadoutId, nain: g().battle!.combatants.find((c) => c.id === 'nain')?.wounds.current });
    };
    const contre = (h: Partial<Combatant>, n: Combatant = cible(false, true)) => (tenu: Tenu) => {
      const p = tenuPar('sigmar', tenu, h);
      if (n.pos!.x === 3) engage(p, n);
      bataille(p, n, loin());
    };
    const POUSSEE = 'poussee';
    const GESTES = [
      { nom: 'la manœuvre sans Test (TOS 29 l.33)', geste: () => g().cliquerLeCombattant('nain', { confirm: true }), fait: () => vif('nain').wounds.current < 90,
        poser: (tenu: Tenu) => { contre({ traits: ['lame-cachee-de-khaine', 'sang-verse-pour-khaine'].map((id) => ({ id })), fortune: 2, advantage: elanFixe(2) } as never)(tenu); g().armerLAttaque('lame-cachee-de-khaine'); } },
      { nom: 'l’attaque de zone (LDB 85 l.170)', geste: () => g().lancerLAttaqueDeZone('hurlement-fantomatique'), fait: () => vif('nain').wounds.current < 90,
        poser: contre({ traits: [{ id: 'hurlement-fantomatique' }], advantage: elanFixe(3) } as never) },
      { nom: 'le survol (SWC 06 l.83)', geste: () => g().lancerLAttaqueDeZone('pluie-de-braises'), fait: () => !!vif('nain').conditions.length,
        poser: (tenu: Tenu) => { contre({ traits: [{ id: 'sillage-de-feu' }, { id: 'vol', value: 40 }] } as never, cible(false, true, { pos: { x: 4, y: 2 }, characteristics: { ...CARS, agilite: 10 } }))(tenu); glacis(); for (let i = 0; i < 2; i++) g().cliquerLaCase({ x: 6, y: 2 }); expect(g().battle!.trajetDuTour?.length).toBeGreaterThan(0); } },
      { nom: 'la prise d’une panoplie (LDB 31 l.39)', geste: () => g().prendreLaPanoplie('h', 'lame'), fait: () => vif().activeLoadoutId === 'lame',
        poser: (tenu: Tenu) => {
          const h = tenuPar('shallya', tenu, { items: [lames('baton-de-combat'), lames('arme-simple')], loadouts: [{ id: 'baton', main: 'baton-de-combat' }, { id: 'lame', main: 'arme-simple' }], activeLoadoutId: 'baton' } as never);
          recomputeLoadout(h, CAT);
          bataille(h, loin());
        } },
      { nom: 'le Sort de zone autour du lanceur (LDB 47 l.28)', geste: () => g().incanterLeSort('h', POUSSEE), fait: () => vif('nain').conditions.length > 0, poser: autourDe(POUSSEE) },
      { nom: 'l’Action de la monture que dirige le cavalier (AA 67 l.13)', geste: () => g().dirigerLaMonture('nain'), fait: () => vif('nain').wounds.current < 90,
        poser: (tenu: Tenu) => enSelle(tenuPar('sigmar', tenu, { mountId: 'monture' })) },
    ];
    /** `h` connaît `sort`, une protégée dans la zone ancrée sur lui. */
    function autourDe(sort: string) {
      return (tenu: Tenu): void => {
        rouvrirSous(FACILE);
        contre(mage(sort), cible(false, true, { pos: { x: 13, y: 12 } }))(tenu);
      };
    }
    /** Le cavalier `c` et sa monture de guerre Nerveuse, au contact d'une protégée et d'un autre. */
    function enSelle(c: Combatant, ...presents: Combatant[]): void {
      const monture = combattant({ id: 'monture', camp: c.camp, pos: { ...c.pos! }, riderId: 'h', characteristics: { ...CARS, 'capacite-de-combat': 90 }, traits: [{ id: 'dresse-guerre' }, { id: 'nerveux' }] as never });
      bataille(c, monture, ...(presents.length ? presents : [cible(false, true)]), loin());
    }
    /** Mène à son terme ce que la porte a laissé partir ; rend les portes rouvertes. */
    const finir = (): string[] => {
      const vues = mener({ choixDeclenche: 'oui' });
      if (incantationEnCours(g())) { jeterLIncantation(g()); g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g())); g().jetValider('cascade'); vues.push(...mener({})); }
      return vues.map((e) => e.kind).filter((k) => k === 'infraction' || k === 'protection');
    };

    it.each(GESTES.map((o) => [o.nom, o] as const))('%s : renoncer ne coûte rien ; persister pèse une fois, l’acte accompli', (_nom, { poser, geste, fait }) => {
      poser('pretre');
      deDeCombat(20);
      const avant = etat();
      geste();
      expect([kinds(), etat()]).toEqual([['infraction'], avant]);
      expect([mener({ infraction: 'renoncer' }).length, etat(), reste(), fait()]).toEqual([1, avant, VIDE, false]);
      geste();
      avanceEtapeCascade(g, undefined, () => 'persister');
      banc.avancer(1);
      expect([finir(), fait(), vif().sinPoints, vif().infractionsConsenties?.length ?? 0, reste()]).toEqual([[], true, 2, 0, VIDE]);
    });

    it.each(GESTES.map((o) => [o.nom, o] as const))('%s : un seul Test de Conscience (LDB 41 l.76)', (_nom, { poser, geste, fait }) => {
      poser('garde');
      deDeCombat(20);
      geste();
      expect([finir(), fait(), vif().sinPoints ?? 0, reste()]).toEqual([['protection'], true, 0, VIDE]);
    });

    it.each<[Tenu, number, number, number]>([['pretre', 5, 2, 0], ['garde', 5, 0, 1]])('le balayage de la monture dirigée est l’acte du cavalier : jugé et payé une fois par victime (AA 67 l.13 ; LDB 85 l.362) ; %s', (tenu, de, peche, tests) => {
      enSelle(tenuPar('sigmar', tenu, { mountId: 'monture' }), autre({ pos: { x: 3, y: 2 }, wounds: blessuresDeBase(1) }), cible(false, true, { pos: { x: 3, y: 3 } }));
      vif('monture').size = 'grande';
      deDeCombat(20);
      g().dirigerLaMonture('autre');
      expect([finir(), g().pendingCleave?.attackerId]).toEqual([[], 'monture']);
      g().frapperEnBalayage('nain');
      const vues = mener({ infraction: 'persister' }, de);
      const portes = vues.map((e) => e.kind).filter((k) => k === 'infraction' || k === 'protection');
      expect([portes, vif('nain').wounds.current < 90, vif().sinPoints ?? 0]).toEqual([tests ? ['protection'] : ['infraction'], true, peche]);
    });

    it.each([[true, 'autre'], [false, undefined]])('la machine ne fait pas attaquer une protégée par la monture de son prêtre (AA 67 l.15) ; un autre au contact : %s', (avec, vise) => {
      enSelle(tenuPar('sigmar', 'pretre', { camp: 'ennemis', mountId: 'monture', talents: [talent('cavalier-emerite')] as never, skills: [{ id: 'chevaucher', spec: 'cheval', characteristic: 'agilite', advances: 30 }] as never }),
        cible(true, true), ...(avec ? [autre({ camp: 'groupe' })] : []));
      deDeCombat(20);
      drainerLesGratuites(banc.getState, vif());
      expect([defenseEnCours(g())?.defenderId ?? (vif('autre')?.wounds.current < 90 ? 'autre' : undefined), vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([vise, 90, 0]);
    });

    it('la machine ne balaie pas non plus une protégée de la monture dirigée (AA 67 l.13 ; LDB 85 l.362)', () => {
      enSelle(tenuPar('sigmar', 'pretre', { camp: 'ennemis', mountId: 'monture', talents: [talent('cavalier-emerite')] as never, skills: [{ id: 'chevaucher', spec: 'cheval', characteristic: 'agilite', advances: 30 }] as never }),
        autre({ camp: 'groupe', pos: { x: 3, y: 2 }, wounds: blessuresDeBase(1), conditions: [{ id: 'surpris', value: 1 }] as never }), cible(true, true, { pos: { x: 3, y: 3 }, conditions: [{ id: 'surpris', value: 1 }] as never }));
      vif('monture').size = 'grande';
      deDeCombat(20);
      drainerLesGratuites(banc.getState, vif());
      terme(95);
      expect([vif('autre').wounds.current, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([0, 90, 0]);
    });

    describe('renoncer mène toujours à une sortie, sans pécher', () => {
      /** `h` a jeté `sort` ; `ensuite` règle ce que la fenêtre offre avant de valider. */
      const jete = (sort: string, presents: Combatant[], ensuite: () => void = () => {}, valider: () => void = () => g().jetValider('cascade')) => () => {
        rouvrirSous(FACILE);
        bataille(tenuPar('sigmar', 'pretre', mage(sort)), ...presents, loin());
        deDeCombat(20);
        incanter(sort, undefined, () => {});
        ensuite();
        valider();
      };
      const PORTES = [
        ...GESTES.map(({ nom, poser, geste }) => ({ nom, poser: () => { poser('pretre'); geste(); }, rejouer: geste, sortir: () => {} })),
        { nom: 'la zone agrandie après le jet (LDB 47 l.28-31)', poser: jete(POUSSEE, [cible(false, true, { pos: { x: 15, y: 12 } })], () => g().jetRegler('cascade', 'surincantationZone', 1, idDeLIncantation(g()))), rejouer: () => g().jetValider('cascade'), sortir: () => {} },
        { nom: 'la zone posée sur un point (LDB 47 l.15)', poser: jete('comete-de-cassandora', [cible(false, true, { pos: { x: 16, y: 12 } })], undefined, () => castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 })),
          rejouer: () => castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 }), sortir: () => castCommitZone(banc.getState, banc.setState, { x: 12, y: 20 }) },
        { nom: 'l’effet au choix qui la frappe (VDM 57 l.74)', poser: () => {
          rouvrirSous(aOptions([AIDER, SONNER]));
          bataille(tenuPar('sigmar', 'pretre', mage('sort-a-options')), cible(false, true, { pos: { x: 15, y: 12 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', 'sort-a-options');
          g().cliquerLeCombattant('nain', { confirm: true });
          g().jetRegler('cascade', 'effetAuChoix', 'sonner' as never, idDeLIncantation(g()));
        }, rejouer: () => g().jetRegler('cascade', 'effetAuChoix', 'sonner' as never, idDeLIncantation(g())), sortir: () => { jeterLIncantation(g()); g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g())); g().jetValider('cascade'); } },
        { nom: 'la cible que la Surincantation ajoute (LDB 47 l.28-31)', poser: () => {
          rouvrirSous(FACILE);
          bataille(tenuPar('sigmar', 'pretre', mage('flechette')), cible(false, true, { pos: { x: 15, y: 12 } }), autre({ pos: { x: 15, y: 13 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', 'flechette');
          g().cliquerLeCombattant('autre', { confirm: true });
          jeterLIncantation(g());
          g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
          g().jetRegler('cascade', 'surincantationCibles', 1, idDeLIncantation(g()));
          g().jetRegler('cascade', 'ciblesSupplementaires', ['nain'], idDeLIncantation(g()));
          expect(incantationEnCours(g())!.extraTargetIds).toEqual(['nain']);
          g().jetValider('cascade');
        }, rejouer: () => {}, sortir: () => { mener({}); expect(vif('autre').wounds.current, 'la cible d’abord choisie reste visée').toBeLessThan(90); } },
        { nom: 'le tourbillon de la fenêtre d’attaque (DPG 21 l.203)', poser: () => {
          const h = tenuPar('sigmar', 'pretre', { talents: [talent('tourbillon-de-mort')] as never, fortune: 2 });
          const [n, a] = [cible(false, true), autre()];
          for (const c of [n, a]) engage(h, c);
          bataille(h, n, a, loin());
          deDeCombat(20);
          g().cliquerLeCombattant('autre', { confirm: true });
          g().jetRegler('cascade', 'tourbillon', true, idDeLAttaque(g()));
          lancerLAttaque(g());
        }, rejouer: () => lancerLAttaque(g()), sortir: () => g().jetAnnuler('cascade') },
      ];
      it.each(PORTES.map((o) => [o.nom, o] as const))('%s', (_nom, { poser, rejouer, sortir }) => {
        poser();
        const sauf = vif('nain')?.wounds.current;
        for (let i = 0; i < 2; i++) {
          expect(kinds()).toContain('infraction');
          avanceEtapeCascade(g, undefined, () => 'renoncer');
          banc.avancer(1);
          rejouer();
          if (!g().pendingCascade) break;
        }
        if (kinds()[0] === 'infraction') { avanceEtapeCascade(g, undefined, () => 'renoncer'); banc.avancer(1); }
        sortir();
        mener({ infraction: 'renoncer' });
        expect([vif().sinPoints ?? 0, vif('nain')?.wounds.current, !!incantationEnCours(g()), !!attaqueEnCours(g()), reste()]).toEqual([0, sauf, false, false, VIDE]);
      });

      it.each([['pretre', 0], ['garde', 1]] as const)('le Sort qu’il n’a pas choisi de lancer se résout sans la cible refusée, hors du geste du joueur ; %s', (tenu, tests) => {
        autourDe(POUSSEE)(tenu);
        deDeCombat(20);
        castZoneSpell(banc.getState, banc.setState, vif(), POUSSEE, null);
        expect(!!incantationEnCours(g())).toBe(!tests);
        if (!tests) { jeterLIncantation(g()); g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g())); g().jetValider('cascade'); }
        const vues = mener({ infraction: 'renoncer' }, 95);
        expect([combien(vues, 'infraction'), combien(vues, 'protection'), vif('nain').wounds.current, vif().sinPoints ?? 0, !!incantationEnCours(g()), reste()]).toEqual([1 - tests, tests, 90, 0, false, VIDE]);
      });

      it.each([[95, 0], [5, 1]])('la zone que la machine lance sous la garde : la Conscience au dé %i, un Test, et son tour s’achève', (de, tombe) => {
        rouvrirSous(FACILE);
        bataille(tenuPar('sigmar', 'garde', { ...mage(POUSSEE), camp: 'ennemis' }), cible(true, true, { pos: { x: 13, y: 12 } }));
        glacis();
        deDeCombat(de);
        armerLaSuite(banc.getState, banc.setState, vif(), { kind: 'zone', spellId: POUSSEE, centre: { x: 12, y: 12 } }, 0);
        for (let i = 0; i < 12 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!defenseEnCours(s) || !!s.pendingCascade || s.battle?.turn !== 0); terme(de); }
        expect([g().battle!.turn, !!incantationEnCours(g()), vif('nain').conditions.length, jetsDeConscience() > 0]).toEqual([1, false, tombe, true]);
      });
    });

    it('la Conscience ratée de la machine, qui ne lui coûte pas l’Action, passe son tour au lieu de le rouvrir (CRB 066 l.77)', () => {
      rouvrirSous(catalogueFacile5e());
      const h = { ...tenuPar('sigmar', 'garde', mage(POUSSEE)), camp: 'ennemis' } as Combatant;
      const effet = h.activeEffects![0] as { gardeDesCommandements: { flow: object } };
      effet.gardeDesCommandements.flow = { ...effet.gardeDesCommandements.flow, echec: { kind: 'sequence', etapes: [] } };
      bataille(h, cible(true, true, { pos: { x: 13, y: 12 } }));
      deDeCombat(95);
      armerLaSuite(banc.getState, banc.setState, vif(), { kind: 'zone', spellId: POUSSEE, centre: { x: 12, y: 12 } }, 0);
      expect([g().battle!.turn, g().battle!.acted, !!incantationEnCours(g()), vif('nain').conditions]).toEqual([1, false, false, []]);
    });

    describe('l’incantation en Action gratuite passe la même porte', () => {
      const LIBRE = { id: 'libre-de-test', type: 'talents', label: 'Libre', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, combat: { incantationLibre: { niMax: 5, momentum: 1 } } };
      const etatDuGeste = () => [kinds()[0] ?? null, !!incantationEnCours(g()), vif().sinPoints ?? 0, elanDe(vif())];
      function ouvrir(tenu: Tenu, de: number) {
        const cat = catalogueFacile5e();
        rouvrirSous({ ...cat, 'talents.json': [...cat['talents.json'], LIBRE] } as unknown as Catalogue);
        bataille(tenuPar('sigmar', tenu, { ...mage(POUSSEE), talents: [talent('libre-de-test')] as never, advantage: elanFixe(2) }), cible(false, true, { pos: { x: 13, y: 12 } }), loin());
        deDeCombat(de);
        g().incanterEnActionGratuite('h', POUSSEE);
      }
      function lancer() {
        jeterLIncantation(g());
        g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
        g().jetValider('cascade');
        return combien(mener({}), 'infraction');
      }

      it('un prêtre renonce sans rien payer, puis persiste : un avertissement, 2 Points de Péché', () => {
        ouvrir('pretre', 20);
        expect(etatDuGeste()).toEqual(['infraction', false, 0, 2]);
        mener({ infraction: 'renoncer' });
        expect(etatDuGeste()).toEqual([null, false, 0, 2]);
        g().incanterEnActionGratuite('h', POUSSEE);
        avanceEtapeCascade(g, undefined, () => 'persister');
        banc.avancer(1);
        expect(etatDuGeste()).toEqual(['incantation', true, 0, 2]);
        expect([lancer(), ...etatDuGeste(), vif('nain').conditions.length], 'l’élan du Test opposé remporté').toEqual([0, null, false, 2, 1, 1]);
      });

      it.each([[5, true], [95, false]])('sous la garde, la Conscience au dé %i décide du lancement', (de, part) => {
        ouvrir('garde', 20);
        expect(etatDuGeste()).toEqual(['protection', false, 0, 2]);
        avanceEtapeCascade(g, () => de);
        banc.avancer(1);
        expect(etatDuGeste()).toEqual([part ? 'incantation' : null, part, 0, 2]);
        if (part) expect([lancer(), ...etatDuGeste(), vif('nain').conditions.length]).toEqual([0, null, false, 0, 1, 1]);
      });
    });

    describe('la zone d’un sort jeté peut toujours s’abandonner à sa pose (LDB 47 l.15, l.28)', () => {
      const COMETE = 'comete-a-deux-queues';
      /** La Comète de `h` jetée dans une salle de 5 cases de côté, le Nain au milieu : chaque case le touche. */
      function enPose(croyant: boolean) {
        rouvrirSous(FACILE);
        const h = tenuPar('sigmar', 'pretre', { ...mage(COMETE), pos: { x: 1, y: 1 }, talents: [talent('invocation', 'sigmar')] as never });
        if (!croyant) h.talents = h.talents!.filter((x) => x.talentId !== 'beni');
        bataille(h, cible(false, true, { pos: { x: 2, y: 2 } }), autre({ pos: { x: 3, y: 3 } }));
        banc.setState({ scene: emptyScene('salle', 5, 5) });
        deDeCombat(20);
        g().incanterLeSort('h', COMETE);
        jeterLIncantation(g());
        g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
        expect(g().jetAnnuler('cascade'), 'avant la pose, le jet lancé tient').toBeUndefined();
        expect(!!incantationEnCours(g())).toBe(true);
        g().jetValider('cascade');
        expect(incantationEnCours(g())!.zone).toMatchObject({ placing: true, center: null });
      }
      const sorti = () => [vif().sinPoints ?? 0, vif('nain').wounds.current, vif('autre').wounds.current, !!incantationEnCours(g()), g().battle!.acted, reste()];
      const SANS_EFFET = [0, 90, 90, false, true, VIDE];

      it('chaque case enfreint : renoncer à chacune ramène à la pose, renoncer au sort en sort', () => {
        enPose(true);
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
          g().cliquerLaCaseDuCombat({ x, y });
          expect(kinds()[0], `${x},${y}`).toBe('infraction');
          avanceEtapeCascade(g, undefined, () => 'renoncer');
          banc.avancer(1);
          expect(incantationEnCours(g())?.zone?.placing).toBe(true);
        }
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(sorti()).toEqual(SANS_EFFET);
      });

      it.each([[false], [true]])('un laïc aussi, le jet figé par un Contre-sort : %s (LDB 46 l.159)', (fige) => {
        enPose(false);
        if (fige) reglerLIncantation(banc.setState, { counterspellRouted: true });
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(sorti()).toEqual(SANS_EFFET);
      });

      it('le journal dit que le lanceur y renonce, non que la zone ne touche personne', () => {
        enPose(true);
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'sansObjet' ? [entree.raison] : []))).toEqual([{ motif: 'sortRenonce' }]);
      });

      it('revenu à la fenêtre, le jet lancé ne s’annule plus', () => {
        enPose(false);
        banc.jouerLaCase('retour-zone');
        g().jetAnnuler('cascade');
        expect([!!incantationEnCours(g()), g().refus?.raison.motif, g().battle!.acted]).toEqual([true, 'castCancelLocked', false]);
      });

      describe('l’issue du Test du sort se joue une fois, par quelque chemin qu’il se close (MSRC 56 l.9)', () => {
        /** Les lanceurs dont l'issue du Test d'incantation s'est jouée (`issueDuTest`), dans l'ordre. */
        let closes: string[] = [];
        /** `h`, tenu par `tenu`, a jeté et réussi `sort` sur `vise` ; `ensuite` règle la fenêtre. */
        function jete(tenu: Tenu, sort: string, vise?: string, ensuite: () => void = () => {}): void {
          rouvrirSous(FACILE);
          closes = [];
          const { clotures } = tablesDuJeu();
          avecLesTables({ clotures: { ...clotures, issueDuTest: (get, set, c) => { if ('skill' in c.jet.teste && ['langue', 'priere'].includes(c.jet.teste.skill?.id ?? '')) closes.push(c.actorId); clotures.issueDuTest(get, set, c); } } });
          const h = tenuPar('sigmar', tenu, { ...mage(sort), talents: [talent('invocation', 'sigmar')] as never });
          bataille(h, cible(false, true, { pos: { x: 15, y: 12 } }), autre({ pos: { x: 15, y: 13 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', sort);
          if (vise) g().cliquerLeCombattant(vise, { confirm: true });
          jeterLIncantation(g());
          g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
          ensuite();
        }
        const agrandie = () => g().jetRegler('cascade', 'surincantationZone', 1, idDeLIncantation(g()));
        const ajoutee = () => { g().jetRegler('cascade', 'surincantationCibles', 1, idDeLIncantation(g())); g().jetRegler('cascade', 'ciblesSupplementaires', ['nain'], idDeLIncantation(g())); };
        const valide = () => g().jetValider('cascade');
        /** Une Conscience ratée ferme à `h` ce que `geste` trahit, le jet encore à valider. */
        const dejaRatee = () => {
          const faits = faitsDuSort(vif(), [vif('nain')], entreeDe('spells', incantationEnCours(g())!.spellId, CAT)!, CAT, undefined);
          fermerLesGestes(vif(), faits.flatMap((f) => infractionsDuGeste(vif(), 'sigmar', f, g().gameTime, CAT).map((k) => cleDuConsentement(k.cle, f.victime))), g().gameTime, true);
        };
        it.each<[string, () => void]>([
          ['la fenêtre d’infraction après le jet, renoncée', () => { jete('pretre', 'poussee', undefined, agrandie); valide(); expect(kinds()[0]).toBe('infraction'); mener({ infraction: 'renoncer' }); }],
          ['la Conscience ratée, la zone en pose', () => { jete('garde', COMETE); valide(); g().cliquerLaCaseDuCombat({ x: 15, y: 12 }); expect(mener({ infraction: 'persister' }, 95).map((e) => e.kind)).toContain('protection'); }],
          ['l’annulation à la pose', () => { jete('pretre', COMETE); valide(); g().jetAnnuler('cascade'); }],
          ['les cibles de la Surincantation retirées', () => { jete('pretre', 'flechette', 'autre', ajoutee); valide(); mener({ infraction: 'renoncer' }); }],
          ['le geste déjà perdu, à la validation', () => { jete('garde', 'poussee', undefined, agrandie); dejaRatee(); valide(); }],
          ['le geste déjà perdu, les cibles ajoutées retirées', () => { jete('garde', 'flechette', 'autre', ajoutee); dejaRatee(); valide(); }],
          ['la zone posée', () => { jete('pretre', COMETE); valide(); g().cliquerLaCaseDuCombat({ x: 12, y: 20 }); }],
        ])('%s', (_nom, jouer) => {
          jouer();
          for (let i = 0; i < 5; i++) { mener({}); banc.avancer(1); }
          expect([incantationEnCours(g()), closes, vif('nain').wounds.current]).toEqual([null, ['h'], 90]);
        });
      });
    });

    it('le tourbillon pris dans la fenêtre d’attaque juge tous les Engagés (DPG 21 l.203)', () => {
      const h = tenuPar('sigmar', 'pretre', { talents: [talent('tourbillon-de-mort')] as never, fortune: 2, characteristics: { ...CARS, 'capacite-de-combat': 90 } });
      const [n, a] = [cible(false, true), autre()];
      for (const c of [n, a]) engage(h, c);
      bataille(h, n, a, loin());
      deDeCombat(20);
      g().cliquerLeCombattant('autre', { confirm: true });
      expect(kinds()).toEqual(['jetDAttaque']);
      g().jetRegler('cascade', 'tourbillon', true, idDeLAttaque(g()));
      for (const choix of ['renoncer', 'persister']) {
        lancerLAttaque(g());
        expect([kinds(), attaqueEnCours(g())!.result, vif().fortune]).toEqual([['infraction', 'jetDAttaque'], null, 2]);
        avanceEtapeCascade(g, undefined, () => choix);
        banc.avancer(1);
        expect([!!attaqueEnCours(g())!.result, vif().fortune]).toEqual(choix === 'renoncer' ? [false, 2] : [true, 1]);
      }
      g().jetValider('cascade');
      expect([finir(), vif('nain').wounds.current < 90, vif('autre').wounds.current < 90, vif().sinPoints, reste()]).toEqual([[], true, true, 2, VIDE]);
    });

    it.each([['renoncer', [1, 1]], ['persister', [1, 2]]] as const)('la frappe accordée en file : le corps choisi passe la porte, et la suivante part (SWC 05) ; %s', (choix, [portes, frappes]) => {
      const [h, n, a] = [tenuPar('sigmar', 'pretre', { characteristics: { ...CARS, 'capacite-de-combat': 90 } }), cible(false, true), autre()];
      for (const c of [n, a]) engage(h, c);
      bataille(h, n, a, loin());
      deDeCombat(20);
      poursuivreLesFrappes(banc.getState, banc.setState, { frappes: [enFile(['nain', 'autre']), enFile(['nain', 'autre'])], fin: [] });
      let vises = 0;
      const vues: CascadeStep[] = [];
      for (let i = 0; i < 40 && g().pendingCascade; i++) {
        const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
        if (etape && vues[vues.length - 1]?.id !== etape.id) vues.push(etape);
        avanceEtapeCascade(g, poseSurDeNonTombe(20), (s) => (s.kind === 'infraction' ? choix : s.kind === 'corpsAFrapper' ? (vises++ || choix === 'persister' ? (choix === 'persister' ? 'nain' : 'autre') : 'nain') : undefined));
        banc.avancer(1);
      }
      expect([combien(vues, 'infraction'), vif().freeAttacksThisRound?.essai, vif('nain').wounds.current < 90, vif('autre').wounds.current < 90, vif().sinPoints ?? 0, reste()])
        .toEqual([portes, frappes, choix === 'persister', choix === 'renoncer', choix === 'persister' ? 2 : 0, VIDE]);
    });

    it.each<[Tenu]>([['pretre'], ['garde']])('la poussée qui le heurte contre une protégée n’est pas son geste : ni porte ni Péché (VDM 10 l.84) ; %s', (tenu) => {
      bataille(tenuPar('sigmar', tenu, { characteristics: { ...CARS, 'capacite-de-combat': 90 } }), cible(false, true), loin());
      deDeCombat(20);
      crochetDePoussee(banc.getState, banc.setState).onPoussee({ op: 'push', metres: 4, direction: 'E', impact: { attaque: true } } as never, 4, vif(), {} as never);
      expect([finir(), vif('nain').wounds.current < 90, vif().sinPoints ?? 0, reste()]).toEqual([[], true, 0, VIDE]);
    });

    /** `h` incante `sort`, réussi de loin ; `effet` en est le terme. */
    const incanter = (sort: string, effet?: string, valider: () => void = () => g().jetValider('cascade')) => {
      g().incanterLeSort('h', sort);
      expect(kinds()).not.toContain('infraction');
      if (effet) g().jetRegler('cascade', 'effetAuChoix', effet, idDeLIncantation(g()));
      jeterLIncantation(g());
      g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
      expect(incantationEnCours(g())?.result).toMatchObject({ cast: true });
      valider();
    };
    /** Le cœur 5e, chaque Sort au Niveau d'Incantation 2. */
    const catalogueFacile5e = (): Catalogue => {
      const cat = catalogueDuJeu5e();
      return { ...cat, 'spells.json': cat['spells.json'].map((s) => (s.cn == null ? s : { ...s, cn: 2 })) } as Catalogue;
    };
    /** Le livre, ses Sorts à NI 2. */
    const FACILE = { ...CAT, 'spells.json': CAT['spells.json'].map((s) => (s.cn == null ? s : { ...s, cn: 2 })) } as Catalogue;
    const mage = (sort: string): Partial<Combatant> => ({ pos: { x: 12, y: 12 }, spells: [sort], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 170 }, { id: 'priere', characteristic: 'sociabilite', advances: 60 }] as never });
    const VENTS = 'que-soufflent-les-quatre-vents';
    const aTerre = () => ['nain', 'autre'].filter((id) => vif(id).conditions.some((c) => c.id === 'a-terre'));

    it.each<[Tenu, number, string[], number, number]>([['pretre', 5, ['nain', 'autre'], 2, 0], ['garde', 5, ['nain', 'autre'], 0, 1], ['garde', 95, ['autre'], 0, 1]])('le groupe que désigne un Sort à options se juge à sa désignation, non au lancer (VDM 45 l.230) ; %s, Conscience à %i', (tenu, de, frappes, peche, tests) => {
      rouvrirSous(FACILE);
      const autour = cible(false, true, { id: 'contre', pos: { x: 13, y: 12 } });
      bataille(tenuPar('sigmar', tenu, mage(VENTS)), cible(false, true, { pos: { x: 12, y: 9 } }), autre({ pos: { x: 9, y: 12 } }), autour);
      deDeCombat(20);
      incanter(VENTS, 'groupes');
      const vues: CascadeStep[] = [];
      for (let i = 0; i < 40 && g().pendingCascade; i++) {
        const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
        if (vues[vues.length - 1]?.id !== etape.id) vues.push(etape);
        avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : 95), (s) => (s.kind === 'cibleRepartie' ? ['nain', 'autre'].find((id) => !aTerre().includes(id) && !(id === 'nain' && de === 95 && vues.some((v) => v.kind === 'protection')) && s.options!.some((o) => o.key === id)) ?? 'passer' : undefined));
        banc.avancer(1);
      }
      const premiere = vues.find((e) => e.kind === 'cibleRepartie')!.options!;
      expect(['nain', 'autre'].map((id) => AVERTI.test(premiere.find((o) => o.key === id)?.detail ?? ''))).toEqual([tenu === 'pretre', false]);
      expect([aTerre(), combien(vues, 'infraction'), combien(vues, 'protection'), vif().sinPoints ?? 0, reste()]).toEqual([frappes, 0, tests, peche, VIDE]);
      if (tenu === 'pretre') expect(vif().infractionsConsenties ?? []).toEqual([]);
    });

    it('le groupe d’une protégée n’est pas à la machine (VDM 45 l.230)', () => {
      bataille(tenuPar('sigmar', 'pretre', { ...mage(VENTS), camp: 'ennemis' }), cible(true, true, { pos: { x: 12, y: 9 } }), autre({ camp: 'groupe', pos: { x: 9, y: 12 } }));
      deDeCombat(20);
      applyCast(banc.getState, banc.setState, PASSE, vif(), [], { ...entreeDe('spells', VENTS, CAT)!, effects: choixDuLancement(entreeDe('spells', VENTS, CAT)!.effects)!.sous(choixDuLancement(entreeDe('spells', VENTS, CAT)!.effects)!.noeud.options.find((o) => o.id === 'groupes')!.flow) } as never, { cast: true, dispelled: false, roll: 13, target: 90, sl: 9, niRequired: 9 } as never, false);
      expect([aTerre(), vif().sinPoints ?? 0]).toEqual([['autre'], 0]);
    });

    it.each(['renoncer', 'persister'])('l’impact différé se juge à sa pose et y pèse une fois (LDB 48 l.147) ; %s', (choix) => {
      const COMETE = 'comete-de-cassandora';
      rouvrirSous(FACILE);
      bataille(tenuPar('sigmar', 'pretre', mage(COMETE)), cible(false, true, { pos: { x: 16, y: 12 } }), loin());
      deDeCombat(20);
      incanter(COMETE);
      castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 });
      expect([kinds()[0], g().battle!.zones!.length]).toEqual(['infraction', 0]);
      avanceEtapeCascade(g, undefined, () => choix);
      banc.avancer(1);
      expect([g().battle!.zones!.length, vif().sinPoints ?? 0, !!incantationEnCours(g())]).toEqual(choix === 'persister' ? [1, 2, false] : [0, 0, true]);
    });

    const op = (o: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [o] } });
    const [SONNER, RALENTIR, AIDER] = [{ id: 'sonner', label: 'Sonner', flow: op({ op: 'condition', id: { id: 'sonne' } }) }, { id: 'aveugler', label: 'Aveugler', flow: op({ op: 'condition', id: { id: 'aveugle' } }) }, { id: 'aider', label: 'Aider', flow: op({ op: 'gainAdvantage', amount: 1 }) }];
    /** Le livre du seul Sort `sort-a-options`, à l'effet au choix parmi `options`. */
    const aOptions = (options: readonly object[]) => catalogueAvec({ 'spells.json': [{ ...entreeDe('spells', 'chut', CAT)!, id: 'sort-a-options', label: 'Sort', cn: 2, range: { kind: 'distance', value: 30, unite: 'm' }, effects: { kind: 'choix', invite: 'Quel effet ?', options } }] } as never, { regles: SANS_DEROUTE });
    it.each([['toutes réprouvées : au lancer', [SONNER, RALENTIR], 'sonner', [1, 0], 2], ['une permise : au choix de l’autre', [AIDER, SONNER], 'sonner', [0, 1], 2], ['la permise retenue : jamais', [SONNER, AIDER], 'aider', [0, 0], 0]] as const)('le Sort à effet au choix, ses options %s (VDM 57 l.74)', (_nom, options, option, portes, peche) => {
      rouvrirSous(aOptions(options));
      bataille(tenuPar('sigmar', 'pretre', mage('sort-a-options')), cible(false, true, { pos: { x: 15, y: 12 } }), loin());
      deDeCombat(20);
      const avant = etat();
      g().incanterLeSort('h', 'sort-a-options');
      g().cliquerLeCombattant('nain', { confirm: true });
      const auLancer = combien(g().pendingCascade?.participants ?? [], 'infraction');
      expect([etat(), !!incantationEnCours(g())]).toEqual([avant, !auLancer]);
      if (auLancer) { avanceEtapeCascade(g, undefined, () => 'persister'); banc.avancer(1); }
      g().jetRegler('cascade', 'effetAuChoix', option as never, idDeLIncantation(g()));
      const auChoix = combien(g().pendingCascade?.participants ?? [], 'infraction');
      if (auChoix) { avanceEtapeCascade(g, undefined, () => 'persister'); banc.avancer(1); }
      expect([incantationEnCours(g())!.effetAuChoix, vif().sinPoints ?? 0]).toEqual([option, 0]);
      jeterLIncantation(g());
      g().jetImposerLeResultat('cascade', 13, idDeLIncantation(g()));
      g().jetValider('cascade');
      expect([[auLancer, auChoix], combien(mener({}), 'infraction'), vif('nain').conditions.map((c) => c.id), vif().sinPoints ?? 0, reste()])
        .toEqual([portes, 0, option === 'sonner' ? ['sonne'] : [], peche, VIDE]);
    });

    describe('l’impact différé, guidé à sa chute (LDB 48 l.147)', () => {
      const COMETE = 'comete-de-cassandora';
      const AU_NAIN = { x: 16, y: 14 };
      /** La Comète de `h` posée en (16,12), `presents` sur le champ, menée au choix de son point, ou au bout sous la machine ; `entre` gagne le point visé avant sa chute. */
      function auPoint(h: Combatant, presents: Combatant[], entre?: string): CascadeStep | undefined {
        rouvrirSous(FACILE);
        bataille(h, ...presents, combattant({ ...loin(), camp: h.camp === 'groupe' ? 'ennemis' : 'groupe' }));
        glacis();
        deDeCombat(20);
        if (h.camp === 'groupe') {
          incanter(COMETE);
          castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 });
          mener({ infraction: 'persister' });
        } else applyCast(banc.getState, banc.setState, PASSE, vif(), [], entreeDe('spells', COMETE, FACILE)!, { cast: true, roll: 13, target: 85, sl: 7, niRequired: 0, isCritical: false, isFumble: false } as never, true, undefined, { pose: { centre: { x: 16, y: 12 }, cases: [{ x: 16, y: 12 }] } } as never);
        if (entre) vif(entre).pos = { x: 16, y: 12 };
        for (const round of [1, 2]) {
          banc.setState({ battle: { ...g().battle!, round, turn: g().battle!.order.length - 1 } });
          advanceTurn(banc.getState, banc.setState);
          for (let i = 0; i < 20 && g().pendingCascade && kinds()[0] !== 'pointDImpact'; i++) avanceEtapeCascade(g, (e) => (e.kind === 'guidageDeLImpact' ? 35 : 95));
          if (round === 1) g().fenetreValider('debutDuRound');
        }
        return kinds()[0] === 'pointDImpact' ? g().pendingCascade!.participants[g().pendingCascade!.cursor] : undefined;
      }
      const touche = (id: string) => vif(id).wounds.current < 90;
      const nomme = (e: CascadeStep, id: string) => e.options!.find((o) => o.label.includes(nomDe(vif(id))))!;
      const averti = (o: { detail?: string }) => AVERTI.test(o.detail ?? '');
      const tomber = (point: string, de = 5) => mener({ pointDImpact: point }, de);
      const proche = (id = 'nain', p: Partial<Combatant> = {}) => cible(false, true, { id, pos: AU_NAIN, ...p });

      it('le point qui prend une protégée est annoncé, l’épargner reste offert et d’office', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche()])!;
        const surLeNain = nomme(etape, 'nain');
        expect([etape.options!.length, etape.options!.filter(averti), etape.defaultChoice === surLeNain.key]).toEqual([2, [surLeNain], false]);
        tomber(etape.defaultChoice!);
        expect([touche('nain'), vif().sinPoints ?? 0, g().battle!.zones]).toEqual([false, 0, []]);
      });

      it('le prendre vaut consentement : une fois, sans autre fenêtre', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche()])!;
        const vues = tomber(nomme(etape, 'nain').key);
        expect([combien(vues, 'infraction'), touche('nain'), vif().sinPoints, g().battle!.zones]).toEqual([0, true, 2, []]);
      });

      it('payé à la pose, le guidage n’annonce ni ne coûte plus rien', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche(), proche('vise', { pos: { x: 16, y: 12 } })])!;
        expect([vif().sinPoints, etape.options!.filter(averti)]).toEqual([2, []]);
        tomber(nomme(etape, 'nain').key);
        expect([touche('nain'), vif().sinPoints]).toEqual([true, 2]);
      });

      it.each([[5, 'nain'], [95, 'entre']])('sous la garde, la Conscience ratée laisse l’impact au point visé, sans Péché (LDB 41 l.76) ; dé %i', (de, frappee) => {
        const etape = auPoint(tenuPar('sigmar', 'garde', mage(COMETE)), [proche(), proche('entre', { pos: { x: 25, y: 5 } })], 'entre')!;
        const vues = tomber(nomme(etape, 'nain').key, de);
        expect([combien(vues, 'protection'), ['nain', 'entre'].filter(touche), vif().sinPoints ?? 0, g().battle!.zones, g().pendingCascade]).toEqual([1, [frappee], 0, [], null]);
      });

      it.each([[true, ['autre']], [false, []]])('la machine le porte à un point permis, sinon ne le guide pas ; un autre à portée : %s', (reste, frappes) => {
        auPoint(tenuPar('sigmar', 'pretre', { ...mage(COMETE), camp: 'ennemis' }), [proche('nain', { camp: 'groupe' }), ...(reste ? [autre({ camp: 'groupe', pos: { x: 16, y: 10 } })] : [])]);
        mener({});
        expect([['nain', 'autre'].filter((id) => g().battle!.combatants.some((c) => c.id === id) && touche(id)), vif().sinPoints ?? 0, g().battle!.zones]).toEqual([frappes, 0, []]);
      });
    });

    describe('le vortex, à son départ (VDM 10 l.78)', () => {
      const CENDRE = 'cendre-et-poussiere';
      const aLEst = (ia = false) => cible(ia, true, { pos: { x: 15, y: 12 } });
      const vortex = () => g().battle!.zones!.filter((z) => z.vortex).length;
      function auCap(tenu: Tenu): CascadeStep {
        rouvrirSous(FACILE);
        bataille(tenuPar('sigmar', tenu, mage(CENDRE)), aLEst(), loin());
        deDeCombat(20);
        incanter(CENDRE);
        return g().pendingCascade!.participants[g().pendingCascade!.cursor];
      }

      it.each([['E', 2], ['O', 0]])('la direction dont le départ couvre une protégée est annoncée et pèse une fois ; vers %s', (cap, peche) => {
        const etape = auCap('pretre');
        const avertis = etape.options!.filter((o) => AVERTI.test(o.detail ?? '')).map((o) => o.key);
        expect([etape.kind, avertis.includes('E'), avertis.includes('O'), avertis.includes(etape.defaultChoice!)]).toEqual(['vortexCap', true, false, false]);
        avanceEtapeCascade(g, undefined, () => cap);
        expect([vif().sinPoints ?? 0, kinds()[0], vortex()]).toEqual([peche, 'vortexTrajectoire', 1]);
        expect([combien(mener({}), 'infraction'), vif().sinPoints ?? 0, reste()]).toEqual([0, peche, VIDE]);
      });

      it.each([[5, 1], [95, 0]])('sous la garde, la Conscience ratée le dissipe (LDB 41 l.76) ; dé %i', (de, restants) => {
        auCap('garde');
        const vues = mener({ vortexCap: 'E' }, de);
        expect([combien(vues, 'protection'), combien(vues, 'vortexTrajectoire'), vortex(), vif('nain').wounds.current < 90, reste()]).toEqual([1, restants, restants, !!restants, VIDE]);
      });

      it('la machine ne le lance pas sur une protégée', () => {
        rouvrirSous(FACILE);
        bataille(tenuPar('sigmar', 'pretre', { ...mage(CENDRE), camp: 'ennemis' }), aLEst(true));
        deDeCombat(20);
        applyCast(banc.getState, banc.setState, PASSE, vif(), [], entreeDe('spells', CENDRE, FACILE)!, { cast: true, roll: 13, target: 90, sl: 9, niRequired: 2 } as never, false);
        mener({});
        expect([vortex(), vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([1, 90, 0]);
      });
    });
  });
});
