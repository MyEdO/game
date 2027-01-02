/**
 * LES VERROUS DE LA CONSOLE SONT CEUX DU NOYAU (#3059) : ce que la console grisait par un second verrou, le registre
 * (`actionGate`, lu par l'hôte texte et par la console) le refuse lui-même. Sans store : la partie lance un scénario,
 * et l'État se pose par la couture que le jeu appelle (`poserLEtat`).
 */
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  creerPartie,
  etatInitialDuJeu,
  activeCombatant,
  actionGate,
  offresDeLActif,
  type EntreesDeLaPartie,
  type Intention,
  type Jeton,
  type Partie,
  type ResultatDeLAppel,
} from './index';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { ACTION_GATES, type ActionCtx } from './gestesOfferts';
import { ACTIONS } from '../data/index';
import type { ActionDef } from './gestesOfferts';
import { aRecharger } from '../engine/weaponLoad';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { composerLeJeu } from '../hote/catalogue';
import { catalogueDuBanc } from './banc.testkit';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { isDeepStrictEqual } from 'node:util';

const CAT = catalogueDuBanc();

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };

/** Un appel de la partie, puis chaque jeton programmé repris dans l'ordre d'arrivée. */
function jouer(partie: Partie, r: ResultatDeLAppel): void {
  const file: Jeton[] = [];
  const suivre = (x: ResultatDeLAppel): void => {
    for (const e of x.evenements) if (e.type === 'programme') file.push(e.jeton);
    for (let pas = 0; file.length && pas < 500; pas++) suivre(partie.reprendre(file.shift()!));
  };
  suivre(r);
}

/** Jusqu'au premier tour que `tenu` accepte : pause de Round confirmée, défense et cascade jouées, tour d'un autre héros fini. */
function jusquAuTour(partie: Partie, tenu: (c: Combatant) => boolean): Combatant {
  for (let pas = 0; pas < 40; pas++) {
    const actif = activeCombatant(partie.etat().battle!);
    if (actif && tenu(actif)) return actif;
    const e = partie.etat();
    const cascade = e.pendingCascade;
    const etape = cascade?.participants[cascade.cursor];
    const intentions: Intention[] = etape ? [{ type: 'jetLancer', args: etape.meta?.defense ? ['cascade', etape.id] : ['cascade'] }, { type: 'jetValider', args: ['cascade'] }]
      : [cascade ? { type: 'fenetreFermer', args: ['cascade'] } : actif ? { type: 'terminerLeTour', args: [] } : { type: 'fenetreValider', args: ['debutDuRound'] }];
    for (const i of intentions) jouer(partie, partie.envoyer(i));
  }
  throw new Error('témoin : le tour attendu n’est pas venu');
}

/** La partie du scénario `id`, au premier tour que `tenu` accepte. */
function auTour(id: string, tenu: (c: Combatant) => boolean): Partie {
  const partie = creerPartie(etatInitialDuJeu(), ENTREES);
  try {
    jouer(partie, partie.lancer(lancementDuScenario(testScenarios.find((s) => s.id === id)!, idsDeTest, CAT)));
    jusquAuTour(partie, tenu);
    return partie;
  } catch (e) {
    partie.fermer();
    throw e;
  }
}

const contexte = (partie: Partie): ActionCtx => {
  const s = partie.etat();
  return { scene: s.scene, active: activeCombatant(s.battle!)!, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s };
};

/** L'attendu par entrée : `true` = un gate de l'entrée se FERME sous l'État, avec la raison de l'État ; `false` = aucun
 *  gate de l'entrée ne bouge. Brisé : LDB 16 l.52. Sonné : LDB 16 l.125 ; Distraire coûte le Mouvement, LDB 10 l.362 ;
 *  Course coûte l'Action, LDB 15 l.41, et Brisé court pour fuir, LDB 16 l.52 ; Désengagement : l'Esquive coûte l'Action,
 *  LDB 15 l.49, Brisé s'éloigne, LDB 16 l.52 (porteur sans Avantage ni départ libre, LDB 15 l.47, LDB 85 l.253, l.373-374) ;
 *  Action gratuite : LDB 13 l.106. */
