/** Le journal rédige les faits d’un tour, d’un État, d’un lieu et d’un navire. */
import { critiqueLu, critiquesDe } from '../engine/shipCritical.testkit';
import { rangeesDeCritiqueDeCoque } from '../data/schemas/catalogue/shipCriticals';
import { describe, it, expect } from 'vitest';
import { entreeDeCompte } from '../engine/journal';
import {
  entreeDeFait,
  entreeEnPresence,
  faitDeChargement,
  faitDAmelioration,
  faitDEquipage,
  faitDeGages,
  faitDeJauge,
  faitDePossession,
  type Applique,
  type FaitApplique,
} from '../engine/faits';
import { argentEnMots, formatMoney, fromBrass } from '../engine/money';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { appliquerCritiqueDeNavire, type CritiqueDeCoque, type CritiqueDuNavire } from '../engine/shipCritical';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { garanti } from '../lib/garanti';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { inanimateCombatant } from '../engine/inanimate';
import { libelleDeDifficulte, locationLabel } from '../engine/types';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, lireCritiqueDeStructure, type CritiqueDeStructure } from '../engine/structureCritical';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { nomDe } from '../engine/nom';
import { refLabel } from '../data';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { humanizeRefus, jourImperial, libelleDeLEntite, toDate, EMPTY_FLOW } from '../noyau/index';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import type { EntreeDuJournal, SourceDuFait } from '../engine/journal';
import { type CauseDuDeces} from '../engine/types';
import { constaterDeces, entiteDeLaCause } from '../engine/fortune';
import { sortirDeLaRencontre } from '../engine/conditions';
import { redigerLEntree } from './journal';
import { tonDeLEntree } from './recitDuCoup';
import { heros } from '../cobaye.testkit';
import type { RaisonDeLEntree, RaisonDuRetrait } from '../engine/raisonsDePresence';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

describe('le journal rédige un Critique de coque (#4574)', () => {
  const RANGEES = 'rangeesDeCritiqueDeCoque';
  const critique = (sur: Partial<CritiqueDeCoque> = {}): EntreeDuJournal =>
    ({ sorte: 'critiqueDeNavire', critique: { localisation: 'coque', rangee: { category: RANGEES, id: 'coque-abimee' }, ...sur } });
  const coque = () => inanimateCombatant({ id: 'coque', refId: 'diligence', label: 'Coque', bodyShape: 'vehicule', hull: { e: 45, woundsB: 50 } });
  const lignes = (entrees: readonly EntreeDuJournal[]): (string | null)[] => entrees.map(redigerLEntree);
  /** Les rangées de la table maritime livrée, chacune avec sa Localisation. */
  const rangeesMaritimes = rangeesDeCritiqueDeCoque(catalogueDuProcessus()).flatMap(({ document, rangee }) => (document.tables.includes('navire') ? [{ loc: document.localisation.id, rangee }] : []));

  it('chaque forme dit sa Localisation, sa rangée et l’Indice d’Éclats qui s’applique, ponctuée une fois (MDG 70 l.13/45)', () => {
    expect(redigerLEntree(critique())).toBe('Critique de véhicule (coque) : Coque abîmée.');
    expect(redigerLEntree(critique({ eclats: 4 }))).toBe('Critique de véhicule (coque) : Coque abîmée — Éclats 4.');
    expect(redigerLEntree(critique({ rangee: { category: RANGEES, id: 'au-feu-dans-la-cale' } }))).toBe('Critique de véhicule (coque) : Au feu dans la cale !');
    const { loc, rangee } = garanti(rangeesMaritimes.find((r) => r.loc !== 'coque' && !/[!?…]$/.test(r.rangee.label)), 'maritime', 'rangée hors coque sans ponctuation forte');
    expect(redigerLEntree(critique({ localisation: loc, rangee: { category: RANGEES, id: rangee.id } })))
      .toBe(`Critique de véhicule (${refLabel('localisationsDeCoque', { id: loc })}) : ${rangee.label}.`);
    expect(tonDeLEntree(critique())).toBe('neutre');
  });

  it('l’Indice d’Éclats du Critique principal est dit même sans marin exposé (MDG 70 l.13)', () => {
    const { loc, rangee } = garanti(rangeesMaritimes.find((r) => r.rangee.shrapnel), 'maritime', 'rangée à Éclats');
    const marin = combattantDeTest({ id: 'marin', label: 'Marin' });
    for (const [cas, equipage, equipageEpargne] of [['équipage vide', [], undefined], ['équipage épargné', [marin], true]] as const) {
      const tire = critiqueLu('navire', loc, rangee.min ?? null);
      const out = appliquerCritiqueDeNavire(coque(), [...equipage], tire, idsDeTest, null, { shrapnelHit: [], ...(equipageEpargne ? { equipageEpargne } : {}) });
      expect(faitsDe(out.lines).filter((f) => f.genre === 'blessures'), `${cas} : personne n’est touché`).toEqual([]);
      expect(critiquesDeNavireDe(out.lines), cas).toEqual([{ ...tire.critique, eclats: rangee.shrapnel }]);
      expect(lignes(out.lines), cas).toContain(`Critique de véhicule (${refLabel('localisationsDeCoque', { id: loc })}) : ${rangee.label} — Éclats ${rangee.shrapnel}.`);
    }
  });

  it('une seule source : la rangée dite est celle de la table de la coque au tirage', () => {
    const tire = critiqueLu('navire-fluvial', 'coque', null);
    const [premiere] = critiquesDe('navire-fluvial', 'coque').document.entries;
    expect(tire.critique.rangee).toEqual({ category: RANGEES, id: premiere.id });
    expect(redigerLEntree({ sorte: 'critiqueDeNavire', critique: tire.critique })).toContain(`(${refLabel('localisationsDeCoque', { id: 'coque' })}) : ${premiere.label}`);
  });

  it('le coup à l’Équipage se dit sur l’entrée du Critique : marin exposé, repli, station fermée (MDG 68 l.20 ; MSRC 29 l.27, l.51)', () => {
    const tete = redigerLEntree(critique());
    expect(redigerLEntree({ sorte: 'critiqueDeNavire', critique: { localisation: 'equipage', marin: fixtureText('Marin') } })).toBe('Équipage touché : Marin encaisse le coup.');
    expect(redigerLEntree(critique({ repliSansExpose: true }))).toBe(`Coup à l'Équipage qui n'atteint aucun marin : il porte sur coque. ${tete}`);
    expect(redigerLEntree(critique({ stationsFermees: ['cale'] })))
      .toBe(`${tete} Coup à l'Équipage sur ${refLabel('stations', { id: 'cale' })}, que ce véhicule n'a pas : personne n'est touché.`);
  });

  it('la forme refuse une rangée sans sa table et une phrase à la place du Critique', () => {
    // @ts-expect-error le marin exposé ne porte aucune rangée : rien n'est résolu sur la coque (MDG 68 l.20)
    const marinEtRangee: CritiqueDuNavire = { localisation: 'equipage', marin: fixtureText('Marin'), rangee: { category: RANGEES, id: 'rangee-de-test' } };
    // @ts-expect-error un Critique de coque ne nomme aucun marin
    const coqueEtMarin: CritiqueDuNavire = { localisation: 'coque', rangee: { category: RANGEES, id: 'rangee-de-test' }, marin: fixtureText('Marin') };
    expect([marinEtRangee, coqueEtMarin]).toHaveLength(2);
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: CritiqueDuNavire = { localisation: 'coque', rangee: 'rangee-de-test' };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `critiqueDeNavire`
    const phrase: EntreeDuJournal = { sorte: 'critiqueDeNavire', critique: 'Critique de véhicule (coque) : Coque abîmée.' };
    expect([rangee, phrase]).toHaveLength(2);
  });
});

