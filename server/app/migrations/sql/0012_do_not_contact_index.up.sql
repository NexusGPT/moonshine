-- 0012 the people marked do not contact: an index over them alone. The rules of contact look among them for each person a need starts
-- with, by name, address and LinkedIn handle; without it each look read every person of the CRM.
create index if not exists crm_person_do_not_contact on crm_person (id) where do_not_contact;