const MATRICE: Record<string, { brise: boolean; sonne: boolean }> = {
  rechargement: { brise: true, sonne: true },
  visee: { brise: true, sonne: true },
  soins: { brise: true, sonne: true },
  aspersion: { brise: true, sonne: true },
  achever: { brise: true, sonne: true },
  defensive: { brise: true, sonne: true },
  avantage: { brise: true, sonne: true },
  battement: { brise: true, sonne: true },
  'direction-equipe': { brise: true, sonne: true },
  dissipation: { brise: true, sonne: true },
  'manoeuvre-sur-soi': { brise: true, sonne: true },
  'attaque-zone': { brise: true, sonne: true },
  incantation: { brise: true, sonne: true },
  'sort-sans-test': { brise: true, sonne: true },
  'lecture-de-parchemin': { brise: true, sonne: true },
  'frappe-de-rune': { brise: true, sonne: true },
  'manoeuvre-du-navire': { brise: true, sonne: true },
  'attaque-trait': { brise: true, sonne: true },
  'pied-a-terre': { brise: true, sonne: false },
  'manoeuvre-de-l-appareil': { brise: true, sonne: false },
  decollage: { brise: true, sonne: false },
  atterrissage: { brise: true, sonne: false },
  'prendre-de-l-altitude': { brise: true, sonne: false },
  'perdre-de-l-altitude': { brise: true, sonne: false },
  'prise-de-station': { brise: true, sonne: false },
  'service-poste-a-bord': { brise: true, sonne: false },
  'abandon-poste-a-bord': { brise: true, sonne: false },
  distraire: { brise: true, sonne: false },
  mouvement: { brise: false, sonne: false },
  course: { brise: false, sonne: true },
  desengagement: { brise: false, sonne: true },
  'posture-tir': { brise: false, sonne: false },
  'posture-tas': { brise: false, sonne: false },
  relevement: { brise: false, sonne: false },
  'determination-psychologie': { brise: false, sonne: false },
  'determination-critique': { brise: false, sonne: false },
  'determination-etat': { brise: false, sonne: false },
  'determination-ivresse': { brise: false, sonne: false },
  'geste-offert': { brise: true, sonne: true },
  'usage-objet': { brise: false, sonne: false },
  'abandon-poste': { brise: false, sonne: false },
};

/** Les gates de `def` que l'État `etat`, posé par `poserLEtat`, fait passer d'ouvert à fermé, avec leur raison. */
function gatesFermesPar(ctx: ActionCtx, def: ActionDef, etat: string): Map<string, RaisonDuRefus | undefined> {
  const noms = [def.gate].flat();
  const avant = new Map(noms.map((g) => [g, ACTION_GATES[g]({ ...ctx, def }).ok]));
  poserLEtat(ctx.active, etat, 1, catalogueDuProcessus(), { auteur: null });
  try {
    const fermes = new Map<string, RaisonDuRefus | undefined>();
    for (const g of noms) {
      const apres = ACTION_GATES[g]({ ...ctx, def });
      if (avant.get(g) && !apres.ok) fermes.set(g, apres.reason);
    }
    return fermes;
  } finally {
    projeterLesEtats(ctx.active, ctx.active.conditions.filter((c) => c.id !== etat));
  }
}

describe('Matrice des verrous d’État : le registre ferme ce que la console grisait, et rien d’autre', () => {
  const raisons: Record<'brise' | 'sonne', (c: Combatant) => RaisonDuRefus> = {
    brise: (c) => ({ motif: 'stateLockFlee', qui: nomDe(c), etat: { id: 'brise' } }),
    sonne: (c) => ({ motif: 'actionInterdite', qui: nomDe(c), source: refLabel('etats', { id: 'sonne' }, undefined, CAT) }),
  };
  for (const etat of ['brise', 'sonne'] as const) {
    it(`${etat} : chaque entrée se ferme ou reste ouverte selon son attendu`, () => {
      const partie = auTour('pastilles-entite', (c) => c.camp === 'groupe');
      try {
        const ctx = contexte(partie);
        const ecarts: string[] = [];
        const attendus = Object.entries(MATRICE).map(([id, a]) => [id, a[etat]] as const);
        for (const [id, ferme] of attendus) {
          const def = ACTIONS.find((a) => a.id === id);
          if (!def) { ecarts.push(`${id} : absent du registre`); continue; }
          const fermes = gatesFermesPar(ctx, def, etat);
          const raison = raisons[etat](ctx.active);
          if (ferme && ![...fermes.values()].some((r) => isDeepStrictEqual(r, raison))) ecarts.push(`${id} : reste ouvert (${[def.gate].flat().join(', ')})`);
          if (!ferme && fermes.size) ecarts.push(`${id} : fermé par ${[...fermes.keys()].join(', ')}`);
        }
        expect(ecarts).toEqual([]);
      } finally {
        partie.fermer();
      }
    });
  }
});

