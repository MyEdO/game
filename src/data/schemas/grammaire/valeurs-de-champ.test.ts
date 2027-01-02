/**
 * STOCK des VOCABULAIRES encore sans libellés de valeurs (#1694), mesuré du seul REGISTRE (`DEFS_DE_DOCUMENT`, et les
 * payloads d'`OP_DEFS`) par UNE descente, `descendre` (`grammaire/descente.ts`). Le stock se tient par VOCABULAIRE (le jeu
 * ordonné des options) : plusieurs nœuds `z.enum` distincts portent le même. Le COMPTE se tient par NŒUD DISTINCT
 * (`{ nommes, muets }`) : sans lui, un seul nœud nommé blanchit ses jumeaux `z.enum` muets.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { DEFS_DE_DOCUMENT } from '../validate';
import {
  estVocabulaireDIds,
  jumeauxMuets,
  vocabulairesDe,
  vocabulairesDuRegistre,
  VOCABULAIRES_DES_REGISTRES,
} from '../../../vocabulairesDeChamp.testkit';
import { NOMMES } from './vocabulairesNommes.testkit';

/**
 * STOCK DÉCROISSANT — vocabulaires de MOTS (hors ids d'entités) qu'aucun `enumNomme` ne nomme encore.
 * Chacun est nommé par ses OPTIONS, ce qui l'identifie où qu'il vive (champ de racine, rangée,
 * profondeur, grammaire partagée). Cette liste ne fait que DÉCROÎTRE : nommer un vocabulaire, c'est
 * le retirer d'ici.
 */
const VOCABULAIRES_SANS_LIBELLES: string[] = [
  '5m|10m|unite',
  '>=|<=|==|<|>',
  'N|E|S|O|cour',
  'N|E|\\|/',
  'Variable|Personnelle|Très courte|Courte|Moyenne|Longue|Très longue|Considérable',
  'X|V',
  'action|mouvement|gratuit|aucun',
  'allyTestMod|firstRoundBonus|planningBonus',
  'all|blackpowder',
  'armyMight',
  'arriere|cote|contraire',
  'auberge|maison|camp',
  'aucun|retard|quart-de-tour|demi-tour',
  'bout-portant|courte|moyenne|longue|extreme',
  'brasPrincipal|random',
  'classe|relais|compagnie|peage|patrouille',
  'complet|partiel',
  'dangereuse|tresDangereuse|extreme',
  'dechirure|fracture',
  'declare|tirage',
  'action|situation|gestes|geste-d-etat|gouttiere-arche|selecteur-de-sets|coin-de-tour|bandeau-de-phase|interlude|pastille-etat|pastille-entite|frise|geste-secondaire',
  'defense|attaque|lesDeux',
  'dominant|nord|sud|ouest|est',
  'douleur|mobilite|structurel|sensoriel|maladie|faim|magique|etat|ivresse|intrinseque',
  'dr|dr-ecrete|toute-la-reserve|points-de-la-ligne|points-de-la-ligne-suivante|chiffres-du-de|gain-au-choix|aucun-gain|termine-le-passage',
  'encounter|threatened',
  'exact|correct|derive-mineure|derive|derive-majeure',
  'etendu|terreur|simple',
  'froid|chaleur',
  'tirImmobile|dansLeTas',
  'heure|minute|round',
  'indice|rumeur',
  'inferieur|superieur',
  'interieur|exterieur',
  'interior|exterior',
  'jamais|toujours|si-ecart',
  'jet|forcerLaReussite',
  'ladder|surface',
  'le-plus-lent|aucun',
  'localisation|porteur',
  'min|max|sum|first',
  'movement|all',
  'm|km',
  'nuit|voyage|meteo|flux|activite|combat',
  'none|half|crawl',
  'oppose|etendu',
  'groupe|heros',
  'pas|trot|galop',
  'rafle-le-pot|reprend-mise|cible-ou-passe|remise-ou-abandon|quitte-la-manche',
  'remplace|ajoute',
  'reserve|choix',
  'roll|wounds|extra|mv|points|compteur',
  'sort|rituel',
  'source|group|any',
  'success|stupefying',
  'team|thrower|pot|volley',
  'tete|brasG|brasD|corps|jambeG|jambeD',
  'trait|amelioration',
  'valide|renonce',
  'verbatim|descripteur',
  'victime|soi',
  'x+|x-|y+|y-',
  'x|y',
];

describe('libellés de VALEURS — stock nominatif décroissant des VOCABULAIRES', () => {
  it('le stock des vocabulaires SANS libellés est celui déclaré, et il DÉCROÎT', () => {
    const stock = [...vocabulairesDuRegistre()]
      .filter(([cle, c]) => {
        const options = cle.split('|');
        return c.nommes === 0 && !estVocabulaireDIds(options)
          && !VOCABULAIRES_DES_REGISTRES.has(cle);
      })
      .map(([cle]) => cle)
      .sort();
    expect(stock).toEqual(VOCABULAIRES_SANS_LIBELLES.slice().sort());
  });

  it('les vocabulaires NOMMÉS sont ceux des defs migrés, tous atteints depuis le registre', () => {
    const nommes = [...vocabulairesDuRegistre()].filter(([, c]) => c.nommes > 0).map(([cle]) => cle).sort();
    expect(nommes).toEqual(NOMMES);
  });

  it('un vocabulaire NOMMÉ ne laisse AUCUN jumeau muet — un enum = une const nommée', () => {
    expect(
      jumeauxMuets(vocabulairesDuRegistre()),
      'ces vocabulaires sont nommés à un endroit et redéclarés en `z.enum` ailleurs : partager la const',
    ).toEqual([]);
  });

  it('contrôle positif : un jumeau MUET injecté dans une COPIE du registre est VU', () => {
    const copie = [
      ...DEFS_DE_DOCUMENT.map((d) => d.schema),
      z.object({ jumeau: z.enum(['physique', 'mentale']) }),
    ];
    expect(jumeauxMuets(vocabulairesDe(copie))).toEqual(['physique|mentale (1 nommé(s), 1 muet(s))']);
  });
});
