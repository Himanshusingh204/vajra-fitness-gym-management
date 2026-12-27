import LegalPage, { type LegalSection } from '../components/LegalPage';

const SHORT = [
  'We use a few essential cookies, so you can stay signed in.',
  'We do not use advertising or tracking cookies.',
  'You can clear them in your browser at any time. You will need to sign in again.',
];

const SECTIONS: LegalSection[] = [
  {
    title: 'What a cookie is',
    body: [
      'A cookie is a small note that a website saves in your browser. Browsers can also keep small settings in a place called local storage. We use both, and list them all here.',
    ],
  },
  {
    title: 'Cookies we set',
    list: [
      '**refreshToken** keeps you signed in. It lasts up to 7 days if you choose Remember me, or until you close the browser if you do not. Scripts on the page cannot read it.',
      '**sessionOnly** remembers that you did not choose Remember me.',
    ],
  },
  {
    title: 'Settings saved in your browser',
    list: [
      '**vf-theme** remembers light or dark mode.',
      '**vf-cookie-consent** remembers that you closed the cookie notice.',
      '**vf-member-gym** remembers which gym you were looking at, if you belong to several.',
    ],
  },
  {
    title: 'What we do not do',
    body: [
      'We set no advertising cookies, and we do not follow you across other websites. We count page views and measure speed with a tool that works without cookies.',
    ],
  },
  {
    title: 'Other companies',
    body: [
      'Some parts of the site come from other companies, which may set their own cookies:',
    ],
    list: [
      'Razorpay, when you open an online payment.',
      'Google Maps, on gym pages that show a map.',
      'Google Fonts sends the lettering to your browser and sees your IP address when it does.',
      'Vercel, our host, may use a short check to tell people from bots when you sign up or sign in.',
    ],
  },
  {
    title: 'Managing cookies',
    body: [
      'You can block or clear cookies in your browser settings. If you block ours, you can still read the public pages, but you cannot stay signed in.',
    ],
  },
  {
    title: 'Changes and questions',
    body: [
      'If we ever want to use other kinds of cookies, we will ask you first and update this page. Questions? Write to {support}, or read the [[/privacy|privacy policy]].',
    ],
  },
];

const CookiesPage = () => <LegalPage path="/cookies" title={'Cookie Policy'} updated="27 December 2026" short={SHORT} sections={SECTIONS} />;

export default CookiesPage;
