-- 0010 e-mail opt-outs: what the CRM says of a person: no_email, they opted out of e-mail (server/app/usecases/outreach/no-email.ts).
-- Null is "it does not say", which is not "no". It is not do_not_contact, which stops every channel.

alter table crm_person add column if not exists no_email boolean;
