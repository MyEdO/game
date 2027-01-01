/** La partie de campagne de Skeggi et Pahuax sur la carte de son paquet : l'ouverture sous le cœur 5e, d'un héros, ses
 *  compagnies de départ, le tour d'une semaine et ses levées, la sauvegarde et le rechargement, qui rejoue le tour
 *  suivant à l'identique. MyEdO/game#7011 */
import { afterAll, describe, expect, it } from 'vitest';
import {
  bourseDeLaCompagnie,
  effectifDeLaCompagnie,
  entreeDe,
  exporterLaSauvegarde,
  flowFromEffects,
  idDeLieuSchema,
  lireSave,
  orDeLaPartie,
  PA_PER_CO,
  paquetDuJeu,
  toBrass,
  totalDesBourses,
  type SaveGame, type RaisonDuRefus,
} from '../../../src/noyau';
import { dureeEnJours, minutesParSemaine, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { t } from '../../../src/i18n';
import { nombreDHommes } from '../../../src/engine/effectifs';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { evalCondition } from '../../../src/engine/conditionsDuFlux';
import { positionDuGroupe } from '../../../src/noyau/compagnies';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { CATALOGUE, contenu, partie } from '../skeggi';
import { avecLaCompagnieSauvee, deLaFaction, griefDeLOr, greverLePremierObjet, leGroupeALaTour, pillageConnu, rechargerAvec, sauver } from './skeggi.testkit';
import { JSDOM } from 'jsdom';
import { formatJourImperial } from '../../../src/engine/clock';
import { formatMoney, fromBrass } from '../../../src/engine/money';
import { zonesDeLEtat } from '../../../src/hote/ecran.testkit';
import { ICON_DEFS } from '../../../src/data/schemas/icons';
import { DESSINS_DES_MOTIFS } from '../../../src/data/schemas/motifs';
import { annoncesDuService, offresDe } from '../../../hotes/kit/lectureDuCarnet';
import { monterLeGabarit } from '../../../hotes/kit/gabarits';
import type { Entite } from '../../../src/hote/elements';
import type { DessinsDeLHote } from '../../../hotes/kit/elements';

const o = ouvrirAuDepartRetenu(partie)(1);
afterAll(() => o.partie.fermer());

/** Ce que la sauvegarde `save` garde du monde : ses compagnies, ses tenants, son tour, son heure et l'archive de ses faits. */
const monde = ({ data: { compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour } }: SaveGame) => ({ compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour });

describe('la partie de Skeggi et Pahuax sur sa carte', () => {
  it('s’ouvre sur la carte du paquet, sous le cœur 5e, pour un groupe de quatre au plus, le groupe à la Playa ; chaque compagnie de départ est posée à son lieu, ralliée à sa faction, les homonymes numérotées', () => {
    const s = o.partie.etat();
    const { places: duPaquet, ...carte } = paquetDuJeu(contenu.campagnes[0]).worldMap!;
    const sansHommes = ({ effectif: _, ...lieu }: (typeof duPaquet)[number]) => lieu;
    expect({ ...s.worldMap, places: s.worldMap!.places.map(sansHommes) }).toEqual({ ...carte, places: duPaquet.map(sansHommes) });
    const deSesCompagnies = (lieu: string) => s.compagnies.filter((c) => c.position?.lieu === lieu).flatMap((c) => c.reserve).filter((m) => m.homme).length;
    expect(s.worldMap!.places.map((p) => [p.id, nombreDHommes(p.effectif) + deSesCompagnies(p.id)]), 'les hommes d’une compagnie de départ viennent de son lieu (MyEdO/game#7672)')
      .toEqual(duPaquet.map((p) => [p.id, nombreDHommes(p.effectif)]));
    expect(sauver(o).coeur).toBe('5e');
    expect(s.tailleDuGroupe).toBe(4);
    expect(positionDuGroupe(s), 'le groupe au départ de la carte (MyEdO/game#7148)').toEqual({ lieu: idDeLieuSchema.parse('playa') });
    const attendues = s.worldMap!.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction?.id, position: { lieu: p.id } })));
    const posees = s.compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label: label.replace(/ \d+$/, ''), faction, position }));
    expect(posees).toEqual(attendues);
    expect(new Set(s.compagnies.map((c) => c.label)).size, 'un nom par compagnie (MyEdO/game#7576)').toBe(s.compagnies.length);
  });

  it('le négociant de la Playa porte, outre la richesse de départ de sa compagnie, 40 couronnes d’or : la plus haute Value d’une prise, qu’il paie seul (Lustria 85 l.7, l.17 ; MyEdO/game#7129)', () => {
    const s = o.partie.etat();
    const comptoir = s.compagnies.find((c) => c.faction === 'maisonnee-du-negociant')!;
    const negociant = effectifDeLaCompagnie(s, comptoir.id).find((h) => h.career === 'marchand-5e')!;
    const depart = toBrass(contenu.richesseDeDepartDeCompagnie!);
    expect(toBrass(totalDesBourses([negociant])) - depart).toBeGreaterThanOrEqual(40 * PA_PER_CO);
  });

  it('un tour passe la durée du réglage ; chaque levée échue et ouverte lève une compagnie, sous son plafond, à un lieu que sa faction tient ou fréquente', () => {
    const avant = o.partie.etat();
    const reglage = contenu.reglageDuTour!;
    const tour = partie.jouerLeTour(o);
    const s = o.partie.etat();
    expect(reglage.duree, 'le tour d’une semaine du calendrier').toEqual({ semaines: 1 });
    expect(s.gameTime).toBe(avant.gameTime + minutesParSemaine(s.catalogue));
    const factionDe = new Map(s.compagnies.map((c) => [c.id, c.faction]));
    const levees = tour.journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'levee' ? [{ faction: factionDe.get(e.fait.compagnie.id), lieu: e.fait.lieu.id }] : []));
    for (const [faction, levee] of Object.entries(reglage.levees ?? {})) {
      const periode = dureeEnJours(levee!.rythme, s.catalogue) * MINUTES_PER_DAY;
      const echues = Math.floor(s.gameTime / periode) - Math.floor(avant.gameTime / periode);
      const siennes = (etat: typeof s) => etat.compagnies.filter((c) => c.faction === faction).length;
      const leveesSiennes = levees.filter((l) => l.faction === faction);
      const fermee = levee!.when && !evalCondition(levee!.when, conditionCtxDe(s));
      // La levée tombe à la clôture du tour : une compagnie perdue dans la semaine a libéré sa place.
      const survivantes = siennes(s) - leveesSiennes.length;
      expect(leveesSiennes.length, `levées de ${faction}`).toBe(fermee ? 0 : Math.min(echues, levee!.plafond - survivantes));
      expect(siennes(s), `compagnies de ${faction}`).toBeLessThanOrEqual(levee!.plafond);
      for (const { lieu } of leveesSiennes) {
        const p = s.worldMap!.places.find((x) => x.id === lieu)!;
        expect(p.tenant?.faction.id === faction || (p.presences ?? []).includes(faction as never), `${faction} lève à ${lieu}`).toBe(true);
      }
    }
  });

  it('deux tours, sauvée puis rechargée : le monde est égal, et le tour suivant le reste', () => {
    partie.jouerLeTour(o);
    const avant = sauver(o);
    const lue = lireSave(exporterLaSauvegarde(avant), null, CATALOGUE);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = partie.recharger(lue);
    try {
      expect(rechargee.partie.etat().worldMap).toEqual(o.partie.etat().worldMap);
      expect(monde(sauver(rechargee))).toEqual(monde(avant));
      const ici = partie.jouerLeTour(o);
      const la = partie.jouerLeTour(rechargee);
      expect(la.rencontres.map((r) => r.camps)).toEqual(ici.rencontres.map((r) => r.camps));
      expect(monde(sauver(rechargee))).toEqual(monde(sauver(o)));
    } finally {
      rechargee.partie.fermer();
    }
  }, 60_000);
});

