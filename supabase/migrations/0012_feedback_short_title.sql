-- A feedback title may be as short as one character: "UI" was refused with no
-- explanation, and looked like "capital letters only are not allowed" (issue 42).
-- Re-runnable.
alter table inventory.feedback drop constraint if exists feedback_title_check;
alter table inventory.feedback add constraint feedback_title_check check (char_length(btrim(title)) between 1 and 120);
