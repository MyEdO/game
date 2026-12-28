// @vitest-environment jsdom
// MyEdO/game#5805, MyEdO/game#5814, MyEdO/game#6554
import { beforeEach, describe, expect, it } from 'vitest';
import { caseACocher, installerLesListesAChoisir, listeAChoisir, type Branche } from './saisies';

/** Un arbre à deux niveaux de groupes, et une entrée à la racine. */
const ARBRE: Branche = {
  groupes: [
    { nom: 'Armes', groupes: [{ nom: 'Arcs', entrees: [{ cle: 'arc-long', nom: 'Arc long' }, { cle: 'arc-court', nom: 'Arc court', precision: 'Elfique' }] }, { nom: 'Lames', entrees: [{ cle: 'epee', nom: 'Épée' }] }] },
    { nom: 'Objets', entrees: [{ cle: 'corde', nom: 'Corde' }] },
  ],
  entrees: [{ cle: 'rien', nom: 'Rien' }],
};

/** Les choix que la page reçoit, par le clic sur un bouton à sa clé. */
let choix: string[] = [];
/** La page : la liste d'arbre `arbre`, choisie `la`, dans un hôte qui écoute les clics comme une page. */
function monter(la = '', { arbre = ARBRE, ...o }: { libre?: boolean; arbre?: Branche } = {}): HTMLElement {
  document.body.innerHTML = `<main>${listeAChoisir(arbre, la, 'data-a="objet"', { libelle: 'Objet', coche: { trace: '<path/>' }, ...o })}</main><button id="ailleurs">ailleurs</button>`;
  choix = [];
  document.querySelector('main')!.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('button[data-a]');
    if (b) choix.push(b.dataset.k!);
  });
  return document.querySelector<HTMLElement>('.liste-a-choisir')!;
}
const champ = () => document.querySelector<HTMLInputElement>('[data-filtre]')!;
const deroulant = () => document.querySelector<HTMLElement>('.deroulant')!;
const colonnes = () => [...deroulant().querySelectorAll('.colonne')].map((c) => [...c.querySelectorAll('.ligne-groupe > span, .entree .n')].map((l) => (l.querySelector(':scope > span') ?? l).textContent));
const touche = (key: string) => champ().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
const taper = (texte: string) => {
  champ().value = texte;
  champ().dispatchEvent(new Event('input', { bubbles: true }));
};
const survolerALaSouris = () => document.body.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
const survoler = (el: Element) => {
  el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
};

beforeEach(() => installerLesListesAChoisir({ fiche: (liste, cle) => `<b class="fiche-${liste.dataset.attrs === 'data-a="objet"' ? 'objet' : 'autre'}">${cle}</b>` }));

