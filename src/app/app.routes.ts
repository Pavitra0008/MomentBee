import { Routes } from '@angular/router';
import { accountCreationGuard, authGuard, signedInRedirectGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [signedInRedirectGuard], title: 'MomentBee 🐝 | Photo sharing for every celebration', loadComponent: () => import('./features/home/home-page').then((page) => page.HomePage) },
  { path: 'how-it-works', title: 'How It Works | MomentBee 🐝', loadComponent: () => import('./features/how-it-works/how-it-works-page').then((page) => page.HowItWorksPage) },
  { path: 'photographer-benefits', title: 'For Photographers | MomentBee 🐝', loadComponent: () => import('./features/photographer/photographer-benefits-page').then((page) => page.PhotographerBenefitsPage) },
  { path: 'pricing', title: 'Plans & Pricing | MomentBee 🐝', loadComponent: () => import('./features/pricing/pricing-page').then((page) => page.PricingPage) },
  { path: 'checkout', title: 'Review Your Plan | MomentBee 🐝', loadComponent: () => import('./features/pricing/checkout-page').then((page) => page.CheckoutPage) },
  { path: 'about', title: 'About MomentBee 🐝', loadComponent: () => import('./features/about/about-page').then((page) => page.AboutPage) },
  { path: 'faqs', title: 'Frequently Asked Questions | MomentBee 🐝', loadComponent: () => import('./features/faqs/faqs-page').then((page) => page.FaqsPage) },
  { path: 'help', title: 'Help & Support | MomentBee 🐝', loadComponent: () => import('./features/help/help-page').then((page) => page.HelpPage) },
  { path: 'blog', title: 'MomentBee 🐝 Journal', loadComponent: () => import('./features/journal/journal-page').then((page) => page.JournalPage) },
  { path: 'blog/:slug', title: 'MomentBee 🐝 Journal | Story', loadComponent: () => import('./features/journal/journal-article-page').then((page) => page.JournalArticlePage) },
  { path: 'dashboard/events/new', canActivate: [authGuard], title: 'Create Event | MomentBee 🐝', loadComponent: () => import('./features/events/create-event-page').then((page) => page.CreateEventPage) },
  { path: 'dashboard/events/:eventId/share', canActivate: [authGuard], title: 'Share Event | MomentBee 🐝', loadComponent: () => import('./features/events/event-share-page').then((page) => page.EventSharePage) },
  { path: 'dashboard/events/:eventId', canActivate: [authGuard], title: 'Manage Gallery | MomentBee 🐝', loadComponent: () => import('./features/events/event-gallery-page').then((page) => page.EventGalleryPage) },
  { path: 'g/:eventId/:token', title: 'Shared Event Gallery | MomentBee 🐝', loadComponent: () => import('./features/guest-gallery/guest-gallery-page').then((page) => page.GuestGalleryPage) },
  { path: 'g/:eventId', title: 'Shared Event Gallery | MomentBee 🐝', loadComponent: () => import('./features/guest-gallery/guest-gallery-page').then((page) => page.GuestGalleryPage) },
  { path: 'dashboard/portfolio', canActivate: [authGuard], title: 'Your Portfolio | MomentBee', loadComponent: () => import('./features/portfolio/portfolio-editor').then(page => page.PortfolioEditor) },
  { path: 'p/:id', title: 'Photography Portfolio | MomentBee', loadComponent: () => import('./features/portfolio/public-portfolio-page').then(page => page.PublicPortfolioPage) },
  { path: 'dashboard', canActivate: [authGuard], title: 'Your Events | MomentBee 🐝', loadComponent: () => import('./features/dashboard/dashboard-page').then((page) => page.DashboardPage) },
  { path: 'account/settings', canActivate: [authGuard], title: 'Account Settings | MomentBee 🐝', loadComponent: () => import('./features/account/account-settings-page').then((page) => page.AccountSettingsPage) },
  { path: 'join', canActivate: [accountCreationGuard], title: 'Create a MomentBee 🐝 account', loadComponent: () => import('./features/auth/join-page').then((page) => page.JoinPage) },
  { path: 'login', canActivate: [signedInRedirectGuard], title: 'Log in | MomentBee 🐝', loadComponent: () => import('./features/auth/login-page').then((page) => page.LoginPage) },
  { path: 'privacy', title: 'Privacy Policy | MomentBee 🐝', data: { policy: { eyebrow: 'Privacy & trust', title: 'Privacy Policy', updated: 'December 2026', intro: 'MomentBee is being designed to help photographers share event photos with the people who matter. This draft explains the information the service may handle and the choices that should be available to you.', sections: [
    { heading: 'Information you provide', paragraphs: ['Account details such as your name, email address and account preferences may be used to create and manage an account.', 'Photographers and event hosts may upload images, gallery details and guest access settings. Photos can include people and embedded camera metadata; define the handling and removal rules before launch.'] },
    { heading: 'How information may be used', paragraphs: ['Information may be used to operate galleries, provide downloads, support users, protect accounts and improve the service.', 'MomentBee should collect only what is needed for these purposes and document the actual processors and retention periods before accepting real user data.'] },
    { heading: 'Sharing and access', paragraphs: ['Gallery visibility should follow the sharing settings selected by the photographer or event host. Anyone with an active share link may be able to view content according to those settings.', 'Do not upload images unless you have the rights and appropriate permissions to share them. The final policy must specify hosting providers, subprocessors and any legally required disclosures.'] },
    { heading: 'Retention, security and your choices', paragraphs: ['The final service should explain how long accounts, galleries, backups and logs are retained, and how users can request access, correction or deletion.', 'Security controls and incident response procedures must match the deployed service. Contact MomentBee through the support page with a privacy question or request.'] },
    { heading: 'Children and policy changes', paragraphs: ['Photographers and event hosts are responsible for considering permissions when sharing photos of children. The final service must describe any age-related rules.', 'If this policy changes, the published version should include an effective date and a way to notify affected users when required.'] },
  ] } }, loadComponent: () => import('./features/policies/policy-page').then((page) => page.PolicyPage) },
  { path: 'terms', title: 'Terms & Conditions | MomentBee 🐝', data: { policy: { eyebrow: 'Using MomentBee', title: 'Terms & Conditions', updated: 'December 2026', intro: 'These draft terms outline the ground rules for using MomentBee galleries and photographer tools. Final terms should reflect the actual product, company and applicable law before launch.', sections: [
    { heading: 'Accounts and acceptable use', paragraphs: ['Provide accurate account information, protect your sign-in credentials and use the service lawfully.', 'Do not use MomentBee to infringe another person’s rights, distribute unlawful content, interfere with the service or attempt unauthorized access.'] },
    { heading: 'Photos and permissions', paragraphs: ['You retain rights you already hold in images you upload. You are responsible for having the permissions and legal rights needed to upload, store and share those images.', 'You grant MomentBee only the limited operational permission needed to host, process and display content according to your settings. The final terms should describe the license precisely.'] },
    { heading: 'Gallery access and availability', paragraphs: ['Photographers and hosts are responsible for selecting suitable gallery access and sharing settings, and for communicating links responsibly.', 'The service may change as it develops. Any uptime commitments, backup promises, download limits and support hours must be stated only after they are defined.'] },
    { heading: 'Plans, payments and cancellation', paragraphs: ['Plan prices, billing intervals, taxes, cancellation rules and included storage must be shown clearly at purchase.', 'No payment is being taken through this prototype. Add the final billing and cancellation terms before offering paid plans.'] },
    { heading: 'Suspension, liability and contact', paragraphs: ['The final terms should explain when accounts or galleries may be restricted, how users can appeal, and what happens to stored content after closure.', 'Liability, warranty and dispute provisions require review for the jurisdictions where MomentBee operates. For questions, use the support page.'] },
  ] } }, loadComponent: () => import('./features/policies/policy-page').then((page) => page.PolicyPage) },
  { path: 'refund', title: 'Refund Policy | MomentBee 🐝', data: { policy: { eyebrow: 'Purchases & cancellations', title: 'Refund Policy', updated: 'December 2026', intro: 'This draft sets out how MomentBee intends to explain refunds and cancellations. No paid subscriptions are currently connected in this prototype, so final eligibility and timelines still need to be set.', sections: [
    { heading: 'Current prototype status', paragraphs: ['The current frontend does not process payments or create paid subscriptions. Any prices shown are planning content and are not a completed checkout offer.'] },
    { heading: 'When a refund may apply', paragraphs: ['Before launch, define eligibility for duplicate charges, failed service, accidental purchases, unused time and any statutory cancellation rights.', 'State clearly whether refunds are full or prorated, and identify any exceptions before a customer pays.'] },
    { heading: 'How to request help', paragraphs: ['A final policy should tell customers what purchase details to provide, where to send a request and how quickly they can expect a response.', 'Use the MomentBee contact page for questions while the payment and support process is being finalized.'] },
    { heading: 'Processing and changes', paragraphs: ['Publish the actual review and payment-provider processing timelines once the billing system is selected.', 'Any final refund rules should be consistent with the checkout terms and consumer protection requirements in the regions served.'] },
  ] } }, loadComponent: () => import('./features/policies/policy-page').then((page) => page.PolicyPage) },
  // Existing portfolio routes remain available while the product-focused pages are built.
  { path: 'photographer', title: 'Photographer Profile | MomentBee 🐝', loadComponent: () => import('./features/photographer/photographer-page').then((page) => page.PhotographerPage) },
  { path: 'portfolio', title: 'Portfolio | MomentBee 🐝', loadComponent: () => import('./features/portfolio/portfolio-page').then((page) => page.PortfolioPage) },
  { path: 'photos/:photoId', title: 'Photo Details | MomentBee 🐝', loadComponent: () => import('./features/photo-details/photo-details-page').then((page) => page.PhotoDetailsPage) },
  { path: 'services', title: 'Photography Services | MomentBee 🐝', loadComponent: () => import('./features/services/services-page').then((page) => page.ServicesPage) },
  { path: 'contact', title: 'Contact | MomentBee 🐝', loadComponent: () => import('./features/contact/contact-page').then((page) => page.ContactPage) },
  { path: '**', data: { title: 'Page not found' }, loadComponent: () => import('./shared/components/route-placeholder/route-placeholder').then((page) => page.RoutePlaceholder) },
];








