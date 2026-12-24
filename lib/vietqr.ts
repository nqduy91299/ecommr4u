/** Mã VietQR theo chuẩn EMVCo/NAPAS, tự dựng tại chỗ nên không phụ thuộc dịch vụ ngoài. */
export const BANKS: { bin: string; name: string }[] = [
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970441', name: 'VIB' },
  { bin: '970443', name: 'SHB' },
  { bin: '970437', name: 'HDBank' },
  { bin: '970448', name: 'OCB' },
  { bin: '970426', name: 'MSB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970449', name: 'LPBank' },
];
export const bankName = (bin: string) => BANKS.find((b) => b.bin === bin)?.name ?? bin;

const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;

/** CRC-16/CCITT-FALSE. */
export function crc16(s: string) {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

export function vietQr(o: { bin: string; account: string; amount: number; memo: string }) {
  const body =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv(
      '38',
      tlv('00', 'A000000727') +
        tlv('01', tlv('00', o.bin) + tlv('01', o.account)) +
        tlv('02', 'QRIBFTTA'),
    ) +
    tlv('53', '704') +
    tlv('54', String(o.amount)) +
    tlv('58', 'VN') +
    tlv('62', tlv('08', o.memo)) +
    '6304';
  return body + crc16(body);
}
