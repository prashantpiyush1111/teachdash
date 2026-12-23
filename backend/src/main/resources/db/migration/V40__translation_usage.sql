create table translation_usage (
    user_id uuid    not null references users (id) on delete cascade,
    day     date    not null,
    calls   integer not null check (calls >= 0),
    primary key (user_id, day)
);
