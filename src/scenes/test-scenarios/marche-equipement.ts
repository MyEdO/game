/**
 * « Marché & équipement » : tout le cycle objets en une échoppe. Réunit le Marchand (Acheter/Vendre/
 * Marchander/Évaluer/Réparer), les Quatre marchands (armurier en direct + herboriste ouverte DEPUIS un
 * dialogue + maquignon et marchand elfe en direct, quatre archétypes) et l'Équipement (écran d'EMPLACEMENTS : couches d'armure, sets d'armes, cape).
 * Le groupe = un Négociant (épée magique non identifiée + maille endommagée + dague à vendre) et un
 * Maître d'armes (sac garni à équiper).
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import { contexteDeNaissanceDObjet, itemFromTrappingById, itemFromGive, recomputeLoadout } from '../../engine/items';
import { especeDApparence } from '../../engine/authoringAppearance';
import { Combatant } from '../../engine/types';
import { effetDArgentDuGroupe, flowFromEffects } from '../../noyau/monde/flow';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import { t } from '../../i18n';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Négociant : épée magique non identifiée (qualité d'ADE II + teinte), maille endommagée, dague à vendre,
 *  selle et harnais (charger une monture/déplacer vers la mule, DoD Possessions testable). */
function negociant(idNeuf: FabriqueDId): Combatant {
  const h = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Négociant (test)', seed: 2510, id: 'test-negociant' });
  // Épée bâtarde à qualité magique (« De plaies atroces », ADE II) et teinte bleutée, non identifiée.
  const epee = itemFromGive({ trappingId: 'epee-batarde', teinte: { id: 'aethyrique' }, qualities: ['de-plaies-atroces'] }, idNeuf, undefined, undefined, contexteDeNaissanceDObjet(h));
  epee.identified = false;
  const maille = itemFromTrappingById('chemise-de-mailles', idNeuf, undefined, contexteDeNaissanceDObjet(h))!;
  maille.usure = { corps: 2 }; // LDB 63 l.64
  maille.equipped = true;
  const dague = itemFromTrappingById('dague', idNeuf, undefined, contexteDeNaissanceDObjet(h))!; // un objet à vendre
  const selle = itemFromTrappingById('selle-et-harnais', idNeuf, undefined, contexteDeNaissanceDObjet(h))!;
  h.items = [epee, maille, dague, selle];
  h.loadouts = undefined;
  h.activeLoadoutId = undefined;
  recomputeLoadout(h);
  h.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return h;
}

/** Maître d'armes : sac garni pour l'écran d'EMPLACEMENTS (couches d'armure LDB 63 + 2 sets d'armes + cape). */
function maitreArmes(idNeuf: FabriqueDId): Combatant {
  const h = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'soldat', label: "Maître d'armes (test)", seed: 2606, id: 'test-equipement' });
  const take = (id: string, equipped = false) => {
    const it = itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h))!;
    it.equipped = equipped;
    return it;
  };
  h.items = [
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
  ];
  h.loadouts = undefined; // inventaire de carrière REMPLACÉ → régénérer les sets par défaut
  h.activeLoadoutId = undefined;
  recomputeLoadout(h);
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
    `Maître d’armes (onglet ${t('sheet.tab.possessions')}) pour l’écran d’emplacements (couches d’armure, cape, bascule Set I/Set II).` },
  entities: [
    // Armurier : interaction directe → la boutique s'ouvre tout de suite.
    { id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, label: 'Armurier', pos: { x: 7, y: 2 }, appearance: { species: 'humains-reiklander' }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } },
    // Herboriste : DIALOGUE d'abord, puis un choix ouvre sa boutique via openMerchant (vend +25 % : village isolé).
    { id: 'herboriste', kind: 'personnage', creature: { id: 'humain' }, label: 'Herboriste', pos: { x: 12, y: 6 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-herbo' }, merchant: { archetype: { id: 'herboriste' }, settlement: 'village', buyMarkup: 1.25 } },
    // Maquignon : interaction directe — vend montures/véhicules (stock DÉRIVÉ de merchants.json + unitKinds).
    { id: 'maquignon', kind: 'personnage', creature: { id: 'humain' }, label: 'Maquignon', pos: { x: 13, y: 2 }, appearance: { species: 'humains-reiklander' }, merchant: { archetype: { id: 'maquignon' }, settlement: 'ville' } },
    // Marchand elfe : le marché d'Ulthuan, armures d'ithilmar comprises. HEPG 09
    { id: 'marchand-elfe', kind: 'personnage', creature: { id: 'elfe-haut-et-sylvain' }, label: 'Marchand elfe', pos: { x: 8, y: 7 }, appearance: { species: 'hauts-elfes' }, merchant: { archetype: { id: 'marche-elfique' }, settlement: 'ville' } },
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
          choices: [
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
          choices: [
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
    // NADJ 16
    '(Effet openTavernGames, option `jeux-de-taverne` pré-activée).',
  partyNote: 'Négociant (épée non identifiée + maille endommagée + dague) + Maître d’armes (sac garni)',
  // Jeux de taverne pré-activés (NADJ 16) — modifiable au panneau Règles maison, comme le Voyage par Étapes.
  rules: { 'jeux-de-taverne': true },
  construire: (idNeuf, cat) => ({ party: [negociant(idNeuf), maitreArmes(idNeuf)], scene: construireScene(cat) }),
};
