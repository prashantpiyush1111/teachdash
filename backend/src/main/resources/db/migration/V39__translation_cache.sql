create table translation_cache (
    key_hash    bytea       primary key,
    translation text        not null,
    created_at  timestamptz not null
);
create index translation_cache_created_at_idx on translation_cache (created_at);
