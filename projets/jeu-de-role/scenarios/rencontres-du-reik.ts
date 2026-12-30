/**
 * « Rencontres du Reik » : un voyage en barge de Kemperbad à Grissenwald et sur le Stir, sa table de rencontres et celle de
 * l'écluse, la Couronne Rouge aperçue sur la berge, les incendiaires du quai et la Maria Borger. MSR 04 l.39-53 ; MSR 05 l.7 ;
 * MSR 06 l.40-48 ; MSRC 05 l.59-186 ; MSRC 06 l.87-130 ; MSRC 10 ; MyEdO/game#6595
 *
 * Valeurs d'adaptation : la Couronne Rouge au premier jour et la Maria Borger au premier jour du
 * Stir ; 120 km de Kemperbad à Grissenwald, 10 jusqu'à l'écluse ; le bateau laissé sans garde perd la moitié de ses Blessures.
 */
import { carteEcrite, entreeDe, flowFromEffects, testFlow, type Catalogue, type Combatant, type FabriqueDId, type Scene } from '../../../src/noyau';
import { groupeDeScenario, herosDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { renforcerCompetence, type TestScenario } from '../../../src/scenes/test-scenarios/_shared';
import { bergeDuReik } from './_berge-du-reik';
import { construireMariaBorger, CROISEE, SCENE as MARIA_BORGER } from './_maria-borger';

const QUAI = 'reik-quai-de-kemperbad', EMBUSCADE = 'reik-embuscade', CAVALIERS = 'reik-cavaliers';
/** Les deux cavaliers de la Couronne Rouge ont été croisés. */
export const COURONNE_ROUGE = 'couronne-rouge-croisee';
const NUIT_PASSEE = 'nuit-de-kemperbad-passee';
const VEHICULE = 'barge-fluviale' as const;

/** L'apothicaire à la barre, qui sait lire le fleuve. MSRC 06 l.93, l.118 */
function batelier(idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const heros = herosDeScenario(idNeuf, 'apothicaire');
  renforcerCompetence(heros, 'voile', 40, 'chaland', cat);
  renforcerCompetence(heros, 'savoir', 30, 'voies-fluviales', cat);
  return heros;
}

/** Le prêtre, qui sait nommer une morsure et lire un blason. MSRC 05 l.81, l.94 */
function erudit(idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const heros = herosDeScenario(idNeuf, 'pretre');
  renforcerCompetence(heros, 'savoir', 20, 'mort-vivant', cat);
  renforcerCompetence(heros, 'savoir', 20, 'heraldique', cat);
  return heros;
}

/** Le quai de Kemperbad, où deux loubards viennent la nuit brûler le bateau. MSR 04 l.49-53 */
const construireQuai = (cat: Catalogue, brulure: number): Scene => bergeDuReik({
  id: QUAI, label: 'Kemperbad, les quais', barge: 'Votre barge',
  startMessage: { texte: 'Votre barge est à quai. Ouvrez la carte pour descendre vers Grissenwald ou remonter le Stir : le dé du jour y fait une rencontre à 8, l’écluse a les siennes ; si des cavaliers vous ont vus sur le fleuve, revenez passer une nuit ici.' },
  entities: [
    {
      id: 'tresse-d-ail', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 8, y: 7 }, label: 'Étal d’un maraîcher',
      usable: { actions: [{ id: 'prendre', label: 'Prendre des cordes d’ail', unique: true, flow: flowFromEffects([{ type: 'giveTrapping', objet: { id: 'cordes-d-ail' } }]) }] },
    },
    {
      id: 'amarres', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 6, y: 6 }, label: 'Les amarres de votre barge',
      usable: { actions: [{
        id: 'nuit', label: 'Passer la nuit à quai', when: { kind: 'flag', expr: `${COURONNE_ROUGE},!${NUIT_PASSEE}` }, refus: { texte: 'Rien ne menace votre bateau cette nuit.' },
        flow: { kind: 'sequence', etapes: [
          flowFromEffects([{ type: 'setFlag', flag: NUIT_PASSEE }, { type: 'setTime', phase: 'nuit' }]),
          {
            kind: 'choix', invite: 'La nuit tombe sur les quais. Deux hommes rôdent près des pontons.',
            options: [
              { id: 'garde', label: 'Monter la garde à bord', flow: flowFromEffects([{ type: 'journal', desc: 'Deux loubards sautent sur la rive, une torche à la main.' }, { type: 'startCombat', encounter: { id: 'incendiaires' } }]) },
              { id: 'auberge', label: 'Dormir à l’auberge', flow: flowFromEffects([{ type: 'journal', desc: 'Au matin, la moitié du bordage est noire. La Garde vous retient jusqu’au soir, sans trouver personne.' }, { type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: brulure, ignoreTB: true, ignoreAP: true }] }, { type: 'setTime', phase: 'crepuscule' }]) },
            ],
          },
        ] },
      }] },
    },
  ],
  encounters: [{
    id: 'incendiaires', hidden: true,
    enemies: [
      { creature: { id: 'humain-malfrat' }, pos: { x: 9, y: 8 }, facing: 'O', label: 'Loubard' },
      { creature: { id: 'humain-malfrat' }, pos: { x: 9, y: 9 }, facing: 'O', label: 'Loubard' },
    ],
    onVictory: flowFromEffects([
      { type: 'journal', desc: '« Une dame très gentille nous a payés, pour décourager un prétendant trop zélé ! » La Garde vous retient quelques heures.' },
      { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] },
    ]),
  }],
}, cat);

