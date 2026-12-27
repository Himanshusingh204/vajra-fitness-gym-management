import LegalPage, { type LegalSection } from '../components/LegalPage';

const SHORT = [
  'For a gym membership, the gym decides on refunds.',
  'For a gym owner\'s Kavach plan, you can cancel any time, but the current period is not refunded.',
  'If you were charged twice or by mistake, tell us and we will put it right.',
  'Approved refunds go back to the way you paid.',
];

const SECTIONS: LegalSection[] = [
  {
    title: 'Two kinds of payment',
    body: [
      'Members pay a **gym** for a membership. Gym owners pay **Kavach** for the software. The rules are different, so check which one applies to you.',
    ],
  },
  {
    title: 'Gym memberships',
    body: [
      'Each gym has its own refund and cancellation rules. Ask before you pay, especially for a long plan. Kavach does not decide these refunds.',
    ],
    list: [
      '**Paid at the gym**: ask the front desk. The gym returns the money itself.',
      '**Paid online through Kavach**: ask for a refund from Payments on your dashboard. The request goes to the gym, which approves or declines it.',
      '**Part refunds**: a gym may return part of the amount, for example for the time you have not used.',
    ],
  },
  {
    title: 'Plans for gym owners',
    body: [
      'You can cancel at any time. Your plan stays active until the end of the period you paid for. Once a billing period has started, monthly and yearly plans are not refunded, in full or in part. Use the free trial to check that Kavach suits your gym.',
    ],
  },
  {
    title: 'Double or wrong charges',
    body: [
      'Were you charged twice, or charged for something that never started? Write to {support} within 7 days, if you can. We check it and process a valid refund within 5 to 7 business days.',
    ],
    list: [
      'The date and amount of the payment',
      'The payment ID or a screenshot from your bank or UPI app',
      'The email address on your Kavach account',
      'Never send your card number, PIN or OTP. We do not need them.',
    ],
  },
  {
    title: 'When the money arrives',
    body: [
      'Refunds for online payments go back to the same card, bank account or UPI ID. After approval it usually takes 5 to 10 working days, depending on your bank.',
    ],
  },
  {
    title: 'If you disagree',
    body: [
      'Talk to the gym first about a membership. If you cannot agree, or the problem is with Kavach, use the [[/contact|contact page]] and tell us what happened. This policy does not limit your rights under Indian consumer law.',
    ],
  },
];

const RefundPage = () => <LegalPage path="/refund" title={'Refund & Cancellation Policy'} updated="27 December 2026" short={SHORT} sections={SECTIONS} />;

export default RefundPage;
