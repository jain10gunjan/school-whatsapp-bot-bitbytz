# Vidya Niketan — WhatsApp templates to approve in Meta

Session messages inside the 24 hour window are free-form (buttons, lists, the brochure PDF, and the campus pin). Submit the templates below for messages sent **outside** that window. Hinglish is usually approved under language code `en` (set `SCHOOL_HINGLISH_TEMPLATE_LANG`). Keep an English copy as a second language when Meta allows it.

Quick-reply titles are within 20 characters. Body limit is 1024. Footer limit is 60.

Header image for the first outreach template: `public/school/admissions-2027-28.png`  
Brochure sent in the chat: `public/school/Brochure_Fee_2027-28.pdf`

Replace the school name, counselor, and links before launch. Marketing templates need prior opt-in and a STOP path.

| Template | Category | Params (positional) |
| --- | --- | --- |
| `admission_outreach_v1` | MARKETING | `{{1}}` parent name. Header: image |
| `justdial_enquiry_v1` | MARKETING | `{{1}}` parent name |
| `followup_d3_v1` | MARKETING | `{{1}}` parent name |
| `followup_d7_v1` | MARKETING | `{{1}}` parent name |
| `visit_reminder_v1` | UTILITY | `{{1}}` parent, `{{2}}` child, `{{3}}` visit slot |
| `noshow_reschedule_v1` | UTILITY | `{{1}}` parent, `{{2}}` child |
| `post_visit_feedback_v1` | UTILITY | `{{1}}` parent name |
| `reengage_24h_v1` | MARKETING | `{{1}}` parent name |

## admission_outreach_v1

**Hinglish**  
Namaste {{1}},

Vidya Niketan School, Vijay Nagar, Indore ki taraf se. Session 2027-28 ke liye Nursery se Class 8 tak admissions open hain.

Kya aapke bacche ke liye seat aur fee ki details bhejein?

Buttons: `Haan, details dein` (`yes_details`), `Baad mein` (`later`), `STOP` (`stop`)  
Footer: Reply STOP to opt out

**English**  
Hello {{1}},

This is Vidya Niketan School, Vijay Nagar, Indore. Admissions for the 2027-28 session are open from Nursery to Class 8.

Would you like us to send seat availability and fee details for your child?

Buttons: `Yes, send details` (`yes_details`), `Later` (`later`), `STOP` (`stop`)

## justdial_enquiry_v1

**Hinglish**  
Namaste {{1}},

JustDial par aapne Vidya Niketan School, Indore ki admission enquiry ki thi. Kya 2 minute mein kuch jaankari le sakte hain?

Buttons: `Haan` (`yes_details`), `Abhi nahi` (`later`), `STOP` (`stop`)

**English**  
Hello {{1}},

You enquired about Vidya Niketan School, Indore on JustDial. Can we take 2 minutes to share a few details about admissions?

Buttons: `Yes` (`yes_details`), `Not now` (`later`), `STOP` (`stop`)

## followup_d3_v1

**Hinglish**  
Namaste {{1}},

Aapne Vidya Niketan School ke admission ke baare mein poochha tha. Kya hum seat aur fee ki details bhej dein?

Buttons: `Haan, details dein`, `Abhi nahi` (`not_now`), `STOP`

**English**  
Hello {{1}},

You had asked about admissions at Vidya Niketan School. Shall we send you the seat availability and fee details?

Buttons: `Yes, send details`, `Not now` (`not_now`), `STOP`

## followup_d7_v1

Last unsolicited reminder.

**Hinglish**  
Namaste {{1}},

Ye Vidya Niketan School ki taraf se hamara aakhri reminder hai. Admission ki jaankari chahiye to neeche tap karein, warna hum aapko aur message nahi bhejenge.

Buttons: `Haan, details dein`, `Zaroorat nahi` (`no_need`)

**English**  
Hello {{1}},

This is our last reminder from Vidya Niketan School. Tap below if you would like admission details, otherwise we will not message you again.

Buttons: `Yes, send details`, `Not needed` (`no_need`)

## visit_reminder_v1

Send the day before at 18:00 IST and again on the visit morning at 09:00 IST.

**Hinglish**  
Namaste {{1}},

Reminder: {{2}} ka campus visit {{3}} ko Vidya Niketan School, Vijay Nagar mein hai.

Saath laayein: birth certificate, Aadhaar card aur purane school ki TC (agar ho).

Buttons: `Haan, aa rahe hain` (`coming`), `Reschedule karna hai` (`reschedule`)

**English**  
Hello {{1}},

Reminder: {{2}}'s campus visit is on {{3}} at Vidya Niketan School, Vijay Nagar.

Please bring: birth certificate, Aadhaar card and previous school TC (if any).

Buttons: `Yes, we will come` (`coming`), `Reschedule` (`reschedule`)

## noshow_reschedule_v1

Evening of a missed visit, if the counselor has not marked it done and the parent did not confirm they are coming.

**Hinglish**  
Namaste {{1}},

Aaj {{2}} ke campus visit ke liye aap nahi aa paaye. Koi baat nahi, kya hum naya slot bata dein?

Buttons: `Naya slot dein` (`new_slot`), `Zaroorat nahi` (`no_need`)

**English**  
Hello {{1}},

We missed you at {{2}}'s campus visit today. No problem, shall we share a new slot?

Buttons: `Share new slot` (`new_slot`), `Not needed` (`no_need`)

## post_visit_feedback_v1

A few hours after the counselor marks the visit done. The bot handles the replies when this template is sent.

**Hinglish**  
Namaste {{1}},

Vidya Niketan School aane ke liye dhanyavaad. Aapka visit kaisa raha?

Buttons: `Bahut achha` (`great`), `Theek tha` (`okay`), `Counselor se baat` (`talk`)

**English**  
Hello {{1}},

Thank you for visiting Vidya Niketan School. How was your visit?

Buttons: `Very good` (`great`), `It was okay` (`okay`), `Talk to counselor` (`talk`)

## reengage_24h_v1

Resume a half-finished chat after the 24 hour window closes.

**Hinglish**  
Namaste {{1}},

Vidya Niketan School ki aapki admission enquiry abhi adhoori hai. Kya jahan chhoda tha wahin se aage badhein?

Buttons: `Haan, aage badhein` (`resume`), `Baad mein` (`later`), `STOP` (`stop`)

**English**  
Hello {{1}},

Your admission enquiry with Vidya Niketan School is still incomplete. Shall we continue from where we left off?

Buttons: `Yes, continue` (`resume`), `Later` (`later`), `STOP` (`stop`)
