export function pobierz(nazwa: string, tresc: BlobPart, typ: string): void {
  const url = URL.createObjectURL(new Blob([tresc], { type: typ }));
  const a = document.createElement('a');
  a.href = url;
  // Znaki zakazane w nazwach plików na Macu i w Windows.
  a.download = nazwa.replace(/[\\/:*?"<>|]/g, '-');
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); }, 10_000);
}
