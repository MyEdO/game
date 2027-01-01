/**
 * LA PORTE — famille d'ouvertures typées (#1262 V0-bis) : `openBand` (une situation, N porteurs, UNE
 * fenêtre) et `openChoice` (une décision, zéro dé). Ce que ces tests verrouillent : l'appelant DÉCLARE
 * et ne touche NI `interactive`, NI `groupOwner`, NI `actorId` — la porte les pose depuis le socle
 * (`surfaceRow`/`bandStep`), et la fenêtre atteint le siège qui tient le porteur.
 */
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { openBand, openChoice, choiceStep } from './rollSeam';
import { bandStep, type BandOpenSpec, type BandPorteur } from './bandes';
import { type BuiltCascadeStep } from './stepBrand';
import { modalOwnerOf } from './modalArbiter';
import { FLOWS } from './rollFlowSpecs';
import { startCascade } from './cascade';
import { ownsLocal } from './netOwnership';
import { seatOwns } from './sieges';
import { resetCadence, setCadence } from '../engine/cadence';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { cleDeFixture } from './noyau.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

/** Le Test que nomme une rangée de MONDE (Résistance de l'équipage collectif, `shipCrew.porteursABord`). */
const RESISTANCE_DU_MONDE = { skill: { id: 'resistance' } };

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });

const hero = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id, label: `Héros ${id}`, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    skills: [], conditions: [], talents: [], fortune: 2, resilience: 3,
    ...over,
  });

/** HÔTE au siège 0 ; `H1` appartient au siège 1 (invité), `H2` au siège 0. */
function deuxSieges(party: Combatant[]): void {
  banc.setState({ party, battle: null, pendingCascade: null, suspendedCascades: [] } as never);
  banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { H1: 1, H2: 0 } } } as never);
}

const etapeCourante = (): CascadeStep => banc.getState().pendingCascade!.participants[0];

beforeEach(() => {
  banc.setState({ battle: null, party: [], pendingCascade: null, suspendedCascades: [] } as never);
  banc.setState({ net: { ...banc.getState().net, mode: 'local', mySeat: 0, ownership: {} } } as never);
});

