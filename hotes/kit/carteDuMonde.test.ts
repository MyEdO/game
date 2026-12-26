// @vitest-environment jsdom
/** La carte du monde, au rôle de la maquette validée `carte-du-monde` (`hotes/godot/cibles/validees.json`) : où aller,
 *  par quel moyen, à quel prix, et le départ. MyEdO/game#7160 */
import { describe, expect, it } from 'vitest';
import type { Bouton, Element, Entite, Ligne, Plan, PointDuPlan } from '../../src/hote/elements';
import { carteDuMonde, type CadrageDeLaCarte, type TenueDeLaCarte } from './carteDuMonde';
import type { DessinsDeLHote } from './elements';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-visage="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const point = (id: string, nom: string, x: number, y: number, ici = false): PointDuPlan => ({ type: 'point', id, nom, x, y, ton: ici ? 'alerte' : 'neutre', elements: [], nature: 'Bourg' });
const PLAN: Plan = {
  type: 'plan', id: 'carte/plan', nom: 'Le comté', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, noms: null, ecran: null, niveaux: [1], pions: [], symbole: 0.04, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null, traits: [],
  points: [point('ici', 'Le Gué', 0.3, 0.5, true), point('cite', 'La Cité', 0.7, 0.3), point('bourg', 'Le Bourg', 0.02, 0.9), point('col', 'Le Col', 0.9, 0.9)],
};
const ligne = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const depart = (route: string, sur: string, mode: string, o: Partial<Bouton> = {}): Bouton =>
  ({ type: 'bouton', id: mode, libelle: mode, jeu: { type: 'partirEnVoyage', args: [route, mode] } as Bouton['jeu'], presse: false, focus: false, detail: null, touche: null, refus: null, sur, couple: { rubrique: mode, valeur: '2 jours' }, ...o });
const trajet = (route: string, nom: string, km: string, valeurs: Bouton[]): Entite =>
  ({ type: 'entite', id: `trajet/${route}`, ton: 'neutre', nom, elements: [{ type: 'choix', id: route, ton: 'neutre', focus: false, refus: null, libelle: km, valeurs }] });
const place = (id: string, prix: string, refus: string | null = null): Bouton => ({ ...depart('pave', 'cite', id), libelle: id, prix, refus, jeu: { type: 'partirEnVoyage', args: ['pave', 'coche', { classeId: id }] } as Bouton['jeu'] });
const TRAJETS = [
  trajet('sentier', 'Le Bourg', '30 km', [depart('sentier', 'bourg', 'pied')]),
  trajet('pave', 'La Cité', '40 km', [depart('pave', 'cite', 'coche', { classes: [place('dehors', '4/–'), place('dedans', '8/–')] }), depart('pave', 'cite', 'pied')]),
  trajet('fleuve', 'La Cité', '55 km', [depart('fleuve', 'cite', 'barque', { refus: 'Le fleuve est gelé.' })]),
];
const monter = (tenue: TenueDeLaCarte = {}, corps: Element[] = [PLAN, ...TRAJETS]) => {
  const page = document.createElement('main');
  page.innerHTML = carteDuMonde({ 'fenetre.corps': corps, 'fenetre.gestes': [], 'groupe.heros': [] }, dessins, tenue);
  return page;
};
const part = (page: HTMLElement) => page.querySelector<HTMLButtonElement>('#destination .plaque[data-jeu]');
const joue = (page: HTMLElement) => JSON.parse(part(page)!.dataset.jeu!).args;

