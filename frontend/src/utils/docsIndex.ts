// The list of documentation articles. Kept apart from their text, which only the Documentation page loads.
// A new article also needs its address in SITEMAP_PAGES (backend/src/controllers/content.controller.ts).
export const DOC_GROUPS = ['Basics', 'For members', 'For gym owners', 'Trust and technology'] as const;

export const DOCS: { slug: string; title: string; summary: string; group: (typeof DOC_GROUPS)[number] }[] = [
  { slug: 'what-is-kavach', title: 'What is Kavach Fitness?', summary: 'What the platform does, who it is for and how the pieces fit together.', group: 'Basics' },
  { slug: 'accounts-and-roles', title: 'Accounts and roles', summary: 'The four kinds of account, what each can do and how to sign in.', group: 'Basics' },
  { slug: 'glossary', title: 'Glossary', summary: 'Plain meanings for the words you see around Kavach Fitness, from A to Z.', group: 'Basics' },
  { slug: 'joining-a-gym', title: 'Joining a gym', summary: 'How to find a gym, ask to join, get approved and make your first check-in.', group: 'For members' },
  { slug: 'payments-and-receipts', title: 'Payments and receipts', summary: 'How fees work, where receipts live and how refunds are decided.', group: 'For members' },
  { slug: 'classes-and-training', title: 'Classes and personal training', summary: 'How to book a class, join a waiting list and train with a personal trainer.', group: 'For members' },
  { slug: 'daily-tracker', title: 'Daily tracker and progress', summary: 'Log steps, water, sleep, workouts and body weight, and see how you are doing.', group: 'For members' },
  { slug: 'listing-a-gym', title: 'Listing a gym', summary: 'The application, the review and what happens after approval.', group: 'For gym owners' },
  { slug: 'managing-members', title: 'Managing members', summary: 'Adding, importing, approving and messaging members.', group: 'For gym owners' },
  { slug: 'fees-and-reports', title: 'Fees, reports and profit', summary: 'Recording money in and out, GST, and reading the reports.', group: 'For gym owners' },
  { slug: 'team', title: 'Trainers and staff', summary: 'How to invite trainers and staff, and what each person can see and do.', group: 'For gym owners' },
  { slug: 'subscriptions', title: 'Subscriptions for gyms', summary: 'Trials, plans, renewals and what happens when a plan ends.', group: 'For gym owners' },
  { slug: 'apps-and-offline', title: 'Apps and working offline', summary: 'Phone and computer apps, and what they can do without internet.', group: 'Trust and technology' },
  { slug: 'security', title: 'Security', summary: 'How accounts are protected and what you can do yourself.', group: 'Trust and technology' },
  { slug: 'your-data', title: 'Your data', summary: 'Who can see what, and how to correct or delete it.', group: 'Trust and technology' },
  { slug: 'how-it-works', title: 'How Kavach works', summary: 'What happens between a tap on the screen and a saved record.', group: 'Trust and technology' },
];
