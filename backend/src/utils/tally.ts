import { APP_TIMEZONE } from './time';

export type TallyVoucher = {
  id: string;
  type: 'Receipt' | 'Payment';
  date: Date;
  narration: string;
  /** Debit lines are positive, credit lines negative. They must add up to zero. */
  lines: { ledger: string; paise: number }[];
};

const esc = (s: string) =>
  // XML 1.0 does not allow most control characters, even escaped.
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u001f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const tallyDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE }).format(d).replace(/-/g, '');

// Tally writes debits as negative amounts with ISDEEMEDPOSITIVE set to Yes.
const line = ({ ledger, paise }: TallyVoucher['lines'][number]) =>
  `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>${paise > 0 ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE><AMOUNT>${(-paise / 100).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`;

const message = (body: string) => `<TALLYMESSAGE xmlns:UDF="TallyUDF">${body}</TALLYMESSAGE>`;

// REMOTEID is our own row id, so importing the same period twice updates the
// vouchers instead of adding them again.
export const tallyXml = (ledgers: Record<string, string>, vouchers: TallyVoucher[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC><REQUESTDATA>
${[
  ...Object.entries(ledgers).map(([name, parent]) =>
    message(`<LEDGER NAME="${esc(name)}" ACTION="Create"><NAME.LIST><NAME>${esc(name)}</NAME></NAME.LIST><PARENT>${esc(parent)}</PARENT></LEDGER>`),
  ),
  ...vouchers.map((v) =>
    message(
      `<VOUCHER REMOTEID="${esc(v.id)}" VCHTYPE="${v.type}" ACTION="Create"><DATE>${tallyDate(v.date)}</DATE><VOUCHERTYPENAME>${v.type}</VOUCHERTYPENAME><NARRATION>${esc(v.narration)}</NARRATION>${v.lines.map(line).join('')}</VOUCHER>`,
    ),
  ),
].join('\n')}
</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
`;