describe('#1262 — openBand : la porte monte, surface et POSSÈDE', () => {
  it('porteurs de DEUX sièges → bande de GROUPE, et la rangée de l’invité est à JOUER (jamais roulée chez l’hôte)', () => {
    const h1 = hero('H1');
    const h2 = hero('H2');
    deuxSieges([h1, h2]);
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'peur', kind: 'psychologieDeRencontre', label: fixtureText('Peur'), title: fixtureText('Peur'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ actor: h1, ligne: { test: { characteristic: 'force-mentale' } } }, { actor: h2, ligne: { test: { characteristic: 'force-mentale' } } }],
    });
    const step = etapeCourante();
    expect(step.groupOwner, 'deux porteurs ⇒ owner de GROUPE (chaque siège voit la fenêtre où se tient SA rangée)').toBe(true);
    expect(modalOwnerOf(banc.getState())).toBe('*');
    const invite = step.participants!.find((p) => p.id === 'H1')!;
    expect(invite.interactive, 'le héros d’un AUTRE siège garde sa rangée : c’est SON joueur qui la roule').toBe(true);
    expect(invite.result).toBeNull();
    expect(invite.label, 'la rangée NOMME la Compétence dérivée du catalogue').toBe('Force Mentale');
    expect(invite.target, 'ligne montée par le monteur canonique (FM 40, Difficulté intermédiaire +0)').toBe(40);
  });

  it('porteur UNIQUE d’un autre siège → l’étape NOMME son porteur, et la fenêtre va à SON siège', () => {
    const h1 = hero('H1');
    deuxSieges([h1, hero('H2')]);
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'resistance', kind: cleDeFixture('upkeepTest'), label: fixtureText('Résistance'), title: fixtureText('Entretien'), purpose: 'upkeep',
      difficulty: 'intermediaire',
      porteurs: [{ actor: h1, ligne: { test: { characteristic: 'endurance' } } }],
    });
    const step = etapeCourante();
    expect(step.groupOwner).toBeUndefined();
    expect(step.actorId, 'sans porteur nommé, l’arbitre rend `undefined` → fenêtre HÔTE SEUL').toBe('H1');
    expect(modalOwnerOf(banc.getState())).toBe('H1');
    expect(ownsLocal(banc.getState(), 'H1'), 'chez l’hôte, la fenêtre n’est pas à lui').toBe(false);
    expect(seatOwns(banc.getState(), 1, 'H1')).toBe(true);
  });

  it('cadence AUTO → aucune rangée à jouer : chaque témoin naît ROULÉ (une bande sans résultat resterait suspendue)', () => {
    const h1 = hero('H1');
    const h2 = hero('H2');
    deuxSieges([h1, h2]);
    setCadence('rapide');
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'peur', kind: 'psychologieDeRencontre', label: fixtureText('Peur'), title: fixtureText('Peur'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ actor: h1, ligne: { test: { characteristic: 'force-mentale' } } }, { actor: h2, ligne: { test: { characteristic: 'force-mentale' } } }],
    });
    const step = etapeCourante();
    expect(step.groupOwner, 'la possession ne dépend pas de la cadence : deux porteurs restent une bande de GROUPE').toBe(true);
    for (const p of step.participants!) {
      expect(p.interactive, `rangée ${p.id}`).toBe(false);
      expect(p.result, `rangée ${p.id} : un témoin sans résultat suspendrait sa bande`).toBeTruthy();
      expect(typeof p.result!.roll).toBe('number');
    }
  });

  it('rangées DÉJÀ montées (producteur qui possède son arithmétique) : la porte établit la surface', () => {
    const h1 = hero('H1');
    deuxSieges([h1, hero('H2', { aiControlled: true } as Partial<Combatant>)]);
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'surprise', kind: 'testDeclencheEnBande', label: fixtureText('Surprise'), title: fixtureText('Surprise'), purpose: 'combat',
      rows: [
        { teste: TESTE_DE_TEST, id: 'H1', base: 40, target: 40, result: null, difficulty: 'intermediaire' },
        { teste: TESTE_DE_TEST, id: 'H2', base: 30, target: 30, result: null, difficulty: 'intermediaire' },
      ],
    });
    const [r1, r2] = etapeCourante().participants!;
    expect(r1.interactive, 'porteur tenu par un siège : rangée à jouer').toBe(true);
    expect(r1.result).toBeNull();
    expect(r2.interactive, 'porteur conduit par l’IA : témoin').toBe(false);
    expect(r2.result).toBeTruthy();
  });

  it('rangée CLOSE (résultat déjà posé — témoin figé d’un opposé) : elle reste close, jamais re-surfacée', () => {
    const h1 = hero('H1');
    deuxSieges([h1, hero('H2')]);
    const fige = { roll: 12, target: 40, sl: drFixe(2), success: verdictFixe(true) };
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'oppose', kind: 'testDeclencheEnBande', label: fixtureText('Opposé gelé'), title: fixtureText('Opposé'), purpose: 'combat',
      rows: [
        { teste: TESTE_DE_TEST, id: 'H1', base: 40, target: 40, result: fige, difficulty: 'intermediaire' },
        { teste: TESTE_DE_TEST, id: 'H2', base: 30, target: 30, result: null, difficulty: 'intermediaire' },
      ],
    });
    const [r1, r2] = etapeCourante().participants!;
    expect(r1.interactive, 'la re-surfacer rendrait un dé DÉJÀ tombé influençable, et lèverait le masquage d’opposé').toBe(false);
    expect(r1.result, 'aucun second dé sur une rangée close').toEqual(fige);
    expect(r2.interactive, 'la rangée voisine, elle, reste à jouer').toBe(true);
  });

  it('rangée ORPHELINE (id sans combattant) : écartée et journalisée — jamais roulée en silence, jamais d’owner fantôme', () => {
    const h1 = hero('H1');
    deuxSieges([h1, hero('H2')]);
    expect(() => openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'orpheline', kind: cleDeFixture('k'), label: fixtureText('L'), title: fixtureText('T'), purpose: 'test',
      rows: [{ teste: TESTE_DE_TEST, id: 'FANTOME', base: 30, target: 30, result: null, difficulty: 'intermediaire' }],
    })).toThrow(/sans combattant/);
    expect(banc.getState().pendingCascade, 'plus aucune rangée ⇒ aucune bande').toBeNull();
  });

  it('zéro porteur → aucune fenêtre (rien n’est mis en jeu)', () => {
    deuxSieges([hero('H1')]);
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'vide', kind: cleDeFixture('k'), label: fixtureText('L'), title: fixtureText('T'), purpose: 'test', difficulty: 'intermediaire', porteurs: [],
    });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('#4243 — porteur MONDE (sans fiche) : la rangée se monte à sa valeur posée et le siège qui tient le monde la joue', () => {
    const h1 = hero('H1');
    deuxSieges([h1]);
    setCadence('manuel');
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'carence-de-test', kind: cleDeFixture('k'), label: fixtureText('Scorbut'), title: fixtureText('Scorbut'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ actor: h1, ligne: { test: { characteristic: 'endurance' } } }, { monde: 'L’équipage', ligne: { test: RESISTANCE_DU_MONDE, valeur: 40 } }],
    });
    const step = etapeCourante();
    expect(step.groupOwner, 'un héros et le monde : deux porteurs, bande de GROUPE').toBe(true);
    const monde = step.participants!.find((p) => p.id === WORLD_STEP_OWNER)!;
    expect(monde.target, 'valeur posée 40, Difficulté intermédiaire +0').toBe(40);
    expect(monde.interactive, 'l’hôte tient le monde sans siège MJ : la rangée est à jouer').toBe(true);
    expect(monde.result).toBeNull();
    expect(seatOwns(banc.getState(), 0, WORLD_STEP_OWNER)).toBe(true);
  });

  it('#4243 — porteur MONDE seul, cadence AUTO : l’étape appartient au monde et sa rangée naît roulée à 40', () => {
    deuxSieges([hero('H1')]);
    setCadence('rapide');
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'carence-de-test', kind: cleDeFixture('k'), label: fixtureText('Scorbut'), title: fixtureText('Scorbut'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ monde: 'L’équipage', ligne: { test: RESISTANCE_DU_MONDE, valeur: 40 } }],
    });
    const step = etapeCourante();
    expect(step.actorId).toBe(WORLD_STEP_OWNER);
    expect(modalOwnerOf(banc.getState())).toBe(WORLD_STEP_OWNER);
    const [monde] = step.participants!;
    expect(monde.interactive).toBe(false);
    expect(monde.result!.target).toBe(40);
    expect(typeof monde.result!.roll).toBe('number');
  });

  it('les DEUX entrées s’excluent au TYPE (porteurs XOR rangées montées)', () => {
    const commun = { id: 'x', kind: 'k', label: 'L', title: 'T', purpose: 'test' } as const;
    const rows = [{ id: 'H1', base: 30, target: 30, result: null }];
    // @ts-expect-error — les deux entrées à la fois
    const deux: BandOpenSpec = { ...commun, difficulty: 'intermediaire', porteurs: [], rows };
    // @ts-expect-error — aucune des deux
    const aucune: BandOpenSpec = { ...commun };
    // @ts-expect-error — objet ÉLARGI (hors littéral) portant les deux
    const elargi: BandOpenSpec = { ...commun, difficulty: 'intermediaire' as const, porteurs: [] as BandPorteur[], rows };
    expect([deux, aucune, elargi].length).toBe(3);
  });
});

