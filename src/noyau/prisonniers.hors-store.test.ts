/**
 * LES PRISONNIERS DE GUERRE (MyEdO/game#7707) : un vaincu pris, gardé, nourri, puis rançonné, échangé, enrôlé, livré ou relâché ; ce que
 * l'IA en fait selon sa faction, et ce qu'une compagnie fait pour les siens aux mains de l'ennemi.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { puce } from '../hote/elements';
import { garderEnScene } from '../hote/prisonniers';
import { auSiege } from '../hote/geste.testkit';
import { t } from '../i18n';
import { CONFRERIE, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { fromBrass, toBrass } from '../engine/money';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nourri } from '../engine/privation.testkit';
import type { Combatant } from '../engine/types';
import {
  SEMAINE,
  SOLDAT,
  auLieu,
  deJours,
  donnerLAssaut,
  faits,
  fermer,
  garnison,
  groupeDe,
  noms,
  partie,
  rouverteAuLieu,
  seigneurDeA,
  sousLesFactionsDeTest,
  tour,
} from '../bancDeLaGarde.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { etapeCourante } from './cargaison.testkit';
import { captifsEnJeu, gardiensDe, prixDuCaptif } from './captifs';
import { captifsEnVue } from './captifsEnVue';
import { compagnieParId, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { posteDuHeros } from './chefsDePoste';
import { chefDuPoste } from './garde';
import type { Detenu, LotDePrisonniers } from './etatDesCompagnies';
import type { Jeu } from './etat';
import { fixtureText } from '../i18n/fixtureText';
import { heros } from './herosDeRencontre.testkit';
import { capturerLesVaincus, epargneAuxPertes } from './prisonniers';
import { refusDEchanger, refusDeDecider, refusDeRacheter, refusDeSEvader } from './sortDesCaptifs';
import { villeDe } from './villes';
import { A, B, D, poserSous } from './tourDeCampagne.testkit';
import { draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { testEtendu } from './testEtendu.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: 'rancon' }, { ...LA_LIGUE, captifs: 'enrolement' }, { type: 'factions', id: CONFRERIE, label: 'La confrérie', source: { book: 'livre-de-base', page: 1 }, captifs: 'vente' }]);

const KURT = { garnison: { id: SOLDAT, nom: 'Kurt' } };
const JOUR = deJours(1);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const sorts = (o: PartieAuGroupe) => faits(o, 'prisonniers').map((f) => [f.sort, f.nom ?? f.hommes]);
const captifs = (o: PartieAuGroupe) => captifsEnJeu(etat(o));
const orDe = (h: Combatant) => toBrass(bourseOf(h));

/** Un lot de `nombre` soldats de la faction `faction`, pris depuis `semaines` semaines. */
const lot = (s: Jeu, nombre: number, faction: string, { semaines = 0, id = 'lot', ...reste }: { semaines?: number; id?: string } & Partial<Pick<LotDePrisonniers, 'chef' | 'rancon' | 'essai'>> = {}): LotDePrisonniers =>
  ({ id, faction: { id: faction as never }, depuis: s.gameTime - semaines * 8 * 24 * 60, hommes: garnison(nombre), ...reste });
