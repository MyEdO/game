/**
 * LE SIÈGE D'UNE PLACE AU TOUR DE CAMPAGNE (MyEdO/game#7708) : on y campe, on l'affame, on l'assaille, on la délivre, on traite ; ce que l'IA y
 * fait des deux côtés.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { ouvrirLaRencontre } from '../hote/tour';
import { garanti } from '../lib/garanti';
import { BELLIGERANTE, FACTIONS_DES_CRANS, factionDeTest, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { ConditionDeReddition, VivresDUnePlace } from '../engine/siegeDUnePlace';
import { dayIndex } from '../engine/clock';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import {
  ENCEINTE,
  SEMAINE,
  auLieu,
  deJours,
  donnerLAssaut,
  enSaison,
  faits,
  fermer,
  garnison,
  groupeDe,
  noms,
  partie,
  rouverte,
  rouverteAuLieu,
  seigneurDeA,
  sousLesFactionsDeTest,
  tenantEn,
  tour,
} from '../bancDeLaGarde.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { etapeCourante } from './cargaison.testkit';
import { captifsEnJeu } from './captifs';
import { compagnieParId } from './compagnies';
import type { Jeu } from './etat';
import { heros } from './herosDeRencontre.testkit';
import { pourraitAffamer, conduiteDuSiege, refusDuSiege } from './placeAssiegee';
import { refusDuService } from './lieuFlow';
import { refusDeRendre, refusDeSommer } from './siegesDuTour';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { membresDe, plateauDeLaRencontre } from './tourDeCampagne/rencontre';
import { villeDe } from './villes';
import { A, B, CONQUERANTS, D, E, jouerLesOps, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
/** Une faction hostile à la guilde et à la ligue. */
const TIERCE = factionDeTest('tierce-de-fixture');
const LA_TIERCE = { type: 'factions', id: TIERCE, label: 'La tierce', source: { book: 'livre-de-base', page: 1 }, relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'hostile' })) } as const;
sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: 'rancon' }, { ...LA_LIGUE, captifs: 'rancon' }, ...FACTIONS_DES_CRANS, LA_TIERCE]);

const JOUR = deJours(1);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const vivresDe = (o: PartieAuGroupe) => etat(o).postesDesLieux[A as never]?.vivres;
const suites = (o: PartieAuGroupe) => faits(o, 'siege-d-une-place').map((f) => f.suite);
const combats = (o: PartieAuGroupe) => faits(o, 'rencontre').map((f) => f.camps.map((c) => c.map((d) => d.nom)));
/** Les compagnies de `s`, celles de `troupes` à tant d'hommes en nombre. */
const enTroupe = (s: Jeu, troupes: Record<string, number>): Partial<Jeu> => ({ compagnies: s.compagnies.map((c) => (troupes[c.id] ? { ...c, ...garnisonDe(troupes[c.id]) } : c)) });
const garnisonDe = (n: number) => ({ effectif: garnison(n) as Jeu['compagnies'][number]['effectif'] });
/** Les postes de `s`, les vivres de A `vivres`. */
const auxVivres = (s: Jeu, vivres: VivresDUnePlace): Partial<Jeu> => ({ postesDesLieux: { ...s.postesDesLieux, [A]: { ...s.postesDesLieux[A as never], vivres } } });

interface Siege { garde?: number; camp?: number; profil?: string; sous?: NonNullable<Parameters<typeof partie>[1]>; vivres?: Omit<VivresDUnePlace, 'enfermee'> }
/** A, clos, que gardent `garde` soldats de la guilde, assiégé par un capitaine de la ligue et ses hommes, `camp` en tout, un tour passé ; ses vivres `vivres`, s'il les dit. */
function assiegee({ garde = 10, camp = 12, profil, sous = {}, vivres }: Siege = {}): { o: PartieAuGroupe; ligue: string } {
  const neuve = partie({ [A]: garnison(garde), [B]: garnison(1) }, { sous: JOUR, enceintes: [A], ...sous });
  const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, profil);
  const o = rouverte(neuve, (s) => enTroupe(s, { [ligue]: camp - 1 }), sous.sous ?? JOUR);
  tour(o);
  return { o: vivres ? rouverte(o, (s) => auxVivres(s, { ...vivres, enfermee: true }), sous.sous ?? JOUR) : o, ligue };
}

