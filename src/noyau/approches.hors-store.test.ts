/**
 * APPROCHER UNE PLACE (MyEdO/game#7710) : l'éclaireur qui en compte les hommes, le complice qu'on y gagne, ce qu'il y fait, et l'IA qui s'en sert.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import {
  auLieu,
  deJours,
  donnerLAssaut,
  faits,
  fermer,
  garnison,
  guet,
  partie,
  rouverte,
  sousLesFactionsDeTest,
  tenantEn,
  tour,
  veille,
} from '../bancDeLaGarde.testkit';
import { REGLE_DU_RENSEIGNEMENT, gardesSues, observatrice } from './renseignement';
import { lesDesA } from './battleRng.testkit';
import { captifsEnJeu } from './captifs';
import { compagnieParId } from './compagnies';
import { ententeEnvers } from './ententes';
import type { Jeu } from './etat';
import { conduiteDuSiege } from './placeAssiegee';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { type OrdreDeCampagne } from './tourDeCampagne/etat';
import { A, B, CONQUERANTS, D, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: 'rancon' }, { ...LA_LIGUE, captifs: 'rancon' }, ...FACTIONS_DES_CRANS]);

const JOUR = deJours(1);
/** Un dé qui réussit tout, un qui manque de peu, un qui manque de loin. */
const [REUSSI, MANQUE, PERDU] = [2, 45, 97];
const etat = (o: PartieAuGroupe) => o.partie.etat();
const vers = (verbe: 'reperer' | 'infiltrer', lieu: string): OrdreDeCampagne => ({ verbe, lieu: lieu as never });
const issues = (o: PartieAuGroupe) => faits(o, 'approche').map((f) => f.issue);
const sait = (o: PartieAuGroupe, id: string, lieu: string) => gardesSues(etat(o), observatrice(etat(o), id as never))(lieu as never);
const complicesDe = (o: PartieAuGroupe, lieu: string) => etat(o).postesDesLieux[lieu as never]?.complices;

interface Monde { sous?: ReturnType<typeof deJours>; regles?: Record<string, boolean>; close?: boolean; profil?: string; hommes?: number; veilleurs?: number }
/** B, que gardent `hommes` soldats de la guilde et `veilleurs` hommes du Guet, voisine de A où se tient une compagnie de la ligue, à un joueur ou sous `profil`. */
function devantB({ sous = JOUR, regles = {}, close = false, profil, hommes = 40, veilleurs = 0 }: Monde = {}): { o: PartieAuGroupe; ligue: string } {
  const o = partie({ [B]: veilleurs ? guet(veilleurs, garnison(hommes)) : garnison(hommes) }, { sous, regles, enceintes: close ? [B] : [], tenants: { [B]: GUILDE }, guets: veilleurs ? { [B]: veille(veilleurs) } : {} });
  return { o, ligue: poserSous(o, 'Ligue', ['l'], A, LIGUE, profil) };
}
/** La compagnie `id` reçoit l'ordre d'approcher ainsi `lieu`, et le tour se joue au dé `de`. */
function approcher(o: PartieAuGroupe, id: string, verbe: 'reperer' | 'infiltrer', de: number, lieu: string = B): void {
  expect(ordonnerAuSiege(o, id, vers(verbe, lieu)).issue).toBe('appliquee');
  lesDesA(5, de, () => tour(o));
}

describe('repérer une place (ADE II 08 l.102)', () => {
  it('réussi : le nombre vrai ; manqué : un faux, que rien ne distingue ; de loin : rien à temps', () => {
    const [vrai, faux, rien] = [REUSSI, MANQUE, PERDU].map((de) => {
      const { o, ligue } = devantB({ hommes: 43 });
      return fermer(o, () => {
        approcher(o, ligue, 'reperer', de);
        return { fait: faits(o, 'approche')[0], su: sait(o, ligue, B), pris: captifsEnJeu(etat(o)).length };
      });
    });
    expect([vrai.fait, vrai.su]).toMatchObject([{ issue: 'compte', hommes: 43 }, { hommes: 43, dOu: 'dite' }]);
    expect(faux.fait).toMatchObject({ issue: 'compte' });
    expect(faux.su).toMatchObject({ dOu: 'dite', hommes: (faux.fait as { hommes: number }).hommes });
    expect(faux.su!.hommes).not.toBe(43);
    expect([rien.fait === undefined || rien.fait.issue === 'rien', rien.su?.dOu]).toEqual([true, 'notoire']);
  });

  it('une fois par mois et par place, réussi ou non ; l’autre approche reste ouverte', () => {
    const { o, ligue } = devantB();
    fermer(o, () => {
      approcher(o, ligue, 'reperer', MANQUE);
      expect(refusDOrdonner(etat(o), ligue as never, vers('reperer', B))).toMatchObject({ motif: 'approcheFaite' });
      expect(refusDOrdonner(etat(o), ligue as never, vers('infiltrer', B))).toBeNull();
    });
    const relue = rouverte(devantB().o, (s) => ({ compagnies: s.compagnies.map((c) => (c.faction === LIGUE ? { ...c, approches: { [B]: { reperer: s.gameTime } } } : c)) }), JOUR);
    fermer(relue, () => {
      const id = etat(relue).compagnies.find((c) => c.faction === LIGUE)!.id;
      expect(refusDOrdonner(etat(relue), id, vers('reperer', B)), 'à la sauvegarde').toMatchObject({ motif: 'approcheFaite' });
    });
  });

  it('nul n’approche les siens, un lieu sans garnison, ni rien sous la règle éteinte', () => {
    const { o, ligue } = devantB(), { o: eteinte, ligue: autre } = devantB({ regles: { [REGLE_DU_RENSEIGNEMENT]: false } });
    const guilde = poserSous(o, 'Guilde', ['g'], A, GUILDE, undefined);
    fermer(o, () => fermer(eteinte, () => {
      expect(refusDOrdonner(etat(o), ligue as never, vers('reperer', B))).toBeNull();
      expect([[o, guilde, B], [o, ligue, D], [eteinte, autre, B]].map(([p, id, lieu]) => refusDOrdonner(etat(p as PartieAuGroupe), id as never, vers('reperer', lieu as string))?.motif))
        .toEqual(['ordreNonOffert', 'ordreNonOffert', 'ordreNonOffert']);
    }));
  });
});

