/** Built-in DRAFT content. Everything here can be edited in /admin (Pages, FAQs, Settings). Review the policies before launch; they are templates, not legal advice. */
export interface SiteSettings { store_name: string; tagline: string; email: string; phone: string; whatsapp: string; address: string; hours: string; instagram: string; facebook: string; tiktok: string; youtube: string;
  // Shipping (admin -> Settings -> Shipping). free_shipping_over: 0 = switched off.
  free_shipping_over: number; default_flat_rate: number; ship_name: string; ship_company: string; ship_street1: string; ship_street2: string; ship_city: string; ship_state: string; ship_zip: string; ship_phone: string;
  // Top bar + sale pop-up (admin -> Popup & Top bar). Empty top bar text = the built-in message.
  topbar_text: string; topbar_show_shipping: boolean; popup_enabled: boolean; popup_title: string; popup_message: string; popup_code: string; popup_button_text: string; popup_button_link: string; popup_delay: number;
  // Newsletter box on the homepage (admin -> Popup & Top bar). newsletter_code is shown only if you fill it in (create the same coupon in admin -> Coupons).
  newsletter_title: string; newsletter_text: string; newsletter_code: string;
  // Top bar extras (admin -> Popup & Top bar): own colour, link, dates. Empty = defaults.
  topbar_bg: string; topbar_link: string; topbar_starts: string; topbar_ends: string;
  // Brand (admin -> Brand & Logo). Empty logo/colours = the original VEDAGLOW logo and colours.
  logo_url: string; logo_alt: string; logo_size: "s" | "m" | "l"; color_primary: string; color_accent: string; color_bg: string; color_text: string; theme_id: string; font_id: string; style_3d: boolean; text_size: "s" | "m" | "l"; anim_level: "off" | "subtle" | "rich"; anim_style: "classic" | "zoom" | "slide" | "blur" | "flip" | "pop";
  // Homepage sections in the order shown (admin -> Homepage). Empty = the built-in order, everything on.
  home_sections: { key: string; on: boolean; title?: string; count?: number }[];
  // Google (admin -> Google & Analytics). Empty = off.
  ga_id: string; google_verify: string; meta_pixel_id: string; /** products at or below this many units are shown as low stock */ low_stock_at: number; /** Business email configuration (central) */ sender_name: string; reply_to: string; support_email: string; order_notify_email: string; invoice_email: string; refund_notify_email: string; smtp_host: string; smtp_port: number; smtp_secure: boolean; smtp_user: string; auto_email_invoice: boolean; /** AI Product Creator: publish by itself when nothing needs verification (default OFF) */ ai_auto_publish: boolean; /** Banner Studio: put a generated banner on the homepage straight away (default OFF) */ banner_auto_upload: boolean; /** Social: post new products automatically (default OFF) */ social_auto_post: boolean }
export const DEFAULT_SETTINGS: SiteSettings = { store_name: "VEDAGLOW", tagline: "Ancient Wisdom. Modern Glow.", email: "", phone: "", whatsapp: "", address: "", hours: "", instagram: "", facebook: "", tiktok: "", youtube: "", free_shipping_over: 49, default_flat_rate: 5.99, ship_name: "", ship_company: "", ship_street1: "", ship_street2: "", ship_city: "", ship_state: "", ship_zip: "", ship_phone: "", topbar_text: "", topbar_show_shipping: true, popup_enabled: false, popup_title: "", popup_message: "", popup_code: "", popup_button_text: "Shop now", popup_button_link: "/shop", popup_delay: 4, newsletter_title: "Subscribe & get news and offers.", newsletter_text: "New arrivals, sales and wellness tips. Unsubscribe any time.", newsletter_code: "", topbar_bg: "", topbar_link: "", topbar_starts: "", topbar_ends: "", logo_url: "", logo_alt: "", logo_size: "m", color_primary: "", color_accent: "", color_bg: "", color_text: "", theme_id: "", font_id: "", style_3d: false, text_size: "m", anim_level: "subtle", anim_style: "classic", home_sections: [], ga_id: "", google_verify: "", meta_pixel_id: "", low_stock_at: 5, sender_name: "VedaGlow Customer Support", reply_to: "", support_email: "", order_notify_email: "", invoice_email: "", refund_notify_email: "", smtp_host: "smtp.gmail.com", smtp_port: 465, smtp_secure: true, smtp_user: "", auto_email_invoice: false, ai_auto_publish: false, banner_auto_upload: false, social_auto_post: false };

export const PAGE_SLUGS = ["about", "contact", "shipping", "returns", "refunds", "privacy", "terms", "faq"] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];
export const isPageSlug = (s: string): s is PageSlug => (PAGE_SLUGS as readonly string[]).includes(s);

