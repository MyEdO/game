/**
 * L'ENTRÉE DANS UNE SCÈNE CONSTRUITE (#5301) : l'hôte fait entrer le groupe d'une partie lancée dans une scène qu'il a
 * construite (`Partie.entrer`), le monde gardé : temps, drapeaux, et le drapeau que pose l'`onVictory` de son combat
 * direct, mené à son issue (`jouerLaRencontre`). La save d'une partie tenue dans une telle scène s'y recharge.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirAuGroupe, ouvrirLeLancement, type PartieOuverte } from './partie';
import { jouerLaRencontre } from './rencontre';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { buildScene, type EncounterSpec } from '../noyau/mapSpec';
import { creerPartie, ProjetRefuse, type Combatant, type Scene } from '../noyau/index';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from '../noyau/persistance/save';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { brouillonComplet } from '../noyau/creation/engagement.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { TIME_COST } from '../engine/timeCost';
import { t } from '../i18n';
import { composerLeJeu } from './catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import type { WorldMap } from '../noyau/worldMap';

const ENTREES = { graine: 1, regles: {}, cadence: 'auto', desFixes: false } as const;

/** Un héros d'épée bâtarde, à 60 en Capacité de Combat. */
const herosDEpee = (id: string): Combatant => heros(id, 60, ['epee-batarde'], { wounds: blessuresDeBase(14) });

/** L'arène `id`, en plein jour, ses drapeaux par défaut `flags`, et ses `rencontres`. */
const arene = (id: string, flags: Scene['flags'] = {}, rencontres: EncounterSpec[] = []): Scene =>
  ({ ...buildScene({ id, label: id, size: [14, 8], terrain: 'herbe', heroStart: [2, 4], ambientLight: 'jour', encounters: rencontres }), flags });

/** La partie lancée dans l'arène `depart`, aux drapeaux `flags`, par deux héros. */
const lancee = (flags: Scene['flags'] = {}): PartieOuverte =>
  ouvrirLeLancement(ENTREES, JEU_DE_TEST, () => ({ party: [herosDEpee('h1'), herosDEpee('h2')], scene: arene('depart', flags), projet: null }), () => {});

