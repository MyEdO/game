// @vitest-environment jsdom
import { expect, it, onTestFinished, vi } from 'vitest';
import { avecLeLivre } from '../../src/data/schemas/catalogue/catalogue';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../src/hote/catalogue';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from '../../src/noyau/betesDeFixture.testkit';
import * as scenarios from '../../src/hote/partieDeScenario';
import { coeurDeLaPartie, combattantEnVue, entreeDe } from '../../src/noyau/index';
import * as immersion from '../immersion/immersion';
import { monterLaPlanche, ouvrirLaScene } from './immersion';
import { poserLaPageDeLImmersion } from './immersion.testkit';

const page = poserLaPageDeLImmersion();

/** Observer la projection transmise au moteur de rendu, sans requérir de fichier GLB. */
async function projection(profil?: string, comparer?: string) {
  page.servir({ 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValueOnce(arret);
  try {
    await expect(ouvrirLaScene(document.createElement('div'), { scenario: 'bestiaire', vue: 'face', profil, comparer },
      'aucune', false, new AbortController().signal, true)).rejects.toBe(arret);
    return monter.mock.calls[0][1];
  } finally {
    monter.mockRestore();
  }
}

it('permet d’examiner un sujet invisible sur la planche seule ou en comparaison', async () => {
  const id = 'chien-d-ombre';
  for (const autre of [undefined, 'chien']) {
    const partie = scenarios.partieDuBestiaire(id, autre);
    const etat = partie.etat();
    const chien = etat.battle!.combatants.find(c => c.creatureId === id)!;
    const groupe = etat.party.map(c => c.id);
    // La page emprunte cette même partie et la ferme à la sortie du montage.
    const ouvrir = vi.spyOn(scenarios, 'partieDuBestiaire').mockReturnValueOnce(partie);
    try {
      expect(combattantEnVue(etat, chien)).toBe(false);
      const vue = await projection(id, autre);
      expect(ouvrir).toHaveBeenCalledExactlyOnceWith(id, autre, undefined, undefined, undefined);
      expect(vue.battle).toBe(etat.battle);
      expect(combattantEnVue(vue, chien)).toBe(true);
      expect(etat.party.map(c => c.id)).toEqual(groupe);
      expect(combattantEnVue(etat, chien)).toBe(false);
    } finally {
      ouvrir.mockRestore();
    }
  }
});

it('fixe la minute de la seule projection du bestiaire en conservant le jour et la météo de la partie', async () => {
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const racine = document.createElement('div');
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = vi.spyOn(scenarios, 'partieDuBestiaire');
  const jour = 3 * immersion.MINUTES_PER_DAY;
  try {
    for (const minute of [0, 379, immersion.MINUTES_PER_DAY - 1, undefined]) {
      const partie = scenarios.partieDuBestiaire('chien');
      const etat = { ...partie.etat(), gameTime: jour + 720 };
      ouvrir.mockReturnValueOnce({ ...partie, etat: () => etat });
      const url = new URLSearchParams('scenario=bestiaire&profil=chien');
      if (minute !== undefined) url.set('minute', String(minute));
      monter.mockClear();
      await expect(monterLaPlanche(racine, url)).rejects.toBe(arret);
      const vue = monter.mock.calls[0][1];
      expect(vue.gameTime).toBe(jour + (minute ?? 720));
      expect(vue.scene).toBe(etat.scene);
      expect(vue.battle).toBe(etat.battle);
      expect(etat.gameTime).toBe(jour + 720);
      expect(racine.dataset.minuteDuBestiaire).toBe(minute === undefined ? undefined : String(minute));
    }
  } finally {
    ouvrir.mockRestore();
    monter.mockRestore();
  }
});

it('refuse une minute ambiguë, hors du jour ou hors d’un seul profil du bestiaire', async () => {
  const ouvrir = (url: string) => monterLaPlanche(document.createElement('div'), new URLSearchParams(url));
  const planche = 'scenario=bestiaire&profil=chien';
  for (const cible of ['', 'scenario=bestiaire', 'scenario=bestiaire&profil=', 'scenario=bestiaire&profil=%20',
    'scenario=rue-ornee&profil=chien', planche + '&scenario=bestiaire', planche + '&profil=chien',
    planche + '&comparer=chat', planche + '&controle']) {
    await expect(ouvrir(cible + '&minute=0')).rejects.toThrow('un seul profil du bestiaire');
  }
  for (const valeur of ['', '-1', '-0', '01', '1.5', '1.0', '1e2', '0x10', '%2B1', '%201', 'NaN', 'Infinity',
    String(immersion.MINUTES_PER_DAY), '0&minute=0']) {
    await expect(ouvrir(planche + '&minute=' + valeur)).rejects.toThrow('un seul entier');
  }
});

it('compose le même profil sous le cœur de l’URL, en 4e par défaut', async () => {
  for (const coeur of ['4e', '5e'] as const) {
    const partie = scenarios.partieDuBestiaire('hydre', undefined, coeur);
    try {
      const etat = partie.etat();
      expect(coeurDeLaPartie(etat.catalogue)).toBe(coeur);
      expect(etat.party.length).toBeGreaterThan(0);
      expect(etat.battle!.combatants.some(c => c.creatureId === 'hydre')).toBe(true);
    } finally {
      partie.fermer();
    }
  }
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = (suffixe: string) => monterLaPlanche(document.createElement('div'),
    new URLSearchParams('scenario=bestiaire&profil=hydre&vue=face' + suffixe));
  try {
    for (const [suffixe, coeur, nombre] of [['', '4e', undefined], ['&coeur=5e', '5e', 5], ['&coeur=4e', '4e', undefined]] as const) {
      monter.mockClear();
      await expect(ouvrir(suffixe)).rejects.toBe(arret);
      const vue = monter.mock.calls[0][1];
      expect(vue.battle!.combatants.some(c => c.creatureId === 'hydre')).toBe(true);
      expect(coeurDeLaPartie(vue.catalogue)).toBe(coeur);
      const fiche = entreeDe('creatures', 'hydre', vue.catalogue)!;
      expect(fiche.traits.find(t => t.id === 'tetes-multiples')?.value).toBe(nombre);
    }
    await expect(ouvrir('&coeur=inconnu')).rejects.toThrow('Cœur de règles inconnu');
  } finally {
    monter.mockRestore();
  }
});

it('projette les deux profils sous les règles de la planche, sans les garder entre deux ouvertures', async () => {
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = async (profil: string, regles: Record<string, unknown>, options: Record<string, string> = {}) => {
    const url = new URLSearchParams({ scenario: 'bestiaire', profil, regles: JSON.stringify(regles), ...options });
    monter.mockClear();
    await expect(monterLaPlanche(document.createElement('div'), url)).rejects.toBe(arret);
    return monter.mock.calls[0][1];
  };
  try {
    for (const [active, taille] of [[true, 'grande'], [false, 'moyenne']] as const) {
      const vue = await ouvrir('jaguars', { 'profils-de-lustria': active }, { comparer: 'culchans' });
      for (const id of ['jaguars', 'culchans']) {
        expect(vue.battle!.combatants.find(c => c.creatureId === id)?.size, id).toBe(taille);
      }
    }
    for (const coeur of ['4e', '5e']) {
      const vue = await ouvrir('fantome', { 'profils-empire-en-ruine': true }, { coeur });
      const fantome = vue.battle!.combatants.find(c => c.creatureId === 'fantome')!;
      expect(!!fantome.swarm, coeur).toBe(coeur === '4e');
    }
    for (const [exception, livre] of [[false, 'rat-cornu-compagnon'], [true, 'sea-wardens-of-cothique']] as const) {
      const vue = await ouvrir('grand-aigle', { 'profils-du-rat-cornu': 'lrcc', 'betes-d-ulthuan-swc': exception });
      expect(entreeDe('creatures', 'grand-aigle', vue.catalogue)!.source?.book).toBe(livre);
      expect(vue.battle!.combatants.find(c => c.creatureId === 'grand-aigle')?.size).toBe('grande');
    }
  } finally {
    monter.mockRestore();
  }
});

it('refuse les paramètres de règles ambigus, mal formés ou étrangers au profil du bestiaire', async () => {
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[]' });
  const ouvrir = (regles: string, cible = 'scenario=bestiaire&profil=jaguars') => {
    const url = new URLSearchParams(cible);
    url.append('regles', regles);
    return monterLaPlanche(document.createElement('div'), url);
  };
  for (const cible of ['scenario=bestiaire', 'scenario=rue-ornee&profil=jaguars', '']) {
    await expect(ouvrir('{}', cible)).rejects.toThrow('profil du bestiaire');
  }
  await expect(ouvrir('{}', 'scenario=bestiaire&profil=jaguars&regles={}')).rejects.toThrow('une seule fois');
  await expect(ouvrir('{')).rejects.toThrow('JSON invalide');
  for (const valeur of ['null', '[]', 'true']) await expect(ouvrir(valeur)).rejects.toThrow('objet JSON');
  for (const saisie of ['{"absente":true}', '{"profils-de-lustria":"true"}', '{"profils-du-rat-cornu":"inconnu"}']) {
    await expect(ouvrir(saisie)).rejects.toThrow('règles refusées');
  }
});

const nueeImprimee = 'nuee-imprimee-de-fixture';
const solitaire = 'solitaire-de-fixture';
const optionDeNuee = { id: 'nuee', arg: 'Essaim de fixture' };

function installerLesProfils() {
  const bibliotheque = bibliothequeDeLHote();
  const bete = LIVRE_DE_LA_BETE['creatures.json']![0];
  remplacerLaBibliotheque(avecLeLivre(bibliotheque, {
    ...LIVRE_DE_LA_BETE,
    'creatures.json': [
      { ...bete, optionals: [optionDeNuee], variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, optionals: [] }] },
      { ...bete, id: nueeImprimee, label: 'Nuée de fixture', traits: [optionDeNuee] },
      { ...bete, id: solitaire, label: 'Solitaire de fixture' },
    ],
  }));
  onTestFinished(() => remplacerLaBibliotheque(bibliotheque));
}

