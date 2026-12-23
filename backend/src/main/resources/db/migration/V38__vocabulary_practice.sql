create table vocabulary_practice (
    entry_id            uuid        primary key references vocabulary_entries (id) on delete cascade,
    streak              smallint    not null check (streak between 0 and 3),
    learned             boolean     not null,
    last_answer_correct boolean     not null,
    last_practised_at   timestamptz not null
);