describe('camper devant une enceinte gardée (AA 21 l.261)', () => {
  it('nul combat ; un camp qui vaut la garde ferme les routes, et la place vit sur ses réserves', () => {
    const { o } = assiegee();
    fermer(o, () => {
      expect([combats(o), suites(o), vivresDe(o)]).toEqual([[], ['enfermee'], { rations: 280, enfermee: true }]);
      tour(o);
      expect([suites(o), vivresDe(o)?.rations, auLieu(o, A)]).toEqual([['enfermee'], 270, 10]);
    });
  });

  it('un camp trop faible n’enferme rien ; la règle éteinte, arriver vaut assaut', () => {
    const { o: faible } = assiegee({ camp: 5 }), { o: eteinte } = assiegee({ sous: { regles: { 'affamer-une-place': false } } });
    fermer(faible, () => fermer(eteinte, () => {
      expect([combats(faible), suites(faible), vivresDe(faible)]).toEqual([[], [], undefined]);
      expect([combats(eteinte).length, suites(eteinte)]).toEqual([1, []]);
    }));
  });

  it('levé, le siège rouvre les routes, et la place refait ses réserves', () => {
    const { o, ligue } = assiegee({ vivres: { rations: 50 } });
    const p = rouverte(o, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, position: { lieu: D as never }, assiege: undefined } : c)) }), JOUR);
    fermer(p, () => {
      tour(p);
      expect([suites(p), vivresDe(p)]).toEqual([['enfermee', 'liberee'], { rations: 40 }]);
      tour(p);
      expect(vivresDe(p)).toEqual({ rations: 50 });
    });
  });

  it('nul n’y entre ni n’en sort, hors de qui s’y bat', () => {
    const { o, ligue } = assiegee();
    const [dedans, dehors, neutre] = [poserSous(o, 'Dedans', ['g'], A, GUILDE, undefined), poserSous(o, 'Secours', ['h'], B, GUILDE, undefined), poserSous(o, 'Marchands', ['m'], B, null, undefined)];
    fermer(o, () => {
      const refus = (id: string, de: string, a: string) => refusDuSiege(etat(o), id, de as never, a as never)?.motif;
      expect([refus(dedans, A, B), refus(ligue, A, B), refus(dehors, B, A), refus(neutre, B, A)]).toEqual(['enfermee', undefined, undefined, 'placeFermee']);
      ordonnerAuSiege(o, ligue, { verbe: 'travailler' });
      expect(etat(o).tourDeCampagne!.ordres[ligue], 'le lieu assiégé ne lui donne pas de travail').toBeUndefined();
    });
  });

  it('un lieu ne loge ni ne sert qui l’assiège, ni personne quand il est affamé', () => {
    const { o, ligue } = assiegee({ vivres: { rations: 0, faim: 1 } });
    const dedans = poserSous(o, 'Dedans', ['g'], A, GUILDE, undefined);
    fermer(o, () => {
      const refus = (id: string, category: string) => refusDuService(etat(o), { id: 'service', label: 'Service', category } as never, id as never)?.motif;
      expect([refus(ligue, 'marche'), refus(dedans, 'auberge'), refus(dedans, 'marche')]).toEqual(['devantLaPlace', 'placeAffamee', undefined]);
    });
  });

  it('la maladie prend un homme sur vingt par semaine au camp, un sur dix en hiver', () => {
    const morts = (saison: 'ete' | 'hiver') => {
      const neuve = partie({ [A]: garnison(10) }, { sous: SEMAINE, enceintes: [A] });
      const ligue = poserSous(neuve, 'Ligue', ['l'], A, LIGUE, undefined);
      const o = rouverte(enSaison(neuve, saison, SEMAINE), (s) => enTroupe(s, { [ligue]: 100 }));
      return fermer(o, () => {
        tour(o);
        tour(o);
        return faits(o, 'siege-d-une-place').flatMap((f) => (f.suite === 'maladie' ? [f.hommes] : []));
      });
    };
    expect([morts('ete')[0], morts('hiver')[0]]).toEqual([5, 10]);
  });
});

