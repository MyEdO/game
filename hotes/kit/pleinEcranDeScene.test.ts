// @vitest-environment jsdom
/** Les écrans d'un lieu hors de sa scène : les soins, le chapitre, le commerce, le lieu et la carte du monde. MyEdO/game#7801 */
import { describe, expect, it } from 'vitest';
import {
  bouton,
  choix,
  entite,
  ligne,
  puce,
  type Bouton,
  type Element,
  type Entite,
  type Plan,
  type PointDuPlan,
} from '../../src/hote/elements';
import { carteDuMondeDeScene, type CadrageDeLaCarte, type VueDeLaCarteDuMonde } from './carteDuMondeDeScene';
import { chapitreDeScene } from './chapitreDeScene';
import { commerceDeScene } from './commerceDeScene';
import { DESSINS_DE_TEST as d, poserPourLire, textes } from './dessins.testkit';
import { jeuDuClic } from './elements';
import { lieuDeScene, type VueDuLieu } from './lieuDeScene';
import { soinsDeScene, type VueDesSoins } from './soinsDeScene';

const appel = (page: ParentNode) => page.querySelector<HTMLElement>('.gs-appel');
const ferme = (e: Element | globalThis.Element | null) => (e as HTMLElement).getAttribute('aria-disabled') === 'true';
const geste = (id: string, libelle: string, verbe: string, refus: string | null = null): Bouton => bouton(id, libelle, { type: verbe, args: [id] } as unknown as Bouton['jeu'], false, refus);

describe('les soins', () => {
  const acte = (id: string, nom: string, prix: string | undefined, presse: boolean, refus: string | null = null): Bouton =>
    ({ ...bouton(`fenetreChoisir@infirmerie#acte/${id}`, nom, { type: 'fenetreChoisir', args: ['infirmerie', 'acte', id] }, presse, refus), exige: 'Guérison', ...(prix ? { prix } : {}) });
  const heros = (id: string, nom: string) => entite(`heros/${id}`, nom, [{ type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 8, max: 14, texte: '8 / 14' }]);
  const infirmerie = (actes: Bouton[]): VueDesSoins['zones'] => ({
    'exploration.lieu': [entite('lieu', 'La Diligence', [])], 'groupe.heros': [heros('aldric', 'Aldric'), heros('greta', 'Greta')],
    'soins.patient': [entite('greta', 'Greta', [...heros('greta', 'Greta').elements, ligne('plaie/cuisse', 'Cuisse lacérée')])],
    'fenetre.reglages': [
      choix('fenetreChoisir@infirmerie#patient', 'Patient', ['aldric', 'greta'].map((id) => bouton(`patient/${id}`, id, { type: 'fenetreChoisir', args: ['infirmerie', 'patient', id] }, id === 'greta'))),
      choix('fenetreChoisir@infirmerie#acte', 'Acte', actes, 'liste'),
    ],
    'fenetre.gestes': [bouton('fenetreValider@infirmerie', 'Soigner', { type: 'fenetreValider', args: ['infirmerie'] }), bouton('fenetreFermer@infirmerie', 'Explorer', { type: 'fenetreFermer', args: ['infirmerie'] })],
  });
  const montrer = (zones: VueDesSoins['zones']) => poserPourLire(soinsDeScene({ zones, fond: '', refus: null }, d));

  it('chez le docteur : qui soigner, la plaie, chaque acte à son prix, et ce qu’on paie au geste', () => {
    const page = montrer({
      ...infirmerie([acte('blessures', 'Panser', '5/–', true), acte('chirurgie', 'Recoudre', '15/–', false)]), 'soins.praticien': [entite('praticien', 'Le docteur', [ligne('sous', 'Guérison 62')])],
      'soins.compte': [puce('aPayer', 'À payer', '5/–'), puce('bourse', 'Bourse de Greta', '1 CO 3/–')],
    });
    expect([textes(page, '.gs-vers > p'), textes(page, '.gs-panneau > h2')]).toEqual([['Le docteur · Guérison 62'], ['Qui soigner', 'Greta']]);
    expect([...page.querySelectorAll('.gs-panneau:first-child [data-jeu]')].map((m) => [m.getAttribute('aria-pressed'), jeuDuClic(m)])).toEqual([
      ['false', { type: 'fenetreChoisir', args: ['infirmerie', 'patient', 'aldric'] }], ['true', { type: 'fenetreChoisir', args: ['infirmerie', 'patient', 'greta'] }],
    ]);
    expect(textes(page, '.gs-panneau:last-child .gs-ligne')).toEqual([expect.stringMatching(/Panser.*5\/–/), expect.stringMatching(/Recoudre.*15\/–/)]);
    for (const dit of ['Cuisse lacérée', 'Bourse de Greta']) expect(page.textContent).toContain(dit);
    expect([textes(page, '.gs-appel')[0], jeuDuClic(appel(page)!)]).toEqual([expect.stringMatching(/Payer et soigner.*5\/–/), { type: 'fenetreValider', args: ['infirmerie'] }]);
  });

  it('entre héros : ni docteur ni prix ; l’acte fermé passe après, à sa raison', () => {
    const page = montrer(infirmerie([acte('hemorragie', 'Arrêter l’Hémorragie', undefined, false, 'Greta ne saigne pas.'), acte('blessures', 'Panser', undefined, true)]));
    const [premier, second] = page.querySelectorAll('.gs-panneau:last-child .gs-ligne');
    expect([premier.textContent!.includes('Panser'), ferme(second), second.outerHTML.includes('Greta ne saigne pas.'), jeuDuClic(second)]).toEqual([true, true, true, null]);
    expect(textes(page, '.gs-appel')).toEqual(['EntréeSoigner']);
  });

  it('le jet du soin tient seul la main ; sans patient, rien ne se dessine', () => {
    const jet: Element = { type: 'jet', id: 'cascade', ton: 'neutre', qui: null, combattant: null, cible: null, libelle: 'Guérison', resultat: null, dr: null, verdict: null, modificateurs: [], detail: null };
    const zones = infirmerie([acte('blessures', 'Panser', undefined, true)]);
    const page = montrer({ ...zones, 'fenetre.corps': [jet] });
    expect([!!page.querySelector('.gs-fenetre'), page.querySelector('.gs-a-deux')]).toEqual([true, null]);
    expect(montrer({ ...zones, 'soins.patient': [] }).innerHTML).toBe('');
  });
});

