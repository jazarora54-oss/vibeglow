/** A category slug. Categories are managed in admin -> Categories (the five original ones are built in). */
export type CategorySlug = string;
export interface Category { id: string; slug: string; name: string; image_url?: string; href: string; tone: string }
/** A category as stored in the database (admin -> Categories). */
export interface StoreCategory { id: string; slug: string; name: string; blurb: string; image_url?: string; sort_order: number; is_active: boolean; seo_title?: string; seo_description?: string; saved?: boolean }
export type ShipMode = "free" | "flat" | "calculated";
export type ProductVisualKind = "bottle" | "jar" | "tube" | "dropper" | "pump";
/** "Buy min_qty or more: price each" (like eBay bulk savings). */
/** `percent` (optional): "5% off each". When set it applies to the price of the option the customer picks; `price` is then the base-price result, kept for display and old code. */
export interface BulkTier { min_qty: number; price: number; percent?: number }
export interface ProductVariant { id: string; sku: string; label: string; size?: string; color?: string; /** scent or flavour (soap, toothpaste ...) */ scent?: string; /** one of the product's own photos, shown when this option is chosen */ image?: string; price: number; compare_at_price?: number; stock: number }
export interface Product {
  id: string; slug: string; name: string; brand?: string; short_description: string;
  // Optional detail content (all editable later / from the database)
  description?: string; ingredients?: string; benefits?: string; how_to_use?: string; size_quantity?: string;
  shipping_info?: string; return_info?: string; suitable_for?: string; sku?: string; product_type?: string; size?: string;
  category: CategorySlug;
  price: number; compare_at_price?: number; rating: number; review_count: number;
  images: string[]; visual: { kind: ProductVisualKind; label: string; color: string };
  tags: ("best-seller" | "new" | "sale" | "featured")[]; variants?: ProductVariant[]; /** bulk-buy prices, best deal last */ bulk_tiers?: BulkTier[]; stock: number; created_at: string; /** units really ordered (not cancelled / test); filled in from the database */ sold_count?: number;
  // SEO + eBay-style details + ranking (all optional)
  seo_title?: string; seo_description?: string; seo_keywords?: string; /** true = ask Google not to list this product */ seo_noindex?: boolean; /** question/answer pairs shown on the product page and as FAQ structured data */ faqs?: { q: string; a: string }[]; specifics?: { name: string; value: string }[]; sort_priority?: number;
  gtin?: string; mpn?: string; condition?: string; weight_g?: number; dimensions?: string; country_of_origin?: string; shelf_life?: string;
  // Shipping (per listing, like eBay)
  shipping_mode?: ShipMode; shipping_flat_price?: number; shipping_extra_price?: number; handling_days?: number; pkg_length_in?: number; pkg_width_in?: number; pkg_height_in?: number;
}
export interface CartItem { product_id: string; variant_id?: string; quantity: number; unit_price: number; slug?: string; name?: string; image?: string; variant_label?: string; sku?: string; max_stock?: number; /** bulk-buy prices of the product (the server re-reads them from the database) */ bulk?: BulkTier[]; visual?: Product["visual"];
  // shipping snapshot taken when added to the cart (the server re-checks everything at checkout)
  ship_mode?: ShipMode; ship_flat?: number; ship_extra?: number; weight_g?: number; pkg?: [number, number, number]; handling_days?: number }
export interface Customer { id: string; email: string; first_name?: string; last_name?: string }
export interface Review { id: string; product_id: string; customer_id: string; customer_name?: string; rating: number; body: string; verified?: boolean; created_at?: string; is_demo?: boolean; admin_reply?: string }
/** A store-wide sale set up in admin -> Deals. buy_get = "buy X, get Y at Z% off" (100 = free, 50 = half price). percent = "Z% off". product_ids empty = all products. */
export interface Deal { id: string; name: string; kind: "buy_get" | "percent"; buy_qty: number; get_qty: number; percent_off: number; product_ids: string[]; starts_at?: string | null; ends_at?: string | null }
export interface Coupon { code: string; percent_off?: number; amount_off?: number; min_subtotal?: number; product_id?: string }
export interface ChatMessage { id: string; role: "user" | "assistant"; content: string }

// ---- STEP 4: cart / checkout / temporary order ----
export interface ShippingMethod { id: string; name: string; description: string; eta: string; price: number; free_over?: number; carrier?: string; days_min?: number; days_max?: number; estimated?: boolean }
export interface CustomerInformation { email: string; phone: string }
export interface Address { first_name: string; last_name: string; address1: string; address2?: string; city: string; state: string; zip: string; country: string }
export interface CheckoutData { contact: CustomerInformation; shipping_address: Address; billing_address: Address; billing_same_as_shipping: boolean; shipping_method_id: string; payment_method: string }
export interface OrderSummary { item_count: number; subtotal: number; discount: number; shipping: number; tax: number; total: number; coupon_code?: string; /** sales (admin -> Deals) applied automatically, e.g. Buy 2 Get 1 Free */ deal_discount?: number; deals?: { name: string; amount: number }[]; /** true on the cart page when carrier rates are only known at checkout */ shipping_pending?: boolean }
export interface OrderItem { product_id: string; variant_id?: string; name: string; slug?: string; variant_label?: string; sku?: string; image?: string; visual?: Product["visual"]; quantity: number; unit_price: number; line_total: number; weight_g?: number; pkg?: [number, number, number]; ship_mode?: ShipMode }
export interface TemporaryOrder { id: string; created_at: string; status: "pending-payment"; items: OrderItem[]; summary: OrderSummary; checkout: CheckoutData; shipping_method: ShippingMethod; estimated_delivery: string; shipping_detail?: ShippingDetail; /** one-time key from the checkout: the same key can never create a second order */ idem?: string; /** filled in by the payment provider's confirmation (never card numbers) */ payment?: PaymentInfo }
export interface PaymentInfo { provider: "stripe"; session_id?: string; payment_intent?: string; amount?: number; paid_at?: string; emailed?: boolean; refunded_at?: string; refund_emailed?: boolean }

// ---- Shipping ----
/** What the customer is offered at checkout. */
export interface ShippingOption { id: string; name: string; carrier: string; service: string; price: number; days_min: number; days_max: number; estimated: boolean; note?: string }
/** Saved on the order so the admin knows how the shipping charge was made up. */
export interface ShippingDetail { charged: number; flat_part: number; carrier_part: number; free_by_threshold: boolean; weight_oz: number; parcel?: { l: number; w: number; h: number }; handling_days: number }
export interface ShipAddress { name: string; company?: string; street1: string; street2?: string; city: string; state: string; zip: string; country: string; phone?: string; email?: string }
export interface Parcel { weight_oz: number; l: number; w: number; h: number }
export interface RateOption { rate_id: string; carrier: string; service: string; amount: number; days?: number; terms?: string }
