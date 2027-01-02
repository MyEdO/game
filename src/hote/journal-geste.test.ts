/** #4574, classe A : `texteDuGeste` rédige chaque verbe de `GesteJoue` par sa clé `journal.geste.*`. */
import { describe, expect, it } from 'vitest';
import type { Designe, GesteJoue } from '../noyau/index';
import { FIRE_ARCS } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree } from './journal';
import { tonDeLEntree } from './recitDuCoup';

const H: Designe = { id: 'h', nom: 'Hans' };
const F: Designe = { id: 'f', nom: 'Fritz' };
const O = { id: 'objet-de-la-fixture-6998', nom: fixtureText('Objet') };
const P = { id: 'parade-de-la-fixture-6998', nom: fixtureText('Parade') };
const entite = { kind: 'action', id: 'attaque' } as const;
const codex = { category: 'seaShanties', id: 'naviguons-tous-ensemble' } as const;

/** Un littéral par branche de l'union, chaque option posée et absente. */
const GESTES: readonly GesteJoue[] = [
  { verbe: 'joue', entite }, { verbe: 'joue', entite, cible: F },
  { verbe: 'utiliser', objet: O },
  { verbe: 'administrer', objet: O, a: F }, { verbe: 'administrer', objet: O, a: F, traitement: { n: 1, sur: 2 } },
  { verbe: 'degainer', armes: [O, P] }, { verbe: 'degainer', armes: [] },
  { verbe: 'servirLaPiece', piece: O }, { verbe: 'quitterLaPiece', piece: O },
  { verbe: 'courir', cases: 5 }, { verbe: 'courir', cases: 3, court: true }, { verbe: 'courir', cases: 0 },
  { verbe: 'seDesengager', voie: 'plusPetits' }, { verbe: 'seDesengager', voie: 'couvert' }, { verbe: 'seDesengager', voie: 'fuite', cible: F },
  { verbe: 'seDesengager', voie: 'esquive', cible: F, reussi: true }, { verbe: 'seDesengager', voie: 'esquive', cible: F, reussi: false },
  { verbe: 'insulter', cible: F }, { verbe: 'toiser', cible: F },
  { verbe: 'repousserAuBouclier', cible: F }, { verbe: 'entrainer', cible: F }, { verbe: 'charger', cible: F }, { verbe: 'poursuivre', cible: F }, { verbe: 'surgir', cible: F }, { verbe: 'briserLEmpoignade', cible: F },
  { verbe: 'percuter', cible: F }, { verbe: 'percuter', cible: F, deFront: true },
  { verbe: 'placerUnCritique', cible: F, circonstance: 'enDefense' }, { verbe: 'placerUnCritique', cible: F, circonstance: 'malgreLaDefaite' },
  { verbe: 'placerUnCritique', cible: F, circonstance: 'enDefense', piege: { parade: P, lame: O } },
  { verbe: 'auContact', cible: F, choix: 'contact' }, { verbe: 'auContact', cible: F, choix: 'normal' }, { verbe: 'auContact', cible: F, choix: null },
  { verbe: 'agirApres', apres: 'Gustav' }, { verbe: 'agirEnPremier' }, { verbe: 'agirEnPremier', rapide: true }, { verbe: 'agirEnDernier' },
  { verbe: 'franchir', passage: 'escalade' }, { verbe: 'franchir', passage: 'rebord' }, { verbe: 'grimper', metres: 3, reste: 2 }, { verbe: 'grimper', metres: 3, reste: 0 },
  { verbe: 'voler', suite: 'enLAir' }, { verbe: 'voler', suite: 'pose' }, { verbe: 'tomberDuCiel', metres: 4 },
  { verbe: 'virerDeBord', cap: 'NE' }, { verbe: 'avancer', cases: 2, cap: 'S' }, { verbe: 'secarter', cases: 2, cap: 'S' },
  { verbe: 'accepterLOffre', offre: fixtureText('Offre') }, { verbe: 'accepterLOffre', offre: fixtureText('Offre'), lieu: fixtureText('Échoppe') },
  ...(['sAsseoir', 'seLever', 'fouiller', 'monterLaTente', 'faireSaToilette', 'seMenager', 'continuerAPied', 'reprendreLaSelle', 'refuserLeTribut', 'abandonnerLaManche'] as const).map((verbe) => ({ verbe })),
  { verbe: 'fouillerLeLieu', lieu: F, trouves: [O, P] }, { verbe: 'fouillerLeLieu', lieu: F, trouves: [] }, { verbe: 'neRepererAucunPiege' }, { verbe: 'repererLePiege', piege: fixtureText('Fosse') }, { verbe: 'declencherLePiege', piege: fixtureText('Fosse') }, { verbe: 'desarmerLePiege', piege: fixtureText('Fosse') }, { verbe: 'puiser', objet: O }, { verbe: 'emmener', qui: F }, { verbe: 'delivrer', qui: F }, { verbe: 'attacher', qui: F },
  { verbe: 'prendreLeNavire', navire: F }, { verbe: 'laisserLeNavire', navire: F }, { verbe: 'perdreLeNavire', navire: F }, { verbe: 'laisserLeVehicule', vehicule: F }, { verbe: 'reprendreLeVehicule', vehicule: F },
  { verbe: 'troquer', objet: O, contre: [P] }, { verbe: 'ranger', objet: O }, { verbe: 'ranger', objet: O, dans: P }, { verbe: 'verser', objet: O, dans: P },
  { verbe: 'sortir', objet: O }, { verbe: 'transmettre', objet: O, a: F },
  { verbe: 'presenterLeBillet', mode: 'mer' },
  { verbe: 'accorderLaRelache', accordee: true }, { verbe: 'accorderLaRelache', accordee: false },
  { verbe: 'demanderLaPause', levee: true }, { verbe: 'demanderLaPause', levee: false },
  { verbe: 'renoncer', dr: 2 }, { verbe: 'entonner', chanson: codex }, { verbe: 'deblayer', obstacle: { category: 'riverPerils', id: 'debris' } },
  { verbe: 'formerLEquipage', competence: fixtureText('Voile'), n: 5 },
  { verbe: 'reparerLeCritique', critique: fixtureText('Critique'), pieces: 8, bois: 17 },
  { verbe: 'remettreEnEtat', critique: fixtureText('Critique') }, { verbe: 'remettreEnEtat', critique: fixtureText('Critique'), materiel: { objet: { id: 'corde' }, restants: 2 } },
  ...(['faireFace', 'abandonner', 'ignorer', 'affronter'] as const).flatMap((choix) =>
    (['groupe', 'adversaires'] as const).map((camp) => ({ verbe: 'poursuite' as const, choix, camp, retardataire: F }))),
  { verbe: 'gener', cible: F, dr: -1 }, { verbe: 'laisserLesSiens' }, { verbe: 'continuerSansLesSiens' },
  { verbe: 'annoncerLeNombre', nombre: 7 }, { verbe: 'viserLaRangee', rangee: fixtureText('Rangée') }, { verbe: 'menerLeCamp', camp: F },
  { verbe: 'pousser', engin: F, cases: 2 }, { verbe: 'pousser', engin: F, annule: true },
  ...FIRE_ARCS.flatMap((bord) => [{ verbe: 'lacherLaBordee' as const, bord, cible: F, pieces: 2 }, { verbe: 'lacherLaBordee' as const, bord, cible: F, pieces: 1, chef: H }]),
];

describe('texteDuGeste : chaque branche de `GesteJoue` a sa phrase (C19)', () => {
  it.each(GESTES.flatMap((geste) => [H, null].map((acteur) => [`${geste.verbe} ${JSON.stringify(geste)} ${acteur ? 'acteur' : 'groupe'}`, acteur, geste] as const)))('%s', (_, acteur, geste) => {
    const entree = { sorte: 'geste', acteur, geste } as const;
    const texte = redigerLEntree(entree);
    expect(texte).not.toMatch(/journal\.geste\.|undefined|\{/);
    expect(tonDeLEntree(entree)).toBe('neutre');
  });
});
