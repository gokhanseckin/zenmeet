alter table classrooms
  alter column trial_days set default 0;

update classrooms
set trial_days = 0
where trial_days <> 0;
