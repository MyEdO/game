/**
 * LA PERSISTANCE DES PRÉFÉRENCES sur le `Stockage` d'un hôte (#3041) : une valeur persistée se relit contre la forme
 * de son entrée de la table du noyau (#2404), une valeur non conforme est ignorée ; un réglage écrit la valeur et la
 * persiste. Un stockage absent ou qui lève ne casse aucun geste.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { chargerLesPreferences, gainDuSon, reglerUnePreference } from './preferences';
import { cadence, setCadence, CADENCE_DEFAULT } from '../engine/cadence';
import { desFixes, setDesFixes, DES_FIXES_DEFAULT } from '../engine/fixedDie';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';
import { SON_COUPE_DEFAUT, VOLUME_DEFAUT, couperLeSon, reglerLeVolume, sonCoupe, volumeDuCanal } from '../noyau/volumes';

const CLE = 'wfrp4.prefs';
const CADENCE_HORS_DEFAUT = 'auto';

const avec = (valeur: unknown) => {
  const s = stockageEnMemoire();
  s.setItem(CLE, JSON.stringify(valeur));
  return s;
};

beforeEach(() => {
  setCadence(CADENCE_DEFAULT);
  setDesFixes(DES_FIXES_DEFAULT);
  reglerLeVolume('musique', VOLUME_DEFAUT);
  reglerLeVolume('ambiance', VOLUME_DEFAUT);
  couperLeSon(SON_COUPE_DEFAUT);
});

describe('la cadence d’un jeu (#7875)', () => {
  it('se pose au joueur qui n’en a choisi aucune, et cède à celle qu’il a réglée, même au défaut', async () => {
    vi.resetModules(); // un joueur neuf : le choix d'un autre essai vit dans le module
    const [{ poserLaCadenceDuJeu, reglerUnePreference }, { entreesDuJeu }, { cadence }] = await Promise.all([import('./preferences'), import('./partie'), import('../engine/cadence')]);
    const entree = () => entreesDuJeu(1, {}, undefined, undefined, 'essentiel').cadence;
    poserLaCadenceDuJeu('rapide');
    expect([cadence(), entree()]).toEqual(['rapide', 'essentiel']);
    reglerUnePreference(null, 'combat-cadence', 'manuel');
    poserLaCadenceDuJeu('rapide');
    expect([cadence(), entree()]).toEqual(['manuel', 'manuel']);
  });
});

describe('le gain d’un son (#5792)', () => {
  const son = { id: 'crepitement', fichiers: ['crepitement.ogg'], volume: 0.5, canal: 'ambiance' as const };

  it('est son volume propre fois celui de son canal, réglé par le joueur, nul quand tout le son est coupé', () => {
    expect(gainDuSon(son)).toBe(0.5);
    reglerUnePreference(null, 'volume-ambiance', 0.4);
    reglerUnePreference(null, 'volume-musique', 0.1);
    expect(gainDuSon(son)).toBeCloseTo(0.2, 9);
    reglerUnePreference(null, 'son-coupe', true);
    expect(gainDuSon(son)).toBe(0);
  });
});

describe('le chargement des préférences d’un stockage', () => {
  it('une valeur conforme à la forme de son entrée est chargée', () => {
    chargerLesPreferences(avec({ 'combat-cadence': CADENCE_HORS_DEFAUT, 'des-fixes': true, 'son-coupe': true }));
    expect([cadence(), desFixes(), sonCoupe()]).toEqual([CADENCE_HORS_DEFAUT, true, true]);
  });

  it('une valeur non conforme (mode hors options, flag non booléen) est ignorée : le défaut s’applique', () => {
    chargerLesPreferences(avec({ 'combat-cadence': 'turbo', 'des-fixes': 'oui', 'son-coupe': 1 }));
    expect([cadence(), desFixes(), sonCoupe()]).toEqual([CADENCE_DEFAULT, DES_FIXES_DEFAULT, SON_COUPE_DEFAUT]);
  });

  it('un nombre (`param`) est chargé dans ses bornes ; hors bornes ou non numérique, il est ignoré', () => {
    chargerLesPreferences(avec({ 'volume-musique': 0.25 }));
    expect(volumeDuCanal('musique')).toBe(0.25);
    reglerLeVolume('musique', VOLUME_DEFAUT);
    for (const v of [1.5, -0.1, '0.5']) {
      chargerLesPreferences(avec({ 'volume-musique': v }));
      expect(volumeDuCanal('musique'), JSON.stringify(v)).toBe(VOLUME_DEFAUT);
    }
  });

  it('un magasin qui n’est pas un dictionnaire, ou un stockage absent ou qui lève, est ignoré', () => {
    for (const s of [avec([CADENCE_HORS_DEFAUT]), null, stockageQuiLeve]) {
      chargerLesPreferences(s);
      expect(cadence()).toBe(CADENCE_DEFAULT);
    }
  });
});

describe('le réglage d’une préférence', () => {
  it('écrit la valeur et la persiste, le défaut compris', () => {
    const s = stockageEnMemoire();
    expect(reglerUnePreference(s, 'combat-cadence', CADENCE_HORS_DEFAUT)?.id).toBe('combat-cadence');
    expect(cadence()).toBe(CADENCE_HORS_DEFAUT);
    expect(JSON.parse(s.contenu.get(CLE)!)).toEqual({ 'combat-cadence': CADENCE_HORS_DEFAUT });
    reglerUnePreference(s, 'combat-cadence', CADENCE_DEFAULT);
    expect(JSON.parse(s.contenu.get(CLE)!)).toEqual({ 'combat-cadence': CADENCE_DEFAULT });
  });

  it('n’écrit que la préférence réglée : la cadence qu’une partie pose à elle n’efface pas celle que le joueur a gardée (#7945)', () => {
    const s = avec({ 'combat-cadence': CADENCE_HORS_DEFAUT });
    reglerUnePreference(s, 'volume-musique', 0.35);
    expect(cadence()).toBe(CADENCE_DEFAULT);
    expect(JSON.parse(s.contenu.get(CLE)!)).toEqual({ 'combat-cadence': CADENCE_HORS_DEFAUT, 'volume-musique': 0.35 });
  });

  it('un id inconnu : rien n’est écrit, aucune entrée rendue', () => {
    const s = stockageEnMemoire();
    expect(reglerUnePreference(s, 'preference-hors-table', true)).toBeUndefined();
    expect(s.contenu.size).toBe(0);
  });

  it('une valeur que la forme de l’entrée refuse (hors bornes, hors options, d’un autre type) : rien n’est écrit', () => {
    const s = stockageEnMemoire();
    for (const [id, valeur] of [['volume-musique', 2], ['volume-musique', '0.5'], ['combat-cadence', 'eclair'], ['des-fixes', 1], ['des-fixes', undefined]] as const) {
      expect(reglerUnePreference(s, id, valeur), `${id} = ${String(valeur)}`).toBeUndefined();
    }
    expect([volumeDuCanal('musique'), cadence(), desFixes()]).toEqual([VOLUME_DEFAUT, CADENCE_DEFAULT, DES_FIXES_DEFAULT]);
    expect(s.contenu.size).toBe(0);
  });

  it('un stockage qui lève : la valeur reste effective pour la session', () => {
    reglerUnePreference(stockageQuiLeve, 'des-fixes', true);
    expect(desFixes()).toBe(true);
  });
});
