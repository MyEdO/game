/**
 * LA VUE LIT CE QUE LE JEU LIT (#2898, M4, sondes `distance` et `mvt` du juge promues ; lot C) : la distance d'un
 * combattant à l'actif est celle du ciblage (`distanceDeCombat` : empreinte et relief), et le Mouvement du Tour est celui
 * de la jauge de la console (`mouvementDuTour`). `pastilles-entite` porte une monture dont l'empreinte écarte la distance
 * de combat de la distance de case.
 * La fenêtre nomme les verbes de chaque étape de cascade (`cascade-dome.jsonl`), le jet lancé se lit avant sa
 * confirmation (`attaqueEnCours`), l'aperçu du premier clic, les cases peintes et les entités de l'exploration se
 * lisent ; le journal ne se recopie pas à la défaite (`defaite-dome.jsonl`) et respecte la largeur.
 */
import { entreeDeNarration } from '../../src/engine/journal';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  activeCombatant,
  distanceDeCombat,
  mouvementDuTour,
  sceneMetresPerTile,
  porteesDuTour,
  CLIC_DU_CHAMP,
  cleDuGeste,
  type EntreeDuJournal,
  type GesteDuJeu,
} from '../../src/noyau/index';
import { lireLeFichier, rejouer, type LigneNumerotee, type PartieRejouee } from './partieTexte';
import { nouvelEntete, ouvrirLaPartie } from '../../src/hote/partieDeTest';
import type { Geste } from '../../src/hote/geste';
import { casesAtteignables, projeter as projeterLaPartie } from '../../src/hote/projection';
import { BORNES, borner, ligneDeCombattant, pageDeLaCarte, projeter, rendreLaCarte, rendreLaVue, rendreLeJournal, rendreLesCases } from './vue';
import { fermerLaTable, partie, verbe } from './hote.testkit';
import { t } from '../../src/i18n';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { fixtureText } from '../../src/i18n/fixtureText';
import { attaqueEnCours } from '../../src/noyau/combat/attaqueEnCours';
import { etatInitialDuJeu } from '../../src/noyau/etatInitial';

const CATALOGUE = catalogueDeLaPartie([]);

/** La partie du scénario, son Initiative départagée, sa pause de Round confirmée, puis `gestes` ; fermée après `faire`. */
function auPremierTour(scenario: string, faire: (r: PartieRejouee) => void, ...gestes: Geste[]) {
  const { entete, gestes: ouverture } = lireLeFichier(CATALOGUE, contenuDuCommun.campagnes, partie(scenario, verbe('fenetreValider', 'debutDuRound')).fichier());
  fermerLaTable();
  const r = rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, entete, [...ouverture, ...gestes]);
  enPartie(r, faire);
}

/** La partie committée `nom`, rejouée jusqu'à sa ligne `lignes` (toutes par défaut) ; fermée après `faire`. */
function aLaFixture(nom: string, faire: (r: PartieRejouee) => void, lignes?: number) {
  const texte = readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), nom), 'utf8');
  const { entete, gestes } = lireLeFichier(CATALOGUE, contenuDuCommun.campagnes, lignes === undefined ? texte : `${texte.split('\n').slice(0, lignes).join('\n')}\n`);
  enPartie(rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, entete, gestes), faire);
}

function enPartie(r: PartieRejouee, faire: (r: PartieRejouee) => void) {
  try {
    faire(r);
  } finally {
    r.partie.fermer();
  }
}

