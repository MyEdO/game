/**
 * L'INVENTAIRE D'UN HÉROS PAR LE PONT (#3328) : hors combat, dans la section des possessions de sa fiche, une
 * possession choisie dit ses gestes (`gestesDeLObjet`) ; chacun se joue par le pont comme Godot le joue et change la partie : une
 * armure ôtée puis portée, une arme lâchée puis reprise en main, un objet rangé dans un sac puis sorti, donné à un
 * autre héros, un consommable sans effet refusé avec sa raison.
 */
import { describe, it, expect } from 'vitest';
import { drainer, ficheDuHeros, sectionDeLaFiche, suiteDe, table, enFocus } from './pont.testkit';
import type { Suite } from './pont';
import type { Bouton, Choix, Entite, Jeu, Puce } from '../../../src/hote/elements';

const { appel } = table();

/** Les possessions de la fiche ouverte, chacune son bouton. */
const possessions = (s: Suite): Bouton[] => sectionDeLaFiche(s.vue, 'possessions') as Bouton[];

/** La possession choisie, en entité. */
const choisie = (s: Suite): Entite | undefined => (s.vue.zones['fiche.objet'] as Entite[])[0];

/** Le geste `id` de la possession choisie. */
const geste = (s: Suite, id: string): Bouton | Choix => {
  const g = choisie(s)?.elements.find((e) => e.id === id);
  if (!g || (g.type !== 'bouton' && g.type !== 'liste')) throw new Error(`aucun geste ${id} : ${JSON.stringify(choisie(s)?.elements.map((e) => e.id))}`);
  return g;
};

/** La possession `libelle` choisie par son bouton. */
const choisir = (s: Suite, libelle: string): Suite => {
  const b = possessions(s).find((p) => p.libelle === libelle);
  if (!b) throw new Error(`aucune possession ${libelle} : ${possessions(s).map((p) => p.libelle).join(', ')}`);
  return suiteDe(appel('fiche', b.jeu));
};

/** Un geste joué par le pont, ses jetons rejoués. */
const jouer = (jeu: Jeu): Suite => drainer(appel, appel('jouer', jeu)).suite;

/** L'entité `id` de la page des possessions de la fiche ouverte (`page` de sa section, que le kit lit). */
const dansLaPage = (s: Suite, id: string): Entite | undefined =>
  s.vue.zones['fiche.sections'].find((e) => e.id === 'section/possessions')?.page?.elements.find((e): e is Entite => e.type === 'entite' && e.id === id);