describe('#1262 — openChoice : une décision PORTÉE, jamais partagée', () => {
  it('le choix porte son PORTEUR et AUCUN `groupOwner` — la fenêtre va au siège qui le tient', () => {
    deuxSieges([hero('H1'), hero('H2')]);
    openChoice(banc.getState, banc.setState, {
      id: 'deviation', kind: 'deviation', label: fixtureText('Dévier ?'), title: fixtureText('Coup Critique'), purpose: 'combat',
      actorId: 'H1',
      options: [{ key: 'devier', label: fixtureText('Dévier (−1 PA)') }, { key: 'subir', label: fixtureText('Subir') }],
      defaultChoice: 'subir',
    });
    const step = etapeCourante();
    expect(step.actorId).toBe('H1');
    expect(step.groupOwner, 'un choix de GROUPE laisserait n’importe quel siège trancher pour autrui').toBeUndefined();
    expect(step.options).toHaveLength(2);
    expect(step.target, 'un choix ne lance aucun dé : ni cible, ni `test:{}` de convenance').toBeUndefined();
    expect(modalOwnerOf(banc.getState())).toBe('H1');
    expect(seatOwns(banc.getState(), 1, 'H1')).toBe(true);
  });

  it('la surface du choix se dérive de son porteur, hors cadence : en Rapide, le choix d’un héros tenu garde sa fenêtre et son icône (MyEdO/game#7060)', () => {
    deuxSieges([hero('H1'), hero('H2')]);
    setCadence('rapide');
    try {
      openChoice(banc.getState, banc.setState, {
        id: 'payer', kind: cleDeFixture('pick'), label: fixtureText('Payer ?'), title: fixtureText('Prix'), purpose: 'test', icon: 'interface/reflexion',
        actorId: 'H1', options: [{ key: 'oui', label: fixtureText('Payer') }, { key: 'non', label: fixtureText('Renoncer') }], defaultChoice: 'oui',
      });
    } finally {
      resetCadence();
    }
    const pc = banc.getState().pendingCascade;
    expect([pc?.participants.map((p) => [p.id, p.actorId, p.chosen ?? null]), pc?.icon, pc?.purpose]).toEqual([[['payer', 'H1', null]], 'interface/reflexion', 'test']);
  });

  it('PORTEUR oublié → signalé (DEV : throw ; en PROD la décision se dégrade au lieu de disparaître)', () => {
    deuxSieges([hero('H1')]);
    expect(() => openChoice(banc.getState, banc.setState, {
      id: 'orphelin', kind: cleDeFixture('pick'), label: fixtureText('Choix'), title: fixtureText('T'), purpose: 'test',
      actorId: '', options: [{ key: 'a', label: fixtureText('A') }],
    })).toThrow(/sans PORTEUR/);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('`defaultChoice` hors des options → signalé (DEV : throw) — la clé fautive n’est jamais posée', () => {
    expect(() => choiceStep({
      id: 'c', kind: cleDeFixture('pick'), label: fixtureText('Choix'), actorId: 'H1',
      options: [{ key: 'a', label: fixtureText('A') }], defaultChoice: 'z',
    })).toThrow(/defaultChoice/);
  });

  it('zéro option → aucune fenêtre : elle serait une impasse (aucune décision à préserver)', () => {
    expect(() => choiceStep({ id: 'c', kind: cleDeFixture('pick'), label: fixtureText('Choix'), actorId: 'H1', options: [] })).toThrow(/sans option/);
  });

  /** La branche DE PROD (porteur manquant → fenêtre dégradée) est masquée par le throw de DEV : la
   *  forme qu'elle produit se monte donc directement, comme l'arbitre la recevra. */
  it('forme DÉGRADÉE (choix sans porteur) : la fenêtre EXISTE et échoit à l’hôte — l’invité voit celle d’autrui, jamais une fenêtre morte', () => {
    const sansPorteur: CascadeStep = { id: 'degrade', kind: cleDeFixture('pick'), label: fixtureText('Choix'), options: [{ key: 'a', label: fixtureText('A') }, { key: 'b', label: fixtureText('B') }] };
    deuxSieges([hero('H1'), hero('H2')]);
    expect(() => startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [sansPorteur] })).not.toThrow();
    expect(banc.getState().pendingCascade, 'une décision supprimée serait pire qu’une fenêtre à l’hôte').not.toBeNull();
    const owner = modalOwnerOf(banc.getState()) ?? undefined;
    expect(owner).toBeUndefined();
    expect(ownsLocal(banc.getState(), owner), 'chez l’hôte (siège 0), la fenêtre est jouable').toBe(true);
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } } as never);
    expect(ownsLocal(banc.getState(), owner), 'chez l’invité, elle est visible en spectateur').toBe(false);
  });
});

