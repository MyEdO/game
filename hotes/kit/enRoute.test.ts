// @vitest-environment jsdom
/** Les écrans d'un voyage : la route, la poursuite, l'arrivée, la nuit, le bord, la bataille rangée et les tables de jeu. MyEdO/game#7801 */
import { describe, expect, it } from 'vitest';
import { bouton, choix, entite, ligne, puce, type Bouton, type Element, type Formulaire, type Jauge, type Paysage } from '../../src/hote/elements';
import { DESSINS_DE_TEST as d, poserPourLire, textes } from './dessins.testkit';
import { jeuDuClic } from './elements';
import { enRoute, type VueEnRoute } from './enRoute';

type Zones = VueEnRoute['zones'];
const montrer = (disposition: string, zones: Zones, o: Partial<VueEnRoute> = {}): HTMLElement =>
  poserPourLire(enRoute({ zones, disposition, refus: null, bord: { postes: false, membre: '' }, bataille: '', taverne: {}, ...o }, d));
const jeux = (page: ParentNode, dans = '') => [...page.querySelectorAll(`${dans} [data-jeu]`)].map(jeuDuClic);
const jauge = (id: string, courant: number, max: number, o: Partial<Jauge> = {}): Jauge => ({ type: 'jauge', id, ton: 'neutre', libelle: id, courant, max, texte: `${courant} / ${max}`, ...o });
const partir = bouton('jetLancer@cascade', 'Lancer', { type: 'jetLancer', args: ['cascade'] });
const cadence = bouton('jourParJour', 'Jour par jour', { type: 'fixerLaCadence', args: ['jourParJour'] });
const chemin = (paysage: Paysage['paysage'], ...plus: Element[]): Zones => ({
  'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.gestes': [partir],
  'fenetre.corps': [{ type: 'paysage', id: 'scene/paysage', paysage, voie: 'route' }, ligne('scene/jour', 'Festag'), ligne('voyage/titre', 'Route du comptoir'), choix('voyage/cadence', 'Cadence', [cadence]), ...plus],
});

describe('la route', () => {
  it.each(['voyage', 'cascade', 'cascade/oppose', 'destin'])('%s : le pays derrière, où l’on va, quand et à quelle cadence en tête, le geste au pied', (disposition) => {
    const page = montrer(disposition, chemin(['ciel-jour', 'relief-collines-ombre', 'equipage-pied']), { refus: 'Pas par là.' });
    expect([...page.querySelectorAll<HTMLElement>('.gs-gravure [data-couche]')].map((g) => g.dataset.couche)).toEqual(['ciel-jour', 'relief-collines-ombre']);
    expect(textes(page, 'h1')).toEqual(['Route du comptoir']);
    expect(textes(page, '.gs-vers > p')).toEqual(['Festag']);
    expect(jeux(page)).toEqual([cadence.jeu, partir.jeu]);
    expect(textes(page, '[role="alert"]')).toEqual(['Pas par là.']);
  });

  it('un autre panneau ne se dessine pas ici', () => {
    expect(montrer('interlude', chemin(['ciel-jour'])).innerHTML).toBe('');
  });

  it('la frise dit d’où, vers où, ce qui reste et les nuits passées', () => {
    const point = (id: string, nom: string, x: number) => ({ type: 'point', id, nom, x, y: 0, ton: 'neutre', elements: [] });
    const page = montrer('voyage', chemin(['ciel-jour'], { type: 'plan', id: 'voyage/frise', points: [point('depart', 'Weiler', 0), point('ici', '', 0.25), point('nuit/0', '', 0.2), point('arrivee', 'Altdorf', 1)] } as unknown as Element, puce('voyage/reste', 'km', '72')));
    const frise = page.querySelector<HTMLElement>('.gs-frise')!;
    expect(textes(frise, 'b, span')).toEqual(['Weiler', '72 km avant Altdorf', 'Altdorf']);
    expect([frise.getAttribute('style'), frise.querySelector('u')!.getAttribute('style')]).toEqual(['--part:25%', 'left:20%']);
  });

  it.each(['terre', 'mer'])('la poursuite sur %s : qui, à quelle distance, et ce qui l’achève de chaque côté', (voie) => {
    const page = montrer('cascade', { 'fenetre.titre': [ligne('titre', 'Poursuite')], 'fenetre.gestes': [partir], 'fenetre.corps': [jauge(`poursuite/${voie}`, 4, 10, { course: { role: 'Poursuivant', nom: 'Les brigands', issues: ['Rattrapés', 'Semés'] } })] });
    expect([textes(page, 'h1'), textes(page, '.gs-frise.danger > :is(b, span)')]).toEqual([['Les brigands'], ['Rattrapés', 'Distance 4 sur 10', 'Semés']]);
    expect(!!page.querySelector('[data-couche="relief-mer"]')).toBe(voie === 'mer');
    expect(jeux(page)).toEqual([partir.jeu]);
  });

  it('la relâche garde ses deux réponses au port, et le conseil son choix fermé avec sa raison', () => {
    const reponses = [true, false].map((v) => bouton(String(v), v ? 'Accorder' : 'Refuser', { type: 'fenetreChoisir', args: ['relacheATerre', 'accorder', v] }));
    const relache = montrer('relacheATerre', { 'fenetre.titre': [ligne('titre', 'Relâche')], 'fenetre.corps': [ligne('relache/port', 'Erengrad')], 'fenetre.gestes': [choix('accorder', 'Relâche', reponses)] });
    expect([relache.textContent!.includes('Erengrad'), jeux(relache)]).toEqual([true, reponses.map((b) => b.jeu)]);
    const paie = bouton('paie', 'Paie régulière', { type: 'fenetreChoisir', args: ['conseil', 'paie', 'reguliere'] }, false, 'Bourse insuffisante.');
    const conseil = montrer('conseil', { 'fenetre.titre': [ligne('titre', 'Conseil')], 'fenetre.corps': [puce('conseil/solde', 'Solde due', '4 CO')], 'fenetre.gestes': [choix('paie', 'Payer', [paie])] });
    for (const dit of ['Solde due', '4 CO']) expect(conseil.textContent).toContain(dit);
    expect(conseil.innerHTML).toContain('Bourse insuffisante.');
    expect(conseil.querySelector('[data-id="paie"]')!.hasAttribute('data-jeu')).toBe(false);
  });

  it('l’arrivée montre le lieu selon son enceinte, qui l’y attend, et ce que le voyage a donné', () => {
    const suite = bouton('fenetreFermer@recitDeVoyage', 'Continuer', { type: 'fenetreFermer', args: ['recitDeVoyage'] });
    const cours = new Set(['rempart', 'palissade', 'aucune'].map((enceinte) => {
      const page = montrer('recitDeVoyage', { 'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.gestes': [suite], 'fenetre.corps': [
        ligne('recit/route', '30 km'), ligne('recit/duree', 'Voyage de 2 h.'), entite('recit/jour/0', 'Jour 1', [ligne('e', 'Une roue casse')]), entite(`arrivee/${enceinte}`, 'Bourg B', [entite('service/relais', 'Le relais', [])]),
      ] });
      expect([textes(page, 'h1'), textes(page, '.gs-vers > p')]).toEqual([['Bourg B'], ['30 km · Voyage de 2 h.']]);
      for (const dit of ['Le relais', 'Une roue casse']) expect(page.textContent).toContain(dit);
      expect(jeux(page)).toEqual([suite.jeu]);
      return page.querySelector('.gs-gravure')!.innerHTML;
    }));
    expect(cours.size).toBe(3);
  });
});

