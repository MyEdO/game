/**
 * La progression d'un membre du groupe à la fiche (`fiche.sections`, `section/progression`, #5205) : les offres de sa
 * vue d'avancement lues au noyau, chacune jouée par son bouton. CRB 045 ; CRB 048 l.21-25
 */
import { describe, it, expect } from 'vitest';
import { buildAdvancementView, creerPartie, etatInitialDuJeu, offresDeCarac, offresDeCompetence, offresDeTalent, refKey, type Jeu } from '../noyau/index';
import { poserLaCarriereDeTest } from '../data/carriereDeTest.testkit';
import { emptyScene } from '../noyau/monde/scene';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { composerLeJeu } from './catalogue';
import { zonesDeLEtat } from './ecran.testkit';
import type { Bouton, Choix, Element, Entite, Puce } from './elements';
import { jouerLeJeu, type PartieDeLHote } from './jouerLeJeu';
import { tenueDesJetons } from './partie';

const ID = 'heros';
const CARRIERE = poserLaCarriereDeTest('progression').carriere;

/** Un héros au modèle 5e, au niveau 1 de la carrière de fixture `CARRIERE`, à `xp` PX. */
const heros = (xp: number): Combatant => combattantDeTest({ id: ID, label: 'Héros', kind: 'heros', career: CARRIERE, careerLevel: 1, xp, progression: '5e', pos: { x: 1, y: 1 } });