it('forme la nuée facultative de la fiche pour la seule visite demandée', async () => {
  installerLesProfils();
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = async (profil: string, suffixe = '') => {
    const url = new URLSearchParams('scenario=bestiaire&vue=face&profil=' + profil + suffixe);
    monter.mockClear();
    await expect(monterLaPlanche(document.createElement('div'), url)).rejects.toBe(arret);
    return monter.mock.calls[0][1].battle!.combatants.find(c => c.creatureId === profil)!;
  };
  try {
    const volee = await ouvrir(BETE_DE_FIXTURE, '&nuee=1');
    expect(volee.swarm).toBe(true);
    expect(volee.traits).toContainEqual(expect.objectContaining(optionDeNuee));
    expect((await ouvrir(BETE_DE_FIXTURE)).swarm).toBeFalsy();
    expect((await ouvrir(nueeImprimee)).swarm).toBe(true);
  } finally {
    monter.mockRestore();
  }
});

it('refuse une nuée absente des facultatifs du catalogue actif ou ambiguë dans l’URL', async () => {
  installerLesProfils();
  const ouvrir = (url: string) => monterLaPlanche(document.createElement('div'), new URLSearchParams(url));
  const planche = 'scenario=bestiaire&profil=' + BETE_DE_FIXTURE;
  for (const cible of ['scenario=bestiaire', 'scenario=autre&profil=' + BETE_DE_FIXTURE, planche + '&profil=' + solitaire,
    planche + '&comparer=' + solitaire]) {
    await expect(ouvrir(cible + '&nuee=1')).rejects.toThrow('un seul profil');
  }
  for (const suffixe of ['', '0', 'true', '1&nuee=1']) {
    await expect(ouvrir(planche + '&nuee=' + suffixe)).rejects.toThrow('nuee=1');
  }
  for (const [profil, coeur] of [[solitaire, '4e'], [nueeImprimee, '4e'], [BETE_DE_FIXTURE, '5e']] as const) {
    expect(() => scenarios.partieDuBestiaire(profil, undefined, coeur, undefined, true)).toThrow('Nuée non facultative');
  }
  expect(() => scenarios.partieDuBestiaire(BETE_DE_FIXTURE, solitaire, undefined, undefined, true)).toThrow('un seul profil');
});

