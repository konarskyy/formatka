import { useObservable } from 'dexie-react-hooks';
import { useState } from 'react';
import { cloud } from '../db/wspolne';
import { Okno } from './Okno';

type Interakcja = NonNullable<typeof cloud.userInteraction.value>;

const TYTULY: Partial<Record<Interakcja['type'], string>> = { email: 'Zaloguj się', otp: 'Wpisz kod', 'logout-confirmation': 'Wylogować mimo to?', 'message-alert': 'Nie udało się' };
const PRZYCISKI: Partial<Record<Interakcja['type'], string>> = { email: 'Wyślij kod', otp: 'Zaloguj', 'logout-confirmation': 'Wyloguj i odrzuć zmiany', 'message-alert': 'Rozumiem' };
const KOMUNIKATY: Record<string, (p: Record<string, string>) => string> = {
  OTP_SENT: (p) => `Wysłaliśmy jednorazowy kod na adres ${p['email'] ?? 'e-mail'}.`,
  INVALID_OTP: () => 'Kod jest błędny albo wygasł.',
  INVALID_EMAIL: () => 'Wpisz poprawny adres e-mail.',
  LOGOUT_CONFIRMATION: (p) => `Niewysłane zmiany: ${p['numUnsyncedChanges'] ?? ''}. Po wylogowaniu przepadną. Połącz się z internetem i poczekaj na synchronizację albo zapisz kopię zapasową.`,
  USER_NOT_REGISTERED: () => 'Tego adresu nie ma wśród osób z dostępem.',
  USER_NOT_ACCEPTED: () => 'Ten adres nie ma dostępu.',
  USER_DEACTIVATED: () => 'Dostęp dla tego adresu jest wyłączony.',
  NO_SEATS_AVAILABLE: () => 'Baza ma już komplet użytkowników.',
  LICENSE_LIMIT_REACHED: () => 'Baza ma już komplet użytkowników.',
};

/** Pytania logowania z Dexie Cloud po polsku. */
export function OknoLogowania() {
  const pytanie = useObservable(cloud.userInteraction);
  return pytanie ? <Pytanie key={pytanie.type + pytanie.alerts.map((a) => a.message).join()} pytanie={pytanie} /> : null;
}

function Pytanie({ pytanie }: { pytanie: Interakcja }) {
  const [wartosc, setWartosc] = useState('');
  const pole = pytanie.type === 'email' || pytanie.type === 'otp' ? pytanie.type : null;
  return (
    <Okno tytul={TYTULY[pytanie.type] ?? pytanie.title} onZamknij={() => { pytanie.onCancel(); }}>
      {pytanie.alerts.map((a) => (
        <p key={a.message} role={a.type === 'info' ? 'status' : 'alert'} className={`mb-4 text-lg ${a.type === 'info' ? '' : 'font-semibold text-blad'}`}>{KOMUNIKATY[a.messageCode]?.(a.messageParams) ?? a.message}</p>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); pytanie.onSubmit(pole === 'email' ? { email: wartosc.trim() } : pole === 'otp' ? { otp: wartosc.trim() } : {}); }}>
        {pole ? (
          <label className="mb-5 block font-semibold">{pole === 'email' ? 'Adres e-mail' : 'Kod z e-maila'}
            <input autoFocus required type={pole === 'email' ? 'email' : 'text'} autoComplete={pole === 'email' ? 'email' : 'one-time-code'} className="pole mt-1 font-normal" value={wartosc} onChange={(e) => { setWartosc(e.target.value); }} />
          </label>
        ) : null}
        <div className="flex gap-2">
          <button type="submit" className="przycisk przycisk-glowny">{PRZYCISKI[pytanie.type] ?? pytanie.submitLabel}</button>
          {pytanie.type === 'message-alert' ? null : <button type="button" className="przycisk" onClick={() => { pytanie.onCancel(); }}>Anuluj</button>}
        </div>
      </form>
    </Okno>
  );
}