/** La rive où passent les deux cavaliers de la Couronne Rouge. MSR 04 l.43-47 */
const construireCavaliers = (cat: Catalogue): Scene => {
  const cavaliers = [{ id: 'cavalier', label: 'Voyageur au chapeau', x: 11 }, { id: 'cavaliere', label: 'Voyageuse', x: 12 }];
  const partir = cavaliers.map(({ id, x }) => ({ type: 'moveEntity' as const, id: { id }, to: { x, y: 11 }, remove: true }));
  return bergeDuReik({
    id: CAVALIERS, label: 'Au fil du Reik', barge: 'Votre barge',
    entities: cavaliers.map(({ id, label, x }) => ({ id, kind: 'personnage', creature: { id: 'humain' }, label, pos: { x, y: 8 }, facing: 'O' })),
    startMessage: { texte: 'La berge s’ouvre devant vous. Deux voyageurs y remontent vers Kemperbad.' },
    triggers: [{ id: 'cavaliers', rect: { x: 0, y: 0, w: 14, h: 12 }, once: true, flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: CAVALIERS } }]) }],
    dialogues: [{
      id: CAVALIERS, start: { id: 'berge' },
      nodes: [{
        id: 'berge', desc: 'Ils passent au pas de leurs chevaux de bât. L’homme garde les yeux baissés sous un chapeau à large bord.',
        choix: [{
          id: 'devisager', label: 'Chercher son visage sous le chapeau.',
          flow: { kind: 'sequence', etapes: [
            flowFromEffects([{ type: 'endDialogue' }]),
            testFlow(
              { skill: { id: 'perception' }, difficulty: 'difficile', easierIf: { hasTalent: 'sixieme-sens', steps: 1 }, label: 'Reconnaître le cavalier', stake: { authored: 'Reconnaître le visage que le chapeau cache : sinon ce ne sont que deux voyageurs.' } },
              flowFromEffects([{ type: 'journal', desc: 'Ernst Heidlemann, que vous avez vu à Altdorf ! Il croise votre regard, souffle un mot à la dame, et tous deux partent au galop.' }, ...partir]),
              flowFromEffects([{ type: 'journal', desc: 'Les deux voyageurs s’éloignent au pas. L’homme se retourne une fois vers votre barge.' }, ...partir]),
            ),
          ] },
        }],
      }],
    }],
  }, cat);
};

/** La rive où une bande de la table attaque la barge : elle y entre par l'est. */
const construireEmbuscade = (cat: Catalogue): Scene => bergeDuReik({
  id: EMBUSCADE, label: 'Au bord du Reik', barge: 'Votre barge', entryPoints: { rive: [10, 8] },
  encounters: [{ id: 'bande', enemies: [], adversaire: { id: 'rive' }, deroute: { premierTest: 1, difficulty: 'accessible' } }],
}, cat);

const construireHalte = (id: string, label: string, cat: Catalogue): Scene =>
  bergeDuReik({ id, label, barge: 'Votre barge', startMessage: { texte: `${label}. (Reprenez la carte pour repartir.)` } }, cat);

/** Le Stir remonté : le Mouvement de 8 de la barge moins un quart, son courant compris, le malus de ses eaux, et le chemin qu'elle y fait en six jours. MSR 06 l.46-48 */
const VITESSE_DU_STIR = 6, MALUS_DU_STIR = -10, KM_DU_STIR = 216;

/** Le Reik descend jusqu'à Kemperbad, où le Stir le rejoint. */
const COURS_VERS_KEMPERBAD = { source: { book: 'mort-sur-le-reik' as const, page: 54, note: 'MSR 06 l.7' } };