it('garde le groupe de la rencontre jouable en l’absence de profil', async () => {
  expect((await projection()).party.length).toBeGreaterThan(0);
});

it('résout le rigide et sa prise dans le listage sans imposer de geste au porteur', async () => {
  const source = { os: 'droite', position: [1, 0, 0], rotation: [0, 0, 0] };
  const porteur = { taille: 'moyenne', echelleDArt: 1 };
  const outil = 'base--rigide--outil', ecu = 'base--rigide--ecu';
  const glb = { sha256: 'abc' };
  const manifestes = {
    base: { base: 'base', porteur, glb, prises: { main: source, secondaire: { ...source, os: 'gauche' } } },
    portrait: { base: 'portrait', porteur, glb },
    [outil]: { base: 'base', categorie: 'rigide', liaison: { mode: 'rigide' }, glb },
    [ecu]: { base: 'base', categorie: 'rigide', liaison: { mode: 'rigide' }, glb },
    'autre--rigide--outil': { base: 'autre', categorie: 'rigide', liaison: { mode: 'rigide' }, glb },
    'base--rigide--tissu': { base: 'base', categorie: 'rigide', liaison: { mode: 'surface' }, glb },
  };
  page.servir({
    'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]',
    'modeles/listage.json': JSON.stringify({ manifestes, equipements: { portrait: { main: outil, secondaire: ecu } } }),
  });
  const arret = new Error('Montage reçu');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = (suffixe: string, parametre = 'tenu') => monterLaPlanche(document.createElement('div'), new URLSearchParams(`scenario=bestiaire&profil=chien&${parametre}=${suffixe}`));
  try {
    for (const parametre of ['tenu', 'secondaire']) {
      for (const suffixe of ['', '../outil', outil + '&' + parametre + '=' + outil, outil + '&profil=chat', outil + '&comparer=chat', outil + '&nuee=1']) {
        await expect(ouvrir(suffixe, parametre)).rejects.toThrow(/un seul/);
      }
      await expect(ouvrir('base--rigide--absent', parametre)).rejects.toThrow('absent du listage');
      await expect(ouvrir('base--rigide--tissu', parametre)).rejects.toThrow('absent du listage');
      await expect(ouvrir('autre--rigide--outil', parametre)).rejects.toThrow('Prise main absente');
    }
    await expect(ouvrir(outil + '&secondaire=base--rigide--absent')).rejects.toThrow('absent du listage');
    expect(monter).not.toHaveBeenCalled();
    await expect(ouvrir(outil)).rejects.toBe(arret);
    const principal = { fichier: 'modeles/' + outil + '.glb?v=abc', source };
    const secondaire = { fichier: 'modeles/' + ecu + '.glb?v=abc', source };
    const equipement = { profil: 'chien', objets: new Map([['main', principal]]) };
    expect(monter.mock.calls[0][3].instantDuBestiaire).toEqual({ equipement });
    await expect(ouvrir(outil + '&geste=melee&phase=0.25')).rejects.toBe(arret);
    expect(monter.mock.calls[1][3].instantDuBestiaire).toEqual({ equipement, role: 'melee', phase: 0.25 });
    await expect(ouvrir(ecu, 'secondaire')).rejects.toBe(arret);
    expect(monter.mock.calls[2][3].instantDuBestiaire?.equipement).toEqual({ profil: 'chien', objets: new Map([['secondaire', secondaire]]) });
    await expect(ouvrir(outil + '&secondaire=' + ecu)).rejects.toBe(arret);
    expect(monter.mock.calls[3][3].instantDuBestiaire?.equipement?.objets).toEqual(new Map([['main', principal], ['secondaire', secondaire]]));
    const corps = monter.mock.calls[3][2].corps;
    expect(corps.get('portrait')?.objets).toEqual(new Map([['main', principal], ['secondaire', secondaire]]));
    expect(corps.get('base')?.objets).toBeUndefined();
  } finally {
    monter.mockRestore();
  }
});

