'use client';
export function PrintButton() {
  return (
    <button type="button" onClick={() => print()} className="btn btn-sm btn-line no-print">
      In phiếu
    </button>
  );
}
