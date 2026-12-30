/**
 * La donnée des souterrains confrontée au livre IMPRIMÉ : états des galeries, rencontres, passages, risques d'instabilité,
 * éboulement et effondrement, lus à leurs lignes par la porte du Source (`violationsDesLivres`, #5573).
 * LSS 35 l.17-83 ; LSS 37 l.11-22 ; LSS 38 l.13-118
 */
import { describe, it, expect } from 'vitest';
import { DIFFICULTES, type Difficulty } from '../engine/types';
import { garanti } from '../lib/garanti';
import { fichierDuChapitre } from './schemas/source/decoupe/chapitre';
import { composer, entreeDe, type EntreeDuDataset } from './schemas/catalogue/catalogue';
import { weather } from './index';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';

const CAT = composer(BIBLIOTHEQUE, { regles: {} });
const regle = (id: string) => garanti(entreeDe('regles', id, CAT), id, 'règle');
const sol = garanti(regle('souterrain').integrite, 'souterrain', 'Intégrité');

/** Un cas : ce que porte la donnée, et ce que le livre imprime. */
type Cas = { cas: string; lu: unknown; imprime: unknown };
type Ligne = (l: number) => string;

/** Le modificateur de chaque Test d'un arbre de donnée, dans l'ordre où il s'écrit. */
function difficultes(noeud: unknown): number[] {
  if (Array.isArray(noeud)) return noeud.flatMap(difficultes);
  if (!noeud || typeof noeud !== 'object') return [];
  const { difficulty, ...reste } = noeud as { difficulty?: Difficulty };
  return [...(difficulty ? [DIFFICULTES[difficulty].valeur] : []), ...Object.values(reste).flatMap(difficultes)];
}
const nombre = (s: string) => Number(s.replace(/[−–]/, '-'));
/** Les modificateurs de Difficulté qu'imprime une ligne. */
const imprimees = (ligne: string): number[] =>
  [...ligne.matchAll(/(?:Average|Challenging|Difficult) \(([+−–-]\d+)\)/g)].map(([, n]) => nombre(n));
/** Les nombres que `motif` capture dans la ligne ; aucun quand elle ne le porte pas. */
const nombres = (ligne: string, motif: RegExp): number[] => (motif.exec(ligne)?.slice(1) ?? []).map(nombre);
const cellules = (ligne: string) => ligne.split('|').slice(1, -1).map((c) => c.trim());
const bornes = (s: string) => {
  const [min, max = min] = s.split('–').map(Number);
  return [min, max];
};

const ETATS = { Patrolled: 'tunnel-patrouille', Maintained: 'tunnel-entretenu', Deserted: 'tunnel-deserte', Crumbling: 'tunnel-delabre', Occupied: 'tunnel-occupe' };
const etat = (id: string): EntreeDuDataset<'weatherConditions'> => garanti(entreeDe('weatherConditions', id, CAT), id, 'état');