describe('le chapitre', () => {
  const montrer = (zones: Parameters<typeof chapitreDeScene>[0]['zones']) => poserPourLire(chapitreDeScene({ zones, refus: null }, d));
  it('celui qui s’ouvre : son numéro, son récit en paragraphes, son geste', () => {
    const page = montrer({
      'fenetre.corps': [ligne('chapitre/numero', 'III'), ligne('chapitre/titre', 'La traversée'), ligne('chapitre/recit', 'Une barque.\n\nUne rive.')], 'fenetre.gestes': [geste('fenetreValider/ouverture', 'Commencer', 'fenetreValider')],
    });
    expect([textes(page, '.gs-panneau > h2'), textes(page, '.gs-sous-titre'), textes(page, '.gs-corps p'), textes(page, '.gs-appel')]).toEqual([['La traversée'], ['III'], ['Une barque.', 'Une rive.'], ['EntréeCommencer']]);
  });
  it('celui qui se clôt : la chronique et ses PX, chaque liste ou son vide', () => {
    const page = montrer({ 'fenetre.titre': [ligne('titre', 'Fin de chapitre')], 'fenetre.corps': [
      ligne('chapitre/titre', 'À quai'), ligne('chapitre/px', '12 PX'), ligne('chapitre/chronique', 'Chronique'), ligne('chapitre/objectif/0', 'Passe franchie'), ligne('chapitre/tombes', 'Tombés'), ligne('chapitre/sansPerte', 'Aucune perte'), ligne('chapitre/lieux', 'Lieux'), ligne('chapitre/lieu/0', 'Altdorf'),
    ] });
    expect([textes(page, 'h1'), textes(page, '.gs-panneau > h2'), textes(page, '.gs-puces > *'), textes(page, '.gs-corps p')]).toEqual([['Fin de chapitre'], ['À quai', '12 PX'], ['Passe franchie', 'Altdorf'], ['Aucune perte']]);
  });
  it('une autre fenêtre ne pose rien', () => {
    expect(montrer({ 'fenetre.corps': [ligne('butin', 'Une bourse')] }).innerHTML).toBe('');
  });
});

