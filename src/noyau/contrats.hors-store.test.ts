/**
 * LES CONTRATS (MyEdO/game#7017) : l'offre d'un établissement dont le Flow pose un objectif, prise par le groupe ou par
 * une compagnie, pose son drapeau et son objectif chez son preneur, à la clé (porteur, `id`) ; la relecture
 * (`relireLesConditionsDEtat`) solde chaque objectif au contexte de son porteur : atteint, il paie au porteur le montant
 * au solde que son Effet `setObjective` a figé, débité du poseur à hauteur de ce qu'il a ; échoué à son échéance ou sans porteur, il ne
 * paie rien ; le solde se dit en fait du tour sous un tour ouvert, en ligne sinon ; l'offre exclusive se refuse tant qu'un porteur la tient, l'offre ouverte au seul porteur qui la tient.
 * Un contrat à `when` qui s'ouvre au groupe se dit une fois au journal (`contrat-offert`, MyEdO/game#7018) ; une compagnie
 * de l'IA au but `servir` marche au lieu d'un contrat qui lui est ouvert, le prend et le remplit, l'or de la partie gardé.
 * Le poseur est une faction, résolue en sa compagnie au lieu du porteur ; sans elle, rien n'est posé (MyEdO/game#7115).
 *
 * Carte, établissement, offres et factions DÉCLARÉS ; compagnies et membres posés par leurs verbes (`creerLaCompagnie`,
 * `recruterLeHeros`), la faction du groupe et les positions par leurs ops (`changerDeFaction`, `deplacerCompagnie`).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { premierTour } from './tourDeCampagne';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import { compagnieParId, ID_DE_LA_COMPAGNIE_DU_GROUPE, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { orDeLaPartie } from './bourseFlow';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { resoudreLeTour } from '../bancDeLExpedition.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { offresDesObjets } from './lieuFlow';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { COMBAT_DE_ROUTE, CONQUERANTS, ENTREES, REGLAGE, jeu, poserSous, sceneDu } from './tourDeCampagne.testkit';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { GameOp } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyEffects, relireLesConditionsDEtat, runFlow } from './combatEffects';
import { lireSave, snapshotSave } from './persistance/save';
import { garanti } from '../lib/garanti';
import { entreeDePiste } from '../engine/journal';
import type { IdDeCompagnie } from './designations';
import type { Objective } from './etat';
import type { WorldMap } from './worldMap';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';

const SORTE = 'bureau-de-test';
const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Bureau de test' }], ...LIVRE_DES_FACTIONS });
const BOURG = lieuDeTest('bourg');
const HAMEAU = lieuDeTest('hameau');
const BUREAU = etablissementDeTest('bureau');
const MONTANT = 30;
const BOURSE = 100;

/** Ce que paie un contrat au solde atteint : `MONTANT`, payé par la compagnie de la guilde au lieu du porteur. */
const PAIE = { poseur: { faction: { id: GUILDE } }, montantAuSolde: { brass: MONTANT } };
/** L'objectif `livraison` du contrat, atteint au drapeau `livre`. */
const LIVRAISON: Flow = { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', titre: 'Livrer', desc: 'Livrer', quand: { kind: 'flag', expr: 'livre' }, ...PAIE } };
/** Le contrat ouvert : pose le drapeau `pris` et l'objectif `livraison`. */
const CONTRAT: OffreDEtablissement = {
  id: 'contrat', label: 'Le contrat',
  flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'pris', value: true } }, LIVRAISON] },
};
/** L'objectif `livraison` payé `MONTANT` sans poseur, posé quelle que soit l'issue du Test qui le précède. */
const LIVRAISON_SANS_POSEUR: Flow = { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', titre: 'Livrer', desc: 'Livrer', quand: { kind: 'flag', expr: 'livre' }, montantAuSolde: { brass: MONTANT } } };
/** Le contrat dont le Flow joue un Test, jet différé, avant de poser son objectif. */
const DIFFERE: OffreDEtablissement = {
  id: 'differe', label: 'Le contrat éprouvé',
  flow: { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: LIVRAISON_SANS_POSEUR, echec: LIVRAISON_SANS_POSEUR },
};
/** Le contrat exclusif : l'objectif `escorte`, à une heure d'échéance. */
const EXCLUSIF: OffreDEtablissement = {
  id: 'exclusif', label: 'Le contrat exclusif', exclusif: true,
  flow: { kind: 'effet', effet: { type: 'setObjective', id: 'escorte', titre: 'Escorter', desc: 'Escorter', afterMinutes: 60, quand: { kind: 'flag', expr: 'escorte' }, ...PAIE } },
};
/** L'offre qui remplit le contrat : pose le drapeau `livre`. */
const LIVRER: OffreDEtablissement = { id: 'livrer', label: 'Livrer', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'livre', value: true } } };
/** Le contrat ouvert au drapeau `besoin` : l'objectif `chasse`. */
const BESOIN: OffreDEtablissement = {
  id: 'besoin', label: 'Le besoin', when: { kind: 'flag', expr: 'besoin' }, refus: { texte: 'Pas encore de besoin.' },
  flow: { kind: 'effet', effet: { type: 'setObjective', id: 'chasse', titre: 'Chasser', desc: 'Chasser', quand: { kind: 'flag', expr: 'chasse' }, ...PAIE } },
};