describe('l’assaut, la sortie et les secours (AA 21 l.261-263 ; EER 071 l.13-19)', () => {
  it('le camp qui assaille force la garde derrière ses murs', () => {
    const { o, ligue } = assiegee({ garde: 3, camp: 60 });
    fermer(o, () => {
      donnerLAssaut(o, ligue);
      expect(combats(o)).toEqual([[['Ligue'], [expect.stringContaining('Garde')]]]);
      expect([tenantEn(o, A), vivresDe(o)?.enfermee]).toEqual([{ faction: { id: LIGUE } }, undefined]);
    });
  });

  it('la sortie se joue en rase campagne ; la garde ne s’y joint que si les siens valent l’assiégeant', () => {
    for (const [dedans, gardeSort] of [[4, true], [1, false]] as const) {
      const { o } = assiegee();
      const guilde = poserSous(o, 'Guilde', noms(dedans, 'g'), A, GUILDE, undefined);
      fermer(o, () => {
        donnerLAssaut(o, guilde);
        const [[lesUns, lesAutres]] = combats(o);
        const camp = lesUns.includes('Guilde') ? lesUns : lesAutres;
        expect(camp.length, `${dedans} dedans`).toBe(gardeSort ? 2 : 1);
      });
    }
  });

  describe('deux camps rivaux assiègent la même place (MyEdO/game#5210)', () => {
    /** La ligue et la tierce, hostiles l'une à l'autre, devant A gardée de trois hommes ; le groupe est de la faction `faction` ; les ordres d'assaut à `assaillants` ;
     *  ce que `lire` rend de la partie, le tour résolu. */
    const auxPortes = <T>(faction: string, assaillants: readonly ('groupe' | 'ligue' | 'tierce')[], lire: (o: PartieAuGroupe, nom: (id: string) => string) => T): T => {
      const o = partie({ [A]: garnison(3) }, { sous: JOUR, enceintes: [A], party: ['meneur', 'second', 'troisieme'].map((id) => heros(id, 40, [])) });
      const { compagnieDuGroupe: groupe } = etat(o);
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: A } } } as never, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: faction } } as never);
      const ids: Record<string, string> = { groupe, ...(faction === LIGUE ? {} : { ligue: poserSous(o, 'Ligue', ['l'], A, LIGUE, undefined) }), tierce: poserSous(o, 'Tierce', noms(3, 't'), A, TIERCE, undefined) };
      return fermer(o, () => {
        for (const [nom, id] of Object.entries(ids)) expect(ordonnerAuSiege(o, id, { verbe: assaillants.includes(nom as never) ? 'assaillir' : 'tenir' }).issue).toBe('appliquee');
        etat(o).ouvrirLeLieu();
        tour(o);
        return lire(o, (id) => Object.keys(ids).find((n) => ids[n] === id) ?? 'garde');
      });
    };
    const rivaux = (faction: string, assaillants: Parameters<typeof auxPortes>[1]) => auxPortes(faction, assaillants, (o, nom) =>
      etat(o).tourDeCampagne!.rencontres.flatMap((r) => ('camps' in r && 'lieu' in r ? [{ camps: r.camps.map((camp) => camp.map(nom)), ...(r.rase ? { rase: true } : {}), plateau: plateauDeLaRencontre(etat(o), r) }] : [])));
    const assaut = (camp: 'groupe' | 'ennemis') => ({ scene: ENCEINTE, rencontre: `assaut-${camp}` });

    it('les deux l’assaillent : trois camps devant l’enceinte, la garde au premier rang ennemi, où elle a sa place dans les murs', () => {
      expect(rivaux(LIGUE, ['groupe', 'tierce'])).toEqual([{ camps: [['groupe'], ['garde'], ['tierce']], plateau: assaut('groupe') }]);
    });

    it('le groupe défend la place contre les deux : il la tient au premier rang, avec sa garde', () => {
      expect(rivaux(GUILDE, ['ligue', 'tierce'])).toEqual([{ camps: [['groupe', 'garde'], ['ligue'], ['tierce']], plateau: assaut('ennemis') }]);
    });

    it.each([[LIGUE, ['groupe', 'tierce'], ['camp-3', 'groupe']], [GUILDE, ['ligue', 'tierce'], ['camp-3']]] as const)('chaque assaillant amène ses béliers, le défenseur laisse les siens (%s)', (faction, assaillants, attendu) => {
      const camps = auxPortes(faction, assaillants, (o) => {
        for (const c of etat(o).compagnies.filter(({ faction: f }) => f === TIERCE || f === faction)) {
          etat(o).ajouterLaPossession({ nature: 'engin', trappingId: 'belier-ade2', ownerId: garanti(membresDe(etat(o), [c.id]).values().next().value, c.id, 'chef'), location: { kind: 'avec-son-proprietaire' }, items: [] });
        }
        const derivee = ouvrirLaRencontre(o, JOUR)!;
        return fermer(derivee, () => garanti(etat(derivee).battle, A, 'bataille').combatants.filter((c) => c.postes?.length).map((c) => c.camp).sort());
      });
      expect(camps).toEqual(attendu);
    });

    it('un seul l’assaille : l’autre regarde ; nul ne l’assaille : les deux rivaux se la disputent en rase campagne', () => {
      expect(rivaux(LIGUE, ['groupe'])).toEqual([{ camps: [['groupe'], ['garde']], plateau: assaut('groupe') }]);
      const [dispute] = rivaux(LIGUE, []);
      expect([dispute.camps, dispute.rase, dispute.plateau?.scene === ENCEINTE]).toEqual([[['groupe'], ['tierce']], true, false]);
    });
  });

  it('des secours qui arrivent livrent bataille à l’assiégeant', () => {
    const { o } = assiegee();
    const guilde = poserSous(o, 'Secours', noms(3, 'g'), B, GUILDE, undefined);
    fermer(o, () => {
      const route = etat(o).worldMap!.routes[0].id;
      expect(ordonnerAuSiege(o, guilde, { verbe: 'deplacer', route, vers: { lieu: A as never }, mode: 'pied' }).issue).toBe('appliquee');
      tour(o);
      expect(combats(o)).toHaveLength(1);
      expect(combats(o)[0].flat()).toEqual(expect.arrayContaining(['Secours', 'Ligue']));
    });
  });
});

