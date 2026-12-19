/** La partie de campagne de Skeggi et Pahuax sur la carte de son paquet : l'ouverture sous le cœur 5e, d'un héros, ses
 *  compagnies de départ, le tour d'une semaine et ses levées, la sauvegarde et le rechargement, qui rejoue le tour
 *  suivant à l'identique. MyEdO/game#7011 */
import { afterAll, describe, expect, it } from 'vitest';
import {
  bourseDeLaCompagnie,
  brouillonDeLaPartie,
  careersForSpecies,
  carriereSousLEdition,
  effectifDeLaCompagnie,
  especesOffertes,
  entreeDe,
  exporterLaSauvegarde,
  idDeLieuSchema,
  lireSave,
  orDeLaPartie,
  PA_PER_CO,
  paquetDuJeu,
  toBrass,
  totalDesBourses,
  withCareer,
  withSpecies,
  type ItemInstance,
  type SaveGame,
} from '../../../src/noyau';
import { dureeEnJours, minutesParSemaine, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { t } from '../../../src/i18n';
import { positionDuGroupe } from '../../../src/noyau/compagnies';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import { contenu, partie } from '../skeggi';
import { JSDOM } from 'jsdom';
import { formatJourImperial } from '../../../src/engine/clock';
import { formatMoney, fromBrass } from '../../../src/engine/money';
import { zonesDeLEtat } from '../../../src/hote/ecran.testkit';
import { ICON_DEFS } from '../../../src/data/schemas/icons';
import { DESSINS_DES_MOTIFS } from '../../../src/data/schemas/motifs';
import { monterLeGabarit } from '../../../hotes/kit/gabarits';
import type { DessinsDeLHote } from '../../../hotes/kit/elements';

const DATE = '2026-01-01T00:00:00.000Z';
const o = partie.ouvrir(1);
afterAll(() => o.partie.fermer());

/** Ce que la sauvegarde `save` garde du monde : ses compagnies, ses tenants, son tour, son heure et l'archive de ses faits. */
const monde = ({ data: { compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour } }: SaveGame) => ({ compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour });

describe('la partie de Skeggi et Pahuax sur sa carte', () => {
  it('s’ouvre sur la carte du paquet, sous le cœur 5e, pour un héros, le groupe à la Playa ; chaque compagnie de départ est posée à son lieu, ralliée à sa faction', () => {
    const s = o.partie.etat();
    expect(s.worldMap).toEqual(paquetDuJeu(contenu.campagnes[0]).worldMap);
    expect(sauver(o).coeur).toBe('5e');
    expect(s.tailleDuGroupe).toBe(1);
    expect(positionDuGroupe(s), 'le groupe au départ de la carte (MyEdO/game#7148)').toEqual({ lieu: idDeLieuSchema.parse('playa') });
    const attendues = s.worldMap!.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction.id, position: { lieu: p.id } })));
    const posees = s.compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label, faction, position }));
    expect(posees).toEqual(attendues);
  });

  it('le négociant de la maisonnée porte, outre la richesse de départ de sa compagnie, 40 couronnes d’or : la plus haute Value d’une prise, qu’il paie seul (Lustria 85 l.7, l.17 ; MyEdO/game#7129)', () => {
    const s = o.partie.etat();
    const maisonnee = s.compagnies.find((c) => c.faction === 'maisonnee-du-negociant')!;
    const negociant = effectifDeLaCompagnie(s, maisonnee.id).find((h) => h.career === 'marchand-5e')!;
    const depart = toBrass(contenu.richesseDeDepartDeCompagnie!);
    expect(toBrass(totalDesBourses([negociant])) - depart).toBeGreaterThanOrEqual(40 * PA_PER_CO);
  });

  it('un tour passe la durée du réglage ; chaque levée échue lève une compagnie, sous son plafond, à un lieu que sa faction tient ou fréquente', () => {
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
      expect(leveesSiennes.length, `levées de ${faction}`).toBe(Math.min(echues, levee!.plafond - siennes(avant)));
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
    const lue = lireSave(exporterLaSauvegarde(avant), null);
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

/** La sauvegarde de la partie `x`. */
function sauver(x: typeof o): SaveGame {
  return partie.sauver(x, DATE);
}

/** La faction lésée par un pillage de Pahuax, au paquet (`leseDuSite`). */
const LESEE = 'reseau-skink-d-hexoatl';
const TABLEAU = 'tableau-de-la-place';
const CHASSE = 'chasse';
/** Le grief de l'or de Pahuax (`fuir-la-patrouille`, qui s'arrête au territoire), pris à la minute `depuis`. */
const griefDeLOr = (depuis: number) => ({ lese: LESEE, poursuite: 'fuir-la-patrouille', site: idDeLieuSchema.parse('pahuax'), depuis }) as NonNullable<ItemInstance['grief']>;

/** Les données d'une sauvegarde, et la compagnie de la faction `faction`. */
type Donnees = SaveGame['data'];
type CompagnieSauvee = NonNullable<Donnees['compagnies']>[number];
const deLaFaction = (data: Donnees, faction: string): CompagnieSauvee => data.compagnies!.find((c) => c.faction === faction)!;

/** La partie `x` sauvée, changée par `changer` à la frontière de la sauvegarde (`lireSave`), puis rechargée ; `x` fermée. */
function rechargerAvec(x: typeof o, changer: (data: Donnees) => Donnees): typeof o {
  const save = sauver(x);
  x.partie.fermer();
  const lue = lireSave(JSON.stringify({ ...save, data: changer(save.data) }), null);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return partie.recharger(lue);
}

/** Les compagnies de `data`, celle d'id `id` changée par `changer`. */
const avecLaCompagnieSauvee = (data: Donnees, id: string, changer: (c: CompagnieSauvee) => CompagnieSauvee): Donnees =>
  ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === id ? changer(c) : c)) });

