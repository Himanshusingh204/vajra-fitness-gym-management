import LegalPage, { type LegalSection } from '../components/LegalPage';

const SHORT = [
  'We collect what is needed to run your membership or your gym, and no more.',
  'We do not sell your data, and we do not use advertising cookies.',
  'Your gym sees the details it needs to serve you. Other gyms do not.',
  'You can correct your details, or delete your account, from your profile.',
];

const SECTIONS: LegalSection[] = [
  {
    title: 'Who this covers',
    body: [
      'This policy covers the Kavach Fitness website and apps. It applies to members, gym owners, trainers, staff and visitors.',
      'Your gym also keeps its own records about you, for example on paper or in its own phone. The gym is responsible for those. Ask the gym about them.',
    ],
  },
  {
    title: 'What we collect',
    list: [
      '**Account details**: name, username, email, mobile number and a scrambled version of your password.',
      '**Optional details**: date of birth, gender, address and emergency contact, if you choose to add them.',
      '**Membership records**: your gym, plan, fees, attendance, classes and training sessions.',
      '**Fitness details you enter**: weight, measurements, steps, water, sleep and exercise minutes, plus the workouts and diet plans your trainer writes.',
      '**Gym business details**: for owners, the business information and documents used to check the gym.',
      '**Messages**: support tickets, enquiries and reviews you send.',
      '**Technical details**: IP address, browser type and the time of requests, used to keep the service safe and working.',
      '**Phone notifications**: a device token, only if you allow notifications in the app.',
    ],
  },
  {
    title: 'What we use it for',
    list: [
      'To run your account, membership and bookings.',
      'To record fees, make receipts and match online payments.',
      'To send reminders and messages about your membership or your gym.',
      'To answer you when you ask for help.',
      'To stop misuse, such as password guessing and fake sign-ups.',
      'To meet legal duties, such as keeping tax records.',
    ],
  },
  {
    title: 'Who can see it',
    body: [
      'We do not sell your data. People see only what they need:',
    ],
    list: [
      '**Your gym** sees your name, contact details, plan, fees, attendance and bookings at that gym.',
      '**Your trainer** sees the workouts, diet plans and progress they help you with.',
      '**The public** sees a review you write, with your first name and the first letter of your surname.',
      '**Our team** sees account and gym records when needed for support, reviews of new gyms, or safety.',
      '**Authorities** may receive data when the law requires it.',
    ],
  },
  {
    title: 'Companies that help us run Kavach',
    body: [
      'We use other companies for parts of the service. They handle data for us, under their own privacy policies:',
    ],
    list: [
      'Razorpay, for online payments. We never see or store your card number.',
      'Neon, for the database, and Upstash, for short-term storage that makes pages faster.',
      'Vercel and Render, for running the website and server.',
      'Vercel also counts page views and measures speed without cookies, and checks that sign-ups come from people and not bots.',
      'Expo, Google and Apple, for delivering phone notifications.',
      'Google Fonts, for the lettering on the website. Your browser contacts Google to load it.',
      'Google Maps, on gym pages that show a map.',
    ],
  },
  {
    title: 'Where it is kept and how we protect it',
    body: [
      'Our database is in Singapore. Some of the companies above may handle data in other countries.',
      'Connections are encrypted, passwords are stored in a form that cannot be read back, and access to live data is limited to people who need it. No system is perfect. If a breach affects you, we will tell you and the authorities as the law requires.',
    ],
  },
  {
    title: 'How long we keep it',
    body: [
      'We keep your details while your account is open. When you delete it, your personal details are removed. Fee and payment records stay without your name for as long as tax law requires. Backups are replaced over time, so a deleted detail can remain in an older backup for a while.',
    ],
  },
  {
    title: 'Your choices and rights',
    body: [
      'Indian law, including the Digital Personal Data Protection Act, 2023, gives you rights over your data. You can:',
    ],
    list: [
      'See and correct your details from your profile.',
      'Ask us for a copy or a summary of what we hold.',
      'Take back a permission, for example by turning off notifications.',
      '[[/delete-account|Delete your account]].',
      'Complain to us, and then to the Data Protection Board of India if we do not solve it.',
    ],
  },
  {
    title: 'Children',
    body: [
      'Accounts are for people aged 18 or over. If you are younger, a parent or guardian must agree and manage the membership with the gym. If you think a child has signed up without permission, tell us and we will remove the account.',
    ],
  },
  {
    title: 'Changes to this policy',
    body: [
      'When we change this page we update the date at the top. If a change affects you in an important way, we will tell you on the website or by email before it starts.',
    ],
  },
  {
    title: 'Contact',
    body: [
      'For a privacy question or complaint, write to {support} or use the [[/contact|contact page]].',
    ],
  },
];

const PrivacyPage = () => <LegalPage path="/privacy" title={'Privacy Policy'} updated="27 December 2026" short={SHORT} sections={SECTIONS} />;

export default PrivacyPage;
