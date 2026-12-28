// @vitest-environment jsdom
/** La vue de la page Rencontres, montée par le gabarit de l'atelier dans chacun de ses états, et ses dialogues.
 *  MyEdO/game#7507, MyEdO/game#6553 */
import { afterEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { apparenceDuCombattant } from '../../src/hote/projection';
import { dialogue } from '../kit/dialogues';
import { monterLeGabarit } from '../kit/gabarits';
import { dialogueDesRencontres, rencontresDAtelier, type DialogueDesRencontres, type PageDesRencontres, type RencontreOuverte } from './rencontresDAtelier';

const OUVERTE: RencontreOuverte = {
  nom: 'Embuscade <du> pont', terrain: 'Pont en forêt', offre: { entrees: [{ cle: 'profil|gobelin', nom: 'Gobelin' }] }, essais: 20, journaux: 0,
  cadence: { tenue: 'manuel', offres: [['manuel', 'Manuel'], ['rapide', 'Rapide']], aide: 'Chaque jet attend.' },
  camps: [
    { camp: 'allie', titre: 'Alliés', valeur: '4 380', main: 'joueur', lignes: [{ id: 'a1', nom: 'Greta Holz', sousTitre: 'Agitatrice', nombre: 1 }] },
    { camp: 'ennemi', titre: 'Adversaires', valeur: '5 890', main: 'ordinateur', lignes: [{ id: 'e1', nom: 'Otto le Borgne', sousTitre: 'Hors-la-loi', nombre: 1 }, { id: 'e2', nom: 'Gobelin', sousTitre: 'Bestiaire', nombre: 5 }] },
  ],
};
const LISTE = [
  { nom: 'Embuscade <du> pont', adversaires: 6, allies: 2, terrain: 'Pont en forêt', ouverte: true },
  { nom: 'La cave de Vogt', adversaires: 1, allies: 0, terrain: 'Égouts', ouverte: false },
  { nom: 'Escorte', adversaires: 0, allies: 1, terrain: 'Route', ouverte: false },
  { nom: 'Vide', adversaires: 0, allies: 0, terrain: 'Terrain vide', ouverte: false },
];
function monter(v: PageDesRencontres): HTMLElement {
  document.body.innerHTML = monterLeGabarit('atelier', { titre: 'Atelier', lieux: [], ...rencontresDAtelier(v) }, { icone: () => ({ trace: '' }) });
  return document.body;
}
const zone = (nom: string) => document.querySelector<HTMLElement>(`[data-zone-posee="${nom}"]`)!;
const gestes = (el: ParentNode) => [...el.querySelectorAll<HTMLElement>('[data-a]')].map((x) => x.dataset.a);
const montre = () => document.querySelector<HTMLElement>('[data-montre]')!.dataset.montre;
afterEach(() => { document.body.innerHTML = ''; });

describe('la liste', () => {
  it('vide, dit par où commencer ; la droite invite à ouvrir', () => {
    monter({ liste: [] });
    expect(montre()).toBe('atelier-gauche/corps');
    expect(zone('atelier-gauche/corps').textContent).toMatch(/^Mes rencontres \(0\)NouvelleAucune rencontre\. Commencez par « Nouvelle »/);
    expect(gestes(document)).toEqual(['nouvelleRencontre']);
  });

  it('une ligne par rencontre, ses camps et son terrain, l’ouverte marquée', () => {
    monter({ liste: LISTE, ouverte: OUVERTE });
    const lignes = [...zone('atelier-gauche/corps').querySelectorAll<HTMLElement>('[data-a="voirLaRencontre"]')];
    expect(lignes.map((l) => [l.dataset.k, l.querySelector('.precision')!.textContent, l.classList.contains('choisie'), l.getAttribute('aria-current')])).toEqual([
      ['Embuscade <du> pont', '6 adversaires, 2 alliés · Pont en forêt', true, 'true'], ['La cave de Vogt', '1 adversaire · Égouts', false, null],
      ['Escorte', '1 allié · Route', false, null], ['Vide', '0 adversaire · Terrain vide', false, null],
    ]);
  });
});

describe('la rencontre ouverte', () => {
  it('ses gestes en tête, son nom à la place du titre, son terrain, ses deux camps et leurs lignes', () => {
    monter({ liste: LISTE, ouverte: OUVERTE });
    expect(montre()).toBe('atelier-droite/corps');
    expect(gestes(zone('atelier-droite/gestes'))).toEqual(['quitterLaRencontre', 'exporterLaRencontre', 'supprimerLaRencontre']);
    expect(gestes(zone('atelier-droite/pied'))).toEqual(['jouerLaRencontre']);
    const corps = zone('atelier-droite/corps');
    expect(corps.querySelector<HTMLInputElement>('.en-titre > input')!.value).toBe('Embuscade <du> pont');
    const lieu = corps.querySelector<HTMLElement>('[data-a="changerDeTerrain"]')!.closest<HTMLElement>('.ligne-de-liste')!;
    expect([lieu.querySelector('b')!.textContent, ...gestes(lieu)]).toEqual(['Pont en forêt', 'changerDeTerrain', 'placerSurLePlateau']);
    const [allies, adversaires] = [...corps.querySelectorAll<HTMLElement>('[data-camp]')];
    expect(adversaires.querySelector('.tete-du-camp')!.textContent).toBe('Adversairesvaleur 5 890');
    expect([...adversaires.querySelectorAll('.ligne-de-liste')].map((l) => l.textContent)).toEqual(['Otto le BorgneHors-la-loi1', 'GobelinBestiaire5']);
    expect([...adversaires.querySelectorAll<HTMLElement>('[data-a="moinsDUn"], [data-a="plusDUn"]')].map((b) => [b.dataset.a, b.dataset.id])).toEqual([['moinsDUn', 'e1'], ['plusDUn', 'e1'], ['moinsDUn', 'e2'], ['plusDUn', 'e2']]);
    expect([adversaires, allies].map((c) => /data-sorte="(\w+)"/.exec(c.querySelector<HTMLElement>('.liste-a-choisir')!.dataset.attrs!)![1])).toEqual(['ennemi', 'allie']);
    expect([gestes(adversaires).includes('tirerUneBande'), gestes(allies).includes('tirerUneBande')]).toEqual([true, false]);
  });

  it('chaque camp dit qui le dirige, et le pied ce que « Jouer » va faire', () => {
    const dit = (allie: 'joueur' | 'ordinateur', ennemi: 'joueur' | 'ordinateur') => {
      monter({ liste: LISTE, ouverte: { ...OUVERTE, camps: OUVERTE.camps.map((c) => ({ ...c, main: c.camp === 'allie' ? allie : ennemi })) } });
      return [
        ...['allie', 'ennemi'].map((c) => document.querySelector<HTMLElement>(`[data-a="quiDirige"][data-sorte="${c}"][aria-pressed="true"]`)!.dataset.k),
        zone('atelier-droite/pied').querySelector('.glose')!.textContent, zone('atelier-droite/pied').querySelector('button')!.textContent,
      ];
    };
    expect([dit('joueur', 'ordinateur'), dit('joueur', 'joueur'), dit('ordinateur', 'joueur'), dit('ordinateur', 'ordinateur')]).toEqual([
      ['joueur', 'ordinateur', 'Vous dirigez les alliés, l’ordinateur les adversaires. Chaque jet attend votre geste.', 'Jouer le combat'],
      ['joueur', 'joueur', 'Vous dirigez les deux camps. Chaque jet attend votre geste.', 'Jouer le combat'],
      ['ordinateur', 'joueur', 'Vous dirigez les adversaires, l’ordinateur les alliés. Chaque jet attend votre geste.', 'Jouer le combat'],
      ['ordinateur', 'ordinateur', 'L’ordinateur dirige les deux camps, vous regardez.', 'Regarder le combat'],
    ]);
  });

  it('la cadence se choisit avant de lancer, dit ce qu’elle fait, et ferme avec sa raison celle qui ne vaut pas', () => {
    const refus = 'L’ordinateur dirige les alliés.';
    monter({ liste: LISTE, ouverte: { ...OUVERTE, cadence: { tenue: 'rapide', offres: [['manuel', 'Manuel', refus], ['rapide', 'Rapide']], aide: 'Les jets vont seuls.' } } });
    const [manuel, rapide] = document.querySelectorAll<HTMLButtonElement>('[data-a="cadenceDuCombat"]');
    expect([manuel.disabled, manuel.dataset.bulle, rapide.getAttribute('aria-pressed')]).toEqual([true, refus, 'true']);
    expect(rapide.closest('.bloc')!.textContent).toBe('CadenceManuelRapideLes jets vont seuls.');
    expect(zone('atelier-droite/pied').textContent).toContain('Les jets se lancent seuls.');
  });

  it('le portrait d’une ligne montre son personnage, à la teinte de son camp ; une fiche fautive n’en a pas', () => {
    const figure = { ...apparenceDuCombattant(combattantDeTest()), camp: 'ennemi' as const };
    monter({ liste: LISTE, ouverte: { ...OUVERTE, camps: OUVERTE.camps.map((c) => (c.camp === 'ennemi' ? { ...c, lignes: c.lignes.map((l, i) => (i ? l : { ...l, figure })) } : c)) } });
    expect([...document.querySelectorAll('[data-camp] .ligne-de-liste')].map((l) => l.querySelector('.portrait.ennemi svg') !== null)).toEqual([false, true, false]);
  });

  it('un camp vide ferme « Jouer », la raison au survol et au pied, et n’offre pas d’essai ; personne ferme « Placer les pions »', () => {
    const refus = 'Ajoutez un allié pour jouer.';
    monter({ liste: LISTE, ouverte: { ...OUVERTE, refus } });
    const jouer = document.querySelector<HTMLButtonElement>('[data-a="jouerLaRencontre"]')!;
    expect([jouer.disabled, jouer.dataset.bulle, zone('atelier-droite/pied').querySelector('.glose')!.textContent]).toEqual([true, refus, refus]);
    expect(document.querySelector('[data-a="mesurerLaRencontre"]')).toBeNull();
    const placer = () => document.querySelector<HTMLButtonElement>('[data-a="placerSurLePlateau"]')!;
    expect(placer().disabled).toBe(false);
    monter({ liste: LISTE, ouverte: { ...OUVERTE, refus, camps: OUVERTE.camps.map((c) => ({ ...c, lignes: [] })) } });
    expect([placer().disabled, placer().dataset.bulle]).toEqual([true, 'Ajoutez d’abord un personnage.']);
  });

  it('le tirage dit offre de tirer à nouveau, à côté', () => {
    const camp = () => document.querySelector<HTMLElement>('[data-camp="ennemi"]')!;
    monter({ liste: LISTE, ouverte: OUVERTE });
    expect(gestes(camp())).not.toContain('tirerANouveau');
    monter({ liste: LISTE, ouverte: { ...OUVERTE, tirage: 'Tirés : Gobelin ×5' } });
    expect(gestes(camp())).toContain('tirerANouveau');
    expect(camp().textContent).toContain('Tirés : Gobelin ×5');
  });

  it('la mesure : à jouer, en cours, lue ; le bilan du dernier combat', () => {
    const lire = (plus: Partial<RencontreOuverte>) => {
      monter({ liste: LISTE, ouverte: { ...OUVERTE, ...plus } });
      const etat = document.querySelector<HTMLElement>('[role="status"]')!;
      return [etat.querySelector('.n > span')!.textContent, etat.querySelector('.precision')!.textContent, ...gestes(etat)];
    };
    const lecture = { libelle: 'Difficile', phrase: 'Sur 6 combats, vos alliés en gagnent 2.' };
    expect(lire({})[2]).toBe('mesurerLaRencontre');
    expect(lire({ mesure: { enCours: true, joues: 0 } })).toEqual(['Combat 1 sur 20', 'L’ordinateur joue les deux camps.', 'arreterLaMesure']);
    expect(lire({ mesure: { enCours: true, joues: 6, lecture } })).toEqual(['Combat 7 sur 20 · Difficile', lecture.phrase, 'arreterLaMesure']);
    expect(lire({ mesure: { enCours: false, joues: 6, lecture } })).toEqual(['Difficile', lecture.phrase, 'mesurerLaRencontre']);
    lire({ bilan: { issue: 'Le camp allié l’emporte', camps: [{ titre: 'Alliés debout', survivants: [{ nom: 'Greta <Holz>', etat: '9/12 Blessures, À Terre' }] }, { titre: 'Adversaires debout', survivants: [] }] } });
    const bilan = document.querySelector('.bilan')!;
    expect([bilan.querySelector('.issue')!.textContent, [...bilan.querySelectorAll('.rub, .rubrique')].map((x) => x.textContent), [...bilan.querySelectorAll('.ligne-de-liste')].map((l) => [...l.querySelectorAll('.n > *')].map((x) => x.textContent))])
      .toEqual(['Le camp allié l’emporte', ['Dernier combat', 'Alliés debout (1)', 'Adversaires debout (0)'], [['Greta <Holz>', '9/12 Blessures, À Terre']]]);
  });

  it('le récit des combats se lit dès qu’un combat en garde un', () => {
    const offerts = (journaux: number) => {
      monter({ liste: LISTE, ouverte: { ...OUVERTE, journaux } });
      const ligne = document.querySelector<HTMLElement>('[data-a="lireLesCombats"]')?.closest('.ligne-de-liste');
      return ligne && [ligne.querySelector('.n > span')!.textContent, ...gestes(ligne)];
    };
    expect([offerts(0), offerts(1), offerts(20)]).toEqual([
      undefined, ['Le récit du combat', 'lireLesCombats'], ['Le récit des 20 combats', 'lireLesCombats'],
    ]);
  });
});

describe('les dialogues', () => {
  const ouvrir = (d: DialogueDesRencontres) => { document.body.innerHTML = dialogue(dialogueDesRencontres(d)); return document.querySelector<HTMLElement>('.dialogue')!; };

  it('le tirage dit la valeur visée et d’où elle vient', () => {
    const d: DialogueDesRencontres = { sorte: 'tirage', lieux: { entrees: [{ cle: 'foret', nom: 'Forêt' }] }, lieu: 'foret', dangers: [['facile', 'Facile'], ['mortelle', 'Mortelle']], danger: 'mortelle', part: '150 %', vise: '6 570' };
    expect(ouvrir({ ...d, allies: '4 380' }).querySelector('.corps')!.textContent).toContain('Valeur visée : 6 570, soit 150 % de ce que valent vos alliés (4 380).');
    const neuf = ouvrir(d);
    expect(neuf.textContent).toContain('soit 150 % de ce que valent quatre personnages joueurs neufs. Ajoutez d’abord vos alliés');
    expect(neuf.querySelector('[aria-pressed="true"]')!.textContent).toBe('Mortelle');
    expect(neuf.querySelector<HTMLInputElement>('[data-filtre]')!.value).toBe('Forêt');
  });

  it('« Ajouter à une rencontre » demande un nom à la neuve seule, et dit son refus', () => {
    const d = { sorte: 'dans', qui: ['Bella'], rencontres: ['Pont'], vers: 'Pont', nom: 'Rencontre 1', camps: [['ennemi', 'Adversaires'], ['allie', 'Alliés']], camp: 'allie', nombre: 1, nombreMax: 30 } as const;
    expect(gestes(ouvrir(d))).toEqual(['fermerDialogue', 'campDansLaRencontre', 'campDansLaRencontre', 'nombreDansLaRencontre', 'fermerDialogue', 'poserDansLaRencontre']);
    const neuve = ouvrir({ ...d, vers: '', refus: 'Une rencontre porte un nom.' });
    expect(neuve.querySelector<HTMLInputElement>('[data-a="nomDeLaNeuve"]')!.value).toBe('Rencontre 1');
    expect(neuve.querySelector('.glose.avertissement')!.textContent).toBe('Une rencontre porte un nom.');
  });

  it('le journal d’un combat se lit, ses dés sous chaque coup ; il s’exporte seul ou avec les autres', () => {
    const lu = {
      issue: 'Le camp allié l’emporte', fin: [{ titre: 'Alliés', combattants: ['Greta <Holz> : 9/12 Blessures'] }],
      lignes: [{ texte: '— Round 2 —', details: [], round: true }, { texte: 'Greta <Holz> touche Otto.', details: ['Corps à corps : 12 pour 45'], round: false }],
    };
    const seul = ouvrir({ sorte: 'journaux', rang: 0, combats: ['Combat joué : Le camp allié l’emporte'], lu });
    expect([...seul.querySelector('.journal-lu')!.children].map((x) => x.textContent))
      .toEqual(['Le camp allié l’emporte', '— Round 2 —', 'Greta <Holz> touche Otto.', 'Corps à corps : 12 pour 45', 'Alliés à la fin', 'Greta <Holz> : 9/12 Blessures']);
    expect([...seul.querySelectorAll<HTMLElement>('[data-a="exporterLesJournaux"]')].map((b) => b.dataset.i)).toEqual(['0']);
    const plusieurs = ouvrir({ sorte: 'journaux', rang: 1, combats: ['Combat 1 : gagné', 'Combat 2 : perdu'], lu });
    expect(plusieurs.querySelector<HTMLInputElement>('[data-filtre]')!.value).toBe('Combat 2 : perdu');
    expect([...plusieurs.querySelectorAll<HTMLElement>('[data-a="exporterLesJournaux"]')].map((b) => b.dataset.i)).toEqual([undefined, '1']);
  });

  it('la fiche fait passer en face, la suppression se confirme, la pose mène à la rencontre', () => {
    const passer = ouvrir({ sorte: 'fiche', id: 'e2', nom: 'Gobelin', nombre: 5, camp: 'ennemi', fiche: { fautes: ['illisible'] } }).querySelector<HTMLElement>('[data-a="passerEnFace"]')!;
    expect([passer.textContent, passer.dataset.k, passer.dataset.id]).toEqual(['Passer chez les alliés', 'allie', 'e2']);
    expect(gestes(ouvrir({ sorte: 'supprimer', nom: 'Pont' }))).toEqual(['fermerDialogue', 'fermerDialogue', 'oublierLaRencontre']);
    expect(gestes(ouvrir({ sorte: 'terrain' }))).toEqual(['fermerDialogue', 'terrainVide']);
    expect(ouvrir({ sorte: 'pose', dit: 'Bella est dans « Pont ».', refus: [], nom: 'Pont' }).querySelector<HTMLElement>('[data-a="voirLaRencontre"]')!.dataset.k).toBe('Pont');
  });
});