/** LSS 35 l.17-83 */
function galeries(l: Ligne): Cas[] {
  const table = `${l(17)} ${l(19)} ${l(21)}`.replace(/[*#]/g, '');
  const PALIERS: Record<string, string> = { 'Rock Solid': 'solide', Weathered: 'erode', Flimsy: 'fragile' };
  const INTEGRITES = { 'tunnel-patrouille': 41, 'tunnel-entretenu': 49, 'tunnel-deserte': 59, 'tunnel-delabre': 69, 'tunnel-occupe': 83 };
  return [
    ...['tunnels-ungdrin-ankor', 'tunnels-frontiere-naine', 'terriers-redoutes'].map((saison, colonne) => ({
      cas: saison,
      lu: weather.find((s) => s.id === saison)?.entries.map((e) => [e.weather.id, e.min, e.max ?? 10]),
      imprime: Object.entries(ETATS).flatMap(([nom, id]) => {
        const cellule = new RegExp(`${nom} (\\S+) (\\S+) (\\S+)`).exec(table)?.[colonne + 1] ?? '';
        return /\d/.test(cellule) ? [[id, ...bornes(cellule)]] : [];
      }),
    })),
    ...Object.entries(INTEGRITES).map(([id, ligne]) => ({
      cas: `${id} › integrite`,
      lu: etat(id).integrite?.score,
      imprime: sol.paliers.find((p) => p.id === PALIERS[/Suggested Integrity:?\*\*:? (.+)$/.exec(l(ligne))?.[1] ?? ''])?.seuil,
    })),
    { cas: 'tunnel-delabre › epreuve', lu: difficultes(etat('tunnel-delabre')), imprime: imprimees(l(65)) },
    { cas: 'tunnel-occupe › epreuve', lu: difficultes(etat('tunnel-occupe')), imprime: imprimees(l(75)) },
  ];
}

/** LSS 37 l.13-22 */
function rencontres(l: Ligne): Cas[] {
  const rangees = garanti(entreeDe('effectTables', 'rencontres-souterraines', CAT), 'rencontres-souterraines', 'table').entries;
  const livre = Array.from({ length: 10 }, (_, i) => cellules(l(13 + i)));
  return [
    { cas: 'rencontres › bornes', lu: rangees.map((e) => [e.min, e.max]), imprime: livre.map(([b]) => bornes(b)) },
    ...rangees.slice(1).map((e, i) => ({ cas: `rencontres › ${e.min}`, lu: difficultes(e), imprime: imprimees(livre[i + 1][1]) })),
  ];
}

/** LSS 38 l.23-118 */
function combat(l: Ligne): Cas[] {
  const ISSUES: Record<string, string> = { 'No Effect': 'aucune', 'Decrease Integrity': 'degradation', 'Minor Collapse': 'eboulement', 'Cave-In': 'effondrement' };
  const RISQUES: Record<string, number> = { geste: 112, poudre: 113, explosion: 114, 'magie-de-zone': 114, geant: 115, 'arme-d-equipe': 116, secousse: 117, seisme: 118 };
  const tete = (dice: object, reste: object = {}) => ({ op: 'wounds', amount: { dice }, ...reste, ignoreTB: false, ignoreAP: false, min: 1, localisation: 'tete' });
  const [rayon, n, sides] = nombres(l(100), /within (\d+) yards.*suffer a (\d+)d(\d+) Damage hit to the head/);
  const [parSucces] = nombres(l(100), /reduce Damage by (\d+) \+ SL/);
  const [nChute, sidesChute, plusChute] = nombres(l(102), /suffer (\d+)d(\d+) \+ (\d+) Damage to the head and gain the \*Prone\* Condition/);
  const [malusDansLeNoir] = nombres(l(47), /with the ([−–-]\d+) SL penalty/);
  const [regard, tir] = nombres(l(76), /a ([−–-]\d+) penalty on all vision-based Tests.*gain a \+(\d+) bonus/);
  const [mouvement, tete8] = nombres(l(23), /a ([−–-]\d+) penalty on movement-based Tests.*taking (\d+) Damage to the head and a \*Stunned\* Condition/);
  const tenebres = regle('souterrain').tenebres;
  const occupant = regle('passage-bas').passage?.occupants[0];
  return [
    { cas: 'paliers', lu: sol.paliers.map((p) => p.seuil), imprime: [0, ...nombres(l(94), /Weathered, add (\d+) to the roll; if it is Flimsy, add (\d+)/)] },
    { cas: 'colonnes', lu: sol.colonnes, imprime: cellules(l(110)).slice(1, -1).flatMap((c) => nombres(c, /to (\d+)/)) },
    { cas: 'risques', lu: sol.risques.map((r) => r.id).sort(), imprime: Object.keys(RISQUES).sort() },
    ...sol.risques.map(({ id, issues }) => ({ cas: `risques › ${id}`, lu: issues, imprime: cellules(l(RISQUES[id])).slice(1).map((c) => ISSUES[c]) })),
    { cas: 'eboulement › rayon', lu: sol.eboulement.radiusM, imprime: rayon },
    { cas: 'eboulement › Esquive', lu: difficultes(sol.eboulement.flow), imprime: imprimees(l(100)) },
    { cas: 'eboulement › coup', lu: coups(sol.eboulement.flow), imprime: [tete({ n, sides, plus: -parSucces }, { parDR: { every: 1, amount: -1 } }), tete({ n, sides })] },
    { cas: 'effondrement › coup', lu: coups(sol.effondrement.flow), imprime: [tete({ n: nChute, sides: sidesChute, plus: plusChute }), { op: 'condition', id: { id: 'a-terre' }, value: 1 }] },
    { cas: 'degagement › voies', lu: [...new Set(difficultes(sol.effondrement.degagement))], imprime: imprimees(l(104)) },
    { cas: 'degagement › cible', lu: [sol.effondrement.degagement.drCible], imprime: nombres(l(104), /total of (\d+) SL/) },
    { cas: 'course dans le noir', lu: [difficultes(tenebres?.course), tests(tenebres?.course).map((t) => t.drRequis)], imprime: [imprimees(l(47)), [-malusDansLeNoir]] },
    { cas: 'seul porteur', lu: tenebres?.seulPorteur, imprime: [{ op: 'testMod', amount: regard, sense: 'vue' }, { op: 'incomingAttackMod', mode: 'distance', amount: tir }] },
    { cas: 'passage bas › malus', lu: occupant?.passive, imprime: [{ op: 'testMod', amount: mouvement, movementOnly: true }] },
    { cas: 'passage bas › maladresse', lu: occupant?.maladresse, imprime: [{ op: 'wounds', amount: tete8, ignoreTB: false, ignoreAP: false, min: 1, localisation: 'tete' }, { op: 'condition', id: { id: 'sonne' }, value: 1 }] },
  ];
}

/** Les objets d'un arbre de donnée qui portent le champ `champ`, dans l'ordre où ils s'écrivent. */
function porteurs(noeud: unknown, champ: string): Record<string, unknown>[] {
  if (Array.isArray(noeud)) return noeud.flatMap((n) => porteurs(n, champ));
  if (!noeud || typeof noeud !== 'object') return [];
  return [...(champ in noeud ? [noeud as Record<string, unknown>] : []), ...Object.values(noeud).flatMap((n) => porteurs(n, champ))];
}
const coups = (flow: unknown) => porteurs(flow, 'op');
const tests = (flow: unknown) => porteurs(flow, 'difficulty');

describe('les souterrains portent les valeurs que le livre imprime', () => {
  const verdicts = violationsDesLivres<{ cas: string; lu: unknown; conforme: boolean }, { book: string }>(
    (chapitres) => {
      const ligneDe = (ch: number): Ligne => {
        const fichier = fichierDuChapitre(chapitres.map((c) => c.fichier), ch);
        const texte = garanti(chapitres.find((c) => c.fichier === fichier), String(ch), 'chapitre').texte.split('\n');
        return (l) => texte[l - 1];
      };
      return [...galeries(ligneDe(35)), ...rencontres(ligneDe(37)), ...combat(ligneDe(38))]
        .map(({ cas, lu, imprime }) => ({ cas, lu, conforme: JSON.stringify(imprime) === JSON.stringify(lu) }));
    },
    { cites: [{ book: 'lords-of-stone-and-steel' }] },
  ).map(({ violation }) => violation);

  it.each(verdicts.map((e) => [e.cas, e] as const))('%s', (_, { lu, conforme }) => {
    expect(conforme, JSON.stringify(lu)).toBe(true);
  });
});