/** Les postes des lieux de `s`, ces lots gardés à `lieu`. */
const gardesA = (s: Jeu, lieu: string, ...prisonniers: LotDePrisonniers[]): Jeu['postesDesLieux'] => ({ ...s.postesDesLieux, [lieu]: { ...s.postesDesLieux[lieu as never], prisonniers } });
/** Le membre `id` de la réserve de la compagnie `compagnie` devenu captif de guerre à `lieu`, gardé par `gardien`, sinon par le lieu. */
function pris(s: Jeu, compagnie: string, id: string, lieu: string, { gardien, ...reste }: { gardien?: string } & Partial<Detenu> = {}): Pick<Jeu, 'compagnies' | 'detenus' | 'party'> {
  const heros = s.party.find((h) => h.id === id) ?? compagnieParId(s, compagnie)!.reserve.find((m) => m.heros.id === id)!.heros;
  return {
    party: s.party.filter((h) => h.id !== id),
    compagnies: s.compagnies.map((c) => (c.id === compagnie ? { ...c, reserve: c.reserve.filter((m) => m.heros.id !== id) } : c)),
    detenus: [...s.detenus, { heros, compagnie, lieu: { lieu: lieu as never }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime, captif: gardien === undefined ? {} : { gardien }, ...reste }],
  };
}
describe('pris à l’issue d’une rencontre (MyEdO/game#7707)', () => {
  it('la garnison d’une enceinte forcée se rend avec son chef ; d’un lieu ouvert, elle se replie', () => {
    const [clos, ouvert] = [[A], []].map((enceintes) => partie({ [A]: garnison(4), [B]: garnison(3) }, { sous: JOUR, enceintes, chefs: enceintes.length ? { [A]: KURT } : {} }));
    fermer(ouvert, () => {
      donnerLAssaut(clos, poserSous(clos, 'Ligue', noms(24, 'l'), A, LIGUE, undefined));
      tour(ouvert, poserSous(ouvert, 'Ligue', noms(24, 'l'), A, LIGUE, undefined));
      const [chef, hommes] = etat(clos).postesDesLieux[A]!.prisonniers!;
      expect([chef.chef, chef.faction.id, nombreDHommes(chef.hommes)]).toEqual([{ lieu: A, poste: 'garnison', nom: 'Kurt', vie: expect.any(Object) }, GUILDE, 1]);
      const n = nombreDHommes(hommes.hommes);
      expect(sorts(clos), 'la moitié des derniers défenseurs se rend').toEqual([['pris', 'Kurt'], ['pris', n], ['rancon', 'Kurt'], ['rancon', n]]);
      expect(n + faits(clos, 'pertes').filter((f) => f.compagnie.nom.startsWith('Garde')).reduce((m, f) => m + f.hommes, 0)).toBe(4);
      expect([faits(clos, 'garnison-repliee'), auLieu(clos, B)]).toEqual([[], 3]);
      expect(etat(ouvert).postesDesLieux[A]?.prisonniers).toBeUndefined();
      expect(faits(ouvert, 'garnison-repliee')).toHaveLength(1);
      const r = rouverteAuLieu(clos, () => ({}), JOUR);
      expect(etat(r).postesDesLieux[A]!.prisonniers, 'la sauvegarde les garde').toEqual([chef, hommes]);
      r.partie.fermer();
    });
  });

  it('un chef de poste que frappent les pertes est pris vivant, l’homme du rang meurt ; d’une faction sans prisonnier, nul n’est épargné', () => {
    const o = partie({ [A]: garnison(4) }, { sous: JOUR, chefs: { [A]: KURT } });
    fermer(o, () => {
      const ligue = poserSous(o, 'Ligue', noms(2, 'l'), A, LIGUE, undefined), libre = poserSous(o, 'Libre', ['x'], D, null, 'conquerants');
      const s = etat(o);
      const avecChef: Jeu = { ...s, compagnies: s.compagnies.map((c) => (c.id === ligue ? { ...c, reserve: c.reserve.map((m, i) => (i ? m : { ...m, chef: 'garnison' as const })) } : c)) };
      const [l0, l1] = compagnieParId(avecChef, ligue)!.reserve.map((m) => m.heros);
      expect([epargneAuxPertes(avecChef, l0, [groupeDe(o)]), epargneAuxPertes(avecChef, l1, [groupeDe(o)])]).toEqual([false, false]);
      const [x] = compagnieParId(avecChef, libre)!.reserve.map((m) => m.heros);
      const garde = poserSous(o, 'Guilde', ['g'], D, GUILDE, undefined);
      const s2: Jeu = { ...avecChef, compagnies: [...avecChef.compagnies, compagnieParId(etat(o), garde)!] };
      expect([l0, l1].map((h) => epargneAuxPertes(s2, h, [garde]))).toEqual([true, false]);
      expect(epargneAuxPertes(s2, l0, [libre]), 'des bandits ne font pas de prisonniers').toBe(false);
      expect(epargneAuxPertes({ ...s2, compagnies: s2.compagnies.map((c) => (c.id === libre ? { ...c, reserve: c.reserve.map((m) => ({ ...m, chef: 'garnison' as const })) } : c)) }, x, [garde])).toBe(false);
    });
  });
});

