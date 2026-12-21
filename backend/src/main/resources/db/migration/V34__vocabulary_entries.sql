create table vocabulary_entries (
    id                   uuid         primary key,
    student_id           uuid         not null references users (id) on delete cascade,
    teacher_id           uuid         not null references users (id) on delete cascade,
    course_id            uuid         references courses (id) on delete set null,
    lesson_id            uuid         references lessons (id) on delete set null,
    item_id              uuid         references items (id) on delete set null,
    text                 text         not null,
    translation          text         not null,
    context              text,
    source_language      varchar(2)   not null references languages (code),
    translation_language varchar(2)   not null references languages (code),
    added_by             text         not null check (added_by in ('STUDENT', 'TEACHER')),
    created_at           timestamptz  not null,
    updated_at           timestamptz  not null
);

create unique index vocabulary_entries_dedup_uq
    on vocabulary_entries (student_id, source_language, translation_language, translate(lower(text), 'ё', 'е'));

create index vocabulary_entries_student_idx on vocabulary_entries (student_id, created_at desc, id);
create index vocabulary_entries_teacher_idx on vocabulary_entries (teacher_id);
create index vocabulary_entries_course_idx on vocabulary_entries (course_id);
create index vocabulary_entries_lesson_idx on vocabulary_entries (lesson_id);
create index vocabulary_entries_item_idx on vocabulary_entries (item_id);
