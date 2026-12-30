/**
 * LE VERBE VALIDE — le choix `dialogue.reponse` refuse tout ce que les surfaces refusent (#1869 correctif 1).
 *
 * Les gardes d'une réponse ne vivent PAS dans la fenêtre ni dans la touche : elles vivent dans le
 * VERBE, seul chemin commun du clic, du raccourci et de l'intent coop appliqué par l'hôte. Un intent
 * FORGÉ (index d'une réponse masquée, réponse trop chère) et une touche restée vive sous une modale
 * arrivent tous ici, et repartent sans rien changer.
 *
 * Contrats POSITIFS : l'état ne bouge pas (nœud, archive, bourse, pending). Le prédicat unique des portes d'une
 * réponse est `conversationRepond`.
 */
import { dialogueChoiceSchema } from '../data/schemas/defs-scenes/scene';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { t } from '../i18n';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { createHero } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { type Dialogue } from './monde/scene';
import { carteEcrite } from './worldMap';
import { avecLaPosition } from './compagnies';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { flowFromEffects } from './monde/flow';
import type { Jeu } from './etat';
import { testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const hero = (brass = 0): Combatant =>
  withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), { gold: 0, silver: 0, brass }, idsDeTest);

/** Un nœud, trois réponses : un Test, une MASQUÉE par son `when`, une PAYANTE hors de portée. */
const dlg: Dialogue = {
  id: 'd-garde', start: { id: 'n1' },
  nodes: [
    { id: 'n1', desc: '…', choix: [
      { id: 'tenter', label: 'Tenter', next: { id: 'n2' }, flow: { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } } },
      { id: 'secret', label: 'Secret', next: { id: 'n2' }, when: { kind: 'flag', expr: 'jamais' } },
      { id: 'acheter', label: 'Acheter', next: { id: 'n2' }, price: { montant: { brass: 1200 }, payeur: 'groupe' } },
    ] },
    { id: 'n2', desc: 'Suite', choix: [] },
  ],
} as Dialogue;

function monter(over: Partial<Jeu> = {}) {
  banc.setState({
    screen: 'campaign', battle: null, scene: null, mode: 'exploration', flags: {}, journal: [], pendingCascade: null,
    party: [hero(12)], dialogueHistory: [],
    dialogue: { dialogue: dlg, nodeId: 'n1', session: 1 },
    ...over,
  } as Partial<Jeu>);
}

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); monter(); });

describe('dialogue.reponse — la fenêtre de jet SUSPEND la conversation', () => {
  it('une seconde réponse sous la modale de jet n’archive rien et n’écrase pas le pending', () => {
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'tenter');
    const avant = banc.getState();
    expect(testOuvert(avant), 'le Test a bien ouvert la fenêtre de jet ORDINAIRE').toBeTruthy();
    expect(avant.dialogueHistory).toHaveLength(1);

    banc.getState().fenetreChoisir('dialogue', 'reponse', 'tenter'); // le joueur re-clique / la touche est restée vive

    const apres = banc.getState();
    expect(apres.dialogueHistory, 'un second tour archivé serait une réponse jouée deux fois').toHaveLength(1);
    expect(apres.pendingCascade, 'le Test ne doit pas être remplacé').toBe(avant.pendingCascade);
  });

});

describe('dialogue.reponse — un id que le joueur ne peut PAS choisir est refusé', () => {
  it('réponse MASQUÉE par son `when` (intent forgé) : rien n’avance', () => {
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'secret');
    expect(banc.getState().dialogue?.nodeId).toBe('n1');
    expect(banc.getState().dialogueHistory).toHaveLength(0);
  });

  it('réponse trop CHÈRE : refus SANS débit (la bourse est intacte)', () => {
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'acheter');
    expect(banc.getState().dialogue?.nodeId).toBe('n1');
    expect(toBrass(partyMoneyTotal(banc.getState)), 'le coût ne se paie pas sur un refus').toBe(avant);
    expect(banc.getState().dialogueHistory).toHaveLength(0);
  });

  it('réponse payante ACCESSIBLE : elle passe, et le coût est débité une fois', () => {
    // Contrat POSITIF opposé : la garde refuse ce qui doit l'être, et LAISSE passer le reste.
    monter({ party: [hero(2400)] });
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'acheter');
    expect(banc.getState().dialogue?.nodeId).toBe('n2');
    expect(avant - toBrass(partyMoneyTotal(banc.getState))).toBe(toBrass({ gold: 5, silver: 0, brass: 0 }));
  });

  it('id HORS de la donnée : rien n’avance', () => {
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'inconnu');
    expect(banc.getState().dialogue?.nodeId).toBe('n1');
    expect(banc.getState().dialogueHistory).toHaveLength(0);
  });
});