describe('les vaincus sans raison', () => {
  it('une bête et un Fabriqué à terre ne se rendent pas (MyEdO/game#5215)', () => {
    const o = partie({ [A]: garnison(4) }, { sous: JOUR });
    fermer(o, () => {
      const guilde = poserSous(o, 'Guilde', ['g'], D, GUILDE, undefined);
      const ligue = poserSous(o, 'Ligue', ['homme', 'chien', 'golem'], D, LIGUE, 'conquerants');
      const natures: Record<string, Partial<Combatant>> = { chien: { traits: [{ id: 'bestial' }] as never }, golem: { traits: [{ id: 'fabrique' }] as never } };
      const aTerre = compagnieParId(etat(o), ligue)!.reserve.map((m) => ({ ...m, heros: { ...m.heros, ...natures[m.heros.id], wounds: { ...m.heros.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] } }));
      let s = { ...etat(o), compagnies: etat(o).compagnies.map((c) => (c.id === ligue ? { ...c, reserve: aTerre } : c)) } as ReturnType<Parameters<typeof capturerLesVaincus>[0]>;
      capturerLesVaincus(() => s, (x) => { s = { ...s, ...(typeof x === 'function' ? x(s) : x) }; }, [guilde as never], [ligue as never], new Set());
      expect(s.detenus.map((d) => d.heros.id)).toEqual(['homme']);
    });
  });
});

describe('une troupe dont le chef est pris', () => {
  it('ses hommes rentrent chez les leurs ; elle l’attend', () => {
    const o = partie({ [D]: garnison(5) }, { sous: JOUR, tenants: { [D]: LIGUE } });
    const ligue = poserSous(o, 'Ligue', ['l'], D, LIGUE, 'conquerants');
    const p = rouverteAuLieu(o, (s) => {
      const captif = pris(s, ligue, 'l', A);
      return { ...captif, compagnies: captif.compagnies.map((c) => (c.id === ligue ? { ...c, effectif: garnison(3) as typeof c.effectif } : c)) };
    }, JOUR);
    fermer(p, () => {
      tour(p);
      expect([compagnieParId(etat(p), ligue)?.effectif, auLieu(p, D)]).toEqual([undefined, 8]);
      expect(compagnieParId(etat(p), ligue)).toBeDefined();
    });
  });
});

describe('le poste d’un héros pris', () => {
  it('le héros qui le tenait est captif : son poste est vacant', () => {
    const o = seigneurDeA(GUILDE, { sous: JOUR, or: 5, party: [heros('meneur', 40, []), heros('chef', 40, [])] });
    const p = rouverteAuLieu(o, (s) => ({ ...pris(s, groupeDe(o), 'chef', D), postesDesLieux: { ...s.postesDesLieux, [A]: { chefs: { garnison: { id: SOLDAT, heros: { id: 'chef' } } } } } as never }), JOUR);
    expect(posteDuHeros(etat(p), 'chef')).toBeDefined();
    fermer(p, () => {
      tour(p);
      expect(chefDuPoste(etat(p), A, 'garnison')?.vacantDepuis).toBeDefined();
    });
  });
});

describe('gardés et nourris', () => {
  it('un homme en garde cinq : les autres s’évadent et rentrent chez les leurs ; sans argent pour leur pain, tous partent', () => {
    const o = rouverteAuLieu(seigneurDeA(GUILDE, { hommes: 1, or: 50, sous: JOUR }), (s) => ({ postesDesLieux: gardesA(s, A, lot(s, 14, LIGUE)) }), JOUR);
    const pauvre = rouverteAuLieu(seigneurDeA(GUILDE, { hommes: 10, sous: JOUR }), (s) => ({ postesDesLieux: gardesA(s, A, lot(s, 4, LIGUE)) }), JOUR);
    fermer(o, () => fermer(pauvre, () => {
      const avant = orDe(etat(o).party[0]);
      tour(o, groupeDe(o));
      tour(pauvre, groupeDe(pauvre));
      expect([sorts(o), captifs(o).map((c) => c.nombre)], 'un garnisaire et le meneur').toEqual([[['evades', 4]], [10]]);
      expect(avant - orDe(etat(o).party[0]), 'dix rations').toBe(10 * 10);
      expect([sorts(pauvre), captifs(pauvre)]).toEqual([[['affames', 4]], []]);
    }));
  });

  it('un homme ne garde pas deux fois : celui qui tient les captifs de sa compagnie manque à ceux du lieu', () => {
    const o = seigneurDeA(GUILDE, { hommes: 1 });
    const ligue = poserSous(o, 'Ligue', ['l'], D, LIGUE, 'conquerants');
    fermer(o, () => {
      const [duLieu, duGroupe] = [{ lieu: A as never }, { lieu: A as never, gardien: groupeDe(o) as never }];
      expect([gardiensDe(etat(o), duLieu), gardiensDe(etat(o), duGroupe)]).toEqual([2, 1]);
      expect(gardiensDe({ ...etat(o), ...pris(etat(o), ligue, 'l', A, { gardien: groupeDe(o) }) }, duLieu)).toBe(1);
    });
  });

  it('un lieu repris par les leurs les délivre, et le chef reprend son poste sur son successeur', () => {
    const o = rouverteAuLieu(partie({ [A]: garnison(6) }, { sous: JOUR, chefs: { [A]: { garnison: { id: SOLDAT, nom: 'Jost' } } } }), (s) => ({
      postesDesLieux: gardesA(s, A, lot(s, 1, GUILDE, { chef: { lieu: A as never, poste: 'garnison', nom: 'Kurt' } }), lot(s, 3, GUILDE, { id: 'rang' })),
    }), JOUR);
    fermer(o, () => {
      const avant = auLieu(o, A);
      tour(o);
      expect(sorts(o)).toEqual([['delivres', 'Kurt'], ['delivres', 3]]);
      expect([chefDuPoste(etat(o), A, 'garnison')?.nom, auLieu(o, A) - avant]).toEqual(['Kurt', 4]);
    });
  });
});