const TABLEAU = 'tableau-de-la-place';
const CHASSE = 'chasse';
/** La partie de Skeggi où les Défricheurs du Cap, menés par le joueur, se tiennent à la tour d'Eriksson, et les Défricheurs
 *  de la Baie, à la tour aussi, portent l'or de Pahuax quand `butin` ; les compagnies de la faction du sterk à la tour
 *  quand `bande`, à la Palissade sinon ; `bande`, la première d'entre elles. */
function aLaTour({ butin, bande = true }: { butin: boolean; bande?: boolean }) {
  const ids = { preneur: '', autre: '', bande: '' };
  const x = rechargerAvec(ouvrirAuDepartRetenu(partie)(1), (data) => {
    ids.preneur = deLaFaction(data, 'defricheurs-du-cap').id;
    ids.autre = deLaFaction(data, 'defricheurs-de-la-baie').id;
    ids.bande = deLaFaction(data, 'bande-du-sterk').id;
    const tour = { lieu: idDeLieuSchema.parse('tour-d-eriksson') };
    let d = avecLaCompagnieSauvee(butin ? pillageConnu(data) : data, ids.preneur, ({ pilotage: _ia, ...c }) => ({ ...c, position: tour }));
    d = avecLaCompagnieSauvee(d, ids.autre, (c) => ({ ...(butin ? greverLePremierObjet(c, data.gameTime) : c), position: tour }));
    return bande ? d : { ...d, compagnies: d.compagnies!.map((c) => (c.faction === 'bande-du-sterk' ? { ...c, position: { lieu: idDeLieuSchema.parse('stockade') } } : c)) };
  });
  return { x, ...ids };
}