/** Le contrat `prime` : atteint au drapeau `livre`, échu en une heure ; son solde joue `auSolde`, qui pose le drapeau
 *  `recompense` chez son porteur. MyEdO/game#7093 */
const PRIME: OffreDEtablissement = {
  id: 'prime', label: 'La prime',
  flow: { kind: 'effet', effet: { type: 'setObjective', id: 'prime', titre: 'Primer', desc: 'Primer', afterMinutes: 60, quand: { kind: 'flag', expr: 'livre' },
    auSolde: { kind: 'effet', effet: { type: 'setFlag', flag: 'recompense', value: true } } } },
};

/** L'offre qui donne un objet. MyEdO/game#7312 */
const DON: OffreDEtablissement = { id: 'don', label: 'Le don', flow: { kind: 'effet', effet: { type: 'giveTrapping', custom: 'Plan' } } };

const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
    services: [{ id: BUREAU, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'Bureau', offres: [CONTRAT, DIFFERE, EXCLUSIF, LIVRER, BESOIN, PRIME, DON] }],
  }, { id: HAMEAU, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-bourg' } }],
};

/** Le banc au Bourg : le groupe `a1`, de la guilde, la compagnie `bande` avec `b1`, la compagnie `autre` avec `c1`, chacun
 *  à `BOURSE` sous de cuivre. */
function ouvrir(): { banc: Banc; bande: IdDeCompagnie; autre: IdDeCompagnie } {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tientUneReserve: true } });
  const g = banc.getState;
  const scene = emptyScene('scene-bourg', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  g().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, projet: null });
  g().recruterLeHeros(engage('a1'));
  const compagnie = (label: string, membre: string): IdDeCompagnie => {
    g().creerLaCompagnie(label);
    const id = g().compagnies[g().compagnies.length - 1]!.id;
    g().recruterLeHeros(engage(membre), id);
    return id;
  };
  const bande = compagnie('Bande', 'b1');
  const autre = compagnie('Autre', 'c1');
  banc.setState((s) => ecrireActeur(s, ['a1', 'b1', 'c1'], (h) => withBourseMoney(h, fromBrass(BOURSE), idsDeTest)));
  jouerLesOps(banc, { op: 'changerDeFaction', faction: { id: GUILDE } } as GameOp);
  return { banc, bande, autre };
}

/** Joue les ops du monde `ops` au groupe. */
const jouerLesOps = (banc: Banc, ...ops: GameOp[]) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops }]);

const bourse = (banc: Banc, id: string): number => toBrass(bourseOf(garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros));
const porteur = (o: Objective) => (o.porteur && 'compagnie' in o.porteur ? o.porteur.compagnie : 'partie');
const pile = (banc: Banc) => banc.getState().objectives.map((o) => [porteur(o), o.id]);
const archive = (banc: Banc) => banc.getState().objectifsSoldes.map((o) => [porteur(o), o.id, o.issue ?? 'atteint']);
const relire = (banc: Banc) => relireLesConditionsDEtat(banc.getState, banc.setState);
const prendre = (banc: Banc, offre: string, compagnie?: IdDeCompagnie) => banc.getState().prendreLOffre(BUREAU, offre, compagnie);
const refuse = (action: string) => ({ motif: 'offreAbsente', action });