describe('le journal rédige un Critique de Structure (#4574)', () => {
  const critique = (sur: Partial<CritiqueDeStructure> = {}): EntreeDuJournal =>
    ({ sorte: 'critiqueDeStructure', critique: { rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'secouee' }, ...sur } });

  it('chaque forme dit sa rangée, Triviale ou Effondrement, ponctuée une fois (AA 77 l.24-35)', () => {
    expect(redigerLEntree(critique())).toBe('Critique de Structure : Secouée.');
    expect(redigerLEntree(critique({ triviale: true }))).toBe('Critique de Structure : Secouée (Triviale).');
    expect(redigerLEntree(critique({ effondree: true }))).toBe('Critique de Structure : Secouée — Effondrement !');
    expect(tonDeLEntree(critique())).toBe('neutre');
  });

  it('chaque rangée de la table livrée se dit par son libellé, au tirage', () => {
    const cat = catalogueDuProcessus();
    const lignes = tableDesCritiquesDeStructure(cat).map((r) => redigerLEntree({ sorte: 'critiqueDeStructure', critique: lireCritiqueDeStructure(r.min, cat).critique }));
    expect(lignes).toEqual(tableDesCritiquesDeStructure(cat).map((r) => `Critique de Structure : ${r.label}${r.blessures === 'triviale' ? ' (Triviale).' : r.blessures === 'detruite' ? ' — Effondrement !' : '.'}`));
  });

  it('la forme refuse une rangée sans sa table et une phrase à la place du Critique', () => {
    // @ts-expect-error une rangée se désigne dans sa catégorie Codex, jamais par son seul id
    const rangee: CritiqueDeStructure = { rangee: 'secouee' };
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `critiqueDeStructure`
    const phrase: EntreeDuJournal = { sorte: 'critiqueDeStructure', critique: 'Critique de Structure : Secouée.' };
    expect([rangee, phrase]).toHaveLength(2);
  });
});

describe('le journal rédige l’Effondrement d’une Structure et la chute de sa passerelle (#4574)', () => {
  it('chaque forme se dit sur le nom gelé de l’entrée (AA 77 l.33-35)', () => {
    const effondrement: EntreeDuJournal = { sorte: 'effondrementDeStructure', structure: fixtureText('La palissade') };
    const chute: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: false, enVol: false };
    const chuteSansSurface: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: true, enVol: false };
    const pose: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav'), sansSurface: false, enVol: true };
    expect(redigerLEntree(effondrement)).toBe("La palissade s'effondre — une brèche s'ouvre.");
    expect(redigerLEntree(chute)).toBe("La passerelle s'effondre sous Gustav.");
    expect(redigerLEntree(chuteSansSurface)).toBe("La passerelle s'effondre sous Gustav : rien de praticable dessous où se recevoir.");
    expect(redigerLEntree(pose)).toBe("La passerelle s'effondre sous Gustav, qui la quitte en volant.");
    expect([effondrement, chute, chuteSansSurface, pose].map(tonDeLEntree)).toEqual(['neutre', 'neutre', 'neutre', 'neutre']);
  });

  it('la forme refuse une phrase à la place du nom et une chute qui tait sa surface', () => {
    // @ts-expect-error une phrase composée ne se pose pas sur une entrée `effondrementDeStructure`
    const phrase: EntreeDuJournal = { sorte: 'effondrementDeStructure', texte: "La palissade s'effondre — une brèche s'ouvre." };
    // @ts-expect-error le nom d'une Structure est le nom que le groupe en connaît (`PlayerText`), jamais une chaîne nue
    const nu: EntreeDuJournal = { sorte: 'effondrementDeStructure', structure: 'La palissade' };
    // @ts-expect-error une chute de passerelle dit si une surface l'arrête
    const tue: EntreeDuJournal = { sorte: 'chuteDeLaPasserelle', nom: fixtureText('Gustav') };
    expect([phrase, nu, tue]).toHaveLength(3);
  });
});

describe('le journal rédige la pose et la dissipation d’une zone de bataille (#6926 ; LDB 85 l.329)', () => {
  it('C11 : chaque issue, sa phrase et son ton', () => {
    const zone = (libelle: string) => ({ libelle: fixtureText(libelle) });
    const entrees: EntreeDuJournal[] = [
      { sorte: 'zone', zone: zone('Fumée'), issue: 'posee', duree: { rounds: 4 }, bloqueLaVue: true },
      { sorte: 'zone', zone: zone('Mur (fixture)'), issue: 'posee', duree: { rounds: 3 } },
      { sorte: 'zone', zone: zone('Mur (fixture)'), issue: 'dissipee' },
    ];
    expect(entrees.map((e) => [redigerLEntree(e), tonDeLEntree(e)])).toEqual([
      ['Fumée : la zone persiste 4 Rounds — Lignes de vue bloquées.', 'neutre'],
      ['Mur (fixture) : la zone persiste 3 Rounds.', 'neutre'],
      ['Mur (fixture) se dissipe.', 'neutre'],
    ]);
  });
});

