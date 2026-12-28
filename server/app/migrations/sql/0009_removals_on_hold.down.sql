-- Reverses 0009_removals_on_hold. Whoever was on hold is a listed person or client again.
alter table crm_company drop column missing_since;
alter table crm_person drop column missing_since;