describe('la prise d’un contrat pose l’objectif chez son preneur', () => {
  it('la compagnie `bande` prend le contrat : son drapeau et son objectif sont les siens, la partie intacte', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'contrat', bande);
    expect(banc.getState().refus).toBeNull();
    expect(compagnieParId(banc.getState(), bande)?.flags).toEqual({ pris: true });
    expect(banc.getState().flags).not.toHaveProperty('pris');
    expect(pile(banc)).toEqual([[bande, 'livraison']]);
    expect(banc.getState().objectives[0]).toMatchObject({ poseur: ID_DE_LA_COMPAGNIE_DU_GROUPE, montantAuSolde: MONTANT });
  });

  it('la compagnie du groupe, nommée, prend pour la partie : objectif sans porteur', () => {
    const { banc } = ouvrir();
    prendre(banc, 'contrat', banc.getState().compagnieDuGroupe);
    expect(pile(banc)).toEqual([['partie', 'livraison']]);
    expect(banc.getState().flags).toMatchObject({ pris: true });
  });

  it('deux compagnies prennent le contrat ouvert : deux objectifs, chacun soldé à son contexte, archivé une fois', () => {
    const { banc, bande, autre } = ouvrir();
    prendre(banc, 'contrat', bande);
    prendre(banc, 'contrat', autre);
    expect(pile(banc)).toEqual([[bande, 'livraison'], [autre, 'livraison']]);
    prendre(banc, 'livrer', bande);
    relire(banc);
    expect(pile(banc), 'le drapeau `livre` de la bande ne solde pas l’objectif de l’autre').toEqual([[autre, 'livraison']]);
    relire(banc);
    expect(archive(banc)).toEqual([[bande, 'livraison', 'atteint']]);
  });
});

describe('le paiement au solde', () => {
  it('atteint : la bourse du poseur baisse de ce que gagne le premier membre du porteur, l’or total conservé', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'contrat', bande);
    prendre(banc, 'livrer', bande);
    relire(banc);
    expect([bourse(banc, 'a1'), bourse(banc, 'b1'), bourse(banc, 'c1')]).toEqual([BOURSE - MONTANT, BOURSE + MONTANT, BOURSE]);
  });

  it('le Flow joue un Test différé avant de poser l’objectif : le montant figé au jet résolu, payé au solde', () => {
    const { banc } = ouvrir();
    prendre(banc, 'differe');
    expect(banc.getState().pendingTest, 'le jet attend son geste').not.toBeNull();
    expect(pile(banc)).toEqual([]);
    banc.getState().jetLancer('test');
    banc.getState().jetValider('test');
    expect(banc.getState().objectives).toMatchObject([{ id: 'livraison', montantAuSolde: MONTANT }]);
    prendre(banc, 'livrer');
    relire(banc);
    expect(bourse(banc, 'a1')).toBe(BOURSE + MONTANT);
  });

  it('l’objet donné à une compagnie va à son membre, sans fenêtre de butin, le groupe sans rien (MyEdO/game#7312)', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'don', bande);
    expect(banc.getState().refus).toBeNull();
    expect(banc.getState().pendingLoot).toBeNull();
    const portent = ['a1', 'b1', 'c1'].filter((id) => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros.items?.some((i) => i.label === 'Plan'));
    expect(portent).toEqual(['b1']);
  });

  it('le don à une compagnie ne se refuse pas quand le groupe engagé est vide (MyEdO/game#7312)', () => {
    const { banc, bande } = ouvrir();
    banc.getState().mettreEnReserve('a1');
    expect(banc.getState().party).toEqual([]);
    prendre(banc, 'don', bande);
    expect(banc.getState().refus).toBeNull();
  });

  it('le Test d’une prise par une compagnie se joue par son membre, aux dés du monde sans siège, et son objectif est le sien', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'differe', bande);
    expect(banc.getState().pendingTest, 'aucun siège ne tient le membre : le jet se résout d’office').toBeNull();
    expect(pile(banc)).toEqual([[bande, 'livraison']]);
    expect(banc.getState().objectives[0]?.montantAuSolde).toBe(MONTANT);
  });

  it('poseur insolvable : payé de ce qu’il a, le reste perdu', () => {
    const { banc, bande } = ouvrir();
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, fromBrass(10), idsDeTest)));
    prendre(banc, 'contrat', bande);
    prendre(banc, 'livrer', bande);
    relire(banc);
    expect([bourse(banc, 'a1'), bourse(banc, 'b1')]).toEqual([0, BOURSE + 10]);
  });

  it('échéance passée : échoué, archivé avec son issue, rien payé', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'exclusif', bande);
    banc.getState().avancerLeTemps(120);
    relire(banc);
    expect(pile(banc)).toEqual([]);
    expect(archive(banc)).toEqual([[bande, 'escorte', 'echoue']]);
    expect([bourse(banc, 'a1'), bourse(banc, 'b1')]).toEqual([BOURSE, BOURSE]);
  });

  it('porteur dissous : échoué à la relecture suivante, rien payé', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'contrat', bande);
    banc.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id !== bande) }));
    relire(banc);
    expect(archive(banc)).toEqual([[bande, 'livraison', 'echoue']]);
    expect(bourse(banc, 'a1')).toBe(BOURSE);
  });
});