describe('ce que l’IA fait des captifs', () => {
  const chezLaGuilde = (semaines: number, f: (s: Jeu) => Partial<Jeu> = () => ({})) =>
    rouverteAuLieu(partie({ [A]: garnison(10), [D]: garnison(5) }, { tenants: { [D]: LIGUE } }), (s) => ({ postesDesLieux: gardesA(s, A, lot(s, 6, LIGUE, { semaines })), ...f(s) }), SEMAINE);

  it('elle demande rançon, puis relâche au bout de quatre semaines ceux que nul ne rachète ; une faction qui enrôle les prend dans ses rangs', () => {
    const o = chezLaGuilde(0), vieux = chezLaGuilde(4);
    const enrole = partie({ [D]: garnison(10) }, { tenants: { [D]: LIGUE } });
    const ligue = poserSous(enrole, 'Ligue', ['l'], D, LIGUE, 'conquerants');
    const guilde = poserSous(enrole, 'Guilde', ['g', 'h'], A, GUILDE, 'conquerants');
    const e = rouverteAuLieu(enrole, (s) => ({ ...pris(s, guilde, 'g', D, { gardien: ligue, depuis: s.gameTime - 4 * 8 * 24 * 60 }), postesDesLieux: gardesA(s, D, lot(s, 6, GUILDE, { semaines: 4 })) }));
    fermer(o, () => fermer(vieux, () => fermer(e, () => {
      tour(o);
      expect([sorts(o), captifs(o)[0].rancon]).toEqual([[['rancon', 6]], prixDuCaptif(etat(o), captifs(o)[0])]);
      const avant = auLieu(vieux, D);
      tour(vieux);
      expect([sorts(vieux), captifs(vieux), auLieu(vieux, D) - avant]).toEqual([[['relaches', 6]], [], 6]);
      const hommes = auLieu(e, D);
      tour(e);
      expect([sorts(e), captifs(e), auLieu(e, D) - hommes]).toEqual([[['enroles', 'Héros g'], ['enroles', 6]], [], 6]);
      expect(compagnieParId(etat(e), ligue)!.reserve.map((m) => m.heros.label), 'qui la suit porte ses couleurs').toEqual(['Héros l', 'Héros g']);
    })));
  });

  describe('d’une faction qui finit leur captivité par une Activité', () => {
    const VENTE = {
      type: 'activities', id: 'vente-de-test', label: 'Vente', source: LA_GUILDE.source, contexts: [], temps: { activites: 0 },
      flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'money', montant: { brass: 100 } }] } },
    };
    sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: { voies: [VENTE.id] } }, LA_LIGUE], { 'activities.json': [VENTE] });

    it('elle demande rançon aussi, puis au bout de quatre semaines la mène : un lot s’éteint, un membre est perdu pour les siens (MyEdO/game#5215)', () => {
      const p = partie({ [A]: garnison(10), [D]: garnison(5) }, { tenants: { [D]: LIGUE } });
      const ligue = poserSous(p, 'Ligue', ['l', 'm'], D, LIGUE, 'conquerants');
      const o = rouverteAuLieu(p, (s) => ({ ...pris(s, ligue, 'l', A, { depuis: s.gameTime - 4 * 8 * 24 * 60 }), postesDesLieux: gardesA(s, A, lot(s, 6, LIGUE, { semaines: 4 }), lot(s, 2, LIGUE, { id: 'neuf' })) }), SEMAINE);
      fermer(o, () => {
        const avant = auLieu(o, D);
        tour(o);
        expect(sorts(o)).toEqual(expect.arrayContaining([['voie', 'Héros l'], ['voie', 6], ['rancon', 2]]));
        expect([captifs(o).map((c) => c.nombre), auLieu(o, D) - avant]).toEqual([[2], 0]);
        expect(compagnieParId(etat(o), ligue)!.reserve.filter((m) => m.heros.dead).map((m) => [m.heros.label, m.heros.deces?.genre])).toEqual([['Héros l', 'captivite']]);
      });
    });
  });

  describe('une faction qui les vend (Lustria 39 l.49, MyEdO/game#8019)', () => {
    /** Aux mains de la confrérie au lieu D depuis `semaines` semaines : `pris`, du joueur ; `g`, de la guilde, et sa mule ; `prete`, du joueur, détaché à la guilde ; six hommes de la guilde. */
    const chezLaConfrerie = (semaines: number) => {
      const o = partie({ [D]: garnison(20) }, { tenants: { [D]: CONFRERIE }, party: [heros('meneur', 40, []), heros('pris', 40, []), { ...heros('prete', 40, []), gages: { payeeJusqua: 99, detacheDe: ID_DE_LA_COMPAGNIE_DU_GROUPE } }] });
      const gardien = poserSous(o, 'Confrérie', ['c'], D, CONFRERIE, 'conquerants');
      const guilde = poserSous(o, 'Guilde', ['g', 'h'], A, GUILDE, 'conquerants');
      return rouverteAuLieu(o, (s) => {
        const captif = { gardien, depuis: s.gameTime - semaines * 8 * 24 * 60 };
        const retenus = ([[groupeDe(o), 'pris'], [guilde, 'g'], [guilde, 'prete']] as const).reduce((x, [compagnie, id]) => ({ ...x, ...pris(x, compagnie, id, D, captif) }), s as Jeu);
        return {
          ...retenus, postesDesLieux: gardesA(s, D, lot(s, 6, GUILDE, { semaines })),
          possessions: [...s.possessions, { uid: 'mule-de-g', ownerId: 'g', nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as never],
          worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === D ? { ...p, services: [{ id: 'maitre', kind: { id: 'maison-de-maitre' }, label: fixtureText('Le maître') }] as never } : p)) },
        };
      });
    };
    const note = (o: PartieAuGroupe) => garderEnScene(etat(o), { service: 'siens' });

    it('n’en demande pas rançon, et le dit à qui attend le sien', () => {
      const o = chezLaConfrerie(1);
      fermer(o, () => {
        expect(captifsEnVue(etat(o))!.siens!.recours.sansRancon).toEqual({ vente: true, jours: 3 * 8 });
        expect(JSON.stringify(note(o))).toContain(JSON.stringify(puce('renvoi', t('ecran.prisonniers.venduDans'), '3 semaines')));
        tour(o);
        expect([sorts(o), captifs(o).map((c) => c.rancon)]).toEqual([[], captifs(o).map(() => undefined)]);
        expect(captifs(o)).toHaveLength(4);
      });
    });

    it('au bout de quatre semaines, la troupe et le membre d’une compagnie de l’IA quittent la partie avec leurs biens ; les héros du joueur, même détachés, servent un maître pour leur prix', () => {
      const o = chezLaConfrerie(4);
      fermer(o, () => {
        const prix = (id: string) => prixDuCaptif(etat(o), captifs(o).find((c) => c.id === id)!);
        const attendus = ['pris', 'prete'].map((id) => [id, 'maitre', prix(id)]);
        tour(o);
        expect(sorts(o).map(([sort]) => sort)).toEqual(['vendus', 'vendus', 'vendus', 'vendus']);
        expect(captifs(o)).toEqual([]);
        expect(etat(o).detenus.map((d) => [d.heros.id, 'geole' in d && d.geole, 'amende' in d && d.amende])).toEqual(attendus);
        const enReserve = etat(o).compagnies.flatMap((c) => c.reserve.map((m) => m.heros.id));
        expect([enReserve.includes('h'), enReserve.includes('g'), etat(o).possessions.some((p) => p.uid === 'mule-de-g')]).toEqual([true, false, false]);
      });
    });
  });

  it('deux factions qui se tiennent chacune des hommes les échangent', () => {
    const o = chezLaGuilde(0);
    const p = rouverteAuLieu(o, (s) => ({ postesDesLieux: gardesA({ ...s, postesDesLieux: gardesA(s, A, lot(s, 6, LIGUE)) }, D, lot(s, 2, GUILDE, { id: 'autre' })) }));
    fermer(p, () => {
      tour(p);
      expect([sorts(p), captifs(p)]).toEqual([[['echanges', 6], ['echanges', 2]], []]);
    });
  });

  it('une ville de leur faction paie leur rançon à celle qui les garde', () => {
    const G = { label: 'Conseil', sieges: [{ id: 'temple', label: 'Le temple' }] };
    const avec = (caisse: number) => {
      const o = partie({ [A]: garnison(10), [D]: garnison(5) }, { tenants: { [D]: LIGUE }, gouvernements: { [D]: G } });
      const s = etat(o);
      return rouverteAuLieu(o, () => ({ postesDesLieux: gardesA(s, A, lot(s, 6, LIGUE, { rancon: 500 })), villes: { [D]: { ...villeDe(s, D as never), caisse } } }));
    };
    const [riche, pauvre] = [avec(1e6), avec(0)];
    fermer(riche, () => fermer(pauvre, () => {
      for (const o of [riche, pauvre]) tour(o);
      expect([sorts(riche), sorts(pauvre)]).toEqual([[['rachetes', 6]], []]);
      expect(captifs(pauvre)).toHaveLength(1);
    }));
  });
});

