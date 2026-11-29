/**
 * L'ENTRÉE DANS UNE SCÈNE CONSTRUITE (#5301) : l'hôte fait entrer le groupe d'une partie lancée dans une scène qu'il a
 * construite (`Partie.entrer`), le monde gardé : temps, drapeaux, et le drapeau que pose l'`onVictory` de son combat
 * direct, mené à son issue (`jouerLaRencontre`). La save d'une partie tenue dans une telle scène s'y recharge.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeLancement, type PartieOuverte } from './partie';
import { jouerLaRencontre } from './rencontre';
import { TAILLE_DU_GROUPE_DE_TEST } from '../noyau/banc.testkit';
import { buildScene, type EncounterSpec } from '../noyau/mapSpec';
import { creerPartie, ProjetRefuse, type Combatant, type Scene } from '../noyau/index';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../noyau/persistance/save';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ruleOverrides } from '../engine/policy';
import { TIME_COST } from '../engine/timeCost';
import { t } from '../i18n';

const ENTREES = { graine: 1, regles: {}, cadence: 'auto', desFixes: false } as const;

/** Un héros d'épée bâtarde, à 60 en Capacité de Combat. */
function heros(id: string): Combatant {
  const h = combattantDeTest({ id, label: id, kind: 'heros', characteristics: { 'capacite-de-combat': 60, 'capacite-de-tir': 60, endurance: 40, force: 40 }, wounds: blessuresDeBase(14), fate: 2 });
  h.items = [itemFromTrappingById('epee-batarde', idsDeTest)!];
  recomputeLoadout(h);
  return h;
}

/** L'arène `id`, en plein jour, ses drapeaux par défaut `flags`, et ses `rencontres`. */
const arene = (id: string, flags: Scene['flags'] = {}, rencontres: EncounterSpec[] = []): Scene =>
  ({ ...buildScene({ id, label: id, size: [14, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: rencontres }), flags });

/** La partie lancée dans l'arène `depart`, aux drapeaux `flags`, par deux héros. */
const lancee = (flags: Scene['flags'] = {}): PartieOuverte =>
  ouvrirLeLancement(ENTREES, TAILLE_DU_GROUPE_DE_TEST, () => ({ party: [heros('h1'), heros('h2')], scene: arene('depart', flags), projet: null }), () => {});

describe('Partie.entrer — le groupe entre dans une scène construite, le monde gardé (#5301)', () => {
  it('temps et drapeaux gardés d’une scène à l’autre, puis le drapeau de l’`onVictory` du combat direct', () => {
    const o = lancee({ pose: true });
    const { partie } = o;
    try {
      partie.envoyer({ type: 'laisserPasserLeTemps', args: [600] });
      const avant = partie.etat().gameTime;
      const groupe = partie.etat().party.map((h) => h.id);

      expect(partie.entrer({ scene: arene('salle-1', { pose: false }) }).issue).toBe('appliquee');
      const s1 = partie.etat();
      expect([s1.scene?.id, s1.campaignSceneId, s1.mode], 'le groupe n’est pas entré dans la scène construite').toEqual(['salle-1', 'salle-1', 'exploration']);
      expect(s1.gameTime, 'le temps ne suit pas celui du monde').toBe(avant + TIME_COST.sceneTransition);
      expect(s1.flags.pose, 'le drapeau du monde cède au défaut de la scène').toBe(true);
      expect(s1.party.map((h) => h.id), 'le groupe a changé').toEqual(groupe);

      const victoire = { kind: 'effet', effet: { type: 'setFlag', flag: 'vaincu' } } as const;
      const gobelin: EncounterSpec = { id: 'gobelin', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 11, y: 4 } }] };
      const entree = partie.entrer({ scene: arene('salle-2', {}, [gobelin]), combat: { rencontre: 'gobelin', onVictory: victoire } });
      expect(partie.etat().scene?.id).toBe('salle-2');
      expect(jouerLaRencontre(o, entree).issue, 'le combat direct n’est pas gagné').toBe('victoire');
      const s2 = partie.etat();
      expect(s2.flags, 'l’`onVictory` n’a pas posé son drapeau, ou le monde est perdu').toMatchObject({ pose: true, vaincu: true });
      expect(s2.gameTime, 'le temps ne suit pas celui du monde').toBeGreaterThanOrEqual(s1.gameTime + TIME_COST.sceneTransition);
    } finally {
      partie.fermer();
    }
  });

  it('une save tenue dans une scène construite se recharge dans cette scène', () => {
    const { partie } = lancee();
    let texte: string;
    let cat: Catalogue;
    try {
      partie.entrer({ scene: arene('salle-1') });
      cat = partie.etat().catalogue;
      texte = exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-11-29T00:00:00.000Z', ruleOverrides()));
    } finally {
      partie.fermer();
    }
    const lue = lireSave(texte, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const rechargee = creerPartie(chargerLaSave(lue, cat).etat, { graine: 1, reglesMaison: {}, cadence: 'auto', desFixes: false, persisterLeHeros: () => {} });
    try {
      expect([rechargee.etat().scene?.id, rechargee.etat().campaignSceneId]).toEqual(['salle-1', 'salle-1']);
    } finally {
      rechargee.fermer();
    }
  });

  it('une scène ou un combat direct que la porte refuse n’est pas entré', () => {
    const { partie } = lancee();
    try {
      const gobelin: EncounterSpec = { id: 'gobelin', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 11, y: 4 } }] };
      const doublee = arene('doublee', {}, [gobelin]);
      doublee.encounters.push(structuredClone(doublee.encounters[0]));
      expect(() => partie.entrer({ scene: doublee })).toThrow(ProjetRefuse);
      expect(() => partie.entrer({ scene: arene('sans-rencontre'), combat: { rencontre: 'gobelin' } }), 'un combat direct absent de la scène est entré').toThrow(t('combat.refus.rencontreInconnue', { id: 'gobelin' }));
      expect(partie.etat().scene?.id).toBe('depart');
    } finally {
      partie.fermer();
    }
  });
});
