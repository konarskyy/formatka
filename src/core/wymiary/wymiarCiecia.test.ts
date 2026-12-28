import { expect, it } from 'vitest';
import { FormatkaSchemat } from '../model/schemat';
import { formatka } from '../testy/dane';
import { wymiarCiecia } from './wymiarCiecia';

const okl = (grubosc: number) => ({ rodzaj: String(grubosc), grubosc });
const f = formatka('a', 700, 330, 1, { oklejenie: { dluga1: okl(2), dluga2: null, krotka1: okl(1), krotka2: okl(0.6) } });

it('bez odejmowania zwraca wymiar gotowy', () => {
  expect(wymiarCiecia(f, { odejmujOkleine: false })).toEqual({ dlugosc: 70000, szerokosc: 33000 });
});

it('okleina krótkich krawędzi skraca długość, a długich szerokość', () => {
  expect(wymiarCiecia(f, { odejmujOkleine: true })).toEqual({ dlugosc: 69840, szerokosc: 32800 });
});

it('setne części milimetra przechodzą bez zaokrąglenia', () => {
  const g = { ...f, dlugosc: 700.25, szerokosc: 1.15 };
  expect(FormatkaSchemat.safeParse(g).success).toBe(true);
  expect(wymiarCiecia(g, { odejmujOkleine: false })).toEqual({ dlugosc: 70025, szerokosc: 115 });
  expect(wymiarCiecia({ ...g, szerokosc: 330.05 }, { odejmujOkleine: true })).toEqual({ dlugosc: 69865, szerokosc: 32805 });
});

it('schemat odrzuca zły wymiar i podpowiada poprawkę', () => {
  expect(FormatkaSchemat.safeParse(f).success).toBe(true);
  expect(FormatkaSchemat.safeParse({ ...f, dlugosc: 0 }).error?.issues[0]?.message).toBe('Wymiar musi być większy od zera.');
  expect(FormatkaSchemat.safeParse({ ...f, dlugosc: 700.255 }).error?.issues[0]?.message).toBe('Podaj wymiar z najwyżej dwoma miejscami po przecinku.');
  expect(FormatkaSchemat.safeParse({ ...f, sztuki: 1.5 }).error?.issues[0]?.message).toBe('Liczba sztuk musi być całkowita.');
});
