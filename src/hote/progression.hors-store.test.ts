/**
 * La fiche d'un membre du groupe dit ses Augmentations et achète sur la ligne ou au volet (#7066) : chaque chose
 * pressée s'ouvre au volet (`fiche.objet`), son renvoi au Compendium dans le volet ; les offres de sa vue
 * d'avancement lues au noyau, chacune jouée par son bouton. LDB 07 ; CRB 015 l.7 ; CRB 045 ; CRB 048 l.21-25
 */
import { describe, it, expect } from 'vitest';
import {
  buildAdvancementView,
  changementVers,
  composantsOfferts,
  creerPartie,
  etatInitialDuJeu,
  offresDeCarac,
  offresDeCompetence,
  offresDeTalent,
  refKey,
  type Jeu,
} from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { premierNiveau } from '../data/schemas/catalogue/porteurs';
import { lignesJouablesDeTest, poserLaCarriereDeTest, poserLesLignesJouables } from '../data/carriereDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { malusDAgiliteDEncombrement } from '../engine/characteristics';
import { chargeSurLeMouvement, effectiveMovement, mouvementSansCharge } from '../engine/encumbrance';
import type { Combatant, ItemInstance } from '../engine/types';
import { avecSequelles } from '../engine/trauma';
import { permanentAmputations } from '../engine/evolutionDesTraumas';
import { avecSigne } from '../lib/avecSigne';
import { t } from '../i18n';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { composerLeJeu } from './catalogue';
import { zonesDeLEtat } from './ecran.testkit';
import { avecCout, type Bouton, type Choix, type Element, type Entite, type FicheOuverte, type Puce } from './elements';
import { jouerLeJeu, type PartieDeLHote } from './jouerLeJeu';
import { tenueDesJetons } from './partie';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { humanizeRefus } from '../noyau/codex/refus';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const ID = 'heros';
const { carriere: CARRIERE, talent: TALENT } = poserLaCarriereDeTest('progression');

/** Un héros au modèle 5e, au niveau 1 de la carrière de fixture `CARRIERE`, à `xp` PX. */
const heros = (xp: number, items: ItemInstance[] = []): Combatant => combattantDeTest({ id: ID, label: 'Héros', camp: 'groupe', career: CARRIERE, careerLevel: 1, xp, progression: '5e', pos: { x: 1, y: 1 }, items });

/** Un sorcier tiré, ses deux premiers sorts connus, à 60 PX. */
function sorcier(): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Sorcier', seed: 707, careerTalent: { id: 'magie-mineure' } });
  h.spells = ['flechette', 'choc'];
  h.characteristics['force-mentale'] = 25;
  h.talents = h.talents.map((x) => (x.talentId === 'magie-mineure' ? { ...x, sortsOfferts: 2 } : x));
  return { ...h, id: ID, pos: { x: 1, y: 1 }, xp: 60 };
}

