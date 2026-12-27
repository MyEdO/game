/**
 * Un combat entier sans cases (#7456) sur la rue du n° 48, IA contre IA, à graine : un combattant ouvre la porte du
 * greffe (#7605), on monte sa volée, on charge, on tire, on se replie, et tout finit à l'étage. Du premier Round au
 * dernier, aucune lecture de la grille.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetCadence } from '../engine/cadence';
import * as grille from '../engine/grid';
import { estContinue, type Echelle } from '../geometry/grid';
import { catalogueDeLaPartie } from '../hote/contenu';
import { nouvelEntete, ouvrirLaPartie } from '../hote/partieDeTest';
import { choisirSansJoueur, jouerLaRencontre } from '../hote/rencontre';
import { JEU_DE_TEST, SANS_DEROUTE } from './banc.testkit';
import { portesDuMobile } from './marcheDuGroupe';
import { activeCombatant } from './combat/arme';
import * as empreinte from './monde/footprint';
import * as chemins from './monde/path';
import * as cases from './monde/scene';
import * as zones from './monde/zones';

afterEach(() => { vi.restoreAllMocks(); resetCadence(); });

/** Chaque lecteur de cases, qui lève quand `lit` le dit de son appel. */
function interdire<M extends object>(module: M, noms: readonly (keyof M & string)[], lit: (args: unknown[]) => boolean): void {
  const lecteurs = module as Record<string, (...args: unknown[]) => unknown>;
  for (const nom of noms) {
    const lire = lecteurs[nom];
    vi.spyOn(lecteurs, nom).mockImplementation((...args) => {
      if (lit(args)) throw new Error(`${nom} lit la grille d’une scène au déplacement libre`);
      return lire(...args);
    });
  }
}

/** Le combat de la rue du n° 48 à `graine`, joué jusqu'à son issue : ses gestes, et où chacun se tenait au début et à la fin. */
function jouer(graine: number) {
  const catalogue = catalogueDeLaPartie([]);
  const ouverte = ouvrirLaPartie(catalogue, JEU_DE_TEST, nouvelEntete(catalogue, 'rue-du-48', { graine, cadence: 'auto', regles: SANS_DEROUTE }), () => {});
  const { partie } = ouverte, etages = () => new Map(partie.etat().battle!.combatants.map((c) => [c.id, c.pos!.z ?? 0]));
  const gestes = new Set<string>(), depart = etages();
  const portes = new Set<string>();
  let fin = depart, chargeALEtage = false;
  const libre = (args: unknown[]) => (args[0] as { deplacement?: string } | null)?.deplacement === 'libre';
  interdire(cases, ['isWalkable', 'tileAt', 'heightAt'], libre);
  interdire(chemins, ['walkNeighbors'], libre);
  interdire(grille, ['chebyshev'], () => true);
  interdire(empreinte, ['footprintChebyshev', 'footprintTiles'], () => true);
  interdire(zones, ['discTiles'], ([, , , echelle]) => !estContinue(echelle as Echelle | undefined));
  const { issue } = jouerLaRencontre(ouverte, [ouverte.lancement], {
    choisir: choisirSansJoueur,
    ecouter: ({ journal }) => {
      const etat = partie.etat(), actif = etat.battle && activeCombatant(etat.battle);
      if (!etat.battle) return;
      fin = etages();
      for (const e of journal) if (e.de === 'combat') {
        gestes.add(e.evenement.kind);
        chargeALEtage ||= e.evenement.kind === 'charge' && !!actif?.pos?.z;
      }
      for (const p of portesDuMobile(etat)) if (p.kind === 'door-open') portes.add(p.id);
    },
  });
  partie.fermer();
  return { issue, gestes, depart, fin, portes, chargeALEtage };
}

describe('la rue du n° 48', () => {
  it('se joue de la rue à l’étage, sans lire une case', () => {
    const { issue, gestes, depart, fin, portes, chargeALEtage } = jouer(11);
    expect([issue, portes.size > 0]).toEqual(['victoire', true]);
    expect([...gestes]).toEqual(expect.arrayContaining(['charge', 'attaque', 'tir']));
    const heros = [...depart.keys()].filter((id) => !id.startsWith('enemy-'));
    expect(heros.map((id) => depart.get(id))).toEqual([0, 0, 0]);
    expect(heros.filter((id) => fin.get(id)! >= 1).length).toBeGreaterThan(1);
    expect(chargeALEtage).toBe(true);
  }, 60_000);

  it('la fuite s’y joue aussi, sans lire une case', () => {
    expect([...jouer(12).gestes]).toContain('fuite');
  }, 60_000);
});