const construireCarte = () => {
  const commun = { modes: [VEHICULE], voie: { id: 'fluvial' as const }, rencontres: { id: 'rencontres-sur-le-reik' as const }, ambush: { scene: { id: EMBUSCADE }, encounter: 'bande' } };
  return carteEcrite({
    id: 'reik-carte', label: 'Le Reik et le Stir',
    places: [
      { id: 'kemperbad', label: 'Kemperbad', pos: { x: 50, y: 50 }, scene: { id: QUAI }, amarrage: 'simple' },
      { id: 'grissenwald', label: 'Grissenwald', pos: { x: 40, y: 78 }, scene: { id: 'reik-grissenwald' }, amarrage: 'simple' },
      { id: 'ecluse-du-stir', label: 'L’écluse du Stir', pos: { x: 56, y: 48 }, scene: { id: 'reik-ecluse-du-stir' }, amarrage: 'simple' },
      { id: 'haut-stir', label: 'Le haut du Stir', pos: { x: 82, y: 44 }, scene: { id: 'reik-haut-stir' }, amarrage: 'simple' },
    ],
    routes: [
      {
        id: 'r-reik', a: { id: 'kemperbad' }, b: { id: 'grissenwald' }, km: 120, aval: { id: 'kemperbad' }, provenances: { courant: COURS_VERS_KEMPERBAD }, ...commun,
        perils: [{
          label: 'Deux cavaliers sur la berge', chance: 100, when: { kind: 'flag', expr: `!${COURONNE_ROUGE}` },
          effects: [{ type: 'setFlag', flag: COURONNE_ROUGE }, { type: 'transition', scene: { id: CAVALIERS } }],
        }],
      },
      {
        id: 'r-ecluse', a: { id: 'kemperbad' }, b: { id: 'ecluse-du-stir' }, km: 10, aval: { id: 'kemperbad' }, provenances: { courant: COURS_VERS_KEMPERBAD }, ...commun, ecluses: 1, peage: { id: 'peage-de-l-ecluse-du-stir' }, rencontresALEcluse: { id: 'rencontres-a-l-ecluse' },
      },
      {
        id: 'r-stir', a: { id: 'ecluse-du-stir' }, b: { id: 'haut-stir' }, km: KM_DU_STIR, aval: { id: 'ecluse-du-stir' }, courantNegligeable: true, ...commun,
        navPenalty: MALUS_DU_STIR, speed: { [VEHICULE]: VITESSE_DU_STIR }, provenances: { courant: { source: { book: 'mort-sur-le-reik', page: 55, note: 'MSR 06 l.44' } }, speed: { source: { book: 'mort-sur-le-reik', page: 55, note: 'MSR 06 l.46' } } },
        perils: [{
          label: 'Une barge en détresse', chance: 100, when: { kind: 'flag', expr: `!${CROISEE}` },
          effects: [{ type: 'setFlag', flag: CROISEE }, { type: 'transition', scene: { id: MARIA_BORGER } }],
        }],
      },
    ],
  });
};

export const scenario: TestScenario = {
  id: 'rencontres-du-reik',
  order: 45,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Rencontres du Reik',
  tests:
    'Les rencontres que Mort sur le Reik prévoit sur l’eau : la table du fleuve au dé du jour, celle de l’écluse du Stir, deux '
    + 'cavaliers de la Couronne Rouge aperçus sur la berge et leurs incendiaires au quai de Kemperbad, et la Maria Borger, sa caisse et le '
    + 'comte qui y dort.',
  partyNote: 'Apothicaire (à la barre) · Soldat · Chasseur · Prêtre',
  construire: (idNeuf, cat) => {
    const max = entreeDe('vehicles', VEHICULE, cat)!.hull!.char.B;
    return {
      party: [batelier(idNeuf, cat), ...groupeDeScenario(idNeuf, 'soldat', 'chasseur'), erudit(idNeuf, cat)],
      scene: construireQuai(cat, Math.ceil(max / 2)),
      extraScenes: [construireHalte('reik-grissenwald', 'Grissenwald, les quais', cat), construireHalte('reik-ecluse-du-stir', 'L’écluse du Stir', cat), construireHalte('reik-haut-stir', 'Le ravin du Stir', cat), construireEmbuscade(cat), construireCavaliers(cat), construireMariaBorger(cat)],
      worldMap: construireCarte(),
      vessel: { vehicleId: VEHICULE, wounds: { current: max, max } },
    };
  },
  money: { gold: 40, silver: 0, brass: 0 },
};