describe('#1262 — « `result` ⇒ close » ne vaut QU’À L’OUVERTURE', () => {
  it('une fois la bande en vol, un dé tombé garde `interactive:true` (Chance/Pacte s’appliquent APRÈS le résultat)', () => {
    const h1 = hero('H1');
    const h2 = hero('H2');
    deuxSieges([h1, h2]);
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'peur', kind: 'psychologieDeRencontre', label: fixtureText('Peur'), title: fixtureText('Peur'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ actor: h1, ligne: { test: { characteristic: 'force-mentale' } } }, { actor: h2, ligne: { test: { characteristic: 'force-mentale' } } }],
    });
    banc.getState().jetLancer('cascadeEnBande', 'H1');
    const jouee = etapeCourante().participants!.find((p) => p.id === 'H1')!;
    expect(jouee.result, 'le dé est tombé').toBeTruthy();
    expect(jouee.interactive, 'la rangée reste influençable — c’est pourquoi la règle de la porte ne vaut qu’au montage').toBe(true);
  });
});

describe('#4243 — la rangée de MONDE se JOUE comme toute rangée', () => {
  it('cadence jour par jour, solo : le verbe générique la lance à sa valeur, aucune influence ne s’offre, la cascade avance', () => {
    banc.setState({ party: [hero('H1')] } as never);
    setCadence('manuel');
    openBand(banc.getState, banc.setState, {
      stake: { authored: 'Le Test.' },
      id: 'carence-de-test', kind: cleDeFixture('k'), label: fixtureText('Scorbut'), title: fixtureText('Scorbut'), purpose: 'test',
      difficulty: 'intermediaire',
      porteurs: [{ monde: 'L’équipage', ligne: { test: RESISTANCE_DU_MONDE, valeur: 40 } }],
    });
    expect(etapeCourante().participants![0].interactive, 'jour par jour : la rangée est à jouer').toBe(true);
    banc.getState().jetLancer('cascadeEnBande', WORLD_STEP_OWNER);
    const jouee = etapeCourante().participants![0];
    expect(jouee.result?.target, 'le dé tombe contre la valeur posée').toBe(40);
    expect(typeof jouee.result?.roll).toBe('number');
    const f = FLOWS.cascadeEnBande.fermetures(banc.getState, WORLD_STEP_OWNER);
    const influences = { relancer: f.relancer, ajouterUnDR: f.ajouterUnDR, pactiser: f.pactiser, forcerLaReussite: f.forcerLaReussite, deciderLIssue: f.deciderLIssue, inverser: f.inverser };
    const fermee = expect.any(String);
    expect(influences, 'sans fiche, aucune influence de personnage : chacune est fermée').toEqual({
      relancer: fermee, ajouterUnDR: fermee, pactiser: fermee, forcerLaReussite: fermee, deciderLIssue: fermee, inverser: fermee,
    });
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade, 'la bande validée, la cascade avance').toBeNull();
  });
});