describe('le Flow `auSolde` d’un objectif (MyEdO/game#7093)', () => {
  /** Le drapeau `recompense` de la compagnie `compagnie`, de la partie sans elle. */
  const recompense = (banc: Banc, compagnie?: IdDeCompagnie) =>
    (compagnie ? compagnieParId(banc.getState(), compagnie)?.flags : banc.getState().flags)?.recompense ?? false;

  it('atteint par une compagnie : joué une fois, au contexte de son porteur, la partie intacte', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'prime', bande);
    prendre(banc, 'livrer', bande);
    relire(banc);
    expect(archive(banc)).toEqual([[bande, 'prime', 'atteint']]);
    expect([recompense(banc, bande), recompense(banc)]).toEqual([true, false]);
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === bande ? { ...c, flags: { ...c.flags, recompense: false } } : c)) }));
    relire(banc);
    expect(recompense(banc, bande), 'archivé, il ne se rejoue pas').toBe(false);
  });

  it('atteint par la partie : joué au contexte du groupe', () => {
    const { banc } = ouvrir();
    prendre(banc, 'prime');
    prendre(banc, 'livrer');
    relire(banc);
    expect(recompense(banc)).toBe(true);
  });

  it('échoué à son échéance : jamais joué', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'prime', bande);
    banc.getState().avancerLeTemps(120);
    relire(banc);
    expect(archive(banc)).toEqual([[bande, 'prime', 'echoue']]);
    expect(recompense(banc, bande)).toBe(false);
  });
});

describe('le poseur, une faction résolue au lieu du porteur', () => {
  it('la guilde ailleurs que la bande : l’offre réduite à son objectif se refuse, celle qui le précède d’un drapeau ne le pose pas', () => {
    const { banc, bande } = ouvrir();
    jouerLesOps(banc, { op: 'deplacerCompagnie', vers: { lieu: { id: HAMEAU } } } as GameOp);
    expect(compagnieParId(banc.getState(), bande)?.position, 'prémisse : la bande reste au Bourg').toEqual({ lieu: BOURG });
    prendre(banc, 'exclusif', bande);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'poseurAbsent', faction: { id: 'guilde-de-fixture' } });
    prendre(banc, 'contrat', bande);
    expect(compagnieParId(banc.getState(), bande)?.flags, 'le drapeau du contrat posé').toEqual({ pris: true });
    expect(pile(banc), 'aucun objectif sans poseur résolu').toEqual([]);
  });

  it('la compagnie de la guilde au lieu de la bande paie, et non une autre de la même faction ailleurs', () => {
    const { banc, bande, autre } = ouvrir();
    jouerLesOps(banc, { op: 'changerDeFaction', compagnie: { id: autre }, faction: { id: GUILDE } } as GameOp, { op: 'deplacerCompagnie', vers: { lieu: { id: HAMEAU } } } as GameOp);
    prendre(banc, 'contrat', bande);
    expect(banc.getState().objectives[0], 'la guilde du Bourg, l’autre, pose').toMatchObject({ poseur: autre, montantAuSolde: MONTANT });
    prendre(banc, 'livrer', bande);
    relire(banc);
    expect([bourse(banc, 'a1'), bourse(banc, 'b1'), bourse(banc, 'c1')]).toEqual([BOURSE, BOURSE + MONTANT, BOURSE - MONTANT]);
  });
});

