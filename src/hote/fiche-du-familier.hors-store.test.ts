/**
 * #7465 — la fiche du familier est celle de tout porteur d'avancement : le joueur l'ouvre depuis la fiche de son maître,
 * y achète par les boutons de la vue, lit avant l'achat qu'un Trait est sans effet en jeu, et le maître lui donne de
 * ses PX. ADE3 68 l.5, l.12 ; ADE3 71 l.5 ; ADE3 72 ; VDM 13 l.288
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import { t } from '../i18n';
import { buildAdvancementView, creerPartie, etatInitialDuJeu, porteurParId, type Jeu } from '../noyau/index';
import { humanizeRefus } from '../noyau/codex/refus';
import { initialNet } from '../noyau/etat';
import { emptyScene } from '../noyau/monde/scene';
import { composerLeJeu } from './catalogue';
import { choixOuFormulaire, elementsDesZones, zonesDeLEtat } from './ecran.testkit';
import type { Bouton, Element, Entite, FicheOuverte, Formulaire, Puce } from './elements';
import { jouerLeJeu, type PartieDeLHote } from './jouerLeJeu';
import { tenueDesJetons } from './partie';

type Bete = Possession & { nature: 'bete' };
const UID = 'pos-familier';
const SUES = ['magick', 'saurien'];
const cat = composerLeJeu({ regles: {} });
const langues = (...specs: string[]): SkillInstance[] => specs.map((spec) => ({ id: 'langue', spec, characteristic: 'intelligence', advances: 5 }));
const heros = (label: string, careerId: string, seed: number): Combatant =>
  ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed }, cat), pos: { x: 1, y: 1 } });

/** Un maître à `pxDuMaitre` PX, un compagnon de route, et la bête du maître, née en Personnage ou non, à `xp` PX. */
function partie({ nee = true, xp = 1000, pxDuMaitre = 300, careerLevel = 1 } = {}) {
  const nu = heros('Maître', 'sorcier', 1);
  const maitre: Combatant = { ...nu, xp: pxDuMaitre, spells: ['flechette'], skills: [...nu.skills.filter((s) => s.id !== 'langue'), ...langues(...SUES)] };
  const autre = heros('Autre', 'soldat', 2);
  const fiche = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const nue: Bete = { uid: UID, nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche.id } };
  const enPersonnage = () => {
    const p = naitreEnPersonnage(nue, choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat)!, cat), sourceDeLaGraine, cat);
    return { ...p, corps: { ...p.corps, xp, careerLevel } };
  };
  const p = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [maitre, autre], partyPos: { x: 1, y: 1 }, scene: { ...emptyScene('salle', 4, 4), id: 'salle' }, possessions: [nee ? enPersonnage() : nue] },
    { graine: 7, catalogue: cat, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
  const o: PartieDeLHote = { partie: p, jetons: tenueDesJetons(p), lignes: 0, jour: null };
  return { o, maitre, autre, etat: () => p.etat() as Jeu, bete: () => porteurParId(p.etat() as Jeu, UID)!, fermer: () => p.fermer() };
}

const ouverte = (porteur: string, objet?: string): { fiche: FicheOuverte } => ({ fiche: { porteur, ...(objet === undefined ? {} : { objet }) } });
const section = (etat: Jeu, porteur: string, id: string): Element[] => zonesDeLEtat(etat, ouverte(porteur))['fiche.sections'].find((e) => e.id === `section/${id}`)?.elements ?? [];
const tete = (etat: Jeu, porteur: string): Element[] => zonesDeLEtat(etat, ouverte(porteur))['fiche.porteur'][0].elements;
const puceDe = (els: readonly Element[], id: string) => els.find((e): e is Puce => e.type === 'puce' && e.id === id);
const boutonDe = (els: readonly Element[], id: string) => els.find((e): e is Bouton => e.type === 'bouton' && e.id === id);
const volet = (etat: Jeu, objet: string): Entite => zonesDeLEtat(etat, ouverte(UID, objet))['fiche.objet'][0];
/** Le bouton d'achat au bout de la ligne `p`. */
const achat = (p: Puce) => boutonDe(p.page!.elements, 'acheter')!;
const don = (etat: Jeu) => choixOuFormulaire(etat, 'donner-des-px', ouverte(UID)) as Formulaire | undefined;
/** Les ids de tous les éléments de la fiche de `porteur`. */
const idsDeLaFiche = (etat: Jeu, porteur: string, objet?: string) => {
  const z = zonesDeLEtat(etat, ouverte(porteur, objet));
  return elementsDesZones({ a: z['fiche.porteur'], b: z['fiche.sections'], c: z['fiche.objet'], d: z['fiche.profil'] }).map((e) => e.id);
};

