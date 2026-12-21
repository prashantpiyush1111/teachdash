alter table teacher_students drop constraint teacher_students_teacher_id_fkey;
alter table teacher_students drop constraint teacher_students_student_id_fkey;

alter table teacher_students
    add constraint teacher_students_teacher_id_fkey foreign key (teacher_id) references users (id) on delete cascade;
alter table teacher_students
    add constraint teacher_students_student_id_fkey foreign key (student_id) references users (id) on delete cascade;