describe('exclusif ou ouvert : un refus dérivé de la pile', () => {
  it('l’offre exclusive se refuse à tous tant qu’un porteur la tient, et se rouvre une fois soldée', () => {
    const { banc, bande, autre } = ouvrir();
    prendre(banc, 'exclusif', bande);
    for (const compagnie of [autre, bande, undefined]) {
      prendre(banc, 'exclusif', compagnie);
      expect(banc.getState().refus?.raison).toEqual(refuse('Le contrat exclusif'));
    }
    expect(pile(banc)).toEqual([[bande, 'escorte']]);
    banc.getState().avancerLeTemps(120);
    relire(banc);
    prendre(banc, 'exclusif', autre);
    expect(pile(banc)).toEqual([[autre, 'escorte']]);
  });

  it('l’offre ouverte se refuse au seul porteur qui la tient', () => {
    const { banc, bande, autre } = ouvrir();
    prendre(banc, 'contrat', bande);
    prendre(banc, 'contrat', bande);
    expect(banc.getState().refus?.raison).toEqual(refuse('Le contrat'));
    prendre(banc, 'contrat', autre);
    prendre(banc, 'contrat');
    expect(pile(banc)).toEqual([[bande, 'livraison'], [autre, 'livraison'], ['partie', 'livraison']]);
  });
});

describe('la partie et les porteurs', () => {
  it('`clearObjective` sans id solde la partie, les objectifs portés restent', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'contrat');
    prendre(banc, 'contrat', bande);
    applyEffects(banc.getState, banc.setState, [{ type: 'clearObjective' }]);
    expect(pile(banc)).toEqual([[bande, 'livraison']]);
    expect(archive(banc)).toEqual([['partie', 'livraison', 'atteint']]);
  });

  it('la save refuse un objectif dont le porteur nomme une compagnie absente', () => {
    const { banc, bande } = ouvrir();
    prendre(banc, 'contrat', bande);
    const lue = (data: object) => lireSave(JSON.stringify({ ...snapshotSave(banc.getState(), '2026-12-16T00:00:00Z'), data }), null, CATALOGUE);
    const save = snapshotSave(banc.getState(), '2026-12-16T00:00:00Z');
    expect(typeof lue(save.data)).not.toBe('string');
    expect(lue({ ...save.data, compagnies: save.data.compagnies.filter((c) => c.id !== bande) })).toBe('sceneInvalide');
  });
});

