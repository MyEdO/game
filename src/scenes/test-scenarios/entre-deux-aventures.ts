import type { FabriqueDId } from '../../engine/fabriqueDId';
import { withBourseMoney } from '../../engine/bourse';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import type { Combatant, QualityInstance } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { poserLInventaire } from '../../engine/items/pose';

const HEROS = {
  durin: {
    speciesId: 'nains',
    parcours: { carrieres: { artisan: 1 } },
    id: 'durin',
    label: 'Durin (forgeron)',
    initiales: { 'capacite-de-combat': 49, 'capacite-de-tir': 27, force: 25, endurance: 41, initiative: 37, agilite: 21, dexterite: 42, intelligence: 32, 'force-mentale': 45, sociabilite: 18 },
    charAdvances: { force: 2, endurance: 2, dexterite: 1 },
    skills: [{ id: 'athletisme', advances: 5 }, { id: 'calme', advances: 8 }, { id: 'discretion', spec: 'urbaine', advances: 5 }, { id: 'esquive', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'metier', spec: 'empoisonneur', advances: 5 }, { id: 'resistance', advances: 10 }, { id: 'resistance-a-l-alcool', advances: 10 }, { id: 'art', spec: 'ecriture', advances: 0 }, { id: 'metier', spec: 'brasseur', advances: 5 }, { id: 'savoir', spec: 'metallurgie', advances: 3 }, { id: 'savoir', spec: 'geologie', advances: 3 }, { id: 'metier', spec: 'forgeron', advances: 10 }, { id: 'corps-a-corps', spec: 'base', advances: 30 }],
    talents: [{ id: 'costaud', times: 1 }, { id: 'obstine', times: 1 }, { id: 'impitoyable', times: 1 }, { id: 'resistance-a-la-magie', times: 1 }, { id: 'vision-nocturne', times: 1 }, { id: 'artiste', spec: 'ecriture', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'craie', qte: 1 }, { id: 'justaucorps-de-cuir', qte: 1 }, { id: 'chiffons', qte: 9 }, { id: 'outils-professionnels-forgeron', qte: 1 }],
    spells: [],
    fate: 1,
    resilience: 3,
    apparence: { sex: 'M' },
  },
  hilde: {
    speciesId: 'humains-reiklander',
    parcours: { carrieres: { marchand: 1 } },
    id: 'hilde',
    label: 'Hilde (marchande)',
    initiales: { 'capacite-de-combat': 38, 'capacite-de-tir': 28, force: 34, endurance: 29, initiative: 35, agilite: 39, dexterite: 33, intelligence: 31, 'force-mentale': 38, sociabilite: 34 },
    charAdvances: { 'force-mentale': 2, agilite: 2, sociabilite: 1 },
    skills: [{ id: 'charme', advances: 5 }, { id: 'conduite-d-attelage', advances: 5 }, { id: 'marchandage', advances: 5 }, { id: 'pari', advances: 5 }, { id: 'ragot', advances: 8 }, { id: 'resistance-a-l-alcool', advances: 5 }, { id: 'soin-aux-animaux', advances: 10 }, { id: 'subornation', advances: 5 }, { id: 'langue', spec: 'wastelander', advances: 5 }, { id: 'savoir', spec: 'reikland', advances: 5 }, { id: 'corps-a-corps', spec: 'base', advances: 3 }, { id: 'langue', spec: 'bretonnien', advances: 3 }],
    talents: [{ id: 'affable', times: 1 }, { id: 'destinee', times: 1 }, { id: 'tireur-de-precision', times: 1 }, { id: 'affinite-avec-les-animaux', times: 1 }, { id: 'imperturbable', times: 1 }, { id: 'negociateur', times: 1 }],
    trappings: [{ id: 'cape', qte: 1 }, { id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'chapeau', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'dejeuner', qte: 1 }, { id: 'boulier', qte: 1 }, { id: 'bache-de-toile', qte: 1 }],
    spells: [],
    fate: 4,
    resilience: 2,
    apparence: { sex: 'F' },
  },
  snorri: {
    speciesId: 'nains',
    parcours: { carrieres: { 'forgeron-des-runes': 2 } },
    id: 'snorri',
    label: 'Snorri (graveur de runes)',
    initiales: { 'capacite-de-combat': 41, 'capacite-de-tir': 27, force: 32, endurance: 40, initiative: 33, agilite: 19, dexterite: 34, intelligence: 28, 'force-mentale': 53, sociabilite: 16 },
    charAdvances: { dexterite: 5, intelligence: 5, 'force-mentale': 5 },
    skills: [{ id: 'art', spec: 'gravure', advances: 5 }, { id: 'calme', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 10 }, { id: 'resistance', advances: 5 }, { id: 'evaluation', advances: 5 }, { id: 'intuition', advances: 5 }, { id: 'savoir', spec: 'runes', advances: 5 }, { id: 'forgeage-de-runes', advances: 50 }, { id: 'corps-a-corps', spec: 'deux-mains', advances: 0 }, { id: 'metier', spec: 'forgeron', advances: 0 }, { id: 'langue', spec: 'khazalid', advances: 5 }, { id: 'savoir', spec: 'geologie', advances: 5 }, { id: 'intimidation', advances: 3 }, { id: 'savoir', spec: 'metallurgie', advances: 3 }, { id: 'corps-a-corps', spec: 'base', advances: 30 }],
    talents: [{ id: 'costaud', times: 1 }, { id: 'obstine', times: 1 }, { id: 'impitoyable', times: 1 }, { id: 'resistance-a-la-magie', times: 1 }, { id: 'vision-nocturne', times: 1 }, { id: 'magie-des-runes', spec: 'rune-de-pierre', times: 1 }, { id: 'magie-des-runes-maitresses', spec: 'rune-maitresse-de-bris', times: 1 }],
    trappings: [{ id: 'vetements', qte: 1 }, { id: 'dague', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'besace', qte: 1 }, { id: 'necessaire-d-ecriture', qte: 1 }, { id: 'parchemin', qte: 7 }, { id: 'outils-professionnels-forgeron', qte: 1 }, { id: 'plastron-en-gromril', qte: 1 }, { id: 'brassards-en-gromril', qte: 1 }, { id: 'jambieres-en-gromril', qte: 1 }, { id: 'heaume-ouvert-en-gromril', qte: 1 }],
    spells: [],
    fate: 1,
    resilience: 3,
    xp: 200,
    apparence: { sex: 'M' },
  },
} satisfies Record<string, FicheDeHeros>;