/** La compagnie `c`, son premier membre portant en premier objet le grief de l'or pris à la minute `depuis`. */
const greverLePremierObjet = (c: CompagnieSauvee, depuis: number): CompagnieSauvee => ({
  ...c, reserve: c.reserve.map((m, k) => (k ? m : { ...m, heros: { ...m.heros, items: m.heros.items!.map((i, j) => (j ? i : { ...i, grief: griefDeLOr(depuis) })) } })),
});

/** La partie de Skeggi où les Défricheurs du Cap, menés par le joueur, se tiennent à la tour d'Eriksson, et les Défricheurs
 *  de la Baie, à la tour aussi, portent l'or de Pahuax quand `butin` ; les compagnies de la faction du sterk à la tour
 *  quand `bande`, au Stockade sinon ; `bande`, la première d'entre elles. */
function aLaTour({ butin, bande = true }: { butin: boolean; bande?: boolean }) {
  const ids = { preneur: '', autre: '', bande: '' };
  const x = rechargerAvec(partie.ouvrir(1), (data) => {
    ids.preneur = deLaFaction(data, 'defricheurs-du-cap').id;
    ids.autre = deLaFaction(data, 'defricheurs-de-la-baie').id;
    ids.bande = deLaFaction(data, 'bande-du-sterk').id;
    const tour = { lieu: idDeLieuSchema.parse('tour-d-eriksson') };
    let d = avecLaCompagnieSauvee(data, ids.preneur, ({ pilotage: _ia, ...c }) => ({ ...c, position: tour }));
    d = avecLaCompagnieSauvee(d, ids.autre, (c) => ({ ...(butin ? greverLePremierObjet(c, data.gameTime) : c), position: tour }));
    return bande ? d : { ...d, compagnies: d.compagnies!.map((c) => (c.faction === 'bande-du-sterk' ? { ...c, position: { lieu: idDeLieuSchema.parse('stockade') } } : c)) };
  });
  return { x, ...ids };
}

/** Le preneur `compagnie` prend la chasse au tableau, par le verbe ; le refus qu'il reçoit, `null` quand il la prend. */
function prendreLaChasse(x: typeof o, compagnie: string): string | null {
  x.partie.envoyer({ type: 'prendreLOffre', args: [TABLEAU, CHASSE, compagnie] } as never);
  return x.partie.etat().refus?.texte ?? null;
}

/** L'offre de la chasse au paquet. */
const OFFRE = paquetDuJeu(contenu.campagnes[0]).worldMap!.places.find((p) => p.id === 'tour-d-eriksson')!.services!.find((s) => s.id === TABLEAU)!.offres!.find((x) => x.id === CHASSE)!;

/** Les contrats de la pile de `s` : les objectifs qu'un poseur paie, sans les étapes d'Ambition des compagnies de départ. */
const contrats = <O extends { poseur?: unknown }>(s: { objectives: readonly O[] }): O[] => s.objectives.filter((o) => o.poseur !== undefined);