describe('carteDuMonde', () => {
  it('chaque lieu que nomme une route s’étiquette avec le groupe, à ses longueurs ; la carte tait leur nom, et garde celui des autres', () => {
    let tus: ReadonlySet<string> = new Set();
    const page = monter({ feuille: (_cadrage, nommes) => { tus = nommes; return '<svg></svg>'; } });
    expect([...page.querySelectorAll<HTMLElement>('.lieu-de-la-carte')].map((e) => [e.dataset.carteLieu, e.querySelector('.rubrique')!.textContent]))
      .toEqual([['ici', 'Bourg · le groupe est ici'], ['bourg', 'Bourg · 30 km'], ['cite', 'Bourg · 40 km · 55 km']]);
    expect([...tus].sort()).toEqual(['bourg', 'cite', 'ici']);
  });

  it('sans choix, le premier lieu où l’on peut aller ; choisi, ses routes ensemble, le premier moyen qui part, sa place la moins chère', () => {
    expect(joue(monter())).toEqual(['sentier', 'pied']);
    const cite = monter({ choisi: 'cite' });
    expect([...cite.querySelectorAll('.moyen-de-voyage')].map((m) => m.classList.contains('pris'))).toEqual([true, false, false]);
    expect(joue(cite)).toEqual(['pave', 'coche', { classeId: 'dehors' }]);
  });

  it('le moyen et la place que l’on prend sont ceux qui partent ; un moyen fermé dit sa raison et ne part pas', () => {
    expect(joue(monter({ choisi: 'cite', moyen: 'trajet/pave/coche', classe: 'dedans' }))).toEqual(['pave', 'coche', { classeId: 'dedans' }]);
    expect(joue(monter({ choisi: 'cite', moyen: 'trajet/pave/pied' }))).toEqual(['pave', 'pied']);
    const gele = monter({ choisi: 'cite', moyen: 'trajet/fleuve/barque' });
    expect([part(gele)?.disabled ?? true, gele.querySelector('#destination')!.textContent!.includes('Le fleuve est gelé.')]).toEqual([true, true]);
  });

  it('un ordre se donne d’ici : ni prix ni route à prendre', () => {
    const page = monter({ choisi: 'bourg', moyen: 'trajet/sentier/reperer' }, [PLAN, trajet('sentier', 'Le Bourg', '30 km', [depart('sentier', 'bourg', 'pied'), depart('sentier', 'bourg', 'reperer', { couple: undefined })])]);
    expect(part(page)!.textContent).toBe('Donner l’ordre');
    expect([...page.querySelectorAll('.prix-du-moyen')].map((p) => p.textContent)).toEqual(['sans frais', '']);
  });

  it('un lieu sans route directe le dit, sans départ', () => {
    const col = monter({ choisi: 'col' });
    expect([col.querySelector('#destination .titre')!.textContent, part(col), col.querySelector('#destination')!.textContent!.includes('Aucune route n’y mène')]).toEqual(['Le Col', null, true]);
  });

  it('les étiquettes ne se couvrent pas : un lieu serré contre un autre garde le nom de la carte', () => {
    const plan = { ...PLAN, points: [PLAN.points[0], ...[0, 1, 2].map((k) => point(`v${k}`, `Village ${k}`, 0.6 + k / 100, 0.5))] };
    const serres = monter({}, [plan, ...[0, 1, 2].map((k) => trajet(`r${k}`, `Village ${k}`, '2 km', [depart(`r${k}`, `v${k}`, 'pied')]))]);
    expect(serres.querySelectorAll('.lieu-de-la-carte')).toHaveLength(3);
  });

  it('un plan mis en page se cadre au plus près du groupe et des lieux où mènent ses routes, et ne laisse jamais l’un d’eux dehors', () => {
    const cadrage = (o: Partial<Plan>, points: PointDuPlan[]) => {
      let vu: CadrageDeLaCarte | undefined;
      monter({ feuille: (c) => { vu = c; return ''; } }, [{ ...PLAN, cadre: { w: 100, h: 64 }, niveaux: [1, 2, 4], ...o, points }, trajet('r', 'Voisin', '2 km', [depart('r', 'voisin', 'pied')])]);
      return vu!;
    };
    const dedans = ({ boite: b }: CadrageDeLaCarte, ps: PointDuPlan[]) => ps.every((p) => p.x * 100 > b.x && p.x * 100 < b.x + b.largeur && p.y * 64 > b.y && p.y * 64 < b.y + b.hauteur);
    const pres = [point('ici', 'Ici', 0.5, 0.5, true), point('voisin', 'Voisin', 0.52, 0.54)], loin = point('loin', 'Loin', 0.95, 0.05);
    const serre = cadrage({}, [...pres, loin]);
    expect([serre.niveau, dedans(serre, pres), dedans(serre, [loin])], 'le lieu sans route d’ici reste hors du cadre').toEqual([2, true, false]);
    const bords = [point('ici', 'Ici', 0.3, 0.01, true), point('voisin', 'Voisin', 0.7, 0.99)];
    const large = cadrage({}, bords);
    expect([large.niveau, dedans(large, bords)]).toEqual([0, true]);
  });

  it('un départ qui attend l’aube tient la main à la place du groupe', () => {
    const page = monter({ fenetre: { 'fenetre.titre': [ligne('titre', 'Départ de nuit')], 'fenetre.corps': [ligne('corps', 'La nuit est tombée.')], 'fenetre.gestes': [depart('x', 'x', 'Rester')] } });
    expect([!!page.querySelector('#bandeau'), page.querySelector('#jet')!.textContent!.includes('La nuit est tombée.')]).toEqual([false, true]);
  });
});
