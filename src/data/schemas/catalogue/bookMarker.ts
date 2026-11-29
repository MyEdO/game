import { memoParIdentite } from '../../../lib/memoParIdentite';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

const escapeRx = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const bookMarkerRx = memoParIdentite((cat: Catalogue): RegExp => {
  const sigles = collectionDuCatalogue('books', cat).map((b) => escapeRx(b.abbr));
  return new RegExp(`\\s*\\((?:${sigles.length ? sigles.join('|') : '(?!)'})\\)\\s*$`);
});

/** Retire le sigle de provenance final du libellé. */
export const stripBookMarker = (label: string, cat: Catalogue): string => label.replace(bookMarkerRx(cat), '');
