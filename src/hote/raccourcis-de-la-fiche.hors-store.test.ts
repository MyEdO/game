/** Les emplacements rapides sur la fiche d'un héros (`fiche.rapides`, MyEdO/game#7779) : ouverts au volet, garnis,
 *  échangés et vidés par leurs seuls boutons, hors combat, et en combat pour l'actif. */
import { beforeEach, describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import type { BattleState } from '../noyau/etatDeBataille';
import type { Bouton, Choix, FicheOuverte } from './elements';
import { zonesDeLaFiche } from './fiche';
import { emptyScene } from '../noyau/monde/sceneNeuve';

let banc: Banc;
let fiche: FicheOuverte;
const zones = (porteur = fiche) => zonesDeLaFiche(banc.getState(), porteur);
const cases = () => zones()['fiche.rapides'];
const volet = () => zones()['fiche.objet'][0];
const listes = () => volet().page!.elements.filter((e): e is Choix => e.type === 'liste');
/** Presse `b` : ouvre la fiche qu'il montre, ou joue son verbe. */
function presser(b: Bouton): void {
  if ('fiche' in b.jeu) return void (fiche = b.jeu.fiche!);
  if (!('type' in b.jeu)) throw new Error(`geste inattendu : ${b.id}`);
  const { type, args } = b.jeu;
  (banc.getState() as unknown as Record<string, (...a: unknown[]) => void>)[type](...args);
}
const choisir = (libelle: string) => presser(listes().flatMap((l) => l.valeurs).find((v) => v.libelle === libelle)!);
const noms = () => cases().map((c) => (c.icone ? c.libelle : null));

const heros = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x: 1, y: 1 }, spells: ['flechette', 'choc'] });

beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ mode: 'exploration', scene: emptyScene('s', 20, 20), battle: null, party: [heros('h'), heros('h2')] });
  fiche = { porteur: 'h' };
});

const DEFENSE = 'Défensive (Corps à corps (Bagarre))';

describe('les emplacements rapides sur la fiche', () => {
  it('six cases, celles qu’il laisse à ses gestes habituels ; chacune s’ouvre au volet et s’y referme', () => {
    expect(noms()).toEqual(['Fléchette', 'Choc', 'Charger', DEFENSE, 'Course', 'Se désengager']);
    expect(cases()[0].apercu, 'son sort se lit au survol').toMatchObject({ nom: 'Fléchette' });
    presser(cases()[4]);
    expect(volet()).toMatchObject({ id: 'raccourci/4', nom: t('ecran.rapide.raccourci', { n: 5 }), elements: [{ type: 'bouton', libelle: t('ecran.rapide.vider') }] });
    expect(cases().map((c) => c.presse)).toEqual([false, false, false, false, true, false]);
    expect(listes().map((l) => l.libelle)).toEqual([t('ecran.offre.incantation'), t('ecran.offre.defensive'), t('ecran.rapide.actions')]);
    expect(listes()[0].valeurs.map((v) => [v.libelle, v.detail])).toEqual([['Fléchette', t('ecran.rapide.deja', { n: 1 })], ['Choc', t('ecran.rapide.deja', { n: 2 })]]);
    presser(cases()[4]);
    expect(zones()['fiche.objet']).toEqual([]);
  });

  it('se garnit, s’échange et se vide, le volet restant ouvert', () => {
    presser(cases()[4]);
    choisir('Défensive (Esquive)');
    expect(noms()).toEqual(['Fléchette', 'Choc', 'Charger', DEFENSE, 'Défensive (Esquive)', 'Se désengager']);
    choisir('Fléchette');
    expect(noms()).toEqual(['Défensive (Esquive)', 'Choc', 'Charger', DEFENSE, 'Fléchette', 'Se désengager']);
    expect(volet().page!.elements.find((e) => e.id === 'sous')).toMatchObject({ texte: 'Fléchette' });
    presser(volet().elements[0] as Bouton);
    expect(noms()).toEqual(['Défensive (Esquive)', 'Choc', 'Charger', DEFENSE, null, 'Se désengager']);
    expect(banc.getState().refus).toBeNull();
  });

  it('dit ce que le héros n’a plus', () => {
    presser(cases()[1]);
    choisir('Choc');
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, spells: ['flechette'] })) });
    expect(cases()[1].detail).toBe(`Choc · ${t('refus.plusEnMain')}`);
  });

  it('en combat, l’actif seul garnit les siens, ce qui ne se joue pas à cet instant compris ; aucun autre porteur n’en a', () => {
    const [h, h2] = [heros('h'), heros('h2')];
    const battle: BattleState = {
      combatants: [h, h2], order: ['h', 'h2'], baseOrder: ['h', 'h2'], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: true, log: [], over: null, zones: [],
    };
    banc.setState({ mode: 'battle', battle, party: [h, h2] });
    presser(cases()[3]);
    expect(listes().flatMap((l) => l.valeurs).filter((v) => v.refus !== null)).toEqual([]);
    choisir('Défensive (Esquive)');
    expect(noms()[3]).toBe('Défensive (Esquive)');
    expect(zones({ porteur: 'h2' })['fiche.rapides']).toEqual([]);
  });
});
