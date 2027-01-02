/**
 * Garde-fou de l'allowlist coop : chaque intent DOIT exister comme action du noyau (un
 * renommage d'action casse ici, pas en prod chez un invité) — et aucune action de persistance ni
 * d'administration de la partie n'y traîne.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { verbesDInvite } from './intentionsDeSiege';
import type { ActionManuscrite, ClasseCoop, GestesDe } from './classesDesActions';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { creerPartie } from './partie';
import { etatInitialDuJeu } from './etatInitial';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('#2724 — seules les actions manuscrites se déclarent', () => {
  type EtatAvecActionNeuve = Jeu & { actionNeuve: (id: string) => void; champNeuf: number };

  it('ni champ d’état, ni verbe de jet, et quatre classes', () => {
    const neuve: ActionManuscrite<EtatAvecActionNeuve> = 'actionNeuve';
    // @ts-expect-error — un champ d'état n'est pas une action
    const champ: ActionManuscrite<EtatAvecActionNeuve> = 'champNeuf';
    // @ts-expect-error — un verbe de jet a sa classe DÉRIVÉE de `FLOW_VERBS`
    const delegue: ActionManuscrite = 'jetRelancer';
    // @ts-expect-error — quatre classes, aucune autre
    const classe: ClasseCoop = 'miroir';
    expect([neuve, champ, delegue, classe]).toHaveLength(4);
  });

  it('une élection locale reste `local`', () => {
    // @ts-expect-error — `designerLeSupport` n'écrit qu'un champ hors instantané
    const election: GestesDe<Pick<ActionsDuNoyau, 'designerLeSupport'>> = { designerLeSupport: { classe: 'invité', qui: 'toujours' } };
    expect(election.designerLeSupport.classe).toBe('invité');
  });
});

describe('la liste des verbes d’invité se lit aux tables posées', () => {
  it('une autre partie fermée, celle qui reprend la main repose les siennes', () => {
    const entrees = { graine: 1, cadence: 'manuel' as const, desFixes: false, persisterLeHeros: () => {}, catalogue: catalogueDuProcessus() };
    const monde = creerPartie(etatInitialDuJeu(), entrees);
    try {
      const bataille = creerPartie(etatInitialDuJeu(), entrees);
      bataille.etat();
      bataille.fermer();
      expect(() => verbesDInvite()).toThrow(/non posées/);
      monde.etat();
      expect(verbesDInvite().has('ordonner')).toBe(true);
    } finally {
      monde.fermer();
    }
  });
});

describe('allowlist coop', () => {
  it('chaque intent correspond à une action existante du store', () => {
    const state = banc.getState() as unknown as Record<string, unknown>;
    const missing = [...verbesDInvite()].filter((name) => typeof state[name] !== 'function');
    expect(missing).toEqual([]);
  });

  it('la composition du groupe est allowlistée (chaque joueur remplit SES emplacements)', () => {
    for (const name of ['recruterLeHeros', 'renvoyerLeHeros', 'remplacerLeHeros']) {
      expect(verbesDInvite().has(name), name).toBe(true);
    }
  });

  it('aucune action de persistance ni d’administration de la partie dans l’allowlist', () => {
    for (const forbidden of ['saveGame', 'loadGame', 'importGame',
      'deplacerLeGroupe', 'ouvrirLInterlude', 'chargerLeProjet',
      'lancerLaScene', 'fixerLeGroupe', 'ensemencerLeTirage',
      'affecterLEmplacementAuSiege', 'affecterLeHerosAuSiege', 'affecterLeSiegeMJ', 'affecterLeParticipantAuSiege']) {
      expect(verbesDInvite().has(forbidden), forbidden).toBe(false);
    }
  });
});

describe('Activités d’interlude allowlistées (audit M7) — la clôture au siège du monde', () => {
  it('les activités par héros et le flux de jet sont permis à l’invité', () => {
    for (const name of ['commanderLObjet', 'deposerALaBanque', 'retirerDeLaBanque', 'solderLaFaveur', 'menerLActionDeBataille']) {
      expect(verbesDInvite().has(name), name).toBe(true);
    }
    expect(verbesDInvite().has('fenetreChoisir'), 'composer et pratiquer une Activité').toBe(true);
    expect(verbesDInvite().has('jetValider'), 'la clôture du jet d’Activité').toBe(true);
  });
});