describe('le commerce', () => {
  const offre = (id: string, nom: string): Entite => ({
    ...entite(`offre/${id}`, nom, [puce('prix', 'Prix', '12 CO'), geste(id, 'Voir', 'ouvrirLOffre')]), page: entite(`page/${id}`, nom, [puce('total', 'Total', '12 CO'), geste(`acheter/${id}`, 'Acheter', 'acheter')]),
  });
  const zones = { 'exploration.lieu': [entite('lieu', 'La halle', [ligne('sous', 'Marché de Weiler')])], 'commerce.services': [entite('achat', 'Acheter', [offre('bois', 'Bois'), offre('vin', 'Vin')]), entite('vente', 'Vendre', [])], 'fenetre.gestes': [geste('fenetreFermer@marche', 'Quitter', 'fenetreFermer')] };
  const montrer = (tenue: Parameters<typeof commerceDeScene>[0]['tenue'] = {}) => poserPourLire(commerceDeScene({ zones, tenue, auQuai: false, refus: null }, d));
  it('chaque lot à son prix ; celui qu’on ouvre se paie au geste', () => {
    const page = montrer();
    expect([textes(page, 'h1'), textes(page, '.gs-panneau > h2')]).toEqual([['La halle'], ['Acheter', 'Bois']]);
    expect([...page.querySelectorAll<HTMLElement>('[data-commerce-choisi]')].map((o) => [o.dataset.commerceChoisi, o.getAttribute('aria-pressed')])).toEqual([['offre/bois', 'true'], ['offre/vin', 'false']]);
    const vin = montrer({ choisi: 'offre/vin' });
    expect([textes(vin, '.gs-panneau > h2'), jeuDuClic(appel(vin)!)]).toEqual([['Acheter', 'Vin'], { type: 'acheter', args: ['acheter/vin'] }]);
  });
  it('un service vide ne s’ouvre pas', () => {
    const [achat, vente] = montrer().querySelectorAll<HTMLElement>('.gs-en-route .gs-modes > button');
    expect([achat.dataset.commerceService, vente.dataset.commerceService, vente.hasAttribute('disabled')]).toEqual(['achat', undefined, true]);
  });
});

describe('le lieu', () => {
  const trajet = (id: string, nom: string, refus: string | null = null) => entite(`trajet/${id}`, nom, [choix(id, '2 km', [geste('pied', 'À pied', 'partirEnVoyage', refus)])]);
  const service = entite('service/halle', 'La halle', [{ type: 'icone', id: 'icone', icone: 'repos/chope' }, ligne('accueil', 'Du travail pour qui en veut.'), entite('offre/garde', 'Garder la halle', [geste('prendre', 'Prendre', 'prendreLOffre')])]);
  const montrer = (corps: Element[], o: Partial<VueDuLieu> = {}) => poserPourLire(lieuDeScene({
    zones: { 'fenetre.titre': [ligne('titre', 'Le bourg')], 'fenetre.corps': corps, 'fenetre.gestes': [geste('fenetreFermer@lieu', 'Explorer', 'fenetreFermer')], 'journal.lignes': [ligne('journal/0', 'Il pleut.')] }, nouvelles: [], volet: 'surPlace', surface: '<svg></svg>', refus: null, ...o,
  }, d));

  it('chaque offre d’un service s’ouvre à son nom, sans se prendre d’ici', () => {
    const page = montrer([service]), annonce = page.querySelector<HTMLElement>('[data-tableau]')!;
    expect([annonce.textContent!.trim(), annonce.dataset.tableau, annonce.dataset.annonce, page.querySelector('[data-jeu*="prendreLOffre"]')]).toEqual(['Garder la halle', 'service/halle', 'offre/garde', null]);
    expect(page.textContent).toContain('Du travail pour qui en veut.');
  });

  it('les départs fermés de la même raison ne disent qu’elle, une fois ; sinon chacun ses moyens', () => {
    const fermes = montrer([trajet('a', 'Le port', 'La herse est baissée.'), trajet('b', 'Le moulin', 'La herse est baissée.')]);
    expect([fermes.textContent!.split('La herse est baissée.').length, fermes.querySelector('[data-jeu*="partirEnVoyage"]')]).toEqual([2, null]);
    const ouverts = montrer([trajet('a', 'Le port'), trajet('b', 'Le moulin', 'Le pont est coupé.')]);
    expect([textes(ouverts, 'h3'), [...ouverts.querySelectorAll('[data-id="pied"]')].map(ferme)]).toEqual([['Le port · 2 km', 'Le moulin · 2 km'], [false, true]]);
  });

  it('qui attend une réponse se dit d’abord ; le rôle de chacun se déplie', () => {
    const parle = (id: string, ton: Entite['ton'] = 'neutre') => entite(`porteParole/${id}`, id, [geste('sommer', 'Sommer', 'fenetreChoisir')], ton);
    const page = montrer([service, parle('Scribe'), parle('Officier', 'alerte'), entite('marche/hilda', 'Hilda', [choix('role', 'Guet', [geste('camp', 'Monter un camp', 'affecterAuRoleDeMarche')])])]);
    expect(textes(page, '.gs-panneau:first-child h3')).toEqual(['À qui parler', 'Officier', 'Scribe', 'La halle']);
    expect(textes(page, 'details > summary')[0]).toMatch(/Hilda · Guet/);
  });

  it('la carte s’ouvre à l’en-tête, sauf quand la page pose sa sortie', () => {
    const cartes = (o?: Partial<VueDuLieu>) => montrer([geste('lieu/carte', 'Ouvrir la carte', 'ouvrirLaCarte')], o).querySelectorAll('[data-jeu*="ouvrirLaCarte"]').length;
    expect([cartes(), cartes({ sortie: { nom: 'Retour', attrs: '' } })]).toEqual([1, 0]);
  });

  it('le journal prend la place de ce qu’on fait sur place ; la fenêtre du lieu fermée, aucun panneau vide', () => {
    const journal = montrer([service], { volet: 'journal' });
    expect([textes(journal, '.gs-panneau:first-child > h2'), journal.textContent!.includes('Il pleut.'), journal.querySelector('[data-tableau]')]).toEqual([['Journal'], true, null]);
    const ferme = montrer([], { zones: { 'fenetre.titre': [], 'fenetre.corps': [] }, nom: 'Le bourg' });
    expect([textes(ferme, 'h1'), ferme.querySelector('.gs-panneau')]).toEqual([['Le bourg'], null]);
  });
});