describe('le journal rédige les lignes de grappin (MSRC 43 l.68-70 ; EDO 80 l.17)', () => {
  it('chaque fait se dit sur les noms gelés de l’entrée, la coque retenue avec la raison de son refus', () => {
    const grappin = (fait: Extract<EntreeDuJournal, { sorte: 'grappin' }>['fait']): EntreeDuJournal => ({ sorte: 'grappin', fait });
    const barge = nomDe(combattantDeTest({ id: 'mouette', label: 'La Mouette' }));
    const entrees = [
      grappin({ genre: 'tient', nom: fixtureText('Pirate') }),
      grappin({ genre: 'halage', coque: barge, rangees: 2 }),
      grappin({ genre: 'retenue', coque: barge, refus: 'echouage' }),
      grappin({ genre: 'reunies', coque: barge }),
      grappin({ genre: 'rompue', nom: fixtureText('Ligne de grappin (Pirate)') }),
      grappin({ genre: 'echappee' }),
    ];
    expect(entrees.map(redigerLEntree)).toEqual([
      t('grappins.tientSaLigne', { name: 'Pirate' }),
      t('grappins.halage', { ship: barge, n: 2 }),
      t('grappins.halageRetenu', { ship: barge, raison: humanizeRefus({ motif: 'pose', pose: 'echouage', navire: barge }) }),
      t('grappins.reunies', { ship: barge }),
      t('grappins.rompue', { name: 'Ligne de grappin (Pirate)' }),
      t('grappins.echappee'),
    ]);
    expect(new Set(entrees.map(tonDeLEntree))).toEqual(new Set(['neutre']));
  });
});