describe('ouvrir la fiche de la bête', () => {
  it.each([true, false])('depuis sa ligne aux possessions et depuis son dossier, née en Personnage : %s', (nee) => {
    const { o, maitre, etat, fermer } = partie({ nee });
    try {
      const ligne = section(etat(), maitre.id, 'possessions').find((e): e is Entite => e.type === 'entite' && e.id === `bien/${UID}`)!;
      const dossier = zonesDeLEtat(etat(), ouverte(maitre.id, `bien/${UID}`))['fiche.objet'][0];
      const gestes = dossier.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'gestes')!;
      for (const els of [ligne.elements, gestes.elements]) {
        const b = boutonDe(els, `fiche/${UID}`)!;
        expect(b.libelle).toBe(t('ecran.fiche.ouvrir'));
        const { panneau } = jouerLeJeu(o, b.jeu, ouverte(maitre.id));
        expect(zonesDeLEtat(etat(), panneau)['fiche.porteur'].map((e) => e.id)).toEqual([UID]);
      }
    } finally { fermer(); }
  });
});

describe('acheter avec les PX de la bête', () => {
  it('une Caractéristique au volet, une Compétence, un Talent et un Trait au bout de leur ligne', () => {
    const { o, etat, bete, maitre, fermer } = partie();
    try {
      const jouer = (b: Bouton, cout: number) => {
        const avant = bete().xp!;
        expect(b.refus).toBeNull();
        jouerLeJeu(o, b.jeu, ouverte(UID));
        expect(bete().xp).toBe(avant - cout);
        expect(puceDe(tete(etat(), UID), 'experience')?.valeur).toBe(String(avant - cout));
      };
      const vue = () => buildAdvancementView(etat(), bete());
      const carac = vue().chars.find((c) => c.inCareer)!;
      jouer(boutonDe(volet(etat(), `carac/${carac.key}`).elements, 'augmenter')!, carac.nextCost!);
      expect(bete().charAdvances?.[carac.key]).toBe(1);

      const offerts = (id: string) => section(etat(), UID, id).filter((e): e is Puce => e.type === 'puce' && !!e.page && !!boutonDe(e.page.elements, 'acheter'));
      jouer(achat(offerts('competences')[0]), vue().skills.find((s) => s.inCareer)!.nextCost!);
      const talent = vue().talents.find((x) => x.talentId && !x.times)!;
      jouer(achat(offerts('talents').find((p) => p.id === `talent/${talent.talentId}`)!), talent.nextCost);
      expect(bete().talents.some((x) => x.talentId === talent.talentId)).toBe(true);

      const trait = vue().traits.find((x) => !x.owned)!;
      const ligne = puceDe(section(etat(), UID, 'traits'), `trait/offert/${trait.trait}`)!;
      expect(achat(ligne).detail).toBe(t('ecran.px', { px: trait.cost }));
      jouer(achat(ligne), trait.cost);
      expect(bete().traits?.some((x) => x.id === trait.trait)).toBe(true);
      const pris = section(etat(), UID, 'traits').filter((e): e is Puce => e.type === 'puce' && e.libelle === trait.label);
      expect(pris.map((p) => [p.id.startsWith('trait/offert/'), achat(p).refus]), 'pris, il quitte « À apprendre » et ne se rachète pas')
        .toEqual([[false, humanizeRefus(vue().traits.find((x) => x.trait === trait.trait)!.refus)]]);
      expect(etat().party.find((h) => h.id === maitre.id)!.xp, 'le maître ne paie rien').toBe(300);
    } finally { fermer(); }
  });

  it('un Trait sans effet en jeu le dit avant l’achat, sur sa ligne et au volet ; un autre ne le dit pas', () => {
    const { etat, bete, fermer } = partie({ careerLevel: 2 });
    try {
      const offres = buildAdvancementView(etat(), bete()).traits;
      expect(new Set(offres.map((x) => x.sansEffetEnJeu)), 'témoin : les deux cas').toEqual(new Set([true, false]));
      for (const x of offres) {
        const id = `trait/offert/${x.trait}`;
        expect(puceDe(section(etat(), UID, 'traits'), id)?.valeur, x.trait).toBe(x.sansEffetEnJeu ? t('ecran.progression.sansEffet') : null);
        const faits = volet(etat(), id).page!.elements.flatMap((e) => (e.type === 'puce' ? [[e.libelle, e.valeur]] : []));
        expect(faits).toEqual([[t('ecran.progression.niveau'), String(x.niveau)], ...(x.sansEffetEnJeu ? [[t('ecran.progression.effet'), t('ecran.progression.effet.aucun')]] : [])]);
        expect(boutonDe(volet(etat(), id).elements, 'apprendre')?.refus).toBeNull();
      }
    } finally { fermer(); }
  });

  it('le passage au Niveau suivant est au volet de la carrière, au refus du noyau ; aucune autre carrière', () => {
    const { etat, bete, fermer } = partie();
    try {
      const suivant = buildAdvancementView(etat(), bete()).targets.find((x) => x.niveau === 2)!;
      const v = volet(etat(), 'carriere');
      expect(boutonDe(v.elements, 'niveau')).toMatchObject({ jeu: { type: suivant.geste.verbe, args: suivant.geste.args }, refus: humanizeRefus(suivant.refus) });
      expect(v.page!.elements.some((e) => e.id.startsWith('classe/'))).toBe(false);
    } finally { fermer(); }
  });

  it('au Niveau 3, les Langues de son maître s’offrent chacune par son nom', () => {
    const { etat, fermer } = partie({ careerLevel: 3 });
    try {
      const offertes = section(etat(), UID, 'competences').flatMap((e) => (e.type === 'puce' ? [e.libelle] : []));
      expect(offertes).toEqual(expect.arrayContaining(['Langue (Magick)', 'Langue (Saurien)']));
      expect(offertes.filter((x) => /choix|maître/i.test(x))).toEqual([]);
    } finally { fermer(); }
  });

  it('le volet d’un Trait porte l’icône de sa donnée, celle d’une chose de règle sans elle', () => {
    const { etat, fermer } = partie();
    try {
      const traits = section(etat(), UID, 'traits').filter((e): e is Puce => e.type === 'puce');
      const icones = traits.map((p) => volet(etat(), p.id).page!.elements.flatMap((e) => (e.type === 'icone' ? [e.icone] : [])));
      const deLaDonnee = traits.map((p) => [collectionDuCatalogue('traits', cat).find((x) => p.libelle.startsWith(x.label))?.icon ?? 'interface/etoile']);
      expect(icones).toEqual(deLaDonnee);
      expect(new Set(icones.map(([i]) => i === 'interface/etoile')), 'témoin : les deux cas').toEqual(new Set([true, false]));
    } finally { fermer(); }
  });

  it('une bête qui n’est pas née en Personnage garde sa fiche : ni PX, ni achat, ni don', () => {
    const { etat, fermer } = partie({ nee: false });
    try {
      expect(idsDeLaFiche(etat(), UID).filter((id) => /^(experience|acheter|proprietaire.*|donner-des-px|groupe\/offerts)$/.test(id))).toEqual([]);
      expect(boutonDe(volet(etat(), 'carac/force').elements, 'augmenter')).toBeUndefined();
      expect(section(etat(), UID, 'attaques').length).toBeGreaterThan(0);
    } finally { fermer(); }
  });
});