describe('la projection lit les lecteurs du jeu', () => {
  it('la distance de chaque combattant est sa distance de combat à l’actif (`distanceDeCombat`)', { timeout: 120_000 }, () => {
    auPremierTour('pastilles-entite', (r) => {
      const etat = r.partie.etat();
      const b = etat.battle!;
      const actif = activeCombatant(b)!;
      const { combattants } = pageDeLaCarte(etat);
      expect(combattants.length, 'témoin : la carte liste les combattants').toBe(b.combatants.length);
      for (const c of combattants) {
        const vrai = distanceDeCombat(etat.scene, actif, b.combatants.find((x) => x.id === c.id)!);
        expect(c.distance, `${c.id} : distance de la vue`).toBe(Number.isFinite(vrai) ? vrai : null);
      }
    });
  });

  it('le Mouvement de l’actif est celui de la jauge (`mouvementDuTour`)', { timeout: 120_000 }, () => {
    auPremierTour('pastilles-entite', (r) => {
      const etat = r.partie.etat();
      const b = etat.battle!;
      const actif = activeCombatant(b)!;
      const jauge = mouvementDuTour(b, actif, sceneMetresPerTile(etat.scene));
      expect(projeter(etat, 1, r.journal.length).combat!.actif!.mouvement).toEqual([jauge.restant, jauge.total]);
    });
  });
});

describe('la fenêtre nomme ses verbes, et le pid qu’ils attendent, à chaque étape de cascade', () => {
  it('l’étape de déviation sur table (`cascade-dome.jsonl`) : les verbes de jet du flux `cascadeTirage`, le pid de l’étape', { timeout: 120_000 }, () => {
    aLaFixture('cascade-dome.jsonl', (r) => {
      const f = projeter(r.partie.etat(), r.gestes.length, r.journal.length).fenetre!;
      expect(f.etape?.interaction, 'témoin : l’étape courante est un tirage sur table').toBe('table');
      expect(f.pid).toBe(f.etape!.id);
      expect(f.gestes.map(cleDuGeste)).toEqual(expect.arrayContaining(['jetLancer@cascadeTirage', 'jetImposerLeResultat@cascadeTirage', 'jetValider@cascade']));
      // La vue replie une ligne trop large en continuations indentées de deux espaces (`BORNES.largeur`).
      expect(rendreLaVue(projeter(r.partie.etat(), r.gestes.length, r.journal.length)).join('\n').split('\n  ').join(' ')).toContain(`verbes (pid ${f.pid}) : jetLancer(flux: "cascadeTirage", pid?: id de rangée) · jetImposerLeResultat(flux: "cascadeTirage", roll: nombre, pid?: id de rangée)`);
      expect(rendreLaVue(projeter(r.partie.etat(), r.gestes.length, r.journal.length)).join('\n'), 'la table se lit avant son tirage').toMatch(/^jet cascadeTirage : \S+ .+ à tirer$/m);
    });
  });
  it('l’étape-jet d’un Test déclenché (`test-declenche-dome.jsonl`) : la vue rend TOUS ses verbes par leur signature, repliés à la largeur', { timeout: 240_000 }, () => {
    aLaFixture('test-declenche-dome.jsonl', (r) => {
      const p = projeter(r.partie.etat(), r.gestes.length, r.journal.length);
      const f = p.fenetre!;
      expect(f.gestes.length, 'témoin : une étape aux gestes nombreux').toBeGreaterThan(8);
      const vue = rendreLaVue(p);
      expect(vue.some((l) => l.endsWith('…')), 'une ligne de la vue est coupée').toBe(false);
      expect(Math.max(...vue.map((l) => l.length))).toBeLessThanOrEqual(BORNES.largeur);
      const lus = vue.join(' ').split(/[\s,:·()]+/);
      // Un geste ouvert se lit par sa signature (son verbe, son flux en valeur), un geste fermé par son identité.
      const lu = (g: GesteDuJeu) => lus.includes(cleDuGeste(g)) || (lus.includes(g.verbe) && (!g.flux || lus.includes(`"${g.flux}"`)));
      expect(f.gestes.filter((g) => !lu(g)).map(cleDuGeste), 'des gestes de la fenêtre manquent à la vue').toEqual([]);
    });
  });
  it('l’étape-jet d’attaque nomme la pose du dé de son flux (`jetImposerLeResultat` sur `cascade`)', { timeout: 120_000 }, () => {
    auPremierTour('dome', (r) => {
      expect(projeter(r.partie.etat(), r.gestes.length, r.journal.length).fenetre!.gestes.map(cleDuGeste)).toEqual(expect.arrayContaining(['jetLancer@cascade', 'jetValider@cascade', 'jetImposerLeResultat@cascade']));
    }, { type: 'armerLIntention', args: ['charge'] }, { type: 'cliquerLaCase', args: [{ x: 7, y: 5 }, 'enemy-enc-dome-1'] });
  });
});

