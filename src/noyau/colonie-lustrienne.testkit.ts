/**
 * LA COLONIE DES ENTREPRISES LUSTRIENNES SUR LE BANC (MyEdO/game#5480, lot E-b) : un comptoir aux établissements de
 * fixture bâtis, dans une région au Nouveau Monde ou non, de Taille au choix ; le groupe y est posé, son Bois au fret, et
 * l'interlude s'y ouvre. Carrière, établissements, marchandise, bateaux, table d'expédition, règle et Activités sont
 * DÉCLARÉS ici, sur la forme des Activités de Lustria 88 : Revenus sous Statut compté, expédition financée, bateau
 * construit au rabais de Bois, vivres assurés, et un Test de Ragot modifié par la Taille du lieu.
 * Lustria 88 l.9, l.29-35, l.43-52, l.62-87 ; LDB 23 l.116
 */
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { tirerSansEffet } from './interlude.testkit';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { MapPlace, PlaceService } from './worldMap';

const source = { book: 'lustria', page: 217 };
export const COMPTOIR = lieuDeTest('comptoir-lustrien');
const REGION = regionDeTest('lustrie-de-banc');
export const CARRIERE = 'colon-de-fixture';
export const BOIS = 'bois-de-fixture';
export const SALLE = 'salle-de-fixture';
export const SIEGE = 'siege-de-fixture';
export const CHANTIER = 'chantier-naval-de-fixture';
export const GRENIER = 'grenier-de-fixture';
export const BARQUE = 'barque-de-fixture';
export const ESQUIF = 'esquif-de-fixture';
export const TABLE = 'expedition-de-fixture';
export const REGLE_TAILLE = 'taille-de-fixture';
export const SPECTACLE = 'spectacle-de-fixture';
export const FINANCEMENT = 'financement-de-fixture';
export const CONSTRUCTION = 'construction-de-fixture';
export const RATIONNEMENT = 'rationnement-de-fixture';
export const EXPERT = 'expert-de-fixture';
export const REFUS_DE_LA_SALLE = 'Fixture : sans salle.';

const ici = (sorte: string) => ({ kind: 'etablissements', sortes: [sorte], min: 1, enFonction: true });
const auHeros = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const revenus = (pct: number) => ({ kind: 'effet', effet: { type: 'revenus', pct, statut: { tier: 'argent', standing: 3 }, horsDuRang: true } });
const bateau = (id: string, gold: number) => ({
  id, type: 'vehicles', label: id, source, purchase: { price: { gold, silver: 0, brass: 0 }, availability: 'commune' },
  manoeuvre: 0, ship: { crew: 2, longueurM: 5, capacity: 30, traits: [] }, voies: [{ voie: { id: 'maritime' } }], propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }],
});
const gain = (facteur: number) => [{ op: 'money', montant: { brass: { times: { of: { tire: 'mise' }, facteur } } } }];