/** Le preneur `compagnie` prend la chasse au tableau, par le verbe ; le refus qu'il reçoit, `null` quand il la prend. */
function prendreLaChasse(x: typeof o, compagnie: string): RaisonDuRefus | null {
  x.partie.envoyer({ type: 'prendreLOffre', args: [TABLEAU, CHASSE, compagnie] } as never);
  return x.partie.etat().refus?.raison ?? null;
}

/** L'offre de la chasse au paquet. */
const LIEU_DU_TABLEAU = paquetDuJeu(contenu.campagnes[0]).worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!;
const OFFRE = LIEU_DU_TABLEAU.services!.find((s) => s.id === TABLEAU)!.offres!.find((x) => x.id === CHASSE)!;

/** Les contrats de la pile de `s` : les objectifs qu'un poseur paie, sans les étapes d'Ambition des compagnies de départ. */
const contrats = <O extends { poseur?: unknown }>(s: { objectives: readonly O[] }): O[] => s.objectives.filter((o) => o.poseur !== undefined);

/** La chasse de la tour d'Eriksson (MyEdO/game#7115) : qui rapporte du butin pris à la cité-temple est payé par la Bande
 *  du sterk. Valeurs d'adaptation du paquet : le poseur, la faction du sterk, qui tient la tour (Lustria 18 l.13 ; Lustria 17 l.31 ;
 *  MyEdO/game#7210) ; le tableau d'annonces de la tour (Lustria 21 l.79) ; le sens « rapporter », la poursuite des
 *  pillards (Lustria 84 l.29, l.48) ; 5 CO, la valeur d'une stèle (Lustria 85 l.20) ; quatre semaines de huit jours. */