/** La partie du héros `h` seul dans une salle, hors combat. */
function partie(h: Combatant, saut = false, regles: Record<string, boolean> = {}): PartieDeLHote {
  const scene = { ...emptyScene('salle', 4, 4), id: 'salle' };
  const p = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [h], partyPos: { x: 1, y: 1 }, scene }, { graine: 7, catalogue: composerLeJeu({ regles: { 'progression-saut-de-niveau': saut, ...regles } }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  return { partie: p, jetons: tenueDesJetons(p), lignes: 0, jour: null };
}

/** Le panneau de la fiche du héros, ouverte sur la chose `objet`. */
const fiche = (objet?: string): { fiche: FicheOuverte } => ({ fiche: { porteur: ID, ...(objet === undefined ? {} : { objet }) } });
/** Les zones de la fiche du héros ouverte sur `objet`. */
const zones = (etat: Jeu, objet?: string) => zonesDeLEtat(etat, fiche(objet));
/** Les éléments de la section `id` de la fiche. */
const section = (etat: Jeu, id: string): Element[] => zones(etat)['fiche.sections'].find((e) => e.id === `section/${id}`)?.elements ?? [];
/** La puce `id` parmi `els`. */
const puceDe = (els: readonly Element[], id: string) => els.find((e): e is Puce => e.type === 'puce' && e.id === id);
/** Le bouton `id` parmi `els`. */
const boutonDe = (els: readonly Element[], id: string) => els.find((e): e is Bouton => e.type === 'bouton' && e.id === id);
/** La chose ouverte au volet de la fiche ouverte sur `objet`. */
const volet = (etat: Jeu, objet: string): Entite => zones(etat, objet)['fiche.objet'][0];

describe('la fiche d’un membre du groupe ouvre toute chose au volet (#7066)', () => {
  it('une Compétence pressée ouvre son volet, la page reste ; l’ouverte, pressée, le referme ; son renvoi au Compendium est dans le volet', () => {
    const o = partie(sorcier());
    try {
      const etat = o.partie.etat();
      const [competence] = etat.party[0].skills;
      const id = `competence/${refKey(competence.id, competence.spec)}`;
      const p = puceDe(section(etat, 'competences'), id)!;
      expect(p.jeu, 'pressée, elle ouvre le volet').toEqual(fiche(id));
      const ouverte = zonesDeLEtat(etat, p.jeu as { fiche: FicheOuverte });
      expect(ouverte['fiche.objet'].map((e) => e.page?.nom), 'le volet la montre').toEqual([p.libelle]);
      expect(boutonDe(ouverte['fiche.objet'][0].elements, 'renvoi')?.jeu, 'le Compendium se rejoint depuis le volet').toMatchObject({ compendium: { geste: 'suivre', categorie: 'skills', id: competence.id } });
      const choisie = puceDe(ouverte['fiche.sections'].find((e) => e.id === 'section/competences')!.elements, id)!;
      expect([choisie.ton, choisie.jeu], 'l’ouverte, cernée, referme le volet').toEqual(['reussite', fiche()]);
    } finally { o.partie.fermer(); }
  });

  it('une Caractéristique dit son initiale et ses Augmentations ; son volet l’augmente, les PX dépensés', () => {
    const o = partie(heros(10_000));
    try {
      const [carac] = offresDeCarac(buildAdvancementView(o.partie.etat(), o.partie.etat().party[0]));
      const id = `carac/${carac.id}`;
      const augmenter = boutonDe(volet(o.partie.etat(), id).elements, 'augmenter')!;
      expect([augmenter.jeu, augmenter.refus]).toEqual([{ type: carac.geste.verbe, args: carac.geste.args }, carac.refus]);
      jouerLeJeu(o, augmenter.jeu, fiche(id));
      const h = o.partie.etat().party[0];
      expect(h.xp).toBe(10_000 - carac.cout!);
      const p = puceDe(zones(o.partie.etat())['fiche.profil'], id)!;
      expect([puceDe(p.page!.elements, 'initiale')?.valeur, puceDe(p.page!.elements, 'augmentations')?.valeur], 'ce qui la compose, relu')
        .toEqual([String(h.characteristics[carac.id] - h.charAdvances![carac.id]!), `+${h.charAdvances![carac.id]}`]);
    } finally { o.partie.fermer(); }
  });

  it('la charge qui baisse l’Agilité et le Mouvement se dit à leur volet, au malus du noyau', () => {
    const fardeau: ItemInstance = { uid: 'fardeau', label: 'Fardeau', kind: 'misc', qualities: [], enc: 8, equipped: false } as ItemInstance;
    const o = partie(heros(0, [fardeau]));
    try {
      const etat = o.partie.etat();
      const [h] = etat.party;
      const faits = (id: string) => volet(etat, id).page!.elements.flatMap((e) => (e.type === 'puce' ? [[e.libelle, e.valeur]] : []));
      const malus = malusDAgiliteDEncombrement(h, etat.catalogue);
      expect(malus).toBeLessThan(0);
      expect(faits('carac/agilite')).toContainEqual([expect.any(String), avecSigne(malus)]);
      expect(faits('profil/m')).toEqual([
        [t('ecran.fiche.sansCharge'), String(mouvementSansCharge(h, etat.catalogue))], [t('ecran.bien.encombrement'), avecSigne(chargeSurLeMouvement(h, etat.catalogue))], [t('ecran.fiche.actuel'), String(effectiveMovement(h, etat.catalogue))],
      ]);
    } finally { o.partie.fermer(); }
  });

  it('chaque Compétence et chaque Talent de carrière s’achète au bout de sa ligne, au coût et au refus du noyau ; ceux qu’il n’a pas sous « À apprendre »', () => {
    const o = partie(heros(10_000));
    try {
      const etat = o.partie.etat();
      const vue = buildAdvancementView(etat, etat.party[0]);
      const lues = (cle: string) => section(etat, cle).flatMap((e) => {
        const b = e.type === 'puce' && e.page ? boutonDe(e.page.elements, 'acheter') : undefined;
        return b ? [{ id: e.id, jeu: b.jeu, refus: b.refus, detail: b.detail }] : [];
      });
      const attendues = (prefixe: string, offres: { ref: { id: string; spec?: string }; cout: number | null; geste: { verbe: string; args: unknown[] }; refus: RaisonDuRefus | null }[]) =>
        offres.map((x) => ({ id: `${prefixe}/${refKey(x.ref.id, x.ref.spec)}`, jeu: { type: x.geste.verbe, args: x.geste.args }, refus: humanizeRefus(x.refus), detail: x.cout === null ? null : t('ecran.px', { px: x.cout }) }));
      expect(lues('competences').sort((a, b) => a.id.localeCompare(b.id))).toEqual(attendues('competence', offresDeCompetence(vue)).sort((a, b) => a.id.localeCompare(b.id)));
      expect(lues('talents')).toEqual(attendues('talent', offresDeTalent(vue)));
      expect(section(etat, 'talents').find((e) => e.id === 'groupe/offerts'), 'les Talents à apprendre sous leur intertitre').toMatchObject({ type: 'ligne', texte: t('ecran.progression.offertes') });
    } finally { o.partie.fermer(); }
  });

  it('une offre trop chère : son bouton fermé, avec la raison du noyau', () => {
    const riche = partie(heros(10_000));
    const [carac] = offresDeCarac(buildAdvancementView(riche.partie.etat(), riche.partie.etat().party[0]));
    riche.partie.fermer();
    const o = partie(heros(carac.cout! - 1));
    try {
      const refus = offresDeCarac(buildAdvancementView(o.partie.etat(), o.partie.etat().party[0])).find((x) => x.id === carac.id)!.refus;
      expect(refus, 'le noyau la refuse').not.toBeNull();
      expect(boutonDe(volet(o.partie.etat(), `carac/${carac.id}`).elements, 'augmenter')?.refus).toBe(humanizeRefus(refus));
    } finally { o.partie.fermer(); }
  });

  it('ses PX se lisent à côté de sa bourse', () => {
    const o = partie(heros(240));
    try {
      expect(puceDe(zones(o.partie.etat())['fiche.porteur'][0].elements, 'experience')).toMatchObject({ libelle: t('ecran.experience'), valeur: '240' });
    } finally { o.partie.fermer(); }
  });

  it('une couche d’armure vide ouvre son emplacement : ce qu’elle peut porter, chaque pièce et le geste qui la porte', () => {
    const casque: ItemInstance = { uid: 'casque', label: 'Casque', kind: 'armor', pa: 2, locs: ['tete'], qualities: [], enc: 1, equipped: false } as ItemInstance;
    const o = partie(heros(0, [casque]));
    try {
      const etat = o.partie.etat();
      const armure = (zones(etat)['fiche.sections'].find((e) => e.id === 'section/possessions')!.page!.elements.find((e) => e.id === 'armure') as Entite);
      const tete = armure.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'localisation/tete')!;
      const vide = puceDe(tete.elements, 'couche/rigide')!;
      expect([vide.valeur, vide.jeu]).toEqual([null, fiche('localisation/tete/rigide')]);
      const porter = volet(etat, 'localisation/tete/rigide').page!.elements.find((e): e is Choix => e.type === 'liste' && e.id === 'porter')!;
      expect(porter.valeurs.map((b) => b.libelle)).toEqual(['Casque']);
      jouerLeJeu(o, porter.valeurs[0].jeu, fiche('localisation/tete/rigide'));
      expect(o.partie.etat().party[0].items?.find((i) => i.uid === 'casque')?.equipped, 'joué, le geste la porte').toBe(true);
    } finally { o.partie.fermer(); }
  });
});