/** VRAI quand `T` porte une clé de PLUS que `CascadeStep` : la marque du constructeur (symbole non
 *  exporté). Un constructeur qui cesserait de marquer rendrait `false` — et `tsc` refuserait le
 *  `true` ci-dessous. */
type Marquee<T> = keyof T extends keyof CascadeStep ? false : true;

describe('#1262 — marque `BuiltCascadeStep` : les constructeurs de la porte la posent', () => {
  it('`bandStep` et `choiceStep` rendent une étape MARQUÉE (vérifié par le compilateur)', () => {
    const marqueBande: Marquee<NonNullable<ReturnType<typeof bandStep>>> = true;
    const marqueChoix: Marquee<NonNullable<ReturnType<typeof choiceStep>>> = true;
    expect([marqueBande, marqueChoix]).toEqual([true, true]);
  });

  it('la marque est REQUISE : un littéral nu n’est PAS une étape mintée (refusé par le compilateur)', () => {
    // @ts-expect-error — marque absente : monter une étape à la main ne compile plus
    const nu: BuiltCascadeStep = { id: 'e', kind: 'k', label: 'L', interactive: true };
    expect(nu.id).toBe('e');
  });

  it('la marque n’existe PAS à l’exécution : une étape sérialisée traverse le JSON sans rien perdre', () => {
    const step = choiceStep({ id: 'c', kind: cleDeFixture('pick'), label: fixtureText('Choix'), actorId: 'H1', options: [{ key: 'a', label: fixtureText('A') }] })!;
    expect(JSON.parse(JSON.stringify(step))).toEqual(step);
    expect(Object.getOwnPropertySymbols(step)).toEqual([]);
  });
});