// LDB 22 l.64 ; CRB 046 l.5, l.89
describe('dialogue.reponse — le prix des aliments après une mauvaise récolte', () => {
  const repas = flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }] }]);
  const menu: Dialogue = {
    id: 'carte', start: { id: 'n1' },
    nodes: [{ id: 'n1', desc: 'Bienvenue.', choix: [
      { id: 'repas', label: 'Repas', price: { montant: { brass: 4 }, payeur: 'groupe' }, aliment: true, flow: repas },
      { id: 'peage', label: 'Péage', price: { montant: { brass: 4 }, payeur: 'groupe' }, flow: repas },
      { id: 'invitation', label: 'Invitation', price: { montant: { brass: 0 }, payeur: 'groupe' }, aliment: true, flow: repas },
    ] }],
  };

  /** Le bourg au Reikland, ailleurs en Ostland ; l'inconnu n'est d'aucune région. */
  const carte = carteEcrite({
    id: 'carte-des-menus', label: 'Carte', routes: [],
    regions: [{ id: 'reikland', label: 'Reikland' }, { id: 'ostland', label: 'Ostland' }],
    places: [
      { id: 'bourg', label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' }, region: { id: 'reikland' } },
      { id: 'ailleurs', label: 'Ailleurs', pos: { x: 10, y: 0 }, scene: { id: 'ailleurs' }, region: { id: 'ostland' } },
      { id: 'inconnu', label: 'Inconnu', pos: { x: 20, y: 0 }, scene: { id: 'inconnu' } },
    ],
  });

  /** Le menu ouvert au lieu `lieu`, où se tient le groupe. */
  function installerLeMenu(lieu: string, fonds = 12) {
    monter({
      scene: emptyScene(lieu, 2, 2), worldMap: carte,
      modificateursDuMarcheDIntermede: [{ source: 'mauvaise-recolte', region: regionDeTest('reikland'), prixDesAlimentsPct: 100 }],
      party: [{ ...hero(fonds), hunger: { days: 2, tests: 0, failures: 0 } }],
      dialogue: { dialogue: menu, nodeId: 'n1', session: 1 },
    });
    banc.setState((s) => avecLaPosition(s, { lieu: lieuDeTest(lieu) }));
  }

  function boutonDeReponse(id: string) {
    const s = banc.getState();
    const vue = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    return zonesDeLEcran(s, vue, fenetreADessiner(s), null, null, [])['dialogue.reponses'].find((e) => e.id === `reponse/${id}`);
  }

  it.each([
    { lieu: 'bourg', prix: 8 },
    { lieu: 'ailleurs', prix: 4 },
  ])('affiche et débite le repas au prix courant à $lieu', ({ lieu, prix }) => {
    installerLeMenu(lieu);
    expect(boutonDeReponse('repas')).toMatchObject({ libelle: `Repas ${formatMoney(fromBrass(prix))}`, refus: null });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'repas');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(12 - prix);
    expect(banc.getState().party[0].hunger).toMatchObject({ days: 0, coveredDay: true });
    expect(banc.getState().dialogueHistory).toHaveLength(1);
  });

  it('refuse la cotation régionale avant la solvabilité et laisse passer les autres réponses', () => {
    installerLeMenu('inconnu', 3);
    const avant = banc.getState();
    expect(boutonDeReponse('repas')).toMatchObject({ refus: t('refus.prixDesAlimentsRegionInconnue') });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'repas');
    expect(banc.getState().dialogue).toBe(avant.dialogue);
    expect(banc.getState().dialogueHistory).toBe(avant.dialogueHistory);
    expect(banc.getState().party).toBe(avant.party);
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(3);

    installerLeMenu('inconnu', 4);
    expect(boutonDeReponse('peage')).toMatchObject({ libelle: `Péage ${formatMoney(fromBrass(4))}`, refus: null });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'peage');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(0);
    expect(banc.getState().party[0].hunger).toMatchObject({ days: 0, coveredDay: true });

    installerLeMenu('inconnu', 0);
    expect(boutonDeReponse('invitation')).toMatchObject({ libelle: `Invitation ${formatMoney(fromBrass(0))}`, refus: null });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'invitation');
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(0);
    expect(banc.getState().party[0].hunger).toMatchObject({ days: 0, coveredDay: true });
  });

  it('un choix marqué comme aliment déclare son coût même s’il vaut zéro', () => {
    const choix = { id: 'repas', label: 'Repas', aliment: true };
    expect(dialogueChoiceSchema.safeParse(choix).success).toBe(false);
    expect(dialogueChoiceSchema.safeParse({ ...choix, price: { montant: { brass: 0 }, payeur: 'groupe' } }).success).toBe(true);
  });
});

describe('dialogue.reponse — le siège qui ne DÉCIDE pas n’avance rien', () => {
  it('invité coop hors décision : le verbe refuse (le snapshot n’a rien à écraser)', () => {
    monter({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1, gmSeat: 0 } as Jeu['net'] });
    banc.getState().fenetreChoisir('dialogue', 'reponse', 'tenter');
    expect(banc.getState().dialogue?.nodeId).toBe('n1');
    expect(testOuvert(banc.getState())).toBeNull();
    expect(banc.getState().dialogueHistory).toHaveLength(0);
  });
});
