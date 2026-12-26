/**
 * LA COMPAGNIE REJOINTE (MyEdO/game#7024) : à l'écran du lieu, le groupe part avec une compagnie qui s'y tient, ses héros
 * détachés auprès d'elle, et la quitte de même. Carte et scènes CONSTRUITES, banc de l'expédition
 * (`src/bancDeLExpedition.testkit.ts`), gestes joués par la porte des intentions.
 */
import { describe, expect, it } from 'vitest';
import { defricheurs, jeuAccompagne, jeuDeLExpedition, lancer, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import { auSiege } from '../hote/geste.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { engage } from './creation/engagement.testkit';
import { mondeEnVue } from './carteEnVue';
import { compagnieParId, effectifDeLaCompagnie, employeurDuGroupe, herosDuGroupeEmployes } from './compagnies';
import { lieuEnVue } from './lieuEnVue';
import { RANGEES, carteAuSite } from './sites.testkit';
import { GUILDE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { jouerLesOps } from './tourDeCampagne.testkit';

poserLeBancDeLExpedition();

/** Le groupe au comptoir, les héros `heros` recrutés, les Défricheurs au même lieu, l'écran du lieu ouvert. */
function auComptoir(heros: readonly string[], jeu = jeuAccompagne()): { o: PartieAuGroupe; c: string } {
  const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeu);
  const c = defricheurs(o, false);
  for (const id of heros) o.partie.etat().recruterLeHeros(engage(id));
  o.partie.etat().ouvrirLeLieu();
  return { o, c };
}
const auLieu = (o: PartieAuGroupe) => lieuEnVue(o.partie.etat())!.compagnies.flatMap((x) => x.gestes.map((g) => [x.id, g.id, g.refus]));
const surLaCarte = (o: PartieAuGroupe) => mondeEnVue(o.partie.etat())!.compagnies.map((x) => x.id);
const choisir = (o: PartieAuGroupe, axe: 'rejoindre' | 'quitter', c: string) => auSiege(o, 'fenetreChoisir', ['ecranDuLieu', axe, c]);

describe('la compagnie rejointe à l’écran du lieu', () => {
  it('le groupe part avec elle : ses héros passent à sa réserve, elle l’emploie, et l’écran n’offre plus que de la quitter', () => {
    const { o, c } = auComptoir(['r1']);
    try {
      expect(auLieu(o)).toEqual([[c, 'rejoindre', null]]);
      choisir(o, 'rejoindre', c);
      const s = o.partie.etat();
      expect({ groupe: s.party, employeur: employeurDuGroupe(s)?.id, employes: herosDuGroupeEmployes(s, c).map((h) => h.id) })
        .toEqual({ groupe: [], employeur: c, employes: ['r1'] });
      expect(auLieu(o)).toEqual([[c, 'quitter', null]]);
      expect(surLaCarte(o)).not.toContain(s.compagnieDuGroupe);
      choisir(o, 'quitter', c);
      expect(surLaCarte(o)).toContain(s.compagnieDuGroupe);
      expect({ groupe: o.partie.etat().party.map((h) => h.id), employeur: employeurDuGroupe(o.partie.etat()) }).toEqual({ groupe: ['r1'], employeur: undefined });
      expect(auLieu(o)).toEqual([[c, 'rejoindre', null]]);
    } finally {
      o.partie.fermer();
    }
  });

  it('elle emmène le groupe où elle va ; à son arrêt, il la quitte et s’y tient', () => {
    const { o, c } = auComptoir(['r1']);
    const lieuDe = (id: string) => compagnieParId(o.partie.etat(), id)!.position?.lieu;
    try {
      const depart = lieuDe(c);
      choisir(o, 'rejoindre', c);
      let arret = depart;
      for (let tour = 0; tour < 12 && (arret === depart || !arret); tour += 1) {
        resoudreLeTour(o);
        arret = lieuDe(c);
        expect(lieuDe(o.partie.etat().compagnieDuGroupe)).toBe(arret);
      }
      expect(arret).toBeDefined();
      expect(arret).not.toBe(depart);
      if (!o.partie.etat().lieuOuvert) o.partie.etat().ouvrirLeLieu();
      choisir(o, 'quitter', c);
      expect({ groupe: o.partie.etat().party.map((h) => h.id), lieu: lieuDe(o.partie.etat().compagnieDuGroupe) }).toEqual({ groupe: ['r1'], lieu: arret });
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie qui n’a d’autre but que de défendre son lieu n’offre pas de la rejoindre ; elle garde sa place dès qu’un autre but l’emmène (MyEdO/game#7827)', () => {
    const jeu = (buts: object) => {
      const base = jeuAccompagne();
      return { ...base, profilsDeCompagnie: { explorateurs: { ...base.profilsDeCompagnie.explorateurs, ordres: { buts, portee: 10 } } } } as typeof base;
    };
    for (const [buts, offre] of [[{ defendre: 1 }, false], [{ defendre: 1, explorer: 1 }, true]] as const) {
      const { o, c } = auComptoir(['r1'], jeu(buts));
      try {
        expect(auLieu(o)).toEqual(offre ? [[c, 'rejoindre', null]] : []);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('un groupe sans héros ne rejoint personne ; au complet, la compagnie refuse', () => {
    for (const [{ o, c }, offre] of [[auComptoir([]), null], [auComptoir(['r1'], jeuDeLExpedition()), { motif: 'compagnieSansBesoin', qui: 'Défricheurs' }]] as const) {
      try {
        expect(auLieu(o)).toEqual(offre ? [[c, 'rejoindre', offre]] : []);
      } finally {
        o.partie.fermer();
      }
    }
  });
});

describe('la faction dont l’effectif est compté (MyEdO/game#5215)', () => {
  poserLeBancDeLExpedition({}, {
    changer: (documents) => ({ ...documents, 'factions.json': LIVRE_DES_FACTIONS['factions.json']!.map((f) => (f.id === GUILDE ? { ...f, effectifMax: 3 } : f)) }),
  });
  const COMPLET = { motif: 'effectifComplet', faction: { id: GUILDE }, max: 3 };
  const effectif = (o: PartieAuGroupe, c: string) => effectifDeLaCompagnie(o.partie.etat(), c).map((h) => h.id);

  it('le groupe rejoint une compagnie en entier, ou pas du tout', () => {
    const { o, c } = auComptoir(['r1', 'r2']);
    try {
      expect(auLieu(o)).toEqual([[c, 'rejoindre', null]]);
      o.partie.etat().recruterLeHeros(engage('r3'));
      expect(auLieu(o)).toEqual([[c, 'rejoindre', COMPLET]]);
      choisir(o, 'rejoindre', c);
      expect([o.partie.etat().party.map((h) => h.id), effectif(o, c)]).toEqual([['r1', 'r2', 'r3'], ['d1']]);
    } finally {
      o.partie.fermer();
    }
  });

  it('il la quitte en entier, ou pas du tout', () => {
    const { o, c } = auComptoir(['r1', 'r2']);
    try {
      auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
      expect(jouerLesOps(o, { op: 'changerDeFaction', faction: { id: GUILDE } }).issue).toBe('appliquee');
      auSiege(o, 'ouvrirLeLieu');
      const sienne = o.partie.etat().compagnieDuGroupe;
      choisir(o, 'rejoindre', c);
      for (const id of ['r3', 'r4']) o.partie.etat().recruterLeHeros(engage(id));
      for (const id of ['r3', 'r4']) o.partie.etat().mettreEnReserve(id);
      expect(auLieu(o)).toEqual([[c, 'quitter', COMPLET]]);
      choisir(o, 'quitter', c);
      expect([effectif(o, sienne), effectif(o, c)]).toEqual([['r3', 'r4'], ['d1', 'r1', 'r2']]);
    } finally {
      o.partie.fermer();
    }
  });
});
