create table classes (
    id                 uuid        primary key,
    teacher_id         uuid        not null,
    student_id         uuid        not null,
    starts_at          timestamptz not null,
    duration_minutes   integer     not null,
    meeting_url        text,
    whiteboard_url     text,
    comment            text,
    status             text check (status in ('HELD', 'CANCELLED_IN_ADVANCE', 'CANCELLED_PAID')),
    rescheduled        boolean     not null default false,
    original_starts_at timestamptz,
    foreign key (teacher_id, student_id)
        references teacher_students (teacher_id, student_id) on delete cascade
);

create index classes_teacher_starts_idx on classes (teacher_id, starts_at);
create index classes_student_starts_idx on classes (student_id, starts_at);
