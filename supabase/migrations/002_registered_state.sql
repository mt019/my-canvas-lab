-- 新增標記 registered（已報名）。001 建表時 state 的 check 約束只收四種。
-- 約束名稱由 Postgres 依「資料表_欄位_check」自動產生，這裡明寫名稱以便重跑。
alter table public.personal_states
  drop constraint if exists personal_states_state_check;

alter table public.personal_states
  add constraint personal_states_state_check
  check (state in ('seen', 'kept', 'going', 'went', 'registered'));
