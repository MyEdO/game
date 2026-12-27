/**
 * LES FINS D'UNE CAMPAGNE (MyEdO/game#7432) : `narratif.clotures`, relues au monde entier (`relireLesConditionsDEtat`),
 * jamais dans la partie dérivée d'une rencontre ; leur tenue (`Jeu.finsTenues`) ; l'arrêt des tours après la fin.
 */
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type PartieAuGroupe, type PartieOuverte } from './partie';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './catalogue';
import { finDeCampagneEnScene } from './recit';
import { jouerLeTourDeCampagne, ouvrirLaRencontre } from './tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { bourseOf } from '../engine/bourse';
import { MINUTES_PER_DAY } from '../engine/clock';
import { lancementDuProjet } from '../noyau/lancementDeScenario';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { lireSave, snapshotSave } from '../noyau/persistance/save';
import { effectifDeLaCompagnie } from '../noyau/compagnies';
import { gesteDeResoudreLeTour } from '../noyau/tourDeCampagne/sieges';
import { rapportDeLaRencontre } from '../noyau/tourDeCampagne/rencontre';
import { runFlow } from '../noyau/effets/effets';
import { jeuBranche } from '../noyau/branchement';
import { t } from '../i18n';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { ClotureBlock } from '../data/schemas/defs-scenes/narratif';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { A, C, E, ENTREES, JEU, LIEUX, REGLAGE, carte, poserSous, sceneDu } from '../noyau/tourDeCampagne.testkit';
import { avecSesReprises, resoudreAuSiege } from '../tourAuSiege.testkit';

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const drapeau = (expr: string): ConditionCondCtx => ({ kind: 'flag', expr });
const lever = (flag: string, value = true): Effect => ({ type: 'setFlag', flag, value });
const fin = (id: string, when: ConditionCondCtx = drapeau(id), over: Partial<ClotureBlock> = {}): ClotureBlock => ({ id, when, titre: `Fin ${id}`, ...over });
/** Aucune compagnie de la ligue en A : fausse au monde où l'une s'y tient, vraie sans elle. */
const LIGUE_ABSENTE_DE_A: ConditionCondCtx = { kind: 'not', of: { kind: 'presente', lieu: { lieu: { id: A } }, faction: { id: LIGUE } } };
/** La tenue d'une fin : deux tours du réglage. */
const TENUE = 2 * REGLAGE.duree;

/** Le monde du tour aux fins `clotures`, fermé à la fin du test. */
function monde(...clotures: ClotureBlock[]): PartieOuverte {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES }, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: { ...emptyNarratif(), clotures } }, [], scenes[0].id, null), () => {});
  onTestFinished(() => o.partie.fermer());
  return o;
}
const jouer = (o: PartieAuGroupe, ...effets: Effect[]) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: { kind: 'sequence', etapes: effets.map((effet) => ({ kind: 'effet', effet })) } }).refus).toBeUndefined();
const recap = (o: PartieAuGroupe) => o.partie.etat().pendingChapterRecap?.titre ?? null;
const DATE = '2026-12-22T00:00:00.000Z';
/** La partie `o` sauvée puis rouverte, fermée à la fin du test. */
function sauverEtRouvrir(o: PartieAuGroupe): PartieAuGroupe {
  const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), DATE)), null);
  if (typeof lue === 'string') throw new Error(lue);
  const rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
  onTestFinished(() => rouverte.partie.fermer());
  return rouverte;
}
const resoudre = (o: PartieAuGroupe) => resoudreAuSiege(o);

/** Le monde aux fins `clotures` où la guilde et la ligue, l'une vers l'autre, attendent leur rencontre, une autre
 *  compagnie de la ligue, non pilotée, en A. */
function mondeEnRencontre(...clotures: ClotureBlock[]) {
  const o = monde(...clotures);
  const loin = poserSous(o, 'Ligue au loin', ['z1'], A, LIGUE, undefined);
  poserSous(o, 'Guilde', ['g1', 'g2'], C, GUILDE, 'conquerants');
  const ligue = poserSous(o, 'Ligue', ['l1', 'l2'], E, LIGUE, 'conquerants');
  const versLaRencontre = () => {
    for (let n = 0; n < 4 && !o.partie.etat().tourDeCampagne!.rencontres.length; n++) {
      o.partie.envoyer({ type: 'ordonner', args: [loin, { verbe: 'tenir' }] });
      resoudre(o);
    }
    expect(o.partie.etat().tourDeCampagne!.rencontres, 'prémisse : une rencontre attend').toHaveLength(1);
  };
  return { o, ligue, versLaRencontre };
}
/** Rend une à une au monde `o` les rencontres qui attendent, chacune gagnée par son premier camp ; `avant` se lit tant
 *  qu'il en reste. */
function rendreLesRencontres(o: PartieAuGroupe, avant: () => void = () => {}): void {
  for (let n = 0; n < 4 && o.partie.etat().tourDeCampagne!.rencontres.length; n++) {
    avant();
    expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
  }
  expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([]);
}
/** La partie dérivée de la première rencontre de `o`, en combat, fermée à la fin du test. */
function derivee(o: PartieOuverte): PartieOuverte {
  const d = ouvrirLaRencontre(o, JEU);
  onTestFinished(() => d.partie.fermer());
  expect(d.partie.etat().battle, 'prémisse : la rencontre se joue').not.toBeNull();
  return d;
}