describe('le volet de la carrière : un niveau alternatif et une carrière qui commence plus haut (#7492)', () => {
  const lignes = lignesJouablesDeTest('nain');
  poserLesLignesJouables(lignes);
  const { etude, suite, variante } = lignes;
  const valeursDe = (v: Entite, garde: (id: string) => boolean) => v.page!.elements.flatMap((e) => (e.type === 'liste' && garde(e.id) ? e.valeurs : []));
  const parcours = (h: Combatant) => {
    const o = partie(h);
    try { return valeursDe(volet(o.partie.etat(), 'carriere'), (id) => id === 'parcours').map((b) => [b.id, b.presse]); } finally { o.partie.fermer(); }
  };
  const nain = (over: Partial<Combatant> = {}): Combatant => ({ ...heros(5000), species: 'nains', career: etude, careerLevel: 2, ...over });
  const cle = (career: string, niveau: number, alternatif?: string) => ['niveau', career, niveau, ...(alternatif ? [alternatif] : [])].join('/');

  it('l’alternatif suit le niveau qu’il remplace, l’entrée tenue seule pressée ; il est tu à un autre peuple', () => {
    const attendu = (presse: string) => [cle(etude, 1), cle(etude, 2), cle(etude, 2, variante), ...[3, 4, 5].map((n) => cle(etude, n))].map((id) => [id, id === presse]);
    expect(parcours(nain())).toEqual(attendu(cle(etude, 2)));
    expect(parcours(nain({ niveauxPris: { [etude]: [variante] } }))).toEqual(attendu(cle(etude, 2, variante)));
    expect(parcours(nain({ species: 'humains-reiklander' })).map(([id]) => id)).not.toContain(cle(etude, 2, variante));
  });

  it('son volet passe à cette entrée ; une autre carrière s’ouvre au premier de ses niveaux', () => {
    const o = partie(nain({ careerLevel: 1 }));
    try {
      const etat = o.partie.etat();
      expect(boutonDe(volet(etat, cle(etude, 2, variante)).elements, 'devenir')?.jeu).toEqual({ type: 'changerDeCarriere', args: [ID, etude, 2, variante] });
      expect(valeursDe(volet(etat, 'carriere'), (id) => id.startsWith('classe/')).map((b) => b.id)).toContain(cle(suite, 3));
    } finally { o.partie.fermer(); }
  });
});

