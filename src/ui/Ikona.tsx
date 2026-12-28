const IKONY = {
  lista: 'M2.500 3.500h11M2.500 8h11M2.500 12.500h11',
  kalkulator: 'M3.500 1.500h9v13h-9zM5.500 4.500h5M5.600 8h.01M8 8h.01M10.400 8h.01M5.600 11h.01M8 11h.01M10.400 11h.01',
  plyta: 'M2 3h12v10H2zM7 3v10M7 8h7',
  plus: 'M8 3v10M3 8h10',
  drukuj: 'M4.500 6V2h7v4M4.500 11.500h-2V6h11v5.500h-2M4.500 9.500h7V14h-7z',
  plik: 'M8 10V2M5 4.800L8 2l3 2.800M2.500 10v3.500h11V10',
  okucia: 'M5.500 2.500v11M10.500 2.500v11M2.500 5.500h11M2.500 10.500h11',
  kopiuj: 'M5.500 5.500h8v8h-8zM10.500 3v-.500h-8v8H3',
  kosz: 'M3 4.500h10M6 4.500v-2h4v2M4.300 4.500l.6 9h6.200l.6-9',
  usun: 'M4 4l8 8M12 4l-8 8',
  ustawienia: 'M2 5h7M12 5h2M2 11h2M7 11h7M10.500 3.400a1.600 1.600 0 100 3.200 1.600 1.600 0 000-3.200zM5.500 9.400a1.600 1.600 0 100 3.200 1.600 1.600 0 000-3.200z',
  cofnij: 'M6 3L2.500 6.500 6 10M2.500 6.500h7a3.500 3.500 0 010 7H7',
  ponow: 'M10 3l3.500 3.500L10 10M13.500 6.500h-7a3.500 3.500 0 000 7H9',
} as const;

export function Ikona({ nazwa }: { nazwa: keyof typeof IKONY }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" className="flex-none"><path d={IKONY[nazwa]} /></svg>;
}