describe('les faits du tour au journal (MyEdO/game#5585)', () => {
  const camp = { id: 'c', nom: 'Couronne rouge de Grünburg' };
  const tour = (fait: Extract<EntreeDuJournal, { sorte: 'tour' }>['fait']): EntreeDuJournal => ({ sorte: 'tour', fait });

  it('le départ nomme son mode et dit le jour d’arrivée attendu par le formateur de date de l’en-tête, sans redire l’ordre (MyEdO/game#5894)', () => {
    const arrivee = 4 * 1440 + 480;
    const phrase = redigerLEntree(tour({ numero: 10, genre: 'depart', compagnie: camp, vers: { id: 'k', nom: 'Kemperbad' }, mode: { id: 'barge-fluviale', nom: 'Barge fluviale' }, arrivee, origine: 0 }));
    expect(phrase).toBe(`Couronne rouge de Grünburg se met en route (barge fluviale) ; arrivée attendue le ${jourImperial(toDate(arrivee))}.`);
    expect(phrase).toMatch(/attendue le \d+ \S+ \d+ CI\.$/);
  });

  it('l’ordre de l’IA se rédige par le gabarit de son but et nomme sa cible ; sans but, par celui de sa marche (MyEdO/game#5956)', () => {
    const altdorf = { id: 'a', nom: 'Altdorf' };
    const ordre = { numero: 2, genre: 'ordre', compagnie: camp, vers: { id: 'w', nom: 'Walfen' } } as const;
    expect(redigerLEntree(tour({ ...ordre, but: 'defendre', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg entend défendre Altdorf.');
    expect(redigerLEntree(tour({ ...ordre, but: 'conquerir', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg entend conquérir Altdorf.');
    expect(redigerLEntree(tour({ ...ordre, but: 'chasser', cible: altdorf }))).toBe('Tour 2 : Couronne rouge de Grünburg donne la chasse à l’ennemi jusqu’à Altdorf.');
    expect(redigerLEntree(tour(ordre))).toBe('Tour 2 : Couronne rouge de Grünburg marche sur Walfen.');
  });

  it('la rumeur d’une compagnie se rédige sous son nom, et nomme qui la lui a dite (MyEdO/game#7128)', () => {
    const fait = { numero: 3, genre: 'rumeur', compagnie: camp, sujet: { site: { id: 'r', nom: 'Ruines' } } } as const;
    expect(redigerLEntree(tour(fait))).toBe('Couronne rouge de Grünburg entend dire : des ruines que nul n’aurait encore vidées : Ruines.');
    expect(redigerLEntree(tour({ ...fait, de: { id: 'd', nom: 'Défricheurs' } }))).toBe('Couronne rouge de Grünburg apprend de Défricheurs : des ruines que nul n’aurait encore vidées : Ruines.');
  });

  it('la mort d’un membre nomme le mort et sa compagnie (MyEdO/game#5959)', () => {
    expect(redigerLEntree(tour({ numero: 3, genre: 'mort', compagnie: camp, heros: { id: 'h', nom: 'Hanna Vogt' } }))).toBe('Hanna Vogt, de Couronne rouge de Grünburg, meurt.');
  });

  it('chaque « de {lieu} » élide devant une voyelle ; la rencontre en route se date du jour de son croisement (MyEdO/game#5898)', () => {
    const route = [{ id: 'a', nom: 'Altdorf' }, { id: 'o', nom: 'Onling' }] as const;
    const camps = [[{ id: 'l', nom: 'Les Loups' }], [{ id: 'u', nom: 'La meute' }]] as const;
    const minute = 2 * 1440 + 300;
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', route, idDeRoute: 'altdorf-onling', minute, camps }))).toBe(`Sur la route d’Altdorf à Onling, le ${jourImperial(toDate(minute))}, les Loups rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route, vainqueurs: null, origine: 0 }))).toBe('Sur la route d’Altdorf à Onling, la rencontre reste sans issue.');
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route: [route[1], { id: 'k', nom: 'Kemperbad' }], vainqueurs: camps[0], origine: 0 }))).toBe('Sur la route d’Onling à Kemperbad, les Loups l’emportent.');
  });

  it('le bras de fer accorde ses verbes au nombre de compagnies de chaque camp, le perdant cède la place (MyEdO/game#7191)', () => {
    const lieu = { id: 'k', nom: 'Kemperbad' };
    const loups = [{ id: 'l', nom: 'Les Loups' }, { id: 'r', nom: 'Les Renards' }];
    const ours = [{ id: 'u', nom: 'La meute' }];
    const brasDeFer = (camps: readonly [typeof loups, typeof ours], vainqueurs: typeof loups | null) =>
      redigerLEntree(tour({ numero: 1, genre: 'bras-de-fer', lieu, camps, dr: [2, -1], vainqueurs }));
    expect(brasDeFer([loups, ours], loups)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : la meute cède la place.');
    expect(brasDeFer([loups, ours], ours)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : les Loups et les Renards cèdent la place.');
    expect(brasDeFer([ours, loups], ours)).toBe('À Kemperbad, la meute toise les Loups et les Renards (DR 2 contre DR -1) : les Loups et les Renards cèdent la place.');
    expect(brasDeFer([loups, ours], null)).toBe('À Kemperbad, les Loups et les Renards toisent la meute (DR 2 contre DR -1) : aucun ne cède.');
  });

  it('la rencontre et sa victoire accordent leur verbe au nombre de compagnies du camp sujet, au lieu comme en route (MyEdO/game#7191)', () => {
    const lieu = { id: 'k', nom: 'Kemperbad' };
    const route = [{ id: 'a', nom: 'Altdorf' }, { id: 'o', nom: 'Onling' }] as const;
    const loups = [{ id: 'l', nom: 'Les Loups' }, { id: 'r', nom: 'Les Renards' }];
    const ours = [{ id: 'u', nom: 'La meute' }];
    const minute = 2 * 1440 + 300;
    const le = `le ${jourImperial(toDate(minute))}`;
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', lieu, minute, camps: [loups, ours] }))).toBe(`À Kemperbad, ${le}, les Loups et les Renards rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', lieu, minute, camps: [ours, loups] }))).toBe(`À Kemperbad, ${le}, la meute rencontre les Loups et les Renards.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'rencontre', route, idDeRoute: 'altdorf-onling', minute, camps: [loups, ours] }))).toBe(`Sur la route d’Altdorf à Onling, ${le}, les Loups et les Renards rencontrent la meute.`);
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', lieu, vainqueurs: loups, origine: 0 }))).toBe('À Kemperbad, les Loups et les Renards l’emportent.');
    expect(redigerLEntree(tour({ numero: 1, genre: 'issue', route, vainqueurs: loups, origine: 0 }))).toBe('Sur la route d’Altdorf à Onling, les Loups et les Renards l’emportent.');
  });
});

describe('le journal rédige l’entrée dans une Psychologie (#5876)', () => {
  const tombe = (source: SourceDuFait) => redigerLEntree(entreeDeFait({ id: 'h', label: 'H' }, { genre: 'psychologie', cible: 'h', camp: 'groupe', id: 'frenesie', valeur: 1 }, source));
  const geste = { kind: 'action', id: 'frenesie' } as const;

  it('la source se dit entre parenthèses par le libellé que la donnée lui donne, jamais par le nom de son entité', () => {
    const psych = refLabel('psychologies', { id: 'frenesie' });
    expect(tombe({ entite: geste })).toBe(t('op.debutDePsychologie', { name: 'H', psych, src: '' }));
    expect(tombe({ entite: geste, libelle: fixtureText('Source de la fixture') })).toBe(t('op.debutDePsychologie', { name: 'H', psych, src: ' (Source de la fixture)' }));
  });
});

describe('le journal rédige le Trait psychologique accordé envers un individu, et le trauma des cauchemars (#6840 ; ADE II 31 l.5, ADE II 32 l.5 ; VDM 63 l.78 ; LDB 21 l.95)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const animosite = refLabel('psychologies', { id: 'animosite' });
  it.each<[string, FaitApplique, string]>([
    ['envers un Groupe, que la donnée nomme', { genre: 'effet', ...sur, op: { op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { id: 'skaven' } }, valeur: 1 },
      `Cobaye gagne l'état psychologique ${animosite} (${refLabel('groups', { id: 'skaven' })}) (Source du banc).`],
    ['envers un individu, nommé à la naissance du fait', { genre: 'effet', ...sur, op: { op: 'grantPsychTrait', psychType: { id: 'animosite' }, target: { personnage: 'p' } }, valeur: 1, envers: { id: 'p', nom: 'Grogne' } },
      `Cobaye gagne l'état psychologique ${animosite} envers Grogne (Source du banc).`],
    ['les cauchemars', { genre: 'psychologie', ...sur, trauma: 'cauchemars', valeur: 1 },
      'Cobaye est marqué par un trauma : des cauchemars le hanteront chaque nuit (Source du banc).'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige le repas du Talent (LDB 10 l.860, l.911)', () => {
  it.each([
    [true, [], 'Hans trouve de quoi manger, sans entamer les rations.'],
    [true, ['Bert', 'Carl'], 'Hans trouve de quoi manger, et nourrit Bert et Carl, sans entamer les rations.'],
    [false, ['Bert'], 'Hans nourrit Bert, sans entamer les rations.'],
  ])('porteur nourri %s, siens %j', (nourri, siens, texte) => {
    expect(redigerLEntree({ sorte: 'repasDuTalent', porteur: fixtureText('Hans'), nourri, siens: siens.map((n) => fixtureText(n)) })).toBe(texte);
  });
});

describe('le journal rédige la Faveur par son issue, le Niveau de carrière perdu et le Standing par leur raison (LDB 23 l.33, l.137-149 ; CRB 048 l.19-25, l.206)', () => {
  const faveur = { sorte: 'faveur', nom: fixtureText('Cobaye'), niveau: 'majeure', owedTo: fixtureText('un noble') } as const;
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it.each<[string, EntreeDuJournal, string]>([
    ['contractée', { ...faveur, issue: 'contractee' }, 'Cobaye contracte une Faveur majeure envers un noble.'],
    ['acquise', { ...faveur, issue: 'acquise' }, 'Cobaye gagne une Faveur majeure d’un noble.'],
    ['avancée', { ...faveur, issue: 'avancee', progress: 1, required: 2 }, 'Cobaye avance l’acquittement de sa Faveur majeure envers un noble (1/2 Activités consécutives).'],
    ['acquittée', { ...faveur, issue: 'acquittee' }, 'Cobaye s’acquitte de sa Faveur majeure envers un noble.'],
    ['rabaissée', { ...faveur, issue: 'rabaissee' }, 'La Faveur de Cobaye envers un noble descend au niveau majeure.'],
    ['rompue', { ...faveur, issue: 'rompue' }, 'Cobaye rompt sa Faveur majeure envers un noble.'],
    ['rompue au prix d’un Échelon', { ...faveur, issue: 'rompue', statut: { tier: 'argent', standing: 2 } },
      'Cobaye rompt sa Faveur majeure envers un noble — nul ne se fie à un parjure : Statut réduit à Argent 2.'],
    ['Niveau perdu sans Revenus', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 2, raison: 'sansRevenus' }),
      'Cobaye a négligé ses responsabilités (pas de Revenus) : retour au Niveau 2 de sa Carrière.'],
    ['Niveau perdu aux devoirs du rang', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 3, raison: 'chargesDuPouvoir' }),
      'Cobaye a négligé les devoirs de son rang : retour au Niveau 3 de sa Carrière.'],
    ['Niveau perdu au parjure', entreeDeFait(heros(), { genre: 'niveauDeCarriere', ...sur, valeur: -1, niveau: 0, raison: 'parjure' }),
      'Cobaye : la rumeur de sa perfidie se répand, retour au Niveau 0 de sa Carrière.'],
    ['Standing perdu aux devoirs du rang', entreeDeFait(heros(), { genre: 'standing', ...sur, valeur: -1, statut: { tier: 'bronze', standing: 1 }, raison: 'chargesDuPouvoir' }),
      'Cobaye a négligé les devoirs de son rang : un Standing perdu pour de bon (Bronze 1).'],
    ['Standing rendu par les Revenus', entreeDeFait(heros(), { genre: 'standing', ...sur, valeur: 1, statut: { tier: 'bronze', standing: 2 }, raison: 'revenus' }),
      'Cobaye regagne un Standing perdu aux devoirs de son rang (Bronze 2).'],
  ])('%s', (_cas, e, texte) => {
    expect(redigerLEntree(e)).toBe(texte);
  });
});

describe('le journal rédige une désignation, chose par chose (LDB 09 l.34-44 ; LDB 46 l.116 ; VDM 63 l.78)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  it.each<[string, FaitApplique, string]>([
    ['l’emplacement de Compétence', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'creneau', competence: { id: 'athletisme' } } },
      "Cobaye : « Athlétisme » devient le choix de carrière de l'emplacement."],
    ['l’emplacement de Talent', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'creneau', talent: { id: 'beni' } } },
      "Cobaye : « Béni » devient le choix de carrière de l'emplacement."],
    ['le composant lié', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'composant', objet: { id: 'composant-du-banc', nom: fixtureText('Racine du banc') }, sort: { id: 'flechette' } } },
      'Cobaye lie Racine du banc à Fléchette.'],
    ['le Sort copié', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'copie', objet: { id: 'livre-du-banc', nom: fixtureText('Livre du banc') }, sort: { id: 'flechette' } } },
      'Cobaye copie Fléchette dans Livre du banc.'],
    ['la personne', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'personne', personne: { id: 'p', nom: 'Grogne' } } },
      'Source du banc : Grogne est la personne désignée pour Cobaye.'],
    ['le nom d’un navire', { genre: 'designation', ...sur, valeur: 0, designe: { quoi: 'nom', nom: fixtureText('La Sirène') } }, 'Cobaye s’appelle désormais « La Sirène ».'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige une progression acquise, chose par chose, et la dépense de PX signée (#6845)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const acquis = (a: Extract<FaitApplique, { genre: 'acquis' }>['acquis'], horsCarriere?: true): FaitApplique => ({ genre: 'acquis', ...sur, valeur: 1, acquis: a, ...(horsCarriere ? { horsCarriere } : {}) });
  it.each<[string, FaitApplique, string]>([
    ['la Caractéristique hors carrière', acquis({ quoi: 'caracteristique', caracteristique: { id: 'intelligence' } }, true), 'Cobaye : Intelligence +1, hors carrière.'],
    ['la Compétence', acquis({ quoi: 'competence', competence: { id: 'athletisme' } }), 'Cobaye : Athlétisme +1.'],
    ['le Talent et ses sorts au choix', acquis({ quoi: 'talent', talent: { id: 'beni' }, sortsOfferts: 2 }),
      'Cobaye : Talent Béni. 2 au choix inclus — à apprendre (Avancement).'],
    ['le Talent hors carrière', acquis({ quoi: 'talent', talent: { id: 'beni' } }, true), 'Cobaye : Talent Béni, hors carrière.'],
    ['le Talent quitté', acquis({ quoi: 'talentQuitte', talent: { id: 'beni' } }), 'Cobaye se défait du Talent Béni.'],
    ['le Sort et sa remise', acquis({ quoi: 'sort', sort: { id: 'flechette' }, remise: 100 }), 'Cobaye apprend Fléchette, remise de 100 PX — Recherche universitaire.'],
    ['le Sort inclus au Talent', acquis({ quoi: 'sort', sort: { id: 'flechette' }, inclus: true }), 'Cobaye reçoit Fléchette (inclus au Talent).'],
    ['la main secondaire', acquis({ quoi: 'main' }), 'Cobaye entraîne sa main secondaire et réduit son malus de mêlée de 1 DR.'],
    ['la maîtrise d’une arme', acquis({ quoi: 'maitrise', objet: { id: 'arme-du-banc', nom: fixtureText('Arme du banc') } }), 'Cobaye a maîtrisé Arme du banc.'],
    ['la carrière', acquis({ quoi: 'carriere', carriere: { id: 'carriere-du-banc', nom: 'Carrière du banc' }, niveau: 2 }), 'Cobaye change de métier : Carrière du banc, niveau 2.'],
    ['le passage reconnu', acquis({ quoi: 'passage', carriere: { id: 'carriere-du-banc', nom: 'Carrière du banc' }, niveau: 2 }), 'On reconnaît ce que Cobaye a fait : Carrière du banc (niv. 2), à prendre sur sa fiche.'],
    ['le palier de prothèse', acquis({ quoi: 'palier', objet: { id: 'prothese-du-banc', nom: fixtureText('Crochet du banc') }, palier: fixtureText('Palier du banc') }),
      "Cobaye s'entraîne à Crochet du banc — Palier du banc."],
    ['les PX dépensés', { genre: 'px', ...sur, valeur: -100 }, 'Cobaye dépense 100 PX (Source du banc).'],
    ['les PX gagnés', { genre: 'px', ...sur, valeur: 50 }, 'Cobaye gagne 50 PX (Source du banc).'],
  ])('%s', (_cas, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f, { libelle: fixtureText('Source du banc') }))).toBe(texte);
  });
});

