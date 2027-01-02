/**
 * SANDBOX combat « un terrain bien agencé, des mannequins bien placés » : un seul lieu qui exerce une
 * famille entière de systèmes liés, plutôt qu'un micro-test par mécanique. Cour d'entraînement de NUIT
 * (brouillard de guerre : ~5 cases de vue) — on entre en exploration (brouillard, forme d'arme via la
 * fiche), puis on franchit la lice (à l'EST) pour déclencher l'exercice au contact (`startCombat`).
 *
 * Systèmes couverts par le seul placement : tir & rechargement, ciblage & ligne de vue (muret de
 * couvert), brouillard/vision (lanterne portée + vision nocturne du Nain + sort Lumière), Engagé/charge/
 * désengagement et maniement de deux armes (sparring-partners), forme d'arme (fiche du Bretteur), combat
 * monté (monture libre à enfourcher), Explosion en zone (Sorcière). L'explosion-MINUTERIE (delayedEffect)
 * vit, elle, dans le scénario Opéra.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { acquerirTalent } from '../../engine/careerSlots';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { loadoutCreate, loadoutSetSlot } from '../../engine/items/lots';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import type { Combatant, ItemInstance } from '../../engine/types';
import type { Scene } from '../../noyau/monde/scene';
import type { CustomStatblock } from '../../engine/statblock';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import { herosDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import { especeDApparence } from '../../engine/authoringAppearance';
import { t } from '../../i18n';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';

/** Cible inerte : M 0 (ne bouge pas), beaucoup de Blessures (encaisse) → on observe le tir/ciblage.
 *  Son `appearance.species` (posé sur chaque exemplaire de la rencontre) est une donnée D'ATTENTE : aucun
 *  gabarit d'objet inanimé ne la lit — arbitrage du vrai gabarit de mannequin : #1075. */
const MANNEQUIN: CustomStatblock = { type: 'statblock',
  label: "Mannequin d'entraînement",
  char: { M: 0, 'capacite-de-combat': 5, 'capacite-de-tir': 0, force: 20, endurance: 35, initiative: 5, agilite: 5, dexterite: 5, intelligence: 5, 'force-mentale': 5, sociabilite: 5, B: 40 },
  traits: [],
};

const TIREUR: FicheDeHeros = {
  speciesId: 'humains-reiklander',
  parcours: { carrieres: { soldat: 1 } },
  id: 'tr-tireur',
  label: 'Tireur (entraînement)',
  initiales: { 'capacite-de-combat': 31, 'capacite-de-tir': 37, force: 38, endurance: 29, initiative: 37, agilite: 28, dexterite: 28, intelligence: 30, 'force-mentale': 28, sociabilite: 32 },
  charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
  skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 10 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'tambour', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'metier', spec: 'armurier', advances: 0 }, { id: 'ragot', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 3 }, { id: 'evaluation', advances: 3 }, { id: 'commandement', advances: 3 }],
  talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'maitre-artisan', spec: 'armurier', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'dur-a-cuire', times: 1 }, { id: 'tireur-de-precision', times: 1 }],
  trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
  spells: [],
  fate: 4,
  resilience: 2,
};