describe('l’inventaire d’un héros par le pont', () => {
  it('la page des possessions dit l’armure portée par localisation et par couche, hors de « Porté », le reste porté accordé ; une pièce ouvre son objet', () => {
    let { suite: s } = drainer(appel, appel('demarrer', { scenario: 'porte-close', graine: 7 }));
    while (s.vue.projection.fenetre) s = jouer(enFocus(s.vue)!.jeu);
    s = suiteDe(appel('fiche', ficheDuHeros(s.vue, 'Apothicaire').jeu));
    const armure = dansLaPage(s, 'armure')!;
    const rangees = armure.elements as Entite[];
    expect(rangees.map((r) => [r.id, r.nom]), 'une rangée par localisation, la cape à part').toEqual([
      ['localisation/tete', 'Tête'], ['localisation/brasG', 'Bras gauche'], ['localisation/brasD', 'Bras droit'], ['localisation/corps', 'Corps'],
      ['localisation/jambeG', 'Jambe gauche'], ['localisation/jambeD', 'Jambe droite'], ['cape', 'Cape'],
    ]);
    const corps = (s2: Suite) => ((dansLaPage(s2, 'armure')!.elements as Entite[]).find((r) => r.id === 'localisation/corps')!.elements as Puce[]);
    expect(corps(s).map((p) => [p.id, p.libelle, p.valeur, p.ton]), 'au Corps, la pièce de chaque couche, puis ses PA').toEqual([
      ['couche/souple', 'Souple', 'Justaucorps de cuir', 'neutre'], ['couche/flexible', 'Flexible', null, 'neutre'], ['couche/rigide', 'Rigide', null, 'neutre'], ['pa', 'PA', '1'],
    ].map(([id, libelle, valeur, ton = 'neutre']) => [id, libelle, valeur, ton]));
    expect(dansLaPage(s, 'porte')!.elements.map((b) => (b as Bouton).libelle), 'l’armure portée sort de « Porté »').not.toContain('Justaucorps de cuir');
    expect(dansLaPage(s, 'porte')!.elements.map((b) => [(b as Bouton).libelle, ((b as Bouton).page?.elements.find((e) => e.id === 'ou') as Puce | undefined)?.libelle]),
      'ce qui est porté le dit accordé à son nom (`accord` de son objet)').toEqual([['Vêtements', 'Portés'], ['Dague', 'En main']]);
    s = suiteDe(appel('fiche', corps(s)[0].jeu!));
    expect([choisie(s)?.nom, corps(s)[0].ton], 'la pièce pressée ouvre son objet, cernée').toEqual(['Justaucorps de cuir', 'reussite']);
    expect(geste(s, 'porter').libelle, 'portée, la pièce s’ôte').toBe('Ôter');
    appel('quitter');
  });

  it('hors combat, chaque geste d’une possession se joue et change la partie', () => {
    let { suite: s } = drainer(appel, appel('demarrer', { scenario: 'porte-close', graine: 7 }));
    while (s.vue.projection.fenetre) s = jouer(enFocus(s.vue)!.jeu);
    const rosa = ficheDuHeros(s.vue, 'Apothicaire');
    s = suiteDe(appel('fiche', rosa.jeu));

    s = choisir(s, 'Justaucorps de cuir');
    expect(choisie(s)?.ton, 'une armure portée se dit au ton d’une équipée').toBe('reussite');
    expect(geste(s, 'porter'), 'portée, son geste l’ôte').toMatchObject({ libelle: 'Ôter', presse: false, refus: null });
    s = jouer((geste(s, 'porter') as Bouton).jeu);
    expect([choisie(s)?.ton, geste(s, 'porter').libelle], 'ôtée par son geste, la possession reste choisie, son geste la porte').toEqual(['neutre', 'Porter']);
    expect(possessions(s).find((p) => p.presse)?.libelle).toBe('Justaucorps de cuir');
    s = jouer((geste(s, 'porter') as Bouton).jeu);
    expect(choisie(s)?.ton, 'portée de nouveau').toBe('reussite');

    s = choisir(s, 'Dague');
    expect([geste(s, 'main'), geste(s, 'secondaire')].map((g) => [g.libelle, (g as Bouton).presse, g.refus]), 'une arme tenue en main principale')
      .toEqual([['Main principale', true, null], ['Main secondaire', false, null]]);
    s = jouer((geste(s, 'main') as Bouton).jeu);
    expect([(geste(s, 'main') as Bouton).presse, choisie(s)?.ton], 'lâchée par son geste pressé').toEqual([false, 'neutre']);
    s = jouer((geste(s, 'main') as Bouton).jeu);
    expect((geste(s, 'main') as Bouton).presse, 'reprise en main').toBe(true);

    s = choisir(s, 'Potion de guérison');
    expect(geste(s, 'utiliser').refus, 'sans effet sur son héros indemne, le consommable se refuse et dit pourquoi')
      .toBe('Apothicaire n’a aucune Blessure à regagner ni aucune Aide Médicale à recevoir. Potion de guérison ne lui apporterait rien : l’objet est gardé.');

    s = choisir(s, 'Pilon et Mortier');
    const ranger = geste(s, 'ranger') as Choix;
    expect(ranger.valeurs.map((v) => v.libelle), 'un objet en vrac se range dans un contenant de son héros où il tient').toContain('Besace');
    s = jouer(ranger.valeurs.find((v) => v.libelle === 'Besace')!.jeu);
    expect(choisie(s)?.elements.find((e) => e.id === 'contenant'), 'rangé, il dit son contenant').toMatchObject({ type: 'puce', libelle: 'Dans : Besace' });
    expect(choisie(s)?.elements.some((e) => e.id === 'ranger'), 'rangé, il ne se range plus').toBe(false);
    s = jouer((geste(s, 'sortir') as Bouton).jeu);
    expect(choisie(s)?.elements.some((e) => e.id === 'contenant'), 'sorti par son geste, il est en vrac').toBe(false);

    const donner = geste(s, 'donner') as Choix;
    expect(donner.valeurs.map((v) => v.libelle), 'il se donne à chaque autre héros du groupe').not.toContain('Apothicaire');
    s = jouer(donner.valeurs.find((v) => v.libelle === 'Soldat')!.jeu);
    expect(possessions(s).map((p) => p.libelle), 'donné, il quitte la fiche de son héros').not.toContain('Pilon et Mortier');
    expect(possessions(s).filter((p) => p.presse).map((p) => p.libelle), 'son voisin de sac est choisi à sa place (MyEdO/game#7875)').toEqual(['Potion de guérison']);
    s = suiteDe(appel('fiche', ficheDuHeros(s.vue, 'Soldat').jeu));
    expect(possessions(s).map((p) => p.libelle), 'il rejoint celle de l’autre héros').toContain('Pilon et Mortier');
  });
});