describe('la faim (ADE II 27 l.42)', () => {
  it('deux jours sans vivres : le chef retient la garnison autant de jours que son DR, ou elle se rend prisonnière', () => {
    const [tient, cede] = [1, 96].map((de) => {
      const { o } = assiegee({ vivres: { rations: 0, faim: 1 } });
      etat(o);
      lesDesA(5, de, () => tour(o));
      return o;
    });
    fermer(tient, () => fermer(cede, () => {
      const jours = faits(tient, 'siege-d-une-place').flatMap((f) => (f.suite === 'retenue' ? [f.jours] : []))[0];
      expect(jours).toBeGreaterThan(0);
      expect(vivresDe(tient)).toMatchObject({ faim: 2, tenueJusquA: dayIndex(etat(tient).gameTime) + jours });
      expect([suites(cede).slice(-1), tenantEn(cede, A), captifsEnJeu(etat(cede)).map((c) => c.nombre)]).toEqual([['rendue'], { faction: { id: LIGUE } }, [10]]);
    }));
  });

  it('ses captifs mangent à ses réserves, puis s’échappent quand elle n’a plus de vivres', () => {
    const lot = (s: Jeu) => ({ id: 'lot', faction: { id: LIGUE as never }, depuis: s.gameTime, hommes: garnison(5) });
    const avecCaptifs = (vivres: VivresDUnePlace) => {
      const { o } = assiegee({ camp: 20 });
      return rouverte(o, (s) => ({ postesDesLieux: { ...s.postesDesLieux, [A]: { prisonniers: [lot(s)], vivres } } }), JOUR);
    };
    const nourris = avecCaptifs({ rations: 100, enfermee: true }), affames = avecCaptifs({ rations: 0, faim: 1, tenueJusquA: 1e9, enfermee: true });
    fermer(nourris, () => fermer(affames, () => {
      for (const o of [nourris, affames]) tour(o);
      expect([vivresDe(nourris)?.rations, captifsEnJeu(etat(nourris)).length]).toEqual([85, 1]);
      expect([faits(affames, 'prisonniers').map((f) => f.sort), captifsEnJeu(etat(affames)).length]).toEqual([['affames'], 0]);
    }));
  });
});