describe('État qui verrouille l’Action (LDB 16 l.52) : la raison du verdict est celle du verbe', () => {
  it('Brisé : l’offre du Soin, refusée, porte la MÊME raison que le gate', () => {
    const partie = auTour('pastilles-entite', (c) => c.camp === 'groupe');
    try {
      const ctx = contexte(partie);
      poserLEtat(ctx.active, 'brise', 1, catalogueDuProcessus());
      partie.envoyer({ type: 'armerLeMode', args: ['soins'] });
      expect(partie.etat().battle!.action, 'le Brisé a armé le Soin').toBeNull();
      expect(partie.etat().refus?.raison).toEqual(actionGate('soins', ctx).reason);
    } finally {
      partie.fermer();
    }
  });
});

describe('Préalables et pertinence : l’offre refuse ce que le verbe refuse', () => {
  it('Recharger sans arme à recharger est fermé', () => {
    const partie = auTour('pastilles-entite', (c) => c.camp === 'groupe');
    try {
      const ctx = contexte(partie);
      expect(ctx.active.weapons.some((w) => aRecharger(ctx.active, w)), 'témoin : une arme est à recharger').toBe(false);
      expect(actionGate('rechargement', ctx)).toEqual({ ok: false, reason: { motif: 'nothingToReload' } });
    } finally {
      partie.fermer();
    }
  });

  it('Viser n’est plus offert au tireur déjà en joue (pertinence, LDB 14 l.61)', () => {
    const tireur = (c: Combatant) => c.camp === 'groupe' && !hasCondition(c, 'brise') && c.weapons.some((w) => w.type === 'distance');
    const partie = auTour('combat-naval', tireur);
    try {
      const id = activeCombatant(partie.etat().battle!)!.id;
      jouer(partie, partie.envoyer({ type: 'prendreLaVisee', args: [] }));
      expect(activeCombatant(partie.etat().battle!)!.aiming, 'témoin : la visée n’a pas pris').toBe(true);
      jouer(partie, partie.envoyer({ type: 'terminerLeTour', args: [] }));
      jusquAuTour(partie, (c) => c.id === id && !partie.etat().battle!.acted);
      const ctx = contexte(partie);
      expect(actionGate('visee', ctx)).toEqual({ ok: false, reason: { motif: 'alreadyAiming' } });
      expect(offresDeLActif({ ...ctx, state: partie.etat() }).some((o) => o.actionId === 'visee'), 'Viser reste offert en joue').toBe(false);
    } finally {
      partie.fermer();
    }
  });

  it('Coque : la Bordée se ferme quand aucune pièce n’est chargée (`postesPretsAFaireFeu`, lu par `ouvrirLaBordee`)', () => {
    const partie = auTour('duel-naval', (c) => !!c.postes?.length && c.camp === 'groupe');
    try {
      const ctx = contexte(partie);
      expect(actionGate('bordee', ctx), 'témoin : pièces chargées, la Bordée est ouverte').toEqual({ ok: true });
      expect(actionGate('bordee', { ...ctx, battle: { ...ctx.battle, acted: true } }), 'elle engage ses servants, jamais l’Action de la coque (MDG 72 l.5, l.32-34)').toEqual({ ok: true });
      for (const p of ctx.active.postes!) p.loaded = false;
      expect(actionGate('bordee', ctx)).toEqual({ ok: false, reason: { motif: 'noLoadedPostes' } });
    } finally {
      partie.fermer();
    }
  });

  it('Coque : chant sans chanteur et recharge sans pièce déchargée sont fermés', () => {
    const partie = auTour('duel-naval', (c) => !!c.postes?.length && c.camp === 'groupe');
    try {
      const ctx = contexte(partie);
      expect(actionGate('chanson-de-marin', { ...ctx, args: { shipId: ctx.active.id } }).reason).toEqual({ motif: 'noShantySinger' });
      const poste = ctx.active.postes![0];
      expect(poste.loaded, 'témoin : la pièce est chargée').not.toBe(false);
      expect(actionGate('rechargement-piece', { ...ctx, args: { weaponUid: poste.item.uid } }).reason).toEqual({ motif: 'nothingToReload' });
    } finally {
      partie.fermer();
    }
  });
});
