import { expect, it } from 'vitest';
import { type Artykul, sumujArtykuly } from './artykuly';

const a = (nrIdent: string, ilosc: string, reszta: Partial<Artykul> = {}): Artykul => ({ nrIdent, ilosc, nrArt: '', nazwa: 'Zawias', kolor: '', ...reszta });

it('sumuje ilości po numerze identyfikacyjnym ze wszystkich mebli', () => {
  const s = sumujArtykuly([
    { id: '1', mebel: 'Szafka', artykuly: [a('001', '6'), a('002', '0,1', { nazwa: 'Listwa' }), a('', '1'), a('', '1', { kolor: 'biały' })] },
    { id: '2', mebel: 'Regał', artykuly: [a('0 01', '3', { nazwa: 'Zawias, inny opis' }), a('002', '0,2', { nazwa: 'Listwa' }), a('', '4'), a('01', '5')] },
  ]);
  expect(s.map((x) => [x.nrIdent, x.nazwa, x.kolor, x.ilosc])).toEqual([
    ['002', 'Listwa', '', 0.3], ['', 'Zawias', '', 5], ['', 'Zawias', 'biały', 1], ['001', 'Zawias', '', 9], ['01', 'Zawias', '', 5],
  ]);
  expect(s[3]?.meble).toEqual([{ mebel: 'Szafka', ilosc: 6 }, { mebel: 'Regał', ilosc: 3 }]);
});

it('nieczytelnej ilości nie pomija po cichu', () => {
  expect(sumujArtykuly([{ id: '1', mebel: 'Szafka', artykuly: [a('001', 'x'), a('001', '2')] }])[0]).toMatchObject({ ilosc: 2, nieczytelne: ['Szafka'] });
});
