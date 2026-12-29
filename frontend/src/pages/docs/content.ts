// Article text. [[/path|words]] makes a link, **words** makes bold.
export type DocSection = { title: string; body?: string[]; list?: string[]; image?: string; alt?: string };
export type Doc = { facts: [string, string][]; sections: DocSection[]; related: string[] };

export const CONTENT: Record<string, Doc> = {
  'what-is-kavach': {
    facts: [['Type', 'Gym platform'], ['Made for', 'Gyms and gym-goers in India'], ['Works on', 'Web, phone, Windows, Mac, Linux'], ['Price for members', 'Free account']],
    related: ['accounts-and-roles', 'joining-a-gym', 'listing-a-gym'],
    sections: [
      { title: 'Overview', body: ['**Kavach Fitness** does two jobs. For people who want to train, it is a place to [[/gyms|find a gym]], compare plans and keep track of a membership. For gym owners, it is the software that runs the gym: members, fees, attendance, classes, staff and reports.', 'Both sides share the same records. When the front desk checks you in, the visit appears on your phone. When you ask to join, the owner sees the request on their dashboard.'] },
      { title: 'Who uses it', list: ['**Members** follow their plan, payments, classes and progress.', '**Gym owners** run one or more branches from a dashboard.', '**Trainers** manage clients, sessions, workouts and diet plans.', '**Front desk staff** check people in and look up members.'] },
      { title: 'What Kavach is not', body: ['Kavach does not own or run the gyms you see listed. Each gym sets its own prices, timings and rules, and decides who joins. Kavach is also not a medical service: talk to a doctor before you start a new exercise plan if you have a health condition.'] },
    ],
  },
  'accounts-and-roles': {
    facts: [['Kinds of account', '4'], ['Sign in with', 'Email or username'], ['Username', 'Cannot be changed later'], ['Cost', 'Free to create']],
    related: ['security', 'team', 'joining-a-gym'],
    sections: [
      { title: 'Kinds of account', list: ['**Member**: [[/register/member|sign up]] yourself and ask to join a gym.', '**Gym owner**: start from [[/list-your-gym|List your gym]].', '**Trainer**: [[/trainer/register|sign up]] for a gym, or open the invite link the gym sends you.', '**Staff**: the gym owner creates this account for you. There is no staff sign-up page.'] },
      { title: 'Signing in', body: ['Members and staff use [[/login|the main sign-in page]]. Trainers and gym owners have their own tabs. If you use the wrong tab, switch and try again: the account itself is fine.'], list: ['Tick **Remember me** to stay signed in for up to 7 days on your own device.', 'Leave it off on a shared computer. You are signed out when the browser closes.'] },
      { title: 'Your username and email', body: ['Your username has 3 to 20 letters, numbers or underscores, and starts with a letter. Pick it with care, because it stays the same for good.', 'You can change your name and phone number yourself. A new email address needs your password and a check by our team, so that nobody can quietly take over an account.'] },
      { title: 'One person, several gyms', body: ['A member can belong to more than one gym with the same account. Use the gym picker on your dashboard to switch. Fees, attendance and classes are kept apart for each gym.'] },
    ],
  },
  glossary: {
    facts: [['Purpose', 'Quick meanings'], ['Order', 'A to Z']],
    related: ['what-is-kavach', 'fees-and-reports'],
    sections: [
      { title: 'A to F', list: ['**Active**: the membership or account works right now.', '**Branch**: one location of a gym that has several.', '**Check-in**: the record that you came to the gym.', '**CSV**: a simple spreadsheet file that Excel and Google Sheets can open.', '**Diet plan**: meals written for you by a trainer.', '**Fee**: an amount a member owes or has paid.'] },
      { title: 'G to O', list: ['**Grace period**: extra days after a gym plan ends, before features lock.', '**GST**: the tax added when a gym is registered for it.', '**GSTIN**: a business\'s GST number.', '**Inactive**: switched off, but kept. It can be switched on again.', '**Overdue**: the date to pay has passed.'] },
      { title: 'P to Z', list: ['**Pending**: waiting for someone to approve or pay.', '**Personal training**: one-to-one time with a trainer.', '**Plan**: what you buy, for example a monthly membership.', '**Referral code**: a code you share so a friend can join. The gym decides the reward.', '**Waiting list**: the queue for a class that is full.', '**Workout slip**: the exercises a trainer sets for you.'] },
    ],
  },
  'joining-a-gym': {
    facts: [['Who approves you', 'The gym'], ['Account needed', 'Yes, free'], ['Time', 'Depends on the gym']],
    related: ['payments-and-receipts', 'classes-and-training', 'daily-tracker'],
    sections: [
      { title: 'Choosing a gym', body: ['Open [[/gyms|Gyms]] and search by name, area or facility. Filters narrow the list by city, facility, price and rating. Every gym page shows its plans, trainers, photos, timings and a map.'], image: 'find-gym', alt: 'Gym list on a phone' },
      { title: 'Asking to join', body: ['Pick a plan and choose Join. You fill in one form, and the gym gets your request. Until the gym approves it, your status is **Pending**.', 'If you wait longer than you expected, call the gym from its page. Kavach cannot approve a request on a gym\'s behalf.'], image: 'gym-plans', alt: 'Plans on a gym page' },
      { title: 'After approval', body: ['Your dashboard shows the plan, its last day and your next class or session. You can check in by yourself from the Attendance page. One visit is counted per day.'] },
      { title: 'Reviews', body: ['Members can rate and review their gym. Your first name and the first letter of your surname appear with the review. You can edit or delete it at any time.'] },
    ],
  },
  'payments-and-receipts': {
    facts: [['Who sets prices', 'Each gym'], ['Card details stored', 'Never'], ['Receipts', 'PDF download']],
    related: ['joining-a-gym', 'fees-and-reports', 'your-data'],
    sections: [
      { title: 'Paying your fee', body: ['Most gyms take cash, UPI or card at the front desk and record it in Kavach. Where online payment is switched on, you see a button to pay on the website. If you do not see one, pay at the gym.', 'Online payments are handled by Razorpay. Kavach never sees or stores your card number or UPI PIN.'] },
      { title: 'What the labels mean', list: ['**Pending**: the fee is due but not paid yet.', '**Paid**: the gym has your money, and a receipt is ready.', '**Overdue**: the date has passed.', '**Refunded**: the money was returned.'] },
      { title: 'Receipts', body: ['Open Payments on your dashboard and download the receipt for any paid fee. If a payment is missing, show the gym your proof of payment so they can record it.'] },
      { title: 'Refunds', body: ['The gym decides refunds for its memberships, following its own rules. For a plan bought online you can ask for a refund from your dashboard, and the request goes straight to the gym. The [[/refund|refund policy]] has the details and what to do about a double charge.'] },
    ],
  },
  'classes-and-training': {
    facts: [['Class full?', 'Join the waiting list'], ['Sessions', 'Booked by day and time'], ['Changes', 'Move or cancel online']],
    related: ['joining-a-gym', 'daily-tracker', 'team'],
    sections: [
      { title: 'Group classes', body: ['The Classes page lists your gym\'s weekly timetable. Book a place with one tap. When a class is full you go on the **waiting list**.', 'Cancel if you cannot come. It opens the place for someone else.'] },
      { title: 'Personal training', body: ['Choose a trainer, then a day in the coming week and a free time. Trainers set their own working hours, so you only see times they offer. The trainer or the gym then confirms the session.', 'You can move or cancel a session from the same page.'] },
      { title: 'Workouts and diet plans', body: ['Your trainer writes workout slips and diet plans for you. They appear under Workouts and Nutrition. Ask your trainer about anything that hurts or feels wrong before you carry on.'] },
    ],
  },
  'daily-tracker': {
    facts: [['Tracks', 'Steps, water, sleep, workout'], ['How', 'You type it in'], ['Shows', '7, 30 or 90 days'], ['Who can see it', 'Only you']],
    related: ['classes-and-training', 'your-data', 'apps-and-offline'],
    sections: [
      { title: 'Using the tracker', body: ['Open Daily tracker on your dashboard. Tap a quick button such as + 250 ml, or type a total and save it. Each bar fills as you get closer to the goal.', 'Kavach does not count steps by itself. Copy the number from your phone or watch.'], image: 'tracker', alt: 'Daily tracker on a phone' },
      { title: 'My analytics', body: ['**My analytics** works out your averages, best day, goal days, streak and gym visits for the last 7, 30 or 90 days, and compares them with the days before. The website and the apps show the same numbers.'] },
      { title: 'The goals', list: ['8,000 steps', '2,500 ml of water', '8 hours of sleep', '30 minutes of exercise'], body: ['The goals are the same for everyone and are a simple guide, not medical advice.'] },
      { title: 'Body progress', body: ['Progress is a separate page for weight, height and body fat. Add an entry every week or two and the chart shows the change. Your trainer can use it to adjust your plan.'] },
    ],
  },
  'listing-a-gym': {
    facts: [['Steps', '7'], ['Saved as you go', 'Yes'], ['Checked by', 'The Kavach team'], ['Page address', '/gyms/your-gym-name']],
    related: ['managing-members', 'subscriptions', 'team'],
    sections: [
      { title: 'Before you start', list: ['The gym\'s name, address, phone and timings', 'A few clear photos of the training floor', 'Your plans and prices', 'Business documents for the review'] },
      { title: 'The application', body: ['Start at [[/list-your-gym|List your gym]]. The form has seven steps and saves your answers, so you can stop and come back. Only you and our review team can see the owner and business details.'] },
      { title: 'The review', body: ['We check that the gym is real and the details match. You can follow the status on the application page. If something is missing we ask for changes, and you can fix it and send it again.'] },
      { title: 'After approval', body: ['Your page goes live and people can find it in the gym list. You can edit photos, description, timings and facilities yourself. A change to the name, address, contact details or GST number goes through a short review, because members rely on those being right.'] },
    ],
  },
  'managing-members': {
    facts: [['Add by', 'Form, CSV or their own request'], ['Bulk actions', 'Yes'], ['Export', 'CSV and PDF']],
    related: ['fees-and-reports', 'team', 'listing-a-gym'],
    sections: [
      { title: 'Adding members', body: ['Members can ask to join from your gym page, and you approve them. You can also add one by hand, or import a list from a CSV file. The Members page has a sample file to copy.', 'A new member gets a login link to set their own password. You never need to know it.'], image: 'members', alt: 'Members list on a computer' },
      { title: 'Finding and selecting', body: ['Search by name, email or phone, and filter by status. Tick members one by one, or use **Select all shown**. You can then approve, activate, deactivate or message them together.', 'Only the people you can see on the list are changed. If a filter hides someone, they are left alone.'] },
      { title: 'Deactivate or delete?', body: ['**Deactivate** when someone stops coming. Their history stays, and you can switch them on again.', '**Delete** only for mistakes, such as a double entry. A member who has fee records is deactivated instead, so your accounts stay correct.'] },
      { title: 'Reminders', body: ['Reminders sends a message to everyone, to people with fees due, to those whose plan ends soon, or to people you pick. Send it now or choose a time.'], image: 'reminders', alt: 'Reminder form' },
    ],
  },
  'fees-and-reports': {
    facts: [['Counted on', 'The day money moved'], ['GST', 'Only for gyms with a GSTIN'], ['Files', 'CSV and PDF']],
    related: ['managing-members', 'subscriptions', 'payments-and-receipts'],
    sections: [
      { title: 'Fees', body: ['Add a fee for a member with an amount and a due date. Mark it paid when the money arrives, and the member can download a receipt. Use the filters to see who is pending or overdue.'], image: 'fees', alt: 'Fees page on a computer' },
      { title: 'GST', body: ['If your gym has a GST number, tax is added on top of the plan price for online orders. Without a GST number, no tax is added. Ask your accountant which applies to you.'] },
      { title: 'Expenses, stock and salaries', body: ['Record rent, repairs and other costs under Expenses. Inventory handles what you sell at the desk and what you order from suppliers. Payroll keeps payslips for your team.', 'Enter each salary in one place only. If you add it to Payroll and also as an expense, it counts twice.'] },
      { title: 'Profit and loss', body: ['The Profit and loss page adds up member fees and shop sales, then takes away expenses, supplier payments and salaries. It is a cash view to help you run the gym. It does not replace the accounts your accountant prepares.'] },
    ],
  },
  team: {
    facts: [['Trainers join by', 'Invite or application'], ['Staff join by', 'You add them'], ['Passwords', 'Each person sets their own']],
    related: ['accounts-and-roles', 'classes-and-training', 'security'],
    sections: [
      { title: 'Trainers', body: ['Send an invite link from the Trainers page. The trainer sets a name and password and is ready to work. Trainers can also apply through the sign-up page, and then wait until you approve them.'], image: 'trainer-home', alt: 'Trainer overview on a computer' },
      { title: 'Front desk staff', body: ['Add staff from the Staff page. They can check people in and look up members.'] },
      { title: 'When someone leaves', body: ['Deactivate their account the same day. Do not share one login between several people: you lose track of who did what, and you cannot remove just one person.'] },
    ],
  },
  subscriptions: {
    facts: [['Who pays', 'Gym owners only'], ['Starts with', 'A free trial'], ['Billing', 'Monthly or yearly']],
    related: ['listing-a-gym', 'fees-and-reports'],
    sections: [
      { title: 'Trial and plans', body: ['A new gym starts with a free trial. After that you choose a plan. Plans differ in how many members, trainers, staff and branches you can add, and in which tools are included. Current prices are on the [[/subscription|subscription page]] and include GST.'] },
      { title: 'Tools with a lock', body: ['A lock next to a page in your dashboard means your plan does not include it. Choose a bigger plan, or ask us to add that one tool to your gym. Anything you saved there before is kept.'] },
      { title: 'Renewing', body: ['You can see the end date on your dashboard. After it passes there is a short **grace period** to renew before features lock.'] },
      { title: 'If a plan ends', body: ['Your records are not deleted. You can still edit your gym profile and answer enquiries, and everything opens again when you renew. Your members can still use their own progress and nutrition pages.'] },
      { title: 'Cancelling', body: ['You can cancel at any time. The plan runs until the end of the period you paid for. See the [[/refund|refund policy]].'] },
    ],
  },
  'apps-and-offline': {
    facts: [['Install from', 'The website'], ['Windows app', 'Yes'], ['Offline copies', 'Up to 30 days']],
    related: ['daily-tracker', 'security', 'how-it-works'],
    sections: [
      { title: 'Getting the app', body: ['The [[/download|install page]] has steps for each device. There is a Windows app to download. On other devices you add the website to your home screen, Dock or app menu, and it opens in its own window.'] },
      { title: 'Without internet', body: ['The Windows and phone apps keep a copy of what you opened last, and show how old it is. Check-ins, expenses and tracker entries you make offline wait on the device and are sent when you are back online.', 'Everything else needs a connection, and the app tells you so. In a browser, Kavach always needs internet.'] },
      { title: 'If something was not sent', body: ['Open the waiting list in the app. If the server refused an entry, the reason is next to it. You can try again or remove it. Signing out clears the copies on that device.'] },
    ],
  },
  security: {
    facts: [['Passwords', 'Stored only in scrambled form'], ['Connection', 'Encrypted'], ['Card details', 'Never stored']],
    related: ['your-data', 'accounts-and-roles', 'how-it-works'],
    sections: [
      { title: 'What we do', list: ['Passwords are stored as a one-way hash. Nobody at Kavach can read yours.', 'Everything between your device and Kavach is encrypted.', 'Too many wrong sign-in attempts are slowed down and then blocked for a while.', 'Each gym can only reach its own records.', 'Reset and invite links work once and then expire.'] },
      { title: 'What you can do', list: ['Use a password you do not use anywhere else.', 'Never share it, even with your gym. No one from Kavach will ask for it.', 'Sign out on shared computers.', 'Check that the address in your browser is ours before you type a password.'] },
      { title: 'If you think someone got in', body: ['[[/forgot-password|Reset your password]] right away, then [[/contact|tell us]]. If you found a security problem in Kavach itself, please write to us privately and give us time to fix it before you share it.'] },
    ],
  },
  'your-data': {
    facts: [['Sold to others', 'No'], ['Advertising cookies', 'None'], ['Delete your account', 'From your profile']],
    related: ['security', 'accounts-and-roles', 'payments-and-receipts'],
    sections: [
      { title: 'Who can see what', list: ['**Only you**: date of birth, gender and your daily tracker.', '**You and your gym**: name, contact details, plan, fees, attendance and bookings at that gym.', '**You and your trainer**: workouts, diet plans and weight progress.', '**Everyone**: a review you write, with your first name and one letter of your surname.'] },
      { title: 'Correcting or deleting it', body: ['Change your details from your profile. To leave, follow the steps on [[/delete-account|Delete your account]]. Your personal details are removed. Payment records stay without your name, because tax law asks for them.'] },
      { title: 'The formal version', body: ['The [[/privacy|privacy policy]] and [[/cookies|cookie policy]] list everything in full.'] },
    ],
  },
  'how-it-works': {
    facts: [['Parts', 'Website, apps, server, database'], ['One source of truth', 'Yes'], ['Updates', 'Live where supported']],
    related: ['apps-and-offline', 'security', 'your-data'],
    sections: [
      { title: 'From tap to saved record', list: ['You tap a button on the website or in an app.', 'Your device sends the request over an encrypted connection.', 'The server checks who you are, whether you are allowed to do this, and whether the details make sense.', 'The change is saved in the database.', 'Your screen, and the screens of others who should see it, are updated.'] },
      { title: 'One set of records', body: ['The website and all the apps use the same server and the same database. That is why a fee marked paid at the front desk shows up on a member\'s phone. No app has its own separate copy that can drift away.'] },
      { title: 'Keeping gyms apart', body: ['Every member, fee and class belongs to one gym. The server checks this on every request, so an owner cannot open another gym\'s records even by guessing an address.'] },
      { title: 'When something fails', body: ['If the database cannot be reached you see a clear message, and you stay signed in. Payments are matched against the payment company\'s records before a plan is switched on, so a dropped connection does not give away or lose a membership.'] },
    ],
  },
};
