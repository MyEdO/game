/**
 * UNE EXPÉDITION FINANCÉE ET SUIVIE (`expedition-suivie`, MyEdO/game#7026) : la mise va à une compagnie qui accueille et part pour un
 * site, elle attend son retour, puis la compagnie rend ce qu’elle a gagné, trouvailles comprises, jusqu'à dix fois la mise ; perdue, rien.
 * Sans compagnie qui en cherche ou sans la règle, l'issue se tire sur la table du livre. Lustria 88 l.70-87
 */
import { describe, expect, it } from 'vitest';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { flowFromEffects } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { jeuDeLExpedition, lancer, leFait, poserLeBancDeLExpedition, resoudreLeTour, rouverte } from '../bancDeLExpedition.testkit';
import type { Banc } from './banc.testkit';
import { bourseDeLaCompagnie, orDeLaPartie } from './bourseFlow';
import { draineCascade, poseSansEffet } from './cascade.testkit';
import { colon, colonieDeBanc } from './colonie-lustrienne.testkit';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { engage } from './creation/engagement.testkit';
import type { Compagnie } from './etat';
import { expeditionAFinancer } from './expeditionFinancee';
import { clore, pratiquer } from './interlude.testkit';
import { COMPTOIR, RANGEES, RUINES, carteAuSite } from './sites.testkit';
import { REGLAGE, jouerLesOps, poserSous } from './tourDeCampagne.testkit';

const TABLE = 'expedition-financee-de-test';
const TROUVAILLE = 'trouvaille-de-test';

/** Le banc de la colonie où `colon` a déjà financé la compagnie `ia` de 5 couronnes, pilotée au motif `explorer`. */
function finance(): Banc {
  const b = colonieDeBanc({ regles: { 'expedition-suivie': 10 } });
  const ia = { id: 'ia', label: 'Défricheurs', reserve: [{ heros: colon('chef', 2), lieu: null }], position: { lieu: lieuDeTest('ailleurs') },
    pilotage: { profil: 'explorateurs', dernierTour: 0, motif: { but: 'explorer', cible: { lieu: RUINES } } } } as never;
  b.setState((s) => ({ compagnies: [...s.compagnies, ia], pendingOrders: [{ genre: 'expedition', heroId: 'colon', table: TABLE, mise: 5, suivi: { compagnie: { id: 'ia', nom: 'Défricheurs' }, avant: 480 } }] }));
  return b;
}
const bourse = (b: Banc) => toBrass(bourseOf(b.getState().party[0]));
const bourseDeLIA = (b: Banc) => toBrass(bourseOf(effectifDeLaCompagnie(b.getState(), 'ia')[0]));
const compagnie = (b: Banc, changer: (c: Compagnie) => Compagnie) => b.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === 'ia' ? changer(c) : c)) }));
/** Ouvre la période suivante ; rend ce que la bourse du financier y gagne et si la table du livre s'est ouverte. */
function periode(b: Banc): { gagne: number; tiree: boolean } {
  const avant = bourse(b);
  let tiree = false;
  b.setState({ screen: 'interlude' });
  b.actions.ouvrirLInterlude(1);
  draineCascade(b.getState, 200, (e) => { tiree ||= e.kind === 'expeditionFinancee'; return poseSansEffet(e); });
  const gagne = bourse(b) - avant;
  clore(b);
  return { gagne, tiree };
}