describe('la liste à choisir', () => {
  it('se replie sous son champ, qui porte le nom de la choisie, et se déroule au clic en colonnes ouvertes sur elle', () => {
    monter('epee');
    expect([champ().value, deroulant().hidden]).toEqual(['Épée', true]);
    champ().click();
    expect(deroulant().hidden).toBe(false);
    expect(colonnes()).toEqual([['Armes', 'Objets', 'Rien'], ['Arcs', 'Lames'], ['Épée']]);
    expect(deroulant().querySelector('.entree[aria-selected="true"] .coche')).not.toBeNull();
    document.getElementById('ailleurs')!.click();
    expect(deroulant().hidden).toBe(true);
  });

  it('le survol d’un groupe ouvre sa colonne ; celui d’une entrée montre sa fiche, rendue par l’hôte', () => {
    monter();
    champ().click();
    expect([colonnes(), deroulant().querySelector('.fiche-de-liste')!.textContent]).toEqual([[['Armes', 'Objets', 'Rien']], 'Survolez une entrée pour lire sa fiche.']);
    survoler(deroulant().querySelector('.ligne-groupe')!);
    survoler(deroulant().querySelectorAll('.colonne')[1].querySelector('.ligne-groupe')!);
    expect(colonnes()).toEqual([['Armes', 'Objets', 'Rien'], ['Arcs', 'Lames'], ['Arc long', 'Arc court']]);
    survoler(deroulant().querySelector('.entree[data-k="arc-court"]')!);
    expect(deroulant().querySelector('.fiche-de-liste .fiche-objet')!.textContent).toBe('arc-court');
  });

  it('le doigt ne survole pas : la liste défilée garde sa place jusqu’au choix (MyEdO/game#7796)', () => {
    monter();
    const pointeur = (pointerType: string) => document.body.dispatchEvent(Object.assign(new Event('pointerover', { bubbles: true }), { pointerType }));
    taper('arc');
    const colonne = deroulant().querySelector('.colonne')!;
    pointeur('touch');
    survoler(deroulant().querySelectorAll('.entree')[1]);
    expect(deroulant().querySelector('.colonne')).toBe(colonne);
    pointeur('mouse');
    survoler(deroulant().querySelectorAll('.entree')[1]);
    expect(deroulant().querySelector('.colonne')).not.toBe(colonne);
  });

  it('la frappe filtre à plat, chaque mot sans accents, sous les en-têtes des groupes', () => {
    monter();
    taper('ARMES  epe');
    expect(colonnes()).toEqual([['Épée']]);
    expect([...deroulant().querySelectorAll('.en-tete')].map((e) => e.textContent)).toEqual(['Armes › Lames']);
    taper('arc');
    expect(colonnes()).toEqual([['Arc long', 'Arc court']]);
    expect([...deroulant().querySelectorAll('.en-tete')].map((e) => e.textContent)).toEqual(['Armes › Arcs']);
    taper('elfique');
    expect(colonnes()).toEqual([['Arc court']]);
    taper('arc de l’elfique');
    expect(colonnes(), 'les mots de liaison ne comptent pas').toEqual([['Arc court']]);
    taper('licorne');
    expect(deroulant().querySelector('.aucun')!.textContent).toBe('Aucun résultat');
  });

  it('un mot au féminin ou au pluriel trouve l’entrée ; sans entrée qui les porte tous, les plus proches se montrent et se disent', () => {
    monter('', { arbre: { entrees: [{ cle: 'sorcier', nom: 'Sorcier' }, { cle: 'pyromancien', nom: 'Pyromancien', precision: 'Sorcier, Feu' }, { cle: 'soldat', nom: 'Soldat' }] } });
    const dit = () => deroulant().querySelector('.aucun')?.textContent;
    taper('sorcières');
    expect([colonnes(), dit()]).toEqual([[['Sorcier', 'Pyromancien']], undefined]);
    taper('sorcière du feu');
    expect([colonnes(), dit()]).toEqual([[['Pyromancien']], undefined]);
    taper('sorcière volante');
    expect([colonnes(), dit()]).toEqual([[['Sorcier', 'Pyromancien']], 'Rien de tel. Au plus près :']);
  });

  it('la frappe range les plus proches d’abord : le nom qui commence par la saisie, celui qui la contient, le reste ; les groupes par leur meilleure entrée, à égalité l’ordre de l’arbre', () => {
    monter('', { arbre: { groupes: [
      { nom: 'Lointains', entrees: [{ cle: 'reste', nom: 'Veilleur', precision: 'Garde' }, { cle: 'contient', nom: 'Jeune gardé' }, { cle: 'contient-2', nom: 'Vieux garde' }] },
      { nom: 'Proches', groupes: [{ nom: 'Nord', entrees: [{ cle: 'nord', nom: 'Avant-garde' }] }, { nom: 'Sud', entrees: [{ cle: 'sergent', nom: 'Sergent de la garde' }, { cle: 'garde', nom: 'Garde du sud' }] }] },
    ] } });
    taper('garde');
    expect(colonnes()).toEqual([['Garde du sud', 'Sergent de la garde', 'Avant-garde', 'Jeune gardé', 'Vieux garde', 'Veilleur']]);
    expect([...deroulant().querySelectorAll('.en-tete')].map((e) => e.textContent)).toEqual(['Proches › Sud', 'Proches › Nord', 'Lointains']);
    touche('Enter');
    expect(choix).toEqual(['garde']);
  });

  it('le nom que la saisie dit en entier passe devant celui qu’elle ne fait que commencer', () => {
    monter('', { arbre: { groupes: [
      { nom: 'Trolls', entrees: [{ cle: 'troll', nom: 'Sorcière Troll' }] },
      { nom: 'Chaos', entrees: [{ cle: 'chaos', nom: 'Sorcier du Chaos' }] },
      { nom: 'Lettrés', entrees: [{ cle: 'sorcier', nom: 'Sorcier' }] },
    ] } });
    taper('sorcier');
    expect(colonnes()).toEqual([['Sorcier', 'Sorcier du Chaos', 'Sorcière Troll']]);
  });

  it('le plafond des résultats se prend après le classement', () => {
    const lointains = Array.from({ length: 700 }, (_, i) => ({ cle: `l${i}`, nom: `Vieux garde ${i}` }));
    monter('', { arbre: { groupes: [{ nom: 'Un', entrees: [...lointains, { cle: 'proche', nom: 'Garde' }] }] } });
    taper('garde');
    expect(colonnes()[0][0]).toBe('Garde');
  });

  it('une liste dont rien n’a de fiche n’en garde pas la place, et se choisit au premier toucher', () => {
    installerLesListesAChoisir({ fiche: () => '' });
    monter();
    taper('arc');
    expect(deroulant().querySelector('.fiche-de-liste')).toBeNull();
    const survol = new MouseEvent('pointerover', { bubbles: true });
    Object.defineProperty(survol, 'pointerType', { value: 'touch' });
    const ligne = deroulant().querySelectorAll<HTMLElement>('.entree')[1];
    ligne.dispatchEvent(survol);
    ligne.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(choix).toEqual(['arc-court']);
  });

  it('au doigt : le premier toucher montre la fiche, le second ou « Choisir » choisit', () => {
    monter();
    const toucher = (el: Element) => {
      const survol = new MouseEvent('pointerover', { bubbles: true });
      Object.defineProperty(survol, 'pointerType', { value: 'touch' });
      el.dispatchEvent(survol);
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    };
    taper('arc');
    const ligne = () => deroulant().querySelectorAll('.entree')[1];
    const cle = (ligne() as HTMLElement).dataset.k!;
    toucher(ligne());
    expect([deroulant().hidden, deroulant().querySelector('.fiche-de-liste')!.textContent]).toEqual([false, `${cle}Choisir`]);
    toucher(deroulant().querySelector('.prendre')!);
    expect(deroulant().hidden).toBe(true);
    taper('arc');
    toucher(ligne());
    toucher(ligne());
    expect(deroulant().hidden).toBe(true);
    survolerALaSouris();
  });

  it('une ligne venue sous la souris immobile pendant la frappe n’est pas tenue', () => {
    monter();
    taper('arc');
    const tenue = () => deroulant().querySelector('.tenue')?.textContent;
    const avant = tenue();
    deroulant().querySelectorAll('.entree')[1].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(tenue()).toBe(avant);
    survoler(deroulant().querySelectorAll('.entree')[1]);
    expect(tenue()).not.toBe(avant);
  });

  it('au clavier : ↓ déroule et parcourt, → entre dans un groupe, ← remonte, Entrée choisit, Échap replie', () => {
    monter();
    touche('ArrowDown');
    expect(deroulant().hidden).toBe(false);
    touche('ArrowDown');
    touche('ArrowRight');
    expect(deroulant().querySelector('.tenue')!.textContent).toBe('Arcs');
    touche('ArrowRight');
    touche('ArrowDown');
    expect(deroulant().querySelector('.tenue .n')!.textContent).toContain('Arc court');
    expect(deroulant().querySelector('.fiche-de-liste')!.textContent).toBe('arc-court');
    touche('ArrowLeft');
    expect(deroulant().querySelector('.tenue')!.textContent).toBe('Arcs');
    touche('ArrowDown');
    touche('Enter');
    touche('Enter');
    expect([choix, champ().value, deroulant().hidden]).toEqual([['epee'], 'Épée', true]);
    taper('cor');
    touche('Escape');
    expect([deroulant().hidden, champ().value]).toEqual([true, 'Épée']);
  });

  it('le clic sur une entrée la choisit et poursuit vers la page ; le bouton × vide le champ, le chevron montre la liste', () => {
    const liste = monter('corde');
    champ().click();
    deroulant().querySelector<HTMLElement>('.entree[data-k="rien"]')!.click();
    expect([choix, champ().value, liste.dataset.la, deroulant().hidden]).toEqual([['rien'], 'Rien', 'rien', true]);
    liste.querySelector<HTMLElement>('[data-vider]')!.click();
    expect([champ().value, deroulant().hidden]).toEqual(['', false]);
    liste.querySelector<HTMLElement>('[data-voir]')!.click();
    expect(deroulant().hidden).toBe(true);
  });

  it('libre : la saisie hors de la liste se choisit par Entrée, sa clé le texte saisi ; sinon Entrée prend le premier résultat', () => {
    monter('', { libre: true });
    taper('Bâton de pèlerin');
    touche('Enter');
    expect([choix, champ().value]).toEqual([['Bâton de pèlerin'], 'Bâton de pèlerin']);
    monter('', { libre: true });
    taper('epee');
    touche('Enter');
    expect([choix, champ().value], 'le nom d’une entrée la choisit').toEqual([['epee'], 'Épée']);
    monter();
    taper('lames');
    touche('Enter');
    expect(choix).toEqual(['epee']);
  });

  it('une liste plate est un arbre d’un seul niveau', () => {
    document.body.innerHTML = listeAChoisir({ entrees: [{ cle: '1', nom: 'Un' }, { cle: '2', nom: 'Deux' }] }, '2', 'data-a="niveau"', { coche: { trace: '<path/>' } });
    champ().click();
    expect(colonnes()).toEqual([['Un', 'Deux']]);
    expect(deroulant().querySelector('.fiche-de-liste')!.textContent).toBe('2');
  });

  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
  const pose = (panneau: HTMLElement) => (['left', 'top', 'height', 'maxHeight'] as const).map((k) => panneau.style[k]);

  it('déroulée, elle se pose hors de ce qui défile, dans le repère de ce qui la contient, au-dessus de son champ s’il n’y a pas la place dessous ; ce qui défile autour d’elle l’emmène avec son champ, et la replie quand il en sort', () => {
    const liste = monter();
    liste.querySelector<HTMLElement>('.tete')!.getBoundingClientRect = () => rect(300, innerHeight - 68, 172, 24);
    const panneau = deroulant();
    Object.defineProperty(panneau, 'offsetWidth', { value: 270 });
    panneau.getBoundingClientRect = () => rect(100, 50, 540, 200);
    champ().click();
    const haut = Math.min(400, (innerHeight - 68 - 12) / 2);
    expect(pose(panneau).slice(1), 'au-dessus du champ, dans le repère à l’échelle 2 dont le coin est en (100, 50)')
      .toEqual([`${(innerHeight - 68 - 4 - 2 * haut - 50) / 2}px`, `${haut}px`, `${haut}px`]);
    panneau.querySelector('.colonne')!.dispatchEvent(new Event('scroll'));
    expect(panneau.hidden, 'ses colonnes défilent sans la replier').toBe(false);
    document.querySelector('.liste-a-choisir > .tete')!.dispatchEvent(new Event('scroll'));
    expect(panneau.hidden, 'son champ défile sans la replier').toBe(false);
    const autour = document.querySelector<HTMLElement>('main')!;
    const defiler = (haut: number, e: EventTarget = autour) => {
      liste.querySelector<HTMLElement>('.tete')!.getBoundingClientRect = () => rect(300, haut, 172, 24);
      e.dispatchEvent(new Event('scroll'));
      return panneau.hidden ? 'repliée' : panneau.style.top;
    };
    autour.getBoundingClientRect = () => rect(0, 30, 800, innerHeight - 30);
    expect(defiler(60), 'sous son champ remonté à 60').toBe(`${(60 + 24 + 4 - 50) / 2}px`);
    expect(defiler(40, document), 'la page défile aussi').toBe(`${(40 + 24 + 4 - 50) / 2}px`);
    expect(defiler(0), 'son champ sorti de ce qui défile').toBe('repliée');
  });

  it('ouvrir un groupe ou une fiche ne déplace pas la liste déroulée, dessous comme dessus, même quand elle grandit', () => {
    for (const haut of [40, 420, innerHeight - 68]) {
      const liste = monter();
      liste.querySelector<HTMLElement>('.tete')!.getBoundingClientRect = () => rect(500, haut, 300, 24);
      const panneau = deroulant();
      panneau.getBoundingClientRect = () => rect(0, 0, 650 + 270 * panneau.querySelectorAll('.colonne').length, 98 + 150 * panneau.querySelectorAll('.colonne').length);
      champ().click();
      const ouverte = pose(panneau);
      const largeurs = ['--colonne', '--fiche'].map((v) => panneau.style.getPropertyValue(v));
      survoler(panneau.querySelector('.ligne-groupe')!);
      survoler(panneau.querySelectorAll('.colonne')[1].querySelector('.ligne-groupe')!);
      survoler(panneau.querySelector('.entree[data-k="arc-court"]')!);
      expect([colonnes().length, pose(panneau), ['--colonne', '--fiche'].map((v) => panneau.style.getPropertyValue(v))], `champ à ${haut}`).toEqual([3, ouverte, largeurs]);
    }
  });

  it('la case à cocher porte ses attributs sur la case native, cochée ou non, avec son libellé', () => {
    const hote = document.createElement('div');
    hote.innerHTML = caseACocher('Lanceur', 'data-a="lanceur"', { cochee: true, coche: { trace: '<path/>' } }) + caseACocher('Mutant', 'data-a="mutant"', { coche: { trace: '<path/>' } });
    const cases = [...hote.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    expect(cases.map((c) => [c.dataset.a, c.checked])).toEqual([['lanceur', true], ['mutant', false]]);
    expect(cases[0].closest('label')!.textContent).toBe('Lanceur');
  });
});