describe('la nuit', () => {
  it('chaque dormeur a sa vie et son réglage, la maison ses prix, et le groupe se couche', () => {
    const lit = bouton('lit', 'Un lit', { type: 'fenetreChoisir', args: ['repos', 'lit'] }), dormir = bouton('fenetreValider@repos', 'Dormir', { type: 'fenetreValider', args: ['repos'] }), fermer = bouton('fenetreFermer@repos', 'Repartir', { type: 'fenetreFermer', args: ['repos'] });
    const page = montrer('repos', {
      'fenetre.titre': [ligne('titre', 'La nuit')], 'fenetre.gestes': [fermer, dormir],
      'fenetre.corps': [{ type: 'paysage', id: 'scene/paysage', paysage: ['halte-toit'], voie: 'route' }, ligne('repos/qualite/normale', 'Auberge honnête'), puce('repos/offre/lit', 'Un lit', '4/–')],
      'groupe.heros': [entite('heros/hilda', 'Hilda', [{ type: 'portrait', id: 'portrait', combattant: 'hilda' }, jauge('blessures', 8, 14), choix('coucher', 'Coucher', [lit])])],
    });
    expect(textes(page, '.gs-panneau > h2')).toEqual(['Qui dort où', 'Auberge honnête']);
    expect(textes(page, '.gs-dormeurs > li')[0]).toMatch(/Hilda.*8 \/ 14.*Un lit/);
    expect(page.querySelector('.gs-panneau:last-child .gs-ligne')!.textContent).toMatch(/Un lit.*4\/–/s);
    expect(jeuDuClic(page.querySelector('.gs-appel')!)).toEqual(dormir.jeu);
    expect(jeuDuClic(page.querySelector('header .gs-outil')!)).toEqual(fermer.jeu);
  });

  it.each([['à l’auberge', 'halte-toit'], ['au bivouac', 'halte-feu']] as const)('la cadence du trajet se change %s, au pied du panneau de la nuit', (_, halte) => {
    expect(jeux(montrer('repos', chemin([halte])), '.gs-panneau:last-child [role="group"][aria-label="Cadence"]')).toEqual([cadence.jeu]);
  });
});

