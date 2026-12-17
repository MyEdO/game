// @vitest-environment jsdom
// MyEdO/game#5236, #5742, #5209
import { describe, expect, it } from 'vitest';
import { bouton, choix, jauge, ligne, puce, type Bouton, type Element, type Entite, type Jet, type Ligne } from '../../src/hote/elements';
import { CADRES } from './ecran';
import { brancherLesElements, jeuDuClic, type DessinsDeLHote } from './elements';
import { monterLeGabarit } from './gabarits';
import { attenteDuTour, barreDuTour } from './tour';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id, taille) => `<i data-portrait="${id}" data-taille="${taille ?? ''}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const jet: Jet = {
  type: 'jet', id: 'jet', ton: 'reussite', combattant: 'mira', qui: 'Mira', libelle: 'Corps à corps',
  cible: '≤ 45', resultat: '37', verdict: 'Réussite', dr: 'DR +1', modificateurs: [], detail: 'Difficulté & modificateurs',
};
const titre: Ligne = { type: 'ligne', id: 'titre', ton: 'neutre', texte: 'Attaque', detail: null, touche: null };
const geste: Bouton = {
  type: 'bouton', id: 'confirmer', libelle: 'Appliquer', jeu: { suite: [] }, presse: false, focus: true, detail: null, touche: null, refus: null,
};
const zones = {
  'fenetre.titre': [titre], 'fenetre.etape': [], 'fenetre.corps': [jet],
  'fenetre.reglages': [{ ...geste, id: 'regler', focus: false }], 'fenetre.gestes': [geste],
  'combat.avis': [], 'combat.apercu': [], 'combat.offres': [], 'combat.rapides': [], 'combat.actif': [],
} satisfies Parameters<typeof monterLeGabarit<'fenetreDeCombat'>>[1];

function poser(html: string) {
  const page = document.createElement('div');
  page.innerHTML = html;
  return page;
}

describe('la fenêtre de combat du kit', () => {
  it('le socle garde les blessures du personnage actif même avec les raccourcis', () => {
    const mira = { type: 'entite', id: 'mira', nom: 'Mira', ton: 'neutre', elements: [] } as const;
    const page = poser(barreDuTour({
      'combat.actif': [{ ...mira, elements: [{ type: 'portrait', id: 'portrait', combattant: 'mira' }] }],
      'combat.ordre': [{ ...mira, id: 'ordre/mira', ton: 'alerte', elements: [jauge('blessures', 'Blessures', [9, 14])] }],
      'combat.rapides': [geste],
    }, dessins));
    const actif = page.querySelector('[data-zone="combat.actif"]')!;
    expect(actif.textContent).toContain('Blessures');
    expect(actif.textContent).toContain('9 / 14');
    expect(actif.querySelector('.mesure')).not.toBeNull();
  });

  it('porte chaque jet du duel dans son camp, les réglages au centre et les gestes jouables au pied', () => {
    const adverse: Jet = { ...jet, id: 'defense', combattant: 'kurt', qui: 'Kurt', resultat: '05' };
    const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [jet, adverse] }, dessins));
    expect(page.querySelector('#jet')?.getAttribute('data-rect')).toBe(CADRES.fenetre.join(' '));
    expect(page.querySelector('[data-place="fenetre/gauche"] [data-portrait="mira"]')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/droite"] [data-portrait="kurt"]')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/centre"] [data-id="regler"]')).not.toBeNull();
    expect([...page.querySelectorAll('[data-primitive="d10"]')].map((e) => e.textContent)).toEqual(['30', '7', '0', '5']);
    expect(page.querySelector('[data-id="jet"]')?.getAttribute('data-bulle')).toBe(jet.detail);
    expect(jeuDuClic(page.querySelector('#suites[data-zone="fenetre.gestes"] .plaque.armee')!)).toEqual(geste.jeu);
  });

  it('laisse le jet masqué sans dé ni portrait, conserve les sept décisions et le refus', () => {
    const cache: Jet = { ...jet, qui: null, combattant: null, cible: null, resultat: 'Jet caché', verdict: null, dr: null };
    const gestes = Array.from({ length: 7 }, (_, i) => ({ ...geste, id: String(i), refus: i === 6 ? 'Indisponible' : null }));
    const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [cache], 'fenetre.gestes': gestes }, dessins));
    expect(page.querySelector('[data-primitive="d10"], [data-portrait]')).toBeNull();
    expect(page.querySelector('[data-place="fenetre/gauche"]')?.textContent).toContain('Jet caché');
    expect(page.querySelectorAll('[data-zone="fenetre.gestes"] [data-jeu]')).toHaveLength(7);
    expect(page.querySelector('[data-id="6"]:disabled')?.getAttribute('data-bulle')).toBe('Indisponible');
  });

  it('avant le premier jet, les décisions de round restent à côté du plateau', () => {
    const fin = { ...geste, id: 'fin-de-tour', touche: 'fin_de_tour' as const, refus: 'Aucun tour ouvert' };
    const page = poser(monterLeGabarit('fenetreDeCombat', {
      ...zones, 'fenetre.corps': [], 'combat.offres': [choix('economie/aucun', 'Tour', [fin])],
    }, dessins));
    expect(page.querySelector('[data-zone="combat.offres"]')).toBeNull();
    expect(page.querySelector('#jet')).toBeNull();
    expect(page.querySelector('[data-zone="fenetre.gestes"] [data-id="confirmer"]')).not.toBeNull();
  });

  it('le pas adverse affiche le combattant et ses blessures sans aucun geste actif', () => {
    const page = poser(attenteDuTour({ nom: 'Orc', portrait: dessins.portrait('orc'), pv: 3, max: 14, annonce: 'Tour adverse', attente: dessins.icone('interface/attendre'), fin: 'Fin du tour' }));
    expect(page.querySelector('[data-portrait="orc"]')).not.toBeNull();
    expect(page.textContent).toContain('3 / 14');
    expect(page.querySelector('[data-jeu], button:enabled')).toBeNull();
    expect(page.querySelector('#fin button:disabled')).not.toBeNull();
  });
});

/** Les choix publiés par les axes de jetRegler, chaque valeur garde son jeu, même false et null. */
const axe = (flux: string, cle: string, libelle: string, valeurs: [string, string | boolean | number | null][]) => {
  const id = 'jetRegler@' + flux + '#' + cle;
  return choix(id, libelle, valeurs.map(([nom, v], i) =>
    bouton(id + '/' + JSON.stringify(v), nom, { type: 'jetRegler', args: [flux, cle, v] }, i === 0)));
};
const localiser = (critique: boolean) => {
  const c = axe('attaque', critique ? 'localisationDuCritique' : 'localisation', critique ? 'Localisation du Critique' : 'Localisation', [
    ['Tête', 'tete'], ['Corps', 'corps'], ['Bras droit', 'brasD'], ['Bras gauche', 'brasG'], ['Jambe droite', 'jambeD'], ['Jambe gauche', 'jambeG'],
  ]);
  if (!critique) c.valeurs.push(bouton(c.id + '/null', 'Au hasard', { type: 'jetRegler', args: ['attaque', 'localisation', null] }));
  return c;
};
const avant: Jet = { ...jet, cible: '≤ 28', resultat: null, ton: 'neutre', verdict: null, dr: null };
const defense: Jet = { ...avant, id: 'defense', libelle: 'Parade', combattant: 'kurt', qui: 'Kurt', cible: null };
const coup = [ligne('arme', 'Bâton de combat'), ligne('cible', 'Cible adverse'), puce('degats', 'Dégâts', '+6')];
const fenetre = (z: Parameters<typeof monterLeGabarit<'fenetreDeCombat'>>[1]) =>
  poser(monterLeGabarit('fenetreDeCombat', z, dessins));

describe('les variantes du jet de combat', () => {
  it('avant le dé, pose la silhouette et la ligne de la localisation, chaque partie et le hasard jouables, la cible de parade tue', () => {
    const reglage = localiser(false);
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, avant, defense], 'fenetre.reglages': [reglage] });
    const figure = page.querySelector('[data-place="fenetre/reglage-figure"]')!;
    expect(figure.querySelectorAll('[data-primitive="silhouette"] [data-partie][role="button"]')).toHaveLength(6);
    expect(page.querySelectorAll('[data-primitive="sceau"].vide')).toHaveLength(2);
    expect(page.querySelector('[data-place="fenetre/droite"] [data-primitive="camp"] .seuil')?.textContent).toBe('');
    expect(figure.querySelector('[data-partie="tete"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(figure.querySelector('[data-partie="tete"]')?.classList.contains('choisie')).toBe(true);
    const hasard = page.querySelector('[data-place="fenetre/reglage-ligne-2"] [data-primitive="rond"]')!;
    expect([...figure.querySelectorAll('[data-jeu]'), hasard].map(jeuDuClic)).toEqual(reglage.valeurs.map((b) => b.jeu));
    expect(page.querySelector('[data-place="fenetre/reglage-sous"]')?.textContent).toBe('Bâton de combat · Cible adverse');
  });

  it('après le dé, localise un critique sans proposer le hasard et respecte le refus', () => {
    const reglage = localiser(true);
    reglage.valeurs[1].refus = 'Partie inaccessible';
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, jet, ligne('drNet', 'DR net +3')], 'fenetre.reglages': [reglage] });
    expect(page.textContent).not.toContain('Au hasard');
    expect(page.querySelector('[data-place="fenetre/reglage-ligne-1"]')?.textContent).toContain('DR net +3');
    expect(jeuDuClic(page.querySelector('[data-partie="jambeD"]'))).toEqual(reglage.valeurs[4].jeu);
    expect(page.querySelector('[data-partie="corps"][aria-disabled="true"]')?.getAttribute('data-bulle')).toBe('Partie inaccessible');
    expect(jeuDuClic(page.querySelector('[data-partie="corps"]'))).toBeNull();
  });

  it('joue une partie de la silhouette au clavier, jamais une partie refusée', () => {
    const reglage = localiser(true);
    reglage.valeurs[1].refus = 'Partie inaccessible';
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, jet], 'fenetre.reglages': [reglage] });
    const joues: unknown[] = [];
    brancherLesElements(page, (jeu) => joues.push(jeu));
    const touche = (partie: string, key: string) => page.querySelector(`[data-partie="${partie}"]`)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    touche('jambeD', 'Enter');
    touche('brasD', ' ');
    touche('corps', 'Enter');
    touche('tete', 'a');
    expect(joues).toEqual([reglage.valeurs[4].jeu, reglage.valeurs[2].jeu]);
  });

  it('une anatomie différente garde toutes les valeurs et leur nom', () => {
    const reglage = axe('attaque', 'localisation', 'Localisation', [['Queue', 'queue'], ['Corps', 'corps']]);
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, avant], 'fenetre.reglages': [reglage] });
    const figure = page.querySelector('[data-place="fenetre/reglage-figure"]')!;
    expect(figure.querySelector('[data-primitive="silhouette"]')).toBeNull();
    expect(figure.textContent).toContain('Queue');
    expect([...figure.querySelectorAll('[data-jeu]')].map(jeuDuClic)).toEqual(reglage.valeurs.map((b) => b.jeu));
  });

  it('les options d’un réglage sous le coup, la valeur pressée armée, chacune jouable', () => {
    const reglage = axe('attaque', 'arme', 'Arme', [['Épée', null], ['Bouclier', 'objet-2']]);
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, avant, defense], 'fenetre.reglages': [localiser(false), reglage] });
    const options = [...page.querySelectorAll('[data-place="fenetre/reglage-ligne-1"] .options .plaque')];
    expect(options.map((o) => [o.textContent, o.classList.contains('armee')])).toEqual([['Épée', true], ['Bouclier', false]]);
    expect(options.map(jeuDuClic)).toEqual(reglage.valeurs.map((b) => b.jeu));
  });

  it.each([
    axe('attaque', 'deuxArmes', 'Des deux armes', [['Oui', true], ['Non', false]]),
    axe('attaque', 'retenirSesCoups', 'Retenir ses coups', [['Non', false], ['Oui', true]]),
    axe('attaque', 'empoigner', 'Empoigner', [['Oui', true], ['Non', false]]),
    axe('attaque', 'sansLaCorde', 'Tirer sans la corde', [['Oui', true], ['Non', false]]),
  ])('la bascule $libelle s’allume sur la valeur pressée et joue l’autre', (reglage) => {
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, avant], 'fenetre.reglages': [localiser(false), reglage] });
    const bascule = page.querySelector('[data-place="fenetre/reglage-ligne-3"] [data-primitive="bascule"]')!;
    expect(bascule.textContent).toBe(reglage.libelle);
    expect(bascule.classList.contains('allumee')).toBe(reglage.valeurs[0].libelle === 'Oui');
    expect(jeuDuClic(bascule)).toEqual(reglage.valeurs[1].jeu);
  });

  describe('la Défense avant le dé', () => {
    const reaction = axe('defense', 'reaction', 'Réaction', [['Parade', 'parade'], ['Esquive', 'esquive'], ['Intimidation', 'social']]);
    reaction.valeurs.forEach((b, k) => { b.detail = ['≤ 41', '≤ 34', '≤ 38'][k]; });
    const attaque: Jet = { ...jet, id: 'attaque', combattant: 'kurt', qui: 'Kurt', resultat: '24' };
    const corps = [ligne('arme', 'Hache'), ligne('cible', 'Cible : Mira'), ligne('sorte', 'Test opposé'), avant, attaque];

    it('pose les réactions en cartes, leur seuil dessous, la retenue armée, chacune jouable, et l’attaque tombée en miroir', () => {
      const page = fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [reaction] });
      const cartes = [1, 2, 3].map((k) => page.querySelector(`[data-place="fenetre/reglage-carte-${k}"] [data-primitive="carte"]`)!);
      expect(cartes.map((c) => [c.querySelector('.n')?.textContent, c.querySelector('.c')?.textContent, c.classList.contains('armee')]))
        .toEqual([['Parade', '≤ 41', true], ['Esquive', '≤ 34', false], ['Intimidation', '≤ 38', false]]);
      expect(cartes.map(jeuDuClic)).toEqual(reaction.valeurs.map((b) => b.jeu));
      expect(page.querySelector('[data-place="fenetre/reglage-sous"]')?.textContent).toBe('Hache · Cible : Mira');
      expect([...page.querySelectorAll('[data-place="fenetre/droite"] [data-primitive="d10"]')].map((e) => e.textContent)).toEqual(['4', '20']);
    });

    it('règle l’arme de parade puis sa réponse en options, chacune jouable', () => {
      const parade = axe('defense', 'armeDeParade', 'Parer avec', [['Rapière', null], ['Bouclier (2nde)', 'objet-2']]);
      const riposte = axe('defense', 'riposte', 'Riposte', [['Oui', true], ['Non', false]]);
      const page = fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [reaction, parade, riposte] });
      const lue = (k: number) => [...page.querySelectorAll(`[data-place="fenetre/reglage-pleine-${k}"] .options .plaque`)];
      expect([2, 3].map((k) => lue(k).map((o) => [o.textContent, o.classList.contains('armee')]))).toEqual([[['Rapière', true], ['Bouclier (2nde)', false]], [['Oui', true], ['Non', false]]]);
      expect([...lue(2), ...lue(3)].map(jeuDuClic)).toEqual([...parade.valeurs, ...riposte.valeurs].map((b) => b.jeu));
    });

    it('dit sous les cartes ce qui permet la réaction sociale', () => {
      const page = fenetre({ ...zones, 'fenetre.corps': [...corps, puce('sociale', 'À la place de Corps à corps', 'Kurt a peur de Mira')], 'fenetre.reglages': [reaction] });
      const ligne3 = page.querySelector('[data-place="fenetre/reglage-pleine-3"]')!;
      expect([ligne3.querySelector('[data-primitive="rubrique"]')?.textContent, ligne3.querySelector('[data-primitive="etiquette"]')?.textContent])
        .toEqual(['À la place de Corps à corps', 'Kurt a peur de Mira']);
    });
  });

  it('dessine le jet critique, et lui seul, au sceau critique, son verdict sur la marque d’or au camp et au centre', () => {
    const sens = (j: Jet) => {
      const page = fenetre({ ...zones, 'fenetre.reglages': [], 'fenetre.corps': [j, ligne('issue', 'Le Sort part.')] });
      const camp = page.querySelector('[data-place="fenetre/gauche"]')!;
      return [camp.querySelector('.sceau')?.classList.contains('critique'), camp.querySelector('.issue.critique [data-primitive="etiquette"]')?.textContent ?? null,
        page.querySelector('[data-place="fenetre/issue-mot"] .mot-du-jet')?.classList.contains('critique')];
    };
    expect([sens({ ...jet, verdict: 'Critique', critique: true }), sens(jet)]).toEqual([[true, 'Critique', true], [false, null, false]]);
  });

  it('pose un Test étendu avant le dé : son étape et son Niveau d’incantation, son cumul en pas, sa phrase, ce qu’il décide à droite', () => {
    const page = fenetre({
      ...zones, 'fenetre.etape': [ligne('etape', 'Dôme')], 'fenetre.reglages': [],
      'fenetre.corps': [
        ligne('ni', 'NI 7'), ligne('sorte', 'Test étendu'), avant, { ...jauge('cumul', 'Cumul', [2, 7]), texte: '2 DR sur 7' }, ligne('phrase', 'Encore 5 DR.'),
        { type: 'entite', id: 'enjeu', ton: 'neutre', nom: 'Ce qu’elle ouvre', elements: [puce('issue/0', '7 DR cumulés', 'NI 0'), puce('issue/1', 'Critique', 'lançable')] },
      ],
    });
    expect(['sous', 'mot', 'phrase'].map((p) => page.querySelector(`[data-place="fenetre/reglage-${p}"]`)?.textContent)).toEqual(['Dôme · NI 7', 'Test étendu', 'Encore 5 DR.']);
    const cumul = page.querySelector('[data-place="fenetre/reglage-cumul"]')!;
    expect([cumul.querySelector('[data-primitive="rangDePas"]')?.getAttribute('aria-label'), cumul.querySelector('[data-texte="cumul"]')?.textContent]).toEqual(['2 sur 7', '2 DR sur 7']);
    const enjeu = page.querySelector('[data-place="fenetre/droite"] .enjeu')!;
    expect(enjeu.querySelector('[data-primitive="rubrique"]')?.textContent).toBe('Ce qu’elle ouvre');
    expect([...enjeu.querySelectorAll('tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent))).toEqual([['7 DR cumulés', 'NI 0'], ['Critique', 'lançable']]);
  });

  describe('le Test d’équipage avant le dé', () => {
    const reserves = (chance: string) => [puce('reserve/fortune', 'Chance', chance)];
    const rangee = (qui: string, poste: string, seuil: string): Jet => ({ ...avant, id: `rangee/${qui}`, qui, combattant: qui, poste: { nom: poste }, libelle: 'Voile', cible: seuil, reserves: reserves('1') });
    const virage = axe('manoeuvreDuNavire', 'virage', 'Virage', [['Tribord 45°', 1], ['Cap tenu', 0]]);
    const corps = [
      ligne('fait', 'la cogue'), ligne('sorte', 'Test d’équipage'), { ...avant, poste: { nom: 'Timonier' }, reserves: reserves('2') },
      puce('modificateur/man', 'Man de la cogue', '−1 DR'), ligne('rangees', 'Chacun lance son jet'), rangee('greta', 'Capitaine', '≤ 44'), rangee('aldric', 'Navigateur', '≤ 52'),
    ];

    it('liste à droite les autres rôles sous leur règle, chacun son portrait de liste, son poste et son Test, son seuil', () => {
      const page = fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [virage] });
      const liste = page.querySelector('[data-place="fenetre/droite"] .rangees')!;
      expect(liste.querySelector('[data-primitive="rubrique"]')?.textContent).toBe('Chacun lance son jet');
      expect([...liste.querySelectorAll('[data-primitive="ligneDeListe"]')].map((l) => [l.querySelector('[data-portrait]')?.getAttribute('data-taille'), l.querySelector('.precision')?.textContent, l.querySelector('.seuil')?.textContent]))
        .toEqual([['menu', 'Capitaine · Voile', '≤ 44'], ['menu', 'Navigateur · Voile', '≤ 52']]);
    });

    it('pose au pied les seules réserves du testeur à gauche, chaque autre rôle gardant les siennes pour son tour', () => {
      const page = fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [virage] });
      expect([...page.querySelectorAll('[data-place="fenetre/reserve"] .res')].map((j) => j.getAttribute('data-bulle'))).toEqual(['Chance : 2']);
    });

    it('empile le réglage du bord sous son libellé, chaque valeur jouable, et écrit ses modificateurs en étiquettes', () => {
      const page = fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [virage] });
      const ligne1 = page.querySelector('[data-place="fenetre/reglage-pleine-1"] [data-primitive="ligne"]')!;
      expect(ligne1.classList.contains('empilee')).toBe(true);
      expect([...ligne1.querySelectorAll('.plaque')].map(jeuDuClic)).toEqual(virage.valeurs.map((b) => b.jeu));
      expect(page.querySelector('[data-place="fenetre/reglage-phrase"] [data-primitive="etiquette"]')?.textContent).toBe('Man de la cogue −1 DR');
    });

    it('pose un choix en cartes, son détail au survol, la retenue armée', () => {
      const chanson = axe('chansonDeMarin', 'chanson', 'Chanson', [['Naviguons', 'naviguons'], ['Jacques Bret', 'jacquesBret']]);
      chanson.valeurs[0].detail = '+10 aux Tests individuels';
      const page = fenetre({ ...zones, 'fenetre.corps': [ligne('sujet', 'La Sterne'), ligne('sorte', 'Test simple'), avant], 'fenetre.reglages': [chanson] });
      const cartes = [1, 2].map((k) => page.querySelector(`[data-place="fenetre/reglage-carte-${k}"] [data-primitive="carte"]`)!);
      expect(cartes.map((c) => [c.querySelector('.n')?.textContent, c.getAttribute('data-bulle'), c.classList.contains('armee')])).toEqual([['Naviguons', '+10 aux Tests individuels', true], ['Jacques Bret', null, false]]);
      expect(cartes.map(jeuDuClic)).toEqual(chanson.valeurs.map((b) => b.jeu));
    });
  });

  it('pose à droite ce que le tir vise sans dé, sa vie en jauge sur son maximum', () => {
    const vise: Entite = { type: 'entite', id: 'autre/kurt', ton: 'neutre', nom: 'Kurt', elements: [
      { type: 'portrait', id: 'portrait', combattant: 'kurt' }, ligne('comme', 'Cible du tir'), jauge('blessures', 'Blessures', [9, 14]),
    ] };
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, avant, vise], 'fenetre.reglages': [localiser(false)] });
    const droite = page.querySelector('[data-place="fenetre/droite"] .camp.droite.visee')!;
    expect(droite.querySelector('.sous-titre')?.textContent).toBe('Cible du tir');
    expect(droite.querySelector('.pv .rubrique')?.textContent).toBe('9 / 14');
  });

  it('pose au pied des gestes les réserves que le testeur dépense sur son jet, une vide sans Point', () => {
    const reserves = [puce('reserve/fortune', 'Chance', '2'), puce('reserve/resilience', 'Résilience', '0')];
    const page = fenetre({ ...zones, 'fenetre.corps': [...coup, { ...avant, reserves }, defense], 'fenetre.reglages': [localiser(false)] });
    const jetons = [...page.querySelectorAll('[data-place="fenetre/reserve"] [data-primitive="reserves"] .res')];
    expect(jetons.map((j) => [j.getAttribute('data-bulle'), j.classList.contains('vide')])).toEqual([['Chance : 2', false], ['Résilience : 0', true]]);
  });

  it('la Surincantation pose ses pas, chaque axe et son −/+ qui joue la valeur voisine, l’axe sans objet fermé, les cibles du Sort à droite', () => {
    const cibles = axe('incantation', 'surincantationCibles', 'Cibles', [['Aucune', 0], ['Une', 1], ['Deux', 2]]);
    cibles.valeurs.forEach((b, k) => { b.presse = k === 1; b.detail = `${k + 1} cibles`; });
    const zone = { ...choix('jetRegler@incantation#surincantationZone', 'Zone', []), refus: 'sans objet' };
    const kurt: Entite = { type: 'entite', id: 'cible/kurt', ton: 'neutre', nom: 'Kurt', elements: [{ type: 'portrait', id: 'portrait', combattant: 'kurt' }, ligne('comme', 'Cible du sort')] };
    const page = fenetre({ ...zones, 'fenetre.corps': [
      jet, ligne('ni', 'NI 7'), ligne('sort', 'Dôme'), puce('surincantation', 'Pas', '1 pas sur 2'), ligne('cibles', '1 cible sur 2'), kurt,
    ], 'fenetre.reglages': [cibles, zone] });
    const centre = page.querySelector('[data-place="fenetre/centre"] .surinc')!;
    expect([centre.querySelector('[data-texte="consigne"]')?.textContent, centre.querySelector('[data-texte="pas"]')?.textContent]).toEqual(['1 cible sur 2', '1 pas sur 2']);
    const [ouvert, ferme] = [...centre.querySelectorAll('.axe')];
    expect([ouvert.querySelector('[data-primitive="rangDePas"]')?.getAttribute('aria-label'), ouvert.querySelector('b')?.textContent]).toEqual(['1 sur 2', '2 cibles']);
    expect([...ouvert.querySelectorAll('[data-primitive="moinsPlus"] [data-jeu]')].map(jeuDuClic)).toEqual([cibles.valeurs[0].jeu, cibles.valeurs[2].jeu]);
    expect([ferme.classList.contains('ferme'), ferme.querySelector('em')?.textContent]).toEqual([true, 'sans objet']);
    expect(page.querySelector('[data-place="fenetre/droite"] .cibles-du-sort [data-portrait="kurt"]')?.getAttribute('data-taille')).toBe('petit');
  });

  it.each(['dissipation', 'focalisation'])('la %s joue le dé de sa propre étape puis valide la cascade', (genre) => {
    const lancer = bouton('jetLancer@cascade', 'Lancer', { type: 'jetLancer', args: ['cascade', genre + '-0'] });
    const valider = bouton('jetValider@cascade', 'Appliquer', { type: 'jetValider', args: ['cascade'] });
    for (const [test, action] of [[avant, lancer], [jet, valider]] as const) {
      const page = fenetre({
        ...zones, 'fenetre.titre': [ligne('titre', genre)], 'fenetre.etape': [ligne('etape', 'Dôme')],
        'fenetre.corps': [{ ...test, id: 'jets/0/0', libelle: genre }], 'fenetre.reglages': [], 'fenetre.gestes': [action],
      });
      expect(page.querySelector('[data-place="fenetre/centre"]')?.textContent).toContain('Dôme');
      expect(page.querySelectorAll('[data-primitive="d10"]')).toHaveLength(2);
      expect(jeuDuClic(page.querySelector('#suites [data-jeu]'))).toEqual(action.jeu);
    }
  });
});

it('un choix sans dé garde le plateau, l’actif, le réglage et le geste de validation', () => {
  const mira: Entite = { type: 'entite', id: 'mira', nom: 'Mira', ton: 'neutre', elements: [{ type: 'portrait', id: 'portrait', combattant: 'mira' }] };
  const page = poser(monterLeGabarit('fenetreDeCombat', { ...zones, 'fenetre.corps': [titre], 'combat.actif': [mira] }, dessins));
  expect(page.querySelector('.arbitrage')).not.toBeNull();
  expect(page.querySelector('[data-place="fenetre/gauche"] [data-portrait="mira"]')).not.toBeNull();
  expect(jeuDuClic(page.querySelector('[data-zone="fenetre.gestes"] [data-jeu]'))).toEqual(geste.jeu);
  expect(page.querySelectorAll('[data-id="regler"]')).toHaveLength(1);
});

describe('la fenêtre place par place', () => {
  const mira = (elements: Element[], ton: Entite['ton'] = 'neutre'): Entite => ({ type: 'entite', id: 'heros/mira', ton, nom: 'Mira', elements: [{ type: 'portrait', id: 'portrait', combattant: 'mira' }, ...elements] });
  const table = (elements: Element[]): Entite => ({ type: 'entite', id: 'table', ton: 'neutre', nom: 'Oups !', elements });
  const places = (corps: Element[]) => fenetre({ ...zones, 'fenetre.corps': corps, 'fenetre.reglages': [] });

  it('pose le héros qui subit à gauche, ses dés, le sceau de son tirage et son issue, et la table au large', () => {
    const page = places([
      mira([ligne('motif', 'Échec sur un double : 66'), { ...avant, cible: null, resultat: '64' }, puce('tirage', 'Tableau', '64'), ligne('issue/0', 'Tableau', 'alerte'), ligne('issue/1', 'des Oups !')], 'alerte'),
      table([ligne('texte', 'Vous trébuchez.')]),
    ]);
    const gauche = page.querySelector('[data-place="fenetre/gauche"] .camp.touche.lanceur')!;
    expect(gauche.querySelector('[data-portrait="mira"]')).not.toBeNull();
    expect(gauche.querySelector('.sous-titre')?.textContent).toBe('Échec sur un double : 66');
    expect([...gauche.querySelectorAll('[data-primitive="d10"]')].map((e) => e.textContent)).toEqual(['60', '4']);
    expect(gauche.querySelector('.sceau.grand')?.textContent).toBe('64');
    expect([...gauche.querySelectorAll('.issue > *')].map((e) => [e.tagName, e.textContent])).toEqual([['B', 'Tableau'], ['SPAN', 'des Oups !']]);
    const large = page.querySelector('[data-place="fenetre/large"] #critique')!;
    expect(large.querySelector('.titre')?.textContent).toBe('Oups !');
    expect(large.querySelector('.tirage')).toBeNull();
    expect(large.querySelector('.defile p')?.textContent).toBe('Vous trébuchez.');
    expect(jeuDuClic(page.querySelector('#suites .plaque.armee')!)).toEqual(geste.jeu);
  });

  it('montre le tirage d’une table à tirer, son dé vide, son libellé et ce qu’il dit', () => {
    const page = places([mira([ligne('motif', 'Critique')]), table([{ ...avant, id: 'tirage', cible: null, libelle: 'Tableau des Oups !' }, ligne('dit', 'à tirer au d100'), ligne('texte', 'Tirez.')])]);
    const tirage = page.querySelector('[data-place="fenetre/large"] .tete-c .tirage')!;
    expect(tirage.querySelector('[data-primitive="d10"]')?.textContent).toBe('');
    expect(tirage.querySelector('.rubrique')?.innerHTML).toBe('Tableau des Oups !<br>à tirer au d100');
    expect(page.querySelector('[data-place="fenetre/large"] .defile p')?.textContent).toBe('Tirez.');
  });

  it('pose le testeur d’un jet à seuil à gauche, ses dés avant le sceau vide, et la consigne au centre', () => {
    const page = places([{ ...avant, cible: '≤ 21', resultat: '02' }, ligne('consigne', 'Cliquez un adversaire.')]);
    const camp = page.querySelector('[data-place="fenetre/gauche"] [data-primitive="camp"]')!;
    expect(camp.querySelector('[data-portrait="mira"]')).not.toBeNull();
    expect(camp.querySelector('.seuil')?.textContent).toBe('≤ 21');
    expect([...camp.querySelectorAll('[data-primitive="d10"]')].map((e) => e.textContent)).toEqual(['0', '2']);
    expect(camp.querySelector('.sceau.grand.vide')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/centre"] .glose.consigne')?.textContent).toBe('Cliquez un adversaire.');
  });

  it('dit le héros sans dé, son nom suivi de sa marque et ce qu’il tient dessous', () => {
    const page = places([mira([puce('pilonnage', 'Pilonnage', null), ligne('arme', 'Mortier')]), ligne('consigne', 'Cliquez la case.')]);
    const camp = page.querySelector('[data-place="fenetre/gauche"] .camp')!;
    expect(camp.classList.contains('touche')).toBe(false);
    expect(camp.querySelector('.nom-propre .etiquette')?.textContent).toBe('Pilonnage');
    expect(camp.querySelector('.sous-titre')?.textContent).toBe('Mortier');
    expect(camp.querySelector('.des')).toBeNull();
  });

  it('pose l’autre camp touché à droite, sa localisation sur la silhouette, ses Blessures au sceau, et le Critique au centre', () => {
    const touche: Entite = { type: 'entite', id: 'autre/kurt', ton: 'alerte', nom: 'Kurt', elements: [
      { type: 'portrait', id: 'portrait', combattant: 'kurt' }, ligne('atteinte', 'Touché à la tête'), puce('tete', 'Localisation', 'Tête'), puce('blessures', 'Blessures perdues', '2'),
      ligne('issue/0', 'Blessures', 'alerte'), ligne('issue/1', 'perdues', 'alerte'),
    ] };
    const critique: Entite = { type: 'entite', id: 'critique', ton: 'neutre', nom: 'Coup percutant', elements: [ligne('effet', 'Vous obtenez 1 État Sonné.')] };
    const page = places([mira([ligne('critique', 'Critique sur Kurt')]), touche, critique]);
    const droite = page.querySelector('[data-place="fenetre/droite"] .camp.droite.touche')!;
    expect(droite.querySelector('[data-portrait="kurt"]')).not.toBeNull();
    expect(droite.querySelector('.sous-titre')?.textContent).toBe('Touché à la tête');
    expect([...droite.querySelectorAll('.silhouette .zone.touchee')]).toHaveLength(1);
    expect(droite.querySelector('.sceau.grand')?.textContent).toBe('2');
    expect([...droite.querySelectorAll('.issue b')].map((e) => e.textContent)).toEqual(['Blessures', 'perdues']);
    const centre = page.querySelector('[data-place="fenetre/centre"] #critique')!;
    expect(centre.querySelector('.titre')?.textContent).toBe('Coup percutant');
    expect(centre.querySelector('p')?.textContent).toBe('Vous obtenez 1 État Sonné.');
  });

  it('pose le verdict du jet tombé au centre : sur quoi il porte et le dé relancé, son mot, ses conséquences, son DR net, sa phrase, et l’issue que le dé désigne', () => {
    const consequence = { ...puce('consequence/localisation', 'Localisation', 'Corps', null, 'reussite'), icone: 'action/viser' };
    const objet = puce('consequence/objet', 'Objet', '−1', null, 'echec');
    const decide: Entite = { type: 'entite', id: 'enjeu', ton: 'neutre', nom: 'Ce que le Test décide', elements: [puce('issue/0', 'Échec', '+2 Points', null, 'echec'), puce('issue/1', 'Succès', 'aucun')] };
    const page = places([
      ligne('arme', 'Bâton de combat'), ligne('cible', 'Cible : Kurt'), puce('relance', 'relancé', '98'),
      { ...jet, reserves: [{ ...puce('reserve/fortune', 'Chance', '3'), icone: 'interface/etoile' }] }, { ...defense, cible: '≤ 35', resultat: '70', verdict: 'Échec', dr: 'DR −4', ton: 'echec' },
      consequence, objet, ligne('drNet', 'DR net +6'), ligne('issue', 'Mira touche Kurt au corps.'), decide,
    ]);
    expect(page.querySelector('[data-place="fenetre/issue-sous"]')?.textContent).toBe('Bâton de combat · Cible : Kurt · relancé, 98');
    expect(page.querySelector('[data-place="fenetre/issue-sous"] .relance s')?.textContent).toBe('98');
    expect(page.querySelector('[data-place="fenetre/issue-mot"] .mot-du-jet.reussite')?.textContent).toBe('Réussite');
    expect([...page.querySelectorAll('.consequence')].map((e) => [e.className, e.textContent, e.hasAttribute('data-sans-icone')])).toEqual([
      ['consequence gain', 'Corps', false], ['consequence perte', 'Objet−1', true],
    ]);
    expect(page.querySelector('[data-place="fenetre/issue-dr"]')?.textContent).toBe('DR net +6');
    expect(page.querySelector('[data-place="fenetre/issue-phrase"]')?.textContent).toBe('Mira touche Kurt au corps.');
    expect([...page.querySelectorAll('[data-place="fenetre/gauche"] [data-element="jet"][data-id="jet"]')]).toHaveLength(1);
    expect([...page.querySelectorAll('[data-place="fenetre/droite"] [data-element="jet"][data-id="defense"]')]).toHaveLength(1);
    expect([...page.querySelectorAll('.enjeu tr')].map((e) => e.classList.contains('tombee'))).toEqual([true, false]);
    expect(page.querySelector('.en-reserve [data-element="puce"][data-id="reserve/fortune"]')).not.toBeNull();
  });

  it('dit le cumul d’un Test étendu tombé après son DR, en pas', () => {
    const page = places([ligne('sujet', 'Dôme'), jet, { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 5, max: 7, texte: '5 DR sur 7' }, ligne('issue', 'Le Dôme vacille.')]);
    const dr = page.querySelector('[data-place="fenetre/issue-dr"]')!;
    expect(dr.textContent).toBe('DR +1 · 5 DR sur 7');
    expect(dr.querySelector('[data-texte="cumul"]')?.textContent).toBe('5 DR sur 7');
  });

  it('règle chaque d10 du testeur dont la page porte le curseur du résultat qu’il impose, chacun tournant sur ses faces', () => {
    const impose: Entite = { type: 'entite', id: 'resultat', ton: 'neutre', nom: 'Résultat imposé', elements: [{
      type: 'curseur', id: 'jetImposerLeResultat@corruption', ton: 'neutre', libelle: 'Résultat', valeur: 1, min: 1, max: 100, pas: 1, verbe: 'jetImposerLeResultat', arguments: ['corruption'], refus: null,
    }] };
    const page = places([ligne('sujet', 'Influence'), { ...jet, resultat: '01', page: impose }, ligne('issue', 'Mira choisit son résultat.')]);
    const ronds = [...page.querySelectorAll('[data-place="fenetre/gauche"] .de-regle [data-jeu]')].map((e) => jeuDuClic(e as HTMLElement));
    expect(ronds).toEqual([91, 11, 100, 2].map((n) => ({ type: 'jetImposerLeResultat', args: ['corruption', n] })));
  });

  it('avant le dé, montre le testeur par la page de son jet, sa jauge en pas sur son seuil, la nature en cartes courtes et ses réserves au pied', () => {
    const berta = { ...mira([ligne('exposition', 'Exposition modérée'), jauge('corruption', 'Points de Corruption', [2, 6])]), id: 'heros/berta' };
    const nature = choix('jetRegler@corruption#nature', 'Nature', [
      { ...bouton('physique', 'Résistance', { type: 'jetRegler', args: ['corruption', 'nature', 'physique'] }, true), detail: '≤ 45' },
      { ...bouton('spirituelle', 'Calme', { type: 'jetRegler', args: ['corruption', 'nature', 'spirituelle'] }), detail: '≤ 40' },
    ]);
    const page = fenetre({
      ...zones, 'fenetre.corps': [{ ...avant, page: berta, reserves: [puce('reserve/fortune', 'Chance', '2')] }, ligne('nature', 'Nature de la Corruption'), ligne('sorte', 'Test simple')],
      'fenetre.reglages': [nature],
    });
    const camp = page.querySelector('[data-place="fenetre/gauche"] .camp')!;
    expect(camp.querySelector('.sous-titre')?.textContent).toBe('Exposition modérée');
    expect(camp.querySelector('.points')?.textContent).toContain('2 / 6');
    expect(camp.querySelectorAll('.points [data-primitive="rangDePas"] > *').length).toBe(6);
    expect(camp.querySelector('[data-primitive="d10"]')).toBeNull();
    const cartes = [...page.querySelectorAll('.carte.courte')];
    expect(cartes.map((c) => [c.querySelector('.n')?.textContent, c.querySelector('.c')?.textContent, c.classList.contains('armee')])).toEqual([['Résistance', '≤ 45', true], ['Calme', '≤ 40', false]]);
    expect(jeuDuClic(cartes[1] as HTMLElement)).toEqual({ type: 'jetRegler', args: ['corruption', 'nature', 'spirituelle'] });
    expect(page.querySelector('.en-reserve [data-element="puce"][data-id="reserve/fortune"]')).not.toBeNull();
  });

  it('pose un choix sans dé en cartes : l’annonce à gauche, la rubrique du choix sur sa première carte, ce qu’il vise, et chaque carte sa page, la réserve que le choix dépense au pied', () => {
    const annonce: Entite = { type: 'entite', id: 'annonce', ton: 'neutre', nom: 'Round 2', elements: [ligne('sous', 'Mira'), ligne('ordre', 'avant Kurt')] };
    const vise: Entite = { type: 'entite', id: 'autre/kurt', ton: 'neutre', nom: 'Kurt', elements: [{ type: 'portrait', id: 'portrait', combattant: 'kurt' }, ligne('comme', 'Cible')] };
    const valeur = (id: string, nom: string, elements: Element[], presse = false): Bouton => ({
      ...bouton(`fenetreChoisir@debutDuRound#viser/${id}`, nom, { type: 'fenetreChoisir', args: ['debutDuRound', 'viser', id] }, presse),
      page: { type: 'entite', id, ton: id === 'fuir' ? 'alerte' : 'neutre', nom, elements },
    });
    const viser = choix('fenetreChoisir@debutDuRound#viser', 'Viser', [
      valeur('kurt', 'Kurt', [{ type: 'portrait', id: 'portrait', combattant: 'kurt' }, ligne('distance', 'à 6 m'), puce('marque', 'Avantage', '+1')], true),
      valeur('fuir', 'Fuir', [puce('test', 'Athlétisme', '≤ 40')]),
    ]);
    viser.page = { type: 'entite', id: 'depense', ton: 'neutre', nom: 'Dépense', elements: [puce('reserve/fortune', 'Chance', '1')] };
    const page = fenetre({ ...zones, 'fenetre.corps': [annonce, vise], 'fenetre.reglages': [viser] });
    expect(page.querySelector('[data-place="fenetre/gauche"] .annonce .titre')?.textContent).toBe('Round 2');
    expect(page.querySelector('[data-place="fenetre/gauche"] .annonce .sous-titre')?.textContent).toBe('Mira · avant Kurt');
    expect(page.querySelector('[data-place="fenetre/cible"] [data-portrait="kurt"]')).not.toBeNull();
    expect(page.querySelector('[data-place="fenetre/rubrique-1"]')?.textContent).toBe('Viser');
    expect(page.querySelector('[data-place="fenetre/rubrique-2"]')).toBeNull();
    const [kurt, fuir] = [1, 2].map((k) => page.querySelector(`[data-place="fenetre/carte-${k}"] .carte`)!);
    expect(kurt.classList.contains('armee')).toBe(true);
    expect(kurt.querySelector('[data-portrait="kurt"]')?.getAttribute('data-taille')).toBe('moyen');
    expect(kurt.querySelector('.marque-de-carte')?.textContent).toBe('+1 Avantage');
    expect(fuir.classList.contains('funeste')).toBe(true);
    expect(fuir.querySelector('.c')?.textContent).toBe('Athlétisme · ≤ 40');
    expect(jeuDuClic(fuir as HTMLElement)).toEqual({ type: 'fenetreChoisir', args: ['debutDuRound', 'viser', 'fuir'] });
    expect(page.querySelector('.en-reserve [data-element="puce"][data-id="reserve/fortune"]')).not.toBeNull();
  });

  it('écrit ce que le choix du héros coûte en étiquette, sous ce qu’il tient', () => {
    const page = places([mira([ligne('arme', 'Mortier'), ligne('cout', '1 Point de Destin')]), ligne('consigne', 'Choisissez.')]);
    const camp = page.querySelector('[data-place="fenetre/gauche"] .camp')!;
    expect(camp.querySelector('.sous-titre')?.textContent).toBe('Mortier');
    expect(camp.querySelector(':scope > div > .etiquette')?.textContent).toBe('1 Point de Destin');
  });

  it('laisse à la fenêtre du jet ce que sa table ne place pas', () => {
    const page = places([mira([]), ligne('horsDeLaTable', 'Sans place')]);
    expect(page.querySelector('[data-place="fenetre/gauche"] .camp')).toBeNull();
  });
});