const LIVRE = {
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Colon de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source }],
  'careerLevels.json': ([[1, 'bronze', 1], [2, 'or', 1]] as const).map(([level, tier, standing]) => ({
    id: `${CARRIERE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source, carriere: { id: CARRIERE }, niveau: level,
    skills: [], talents: [], characteristics: ['sociabilite'], statut: { tier, standing }, trappings: [],
  })),
  'lieux-services.json': [SALLE, SIEGE, CHANTIER, GRENIER].map((id) => ({ id, type: 'lieux-services', label: id, niveaux: [{ price: { montant: { brass: 0 }, payeur: 'groupe' }, source }] })),
  'cargoes.json': [{ id: BOIS, type: 'cargoes', label: 'Bois de fixture', voie: 'mer', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source }],
  'vehicles.json': [bateau(BARQUE, 6), bateau(ESQUIF, 45)],
  'tables.json': [{
    id: TABLE, type: 'tables', kind: 'tiree', label: 'Expédition de fixture', source, die: { n: 1, sides: 100 }, stake: { key: { dataset: 'combat', kind: TABLE } },
    entries: [
      { id: 'abjecte', min: 1, max: 55, label: 'Abjecte', ops: [] },
      { id: 'echec', min: 56, max: 80, label: 'Échec', ops: [] },
      { id: 'succes', min: 81, max: 95, label: 'Succès', ops: gain(480) },
      { id: 'jackpot', min: 96, max: 100, label: 'Jackpot', ops: gain(2400) },
    ],
  }],
  'stakes.json': [{ id: TABLE, type: 'stakes', label: 'Expédition de fixture', cascade: 'combat', template: 'Fixture.', form: 'descripteur', source }],
  'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: REGLE_TAILLE, label: 'Taille de fixture', citation: 'LDB 23 l.116', maison: 'fixture', group: 'Activités', kind: 'flag', default: false }],
  'activities.json': [
    {
      type: 'activities', id: SPECTACLE, label: 'Spectacle de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'test', test: { skill: { id: 'divertissement' }, difficulty: 'accessible' }, reussite: revenus(100), echec: revenus(50) },
      when: ici(SALLE), refus: { texte: REFUS_DE_LA_SALLE },
    },
    {
      type: 'activities', id: FINANCEMENT, label: 'Financement de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: auHeros({ op: 'financerUneExpedition', table: { id: TABLE }, bornes: { min: 1, max: 20 } }), when: ici(SIEGE), refus: { texte: 'Fixture : sans siège.' },
    },
    {
      type: 'activities', id: CONSTRUCTION, label: 'Construction de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'effet', effet: { type: 'givePossession', nature: 'navire', parmi: [{ id: BARQUE, type: 'vehicle' }, { id: ESQUIF, type: 'vehicle' }], auLieu: true, fretEnRabais: { cargo: { id: BOIS }, parUnite: { gold: 2 } } } },
      when: ici(CHANTIER), refus: { texte: 'Fixture : sans chantier.' },
    },
    {
      type: 'activities', id: RATIONNEMENT, label: 'Rationnement de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: auHeros({ op: 'vivresAssures', pourLaProchaineAventure: 'pendant' }), when: ici(GRENIER), refus: { texte: 'Fixture : sans grenier.' },
    },
    {
      type: 'activities', id: EXPERT, label: 'Expert de fixture', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: {
        kind: 'test', test: { skill: { id: 'ragot' }, difficulty: 'intermediaire', modificateurs: [{
          when: { kind: 'regle', rule: { id: REGLE_TAILLE }, value: true }, mod: { times: { of: { sum: [{ tailleDuLieu: true }, -2] }, facteur: 10 } }, label: 'Taille du lieu',
        }] },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] },
      },
    },
  ],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Le catalogue de la colonie, les règles `regles` posées. */
export function catalogueDeLaColonie(regles: Composition['regles'] = {}): Catalogue {
  const { composition } = catalogueDuProcessus();
  return catalogueAvec(LIVRE, { ...composition, regles: { ...composition.regles, ...regles } });
}
const DES_IDS = catalogueDeLaColonie();
/** La sorte d'établissement de fixture `id`, sous le catalogue de la colonie. */
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, DES_IDS);

/** Un colon au niveau `niveau` de la carrière de fixture (1 : Bronze 1 ; 2 : Or 1), `or` couronnes en bourse. */
export function colon(id: string, or = 50, niveau = 1): Combatant {
  return withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', career: CARRIERE, careerLevel: niveau }), { gold: or, silver: 0, brass: 0 }, idsDeTest, DES_IDS);
}

/** Le banc : le comptoir aux établissements `sortes`, dans une région au Nouveau Monde quand `nouveauMonde`, de Taille
 *  `taille`, `bois` points de Bois au fret, les héros `party`, les règles `regles` posées ; l'interlude ouvert quand
 *  `interlude`. */
export function colonieDeBanc(o: { sortes?: string[]; nouveauMonde?: boolean; taille?: number; bois?: number; party?: Combatant[]; regles?: Composition['regles']; interlude?: boolean } = {}): Banc {
  const services: PlaceService[] = (o.sortes ?? []).map((id, i) => ({ id: etablissementDeTest(`${id}-${i}`), kind: { id: sorte(id) }, niveau: 1 }));
  const comptoir: MapPlace = {
    id: COMPTOIR, label: 'Comptoir', pos: { x: 0, y: 0 }, scene: { id: COMPTOIR }, services, region: { id: REGION },
    ...(o.taille === undefined ? {} : { taille: o.taille }),
  };
  const banc = ouvrirLeBanc({ catalogue: catalogueDeLaColonie(o.regles), graine: 3, desFixes: true, etat: { party: o.party ?? [colon('colon')] } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [comptoir], regions: [{ id: REGION, label: 'Région de fixture', ...(o.nouveauMonde ? { nouveauMonde: true } : {}) }] },
    fretDesLieux: o.bois ? { [COMPTOIR]: [{ uid: 'lot-de-bois', cargoId: BOIS, enc: o.bois, basePriceGold: 0 }] } : {},
    ...avecLaPosition(s, { lieu: COMPTOIR }),
  }));
  if (o.interlude) ouvrirSansEffet(banc);
  return banc;
}

/** Ouvre l'interlude du banc, ses dés d'événement posés sur leur rangée sans effet. */
export function ouvrirSansEffet(banc: Banc): void {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
}
