/**
 * « Marché & équipement » : tout le cycle objets en une échoppe. Réunit le Marchand (Acheter/Vendre/
 * Marchander/Évaluer/Réparer), les Quatre marchands (armurier en direct + herboriste ouverte DEPUIS un
 * dialogue + maquignon et marchand elfe en direct, quatre archétypes) et l'Équipement (écran d'EMPLACEMENTS : couches d'armure, sets d'armes, cape).
 * Le groupe = un Négociant (épée magique non identifiée + maille endommagée + dague à vendre) et un
 * Maître d'armes (sac garni à équiper).
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { itemFromGive } from '../../engine/items/don';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { especeDApparence } from '../../engine/authoringAppearance';
import { Combatant } from '../../engine/types';
import { effetDArgentDuGroupe, flowFromEffects } from '../../noyau/monde/flow';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import { t } from '../../i18n';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

const FICHES = {
  negociant: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { soldat: 1 } },
    id: 'test-negociant',
    label: 'Négociant (test)',
    initiales: { 'capacite-de-combat': 35, 'capacite-de-tir': 37, force: 29, endurance: 36, initiative: 36, agilite: 39, dexterite: 39, intelligence: 37, 'force-mentale': 30, sociabilite: 32 },
    charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 8 }, { id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'tambour', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'langue', spec: 'bretonnien', advances: 5 }, { id: 'commandement', advances: 3 }, { id: 'evaluation', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'doigts-de-fee', times: 1 }, { id: 'lire-ecrire', times: 1 }, { id: 'maitrise-des-des', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
  maitreArmes: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { soldat: 1 } },
    id: 'test-equipement',
    label: "Maître d'armes (test)",
    initiales: { 'capacite-de-combat': 28, 'capacite-de-tir': 32, force: 24, endurance: 32, initiative: 26, agilite: 34, dexterite: 37, intelligence: 39, 'force-mentale': 33, sociabilite: 32 },
    charAdvances: { 'capacite-de-combat': 2, endurance: 2, 'force-mentale': 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 8 }, { id: 'escalade', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'langue', spec: 'bataille', advances: 5 }, { id: 'musicien', spec: 'fifre', advances: 5 }, { id: 'resistance', advances: 5 }, { id: 'ragot', advances: 5 }, { id: 'charme', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 3 }, { id: 'langue', spec: 'bretonnien', advances: 3 }],
    talents: [{ id: 'perspicace', times: 1 }, { id: 'destinee', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'doigts-de-fee', times: 1 }, { id: 'bonnes-jambes', times: 1 }, { id: 'tireur-de-precision', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'arme-simple', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'plastron-de-cuir', qte: 1 }, { id: 'uniforme', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
  },
} satisfies Record<string, FicheDeHeros>;

/** Négociant : épée magique non identifiée (qualité d'ADE II + teinte), maille endommagée, dague à vendre,
 *  selle et harnais (charger une monture/déplacer vers la mule, DoD Possessions testable). */