describe('se rendre (EERC 102 l.45 ; EER 071 l.33)', () => {
  const sommer = (o: PartieAuGroupe, id: string, condition: ConditionDeReddition) => auSiege(o, 'sommerLaPlace', [id, condition] as never);

  it('au joueur qui l’assiège, la garnison dit à quoi elle consent, et l’obtient sans dé', () => {
    const { o, ligue } = assiegee({ vivres: { rations: 60 } });
    fermer(o, () => {
      tour(o);
      expect([suites(o).slice(-1), vivresDe(o)?.offre]).toEqual([['consent'], 'libreSortie']);
      sommer(o, ligue, 'libreSortie');
      expect([suites(o).slice(-1), tenantEn(o, A), auLieu(o, B)], 'sa garnison rentre chez les siens').toEqual([['rendue'], { faction: { id: LIGUE } }, 11]);
      expect([vivresDe(o), compagnieParId(etat(o), ligue)?.assiege]).toEqual([{ rations: 50 }, undefined]);
    });
  });

  it('exiger plus se joue à l’Intimidation contre le Calme, une fois par semaine (LDB 09 l.273)', () => {
    const essai = (deLAssiegeant: number, duCapitaine: number) => {
      const neuve = partie({ [A]: garnison(10), [B]: garnison(1) }, { sous: JOUR, enceintes: [A], party: [heros('meneur', 40, [])] });
      const ligue = groupeDe(neuve);
      jouerLesOps(neuve, { op: 'changerDeFaction', compagnie: { id: ligue }, faction: { id: LIGUE } } as never, { op: 'deplacerCompagnie', compagnie: { id: ligue }, vers: { lieu: { id: A } } } as never);
      const o = rouverteAuLieu(neuve, (s) => ({ ...enTroupe(s, { [ligue]: 11 }), ...auxVivres(s, { rations: 85, enfermee: true }) }), JOUR);
      return fermer(o, () => {
        expect(refusDeSommer(etat(o), ligue, 'libreSortie')).toBeNull();
        lesDesA(5, duCapitaine, () => sommer(o, ligue, 'libreSortie'));
        const { id, kind } = etapeCourante(() => etat(o));
        expect(kind).toBe('sommation');
        etat(o).jetLancer('cascade', id);
        etat(o).jetImposerLeResultat('cascade', deLAssiegeant, id);
        etat(o).jetValider('cascade');
        draineCascade(() => etat(o));
        return [suites(o).slice(-1)[0], refusDeSommer(etat(o), ligue, 'libreSortie')?.motif];
      });
    };
    expect(essai(1, 96)).toEqual(['rendue', 'nAssiegePas']);
    expect(essai(96, 1)).toEqual(['refus', 'sommationRecente']);
  });

  it('au pillage, la caisse de la ville paie le vainqueur, et ses habitants s’en souviennent', () => {
    const G = { label: 'Conseil', sieges: [{ id: 'temple', label: 'Le temple' }] };
    const { o, ligue } = assiegee({ vivres: { rations: 0, faim: 5, tenueJusquA: 1e9 }, sous: { gouvernements: { [A]: G } } });
    const p = rouverte(o, (s) => ({ villes: { [A]: { ...villeDe(s, A as never), caisse: 1e6 } } }), JOUR);
    fermer(p, () => {
      const or = () => compagnieParId(etat(p), ligue)!.reserve.reduce((n, m) => n + toBrass(bourseOf(m.heros)), 0);
      const avant = or();
      sommer(p, ligue, 'pillage');
      const pris = or() - avant;
      expect(pris).toBeGreaterThan(0);
      expect(1e6 - etat(p).villes[A as never]!.caisse).toBe(pris);
      expect([suites(p).slice(-1), captifsEnJeu(etat(p)).map((c) => c.nombre), etat(p).postesDesLieux[A as never]?.jauges?.popularite?.notes]).toEqual([['rendue'], [10], ['lieu-pille']]);
    });
  });

  it('le joueur qui commande la place répond pour elle : il la rend, et les siens sortent', () => {
    const o = seigneurDeA(GUILDE, { sous: JOUR });
    const ligue = poserSous(o, 'Ligue', ['l'], A, LIGUE, 'conquerants');
    const p = rouverteAuLieu(o, (s) => enTroupe(s, { [ligue]: 20 }), JOUR);
    fermer(p, () => {
      const g = groupeDe(p);
      expect(refusDeRendre(etat(p), g, 'libreSortie')).toBeNull();
      auSiege(p, 'rendreLaPlace', [g, 'libreSortie'] as never);
      expect([suites(p), tenantEn(p, A), compagnieParId(etat(p), g)?.vaincue]).toEqual([['rendue'], { faction: { id: LIGUE } }, true]);
      expect(refusDeRendre(etat(p), g, 'libreSortie')?.motif).toBe('lieuNonCommande');
    });
  });

  it('entre deux camps de l’IA, la garnison à bout de vivres se rend sans dé', () => {
    const { o } = assiegee({ profil: 'conquerants', vivres: { rations: 60 }, camp: 15 });
    fermer(o, () => {
      tour(o);
      expect(suites(o).slice(-1)).toEqual(['rendue']);
    });
  });
});

