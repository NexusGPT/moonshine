-- Reverses 0010_email_opt_out. The next copy of the CRM brings the opt-outs back once the column is there again.
alter table crm_person drop column no_email;