describe('le journal rédige l’ouvrage par son étape, le dépôt par son issue et un fait différé par son échéance (CRB 048 l.59, l.64, l.163-169 ; LDB 23 l.74, l.162-170, l.180, l.189 ; ACE 93 l.45-65)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const ouvrage = { genre: 'ouvrage', ...sur, ouvrage: { id: 'ouvrage-du-banc' } } as const;
  const label = refLabel('trappings', { id: 'ouvrage-du-banc' });
  const gravure = { ...ouvrage, ouvrage: { id: 'ouvrage-du-banc', pose: { id: 'rune-de-feu' } } } as const;
  const rune = refLabel('qualities', { id: 'rune-de-feu' });
  const depot = { genre: 'depot', ...sur, montant: 1100 } as const;
  const M = formatMoney(fromBrass(1100));
  it.each<[string, EntreeDuJournal, string]>([
    ['plan achevé', entreeDeFait(heros(), { ...ouvrage, etape: 'planifie', valeur: 1, bonus: 2 }), `Cobaye achève les plans : ${label} (+2 DR à sa Construction).`],
    ['plan manqué', entreeDeFait(heros(), { ...ouvrage, etape: 'planifie', valeur: -1 }), `Cobaye ne parvient pas à achever les plans : ${label}.`],
    ['ouvrage installé', entreeDeFait(heros(), { ...ouvrage, etape: 'engage', valeur: 1, dr: 10, metier: { id: 'metier', spec: 'forgeron' } }),
      `Cobaye installe son ouvrage : ${label} (10 DR à atteindre, ${refLabel('skills', { id: 'metier', spec: 'forgeron' })}).`],
    ['gravure installée', entreeDeFait(heros(), { ...gravure, etape: 'engage', valeur: 1, dr: 10, metier: { id: 'metier', spec: 'forgeron' } }),
      `Cobaye installe son ouvrage : ${label}, ${rune} (10 DR à atteindre, ${refLabel('skills', { id: 'metier', spec: 'forgeron' })}).`],
    ['gravure abandonnée', entreeDeFait(heros(), { ...gravure, etape: 'abandonne', valeur: -1 }), `Cobaye abandonne son ouvrage : ${label}, ${rune}.`],
    ['placement posé', entreeDeFait(heros(), { ...depot, depot: 'investir', indice: 4, valeur: 1 }), `Cobaye investit ${M} (Indice d'intérêts 4 — 4 % de gains, faillite sur ≤ 4).`],
    ['planque posée', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 1 }), `Cobaye planque ${M} (retrait libre — découverte sur ≤ 10).`],
    ['planque dessinée sur une carte', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 1, decouverte: 50 }), `Cobaye planque ${M} (retrait libre — découverte sur ≤ 50).`],
    ['dépôt retiré', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: 0 }), `Cobaye retire son dépôt de ${M}.`],
    ['placement perdu', entreeDeFait(heros(), { ...depot, depot: 'investir', indice: 4, valeur: -1 }), `Cobaye — la banque a fait faillite : perte de ${M} !`],
    ['planque perdue', entreeDeFait(heros(), { ...depot, depot: 'planque', valeur: -1 }), `Cobaye — la planque a été découverte : perte de ${M} !`],
    ['Mécénat perdu', entreeDeFait(heros(), { ...depot, depot: 'mecenat', valeur: -1 }), `Cobaye perd son investissement de mécène (${M}).`],
    ['argent à la clôture', { sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur, valeur: 240 }, nom: fixtureText('Cobaye') },
      `À la clôture de l’interlude : Cobaye gagne ${argentEnMots(fromBrass(240))}.`],
    ['objet au prochain interlude', { sorte: 'differe', echeance: 'prochainInterlude', fait: { genre: 'possession', ...sur, objet: { custom: fixtureText('Épée du banc') }, valeur: 1 }, nom: fixtureText('Cobaye') },
      'Au prochain interlude : Cobaye obtient Épée du banc.'],
    ['reconstitution dans 3 jours', { sorte: 'differe', echeance: { jours: 3 }, fait: { genre: 'presence', ...sur, raison: 'reconstitution', valeur: 1 }, nom: fixtureText('Cobaye') },
      'Dans 3 jours : Cobaye se reconstitue (Effet).'],
    ['appel qui attend la prochaine scène', { sorte: 'differe', echeance: 'prochaineScene', fait: { genre: 'presence', ...sur, raison: 'invocation', valeur: 1 }, nom: fixtureText('Démonette'), source: { libelle: fixtureText('Interférences') } },
      'À la prochaine scène : Démonette entre dans la rencontre, par invocation (Interférences).'],
  ])('%s', (_cas, e, texte) => {
    expect(redigerLEntree(e)).toBe(texte);
  });

  it('Mécénat posé : le Test du retrait est celui que déclare l’Activité de Mécénat du catalogue, sa Compétence à sa Difficulté (ACE 93 l.49)', () => {
    const livre = livreDe(catalogueDuProcessus());
    const source = { book: 'livre-de-base', page: 1 };
    const cat = catalogueDeTest({
      ...livre,
      'skills.json': [...(livre['skills.json'] ?? []), { id: 'competence-du-mecene', type: 'skills', label: 'Compétence du mécène', characteristic: 'intelligence', acces: 'base', specs: [], source }],
      'activities.json': [{ id: 'mecenat-de-fixture', type: 'activities', label: 'Mécénat de fixture', icon: 'scenario/opera', contexts: ['interlude'], temps: { activites: 1 }, flow: { kind: 'test', test: { skill: { id: 'competence-du-mecene' }, difficulty: 'difficile' }, reussite: { kind: 'effet', effet: { type: 'rendreLeMecenat', pct: 100 } }, echec: EMPTY_FLOW }, source }],
    });
    const ambiant = catalogueBranche();
    brancherLeCatalogue(() => cat);
    try {
      expect(redigerLEntree(entreeDeFait(heros(), { ...depot, depot: 'mecenat', valeur: 1 }))).toBe(`Cobaye sponsorise un dramaturge prometteur : ${M} (retrait par Test de Compétence du mécène ${libelleDeDifficulte('difficile', coeurDeLaPartie(cat))}).`);
    } finally {
      brancherLeCatalogue(ambiant === null ? null : () => ambiant);
    }
  });

  it('un fait différé prend le ton de son fait', () => {
    expect(tonDeLEntree({ sorte: 'differe', echeance: 'cloture', fait: { genre: 'argent', ...sur, valeur: 240 }, nom: fixtureText('Cobaye') })).toBe('reussite');
  });
});

