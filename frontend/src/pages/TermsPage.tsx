import LegalPage, { type LegalSection } from '../components/LegalPage';

const SHORT = [
  'Kavach is the software. The gym you join is a separate business with its own rules.',
  'Keep your login to yourself and give correct details.',
  'Gym owners must look after their members\' data and be honest in their listing.',
  'Train within your limits and ask a doctor if you are unsure.',
];

const SECTIONS: LegalSection[] = [
  {
    title: 'Agreeing to these terms',
    body: [
      'By making an account or using Kavach Fitness, you agree to these terms, the [[/privacy|privacy policy]] and the [[/refund|refund policy]]. If you do not agree, please do not use the service. If you act for a gym, you confirm that you are allowed to agree on its behalf.',
    ],
  },
  {
    title: 'What Kavach does',
    body: [
      'Kavach Fitness gives gyms software to manage members, fees, classes and staff, and helps people find and join gyms. We do not own or run the gyms on the platform. Your membership is an agreement between you and the gym.',
    ],
  },
  {
    title: 'Your account',
    list: [
      'Give correct details and keep them up to date.',
      'Keep your password private. You are responsible for what happens under your login.',
      'Use one account per person. Do not share it or pass it on.',
      'You must be 18 or over, or have a parent or guardian who agrees.',
      'Tell us quickly if you think someone else is using your account.',
    ],
  },
  {
    title: 'Gym memberships',
    body: [
      'The gym sets its plans, prices, timings and rules, and decides who joins. Follow the gym\'s rules, respect the staff and other members, and use equipment with care. A membership is for you alone and cannot be given to someone else, unless your gym agrees.',
    ],
  },
  {
    title: 'Fees and payments',
    body: [
      'Fees are normally paid in advance. If a fee is overdue, the gym may pause your membership. Online payments, where available, go through Razorpay. The price you see before you pay is the price you agree to, including any tax shown.',
    ],
  },
  {
    title: 'Plans for gym owners',
    body: [
      'A gym can start with a free trial and then choose a paid plan. Each plan has limits, shown on the [[/subscription|subscription page]]. We give 30 days written notice before we change the price of a plan. A new price applies from your next billing period.',
      'You can cancel at any time, and the plan runs until the end of the period you paid for.',
    ],
  },
  {
    title: 'Duties of gym owners',
    list: [
      'List a real gym with honest photos, prices and facilities.',
      'Hold the licences and registrations your business needs.',
      'Collect and use member data only to run your gym, and follow data protection law.',
      'Message members only when they have agreed to it, and stop when they ask.',
      'Honour the memberships you sell and handle refunds fairly.',
      'Remove access for team members who leave.',
    ],
  },
  {
    title: 'What is not allowed',
    list: [
      'Trying to reach other people\'s accounts or another gym\'s records.',
      'Sending spam, or posting anything false, hateful or illegal.',
      'Writing fake reviews, or paying for them.',
      'Copying the platform, overloading it or trying to break its security.',
      'Using the service for anything against the law.',
    ],
  },
  {
    title: 'Reviews and content you post',
    body: [
      'What you post stays yours. You let us show it on Kavach as part of the service. We may remove content that breaks these terms.',
    ],
  },
  {
    title: 'Health and safety',
    body: [
      'Exercise carries risk. Talk to a doctor before you start, especially if you have an injury or a health condition. Workouts, diet plans, goals and numbers on Kavach are general information, not medical advice. The gym is responsible for its premises, equipment and staff.',
    ],
  },
  {
    title: 'Our software and brand',
    body: [
      'The Kavach Fitness software, design and name belong to us. You may use them only as part of the service. Please ask in writing before you copy or resell anything.',
    ],
  },
  {
    title: 'Service and responsibility',
    body: [
      'We work to keep Kavach running, but we cannot promise that it will never stop or have a fault. As far as the law allows, we are not responsible for injuries, losses or damage at a gym, for a gym\'s decisions, or for indirect losses. Nothing here takes away rights that the law gives you and that cannot be given up.',
    ],
  },
  {
    title: 'Suspending or closing accounts',
    body: [
      'You can [[/delete-account|close your account]] at any time. We may pause or close an account that breaks these terms, puts others at risk or is used for fraud. Where we can, we tell you why and give you a chance to respond.',
    ],
  },
  {
    title: 'Law and disputes',
    body: [
      'These terms follow the laws of India. Please [[/contact|contact us]] first, since most problems can be solved by talking. If that does not work, Indian courts will decide.',
    ],
  },
  {
    title: 'Changes and contact',
    body: [
      'We update the date at the top when these terms change, and tell you about important changes before they start. Questions? Write to {support}.',
    ],
  },
];

const TermsPage = () => <LegalPage path="/terms" title={'Terms & Conditions'} updated="27 December 2026" short={SHORT} sections={SECTIONS} />;

export default TermsPage;