describe('le jet se lit avant sa confirmation', () => {
  it('après `jetLancer@cascade`, la vue rend les rangées du jet (d100, cible, DR), la gagnante et le DR net, ceux de `attaqueEnCours`', { timeout: 120_000 }, () => {
    auPremierTour('dome', (r) => {
      const res = attaqueEnCours(r.partie.etat())!.result!;
      const p = projeter(r.partie.etat(), r.gestes.length, r.journal.length);
      const [jet] = p.jets;
      expect(jet).toMatchObject({ flux: 'cascade', oppose: { drNet: res.netSL } });
      expect(jet.lignes[0]).toMatchObject({ genre: 'test', jet: { d100: res.attackerDetail!.roll, dr: res.attackerDetail!.sl, reussi: res.attackerDetail!.success } });
      expect(jet.lignes).toHaveLength(res.defenderDetail ? 2 : 1);
      expect(rendreLaVue(p).join('\n').split('\n  ').join(' ')).toMatch(/^jet cascade : .* · (gagne : \S+|égalité) · DR net [+-]?\d+$/m);
    }, { type: 'armerLIntention', args: ['charge'] }, { type: 'cliquerLaCase', args: [{ x: 7, y: 5 }, 'enemy-enc-dome-1'] }, { type: 'jetLancer', args: ['cascade', 'attack-jet-0'] });
  });
});

describe('le champ et l’exploration se lisent', () => {
  it('l’aperçu du premier clic : sa case et son coût', { timeout: 120_000 }, () => {
    auPremierTour('siege-enceinte', (r) => {
      expect(rendreLaVue(projeter(r.partie.etat(), r.gestes.length, r.journal.length)).join('\n')).toMatch(/^aperçu : deplacement → \(12,44\) · coût 1/m);
    }, { type: 'cliquerLaCase', args: [{ x: 12, y: 44 }] });
  });
  it('les cases sont celles que le champ peint (`porteesDuTour`), et `cases` les borne', { timeout: 120_000 }, () => {
    auPremierTour('siege-enceinte', (r) => {
      const etat = r.partie.etat();
      const cases = casesAtteignables(etat, true);
      expect(cases.length, 'témoin : l’actif a des cases à marcher').toBe(porteesDuTour(() => etat, true).marche.size);
      expect(rendreLesCases(cases).slice(0, 2)).toEqual([`zones : marche ${cases.length}`, expect.stringMatching(/^marche : \(\d+,\d+\)·\d/)]);
    });
  });
  it('une Course armée : `cases` donne sa zone avant la marche, et la vue nomme le clic du champ qui la commet', { timeout: 120_000 }, () => {
    auPremierTour('dome', (r) => {
      const etat = r.partie.etat();
      const cases = casesAtteignables(etat, true);
      expect(porteesDuTour(() => etat, true).course.size, 'témoin : la Course armée a sa zone').toBeGreaterThan(0);
      expect(cases[0].zone).toBe('course');
      expect(rendreLesCases(cases)[0]).toMatch(/^zones : course \d+ · marche \d+$/);
      const vue = rendreLaVue(projeter(etat, r.gestes.length, r.journal.length)).join(' ');
      expect(vue).toContain(`${CLIC_DU_CHAMP}(`);
      expect(vue).toMatch(/intention armée : course \(un clic du champ la commet\)/);
    }, { type: 'armerLIntention', args: ['course'] });
  });
  it('`carte` en exploration liste les entités et les PNJ de la scène', { timeout: 120_000 }, () => {
    const r = rejouer(CATALOGUE, contenuDuCommun.campagnes, contenuDuCommun, nouvelEntete(CATALOGUE, 'fenetre-ecuries', { graine: 7 }), []);
    enPartie(r, () => {
      const p = projeter(r.partie.etat(), 0, r.journal.length);
      expect(rendreLaCarte(r.partie.etat(), p).join('\n')).toMatch(/homme-de-main · personnage · Homme de main · \(6,1\)/);
      expect(p.exploration!.entites.liste.map((e) => e.id)).toContain('homme-de-main');
    });
  });
});