describe('le solde se dit au journal', () => {
  /** La bande remplit le contrat, l'autre manque l'exclusif, relus ensemble ; les entrées écrites par la relecture. */
  function solder(banc: Banc, bande: IdDeCompagnie, autre: IdDeCompagnie) {
    prendre(banc, 'contrat', bande);
    prendre(banc, 'exclusif', autre);
    prendre(banc, 'livrer', bande);
    banc.getState().avancerLeTemps(120);
    return capterLesEntrees(banc);
  }

  it('sous un tour de campagne ouvert : un fait du tour structuré par solde, sans ligne', () => {
    const { banc, bande, autre } = ouvrir();
    const entrees = solder(banc, bande, autre);
    banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
    relire(banc);
    expect(banc.getState().faitsDuTour.map((f) => f.fait)).toEqual([
      { genre: 'objectif-rempli', numero: 1, porteur: { id: bande, nom: 'Bande' }, objectif: { id: 'livraison', nom: 'Livrer' }, paye: MONTANT, enEntier: true },
      { genre: 'objectif-echoue', numero: 1, porteur: { id: autre, nom: 'Autre' }, objectif: { id: 'escorte', nom: 'Escorter' } },
    ]);
    expect(entrees.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(typeof lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')), null, CATALOGUE), 'la save garde ces faits').not.toBe('string');
  });

  it('sans tour ouvert : la piste du solde, accompli ou manqué', () => {
    const { banc, bande, autre } = ouvrir();
    const entrees = solder(banc, bande, autre);
    relire(banc);
    expect(entrees.filter((e) => e.sorte === 'piste')).toEqual([
      entreeDePiste({ genre: 'objectif', issue: 'accompli', objectif: { id: 'livraison', nom: 'Livrer' }, porteur: { id: bande, nom: 'Bande' } }),
      entreeDePiste({ genre: 'objectif', issue: 'echoue', objectif: { id: 'escorte', nom: 'Escorter' }, porteur: { id: autre, nom: 'Autre' } }),
    ]);
    expect(banc.getState().faitsDuTour).toEqual([]);
  });
});

describe('le fait « contrat offert » (MyEdO/game#7018)', () => {
  const besoin = (banc: Banc, value = true) => applyEffects(banc.getState, banc.setState, [{ type: 'setFlag', flag: 'besoin', value }]);
  const sousUnTour = (banc: Banc) => banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
  const offerts = (banc: Banc) => banc.getState().faitsDuTour.filter((f) => f.fait.genre === 'contrat-offert').map((f) => f.fait.genre === 'contrat-offert' && f.fait.contrat.id);
  const MEMOIRE = [{ lieu: BOURG, etablissement: BUREAU, offre: 'besoin' }];

  it('hors d’un tour, son `when` devenu vrai le met en mémoire sans rien écrire au journal, jamais une offre sans `when`', () => {
    const { banc } = ouvrir();
    relire(banc);
    expect(banc.getState().contratsOffertsAuGroupe, 'ni le contrat sans `when`, ni le besoin fermé').toEqual([]);
    besoin(banc);
    const entrees = capterLesEntrees(banc);
    relire(banc);
    relire(banc);
    expect([banc.getState().contratsOffertsAuGroupe, entrees]).toEqual([MEMOIRE, []]);
  });

  it('sous un tour ouvert, se dit une fois quand son `when` devient vrai, jamais pour une offre sans `when`', () => {
    const { banc } = ouvrir();
    sousUnTour(banc);
    relire(banc);
    expect(offerts(banc)).toEqual([]);
    besoin(banc);
    relire(banc);
    relire(banc);
    expect(offerts(banc)).toEqual(['besoin']);
  });

  it('refermé, il sort de la mémoire ; rouvert, il y rentre, hors d’un tour sans rien écrire, sous un tour ouvert dit de nouveau', () => {
    const { banc } = ouvrir();
    const ecrites: ReturnType<typeof capterLesEntrees> = [];
    const relue = (value: boolean) => {
      besoin(banc, value);
      const entrees = capterLesEntrees(banc);
      relire(banc);
      ecrites.push(...entrees);
      return banc.getState().contratsOffertsAuGroupe;
    };
    const cycle = () => expect([relue(true), relue(false), relue(true), relue(false)]).toEqual([MEMOIRE, [], MEMOIRE, []]);
    cycle();
    expect(ecrites, 'hors d’un tour, rien au journal').toEqual([]);
    sousUnTour(banc);
    cycle();
    expect(offerts(banc)).toEqual(['besoin', 'besoin']);
  });

  it('déjà ouvert quand la partie s’ouvre, sa première relecture le met en mémoire, hors d’un tour sans rien écrire', () => {
    const { banc } = ouvrir();
    besoin(banc);
    const entrees = capterLesEntrees(banc);
    relire(banc);
    expect([banc.getState().contratsOffertsAuGroupe, entrees]).toEqual([MEMOIRE, []]);
  });

  it('la main passée au siège 1 puis revenue, le contrat déjà dit au siège 0 ne se redit pas (MyEdO/game#5325)', () => {
    const { banc, bande } = ouvrir();
    sousUnTour(banc);
    besoin(banc);
    relire(banc);
    expect(offerts(banc)).toEqual(['besoin']);
    banc.getState().ouvrirLaTableAuMemeEcran(['Marc', 'Anna']);
    banc.getState().affecterLaCompagnieAuSiege(bande, 1);
    banc.getState().ouvrirLeLieu();
    banc.getState().passerLaMain(1);
    relire(banc);
    expect([banc.getState().compagnieDuGroupe, banc.getState().contratsOffertsAuGroupe, offerts(banc)], 'Anna hérite du besoin posé avant la table').toEqual([bande, MEMOIRE, ['besoin']]);
    banc.getState().passerLaMain(0);
    relire(banc);
    expect([banc.getState().net.mySeat, banc.getState().contratsOffertsAuGroupe, offerts(banc)]).toEqual([0, MEMOIRE, ['besoin']]);
  });

  it('ouvert au siège 0 sous la main du siège 1, le contrat se dit au siège 0 dès qu’il la retrouve (MyEdO/game#5325)', () => {
    const { banc, bande } = ouvrir();
    sousUnTour(banc);
    banc.getState().ouvrirLaTableAuMemeEcran(['Marc', 'Anna']);
    banc.getState().affecterLaCompagnieAuSiege(bande, 1);
    banc.getState().ouvrirLeLieu();
    banc.getState().passerLaMain(1);
    runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'setFlag', flag: 'besoin', value: true } }, 'Besoin', undefined, { heroId: 'a1' });
    relire(banc);
    expect(offerts(banc), 'Anna n’en sait rien').toEqual([]);
    banc.getState().passerLaMain(0);
    relire(banc);
    expect([banc.getState().contratsOffertsAuGroupe, offerts(banc)]).toEqual([MEMOIRE, ['besoin']]);
  });

  it('sous un tour de campagne ouvert : un fait du tour qui nomme le contrat, l’établissement et le lieu, que la save garde', () => {
    const { banc } = ouvrir();
    banc.setState((s) => ({ reglageDuTour: { duree: 480, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(s.gameTime, 1) }));
    besoin(banc);
    relire(banc);
    expect(banc.getState().faitsDuTour.map((f) => f.fait)).toEqual([
      { genre: 'contrat-offert', numero: 1, contrat: { id: 'besoin', nom: 'Le besoin' }, etablissement: { id: BUREAU, nom: 'Bureau' }, lieu: { id: BOURG, nom: 'Bourg' } },
    ]);
    const relue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-16T00:00:00Z')), null, CATALOGUE);
    expect(typeof relue === 'string' ? relue : relue.data.contratsOffertsAuGroupe).toEqual([{ lieu: BOURG, etablissement: BUREAU, offre: 'besoin' }]);
  });
});