/**
 * « Entre deux aventures » (LDB 23) : un interlude ouvert au lancement, puis une rencontre au premier pas vers l'est. Le
 * forgeron, Métier et outils en main et bourse pleine, peut engager un ouvrage d'Artisanat (ses Atouts et Défauts visés) et
 * déposer en banque ; la marchande, de Statut Argent, peut investir. Le graveur apprend une rune, la grave et s'en sert au
 * combat ; ses armes et la hache du forgeron donnent à lire chaque règle des runes et un défaut caché. DPG 33 l.7-60 ;
 * MyEdO/game#7464
 */
function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const [durin, snorri] = [HEROS.durin, HEROS.snorri].map((fiche) => heroDeFiche(fiche, idNeuf, cat));
  const hilde = withBourseMoney(heroDeFiche(HEROS.hilde, idNeuf, cat), { gold: 0, silver: 8, brass: 0 }, idNeuf, cat);
  const donner = (h: Combatant, id: string, ...runes: QualityInstance[]): void => {
    const objet = garanti(itemFromTrappingById(id, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat), id, 'objet du scénario');
    poserLInventaire(h, [...(h.items ?? []), { ...objet, qualities: [...objet.qualities, ...runes] }]);
  };
  donner(durin, 'hache-naine', { id: 'rune-de-tranchant', rune: { le: 1, defaut: 'latent' } });
  donner(snorri, 'marteau-nain', { id: 'rune-de-tranchant', rune: { le: 2 } });
  donner(snorri, 'hache-naine', { id: 'rune-de-frappe', rune: { le: 1 } }, { id: 'rune-de-puissance', rune: { le: 1 } }, { id: 'rune-de-vitesse', rune: { le: 1 } });
  donner(snorri, 'hache-a-barbe', { id: 'rune-maitresse-de-vol', rune: { le: 1 } });
  return [durin, hilde, snorri];
}

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-entre-deux-aventures',
  label: 'Entre deux aventures — l’atelier',
  desc: 'Arène de test.',
  size: [12, 8],
  heroStart: [3, 4],
  triggers: [{
    id: 'sortir-de-l-atelier',
    rect: { x: 4, y: 0, w: 1, h: 8 },
    once: true,
    flow: flowFromEffects([
      { type: 'journal', desc: 'Au premier pas hors de l’atelier, un orque barre la route.' },
      { type: 'startCombat', encounter: { id: 'enc-atelier' } },
    ]),
  }],
  encounters: [{ id: 'enc-atelier', enemies: [{ creature: { id: 'orc' }, pos: { x: 8, y: 4 }, facing: 'O' }] }],
}, cat);

export const scenario: TestScenario = {
  id: 'entre-deux-aventures',
  order: 63,
  category: 'marche',
  icon: 'scenario/marche',
  title: 'Entre deux aventures',
  tests: 'Interlude ouvert au lancement : Activités par héros, ouvrage d’Artisanat à engager (Atouts et Défauts), dépôt en banque (investir, planquer) ; rune apprise, gravée puis portée au combat, '
    + 'refus des règles des runes, rune endormie par une plus ancienne, défaut caché révélé au premier coup.',
  partyNote: 'Durin (forgeron, Métier, outils) · Hilde (marchande, Statut Argent) · Snorri (graveur de runes, 200 PX)',
  money: { gold: 20, silver: 0, brass: 0 },
  interludeWeeks: 3,
  construire: (idNeuf, cat) => ({ party: groupe(idNeuf, cat), scene: construireScene(cat) }),
};