it('résout les objets de geste aux deux prises déclarées du clip et contrôle leur borne de lâcher', async () => {
  const source = { os: 'droite', position: [1, 0, 0], rotation: [0, 0, 0] };
  const porteur = { taille: 'moyenne', echelleDArt: 1 }, glb = { sha256: 'abc' };
  const prises = { main: source, secondaire: { ...source, os: 'gauche' } };
  const id = 'base--rigide--rocher', fiole = 'base--rigide--fiole';
  const rigide = { base: 'base', categorie: 'rigide', liaison: { mode: 'rigide' }, glb };
  const manifestes = {
    base: { base: 'base', porteur, glb, prises },
    portrait: { base: 'portrait', porteur, glb, prises, clips: { tir: 'jet', repas: 'boire' }, prisesOccupees: { jet: ['main', 'secondaire'], boire: ['main'] } },
    [id]: rigide, [fiole]: rigide,
  };
  const arret = new Error('Montage reçu');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = (objetsDeGeste: unknown) => {
    page.servir({
      'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]',
      'modeles/listage.json': JSON.stringify({ manifestes, objetsDeGeste }),
    });
    return monterLaPlanche(document.createElement('div'), new URLSearchParams('scenario=bestiaire&profil=chien'));
  };
  try {
    for (const fin of [0, 1, -0.5, 1.1, null, '0.52']) {
      await expect(ouvrir({ portrait: { jet: { main: { id, fin } } } })).rejects.toThrow('Fin de prise invalide');
    }
    await expect(ouvrir({ absent: {} })).rejects.toThrow('Porteur absent');
    await expect(ouvrir({ portrait: { tir: { main: { id } } } })).rejects.toThrow('Clip absent');
    await expect(ouvrir({ portrait: { boire: { secondaire: { id } } } })).rejects.toThrow('non occupée');
    await expect(ouvrir({ portrait: { jet: { autre: { id } } } })).rejects.toThrow('Prise autre absente');
    await expect(ouvrir({ portrait: { jet: { main: { id: 'base' } } } })).rejects.toThrow('Objet rigide absent');
    await expect(ouvrir({ portrait: { jet: { main: id } } })).rejects.toThrow('Objet de geste invalide');
    expect(monter).not.toHaveBeenCalled();
    await expect(ouvrir({ portrait: { jet: { main: { id, fin: 0.52 }, secondaire: { id: fiole } } } })).rejects.toBe(arret);
    const gestes = monter.mock.calls[0][2].corps.get('portrait')?.objetsDeGeste;
    expect(gestes?.get('jet')?.get('main')).toEqual({ fichier: 'modeles/' + id + '.glb?v=abc', source, fin: 0.52 });
    expect(gestes?.get('jet')?.get('secondaire')).toEqual({ fichier: 'modeles/' + fiole + '.glb?v=abc', source });
  } finally {
    monter.mockRestore();
  }
});

it('transmet au même montage les corps du bestiaire et les moyennes des textures compressées', async () => {
  const porteur = { espece: 'chien', taille: 'petite', echelleDArt: 1 };
  const manifestes = { chien: { base: 'chien', porteur, glb: { sha256: 'abc' } } };
  page.servir({
    'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]',
    'textures/provenance.json': JSON.stringify({ 'prairie.jpg.ktx2': { moyenne: '#827a38' } }),
    'modeles/listage.json': JSON.stringify({ manifestes }),
  });
  const arret = new Error('Ressources reçues');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValueOnce(arret);
  try {
    await expect(ouvrirLaScene(document.createElement('div'), { scenario: 'bestiaire', vue: 'face', profil: 'chien' },
      'aucune', false, new AbortController().signal, true)).rejects.toBe(arret);
    const servis = monter.mock.calls[0][2];
    expect(servis.compressees.get('prairie.jpg')).toBe('#827a38');
    expect(servis.corps.get('chien')).toMatchObject({ porteur, fichier: 'modeles/chien.glb?v=abc' });
  } finally {
    monter.mockRestore();
  }
});
