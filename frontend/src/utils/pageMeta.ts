// Title and description of each public static page. usePageMeta reads these in the browser and
// vite.config.ts writes them into one HTML file per page, so link previews see them without JavaScript.
import { DOCS } from './docsIndex.js';

export const PAGE_META: Record<string, { title: string; description: string; canonical?: string }> = {
  '/': {
    title: 'Kavach Fitness: Find a Gym or Manage Your Own',
    description: 'Find a gym near you and compare membership plans, or run your own gym with software for memberships, payments, attendance and workout plans. Built for India.',
  },
  '/about': {
    title: 'About Kavach Fitness',
    description: 'Learn about Kavach Fitness, the gym management platform built for Indian fitness businesses. Our story, mission and vision.',
  },
  '/gyms': {
    title: 'Find a Gym Near You | Kavach Fitness',
    description: 'Browse verified partner gyms across India, compare membership plans, facilities and locations, and join your nearest training home.',
  },
  '/membership': {
    title: 'Gym Memberships & Plans | Kavach Fitness',
    description: 'Explore verified gyms and flexible membership plans: monthly, quarterly or annual. Register, get approved and start training with Kavach Fitness.',
  },
  '/subscription': {
    title: 'Subscription Plans for Gyms | Kavach Fitness',
    description: 'Choose a Kavach Fitness platform plan for your gym: Starter, Professional or Enterprise. Pay by cash, UPI or card.',
  },
  '/contact': {
    title: 'Contact Us | Kavach Fitness',
    description: 'Get in touch with the Kavach Fitness team for questions, partnerships or support.',
  },
  '/help': {
    title: 'Help Center & FAQ | Kavach Fitness',
    description: 'Answers to common questions about Kavach Fitness: memberships, payments, bookings and account help. Search the FAQ or raise a support ticket.',
  },
  // /faq redirects to /help in the app.
  '/faq': {
    title: 'Help Center & FAQ | Kavach Fitness',
    description: 'Answers to common questions about Kavach Fitness: memberships, payments, bookings and account help. Search the FAQ or raise a support ticket.',
    canonical: '/help',
  },
  '/docs': {
    title: 'Documentation | Kavach Fitness',
    description: 'Everything about Kavach Fitness explained in plain words: accounts, memberships, fees, running a gym, apps, security and your data.',
  },
  ...Object.fromEntries(DOCS.map((d) => [`/docs/${d.slug}`, { title: `${d.title} | Kavach Fitness Docs`, description: d.summary }])),
  '/guide': {
    title: 'User Guide | Kavach Fitness',
    description: 'Step-by-step help with pictures for members, gym owners, trainers and staff: join a gym, pay fees, track your day and run your gym.',
  },
  '/download': {
    title: 'Download the App | Kavach Fitness',
    description: 'Get Kavach Fitness on Android, iPhone, Windows, Mac or Linux. Same login and plan as the website.',
  },
  '/list-your-gym': {
    title: 'List Your Gym | Kavach Fitness',
    description: 'Put your gym on Kavach Fitness. See what you need and how the review works.',
  },
  '/terms': {
    title: 'Terms & Conditions | Kavach Fitness',
    description: 'The terms and conditions governing your use of the Kavach Fitness platform, accounts and services.',
  },
  '/privacy': {
    title: 'Privacy Policy | Kavach Fitness',
    description: 'How Kavach Fitness collects, uses and protects your personal data. Read our privacy policy to understand your rights.',
  },
  '/refund': {
    title: 'Refund & Cancellation Policy | Kavach Fitness',
    description: 'Kavach Fitness refund and cancellation policy for membership plans and payments.',
  },
  '/cookies': {
    title: 'Cookie Policy | Kavach Fitness',
    description: 'How Kavach Fitness uses cookies. We only set essential cookies to keep you signed in; we do not set advertising or tracking cookies.',
  },
  '/delete-account': {
    title: 'Delete Your Account | Kavach Fitness',
    description: 'How to delete your Kavach Fitness account and what happens to your data.',
  },
};