describe('rien ne se relit tant qu’une rencontre du tour attend son issue', () => {
  it('une fin vraie des seules compagnies de la rencontre ne s’arme pas dans sa partie dérivée ; vraie au monde, elle s’arme après', () => {
    const { o, versLaRencontre } = mondeEnRencontre(fin('seule', { kind: 'all', of: [drapeau('pret'), LIGUE_ABSENTE_DE_A] }));
    jouer(o, lever('pret'));
    versLaRencontre();
    const d = derivee(o);
    d.partie.relever();
    expect([recap(d), d.partie.etat().finsTenues]).toEqual([null, {}]);
    rendreLesRencontres(o);
    expect(recap(o)).toBeNull();
    jouer(o, { type: 'ops', ops: [{ op: 'changerDeFaction', compagnie: { id: o.partie.etat().compagnies.find((c) => c.label === 'Ligue au loin')!.id }, faction: { id: GUILDE } }] } as Effect);
    expect(recap(o)).toBe('Fin seule');
  });

  it('une fin vraie pendant l’attente s’arme dès la dernière rencontre rendue', () => {
    const { o, versLaRencontre } = mondeEnRencontre(fin('atteinte'));
    versLaRencontre();
    jouer(o, lever('atteinte'));
    rendreLesRencontres(o, () => expect(recap(o)).toBeNull());
    expect(recap(o)).toBe('Fin atteinte');
  });

  it('un objectif de compagnie ne se paie pas dans la partie dérivée', () => {
    const { o, ligue, versLaRencontre } = mondeEnRencontre();
    const porteur = effectifDeLaCompagnie(o.partie.etat(), ligue)[0].id;
    const prime: Effect = { type: 'setObjective', id: 'chasser', titre: 'Chasser', desc: 'Chasser', quand: LIGUE_ABSENTE_DE_A, montantAuSolde: { brass: 600 } };
    const { get, set } = jeuBranche()!;
    runFlow(get, set, { kind: 'effet', effet: prime }, 'Prime', { heroId: porteur });
    versLaRencontre();
    const bourses = (p: PartieAuGroupe) => effectifDeLaCompagnie(p.partie.etat(), ligue).map(bourseOf);
    const avant = bourses(o);
    const d = derivee(o);
    d.partie.relever();
    expect(d.partie.etat().objectives.map((x) => [x.id, x.porteur])).toEqual([['chasser', { compagnie: ligue }]]);
    expect([d.partie.etat().objectifsSoldes, bourses(d)]).toEqual([[], avant]);
  });
});