function negociant(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const h = heroDeFiche(FICHES.negociant, idNeuf, cat);
  // Épée bâtarde à qualité magique (« De plaies atroces », ADE II) et teinte bleutée, non identifiée.
  const epee = itemFromGive({ trappingId: 'epee-batarde', teinte: { id: 'aethyrique' }, qualities: ['de-plaies-atroces'], identified: false }, idNeuf, undefined, undefined, contexteDeNaissanceDObjet(h, cat), cat);
  const maille = itemFromTrappingById('chemise-de-mailles', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
  maille.usure = { corps: 2 }; // LDB 63 l.62
  maille.equipped = true;
  const dague = itemFromTrappingById('dague', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!; // un objet à vendre
  const selle = itemFromTrappingById('selle-et-harnais', idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
  poserLInventaire(h, [epee, maille, dague, selle]);
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return h;
}

/** Maître d'armes : sac garni pour l'écran d'EMPLACEMENTS (couches d'armure LDB 63 + 2 sets d'armes + cape). */
function maitreArmes(idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const h = heroDeFiche(FICHES.maitreArmes, idNeuf, cat);
  const take = (id: string, equipped = false) => {
    const it = itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat)!;
    it.equipped = equipped;
    return it;
  };
  poserLInventaire(h, [
    take('justaucorps-de-cuir', true), // la Veste (même couche) doit l'ÉCHANGER à l'équipement
    take('veste-de-cuir'),
    take('chemise-de-mailles'), // Flexible : se superpose au cuir souple ET à la plate
    take('plastron'), // couche extérieure rigide
    take('calotte-de-cuir'),
    take('jambieres-en-cuir'),
    take('cape'), // emplacement cosmétique (Cape)
    take('rapiere'), // Set I mêlée
    take('bouclier'),
    take('epee-batarde'), // 2M au sac → grisage du slot secondaire
    take('arc'), // Set II distance
    take('fleche'),
  ]);
  h.loadouts = undefined; // inventaire de carrière REMPLACÉ → régénérer les sets par défaut
  h.activeLoadoutId = undefined;
  recomputeLoadout(h, cat);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return h;
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-marchand',
  label: 'Marché & équipement',
  desc: 'Arène de test.',
  size: [16, 9],
  terrain: 'herbe',
  heroStart: [2, 4],
  startMessage:
    { texte: 'Quatre échoppes : un armurier (parlez-lui directement), un marchand elfe (de même : ithilmar et denrées d’Ulthuan), une herboriste (engagez la conversation puis demandez ' +
    'à voir ses marchandises) et un maquignon (parlez-lui directement, il vend montures et véhicules). Faites ' +
    'évaluer l’épée mystérieuse du Négociant, marchandez, réparez sa maille, vendez sa dague. Ouvrez la fiche du ' +
    `Maître d’armes (onglet ${t('ecran.statbloc.possessions')}) pour l’écran d’emplacements (couches d’armure, cape, bascule Set I/Set II).` },
  entities: [
    // Armurier : interaction directe → la boutique s'ouvre tout de suite.
    { id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, label: 'Armurier', pos: { x: 7, y: 2 }, appearance: { species: 'humains-reiklander' }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } },
    // Herboriste : DIALOGUE d'abord, puis un choix ouvre sa boutique via openMerchant (vend +25 % : village isolé).
    { id: 'herboriste', kind: 'personnage', creature: { id: 'humain' }, label: 'Herboriste', pos: { x: 12, y: 6 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-herbo' }, merchant: { merchantArchetype: { id: 'herboriste' }, settlement: 'village', buyMarkup: 1.25 } },
    // Maquignon : interaction directe — vend montures/véhicules (stock DÉRIVÉ de merchants.json + unitKinds).
    { id: 'maquignon', kind: 'personnage', creature: { id: 'humain' }, label: 'Maquignon', pos: { x: 13, y: 2 }, appearance: { species: 'humains-reiklander' }, merchant: { merchantArchetype: { id: 'maquignon' }, settlement: 'ville' } },
    // Marchand elfe : le marché d'Ulthuan, armures d'ithilmar comprises. HEPG 09
    { id: 'marchand-elfe', kind: 'personnage', creature: { id: 'elfe-haut-et-sylvain' }, label: 'Marchand elfe', pos: { x: 8, y: 7 }, appearance: { species: 'hauts-elfes' }, merchant: { merchantArchetype: { id: 'marche-elfique' }, settlement: 'ville' } },
    // Aubergiste : DIALOGUE d'abord, puis un choix ouvre les jeux de taverne via l'Effet openTavernGames.
    { id: 'aubergiste', kind: 'personnage', creature: { id: 'humain' }, label: 'Aubergiste', pos: { x: 3, y: 7 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-taverne' } },
  ],
  dialogues: [
    {
      id: 'dlg-herbo',
      start: { id: 'accueil' },
      nodes: [
        {
          id: 'accueil',
          desc: 'Bonjour, voyageur. Cherchez-vous des remèdes… ou seulement à bavarder ?',
          choix: [
            { id: 'montrez-moi-marchandises', label: 'Montrez-moi vos marchandises.', flow: flowFromEffects([{ type: 'openMerchant', entityId: { id: 'herboriste' } }]) },
            { id: 'autre-fois-partir', label: 'Une autre fois. (Partir)' },
          ],
        },
      ],
    },
    {
      id: 'dlg-taverne',
      start: { id: 'accueil' },
      nodes: [
        {
          id: 'accueil',
          desc: 'La salle est chaude et les dés roulent. Une partie, l’ami ?',
          choix: [
            { id: 'volontiers-proposez-nous', label: 'Volontiers — proposez-nous une partie.', flow: flowFromEffects([{ type: 'openTavernGames' }]) },
            { id: 'plus-tard-partir', label: 'Plus tard. (Partir)' },
          ],
        },
      ],
    },
  ],
  triggers: [
    // Bourse de départ (la nouvelle partie réinitialise l'argent à 0) — versée en s'avançant vers les échoppes.
    { id: 'bourse', rect: { x: 3, y: 3, w: 8, h: 4 }, once: true, flow: flowFromEffects([effetDArgentDuGroupe({ gold: 60 }), { type: 'journal', desc: 'Vous disposez de 60 couronnes.' }]) },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'marche-equipement',
  order: 7,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Marché & équipement',
  tests:
    'Acheter/Vendre + Marchander (Test opposé −10/−20/−30 %) + Évaluer (révèle la qualité cachée) + Réparer (10 %/PA) ; ' +
    'quatre archétypes (armurier direct + herboriste via dialogue, Effet openMerchant + maquignon direct, montures/' +
    'véhicules + marchand elfe, armures d’ithilmar) ; écran d’EMPLACEMENTS (couches ' +
    // LDB 63
    'd’armure souple/Flexible/rigide avec échange auto, cape cosmétique, 2 sets d’armes) ; Troc (onglet du ' +
    'panneau marchand : ratio de Disponibilité, échange objet↔objet sans argent) ; Aubergiste → jeux de taverne ' +
    // NADJ 54-69
    '(Effet openTavernGames, option `jeux-de-taverne` pré-activée).',
  partyNote: 'Négociant (épée non identifiée + maille endommagée + dague) + Maître d’armes (sac garni)',
  // Jeux de taverne pré-activés (NADJ 54) — modifiable au panneau Règles maison, comme le Voyage par Étapes.
  rules: { 'jeux-de-taverne': true },
  construire: (idNeuf, cat) => ({ party: [negociant(idNeuf, cat), maitreArmes(idNeuf, cat)], scene: construireScene(cat) }),
};
