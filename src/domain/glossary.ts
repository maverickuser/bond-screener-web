// The glossary (LLD 4.2 "Glossary", decision 0003): the reference design's bond terms in plain words,
// with the LLD's copy edits (principal reads face value, bonds traded reads traded volume) and
// without the terms the screener has no data for. Examples quote fixed numbers; the client never
// computes them.

/** GlossaryEntry is one term: its name, its plain-words meaning and an optional practical note. */
export interface GlossaryEntry {
  readonly term: string;
  readonly meaning: string;
  readonly note?: string;
}

/** GLOSSARY holds every term the glossary dialog lists, in reading order. */
export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    term: 'Bond or NCD',
    meaning:
      'A loan you give to a company. It pays you interest and returns your money on a fixed date. NCD means non-convertible debenture, the usual kind of company bond in India.',
  },
  {
    term: 'Listed',
    meaning:
      'Traded on a stock exchange, so you can buy and sell it through your broker like a share.',
    note: "You need a demat account and a broker. Search the bond's ISIN in your broker's app.",
  },
  {
    term: 'Face value',
    meaning:
      'The amount the issuer owes you on each bond, which it repays by the maturity date. Interest is calculated on it.',
    note: 'Most bonds here have a face value of ₹1,000, ₹10,000 or ₹1 lakh.',
  },
  {
    term: 'Price',
    meaning:
      'What one bond last traded for on the exchange. It can be higher or lower than the face value.',
    note: 'A price of ₹1,040 on a ₹1,000 bond means you pay ₹40 more than you will get back as face value.',
  },
  {
    term: 'Coupon',
    meaning:
      'The yearly interest, as a percentage of the face value. It is fixed when the bond is issued.',
    note: 'A 9% coupon on ₹1,000 pays ₹90 a year.',
  },
  {
    term: 'Yield to maturity (YTM)',
    meaning:
      "What a bond returns each year if you buy it at today's price and hold it until it matures.",
    note: 'Shown only when every future payment amount is on record.',
  },
  {
    term: 'Maturity',
    meaning: 'The date the issuer repays your face value and the bond ends.',
  },
  {
    term: 'Credit rating',
    meaning:
      "A rating agency's opinion of how likely the issuer is to pay you back. AAA is the strongest. BBB is the lowest grade usually called investment grade. D means the issuer has defaulted.",
    note: 'Bonds with a lower rating usually pay more interest, because you take more risk.',
  },
  {
    term: 'Secured and senior',
    meaning:
      'A secured bond is backed by assets the lenders can claim. Senior lenders are paid before subordinated lenders if the issuer cannot pay everyone.',
  },
  {
    term: 'Credit enhancement (CE)',
    meaning:
      'A rating marked (CE) is higher because of outside support, such as a guarantee. It depends on that support holding up.',
  },
  {
    term: 'Traded volume',
    meaning:
      'How many bonds changed hands on the exchange. A bond that rarely trades can be hard to sell before maturity.',
  },
  {
    term: 'Limit order',
    meaning:
      'An order to buy at a price you set, or better. Use it for bonds, where prices can differ a lot between sellers.',
  },
  {
    term: 'ISIN',
    meaning:
      "The 12-character code that identifies a bond, such as INE721A07NX5. Use it to find the bond in your broker's app.",
  },
];
