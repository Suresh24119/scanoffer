export type GuideCategory = 'Start here' | 'QR & content' | 'Business tools' | 'Customers' | 'Account & billing';

export interface ScreenGuide {
  id: string;
  title: string;
  category: GuideCategory;
  summary: string;
  steps: string[];
  openRoute?: string;
  openLabel?: string;
}

export const guideCategories: Array<'All' | GuideCategory> = [
  'All',
  'Start here',
  'QR & content',
  'Business tools',
  'Customers',
  'Account & billing',
];

export const screenGuides: ScreenGuide[] = [
  {
    id: 'splash', title: 'Splash & session restore', category: 'Start here',
    summary: 'ScanOffer checks your saved sign-in and opens Home or Login.',
    steps: ['Keep your session private on your device.', 'If your session has expired, sign in again to continue.'],
  },
  {
    id: 'onboarding', title: 'Welcome onboarding', category: 'Start here',
    summary: 'A short introduction to ScanOffer before you sign in.',
    steps: ['Swipe through the introduction cards.', 'Choose Get Started to sign in or create a merchant account.'],
  },
  {
    id: 'login', title: 'Login', category: 'Start here',
    summary: 'Sign in to your merchant account.',
    steps: ['Enter the email or phone number linked to your account.', 'Enter your password, or use email OTP if that option is configured.', 'If you cannot sign in, check the account details and retry.'],
    openRoute: '/login', openLabel: 'Open Login',
  },
  {
    id: 'otp', title: 'Email OTP verification', category: 'Start here',
    summary: 'Confirm an email address during signup or OTP sign-in.',
    steps: ['Request a code from the previous screen.', 'Enter the code before it expires; request a new one if needed.', 'OTP delivery requires the app email service to be configured.'],
  },
  {
    id: 'signup', title: 'Create an account', category: 'Start here',
    summary: 'Register your merchant login and business profile.',
    steps: ['Enter your name, email, phone, and password.', 'Add your business name, category, and location.', 'Review the details and verify the email code to finish setup.'],
    openRoute: '/signup', openLabel: 'Open Signup',
  },
  {
    id: 'business-profile', title: 'Business profile', category: 'Account & billing',
    summary: 'Set the public-facing identity and contact details for your business.',
    steps: ['Review the business name, category, and location.', 'Save changes before creating customer-facing QR content.', 'Logo upload is available only when the upload service is configured.'],
    openRoute: '/business-profile', openLabel: 'Open Business Profile',
  },
  {
    id: 'home', title: 'Home dashboard', category: 'Start here',
    summary: 'A quick view of QR activity, offers, plan usage, and recent business activity.',
    steps: ['Use Create QR to start a dynamic QR.', 'Use Scan QR to scan a customer code.', 'Review scan, QR, offer, and shop counts; pull down to refresh.', 'Open Profile → All Screen Guides for help on any screen.'],
    openRoute: '/home', openLabel: 'Open Home',
  },
  {
    id: 'my-qr', title: 'My QR Codes', category: 'QR & content',
    summary: 'Find and manage the QR codes owned by your business.',
    steps: ['Search by QR name, public link, or offer.', 'Filter active, paused, or archived codes and sort the list.', 'Open a QR card to see its details, edit content, or review history.', 'Use + to create another QR, subject to your plan limit.'],
    openRoute: '/my-qr', openLabel: 'Open My QR Codes',
  },
  {
    id: 'create-qr', title: 'Create a Dynamic QR', category: 'QR & content',
    summary: 'Create one permanent QR and choose the content customers will see.',
    steps: ['Step 1 · Choose Dynamic QR and a content type such as Offer, Website, Menu, PDF, WhatsApp, or links.', 'Step 2 · Enter the title and the required content or destination. Complete required fields and fix validation messages.', 'Step 3 · Customize the QR colors, frame, and optional logo. Check the preview and contrast warning.', 'Step 4 · Generate the permanent QR after server validation.', 'On the success screen, copy the link, download, share, print, or test the QR. Then open QR Details.'],
    openRoute: '/create-qr', openLabel: 'Start creating a QR',
  },
  {
    id: 'offer-setup', title: 'Offer content setup', category: 'QR & content',
    summary: 'Connect an offer to a QR landing page or create the offer content used by customers.',
    steps: ['Enter a clear offer title and description.', 'Set the discount and expiry only when they apply.', 'Review the customer preview and save or publish through the available action.', 'Offer publishing and QR content publishing are separate actions.'],
    openRoute: '/offer-setup', openLabel: 'Open Offer Setup',
  },
  {
    id: 'website-links', title: 'Website & multiple links', category: 'QR & content',
    summary: 'Send customers to a website or a small set of named destination buttons.',
    steps: ['Use a complete HTTPS URL for each destination.', 'For multiple links, give every button a short title and valid destination.', 'Preview the landing page and publish the change to the selected QR.'],
    openRoute: '/website-links', openLabel: 'Open Link Setup',
  },
  {
    id: 'pdf-image', title: 'PDF & image setup', category: 'QR & content',
    summary: 'Upload a menu, document, or image content for a QR landing page.',
    steps: ['Choose the file or image and wait for upload to finish.', 'Check the file name and customer preview before publishing.', 'Customers continue seeing the current published content until the new content is published.'],
    openRoute: '/pdf-image-setup', openLabel: 'Open File Setup',
  },
  {
    id: 'whatsapp', title: 'WhatsApp QR setup', category: 'QR & content',
    summary: 'Create a customer action that opens a WhatsApp conversation.',
    steps: ['Enter the phone number with country code.', 'Add an optional pre-filled message.', 'Validate the number and check the customer preview before saving.'],
    openRoute: '/whatsapp-setup', openLabel: 'Open WhatsApp Setup',
  },
  {
    id: 'digital-menu', title: 'Digital menu builder', category: 'QR & content',
    summary: 'Build or update the menu shown from a QR code.',
    steps: ['Create menu categories and add items with names and prices.', 'Set item availability and review the menu preview.', 'Save the menu, then select it as the QR destination when configuring QR content.'],
    openRoute: '/digital-menu', openLabel: 'Open Menu Builder',
  },
  {
    id: 'qr-studio', title: 'QR Design Studio', category: 'QR & content',
    summary: 'Adjust the visual design while keeping the QR code scannable.',
    steps: ['Choose colors, a frame, and optional brand mark.', 'Keep strong contrast and a clear quiet zone around the code.', 'Use the preview and validation result before saving or exporting.'],
    openRoute: '/qr-studio', openLabel: 'Open QR Studio',
  },
  {
    id: 'qr-success', title: 'QR creation success', category: 'QR & content',
    summary: 'Find the permanent QR link and common sharing actions after creation.',
    steps: ['Copy the permanent URL or download/share/print the QR.', 'Use Test Scan to check the customer destination.', 'Open View QR Details to manage the code. The URL stays the same when dynamic content changes.'],
    openRoute: '/create-qr', openLabel: 'Start QR creation',
  },
  {
    id: 'qr-details', title: 'QR Details & Management', category: 'QR & content',
    summary: 'Review one QR, its destination, status, scans, and content history.',
    steps: ['Open My QR Codes and select a QR.', 'Overview shows the QR identity, current content, and management actions.', 'Analytics shows scan activity; History shows published content versions.', 'Use Edit Dynamic QR Content to change what the same QR opens.'],
    openRoute: '/my-qr', openLabel: 'Choose a QR in My QR',
  },
  {
    id: 'edit-qr', title: 'Edit Dynamic QR Content', category: 'QR & content',
    summary: 'Prepare and publish new content for an existing permanent QR.',
    steps: ['Open a QR in My QR and choose Edit Dynamic QR Content.', 'Change the destination or content fields and review the new preview.', 'Save a draft to continue later, or publish after checking the changes.', 'Publishing updates the destination behind the existing QR; it does not replace the printed code.'],
    openRoute: '/my-qr', openLabel: 'Choose a QR to edit',
  },
  {
    id: 'qr-history', title: 'QR Content History & Restore', category: 'QR & content',
    summary: 'Inspect earlier published versions and restore a previous destination.',
    steps: ['Open My QR → choose a QR → Details → History → Open full version history.', 'Search or filter the version list, then open a version to inspect its saved content.', 'Compare versions or restore a version after checking the destination.', 'A restore is recorded as a new version; use Restore as Draft when you want to review before publishing.'],
    openRoute: '/my-qr', openLabel: 'Choose a QR to view history',
  },
  {
    id: 'customer-preview', title: 'Customer landing page preview', category: 'QR & content',
    summary: 'Preview the public page customers open after scanning a dynamic QR.',
    steps: ['Open the QR Details screen and choose Preview Customer Page.', 'Check links, files, menu, or offer content on the customer-facing page.', 'Use the preview before publishing an edit.'],
    openRoute: '/my-qr', openLabel: 'Choose a QR to preview',
  },
  {
    id: 'offers', title: 'Offers', category: 'Business tools',
    summary: 'Create and manage promotions for your business.',
    steps: ['Create an offer with a clear title, discount, and validity dates.', 'Review its active or paused status and linked QR.', 'Use offer details to edit or update the customer-facing promotion.'],
    openRoute: '/offers', openLabel: 'Open Offers',
  },
  {
    id: 'coupons', title: 'Coupons', category: 'Business tools',
    summary: 'Manage discount coupons and the QR/customer redemption flow.',
    steps: ['Create a coupon with its discount and expiry rules.', 'Link the coupon to the relevant offer or QR where available.', 'Scan a customer coupon to verify and redeem it; confirm the result before handing over the benefit.'],
    openRoute: '/coupons', openLabel: 'Open Coupons',
  },
  {
    id: 'loyalty', title: 'Loyalty & rewards', category: 'Business tools',
    summary: 'Set up repeat-customer points, stamps, or rewards.',
    steps: ['Review or create the loyalty program for the business.', 'Award stamps or points only for a qualifying purchase.', 'Check the customer reward flow before promoting it.'],
    openRoute: '/loyalty', openLabel: 'Open Loyalty',
  },
  {
    id: 'products', title: 'Product catalogue', category: 'Business tools',
    summary: 'Manage products used by your public catalogue and digital menu.',
    steps: ['Search the catalogue and open an item to view its details.', 'Use Add Product to create an item with price and availability.', 'Use category, inventory, variants, import, and analytics tools for the related tasks.'],
    openRoute: '/products', openLabel: 'Open Products',
  },
  {
    id: 'product-detail', title: 'Product details', category: 'Business tools',
    summary: 'Review one catalogue item and its price, availability, and variants.',
    steps: ['Open Products and select an item.', 'Check its current price, stock, category, and visibility.', 'Choose Edit or Variants from the product actions to make changes.'],
    openRoute: '/products', openLabel: 'Choose a product',
  },
  {
    id: 'product-editor', title: 'Add or edit a product', category: 'Business tools',
    summary: 'Enter product information for the public catalogue.',
    steps: ['Add the product name, description, category, and price.', 'Set availability and stock details when inventory is tracked.', 'Save, then open the product to review how its details appear.'],
    openRoute: '/products/create', openLabel: 'Add a product',
  },
  {
    id: 'product-categories', title: 'Product categories', category: 'Business tools',
    summary: 'Group products so customers can browse the catalogue more easily.',
    steps: ['Create concise categories that match the shop catalogue.', 'Assign each product to the right category.', 'Remove or rename a category only after checking which products use it.'],
    openRoute: '/products/categories', openLabel: 'Open Categories',
  },
  {
    id: 'product-variants', title: 'Product variants', category: 'Business tools',
    summary: 'Manage size, color, or other product options.',
    steps: ['Open a product and choose Variants.', 'Add option names and values, then set price or stock where needed.', 'Review the combinations before saving.'],
    openRoute: '/products', openLabel: 'Choose a product',
  },
  {
    id: 'product-inventory', title: 'Product inventory', category: 'Business tools',
    summary: 'Review stock and availability across the product catalogue.',
    steps: ['Check low-stock or unavailable products.', 'Update quantities after verifying the physical stock.', 'Keep availability current so customers do not order unavailable items.'],
    openRoute: '/products/inventory', openLabel: 'Open Inventory',
  },
  {
    id: 'product-import', title: 'Import products', category: 'Business tools',
    summary: 'Bring a product list into ScanOffer using the supported import format.',
    steps: ['Download or follow the import template.', 'Check required column names and values before upload.', 'Review the import preview and resolve row errors before confirming.'],
    openRoute: '/products/import', openLabel: 'Open Product Import',
  },
  {
    id: 'product-catalogues', title: 'Product catalogues', category: 'Business tools',
    summary: 'Organize collections of products for customer-facing pages.',
    steps: ['Create or select a catalogue.', 'Choose which products appear and check their order.', 'Link the catalogue to a public page or QR when needed.'],
    openRoute: '/products/catalogues', openLabel: 'Open Catalogues',
  },
  {
    id: 'product-analytics', title: 'Product analytics', category: 'Business tools',
    summary: 'Review catalogue and product activity available to your plan.',
    steps: ['Choose a product or period where filters are available.', 'Use view and engagement counts to compare interest.', 'Analytics may be empty until customers use the public catalogue.'],
    openRoute: '/products/analytics', openLabel: 'Open Product Analytics',
  },
  {
    id: 'crm', title: 'Customer CRM', category: 'Customers',
    summary: 'Review customer enquiries and the follow-up information available to your account.',
    steps: ['Search the customer or enquiry list.', 'Open a record to review the details and respond using the available contact action.', 'Use customer information only for the purpose the customer agreed to.'],
    openRoute: '/customers-crm', openLabel: 'Open Customer CRM',
  },
  {
    id: 'customer-enquiries', title: 'Customer enquiries', category: 'Customers',
    summary: 'Read questions submitted from public product or QR pages.',
    steps: ['Open an enquiry to see the customer message and related page.', 'Reply using the available contact details.', 'Do not treat an enquiry as marketing consent unless the customer explicitly agreed.'],
    openRoute: '/customers', openLabel: 'Open Enquiries',
  },
  {
    id: 'scanner', title: 'QR & coupon scanner', category: 'Customers',
    summary: 'Scan a QR or customer reward code using the device camera.',
    steps: ['Allow camera access when the operating system asks.', 'Center the code in the scan frame and hold the device steady.', 'Review the decoded destination or redemption result before acting.'],
    openRoute: '/scanner', openLabel: 'Open Scanner',
  },
  {
    id: 'analytics', title: 'Scan analytics', category: 'Business tools',
    summary: 'Review QR scans and activity over the available date range.',
    steps: ['Choose the date range or QR filter.', 'Compare scan trends and destination activity.', 'Counts depend on scans recorded by the service and may be empty for a new QR.'],
    openRoute: '/analytics', openLabel: 'Open Analytics',
  },
  {
    id: 'plans', title: 'Plans & subscription', category: 'Account & billing',
    summary: 'Compare plans and review the QR limits and features available to your account.',
    steps: ['Check the plan comparison and billing cadence.', 'Review QR and shop limits before selecting an upgrade.', 'Continue to checkout only after confirming the selected plan.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'checkout', title: 'Checkout & payment', category: 'Account & billing',
    summary: 'Confirm a subscription order and follow its payment status.',
    steps: ['Review the plan and amount shown by the server.', 'Continue through the configured payment provider.', 'Payment screens require provider configuration; do not assume an order succeeded until the app shows confirmation.'],
    openRoute: '/plans', openLabel: 'Choose a plan',
  },
  {
    id: 'manage-subscription', title: 'Manage subscription', category: 'Account & billing',
    summary: 'Review your active plan, renewal, usage, and available billing actions.',
    steps: ['Check current plan status and usage.', 'Review renewal or cancellation details before confirming.', 'Plan changes depend on the payment provider and account entitlements.'],
    openRoute: '/profile', openLabel: 'Open Profile',
  },
  {
    id: 'payment-history', title: 'Payment history & invoices', category: 'Account & billing',
    summary: 'Review recorded subscription payments and open an invoice.',
    steps: ['Open payment history from the subscription area.', 'Select a payment to inspect its invoice details.', 'Only payments returned by the billing service appear here.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'payment-status', title: 'Payment status', category: 'Account & billing',
    summary: 'See whether a payment is pending, complete, or needs attention.',
    steps: ['Wait for the provider result and refresh if the status is still pending.', 'Do not retry a charge unless the app confirms the previous attempt failed.', 'Return to the subscription page after the final status appears.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'payment-processing', title: 'Payment processing', category: 'Account & billing',
    summary: 'Follow an in-progress subscription payment while the provider confirms it.',
    steps: ['Keep the app open while the payment result is checked.', 'If the screen reports pending, wait or reopen Payment Status before starting another charge.', 'This screen reflects the configured payment provider response.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'payment-success', title: 'Payment confirmation', category: 'Account & billing',
    summary: 'Review confirmation after the payment provider reports success.',
    steps: ['Check the selected plan and payment reference.', 'Return to Manage Subscription to confirm the account entitlement updated.', 'A success screen should follow a verified provider result, not a client-only action.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'invoice-details', title: 'Invoice details', category: 'Account & billing',
    summary: 'Inspect one invoice from the recorded payment history.',
    steps: ['Open Payment History and select a payment entry.', 'Review invoice number, date, amount, and payment status.', 'Use the available invoice action to view or download the record.'],
    openRoute: '/plans', openLabel: 'Open Plans',
  },
  {
    id: 'explore', title: 'Explore public offers', category: 'Customers',
    summary: 'Browse active offers that businesses have made public.',
    steps: ['Search or filter the available offer list.', 'Open an offer to read its terms and business details.', 'Availability is based on public offers returned by the service.'],
    openRoute: '/explore', openLabel: 'Open Explore',
  },
  {
    id: 'offer-details', title: 'Offer details', category: 'Customers',
    summary: 'Read the full terms for one public offer.',
    steps: ['Open an offer from Explore.', 'Check the expiry and redemption terms.', 'Use the linked QR or business contact action shown on the page.'],
    openRoute: '/explore', openLabel: 'Choose an offer',
  },
  {
    id: 'customer-rewards', title: 'Customer rewards', category: 'Customers',
    summary: 'View available coupons, loyalty progress, and reward claims.',
    steps: ['Review points or stamp progress and saved coupons.', 'Claim a reward when eligible.', 'Show the issued reward QR to the merchant; the reward is redeemed only after the merchant accepts the scan.'],
    openRoute: '/customer-rewards', openLabel: 'Open Customer Rewards',
  },
  {
    id: 'notifications', title: 'Notifications', category: 'Account & billing',
    summary: 'Review ScanOffer alerts and mark notifications as read.',
    steps: ['Open a notification to review its message.', 'Use Mark Read or Mark All Read to clear unread status.', 'Push delivery also depends on device and provider configuration.'],
    openRoute: '/notifications', openLabel: 'Open Notifications',
  },
  {
    id: 'profile', title: 'Profile & settings', category: 'Account & billing',
    summary: 'Manage business details, preferences, security, support, and your guided tour.',
    steps: ['Use Business & Billing to review account and plan information.', 'Use Merchant Tools for offers, products, customers, and notifications.', 'Use Getting Started → Restart Home Tour to replay the Home walkthrough.', 'Use All Screen Guides to return to this guide library.'],
    openRoute: '/profile', openLabel: 'Open Profile',
  },
  {
    id: 'screen-guides', title: 'All Screen Guides', category: 'Start here',
    summary: 'Search this library for instructions across ScanOffer.',
    steps: ['Search by a screen name or task such as QR history, product import, or payment status.', 'Choose a category to narrow the list.', 'Expand a guide to read its steps, then use its action to open the relevant screen.'],
    openRoute: '/screen-guides', openLabel: 'Open Screen Guides',
  },
];
