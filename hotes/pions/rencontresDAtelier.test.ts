// @vitest-environment jsdom
/** La vue de la page Rencontres, montée par le gabarit de l'atelier dans chacun de ses états, et ses dialogues.
 *  MyEdO/game#7507, MyEdO/game#6553 */
import { afterEach, describe, expect, it } from 'vitest';
import { dialogue } from '../kit/dialogues';
import { monterLeGabarit } from '../kit/gabarits';
import { dialogueDesRencontres, rencontresDAtelier, type DialogueDesRencontres, type PageDesRencontres, type RencontreOuverte } from './rencontresDAtelier';

const OUVERTE: RencontreOuverte = {
  nom: 'Embuscade <du> pont', terrain: 'Pont en forêt', offre: { entrees: [{ cle: 'profil|gobelin', nom: 'Gobelin' }] }, adversairesALaMain: false, journaux: 0,
  camps: [
    { camp: 'ennemi', titre: 'Adversaires', valeur: '5 890', lignes: [{ id: 'e1', nom: 'Otto le Borgne', sousTitre: 'Hors-la-loi', nombre: 1 }, { id: 'e2', nom: 'Gobelin', sousTitre: 'Bestiaire', nombre: 5 }] },
    { camp: 'allie', titre: 'Alliés', valeur: '4 380', lignes: [{ id: 'a1', nom: 'Greta Holz', sousTitre: 'Agitatrice', nombre: 1 }] },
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
    expect(gestes(zone('atelier-droite/gestes'))).toEqual(['quitterLaRencontre', 'jouerLaRencontre', 'placerSurLePlateau', 'exporterLaRencontre', 'supprimerLaRencontre']);
    const corps = zone('atelier-droite/corps');
    expect(corps.querySelector<HTMLInputElement>('.en-titre > input')!.value).toBe('Embuscade <du> pont');
    expect(corps.textContent).toContain('Terrain : Pont en forêt');
    const [adversaires, allies] = [...corps.querySelectorAll<HTMLElement>('[data-camp]')];
    expect(adversaires.querySelector('.libelle-valeur')!.textContent).toBe('Adversairesvaleur 5 890');
    expect([...adversaires.querySelectorAll('.ligne-de-liste')].map((l) => l.textContent)).toEqual(['Otto le BorgneHors-la-loi1', 'GobelinBestiaire5']);
    expect([...adversaires.querySelectorAll<HTMLElement>('[data-a="moinsDUn"], [data-a="plusDUn"]')].map((b) => [b.dataset.a, b.dataset.id])).toEqual([['moinsDUn', 'e1'], ['plusDUn', 'e1'], ['moinsDUn', 'e2'], ['plusDUn', 'e2']]);
    expect([adversaires, allies].map((c) => /data-sorte="(\w+)"/.exec(c.querySelector<HTMLElement>('.liste-a-choisir')!.dataset.attrs!)![1])).toEqual(['ennemi', 'allie']);
    expect([gestes(adversaires).includes('tirerUneBande'), gestes(allies).includes('tirerUneBande')]).toEqual([true, false]);
  });

  it('un camp vide ferme « Jouer » et « Mesurer », la raison au survol et au pied', () => {
    const refus = 'Ajoutez au moins un personnage aux alliés pour lancer la rencontre.';
    monter({ liste: LISTE, ouverte: { ...OUVERTE, refus } });
    for (const a of ['jouerLaRencontre', 'mesurerLaRencontre']) {
      const b = document.querySelector<HTMLButtonElement>(`[data-a="${a}"]`)!;
      expect([b.disabled, b.dataset.bulle], a).toEqual([true, refus]);
    }
    expect(zone('atelier-droite/pied').textContent).toBe(refus);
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
    expect(lire({ mesure: { enCours: true, joues: 0, combats: 20 } })).toEqual(['Combat 1 sur 20', 'Les deux camps se battent seuls.', 'arreterLaMesure']);
    expect(lire({ mesure: { enCours: true, joues: 6, combats: 20, lecture } })).toEqual(['Combat 7 sur 20 · Difficile', lecture.phrase, 'arreterLaMesure']);
    expect(lire({ mesure: { enCours: false, joues: 6, combats: 20, lecture } })).toEqual(['Difficile', lecture.phrase, 'mesurerLaRencontre']);
    lire({ bilan: { issue: 'Le camp allié l’emporte', camps: [{ titre: 'Alliés debout', survivants: [{ nom: 'Greta <Holz>', etat: '9/12 Blessures, À Terre' }] }, { titre: 'Adversaires debout', survivants: [] }] } });
    const bilan = document.querySelector('.bilan')!;
    expect([bilan.querySelector('.issue')!.textContent, [...bilan.querySelectorAll('.rub, .rubrique')].map((x) => x.textContent), [...bilan.querySelectorAll('.ligne-de-liste')].map((l) => [...l.querySelectorAll('.n > *')].map((x) => x.textContent))])
      .toEqual(['Le camp allié l’emporte', ['Dernier combat', 'Alliés debout (1)', 'Adversaires debout (0)'], [['Greta <Holz>', '9/12 Blessures, À Terre']]]);
  });

  it('ses journaux se lisent et s’exportent dès qu’un combat en garde un', () => {
    const offerts = (journaux: number) => {
      monter({ liste: LISTE, ouverte: { ...OUVERTE, journaux } });
      const ligne = document.querySelector<HTMLElement>('[data-a="lireLesCombats"]')?.closest('.ligne-de-liste');
      return ligne && [ligne.querySelector('.n > span')!.textContent, ...gestes(ligne)];
    };
    expect([offerts(0), offerts(1), offerts(20)]).toEqual([
      undefined, ['Journal du combat', 'lireLesCombats', 'exporterLesJournaux'], ['Journaux des 20 combats', 'lireLesCombats', 'exporterLesJournaux'],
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

  it('« Dans une rencontre » demande un nom à la neuve seule, et dit son refus', () => {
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