describe('une fin arrête la partie', () => {
  const refus = (o: PartieAuGroupe) => gesteDeResoudreLeTour(o.partie.etat()).refus;
  const refuseDeResoudre = (o: PartieAuGroupe) => {
    const { numero } = o.partie.etat().tourDeCampagne!;
    resoudre(o);
    expect(o.partie.etat().tourDeCampagne!.numero).toBe(numero);
  };

  it('résoudre un tour est refusé sous le récap, une fois ajourné et une fois la fin consommée ; ajourné, le récap se repose à l’intention suivante, jamais à une relève', () => {
    const o = monde(fin('finie'));
    poserSous(o, 'Ligue', ['l1'], E, LIGUE, 'conquerants');
    jouerLeTourDeCampagne(o, JEU);
    jouer(o, lever('finie'));
    expect([recap(o), refus(o)], 'armé').toEqual(['Fin finie', { motif: 'campagneFinie' }]);
    refuseDeResoudre(o);
    o.partie.envoyer({ type: 'fenetreFermer', args: ['finDeChapitre'] });
    o.partie.relever();
    expect([recap(o), o.partie.etat().clotureConsommee, refus(o)], 'ajourné').toEqual([null, false, { motif: 'campagneFinie' }]);
    refuseDeResoudre(o);
    expect(recap(o), 'reposé').toBe('Fin finie');
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect([recap(o), o.partie.etat().clotureConsommee, refus(o)]).toEqual([null, true, { motif: 'campagneFinie' }]);
    refuseDeResoudre(o);
    expect(() => jouerLeTourDeCampagne(o, JEU)).toThrow(t('refus.campagneFinie'));
  });

  it('se lit en scène : son titre et ce qui l’a faite, le geste qui la clôt ; close, la page qui rend le menu', () => {
    const o = monde(fin('perdue', drapeau('perdue'), { perdue: true, sousTitre: { texte: 'Nul ne reprend la bande.' } }));
    poserSous(o, 'Ligue', ['l1'], E, LIGUE, 'conquerants');
    const lue = () => { const r = finDeCampagneEnScene(o.partie.etat()); return r && [r.victoire, r.titre, r.suite, r.geste.map((b) => b.jeu)]; };
    expect(lue(), 'la partie se joue').toBeNull();
    jouer(o, lever('perdue'));
    expect(lue()).toEqual([false, 'Fin perdue', ['Nul ne reprend la bande.'], [{ type: 'fenetreValider', args: ['finDeChapitre'] }]]);
    o.partie.envoyer({ type: 'fenetreValider', args: ['finDeChapitre'] });
    expect(lue()).toEqual([false, t('ecran.table.campagneFinie'), ['Fin perdue', 'Nul ne reprend la bande.'], [{ quitter: true }]]);
  });

  it('une fin atteinte le reste, sa condition retombée : ajournée, le tour reste refusé et le récap se repose, sauvée et rouverte comprise', () => {
    const o = monde(fin('finie'));
    poserSous(o, 'Ligue', ['l1'], E, LIGUE, 'conquerants');
    jouer(o, lever('finie'));
    o.partie.envoyer({ type: 'fenetreFermer', args: ['finDeChapitre'] });
    jouer(o, lever('finie', false));
    const rouverte = sauverEtRouvrir(o);
    for (const p of [o, rouverte]) {
      expect([recap(p), refus(p)], 'ajourné').toEqual([null, { motif: 'campagneFinie' }]);
      refuseDeResoudre(p);
      expect(recap(p), 'reposé').toBe('Fin finie');
    }
  });

  it('une sauvegarde dont la fin atteinte n’est pas au paquet se refuse', () => {
    const o = monde(fin('finie'));
    jouer(o, lever('finie'));
    const save = snapshotSave(o.partie.etat(), DATE);
    expect(typeof lireSave(JSON.stringify(save), null)).not.toBe('string');
    expect(typeof lireSave(JSON.stringify({ ...save, data: { ...save.data, finsAtteintes: { 0: 'inconnue' } } }), null)).toBe('string');
  });

  it('le tour qui finit la campagne se rend avec ses rencontres et son journal ; le suivant se refuse', () => {
    const { o, versLaRencontre } = mondeEnRencontre(fin('atteinte'));
    versLaRencontre();
    jouer(o, lever('atteinte'));
    const tour = jouerLeTourDeCampagne(o, JEU);
    expect([recap(o), tour.rencontres.length, tour.journal.length > 0]).toEqual(['Fin atteinte', 1, true]);
    expect(() => jouerLeTourDeCampagne(o, JEU)).toThrow(t('refus.campagneFinie'));
  });

  it('une bande rivale qui prend le lieu de sa fin arrête la partie', () => {
    const o = monde(fin('ligue', { kind: 'tenant', lieu: { lieu: { id: E } }, tenant: { faction: { id: LIGUE } } } as ConditionCondCtx));
    poserSous(o, 'Ligue', ['l1'], E, LIGUE, 'conquerants');
    expect([recap(o), refus(o)]).toEqual([null, null]);
    resoudre(o);
    expect(recap(o)).toBe('Fin ligue');
  });

  it('deux fins vraies ensemble : la première de la liste', () => {
    const o = monde(fin('un'), fin('deux'));
    jouer(o, lever('deux'), lever('un'));
    expect(recap(o)).toBe('Fin un');
  });
});

describe('une fin à tenue s’arme vraie à chaque relecture depuis sa durée', () => {
  const tenue = () => fin('tenue', drapeau('tenue'), { pendantJours: TENUE / MINUTES_PER_DAY });
  const enTenue = () => {
    const o = monde(tenue());
    poserSous(o, 'Ligue', ['l1'], E, LIGUE, 'conquerants');
    jouer(o, lever('tenue'));
    return { o, debut: o.partie.etat().gameTime };
  };

  it('complète, elle s’arme à sa date, sauvée et rechargée en chemin comprise', () => {
    const { o, debut } = enTenue();
    jouerLeTourDeCampagne(o, JEU);
    expect([recap(o), o.partie.etat().finsTenues, gesteDeResoudreLeTour(o.partie.etat()).refus]).toEqual([null, { 0: { tenue: debut } }, null]);
    const save = snapshotSave(o.partie.etat(), DATE);
    const rouverte = sauverEtRouvrir(o);
    for (const p of [o, rouverte]) {
      resoudre(p);
      expect([p.partie.etat().gameTime - debut, p.partie.etat().finsTenues]).toEqual([TENUE, { 0: { tenue: debut } }]);
    }
    expect(recap(o)).toBe('Fin tenue');
    const aVenir = { ...save, data: { ...save.data, finsTenues: { 0: { tenue: save.data.gameTime + 1 } } } };
    expect(typeof lireSave(JSON.stringify(aVenir), null)).toBe('string');
  });

  it('rompue, elle repart de zéro', () => {
    const { o } = enTenue();
    jouerLeTourDeCampagne(o, JEU);
    jouer(o, lever('tenue', false));
    expect(o.partie.etat().finsTenues).toEqual({});
    jouer(o, lever('tenue'));
    const reprise = o.partie.etat().gameTime;
    jouerLeTourDeCampagne(o, JEU);
    expect([recap(o), o.partie.etat().finsTenues]).toEqual([null, { 0: { tenue: reprise } }]);
    resoudre(o);
    expect(recap(o)).toBe('Fin tenue');
  });
});