describe('l’IA devant une place (AA 21 l.261-263)', () => {
  it('elle assaille la garde qu’elle vaut derrière ses murs, attend celle qu’elle enferme, et lève un siège qu’elle ne peut tenir', () => {
    const conduite = (camp: number) => {
      const { o, ligue } = assiegee({ camp });
      return fermer(o, () => conduiteDuSiege(etat(o), compagnieParId(etat(o), ligue)!, 0.8));
    };
    expect([20, 12, 5].map(conduite)).toEqual(['assaillir', 'tenir', 'lever']);
  });

  it('des secours trop forts lui font lever le camp', () => {
    const { o, ligue } = assiegee();
    const guilde = poserSous(o, 'Secours', noms(5, 'g'), B, GUILDE, undefined);
    fermer(o, () => {
      const en = (s: Jeu): Jeu => ({ ...s, tourDeCampagne: { ...s.tourDeCampagne!, trajets: { [guilde]: { vers: { lieu: A } } } as never } });
      expect([etat(o), en(etat(o))].map((s) => conduiteDuSiege(s, compagnieParId(s, ligue)!, 0.8))).toEqual(['tenir', 'lever']);
    });
  });

  it('sous `conquetesDeGuerre`, elle ne prend que les places de qui est en guerre avec elle', () => {
    const vise = (faction: string) => {
      const o = partie({ [A]: garnison(1) }, { sous: { ...JOUR, profilsDeCompagnie: { ...JOUR.profilsDeCompagnie, conquerants: { ...CONQUERANTS, ordres: { ...CONQUERANTS.ordres!, conquetesDeGuerre: true } } } } as never });
      const armee = poserSous(o, 'Armée', noms(3, 'l'), E, faction, 'conquerants');
      return fermer(o, () => ordreDeLIA(etat(o), armee).motif?.but);
    };
    expect([LIGUE, BELLIGERANTE].map(vise)).toEqual([undefined, 'conquerir']);
  });

  it('elle vise une place qu’elle peut affamer, maladie comprise', () => {
    const o = partie({ [A]: garnison(10) }, { sous: JOUR, enceintes: [A] });
    const ligue = poserSous(o, 'Ligue', ['l'], D, LIGUE, 'conquerants');
    fermer(o, () => {
      const peut = (n: number) => {
        const s = { ...etat(o), ...enTroupe(etat(o), { [ligue]: n - 1 }) } as Jeu;
        return pourraitAffamer(s, compagnieParId(s, ligue)!, A as never, 10, 10);
      };
      expect([peut(10), peut(14)]).toEqual([false, true]);
    });
  });
});