describe('la carte du monde', () => {
  const point = (id: string, nom: string, x: number, y: number, ici = false): PointDuPlan => ({ type: 'point', id, nom, x, y, ton: ici ? 'alerte' : 'neutre', elements: [], nature: 'Bourg' });
  const PLAN: Plan = {
    type: 'plan', id: 'carte/plan', nom: 'Le comté', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, noms: null, ecran: null, niveaux: [1], pions: [], symbole: 0.04, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null, traits: [],
    points: [point('ici', 'Le Gué', 0.3, 0.5, true), point('cite', 'La Cité', 0.7, 0.3), point('bourg', 'Le Bourg', 0.02, 0.9), point('col', 'Le Col', 0.9, 0.9)],
  };
  const depart = (route: string, sur: string, mode: string, o: Partial<Bouton> = {}): Bouton => ({ ...bouton(mode, mode, { type: 'partirEnVoyage', args: [route, mode] } as unknown as Bouton['jeu']), sur, couple: { rubrique: mode, valeur: '2 jours' }, ...o });
  const trajet = (route: string, nom: string, km: string, valeurs: Bouton[]) => entite(`trajet/${route}`, nom, [choix(route, km, valeurs)]);
  const place = (id: string, prix: string) => ({ ...depart('pave', 'cite', id), libelle: id, prix, jeu: { type: 'partirEnVoyage', args: ['pave', 'coche', { classeId: id }] } as unknown as Bouton['jeu'] });
  const TRAJETS = [
    trajet('sentier', 'Le Bourg', '30 km', [depart('sentier', 'bourg', 'pied'), depart('sentier', 'bourg', 'reperer', { couple: undefined })]),
    trajet('pave', 'La Cité', '40 km', [depart('pave', 'cite', 'coche', { classes: [place('dehors', '4/–'), place('dedans', '8/–')] }), depart('pave', 'cite', 'pied')]), trajet('fleuve', 'La Cité', '55 km', [depart('fleuve', 'cite', 'barque', { refus: 'Le fleuve est gelé.' })]),
  ];
  const monter = (tenue: VueDeLaCarteDuMonde['tenue'] = {}, corps: Element[] = [PLAN, ...TRAJETS], o: Partial<VueDeLaCarteDuMonde> = {}) =>
    poserPourLire(carteDuMondeDeScene({ zones: { 'fenetre.corps': corps, 'fenetre.gestes': [] }, tenue, feuille: () => '', refus: null, ...o }, d));
  const joue = (page: HTMLElement) => (jeuDuClic(appel(page)!) as { args: unknown[] }).args;

  it('une carte de peu de lieux les étiquette tous, chaque route à sa longueur, et la feuille tait ces noms', () => {
    let tus: ReadonlySet<string> = new Set();
    const page = monter({}, undefined, { feuille: (_, nommes) => { tus = nommes; return ''; } });
    expect([...page.querySelectorAll<HTMLElement>('.gs-etiquette')].map((e) => [e.dataset.carteLieu, e.querySelector('em')?.textContent])).toEqual([['ici', undefined], ['bourg', '30 km'], ['cite', '40 km / 55 km'], ['col', undefined]]);
    expect([...tus].sort()).toEqual(['bourg', 'cite', 'col', 'ici']);
  });

  it('sans choix, le premier lieu où l’on peut aller ; choisi, le premier moyen qui part ; le moyen et la place pris sont ceux qui partent', () => {
    expect(joue(monter())).toEqual(['sentier', 'pied']);
    const cite = monter({ choisi: 'cite' });
    expect([[...cite.querySelectorAll('[data-carte-moyen]')].map((m) => m.getAttribute('aria-pressed')), joue(cite)]).toEqual([['true', 'false', 'false', 'false'], ['pave', 'coche', { classeId: 'dehors' }]]);
    expect(joue(monter({ choisi: 'cite', moyen: 'trajet/pave/coche', classe: 'dedans' }))).toEqual(['pave', 'coche', { classeId: 'dedans' }]);
    const gele = monter({ choisi: 'cite', moyen: 'trajet/fleuve/barque' });
    expect([ferme(appel(gele)), appel(gele)!.textContent!.includes('Le fleuve est gelé.')]).toEqual([true, true]);
  });

  it('un ordre se donne d’ici, sans route à prendre ; un lieu sans route le dit', () => {
    expect(textes(monter({ choisi: 'bourg', moyen: 'trajet/sentier/reperer' }), '.gs-appel > span')).toEqual(['Donner l’ordre']);
    const col = monter({ choisi: 'col' });
    expect([textes(col, '.gs-panneau > h2'), appel(col), col.textContent!.includes('Aucune route n’y mène')]).toEqual([['Le Col'], null, true]);
  });

  it('un plan mis en page se cadre au plus près du groupe et des lieux où mènent ses routes, sans en laisser dehors', () => {
    const cadrage = (points: PointDuPlan[]) => {
      let vu: CadrageDeLaCarte | undefined;
      monter({}, [{ ...PLAN, cadre: { w: 100, h: 64 }, niveaux: [1, 2, 4], points }, trajet('r', 'Voisin', '2 km', [depart('r', 'voisin', 'pied')])], { feuille: (c) => { vu = c; return ''; } });
      return vu!;
    };
    const dedans = ({ boite: b }: CadrageDeLaCarte, ps: PointDuPlan[]) => ps.every((p) => p.x * 100 > b.x && p.x * 100 < b.x + b.largeur && p.y * 64 > b.y && p.y * 64 < b.y + b.hauteur);
    const pres = [point('ici', 'Ici', 0.5, 0.5, true), point('voisin', 'Voisin', 0.52, 0.54)], loin = point('loin', 'Loin', 0.95, 0.05), serre = cadrage([...pres, loin]);
    expect([serre.niveau, dedans(serre, pres), dedans(serre, [loin])]).toEqual([2, true, false]);
    const bords = [point('ici', 'Ici', 0.3, 0.01, true), point('voisin', 'Voisin', 0.7, 0.99)], large = cadrage(bords);
    expect([large.niveau, dedans(large, bords)]).toEqual([0, true]);
  });

  it('un départ qui attend l’aube tient la main devant la carte', () => {
    const page = monter({}, undefined, { fenetre: { 'fenetre.titre': [ligne('titre', 'Départ de nuit')], 'fenetre.corps': [ligne('corps', 'La nuit est tombée.')], 'fenetre.gestes': [geste('rester', 'Rester', 'fenetreChoisir')] } });
    expect([page.querySelector('.gs-etiquette'), page.querySelector('.gs-fenetre')!.textContent!.includes('La nuit est tombée.')]).toEqual([null, true]);
  });
});
