/** Graver une rune à l'hôte texte : `lire choix` dit chaque valeur que compose le héros et la raison qui la ferme, la vue la
 *  question d'un choix et ses réponses, la fiche chaque objet, ses runes et ce qui les endort. DPG 33 l.7-49 ; MyEdO/game#7464 */
import { afterEach, expect, it } from 'vitest';
import { fermerLaTable, partie, verbe } from './hote.testkit';

afterEach(fermerLaTable);

it('l’interlude du graveur se compose et se lit au texte seul', () => {
  const p = partie('entre-deux-aventures', verbe('jetLancer', 'cascade'));
  const jouer = (...gestes: ReturnType<typeof verbe>[]) => {
    const r = p.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
    return r.texte;
  };
  const choisir = (axe: string, valeur: unknown) => verbe('fenetreChoisir', 'interlude', axe, valeur, 'snorri');
  const choix = () => p.lire('choix').texte.split('\n  ').join(' ');
  const fiche = () => p.lire('fiche', { id: 'snorri' }).texte.split('\n  ').join(' ');
  const uid = (nom: string) => new RegExp(`(\\S+) ${nom} \\[`).exec(fiche())![1];
  expect(p.lire('vue').texte).toContain('Disculper l’allié (trois Activités du groupe)');
  expect(choix()).toBe('oui = Oui · Le groupe dépense 3 Activités ; gagne une Faveur majeure\nnon = Non');
  expect(fiche()).toContain('Marteau nain [Rune de Tranchant] (dort · Règle de l’Orgueil : Hache naine (Durin (forgeron)) porte les mêmes runes, gravées plus tôt.)');
  expect(fiche()).toContain('Magie des runes (Rune de Pierre)');

  jouer(verbe('jetRegler', 'cascade', 'choix', 'non', 'choixDeFlux-0'), verbe('jetValider', 'cascade'), verbe('jetLancer', 'cascade'), verbe('fenetreFermer', 'cascade'));
  jouer(verbe('acheterLeTalent', 'snorri', { id: 'magie-des-runes', spec: 'rune-de-decoupe' }), choisir('activite', 'graver-une-rune'), choisir('objet', uid('Hache à barbe')));
  expect(choix()).toContain(`snorri · objet ${uid('Hache naine')} = Objet, Hache naine · fermé : Un objet ne tient pas plus de 3 runes, gravures en cours comprises.`);
  expect(choix()).toContain('snorri · ajouterLaQualite rune-maitresse-de-bris = Choisir la rune, Rune maîtresse de Bris · fermé : Rune maîtresse : 1 au plus par objet');
  expect(choix()).toContain('snorri · pratiquer true = Entreprendre · fermé : Choisissez la rune à graver.');

  jouer(choisir('objet', uid('Marteau nain')), choisir('ajouterLaQualite', 'rune-de-decoupe'), choisir('pratiquer', true), choisir('pratiquer', true), verbe('jetLancer', 'activite'));
  const question = jouer(verbe('jetValider', 'activite'));
  expect(question).toContain('Garder la rune sans défaut ? Un défaut caché avancerait la gravure de 5 DR, une seule fois.');
  expect(question).toContain('oui = Oui');
});
