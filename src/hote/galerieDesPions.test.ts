// MyEdO/game#6485
import { describe, expect, it } from 'vitest';
import { raceAppearance, trappings } from '../data';
import { armeDessineePortee, bouclierDessinePorte } from './armesDuPion';
import { sectionsDeLaGalerie } from './galerieDesPions';

const sections = sectionsDeLaGalerie();
const races = sections.find((s) => s.id === 'races')!;
const enSoldat = races.groupes.find((g) => g.titre === 'En soldat');

describe('la galerie des pions, en soldat', () => {
  it('montre chaque race de rendu en soldat, après les races sans carrière', () => {
    expect(races.groupes.map((g) => g.titre)).toEqual(['Sans carrière', 'En soldat']);
    expect(enSoldat!.pions.map((p) => [p.id, p.libelle])).toEqual(raceAppearance.map((r) => [`${r.id}-soldat`, `${r.label} (soldat)`]));
  });

  it('habille le skaven de l’uniforme de soldat, une arme rangée au dos et une à la ceinture', () => {
    const portees = enSoldat!.pions.find((p) => p.id === 'skaven-soldat')!.apparence!.portee!.portees;
    expect(portees.some((p) => p.par?.type === 'tenue' && p.par.id === 'uniforme-de-soldat')).toBe(true);
    const rangees = portees.filter((p) => p.cle.champ === 'apparence' && p.point !== 'main' && p.point !== 'secondaire').map((p) => p.point);
    expect(rangees).toHaveLength(2);
    expect(rangees.filter((point) => point === 'dos')).toHaveLength(1);
    expect(rangees.filter((point) => point?.startsWith('ceinture_'))).toHaveLength(1);
  });
});

describe('la galerie des pions, armes et boucliers (#6442)', () => {
  const objets = trappings.filter((t) => (t.categorie === 'melee' || t.categorie === 'distance') && !t.unarmed);
  const pions = new Map(sections.find((s) => s.id === 'armes')!.groupes.flatMap((g) => g.pions).map((p) => [p.id, p.apparence!.portee!.portees]));
  const TENU = ['main', 'secondaire'];
  /** Le pion `id` montre-t-il un dessin, au poing ou rangé selon `auPoing` ? */
  const montre = (id: string, auPoing: boolean) => pions.get(id)?.some((p) => p.cle.champ === 'apparence' && TENU.includes(p.point!) === auPoing && (armeDessineePortee(p) ?? bouclierDessinePorte(p)) !== undefined) ?? false;

  it('chaque arme et chaque bouclier du catalogue se dessine au poing, sous chacune de ses formes', () => {
    expect(objets.filter((t) => !montre(t.id, true)).map((t) => t.id)).toEqual([]);
    expect(objets.flatMap((t) => (t.formChoices ?? []).filter((id) => id !== t.shape?.id).map((id) => `${t.id}-${id}`)).filter((id) => !montre(id, true))).toEqual([]);
  });

  it('chacun se dessine à son rangement quand il en a un', () => {
    expect(objets.filter((t) => t.rangement && !montre(`${t.id}-rangee`, false)).map((t) => t.id)).toEqual([]);
  });
});