describe('le journal rédige la sortie vivante de la rencontre, raison par raison (LDB 17 l.31 ; #215 ; #237)', () => {
  const RAISONS = { reddition: true, prise: true, destin: true, naufrage: true, firstBlood: true, repousse: true, fuite: true, finDInvocation: true, horsDuMonde: true, damnation: true, retourABord: true, poursuite: true, perche: true, parDessusBord: true } as const satisfies Record<RaisonDuRetrait, true>;
  for (const raison of Object.keys(RAISONS) as RaisonDuRetrait[]) {
    it(`${raison} : \`sortirDeLaRencontre\` émet exactement son fait, que le journal dit`, () => {
      const c = heros();
      const a: Applique = [];
      sortirDeLaRencontre(c, raison, null, a);
      expect(a.map((e) => (e.sorte === 'fait' ? e.fait : e))).toEqual([{ genre: 'presence', cible: 'h', camp: 'groupe', raison, valeur: -1 }]);
      expect(c).toMatchObject({ outOfRencontre: true, exitReason: raison });
      expect(redigerLEntree(a[0]!)).toBe(t(`journal.presence.${raison}`, { name: 'Cobaye' }));
    });
  }
});

describe('le journal rédige l’entrée dans la rencontre, raison par raison, par ce qui l’y met', () => {
  const par = (libelle: string) => ({ libelle: fixtureText(libelle) });
  it.each<[RaisonDeLEntree, SourceDuFait | undefined, string]>([
    ['invocation', par('Sort du banc'), 'Cobaye entre dans la rencontre, par invocation (Sort du banc).'],
    ['reconstitution', undefined, 'Cobaye se reconstitue (Effet).'],
    ['abordage', par('La Mouette'), 'Cobaye monte à l’abordage depuis La Mouette.'],
    ['renfort', undefined, 'Cobaye arrive en renfort.'],
    ['assailli', par('Rats du banc'), 'Un membre de l’équipage est attaqué par Rats du banc : Cobaye.'],
    ['rejoint', undefined, 'Cobaye est rattrapé et reprend le combat.'],
  ])('%s', (raison, source, texte) => {
    const e = entreeEnPresence(heros(), raison, source);
    expect(e).toEqual({ sorte: 'fait', fait: { genre: 'presence', cible: 'h', camp: 'groupe', raison, valeur: 1 }, nom: 'Cobaye', ...(source ? { source } : {}) });
    expect(redigerLEntree(e)).toBe(texte);
  });

  it('la réserve d’abordage se compte à part (MDG 79 l.62)', () => {
    expect(redigerLEntree(entreeDeCompte({ flux: 'combat', quoi: 'reserveDAbordage', navire: { id: 'n', nom: fixtureText('La Mouette') }, restant: 16 })))
      .toBe('La Mouette : 16 marins encore en réserve pour l’abordage.');
  });
});

