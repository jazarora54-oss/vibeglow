# Systeme.io setup (VedaGlow)

VedaGlow stays the shop and the main customer list. Systeme.io is only the email-marketing helper. Only people who **confirmed** their newsletter subscription (double opt-in) are ever sent to it.

## 1. One-time steps (about 10 minutes)
1. **Supabase** (the project you want to use, test first): SQL Editor, paste `supabase/migration-18-systeme.sql`, Run.
2. **Systeme.io**: Profile, Public API keys, create a key, copy it.
3. **Netlify**: Site configuration, Environment variables, add:
   - `SYSTEME_API_KEY` = the key (never put it in GitHub or in the code)
   - `SYSTEME_CRON_SECRET` = any long random text (only needed for the automatic 15-minute sync on the live site)
   - `SYSTEME_API_BASE_URL` = optional, leave empty (default `https://api.systeme.io/api`)
   Then redeploy.
4. **Admin, Systeme.io page**: press **Test connection**. When it says Connected, press **Switch sync ON**, then **Sync opted-in contacts now**.

## 2. What is sent
Only the email address of people with a confirmed subscription, plus the tag `VedaGlow Newsletter`. Unsubscribed people already in Systeme.io get the tag `VedaGlow Unsubscribed`. No payment data, no orders. Consent time and source stay in VedaGlow (`confirmed_at`, `consent_source`).

## 3. Free plan limits (Systeme.io pricing page, checked Dec 2026)
2,000 contacts, unlimited emails, 3 funnels, **1 automation rule**, 1 custom domain, API 30 requests per minute. Sync sends 5 contacts at a time and waits, to stay inside that limit.

## 4. Still manual (not done by the website)
- Welcome email: in Systeme.io make one automation rule: tag `VedaGlow Newsletter` added, send the welcome email. (Free plan has only 1 rule, so use it for this.)
- In every Systeme.io email keep Systeme.io's own unsubscribe link. People who use it are unsubscribed in Systeme.io only; also remove them in VedaGlow Subscribers if you want both lists to match.
- Landing pages / funnels and `offers.vedaglow.net`: not created. DNS must not be changed without your approval.
- Abandoned cart emails: not built (no reliable cart data is stored on the server).

## 5. Details to confirm when you connect
The official Systeme.io API pages could not be read by the tool used to build this. The calls used are: header `X-API-Key`; `GET/POST /contacts`; `GET/POST /tags`; `POST /contacts/{id}/tags`. If **Test connection** or the first sync shows an error, copy the message from Recent errors and send it to Claude.