/** La table d'un seul siège, sans MJ. */
const SEUL = etatInitialDuJeu();

describe('le journal', () => {
  it('la défaite ne recopie pas le journal du combat (`defaite-dome.jsonl`)', { timeout: 240_000 }, () => {
    aLaFixture('defaite-dome.jsonl', (r) => {
      const ouvertures = r.journal.flatMap((l) => (l.ligne.de === 'combat' && l.ligne.evenement.entree.sorte === 'jalon' && l.ligne.evenement.entree.jalon.flux === 'combat'
        && l.ligne.evenement.entree.jalon.moment === 'ouverture' ? [l.ligne.evenement] : []));
      expect(r.partie.etat().battle?.over?.groupe, 'témoin : la partie va jusqu’à la défaite').toBe('defaite');
      expect(ouvertures, 'le journal du combat est recopié après la défaite').toEqual([{ kind: 'round', entree: { sorte: 'jalon', jalon: { flux: 'combat', moment: 'ouverture' } } }]);
      const log = r.partie.etat().battle!.log;
      expect(log.some((e) => e.entree.sorte === 'jet' && 'teste' in e.entree.camp.sujet && e.entree.camp.sujet.teste.skill?.id === 'resistance'), 'la défaite efface du journal du combat les Tests de fin de combat').toBe(true);
      expect(log, 'le journal du combat et ses entrées captées divergent').toHaveLength(r.journal.filter((l) => l.ligne.de === 'combat').length);
    });
  });
  it('une entrée plus haute que la page se lit seule, par ses lignes (`ligne`), jusqu’à la dernière', () => {
    const entree = (n: number, texte: string): LigneNumerotee => ({ n, pas: 1, ligne: { de: 'journal', entree: entreeDeNarration(fixtureText(texte)), heure: 0 }, differee: false });
    const haute = Array.from({ length: 20 }, (_, i) => `l${i}`).join('\n');
    const journal = [entree(0, 'A'), entree(1, haute), entree(2, 'C')];
    expect(rendreLeJournal(SEUL, journal, 0)).toEqual(['0 [pas 1] A', '+2 : `lire {"quoi":"journal","depuis":1}`']);
    const premiere = rendreLeJournal(SEUL, journal, 1);
    expect(premiere[0]).toBe('1 [pas 1] l0');
    const suite = /`lire \{"quoi":"journal","depuis":1,"ligne":(\d+)\}`$/.exec(premiere[premiere.length - 1]);
    expect(suite, premiere.join('\n')).not.toBeNull();
    const m = Number(suite![1]);
    expect(premiere.slice(0, -1).map((l) => l.replace(/^1 \[pas 1\] /, ''))).toEqual(haute.split('\n').slice(0, m));
    expect(rendreLeJournal(SEUL, journal, 1, m)).toEqual([...haute.split('\n').slice(m), '2 [pas 1] C']);
  });
  it('une page se compte en lignes à lire : ce qui arrive loin du groupe ne la vide pas (MyEdO/game#7574)', () => {
    const entree = (n: number, ailleurs: boolean): LigneNumerotee => ({ n, pas: 1, ligne: { de: 'journal', entree: { ...entreeDeNarration(fixtureText(`l${n}`)), ...(ailleurs ? { ailleurs: true as const } : {}) }, heure: 0 }, differee: false });
    const loin = 2 * BORNES.page;
    const journal = Array.from({ length: loin + 2 }, (_, n) => entree(n, n < loin));
    const lues = [`${loin} [pas 1] l${loin}`, `${loin + 1} [pas 1] l${loin + 1}`];
    expect([rendreLeJournal(SEUL, journal, 0), rendreLeJournal(SEUL, journal)]).toEqual([lues, lues]);
    expect(rendreLeJournal(SEUL, journal.slice(0, loin))).toEqual(['journal vide']);
  });
  it('les dés d’une levée se lisent sous leur entrée, un par ligne (MyEdO/game#7529)', () => {
    const de = (roll: number): EntreeDuJournal => ({ sorte: 'de', nom: null, roll, total: roll });
    const journal: LigneNumerotee[] = [{ n: 0, pas: 1, ligne: { de: 'journal', entree: { sorte: 'tirages', qui: fixtureText('Elsa'), entrees: [de(3), de(8)] }, heure: 0 }, differee: false }];
    expect(rendreLeJournal(SEUL, journal)).toEqual(['0 [pas 1] Elsa : 2 tirages de création.', 'Tirage : dé 3, soit 3.', 'Tirage : dé 8, soit 8.']);
  });
  it('un saut de ligne interne se coupe comme une ligne', () => {
    expect(borner(['un\ndeux', 'trois'], 'journal')).toEqual(['un', 'deux', 'trois']);
  });
});