describe('Le solde d’une compagnie financée (Lustria 88 l.80-87 ; MyEdO/game#7026)', () => {
  it('attend tant que la compagnie est en route ; rentrée, elle rend ses trouvailles, jusqu’à dix fois la mise ; si elle renonce, ce qu’il en reste', () => {
    const rendu = (gain: number, trouvailles?: number) => {
      const b = finance();
      expect(periode(b), 'en route').toEqual({ gagne: 0, tiree: false });
      compagnie(b, ({ pilotage, ...c }) => {
        const { motif: _, ...reste } = pilotage!;
        return { ...c, pilotage: reste, reserve: c.reserve.map((r) => ({ ...r, heros: withBourseMoney(r.heros, fromBrass(480 + gain), idsDeTest, b.getState().catalogue) })) };
      });
      b.setState((s) => ({ pendingOrders: s.pendingOrders.map((o) => ({ ...o, suivi: { ...(o as { suivi: object }).suivi, ...(trouvailles !== undefined && { trouvailles }) } }) as typeof o) }));
      const r = periode(b);
      return [r.gagne, r.tiree, bourseDeLIA(b) - 480, b.getState().pendingOrders.length];
    };
    expect([rendu(-200), rendu(0), rendu(300), rendu(3000)], 'renonce').toEqual([[0, false, -200, 0], [0, false, 0, 0], [300, false, 0, 0], [1200, false, 1800, 0]]);
    expect([rendu(0, 0), rendu(300, 400), rendu(20000, 15000), rendu(0, 900)], 'rentrée').toEqual([[0, false, 0, 0], [400, false, -100, 0], [12000, false, 8000, 0], [480, false, -480, 0]]);
  });

  it('perdue, elle ne rend rien, et la table du livre ne se tire pas', () => {
    const b = finance();
    b.setState((s) => ({ compagnies: s.compagnies.filter((c) => c.id !== 'ia') }));
    expect([periode(b), b.getState().pendingOrders]).toEqual([{ gagne: 0, tiree: false }, []]);
  });
});