/** La chasse de la tour d'Eriksson (MyEdO/game#7115) : qui rapporte du butin pris à la cité-temple est payé par la Bande
 *  du sterk. Valeurs d'adaptation du paquet : le poseur, la faction du sterk, qui tient la tour (Lustria 18 l.13 ; 17 l.31 ;
 *  MyEdO/game#7210) ; le tableau d'annonces de la tour (Lustria 21 l.79) ; le sens « rapporter », la poursuite des
 *  pillards (Lustria 84 l.29, l.48) ; 5 CO, la valeur d'une stèle (Lustria 85 l.20) ; quatre semaines de huit jours. */
describe('la chasse au butin de Pahuax, au tableau de la tour d’Eriksson', () => {
  it('fermée sans grief : son refus', () => {
    const { x, preneur } = aLaTour({ butin: false });
    try {
      expect(prendreLaChasse(x, preneur)).toBe(OFFRE.refus!.texte);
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
      const faction = entreeDe('factions', 'bande-du-sterk', x.partie.etat().catalogue)!.label;
      expect(prendreLaChasse(x, preneur)).toBe(t('eff.poseurAbsent', { faction }));
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('fermée pour la compagnie qui détient déjà du butin, passée au verbe', () => {
    const { x, preneur } = aLaTour({ butin: true });
    const y = rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, preneur, (c) => greverLePremierObjet(c, data.gameTime)));
    try {
      expect(prendreLaChasse(y, preneur)).toBe(OFFRE.refus!.texte);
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
      expect(s.finDeSeance, 'la fin de séance est celle de la partie, jamais d’une compagnie (MyEdO/game#7093)').toBeNull();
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
      expect(chasse(x.partie.etat().objectifsSoldes).map((y) => [y.id, y.issue]), 'la chasse échoue, la garde du Stockade soldée à côté').toEqual([['chasse-au-butin', 'echoue']]);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});

const STOCKADE = 'stockade-de-la-dodvakt';
const GARDE = 'garde';

/** La partie de Skeggi où une compagnie de Défricheurs de la Baie se tient au Stockade, menée par l'IA quand `ia`, par le
 *  joueur sinon, et les Défricheurs du Cap portent l'or de Pahuax quand `butin` ; la garnison de la Dodvakt au Stockade
 *  quand `garnison`, à la tour d'Eriksson sinon. */
function auStockade({ butin, garnison = true, ia = false }: { butin: boolean; garnison?: boolean; ia?: boolean }) {
  const ids = { preneur: '', garnison: '' };
  const x = rechargerAvec(partie.ouvrir(1), (data) => {
    ids.preneur = deLaFaction(data, 'defricheurs-de-la-baie').id;
    ids.garnison = deLaFaction(data, 'dodvakt').id;
    let d = avecLaCompagnieSauvee(data, ids.preneur, ({ pilotage, ...c }) => ({ ...c, ...(ia ? { pilotage } : {}), position: { lieu: idDeLieuSchema.parse('stockade') } }));
    if (butin) d = avecLaCompagnieSauvee(d, deLaFaction(data, 'defricheurs-du-cap').id, (c) => greverLePremierObjet(c, data.gameTime));
    return garnison ? d : avecLaCompagnieSauvee(d, ids.garnison, (c) => ({ ...c, position: { lieu: idDeLieuSchema.parse('tour-d-eriksson') } }));
  });
  return { x, ...ids };
}

/** La compagnie `compagnie` prend la garde au Stockade, par le verbe ; le refus qu'elle reçoit, `null` quand elle la prend. */
function prendreLaGarde(x: typeof o, compagnie: string): string | null {
  x.partie.envoyer({ type: 'prendreLOffre', args: [STOCKADE, GARDE, compagnie] } as never);
  return x.partie.etat().refus?.texte ?? null;
}

/** L'offre de la garde au paquet. */
const OFFRE_DE_GARDE = paquetDuJeu(contenu.campagnes[0]).worldMap!.places.find((p) => p.id === 'stockade')!.services!.find((s) => s.id === STOCKADE)!.offres!.find((x) => x.id === GARDE)!;

/** La garde du Stockade (MyEdO/game#7216) : la Dodvakt paie qui tient le Stockade sept jours dès qu'un pillage de la
 *  cité-temple est connu. Valeurs d'adaptation du paquet : le poseur, la Dodvakt qui garde le Stockade (Lustria 18 l.13) ;
 *  la précaution, la riposte d'un pillage (Lustria 85 l.27, l.51) ; sept jours, 2 CO, à 24 jours, une fois par compagnie. */
describe('la garde du Stockade, offerte par la Dodvakt', () => {
  it('fermée sans pillage connu : son refus', () => {
    const { x, preneur } = auStockade({ butin: false });
    try {
      expect(prendreLaGarde(x, preneur)).toBe(OFFRE_DE_GARDE.refus!.texte);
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

  it('sans la garnison au Stockade : refusée, rien de posé', () => {
    const { x, preneur } = auStockade({ butin: true, garnison: false });
    try {
      const faction = entreeDe('factions', 'dodvakt', x.partie.etat().catalogue)!.label;
      expect(prendreLaGarde(x, preneur)).toBe(t('eff.poseurAbsent', { faction }));
      expect(contrats(x.partie.etat())).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  });

  it('prise par la compagnie de l’IA, qui reste au Stockade et le tient sept jours : la garnison lui paie 2 CO, et la garde se ferme pour elle', () => {
    const { x, preneur, garnison } = auStockade({ butin: true, ia: true });
    try {
      partie.jouerLeTour(x);
      const s = x.partie.etat();
      const [garde] = contrats(s);
      expect(garde, 'au premier tour, elle sert au Stockade').toMatchObject({ id: 'garde-du-stockade', porteur: { compagnie: preneur }, poseur: garnison, montantAuSolde: 2 * PA_PER_CO });
      expect(garde!.tenue, 'tenue depuis la relecture de ce tour').toEqual({ minutes: 7 * MINUTES_PER_DAY, depuis: s.gameTime });
      const { journal } = partie.jouerLeTour(x);
      const apres = x.partie.etat();
      expect(apres.compagnies.find((c) => c.id === preneur)?.position?.lieu, 'restée au Stockade').toBe('stockade');
      expect(apres.objectifsSoldes.map((y) => [y.id, y.issue ?? 'atteint'])).toEqual([['garde-du-stockade', 'atteint']]);
      expect(journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'objectif-rempli' ? [e.fait] : []))).toMatchObject([{ objectif: { id: 'garde-du-stockade' }, paye: 2 * PA_PER_CO, enEntier: true }]);
      expect(contratsOuverts(apres, idDeLieuSchema.parse('stockade'), preneur), 'renforcée une fois : la garde se ferme pour elle').toEqual([]);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});

/** La partie de Skeggi où le groupe d'un héros recruté (`recruterLeHeros`) se tient à la tour d'Eriksson avec les
 *  Défricheurs de la Baie, qui portent l'or de Pahuax. */
function leGroupeALaTour(): typeof o {
  const x = partie.ouvrir(1);
  const cat = x.partie.etat().catalogue;
  const depart = brouillonDeLaPartie(7, 0, cat);
  const carriere = carriereSousLEdition('defricheur' as never, cat)!;
  const espece = especesOffertes(depart, cat).find((e) => careersForSpecies(e, false, cat).some((c) => c.id === carriere))!;
  const brouillon = x.partie.leverLeBrouillon(withCareer(withSpecies(depart, espece.id), carriere), 'presentation');
  if ('refus' in brouillon) throw new Error(brouillon.refus);
  x.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon }] } as never);
  return rechargerAvec(x, (data) => {
    const tour = { lieu: idDeLieuSchema.parse('tour-d-eriksson') };
    const autre = deLaFaction(data, 'defricheurs-de-la-baie').id;
    const d = avecLaCompagnieSauvee(data, data.compagnieDuGroupe!, (c) => ({ ...c, position: tour }));
    return avecLaCompagnieSauvee(d, autre, (c) => ({ ...greverLePremierObjet(c, data.gameTime), position: tour }));
  });
}

/** La chasse prise par le groupe d'un héros recruté (`recruterLeHeros`), à la tour avec les Défricheurs de la Baie qui
 *  portent l'or de Pahuax : remplie, son solde ouvre la fin de séance (`auSolde` du paquet), que sa validation ferme.
 *  MyEdO/game#7093 */
describe('la fin d’une affaire ouvre la fin de séance', () => {
  it('le groupe remplit la chasse : la fin de séance s’ouvre, sa validation la ferme', () => {
    let x = leGroupeALaTour();
    try {
      expect(prendreLaChasse(x, x.partie.etat().compagnieDuGroupe)).toBeNull();
      expect(x.partie.etat().finDeSeance).toBeNull();
      x = rechargerAvec(x, (data) => ({
        ...data, party: data.party.map((h, k) => (k ? h : { ...h, items: h.items!.map((i, j) => (j ? i : { ...i, grief: griefDeLOr(data.gameTime) })) })),
      }));
      prendreLaChasse(x, x.partie.etat().compagnieDuGroupe);
      expect(x.partie.etat().objectifsSoldes.map((o) => [o.id, o.porteur ?? 'partie', o.issue ?? 'atteint'])).toEqual([['chasse-au-butin', 'partie', 'atteint']]);
      expect(x.partie.etat().finDeSeance).toEqual({ heros: {}, groupe: {} });
      x.partie.envoyer({ type: 'fenetreValider', args: ['finDeSeance'] } as never);
      expect(x.partie.etat().finDeSeance).toBeNull();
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

/** Le texte des puces de `e`, par id, dans leur ordre. */
const puces = (e: Element) => [...e.querySelectorAll<HTMLElement>('[data-id]')].map((p) => p.dataset.id);

/** Le tableau d'annonces de la tour d'Eriksson et le carnet du groupe, montés par le kit depuis la partie (MyEdO/game#7024) :
 *  chaque offre du tableau dit ce qu'elle engage et se prend par « Prendre » ; prises, l'objectif et l'Ambition entrent
 *  au carnet. */
describe('le tableau de la place et le carnet du groupe, montés par le kit', () => {
  it('l’écran du lieu montre la chasse (poseur, échéance, montant) et la carte (Ambition), chacune prise par « Prendre » ; prises, le carnet montre l’objectif et l’Ambition', () => {
    const x = leGroupeALaTour();
    try {
      x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
      const s = x.partie.etat();
      const cat = s.catalogue;
      const lieu = dansLeDom(monterLeGabarit('lieu', { ...zones(x), 'journal.lignes': [] }, DESSINS, { selection: { service: `service/${TABLEAU}` } }));
      const chasse = lieu.querySelector(`[data-id="offre/${CHASSE}"]`)!;
      expect(chasse.textContent).toContain(OFFRE.label);
      const faction = entreeDe('factions', 'bande-du-sterk', cat)!.label;
      for (const texte of [faction, t('op.frag.jours', { n: 64, s: 's' }), formatMoney(fromBrass(5 * PA_PER_CO))]) expect(chasse.textContent).toContain(texte);
      const carte = lieu.querySelector('[data-id="offre/carte"]')!;
      const ambition = s.campaignNarratif!.ambitions.find((a) => a.id === 'trouver-une-carte')!;
      expect(carte.textContent).toContain(ambition.desc);
      for (const [offre, id] of [[chasse, CHASSE], [carte, 'carte']] as const) {
        const prendre = offre.querySelector<HTMLElement>(`[data-id="${id}"]`)!;
        expect(prendre.textContent).toBe(t('lieu.prendre'));
        x.partie.envoyer(JSON.parse(prendre.dataset.jeu!) as never);
        expect(x.partie.etat().refus, `la prise de ${id}`).toBeNull();
      }
      const debut = Math.floor(s.gameTime / MINUTES_PER_DAY);
      const carnet = dansLeDom(monterLeGabarit('carnet', zones(x), DESSINS, { pressee: 'objectif/chasse-au-butin' }));
      expect(x.partie.etat().campaignNarratif?.affaires ?? [], 'aucune affaire d’enquête : le titre vient des engagements').toEqual([]);
      expect(carnet.querySelector('[data-piece="cartouche"]')?.textContent).toContain(t('pont.carnet'));
      expect(carnet.textContent).toContain(formatJourImperial((debut + 64) * MINUTES_PER_DAY, cat));
      expect(carnet.textContent).toContain(t('carnet.etat.en-cours'));
      expect(carnet.querySelector('[data-id="objectif/chasse-au-butin"]'), 'l’objectif au rail').not.toBeNull();
      const ouverte = dansLeDom(monterLeGabarit('carnet', zones(x), DESSINS, { pressee: `ambition/${ambition.id}` }));
      expect(puces(ouverte).filter((id) => id?.startsWith('etape/'))).toEqual(ambition.etapes.map((e) => `etape/${e.id}`));
    } finally {
      x.partie.fermer();
    }
  });
});
