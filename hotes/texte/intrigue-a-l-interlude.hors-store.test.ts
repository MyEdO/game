/**
 * L'intrigue menée à l'interlude par l'hôte texte (HEPG 51 l.172 ; SWC 07 l.169-189 ; MyEdO/game#7489) : le même geste
 * que toute Activité, `fenetreChoisir` puis les gestes du jet ; un acte fermé dit sa raison.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import { emptyNarratif } from '../../src/noyau/monde/campaignNarratif';
import { flowFromEffects } from '../../src/noyau/monde/flow';
import { groupeDeScenario } from '../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { t as traduire } from '../../src/i18n';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';

const HEROS = 'soldat-de-test';
const SALON: TestScenario = {
  id: 'salon-de-fixture', order: 1, category: 'scenarios', icon: 'navigation/campagne', title: 'Salon', tests: 'Fixture.', partyNote: 'Soldat',
  construire: (idNeuf, cat) => ({
    party: groupeDeScenario(idNeuf, ['soldat']),
    scene: {
      ...emptyScene('salon', 8, 8, cat),
      entities: [{ id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } }],
      triggers: [{ id: 'sortie', rect: { x: 3, y: 0, w: 5, h: 8 }, once: true, flow: flowFromEffects([
        {
          type: 'setObjective', id: 'pacte', titre: 'Le pacte', desc: 'Rallier la dame.', when: { kind: 'intrigue', objectif: 'pacte', adhesion: { id: 'interet-passager' } },
          intrigue: { methode: { id: 'intrigue' }, target: { presetId: 'dame' }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }] },
        },
        { type: 'interlude', semaines: 3 },
      ]) }],
    },
    narratif: { ...emptyNarratif(), presetsPnj: [{ id: 'dame', base: { id: 'humain' }, profil: { label: 'Dame Elviel' } }] },
  }),
};

const CATALOGUE = catalogueDeLaPartie([SALON]);

afterEach(fermerLaTable);

describe('l’intrigue à l’interlude, à l’hôte texte', () => {
  it('se choisit parmi les Activités, joue son Test, et l’acte déjà joué dit sa raison', () => {
    const t = table(undefined, [SALON]);
    expect(t.nouvelle(SALON.id, { graine: 7 }).erreur).toBeFalsy();
    const etat = () => {
      const { entete, gestes } = lireLeFichier(CATALOGUE, contenu.campagnes, t.fichier());
      const { partie } = rejouer(CATALOGUE, contenu.campagnes, contenu, entete, gestes);
      try { return partie.etat(); } finally { partie.fermer(); }
    };
    const choisir = (axe: string, valeur: unknown) => verbe('fenetreChoisir', 'interlude', axe, valeur, HEROS);
    /** Joue chaque étape ouverte, un choix à « non », jusqu'à ce que l'interlude reprenne la main. */
    const derouler = () => {
      for (let i = 0; i < 20; i++) {
        const p = etat().pendingCascade;
        if (!p) return;
        const etape = p.participants[p.cursor];
        if (etape?.options) t.jouer(verbe('jetRegler', 'cascade', 'choix', 'non', etape.id));
        else if (etape) t.jouer(verbe('jetLancer', etape.table || etape.de ? 'cascadeTirage' : 'cascade', etape.id));
        t.jouer(verbe('jetValider', 'cascade'));
      }
    };
    t.jouer(verbe('cliquerLaCase', { x: 5, y: 1 }));
    derouler();
    expect(etat().interlude?.phase).toBe('activities');
    expect(t.lire('vue').texte).toContain('axe: "activite"');
    const calomnier = () => t.lire('offres', { id: 'calomnier' }).lignes;
    expect(t.lire('offres').lignes[0]).toMatch(new RegExp(`^${HEROS} · 3/3 Activités · \\d+ fermée`));
    expect(calomnier()).toEqual([`${HEROS} · 3/3 Activités`, expect.stringMatching(/^ {2}calomnier · [^·]+$/)]);
    const r = t.jouer(choisir('activite', 'calomnier'), choisir('pratiquer', true));
    expect(r.erreur, r.texte).toBeFalsy();
    derouler();
    expect(etat().objectives[0].intrigue?.modificateurs, 'réussi ou manqué, la rumeur laisse sa trace').toHaveLength(1);
    expect(calomnier().join(' ')).toContain(`fermée : ${traduire('refus.intrigueDejaALInterlude')}`);
    const refus = t.jouer(choisir('activite', 'calomnier'));
    expect(refus.erreur).toBeTruthy();
    expect(refus.texte).toContain(traduire('refus.intrigueDejaALInterlude'));
  });
});