describe('Financer une compagnie du monde (Lustria 88 l.76-78 ; MyEdO/game#7026)', () => {
  poserLeBancDeLExpedition({ 'tables.json': [{
    id: TABLE, type: 'tables', kind: 'tiree', label: 'Expédition de test', source: { book: 'lustria', page: 217 }, die: { n: 1, sides: 100 },
    entries: [{ id: 'rien', min: 1, max: 100, label: 'Rien', ops: [] }],
  }], 'trappings.json': [{
    type: 'trappings', id: TROUVAILLE, label: 'Trouvaille de test', category: 'outils', enc: 0, availability: null, price: { gold: 2, silver: 0, brass: 0 }, valeurDeRevente: true, source: { book: 'lustria', page: 1 },
  }], 'activities.json': [{
    type: 'activities', id: TABLE, label: 'Financement de test', contexts: ['interlude'], source: { book: 'lustria', page: 217 }, temps: { activites: 1 },
    flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'financerUneExpedition', table: { id: TABLE }, bornes: { min: 1, max: 20 } }] } },
  }] });
  const jeuQui = (profil: object = { accueille: ['garde'] }): JeuOuvert => {
    const jeu = jeuDeLExpedition({ ...REGLAGE, sansEvenements: true });
    return { ...jeu, profilsDeCompagnie: { explorateurs: { ...jeu.profilsDeCompagnie.explorateurs, ...profil } } } as JeuOuvert;
  };
  const cherche = (jeu: JeuOuvert, regles: object, faire: (o: PartieAuGroupe, c: string) => PartieAuGroupe | void) => {
    let o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeu, regles as never);
    try {
      o = faire(o, poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs')) ?? o;
    } finally {
      o.partie.fermer();
    }
  };
  const SUIVIE = { 'expedition-suivie': 10 };

  it('seule une compagnie qui accueille et irait fouiller un site en cherche, sous la règle', () => {
    const vues: unknown[] = [];
    const voir = (o: PartieAuGroupe) => { vues.push(expeditionAFinancer(o.partie.etat())?.site.id); };
    cherche(jeuQui(), SUIVIE, voir);
    cherche(jeuQui(), {}, voir);
    cherche(jeuQui({ accueille: undefined }), SUIVIE, voir);
    cherche(jeuQui({ accueille: ['garde'], ordres: { buts: { conquerir: 1 }, portee: 10 } }), SUIVIE, voir);
    expect(vues).toEqual([RUINES, undefined, undefined, undefined]);
  });

  it('la mise passe à la compagnie, qui prend le motif de son expédition', () => {
    cherche(jeuQui(), SUIVIE, (o, c) => {
      o.partie.etat().recruterLeHeros(engage('r1'));
      expect(jouerLesOps(o, { op: 'money', montant: { brass: 2400 } }).refus).toBeUndefined();
      o.partie.etat().fenetreFermer('butin');
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) });
      draineCascade(o.partie.etat, 60, poseSansEffet);
      const ia = () => toBrass(bourseDeLaCompagnie(o.partie.etat(), c));
      const [avant, or] = [ia(), orDeLaPartie(o.partie.etat())];
      pratiquer(o.partie.etat, 'r1', TABLE, { montant: 5 });
      const s = o.partie.etat();
      expect([ia() - avant, orDeLaPartie(s) - or], 'la mise change de bourse, nul or ne se crée ni ne se perd').toEqual([1200, 0]);
      expect(s.pendingOrders).toMatchObject([{ genre: 'expedition', heroId: 'r1', mise: 5, suivi: { compagnie: { id: c }, avant } }]);
      expect(compagnieParId(s, c)!.pilotage!.motif).toEqual({ but: 'explorer', cible: { lieu: RUINES } });
      expect(expeditionAFinancer(s), 'financée, elle n’en cherche plus').toBeUndefined();
    });
  });

  it('rentrée là où nul n’achète ses trouvailles, elle en paie la valeur de sa bourse', () => {
    cherche(jeuQui(), SUIVIE, (o, c) => {
      o.partie.etat().recruterLeHeros(engage('r1'));
      const effet = (e: object) => expect(o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: e } } as never).issue).toBe('appliquee');
      effet({ type: 'ops', on: 'heros', heroId: 'd1', ops: [{ op: 'money', montant: { brass: 2400 } }] });
      const avant = toBrass(bourseDeLaCompagnie(o.partie.etat(), c));
      effet({ type: 'ops', on: 'heros', heroId: 'd1', ops: [{ op: 'giveTrapping', objet: { id: TROUVAILLE } }] });
      const p = rouverte(o, jeuQui(), (data) => ({ ...data, pendingOrders: [{ genre: 'expedition', heroId: 'r1', table: TABLE, mise: 5, suivi: { compagnie: { id: c, nom: 'Défricheurs' }, avant, trouvailles: 480 } }] }));
      const or = () => toBrass(bourseOf(effectifDeLaCompagnie(p.partie.etat(), p.partie.etat().compagnieDuGroupe)[0]));
      const mien = or();
      p.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) });
      draineCascade(p.partie.etat, 60, poseSansEffet);
      const s = p.partie.etat();
      expect([or() - mien, toBrass(bourseDeLaCompagnie(s, c)) - avant, s.pendingOrders]).toEqual([480, -480, []]);
      return p;
    });
  });

  it('partie ou au site, sa mise attend ; rentrée à son comptoir, sauvegarde comprise, elle se solde', () => {
    cherche(jeuQui(), SUIVIE, (o, c) => {
      const p = rouverte(o, jeuQui(), (data) => ({ ...data, pendingOrders: [{ genre: 'expedition', heroId: 'r1', table: TABLE, mise: 5, suivi: { compagnie: { id: c, nom: 'Défricheurs' }, avant: 0 } }] }));
      const rentree = () => p.partie.etat().pendingOrders.map((x) => x.genre === 'expedition' && x.suivi?.trouvailles);
      for (let n = 0; n < 4 && !leFait(p, 'expedition-partie').length; n++) resoudreLeTour(p);
      expect([leFait(p, 'expedition-partie').length, rentree()]).toEqual([1, [undefined]]);
      for (let n = 0; n < 4 && !leFait(p, 'expedition-rentree').length; n++) resoudreLeTour(p);
      expect([leFait(p, 'expedition-rentree').length, rentree()]).toEqual([1, [0]]);
      return p;
    });
  }, 60_000);
});
