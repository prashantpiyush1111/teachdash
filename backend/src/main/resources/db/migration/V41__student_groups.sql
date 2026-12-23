create table student_groups (
    id         uuid         primary key,
    teacher_id uuid         not null references users (id) on delete cascade,
    name       varchar(200) not null,
    created_at timestamptz  not null,
    unique (id, teacher_id)
);
create unique index student_groups_teacher_name_uq on student_groups (teacher_id, lower(name));

create table student_group_members (
    group_id   uuid        not null,
    student_id uuid        not null,
    teacher_id uuid        not null,
    created_at timestamptz not null,
    primary key (group_id, student_id),
    foreign key (group_id, teacher_id)
        references student_groups (id, teacher_id) on delete cascade,
    foreign key (teacher_id, student_id)
        references teacher_students (teacher_id, student_id) on delete cascade
);
create index student_group_members_teacher_student_idx
    on student_group_members (teacher_id, student_id);