export const DEFAULT_PAGES: Record<PageSlug, { title: string; body: string }> = {
  about: { title: "About VEDAGLOW", body: `## Ancient Wisdom. Modern Glow.

VEDAGLOW brings together time-honoured natural ingredients and modern care for your skin, hair, body and everyday wellness.

## What we believe
- **Natural first.** We favour plant-based ingredients and tell you exactly what is inside every product.
- **Honest information.** Each product page lists ingredients, how to use it and what to expect.
- **Care for you.** If you ever need help, our team is one message away.

## Our range
Skin Care, Hair Care, Body Care, Health & Wellness and Oral Care, all in one place.

Have a question? [Contact us](/contact).` },
  contact: { title: "Contact Us", body: `We would love to hear from you. Send us a message using the form and we will get back to you as soon as we can.

For help with an existing order, include your order number. You can also check progress any time on the [Track Order](/track-order) page.` },
  shipping: { title: "Shipping Policy", body: `## Where we ship
We currently ship within the **United States** with USPS, UPS and FedEx.

## Shipping cost
- Many products show **Free shipping** on the product page.
- Other products show a shipping charge, or "calculated at checkout" (the real carrier price for your address).
- Your exact shipping cost and delivery estimate are shown at checkout **before you pay**.

## Processing time
Orders are packed and handed to the carrier within the handling time shown on the product (usually 1 to 3 business days). Delivery time starts after that.

## Tracking
When your order ships you will get a tracking number. You can follow it any time on the [Track Order](/track-order) page.

## Problems with delivery
If your parcel is late, damaged or missing, please [contact us](/contact) with your order number and we will help.` },
  returns: { title: "Returns & Exchanges", body: `## Our promise
If you are not happy with your purchase, tell us and we will make it right.

## How returns work
- Contact us within **7 days** of receiving your order.
- Products should be **unopened and unused** so that they can be resold safely.
- Because these are personal-care products, opened items cannot be returned unless they arrived damaged or faulty.

## Damaged or wrong item
If something arrives damaged or is not what you ordered, [contact us](/contact) with photos and your order number and we will send a replacement or refund.

See also our [Refund Policy](/refunds).` },
  refunds: { title: "Refund Policy", body: `## Approved returns
Once we receive and check your return, we will confirm by email. Approved refunds go back to your original payment method.

## Timing
Refunds are usually processed within **5 to 10 business days** after approval. Your bank may need extra time to show it.

## Shipping costs
Original shipping is refunded only if the return is due to our error (damaged, faulty or wrong item).

## Questions
[Contact us](/contact) and include your order number.` },
  privacy: { title: "Privacy Policy", body: `## What we collect
When you place an order or contact us we collect your name, email, phone number, delivery and billing address, and the items you bought.

## How we use it
- To process and deliver your orders and answer your messages.
- To send order updates.
- To send offers and news **only if you agree** to receive them. You can unsubscribe at any time.

## Who sees it
We do not sell your personal information. We share it only with services needed to run the store, such as hosting, payment and delivery providers.

## Your choices
You can ask us to see, correct or delete your information by [contacting us](/contact).

## Cookies
We use cookies and similar storage to keep your cart and sign-in working.` },
  terms: { title: "Terms & Conditions", body: `## Using this website
By using this website and placing an order you agree to these terms.

## Products and prices
We try to keep descriptions, prices and stock accurate. If we find an error we may correct it or cancel the order and refund you.

## Orders
An order is confirmed when we accept it. We may decline or cancel an order, for example if an item is out of stock.

## Health information
Our products are for personal care and general wellness. They are not intended to diagnose, treat or cure any condition. If you have allergies or a medical condition, check the ingredients and talk to a professional first.

## Changes
We may update these terms from time to time. Continued use of the site means you accept the latest version.

## Contact
Questions? [Contact us](/contact).` },
  faq: { title: "Frequently Asked Questions", body: `Find quick answers below. Cannot find yours? [Contact us](/contact).` },
};

export interface Faq { id?: string; question: string; answer: string; keywords: string; sort_order?: number; is_active?: boolean }
export const DEFAULT_FAQS: Faq[] = [
  { question: "How long does shipping take?", answer: "Orders ship within 1 to 3 business days, then the carrier (USPS, UPS or FedEx) usually delivers in 2 to 7 business days. You will see the estimated delivery date at checkout before you pay.", keywords: "shipping delivery long days arrive time ship when" },
  { question: "Do you offer free shipping?", answer: "Yes. Many products ship free and are marked \"Free shipping\" on the product page. For other products the shipping cost is shown on the product page or at checkout before you pay.", keywords: "free shipping cost price delivery charge how much" },
  { question: "How can I track my order?", answer: "Open the Track Order page (/track-order) and enter your order number and the email you used at checkout.", keywords: "track tracking order status where parcel package" },
  { question: "What is your return policy?", answer: "You can contact us within 7 days of delivery to return unopened, unused products. Damaged or wrong items are always replaced or refunded. Details: /returns", keywords: "return returns refund exchange money back" },
  { question: "How do I use a coupon code?", answer: "Enter your code in the cart under Order Summary and press Apply. New customers can use WELCOME10 for 10% off their first order.", keywords: "coupon code discount promo offer welcome10 voucher" },
  { question: "Are your products natural?", answer: "VEDAGLOW focuses on natural, plant-based ingredients. Open any product and check the Ingredients tab for the full list.", keywords: "natural ingredients organic herbal chemical safe cruelty" },
  { question: "Can I change or cancel my order?", answer: "Please contact us as soon as possible with your order number (/contact). We can change or cancel an order only before it ships.", keywords: "cancel change modify edit order address" },
  { question: "What payment methods do you accept?", answer: "Available payment options are shown at checkout.", keywords: "payment pay card cash cod credit debit paypal method" },
  { question: "How do I contact you?", answer: "Use our Contact page (/contact) and we will reply as soon as we can.", keywords: "contact email phone support help reach talk human" },
];
