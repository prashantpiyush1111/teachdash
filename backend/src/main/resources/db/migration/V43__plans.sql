create table plans (
    code              text    not null constraint plans_pkey primary key,
    rank              integer not null constraint plans_rank_uq unique
                              constraint plans_rank_positive check (rank > 0),
    is_default        boolean not null,
    max_students      integer not null constraint plans_max_students_positive check (max_students > 0),
    media_quota_bytes bigint  not null constraint plans_media_quota_positive check (media_quota_bytes > 0),
    llm_daily_tokens  bigint  not null constraint plans_llm_tokens_positive check (llm_daily_tokens > 0),
    constraint plans_default_is_lowest check (is_default = (rank = 1))
);

insert into plans (code, rank, is_default, max_students, media_quota_bytes, llm_daily_tokens) values
    ('free',     1, true,    5,  1073741824,  200000),
    ('standard', 2, false,  30,  5368709120,  500000),
    ('pro',      3, false, 200, 21474836480, 2000000);