describe('le volet de la carrière : le niveau suivant et le changement de carrière', () => {
  /** Le volet ouvert sur la carrière, et ses listes `parcours` ou `classe/<id>`. */
  const listesDe = (v: Entite, debut: string) => v.page!.elements.filter((e): e is Choix => e.type === 'liste' && e.id.startsWith(debut));
  /** Le niveau par lequel on entre dans la carrière. */
  const niveauDEntree = (career: string): number => premierNiveau(career, catalogueDuProcessus())!.niveau;

  it('chaque autre carrière dans sa Classe, au coût de la vue : elle s’ouvre au volet, qui y passe au coût et au refus du geste', () => {
    const o = partie(heros(0));
    try {
      const etat = o.partie.etat();
      const [membre] = etat.party;
      const vue = buildAdvancementView(etat, membre);
      const classes = listesDe(volet(etat, 'carriere'), 'classe/');
      expect(classes.length).toBeGreaterThan(1);
      const carrieres = classes.flatMap((c) => c.valeurs);
      expect(carrieres.some((b) => b.id === `niveau/${CARRIERE}/1`)).toBe(false);
      for (const b of carrieres) {
        const career = b.id.split('/')[1];
        expect([b.detail, b.jeu]).toEqual([t('ecran.px', { px: vue.changeCostFor(career) }), fiche(`niveau/${career}/${niveauDEntree(career)}`)]);
      }
      const [premiere] = carrieres;
      const career = premiere.id.split('/')[1];
      const ouvert = volet(etat, premiere.id);
      const attendu = changementVers(etat, membre, vue, career, niveauDEntree(career));
      expect(boutonDe(ouvert.elements, 'devenir')).toMatchObject({ jeu: { type: 'changerDeCarriere', args: [ID, career, niveauDEntree(career)] }, refus: humanizeRefus(attendu.refus) });
      expect(attendu.refus, 'sans PX, le noyau refuse').not.toBeNull();
      expect(ouvert.page!.elements.some((e) => e.type === 'entite' && e.id.startsWith('apport/')), 'il montre ce que le niveau donne').toBe(true);
      expect(boutonDe(ouvert.elements, 'carriere')?.jeu, 'et ramène à la carrière tenue').toEqual(fiche('carriere'));
    } finally { o.partie.fermer(); }
  });

  it.each([false, true])('chaque niveau de la carrière s’ouvre au volet, le tenu pressé ; en sauter un suit la règle de saut (%s)', (saut) => {
    const o = partie({ ...sorcier(), careerLevel: 2, xp: 10_000 }, saut);
    try {
      const v = volet(o.partie.etat(), 'carriere');
      const [parcours] = listesDe(v, 'parcours');
      expect(parcours.valeurs.map((b) => [b.id, b.presse])).toEqual([1, 2, 3, 4].map((n) => [`niveau/sorcier/${n}`, n === 2]));
      expect(boutonDe(v.elements, 'niveau')?.jeu).toEqual({ type: 'changerDeCarriere', args: [ID, 'sorcier', 3] });
      const devenir = (n: number) => boutonDe(volet(o.partie.etat(), `niveau/sorcier/${n}`).elements, 'devenir');
      expect(devenir(2), 'il tient déjà ce niveau').toBeUndefined();
      expect(devenir(4)?.refus).toBe(humanizeRefus(changementVers(o.partie.etat(), o.partie.etat().party[0], buildAdvancementView(o.partie.etat(), o.partie.etat().party[0]), 'sorcier', 4).refus));
      expect(devenir(4)?.refus?.includes(t('refus.jumpNeedsGm')) ?? false).toBe(!saut);
    } finally { o.partie.fermer(); }
  });

  it('la main principale perdue s’y rachète par rang de 100 PX, au malus que la fiche dit, jusqu’à le lever (LDB 18 l.261)', () => {
    const o = partie({ ...sorcier(), xp: 500, traumas: avecSequelles([], permanentAmputations(['main-bras-ampute'], 'brasD')) });
    try {
      const bouton = () => boutonDe(volet(o.partie.etat(), 'carriere').elements, 'main-secondaire');
      for (const [i, malus] of [-20, -15, -10, -5].entries()) {
        expect(bouton()).toMatchObject({ libelle: avecCout(t('ecran.progression.mainSecondaire', { rang: i + 1, malus: avecSigne(malus) }), { px: 100 }), refus: null });
        jouerLeJeu(o, bouton()!.jeu!, fiche('carriere'));
      }
      expect(bouton()).toBeUndefined();
      expect(o.partie.etat().party[0].xp).toBe(100);
    } finally { o.partie.fermer(); }
  });

  it('ce que le niveau demande encore : chaque condition, où le héros en est, cochée une fois remplie (LDB 07 l.124-131)', () => {
    const lire = (h: Combatant) => {
      const o = partie(h);
      try {
        const passage = volet(o.partie.etat(), 'carriere').page!.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'passage')!;
        return passage.elements.map((e) => (e.type === 'puce' ? [e.id, e.valeur, e.ton] : null));
      } finally { o.partie.fermer(); }
    };
    const debutant = sorcier();
    const caracs = offresDeCarac(buildAdvancementView(partie(debutant).partie.etat(), debutant));
    const sur = caracs.length;
    expect(lire({ ...debutant, charAdvances: {} })[0]).toEqual(['condition/caracteristiques', `0 / ${sur}`, 'neutre']);
    expect(lire({ ...debutant, charAdvances: Object.fromEntries(caracs.map((c) => [c.id, 5])) })[0]).toEqual(['condition/caracteristiques', `${sur} / ${sur}`, 'reussite']);
    expect(lire(heros(0)).map((c) => c![0]), 'en 5e, les cases de carrière').toEqual(['condition/cases']);
  });

  it('un sort accessible s’apprend au bout de sa ligne et quitte « À apprendre »', () => {
    const o = partie(sorcier());
    try {
      const offert = () => puceDe(section(o.partie.etat(), 'sorts'), 'sort/offert/drain');
      const achat = boutonDe(offert()!.page!.elements, 'acheter')!;
      expect([achat.detail, achat.refus]).toEqual([t('ecran.px', { px: 50 }), null]);
      jouerLeJeu(o, achat.jeu, fiche());
      expect(o.partie.etat().party[0].spells).toContain('drain');
      expect(o.partie.etat().party[0].xp).toBe(10);
      expect(offert()).toBeUndefined();
    } finally { o.partie.fermer(); }
  });

  it('un petit prodige s’apprend sans PX sous les Sorts, autant que ses Sorts du Domaine en ouvrent (ADE3 79 l.13-15)', () => {
    const o = partie({ ...sorcier(), talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }], spells: ['mur-de-feu'] }, false, { 'magie-vdm-incantation': true });
    try {
      const sorts = () => section(o.partie.etat(), 'sorts');
      const offerts = () => sorts().filter((e) => e.id.startsWith('prodige/offert/')).map((e) => e.id);
      expect(offerts()).toEqual(['prodige/offert/attiser', 'prodige/offert/embraser', 'prodige/offert/cri-ardent']);
      const achat = boutonDe(puceDe(sorts(), 'prodige/offert/embraser')!.page!.elements, 'acheter')!;
      expect([achat.detail, achat.refus]).toEqual([t('ecran.px', { px: 0 }), null]);
      jouerLeJeu(o, achat.jeu, fiche());
      expect([o.partie.etat().party[0].prodiges, o.partie.etat().party[0].xp, offerts()]).toEqual([['embraser'], 60, []]);
      expect(puceDe(sorts(), 'prodige/0')?.libelle).toBe('Embraser');
    } finally { o.partie.fermer(); }
  });

  it('un Miracle s’apprend sous les Prières du prêtre, jamais sous ses Sorts', () => {
    const o = partie({ ...sorcier(), spells: [], xp: 500, talents: [{ talentId: 'invocation', spec: 'sigmar', times: 1 }] });
    try {
      const offerts = (id: string) => section(o.partie.etat(), id).filter((e) => e.id.startsWith('sort/offert/')).map((e) => e.id);
      expect(offerts('prieres')).toContain('sort/offert/comete-a-deux-queues');
      expect(offerts('sorts')).toEqual([]);
    } finally { o.partie.fermer(); }
  });
});