/** La partie du héros `h` seul dans une salle, hors combat. */
function partie(h: Combatant, saut = false): PartieDeLHote {
  const scene = { ...emptyScene('salle', 4, 4), id: 'salle' };
  const p = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [h], partyPos: { x: 1, y: 1 }, scene }, { graine: 7, catalogue: composerLeJeu({ regles: { 'progression-saut-de-niveau': saut } }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  return { partie: p, jetons: tenueDesJetons(p), lignes: 0, jour: null };
}

const FICHE = { fiche: { porteur: ID } };

/** Les éléments de la section Progression de la fiche ouverte du héros. */
const progression = (etat: Jeu): Element[] => zonesDeLEtat(etat, FICHE)['fiche.sections'].find((e) => e.id === 'section/progression')?.elements ?? [];

/** L'offre `id` de la progression. */
const offre = (etat: Jeu, id: string): Entite => progression(etat).find((e): e is Entite => e.type === 'entite' && e.id === id)!;
const puceDe = (o: Entite, id: string) => o.elements.find((e): e is Puce => e.type === 'puce' && e.id === id)!;
const boutonDe = (o: Entite) => o.elements.find((e): e is Bouton => e.type === 'bouton' && e.id === 'acheter')!;

describe('la progression d’un membre du groupe à sa fiche (#5205)', () => {
  it('chaque offre de Caractéristique, de Compétence et de Talent de carrière, son coût et son geste lus au noyau', () => {
    const o = partie(heros(10_000));
    const etat = o.partie.etat();
    const vue = buildAdvancementView(etat, etat.party[0]);
    const attendues = [
      ...offresDeCarac(vue).map((x) => ({ id: `carac/${x.id}`, cout: x.cout, geste: x.geste, refus: x.refus })),
      ...offresDeCompetence(vue).map((x) => ({ id: `competence/${refKey(x.ref.id, x.ref.spec)}`, cout: x.cout, geste: x.geste, refus: x.refus })),
      ...offresDeTalent(vue).map((x) => ({ id: `talent/${refKey(x.ref.id, x.ref.spec)}`, cout: x.cout, geste: x.geste, refus: x.refus })),
    ];
    expect(attendues.some((a) => a.id.startsWith('carac/')) && attendues.some((a) => a.id.startsWith('competence/')) && attendues.some((a) => a.id.startsWith('talent/')), 'la carrière offre des trois').toBe(true);
    const lues = progression(etat).filter((e): e is Entite => e.type === 'entite' && e.id !== 'niveau');
    expect(lues.map((e) => ({ id: e.id, cout: puceDe(e, 'cout').valeur, jeu: boutonDe(e).jeu, refus: boutonDe(e).refus })))
      .toEqual(attendues.map((a) => ({ id: a.id, cout: a.cout === null ? null : t('ecran.px', { px: a.cout }), jeu: { type: a.geste.verbe, args: a.geste.args }, refus: a.refus })));
    expect(progression(etat).find((e) => e.id === 'experience'), 'ses PX').toMatchObject({ libelle: t('ecran.experience'), valeur: '10000' });
    o.partie.fermer();
  });

  it('le bouton d’une offre joué : les PX dépensés, la Caractéristique augmentée', () => {
    const o = partie(heros(10_000));
    const [carac] = offresDeCarac(buildAdvancementView(o.partie.etat(), o.partie.etat().party[0]));
    const avant = offre(o.partie.etat(), `carac/${carac.id}`);
    jouerLeJeu(o, boutonDe(avant).jeu, FICHE);
    const h = o.partie.etat().party[0];
    expect(h.xp).toBe(10_000 - carac.cout!);
    expect(h.charAdvances?.[carac.id] ?? 0).toBeGreaterThan(carac.points);
    expect(puceDe(offre(o.partie.etat(), `carac/${carac.id}`), 'points').valeur, 'ses points relus').toBe(String(h.charAdvances?.[carac.id]));
    o.partie.fermer();
  });

  it('une offre trop chère : son bouton fermé, avec la raison du noyau', () => {
    const riche = partie(heros(10_000));
    const [carac] = offresDeCarac(buildAdvancementView(riche.partie.etat(), riche.partie.etat().party[0]));
    riche.partie.fermer();
    const o = partie(heros(carac.cout! - 1));
    const refus = offresDeCarac(buildAdvancementView(o.partie.etat(), o.partie.etat().party[0])).find((x) => x.id === carac.id)!.refus;
    expect(refus, 'le noyau la refuse').not.toBeNull();
    expect(boutonDe(offre(o.partie.etat(), `carac/${carac.id}`)).refus).toBe(refus);
    o.partie.fermer();
  });
});

describe('les listes d’achat de la progression', () => {
  function sorcier() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Sorcier', seed: 707, careerTalent: { id: 'magie-mineure' }, talentsRolled: false });
    h.spells = ['flechette', 'choc'];
    h.characteristics['force-mentale'] = 25;
    return { ...h, id: ID, pos: { x: 1, y: 1 }, xp: 60 };
  }

  it('chaque autre carrière dans sa Classe, au coût et au refus de la vue du noyau', () => {
    const o = partie(heros(0));
    try {
      const etat = o.partie.etat();
      const vue = buildAdvancementView(etat, etat.party[0]);
      const classes = progression(etat).filter((e): e is Choix => e.type === 'liste' && e.id.startsWith('classe/'));
      expect(classes.length).toBeGreaterThan(1);
      const carrieres = classes.flatMap((c) => c.valeurs);
      expect(carrieres.some((b) => b.id === CARRIERE)).toBe(false);
      for (const b of carrieres) {
        expect(b.libelle).toContain(t('ecran.px', { px: vue.changeCostFor(b.id) }));
        expect(b.jeu).toEqual({ type: 'changerDeCarriere', args: [ID, b.id, 1] });
        expect(b.refus).toBe(vue.refusChangementVers(b.id));
      }
    } finally { o.partie.fermer(); }
  });

  it.each([false, true])('les niveaux en plus du suivant respectent la règle de saut (%s)', (saut) => {
    const o = partie({ ...sorcier(), careerLevel: 2 }, saut);
    try {
      const etat = o.partie.etat();
      const niveaux = progression(etat).find((e): e is Choix => e.type === 'choix' && e.id === 'autresNiveaux');
      expect(niveaux?.valeurs.map((b) => b.id)).toEqual(saut ? ['1', '4'] : ['1']);
      expect(boutonDe(offre(etat, 'niveau')).jeu).toEqual({ type: 'changerDeCarriere', args: [ID, 'sorcier', 3] });
    } finally { o.partie.fermer(); }
  });

  it('un sort accessible se paie par son geste et disparaît de la liste des achats', () => {
    const o = partie(sorcier());
    try {
      const sorts = () => progression(o.partie.etat()).find((e): e is Choix => e.type === 'liste' && e.id === 'sorts')?.valeurs ?? [];
      const achat = sorts().find((b) => b.id === 'drain')!;
      expect(achat.libelle).toContain(t('ecran.px', { px: 50 }));
      expect(achat.refus).toBeNull();
      jouerLeJeu(o, achat.jeu, FICHE);
      expect(o.partie.etat().party[0].spells).toContain('drain');
      expect(o.partie.etat().party[0].xp).toBe(10);
      expect(sorts().some((b) => b.id === 'drain')).toBe(false);
    } finally { o.partie.fermer(); }
  });
});
