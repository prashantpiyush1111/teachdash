create table llm_usage (
    id            uuid        primary key,
    user_id       uuid        not null references users (id) on delete cascade,
    feature       text        not null,
    model         text        not null,
    input_tokens  bigint      not null check (input_tokens >= 0),
    output_tokens bigint      not null check (output_tokens >= 0),
    created_at    timestamptz not null
);
create index llm_usage_user_id_created_at_idx on llm_usage (user_id, created_at);
create index llm_usage_created_at_idx on llm_usage (created_at);