/** Tireur humain : arbalète (Recharge 1 → modale de rechargement) + carreaux + LANTERNE portée (halo). */
function tireur(idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const h = heroDeFiche(TIREUR, idNeuf, cat);
  const arb = itemFromTrappingById('arbalete', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!; // Recharge 1 + Empaleuse
  const carreaux = itemFromTrappingById('carreau', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
  const lant = itemFromTrappingById('lanterne', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
  lant.equipped = true; // PORTÉE → halo de lumière qui le suit (gate : un objet rangé n'éclaire pas)
  poserLInventaire(h, [arb, carreaux, lant]);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  // Tir rapide (LDB 10) : interruption à distance pendant la pause de début de Round (badge de la frise d'Initiative).
  if (!h.talents.some((t) => t.id === 'tir-rapide')) acquerirTalent(h, { id: 'tir-rapide' }, cat);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return h;
}

/** Nom du Bretteur, que les textes du scénario citent tels que la fiche l'affiche. */
const BRETTEUR = 'Bretteur (entraînement)';

/** Bretteur : deux armes de mêlée 1 main (Arme simple à FORME changeable + Dague) + talent dédié. */
function bretteur(idNeuf: FabriqueDId, cat: Catalogue): Combatant {
  const h = herosDeScenario(idNeuf, 'soldat', cat);
  h.label = BRETTEUR;
  if (!h.talents.some((t) => t.id === 'maniement-de-deux-armes')) {
    acquerirTalent(h, { id: 'maniement-de-deux-armes' }, cat);
  }
  const main = itemFromTrappingById('arme-simple', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat); // formChoices (épée→hache/masse/…), forme résolue au catalogue
  const off = itemFromTrappingById('dague', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat);
  poserLInventaire(h, [...(h.items ?? []), main, off].filter(Boolean) as ItemInstance[]);
  if (main && off) {
    const id = loadoutCreate(h);
    loadoutSetSlot(h, id, 'main', main.uid, cat);
    loadoutSetSlot(h, id, 'secondaire', off.uid, cat);
  }
  recomputeLoadout(h, cat);
  return h;
}

const W = 24, H = 14;

/**
 * Cour d'entraînement de NUIT, migrée sur `buildScene(MapSpec)`. Terrain 'sol' plein ; muret de couvert
 * (colonne x=11, rangées 3-6) posé en tuiles 'mur' (`#`) via la grille `z0` — casse la ligne de vue vers
 * le mannequin tapi derrière. Braséros = props (halos de lumière). La lice (bande x=7) lance l'exercice.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'terrain-entrainement',
  label: "Terrain d'entraînement",
  desc: 'Arène de test.',
  size: [W, H],
  terrain: 'sol',
  ambientLight: 'nuit', // brouillard de guerre : ~5 cases de vue de base ; lumière / vision nocturne révèlent
  heroStart: [3, 8],
  // Muret de couvert (x=11, rangées y=3..6) : casse la ligne de vue vers le mannequin tapi derrière (`#` = mur).
  levels: {
    z0: [
      '........................',
      '........................',
      '........................',
      '...........#............',
      '...........#............',
      '...........#............',
      '...........#............',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
    ].join('\n'),
  },
  // Braseros : îlots de lumière (la lice et le couloir sont éclairés ; le fond reste dans le noir).
  entities: [
    { id: 'brasero-lice', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 14, y: 8 } },
    { id: 'brasero-couloir', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 8, y: 11 } },
  ],
  // La lice : franchir la bande (x=7) lance l'exercice au contact (on garde l'exploration AVANT pour le
  // brouillard et la forme d'arme dans la fiche).
  triggers: [
    {
      id: 'entrer-en-lice',
      rect: { x: 7, y: 1, w: 1, h: 12 },
      once: true,
      flow: flowFromEffects([
        { type: 'journal', desc: "Vous entrez dans la lice ; l'instructeur lance l'exercice. En garde !" },
        { type: 'startCombat', encounter: { id: 'enc-entrainement' } },
      ]),
    },
  ],
  encounters: [
    {
      id: 'enc-entrainement',
      enemies: [
        { statblock: MANNEQUIN, appearance: { species: 'humains-reiklander' }, pos: { x: 13, y: 10 } }, // cible proche, éclairée → tir + rechargement
        { statblock: MANNEQUIN, appearance: { species: 'humains-reiklander' }, pos: { x: 13, y: 5 } }, //  derrière le muret → hors LdV (clic refusé)
        { statblock: MANNEQUIN, appearance: { species: 'humains-reiklander' }, pos: { x: 21, y: 2 } }, //  au loin dans le brouillard → invisible tant qu'on n'éclaire/approche pas
        { creature: { id: 'gobelin' }, pos: { x: 15, y: 7 } }, //         sparring : charge / Engagé / désengagement / deux armes
        { creature: { id: 'gobelin' }, pos: { x: 16, y: 9 } }, //         + cible plus petite que le Cheval → charge montée +20
        { creature: { id: 'cheval-de-monte' }, pos: { x: 5, y: 10 }, mount: true, camp: 'groupe' }, // monture libre à enfourcher
      ],
    },
  ],
  startMessage:
    { texte: "Cour d'entraînement, de nuit (brouillard de guerre : ~5 cases de vue). Le Tireur porte une lanterne, le " +
    `Tueur nain voit dans le noir, la Sorcière connaît Lumière. Ouvrez la fiche du ${BRETTEUR} (onglet ${t('ecran.statbloc.possessions')}) pour ` +
    "changer la FORME de son Arme simple (épée → hache…), puis avancez vers l'EST : franchir la lice lance " +
    "l'exercice. Cibles à tirer/recharger (une derrière un muret = hors LdV, une au loin dans le brouillard), " +
    "deux sparring-partners (charge / Engagé / désengagement / deux armes), une monture libre à enfourcher, " +
    "l'Explosion de la Sorcière en zone." },
}, cat);

export const scenario: TestScenario = {
  id: 'entrainement',
  order: 1,
  category: 'combat',
  icon: 'scenario/entrainement',
  title: "Terrain d'entraînement",
  tests:
    'Sandbox : tir + rechargement & ciblage/LdV (cible derrière un muret, cible au loin dans le brouillard), ' +
    'brouillard de guerre (nuit + lanterne portée + vision nocturne du Nain + sort Lumière), Engagé/charge/' +
    `désengagement & deux armes sur sparring-partners, forme d’arme (fiche « ${BRETTEUR} »), combat monté (monture ` +
    'libre, +20 vs plus petit), Explosion en zone (Sorcière).',
  partyNote: 'Tireur (arbalète + lanterne) · Bretteur (deux armes, forme changeable) · Tueur nain (vision nocturne) · Sorcière (Lumière/Explosion)',
  construire: (idNeuf, cat) => {
    const sorciere = herosDeScenario(idNeuf, 'sorcier', cat);
    sorciere.spells = ['lumiere', 'explosion', 'bouclier-magique', ...(sorciere.spells ?? [])];
    return { party: [tireur(idNeuf, cat), bretteur(idNeuf, cat), herosDeScenario(idNeuf, 'tueur', cat), sorciere], scene: construireScene(cat) };
  },
};
