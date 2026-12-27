// The info buttons' explanations (LLD 3.1, AC-17): the reference design's title, plain-language text
// and worked example per topic, with the LLD's copy edits (principal reads face value). Examples
// quote fixed numbers; the client never computes them.

/** TOPIC_IDS are every info-button topic, in the order the LLD lists them. */
export const TOPIC_IDS = [
  'coupon',
  'faceValue',
  'priceAndFaceValue',
  'income',
  'rating',
  'timeToMaturity',
  'secured',
  'senior',
  'interestFrequency',
  'structure',
  'issuerType',
  'tradedVolume',
  'paymentDefault',
  'creditEnhancement',
  'ytm',
] as const;

/** TopicId is one info-button topic. */
export type TopicId = (typeof TOPIC_IDS)[number];

/** Explanation is what a topic's popover shows. */
export interface Explanation {
  readonly id: TopicId;
  readonly title: string;
  readonly text: string;
  readonly example: string;
}

/** EXPLANATIONS hold every topic's explanation, keyed by id. */
export const EXPLANATIONS: Readonly<Record<TopicId, Explanation>> = {
  coupon: {
    id: 'coupon',
    title: 'Coupon',
    text: 'The fixed interest the issuer pays every year, as a percentage of the face value. It is set when the bond is issued and does not change with the price you pay. The word after the dot is how often it is paid.',
    example:
      'A 9.5% coupon on a bond with ₹1,00,000 face value pays ₹9,500 a year, whatever price you bought it at.',
  },
  faceValue: {
    id: 'faceValue',
    title: 'Face value',
    text: 'The amount the issuer still owes you per bond, which it repays by maturity. Interest is calculated on this amount, not on what you paid. For most bonds it stays the same until maturity. Some bonds repay in parts, and then it falls after each part-payment.',
    example:
      'A bond with a face value of ₹1,000 returns ₹1,000 by maturity, even if you bought it in the market for ₹1,012 or ₹985.',
  },
  priceAndFaceValue: {
    id: 'priceAndFaceValue',
    title: 'Price and face value',
    text: 'The first number is the price in rupees at which one bond last traded on the exchange. The second is the face value, the amount the issuer still owes on that bond. If the price is above the face value you pay a premium; if it is below, you buy at a discount.',
    example:
      'A price of ₹1,012 with a face value of ₹1,000 means you pay ₹12 more than the face value. A price of ₹970 means you pay ₹30 less.',
  },
  income: {
    id: 'income',
    title: 'Income per ₹1 lakh face value a year',
    text: 'The yearly interest you would receive on ₹1,00,000 of face value, before tax. It uses the coupon, not your purchase price. It is not shown for part-repayment bonds, whose face value falls during their life.',
    example:
      'A 9.5% coupon gives ₹9,500 a year. If it is paid monthly, that is about ₹792 each month.',
  },
  rating: {
    id: 'rating',
    title: 'Credit rating',
    text: "A grade from a rating agency (CRISIL, ICRA, CARE, India Ratings and others) on how likely the issuer is to pay on time. AAA is the strongest. BBB is the lowest 'investment grade'. D means the issuer has defaulted. The rating shown comes from the most-preferred agency that rates the bond: CRISIL, then ICRA, CARE, India Ratings, then others. The bond's detail lists every agency's rating.",
    example:
      'AA-rated bonds are considered very safe. A-rated bonds usually offer a higher interest rate than AA to make up for slightly higher risk.',
  },
  timeToMaturity: {
    id: 'timeToMaturity',
    title: 'Time to maturity',
    text: 'How long until the issuer repays the face value. Longer bonds usually pay more interest but lock your money in for longer, and their price moves more when interest rates change.',
    example: 'A bond maturing in 2.5 years returns your face value in about 30 months.',
  },
  secured: {
    id: 'secured',
    title: 'Secured or unsecured',
    text: 'A secured bond is backed by specific assets (for example loans or property) that bond holders can claim if the issuer cannot pay. An unsecured bond has no such backing.',
    example:
      'If a company fails, holders of its secured bonds are paid from the pledged assets first.',
  },
  senior: {
    id: 'senior',
    title: 'Senior or subordinated',
    text: 'The order in which you are repaid if the issuer runs into trouble. Senior bonds are paid first. Subordinated bonds are paid after them, so they carry more risk and usually pay more interest.',
    example:
      'If ₹100 is left to repay ₹150 of debt, senior holders are paid before subordinated holders see anything.',
  },
  interestFrequency: {
    id: 'interestFrequency',
    title: 'Interest payment frequency',
    text: "How often the bond pays interest. Monthly and quarterly suit people who want regular income. 'At maturity' means all interest is paid together with the face value.",
    example: 'A 9% bond with ₹1,00,000 face value paying monthly gives about ₹750 each month.',
  },
  structure: {
    id: 'structure',
    title: 'Bond structure',
    text: 'A regular bond pays interest on a schedule and returns face value at the end. A zero coupon bond pays no interest and is bought at a discount. A part-repayment (amortising) bond returns face value in instalments.',
    example:
      'Zero coupon: pay ₹800 now, receive ₹1,000 in 2 years. Part-repayment: a ₹1,000 bond that returns ₹250 every year for 4 years.',
  },
  issuerType: {
    id: 'issuerType',
    title: 'Issuer type',
    text: "Who issued the bond. Government/PSU issuers are owned by the Centre or a state, such as public sector undertakings. Non-PSU issuers are other companies, such as private companies and private NBFCs. Some issuers' type is not known.",
    example:
      'A government-owned company such as a power finance corporation is Government/PSU; a large private NBFC is Non-PSU.',
  },
  tradedVolume: {
    id: 'tradedVolume',
    title: 'Liquidity (traded volume)',
    text: 'How easily you can sell a bond when you want to. This column shows how many bond units changed hands on the exchange over the period you pick in its header (1 day, 1 week, or 1 to 12 months). Many bonds trade rarely, so a short period will show 0 for most of them. The period ends at the latest trade date in the data.',
    example:
      'A bond that traded 1,000 units in the last month is easier to sell than one that traded 5, or one that did not trade at all.',
  },
  paymentDefault: {
    id: 'paymentDefault',
    title: 'Payment default',
    text: "A default means the issuer missed a due interest or principal payment. A default is recorded when a rating agency's current rating of the bond is D. Bonds with a recorded default carry a higher risk of further missed payments.",
    example:
      'CRISIL rates a bond AAA and ICRA rates it D: the rating shown is CRISIL AAA, and the bond shows "Default on record".',
  },
  creditEnhancement: {
    id: 'creditEnhancement',
    title: 'Credit enhancement',
    text: 'A rating marked (CE) or (SO) rests on support from someone other than the issuer, such as a guarantee or a structured payment mechanism. Without that support the rating could be lower.',
    example:
      'CARE BBB (CE): the bond is rated BBB because a guarantor stands behind it, not on the issuer alone.',
  },
  ytm: {
    id: 'ytm',
    title: 'Yield to maturity (YTM)',
    text: "The yearly return if you buy at this price, hold the bond to maturity and every payment arrives as NSDL lists it, or as the bond's terms give it where a mark says the schedule was repaired. It is worked out as XIRR: on the price plus the interest built up since the last payment, counting actual days over 365 and compounding once a year, from the settlement day after the trade. When we cannot tell whether the price already includes that interest, we assume it does not. But if that gives a yield more than 3 percentage points below the coupon, and assuming it does gives one more than 3 points above the coupon, we show no yield.",
    example:
      'A bond bought for ₹98,000 the day after a payment, that pays ₹6,670 a year later and ₹1,06,670 at maturity two years later, yields about 7.79% a year.',
  },
};