describe('le journal rédige la mort, cause par cause (LDB 18 l.34 ; CRB 038 l.92)', () => {
  const CAUSES = {
    coup: { genre: 'coup', assaillantId: 'e' }, agonie: { genre: 'agonie' }, hemorragie: { genre: 'hemorragie' },
    maladie: { genre: 'maladie', maladieId: 'infection-de-test' }, effet: { genre: 'effet', source: { kind: 'sort', id: 'flechette' } },
    noyade: { genre: 'noyade' }, suffocation: { genre: 'suffocation' }, bannissement: { genre: 'bannissement' }, dissolution: { genre: 'dissolution' },
    captivite: { genre: 'captivite', source: { kind: 'activite', id: 'evasion' } },
  } as const satisfies { [G in CauseDuDeces['genre']]: Extract<CauseDuDeces, { genre: G }> };
  for (const [genre, cause] of Object.entries(CAUSES) as [CauseDuDeces['genre'], CauseDuDeces][]) {
    it(`${genre} : \`constaterDeces\` émet exactement le fait de mort, sourcé à l’entité de la cause, que le journal dit`, () => {
      const c = heros();
      const a: Applique = [];
      constaterDeces(c, cause, null, a);
      const entite = entiteDeLaCause(cause);
      expect(a).toEqual([{ sorte: 'fait', nom: 'Cobaye', fait: { genre: 'mort', cible: 'h', camp: 'groupe', cause: genre, valeur: -1 }, ...(entite ? { source: { entite } } : {}) }]);
      expect(c).toMatchObject({ dead: true, deces: cause });
      expect(redigerLEntree(a[0]!)).toBe(t(`journal.mort.${genre}`, { name: 'Cobaye', src: entite ? t('op.frag.source', { src: libelleDeLEntite(entite) }) : '' }));
    });
  }

  it('l’entité de la cause : la maladie, la source de l’effet, ce qui finit la captivité, rien d’autre', () => {
    expect(Object.values(CAUSES).map((cause) => entiteDeLaCause(cause))).toEqual([
      undefined, undefined, undefined, { kind: 'maladie', id: 'infection-de-test' }, { kind: 'sort', id: 'flechette' }, undefined, undefined, undefined, undefined, { kind: 'activite', id: 'evasion' },
    ]);
  });
});

describe('le journal rédige l’issue d’une maladie, issue par issue (LDB 20 l.10-14, l.166-172, l.194 ; EDOC 052 l.73)', () => {
  const sur = { cible: 'h', camp: 'groupe' } as const;
  const disease = 'Infection de test';
  const vers = 'Purulence de test';
  it.each<[string, FaitApplique, string]>([
    ['contractée', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'contractee', valeur: 1 }, t('journal.maladie.contractee', { name: 'Cobaye', disease })],
    ['déclarée', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'declaree', valeur: 1 }, t('journal.maladie.declaree', { name: 'Cobaye', disease })],
    ['Localisation qui s’aggrave', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'perteLocalisee', echecs: 2, localisation: 'jambeD', valeur: 1 },
      t('journal.maladie.perteLocalisee', { name: 'Cobaye', disease, echecs: 2, localisation: locationLabel('jambeD') })],
    ['Localisation perdue', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'perteLocalisee', echecs: 3, localisation: 'tete', perdue: true, valeur: 1 },
      t('journal.maladie.perteLocalisee.perdue', { name: 'Cobaye', disease, echecs: 3, localisation: locationLabel('tete') })],
    ['guérie', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'guerie', valeur: -1 }, t('journal.maladie.guerie', { name: 'Cobaye', disease })],
    ['aggravée', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'aggravee', vers: 'purulence-de-test', valeur: 1 }, t('journal.maladie.aggravee', { name: 'Cobaye', disease, vers })],
    ['muée', { genre: 'maladie', ...sur, id: 'infection-de-test', issue: 'muee', vers: 'purulence-de-test', valeur: 1 }, t('journal.maladie.muee', { name: 'Cobaye', disease, vers })],
  ])('%s', (_issue, f, texte) => {
    expect(redigerLEntree(entreeDeFait(heros(), f))).toBe(texte);
  });
});