describe('ce que le héros sait déjà : le composant d’un sort, l’emplacement à choix qu’il peut tenir', () => {
  it('un sort de Domaine connu vend son composant au bout de sa ligne et au volet, au refus du geste (LDB 46 l.110-116)', () => {
    const o = partie({ ...sorcier(), spells: ['choc', 'mur-de-feu'] });
    try {
      const etat = o.partie.etat();
      const offres = composantsOfferts(etat.party[0]);
      expect(offres.map((x) => x.id)).toEqual(['mur-de-feu']);
      const lignes = section(etat, 'sorts').filter((e): e is Puce => e.type === 'puce' && /^sort\/\d+$/.test(e.id));
      const achats = lignes.map((p) => (p.page ? boutonDe(p.page.elements, 'acheter') : undefined));
      expect(achats.filter(Boolean)).toHaveLength(1);
      const vendu = lignes[achats.findIndex(Boolean)];
      const auVolet = boutonDe(volet(etat, vendu.id).elements, 'composant')!;
      expect([auVolet.jeu, auVolet.refus]).toEqual([{ type: 'acheterLaComposante', args: [ID, 'mur-de-feu'] }, humanizeRefus(offres[0].refus)]);
    } finally { o.partie.fermer(); }
  });

  it('une Compétence déjà augmentée se désigne sans achat pour l’emplacement à choix qui la couvre (LDB 09 l.34-44)', () => {
    const soldat = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Soldat', seed: 707 }), id: ID, careerLevel: 2, xp: 0 };
    const o = partie(soldat);
    try {
      const vue = buildAdvancementView(o.partie.etat(), o.partie.etat().party[0]);
      const libre = vue.skillSlotsOpen[0].options.find((x) => !x.ownedAdvances)!.skill;
      const h = o.partie.etat().party[0];
      const p = partie({ ...h, skills: [...h.skills, { ...h.skills[0], id: libre.id, ...(libre.spec ? { spec: libre.spec } : {}), advances: 5 }] });
      try {
        const id = `competence/${refKey(libre.id, libre.spec)}`;
        const b = boutonDe(volet(p.partie.etat(), id).elements, 'designer')!;
        jouerLeJeu(p, b.jeu, fiche(id));
        expect(boutonDe(volet(p.partie.etat(), id).elements, 'designer'), 'désignée, elle ne se propose plus').toBeUndefined();
        expect(p.partie.etat().party[0].xp).toBe(0);
      } finally { p.partie.fermer(); }
    } finally { o.partie.fermer(); }
  });
});