describe('le maître donne de ses PX', () => {
  it('de 1 à tous ceux qu’il a, son nom et ses PX à côté ; sa puce ramène à sa fiche', () => {
    const { o, etat, bete, maitre, fermer } = partie();
    try {
      const saisie = () => don(etat())!.champs.find((c) => c.type === 'saisieNombre');
      const pxDuMaitre = () => etat().party.find((h) => h.id === maitre.id)!.xp;
      expect(puceDe(tete(etat(), UID), 'proprietaire')?.valeur).toBe('Maître');
      expect(puceDe(tete(etat(), UID), 'proprietaire/px')?.valeur).toBe('300');
      const f = don(etat())!;
      expect(saisie()).toMatchObject({ nom: 'montant', min: 1, max: 300, pas: 1 });
      jouerLeJeu(o, { type: f.verbe, args: [...f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : [])), 120] }, ouverte(UID));
      expect([pxDuMaitre(), bete().xp]).toEqual([180, 1120]);
      expect(saisie()).toMatchObject({ max: 180 });
      const { panneau } = jouerLeJeu(o, puceDe(tete(etat(), UID), 'proprietaire')!.jeu!, ouverte(UID));
      expect(zonesDeLEtat(etat(), panneau)['fiche.porteur'][0].id).toBe(maitre.id);
    } finally { fermer(); }
  });

  it('un maître sans PX : le geste fermé, de la raison du noyau', () => {
    const { etat, maitre, fermer } = partie({ pxDuMaitre: 0 });
    try {
      const refus = buildAdvancementView(etat(), etat().party.find((h) => h.id === maitre.id)!).refusPx(1);
      expect(refus).not.toBeNull();
      expect([don(etat())?.refus, don(etat())?.champs.map((c) => c.type)]).toEqual([humanizeRefus(refus), ['fixe']]);
    } finally { fermer(); }
  });

  it('en coop, seul le siège du maître achète et donne : chez un autre, chaque geste dit son refus', () => {
    const { etat, maitre, autre, fermer } = partie();
    try {
      const chez = (mySeat: number): Jeu => ({ ...etat(), net: { ...initialNet(), mode: 'invite', mySeat, seatNames: { 0: 'Hôte', 1: 'Une', 2: 'Deux' }, ownership: { [maitre.id]: 1, [autre.id]: 2 } } });
      const refus = (s: Jeu) => {
        const trait = section(s, UID, 'traits').find((e): e is Puce => e.type === 'puce' && e.id.startsWith('trait/offert/'))!;
        return [don(s)!.refus, achat(trait).refus, boutonDe(volet(s, trait.id).elements, 'apprendre')!.refus];
      };
      expect(refus(chez(1))).toEqual([null, null, null]);
      const REFUSEE = t('refus.jetFerme.horsSiege');
      expect(refus(chez(2))).toEqual([REFUSEE, REFUSEE, REFUSEE]);
    } finally { fermer(); }
  });
});

describe('rien de vide ni sans objet pour une bête', () => {
  it('section par section, face à la fiche de son maître', () => {
    const { etat, maitre, fermer } = partie();
    try {
      const sections = (porteur: string) => zonesDeLEtat(etat(), ouverte(porteur))['fiche.sections'];
      const deLaBete = sections(UID);
      expect(deLaBete.map((e) => e.id)).toEqual(['section/attaques', 'section/armure', 'section/traits', 'section/competences', 'section/talents', 'section/description', 'section/parcours']);
      expect(deLaBete.filter((e) => !e.elements.length)).toEqual([]);
      expect(sections(maitre.id).map((e) => e.id), 'témoin : ce que montre le maître').toEqual(expect.arrayContaining(['section/sorts', 'section/possessions']));
      const sansObjet = (porteur: string) => idsDeLaFiche(etat(), porteur, 'carriere').filter((id) => /^(bourse|panoplies|faveurs|main-secondaire|sort\/.*|classe\/.*)$/.test(id));
      expect(sansObjet(UID)).toEqual([]);
      expect(sansObjet(maitre.id).length, 'témoin : la fiche du maître en a').toBeGreaterThan(0);
    } finally { fermer(); }
  });
});