describe('Partie.entrer — le groupe entre dans une scène construite, le monde gardé (#5301)', () => {
  it('temps et drapeaux gardés d’une scène à l’autre, puis le drapeau de l’`onVictory` du combat direct', () => {
    const o = lancee({ pose: true });
    const { partie } = o;
    try {
      const attendre = partie.envoyer({ type: 'laisserPasserLeTemps', args: [600] });
      const avant = partie.etat().gameTime;
      const groupe = partie.etat().party.map((h) => h.id);

      const salle1 = partie.entrer({ scene: arene('salle-1', { pose: false }) });
      expect(salle1.issue).toBe('appliquee');
      const s1 = partie.etat();
      expect([s1.scene?.id, s1.campaignSceneId, s1.mode], 'le groupe n’est pas entré dans la scène construite').toEqual(['salle-1', 'salle-1', 'exploration']);
      expect(s1.gameTime, 'le temps ne suit pas celui du monde').toBe(avant + TIME_COST.sceneTransition);
      expect(s1.flags.pose, 'le drapeau du monde cède au défaut de la scène').toBe(true);
      expect(s1.party.map((h) => h.id), 'le groupe a changé').toEqual(groupe);

      const victoire = { kind: 'effet', effet: { type: 'setFlag', flag: 'vaincu' } } as const;
      const gobelin: EncounterSpec = { id: 'gobelin', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 11, y: 4 } }] };
      const entree = partie.entrer({ scene: arene('salle-2', {}, [gobelin]), combat: { rencontre: 'gobelin', onVictory: victoire } });
      expect(partie.etat().scene?.id).toBe('salle-2');
      expect(jouerLaRencontre(o, [o.lancement, attendre, salle1, entree]).issue, 'le combat direct n’est pas gagné').toBe('victoire');
      const s2 = partie.etat();
      expect(s2.flags, 'l’`onVictory` n’a pas posé son drapeau, ou le monde est perdu').toMatchObject({ pose: true, vaincu: true });
      expect(s2.gameTime, 'le temps ne suit pas celui du monde').toBeGreaterThanOrEqual(s1.gameTime + TIME_COST.sceneTransition);
    } finally {
      partie.fermer();
    }
  });

  it('sous une couche narrative dont une Ambition désigne un lieu de la carte, l’entrée la juge sur la carte de la partie (MyEdO/game#7315)', () => {
    const lieu = lieuDeTest('havre');
    const worldMap: WorldMap = { id: 'carte', label: 'Carte', routes: [], places: [{ id: lieu, label: 'Havre', pos: { x: 0, y: 0 }, scene: { id: 'depart' } }] };
    const etapes = [{ id: 'arrivee', desc: 'Arriver au havre.', quand: { kind: 'position' as const, lieu: { lieu: { id: lieu } } } }];
    const narratif = { ...emptyNarratif(), ambitions: [{ id: 'voyage', titre: 'Voyager', desc: 'Voyager.', sorte: { id: 'ambition-longue' as const }, etapes }] };
    const { partie } = ouvrirLeLancement(ENTREES, JEU_DE_TEST, () => ({ party: [herosDEpee('h1')], scene: arene('depart'), worldMap, narratif, projet: null }), () => {});
    try {
      expect(partie.entrer({ scene: arene('salle-1') }).issue).toBe('appliquee');
      expect(partie.etat().scene?.id).toBe('salle-1');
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
      texte = exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-11-29T00:00:00.000Z'));
    } finally {
      partie.fermer();
    }
    const lue = lireSave(texte, null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const rechargee = creerPartie(chargerLaSave(lue, cat).etat, { graine: 1, catalogue: composerLeJeu({ regles: {} }), cadence: 'auto', desFixes: false, persisterLeHeros: () => {} });
    try {
      expect([rechargee.etat().scene?.id, rechargee.etat().campaignSceneId]).toEqual(['salle-1', 'salle-1']);
    } finally {
      rechargee.fermer();
    }
  });

  it('le groupe d’une compagnie recrutée par les gestes du noyau entre en scène et mène son combat direct à l’issue (#5420)', () => {
    const o = ouvrirAuGroupe(ENTREES, JEU_DE_TEST, () => {});
    const { partie } = o;
    try {
      const gestes = [
        ...['Ada', 'Bert', 'Cuno'].map((nom) => partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon: brouillonComplet(nom) }] })),
      ];
      expect(gestes.map((g) => g.issue)).toEqual(['appliquee', 'appliquee', 'appliquee']);
      const gobelin: EncounterSpec = { id: 'gobelin', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 8, y: 6 } }] };
      const entree = partie.entrer({ scene: arene('lisiere', {}, [gobelin]), combat: { rencontre: 'gobelin' } });
      expect(partie.etat().screen, 'la scène entrée n’est pas à l’écran').toBe('campaign');
      expect(jouerLaRencontre(o, [...gestes, entree]).issue).toBe('victoire');
    } finally {
      partie.fermer();
    }
  });

  it('une scène ou un combat direct que la porte refuse n’est pas entré', () => {
    const { partie } = lancee();
    try {
      const gobelin: EncounterSpec = { id: 'gobelin', enemies: [{ creature: { id: 'jeune-gobelin' }, pos: { x: 11, y: 4 } }] };
      const doublee = arene('doublee', {}, [gobelin]);
      doublee.encounters.push(structuredClone(doublee.encounters[0]));
      expect(() => partie.entrer({ scene: doublee })).toThrow(ProjetRefuse);
      expect(() => partie.entrer({ scene: arene('sans-rencontre'), combat: { rencontre: 'gobelin' } }), 'un combat direct absent de la scène est entré').toThrow(t('refus.rencontreInconnue', { id: 'gobelin' }));
      expect(partie.etat().scene?.id).toBe('depart');
    } finally {
      partie.fermer();
    }
  });
});
