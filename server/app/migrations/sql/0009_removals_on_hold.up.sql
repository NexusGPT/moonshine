-- 0009 removals on hold: a person or a client that a suddenly shorter list of the CRM no longer names stays, marked with the time
-- it went missing, until the CRM lists them again or an administrator removes them (server/app/crm-copy/hold.ts).

alter table crm_person add column if not exists missing_since timestamptz;
alter table crm_company add column if not exists missing_since timestamptz;