describe('ce qu’un joueur décide d’un captif', () => {
  const LOT = (s: Jeu) => ({ postesDesLieux: gardesA(s, A, lot(s, 6, LIGUE)) });
  /** Une bande de la Ligue, que l'IA mène, riche de `or` couronnes. */
  const bandeRiche = (o: PartieAuGroupe, or: number) => {
    const id = poserSous(o, 'Ligue', ['l'], D, LIGUE, 'conquerants');
    return (s: Jeu): Partial<Jeu> => ({ ...LOT(s), compagnies: s.compagnies.map((c) => (c.id === id ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: withBourseMoney(m.heros, fromBrass(or * 240), idsDeTest) })) } : c)) });
  };
  const dire = (o: PartieAuGroupe, sort: string, id = 'lot') => auSiege(o, 'deciderDuCaptif', [groupeDe(o), id, sort] as never);

  it('rançonner, libérer ; hors de sa garde, une rançon déjà demandée ou que les siens ne peuvent payer, ou une justice sans délit se refusent', () => {
    let pauvre = seigneurDeA(GUILDE);
    fermer(pauvre = rouverteAuLieu(pauvre, bandeRiche(pauvre, 0)), () => expect(refusDeDecider(etat(pauvre), groupeDe(pauvre), 'lot', 'rancon')).toEqual({ motif: 'siensSansArgent' }));
    const riche = seigneurDeA(GUILDE);
    const o = rouverteAuLieu(riche, bandeRiche(riche, 30));
    fermer(o, () => {
      const g = groupeDe(o);
      expect([refusDeDecider(etat(o), g, 'inconnu', 'rancon'), refusDeDecider(etat(o), g, 'lot', 'justice')]).toEqual([{ motif: 'captifHorsDePortee' }, { motif: 'captifSansDelit' }]);
      dire(o, 'rancon');
      expect([sorts(o), refusDeDecider(etat(o), g, 'lot', 'rancon')]).toEqual([[['rancon', 6]], { motif: 'ranconDemandee' }]);
      dire(o, 'liberation');
      expect([captifs(o), sorts(o).slice(-1)[0]]).toEqual([[], ['relaches', 6]]);
    });
  });

  it.each([[1, 4, 'enroles'], [96, 0, 'fideles']] as const)('enrôler, Commandement contre Calme : au jet %i, %i hommes entrent (LDB 09 l.124)', (de, entres, sort) => {
    const o = rouverteAuLieu(seigneurDeA(GUILDE, { or: 20, party: [heros('meneur', 40, [], { characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, endurance: 40, force: 40, sociabilite: 40 } } as never)] }), LOT);
    fermer(o, () => {
      lesDesA(5, 50, () => dire(o, 'enrolement'));
      const { id, kind } = etapeCourante(() => etat(o));
      expect(kind).toBe('enrolement');
      etat(o).jetLancer('cascade', id);
      etat(o).jetImposerLeResultat('cascade', de, id);
      etat(o).jetValider('cascade');
      draineCascade(() => etat(o));
      const recrues = nombreDHommes(compagnieParId(etat(o), groupeDe(o))!.effectif);
      expect(sorts(o)).toEqual([[sort, entres ? recrues : 6]]);
      expect(recrues).toBeGreaterThanOrEqual(entres);
      expect(captifs(o)[0]?.nombre ?? 0).toBe(6 - recrues);
      if (!entres) expect(refusDeDecider(etat(o), groupeDe(o), 'lot', 'enrolement')).toEqual({ motif: 'essaiRecent' });
    });
  });

  it('échanger contre un des siens : à valeur au moins égale, et des mains de l’IA', () => {
    const echange = (nombre: number) => {
      const o = seigneurDeA(GUILDE, { party: [heros('meneur', 40, []), heros('pris', 40, [], { career: 'noble', careerLevel: 1 } as never)] });
      return rouverteAuLieu(o, (s) => ({ ...pris(s, groupeDe(o), 'pris', D), postesDesLieux: gardesA(s, A, lot(s, nombre, LIGUE)) }));
    };
    const [juste, maigre] = [echange(12), echange(1)];
    fermer(juste, () => fermer(maigre, () => {
      expect(refusDEchanger(etat(maigre), groupeDe(maigre), 'lot', 'pris')).toEqual({ motif: 'echangeInegal' });
      expect(refusDEchanger(etat(juste), groupeDe(juste), 'lot', 'lot')).toEqual({ motif: 'captifDesAutres' });
      auSiege(juste, 'echangerDesCaptifs', [groupeDe(juste), 'lot', 'pris'] as never);
      expect([captifs(juste), etat(juste).party.map((h) => h.id), sorts(juste)]).toEqual([[], ['meneur', 'pris'], [['echanges', 12], ['echanges', 'pris']]]);
    }));
  });

  it('livrer à la justice celui que cherche un mandat : la prime est versée, et rien ne le garde plus en captif', () => {
    const o = seigneurDeA(GUILDE, { veilleurs: 2 });
    const ligue = poserSous(o, 'Ligue', ['l', 'm'], D, LIGUE, 'conquerants');
    const p = rouverteAuLieu(o, (s) => {
      const mandat = { lieu: A, gravite: 'grave', vivant: 1000, mort: 500 };
      const avec = pris(s, ligue, 'l', A);
      return { ...avec, detenus: avec.detenus.map((d) => ({ ...d, heros: { ...d.heros, casier: { mandats: [mandat] } as never } })) };
    });
    fermer(p, () => {
      expect(refusDeDecider(etat(p), groupeDe(p), 'l', 'justice')).toBeNull();
      const avant = orDe(etat(p).party[0]);
      dire(p, 'justice', 'l');
      draineCascade(() => etat(p));
      expect([orDe(etat(p).party[0]) - avant, sorts(p)[0], captifs(p)]).toEqual([1000, ['livres', 'Héros l'], []]);
    });
  });

  it.each([['mineur', 'd’une correction qui le tue', 10, 100, 0], ['odieux', 'au bûcher, sa peine purgée', 3, 97, 8]] as const)('livré pour un délit %s, il finit %s : mort, nul ne le dit relâché (DSLF 085)', (gravite, _, d10, d100, tours) => {
    const o = seigneurDeA(GUILDE, { veilleurs: 2, party: [nourri(heros('meneur', 40, []))] });
    const ligue = poserSous(o, 'Ligue', ['l', 'm'], D, LIGUE, 'conquerants');
    const p = rouverteAuLieu(o, (s) => {
      const avec = pris(s, ligue, 'l', A, { gardien: groupeDe(o) });
      return { ...avec, detenus: avec.detenus.map((d) => ({ ...d, heros: { ...d.heros, fate: 0, casier: { mandats: [{ lieu: A, gravite, vivant: 1000, mort: 500 }] } as never } })) };
    });
    fermer(p, () => {
      const vivant = () => [...etat(p).detenus.filter((d) => 'heros' in d).map((d) => d.heros), ...etat(p).compagnies.flatMap((c) => c.reserve.map((m) => m.heros))].some((h) => h.id === 'l' && !h.dead);
      lesDesA(d10, d100, () => {
        dire(p, 'justice', 'l');
        draineCascade(() => etat(p), 200, (e) => (e.target != null ? d100 : d10));
        tour(p, groupeDe(p));
      });
      expect(vivant(), 'le condamné attend son exécution').toBe(gravite === 'odieux');
      for (let i = 0; i < tours; i++) tour(p, groupeDe(p));
      expect(etat(p).partyWiped, 'prémisse : le groupe tient jusque-là').toBeFalsy();
      expect([vivant(), captifs(p), etat(p).detenus.some((d) => d.heros.id === 'l'), sorts(p)]).toEqual([false, [], false, [['livres', 'Héros l']]]);
    });
  });

  it('ce que des compagnies ont décidé hors du monde se règle au départ du tour, dans leur ordre, avant qu’aucune ne reçoive son ordre, un jugement ouvert compris', () => {
    const o = seigneurDeA(GUILDE, { veilleurs: 2, party: ['meneur', 'l', 'm'].map((id) => heros(id, 40, [])) });
    const ligue = poserSous(o, 'Ligue', ['n'], A, LIGUE, 'conquerants');
    const p = rouverteAuLieu(o, (s) => {
      const deux = ['l', 'm'].reduce((etat, id) => ({ ...etat, ...pris(etat, groupeDe(o), id, A, { gardien: ligue }) }), s);
      const mandat = { lieu: A, gravite: 'grave', vivant: 1000, mort: 500 };
      return {
        ...deux, detenus: deux.detenus.map((d) => (d.heros.id === 'l' ? { ...d, heros: { ...d.heros, casier: { mandats: [mandat] } as never } } : d)),
        compagnies: deux.compagnies.map((c) => (c.id === ligue ? { ...c, captifsARegler: [{ captif: 'l', sort: 'justice' }, { captif: 'm', sort: 'liberation' }] } : c)),
      };
    });
    fermer(p, () => {
      auSiege(p, 'ordonner', [groupeDe(p), { verbe: 'tenir' }]);
      resoudreAuSiege(p);
      expect(etat(p).pendingCascade, 'prémisse : son jugement s’ouvre').not.toBeNull();
      draineLeTour(p);
      const genres = etat(p).faitsDuTour.map(({ fait }) => (fait.genre === 'prisonniers' ? fait.sort : fait.genre));
      expect(genres.filter((g) => ['livres', 'relaches', 'ordre'].includes(g)).slice(0, 3)).toEqual(['livres', 'relaches', 'ordre']);
    });
  });
});