describe('projection des positions', () => {
  it('un combattant porte sa case et sa couche, que l’hôte texte écrit hors du sol', () => {
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const base = partie.etat();
      const [sol, etage] = base.battle!.combatants;
      const combatants = base.battle!.combatants.map((c) => (c.id === sol.id ? { ...c, pos: { x: 2, y: 3 } } : c.id === etage.id ? { ...c, pos: { x: 4, y: 5, z: 1 } } : c));
      const vue = projeterLaPartie({ ...base, battle: { ...base.battle!, combatants } }, 0, 0, { autres: 100, offres: 100, cibles: 100, gestes: 100, entites: 100 });
      const projete = (id: string) => vue.combat!.voisins.liste.find((c) => c.id === id)!;
      expect(projete(sol.id).pos).toEqual([2, 3, 0]);
      expect(projete(etage.id).pos).toEqual([4, 5, 1]);
      expect(ligneDeCombattant(projete(sol.id))).toContain('(2,3)');
      expect(ligneDeCombattant(projete(sol.id))).not.toContain('étage');
      expect(ligneDeCombattant(projete(etage.id))).toContain('(4,5) étage 1');
    } finally {
      partie.fermer();
    }
  });
});

describe('ce que le groupe voit depuis la cour de `siege-enceinte` (#3950)', () => {
  it('`carte` et `fiche` montrent le gobelin visible par la herse et protègent celui que masque la courtine', { timeout: 120_000 }, () => {
    const table = partie('siege-enceinte', verbe('fenetreValider', 'debutDuRound'));
    try {
      const lignes: string[] = [];
      for (let depuis: number | undefined = 0; depuis !== undefined;) {
        const page = table.lire('carte', { depuis }).lignes;
        const suite = /"depuis":(\d+)\}`$/.exec(page[page.length - 1]);
        lignes.push(...(suite ? page.slice(0, -1) : page));
        depuis = suite ? Number(suite[1]) : undefined;
      }
      const vuParLaHerse = 'personnage-7';
      const masqueParLaCourtine = 'personnage-5';
      const listes = lignes.map((l) => l.slice(2).split(' ')[0]);
      expect(listes, 'la carte paginée nomme les témoins en vue').toEqual(expect.arrayContaining([
        'soldat-de-test', 'crew-baliste', 'structure-14-37-N-0', 'structure-15-37-N-0', vuParLaHerse,
      ]));
      expect(listes).not.toContain(masqueParLaCourtine);
      expect(table.lire('fiche', { id: vuParLaHerse }).erreur, 'la fiche du gobelin visible s’ouvre').toBeNull();
      const fiche = table.lire('fiche', { id: masqueParLaCourtine });
      expect([fiche.erreur, fiche.texte], 'la fiche du gobelin que masque la courtine').toEqual(['validation', expect.stringContaining(`fiche : ${t('vision.ficheHorsDeVue')}`)]);
    } finally {
      fermerLaTable();
    }
  });
});