describe('un Talent déjà possédé s’apprend à son niveau suivant, jusqu’à son Maxi (LDB 10 l.9, l.18 ; #7066)', () => {
  poserLeDataset('talents', (livre) => livre.map((x) => (x.id === TALENT ? { ...x, max: 3 } : x)));
  /** Le libellé du geste qui apprend le Talent de carrière, au bout de sa ligne et au volet, et le refus du volet,
   *  pour un héros qui le possède `times` fois. */
  const lire = (times: number) => {
    const o = partie({ ...heros(10_000), talents: times ? [{ talentId: TALENT, times }] : [] });
    try {
      const etat = o.partie.etat();
      const ligne = section(etat, 'talents').find((e): e is Puce => e.type === 'puce' && e.page !== undefined)!;
      const surLaLigne = boutonDe(ligne.page!.elements, 'acheter')!;
      const auVolet = boutonDe(volet(etat, ligne.id).elements, 'apprendre')!;
      return { ligne: surLaLigne.libelle, volet: auVolet.libelle === `${surLaLigne.libelle} · ${surLaLigne.detail}`, refuse: auVolet.refus !== null };
    } finally { o.partie.fermer(); }
  };

  it('« Apprendre » le premier niveau, « Apprendre le niveau N » les suivants, « Apprendre » refusé au Maxi', () => {
    expect([0, 1, 2, 3].map(lire)).toEqual([
      { ligne: t('ecran.progression.apprendre'), volet: true, refuse: false },
      { ligne: t('ecran.progression.apprendreLeNiveau', { niveau: 2 }), volet: true, refuse: false },
      { ligne: t('ecran.progression.apprendreLeNiveau', { niveau: 3 }), volet: true, refuse: false },
      { ligne: t('ecran.progression.apprendre'), volet: true, refuse: true },
    ]);
  });
});
