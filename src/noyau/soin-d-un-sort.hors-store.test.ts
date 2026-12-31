/**
 * Le soin d'un Sort ou d'une Prière (op `heal`), joué par le flux de sort : il réveille l'Inconscient qui regagne une
 * Blessure, et retire un État Hémorragique par Point de Blessure guéri, le dernier posant sa sortie. LDB 18 l.15 ;
 * LDB 16 l.107-109. #4949 Le sort et les sorties d'État sont ceux que ce fichier déclare.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { createHero } from '../engine/character';
import { poserInconscientDeSaignement } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import { applyOps } from '../engine/ops';
import { collectionDuCatalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesEtats } from '../data/schemas/defs/combat/etats';
import { file as fichierDesSorts } from '../data/schemas/defs/magie/spells';
import type { EntreeVivante } from '../data/schemas/datasets';
import { faitsDe } from '../engine/faits';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
const catalogue = () => banc.getState().catalogue;

const sorties: Readonly<Record<string, EntreeDuDataset<'etats'>['aLaSortie']>> = {
  hemorragique: [{ op: 'condition', id: { id: 'surpris' } }],
  inconscient: [{ op: 'condition', id: { id: 'a-terre' } }, { op: 'condition', id: { id: 'extenue' } }],
};

/** Une Bénédiction de fixture : +1 Blessure à la cible touchée. */
const SOIN: EntreeVivante<EntreeDuDataset<'spells'>> = {
  id: 'soin-de-fixture', type: 'spells', label: 'Soin de fixture', ecole: 'Béni', subType: null, cn: null,
  range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } }] },
  source: { book: 'livre-de-base', page: 1 }, famille: 'beni',
};
beforeEach(() => {
  const base = catalogueDuBanc();
  const catalogue = catalogueDeTest({
    ...livreDe(base),
    [fichierDesSorts]: [...collectionDuCatalogue('spells', base), SOIN],
    [fichierDesEtats]: collectionDuCatalogue('etats', base).map((etat) => ({ ...etat, aLaSortie: sorties[etat.id] })),
  });
  banc = ouvrirLeBanc({ catalogue });
});

function soignerParLaBenediction(patient: (c: Combatant) => void): Combatant {
  const pretre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'P', seed: 11 }, catalogue());
  const blesse = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 13 }, catalogue());
  poserLesBlessures(blesse, { ...blesse.wounds, current: 0 });
  patient(blesse);
  banc.setState({ party: [pretre, blesse], battle: null, pendingCascade: null });
  applyEffects(banc.getState, banc.setState, [
    { type: 'castSpell', caster: { kind: 'entite', entityId: { id: pretre.id } }, spell: { id: SOIN.id }, target: { kind: 'entite', entityId: { id: blesse.id } }, mode: 'forcerLaReussite' },
  ]);
  return banc.getState().party.find((c) => c.id === blesse.id)!;
}

describe('Soin d’un sort (op heal) : réveil et Hémorragie', () => {
  it('un Inconscient à 0 Blessure regagne 1 Blessure et reprend connaissance (LDB 18 l.15)', () => {
    const b = soignerParLaBenediction((c) => poserLEtat(c, COND.inconscient, 1, catalogue(), { auteur: null }));
    expect(b.wounds.current).toBe(1);
    expect(stacks(b, COND.inconscient, catalogue())).toBe(0);
  });

  it('un saignement de 2 États : 1 Blessure guérie en retire 1, l’Inconscient du saignement tient (LDB 16 l.105, l.107)', () => {
    const b = soignerParLaBenediction((c) => { poserLEtat(c, COND.hemorragique, 2, catalogue(), { auteur: null }); poserInconscientDeSaignement(c, null, catalogue()); });
    expect(stacks(b, COND.hemorragique, catalogue())).toBe(1);
    expect(stacks(b, COND.inconscient, catalogue())).toBe(1);
  });

  it('le dernier État Hémorragique retiré pose sa sortie, et le héros reprend connaissance : la sienne', () => {
    const b = soignerParLaBenediction((c) => { poserLEtat(c, COND.hemorragique, 1, catalogue(), { auteur: null }); poserInconscientDeSaignement(c, null, catalogue()); });
    expect(stacks(b, COND.hemorragique, catalogue())).toBe(0);
    expect(stacks(b, COND.inconscient, catalogue())).toBe(0);
    expect(stacks(b, 'surpris', catalogue())).toBe(1);
    expect(stacks(b, COND.extenue, catalogue())).toBe(1);
    expect(stacks(b, COND.aTerre, catalogue())).toBe(1);
  });

  it('les faits du soin : Blessures, Hémorragique et sa sortie, réveil et sa sortie, chacun sa ligne', () => {
    const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 13 }, catalogue());
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    poserLEtat(c, COND.hemorragique, 1, catalogue(), { auteur: null });
    poserInconscientDeSaignement(c, null, catalogue());
    const lignes = applyOps(c, [{ op: 'heal', amount: 2 }], { auteurId: null, idNeuf: idsDeTest, sourceSpellId: SOIN.id, catalogue: catalogue() });
    const faits = faitsDe(lignes);
    expect(faits.map((f) => (f.genre === 'etat' ? `${f.id} ${f.valeur}` : `${f.genre} ${f.valeur}`))).toEqual(['blessures 2', 'hemorragique -1', 'surpris 1', 'inconscient -1', 'a-terre 1', 'extenue 1']);
    expect(lignes).toHaveLength(6);
  });

  it('une potion (heal hors sort) ne retire aucune Hémorragie (LDB 16 l.107)', () => {
    const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 13 }, catalogue());
    poserLesBlessures(c, { ...c.wounds, current: 2 });
    poserLEtat(c, COND.hemorragique, 1, catalogue(), { auteur: null });
    applyOps(c, [{ op: 'heal', amount: 2 }], { auteurId: null, idNeuf: idsDeTest, catalogue: catalogue() });
    expect(stacks(c, COND.hemorragique, catalogue())).toBe(1);
  });
});