describe('le bord', () => {
  const poste = (qui: string, id: string, presse: boolean): Bouton => bouton(`poste/${id}`, id, { type: 'affecterLePoste', args: [qui, id] } as unknown as Bouton['jeu'], presse);
  const zones: Zones = { ...chemin(['ciel-jour']), 'fenetre.corps': [
    entite('bord/navire', 'La Marie', []), entite('bord/heros/a', 'Anna', [poste('a', 'barre', true), poste('a', 'vigie', false)]), entite('bord/heros/b', 'Bruno', [poste('b', 'barre', false), poste('b', 'vigie', true)]),
  ] };
  it('chaque membre dit son poste ; celui qu’on ouvre choisit le sien, où se lit qui tient déjà chacun', () => {
    const page = montrer('voyage', zones, { bord: { postes: true, membre: 'bord/heros/b' } });
    expect([...page.querySelectorAll<HTMLElement>('[data-bord-membre]')].map((m) => [m.dataset.bordMembre, m.getAttribute('aria-pressed')])).toEqual([['bord/heros/a', 'false'], ['bord/heros/b', 'true']]);
    const [barre, vigie] = page.querySelectorAll('.gs-panneau:last-child .gs-ligne');
    expect([barre.textContent!.includes('Anna'), vigie.getAttribute('aria-pressed'), jeuDuClic(barre)]).toEqual([true, 'true', { type: 'affecterLePoste', args: ['b', 'barre'] }]);
    expect(page.querySelector('[data-bord="retour"]')).not.toBeNull();
  });
});

describe('la bataille rangée', () => {
  const armee = (cote: string, nom: string, puissance: number) => entite(`armee/${cote}`, nom, [jauge('puissance', puissance, 40)]);
  const engager = bouton('engager', 'Engager', { type: 'engagerLaScene', args: ['s'] } as unknown as Bouton['jeu']);
  const tenir = { ...bouton('postes/a', 'Anna', { type: 'posterALaScene', args: ['s', 'a'] } as unknown as Bouton['jeu'], true), sur: 'a' };
  const zones = (...plus: Element[]): Zones => ({ 'fenetre.titre': [ligne('titre', 'Bataille du gué')], 'fenetre.gestes': [], 'fenetre.corps': [
    ligne('bataille/round', 'Round 2'), armee('allie', 'La milice', 20), armee('ennemi', 'Les orques', 30), entite('scene/pont', 'Tenir le pont', [choix('postes', 'Postes', [tenir]), engager]), ...plus,
  ] });
  it('les deux armées en tête, la Scène réglée à droite, et son engagement', () => {
    const page = montrer('batailleDeMasse', zones());
    expect(textes(page, '.gs-armees')[0]).toMatch(/La milice.*20 \/ 40.*Les orques.*30 \/ 40/);
    expect(textes(page, '.gs-panneau > h2')).toEqual(['Le Round', 'Tenir le pont']);
    expect(jeux(page, '.gs-panneau:last-child')).toEqual([tenir.jeu, engager.jeu]);
  });
  it('l’issue tient seule l’écran, face à face', () => {
    const page = montrer('batailleDeMasse', zones(ligne('bataille/issue', 'Victoire', 'reussite')));
    expect([textes(page, '.gs-panneau > h2'), textes(page, '.gs-face-a-face h3')]).toEqual([['Victoire'], ['La milice', 'Les orques']]);
  });
});

describe('les tables de jeu', () => {
  it('chaque table s’ouvre sur qui peut s’y asseoir et sa mise', () => {
    const jouer = (id: string, refus: string | null): Formulaire => ({ type: 'formulaire', id, ton: 'neutre', libelle: 'Jouer', refus, champs: [{ type: 'fixe', nom: 'heroId', valeur: id }], envoyer: 'Jouer', geste: 'jouerALaTaverne' } as unknown as Formulaire);
    const zones: Zones = { 'fenetre.titre': [ligne('titre', 'Les jeux')], 'fenetre.corps': [entite('taverne/jeu/des', 'Les dés', [jouer('a', 'Sans le sou.'), jouer('b', null)]), entite('taverne/jeu/bras', 'Bras de fer', [jouer('a', null)])], 'groupe.heros': [entite('heros/a', 'Anna', []), entite('heros/b', 'Bruno', [])] };
    const page = montrer('jeuxDeTaverne', zones);
    expect([...page.querySelectorAll<HTMLElement>('[data-table]')].map((t) => [t.dataset.table, t.getAttribute('aria-pressed')])).toEqual([['taverne/jeu/des', 'true'], ['taverne/jeu/bras', 'false']]);
    expect([...page.querySelectorAll('[data-table-joueur]')].map((j) => [j.textContent!.includes('Sans le sou.'), j.getAttribute('aria-pressed')])).toEqual([[true, 'false'], [false, 'true']]);
    expect(textes(montrer('jeuxDeTaverne', zones, { taverne: { table: 'taverne/jeu/bras' } }), '.gs-panneau:last-child > h2')).toEqual(['Bras de fer']);
  });
});