describe('le journal rédige un score du navire, l’effectif de son équipage et une solde impayée (MDG 74 l.13, MDG 77 l.11-20 ; MDG 62 l.38)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const PAS_DE_PAIE = { id: 'pas-de-paie', nom: 'Pas de paie' };
  it.each<[string, FaitApplique, string, string]>([
    ['Moral, facteur et bande', faitDeJauge(coque(), { id: 'moral-d-equipage', nom: 'Moral d’équipage' }, -12, 63, { facteur: PAS_DE_PAIE, bande: { id: 'satisfait', nom: 'Satisfait' } }), 'La Sirène : Moral d’équipage −12 (63) (Pas de paie) — « Satisfait ».', 'echec'],
    ['Humeur de Manann en hausse', faitDeJauge(coque(), { id: 'humeur-de-manann', nom: 'Humeur de Manann' }, 4, 14), 'La Sirène : Humeur de Manann +4 (14).', 'reussite'],
    ['Salissures en hausse, une perte', faitDeJauge(coque(), 'salissures', 1, 2), 'La Sirène : Salissures +1 (niveau 2).', 'echec'],
    ['sabotage qui cesse', faitDeJauge(coque(), 'sabotage', 2, 0), 'La Sirène : sabotage des Tests d’équipage +2 DR (0).', 'reussite'],
    ['altitude perdue', faitDeJauge(coque(), 'altitude', -12, 78), 'La Sirène : altitude −12 pieds (78).', 'echec'],
    ['perte', faitDEquipage(coque(), 'perte', -2, 13, 15), 'La Sirène : l’équipage perd 2 membres (à bord 13 sur 15).', 'echec'],
    ['mort, au rôle', faitDEquipage(coque(), 'mort', -1, 14, 15, { role: { id: 'navigateur', nom: 'Navigateur' } }), 'La Sirène : 1 membre de l’équipage mort (« Navigateur ») (à bord 14 sur 15).', 'echec'],
    ['désertion', faitDEquipage(coque(), 'desertion', -3, 12, 15), 'La Sirène : 3 marins ne sont pas revenus à bord (à bord 12 sur 15).', 'echec'],
    ['tribut', faitDEquipage(coque(), 'tribut', -1, 14, 15), 'La Sirène : 1 marin livré au tribut (à bord 14 sur 15).', 'echec'],
    ['recrue, sa solde', faitDEquipage(coque(), 'recrue', 2, 15, 15, { role: { id: 'mousse', nom: 'Mousse' }, solde: 576 }), 'La Sirène : 2 recrues à l’équipage (« Mousse ») (à bord 15 sur 15) ; solde hebdomadaire 2 CO 8/–.', 'reussite'],
    ['recueilli', faitDEquipage(coque(), 'recueilli', 1, 15, 15), 'La Sirène : 1 marin recueilli sans solde jusqu’au prochain port (à bord 15 sur 15).', 'reussite'],
    ['recueilli à terme', faitDEquipage(coque(), 'recueilli', 1, 15, 15, { jusqua: 0 }), 'La Sirène : 1 marin recueilli sans solde jusqu’au Hexenstag 2512 CI (à bord 15 sur 15).', 'reussite'],
    ['engagé', faitDEquipage(coque(), 'engage', 1, 15, 15), 'La Sirène : 1 marin recueilli rejoint l’équipage pour une paie normale (à bord 15 sur 15).', 'reussite'],
    ['congédié, sa solde', faitDEquipage(coque(), 'congedie', -1, 14, 15, { role: { id: 'mousse', nom: 'Mousse' }, solde: 0 }), 'La Sirène : 1 membre débarqué (« Mousse ») (à bord 14 sur 15) ; solde hebdomadaire 0 sc.', 'echec'],
    ['ajustement', faitDEquipage(coque(), 'ajustement', 3, 15, 15), 'La Sirène : registre de l’équipage +3 (à bord 15 sur 15).', 'reussite'],
    ['solde impayée', faitDeGages(coque(), 0), 'Les gages de La Sirène ne sont pas payés.', 'neutre'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });
});

describe('le journal rédige l’eau et la cargaison d’un porteur, le reste d’un vivre de cale et le port d’une commission (MDG 76 l.9 ; MDG 78 l.33-36, MDG 79 l.169, l.179 ; #6869)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const VIN = { id: 'vin', nom: 'Vin' };
  const CHARRETTE = { id: 'pos-1', nom: 'Charrette' };
  const tempete = { libelle: fixtureText('Tempête') };
  it.each<[string, FaitApplique, string, string]>([
    ['eau embarquée', faitDeChargement(coque(), 'eauDouce', 200, 450), 'La Sirène : +200 L d’eau douce (reste 450 L) (Tempête).', 'reussite'],
    ['eau bue', faitDeChargement(coque(), 'eauDouce', -30, 420), 'La Sirène : −30 L d’eau douce (reste 420 L) (Tempête).', 'echec'],
    ['tonneaux à sec', faitDeChargement(coque(), 'eauDouce', -20, 0), 'La Sirène : −20 L d’eau douce, les tonneaux sont à sec (Tempête).', 'echec'],
    ['lot chargé', faitDeChargement(coque(), 'cargaison', 10, 60, { objet: VIN }), 'La Sirène : +10 Enc de Vin (reste 60 Enc) (Tempête).', 'reussite'],
    ['lot perdu d’une Possession', faitDeChargement(coque(), 'cargaison', -30, 10, { objet: VIN, porteur: CHARRETTE }), 'La Sirène : −30 Enc de Vin (« Charrette ») (reste 10 Enc) (Tempête).', 'echec'],
    ['dernier lot perdu', faitDeChargement(coque(), 'cargaison', -10, 0, { objet: VIN }), 'La Sirène : −10 Enc de Vin, plus aucune cargaison (Tempête).', 'echec'],
    ['vivre de cale, son reste', faitDePossession(coque(), { trapping: 'ration', nom: fixtureText('Ration') }, -9, 3), 'La Sirène perd 9× Ration (reste 3) (Tempête).', 'echec'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait, tempete);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });

  it('la pose d’une commission dit le port qui l’attend', () => {
    const c = coque();
    const pose = (lieu?: { id: string; nom: string }) => entreeDeFait(c, {
      genre: 'effet', cible: c.id, camp: 'groupe', op: { op: 'commission', montant: { brass: 48_000 } }, valeur: 1, ...(lieu ? { lieu } : {}),
    }, tempete);
    expect(redigerLEntree(pose({ id: 'altdorf', nom: 'Altdorf' }))).toBe(redigerLEntree(pose())?.replace(' (Tempête).', ' — Altdorf (Tempête).'));
  });
});

describe('le journal rédige l’Amélioration installée, une réussite, et la commission livrée (MDG 56 l.5 ; MDG 79 l.179 ; #6869)', () => {
  const coque = () => combattantDeTest({ id: 'n', label: 'La Sirène', camp: 'groupe', items: [] });
  const chantier = { libelle: fixtureText('Chantier') };
  it.each<[string, FaitApplique, string, string]>([
    ['une Amélioration', faitDAmelioration(coque(), { id: 'ancre', nom: 'Ancre' }, 1), 'La Sirène : Ancre installée (Chantier).', 'reussite'],
    ['deux unités', faitDAmelioration(coque(), { id: 'cabine', nom: 'Cabine' }, 2), 'La Sirène : Cabine installée ×2 (Chantier).', 'reussite'],
    ['la commission livrée à son port', { genre: 'effet', cible: 'n', camp: 'groupe', op: { op: 'commission', montant: { brass: 48_000 } }, valeur: -1, lieu: { id: 'altdorf', nom: 'Altdorf' } },
      'La Sirène livre le colis — Altdorf (Chantier).', 'neutre'],
  ])('%s', (_, fait, phrase, ton) => {
    const e = entreeDeFait(coque(), fait, chantier);
    expect(redigerLEntree(e)).toBe(phrase);
    expect(tonDeLEntree(e)).toBe(ton);
  });
});