describe('un complice dans la place (ADE II 08 l.75-77)', () => {
  it('gagné, il renseigne ; manqué, l’infiltré est pris s’il ne sème pas la garde', () => {
    const { o, ligue } = devantB({ hommes: 43 }), { o: rate, ligue: pris } = devantB({ hommes: 43 });
    fermer(o, () => fermer(rate, () => {
      approcher(o, ligue, 'infiltrer', REUSSI);
      expect([issues(o), complicesDe(o, B), sait(o, ligue, B)]).toMatchObject([['complice'], [ligue], { hommes: 43, dOu: 'vue' }]);
      expect(refusDOrdonner(etat(o), ligue as never, vers('infiltrer', B)), 'un seul').toMatchObject({ motif: 'approcheFaite' });
      approcher(rate, pris, 'infiltrer', PERDU);
      expect([complicesDe(rate, B), captifsEnJeu(etat(rate)).map((c) => [c.lieu, c.gardien])]).toEqual([undefined, [[B, undefined]]]);
    }));
  });

  it('il ouvre la porte à l’assaut, une fois : l’enceinte ne compte plus, ni pour l’IA qui décide', () => {
    const assaut = (complice: boolean) => {
      const { o, ligue } = devantB({ close: true, hommes: 10 });
      const p = rouverte(o, (s: Jeu) => ({
        compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, position: { lieu: B as never }, effectif: garnison(17) as never } : c)),
        ...(complice ? { postesDesLieux: { ...s.postesDesLieux, [B]: { ...s.postesDesLieux[B as never], complices: [ligue as never] } } } : {}),
      }), JOUR);
      return fermer(p, () => {
        const decide = conduiteDuSiege(etat(p), compagnieParId(etat(p), ligue as never)!, 0);
        lesDesA(5, 50, () => donnerLAssaut(p, ligue));
        return [decide, issues(p), complicesDe(p, B), tenantEn(p, B)];
      });
    };
    expect(assaut(true)).toEqual(['assaillir', ['porteOuverte'], undefined, { faction: { id: LIGUE } }]);
    expect(assaut(false)).toEqual(['tenir', [], undefined, { faction: { id: GUILDE } }]);
  });

  it('un Guet le démasque un jour : il est perdu, et la place prend sa compagnie pour hostile', () => {
    const { o, ligue } = devantB({ sous: deJours(8), veilleurs: 5 });
    const p = rouverte(o, (s: Jeu) => ({ postesDesLieux: { ...s.postesDesLieux, [B]: { ...s.postesDesLieux[B as never], complices: [ligue as never] } } }), deJours(8));
    fermer(p, () => {
      lesDesA(5, 90, () => tour(p));
      expect(complicesDe(p, B)).toEqual([ligue]);
      const avant = ententeEnvers(etat(p), GUILDE as never, { id: ligue as never, faction: LIGUE as never });
      lesDesA(5, 1, () => tour(p));
      expect([complicesDe(p, B), issues(p)]).toEqual([undefined, ['decouvert']]);
      expect(ententeEnvers(etat(p), GUILDE as never, { id: ligue as never, faction: LIGUE as never })).toBeLessThanOrEqual(avant);
    });
  });
});

describe('l’IA approche (MyEdO/game#7710)', () => {
  it('devant une place qu’elle ne peut forcer, elle y cherche un complice ; sans but à sa portée, elle fait compter la voisine qu’elle craint', () => {
    const sous = (but: 'chasser' | 'conquerir') => ({ ...JOUR, profilsDeCompagnie: { ...JOUR.profilsDeCompagnie, conquerants: { ...CONQUERANTS, ordres: { ...CONQUERANTS.ordres!, buts: { [but]: 1 }, rapportMin: 1 } } } });
    const { o, ligue } = devantB({ sous: sous('chasser'), profil: 'conquerants', hommes: 40 });
    fermer(o, () => {
      expect(ordreDeLIA(etat(o), ligue as never)).toEqual({ ordre: vers('reperer', B) });
      lesDesA(5, REUSSI, () => tour(o));
      expect([issues(o), sait(o, ligue, B)?.hommes, faits(o, 'ordre').some((f) => f.approche)], 'à l’insu du journal').toEqual([[], 40, false]);
    });
    const { o: devant, ligue: siege } = devantB({ sous: sous('conquerir'), close: true, profil: 'conquerants', hommes: 10 });
    const p = rouverte(devant, (s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.id === siege ? { ...c, position: { lieu: B as never }, assiege: s.gameTime, effectif: garnison(14) as never } : c)) }), sous('conquerir'));
    fermer(p, () => {
      expect(auLieu(p, B)).toBe(10);
      expect(ordreDeLIA(etat(p), siege as never).ordre).toEqual(vers('infiltrer', B));
    });
  });
});
