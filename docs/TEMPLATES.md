# WhatsApp message templates to approve in Meta

Use category **UTILITY** (or MARKETING if Meta requires) and submit Hindi + English variants as needed.

Environment mapping:

| Env | Suggested name |
| --- | --- |
| `WA_TEMPLATE_PAYMENT_REMINDER` | `payment_reminder` |
| `WA_TEMPLATE_CLASS_REMINDER` | `class_reminder` |
| `WA_TEMPLATE_ENROLLMENT_CONFIRM` | `enrollment_confirm` |

## payment_reminder

**Body (EN)**  
`Hi {{1}}, your Bank Fincorp Live Demo seat is still on hold. Complete payment: {{2}}`

Variables: `{{1}}` name, `{{2}}` payment URL.

## class_reminder

**Body (EN)**  
`Hi {{1}}, reminder for {{2}} on {{3}}. Join: {{4}}`

Variables: name, title, datetime, join URL.

## enrollment_confirm

**Body (EN)**  
`Payment received! You are enrolled in {{1}} on {{2}}. Join link: {{3}}`

Variables: title, datetime, join URL.

## Hindi variants

Submit the same names with language code `hi`, or separate names and set locale-specific env vars later. Session messages (inside 24h) use free-form text from `src/lib/i18n/messages.ts` and do not require templates.
