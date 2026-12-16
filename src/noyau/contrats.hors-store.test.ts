/**
 * LES CONTRATS (MyEdO/game#7017) : l'offre d'un établissement dont le Flow pose un objectif, prise par le groupe ou par
 * une compagnie, pose son drapeau et son objectif chez son preneur, à la clé (porteur, `id`) ; la relecture
 * (`relireLesConditionsDEtat`) solde chaque objectif au contexte de son porteur : atteint, il paie au porteur le montant
 * au solde que son Effet `setObjective` a figé, débité du poseur à hauteur de ce qu'il a ; échoué à son échéance ou sans porteur, il ne
 * paie rien ; le solde se dit en fait du tour sous un tour ouvert, en ligne sinon ; l'offre exclusive se refuse tant qu'un porteur la tient, l'offre ouverte au seul porteur qui la tient.
 * Le poseur est une faction, résolue en sa compagnie au lieu du porteur ; sans elle, rien n'est posé (MyEdO/game#7115).
 *
 * Carte, établissement, offres et factions DÉCLARÉS ; compagnies et membres posés par leurs verbes (`creerLaCompagnie`,
 * `recruterLeHeros`), la faction du groupe et les positions par leurs ops (`changerDeFaction`, `deplacerCompagnie`).
 */
import { describe, expect, it } from 'vitest';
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
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyEffects, relireLesConditionsDEtat } from './combatEffects';
import { lireSave, snapshotSave } from './persistance/save';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { IdDeCompagnie } from './designations';
import type { Objective } from './etat';
import type { WorldMap } from './worldMap';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { GameOp } from '../engine/ops';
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
const LIVRAISON: Flow = { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', desc: 'Livrer', quand: { kind: 'flag', expr: 'livre' }, ...PAIE } };
/** Le contrat ouvert : pose le drapeau `pris` et l'objectif `livraison`. */
const CONTRAT: OffreDEtablissement = {
  id: 'contrat', label: 'Le contrat',
  flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'pris', value: true } }, LIVRAISON] },
};
/** L'objectif `livraison` payé `MONTANT` sans poseur, posé quelle que soit l'issue du Test qui le précède. */
const LIVRAISON_SANS_POSEUR: Flow = { kind: 'effet', effet: { type: 'setObjective', id: 'livraison', desc: 'Livrer', quand: { kind: 'flag', expr: 'livre' }, montantAuSolde: { brass: MONTANT } } };
/** Le contrat dont le Flow joue un Test, jet différé, avant de poser son objectif. */
const DIFFERE: OffreDEtablissement = {
  id: 'differe', label: 'Le contrat éprouvé',
  flow: { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: LIVRAISON_SANS_POSEUR, echec: LIVRAISON_SANS_POSEUR },
};
/** Le contrat exclusif : l'objectif `escorte`, à une heure d'échéance. */
const EXCLUSIF: OffreDEtablissement = {
  id: 'exclusif', label: 'Le contrat exclusif', exclusif: true,
  flow: { kind: 'effet', effet: { type: 'setObjective', id: 'escorte', desc: 'Escorter', afterMinutes: 60, quand: { kind: 'flag', expr: 'escorte' }, ...PAIE } },
};
/** L'offre qui remplit le contrat : pose le drapeau `livre`. */
const LIVRER: OffreDEtablissement = { id: 'livrer', label: 'Livrer', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'livre', value: true } } };

const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' },
    services: [{ id: BUREAU, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'Bureau', offres: [CONTRAT, DIFFERE, EXCLUSIF, LIVRER] }],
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
const refuse = (offre: string) => t('jouerAction.refus.offreAbsente', { action: offre });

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

describe('le poseur, une faction résolue au lieu du porteur', () => {
  it('la guilde ailleurs que la bande : l’offre réduite à son objectif se refuse, celle qui le précède d’un drapeau ne le pose pas', () => {
    const { banc, bande } = ouvrir();
    jouerLesOps(banc, { op: 'deplacerCompagnie', vers: { lieu: { id: HAMEAU } } } as GameOp);
    expect(compagnieParId(banc.getState(), bande)?.position, 'prémisse : la bande reste au Bourg').toEqual({ lieu: BOURG });
    prendre(banc, 'exclusif', bande);
    expect(banc.getState().refus?.texte).toBe(t('eff.poseurAbsent', { faction: 'La guilde' }));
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
      expect(banc.getState().refus?.texte).toBe(refuse('exclusif'));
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
    expect(banc.getState().refus?.texte).toBe(refuse('contrat'));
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

  it('sans tour ouvert : la ligne du solde, accompli ou manqué', () => {
    const { banc, bande, autre } = ouvrir();
    const entrees = solder(banc, bande, autre);
    relire(banc);
    expect(entrees.flatMap((e) => (e.sorte === 'ligne' ? [e.texte] : []))).toEqual([
      t('eff.objectifAccompli', { text: 'Livrer' }), t('eff.objectifEchoue', { text: 'Escorter' }),
    ]);
    expect(banc.getState().faitsDuTour).toEqual([]);
  });
});
