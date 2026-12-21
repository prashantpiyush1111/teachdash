create table import_files (
    id           uuid        primary key,
    teacher_id   uuid        not null references users (id) on delete cascade,
    content_type text        not null check (content_type in ('image/jpeg', 'image/png')),
    size_bytes   bigint      not null check (size_bytes > 0),
    sha256       char(64)    not null,
    storage_key  text        not null unique,
    status       text        not null check (status in ('ready')),
    created_at   timestamptz not null
);
create index import_files_teacher_idx on import_files (teacher_id, created_at desc, id);

create table import_pages (
    import_id   uuid    not null references import_files (id) on delete cascade,
    n           integer not null check (n >= 1),
    width       integer not null check (width > 0),
    height      integer not null check (height > 0),
    storage_key text    not null,
    size_bytes  bigint  not null check (size_bytes > 0),
    primary key (import_id, n)
);
create index import_pages_key_idx on import_pages (storage_key);