describe('les siens aux mains de l’ennemi', () => {
  const captif = (reste: Partial<Detenu> = {}, or = 0) => {
    const o = seigneurDeA(GUILDE, { or, party: [heros('meneur', 40, []), heros('pris', 40, [])] });
    return rouverteAuLieu(o, (s) => pris(s, groupeDe(o), 'pris', D, reste));
  };

  it('payer sa rançon le rend à sa compagnie ; sans rançon demandée, ou sans l’or, elle se refuse', () => {
    const [o, sansOr, sans] = [captif({ amende: 480 }, 10), captif({ amende: 480 }), captif({}, 10)];
    fermer(o, () => fermer(sansOr, () => fermer(sans, () => {
      expect(refusDeRacheter(etat(sans), groupeDe(sans), 'pris')).toEqual({ motif: 'sansRancon' });
      expect(refusDeRacheter(etat(sansOr), groupeDe(sansOr), 'pris')?.motif).toBeDefined();
      auSiege(o, 'racheterLeSien', [groupeDe(o), 'pris'] as never);
      expect([captifs(o), etat(o).party.map((h) => h.id), orDe(etat(o).party[0])]).toEqual([[], ['meneur', 'pris'], 8 * 240]);
    })));
  });

  it('il tente l’évasion au tour, une fois par semaine ; réussie, il rentre sans devenir hors la loi (DSLF 095)', () => {
    const o = captif();
    fermer(o, () => {
      expect(refusDeSEvader(etat(o), groupeDe(o), 'pris')).toBeNull();
      auSiege(o, 'tenterLEvasion', [groupeDe(o), 'pris'] as never);
      const p = testEtendu(etat(o))!;
      expect([p.actorId, p.teste.skill?.id]).toEqual(['pris', 'discretion']);
      etat(o).jetLancer('cascadeEnBande', 'pris');
      etat(o).jetImposerLeResultat('cascadeEnBande', 1, 'pris');
      etat(o).jetValider('cascade');
      draineCascade(() => etat(o));
      expect([etat(o).detenus, etat(o).party.map((h) => [h.id, h.casier])]).toEqual([[], [['meneur', undefined], ['pris', undefined]]]);
    });
  });
});