/** LE TOUR : le Bourg, au bureau qui offre un contrat à `when` posé par le groupe, et le Hameau, à 4 km à pied. */
describe('le but `servir` d’une compagnie de l’IA (MyEdO/game#7018)', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'lieux-services.json': [...(BIBLIOTHEQUE['lieux-services.json'] as unknown[]), { id: SORTE, type: 'lieux-services', label: 'Bureau de test' }], 'factions.json': LIVRE_DES_FACTIONS['factions.json'] } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  /** Le contrat de la mission, ouvert tant que le drapeau `clos` n'est pas posé : son Flow pose `pris` et l'objectif
   *  `mission`, atteint à `pris`, que la guilde paie `MONTANT` (`PAIE`). */
  const MISSION: OffreDEtablissement = {
    id: 'mission', label: 'La mission', when: { kind: 'not', of: { kind: 'flag', expr: 'clos' } }, refus: { texte: 'Close.' },
    flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'pris', value: true } }, { kind: 'effet', effet: { type: 'setObjective', id: 'mission', titre: 'Mission', desc: 'Mission', quand: { kind: 'flag', expr: 'pris' }, ...PAIE } }] },
  };
  const carteDuTour: WorldMap = {
    id: 'carte', label: 'Carte',
    places: [{ ...CARTE.places[0]!, services: [{ ...CARTE.places[0]!.services![0]!, offres: [MISSION] }] }, { id: HAMEAU, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: `scene-${HAMEAU}` } }],
    routes: [{ id: 'route-du-hameau', a: { id: BOURG }, b: { id: HAMEAU }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
  };
  /** Les servants : au seul but `servir`. */
  const SERVANTS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { servir: 1 }, portee: 10 } };

  function lancer(worldMap = carteDuTour, narratif: Partial<NarratifBlock> = {}): PartieAuGroupe {
    const scenes = [BOURG, HAMEAU, 'route'].map((l) => sceneDu(l));
    return ouvrirLeLancement({ ...ENTREES } as typeof ENTREES, { ...jeu(REGLAGE), profilsDeCompagnie: { servants: SERVANTS } } as JeuOuvert,
      () => lancementDuProjet({ scenes, worldMap, narratif: { ...emptyNarratif(), ...narratif } }, [], scenes[0].id, null), () => {});
  }
  const leFait = (o: PartieAuGroupe, genre: string) => o.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === genre).map(({ fait }) => fait);

  it('au Hameau, elle marche au Bourg au but `servir`, y prend le contrat au tour suivant et le remplit : le groupe, de la guilde, paie, l’or de la partie ne bouge pas', () => {
    const o = lancer();
    try {
      const servants = poserSous(o, 'Servants', ['s1'], HAMEAU, null, 'servants');
      o.partie.etat().recruterLeHeros(engage('a1'));
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'a1', ops: [{ op: 'money', montant: { brass: BOURSE } } as GameOp] } } });
      o.partie.etat().fenetreFermer('butin');
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'changerDeFaction', faction: { id: GUILDE } } as GameOp] } } });
      o.partie.etat().ouvrirLeLieu();
      const bourseDe = (id: string) => toBrass(bourseOf(garanti(placeDuHeros(o.partie.etat(), id), id, 'héros placé').heros));
      const avant = { a1: bourseDe('a1'), s1: bourseDe('s1'), or: orDeLaPartie(o.partie.etat()) };
      resoudreLeTour(o);
      expect(leFait(o, 'ordre')).toContainEqual(expect.objectContaining({ compagnie: expect.objectContaining({ id: servants }), but: 'servir', cible: expect.objectContaining({ id: BOURG }) }));
      expect(compagnieParId(o.partie.etat(), servants)?.position?.lieu).toBe(BOURG);
      expect(o.partie.etat().objectives, 'pas encore pris').toEqual([]);
      resoudreLeTour(o);
      expect(o.partie.etat().objectifsSoldes.map((x) => [porteur(x), x.id, x.issue ?? 'atteint'])).toEqual([[servants, 'mission', 'atteint']]);
      expect({ a1: bourseDe('a1'), s1: bourseDe('s1'), or: orDeLaPartie(o.partie.etat()) }).toEqual({ a1: avant.a1 - MONTANT, s1: avant.s1 + MONTANT, or: avant.or });
      expect(leFait(o, 'contrat-offert'), 'le contrat ouvert au groupe se dit une fois').toHaveLength(1);
    } finally { o.partie.fermer(); }
  }, 60_000);

  /** L'objet que cherche un objectif, l'état qui le dit vendu et son prix. MyEdO/game#7312 */
  const PLAN = 'plan-de-test';
  const VENTE = 'vente-du-plan';
  const PRIX = 20;
  const NARRATIF = {
    objets: [objetDeCampagne({ id: PLAN, label: 'Plan' }, CATALOGUE)],
    etats: [{ id: VENTE, label: 'La vente du plan', maison: 'MyEdO/game#7312', forme: { kind: 'enum', valeurs: [{ id: 'vendu', label: 'Vendu' }] } }],
  } satisfies Partial<NarratifBlock>;
  /** Le contrat dont l'objectif demande de détenir le plan. */
  const QUETE: OffreDEtablissement = {
    ...MISSION, when: { kind: 'not', of: { kind: 'flag', expr: 'pris' } },
    flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'pris', value: true } }, { kind: 'effet', effet: { type: 'setObjective', id: 'quete', titre: 'Quête', desc: 'Quête', quand: { kind: 'hasItem', objet: { id: PLAN } } } }] },
  };
  /** Le plan, vendu une fois pour toute la partie. */
  const ACHAT: OffreDEtablissement = {
    id: 'achat', label: 'Acheter le plan', negoce: 'achat', prix: { montant: { brass: PRIX }, payeur: 'groupe' },
    when: { kind: 'not', of: { kind: 'etat', etat: VENTE, value: 'vendu' } }, refus: { texte: 'Vendu.' },
    flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'giveTrapping', objet: { id: PLAN } } }, { kind: 'effet', effet: { type: 'poserEtat', etat: VENTE, valeur: 'vendu' } }] },
  };
  const carteDuPlan: WorldMap = {
    ...carteDuTour,
    places: carteDuTour.places.map((p) => ({ ...p, services: [{ ...CARTE.places[0]!.services![0]!, offres: [p.id === BOURG ? QUETE : ACHAT] }] })),
  };

  it('un objectif lui demande un objet : elle marche au lieu dont une offre le donne, l’achète de sa bourse, solde l’objectif, et la vente se ferme à tous (MyEdO/game#7312)', () => {
    const o = lancer(carteDuPlan, NARRATIF);
    try {
      const servants = poserSous(o, 'Servants', ['s1'], BOURG, null, 'servants');
      o.partie.etat().recruterLeHeros(engage('a1'));
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 's1', ops: [{ op: 'money', montant: { brass: BOURSE } } as GameOp] } } });
      o.partie.etat().ouvrirLeLieu();
      const membre = () => garanti(placeDuHeros(o.partie.etat(), 's1'), 's1', 'héros placé').heros;
      const avant = toBrass(bourseOf(membre()));
      for (let i = 0; i < 4 && !o.partie.etat().objectifsSoldes.length; i++) resoudreLeTour(o);
      expect(o.partie.etat().objectifsSoldes.map((x) => [porteur(x), x.id, x.issue ?? 'atteint'])).toEqual([[servants, 'quete', 'atteint']]);
      expect(compagnieParId(o.partie.etat(), servants)?.position?.lieu).toBe(HAMEAU);
      expect(membre().items?.some((i) => i.trappingId === PLAN)).toBe(true);
      expect(toBrass(bourseOf(membre()))).toBeLessThan(avant);
      expect(o.partie.etat().etats).toEqual({ [VENTE]: 'vendu' });
      expect(offresDesObjets(o.partie.etat(), HAMEAU, servants, [PLAN]), 'vendu une fois, vendu pour tous').toEqual([]);
    } finally { o.partie.fermer(); }
  }, 60_000);
});