describe('la chasse au butin de Pahuax, au tableau de la tour d’Eriksson', () => {
  it('fermée sans grief : son refus', () => {
    const { x, preneur } = aLaTour({ butin: false });
    try {
      expect(prendreLaChasse(x, preneur)).toEqual({ motif: 'accesReserve', texte: OFFRE.refus!.texte });
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('ouverte quand une autre compagnie a porté l’or de Pahuax à Skeggi, hors du territoire de sa poursuite : l’objectif posé, payé par la Bande, à 64 jours', () => {
    const { x, preneur, bande } = aLaTour({ butin: true });
    try {
      const debut = x.partie.etat().gameTime;
      expect(prendreLaChasse(x, preneur)).toBeNull();
      expect(contrats(x.partie.etat())).toMatchObject([{
        id: 'chasse-au-butin', porteur: { compagnie: preneur }, poseur: bande, montantAuSolde: 5 * PA_PER_CO,
        deadline: (Math.floor(debut / MINUTES_PER_DAY) + 64) * MINUTES_PER_DAY,
      }]);
    } finally {
      x.partie.fermer();
    }
  });

  it('sans compagnie de la Bande à la tour : refusée, rien de posé', () => {
    const { x, preneur } = aLaTour({ butin: true, bande: false });
    try {
      expect(prendreLaChasse(x, preneur)).toEqual({ motif: 'poseurAbsent', faction: { id: 'bande-du-sterk' } });
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('fermée pour la compagnie qui détient déjà du butin, passée au verbe', () => {
    const { x, preneur } = aLaTour({ butin: true });
    const y = rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, preneur, (c) => greverLePremierObjet(c, data.gameTime)));
    try {
      expect(prendreLaChasse(y, preneur)).toEqual({ motif: 'accesReserve', texte: OFFRE.refus!.texte });
    } finally {
      y.partie.fermer();
    }
  });

  it('remplie quand le porteur détient du butin, fût-ce de son propre pillage après la prise : la Bande paie 5 CO, l’or de la partie conservé', () => {
    const { x, preneur, bande } = aLaTour({ butin: true });
    prendreLaChasse(x, preneur);
    const y = rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, preneur, (c) => greverLePremierObjet(c, data.gameTime)));
    try {
      const avant = y.partie.etat();
      const bourses = (s: typeof avant) => [toBrass(bourseDeLaCompagnie(s, preneur)), toBrass(bourseDeLaCompagnie(s, bande)), orDeLaPartie(s)];
      const [preneurAvant, bandeAvant, orAvant] = bourses(avant);
      expect(contrats(avant).map((x) => x.id), 'rechargée, la chasse attend sa relecture').toEqual(['chasse-au-butin']);
      expect(prendreLaChasse(y, preneur), 'le preneur repasse au tableau : l’offre exclusive tenue, le verbe relit les objectifs').not.toBeNull();
      const s = y.partie.etat();
      expect(s.objectifsSoldes.map((x) => [x.id, x.issue ?? 'atteint'])).toEqual([['chasse-au-butin', 'atteint']]);
      expect(bourses(s)).toEqual([preneurAvant + 5 * PA_PER_CO, bandeAvant - 5 * PA_PER_CO, orAvant]);
    } finally {
      y.partie.fermer();
    }
  });

  it('échoue à son échéance, huit tours d’une semaine de huit jours, sans butin repris', () => {
    const { x, preneur } = aLaTour({ butin: true });
    try {
      expect(prendreLaChasse(x, preneur)).toBeNull();
      for (let i = 0; i < 7; i++) partie.jouerLeTour(x);
      const chasse = <T extends { id: string }>(ids: readonly T[]) => ids.filter((y) => y.id === 'chasse-au-butin');
      expect(chasse(contrats(x.partie.etat())).length, 'au septième tour, en cours').toBe(1);
      partie.jouerLeTour(x);
      expect(x.partie.etat().compagnies.some((c) => c.id === preneur), 'le porteur est là : l’échéance fait l’échec').toBe(true);
      expect(chasse(x.partie.etat().objectifsSoldes).map((y) => [y.id, y.issue]), 'la chasse échoue, la garde de la Palissade soldée à côté').toEqual([['chasse-au-butin', 'echoue']]);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});

const STOCKADE = 'stockade-de-la-dodvakt';
const GARDE = 'garde';

/** La partie de Skeggi où une compagnie de Défricheurs de la Baie se tient à la Palissade, menée par l'IA quand `ia`, par le
 *  joueur sinon, et les Défricheurs du Cap portent l'or de Pahuax quand `butin` ; la garnison de la Dodvakt à la Palissade
 *  quand `garnison`, à la tour d'Eriksson sinon. */
function auStockade({ butin, garnison = true, ia = false, graine = 1 }: { butin: boolean; garnison?: boolean; ia?: boolean; graine?: number }) {
  const ids = { preneur: '', garnison: '' };
  const x = rechargerAvec(ouvrirAuDepartRetenu(partie)(graine), (data) => {
    ids.preneur = deLaFaction(data, 'defricheurs-de-la-baie').id;
    ids.garnison = deLaFaction(data, 'dodvakt').id;
    let d = avecLaCompagnieSauvee(butin ? pillageConnu(data) : data, ids.preneur, ({ pilotage, ...c }) => ({ ...c, ...(ia ? { pilotage } : {}), position: { lieu: idDeLieuSchema.parse('stockade') } }));
    if (butin) d = avecLaCompagnieSauvee(d, deLaFaction(data, 'defricheurs-du-cap').id, (c) => greverLePremierObjet(c, data.gameTime));
    return garnison ? d : avecLaCompagnieSauvee(d, ids.garnison, (c) => ({ ...c, position: { lieu: idDeLieuSchema.parse('tour-d-eriksson') } }));
  });
  return { x, ...ids };
}

/** La compagnie `compagnie` prend la garde à la Palissade, par le verbe ; le refus qu'elle reçoit, `null` quand elle la prend. */
function prendreLaGarde(x: typeof o, compagnie: string): RaisonDuRefus | null {
  x.partie.envoyer({ type: 'prendreLOffre', args: [STOCKADE, GARDE, compagnie] } as never);
  return x.partie.etat().refus?.raison ?? null;
}

/** L'offre de la garde au paquet. */
const OFFRE_DE_GARDE = paquetDuJeu(contenu.campagnes[0]).worldMap!.places.find((p) => p.id === 'stockade')!.services!.find((s) => s.id === STOCKADE)!.offres!.find((x) => x.id === GARDE)!;

/** La garde de la Palissade (MyEdO/game#7216) : la Dodvakt paie qui tient la Palissade sept jours dès qu'un pillage de la
 *  cité-temple est connu. Valeurs d'adaptation du paquet : le poseur, la Dodvakt qui garde la Palissade (Lustria 18 l.13) ;
 *  la précaution, la riposte d'un pillage (Lustria 85 l.27, l.51) ; sept jours, 2 CO, à 24 jours, une fois par compagnie. */
describe('la garde de la Palissade, offerte par la Dodvakt', () => {
  it('fermée sans pillage connu : son refus', () => {
    const { x, preneur } = auStockade({ butin: false });
    try {
      expect(prendreLaGarde(x, preneur)).toEqual({ motif: 'accesReserve', texte: OFFRE_DE_GARDE.refus!.texte });
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('ouverte dès qu’une compagnie porte l’or de Pahuax à Skeggi : l’objectif posé, payé par la garnison, à tenir sept jours, à 24 jours', () => {
    const { x, preneur, garnison } = auStockade({ butin: true });
    try {
      const debut = x.partie.etat().gameTime;
      expect(prendreLaGarde(x, preneur)).toBeNull();
      expect(contrats(x.partie.etat())).toMatchObject([{
        id: 'garde-du-stockade', porteur: { compagnie: preneur }, poseur: garnison, montantAuSolde: 2 * PA_PER_CO,
        deadline: (Math.floor(debut / MINUTES_PER_DAY) + 24) * MINUTES_PER_DAY, tenue: { minutes: 7 * MINUTES_PER_DAY },
      }]);
    } finally {
      x.partie.fermer();
    }
  });

  it('sans la garnison à la Palissade : refusée, rien de posé', () => {
    const { x, preneur } = auStockade({ butin: true, garnison: false });
    try {
      expect(prendreLaGarde(x, preneur)).toEqual({ motif: 'poseurAbsent', faction: { id: 'dodvakt' } });
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('prise par une compagnie de l’IA, qui reste à la Palissade et la tient sept jours : la garnison lui paie 2 CO, et la garde se ferme pour elle', () => {
    const { x, garnison } = auStockade({ butin: true, ia: true, graine: 2 });
    try {
      partie.jouerLeTour(x);
      const s = x.partie.etat();
      const garde = contrats(s).find((c) => c.id === 'garde-du-stockade');
      expect(garde, 'au premier tour, elle sert à la Palissade').toMatchObject({ id: 'garde-du-stockade', porteur: { compagnie: expect.any(String) }, poseur: garnison, montantAuSolde: 2 * PA_PER_CO });
      const { compagnie: preneur } = garde!.porteur as { compagnie: string };
      expect(garde!.tenue, 'tenue depuis la relecture de ce tour').toEqual({ minutes: 7 * MINUTES_PER_DAY, depuis: s.gameTime });
      const { journal } = partie.jouerLeTour(x);
      const apres = x.partie.etat();
      expect(apres.compagnies.find((c) => c.id === preneur)?.position?.lieu, 'restée à la Palissade').toBe('stockade');
      expect(apres.objectifsSoldes.filter((y) => y.id === 'garde-du-stockade').map((y) => y.issue ?? 'atteint')).toEqual(['atteint']);
      expect(journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'objectif-rempli' && e.fait.objectif.id === 'garde-du-stockade' ? [e.fait] : []))).toMatchObject([{ objectif: { id: 'garde-du-stockade' }, paye: 2 * PA_PER_CO, enEntier: true }]);
      expect(contratsOuverts(apres, idDeLieuSchema.parse('stockade'), preneur), 'renforcée une fois : la garde se ferme pour elle').toEqual([]);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});

/** La chasse prise par le groupe d'un héros recruté (`recruterLeHeros`), à la tour avec les Défricheurs de la Baie qui
 *  portent l'or de Pahuax : remplie, son solde passe la séance (`auSolde` du paquet) sans fenêtre sous le cœur 5e, et paie
 *  au héros le progrès de l'Ambition que ce butin fait avancer. CRB 017 l.23 ; MyEdO/game#7093, MyEdO/game#7315 */
describe('la fin d’une affaire passe la séance', () => {
  it('le groupe remplit la chasse : l’Ambition du héros avance et la séance paie son progrès, sans fenêtre', () => {
    let x = leGroupeALaTour();
    const heros = () => x.partie.etat().party[0]!;
    try {
      x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'revealClue', indiceId: 'pierre-rentrer-riche' }, { type: 'poserAmbition', ambitionId: 'rentrer-riche' }]) });
      expect(prendreLaChasse(x, x.partie.etat().compagnieDuGroupe)).toBeNull();
      x = rechargerAvec(x, (data) => ({
        ...data, party: data.party.map((h, k) => (k ? h : { ...h, items: h.items!.map((i, j) => (j ? i : { ...i, grief: griefDeLOr(data.gameTime) })) })),
      }));
      const avant = heros().xp;
      prendreLaChasse(x, x.partie.etat().compagnieDuGroupe);
      const s = x.partie.etat();
      expect(s.objectifsSoldes.map((o) => [o.id, o.porteur ?? 'partie', o.issue ?? 'atteint'])).toContainEqual(['chasse-au-butin', 'partie', 'atteint']);
      expect(heros().xp, 'le progrès réel de la séance').toBe((avant ?? 0) + 50);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});

/** Les dessins de l'hôte du kit : les icônes du registre, un fond, un paysage et un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: (id) => ICON_DEFS[id] ?? { svg: '' },
  fond: (id) => `<svg data-fond="${id}"></svg>`,
  paysage: (couches) => `<svg data-paysage="${couches.join(' ')}"></svg>`,
  portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: DESSINS_DES_MOTIFS },
  decor: { largeur: 100, hauteur: 64 },
};

/** Le HTML `html` d'un gabarit du kit, monté dans un document jsdom. */
function dansLeDom(html: string): HTMLElement {
  const page = new JSDOM().window.document.createElement('main');
  page.innerHTML = html;
  return page;
}

/** Les zones de l'écran de `x`. */
const zones = (x: typeof o) => zonesDeLEtat(x.partie.etat(), null);


/** Le tableau d'annonces de la tour d'Eriksson et le carnet du groupe, montés à `carnetDeScene` depuis la partie (MyEdO/game#7024 ;
 *  MyEdO/game#7025) : le tableau en page du carnet, l'annonce dit ce qu'elle engage et se prend par « Prendre » ;
 *  prise, l'objectif entre au carnet. */
describe('le tableau de la place et le carnet du groupe, montés par le kit', () => {
  it('le tableau en page du carnet montre la chasse (récit, poseur, montant, délai), prise par « Prendre », qui la retire du tableau ; prise, le carnet montre l’objectif (titre au rail, récit et contrat sur la page)', () => {
    const x = leGroupeALaTour();
    try {
      x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
      const s = x.partie.etat();
      const cat = s.catalogue;
      const z = zones(x);
      const service = z['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === `service/${TABLEAU}`)!;
      const annonces = annoncesDuService(service, LIEU_DU_TABLEAU.label)!;
      const tableau = dansLeDom(monterLeGabarit('carnetDeScene', { zones: annonces, pressee: '', refus: null }, DESSINS));
      expect(tableau.querySelector('.gs-carnet > header')?.textContent, 'le tableau et son lieu au cartouche').toContain(LIEU_DU_TABLEAU.label);
      expect(tableau.querySelector(`[data-cle="rail"] [data-id="offre/${CHASSE}"] b`)?.textContent, 'l’annonce au rail').toBe(OFFRE.label);
      const page = tableau.querySelector('.gs-panneau:last-of-type')!;
      const faction = entreeDe('factions', 'bande-du-sterk', cat)!.label;
      const effet = OFFRE.flow.kind === 'effet' && OFFRE.flow.effet.type === 'setObjective' ? OFFRE.flow.effet : null;
      expect(page.textContent, 'son récit').toContain(effet!.desc);
      for (const texte of [faction, t('op.frag.jours', { n: 64, s: 's' }), formatMoney(fromBrass(5 * PA_PER_CO))]) expect(page.textContent).toContain(texte);
      const prendre = page.querySelector<HTMLElement>('[data-jeu]')!;
      expect(prendre.textContent).toBe(t('lieu.prendre'));
      x.partie.envoyer(JSON.parse(prendre.dataset.jeu!) as never);
      expect(x.partie.etat().refus, 'la prise de la chasse').toBeNull();
      const services = zones(x)['fenetre.corps'].filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('service/'));
      expect(services.flatMap(offresDe), 'prise, sa seule annonce quitte le tableau, et le tableau l’écran du lieu').toEqual([]);
      const debut = Math.floor(s.gameTime / MINUTES_PER_DAY);
      const carnet = dansLeDom(monterLeGabarit('carnetDeScene', { zones: zones(x), pressee: 'objectif/chasse-au-butin', refus: null }, DESSINS));
      expect(carnet.querySelector('.gs-carnet > header')?.textContent).toContain(t('pont.carnet'));
      const pris = x.partie.etat().objectives.find((o) => o.id === 'chasse-au-butin')!;
      expect(carnet.querySelector('[data-cle="rail"] [data-id="objectif/chasse-au-butin"] b')?.textContent, 'l’objectif au rail, à son titre').toBe(pris.titre);
      expect(carnet.querySelector('.gs-panneau:last-of-type')?.textContent, 'son récit sur la page').toContain(pris.texte);
      const contrat = carnet.querySelector('.gs-panneau:last-of-type')?.textContent;
      for (const texte of [formatJourImperial((debut + 64) * MINUTES_PER_DAY, cat), t('op.frag.jours', { n: 64, s: 's' }), t('carnet.etat.en-cours')]) expect(contrat).toContain(texte);
    } finally {
      x.partie.fermer();
    }
  });
});
